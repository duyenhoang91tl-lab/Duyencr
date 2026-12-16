# Dành riêng Viết Tắt — bản NHÂN BẢN để phát triển riêng & đăng CH Play

Thư mục này là **bản sao độc lập** của app Android "Viết Tắt" (`android-viettat/` của CRM). Mã nguồn y hệt app hiện tại (tab CRM + tab Viết tắt, gõ tắt bằng dịch vụ Trợ năng, ảnh/ghi âm, cây thư mục, cá nhân hoá mục CRM…) — nhưng **không dùng chung gì** với app cũ: sửa ở đây không ảnh hưởng `android-viettat/`, và ngược lại.

## Khác app cũ (đã chỉnh sẵn)
| Mục | App cũ (`android-viettat/`) | Bản riêng (thư mục này) |
|---|---|---|
| applicationId | `com.duyen.vietat` | `com.duyen.smartexpand` (**đổi trong `android/app/build.gradle.kts` TRƯỚC khi tạo app trên Play** — không đổi được sau) |
| Máy chủ | ghi cứng CRM Duyên (Apps Script + Worker) | **không có địa chỉ nào trong mã**; chạy **offline**, máy chủ là tuỳ chọn (menu ⋮ › Kết nối máy chủ, chỉ https) |
| Tab CRM | luôn hiện | chỉ hiện khi tự nhập địa chỉ web (tên "Web") |
| Lần đầu mở | màn trống/tải CRM | có **công bố Trợ năng** (Đồng ý/Không) + 3 mục viết tắt mẫu theo ngôn ngữ máy |
| Ngôn ngữ | tiếng Việt | **8 ngôn ngữ** (EN mặc định, vi, es, pt-BR, fr, de, ja, id) cho toàn bộ giao diện; chính sách pháp lý 8 ngôn ngữ ở `store/legal/` |
| Tên hiển thị | Duyên CRM | **SmartExpand** (mọi ngôn ngữ; sửa ở `android/i18n/t_core.py` → `app_name`/`svc_label`) |
| Khóa ký | khóa debug công khai trong repo | **không có khóa trong repo**; release ký bằng khóa của bạn qua GitHub Secrets |
| targetSdk / compileSdk | 34 | **36** (Play bắt buộc API 36 từ 31/8/2026) |
| Sao lưu / mạng | mặc định | `allowBackup=false`, cấm HTTP thường; chế độ soi lỗi WebView chỉ ở bản debug |
| Workflow | `build-android.yml` (đẩy Release `viettat-latest`) | `build-android-rieng.yml` (chỉ Artifacts, **không** đụng Release cũ) |
| Phiên bản | 1.33 (code 34) | 1.1 (code 2) |
| Gõ dịch | tab ✍ Gõ dịch + Dịch màn hình (nút nổi) | **có tab ✍ Gõ dịch** (giống hệt bản CRM); **KHÔNG có Dịch màn hình** (cần quyền chụp màn hình/nút nổi, Play xét kỹ) |

Mã Kotlin ở `android/app/src/main/java/com/duyen/vietat/` (giữ package cũ để khỏi đổi 8 file; `applicationId` mới mới là định danh trên Play). Mọi tính năng gõ tắt (chữ/hình/ghi âm, cây thư mục, biến `{tên}`, xuất/nhập file, tự bấm nút ảnh khi gửi nhiều hình) giữ nguyên.

## Tab ✍ Gõ dịch (từ 1.1)
- Gõ 1 câu → tự nhận ngôn ngữ → dịch sang ngôn ngữ chọn ở dropdown (~21 ngôn ngữ, nhớ lần chọn trước) → nút **📋 Sao chép**. Dịch bằng ML Kit **ngay trên máy**; lần đầu mỗi ngôn ngữ cần mạng tải gói (~30MB), sau đó dùng offline.
- Thanh tab dưới **luôn hiện**: [🏠 Web — chỉ khi đã nhập địa chỉ web] · ⌨ Viết tắt · ✍ Gõ dịch.
- Mã: `GoDich.kt` + `GoDichLogic.kt` (cùng nội dung bản CRM); test JVM `android/test/run-godich-test.sh` (cần kotlinc; thư mục tên tiếng Việt thì đặt `LC_ALL=C.UTF-8` và `JAVA_TOOL_OPTIONS="-Dfile.encoding=UTF-8 -Dsun.jnu.encoding=UTF-8"`).
- **Khi điền Data safety trên Play:** văn bản gõ ở tab Gõ dịch được xử lý TRÊN MÁY (không gửi đi); mạng chỉ dùng để tải gói ngôn ngữ ML Kit từ Google. Cập nhật `store/PLAY-LISTING.md` + chính sách quyền riêng tư nếu muốn nêu rõ.

## Tài liệu đăng Play (thư mục `store/`)
- `store/privacy-policy.html` + `store/legal/*.html` — chính sách quyền riêng tư, điều khoản, cam kết **8 ngôn ngữ**; điền thông tin nhà phát triển bằng `store/fill-legal.py`.
- `store/LISTINGS.md` — tên/mô tả ngắn/mô tả dài cho listing từng ngôn ngữ.
- Chuỗi giao diện: sửa bảng dịch trong `android/i18n/t_*.py` rồi chạy `python3 android/i18n/gen_strings.py` (KHÔNG sửa tay `strings.xml`).
- `store/PLAY-LISTING.md` — mô tả cửa hàng EN/VI, khai báo Trợ năng + video cần quay, Data safety, checklist, **rủi ro bị từ chối**.

## Build
- **Tự động:** push `main` có đổi thư mục này → workflow *Build Android VietTat RIENG* build APK debug (tải ở mục Artifacts của lần chạy) để cài thử.
- **Trên máy:** Android Studio mở thư mục `android/` (hoặc `gradle assembleDebug`, Gradle 8.11.1 + JDK 17).
- **Kiểm thử Data.kt:** `android/test/run-store-test.sh` (xem hướng dẫn trong đầu file).

## Đăng lên CH Play
1. **Tạo khóa tải lên (1 lần, giữ kỹ — mất là rất phiền):** `keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`
2. **GitHub → Settings → Secrets and variables → Actions → New repository secret**, tạo 4 secret: `VT_KEYSTORE_BASE64` (kết quả `base64 -w0 upload.jks`), `VT_KEYSTORE_PASSWORD`, `VT_KEY_ALIAS` (vd `upload`), `VT_KEY_PASSWORD`.
3. **Actions → Build Android VietTat RIENG → Run workflow** → tải artifact **SmartExpand-release-aab** (`app-release.aab`).
4. Play Console: tạo app mới (cần tài khoản nhà phát triển) → tải AAB lên → bật **Play App Signing**.
5. **Chính sách Play cần chuẩn bị (app dùng dịch vụ Trợ năng — Play xét kỹ):**
   - Khai báo **"Sử dụng API AccessibilityService"** trong Play Console + video demo ngắn cho thấy app chỉ đọc ô gõ để nhận diện viết tắt và chèn nội dung bạn chọn.
   - **Chính sách quyền riêng tư** (URL công khai) nêu rõ: dịch vụ Trợ năng chỉ dùng để nhận diện từ viết tắt, không thu thập/gửi nội dung gõ đi nơi khác; quyền ghi âm (`RECORD_AUDIO`) và Internet dùng để làm gì.
   - Điền mục **Data safety**; màn hình mô tả cách bật dịch vụ Trợ năng trong lần mở đầu (Play yêu cầu thông báo nổi bật trước khi xin bật).
6. Mỗi lần phát hành bản mới: tăng `versionCode` (và `versionName`) trong `android/app/build.gradle.kts`.

## Việc còn mở (xem HANDOFF.md đầu file)
- **Chưa build/chạy thử trên máy thật** (phiên làm việc không có Android SDK): chạy workflow, cài APK, thử Android 15/16.
- Nhờ người bản ngữ/luật sư rà bản dịch AI (UI + pháp lý); điền thông tin nhà phát triển bằng `fill-legal.py`; khai Trader status (DSA) nếu bán ở EU.
- Cân nhắc **tắt tính năng tự bấm nút ảnh** của app chat ở bản Play đầu tiên (rủi ro bị từ chối cao nhất, xem `store/PLAY-LISTING.md` mục 6).
- Chốt `applicationId`, tạo khóa upload + 4 Secrets, làm đồ hoạ (icon 512, ảnh bìa, ảnh chụp), quay video khai báo Trợ năng.
- Bản web/PWA `viettat.html` KHÔNG được nhân bản vào đây (chỉ app Android).

## Quy tắc chuỗi giao diện (BẮT BUỘC)
- Mọi chuỗi giao diện sửa/thêm ở bảng dịch `android/i18n/t_*.py` (mỗi key đủ 8 ngôn ngữ: en, vi, es, pt, fr, de, ja, id). **KHÔNG sửa tay `strings.xml`** — file đó TỰ SINH, sửa tay sẽ bị ghi đè hoặc lệch nguồn (đã từng làm mất 3 chuỗi nút nổi và gây build đỏ).
- Sau khi sửa bảng dịch chạy: `python3 android/i18n/gen_strings.py` (sinh lại) rồi `python3 android/i18n/gen_strings.py --check` (đủ ngôn ngữ, khớp %1$s/%1$d) và `--verify` (strings.xml khớp 100% bảng dịch).
- CI "Build Android VietTat RIENG" chạy `--check` + `--verify` trước khi build: lệch là ĐỎ ngay. Test: `node tools/test-play-i18n-sync.js` (có phá thử).
