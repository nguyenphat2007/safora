# Safora 1.16.0

## Lỗi YouTube đã xử lý

YouTube có thể đọc `google_ad_status` trong script đầu tiên của HTML trước khi scriptlet AdGuard được chèn sau điều hướng. Lớp MAIN `document_start` của Safora giờ đặt cờ này ngay từ đầu và giữ nguyên các trường player đã xác định. Bộ đọc `Response` và XHR cũng nhận các endpoint player/reel của `youtubei.googleapis.com` và `youtube.googleapis.com` khi dùng giao thức HTTPS đúng với trang. Host khác, DRM, media nhị phân, stream và dữ liệu video thông thường vẫn được giữ nguyên.

## Dependency và ruleset

- `@adguard/tswebextension` 8.0.1
- `@adguard/tsurlfilter` 7.0.1
- `@adguard/dnr-converter` 3.0.1
- `@adguard/dnr-rulesets` 7.0.20261215195542
- `@adguard/scriptlets` 3.0.1
- `@adguard/agtree` 5.0.1
- Extended CSS 2.3.0

Build tạo 236.109 quy tắc mạng và 130.547 dòng cosmetic/script trong 14 danh sách. Adapter `$badfilter` đã được kiểm lại với converter 3.0.1.

## Kiểm chứng

- `npm ci --ignore-scripts` hoàn tất từ lockfile.
- `npm run build` đạt typecheck, lint, build và validator MV3.
- `npm test` đạt 161/161 bài.
- `npm run test:browser` đạt 18/18 nhóm. `npm run test:youtube:responses` đạt 13/13 kịch bản.
- `npm run test:webstore`, `npm run test:statistics`, `npm run test:all-web`, `npm run test:vietnam` và `npm run test:web-coverage` đều hoàn tất.
- `npm audit --omit=dev` và `npm audit` toàn bộ cây đạt 0 cảnh báo với override `zod@4.6.6` và `follow-redirects@1.16.3`. Các override đã được kiểm bằng typecheck, unit test và build.
