import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = join(root, 'test-results/youtube-browser-report.json');
const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => []))
  .filter(name => /^chromium-\d+$/.test(name))
  .sort((left, right) => Number(right.split('-')[1]) - Number(left.split('-')[1]));
const executable = process.env.CHROMIUM_PATH || (revisions[0]
  ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')
  : chromium.executablePath());
const profile = await mkdtemp(join(tmpdir(), 'rea-youtube-browser-'));
const adFields = ['adPlacements', 'adSlots', 'playerAds'];
const payload = {
  responseContext: { visitorData: 'fixture-visitor' },
  adPlacements: [{ marker: 'fixture-preroll' }],
  adSlots: [{ marker: 'fixture-midroll' }],
  playerAds: [{ marker: 'fixture-player-ad' }],
  streamingData: { adaptiveFormats: [{ itag: 140, url: 'https://media.example.test/content' }] },
  playabilityStatus: { status: 'OK' },
  videoDetails: { videoId: 'fixture-video', title: 'Ordinary fixture video' },
};
const documentHTML = `<!doctype html><html><head><script>
window.ytInitialPlayerResponse = ${JSON.stringify(payload)};
window.parserCapture = {
  presentAds: ${JSON.stringify(adFields)}.filter(key => window.ytInitialPlayerResponse[key] !== undefined),
  streamUrl: window.ytInitialPlayerResponse.streamingData.adaptiveFormats[0].url,
  status: window.ytInitialPlayerResponse.playabilityStatus.status,
  title: window.ytInitialPlayerResponse.videoDetails.title,
  streamingData: window.ytInitialPlayerResponse.streamingData,
  playabilityStatus: window.ytInitialPlayerResponse.playabilityStatus,
  videoDetails: window.ytInitialPlayerResponse.videoDetails
  , startupGuardInstalled: Object.hasOwn(window, Symbol.for('rea.privacy.youtube.initial-response.v1'))
};
</script><title>YouTube first-parser fixture</title></head><body><h1>Ordinary fixture content</h1></body></html>`;
const server = createServer((request, response) => {
  response.setHeader('Cache-Control', 'no-store');
  if (request.url.startsWith('/youtubei/v1/player')) {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify(payload));
    return;
  }
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(documentHTML);
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const port = server.address().port;
const url = (hostname, suffix = '', path = '/watch') => `http://${hostname}:${port}${path}?v=fixture${suffix}`;
const results = [];
const errors = [];
let context;
let ui;
let worker;
let serial = 0;
let failure;
let browserVersion;
let extensionId;
let installedLocation;

function record(name, detail) {
  results.push({ name, ...detail });
  console.log('CHECK', name);
}

async function launch(install = false) {
  context = await chromium.launchPersistentContext(profile, {
    executablePath: executable,
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    viewport: { width: 1280, height: 900 },
    args: [
      '--enable-unsafe-extension-debugging',
      '--host-resolver-rules=MAP www.youtube.com 127.0.0.1, MAP youtube.com 127.0.0.1, MAP m.youtube.com 127.0.0.1, MAP music.youtube.com 127.0.0.1, MAP tv.youtube.com 127.0.0.1, MAP *.example.test 127.0.0.1, MAP raw.githubusercontent.com ~NOTFOUND',
      '--no-proxy-server',
    ],
  });
  context.setDefaultTimeout(90000);
  browserVersion = context.browser()?.version();
  context.on('console', message => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 700));
  });
  if (install) {
    // Command-line --load-extension would reload the extension and erase dynamic registrations on every launch.
    // Install once as a normal unpacked extension in this disposable profile, then restart without reinstalling it.
    const cdp = await context.browser().newBrowserCDPSession();
    const loaded = await cdp.send('Extensions.loadUnpacked', { path: resolve(root, 'dist') });
    extensionId = loaded.id;
    await cdp.detach();
  }
}

async function connectUI() {
  worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 30000 });
  ui = await context.newPage();
  await ui.goto(`chrome-extension://${new URL(worker.url()).host}/options.html`);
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

async function registrations() {
  return worker.evaluate(() => chrome.scripting.getRegisteredContentScripts().then(scripts =>
    scripts.filter(script => script.js?.some(file => file.includes('youtube')))));
}

async function capture(page, hostname, expectedAds, path = '/watch') {
  await page.goto(url(hostname, `&case=${++serial}`, path), { waitUntil: 'load' });
  const captured = await page.evaluate(() => window.parserCapture);
  assert(captured, `First parser script did not run on ${hostname}`);
  if (expectedAds !== undefined) assert.deepEqual(captured.presentAds, expectedAds, `First parser ad fields on ${hostname}`);
  assert.equal(captured.streamUrl, 'https://media.example.test/content');
  assert.equal(captured.status, 'OK');
  assert.equal(captured.title, 'Ordinary fixture video');
  assert.deepEqual(captured.streamingData, payload.streamingData);
  assert.deepEqual(captured.playabilityStatus, payload.playabilityStatus);
  assert.deepEqual(captured.videoDetails, payload.videoDetails);
  return captured;
}

try {
  await launch(true);
  const initial = await connectUI();
  assert(initial.engine.packagedNetworkRules > 200000);
  await send({ type: 'settings', patch: { enabled: true, groups: { ads: true }, allowlist: [], userRules: '' } });
  let registered = await registrations();
  assert(registered.length > 0, 'YouTube startup protection is not registered');
  for (const script of registered) {
    assert.equal(script.world, 'MAIN');
    assert.equal(script.runAt, 'document_start');
    assert.equal(script.allFrames ?? false, false);
    assert.equal(script.persistAcrossSessions ?? true, true);
  }
  record('Packaged YouTube MAIN-world document_start protection is registered persistently for top-level documents', { registrations: registered });

  const page = await context.newPage();
  for (const hostname of ['www.youtube.com', 'youtube.com', 'm.youtube.com']) {
    await capture(page, hostname, []);
  }
  record('The first parser script sees no ad fields on desktop, apex and mobile YouTube while content metadata survives');

  await capture(page, 'www.youtube.com', []);
  const reassigned = await page.evaluate(payload => {
    history.pushState({}, '', '/watch?v=second-fixture');
    window.ytInitialPlayerResponse = payload;
    return {
      presentAds: ['adPlacements', 'adSlots', 'playerAds'].filter(key => window.ytInitialPlayerResponse[key] !== undefined),
      streamUrl: window.ytInitialPlayerResponse.streamingData.adaptiveFormats[0].url,
    };
  }, payload);
  assert.deepEqual(reassigned.presentAds, []);
  assert.equal(reassigned.streamUrl, 'https://media.example.test/content');
  record('SPA navigation and a replacement initial player response remain protected');

  await page.waitForFunction(() => window.google_ad_status === 1);
  const native = await page.evaluate(async () => {
    const fetched = await fetch('/youtubei/v1/player?key=fixture-fetch').then(response => response.json());
    const xhr = await new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('GET', '/youtubei/v1/player?key=fixture-xhr');
      request.responseType = 'json';
      request.onload = () => resolve(request.response);
      request.onerror = () => reject(new Error('Fixture XHR failed'));
      request.send();
    });
    return [fetched, xhr].map(response => ({
      presentAds: ['adPlacements', 'adSlots', 'playerAds'].filter(key => response[key] !== undefined),
      streamUrl: response.streamingData.adaptiveFormats[0].url,
      status: response.playabilityStatus.status,
    }));
  });
  for (const response of native) {
    assert.deepEqual(response.presentAds, []);
    assert.equal(response.streamUrl, 'https://media.example.test/content');
    assert.equal(response.status, 'OK');
  }
  record('The actual AdGuard engine prunes matching YouTube fetch and JSON-XHR responses while preserving streaming data');

  await capture(page, 'notyoutube.com.example.test', adFields);
  record('An unrelated hostname retains its initial player response unchanged');

  for (const [host, path] of [['music.youtube.com', '/watch'], ['tv.youtube.com', '/watch'], ['www.youtube.com', '/tv']]) {
    const captured = await capture(page, host, undefined, path);
    assert.equal(captured.startupGuardInstalled, false, `Startup intervention unexpectedly applied on ${host}${path}`);
  }
  record('The narrow startup layer leaves YouTube Music and TV contexts to the native engine');

  await send({ type: 'settings', patch: { groups: { ads: false } } });
  assert.deepEqual(await registrations(), []);
  await capture(page, 'www.youtube.com', adFields);
  await send({ type: 'settings', patch: { groups: { ads: true } } });
  await capture(page, 'www.youtube.com', []);
  record('Disabling the ad-filter group unregisters early protection and enabling it restores first-parser filtering');

  await send({ type: 'settings', patch: { allowlist: ['youtube.com'] } });
  for (const hostname of ['www.youtube.com', 'm.youtube.com']) await capture(page, hostname, adFields);
  await send({ type: 'settings', patch: { allowlist: [] } });
  await capture(page, 'www.youtube.com', []);
  record('Parent-domain allowlisting bypasses desktop and mobile YouTube and removal restores protection');

  await send({ type: 'settings', patch: { allowlist: ['parent.example.test'] } });
  await capture(page, 'parent.example.test', adFields);
  await page.evaluate(source => {
    const frame = document.createElement('iframe');
    frame.src = source;
    document.body.append(frame);
  }, url('www.youtube.com', '&iframe=allowlisted-parent'));
  let child = page.frames().find(frame => frame.url().includes('iframe=allowlisted-parent'));
  if (!child) {
    child = await page.waitForEvent('framenavigated', { predicate: frame => frame.url().includes('iframe=allowlisted-parent') });
  }
  await child.waitForFunction(() => window.parserCapture !== undefined);
  assert.deepEqual(await child.evaluate(() => window.parserCapture.presentAds), adFields);
  await send({ type: 'settings', patch: { allowlist: [] } });
  record('A YouTube iframe under an allowlisted unrelated parent receives no top-level startup intervention');

  await send({ type: 'settings', patch: { enabled: false } });
  assert.deepEqual(await registrations(), []);
  await capture(page, 'www.youtube.com', adFields);
  await send({ type: 'settings', patch: { enabled: true } });
  await capture(page, 'www.youtube.com', []);
  record('The global protection switch unregisters and restores YouTube startup protection');

  registered = await registrations();
  assert(registered.length > 0);
  await context.close();
  for (const filename of ['Secure Preferences', 'Preferences']) {
    const preferences = await readFile(join(profile, 'Default', filename), 'utf8').then(JSON.parse).catch(() => undefined);
    const entry = preferences?.extensions?.settings?.[extensionId];
    if (entry) installedLocation = entry.location;
  }
  assert.equal(installedLocation, 4, 'Persistence test must use UNPACKED installation rather than COMMAND_LINE installation');
  await launch();
  const cold = context.pages()[0] || await context.newPage();
  await capture(cold, 'www.youtube.com', []);
  record('Persistent startup registration protects the first YouTube navigation after a full browser restart before opening the extension UI');
  await connectUI();
  assert((await registrations()).length > 0);
} catch (error) {
  failure = error;
  console.error(error);
} finally {
  await mkdir(join(root, 'test-results'), { recursive: true });
  await writeFile(output, JSON.stringify({
    browser: browserVersion,
    installation: { method: 'CDP Extensions.loadUnpacked once in a disposable profile; restart without reloading the extension', location: installedLocation },
    scope: 'Deterministic local fixtures mapped to real YouTube hostnames; this does not establish universal live YouTube ad blocking.',
    passed: results.length,
    results,
    failure: failure ? String(failure.stack || failure) : null,
    browserErrors: errors.slice(-30),
  }, null, 2));
  await context?.close();
  await new Promise(ready => server.close(ready));
  await rm(profile, { recursive: true, force: true });
}
if (failure) throw failure;
console.log(`${results.length} focused YouTube browser scenarios passed.`);
