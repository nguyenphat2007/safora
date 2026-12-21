import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// Isolated synchronous microbenchmark, not a browser performance measurement. To compare sources:
// node --expose-gc --experimental-strip-types scripts/youtube-performance-test.mjs SOURCE.ts REPORT.json
const source = resolve(process.argv[2] ?? 'src/youtube-response.ts');
const output = resolve(process.argv[3] ?? 'test-results/youtube-performance-micro.json');
const { installYouTubeResponseGuard } = await import(pathToFileURL(source).href);
const playerURL = 'https://www.youtube.com/youtubei/v1/player';
const reelURL = 'https://www.youtube.com/youtubei/v1/reel/reel_watch_sequence';

function fixture() {
  const counters = { urlConstructions: 0, jsonParses: 0 };
  const states = new WeakMap();
  class LocalXHR {
    get responseURL() { return states.get(this).url; }
    get responseType() { return states.get(this).type; }
    get readyState() { return 4; }
    get response() { return states.get(this).body; }
    get responseText() { return states.get(this).body; }
  }
  const page = {
    location: { hostname: 'www.youtube.com', pathname: '/watch', protocol: 'https:', origin: 'https://www.youtube.com' },
    XMLHttpRequest: LocalXHR,
    URL: class extends URL {
      constructor(...args) { super(...args); counters.urlConstructions++; }
    },
    JSON: {
      parse(...args) { counters.jsonParses++; return JSON.parse(...args); },
      stringify: JSON.stringify,
    },
  };
  page.top = page;
  const previous = globalThis.window;
  globalThis.window = page;
  installYouTubeResponseGuard();
  return {
    counters,
    xhr(body, type = 'text', url = playerURL) {
      const xhr = new LocalXHR();
      states.set(xhr, { body, type, url });
      return xhr;
    },
    close() { globalThis.window = previous; },
  };
}

const clean = JSON.stringify({
  playabilityStatus: { status: 'OK' },
  streamingData: { adaptiveFormats: Array.from({ length: 2048 }, (_, index) => ({
    itag: index, url: `https://media.example/ordinary-content-${index}`, mimeType: 'video/mp4',
  })) },
});
const dirty = JSON.stringify({ adSlots: [{ marker: 'advertisement' }], videoDetails: { videoId: 'ordinary' } });
const escaped = String.raw`{"ad\u0053lots":[1],"videoDetails":{"videoId":"ordinary"}}`;
const ordinaryEntries = Array.from({ length: 256 }, (_, index) => ({
  command: { reelWatchEndpoint: { videoId: `ordinary-${index}` } },
  playerResponse: { videoDetails: { videoId: `ordinary-${index}` }, playabilityStatus: { status: 'OK' } },
}));
const cases = [
  {
    name: 'new clean player text bodies', iterations: 500, bodyCharacters: clean.length,
    prepare: h => () => assert.equal(h.xhr(clean).responseText, clean),
  },
  {
    name: 'repeated non-target native getter reads', iterations: 100000,
    prepare: h => {
      const xhr = h.xhr(clean, 'text', 'https://www.youtube.com/youtubei/v1/browse');
      return () => { if (xhr.responseText !== clean) throw new Error('Unexpected response'); };
    },
  },
  {
    name: 'ordinary Shorts JSON getter reads, 256 entries', iterations: 10000,
    prepare: h => {
      const body = { entries: structuredClone(ordinaryEntries) };
      const xhr = h.xhr(body, 'json', reelURL);
      return () => { if (xhr.response !== body || body.entries.length !== 256) throw new Error('Unexpected Shorts'); };
    },
  },
  {
    name: 'new player text bodies containing ads', iterations: 10000, bodyCharacters: dirty.length,
    prepare: h => () => {
      const text = h.xhr(dirty).responseText;
      if (text.includes('adSlots')) throw new Error('Ad field remains');
    },
  },
  {
    name: 'new player text bodies containing escaped ad keys', iterations: 10000, bodyCharacters: escaped.length,
    prepare: h => () => {
      const text = h.xhr(escaped).responseText;
      if (text.includes('lots')) throw new Error('Escaped ad field remains');
    },
  },
];
const samplesPerCase = 5;
const warmupIterations = 100;
const median = values => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const results = [];
for (const item of cases) {
  const samples = [];
  for (let sample = 0; sample < samplesPerCase; sample++) {
    const h = fixture();
    try {
      const run = item.prepare(h);
      for (let index = 0; index < warmupIterations; index++) run();
      h.counters.urlConstructions = 0;
      h.counters.jsonParses = 0;
      globalThis.gc?.();
      const heapBefore = process.memoryUsage().heapUsed;
      const cpuBefore = process.cpuUsage();
      const timeBefore = performance.now();
      for (let index = 0; index < item.iterations; index++) run();
      const elapsedMs = performance.now() - timeBefore;
      const cpu = process.cpuUsage(cpuBefore);
      const heapAfter = process.memoryUsage().heapUsed;
      globalThis.gc?.();
      samples.push({
        elapsedMs, cpuMs: (cpu.user + cpu.system) / 1000,
        heapUsedDeltaBeforeCollectionBytes: heapAfter - heapBefore,
        retainedHeapDeltaAfterCollectionBytes: process.memoryUsage().heapUsed - heapBefore,
        ...h.counters,
      });
    } finally { h.close(); }
  }
  results.push({
    name: item.name, iterations: item.iterations, bodyCharacters: item.bodyCharacters,
    medianElapsedMs: median(samples.map(sample => sample.elapsedMs)),
    medianCpuMs: median(samples.map(sample => sample.cpuMs)),
    medianHeapUsedDeltaBeforeCollectionBytes: median(samples.map(sample => sample.heapUsedDeltaBeforeCollectionBytes)),
    samples,
  });
}
const report = {
  measuredAt: new Date().toISOString(), runtime: process.version,
  source, sourceSHA256: createHash('sha256').update(await readFile(source)).digest('hex'),
  notes: [
    'Synthetic synchronous Node XHR getters isolate local guard work; there is no browser, network, native AdGuard engine or video decoder.',
    'Five completed samples per case, each with 100 unmeasured warmup iterations. CPU includes only the completed measured loop.',
    'Heap deltas are GC-dependent diagnostic snapshots, not peak process-family memory. Overall Chrome measurements are separate.',
    'Each fixture is discarded; one-entry URL caching is already warm during the measured loop. Counters report measured-loop work only.',
  ],
  gcAvailable: typeof globalThis.gc === 'function',
  results,
};
await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
process.stdout.write(`${JSON.stringify({ output, results: results.map(({ samples: _samples, ...result }) => result) }, null, 2)}\n`);
