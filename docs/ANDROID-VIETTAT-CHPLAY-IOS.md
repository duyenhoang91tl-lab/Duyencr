# App Viết Tắt (android-viettat/) — lên CH Play được không? Có làm iOS được không?
Rà soát 14/12/2026 (đọc code + chính sách Google Play, CHƯA nộp bản nào). Cập nhật khi chính sách đổi.

## Kết luận ngắn
- **CH Play: LÀM ĐƯỢC NHƯNG KHÔNG PHẢI "ĐẨY LÀ LÊN".** Có 3 việc phải làm trước (target API 36, bản .aab + khoá ký riêng, bỏ/giải trình quyền nhạy cảm) và 1 rủi ro bị từ chối nằm ở **Trợ năng (AccessibilityService)**.
- **iOS: KHÔNG chuyển được app này.** App viết bằng Kotlin/Compose cho Android và dựa vào những thứ iPhone không cho app bên thứ ba làm (đọc ô gõ của app khác, nút nổi đè lên app khác, chụp/quét màn hình app khác). iOS chỉ làm được bản KHÁC (xem cuối).

## A. Chặn cứng — phải sửa mới nộp được
1. **targetSdk = 34 → phải 36.** Từ 31/08/2026 app mới và bản cập nhật phải nhắm Android 16 (API 36), không thì Play Console không cho nộp. Sửa `app/build.gradle.kts` (`compileSdk`, `targetSdk` = 36), nâng AGP/Kotlin/Compose tương ứng, rồi kiểm tra lại: nút nổi (SYSTEM_ALERT_WINDOW), dịch màn hình (MediaProjection), cửa sổ bàn phím/adjustResize. Phải test trên máy Android 16.
2. **Play không nhận APK mới — chỉ nhận .aab.** Workflow hiện chỉ chạy `assembleDebug` (APK debug). Cần thêm job `bundleRelease` ra `.aab`.
3. **Khoá ký:** `app/keystore/viettat-debug.jks` + mật khẩu nằm công khai trong repo → KHÔNG được dùng cho Play. Tạo keystore "upload" riêng, để trong GitHub Secrets (không commit), bật **Play App Signing**. Giữ nguyên khoá cũ cho bản APK tải thủ công (khoá ký của Play KHÁC khoá này nên người đã cài APK phải gỡ cài lại khi chuyển sang bản Play, vì Android không cho cài đè khác chữ ký).
4. **Tài khoản nhà phát triển Google Play** (phí một lần ~25 USD). Tài khoản cá nhân mới thường phải chạy **thử nghiệm kín với ~12 người trong 14 ngày** mới được lên bản chính thức (xem Play Console, quy định có thể đổi); tài khoản tổ chức (có mã D-U-N-S) thường không bị điều kiện này.
5. **Chính sách quyền riêng tư (URL công khai) + biểu mẫu An toàn dữ liệu (Data safety).** App gọi GAS/Worker của CRM (Sync.kt, CrmWeb.kt, ComboStore.kt) nên phải khai dữ liệu gửi đi (mẫu tin, tên CS, phiên đăng nhập...). Chưa có trang chính sách nào trong repo.
6. **Đổi tên hiển thị:** `android:label="Duyên CRM"` trong khi app là "Viết Tắt" — Play đối chiếu tên/icon/mô tả với chức năng thật.

## B. Rủi ro bị từ chối — Trợ năng (`ExpanderService`)
Chính sách Google Play (AccessibilityService API): API này dành cho người khuyết tật; app KHÔNG phải công cụ trợ năng (không đặt `isAccessibilityTool`) vẫn được dùng NẾU:
- có **thông báo nổi bật trong app** (không chỉ nằm trong chính sách riêng tư) nói rõ đọc dữ liệu gì, dùng làm gì, người dùng **bấm đồng ý**;
- điền **Phiếu khai báo quyền (Permissions Declaration)** trong Play Console + **video quay luồng thông báo/đồng ý**;
- không tự ý lập kế hoạch/hành động thay người dùng (tự động theo luật cố định kiểu "gõ X thì chèn Y" thì được).
Viết tắt = kích hoạt theo chữ người dùng gõ rồi chèn mẫu, gần với "tự động theo luật cố định" nên **có cơ sở xin duyệt**, nhưng người duyệt có thể từ chối vì đọc nội dung ô chat của app khác (Zalo, Messenger...). Không có gì đảm bảo trước. Việc cần làm: (1) màn hộp thoại đồng ý đầu tiên trước khi gửi người dùng sang Cài đặt › Trợ năng (code: `StartGuide.kt`/`MainActivity.kt`); (2) soạn lời giải trình + video; (3) KHÔNG lưu/gửi nội dung ô gõ ra ngoài máy (chỉ so khớp viết tắt trên máy) và nói rõ điều đó.
Lưu ý khác: người cài từ Play **không bị** khoá "Cài đặt bị hạn chế" như APK ngoài — đây là lợi thế lớn cho người dùng phổ thông.

## C. Cần khai báo thêm
- **MediaProjection (Dịch màn hình):** khai "loại dịch vụ foreground" `mediaProjection` trong Play Console + video minh hoạ. OCR/dịch chạy TRÊN MÁY (ML Kit) — nói rõ trong chính sách/An toàn dữ liệu rằng ảnh màn hình không gửi đi.
- **SYSTEM_ALERT_WINDOW (nút nổi, bảng dịch):** hợp lệ nhưng phải giải thích; người dùng tự cấp quyền.
- **RECORD_AUDIO:** cần lý do rõ trong khai báo; nếu không dùng thật thì **xoá** khỏi manifest để khỏi bị hỏi.
- App gói thêm ML Kit (OCR Trung/Nhật/Hàn/Latin ~ vài chục MB) → kích thước bản .aab, kiểm tra giới hạn tải về.

## D. iOS
- Không có API tương đương AccessibilityService; không có nút nổi đè app khác; không quét màn hình app khác liên tục. Nên **không thể** port tính năng "gõ viết tắt ở mọi app" và "dịch màn hình".
- Cách khả thi trên iPhone (làm app RIÊNG bằng Swift, cần Mac + Xcode + Apple Developer ~99 USD/năm):
  1. **Bàn phím tuỳ chỉnh (Keyboard Extension):** gõ viết tắt/chọn mẫu ngay trong bàn phím; cần người dùng bật "Cho phép truy cập đầy đủ" nếu muốn đồng bộ mẫu từ CRM. Hợp lý nhất với nhu cầu viết tắt.
  2. Dùng **web CRM sẵn có** (PWA "Thêm vào Màn hình chính"): xem/tra mẫu, bấm sao chép rồi dán — không cần app store.
  3. "Thay thế văn bản" của iOS (Cài đặt › Cài đặt chung › Bàn phím): người dùng tự nhập, KHÔNG nhập hàng loạt từ app được.
- Dịch màn hình trên iOS: chỉ có hướng ghi màn hình qua Broadcast Extension (ReplayKit), phức tạp, bị Apple xét kỹ — không khuyến nghị.

## E. Các bước đề xuất (mỗi bước 1 file, push main, ghi HANDOFF)
1. `app/build.gradle.kts`: compileSdk/targetSdk 36 + nâng thư viện (+ sửa mọi cảnh báo biên dịch).
2. `.github/workflows/build-android-play.yml`: build `bundleRelease` (.aab), ký bằng secrets `PLAY_KEYSTORE_B64`, `PLAY_KEYSTORE_PASSWORD`, `PLAY_KEY_ALIAS`, `PLAY_KEY_PASSWORD`; KHÔNG đụng workflow APK thủ công.
3. `AndroidManifest.xml` + `strings.xml`: đổi tên app, bỏ quyền không dùng (RECORD_AUDIO nếu thừa).
4. Màn "Thông báo nổi bật + đồng ý" trước khi mở Trợ năng (Compose, 1 file) + test.
5. `docs/privacy-policy.html` (đăng lên Cloudflare Pages/Worker để có URL) + bảng Data safety soạn sẵn.
6. Duyên làm trong Play Console: tạo tài khoản, tạo app, điền Phiếu Trợ năng + video + khai báo foreground service, tải .aab lên thử nghiệm nội bộ/kín.
(Bước 1–5 là việc của code; bước 6 chỉ Duyên làm được.)

## Nguồn
- Chính sách Play về AccessibilityService: https://support.google.com/googleplay/android-developer/answer/10964491
- Yêu cầu target API: https://support.google.com/googleplay/android-developer/answer/11926878
