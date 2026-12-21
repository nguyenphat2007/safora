import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createServer as createHttpServer } from 'node:http';
import { createServer as createHttpsServer } from 'node:https';
import { connect } from 'node:net';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import { COMMON_NETWORK_PROBES, COMPARISON_LAYOUTS, SAFE_NAVIGATION_CONTROL, SECURITY_PROBES, renderComparisonFixture } from './ubol-comparison-fixtures.mjs';

export const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const sha256 = value => createHash('sha256').update(value).digest('hex');
export const UBOL_RULESET_IDS = Object.freeze(['ublock-filters', 'easylist', 'easyprivacy', 'pgl', 'adguard-spyware-url', 'vie-1', 'ublock-badware', 'urlhaus-full']);
export const COMPARISON_LIMITS = 'Controlled local layouts and inert local responses only, not a live-site coverage rate. Safora uses AdGuard Base/Tracking/URL Tracking/ABPVN plus its supplements; uBOL uses its own compiled uBlock/EasyList/EasyPrivacy/Peter Lowe/URL Tracking/ABPVN/Badware/URLhaus lists in Complete mode. Sources, transformations and content-script implementations differ. Whole-Chrome CPU/RSS includes browser, website and extension; RSS snapshots may double-count shared pages and are not physical extension memory. Playwright/CDP can keep service workers awake. No claim of universal superiority or hours-long usage follows from these measurements.';
export function option(args, name, fallback) {
  const index = args.lastIndexOf(name);
  if (index < 0) return fallback;
  assert(args[index + 1] && !args[index + 1].startsWith('--'), `${name} requires a value`);
  return args[index + 1];
}
export async function provenance(directory) {
  const manifest = JSON.parse(await readFile(join(directory, 'manifest.json'), 'utf8'));
  const files = [];
  async function visit(relative = '') {
    for (const item of (await readdir(join(directory, relative), { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (['_metadata', '.DS_Store', '__MACOSX'].includes(item.name)) continue;
      const path = join(relative, item.name);
      if (item.isDirectory()) await visit(path);
      else {
        assert(item.isFile(), `Unexpected nonregular package entry ${path}`);
        const data = await readFile(join(directory, path));
        files.push({ path, bytes: data.byteLength, sha256: sha256(data) });
      }
    }
  }
  await visit();
  return { manifest, version: manifest.version, files, treeSha256: sha256(JSON.stringify(files)), packageBytes: files.reduce((sum, file) => sum + file.bytes, 0) };
}
export async function variantsFromArgs(args) {
  const variants = [
    { name: 'baseline', family: 'safora', path: resolve(option(args, '--baseline', '/private/tmp/safora-before-ubol-1.13.0-dist')) },
    { name: 'upgraded', family: 'safora', path: resolve(option(args, '--upgraded', join(ROOT, 'dist'))) },
    { name: 'ubol', family: 'ubol', path: resolve(option(args, '--ubol', '/private/tmp/safora-ubol-reference/chromium')) },
  ];
  for (const variant of variants) variant.provenance = await provenance(variant.path);
  return variants;
}

export async function startFixtureProxy() {
  const scratch = await mkdtemp(join(tmpdir(), 'safora-ubol-proxy-'));
  await promisify(execFile)('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=comparison.example.test', '-keyout', join(scratch, 'key.pem'), '-out', join(scratch, 'cert.pem')], { timeout: 30000, maxBuffer: 65536 });
  const hits = [], sockets = new Set();
  const probes = [...COMMON_NETWORK_PROBES, ...SECURITY_PROBES, ...SECURITY_PROBES.flatMap(probe => probe.controls || [])];
  const probeUrls = new Set(probes.map(probe => new URL(probe.url).href));
  const allowedHosts = new Set([...COMPARISON_LAYOUTS.map(layout => layout.host), 'portal.comparison.example.test', 'child.comparison.example.test', new URL(SAFE_NAVIGATION_CONTROL.source).hostname, new URL(SAFE_NAVIGATION_CONTROL.target).hostname, ...probes.map(probe => new URL(probe.url).hostname)]);
  function serve(request, response) {
    const protocol = request.socket.encrypted ? 'https' : 'http';
    const url = new URL(request.url, `${protocol}://${request.headers.host}`);
    response.setHeader('Cache-Control', 'no-store');
    response.setHeader('Access-Control-Allow-Origin', '*');
    if (!allowedHosts.has(url.hostname)) { response.writeHead(404); response.end('No external forwarding'); return; }
    hits.push({ url: url.href, method: request.method });
    if (probeUrls.has(url.href) || url.pathname === '/comparison-probe.txt') {
      response.setHeader('Content-Type', 'text/plain'); response.end('Inert local security/filter probe'); return;
    }
    if (url.pathname === '/ordinary.svg') {
      response.setHeader('Content-Type', 'image/svg+xml'); response.end('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="green"/></svg>'); return;
    }
    if (url.pathname === '/ordinary.json') {
      response.setHeader('Content-Type', 'application/json'); response.end('{"ordinary":true}'); return;
    }
    const layout = COMPARISON_LAYOUTS.find(layout => layout.host === url.hostname) || COMPARISON_LAYOUTS[0];
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(renderComparisonFixture(layout, url.hostname === 'portal.comparison.example.test'
      ? { childUrl: `${protocol}://child.comparison.example.test/` } : {}));
  }
  const tls = createHttpsServer({ key: await readFile(join(scratch, 'key.pem')), cert: await readFile(join(scratch, 'cert.pem')) }, serve);
  const proxy = createHttpServer(serve);
  for (const server of [tls, proxy]) {
    server.on('connection', socket => { sockets.add(socket); socket.on('error', () => {}); socket.once('close', () => sockets.delete(socket)); });
    await new Promise((ready, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', ready); });
  }
  proxy.on('connect', (request, client, head) => {
    client.on('error', () => {});
    const authority = new URL(`https://${request.url}`);
    if (!allowedHosts.has(authority.hostname)) { client.end('HTTP/1.1 403 Forbidden\r\n\r\n'); return; }
    // This is deliberately not a forward proxy: every TLS tunnel terminates
    // at our own server, regardless of the domain or IP in the source filter.
    const upstream = connect({ host: '127.0.0.1', port: tls.address().port }, () => {
      client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
      if (head.length) upstream.write(head);
      client.pipe(upstream); upstream.pipe(client);
    });
    sockets.add(upstream); upstream.once('close', () => sockets.delete(upstream));
    upstream.on('error', () => client.destroy()); client.on('error', () => upstream.destroy());
  });
  return {
    proxy: `http://127.0.0.1:${proxy.address().port}`, hits,
    count: url => hits.filter(hit => hit.url === new URL(url).href).length,
    async close() {
      for (const socket of sockets) socket.destroy();
      for (const server of [proxy, tls]) await new Promise((done, reject) => server.close(error => error ? reject(error) : done()));
      await rm(scratch, { recursive: true, force: true });
    },
  };
}

async function send(ui, message) {
  let timer;
  try {
    return await Promise.race([
      ui.evaluate(message => chrome.runtime.sendMessage(message), message),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Extension message timeout: ${message.type || message.what}`)), 90000); }),
    ]);
  } finally { clearTimeout(timer); }
}
export async function launchVariant(variant, transport, label, stage = () => {}) {
  const profile = await mkdtemp(join(tmpdir(), `safora-ubol-${variant.name}-`));
  const caches = join(homedir(), 'Library/Caches/ms-playwright');
  const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/u.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  const executablePath = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
  let context;
  try {
    context = await chromium.launchPersistentContext(profile, {
      executablePath, headless: true, ignoreHTTPSErrors: Boolean(transport?.proxy),
      ignoreDefaultArgs: ['--disable-extensions'], viewport: { width: 1280, height: 900 },
      ...(transport?.proxy ? { proxy: { server: transport.proxy } } : {}),
      args: ['--enable-unsafe-extension-debugging', ...(transport?.proxy ? ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', '--proxy-bypass-list=<-loopback>', '--ignore-certificate-errors'] : ['--host-resolver-rules=MAP raw.githubusercontent.com ~NOTFOUND'])],
    });
    context.setDefaultTimeout(45000);
    const errors = [];
    context.on('weberror', event => errors.push({ url: event.page()?.url(), error: event.error().message }));
    const loader = await context.browser().newBrowserCDPSession();
    const { id } = await loader.send('Extensions.loadUnpacked', { path: variant.path }); await loader.detach();
    stage(`${label}: extension loaded`);
    const ui = await context.newPage();
    const manifest = variant.provenance.manifest;
    const optionsPath = manifest.options_ui?.page || manifest.options_page || manifest.action?.default_popup;
    await ui.goto(`chrome-extension://${id}/${optionsPath.replace(/^\//u, '')}`, { waitUntil: 'domcontentloaded' });
    let configuration;
    async function saf(message) { const reply = await send(ui, message); assert.equal(reply?.ok, true, JSON.stringify(reply)); return reply.data; }
    if (variant.family === 'safora') {
      const state = await saf({ type: 'state', includeLogs: false });
      assert.equal(state.settings.enabled, true); assert.equal(state.settings.logging, false);
      assert.equal(state.settings.userRules, ''); assert.deepEqual(state.settings.allowlist, []);
      assert.equal(state.settings.groups.ads, true); assert.equal(state.settings.groups.privacy, true);
      assert.equal(state.settings.groups.vietnam, true); assert.equal(state.settings.groups.annoyances, false);
      assert.equal(state.settings.groups.security === true, variant.name === 'upgraded');
      assert.deepEqual(state.engine.warnings, []);
      configuration = { settings: state.settings, engineWarnings: state.engine.warnings, updates: state.updates };
    } else {
      const available = new Set(manifest.declarative_net_request.rule_resources.map(resource => resource.id));
      for (const ruleset of UBOL_RULESET_IDS) assert(available.has(ruleset), `uBOL is missing ${ruleset}`);
      assert.equal(await send(ui, { what: 'hasBroadHostPermissions' }), true, 'uBOL Complete needs broad site permissions');
      await send(ui, { what: 'applyRulesets', enabledRulesets: UBOL_RULESET_IDS });
      await send(ui, { what: 'setDefaultFilteringMode', level: 3 });
      const state = await send(ui, { what: 'getOptionsPageData' });
      assert.equal(state.defaultFilteringMode, 3); assert.equal(state.hasOmnipotence, true);
      assert.deepEqual([...state.enabledRulesets].sort(), [...UBOL_RULESET_IDS].sort());
      configuration = { mode: 'Complete', ...state, rulesetDetails: state.rulesetDetails.filter(detail => UBOL_RULESET_IDS.includes(detail.id)) };
    }
    const effective = await ui.evaluate(async targetHosts => {
      const dynamic = await chrome.declarativeNetRequest.getDynamicRules(), session = await chrome.declarativeNetRequest.getSessionRules();
      return {
      enabledRulesets: (await chrome.declarativeNetRequest.getEnabledRulesets()).sort(),
      dynamicRules: dynamic.length, sessionRules: session.length,
      dynamicRegexRules: dynamic.filter(rule => rule.condition.regexFilter).length,
      sessionRegexRules: session.filter(rule => rule.condition.regexFilter).length,
      maximumRegexRules: chrome.declarativeNetRequest.MAX_NUMBER_OF_REGEX_RULES,
      targetedNavigationSessionRules: session.filter(rule => rule.condition.resourceTypes?.includes('main_frame') && rule.condition.requestDomains?.some(host => targetHosts.includes(host))).map(rule => ({ id: rule.id, action: rule.action, priority: rule.priority, targetHosts: rule.condition.requestDomains.filter(host => targetHosts.includes(host)) })),
      permissions: await chrome.permissions.getAll(),
      contentScriptCount: (await chrome.scripting.getRegisteredContentScripts()).length,
    }; }, SECURITY_PROBES.map(probe => new URL(probe.url).hostname));
    const expected = variant.family === 'safora'
      ? manifest.declarative_net_request.rule_resources.filter(resource => resource.enabled).map(resource => resource.id).sort()
      : [...UBOL_RULESET_IDS].sort();
    assert.deepEqual(effective.enabledRulesets, expected, 'Actual Chrome rulesets differ from requested configuration');
    effective.staticRuleCount = 0;
    effective.browserStaticRuleEntries = 0;
    effective.staticRuleCountDefinition = 'Native network rules, excluding metadata carrier rules; browserStaticRuleEntries includes carriers for quota accounting';
    for (const rulesetId of effective.enabledRulesets) {
      const resource = manifest.declarative_net_request.rule_resources.find(resource => resource.id === rulesetId);
      const rules = JSON.parse(await readFile(join(variant.path, resource.path.replace(/^\//u, '')), 'utf8'));
      effective.staticRuleCount += rules.filter(rule => !rule.metadata).length;
      effective.browserStaticRuleEntries += rules.length;
    }
    stage(`${label}: configured and ready`);
    return {
      context, ui, errors, configuration, effective, profile, extensionId: id,
      browserVersion: context.browser().version(),
      async endState() {
        const audit = await context.newPage();
        try {
          await audit.goto(`chrome-extension://${id}/${optionsPath.replace(/^\//u, '')}`, { waitUntil: 'domcontentloaded' });
          const state = variant.family === 'safora' ? await send(audit, { type: 'state', includeLogs: false }) : await send(audit, { what: 'getOptionsPageData' });
          if (variant.family === 'safora') assert.equal(state?.ok, true);
          const actual = await audit.evaluate(async () => ({ enabledRulesets: (await chrome.declarativeNetRequest.getEnabledRulesets()).sort(), dynamicRules: (await chrome.declarativeNetRequest.getDynamicRules()).length, sessionRules: (await chrome.declarativeNetRequest.getSessionRules()).length }));
          assert.deepEqual(actual.enabledRulesets, effective.enabledRulesets, 'Enabled filters drifted during live checks');
          return variant.family === 'safora' ? { settings: state.data.settings, engine: state.data.engine, updates: state.data.updates, actual } : { configuration: state, actual };
        } finally { await audit.close(); }
      },
      async setGlobal(enabled) {
        if (variant.family === 'safora') await saf({ type: 'settings', patch: { enabled } });
        else assert.equal(await send(ui, { what: 'setDefaultFilteringMode', level: enabled ? 3 : 0 }), enabled ? 3 : 0);
      },
      async setSite(hostname, enabled) {
        if (variant.family === 'safora') await saf({ type: 'settings', patch: { allowlist: enabled ? [] : [hostname] } });
        else assert.equal(await send(ui, { what: 'setFilteringMode', hostname, level: enabled ? 3 : 0 }), enabled ? 3 : 0);
      },
      async setSecurity(enabled) {
        assert.equal(variant.name, 'upgraded');
        await saf({ type: 'settings', patch: { groups: { security: enabled } } });
      },
      async simulateQuotaFailure() {
        assert.equal(variant.name, 'upgraded');
        const beforeState = await saf({ type: 'state', includeLogs: false });
        assert.equal(beforeState.settings.groups.security, false);
        const beforeRulesets = await ui.evaluate(async () => (await chrome.declarativeNetRequest.getEnabledRulesets()).sort());
        const worker = context.serviceWorkers().find(item => item.url().startsWith(`chrome-extension://${id}/`));
        assert(worker, 'Safora worker unavailable for quota injection');
        await worker.evaluate(() => {
          globalThis.comparisonOriginalQuota = chrome.declarativeNetRequest.getAvailableStaticRuleCount;
          chrome.declarativeNetRequest.getAvailableStaticRuleCount = async () => 0;
        });
        let failure;
        try {
          failure = await send(ui, { type: 'settings', patch: { groups: { security: true } } });
          assert.equal(failure?.ok, false, 'Simulated quota shortage must reject enabling security');
          const afterState = await saf({ type: 'state', includeLogs: false });
          assert.deepEqual(afterState.settings, beforeState.settings, 'Rejected update changed stored settings');
          assert.deepEqual(await ui.evaluate(async () => (await chrome.declarativeNetRequest.getEnabledRulesets()).sort()), beforeRulesets, 'Rejected update changed active DNR rulesets');
        } finally {
          await worker.evaluate(() => { chrome.declarativeNetRequest.getAvailableStaticRuleCount = globalThis.comparisonOriginalQuota; delete globalThis.comparisonOriginalQuota; });
        }
        return { simulation: 'getAvailableStaticRuleCount returns 0; not actual Chrome quota exhaustion', failure, settingsPreserved: true, activeRulesetsPreserved: true };
      },
      async close() { await context.close(); await rm(profile, { recursive: true, force: true }); },
    };
  } catch (error) {
    await context?.close().catch(() => {}); await rm(profile, { recursive: true, force: true }); throw error;
  }
}

export async function inspectOrdinary(page, layout, { adsHidden = true, actions = false, rows = 1000 } = {}) {
  await page.waitForFunction(() => window.comparisonReady && document.querySelector('#ordinary-image')?.naturalWidth === 20);
  await page.waitForFunction(hidden => document.querySelectorAll('.ad-banner-300').length > 0 && [...document.querySelectorAll('.ad-banner-300')].every(node => (getComputedStyle(node).display === 'none') === hidden), adsHidden);
  for (const selector of ['#ordinary-nav', '#ordinary-control', '#similar-ad-name', ...layout.controlSelectors]) assert(await page.locator(selector).isVisible(), `Ordinary control hidden: ${layout.kind} ${selector}`);
  assert.equal(await page.locator('#comparison-feed .ordinary-row').count(), rows);
  assert.deepEqual(await page.evaluate(() => fetch('/ordinary.json').then(response => response.json())), { ordinary: true });
  if (!actions) return;
  if (layout.kind === 'shop') {
    await page.locator('#buy').click(); await page.locator('#checkout button').click();
    assert.equal(await page.evaluate(() => window.coverageState.cartCount), 1);
    assert.equal(await page.evaluate(() => window.coverageState.formSubmitted), true);
  }
  if (layout.kind === 'social') { await page.locator('#login-form button').click(); assert.equal(await page.evaluate(() => window.coverageState.loginSubmitted), true); }
  if (layout.kind === 'forum') { await page.locator('#reply-form button').click(); assert.equal(await page.evaluate(() => window.coverageState.replySubmitted), true); }
  if (layout.kind === 'video') {
    await page.locator('#play-media').click();
    await page.waitForFunction(() => window.coverageState.mediaError || window.coverageState.playing && window.coverageState.mediaTime > .1);
    assert.equal(await page.evaluate(() => window.coverageState.mediaError), undefined);
  }
}
export async function networkProbe(page, transport, probe) {
  const before = transport.count(probe.url);
  const outcome = await page.evaluate(async url => {
    const controller = new AbortController(); const timeout = setTimeout(() => controller.abort(), 10000);
    try { const response = await fetch(url, { cache: 'no-store', signal: controller.signal }); return response.ok ? 'load' : `status-${response.status}`; }
    catch (error) { return error.name === 'AbortError' ? 'timeout' : 'error'; }
    finally { clearTimeout(timeout); }
  }, probe.url);
  const hits = transport.count(probe.url) - before;
  assert.notEqual(outcome, 'timeout', `Local probe timed out: ${probe.name}`);
  assert(outcome === 'error' && hits === 0 || outcome === 'load' && hits === 1, `Ambiguous local probe: ${probe.name} ${outcome}/${hits}`);
  return { name: probe.name, url: probe.url, outcome, serverHits: hits, blocked: outcome === 'error', source: probe.source };
}
export async function navigationProbe(browser, transport, probe) {
  const page = await browser.context.newPage();
  const before = transport.count(probe.url); let failure;
  try {
    try { await page.goto(probe.url, { waitUntil: 'domcontentloaded', timeout: 30000 }); }
    catch (error) { failure = error.message; }
    const serverHits = transport.count(probe.url) - before;
    const warningRedirect = page.url().startsWith(`chrome-extension://${browser.extensionId}/strictblock.html`);
    const blockedByChrome = failure?.includes('ERR_BLOCKED_BY_CLIENT') === true;
    const blocked = warningRedirect || blockedByChrome;
    assert(blocked && serverHits === 0 || !failure && !warningRedirect && serverHits === 1, `Ambiguous local navigation: ${probe.name}: ${failure || page.url()}, hits=${serverHits}`);
    return { name: probe.name, url: probe.url, finalUrl: page.url(), source: probe.source, serverHits, blocked, mechanism: warningRedirect ? 'uBOL local warning redirect' : blockedByChrome ? 'Chrome blocked navigation' : 'Local response loaded', failure };
  } finally { await page.close(); }
}
export async function processSnapshot(cdp) {
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const pids = processInfo.map(process => process.id).filter(id => Number.isInteger(id) && id > 0);
  assert(pids.length > 0, 'Chrome process list unavailable');
  const { stdout } = await promisify(execFile)('/bin/ps', ['-p', pids.join(','), '-o', 'pid=,rss=']);
  const rss = new Map(stdout.trim().split('\n').filter(Boolean).map(line => line.trim().split(/\s+/u).map(Number)));
  const missingRSSPids = pids.filter(pid => !rss.has(pid));
  assert.equal(missingRSSPids.length, 0, 'Process RSS measurement incomplete');
  return { byPid: Object.fromEntries(processInfo.map(process => [process.id, { type: process.type, cpu: process.cpuTime }])), summedRSSMiB: pids.reduce((sum, pid) => sum + rss.get(pid), 0) / 1024, missingRSSPids };
}
export function processDelta(before, after) {
  return {
    cpuSeconds: Object.entries(after.byPid).reduce((sum, [pid, process]) => sum + Math.max(0, process.cpu - (before.byPid[pid]?.type === process.type ? before.byPid[pid].cpu : 0)), 0),
    exitedProcesses: Object.keys(before.byPid).filter(pid => !after.byPid[pid]).length,
    newProcesses: Object.keys(after.byPid).filter(pid => !before.byPid[pid]).length,
    before, after,
  };
}
export function describe(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b), middle = Math.floor(sorted.length / 2);
  return { median: sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2, min: sorted[0], max: sorted.at(-1) };
}
