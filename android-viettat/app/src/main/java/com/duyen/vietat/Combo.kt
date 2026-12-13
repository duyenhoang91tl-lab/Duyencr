package com.duyen.vietat

/**
 * COMBO lấy từ CRM (sheet COMBO qua action=comboList) — Duyên yêu cầu 12/12/2026: trong bảng chọn viết tắt chọn được combo có sẵn KÈM mẫu tin riêng của combo,
 * và ghép thêm mẫu tin có sẵn. Thuần Kotlin để test trên JVM (test/ComboOptsTest.kt).
 *  - text: chữ combo GAS dựng sẵn (🎁 tên, giá, từng món, ship — cùng mẫu CRM/Pancake);
 *  - template: "Mẫu tin" riêng của combo (cột 14 sheet COMBO), có thể chứa biến {tên khách}…;
 *  - images: link ảnh combo (Drive thumbnail hoặc link ảnh) — app tải về media rồi hiện như ảnh của mẫu viết tắt.
 */
data class Combo(
    val code: String,
    val name: String,
    val priceVnd: Long,
    val text: String,
    val template: String,
    val images: List<String>,
    val usable: Boolean,
    val status: String,
    val keywords: String,
)

object ComboOpts {
    /** 1299000 → "1.299.000đ" */
    fun money(v: Long): String = v.toString().reversed().chunked(3).joinToString(".").reversed() + "đ"

    /** Mã combo → chuỗi an toàn làm tên file (chỉ chữ/số/_/-). */
    fun safeCode(code: String): String = code.replace(Regex("[^A-Za-z0-9_-]"), "_").ifEmpty { "x" }

    /** Tên file ảnh đã tải của combo: combo_<mã>_<số thứ tự>.<đuôi> (đuôi theo link; link Drive thumbnail không có đuôi → jpg). */
    fun imageFile(code: String, idx: Int, url: String): String {
        val path = url.substringBefore('?').substringBefore('#').lowercase()
        val ext = when { path.endsWith(".png") -> "png"; path.endsWith(".webp") -> "webp"; path.endsWith(".gif") -> "gif"; else -> "jpg" }
        return "combo_${safeCode(code)}_$idx.$ext"
    }

    /**
     * Các LỰA CHỌN của 1 combo trong bảng chọn, theo thứ tự: chữ combo → mẫu tin riêng của combo → ảnh (chỉ ảnh đã tải xong).
     * Mẫu tin trùng hệt chữ combo thì bỏ bớt 1.
     */
    fun options(c: Combo, imgFiles: List<String>): List<String> {
        val out = ArrayList<String>()
        val t = c.text.trim(); val m = c.template.trim()
        if (t.isNotEmpty()) out += t
        if (m.isNotEmpty() && m != t) out += m
        imgFiles.forEach { out += "[[img:$it]]" }
        return out
    }

    /** Tìm combo KHÔNG DẤU: mọi từ gõ phải có trong tên / mã / từ khoá. Rỗng = khớp hết. */
    fun matches(c: Combo, q: String): Boolean {
        val toks = SnipFilter.fold(q).split(Regex("\\s+")).filter { it.isNotEmpty() }
        if (toks.isEmpty()) return true
        val hay = SnipFilter.fold(c.name + " " + c.code + " " + c.keywords)
        return toks.all { hay.contains(it) }
    }

    /** Combo đang áp dụng lên trước, rồi theo tên (không dấu). */
    fun sorted(l: List<Combo>): List<Combo> = l.sortedWith(compareBy({ if (it.usable) 0 else 1 }, { SnipFilter.fold(it.name) }))

    /** Dòng phụ dưới tên combo trong danh sách. */
    fun subtitle(c: Combo): String = listOfNotNull(
        c.status.takeIf { it.isNotBlank() },
        if (c.images.isNotEmpty()) "${c.images.size} ảnh" else null,
        if (c.template.isNotBlank()) "có mẫu tin" else null,
    ).joinToString(" · ")
}
