import { readFile, writeFile, mkdtemp, rm, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { tmpdir } from 'node:os';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { performance } from 'node:perf_hooks';
import { RulesHashMap as NativeRulesHashMap } from '@adguard/dnr-converter';
import { RulesHashMap as CompactRulesHashMap } from '../src/compact-rules-hash-map.ts';
import { UPSTREAM_FILTER_IDS } from '../src/shared/filter-sources.ts';

const root = fileURLToPath(new URL('../', import.meta.url));
const childVariant = process.argv[2];
if (childVariant === 'native' || childVariant === 'compact') {
  const fixture = JSON.parse(await readFile(process.argv[3], 'utf8'));
  const HashMap = childVariant === 'native' ? NativeRulesHashMap : CompactRulesHashMap;
  let retained;
  const samples = [];
  for (const phase of ['cold construction', 'warm construction']) {
    retained = undefined;
    global.gc();
    const before = process.memoryUsage();
    const cpu = process.cpuUsage();
    const started = performance.now();
    retained = fixture.map(({ raw }) => new HashMap(HashMap.deserializeSources(raw)));
    const constructionMs = performance.now() - started;
    const cpuMs = process.cpuUsage(cpu);
    global.gc();
    const after = process.memoryUsage();
    samples.push({ phase, constructionMs, cpuMs: (cpuMs.user + cpuMs.system) / 1000,
      retainedHeapBytes: after.heapUsed - before.heapUsed,
      retainedArrayBufferBytes: after.arrayBuffers - before.arrayBuffers,
      retainedHeapAndArrayBufferBytes: after.heapUsed + after.arrayBuffers - before.heapUsed - before.arrayBuffers,
      rssBytesAfterGc: after.rss, processMemoryBefore: before, processMemoryAfter: after });
  }
  // Keep the final maps live until the process reports memory usage.
  if (retained.length !== fixture.length) throw new Error('Not all metadata maps were retained');
  console.log(JSON.stringify({ variant: childVariant, samples, peakProcessRssKiB: process.resourceUsage().maxRSS,
    processCpuMs: process.cpuUsage().user / 1000 + process.cpuUsage().system / 1000,
    processElapsedMs: performance.now(), processCount: 1 }));
} else {
  const packageRoot = dirname(dirname(fileURLToPath(import.meta.resolve('@adguard/dnr-rulesets'))));
  const fixture = [];
  for (const id of UPSTREAM_FILTER_IDS) {
    const rules = JSON.parse(await readFile(join(packageRoot, `filters/chromium-mv3/declarative/ruleset_${id}/ruleset_${id}.json`), 'utf8'));
    const metadata = rules[0].metadata.filterContent !== undefined
      ? rules[0].metadata
      : JSON.parse(rules.filter(rule => typeof rule.metadata?.chunk === 'string').map(rule => rule.metadata.chunk).join(''));
    fixture.push({ id, raw: metadata.metadata.rulesetHashMapRaw });
  }
  const directory = await mkdtemp(join(tmpdir(), 'rea-hash-map-performance-'));
  const fixturePath = join(directory, 'metadata.json');
  const runs = [];
  try {
    await writeFile(fixturePath, JSON.stringify(fixture));
    const exec = promisify(execFile);
    for (let trial = 1; trial <= 3; trial += 1) {
      const order = trial % 2 ? ['native', 'compact'] : ['compact', 'native'];
      for (const variant of order) {
        const { stdout } = await exec(process.execPath,
          ['--expose-gc', '--experimental-strip-types', fileURLToPath(import.meta.url), variant, fixturePath],
          { maxBuffer: 1024 * 1024 });
        runs.push({ trial, ...JSON.parse(stdout) });
      }
    }
    const report = { generatedAt: new Date().toISOString(), node: process.version,
      filters: fixture.map(({ id, raw }) => ({ id, hashes: JSON.parse(raw).length,
        sources: JSON.parse(raw).reduce((sum, [, sources]) => sum + sources.length, 0) })),
      method: 'Each variant/trial is a fresh isolated Node process with the same 10 packaged metadata strings. Each process retains one complete set of maps after explicit GC, releases it, then constructs a warm set. GC time is outside construction CPU/time. Peak RSS is the process lifetime high-water mark, not browser RAM. No pages, native cosmetic engine or browser processes are measured.',
      unmeasured: ['Browser RAM/CPU and GC timing', 'Extension startup elapsed time', 'Agent token use'], runs };
    await mkdir(join(root, 'test-results'), { recursive: true });
    const output = join(root, 'test-results/compact-rules-hash-map-performance.json');
    await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
    for (const variant of ['native', 'compact']) {
      const selected = runs.filter(run => run.variant === variant);
      const median = values => values.sort((left, right) => left - right)[Math.floor(values.length / 2)];
      console.log(JSON.stringify({ variant, retainedMiB: median(selected.map(run => run.samples[0].retainedHeapAndArrayBufferBytes)) / 2 ** 20,
        coldCpuMs: median(selected.map(run => run.samples[0].cpuMs)), coldElapsedMs: median(selected.map(run => run.samples[0].constructionMs)),
        warmCpuMs: median(selected.map(run => run.samples[1].cpuMs)), warmElapsedMs: median(selected.map(run => run.samples[1].constructionMs)),
        peakRssMiB: median(selected.map(run => run.peakProcessRssKiB)) / 1024 }));
    }
    console.log(output);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
}
