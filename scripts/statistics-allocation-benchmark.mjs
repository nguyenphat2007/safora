import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const baselinePath = resolve(process.argv[2] || '/private/tmp/safora-before-optimization-1.11.0/src/shared/statistics.ts');
const currentPath = resolve('src/shared/statistics.ts');
const output = process.argv[3] || 'test-results/statistics-allocation-benchmark.json';
const variants = [
  { name: 'baseline', path: baselinePath, module: await import(pathToFileURL(baselinePath).href) },
  { name: 'optimized', path: currentPath, module: await import(pathToFileURL(currentPath).href) },
];
const time = new Date(2026, 9, 26, 12).getTime();
const iterations = 100000;
const samples = [];
function historyFor(module) {
  const history = module.normalizeHistory(undefined, time);
  module.recordBlock(history, 'ads', time, time);
  return history;
}
const allocations = [];
for (const variant of variants) {
  const history = historyFor(variant.module), OriginalDate = globalThis.Date;
  let count = 0;
  globalThis.Date = new Proxy(OriginalDate, { construct(target, argumentsList, newTarget) { count++; return Reflect.construct(target, argumentsList, newTarget); } });
  try { for (let index = 0; index < 1000; index++) variant.module.recordBlock(history, 'ads', time, time); }
  finally { globalThis.Date = OriginalDate; }
  allocations.push({ variant: variant.name, events: 1000, dateAllocations: count, history });
}
assert.deepEqual(allocations[0].history, allocations[1].history);
for (const variant of variants) {
  const history = historyFor(variant.module);
  for (let index = 0; index < iterations; index++) variant.module.recordBlock(history, 'ads', time, time);
}
for (let trial = 1; trial <= 5; trial++) for (const variant of trial % 2 ? variants : [...variants].reverse()) {
  const history = historyFor(variant.module), cpu = process.cpuUsage(), started = performance.now();
  for (let index = 0; index < iterations; index++) variant.module.recordBlock(history, 'ads', time, time);
  const elapsedMs = performance.now() - started, used = process.cpuUsage(cpu);
  assert.equal(history.days[0].counts.ads, iterations + 1);
  samples.push({ variant: variant.name, trial, events: iterations, elapsedMs, cpuMicroseconds: used.user + used.system });
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const report = {
  completed: allocations[1].dateAllocations < allocations[0].dateAllocations,
  scope: 'Real recordBlock path only, warm same-day events in Node; not Chrome CPU/RAM or filtering throughput. Date constructor instrumentation is separate from timing. No timestamps or history values are cached.',
  allocations, samples,
  sources: await Promise.all(variants.map(async variant => ({ name: variant.name, path: variant.path, sha256: hash(await readFile(variant.path)) }))),
};
await writeFile(output, JSON.stringify(report, null, 2));
console.log(JSON.stringify({ completed: report.completed, dateAllocations: allocations.map(({ variant, dateAllocations }) => ({ variant, dateAllocations })), output }));
assert(report.completed, 'recordBlock must reduce temporary Date allocation while preserving counts');
