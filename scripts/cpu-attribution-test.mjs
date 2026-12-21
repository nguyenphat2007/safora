// Diagnostic only: isolates rendering geometry from native filter behavior.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { inflateSync } from 'node:zlib';
import { chromium } from 'playwright-core';
import { parseCompactRuleset } from '@adguard/dnr-converter';
import { coverageFixtures, renderCoverageFixture } from './web-coverage-fixtures.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index < 0) return fallback;
  assert(args[index + 1] && !args[index + 1].startsWith('--'), `${name} needs a value`);
  return args[index + 1];
}
const baseline = resolve(option('--baseline', '/private/tmp/safora-before-broad-1.10.0/dist'));
const upgraded = resolve(option('--upgraded', '/private/tmp/safora-before-optimization-1.11.0/dist'));
const output = resolve(option('--output', join(root, 'test-results/cpu-attribution-report.json')));
const modes = option('--modes', 'original,equal-geometry').split(',');
assert(modes.length > 0 && new Set(modes).size === modes.length && modes.every(mode => ['original', 'equal-geometry', 'matched-output'].includes(mode)), 'Choose unique modes from original,equal-geometry,matched-output');
const screenshotDirectory = join(dirname(output), `${basename(output, '.json')}-screenshots`);
const idleMs = 2000, paintDrainMs = 500, slotHeight = 82;
const trials = Number(option('--trials', '3'));
assert(Number.isInteger(trials) && trials >= 3 && trials <= 5, 'Use 3–5 independent performance trials');
const fixture = coverageFixtures.find(item => item.kind === 'news');
assert(fixture && fixture.positiveSelectors.length === 3 && fixture.rules.every(rule => rule.startsWith('##')), 'Benchmark needs all three reviewed generic ad components');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

async function provenance(path) {
  const manifest = JSON.parse(await readFile(join(path, 'manifest.json'), 'utf8'));
  const files = [];
  async function visit(directory, prefix = '') {
    for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (['_metadata', '.DS_Store', '__MACOSX'].includes(entry.name)) continue;
      const relative = prefix + entry.name;
      if (entry.isDirectory()) await visit(join(directory, entry.name), relative + '/');
      else {
        assert(entry.isFile(), `Unexpected package entry: ${relative}`);
        const bytes = await readFile(join(directory, entry.name));
        files.push({ path: relative, bytes: bytes.length, sha256: sha256(bytes) });
      }
    }
  }
  await visit(path);
  return { version: manifest.version, manifest, files, bytes: files.reduce((sum, file) => sum + file.bytes, 0), treeSha256: sha256(JSON.stringify(files)) };
}
const versions = [
  { name: 'baseline', path: baseline, provenance: await provenance(baseline) },
  { name: 'upgraded', path: upgraded, provenance: await provenance(upgraded) },
];
const resources = version => version.provenance.manifest.declarative_net_request.rule_resources;
const oldResources = version => resources(version).filter(resource => resource.id !== 'ruleset_90002');
assert.deepEqual(oldResources(versions[1]), oldResources(versions[0]), 'Existing native ruleset declarations must remain unchanged');
for (const key of ['permissions', 'host_permissions', 'content_scripts']) {
  assert.deepEqual(versions[1].provenance.manifest[key], versions[0].provenance.manifest[key], `${key} must remain unchanged`);
}
const preservedFiles = [];
for (const file of ['content.js', 'youtube-main.js', ...resources(versions[0]).map(resource => resource.path)]) {
  const before = sha256(await readFile(join(baseline, file)));
  assert.equal(sha256(await readFile(join(upgraded, file))), before, `Existing artifact changed: ${file}`);
  preservedFiles.push({ path: file, sha256: before });
}
for (const version of versions) {
  const webResource = resources(version).find(resource => resource.id === 'ruleset_90002');
  version.targetHidden = Boolean(webResource);
  if (webResource) {
    const pack = parseCompactRuleset(webResource.id, JSON.parse(await readFile(join(version.path, webResource.path), 'utf8')));
    assert(fixture.rules.every(rule => pack.filterContent.split(/\r?\n/u).includes(rule)), 'Measured targets must correspond to shipped Web rules');
    version.sourceSha256 = sha256(pack.filterContent);
  }
}
assert(versions[1].targetHidden, 'Upgraded build must retain Web protection');

const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/u.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
const executablePath = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
const temporary = await mkdtemp(join(tmpdir(), 'safora-cpu-attribution-'));
const samples = [], startup = [], stages = [], checks = [], errors = [], geometryComparisons = [], pixelComparisons = [];
let context, browserVersion, fatal;
const originalMarkup = renderCoverageFixture(fixture).replace('</body>', '<div class="ad-banner-300">Preserved Base readiness marker</div><section id="performance-feed"></section></body>');
function markupFor(mode) {
  assert(modes.includes(mode), 'Unknown diagnostic mode');
  if (mode === 'original') return originalMarkup;
  if (mode === 'matched-output') {
    // This is a controlled rendering counterfactual in both builds. Baseline
    // hiding comes from page-owned CSS and is never counted as native coverage.
    return originalMarkup.replace('</head>', '<style id="diagnostic-matched-output">amp-sticky-ad,amp-embed[type="adsense"],amp-embed[type="doubleclick"]{display:none!important}</style></head>');
  }
  // Reserve equal flow space without changing display, visibility, native rules,
  // the viewport, row count or the ad elements themselves. No ad is unhidden.
  return originalMarkup.replace('</head>', `<style>.diagnostic-reservation{display:flow-root;height:${slotHeight}px;overflow:hidden}</style></head>`)
    .replace('</body>', `<script>for(const ad of document.querySelectorAll('[data-fixture-ad]')){const slot=document.createElement('div');slot.className='diagnostic-reservation';ad.before(slot);slot.append(ad);}</script></body>`);
}
const server = createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  response.setHeader('Cache-Control', 'no-store');
  if (url.hostname !== fixture.host) {
    response.writeHead(404); response.end('Owned benchmark proxy does not forward traffic');
    return;
  }
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  const mode = url.searchParams.get('mode') || modes[0];
  if (!modes.includes(mode)) { response.writeHead(400); response.end('Unknown diagnostic mode'); return; }
  response.end(markupFor(mode));
});
server.on('connect', (_request, socket) => socket.destroy());
function stage(description) { stages.push({ time: new Date().toISOString(), description }); console.log('[CPU-DIAG] STAGE', description); }
function pass(description) { checks.push(description); console.log('[CPU-DIAG] PASS', description); }
async function send(ui, message) {
  const reply = await ui.evaluate(message => Promise.race([
    chrome.runtime.sendMessage(message),
    new Promise((_, reject) => setTimeout(() => reject(new Error('Performance fixture state request timed out')), 90000)),
  ]), message);
  assert.equal(reply?.ok, true, JSON.stringify(reply));
  return reply.data;
}
async function inspectPage(page, targetHidden) {
  await page.waitForFunction(() => window.coverageState?.ready && document.querySelector('#ordinary-image')?.naturalWidth > 0);
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.ad-banner-300')).display === 'none');
  await page.waitForFunction(({ selectors, hidden }) => selectors.every(selector => {
    const node = document.querySelector(selector);
    return node && (getComputedStyle(node).display === 'none') === hidden;
  }), { selectors: fixture.positiveSelectors, hidden: targetHidden });
  const ordinaryVisible = await page.evaluate(selectors => selectors.every(selector => {
    const node = document.querySelector(selector);
    return node && getComputedStyle(node).display !== 'none' && node.getBoundingClientRect().height > 0;
  }), fixture.controlSelectors);
  assert(ordinaryVisible, 'Ordinary fixture content must remain visible');
}
const metrics = value => Object.fromEntries(value.metrics.map(item => [item.name, item.value]));
async function processSnapshot(cdp) {
  const requestedAt = performance.now();
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const receivedAt = performance.now();
  const pids = processInfo.map(item => item.id).filter(id => Number.isInteger(id) && id > 0);
  assert(pids.length > 0, 'Browser process inventory is unavailable');
  const { stdout } = await promisify(execFile)('/bin/ps', ['-p', pids.join(','), '-o', 'pid=,rss=']);
  const rss = new Map(stdout.trim().split('\n').filter(Boolean).map(line => line.trim().split(/\s+/u).map(Number)));
  return {
    capturedAtMonotonicMs: (requestedAt + receivedAt) / 2,
    captureDurationMs: receivedAt - requestedAt,
    processes: Object.fromEntries(processInfo.map(item => [item.id, { type: item.type, cpuSeconds: item.cpuTime }])),
    summedRSSMiB: pids.reduce((sum, pid) => sum + (rss.get(pid) || 0), 0) / 1024,
    missingRSSPids: pids.filter(pid => !rss.has(pid)),
  };
}
function processDelta(before, after) {
  const byType = {}, byPid = {};
  for (const [pid, process] of Object.entries(after.processes)) {
    const prior = before.processes[pid];
    const seconds = Math.max(0, process.cpuSeconds - (prior?.type === process.type ? prior.cpuSeconds : 0));
    byType[process.type] = (byType[process.type] || 0) + seconds;
    byPid[pid] = { type: process.type, cpuSeconds: seconds, newProcess: !prior };
  }
  const cpuSeconds = Object.values(byType).reduce((sum, value) => sum + value, 0);
  const elapsedSeconds = (after.capturedAtMonotonicMs - before.capturedAtMonotonicMs) / 1000;
  return {
    cpuSeconds, elapsedSeconds, cpuSecondsPerWallSecond: cpuSeconds / elapsedSeconds, byType, byPid,
    exitedProcessCount: Object.keys(before.processes).filter(pid => !after.processes[pid]).length,
    newProcessCount: Object.keys(after.processes).filter(pid => !before.processes[pid]).length,
    before, after,
  };
}
const metricDelta = (before, after) => Object.fromEntries(['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount', 'ProcessTime'].filter(key => key in before && key in after).map(key => [key, after[key] - before[key]]));
async function geometry(page) {
  return page.evaluate(() => {
    const box = node => { const r = node.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; };
    return {
      viewport: [innerWidth, innerHeight, devicePixelRatio], scroll: [scrollX, scrollY],
      documentHeight: document.scrollingElement.scrollHeight,
      feedBox: box(document.querySelector('#performance-feed')),
      firstRows: [...document.querySelectorAll('#performance-feed > .ordinary-row')].slice(0, 3).map(box),
      slotBoxes: [...document.querySelectorAll('.diagnostic-reservation')].map(box),
    };
  });
}
function equalGeometry(left, right, path = 'geometry') {
  if (typeof left === 'number') {
    assert(Number.isFinite(left) && Number.isFinite(right) && Math.abs(left - right) <= .1, `${path}: flow geometry differs: ${left} / ${right}`);
    return;
  }
  assert.deepEqual(Object.keys(left), Object.keys(right), `${path}: geometry shapes differ`);
  for (const key of Object.keys(left)) equalGeometry(left[key], right[key], `${path}.${key}`);
}
function screenshotPixels(png) {
  assert(png.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'Screenshot is not PNG');
  let width, height, channels;
  const chunks = [];
  for (let offset = 8; offset < png.length;) {
    const length = png.readUInt32BE(offset), type = png.toString('ascii', offset + 4, offset + 8);
    const data = png.subarray(offset + 8, offset + 8 + length);
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      assert.equal(data[8], 8, 'Screenshot must use 8-bit channels');
      assert([2, 6].includes(data[9]), 'Screenshot must use RGB or RGBA');
      channels = data[9] === 2 ? 3 : 4;
      assert.equal(data[10], 0); assert.equal(data[11], 0); assert.equal(data[12], 0, 'Interlaced screenshots are unsupported');
    } else if (type === 'IDAT') chunks.push(data);
    offset += length + 12;
    if (type === 'IEND') break;
  }
  assert(width > 0 && height > 0 && channels && chunks.length, 'Incomplete PNG screenshot');
  const stride = width * channels, raw = inflateSync(Buffer.concat(chunks));
  assert.equal(raw.length, height * (stride + 1));
  const pixels = Buffer.alloc(width * height * 4), previous = Buffer.alloc(stride), row = Buffer.alloc(stride);
  const paeth = (a, b, c) => { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); return pa <= pb && pa <= pc ? a : pb <= pc ? b : c; };
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]; assert(filter <= 4, 'Unknown PNG filter');
    for (let x = 0; x < stride; x++) {
      const left = x >= channels ? row[x - channels] : 0, up = previous[x], upperLeft = x >= channels ? previous[x - channels] : 0;
      const predictor = filter === 0 ? 0 : filter === 1 ? left : filter === 2 ? up : filter === 3 ? Math.floor((left + up) / 2) : paeth(left, up, upperLeft);
      row[x] = (raw[y * (stride + 1) + 1 + x] + predictor) & 255;
    }
    for (let x = 0; x < width; x++) {
      const target = (y * width + x) * 4, source = x * channels;
      pixels[target] = row[source]; pixels[target + 1] = row[source + 1]; pixels[target + 2] = row[source + 2]; pixels[target + 3] = channels === 4 ? row[source + 3] : 255;
    }
    row.copy(previous);
  }
  return { width, height, pixelSha256: sha256(pixels) };
}
async function captureScreenshot(page, version, trial, phase) {
  await mkdir(screenshotDirectory, { recursive: true });
  const path = join(screenshotDirectory, `${version.name}-trial-${trial}-${phase}.png`);
  const png = await page.screenshot({ type: 'png', path, fullPage: false });
  return { path, pngSha256: sha256(png), ...screenshotPixels(png) };
}
async function performanceTrial(version, trial, port) {
  stage(`Launch ${version.name} trial ${trial}`);
  context = await chromium.launchPersistentContext(join(temporary, `${version.name}-${trial}`), {
    executablePath, headless: true, ignoreDefaultArgs: ['--disable-extensions'], viewport: { width: 1280, height: 900 },
    proxy: { server: `http://127.0.0.1:${port}` },
    args: ['--enable-unsafe-extension-debugging', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
  });
  context.setDefaultTimeout(90000);
  browserVersion = context.browser().version();
  const loader = await context.browser().newBrowserCDPSession();
  const { id } = await loader.send('Extensions.loadUnpacked', { path: version.path });
  await loader.detach();
  const ui = await context.newPage();
  ui.on('pageerror', error => errors.push(`${version.name} trial ${trial} UI: ${error}`));
  await ui.goto(`chrome-extension://${id}/options.html`);
  const state = await send(ui, { type: 'state', includeLogs: false });
  assert.equal(state.settings.enabled, true); assert.equal(state.settings.logging, false); assert.equal(state.settings.userRules, '');
  assert.deepEqual(state.settings.allowlist, []);
  assert.deepEqual(state.settings.groups, { ads: true, privacy: true, annoyances: false, vietnam: true });
  assert.deepEqual(state.engine.warnings, []);
  const enabledRulesets = await ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
  assert.deepEqual([...enabledRulesets].sort(), resources(version).filter(resource => resource.enabled).map(resource => resource.id).sort());
  const modeOrder = trial % 2 ? modes : [...modes].reverse();
  startup.push({ variant: version.name, trial, modeOrder, settings: state.settings, enabledRulesets, warnings: state.engine.warnings });
  for (const open of context.pages()) await open.close();
  const browserCdp = await context.browser().newBrowserCDPSession();
  for (const mode of modeOrder) {
    stage(`${version.name} trial ${trial}: ${mode}`);
    const page = await context.newPage();
    page.on('pageerror', error => errors.push(`${version.name} trial ${trial} ${mode}: ${error}`));
    await page.goto(`http://${fixture.host}/?mode=${mode}`);
    const expectedTargetHidden = mode === 'matched-output' || version.targetHidden;
    await inspectPage(page, expectedTargetHidden);
    await page.evaluate(() => {
      const feed = document.querySelector('#performance-feed'), fragment = document.createDocumentFragment();
      for (let index = 0; index < 1000; index++) { const row = document.createElement('article'); row.className = 'ordinary-row'; row.textContent = `Ordinary article ${index}`; fragment.append(row); }
      feed.append(fragment);
    });
    // Before screenshots precede the settle period, so capture/decoding is
    // outside idle, workload and compositor-drain measurement windows.
    const screenshots = mode === 'matched-output' ? { before: await captureScreenshot(page, version, trial, 'before') } : undefined;
    await page.waitForTimeout(15000);
    const beforeGeometry = await geometry(page);
    const cdp = await context.newCDPSession(page); await cdp.send('Performance.enable');
    const idleRendererBefore = metrics(await cdp.send('Performance.getMetrics'));
    const idleBefore = await processSnapshot(browserCdp);
    await page.waitForTimeout(idleMs);
    const idleAfter = await processSnapshot(browserCdp);
    const idleRendererAfter = metrics(await cdp.send('Performance.getMetrics'));
    const before = metrics(await cdp.send('Performance.getMetrics'));
    const beforeProcesses = await processSnapshot(browserCdp);
    const workload = await page.evaluate(async ({ markup, mode }) => {
      const feed = document.querySelector('#performance-feed'), longTasks = [];
      const observer = new PerformanceObserver(list => longTasks.push(...list.getEntries().map(item => ({ start: item.startTime, duration: item.duration }))));
      observer.observe({ type: 'longtask', buffered: true });
      const start = performance.now(); let previous = start;
      const intervals = [];
      for (let frame = 0; frame < 120; frame++) {
        await new Promise(requestAnimationFrame);
        const now = performance.now(); intervals.push(now - previous); previous = now;
        const fragment = document.createDocumentFragment();
        for (let index = 0; index < 20; index++) { const row = document.createElement('article'); row.className = 'ordinary-row'; row.textContent = `Updated article ${frame}/${index}`; fragment.append(row); }
        feed.append(fragment);
        if (frame % 10 === 0) {
          if (mode !== 'equal-geometry') feed.insertAdjacentHTML('beforeend', markup);
          else {
            const template = document.createElement('template'); template.innerHTML = markup;
            for (const ad of [...template.content.children]) {
              const slot = document.createElement('div'); slot.className = 'diagnostic-reservation'; slot.append(ad); feed.append(slot);
            }
          }
          history.replaceState({}, '', `/article/route-${frame}`);
        }
        while (feed.children.length > 1200) feed.firstElementChild.remove();
      }
      await new Promise(resolve => setTimeout(resolve, 0)); observer.disconnect();
      const sorted = [...intervals].sort((a, b) => a - b), tasks = longTasks.filter(item => item.start >= start);
      return {
        elapsedMs: performance.now() - start, frames: intervals.length, p95FrameIntervalMs: sorted[Math.floor(sorted.length * .95)],
        longTasks: tasks.length, longTaskMs: tasks.reduce((sum, item) => sum + item.duration, 0),
        feedChildren: feed.children.length, ordinaryRows: feed.querySelectorAll('.ordinary-row').length,
        ordinaryVisible: [...feed.querySelectorAll('.ordinary-row')].every(node => getComputedStyle(node).display !== 'none' && node.getBoundingClientRect().height > 0),
        targetSlots: [...document.querySelectorAll('[data-fixture-ad]')].map(node => getComputedStyle(node).display === 'none'),
      };
    }, { markup: fixture.ads, mode });
    const afterProcesses = await processSnapshot(browserCdp);
    const after = metrics(await cdp.send('Performance.getMetrics'));
    // Capture delayed compositor work separately; never fold it silently into
    // the historical workload window or subtract idle CPU from reported totals.
    await page.waitForTimeout(paintDrainMs);
    const drainProcesses = await processSnapshot(browserCdp);
    const drainMetrics = metrics(await cdp.send('Performance.getMetrics'));
    const afterGeometry = await geometry(page);
    if (screenshots) screenshots.after = await captureScreenshot(page, version, trial, 'after');
    if (mode === 'equal-geometry') {
      assert.equal(beforeGeometry.slotBoxes.length, fixture.positiveSelectors.length);
      assert.equal(afterGeometry.slotBoxes.length, workload.targetSlots.length);
      for (const shape of [beforeGeometry, afterGeometry]) assert(shape.slotBoxes.every(box => Math.abs(box[3] - slotHeight) <= .1), 'Reserved slot heights must remain visible and fixed');
    }
    assert.equal(workload.frames, 120); assert(workload.feedChildren <= 1200 && workload.ordinaryRows >= 1000); assert.equal(workload.ordinaryVisible, true);
    assert(workload.targetSlots.length > fixture.positiveSelectors.length);
    assert(workload.targetSlots.every(hidden => hidden === expectedTargetHidden));
    await inspectPage(page, expectedTargetHidden);
    const row = {
      variant: version.name, trial, mode, modeIndex: modeOrder.indexOf(mode), targetHidden: version.targetHidden, expectedTargetHidden,
      hidingSource: mode === 'matched-output' ? 'Identical page-owned CSS in both builds; baseline is a rendering counterfactual, not native ad coverage' : 'Native filtering only', screenshots,
      beforeGeometry, afterGeometry, workload,
      renderer: { idle: metricDelta(idleRendererBefore, idleRendererAfter), workload: metricDelta(before, after), paintDrain: metricDelta(after, drainMetrics), heapUsedBytes: after.JSHeapUsedSize },
      processWindows: { idle: processDelta(idleBefore, idleAfter), workload: processDelta(beforeProcesses, afterProcesses), paintDrain: processDelta(afterProcesses, drainProcesses), workloadAndDrain: processDelta(beforeProcesses, drainProcesses) },
    };
    samples.push(row);
    console.log('[CPU-DIAG] SAMPLE', JSON.stringify(row));
    await cdp.detach(); await page.close();
  }
  await browserCdp.detach(); await context.close(); context = undefined;
}
function describe(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2, min: sorted[0], max: sorted.at(-1) };
}
function summarize(rows) {
  const types = [...new Set(rows.flatMap(row => Object.keys(row.processWindows.workload.byType)))].sort();
  return {
    trials: rows.length,
    workloadCPUSeconds: describe(rows.map(row => row.processWindows.workload.cpuSeconds)),
    workloadCPUPerWallSecond: describe(rows.map(row => row.processWindows.workload.cpuSecondsPerWallSecond)),
    idleCPUPerWallSecond: describe(rows.map(row => row.processWindows.idle.cpuSecondsPerWallSecond)),
    paintDrainCPUSeconds: describe(rows.map(row => row.processWindows.paintDrain.cpuSeconds)),
    workloadAndDrainCPUSeconds: describe(rows.map(row => row.processWindows.workloadAndDrain.cpuSeconds)),
    workloadCPUByType: Object.fromEntries(types.map(type => [type, describe(rows.map(row => row.processWindows.workload.byType[type] || 0))])),
    rendererTaskSeconds: describe(rows.map(row => row.renderer.workload.TaskDuration)),
    rendererScriptSeconds: describe(rows.map(row => row.renderer.workload.ScriptDuration)),
    rendererStyleSeconds: describe(rows.map(row => row.renderer.workload.RecalcStyleDuration)),
    rendererHeapUsedBytes: describe(rows.map(row => row.renderer.heapUsedBytes)),
    p95FrameIntervalMs: describe(rows.map(row => row.workload.p95FrameIntervalMs)),
    summedRSSAfterMiB: describe(rows.map(row => row.processWindows.workload.after.summedRSSMiB)),
  };
}
try {
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  for (let trial = 1; trial <= trials; trial++) {
    for (const version of trial % 2 ? versions : [...versions].reverse()) await performanceTrial(version, trial, port);
    for (const mode of modes.filter(mode => mode !== 'original')) {
      const pair = samples.filter(row => row.trial === trial && row.mode === mode);
      assert.equal(pair.length, 2);
      for (const phase of ['beforeGeometry', 'afterGeometry']) equalGeometry(pair[0][phase], pair[1][phase], `trial${trial}.${mode}.${phase}`);
      geometryComparisons.push({ trial, mode, toleranceCSSPixels: .1, matchedBefore: true, matchedAfter: true });
      if (mode === 'matched-output') for (const phase of ['before', 'after']) {
        const baselineShot = pair.find(row => row.variant === 'baseline').screenshots[phase];
        const upgradedShot = pair.find(row => row.variant === 'upgraded').screenshots[phase];
        const equal = baselineShot.width === upgradedShot.width && baselineShot.height === upgradedShot.height && baselineShot.pixelSha256 === upgradedShot.pixelSha256;
        // Pixel equality is evidence to inspect, not a condition forced by
        // changing styles, masking regions, or dropping a mismatching trial.
        pixelComparisons.push({ trial, phase, equal, baseline: baselineShot, upgraded: upgradedShot });
      }
    }
  }
  for (const version of versions) {
    assert.equal((await provenance(version.path)).treeSha256, version.provenance.treeSha256, `${version.name} artifacts changed during diagnosis`);
    assert.equal(samples.filter(sample => sample.variant === version.name).length, trials * modes.length);
  }
  assert.deepEqual(errors, []);
  pass(`${samples.length} diagnostic phases completed with all filters and ordinary content preserved`);
  pass('Expected target hiding verified in every mode; normalized flow boxes matched within 0.1 CSS px before and after workload');
  if (modes.includes('matched-output')) pass('Matched-output screenshots recorded before and after workload; actual pixel equality is reported without masking or forced passes');
  pass('Build artifacts remained stable; original rules and content/YouTube scripts remained unchanged');
} catch (error) { fatal = error; }
finally {
  const cleanupErrors = [];
  try { await context?.close(); } catch (error) { cleanupErrors.push(String(error)); }
  if (server.listening) {
    try { server.closeAllConnections(); await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); } catch (error) { cleanupErrors.push(String(error)); }
  }
  if (!cleanupErrors.length) await rm(temporary, { recursive: true, force: true }).catch(error => cleanupErrors.push(String(error)));
  if (cleanupErrors.length) fatal = new AggregateError([...(fatal ? [fatal] : []), ...cleanupErrors], 'CPU diagnosis or cleanup failed');
  const summaries = modes.flatMap(mode => versions.map(version => {
    const rows = samples.filter(row => row.variant === version.name && row.mode === mode);
    return { mode, variant: version.name, ...(rows.length ? summarize(rows) : { trials: 0 }) };
  }));
  const contrasts = modes.flatMap(mode => {
    const left = summaries.find(row => row.mode === mode && row.variant === 'baseline');
    const right = summaries.find(row => row.mode === mode && row.variant === 'upgraded');
    if (!left?.trials || !right?.trials) return [];
    const cpuDelta = right.workloadCPUSeconds.median - left.workloadCPUSeconds.median;
    const gpuDelta = (right.workloadCPUByType.GPU?.median || 0) - (left.workloadCPUByType.GPU?.median || 0);
    return [{ mode, workloadCPUDeltaSeconds: cpuDelta, workloadCPUPercent: cpuDelta / left.workloadCPUSeconds.median * 100, gpuDeltaSeconds: gpuDelta,
      pairedCPUSeconds: samples.filter(row => row.variant === 'baseline' && row.mode === mode).map(row => ({ trial: row.trial, upgradedMinusBaseline: samples.find(other => other.variant === 'upgraded' && other.mode === mode && other.trial === row.trial)?.processWindows.workload.cpuSeconds - row.processWindows.workload.cpuSeconds })) }];
  });
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify({
    diagnosticOnly: true, completed: !fatal, browser: browserVersion, createdAt: new Date().toISOString(), trialsPerVariant: trials, modes,
    fixture: { kind: fixture.kind, host: fixture.host, rules: fixture.rules },
    fixtureMarkupSha256: Object.fromEntries(modes.map(mode => [mode, sha256(markupFor(mode))])),
    scope: 'Causal scene-geometry diagnostic on owned local HTTP structural fixtures, not a product feature or evidence of a universal performance improvement. Original performance runner and results are retained separately.',
    methodology: `Fresh profiles alternate build order; selected modes run in trial-rotated order on new documents. Each phase uses the original 1,000-row feed, 15-second settle, then a separate ${idleMs} ms idle window, 120 frames adding 20 rows per frame and all three ad targets every 10 frames, capped at 1,200 feed children, then a separately reported ${paintDrainMs} ms drain. Equal-geometry uses ${slotHeight} px flow-root wrappers that reserve equal ad-slot space and leave actual native display decisions intact. Matched-output instead adds identical page-owned CSS hiding the three AMP selectors in BOTH builds; baseline hiding in this mode is synthetic and is not credited to native coverage. Matched-output viewport PNGs are captured before the 15-second settle and after the complete drain window, decoded to RGBA and hashed without masks; PNGs are retained even if pixels differ. Geometry checks exclude ad children and compare viewport, feed, ordinary-row and placeholder boxes and document height within 0.1 CSS px. No forced GC, disabled filters, user rules or changed viewport. External DNS/HTTPS are blocked by the owned proxy.`,
    measurementLimits: 'All-process CPU and psRSS include Chrome and website; RSS can count shared pages twice and is not peak or extension-private RAM. Per-type renderer CPU can include service workers and other renderer processes; page CDP task/script/style metrics are recorded separately. Cross-process CPU snapshots are not an atomic GPU fence, so raw paint-drain and idle windows are retained without subtraction. New/exited processes and missing RSS PIDs are reported. Equal-geometry and matched-output change rendering conditions and are diagnostic only; neither replaces the original measurement or proves native baseline coverage. Screenshot equality is reported as an observation and is not forced.',
    provenance: versions.map(({ name, path, provenance, targetHidden, sourceSha256 }) => ({ name, path, ...provenance, targetHidden, sourceSha256 })), preservedFiles,
    startup, checks, stages, errors, samples, geometryComparisons, pixelComparisons, summaries, contrasts,
    temporaryProfileRemoved: cleanupErrors.length === 0, cleanupErrors, error: fatal ? String(fatal.stack || fatal) : null,
  }, null, 2));
}
if (fatal) throw fatal;
console.log(`${samples.length} CPU diagnostic phases completed; report: ${output}`);
