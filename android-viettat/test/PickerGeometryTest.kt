// Test PickerGeometry.kt (thuần Kotlin) trên JVM — chạy: bash test/run-pickergeometry-test.sh -> "TAT CA QUA".
import com.duyen.vietat.PickerGeometry

var bad = 0
fun ok(c: Boolean, m: String) { if (!c) { bad++; println("FAIL: $m") } else println("ok   $m") }

fun main() {
    val u = 2.75f; val sh = 2400; val sb = 80
    // ô chat ở GIỮA màn hình (bàn phím đang mở) — trước đây ra ~50% màn hình
    var b = PickerGeometry.compute(sh, sb, 1200, u)
    ok(b.height >= (sh * 0.9f).toInt(), "ô chat giữa màn hình: bảng vẫn cao >= 90% (cũ ~ 46%)")
    ok(sh - b.bottomMargin - b.height >= sb, "đỉnh bảng không chui vào thanh trạng thái")
    // ô chat sát đáy (không bàn phím)
    b = PickerGeometry.compute(sh, sb, 2250, u)
    ok(b.height >= (sh * 0.9f).toInt() && sh - b.bottomMargin - b.height >= sb, "ô chat sát đáy: cao >= 90%, đỉnh dưới thanh trạng thái")
    // toạ độ ô chat sai (0 / âm / lớn hơn màn hình) — trước đây rơi về mức tối thiểu 260dp
    for (t in listOf(0, -50, 5000)) {
        b = PickerGeometry.compute(sh, sb, t, u)
        ok(b.height >= (sh * 0.9f).toInt() && b.bottomMargin >= 0 && sh - b.bottomMargin - b.height >= sb, "toạ độ ô chat bất thường ($t): vẫn cao >= 90%, trong màn hình")
    }
    // màn hình thấp (xoay ngang)
    b = PickerGeometry.compute(800, 60, 300, u)
    ok(b.height >= (260 * u).toInt() && b.height <= 800 - 60, "màn thấp: không nhỏ hơn 260dp, không vượt màn hình")
    println(if (bad == 0) "\nTAT CA QUA" else "\nHONG $bad")
    System.exit(if (bad == 0) 0 else 1)
}
