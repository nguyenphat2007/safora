# Đối chiếu kiến trúc hiệu năng: Safora, AdGuard MV3, uBO Lite

Ngày kiểm chứng: **24/10/2026**. Đây là khảo sát mã nguồn/tài liệu chính thức; không phải phép đo CPU/RAM uBO Lite. Không suy ra thứ hạng hiệu năng từ ngôn ngữ lập trình, kích thước ZIP hoặc số rule.

## Phiên bản và nguồn

- Safora trước đợt sửa: **1.7.0**, TsWebExtension **6.0.1** trong lockfile. Kết quả đo AdGuard của đợt trước nằm riêng ở [BENCHMARK-ADGUARD.md](BENCHMARK-ADGUARD.md).
- AdGuard đối chứng binary trước đó: **Chrome MV3 5.5.3.3**, TsWebExtension **6.0.0**. Đợt này đọc lại tài liệu MV3 hiện hành; không gọi binary đã ghim là phiên bản Store mới nhất. [Release chính thức](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/tag/v5.5.3.3).
- uBlock Origin Lite: release **2026.1021.1354**, commit **5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85**, phát hành 21/10/2026. Manifest nguồn Chromium ghi cùng version và Chrome tối thiểu 122.0. Release có thể được Store duyệt chậm hơn. [Release](https://github.com/uBlockOrigin/uBOL-home/releases/tag/2026.1021.1354), [manifest đã ghim](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/manifest.json).
- Mã uBOL hiện nằm ở `uBlockOrigin/uBOL-home/chromium`, không dùng đường dẫn `gorhill/uBlock/platform/mv3` cũ làm bằng chứng cho bản mới. Các file được tải trực tiếp từ raw GitHub theo commit trên và đọc tại máy; các liên kết bên dưới trỏ về cùng commit.

## Bằng chứng có thể áp dụng

### 1. Native DNR giảm việc quyết định request trong JavaScript

Static rules được đóng gói; dynamic rules tồn tại qua phiên và nâng cấp; session rules bị xóa khi browser đóng hoặc extension nâng cấp. Chrome thực thi rule đã đăng ký mà không cần một message JavaScript cho từng quyết định chặn. Quota vẫn áp dụng, gồm phân biệt safe/unsafe dynamic. Không lấy số giới hạn cũ trên blog làm hằng số chung. [Chrome DNR](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest).

**Áp dụng:** Safora đã dùng DNR cho chặn mạng. Mục tiêu hợp lý là giảm công việc phụ quanh nó; không cần chuyển lại những rule vốn đã native. Tỷ lệ “95% gánh nặng” cần định nghĩa và đo CPU; tỷ lệ rule không tương đương tỷ lệ chi phí.

### 2. Worker có thể ngủ; trạng thái phải khôi phục được

Chrome thường kết thúc extension worker sau 30 giây không hoạt động; event/API có thể đặt lại bộ đếm. Biến toàn cục mất khi worker kết thúc. Vì vậy cần persist dữ liệu cần thiết, khôi phục khi thức dậy, tránh heartbeat để giữ worker thường trực. [Vòng đời service worker Chrome](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle).

**Áp dụng:** cache có giới hạn trong một vòng đời worker là hợp lệ; “stateless hoàn toàn” không phải yêu cầu. Batch ghi có giới hạn độ trễ và retry hữu hạn phù hợp hơn ghi từng event hoặc đợi lâu đến khi worker bị dừng. Cần kiểm chứng ngủ tự nhiên khi không gắn DevTools/worker debugger.

### 3. uBOL phân loại thời điểm nạp, vẫn cần mọi frame

`scripting-manager.js` đăng ký cosmetic theo website và scriptlet tại `document_start`; generic cosmetic tại `document_idle` và chỉ với chế độ Complete. Cả ba dùng `allFrames:true`. Scriptlet có MAIN/ISOLATED world và fallback origin. [Mã đăng ký](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/scripting-manager.js).

**Áp dụng:** trì hoãn scriptlet chống anti-adblock có thể làm lỡ script trang đầu tiên; bỏ all-frames có thể mất quảng cáo trong iframe. Chỉ hoãn UI công cụ không cần cho lọc hoặc dữ liệu chẩn đoán. Chrome giải thích `document_start` chạy trước DOM/script trang, trong khi `document_idle` được chọn sau khi DOM hoàn tất; frame matching là riêng từng frame. [Content scripts](https://developer.chrome.com/docs/extensions/develop/concepts/content-scripts).

### 4. Cosmetic thường có thể dùng CSS; procedural vẫn cần JavaScript

uBOL `css-specific.js` tra hostname bằng tìm kiếm nhị phân, dùng Set cho selector/exception, cache theo ngữ cảnh top/frame; selector thường được ghép thành CSS. Procedural selector đi qua API riêng. [Mã CSS theo website](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/scripting/css-specific.js).

uBOL `css-generic.js` xử lý node mới cùng thay đổi class/id, dùng hash/Set/Map, gom mutation bằng timer 64 ms và gom chèn CSS qua animation frame. Có logic dừng survey khi quá nhiều lần không tìm thấy selector hoặc DOM yên. [Mã generic](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/scripting/css-generic.js).

Procedural API có observer, `querySelectorAll`, gom lần thực thi bằng animation frame và ngân sách theo selector. Node bị xóa cũng có thể kích hoạt đánh giá lại; selector trước đó khớp có thể cần bỏ ẩn. [Mã procedural](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/scripting/css-procedural-api.js).

**Áp dụng:** chỉ `addedNodes` không bảo toàn mọi ngữ nghĩa: thay đổi text/attribute/sibling/ancestor có thể làm kết quả procedural đổi. Chỉ chuyển selector tương đương sang CSS native; giữ Extended CSS/scriptlet cần thiết. Các ngân sách bỏ qua selector quá tốn tài nguyên là lựa chọn đánh đổi của uBOL, không tự động đáp ứng yêu cầu giữ toàn bộ khả năng của Safora.

### 5. Tài liệu quảng bá không đủ để kết luận không có công việc nền

README/FAQ uBOL mô tả kiến trúc declarative rất nhẹ. Tuy nhiên source release hiện tại còn có nhập/cập nhật danh sách, user rules, alarms, message `keepAlive` khi đang tải filter. Do đó không lặp lại câu FAQ “không bao giờ gọi server từ xa” như sự thật của mọi cấu hình hiện tại. [Background đã ghim](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/background.js), [quản lý ruleset](https://github.com/uBlockOrigin/uBOL-home/blob/5b1bb0cbf5a713fa1e323c540901fbc8ac7e1b85/chromium/js/ruleset-manager.js).

FAQ hiện hành cũng nói cần benchmark toàn browser với chức năng tương đương để đánh giá CPU/RAM, generic cosmetic cần Complete, và MV3 không chuyển được mọi filter của full uBO. [FAQ chính thức](https://github.com/uBlockOrigin/uBOL-home/wiki/Frequently-asked-questions-%28FAQ%29). Đối chiếu chế độ Optimal với Safora có generic filtering sẽ làm phép so không tương đương.

### 6. Safora dùng engine AdGuard đầy đủ, còn công việc ngoài DNR

Thư viện `node_modules/@adguard/tswebextension/dist/index.mv3.js` bản 6.0.1 có `RequestEvents` và `WebRequestApi.start()` đăng ký các event request/navigation. Mã xử lý phục vụ ngữ cảnh frame, cookie rules, injection và log; không được xóa toàn bộ listener rồi vẫn khẳng định giữ tính năng. Đây là bằng chứng của dependency Safora, không khẳng định mọi cấu hình binary AdGuard giống hệt. [Repository engine chính thức](https://github.com/AdguardTeam/tsurlfilter/tree/master/packages/tswebextension).

AdGuard MV3 giữ cosmetic/scriptlet ngoài DNR, bộ lọc đóng gói cập nhật theo phiên bản, Quick Fixes dùng dynamic rules. Filtering log bản đóng gói chỉ suy đoán rule; chính xác cần unpacked/debug. [Tài liệu MV3](https://adguard.com/kb/adguard-browser-extension/mv3-version/).

**Áp dụng:** giảm cache trùng/metadata thống kê trong Safora và công việc UI trước. Việc thay engine bằng mô hình precompiled injection kiểu uBOL là một dự án tương đương ngữ nghĩa riêng, cần kiểm domain/exceptions/frame/user rules/cookie/scriptlets. Không coi đó là refactor nhỏ bảo toàn mặc nhiên.

## Điều kiện nghiệm thu trung thực

Đây là kết luận kỹ thuật từ các nguồn trên, không phải số đo của đối thủ:

1. Không thể hứa “0 MB” hoặc “không chậm dù 1 ms”: native matcher, CSS matching và scriptlet vẫn chạy ở browser/renderer; worker ngủ chỉ loại một phần chi phí.
2. Có thể xác nhận giữ nguyên toàn bộ dữ liệu rule/scriptlet bằng hash, và không có regression trong tập kiểm thử đã chạy. Không suy rộng thành chặn 100% quảng cáo hoặc mọi anti-adblock tương lai.
3. Benchmark trước/sau phải cùng snapshot filter, browser, quyền, trạng thái logging và workload. Báo CPU browser, RSS cộng process và JS heap riêng; không tráo RSS thành RAM riêng extension.
4. Thử website bình thường, DOM thay đổi, frame/SPA và request quảng cáo; kiểm nội dung hợp lệ còn hoạt động. Đo tải lại sau worker ngủ để phát hiện race injection.
5. Bản này chỉ nghiên cứu kiến trúc uBOL; muốn kết luận Safora nhẹ hơn uBOL cần một benchmark binary riêng. Không tái sử dụng số đo AdGuard 1.7 như số đo mới sau refactor.

## Hash nguồn uBOL đã đọc

| File dưới `chromium/` | SHA-256 |
|---|---|
| `manifest.json` | `533f599df9f06e62915fe18c937b41543ef4ef8317be17d70d339f1b86fa29b9` |
| `js/background.js` | `1cd9af16b1a2560eceb02af0e722a19c012cd582b80f901362ad8e4fbea36739` |
| `js/scripting-manager.js` | `970356f9b7fd59b3dd6be4b263dbd260f155f83bc2aa67631c466c63db0c6909` |
| `js/scripting/css-specific.js` | `a333bb4ccbb1d849320e1c42b5ff632b9a5ddf6612a3c74c53aadb5b350ca9af` |
| `js/scripting/css-generic.js` | `19cc0014c5af7317b1cf4bc011470f2a06c1e59c26a3f722996666a304f96964` |
| `js/scripting/css-procedural-api.js` | `cf5effd5ce562556dee74de3cfd4f0ac8d9202b6e74818a66b9842ee573241c8` |
