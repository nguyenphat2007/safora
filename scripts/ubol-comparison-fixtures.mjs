import { coverageClientScript, layoutVariants } from './web-coverage-fixtures.mjs';

export const COMMON_NETWORK_PROBES = Object.freeze([
  { name: 'advertising', url: 'http://adskeeper.com/comparison-probe.txt', expectedBlocked: true },
  { name: 'tracking', url: 'http://scorecardresearch.com/comparison-probe.txt', expectedBlocked: true },
  { name: 'vietnam', url: 'http://ads-cdn.fptplay.net/comparison-probe.txt', expectedBlocked: true },
]);

// Populated only with attributed rules from the pinned imported snapshots.
// Every URL is intercepted by the owned proxy; none is requested remotely.
export const SECURITY_PROBES = Object.freeze([
  { name: 'Badware generic subresource', url: 'http://flexytalk.net/comparison-probe.txt', expected: { baseline: false, upgraded: true, ubol: true }, source: { path: 'src/filters/ubol/badware.txt', line: 36, rule: '||flexytalk.net^' }, controls: [{ name: 'Badware hostname boundary', url: 'http://flexytalk.net.safe.comparison.example.test/comparison-probe.txt' }] },
  { name: 'Badware all-types overlap', url: 'http://buzzadnetwork.com/comparison-probe.txt', expected: { baseline: true, upgraded: true, ubol: true }, source: { path: 'src/filters/ubol/badware.txt', line: 202, rule: '||buzzadnetwork.com^$all' }, controls: [{ name: 'Badware all-types hostname boundary', url: 'http://buzzadnetwork.com.safe.comparison.example.test/comparison-probe.txt' }] },
  { name: 'URLhaus host 02teste', url: 'http://02teste.cc/comparison-probe.txt', expected: { baseline: false, upgraded: true, ubol: true }, source: { path: 'src/filters/ubol/urlhaus-filter-hosts.txt', line: 8, rule: '0.0.0.0 02teste.cc' }, controls: [{ name: 'URLhaus hostname boundary 02teste', url: 'http://02teste.cc.safe.comparison.example.test/comparison-probe.txt' }] },
  { name: 'URLhaus host 03teste', url: 'http://03teste.com/comparison-probe.txt', expected: { baseline: false, upgraded: true, ubol: true }, source: { path: 'src/filters/ubol/urlhaus-filter-hosts.txt', line: 10, rule: '0.0.0.0 03teste.com' }, controls: [{ name: 'URLhaus hostname boundary 03teste', url: 'http://03teste.com.safe.comparison.example.test/comparison-probe.txt' }] },
]);

export const SAFE_NAVIGATION_CONTROL = Object.freeze({ source: 'http://service.toss.im/', target: 'http://toss.onelink.me/comparison-probe.txt', explanation: 'Locally served benign control for the Badware document exception; source/target names do not contact the public sites.' });

export const COMPARISON_LAYOUTS = Object.freeze(layoutVariants.map(layout => ({
  ...layout, host: `${layout.kind}.comparison.example.test`,
})));
export const PERFORMANCE_LAYOUTS = Object.freeze(COMPARISON_LAYOUTS.filter(layout => layout.kind !== 'forum'));
export const COMMON_AD_SELECTOR = '.ad-banner-300';

export function renderComparisonFixture(layout, { childUrl, rows = 1000 } = {}) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Controlled ${layout.kind} comparison</title>
<style>body{font:16px system-ui;margin:20px;max-width:1100px}article,section,nav,form{margin:8px 0}.ad-banner-300{display:block;min-height:40px;background:#fdd}.ordinary-row{display:block;padding:2px;border-bottom:1px solid #ddd}video{width:320px;height:90px;background:#222}iframe{width:600px;height:240px}#ordinary-control{display:block;min-height:25px}</style>
</head><body><nav id="ordinary-nav">Ordinary navigation</nav><main id="ordinary-control">${layout.main}</main>
<img id="ordinary-image" src="/ordinary.svg" width="20" height="20" alt="Ordinary local image">
<div class="ad-banner-300" id="common-ad">Known common cosmetic ad fixture</div>
<div id="similar-ad-name" class="editorial-banner-300">Ordinary similarly named content</div>
${childUrl ? `<iframe id="comparison-child" src="${childUrl}"></iframe>` : ''}
<section id="comparison-feed"></section><script>${coverageClientScript}
const feed=document.querySelector('#comparison-feed');const fragment=document.createDocumentFragment();
for(let index=0;index<${rows};index++){const row=document.createElement('article');row.className='ordinary-row';row.textContent='Ordinary article '+index;fragment.append(row)}feed.append(fragment);
window.comparisonReady=true;
</script></body></html>`;
}

export async function runComparisonWorkload(page) {
  return page.evaluate(async () => {
    const feed = document.querySelector('#comparison-feed');
    const longTasks = [];
    const observer = new PerformanceObserver(list => longTasks.push(...list.getEntries().map(item => ({ start: item.startTime, duration: item.duration }))));
    observer.observe({ type: 'longtask', buffered: true });
    const start = performance.now(); let previous = start; const intervals = [];
    for (let frame = 0; frame < 120; frame++) {
      await new Promise(requestAnimationFrame);
      const now = performance.now(); intervals.push(now - previous); previous = now;
      const fragment = document.createDocumentFragment();
      for (let index = 0; index < 20; index++) {
        const row = document.createElement('article'); row.className = 'ordinary-row'; row.textContent = `Article ${frame}/${index}`; fragment.append(row);
      }
      feed.append(fragment);
      if (frame % 10 === 0) {
        const ad = document.createElement('div'); ad.className = 'ad-banner-300'; ad.textContent = 'Dynamic common ad'; feed.append(ad);
        history.replaceState({}, '', `/route-${frame}`);
      }
      while (feed.children.length > 1200) feed.firstElementChild.remove();
    }
    await new Promise(resolve => setTimeout(resolve, 250)); observer.disconnect();
    const sorted = [...intervals].sort((a, b) => a - b);
    const tasks = longTasks.filter(item => item.start >= start);
    return {
      frames: intervals.length, elapsedMs: performance.now() - start,
      p95FrameIntervalMs: sorted[Math.floor(sorted.length * .95)],
      longTaskCount: tasks.length, longTaskMs: tasks.reduce((sum, item) => sum + item.duration, 0),
      rows: feed.querySelectorAll('.ordinary-row').length,
      ordinaryVisible: [...feed.querySelectorAll('.ordinary-row')].every(node => getComputedStyle(node).display !== 'none' && node.getBoundingClientRect().height > 0),
      targetCount: document.querySelectorAll('.ad-banner-300').length,
      allAdsHidden: [...document.querySelectorAll('.ad-banner-300')].every(node => getComputedStyle(node).display === 'none'),
    };
  });
}
