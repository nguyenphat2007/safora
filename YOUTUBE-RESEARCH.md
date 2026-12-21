# YouTube filtering investigation

Investigated on 23 October 2026 against the installed extension and current first-party source repositories. This document records source evidence and implementation requirements; it does not establish successful live YouTube ad removal for every account, geography, or experiment. REA binary decompilation is unnecessary for these findings because the relevant AdGuard and uBlock implementations are public source.

## What the installed snapshot already has

The extension uses `@adguard/tswebextension@6.0.1`, `@adguard/scriptlets@2.5.1`, and `@adguard/dnr-rulesets@5.0.20261013160024`. Direct inspection of the packaged `ruleset_2` filter text found substantially more than domain blocking:

| Packaged filter-text lines | Mechanism observed |
| --- | --- |
| 41238–41241 | Constants guarding initial player-response `adPlacements`, `adSlots`, and `playerAds` |
| 41258–41261 | Conditional JSON pruning and XHR/fetch response pruning |
| 41269 | Propagation of wrapped `fetch` and `Request` to newly appended blank iframes |
| 41271–41272 | A narrowly matched timeout adjustment and SSAP segment handling |
| 41281–41282 | Adaptive player-request strategies and recovery from corresponding player errors |
| 41284 | Fake-buffering handling |
| 41289 | Shorts ad-entry pruning |
| 41291–41292 | Player-response JSON/outbound-object handling |
| 41295–41297 | Sponsored feed-entry pruning |

These line numbers refer to the uncompressed filter text retained in the installed package metadata, not to generated DNR JSON lines. The build already calls `TsWebExtension.setLocalScriptRules()` with the package's precompiled JavaScript functions. The [official AdGuard MV3 local-script design](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/adguard-api-mv3/README.md#local-script-rules-for-mv3) requires locally approved script text/functions; copying arbitrary new JavaScript filter text without updating that table is insufficient.

The current [AdGuard Base filter's specific section](https://github.com/AdguardTeam/AdguardFilters/blob/master/BaseFilter/sections/specific.txt#L967) contains the same core mechanisms around lines 967–1059, including newer compatibility additions. GitHub file blob SHA observed: `ac50634fc4d52c70dbaaf3d11c46aaeb03f3a3de`. The connector could not return this file's contents because its size exceeds 1 MiB; the raw first-party file was therefore read directly for inspection. This is an October 23 observation of an October 13 installed snapshot, not evidence that the whole installed filter set has been refreshed.

**Inference:** the first improvement should be to prove execution timing and the complete approved JavaScript path on YouTube, then close a demonstrated gap. Adding a second unrelated broad interception layer can duplicate existing wrappers and create playback failures.

## What current uBlock source adds and why a data-only updater misses it

The current [uAssets main filter](https://github.com/uBlockOrigin/uAssets/blob/master/filters/filters.txt#L12) combines initial-player constants, trusted XHR/fetch replacement, Shorts sequence filtering, and targeted network rules. Its `!#if !cap_html_filtering` branch selects scriptlet-based response handling for engines without HTML/body filtering. The alternate `$replace` branch requires a capability that Chrome DNR does not supply.

The current [uAssets Quick fixes](https://github.com/uBlockOrigin/uAssets/blob/master/filters/quick-fixes.txt#L17), file blob SHA `4bb5aa3c948a979d3682b7207cd15ff15122517d`, additionally contains:

- A large node-text replacement associated with YouTube's `serverContract`/`ytcsi` initialization.
- Trusted inbound-object editing of selected player-request fields and adaptive player recovery.
- Player/playlist response JSON pruning and trusted replacements.
- Prevention of acquiring pristine native methods through appended frames.
- Shorts ad-entry pruning and targeted cosmetic/network corrections.

The installed extension's runtime updater deliberately drops remote scriptlet rules and arbitrary JavaScript. Consequently it can apply compatible network/CSS corrections from this feed, but cannot claim that its live-update feature keeps the current YouTube executable fixes in sync. This is an observed application boundary, not a defect in uAssets.

Do not copy commented-out rules or activate every conditional branch. Examples in these source files explicitly distinguish MV3, Firefox, HTML-filtering, TV, Music, DRM licensing, and other playback contexts. AdGuard comments specifically exclude `get_drm_license` from player-response pruning to protect ad-supported licensed movies, and warn that some replacements break logged-in YouTube Music or TV. Preserve these restrictions.

## Execution timing and Manifest V3 constraints

[Chrome content-script documentation](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts) distinguishes the isolated extension world from the page world and documents static/dynamic declarations and `document_start`. Page-side player-response assignments and cached native `fetch`/XHR references must be intercepted in the page world early enough to affect those operations. Installed AdGuard code uses `chrome.scripting.executeScript({ world: 'MAIN', injectImmediately: true, ... })` for approved functions after matching them. That call requests immediate execution; it does not turn an asynchronous matching round trip into a statically registered script running before every page script.

**Implementation requirement:** test a script in the very first HTML parser block, not only scripts injected after navigation or `DOMContentLoaded`. A persistent, locally bundled MAIN-world `document_start` layer scoped to YouTube can close an observed cold-start timing gap, provided its enable/disable registration follows user settings and the allowlist. Test service-worker suspension as well as a warm worker. Avoid duplicating the engine's patches unless a specific operation has been proven to escape them.

[Chrome DNR](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest) supports block, redirect, allow, scheme upgrade, and header modification. It does not provide an action that rewrites arbitrary player-response bodies. An indiscriminate block on `googlevideo.com` would also match content delivery; the maintained source instead targets particular request patterns. The extension should preserve content media, subtitles, live streams, seeks, playlists, embeds, DRM, and Premium sessions while removing ad-specific data.

[Chrome's remote-code requirements](https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code) distinguish executable JavaScript/WASM from data such as JSON/CSS. Bundle reviewed executable logic and scriptlet arguments with the extension. Do not interpret downloaded replacement strings as new code through `eval`, `Function`, remote `<script>` tags, or an implicit userScripts bypass. The current project intentionally does not request `userScripts`; adding that permission is not a general substitute for reviewed packaged functionality.

## Concrete verification and delivery criteria

1. Add deterministic browser fixtures at YouTube hostnames that assign initial player data in the first parser script; assert ad fields are removed before the fixture reads them while video and streaming metadata survive.
2. Cover fetch and XHR responses for supported player, playlist, and Shorts paths. Exercise text/JSON response modes and assert unrelated API responses and DRM-license responses remain unchanged.
3. Exercise nested and dynamically appended blank frames, SPA navigation to a second video, and repeated execution without accumulating observers or wrappers.
4. Verify protection off, ad-filter group off, and host/parent-host allowlisting restore original behavior on the next document load. MAIN-world scripts cannot use privileged extension APIs directly; any bridge must not accept website-originated settings mutations.
5. Run first-party packaged-script matching/injection tests with the actual engine; an isolated unit test of a handwritten pruner does not prove native rules execute.
6. Separately attempt public YouTube playback with the built extension in a clean, non-Premium browser context. Record whether ads were actually offered, played, and removed; absence of an ad is not proof of blocking. Logged-out, logged-in, Shorts, Music, TV/embeds, and experimental server-side ad delivery are separate coverage claims.
7. Report deterministic fixture results separately from live playback results and network access restrictions. A successful fixture establishes the mechanism; it does not establish universal YouTube effectiveness.

The [uAssets README](https://github.com/uBlockOrigin/uAssets#readme) identifies its maintained scope as uBlock Origin and uBlock Origin Lite and includes video ads/anti-blocker fixes. Its maintained filters and AdGuard's own source provide the correct starting evidence. They do not support a permanent 100% blocking promise.

## Implementation verification after the investigation

The version 1.2.0 build passed eleven focused Chromium 147 scenarios in `scripts/youtube-browser-test.mjs`. These cover first-parser behavior on desktop/apex/mobile YouTube, complete preservation of ordinary streaming/playability/video metadata, SPA replacement responses, the actual native engine's fetch and JSON-XHR pruning, unrelated domains, startup-layer exclusions for Music/TV, ad-group/global switches, parent-domain allowlisting, an embedded YouTube frame beneath an allowlisted parent, and the first navigation after a full browser restart before opening extension UI. The machine-readable result is `test-results/youtube-browser-report.json`.

The restart test installs the extension once with DevTools `Extensions.loadUnpacked` inside a disposable browser profile, verifies its Chromium installation location is `UNPACKED` (`4`), then relaunches the profile without reinstalling the extension. Repeating command-line `--load-extension` in each browser process instead reloads a command-line extension and invalidates the test of persisted dynamic script registration. The strict first-parser assertion was preserved while correcting that test setup. DevTools' unsafe extension-debugging flag is used only on the disposable test browser; users loading the build normally do not require it.

These deterministic fixtures establish the implementation mechanisms and settings behavior. They remain separate from observed live-ad delivery and removal on actual public YouTube sessions.
