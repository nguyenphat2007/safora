import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createServer as httpServer } from 'node:http';
import { createServer as httpsServer } from 'node:https';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import { coverageFixtures, renderCoverageFixture } from './web-coverage-fixtures.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
function option(name, fallback) {
  const at = args.indexOf(name);
  if (at < 0) return fallback;
  assert(args[at + 1] && !args[at + 1].startsWith('--'), `${name} requires a value`);
  return args[at + 1];
}
const baseline = resolve(option('--baseline', join(root, 'dist.previous')));
const upgraded = resolve(option('--upgraded', join(root, 'dist')));
const baselineManifest = JSON.parse(await readFile(join(baseline, 'manifest.json'), 'utf8'));
const baselineHasWebSupplement = baselineManifest.declarative_net_request.rule_resources.some(resource => resource.id === 'ruleset_90002');
const builds = [
  { name: 'baseline', path: baseline, added: baselineHasWebSupplement },
  { name: 'upgraded', path: upgraded, added: true },
];
const output = resolve(option('--output', join(root, 'test-results/web-coverage-report.json')));
const originalIds = [2, 3, 17, 4, 18, 19, 20, 21, 22, 214, 90001];
const hosts = ['adsbynimbus.com', 'tiktokpangle.us'];
const networkTypes = ['script', 'image', 'xmlhttprequest'];
const checks = [], stages = [], rows = [], hits = [], networkResults = [], matchOutcomes = [], cleanupErrors = [];
const profiles = [], servers = [], ports = {};
let context, scratch, fatal, interrupted = false, counter = 0;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const stage = text => { stages.push({ at: new Date().toISOString(), text }); console.log('STAGE', text); };
const record = text => { checks.push(text); console.log('CHECK', text); };
const origin = (host, protocol) => `${protocol}://${host}:${ports[protocol]}`;
const networkToken = prefix => `${prefix}-${++counter}`;
function interrupt() { interrupted = true; void context?.close().catch(() => {}); }
process.once('SIGINT', interrupt);
process.once('SIGTERM', interrupt);

async function provenance(path) {
  const manifest = JSON.parse(await readFile(join(path, 'manifest.json'), 'utf8'));
  const files = {};
  const rulesets = manifest.declarative_net_request.rule_resources.map(item => item.path);
  for (const file of new Set(['manifest.json', 'content.js', 'youtube-main.js', 'filter-snapshot.json', ...rulesets])) {
    files[file] = hash(await readFile(join(path, file)));
  }
  return { version: manifest.version, manifest, files };
}
function serve(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);
  const protocol = request.socket.encrypted ? 'https' : 'http';
  hits.push({ protocol, host: url.hostname, path: url.pathname, token: url.searchParams.get('token') });
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Access-Control-Allow-Origin', '*');
  if (url.pathname.endsWith('.js')) {
    response.setHeader('Content-Type', 'application/javascript');
    response.end('window.coverageOrdinaryLoaded=true;window.coverageNetworkRuns=(window.coverageNetworkRuns||0)+1;');
  } else if (url.pathname.endsWith('.svg')) {
    response.setHeader('Content-Type', 'image/svg+xml');
    response.end('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="green"/></svg>');
  } else if (url.pathname.endsWith('.json')) {
    response.setHeader('Content-Type', 'application/json'); response.end('{"ordinary":true}');
  } else {
    const fixture = coverageFixtures.find(item => item.host === url.hostname) || coverageFixtures[0];
    let html = renderCoverageFixture(fixture).replace('</main>', '</main><div class="ad-banner-300">Existing Base readiness marker</div><div class="coverage-ready">Scoped readiness marker</div>');
    html = html.replace('</body>', '<script src="/ordinary.js"></script><img id="normal-network-image" src="/ordinary.svg" alt="Ordinary local image"></body>');
    if (url.pathname === '/frame-parent') html = html.replace('</body>', `<iframe id="coverage-child" src="${origin(coverageFixtures[1].host, protocol)}/frame-child"></iframe></body>`);
    response.setHeader('Content-Type', 'text/html; charset=utf-8'); response.end(html);
  }
}
async function display(frame, selectors, hidden) {
  await frame.waitForFunction(({ selectors, hidden }) => selectors.every(selector => {
    const element = document.querySelector(selector);
    return element && (getComputedStyle(element).display === 'none') === hidden;
  }), { selectors, hidden }, { timeout: 30000 });
}
async function ordinary(frame, fixture, actions = true) {
  await frame.waitForFunction(() => window.coverageState?.ready && window.coverageOrdinaryLoaded && document.querySelector('#normal-network-image')?.naturalWidth === 20);
  for (const selector of fixture.controlSelectors) assert(await frame.locator(selector).isVisible(), `Hidden ordinary control: ${fixture.kind} ${selector}`);
  assert.deepEqual(await frame.evaluate(() => fetch('/ordinary.json').then(response => response.json())), { ordinary: true });
  if (!actions) return;
  if (fixture.kind === 'shop') {
    await frame.locator('#buy').click(); await frame.locator('#checkout button').click();
    assert.equal(await frame.evaluate(() => window.coverageState.cartCount), 1);
    assert.equal(await frame.evaluate(() => window.coverageState.formSubmitted), true);
  } else if (fixture.kind === 'social') {
    await frame.locator('#login-form button').click(); assert.equal(await frame.evaluate(() => window.coverageState.loginSubmitted), true);
  } else if (fixture.kind.includes('forum')) {
    await frame.locator('#reply-form button').click(); assert.equal(await frame.evaluate(() => window.coverageState.replySubmitted), true);
  } else if (fixture.kind === 'video') {
    await frame.locator('#play-media').click();
    await frame.waitForFunction(() => window.coverageState.mediaError || window.coverageState.playing && window.coverageState.mediaTime > 0.1);
    assert.equal(await frame.evaluate(() => window.coverageState.mediaError), undefined);
    assert((await frame.evaluate(() => document.querySelector('#ordinary-media').currentTime)) > 0.1);
  }
}
async function probe(frame, protocol, targetHosts, blocked, prefix) {
  const results = [];
  for (const host of targetHosts) for (const type of networkTypes) {
    const token = networkToken(prefix), extension = type === 'script' ? 'js' : type === 'image' ? 'svg' : 'json';
    const url = `${origin(host, protocol)}/probe.${extension}?token=${token}`;
    const event = await frame.evaluate(({ url, type }) => new Promise(resolve => {
      let node, timer;
      const finish = result => { clearTimeout(timer); node?.remove?.(); resolve(result); };
      timer = setTimeout(() => finish('timeout'), 15000);
      if (type === 'xmlhttprequest') {
        const xhr = new XMLHttpRequest(); xhr.open('GET', url); xhr.onload = () => finish(xhr.status === 200 ? 'load' : 'status-error'); xhr.onerror = () => finish('error'); xhr.send();
      } else {
        node = document.createElement(type === 'script' ? 'script' : 'img'); node.onload = () => finish('load'); node.onerror = () => finish('error'); node.src = url; document.body.append(node);
      }
    }), { url, type });
    const serverHits = hits.filter(hit => hit.token === token);
    networkResults.push({ prefix, initiator: frame.url(), protocol, host, type, token, event, expectedBlocked: blocked, serverHits: serverHits.length });
    assert.notEqual(event, 'timeout', `Local request timed out: ${url}`);
    assert.equal(event, blocked ? 'error' : 'load', `${prefix} ${host} ${type}`);
    assert.equal(serverHits.length, blocked ? 0 : 1, `${prefix} server hits ${host} ${type}`);
    results.push({ host, type, token, event, blocked, serverHits: serverHits.length });
  }
  return results;
}
async function nativeMatches(worker, protocol) {
  for (const host of hosts) for (const type of ['script', 'image', 'xmlhttprequest', 'sub_frame', 'media', 'ping', 'main_frame', 'font', 'stylesheet']) {
    const input = { url: `${origin(host, protocol)}/probe`, initiator: origin(coverageFixtures[0].host, protocol), type };
    const outcome = await worker.evaluate(input => chrome.declarativeNetRequest.testMatchOutcome(input), input);
    const matching = outcome.matchedRules.filter(rule => rule.rulesetId === 'ruleset_90002');
    assert.equal(matching.length > 0, !['main_frame', 'font', 'stylesheet'].includes(type), JSON.stringify({ input, outcome }));
    matchOutcomes.push({ protocol, ...input, matchedRules: outcome.matchedRules });
  }
}

try {
  for (const build of builds) build.before = await provenance(build.path);
  assert.deepEqual([...builds[0].before.manifest.permissions].sort(), [...builds[1].before.manifest.permissions].sort(), 'Permissions changed');
  for (const key of ['host_permissions', 'optional_permissions', 'optional_host_permissions', 'content_scripts']) assert.deepEqual(builds[0].before.manifest[key], builds[1].before.manifest[key], `Manifest ${key} changed`);
  for (const file of ['content.js', 'youtube-main.js', ...originalIds.map(id => `filters/declarative/ruleset_${id}/ruleset_${id}.json`)]) assert.equal(builds[0].before.files[file], builds[1].before.files[file], `Original artifact changed: ${file}`);
  record('All 11 original rulesets, content.js and youtube-main.js remain byte-identical; permissions unchanged');
  scratch = await mkdtemp(join(tmpdir(), 'safora-web-coverage-cert-'));
  await promisify(execFile)('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=coverage.example.test', '-keyout', join(scratch, 'key.pem'), '-out', join(scratch, 'cert.pem')], { timeout: 30000, maxBuffer: 65536 });
  servers.push(httpServer(serve), httpsServer({ key: await readFile(join(scratch, 'key.pem')), cert: await readFile(join(scratch, 'cert.pem')) }, serve));
  for (const [index, server] of servers.entries()) {
    await new Promise((ready, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', ready); });
    ports[index === 0 ? 'http' : 'https'] = server.address().port;
  }
  const caches = join(homedir(), 'Library/Caches/ms-playwright');
  const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  const executablePath = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
  for (const build of builds) {
    stage(`${build.name}: launching owned browser; all DNS maps to loopback, servers never forward`);
    const profile = await mkdtemp(join(tmpdir(), `safora-web-${build.name}-`)); profiles.push(profile);
    context = await chromium.launchPersistentContext(profile, {
      executablePath, headless: true, ignoreHTTPSErrors: true, ignoreDefaultArgs: ['--disable-extensions'], viewport: { width: 1280, height: 900 },
      args: ['--enable-unsafe-extension-debugging', '--no-proxy-server', '--host-resolver-rules=MAP * 127.0.0.1', '--ignore-certificate-errors'],
    });
    if (interrupted) throw new Error('Interrupted during browser startup');
    context.setDefaultTimeout(30000);
    build.browserVersion = context.browser()?.version();
    const extensionErrors = [];
    context.on('weberror', error => { if (error.page()?.url().startsWith('chrome-extension://')) extensionErrors.push(error.error().message); });
    const cdp = await context.browser().newBrowserCDPSession();
    const loaded = await cdp.send('Extensions.loadUnpacked', { path: build.path });
    await cdp.detach(); build.extensionId = loaded.id;
    const belongsToBuild = worker => new URL(worker.url()).host === loaded.id;
    const worker = context.serviceWorkers().find(belongsToBuild) || await context.waitForEvent('serviceworker', { predicate: belongsToBuild, timeout: 30000 });
    const ui = await context.newPage();
    await ui.goto(`chrome-extension://${loaded.id}/options.html`);
    async function send(message) {
      let timer;
      try {
        const reply = await Promise.race([ui.evaluate(message => chrome.runtime.sendMessage(message), message), new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Extension request ${message.type} timed out`)), 180000); })]);
        assert.equal(reply?.ok, true, JSON.stringify(reply)); return reply.data;
      } finally { clearTimeout(timer); }
    }
    const initial = await send({ type: 'state', includeLogs: false });
    assert.equal(initial.settings.enabled, true); assert.equal(initial.settings.logging, false); assert.equal(initial.settings.userRules, ''); assert.deepEqual(initial.settings.allowlist, []);
    assert.deepEqual(initial.settings.groups, { ads: true, privacy: true, security: true, annoyances: false, vietnam: true });
    assert.deepEqual(initial.engine.warnings, [], 'Initial engine recovery warnings');
    build.initialSettings = initial.settings; build.initialEngineWarnings = initial.engine.warnings;
    build.enabledRulesetsDefault = (await worker.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets())).sort();
    assert.equal(build.enabledRulesetsDefault.includes('ruleset_90002'), build.added);
    for (const protocol of ['http', 'https']) {
      if (build.added) await nativeMatches(worker, protocol);
      for (const fixture of coverageFixtures) {
        stage(`${build.name}: ${protocol} ${fixture.kind}`);
        const page = await context.newPage(); await page.goto(origin(fixture.host, protocol));
        await display(page, ['.ad-banner-300'], true); await display(page, fixture.positiveSelectors, build.added); await ordinary(page, fixture);
        const network = await probe(page, protocol, hosts, build.added, `${build.name}-${protocol}-${fixture.kind}`);
        await page.evaluate(html => {
          document.querySelectorAll('[data-fixture-ad]').forEach(node => node.remove()); history.pushState({}, '', '/after-route');
          const template = document.createElement('template'); template.innerHTML = html; document.body.append(template.content);
        }, fixture.ads);
        await display(page, fixture.positiveSelectors, build.added); await ordinary(page, fixture, false);
        rows.push({ build: build.name, protocol, kind: fixture.kind, targets: fixture.positiveSelectors.length, controls: fixture.controlSelectors.length, dynamicAfterPushState: true, network });
        await page.close();
      }
      const page = await context.newPage(); await page.goto(origin(coverageFixtures[0].host, protocol)); await display(page, ['.ad-banner-300'], true);
      const deceptive = hosts.map(host => `${host}.example.test`);
      rows.push({ build: build.name, protocol, kind: 'deceptive-host-controls', network: await probe(page, protocol, deceptive, false, 'deceptive') });
      for (const host of hosts) {
        await page.goto(origin(`publisher.${host}`, protocol)); await display(page, ['.ad-banner-300'], true);
        rows.push({ build: build.name, protocol, kind: 'same-site-provider-control', host, network: await probe(page, protocol, [host], false, 'first-party') });
      }
      await page.goto(origin(coverageFixtures[0].host, protocol)); await display(page, ['.ad-banner-300'], true);
      await page.evaluate(() => { const node = document.createElement('div'); node.id = 'LYNBillboard'; node.textContent = 'Ordinary markup outside reviewed domain'; document.body.append(node); });
      assert(await page.locator('#LYNBillboard').isVisible(), 'Lowyat rule escaped its domain'); await page.close();
    }
    record(`${build.name}: both protocols, six layouts, dynamic targets, ordinary actions, provider first-party and deceptive-host controls passed`);
    if (build.added) {
      const fixture = coverageFixtures[0], protocol = 'https';
      let page = await context.newPage();
      const readyRule = `${fixture.host}##.coverage-ready`;
      async function refresh(hidden, ready = '.coverage-ready') {
        await page.goto(origin(fixture.host, protocol)); await display(page, [ready], true); await display(page, fixture.positiveSelectors, hidden); await ordinary(page, fixture, false);
      }
      stage('upgraded: Ads group off/on');
      await send({ type: 'settings', patch: { userRules: readyRule, groups: { ads: false } } }); await refresh(false);
      assert.equal((await worker.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets())).includes('ruleset_90002'), false);
      await probe(page, protocol, hosts, false, 'ads-disabled');
      await send({ type: 'settings', patch: { groups: { ads: true } } }); await refresh(true); await probe(page, protocol, hosts, true, 'ads-restored');
      assert((await worker.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets())).includes('ruleset_90002'));
      stage('upgraded: generichide and one cosmetic exception');
      await send({ type: 'settings', patch: { userRules: `${readyRule}\n@@||${fixture.host}$generichide` } }); await refresh(false);
      await probe(page, protocol, hosts, true, 'generichide-retains-network');
      await send({ type: 'settings', patch: { userRules: `${readyRule}\n${fixture.host}#@#amp-embed[type="adsense"]` } });
      await page.reload(); await display(page, ['.coverage-ready', '#target-sticky', '#target-doubleclick'], true); await display(page, ['#target-adsense'], false);
      await send({ type: 'settings', patch: { userRules: '' } }); await refresh(true, '.ad-banner-300');
      stage('upgraded: global protection off/on');
      await send({ type: 'settings', patch: { enabled: false } }); await page.reload(); await probe(page, protocol, hosts, false, 'global-disabled'); await display(page, fixture.positiveSelectors, false); await ordinary(page, fixture, false);
      await send({ type: 'settings', patch: { enabled: true } }); await refresh(true, '.ad-banner-300'); await probe(page, protocol, hosts, true, 'global-restored');
      stage('upgraded: per-site parent and cross-origin iframe bypass/restore');
      const parentHost = 'allow.coverage.example.test', parentURL = `${origin(parentHost, protocol)}/frame-parent`;
      await page.goto(parentURL); await display(page, ['.ad-banner-300'], true);
      let child = page.frames().find(frame => frame.url().endsWith('/frame-child')); assert(child, 'Missing initial cross-origin frame');
      await display(child, coverageFixtures[1].positiveSelectors, true);
      let tabId = await worker.evaluate(url => chrome.tabs.query({}).then(tabs => tabs.find(tab => tab.url === url)?.id), parentURL); assert(Number.isInteger(tabId));
      async function toggleParent(enabled) {
        const previous = child;
        const previousTabId = tabId;
        await send({ type: 'toggleSite', tabId, enabled });
        // Chrome can keep the old tab in a reload transition after tabs.reload.
        // Open a fresh fixture tab instead of closing that transitional target.
        page = await context.newPage();
        await page.goto(parentURL);
        tabId = await worker.evaluate(({ url, previousTabId }) => chrome.tabs.query({}).then(tabs =>
          tabs.find(tab => tab.url === url && tab.id !== previousTabId)?.id ?? tabs.find(tab => tab.url === url)?.id), { url: parentURL, previousTabId });
        assert(Number.isInteger(tabId));
        child = page.frames().find(frame => frame.url().endsWith('/frame-child'));
        assert(child && child !== previous, 'Missing fresh cross-origin iframe after site toggle');
      }
      await toggleParent(false);
      for (const frame of [page.mainFrame(), child]) {
        await probe(frame, protocol, hosts, false, 'parent-allowlisted'); await display(frame, fixture.positiveSelectors, false); await ordinary(frame, frame === child ? coverageFixtures[1] : fixture, false);
      }
      await toggleParent(true);
      for (const frame of [page.mainFrame(), child]) { await display(frame, ['.ad-banner-300'], true); await display(frame, fixture.positiveSelectors, true); await probe(frame, protocol, hosts, true, 'parent-restored'); }
      await page.close(); record('Ads/global/site switches, parent allowlist inheritance, generichide and one-target cosmetic exception passed');
    }
    const final = await send({ type: 'state', includeLogs: false });
    assert.deepEqual(final.engine.warnings, [], 'Final engine recovery warnings');
    assert.equal(final.settings.userRules, ''); assert.deepEqual(final.settings.allowlist, []); assert.equal(final.settings.logging, false);
    build.finalEngineWarnings = final.engine.warnings;
    build.extensionErrors = extensionErrors; assert.deepEqual(extensionErrors, [], 'Extension page errors');
    await context.close(); context = undefined; await rm(profile, { recursive: true, force: true });
  }
  for (const build of builds) { build.after = await provenance(build.path); assert.deepEqual(build.after, build.before, `${build.name} artifacts changed while testing`); }
  record('Both tested artifacts remained stable during verification');
} catch (error) { fatal = error; }
finally {
  try { await context?.close(); } catch (error) { cleanupErrors.push(error.message); }
  for (const server of servers) try { server.closeAllConnections?.(); await new Promise((ready, reject) => server.close(error => error ? reject(error) : ready())); } catch (error) { cleanupErrors.push(error.message); }
  for (const path of [...profiles, scratch].filter(Boolean)) try { await rm(path, { recursive: true, force: true }); } catch (error) { cleanupErrors.push(error.message); }
  process.removeListener('SIGINT', interrupt); process.removeListener('SIGTERM', interrupt);
  await mkdir(resolve(output, '..'), { recursive: true });
  const networkCounts = { probes: networkResults.length, blockedBeforeServer: networkResults.filter(item => item.expectedBlocked && item.event === 'error' && item.serverHits === 0).length, allowedAtServer: networkResults.filter(item => !item.expectedBlocked && item.event === 'load' && item.serverHits === 1).length };
  await writeFile(output, JSON.stringify({ completed: !fatal && !cleanupErrors.length, scope: 'Controlled local structural HTTP/HTTPS fixtures, harmless resources, native media clock; not live website ad rates, real login/payment, streaming or DRM.', builds, checks, rows, networkCounts, networkResults, matchOutcomes, hits, stages, cleanupErrors, error: fatal?.stack }, null, 2));
  console.log('REPORT', output);
}
if (fatal) throw fatal;
assert.deepEqual(cleanupErrors, [], 'Cleanup failed');
