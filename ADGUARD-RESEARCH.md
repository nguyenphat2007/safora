# AdGuard engine integration research

The original source investigation was performed on 23 October 2026. Safora 1.16.0 refreshed the installed packages on 20 December 2026. This is a source and package investigation, not a claim that live YouTube advertising or every anti-adblock implementation has been defeated. The target is the existing TypeScript/Rolldown `Safora`; REA's CLI/MCP code is not an ad-blocking engine.

## Finding and implementation direction

The highest-confidence route to much broader coverage is to reuse AdGuard's maintained MV3 engine, precompiled network lists, Extended CSS and scriptlet library, rather than extend the small handwritten rule compiler. AdGuard publishes these as layers in its [official TypeScript monorepo](https://github.com/AdguardTeam/tsurlfilter): `tsurlfilter` for rule parsing/matching, `tswebextension` for browser integration, `dnr-converter` for DNR conversion and `dnr-rulesets` for packaged filter assets. This is the same family of components used by AdGuard's extension; using the components alone does not establish product parity.

Prefer direct `@adguard/tswebextension/mv3` integration for this application. The higher-level `@adguard/api-mv3` wrapper has a narrower configuration surface: its implementation supplies `customFilters: []`, disables declarative logging, fixes some assistant/stealth settings and returns the applied configuration rather than detailed dynamic conversion results. It throws on static enable errors but only logs dynamic conversion errors/limitations. See the [wrapper implementation](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/adguard-api-mv3/src/background/main.ts).

## Package identity verified locally

The following versions are the package manifests used by Safora 1.16.0. The `api-mv3` wrapper was examined and then removed; the final extension uses TsWebExtension directly. The final dependency set is recorded in `package.json` and its lockfile.

| Package | Installed version | Manifest license |
| --- | --- | --- |
| `@adguard/tswebextension` | `8.0.1` | `GPL-3.0-only` |
| `@adguard/tsurlfilter` | `7.0.1` | `GPL-3.0-only` |
| `@adguard/api-mv3` — examined, subsequently removed | `3.0.0` | `GPL-3.0-only` |
| `@adguard/dnr-converter` | `3.0.1` | `GPL-3.0-only` |
| `@adguard/dnr-rulesets` | `7.0.20261215195542` | `GPL-3.0-only` |
| `@adguard/scriptlets` | `3.0.1` | `GPL-3.0` |
| `@adguard/extended-css` | `2.3.0` | `GPL-3.0` |
| `@adguard/agtree` | `5.0.1` | `MIT` |

Public source package manifests are available under [packages/](https://github.com/AdguardTeam/tsurlfilter/tree/master/packages); the root mirror does not necessarily include npm release version fields. REA's existing MIT license does not replace dependency licenses. Retain REA's license, dependency copyright/license notices and corresponding source information when distributing the extension. Assess GPL obligations for the combined distributable before publication; this is a dependency finding, not legal advice.

## Concrete integration boundaries

1. Keep TypeScript/Rolldown and the existing popup/options data model. Replace network/cosmetic ownership with one `TsWebExtension` instance in the service worker. Import the MV3 entry point, call `initStorage()`, then `start(configuration)` on worker initialization. Route messages bearing AdGuard's `MESSAGE_HANDLER_NAME` to `engine.getMessageHandler()` and retain the application's message channel for its UI. Use a single initialization promise so concurrent popup/content requests do not construct competing engines. The [official example initialization](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/examples/tswebextension-mv3/extension/src/background/init.ts) demonstrates this lifecycle.
2. Bundle an early content-script entry importing `@adguard/tswebextension/mv3/content-script`, with `document_start`, all frames and the required blank-frame matching. Bundle `@adguard/tswebextension/assistant-inject` separately if using AdGuard Assistant. Package optional GPC/referrer scripts only when those features are enabled. Relevant public exports and side effects are documented in the [TSWebExtension README](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/tswebextension/README.md).
3. `AssetsLoader.load()` from `@adguard/dnr-rulesets` copies prebuilt local package assets by default; `latestFilters: true` downloads raw lists instead. Retain metadata (`ruleset_0`), selected DNR rulesets and `local_script_rules.js`. The [asset documentation](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/dnr-rulesets/README.md) describes these APIs and directory layout. This project's pipeline selects only the ten needed source assets directly: importing the complete `dnr-rulesets` build API also initializes an unrelated older converter/WASM CLI which failed on this workspace's non-ASCII environment. Resource paths follow the exact documented `ruleset_<id>/ruleset_<id>.json` convention.
4. Set `filtersPath`, `rulesetsPath`, `staticFiltersIds`, `customFilters`, `userrules`, `allowlist` and settings explicitly. Convert user/custom text through `FilterList`, retaining both `getContent()` and `getConversionData()`. Original-to-converted rule mapping matters for filter diagnostics. Reference the [official configuration example](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/examples/tswebextension-mv3/scripts/constants.ts), then verify against installed type declarations.
5. Inspect every `start()` and `configure()` result. `staticFiltersStatus.errors`, `dynamicRules.errors` and `dynamicRules.limitations` report failures that do not necessarily throw. Show actionable failures in Settings and avoid claiming that truncated rules are active. This behavior is explicitly documented in [MV3 error handling](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/tswebextension/README.md#configure).
6. Package redirect resources locally and declare them web-accessible. With AdGuard's prebuilt rulesets the expected resource prefix is `/web-accessible-resources/redirects`; custom-generated rules must use their actual packaged prefix. AdGuard's [MV3 API documentation](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/adguard-api-mv3/README.md#required-declarativenetrequest-api-assets) calls out this requirement.

## Filter selections

Use the published [Chromium MV3 inventory](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/dnr-rulesets/FILTERS.md), checking included package assets rather than assuming every classic filter is available.

| UI group | Recommended IDs | Purpose |
| --- | --- | --- |
| Ads | `2` | AdGuard Base |
| Privacy | `3`, optionally `17` | Tracking Protection and URL Tracking |
| Social/annoyances | `4`, `18`, `19`, `20`, `21`, `22` | Social media, cookies, popups, app banners, other annoyances, widgets |
| Vietnamese | `214` | ABPVN List |

ABPVN is **214**, not 216. Its [official registry metadata](https://github.com/AdguardTeam/FiltersRegistry/blob/master/filters/ThirdParty/filter_214_ABPVNList/metadata.json) marks it recommended, Vietnamese, high trust, with upstream `https://raw.githubusercontent.com/abpvn/abpvn/master/filter/abpvn_adguard.txt`. The old [Fanboy Vietnamese list 226](https://github.com/AdguardTeam/FiltersRegistry/blob/master/filters/ThirdParty/filter_226_FanboyVietnamese/metadata.json) is disabled/obsolete and excluded from Chromium MV3. Do not substitute it.

Text/metadata endpoints include `https://filters.adtidy.org/extension/chromium-mv3/filters.json` and platform-specific `filters/<id>.txt` URLs. The canonical registry also rehosts third-party lists and has explicit trust levels; see [FiltersRegistry](https://github.com/AdguardTeam/FiltersRegistry). **AdGuard's API README explicitly restricts direct use of `filters.adtidy.org` to testing and directs production users to host their own copies.** Bundled snapshots can be refreshed at build time; a production update service needs an owned mirror. Do not silently ship an indefinite production dependency on AdGuard's testing endpoint.

Two tempting IDs are wrong for the requested product: [filter 10](https://github.com/AdguardTeam/FiltersRegistry/blob/master/filters/filter_10_Useful/metadata.json) unblocks search advertising/self-promotion and is not an anti-adblock filter; [filter 24 Quick Fixes](https://github.com/AdguardTeam/FiltersRegistry/blob/master/filters/filter_24_QuickFixes/metadata.json) is currently obsolete and disabled. Do not present either as a live anti-adblock subscription. A maintained independent data source to investigate is [uBlock Origin's Quick fixes](https://github.com/uBlockOrigin/uAssets/blob/master/filters/quick-fixes.txt); its syntax still needs conversion, trust filtering and runtime validation with this engine.

## Installed snapshot compatibility repair in the earlier integration

The earlier `dnr-rulesets@5.0.20261013160024` integration depended on converter 1.x while the installed `tswebextension@6.0.1` used converter 2.x. Its packaged assets used a single old-style object containing `metadata`, `lazyMetadata` and `filterContent`, so the build migrated them to the compact format. Safora 1.16.0 now uses the `dnr-rulesets@7.0.20261215195542` and converter `3.0.1` pair directly, with the same validator and source-map checks retained.

The build pipeline uses the official converter 2.x APIs to validate the old envelope with `RulesetWithSourceMap.fromCompact()`, load its existing source maps/rules, and emit the current format via `serializeCompact()`. It retains ordinary network rule IDs and the full source filter text. It then regenerates `ruleset_0` with `MetadataRuleset` and current MD5 checksums, and records both upstream and generated SHA-256 digests. The validator reads the result through `parseCompactRuleset()`, resolves source-rule examples, verifies DNR counts/checksums and enforces the 65,536-byte metadata bound. This is an explicit artifact-format migration; it does not claim the October 13 snapshot is newly downloaded October 23 filter data.

## Safe update design

There are two update tracks:

- **Packaged static track:** refresh the pinned `dnr-rulesets` snapshot, rebuild and distribute an extension update. Chrome can enable/disable packaged static rules but cannot replace their file contents through the static DNR API. Persist UI selections and reapply them after extension upgrades; Chrome resets enabled static state from the manifest on upgrade. See [static rule management](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest#enable_and_disable_static_rules_and_rulesets).
- **Runtime data track:** a bounded application-owned updater can fetch allowlisted HTTPS filter data from an owned mirror, cache a last-good snapshot, validate/convert it, and apply cosmetic changes and a quota-bounded dynamic network overlay. Use `chrome.alarms`, explicit time/byte limits, retry/backoff and atomic commit/rollback; preserve user rules and allowlist capacity. Report stale snapshots, rejected rules and exhausted limits. This is a design recommendation, not an existing automatic-update capability proven in the installed wrapper.

Despite the monorepo's broad high-level overview, inspection of installed `@adguard/api-mv3@3.0.0` found no public downloader, alarm scheduler or update method. Its `start/configure` build an engine configuration from local assets and rules. Therefore do not claim that merely importing this wrapper implements automatic subscriptions. Its public implementation is [main.ts](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/adguard-api-mv3/src/background/main.ts).

Download **data**, not new executable JavaScript. Bundle the scriptlet implementations and preverified JS rules at build time. AdGuard supports the `local_script_rules.js` approval table; unapproved raw script rules are discarded without explicit userScripts support. See [local-script rules](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/adguard-api-mv3/README.md#local-script-rules-for-mv3). Chrome requires extension code to be bundled locally; JSON/CSS data and executable remotely hosted JavaScript have different treatment in its [remote-code policy](https://developer.chrome.com/docs/extensions/develop/migrate/remote-hosted-code).

Source inspection of uAssets Quick fixes found both environment-specific conditional directives and scriptlet arguments containing replacement JavaScript programs. A scriptlet name allowlist alone is insufficient for a data-only update policy. The conservative runtime subscription boundary is network and cosmetic data; new executable/scriptlet code belongs in a reviewed packaged build. Unsupported/preprocessor-dependent entries must be explicitly rejected or interpreted with the correct MV3 environment, not silently concatenated into user rules. Also, `tswebextension@6.0.1`'s engine excludes remote-filter cosmetic lists unless userScripts is enabled; sanitized data-only updates must follow an application-owned supported rules path rather than assuming `customFilters` always applies cosmetic updates.

## Converter and browser constraints

Current conversion uses `FilterConverter` and `Filter` from `@adguard/dnr-converter`; older references to `@adguard/tsurlfilter/es/declarative-converter` are obsolete for this installed major. See [migration guide](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/dnr-converter/MIGRATION.md).

`converter.convert(filters, options)` returns rulesets, `errors` and `limitations`. Options include `resourcesPath`, `maxNumberOfRules`, `maxNumberOfUnsafeRules`, `maxNumberOfRegexpRules`, `combine` and `withSourceMap`. Advanced source maps retain source filters and support `computeRulesToDisable()` for dynamic `$badfilter` against static rules. Read the [converter contract](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/dnr-converter/README.md); simply dropping lines that a handcrafted parser does not understand loses important exception semantics.

The converter documents unsupported or limited modifiers, including response-body transformations (`$replace`, `$jsonprune`, `$xmlprune`, `$hls`), `$popup`, `$redirect-rule`, domain regex restrictions and partial `$badfilter` support. Full syntax support is impossible to promise using DNR alone. Extended CSS and the [Scriptlets library](https://github.com/AdguardTeam/Scriptlets) cover a different layer; they do not make arbitrary response rewriting possible.

Current Chrome guarantees at least 30,000 static rules, permits up to 100 packaged/50 enabled static sets, 30,000 total safe-capable dynamic rules with a 5,000 unsafe subset, 5,000 session rules and 1,000 regex rules per rule type. Available static capacity depends on other installed extensions; query it at runtime. Regex complexity also has a compiled-size bound. These numbers and their browser-version conditions are in the [DNR reference](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest#rule_limits). Prefer the browser's runtime constants/capacity and engine diagnostics to assuming all selections fit.

`onRuleMatchedDebug` supplies precise match events only to unpacked extensions with feedback permission. Store builds cannot promise the same exact log through that event. AdGuard's API `onRequestBlocked` uses `webRequest` and exposes **assumed** rule attribution; duplicate events require request-ID deduplication. See [AdGuard request logger](https://github.com/AdguardTeam/tsurlfilter/blob/master/packages/adguard-api-mv3/README.md#adguardapionrequestblocked). Label inferred attribution accordingly.

## Acceptance evidence required for parity claims

Build/lint/type checks establish artifact validity, not advertising coverage. Validate actual network blocking, exceptions, Extended CSS, scriptlet execution in MAIN world before page scripts, redirects, frame scope, allowlist transitions, service-worker restart, upgrade migration and failed-update rollback with controlled browser fixtures. Then compare equivalent configurations against the official AdGuard MV3 extension on representative Vietnamese sites and YouTube variations. Record URLs/date/browser, ads that remain, breakage and CPU/memory measurements.

YouTube and anti-adblock behavior changes over time. Reusing official engine/list updates reduces the maintenance gap; it does not prove universal blocking or parity without this comparative runtime evidence. No live YouTube success, Edge/Brave compatibility benchmark or resource-consumption guarantee is established by this research document.
