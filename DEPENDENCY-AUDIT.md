# Kiểm tra phụ thuộc và ranh giới thực thi

Kiểm tra ngày 20/12/2026 bằng advisory registry npm trên lockfile của Safora 1.16.0. Kết quả audit chỉ phản ánh advisory đã công bố; không chứng minh phần mềm không còn mọi lỗ hổng.

## Kết quả đã kiểm chứng

| Phạm vi | Trạng thái hiện tại |
| --- | --- |
| `npm audit --omit=dev` | **0 cảnh báo** |
| `npm audit` toàn bộ cây build | **0 cảnh báo** |

- Safora 1.16.0 dùng `@adguard/tswebextension@8.0.1`, `@adguard/tsurlfilter@7.0.1`, `@adguard/agtree@5.0.1`, `@adguard/dnr-converter@3.0.1`, `@adguard/dnr-rulesets@7.0.20261215195542` và `@adguard/scriptlets@3.0.1`.
- Override root `zod@4.6.6` loại advisory **GHSA-mrhx-c7xc-m3w5** khỏi runtime dependency tree. Override `follow-redirects@1.16.3` loại advisory **GHSA-mrwp-f3q8-3g9p** khỏi nhánh `axios` của rulesets build. Typecheck, lint, 161 unit tests, build và browser suites đều đạt sau các override.
- Không chạy `npm audit fix --force`. Override được giữ cố định trong `package.json` và `package-lock.json` để tránh thay đổi ngoài phạm vi.
- Bộ kiểm tra native/DNR loại nguyên quy tắc cập nhật không tương thích thay vì bỏ modifier hoặc làm thất bại toàn bộ nguồn chỉ vì cú pháp riêng của uBlock.


## Rủi ro còn lại ở cây build

Không còn advisory được npm báo trong toàn bộ cây dependency tại thời điểm kiểm tra. Hai override được giữ cố định trong `package.json` và `package-lock.json` cho đến khi các gói upstream nâng ràng buộc trực tiếp. `@adguard/dnr-rulesets` vẫn là devDependency để lấy tài nguyên đóng gói. Không đưa pattern glob do website hoặc người dùng cung cấp vào thư viện build này. Audit sạch không thay thế kiểm thử parser, engine và browser.


## Kiểm tra mã thư viện MV3

Đã đọc các entrypoint MV3 của gói TsWebExtension 8.0.1 đang cài. Tìm kiếm trong toàn bộ JavaScript của gói này không thấy `eval(` hoặc `new Function`; đây là kết quả tìm kiếm tĩnh có phạm vi, không phải chứng nhận mọi dependency.

Engine có hai đường thực thi script. Khi không cấp `userScripts`, nó đối chiếu script với tài nguyên đã đóng gói rồi dùng `chrome.scripting`. Khi API `userScripts` được bật, engine hỗ trợ thực thi script của bộ lọc từ xa trong MAIN world. Vì vậy việc tải danh sách bộ lọc và việc cho phép chạy JavaScript từ danh sách là hai ranh giới khác nhau: bản tích hợp phải giữ script từ nguồn tải về ngoài đường thực thi mặc định, giữ scriptlet và redirect dùng để thực thi trong gói extension, và không tự bật `userScripts` để vượt qua giới hạn này. Nguồn đối chiếu là [`tswebextension` của AdGuard](https://github.com/AdguardTeam/tswebextension), cùng mã `dist/index.mv3.js` của phiên bản được khóa trong lockfile.

## Lệnh tái kiểm tra

```sh
npm ci --ignore-scripts
npm audit --omit=dev
npm audit
```

Sau khi đổi bản engine, bản rulesets, override hoặc đường injection, chạy lại build và kiểm thử trình duyệt; audit sạch không thay thế các kiểm thử đó.
