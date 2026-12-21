import assert from 'node:assert/strict';
import { writeFile, mkdir, stat } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { createDomainLookup } from '../src/shared/domain-index.ts';
import { isAllowed } from '../src/shared/defaults.ts';
const domains = Array.from({length:1000}, (_, i) => `site${i}.example`);
const indexed = createDomainLookup(domains);
const hosts = ['deep.site999.example', 'other.test', 'evilsite500.example', 'site0.example', 'news.site500.example'];
const repetitions = 20000;
function measure(fn) { let matches=0; const start=performance.now();for(let i=0;i<repetitions;i++)matches+=Number(fn(hosts[i%hosts.length]));return {ms:performance.now()-start,matches}; }
for(let i=0;i<2;i++){measure(host=>isAllowed(host,domains));measure(indexed);}
const samples=[];for(let i=0;i<5;i++){const run=()=>({linear:measure(host=>isAllowed(host,domains)),indexed:measure(indexed)});const result=run();assert.equal(result.linear.matches,result.indexed.matches);samples.push(result);}
const median=a=>[...a].sort((x,y)=>x-y)[Math.floor(a.length/2)];
const result={scope:'Node microbenchmark: 1000-domain allowlist, five host patterns, 20000 lookups/sample; not full browser CPU or memory',node:process.version,repetitions,samples,medianMs:{linear:median(samples.map(x=>x.linear.ms)),indexed:median(samples.map(x=>x.indexed.ms))},nativeModeBinaryIndexBytesAvoided:(await stat(new URL('../dist/filters/block-index.bin',import.meta.url))).size};
await mkdir(new URL('../test-results',import.meta.url),{recursive:true});await writeFile(new URL('../test-results/performance-domain-lookup.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
