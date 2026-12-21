import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'test-results');
const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
const executable = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
const profile = await mkdtemp(join(tmpdir(), 'safora-statistics-'));
const historyKey = 'blockingHistoryV1';
const hits = [];
const results = [];
const observations = {};
const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Access-Control-Allow-Origin', '*');
  if (request.url.startsWith('/probe.js')) {
    hits.push(request.headers.host);
    response.setHeader('Content-Type', 'application/javascript');
    response.end('window.ordinaryScriptLoaded=true;');
  } else {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end('<!doctype html><title>Statistics fixture</title><h1>Ordinary site</h1><div class="ad-target">Fixture ad</div>');
  }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const port = server.address().port;
const origin = `http://site.example.test:${port}`;
let context, worker, ui, extensionId, browserVersion, fatal;
const files = ['background.js', 'popup.js', 'popup.html', 'ui.css', 'youtube-main.js'];
async function hashes() {
  return Object.fromEntries(await Promise.all(files.map(async file => [file, createHash('sha256').update(await readFile(join(root, 'dist', file))).digest('hex')])));
}
const before = await hashes();
function pass(message) { results.push(message); console.log('PASS', message); }
async function launch(install = false) {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: executable, headless: true, ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--no-proxy-server', '--host-resolver-rules=MAP *.example.test 127.0.0.1, MAP resourcelow.com 127.0.0.1, MAP analytics-event.com 127.0.0.1, MAP flexytalk.net 127.0.0.1, MAP ads-cdn.fptplay.net 127.0.0.1, MAP raw.githubusercontent.com ~NOTFOUND'],
    viewport: { width: 390, height: 600 },
  });
  context.setDefaultTimeout(90000);
  browserVersion = context.browser().version();
  if (install) {
    const cdp = await context.browser().newBrowserCDPSession();
    extensionId = (await cdp.send('Extensions.loadUnpacked', { path: resolve(root, 'dist') })).id;
    await cdp.detach();
  }
  worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
  ui = await context.newPage();
  await ui.goto(`chrome-extension://${extensionId}/options.html`);
  return send({ type: 'state', includeLogs: false });
}
async function send(message) {
  const reply = await ui.evaluate(message => Promise.race([
    chrome.runtime.sendMessage(message),
    new Promise((_, reject) => setTimeout(() => reject(new Error('RPC timeout: ' + message.type)), 90000)),
  ]), message);
  assert.equal(reply?.ok, true, JSON.stringify(reply));
  return reply.data;
}
async function popupFor(site) {
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.statisticsCalls = 0;
    const original = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = (...args) => {
      if (args[0]?.type === 'statistics') window.statisticsCalls++;
      return original(...args);
    };
  });
  await page.goto(`chrome-extension://${extensionId}/popup.html`);
  await site.bringToFront();
  await page.reload();
  await page.waitForFunction(() => document.querySelector('#site-host').textContent === 'site.example.test');
  await page.bringToFront();
  return page;
}
async function script(page, host) {
  return page.evaluate(url => new Promise(resolve => {
    const script = document.createElement('script'); script.src = url;
    script.onload = () => resolve('loaded'); script.onerror = () => resolve('blocked');
    document.head.append(script);
  }), `http://${host}:${port}/probe.js`);
}
const today = new Date(); today.setHours(12, 0, 0, 0);
function dateAt(offset) { const date = new Date(today); date.setDate(date.getDate() + offset); return date; }
function dayKey(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
const formatted = value => new Intl.NumberFormat('vi-VN').format(value);

try {
  await mkdir(output, { recursive: true });
  const initial = await launch(true);
  assert.equal(initial.version, JSON.parse(await readFile(join(root, 'dist/manifest.json'), 'utf8')).version); assert.equal(initial.countMode, 'debug');
  assert.equal(initial.settings.logging, false);
  const fresh = await send({ type: 'statistics' });
  assert.equal(fresh.days.length, 0);
  const legacySettings = { ...initial.settings, enabled: false, allowlist: ['safe-upgrade.example.test'], userRules: '||ads-upgrade.example.test^', groups: { ads: true, privacy: false, annoyances: false, vietnam: true } };
  await ui.evaluate(async ({ key, settings }) => { await chrome.storage.local.set({ total: 41, settings }); await chrome.storage.local.remove(key); }, { key: historyKey, settings: legacySettings });
  await context.close();
  const migrated = await launch();
  assert.equal(migrated.total, 41);
  assert.equal((await send({ type: 'statistics' })).days.length, 0);
  pass('Legacy total 41 survives upgrade; daily history starts empty without inventing old dates');
  assert.deepEqual(migrated.settings, { ...legacySettings, groups: { ...legacySettings.groups, security: true } });
  pass('Stored four-group settings migrate with global pause, privacy opt-out, custom rules and site exception intact');
  await send({ type: 'settings', patch: { enabled: true, allowlist: [], groups: { privacy: true, security: false } } });
  await ui.evaluate(() => chrome.storage.local.set({ securityRecoveryWarning: 'Quota fixture: nhóm URL độc hại đã tạm tắt.' }));
  await context.close();
  const restarted = await launch();
  assert.equal(restarted.settings.groups.security, false);
  assert.deepEqual(restarted.engine.warnings, ['Quota fixture: nhóm URL độc hại đã tạm tắt.']);
  assert.deepEqual((await send({ type: 'settings', patch: { theme: 'dark' } })).engine.warnings, restarted.engine.warnings);
  await send({ type: 'settings', patch: { groups: { security: true } } });
  assert.deepEqual((await send({ type: 'state', includeLogs: false })).engine.warnings, []);
  pass('Explicit security opt-out persists across browser restart');
  pass('Seeded recovery notice survives restart and unrelated settings, then clears on explicit security choice');

  await send({ type: 'settings', patch: { theme: 'dark', userRules: '||safora-fixture.example.test^\n||allowed.stats.example.test^\n@@||allowed.stats.example.test^\nsite.example.test##.ad-target' } });
  const site = await context.newPage(); await site.goto(origin);
  await site.waitForFunction(() => getComputedStyle(document.querySelector('.ad-target')).display === 'none');
  const tabId = await worker.evaluate(url => chrome.tabs.query({}).then(tabs => tabs.find(tab => tab.url === url).id), origin + '/');
  const popup = await popupFor(site);
  assert.equal(await popup.evaluate(() => window.statisticsCalls), 0);
  assert.equal(await popup.locator('#start-picker,#open-log').count(), 0);
  await popup.getByRole('tab', { name: 'Thống kê', exact: true }).click();
  await popup.waitForFunction(() => !document.querySelector('#statistics-data').hidden);
  assert.equal(await popup.locator('#statistics-total').innerText(), '0');
  assert(await popup.locator('#statistics-empty').isVisible());
  assert.equal(await popup.locator('.chart-point').count(), 1);
  await popup.screenshot({ path: join(output, 'statistics-empty.png'), fullPage: true });
  observations.emptyPopupHeight = await popup.evaluate(() => document.body.offsetHeight);
  assert(observations.emptyPopupHeight <= 600, `Popup height ${observations.emptyPopupHeight} exceeds Chrome's 600px limit`);
  pass('Protection view makes no history request; fresh statistics show a truthful empty chart and no removed tools');

  const targets = [['resourcelow.com', 'ruleset_2'], ['analytics-event.com', 'ruleset_3'], ['flexytalk.net', 'ruleset_90003'], ['ads-cdn.fptplay.net', 'ruleset_214'], ['safora-fixture.example.test', '_dynamic']];
  for (const [host, rulesetId] of targets) {
    const matches = await worker.evaluate(({ url, initiator }) => chrome.declarativeNetRequest.testMatchOutcome({ url, initiator, type: 'script' }), { url: `http://${host}:${port}/probe.js`, initiator: origin });
    assert(matches.matchedRules.some(rule => rule.rulesetId === rulesetId), JSON.stringify({ host, matches }));
    assert.equal(await script(site, host), 'blocked');
  }
  await popup.waitForFunction(() => document.querySelector('#statistics-total').textContent === '5');
  let state = await send({ type: 'state', tabId, includeLogs: true });
  assert.equal(state.total, 46); assert.equal(state.tab.network, 5); assert.equal(state.settings.logging, false); assert.deepEqual(state.logs, []);
  let history = await send({ type: 'statistics' });
  assert.deepEqual(history.days, [{ date: dayKey(today), counts: { ads: 1, privacy: 1, security: 1, annoyances: 0, vietnam: 1, custom: 1 } }]);
  assert.equal(hits.length, 0);
  observations.realBlockedHistory = history;
  pass('Five real network blocks never reach server; live chart, global 46, tab 5 and distinct Ads/Privacy/Security/Vietnam/Custom counts agree with logging off');

  assert.equal(await script(site, 'allowed.stats.example.test'), 'loaded');
  assert.equal(await script(site, 'ordinary.example.test'), 'loaded');
  state = await send({ type: 'state', tabId, includeLogs: false });
  assert.equal(state.total, 46); assert.equal(state.tab.network, 5); assert.equal(hits.length, 2);
  assert.deepEqual((await send({ type: 'statistics' })).days, history.days);
  pass('Explicit DNR exception, ordinary allowed script and cosmetic hiding do not inflate network statistics');

  const denied = await worker.evaluate(async tabId => (await chrome.scripting.executeScript({ target: { tabId }, func: () => chrome.runtime.sendMessage({ type: 'statistics' }) }))[0].result, tabId);
  assert.equal(denied.ok, false);
  assert(!JSON.stringify(history).includes('example.test'));
  pass('Content scripts cannot read privileged history; stored aggregate has only day/category counts');

  await popup.locator('#statistics-category').selectOption('security');
  assert.equal(await popup.locator('#statistics-total').innerText(), '1');
  assert.equal(await popup.locator('#statistics-breakdown li').count(), 1);
  const calls = await popup.evaluate(() => window.statisticsCalls);
  await popup.locator('#statistics-range').selectOption('30');
  await popup.locator('#statistics-category').selectOption('all');
  assert.equal(await popup.locator('#statistics-total').innerText(), '5');
  assert.equal(await popup.evaluate(() => window.statisticsCalls), calls);
  await ui.waitForFunction(async key => (await chrome.storage.local.get(key))[key]?.days[0]?.counts?.custom === 1, historyKey);
  await context.close();
  const restored = await launch();
  assert.equal(restored.total, 46); assert.deepEqual((await send({ type: 'statistics' })).days, history.days);
  pass('Category/range changes use cached data; real counts persist across a full browser restart');

  // Deterministic sample data exists only in this disposable test profile, for chart layout/range arithmetic.
  const seeded = { version: 1, startedAt: dateAt(-29).getTime(), days: Array.from({ length: 30 }, (_, index) => ({ date: dayKey(dateAt(index - 29)), counts: { ads: (index % 7 + 1) * 17, privacy: (index % 4) * 5, annoyances: index % 3, vietnam: index % 5 + 1, custom: index % 2 } })) };
  const sum = (days, category = 'all') => days.reduce((total, day) => total + (category === 'all' ? Object.values(day.counts).reduce((a, b) => a + b, 0) : day.counts[category]), 0);
  await ui.evaluate(async ({ key, history, total }) => chrome.storage.local.set({ [key]: history, total }), { key: historyKey, history: seeded, total: 41 + sum(seeded.days) });
  await context.close(); await launch();
  const sampleSite = await context.newPage(); await sampleSite.goto(origin);
  const sample = await popupFor(sampleSite);
  await sample.getByRole('tab', { name: 'Thống kê', exact: true }).click();
  await sample.waitForFunction(() => !document.querySelector('#statistics-data').hidden);
  assert.equal(await sample.locator('#statistics-total').innerText(), formatted(sum(seeded.days.slice(-7))));
  assert.equal(await sample.locator('.chart-point').count(), 7);
  assert.equal(await sample.locator('#statistics-breakdown li').count(), 6);
  assert.equal(await sample.locator('#statistics-chart-labels span').count(), 7);
  const aligned = await sample.evaluate(() => {
    const chart = document.querySelector('#statistics-chart');
    const lines = [...chart.querySelectorAll('.chart-grid')].filter(line => line.x1.baseVal.value === line.x2.baseVal.value);
    const labels = [...document.querySelectorAll('#statistics-chart-labels span')];
    return [0, lines.length - 1].every(index => {
      const x = new DOMPoint(lines[index].x1.baseVal.value, 0).matrixTransform(chart.getScreenCTM()).x;
      const label = labels[index].getBoundingClientRect();
      return Math.abs(x - (label.left + label.width / 2)) < 1;
    });
  });
  assert(aligned, 'First and last day labels must align with the chart grid');
  assert.equal(await sample.getByRole('img', { name: /Lượt chặn theo ngày/ }).count(), 1);
  assert(await sample.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert(await sample.evaluate(() => document.body.offsetHeight <= 600));
  await sample.screenshot({ path: join(output, 'statistics-dark.png'), fullPage: true });
  observations.layout = await sample.evaluate(() => ({ width: document.body.offsetWidth, height: document.body.offsetHeight, points: document.querySelectorAll('.chart-point').length }));
  pass('Seeded 7-day chart has exact totals, six categories, accessible point descriptions and no horizontal overflow');

  await sample.locator('#statistics-range').selectOption('30');
  assert.equal(await sample.locator('#statistics-total').innerText(), formatted(sum(seeded.days)));
  assert.equal(await sample.locator('.chart-point').count(), 30);
  await sample.locator('#statistics-category').selectOption('privacy');
  assert.equal(await sample.locator('#statistics-total').innerText(), formatted(sum(seeded.days, 'privacy')));
  assert.equal(await sample.locator('#statistics-breakdown li').count(), 1);
  assert((await sample.locator('#statistics-breakdown').innerText()).includes('Theo dõi'));
  await sample.locator('#statistics-category').selectOption('all');
  pass('Seeded 30-day and single-category views render exact independent totals and retain the selected interval');

  await sample.getByRole('tab', { name: 'Thống kê', exact: true }).focus();
  await sample.keyboard.press('ArrowLeft');
  assert.equal(await sample.locator('#protection-tab').getAttribute('aria-selected'), 'true');
  assert(await sample.locator('#protection-panel').isVisible());
  await sample.keyboard.press('End');
  assert.equal(await sample.locator('#statistics-tab').getAttribute('aria-selected'), 'true');
  assert(await sample.locator('#statistics-panel').isVisible());
  await sample.keyboard.press('Home');
  assert.equal(await sample.locator('#protection-tab').getAttribute('aria-selected'), 'true');
  await sample.keyboard.press('End');
  await sample.evaluate(() => document.documentElement.dataset.theme = 'light');
  await sample.screenshot({ path: join(output, 'statistics-light-30-days.png'), fullPage: true });
  assert(await sample.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  pass('Tabs support arrow/Home/End navigation; both red light and dark statistics layouts fit the 390 px popup');

  const unavailable = await context.newPage();
  await unavailable.addInitScript(() => {
    const original = chrome.runtime.sendMessage.bind(chrome.runtime);
    chrome.runtime.sendMessage = (...args) => {
      const result = original(...args);
      return args[0]?.type === 'state' ? result.then(reply => reply.ok ? { ...reply, data: { ...reply.data, countMode: 'unavailable' } } : reply) : result;
    };
  });
  await unavailable.goto(`chrome-extension://${extensionId}/popup.html`);
  await unavailable.getByRole('tab', { name: 'Thống kê', exact: true }).click();
  await unavailable.waitForFunction(() => document.querySelector('#statistics-status').textContent.includes('không cung cấp'));
  assert.equal(await unavailable.locator('#statistics-data').isVisible(), false);
  pass('Simulated non-debug browser mode hides measurements and displays a clear availability notice');
  assert.deepEqual(await hashes(), before);
  observations.seededChartTotals = { sevenDays: sum(seeded.days.slice(-7)), thirtyDays: sum(seeded.days), privacyThirtyDays: sum(seeded.days, 'privacy') };
  pass('Build hashes remain unchanged throughout browser verification');
} catch (error) {
  fatal = error; console.error(error);
} finally {
  await context?.close();
  await new Promise(ready => server.close(ready));
  await rm(profile, { recursive: true, force: true });
  await mkdir(output, { recursive: true });
  await writeFile(join(output, 'statistics-browser-report.json'), JSON.stringify({ version: JSON.parse(await readFile(join(root, 'dist/manifest.json'), 'utf8')).version, browser: browserVersion, date: new Date().toISOString(), results, observations, artifacts: before, profileRemoved: true, failure: fatal ? String(fatal.stack || fatal) : null }, null, 2));
}
if (fatal) process.exitCode = 1;
