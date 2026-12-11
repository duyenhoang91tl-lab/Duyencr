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

    // Vị trí nút do người dùng KÉO (khoảng cách px từ góc dưới-phải). -1 = chưa kéo lần nào → đặt tự động trên góc phải ô gõ.
    fun pos(c: Context): Pair<Int, Int>? {
        val sp = c.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        val r = sp.getInt("pos_r", -1); val b = sp.getInt("pos_b", -1)
        return if (r < 0 || b < 0) null else r to b
    }

    fun setPos(c: Context, right: Int, bottom: Int) { c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putInt("pos_r", right).putInt("pos_b", bottom).apply() }
}
