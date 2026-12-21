# Safora 1.15.0 — tích hợp chọn lọc cải tiến AdGuard

Ngày 26/10/2026. Báo cáo này được hoàn thiện cùng gói phát hành đã kiểm thử.

## Gói cập nhật giao diện lần 3 ngày 27/10/2026

Gói **`Safora-1.15.0-ui-update-3-unpacked.zip`** tiếp tục các nhãn chức năng và liên kết nội bộ ở lần 2. Lần rà soát này tìm thấy một thông báo lỗi khi nhập quy tắc HTML sai cú pháp còn nêu hai nhà cung cấp. Thông báo đã đổi thành “Quy tắc lọc HTML không hợp lệ: đang trộn các cú pháp không tương thích.” Quy tắc sai vẫn bị từ chối; chỉ đổi nội dung hiển thị.

Đã kiểm 7 mục Cài đặt, phần chi tiết mở rộng, tooltip, liên kết, danh sách bộ lọc và hai màn hình popup. Các nhãn được kiểm không còn tên nhà cung cấp. URL, tên miền, dòng quy tắc gốc và tên biến người dùng nhập vẫn hiển thị đúng dữ liệu; giấy phép, nguồn và ghi công trong tệp đóng gói giữ nguyên. Thư viện bộ chọn phần tử cũ còn chứa chuỗi nhà cung cấp trong mã đóng gói, nhưng Safora không gọi giao diện đó; bộ chọn đang dùng là giao diện riêng.

Phiên bản vẫn là **1.15.0**. So với gói giao diện lần 2, thay đổi ở `options.js`, `popup.js`, một chunk dùng chung cho giao diện và thời điểm build của `filter-snapshot.json`. **205 tệp chạy giữ nguyên từng byte**, gồm engine, bộ lọc, content script, quyền và giấy phép. Tree SHA-256 bản hiện tại là `c4c2000783d0b73e952f0e4d0cab9a319ec7ed732e19a3ce1856cecc22b0bbe5`; bản gốc ngày 26/10 là `09a490f63f351db6423a17c1c1e24a06c69922fabdb9f8b4d3f7a808eedbfe36`.

Build, TypeScript, lint và validator tài nguyên đều đạt. Kiểm giao diện mới đạt **20 nhóm**, không có lỗi JavaScript; dùng mã dựng thật với dữ liệu mô phỏng. Có tái hiện quy tắc lỗi thực tế và kiểm rằng dữ liệu người dùng không bị đổi chữ. Đây không phải chạy lại kiểm chặn mạng hoặc CPU/RAM. Các kết quả chức năng, hiệu năng và trang thật bên dưới thuộc **bản gốc ngày 26/10**. Bằng chứng mới: `build-ui-audit.txt`, `ui-vendor-diagnostic-check.json`, `ui-vendor-audit-report.json`, hai ảnh `ui-vendor-audit-*.png` và `ui-vendor-package-validation.json`.

Manifest `verification/release-validation.json` tách kết quả mới khỏi bằng chứng kế thừa. Kiểm ZIP đối chiếu mọi tệp chạy với `dist`, mã nguồn với workspace và checksum bằng chứng/tài liệu. Báo cáo đóng gói ở `release/package-verification-ui-update-3.json`; checksum tải về ở tệp `.zip.sha256` cạnh ZIP. Các gói trước được giữ để đối chiếu/khôi phục. Khi cập nhật, thay tệp trong đúng thư mục đang nạp rồi bấm **Tải lại** tại trang quản lý tiện ích và mở lại Cài đặt.

## Phạm vi thực tế

Safora 1.14 đã dùng engine, parser, bộ chuyển đổi DNR, scriptlet và danh sách AdGuard. Bản 1.15 tiếp tục dùng đúng các dependency đã khóa; không thêm engine thứ hai, quyền truy cập, telemetry hoặc mã thực thi từ xa. ABPVN, Badware/URLhaus, các bộ lọc Safora và lựa chọn của người dùng được giữ nguyên.

Tham chiếu chính thức là **AdGuard GitHub Latest Chromium MV3 5.5.3.3**, commit `cf9a0a15af4b1b6da53ee34032cd958eaa1ff441`. Tag 5.5.3.5 có nguồn nhưng chưa có binary Chromium tương ứng tại lúc khảo sát; không gọi 5.5.3.3 là phiên bản đang phục vụ trên Web Store. Safora đã dùng một số thư viện mới hơn binary đối chứng. Registry npm trả đúng DNR Rulesets đang khóa, nên không nâng hoặc hạ dependency chỉ để đổi số phiên bản. [Bảng thành phần, nguồn, giấy phép và quyết định](ADGUARD-1.15-SOURCES.md).

## Những gì thay đổi

1. **Công tắc scriptlet cá nhân hiểu cú pháp AdGuard/uBO/ABP.** Bản 1.14 tìm chuỗi `+js(` hoặc `//scriptlet(` rồi xóa cả dòng. Vì vậy một URL mạng hoặc selector CSS chứa chuỗi đó có thể bị bỏ nhầm, còn scriptlet viết bằng cú pháp ABP lại lọt qua công tắc. Bản mới dùng cây cú pháp AGTree để nhận diện scriptlet thực, giữ quy tắc mạng/CSS và ngoại lệ khác. Công tắc này vẫn chỉ áp dụng quy tắc cá nhân, không thay lựa chọn của bộ lọc đóng gói.
2. **Chỉ áp dụng nhánh điều kiện phù hợp Chromium MV3.** Bản cũ truyền cả hai nhánh `!#if` vào engine. Ví dụ nhánh Firefox chặn `account.example.test` có thể chặn nhầm trang đăng nhập trên Chromium. Bản mới dùng bộ tiền xử lý đã có của Safora cùng parser biểu thức AdGuard trước khi chuyển đổi. Nhánh không hoạt động thành chú thích; văn bản người dùng lưu và số dòng được giữ. Chỉ thị chưa hiểu hoặc include từ xa bị từ chối có vị trí, không đoán nghĩa. Quy tắc cũ không hợp lệ sau nâng cấp được giữ để sửa, tạm ngưng áp dụng và có cảnh báo.
3. **Nhật ký có dòng nguồn và tên danh sách.** Áp dụng cơ chế source map của AdGuard qua `IRulesetWithSourceMap.getRulesById`, gắn vào sự kiện chặn DNR thật đang có. Không thêm listener đếm thứ hai hoặc bật nhật ký suy đoán. Chỉ tra khi người dùng bật nhật ký; cache tối đa 128 mã, hiển thị tối đa ba dòng nguồn, 500 ký tự mỗi dòng. Một DNR có thể được tạo từ nhiều nguồn; giao diện báo tổng số và không khẳng định mọi nguồn đều khớp yêu cầu.
4. **Hiển thị phiên bản và ngày dữ liệu từng danh sách** trong phần Bộ lọc. Ngày lấy từ snapshot của danh sách, không lấy ngày cài tiện ích, ngày build hoặc ngày kiểm tra Quick fixes thay thế. Không cần tải mạng để hiển thị.

Nếu cấu hình đổi giữa lúc nhận sự kiện và tra cứu, Safora giữ mã quy tắc thay vì gắn nguồn của cấu hình khác. Tra cứu lỗi/quá hai giây sẽ ngừng tra thêm cho đến lần cấu hình tiếp theo, tránh cộng thời gian chờ vào từng yêu cầu; số đếm vẫn đến từ sự kiện Chrome. Nhật ký mặc định tắt, chỉ lưu trên thiết bị, bỏ query khỏi URL sự kiện và được xóa khi tắt. Các dòng quy tắc do người dùng tự nhập vẫn có thể chứa nội dung riêng tư.

## Bộ lọc, độ phủ và cập nhật

Giữ **14 danh sách**, **211.734 DNR mạng đóng gói**, **204.531 DNR mạng mặc định bật**, **180 regex** và **127.614 dòng cosmetic/script nguồn**. Đây là các loại số đếm khác nhau, không phải số quảng cáo chặn được. Toàn bộ tệp 14 bộ lọc và hồ sơ nguồn uBOL đã đối chiếu SHA-256, giữ nguyên từng byte; quyền và cấu hình DNR trong manifest cũng giữ nguyên. Không thêm danh sách khu vực hoặc phiền nhiễu, không đổi nguồn Badware/URLhaus của 1.14.

Bản dựng chưa nén tăng **4.050 byte**, từ 60.265.734 lên 60.269.784 byte, loại trừ `_metadata` do Chrome tạo. Đây là dung lượng tệp, không phải RAM. Bằng chứng: `test-results/adguard-build-audit-1.15.json`.

Lợi ích mới tập trung vào độ đúng của **quy tắc cá nhân**, tránh chặn nhầm do nhánh nền tảng và làm rõ nguyên nhân chặn. Không coi đó là bằng chứng tăng độ phủ quảng cáo của toàn bộ bộ lọc mặc định trên mọi website.

Danh sách tĩnh và scriptlet cập nhật theo bản phát hành. Quick fixes vẫn là luồng dữ liệu riêng đã có, có kiểm tra và phục hồi; nút Kiểm tra ngay không làm mới toàn bộ 14 danh sách. Build tạo vùng tạm, kiểm toàn bộ đầu ra trước khi thay `dist`, giữ `dist.previous`; lỗi không ghi đè bản hoạt động.

## Bảo toàn và khôi phục

Trước sửa, package/lock/manifest/dist đều được xác nhận là 1.14.0. Không có Git repository. Bản đối chiếu gồm `dist`, archive nguồn, gói ZIP và toàn bộ báo cáo cũ nằm ở `/private/tmp/safora-before-adguard-1.14.0/`; manifest checksum là `baseline.json`. Archive nguồn SHA-256: `140702db2047a4608cf3d517d59fb2830c4eb5565bf3090311347ba728cd9c3e`. ZIP 1.14 SHA-256: `b60f2b99304601d3eda18f7186eb702127b51561316eba46f4de357b61544b4c`.

Không đổi schema cài đặt hoặc bản sao lưu v2. Có thể xuất backup trước khi cập nhật và nhập lại trong 1.14 nếu cần hạ phiên bản; các quy tắc điều kiện/scriptlet sẽ trở lại cách xử lý cũ. Hạ về 1.13 vẫn cần hướng dẫn chuyển backup riêng đã có ở báo cáo 1.14. `dist.previous` chỉ là lần build ngay trước, không bảo đảm luôn là 1.14.

## Kiểm chứng và đối chiếu

Build, TypeScript, lint và validator đạt; **159/159 kiểm thử logic** đạt. Bốn kiểm thử mới về nguồn nhật ký kiểm cả generation, lỗi/timeout, giới hạn cache và số nguồn ghép. Bốn kiểm thử quy tắc cá nhân mới kiểm cú pháp, điều kiện nền tảng, ngoại lệ và số dòng lỗi. Một harness kiểm MessagesApi cũ cần cập nhật dependency giả lập sau khi engine có resolver mới; đã sửa harness và chạy lại toàn bộ, không bỏ kiểm thử lỗi.

**11 nhóm kiểm thử tích hợp mới trên Chrome 147.0.7727.15** đạt, không có lỗi JavaScript trang. Dùng máy chủ nội bộ và yêu cầu script thực; số request đến máy chủ xác nhận ngăn tải, không chỉ dựa vào lỗi trình duyệt. Giữ nội dung và điều khiển bình thường. Kết quả tiêu biểu:

| Tình huống quy tắc cá nhân | Safora 1.14 | Safora 1.15 |
|---|---|---|
| Quy tắc chặn tài nguyên tài khoản trong nhánh Firefox, chạy trên Chromium | Chặn nhầm | Tài nguyên tải bình thường |
| Tắt scriptlet; quy tắc mạng có chuỗi `+js(` trong đường dẫn | Quy tắc bị bỏ, tài nguyên tải | Quy tắc giữ lại, chặn trước máy chủ |
| Tắt scriptlet; selector CSS có chuỗi `+js(` | Phần tử còn hiển thị | Phần tử được ẩn |
| Tắt scriptlet cá nhân viết theo cú pháp ABP | Scriptlet vẫn chạy trong MAIN world | Scriptlet không chạy |
| Bật lại scriptlet | Chạy | Chạy; nguồn đã lưu không bị viết lại |

Thử nâng cấp thật cùng đường dẫn và hồ sơ Chrome: giữ trạng thái bảo vệ tắt, nhóm privacy/security tắt theo lựa chọn, ngoại lệ, giao diện, toàn bộ nguồn quy tắc, tổng đếm và lịch sử; khởi động lại lần nữa vẫn giữ. Hai yêu cầu kiểm nhật ký (một quy tắc cá nhân, một AdGuard Base) đều có đúng nguồn; tổng đếm tăng đúng hai, không lộ query thử, tắt nhật ký xóa dữ liệu và không ghi thêm. Ngày của cả 14 danh sách khớp snapshot, Base vẫn hiển thị ngày 13/10 thay vì ngày build 26/10; màn hình hẹp không tràn ngang.

**Nâng cấp phải bấm Tải lại tiện ích.** Bài thử đã quan sát manifest báo 1.15 nhưng worker vẫn chạy mã 1.14 sau khi chỉ thay tệp và mở lại Chrome. Sau thao tác reload thật, API mới và mọi hành vi sửa lỗi đều được xác nhận. Đây là lý do hướng dẫn cài yêu cầu tải lại tiện ích rồi tải lại website. Các lần thử chưa đủ điều kiện được giữ riêng: chờ khởi tạo, địa chỉ fixture có cổng chưa khớp và trường hợp chưa reload; không dùng chúng làm kết quả đạt hoặc mẫu đo hiệu năng.

Bằng chứng: `test-results/unit-1.15-final.txt`, `build-1.15.txt`, `adguard-integration-browser-report.json`, `adguard-build-audit-1.15.json`. Ảnh `adguard-source-log.png` và `adguard-filter-versions.png` thuộc hồ sơ thử cục bộ; nguồn Quick fixes bị khóa trong bài thử này để giữ dữ liệu ổn định.

Ngoài ca mới, chạy lại **18 nhóm Chrome nền** và **8 nhóm sao lưu**, đều đạt: CSS/Extended CSS/scriptlet với CSP, kiểm quyền sửa cài đặt, picker, bật/tắt, ngoại lệ cả iframe khác miền, đếm mạng, giao diện sáng/tối và màn hình hẹp. Lượt này cũng tải Quick fixes qua HTTPS thật, áp dụng dữ liệu đã lọc và giữ lịch sử sau khởi động lại. Sao lưu kiểm xuất dữ liệu cấu hình, xem trước/hủy/áp dụng, từ chối tệp lỗi, bảo toàn sửa chưa lưu và thay đổi từ cửa sổ khác. Bằng chứng: `browser-report.json`, `settings-backup-browser-report.json` và `browser-artifact-verification-1.15.json`.

### Cấu hình đối chiếu bốn bên

Mỗi tiện ích chạy riêng trong hồ sơ Chrome sạch trên cùng máy; không nạp chồng các tiện ích. Hai bản Safora bật các nhóm tương ứng, tắt nhật ký. uBlock Origin Lite dùng bản chính thức `2026.1021.1354`, chế độ Complete, tám danh sách: uBlock filters, EasyList, EasyPrivacy, Peter Lowe, AdGuard URL Tracking, ABPVN, Badware và URLhaus. AdGuard dùng binary Chromium MV3 `5.5.3.3` nguyên vẹn, bật sáu danh sách có sẵn: Base (2), Tracking Protection (3), URL Tracking (17), Malicious URL Blocklist (208), ABPVN (214) và Badware risks (257). Tắt cập nhật trong hồ sơ đo để giữ dữ liệu ổn định, tắt nhật ký và các chức năng đám mây/telemetry của bản đối chứng. Trong hồ sơ trang thật, AdGuard có thể bật sẵn danh sách tiếng Pháp 16 lúc khởi động; nhập cấu hình không tự loại danh sách khác trong cùng nhóm. Runner được bổ sung bước tắt danh sách dư bằng API chính thức rồi xác nhận đúng sáu danh sách qua Chrome trước khi quan sát. Lần cuối đã đúng sáu danh sách và không cần gọi nhánh tắt; không tuyên bố đã thực thi nhánh này. Hồ sơ chưa đạt điều kiện không được dùng làm mẫu.

Đây là cấu hình có mục tiêu tương ứng, **không phải các engine nhận cùng dữ liệu**. Snapshot AdGuard cũ hơn Safora; bộ 208 có cả quy tắc đường dẫn, khác dữ liệu HOSTS URLhaus trong Safora. uBOL có cách biên dịch, quyền và nội dung danh sách riêng. Các khác biệt được giữ trong báo cáo cấu hình và `adguard-reference-filter-provenance.json`; không tự sửa gói chính thức để tạo kết quả cân bằng giả.

Đối chiếu chức năng hoàn tất: **20 nhóm kiểm/quan sát Safora 1.14, 23 nhóm Safora 1.15, 20 nhóm uBOL và 20 nhóm AdGuard**. Đây không phải điểm số xếp hạng: bộ uBOL có một mục được ghi rõ không áp dụng vì không có trình sửa quy tắc cá nhân tương đương; bản Safora mới có thêm ba ca bật/tắt bảo mật và lỗi quota. Các trang mẫu HTTP/HTTPS kiểm CSS ban đầu/sau chuyển route, tài nguyên mạng, nội dung bình thường, form/giỏ hàng/media cục bộ, iframe khác miền, bật/tắt và ngoại lệ. Mọi assertion áp dụng đều đạt; các ca của bản cũ xác nhận cả lỗi đã biết để làm đối chứng.

| Quan sát cục bộ | Safora 1.14 | Safora 1.15 | uBOL | AdGuard |
|---|---|---|---|---|
| Quy tắc cá nhân chứa `+js(`, khi tắt scriptlet cá nhân | Tải lọt | Ngăn tải | Không có công tắc/trình sửa tương đương | Ngăn tải quy tắc tương đương; không có công tắc Safora |
| Hai mẫu Badware và các hostname gần giống lành tính | Chặn đúng hai mẫu, giữ đối chứng | Như 1.14 | Như 1.14 | Như 1.14 |
| Hai host URLhaus được chọn từ snapshot Safora: yêu cầu tài nguyên | Ngăn tải | Ngăn tải | Ngăn tải | Tải trong snapshot đối chứng |
| Cũng hai host trên: điều hướng trang chính | Ngăn tải | Ngăn tải | Tải trong cấu hình đối chứng | Tải trong snapshot đối chứng |

Toàn bộ host mẫu được phục vụ bằng phản hồi vô hại qua proxy nội bộ, **không truy cập website độc hại thật**. Khác biệt URLhaus đã có từ 1.14, không phải cải tiến mới của 1.15 và không chứng minh Safora bảo vệ toàn diện hơn. Snapshot AdGuard khác ngày/nội dung; uBOL có 178 dynamic regex và 771 session regex trong cấu hình này, các mục strict-block bị ràng buộc ngân sách regex. Báo cáo giữ quy tắc đang bật thật và hành vi quan sát, không ép tiện ích đối chứng phải cho cùng đáp án.

AdGuard ghi hai lỗi thông báo `Receiving end does not exist` ở trang Options; 20 assertion chức năng và đọc lại cấu hình cuối đều thành công. Chúng được giữ nguyên và phân loại riêng là lỗi giao diện đối chứng, không tính là chặn website thất bại hoặc tuyên bố AdGuard không có lỗi. Kết quả AdGuard đã hoàn tất được dùng lại sau khi xác minh từng tệp binary không đổi; những lần khởi tạo/import/điều hướng chưa hoàn tất lưu thành báo cáo riêng. Bằng chứng đầy đủ: `adguard-comparison-functional.json` và `adguard-comparison-adapter-reference-ui-errors.json`.

Phép đo dùng ba hồ sơ mới mỗi tiện ích, luân phiên thứ tự, bốn tab cùng nội dung. Tách trạng thái nghỉ, 120 frame thay đổi DOM và đợt 100 yêu cầu mạng. Chỉ đo khi nội dung thường đã tải và các khung quảng cáo mẫu đã ẩn; bộ đếm máy chủ xác nhận các yêu cầu thử bị ngăn tải. Đo tổng các process Chrome của hồ sơ thử, không đo riêng mã tiện ích. RSS có thể đếm trùng trang nhớ chia sẻ; số liệu không bao gồm đỉnh bộ nhớ/cài đặt/khởi động hay phiên dùng nhiều giờ. Ứng dụng khác trên máy vẫn có thể ảnh hưởng; runner ghi tải máy và bộ nhớ trống trước/sau mỗi lượt.

### Kết quả CPU/RAM

Chrome for Testing **147.0.7727.15**, macOS Darwin 24.6, Intel i7-8750H (12 CPU logic), RAM 16 GiB. Đủ **12/12 lượt**, ba lượt mỗi tiện ích, không bỏ mẫu hoặc chạy lại để thay số đo. Mỗi lượt chờ 10 giây rồi đo nghỉ 15 giây; cửa sổ thực tế 15,018–15,036 giây. Không có process sinh thêm/thoát trong các pha đo. Cấu hình, SHA-256 dynamic/session rules và toàn bộ tệp tiện ích giữ nguyên trước/sau.

Các ô là **trung vị [nhỏ nhất–lớn nhất]**, không phải khoảng tin cậy thống kê.

| Phép đo toàn Chrome của hồ sơ thử | Safora 1.14 | Safora 1.15 | uBOL | AdGuard |
|---|---:|---:|---:|---:|
| CPU lúc nghỉ, % một lõi | 6,09 [5,21–6,87] | 5,92 [4,60–6,95] | 1,34 [1,30–2,86] | 3,86 [3,67–6,04] |
| RSS sau nghỉ, MiB | 1327,9 [908,9–1329,1] | 1309,5 [1305,8–1310,0] | 1031,2 [1026,6–1031,6] | 1495,0 [1020,4–1568,8] |
| CPU 120 frame DOM, giây | 1,739 [1,666–1,846] | 1,725 [1,647–1,737] | 1,428 [1,383–1,580] | 3,087 [2,822–3,328] |
| RSS sau DOM, MiB | 1390,6 [936,0–1391,6] | 1371,8 [1368,6–1372,0] | 1030,8 [1026,5–1041,1] | 1557,5 [1089,2–1558,9] |
| CPU đợt 100 yêu cầu, giây | 0,183 [0,177–0,213] | 0,199 [0,190–0,287] | 0,108 [0,103–0,127] | 0,234 [0,214–0,254] |
| RSS sau đợt yêu cầu, MiB | 1393,1 [938,7–1394,1] | 1374,3 [1371,0–1374,4] | 1031,4 [1027,0–1042,6] | 1559,5 [1091,3–1561,7] |
| P95 khoảng cách frame DOM, ms | 41,3 [34,3–42,0] | 33,2 [32,2–33,4] | 33,6 [33,2–38,2] | 51,7 [46,9–52,9] |

So với 1.14, CPU nghỉ/DOM trung vị giảm nhẹ, CPU đợt yêu cầu tăng và RSS trung vị giảm nhẹ; các khoảng Safora chồng lấn. **Chưa chứng minh giảm CPU/RAM ổn định.** uBOL dùng CPU thấp hơn ở cả ba pha trong bộ mẫu này và RSS thấp hơn bản mới. So với AdGuard, Safora dùng ít CPU hơn ở pha DOM, nhưng CPU nghỉ trung vị cao hơn; RSS AdGuard dao động rộng. Không kết luận Safora nhẹ hơn AdGuard hoặc uBOL nói chung.

Máy còn các ứng dụng của người dùng; tải trung bình một phút ở các mốc ghi nhận khoảng 4,21–10,42. Dù không chạy build/bài Chrome khác song song, đây không phải máy benchmark cô lập. RSS thấp bất thường ở một số lượt baseline/AdGuard vẫn được giữ; chưa xác định nguyên nhân nên không dùng riêng những lượt đó để xếp hạng. CDP/Playwright có thể giữ service worker hoạt động. Nhật ký tắt khi đo: bảng không chứng minh chi phí của chế độ chẩn đoán khi bật.

Mỗi lượt AdGuard giữ hai lỗi thông báo Options đã biết ở giai đoạn thiết lập; đóng trang thiết lập trước khi đo, không có lỗi ngoài nhóm này. Tất cả 100 yêu cầu mẫu mỗi lượt bị ngăn trước máy chủ, nội dung thường và đầu ra hiển thị của fixture được kiểm trước/sau. Không dùng lỗi fetch đơn độc làm bằng chứng chặn, không dùng kích thước ZIP làm bộ nhớ. Bằng chứng: `adguard-comparison-performance.json` và `adguard-comparison-performance-run.txt`.

### Quan sát trang thật

Đủ **12 quan sát**, gồm Báo Đầu tư, VnExpress và The Guardian trên cả bốn tiện ích. Cả 12 trả HTTP 200, tìm thấy vùng nội dung chính có hình học hiển thị và văn bản; kiểm ảnh riêng cho thấy điều này **không đủ chứng minh toàn bộ giao diện sử dụng bình thường**.

- Báo Đầu tư và VnExpress dưới Safora 1.15 hiển thị tin và ảnh thông thường trong viewport đã kiểm. Slot `#ads_share_right1` của Báo Đầu tư ẩn ở cả Safora 1.14/1.15, còn hiện ở uBOL/AdGuard. Cả bốn đã tải ba ảnh bên trong: đây là **ẩn CSS**, không ngăn tải, và là hành vi có từ trước 1.15.
- Guardian dưới hai bản Safora và uBOL còn hộp đồng ý cookie lớn. Không bấm đồng ý hoặc thay lựa chọn riêng tư. Ảnh Guardian của AdGuard chụp được nền xanh phủ viewport dù DOM có nội dung; chưa xác minh nguyên nhân hoặc khả năng sử dụng trực quan đầy đủ, không suy ra mọi lần dùng AdGuard đều gặp lỗi này.
- Cả bốn có lỗi JavaScript `inViewAutoplay` trên Báo Đầu tư và `Failed to fetch` trên Guardian. Safora/AdGuard cũng có các lỗi tài nguyên khác trên VnExpress. Báo cáo giữ chúng; chỉ các yêu cầu có `ERR_BLOCKED_BY_CLIENT` được phân loại là bị chặn bởi client, vẫn không dùng số lỗi làm tỷ lệ chặn hoặc kết luận nội dung đó chắc chắn là quảng cáo.
- **Chưa xác nhận tăng độ phủ quảng cáo mặc định của 1.15 so với 1.14 trên ba trang này.** Đã xác nhận sửa lỗi quy tắc cá nhân bằng các ca tái hiện riêng. Chưa thử đăng nhập, mua hàng/thanh toán, tài khoản thật, video DRM hoặc nhiều giờ sử dụng; form/giỏ hàng/media ở bài hồi quy là mô phỏng cục bộ.

Hai lần thiết lập AdGuard có dư danh sách 16 bị từ chối trước khi quan sát bất kỳ trang AdGuard nào. Báo cáo cuối giữ chín quan sát ban đầu cùng timestamp, ghép ba quan sát AdGuard hoàn tất riêng sau khi xác minh từng byte gói và đúng sáu danh sách trước/sau. Không bỏ hoặc thay quan sát trang đã hoàn tất. Cả bốn giữ snapshot và cấu hình lọc trong lượt quan sát; quảng cáo/nội dung trang thật vẫn có thể xoay theo thời điểm, vùng và consent.

Bằng chứng: `adguard-comparison-live.json`, `adguard-comparison-live-adguard.json`, `adguard-comparison-live-visual-review.json`, hai báo cáo thiết lập chưa đạt và 12 ảnh trong `adguard-comparison-live-screenshots/`. Gói phát hành kèm bản sao ảnh tại `verification/live-1.15-*.png`; đường dẫn ảnh trong JSON ghi lại vị trí gốc lúc thử.

### Khóa bản phát hành gốc ngày 26/10

Mã chạy đã kiểm có tree SHA-256 **`09a490f63f351db6423a17c1c1e24a06c69922fabdb9f8b4d3f7a808eedbfe36`**. Sau kiểm thử, đóng gói trực tiếp `dist`, không build lại. Manifest `verification/release-validation.json` ghi checksum từng tệp chạy, tài liệu và bằng chứng. Kiểm độc lập ZIP so sánh từng tệp chạy với bản đã thử, từng bằng chứng với manifest, và từng tệp trong ZIP nguồn với workspace. Kết quả cùng checksum ZIP nằm ở `release/package-verification.json` và tệp `.zip.sha256` cạnh gói.

Giấy phép/ghi công giữ trong `licenses/`; nguồn bộ lọc, phiên bản và checksum được ghi ở hồ sơ AdGuard/uBOL và dữ liệu snapshot kèm gói. Các báo cáo thử chưa hoàn tất được lưu riêng, không được tính thành lượt đạt. Bản đối chiếu 1.14 và gói phát hành cũ vẫn được giữ để khôi phục.


## Cài bản nạp thử

Gói cập nhật giao diện mới nhất `release/Safora-1.15.0-ui-update-2-unpacked.zip` chứa tiện ích, mã nguồn trong `source/Safora-source.zip`, giấy phép, báo cáo và bằng chứng trong `verification/`. Gói không có hậu tố `ui-update` là bản gốc; gói `ui-update` không có số 2 là lần chỉnh câu chữ trước đó.

1. Nếu đang dùng Safora, xuất sao lưu trong Cài đặt → Dữ liệu của bạn → Sao lưu và khôi phục.
2. Giải nén. Với bản đang dùng, thay các tệp trong đúng thư mục đang nạp rồi bấm **Tải lại** ở `chrome://extensions`; giữ cùng đường dẫn để duy trì ID và dữ liệu.
3. Cài mới: bật **Chế độ dành cho nhà phát triển**, chọn **Tải tiện ích đã giải nén**, chọn thư mục có `manifest.json`.
4. Tải lại website. Khi website lỗi, thử ngoại lệ riêng hoặc tắt nhóm liên quan; dùng nhật ký khi cần xác định quy tắc, rồi tắt để giảm chi phí chẩn đoán.

Đã kiểm bằng Chrome for Testing trên máy tính; không suy ra đã chạy xác nhận Edge/Brave hay thiết bị di động. Đây là gói nạp thử, chưa được phát hành lên cửa hàng. `onRuleMatchedDebug` và nguồn chặn xác nhận dùng trong nhật ký chỉ có ở bản unpacked phù hợp; không hứa bản Store có cùng khả năng.
