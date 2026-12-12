package com.duyen.vietat

/**
 * Phần LOGIC thuần Kotlin của ô "Gõ dịch" (không phụ thuộc Android → test được trên JVM, xem test/GoDichLogicTest.kt + run-godich-test.sh).
 * Giao diện + gọi ML Kit nằm ở GoDich.kt.
 */
object GoDichLogic {
    /** Ngôn ngữ chọn được ở dropdown: (mã ML Kit, tên hiển thị). Mã phải nằm trong danh sách ML Kit Translate hỗ trợ. */
    val LANGS: List<Pair<String, String>> = listOf(
        "en" to "Tiếng Anh", "zh" to "Tiếng Trung", "ja" to "Tiếng Nhật", "ko" to "Tiếng Hàn",
        "ru" to "Tiếng Nga", "es" to "Tiếng Tây Ban Nha", "fr" to "Tiếng Pháp", "de" to "Tiếng Đức",
        "th" to "Tiếng Thái", "id" to "Tiếng Indonesia", "ms" to "Tiếng Malay", "tl" to "Tiếng Philippines",
        "it" to "Tiếng Ý", "pt" to "Tiếng Bồ Đào Nha", "nl" to "Tiếng Hà Lan", "pl" to "Tiếng Ba Lan",
        "tr" to "Tiếng Thổ Nhĩ Kỳ", "ar" to "Tiếng Ả Rập", "hi" to "Tiếng Hindi", "uk" to "Tiếng Ukraina",
        "vi" to "Tiếng Việt",
    )
    const val DEFAULT_TARGET = "en"
    /** Chờ người dùng ngừng gõ chừng này ms rồi mới dịch (như Google Dịch, tránh dịch từng ký tự). */
    const val DEBOUNCE_MS = 600L
    /** Giới hạn độ dài dịch 1 lần (ML Kit dịch tốt đoạn ngắn–vừa). */
    const val MAX_CHARS = 5000

    /** Tên ngôn ngữ theo NGÔN NGỮ MÁY (Locale) — hiển thị cho người dùng; nameOf() (tiếng Việt) chỉ còn làm dự phòng/test. */
    fun displayName(code: String): String {
        val n = java.util.Locale.forLanguageTag(code).getDisplayLanguage(java.util.Locale.getDefault())
        return if (n.isBlank() || n.equals(code, true)) nameOf(code) else n.replaceFirstChar { it.uppercase() }
    }

    fun nameOf(code: String): String = LANGS.firstOrNull { it.first == code }?.second ?: code

    /** Mã nhận diện của ML Kit language-id ("zh", "ja", "en", "zh-Latn", "und"…) → mã dịch được, hoặc null nếu không nhận ra/không hỗ trợ. */
    fun mlCode(detected: String?): String? {
        val base = detected.orEmpty().substringBefore('-').lowercase()
        if (base.isEmpty() || base == "und") return null
        return if (LANGS.any { it.first == base }) base else null
    }

    sealed class Plan {
        object Empty : Plan()
        /** Không nhận ra ngôn ngữ gõ vào (vd chỉ có số/ký hiệu) → không dịch được. */
        object Unknown : Plan()
        /** Ngôn ngữ gõ vào trùng ngôn ngữ đích → giữ nguyên. */
        data class Same(val code: String) : Plan()
        data class Translate(val src: String, val dst: String) : Plan()
    }

    fun plan(text: String, detected: String?, target: String): Plan {
        if (text.isBlank()) return Plan.Empty
        val src = mlCode(detected) ?: return Plan.Unknown
        return if (src == target) Plan.Same(src) else Plan.Translate(src, target)
    }

    /** Cắt bớt văn bản quá dài (theo ký tự, không cắt giữa cặp thay thế UTF-16). */
    fun clip(text: String): String {
        if (text.length <= MAX_CHARS) return text
        var n = MAX_CHARS
        if (Character.isHighSurrogate(text[n - 1])) n--
        return text.substring(0, n)
    }
}
