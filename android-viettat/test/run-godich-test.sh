#!/bin/bash
# Chạy GoDichLogicTest.kt trên JVM (GoDichLogic.kt thuần Kotlin). Cần kotlinc >=1.9 + JDK 17+. KT=thư mục kotlinc (mặc định /tmp/kt/kotlinc).
set -e
KT=${KT:-/tmp/kt/kotlinc}
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$HERE/../app/src/main/java/com/duyen/vietat"; OUT=$(mktemp -d)
"$KT/bin/kotlinc" -jvm-target 17 -d "$OUT/out" "$SRC/GoDichLogic.kt" "$HERE/GoDichLogicTest.kt" 2>&1 | grep -v '^warning:' || true
java -cp "$OUT/out:$KT/lib/kotlin-stdlib.jar" GoDichLogicTestKt
