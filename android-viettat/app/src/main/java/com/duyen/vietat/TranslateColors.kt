package com.duyen.vietat

/**
 * Màu ô dịch nổi (ScreenTranslateOverlay) — LUÔN nền đậm + chữ trắng để dễ đọc trên mọi trang (Duyên 2026-12-08).
 * NGUYÊN NHÂN GỐC chữ khó đọc: trước đây nền = trung bình 4 điểm màu của ảnh chụp, chữ đen/trắng chọn theo ngưỡng sáng 140 →
 * trên ảnh sáng/pastel/tông trung bình (vd trang Taobao) chữ và nền cùng tông, tương phản thấp, chữ Trung gốc còn lộ phía sau.
 * Nay: nền = màu ảnh pha [DARK_PERCENT]% độ sáng (giữ chút sắc thái của khối gốc), đặc 100% (che hẳn chữ gốc), chữ trắng.
 * (11/12/2026: DARK_PERCENT 20 → 8 + chữ ĐẬM ở Overlay.) Mọi màu nguồn cho tương phản ≥ 12:1 (chuẩn WCAG AAA là 7:1). Hàm thuần Int ARGB, không phụ thuộc android.graphics → test được trên JVM.
 */
object TranslateColors {
    /** 12/12/2026 (Duyên xin chữ dễ đọc hơn, tương phản cao): 8 → 0 = nền ĐEN TUYỀN + chữ trắng = 21:1 (tối đa theo WCAG; trước ~15-20:1, nền vẫn ngả màu ảnh nên trên ảnh nhiều màu chữ vẫn chưa "đã mắt"). Overlay thêm viền trắng quanh ô + cỡ chữ tối thiểu 11dp.
     *  Lịch sử: Giữ bao nhiêu % độ sáng của màu lấy từ ảnh (8 → tối đa ~20/255, gần đen; trước 20 → xám ~51 vẫn nhạt, Duyên 11/12/2026 xin tăng tương phản). Đổi số này thì chạy lại tools/test-viettat-translate-contrast.js. */
    const val DARK_PERCENT = 0

    /** Màu chữ dịch: trắng đặc. */
    val FG: Int = 0xFFFFFFFF.toInt()

    /** Nền đậm, đặc (alpha 255) từ màu [sampled] lấy trên ảnh chụp. */
    fun darkBg(sampled: Int): Int {
        val r = ((sampled shr 16) and 0xFF) * DARK_PERCENT / 100
        val g = ((sampled shr 8) and 0xFF) * DARK_PERCENT / 100
        val b = (sampled and 0xFF) * DARK_PERCENT / 100
        return (0xFF shl 24) or (r shl 16) or (g shl 8) or b
    }

    private fun lin(c: Int): Double {
        val s = c / 255.0
        return if (s <= 0.03928) s / 12.92 else Math.pow((s + 0.055) / 1.055, 2.4)
    }

    /** Độ sáng tương đối WCAG 0..1. */
    fun luminance(argb: Int): Double =
        0.2126 * lin((argb shr 16) and 0xFF) + 0.7152 * lin((argb shr 8) and 0xFF) + 0.0722 * lin(argb and 0xFF)

    /** Tỷ lệ tương phản WCAG 1..21 giữa hai màu. */
    fun contrast(a: Int, b: Int): Double {
        val l1 = luminance(a)
        val l2 = luminance(b)
        return (maxOf(l1, l2) + 0.05) / (minOf(l1, l2) + 0.05)
    }
}
