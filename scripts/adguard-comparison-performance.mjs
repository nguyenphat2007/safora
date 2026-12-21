import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { cpus, freemem, loadavg, release, totalmem } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { COMMON_NETWORK_PROBES, PERFORMANCE_LAYOUTS, runComparisonWorkload } from './ubol-comparison-fixtures.mjs';
import { ROOT, COMPARISON_LIMITS, classifyReferenceUiErrors, describe, inspectOrdinary, launchVariant, networkProbe, option, processDelta, processSnapshot, provenance, startFixtureProxy, variantsFromArgs } from './adguard-comparison-shared.mjs';

const args = process.argv.slice(2);
const output = resolve(option(args, '--output', join(ROOT, 'test-results/adguard-comparison-performance.json')));
const trials = Number(option(args, '--trials', '3'));
const settleMs = Number(option(args, '--settle-ms', '10000'));
const idleMs = Number(option(args, '--idle-ms', '15000'));
assert(Number.isInteger(trials) && trials >= 3, 'At least three independent profiles/trials per variant are required');
assert(Number.isFinite(settleMs) && settleMs >= 1000 && Number.isFinite(idleMs) && idleMs >= 5000, 'Settle/idle windows too short');
const report = {
  generatedAt: new Date().toISOString(), completed: false, methodology: COMPARISON_LIMITS,
  environment: { node: process.version, platform: process.platform, architecture: process.arch, osRelease: release(), cpuModel: cpus()[0]?.model, logicalCpus: cpus().length, totalMemoryGiB: totalmem() / 2 ** 30 },
  parameters: { trials, settleMs, idleMs, tabs: PERFORMANCE_LAYOUTS.length, ordinaryRowsPerTab: 1000, networkProbeCount: 100, order: 'Rotating baseline/upgraded/uBOL/AdGuard order; fresh profile for every trial', phaseScope: 'Steady idle after navigation, DOM churn, short network burst. Installation/startup CPU and peak memory are not measured.' },
  samples: [], summary: {},
};
let transport;
async function save() { await mkdir(dirname(output), { recursive: true }); await writeFile(output, `${JSON.stringify(report, null, 2)}\n`); }
try {
  const variants = await variantsFromArgs(args);
  report.artifacts = variants.map(({ name, family, path, provenance: artifact }) => ({ name, family, path, ...artifact }));
  transport = await startFixtureProxy();
  for (let trial = 0; trial < trials; trial++) {
    for (let offset = 0; offset < variants.length; offset++) {
      const variant = variants[(trial + offset) % variants.length];
      const label = `${variant.name} trial ${trial + 1}/${trials}`;
      console.log(`Performance comparison: ${label}`);
      const browser = await launchVariant(variant, transport, label, console.log);
      const sample = { variant: variant.name, trial: trial + 1, executionIndex: report.samples.length + 1, version: variant.provenance.version, browserVersion: browser.browserVersion, configuration: browser.configuration, effective: browser.effective, errors: browser.errors, hostBefore: { loadAverage: loadavg(), freeMemoryMiB: freemem() / 2 ** 20 }, completed: false };
      report.samples.push(sample);
      try {
        const cdp = await browser.context.browser().newBrowserCDPSession();
        for (const initial of browser.context.pages()) await initial.close();
        const pages = [];
        for (const layout of PERFORMANCE_LAYOUTS) {
          const page = await browser.context.newPage();
          await page.goto(`http://${layout.host}/`, { waitUntil: 'domcontentloaded' });
          await inspectOrdinary(page, layout);
          pages.push(page);
        }
        const primary = pages[0];
        for (const probe of COMMON_NETWORK_PROBES) assert.equal((await networkProbe(primary, transport, probe)).blocked, true, 'Shared probe must block before performance comparison');
        await primary.waitForTimeout(settleMs);
        console.log(`${label}: measuring ${pages.length} idle tabs`);
        const idleStart = performance.now(), beforeIdle = await processSnapshot(cdp);
        await primary.waitForTimeout(idleMs);
        const afterIdle = await processSnapshot(cdp);
        sample.idle = { ...processDelta(beforeIdle, afterIdle), wallSeconds: (performance.now() - idleStart) / 1000 };
        sample.idle.cpuPercentOneCore = sample.idle.cpuSeconds / sample.idle.wallSeconds * 100;
        assert.equal(browser.context.pages().length, PERFORMANCE_LAYOUTS.length);
        for (let index = 0; index < pages.length; index++) await inspectOrdinary(pages[index], PERFORMANCE_LAYOUTS[index]);
        await primary.bringToFront(); await primary.waitForTimeout(250);
        const pageCdp = await browser.context.newCDPSession(primary);
        await pageCdp.send('Performance.enable');
        const metricsBefore = await pageCdp.send('Performance.getMetrics');
        const beforeDOM = await processSnapshot(cdp);
        const workload = await runComparisonWorkload(primary);
        const afterDOM = await processSnapshot(cdp);
        const metricsAfter = await pageCdp.send('Performance.getMetrics');
        assert.equal(workload.frames, 120); assert.equal(workload.ordinaryVisible, true); assert.equal(workload.allAdsHidden, true); assert(workload.targetCount > 0);
        sample.dom = { ...processDelta(beforeDOM, afterDOM), workload, rendererMetricsBefore: metricsBefore.metrics, rendererMetricsAfter: metricsAfter.metrics };
        const probe = COMMON_NETWORK_PROBES[0];
        const beforeHits = transport.count(probe.url), beforeNetwork = await processSnapshot(cdp);
        const burst = await primary.evaluate(async url => {
          let blocked = 0, loaded = 0, timedOut = 0; const start = performance.now();
          for (let batch = 0; batch < 5; batch++) {
            await Promise.all(Array.from({ length: 20 }, async () => {
              const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 10000);
              try { await fetch(url, { cache: 'no-store', signal: controller.signal }); loaded++; }
              catch (error) { if (error.name === 'AbortError') timedOut++; else blocked++; }
              finally { clearTimeout(timeout); }
            }));
          }
          return { blocked, loaded, timedOut, elapsedMs: performance.now() - start };
        }, probe.url);
        const afterNetwork = await processSnapshot(cdp), serverHits = transport.count(probe.url) - beforeHits;
        assert.equal(burst.blocked, 100); assert.equal(burst.loaded, 0); assert.equal(burst.timedOut, 0); assert.equal(serverHits, 0);
        sample.network = { ...processDelta(beforeNetwork, afterNetwork), ...burst, serverHits };
        sample.errorReview = classifyReferenceUiErrors(variant, browser.errors);
        assert.deepEqual(sample.errorReview.unexpected, [], 'Unexpected uncaught errors make performance trial invalid');
        assert.equal((await provenance(variant.path)).treeSha256, variant.provenance.treeSha256, 'Package changed during trial');
        sample.endState = await browser.endState();
      for (const key of ['dynamicRulesSha256', 'sessionRulesSha256']) assert.equal(sample.endState.actual[key], browser.effective[key], `Runtime rules changed during packaged-source comparison: ${key}`);
        sample.hostAfter = { loadAverage: loadavg(), freeMemoryMiB: freemem() / 2 ** 20 };
        sample.completed = true;
        await pageCdp.detach(); await cdp.detach();
      } finally { await browser.close(); await save(); }
    }
  }
  for (const variant of variants) {
    const samples = report.samples.filter(sample => sample.variant === variant.name && sample.completed);
    assert.equal(samples.length, trials);
    report.summary[variant.name] = {
      trials: samples.length,
      idleCpuSeconds: describe(samples.map(item => item.idle.cpuSeconds)),
      idleCpuPercentOneCore: describe(samples.map(item => item.idle.cpuPercentOneCore)),
      idleSummedRSSMiB: describe(samples.map(item => item.idle.after.summedRSSMiB)),
      domCpuSeconds: describe(samples.map(item => item.dom.cpuSeconds)),
      domSummedRSSMiB: describe(samples.map(item => item.dom.after.summedRSSMiB)),
      domP95FrameIntervalMs: describe(samples.map(item => item.dom.workload.p95FrameIntervalMs)),
      networkCpuSeconds: describe(samples.map(item => item.network.cpuSeconds)),
      networkElapsedMs: describe(samples.map(item => item.network.elapsedMs)),
      networkSummedRSSMiB: describe(samples.map(item => item.network.after.summedRSSMiB)),
      processChurn: samples.map(item => ({ trial: item.trial, idle: { exited: item.idle.exitedProcesses, created: item.idle.newProcesses }, dom: { exited: item.dom.exitedProcesses, created: item.dom.newProcesses }, network: { exited: item.network.exitedProcesses, created: item.network.newProcesses } })),
    };
  }
  report.completed = true;
} catch (error) { report.error = { message: error.message, stack: error.stack }; process.exitCode = 1; }
finally {
  await transport?.close().catch(error => { report.cleanupError = error.message; report.completed = false; process.exitCode = 1; });
  await save();
  console.log(JSON.stringify({ output, completed: report.completed, samples: report.samples.length, summary: report.summary, error: report.error?.message }, null, 2));
}
