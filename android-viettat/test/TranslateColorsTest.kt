// Kiểm tra màu ô dịch nổi (TranslateColors.kt) chạy THẬT trên JVM: nền luôn đậm + đặc, chữ trắng, tương phản cao với MỌI màu nguồn.
// Chạy: android-viettat/test/run-translate-test.sh   (cần kotlinc >= 1.9 + JDK 17+)
import com.duyen.vietat.*

var fails = 0
fun ok(c: Boolean, m: String) { println((if (c) "ok   " else "FAIL ") + m); if (!c) fails++ }

fun main() {
    var worst = 99.0
    var worstColor = 0
    var allOpaque = true
    for (r in 0..255 step 15) for (g in 0..255 step 15) for (b in 0..255 step 15) {
        val src = (0xFF shl 24) or (r shl 16) or (g shl 8) or b
        val bg = TranslateColors.darkBg(src)
        if ((bg ushr 24) != 0xFF) allOpaque = false
        val c = TranslateColors.contrast(bg, TranslateColors.FG)
        if (c < worst) { worst = c; worstColor = src }
    }
    ok(allOpaque, "nền luôn đặc 100% (che hẳn chữ gốc)")
    ok(worst >= 7.0, "mọi màu nguồn: tương phản chữ trắng/nền >= 7:1 (kém nhất %.1f:1 ở #%06X)".format(worst, worstColor and 0xFFFFFF))
    ok(worst >= 12.0, "đạt >= 12:1 như đã cam kết")
    ok(worst >= 15.0, "11/12/2026: nền gần đen → kém nhất vẫn >= 15:1 (trước đó ~12.6:1)")
    ok(TranslateColors.darkBg(0xFFFFFFFF.toInt()) == (0xFF shl 24) or 0x000000, "trắng tinh (#FFFFFF) → nền đen tuyền #000000 (12/12/2026: DARK_PERCENT 0)")
    ok(TranslateColors.darkBg(0xFFFF0000.toInt()) == (0xFF shl 24) or 0x000000, "đỏ → cũng nền đen tuyền (không còn ngả màu ảnh)")
    ok(TranslateColors.darkBg(0xFF000000.toInt()) == 0xFF000000.toInt(), "đen → vẫn đen")
    ok(TranslateColors.FG == 0xFFFFFFFF.toInt(), "chữ trắng đặc")
    println(if (fails == 0) "TAT CA QUA" else "$fails LOI")
    if (fails > 0) System.exit(1)
}
