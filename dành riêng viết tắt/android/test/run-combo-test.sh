#!/bin/bash
# Chạy ComboTest.kt trên JVM (Combo.kt thuần Kotlin, không cần Android). Cần: kotlinc + JDK 17+. Biến: KT=thư mục kotlinc (mặc định /tmp/kt/kotlinc).
set -e
KT=${KT:-/tmp/kt/kotlinc}
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$HERE/../app/src/main/java/com/duyen/vietat"; OUT=$(mktemp -d)
"$KT/bin/kotlinc" -jvm-target 17 -d "$OUT/combo.jar" -include-runtime "$SRC/Combo.kt" "$HERE/ComboTest.kt" 2>&1 | grep -v '^warning:' || true
java -jar "$OUT/combo.jar"
