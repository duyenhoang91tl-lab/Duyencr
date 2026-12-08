plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    namespace = "com.duyen.vietat"
    compileSdk = 34
    defaultConfig { applicationId = "com.duyen.vietat"; minSdk = 26; targetSdk = 34; versionCode = 32; versionName = "1.31" }
    // KHÓA KÝ CỐ ĐỊNH (nằm trong repo, dùng chung cho mọi lần build): để bản APK mới CÀI ĐÈ được bản cũ trên điện thoại.
    // Khóa debug tự sinh của GitHub Actions đổi mỗi lần build -> Android báo xung đột chữ ký. Khóa này không bảo mật (repo công khai) —
    // chỉ dùng cài thủ công; muốn bảo mật/đưa lên Play Store thì tạo keystore riêng và để trong GitHub Secrets.
    signingConfigs {
        getByName("debug") {
            storeFile = file("keystore/viettat-debug.jks"); storePassword = "duyencrm2026"
            keyAlias = "duyencrm"; keyPassword = "duyencrm2026"
        }
    }
    buildFeatures { compose = true }
    composeOptions { kotlinCompilerExtensionVersion = "1.5.14" }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
dependencies {
    implementation(platform("androidx.compose:compose-bom:2024.06.00"))
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.activity:activity-compose:1.9.0")
    implementation("androidx.core:core-ktx:1.13.1")
    // DỊCH MÀN HÌNH (Duyên 08/12/2026): nhận chữ Trung trên ảnh chụp màn hình (OCR chạy ngay trên máy, gói chữ Hán đóng kèm app) + dịch Trung→Việt trên máy (gói dịch tải 1 lần ~30MB/ngôn ngữ).
    implementation("com.google.mlkit:text-recognition-chinese:16.0.1")
    implementation("com.google.mlkit:translate:17.0.3")
    // 6 NGÔN NGỮ (Duyên 08/12/2026): Anh/Tây Ban Nha = Latin, Nhật, Hàn (Trung đã có) + nhận diện ngôn ngữ từng khối chữ cho chế độ Tự động. Tiếng Nga: ML Kit KHÔNG có OCR Cyrillic nên chưa quét được.
    implementation("com.google.mlkit:text-recognition:16.0.1")
    implementation("com.google.mlkit:text-recognition-japanese:16.0.1")
    implementation("com.google.mlkit:text-recognition-korean:16.0.1")
    implementation("com.google.mlkit:language-id:17.0.6")
}
