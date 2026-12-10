#!/bin/bash
# Chạy ScrollTrackerTest.kt trên JVM (ScrollTracker.kt thuần Kotlin, không cần Android). Cần: kotlinc (>=1.9) + JDK 17+.
# Biến môi trường: KT=thư mục kotlinc (mặc định /tmp/kt/kotlinc). Tải: github.com/JetBrains/kotlin/releases (kotlin-compiler-1.9.24.zip).
set -e
KT=${KT:-/tmp/kt/kotlinc}
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$HERE/../app/src/main/java/com/duyen/vietat"; OUT=$(mktemp -d)
"$KT/bin/kotlinc" -jvm-target 17 -d "$OUT/out" "$SRC/ScrollTracker.kt" "$HERE/ScrollTrackerTest.kt" 2>&1 | grep -v '^warning:' | grep -v '^Picked up' || true
java -Dstdout.encoding=UTF-8 -cp "$OUT/out:$KT/lib/kotlin-stdlib.jar" ScrollTrackerTestKt 2>&1 | grep -v '^Picked up'
