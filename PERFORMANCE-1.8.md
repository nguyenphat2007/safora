# Safora 1.8.0 — rà soát và tối ưu giữ nguyên bộ lọc

Ngày thực hiện: **24/10/2026**. Mốc trước sửa: **Safora 1.7.0**. Phạm vi gồm mã ứng dụng, build và dependency trực tiếp tạo ra background/content bundle; repo REA bên cạnh không phải engine đang lọc request của Safora.

Mục tiêu của đợt này là loại công việc thừa có thể chứng minh, giữ hành vi lọc đang hoạt động và đo lại trước/sau. Không thể cam kết extension dùng 0 MB, không tăng độ trễ dù 1 ms, hoặc chặn mọi quảng cáo/anti-adblock. CSS, scriptlet và matcher native vẫn sử dụng tài nguyên ở renderer/browser. “Giữ nguyên bộ lọc” và “mọi bài kiểm tra đạt” không đồng nghĩa đạt tỷ lệ chặn 100% trên toàn Internet.

Nguồn đối chiếu và hash mã uBOL được lưu tại [PERF-ARCHITECTURE-SOURCES.md](PERF-ARCHITECTURE-SOURCES.md). AdGuard đối chứng là Chrome MV3 5.5.3.3 đã ghim của đợt trước; uBOL source đối chiếu là **2026.1021.1354**, commit `5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85`. Đợt này không có phép đo binary uBOL; không tuyên bố nhanh hơn uBOL.

## 1. Bảng rà soát toàn bộ các đường chạy chính

| Khía cạnh | File/hàm hoặc luồng | Điểm yếu 1.7 / chi phí còn tồn tại | Đối chiếu và xử lý trong 1.8 |
|---|---|---|---|
| RAM/CPU | `src/engine.ts`: metadata và chỉ mục block | Luồng nạp metadata đồng thời giữ binary index đếm block dù bản Store dùng badge native, không xử lý debug hits. | Tách `createFilterMetadataLoader` trong `src/shared/filter-metadata.ts`. Chỉ `countMode === 'debug'` nạp binary. Các độc giả đồng thời dùng chung một Promise; lỗi có thể thử lại. |
| RAM/CPU | `src/engine.ts/configureEngine` | Tạo Set ID dynamic block phục vụ đếm trong cả chế độ không có debug counting. | Chỉ đọc và tạo tập ID này khi đã nạp block index; không đổi DNR dynamic đang hoạt động. |
| CPU | `src/background.ts`: `badge`, `getState`, `getPopupState`, `contentConfig` | Kiểm allowlist thường xuyên bằng duyệt toàn bộ mảng; chi phí tăng với số domain, giới hạn sản phẩm là 1.000. | Dùng `createDomainLookup` từ `src/shared/domain-index.ts`; Set được dựng lại khi cấu hình đã lưu thành công hoặc khi khởi động. Lookup thử hostname và các suffix có ranh giới dấu chấm. |
| Storage / worker | `background.ts`: `webNavigation.onBeforeNavigate`, `tabs.onRemoved`, `tabs.onUpdated` | Navigation/đóng tab ghi toàn bộ session ngay; hoàn tất tải trang xóa cache badge rồi ghi lại dù hiển thị không đổi. | Ghép ghi session vào scheduler có sẵn; đóng tab loại khỏi pending badge; `onUpdated` giữ cache để bỏ API cập nhật trùng. Reset badge khi navigation vẫn thực hiện ngay. |
| DOM CPU | Dependency `@adguard/extended-css` 2.2.0, `observeDocument` | Mỗi callback mutation tạo EventTracker và gọi đăng ký lại listener dù tracker của đợt quan sát vẫn hoạt động. | `scripts/extended-css-adapter.mjs` tái dùng tracker đến lúc disconnect, rồi xóa tham chiếu. Chỉ sửa lifecycle tracker, không sửa selector, mutation options hoặc scheduler. |
| DOM / chống anti-adblock | `src/content.ts` → content script AdGuard; Extended CSS/scriptlets | Procedural selector và scriptlet vẫn cần JS; không thể đổi mọi loại thành một chuỗi CSS thuần. | Giữ engine và bộ lọc. Chỉ sửa phần công việc thừa đã tái hiện. Không tắt generic/Extended CSS để làm số đo đẹp hơn. |
| Injection | `public/manifest.json/content_scripts` | Content engine vào mọi frame HTTP/HTTPS và `about:blank` phù hợp; có chi phí nhưng bảo vệ nội dung nhúng. | Giữ `document_start`, `all_frames:true`, `match_about_blank:true`. uBOL cũng đăng ký CSS theo site/scriptlet cho mọi frame. |
| Injection YouTube | `src/youtube-startup.ts/desiredRegistration`, `youtube-entry.ts` | Hook phản hồi sớm phải có mặt trước mã player; trì hoãn có thể lỡ dữ liệu quảng cáo ban đầu. | Giữ MAIN world, `document_start`, chỉ top frame và đúng ba host YouTube; loại `/tv`, giữ allowlist/exception/reconcile rollback. |
| Bundle | `scripts/adguard-assets.mjs` | Đóng gói catalog dịch tên bộ lọc `filters_i18n` của sản phẩm upstream dù Safora tự có nhãn và không dùng catalog đó. | Bỏ asset thừa; `unusedFilterCatalogGuard` trong `scripts/build-adapters.mjs` làm build thất bại nếu module runtime sau này bắt đầu dùng nó. |
| Bundle / JS | `scripts/build.mjs`, filter JSON | Rolldown đã tree-shake/minify, không xuất sourcemap; ruleset có metadata nguồn cần cho converter/engine. | Giữ cấu trúc này. Không cắt rule/metadata cần thiết, không coi license/source map nội tại của quy tắc là sourcemap JS debug. |
| Đổi cấu hình | `engine.ts/configureEngine` → `engine.configure` | Thay nhóm/allowlist/rules vẫn có thể cấu hình lại engine; functional runner có thao tác mất hàng chục giây. | Chưa thay API upstream bằng luồng riêng vì phải bảo toàn dynamic rules, ngoại lệ, scriptlet và rollback. Đây là giới hạn còn tồn tại; số đo lúc chạy nhiều bài chức năng không phải benchmark độ trễ thao tác có đối chứng. |
| Popup/Options | `src/popup.ts`, `src/options.ts` | Popup đã có payload gọn, refresh theo event; Options có debounce và chỉ cập nhật những section liên quan. | Giữ các tối ưu 1.7; không thêm polling và không đổi giao diện khách hàng. Không tính lại lợi ích cũ thành cải tiến 1.8. |

### Những vùng còn sử dụng bộ nhớ có lý do

- Engine và các hàm scriptlet đóng gói vẫn cần dữ liệu để lọc cosmetic/anti-adblock. Xóa mảng hoặc closure khi engine còn tham chiếu sẽ phá hành vi; chỉ mục chẩn đoán là phần tách ra an toàn trong đợt này.
- `settings`, `activeConfig`, cấu hình rollback, quick-fix rules và `activeKey` còn tồn tại trong vòng đời worker. Chúng phục vụ áp dụng cấu hình idempotent/rollback, không phải bản sao tùy ý có thể xóa mà không thay thiết kế.
- Logs bật theo lựa chọn, giới hạn 500; tab state/cache được dọn lúc đóng tab; history chuẩn hóa có giới hạn. Không thêm telemetry hoặc cơ chế giữ worker thức.
- Không có `MutationObserver` tùy biến của Safora chạy vô hạn trên `document.body`; observer chuyên dụng nằm trong dependency lọc. Picker chỉ tạo listener khi người dùng chủ động mở, rồi gỡ khi đóng. Picker vẫn không được đưa lại lên popup đã giản lược.

## 2. Đối chiếu kỹ thuật và chiến lược

### DNR và vòng đời worker

Safora đã chặn mạng bằng static/dynamic DNR trước đợt này. Chrome thực thi quy tắc đã đăng ký; dùng thêm JavaScript cho quyết định chặn URL thông thường là không cần thiết. Tuy nhiên số lượng rule không thể đổi thành tỷ lệ “95% CPU đã native”. [Chrome DNR](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest).

TsWebExtension 6.0.1 vẫn đăng ký `RequestEvents`/`WebRequestApi` để xử lý ngữ cảnh frame, cookie rules, injection và các chức năng liên quan. Không xóa toàn bộ webRequest listeners vì user yêu cầu giữ các khả năng này. AdGuard cũng giải thích những giới hạn MV3 và sự kết hợp DNR/Quick Fixes/cosmetic. [Engine chính thức](https://github.com/AdguardTeam/tsurlfilter/tree/master/packages/tswebextension), [AdGuard MV3](https://adguard.com/kb/adguard-browser-extension/mv3-version/).

Worker Chrome thường có thể kết thúc sau 30 giây không hoạt động; event/API đặt lại thời gian này. Các biến toàn cục phải khôi phục từ storage khi worker khởi động. Safora giữ batch 1 giây và retry hữu hạn khi lỗi, thay vì heartbeat thường trực; không giả định worker sẽ chạy mã cleanup trước khi bị đóng. [Vòng đời Chrome](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle).

### CSS, procedural và thời điểm nạp

uBOL 2026.1021.1354 đăng ký cosmetic theo site/scriptlets ở `document_start`, generic CSS ở `document_idle` trong Complete; cả hai vẫn có mọi frame. Vì vậy “chuyển tất cả sang idle” hoặc “bỏ all_frames” không phải tối ưu tương đương. [Mã uBOL đã ghim](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/scripting-manager.js).

uBOL generic CSS gom mutation và dùng Set/hash; procedural vẫn phải đánh giá selector, theo dõi node bị xóa và có ngân sách thực thi. Đổi sang chỉ `addedNodes` có thể bỏ sót việc đổi class/text/ancestor hoặc bỏ ẩn phần tử không còn khớp. Safora giữ ngữ nghĩa Extended CSS; sửa vòng đời tracker là thay đổi nhỏ có thể kiểm độc lập. [Generic CSS](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/scripting/css-generic.js), [procedural API](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/scripting/css-procedural-api.js).

### Lookup và build

Set lookup trung bình O(1) cho mỗi suffix; tổng chi phí phụ thuộc số thành phần hostname, không phụ thuộc độ dài allowlist. Không gọi toàn bộ phép so domain là O(1) tuyệt đối. Việc thay đổi danh sách vẫn dựng lại index, và toggle xóa các ngoại lệ liên quan vẫn duyệt danh sách trên thao tác của người dùng. Set thêm một chỉ mục có giới hạn tối đa 1.000 mục để đổi lấy lookup nhanh hơn; không phải tối ưu miễn phí về bộ nhớ.

Adapter Extended CSS chỉ chấp nhận đúng version **2.2.0** và SHA-256 nguồn **45b1e14b0e123a0d4b6bd71a33dabdafa1add789776314f039c587d341041dd0**. Build fail khi dependency đổi hoặc vị trí sửa không khớp; `build-adapters.json` ghi nguồn và kết quả. Không sửa trực tiếp `node_modules` hoặc loại đoạn JS không rõ tác dụng.

Đã có minify/tree-shaking/sourcemap false. Log thông tin trong script build chạy lúc đóng gói, không chạy khi duyệt web. Lỗi storage/init vẫn cần thông tin chẩn đoán; không xóa mù toàn bộ `console` của scriptlet nếu điều đó thay hành vi hoặc khả năng kiểm lỗi.

## 3. Bằng chứng bảo toàn và mức cải thiện có thể kết luận

| Thay đổi | Bằng chứng phù hợp | Phạm vi của kết luận |
|---|---|---|
| Tách binary index | Test metadata-only không đọc binary; concurrent debug readers dùng một fetch; dữ liệu lỗi được từ chối và thử lại. | Tiết kiệm allocation/I/O của chỉ mục ở chế độ native; không phải giảm cùng lượng RSS toàn browser. |
| Domain Set | Đối chiếu với matcher tuyến tính cho nested/sibling/domain đánh lừa/IDN và index bất biến theo cấu hình. | Bảo toàn phép so domain; microbenchmark lookup không đại diện CPU toàn phiên duyệt. |
| Batch navigation | Test scheduler coalesce, retry, tab cleanup; browser test kiểm badge/toggle/navigation. | Ít lần storage/API trùng khi event dồn; một navigation riêng lẻ có thể không giảm số lần ghi. |
| Tracker tái dùng | Fixture 1.000 callback trước disconnect: số lần gọi `addEventListener` 18.000 → 18; scheduler vẫn 1.000 và active listeners đều 18; disconnect về 0. | Giảm lời gọi đăng ký trùng 99,9% trong fixture này; không phải CPU toàn extension giảm 99,9%, cũng không phải bằng chứng rò rỉ 18.000 listener. |
| Bỏ catalog | So cây build trước/sau; guard module runtime không tham chiếu asset bị bỏ. | Giảm dung lượng gói; không suy ra tương ứng lượng RAM nếu asset trước đó chưa từng được đọc. |
| Giữ coverage | So nội dung/hash ruleset, redirect resource và scriptlet; kiểm network/cosmetic/Extended CSS/scriptlet/allowlist/YouTube fixture. | Xác nhận không cắt dữ liệu lọc và không phát hiện regression trong bài chạy; không khẳng định mọi website tương lai. |

File kiểm thử mới/liên quan: `tests/performance-data.test.ts`, `tests/extended-css-adapter.test.ts`, `tests/persistence.test.ts`, `tests/native-badge.test.ts`, `tests/popup-state.test.ts`, cùng các browser runner hiện có. Kết quả thực chạy, kích thước gói và số đo trước/sau được ghi ở phần nghiệm thu bên dưới sau khi hoàn tất đo; phần này không tự suy ra phần trăm RAM/CPU.

## 4. Các cải tiến tiếp theo có điều kiện, chưa triển khai

| Hướng | Vì sao có thể hữu ích | Điều kiện trước khi thực hiện |
|---|---|---|
| Precompile cosmetic/scriptlet theo host kiểu uBOL | Có thể giảm phụ thuộc khởi động worker cho injection. | Phải bảo toàn domain exception, frame fallback, user rules, cookie và rollback; không thay cả engine trong một tối ưu nhỏ. |
| Lazy-load parser/engine UI sâu hơn | Giảm parse bundle khi một trang UI không cần editor. | Đo module graph và startup thực tế; tránh tạo chuỗi request/import làm cold start chậm hơn. |
| Giảm listener upstream theo tính năng | Có thể giảm event request mà worker nhận. | Cần upstream contract/test cho cookie, navigation, injection và logging; chưa có bằng chứng có thể tắt toàn bộ an toàn. |
| Benchmark uBOL binary cấu hình tương đương | Kiểm chứng CPU/RAM thực thay vì dựa mô tả declarative. | Ghim binary/hash, bật cosmetic tương đương, cùng filter scope/logging và profile sạch; báo cả độ biến thiên. |
| Website/video trực tiếp và long-session | Phát hiện overhead và lỗi lọc chỉ xuất hiện khi SPA sống lâu. | Dữ liệu quảng cáo thay đổi theo tài khoản/vùng/thời gian; giữ baseline, quan sát nội dung hợp lệ và không coi một lượt xem là tỷ lệ toàn cầu. |

## 5. Kết quả đo và nghiệm thu bản phát hành

Build strict TypeScript/Oxlint/Rolldown/MV3 validator đạt; **115/115 bài logic**, **47/47 nhóm chức năng Chrome** đạt: all-web 7, phản hồi YouTube 13, startup YouTube 11, thống kê/restart 11, Store 5. Profile/server/browser kiểm thử đã đóng và xóa. Mã build giữ nguyên trong lúc thử; bằng chứng chi tiết ở `test-results/content-performance-functional-provenance.json`, `statistics-browser-report.json` và `release/webstore-browser-report.json`. Không thử public YouTube mới, Edge/Brave hoặc bản ký từ cửa hàng trong đợt này.

### Thay đổi có thể định lượng độc lập

| Đại lượng | Trước | Sau | Phạm vi |
|---|---:|---:|---|
| Gói giải nén | 58,215,787 byte | 57,152,371 byte | Giảm 1.83%; không suy thành RAM |
| JavaScript đóng gói | 3,317,619 byte | 3,318,065 byte | Tăng 446 byte cho logic mới; không tuyên bố JS giảm |
| Binary index riêng chế độ Store/native | 773.568 byte | Không cấp phát/nạp | Tránh ~0,74 MiB ArrayBuffer; bản debug vẫn cần chỉ mục |
| 20.000 lookup, 1.000 domain | 726.04 ms | 2.28 ms | Trung vị 5 mẫu Node; không phải CPU browser |
| 100 navigation trong một batch | 100 lần ghi session | 1 lần | Badge vẫn cập nhật ngay; crash trước batch có thể mất state chưa ghi |
| 1.000 mutation trước disconnect | 18.000 lần đăng ký listener | 18 lần | Active listener đều 18, scheduler không đổi; không phải sửa memory leak |

Hash xác nhận **171 tệp bộ lọc/tài nguyên/giấy phép không đổi**, toàn bộ YouTube MAIN bundle không đổi; giữ **205.304 network rules**, **127.592 dòng cosmetic/script nguồn**, 10 danh sách. Kiểm toàn bộ ruleset và số rule bật của hai bản cũng là điều kiện bắt buộc trước benchmark. `test-results/performance-1.8-integrity.json` và `performance-domain-lookup.json` giữ số đo gốc.

### Lượt đo cân bằng: 27 workload

Chromium 147.0.7727.15, macOS x86_64; 3 profile mới cho mỗi biến thể, đảo thứ tự biến thể và workload, đợi engine sẵn sàng rồi nghỉ 15 giây như nhau. Cả hai Safora dùng cùng bộ lọc đóng gói, 198.101 network rules đang bật, không thêm user rule. Mạng ngoài bị vô hiệu hóa; đây là bản unpacked có debug feedback. **Cả hai đều nạp binary index ở chế độ debug**, nên phép đo này không chứng minh mức tiết kiệm chỉ mục của bản Store.

| Tình huống | Biến thể | CPU giây, trung vị [min–max] | Tổng RSS MiB, trung vị [min–max] |
|---|---|---:|---:|
| Trang thường | Không extension | 0.495 [0.421–0.497] | 415.6 [411.2–475.4] |
| Trang thường | Safora 1.7.0 | 0.497 [0.353–0.522] | 1072.1 [1043.9–1082.8] |
| Trang thường | Safora 1.8.0 | 0.505 [0.502–0.511] | 1072.9 [1032.7–1134.5] |
| DOM thay đổi | Không extension | 1.284 [1.267–1.533] | 452.5 [448.4–462.0] |
| DOM thay đổi | Safora 1.7.0 | 1.295 [1.295–1.609] | 1063.8 [1053.9–1114.8] |
| DOM thay đổi | Safora 1.8.0 | 1.278 [1.236–1.606] | 1116.4 [1076.4–1117.9] |
| 40 script quảng cáo | Không extension | 0.848 [0.847–0.849] | 469.9 [426.6–473.6] |
| 40 script quảng cáo | Safora 1.7.0 | 0.663 [0.646–0.995] | 1074.4 [1036.8–1135.3] |
| 40 script quảng cáo | Safora 1.8.0 | 0.632 [0.591–0.652] | 1073.4 [1072.9–1137.2] |

Kết luận số đo: CPU trung vị 1.8 thay đổi **+1,65% trang thường, −1,29% DOM động, −4,69% ad-heavy**; RSS trung vị **+0,08%, +4,94%, −0,09%** tương ứng. Khoảng mẫu chồng lấn; ba lượt chưa đủ kết luận khác biệt ổn định. **Chưa chứng minh RAM toàn trình duyệt giảm; không khẳng định mọi trang nhanh hơn.** Frame interval P95 trung vị trước/sau khoảng 17,6–17,7 ms; không ghi nhận long task bắt đầu trong 27 workload. Control không extension vẫn dùng ít RSS hơn.

CPU là tổng delta CPU của các PID Chrome do CDP trả; RSS là tổng RSS quan sát, có thể đếm lại trang nhớ chia sẻ, không phải RAM riêng extension. Mỗi mẫu khoảng 120 animation frames, chỉ ba lượt, khoảng số có thể chồng lấn. Playwright có thể giữ worker thức; không dùng kết quả để chứng minh ngủ tự nhiên, 0 MB hoặc 0 ms. Dữ liệu và phương pháp đầy đủ: `test-results/performance-1.8-balanced.json`; không gộp mẫu với lượt đầu bên dưới.

Cả hai bản chặn 40/40 request quảng cáo mỗi lượt trước server và giữ nội dung bình thường; control cho quảng cáo chạy. Các quy tắc tương ứng giữ cùng kết quả cosmetic. Không suy ra tỷ lệ chặn quảng cáo/anti-adblock trên tất cả website từ fixture này.

### Lượt đầu được giữ nguyên: 36 workload

`test-results/performance-1.8-comparison.json` dùng một profile mỗi biến thể, ba lần mỗi workload, thứ tự biến thể cố định, có thêm API YouTube mô phỏng. Lượt này quan sát RSS cao hơn ở 1.8 nên thực hiện lượt profile mới/đảo thứ tự để kiểm tra; không xóa hoặc trộn mẫu. Tất cả assertion mạng/cosmetic/player đều đạt.

| Tình huống lượt đầu | CPU 1.7 → 1.8 (s) | RSS 1.7 → 1.8 (MiB) |
|---|---:|---:|
| Trang thường | 0.517 → 0.526 | 847.6 → 1080.2 |
| DOM thay đổi | 1.298 → 1.286 | 820.6 → 1064.4 |
| 40 script quảng cáo | 0.601 → 0.597 | 843.3 → 1093.2 |
| API YouTube mô phỏng | 1.284 → 1.237 | 771.0 → 1018.5 |

Trong 40 giây quan sát rảnh của lượt đầu, worker vẫn hiện attached=true ở cả hai bản. Điều này không xác nhận worker tự ngủ ngoài môi trường automation. Không có cơ sở từ các phép đo này để cam kết mọi trang dùng ít RAM/CPU hơn hoặc giảm độ trễ 100%.

### Tái lập

Giữ bản 1.7.0 riêng, chạy `node scripts/performance-balanced-browser-benchmark.mjs --baseline /duong/dan/1.7.0 --optimized dist`. Các runner chức năng và benchmark dùng profile tạm, không đọc dữ liệu duyệt web cá nhân. Source ZIP kèm mã adapter, test, lockfile và build script; raw report hiện nằm trong workspace và hash được ghi ở `test-results/final-validation.json`.
