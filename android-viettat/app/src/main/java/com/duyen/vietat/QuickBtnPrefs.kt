package com.duyen.vietat

import android.content.Context

/**
 * Công tắc "Nút nổi Viết Tắt" (mặc định BẬT). Lưu bằng SharedPreferences để cả ExpanderService (nhấn giữ nút = tắt)
 * và MainActivity (menu ⋮ bật/tắt lại) dùng chung.
 */
object QuickBtnPrefs {
    private const val FILE = "viettat_prefs"
    private const val KEY = "quick_btn"

    fun enabled(c: Context): Boolean = c.getSharedPreferences(FILE, Context.MODE_PRIVATE).getBoolean(KEY, true)

    fun set(c: Context, on: Boolean) { c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putBoolean(KEY, on).apply() }
}
