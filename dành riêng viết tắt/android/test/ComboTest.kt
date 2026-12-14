// Test lõi combo cục bộ (Combo.kt). Chạy: kotlinc app/src/main/java/com/duyen/vietat/Combo.kt test/ComboTest.kt -include-runtime -d /tmp/combo.jar && java -jar /tmp/combo.jar
import com.duyen.vietat.*
import kotlin.system.exitProcess

var fails = 0
fun ok(c: Boolean, m: String) { println((if (c) "ok   " else "FAIL ") + m); if (!c) fails++ }

fun main() {
    val c = Combo("1", "Combo Túi Đỏ", "Giá 390k", "Chào {tên}", listOf("combo_a.jpg", "combo_b.jpg"))
    ok(ComboOpts.options(c) == listOf("Giá 390k", "Chào {tên}", "[[img:combo_a.jpg]]", "[[img:combo_b.jpg]]"), "chữ → mẫu tin → ảnh")
    ok(ComboOpts.options(c.copy(template = " Giá 390k ", images = emptyList())) == listOf("Giá 390k"), "mẫu tin trùng chữ thì bỏ")
    ok(ComboOpts.options(c.copy(text = "  ", template = "", images = emptyList())).isEmpty(), "rỗng → không có lựa chọn")
    ok(ComboOpts.matches(c, "tui do") && ComboOpts.matches(c, "390 COMBO") && ComboOpts.matches(c, ""), "tìm không dấu, nhiều từ")
    ok(!ComboOpts.matches(c, "tui xanh"), "thiếu 1 từ → không khớp")
    val (all, on) = ComboOpts.merge(listOf("A", "B"), listOf("x", "B", "y"), listOf("y"))
    ok(all == listOf("A", "B", "x", "y"), "combo đứng trước, không lặp: $all")
    ok(on == setOf(0, 1, 3), "tích sẵn combo + mục đã tích: $on")
    println(if (fails == 0) "PASSED" else "FAILED $fails")
    if (fails > 0) exitProcess(1)
}
