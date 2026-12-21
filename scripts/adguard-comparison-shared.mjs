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
export const ADGUARD_FILTER_IDS = Object.freeze([2, 3, 17, 208, 214, 257]);
export const ADGUARD_SETTINGS = Object.freeze({ 'allow-anonymized-usage-data': false, 'hits-count-disabled': true, 'safebrowsing-disabled': true, 'stealth-disable-stealth-mode': true, 'detect-filters-disabled': true, 'filters-update-period': 0 });
export const COMPARISON_LIMITS = 'Controlled local layouts and inert local responses only, not a live-site coverage rate. Both Safora variants use AdGuard Base/Tracking/URL Tracking/ABPVN plus security/local supplements. Official AdGuard uses packaged Base/Tracking/URL Tracking/ABPVN/Online Malicious URL Blocklist/Badware, with cloud safe browsing and stealth disabled. AdGuard binary filter snapshots are older than the Safora and uBOL reference snapshots; matching purposes do not imply identical rules. uBOL uses its own compiled uBlock/EasyList/EasyPrivacy/Peter Lowe/URL Tracking/ABPVN/Badware/URLhaus lists in Complete mode. Sources, transformations and content-script implementations differ. Whole-Chrome CPU/RSS includes browser, website and extension; RSS snapshots may double-count shared pages and are not physical extension memory. Playwright/CDP can keep service workers awake. No claim of universal superiority or hours-long usage follows from these measurements.';
export function classifyReferenceUiErrors(variant, errors) {
  const referenceUiErrors = errors.filter(error => variant.name === 'adguard' && /^chrome-extension:\/\/[^/]+\/pages\/options\.html$/u.test(error.url || '') && error.error === 'Could not establish connection. Receiving end does not exist.');
  return { referenceUiErrors, unexpected: errors.filter(error => !referenceUiErrors.includes(error)), explanation: referenceUiErrors.length ? 'Official AdGuard options UI emitted receiver-missing notification errors. Preserved as nonfatal reference UI observations only when every filtering/control assertion and final configuration readback passed; not suppressed or attributed to website filtering.' : undefined };
}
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
    { name: 'baseline', family: 'safora', path: resolve(option(args, '--baseline', '/private/tmp/safora-before-adguard-1.14.0/dist')) },
    { name: 'upgraded', family: 'safora', path: resolve(option(args, '--upgraded', join(ROOT, 'dist'))) },
    { name: 'ubol', family: 'ubol', path: resolve(option(args, '--ubol', '/private/tmp/safora-ubol-reference/chromium')) },
    { name: 'adguard', family: 'adguard', path: resolve(option(args, '--adguard', '/private/tmp/safora-adguard-1.15-reference/chromium')) },
  ];
  const only = option(args, '--only', null);
  const names = only ? only.split(',') : variants.map(variant => variant.name);
  assert(names.every(name => variants.some(variant => variant.name === name)), 'Unknown variant in --only');
  const selected = variants.filter(variant => names.includes(variant.name));
  for (const variant of selected) variant.provenance = await provenance(variant.path);
  return selected;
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

async function send(ui, message, timeoutMs = 90000) {
  let timer;
  try {
    return await Promise.race([
      ui.evaluate(message => new Promise((resolve, reject) => chrome.runtime.sendMessage(message, response => { const error = chrome.runtime.lastError; if (error) reject(new Error(error.message)); else if (response?.__mozWebExtensionPolyfillReject__) reject(new Error(response.message)); else resolve(response); })), message),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Extension message timeout: ${message.type || message.what}`)), timeoutMs); }),
    ]);
  } finally { clearTimeout(timer); }
}
async function readAdguardState(page, startupDeadline = Infinity) {
  // The shipped options UI also retries its first getOptionsData request.
  // A truthy getIsAppInitialized does not by itself prove this RPC is ready.
  const deadline = Math.min(performance.now() + 90000, startupDeadline);
  let lastError;
  do {
    try {
      const state = await send(page, { handlerName: 'app', type: 'getOptionsData' }, Math.max(1, deadline - performance.now()));
      if (state?.settings?.values && Array.isArray(state.filtersMetadata?.filters)) return state;
      lastError = `Incomplete options state: ${JSON.stringify(state)}`;
    } catch (error) { lastError = error.message; }
    await page.waitForTimeout(500);
  } while (performance.now() < deadline);
  throw new Error(`AdGuard options readiness exceeded90seconds: ${lastError}`);
}
export async function launchVariant(variant, transport, label, stage = () => {}) {
  const profile = await mkdtemp(join(tmpdir(), `safora-ubol-${variant.name}-`));
  const caches = join(homedir(), 'Library/Caches/ms-playwright');
  const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/u.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
  const executablePath = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
  let context;
  const startupDeadline = performance.now() + 240000;
  try {
    context = await chromium.launchPersistentContext(profile, {
      executablePath, headless: true, timeout: 240000, ignoreHTTPSErrors: Boolean(transport?.proxy),
      ignoreDefaultArgs: ['--disable-extensions'], viewport: { width: 1280, height: 900 },
      ...(transport?.proxy ? { proxy: { server: transport.proxy } } : {}),
      args: ['--enable-unsafe-extension-debugging', ...(transport?.proxy ? ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1', '--proxy-bypass-list=<-loopback>', '--ignore-certificate-errors'] : ['--host-resolver-rules=MAP raw.githubusercontent.com ~NOTFOUND, MAP filters.adtidy.org ~NOTFOUND, MAP filters-v2.adtidy.org ~NOTFOUND, MAP api.adguard.org ~NOTFOUND, MAP telemetry.adguard.io ~NOTFOUND'])],
    });
    context.setDefaultTimeout(45000);
    stage(`${label}: Chrome launched`);
    const errors = [], consoleErrors = [];
    context.on('console', message => { if (message.type() === 'error' && consoleErrors.length < 20) consoleErrors.push(message.text().slice(0, 1000)); });
    context.on('weberror', event => errors.push({ url: event.page()?.url(), error: event.error().message }));
    const loader = await context.browser().newBrowserCDPSession();
    let loadTimer;
    const { id } = await Promise.race([loader.send('Extensions.loadUnpacked', { path: variant.path }), new Promise((_, reject) => { loadTimer = setTimeout(() => reject(new Error('Extension startup exceeded240seconds')), Math.max(1, startupDeadline - performance.now())); })]).finally(() => clearTimeout(loadTimer)); await loader.detach();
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
      assert.equal(state.settings.groups.security, true);
      assert.deepEqual(state.engine.warnings, []);
      configuration = { settings: state.settings, engineWarnings: state.engine.warnings, updates: state.updates };
    } else if (variant.family === 'adguard') {
      await ui.waitForFunction(async () => { try { return await chrome.runtime.sendMessage({ handlerName: 'app', type: 'getIsAppInitialized' }) === true; } catch { return false; } }, null, { timeout: 90000, polling: 500 });
      const rpc = async (type, data) => { try { return await send(ui, { handlerName: 'app', type, ...(data ? { data } : {}) }, Math.max(1, startupDeadline - performance.now())); } catch (error) { throw new Error(`AdGuard ${type} ${JSON.stringify(data)}: ${error.message}; console=${JSON.stringify(consoleErrors)}`); } };
      let state = await readAdguardState(ui, startupDeadline);
      stage(`${label}: options ready`);
      const wanted = state.filtersMetadata.filters.filter(filter => ADGUARD_FILTER_IDS.includes(filter.filterId));
      assert.equal(wanted.length, ADGUARD_FILTER_IDS.length);
      // The shipped settings-import endpoint configures all selected lists in
      // one engine update; toggling every checkbox separately repeatedly rebuilds it.
      const exported = await rpc('loadSettingsJson');
      const settings = JSON.parse(exported.content);
      // Theme is optional; the official import broadcasts it to a fullscreen editor.
      // No such editor exists in this comparison profile, so retain its default.
      delete settings['general-settings']['appearance-theme'];
      Object.assign(settings['general-settings'], { 'allow-acceptable-ads': false, 'autodetect-filters': false, 'safebrowsing-enabled': false, 'filters-update-period': 0 });
      Object.assign(settings['extension-specific-settings'], { 'collect-hits-count': false, 'allow-anonymized-usage-data': false });
      settings.stealth['stealth-disable-stealth-mode'] = true;
      settings.filters['enabled-filters'] = [...ADGUARD_FILTER_IDS];
      settings.filters['enabled-groups'] = [...new Set(wanted.map(filter => filter.groupId))];
      settings.filters['custom-filters'] = [];
      assert.equal(settings.filters['user-filter'].rules, '', 'Reference custom rules must start empty');
      settings.filters['user-filter'].enabled = true;
      Object.assign(settings.filters.allowlist, { enabled: true, inverted: false, domains: [], 'inverted-domains': [] });
      stage(`${label}: importing six packaged lists in one update`);
      assert.equal(await rpc('applySettingsJson', { json: JSON.stringify(settings) }), true, `Official AdGuard settings import failed: ${JSON.stringify(consoleErrors)}`);
      state = await readAdguardState(ui, startupDeadline);
      for (const [key, value] of Object.entries(ADGUARD_SETTINGS)) if (state.settings.values[key] !== value) await rpc('changeUserSetting', { key, value });
      // The official import enables requested filters and disables other groups,
      // but retains an already-enabled regional filter inside a selected group.
      // Online first-install detection can enable such a filter (e.g. French16).
      // Use the same public RPC as unchecking that filter, then verify native DNR.
      const nativeAfterImport = await ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
      const removedUnrequestedFilterIds = nativeAfterImport
        .map(ruleset => Number(/^ruleset_(\d+)$/u.exec(ruleset)?.[1]))
        .filter(filterId => Number.isInteger(filterId) && !ADGUARD_FILTER_IDS.includes(filterId));
      for (const filterId of removedUnrequestedFilterIds) {
        stage(`${label}: disabling unrequested packaged filter ${filterId}`);
        await rpc('disableFilter', { filterId });
      }
      state = await readAdguardState(ui, startupDeadline);
      for (const [key, value] of Object.entries(ADGUARD_SETTINGS)) assert.equal(state.settings.values[key], value, `AdGuard setting ${key}`);
      assert.equal(state.settings.values['adguard-disabled'], false);
      configuration = { mode: 'Packaged filtering, no cloud or stealth features', configurationMethod: 'Official loadSettingsJson/applySettingsJson import, then disableFilter for any unrequested already-enabled list; no artifact modification', desiredFilterIds: ADGUARD_FILTER_IDS, removedUnrequestedFilterIds, ...state };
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
      const digest = async rules => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([...rules].sort((a, b) => a.id - b.id)))))].map(byte => byte.toString(16).padStart(2, '0')).join('');
      return {
      dynamicRulesSha256: await digest(dynamic), sessionRulesSha256: await digest(session),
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
      : variant.family === 'adguard' ? ADGUARD_FILTER_IDS.map(id => `ruleset_${id}`).sort() : [...UBOL_RULESET_IDS].sort();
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
          const state = variant.family === 'safora' ? await send(audit, { type: 'state', includeLogs: false }) : variant.family === 'adguard' ? await readAdguardState(audit) : await send(audit, { what: 'getOptionsPageData' });
          if (variant.family === 'safora') assert.equal(state?.ok, true);
          const actual = await audit.evaluate(async () => {
            const dynamic = await chrome.declarativeNetRequest.getDynamicRules(), session = await chrome.declarativeNetRequest.getSessionRules();
            const digest = async rules => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([...rules].sort((a, b) => a.id - b.id)))))].map(byte => byte.toString(16).padStart(2, '0')).join('');
            return { enabledRulesets: (await chrome.declarativeNetRequest.getEnabledRulesets()).sort(), dynamicRules: dynamic.length, sessionRules: session.length, dynamicRulesSha256: await digest(dynamic), sessionRulesSha256: await digest(session) };
          });
          assert.deepEqual(actual.enabledRulesets, effective.enabledRulesets, 'Enabled filters drifted during live checks');
          return variant.family === 'safora' ? { settings: state.data.settings, engine: state.data.engine, updates: state.data.updates, actual } : { configuration: state, actual };
        } finally { await audit.close(); }
      },
      async setGlobal(enabled) {
        if (variant.family === 'safora') await saf({ type: 'settings', patch: { enabled } });
        else if (variant.family === 'adguard') await send(ui, { handlerName: 'app', type: 'changeApplicationFilteringPaused', data: { state: !enabled } });
        else assert.equal(await send(ui, { what: 'setDefaultFilteringMode', level: enabled ? 3 : 0 }), enabled ? 3 : 0);
      },
      async setSite(hostname, enabled) {
        if (variant.family === 'safora') await saf({ type: 'settings', patch: { allowlist: enabled ? [] : [hostname] } });
        else if (variant.family === 'adguard') await send(ui, { handlerName: 'app', type: 'saveAllowlistDomains', data: { value: enabled ? '' : hostname } });
        else assert.equal(await send(ui, { what: 'setFilteringMode', hostname, level: enabled ? 3 : 0 }), enabled ? 3 : 0);
      },
      async setCustomRules(rules, scriptlets = false) {
        if (variant.family === 'safora') await saf({ type: 'settings', patch: { userRules: rules, scriptlets } });
        else if (variant.family === 'adguard') await send(ui, { handlerName: 'app', type: 'saveUserRules', data: { value: rules } });
        else throw new Error('Reference uBOL exposes no equivalent custom-filter editor in this harness');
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
      async close() { await context.close(); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); },
    };
  } catch (error) {
    await context?.close().catch(() => {}); await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); throw error;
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
