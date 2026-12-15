package com.duyen.vietat

import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone

/**
 * MÃ BỐC THĂM (bước B6, Duyên 2026-12-15) — LOGIC THUẦN của hộp thoại "🎁 Mã bốc thăm" (không đụng Android UI → test được trên JVM, xem test/LuckyCodeTest.kt).
 * Gọi action GAS `luckyCreate` (B2b): sale nhập SĐT + ngày + số mã khi CHƯA có đơn → server sinh mã `T<tháng>-XXXXXX`, ghi sheet "Mã bốc thăm" (trạng thái "cho"),
 * trả `text` = câu gửi khách. Mã chỉ ACTIVE khi có đơn POS khớp (B3).
 * Chuẩn hoá SĐT / ngày PHẢI giống gas_v13.js (`normPhone_`, `_luckyNormYmd_`) để kiểm tra ở máy và ở server cho cùng kết quả.
 */
object LuckyCode {
    /** Hộp thoại cho chọn 1–5 mã (form web B4a cũng 1–5); server cho tới 10. */
    const val MAX_N = 5
    private val VN: TimeZone = TimeZone.getTimeZone("Asia/Ho_Chi_Minh")

    /** Giống `normPhone_` ở GAS: bỏ ký tự lạ; 11 số bắt đầu 84 → 0…; 9 số bắt đầu 3–9 → thêm 0 đầu. */
    fun normPhone(raw: String): String {
        var s = raw.filter { it in '0'..'9' }
        if (s.length == 11 && s.startsWith("84")) s = "0" + s.substring(2)
        if (s.length == 9 && s[0] in '3'..'9') s = "0$s"
        return s
    }
    fun phoneValid(norm: String): Boolean = Regex("^0\\d{9,10}$").matches(norm)

    /** Giống `_luckyNormYmd_`: đúng dạng yyyy-MM-dd VÀ là ngày có thật (30/2 → rỗng). */
    fun normYmd(raw: String): String {
        val m = Regex("^(\\d{4})-(\\d{2})-(\\d{2})$").find(raw.trim()) ?: return ""
        val y = m.groupValues[1].toInt(); val mo = m.groupValues[2].toInt(); val d = m.groupValues[3].toInt()
        if (mo !in 1..12 || d < 1) return ""
        val dim = intArrayOf(31, if ((y % 4 == 0 && y % 100 != 0) || y % 400 == 0) 29 else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31)[mo - 1]
        return if (d <= dim) m.value else ""
    }
    /** Ngày hôm nay theo GIỜ VIỆT NAM (máy khách có thể đặt múi giờ khác). */
    fun todayYmd(nowMillis: Long = System.currentTimeMillis()): String =
        SimpleDateFormat("yyyy-MM-dd", Locale.US).apply { timeZone = VN }.format(Date(nowMillis))

    /** "" = hợp lệ; khác rỗng = câu báo lỗi cho người dùng (kiểm TRƯỚC khi gọi mạng). */
    fun validate(phoneRaw: String, dateRaw: String, n: Int): String {
        if (!phoneValid(normPhone(phoneRaw))) return "SĐT chưa đúng (cần 10–11 số, bắt đầu bằng 0)."
        if (normYmd(dateRaw).isEmpty()) return "Ngày phải đúng dạng năm-tháng-ngày, ví dụ 2026-12-15."
        if (n !in 1..MAX_N) return "Số mã phải từ 1 đến $MAX_N."
        return ""
    }

    /** Thân POST gửi GAS. token = phiên đăng nhập CRM (localStorage `ome_sess_token`). name/saleName chỉ gửi khi có. */
    fun buildBody(token: String, phoneRaw: String, dateRaw: String, n: Int, name: String = "", saleName: String = ""): String {
        val o = JSONObject().put("action", "luckyCreate").put("token", token).put("phone", normPhone(phoneRaw)).put("date", normYmd(dateRaw)).put("n", n)
        val nm = name.trim(); val sl = saleName.trim()
        if (nm.isNotEmpty()) o.put("name", nm)
        if (sl.isNotEmpty()) o.put("saleName", sl)
        return o.toString()
    }

    data class Result(
        val ok: Boolean, val codes: List<String> = emptyList(), val text: String = "", val batchId: String = "",
        val error: String = "", val code: String = "", val existing: List<String> = emptyList(),
    )

    /** Đọc phản hồi GAS. Mọi dạng hỏng (rỗng, trang HTML lỗi của Google, JSON thiếu mã) đều thành Result(ok=false) có câu báo lỗi — KHÔNG ném lỗi. */
    fun parse(body: String?, dateForMsg: String = ""): Result {
        val t = body?.trim().orEmpty()
        if (t.isEmpty()) return Result(false, error = "Không nhận được phản hồi từ máy chủ. Kiểm tra mạng rồi thử lại.", code = "NET")
        val o = try { JSONObject(t) } catch (e: Exception) { return Result(false, error = "Máy chủ trả về dữ liệu lạ (có thể đang bảo trì). Thử lại sau ít phút.", code = "BAD") }
        if (!o.optBoolean("ok", false)) {
            val code = o.optString("code", "")
            val ex = o.optJSONArray("existing")?.let { a -> (0 until a.length()).map { a.optString(it) }.filter { it.isNotEmpty() } } ?: emptyList()
            return Result(false, error = errorText(code, o.optString("error", ""), ex, dateForMsg), code = code, existing = ex)
        }
        val arr: JSONArray = o.optJSONArray("codes") ?: return Result(false, error = "Máy chủ không trả mã nào. Thử lại.", code = "BAD")
        val codes = (0 until arr.length()).map { arr.optString(it) }.filter { it.isNotEmpty() }
        if (codes.isEmpty()) return Result(false, error = "Máy chủ không trả mã nào. Thử lại.", code = "BAD")
        val text = o.optString("text", "").ifEmpty { fallbackText(codes) }
        return Result(true, codes, text, o.optString("batchId", ""))
    }

    /** Câu báo lỗi tiếng Việt theo mã lỗi của server (AUTH/PHONE/DATE/N/DUP/BUSY/ERR). */
    fun errorText(code: String, serverMsg: String, existing: List<String>, date: String): String = when (code) {
        "AUTH" -> "Chưa đăng nhập CRM. Mở tab CRM trong app, đăng nhập rồi quay lại bấm Tạo."
        "PHONE" -> "SĐT chưa đúng (cần 10–11 số, bắt đầu bằng 0)."
        "DATE" -> "Ngày phải đúng dạng năm-tháng-ngày, ví dụ 2026-12-15."
        "N" -> "Số mã phải từ 1 đến $MAX_N."
        "DUP" -> "Khách này đã có ${existing.size.coerceAtLeast(1)} mã chờ" + (if (date.isNotEmpty()) " cho ngày $date" else "") +
            (if (existing.isNotEmpty()) ": ${existing.joinToString(", ")}" else "") + ". Cần tạo thêm thì nhờ admin."
        "BUSY" -> "Hệ thống đang bận, bấm Tạo lại sau vài giây."
        else -> serverMsg.ifBlank { "Không tạo được mã. Thử lại hoặc báo admin." }
    }

    /** Câu gửi khách khi server không kèm `text` — ĐÚNG câu của `_luckyText_` ở GAS. */
    fun fallbackText(codes: List<String>): String =
        "Em gửi chị ${codes.size} mã bốc thăm trúng thưởng sau nhé:\n" + codes.mapIndexed { i, c -> "${i + 1}. $c" }.joinToString("\n") +
            "\nChúc chị may mắn và mang về giải thưởng cao nhất."
}
