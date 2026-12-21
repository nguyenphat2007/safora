import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { COMMON_NETWORK_PROBES, COMPARISON_LAYOUTS, SAFE_NAVIGATION_CONTROL, SECURITY_PROBES } from './ubol-comparison-fixtures.mjs';
import { ROOT, COMPARISON_LIMITS, inspectOrdinary, launchVariant, navigationProbe, networkProbe, option, provenance, startFixtureProxy, variantsFromArgs } from './ubol-comparison-shared.mjs';

const args = process.argv.slice(2);
const output = resolve(option(args, '--output', join(ROOT, 'test-results/ubol-comparison-functional.json')));
const report = { generatedAt: new Date().toISOString(), completed: false, environment: { node: process.version, platform: process.platform, architecture: process.arch }, methodology: COMPARISON_LIMITS, results: [] };
let transport;
try {
  assert(SECURITY_PROBES.length >= 2, 'Security regression corpus must include attributed Badware and URLhaus probes');
  const variants = await variantsFromArgs(args);
  report.artifacts = variants.map(({ name, family, path, provenance: artifact }) => ({ name, family, path, ...artifact }));
  const resumePath = option(args, '--resume', null);
  if (resumePath) {
    const previous = JSON.parse(await readFile(resolve(resumePath), 'utf8'));
    report.resume = { path: resolve(resumePath), reusedResults: [] };
    for (const result of previous.results.filter(item => item.completed === true)) {
      assert(result.checks.every(check => check.passed) && result.errors.length === 0, 'Cannot reuse failed evidence');
      const oldArtifact = previous.artifacts.find(item => item.name === result.variant);
      const current = report.artifacts.find(item => item.name === result.variant);
      assert(oldArtifact && current);
      const before = new Map(oldArtifact.files.map(file => [file.path, file.sha256]));
      const after = new Map(current.files.map(file => [file.path, file.sha256]));
      const changedFiles = [...new Set([...before.keys(), ...after.keys()])].filter(path => before.get(path) !== after.get(path));
      assert(changedFiles.every(path => ['ui.css', 'filter-snapshot.json', 'licenses/ubol/README.md'].includes(path)), 'Cannot reuse evidence after filtering code or rules changed');
      report.resume.reusedResults.push({ variant: result.variant, testedTreeSha256: oldArtifact.treeSha256, currentTreeSha256: current.treeSha256, changedFiles, note: 'Earlier completed filtering checks reused; only extension UI CSS, build snapshot metadata or license notes may differ. These checks do not validate popup layout.' });
      report.results.push(result);
    }
  }
  transport = await startFixtureProxy();
  for (const variant of variants) {
    if (report.results.some(result => result.variant === variant.name && result.completed)) continue;
    console.log(`Functional comparison: ${variant.name}`);
    const browser = await launchVariant(variant, transport, variant.name, console.log);
    const result = { variant: variant.name, version: variant.provenance.version, browserVersion: browser.browserVersion, configuration: browser.configuration, effective: browser.effective, checks: [], errors: browser.errors };
    report.results.push(result);
    const check = (name, details = {}) => { result.checks.push({ name, passed: true, ...details }); console.log(`${variant.name}: ${name}`); };
    async function common(page, blocked, protocol = 'http:') {
      const observations = [];
      for (const original of COMMON_NETWORK_PROBES) {
        const url = new URL(original.url); url.protocol = protocol;
        const observed = await networkProbe(page, transport, { ...original, url: url.href });
        assert.equal(observed.blocked, blocked, `${variant.name} ${original.name}: expected blocked=${blocked}`);
        observations.push(observed);
      }
      return observations;
    }
    async function security(page, enabled) {
      const observations = [];
      for (const probe of SECURITY_PROBES) {
        const observed = await networkProbe(page, transport, probe);
        const expected = enabled ? probe.expected[variant.name] : probe.expected.baseline;
        assert.equal(observed.blocked, expected, `${variant.name} ${probe.name} expected blocked=${expected}`);
        observations.push(observed);
        for (const control of probe.controls || []) {
          const outcome = await networkProbe(page, transport, control);
          assert.equal(outcome.blocked, false, `Boundary control blocked: ${control.name}`);
          observations.push(outcome);
        }
      }
      return observations;
    }
    try {
      for (const protocol of ['http:', 'https:']) {
        for (const layout of COMPARISON_LAYOUTS) {
          const page = await browser.context.newPage();
          await page.goto(`${protocol}//${layout.host}/`, { waitUntil: 'domcontentloaded' });
          await inspectOrdinary(page, layout, { actions: true });
          const probes = await common(page, true, protocol);
          await page.evaluate(() => {
            const ad = document.createElement('div'); ad.className = 'ad-banner-300'; ad.id = 'spa-ad'; ad.textContent = 'SPA ad fixture'; document.body.append(ad);
            history.replaceState({}, '', '/dynamic-route');
          });
          await page.waitForFunction(() => getComputedStyle(document.querySelector('#spa-ad')).display === 'none');
          assert(await page.locator('#ordinary-control').isVisible());
          check(`${protocol} ${layout.kind}: common network, CSS, SPA and benign controls`, { probes });
          await page.close();
        }
      }
      const layout = COMPARISON_LAYOUTS[0], page = await browser.context.newPage();
      await page.goto(`http://${layout.host}/`, { waitUntil: 'domcontentloaded' });
      await inspectOrdinary(page, layout);
      check('Pinned security sources: inert local requests and boundary controls', { probes: await security(page, true) });
      for (const probe of SECURITY_PROBES.filter(item => item.source.path.includes('urlhaus'))) {
        const observed = await navigationProbe(browser, transport, probe);
        if (variant.family === 'safora') assert.equal(observed.blocked, probe.expected[variant.name], `${variant.name} URLhaus navigation decision`);
        check(`URLhaus main-frame navigation: ${probe.name}`, { probe: observed, referenceObservationOnly: variant.family === 'ubol', ...(variant.family === 'ubol' ? { note: 'Reference main-frame behavior is observed, not forced to Safora expectations. This uBOL release caps combined dynamic/session regex entries below95% of MAX_NUMBER_OF_REGEX_RULES and can omit later strictblock entries; see actual active-rule readback.' } : {}) });
      }
      if (variant.name === 'upgraded') {
        await browser.setSecurity(false);
        check('Disable security group restores baseline decisions', { probes: await security(page, false) });
        check('Injected quota failure preserves settings and active network rules', await browser.simulateQuotaFailure());
        await browser.setSecurity(true);
        check('Re-enable security group restores new decisions', { probes: await security(page, true) });
      }
      await browser.setSite(layout.host, false); await page.reload({ waitUntil: 'domcontentloaded' });
      await inspectOrdinary(page, layout, { adsHidden: false });
      check('Site exception restores ordinary layout and network resources', { probes: await common(page, false) });
      await browser.setSite(layout.host, true); await page.reload({ waitUntil: 'domcontentloaded' });
      await inspectOrdinary(page, layout);
      check('Remove exception restores filtering', { probes: await common(page, true) });
      await browser.setGlobal(false); await page.reload({ waitUntil: 'domcontentloaded' });
      await inspectOrdinary(page, layout, { adsHidden: false });
      check('Global protection off', { probes: await common(page, false) });
      await browser.setGlobal(true); await page.reload({ waitUntil: 'domcontentloaded' });
      await inspectOrdinary(page, layout);
      check('Global protection on', { probes: await common(page, true) });
      await page.goto('http://portal.comparison.example.test/', { waitUntil: 'domcontentloaded' });
      await inspectOrdinary(page, layout);
      await page.waitForFunction(() => document.querySelector('#comparison-child')?.contentWindow !== null);
      const frame = page.frames().find(candidate => candidate.url().startsWith('http://child.comparison.example.test/'));
      assert(frame, 'Cross-origin fixture iframe missing');
      await inspectOrdinary(frame, layout);
      check('Cross-origin iframe preserves content and filters', { probes: await common(frame, true) });
      await page.goto(SAFE_NAVIGATION_CONTROL.source, { waitUntil: 'domcontentloaded' });
      const beforeNavigation = transport.count(SAFE_NAVIGATION_CONTROL.target);
      await Promise.all([
        page.waitForURL(SAFE_NAVIGATION_CONTROL.target, { waitUntil: 'domcontentloaded' }),
        page.evaluate(target => { location.href = target; }, SAFE_NAVIGATION_CONTROL.target),
      ]);
      assert.equal(transport.count(SAFE_NAVIGATION_CONTROL.target) - beforeNavigation, 1, 'Benign exception navigation did not reach local server');
      assert.match(await page.locator('body').innerText(), /Inert local security\/filter probe/u);
      check('Benign document exception navigation', { ...SAFE_NAVIGATION_CONTROL, serverHits: 1 });
      await page.close();
      assert.deepEqual(browser.errors, [], 'Uncaught page/extension errors');
      assert.equal((await provenance(variant.path)).treeSha256, variant.provenance.treeSha256, 'Package changed during comparison');
      result.completed = true;
    } finally { await browser.close(); }
  }
  report.completed = true;
} catch (error) {
  report.error = { message: error.message, stack: error.stack }; process.exitCode = 1;
} finally {
  await transport?.close().catch(error => { report.cleanupError = error.message; report.completed = false; process.exitCode = 1; });
  await mkdir(dirname(output), { recursive: true }); await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify({ output, completed: report.completed, checks: report.results.map(item => ({ variant: item.variant, checks: item.checks.length })), error: report.error?.message }, null, 2));
}
