package com.duyen.vietat

import android.content.Context
import android.content.res.Configuration
import android.content.res.Resources
import java.util.Locale

/**
 * Ngôn ngữ giao diện của app (bản Play). MẶC ĐỊNH = TIẾNG ANH (không theo ngôn ngữ máy) — yêu cầu của Duyên 14/12/2026:
 * người duyệt Google Play đọc tiếng Anh, người dùng tự chọn nước/ngôn ngữ trong menu ⋮ › 🌐 Language.
 * Lưu ở SharedPreferences "app" khoá "lang". [wrap] dùng cho Activity (attachBaseContext); dịch vụ Trợ năng đọc lại MỖI LẦN gọi getResources()
 * (xem ExpanderService) nên đổi ngôn ngữ có hiệu lực ngay, không cần tắt/bật lại dịch vụ.
 * Mã ngôn ngữ khớp thư mục res/values-*: en (values), vi, es, pt (pt-BR), fr, de, ja, id (values-in).
 */
object LangPrefs {
    const val DEFAULT = "en"
    /** (mã, tên bản ngữ kèm cờ nước). */
    val LANGS: List<Pair<String, String>> = listOf(
        "en" to "🇺🇸 English", "vi" to "🇻🇳 Tiếng Việt", "es" to "🇪🇸 Español", "pt" to "🇧🇷 Português (Brasil)",
        "fr" to "🇫🇷 Français", "de" to "🇩🇪 Deutsch", "ja" to "🇯🇵 日本語", "id" to "🇮🇩 Bahasa Indonesia")

    fun code(c: Context): String {
        val v = c.applicationContext.getSharedPreferences("app", Context.MODE_PRIVATE).getString("lang", DEFAULT) ?: DEFAULT
        return if (LANGS.any { it.first == v }) v else DEFAULT
    }
    fun set(c: Context, code: String) { c.applicationContext.getSharedPreferences("app", Context.MODE_PRIVATE).edit().putString("lang", code).apply() }

    fun localeOf(code: String): Locale = when (code) { "pt" -> Locale("pt", "BR"); "id" -> Locale("in", "ID"); else -> Locale(code) }

    /** Ngữ cảnh có cấu hình ngôn ngữ đã chọn (dùng cho Activity.attachBaseContext). */
    fun wrap(base: Context): Context {
        val cfg = Configuration(base.resources.configuration); cfg.setLocale(localeOf(code(base)))
        return base.createConfigurationContext(cfg)
    }
    /** Resources theo ngôn ngữ đã chọn (dùng cho Service.getResources). */
    fun resources(base: Context): Resources = wrap(base).resources
}
