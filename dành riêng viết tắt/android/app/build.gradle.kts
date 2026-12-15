plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android {
    // namespace = tên package của mã nguồn (giữ nguyên để không phải đổi 8 file .kt); applicationId = ĐỊNH DANH TRÊN CH PLAY (riêng, khác app cũ com.duyen.vietat).
    // ⚠️ applicationId KHÔNG đổi được sau khi đã đăng lần đầu lên Play Console — đổi ở đây TRƯỚC khi tạo app trên Play nếu muốn tên khác.
    namespace = "com.duyen.vietat"
    compileSdk = 36
    defaultConfig { applicationId = "com.duyen.smartexpand"; minSdk = 26; targetSdk = 36; versionCode = 9; versionName = "1.8" }
    // KÝ RELEASE (CH Play): đọc từ biến môi trường do GitHub Secrets đưa vào (xem README-vi.md). Không có biến => bản release không ký (chỉ debug dùng được).
    // KHÔNG đặt khóa/mật khẩu trong repo. Bản debug dùng khóa debug mặc định của Android (không dùng khóa công khai của app cũ).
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
            // R8: thu gọn + làm rối mã (Play Console báo "Tối ưu hoá mã DEX: Thấp, làm rối 0%" khi để false). Quy tắc riêng ở proguard-rules.pro.
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
            if (!System.getenv("VT_KEYSTORE_PATH").isNullOrEmpty()) signingConfig = signingConfigs.getByName("release")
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
    // GÕ DỊCH (Duyên 08/12/2026): dịch câu gõ ngay trên máy (ML Kit Translate: gói ngôn ngữ tải 1 lần ~30MB/ngôn ngữ, sau đó dùng offline) + tự nhận ngôn ngữ đang gõ.
    // Cùng phiên bản với app CRM (android-viettat/). Chỉ có tab Gõ dịch, KHÔNG có Dịch màn hình (cần quyền chụp màn hình — chưa đưa vào bản Play).
    implementation("com.google.mlkit:translate:17.0.3")
    implementation("com.google.mlkit:language-id:17.0.6")
}
