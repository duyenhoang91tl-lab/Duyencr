import com.duyen.vietat.Combo
import com.duyen.vietat.ComboOpts

// Test logic combo (thuần Kotlin): chạy bằng test/run-combo-test.sh
var bad = 0
fun ok(c: Boolean, m: String) { if (!c) { bad++; println("FAIL $m") } else println("ok   $m") }

fun combo(code: String = "CB1", name: String = "Combo lắc bốn lá", text: String = "🎁 Combo lắc bốn lá (CB1)\nGiá combo: 1.299.000đ", tpl: String = "", imgs: List<String> = emptyList(), usable: Boolean = true, kw: String = "bốn lá, may mắn") =
    Combo(code, name, 1299000, text, tpl, imgs, usable, if (usable) "✅ Đang áp dụng" else "⛔ Đã tắt", kw)

fun main() {
    ok(ComboOpts.money(1299000) == "1.299.000đ" && ComboOpts.money(85000) == "85.000đ" && ComboOpts.money(0) == "0đ" && ComboOpts.money(999) == "999đ", "money định dạng đồng")
    ok(ComboOpts.safeCode("CB26/12 12") == "CB26_12_12" && ComboOpts.safeCode("") == "x", "safeCode bỏ ký tự lạ (không để tên file chứa / hay khoảng trắng)")
    ok(ComboOpts.imageFile("CB1", 0, "https://drive.google.com/thumbnail?id=AAA&sz=w600") == "combo_CB1_0.jpg", "link Drive thumbnail → .jpg")
    ok(ComboOpts.imageFile("CB1", 2, "https://x.com/a/b.PNG?v=1") == "combo_CB1_2.png" && ComboOpts.imageFile("CB1", 1, "https://x.com/a.webp") == "combo_CB1_1.webp", "đuôi theo link (không phân biệt hoa/thường, bỏ ?query)")
    // options
    val c = combo(tpl = "Dạ chị ơi combo này đang ưu đãi ạ")
    val o = ComboOpts.options(c, listOf("combo_CB1_0.jpg", "combo_CB1_1.jpg"))
    ok(o.size == 4 && o[0].startsWith("🎁 Combo lắc") && o[1] == "Dạ chị ơi combo này đang ưu đãi ạ" && o[2] == "[[img:combo_CB1_0.jpg]]" && o[3] == "[[img:combo_CB1_1.jpg]]", "options = chữ combo → mẫu tin → ảnh theo thứ tự: $o")
    ok(ComboOpts.options(combo(), emptyList()).size == 1, "combo không mẫu tin, chưa có ảnh → chỉ chữ combo")
    ok(ComboOpts.options(combo(tpl = "  \n "), emptyList()).size == 1, "mẫu tin toàn khoảng trắng bị bỏ")
    ok(ComboOpts.options(combo(text = "A", tpl = "A"), emptyList()) == listOf("A"), "mẫu tin trùng hệt chữ combo → không lặp")
    ok(ComboOpts.options(combo(text = "", tpl = "Chỉ mẫu tin"), emptyList()) == listOf("Chỉ mẫu tin"), "thiếu chữ combo vẫn ra mẫu tin")
    // tìm
    ok(ComboOpts.matches(c, "bon la") && ComboOpts.matches(c, "LAC") && ComboOpts.matches(c, "cb1") && ComboOpts.matches(c, "may man"), "tìm không dấu theo tên / mã / từ khoá")
    ok(!ComboOpts.matches(c, "nhan doi") && ComboOpts.matches(c, "") && ComboOpts.matches(c, "  "), "không khớp → false; rỗng → khớp hết")
    ok(!ComboOpts.matches(c, "lac nhan"), "mọi từ gõ đều phải có (lac có, nhan không)")
    // sắp
    val l = ComboOpts.sorted(listOf(combo("B", "Zeta", usable = false), combo("C", "Đào"), combo("A", "Alpha")))
    ok(l.map { it.code } == listOf("A", "C", "B"), "đang áp dụng lên trước, rồi theo tên không dấu (Alpha < Đào): ${l.map { it.code }}")
    ok(ComboOpts.subtitle(combo(tpl = "x", imgs = listOf("a", "b"))) == "✅ Đang áp dụng · 2 ảnh · có mẫu tin" && ComboOpts.subtitle(combo()) == "✅ Đang áp dụng", "dòng phụ")
    println(if (bad == 0) "\nALL COMBO-OPTS TESTS PASSED" else "\n$bad FAIL"); if (bad != 0) System.exit(1)
}
