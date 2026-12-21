import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createServer as httpServer } from 'node:http';
import { createServer as httpsServer } from 'node:https';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import { parseCompactRuleset } from '@adguard/dnr-converter';
import { BAODAUTU_HOST, BAODAUTU_RULE, BAODAUTU_TARGET, BAODAUTU_CONTROLS, dynamicBaodautuTarget, renderBaodautuFixture } from './baodautu-fixture.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
function option(name, fallback) {
  const at = args.indexOf(name);
  if (at < 0) return fallback;
  assert(args[at + 1] && !args[at + 1].startsWith('--'), `${name} needs a value`);
  return args[at + 1];
}
const builds = [
  { name: 'baseline', path: resolve(option('--baseline', '/private/tmp/safora-before-next-1.12.0-dist')), added: false },
  { name: 'upgraded', path: resolve(option('--upgraded', join(root, 'dist'))), added: true },
];
const output = resolve(option('--output', join(root, 'test-results/baodautu-browser-report.json')));
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const checks = [], observations = [], ports = {}, servers = [], profiles = [];
const controlHost = 'control.baodautu-fixture.example.test';
const fixtureHtml = renderBaodautuFixture();
const ordinaryImage = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="green"/></svg>';
const creativeImage = '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="250"><rect width="300" height="250" fill="gray"/></svg>';
let context, scratch, browserVersion, fatal;
const check = message => { checks.push(message); console.log('PASS', message); };
const origin = (host, protocol) => `${protocol}://${host}:${ports[protocol]}`;

async function buildState(build) {
  const manifest = JSON.parse(await readFile(join(build.path, 'manifest.json'), 'utf8'));
  const hashes = new Map();
  for (const resource of manifest.declarative_net_request.rule_resources) {
    hashes.set(resource.id, sha256(await readFile(join(build.path, resource.path))));
  }
  const webResource = manifest.declarative_net_request.rule_resources.find(item => item.id === 'ruleset_90002');
  assert(webResource, `${build.name} is missing the Web supplement`);
  const webEntries = JSON.parse(await readFile(join(build.path, webResource.path), 'utf8'));
  const parsed = parseCompactRuleset(webResource.id, webEntries);
  const source = parsed.filterContent.split(/\r?\n/u).map(line => line.trim()).filter(line => line && !line.startsWith('!'));
  return {
    version: manifest.version, manifest, hashes,
    contentSha256: sha256(await readFile(join(build.path, 'content.js'))),
    youtubeSha256: sha256(await readFile(join(build.path, 'youtube-main.js'))),
    webSource: source, webNetwork: parsed.declarativeRules,
  };
}
function serve(request, response) {
  const url = new URL(request.url, `http://${request.headers.host}`);
  response.setHeader('Cache-Control', 'no-store');
  if (![BAODAUTU_HOST, controlHost].includes(url.hostname)) {
    response.writeHead(404); response.end('No external traffic is forwarded'); return;
  }
  if (url.pathname === '/ordinary.svg' || url.pathname === '/creative.svg') {
    response.setHeader('Content-Type', 'image/svg+xml');
    response.end(url.pathname === '/ordinary.svg' ? ordinaryImage : creativeImage); return;
  }
  if (url.pathname.startsWith('/views_ads/')) {
    response.writeHead(204); response.end(); return;
  }
  response.setHeader('Content-Type', 'text/html; charset=utf-8'); response.end(fixtureHtml);
}
async function visible(page, selector, expected) {
  await page.waitForFunction(({ selector, expected }) => {
    const node = document.querySelector(selector);
    return node && (getComputedStyle(node).display !== 'none' && node.getBoundingClientRect().height > 0) === expected;
  }, { selector, expected }, { timeout: 30000 });
}
async function inspect(page, expectedTarget, expectedBase) {
  await page.waitForFunction(() => window.fixtureReady && document.querySelector('#ordinary-image')?.naturalWidth === 20);
  await visible(page, BAODAUTU_TARGET, expectedTarget);
  await visible(page, '.ad-banner-300', expectedBase);
  for (const selector of BAODAUTU_CONTROLS) assert(await page.locator(selector).isVisible(), `Ordinary control hidden: ${selector}`);
  assert.equal(await page.locator('#ordinary-article h1').textContent(), 'Ordinary editorial story');
  assert.equal(await page.locator('#ads_share_right1 img').getAttribute('width'), '300');
}
async function load(build, protocol, host, expectedTarget, expectedBase) {
  const page = await context.newPage();
  await page.goto(origin(host, protocol));
  await inspect(page, expectedTarget, expectedBase);
  observations.push({ build: build.name, protocol, host, phase: 'initial', targetVisible: expectedTarget, ordinaryVisible: true });
  return page;
}
async function send(ui, message) {
  let timer;
  try {
    const reply = await Promise.race([
      ui.evaluate(message => chrome.runtime.sendMessage(message), message),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Safora response timeout')), 90000); }),
    ]);
    assert.equal(reply?.ok, true, JSON.stringify(reply)); return reply.data;
  } finally { clearTimeout(timer); }
}

try {
  for (const build of builds) build.before = await buildState(build);
  const baseline = builds[0].before, upgraded = builds[1].before;
  for (const key of ['permissions', 'host_permissions', 'optional_permissions', 'optional_host_permissions', 'content_scripts', 'declarative_net_request']) {
    assert.deepEqual(upgraded.manifest[key], baseline.manifest[key], `Manifest ${key} changed`);
  }
  assert.equal(upgraded.contentSha256, baseline.contentSha256, 'Content script changed');
  assert.equal(upgraded.youtubeSha256, baseline.youtubeSha256, 'YouTube script changed');
  for (const [id, digest] of baseline.hashes) if (id !== 'ruleset_90002') {
    assert.equal(upgraded.hashes.get(id), digest, `Existing ruleset ${id} changed`);
  }
  assert.deepEqual(upgraded.webNetwork, baseline.webNetwork, 'Existing Web network rules changed');
  for (const line of baseline.webSource) assert(upgraded.webSource.includes(line), `Prior Web rule removed: ${line}`);
  assert(!baseline.webSource.includes(BAODAUTU_RULE), 'Baseline already contains the new rule');
  assert(upgraded.webSource.includes(BAODAUTU_RULE), 'Upgraded build is missing the new rule');
  check('Permissions, existing network rules and scripts are unchanged; only the new scoped cosmetic rule is required');

  scratch = await mkdtemp(join(tmpdir(), 'safora-baodautu-cert-'));
  await promisify(execFile)('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=baodautu.vn', '-keyout', join(scratch, 'key.pem'), '-out', join(scratch, 'cert.pem')], { timeout: 30000, maxBuffer: 65536 });
  servers.push(httpServer(serve), httpsServer({ key: await readFile(join(scratch, 'key.pem')), cert: await readFile(join(scratch, 'cert.pem')) }, serve));
  for (const [index, server] of servers.entries()) {
    await new Promise((ready, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', ready); });
    ports[index === 0 ? 'http' : 'https'] = server.address().port;
  }
  const caches = join(homedir(), 'Library/Caches/ms-playwright');
  const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/u.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  const executablePath = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
  for (const build of builds) {
    const profile = await mkdtemp(join(tmpdir(), `safora-baodautu-${build.name}-`)); profiles.push(profile);
    context = await chromium.launchPersistentContext(profile, {
      executablePath, headless: true, ignoreHTTPSErrors: true, ignoreDefaultArgs: ['--disable-extensions'], viewport: { width: 1280, height: 900 },
      args: ['--enable-unsafe-extension-debugging', '--no-proxy-server', '--host-resolver-rules=MAP * 127.0.0.1', '--ignore-certificate-errors'],
    });
    context.setDefaultTimeout(30000); browserVersion = context.browser().version();
    const loader = await context.browser().newBrowserCDPSession();
    const { id } = await loader.send('Extensions.loadUnpacked', { path: build.path }); await loader.detach();
    const worker = context.serviceWorkers().find(item => new URL(item.url()).host === id)
      || await context.waitForEvent('serviceworker', { predicate: item => new URL(item.url()).host === id, timeout: 30000 });
    const ui = await context.newPage(); await ui.goto(`chrome-extension://${id}/options.html`);
    const state = await send(ui, { type: 'state', includeLogs: false });
    assert.equal(state.settings.enabled, true); assert.equal(state.settings.logging, false);
    assert.equal(state.settings.userRules, ''); assert.deepEqual(state.settings.allowlist, []);
    assert.deepEqual(state.settings.groups, { ads: true, privacy: true, annoyances: false, vietnam: true });
    assert.deepEqual(state.engine.warnings, []);
    const enabled = await worker.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
    assert.deepEqual([...enabled].sort(), build.before.manifest.declarative_net_request.rule_resources.filter(item => item.enabled).map(item => item.id).sort());
    for (const protocol of ['http', 'https']) {
      const expected = !build.added;
      const page = await load(build, protocol, BAODAUTU_HOST, expected, false);
      await page.evaluate(html => {
        document.querySelector('[data-fixture-ad]').parentElement.remove();
        history.pushState({}, '', '/after-route');
        document.querySelector('main').insertAdjacentHTML('beforeend', html);
      }, dynamicBaodautuTarget());
      await inspect(page, expected, false);
      observations.push({ build: build.name, protocol, host: BAODAUTU_HOST, phase: 'dynamic', targetVisible: expected, ordinaryVisible: true });
      await page.close();
      const outside = await load(build, protocol, controlHost, true, false);
      await outside.close();
    }
    check(`${build.name}: HTTP/HTTPS, dynamic insertion, ordinary content and out-of-domain controls passed`);
    if (build.added) {
      const page = await load(build, 'https', BAODAUTU_HOST, false, false);
      await send(ui, { type: 'settings', patch: { groups: { ads: false } } });
      await page.reload(); await inspect(page, true, true);
      observations.push({ build: build.name, phase: 'ads-off', targetVisible: true });
      await send(ui, { type: 'settings', patch: { groups: { ads: true } } });
      await page.reload(); await inspect(page, false, false);
      observations.push({ build: build.name, phase: 'ads-on', targetVisible: false });
      await send(ui, { type: 'settings', patch: { enabled: false } });
      await page.reload(); await inspect(page, true, true);
      observations.push({ build: build.name, phase: 'global-off', targetVisible: true });
      await send(ui, { type: 'settings', patch: { enabled: true } });
      await page.reload(); await inspect(page, false, false);
      observations.push({ build: build.name, phase: 'global-on', targetVisible: false });
      const tabId = await worker.evaluate(url => chrome.tabs.query({}).then(tabs => tabs.find(tab => tab.url === url)?.id), page.url());
      assert(Number.isInteger(tabId), 'Fixture tab ID missing');
      const bypassNavigation = page.waitForEvent('framenavigated', { predicate: frame => frame === page.mainFrame() });
      await send(ui, { type: 'toggleSite', tabId, enabled: false }); await bypassNavigation;
      await inspect(page, true, true);
      const bypass = await send(ui, { type: 'state', tabId, includeLogs: false }); assert.equal(bypass.protected, false);
      observations.push({ build: build.name, phase: 'site-off', targetVisible: true });
      const restoreNavigation = page.waitForEvent('framenavigated', { predicate: frame => frame === page.mainFrame() });
      await send(ui, { type: 'toggleSite', tabId, enabled: true }); await restoreNavigation;
      await inspect(page, false, false);
      observations.push({ build: build.name, phase: 'site-on', targetVisible: false });
      await page.close();
      check('Ads group, global protection and per-site bypass each remove and restore the targeted hide');
    }
    const final = await send(ui, { type: 'state', includeLogs: false });
    assert.deepEqual(final.engine.warnings, []); assert.equal(final.settings.enabled, true);
    assert.deepEqual(final.settings.allowlist, []); assert.deepEqual(final.settings.groups, state.settings.groups);
    await context.close(); context = undefined;
    await rm(profile, { recursive: true, force: true });
  }
  for (const build of builds) {
    const after = await buildState(build);
    assert.deepEqual(after, build.before, `${build.name} artifact changed while testing`);
  }
  check('Both packaged builds were unchanged during the regression');
} catch (error) { fatal = error; }
finally {
  const cleanupErrors = [];
  try { await context?.close(); } catch (error) { cleanupErrors.push(String(error)); }
  for (const server of servers) if (server.listening) {
    try { await new Promise((resolveClose, reject) => server.close(error => error ? reject(error) : resolveClose())); }
    catch (error) { cleanupErrors.push(String(error)); }
  }
  for (const profile of profiles) await rm(profile, { recursive: true, force: true }).catch(error => cleanupErrors.push(String(error)));
  if (scratch) await rm(scratch, { recursive: true, force: true }).catch(error => cleanupErrors.push(String(error)));
  if (cleanupErrors.length) fatal = new AggregateError([...(fatal ? [fatal] : []), ...cleanupErrors], 'Regression or cleanup failed');
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, JSON.stringify({
    completed: !fatal, createdAt: new Date().toISOString(), browser: browserVersion,
    source: 'https://baodautu.vn/ (public HTML and visible right-rail 300x250 creative observed 2026-10-26)',
    scope: 'Controlled structural HTML proxy only; no publisher scripts, live ad delivery, logged-in state, or real purchase/media sessions.',
    fixtureSha256: sha256(fixtureHtml), rule: BAODAUTU_RULE,
    builds: builds.map(build => ({ name: build.name, path: build.path, version: build.before?.version,
      manifestSha256: build.before ? sha256(JSON.stringify(build.before.manifest)) : undefined,
      webSourceSha256: build.before ? sha256(build.before.webSource.join('\n')) : undefined })),
    checks, observations, cleanupErrors, error: fatal ? String(fatal.stack || fatal) : null,
  }, null, 2) + '\n');
}
if (fatal) throw fatal;
console.log(`Báo Đầu tư browser regression passed: ${output}`);
