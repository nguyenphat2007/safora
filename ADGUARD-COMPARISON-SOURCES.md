# Nguồn đối chiếu Safora / AdGuard Browser Extension

Ngày khảo sát: 24/10/2026. Tài liệu này ghi nhận bằng chứng trước nâng cấp, không phải kết quả kiểm thử của bản nâng cấp.

## Phạm vi và phiên bản

- Bản địa phương: Safora 1.6.0, `package.json`, `public/manifest.json`, `src/`, `scripts/` và `PERFORMANCE.md` trong workspace này.
- Đối chứng có binary chính thức: **AdGuard Browser Extension Chrome MV3 5.5.3.3**, tag `v5.5.3.3`, commit ngắn `cf9a0a1`, phát hành 30/09/2026. Release ghi TsWebExtension 6.0.0, DNR Converter 2.0.0 và DNR Rulesets 6.0.0. [Release đã ghim](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/tag/v5.5.3.3).
- Có tag mới hơn `v5.5.3.5`, commit `8ce952f`, ngày 13/10/2026; trang này chỉ hiện hai source assets lúc khảo sát. Không coi binary 5.5.3.3 là phiên bản mới nhất đang phục vụ trên Web Store. [Tag mới hơn](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/tag/v5.5.3.5), [changelog](https://github.com/AdguardTeam/AdguardBrowserExtension/blob/master/CHANGELOG.md).
- Tài liệu nhánh `master`/Knowledge Base là trạng thái hiện tại của tài liệu, có thể mới hơn binary đối chứng; các tính năng đó là đối chiếu tài liệu, không khẳng định đã chạy xác nhận trong binary.
- So sánh **extension MV3 trên Chromium**, không dùng AdGuard desktop/MV2 để đưa ra yêu cầu không thể thực hiện trong MV3. REA là repo gốc của công cụ nghiên cứu, không phải engine lọc đang chạy: Safora hiện dùng thư viện AdGuard trực tiếp.

## Tải binary để chạy benchmark độc lập

[chrome-mv3.zip chính thức](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/download/v5.5.3.3/chrome-mv3.zip), dung lượng trang phát hành ghi 28,3 MB. SHA-256 do GitHub công bố:

```text
628b5da9749cf6b4730cf8ffe28b6afdb2b3e029c1acd918c73d7c4b2e90986e
```

[Danh sách asset và digest](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/expanded_assets/v5.5.3.3). Lúc khảo sát nguồn ban đầu, hai lần tải metadata qua CLI thất bại ở DNS/connection reset; bản ghi nghiên cứu này ban đầu chưa chạy binary. **Cập nhật kiểm chứng 24/10/2026:** tác vụ benchmark sau đó đã tải được ZIP, kiểm SHA-256 chính thức và cả 258 file sau giải nén, rồi chạy 27 mẫu. Manifest/cấu hình thật, số đo và giới hạn nằm trong [BENCHMARK-ADGUARD.md](BENCHMARK-ADGUARD.md), mục 5; raw report `test-results/adguard-head-to-head.json`. Các nhận xét “chưa chạy” trong ma trận nguồn bên dưới mô tả giai đoạn nghiên cứu ban đầu, không phủ nhận bằng chứng runtime bổ sung.

## Ma trận bằng chứng trước nâng cấp

| Tiêu chí | Safora 1.6.0 quan sát từ mã nguồn | Đối chứng / giới hạn bằng chứng |
|---|---|---|
| Tính năng | 10 danh sách tĩnh, 4 nhóm; quy tắc cá nhân và allowlist; cập nhật một nguồn Quick fixes; không có quản lý subscription URL/file tổng quát. | AdGuard có quản lý filter riêng lẻ, subscription URL/file, import/export và inverted allowlist. Đây là tính năng tài liệu hiện tại, chưa chạy kiểm chứng binary. [Filters](https://adguard.com/kb/adguard-browser-extension/features/filters/). |
| Kiến trúc | `engine.ts` dùng TsWebExtension MV3 6.0.1; DNR mạng và cosmetic/Extended CSS/scriptlet đóng gói, không viết lại matcher từ đầu. | AdGuard cùng họ engine; release 5.5.3.3 dùng 6.0.0. Thư viện công khai phân biệt static/custom filters, userrules và settings. [TsWebExtension](https://github.com/AdguardTeam/tsurlfilter/tree/master/packages/tswebextension). |
| CPU/RAM/tốc độ | `PERFORMANCE.md` có phép đo cũ 1.4/1.5 so với không extension; có overhead trên trang thường, và RAM cộng RSS không phải RAM riêng. | Chưa có phép đo cùng máy/cùng browser/cùng workload với AdGuard trong nghiên cứu này; không được suy ra Safora nhanh hơn từ kích thước ZIP hay số quy tắc. |
| Bảo mật/biên | Remote text giới hạn kích thước/thời gian, loại remote JS/scriptlet; cấu hình rollback; engine tắt mọi stealth setting. | AdGuard MV3 có Tracking protection; WebRTC mang tính toàn cục, không thể allowlist riêng từng site theo tài liệu. [Tracking protection](https://adguard.com/kb/adguard-browser-extension/features/stealth-mode/). |
| UI/UX | Popup đỏ, toggle/site, biểu đồ 7/30 ngày; giao diện đơn giản là lựa chọn người dùng; picker đã được người dùng yêu cầu bỏ khỏi popup. | AdGuard có nhiều điều khiển công khai và công cụ hỗ trợ hơn. Không coi khác màu/ít nút là lỗi kỹ thuật. Main menu và các lựa chọn khác là phạm vi sản phẩm. [Main menu](https://adguard.com/kb/adguard-browser-extension/features/main-menu/). |

## Khoảng cách có thể hành động và những điều không được suy diễn

1. **Thống kê bản Store:** `background.ts` chỉ tăng lịch sử khi có `onRuleMatchedDebug` và `installType === 'development'`; do đó biểu đồ không có dòng số mới ở bản Store. Chrome giới hạn debug feedback cho unpacked. AdGuard giải thích rằng log MV3 bản đóng gói sử dụng quy tắc **suy đoán**, còn chính xác cần unpacked. Nếu thêm log suy đoán phải gắn nhãn rõ; không cộng thành số chặn được xác nhận. [Giới hạn AdGuard MV3](https://adguard.com/kb/adguard-browser-extension/mv3-version/), [Chrome DNR](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest).
2. **Badge native là giải pháp hiển thị khác:** Chrome `setExtensionActionOptions({displayActionCountAsBadgeText:true})` hiển thị số action theo trang và giữ cài đặt qua phiên. `action.getBadgeText` có thể trả placeholder khi thiếu feedback; không dùng giá trị đó dựng lịch sử/global count. `setBadgeText` giá trị rỗng xóa badge; `text:null` với `tabId` xóa override theo tab. [Chrome action](https://developer.chrome.com/docs/extensions/reference/api/action), [Chrome ExtensionActionOptions](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest#type-ExtensionActionOptions). Đối chiếu mã Chromium: tab có entry badge, kể cả chuỗi rỗng, ưu tiên hơn native count; không có chuỗi `text` thì handler gọi `ClearBadgeText`. Suy luận triển khai là dùng null để bỏ override khi bật lại; vẫn cần xác nhận browser mục tiêu. [Chromium GetDisplayBadgeText](https://chromium.googlesource.com/chromium/src/+/121.0.6167.184/extensions/browser/extension_action.cc), [Chromium badge API](https://chromium.googlesource.com/chromium/src/+/f4947c7ad8678e57b41b542b33039dd3be30daa6/chrome/browser/extensions/api/extension_action/extension_action_api.cc).
3. **Độ mới bộ lọc:** `package.json` ghim DNR Rulesets vào snapshot 2026-10-13; `filter-updates.ts` chỉ cập nhật uAssets Quick fixes, không thay toàn bộ tĩnh/scriptlet. AdGuard có CI nâng snapshot và phân biệt expedited DNR-only với cập nhật code/script được review đầy đủ. Roadmap hợp lý là tạo PR nâng snapshot, build/validate/test rồi duyệt, không tải JS mới vào runtime. [Quy trình AdGuard](https://github.com/AdguardTeam/AdguardBrowserExtension/blob/master/README.md#auto-publish-builds).
4. **Quyền riêng tư nâng cao:** `engine.ts` truyền `stealthModeEnabled:false` và toàn bộ stealth boolean `false`. Nhãn chống tracker của Safora đúng cho filter lists, nhưng không đồng nghĩa bảo vệ WebRTC/referrer/GPC đầy đủ. Bật từng tùy chọn phải có mặc định an toàn và mô tả phạm vi/toàn cục; không bật WebRTC toàn cục âm thầm. Không yêu cầu tính năng TTL cookie vốn AdGuard MV3 cũng bỏ.
5. **Subscription rộng hơn:** `FILTER_SOURCES` cố định và một updater cho nguồn tin cậy chưa tương đương quản lý filter tổng quát. Nếu triển khai, cần schema/version, nguồn HTTPS, parser untrusted, quota, timeout/size, backoff, cache cũ, rollback, import/export; không gộp remote script vào trusted userrules. Đây là mở rộng sản phẩm, không tự động là lỗi an toàn đang bị khai thác.
6. **Quotas:** trang KB AdGuard có số 5.000 dynamic rules. Không sao chép thành giới hạn phổ quát: Chrome phân biệt safe/unsafe dynamic và phiên bản browser. Kiểm tra bằng API/chính engine; `checkResult` của Safora đã từ chối lỗi/limitations thay vì báo thành công giả.

## Điều kiện để tuyên bố hơn/kém về hiệu năng

Chạy các biến thể không extension, Safora và binary AdGuard đã kiểm hash trong profile tạm, tuần tự, cùng phiên bản browser, cùng fixture và ghi chính xác danh sách bật. Đảo thứ tự, tối thiểu ba lượt, báo median và khoảng dao động; không bật log của một bên rồi so với bên kia tắt log. Đếm request tới server để chứng minh vẫn lọc, giữ kiểm tra nội dung hợp lệ để phát hiện chặn nhầm. CPU toàn browser, RSS cộng dồn và heap của trang/worker phải ghi khác nhau; không gọi RSS tổng là RAM riêng extension. Fixture YouTube không đại diện tỷ lệ chặn live YouTube; phát hiện khác biệt phải phân biệt engine, bộ lọc và lớp bổ sung riêng của Safora. Nếu chưa chạy được AdGuard thì báo chưa đo, không đặt phần trăm tốt hơn.
