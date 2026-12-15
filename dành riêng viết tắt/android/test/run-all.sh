#!/bin/bash
# CHẠY MỌI TEST LOGIC KOTLIN của bản Play (test/run-*.sh) trên JVM — không cần Android SDK. Dùng cả ở máy lẫn CI (build-android-rieng.yml).
# Tự lo: (1) UTF-8 — thư mục có chữ tiếng Việt ("dành riêng viết tắt") mà JVM chạy locale POSIX sẽ lỗi InvalidPathException;
#        (2) tải kotlinc nếu chưa có (KT=/tmp/kt/kotlinc, bản KT_VER); (3) dựng stub android.content.Context + tải org.json cho StoreOverrideTest.
# Thoát 0 chỉ khi MỌI bộ test chạy xong, exit code 0 và không có dòng "FAIL"/"❌". Cần: curl, unzip, JDK 17+ (có javac).
set -uo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
export LC_ALL=C.UTF-8 LANG=C.UTF-8 JAVA_OPTS="${JAVA_OPTS:-} -Dsun.jnu.encoding=UTF-8 -Dfile.encoding=UTF-8"
export KT="${KT:-/tmp/kt/kotlinc}" ; KT_VER="${KT_VER:-2.0.21}"; BASE="$(dirname "$KT")"
if [ ! -x "$KT/bin/kotlinc" ]; then
  echo ">> tải kotlinc $KT_VER ..."; mkdir -p "$BASE"
  curl -sSL --retry 3 -o "$BASE/kc.zip" "https://github.com/JetBrains/kotlin/releases/download/v$KT_VER/kotlin-compiler-$KT_VER.zip" && unzip -q -o "$BASE/kc.zip" -d "$BASE" || { echo "❌ không tải được kotlinc"; exit 2; }
fi
export JSONSRC="${JSONSRC:-$BASE/json}" AJAR="${AJAR:-$BASE/android.jar}"
if [ ! -d "$JSONSRC" ]; then
  mkdir -p "$JSONSRC" && curl -sSL --retry 3 -o "$BASE/json.zip" "https://codeload.github.com/stleary/JSON-java/zip/refs/tags/20240303" && unzip -q -o "$BASE/json.zip" -d "$JSONSRC" || { echo "❌ không tải được org.json"; exit 2; }
fi
if [ ! -f "$AJAR" ]; then
  S="$BASE/astub"; mkdir -p "$S/android/content" "$S/classes"
  printf 'package android.content;\npublic class Context { public java.io.File getFilesDir() { return new java.io.File(System.getProperty("java.io.tmpdir")); } }\n' > "$S/android/content/Context.java"
  javac -d "$S/classes" "$S/android/content/Context.java" && (cd "$S/classes" && jar cf "$AJAR" .) || { echo "❌ không dựng được stub android.jar (cần javac)"; exit 2; }
fi
total=0; bad=0; failed=()
for s in "$HERE"/run-*.sh; do
  n="$(basename "$s")"; [ "$n" = "run-all.sh" ] && continue
  total=$((total+1)); log="$(mktemp)"
  bash "$s" >"$log" 2>&1; rc=$?
  if [ $rc -ne 0 ] || grep -qE '^(FAIL|❌)|FAIL ' "$log"; then bad=$((bad+1)); failed+=("$n"); echo "✗ $n (exit $rc)"; grep -E '^(FAIL|❌)|FAIL |error:|Exception' "$log" | head -8; else echo "✓ $n — $(tail -1 "$log")"; fi
done
echo "== $((total-bad))/$total bộ test Kotlin đạt"; [ $total -gt 0 ] && [ $bad -eq 0 ] && exit 0
[ $total -eq 0 ] && echo "❌ không thấy test nào"; echo "❌ lỗi: ${failed[*]:-}"; exit 1
