#!/bin/bash
# Chạy LuckyCodeTest.kt trên JVM (LuckyCode.kt chỉ cần org.json, không cần Android). Cần: kotlinc (>=1.9), JDK 17+ (javac), org.json (biên dịch từ mã nguồn stleary/JSON-java), android.jar (chỉ để có sẵn trên classpath, dùng chung cách với run-store-test.sh).
# Biến môi trường: KT=thư mục kotlinc  JSONSRC=thư mục chứa org/json/*.java  AJAR=android.jar (tuỳ chọn)
set -e
KT=${KT:-/tmp/kt/kotlinc}; JSONSRC=${JSONSRC:-/tmp/kt/json}; AJAR=${AJAR:-/tmp/kt/android.jar}
HERE="$(cd "$(dirname "$0")" && pwd)"; SRC="$HERE/../app/src/main/java/com/duyen/vietat"; OUT=$(mktemp -d)
mkdir -p "$OUT/json"
javac -d "$OUT/json" $(find "$JSONSRC" -path '*/src/main/java/org/json/*.java') 2>&1 | grep -v '^Note:' || true
CP="$OUT/json"; [ -f "$AJAR" ] && CP="$CP:$AJAR"
"$KT/bin/kotlinc" -jvm-target 17 -cp "$CP" -d "$OUT/out" "$SRC/LuckyCode.kt" "$HERE/LuckyCodeTest.kt" 2>&1 | grep -v '^warning:' || true
java -cp "$OUT/out:$OUT/json:$KT/lib/kotlin-stdlib.jar" LuckyCodeTestKt
