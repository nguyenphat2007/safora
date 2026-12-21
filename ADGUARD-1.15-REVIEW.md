# Review độc lập phần tích hợp AdGuard trong Safora 1.15

Ngày 26/10/2026. Phạm vi: đọc mã `rule-source-log.ts`, wiring trong `engine.ts`/`background.ts`, hiển thị nhật ký/ngày bộ lọc ở `options.ts`, AST/preprocessor của quy tắc cá nhân và các bài kiểm thử liên quan. Không mở trình duyệt trong review này; không thay thế kết quả kiểm thử trình duyệt và đo hiệu năng của báo cáo phát hành.

## Hai phát hiện đã được sửa

| Phát hiện ban đầu | Sửa đã kiểm tra | Bằng chứng |
|---|---|---|
| Sự kiện DNR chờ trong hàng đợi có thể tra source map mới sau khi dynamic ID được tái sử dụng, dẫn tới gắn sai nguồn | Chụp generation ngay lúc nhận sự kiện, trước `serial()`; xóa map trước khi đổi engine; chỉ công bố map sau cấu hình thành công hoặc rollback; resolver từ chối generation khác cả trước và sau await | Unit kiểm lookup đang chờ và sự kiện nhận trước khi thay map đều trả `undefined`; lookup ở generation mới đọc nguồn mới. |
| Timeout hai giây có thể lặp cho từng request và làm hàng đợi điều khiển ứng dụng chờ lâu | Lần lỗi/timeout đầu tiên đặt `failedGeneration`; các lookup tiếp theo không gọi lại source map đến khi cấu hình đổi | Unit gửi 100 ID ứng viên qua map lỗi, chỉ một lần truy cập; kiểm riêng timeout không thử lặp; sau `replace()` tra cứu hoạt động trở lại. |

Không còn phát hiện chưa xử lý trong phạm vi review này. Không tuyên bố đã chứng minh phần mềm không còn lỗi.

## Các thuộc tính đã kiểm tra trong mã

- Khi nhật ký tắt, resolver không giữ map hoạt động và không gọi `getRulesById`; `declarativeLogEnabled` vẫn false. Tính năng dùng sự kiện block/debug sẵn có, không thêm lớp thu thập ngữ cảnh request.
- Bộ đếm mạng chỉ tăng một lần trong đường xử lý hiện có; tra nguồn chỉ bổ sung dữ liệu vào bản ghi, không tạo lượt chặn mới.
- Mã DNR vẫn được giữ khi không tra được nguồn. UI dùng `textContent` để hiển thị rule; không biến nguồn bộ lọc thành HTML thực thi.
- Một DNR có nhiều nguồn được giữ tổng số nguồn; hiển thị tối đa ba dòng, mỗi dòng 500 ký tự cộng dấu rút gọn. Cache kết quả tối đa 128 mục; nhật ký phiên vẫn có giới hạn 500 sự kiện.
- Ngày bộ lọc lấy trường `updated` của snapshot, thiếu thông tin hiển thị chưa biết; không gán ngày build cho nguồn.
- Công tắc scriptlet dùng AST nên giữ rule mạng/CSS chứa literal `+js(` hoặc `//scriptlet(`, đồng thời nhận cú pháp ABP và ngoại lệ scriptlet. `prepareUserRules()` dùng preprocessor Chromium MV3 cho nhánh cá nhân; đầu vào đã lưu không bị thay bằng bản sau xử lý.

## Kiểm thử chạy riêng trong review

`node --experimental-strip-types --test tests/rule-source-log.test.ts`: **4/4 đạt**, không lỗi. Kiểm opt-in/cache, generation/cấu hình thay đổi, lỗi/timeout và retry sau reconfigure, giới hạn cache/độ dài. Đây là kiểm thử resolver với source map giả lập; các bài kiểm AST khác được đọc cùng bằng chứng engine AdGuard thật trong mã kiểm thử, không gộp thành kết quả browser của review này.

## Giới hạn còn lại

- Tra cứu vẫn nằm trong hàng đợi tuần tự. Khi có lỗi map, lần thử đầu tiên có thể làm thao tác giao diện chờ khoảng hai giây; circuit ngăn việc lặp lại timeout cho những request sau trong cùng cấu hình. Không gọi đây là đường xử lý hoàn toàn không chờ.
- Timeout không hủy I/O bên trong API AdGuard. Nếu Promise cũ hoàn thành muộn, kết quả không được dùng cho generation mới; mã mới không cung cấp cơ chế hủy I/O mà thư viện không có.
- Circuit là lựa chọn bảo toàn khả năng thao tác: sau lỗi, nguồn chi tiết tạm không có cho đến lần cấu hình engine kế tiếp; ID DNR vẫn hiển thị.
- Thông tin nguồn là các dòng tạo ra DNR, không chứng minh mọi dòng đều khớp cùng request. Không dùng thông tin này làm điểm số độ phủ hoặc tăng thống kê.
- Thông tin chặn chính xác dựa trên API debug của extension unpacked. Review không xác nhận tính năng tương đương trên bản Store, và không chứng minh cải thiện CPU/RAM khi bật chẩn đoán.

## Review bằng chứng phát hành

Đọc lại báo cáo đối chiếu chức năng bốn bên: 20 nhóm kiểm/quan sát bản 1.14, 23 bản 1.15, 20 uBOL, 20 AdGuard. Mục trình sửa quy tắc cá nhân của uBOL được ghi không áp dụng; quan sát URLhaus không bị biến thành điểm xếp hạng. Hai lỗi thông báo ở Options AdGuard được giữ nguyên; chỉ được phân loại riêng sau khi mọi assertion chức năng và đọc lại cấu hình cuối đã đạt. Kết quả dùng lại được khóa bằng SHA-256 của từng tệp gói chính thức. Không thấy lỗi assertion lọc nào bị che bởi phân loại này.

Tính lại bảy hàng số đo CPU/RAM/frame từ đủ 12 mẫu trong `adguard-comparison-performance.json`: trung vị, min/max và làm tròn khớp bảng báo cáo. Không có process sinh/thoát trong cửa sổ đo; cả 100 yêu cầu mẫu mỗi lượt bị ngăn trước máy chủ; checksum gói và dynamic/session rules giữ nguyên. Cửa sổ nghỉ 15,018–15,036 giây, tải máy một phút 4,21–10,42 được ghi đúng. Kết luận khoảng Safora chồng lấn và chưa chứng minh nhẹ hơn ổn định phù hợp dữ liệu; uBOL dùng CPU thấp hơn trong bài thử, Safora có pha DOM thấp hơn nhưng CPU nghỉ trung vị cao hơn AdGuard. Không suy ra xếp hạng toàn diện hoặc chi phí nhật ký đang bật.

Phiên bản/integrity dependency trong lockfile, giấy phép trong bản dựng và hash nguồn chính thức được đối chiếu với hồ sơ nguồn; chúng khớp. Review này đọc bằng chứng đã tạo, không chạy lại Chrome hay đo hiệu năng đồng thời với runner.
