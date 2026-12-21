import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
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
const baseline = resolve(option('--baseline', '/private/tmp/safora-before-optimization-1.11.0/dist'));
const upgraded = resolve(option('--upgraded', join(root, 'dist')));
const output = resolve(option('--output', join(root, 'test-results/optimization-performance-report.json')));
const trials = Number(option('--trials', '3'));
assert(Number.isInteger(trials) && trials >= 3 && trials <= 5, 'Use 3–5 independent performance trials');
const idleTabs = Number(option('--idle-tabs', '1'));
const idleMs = Number(option('--idle-ms', '2000'));
const idleOnly = args.includes('--idle-only');
assert(Number.isInteger(idleTabs) && idleTabs >= 1 && idleTabs <= 8, 'Use 1–8 idle tabs');
assert(Number.isInteger(idleMs) && idleMs >= 2000 && idleMs <= 180000, 'Use 2–180 seconds of idle measurement');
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
assert(resources(versions[0]).some(resource => resource.id === 'ruleset_90002'), 'Baseline must include the Web supplement');
const webResource = resources(versions[1]).find(resource => resource.id === 'ruleset_90002');
assert(webResource, 'Upgraded build must include the Web supplement');
assert.deepEqual(resources(versions[1]), resources(versions[0]), 'Existing native ruleset declarations must remain unchanged');
for (const key of ['permissions', 'host_permissions', 'content_scripts']) {
  assert.deepEqual(versions[1].provenance.manifest[key], versions[0].provenance.manifest[key], `${key} must remain unchanged`);
}
const preservedFiles = [];
for (const file of ['content.js', 'youtube-main.js', ...resources(versions[0]).filter(resource => resource.id !== 'ruleset_90002').map(resource => resource.path)]) {
  const before = sha256(await readFile(join(baseline, file)));
  assert.equal(sha256(await readFile(join(upgraded, file))), before, `Existing artifact changed: ${file}`);
  preservedFiles.push({ path: file, sha256: before });
}
const webPack = parseCompactRuleset(webResource.id, JSON.parse(await readFile(join(upgraded, webResource.path), 'utf8')));
const webSourceLines = webPack.filterContent.split(/\r?\n/u);
const baselineWeb = parseCompactRuleset(webResource.id, JSON.parse(await readFile(join(baseline, webResource.path), 'utf8')));
const activeLines = content => content.split(/\r?\n/u).map(line => line.trim()).filter(line => line && !line.startsWith('!'));
assert(activeLines(baselineWeb.filterContent).every(line => activeLines(webPack.filterContent).includes(line)), 'Every existing Web rule must be retained');
assert.deepEqual(webPack.declarativeRules, baselineWeb.declarativeRules, 'Web native network rules must be identical');
assert(fixture.rules.every(rule => webSourceLines.includes(rule)), 'Every measured target must correspond to a shipped Web rule');

const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/u.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
const executablePath = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
const temporary = await mkdtemp(join(tmpdir(), 'safora-web-performance-'));
const samples = [], startup = [], stages = [], checks = [], errors = [], idleSamples = [], networkSamples = [], networkHits = [];
let context, browserVersion, fatal;
const pageMarkup = renderCoverageFixture(fixture).replace('</body>', '<div class="ad-banner-300">Preserved Base readiness marker</div><section id="performance-feed"></section></body>');
const server = createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname === '/native-network-probe.js') networkHits.push(url.searchParams.get('token'));
  response.setHeader('Cache-Control', 'no-store');
  if (url.hostname !== fixture.host) {
    response.writeHead(404); response.end('Owned benchmark proxy does not forward traffic');
    return;
  }
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(pageMarkup);
});
server.on('connect', (_request, socket) => socket.destroy());
function stage(description) { stages.push({ time: new Date().toISOString(), description }); console.log('STAGE', description); }
function pass(description) { checks.push(description); console.log('PASS', description); }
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
async function populateFeed(page) {
  await page.evaluate(() => {
    const feed = document.querySelector('#performance-feed');
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < 1000; index++) {
      const row = document.createElement('article'); row.className = 'ordinary-row'; row.textContent = `Ordinary article ${index}`; fragment.append(row);
    }
    feed.append(fragment);
  });
}
const metrics = value => Object.fromEntries(value.metrics.map(item => [item.name, item.value]));
async function processSnapshot(cdp) {
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const pids = processInfo.map(item => item.id).filter(id => Number.isInteger(id) && id > 0);
  assert(pids.length > 0, 'Browser process inventory is unavailable');
  const { stdout } = await promisify(execFile)('/bin/ps', ['-p', pids.join(','), '-o', 'pid=,rss=']);
  const rss = new Map(stdout.trim().split('\n').filter(Boolean).map(line => line.trim().split(/\s+/u).map(Number)));
  return {
    processes: Object.fromEntries(processInfo.map(item => [item.id, { type: item.type, cpuSeconds: item.cpuTime }])),
    summedRSSMiB: pids.reduce((sum, pid) => sum + (rss.get(pid) || 0), 0) / 1024,
    missingRSSPids: pids.filter(pid => !rss.has(pid)),
  };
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
  stage(`${version.name} trial ${trial}: extension loaded`);
  const ui = await context.newPage();
  ui.on('pageerror', error => errors.push(`${version.name} trial ${trial} UI: ${error}`));
  await ui.goto(`chrome-extension://${id}/options.html`, { waitUntil: 'domcontentloaded', timeout: 45000 });
  const state = await send(ui, { type: 'state', includeLogs: false });
  stage(`${version.name} trial ${trial}: options ready`);
  assert.equal(state.settings.enabled, true);
  assert.equal(state.settings.logging, false);
  assert.equal(state.settings.userRules, '');
  assert.deepEqual(state.settings.allowlist, []);
  assert.deepEqual(state.settings.groups, { ads: true, privacy: true, annoyances: false, vietnam: true });
  assert.deepEqual(state.engine.warnings, []);
  const enabledRulesets = await ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
  assert.deepEqual([...enabledRulesets].sort(), resources(version).filter(resource => resource.enabled).map(resource => resource.id).sort());
  startup.push({ variant: version.name, trial, settings: state.settings, enabledRulesets, warnings: state.engine.warnings });
  const worker = context.serviceWorkers().find(worker => new URL(worker.url()).host === id);
  assert(worker, 'Native counter inspection needs the loaded worker');
  for (const open of context.pages()) await open.close();
  const page = await context.newPage();
  page.on('pageerror', error => errors.push(`${version.name} trial ${trial} page: ${error}`));
  await page.goto(`http://${fixture.host}/`);
  await inspectPage(page, true);
  await populateFeed(page);
  const additionalPages = [];
  for (let index = 1; index < idleTabs; index++) {
    const extra = await context.newPage();
    extra.on('pageerror', error => errors.push(`${version.name} trial ${trial} tab ${index + 1}: ${error}`));
    await extra.goto(`http://${fixture.host}/?idle-tab=${index + 1}`);
    await inspectPage(extra, true);
    await populateFeed(extra);
    additionalPages.push(extra);
  }
  await page.waitForTimeout(15000);
  const cdp = await context.newCDPSession(page);
  await cdp.send('Performance.enable');
  const browserCdp = await context.browser().newBrowserCDPSession();
  const idleBefore = await processSnapshot(browserCdp);
  const idleStart = performance.now();
  await page.waitForTimeout(idleMs);
  const idleAfter = await processSnapshot(browserCdp);
  idleSamples.push({ variant: version.name, trial, tabs: idleTabs, elapsedMs: performance.now() - idleStart,
    cpuSeconds: Object.entries(idleAfter.processes).reduce((sum, [pid, process]) => sum + Math.max(0, process.cpuSeconds - (idleBefore.processes[pid]?.cpuSeconds || 0)), 0),
    before: idleBefore, after: idleAfter,
  });
  for (const openPage of [page, ...additionalPages]) {
    assert(!openPage.isClosed(), 'An idle tab closed during measurement');
    assert.equal(new URL(openPage.url()).hostname, fixture.host, 'An idle tab navigated away from the fixture');
    await inspectPage(openPage, true);
    assert.equal(await openPage.locator('#performance-feed > .ordinary-row').count(), 1000,
      'An idle tab lost its ordinary feed content');
  }
  for (const extra of additionalPages) await extra.close();
  if (idleOnly) {
    await cdp.detach(); await browserCdp.detach();
    await context.close(); context = undefined;
    return;
  }
  if (additionalPages.length) await page.waitForTimeout(2000);
  const before = metrics(await cdp.send('Performance.getMetrics'));
  const beforeProcesses = await processSnapshot(browserCdp);
  const workload = await page.evaluate(async markup => {
    const feed = document.querySelector('#performance-feed');
    const longTasks = [];
    const observer = new PerformanceObserver(list => longTasks.push(...list.getEntries().map(item => ({ start: item.startTime, duration: item.duration }))));
    observer.observe({ type: 'longtask', buffered: true });
    const start = performance.now(); let previous = start;
    const intervals = [];
    for (let frame = 0; frame < 120; frame++) {
      await new Promise(requestAnimationFrame);
      const now = performance.now(); intervals.push(now - previous); previous = now;
      const fragment = document.createDocumentFragment();
      for (let index = 0; index < 20; index++) {
        const row = document.createElement('article'); row.className = 'ordinary-row'; row.textContent = `Updated article ${frame}/${index}`; fragment.append(row);
      }
      feed.append(fragment);
      if (frame % 10 === 0) { feed.insertAdjacentHTML('beforeend', markup); history.replaceState({}, '', `/article/route-${frame}`); }
      while (feed.children.length > 1200) feed.firstElementChild.remove();
    }
    await new Promise(resolve => setTimeout(resolve, 0)); observer.disconnect();
    const sorted = [...intervals].sort((a, b) => a - b);
    const tasks = longTasks.filter(item => item.start >= start);
    return {
      elapsedMs: performance.now() - start, frames: intervals.length,
      p95FrameIntervalMs: sorted[Math.floor(sorted.length * .95)],
      longTasks: tasks.length, longTaskMs: tasks.reduce((sum, item) => sum + item.duration, 0),
      feedChildren: feed.children.length, ordinaryRows: feed.querySelectorAll('.ordinary-row').length,
      ordinaryVisible: [...feed.querySelectorAll('.ordinary-row')].every(node => getComputedStyle(node).display !== 'none' && node.getBoundingClientRect().height > 0),
      targetSlots: [...document.querySelectorAll('[data-fixture-ad]')].map(node => getComputedStyle(node).display === 'none'),
    };
  }, fixture.ads);
  const afterProcesses = await processSnapshot(browserCdp);
  const after = metrics(await cdp.send('Performance.getMetrics'));
  assert.equal(workload.frames, 120);
  assert(workload.feedChildren <= 1200 && workload.ordinaryRows >= 1000);
  assert.equal(workload.ordinaryVisible, true);
  assert(workload.targetSlots.length > fixture.positiveSelectors.length, 'Workload must include dynamically inserted ad components');
  assert(workload.targetSlots.every(hidden => hidden === (true)));
  await inspectPage(page, true);
  const row = {
    variant: version.name, trial, domain: fixture.host, workload,
    pageMetricDelta: Object.fromEntries(['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount'].map(key => [key, (after[key] || 0) - (before[key] || 0)])),
    rendererJSHeapUsedBytes: after.JSHeapUsedSize,
    browserProcessMetrics: {
      cpuSeconds: Object.entries(afterProcesses.processes).reduce((sum, [pid, process]) => sum + Math.max(0, process.cpuSeconds - (beforeProcesses.processes[pid]?.type === process.type ? beforeProcesses.processes[pid].cpuSeconds : 0)), 0),
      exitedProcessCount: Object.keys(beforeProcesses.processes).filter(pid => !afterProcesses.processes[pid]).length,
      newProcessCount: Object.keys(afterProcesses.processes).filter(pid => !beforeProcesses.processes[pid]).length,
      before: beforeProcesses, after: afterProcesses,
    },
  };
  samples.push(row);
  console.log('SAMPLE', JSON.stringify(row));
  const token = `${version.name}-${trial}`;
  const totalBefore = (await worker.evaluate(() => chrome.storage.local.get('total'))).total;
  const networkBefore = await processSnapshot(browserCdp), networkStarted = performance.now();
  const outcomes = await page.evaluate(token => Promise.all(Array.from({ length: 120 }, (_, index) => new Promise(resolve => {
    const node = document.createElement('script');
    let timeout;
    const finish = outcome => { clearTimeout(timeout); node.remove(); resolve(outcome); };
    timeout = setTimeout(() => finish('timeout'), 15000);
    node.onload = () => finish('load'); node.onerror = () => finish('error');
    node.src = `http://adsbynimbus.com/native-network-probe.js?token=${token}&index=${index}`;
    document.head.append(node);
  }))), token);
  assert(outcomes.every(outcome => outcome === 'error'), 'All old native ad probes must remain blocked');
  assert.equal(networkHits.filter(hit => hit === token).length, 0, 'A blocked ad probe reached the proxy');
  let totalAfter;
  for (let attempt = 0; attempt < 20; attempt++) {
    await page.waitForTimeout(attempt === 0 ? 1500 : 250);
    totalAfter = (await worker.evaluate(() => chrome.storage.local.get('total'))).total;
    if (totalAfter >= totalBefore + 120) break;
  }
  assert.equal(totalAfter - totalBefore, 120, 'All 120 native blocks must be persisted in real statistics');
  const networkAfter = await processSnapshot(browserCdp);
  networkSamples.push({ variant: version.name, trial, requests: 120, blockedBeforeServer: 120,
    persistedCount: totalAfter - totalBefore, elapsedMs: performance.now() - networkStarted,
    cpuSeconds: Object.entries(networkAfter.processes).reduce((sum, [pid, process]) => sum + Math.max(0, process.cpuSeconds - (networkBefore.processes[pid]?.cpuSeconds || 0)), 0),
    before: networkBefore, after: networkAfter,
  });

  await cdp.detach(); await browserCdp.detach();
  await context.close(); context = undefined;
}
function describe(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2, min: sorted[0], max: sorted.at(-1) };
}
try {
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  const port = server.address().port;
  for (let trial = 1; trial <= trials; trial++) {
    for (const version of trial % 2 ? versions : [...versions].reverse()) await performanceTrial(version, trial, port);
  }
  for (const version of versions) {
    assert.equal((await provenance(version.path)).treeSha256, version.provenance.treeSha256, `${version.name} artifacts changed during measurement`);
    assert.equal((idleOnly ? idleSamples : samples).filter(sample => sample.variant === version.name).length, trials);
  }
  assert.deepEqual(errors, []);
  pass(`${idleOnly ? idleSamples.length : samples.length} independent fresh-profile ${idleOnly ? 'idle' : 'DOM'} trials completed with original filters and logging off`);
  pass(idleOnly
    ? 'All three existing ad components remain hidden in both builds on every idle tab'
    : 'All three existing ad components remain hidden in both builds, including dynamic insertions');
  pass('All measured build artifacts remained stable and existing native rules/page/YouTube scripts were preserved');
} catch (error) { fatal = error; }
finally {
  const cleanupErrors = [];
  try { await context?.close(); } catch (error) { cleanupErrors.push(String(error)); }
  if (server.listening) {
    try { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); } catch (error) { cleanupErrors.push(String(error)); }
  }
  if (!cleanupErrors.length) await rm(temporary, { recursive: true, force: true }).catch(error => cleanupErrors.push(String(error)));
  if (cleanupErrors.length) fatal = new AggregateError([...(fatal ? [fatal] : []), ...cleanupErrors], 'Web benchmark or cleanup failed');
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify({
    completed: !fatal, browser: browserVersion, createdAt: new Date().toISOString(), trialsPerVariant: trials,
    fixture: { kind: fixture.kind, host: fixture.host, rules: fixture.rules, note: fixture.note },
    fixtureMarkupSha256: sha256(pageMarkup), sourceSha256: sha256(webPack.filterContent),
    scope: 'Controlled HTTP structural AMP components on local news layouts; no live AMP runtime or ad creatives. All traffic is restricted to an owned proxy; remote HTTPS is rejected and external DNS is disabled. This does not measure total ad-blocking effectiveness.',
    methodology: `Fresh profile per trial, alternating baseline/upgraded order, ${idleTabs} identical local tabs, 15-second settle, then ${idleMs}ms idle with Ads/Privacy/Vietnam enabled and logging off. ${idleOnly ? 'Idle-only mode stops after the multi-tab window.' : 'After idle, extra tabs close; the original single-tab DOM and 120-block workload runs as before.'} No competing browser tests should run during measurement.`,
    measurementLimits: 'Browser CPU sums all process CPU deltas; exited processes may undercount. ps RSS is a sum of process snapshots, not a continuous peak, may double-count shared pages, and includes Chrome plus website memory. Playwright/CDP may keep the extension worker awake. This controlled short run does not measure hours-long use, streaming, real social feeds, or CPU/RAM superiority across the Internet.',
    provenance: versions.map(({ name, path, provenance }) => ({ name, path, ...provenance })), preservedFiles,
    checks, startup, stages, errors, samples, idleSamples, networkSamples, networkHits,
    idleSummary: versions.map(version => {
      const rows = idleSamples.filter(sample => sample.variant === version.name);
      return { variant: version.name, tabs: idleTabs, trials: rows.length,
        cpuSeconds: describe(rows.map(row => row.cpuSeconds)),
        summedBrowserRSSBeforeMiB: describe(rows.map(row => row.before.summedRSSMiB)),
        summedBrowserRSSAfterMiB: describe(rows.map(row => row.after.summedRSSMiB)) };
    }),
    performanceSummary: versions.map(version => {
      const rows = samples.filter(sample => sample.variant === version.name);
      return { variant: version.name, trials: rows.length, ...(rows.length ? {
        rendererTaskSeconds: describe(rows.map(row => row.pageMetricDelta.TaskDuration)),
        rendererScriptSeconds: describe(rows.map(row => row.pageMetricDelta.ScriptDuration)),
        rendererRecalcStyleSeconds: describe(rows.map(row => row.pageMetricDelta.RecalcStyleDuration)),
        rendererJSHeapUsedBytes: describe(rows.map(row => row.rendererJSHeapUsedBytes)),
        p95FrameIntervalMs: describe(rows.map(row => row.workload.p95FrameIntervalMs)),
        longTaskCount: describe(rows.map(row => row.workload.longTasks)),
        browserCPUSeconds: describe(rows.map(row => row.browserProcessMetrics.cpuSeconds)),
        summedBrowserRSSBeforeMiB: describe(rows.map(row => row.browserProcessMetrics.before.summedRSSMiB)),
        summedBrowserRSSAfterMiB: describe(rows.map(row => row.browserProcessMetrics.after.summedRSSMiB)),
      } : {}) };
    }),
    temporaryProfileRemoved: cleanupErrors.length === 0, cleanupErrors, error: fatal ? String(fatal.stack || fatal) : null,
  }, null, 2));
}
if (fatal) throw fatal;
console.log(`${idleOnly ? idleSamples.length : samples.length} Web performance samples completed; report: ${output}`);
