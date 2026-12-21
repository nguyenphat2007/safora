import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { cp, mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';
import { ROOT, option, provenance } from './ubol-comparison-shared.mjs';

const args = process.argv.slice(2);
const baselinePath = resolve(option(args, '--baseline', '/private/tmp/safora-before-adguard-1.14.0/dist'));
const upgradedPath = resolve(option(args, '--upgraded', join(ROOT, 'dist')));
const output = resolve(option(args, '--output', join(ROOT, 'test-results/adguard-integration-browser-report.json')));
const artifacts = { baseline: await provenance(baselinePath), upgraded: await provenance(upgradedPath) };
assert.equal(artifacts.baseline.version, '1.14.0');
assert.notEqual(artifacts.upgraded.version, artifacts.baseline.version);
const scratch = await mkdtemp(join(tmpdir(), 'safora-adguard-integration-'));
const profile = join(scratch, 'profile'), installPath = join(scratch, 'extension');
const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
const executablePath = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
const hits = [], results = [], observations = {}, errors = [], phases = [], consoleMessages = [], startupDiagnostics = [];
let phase = 'preparing fixtures';
function stage(message) { phase = message; phases.push({ at: new Date().toISOString(), message }); console.log('STAGE', message); }
async function bounded(promise, milliseconds, label) {
  let timer;
  try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Harness timeout (${milliseconds} ms): ${label}`)), milliseconds); })]); }
  finally { clearTimeout(timer); }
}
let diagnosticPending = false;
async function diagnosticSnapshot() {
  if (diagnosticPending || !context || !ui || ui.isClosed()) return;
  diagnosticPending = true;
  const snapshot = { at: new Date().toISOString(), phase };
  try {
    snapshot.directApis = await bounded(ui.evaluate(async () => {
      const [stored, enabledRulesets, dynamicRules] = await Promise.all([
        chrome.storage.local.get(null), chrome.declarativeNetRequest.getEnabledRulesets(), chrome.declarativeNetRequest.getDynamicRules(),
      ]);
      return { storageKeys: Object.keys(stored), storedSettings: stored.settings, enabledRulesets, dynamicRules: dynamicRules.length };
    }), 10000, 'direct storage and DNR diagnostic');
  } catch (error) { snapshot.directApiError = String(error); }
  try {
    const cdp = await context.browser().newBrowserCDPSession();
    snapshot.processes = (await bounded(cdp.send('SystemInfo.getProcessInfo'), 10000, 'Chrome process CPU diagnostic')).processInfo;
    snapshot.targets = (await bounded(cdp.send('Target.getTargets'), 10000, 'Chrome target diagnostic')).targetInfos.map(target => ({ type: target.type, url: target.url, attached: target.attached }));
    await cdp.detach();
  } catch (error) { snapshot.cdpError = String(error); }
  startupDiagnostics.push(snapshot); console.log('DIAGNOSTIC', JSON.stringify(snapshot)); diagnosticPending = false;
}
const heartbeat = setInterval(() => {
  console.log('WAITING', phase);
  if (phase === 'RPC state') void diagnosticSnapshot();
}, 30000);
const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Access-Control-Allow-Origin', '*');
  const url = new URL(request.url, `http://${request.headers.host}`);
  if (url.pathname.endsWith('.js')) {
    hits.push(url.href); response.setHeader('Content-Type', 'application/javascript'); response.end('/* inert local request probe */'); return;
  }
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end('<!doctype html><title>Safora integration fixture</title><h1>Ordinary account content</h1><div class="always-hidden">Cosmetic readiness control</div><div data-label="+js(ad)">Literal marker CSS target</div><button id="normal">Ordinary control</button>');
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const port = server.address().port, origin = `http://site.fixture.example.test:${port}`;
const personalRules = [
  '!#if env_firefox', '||account.fixture.example.test^$script', '!#else', '||ads.fixture.example.test^$script', '!#endif',
  '||assets.fixture.example.test^*path+js(foo^$script',
  'site.fixture.example.test##.always-hidden',
  'site.fixture.example.test##[data-label="+js(ad)"]',
  'site.fixture.example.test##+js(set-constant, guardFixture, true)',
  'site.fixture.example.test#$#abort-on-property-read abpGuardFixture',
].join('\n');
let context, ui, worker, extensionId, browserVersion, fatal;
function pass(message) { results.push(message); console.log('PASS', message); }
async function send(message) {
  stage(`RPC ${message.type}${message.patch ? ': ' + Object.keys(message.patch).join(',') : ''}`);
  const reply = await bounded(ui.evaluate(message => chrome.runtime.sendMessage(message), message), 120000, `RPC ${message.type}`);
  assert.equal(reply?.ok, true, JSON.stringify(reply)); return reply.data;
}
async function launch(install = false) {
  stage('launching isolated Chrome');
  context = await chromium.launchPersistentContext(profile, {
    executablePath, headless: true, ignoreDefaultArgs: ['--disable-extensions'], viewport: { width: 1280, height: 900 },
    args: ['--enable-unsafe-extension-debugging', '--no-proxy-server', '--host-resolver-rules=MAP *.example.test 127.0.0.1, MAP resourcelow.com 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
  });
  context.setDefaultTimeout(90000); browserVersion = context.browser().version();
  context.on('weberror', event => errors.push({ url: event.page()?.url(), message: event.error().message }));
  context.on('console', message => {
    if (!['error', 'warning'].includes(message.type())) return;
    const detail = { type: message.type(), text: message.text().slice(0, 2000), location: message.location() };
    if (consoleMessages.length < 100) consoleMessages.push(detail);
    console.log('BROWSER', detail.type, detail.text.slice(0, 700));
  });
  if (install) {
    const cdp = await context.browser().newBrowserCDPSession();
    stage('loading unpacked extension');
    extensionId = (await bounded(cdp.send('Extensions.loadUnpacked', { path: installPath }), 240000, 'Extensions.loadUnpacked')).id; await cdp.detach();
  }
  stage('waiting for extension worker');
  worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 120000 });
  assert.equal(new URL(worker.url()).host, extensionId);
  stage('opening extension options');
  ui = await context.newPage(); await ui.goto(`chrome-extension://${extensionId}/options.html`);
  return send({ type: 'state' });
}
async function reloadInstalledExtension() {
  stage('explicitly reloading upgraded extension, preserving its storage');
  const previousWorker = worker, previousUi = ui;
  const nextWorker = context.waitForEvent('serviceworker', { predicate: candidate => candidate !== previousWorker && new URL(candidate.url()).host === extensionId, timeout: 120000 });
  await previousUi.evaluate(() => chrome.runtime.reload()).catch(error => {
    if (!/context.*destroyed|Target.*closed|page.*closed/i.test(String(error))) throw error;
  });
  worker = await bounded(nextWorker, 125000, 'new service worker after explicit extension reload');
  await previousUi.close().catch(() => undefined);
  ui = await context.newPage(); await ui.goto(`chrome-extension://${extensionId}/options.html`);
  return send({ type: 'state' });
}
async function waitState(predicate) {
  let state;
  for (let attempt = 0; attempt < 80; attempt++) {
    state = await send({ type: 'state' }); if (predicate(state)) return state;
    await ui.waitForTimeout(250);
  }
  throw new Error('Expected state was not reached: ' + JSON.stringify(state));
}
async function probe(page, host, path = '/probe.js') {
  const url = `http://${host}:${port}${path}`;
  stage(`probe ${host}${path}`);
  const before = hits.filter(hit => hit === url).length;
  const outcome = await bounded(page.evaluate(url => new Promise(resolve => {
    const script = document.createElement('script'); script.src = url;
    const timer = setTimeout(() => { script.remove(); resolve('timeout'); }, 10000);
    script.onload = () => { clearTimeout(timer); script.remove(); resolve('loaded'); };
    script.onerror = () => { clearTimeout(timer); script.remove(); resolve('blocked'); };
    document.head.append(script);
  }), url), 15000, `probe ${url}`);
  assert.notEqual(outcome, 'timeout', 'A timed-out request is not evidence of blocking');
  const serverHits = hits.filter(hit => hit === url).length - before;
  assert.equal(serverHits, outcome === 'loaded' ? 1 : 0, 'Event outcome and server receipt must agree');
  return { outcome, serverHits };
}
async function personalObservations(label, scriptletsEnabled = false) {
  stage(`personal matrix ${label}`);
  const page = await context.newPage(); await page.goto(`${origin}/${label}`);
  stage(`waiting for cosmetic/scriptlet readiness: ${label}`);
  await page.waitForFunction(enabled => getComputedStyle(document.querySelector('.always-hidden')).display === 'none' && (!enabled || window.guardFixture === true), scriptletsEnabled, { timeout: 90000 });
  const data = {
    account: await probe(page, 'account.fixture.example.test'),
    ads: await probe(page, 'ads.fixture.example.test'),
    literalMarker: await probe(page, 'assets.fixture.example.test', '/path+js(foo/probe.js'),
  };
  await page.waitForTimeout(600);
  Object.assign(data, await page.evaluate(() => ({
    cssHidden: getComputedStyle(document.querySelector('[data-label]')).display === 'none',
    uboScriptletApplied: window.guardFixture === true,
    abpScriptletApplied: (() => { try { void window.abpGuardFixture; return false; } catch { return true; } })(),
  })));
  await page.close(); return data;
}

try {
  stage('copying baseline artifact to fixed installation path');
  await cp(baselinePath, installPath, { recursive: true });
  const initial = await launch(true);
  assert.equal(initial.version, artifacts.baseline.version); assert.equal(initial.settings.logging, false);
  await send({ type: 'settings', patch: { userRules: personalRules, scriptlets: true } });
  observations.baselineNative = await ui.evaluate(async ({ url, initiator }) => ({
    permissions: await chrome.permissions.getAll(), dynamicRules: await chrome.declarativeNetRequest.getDynamicRules(),
    markerMatch: await chrome.declarativeNetRequest.testMatchOutcome({ url, initiator, type: 'script' }),
  }), { url: `http://assets.fixture.example.test:${port}/path+js(foo/probe.js`, initiator: origin });
  assert(observations.baselineNative.markerMatch.matchedRules.some(rule => rule.rulesetId === '_dynamic'));
  observations.baselineEnabled = await personalObservations('baseline-enabled', true);
  assert.equal(observations.baselineEnabled.uboScriptletApplied, true);
  assert.equal(observations.baselineEnabled.literalMarker.outcome, 'blocked');
  assert.equal(observations.baselineEnabled.cssHidden, true);
  await send({ type: 'settings', patch: { scriptlets: false } });
  observations.baselineDisabled = await personalObservations('baseline-disabled');
  assert.equal(observations.baselineDisabled.account.outcome, 'blocked');
  assert.equal(observations.baselineDisabled.ads.outcome, 'blocked');
  assert.equal(observations.baselineDisabled.literalMarker.outcome, 'loaded');
  assert.equal(observations.baselineDisabled.cssHidden, false);
  assert.equal(observations.baselineDisabled.uboScriptletApplied, false);
  pass('Baseline 1.14 reproduces inactive-branch account blocking and loss of literal-marker network/CSS rules when personal scriptlets are off');
  await send({ type: 'settings', patch: { enabled: false, theme: 'dark', groups: { privacy: false, security: false }, allowlist: ['safe-upgrade.example.test'] } });
  await ui.waitForTimeout(1500);
  const beforeUpgrade = await send({ type: 'state' }), historyBefore = await send({ type: 'statistics' });
  assert.equal(beforeUpgrade.settings.userRules, personalRules); assert.deepEqual(beforeUpgrade.logs, []);
  observations.migration = { settings: beforeUpgrade.settings, totalBefore: beforeUpgrade.total, historyBefore };
  await context.close(); context = undefined;
  stage('replacing baseline files with upgraded artifact in same installation path');
  await rm(installPath, { recursive: true }); await cp(upgradedPath, installPath, { recursive: true });
  const beforeReload = await launch();
  observations.migration.beforeExplicitReload = { version: beforeReload.version, hasSourceDateField: beforeReload.engine.filters.some(filter => Object.hasOwn(filter, 'updated')) };
  // Replacing unpacked files and restarting Chrome can expose a new manifest
  // while the registered service worker still executes cached old JavaScript.
  // Match the installation instructions: explicitly click Reload (runtime API).
  const migrated = await reloadInstalledExtension();
  assert.equal(migrated.version, artifacts.upgraded.version);
  assert(migrated.engine.filters.some(filter => Object.hasOwn(filter, 'updated')), 'The new worker must expose its new source-date state field, not only a new manifest version');
  assert.deepEqual(migrated.settings, beforeUpgrade.settings); assert.equal(migrated.total, beforeUpgrade.total);
  assert.deepEqual(await send({ type: 'statistics' }), historyBefore); assert.deepEqual(migrated.logs, []);
  pass('Actual same-profile upgrade from 1.14 preserves canonical personal source, global pause, privacy/security opt-outs, site exception, theme, counters and history');
  await context.close(); context = undefined;
  const restarted = await launch(); assert.deepEqual(restarted.settings, beforeUpgrade.settings);
  pass('Preserved settings survive a second browser restart');
  await send({ type: 'settings', patch: { enabled: true } });
  observations.upgradedDisabled = await personalObservations('upgraded-disabled');
  assert.equal(observations.upgradedDisabled.account.outcome, 'loaded');
  assert.equal(observations.upgradedDisabled.ads.outcome, 'blocked');
  assert.equal(observations.upgradedDisabled.literalMarker.outcome, 'blocked');
  assert.equal(observations.upgradedDisabled.cssHidden, true);
  assert.equal(observations.upgradedDisabled.uboScriptletApplied, false);
  assert.equal(observations.upgradedDisabled.abpScriptletApplied, false);
  pass('New version evaluates the correct Chromium branch, retains literal-marker network/CSS rules and suppresses personal uBO/ABP scriptlets');
  if (observations.baselineEnabled.abpScriptletApplied) {
    assert.equal(observations.baselineDisabled.abpScriptletApplied, true);
    pass('MAIN-world ABP scriptlet probe confirms the 1.14 toggle bypass is fixed');
  } else observations.abpLimitation = 'ABP source conversion/suppression is unit-tested; this bundled execution path did not run the chosen ABP invocation in baseline, so no runtime bypass claim is made.';
  await send({ type: 'settings', patch: { scriptlets: true } });
  observations.upgradedEnabled = await personalObservations('upgraded-enabled', true);
  assert.equal(observations.upgradedEnabled.uboScriptletApplied, true);
  assert.equal((await send({ type: 'state' })).settings.userRules, personalRules);
  pass('Re-enabling personal scriptlets restores their behavior without rewriting the saved source');
  const invalid = await ui.evaluate(() => chrome.runtime.sendMessage({ type: 'settings', patch: { userRules: '!#if unknown_capability\n||account.fixture.example.test^\n!#endif' } }));
  assert.equal(invalid.ok, false); assert.equal((await send({ type: 'state' })).settings.userRules, personalRules);
  pass('Unsupported conditional capability rejects the whole edit while preserving working personal rules');
  const page = await context.newPage(); await page.goto(`${origin}/diagnostics`);
  assert.deepEqual((await send({ type: 'state' })).logs, []);
  await send({ type: 'settings', patch: { logging: true } });
  const totalBeforeLogs = (await send({ type: 'state' })).total;
  assert.equal((await probe(page, 'assets.fixture.example.test', '/path+js(foo/log.js?private_token=secret')).outcome, 'blocked');
  assert.equal((await probe(page, 'resourcelow.com', '/advert.js?private_token=secret')).outcome, 'blocked');
  const logged = await waitState(state => state.logs.filter(entry => entry.kind === 'network').length >= 2);
  assert.equal(logged.total, totalBeforeLogs + 2);
  const network = logged.logs.filter(entry => entry.kind === 'network');
  const dynamic = network.find(entry => entry.group === '_dynamic'), packaged = network.find(entry => entry.group === 'ruleset_2');
  assert(dynamic?.sourceDetail?.sources.some(source => source.filterId === 0 && source.rule.includes('assets.fixture.example.test^*path+js(foo')));
  assert(packaged?.sourceDetail?.sources.some(source => source.filterId === 2 && source.rule.includes('resourcelow.com')));
  assert(network.every(entry => !entry.target.includes('private_token') && !entry.target.includes('secret')));
  observations.diagnosticLogs = network;
  await ui.locator('#advanced-navigation > summary').click(); await ui.locator('nav [data-section="log"]').click();
  await ui.waitForFunction(() => document.querySelectorAll('#log-rows details').length >= 2);
  await ui.locator('#log-rows details').first().locator('summary').click();
  await mkdir(join(ROOT, 'test-results'), { recursive: true });
  await ui.screenshot({ path: join(ROOT, 'test-results/adguard-source-log.png'), fullPage: true });
  pass('Opt-in local diagnostics resolve dynamic and packaged AdGuard source rules, redact URL queries and do not double-count blocks');
  await send({ type: 'settings', patch: { logging: false } });
  assert.deepEqual((await send({ type: 'state' })).logs, []);
  await probe(page, 'assets.fixture.example.test', '/path+js(foo/after-logging-off.js');
  await ui.waitForTimeout(300); assert.deepEqual((await send({ type: 'state' })).logs, []);
  pass('Turning diagnostics off clears retained logs and subsequent blocks remain unlogged');
  await ui.goto(`chrome-extension://${extensionId}/options.html#filters`);
  await ui.waitForFunction(() => document.querySelectorAll('#filter-version-list li').length === 14);
  const snapshot = JSON.parse(await readFile(join(upgradedPath, 'filter-snapshot.json'), 'utf8'));
  const displayedState = await send({ type: 'state' });
  for (const filter of snapshot.filters) {
    assert.equal(displayedState.engine.filters.find(item => item.id === filter.id).updated, filter.updated);
    assert((await ui.locator(`[data-filter-id="${filter.id}"]`).textContent()).includes(filter.version));
  }
  await ui.locator('details:has(#filter-version-list) > summary').click();
  const baseDate = await ui.locator('[data-filter-id="2"]').textContent();
  assert(baseDate.includes('13 thg 10, 2026'), baseDate);
  assert(!baseDate.includes('26 thg 10, 2026'), 'Build day must not replace the old Base list date');
  await ui.screenshot({ path: join(ROOT, 'test-results/adguard-filter-versions.png'), fullPage: true });
  await ui.setViewportSize({ width: 390, height: 844 });
  assert(await ui.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  pass('All 14 list versions and original source dates reach the UI, distinct from build date, without narrow-layout overflow');
  assert.equal((await provenance(baselinePath)).treeSha256, artifacts.baseline.treeSha256);
  assert.equal((await provenance(upgradedPath)).treeSha256, artifacts.upgraded.treeSha256);
  pass('Both comparison artifacts remain unchanged during verification');
} catch (error) { fatal = error; console.error(error); }
finally {
  clearInterval(heartbeat);
  await context?.close(); await new Promise(ready => server.close(ready)); await rm(scratch, { recursive: true, force: true });
  await mkdir(resolve(output, '..'), { recursive: true });
  await writeFile(output, JSON.stringify({ date: new Date().toISOString(), browserVersion, artifacts, results, observations, phases, consoleMessages, startupDiagnostics, pageErrors: errors,
    scope: 'Local inert HTTP fixture only; no external publisher, login, payment or malware server. Same isolated Chrome profile and extension path for actual 1.14-to-new upgrade. ABP execution is separately qualified when its chosen invocation is unavailable.',
    completed: !fatal, failure: fatal ? String(fatal.stack || fatal) : null }, null, 2));
}
if (fatal) process.exitCode = 1;
