# Dịch màn hình — app RIÊNG để đăng CH Play

App độc lập (package/applicationId `com.duyen.dichmanhinh`), tách hẳn khỏi app CRM (`android-viettat/`) và app Viết Tắt bản Play (`dành riêng viết tắt/`). Mã dịch được chép từ `android-viettat/` (đã gồm các bản sửa menu/ô dịch 1.33).

## App làm gì
Bấm icon 🌐 nổi → **Dịch màn hình**: app chụp khung hình, nhận chữ (OCR trên máy: Trung · Nhật · Hàn · Latin), dịch sang tiếng Việt (ML Kit, trên máy) và vẽ bản dịch đè đúng chỗ chữ gốc. Có chế độ 📖 Truyện (gom bong bóng thoại), 🔄 Cuộn (tự dịch lại khi cuộn xong), chọn ngôn ngữ nguồn/Tự động. Tiếng Nga chưa quét được (ML Kit chưa có OCR chữ Cyrillic).

Khác app CRM: **không** có CRM, viết tắt, micro, trợ năng, FileProvider; màn hình chính chỉ có giải thích + 2 nút (cấp quyền nổi · Bật/Tắt).

## Quyền (khai báo tối thiểu)
| Quyền | Để làm gì |
|---|---|
| `SYSTEM_ALERT_WINDOW` | icon nổi + vẽ bản dịch đè lên màn hình |
| `FOREGROUND_SERVICE` + `FOREGROUND_SERVICE_MEDIA_PROJECTION` | giữ dịch vụ ghi màn hình chạy hợp lệ (Android 14+) |
| `POST_NOTIFICATIONS` | thông báo "Dịch màn hình đang bật" (Android 13+) |
| `INTERNET` | chỉ để tải gói ngôn ngữ dịch (~30 MB/ngôn ngữ, 1 lần) |

## Khi điền Play Console
- **Data safety:** không thu thập/chia sẻ dữ liệu người dùng; ảnh màn hình chỉ xử lý trên máy, không lưu, không gửi đi (đã có lời giải thích này trong hộp thoại lần bật đầu — `MainActivity.showDisclosure`). Mạng chỉ tải gói ngôn ngữ từ Google (ML Kit).
- **Khai báo Foreground service loại "mediaProjection":** mô tả "ghi màn hình theo yêu cầu người dùng để nhận chữ và dịch tại chỗ"; nên quay video ngắn: mở app → đọc lời giải thích → Đồng ý → bật → bấm 🌐 → Dịch.
- **Quyền "Hiển thị trên ứng dụng khác":** là chức năng cốt lõi (icon nổi + bản dịch đè).
- **Chính sách quyền riêng tư:** cần 1 trang công khai (có thể dùng mẫu trong `dành riêng viết tắt/store/legal/` rồi sửa nội dung: bỏ phần trợ năng/micro, thêm ghi màn hình xử lý trên máy).
- ⚠️ **Rủi ro bị từ chối:** Play xét kỹ app ghi màn hình/hiển thị nổi → giữ nguyên lời giải thích nổi bật, không thêm quảng cáo hay gửi dữ liệu ra ngoài.

## Build
- Push thay đổi trong `dich-man-hinh-play/` → workflow **Build Android DichManHinh** build APK debug (Artifacts: `DichManHinh-debug-apk`).
- Chạy tay workflow → thêm **AAB release ký** nếu đã có 4 Secrets `VT_KEYSTORE_BASE64`, `VT_KEYSTORE_PASSWORD`, `VT_KEY_ALIAS`, `VT_KEY_PASSWORD` (dùng chung với app Viết Tắt bản Play; nên dùng khóa tải lên RIÊNG cho app này nếu muốn tách hẳn — cách tạo xem `dành riêng viết tắt/README-vi.md` mục "Đăng lên CH Play").
- Tăng `versionCode` trong `android/app/build.gradle.kts` mỗi lần đăng bản mới.

## Còn mở
- Hồ sơ cửa hàng đã có: `store/PLAY-LISTING.md` (mô tả EN/VI, Data safety, khai báo quyền) và `store/privacy-policy.html` (điền `[[DEVELOPER_NAME]]`, `[[DEVELOPER_COUNTRY]]`, `[[CONTACT_EMAIL]]` rồi đăng lên địa chỉ https công khai). Đã có icon 512×512 + ảnh bìa 1024×500 (`store/assets/`). Còn thiếu: ảnh chụp màn hình cửa hàng (chụp từ máy thật), video minh chứng mediaProjection.
- Chưa chạy thử trên máy thật (workflow xanh = biên dịch được): thử bật → dịch trang Taobao → menu nổi, ô dịch.
- Test JVM: `test/run-comic-test.sh`, `test/run-translate-test.sh` (cần kotlinc + JDK 17; đã chạy qua).
