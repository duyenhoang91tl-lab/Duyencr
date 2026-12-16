import com.duyen.vietat.LuckyLogic

var fails = 0
fun eq(name: String, got: Any?, want: Any?) { if (got != want) { fails++; println("FAIL $name: got=$got want=$want") } }

fun main() {
    // SĐT
    eq("phone 0xxx", LuckyLogic.normPhone("0912345678"), "0912345678")
    eq("phone dấu cách/chấm", LuckyLogic.normPhone("0912 345.678"), "0912345678")
    eq("phone +84", LuckyLogic.normPhone("+84912345678"), "0912345678")
    eq("phone 84 không +", LuckyLogic.normPhone("84912345678"), "0912345678")
    eq("phone 11 số", LuckyLogic.normPhone("01234567890"), "01234567890")
    eq("phone 9 số thiếu 0 đầu", LuckyLogic.normPhone("912345678"), "0912345678")
    eq("phone 9 số thiếu 0 đầu có dấu cách", LuckyLogic.normPhone("912 345 678"), "0912345678")
    eq("phone 9 số bắt đầu 2 KHÔNG thêm 0 (giống GAS) → không hợp lệ", LuckyLogic.normPhone("212345678"), "")
    eq("phone 9 số bắt đầu 0 → thiếu 1 số, sai", LuckyLogic.normPhone("091234567"), "")
    eq("validate nhận 9 số thiếu 0", LuckyLogic.validate("912345678", "2026-12-15", 2), "")
    // todayYmd = ngày theo GIỜ VIỆT NAM (UTC+7), KHÔNG theo UTC / múi giờ máy: 18:00 UTC ngày 15 = 01:00 ngày 16 ở VN
    eq("todayYmd 18:00Z → ngày kế tiếp ở VN", LuckyLogic.todayYmd(java.time.Instant.parse("2026-12-15T18:00:00Z")), "2026-12-16")
    eq("todayYmd 16:59Z → vẫn cùng ngày ở VN", LuckyLogic.todayYmd(java.time.Instant.parse("2026-12-15T16:59:00Z")), "2026-12-15")
    eq("todayYmd 17:00Z → sang ngày mới ở VN", LuckyLogic.todayYmd(java.time.Instant.parse("2026-12-15T17:00:00Z")), "2026-12-16")
    eq("phone 9 số bắt đầu 3 (đầu số 03x) → thêm 0", LuckyLogic.normPhone("312345678"), "0312345678")
    eq("phone thiếu số", LuckyLogic.normPhone("091234567"), "")
    eq("phone không bắt đầu 0 (9 số bắt đầu 3–9) → thêm 0, giống GAS normPhone_", LuckyLogic.normPhone("912345678"), "0912345678")
    eq("phone không bắt đầu 0 và dài 10 số → sai", LuckyLogic.normPhone("9123456789"), "")
    eq("phone rỗng", LuckyLogic.normPhone(""), "")
    eq("phone chữ", LuckyLogic.normPhone("abc"), "")
    // Ngày
    eq("date ok", LuckyLogic.validYmd("2026-12-15"), true)
    eq("date 30/2", LuckyLogic.validYmd("2026-02-30"), false)
    eq("date sai dạng", LuckyLogic.validYmd("15/12/2026"), false)
    eq("date thiếu số 0", LuckyLogic.validYmd("2026-1-5"), false)
    eq("date nhuận 29/2/2028", LuckyLogic.validYmd("2028-02-29"), true)
    eq("date 29/2/2027", LuckyLogic.validYmd("2027-02-29"), false)
    eq("today hợp lệ", LuckyLogic.validYmd(LuckyLogic.todayYmd()), true)
    // validate
    eq("validate ok", LuckyLogic.validate("0912345678", "2026-12-15", 3), "")
    eq("validate n=0", LuckyLogic.validate("0912345678", "2026-12-15", 0).isNotEmpty(), true)
    eq("validate n=5", LuckyLogic.validate("0912345678", "2026-12-15", 5), "")
    eq("validate n=6", LuckyLogic.validate("0912345678", "2026-12-15", 6).isNotEmpty(), true)
    eq("validate phone sai", LuckyLogic.validate("123", "2026-12-15", 1).isNotEmpty(), true)
    eq("validate date sai", LuckyLogic.validate("0912345678", "2026-13-01", 1).isNotEmpty(), true)
    // Dịch lỗi server
    eq("DUP có mã", LuckyLogic.errorText("DUP", "x", "2026-12-15", listOf("T12-AAAAAA", "T12-BBBBBB")).contains("2 mã chờ ngày 2026-12-15: T12-AAAAAA, T12-BBBBBB"), true)
    eq("DUP rỗng", LuckyLogic.errorText("DUP", "x", "2026-12-15", emptyList()).contains("0 mã"), true)
    eq("AUTH nhắc đăng nhập", LuckyLogic.errorText("AUTH", "", "d", emptyList()).contains("đăng nhập"), true)
    eq("BUSY", LuckyLogic.errorText("BUSY", "", "d", emptyList()).contains("bận"), true)
    eq("mã lạ dùng lời server", LuckyLogic.errorText("???", "Lời server", "d", emptyList()), "Lời server")
    eq("mã lạ không lời", LuckyLogic.errorText("???", "", "d", emptyList()).isNotEmpty(), true)

    if (fails == 0) println("LuckyLogicTest: tất cả đạt") else { println("LuckyLogicTest: $fails LỖI"); System.exit(1) }
}
