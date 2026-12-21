# Hiệu năng

## Bản 1.8.0

Rà soát toàn bộ runtime, đối chiếu AdGuard MV3/uBlock Origin Lite và kết quả trước/sau nằm trong [PERFORMANCE-1.8.md](PERFORMANCE-1.8.md). Các phép đo bên dưới giữ nguyên phiên bản lịch sử.

## Đợt đối chiếu AdGuard ngày 24/10/2026

Safora 1.7.0 được đối chiếu trực tiếp với binary AdGuard Chrome MV3 5.5.3.3 có kiểm SHA-256, cùng Chromium 147, ba lượt độc lập mỗi biến thể và 27 workload sau thời gian chờ bằng nhau. Kết quả, cấu hình thực tế, dải dao động và giới hạn nằm trong [BENCHMARK-ADGUARD.md](BENCHMARK-ADGUARD.md). Đây là so cấu hình mặc định unpacked trong fixture offline; không phải cấu hình bộ lọc giống nhau, RAM riêng extension hay bảo đảm nhanh hơn trên mọi website. Các phép đo 1.4/1.5 dưới đây là lịch sử, không gán thành số đo mới.

## Bản 1.5.0: giảm metadata giữ lại, giữ đầy đủ bộ lọc toàn web

Bản 1.5 giữ nguyên 205.304 quy tắc DNR, 127.592 dòng cosmetic/script nguồn và các nhóm mặc định Ads/Privacy/Việt Nam. Phạm vi vẫn là HTTP/HTTPS, mọi frame được trình duyệt cho phép; lớp YouTube là phần bổ sung. Không cắt danh sách hoặc bỏ ngoại lệ để giảm tài nguyên.

Adapter `compact-rules-hash-map.ts` thay biểu diễn metadata `$badfilter` của đúng module `@adguard/dnr-converter@2.0.0`. Bảng số liên tục thay các Map/array/object nhỏ; chỉ materialize kết quả tra cứu khi cần. Giữ thứ tự nguồn, collision, quy tắc trùng, serialization và tính sửa được của kết quả; constructor thông thường giữ hành vi Map gốc. Build kiểm tra phiên bản/SHA-256 upstream và lưu digest adapter trong `build-adapters.json`, từ chối build khi module đã thay đổi. Đối chiếu toàn bộ 202.917 nhóm hash và 212.239 tọa độ nguồn trong mười danh sách với thư viện nguyên bản.

Phần picker riêng không gửi `contentConfig` khi mở trang hoặc nghe storage khi không sử dụng. Khi mở picker mới yêu cầu chính sách; thay đổi bảo vệ vẫn đóng công cụ/gỡ CSS tạm. Đường đọc chính sách đọc cấu hình đã commit ngoài hàng đợi thay đổi để tránh chờ vòng giữa `startPicker` và content script. Native engine vẫn hoạt động trên mọi frame. Không suy ra phần trăm tiết kiệm CPU từ việc giảm số RPC.

### Phép đo metadata riêng

`scripts/compact-rules-hash-map-performance.mjs` chạy ba tiến trình Node mới cho mỗi biến thể, đảo thứ tự giữa các lượt, giữ cùng mười bảng sau explicit GC rồi tạo lại một lượt warm. GC nằm ngoài cửa sổ CPU/thời gian tạo bảng. Báo cáo `test-results/compact-rules-hash-map-performance.json`:

| Đại lượng, trung vị ba lượt | Native | Compact |
|---|---:|---:|
| Heap + ArrayBuffer giữ lại sau GC | 28,45 MiB | 5,65 MiB |
| Đỉnh RSS suốt đời tiến trình Node | 219,05 MiB | 207,50 MiB |
| CPU tạo bảng lạnh | 279 ms | 410 ms |
| Thời gian tạo bảng lạnh | 185 ms | 346 ms |
| CPU tạo lại bảng warm | 146 ms | 329 ms |
| Thời gian tạo lại bảng warm | 130 ms | 310 ms |

Giảm **80,1% bộ nhớ giữ lại của metadata này**, khoảng **22,79 MiB**; đây không phải giảm 80% RAM extension hoặc trình duyệt. Việc sắp xếp bảng tăng chi phí tạo bảng; không thực hiện lại trên từng request. Peak RSS chỉ thuộc tiến trình Node đo riêng, không phải toàn browser. Không đo được token agent; extension không gọi LLM.

```sh
node --expose-gc --experimental-strip-types scripts/compact-rules-hash-map-performance.mjs
```

### So sánh trình duyệt 1.4.0 / 1.5.0 / không extension

Báo cáo `test-results/performance-1.5-comparison.json` có `completed:true`, **36 workload đạt mọi assertion bảo vệ**, ba lượt cho mỗi tình huống/biến thể. Bản đối chứng là bản 1.4.0 cuối đã chụp trước khi sửa, background SHA `ea240374600a6cb9c35ff9198aa5b8bb9d46c2013ba70a46b74f03310ec58934`; bản 1.5.0 có SHA `b0e725f728d48aa5bfb9e1a33e34a16465eae9550e8cca8cc285366ab88b68e8`, trùng lượt kiểm thử chức năng. Không chạy build hoặc trình duyệt kiểm thử khác trong cửa sổ đo. Cùng phương pháp và giới hạn RSS/CDP mô tả ở phần lịch sử bên dưới; bảng đầy đủ/range nằm trong `test-results/performance-1.5-summary.json`.

| Tình huống | CPU không extension | CPU 1.4 | CPU 1.5 | 1.5 so với 1.4 |
|---|---:|---:|---:|---:|
| Trang thường | 0,406 s | 0,513 s | 0,517 s | +0,7% |
| DOM thêm/xóa liên tục | 1,278 s | 1,523 s | 1,280 s | −15,9% |
| 40 script quảng cáo giả lập | 0,910 s | 0,615 s | 0,619 s | +0,8% |
| 100 phản hồi API player | 0,872 s | 1,212 s | 1,280 s | +5,6% |

| Trung vị đỉnh RSS cộng dồn | Không extension | 1.4 | 1.5 |
|---|---:|---:|---:|
| Trang thường | 565,1 MiB | 1.088,1 MiB | 1.082,4 MiB |
| DOM thêm/xóa | 552,2 MiB | 1.071,2 MiB | 1.064,1 MiB |
| Nhiều quảng cáo | 585,1 MiB | 1.101,0 MiB | 1.093,9 MiB |
| API player | 499,2 MiB | 1.027,0 MiB | 1.018,5 MiB |

RSS trung vị giảm khoảng **0,5–0,8%**, 5,7–8,5 MiB trong bài thử browser này, nhỏ hơn mức giảm metadata Node và không tương đương bộ nhớ vật lý riêng. Các khoảng RSS cũ/mới chồng lấn rộng: trang thường 1.019–1.116/1.011–1.109 MiB, quảng cáo 1.008–1.190/1.002–1.182 MiB. Ba mẫu và thứ tự biến thể cố định không xác nhận ý nghĩa thống kê hoặc một mức tiết kiệm chung cho mọi website.

CPU DOM churn quan sát thấp hơn bản cũ, nhưng trang thường/quảng cáo gần ngang; API player **tăng 5,6%** trung vị. Khoảng CPU API cũ/mới 1,180–1,247/1,234–1,284 s có phần chồng lấn, không quy chênh lệch cho riêng adapter hoặc bỏ qua chi phí đó. So với không extension, CPU trang quảng cáo giảm khoảng **32,0%** vì 40/40 script đã bị chặn trước server; trang thường tăng khoảng 27,3%, API player tăng 46,8%, DOM churn gần ngang. Cả hai bản extension đều chặn đúng và giữ nội dung thường/metadata video; không dùng kết quả chặn làm bằng chứng rằng CPU luôn giảm.

Thời gian workload warm trung vị khoảng 1,98–2,00 s ở cả hai bản extension; control quảng cáo khoảng 2,12 s. Frame p95 trung vị bản mới 17,2–17,5 ms, control 17,5–17,7 ms; không có tác vụ trên 50 ms bắt đầu trong workload ở cả 36 lượt. Điều này không bảo đảm không lag trên phần cứng yếu hoặc video thực. Navigation-to-load trang thường control/1.4/1.5 khoảng 125/154/148 ms; API player 143/200/200 ms.

Launch/cài mới/ready một lượt 1.4/1.5 khoảng 9,23/9,01 s, gồm cài bộ lọc và cấu hình fixture; không đủ mẫu để kết luận startup nhanh hơn. Nghỉ 40 giây có RSS cuối 969,6 → 963,0 MiB, control 468,3 MiB. Worker ở hai bản đều có `attached:true` do automation và vẫn tồn tại; chưa đo ngủ tự nhiên. RSS browser vẫn cao hơn control khoảng 87–104%, có thể cộng lặp trang nhớ dùng chung, không phải RAM riêng của extension. Không đạt bảo đảm nhẹ bằng không cài hoặc zero overhead. Browser/server/profile đo đã được dọn; bản chụp đối chứng tạm được xóa sau khi giữ report/hash.

## Các đợt đo 1.4.0 trước đây

Ngày đo: 23/10/2026. Mục tiêu là giảm xử lý thừa khi duyệt web, giữ nguyên các nhóm bộ lọc và cơ chế YouTube. Extension vẫn cần tài nguyên để chạy; kết quả trên fixture không bảo đảm mọi website nhanh hơn khi không cài extension.

## Thay đổi

- Mặc định tắt `collectStats` của engine cùng nhật ký. Việc này bỏ bộ quét thống kê CSS vốn duyệt toàn DOM và đọc computed style sau các đợt thay đổi. CSS, Extended CSS, scriptlet, DNR và bộ đếm request riêng của REA tiếp tục hoạt động. Bật nhật ký sẽ bật phép đo phần tử; cần tải lại website sau khi đổi để bắt đầu hoặc dừng phép đo trong document cũ.
- Metadata chỉ mục block từ **12.180.717 byte JSON** thành **6.591 byte metadata + 773.568 byte binary**. Giảm **93,6% dung lượng biểu diễn**, tránh giữ khoảng 193 nghìn mảng con trong worker. Đây là số byte artifact, không phải phần trăm RAM đo được. Toàn bộ 193.392 ID được đối chiếu với action của quy tắc đóng gói; không giảm bộ lọc.
- Gộp ghi thống kê/badge trong khoảng một giây, chỉ ghi tổng khi số mạng thay đổi, bỏ cập nhật thuộc tính badge không đổi. Bộ đếm trong RAM tăng theo từng sự kiện; crash trước khi ghi có thể mất phần chưa lưu trong cửa sổ một giây.
- Popup không nhận toàn bộ log; options chỉ tải log khi đang xem Nhật ký và chỉ phản ứng với khóa storage liên quan. Mở Nhật ký khi yêu cầu trạng thái đầu tiên còn chờ vẫn tải đúng dữ liệu.
- Phần picker riêng chỉ khởi tạo ở khung chính, gộp cập nhật highlight theo animation frame và hủy công việc khi đóng. Native engine tiếp tục lọc mọi frame được phép.
- Lớp YouTube dùng lại kết quả kiểm tra URL gần nhất, tránh parse text chắc chắn không có khóa quảng cáo và chỉ tạo mảng Shorts mới khi cần loại mục. JSON có escape vẫn đi qua parser; đối tượng JSON có thể thay đổi vẫn được kiểm tra lại.

## Cách đo toàn trình duyệt

`scripts/performance-browser-test.mjs` dùng Chromium for Testing 147.0.7727.15 trên macOS x86_64, profile tạm riêng cho từng biến thể, không đọc hồ sơ người dùng. Các biến thể là không extension, bản 1.3.0 đã chụp trước khi sửa và bản 1.4.0. Hai bản extension bật cùng bộ lọc mặc định và cùng quy tắc fixture, nhật ký tắt; không giảm bảo vệ để lấy điểm nhanh.

Mỗi biến thể chạy ba lượt cho bốn tình huống: trang bài viết, DOM thêm/xóa liên tục, trang có 40 script quảng cáo giả lập và 100 phản hồi API player YouTube giả lập. Mỗi lượt chạy 120 animation frame với công việc cố định; thứ tự tình huống đảo ở lượt xen kẽ. Tab cài đặt được đóng trước khi đo. Trang quảng cáo phải ghi nhận 40/40 script chạy ở control, 0/40 ở hai bản extension và các vùng quảng cáo được ẩn. Phản hồi player phải giữ dữ liệu phát và bỏ đúng trường quảng cáo khi có extension.

CPU là tổng chênh lệch CPU time theo PID do CDP `SystemInfo.getProcessInfo` cung cấp, lấy mẫu mỗi 400 ms; có thể thiếu phần cuối của tiến trình đã thoát hoặc tiến trình không được CDP liệt kê. Không phải phần trăm CPU toàn máy. RAM là tổng RSS của các PID đó qua `ps`, đỉnh lấy mẫu; trang nhớ dùng chung có thể bị cộng nhiều lần. Không phải RAM vật lý riêng của extension. Page task/heap chỉ bao phủ target trang được đo; không đại diện worker.

Lượt khởi động lạnh đo riêng thời gian launch/cài bộ lọc/ready. Các lượt hoạt động dùng profile đã khởi động. Có một mẫu nghỉ ngắn ba giây và một khoảng nghỉ 40 giây không polling CDP, không evaluate trang, không tạo session debugger thủ công vào worker; chỉ quan sát target và RAM ở hai đầu. Playwright có thể tự gắn session vào service worker bên trong, nên worker còn tồn tại trong automation không chứng minh Chrome thông thường không thể cho worker ngủ. Không đo được đỉnh RAM lúc cài đặt. Thứ tự biến thể cố định, nhiễu tải máy/GC vẫn có thể ảnh hưởng.

Extension không gọi LLM. Số token của phiên agent không được công cụ cung cấp; không suy ra từ kích thước tệp.

## Đợt đo ba biến thể trước sửa cache badge cuối

Báo cáo `test-results/performance-comparison.json` có `completed:true`; 36 lượt hoạt động đều đạt các kiểm tra bảo vệ. Bản 1.4 trong lượt này có background SHA `6e8edba4b082e8c549dba0a864b497d5b0c6687afb8641cd9acfc4a12219f7e8`, trước khi bổ sung vô hiệu cache badge ở navigation; đây không phải hash bản bàn giao cuối. Đợt đo bản cuối được tách bên dưới; khi đối chiếu với 1.3 cần ghi rõ hai phiên đo khác nhau. Trung vị ba lượt, CPU tính bằng giây CPU cộng dồn cho một workload cố định khoảng hai giây:

| Tình huống | Không extension | 1.3.0 | 1.4.0 |
|---|---:|---:|---:|
| Trang bài viết thường | 0,456 s | 0,442 s | 0,458 s |
| DOM thêm/xóa liên tục | 1,225 s | 1,253 s | 1,210 s |
| Trang có quảng cáo giả lập | 0,914 s | 0,620 s | 0,553 s |
| 100 phản hồi API player | 0,830 s | 1,225 s | 1,239 s |

Trung vị đỉnh **RSS cộng dồn của các tiến trình CDP liệt kê**, không phải RAM riêng của extension:

| Tình huống | Không extension | 1.3.0 | 1.4.0 |
|---|---:|---:|---:|
| Trang bài viết thường | 561,6 MiB | 1.144,7 MiB | 1.087,5 MiB |
| DOM thêm/xóa liên tục | 552,0 MiB | 1.115,9 MiB | 1.073,3 MiB |
| Trang có quảng cáo giả lập | 585,2 MiB | 1.146,6 MiB | 1.103,5 MiB |
| 100 phản hồi API player | 495,5 MiB | 1.058,8 MiB | 1.024,2 MiB |

So với 1.3, các trung vị RSS của 1.4 giảm khoảng **3,3–5,0%**; CPU trang quảng cáo giảm **10,8%**, DOM churn giảm **3,4%**. CPU trang thường tăng **3,7%**, API player tăng **1,2%**; các khoảng đo chồng lấn nên chưa có bằng chứng cải thiện CPU ở hai trường hợp này. Khoảng CPU cũ/mới lần lượt: trang thường 0,380–0,456/0,434–0,465 s, API player 1,176–1,346/1,165–1,369 s. Các kết quả chỉ có ba mẫu, thứ tự biến thể cố định; không coi chênh lệch nhỏ là kết luận có ý nghĩa thống kê.

So với không extension, CPU trang quảng cáo giảm khoảng **39,4%**, còn API player và RAM vẫn cao hơn. Trung vị frame p95 khoảng 17,5–17,7 ms; một số lượt 1.4 đạt p95 18,4–18,6 ms. Không ghi nhận tác vụ dài trên 50 ms bắt đầu trong phần workload hoạt động ở cả 36 lượt. Các số này không phải bảo đảm không lag trên mọi website hoặc cấu hình máy.

Mẫu nghỉ 40 giây ghi RSS cuối 470,6 MiB ở control, 991,1 MiB ở 1.3 và 971,2 MiB ở 1.4; CPU quan sát lần lượt 0,487/1,135/0,963 s. Worker target vẫn tồn tại ở hai bản extension. Cờ `attached` chưa được lưu trong lượt đã chạy, được đánh dấu chưa biết; Playwright có thể tự gắn debugger nên không suy ra hành vi worker ngủ của Chrome thông thường. Harness cho các lần sau đã bổ sung cờ đó, không điền ngược dữ liệu chưa đo.

Launch/cài bộ lọc/ready một lượt: 1.3 khoảng 9,81 s, 1.4 khoảng 10,42 s. Đây là cài mới 205.304 quy tắc, không phải thời gian tải mỗi trang; không xác nhận cải thiện khởi động lạnh. Resume tới khi fixture được bảo vệ khoảng 0,72/0,70 s. Báo cáo giữ hash background/content/YouTube MAIN/metadata của cả hai bản; các hồ sơ tạm và server đã dọn. Bảng trung vị và toàn khoảng đo còn ở `test-results/performance-summary.txt`.

## Đợt đo bản bàn giao cuối

Sau sửa badge cache, `test-results/performance-final-comparison.json` đo lại **24 workload** với control cùng phiên và bản 1.4 có background SHA `ea240374600a6cb9c35ff9198aa5b8bb9d46c2013ba70a46b74f03310ec58934`. Tất cả kiểm tra bảo vệ đạt; mọi browser/profile/server tạm đã đóng và dọn. Snapshot 1.3 tạm đã xóa sau đợt đầu, nên bảng dưới dùng đối chứng không extension trong cùng phiên, không dựng lại baseline cũ hoặc ghép các lượt thành một thử nghiệm đồng thời.

| Tình huống | CPU control → 1.4 | Chênh CPU | RSS control → 1.4 |
|---|---:|---:|---:|
| Trang thường | 0,441 → 0,480 s | +8,8% | 562,8 → 1.085,5 MiB |
| DOM thêm/xóa | 1,245 → 1,232 s | −1,0% | 552,3 → 1.070,2 MiB |
| Nhiều quảng cáo | 0,924 → 0,598 s | −35,2% | 585,2 → 1.100,9 MiB |
| 100 phản hồi API player | 0,870 → 1,230 s | +41,5% | 495,7 → 1.023,7 MiB |

Trung vị frame p95 control 18,5–18,7 ms, bản mới 18,3–18,6 ms; không ghi nhận tác vụ trên 50 ms bắt đầu trong workload hoạt động ở cả 24 lượt. Khoảng CPU trang thường control/bản mới là 0,415–0,478/0,416–0,487 s; API player là 0,757–0,894/1,223–1,375 s. Chi phí API player cao hơn rõ trong fixture 100 response; không được lấy số microbenchmark hoặc frame p95 để nói toàn bộ CPU bằng control. Thời gian navigation-to-load trung vị trang thường khoảng 132 → 156 ms, API player 162 → 204 ms. Không cam kết không tăng độ trễ ở mọi trang.

RAM cộng RSS vẫn cao hơn control khoảng 88–107% trong môi trường automation; đây không phải RAM riêng của extension hay bộ nhớ vật lý duy nhất. Khi so với bản 1.3 trong **phiên trước**, RSS trung vị thấp hơn khoảng 3–5%, nhưng thứ tự/phiên đo khác nhau và khoảng mẫu chồng lấn nên chỉ là quan sát tham khảo. Trong nghỉ 40 giây, RSS cuối control/bản mới khoảng 471,0/967,7 MiB; worker có `attached:true` ở cả hai đầu, xác nhận debugger automation đang gắn. Không đo được trạng thái ngủ tự nhiên của worker trong Chrome dùng hằng ngày.

Lượt cài mới/ready của bản cuối khoảng 10,00 giây, gồm cài 205.304 quy tắc. Bảng trung vị và min/max đầy đủ ở `test-results/performance-final-summary.txt`. Bản tối ưu giảm công việc thống kê, dữ liệu giữ lại và chi phí trên trang quảng cáo; kết quả không đạt một bảo đảm chung rằng bật extension luôn nhẹ bằng hoặc nhẹ hơn không cài.

## Tái lập

Cần Chromium hỗ trợ Load unpacked và Node phù hợp dự án. Từ `browser-extension`, mặc định so bản hiện tại với không extension:

```sh
npm run test:performance
```

Để thêm bản đối chứng cũ, chụp build đó vào một thư mục riêng trước khi đổi mã, sau đó build bản mới và chạy:

```sh
npm run test:performance -- --baseline /duong/dan/ban-doi-chung/dist --optimized ./dist --trials 3 --output ./test-results/performance-comparison.json
```

Có thể đặt `CHROMIUM_PATH` tới executable phù hợp. Đóng các bài test/trình duyệt benchmark khác trong lượt đo. Script dùng HTTP fixture, hồ sơ tạm, không cần tài khoản, và tự đóng browser/server rồi xóa các hồ sơ nó tạo. Bản đối chứng do người chạy cung cấp được giữ nguyên.

## Microbenchmark YouTube riêng

Script `scripts/youtube-performance-test.mjs` đo reader XHR đồng bộ bằng runtime Node, trung vị năm mẫu đã warm up, có SHA của source. Kết quả trước/sau trong `test-results/youtube-performance-before.json` và `youtube-performance-after.json`: văn bản player sạch giảm CPU khoảng 65,3%; đọc lại URL ngoài phạm vi khoảng 79,7%; Shorts thường khoảng 14,8%. Số lượt parse văn bản sạch từ 500 về 0, trong khi văn bản có trường quảng cáo/escape vẫn được parse đủ. Đây là chi phí module trong fixture, không phải mức giảm CPU hoặc RAM toàn Chromium. Chênh lệch heap cuối mẫu phụ thuộc GC, không được gọi là đỉnh RAM.

```sh
node --expose-gc --experimental-strip-types scripts/youtube-performance-test.mjs ./src/youtube-response.ts ./test-results/youtube-performance-micro.json
```
