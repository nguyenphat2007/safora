import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { createServer } from 'node:http';
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('../', import.meta.url));
const argv = process.argv.slice(2);
const value = (flag, fallback) => argv.includes(flag) ? argv[argv.indexOf(flag) + 1] : fallback;
const trials = Number(value('--trials', '3'));
assert(Number.isInteger(trials) && trials >= 1 && trials <= 7);
const baselineOnly = argv.includes('--baseline-only');
let baselineInput=value('--baseline');
if(baselineOnly&&!baselineInput){
  try{const record=JSON.parse(await readFile(join(root,'test-results/performance-baseline-snapshot.json'),'utf8'));assert.equal(typeof record.snapshot,'string');baselineInput=record.snapshot;}
  catch(error){throw new Error('Supply --baseline /absolute/path/to/unpacked-baseline-build; no readable baseline snapshot record is available.',{cause:error});}
}
const baselinePath=baselineInput?resolve(baselineInput):undefined;
const optimizedPath = resolve(value('--optimized', join(root, 'dist')));
const output = resolve(value('--output', join(root, `test-results/performance-${baselineOnly ? 'baseline' : 'comparison'}.json`)));
const caches = join(homedir(), 'Library/Caches/ms-playwright');
const revisions = (await readdir(caches).catch(() => [])).filter(name => /^chromium-\d+$/.test(name)).sort((left, right) => Number(right.split('-')[1]) - Number(left.split('-')[1]));
const executable = process.env.CHROMIUM_PATH || (revisions[0] ? join(caches, revisions[0], 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing') : chromium.executablePath());
const execFileAsync = promisify(execFile);
const temporary = await mkdtemp(join(tmpdir(), 'rea-performance-benchmark-'));
const adHits = new Map();
const reports = [];
let context;
let fatal;
let closed = false;

const html = `<!doctype html><html><head><meta charset="utf-8"><title>Controlled browsing performance fixture</title><style>body{font:16px system-ui;background:#fafafa;margin:0}main{width:960px;margin:auto}.row{padding:4px;border-bottom:1px solid #ddd;contain:layout style}.ad-slot{height:25px;background:#aaddaa}.media{width:100%;height:40px;background:#ddd}</style></head><body><main id="articles"></main><script>
const rows=document.querySelector('#articles');
for(let index=0;index<1000;index++){const item=document.createElement('article');item.className='row';item.innerHTML='<b>Ordinary article '+index+'</b><span> Controlled page content </span>';rows.append(item)}
const longTasks=[];try{new PerformanceObserver(list=>{for(const entry of list.getEntries())longTasks.push({startTime:entry.startTime,duration:entry.duration})}).observe({type:'longtask',buffered:true})}catch{}
window.runBenchmark=async(kind,token,adOrigin)=>{
  const start=performance.now();const intervals=[];let previous=start;let requests=0;let completed=0;let playerResponsesWithAds=0;const tasks=[];
  if(kind==='ad-heavy'){
    for(let index=0;index<40;index++){
      const slot=document.createElement('div');slot.className='ad-slot';slot.textContent='Synthetic advertising '+index;rows.prepend(slot);
      tasks.push(new Promise(resolve=>{const script=document.createElement('script');script.src=adOrigin+'/advert.js?trial='+token+'&index='+index;script.onload=()=>{completed++;resolve()};script.onerror=resolve;document.head.append(script);requests++}));
    }
  }
  if(kind==='youtube-api'){
    for(let index=0;index<100;index++)tasks.push(fetch('/youtubei/v1/player?index='+index).then(response=>response.json()).then(payload=>{if(payload.videoDetails.videoId!=='fixture'||payload.playabilityStatus.status!=='OK'||payload.streamingData.formats[0].url!=='https://media.example.test/content')throw new Error('Video metadata corrupted');if(['adPlacements','adSlots','playerAds'].some(key=>payload[key]!==undefined))playerResponsesWithAds++;completed++}));
  }
  for(let frame=0;frame<120;frame++){
    await new Promise(requestAnimationFrame);const now=performance.now();intervals.push(now-previous);previous=now;
    if(kind==='churn'){
      const fragment=document.createDocumentFragment();for(let index=0;index<40;index++){const node=document.createElement('article');node.className=index%10===0?'row ad-slot':'row';node.textContent='Dynamic article '+frame+' / '+index;fragment.append(node)}rows.append(fragment);while(rows.children.length>1200)rows.firstElementChild.remove();
    }else{for(let index=0;index<5;index++){const child=rows.children[(frame*5+index)%rows.children.length];child.dataset.frame=String(frame);child.firstChild.textContent='Updated article '+frame+' / '+index}}
    if(frame%10===0)window.scrollTo(0,(frame%60)*35);
  }
  await Promise.all(tasks);
  const activeLongTasks=longTasks.filter(entry=>entry.startTime>=start);
  const sorted=[...intervals].sort((a,b)=>a-b);const percentile=part=>sorted[Math.min(sorted.length-1,Math.floor(sorted.length*part))];
  return {elapsedMs:performance.now()-start,frames:intervals.length,frameIntervalMedianMs:percentile(.5),frameIntervalP95Ms:percentile(.95),framesOver50Ms:intervals.filter(value=>value>50).length,longTaskCount:activeLongTasks.length,longTaskTotalMs:activeLongTasks.reduce((sum,entry)=>sum+entry.duration,0),playerResponsesWithAds,scriptRequests:requests,adScriptsExecuted:completed,nodes:document.querySelectorAll('*').length,adSlots:[...document.querySelectorAll('.ad-slot')].map(node=>getComputedStyle(node).display),ordinaryText:rows.textContent.slice(0,60)};
};
</script></body></html>`;

const server = createServer((request, response) => {
  const url = new URL(request.url, 'http://fixture.invalid');
  response.setHeader('Cache-Control', 'no-store');
  if (url.pathname === '/advert.js') {
    const token = url.searchParams.get('trial');
    adHits.set(token, (adHits.get(token) || 0) + 1);
    response.setHeader('Content-Type', 'application/javascript');
    response.end(`{const until=performance.now()+5;let result=0;while(performance.now()<until)result+=Math.sqrt(Math.random());const marker=document.createElement('div');marker.className='ad-slot';marker.textContent='Executed advertisement '+result;document.body.append(marker);}`);
  } else if (url.pathname === '/youtubei/v1/player') {
    response.setHeader('Content-Type', 'application/json');
    response.end(JSON.stringify({adPlacements:[{marker:'fixture-ad'}],adSlots:[{marker:'fixture-ad'}],playerAds:[{marker:'fixture-ad'}],videoDetails:{videoId:'fixture',title:'Ordinary video'},playabilityStatus:{status:'OK'},streamingData:{formats:[{url:'https://media.example.test/content'}]}}));
  } else {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(html);
  }
});
await new Promise(ready => server.listen(0, '127.0.0.1', ready));
const port = server.address().port;
const origins = {normal:`http://news.example.test:${port}`,youtube:`http://www.youtube.com:${port}`,ads:`http://ads.example.test:${port}`};

const median = values => {
  const sorted = [...values].sort((a,b)=>a-b);
  return sorted.length % 2 ? sorted[(sorted.length-1)/2] : (sorted[sorted.length/2-1]+sorted[sorted.length/2])/2;
};
const metrics = result => Object.fromEntries(result.metrics.map(entry => [entry.name, entry.value]));
const metricDelta = (before, after) => Object.fromEntries(['TaskDuration','ScriptDuration','LayoutDuration','RecalcStyleDuration','LayoutCount','RecalcStyleCount'].map(key=>[key,(after[key]||0)-(before[key]||0)]));
async function processSample(cdp) {
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
  const pids = processInfo.map(process=>process.id).filter(id=>Number.isInteger(id)&&id>0);
  let rssKiB;
  const byType = {};
  if (pids.length) {
    const { stdout } = await execFileAsync('/bin/ps', ['-p',pids.join(','),'-o','pid=,rss=']);
    const resident = new Map(stdout.trim().split('\n').filter(Boolean).map(line=>line.trim().split(/\s+/).map(Number)));
    rssKiB = pids.reduce((sum,pid)=>sum+(resident.get(pid)||0),0);
    for (const process of processInfo) byType[process.type]=(byType[process.type]||0)+(resident.get(process.id)||0);
  }
  return {cpuSeconds:processInfo.reduce((sum,process)=>sum+process.cpuTime,0),processes:Object.fromEntries(processInfo.map(process=>[process.id,{type:process.type,cpuSeconds:process.cpuTime}])),rssKiB,byType,processCount:pids.length};
}
function processCpuTracker(initial) {
  let previous=initial.processes;let cpuSeconds=0;let exited=0;
  return {observe(sample){for(const [pid,process] of Object.entries(sample.processes)){const before=previous[pid];cpuSeconds+=Math.max(0,process.cpuSeconds-(before?.type===process.type?before.cpuSeconds:0))}exited+=Object.keys(previous).filter(pid=>!sample.processes[pid]).length;previous=sample.processes;},result(){return {cpuSeconds,exitedProcesses:exited}}};
}
async function createVariant(name, path) {
  const profile = join(temporary,`profile-${name}`);
  const start = performance.now();
  context = await chromium.launchPersistentContext(profile, {
    executablePath:executable,headless:true,ignoreDefaultArgs:['--disable-extensions'],viewport:{width:1280,height:900},
    args:['--enable-unsafe-extension-debugging','--no-proxy-server','--host-resolver-rules=MAP *.example.test 127.0.0.1, MAP www.youtube.com 127.0.0.1, MAP raw.githubusercontent.com ~NOTFOUND'],
  });
  context.setDefaultTimeout(90000);
  const browser = context.browser();
  const cdp = await browser.newBrowserCDPSession();
  let provenance;
  let cold;
  if (path) {
    const manifest = JSON.parse(await readFile(join(path,'manifest.json'),'utf8'));
    const background = await readFile(join(path,'background.js'));
    provenance={version:manifest.version,backgroundSha256:createHash('sha256').update(background).digest('hex')};
    for(const file of ['content.js','youtube-main.js','filter-snapshot.json'])provenance[file.replaceAll('.','_')+'Sha256']=createHash('sha256').update(await readFile(join(path,file))).digest('hex');
    const loaded = await cdp.send('Extensions.loadUnpacked',{path});
    const ui=await context.newPage();await ui.goto(`chrome-extension://${loaded.id}/options.html`);
    const send = async message => {
      const reply=await ui.evaluate(message=>chrome.runtime.sendMessage(message),message);
      assert.equal(reply?.ok,true,JSON.stringify(reply));return reply.data;
    };
    const state=await send({type:'state'});assert(state.engine.packagedNetworkRules>200000);
    await send({type:'settings',patch:{enabled:true,logging:false,groups:{ads:true,privacy:true,annoyances:false,vietnam:true},allowlist:[],userRules:'||ads.example.test^\nnews.example.test##.ad-slot'}});
    cold={launchAndInstallReadyMs:performance.now()-start,engineRules:state.engine.packagedNetworkRules};
    await ui.close();
  } else cold={launchReadyMs:performance.now()-start};
  const page=await context.newPage();
  await page.goto(origins.normal);await page.waitForTimeout(1000);
  const pageCDP=await context.newCDPSession(page);await pageCDP.send('Performance.enable');
  const idleBefore=await processSample(cdp);const idleCPU=processCpuTracker(idleBefore);for(let sample=0;sample<6;sample++){await page.waitForTimeout(500);idleCPU.observe(await processSample(cdp))}const idleAfter=await processSample(cdp);idleCPU.observe(idleAfter);
  const idle={durationSeconds:3,processCpuSeconds:idleCPU.result().cpuSeconds,exitedProcesses:idleCPU.result().exitedProcesses,rssMiB:idleAfter.rssKiB/1024,processTypesRSSMiB:Object.fromEntries(Object.entries(idleAfter.byType).map(([key,value])=>[key,value/1024]))};
  const quietStart=performance.now();
  const targetsBefore=await cdp.send('Target.getTargets');const quietBefore=await processSample(cdp);
  // Do not attach to or evaluate the extension worker, poll CDP, or evaluate pages during this interval.
  await new Promise(ready=>setTimeout(ready,40000));
  const quietAfter=await processSample(cdp);const targetsAfter=await cdp.send('Target.getTargets');
  const workerTargets=targets=>targets.targetInfos.filter(target=>target.type==='service_worker'&&target.url.startsWith('chrome-extension://')).map(target=>({type:target.type,url:target.url,attached:target.attached}));
  const quietCPU=processCpuTracker(quietBefore);quietCPU.observe(quietAfter);
  const quietIdle={targetAttachedFlagsCaptured:true,sleepObservationScope:'Playwright automation environment; internal automatic worker attachment may keep worker alive',durationSeconds:(performance.now()-quietStart)/1000,processRSSBeforeMiB:quietBefore.rssKiB/1024,processRSSAfterMiB:quietAfter.rssKiB/1024,processTypesRSSAfterMiB:Object.fromEntries(Object.entries(quietAfter.byType).map(([key,value])=>[key,value/1024])),processCpuObservedLowerBoundSeconds:quietCPU.result().cpuSeconds,exitedProcesses:quietCPU.result().exitedProcesses,workerTargetsBefore:workerTargets(targetsBefore),workerTargetsAfter:workerTargets(targetsAfter),workerStoppedObserved:workerTargets(targetsBefore).length>0&&workerTargets(targetsAfter).length===0};
  console.log('QUIET',name,JSON.stringify(quietIdle));
  const resumeStart=performance.now();
  await page.reload();
  if(path){
    await page.evaluate(()=>{const probe=document.createElement('div');probe.id='rea-performance-protection-check';probe.className='ad-slot';probe.textContent='Fixture protection readiness check';document.body.append(probe)});
    await page.waitForFunction(()=>getComputedStyle(document.querySelector('#rea-performance-protection-check')).display==='none');
    await page.evaluate(()=>document.querySelector('#rea-performance-protection-check').remove());
  }
  await page.waitForTimeout(500);
  const resumeReadinessMs=performance.now()-resumeStart;
  const samples=[];
  for(let trial=0;trial<trials;trial++){
    // Alternate scenario order to reduce thermal/order bias within each variant.
    const scenarios=trial%2?['youtube-api','ad-heavy','churn','ordinary']:['ordinary','churn','ad-heavy','youtube-api'];
    for(const kind of scenarios){
      const token=`${name}-${trial}-${kind}`;adHits.set(token,0);
      const navigationStart=performance.now();
      await page.goto(`${kind==='youtube-api'?origins.youtube:origins.normal}/watch?kind=${kind}&trial=${trial}`);
      const navigationToLoadMs=performance.now()-navigationStart;
      await page.waitForTimeout(500);
      const before=metrics(await pageCDP.send('Performance.getMetrics'));const processBefore=await processSample(cdp);
      let peakRSS=processBefore.rssKiB;const processCPU=processCpuTracker(processBefore);let sampling=true;let samplingError;
      const sampler=(async()=>{while(sampling){await new Promise(ready=>setTimeout(ready,400));if(!sampling)break;try{const sample=await processSample(cdp);peakRSS=Math.max(peakRSS,sample.rssKiB);processCPU.observe(sample)}catch(error){samplingError=String(error)}}})();
      const started=performance.now();
      let fixture;let elapsedMs;
      try{
        fixture=await page.evaluate(({kind,token,ads})=>window.runBenchmark(kind,token,ads),{kind,token,ads:origins.ads});
        elapsedMs=performance.now()-started;
      }finally{
        sampling=false;await sampler;
      }
      const processAfter=await processSample(cdp);peakRSS=Math.max(peakRSS,processAfter.rssKiB);processCPU.observe(processAfter);
      const after=metrics(await pageCDP.send('Performance.getMetrics'));
      const sample={trial:trial+1,kind,navigationToLoadMs,elapsedMs,fixture,pageMetrics:metricDelta(before,after),pageJSHeapUsedMiB:after.JSHeapUsedSize/1048576,processCpuSeconds:processCPU.result().cpuSeconds,exitedProcesses:processCPU.result().exitedProcesses,peakProcessRSSMiB:peakRSS/1024,processCount:processAfter.processCount,adRequestsReachedServer:adHits.get(token),...(samplingError?{samplingError}:{})};
      assert(fixture.ordinaryText.length>0);
      if(kind==='ad-heavy'){
        assert.equal(sample.adRequestsReachedServer,path?0:40);
        assert.equal(fixture.adScriptsExecuted,path?0:40);
        assert(fixture.adSlots.every(display=>path?display==='none':display!=='none'),'Cosmetic protection differs from expected variant');
      }
      if(kind==='youtube-api'){assert.equal(fixture.adScriptsExecuted,100);assert.equal(fixture.playerResponsesWithAds,path?0:100,'Player JSON ad pruning differs from expected variant');}
      samples.push(sample);
      console.log('MEASURE',name,trial+1,kind,JSON.stringify({cpu:sample.processCpuSeconds,pageTask:sample.pageMetrics.TaskDuration,peakRSS:sample.peakProcessRSSMiB,p95:fixture.frameIntervalP95Ms}));
    }
  }
  const summary={};
  for(const kind of ['ordinary','churn','ad-heavy','youtube-api']){
    const selected=samples.filter(sample=>sample.kind===kind);
    summary[kind]={trials:selected.length,medianNavigationToLoadMs:median(selected.map(sample=>sample.navigationToLoadMs)),medianElapsedMs:median(selected.map(sample=>sample.elapsedMs)),medianProcessCpuSeconds:median(selected.map(sample=>sample.processCpuSeconds)),medianPageTaskSeconds:median(selected.map(sample=>sample.pageMetrics.TaskDuration)),medianPageScriptSeconds:median(selected.map(sample=>sample.pageMetrics.ScriptDuration)),medianPeakProcessRSSMiB:median(selected.map(sample=>sample.peakProcessRSSMiB)),medianPageJSHeapUsedMiB:median(selected.map(sample=>sample.pageJSHeapUsedMiB)),medianFrameIntervalP95Ms:median(selected.map(sample=>sample.fixture.frameIntervalP95Ms)),totalLongTasks:selected.reduce((sum,sample)=>sum+sample.fixture.longTaskCount,0)};
  }
  const result={name,browserVersion:browser.version(),...(provenance?{provenance}:{}),cold,idle,quietIdle,resumeReadinessMs,summary,samples};
  await pageCDP.detach();await cdp.detach();await context.close();context=undefined;
  return result;
}

try {
  for(const variant of [{name:'no-extension'},...baselinePath?[{name:'baseline',path:baselinePath}]:[],...baselineOnly?[]:[{name:'optimized',path:optimizedPath}]])reports.push(await createVariant(variant.name,variant.path));
} catch(error) {fatal=String(error.stack||error)}
finally {
  if(context)await context.close().catch(()=>undefined);
  await new Promise(ready=>server.close(ready));closed=true;
  await rm(temporary,{recursive:true,force:true});
  await mkdir(join(root,'test-results'),{recursive:true});
  const result={createdAt:new Date().toISOString(),completed:!fatal,method:{trialsPerScenario:trials,headless:true,fixture:'Local deterministic 1000-article page; 120 requestAnimationFrame steps per workflow; fixed DOM mutations and 40 ad scripts each performing 5ms busy work; YouTube API workflow 100 local player JSON responses. Default full protection and logging off. Custom fixture-only network and cosmetic rules identical across extension variants.',cpu:'CDP SystemInfo.getProcessInfo per-PID CPU-time deltas, accumulated at each 400ms sample and final endpoint. Processes created within a window contribute their reported CPU time. CPU after the last observation of an exited process is unmeasured, so totals may be lower bounds if exitedProcesses is nonzero. This list can omit subprocesses not exposed by CDP; not whole-device CPU.',memory:'Sum of macOS ps RSS for CDP-reported browser process IDs, sampled each 400ms; peak is a sampling estimate and shared pages can be counted more than once. Not physical unique RAM and not OS total browser family.',longTasks:'PerformanceObserver entries whose startTime is at or after the fixed workload start; startup entries are excluded. Observed callback delivery may omit a task not yet delivered at the final read.',pageMetrics:'CDP Performance metrics for measured page main target only; excludes extension worker and isolated-process costs, which are reflected in process totals where exposed.',cold:'Single fresh-profile launch/install/readiness timing per variant, separately reported. Extension cold value includes filter installation; no-extension launch value does not. Unmeasured peak memory during install.',warm:'Each scenario navigates same browser profile, settles 500ms, then executes fixed work; first navigation is warmed once. Scenario order reversed on alternate trials; variant order fixed.',idle:'One 3-second settled sample plus one 40-second truly quiet interval after UI closure. During the quiet interval no CDP polling, page evaluation or explicit worker CDP session/evaluation occurs. Playwright may internally auto-attach service workers and keep them awake, so this is automation-environment observation, not proof of natural suspension. Service-worker targets, their attached flags and process RSS are inspected only at endpoints; workerStoppedObserved reports actual target disappearance in this environment. Endpoint CPU can omit the final work of an exited process and is labelled a lower bound. Timing background noise and host load remain possible.',tokens:'No LLM tokens consumed by the measured extension workflow. Agent/tool token usage is unavailable and not inferred.',limits:'Synthetic local fixtures establish comparable workload costs and protection invariants, not a guarantee for all websites, low-end hardware, video playback, or every browser. No real browsing history accessed.'},variants:reports,cleanup:{temporaryProfilesRemoved:true,serverClosed:closed},...(fatal?{fatal}:{})};
  await writeFile(output,JSON.stringify(result,null,2));console.log('REPORT',output);
}
if(fatal)throw new Error(fatal);
