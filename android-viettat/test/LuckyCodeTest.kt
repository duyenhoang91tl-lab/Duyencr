import com.duyen.vietat.LuckyCode
import org.json.JSONObject

// Test JVM cho LuckyCode.kt (mã bốc thăm, B6). Chạy: bash test/run-lucky-test.sh → "TAT CA QUA".
var fails = 0
fun ok(c: Boolean, m: String) { if (c) println("ok   $m") else { fails++; println("FAIL $m") } }
fun eq(a: Any?, b: Any?, m: String) { if (a == b) println("ok   $m") else { fails++; println("FAIL $m — được [$a], cần [$b]") } }

fun main() {
    // ── SĐT: giống normPhone_ ở GAS ──
    eq(LuckyCode.normPhone("0912 345 678"), "0912345678", "bỏ khoảng trắng")
    eq(LuckyCode.normPhone("+84 912.345.678"), "0912345678", "+84 (11 số) → 0…")
    eq(LuckyCode.normPhone("84912345678"), "0912345678", "84… (11 số) → 0…")
    eq(LuckyCode.normPhone("912345678"), "0912345678", "9 số bắt đầu 3–9 → thêm 0")
    eq(LuckyCode.normPhone("212345678"), "212345678", "9 số bắt đầu 2 KHÔNG thêm 0 (giống GAS)")
    eq(LuckyCode.normPhone("0912-345-6789"), "09123456789", "11 số bắt đầu 0 giữ nguyên")
    eq(LuckyCode.normPhone(""), "", "rỗng"); eq(LuckyCode.normPhone("abc"), "", "toàn chữ")
    ok(LuckyCode.phoneValid("0912345678") && LuckyCode.phoneValid("09123456789"), "SĐT 10–11 số hợp lệ")
    ok(!LuckyCode.phoneValid("091234567") && !LuckyCode.phoneValid("912345678") && !LuckyCode.phoneValid("091234567890") && !LuckyCode.phoneValid(""), "9 số / không có 0 đầu / 12 số / rỗng không hợp lệ")

    // ── Ngày: giống _luckyNormYmd_ ──
    eq(LuckyCode.normYmd("2026-12-15"), "2026-12-15", "ngày đúng"); eq(LuckyCode.normYmd(" 2026-12-15 "), "2026-12-15", "cắt khoảng trắng")
    eq(LuckyCode.normYmd("2024-02-29"), "2024-02-29", "29/2 năm nhuận"); eq(LuckyCode.normYmd("2026-02-29"), "", "29/2 năm thường")
    eq(LuckyCode.normYmd("2000-02-29"), "2000-02-29", "29/2 năm 2000 (chia hết 400) có thật"); eq(LuckyCode.normYmd("2100-02-29"), "", "29/2 năm 2100 (chia hết 100 mà không chia hết 400) KHÔNG có"); eq(LuckyCode.normYmd("1900-02-29"), "", "29/2 năm 1900 không có")
    eq(LuckyCode.normYmd("2026-04-31"), "", "31/4"); eq(LuckyCode.normYmd("2026-13-01"), "", "tháng 13"); eq(LuckyCode.normYmd("2026-00-10"), "", "tháng 0"); eq(LuckyCode.normYmd("2026-12-00"), "", "ngày 0")
    eq(LuckyCode.normYmd("15/12/2026"), "", "dd/mm/yyyy không nhận (chỉ yyyy-MM-dd)"); eq(LuckyCode.normYmd("2026-1-5"), "", "thiếu số 0"); eq(LuckyCode.normYmd(""), "", "rỗng")
    // 2026-12-15T18:00:00Z = 01:00 ngày 16/12 giờ Việt Nam
    eq(LuckyCode.todayYmd(1797357600000L), "2026-12-16", "hôm nay tính theo GIỜ VIỆT NAM (UTC+7), không theo UTC")
    eq(LuckyCode.todayYmd(1797357600000L - 3600_000L * 2), "2026-12-15", "23:00 VN ngày 15 vẫn là 15")

    // ── validate ──
    eq(LuckyCode.validate("0912345678", "2026-12-15", 3), "", "hợp lệ")
    ok(LuckyCode.validate("123", "2026-12-15", 3).contains("SĐT"), "SĐT sai"); ok(LuckyCode.validate("0912345678", "15-12-2026", 3).contains("Ngày"), "ngày sai")
    ok(LuckyCode.validate("0912345678", "2026-12-15", 0).contains("Số mã") && LuckyCode.validate("0912345678", "2026-12-15", 6).contains("Số mã"), "n ngoài 1–5")
    eq(LuckyCode.validate("0912345678", "2026-12-15", 1), "", "n=1 ok"); eq(LuckyCode.validate("0912345678", "2026-12-15", 5), "", "n=5 ok")

    // ── thân POST ──
    var b = JSONObject(LuckyCode.buildBody("TOK", "+84 912 345 678", "2026-12-15", 3, "Chị Lan", "Hoa"))
    eq(b.getString("action"), "luckyCreate", "action"); eq(b.getString("token"), "TOK", "token"); eq(b.getString("phone"), "0912345678", "SĐT đã chuẩn hoá")
    eq(b.getString("date"), "2026-12-15", "ngày"); ok(b.get("n") is Int && b.getInt("n") == 3 && LuckyCode.buildBody("T", "0912345678", "2026-12-15", 3).contains("\"n\":3"), "n là SỐ trong JSON, không phải chuỗi (server kiểm nRaw === n)"); eq(b.getString("name"), "Chị Lan", "tên khách"); eq(b.getString("saleName"), "Hoa", "tên sale")
    b = JSONObject(LuckyCode.buildBody("T", "0912345678", "2026-12-15", 1, "  ", ""))
    ok(!b.has("name") && !b.has("saleName"), "tên rỗng/khoảng trắng → KHÔNG gửi")
    b = JSONObject(LuckyCode.buildBody("T", "0912345678", "2026-12-15", 1, "  Lan  "))
    eq(b.getString("name"), "Lan", "tên được cắt khoảng trắng")

    // ── đọc phản hồi ──
    val good = """{"ok":true,"batchId":"LB1","codes":["T12-K7M2QX","T12-AB3CDE"],"text":"Em gửi chị 2 mã bốc thăm trúng thưởng sau nhé:\n1. T12-K7M2QX\n2. T12-AB3CDE\nChúc chị may mắn và mang về giải thưởng cao nhất."}"""
    var r = LuckyCode.parse(good)
    ok(r.ok && r.codes == listOf("T12-K7M2QX", "T12-AB3CDE") && r.batchId == "LB1" && r.text.startsWith("Em gửi chị 2 mã"), "phản hồi tốt: mã + batchId + câu gửi khách")
    r = LuckyCode.parse("""{"ok":true,"codes":["T12-AAAAAA"]}""")
    eq(r.text, "Em gửi chị 1 mã bốc thăm trúng thưởng sau nhé:\n1. T12-AAAAAA\nChúc chị may mắn và mang về giải thưởng cao nhất.", "thiếu text → tự dựng ĐÚNG câu như server")
    r = LuckyCode.parse("""{"ok":false,"code":"DUP","existing":["T12-X1","T12-X2"],"error":"Khach nay da co 2 ma cho ngay 2026-12-15."}""", "2026-12-15")
    ok(!r.ok && r.code == "DUP" && r.existing.size == 2 && r.error.contains("2 mã") && r.error.contains("2026-12-15") && r.error.contains("T12-X1, T12-X2") && r.error.contains("admin"), "DUP: nói rõ số mã, ngày, mã đã có")
    r = LuckyCode.parse("""{"ok":false,"code":"DUP"}"""); ok(r.error.contains("1 mã"), "DUP thiếu danh sách → vẫn có câu hợp lý")
    ok(LuckyCode.parse("""{"ok":false,"code":"AUTH","error":"x"}""").error.contains("đăng nhập CRM"), "AUTH → bảo đăng nhập CRM")
    ok(LuckyCode.parse("""{"ok":false,"code":"BUSY"}""").error.contains("bận"), "BUSY")
    ok(LuckyCode.parse("""{"ok":false,"code":"PHONE"}""").error.contains("SĐT") && LuckyCode.parse("""{"ok":false,"code":"DATE"}""").error.contains("Ngày") && LuckyCode.parse("""{"ok":false,"code":"N"}""").error.contains("Số mã"), "PHONE/DATE/N")
    eq(LuckyCode.parse("""{"ok":false,"code":"ERR","error":"Loi tao ma boc tham."}""").error, "Loi tao ma boc tham.", "mã lạ → hiện lời của server")
    ok(LuckyCode.parse("""{"ok":false}""").error.isNotEmpty(), "ok=false không có gì → vẫn có câu báo lỗi")
    for ((bad, why) in listOf(null to "null", "" to "rỗng", "   " to "khoảng trắng", "<html>Error 500</html>" to "trang HTML của Google", "not json" to "chữ thường", """{"ok":true}""" to "thiếu codes", """{"ok":true,"codes":[]}""" to "codes rỗng", """{"ok":true,"codes":["",""]}""" to "codes toàn rỗng")) {
        val x = LuckyCode.parse(bad); ok(!x.ok && x.error.isNotEmpty() && x.codes.isEmpty(), "phản hồi hỏng ($why) → Result(ok=false) có câu báo lỗi, không ném lỗi")
    }
    println(if (fails == 0) "TAT CA QUA" else "$fails LOI"); if (fails > 0) kotlin.system.exitProcess(1)
}
