import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const redProbe = process.argv.includes('--red');
const output = join(root, `test-results/youtube-response-${redProbe ? 'red-' : ''}browser-report.json`);
const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => []))
  .filter(name => /^chromium-\d+$/.test(name))
  .sort((left, right) => Number(right.split('-')[1]) - Number(left.split('-')[1]));
const executable = process.env.CHROMIUM_PATH || (revisions[0]
  ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')
  : chromium.executablePath());
const profile = await mkdtemp(join(tmpdir(), 'rea-youtube-response-'));
const fields = ['adPlacements', 'adSlots', 'playerAds'];
const player = {
  responseContext: { visitorData: 'early-fixture-visitor' },
  adPlacements: [{ marker: 'fixture-preroll' }],
  adSlots: [{ marker: 'fixture-midroll' }],
  playerAds: [{ marker: 'fixture-player-ad' }],
  streamingData: { adaptiveFormats: [{ itag: 140, url: 'https://media.example.test/content?signature=preserve' }], serverAbrStreamingUrl: 'https://media.example.test/sabr' },
  playabilityStatus: { status: 'OK' },
  videoDetails: { videoId: 'early-fixture-video', title: 'Ordinary content', isLive: false },
  playerConfig: { ssapConfig: { ssapPrerollEnabled: true }, playbackStartConfig: { startSeconds: 37 } },
  captions: { playerCaptionsTracklistRenderer: { captionTracks: [{ languageCode: 'vi' }] } },
};
const cleanPlayer = Object.fromEntries(Object.entries(player).filter(([key]) => !fields.includes(key)));
const entry = (id, flag) => ({ id, command: { reelWatchEndpoint: { videoId: id, adClientParams: { ...(flag !== undefined ? { isAd: flag } : {}), token: `preserve-${id}` } } } });
const entries = [entry('ad-true', true), entry('ad-one', 1), entry('normal-false', false), entry('normal-zero', 0), entry('normal-missing'), { id: 'flat-isAd', isAd: true }, { id: 'continuation', continuationCommand: { token: 'preserve-next' } }];
const cleanEntries = entries.filter(value => !['ad-true', 'ad-one'].includes(value.id));
const batch = [{ playerResponse: player, endpoint: { videoId: 'first' } }, { playerResponse: player, endpoint: { videoId: 'second' } }, { unrelated: player }];
const bodies = {
  root: player,
  wrapped: { playerResponse: player, command: { clickTrackingParams: 'preserve-command' } },
  batch,
  'shorts-root': { entries, continuation: { token: 'preserve-continuation' } },
  'shorts-wrapped': { reelWatchSequenceResponse: { entries, continuation: { token: 'preserve-continuation' } }, metadata: { title: 'preserve-envelope' } },
  hybrid: { ...player, entries },
  large: { ...player, padding: 'x'.repeat(3 * 1024 * 1024) },
};
const malformed = '{"adPlacements":[{"marker":"broken"}],';
const binary = Buffer.from([0, 255, 127, 42, 13, 10]);

function fixtureHTML(jobs) {
  return `<!doctype html><html><head><script>
window.responseCapture={dispatchNativeReady:window.google_ad_status===1,results:[]};
const jobs=${JSON.stringify(jobs)};
const consume=async(job)=>{
  if(job.mode==='xhr-reused-text')return new Promise((resolve,reject)=>{
    const request=new XMLHttpRequest();const reads=[];
    request.onload=()=>{
      reads.push({value:request.response,raw:request.responseText,status:request.status,header:request.getResponseHeader('x-fixture-preserve')});
      if(reads.length===1){request.open('GET','/youtubei/v1/reel/reel_watch_sequence?fixture=hybrid');request.responseType='text';request.send()}
      else resolve({id:job.id,value:reads,nativeReady:window.google_ad_status===1,status:request.status,header:request.getResponseHeader('x-fixture-preserve')});
    };
    request.onerror=()=>reject(new Error('Reused fixture XHR failed'));request.open('GET',job.path);request.responseType='text';request.send();
  });
  if(job.mode.startsWith('xhr'))return new Promise((resolve,reject)=>{
    const request=new XMLHttpRequest();request.open('GET',job.path);
    request.responseType=job.mode==='xhr-json'?'json':'text';
    request.onload=()=>resolve({id:job.id,value:request.response,raw:job.mode==='xhr-text'?request.responseText:null,nativeReady:window.google_ad_status===1,status:request.status,header:request.getResponseHeader('x-fixture-preserve')});
    request.onerror=()=>reject(new Error('Fixture XHR failed: '+job.id));request.send();
  });
  const response=await fetch(job.path);
  const metadata={status:response.status,header:response.headers.get('x-fixture-preserve'),url:response.url};
  const value=job.mode==='text'?await response.text():job.mode==='bytes'?Array.from(new Uint8Array(await response.arrayBuffer())):await response.json();
  return {id:job.id,value,...metadata,nativeReady:window.google_ad_status===1};
};
Promise.all(jobs.map(consume)).then(results=>{window.responseCapture.results=results;window.responseCapture.complete=true}).catch(error=>{window.responseCapture.error=String(error)});
</script><title>Early YouTube response fixture</title></head><body>Ordinary video fixture</body></html>`;
}

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://fixture.invalid');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('X-Fixture-Preserve', 'preserved');
  if (url.pathname === '/watch') {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(fixtureHTML(JSON.parse(url.searchParams.get('jobs') || '[]')));
    return;
  }
  const kind = url.searchParams.get('fixture') || 'root';
  if (kind === 'binary') {
    response.setHeader('Content-Type', 'application/octet-stream');
    response.end(binary);
  } else {
    response.setHeader('Content-Type', 'application/json');
    response.end(kind === 'malformed' ? malformed : JSON.stringify(bodies[kind] || player));
  }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const port = server.address().port;
const base = `http://www.youtube.com:${port}`;
const results = [];
const failures = [];
const observations = [];
const browserErrors = [];
let context;
let ui;
let extensionId;
let version;
let browserVersion;
let installedLocation;
let fatal;

async function launch(install = false) {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: executable,
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging', '--host-resolver-rules=MAP www.youtube.com 127.0.0.1, MAP *.example.test 127.0.0.1, MAP raw.githubusercontent.com ~NOTFOUND', '--no-proxy-server'],
  });
  context.setDefaultTimeout(30000);
  browserVersion = context.browser().version();
  context.on('console', message => {
    if (message.type() === 'error') browserErrors.push(message.text().slice(0, 600));
  });
  if (install) {
    const cdp = await context.browser().newBrowserCDPSession();
    extensionId = (await cdp.send('Extensions.loadUnpacked', { path: resolve(root, 'dist') })).id;
    await cdp.detach();
  }
}

async function connectUI() {
  if (!context.serviceWorkers().length) await context.waitForEvent('serviceworker');
  ui = await context.newPage();
  await ui.goto(`chrome-extension://${extensionId}/options.html`);
  version = await ui.evaluate(() => chrome.runtime.getManifest().version);
  return send({ type: 'state' });
}

async function send(message) {
  const reply = await ui.evaluate(message => Promise.race([
    chrome.runtime.sendMessage(message),
    new Promise((_, reject) => setTimeout(() => reject(new Error(`RPC timed out: ${message.type}`)), 90000)),
  ]), message);
  assert.equal(reply?.ok, true, JSON.stringify(reply));
  return reply.data;
}

async function capture(jobs, page = undefined, hostname = 'www.youtube.com') {
  const ownPage = !page;
  page ||= await context.newPage();
  try {
    await page.goto(`http://${hostname}:${port}/watch?jobs=${encodeURIComponent(JSON.stringify(jobs))}`, { waitUntil: 'load' });
    await page.waitForFunction(() => window.responseCapture?.complete || window.responseCapture?.error);
    const captured = await page.evaluate(() => window.responseCapture);
    assert.equal(captured.error, undefined, captured.error);
    observations.push({ jobs, dispatchNativeReady: captured.dispatchNativeReady, results: captured.results.map(result => ({ id: result.id, nativeReady: result.nativeReady })) });
    return captured;
  } finally {
    if (ownPage) await page.close();
  }
}

function resultValue(result) {
  assert.equal(result.status, 200);
  assert.equal(result.header, 'preserved');
  return typeof result.value === 'string' ? JSON.parse(result.value) : result.value;
}

async function check(name, operation) {
  try {
    await operation();
    results.push({ name });
    console.log('CHECK', name);
  } catch (error) {
    failures.push({ name, error: String(error.stack || error) });
    console.error('FAIL', name, error.message);
    if (redProbe) throw error;
  }
}

const job = (id, mode, path) => ({ id, mode, path });
const playerPath = (fixture = 'root') => `/youtubei/v1/player?fixture=${fixture}`;

try {
  await launch(true);
  const initial = await connectUI();
  assert(initial.engine.packagedNetworkRules > 200000);
  await send({ type: 'settings', patch: { enabled: true, groups: { ads: true }, allowlist: [], userRules: '' } });

  await check('Fetch.json and JSON-XHR dispatched by the first parser script remove all three root ad fields without awaiting native readiness', async () => {
    const captured = await capture([job('fetch', 'json', playerPath()), job('xhr', 'xhr-json', playerPath())]);
    assert.equal(typeof captured.dispatchNativeReady, 'boolean', 'Fixture must record native readiness without awaiting it');
    for (const result of captured.results) {
      assert.deepEqual(resultValue(result), cleanPlayer);
      if (result.url) assert.equal(result.url, `${base}${playerPath()}`);
    }
  });

  await check('Queryless player endpoints and wrapped player responses preserve non-ad metadata', async () => {
    const captured = await capture([job('queryless', 'json', '/youtubei/v1/player'), job('wrapped', 'json', playerPath('wrapped'))]);
    assert.deepEqual(resultValue(captured.results[0]), cleanPlayer);
    assert.deepEqual(resultValue(captured.results[1]), { playerResponse: cleanPlayer, command: bodies.wrapped.command });
  });

  await check('Batch player envelopes prune each playerResponse and retain unrelated entries', async () => {
    const captured = await capture([job('batch', 'json', playerPath('batch')), job('batch-xhr', 'xhr-json', playerPath('batch'))]);
    for (const result of captured.results) assert.deepEqual(resultValue(result), [
      { ...batch[0], playerResponse: cleanPlayer }, { ...batch[1], playerResponse: cleanPlayer }, batch[2],
    ]);
  });

  await check('Fetch.text and text-XHR prune valid targeted JSON without changing response metadata', async () => {
    const captured = await capture([job('fetch-text', 'text', playerPath('wrapped')), job('xhr-text', 'xhr-text', playerPath()), job('reused-xhr', 'xhr-reused-text', playerPath('hybrid'))]);
    assert.deepEqual(resultValue(captured.results[0]), { playerResponse: cleanPlayer, command: bodies.wrapped.command });
    assert.deepEqual(resultValue(captured.results[1]), cleanPlayer);
    assert.equal(captured.results[1].raw, captured.results[1].value);
    const reused = resultValue(captured.results[2]);
    assert.deepEqual(resultValue(reused[0]), { ...cleanPlayer, entries });
    assert.deepEqual(resultValue(reused[1]), { ...cleanPlayer, entries: cleanEntries });
    for (const read of reused) assert.equal(read.raw, read.value);
  });

  await check('Shorts root and wrapped sequences remove only confirmed nested true/1 ad entries', async () => {
    // Exercise the combined engine: a presence-only native scriptlet also removed false/0 entries.
    const captured = await capture([
      job('shorts-root', 'json', '/youtubei/v1/reel/reel_watch_sequence?fixture=shorts-root'),
      job('shorts-wrapped', 'json', '/youtubei/v1/reel/reel_watch_sequence?fixture=shorts-wrapped'),
      job('shorts-xhr', 'xhr-json', '/youtubei/v1/reel/reel_watch_sequence?fixture=shorts-root'),
    ]);
    const cleanRoot = { ...bodies['shorts-root'], entries: cleanEntries };
    assert.deepEqual(resultValue(captured.results[0]), cleanRoot);
    assert.deepEqual(resultValue(captured.results[1]), { ...bodies['shorts-wrapped'], reelWatchSequenceResponse: { ...bodies['shorts-wrapped'].reelWatchSequenceResponse, entries: cleanEntries } });
    assert.deepEqual(resultValue(captured.results[2]), cleanRoot);
  });

  await check('Unrelated APIs, DRM-license paths and media responses remain byte/data equivalent', async () => {
    const paths = ['/youtubei/v1/search?fixture=root', '/youtubei/v1/player/get_drm_license?fixture=root', '/videoplayback?fixture=root'];
    const captured = await capture([
      ...paths.map((path, index) => job(`untouched-${index}`, 'json', path)),
      job('binary', 'bytes', '/videoplayback?fixture=binary'),
    ]);
    for (const result of captured.results.slice(0, 3)) assert.deepEqual(resultValue(result), player);
    assert.deepEqual(captured.results[3].value, Array.from(binary));
  });

  await check('Malformed and oversized targeted JSON text is returned exactly as received', async () => {
    const captured = await capture([job('malformed', 'text', playerPath('malformed')), job('large', 'text', playerPath('large')), job('large-xhr', 'xhr-text', playerPath('large'))]);
    assert.equal(captured.results[0].value, malformed);
    for (const result of captured.results.slice(1)) assert.equal(result.value, JSON.stringify(bodies.large));
  });

  await check('SPA navigation and repeated response consumption preserve filtering and ordinary playback data', async () => {
    const page = await context.newPage();
    try {
      await capture([job('first', 'json', playerPath())], page);
      const repeated = await page.evaluate(async () => {
        history.pushState({}, '', '/watch?v=next-fixture');
        const output = [];
        for (let index = 0; index < 3; index++) output.push(await fetch('/youtubei/v1/player').then(response => response.json()));
        return output;
      });
      assert.deepEqual(repeated, [cleanPlayer, cleanPlayer, cleanPlayer]);
    } finally { await page.close(); }
  });

  await check('An unrelated top-level hostname receives no YouTube response intervention', async () => {
    const captured = await capture([job('unrelated', 'json', playerPath())], undefined, 'notyoutube.com.example.test');
    assert.deepEqual(resultValue(captured.results[0]), player);
  });

  await check('Disabling the ad group restores early raw JSON and enabling restores protection', async () => {
    await send({ type: 'settings', patch: { groups: { ads: false } } });
    assert.deepEqual(resultValue((await capture([job('disabled', 'json', playerPath())])).results[0]), player);
    await send({ type: 'settings', patch: { groups: { ads: true } } });
    assert.deepEqual(resultValue((await capture([job('enabled', 'json', playerPath())])).results[0]), cleanPlayer);
  });

  await check('Parent-domain allowlisting restores early raw JSON and removal restores protection', async () => {
    await send({ type: 'settings', patch: { allowlist: ['youtube.com'] } });
    assert.deepEqual(resultValue((await capture([job('allowed', 'json', playerPath())])).results[0]), player);
    await send({ type: 'settings', patch: { allowlist: [] } });
    assert.deepEqual(resultValue((await capture([job('protected', 'json', playerPath())])).results[0]), cleanPlayer);
  });

  await check('Global protection off/on removes and restores early response protection', async () => {
    await send({ type: 'settings', patch: { enabled: false } });
    assert.deepEqual(resultValue((await capture([job('off', 'json', playerPath())])).results[0]), player);
    await send({ type: 'settings', patch: { enabled: true } });
    assert.deepEqual(resultValue((await capture([job('on', 'json', playerPath())])).results[0]), cleanPlayer);
  });

  await check('The first YouTube response after browser restart is protected before opening extension UI', async () => {
    await context.close();
    for (const filename of ['Secure Preferences', 'Preferences']) {
      const preferences = await readFile(join(profile, 'Default', filename), 'utf8').then(JSON.parse).catch(() => undefined);
      const entry = preferences?.extensions?.settings?.[extensionId];
      if (entry) installedLocation = entry.location;
    }
    assert.equal(installedLocation, 4, 'Restart must retain a normal UNPACKED installation');
    await launch();
    const captured = await capture([job('cold', 'json', playerPath()), job('cold-xhr', 'xhr-json', playerPath())], context.pages()[0]);
    for (const result of captured.results) assert.deepEqual(resultValue(result), cleanPlayer);
  });
} catch (error) {
  fatal = error;
  console.error(error);
} finally {
  await mkdir(join(root, 'test-results'), { recursive: true });
  await writeFile(output, JSON.stringify({
    version, browser: browserVersion,
    scope: 'Synthetic first-parser HTTP fixtures mapped to YouTube hostnames; no actual public YouTube ads or live-ad blocking rate is established.',
    installation: { method: 'CDP Extensions.loadUnpacked once; persistent profile restarted without extension reload', location: installedLocation },
    passed: results.length, failed: failures.length, results, failures, observations,
    failure: fatal ? String(fatal.stack || fatal) : failures.length ? `${failures.length} scenarios failed` : null,
    browserErrors: browserErrors.slice(-30),
  }, null, 2));
  await context?.close();
  await new Promise(ready => server.close(ready));
  await rm(profile, { recursive: true, force: true });
}
if (fatal) throw fatal;
assert.equal(failures.length, 0, `${failures.length} YouTube response browser scenarios failed; see ${output}`);
console.log(`${results.length} early YouTube response browser scenarios passed.`);
