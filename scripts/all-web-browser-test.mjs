import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const build = resolve(root, 'dist');
const output = join(root, 'test-results/all-web-browser-report.json');
const manifest = JSON.parse(await readFile(join(build, 'manifest.json'), 'utf8'));
const snapshot = JSON.parse(await readFile(join(build, 'filter-snapshot.json'), 'utf8'));
const provenance = { version: manifest.version, packagedNetworkRules: snapshot.networkRules };
const artifactFiles = ['background.js', 'content.js', 'youtube-main.js', 'filter-snapshot.json'];
for (const file of artifactFiles) provenance[`${file}Sha256`] = createHash('sha256').update(await readFile(join(build, file))).digest('hex');
const sampleDefinitions = [
  { group: 'ads', filterId: 2, host: 'resourcelow.com' },
  { group: 'privacy', filterId: 3, host: 'analytics-event.com' },
  { group: 'vietnam', filterId: 214, host: 'ads-cdn.fptplay.net' },
];
const samples = [];
for (const sample of sampleDefinitions) {
  const rules = JSON.parse(await readFile(join(build, `filters/declarative/ruleset_${sample.filterId}/ruleset_${sample.filterId}.json`), 'utf8'));
  const matching = rules.filter(rule => rule.action.type === 'block' && rule.condition.urlFilter === `||${sample.host}^` && !rule.condition.initiatorDomains);
  assert(matching.length, `Missing packaged ${sample.group} fixture rule`);
  samples.push({ ...sample, ruleIds: matching.map(rule => rule.id), rulesetId: `ruleset_${sample.filterId}` });
}
const rules = JSON.parse(await readFile(join(build, 'filters/declarative/ruleset_2/ruleset_2.json'), 'utf8'));
const packagedBase = JSON.parse(rules.filter(rule => rule.metadata).map(rule => rule.metadata.chunk || '').join('')).filterContent;
assert(packagedBase.split(/\r?\n/).includes('##.ad-banner-300'), 'Packaged Base CSS fixture selector missing');

const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/.test(name)).sort((left, right) => Number(right.split('-')[1]) - Number(left.split('-')[1]));
const executable = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
const profile = await mkdtemp(join(tmpdir(), 'rea-all-web-'));
const requests = [];
const checks = [];
const coverage = [];
const stages = [];
const resourceEvents = [];
let context;
let fatal;
let port;
let interrupted = false;
let interruptClosing;
const origin = host => `http://${host}:${port}`;
const pageKinds = [
  { kind: 'vietnamese-news', host: 'news.example.test', title: 'Tin tức tiếng Việt', main: '<article id="ordinary">Nội dung bài báo bình thường</article>' },
  { kind: 'shopping', host: 'shop.example.test', title: 'Cửa hàng thử nghiệm', main: '<main id="ordinary">Sản phẩm bình thường <button id="buy">Thêm vào giỏ</button><output id="cart">0</output></main>' },
  { kind: 'forum-spa', host: 'forum.example.test', title: 'Diễn đàn thử nghiệm', main: '<main id="ordinary">Bài thảo luận bình thường <div id="feed"></div></main>' },
  { kind: 'non-youtube-video', host: 'video.example.test', title: 'Trang video thử nghiệm', main: '<main id="ordinary"><video controls aria-label="Nội dung video bình thường"></video><p>Trình phát video thông thường</p></main>' },
  { kind: 'nested-cross-origin-frames', host: 'portal.example.test', title: 'Cổng thông tin có iframe', main: '<main id="ordinary">Nội dung cổng thông tin bình thường</main>' },
];
function html(kind, frames = '') {
  return `<!doctype html><html><head><meta charset="utf-8"><title>${kind.title}</title><style>body{font:16px system-ui}main,article{min-height:30px}.ad-banner-300,.personal-slot,.extended-slot{min-height:20px}iframe{width:500px;height:230px}</style></head><body>${kind.main}<div class="ad-banner-300">Packaged Base cosmetic slot</div><div class="personal-slot">Personal cosmetic slot</div><div class="extended-slot">Controlled sponsored fixture</div><img id="ordinary-image" src="/ordinary.svg" alt="Ordinary image">${frames}<script src="/ordinary.js"></script></body></html>`;
}
const server = createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  requests.push({ host: url.hostname, path: url.pathname, token: url.searchParams.get('token') });
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Access-Control-Allow-Origin', '*');
  if (url.pathname === '/ordinary.js') {
    response.setHeader('Content-Type', 'application/javascript');
    response.end('window.ordinaryScriptRan=true;document.querySelector("#buy")?.addEventListener("click",()=>document.querySelector("#cart").value="1");');
  } else if (url.pathname === '/ordinary.svg') {
    response.setHeader('Content-Type', 'image/svg+xml');
    response.end('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="green"/></svg>');
  } else if (url.pathname === '/ordinary-api') {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ ordinary: true, adSlots: ['A legitimate application field outside YouTube'] }));
  } else if (url.pathname === '/network-probe.js') {
    response.setHeader('Content-Type', 'application/javascript');
    response.end('window.networkProbeExecuted=(window.networkProbeExecuted||0)+1;');
  } else if (url.pathname === '/frame-one') {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(html({ title: 'First cross-origin child', main: '<main id="ordinary">Ordinary frame one</main>' }, `<iframe src="${origin('deep.widgets.example.test')}/frame-two"></iframe>`));
  } else if (url.pathname === '/frame-two') {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(html({ title: 'Second cross-origin child', main: '<main id="ordinary">Ordinary frame two</main>' }));
  } else {
    const kind = pageKinds.find(kind => kind.host === url.hostname);
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(kind ? html(kind, kind.kind === 'nested-cross-origin-frames' ? `<iframe src="${origin('widgets.example.test')}/frame-one"></iframe>` : '') : '<!doctype html><title>Unknown fixture</title>');
  }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
port = server.address().port;
const record = description => { checks.push(description); console.log('CHECK', description); };
const stage = description => { stages.push({ time: new Date().toISOString(), description }); console.log('STAGE', description); };
const onInterrupt = () => {
  interrupted = true;
  stage('Interrupted; closing owned browser before reporting and cleaning up');
  if (context) interruptClosing = context.close().catch(() => {});
};
process.once('SIGINT', onInterrupt);
stage(`Owned temporary profile: ${profile}`);
async function bounded(operation, timeoutMs, label) {
  let timer;
  try {
    return await Promise.race([operation, new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${timeoutMs}ms; recent network events: ${JSON.stringify(resourceEvents.slice(-6))}`)), timeoutMs);
    })]);
  } finally { clearTimeout(timer); }
}
const waitForDisplay = (frame, selectors, hidden = true) => frame.waitForFunction(({ selectors, hidden }) => selectors.every(selector => {
  const element = document.querySelector(selector);
  return element && (getComputedStyle(element).display === 'none') === hidden;
}), { selectors, hidden });
async function inspectOrdinary(frame) {
  await frame.waitForFunction(() => window.ordinaryScriptRan === true && document.querySelector('#ordinary-image').complete);
  assert.equal(await frame.locator('#ordinary').isVisible(), true);
  const image = await frame.locator('#ordinary-image').evaluate(image => ({ complete: image.complete, width: image.naturalWidth }));
  assert(image.complete && image.width > 0);
  const payload = await frame.evaluate(() => fetch('/ordinary-api').then(response => response.json()));
  assert.equal(payload.ordinary, true);
  assert.deepEqual(payload.adSlots, ['A legitimate application field outside YouTube']);
}
async function probeNetwork(frame, token, expectedBlocked = true, selectedSamples = samples) {
  stage(`Network probe ${token} starting on ${frame.url()}; expected ${expectedBlocked ? 'blocked' : 'allowed'}`);
  const outcomes = await bounded(frame.evaluate(async ({ samples, port, token }) => {
    const outcomes = [];
    for (const sample of samples) {
      const url = `http://${sample.host}:${port}/network-probe.js?token=${token}-${sample.group}`;
      const event = await new Promise(resolve => {
        const script = document.createElement('script');
        let timer;
        const finish = event => { clearTimeout(timer); script.onload = null; script.onerror = null; script.remove(); resolve(event); };
        script.src = url; script.onload = () => finish('load'); script.onerror = () => finish('error');
        timer = setTimeout(() => finish('timeout'), 90000);
        document.head.append(script);
      });
      outcomes.push({ group: sample.group, loaded: event === 'load', event });
    }
    return outcomes;
  }, { samples: selectedSamples, port, token }), selectedSamples.length * 90000 + 5000, `Network probe ${token}`);
  assert(outcomes.every(outcome => outcome.event !== 'timeout'), JSON.stringify({ token, expectedBlocked, outcomes, resourceEvents: resourceEvents.slice(-12) }));
  assert(outcomes.every(outcome => outcome.loaded === !expectedBlocked), JSON.stringify({ token, expectedBlocked, outcomes }));
  for (const sample of selectedSamples) {
    const hits = requests.filter(request => request.token === `${token}-${sample.group}` && request.path === '/network-probe.js');
    assert.equal(hits.length, expectedBlocked ? 0 : 1, `${token} ${sample.group} server hits`);
  }
  stage(`Network probe ${token} completed: ${outcomes.map(outcome => `${outcome.group}=${outcome.event}`).join(', ')}`);
  return outcomes;
}

try {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: executable, headless: true, ignoreDefaultArgs: ['--disable-extensions'], viewport: { width: 1280, height: 900 },
    args: [`--disable-extensions-except=${build}`, `--load-extension=${build}`, '--no-proxy-server', `--host-resolver-rules=MAP *.example.test 127.0.0.1, ${samples.map(sample => `MAP ${sample.host} 127.0.0.1`).join(', ')}, MAP raw.githubusercontent.com ~NOTFOUND`],
  });
  if (interrupted) throw new Error('Cross-web verification interrupted during browser startup');
  context.setDefaultTimeout(90000);
  const recordResource = (event, request, details = {}) => {
    if (!request.url().includes('/network-probe.js') || resourceEvents.length >= 500) return;
    resourceEvents.push({ time: new Date().toISOString(), event, url: request.url(), resourceType: request.resourceType(), ...details });
  };
  context.on('request', request => recordResource('request', request));
  context.on('requestfailed', request => recordResource('requestfailed', request, { error: request.failure()?.errorText }));
  context.on('response', response => recordResource('response', response.request(), { status: response.status() }));
  const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 30000 });
  const extensionId = new URL(worker.url()).host;
  const ui = await context.newPage();
  await ui.goto(`chrome-extension://${extensionId}/options.html`);
  const send = async message => {
    const label = `${message.type}${message.patch ? ` (${Object.keys(message.patch).join(', ')})` : ''}`;
    stage(`Extension request ${label} starting`);
    const started = performance.now();
    const reply = await bounded(ui.evaluate(message => chrome.runtime.sendMessage(message), message), 90000, `Extension request ${label}`);
    assert.equal(reply?.ok, true, JSON.stringify(reply));
    stage(`Extension request ${label} completed in ${Math.round(performance.now() - started)}ms`);
    return reply.data;
  };
  const initial = await send({ type: 'state', includeLogs: false });
  assert.equal(initial.settings.logging, false);
  assert.equal(initial.settings.userRules, '');
  assert.deepEqual(initial.settings.groups, { ads: true, privacy: true, security: true, annoyances: false, vietnam: true });
  for (const sample of samples) {
    const outcome = await worker.evaluate(({ url, initiator }) => chrome.declarativeNetRequest.testMatchOutcome({ url, initiator, type: 'script' }), { url: `${origin(sample.host)}/network-probe.js`, initiator: origin('news.example.test') });
    assert(outcome.matchedRules.some(rule => rule.rulesetId === sample.rulesetId && sample.ruleIds.includes(rule.ruleId)), JSON.stringify({ sample, outcome }));
  }
  record('Default Ads, Privacy and Vietnamese groups match real packaged static DNR rules without personal network filters');
  const pages = [];
  for (const kind of pageKinds) {
    const page = await context.newPage();
    await page.goto(origin(kind.host));
    await waitForDisplay(page, ['.ad-banner-300']);
    await inspectOrdinary(page.mainFrame());
    if (kind.kind === 'shopping') { await page.locator('#buy').click(); assert.equal(await page.locator('#cart').textContent(), '1'); }
    if (kind.kind === 'non-youtube-video') assert.equal(await page.locator('video[controls]').count(), 1);
    if (kind.kind === 'nested-cross-origin-frames') await page.waitForFunction(() => document.querySelector('iframe')?.contentWindow !== null);
    if (kind.kind === 'nested-cross-origin-frames') {
      await page.waitForEvent('framenavigated', { predicate: frame => frame.url().endsWith('/frame-two'), timeout: 1000 }).catch(() => {});
      await page.waitForFunction(() => document.querySelector('iframe') !== null);
      for (let attempt = 0; attempt < 100 && page.frames().length < 3; attempt++) await page.waitForTimeout(50);
      assert.equal(page.frames().length, 3);
    }
    const frames = page.frames();
    const row = { kind: kind.kind, origin: origin(kind.host), frames: [] };
    for (let index = 0; index < frames.length; index++) {
      const frame = frames[index];
      await waitForDisplay(frame, ['.ad-banner-300']);
      await inspectOrdinary(frame);
      row.frames.push({ origin: new URL(frame.url()).origin, packagedCosmeticHidden: true, ordinaryContentIntact: true, network: await probeNetwork(frame, `${kind.kind}-${index}`) });
    }
    pages.push({ kind, page, row });
    coverage.push(row);
  }
  record('Packaged Base cosmetics and static Ad / Tracking / ABPVN blocking protect five site layouts and two nested cross-origin iframe levels; ordinary scripts, images, JSON and shopping controls work');
  const expectedTotal = coverage.reduce((total, item) => total + item.frames.length * samples.length, 0);
  await ui.waitForFunction(async expected => {
    const reply = await chrome.runtime.sendMessage({ type: 'state', includeLogs: false });
    return reply.ok && reply.data.total === expected;
  }, expectedTotal);
  const defaultState = await send({ type: 'state', includeLogs: false });
  assert.deepEqual(defaultState.logs, []);
  assert.equal(defaultState.total, expectedTotal);
  record('Blocked requests are counted across all fixture tabs while optional logging remains off');

  const news = pages[0].page;
  const canceledSample = samples[0];
  const disabledStaticIds = async () => {
    stage(`Reading disabled static IDs for ${canceledSample.rulesetId}`);
    const disabled = await bounded(worker.evaluate(rulesetId => chrome.declarativeNetRequest.getDisabledRuleIds({ rulesetId }), canceledSample.rulesetId), 90000, 'Chrome disabled static rule lookup');
    stage(`Disabled static IDs: ${JSON.stringify(disabled)}`);
    return disabled;
  };
  const verifyStaticCancellation = async token => {
    const disabled = await disabledStaticIds();
    assert(canceledSample.ruleIds.every(ruleId => disabled.includes(ruleId)), JSON.stringify({ canceledSample, disabled }));
    await probeNetwork(news.mainFrame(), token, false, [canceledSample]);
  };
  stage(`Installing personal static $badfilter for ${canceledSample.host}`);
  await send({ type: 'settings', patch: { userRules: `||${canceledSample.host}^$badfilter` } });
  await verifyStaticCancellation('badfilter-initial');
  await probeNetwork(news.mainFrame(), 'badfilter-other-groups', true, samples.slice(1));
  for (const { name, patch } of [
    { name: 'theme', patch: { theme: 'dark' } },
    { name: 'allowlist', patch: { allowlist: ['unrelated.example.test'] } },
    { name: 'group-change', patch: { groups: { privacy: false } } },
    { name: 'group-restore', patch: { groups: { privacy: true } } },
  ]) {
    stage(`Checking static $badfilter persistence across ${name}`);
    await send({ type: 'settings', patch });
    await verifyStaticCancellation(`badfilter-${name}`);
  }
  stage('Removing personal static $badfilter and unrelated allowlist entry');
  await send({ type: 'settings', patch: { userRules: '', allowlist: [] } });
  const restoredStaticIds = await disabledStaticIds();
  assert(canceledSample.ruleIds.every(ruleId => !restoredStaticIds.includes(ruleId)));
  await probeNetwork(news.mainFrame(), 'badfilter-removed');
  record('Personal $badfilter cancels every duplicate packaged source, survives theme/allowlist/group changes, preserves unrelated static protection and restores blocks when removed');

  const personalRules = 'example.test##.personal-slot\nexample.test#?#div.extended-slot:contains(Controlled sponsored fixture)\nexample.test##+js(set-constant, crossWebGuard, true)';
  stage('Installing native personal CSS, ExtendedCSS and MAIN scriptlet fixtures');
  await send({ type: 'settings', patch: { userRules: personalRules } });
  for (const { kind, page, row } of pages) {
    await page.reload();
    if (kind.kind === 'nested-cross-origin-frames') for (let attempt = 0; attempt < 100 && page.frames().length < 3; attempt++) await page.waitForTimeout(50);
    for (const frame of page.frames()) {
      await waitForDisplay(frame, ['.personal-slot', '.extended-slot']);
      await frame.waitForFunction(() => window.crossWebGuard === true);
      await inspectOrdinary(frame);
    }
    row.personalCosmeticExtendedCssAndScriptlet = true;
  }
  const forum = pages.find(item => item.kind.kind === 'forum-spa').page;
  await forum.evaluate(() => {
    history.pushState({}, '', '/discussion/next');
    document.querySelector('#feed').innerHTML = '<article class="dynamic-ordinary">A new ordinary comment</article><aside class="personal-slot">Dynamically inserted advertising</aside><div class="extended-slot">Controlled sponsored fixture after SPA route</div>';
  });
  await forum.waitForFunction(() => [...document.querySelectorAll('.personal-slot,.extended-slot')].every(element => getComputedStyle(element).display === 'none'));
  assert.equal(await forum.locator('.dynamic-ordinary').isVisible(), true);
  record('Native personal CSS, ExtendedCSS and MAIN scriptlets apply on every site/frame; dynamic SPA insertion remains filtered without hiding ordinary comments');

  const portal = pages.find(item => item.kind.kind === 'nested-cross-origin-frames').page;
  const portalTabId = await worker.evaluate(url => chrome.tabs.query({}).then(tabs => tabs.find(tab => tab.url === url)?.id), portal.url());
  assert(Number.isInteger(portalTabId));
  await send({ type: 'toggleSite', tabId: portalTabId, enabled: false });
  await waitForDisplay(portal, ['.personal-slot'], false);
  await portal.waitForLoadState('load');
  for (let attempt = 0; attempt < 100 && portal.frames().length < 3; attempt++) await portal.waitForTimeout(50);
  for (let index = 0; index < portal.frames().length; index++) {
    const frame = portal.frames()[index];
    await waitForDisplay(frame, ['.ad-banner-300', '.personal-slot'], false);
    assert.equal(await frame.evaluate(() => Object.hasOwn(window, 'crossWebGuard')), false);
    await inspectOrdinary(frame);
    await probeNetwork(frame, `allowlisted-portal-${index}`, false);
  }
  const disabled = await send({ type: 'state', tabId: portalTabId, includeLogs: false });
  assert.equal(disabled.protected, false);
  assert.equal(disabled.tab.network, 0);
  await send({ type: 'toggleSite', tabId: portalTabId, enabled: true });
  await waitForDisplay(portal, ['.ad-banner-300', '.personal-slot']);
  await probeNetwork(portal.mainFrame(), 'reprotected-portal');
  record('Per-site toggle bypasses packaged and personal filtering for parent and cross-origin descendants, then restores protection');
  await send({ type: 'settings', patch: { enabled: false } });
  await news.reload();
  await waitForDisplay(news, ['.ad-banner-300', '.personal-slot'], false);
  await probeNetwork(news.mainFrame(), 'global-disabled-news', false);
  await send({ type: 'settings', patch: { enabled: true } });
  await news.reload();
  await waitForDisplay(news, ['.ad-banner-300']);
  await probeNetwork(news.mainFrame(), 'global-enabled-news');
  record('Global switch disables and restores filtering on ordinary non-YouTube websites');
} catch (error) {
  fatal = error;
} finally {
  const browserVersion = context?.browser()?.version();
  const cleanupErrors = [];
  await interruptClosing;
  try { await context?.close(); } catch (error) { cleanupErrors.push(error); }
  try { await new Promise((ready, reject) => server.close(error => error ? reject(error) : ready())); } catch (error) { cleanupErrors.push(error); }
  if (!cleanupErrors.length) {
    try { await rm(profile, { recursive: true, force: true }); } catch (error) { cleanupErrors.push(error); }
  }
  for (const file of artifactFiles) {
    const digest = createHash('sha256').update(await readFile(join(build, file))).digest('hex');
    if (digest !== provenance[`${file}Sha256`]) cleanupErrors.push(new Error(`Build artifact changed during verification: ${file}`));
  }
  if (cleanupErrors.length) fatal = new AggregateError([...(fatal ? [fatal] : []), ...cleanupErrors], `Cross-web verification/cleanup failed; inspect owned profile ${profile}`);
  if (interrupted && !fatal) fatal = new Error('Cross-web verification interrupted');
  process.removeListener('SIGINT', onInterrupt);
  await mkdir(join(root, 'test-results'), { recursive: true });
  await writeFile(output, JSON.stringify({ completed: !fatal, browser: browserVersion, provenance, scope: 'Actual Chrome, local synthetic fixtures only; public domains used for packaged DNR requests resolve to the owned local server. This does not establish universal real-website or video-ad coverage.', loggingEnabled: false, packagedCosmeticRule: '##.ad-banner-300', staticSamples: samples, checks, coverage, stages, resourceEvents, serverProbeRequests: requests.filter(request => request.path === '/network-probe.js'), error: fatal ? String(fatal.stack || fatal) : undefined }, null, 2));
}
if (fatal) throw fatal;
console.log(`${checks.length} cross-web checks passed; report: ${output}`);
