// Controlled reconstruction of the right-rail ad markup observed at
// https://baodautu.vn/ on 2026-10-26. No publisher script, remote image,
// real ad click, account flow, or upstream network request is executed.
export const BAODAUTU_HOST = 'baodautu.vn';
export const BAODAUTU_RULE = 'baodautu.vn###ads_share_right1';
export const BAODAUTU_TARGET = '#ads_share_right1';
export const BAODAUTU_CONTROLS = Object.freeze([
  '#ordinary-article', '#ordinary-image', '#ordinary-navigation',
  '#ads_share_right1-note', '#ads_share_right2', '#ads_share_vip',
]);

export function renderBaodautuFixture({ includeTarget = true } = {}) {
  const target = `<div class="ads align-center"><ul id="ads_share_right1" class="innerfade" data-fixture-ad>
<a href="/views_ads/970/"><img src="/creative.svg" alt="Controlled 300 by 250 ad fixture" width="300" height="250"></a>
</ul></div>`;
  return `<!doctype html><html lang="vi"><head><meta charset="utf-8"><title>Safora Báo Đầu tư fixture</title>
<style>body{font:16px system-ui;margin:24px}ul{display:block;min-height:32px;padding:12px;border:1px solid #888}article,nav{display:block;margin:12px 0}img{display:block}.ad-banner-300{min-height:40px}</style>
</head><body><nav id="ordinary-navigation">Ordinary navigation</nav><main>
<article id="ordinary-article"><h1>Ordinary editorial story</h1><p>Legitimate article and related content.</p></article>
<div id="ads_share_right1-note">Ordinary similar identifier with editorial text</div>
<ul id="ads_share_right2"><li>Ordinary synthetic near-match</li></ul>
<div id="ads_share_vip">Publisher message outside the right-rail ad slot</div>
<img id="ordinary-image" src="/ordinary.svg" width="20" height="20" alt="Ordinary image">
${includeTarget ? target : ''}<div class="ad-banner-300">Existing Base readiness marker</div>
</main><script>window.fixtureReady=true</script></body></html>`;
}

export function dynamicBaodautuTarget() {
  return `<div class="ads align-center"><ul id="ads_share_right1" class="innerfade" data-fixture-ad>
<a href="/views_ads/976/"><img src="/creative.svg" alt="Controlled replacement ad fixture" width="300" height="250"></a>
</ul></div>`;
}
