plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    // APP RIÊNG "Dịch màn hình" cho CH Play — tách hẳn khỏi app CRM (android-viettat/) và app Viết Tắt bản Play ("dành riêng viết tắt/").
    // ⚠️ applicationId KHÔNG đổi được sau khi đã đăng lần đầu lên Play Console — đổi ở đây TRƯỚC khi tạo app trên Play nếu muốn tên khác.
    namespace = "com.duyen.dichmanhinh"
    compileSdk = 36
    defaultConfig { applicationId = "com.duyen.dichmanhinh"; minSdk = 26; targetSdk = 36; versionCode = 1; versionName = "1.0" }
    // KÝ RELEASE (CH Play): đọc từ biến môi trường do GitHub Secrets đưa vào (cùng bộ Secrets VT_* với app Viết Tắt bản Play). Không đặt khóa/mật khẩu trong repo.
    signingConfigs {
        create("release") {
            val ks = System.getenv("VT_KEYSTORE_PATH")
            if (!ks.isNullOrEmpty()) {
                storeFile = file(ks); storePassword = System.getenv("VT_KEYSTORE_PASSWORD")
                keyAlias = System.getenv("VT_KEY_ALIAS"); keyPassword = System.getenv("VT_KEY_PASSWORD")
            }
        }
    }
    buildTypes {
        getByName("release") {
            isMinifyEnabled = false
            if (!System.getenv("VT_KEYSTORE_PATH").isNullOrEmpty()) signingConfig = signingConfigs.getByName("release")
        }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    kotlinOptions { jvmTarget = "17" }
}
dependencies {
    // Không dùng Compose: màn hình chính chỉ là vài nút/chữ nên dùng View thường cho nhẹ app.
    implementation("androidx.core:core-ktx:1.13.1")
    // Giống app CRM: OCR chạy trên máy (Trung/Nhật/Hàn/Latin) + dịch trên máy + nhận diện ngôn ngữ (gói ngôn ngữ tải 1 lần ~30MB/ngôn ngữ).
    implementation("com.google.android.gms:play-services-tasks:18.2.0")
    implementation("com.google.mlkit:text-recognition-chinese:16.0.1")
    implementation("com.google.mlkit:text-recognition:16.0.1")
    implementation("com.google.mlkit:text-recognition-japanese:16.0.1")
    implementation("com.google.mlkit:text-recognition-korean:16.0.1")
    implementation("com.google.mlkit:translate:17.0.3")
    implementation("com.google.mlkit:language-id:17.0.6")
}
