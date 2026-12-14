# Text Shortcut (Viết Tắt) — Phiếu khai báo Google Play + kịch bản video

Soạn 14/12/2026. Đây là BẢN NHÁP để Duyên dán vào Play Console; nội dung phải khớp code. Sửa code (ExpanderService, Sync, ScreenTranslateService…) thì sửa lại phiếu + `AccessibilityConsent.kt` (tăng `VERSION`).

## 1. Thông báo nổi bật trong app (đã làm)
`AccessibilityConsent.kt`: hộp thoại hiện TRƯỚC khi mở Cài đặt › Trợ năng (nút "Bật" và thẻ hướng dẫn "Mở Trợ năng"), có 2 nút "Tôi đồng ý, tiếp tục" / "Không đồng ý". Chưa đồng ý thì không mở cài đặt. Nhớ theo `VERSION`.

## 2. Permissions Declaration — AccessibilityService
**Loại app**: KHÔNG chọn "công cụ trợ năng" (app không dành cho người khuyết tật).
**Chức năng cốt lõi dùng Trợ năng** (dán):
> Text Shortcut is a typing-productivity tool for sales/customer-service staff. The Accessibility Service reads the text of the focused input field and the foreground app package name so it can detect a user-defined abbreviation (e.g. "bg") and replace it with the template the user selects. All behaviour is deterministic and rule-based: the app only inserts text the user chose; it does not send messages, click buttons or act without user input. Password fields are ignored. Typed text is not stored or transmitted off the device.
**Vì sao không dùng API khác**: bàn phím riêng (IME) không dùng được vì nhân viên muốn giữ bàn phím quen thuộc (Gboard…) và gõ viết tắt trong mọi app chat (Zalo, Messenger, Pancake); chỉ Trợ năng đọc được ô đang gõ ở app khác.
**Dữ liệu**: chữ trong ô đang gõ (xử lý trên máy, không lưu, không gửi), tên gói app đang mở. Không thu thập thông tin cá nhân/nhạy cảm; bỏ qua ô mật khẩu.
**Lưu ý code**: cửa sổ nổi dùng `TYPE_ACCESSIBILITY_OVERLAY`; `canRetrieveWindowContent=true`.

## 3. Foreground service — mediaProjection (dịch màn hình)
> Tính năng "Dịch màn hình": người dùng bấm nút, hệ thống hỏi quyền ghi màn hình; app chụp khung hình, nhận chữ (OCR, ML Kit chạy trên máy) và dịch (ML Kit on-device) rồi hiện bản dịch đè lên màn hình. Dịch vụ foreground type mediaProjection chạy chỉ trong lúc dịch, có thông báo hiển thị, người dùng dừng được bất cứ lúc nào. Ảnh màn hình không lưu và không gửi đi; mô hình dịch tải 1 lần.
Quyền: `FOREGROUND_SERVICE`, `FOREGROUND_SERVICE_MEDIA_PROJECTION`.

## 4. RECORD_AUDIO
> Dùng để ghi âm do người dùng chủ động bấm (ghi chú giọng nói; đính kèm ghi âm khi tạo mẫu/CRM). Không ghi nền, không tự ghi.

## 5. SYSTEM_ALERT_WINDOW
> Hiện nút nổi "Viết Tắt/CRM" và bảng chọn mẫu trên app chat. Người dùng cấp quyền và gỡ nút được trong app.

## 6. Data safety (gợi ý trả lời — đối chiếu lại trong Play Console)
- Có thu thập/chia sẻ dữ liệu? **Có thu thập** (chỉ khi dùng đồng bộ CRM), **không bán, không chia sẻ cho bên thứ ba** (máy chủ CRM của chính công ty là nhà cung cấp dịch vụ).
- Dữ liệu gửi đi: tên CS (định danh người dùng nội bộ) + mẫu viết tắt/đề xuất mẫu (nội dung do người dùng tạo) → loại "Thông tin cá nhân: Tên" và "Nội dung người dùng tạo khác". Mục đích: chức năng app. Có mã hoá khi truyền (HTTPS). Chữ gõ ở app khác: KHÔNG thu thập.
- Âm thanh: chỉ khi người dùng bấm ghi, đính kèm vào CRM thì được gửi; nếu không dùng tính năng đính kèm thì không gửi (khai "Có" nếu còn tính năng này).
- Xoá dữ liệu: nêu cách yêu cầu xoá (liên hệ quản trị CRM) + URL chính sách riêng tư (bước 5).

## 7. Kịch bản video (quay màn hình điện thoại, ~2–3 phút, có chữ/lời thuyết minh tiếng Anh)
**Video A — Accessibility (bắt buộc)**
1. 0:00 Mở app Text Shortcut, màn chính, dịch vụ đang TẮT. Nói: "Text Shortcut helps staff insert reply templates by typing an abbreviation."
2. 0:15 Bấm "Bật" → hiện hộp thoại thông báo nổi bật. Dừng 8 giây để đọc, cuộn hết nội dung. Bấm "Tôi đồng ý, tiếp tục".
3. 0:40 Cài đặt › Trợ năng › Text Shortcut → bật → màn xác nhận quyền của Android → Cho phép.
4. 1:00 Mở Zalo, vào 1 chat, gõ viết tắt (vd "bg") → bảng chọn mẫu hiện → chọn → mẫu được chèn vào ô. Nhấn mạnh: tin KHÔNG tự gửi.
5. 1:40 Gõ vào ô mật khẩu (vd màn đăng nhập app khác) → không có phản ứng. Nói: "Password fields are ignored."
6. 2:00 Cài đặt › Trợ năng → tắt dịch vụ, chứng minh người dùng tắt được.
**Video B — mediaProjection**: mở app dịch → bấm Dịch màn hình → hộp quyền ghi màn hình của hệ thống → thấy thông báo foreground → bản dịch hiện → bấm dừng, thông báo biến mất.
**Video C (nếu Play hỏi) — RECORD_AUDIO**: bấm nút ghi âm → hộp quyền micro → ghi → dừng, nghe lại.
Mẹo: bật "Hiển thị lần chạm" khi quay; tải lên YouTube dạng Unlisted, dán link vào phiếu.
