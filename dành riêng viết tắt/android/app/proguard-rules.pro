# R8 (thu gọn + làm rối mã) cho bản release CH Play.
# Compose, AndroidX, ML Kit đã tự mang quy tắc giữ lại (consumer rules) — chỉ khai báo phần riêng của app.

# Cầu nối WebView: JS trong trang gọi các hàm này THEO TÊN (AndroidDl.save / AndroidDl.report).
# Nếu R8 đổi tên hoặc xoá thì trang CRM bấm "tải file" sẽ không làm gì.
-keepclassmembers class com.duyen.vietat.CrmWeb$Bridge {
    @android.webkit.JavascriptInterface <methods>;
}
-keepattributes JavascriptInterface

# Giữ số dòng trong báo cáo lỗi (Play Console tự giải mã bằng mapping.txt đi kèm file .aab).
-keepattributes SourceFile,LineNumberTable
-renamesourcefileattribute SourceFile
