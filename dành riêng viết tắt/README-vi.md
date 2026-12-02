# Dành riêng Viết Tắt — bản NHÂN BẢN để phát triển riêng & đăng CH Play

Thư mục này là **bản sao độc lập** của app Android "Viết Tắt" (`android-viettat/` của CRM). Mã nguồn y hệt app hiện tại (tab CRM + tab Viết tắt, gõ tắt bằng dịch vụ Trợ năng, ảnh/ghi âm, cây thư mục, cá nhân hoá mục CRM…) — nhưng **không dùng chung gì** với app cũ: sửa ở đây không ảnh hưởng `android-viettat/`, và ngược lại.

## Khác app cũ (đã chỉnh sẵn)
| Mục | App cũ (`android-viettat/`) | Bản riêng (thư mục này) |
|---|---|---|
| applicationId | `com.duyen.vietat` | `com.duyen.vietatriengtu` (**đổi trong `android/app/build.gradle.kts` TRƯỚC khi tạo app trên Play** — không đổi được về sau) |
| Tên hiển thị | Duyên CRM | Viết Tắt |
| Khóa ký | khóa debug công khai trong repo | **không có khóa trong repo**; release ký bằng khóa của bạn qua GitHub Secrets |
| targetSdk / compileSdk | 34 | **36** (Play bắt buộc API 36 từ 31/8/2026) |
| AGP / Gradle | 8.5.2 / 8.7 | 8.9.1 / 8.11.1 |
| Workflow | `build-android.yml` (đẩy Release `viettat-latest`) | `build-android-rieng.yml` (chỉ Artifacts, **không** đụng Release cũ) |
| Phiên bản | 1.25 (code 26) | 1.0 (code 1) |

Đường dẫn trong app: mã Kotlin ở `android/app/src/main/java/com/duyen/vietat/` (giữ nguyên package để khỏi đổi 8 file; `applicationId` mới mới là định danh trên Play).

## Build
- **Tự động:** push `main` có đổi thư mục này → workflow *Build Android VietTat RIENG* build APK debug (tải ở mục Artifacts của lần chạy) để cài thử.
- **Trên máy:** Android Studio mở thư mục `android/` (hoặc `gradle assembleDebug`, Gradle 8.11.1 + JDK 17).
- **Kiểm thử Data.kt:** `android/test/run-store-test.sh` (xem hướng dẫn trong đầu file).

## Đăng lên CH Play
1. **Tạo khóa tải lên (1 lần, giữ kỹ — mất là rất phiền):** `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
2. **GitHub → Settings → Secrets and variables → Actions → New repository secret**, tạo 4 secret: `VT_KEYSTORE_BASE64` (kết quả `base64 -w0 upload.jks`), `VT_KEYSTORE_PASSWORD`, `VT_KEY_ALIAS` (vd `upload`), `VT_KEY_PASSWORD`.
3. **Actions → Build Android VietTat RIENG → Run workflow** → tải artifact **VietTatRieng-release-aab** (`app-release.aab`).
4. Play Console: tạo app mới (cần tài khoản nhà phát triển) → tải AAB lên → bật **Play App Signing**.
5. **Chính sách Play cần chuẩn bị (app dùng dịch vụ Trợ năng — Play xét kỹ):**
   - Khai báo **"Sử dụng API AccessibilityService"** trong Play Console + video demo ngắn cho thấy app chỉ đọc ô gõ để nhận diện viết tắt và chèn nội dung bạn chọn.
   - **Chính sách quyền riêng tư** (URL công khai) nêu rõ: dịch vụ Trợ năng chỉ dùng để nhận diện từ viết tắt, không thu thập/gửi nội dung gõ đi nơi khác; quyền ghi âm (`RECORD_AUDIO`) và Internet dùng để làm gì.
   - Điền mục **Data safety**; màn hình mô tả cách bật dịch vụ Trợ năng trong lần mở đầu (Play yêu cầu thông báo nổi bật trước khi xin bật).
6. Mỗi lần phát hành bản mới: tăng `versionCode` (và `versionName`) trong `android/app/build.gradle.kts`.

## Việc còn mở (xem HANDOFF.md đầu file)
- App vẫn mặc định kết nối **CRM Duyên** (URL GAS/Worker trong `Sync.kt`: `DEFAULT_URL`, `DEFAULT_WEB`) để giữ tính năng y hệt. Muốn bản Play độc lập hẳn với CRM thì đổi/bỏ 2 hằng số đó và tab CRM.
- Bản web/PWA `viettat.html` KHÔNG được nhân bản vào đây (chỉ app Android).
- targetSdk 36 + AGP mới **chưa thử trên máy thật** — xem lần chạy workflow đầu tiên rồi cài thử APK (đặc biệt viền màn hình/bàn phím do Android 15+ bật toàn màn hình mặc định).
