import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { COMMON_NETWORK_PROBES, COMPARISON_LAYOUTS, SAFE_NAVIGATION_CONTROL, SECURITY_PROBES } from './ubol-comparison-fixtures.mjs';
import { ROOT, COMPARISON_LIMITS, classifyReferenceUiErrors, inspectOrdinary, launchVariant, navigationProbe, networkProbe, option, provenance, startFixtureProxy, variantsFromArgs } from './adguard-comparison-shared.mjs';

const args = process.argv.slice(2);
const output = resolve(option(args, '--output', join(ROOT, 'test-results/adguard-comparison-functional.json')));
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
    for (const result of previous.results.filter(item => item.completed === true || item.variant === 'adguard' && item.checks.length === 20 && item.endState && previous.error?.message.startsWith('Uncaught page/extension errors'))) {
      const errorReview = classifyReferenceUiErrors({ name: result.variant }, result.errors);
      assert(result.checks.every(check => check.passed) && errorReview.unexpected.length === 0, 'Cannot reuse failed filtering evidence');
      if (result.completed !== true) {
        assert(errorReview.referenceUiErrors.length > 0);
        result.completionReview = { originalRunCompleted: false, originalFailure: previous.error.message, basis: 'All20functional/control assertions and end-state readback already succeeded. Only the known optionsUI notification-error assertion prevented completion.', ...errorReview };
        result.completed = true;
      }
      result.errorReview = errorReview;
      const oldArtifact = previous.artifacts.find(item => item.name === result.variant);
      const current = report.artifacts.find(item => item.name === result.variant);
      assert(oldArtifact && current);
      const before = new Map(oldArtifact.files.map(file => [file.path, file.sha256]));
      const after = new Map(current.files.map(file => [file.path, file.sha256]));
      const changedFiles = [...new Set([...before.keys(), ...after.keys()])].filter(path => before.get(path) !== after.get(path));
      assert.equal(changedFiles.length, 0, 'Cannot reuse evidence after any package file changed');
      report.resume.reusedResults.push({ variant: result.variant, testedTreeSha256: oldArtifact.treeSha256, currentTreeSha256: current.treeSha256, changedFiles, note: 'Earlier completed checks reused only after every package file matched exactly.' });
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
        const expected = enabled ? probe.expected[variant.family === 'safora' ? 'upgraded' : variant.name] : probe.expected.baseline;
        if (variant.family !== 'adguard') assert.equal(observed.blocked, expected, `${variant.name} ${probe.name} expected blocked=${expected}`);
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
        if (variant.family === 'safora') assert.equal(observed.blocked, probe.expected.upgraded, `${variant.name} URLhaus navigation decision`);
        check(`URLhaus main-frame navigation: ${probe.name}`, { probe: observed, referenceObservationOnly: variant.family !== 'safora', ...(variant.family === 'ubol' ? { note: 'Reference main-frame behavior is observed, not forced to Safora expectations. This uBOL release caps combined dynamic/session regex entries below95% of MAX_NUMBER_OF_REGEX_RULES and can omit later strictblock entries; see actual active-rule readback.' } : {}) });
      }
      if (variant.name === 'upgraded') {
        await browser.setSecurity(false);
        check('Disable security group removes supplemental security protection', { probes: await security(page, false) });
        check('Injected quota failure preserves settings and active network rules', await browser.simulateQuotaFailure());
        await browser.setSecurity(true);
        check('Re-enable security group restores new decisions', { probes: await security(page, true) });
      }
      if (variant.family !== 'ubol') {
        const customProbe = { name: 'Literal +js( in a network URL while custom scriptlets are off', url: `http://${layout.host}/path+js(foo/tracker` };
        const customRule = `||${layout.host}/path+js(foo^`;
        await browser.setCustomRules(customRule, false);
        const observed = await networkProbe(page, transport, customProbe);
        assert.equal(observed.blocked, variant.name !== 'baseline');
        check('Custom network rule is not mistaken for scriptlet syntax', { probe: observed, rule: customRule, customScriptletsEnabled: false, baselineKnownBug: variant.name === 'baseline', referenceScope: variant.family === 'adguard' ? 'Custom rule filtering; AdGuard has no identical Safora scriptlets-off preference' : undefined });
        await browser.setCustomRules('', true);
      } else check('Custom-rule regression scope', { skipped: true, reason: 'uBOL reference has no equivalent custom-rule editor or Safora custom-scriptlets toggle; common packaged filtering still compared' });
      await browser.setSite(layout.host, false); await page.reload({ waitUntil: 'domcontentloaded' });
      await inspectOrdinary(page, layout, { adsHidden: false });
      check('Site exception restores ordinary layout and network resources', { probes: await common(page, false) });
      await browser.setSite(layout.host, true); await page.reload({ waitUntil: 'domcontentloaded' });
      await inspectOrdinary(page, layout);
      check('Remove exception restores filtering', { probes: await common(page, true) });
      await page.bringToFront();
      if (variant.family === 'adguard') await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), browser.setGlobal(false)]);
      else { await browser.setGlobal(false); await page.reload({ waitUntil: 'domcontentloaded' }); }
      await inspectOrdinary(page, layout, { adsHidden: false });
      check('Global protection off', { probes: await common(page, false) });
      if (variant.family === 'adguard') await Promise.all([page.waitForNavigation({ waitUntil: 'domcontentloaded' }), browser.setGlobal(true)]);
      else { await browser.setGlobal(true); await page.reload({ waitUntil: 'domcontentloaded' }); }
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
      result.endState = await browser.endState();
      result.errorReview = classifyReferenceUiErrors(variant, browser.errors);
      assert.deepEqual(result.errorReview.unexpected, [], 'Unexpected uncaught page/extension errors');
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
