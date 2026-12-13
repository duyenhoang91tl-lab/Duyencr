package com.duyen.vietat

import android.content.Context

/**
 * Công tắc "Gợi ý khi gõ" (mặc định BẬT = hành vi cũ).
 * BẬT: gõ chữ trùng TỪ KHOÁ của mẫu cũng hiện bảng gợi ý. TẮT: chỉ hiện khi gõ ĐÚNG viết tắt.
 */
object SuggestPrefs {
    private const val FILE = "viettat_prefs"
    private const val KEY = "suggest_keyword"
    fun enabled(c: Context): Boolean = c.getSharedPreferences(FILE, Context.MODE_PRIVATE).getBoolean(KEY, true)
    fun set(c: Context, on: Boolean) { c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putBoolean(KEY, on).apply() }
}
