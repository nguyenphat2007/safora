# Safora 1.7.0 đối chiếu AdGuard Chrome MV3

Ngày thực hiện: 24/10/2026. Phạm vi: Safora trong workspace này, trước sửa 1.6.0 và sau sửa 1.7.0; AdGuard Browser Extension **Chrome MV3 5.5.3.3** từ ZIP phát hành chính thức, SHA-256 `628b5da9749cf6b4730cf8ffe28b6afdb2b3e029c1acd918c73d7c4b2e90986e`. Có tag AdGuard 5.5.3.5 mới hơn; không gọi binary đối chứng này là bản Web Store mới nhất. Không so sánh với AdGuard desktop/MV2. Nguồn và phân biệt tài liệu với runtime: [ADGUARD-COMPARISON-SOURCES.md](ADGUARD-COMPARISON-SOURCES.md).

## 1. Ma trận đối chiếu

| Tiêu chí | Safora 1.6.0 trước nâng cấp | AdGuard Chrome MV3 / bằng chứng | Safora 1.7.0 sau nâng cấp |
|---|---|---|---|
| Tính năng/nghiệp vụ | Bốn nhóm, mười nguồn, 205.304 DNR; AdGuard Base/Tracking/URL Tracking, sáu danh sách phiền nhiễu và ABPVN; bật/tắt theo site, rules, allowlist, một nguồn Quick fixes. Thiếu sao lưu cấu hình. | Catalog/quản lý filter phong phú hơn, subscription URL/file, import/export và inverted allowlist theo [tài liệu bộ lọc](https://adguard.com/kb/adguard-browser-extension/features/filters/). Không suy ra cùng engine là cùng sản phẩm. | Thêm export/import JSON có schema, bản xem trước và xác nhận áp dụng; giữ nguyên mười bộ lọc và policy cập nhật. Không tuyên bố đã có subscription manager đầy đủ. |
| Kiến trúc/thuật toán | TS/Rolldown, MV3 service worker; mạng DNR, cosmetic/Extended CSS/scriptlet dùng TsWebExtension 6.0.1 thật. Adapter metadata gọn và binary block-index. YouTube guard hẹp chạy document_start. | Cùng họ TsWebExtension, bản release đối chứng ghim engine 6.0.0; có thêm lớp quản lý catalog, telemetry/tracking settings và vòng đời sản phẩm. [Release](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/tag/v5.5.3.3), [engine nguồn](https://github.com/AdguardTeam/tsurlfilter/tree/master/packages/tswebextension). | Giữ engine, DNR, metadata adapter, YouTube và parser. Tách bộ ghi batch có retry giới hạn; thêm hợp đồng PopupState gọn. Không thay matcher chuẩn bằng parser tự viết. |
| Hiệu năng/RAM/CPU | DNR chạy native; log/CSS hit measurement tắt mặc định. Có phép đo các bản Safora cũ nhưng chưa đối chiếu trực tiếp AdGuard. Options có thể tải lại state không cần thiết; popup định kỳ nhận cả văn bản rules. | Không có cơ sở cho kết luận AdGuard nhanh/chậm hơn nếu chỉ xem dung lượng ZIP, số rule hoặc tên thư viện. Cần cùng workload, profile mới và kiểm tra vẫn lọc. | Options refresh theo mục đang xem; popup không truyền rules/allowlist/log/metadata trong lượt refresh định kỳ; normal storage vẫn gộp một giây; retry chỉ khi lỗi. Số đo mới và giới hạn đặt riêng dưới đây. |
| Bảo mật/edge cases | CSP local, message kiểm tra sender, giới hạn rules/allowlist, update HTTPS có timeout/size/AST và rollback. Lỗi ghi storage không tự phục hồi nếu hết traffic. | AdGuard MV3 cũng chịu giới hạn remote executable code và debug feedback. Tracking protection có tùy chọn riêng, không được coi là tương đương chỉ vì cùng danh sách tracker. [Giới hạn MV3](https://adguard.com/kb/adguard-browser-extension/mv3-version/), [Chrome DNR](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest). | Retry bền hơn, nhập file không tin cậy bị kiểm tra schema/size/quy tắc; không nạp logs/history/fixes từ file. Không thêm quyền, không bật WebRTC/stealth toàn cục âm thầm. |
| UI/UX/độ mượt | Popup đỏ tối giản theo yêu cầu chủ dự án; picker đã bị yêu cầu bỏ. Biểu đồ 7/30 ngày chính xác ở unpacked, nhưng tab vô dụng trong bản store. Hai cửa sổ có thể ghi đè nhóm filter của nhau. | Giao diện/tính năng nhiều hơn, filtering log bản đóng gói có quy tắc suy đoán thay vì luôn chính xác. Không lấy ảnh screenshot làm bằng chứng FPS hay tỷ lệ chặn. | Chế độ store dùng badge action-count native, ẩn tab lịch sử không khả dụng; dev giữ chart chính xác. Sao lưu nằm trong khối đóng mặc định; gửi delta nhóm filter; không thêm lại picker hay thông tin kỹ thuật vào popup. |

## 2. Điểm yếu xác nhận và nguyên nhân

Không tìm thấy lỗi mức **🔴 nghiêm trọng đã được tái hiện** trong phạm vi khảo sát này. Đây không phải chứng nhận ứng dụng không có lỗ hổng. Không gắn nhãn nghiêm trọng cho mọi tính năng AdGuard có mà Safora chủ ý chưa cung cấp.

| Mức/ID | Vị trí trước sửa → vị trí sau sửa | Nguyên nhân và ảnh hưởng | Trạng thái |
|---|---|---|---|
| 🟡 G1: ghi thống kê không tự phục hồi | `background.ts/flushStats` → `shared/persistence.ts/createBatchedPersistence` và wiring background | Khi storage từ chối, cờ dirty được giữ nhưng timer đã mất. Nếu hết traffic, batch không có lần ghi mới trước khi worker dừng. Lỗi tạm trở thành mất dữ liệu. | Đã sửa, sáu test gồm chạy actual background wiring với lỗi storage rồi không phát request mới. |
| 🟡 G2: ghi đè từ cửa sổ cũ | `options.ts` change handler của nhóm | UI gửi cả map groups lấy từ snapshot cũ. Backend serialize vẫn không thể khôi phục ý định của cửa sổ thứ hai: đổi Ads có thể vô tình bật Privacy mà cửa sổ khác vừa tắt. | Gửi chỉ `{groups:{[group]:checked}}`; SettingsPatch biểu diễn partial map. Test Chrome giữ một cửa sổ cố tình stale rồi kiểm hai thay đổi đều còn. |
| 🟡 G3: thiếu bảo toàn cấu hình khi chuyển hồ sơ | `public/options.html`/`options.ts` không có đường backup | Personal rules/ngoại lệ chỉ ở local; thiếu đường chuyển cấu hình có kiểm tra và phục hồi. | Thêm `shared/settings-backup.ts`, schema v1, giới hạn 2 MB, unknown/prototype keys bị từ chối, parser rules/domain thật, bản xem trước trạng thái bảo vệ/log/scriptlet, Apply/Cancel. Gọi existing settings transaction nên lỗi engine/storage vẫn rollback. |
| 🟡 G4: truyền/rerender thừa khi có traffic | `options.ts/storage.onChanged`, `popup.ts/refresh`, `background.ts/getState` | Total/tabStats đổi mỗi batch làm Appearance/Rules/Privacy refresh dù không dùng số đó. Mỗi lượt refresh popup nhận Settings có tối đa 250.000 ký tự rules, filter metadata và updater state dù chỉ cần enabled/theme/site/count. | Chỉ refresh số liệu đúng dashboard/log đang dùng; quay về dashboard đọc mới. `scope:'popup'` trả PopupState gọn, không duyệt snapshot/update. RPC toggleSite một lần theo thao tác tay vẫn giữ AppState đầy đủ để tương thích caller hiện có; không tuyên bố đã loại mọi payload lớn ở mọi RPC. Test với 250.000 ký tự rules xác nhận JSON popup dưới 1 KiB, giữ đúng allowlist và unsupported-tab semantics. Không coi ngưỡng payload này là mức RAM toàn bộ. |
| 🟡 G5: không có badge có ích trong bản store | `background.ts/badge,initialize`, `popup.ts/render` | Chỉ dùng debug feedback và tắt native action badge. Bản store không có event debug, nhưng vẫn để tab chart không khả dụng. | Dùng native DNR action badge ở store; bỏ override OFF bằng cách bỏ trường text, đã thử Chrome thật OFF→3. Ẩn tab lịch sử của store, không giả lập tổng/ngày. Dev vẫn đếm block-only và chart 7/30 ngày. |

### Giới hạn G5 cần giữ đúng

Chrome native badge là **action count theo trang**, không phải số quảng cáo duy nhất hoặc tổng block đã xác nhận. `getBadgeText` có thể trả placeholder nếu thiếu quyền; không parse placeholder hoặc suy lịch sử từ badge. Không thêm activeTab/debugger/userScripts để đạt số đẹp. AdGuard MV3 có mô hình log suy đoán riêng: chưa triển khai mô hình đó trong Safora và không gọi badge mới là tương đương đầy đủ với dashboard AdGuard. [Chrome action](https://developer.chrome.com/docs/extensions/reference/api/action), [Chrome DNR ExtensionActionOptions](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest#type-ExtensionActionOptions).

## 3. Roadmap

| Ưu tiên | Hành động | Điều kiện nghiệm thu |
|---|---|---|
| P0 — bản 1.7.0 | Hoàn thành G1–G5 ở trên; giữ nguyên rule snapshot/parser/YouTube và giao diện đỏ gọn. | Build/TypeScript/lint/validator; unit; Chrome backup/race/UI invalidation; store mode; debug stats; benchmark source hash không đổi. |
| 🟢 P1 — độ mới bộ lọc | Đưa dự án vào repo phát hành riêng, tạo PR nâng snapshot từ nguồn chính thức, chạy native conversion/quota/cosmetic/scriptlet và smoke trước khi phát hành. | Có bản nguồn/build tương ứng; không runtime-download JS để thay cập nhật review. Đo tỷ lệ lỗi sau mỗi đợt filter, không tự publish nếu chưa kiểm. |
| 🟢 P1 — mở rộng subscription | Chỉ thêm nếu nhóm người dùng cần: quản lý HTTPS URL/file, mỗi nguồn cache/version/ETag, caps/quota chung, rollback; giữ remote executable ngoài trusted userrules. | Fixture độc hại/timeout/quota/storage lỗi không phá bộ lọc hiện có; import/export mô tả đủ nguồn và chính sách; không hứa hỗ trợ mọi ABP/uBO syntax. |
| 🟢 P2 — privacy nâng cao | Mở riêng từng tùy chọn khả thi như GPC/referrer/WebRTC với mô tả phạm vi và opt-in; tránh thay đổi toàn cục âm thầm. | Test site ngoại lệ/khôi phục/browser conflict. Không quảng cáo chỉ ẩn cookie notice là đã từ chối tracking cookie. |
| 🟢 P2 — độ phủ thực tế | So sánh thêm website Việt Nam, video/Shorts/live, đăng nhập, strict CSP, shadow DOM và false-positive corpus trên Chrome/Edge/Brave. | Cùng browser/profile/điều kiện, có baseline thật và nguồn quảng cáo xác định. Mẫu không được cấp quảng cáo không chứng minh chặn 100%. |

Các mục mở rộng xanh không phải lỗi đã tái hiện cần khắc phục để duy trì các chức năng hiện hữu. Tất cả năm mục vàng trong báo cáo có thay đổi code tương ứng. Không tuyên bố đã tái tạo toàn bộ sản phẩm AdGuard hoặc vượt đối thủ trên mọi tiêu chí.

## 4. Thực thi và kiểm chứng

Mã hoàn chỉnh được lưu trong dự án, không có TODO trong phần nâng cấp. Các module thêm/sửa chính:

- `src/shared/persistence.ts`, `src/background.ts`: retry và native badge/compact state.
- `src/shared/settings-backup.ts`, `src/shared/types.ts`: backup schema và state/patch contracts.
- `src/options.ts`, `public/options.html`: import/export, preview, delta update và section-aware refresh.
- `src/popup.ts`, `public/popup.html`, `public/ui.css`: native store UX và popup payload gọn.
- `tests/persistence.test.ts`, `tests/settings-backup.test.ts`, `tests/native-badge.test.ts`, `tests/popup-state.test.ts`.
- `scripts/options-backup-browser-test.mjs`, `scripts/webstore-browser-test.mjs`, `scripts/statistics-browser-test.mjs`, `scripts/head-to-head-browser-benchmark.mjs`.

Build TypeScript strict/Oxlint/Rolldown/validator MV3 đạt; **106/106 bài logic** và **26/26 nhóm kiểm tra Chrome** đạt trên bản 1.7.0: sao lưu/race/invalidation 7, store native/compact state 5, thống kê/restart 11, thông báo legacy RPC 3. Các profile kiểm thử đã được xóa. Bộ 27 mẫu đối chứng riêng nằm ở mục 5; không cộng chúng vào 26 nhóm chức năng. Hash và đường dẫn báo cáo được chốt trong `test-results/final-validation.json`. Không lấy kết quả cũ 1.4/1.5 gán thành benchmark mới. Chưa chạy lại public YouTube, Edge/Brave hoặc toàn bộ suite all-web trong lượt nâng cấp này.

## 5. Benchmark đối chứng thực chạy — 24/10/2026

**27/27 workload đạt** trên Chromium 147.0.7727.15, macOS x86_64. Ba lượt độc lập mỗi biến thể, mỗi lượt dùng profile mới; xoay thứ tự ba biến thể và đảo thứ tự workload. Tất cả browser/profile/server của phép thử đã được dọn. Raw report: `test-results/adguard-head-to-head.json`. Không dùng hồ sơ hoặc lịch sử duyệt web của người dùng.

Đối chứng là **bản unpacked**, không phải bản ký từ Web Store. Chờ RPC khởi tạo thật của từng ứng dụng: Safora trả state sau `configureEngine`; AdGuard `app/getIsAppInitialized` chỉ true sau `await engine.start()` trong binary phát hành. Đóng UI/onboarding, nghỉ thêm **15 giây bằng nhau**, kể cả control; đo riêng hoạt động ba giây cuối của lần nghỉ rồi mới chạy workload. Mỗi workload tải lại trang, đợi 500 ms và thực hiện 120 animation frames trên 1.000 bài viết. DOM churn thêm 40 node/frame, giữ tối đa 1.200 node. Ad-heavy tạo 40 vùng cosmetic và 40 script, mỗi script của control chạy 5 ms CPU mô phỏng.

### Cấu hình thực tế được ghi nhận

| Biến thể | Static network rules bật | Mục trong JSON tĩnh | Ruleset bật | Dynamic / session |
|---|---:|---:|---|---:|
| Safora | 198.101 | 198.414 | Base 2, Tracking Protection 3, URL Tracking 17, ABPVN 214 | 0 / 1 |
| AdGuard | 70.624 | 70.793 | Base 2 | 0 / 0 |

Network rules loại metadata bằng cùng tiêu chí `!rule.metadata` của validator; số phần tử JSON không được gọi là số quy tắc mạng. Safora dùng TsWebExtension 6.0.1 và dnr-rulesets 5.0.20261013160024; release AdGuard đối chứng dùng engine/ruleset generation khác (6.0.0 theo nguồn release). **Không phải cùng cấu hình bộ lọc**: đây là cấu hình khởi tạo quan sát được trong fixture offline. DNS bên ngoài bị vô hiệu hóa cho cả hai, nên cập nhật, đăng ký mặc định hoặc lựa chọn vùng lúc cài có thể khác khi khởi tạo trực tuyến bình thường. Không dùng kết quả này để suy ra độ phủ tracker/Việt Nam ngang nhau hoặc quy chênh lệch CPU/RAM chỉ cho thuật toán.

Không thêm user rules hoặc allowlist. Host kiểm tra chung cuối cùng `adskeeper.com` có cùng quy tắc Base không điều kiện `||adskeeper.com^` trong cả hai binary. Mỗi biến thể có extension chặn đủ **40/40 request trước server**, ẩn 40/40 vùng ad-heavy và 120 vùng trong DOM churn; control nhận 40 script và không ẩn các vùng đó. Nội dung thường còn hiển thị. Đây là bằng chứng cơ chế trên fixture, không phải tỷ lệ chặn toàn web/YouTube.

### CPU và bộ nhớ trong workload

Mỗi ô là **trung vị [min–max] của ba lượt**. CPU là giây CPU cộng theo PID do CDP cung cấp; RSS là đỉnh quan sát của **tổng RSS các process được CDP báo**, đơn vị MiB. RSS có thể đếm lại bộ nhớ chia sẻ, không phải RAM riêng của extension hoặc bộ nhớ vật lý duy nhất. Lấy mẫu 250 ms có thể bỏ đỉnh ngắn; CPU sau lần quan sát cuối của process đã thoát không đo được. Các workload này không ghi nhận process thoát trong cửa sổ CPU. Page-only metrics và chi tiết từng mẫu có trong JSON.

| Workload | Biến thể | CPU giây | Tổng process RSS MiB | Frame interval P95 ms |
|---|---|---:|---:|---:|
| Trang thường | Không extension | 0.424 [0.413–0.465] | 416.7 [413.9–475.6] | 17.6 [16.9–17.7] |
| Trang thường | Safora 1.7.0 | 0.545 [0.450–0.799] | 1034.5 [871.9–1068.8] | 17.6 [17.6–18.3] |
| Trang thường | AdGuard 5.5.3.3 | 0.484 [0.475–0.510] | 1620.8 [1468.7–1633.1] | 17.7 [17.5–17.7] |
| DOM thay đổi | Không extension | 1.308 [1.255–1.467] | 453.3 [451.8–463.2] | 17.8 [17.5–18.2] |
| DOM thay đổi | Safora 1.7.0 | 1.378 [1.267–2.286] | 1079.9 [852.9–1121.2] | 17.6 [17.4–20.5] |
| DOM thay đổi | AdGuard 5.5.3.3 | 1.384 [1.297–1.565] | 1449.4 [1414.4–1666.8] | 17.8 [17.6–17.8] |
| 40 script quảng cáo | Không extension | 0.889 [0.818–0.901] | 472.3 [426.5–473.9] | 17.7 [17.7–18.6] |
| 40 script quảng cáo | Safora 1.7.0 | 0.622 [0.613–0.994] | 1074.1 [803.9–1139.5] | 17.6 [17.4–17.7] |
| 40 script quảng cáo | AdGuard 5.5.3.3 | 1.636 [1.417–1.690] | 1615.8 [1465.8–1678.7] | 17.7 [17.5–17.7] |

Không có long task trên 50 ms bắt đầu trong workload ở 27 mẫu. Điều này không chứng minh không có giật trên trang thật. Safora có một mẫu DOM churn CPU **2,286 s**, P95 **20,5 ms**, được giữ nguyên trong bảng thay vì loại bỏ. Ba lượt còn ít và khoảng mẫu chồng lấn: trang thường Safora có CPU trung vị cao hơn AdGuard; DOM churn trung vị gần ngang nhưng Safora có outlier; ad-heavy Safora thấp hơn trong fixture này. Tổng process RSS trung vị của Safora thấp hơn đối chứng trong cả ba workload, đồng thời cả hai extension đều cao hơn control. **Không có kết luận Safora luôn nhẹ hơn AdGuard hoặc nhẹ hơn khi không cài.**

### Kiểm tra giai đoạn nghỉ và khởi tạo

| Biến thể | CPU ba giây cuối nghỉ: trung vị [min–max] s | RSS cuối nghỉ: trung vị [min–max] MiB | Launch/install/ready/preflight: trung vị [min–max] s |
|---|---:|---:|---:|
| Không extension | 0.044 [0.041–0.071] | 400.8 [398.4–401.4] | 2.44 [2.39–3.11] |
| Safora 1.7.0 | 0.050 [0.049–0.053] | 1044.3 [1011.3–1047.2] | 11.03 [11.00–11.10] |
| AdGuard 5.5.3.3 | 0.047 [0.042–0.051] | 1599.7 [1595.3–1607.1] | 9.39 [8.95–9.50] |

Hoạt động cuối lần nghỉ khoảng 0,04–0,07 giây CPU trên khoảng ba giây thực, không có process thoát. Đây là trạng thái **sau 15 giây nghỉ trong automation**, không phải bảo đảm idle/steady-state cho mọi máy. Playwright có thể gắn debugger vào worker và ảnh hưởng việc ngủ tự nhiên. Thời gian launch/install/ready/preflight còn gồm thời gian dựng trang và một giây đợi trước preflight, không phải CPU cài đặt thuần; chưa đo đỉnh RAM khi cài.

### Minh bạch các lượt đo và nguồn

- Lượt đầu dùng `resourcelow.com` thất bại preflight ở AdGuard vì host đó không có trong snapshot Base đối chứng; không coi đây là lỗi engine. Báo cáo một phần giữ tại `adguard-head-to-head-preflight-failed.json`. Sau đó kiểm tra chính tệp DNR của cả hai và dùng host chung `adskeeper.com`; không thêm quy tắc giả cho một bên.
- Lượt hoàn chỉnh chỉ nghỉ một giây sau ready giữ tại `adguard-head-to-head-early.json` (27 mẫu). Quan sát CPU các workload đầu của AdGuard cao hơn các workload sau cho thấy chi phí hậu khởi tạo có thể trộn vào số đo. Vì vậy chạy lại toàn bộ ba profile/lượt cho mỗi biến thể với 15 giây nghỉ bằng nhau; **bảng trên chỉ dùng lượt sau**. Không ghép/chọn mẫu tốt từ hai lượt.
- CLI đã đọc ZIP chính thức và kiểm SHA-256 khớp nguồn; từng file unpacked được đối chiếu hash với file trong ZIP trước đo. SHA tree của cả hai package được kiểm lại sau toàn bộ workload, không thay đổi. Bỏ `_metadata` do Chrome sinh khỏi phép hash.

| Artifact | SHA-256 |
|---|---|
| Safora 1.7.0 package tree | `c574fabb9fc8935a94a1ff1b2ec240e2d3b2b28b950f89bf426d0a90392ac640` |
| AdGuard 5.5.3.3 package tree | `078ebc00b1af903e05bd4eaff7daefca54469f4969dd1f976ad0a7bf0271fbf8` |
| ZIP AdGuard chính thức | `628b5da9749cf6b4730cf8ffe28b6afdb2b3e029c1acd918c73d7c4b2e90986e` |

Tái lập: tải ZIP chính thức trong phần đầu, giải nén vào thư mục riêng rồi chạy runner với `--adguard /đường/dẫn/đã/giải/nén --archive /đường/dẫn/chrome-mv3.zip --settle-ms 15000`. Dùng cùng Chromium và giữ máy ít tác vụ nền. So cấu hình lọc chuẩn hóa, thiết bị yếu, Chrome/Edge/Brave có người dùng thực, sleep tự nhiên, HTTPS, workload dài và corpus false-positive cần là các lượt kiểm chứng tiếp theo. Không có phép thử YouTube công khai trong benchmark này.
