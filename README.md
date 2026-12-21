# Safora

Phiên bản hiện tại **1.16.0**.

## Sửa lỗi YouTube và nâng dependency trong 1.16.0

Lớp YouTube cài cờ trạng thái quảng cáo ở `document_start`, trước script đầu tiên của trang, để tránh đường phát hiện quảng cáo chạy trước engine. Bộ đọc phản hồi player cũng xử lý các API YouTube chính thức cùng nguồn và khác subdomain, vẫn loại trừ DRM, media nhị phân và host không liên quan. Kiểm thử bổ sung giữ nguyên dữ liệu video, streaming, phụ đề và các entry Shorts không phải quảng cáo.

Các thư viện AdGuard, ruleset, TypeScript, Rolldown, Oxlint và Playwright đã được nâng lên bản đã kiểm tra trong `package.json`. Bản dựng mới ghi rõ phiên bản và checksum trong `dist/filter-snapshot.json`. Chi tiết thay đổi nằm trong [SAFORA-1.16.md](SAFORA-1.16.md).

Extension Manifest V3 cho Chrome, Edge và Brave, giao diện tiếng Việt, phiên bản hiện tại **1.16.0**, dùng **AdGuard TsWebExtension 8.0.1**, tsurlfilter 7.0.1, dnr-converter 3.0.1 và dnr-rulesets 7.0.20261215195542. Bộ lọc đầy đủ, Extended CSS, scriptlet và redirect được đóng gói từ thư viện AdGuard; một subscription Quick fixes riêng tự cập nhật quy tắc mạng/CSS giữa những lần build.

Safora là dự án tiện ích độc lập trong thư mục `Adblock/Safora`, được tách từ phần mở rộng trước đây nằm trong checkout `morluto/rea`. REA gốc là CLI/MCP phân tích phần mềm và vẫn nằm riêng trong `Adblock/rea`. Safora dùng TypeScript/Rolldown trong package riêng. Đây không phải sản phẩm chính thức của AdGuard hoặc uBlock Origin Lite. Dùng cùng engine không chứng minh mọi website hoặc YouTube có kết quả tương đương.

Popup có hai tab **Bảo vệ / Thống kê**, giữ trạng thái bảo vệ, nút bật/tắt, số lượt chặn và cài đặt. Tab Thống kê có biểu đồ đỏ theo ngày, bộ chọn **7 ngày / 30 ngày** và nhóm bộ lọc trong bản nạp thử có debug feedback. Bản cửa hàng dùng badge native và ẩn tab lịch sử không khả dụng. Nút chọn phần tử thủ công đã được bỏ khỏi popup để đơn giản hóa giao diện; bộ lọc tự động vẫn hoạt động.

## Cải tiến chọn lọc AdGuard trong 1.15.0

Dùng parser AGTree để công tắc scriptlet cá nhân giữ đúng quy tắc mạng/CSS và nhận diện cả cú pháp ABP; xử lý nhánh điều kiện Chromium MV3 trước khi chuyển đổi để tránh áp dụng nhầm nhánh Firefox. Văn bản đã lưu, ngoại lệ và sao lưu v2 được bảo toàn. Nhật ký tùy chọn có nguồn quy tắc qua API source map AdGuard, giữ ID dự phòng khi không tra được và không đếm trùng. Phần Bộ lọc hiển thị ngày dữ liệu từng danh sách.

Không thêm engine, dependency, quyền hoặc danh sách lọc. Giữ nguyên 14 bộ lọc và phần uBOL của 1.14; đây là cải thiện độ đúng và khả năng chẩn đoán, không mặc định chứng minh tăng độ phủ quảng cáo toàn web. [Báo cáo phát hành 1.15](SAFORA-1.15.md) · [Nguồn và bảng quyết định](ADGUARD-1.15-SOURCES.md) · [Review độc lập](ADGUARD-1.15-REVIEW.md).

## Tích hợp chọn lọc uBlock Origin Lite trong 1.14.0

Thêm nhóm **Chặn URL độc hại** với **4.626 quy tắc mạng Badware** và **1.800 quy tắc tên miền URLhaus**. Nhóm mới bật mặc định, có công tắc riêng; ABPVN và 12 danh sách cũ giữ nguyên từng byte. Tổng đóng gói **211.734 quy tắc mạng**, mặc định bật **204.531**; các số này không phải điểm đánh giá sức mạnh chặn.

Nguồn được khóa theo phiên bản, checksum và giấy phép. Bản bổ sung không thêm regex, CSS, scriptlet hay tác vụ quét trang. Các dòng không tương thích được giữ trong audit cùng lý do. Cài đặt, ngoại lệ và lịch sử cũ được chuyển tiếp; kiểm tra quota trước khi áp dụng và giữ bản hoạt động nếu cập nhật lỗi. Bộ lọc độc hại cập nhật cùng bản phát hành, không tự làm mới hàng ngày.

[Báo cáo phát hành và đối chiếu ba bên](SAFORA-1.14.md) · [Nguồn, giấy phép và phạm vi tương thích](UBOL-INTEGRATION-SOURCES.md). Khi nâng cấp bản nạp thử, xuất sao lưu trước, thay tệp trong đúng thư mục đã nạp rồi bấm Tải lại. Nếu gặp lỗi, thử tắt riêng nhóm URL độc hại; đọc hướng dẫn trong báo cáo trước khi hạ về 1.13 vì bản cũ không hiểu nhóm cài đặt mới.

## Mở rộng đã xác nhận trong 1.13.0

Safora 1.12 còn hiển thị một banner thương mại 300×250 trong `#ads_share_right1` trên [Báo Đầu tư](https://baodautu.vn/). Bản 1.13 thêm đúng một CSS theo miền để ẩn vị trí này. Kiểm tra lại bằng Chrome trên trang công khai xác nhận banner bị ẩn; bài viết, khung lân cận và các quy tắc trước đó vẫn hoạt động. Quy tắc không chặn tải ảnh, nên chưa tiết kiệm băng thông của banner nhưng cũng không đụng tới ảnh bài viết hoặc nội dung cùng máy chủ. Các banner khác trên trang chưa được coi là đã xử lý.

Bộ Safora Web hiện có **10 quy tắc (2 mạng + 8 CSS)**. Mười danh sách nền vẫn ghim cùng phiên bản, **205.308 quy tắc mạng** và quyền truy cập không đổi. Tổng byte tệp bản dựng (bỏ metadata Chrome) tăng **306 byte** so với 1.12; đây là dung lượng trên đĩa, không phải RAM. Công cụ đối chiếu danh sách và phép đo CPU/RAM bốn tab được bổ sung cho các lượt cải tiến tiếp theo. [Chứng cứ, kiểm thử và giới hạn phép đo](VERIFICATION.md) ghi rõ phạm vi xác nhận; không suy một trường hợp thành tỷ lệ chặn toàn Internet.

## Tối ưu và mở rộng trong 1.12.0

Tái sử dụng bộ xử lý thông điệp native của engine thay vì tạo một đối tượng và hàm bound mới cho từng thông điệp. Bộ xử lý vẫn đọc cấu hình đang có, kể cả sau bật/tắt và đổi ngoại lệ. Phần thống kê bỏ một đối tượng `Date` tạm thừa mỗi lượt chặn; không cache thời gian, không đổi ngày địa phương hay dữ liệu lịch sử. Đây là giảm công việc/cấp phát cụ thể, không được diễn giải thành phần trăm giảm CPU toàn trình duyệt.

Thêm **một CSS dùng chung cho framework quảng cáo SDA**, yêu cầu đồng thời class `rennab`, ID bắt đầu `sdaWeb_` và vị trí bắt đầu `Web_Sda`. Nguồn HTML/mã quảng cáo được đối chiếu trên bốn báo, trong đó Công Luận là trường hợp bổ sung mới. Thêm CSS đúng miền cho slot quảng cáo CAND và aside được ghi rõ “Quảng cáo” trên Báo Xây Dựng. Bộ Safora Web hiện có **9 quy tắc (2 mạng + 7 CSS)**, vẫn theo nhóm Quảng cáo. Bộ Việt Nam và toàn bộ quy tắc Web cũ được giữ lại; một vị trí có thể khớp cả hai nhóm.

Không thêm quyền, dependency, observer, vòng quét hay tác vụ nền. Bản dựng tăng **950 byte** so với 1.11; mã content/YouTube và mười danh sách nền cùng bộ Việt Nam giữ nguyên byte. Đối chiếu HTTP/HTTPS kiểm nội dung tải động, phần tử gần giống, ngoại lệ, bật/tắt, giỏ hàng/form và media cục bộ.

Đo cuối 1.11 → 1.12 trên sáu profile: CPU DOM trung vị **+0,78%**, CPU đợt chặn **+2,21%**, RSS sau DOM **+0,53%**, các khoảng đo chồng lấn. **Chưa chứng minh giảm CPU/RAM tổng ổn định**; lợi ích xác nhận được là giảm cấp phát lặp và giữ đầy đủ hành vi lọc.

Mức CPU +6,41% trước đây là số của toàn Chrome trong một cảnh thử có bố cục khác nhau sau khi ẩn quảng cáo. [Báo cáo chẩn đoán và đo lại](VERIFICATION.md) tách chi phí GPU/vẽ trang, phép thử đối chứng và tối ưu engine; không gán kết quả mô phỏng thành hiệu năng hoặc tỷ lệ chặn trên mọi website.

## Mở rộng quy tắc dùng chung trong 1.11.0

Thêm bộ **Safora Web**, bật/tắt cùng nhóm **Quảng cáo**. Hai quy tắc mạng chặn yêu cầu bên thứ ba đến `adsbynimbus.com` và `tiktokpangle.us` trên website HTTP/HTTPS có quyền truy cập. Phạm vi chỉ gồm script, ảnh, XHR, iframe, media và ping; giữ nguyên điều hướng trang, yêu cầu cùng website, font và stylesheet.

Ba CSS đơn giản xử lý khung `amp-sticky-ad` cùng `amp-embed` loại AdSense/DoubleClick trên các tên miền, theo cơ chế ngoại lệ generic hiện có. Một CSS riêng thu gọn khoảng trống quảng cáo `LYNBillboard` trên Lowyat. Base đã chặn GPT và phần tử `amp-ad`; các wrapper bổ sung không được tính là thêm quảng cáo mạng đã chặn.

Giữ nguyên mười danh sách nền và bộ Safora Việt Nam. Không thêm vòng quét DOM, observer, scriptlet, tác vụ nền hoặc quyền mới. Bộ bổ sung chỉ có **6 quy tắc (2 mạng + 4 CSS)**, được kiểm tra phạm vi trước/sau biên dịch; bản dựng tăng **3.375 byte (~3,30 KiB)**. Dung lượng này không phải RAM riêng của tiện ích.

Đối chiếu sáu profile Chrome mới: CPU tổng trung vị **+6,41%**, RSS tổng **−2,10%**, không có long task trên 50 ms. Đây là tài nguyên của browser và trang trong một workload cục bộ, không phải RAM riêng Safora hoặc bằng chứng bản mới nhanh hơn.

[Nguồn khảo sát, kiểm thử HTTP/HTTPS, số đo CPU/RAM và giới hạn](VERIFICATION.md) phân biệt HTML công khai với trang mô phỏng có kiểm soát. Chưa xác nhận hai dịch vụ mạng này đang phân phối quảng cáo trên các trang desktop đã lấy mẫu; quy tắc được bổ sung từ nguồn AdGuard có ghim phiên bản và kiểm chứng hành vi bằng request thử nghiệm. Đây không phải cam kết chặn mọi quảng cáo trên mọi website.

Sau khi nâng cấp, tải lại Safora trong trang quản lý Extensions và tải lại website. Lựa chọn nhóm bộ lọc và ngoại lệ hiện có được giữ lại.

## Mở rộng website trong 1.10.0

Bổ sung **8 quy tắc CSS chuẩn cho 6 website**: Tinh Tế, Kênh14, Báo Tin Tức, VietnamPlus, CafeBiz và Báo Mới. Bộ bổ sung hiện có **16 quy tắc (2 mạng + 14 CSS), 10 tên miền**, vẫn bật/tắt cùng **Bộ lọc tiếng Việt**. Các quy tắc mới nhắm khung quảng cáo đã kiểm tra từ HTML công khai; một số thu gọn wrapper rỗng hoặc ngăn slot ẩn xuất hiện lại.

Giữ nguyên từng byte của toàn bộ **40 tệp JavaScript**, mười danh sách nền, chỉ mục chặn mạng và quyền truy cập so với 1.9.0. Không thêm observer, polling hoặc công việc JavaScript mới trên trang. Bản dựng tăng **1.035 byte (~1,01 KiB)**; dung lượng tệp không phải số RAM thực tế.

[Nguồn cho từng quy tắc](VIETNAM-FILTER-SOURCES.md) và [kết quả kiểm thử cùng số đo CPU/RAM](VERIFICATION.md) ghi rõ phạm vi xác nhận. Tinh Tế có ngoại lệ `generichide` từ ABPVN: khi tắt cả nhóm Việt Nam, Base có thể tiếp tục ẩn một vị trí bằng quy tắc generic. Tắt một nhóm không bảo đảm mọi quảng cáo xuất hiện lại nếu nhóm khác vẫn khớp.

Người đang nạp `Safora/dist` hãy tải lại tiện ích tại trang quản lý Extensions rồi tải lại website. Gói mới vẫn giữ lựa chọn nhóm bộ lọc và ngoại lệ website hiện có.

## Bộ lọc Safora Việt Nam trong 1.9.0

Thêm một bộ bổ sung nhỏ, bật cùng nhóm **Bộ lọc tiếng Việt** đang có: hai quy tắc mạng và sáu quy tắc CSS cho bốn website đã khảo sát. Giữ nguyên mười danh sách AdGuard/ABPVN, engine, scriptlet, lớp YouTube và giao diện điều khiển.

- **Tiền Phong:** bổ sung selector cho khung quảng cáo SDA mới, giới hạn đồng thời class, ID và thuộc tính vị trí.
- **Tuổi Trẻ:** ẩn wrapper quảng cáo balloon ở cuối trang.
- **Thanh Niên:** thu gọn wrapper quảng cáo đầu trang và khoảng trống còn lại.
- **CoiPhim (`coiphim.club`):** bổ sung tên miền đã thay đổi, chặn hai helper script quảng cáo/popup và ba loại khung phủ. Chỉ chặn loại script, đúng website, đúng đường dẫn có ranh giới; không chặn CDN hoặc script ứng dụng nói chung.

Mạng dùng DNR của trình duyệt; các selector mới là CSS thuần theo tên miền qua engine hiện có. Không thêm observer, polling, scriptlet, quyền truy cập hoặc module JavaScript chạy trên trang. Gói bổ sung được kiểm soát giới hạn dung lượng/số quy tắc và từ chối quy tắc generic, procedural CSS hoặc mã thực thi. Nhật ký tiếp tục tắt mặc định.

[Nguồn và lý do chọn từng quy tắc](VIETNAM-FILTER-SOURCES.md), [kết quả kiểm thử và giới hạn so sánh](VIETNAM-1.9.md). Bộ bổ sung được cập nhật cùng phiên bản tiện ích; không phải một subscription mạng mới. Không cam kết mọi trang Việt Nam hoặc mọi biến thể quảng cáo đều được chặn.

## Tối ưu 1.8.0

Giữ nguyên bộ lọc, scriptlet, quyền truy cập và thời điểm chặn. Bản này chỉ nạp binary index thống kê khi có debug feedback, dùng Set hậu tố cho allowlist, gom ghi session khi chuyển/đóng tab, tái sử dụng EventTracker của ExtendedCSS và bỏ catalog dịch bộ lọc không được runtime sử dụng. Adapter ExtendedCSS kiểm phiên bản/SHA upstream trước khi build; không đổi selector hoặc lịch chạy.

[Báo cáo rà soát và số đo trước/sau](PERFORMANCE-1.8.md) phân biệt microbenchmark, bundle size và tài nguyên trình duyệt. [Nguồn AdGuard/uBlock Origin Lite](PERF-ARCHITECTURE-SOURCES.md) giải thích các khác biệt chế độ lọc và giới hạn đo. Không cam kết 0 MB/0 ms hoặc chặn 100% mọi quảng cáo.

## Nâng cấp 1.7.0 sau đối chiếu AdGuard

- **Sao lưu cài đặt:** Quyền riêng tư → mở **Sao lưu và khôi phục cài đặt**. Tệp JSON chỉ chứa cấu hình, quy tắc cá nhân và website ngoại lệ, tối đa 2 MB. Nhập tệp hiển thị bản xem trước (kể cả trạng thái bảo vệ/nhật ký/scriptlet); chỉ **Áp dụng** mới thay cấu hình. Hủy giữ nguyên cấu hình hiện tại. Phải lưu hoặc hoàn tác phần soạn thảo đang dở trước khi sao lưu/khôi phục. Không nhập nhật ký, số thống kê hoặc bộ lọc tải về từ file.
- **Giữ thay đổi từ nhiều cửa sổ:** đổi một nhóm bộ lọc chỉ gửi nhóm đó, không gửi toàn bộ bản cấu hình cũ của cửa sổ.
- **Lưu bền hơn khi lỗi tạm:** giữ batch bẩn và thử lại có giới hạn (1/2/4/8/16 giây sau lần đầu). Sau sáu lần lỗi liên tục dừng đến sự kiện thực tiếp theo, tránh đánh thức worker vô hạn. Crash trước khi lưu hoặc lỗi storage kéo dài vẫn có thể mất dữ liệu chưa ghi.
- **Giảm dữ liệu UI:** popup dùng trạng thái gọn, không tải văn bản quy tắc cá nhân/allowlist/log/metadata engine. Các trang Options không dùng số thống kê không gửi lại state chỉ vì tab/request counter đổi; quay lại Tổng quan vẫn đọc số mới.
- **Bản cửa hàng:** Chrome tự hiển thị **số lần lọc (action count)** trên biểu tượng. Safora gỡ override OFF khi bật bảo vệ lại để khôi phục badge native; không suy số này thành tổng block hoặc biểu đồ. Tab biểu đồ 7/30 ngày chỉ hiện ở bản nạp thử có debug feedback; bản store giữ giao diện Bảo vệ gọn. Không thêm quyền `activeTab`, `debugger` hay `userScripts` để đo.

Giữ nguyên engine/filter snapshot, phạm vi HTTP/HTTPS, policy cập nhật data-only và lớp tương thích YouTube. Các kết quả đối chiếu cùng giới hạn đo nằm trong `BENCHMARK-ADGUARD.md`; nguồn chính thức ghim phiên bản nằm trong `ADGUARD-COMPARISON-SOURCES.md`.

## Nạp chạy ngay

1. Mở `chrome://extensions`, `edge://extensions` hoặc `brave://extensions`.
2. Bật **Developer mode / Chế độ dành cho nhà phát triển**.
3. Chọn **Load unpacked / Tải tiện ích đã giải nén**.
4. Chọn thư mục **`Safora/dist`** trong workspace, không chọn `src`.
5. Ghim **Safora**, rồi tải lại những tab website đang mở.
6. Mở popup trên một trang HTTP/HTTPS. Ads, Privacy và Việt Nam bật mặc định; Phiền nhiễu tắt mặc định.
7. Sau mỗi lần build mới, tải lại extension trên trang Extensions và tải lại website.

Trình duyệt hạn chế extension trên trang nội bộ, cửa hàng extension, một số PDF viewer và trang đặc quyền. Picker chỉ chạy trong trang được phép. Brave Shields hoặc extension khác có thể chặn request trước REA; bộ đếm chỉ phản ánh sự kiện của chính REA.

Phạm vi bảo vệ gồm **mọi website HTTP/HTTPS được trình duyệt cấp quyền**, cả khung chính và iframe. Phạm vi này đã có trước 1.5 và tiếp tục được giữ nguyên; lớp bổ sung riêng cho YouTube không giới hạn engine vào YouTube. Ads, Privacy và Việt Nam bật mặc định để chặn mạng, tracker và phần tử theo các quy tắc phù hợp từng website. Có thể bật thêm Phiền nhiễu trong Bộ lọc để xử lý cookie notice, popup, widget và các nội dung liên quan. Quyền truy cập toàn web không có nghĩa mọi quảng cáo trên mọi trang đều đã được chặn.

Sau khi đổi bảo vệ toàn cục, nhóm bộ lọc, danh sách trắng hoặc quy tắc cá nhân, **tải lại website** để áp dụng đầy đủ. Mạng được cấu hình lại trước khi lưu thành công, nhưng CSS/script đã tiêm và tác động JavaScript có thể tồn tại đến khi document được tải lại. Nút bật/tắt theo website trong popup tự tải lại tab. Picker ẩn phần tử đã chọn ngay bằng CSS cục bộ, lưu quy tắc và để engine áp dụng cho các lần tải tiếp theo.

## Khi Thống kê báo “Lệnh không được hỗ trợ”

Đây là lỗi giao tiếp với phần xử lý, không phải biểu đồ chưa có số liệu. Trường hợp thường gặp là đã build file mới nhưng service worker của bản cũ vẫn chạy. Mở `chrome://extensions` (Edge/Brave dùng trang tương ứng), tìm đúng Safora và bấm biểu tượng **Tải lại**, rồi mở lại popup. Nếu có nhiều bản, kiểm tra đường dẫn bản được bật là `Adblock/Safora/dist`. Không cần xóa tiện ích hoặc xóa dữ liệu.

Popup mới có nút **Tải lại Safora** chỉ khi nhận đúng lỗi lệnh thống kê chưa được hỗ trợ; nút gọi API tải lại chính extension. Khi chưa ghi nhận lượt chặn, biểu đồ hiện 0 và thông báo chưa có lượt chặn. Không thay lỗi giao tiếp bằng số 0 giả.

## Build và kiểm tra

Yêu cầu Node.js 22.23.5+, 24.22.1+ hoặc 26.12.1+, cùng npm. Phiên bản Node dùng để build nằm trong `.nvmrc`. Từ thư mục `Safora`:

```sh
npm ci
npm run build
npm test
npm run test:browser
npm run test:all-web
npm run test:statistics
```

Build chạy TypeScript strict, Oxlint, Rolldown và kiểm tra manifest/CSP/assets/rulesets. Đầu ra là `Safora/dist`. Không cần MCP, tài khoản, máy chủ hay công cụ phân tích binary. Build lấy snapshot từ package trong lockfile, không tự lấy bộ lọc mới nhất trên mạng.

Test trình duyệt dùng `playwright-core` và Chromium hỗ trợ nạp extension. Có thể đặt `CHROMIUM_PATH` trỏ tới executable Chromium trước khi chạy `test:browser`. Test tạo hồ sơ tạm và fixture HTTP cục bộ rồi dọn hồ sơ. Báo cáo/ảnh ở `Safora/test-results/`, không commit. Kết quả thực sự đã chạy nằm trong [VERIFICATION.md](VERIFICATION.md); hướng dẫn nạp Edge/Brave không phải bằng chứng đã kiểm thử hai trình duyệt đó.

Để chạy đối chiếu riêng bộ Việt Nam, giữ bản `dist` 1.8.0 trước khi nâng cấp rồi dùng `npm run test:vietnam -- --baseline /duong-dan/dist-1.8.0 --performance-trials 0`. Runner so cùng cấu trúc trang/URL trên hai bản, kiểm nội dung hợp lệ, ngoại lệ và giữ nguyên nguồn bộ lọc nền; thêm `--performance-only --performance-trials 3` để đo riêng tài nguyên của renderer. Chi tiết và kết quả ở [VIETNAM-1.9.md](VIETNAM-1.9.md).

Đối chiếu thay đổi 1.12: `npm run test:web-expansion -- --baseline /duong-dan/dist-1.11.0`. Đo riêng hiệu năng cùng nội dung đã lọc: `npm run test:optimization-performance -- --baseline /duong-dan/dist-1.11.0 --trials 3`. Báo cáo là `test-results/web-expansion-report.json` và `test-results/optimization-performance-report.json`.

Đối chiếu bộ Safora Web với bản 1.10 đã lưu: `npm run test:web-coverage -- --baseline /duong-dan/dist-1.10.0`. Đo CPU/RAM riêng sau khi các test khác đã dừng: `npm run test:web-performance -- --baseline /duong-dan/dist-1.10.0 --trials 3`. Hai runner kiểm checksum bản dựng; báo cáo lần lượt là `test-results/web-coverage-report.json` và `test-results/web-performance-report.json`. HTTPS dùng chứng chỉ tự ký chỉ trong hồ sơ kiểm thử cục bộ.

`test:all-web` kiểm tra các website mô phỏng báo tiếng Việt, cửa hàng, diễn đàn SPA, video ngoài YouTube và iframe khác nguồn. Kịch bản dùng quy tắc mạng tĩnh đóng gói của Ads/Privacy/Việt Nam cùng CSS, Extended CSS và quy tắc cá nhân, kiểm tra nội dung thường, bật/tắt và danh sách trắng; ghi báo cáo `test-results/all-web-browser-report.json` kèm phiên bản/SHA-256 bản build. Đây là kiểm thử cơ chế trên fixture có kiểm soát, không phải phép đo tỷ lệ chặn trên toàn bộ Internet.

## Nhận diện và thư mục trong 1.5.2

Tên hiển thị là **Safora**, giao diện sáng/tối dùng đỏ `#dc354b`. Logo chữ S trong `public/icons/safora.svg` là nguồn duy nhất để build các icon trình duyệt 16/32/48/128 px. Bộ chọn phần tử và badge cũng dùng màu đỏ.

Toàn bộ mã nguồn, cấu hình, thư viện, bộ lọc, tài liệu và build nằm trong `Safora/`; build không cần đọc tệp bên thư mục REA. Giấy phép GPL có tại `LICENSE`, thông báo MIT gốc giữ trong `licenses/REA-MIT.txt`. Các npm script mở rộng trước đây được gỡ khỏi REA; chạy lệnh trực tiếp trong Safora.

Nếu trước đây đã nạp tiện ích từ `rea/browser-extension/dist`, hãy tắt bản nạp cũ rồi dùng **Load unpacked** trỏ tới `Safora/dist`. Đường dẫn nạp đã đổi; trình duyệt có thể coi đây là một bản cài riêng.

## Thống kê theo ngày trong 1.6.0

Mở popup → **Thống kê** để xem biểu đồ và tổng trong 7 hoặc 30 ngày, có thể chọn Tất cả, Quảng cáo, Theo dõi, Phiền nhiễu, Bộ lọc Việt Nam hoặc Quy tắc bổ sung. Phân loại theo ruleset thực sự chặn request, mỗi sự kiện thuộc đúng một nhóm; một tracker bị bộ lọc Việt Nam chặn sẽ được tính vào Việt Nam. Quick fixes và quy tắc động thuộc Quy tắc bổ sung. Không tự đoán nhóm CDN hay cộng các lần ẩn CSS/prune dữ liệu video vào request mạng.

Lưu tối đa **30 ngày** số tổng hợp trên thiết bị, chỉ có ngày và năm số đếm, không có URL/hostname/lịch sử website. Thống kê hoạt động khi nhật ký tắt. Tổng tích lũy cũ vẫn giữ; lịch sử biểu đồ bắt đầu từ lần đầu chạy 1.6.0, phần thời gian trước đó hiển thị chưa thu thập. Số 0 sau thời điểm này nghĩa là không ghi nhận lượt chặn trong ngày đó. Cả ngày hôm nay được tính trong khoảng chọn.

Không thêm thư viện biểu đồ, observer DOM, polling hay timer chạy rỗi. Dữ liệu ngày được ghi cùng lần gộp tổng hiện có, khoảng một giây khi phát sinh lượt chặn; biểu đồ SVG chỉ dựng khi mở tab Thống kê. Đổi nhóm/khoảng ngày dùng bản dữ liệu đã lấy trong popup. Bản unpacked cung cấp số request chính xác; nếu trình duyệt không cung cấp debug feedback, tab hiển thị thông báo không có số liệu.

## Giao diện khách hàng trong 1.5.1

Popup giữ tên miền, trạng thái/nút bảo vệ, lượt chặn khi có số liệu chính xác, chọn phần tử và cài đặt. Bỏ các hướng dẫn nạp thử, số cosmetic chưa đo và lối tắt nhật ký. Trang cài đặt chính giữ bộ lọc, website ngoại lệ, quyền riêng tư và giao diện. Quy tắc cá nhân, scriptlet cá nhân và nhật ký nằm trong mục **Nâng cao** đóng mặc định; liên kết trực tiếp đến các mục đó tự mở nhóm điều hướng.

Bỏ bảng engine/ID/phiên bản nguồn/số quy tắc/SHA khỏi giao diện thông thường. Cảnh báo bảo vệ và lỗi cập nhật vẫn hiển thị thông báo dễ hiểu; nguyên nhân chi tiết có thể mở khi cần. Nguồn và giấy phép vẫn có trong **Quyền riêng tư → Giới thiệu và giấy phép**. Phiên bản tiện ích nằm ở chân trang cài đặt. Lõi lọc và bộ lọc được giữ từ 1.5.0; số đo hiệu năng 1.5.0 trong tài liệu không được coi là phép đo mới cho 1.5.1.

## Chế độ nhẹ trong 1.5.0

Nhật ký và phép đo số phần tử đã ẩn tắt mặc định. Bộ lọc đầy đủ và bộ đếm request mạng vẫn hoạt động; popup hiển thị `—` cho phép đo phần tử chưa bật. Chỉ bật Nhật ký khi cần kiểm tra lỗi, rồi tải lại website để bắt đầu đo. Sau khi tắt, tải lại các trang đã đo để dừng phép đo cũ. Tùy chọn này giúp tránh quét toàn bộ DOM chỉ để thu thập số liệu.

Bản 1.5 chỉ kiểm tra quyền cho picker riêng khi người dùng mở công cụ. Trang duyệt thông thường không gửi yêu cầu `contentConfig` riêng hoặc đăng ký nhận mọi thay đổi cài đặt; native engine vẫn hoạt động trên mọi khung trang. Picker/CSS tạm đang dùng được dọn khi tắt bảo vệ hoặc đưa trang hiện tại vào danh sách trắng. Thay đổi này loại một lượt message và hai lần đọc API trình duyệt trên mỗi lần tải trang chính không dùng picker.

Bản 1.5 còn thay cách lưu `RulesHashMap` của metadata tĩnh của converter đã khóa bằng bảng số gọn và chỉ tạo đối tượng khi tra cứu. Giữ đủ **202.917 nhóm hash và 212.239 nguồn quy tắc** trong mười danh sách, cùng tra cứu, thứ tự, sửa dữ liệu và serialize; kiểm thử đối chiếu với thư viện gốc kiểm tra từng hash/nguồn. Build chỉ áp dụng adapter cho đúng converter 2.0.0 và SHA-256 module đã kiểm tra, đồng thời ghi provenance trong `dist/build-adapters.json`.

Phép đo Node tách riêng phần metadata này ghi nhận bộ nhớ giữ lại sau GC từ **28,45 MiB xuống 5,65 MiB**, giảm **22,79 MiB (80,1%)**. Đổi lại, lần dựng lạnh có CPU trung vị khoảng **279 → 410 ms** và thời gian **185 → 346 ms**. Đây không phải mức giảm RAM của toàn extension hoặc kết quả tốc độ duyệt web; khởi tạo có thêm chi phí sắp xếp.

Các tối ưu đã có từ 1.4 tiếp tục được giữ: chỉ mục block nhị phân, gộp cập nhật thống kê/badge khoảng một giây, giảm dữ liệu gửi tới UI và xử lý thừa của picker/YouTube. Bản 1.5 giữ nguyên **205.304 quy tắc mạng**, cosmetic/scriptlet và ngoại lệ website. Kết quả đo trình duyệt có đối chứng, cách tái lập và giới hạn ở [PERFORMANCE.md](PERFORMANCE.md); kết quả kiểm tra thực chạy ở [VERIFICATION.md](VERIFICATION.md). Không suy dung lượng tệp hoặc metadata thành RAM toàn bộ, hay cam kết mọi trang nhanh hơn khi không cài extension.

## Bảo vệ YouTube trong 1.3.0

Ngoài các quy tắc YouTube của AdGuard Base, extension đóng gói lớp xử lý dữ liệu khởi tạo chạy trước script đầu trang. Nó bảo vệ `ytInitialPlayerResponse.adPlacements`, `adSlots`, `playerAds` và `playerResponse.adPlacements`. Bản 1.3.0 bổ sung xử lý các phản hồi player được yêu cầu trước khi engine chính khởi động, kể cả endpoint không có query và phản hồi dạng mảng. Engine AdGuard tiếp tục sở hữu chặn mạng, scriptlet đầy đủ và phục hồi phát video/SSAP.

Lớp mới xử lý `Response.json()`/`text()` và JSON/text XHR trên endpoint cùng nguồn `/youtubei/vN/player` và `/youtubei/vN/reel/reel_watch_sequence`. Player chỉ bỏ ba trường `adPlacements`, `adSlots`, `playerAds` tại các vị trí đã xác định. Với Shorts, chỉ loại entry có `command.reelWatchEndpoint.adClientParams.isAd` bằng `true` hoặc `1`, kể cả trong `reelWatchSequenceResponse.entries`. Không quét đệ quy mọi JSON, không thay proxy `fetch` hoặc chặn toàn bộ `googlevideo.com`.

Một bộ quy tắc tương thích đóng gói riêng thay đúng quy tắc Shorts cũ vốn kiểm tra sự tồn tại của cờ. Quy tắc thay thế dùng so sánh kiểu/giá trị của scriptlet AdGuard, giữ mục có `false`, `0` hoặc không có cờ. Bộ này đi cùng nhóm Quảng cáo; ngoại lệ nội bộ được tách khỏi quy tắc cá nhân để không tự tắt bảo vệ khởi động sớm.

Lớp này tự bật cùng **Bộ lọc → Chặn quảng cáo** trên khung chính của `youtube.com`, `www.youtube.com` và `m.youtube.com`. Tắt bảo vệ, tắt nhóm quảng cáo hoặc thêm hostname vào danh sách trắng sẽ cập nhật đăng ký của trình duyệt; tải lại trang để khôi phục document đang mở. Ngoại lệ JS/document có thể tác động YouTube sẽ tạm ngưng lớp khởi động sớm để giữ ý định của quy tắc. Các ngoại lệ có hostname rõ ràng thuộc trang khác không làm mất lớp này.

Mã thực thi được đóng gói và đăng ký bằng API trình duyệt ở `MAIN`/`document_start`, giữ đăng ký qua lần mở lại trình duyệt. Phạm vi mới chỉ gồm khung chính; Music, TV và iframe vẫn do engine AdGuard hiện có xử lý. Dữ liệu video, `streamingData`, playability và SSAP được giữ nguyên. Endpoint cấp phép DRM, phản hồi nhị phân và đọc body trực tiếp qua stream không thuộc lớp bổ sung. Text quá 2 Mi ký tự hoặc mảng quá 512 phần tử được giữ nguyên; native engine tiếp tục xử lý. Không cần thêm quyền ngoài `scripting` đã có.

Kiểm thử cơ chế YouTube bằng `npm run test:youtube` và `npm run test:youtube:responses` từ thư mục Safora cho phản hồi sớm. Kịch bản dùng trang mô phỏng cục bộ để kiểm tra script đầu trang, SPA, fetch/XHR, allowlist, bật/tắt và khởi động lạnh. Kết quả YouTube công khai và giới hạn của phép thử được ghi riêng trong [VERIFICATION.md](VERIFICATION.md); không suy ra chặn mọi quảng cáo chỉ từ một video không hiện quảng cáo. [YOUTUBE-RESEARCH.md](YOUTUBE-RESEARCH.md) lưu nguồn và nguyên nhân cuộc đua thời điểm thực thi; [YOUTUBE-HARDENING.md](YOUTUBE-HARDENING.md) đối chiếu các cấu trúc player/Shorts với nguồn duy trì.

## Engine và bộ lọc đóng gói

Snapshot `@adguard/dnr-rulesets@7.0.20261215195542` cung cấp **236.109 quy tắc mạng DNR** và **130.547 dòng quy tắc cosmetic/script trong nguồn**, thuộc 14 danh sách:

| Nhóm | ID | Danh sách | Quy tắc mạng |
|---|---:|---|---:|
| Quảng cáo | 2 | AdGuard Base | 78.374 |
| Quảng cáo | 90002 | Safora Web | 2 |
| Quyền riêng tư | 3 | AdGuard Tracking Protection | 140.844 |
| Quyền riêng tư | 17 | AdGuard URL Tracking | 2.706 |
| Bảo mật | 90003 | uBlock Badware risks | 4.660 |
| Bảo mật | 90004 | URLhaus | 1.800 |
| Phiền nhiễu | 4 | AdGuard Social Media | 629 |
| Phiền nhiễu | 18 | AdGuard Cookie Notices | 2.935 |
| Phiền nhiễu | 19 | AdGuard Popups | 2.200 |
| Phiền nhiễu | 20 | AdGuard Mobile App Banners | 160 |
| Phiền nhiễu | 21 | AdGuard Other Annoyances | 554 |
| Phiền nhiễu | 22 | AdGuard Widgets | 865 |
| Việt Nam | 214 | ABPVN List | 378 |
| Việt Nam | 90001 | Safora Việt Nam | 2 |

Bản 1.9 bổ sung danh sách riêng **90001 — Safora Việt Nam**. Các bản sau thêm **90002 — Safora Web**, **90003 — uBlock Badware risks** và **90004 — URLhaus**. Snapshot hiện tại giữ nguyên source map, audit và giấy phép của từng nguồn.

Số đóng gói không phải số quy tắc khớp trên một trang, số quảng cáo duy nhất hay điểm benchmark. Các dòng cosmetic/script gồm ngoại lệ và quy tắc có phạm vi tên miền. Mặc định có 228.766 quy tắc mạng; bật Phiền nhiễu thêm các danh sách còn lại, tùy quota trình duyệt. Phiên bản/ngày upstream/SHA-256 từng nguồn nằm trong `dist/filter-snapshot.json`; giao diện Bộ lọc giữ bốn công tắc nhóm bảo vệ.

TsWebExtension sở hữu lọc mạng, allowlist, chuyển cú pháp, CSS/Extended CSS, scriptlet và redirect. Tài nguyên thực thi nằm trong bản build; không cần quyền `userScripts`. DNR tiếp tục lọc khi service worker ngủ. Số static rules khả dụng còn phụ thuộc quota dùng chung với extension khác; lỗi/giới hạn engine được báo thay vì xem việc thiếu quy tắc là thành công.

## Hai đường cập nhật

**AdGuard/ABPVN và scriptlet đầy đủ cập nhật cùng bản extension.** Người bảo trì chọn phiên bản `@adguard/dnr-rulesets` mới đã kiểm tra, cập nhật pin chính xác và lockfile, chạy build/kiểm thử, rồi tải lại extension và website. Nếu đổi engine/converter, cần kiểm tra metadata/source map/tài nguyên script tương ứng. Nút kiểm tra cập nhật không thay thế static ruleset đóng gói.

**Subscription Quick fixes tự cập nhật từ [nguồn chính thức uBlock Origin/uAssets](https://github.com/uBlockOrigin/uAssets/blob/master/filters/quick-fixes.txt).** Đây là nguồn riêng, không phải Quick Fixes AdGuard cũ đã ngừng duy trì. Extension kiểm tra khi khởi động và qua alarm mỗi giờ; `Expires` quyết định lần tải tiếp theo, giới hạn 1–24 giờ, hiện nguồn khai báo 8 giờ. Có nút kiểm tra ngay. Alarm có thể trễ khi trình duyệt hoặc thiết bị ngủ.

Chỉ tải một URL HTTPS cố định, không gửi cookie/referrer/lịch sử/log/allowlist/user rules. Mỗi lần giới hạn 20 giây, 1 MiB và 10.000 dòng; kiểm tra UTF-8, tiêu đề, AST, ETag/Last-Modified và SHA-256. Không theo redirect hoặc include nguồn khác. SHA-256 nhận diện nội dung/phát hiện hỏng bản lưu; **đây không phải chữ ký số của tác giả**.

Chỉ tập con mạng/CSS được chuyển vào engine. Bộ tiền xử lý cục bộ đánh giá điều kiện theo môi trường Chromium MV3 trước khi kiểm tra AST, chuyển chỉ thị và nhánh không hoạt động thành comment giữ offset. Biến môi trường hoặc chỉ thị không hỗ trợ làm candidate bị từ chối. Mọi scriptlet từ xa, HTML filtering, thay body phản hồi và quy tắc không tương thích native/MV3 bị loại nguyên dòng, có số lượng/cảnh báo. Quy tắc được chuyển qua parser AdGuard và bộ kiểm tra DNR; không gỡ modifier để mở rộng phạm vi; JavaScript tùy ý hoặc cú pháp lỗi trong nhánh hoạt động cũng làm candidate bị từ chối. Khi tải/cấu hình lỗi, giữ bản đã xác nhận; khi commit sau apply lỗi, gọi khôi phục engine. Không âm thầm cắt bớt để vừa quota. Chưa tải Quick fixes lần đầu vẫn có static filters đóng gói bảo vệ offline. Quick fixes được áp dụng cùng nhóm Quảng cáo; tắt nhóm này dừng phần subscription trong engine.

`ruleCount` là dòng nguồn được chấp nhận sau tiền xử lý và kiểm tra tương thích, trước khi engine tạo DNR; `skippedRules` báo phần bị loại bởi chính sách mạng/CSS, không phải số DNR hay số request chặn. Các số này thay đổi theo nguồn và được trình bày trong trang Bộ lọc. Kết quả apply engine thực tế xem [VERIFICATION.md](VERIFICATION.md).

## Quy tắc cá nhân và picker

Editor dùng parser/engine AdGuard thay compiler ABP tối giản. Quy tắc hợp lệ còn phải chuyển được sang khả năng MV3; lỗi chuyển đổi/quota từ chối cấu hình và cố khôi phục bản trước.

```text
! Chặn hostname và tên miền con
||ads.example.com^
! Miễn một script cần thiết
@@||ads.example.com/essential.js$script
! Tracker bên thứ ba, có phạm vi tên miền
||tracker.example.com^$third-party,domain=example.com|~account.example.com
! Ẩn phần tử và ngoại lệ selector
example.com##.banner-ads
account.example.com#@#.banner-ads
! Xóa tham số theo dõi theo cú pháp AdGuard
||example.com^$removeparam=utm_source
```

Regex/modifier/Extended CSS theo hỗ trợ của thư viện và Chrome MV3; không tuyên bố mọi cú pháp AdGuard/uBO chuyển được. JS tùy ý bị từ chối. Scriptlet cá nhân chỉ dùng đường thực thi đã đóng gói; tên hợp lệ không bảo đảm một body/đối số mới được phép chạy. Tùy chọn Scriptlet trong Quyền riêng tư chỉ kiểm soát scriptlet cá nhân, không tắt riêng scriptlet tích hợp của bộ lọc. Muốn dừng toàn bộ, dùng bảo vệ toàn cục/allowlist rồi tải lại trang.

User rules tối đa 250.000 ký tự/5.000 dòng; allowlist tối đa 1.000 miền. DNR động có quota 30.000 tổng rules, trong đó tối đa 5.000 unsafe rules và 1.000 regex trên Chrome hỗ trợ; user rules, allowlist và fixes chia sẻ quota. Picker có highlight, chỉnh/xem trước selector, Escape/hủy/lưu. CSS ngoài không xuyên closed shadow DOM; picker không chọn phần tử bên trong iframe từ trang cha.

## Thống kê, quyền và dữ liệu

Bản **Load unpacked** nhận `onRuleMatchedDebug`, chỉ đếm action `block` của Safora; không cộng allow, redirect, DOM hoặc request do extension khác chặn. Badge/tab đặt lại theo top navigation; tổng mạng lưu local. Số theo ngày giữ tối đa 30 ngày và bắt đầu ghi từ 1.6.0, tổng cũ không được chia ngược thành lịch sử. Cosmetic là sự kiện áp dụng phần tử do engine báo, không chứng minh số quảng cáo duy nhất. Bản đóng gói thiếu feedback báo không có số mạng chính xác thay vì tạo số giả.

Nhật ký mặc định tắt, tối đa 500 sự kiện phiên; query/fragment URL mạng được bỏ trước khi lưu. Đường dẫn/quy tắc vẫn có thể chứa dữ liệu riêng tư. Tắt log xóa dữ liệu phiên. Phép đo cosmetic chỉ hoạt động cùng nhật ký và không được coi là số đo đầy đủ khi đang tắt. Cài đặt, user rules, allowlist, snapshot fixes, tổng mạng và số tổng hợp theo ngày ở trên thiết bị. Thống kê theo ngày không chứa URL và chỉ giao diện extension được đọc. Gộp ghi khoảng một giây; kill/crash trước khi ghi có thể mất sự kiện. Không tài khoản, telemetry hay đồng bộ đám mây.

| Quyền | Mục đích |
|---|---|
| `declarativeNetRequest` | Lọc mạng và ngoại lệ |
| `declarativeNetRequestFeedback` | Debug feedback của bản unpacked |
| `storage`, `tabs`, `webNavigation` | Cài đặt, tab/document và điều hướng |
| `scripting` và host HTTP/HTTPS | CSS/script đóng gói, lọc theo website và picker |
| `webRequest`, `cookies`, `privacy` | Các API cần cho vòng đời request và khả năng engine |
| `alarms` | Kiểm tra cập nhật mà không giữ worker thức |

`stealthModeEnabled:false`: bản tích hợp không tự bật tự hủy cookie, thay referrer, DNT hoặc chặn WebRTC qua Stealth mode. Quyền `cookies`/`privacy` không đồng nghĩa các chức năng đó bật. Ẩn banner cookie không chứng minh đã từ chối cookie hoặc đồng ý thay người dùng. Đây không phải VPN, không ẩn IP. Trình duyệt quản lý site-access; thu hồi quyền có thể dừng cosmetic/picker.

## Giấy phép và giới hạn

Phần extension tích hợp mã AdGuard GPL được phát hành theo **GPL-3.0**; MIT của REA gốc giữ nguyên. Build giữ dependency/source notices trong `dist/licenses/`, cùng attribution/nội dung nguồn trong metadata. Khi phân phối build cần cung cấp source tương ứng và tuân thủ giấy phép của từng thành phần.

Nguồn: [TsWebExtension](https://github.com/AdguardTeam/tsurlfilter/tree/master/packages/tswebextension), [AdGuard Filters và giấy phép](https://github.com/AdguardTeam/AdguardFilters/blob/master/LICENSE), [ABPVN và giấy phép](https://github.com/abpvn/abpvn/blob/master/LICENSE), [uAssets và giấy phép](https://github.com/uBlockOrigin/uAssets/blob/master/LICENSE). Không dùng logo AdGuard làm nhận diện sản phẩm.

Quảng cáo cùng luồng video, YouTube thay đổi, anti-adblock và khác biệt website/tài khoản/vùng vẫn cần kiểm chứng theo kịch bản. Không bảo đảm chặn mọi quảng cáo YouTube hay ngang AdGuard ở mọi tình huống. Benchmark CPU/RAM hiện dùng fixture có đối chứng; chưa đại diện mọi website/video thực tế. Nếu trang lỗi, tắt nhóm liên quan, thêm ngoại lệ hoặc allowlist rồi tải lại.

Đọc thêm: [Kiến trúc/khảo sát REA](ARCHITECTURE.md), [Kiểm chứng](VERIFICATION.md), [audit dependency và advisory build còn lại](DEPENDENCY-AUDIT.md), [Chrome DNR](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest), [Load unpacked của Chrome](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked).
