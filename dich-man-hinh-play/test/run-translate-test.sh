#!/bin/bash
# Chạy TranslateColorsTest.kt trên JVM (không cần Android). Cần: kotlinc (>=1.9), JDK 17+.  Biến môi trường: KT=thư mục kotlinc
set -e
KT=${KT:-/tmp/kt/kotlinc}
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$HERE/../android/app/src/main/java/com/duyen/dichmanhinh"; OUT=$(mktemp -d)
"$KT/bin/kotlinc" -jvm-target 17 -d "$OUT/out" "$SRC/TranslateColors.kt" "$HERE/TranslateColorsTest.kt" 2>&1 | grep -v '^warning:' || true
java -cp "$OUT/out:$KT/lib/kotlin-stdlib.jar" TranslateColorsTestKt
