import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
function option(name, fallback) {
  const at = args.indexOf(name);
  if (at < 0) return fallback;
  assert(args[at + 1] && !args[at + 1].startsWith('--'), `${name} requires a value`);
  return args[at + 1];
}
const extension = resolve(option('--extension', 'dist'));
const output = resolve(option('--output', 'test-results/live-baodautu-spot-check.json'));
const targetUrl = 'https://baodautu.vn/';
const manifest = JSON.parse(await readFile(join(extension, 'manifest.json'), 'utf8'));
const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/u.test(name))
  .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
const executablePath = process.env.CHROMIUM_PATH || (revisions[0]
  ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing')
  : chromium.executablePath());
const profile = await mkdtemp(join(tmpdir(), 'safora-live-spot-check-'));
let context, result;
try {
  context = await chromium.launchPersistentContext(profile, {
    executablePath,
    headless: true,
    ignoreDefaultArgs: ['--disable-extensions'],
    args: ['--enable-unsafe-extension-debugging'],
    viewport: { width: 1440, height: 900 },
  });
  context.setDefaultTimeout(30000);
  const browser = context.browser();
  const cdp = await browser.newBrowserCDPSession();
  const { id } = await cdp.send('Extensions.loadUnpacked', { path: extension });
  await cdp.detach();
  const options = await context.newPage();
  await options.goto(`chrome-extension://${id}/options.html`);
  const state = await options.evaluate(() => chrome.runtime.sendMessage({ type: 'state', includeLogs: false }));
  assert.equal(state?.ok, true, 'Safora did not initialize');
  assert.equal(state.data.settings.enabled, true);
  assert.equal(state.data.settings.groups.ads, true);
  assert.deepEqual(state.data.engine.warnings, []);
  await options.close();

  const page = await context.newPage();
  const response = await page.goto(targetUrl, { waitUntil: 'domcontentloaded', timeout: 45000 });
  await page.locator('#ads_share_right1').waitFor({ state: 'attached', timeout: 20000 }).catch(() => {});
  await page.waitForTimeout(3000);
  const pageState = await page.evaluate(() => {
    const ad = document.querySelector('#ads_share_right1');
    const article = document.querySelector('article, .news-list, .list-news');
    const nearby = ['#ads_share_right10', '#ads_share_vip'].map(selector => ({ selector,
      found: !!document.querySelector(selector), visible: visible(document.querySelector(selector)) }));
    function visible(element) {
      if (!element) return false;
      for (let node = element; node instanceof Element; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
      }
      const box = element.getBoundingClientRect();
      return box.width > 0 && box.height > 0;
    }
    return {
      title: document.title,
      targetFound: !!ad,
      targetVisible: visible(ad),
      targetDisplay: ad ? getComputedStyle(ad).display : null,
      targetSize: ad ? { width: ad.getBoundingClientRect().width, height: ad.getBoundingClientRect().height } : null,
      adLinks: ad ? [...ad.querySelectorAll('a[href*="/views_ads/"]')].map(link => new URL(link.href).pathname).slice(0, 8) : [],
      adImages: ad ? [...ad.querySelectorAll('img')].map(image => ({
        width: image.width, height: image.height, complete: image.complete,
        naturalWidth: image.naturalWidth, naturalHeight: image.naturalHeight,
      })).slice(0, 8) : [],
      articleFound: !!article,
      articleVisible: visible(article),
      nearby,
    };
  });
  result = {
    checkedAt: new Date().toISOString(),
    extensionVersion: manifest.version,
    browserVersion: browser.version(),
    requestedUrl: targetUrl,
    finalUrl: page.url(),
    httpStatus: response?.status() ?? null,
    settings: { enabled: state.data.settings.enabled, groups: state.data.settings.groups },
    ...pageState,
    note: 'Live public-site spot check. Ads may rotate or be personalized; this is one observation, not a coverage rate.',
  };
  await writeFile(output, JSON.stringify(result, null, 2) + '\n');
  console.log(JSON.stringify(result, null, 2));
} finally {
  await context?.close();
  await rm(profile, { recursive: true, force: true });
}
