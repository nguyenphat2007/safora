import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const cache = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(cache)).filter(name => /^chromium-\d+$/.test(name)).sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
const executablePath = process.env.CHROMIUM_PATH || join(cache, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
const profile = await mkdtemp(join(tmpdir(), 'safora-reload-ui-'));
let context, failure;
const results = [];
try {
  context = await chromium.launchPersistentContext(profile, { executablePath, headless: true, ignoreDefaultArgs: ['--disable-extensions'], args: ['--enable-unsafe-extension-debugging', '--host-resolver-rules=MAP raw.githubusercontent.com ~NOTFOUND'], viewport: { width: 390, height: 600 } });
  const cdp = await context.browser().newBrowserCDPSession();
  const { id } = await cdp.send('Extensions.loadUnpacked', { path: join(root, 'dist') });
  await cdp.detach();
  for (const mode of ['old-worker', 'read-failed', 'empty-history']) {
    const page = await context.newPage();
    await page.addInitScript(mode => {
      window.reloadRequests = 0;
      chrome.runtime.reload = () => { window.reloadRequests++; };
      chrome.runtime.sendMessage = async message => {
        if (message.type === 'state') return { ok: true, data: { supported: true, host: 'example.com', tabId: 1, protected: true, settings: { enabled: true, theme: 'dark' }, countMode: 'debug', tab: { network: 0 }, total: 12 } };
        if (message.type === 'statistics') {
          if (mode === 'old-worker') return { ok: false, error: 'Lệnh không được hỗ trợ.' };
          if (mode === 'read-failed') return { ok: false, error: 'Không thể đọc dữ liệu thống kê.' };
          return { ok: true, data: { version: 1, startedAt: Date.now(), days: [] } };
        }
        throw new Error('Unexpected UI request');
      };
    }, mode);
    await page.goto(`chrome-extension://${id}/popup.html`);
    await page.getByRole('tab', { name: 'Thống kê', exact: true }).click();
    if (mode === 'old-worker') {
      await page.waitForFunction(() => document.querySelector('#statistics-status').textContent !== 'Đang tải thống kê…');
      console.log('OLD_WORKER_STATUS', await page.locator('#statistics-status').innerText());
      assert((await page.locator('#statistics-status').innerText()).includes('Tải lại Safora'), 'Old worker error must explain how to reload Safora');
      assert(await page.locator('#statistics-reload').isVisible());
      assert.equal(await page.locator('#statistics-data').isVisible(), false);
      await page.locator('#statistics-reload').click();
      assert.equal(await page.evaluate(() => window.reloadRequests), 1);
      assert.equal(await page.locator('#statistics-reload').isEnabled(), false);
    } else if (mode === 'read-failed') {
      await page.waitForFunction(() => document.querySelector('#statistics-status').textContent.includes('Không thể đọc'));
      assert.equal(await page.locator('#statistics-reload').isVisible(), false);
      assert.equal(await page.locator('#statistics-data').isVisible(), false);
    } else {
      await page.waitForFunction(() => !document.querySelector('#statistics-data').hidden);
      assert.equal(await page.locator('#statistics-total').innerText(), '0');
      assert(await page.locator('#statistics-empty').isVisible());
      assert.equal(await page.locator('#statistics-reload').isVisible(), false);
    }
    results.push(mode); await page.close();
  }
} catch (error) { failure = error; console.error(error); }
finally {
  await context?.close(); await rm(profile, { recursive: true, force: true });
  const manifest = JSON.parse(await readFile(join(root, 'dist/manifest.json'), 'utf8'));
  await writeFile(join(root, 'test-results/statistics-reload-report.json'), JSON.stringify({ version: manifest.version, scope: 'Real popup with UI-only RPC overrides; no claim of inspecting the user browser worker', results, failure: failure ? String(failure) : null, profileRemoved: true }, null, 2));
}
if (failure) process.exitCode = 1;
