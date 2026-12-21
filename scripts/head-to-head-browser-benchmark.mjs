import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const args = process.argv.slice(2);
function option(name, fallback) {
  const index = args.indexOf(name);
  if (index < 0) return fallback;
  assert(args[index + 1] && !args[index + 1].startsWith('--'), `${name} requires a value`);
  return args[index + 1];
}
const trials = Number(option('--trials', '3'));
assert(Number.isInteger(trials) && trials >= 3 && trials <= 7, 'Use 3–7 independent trials');
const settleMs = Number(option('--settle-ms', '15000'));
assert(Number.isInteger(settleMs) && settleMs >= 3000 && settleMs <= 60000, 'Use a bounded 3–60 s settle window');
const output = resolve(option('--output', join(root, 'test-results/adguard-head-to-head.json')));
const officialPath = option('--adguard');
const source = {
  url: 'https://github.com/AdguardTeam/AdguardBrowserExtension/releases/download/v5.5.3.3/chrome-mv3.zip',
  expectedSha256: '628b5da9749cf6b4730cf8ffe28b6afdb2b3e029c1acd918c73d7c4b2e90986e',
  suppliedArchivePath: option('--archive', null),
  verifiedArchiveSha256: null,
};
if (!officialPath) {
  await mkdir(join(root, 'test-results'), { recursive: true });
  await writeFile(output, JSON.stringify({ completed: false, measured: false, reason: 'Official unpacked Chrome MV3 artifact required: supply --adguard /absolute/path with manifest.json. No measurements were fabricated.', source }, null, 2));
  throw new Error('Supply --adguard /absolute/path/to/official/unpacked/chrome-mv3');
}
if (source.suppliedArchivePath) {
  source.verifiedArchiveSha256 = createHash('sha256').update(await readFile(resolve(source.suppliedArchivePath))).digest('hex');
  assert.equal(source.verifiedArchiveSha256, source.expectedSha256, 'Official archive checksum mismatch');
}
const variants = [{ name: 'no-extension' }, { name: 'safora', path: resolve(option('--safora', join(root, 'dist'))) }, { name: 'adguard', path: resolve(officialPath) }];
const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
const executable = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
const runFile = promisify(execFile);
if (source.suppliedArchivePath) {
  const { stdout } = await runFile('python3', ['-c', `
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
`, resolve(source.suppliedArchivePath), resolve(officialPath)]);
  Object.assign(source, JSON.parse(stdout));
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
async function provenance(path) {
  const manifest = JSON.parse(await readFile(join(path, 'manifest.json'), 'utf8'));
  const files = [];
  async function visit(directory, prefix = '') {
    for (const entry of (await readdir(directory, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (['_metadata', '.DS_Store', '__MACOSX'].includes(entry.name)) continue;
      const relative = prefix + entry.name;
      if (entry.isDirectory()) await visit(join(directory, entry.name), relative + '/');
      else if (entry.isFile()) { const bytes = await readFile(join(directory, entry.name)); files.push({ file: relative, bytes: bytes.length, sha256: hash(bytes) }); }
      else throw new Error(`Nonregular package entry: ${relative}`);
    }
  }
  await visit(path);
  return { manifest, version: manifest.version, name: manifest.name, files: files.length, packageBytes: files.reduce((sum, file) => sum + file.bytes, 0), treeSha256: hash(JSON.stringify(files)), background: files.find(file => file.file === manifest.background?.service_worker), manifestDeclaredEnabledRulesets: (manifest.declarative_net_request?.rule_resources || []).filter(rule => rule.enabled).map(rule => rule.id) };
}
for (const variant of variants) if (variant.path) {
  variant.provenance = await provenance(variant.path);
  const base = variant.provenance.manifest.declarative_net_request.rule_resources.find(rule => rule.id === 'ruleset_2');
  assert(base, 'Expected packaged Base ruleset');
  const rules = JSON.parse(await readFile(join(variant.path, base.path), 'utf8'));
  assert(rules.some(rule => rule.action.type === 'block' && rule.condition.urlFilter === '||adskeeper.com^' && Object.keys(rule.condition).length === 1), `${variant.name} must package the same unconditional Base test host`);
}
const fixture = `<!doctype html><meta charset="utf-8"><title>Local comparison fixture</title><style>body{font:16px system-ui;margin:0}main{max-width:960px;margin:auto}.row{padding:4px;border-bottom:1px solid #ddd;contain:layout style}.ad-banner-300{height:25px;background:#fdd}</style><main id="rows"></main><script>
const rows=document.querySelector('#rows');
for(let i=0;i<1000;i++){const node=document.createElement('article');node.className='row';node.textContent='Ordinary article '+i;rows.append(node)}
const longTasks=[];try{new PerformanceObserver(list=>{for(const item of list.getEntries())longTasks.push({start:item.startTime,duration:item.duration})}).observe({type:'longtask',buffered:true})}catch{}
window.runFixture=async(kind,token,origin)=>{
  const start=performance.now();let last=start;const intervals=[];const tasks=[];let executed=0;
  if(kind==='ad-heavy')for(let i=0;i<40;i++){const slot=document.createElement('div');slot.className='ad-banner-300';slot.textContent='Synthetic ad slot '+i;rows.prepend(slot);tasks.push(new Promise(resolve=>{const script=document.createElement('script');script.src=origin+'/advert.js?token='+token+'&i='+i;script.onload=()=>{executed++;resolve()};script.onerror=resolve;document.head.append(script)}))}
  for(let frame=0;frame<120;frame++){
    await new Promise(requestAnimationFrame);const now=performance.now();intervals.push(now-last);last=now;
    if(kind==='churn'){const fragment=document.createDocumentFragment();for(let i=0;i<40;i++){const node=document.createElement('article');node.className=i%10===0?'row ad-banner-300':'row';node.textContent='Dynamic article '+frame+'/'+i;fragment.append(node)}rows.append(fragment);while(rows.children.length>1200)rows.firstElementChild.remove()}
    else for(let i=0;i<5;i++){const node=rows.children[(frame*5+i)%rows.children.length];node.dataset.frame=String(frame);node.textContent='Updated article '+frame+'/'+i}
    if(frame%10===0)window.scrollTo(0,(frame%60)*35);
  }
  await Promise.all(tasks);await new Promise(resolve=>setTimeout(resolve,0));
  const sorted=[...intervals].sort((a,b)=>a-b);const active=longTasks.filter(item=>item.start>=start);
  return {elapsedMs:performance.now()-start,frames:intervals.length,frameIntervalMedianMs:sorted[60],frameIntervalP95Ms:sorted[114],framesOver50Ms:intervals.filter(value=>value>50).length,longTaskCount:active.length,longTaskTotalMs:active.reduce((sum,item)=>sum+item.duration,0),adScriptsExecuted:executed,adSlotsHidden:[...document.querySelectorAll('.ad-banner-300')].filter(node=>getComputedStyle(node).display==='none').length,ordinaryNodes:document.querySelectorAll('.row:not(.ad-banner-300)').length,ordinaryVisible:getComputedStyle(document.querySelector('.row:not(.ad-banner-300)')).display!=='none'&&getComputedStyle(rows).display!=='none'&&getComputedStyle(document.body).display!=='none',nodes:document.querySelectorAll('*').length};
};
</script>`;
const hits = new Map();
const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://fixture.invalid');
  response.setHeader('Cache-Control', 'no-store');
  if (url.pathname === '/advert.js') {
    const token = url.searchParams.get('token'); hits.set(token, (hits.get(token) || 0) + 1);
    response.setHeader('Content-Type', 'application/javascript');
    response.end('{const end=performance.now()+5;let n=0;while(performance.now()<end)n+=Math.sqrt(n+1);window.syntheticAdWork=n;}');
  } else { response.setHeader('Content-Type', 'text/html;charset=utf-8'); response.end(fixture); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const port = server.address().port;
const ordinaryOrigin = `http://news.example.test:${port}`;
const adOrigin = `http://adskeeper.com:${port}`;
const temporary = await mkdtemp(join(tmpdir(), 'safora-adguard-comparison-'));
const samples = []; const startup = []; let context; let fatal; let browserVersion;
async function processes(cdp) {
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const pids = processInfo.map(item => item.id).filter(id => Number.isInteger(id) && id > 0);
  let rss = new Map();
  if (pids.length) { const { stdout } = await runFile('/bin/ps', ['-p', pids.join(','), '-o', 'pid=,rss=']); rss = new Map(stdout.trim().split('\n').filter(Boolean).map(line => line.trim().split(/\s+/).map(Number))); }
  return { byPid: Object.fromEntries(processInfo.map(item => [item.id, { type: item.type, cpu: item.cpuTime }])), rssMiB: pids.reduce((sum, pid) => sum + (rss.get(pid) || 0), 0) / 1024, processCount: pids.length };
}
function tracker(first) {
  let previous = first.byPid; let cpu = 0; let exited = 0;
  return { observe(sample) { for (const [pid, item] of Object.entries(sample.byPid)) cpu += Math.max(0, item.cpu - (previous[pid]?.type === item.type ? previous[pid].cpu : 0)); exited += Object.keys(previous).filter(pid => !sample.byPid[pid]).length; previous = sample.byPid; }, result: () => ({ cpuSeconds: cpu, exitedProcesses: exited }) };
}
const metricObject = result => Object.fromEntries(result.metrics.map(item => [item.name, item.value]));
async function executeVariant(variant, trial) {
  const started = performance.now();
  context = await chromium.launchPersistentContext(join(temporary, `${trial}-${variant.name}`), {
    executablePath: executable, headless: true, ignoreDefaultArgs: ['--disable-extensions'], viewport: { width: 1280, height: 900 },
    args: ['--enable-unsafe-extension-debugging', '--no-proxy-server', '--host-resolver-rules=MAP *.example.test 127.0.0.1, MAP adskeeper.com 127.0.0.1, MAP * ~NOTFOUND, EXCLUDE localhost'],
  });
  context.setDefaultTimeout(90000);
  const browser = context.browser(); browserVersion = browser.version();
  const cdp = await browser.newBrowserCDPSession();
  let effective; let readiness;
  if (variant.path) {
    const { id } = await cdp.send('Extensions.loadUnpacked', { path: variant.path });
    const ui = await context.newPage();
    const popup = variant.provenance.manifest.action?.default_popup || variant.provenance.manifest.options_ui?.page;
    assert(popup, 'A packaged extension page is required for read-only DNR introspection');
    await ui.goto(`chrome-extension://${id}/${popup}`);
    if (variant.name === 'safora') {
      const reply = await ui.evaluate(() => chrome.runtime.sendMessage({ type: 'state', includeLogs: false }));
      assert.equal(reply?.ok, true, JSON.stringify(reply));
      assert.equal(reply.data.settings.logging, false); assert.equal(reply.data.settings.userRules, ''); assert.equal(reply.data.settings.allowlist.length, 0);
      readiness = 'Actual Safora state RPC returned after the background ready promise, including configureEngine';
    } else {
      // This is the real readiness RPC used by the shipped official popup;
      // manifest-default Base DNR being enabled is not proof that its engine started.
      await ui.waitForFunction(async () => {
        try { return await chrome.runtime.sendMessage({ handlerName: 'app', type: 'getIsAppInitialized' }) === true; }
        catch { return false; }
      }, null, { timeout: 90000, polling: 500 });
      readiness = 'Official shipped app/getIsAppInitialized RPC returned true (PopupServiceCommon reads AppContext IsInit)';
    }
    await ui.waitForFunction(async () => (await chrome.declarativeNetRequest.getEnabledRulesets()).length > 0, null, { timeout: 90000 });
    effective = await ui.evaluate(async () => ({ enabledRulesets: (await chrome.declarativeNetRequest.getEnabledRulesets()).sort(), dynamicRules: (await chrome.declarativeNetRequest.getDynamicRules()).length, sessionRules: (await chrome.declarativeNetRequest.getSessionRules()).length }));
    effective.enabledStaticArrayEntries = 0;
    effective.enabledStaticNetworkRules = 0;
    effective.rulesets = [];
    for (const id of effective.enabledRulesets) {
      const resource = variant.provenance.manifest.declarative_net_request.rule_resources.find(rule => rule.id === id);
      assert(resource, `Enabled ruleset ${id} missing manifest declaration`);
      const rules = JSON.parse(await readFile(join(variant.path, resource.path), 'utf8'));
      const networkRules = rules.filter(rule => !rule.metadata).length;
      effective.enabledStaticArrayEntries += rules.length;
      effective.enabledStaticNetworkRules += networkRules;
      effective.rulesets.push({ id, path: resource.path, arrayEntries: rules.length, networkRules });
    }
    await ui.close();
  }
  // Welcome or onboarding tabs contribute unrelated renderers; close every page equally before the test page is created.
  for (const page of context.pages()) await page.close();
  const page = await context.newPage(); await page.goto(ordinaryOrigin);
  await page.waitForTimeout(1000);
  const preflightToken = `${variant.name}-${trial}-preflight`; hits.set(preflightToken, 0);
  const preflight = await page.evaluate(({ origin, token }) => new Promise(resolve => {
    const node = document.createElement('script'); node.src = origin + '/advert.js?token=' + token; node.onload = () => resolve(true); node.onerror = () => resolve(false); document.head.append(node);
  }), { origin: adOrigin, token: preflightToken });
  const cold = { variant: variant.name, trial, freshProfileLaunchInstallAndPreflightMs: performance.now() - started, readiness: readiness || 'Browser page loaded; no extension', effective, preflight: { executed: preflight, requestsReachedServer: hits.get(preflightToken) } };
  startup.push(cold);
  assert.equal(preflight, !variant.path, `${variant.name}: packaged Base rule must block common host before sampling`);
  assert.equal(hits.get(preflightToken), variant.path ? 0 : 1);
  console.log('READY', variant.name, trial, JSON.stringify({ enabled: effective?.enabledRulesets, networkRules: effective?.enabledStaticNetworkRules }));
  const settleStarted = performance.now();
  await page.waitForTimeout(settleMs - 3000);
  const quietStarted = performance.now();
  const quietFirst = await processes(cdp); const quietCpu = tracker(quietFirst); let quietLast = quietFirst;
  while (performance.now() - quietStarted < 3000) {
    await page.waitForTimeout(Math.min(250, Math.max(1, 3000 - (performance.now() - quietStarted))));
    quietLast = await processes(cdp); quietCpu.observe(quietLast);
  }
  cold.settling = { requestedMs: settleMs, elapsedMs: performance.now() - settleStarted, tailObservedMs: performance.now() - quietStarted, ...quietCpu.result(), rssBeforeMiB: quietFirst.rssMiB, rssAfterMiB: quietLast.rssMiB };
  console.log('SETTLED', variant.name, trial, JSON.stringify(cold.settling));
  const pageCdp = await context.newCDPSession(page); await pageCdp.send('Performance.enable');
  const kinds = trial % 2 ? ['ordinary', 'churn', 'ad-heavy'] : ['ad-heavy', 'churn', 'ordinary'];
  for (const kind of kinds) {
    const token = `${variant.name}-${trial}-${kind}`; hits.set(token, 0);
    const navigate = performance.now(); await page.goto(`${ordinaryOrigin}/?kind=${kind}&trial=${trial}`); const navigationMs = performance.now() - navigate;
    await page.waitForTimeout(500);
    const before = metricObject(await pageCdp.send('Performance.getMetrics'));
    const first = await processes(cdp); const cpu = tracker(first); let peakRss = first.rssMiB; let running = true; let samplingError;
    const sampler = (async () => { while (running) { await new Promise(resolve => setTimeout(resolve, 250)); if (!running) break; try { const current = await processes(cdp); cpu.observe(current); peakRss = Math.max(peakRss, current.rssMiB); } catch (error) { samplingError = String(error); } } })();
    let workload;
    try { workload = await page.evaluate(({ kind, token, origin }) => window.runFixture(kind, token, origin), { kind, token, origin: adOrigin }); }
    finally { running = false; await sampler; }
    const last = await processes(cdp); cpu.observe(last); peakRss = Math.max(peakRss, last.rssMiB);
    const after = metricObject(await pageCdp.send('Performance.getMetrics'));
    assert(!samplingError, samplingError); assert(workload.ordinaryNodes >= 900); assert.equal(workload.ordinaryVisible, true);
    assert.equal(workload.frames, 120);
    if (kind === 'ad-heavy') { assert.equal(hits.get(token), variant.path ? 0 : 40); assert.equal(workload.adScriptsExecuted, variant.path ? 0 : 40); }
    const sample = { variant: variant.name, trial, kind, navigationMs, workload, ...cpu.result(), peakSummedProcessRSSMiB: peakRss, pageJSHeapUsedMiB: after.JSHeapUsedSize / 1048576, pageMetricDelta: Object.fromEntries(['TaskDuration', 'ScriptDuration', 'LayoutDuration', 'RecalcStyleDuration', 'LayoutCount', 'RecalcStyleCount'].map(key => [key, (after[key] || 0) - (before[key] || 0)])), requestsReachedServer: hits.get(token), processCount: last.processCount };
    samples.push(sample);
    console.log('SAMPLE', variant.name, trial, kind, JSON.stringify({ cpu: sample.cpuSeconds, rss: peakRss, p95: workload.frameIntervalP95Ms }));
  }
  await pageCdp.detach(); await cdp.detach(); await context.close(); context = undefined;
}
function summary() {
  const median = values => { const sorted = values.sort((a, b) => a - b); const n = sorted.length; return n % 2 ? sorted[(n - 1) / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2; };
  const describe = values => ({ median: median([...values]), min: Math.min(...values), max: Math.max(...values) });
  return variants.map(variant => ({ variant: variant.name, scenarios: Object.fromEntries(['ordinary', 'churn', 'ad-heavy'].map(kind => {
    const rows = samples.filter(sample => sample.variant === variant.name && sample.kind === kind);
    return [kind, { trials: rows.length, ...(rows.length ? { cpuSeconds: describe(rows.map(row => row.cpuSeconds)), peakSummedProcessRSSMiB: describe(rows.map(row => row.peakSummedProcessRSSMiB)), pageTaskSeconds: describe(rows.map(row => row.pageMetricDelta.TaskDuration)), frameP95Ms: describe(rows.map(row => row.workload.frameIntervalP95Ms)), totalLongTasks: rows.reduce((sum, row) => sum + row.workload.longTaskCount, 0) } : {}) }];
  })) }));
}
try {
  for (let trial = 1; trial <= trials; trial++) {
    const offset = (trial - 1) % variants.length;
    for (const variant of [...variants.slice(offset), ...variants.slice(0, offset)]) await executeVariant(variant, trial);
  }
  for (const variant of variants) if (variant.path) assert.equal((await provenance(variant.path)).treeSha256, variant.provenance.treeSha256, `${variant.name}: package changed while measuring`);
} catch (error) { fatal = String(error.stack || error); }
finally {
  if (context) await context.close().catch(() => undefined);
  await new Promise(resolve => server.close(resolve)); await rm(temporary, { recursive: true, force: true });
  await mkdir(join(root, 'test-results'), { recursive: true });
  const report = {
    createdAt: new Date().toISOString(), completed: !fatal, measured: samples.length > 0, browserVersion, executable, platform: process.platform, architecture: process.arch, source,
    method: {
      trials, sampleCountExpected: trials * 9, profiles: 'Fresh isolated persistent profile for every variant/trial; three variants rotated in order over trials; scenario order reversed on alternate trials.',
      configuration: `Unpacked fresh-install defaults, no custom rules or allowlist changes, actual background initialization RPC awaited for both products (not merely static DNR enabled); UI/onboarding pages closed, then equal 1 s before preflight and ${settleMs} ms additional settling after preflight for every variant including control. Final 3 s settling CPU/RSS sampled separately; 500 ms before each workload. Effective enabled static IDs/network rules versus raw JSON array entries and dynamic/session rule counts recorded per trial. This is a product-default comparison, not identical filter configuration or signed Web Store install. Official version may use different engine/filter snapshots. Manifest permissions including debug feedback are recorded. External DNS disabled for both extensions: measures packaged protection, not updating or real website traffic. Offline DNS may affect first-install subscription/bootstrap or regional selection; these are observed effective defaults in this fixture, not a complete normal online onboarding configuration.`,
      fixture: 'Local HTTP 1000-article page; 120 animation frames; ordinary updates five nodes/frame; churn adds 40 nodes/frame with four cosmetic candidate nodes and keeps <=1200 rows. Ad-heavy adds 40 cosmetic slots and 40 requests to packaged Base blocked adskeeper.com; control scripts each consume 5 ms synthetic CPU. Same source/network fixture in all variants, ordinary content invariants and blocked request server hits asserted.',
      cpu: 'CDP SystemInfo process CPU deltas, per PID and type, observed every 250 ms plus endpoints. New processes contribute reported lifetime CPU; final CPU after an exited process last observation is unmeasured. CDP can omit some OS subprocesses. Not entire-device CPU or extension-only CPU.',
      memory: 'macOS ps RSS summed over CDP-exposed process PIDs, sampled every 250 ms; peak is an estimate. Shared pages may be counted repeatedly; this is neither unique physical RAM nor extension-only RAM.',
      page: 'CDP Performance main page target metric deltas plus frame intervals and long tasks starting during workload. Extension and iframe process costs are not included in page-only metrics.',
      cold: 'Fresh-profile launch/install/preflight reported separately, not included in warm workload CPU or sampled memory. Peak install memory not measured.',
      limitations: 'Headless Playwright may attach to service workers and inhibit natural suspension. Three trials provide ranges, not statistical significance. Synthetic HTTP fixtures do not establish public YouTube coverage, HTTPS compatibility, all websites, low-end hardware, Brave/Edge performance or global speed superiority. No user profile or real browsing data accessed.',
    },
    variants: variants.map(({ name, provenance }) => ({ name, provenance })), startup, summary: summary(), samples, cleanup: { temporaryProfilesRemoved: true, serverClosed: true }, ...(fatal ? { fatal } : {}),
  };
  await writeFile(output, JSON.stringify(report, null, 2)); console.log('REPORT', output);
}
if (fatal) throw new Error(fatal);
