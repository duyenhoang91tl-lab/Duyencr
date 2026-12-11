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

    private const val KX = "quick_btn_fx"
    private const val KY = "quick_btn_fy"

    /** Vị trí nút do NGƯỜI DÙNG KÉO (tỉ lệ 0..1 của khoảng trượt, tính từ góc dưới-phải — xem [QuickBtn.toFraction]); null = chưa kéo lần nào → nút tự đặt gần ô gõ. */
    fun pos(c: Context): Pair<Float, Float>? {
        val sp = c.getSharedPreferences(FILE, Context.MODE_PRIVATE)
        return if (sp.contains(KX) && sp.contains(KY)) sp.getFloat(KX, 0f) to sp.getFloat(KY, 0f) else null
    }

    fun setPos(c: Context, fx: Float, fy: Float) { c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putFloat(KX, fx).putFloat(KY, fy).apply() }

    /** Quên vị trí đã kéo → nút quay lại tự đặt gần ô gõ (menu ⋮ › Đặt lại vị trí nút nổi). */
    fun resetPos(c: Context) { c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().remove(KX).remove(KY).apply() }
}
