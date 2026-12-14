package com.duyen.vietat

import java.text.Normalizer

/**
 * COMBO cục bộ của bản CH Play (Duyên 14/12/2026): một bộ gồm chữ giới thiệu + mẫu tin kèm theo + nhiều ảnh, tạo ngay trên máy
 * (bản này chạy offline nên KHÔNG lấy sheet COMBO của CRM). Thuần Kotlin để test trên JVM (test/ComboTest.kt).
 */
data class Combo(
    val id: String,
    val name: String,
    val text: String,
    val template: String,
    /** Tên file ảnh trong Store.mediaDir, luôn bắt đầu bằng [PREFIX]. */
    val images: List<String>,
    val updatedAt: Long = 0,
)

object ComboOpts {
    const val PREFIX = "combo_"

    /** Các lựa chọn của 1 combo trong bảng chọn: chữ → mẫu tin kèm (bỏ nếu trùng chữ) → ảnh. */
    fun options(c: Combo): List<String> {
        val t = c.text.trim(); val m = c.template.trim()
        return listOf(t, if (m == t) "" else m).filter { it.isNotEmpty() } + c.images.map { "[[img:$it]]" }
    }

    /** Bỏ dấu + chữ thường để tìm ("Túi Đỏ" → "tui do"). */
    fun fold(s: String): String = Normalizer.normalize(s.lowercase(), Normalizer.Form.NFD)
        .replace(Regex("\\p{Mn}+"), "").replace('đ', 'd')

    /** Mọi từ gõ vào đều phải có trong tên hoặc chữ của combo. Rỗng = khớp hết. */
    fun matches(c: Combo, q: String): Boolean {
        val hay = fold(c.name + " " + c.text + " " + c.template)
        return fold(q).split(Regex("\\s+")).filter { it.isNotEmpty() }.all { hay.contains(it) }
    }

    /**
     * Ghép combo vào bảng chọn: lựa chọn của combo đứng trước, mẫu tin có sẵn (đang khớp viết tắt) đứng sau, không lặp.
     * Trả về (danh sách mới, vị trí được tích sẵn = toàn bộ combo + những mục người dùng đã tích trước đó).
     */
    fun merge(combo: List<String>, base: List<String>, ticked: List<String>): Pair<List<String>, Set<Int>> {
        val all = (combo + base).distinct()
        val on = (combo + ticked).toSet()
        return all to all.indices.filter { all[it] in on }.toSet()
    }
}
