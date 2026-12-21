# Kết quả kiểm chứng

## Safora 1.16.0 — rà soát phát hành ngày 20-12-2026

- Build đạt TypeScript strict, Oxlint, Rolldown và validator MV3. Artifact ghi 236.109 quy tắc mạng, 130.547 dòng cosmetic/script, 14 danh sách và ruleset `7.0.20261215195542`.
- `npm test` đạt **161/161 bài logic**. `npm run test:browser` đạt **18/18 nhóm**. `npm run test:youtube:responses` đạt **13/13**.
- `npm run test:webstore`, `npm run test:statistics`, `npm run test:all-web`, `npm run test:vietnam` và `npm run test:web-coverage` đều hoàn tất. Vietnam dùng `dist.previous` làm baseline cục bộ khi không có baseline lịch sử riêng.
- Feed Quick fixes được ghim vào commit `ed7e8d5528bc4f9cc427591e5f0a89a0b7f37bd7`. Lần kiểm tra HTTPS thật tải được 179 quy tắc và bỏ qua 306 dòng không tương thích MV3 hoặc không an toàn, giữ nguyên engine khi có lỗi.
- `npm audit --omit=dev` và `npm audit` toàn bộ cây hiện **0 cảnh báo** sau khi pin override `zod@4.6.6` và `follow-redirects@1.16.3`. Typecheck, lint, build và toàn bộ test đều đạt với các override này.
- Webstore ZIP và unpacked ZIP được đóng gói lại sau build cuối, mỗi gói có payload tree SHA-256 được kiểm tra trước khi ghi report.

Các mục bên dưới là bằng chứng lịch sử của những bản trước và giữ nguyên phiên bản của từng lượt.

## Safora 1.15.0 — độ đúng và chẩn đoán với AdGuard, ngày 26-10-2026

[Báo cáo đầy đủ](SAFORA-1.15.md), [nguồn và quyết định tích hợp](ADGUARD-1.15-SOURCES.md), [review độc lập](ADGUARD-1.15-REVIEW.md). Giữ nguyên 14 bộ lọc, dependency, quyền và phần uBOL của 1.14; không thêm engine thứ hai.

- Sửa công tắc scriptlet cá nhân bằng AST: giữ rule mạng/CSS chứa `+js(`, tắt đúng cú pháp ABP. Tiền xử lý nhánh Chromium MV3 tránh chặn nhầm từ nhánh Firefox. Đã tái hiện lỗi ở 1.14 và xác nhận hành vi đúng ở 1.15 bằng Chrome.
- Nhật ký tùy chọn tra source map AdGuard; giữ ID khi lỗi/cấu hình thay đổi, giới hạn cache và ngừng thử lại sau timeout. Hiển thị phiên bản/ngày nguồn 14 danh sách; không dùng ngày build thay ngày lọc.
- Build/TypeScript/lint/validator đạt; **159/159 bài logic**, **18 nhóm Chrome nền + 8 nhóm sao lưu + 11 nhóm tích hợp mới** đạt. Đã kiểm nâng cấp cùng hồ sơ, khởi động lại, giữ cấu hình/ngoại lệ/quy tắc/lịch sử và nhập/xuất.
- Đối chiếu chức năng bốn bên hoàn tất: 20 nhóm kiểm/quan sát ở 1.14, 23 ở 1.15, 20 ở uBOL, 20 ở AdGuard. Số nhóm không phải điểm xếp hạng; uBOL có một mục quy tắc cá nhân không áp dụng. Hai lỗi thông báo trang Options của AdGuard được giữ và phân loại riêng, không bị xóa khỏi bằng chứng.
- Hiệu năng: 12 lượt, ba hồ sơ mới mỗi tiện ích, bốn tab, luân phiên thứ tự; không bỏ mẫu hoặc chạy lại. CPU nghỉ trung vị 1.14/1.15/uBOL/AdGuard là **6,09% / 5,92% / 1,34% / 3,86%** một lõi; RSS tổng Chrome **1.328 / 1.309 / 1.031 / 1.495 MiB**. Khoảng Safora chồng lấn, chưa chứng minh giảm CPU/RAM ổn định; uBOL dùng CPU thấp hơn trong bài thử. Bảng đầy đủ cả DOM/đợt yêu cầu, min–max và giới hạn ở báo cáo 1.15.
- Bản dựng đã thử có tree SHA-256 `09a490f63f351db6423a17c1c1e24a06c69922fabdb9f8b4d3f7a808eedbfe36`. Toàn bộ dữ liệu 14 bộ lọc giống byte bản 1.14; dung lượng tăng 4.050 byte không được diễn giải thành RAM.
- Trang thật: 12 quan sát HTTP 200, có DOM chính; Guardian còn hộp cookie hoặc ảnh nền xanh ở đối chứng AdGuard. Safora 1.14/1.15 cùng ẩn slot Báo Đầu tư nhưng ảnh vẫn tải. Chưa xác nhận tăng độ phủ mặc định ở 1.15; lỗi trang và các lần thiết lập AdGuard chưa đạt giữ riêng.
- **Phải tải lại tiện ích sau khi thay tệp**: bài nâng cấp đã quan sát worker cũ còn chạy dù manifest hiển thị phiên bản mới khi chỉ khởi động lại Chrome. Reload tiện ích rồi reload website đã được kiểm.

Số đo CPU/RAM, quan sát trang thật, khác biệt cấu hình và giới hạn được ghi trong báo cáo 1.15. Bằng chứng mới ở `test-results/adguard-*.json`, `browser-report.json`, `settings-backup-browser-report.json` và manifest phát hành `release-validation.json`; bản manifest 1.14 được giữ riêng tại `release-validation-1.14.json`. Các mục dưới đây là lịch sử của những bản trước, không phải số đo hiệu năng của 1.15.

## Safora 1.14.0 — uBOL chọn lọc, ngày 26-10-2026

[Báo cáo đầy đủ](SAFORA-1.14.md) và [đối chiếu nguồn](UBOL-INTEGRATION-SOURCES.md) ghi phạm vi, checksum/giấy phép, các dòng bị loại và giới hạn phép đo. Bổ sung 4.626 DNR Badware + 1.800 DNR URLhaus, không thêm regex/scriptlet hoặc quyền. 12 bộ lọc cũ giữ nguyên byte; đang bật mặc định 204.531 DNR mạng.

- Build/TypeScript/lint/validator đạt; 151 kiểm thử logic, 18 nhóm Chrome nền, 8 nhóm sao lưu, 14 nhóm thống kê/nâng cấp đạt.
- Đối chiếu chức năng: 19 nhóm kiểm/quan sát bản1.13, 22 bản1.14, 19 uBOL. Ba mẫu tải trước đây bị chặn bởi bản mới; không truy cập host độc hại thật.
- Hiệu năng: 9 hồ sơ mới, bốn tab, ba lượt mỗi bản, luân phiên thứ tự. CPU nhàn rỗi trung vị 1.13/1.14/uBOL: 6,30%/5,17%/1,48% một lõi; RSS tổng: 1.219/1.306/1.029 MiB. Khoảng Safora chồng lấn/rộng; chưa chứng minh bản mới nhẹ hơn. uBOL dùng CPU thấp hơn trong bài thử.
- Trang thật: 9 quan sát HTTP200 trên Báo Đầu tư, VnExpress, The Guardian với nguồn lọc cố định. Chưa xác nhận tăng chặn quảng cáo so với1.13 ở ba trang này. Không suy số request lỗi thành tỷ lệ chặn; cookie overlay và lỗi JavaScript trang vẫn được ghi nhận.
- Có kiểm lỗi tải/chuyển đổi/quota/storage, giữ build cũ, migration và sao lưu tương thích1.13. Popup vượt600px đã được sửa; kiểm lại đạt587px rỗng/565px có biểu đồ.

Bằng chứng cuối: `test-results/ubol-comparison-functional.json`, `ubol-comparison-performance.json`, `ubol-comparison-live.json`, các báo cáo kiểm thử và `release-validation.json`. Các lần thất bại/khảo sát được giữ riêng, không dùng để chọn số đo đẹp. Các mục bên dưới là lịch sử các bản trước.

## Safora 1.13.0 — một ca quảng cáo lọt được xác nhận, ngày 26-10-2026

Đã lưu bản 1.12 trước khi sửa ở `/private/tmp/safora-before-next-1.12.0-dist` và bản nguồn nén `/private/tmp/safora-before-next-1.12.0-source.tar.gz` (SHA-256 `8c5dc9c0008c8cf77853b6412d5a0f023d36edbf23035b45240f06625beb49bf`). Bản 1.12 trước đó đã đóng gói và kiểm thử xong; không làm lại các thay đổi của bản đó. Safora không nằm trong Git checkout nên đối chiếu bằng bản dựng lưu và SHA-256 từng tệp.

### Ca lọt và quy tắc mới

[Báo Đầu tư](https://baodautu.vn/) trả HTTP 200 ngày 26-10-2026 với banner thương mại 300×250 trong `ul#ads_share_right1`. Slot chứa ba liên kết cùng website `/views_ads/947/`, `/970/`, `/976/` và ảnh 300×250 từ `media.baodautu.vn`. Đây là yêu cầu first-party; chặn cả miền ảnh hoặc đường dẫn click có thể làm hỏng nội dung khác. Mười danh sách nền chưa có quy tắc áp dụng cho slot này.

Chrome 147 nạp Safora 1.12 trên trang thật cho thấy slot **còn hiện, 300×250**; cả ba ảnh trong slot đã tải (`naturalWidth > 0`), bài viết vẫn hiện. Với bản 1.13, cùng URL và cài đặt mặc định cho thấy slot **`display:none`**, bài viết và `#ads_share_right10`/`#ads_share_vip` vẫn hiện. Kết quả gốc ở `test-results/live-baodautu-baseline.json` và `test-results/live-baodautu-upgraded.json`. Quảng cáo có thể xoay hoặc thay đổi theo vùng/tài khoản; đây là hai lần quan sát, không phải tỷ lệ chặn ổn định.

Quy tắc bổ sung là `baodautu.vn###ads_share_right1` trong nhóm Quảng cáo. ID chính xác tránh slot `right10` đang chứa Facebook và banner `vip` đầu trang; không dùng selector chung `.ads`, quét DOM, timer hay JavaScript mới. CSS ẩn khung nhưng ảnh vẫn có thể tải, nên không tính đây là tiết kiệm băng thông. Bộ Web thành **10 quy tắc: 2 mạng + 8 CSS**. Tổng DNR giữ **205.308**, cosmetic/script nguồn **127.614**. Bản dựng bỏ metadata Chrome là **57.161.631 byte**, tăng **306 byte** so với 1.12; cả 40 tệp JavaScript giữ nguyên byte. `ruleset_0` chỉ thay checksum tham chiếu tới Web; mười danh sách AdGuard/ABPVN, bộ Việt Nam, content, YouTube, quyền và dependency giữ nguyên.

### Kiểm soát cập nhật bộ lọc

Đã thêm `npm run audit:filters -- --baseline /duong-dan/dist-cu --candidate dist --output /duong-dan/bao-cao.json`. Công cụ kiểm checksum snapshot, sự hiện diện của 10 danh sách, số quy tắc mạng, các quy tắc thêm/bớt, loại hành động, regex, quyền và hash mọi ruleset được khai báo. Khi đối chiếu 1.12 với chính bản lưu, không có thay đổi; thử sửa `host_permissions` trong một bản thử tạm đã bị từ chối. Đối chiếu 1.12 → 1.13 báo **không danh sách nền nào đổi**, chỉ `ruleset_90002` đổi và cần rà thủ công. Báo cáo: `test-results/filter-upgrade-audit-1.12.json`, `filter-upgrade-audit-1.13.json`. Bộ AdGuard nền vẫn ghim `5.0.20261013160024`; không nâng danh sách khi chưa xác nhận được một bản mới và hành vi hồi quy.

### Kiểm thử và hiệu năng

Build TypeScript/Oxlint/Rolldown/validator đạt; **134/134 bài logic đạt**. Bài Chrome đối chiếu 1.12/1.13 trên cấu trúc quảng cáo đã ghi nhận đạt HTTP và HTTPS, slot ban đầu và sau thay đổi route, nội dung thường, miền khác, bật/tắt nhóm Quảng cáo, bảo vệ toàn cục và ngoại lệ riêng website. Đây là proxy cục bộ không chạy mã quảng cáo của báo; đối chứng trang thật ở trên là phép kiểm riêng. Báo cáo `test-results/baodautu-browser-report.json` có `completed:true` và dọn hồ sơ thành công.

Bài toàn web của bản 1.13 cũng đạt **7/7 nhóm**: chặn mạng Base/Privacy/Việt Nam trên báo, cửa hàng, diễn đàn SPA, video và iframe lồng; quy tắc cá nhân, `$badfilter`, bộ đếm, form/giỏ hàng/media cục bộ, ngoại lệ theo trang và công tắc toàn cục. Báo cáo `test-results/all-web-browser-report.json` có `completed:true`. Không xem những fixture này là kiểm thử mua hàng hay phát trực tuyến thực.

Phép đo nhiều tab dùng Chrome mới cho từng lượt, cùng bốn trang tin cục bộ (mỗi tab có 1.000 dòng thường và ba component quảng cáo đã bị cả hai bản ẩn), Ads/Privacy/Việt Nam bật và logging tắt. Chờ 15 giây rồi đo idle 45 giây; đảo thứ tự 1.12/1.13 qua ba lượt mỗi bản. Không chạy build/bài Chrome khác đồng thời. Phép đo này kiểm chi phí nền khi nhiều tab mở; tên miền fixture không khớp quy tắc Báo Đầu tư mới, nên không đo riêng chi phí CSS của slot đó.

| Trung vị [min–max], bốn tab idle 45 giây | 1.12.0 | 1.13.0 |
|---|---:|---:|
| CPU tổng process Chrome, giây | 0,980661 [0,720127–1,151412] | 0,871518 [0,798152–0,936334] |
| Tổng RSS trước idle, MiB | 1.533,86 [1.528,89–1.546,01] | 1.511,14 [1.270,78–1.516,05] |
| Tổng RSS sau idle, MiB | 1.157,89 [769,13–1.160,07] | 1.153,67 [725,75–1.158,21] |

Sáu mẫu đều dài ít nhất 45 giây, có 10 process ở mỗi snapshot, không thiếu PID/RSS và hồ sơ thử đã dọn. CPU trung vị thấp hơn nhưng khoảng đo chồng lấn. RSS sau idle có hai mẫu thấp khác hẳn phần còn lại; giữ nguyên chúng và **không kết luận 1.13 giảm CPU/RAM ổn định**. CPU là tổng delta process Chrome, RSS là tổng snapshot có thể đếm trùng bộ nhớ chia sẻ, không phải tài nguyên riêng Safora. Playwright có thể giữ worker thức; chưa đo nhiều giờ, mạng/quảng cáo thực hoặc Edge/Brave. Báo cáo `test-results/multitab-idle-report.json` có `completed:true`, đủ sáu mẫu và cleanup không lỗi. Lượt đầu dừng ở phiên thứ sáu vì trang Options không phát sự kiện `load` trong 90 giây; đã giữ `test-results/multitab-idle-first-attempt.json` với `completed:false` và năm mẫu. Runner đổi sang đợi `domcontentloaded` rồi vẫn xác nhận cấu hình/engine trước khi đo; chạy lại toàn bộ, không ghép hoặc bỏ mẫu thất bại để tính kết quả.

Chưa kiểm phiên đăng nhập, giỏ hàng hoặc thanh toán thực trên Báo Đầu tư, video có DRM, mọi trang quốc tế, Edge/Brave hay quảng cáo thay đổi theo vùng/tài khoản. Các bài toàn web dùng dữ liệu cục bộ để kiểm luồng form/giỏ hàng/media, không phải giao dịch thật. Bản 1.13 chỉ khắc phục vị trí đã quan sát; quảng cáo khác và video chèn phía server vẫn có thể lọt.

Chạy lại trong thư mục `Safora` (giữ riêng bản `dist` 1.12 trước khi build 1.13):

```sh
npm run build
npm test
npm run test:baodautu -- --baseline /duong-dan/dist-1.12
npm run test:all-web
npm run audit:filters -- --baseline /duong-dan/dist-1.12 --candidate dist
npm run test:multitab-idle -- --baseline /duong-dan/dist-1.12 --upgraded dist --trials 3
```

Phép kiểm trang thật `npm run test:live-baodautu -- --extension dist` cần Internet và chỉ là một quan sát phụ thuộc quảng cáo đang phát. Khi đo CPU/RAM, đóng các bài Chrome/build khác. Sau khi thay `Safora/dist`, tải lại tiện ích trong trang Extensions và tải lại website.

## Safora 1.12.0 — chẩn đoán CPU, tối ưu và mở rộng, ngày 26-10-2026

Lưu baseline 1.11 tại `/private/tmp/safora-before-optimization-1.11.0/` trước khi sửa. So với gói phát hành, 102 tệp nguồn chỉ khác khoảng trắng đầu dòng tiêu đề tài liệu này; giữ thay đổi đó. Không có thay đổi mã nguồn của người dùng bị ghi đè. Các báo cáo 1.11 được giữ trong `test-results/previous-1.11/`.

### Mức CPU +6,41% xuất phát từ phép đo nào?

Đó là **tổng CPU các process Chrome**, gồm browser/GPU/renderer, trong khoảng 120 frame cập nhật DOM; không phải CPU riêng Safora. Giữa 1.10 và 1.11, `content.js` và `youtube-main.js` giống hệt byte. Cảnh 1.10 còn ba khung AMP; 1.11 ẩn chúng, khiến bố cục và phần feed nằm trong viewport khác nhau. Không có request quảng cáo mới hoặc thông điệp khởi tạo content trong vòng DOM đang đo; không thể lấy tối ưu callback/thống kê lần này làm lời giải cho GPU trong phép đo cũ.

Đã thực hiện các đối chứng sau trên Chrome 147.0.7727.15, ba profile mới mỗi bản, đảo thứ tự và giữ mọi mẫu:

| Đối chứng 1.10 → 1.11 chưa tối ưu | CPU trung vị, giây | Ý nghĩa |
|---|---:|---|
| Dữ liệu lịch sử | 1,269178 → 1,350544 (**+6,41%**) | GPU tăng 0,057138 giây trong chênh CPU tổng 0,081366 giây. |
| Chạy lại nguyên runner cũ | 1,580882 → 1,661958 (**+5,13%**) | Tái hiện chiều tăng, nhưng giá trị tuyệt đối/RSS dao động; chưa xác định CPU riêng extension. |
| Cảnh gốc trong runner chẩn đoán | 1,376633 → 1,615944 (**+17,38%**) | Có thêm cửa sổ đo idle/drain và xoay hai cảnh trong một profile; không thay thế runner gốc. |
| Giữ hình học bằng wrapper dành chỗ | 1,617822 → 1,690082 (**+4,47%**) | GPU chênh 0,159680 → 0,062983 giây so với cảnh gốc trong cùng lượt; bố cục ảnh hưởng kết quả, nhưng wrapper cũng làm tăng style/layout của cả hai. |
| Đầu ra hiển thị giống hệt | 1,499056 → 1,326418 (**−11,52%**) | Hai bản nhận cùng CSS thử nghiệm của trang. Sáu cặp ảnh trước/sau khớp pixel; bộ lọc và mã extension không đổi. Mức tăng không tồn tại ổn định khi giữ cùng đầu ra. |

Trong phép giữ hình học, chênh theo cặp chạy từ −0,477466 đến +0,137475 giây; các mẫu đầu và RSS có biến thiên lớn. Cửa sổ chờ thêm 0,5 giây sau workload chỉ có CPU trung vị khoảng 0,013–0,019 giây, chưa ủng hộ giả thuyết GPU hoàn tất muộn là nguyên nhân chính.

**Kết luận có bằng chứng:** phép đo cũ bị lẫn chi phí vẽ những cảnh khác nhau và biến thiên giữa các phiên; chưa có bằng chứng về mức tăng cố định 6,41% trong mã Safora. Đối chứng đầu ra không chứng minh 1.11 nhanh hơn 11,52% nói chung và không phân rã chính xác toàn bộ lần chạy lịch sử. CSS dành chỗ/CSS đồng nhất chỉ tồn tại trong runner chẩn đoán, không được đưa vào tiện ích để giữ khoảng trống hoặc làm đẹp benchmark.

Nguồn số liệu: `cpu-reproduction-1.10-1.11.json`, `cpu-attribution-1.10-1.11.json`, `cpu-matched-output-1.10-1.11.json` trong `test-results/`. 12 pha hình học và sáu pha đầu ra đều hoàn tất, hash build giữ nguyên, cleanup đạt. Các ảnh PNG đối chứng nằm cạnh báo cáo cuối; so sánh dùng pixel RGBA đã giải mã, không chỉ byte PNG.

### Hai tối ưu đã triển khai

- **Tái sử dụng handler native:** trước đây mỗi thông điệp gọi `engine.getMessageHandler()`, tạo mới `MessagesApi` và một hàm bound. Nay khởi tạo lười đúng một handler cho vòng đời engine. Constructor upstream chỉ giữ tham chiếu engine/tabs/log; việc lọc vẫn đọc cấu hình hiện hành, không cache kết quả theo tab hay trả lời cũ sau khi đổi cấu hình.
- **Giảm đối tượng ngày giờ tạm:** `dayOffset()` định dạng trực tiếp Date vừa tính thay vì tạo thêm một Date từ cùng timestamp. Không cache thời gian, không thay phép tính ngày địa phương/DST, không bỏ thống kê hoặc giảm tần suất ghi/chặn.

Kiểm thử handler chạy chính callsite Safora, toàn bộ lớp/factory MessagesApi đã ghim SHA và validator thật; thay thế dịch vụ Chrome/lọc bên dưới để quan sát. **Trước sửa 3/4 bài thất bại do tạo handler lặp; sau sửa 4/4 đạt**, gồm 20 frame gọi đồng thời, thay đổi chính sách, payload/sender lỗi, cookie/cosmetic/assistant và lỗi phụ thuộc rồi hồi phục. Benchmark hẹp 25.000 thông điệp giảm 25.000 lần tạo handler trong cửa sổ đo xuống 0 sau làm nóng; không diễn giải thành giảm CPU trình duyệt. Bằng chứng: `tests/engine-message-handler.test.ts`, `test-results/engine-message-handler-1.12.txt` và `test-results/engine-message-benchmark-before-fix.json`; runner benchmark giữ cả hai đường gọi cũ/mới để đối chiếu lại.

Phép thử trực tiếp `recordBlock` ban đầu báo đỏ: 3.000 → 3.000 đối tượng Date/1.000 sự kiện. Sau sửa đạt: **3.000 → 2.000**, lịch sử/số đếm giống nhau. Năm mẫu × 100.000 sự kiện cho CPU Node trung vị 142.380 → 142.039 microsecond; mức chênh thời gian nhỏ, không khẳng định cải thiện CPU đáng kể từ riêng thay đổi này. Sáu bài lịch sử/ngày/đổi đồng hồ/số nguyên vẫn đạt. Bằng chứng `statistics-allocation-before-fix.json`, `statistics-allocation-benchmark.json`, `statistics-unit-1.12.txt`.

### Mở rộng chặn dựa trên nguồn đã kiểm tra

Bổ sung **3 CSS chuẩn** vào Safora Web, hiện **9 quy tắc: 2 mạng + 7 CSS**, trong đó bốn CSS generic. Không thêm regex, procedural CSS, scriptlet, observer, polling hoặc nguồn cập nhật nền.

| Quy tắc | Bằng chứng và phạm vi |
|---|---|
| `##.rennab[id^="sdaWeb_"][data-position^="Web_Sda"]` | 136 slot khớp cả ba dấu trên Tiền Phong (45), Báo Tin Tức (36), VietnamPlus (32), Công Luận (23). Đều rỗng và ban đầu ẩn trong HTML; runtime chung có BannerManager/adsData/appendAd/trackImpression và các vị trí Web_Sda*. Native CSS ngăn slot hiện lại khi được kích hoạt; không phải đã quan sát 136 quảng cáo thực phát. |
| `cand.vn##.banner[id^="adsWeb_"][data-position^="Web_Ads"]` | 28 slot trên miền mới CAND, `cand.com.vn` chuyển tới `cand.vn`; yêu cầu đồng thời ba dấu, không chọn banner thông thường. Các slot nguồn ban đầu ẩn. |
| `baoxaydung.vn##aside[aria-label="Quảng cáo"]` | Bảy aside được ghi rõ là quảng cáo, chỉ chứa DIV pos-* rỗng hoặc ad zone, không chứa nội dung bài viết. Giữ aside tin liên quan, label gần giống và DIV cùng label. |

[Runtime quảng cáo chung](https://common.mcms.one/assets/js/web/common.min-0.1.76.js) đã đọc tĩnh: 779.697 byte, SHA-256 `4271fb24668b4e3e1845b4cb76d3f3da0b7e7e69902aa5bc8b387649549e4efe`. [Công Luận](https://congluan.vn/) 122.778 byte/SHA `8aaa2616d44a1398ec6ab108e645d3cf0d51d631d7b24f5b7b7990a63920c3bc`; [CAND](https://cand.vn/) 130.070 byte/SHA `aabcdac91daf42501360d2c502230e0d69a16710e6af6feb07342a4ace7a3f36`; [Báo Xây Dựng](https://baoxaydung.vn/) 434.306 byte/SHA `8f4ab73e71f00a18ba0749294460ca81f5d5445b131c17811cec2b4fb93732ee`. Chứng cứ/đối chiếu 12 danh sách: `test-results/web-research-1.12/`.

Không thêm ca HardwareZone/MacRumors/Newegg vì 403; không thêm `.adSlot` ở các báo đã được Base xử lý. Loại `qc_cta_home` của Kinh Tế Đô Thị vì đó là giới thiệu ấn phẩm báo in. Tất cả slot mới được kích hoạt trong fixture có kiểm soát; chưa chạy quảng cáo thật hoặc phiên đăng nhập thực trên các publisher này.

### Kiểm thử chức năng và tính toàn vẹn

Build TypeScript/Oxlint/Rolldown/validator đạt; **134/134 bài logic đạt**. Lượt build đầu dừng vì runner mới đang được hoàn thiện có import chưa dùng; sau khi hoàn thiện chạy lại toàn bộ build thành công, không bỏ qua lint. Quy tắc cũ và adapter vẫn được kiểm tra checksum/giới hạn.

Đối chiếu 1.11/1.12 đạt **6 nhóm tổng hợp**, `web-expansion-report.json` có `completed:true`:

- **20 lượt bố cục HTTP/HTTPS**: Công Luận, miền không nằm trong danh sách nhưng dùng SDA, CAND, Báo Xây Dựng và Tiền Phong. Mỗi bản có 12 vị trí qua hai giao thức: 10 vị trí bổ sung chuyển từ hiện sang ẩn; hai vị trí Tiền Phong đã được bộ Việt Nam ẩn từ trước. Thay node sau pushState vẫn đúng.
- **310 đối chứng mỗi bản** giữ nội dung, class/ID/position gần giống, ảnh, script, JSON, form đăng nhập/đặt hàng/trả lời và giỏ hàng mô phỏng; media WAV cục bộ có đồng hồ chạy. Không phải tài khoản, thanh toán, codec video/streaming/DRM thực.
- **246 request thử thực:** 162 bị chặn trước server, 84 được phép tới đúng một lần, gồm provider cũ, tên miền giả hậu tố, yêu cầu cùng website và các trạng thái công tắc. **72 kết quả DNR native** kiểm sáu loại được chặn và ba loại nằm ngoài phạm vi, trên cả hai bản/giao thức.
- `generichide` miễn generic SDA ở Công Luận nhưng giữ mạng; `#@#` miễn riêng SDA vẫn giữ AMP/Base. Tiền Phong giữ scoped CSS khi generic bị miễn hoặc Ads tắt. Ads bật/Việt Nam tắt vẫn có generic mới; cả hai tắt mới hiện slot. Global/site off/on và parent allowlist kế thừa vào iframe khác nguồn đều đạt.
- Hai quy tắc scoped không ẩn cùng markup ở miền ngoài. Engine không cảnh báo lúc đầu/cuối, ruleset bật thực khớp cấu hình, logging tắt, artifact không đổi, profile/server được dọn.

Giữ nguyên từng byte **mười danh sách nền, bộ Việt Nam, content.js, youtube-main.js và block-index**. Mọi dòng quy tắc Web cũ còn nguyên; hai DNR Web không đổi ID/phạm vi/nội dung. Tổng vẫn **205.308 DNR**, **198.105 bật mặc định**, **180 regex**; cosmetic/script nguồn tăng **127.610 → 127.613**. Quyền/dependency giữ nguyên.

Build **57.160.375 → 57.161.325 byte (+950)**; 40 JS tổng **3.318.202 → 3.318.219 byte (+17)**, 37/40 JS giữ byte. Nguồn Web 2.155 byte, ruleset 3.163 byte. Dung lượng này không phải số RAM. Bằng chứng `optimization-footprint-1.12.json`, `build-1.12.txt`, `unit-1.12.txt`, `lint-1.12-final.txt`.

Đã chạy thêm **7/7 nhóm all-web** và **11/11 nhóm thống kê** trên bản 1.12. All-web kiểm Base/Privacy/ABPVN, `$badfilter`, scriptlet/ExtendedCSS cá nhân, SPA và hai tầng iframe qua bật/tắt/ngoại lệ. Thống kê kiểm bốn request mạng chặn thực theo nhóm, quyền đọc dữ liệu, số đếm qua restart, biểu đồ dữ liệu mẫu, bàn phím và giao diện hẹp; dữ liệu mẫu chỉ trong profile kiểm thử. Báo cáo `all-web-browser-report.json` có `completed:true`; `statistics-browser-report.json` có version 1.12.0, `failure:null`, `profileRemoved:true`. Không cần suy trạng thái đạt từ việc file tồn tại.

### CPU/RAM cuối: 1.11.0 so với 1.12.0

Runner `optimization-performance-test.mjs` dùng **ba profile mới mỗi bản**, đảo thứ tự, 15 giây ổn định sau khi engine/CSS đã sẵn sàng. Hai bản **đều chặn ba khung AMP bằng bộ lọc thật**, cùng HTML, cùng cài đặt mặc định và nội dung đã lọc. Không có CSS giữ chỗ hoặc CSS ép đầu ra của runner chẩn đoán trong phép đo này. Không chạy build/browser test khác đồng thời.

Ba cửa sổ tách riêng: idle 2 giây; 120 frame cập nhật DOM như trước; sau đó 120 script tới provider quảng cáo đã có, chờ cả 120 lượt chặn được lưu vào thống kê thật. Kiểm server không nhận request quảng cáo và không loại mẫu. Sáu profile đều đủ 120 lượt đã lưu, tổng **720 lượt chặn/đếm**, không mất sự kiện để giảm CPU.

| Trung vị [min–max] | Baseline 1.11.0 | Bản 1.12.0 |
|---|---:|---:|
| CPU toàn Chrome, pha DOM, giây | 1,389920 [1,382547–1,480391] | 1,400798 [1,337555–1,478538] |
| CPU toàn Chrome, 120 request + lưu đếm, giây | 0,500591 [0,457283–0,505644] | 0,511644 [0,466262–0,804342] |
| CPU toàn Chrome, idle 2 giây, giây | 0,030318 [0,028741–0,033058] | 0,027035 [0,026176–0,045102] |
| RSS tổng sau DOM, MiB | 1.278,98 [1.265,09–1.279,69] | 1.285,75 [708,62–1.287,46] |
| RSS tổng sau đợt chặn, MiB | 1.078,45 [1.069,97–1.080,54] | 1.078,66 [649,13–1.080,21] |
| Task renderer, pha DOM, giây | 0,588911 [0,579226–0,608946] | 0,584281 [0,552452–0,598651] |
| JS heap trang sau DOM, byte | 4.522.164 [4.521.532–4.522.440] | 4.522.172 [4.521.016–4.523.984] |
| P95 khoảng frame, ms | 17,7 [17,7–17,8] | 17,7 [17,6–17,7] |

CPU DOM trung vị **+0,010878 giây (+0,78%)**; CPU đợt chặn **+0,011053 giây (+2,21%)**; RSS sau DOM **+6,77 MiB (+0,53%)**. Idle giảm 0,003283 giây trong cửa sổ 2 giây; không lấy phần trăm tương đối của khoảng rất nhỏ này để tuyên bố giảm CPU toàn ứng dụng. Không có long task trên 50ms ở pha DOM; không có process mới/thoát hoặc PID thiếu RSS trong cửa sổ đó. Khoảng đo chồng lấn và có mẫu RSS thấp bất thường vẫn được giữ.

**Chưa chứng minh giảm CPU/RAM tổng Chrome một cách ổn định.** Kết quả xác nhận hai chỗ cấp phát lặp đã giảm, chức năng lọc không bị cắt và thời gian frame không xấu đi trong mẫu thử; không chứng minh phần chênh CPU tổng là lợi ích của hai thay đổi. Không so trực tiếp +0,78% với +6,41% để tuyên bố đã giảm phần tăng: hai con số dùng baseline và điều kiện hiển thị khác nhau.

CPU là tổng chênh process do CDP cung cấp, không phải riêng extension. RSS cộng các process có thể đếm trùng bộ nhớ chia sẻ, chỉ là snapshot, không phải peak hay RAM vật lý riêng Safora. Playwright có thể giữ service worker hoạt động; idle 2 giây không mô phỏng ngủ nền nhiều giờ. Chưa đo mọi website, nhiều tab dài hạn, Edge/Brave, streaming/DRM, cold-start hoặc bản Store đã ký.

Bằng chứng: `test-results/optimization-performance-report.json` có `completed:true`, sáu mẫu cho từng cửa sổ, toàn cây build giữ hash trước/sau, mọi native ruleset cũ và mọi dòng Web cũ được giữ, không lỗi và cleanup đạt. Giữ nguyên dữ liệu thô; không chạy lại để chọn kết quả thấp hơn.

### Giới hạn và chạy lại bản 1.12

Chưa thể xác nhận quảng cáo trong mọi feed mạng xã hội, luồng video phía server, miền quảng cáo mới hoặc biến thể theo tài khoản/vùng. Khảo sát HTML và fixture không thay thế kiểm thử đăng nhập/thanh toán thực. Các slot SDA/CAND ban đầu ẩn trong nguồn được kích hoạt có chủ đích trong fixture để kiểm CSS; không gọi chúng là quảng cáo thực đã quan sát bị lọt. Không thay đổi hỗ trợ frame blob/data trong lượt này.

```sh
npm run build
npm test
npm run test:web-expansion -- --baseline /duong-dan/dist-1.11.0
npm run test:all-web
npm run test:statistics
npm run test:optimization-performance -- --baseline /duong-dan/dist-1.11.0 --trials 3
```

Để tái hiện chẩn đoán lịch sử, giữ cả dist 1.10 và 1.11 rồi dùng `scripts/web-performance-test.mjs` và `scripts/cpu-attribution-test.mjs` với `--baseline`/`--upgraded`; runner chẩn đoán hỗ trợ `--modes original,equal-geometry` và `--modes matched-output`. Các bản trong `/private/tmp` chỉ là bản lưu cục bộ của lượt này. Đóng các bài thử khác trước khi đo hiệu năng. Nạp bản mới từ `Safora/dist` bằng Tải lại tiện ích, rồi tải lại website; không cần xóa cài đặt.

## Safora 1.11.0 — bổ sung quy tắc dùng chung, ngày 25-10-2026

Đối chiếu nguồn ban đầu với gói 1.10: 96/96 tệp khớp, không có Git tại thư mục Safora. Lưu baseline vào `/private/tmp/safora-before-broad-1.10.0/` trước khi thay đổi. Rà soát nguồn bộ lọc, nhóm bật mặc định, cơ chế ngoại lệ, quyền HTTP/HTTPS/iframe, cập nhật, chỉ mục thống kê và các lớp content/YouTube hiện có. Bổ sung **Safora Web**, ID 90002, vào nhóm **Quảng cáo**, với **2 quy tắc mạng + 4 CSS chuẩn**. Không đổi kiến trúc lọc trên trang.

### Khảo sát và quyết định triển khai

Khảo sát lần này đọc HTML công khai và nguồn bộ lọc; không đăng nhập tài khoản hoặc thực hiện thanh toán. Một trang trả HTML thành công chưa chứng minh quảng cáo đã hiển thị trong browser. Bằng chứng URL, mã phản hồi, số byte và SHA nằm trong `test-results/web-research-1.11/`.

| Nhóm | Kết quả khảo sát | Xử lý |
|---|---|---|
| Báo chí | Giữ các cải tiến Việt Nam 1.10; Ars Technica, NDTV bị 403, XDA lỗi kết nối HTTP/2. | Không tạo quy tắc đoán theo tên class; bổ sung component quảng cáo AMP theo chuẩn chính thức. Chưa xác nhận triển khai AMP trên các trang báo bị từ chối truy cập. |
| Diễn đàn | Lowyat có slot GPT `/1101362/LYNBillboard`, DIV `LYNBillboard` dành sẵn 250px, chỉ chứa lệnh hiển thị quảng cáo. VN-Z có AdSense/GPT đã được Base/ABPVN xử lý; Discourse Meta không thấy vị trí quảng cáo trong HTML. Voz/Dcard bị 403. | Thêm CSS đúng miền Lowyat để thu gọn khung trống; giữ breadcrumb, nội dung diễn đàn và luồng tin biên tập `lmg-rail-wrap`. |
| Thương mại điện tử | Đọc được HTML Shopee/Lazada/Tiki; chưa xác nhận container quảng cáo trả phí mới từ các trang lấy mẫu. Amazon 503, eBay 403. Base đã có quy tắc cho một số sản phẩm tài trợ. | Không chặn banner khuyến mãi, thẻ sản phẩm hay vùng thanh toán chỉ theo hình thức. |
| Mạng xã hội | TikTok Explore trả phần khởi tạo; Facebook 400, Reddit từ chối kết nối. Base đã có một số quy tắc cho nội dung tài trợ Reddit/TikTok. | Không thêm quy tắc feed hoặc ẩn chữ “Sponsored” trên toàn trang khi chưa xác minh cấu trúc. |
| Video | Dailymotion có cơ chế quảng cáo đã có trong Base; Twitch/Soop trả phần khởi tạo. Tubi/Pluto trả trang giới hạn vùng; Youku trả trang tải ứng dụng. | Giữ lớp video/YouTube; không chặn CDN media nói chung. Chưa có bằng chứng phiên phát live/DRM mới. |

Hai host `adsbynimbus.com`, `tiktokpangle.us` được thích nghi từ [AdGuardFilters tại commit a9ae3953807df5219255c1d4fe5d4071b13b07dc](https://github.com/AdguardTeam/AdguardFilters/blob/a9ae3953807df5219255c1d4fe5d4071b13b07dc/MobileFilter/sections/adservers.txt), ngày 22-10-2026, dòng 460/280. Nguồn 23.979 byte, SHA-256 `2ceeee3b873abfb32865f0c9e3e9e203e789065abdc46cf0f66e009986310d56`. [Nimbus mô tả endpoint yêu cầu quảng cáo](https://adsbynimbus-public.s3.amazonaws.com/android/docs/2.35.2/sdk/com.adsbynimbus.request/-nimbus-request/index.html). **Chưa quan sát hai host phân phối quảng cáo trong phiên desktop thực của các publisher lấy mẫu.** Bài browser dưới đây chứng minh khi website gửi request khớp, Chrome chặn đúng phạm vi.

Quy tắc chỉ nhắm bên thứ ba và sáu loại tài nguyên: script, image, XHR, subframe, media, ping. Không thêm chặn main document, font, stylesheet hoặc yêu cầu cùng website. Đã rà mười danh sách nền cùng mười section MobileFilter tại commit ghim, không thấy ngoại lệ riêng cho hai host. Ngoại lệ Android trên `pangle.io` thuộc hostname khác; không mở rộng sang toàn bộ thương hiệu. Giữ attribution/GPL trong nguồn và metadata phân phối.

[AMP xác định `amp-embed` là bí danh của component quảng cáo](https://amp.dev/documentation/components/amp-ad); [`amp-sticky-ad` dành riêng cho quảng cáo](https://amp.dev/documentation/components/amp-sticky-ad/). Ba CSS mới là `amp-sticky-ad`, `amp-embed[type="adsense"]`, `amp-embed[type="doubleclick"]`. Base đã ẩn `amp-ad` và chặn một số script AMP quảng cáo: phần bổ sung xử lý wrapper/alias, không được tính thành ba mạng quảng cáo mới. Fixture kích hoạt cấu trúc slot bằng CSS thử nghiệm; không chạy toàn bộ AMP runtime.

[HTML Lowyat](https://forum.lowyat.net/) đã đọc: 187.931 byte, SHA-256 `13843758ff5077506cfa463a093f7ef993e9c708382ece523c5d3961c92dab6a`. Base đã chặn GPT; `forum.lowyat.net###LYNBillboard` thu gọn khoảng trống dành sẵn. Cùng ID ở tên miền ngoài không bị quy tắc này ẩn.

Đã cân nhắc nhưng không bật cả Mobile Ads 11: nó có 1.534 DNR cùng hàng nghìn CSS và quy tắc thực thi, nhiều mục chỉ dành cho ứng dụng. Chỉ đưa vào phạm vi đã review. Không thêm host quảng cáo HKTV có bằng chứng riêng cho app Android. Phiên bản `@adguard/dnr-rulesets` mới nhất khi kiểm tra vẫn là bản đang dùng `5.0.20261013160024`; không có gói mới hơn để cập nhật trong lượt này.

### Tính toàn vẹn và ngân sách

- TypeScript strict, Oxlint, Rolldown, validator MV3 và **128/128 bài logic đạt**. Lint toàn bộ nguồn/scripts/tests chạy lại sau khi hoàn thiện runner.
- Mười danh sách nền và Safora Việt Nam giữ nguyên từng byte; tổng **12 danh sách**, **205.308 DNR**, **198.105 DNR bật mặc định**, **180 regex**, **127.610 dòng cosmetic/script nguồn**. Nguồn Web mới không có regex, redirect, scriptlet hay procedural CSS.
- Nguồn Web **1.324 byte**; ruleset đóng gói **2.274 byte**. Policy cho phép đúng hai host và ba selector generic đã duyệt; từ chối thay đổi ngoài phạm vi, conversion loss, nguồn trùng, vượt 64 KiB/128 quy tắc. Kiểm lại host/type/third-party sau biên dịch, checksum và source map.
- Build **57.157.000 → 57.160.375 byte**, tăng **3.375 byte (~3,30 KiB)**. Tổng 40 tệp JS **3.318.140 → 3.318.202 byte**, tăng 62 byte do đăng ký/phân nhóm bộ lọc; chunk dùng chung và đường dẫn import đổi hash. **37/40 JS giữ nguyên byte**, gồm `content.js` và `youtube-main.js`.
- Không thêm observer, vòng quét, timer, tác vụ nền, quyền hoặc dependency. Quy tắc mạng chạy qua DNR của Chrome; CSS dùng engine hiện có. Bộ Web được cập nhật cùng bản tiện ích, không tạo subscription mạng mới. Không lấy kích thước tệp làm RAM.

Bằng chứng: `test-results/build-1.11.txt`, `unit-1.11.txt`, `lint-1.11-final.txt`, `web-footprint-1.11.json`, và provenance trong báo cáo chức năng/hiệu năng.

### Kiểm thử Chrome 147.0.7727.15

`test:web-coverage` đạt với `completed:true`, 5 nhóm tổng hợp; `test:all-web` đạt **7/7 nhóm hồi quy**. Hai bản chạy profile mới, mặc định Ads/Privacy/Việt Nam bật, Phiền nhiễu tắt, user rules trống và logging tắt. Danh sách ruleset bật thực tế khớp manifest, không có cảnh báo engine lúc đầu/cuối. Hồ sơ/browser/server được dọn; không có lỗi cleanup.

| Kiểm tra trước/sau | Kết quả |
|---|---|
| Sáu bố cục × HTTP/HTTPS × hai bản | **24 lượt bố cục**; báo, diễn đàn, shop, social, video và Lowyat. 32 vị trí mới còn hiện ở baseline và được ẩn ở 1.11; thay node sau pushState vẫn đúng với 32 bản sao mới. |
| Nội dung hợp lệ | Mỗi bản có 168 đối chứng hiển thị qua hai giao thức: bài viết, breadcrumb, class/ID gần giống, ảnh, component media. API JSON/script/ảnh thường tiếp tục tải. |
| Tương tác | Giỏ hàng, form đặt hàng/đăng nhập/trả lời cục bộ hoạt động. Media native phát WAV 1,5 giây qua phần tử video, đồng hồ tiến trên 0,1 giây. Đây không phải đăng nhập, thanh toán thật, video codec, streaming hoặc DRM. |
| Request thật trong Chrome | **246 lượt thử** script/image/XHR: **102 lượt bị chặn trước server**, **144 lượt được phép tới đúng một lần**. Gồm trước/sau, HTTP/HTTPS, hai provider, hostname giả hậu tố, cùng eTLD và các công tắc. Không diễn giải thành 246 quảng cáo hay 246 quy tắc mới. |
| API DNR native | **36 kết quả `testMatchOutcome`**: hai host × hai giao thức × chín loại tài nguyên; sáu loại khớp, main_frame/font/stylesheet không khớp bộ Web. Đây là kiểm tra matcher; ba loại tài nguyên đã có request thực ở dòng trên. |
| Ngoại lệ/công tắc | Ads off/on, global off/on, parent allowlist và iframe khác nguồn sau reload đều gỡ/khôi phục chặn mạng và CSS. `generichide` miễn ba CSS generic nhưng giữ mạng; `#@#` cho một AMP target không làm lộ hai target khác. |
| Hồi quy cơ chế cũ | Base/Privacy/ABPVN, hai tầng iframe, bộ đếm khi log tắt, `$badfilter` qua nhiều thay đổi cấu hình, CSS/ExtendedCSS/scriptlet cá nhân và SPA đều đạt. |

Báo cáo: `test-results/previous-1.11/web-coverage-report.json`, `web-coverage-1.11.txt`, `test-results/previous-1.11/all-web-browser-report.json`, `all-web-1.11.txt`. Báo cáo all-web 1.10 đã chuyển vào `test-results/previous-1.10/`. Functional runner đối chiếu checksum các manifest/ruleset/content/YouTube/snapshot được ghi trong report; performance runner kiểm toàn bộ cây build.

Các tên miền trong bài thử trỏ tới server thuộc phiên kiểm thử, không chuyển tiếp ra Internet. HTTPS dùng chứng chỉ tự ký trong profile tạm. Bài thử chứng minh hành vi chặn và ngoại lệ trên cấu trúc đã định, không đo tỷ lệ quảng cáo thực trên toàn Internet.

### CPU và RAM so với 1.10.0

**Sáu profile mới, ba mẫu mỗi bản**, đảo thứ tự theo lượt; không chạy browser test hoặc build khác đồng thời. Giữ nguyên cài đặt mặc định/log tắt. Trang thử có cả ba component AMP; chờ marker Base và kiểm trạng thái mục tiêu trước khi đo, ổn định 15 giây. Workload: 1.000 dòng ban đầu, 120 frame × 20 dòng, chèn ba component mỗi 10 frame, thay route SPA, giữ tối đa 1.200 node feed. Nội dung thường vẫn hiện; mọi bản sao mục tiêu còn hiện ở baseline và được ẩn ở bản mới.

| Trung vị [min–max] | 1.10.0 | 1.11.0 |
|---|---:|---:|
| CPU tổng tiến trình Chrome, giây | 1,269178 [1,266511–1,497767] | 1,350544 [1,333996–1,366967] |
| Tổng RSS Chrome sau workload, MiB | 1.289,05 [1.288,74–1.297,09] | 1.262,03 [1.258,43–1.320,11] |
| Task renderer, giây | 0,555919 [0,551486–0,623679] | 0,540344 [0,537392–0,565214] |
| Tính lại style renderer, giây | 0,020801 [0,020079–0,022207] | 0,018816 [0,018736–0,019677] |
| JS heap trang, byte | 4.520.700 [4.448.000–4.520.940] | 4.522.192 [4.521.792–4.530.012] |
| P95 khoảng cách frame, ms | 17,6 [17,6–17,8] | 17,5 [17,5–17,6] |

CPU Chrome trung vị **tăng 0,081366 giây (+6,41%)**; RSS trung vị **giảm 27,02 MiB (−2,10%)**; task renderer giảm 2,80%; JS heap trang tăng **1.492 byte (+0,033%)**. Không có long task trên 50ms, process mới/thoát hoặc PID thiếu RSS giữa hai mốc ở cả sáu mẫu. Mẫu RSS cao nhất của bản mới vẫn được giữ trong báo cáo.

Phân rã snapshot cho thấy trung vị CPU GPU tăng khoảng 0,057 giây, trong khi renderer task đo ở trang giảm. Điều này chưa xác định nguyên nhân: ẩn slot thay đổi bố cục/diện tích nội dung nhìn thấy; phép đo còn có biến thiên của browser và máy. **Không kết luận bản mới nhanh hơn hoặc CPU không tăng**, và không quy toàn bộ chênh lệch cho mã extension. Ba CSS chuẩn không thêm vòng quét JS; số liệu trên vẫn là tradeoff đo được trong workload này.

RSS là tổng process thuộc Chrome thử nghiệm, **bao gồm trình duyệt và trang**, có thể đếm trùng vùng nhớ chia sẻ; không phải RAM riêng Safora hoặc peak liên tục. CPU là chênh lệch `SystemInfo.getProcessInfo`; JS heap chỉ thuộc trang. Không đo cold-start, idle nhiều giờ, quảng cáo mạng thực, nhiều tab hoặc toàn bộ website. Ba mẫu mỗi bản không đủ chứng minh khác biệt phổ quát hay đặt một mức CPU/RAM tuyệt đối.

Báo cáo `test-results/previous-1.11/web-performance-report.json` có `completed:true`, sáu mẫu, toàn bộ cây build giữ SHA-256 trước/sau, đủ ruleset mặc định, không lỗi và dọn profile thành công. Không loại mẫu và không lặp benchmark để chọn kết quả đẹp.

### Giới hạn còn lại và hướng cải tiến

- Quảng cáo cùng luồng video phía server, feed tài trợ đổi cấu trúc, host mới và biến thể theo tài khoản/vùng chưa được bảo đảm. Không tuyên bố mọi quảng cáo hoặc mọi website đã chặn được.
- Chưa kiểm lại public YouTube, phiên mua hàng/đăng nhập thực, Edge/Brave hoặc gói Store đã ký. Giữ nguyên script YouTube không thay thế kiểm thử phiên phát thực.
- Native engine có cơ chế kế thừa cấu hình cho một số frame không phải HTTP; riêng đường content/ExtendedCSS trong frame `blob:`/`data:` cần nghiên cứu effective origin. Không bật `match_origin_as_fallback` chỉ bằng sửa manifest khi chưa có adapter và kiểm thử đầy đủ.
- Hướng tiếp theo ưu tiên thu thập ca lọt có URL và cấu trúc cụ thể, lưu fixture hồi quy cùng đối chứng nội dung hợp lệ; cập nhật snapshot nền có ghim phiên bản khi có bản mới; sau đó đánh giá hỗ trợ frame đặc biệt. Không dùng quét DOM liên tục hoặc heuristic ẩn mọi banner/từ khóa quảng cáo.

### Chạy lại

```sh
npm test
npm run test:all-web
npm run test:web-coverage -- --baseline /duong-dan/dist-1.10.0
npm run test:web-performance -- --baseline /duong-dan/dist-1.10.0 --trials 3
```

Giữ `dist` 1.10 trước khi build hoặc giải nén gói 1.10 làm baseline. Chạy benchmark riêng khi các bài Chrome/build khác đã dừng. Không dùng runner Việt Nam cũ để suy ra cải thiện 1.10 → 1.11: bộ Việt Nam giữ nguyên byte trong lượt này.

## Safora 1.10.0 — mở rộng sáu website, ngày 25-10-2026

Đã kiểm tra trạng thái ban đầu: thư mục Safora không có Git; **96/96 tệp** trong `release/Safora-1.9.0-source.zip` khớp mã nguồn lúc bắt đầu. Lưu bản 1.9 vào `/private/tmp/safora-before-expansion-1.9.0/` trước khi sửa. Bản mới thêm **8 CSS chuẩn cho 6 website**: Tinh Tế, Kênh14, Báo Tin Tức, VietnamPlus, CafeBiz và Báo Mới. Bộ bổ sung hiện có **16 quy tắc: 2 mạng + 14 CSS, 10 tên miền**; [chứng cứ từng quy tắc](VIETNAM-FILTER-SOURCES.md) phân biệt khung quảng cáo, wrapper rỗng và slot ban đầu đang ẩn.

### Tính toàn vẹn và dung lượng

- TypeScript strict, Oxlint, Rolldown và validator MV3 đạt. **121/121 bài logic đạt**, gồm chuyển đổi DNR, phạm vi tên miền, checksum, source map và chính sách bộ bổ sung.
- **40/40 tệp JavaScript giữ nguyên byte**, tổng 3.318.140 byte; mười ruleset nền, block-index, CSS giao diện, scriptlet và quyền giữ nguyên. Manifest chỉ đổi phiên bản thành 1.10.0. Không thêm observer, polling, timer hay mã JavaScript chạy trên trang.
- Bản dựng bỏ metadata Chrome: **57.155.965 → 57.157.000 byte**, tăng **1.035 byte (~1,01 KiB)**. Ruleset bổ sung 2.350 → 3.246 byte. Đây là kích thước đĩa, không phải số RAM.
- Mạng vẫn **205.306** quy tắc, trong đó **198.103** bật mặc định; cosmetic/script nguồn **127.606**, tổng 11 danh sách. Tám quy tắc mới chỉ thay CSS, không được tính là thêm request mạng bị chặn.

Bằng chứng: `test-results/coverage-1.10-footprint.json`, `test-results/unit-1.10.txt` và provenance/checksum trong các báo cáo Chrome dưới đây.

### Kiểm thử chức năng trên Chrome 147.0.7727.15

**16/16 nhóm đạt** trên hồ sơ tạm: 9 nhóm đối chiếu 1.9/1.10 và 7 nhóm toàn web. Hai lượt trước/sau dùng đúng DOM/request, nhóm mặc định, user rules rỗng và logging tắt. Engine không có cảnh báo; hồ sơ và trình duyệt kiểm thử được dọn sau mỗi lượt.

| Kiểm tra | Kết quả và giới hạn |
|---|---|
| Mười tên miền, nội dung ban đầu và node thêm sau điều hướng SPA | 14 vị trí fixture được ẩn ở bản mới, gồm 8 vị trí trên 6 tên miền mới còn hiện ở 1.9; cả bản sao thêm động được ẩn. Sáu vị trí cũ tiếp tục hoạt động. |
| Nội dung hợp lệ | Bài viết, class gần giống, footer, ảnh, API JSON, nút bấm và UI video đối chứng hoạt động; không gọi đây là kiểm thử streaming hoặc DRM. |
| Phạm vi tên miền | Cùng markup ở miền ngoài giữ hành vi bằng baseline, kể cả phần đã bị Base generic ẩn trước đó. |
| Công tắc Việt Nam | Tắt/bật cả ABPVN và bộ Safora; kiểm đủ mười fixture khi bật lại. Riêng Tinh Tế, tắt ABPVN gỡ ngoại lệ `generichide`, nên Base tiếp tục ẩn LI bằng quy tắc generic; đây là hành vi được assertion xác nhận. |
| Ngoại lệ và bảo vệ toàn cục | Parent allowlist áp dụng cho iframe khác nguồn; site toggle trên miền phim và global switch gỡ/khôi phục cả mạng lẫn CSS. |
| Hai helper mạng có sẵn | 64 lượt thử: 10 lượt cần chặn không tới server, 54 lượt cần cho phép tải đúng một lần. Gồm loại image, đường dẫn gần giống, host/initiator khác và các trạng thái công tắc; không phải 64 quảng cáo hoặc 64 quy tắc mới. |
| Toàn web | Báo, cửa hàng, diễn đàn SPA, video ngoài YouTube, hai tầng iframe khác nguồn; Ads/Privacy/ABPVN, CSS/ExtendedCSS/scriptlet cá nhân, `$badfilter`, bộ đếm khi log tắt, ngoại lệ và global switch đều đạt. |

Báo cáo: `test-results/coverage-1.10-functional.json` (`completed:true`, 9 nhóm), `test-results/previous-1.10/all-web-browser-report.json` (`completed:true`, 7 nhóm, phiên bản 1.10.0). Báo cáo toàn web 1.9 trước đó được giữ tại `test-results/previous-1.9/all-web-browser-report.json`.

Các fixture lấy cấu trúc từ HTML công khai được khảo sát ngày 25-10. Tên miền thực trong bài thử chỉ tới proxy HTTP cục bộ không chuyển tiếp ra Internet; script và nội dung thử vô hại. Chưa kiểm tỷ lệ chặn quảng cáo trên toàn Internet, public YouTube, Edge/Brave, gói Store đã ký hoặc mọi biến thể đăng nhập/vùng. Hash YouTube giữ nguyên không thay thế một lần chạy public YouTube mới.

Lượt đầu không mở được server cục bộ do giới hạn quyền chạy, lưu trong `coverage-1.10-local-server-start-failed.txt`. Lượt Chrome đầu tiếp theo dừng ở marker generic của Tinh Tế do ABPVN chủ động miễn generic hiding; báo cáo `coverage-1.10-readiness-failed.json/.txt` được giữ nguyên. Sửa harness dùng `.pro-container` có phạm vi tên miền làm marker và kiểm tương tác khi tắt ABPVN; không đổi engine hay nới assertion để bỏ qua quy tắc. Lượt chức năng cuối được chạy lại đầy đủ và đạt.

### CPU và RAM so với 1.9.0

**Ba profile mới mỗi bản, sáu mẫu**, đảo thứ tự theo lượt, không chạy Chrome test khác hoặc build song song. Dùng fixture Kênh14 (hai selector mới): 1.000 dòng ban đầu, cập nhật 20 dòng mỗi frame trong 120 frame, chèn wrapper mỗi 10 frame và giữ tối đa 1.200 node vùng feed. Đợi engine sẵn sàng và nghỉ 15 giây trước khi đo. Node bình thường còn hiện, vị trí mục tiêu vẫn được ẩn sau churn.

| Trung vị [min–max] | 1.9.0 | 1.10.0 |
|---|---:|---:|
| CPU tổng tiến trình Chrome, giây | 1,604939 [1,557446–1,650868] | 1,661445 [1,576094–1,716959] |
| Tổng RSS Chrome sau workload, MiB | 1.280,37 [1.275,98–1.282,39] | 1.275,25 [1.086,82–1.280,41] |
| Task renderer, giây | 0,792867 [0,788177–0,807337] | 0,795721 [0,713143–0,806694] |
| JS heap trang, byte | 3.994.856 [3.962.168–4.408.364] | 3.941.816 [3.931.148–4.403.992] |
| P95 khoảng cách frame, ms | 17,6 [17,6–17,7] | 17,6 [17,5–17,7] |

CPU Chrome trung vị **tăng 0,056506 giây (+3,52%)**; tổng RSS trung vị **giảm 5,12 MiB (−0,40%)**; JS heap trang trung vị giảm 53.040 byte. Không có long task trên 50 ms ở cả sáu mẫu và không có process thoát giữa hai mốc đo. Một mẫu RSS bản mới thấp hơn rõ rệt được giữ trong min–max, không loại bỏ để làm đẹp kết quả.

Kết quả cho thấy chênh lệch trung vị nhỏ trong workload này, không chứng minh bản mới nhanh hơn hoặc giảm RAM nói chung. RSS là tổng các process thuộc Chrome kiểm thử, **bao gồm trình duyệt và trang**, có thể đếm trùng vùng chia sẻ; không phải RAM riêng Safora hoặc peak liên tục. CPU lấy chênh `SystemInfo.getProcessInfo`, JS heap chỉ thuộc renderer. Chưa đo cold-start, idle dài, mọi tên miền mới hoặc phiên dùng nhiều giờ; không cam kết 0 CPU/0 RAM.

Báo cáo: `test-results/coverage-1.10-performance.json`, `completed:true`, sáu mẫu, checksum build giữ nguyên, cleanup thành công.

### Chạy lại và sử dụng

```sh
npm test
npm run test:all-web
npm run test:vietnam -- --baseline /duong-dan/dist-1.9.0 --performance-trials 0
npm run test:vietnam -- --baseline /duong-dan/dist-1.9.0 --performance-only --performance-trials 3 --performance-domain kenh14.vn
```

Dùng bản 1.9 đã lưu hoặc giải nén `release/Safora-1.9.0-unpacked.zip` làm baseline; đường dẫn `/private/tmp` nêu trên chỉ có trên máy khảo sát này. Runner kiểm mọi CSS bổ sung có đúng một fixture, nhận biết rule theo source của từng bản và giữ nguyên mười ruleset nền; marker Tinh Tế xử lý ngoại lệ generic đúng theo cấu hình nhóm.

Bản có thể nạp ở `Safora/dist`, gói giải nén ở `release/Safora-1.10.0-unpacked.zip` kèm mã nguồn tương ứng và giấy phép. Người đang nạp `Safora/dist` bấm Tải lại tiện ích rồi tải lại website. Đợt này không tạo hoặc nộp gói Chrome Web Store 1.10; các ZIP 1.9 hiện có vẫn là bản lịch sử riêng.

## Safora 1.9.0 — bộ bổ sung Việt Nam theo phạm vi website

Build TypeScript strict/Oxlint/Rolldown/MV3 validator đạt, **121/121 bài logic đạt**. Đã chạy **21 nhóm chức năng Safora trên Chrome**: Việt Nam trước/sau 9, toàn web 7, manifest Store 5; thêm **2 nhóm đối chứng** trên binary AdGuard 5.5.3.3 chính thức đã xác minh SHA và 258 tệp. Các lượt cuối đạt, không có lỗi trang extension và hồ sơ tạm được dọn. Bản Store được nạp thử bằng manifest phát hành, chưa phải bản Google ký.

Thêm 2 DNR block + 6 CSS thường cho bốn hostname, cùng nhóm Việt Nam đang có. Tổng đóng gói 205.306 quy tắc mạng, 127.598 dòng cosmetic/script, 11 danh sách; 198.103 network rules bật mặc định. Hash của mười ruleset cũ, `content.js` và `youtube-main.js` giữ nguyên. Không thêm observer, polling, timer, quyền hoặc module thực thi trên trang.

Sáu vị trí fixture còn hiện trong Safora 1.8 được ẩn trong bản mới, gồm cả node thêm sau khi tải. 64 lượt thử mạng trước/sau và các trạng thái bật/tắt: tám lượt cần chặn không tới server, 56 lượt hợp lệ tới đúng một lần. AdGuard đối chứng đã bật đúng Base/Tracking/URL Tracking/ABPVN qua API sản phẩm; sáu vị trí và hai helper script còn chưa được xử lý trong các mẫu này. Không suy ra tỷ lệ toàn web, phiên bản AdGuard mới nhất hay khả năng phát mọi video. Wrapper rỗng và helper chưa tự chạy quảng cáo được mô tả riêng, không tính thành quảng cáo thực đã quan sát.

Báo cáo thực chạy: `test-results/vietnam-functional-report.json`, `test-results/vietnam-adguard-report.json`, `test-results/all-web-browser-report.json`, `release/webstore-browser-report.json`. Các lỗi chuẩn bị harness được giữ riêng; không dùng lượt lỗi làm số đo sau cùng. [VIETNAM-1.9.md](VIETNAM-1.9.md) ghi chi tiết triển khai, phép đo tài nguyên và phạm vi kết luận; [VIETNAM-FILTER-SOURCES.md](VIETNAM-FILTER-SOURCES.md) ghi chứng cứ từng rule. Không chạy lại public YouTube, Edge/Brave trong đợt này; các kết quả cũ bên dưới giữ đúng phiên bản lịch sử.

## Safora 1.8.0 — giữ bộ lọc, giảm công việc thừa

Build TypeScript strict/Oxlint/Rolldown/MV3 validator đạt. **115/115 bài logic** và **47/47 nhóm Chrome** đạt: all-web 7, phản hồi YouTube 13, YouTube startup 11, thống kê/restart 11, bản Store 5. Những bài YouTube là fixture cục bộ; không phải video công khai hay cam kết tỷ lệ chặn toàn cầu. Bản Store được nạp bằng manifest Store trong profile kiểm thử, không phải gói Google đã ký.

Các thay đổi được kiểm: chỉ nạp binary counting index ở debug mode, lookup allowlist theo suffix Set, batch session khi navigation/đóng tab, giữ cache badge khi hoàn tất tải, ExtendedCSS EventTracker tái sử dụng và bỏ catalog dịch không dùng. Adapter kiểm đúng dependency/version/SHA. `test-results/performance-1.8-integrity.json` xác nhận 171 file bộ lọc/redirect/license và toàn bộ YouTube MAIN bundle giữ nguyên; 205.304 network rules, 127.592 dòng cosmetic/script nguồn, 10 danh sách.

Bằng chứng hash và 31 nhóm content nằm trong `test-results/content-performance-functional-provenance.json`; thêm `statistics-browser-report.json` và `release/webstore-browser-report.json` cho 16 nhóm còn lại. Không dùng các báo cáo bản cũ để thay kiểm thử mới. Các raw report cùng tên được runner cập nhật cho lần chạy mới; các mục lịch sử bên dưới giữ nguyên phạm vi/phiên bản của chúng.

Số đo module riêng, hai phương pháp benchmark trước/sau và giới hạn diễn giải nằm trong [PERFORMANCE-1.8.md](PERFORMANCE-1.8.md). Không suy mức giảm lời gọi listener hoặc kích thước ZIP thành giảm tương ứng CPU/RAM toàn trình duyệt. Bản 1.8 chưa chạy Edge/Brave hoặc public YouTube mới.

## Safora 1.7.0 — nâng cấp sau đối chiếu AdGuard

Build TypeScript strict/Oxlint/Rolldown/MV3 validator đạt, giữ 205.304 network rules và 127.592 dòng cosmetic/script từ mười danh sách. Không nâng snapshot hoặc thay matcher/YouTube guard để cải thiện điểm benchmark. Toàn bộ **106/106 bài logic đạt** (91 cũ + sáu persistence, năm backup, hai native badge và hai compact popup state).

Năm điểm quan trọng đã sửa: retry storage có giới hạn, delta group chống ghi đè cửa sổ cũ, sao lưu/khôi phục cấu hình có kiểm tra và preview, giảm refresh/payload UI, native action badge cho store cùng ẩn tab chart không khả dụng. Chi tiết vị trí/nguyên nhân/nghiệm thu ở [BENCHMARK-ADGUARD.md](BENCHMARK-ADGUARD.md).

Chrome runtime đạt **26/26 nhóm**: sao lưu/race/invalidation 7/7, store native/compact state 5/5, debug statistics/restart 11/11 và legacy RPC message 3/3. Mọi runner báo `failure:null` và profile đã được xóa. Chỉ Chrome với profile kiểm thử riêng; không coi việc nạp manifest store unpacked là kiểm thử gói signed hay xét duyệt Google. Badge native được thử riêng trong Chrome: ba request bị block hiển thị 3, override OFF hiển thị OFF, bỏ trường text khôi phục 3; không dùng placeholder để tạo history. Artifact/report cuối ở `test-results/final-validation.json`.

Benchmark trực tiếp trên build 1.7.0 cuối dùng official AdGuard 5.5.3.3 ZIP kiểm SHA và mọi file sau giải nén; 27/27 workload sau cùng điều kiện chờ 15 giây, ba fresh profile cho mỗi biến thể, có control không extension. Các lượt thăm dò ban đầu sai host khác snapshot và lượt ngay sau ready được giữ riêng, không gộp vào bộ số cuối. Nguồn/log/provenance và kết luận có cả điểm Safora thua được giữ trong báo cáo. Mạng chung adskeeper.com: cả hai extension chặn trước server, còn control thực thi quảng cáo. Không suy thành chặn 100% website/video.

Không chạy lại public YouTube, Edge/Brave, package signed hoặc toàn bộ suite general/all-web cho lượt này. Những kiểm chứng logic YouTube vẫn chạy trong 106 unit; các phép thử browser cũ dưới đây giữ nguyên phiên bản/phạm vi. Không công bố hoặc upload thay người dùng trong tác vụ phân tích này.

## Sửa thông báo thống kê khi phần xử lý chưa cập nhật

Ảnh người dùng hiển thị “Lệnh không được hỗ trợ.”, khác với trạng thái chưa có số liệu. `scripts/statistics-reload-browser-test.mjs` đã chạy trước sửa, tái hiện đúng chuỗi này và assertion hướng dẫn tải lại thất bại. Sau sửa, build TypeScript/Oxlint/Rolldown/validator đạt; cùng runner đạt **3/3 trường hợp UI**: lệnh chưa hỗ trợ có hướng dẫn và nút gọi tải lại đúng một lần, lỗi đọc dữ liệu khác giữ nguyên lý do và không mời tải lại, lịch sử rỗng thành công hiển thị 0 cùng thông báo rỗng.

Probe dùng popup thật trong Chrome với override phản hồi RPC và API reload **chỉ ở trang UI kiểm thử**, profile tạm được xóa. Báo cáo `test-results/statistics-reload-report.json`. Không truy cập hồ sơ trình duyệt của người dùng: worker cũ hoặc nạp nhầm bản là khả năng cần kiểm tra bằng Tải lại/đường dẫn, không phải nguyên nhân đã quan sát trực tiếp trên máy người dùng. Không đổi engine/bộ lọc/định dạng số liệu; không tự tạo dữ liệu khi RPC lỗi. Các phép thử 91 logic và 11 nhóm thống kê bên dưới thuộc lượt hoàn thiện tính năng trước bản sửa thông báo này, không chạy lại toàn bộ cho sửa UI nhỏ.

## Safora 1.6.0 — thống kê theo ngày

Build tại `Adblock/Safora` đạt TypeScript strict, Oxlint, Rolldown và validator MV3. Snapshot vẫn gồm **205.304 DNR**, **180 regex**, **127.592 dòng cosmetic/script nguồn**, 10 danh sách; không đổi quy tắc lọc trong lượt thêm thống kê. `npm test`: **91/91 đạt**, gồm sáu bài mới cho phân nhóm, migration, ngày địa phương/qua năm, giới hạn 30 ngày, đổi đồng hồ, dữ liệu hỏng và giới hạn số nguyên an toàn.

`npm run test:statistics` đạt **11/11 nhóm kiểm tra** trên Chromium **147.0.7727.15**, profile tạm, server HTTP cục bộ. Cài extension bằng CDP đúng một lần; đóng/mở browser không gọi nạp lại extension. Các nhóm kiểm tra:

- Tổng cũ 41 giữ nguyên khi chưa có lịch sử ngày, biểu đồ mới không tạo số liệu cho thời gian chưa thu thập.
- Tab Bảo vệ không yêu cầu lịch sử; Thống kê mới hiển thị số 0/trạng thái rỗng và chỉ có điểm từ lúc bắt đầu ghi.
- Bốn script thực sự bị DNR chặn trước server, thuộc Base, Tracking Protection, ABPVN và quy tắc cá nhân: mỗi nhóm cộng một, tổng tích lũy 45, tab 4, biểu đồ 4. Nhật ký tắt và không có dòng log.
- Script được DNR exception cho phép, script thường và phần tử bị CSS ẩn không làm tăng số mạng. Script content không có quyền đọc lịch sử; dữ liệu lưu chỉ gồm ngày/số đếm.
- Đổi nhóm/7–30 ngày dùng bản dữ liệu đã lấy trong popup. Đóng/mở toàn bộ browser giữ nguyên bốn lượt chặn thật.
- Dữ liệu mẫu 30 ngày **chỉ được chèn vào profile kiểm thử riêng** để kiểm tra đồ thị và phép cộng: tổng 7 ngày 562, 30 ngày 2.305, Theo dõi 30 ngày 215. Đây không phải lịch sử sử dụng thật hoặc số được đưa vào bản giao cho người dùng.
- Tab có phím mũi tên/Home/End, mô tả biểu đồ đọc được bằng trình đọc màn hình; nhãn ngày thẳng hàng lưới. Bố cục đỏ sáng/tối rộng 390 px, cả trạng thái rỗng và có dữ liệu vừa chiều cao 600 px, không tràn ngang.
- Override chỉ trong UI kiểm thử giả lập `countMode:unavailable`: ẩn biểu đồ/số đo và hiện lý do; không lấy override làm bằng chứng bản Web Store đã được thử.

Báo cáo `test-results/statistics-browser-report.json` có các nhóm kiểm tra, số đo thật và dữ liệu mẫu tách riêng, cùng SHA-256 năm artifact trước/sau; ảnh `statistics-dark.png`, `statistics-light-30-days.png`, `statistics-empty.png` đã xem trực quan. Profile/browser/server kiểm thử được dọn. Tổng số request chặn khác với số quảng cáo duy nhất; không cộng CSS/scriptlet/YouTube prune vào mạng, không suy đoán loại CDN.

Lưu lịch sử cùng lần gộp tổng một giây, không thêm lần ghi cho mỗi request, polling hoặc observer trang. Chỉ giữ 30 ngày, SVG dựng khi mở Thống kê. Probe module Node 26.5.0 có 200.000 lần làm nóng rồi năm mẫu × 200.000 sự kiện: trung vị khoảng **1,58 µs/sự kiện**, khoảng **1,35–1,64 µs** giữa các mẫu, chỉ tính hàm phân nhóm/ghi bộ đếm trong RAM. JSON với 30 ngày × năm nhóm ở giá trị số nguyên tối đa là **5.028 byte**. Báo cáo `statistics-module-benchmark.json`; đây không phải phép đo CPU/RAM của toàn extension, trình duyệt hoặc website. Các benchmark toàn trình duyệt cũ giữ đúng phiên bản trong `PERFORMANCE.md`, không được gán cho 1.6.0.

Lịch sử bắt đầu từ bản này, giữ tổng cũ; không lưu URL/hostname, không cần bật nhật ký. Không chạy lại YouTube/all-web/general UI cho lượt thống kê; kết quả lịch sử dưới đây giữ nguyên phạm vi. Kiểm thử mới đã chạy request thật qua các bộ lọc đại diện và restart, còn bộ logic toàn dự án được chạy lại đầy đủ.

## Safora 1.5.2 — nhận diện đỏ và thư mục độc lập

Đã chuyển toàn bộ dự án từ `rea/browser-extension/` sang `Adblock/Safora/`, gồm nguồn, public, build scripts, dependency/lockfile, thư viện, bộ lọc, tài liệu, báo cáo và dist. Thư mục cũ không còn; checkout REA sạch sau khi gỡ bốn npm alias của extension. Build đọc giấy phép ngay trong Safora, không cần tệp từ REA. Chạy `npm run build` và `npm test` tại vị trí mới thành công: TypeScript/Oxlint/Rolldown/MV3 asset validation và **85/85 bài logic đạt**.

Manifest/title/brand dùng **Safora**, logo S trắng trên ô đỏ thay logo REA. SVG `icons/safora.svg` là nguồn chuẩn để sinh PNG 16/32/48/128. Theme sáng/tối, badge và picker dùng `#dc354b`; lỗi dùng màu hổ phách riêng. Không đổi engine hoặc quy tắc chặn trong lượt nhận diện này.

Probe Chrome 147.0.7727.15 tại vị trí mới đạt **8/8 nhóm kiểm tra**, `test-results/safora-ui-report.json` có `completed:true`: tên/ảnh logo tải thật, giải mã bốn icon PNG và kích thước, title/badge đỏ thật, popup trên fixture được bảo vệ, đổi sáng/tối bằng UI thật, Options 1280/390 px không tràn ngang, picker đỏ và Escape dọn overlay. Mười artifact có SHA-256 không đổi trong lượt chạy; browser/server/profile tạm đã dọn. Sáu ảnh `safora-popup-*` và `safora-options-*` đã được xem trực quan. Đây là phép thử nhận diện/giao diện, không phải kết quả lọc toàn web hay benchmark hiệu năng mới.

Đường dẫn Load unpacked hiện tại là **`Safora/dist`**. Bản đã nạp từ đường dẫn cũ cần tắt rồi nạp từ thư mục mới; trình duyệt có thể coi đường dẫn mới là một bản cài riêng. Báo cáo các bản trước giữ đường dẫn và hash lịch sử đúng với lúc đo, không được sửa ngược thành bằng chứng chạy tại thư mục mới.

## Bản 1.5.1 — giao diện khách hàng

Build TypeScript strict/Oxlint/Rolldown/validator MV3 hoàn tất, vẫn đủ 205.304 DNR và 127.592 dòng cosmetic/script nguồn. Thay đổi ở popup/options/CSS và kiểm thử giao diện. SHA background `b0e725f728d48aa5bfb9e1a33e34a16465eae9550e8cca8cc285366ab88b68e8`, content `389b5fa43b7158033fb0de64d913e269cbf6046f768bfc6868c246b741eeeefe`, YouTube MAIN `d7b62de61bff7d6f69a85263e3518cbdee7f6ab5a5520c842d8f97df062972b7` đều giữ nguyên từ 1.5.0. Snapshot SHA đổi theo thời điểm build; validator vẫn đối chiếu đủ từng bộ lọc/chỉ mục.

`scripts/browser-test.mjs` trên Chrome 147.0.7727.15 đạt **18/18 kịch bản**. Giữ 15 bài engine/UI trước đó và thêm ba nhóm giao diện khách hàng:

- Điều hướng cơ bản hiển thị, Nâng cao đóng mặc định; bốn công tắc bộ lọc và cập nhật dùng được; không còn bảng engine, ID nguồn, SHA hoặc số quy tắc nội bộ.
- Popup giữ trạng thái, tên miền, bật/tắt, lượt chặn đo được, chọn phần tử và mở cài đặt; bỏ lối tắt nhật ký/số cosmetic/hướng dẫn kỹ thuật. Liên kết thẳng đến Quy tắc cá nhân và Nhật ký tự mở Nâng cao. Race mở Nhật ký trước khi state đầu tiên trả về vẫn đạt qua điều hướng mới.
- Bố cục sáng/tối và cửa sổ hẹp 390 px không tràn ngang. Khi UI nhận trạng thái không có khả năng đếm, popup ẩn số liệu; cảnh báo bảo vệ/lỗi cập nhật vẫn có thông báo hiển thị và nguyên nhân chi tiết mở được. Các nhánh không khả dụng/lỗi dùng override phản hồi chỉ trong trang UI kiểm thử, không giả làm lỗi engine thực hoặc sửa cấu hình engine.

Báo cáo chung `browser-report.json` hiện thuộc lượt 1.5.1. Ảnh `popup-dark.png`, `popup-light.png`, `options-dark.png`, `options-light.png`, `options-narrow.png` đã được kiểm tra bố cục. Quick fixes HTTPS thật vẫn nhận 261 dòng/loại 200 trong lượt này. Không chạy lại YouTube/all-web/performance cho thay đổi chỉ ở UI; các kết quả 1.5.0 bên dưới giữ đúng phạm vi/phiên bản, không được gán thành phép đo hiệu năng 1.5.1.

Probe tập trung bổ sung trên dashboard đang hiển thị xác nhận khi UI nhận `countMode:unavailable`, thẻ số đếm được ẩn nhưng nút bảo vệ và các thẻ bộ lọc/ngoại lệ vẫn dùng được. `customer-ui-unavailable-report.json` có `completed:true`; đây là override chỉ ở lớp trình bày, không thay đổi engine. SHA-256 mười artifact trong `customer-ui-build-before.json` được đối chiếu lại sau các lượt kiểm tra và không đổi; tổng cộng 18 bài browser cùng một probe tập trung.

## Bản 1.5.0 — toàn web và metadata gọn

Ngày 23/10/2026, cùng môi trường macOS/Node/Chromium bên dưới. TypeScript strict, Oxlint, Rolldown và validator MV3/assets đạt. Giữ nguyên 205.304 DNR, 180 regex, 127.592 dòng cosmetic/script nguồn, mười danh sách; không bỏ bộ lọc để giảm bộ nhớ. Validator còn bắt buộc host HTTP/HTTPS, mọi frame/match_about_blank và provenance adapter khớp nguồn đã review.

**85/85 bài logic đạt**: 74 bài cũ, sáu bài vòng đời picker khi chỉ kiểm tra quyền lúc cần, năm bài adapter hash metadata. Đối chiếu toàn bộ 202.917 nhóm hash/212.239 nguồn của mười danh sách với converter 2.0.0, cả serialization trước/sau tra cứu; kiểm tra collision, duplicate, thứ tự, mutation/identity, finite precision, fallback và dữ liệu lỗi. Picker không gọi policy ở trang/iframe không sử dụng; pending start/save khi thay chính sách phải dọn listener/CSS và không chèn lại sau disable/cancel.

Artifact 1.5.0: background SHA-256 `b0e725f728d48aa5bfb9e1a33e34a16465eae9550e8cca8cc285366ab88b68e8`; content `389b5fa43b7158033fb0de64d913e269cbf6046f768bfc6868c246b741eeeefe`; YouTube MAIN `d7b62de61bff7d6f69a85263e3518cbdee7f6ab5a5520c842d8f97df062972b7`; snapshot `0eebea5f27e199971bc7294454359f051bfdbc71d69bb23e351aa5eb1160c7f3`. Build adapter lưu đúng converter/module gốc/adapter source trong `dist/build-adapters.json`; phiên bản hoặc SHA upstream thay đổi sẽ từ chối build.

Phép đo metadata Node riêng giảm retained heap + ArrayBuffer 28,45 → 5,65 MiB, đổi lại CPU tạo bảng lạnh 279 → 410 ms. Đây không phải RAM toàn extension; phương pháp, tradeoff và phép đo browser được phân biệt ở [PERFORMANCE.md](PERFORMANCE.md).

Đã chạy lại trên artifact 1.5.0 **15/15 kịch bản giao diện/lọc trang**, **11/11 vòng đời YouTube**, **13/13 phản hồi player/Shorts sớm**, exit 0. Picker khởi tạo lười thực sự mở/chọn/lưu/reload được trong Chrome qua đường đọc policy ngoài hàng đợi. CSS thường/ExtendedCSS/scriptlet vẫn chạy khi logging tắt, CSP chặt vẫn lọc được, content sender không đổi được cài đặt, badge/bộ đếm/allowlist/cold restart giữ đúng. Các bài YouTube dùng fixture cục bộ, kiểm tra giữ dữ liệu streaming/playability/metadata, ngoại lệ và phản hồi đầu tiên sau full restart; không phải đo tỷ lệ quảng cáo YouTube công khai. Quick fixes HTTPS thật trong lượt 1.5 vẫn nhận 261 dòng/loại 200, SHA `57ee60e7d9a1672e42cb3d9d7720c8aef3cc6bb8e165a46abed721253e02209c`.

Các tên báo cáo chung `browser-report.json`, `youtube-browser-report.json`, `youtube-response-browser-report.json` hiện chứa lượt chạy lại 1.5.0. Mô tả chi tiết từng assertion ở các mục lịch sử bên dưới vẫn áp dụng cho phạm vi kiểm tra đã chạy lại; các số đo và probe riêng ghi rõ 1.4/1.3 không được coi là số đo 1.5.

### Kiểm tra toàn web trên Chrome 1.5.0

`npm run test:all-web` đạt **7/7 nhóm kiểm tra**, report `test-results/all-web-browser-report.json` có `completed:true`, cùng SHA background/content/YouTube/snapshot ở trên và kiểm tra artifact không đổi đến cuối lượt. Năm bố cục website cục bộ: báo tiếng Việt, cửa hàng, diễn đàn SPA, trang video ngoài YouTube và cổng thông tin; tổng cộng bảy frame với iframe khác nguồn lồng hai tầng.

- Không có quy tắc mạng cá nhân: actual static DNR Ads/Privacy/ABPVN chặn 21 probe ban đầu trước HTTP server; bộ đếm tổng đúng 21 và không ghi log. CSS Base `##.ad-banner-300` thực đã đóng gói ẩn phần tử trên cả bảy frame. Script, ảnh, JSON thường và nút giỏ hàng vẫn hoạt động.
- Thêm `||resourcelow.com^$badfilter`: cả hai static ID `43070890` và `1807042587` đều nằm trong disabled IDs thật của Chrome. Request đến server; Privacy/Việt Nam tiếp tục chặn. Đổi giao diện, allowlist không liên quan, tắt/bật nhóm Privacy vẫn giữ đúng ngoại lệ; xóa `$badfilter` khôi phục cả hai ID và chặn mạng. Đây là regression production-boundary của adapter metadata, không chỉ unit test.
- Native CSS/ExtendedCSS/scriptlet cá nhân chạy trên mọi frame. Thêm DOM và thay route SPA vẫn lọc quảng cáo, giữ bình luận thường và dữ liệu ứng dụng có trường `adSlots` ngoài YouTube.
- Allowlist website cha miễn mạng, CSS và scriptlet cho cả hai tầng frame khác nguồn, bật lại khôi phục chặn. Công tắc toàn cục tắt/bật hoạt động trên website ngoài YouTube.

Suite hoàn tất khoảng 236,7 giây và dọn browser/server/profile. Các lần cấu hình lại native với nhiều tab mở mất khoảng 13–29 giây trong lượt chức năng này; đổi theme khoảng 5 ms, global disable khoảng 27 ms. Đây không phải benchmark cấu hình có đối chứng hay thời gian tải mỗi trang. Không tuyên bố thao tác đổi bộ lọc lớn luôn tức thì.

Các host quảng cáo/tracker trong bài được ánh xạ vào HTTP server thuộc test; không tải nội dung hay dùng tài khoản thật. Bố cục video chỉ xác minh cơ chế lọc/nội dung thường, không phát video thực hay chứng minh chặn quảng cáo chèn cùng luồng. Kết quả fixture không chứng minh chặn mọi quảng cáo trên mọi website, HTTPS công khai, Edge/Brave hoặc mọi phần cứng. Những URL HTTP/HTTPS và all-frames trong manifest là phạm vi quyền/khả năng, không phải tỷ lệ thành công toàn Internet.

### Đo browser sau thay đổi cuối

`test-results/performance-1.5-comparison.json`: **36 workload**, ba biến thể không extension/1.4/1.5, `completed:true`, hash trùng artifact 1.5.0 đã kiểm tra chức năng; các assertion mạng/CSS/player đều đạt. RSS trung vị thấp hơn 1.4 khoảng 0,5–0,8%; CPU DOM churn thấp hơn trong lượt đo, trang thường/quảng cáo gần ngang và API player tăng 5,6%. Không có long task trên 50 ms bắt đầu trong workload ở 36 lượt. Browser/profile/server đã dọn. Phương pháp, bảng số, phạm vi CPU/RSS, range, chi phí startup và giới hạn automation nằm trong [PERFORMANCE.md](PERFORMANCE.md); không lấy mức giảm metadata riêng để tuyên bố RAM toàn extension giảm 80% hoặc mọi trang nhẹ hơn không cài.

## Kết quả lịch sử của bản 1.4.0

Bản 1.4.0, ngày 23/10/2026, macOS x86_64, Node 26.5.0, Chrome for Testing/Chromium **147.0.7727.15**. Phạm vi là package `browser-extension`; không chạy regression/build native/MCP của REA vì các module đó không bị sửa. Những phép thử bản cũ được ghi rõ phiên bản bên dưới.

## Build và tài nguyên

`npm run extension:build` đạt TypeScript strict/noEmit, Oxlint trên `src/scripts/tests`, Rolldown và kiểm tra manifest MV3/CSP/tài nguyên. Snapshot gồm **205.304 quy tắc mạng**, **180 regex**, **127.592 dòng cosmetic/script nguồn**, thuộc **10 danh sách AdGuard/ABPVN**; mặc định bật 198.101 quy tắc mạng. Các số nguồn không phải số quảng cáo duy nhất hoặc số quy tắc khớp trên mỗi trang.

Validator kiểm tra SHA-256 từng artifact, MD5 metadata engine, kích thước metadata chunk, source-map roundtrip qua converter 2, ID/action/rule counts, redirect assets, giấy phép và CSP. Chỉ mục nhị phân được đối chiếu toàn bộ **193.392 block IDs** với DNR thực đã serialize; mọi action không phải block phải tra cứu false. Metadata giảm từ 12.180.717 byte xuống 6.591 byte + binary 773.568 byte, không thay nguồn DNR/cosmetic. Chromium nạp được worker/assets/rulesets và xác nhận quy tắc AdGuard Base thực sự khớp. `git diff --check` đạt. Cache `_metadata` do Chromium sinh khi nạp không phải source phát hành.

`npm audit --omit=dev` đạt 0 advisory ở lần rà soát cây dependency tích hợp. Toàn cây build còn 4 high cùng nguyên nhân `braces` chưa có bản vá; chi tiết và phạm vi nằm trong [DEPENDENCY-AUDIT.md](DEPENDENCY-AUDIT.md). Không tuyên bố toàn cây dependency sạch mọi advisory.

## Kiểm thử logic

`npm run extension:test`: **74/74 đạt** trên bản cuối. Bao gồm ranh giới tên miền/allowlist, parser AdGuard và cú pháp cá nhân, sửa cú pháp scriptlet cũ không làm hỏng cú pháp mới, ID nguồn ABPVN, bộ tiền xử lý Chromium MV3, nhánh điều kiện lồng/offset/idempotence, ranh giới JavaScript từ xa và giới hạn dữ liệu.

Chín bài kiểm thử bổ sung xác nhận đăng ký YouTube MAIN/document_start, phạm vi hostname/allowlist/ngoại lệ, rollback đăng ký, guard đồng bộ, thay dữ liệu qua SPA và giữ nguyên dữ liệu video/SSAP.

Bản 1.3 thêm 18 bài: reader JSON/text, player có/không query, mảng/lồng, Shorts đúng cờ true/1, giới hạn text/mảng/object, lỗi native/bodyUsed, phương thức ngoài phạm vi, cache XHR theo body và endpoint, đối tượng exotic và idempotence. Ba bài trong số này dùng snapshot/parser/Engine thật và scriptlet `json-prune` đóng gói thật trong VM để xác nhận exception đúng rule và so sánh typed; không lấy fake parser làm bằng chứng native.

Bản 1.4 thêm bảy bài: ba bài tra cứu binary little-endian/biên bộ đệm/range sai và bốn bài fast path text sạch, escape, cache URL và giữ tính bảo vệ của JSON có thể thay đổi. Các phép đo module riêng được phân biệt với đo CPU/RAM trình duyệt trong [PERFORMANCE.md](PERFORMANCE.md).

Updater được kiểm tra với ETag/304, digest hỏng, nguồn sai, UTF-8/stream quá giới hạn, timeout, tải đồng thời, rollback khi engine hoặc storage thất bại, danh sách tạm rỗng và alarm reconciliation. Bổ sung regression cho modifier riêng của uBO, capability MV3 không hỗ trợ, chuyển đổi DNR đầy đủ bằng thư viện thật, ngoại lệ cosmetic, `$badfilter` và regex bị trình duyệt từ chối. Quy tắc tải về không tương thích bị loại nguyên dòng có cảnh báo; không gỡ modifier để mở rộng phạm vi.

## 15 kịch bản Chromium thực

`npm run extension:test:browser` đạt toàn bộ trên build cuối 1.4.0:

1. Nạp service worker/assets/static DNR mà không có lỗi schema; browser xác nhận rule `ruleset_2` khớp.
2. Mặc định logging tắt: CSS/Extended CSS/scriptlet vẫn hoạt động, không ghi log hoặc cosmetic hit tùy chọn.
3. CSS hoạt động trên fixture CSP `default-src 'none'; style-src 'none'; script-src 'none'`.
4. Content-script sender không được thay đổi cài đặt đặc quyền.
5. Request bị chặn trước máy chủ; badge/tab/tổng mạng đều đúng 1. Bật logging tạo cosmetic hit/log thật; URL log không lưu query token. State `includeLogs:false` bỏ payload log nhưng giữ tổng đúng.
6. Mở Nhật ký khi state đầu tiên chưa trả về vẫn tải đúng log, không dựa vào storage event để che race.
7. Quy tắc không hỗ trợ bị từ chối, dynamic rules đang hoạt động được giữ nguyên.
8. Picker hủy frame chờ khi Esc; mousemove+click cùng một tác vụ vẫn chọn đúng; hover/chọn/xem trước/lưu tạo selector đúng hostname, ẩn ngay và tiếp tục ẩn sau reload.
9. Tắt scriptlet cá nhân có hiệu lực sau reload.
10. Allowlist website cha miễn chặn cho frame con khác nguồn.
11. Toggle site tải lại, khôi phục mạng/CSS; allow không tăng số bị chặn.
12. Toggle nhóm ruleset, giao diện và xóa log hoạt động.
13. Options thật từ chối CSS sai, lưu quy tắc đúng; global toggle điều khiển mạng và cosmetic.
14. Tải Quick fixes HTTPS thật, áp dụng tập dữ liệu đã kiểm tra vào engine thật và tạo alarm cập nhật.
15. Tổng mạng và user rules giữ nguyên sau khi đóng/mở toàn bộ hồ sơ trình duyệt tạm.

Fixture ghi nhận đúng 1 request bị REA chặn trước server, rồi 3 request đến server trong các trạng thái miễn chặn. Assertion còn xác nhận badge `OFF` sau allowlist và tải lại. Báo cáo là `test-results/browser-report.json`; ảnh popup sáng/tối và options tối ở cùng thư mục. Test dùng profile/HTTP fixture tạm, không thao tác tab hay lịch sử người dùng. Console có lỗi mạng chặn có chủ đích và thông báo native khi tab fixture/browser đã đóng; tiến trình kiểm thử kết thúc thành công.

Lượt nguồn Quick fixes trước đó có SHA-256 `3412130a777cfbb5e0e2719fb668661f146ceba8809114a3ef651773d8742205`: Chromium chấp nhận **261 dòng quy tắc nguồn**, loại **199 dòng**. Trong lượt 1.4 cuối, nguồn đã đổi thành SHA `57ee60e7d9a1672e42cb3d9d7720c8aef3cc6bb8e165a46abed721253e02209c`, nhận **261**, loại **200**; trạng thái `unchanged`, `error:null`, alarm được tạo, Expires 8 giờ. Đây là số sau tiền xử lý/kiểm tra tương thích, không phải số DNR. Probe RE2 cũ riêng chấp nhận 263 dòng, nhưng API Chrome còn áp dụng giới hạn regex thực tế; kết quả browser tương ứng từng digest là bằng chứng quyết định. Nguồn có thể thay đổi giữa các lượt.

Probe riêng trên bản cuối xác nhận **quy tắc tĩnh thực `ruleset_2:1807042587`** được chỉ mục nhị phân nhận diện đúng: request bị chặn trước HTTP server cục bộ, tab/tổng/badge đều 1 khi logging tắt. Request thường và quy tắc allow thực `_dynamic:94659611` không làm tăng số đếm; sau allowlist/reload, tab 0, tổng vẫn 1 và badge `OFF`. Probe đã bắt lỗi cache badge giả định trạng thái action còn nguyên qua navigation; cache được vô hiệu ở đầu/cuối navigation rồi chạy lại không nới assertion. `static-index-browser-report.json` có `completed:true`, SHA bốn artifact không đổi và profile/server đã dọn. Background cuối: `ea240374600a6cb9c35ff9198aa5b8bb9d46c2013ba70a46b74f03310ec58934`.

## YouTube: đăng ký và vòng đời

`npm run extension:test:youtube`: **11/11 đạt**, đã chạy lại trên lõi 1.4.0/Chromium 147.0.7727.15. Các trang dưới đây là fixture HTTP cục bộ tại hostname YouTube, không phải video công khai:

1. Đăng ký đúng MAIN/document_start, chỉ khung chính, persistent.
2. Script HTML đầu tiên trên desktop/apex/mobile không nhìn thấy ba trường quảng cáo; metadata video/streaming/playability giữ nguyên.
3. Thay dữ liệu player và điều hướng SPA trong cùng document vẫn được bảo vệ.
4. Engine AdGuard thật xử lý fetch và JSON-XHR khớp URL player; giữ dữ liệu phát video.
5. Hostname không liên quan giữ nguyên dữ liệu.
6. Lớp mới không chạy trong Music/TV; các ngữ cảnh đó vẫn có thể được native engine lọc.
7. Tắt/bật nhóm quảng cáo gỡ/khôi phục đăng ký và hành vi đầu trang.
8. Allowlist miền cha miễn desktop/mobile, xóa allowlist khôi phục bảo vệ.
9. Iframe YouTube dưới website cha được allowlist không nhận can thiệp top-level mới.
10. Bảo vệ toàn cục tắt/bật gỡ/khôi phục lớp startup.
11. Điều hướng YouTube đầu tiên sau khi đóng/mở toàn bộ browser được bảo vệ trước khi mở popup hoặc đọc worker.

Test restart cài Load unpacked đúng một lần bằng CDP, xác nhận installation location `4`, sau đó mở lại profile mà không gọi lệnh nạp/reload extension. Harness cũ dùng `--load-extension` mỗi tiến trình đã vô tình nạp lại extension và xóa đăng ký động; đã sửa harness thay vì bỏ assertion cold-start. Báo cáo `test-results/youtube-browser-report.json` có `failure:null`, cùng một thông báo native khi đóng browser. Không sửa ứng dụng để che lỗi harness.

## YouTube: phản hồi sớm và Shorts

`npm --prefix browser-extension run test:youtube:responses` từ root REA: **13/13 đạt**, `failure:null`, đã chạy lại trên bản cuối 1.4.0/Chromium 147 sau sửa cache badge. Đây là HTTP fixture cục bộ dưới hostname YouTube, không phải quảng cáo được YouTube công khai cấp. Cài extension một lần bằng CDP, xác nhận location 4; restart không cài lại. Cả suite lifecycle 11 bài và UI 15 bài cũng đã chạy lại sau thay đổi cuối.

1. Fetch/JSON-XHR gửi ngay trong script HTML đầu tiên, không đợi native engine, bỏ ba trường quảng cáo và giữ streaming/playability/metadata.
2. Endpoint player không query và phản hồi `playerResponse` lồng.
3. Player batch chỉ xử lý từng `[].playerResponse`, giữ phần tử không liên quan.
4. Fetch text và text-XHR giữ status/header/URL; cùng XHR tái sử dụng body giống hệt qua player → reel không lấy nhầm cache.
5. Shorts root/wrapped chỉ loại cờ nested `true`/`1`; `false`, `0`, thiếu cờ, flat `isAd` và continuation giữ nguyên.
6. API không liên quan, cấp phép DRM, media và binary giữ dữ liệu.
7. Text JSON hỏng hoặc 3 Mi ký tự giữ nguyên.
8. SPA và đọc nhiều phản hồi giữ tác dụng và dữ liệu phát.
9. Hostname không liên quan không nhận lớp mới.
10. Tắt/bật nhóm quảng cáo.
11. Allowlist miền cha và gỡ allowlist.
12. Tắt/bật toàn cục.
13. Phản hồi đầu tiên sau full browser restart được bảo vệ trước khi mở UI.

RED trước sửa: `gap-probe.json` trên 1.2.0 tái hiện **5/5** document fetch/JSON-XHR sớm còn cả ba trường quảng cáo; 4/5 callback đã thấy engine ready. Runner mới cũng thất bại ngay trường hợp đầu trên 1.2.0 (`youtube-response-red-browser-report.json`). Vì callback chạy sau không đồng nghĩa request được tạo sau engine, test quyết định dựa trên thời điểm dispatch và dữ liệu thực nhận.

Lần tích hợp đầu 1.3.0 đạt 12/13: `json-prune` native còn bọc reader mới và xóa Shorts `false/0` theo sự tồn tại của thuộc tính. Giữ nguyên assertion, thay đúng rule cũ bằng exception + bốn typed paths true/1. `customFilters` vẫn không có tác dụng khi chưa có `userScripts`, đã được xác nhận cả source và runtime; tích hợp cuối dùng hai dòng scriptlet đóng gói qua native userrules, tách khỏi policy user/update và không thêm quyền. Báo cáo lỗi trung gian giữ tại `youtube-response-native-overprune.json` và `youtube-response-customfilter-overprune.json`. Báo cáo đạt cuối: `youtube-response-browser-report.json`.

Chỉ đếm sự kiện request block của engine vào badge/thống kê mạng; xóa trường JSON/entry Shorts không được cộng thành request bị chặn.

## YouTube công khai trong đợt nâng cấp 1.3.0

Các probe dùng profile mới không đăng nhập. Baseline 1.2.0 thử một video và click related thấy được để xác nhận SPA thật, cùng `timeOrigin`; không dựa vào gán URL để gọi đó là SPA. Hậu kiểm 1.3.0 trước lần sửa tích hợp native cuối: `JMI_jWFLET0` phát khoảng 43,73 giây, related `p1AUyT9eww8` khoảng 48,97 giây; mỗi lượt 45 mẫu, streaming/playability còn, ba trường quảng cáo bằng 0, không quan sát ad-state/anti-adblock. Báo cáo `youtube-hardening-baseline.json` và `youtube-hardening-upgraded.json`.

Shorts `G9NRzrx7m4U` phát/lặp nội dung dài 10,121 giây trong 30 giây ở cả control và 1.3.0 (`youtube-shorts-compare.json`). Probe đầu chọn nhầm `#movie_player` placeholder ẩn 0×0 nên báo readyState 0; inventory cho thấy bộ phát thật là `#shorts-player`. Đã sửa harness, không sửa app để che lỗi và không coi probe sai là bằng chứng playback hỏng.

Sau sửa tích hợp native cuối, fresh-profile smoke xác nhận **đúng build `2026-10-23T09:44:14.956Z`**: Shorts phát/lặp trong 15 giây và watch phát khoảng 15,03 giây; state 1, readyState 4, streamingData/playability giữ nguyên. Không quan sát ad-state, anti-adblock hay bot challenge. Cả hai marker startup và đăng ký MAIN/document_start/persistent hiện diện. SHA-256 background `ef99cb48243239128cb757b7d5571df699e31925430986147badcd84e37efa7c`, YouTube MAIN `5696de45f0107c1f944ac99fe953669f29f00a07e10000331ed5a76bb285f7ad`, builtAt/hash trước-sau không đổi. Báo cáo `youtube-final-smoke.json`, `playbackSmokePassed:true`, `artifactsStable:true`, profile đã xóa. Smoke trước bản tích hợp cuối được giữ riêng tại `youtube-pre-final-smoke.json`.

Control mới không được cấp quảng cáo, nên các lượt này xác nhận tương thích/phát được và không thấy quảng cáo trong phạm vi mẫu; không chứng minh nhân quả chặn quảng cáo Shorts công khai, mid-roll, live, tài khoản đăng nhập hoặc SSAI. Chỉ fixture có dữ liệu quảng cáo xác định mới chứng minh hành vi prune tương ứng. Không suy ra tỷ lệ chặn 100%.

## YouTube công khai: bằng chứng kế thừa 1.1/1.2

Ngày 23/10/2026, Chromium 147, profile mới không đăng nhập, không nhập cookie hoặc vượt bot challenge. Probe phát video bằng cách mute rồi gọi play trong trình duyệt headless. Hai URL công khai được lấy từ kết quả tìm kiếm YouTube:

- `https://www.youtube.com/watch?v=JMI_jWFLET0`
- `https://www.youtube.com/watch?v=D8uGCdzHCsY`

Baseline trước nâng cấp ghi nhận quảng cáo trước video đầu: `.ad-showing`/`.ad-interrupting` bật, `playerAds=1`, `adPlacements=105`, `adSlots=6`. Khi bật bản 1.1, cùng URL đã phát nội dung và các trường quảng cáo bằng 0. Việc không kiểm thử YouTube trước đây là thiếu bằng chứng, không phải kết luận engine không thể chặn YouTube.

Hậu kiểm **1.2.0** dùng profile mới: hai video đúng ID phát nội dung lần lượt khoảng **19,86 giây** và **19,97 giây**, `paused=false`, player state 1, playability `OK`, không `.ad-showing`/`.ad-interrupting`; cả ba trường quảng cáo bằng 0. Không quan sát thông báo anti-adblock hoặc bot challenge. Ghi nhận **43 request bị chặn**, không coi đây là 43 quảng cáo. Đăng ký startup đúng và vẫn hiện diện sau cập nhật Quick fixes thành công.

Báo cáo: `test-results/youtube-baseline.json` và `test-results/youtube-upgraded.json`. Hậu kiểm không chạy một lượt đối chứng mới; quảng cáo có thể được cấp khác nhau giữa các phiên. Click link đích để thử SPA thật bị timeout vì phần tử không khả dụng; không tính là SPA YouTube thật đã đạt. SPA đã được xác nhận riêng trong fixture. Hai lượt khoảng 20 giây chưa xác nhận mid-roll, live, Shorts, tài khoản đăng nhập, Premium hoặc SSAI; không suy ra tỷ lệ chặn 100% hay ngang sản phẩm AdGuard/uBlock Origin trên mọi biến thể.

## Phục hồi giao dịch YouTube 1.2.0

Probe trên Chromium thật gây lỗi sau khi API đã xóa startup script, rồi từ chối cả lần khôi phục ở module và coordinator. App báo rõ rollback thất bại. Khôi phục API và gửi lại đúng cấu hình cũ khiến engine thực sự cấu hình lại DNR, phục hồi đăng ký đầy đủ và loại quy tắc ứng viên. Một request mới bị chặn trước server: global/tab/badge đều bằng 1, serverHits=0. Profile và wrapper API đã dọn. Báo cáo `test-results/youtube-rollback-report.json`, `completed:true`.

## Probe kế thừa từ bản 1.1.0

Các probe chạy trên profile Chromium tạm độc lập và dọn sạch sau khi kết thúc:

- CSS thường và Extended CSS tạo đúng 2 cosmetic hit cùng 2 dòng log, cả hai phần tử bị ẩn. Cosmetic là lượt quy tắc áp dụng, không bảo đảm số phần tử DOM duy nhất.
- Picker hoạt động trên fixture CSP nghiêm ngặt: panel đúng, hover/click/save thật, phần tử ẩn ngay trước reload và vẫn ẩn sau reload, không có lỗi CSP.
- Cấu hình lưu có CSS sai qua full browser restart: UI/editor vẫn mở, giữ nguyên text lỗi, hiện cảnh báo và AdGuard Base vẫn khớp. Cấu hình sai cấu trúc được đưa vào quarantine, dùng mặc định và tiếp tục lọc. Báo cáo `test-results/recovery-report.json`.
- Sau build cuối sửa cache, fault injection vào API DNR thật gây lỗi sau cả candidate và rollback. App báo lỗi khôi phục rõ ràng. Khôi phục API rồi thử lại cấu hình cũ: engine thực sự chạy lại và đọc dynamic rules 2 lần, chỉ còn quy tắc cũ. Không có trường hợp cache bỏ qua sửa chữa trạng thái engine chưa chắc chắn.

Nhánh tạm tắt toàn bộ nhóm để mở lại Cài đặt khi static baseline cũng lỗi quota đã được đọc và kiểm tra kiểu; chưa dựng tình huống cạn quota chung với nhiều extension để kiểm thử runtime nhánh này. Không coi probe cấu hình hỏng ở trên là bằng chứng cho nhánh quota.

## Giới hạn xác nhận

Hiệu năng 1.4 đã đo 36 workload trong đợt ba biến thể và **24 workload trên hash bàn giao cuối**, tách hai đợt rõ trong [PERFORMANCE.md](PERFORMANCE.md). Hash cuối trùng probe chỉ mục tĩnh, `completed:true`, mọi assertion mạng/CSS/player đều đạt. Có control âm không extension; các script quảng cáo thực sự chạy ở control và bị chặn trước server khi có REA. Không coi RSS cộng dồn hoặc microbenchmark thành RAM riêng/CPU toàn máy, không cam kết mọi website nhẹ hơn không cài.

Đo đối chứng CPU/RAM/thời gian tải trên fixture cục bộ được ghi riêng trong [PERFORMANCE.md](PERFORMANCE.md), gồm phương pháp, số đo và giới hạn; chưa benchmark nhiều website/video thực hoặc tỷ lệ sai dương trên web thực tế. DNR native và engine chính thức tự chúng không chứng minh hiệu năng. Chưa chạy riêng Edge/Brave, Web Store, bản signed/đóng gói hoặc incognito/mobile.

Chưa đối chiếu trực tiếp với bản AdGuard/uBlock Origin chính thức trên cùng bộ video/tài khoản hoặc mọi website Việt Nam/anti-adblock. Cùng engine và các danh sách đầy đủ không tự chứng minh ngang sản phẩm ở mọi tình huống. Quảng cáo cùng luồng video và giới hạn Manifest V3 vẫn tồn tại. Bộ lọc tĩnh/scriptlet đầy đủ cập nhật cùng bản extension; subscription mạng/CSS Quick fixes cập nhật riêng. Số mạng chính xác qua debug feedback chỉ xác nhận cho bản unpacked; crash/kill trước đợt ghi một giây có thể mất metrics chưa lưu.
