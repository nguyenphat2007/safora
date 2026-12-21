import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from 'playwright-core';
import { parseCompactRuleset } from '@adguard/dnr-converter';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
const adguardOnly = args.includes('--adguard-only');
const performanceOnly = args.includes('--performance-only');
assert(!(adguardOnly && performanceOnly), 'Choose at most one isolated verification mode');
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index < 0) return fallback;
  assert(args[index + 1] && !args[index + 1].startsWith('--'), `${name} needs a value`);
  return args[index + 1];
}
const baseline = resolve(option('--baseline', join(root, 'dist.previous')));
const upgraded = resolve(option('--upgraded', join(root, 'dist')));
const output = resolve(option('--output', join(root, adguardOnly ? 'test-results/vietnam-adguard-report.json' : performanceOnly ? 'test-results/vietnam-performance-report.json' : 'test-results/vietnam-browser-report.json')));
const performanceTrials = Number(option('--performance-trials', '3'));
assert([0, 3, 4, 5].includes(performanceTrials), 'Use zero or 3–5 independent performance trials');
const source = await readFile(join(root, 'src/filters/safora-vietnam.txt'), 'utf8');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
const candidates = [
  {
    host: 'tienphong.vn',
    rule: 'tienphong.vn##.rennab[id^="sdaWeb_"][data-position^="Web_Sda"]',
    ad: '<div id="sdaWeb_SdaHomeRight1" class="rennab" data-platform="1" data-position="Web_SdaHomeRight1" data-fixture-ad>Activated advertising placement</div>',
    ordinary: '<div id="sdaWeb_Editorial" class="rennab" data-position="ArticleWeb" data-fixture-negative>Editorial component with a similar class and id</div>',
    note: 'Placement attributes come from the publisher HTML. Original empty slots can start with display:none; the local fixture activates the slot to exercise the filter, not to claim every empty slot was visibly advertising.',
  },
  {
    host: 'tuoitre.vn',
    rule: 'tuoitre.vn###BalloonAdsPc',
    ad: '<div class="bannerballoon" id="BalloonAdsPc" data-fixture-ad><aside data-atc="atc-nonstar"><div>Controlled activated ad zone</div></aside></div>',
    ordinary: '<article id="BalloonEditorial" class="editorial-component" data-fixture-negative>Ordinary editorial component</article>',
    note: 'Publisher balloon placement wrapper; no live ad creatives, external ad execution or personal browsing data are loaded.',
  },
  {
    host: 'thanhnien.vn',
    rule: 'thanhnien.vn##.section__topbanner',
    ad: '<section class="section__topbanner" data-fixture-ad><div>Controlled top-banner wrapper</div></section>',
    ordinary: '<section class="section__editorial" data-fixture-negative>Ordinary news section</section>',
    note: 'Publisher outer top-banner wrapper, including its reserved space; editorial sections stay visible.',
  },
  {
    host: 'coiphim.club',
    rule: 'coiphim.club##.ad-floater',
    additionalRules: ['coiphim.club##.popunder-link', 'coiphim.club##.promotion-popup'],
    ad: '<div class="ad-floater" data-fixture-ad>Controlled floating advertising</div><a class="popunder-link" href="/advertisement" data-fixture-ad>Controlled overlay link</a><div class="promotion-popup first-pop" data-fixture-ad>Activated promotional popup</div>',
    ordinary: '<section class="movie-detail" data-fixture-negative><video id="ordinary-player" controls aria-label="Ordinary video player"></video><button id="watch-button">Xem phim</button><p>Ordinary title, player and synopsis</p></section>',
    note: 'Three publisher-specific advertising placements; the source popup is activated in this local fixture. The normal watch-button fixture preserves the observed try/catch guard around the optional popup helper. This does not simulate video streaming or DRM.',
  },
  {
    host: 'tinhte.vn',
    rule: 'tinhte.vn##li.ads-middle',
    readinessSelector: '.pro-container',
    adsWhenVietnamDisabled: [true],
    ad: '<ul><li class="ads-middle" data-fixture-ad><br><div class="pro-container"><div><div class="infeed-ads"><ins class="adsbygoogle" data-ad-client="ca-pub-fixture" data-ad-slot="fixture"></ins></div></div></div><br></li></ul>',
    ordinary: '<ul><li class="editorial-middle" data-fixture-negative>Ordinary discussion item</li></ul><article class="ads-middle-editorial" data-fixture-negative>Similar class is ordinary content</article>',
    note: 'Ad-only list item with BR spacers around the already-filtered inner pro-container. Base exempts Tinhte from generic hiding, so a domain-scoped LI rule is necessary. Matching generic markup outside this site may already be hidden by Base; its visibility must remain equal to baseline.',
  },
  {
    host: 'kenh14.vn',
    rule: 'kenh14.vn##aside.kta-ad-col',
    additionalRules: ['kenh14.vn##.ads-left-sidebar'],
    ad: '<aside class="kta-ad-col" data-fixture-ad><div class="adzone2 adk14_by_admicro"><div id="admzone-fixture"></div></div></aside><div class="ads-left-sidebar" data-fixture-ad><div id="admzonelocp47s7"></div></div>',
    ordinary: '<aside class="kta-editorial-col" data-fixture-negative>Editorial sidebar</aside><article class="ads-left-sidebar-editorial" data-fixture-negative>Ordinary story</article><div class="kta-ad-col" data-fixture-negative>Different tag outside the reviewed ASIDE rule</div>',
    note: 'Two ad-only outer wrappers observed in publisher HTML, containing guarded Admicro placements. No live ad scripts are executed; the test measures wrapper collapse and preserves neighboring editorial columns.',
  },
  {
    host: 'baotintuc.vn',
    rule: 'baotintuc.vn##.rennab[id^="sdaWeb_"][data-position^="Web_Sda"]',
    ad: '<div id="sdaWeb_SdaMasthead" class="rennab banner-top" data-platform="1" data-position="Web_SdaMasthead" data-fixture-ad>Activated SDA placement</div>',
    ordinary: '<article class="rennab" id="sdaWeb_Editorial" data-position="ArticleWeb" data-fixture-negative>Editorial component</article><div class="rennab" id="sdaWeb_Incomplete" data-fixture-negative>Similar ID without an ad position</div>',
    note: 'Publisher SDA placement with all three identifying conditions. Original source slots start display:none; this fixture activates them to test prevention of redisplay, not a claim of 36 visible ads.',
  },
  {
    host: 'vietnamplus.vn',
    rule: 'vietnamplus.vn##.rennab[id^="sdaWeb_"][data-position^="Web_Sda"]',
    ad: '<div id="sdaWeb_SdaTop" class="rennab" data-platform="1" data-position="Web_SdaTop" data-fixture-ad>Activated SDA placement</div>',
    ordinary: '<section class="zone-1" data-fixture-negative>Ordinary news zone</section><article class="rennab" id="sdaWeb_Editorial" data-position="ArticleWeb" data-fixture-negative>Editorial content</article><div id="sdaWeb_Incomplete" data-position="Web_SdaTop" data-fixture-negative>Similar ID without the ad class</div>',
    note: 'Same reviewed SDA structure on this publisher, requiring class, ID prefix and ad-position prefix. Initially hidden source slots are activated in the fixture; ordinary zone containers remain visible.',
  },
  {
    host: 'cafebiz.vn',
    rule: 'cafebiz.vn##.adstimeline',
    additionalRules: ['cafebiz.vn##.admnearfooter'],
    ad: '<div class="adstimeline" data-fixture-ad><zone id="admzone485335"></zone></div><div class="admnearfooter" data-fixture-ad><div id="admzone8309"></div></div>',
    ordinary: '<article class="item" data-fixture-negative>Ordinary feed item</article><footer class="footernew" data-fixture-negative><nav class="menu_footer">Footer links</nav><div class="info">Publisher details</div></footer><article class="adstimeline-editorial admnearfooter-editorial" data-fixture-negative>Similar class names</article>',
    note: 'Feed and near-footer wrappers contain only ad zones and their guarded initialization in the source. The fixture omits actual ad scripts and retains feed items, footer navigation and publisher information.',
  },
  {
    host: 'baomoi.com',
    rule: 'baomoi.com##.ad-banner-list.block',
    ad: '<div class="list content-list"><article class="bm-card" data-fixture-negative>Ordinary adjacent article</article><div class="ad-banner-list block" data-fixture-ad><div id="BaoMoi_MastheadInline"></div></div></div>',
    ordinary: '<section class="block" data-fixture-negative>Ordinary block</section><article class="bm-card" data-fixture-negative>Ordinary news card</article><div class="ad-banner-list-editorial block" data-fixture-negative>Similar class with a normal block</div><section class="content-list" data-fixture-negative>Ordinary feed content</section>',
    note: 'Ad-only wrapper is a sibling of news cards inside the list, not an ancestor containing articles. Both class tokens are required; an activated empty masthead slot is represented, without live ad creatives.',
  },
];
const sourceLines = source.split(/\r?\n/u);
const fixtureRules = fixture => [fixture.rule, ...(fixture.additionalRules || [])];
const fixtures = candidates;
assert(fixtures.length > 0, 'At least one reviewed fixture is required');
const cosmeticSourceRules = sourceLines.map(line => line.trim()).filter(line => line && !line.startsWith('!') && line.includes('##'));
assert.deepEqual(fixtures.flatMap(fixtureRules).sort(), [...cosmeticSourceRules].sort(), 'Every shipped supplemental cosmetic rule needs exactly one reviewed fixture target, and every fixture rule must be shipped');
const performanceDomain = option('--performance-domain', fixtures[0].host);
const performanceFixture = fixtures.find(fixture => fixture.host === performanceDomain);
assert(performanceFixture, `No reviewed performance fixture for ${performanceDomain}`);
const networkCases = [
  { host: 'coiphim.club', path: '/client_assets/js/dataview/adsview.js' },
  { host: 'coiphim.club', path: '/client_assets/js/minijumb.js' },
];
const networkRule = item => `||${item.host}${item.path}^$script,domain=${item.host},~third-party`;
for (const item of networkCases) assert(sourceLines.includes(networkRule(item)));

async function provenance(path) {
  const manifest = JSON.parse(await readFile(join(path, 'manifest.json'), 'utf8'));
  const files = [];
  async function visit(directory, prefix = '') {
    for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (['_metadata', '.DS_Store', '__MACOSX'].includes(entry.name)) continue;
      const relative = prefix + entry.name;
      if (entry.isDirectory()) await visit(join(directory, entry.name), relative + '/');
      else if (entry.isFile()) {
        const bytes = await readFile(join(directory, entry.name));
        files.push({ path: relative, bytes: bytes.length, sha256: sha256(bytes) });
      } else throw new Error(`Unexpected package entry: ${relative}`);
    }
  }
  await visit(path);
  return { version: manifest.version, manifest, files, bytes: files.reduce((sum, file) => sum + file.bytes, 0), treeSha256: sha256(JSON.stringify(files)) };
}
const versions = [
  { name: 'baseline', path: baseline, provenance: await provenance(baseline) },
  { name: 'upgraded', path: upgraded, provenance: await provenance(upgraded) },
];
for (const version of versions) {
  const resource = version.provenance.manifest.declarative_net_request.rule_resources.find(item => item.id === 'ruleset_90001');
  const content = resource ? parseCompactRuleset(resource.id, JSON.parse(await readFile(join(version.path, resource.path), 'utf8'))).filterContent : '';
  version.supplementRules = new Set(content.split(/\r?\n/u).map(line => line.trim()).filter(line => line && !line.startsWith('!')));
  version.supplementSourceSha256 = sha256(content);
  if (version.name === 'upgraded') assert.equal(content, source, 'Upgraded supplement must match the authored source being tested');
}
// Fixture target nodes follow the same order as their rules, including each
// repeated dynamic insertion. This checks old rules as well as newly added ones.
const expectedFixtureAds = (version, fixture) => fixtureRules(fixture).map(rule => version.supplementRules.has(rule));
const preservedFiles = [];
for (const file of ['content.js', 'youtube-main.js']) {
  const before = sha256(await readFile(join(baseline, file)));
  assert.equal(sha256(await readFile(join(upgraded, file))), before, `${file} runtime must remain unchanged`);
  preservedFiles.push({ path: file, sha256: before });
}
const upstreamResources = version => version.provenance.manifest.declarative_net_request.rule_resources.filter(resource => resource.id !== 'ruleset_90001');
assert.deepEqual(upstreamResources(versions[1]), upstreamResources(versions[0]), 'Upstream native ruleset declarations must remain unchanged');
for (const resource of versions[0].provenance.manifest.declarative_net_request.rule_resources) {
  const match = versions[1].provenance.manifest.declarative_net_request.rule_resources.find(item => item.id === resource.id);
  assert.deepEqual(match, resource, `Existing native ruleset declaration changed: ${resource.id}`);
  if (resource.id === 'ruleset_90001') continue;
  const before = sha256(await readFile(join(baseline, resource.path)));
  assert.equal(sha256(await readFile(join(upgraded, resource.path))), before, `Existing native ruleset changed: ${resource.id}`);
  preservedFiles.push({ path: resource.path, sha256: before });
}
assert(versions[1].provenance.manifest.declarative_net_request.rule_resources.some(resource => resource.id === 'ruleset_90001'));
let officialSource;
let official;
if (adguardOnly) {
  const path = resolve(option('--adguard', '/private/tmp/safora-adguard-official-5.5.3.3'));
  const archive = resolve(option('--archive', '/private/tmp/safora-adguard-chrome-mv3-5.5.3.3.zip'));
  const expectedSha256 = '628b5da9749cf6b4730cf8ffe28b6afdb2b3e029c1acd918c73d7c4b2e90986e';
  assert.equal(sha256(await readFile(archive)), expectedSha256, 'Official archive hash must match the pinned release');
  const { stdout } = await promisify(execFile)('python3', ['-c', `
import sys,pathlib,zipfile,hashlib,json
archive,root=map(pathlib.Path,sys.argv[1:])
checked=0
with zipfile.ZipFile(archive) as z:
    for entry in z.infolist():
        p=pathlib.PurePosixPath(entry.filename)
        assert not p.is_absolute() and '..' not in p.parts
        if entry.is_dir() or '_metadata' in p.parts: continue
        assert hashlib.sha256(z.read(entry)).digest()==hashlib.sha256((root/p).read_bytes()).digest(),entry.filename
        checked+=1
print(json.dumps({'unpackedFilesMatchedToVerifiedArchive':checked}))
`, archive, path]);
  officialSource = { release: 'https://github.com/AdguardTeam/AdguardBrowserExtension/releases/tag/v5.5.3.3', archive, expectedSha256, verifiedArchiveSha256: sha256(await readFile(archive)), ...JSON.parse(stdout) };
  official = { name: 'adguard', path, provenance: await provenance(path) };
  assert.equal(official.provenance.version, '5.5.3.3');
}
const activeVersions = adguardOnly ? [official] : versions;
const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/u.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
const executablePath = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
const temporary = await mkdtemp(join(tmpdir(), 'safora-vietnam-fixtures-'));
const checks = [];
const coverage = [];
const samples = [];
const startup = [];
const requests = [];
const networkCoverage = [];
const stages = [];
const errors = [];
let context;
let fatal;
let browserVersion;
let port;
const origin = host => `http://${host}`;
function stage(description) { stages.push({ time: new Date().toISOString(), description }); console.log('STAGE', description); }
function pass(description) { checks.push(description); console.log('PASS', description); }
async function waitForValue(label, read, predicate) {
  const deadline = performance.now() + 90000;
  let last;
  while (performance.now() < deadline) {
    try { last = await read(); if (predicate(last)) return last; }
    catch (error) { last = String(error); }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  throw new Error(`${label} timed out; last response ${JSON.stringify(last)}`);
}
function html(fixture, includeFrame = false) {
  const framed = includeFrame ? `<iframe title="Publisher ad frame" src="${origin(fixture.host)}/frame"></iframe>` : '';
  return `<!doctype html><meta charset="utf-8"><title>Local Vietnamese publisher placement fixture</title><style>body{font:16px system-ui;margin:12px}article{min-height:22px}#news-feed{max-width:900px}iframe{width:650px;height:320px}[data-fixture-ad]{min-height:40px;background:#fcc}[data-fixture-negative]{min-height:30px}.ad-banner-300{height:30px}</style><main><h1 id="ordinary-title">Bài báo bình thường</h1><article data-fixture-negative>Thông tin biên tập hợp lệ</article>${fixture.ordinary}<div class="ad-banner-300">Existing Base readiness fixture</div>${fixture.ad}<img id="ordinary-image" src="/ordinary.svg" alt="Editorial photograph"><button id="ordinary-button">Đọc tiếp</button><output id="ordinary-result">0</output><div id="news-feed"></div>${framed}</main><script src="/ordinary.js"></script>`;
}
const server = createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  requests.push({ host: url.hostname, path: url.pathname, token: url.searchParams.get('token') });
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Access-Control-Allow-Origin', '*');
  if (![...fixtures.map(item => item.host), 'ordinary.example.test', 'portal.example.test', 'similar.example.test'].includes(url.hostname)) {
    response.writeHead(404); response.end('This local verification proxy never forwards external traffic');
  } else if (url.searchParams.has('token')) {
    if (url.searchParams.get('resource') === 'image') {
      response.setHeader('Content-Type', 'image/svg+xml');
      response.end('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="green"/></svg>');
    } else {
      response.setHeader('Content-Type', 'application/javascript'); response.end('window.fixtureHelperExecutions=(window.fixtureHelperExecutions||0)+1;');
    }
  } else if (url.pathname === '/ordinary.js') {
    response.setHeader('Content-Type', 'application/javascript');
    response.end('window.ordinaryScriptRan=true;document.querySelector("#ordinary-button").onclick=()=>document.querySelector("#ordinary-result").value="1";document.querySelector("#watch-button")?.addEventListener("click",()=>{try{popupWatchButton()}catch{}document.querySelector("#ordinary-player").dataset.playerState="ready";});');
  } else if (url.pathname === '/ordinary.svg') {
    response.setHeader('Content-Type', 'image/svg+xml');
    response.end('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="20" height="20" fill="green"/></svg>');
  } else if (url.pathname === '/ordinary-api') {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({ ordinary: true, adSlots: ['Unrelated application data, not a video ad response'] }));
  } else {
    const selected = Number(url.searchParams.get('fixture') || 0);
    const fixture = fixtures.find(item => item.host === url.hostname) || fixtures[selected];
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(html(fixture, url.pathname === '/parent'));
  }
});
server.on('connect', (_request, socket) => socket.destroy());
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
port = server.address().port;
async function launch(version, suffix) {
  stage(`Launch ${version.name} ${suffix}`);
  context = await chromium.launchPersistentContext(join(temporary, `${version.name}-${suffix}`), {
    executablePath, headless: true, ignoreDefaultArgs: ['--disable-extensions'], viewport: { width: 1280, height: 900 },
    proxy: { server: `http://127.0.0.1:${port}` },
    args: ['--enable-unsafe-extension-debugging', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1'],
  });
  context.setDefaultTimeout(90000);
  browserVersion = context.browser().version();
  const cdp = await context.browser().newBrowserCDPSession();
  const { id } = await cdp.send('Extensions.loadUnpacked', { path: version.path });
  await cdp.detach();
  const ui = await context.newPage();
  ui.on('pageerror', error => errors.push(`${version.name}: ${error}`));
  await ui.goto(`chrome-extension://${id}/${version.name === 'adguard' ? 'manifest.json' : 'options.html'}`);
  if (version.name === 'adguard') {
    await waitForValue('Official app initialization', () => ui.evaluate(() => chrome.runtime.sendMessage({ handlerName: 'app', type: 'getIsAppInitialized' })), value => value === true);
    for (const page of context.pages()) if (page !== ui) await page.close();
    for (const filterId of [3, 17, 214]) {
      stage(`Enable official AdGuard filter ${filterId} through its shipped app RPC`);
      await ui.evaluate(filterId => chrome.runtime.sendMessage({ handlerName: 'app', type: 'addAndEnableFilter', data: { filterId } }), filterId);
      await waitForValue(`Official filter ${filterId}`, () => ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets()), value => value.includes(`ruleset_${filterId}`));
    }
    const targetFilters = new Set([2, 3, 17, 214]);
    const automaticallyEnabled = await ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
    for (const rulesetId of automaticallyEnabled) {
      const filterId = Number(rulesetId.replace('ruleset_', ''));
      if (targetFilters.has(filterId)) continue;
      assert(Number.isInteger(filterId), `Unknown official native ruleset ${rulesetId}`);
      stage(`Disable automatically recommended official filter ${filterId} to match the four selected filter lists`);
      await ui.evaluate(filterId => chrome.runtime.sendMessage({ handlerName: 'app', type: 'disableFilter', data: { filterId } }), filterId);
      await waitForValue(`Official filter ${filterId} disabled`, () => ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets()), value => !value.includes(rulesetId));
    }
    const options = await waitForValue('Official options data', () => ui.evaluate(() => chrome.runtime.sendMessage({ handlerName: 'app', type: 'getOptionsData' })), value => Boolean(value?.filtersMetadata));
    const enabledFilters = options.filtersMetadata.filters.filter(filter => filter.enabled && options.filtersMetadata.categories.some(group => group.groupId === filter.groupId && group.enabled));
    const names = ['DisableFiltering', 'DisableCollectHits', 'DisableStealthMode', 'UseOptimizedFilters', 'AllowlistDomains', 'DefaultAllowlistMode'];
    const officialState = {
      enabledFilters: enabledFilters.map(({ filterId, version }) => ({ filterId, version })).sort((a, b) => a.filterId - b.filterId),
      enabledRulesets: (await ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets())).sort(),
      settings: Object.fromEntries(names.map(name => [name, options.settings.values[options.settings.names[name]]])),
    };
    startup.push({ variant: version.name, suffix, ...officialState });
    assert.deepEqual(officialState.enabledRulesets, ['ruleset_17', 'ruleset_2', 'ruleset_214', 'ruleset_3']);
    assert.deepEqual(officialState.enabledFilters.map(filter => filter.filterId), [2, 3, 17, 214]);
    assert.equal(officialState.settings.DisableFiltering, false);
    assert.equal(officialState.settings.DisableCollectHits, true);
    assert.equal(officialState.settings.DisableStealthMode, true);
    assert.equal(officialState.settings.UseOptimizedFilters, false);
    assert.equal(officialState.settings.DefaultAllowlistMode, true);
    const allowlist = typeof officialState.settings.AllowlistDomains === 'string' ? JSON.parse(officialState.settings.AllowlistDomains) : officialState.settings.AllowlistDomains;
    assert.deepEqual(allowlist, []);
    for (const page of context.pages()) if (page !== ui) await page.close();
    return { ui };
  }
  const send = async message => {
    const reply = await ui.evaluate(message => Promise.race([
      chrome.runtime.sendMessage(message),
      new Promise((_, reject) => setTimeout(() => reject(new Error(`Safora ${message.type} RPC timed out`)), 90000)),
    ]), message);
    assert.equal(reply?.ok, true, JSON.stringify(reply));
    return reply.data;
  };
  const state = await send({ type: 'state', includeLogs: false });
  assert.equal(state.settings.userRules, '');
  assert.equal(state.settings.logging, false);
  assert.equal(state.settings.groups.vietnam, true);
  assert.deepEqual(state.settings.allowlist, []);
  const enabled = await ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
  assert.equal(enabled.includes('ruleset_90001'), version.provenance.manifest.declarative_net_request.rule_resources.some(resource => resource.id === 'ruleset_90001'));
  startup.push({ variant: version.name, suffix, enabledRulesets: enabled, version: state.version, warnings: state.engine.warnings });
  assert.deepEqual(state.engine.warnings, []);
  for (const page of context.pages()) if (page !== ui) await page.close();
  return { ui, send };
}
async function visibility(frame) {
  return frame.evaluate(() => ({
    ads: [...document.querySelectorAll('[data-fixture-ad]')].map(node => getComputedStyle(node).display === 'none'),
    ordinary: [...document.querySelectorAll('[data-fixture-negative],#ordinary-title')].map(node => getComputedStyle(node).display !== 'none' && node.getBoundingClientRect().height > 0),
  }));
}
async function inspectOrdinary(frame) {
  await frame.waitForFunction(() => window.ordinaryScriptRan === true && document.querySelector('#ordinary-image')?.naturalWidth > 0);
  assert((await visibility(frame)).ordinary.every(Boolean), `Ordinary editorial content hidden on ${frame.url()}`);
  const payload = await frame.evaluate(() => fetch('/ordinary-api').then(response => response.json()));
  assert.deepEqual(payload, { ordinary: true, adSlots: ['Unrelated application data, not a video ad response'] });
  await frame.locator('#ordinary-button').click();
  assert.equal(await frame.locator('#ordinary-result').textContent(), '1');
  if (await frame.locator('#watch-button').count()) {
    await frame.locator('#watch-button').click();
    assert.equal(await frame.locator('#ordinary-player').getAttribute('data-player-state'), 'ready');
    assert.equal(await frame.locator('video[controls]').isVisible(), true);
  }
}
async function probe(frame, item, token, expectedBlocked, resource = 'script') {
  const url = `${origin(item.host)}${item.path}?token=${token}&resource=${resource}`;
  const result = await frame.evaluate(({ url, resource }) => new Promise(resolve => {
    const node = document.createElement(resource === 'image' ? 'img' : 'script');
    let timer;
    const finish = event => { clearTimeout(timer); node.onload = null; node.onerror = null; node.remove(); resolve(event); };
    node.onload = () => finish('load'); node.onerror = () => finish('error');
    timer = setTimeout(() => finish('timeout'), 15000); node.src = url; document.head.append(node);
  }), { url, resource });
  const serverHits = requests.filter(request => request.token === token).length;
  assert.notEqual(result, 'timeout', `Network probe timeout ${url}`);
  if (expectedBlocked !== null) assert.equal(result, expectedBlocked ? 'error' : 'load', `${token}: unexpected resource result`);
  assert.equal(serverHits, result === 'error' ? 0 : 1, `${token}: blocked requests must stop before reaching the local proxy server`);
  networkCoverage.push({ token, initiator: new URL(frame.url()).origin, url, resource, result, serverHits, expectedBlocked });
}
async function networkProbes(page, version, label, expectedBlocked) {
  await page.goto(origin('coiphim.club')); await inspectOrdinary(page.mainFrame());
  for (let index = 0; index < networkCases.length; index++) {
    const item = networkCases[index];
    const expectedScriptBlocked = expectedBlocked === undefined ? (version.name === 'adguard' ? null : version.supplementRules.has(networkRule(item))) : expectedBlocked;
    await probe(page.mainFrame(), item, `${version.name}-${label}-${index}-script`, expectedScriptBlocked);
    await probe(page.mainFrame(), item, `${version.name}-${label}-${index}-image`, false, 'image');
    await probe(page.mainFrame(), { ...item, host: 'similar.example.test' }, `${version.name}-${label}-${index}-other-host`, false);
    await probe(page.mainFrame(), { ...item, path: `${item.path}.map` }, `${version.name}-${label}-${index}-suffix-map`, false);
    await probe(page.mainFrame(), { ...item, path: `${item.path}-copy` }, `${version.name}-${label}-${index}-suffix-copy`, false);
  }
  for (const path of ['/client_assets/js/custom.js', '/client_assets/js/dataview/content.js']) await probe(page.mainFrame(), { host: 'coiphim.club', path }, `${version.name}-${label}-${path.split('/').at(-1)}`, false);
  await page.goto(origin('ordinary.example.test')); await inspectOrdinary(page.mainFrame());
  for (let index = 0; index < networkCases.length; index++) await probe(page.mainFrame(), networkCases[index], `${version.name}-${label}-${index}-other-initiator`, false);
}
async function ready(page, baseEnabled = true, vietnamEnabled = true) {
  const fixture = fixtures.find(item => item.host === new URL(page.url()).hostname);
  // Tinhte opts out of Base generic hiding via ABPVN. Its scoped inner
  // container is the readiness signal while Vietnam is on. Disabling Vietnam
  // also removes that exception, allowing Base to hide the outer LI itself.
  const selector = fixture?.readinessSelector || '.ad-banner-300';
  const hidden = baseEnabled && (!fixture?.readinessSelector || vietnamEnabled);
  await page.waitForFunction(({ selector, hidden }) => (getComputedStyle(document.querySelector(selector)).display === 'none') === hidden, { selector, hidden });
  await inspectOrdinary(page.mainFrame());
}
async function assertAds(page, hidden) {
  await page.waitForFunction(hidden => {
    const nodes = [...document.querySelectorAll('[data-fixture-ad]')];
    return nodes.length > 0 && (!Array.isArray(hidden) || nodes.length % hidden.length === 0)
      && nodes.every((node, index) => (getComputedStyle(node).display === 'none') === (Array.isArray(hidden) ? hidden[index % hidden.length] : hidden));
  }, hidden);
  await inspectOrdinary(page);
}
async function functional(version) {
  const { ui, send } = await launch(version, 'functional');
  const page = await context.newPage();
  for (let index = 0; index < fixtures.length; index++) {
    const fixture = fixtures[index];
    await page.goto(origin(fixture.host));
    await ready(page);
    const expectedAds = version.name === 'adguard' ? null : expectedFixtureAds(version, fixture);
    if (expectedAds) await assertAds(page.mainFrame(), expectedAds);
    const initial = await visibility(page.mainFrame());
    await page.evaluate(markup => {
      history.pushState({}, '', '/article/next');
      document.querySelector('#news-feed').innerHTML = `<article data-fixture-negative>New ordinary SPA article</article>${markup}`;
    }, fixture.ad);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    if (expectedAds) await assertAds(page.mainFrame(), expectedAds);
    const dynamic = await visibility(page.mainFrame());
    assert(dynamic.ordinary.every(Boolean));
    await page.goto(`${origin('ordinary.example.test')}/?fixture=${index}`);
    await ready(page);
    const baselineOutside = coverage.find(row => row.variant === 'baseline' && row.domain === fixture.host)?.outside;
    if (version.name === 'upgraded') {
      assert(baselineOutside, `Missing baseline outside-domain observation for ${fixture.host}`);
      await assertAds(page.mainFrame(), baselineOutside.ads);
    }
    const outside = await visibility(page.mainFrame());
    assert(outside.ordinary.every(Boolean));
    if (version.name === 'upgraded') assert.deepEqual(outside.ads, baselineOutside.ads, `${fixture.rule}: supplemental rules must preserve unrelated-domain visibility from the baseline`);
    coverage.push({ variant: version.name, domain: fixture.host, rule: fixture.rule, expectedAds, initial, dynamic, outside });
  }
  pass(`${version.name}: reviewed placement fixtures, ordinary scripts/images/API/buttons, dynamic SPA insertion and unrelated-domain negative controls`);
  await networkProbes(page, version, 'default');
  pass(`${version.name}: exact first-party ad helper script checks and image, neighboring-path, request-host and initiator-domain negative controls`);
  if (version.name === 'upgraded') {
    await send({ type: 'settings', patch: { groups: { vietnam: false } } });
    const disabled = await ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
    assert(!disabled.includes('ruleset_90001') && !disabled.includes('ruleset_214'));
    for (const fixture of fixtures) {
      await page.goto(origin(fixture.host)); await ready(page, true, false);
      // AdGuard Base may still hide a placement after the Vietnam supplement is disabled.
      // Only Tinhte has a reviewed expected state that differs from the generic base behavior.
      if (fixture.adsWhenVietnamDisabled) await assertAds(page.mainFrame(), fixture.adsWhenVietnamDisabled);
      else await inspectOrdinary(page.mainFrame());
    }
    await networkProbes(page, version, 'vietnam-disabled', false);
    await send({ type: 'settings', patch: { groups: { vietnam: true } } });
    const restored = await ui.evaluate(() => chrome.declarativeNetRequest.getEnabledRulesets());
    assert(restored.includes('ruleset_90001') && restored.includes('ruleset_214'));
    for (const fixture of fixtures) {
      await page.goto(origin(fixture.host)); await ready(page); await assertAds(page.mainFrame(), true);
    }
    await networkProbes(page, version, 'vietnam-restored', true);
    pass('Vietnamese group switches the native supplemental and ABPVN rulesets together, including pre-existing supplemental rules');
    const portal = await context.newPage();
    await portal.goto(`${origin('portal.example.test')}/parent`);
    await ready(portal);
    await portal.waitForFunction(() => document.querySelector('iframe') !== null);
    const frame = await portal.waitForEvent('framenavigated', { predicate: frame => frame.url().endsWith('/frame'), timeout: 500 }).catch(() => portal.frames().find(frame => frame.url().endsWith('/frame')));
    assert(frame, 'Cross-origin publisher iframe must load');
    await assertAds(frame, true);
    const tabId = await ui.evaluate(url => chrome.tabs.query({}).then(tabs => tabs.find(tab => tab.url === url)?.id), portal.url());
    assert(Number.isInteger(tabId));
    await send({ type: 'toggleSite', tabId, enabled: false });
    await ready(portal, false);
    await portal.waitForLoadState('load');
    const bypassFrame = portal.frames().find(frame => frame.url().endsWith('/frame'));
    assert(bypassFrame);
    await assertAds(bypassFrame, false);
    await send({ type: 'toggleSite', tabId, enabled: true });
    await ready(portal);
    await portal.waitForLoadState('load');
    await assertAds(portal.frames().find(frame => frame.url().endsWith('/frame')), true);
    pass('Cross-origin publisher iframe protection obeys parent-site allowlist and is restored by the per-site switch');
    await page.goto(origin('coiphim.club')); await ready(page);
    const movieTabId = await ui.evaluate(url => chrome.tabs.query({}).then(tabs => tabs.find(tab => tab.url === url)?.id), page.url());
    assert(Number.isInteger(movieTabId));
    await send({ type: 'toggleSite', tabId: movieTabId, enabled: false });
    await ready(page, false); await assertAds(page.mainFrame(), false);
    for (let index = 0; index < networkCases.length; index++) await probe(page.mainFrame(), networkCases[index], `upgraded-allowlist-${index}`, false);
    await send({ type: 'toggleSite', tabId: movieTabId, enabled: true });
    await ready(page); await assertAds(page.mainFrame(), true);
    for (let index = 0; index < networkCases.length; index++) await probe(page.mainFrame(), networkCases[index], `upgraded-reprotected-${index}`, true);
    pass('Per-site movie-domain bypass disables both native ad helper blocks and supplemental cosmetics and then restores them');
    await send({ type: 'settings', patch: { enabled: false } });
    await page.reload(); await ready(page, false); await assertAds(page.mainFrame(), false);
    for (let index = 0; index < networkCases.length; index++) await probe(page.mainFrame(), networkCases[index], `upgraded-global-off-${index}`, false);
    await send({ type: 'settings', patch: { enabled: true } });
    await page.reload(); await ready(page); await assertAds(page.mainFrame(), true);
    for (let index = 0; index < networkCases.length; index++) await probe(page.mainFrame(), networkCases[index], `upgraded-global-on-${index}`, true);
    pass('Global protection switch disables and restores supplemental publisher cosmetics without changing ordinary content');
    await portal.close();
  }
  await context.close(); context = undefined;
}
const metrics = value => Object.fromEntries(value.metrics.map(item => [item.name, item.value]));
async function processSnapshot(cdp) {
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const pids = processInfo.map(item => item.id).filter(id => Number.isInteger(id) && id > 0);
  const { stdout } = await promisify(execFile)('/bin/ps', ['-p', pids.join(','), '-o', 'pid=,rss=']);
  const rss = new Map(stdout.trim().split('\n').filter(Boolean).map(line => line.trim().split(/\s+/u).map(Number)));
  return {
    processes: Object.fromEntries(processInfo.map(item => [item.id, { type: item.type, cpuSeconds: item.cpuTime }])),
    summedRSSMiB: pids.reduce((sum, pid) => sum + (rss.get(pid) || 0), 0) / 1024,
  };
}
async function performanceTrial(version, trial) {
  const { ui } = await launch(version, `performance-${trial}`);
  await ui.close();
  const page = await context.newPage();
  const fixture = performanceFixture;
  await page.goto(origin(fixture.host)); await ready(page);
  await assertAds(page.mainFrame(), expectedFixtureAds(version, fixture));
  await page.evaluate(() => {
    const rows = document.querySelector('#news-feed');
    const fragment = document.createDocumentFragment();
    for (let index = 0; index < 1000; index++) {
      const node = document.createElement('article'); node.className = 'ordinary-row'; node.textContent = `Ordinary article ${index}`; fragment.append(node);
    }
    rows.append(fragment);
  });
  await page.waitForTimeout(15000);
  const cdp = await context.newCDPSession(page); await cdp.send('Performance.enable');
  const browserCdp = await context.browser().newBrowserCDPSession();
  const before = metrics(await cdp.send('Performance.getMetrics'));
  const beforeProcesses = await processSnapshot(browserCdp);
  const workload = await page.evaluate(async markup => {
    const feed = document.querySelector('#news-feed');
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
      elapsedMs: performance.now() - start, frames: intervals.length, p95FrameIntervalMs: sorted[Math.floor(sorted.length * .95)],
      longTasks: tasks.length, longTaskMs: tasks.reduce((sum, item) => sum + item.duration, 0),
      ordinaryRows: feed.querySelectorAll('.ordinary-row').length,
      ordinaryVisible: [...feed.querySelectorAll('.ordinary-row')].every(node => getComputedStyle(node).display !== 'none'),
      targetSlots: [...document.querySelectorAll('[data-fixture-ad]')].map(node => getComputedStyle(node).display === 'none'),
    };
  }, fixture.ad);
  const afterProcesses = await processSnapshot(browserCdp);
  const after = metrics(await cdp.send('Performance.getMetrics'));
  assert.equal(workload.frames, 120); assert(workload.ordinaryRows >= 1000); assert.equal(workload.ordinaryVisible, true);
  const expectedAds = expectedFixtureAds(version, fixture);
  assert(workload.targetSlots.every((hidden, index) => hidden === expectedAds[index % expectedAds.length]));
  const row = {
    variant: version.name, trial, domain: fixture.host, workload,
    pageMetricDelta: Object.fromEntries(['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount'].map(key => [key, (after[key] || 0) - (before[key] || 0)])),
    pageJSHeapUsedBytes: after.JSHeapUsedSize,
    browserProcessMetrics: {
      cpuSeconds: Object.entries(afterProcesses.processes).reduce((sum, [pid, process]) => sum + Math.max(0, process.cpuSeconds - (beforeProcesses.processes[pid]?.type === process.type ? beforeProcesses.processes[pid].cpuSeconds : 0)), 0),
      exitedProcessCount: Object.keys(beforeProcesses.processes).filter(pid => !afterProcesses.processes[pid]).length,
      before: beforeProcesses, after: afterProcesses,
    },
  };
  samples.push(row); console.log('SAMPLE', JSON.stringify(row));
  await cdp.detach(); await browserCdp.detach(); await context.close(); context = undefined;
}
function describe(values) {
  const sorted = [...values].sort((a, b) => a - b);
  return { median: sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2, min: sorted[0], max: sorted.at(-1) };
}
try {
  if (!performanceOnly) {
    for (const version of activeVersions) await functional(version);
    if (!adguardOnly) {
      const incremental = fixtures.filter(fixture => {
        const before = coverage.find(row => row.variant === 'baseline' && row.domain === fixture.host);
        const after = coverage.find(row => row.variant === 'upgraded' && row.domain === fixture.host);
        return before.initial.ads.some(hidden => !hidden) && after.initial.ads.every(Boolean);
      });
      pass(incremental.length > 0
        ? `Supplemental native cosmetics close ${incremental.length} baseline fixture placement gaps`
        : 'Baseline already contains the reviewed supplemental pack; incremental placement comparison is informational');
    }
  }
  if (!adguardOnly) for (let trial = 1; trial <= performanceTrials; trial++) for (const version of trial % 2 ? versions : [...versions].reverse()) await performanceTrial(version, trial);
  for (const version of activeVersions) assert.equal((await provenance(version.path)).treeSha256, version.provenance.treeSha256, `${version.name} package changed during testing`);
  assert.deepEqual(errors, []);
} catch (error) { fatal = error; }
finally {
  const cleanupErrors = [];
  try { await context?.close(); } catch (error) { cleanupErrors.push(String(error)); }
  try { await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())); } catch (error) { cleanupErrors.push(String(error)); }
  if (!cleanupErrors.length) await rm(temporary, { recursive: true, force: true }).catch(error => cleanupErrors.push(String(error)));
  if (cleanupErrors.length) fatal = new AggregateError([...(fatal ? [fatal] : []), ...cleanupErrors], 'Vietnam fixture test or cleanup failed');
  await mkdir(join(root, 'test-results'), { recursive: true });
  await writeFile(output, JSON.stringify({
    completed: !fatal, browser: browserVersion, createdAt: new Date().toISOString(),
    scope: 'Local synthetic fixtures modeled on reviewed publisher placements; real domains reach only the owned local proxy, with no outbound forwarding. This is not a live public website or video-ad acceptance test, and does not establish overall superiority to AdGuard or uBOL.',
    sourceSha256: sha256(source), fixtures, mode: adguardOnly ? 'official-adguard-functional-observation' : performanceOnly ? 'safora-performance-only' : 'safora-functional-and-optional-performance', officialSource,
    provenance: activeVersions.map(({ name, path, provenance, supplementSourceSha256 }) => ({ name, path, ...provenance, supplementSourceSha256 })), preservedFiles,
    checks, coverage, networkCases, networkCoverage, startup, samples,
    performanceDomain,
    performanceScope: 'Three fresh profiles per variant by default, balanced launch order, identical 120-frame DOM workload on the selected reviewed performance domain after a 15-second settle. CDP page metrics concern this renderer. Browser-process CPU sums before/after SystemInfo CPU deltas including Chrome overhead; exited processes can undercount and are reported. ps RSS sums are before/after snapshots, not continuous peaks or extension-private RAM, and may double-count shared pages. Each result includes min/max; no global resource claim is inferred.',
    performanceSummary: versions.map(version => {
      const rows = samples.filter(row => row.variant === version.name);
      return { variant: version.name, trials: rows.length, ...(rows.length ? {
        pageTaskSeconds: describe(rows.map(row => row.pageMetricDelta.TaskDuration)),
        pageScriptSeconds: describe(rows.map(row => row.pageMetricDelta.ScriptDuration)),
        pageRecalcStyleSeconds: describe(rows.map(row => row.pageMetricDelta.RecalcStyleDuration)),
        pageJSHeapUsedBytes: describe(rows.map(row => row.pageJSHeapUsedBytes)),
        p95FrameIntervalMs: describe(rows.map(row => row.workload.p95FrameIntervalMs)),
        browserCPUSeconds: describe(rows.map(row => row.browserProcessMetrics.cpuSeconds)),
        summedBrowserRSSBeforeMiB: describe(rows.map(row => row.browserProcessMetrics.before.summedRSSMiB)),
        summedBrowserRSSAfterMiB: describe(rows.map(row => row.browserProcessMetrics.after.summedRSSMiB)),
      } : {}) };
    }),
    requests, errors, stages, temporaryProfileRemoved: cleanupErrors.length === 0, error: fatal ? String(fatal.stack || fatal) : null,
  }, null, 2));
}
if (fatal) throw fatal;
console.log(`${checks.length} Vietnam fixture groups passed; ${samples.length} bounded DOM samples; report: ${output}`);
