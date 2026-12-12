import com.duyen.vietat.GoDichLogic as G

var fails = 0
fun check(name: String, ok: Boolean) { if (!ok) { fails++; println("❌ $name") } else println("✅ $name") }

fun main() {
    check("không trùng mã ngôn ngữ", G.LANGS.map { it.first }.toSet().size == G.LANGS.size)
    check("có đủ Anh/Trung/Nhật/Hàn/Nga/TBN", listOf("en", "zh", "ja", "ko", "ru", "es").all { c -> G.LANGS.any { it.first == c } })
    check("mặc định nằm trong danh sách", G.LANGS.any { it.first == G.DEFAULT_TARGET })
    check("tên: ja", G.nameOf("ja") == "Tiếng Nhật")
    check("tên: mã lạ trả lại mã", G.nameOf("xx") == "xx")
    check("mlCode zh-Latn → zh", G.mlCode("zh-Latn") == "zh")
    check("mlCode und → null", G.mlCode("und") == null)
    check("mlCode null → null", G.mlCode(null) == null)
    check("mlCode ngôn ngữ ngoài danh sách → null", G.mlCode("km") == null)
    check("mlCode viết hoa vẫn nhận", G.mlCode("EN") == "en")
    check("trống → Empty", G.plan("   ", "vi", "en") == G.Plan.Empty)
    // Ví dụ của Duyên: gõ "trời hôm nay đẹp quá", đích Anh/Nhật
    check("vi → en", G.plan("trời hôm nay đẹp quá", "vi", "en") == G.Plan.Translate("vi", "en"))
    check("vi → ja", G.plan("trời hôm nay đẹp quá", "vi", "ja") == G.Plan.Translate("vi", "ja"))
    check("gõ tiếng Anh, đích Anh → Same", G.plan("hello", "en", "en") == G.Plan.Same("en"))
    check("chỉ có số → Unknown", G.plan("12345", "und", "en") == G.Plan.Unknown)
    check("clip ngắn giữ nguyên", G.clip("abc") == "abc")
    check("clip dài cắt đúng", G.clip("a".repeat(G.MAX_CHARS + 10)).length == G.MAX_CHARS)
    val emoji = "a".repeat(G.MAX_CHARS - 1) + "😀"   // cặp thay thế nằm đúng ranh giới
    check("clip không cắt đôi emoji", !Character.isHighSurrogate(G.clip(emoji + "zzz").last()))
    if (fails > 0) { println("$fails ca lỗi"); kotlin.system.exitProcess(1) } else println("TẤT CẢ XANH")
}
