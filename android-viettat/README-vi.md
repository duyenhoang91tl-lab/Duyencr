# Text Shortcut (Android, trước đây "Duyên CRM") — CRM + gõ tắt trên điện thoại

App gồm các tab (CRM · Viết tắt · 💰 Tra giá · ✍ Gõ dịch):
- **CRM**: chạy web CRM ngay trong app (đăng nhập giữ nguyên, nút Back quay lại, chọn file để nhập, **đính kèm như Claude: 📷 Máy ảnh / 🖼 Ảnh / 📁 Tệp / 🎙 Ghi âm mới / 🎵 chọn file ghi âm** (hiện khi bấm ô tải tệp của CRM, tự lọc theo loại tệp ô đó cho phép; chọn được nhiều tệp nếu ô cho phép), xuất Excel qua bảng chia sẻ của Android). Mọi tính năng mới của CRM có ngay, không cần cài lại app.
- **Viết tắt**: gõ tắt trong mọi ô chat (mô tả bên dưới).

Gõ từ viết tắt/từ khoá trong bất kỳ ô chat nào (Zalo, Messenger, Pancake…) → hiện popup chọn nội dung → chèn. Dữ liệu **lấy từ CRM**
(tab Zalo AI → ⌨️ Viết tắt): mục CHUNG của team + mục RIÊNG của bạn. App chỉ ĐỌC; muốn thêm/sửa thì sửa trên CRM rồi bấm **☁ CRM** trong app để cập nhật.

## Cài đặt
1. Tải **VietTat.apk** (tên file giữ nguyên, app hiện tên **Text Shortcut** (đổi 14/12/2026 để lên CH Play; trước đây "Duyên CRM")) ở trang Release `viettat-latest` của repo (hoặc mục Artifacts của lần chạy "Build Android VietTat") → mở file trên điện thoại → cho phép "Cài từ nguồn không rõ".
2. Mở app, vào tab **CRM** đăng nhập như bình thường. **Không cần nhập gì thêm**: kết nối CRM đã mặc định, app tự lấy tên CS từ tài khoản đang đăng nhập rồi tự tải kho Viết tắt (mục CHUNG + mục RIÊNG của bạn) mỗi lần mở app; bấm **☁ CRM** khi muốn cập nhật ngay.
3. Bấm **Bật dịch vụ "Viết Tắt" trong Trợ năng** → bật dịch vụ. (Android sẽ cảnh báo vì dịch vụ Trợ năng đọc được ô gõ — app chỉ dùng để nhận diện từ viết tắt.)
4. Mở ô chat, gõ viết tắt → hiện **màn chọn to**: cuộn xem hết chữ + hình; **bấm 1 lần = chọn/bỏ chọn** (chọn được nhiều cái 1 lúc), **bấm đúp vào hình = phóng to xem full, bấm đúp lần nữa = thu nhỏ**; cuối màn có ✕ Đóng · Chia sẻ · Chèn. *Chèn*: chữ nối bằng xuống dòng vào ô chat; 1 hình thì dán thẳng, nhiều hình/ghi âm thì mở bảng chia sẻ của Android (Android không dán được nhiều hình cùng lúc). *Chia sẻ*: luôn mở bảng chia sẻ. Biến: `{ngày} {ngày mai} {giờ} {thứ} {tên} {tên khách}`.

## Mục tự tạo trên máy
Vẫn tạo được (nút **+**), lưu riêng trong điện thoại, KHÔNG lên CRM. Nút **+ Hình ảnh** / **+ File âm thanh** chọn được **nhiều tệp cùng lúc** (từ bản 1.21). Mục lấy từ CRM có thư mục tên "CRM · …" và bị ghi đè mỗi lần cập nhật.
Thư mục con trên CRM (vd `Túi tiền/Cổ`, `Túi tiền/Lắc`) hiện thành **dropdown cây mẹ/con** (từ bản 1.22): bấm nút 📁 ở đầu danh sách → ▸/▾ xổ/thu thư mục con, bấm tên = lọc (chọn mẹ gồm cả con cháu); khi thêm/sửa viết tắt chọn thư mục cũng bằng cây này; tạo thư mục con bằng cách gõ `Mẹ › Con` ở "+ Thư mục". Ảnh kèm của mục CRM được tải về khi bấm **☁ CRM** (lần đầu có thể lâu tuỳ số hình) và hiện cùng các lựa chọn chữ. **Tệp ghi âm** đính kèm ở CRM (form Viết tắt → "Chọn tệp ghi âm", ≤10 tệp, mỗi tệp ≤10MB) cũng được tải về cùng lúc và hiện như 🎤 Ghi âm (chèn/chia sẻ giống ghi âm tự tạo); tệp chưa tải được thì bỏ qua, bấm ☁ CRM lần nữa để thử lại.

## Xem & sửa mục lấy từ CRM (từ bản 1.23)
Bấm vào mục có nhãn **☁ CRM** → hộp mở ra cho xem ĐỦ nội dung: chữ, **hình hiện thu nhỏ**, ghi âm có nút **▶ Nghe**. Sửa được viết tắt/từ khoá/nội dung; bản sửa là **BẢN CÁ NHÂN HOÁ — chỉ trên máy này** (không đổi trên CRM, người khác không bị ảnh hưởng) và được giữ qua mọi lần ☁ CRM. Mục đã cá nhân hoá có nhãn **☁ CRM · ✎ cá nhân hoá** và nút **↩ Khôi phục bản chung từ CRM**. Mục CRM không có nút Xoá và không đổi được thư mục. Nếu mục gốc bị xoá trên CRM, bản của bạn được giữ thành mục riêng ở thư mục "Chung". (Hình/ghi âm chưa tải về máy thì bấm ⋮ › ☁ Cập nhật từ CRM.)

## ✍ Gõ dịch (từ bản 1.28)
Tab thứ 3 ở thanh dưới (✍ **Gõ dịch**): gõ 1 câu (vd "trời hôm nay đẹp quá") → app tự nhận ngôn ngữ đang gõ và tự dịch sau khi ngừng gõ ~0,6 giây. Chọn ngôn ngữ đích ở dropdown **Dịch sang** (Anh, Trung, Nhật, Hàn, Nga, Tây Ban Nha, Pháp, Đức, Thái, Indonesia… ~20 ngôn ngữ; app nhớ lựa chọn lần trước). Bấm **📋 Sao chép** để chép kết quả rồi dán đâu tùy ý. Dịch trên máy bằng ML Kit: lần đầu mỗi cặp ngôn ngữ cần mạng để tải gói (~30MB), sau đó dùng offline. Test logic: `android-viettat/test/run-godich-test.sh` (cần kotlinc ≥ 1.9).

## 🌐 Dịch màn hình + truyện tranh (từ bản 1.29)
Menu ⋮ › **🌐 Dịch màn hình** → cấp quyền hiển thị trên ứng dụng khác + quay màn hình → hiện **icon tròn 🌐 thu nhỏ** nổi trên màn hình (từ bản 1.30; mờ khi rảnh + né mép từ 1.31): **kéo** để đổi chỗ (thả ra tự hít vào mép trái/phải), **bấm** để bung menu (hiện mượt, tự né mép dưới/phải màn hình), bấm lại icon (hoặc chọn Dịch/Xoá) để thu về. Rảnh 3 giây icon tự mờ đi cho đỡ vướng; chạm vào là rõ lại. Menu gồm: **🌐 Dịch màn hình** (chữ Việt đè lên chữ gốc) · **Ngôn ngữ** (Tự động/Anh/Nhật/Trung/Hàn/Nga/Tây Ban Nha — Nga chưa quét được) · **📖 Truyện** · **🔄 Cuộn** · **🧹 Xoá bản dịch** · **✕ Tắt dịch** · dòng trạng thái. Hai nút dành cho truyện tranh:
- **📖 Truyện: Bật** — gom các dòng chữ thành từng **bong bóng thoại** rồi dịch cả câu (không dịch vụn từng dòng); chữ căn giữa trong ô bong bóng; truyện tiếng Anh viết HOA toàn bộ được hạ thành chữ thường trước khi dịch cho đúng nghĩa; manga chữ dọc đọc từ phải sang trái.
- **🔄 Cuộn: Bật** — kéo cuộn (webtoon) thì **bản dịch trượt theo tay** (từ bản 1.34; app dò xem nội dung dời bao nhiêu pixel rồi dời bản dịch theo; dò không chắc thì xoá bản dịch như trước), **dừng cuộn ~0,5 giây là tự dịch lại** để chuẩn vị trí và dịch phần mới lộ ra, không phải bấm Dịch mỗi lần. Ô trạng thái bên cạnh cho biết đang cuộn / đang dịch / đã dịch bao nhiêu khối. Nên bật cả 📖 Truyện + 🔄 Cuộn khi đọc truyện.
Lần đầu mỗi ngôn ngữ cần mạng để tải gói dịch (~30MB). Giới hạn: khi cuộn nhanh hoặc nền trơn/lặp bản dịch có thể lệch vài pixel cho tới khi dừng (lúc đó dịch lại cho chuẩn); nội dung mới lộ ra chỉ được dịch sau khi dừng; chữ dọc tuỳ ML Kit đọc được; màn hình có video/ảnh động sẽ khiến chế độ Cuộn dịch lại liên tục (tắt 🔄 khi đó). Kiểm thử trên máy tính: gom bong bóng `android-viettat/test/run-comic-test.sh`, dò độ dời cuộn `android-viettat/test/run-scroll-test.sh`.

## 🏷 Chip bấm nhanh + ô tìm trong bảng chọn viết tắt (từ bản 1.34)
Khi gõ viết tắt và bảng chọn hiện lên, đầu bảng có **chip lọc giống bảng "\\" trên máy tính**: hàng 1 là mã (TC Tiếp cận · TV Tư vấn · BG Báo giá · XL Xử lý từ chối · C Chốt · G Giục chuyển khoản · HD Hướng dẫn đo size · CS Chăm sóc sau mua), hàng 2 là Sale (1 Ngà … 6 Ngọc) rồi Thư mục. Bấm chip để lọc, bấm lại để bỏ; các chip kết hợp với nhau (VD: sale 1 + BG). Bấm icon **🔍** ở thanh dưới để **mở rộng** bảng (cao hơn, hiện bàn phím) và gõ **tìm trong nội dung mẫu** (bỏ dấu, hoa/thường, đủ mọi từ). Đang lọc/tìm thì tìm trong **toàn bộ kho mẫu** (tối đa 40 mẫu), "✕ Bỏ lọc" để quay lại các mẫu khớp chữ đang gõ. Các mục đã tick vẫn giữ khi đổi lọc. Tên sale hiện dùng danh sách mặc định (chưa đồng bộ từ CRM). Logic lọc: `SnipFilter.kt`, test `test/run-snipfilter-test.sh`.

## 🔘 Nút nổi Viết Tắt — lướt mẫu không cần gõ viết tắt (từ bản 1.35)
Khi đã bật Trợ năng, ở ô chat của Zalo/Messenger/Pancake… sẽ hiện **một nút tròn icon Viết Tắt** ngay trên góc phải ô gõ. **Bấm nút** là mở bảng mẫu ngay (40 mẫu đầu của toàn kho + "Xem thêm"; dùng chip Mã · Sale · Thư mục hoặc 🔍 để lọc). Chọn mẫu rồi bấm Chèn → mẫu được **nối vào cuối** ô chat (không có chữ viết tắt để thay). **Nhấn giữ nút** = tắt; bật lại ở app › ⋮ › "🔘 Bật nút nổi Viết Tắt". Nút không hiện ở ô mật khẩu và trong chính app Viết Tắt. Gõ viết tắt như cũ vẫn bung bảng bình thường.

## 🧭 Hướng dẫn cho người mới (từ bản 1.36)
Khi Trợ năng chưa bật, đầu tab **Viết tắt** hiện thẻ "Bắt đầu trong 3 bước" kèm 2 nút: **Mở Trợ năng** và **Mở thông tin app**. Máy Android 13+ cài APK ngoài CH Play sẽ bị khoá công tắc ("Cài đặt bị hạn chế"): vào Thông tin app › ⋮ › "Cho phép cài đặt bị hạn chế" rồi quay lại bật Viết Tắt. Gõ viết tắt xong **không bấm cách**. Máy Xiaomi/Oppo/Samsung: Cài đặt › Pin › Viết Tắt › "Không hạn chế" để app không bị tắt ngầm.

## 🌐 Lần đầu dùng Dịch màn hình (từ bản 1.37)
Lần đầu bấm ⋮ › "🌐 Dịch màn hình" hiện hộp giải thích 3 việc: bật quyền "Hiển thị trên ứng dụng khác", chọn "Toàn bộ màn hình" (hoặc đúng app cần dịch) khi máy hỏi quyền chụp màn hình, rồi bấm nút nổi **Dịch** ở app cần dịch (**Xoá** bỏ bản dịch, **Tắt** dừng). Chỉ hiện 1 lần.

## 🎁 Mã bốc thăm (từ bản 1.53, 2026-12-15)
Menu ⋮ › **🎁 Mã bốc thăm**: nhập **SĐT khách** (+ tên khách nếu muốn), **ngày** (mặc định hôm nay, dạng năm-tháng-ngày) và **số mã** (1–5) → bấm **Tạo mã** → CRM sinh mã (vd `T12-K7M2QX`) → bấm **Copy câu gửi khách** rồi dán vào chat.
- Cần **đăng nhập CRM ở tab CRM** trước (app dùng chính phiên đăng nhập đó để gọi CRM; không lưu mật khẩu/token ở đâu cả). Chưa đăng nhập → hộp báo mở tab CRM.
- Mã chỉ **có hiệu lực khi khách có đơn POS** (CRM tự khớp) — hộp này chỉ TẠO mã. Cùng SĐT + cùng ngày đã có mã chờ → báo trùng lô, không tạo thêm (cần thêm thì nhờ admin).
- Mạng chậm báo "chưa tạo xong" thì KHÔNG bấm tạo lại ngay — mở CRM xem khách đã có mã chưa.
- Test phần kiểm tra đầu vào: `android-viettat/test/run-lucky-test.sh` (cần kotlinc ≥ 1.9, như các test khác).

## Build
Tự động bằng GitHub Actions (`.github/workflows/build-android.yml`). Tự build trên máy: Android Studio mở thư mục này (hoặc `gradle assembleDebug` với Gradle 8.11.1 + JDK 17, AGP 8.10.1, compileSdk/targetSdk 36).

## Dùng trên iPhone / không muốn cài APK
Mở web CRM bằng Chrome (Android) hoặc Safari (iPhone) → menu → **Thêm vào màn hình chính / Cài đặt ứng dụng**. CRM đã có manifest + biểu tượng nên mở như app (không thanh địa chỉ).

## Cập nhật app
Từ bản có khóa ký cố định (versionCode 3 trở đi), tải VietTat.apk mới và cài ĐÈ lên bản cũ (giữ nguyên dữ liệu). Nếu đang dùng bản cũ hơn (ký bằng khóa tạm), phải **gỡ app cũ một lần** rồi cài bản mới — Android không cho cài đè khác chữ ký. Khóa ký nằm trong repo (`app/keystore/`), chỉ để cài thủ công; muốn lên Play Store thì đổi sang keystore riêng đặt trong GitHub Secrets.

## Kiểm thử Data.kt trên máy tính (không cần điện thoại)
`android-viettat/test/run-store-test.sh` chạy `StoreOverrideTest.kt` (18 ca: bản cá nhân hoá mục CRM, ☁ CRM không ghi đè, khôi phục, mục bị xoá khỏi CRM, danh sách rỗng, lưu/đọc lại, nhập file) trên JVM. Cần: `kotlinc` ≥ 1.9, JDK 17+ (có `javac`), `android.jar` (chỉ để biên dịch) và mã nguồn `org.json` (stleary/JSON-java) — đặt đường dẫn qua biến `KT`, `AJAR`, `JSONSRC`.

## 🏷 Tên sale 1–6 theo CRM (1.39)
Chip **Sale** trong bảng chọn lấy tên do admin gán ở CRM (Zalo AI › ⌨️ Viết tắt › 🏷 Gán mã sale). Máy nhận bảng mới sau **⋮ › Cập nhật từ CRM**; chưa gán thì dùng Ngà, Thủy, Phương Anh, Thương, Nguyệt, Ngọc. Chú giải mã có thêm **BH Bảo hành**.

## Nút CRM thứ hai ở mép màn hình (bấm không có tác dụng)
Không phải app vẽ: đó là **Nút Trợ năng nổi của Android** gắn với dịch vụ Viết Tắt nên app không tự gỡ được. Gỡ: menu ⋮ › **Gỡ nút CRM nổi của hệ thống** (mở trang dịch vụ) › **Lối tắt** › tắt **Nút Trợ năng**; hoặc Cài đặt › Hỗ trợ tiếp cận › Nút Trợ năng › bỏ chọn Viết Tắt. Tên mục khác nhau tuỳ hãng máy. Nút CRM **tròn, trắng** của app vẫn giữ (kéo đi đâu cũng được).

## 💰 Tab Tra giá / Đơn mẫu (từ bản 1.41, 2026-12-12)
Cùng chức năng với mục "Tra giá / Đơn mẫu" của trang web Viết tắt (xem docs/VIET-TAT-WEB.md): tra giá như Tạo đơn của CRM, lên đơn mẫu gửi khách (số thứ tự, giảm còn, quà tặng, Tổng đơn + ship hoặc freeship), tên + SĐT khách mặc định ẩn, bấm 📋 để sao chép. Tab này mở `viettat.html?gia=1` trên cùng máy chủ web CRM nên **dùng chung mã với web** — sửa trên web là app có ngay, không cần cài lại; cần có mạng. Bản riêng `dành riêng viết tắt/` KHÔNG có tab này (chạy offline, không có máy chủ).

### Bản 1.47: 🔮 Mệnh & chỉ số ngay trong bảng chọn viết tắt
Nút **🔮** cạnh 💰 ở thanh dưới của bảng chọn (nơi hiện khi gõ viết tắt) mở màn **Mệnh & chỉ số** phủ full màn hình: gõ ngày sinh khách (15/03/1990, hoặc chỉ năm 1990) → ra mệnh (tính theo âm lịch, nạp âm, màu tương hợp/tương sinh/nên tránh) và, nếu đủ ngày, chỉ số thần số học (ngày·tháng·năm, đường đời, chỉ số năm). Hai nút **📋 Chép mệnh / Chép chỉ số** ra câu sẵn gửi khách để dán vào ô chat. Dùng đúng trang `viettat.html?menh=1` và thư viện chung với CRM/Pancake nên công thức giống hệt. "← Bảng chọn" quay lại bảng chọn.

### Bản 1.46: kiểm tra kho · sửa tên SP · freeship 1 ô tích · nút ✕
- Trong 💰 Tra giá có ô **📦 Kiểm tra kho** (gõ tên SP/mã hàng → Kiểm tra).
- Tên sản phẩm trong đơn mẫu sửa được trước khi sao chép (xoá trắng = tên gốc).
- Freeship: chỉ còn 1 ô tích; không tích = cộng ship 40k.
- Bảng chọn: ✕ thành nút tròn, bỏ chữ "Chưa chọn"; mở Tra giá thì ẩn thanh dưới (trước đó đè lên nút Sao chép đơn mẫu).

### 💰 Tra giá ngay trong bảng chọn viết tắt (bản 1.44)
Bảng chọn nổi (bấm nút nổi / gõ viết tắt) có thêm nút **💰** ở thanh dưới (cạnh 🔍 và ➕). Bấm 💰 → trang **Tra giá** (cùng trang với tab 💰 Tra giá, `viettat.html?gia=1`) phủ lên bảng chọn để tra trực tiếp, khỏi mở app chính; bấm **← Bảng chọn** để quay lại (mục đang chọn vẫn còn). Code: `GiaPanel.kt` + nút trong `Picker.kt`. Địa chỉ trang ghép bằng `GiaUrl.kt` (có test `test/run-giaurl-test.sh`; lỗi cũ: tên miền có dấu chấm bị coi là tệp nên thành `https://viettat.html`).
