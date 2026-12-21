# Source and license notices

REA Privacy Guard extension uses GPL-3.0-only AdGuard libraries. The extension package is distributed under GPL-3.0-only; see LICENSE. The original REA repository and its own MIT license remain unchanged. This is an independent extension and is not an official AdGuard product.

| Component | Version / source | License |
|---|---|---|
| AdGuard TsWebExtension | 8.0.1 | GPL-3.0-only |
| AdGuard tsurlfilter | 7.0.1 | GPL-3.0-only |
| AdGuard DNR converter | 3.0.1 | GPL-3.0-only |
| AdGuard DNR rulesets | 7.0.20261215195542; official filter text/source maps retained in assets | GPL-3.0-only; individual filter notices retained |
| AdGuard Extended CSS | 2.3.0 | GPL-3.0 |
| AdGuard Scriptlets | 3.0.1 | GPL-3.0 |
| AdGuard AGTree | 5.0.1 | MIT |
| ABPVN list | packaged filter214; https://github.com/abpvn/abpvn | GPL-3.0; source notices in filter metadata |
| uBlock Origin/uAssets Quick fixes | https://github.com/uBlockOrigin/uAssets/blob/master/filters/quick-fixes.txt | GPL-3.0; raw source metadata retained locally |

Build output includes `licenses/npm-dependencies.json`, available package license texts, source URLs and preserved filter metadata. The build migrates serialized metadata through the official converter 3 API; it does not replace network conditions/actions or manufacture upstream authorship. Upstream artifact hash and generated artifact hash are separate provenance fields. The metadata source-map lookup/roundtrip is verified during build.

Runtime updates accept a restricted network/CSS subset. JavaScript, remote scriptlets and unsupported body modifications are not installed from downloaded text. SHA-256 identifies content; it is not a publisher signature. Bundled executable code changes require a new extension build.

When distributing binaries, provide matching extension source, pinned package/lockfiles and build scripts under the applicable licenses. Do not present the extension as AdGuard or use their logo/brand as your own.
