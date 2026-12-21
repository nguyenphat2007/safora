# AdGuard → Safora 1.15: nguồn, phạm vi và quyết định

Khảo sát ngày 26/10/2026 trên Safora 1.14.0. Tài liệu này ghi bằng chứng nguồn và quyết định tích hợp; số đo và kết quả chạy bản mới thuộc báo cáo phát hành. Không suy ra cải thiện hiệu quả hoặc hiệu năng chỉ từ việc dùng API của AdGuard.

## Bản tham chiếu chính thức

GitHub API `/releases/latest` trả về **v5.5.3.3**, phát hành `2026-09-30T15:48:55Z`, `prerelease:false`, `draft:false`. Tag trỏ đến commit **`cf9a0a15af4b1b6da53ee34032cd958eaa1ff441`**. Chọn asset **chrome-mv3.zip**, không chọn chrome.zip dành cho MV2. [Release](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/tag/v5.5.3.3) · [API chính thức](https://api.github.com/repos/AdguardTeam/AdguardBrowserExtension/releases/latest) · [Commit](https://github.com/AdguardTeam/AdguardBrowserExtension/commit/cf9a0a15af4b1b6da53ee34032cd958eaa1ff441).

Có tag **v5.5.3.5** ngày 13/10/2026 nhưng trang tag chỉ có hai source assets; không có binary Chrome MV3 tương ứng để thay binary đối chứng. Vì vậy tên chính xác trong phép đo là **AdGuard GitHub Latest MV3 5.5.3.3**, không khẳng định đây là bản đang phục vụ trên Chrome Web Store. Không dùng nhánh master làm bản ổn định. [Tag mới hơn](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/tag/v5.5.3.5).

- [Asset chính thức](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/download/v5.5.3.3/chrome-mv3.zip): **29.646.564 byte**, SHA-256 **`628b5da9749cf6b4730cf8ffe28b6afdb2b3e029c1acd918c73d7c4b2e90986e`**. Đã kiểm trùng digest GitHub, kiểm ZIP và giải nén mới; manifest thực là MV3, phiên bản 5.5.3.3. [Digest công bố](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/expanded_assets/v5.5.3.3).
- Archive được tái sử dụng sau kiểm checksum: `/private/tmp/safora-adguard-chrome-mv3-5.5.3.3.zip`.
- Thư mục tham chiếu mới: `/private/tmp/safora-adguard-1.15-reference/chromium`.
- `artifact-provenance.json` cùng thư mục cha ghi SHA-256 của **258 tệp** được giải nén. Metadata release, commit, package nguồn và registry npm cũng được lưu tại đó; tham chiếu không bị sửa mã để chạy nhanh hơn.

## Safora đã dùng nền AdGuard

Đối chiếu `package.json`/`package-lock.json` Safora với [package nguồn đúng tag](https://github.com/AdguardTeam/AdguardBrowserExtension/blob/cf9a0a15af4b1b6da53ee34032cd958eaa1ff441/package.json). Các con số dưới đây là phiên bản thư viện, không phải phiên bản tiện ích hay số lượng quy tắc.

| Thành phần | Safora 1.14 đang khóa | AdGuard v5.5.3.3 khai báo | Quyết định |
|---|---|---|---|
| TsWebExtension | 6.0.1 | 6.0.0 | Giữ engine hiện tại; dùng API sẵn có, không hạ phiên bản hoặc thêm engine thứ hai. |
| TSUrlFilter | 6.0.4 | 6.0.3 | Giữ; parser và matcher đã cùng họ AdGuard. |
| AGTree | 4.3.0 | 4.2.1 | Giữ; dùng kiểm tra cú pháp/phân tích rule ở ranh giới đầu vào. |
| DNR Converter | 2.0.0 | 2.0.0 | Đã cùng phiên bản; không quảng bá việc nhập lại là nâng cấp. |
| Scriptlets | 2.5.1 | 2.5.1 | Giữ scriptlet đóng gói cục bộ; không mở đường mã từ xa. |
| DNR Rulesets | 5.0.20261013160024 | Changelog release ghi 6.0.0 | Kiểm dữ liệu thực, không suy đoán từ nhãn release. Registry npm hiện trả `latest=5.0.20261013160024`, đúng bản Safora đang khóa; không có lý do nâng tự động sang một số phiên bản chưa xác minh. |

Đã đọc registry npm trực tiếp; JSON tại `npm-dnr.json` trong thư mục tham chiếu. [Registry](https://registry.npmjs.org/@adguard%2fdnr-rulesets) · [Trang gói chính thức](https://www.npmjs.com/package/@adguard/dnr-rulesets). Nhãn `latest` là kết quả tại ngày kiểm tra, không cam kết danh sách nguồn được làm mới hằng ngày. Nguồn snapshot, checksum, giấy phép của những danh sách Safora đã có vẫn theo `filter-snapshot.json`, lockfile và [hồ sơ uBOL](UBOL-INTEGRATION-SOURCES.md).

## Ma trận phần có giá trị bổ sung

| Thành phần/tính năng | Safora 1.14 | Phần còn thiếu và lợi ích | Chi phí/phạm vi | Quyết định |
|---|---|---|---|---|
| Nhật ký nguyên nhân DNR | Ghi định danh dạng ruleset:id cho chặn mạng; có nhật ký tùy chọn | Người dùng không biết nội dung rule/danh sách gây chặn nhầm | Tra source map khi người dùng bật chẩn đoán; tăng bộ nhớ/công việc trong chế độ đó | Dùng `IRulesetWithSourceMap.getRulesById()` trên kết quả cấu hình engine; gọi từ sự kiện block `onRuleMatchedDebug` đã có. Không thêm listener `matchedDeclarativeRule` hoặc thu thập ngữ cảnh request mới. |
| Nguồn nhiều rule cho một DNR | Bộ đếm đúng loại block đã có | Một DNR có thể được tạo từ nhiều rule nguồn; không nên hiển thị giả một nguồn duy nhất | Giới hạn độ dài/số dòng hiển thị; không tăng lịch sử đếm khi bổ sung thông tin | Giữ liên hệ với rule thực và nêu nhiều nguồn nếu có; thất bại tra cứu phải có thông tin dự phòng trung thực. |
| Ngày cập nhật từng danh sách | Snapshot build đã lưu trường version/updated; UI chưa giải thích đủ | Phân biệt tuổi dữ liệu với ngày dựng tiện ích và ngày kiểm Quick fixes | Tái sử dụng metadata đóng gói; không tải mạng, không observer | Hiển thị ngày nguồn thật, giữ nhãn chưa biết khi thiếu; không lấy builtAt thay ngày nguồn. |
| Quy tắc cá nhân và chuyển đổi | Parser AdGuard, rollback engine, ngoại lệ và backup đã có | Đã tái hiện công tắc scriptlet làm mất rule mạng chứa marker và bỏ sót cú pháp ABP; nhánh điều kiện cá nhân cùng được áp dụng | Công việc chỉ khi sửa/áp dụng cấu hình, không mỗi request | Phân loại scriptlet bằng AST và áp dụng bộ tiền xử lý Chromium MV3 hiện có trước chuyển đổi; giữ nguyên văn bản đã lưu và vị trí dòng. |
| Bộ quảng cáo/theo dõi/Việt Nam | Base, Tracking Protection, URL Tracking, ABPVN và supplement Safora | Chưa có chứng cứ thiếu cụ thể để chép lại toàn bộ danh sách của extension | Nhập trùng làm tăng độ phức tạp/quota và khó phân tích chặn nhầm | Giữ nguồn đang có; chỉ thêm quy tắc khi có trường hợp và kiểm chứng riêng. |
| Badware/URLhaus | Đã tích hợp ở 1.14, có nhóm riêng | Không phải thiếu mới của lần này | Giữ giới hạn và ngoại lệ đã kiểm chứng | Bảo toàn dữ liệu và công tắc; không ghi lại thành tính năng mới 1.15. |
| Privacy/telemetry của cả ứng dụng AdGuard | Safora giữ stealth tắt, chẩn đoán tắt mặc định | Không cần thiết để giải quyết khoảng trống được chọn | Có thể thêm quyền, thay đổi cookie/referrer, làm hỏng đăng nhập hoặc gửi dữ liệu | Không mang toàn bộ lớp ứng dụng/telemetry/cloud vào Safora. |
| Quản lý subscription tổng quát/User Scripts | Safora giới hạn nguồn Quick fixes và scriptlet đóng gói | Là mở rộng sản phẩm khác, không bắt buộc cho chẩn đoán và độ đúng | Thêm bề mặt tin cậy/quyền/cập nhật | Không bật userScripts hoặc nhận mã thực thi từ xa cho đợt này. |

Các quyết định trong bảng đã có mã triển khai; kết quả build, browser test và đo hiệu năng phải đọc trong báo cáo phát hành, không suy ra từ nghiên cứu nguồn này.

## Nguồn trực tiếp cho nhật ký và metadata

Đã tải và đọc hai tệp tại đúng tag ổn định:

- [`engine-mv3.ts`](https://github.com/AdguardTeam/AdguardBrowserExtension/blob/cf9a0a15af4b1b6da53ee34032cd958eaa1ff441/Extension/src/background/engine/engine-mv3.ts), dòng 313: AdGuard đặt `declarativeLogEnabled` theo việc trang nhật ký đang mở. SHA-256 tệp: `58c6c96f88e6c426f55488c6efc4c83f9ac285ded3ec075ae2fb8ab2a5c8311c`.
- [`services/filtering-log.ts`](https://github.com/AdguardTeam/AdguardBrowserExtension/blob/cf9a0a15af4b1b6da53ee34032cd958eaa1ff441/Extension/src/background/services/filtering-log.ts), dòng 122 và 267: đăng ký sự kiện `MatchedDeclarativeRule`, gắn `declarativeRuleInfo` vào bản ghi có `eventId`. SHA-256: `ae925427ff6e61df32ec1284e8f7ee514f2f0f6b6ddf237e22f261d2ec64c6ca`.

Typings của `@adguard/tswebextension@6.0.1` đang cài xác nhận sự kiện này dành cho unpacked MV3, có `sourceRules` dạng mảng và DNR JSON. Đây là nguồn tham khảo cách gắn quy tắc gốc vào nhật ký, **không phải listener Safora mới bật**.

Triển khai Safora dùng lớp thấp hơn đang sẵn có: `ConfigurationResult.staticFilters` và `dynamicRules.ruleset` triển khai `IRulesetWithSourceMap`; gọi `getRulesById()` của `@adguard/dnr-converter@2.0.0` để đọc liên hệ DNR → các dòng nguồn. Chỉ khi `settings.logging=true` và sự kiện `onRuleMatchedDebug` hiện có xác nhận action block thì mới tra nguồn. `declarativeLogEnabled` vẫn false; không mở thêm luồng sự kiện chẩn đoán của cả engine, không thu thập ngữ cảnh request trùng lặp, không sao chép UI AdGuard. Việc bổ sung thông tin nguồn không làm tăng số đếm lần nữa.

`src/shared/rule-source-log.ts` giới hạn cache kết quả 128 quy tắc, hiển thị tối đa ba dòng nguồn, mỗi dòng lấy tối đa 500 ký tự rồi thêm dấu rút gọn; vẫn giữ tổng số nguồn để thể hiện DNR ghép nhiều dòng. Tra cứu lỗi hoặc quá hai giây trở về mã DNR, không bịa nội dung rule. Cache được thay khi cấu hình đổi hoặc tắt chẩn đoán. Generation được chụp lúc nhận sự kiện trước hàng đợi, vô hiệu hóa trước khi engine thay cấu hình và kiểm lại trước/sau tra cứu; sự kiện vượt qua lần đổi cấu hình chỉ giữ ID. Khi một tra cứu lỗi/timeout, bộ tra cứu tạm dừng đến lần cấu hình kế tiếp, tránh lặp thời gian chờ cho cả loạt request. Review độc lập và bốn kiểm thử resolver đã xác nhận hai đường bảo vệ này; xem [ghi nhận review](ADGUARD-1.15-REVIEW.md).

Chrome chỉ cấp `onRuleMatchedDebug` cho extension unpacked có quyền feedback. AdGuard cũng phân biệt quy tắc suy đoán trong bản đóng gói với thông tin chính xác của bản unpacked. Vì vậy không dùng sự kiện suy đoán để tuyên bố một request đã bị chặn hoặc tăng bộ đếm xác nhận. Không quảng bá bản Store có cùng độ chính xác khi chưa đo. [Chrome API](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest#event-onRuleMatchedDebug) · [Giới hạn AdGuard MV3](https://adguard.com/kb/adguard-browser-extension/mv3-version/).

AdGuard 5.5 sửa ngày cập nhật danh sách để không lấy ngày cập nhật tiện ích cho mọi bộ lọc, đồng thời cải thiện lỗi chuyển đổi và thông tin quy tắc. Chọn dùng metadata nguồn sẵn có của Safora theo nguyên tắc này. Các bản vá `$removeparam`/`$urltransform` upstream là ca hồi quy hữu ích nhưng **chưa chứng minh Safora có lỗi tương ứng**, vì Safora đã dùng thư viện cùng hoặc mới hơn. [Changelog đúng tag](https://github.com/AdguardTeam/AdguardBrowserExtension/blob/cf9a0a15af4b1b6da53ee34032cd958eaa1ff441/CHANGELOG.md) · [Ca removeparam chặn nhầm](https://github.com/AdguardTeam/AdguardBrowserExtension/issues/3602).

## Lỗi quy tắc cá nhân đã tái hiện

Các bài `tests/adguard-rules.test.ts` dùng parser và engine AdGuard thật để phân biệt lỗi ở lớp ghép Safora với tính năng vốn có trong thư viện:

- Công tắc scriptlet cũ kiểm chuỗi `+js(` hoặc `//scriptlet(` trên toàn dòng. Một quy tắc mạng như `||assets.example/path+js(foo^` vì vậy bị bỏ nhầm khi tắt scriptlet, dù đây là mẫu URL hợp lệ. AST hiện giữ các rule mạng/CSS có literal tương tự.
- Cú pháp scriptlet ABP như `publisher.example#$#abort-on-property-read guard` không chứa hai marker cũ nên vẫn được đưa vào engine khi công tắc đã tắt. Phân loại `ScriptletInjectionRule` hiện nhận cú pháp AdGuard/uBO/ABP và ngoại lệ scriptlet; giữ ngoại lệ mạng `$jsinject` riêng biệt.
- `FilterList` thực hiện chuyển cú pháp, không tự đánh giá nền tảng `!#if`. Trước đây hai nhánh cá nhân cùng có thể chặn, kể cả nhánh Firefox trên Chromium. `prepareUserRules()` nay dùng bộ tiền xử lý Chromium MV3 đã có của Safora trước khi chuyển đổi; nhánh không hoạt động thành chú thích giữ độ dài UTF-16 và số dòng. Biến không hỗ trợ, include hoặc chỉ thị thiếu kết thúc bị từ chối có vị trí; không đoán điều kiện hoặc tải nguồn lồng.

Đây là những sửa lỗi sử dụng đúng parser/preprocessor/engine hiện có, không phải bộ lọc mới hoặc nâng phiên bản thư viện. Kiểm thử trình duyệt của bản phát hành cần xác nhận hiệu lực qua DNR/scriptlet thực và bảo toàn văn bản gốc khi lưu/khởi động lại.

## Giấy phép và ranh giới cập nhật

AdGuard Browser Extension dùng GPL-3.0; tệp [LICENSE tại commit đã ghim](https://github.com/AdguardTeam/AdguardBrowserExtension/blob/cf9a0a15af4b1b6da53ee34032cd958eaa1ff441/LICENSE) có SHA-256 `3972dc9744f6499f0f9b2dbf76696f2ae7ad8af9b23dde66d6af86c9dfb36986`. Safora khai báo GPL-3.0-only; các thư viện đã khóa giữ thông tin riêng trong lockfile và `licenses/`: AGTree MIT, TsWebExtension/TSUrlFilter/DNR Converter/DNR Rulesets GPL-3.0-only, Scriptlets/Extended CSS GPL-3.0. Nếu tái sử dụng thêm mã phải đưa nguồn và license tương ứng vào gói mã nguồn, không chỉ ghi một liên kết ngoài.

DNR tĩnh/scriptlet được cập nhật cùng bản dựng; Quick fixes động là luồng dữ liệu riêng có kiểm tra và phục hồi. Sự kiện nhật ký không được trở thành kênh tải mã mới. README upstream cũng tách cập nhật rulesets khỏi cập nhật local script rules; đó là mô hình phát hành tham khảo, không có nghĩa Safora đã có CI tự phát hành. [README đúng tag](https://github.com/AdguardTeam/AdguardBrowserExtension/blob/cf9a0a15af4b1b6da53ee34032cd958eaa1ff441/README.md).

## Điều kiện đối chiếu bốn bản

AdGuard tham chiếu **có** hai danh sách bảo mật đóng gói tương ứng: **208 — Online Malicious URL Blocklist** và **257 — uBlock Origin – Badware risks**. Đã xác nhận tên trong `filters/filters_i18n.json`, khai báo trong manifest và dữ liệu ở `filters/declarative/ruleset_208/`, `ruleset_257/`. Cấu hình đối chiếu chọn sáu ID **2, 3, 17, 214, 208, 257**; không dùng chỉ bốn bộ quảng cáo/theo dõi rồi suy ra AdGuard thiếu bảo vệ độc hại. Đây là danh sách được yêu cầu; báo cáo runtime phải xác nhận lại các ID thực sự bật.

Metadata nguồn trích từ carrier của chính binary đã kiểm hash:

| Danh sách AdGuard đối chứng | Phiên bản nguồn | TimeUpdated trong binary | DNR tĩnh thực trong tệp, không gồm carrier |
|---|---|---|---:|
| Base 2 | 2.4.93.84 | 2026-09-29 07:12:51 UTC | 70.624 |
| Tracking Protection 3 | 2.1.12.50 | 2026-09-29 06:08:50 UTC | 115.634 |
| URL Tracking 17 | 2.0.14.49 | 2026-09-29 05:06:31 UTC | 0 |
| ABPVN 214 | 2.0.46.5 | 2026-09-29 04:46:04 UTC | 366 |
| Online Malicious URL Blocklist 208 | 2.1.9.77 | 2026-09-28 12:56:23 UTC | 9.501 |
| Badware risks 257 | 2.0.12.74 | 2026-09-28 16:44:35 UTC | 4.137 |

**0 DNR tĩnh ở bộ 17 không có nghĩa không hoạt động**: metadata còn chứa unsafe rules để engine áp dụng qua cấu hình động. Phải đọc dynamic/session từ Chrome, không chỉ cộng các tệp JSON tĩnh. Snapshot AdGuard Base/Tracking/URL Tracking/ABPVN cũ hơn Safora đang dùng nguồn ngày 13/10/2026; nguồn bảo mật cũng cũ hơn snapshot Safora ngày 25–26/10. Không gọi đây là phép đo cùng nguyên liệu từng byte.

Bộ 208 đóng gói ghi `Online Malicious URL Blocklist (AdGuard)`, nguồn URLhaus và `Updated: 2026-09-28T12:10:33Z`. Nội dung gồm 9.501 dòng mạng: 1.945 mẫu host dạng `||host^$all` và 7.556 dạng khác, có quy tắc đường dẫn cụ thể. Đây **không phải** bản HOSTS 1.800 host mà Safora và nguồn chọn cho uBOL sử dụng; không diễn giải số 9.501 thành số tên miền bảo vệ. Bản đóng gói 257 có cả khả năng regex/unsafe và các dạng cosmetic/scriptlet khác với phần mạng chọn lọc của Safora. Vì khác biến thể, ngày nguồn và bộ chuyển đổi, chỉ đánh giá những hành vi thực đã quan sát.

Hồ sơ `/private/tmp/safora-adguard-1.15-reference/reference-filter-provenance.json` ghi header, SHA-256 source được trích và SHA-256 ruleset cho cả sáu bộ. SHA-256 tệp ruleset 208: `753ca3caca94f5b81a52d09f2848aff76ca00024087a0133efa4ce951568d52c`; ruleset 257: `e0a951f23d75fc8814d30a47604b5e99dbdae484c27e68052123bd53f3e66e55`. Đây là chứng cứ từ [asset chính thức đã ghim](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/download/v5.5.3.3/chrome-mv3.zip), không phải danh sách hiện tại tải lại từ một URL biến động.

Dùng baseline Safora 1.14 đã lưu, Safora mới, uBOL tham chiếu và AdGuard 5.5.3.3 trong bốn profile riêng; không bật nhiều extension lọc cùng lúc. Chọn cùng mục tiêu quảng cáo/theo dõi/tiếng Việt/bảo mật trong khả năng có thể, đọc lại ruleset và setting thực; công bố danh sách thiếu/khác snapshot/khác cơ chế strict-block. Tắt nhật ký, telemetry và cập nhật tự phát trong bài đo thông thường; nếu đo chẩn đoán thì ghi thành phép đo riêng. Đảo thứ tự, chạy nhiều lượt/nhiều tab, không chạy build hoặc browser test khác đồng thời với CPU/RAM.

Đếm request đến máy chủ để phân biệt ngăn tải với chỉ ẩn CSS; giữ kiểm tra nội dung hợp lệ, ngoại lệ, trạng thái tắt, iframe/SPA và form/media cục bộ. Trang thật chỉ cho phép kết luận trên những trang và thời điểm đã quan sát. Báo CPU toàn Chrome, RSS tổng có thể đếm trùng trang bộ nhớ chia sẻ, không gọi đó là RAM riêng extension. Không kết luận mạnh/nhẹ hơn từ số rule, dung lượng gói hoặc một lượt đo.
