package com.duyen.vietat

import android.content.Context

/** Công tắc + vị trí "Nút nổi Viết Tắt" (mặc định BẬT). Dùng chung cho ExpanderService (hiện/kéo) và MainActivity (menu ⋮ bật/tắt). */
object QuickBtnPrefs {
    private const val FILE = "viettat_prefs"
    private const val KEY = "quick_btn"

    fun enabled(c: Context): Boolean = c.getSharedPreferences(FILE, Context.MODE_PRIVATE).getBoolean(KEY, true)

    fun set(c: Context, on: Boolean) { c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putBoolean(KEY, on).apply() }

    /** Vị trí nút do người dùng kéo (px, góc trên-trái); null = chưa kéo lần nào. */
    fun pos(c: Context): Pair<Int, Int>? {
        val sp = c.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        return if (sp.contains("btn_x") && sp.contains("btn_y")) sp.getInt("btn_x", 0) to sp.getInt("btn_y", 0) else null
    }

    fun setPos(c: Context, x: Int, y: Int) { c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putInt("btn_x", x).putInt("btn_y", y).apply() }
}
