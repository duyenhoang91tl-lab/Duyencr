package com.duyen.vietat

import java.time.LocalDate

/**
 * Mã bốc thăm — phần LOGIC THUẦN của hộp thoại (kiểm tra đầu vào + dịch mã lỗi server ra câu tiếng Việt).
 * Tách riêng khỏi giao diện/mạng (không import android.*, org.json) để test được trên JVM (test/LuckyLogicTest.kt).
 * Luật kiểm trùng đúng với GAS luckyCreate_: SĐT ^0\d{9,10}$ (sau khi đổi +84/84 → 0), ngày yyyy-MM-dd thật, số mã nguyên 1–10.
 */
object LuckyLogic {
    const val MAX_N = 5          // hộp thoại chỉ cho chọn 1–5 (cùng form CRM web); server vẫn nhận tới 10

    /** Chuẩn hoá SĐT: bỏ mọi ký tự không phải số, 84xxxxxxxxx → 0xxxxxxxxx, 9 số bắt đầu 3–9 → thêm 0 đầu (giống `normPhone_` ở GAS). Không hợp lệ → "". */
    fun normPhone(raw: String): String {
        var d = raw.filter { it.isDigit() }
        if (d.startsWith("84") && d.length in 11..12) d = "0" + d.substring(2)
        if (d.length == 9 && d[0] in '3'..'9') d = "0$d"   // gõ thiếu số 0 đầu (912345678) — GAS normPhone_ cũng nhận, nên app không được chặn trước
        return if (Regex("^0\\d{9,10}$").matches(d)) d else ""
    }

    /** Ngày đúng dạng yyyy-MM-dd VÀ là ngày có thật (2026-02-30 → sai). */
    fun validYmd(s: String): Boolean {
        if (!Regex("^\\d{4}-\\d{2}-\\d{2}$").matches(s)) return false
        return try { LocalDate.parse(s); true } catch (e: Exception) { false }
    }

    fun todayYmd(now: java.time.Instant = java.time.Instant.now()): String =
        now.atZone(java.time.ZoneId.of("Asia/Ho_Chi_Minh")).toLocalDate().toString()   // theo GIỜ VIỆT NAM (máy đặt múi giờ khác vẫn ra đúng ngày của shop); `now` truyền vào để test cố định

    /** Trả câu báo lỗi (rỗng = hợp lệ) — kiểm tra TRƯỚC khi gọi mạng cho khỏi tốn 1 lượt. */
    fun validate(phone: String, date: String, n: Int): String = when {
        normPhone(phone).isEmpty() -> "Số điện thoại chưa đúng (cần 10–11 số, bắt đầu bằng 0)."
        !validYmd(date) -> "Ngày phải dạng năm-tháng-ngày, ví dụ 2026-12-15."
        n < 1 || n > MAX_N -> "Số mã phải từ 1 đến $MAX_N."
        else -> ""
    }

    /** Dịch `code` server trả (luckyCreate_) ra câu cho người dùng; `existing` = các mã chờ đã có của khách (khi DUP). */
    fun errorText(code: String, serverMsg: String, date: String, existing: List<String>): String = when (code) {
        "AUTH" -> "Chưa đăng nhập CRM (hoặc phiên hết hạn) — mở tab CRM, đăng nhập lại rồi tạo mã."
        "DUP" -> "Khách này đã có ${existing.size} mã chờ ngày $date" + (if (existing.isNotEmpty()) ": " + existing.joinToString(", ") else "") +
            ". Không tạo thêm để tránh trùng lô (cần thêm thì nhờ admin tạo)."
        "PHONE" -> "Số điện thoại chưa đúng."
        "DATE" -> "Ngày chưa đúng (cần dạng 2026-12-15)."
        "N" -> "Số mã phải từ 1 đến 10."
        "BUSY" -> "Hệ thống đang bận — thử lại sau vài giây."
        "ERR" -> "CRM gặp lỗi khi tạo mã — thử lại, nếu vẫn lỗi báo admin."
        else -> serverMsg.ifBlank { "CRM từ chối tạo mã." }
    }
}
