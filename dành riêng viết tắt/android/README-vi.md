# Android (bản riêng)

Tài liệu chính ở `../README-vi.md` (khác app cũ, build, đăng CH Play). Mô tả tính năng chi tiết của app giữ nguyên như `android-viettat/README-vi.md` của repo.

## Chạy test logic Kotlin (không cần Android SDK)
- `bash test/run-all.sh` chạy MỌI test `test/run-*.sh` trên JVM (Combo, GoDich, QuickBtn, SnipFilter, SnipUsage, StoreOverride). Tự tải kotlinc (`KT`, mặc định `/tmp/kt/kotlinc`), tự dựng stub `android.content.Context` + tải `org.json`; cần `curl`, `unzip`, JDK 17+ có `javac`. Thoát 0 chỉ khi mọi bộ đạt.
- CI `build-android-rieng.yml` chạy script này TRƯỚC khi build APK: test đỏ thì build đỏ.
- Thêm test mới: tạo `test/XxxTest.kt` + `test/run-xxx-test.sh` (theo mẫu `run-combo-test.sh`) — `run-all.sh` tự nhặt.
- Lưu ý đã gặp: thư mục tên tiếng Việt mà JVM chạy locale POSIX → `InvalidPathException` (kotlinc báo `ExceptionInInitializerError`); `run-all.sh` đã đặt UTF-8 sẵn. Chạy lẻ từng `run-*.sh` thì tự `export LC_ALL=C.UTF-8 JAVA_OPTS="-Dsun.jnu.encoding=UTF-8"`.

