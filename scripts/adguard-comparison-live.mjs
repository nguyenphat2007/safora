import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { ROOT, launchVariant, option, provenance, variantsFromArgs } from './adguard-comparison-shared.mjs';

const args = process.argv.slice(2);
const output = resolve(option(args, '--output', join(ROOT, 'test-results/adguard-comparison-live.json')));
const settleMs = Number(option(args, '--settle-ms', '5000'));
assert(Number.isFinite(settleMs) && settleMs >= 1000 && settleMs <= 30000);
const sites = [
  { name: 'baodautu', url: 'https://baodautu.vn/', slots: ['#ads_share_right1', '#ads_share_right2', '[id^="div-gpt-ad"]', 'ins.adsbygoogle'] },
  { name: 'vnexpress', url: 'https://vnexpress.net/', slots: ['.box-category-ads', '[id^="div-gpt-ad"]', '[id^="google_ads_iframe"]', 'ins.adsbygoogle'] },
  { name: 'guardian', url: 'https://www.theguardian.com/international', slots: ['[data-name="ad-slot"]', '.js-ad-slot', '[id^="dfp-ad"]', '[id^="google_ads_iframe"]'] },
];
const report = {
  generatedAt: new Date().toISOString(), completed: false, kind: 'Read-only public live-site spot checks',
  runtimeUpdatePolicy: 'Every fresh Chrome profile maps raw.githubusercontent.com to NOTFOUND to prevent Safora Quickfix refresh. Safora end-state must retain zero Quickfix rules, empty digest and no successful update timestamp; installed static list IDs are read back again. AdGuard background updates are also disabled with the shipped filters-update-period=0 setting and its update/telemetry hosts are denied by DNS. Public pages otherwise load normally.',
  limitations: 'This report uses real public pages with rotating content, consent prompts and varying network state. Safora, uBOL and AdGuard use different source lists and conversion engines; list purposes are comparable, not identical. Request failures count as blocked only when Chrome reports ERR_BLOCKED_BY_CLIENT. A candidate ad slot being hidden does not prove its resources were prevented. No login, cart, purchase or consent interaction is performed. No performance or overall-strength ranking is inferred.',
  parameters: { settleMs, sites }, artifacts: [], results: [],
};
async function save() { await mkdir(dirname(output), { recursive: true }); await writeFile(output, `${JSON.stringify(report, null, 2)}\n`); }
try {
  const variants = await variantsFromArgs(args);
  report.artifacts = variants.map(({ name, family, path, provenance: artifact }) => ({ name, family, path, ...artifact }));
  const screenshotDirectory = join(dirname(output), 'adguard-comparison-live-screenshots');
  await mkdir(screenshotDirectory, { recursive: true });
  for (const variant of variants) {
    const browser = await launchVariant(variant, null, `${variant.name} live`, console.log);
    const result = { variant: variant.name, version: variant.provenance.version, browserVersion: browser.browserVersion, configuration: browser.configuration, effective: browser.effective, sites: [], uncaughtErrors: browser.errors };
    report.results.push(result);
    try {
      for (const initial of browser.context.pages()) await initial.close();
      for (const site of sites) {
        console.log(`Live spot check: ${variant.name} ${site.url}`);
        const page = await browser.context.newPage();
        const requests = [], failures = [];
        page.on('request', request => requests.push({ url: request.url(), method: request.method(), type: request.resourceType() }));
        page.on('requestfailed', request => failures.push({ url: request.url(), type: request.resourceType(), error: request.failure()?.errorText || 'unknown' }));
        const observed = { site: site.name, requestedUrl: site.url, checkedAt: new Date().toISOString() };
        result.sites.push(observed);
        try {
          const response = await page.goto(site.url, { waitUntil: 'domcontentloaded', timeout: 45000 });
          observed.httpStatus = response?.status() ?? null;
          await page.waitForTimeout(settleMs);
          observed.dom = await page.evaluate(selectors => {
            function visible(node) {
              if (!node) return false;
              for (let current = node; current instanceof Element; current = current.parentElement) {
                const style = getComputedStyle(current);
                if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) return false;
              }
              const box = node.getBoundingClientRect(); return box.width > 0 && box.height > 0;
            }
            const content = document.querySelector('main, [role="main"], article, .news-list, .list-news');
            return {
              title: document.title, bodyTextLength: document.body?.innerText.length || 0,
              mainFound: Boolean(content), mainVisible: visible(content), headings: [...document.querySelectorAll('h1,h2')].filter(visible).slice(0, 5).map(node => node.innerText.slice(0, 160)),
              candidateSlots: selectors.map(selector => ({ selector, nodes: [...document.querySelectorAll(selector)].slice(0, 20).map(node => { const box = node.getBoundingClientRect(); return { id: node.id, visible: visible(node), display: getComputedStyle(node).display, width: box.width, height: box.height, loadedImages: [...node.querySelectorAll('img')].filter(image => image.complete && image.naturalWidth > 0).length }; }) })),
            };
          }, site.slots);
          observed.screenshot = join(screenshotDirectory, `${variant.name}-${site.name}.png`);
          await page.screenshot({ path: observed.screenshot, fullPage: false });
          observed.completed = true;
        } catch (error) { observed.completed = false; observed.error = error.message; }
        finally {
          observed.finalUrl = page.url();
          observed.resources = {
            requested: requests.length,
            blockedByClient: failures.filter(item => item.error === 'net::ERR_BLOCKED_BY_CLIENT'),
            otherFailures: failures.filter(item => item.error !== 'net::ERR_BLOCKED_BY_CLIENT'),
            requestedByType: Object.fromEntries([...new Set(requests.map(item => item.type))].map(type => [type, requests.filter(item => item.type === type).length])),
          };
          await page.close(); await save();
        }
      }
      result.endState = await browser.endState();
      for (const key of ['dynamicRulesSha256', 'sessionRulesSha256']) assert.equal(result.endState.actual[key], browser.effective[key], `Runtime rules changed during packaged-source comparison: ${key}`);
      if (variant.family === 'safora') {
        assert.equal(result.endState.updates.ruleCount, 0, 'Quickfix rules changed during packaged-source live comparison');
        assert.equal(result.endState.updates.sha256, '', 'Quickfix source digest changed during packaged-source live comparison');
        assert.equal(result.endState.updates.lastUpdated, null, 'Quickfix update occurred during packaged-source live comparison');
        assert.equal(result.endState.actual.dynamicRules, browser.effective.dynamicRules, 'Dynamic filter count drifted during live comparison');
      }
      if (variant.family === 'adguard') {
        assert.equal(result.endState.configuration.settings.values['filters-update-period'], 0);
        assert.equal(result.endState.actual.dynamicRules, browser.effective.dynamicRules, 'AdGuard dynamic filter count drifted');
      }
      assert.equal((await provenance(variant.path)).treeSha256, variant.provenance.treeSha256, 'Package changed during live check');
    } finally { await browser.close(); }
  }
  report.completed = report.results.length === report.artifacts.length && report.results.every(result => result.sites.length === sites.length && result.sites.every(site => site.completed));
  if (!report.completed) process.exitCode = 1;
} catch (error) { report.error = { message: error.message, stack: error.stack }; process.exitCode = 1; }
finally { await save(); console.log(JSON.stringify({ output, completed: report.completed, observations: report.results.map(result => ({ variant: result.variant, completed: result.sites.filter(site => site.completed).length, total: result.sites.length })), error: report.error?.message }, null, 2)); }
