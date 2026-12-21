# Nguồn chứng cứ cho bộ bổ sung Safora Việt Nam

Khảo sát gốc 1.9: **24-10-2026**, truy xuất trong khoảng 03:40–04:01 UTC. Phạm vi là mã HTML/JavaScript công khai và danh sách bộ lọc chính thức, không truy cập tài khoản người dùng. Trình duyệt kiểm thử riêng xác nhận hành vi fixture; tải HTML không đồng nghĩa đã kiểm chứng mọi quảng cáo trên website trực tiếp.

## Kết luận và phạm vi khác biệt

Nguồn phát hành hiện tại (1.10.0) là `src/filters/safora-vietnam.txt`: **2 quy tắc mạng, 14 quy tắc CSS chuẩn, 10 tên miền**. Bản 1.9 có 2 mạng, 6 CSS và 4 tên miền; phần 1–4 dưới đây giữ chứng cứ gốc của đợt đó. Không thêm JavaScript quan sát DOM, bộ đếm thời gian hay một bản sao toàn bộ ABPVN. Các quy tắc gắn nhóm Việt Nam để tắt/bật và ngoại lệ website được kiểm thử cùng engine hiện có.

Khác biệt có thể kiểm chứng là cập nhật **một tên miền đã chuyển từ `.mom`/`.show` sang `.club`**, cộng ba vị trí giao diện cụ thể trên báo Việt Nam. Đây không phải bằng chứng Safora chặn tốt hơn toàn bộ sản phẩm AdGuard, và AdGuard có thể tự khắc phục các vị trí này khi nhận bộ lọc mới hoặc quy tắc người dùng.

Chỉ khảo sát lớp nguồn của các snapshot đối chứng: Safora 1.8 với `@adguard/dnr-rulesets@5.0.20261013160024`, và ZIP Chrome MV3 AdGuard 5.5.3.3 chính thức. Đọc metadata filterContent của Base 2, Tracking 3, URL 17 và ABPVN 214 ở cả hai. Không tìm thấy phạm vi tên miền/selector mới nêu dưới. Kiểm tra chuỗi nguồn không tự chứng minh hiệu quả runtime: bộ kiểm thử trình duyệt kiểm tra quy tắc rộng hơn, ngoại lệ, CSS và khả năng chặn thực sự.

Nguồn binary đối chứng: [AdGuard 5.5.3.3](https://github.com/AdguardTeam/AdguardBrowserExtension/releases/tag/v5.5.3.3), ZIP SHA-256 `628b5da9749cf6b4730cf8ffe28b6afdb2b3e029c1acd918c73d7c4b2e90986e`. Đây là bản ghim cho phép đối chiếu lặp lại, không gọi là phiên bản mới nhất trên cửa hàng.

## 1. ABPVN chính thức và thay đổi tên miền

- [Commit ghim aef1df1ce8041c4b13c8c05112d9a027fe2d3209](https://github.com/abpvn/abpvn/commit/aef1df1ce8041c4b13c8c05112d9a027fe2d3209), thời gian commit `2026-10-23T13:17:37Z`.
- [File nguồn có số dòng](https://github.com/abpvn/abpvn/blob/aef1df1ce8041c4b13c8c05112d9a027fe2d3209/filter/abpvn_adguard.txt), [raw đã ghim](https://raw.githubusercontent.com/abpvn/abpvn/aef1df1ce8041c4b13c8c05112d9a027fe2d3209/filter/abpvn_adguard.txt).
- Version trong file `20261023201736320`, 56.126 byte; SHA-256 `59514b17bae01ff4d9dc934853522c5e09af457210a8d6b1712ab32d166ffa8c`. Raw master và raw commit khớp byte tại thời điểm khảo sát.
- Dòng **109–110** chặn hai script `/client_assets/js/dataview/adsview.js` và `/client_assets/js/minijumb.js` trên `coiphim.club`, loại script và first-party. Safora bổ sung điều kiện initiator `domain=coiphim.club` và separator `^` ngay sau `.js`: vẫn khớp query phiên bản/URL kết thúc, không khớp tên lân cận `.js.map` hoặc `.js-copy`.
- Dòng **428–430** chứa `.ad-floater`, `.popunder-link`, `.promotion-popup` cho hai tên miền. Safora chỉ nhận nhánh `coiphim.club` đã kiểm chứng trực tiếp.
- Snapshot Safora cũ có các quy tắc tương đương ở `coiphim.mom`; AdGuard đối chứng có ở `coiphim.show`. Quy tắc cũ được giữ nguyên; không suy diễn chặn mọi tên miền tương tự.
- Giấy phép và tác giả: **ABPVN, GNU GPLv3**; [LICENSE tại commit](https://github.com/abpvn/abpvn/blob/aef1df1ce8041c4b13c8c05112d9a027fe2d3209/LICENSE). Chú thích trong file bộ lọc giữ attribution này.

### Xác nhận từ chính website

[Homepage coiphim.club](https://coiphim.club/) trả HTML dẫn trực tiếp cả hai script với query phiên bản. SHA-256 HTML `66009ce00749e46da11f63ce3df285c1a54950490eb5c514cc804e9eb464835b`, 70.711 byte sau giải mã nội dung HTTP. Trình phân tích HTML, bỏ qua comment, thấy **8 div `.ad-floater` và 1 div `.promotion-popup.first-pop.hide`**. `.popunder-link` được JavaScript inline tạo làm overlay trong `#site-wrapper`, liên kết tới trang đăng ký quảng cáo; selector nhắm chính overlay, không nhắm wrapper nội dung.

| Tài nguyên nguồn | SHA-256 và kích thước | Bằng chứng chức năng |
|---|---|---|
| [adsview.js](https://coiphim.club/client_assets/js/dataview/adsview.js) | `004e8530785de9e5edb0e49cfc2bbf23aaad98b338ef05cae61b5741acc06506`, 1.097 byte | `renderAd` tạo script quảng cáo bên thứ ba. Lời gọi timeout trong bản lấy về đang comment; không tuyên bố script tự chạy quảng cáo ngay khi mở homepage. |
| [minijumb.js](https://coiphim.club/client_assets/js/minijumb.js) | `022df97bf598c83e141120fad67dad3074e8c7192369f11727a63ca3fefe5288`, 792 byte | `popupWatchButton` dùng localStorage giới hạn lượt rồi mở URL đăng ký quảng cáo trong tab mới. |
| [custom.js](https://coiphim.club/client_assets/js/custom.js?v=5.0.52g) | `693f6e480faa5b9f0ecd9427a93a679265e3e249fc342ca715e8972631c96ddc`, 24.149 byte | Handler `.btn-go-info` bọc `popupWatchButton()` trong `try/catch`; phần tính ID, lưu detail và chuyển `videoinfo` nằm sau catch. Việc không có helper quảng cáo không tự ngắt luồng này. |
| [utilities.js](https://coiphim.club/js/utilities.js?v=5.0.52g) | `dd59f28a4565c9d36d9ea29a3b1ca7cc14f63ed5fc215d87e4db36c3fde678df`, 6.915 byte | Không có lời gọi `popupWatchButton` hay `renderAd` trong bản đã đọc. |

Giới hạn: kiểm tra callsite trên homepage/custom.js không phải kiểm thử phát mọi phim, DRM, đăng nhập hay mọi trang sâu. Fixture cần chứng minh điều hướng vẫn chạy khi helper bị chặn, nhưng không thay thế kiểm tra streaming thực tế.

## 2. Ba sửa CSS của báo Việt Nam

Các quy tắc dưới được Safora viết từ HTML công khai, không sao chép nội dung bài báo. Các selector là class/id/attribute đơn giản; không dùng `:has`, Extended CSS, quét text hay MutationObserver mới.

| Website và selector | Chứng cứ quan sát | Tác dụng và giới hạn |
|---|---|---|
| [Tiền Phong](https://tienphong.vn/) — `.rennab[id^="sdaWeb_"][data-position^="Web_Sda"]` | 45 div khớp cả ba điều kiện, ví dụ `sdaWeb_SdaHomeRight1` với `data-position="Web_SdaHomeRight1"`. Snapshot cũ mới có nhóm `adsWeb`/`adsMobile`. | Bổ sung thế hệ slot SDA; không ẩn mọi `.rennab`, mọi link `ad-link`, banner bài viết hoặc nội dung biên tập. HTML ban đầu đặt `display:none`; fixture phải ghi rõ mô phỏng slot đã được kích hoạt, không được tính 45 slot ban đầu ẩn là 45 quảng cáo mới chặn được. |
| [Tuổi Trẻ](https://tuoitre.vn/) — `#BalloonAdsPc` | Div footer `.bannerballoon`, chứa aside `data-atc="atc-nonstar"`, zone quảng cáo, lệnh `arfAsync.push` có guard `appSettings.allowAds`. | Ẩn đúng wrapper bóng quảng cáo; giữ footer, liên kết, nút lên đầu trang và các banner học bổng/chiến dịch biên tập. |
| [Thanh Niên](https://thanhnien.vn/) — `.section__topbanner` | Wrapper chỉ chứa `.container > .top-banner > zone` và script `arfAsync.push`; CSS inline đặt `margin-bottom:10px`. | Quy tắc cũ đã ẩn `.top-banner` phía trong. Phần bổ sung thu dọn khoảng trống outer wrapper; không gọi đây là một request quảng cáo mới bị chặn. |

Hash HTML sau giải mã gzip nếu có:

| URL | Byte | SHA-256 |
|---|---:|---|
| `https://tienphong.vn/` | 349.438 | `df8969bafe763a1b22efdd919182dbf69537555442e30f36acb5c21c41b7d0b1` |
| `https://tuoitre.vn/` | 278.591 | `16869eab9609d563b7e3b5241245e5f750b7e3083a357e0673cbd952287a41a8` |
| `https://thanhnien.vn/` | 274.459 | `d8cd77238a1c2612bd3f1f28f324385832561ce7e00f1b44cc3735c8b1cf4d62` |

Raw phục vụ điều tra nằm tạm ở `/private/tmp/safora-vn-research/`; không đóng gói toàn bài báo vào extension. Hash cho phép nhận diện snapshot đã phân tích; homepage có thể thay đổi sau mỗi lần tải.

## 3. Các ứng viên đã loại

- Cũng đọc homepage [VnExpress](https://vnexpress.net/), [Dân Trí](https://dantri.com.vn/), [VietNamNet](https://vietnamnet.vn/) và [24h](https://www.24h.com.vn/). Các vị trí/host quảng cáo nhận diện được đã có Base/ABPVN che phủ; không thêm rule trùng chỉ để tăng số lượng.
- VietNamNet `.ads-desktop`/`.ads-mobile` đã có trong Base; `.vmcadszone` đã có ABPVN. Dân Trí `dtadnetwork.com` đã có Base. Tiền Phong `aj1559.online` cũng có Base. Không chặn toàn bộ CDN hay API tin tức của các báo.
- Thanh Niên `.qadd-right[data-marked-zoneid="tn_home_box_trungnguyen"]` chứa bài viết của chuyên mục: không thêm vì mức độ phân biệt nội dung/quảng cáo không đủ rõ cho một mặc định mới.
- Không nhận toàn bộ 239 dòng khác biệt ABPVN: đa số là đổi domain, procedural rules, scriptlet, hoặc ngoại lệ tương thích cần kiểm tra riêng.
- `giovang.uno` có rule ABPVN nhưng trang/script trả 403 trong lần khảo sát; không bổ sung khi chưa xác nhận đủ từ website.

## 4. Những điều fixture phải kiểm tra

1. Cùng DOM/request trên bản Safora 1.8 và bản mới. Khi đối chiếu runtime với bản AdGuard đã ghim, cần bật ABPVN và các nhóm tương đương để tránh tạo lợi thế giả do chỉ so bộ lọc mặc định; kết quả thực chạy được ghi riêng trong VIETNAM-1.9.md.
2. Hai URL helper bị DNR chặn trước khi server nhận; script ứng dụng ở đường dẫn lân cận vẫn tải. Cùng URL loại image hoặc initiator ngoài `coiphim.club` không bị rule bổ sung chặn.
3. Các selector ẩn đúng slot; article, video, liên kết và footer bên cạnh giữ nguyên. Node thêm sau khi trang tải được CSS tự áp dụng.
4. Ngoại lệ website, tắt nhóm Việt Nam, tắt bảo vệ toàn cục đều khôi phục phần bổ sung; bật lại hoạt động như cũ.
5. Không đưa mã quảng cáo của website thật vào thực thi trong fixture. Chỉ dùng script kiểm tra vô hại, cấu trúc slot và guard điều hướng tối thiểu.
6. Không diễn giải việc loại bỏ wrapper rỗng thành phần trăm chặn mạng tăng lên. Không diễn giải số request/slot mô phỏng thành tỷ lệ chặn toàn web.


## 5. Mở rộng 1.10.0 — ngày 25-10-2026

Khảo sát HTML công khai khoảng **14:48–14:49 UTC**, không thực thi mã quảng cáo thật. Các quy tắc dưới do Safora viết theo cấu trúc vị trí, chỉ dùng CSS chuẩn có phạm vi tên miền. Đối chiếu Base 2 và ABPVN 214 trong snapshot `@adguard/dnr-rulesets@5.0.20261013160024`; kiểm thử trước/sau trên Chrome xác nhận riêng wrapper, không chỉ tìm chuỗi nguồn.

| Nguồn | Selector mới | Chứng cứ và phần giữ lại |
|---|---|---|
| [Tinh Tế](https://tinhte.vn/) | `li.ads-middle` | Một LI chỉ chứa hai BR quanh `.pro-container > div > .infeed-ads > ins.adsbygoogle`. ABPVN đã ẩn `.pro-container` nhưng để lại wrapper/BR; giữ LI thảo luận và class gần giống. |
| [Kênh14](https://kenh14.vn/) | `aside.kta-ad-col`, `.ads-left-sidebar` | ASIDE chỉ có hai vùng Admicro và lời gọi có guard; sidebar chỉ có `admzonelocp47s7` và guard. Giữ cột biên tập, class gần giống và banner nội dung `.tammi-box__banner`. |
| [Báo Tin Tức](https://baotintuc.vn/) | `.rennab[id^="sdaWeb_"][data-position^="Web_Sda"]` | 36 slot khớp đủ ba điều kiện. Giữ `.rennab` có vị trí biên tập hoặc thiếu thuộc tính. |
| [VietnamPlus](https://www.vietnamplus.vn/) | `.rennab[id^="sdaWeb_"][data-position^="Web_Sda"]` | 32 slot cùng dạng. Không ẩn `.zone-1`/`.zone-2`, article hoặc ID gần giống thiếu class. |
| [CafeBiz](https://cafebiz.vn/) | `.adstimeline`, `.admnearfooter` | Hai wrapper timeline chỉ có zone `485335`/`485338` và script khởi tạo; wrapper gần footer chỉ có `admzone8309` và guard Admicro. Giữ `.item`, `.menu_footer`, `.info`, `.footernew`. |
| [Báo Mới](https://baomoi.com/) | `.ad-banner-list.block` | Hai wrapper chỉ có DIV quảng cáo `BaoMoi_MastheadInline`/`_2`, là anh em với `.bm-card` trong `.list.content-list`. Không ẩn tổ tiên của bài viết, `.block` hoặc `.content-list` riêng lẻ. |

Các slot SDA ban đầu có `display:none`; fixture kích hoạt chúng để thử ngăn xuất hiện lại. Không gọi số slot nguồn là số quảng cáo thực sự đã hiển thị hoặc số request bị chặn. Các wrapper khác có thể chỉ còn khoảng trống sau bộ lọc nền; quy tắc mới thu gọn phần ngoài đó.

Tinh Tế là trường hợp có chủ đích: ABPVN dòng 706 có `tinhte.vn##.pro-container`, dòng 882 có `@@||tinhte.vn$generichide`; Base có `##.ads-middle`. Quy tắc explicit mới xử lý LI trong khi giữ ngoại lệ generic. Cùng markup ở miền khác có thể đã bị Base ẩn; đối chứng ngoài miền kiểm **hành vi giữ nguyên so với 1.9**, không ép phải hiện. Tắt nhóm Việt Nam cũng gỡ ngoại lệ ABPVN, nên Base có thể ẩn LI này dù quy tắc Safora đã tắt. Harness kiểm chính xác tương tác đó.

| HTML sau giải mã HTTP | Byte | SHA-256 |
|---|---:|---|
| `https://tinhte.vn/` | 1.959.361 | `9db23cc52c037556b6761544a2b02d54402cd86328f5a52fad9d464f9fd2ad9a` |
| `https://kenh14.vn/` | 361.174 | `6b69312c493e583458bc28457b852977d17ea52be17823b2fe5ece4f2e89eecc` |
| `https://baotintuc.vn/` | 231.027 | `a13360e12470c0436bb4d9a2578e0d3a49a29bf48949ad2a636056e3286a2bbd` |
| `https://www.vietnamplus.vn/` | 254.491 | `bcb1cb9f31e226aaab4106ca03e6f8bf06fe5864ce74f78a9742d665ad429737` |
| `https://cafebiz.vn/` | 419.143 | `5d81803990bd92ae685219935daa62c3f057c328309cff6d349d5a12a4082825` |
| `https://baomoi.com/` | 420.171 | `c5be013fc5b37dc16cb7c91fea29cd26761a5a1c4fdb54e89eec8726ab6877bc` |

Không thêm VOV/VTC vì các vị trí được nhận diện đã có Base che phủ; không dùng HTML chuyển hướng của tên miền cũ làm chứng cứ cho chính tên miền đó. GameK/aFamily còn là ứng viên, chưa nằm trong bản này. Snapshot phục vụ điều tra ở `/private/tmp/safora-coverage-research/` và `/private/tmp/safora-extra-publishers/`, không đóng gói nội dung bài viết vào extension.
