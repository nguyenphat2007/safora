# Khảo sát nền tảng và kiến trúc extension

## Vị trí hiện tại từ 1.5.2

Dự án hiện nằm độc lập trong `Adblock/Safora/`, cùng cấp với checkout `rea/`. Nguồn, public, scripts, package/lockfile, node_modules, dist, test-results và tài liệu đều được chuyển nguyên vẹn. Build đọc giấy phép từ `Safora/LICENSE` và `Safora/licenses/REA-MIT.txt`; không phụ thuộc tệp bên REA. Các npm alias mở rộng được gỡ khỏi package REA. Những phần khảo sát và đường dẫn `browser-extension/` bên dưới ghi lại cấu trúc trước khi tách.

Logo Safora là SVG chữ S trắng trên nền đỏ; build parse SVG rect/polygon có kiểm tra để tạo PNG icon đồng nhất, không dùng font hoặc tải ảnh ngoài. Màu theme dùng token `--accent*`; tên product thay ở manifest/title/brand/badge, còn các ID nội bộ lưu trữ và đăng ký vẫn giữ để tránh thay đổi vòng đời không liên quan.


## Khảo sát REA gốc

Khảo sát tại commit REA `f850b7c89`, phiên bản `6.7.0`: các nhánh thư mục, package/scripts/tsconfig/Turbo, entrypoint CLI/MCP, bản đồ kiến trúc và boundary browser. Đây không phải tuyên bố đã kiểm định từng dòng của 2.755 file `src`, 436 file scripts hoặc 33 bridge.

| Thành phần REA gốc | Quan sát từ source | Quyết định kế thừa |
|---|---|---|
| `package.json`, lockfile, `.nvmrc` | Node/npm, TS 7.0.2, Rolldown 1.2.12, Oxlint, Vitest, Turbo | Giữ build/version gốc; extension dùng TS/Rolldown/Oxlint tương ứng trong package/lockfile riêng |
| `scripts/rea.mjs`, `src/cli.ts`, `src/cli/` | Dispatcher/lệnh one-shot chạy Node | Giữ nguyên; không bundle filesystem/process vào browser |
| `src/main.ts`, `src/main/`, `src/server/` | MCP stdio/HTTP, schema/tool registry, vòng đời server | Giữ nguyên; không phải service worker |
| `src/composition/`, `src/application/`, `src/domain/`, `src/contracts/` | Composition, workflow phân tích, evidence, hợp đồng | Kế thừa phân tách trách nhiệm; không coi binary analysis là lọc quảng cáo |
| `src/browser/`, `src/electron/`, `src/inspector/` | CDP/Playwright/V8 quan sát từ host | Không phải content script hoặc browser extension sản phẩm |
| `src/javascript/`, `src/artifacts/`, `src/providers/` và module định dạng | Phân tích JS/artifact/provider | Giữ nguyên, không bundle vào extension |
| `bridge/`, `native/`, `third_party/` | Native/helper/provider và notices | Không cần cho extension, không thay đổi |
| `tests/`, `experiments/` | Kiểm chứng engine/lifecycle REA | Giữ nguyên; test extension ở package mới |
| `docs/`, `website/`, `.github/`, `.husky/` | Tài liệu/site/CI/development | Giữ nguyên |
| Manifest/background/content/filter/popup/options sản phẩm | Không có trong phạm vi source trước khi thêm package | Bổ sung trong `browser-extension/` |

Không dùng REA readiness/decompile để khảo sát source đầy đủ. Skill `reverse-engineer-anything` quy định dùng công cụ repository bình thường cho trường hợp này. Các nhận định trên là quan sát source, không phải runtime/decompile REA.

## Quyết định nâng cấp engine

Thay compiler ABP tối giản và catalog khởi đầu bằng **TsWebExtension 8.0.1 trực tiếp**, cùng `tsurlfilter 7.0.1`, `agtree 5.0.1`, `dnr-converter 3.0.1` và snapshot `dnr-rulesets 7.0.20261215195542` đã khóa. TsWebExtension sở hữu chuyển đổi bộ lọc, DNR/allowlist, CSS/Extended CSS, scriptlet và redirect. Lớp YouTube riêng đóng cuộc đua dữ liệu khởi tạo và đọc phản hồi API sớm; không chuyển đổi bộ lọc hoặc lặp lại các Proxy fetch/JSON/SSAP của engine. Background Safora quản lý UI, settings, update và thống kê; không duy trì engine lọc thứ hai.

Snapshot gồm 10 nguồn: AdGuard Base, Tracking Protection, URL Tracking, Social Media, Cookie Notices, Popups, Mobile App Banners, Other Annoyances, Widgets và ABPVN. Tổng **236.109 DNR rules**, **130.547 dòng cosmetic/script nguồn**. Đây là số snapshot, không phải số quy tắc duy nhất chạy trên mỗi trang. Ads/privacy/vietnam bật mặc định; sáu danh sách annoyances tắt mặc định. Bảng ID/số lượng ở [README](README.md#engine-và-bộ-lọc-đóng-gói).

Manifest hiện tại 1.16.0 tiếp tục dùng host permissions và content matches `http://*/*`, `https://*/*`, `all_frames:true`, `match_about_blank:true` tại `document_start`. Phạm vi toàn web và các khung con đã có trước 1.5; lớp startup YouTube chỉ bổ sung bảo vệ sớm trên các host được chọn. Bảo vệ còn phụ thuộc quyền truy cập website của trình duyệt và các trang đặc quyền bị hạn chế. Không cần đưa mọi hostname vào danh sách riêng hoặc chạy bộ quét DOM tổng quát để mở rộng phạm vi.

Build thích nghi envelope metadata snapshot với converter đang cài, giữ rule IDs, source map/nội dung nguồn, sinh checksum engine, SHA-256 upstream/sau chuyển, phiên bản/ngày từng nguồn và chỉ mục ID action `block` phục vụ đếm. `local_script_rules.js` được bundle vào background thành function có sẵn. Redirect, assistant và script hỗ trợ đều là tài nguyên nội bộ. Không lấy executable code từ CDN, không bật `userScripts`.

## Cấu trúc bổ sung

```text
browser-extension/
  public/                      manifest nguồn, popup/options HTML, CSS
  src/background.ts            settings, message boundary, metrics/log, lịch update
  src/engine.ts                adapter TsWebExtension, rollback và engine events
  src/compact-rules-hash-map.ts  lưu gọn metadata static $badfilter, giữ hợp đồng converter
  src/filter-updates.ts        subscription HTTPS, validation/snapshot/retry
  src/youtube-startup.ts       đăng ký MAIN document_start theo settings/allowlist
  src/youtube-main.ts          guard hẹp cho dữ liệu player ban đầu
  src/youtube-response.ts      đọc JSON/text player/reel trước engine bất đồng bộ
  src/youtube-entry.ts         entry đóng gói khởi động guard
  src/content.ts               content script chính thức + picker/CSS tức thì
  src/popup.ts                 giao diện active tab
  src/options.ts               nhóm, user rules, allowlist, log, cập nhật
  src/shared/types.ts          hợp đồng UI/message
  src/shared/defaults.ts       hostname, allowlist, mặc định
  src/shared/adguard-rules.ts   parser validation và chuẩn hóa cú pháp cũ
  src/shared/filter-sources.ts nhóm sản phẩm ↔ ID danh sách
  src/shared/youtube-rules.ts  profile native Shorts có so sánh true/1 chính xác
  src/shared/block-index.ts    tra cứu ID block trong binary little-endian
  scripts/adguard-assets.mjs   metadata/source map, WAR, licenses
  scripts/build-adapters.mjs   adapter đúng module/version/SHA, provenance build
  scripts/build.mjs            Rolldown, tài nguyên, manifest/icons
  scripts/validate.mjs         manifest/CSP/assets/rulesets
  scripts/browser-test.mjs     fixture HTTP + Chromium thực
  scripts/all-web-browser-test.mjs  Ads/Privacy/Việt Nam trên nhiều loại trang và iframe
  scripts/youtube-browser-test.mjs  first-parser/SPA/fetch/XHR/lifecycle YouTube
  scripts/youtube-response-browser-test.mjs  phản hồi sớm/batch/Shorts và bảo toàn nội dung
  tests/                      parser, boundary và transaction
  dist/                       bản Load unpacked sinh ra, không commit
    filter-snapshot.json      phiên bản, nguồn, SHA, số lượng build
    build-adapters.json       nguồn upstream/adapter/version/SHA dùng trong bundle
    filters/declarative/      static rulesets + metadata
    web-accessible-resources/ redirect đóng gói
    licenses/                 dependency/source notices
```

Root chỉ thêm các npm script `extension:build`, `extension:test`, `extension:test:browser`, `extension:test:youtube`; không thay Turbo, REA CLI/MCP/provider entrypoint hoặc đưa extension vào publish `rea-agents`. Package/lockfile/giấy phép extension có phạm vi riêng; MIT của REA giữ nguyên.

## Luồng cấu hình và document

1. Chrome đọc static rulesets trong manifest sinh ra, lọc tại network stack; worker ngủ không dừng DNR.
2. Background đăng ký listener ở cấp module, khôi phục settings/session metrics và fixes snapshot đã xác minh, rồi configure TsWebExtension. Metadata chỉ đọc từ tài nguyên đóng gói.
3. Settings được nối hàng tránh race: parse, engine start/configure, kiểm tra lỗi static/dynamic/quota, rồi lưu. Giữ cấu hình đã xác nhận để rollback. Đây là chuỗi có khôi phục, không phải giao dịch nguyên tử giữa mọi API Chrome và storage.
4. Engine chọn IDs theo nhóm, hợp nhất user rules với tập mạng/CSS fixes, áp dụng allowlist. Tắt ads bỏ fixes khỏi phần quy tắc được hợp nhất; subscription vẫn có thể được kiểm tra/lưu cho lần bật sau. `stealthModeEnabled:false`.
5. Content script chính thức xử lý CSS/Extended CSS và script đóng gói trong mọi khung được phép. Picker riêng chỉ chạy ở top-frame và kiểm tra cấu hình khi người dùng mở; trang không dùng picker không gửi thêm `contentConfig` hoặc nhận mọi thay đổi storage. Picker chỉ lưu một selector cho hostname đang được bảo vệ. CSS tức thì thuộc document hiện tại; lần tải sau engine áp dụng quy tắc đã lưu.
6. Cấu hình mạng tác động các request tiếp theo. CSS tiêm bằng browser API và JS đã chạy không được hoàn nguyên toàn bộ trên document hiện tại. Đổi toàn cục/nhóm/user rules/allowlist cần reload; toggle-site popup tự reload. Xóa `<style>` picker không đồng nghĩa đã khôi phục mọi tác động engine.
7. Tùy chọn Scriptlet chỉ kiểm soát scriptlet cá nhân; scriptlet tích hợp đi cùng bộ lọc và chính sách thực thi của engine. Body ngoài tập function đóng gói không được đưa vào đường thực thi đặc quyền. Không có download→eval/Function→MAIN world.

## Cập nhật và nguồn tin cậy

Static filters và scriptlet đầy đủ được cập nhật bằng pin package mới, rebuild, kiểm chứng, reload extension và website. Nút kiểm tra cập nhật chỉ dành cho subscription fixes. Không giả định thêm dynamic rules có thể thay thế toàn bộ static snapshot hoặc xóa mọi rule tĩnh đã cũ.

Nguồn cố định là [uAssets Quick fixes](https://github.com/uBlockOrigin/uAssets/blob/master/filters/quick-fixes.txt), [GPL-3.0](https://github.com/uBlockOrigin/uAssets/blob/master/LICENSE), không phải Quick Fixes AdGuard cũ đã ngừng duy trì. URL raw HTTPS được mã hóa cố định; fetch bỏ credentials/referrer và từ chối redirect/include nguồn khác. Giới hạn 20 giây, 1 MiB, 10.000 dòng, 32.768 ký tự/dòng trước parse; UTF-8 fatal và title/định dạng phải khớp.

`preprocessChromiumMV3` đánh giá điều kiện theo môi trường Chromium MV3 trước khi kiểm tra quy tắc, chuyển directive và nhánh không hoạt động thành comment giữ độ dài/offset. Include, biến môi trường chưa biết, chỉ thị không hỗ trợ hoặc điều kiện lồng sai đều bị từ chối. Sau đó `agtree.RuleParser` phân biệt network/CSS data với thực thi trong các nhánh hoạt động. Mọi scriptlet từ xa, HTML filtering và `$replace` block rule thành comment có lý do/dòng; không bỏ ngoại lệ mạng. JS injection hoặc AST sai từ chối cả candidate. Phần còn lại qua FilterList, parser native AdGuard và RuleDeclarativeValidator; quy tắc có capability không hỗ trợ bị loại nguyên dòng với lý do, không tước modifier. Ngoại lệ cosmetic không tạo DNR vẫn được giữ cho engine cosmetic. Engine/converter cuối cùng tiếp tục kiểm tra toàn bộ candidate và quota; lỗi vẫn từ chối candidate. `ruleCount` là dòng nguồn chấp nhận sau tiền xử lý và kiểm tra tương thích, trước khi engine tạo DNR; `skippedRules`/`warning` công khai phần bị loại bởi chính sách mạng/CSS.

Snapshot lưu text gốc, SHA-256, ETag/Last-Modified, version, thời điểm checked/success và lần đến hạn. Khởi động lại xác minh digest; mọi lần lấy active rules đều sanitize text. Chỉ chấp nhận HTTP 304 khi có snapshot xác minh. SHA nhận diện nội dung/phát hiện hỏng storage, không phải chữ ký publisher hoặc bảo đảm upstream chưa bị xâm nhập.

Chuẩn bị candidate, apply callback engine rồi commit snapshot. Apply/commit lỗi gọi callback với quy tắc cũ để rollback; lỗi rollback được báo rõ. Snapshot cũ còn trên storage để worker khởi động lại reconcile. Các update đồng thời gộp một lần kiểm tra; không tải thành công vẫn có static baseline và fixes cũ. Một danh sách tạm rỗng nhưng hợp lệ có thể gỡ fixes cũ thay vì giữ ngoại lệ hết hạn.

Alarm được kiểm tra/tạo lại mỗi lần worker khởi động; alarm mỗi giờ kiểm tra source đến hạn. Expires giới hạn 1–24 giờ, hiện nguồn 8 giờ. Retry từ 15 phút tăng lũy tiến tới tối đa 12 giờ. Không setInterval giữ worker thức; alarm có thể trễ khi thiết bị/browser ngủ. Không gửi lịch sử, logs, allowlist hay user rules tới nguồn.

## Boundary, quyền và thống kê

Settings/update/open-options chỉ nhận từ popup/options cùng extension ID/path. Picker phải đúng hostname, top-frame được bảo vệ. Engine messages qua handler chính thức, phải cùng extension ID và có tab. Không `externally_connectable`. `storage.local` đặt `TRUSTED_CONTEXTS`; content nhận cấu hình cần thiết qua message.

Trong 1.5, `contentConfig` là thao tác đọc chờ khởi tạo rồi kiểm tra tab/frame/document và cấu hình đã commit, nằm ngoài hàng đợi thay đổi cài đặt. Điều này tránh chu trình `startPicker` trong hàng đợi → chờ `tabs.sendMessage` → content chờ `contentConfig` nằm sau chính `startPicker`. Các thao tác lưu quy tắc/cài đặt vẫn được nối hàng và kiểm tra lại quyền. Broadcast `config:refresh` chỉ khiến content đang chờ xác thực, đang mở picker hoặc giữ CSS tạm kiểm tra lại; tắt bảo vệ hoặc đưa trang hiện tại vào danh sách trắng sẽ dọn tài nguyên đang dùng. Lưu picker giữ selector đã gửi, kiểm tra lại chính sách trước khi chèn CSS tạm và không chèn lại nếu picker đã đóng trong lúc lưu.

`webRequest`, `cookies`, `privacy` phục vụ API engine; `alarms` cho update. Stealth mode và tự hủy cookie/hide-referrer/DNT/WebRTC tắt trong cấu hình; quyền không phải bằng chứng những tính năng đó bật. Cookie-notice filtering không chứng minh đã từ chối tracking cookie. Không dùng `userScripts`, native messaging, proxy hoặc tài khoản.

`onRuleMatchedDebug` unpacked và metadata action block xác định request REA chặn. Dynamic block IDs lấy sau configure. Không suy request từ webRequest errors hoặc DOM. Cosmetic là engine apply events khi bật nhật ký, không phải quảng cáo duy nhất. Tab/badge reset theo top navigation; tổng mạng local, metrics/log phiên session, tối đa 500 log opt-in; URL mạng bỏ query/fragment. Gộp ghi một giây có thể mất phần chưa flush khi kill/crash. Bản không có feedback không hiển thị số mạng giả.

Trong 1.4, bảng khoảng block JSON cũ được thay hoàn toàn bằng `filters/block-index.bin`, lưu ID sorted uint32 little-endian theo từng ruleset. Snapshot nhỏ chỉ giữ offset/count/length/digest; runtime giữ một DataView và Map mười descriptor, không tạo hàng trăm nghìn mảng con. Validator so sánh toàn bộ ID/action với DNR đã serialize, cùng checksum/căn chỉnh/ranh giới/không byte dư. Tra cứu nhị phân từ chính dữ liệu build được dùng cho badge; allow/redirect/header rules không tăng số đếm.

Trong 1.5, một adapter riêng thay cách biểu diễn `RulesHashMap` của metadata tĩnh dùng cho metadata `$badfilter` của converter. Đây là cấu trúc khác với chỉ mục ID block phục vụ bộ đếm. Dữ liệu từ deserializer được lưu bằng `Float64Array` gồm hash/filter ID/source offset và `Uint32Array` giữ thứ tự nhóm; tra cứu nhị phân chỉ tạo mảng đối tượng cho hash thực sự được hỏi. Mảng đã trả về giữ identity và thay đổi của caller để serialize tiếp đúng kết quả. Constructor nhận dữ liệu thông thường giữ đường Map gốc, alias đối tượng và key semantics; metadata không phù hợp cũng dùng fallback. Không bỏ dòng nguồn, hash collision, ngoại lệ hoặc rule để tiết kiệm bộ nhớ.

Adapter giữ đủ các nhóm hash và nguồn của các danh sách hiện tại. Kiểm thử đối chiếu từng hash/nguồn với `RulesHashMap` chính thức, serialize trước/sau tra cứu và kiểm tra mutation, thứ tự, số hữu hạn, fallback/đầu vào lỗi. Plugin build chỉ thay đúng `dist/ruleset/rules-hash-map.js` của `@adguard/dnr-converter@3.0.1`, xác minh SHA-256 module gốc; version/hash lệch hoặc adapter không được bundle sẽ làm build lỗi để buộc review lại. `build-adapters.json` lưu package/version/path, digest upstream và source adapter; validator kiểm tra provenance khớp nguồn hiện tại.

Phép đo Node riêng metadata sau GC ghi nhận retained heap + ArrayBuffer trung vị 28,45 → 5,65 MiB, giảm 22,79 MiB (80,1%). Chi phí dựng lạnh tăng: CPU 279 → 410 ms, elapsed 185 → 346 ms trung vị. Phép đo này không có trang web/cosmetic engine hoặc process trình duyệt; không diễn giải thành giảm 80% RAM toàn extension hay giảm thời gian khởi động trình duyệt. Các phép đo trình duyệt và giới hạn được ghi riêng tại [PERFORMANCE.md](PERFORMANCE.md).

`collectStats` của engine đi theo tùy chọn logging và có trong khóa cấu hình. Nhờ đó mặc định không chạy CssHitsCounter quét DOM/giữ phần tử đã đếm; native CSS/Extended CSS/scriptlet vẫn hoạt động. Counter cũ trong document đã mở chỉ dừng sau reload. Popup không tải log, options chỉ lấy log khi xem đúng mục; storage refresh lọc khóa liên quan. Badge cache chỉ giữ trạng thái của tab còn mở, bỏ cache khi bắt đầu/kết thúc navigation hoặc API lỗi, và mọi lần cập nhật được serialize. Cache không được giả định trạng thái action còn nguyên qua document mới. Picker riêng chỉ khởi tạo khung chính và dùng một animation frame đang chờ; click xử lý vị trí đồng bộ, cleanup hủy frame. Chi tiết đo nằm trong [PERFORMANCE.md](PERFORMANCE.md).

## Giới hạn, giấy phép và bằng chứng

Static snapshot lớn hơn mức 30.000 được bảo đảm của Chrome nên phụ thuộc quota chung. Dynamic rules có quota riêng; errors/limitations không bị xem là truncate thành công. Không tuyên bố mọi ABP/uBO/AdGuard syntax đều chuyển chính xác sang MV3. Quảng cáo cùng luồng, YouTube/anti-adblock thay đổi, closed shadow DOM, frame/site đặc quyền cần kiểm chứng theo kịch bản.

Số nguồn và engine chính thức là quan sát build/source, không chứng minh ngang AdGuard hoặc benchmark RAM/CPU/thời gian tải. Các kiểm thử thực sự chạy và giới hạn runtime được ghi tại [VERIFICATION.md](VERIFICATION.md). Hướng dẫn trình duyệt khác không phải bằng chứng đã chạy. [DEPENDENCY-AUDIT.md](DEPENDENCY-AUDIT.md) ghi advisory công cụ build còn lại và ranh giới thực thi.

Extension tích hợp GPL được phát hành theo GPL-3.0; build giữ dependency/source notices trong `dist/licenses/`. MIT và notices REA gốc không đổi. Khi phân phối cần cung cấp source/build instructions tương ứng theo giấy phép áp dụng.

## Thời điểm bảo vệ YouTube

Audit runtime đã tái hiện 8/8 document mô phỏng: khi chỉ dùng native injection bất đồng bộ, script đầu tiên đọc được các trường quảng cáo trước khi engine xóa chúng. `youtube-startup` vì vậy sở hữu đăng ký `rea-youtube-startup-v1`, nạp `youtube-main.js` trong MAIN ở `document_start` trên ba hostname YouTube và chỉ khung chính. Đăng ký persistent được trình duyệt áp dụng trước cả khi worker khôi phục xong. Lần cài mới hoặc thay đổi cấu hình vẫn cần tải lại document.

Guard global chỉ can thiệp ba trường của `ytInitialPlayerResponse` và một trường của `playerResponse`. Descriptor còn configurable để engine native tiếp tục áp dụng quy tắc; getter/setter dùng chung tránh cấp phát và định nghĩa lặp trên mỗi lần đọc. Guard không thêm MutationObserver hoặc timer. Đối tượng khóa/exotic giữ fallback native.

Probe 1.2.0 bổ sung tái hiện 5/5 document: fetch/JSON-XHR khởi tạo trong script HTML đầu tiên vẫn trả ba trường quảng cáo, dù ở 4/5 lần callback đã thấy engine sẵn sàng. `youtube-response` vì vậy cài reader `Response.prototype.json/text` và getter `XMLHttpRequest.prototype.response/responseText` ngay tại cùng ranh giới document_start. Không bọc lại `fetch`, `Request`, `open` hoặc `send`. Gọi phương thức/getter gốc trước để giữ kiểm tra receiver, lỗi, bodyUsed và responseType; chỉ xét URL phản hồi cùng origin khớp toàn bộ route player/reel đã biết. Phản hồi có query hoặc không query đều được nhận diện. Các endpoint khác, DRM, binary/stream đọc trực tiếp giữ nguyên.

Player pruning chỉ xét root, `playerResponse` và từng `[].playerResponse`; reel chỉ lọc `entries` và `reelWatchSequenceResponse.entries` theo đúng cờ quảng cáo lồng đã biết. Không bỏ metadata/playability/streaming/SSAP hoặc entry thường. Mỗi mảng tối đa 512 mục, ngân sách 2.048 object cho một body; text tối đa 2 Mi ký tự. JSON không đổi giữ nguyên text gốc. Cache XHR dùng WeakMap, không lưu lịch sử phản hồi hoặc gửi dữ liệu ra ngoài. Mã thực thi nằm trong gói extension, không tải JS từ nguồn bộ lọc.

Kiểm thử tích hợp còn phát hiện scriptlet `json-prune` native bọc tiếp `Response.json` và xóa cả Shorts entry có `isAd:false/0`, vì quy tắc snapshot chỉ xét sự tồn tại của thuộc tính. Profile cục bộ chứa exception khớp đúng quy tắc cũ và một replacement với bốn đường dẫn typed `.[=].true`/`.[=].1`, cho root và wrapper. Không thay snapshot hoặc bảng source map. Engine chính thức tiếp tục sở hữu thực thi scriptlet; profile chỉ được thêm khi nhóm Quảng cáo bật và không lấy mã từ xa.

TsWebExtension không thêm `customFilters` vào cosmetic engine khi chưa bật `userScripts`, kể cả `trusted:true`; runtime đã xác nhận đường đó không sửa được rule cũ. Vì vậy hai dòng đóng gói được hợp nhất vào `userrules` native, nơi thư viện hỗ trợ scriptlet có sẵn mà không cần quyền mới. Text cá nhân lưu trong settings/editor không bị thêm hai dòng nội bộ.

Module cấu hình tạo cùng lúc cấu hình native và đầu vào startup từ quy tắc cá nhân/bản vá đã chuyển đổi, cùng trạng thái enabled, nhóm ads và allowlist. Đầu vào policy được lấy trước khi hợp nhất profile nội bộ; exception do hệ thống sở hữu không bị hiểu thành ngoại lệ người dùng. Ngoại lệ JS/document liên quan hoặc không thể xác định phạm vi an toàn sẽ ngưng guard; hostname rõ ràng không liên quan không làm ngưng. Music, TV và iframe giữ đường native, tránh vượt allowlist của trang cha.

Adapter chỉ commit cache sau khi cấu hình DNR, đọc block IDs và đăng ký startup đều thành công. Khi lỗi, module khôi phục đăng ký cũ, còn coordinator khôi phục cả cấu hình native lẫn đăng ký tương ứng. Nếu phục hồi thất bại, cache vẫn bị vô hiệu để lần lưu sau thật sự sửa lại engine. Các API đăng ký chỉ thao tác ID do module sở hữu.

