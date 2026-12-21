# Safora 1.14.0 — tích hợp chọn lọc uBlock Origin Lite

Ngày: 26/10/2026. Trạng thái: đã kiểm chứng; bản phát hành nạp thử 1.14.0.

## Thay đổi và nguồn

Thêm nhóm **Chặn URL độc hại**, bật mặc định, có công tắc riêng và mục thống kê riêng. Mạng do DNR của trình duyệt xử lý. Không thêm quyền truy cập, dependency, regex, CSS, scriptlet, observer hoặc vòng quét trang trong phần bổ sung này. Scriptlet sẵn có tiếp tục đóng gói cục bộ. Bộ quảng cáo, theo dõi, ABPVN và hai bộ Safora tự viết giữ nguyên từng byte; không bật thêm khu vực hoặc phiền nhiễu.

uBOL tham chiếu là bản ổn định **2026.1021.1354**, ZIP Chromium chính thức đã xác minh SHA-256. Safora dùng hai snapshot nguồn mới hơn bản ZIP đó: Badware tại commit `651b917a3f7185db80d66412f019a1106c6bc13d`; URLhaus HOSTS ngày 26/10/2026 00:10:08 UTC. Vì khác thời điểm và bộ chuyển đổi, không gọi hai bộ dữ liệu là tương đương từng quy tắc. [Nguồn chính thức và bảng đối chiếu](UBOL-INTEGRATION-SOURCES.md) · [Bản phát hành uBOL](https://github.com/uBlockOrigin/uBOL-home/releases/tag/2026.1021.1354).

| Phần bổ sung | Dòng vật lý | Dòng quy tắc nguồn | Chấp nhận | DNR đóng gói |
|---|---:|---:|---:|---:|
| Badware risks | 7.192 | 5.003 | 4.626 | 4.626 |
| Malicious URL Blocklist / URLhaus HOSTS | 1.806 | 1.800 | 1.800 | 1.800 |

Dòng nguồn Badware gồm cả mạng, cosmetic, nhánh không hoạt động và dòng trùng. Đã bỏ 349 dòng với lý do, 20 dòng không hoạt động trên môi trường đã chọn, 8 dòng trùng nguyên văn. Trong 349 dòng bị bỏ có 139 cosmetic/scriptlet, 157 regex, 8 popup, 30 chỉ dùng ipaddress và 15 dạng khác (gồm một dòng kết hợp method và ipaddress). Không bỏ riêng modifier rồi giữ một quy tắc chặn rộng hơn. Audit ghi nguyên dòng, vị trí, lý do và các chuyển đổi.

Một ngoại lệ điều hướng của `toss.onelink.me` không tương đương ngoại lệ `$document` của AdGuard. Safora miễn trừ thận trọng tên miền này trong 564 quy tắc Badware có thể liên quan; không tạo ngoại lệ tắt lọc toàn trang. Cách này tránh chặn nhầm nhưng giảm độ phủ trên host đó. Ngoại lệ nhánh mobile không hoạt động. `$badfilter` tham chiếu quy tắc ngoài danh sách, ngoại lệ chưa hiểu, mất source map, thay checksum hoặc vượt quota làm build thất bại.

URLhaus được lấy đúng biến thể HOSTS mà uBOL dùng. Quy tắc Safora áp dụng cho tên miền và tên miền con, cả tài nguyên lẫn điều hướng. **Không phải danh sách đường dẫn URL cụ thể.** Safora không có trang cảnh báo strict-block của uBOL; điều hướng bị chặn có thể hiển thị lỗi trình duyệt.

Nguồn, commit/ngày cập nhật, SHA-256, GPL/CC0/MIT và ghi công được giữ trong `src/filters/ubol/`, đồng thời có trong `dist/licenses/ubol/`. Kết quả chuyển đổi chi tiết nằm ở `dist/filters/ubol-audit-90003.json` và `ubol-audit-90004.json`. Nguồn raw được chọn để bộ lọc đi qua engine, ID và source map Safora hiện có; không ghép JSON của uBOL vào một engine khác mà bỏ qua ngoại lệ/tài nguyên.

## Số đóng gói, đang bật và trùng lặp

| Chỉ số | Safora 1.13 | Safora 1.14 |
|---|---:|---:|
| Danh sách đóng gói | 12 | 14 |
| DNR mạng đóng gói | 205.308 | 211.734 |
| DNR mạng mặc định bật, đã đọc lại từ Chrome | 198.105 | 204.531 |
| Dòng cosmetic/script nguồn đóng gói | 127.614 | 127.614 |
| Dòng cosmetic/script thuộc nhóm mặc định bật | 58.825 | 58.825 |
| Regex đóng gói | 180 | 180 |

uBOL trong đối chiếu dùng Complete, quyền mọi website và tám danh sách: uBlock Ads/Privacy/Unbreak/Quick fixes, EasyList, EasyPrivacy, Peter Lowe, URL Tracking, ABPVN, Badware, URLhaus. Chrome đọc lại **21.314 DNR tĩnh, 178 dynamic và 771 session** ở lần kiểm chức năng. Safora dùng nền AdGuard, không phải cùng nguyên liệu; các cấu hình chỉ tương ứng về mục tiêu và quyền. Số ít/nhiều quy tắc không chứng minh mạnh/nhẹ hơn.

Đếm trùng nguyên văn nguồn: 33 dòng Badware và một host URLhaus có đối ứng trong metadata nền cũ. Đếm chính xác JSON mạng sau chuyển đổi, bỏ ID nhưng giữ action/condition/priority: 36 quy tắc Badware trùng bản cũ, hai quy tắc URLhaus trùng Badware mới. Giữ giao nhau giữa danh sách để mỗi nhóm có thể bật/tắt độc lập. Không coi phép đếm này là giao nhau ngữ nghĩa của mọi wildcard/ngoại lệ. Bằng chứng: `test-results/ubol-native-overlap.json` và `filter-upgrade-audit-1.14.json`.

Tệp bản dựng chưa nén tăng **3.104.103 byte (~2,96 MiB; 5,43%)**, gồm nguồn/giấy phép/audit và DNR mới, loại trừ thư mục `_metadata` do Chrome tạo. Đây là dung lượng trên đĩa, không phải RAM.

## Cập nhật, bảo toàn và khôi phục

Trước sửa đã xác nhận package/lock/manifest/dist đều 1.13.0, nguồn khớp bản phát hành trước. Không có Git repository. Bản đối chiếu nằm tại `/private/tmp/safora-before-ubol-1.13.0-dist`; archive nguồn `/private/tmp/safora-before-ubol-1.13.0-source.tar.gz` có SHA-256 `5fff9993cfc976a9b72f9d8c050d021c8ea23dabac4f05e6e345af6dee66c63b`. ZIP phát hành 1.13 vẫn giữ trong `release/`. Báo cáo cũ được lưu vào `test-results/previous-1.13-before-ubol/`.

Hai danh sách mới là dữ liệu tĩnh, cập nhật qua bản phát hành. Quy trình: tải nguồn vào vùng riêng → kiểm nguồn/giấy phép/checksum → rà soát audit và số đếm kỳ vọng → build trong `.build-staging-*` → kiểm manifest, source map, kích thước metadata và quota → thay `dist` sau khi tất cả đạt. Bản `dist` ngay trước đó được giữ ở `dist.previous`; đây là lần build trước, không nhất thiết bản 1.13. Build lỗi không ghi đè bản đang có. Một lần chuyển đổi regex lỗi thực tế đã xác nhận `dist` 1.13 còn nguyên; các kiểm thử cũng mô phỏng lỗi chuyển đổi/validation.

Khi bật nhóm, Safora kiểm tra số chỗ DNR còn lại trước khi đổi engine. Cấu hình không áp dụng được sẽ không được lưu; engine có đường phục hồi cấu hình trước. Lúc khởi động, nếu nhóm bảo mật mới gây lỗi, thử giữ những nhóm cũ, ngoại lệ và quy tắc cá nhân; lưu trạng thái nhóm mới tắt cùng cảnh báo để người dùng bật lại. Cảnh báo tồn tại qua khởi động lại và không mất khi chỉ đổi giao diện.

Subscription Quick fixes cũ vẫn cập nhật riêng bằng dữ liệu mạng/CSS, có kiểm dung lượng/cú pháp/hash và khôi phục khi tải, engine hoặc storage lỗi. Nó **không tự làm mới** Badware/URLhaus. URL độc hại thay đổi nhanh; snapshot tĩnh này không bảo đảm bảo vệ trước tên miền mới hay ngăn mọi nguy cơ.

Để khôi phục nhẹ nhất, tắt riêng **Chặn URL độc hại**, giữ nguyên các nhóm còn lại. Nếu phải hạ cả tiện ích về 1.13: xuất sao lưu khi 1.14 vẫn chạy, dùng bản sao lưu 1.13 đã xuất trước nâng cấp hoặc chuyển v2 sang v1 bằng `node scripts/backup-for-1.13.mjs input.json output.json`, rồi mới thay binary và nhập lại backup trong 1.13. Script tạo tệp mới, không ghi đè; đầu ra được kiểm bằng parser thực của bản 1.13 đã phát hành. Bản 1.13 không hiểu nhóm mới nên có thể khôi phục mặc định nếu đọc trực tiếp storage 1.14; không hạ phiên bản rồi mới tìm cách xuất backup.

## Kiểm chứng chức năng

- Build, TypeScript, lint và validator đạt. **151/151 kiểm thử logic** đạt, gồm chuyển đổi nguồn, ngoại lệ/ưu tiên, checksum/quota, khôi phục build, chuyển sao lưu cũ và lịch sử.
- **18 nhóm kiểm thử Chrome** đạt: tải engine/DNR, yêu cầu mạng bị chặn trước máy chủ, CSS/Extended CSS/scriptlet cũ, CSP, picker, ngoại lệ theo website/iframe, bật/tắt, dữ liệu sau khởi động lại và Quick fixes thật.
- **8 nhóm sao lưu** đạt: xuất, xem trước định dạng cũ, hủy không đổi dữ liệu, nhập tệp hợp lệ, từ chối tệp lỗi, bảo toàn sửa chưa lưu và thay đổi từ cửa sổ khác.
- **14 nhóm thống kê/nâng cấp** đạt: cài đặt bốn nhóm cũ giữ ngoại lệ/quy tắc/trạng thái tắt; lựa chọn nhóm mới và cảnh báo phục hồi tồn tại qua restart; năm lượt chặn mạng thực trong máy chủ thử được đếm đúng, gồm nhóm bảo mật. Ẩn CSS và yêu cầu được cho phép không tăng số chặn. Lịch sử cũ được thêm giá trị security=0, không mất dữ liệu.
- Popup sáu nhóm từng vượt chiều cao 600 px; đã giảm khoảng cách và chiều cao đồ thị, giữ cỡ chữ. Sau sửa: popup rỗng **587 px**, biểu đồ mẫu **565 px** tại chiều rộng390 px; sáng/tối và bàn phím đều đạt. Dữ liệu biểu đồ minh họa chỉ được gieo trong hồ sơ thử, không đưa vào sản phẩm.

Đối chiếu cùng Chrome 147.0.7727.15: **19 nhóm kiểm/quan sát cho 1.13, 22 cho 1.14, 19 cho uBOL**. Dùng HTTP/HTTPS, năm bố cục tin tức/diễn đàn/cửa hàng/mạng xã hội/video; kiểm CSS tải động, SPA, iframe, ảnh thường, form đăng nhập/giỏ hàng và media cục bộ. Proxy chỉ trả nội dung trơ từ máy chủ trong máy, DNS ra ngoài bị chặn; không truy cập host độc hại thực.

| Mẫu yêu cầu trong môi trường cục bộ | Safora 1.13 | Safora 1.14 | uBOL tham chiếu |
|---|---|---|---|
| Tài nguyên từ flexytalk.net | Tải được | Chặn trước máy chủ | Chặn trước máy chủ |
| Tài nguyên từ hai host URLhaus 02teste.cc và 03teste.com | Tải được | Chặn trước máy chủ | Chặn trước máy chủ |
| buzzadnetwork.com | Đã chặn | Chặn | Chặn |
| Điều hướng đến hai host URLhaus trên | Tải được | Chặn trước máy chủ | Tải được trong cấu hình này |
| Host gần giống có hậu tố khác, ngoại lệ Toss, nội dung thường | Tải/hoạt động | Tải/hoạt động | Tải/hoạt động |

Hai kết quả điều hướng uBOL là **quan sát**, không được ép thành kết quả phải giống Safora. Đọc lại quy tắc đang có thấy 178 regex dynamic + 771 regex session, không có main-frame rule cho hai host URLhaus. Mã uBOL tham chiếu giới hạn tổng này dưới 95% của quota 1.000, có thể bỏ mục strict-block đến sau; kết quả tương ứng với cơ chế đó. [Mã quản lý quy tắc bản tham chiếu](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/ruleset-manager.js).

Chiều ngược lại cũng quan trọng: Safora **không** nhập strict-block của uBOL cho các quy tắc Badware host thường như flexytalk.net; DNR đó trong Safora chỉ áp dụng tài nguyên con, trong khi uBOL có session rule cho điều hướng. Đây là khác biệt phạm vi; không kết luận Safora mạnh hơn từ hai URLhaus mẫu.

Đã mô phỏng quota còn 0 khi bật nhóm mới: bị từ chối trước thay đổi engine, cài đặt và DNR đang chạy giữ nguyên; bật lại thành công sau khôi phục API. Đây là mô phỏng lỗi quota, không phải đã lấp đầy quota Chrome thật. Nguồn Badware và URLhaus không thêm mã thực thi từ xa.

Bằng chứng: `test-results/unit-1.14.txt`, `browser-report.json`, `settings-backup-browser-report.json`, `statistics-browser-report.json`, `ubol-comparison-functional.json`. Những lần lỗi được giữ riêng: build ban đầu, popup quá cao, expectation năm nhóm cũ và giả định uBOL phải chặn điều hướng URLhaus. Sửa popup chỉ đổi `ui.css`, thời điểm build trong snapshot và thêm README giấy phép; JavaScript và toàn bộ ruleset khớp byte với bản đã kiểm chức năng. Audit tương ứng được lưu, không chạy lại toàn bộ kiểm lọc chỉ vì thay bố cục popup.

## CPU/RAM

Đã hoàn tất **9/9 phiên**, ba hồ sơ Chrome mới cho mỗi bản, đảo thứ tự giữa các lượt; không chạy build hoặc kiểm trình duyệt khác cùng lúc. Chrome 147.0.7727.15 trên macOS/Darwin 24.6.0, Intel i7-8750H 2,20 GHz, 12 CPU logic, RAM 16 GiB. Bốn tab tin tức/cửa hàng/mạng xã hội/video cùng cấu trúc và dữ liệu cục bộ; 1.000 hàng nội dung mỗi tab. Chờ ổn định 10 giây, đo nhàn rỗi 15 giây, thay đổi DOM 120 frame trên tab chính, rồi thử 100 yêu cầu bị chặn. Cả 100 request mỗi phiên đều không tới máy chủ.

| Phép đo: trung vị [min–max] | Safora 1.13 | Safora 1.14 | uBOL |
|---|---:|---:|---:|
| CPU nhàn rỗi, % một lõi | 6,30 [5,30–7,27] | 5,17 [4,90–7,39] | 1,48 [1,36–2,65] |
| RSS cộng nhàn rỗi, MiB | 1.219 [1.144–1.320] | 1.306 [902–1.309] | 1.029 [1.028–1.043] |
| CPU trong pha DOM, giây | 1,694 [1,679–1,697] | 1,650 [1,621–1,709] | 1,378 [1,346–1,383] |
| RSS cộng sau DOM, MiB | 1.281 [1.211–1.383] | 1.369 [972–1.371] | 1.030 [1.026–1.030] |
| CPU chặn 100 request, giây | 0,191 [0,176–0,194] | 0,190 [0,173–0,198] | 0,107 [0,100–0,108] |
| RSS cộng sau 100 request, MiB | 1.283 [1.214–1.385] | 1.371 [975–1.374] | 1.031 [1.027–1.031] |

Đây là **tổng CPU và tổng RSS các process của Chrome trong hồ sơ thử**, gồm trình duyệt, trang và tiện ích. CPU% quy đổi một lõi; RSS có thể tính lặp trang nhớ dùng chung và không phải RAM vật lý riêng của extension. Không có process xuất hiện/thoát trong các cửa sổ đo; không bỏ mẫu lỗi hoặc chọn riêng mẫu tốt. Mã bản dựng được hash trước/sau mỗi lượt.

CPU DOM trung vị 1.13 → 1.14 giảm khoảng 2,6%, nhưng khoảng đo chồng lấn. RSS nhàn rỗi trung vị tăng khoảng 7,1%; mẫu 1.14 dao động 902–1.309 MiB. **Chưa đủ bằng chứng bản mới nhẹ hơn hoặc có mức tăng RAM ổn định so với 1.13.** uBOL dùng CPU thấp hơn ở cả ba pha trong phép thử này; RSS trung vị cũng thấp hơn, nhưng có mẫu Safora thấp hơn. Không kết luận Safora nhẹ hơn uBOL.

Phép đo không bao gồm CPU khởi động/cài đặt, đỉnh bộ nhớ, rò rỉ sau nhiều giờ, nhiều chục tab hoặc tải quảng cáo trực tiếp. Playwright/CDP có thể giữ service worker thức; source lists, engine, scriptlet và cơ chế đếm giữa hai sản phẩm khác nhau. Nền dữ liệu mới hơn cũng không đồng nghĩa cùng độ phủ. Báo cáo thô và mọi mẫu: `test-results/ubol-comparison-performance.json`.

## Trang thật và giới hạn

Đã quan sát **9/9 lượt**: ba tiện ích/cấu hình trên Báo Đầu tư, VnExpress và The Guardian, cùng Chrome, mỗi lượt chờ thêm 5 giây sau DOMContentLoaded. Tất cả trả HTTP 200, có phần nội dung chính và văn bản. Chỉ đọc trang, không đăng nhập, mua hàng hoặc bấm đồng ý cookie.

Lượt cuối chặn riêng nguồn cập nhật raw.githubusercontent.com để giữ snapshot bộ lọc, không chặn Internet của trang. Đọc trạng thái cuối xác nhận cả hai Safora vẫn có 0 Quickfix, hash rỗng, chưa có cập nhật thành công và số quy tắc tĩnh/dynamic không đổi. Một lần thử chưa khóa nguồn và một lần khởi tạo bị timeout được giữ riêng; chúng không được dùng làm bằng chứng so sánh cuối.

| Website | Request báo ERR_BLOCKED_BY_CLIENT: 1.13 | 1.14 | uBOL |
|---|---:|---:|---:|
| Báo Đầu tư |1|1|0|
| VnExpress |17|17|12|
| The Guardian |11|11|11|

Đây là số sự kiện trong lần mở trang, không phải phần trăm quảng cáo hay số quy tắc độc lập. Trang thật thay đổi nội dung, số request/lần thử lại và có lỗi mạng khác; không lấy chênh lệch làm điểm sức mạnh. 12 lỗi JavaScript trang được ghi nhận ở mỗi cấu hình; không tuyên bố website thật hoàn toàn không lỗi.

Ở Báo Đầu tư, `#ads_share_right1` ẩn trong cả 1.13 và 1.14 nhưng hiện trong uBOL. Cả ba đã tải 3 ảnh trong khung đó: đây là **ẩn CSS có từ 1.13**, không phải lợi ích mới hoặc ngăn tải tài nguyên. Trong ba website này chưa xác nhận bản 1.14 tăng khả năng chặn quảng cáo so với 1.13. Lợi ích mới được xác nhận bằng ba mẫu yêu cầu bảo mật có kiểm soát ở trên.

The Guardian còn hộp đồng ý cookie che nội dung; chưa xác minh thao tác đồng ý hay khả năng sử dụng toàn trang. Đăng nhập, giỏ hàng và media chỉ được kiểm ở fixture cục bộ, chưa xác minh tài khoản/giao dịch thực. Không kiểm tra mọi vị trí quảng cáo, mọi tuyến trang, phiên đăng nhập hoặc quảng cáo cá nhân hóa. Báo cáo và ảnh: `test-results/ubol-comparison-live.json`, `test-results/ubol-comparison-live-screenshots/`.

## Cài bản nạp thử

1. Nếu đang dùng Safora, xuất cài đặt tại **Cài đặt → Dữ liệu của bạn → Sao lưu và khôi phục**.
2. Giải nén `release/Safora-1.14.0-unpacked.zip` vào thư mục cố định. Khi nâng cấp, thay tệp trong đúng thư mục đã nạp để giữ ID tiện ích và dữ liệu; giữ bản thư mục cũ riêng để khôi phục.
3. Mở `chrome://extensions`, bật chế độ nhà phát triển và chọn thư mục chứa `manifest.json` bằng **Tải tiện ích đã giải nén**. Nếu đang nạp `Safora/dist`, chỉ bấm **Tải lại** tại thẻ Safora.
4. Tải lại các website. Nhóm **Chặn URL độc hại** bật mặc định; nhóm phiền nhiễu vẫn giữ lựa chọn cũ.

ZIP có mã nguồn `source/Safora-source.zip`, lockfile, script build, giấy phép, hướng dẫn, báo cáo `BAO-CAO-KIEM-THU.md` và dữ liệu kiểm chứng trong `verification/`. Đây là bản nạp thử máy tính, không phải bản ký/cài một cú bấm trên cửa hàng. Kiểm thử thực tế dùng Chrome; chưa xác minh độc lập Edge/Brave/Safari/mobile.

Để tái lập: `npm ci`, `npm run build`, `npm test`, các script kiểm trình duyệt và `npm run test:ubol`, `npm run test:ubol-performance`, `npm run test:ubol-live`. Các phép ba bên cần baseline 1.13 và thư mục uBOL chính thức; có tham số `--baseline`, `--upgraded`, `--ubol`. Chạy phép đo hiệu năng riêng khi không còn build hay kiểm trình duyệt khác. Mọi số trong báo cáo chỉ áp dụng cho phiên bản, cấu hình và phạm vi đã ghi.
