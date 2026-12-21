# Safora 1.9 — bổ sung bộ lọc cho website Việt Nam

Ngày kiểm tra: 24-10-2026. Bản phát hành giữ engine AdGuard TsWebExtension 6.0.1 và toàn bộ mười danh sách của Safora 1.8, thêm một danh sách nhỏ **Safora Việt Nam**. Mục tiêu là xử lý vị trí cụ thể còn sót mà không thêm công việc JavaScript quét trang. Đây là cải tiến phạm vi hẹp, không chứng minh ưu thế toàn diện so với AdGuard hoặc uBlock Origin Lite.

## Nội dung đã triển khai

| Phạm vi | Thay đổi | Giới hạn có chủ đích |
|---|---|---|
| Tiền Phong | Ẩn các slot SDA theo đồng thời class `.rennab`, tiền tố ID và thuộc tính vị trí | Không ẩn mọi thành phần `.rennab`; slot HTML gốc đang ẩn được kích hoạt trong fixture để kiểm tra |
| Tuổi Trẻ | Ẩn wrapper balloon `#BalloonAdsPc` | Không ẩn footer hoặc các banner biên tập khác |
| Thanh Niên | Thu gọn `.section__topbanner` | Cải thiện khoảng trắng outer wrapper; không tính là một request quảng cáo mới |
| `coiphim.club` | Chặn hai helper script và ba loại khung phủ/quảng cáo | Giới hạn hostname, initiator, first-party, loại script, đường dẫn và dấu phân cách; giữ script ứng dụng, luồng nút bấm có guard và tài nguyên tên gần giống |

Nguồn chính thức, thời điểm, SHA-256, giấy phép ABPVN, lý do chọn và các ứng viên đã loại được ghi trong [VIETNAM-FILTER-SOURCES.md](VIETNAM-FILTER-SOURCES.md). Không đóng gói bài báo hoặc thực thi script quảng cáo thật trong bài kiểm thử.

- `src/filters/safora-vietnam.txt`: **8 quy tắc** có nguồn, gồm **2 network + 6 CSS**, giới hạn **4 tên miền**.
- `scripts/vietnam-native-pack.mjs`: kiểm tra dữ liệu và biên dịch bằng converter AdGuard thật. Từ chối generic CSS, procedural CSS, scriptlet, JavaScript, regex, hành động mạng ngoài block, thiếu domain/resource scope; giới hạn riêng bộ bổ sung 256 KiB và 512 quy tắc.
- `scripts/adguard-assets.mjs`, `scripts/validate.mjs`: đóng gói source map, checksum, metadata, chỉ mục block và đối chiếu ngược bản biên dịch với đúng nguồn được review.
- `src/shared/filter-sources.ts`: danh sách **90001** đi cùng ABPVN **214** trong công tắc Việt Nam hiện có. Ngoại lệ website và bật/tắt toàn cục tiếp tục do engine xử lý.
- `public/options.html`: giải thích ngắn bộ lọc ABPVN + Safora; không thêm công tắc hay phần chẩn đoán lên giao diện khách hàng.

## Dung lượng và phần được bảo toàn

| Đại lượng | Safora 1.8 | Safora 1.9 |
|---|---:|---:|
| Gói giải nén, bỏ metadata do Chrome tự sinh | 57.152.371 byte | 57.155.965 byte |
| Tổng JavaScript đóng gói | 3.318.065 byte | 3.318.140 byte |
| Quy tắc mạng đóng gói | 205.304 | 205.306 |
| Quy tắc mạng bật mặc định | 198.101 | 198.103 |
| Dòng cosmetic/script trong nguồn | 127.592 | 127.598 |
| Số danh sách | 10 | 11 |

Tăng tổng cộng **3.594 byte (~3,51 KiB, ~0,0063%)**, trong đó ruleset mới 2.350 byte; chỉ mục đếm debug tăng 8 byte. JavaScript tăng 75 byte cho dữ liệu cấu hình dùng chung. Dung lượng tệp không phải lượng RAM cấp phát thực tế.

Hash xác nhận toàn bộ **10 ruleset gốc**, `content.js` và `youtube-main.js` không đổi byte. Không thêm content script, observer, polling, timer hoặc quyền truy cập. Hai network rule dùng DNR, sáu selector dùng CSS chuẩn qua đường lọc có sẵn. Chi phí match CSS/khởi tạo metadata vẫn tồn tại; không gọi đây là 0 CPU/0 MB/0 ms. Quy tắc bổ sung cập nhật cùng bản phát hành tiện ích, không tạo subscription từ xa mới.

## Kiểm chứng chức năng

Build TypeScript strict, Oxlint, Rolldown và validator MV3 đạt; **121/121 bài logic đạt**, gồm sáu bài cho chính sách bộ bổ sung, chuyển đổi DNR và source map. Kiểm thử Chrome **147.0.7727.15** dùng hồ sơ tạm, không đọc dữ liệu duyệt web của người dùng.

| Bộ kiểm tra | Kết quả | Bằng chứng |
|---|---|---|
| Việt Nam: trước/sau, CSS động, tài nguyên hợp lệ, group/site/global switch, iframe theo allowlist trang cha | 9/9 nhóm | `test-results/vietnam-functional-report.json` |
| Toàn web: Ads/Privacy/ABPVN, CSS, Extended CSS, quy tắc cá nhân, ngoại lệ và bật/tắt | 7/7 nhóm | `test-results/all-web-browser-report.json` |
| Manifest Store, native badge, popup, bật/tắt, giao diện cài đặt | 5/5 nhóm | `release/webstore-browser-report.json` |

Trong phép thử Việt Nam, cả **6 mẫu vị trí ban đầu và các node tương ứng thêm sau khi tải** còn hiện ở bản 1.8, được ẩn ở bản 1.9. Có **64 lượt thử tài nguyên** qua proxy cục bộ: **8 lượt cần chặn không tới server**, **56 lượt cần cho phép tới server đúng một lần**. Số này gồm các trạng thái bật/tắt và đối chứng; không phải 64 loại quảng cáo hay phần trăm toàn web. Ảnh, bài viết, API JSON, nút bấm và phần tử video đối chứng còn hoạt động. Các tên file `.js.map`/`.js-copy`, đường dẫn ứng dụng lân cận, loại image, host và initiator ngoài phạm vi không bị hai quy tắc mới chặn.

Fixture lấy cấu trúc vị trí từ nguồn website đã khảo sát, dùng nội dung/script vô hại và không cho proxy chuyển tiếp ra Internet. Phần tử video là đối chứng UI, không phải kiểm thử streaming/DRM. Không chạy lại public YouTube, Edge/Brave hay gói đã được Google ký trong đợt này; hash YouTube giữ nguyên không thay thế kiểm thử mọi video. Lỗi cấu hình proxy ở lượt thử đầu được lưu riêng; sau khi sửa harness, toàn bộ lượt chức năng đã chạy lại đạt và hồ sơ được dọn.

## Đối chiếu hẹp với AdGuard chính thức

Đã chạy cùng fixture trên ZIP chính thức [AdGuard MV3 5.5.3.3](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/tag/v5.5.3.3), kiểm SHA-256 archive và **258/258 tệp** giải nén. Giữ nguyên mã và manifest của đối chứng; cấu hình thông qua API nội bộ mà giao diện chính thức sử dụng, rồi kiểm lại trạng thái engine và DNR. Chỉ bật **Base 2, Tracking 3, URL Tracking 17, ABPVN 214**, không thêm quy tắc cá nhân; các bộ tự gợi ý ngoài phạm vi được tắt để so cùng nhóm.

| Mẫu kiểm tra giống nhau | Safora 1.8 | AdGuard 5.5.3.3 đã bật ABPVN | Safora 1.9 |
|---|---:|---:|---:|
| Wrapper Tiền Phong, Tuổi Trẻ, Thanh Niên | 0/3 được ẩn | 0/3 được ẩn | 3/3 được ẩn |
| Ba vị trí quảng cáo/overlay `coiphim.club` | 0/3 được ẩn | 0/3 được ẩn | 3/3 được ẩn |
| Hai URL helper script mục tiêu | 0/2 bị chặn | 0/2 bị chặn | 2/2 bị chặn trước server |
| 12 tài nguyên đối chứng của lượt mặc định | Đều tải được | Đều tải được | Đều tải được |

Cả mẫu ban đầu và node bổ sung sau khi tải đều được kiểm tra. Bản AdGuard dùng các phiên bản filter lần lượt **2.4.93.84 / 2.1.12.50 / 2.0.14.49 / 2.0.46.5**, allowlist rỗng, bảo vệ bật, ghi hit tắt, optimized-filter tắt. Kết quả **2/2 nhóm đối chứng đạt**, không có lỗi trang extension trong lượt cuối; báo cáo `test-results/vietnam-adguard-report.json` giữ cấu hình, từng request và provenance.

Lợi thế đã chứng minh là **bổ sung đúng các vị trí/đường dẫn này so với các snapshot đã ghim**, không phải thắng mọi cấu hình hoặc phiên bản AdGuard. Hai sản phẩm có cùng nhóm nhưng phiên bản/nội dung toàn bộ danh sách không hoàn toàn giống nhau. AdGuard với ABPVN cập nhật hoặc quy tắc cá nhân có thể xử lý các vị trí tương tự. Bộ thử được chọn để kiểm hồi quy của những lỗi vừa phát hiện, không phải mẫu website ngẫu nhiên đại diện thị trường, không đo tỷ lệ chặn toàn web hoặc ưu thế CPU/RAM so với AdGuard. Giới hạn wrapper Thanh Niên và helper chưa tự kích hoạt quảng cáo vẫn áp dụng.

Các lượt chuẩn bị lỗi được giữ riêng: cấu hình proxy, đọc trạng thái quá sớm, nhóm gợi ý tự bật thêm và popup đối chứng chưa có content receiver. Lượt cuối dùng tài nguyên manifest tĩnh cùng extension origin làm nơi gọi API, chờ phản hồi thực và kiểm lại đủ trạng thái. Không sửa mã AdGuard hoặc bỏ qua lỗi để tạo kết quả đạt. Đối chiếu này chỉ kiểm engine/filter, không so trải nghiệm popup của AdGuard.

## Số đo CPU và bộ nhớ trước/sau

Đã đo **ba profile mới cho mỗi bản**, sáu mẫu cuối, đảo thứ tự chạy theo lượt; không chạy bài Chrome khác song song. Cùng fixture Tiền Phong: 1.000 dòng nội dung ban đầu, thêm 20 dòng mỗi frame trong 120 frame, chèn slot mỗi 10 frame, giữ tối đa 1.200 node trong vùng cập nhật. Đợi engine sẵn sàng và nghỉ 15 giây trước khi đo. Không bỏ nhóm bộ lọc hoặc logging mặc định để cải thiện số đo.

| Số đo trong workload, trung vị [min–max] | Safora 1.8 | Safora 1.9 |
|---|---:|---:|
| CPU của các process Chrome, giây | 1,561747 [1,533989–1,563349] | 1,568944 [1,556227–1,757394] |
| Tổng RSS process sau workload, MiB | 1.277,64 [1.011,00–1.279,39] | 1.279,82 [1.279,38–1.291,29] |
| Thời gian task của renderer, giây | 0,794147 [0,786511–0,799167] | 0,811992 [0,779753–0,836528] |
| JS heap dùng trên trang, byte | 3.926.900 [3.902.340–5.303.792] | 3.933.824 [3.931.512–3.938.664] |
| P95 khoảng cách giữa frame, ms | 18,6 [18,6–18,7] | 18,4 [18,4–18,5] |

CPU Chrome trung vị tăng **0,46%**, RSS tổng trung vị tăng **0,17% (~2,17 MiB)**, page JS heap trung vị tăng **6.924 byte**. Kết quả không chứng minh bản mới nhanh hơn hoặc ít RAM hơn; các mẫu ít và có biến thiên, một mẫu CPU bản mới cao hơn được giữ nguyên trong báo cáo. Không có long task trên 50 ms ở cả sáu mẫu; kết quả này không bảo đảm mọi website không giật.

CPU lấy chênh `SystemInfo.getProcessInfo` trước/sau workload của các process thuộc phiên Chrome tạm; không có process thoát giữa hai mốc ở sáu mẫu cuối. RSS lấy tổng các PID bằng `ps`, **bao gồm Chrome và trang web**, có thể cộng trùng vùng chia sẻ; đây không phải RAM riêng của Safora, không phải peak liên tục. Page metrics chỉ thuộc renderer. Không đo cold-start, phiên dùng nhiều giờ hoặc hiệu năng AdGuard trong đợt Việt Nam này; không so số đo mới với benchmark AdGuard cũ khác workload.

Bằng chứng cuối: `test-results/vietnam-performance-report.json`, sáu mẫu, `completed:true`, cleanup thành công, hash build giữ nguyên. Lượt thăm dò chỉ đo renderer trước đó được lưu ở `test-results/vietnam-performance-page-only-preliminary.json`; không trộn với mẫu cuối có đo process. Kết luận phù hợp là bổ sung phạm vi chặn với **chênh lệch trung vị nhỏ trong workload đã đo**, không có cam kết zero-overhead hoặc suy ra mức tiết kiệm CPU/RAM toàn cầu.

## Chạy lại và sử dụng

Tại thư mục Safora:

```sh
npm run build
npm test
npm run test:vietnam -- --baseline /duong-dan/ban-dist-1.8.0 --performance-trials 0
npm run test:all-web
```

Runner đối chiếu cần bản `dist` 1.8.0 đã lưu trước khi build và sẽ xác minh mười ruleset/content/YouTube không đổi. Đường dẫn mặc định `/private/tmp/safora-before-vietnam-1.8.0` chỉ là bản lưu trong workspace kiểm chứng này, không tự có trên máy khác. `--performance-only --performance-trials 3` chạy riêng sáu hồ sơ đo trước/sau; không chạy song song benchmark với bài trình duyệt khác.

Để tái lập đối chứng AdGuard, chạy cùng runner với `--adguard-only --performance-trials 0 --adguard /duong-dan/adguard-5.5.3.3 --archive /duong-dan/adguard-5.5.3.3.zip --baseline /duong-dan/dist-1.8.0`. Runner bắt buộc archive chính thức có SHA-256 `628b5da9749cf6b4730cf8ffe28b6afdb2b3e029c1acd918c73d7c4b2e90986e` và từng tệp khớp archive; không tự tải hoặc thay phiên bản đối chứng.

Người đang nạp `Safora/dist` chỉ cần tải lại Safora ở trang quản lý tiện ích, rồi tải lại website. Bộ bổ sung tự hoạt động nếu **Bộ lọc tiếng Việt** đang bật; không thay lựa chọn của người đã tắt nhóm này. Khi cập nhật cho người khác, thay tệp trong đúng thư mục đã nạp rồi tải lại tiện ích; không cần xóa dữ liệu cài đặt.
