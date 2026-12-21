# Nguồn đối chiếu uBO Lite cho Safora

Ngày kiểm tra: 26/10/2026. Đây là quyết định nguồn và khả năng tương thích; kết quả thực thi, kiểm thử và hiệu năng nằm trong báo cáo phát hành. Không suy ra chất lượng chặn từ số quy tắc.

## Bản tham chiếu đã khóa

Bản ổn định được GitHub đánh dấu **Latest** là **uBO Lite 2026.1021.1354**, phát hành 21/10/2026, commit `5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85`. Đã tải ZIP Chromium chính thức, kiểm tra SHA-256 trùng digest công bố, kiểm tra ZIP và giải nén để đối chiếu. [Phát hành](https://github.com/uBlockOrigin/uBOL-home/releases/tag/2026.1021.1354) · [Tệp phát hành và digest](https://github.com/uBlockOrigin/uBOL-home/releases/expanded_assets/2026.1021.1354)

- ZIP: `/private/tmp/safora-ubol-reference/uBOLite_2026.1021.1354.chromium.zip`.
- Thư mục nạp thử: `/private/tmp/safora-ubol-reference/chromium`.
- SHA-256: `0ff92d3e33437e0fa389a16a3d4c3a486fbda08e33114e07859db1f58d789d0b`.
- Hồ sơ nguồn: `/private/tmp/safora-ubol-reference/source-provenance.json`.

ZIP có quy tắc đã biên dịch; không chứa bản chụp nguyên liệu lọc thô. Quá trình dựng chính thức tải danh sách từ máy chủ rồi cache chúng. Vì vậy hai nguồn dưới đây được khóa riêng, **không giả định giống nguyên liệu của bản tham chiếu**. [Hướng dẫn dựng chính thức](https://github.com/gorhill/uBlock/tree/master/platform/mv3#how-to-build-mv3-ubo-lite)

## Hai nguồn được chọn

| Nguồn | Bản chụp dùng cho Safora | Dữ liệu, giấy phép |
|---|---|---|
| uBlock filters – Badware risks | uAssets commit `651b917a3f7185db80d66412f019a1106c6bc13d`, 25/10/2026 14:56:22 UTC | `badware.txt`: 277.883 byte, 7.192 dòng vật lý; GPL-3.0, giữ tệp LICENSE và chú thích nguồn |
| Malicious URL Blocklist | HOSTS, header Updated `2026-10-26T00:10:08Z` | 53.342 byte, 1.806 dòng vật lý gồm 1.800 dòng host; dự án ghi CC0 và MIT; dữ liệu URLhaus CC0 |

Badware lấy từ [đường dẫn cố định theo commit](https://raw.githubusercontent.com/uBlockOrigin/uAssets/651b917a3f7185db80d66412f019a1106c6bc13d/filters/badware.txt), kèm [LICENSE cùng commit](https://github.com/uBlockOrigin/uAssets/blob/651b917a3f7185db80d66412f019a1106c6bc13d/LICENSE). File chứa điều kiện nền tảng, ngoại lệ, mạng, cosmetic và scriptlet; không được coi mọi dòng là một quy tắc mạng.

Nguồn URLhaus là [HOSTS chính thức](https://malware-filter.gitlab.io/malware-filter/urlhaus-filter-hosts.txt), đúng định dạng được [cấu hình dựng uBOL](https://github.com/gorhill/uBlock/blob/527a05c7af552a669fa2f51c29d5c7a214da7a2c/platform/mv3/rulesets.json) chọn. Không thay bằng biến thể URL-path hoặc “online” rồi gọi là cùng bộ lọc. [README và giấy phép](https://gitlab.com/malware-filter/urlhaus-filter#license) · [MIT](https://gitlab.com/malware-filter/urlhaus-filter/-/raw/main/LICENSE) · [CC0](https://gitlab.com/malware-filter/urlhaus-filter/-/raw/main/LICENSE-CC0.md)

SHA-256 nguyên liệu:

```text
badware.txt              1cb48da7902ca81f740da8394c4ab1eff804e661991b234841b014d3516cc213
urlhaus-filter-hosts.txt f4cb9c2c43ba2c6d37e7e2a27c9eaab8bd6b4c6e772e8656902ebfdc9f99e630
```

Bản tải và ba tệp giấy phép nằm tại `/private/tmp/safora-ubol-reference/sources/`. Đây là snapshot có checksum, không phải cơ chế tải lại URL biến động khi người dùng mở tiện ích.

## Đối chiếu và quyết định bổ sung

Safora 1.13.0 trước thay đổi có các nguồn dưới đây theo `dist/filter-snapshot.json` và bản đối chiếu đã lưu. “Trùng mục tiêu” không đồng nghĩa cùng byte hoặc cùng hành vi; chưa có tỷ lệ giao nhau đầy đủ giữa các danh sách.

| Safora hiện có | Đối ứng uBOL | Quyết định |
|---|---|---|
| AdGuard Base 2; Safora Web 90002 | EasyList; uBlock Ads/Privacy/Unbreak/Quick fixes | Giữ nền hiện có. Chưa có bằng chứng thiếu cụ thể để nhập nguyên bộ bổ sung; cần kiểm tra từng lỗi thực tế và ngoại lệ liên quan. |
| AdGuard Tracking Protection 3 | EasyPrivacy; Peter Lowe; uBlock Privacy | Trùng mục tiêu chống theo dõi; không tuyên bố tương đương, không cộng số lượng làm độ phủ. |
| AdGuard URL Tracking 17 | AdGuard/uBO URL Tracking Protection | Cùng mục tiêu loại tham số theo dõi; tránh thêm nguồn tương tự khi chưa kiểm tra tương tác. |
| ABPVN 214; Safora Việt Nam 90001 | `vie-1` ABPVN | Giữ ABPVN. Khác thời điểm/biến thể biên dịch nên số lượng có thể khác. |
| AdGuard Social 4, Cookie18, Popups19, Mobile banners20, Other21, Widgets22 | Các nhóm annoyances tương ứng | Không tự thêm danh sách phiền nhiễu hoặc khu vực mới. |
| Chưa có danh sách bảo mật riêng | Badware risks; Malicious URL Blocklist | Bổ sung mạng có kiểm soát thành 90003/90004; đo phần tăng thêm và chặn nhầm. |

Định danh, thành phần và mặc định của uBOL được đối chiếu ở [cấu hình nguồn](https://github.com/gorhill/uBlock/blob/527a05c7af552a669fa2f51c29d5c7a214da7a2c/platform/mv3/rulesets.json). Khuyến nghị không nhập toàn bộ Ads/Privacy là quyết định kỹ thuật dựa trên sự chồng lấn mục tiêu, không phải kết quả benchmark.

Đã đối chiếu văn bản nguồn trong metadata của 12 ruleset Safora trước nâng cấp: **33 dòng Badware trùng nguyên văn** (32 trong AdGuard Base, 1 trong Tracking Protection), trên 4.995 dòng quy tắc duy nhất của snapshot Badware. Trong 1.800 host URLhaus, **1 host** có dạng nguồn `||host^`, `||host^$all`, `||host^$document` hoặc `||host^$doc` trong AdGuard Base; các bộ còn lại không có đối sánh dạng này. Chỉ trim khoảng trắng, không tính comment/header, chưa đánh giá nhánh điều kiện và có cả cosmetic. Đây là bằng chứng trùng văn bản/đích; không phải tỷ lệ trùng hành vi, không chứng minh mọi dòng còn lại tăng độ phủ. Phạm vi rộng hơn, alias, ngoại lệ và converter có thể làm hai dòng khác nhau cùng tác dụng. Hồ sơ phép đếm: `/private/tmp/safora-ubol-reference/source-overlap.json`.

## Đọc đúng số lượng

Các số dưới đây thuộc **uBOL tham chiếu**, không phải đầu ra Safora. Cột mạng lấy `filters.total`; cột DNR lấy `rules.total` (plain + regex). Strict-block và CSS được thống kê riêng, không cộng thành “số quảng cáo chặn được”. [Metadata cố định của bản phát hành](https://raw.githubusercontent.com/uBlockOrigin/uBOL-home/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/rulesets/ruleset-details.json)

| uBOL | Mạng đầu vào | DNR sau tối ưu | Strict-block riêng | Mặc định trong metadata |
|---|---:|---:|---:|---|
| Ads, trackers, and more | 10.749 | 5.826 | 50 | Có |
| EasyList | 60.124 | 3.729 | 21 | Có |
| EasyPrivacy | 56.387 | 9.075 | 1 | Có |
| Peter Lowe | 3.572 | 1 | 1 | Có |
| Badware risks | 10.324 | 463 | 1.062 | Có |
| Malicious URL Blocklist | 1.797 | 1 | 1 | Có |
| ABPVN | 433 | 311 | 1 | Không; có thể được chọn theo môi trường/ngôn ngữ |

Một DNR có thể chứa nhiều tên miền. “Đang bật” phải đọc trạng thái trình duyệt sau khi áp dụng, không lấy tổng gói hay mặc định metadata. So sánh phải ghi rõ chế độ, quyền truy cập, danh sách, ngoại lệ và thời điểm snapshot.

## Hợp đồng chuyển đổi

Đề xuất dùng **nguồn thô có khóa phiên bản → bộ chuyển đổi AdGuard đang có**; không ghép JSON biên dịch của uBOL vào engine Safora mà bỏ qua đăng ký nguồn, ID, ngoại lệ và tài nguyên redirect. Mỗi quy tắc bị bỏ phải giữ nguyên bản, vị trí và lý do trong báo cáo. Đây là lựa chọn tích hợp cho kiến trúc Safora, không cam kết hai engine tương đương.

- Phải xử lý `!#if`/`!#else`/`!#endif` theo nền tảng hỗ trợ; không nhập cả hai nhánh. Kiểm tra ngoại lệ, `$badfilter`, độ ưu tiên và trùng lặp trước khi xuất.
- Không bỏ modifier không hỗ trợ rồi giữ phần chặn rộng hơn. Các dạng cần kiểm tra từ snapshot gồm `ipaddress`, `strict3p`, `popup`, `header`, `redirect`, cosmetic/scriptlet. Chỉ nhận phần có thể giữ nghĩa; không tải mã thực thi từ danh sách.
- HOSTS phải được kiểm tra cấu trúc/tên miền, bỏ chú thích đúng cách. Ghi rõ đây là chặn theo host, không phải đánh giá độ an toàn mọi URL. Compiler Safora chuyển host hợp lệ thành `||host^$all` để bao gồm điều hướng như hành vi kết hợp mạng + strict-block của uBOL; phép chuyển đổi này phải xuất hiện trong audit.
- uBOL tách yêu cầu trang chính sang trang cảnh báo strict-block riêng. Safora giữ `$doc`/`$all` khi converter hỗ trợ nhưng chưa có giao diện cảnh báo đó. Luật host Badware không có modifier qua converter AdGuard có thể chỉ chặn tài nguyên con; không tự thêm `$all` vào mọi luật Badware. Cần kiểm tra `main_frame` riêng và không quảng bá đầy đủ tương đương uBOL. [Bộ dựng và tách strict-block chính thức](https://github.com/gorhill/uBlock/blob/527a05c7af552a669fa2f51c29d5c7a214da7a2c/platform/mv3/make-rulesets.js)

## Cập nhật, phục hồi và xác minh

Danh sách tĩnh được đóng gói với phiên bản tiện ích; đổi dữ liệu cần dựng/kiểm thử lại. Trước áp dụng phải kiểm tra checksum, JSON/schema, ID, regex và quota còn lại; không chỉ dựa vào một số giới hạn cố định. Khi chuyển đổi hoặc cài ruleset lỗi, giữ bản hoạt động trước và báo rõ nhóm chưa được áp dụng. [API DNR và giới hạn](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest)

Scriptlet cần thiết tiếp tục đóng gói cục bộ, không biến cập nhật bộ lọc thành kênh mã từ xa. [Chính sách Manifest V3](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements)

Kiểm thử bảo mật dùng API so khớp hoặc máy chủ mô phỏng cục bộ, không kết nối host độc hại. Ví dụ từ snapshot: `vlc.de` với `$doc`, `newsharecounts.s3-us-west-2.amazonaws.com/nsc.js` với `$script`, `buzzadnetwork.com` với `$all`, và host URLhaus `02teste.cc`. Dùng cả điều kiện không khớp để phát hiện chặn quá rộng. Kết quả mô phỏng chỉ xác nhận quy tắc/đường tải tương ứng; trang thật, chặn nhầm và CPU/RAM cần báo riêng.
