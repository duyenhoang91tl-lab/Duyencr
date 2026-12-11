package com.duyen.vietat

/**
 * NÚT NỔI VIẾT TẮT — phần LOGIC THUẦN (không Android) để chạy test trên JVM (test/run-quickbtn-test.sh).
 * Duyên yêu cầu 09/12/2026: bật Trợ năng xong thì ở ô chat của Zalo/Messenger/Pancake… hiện icon Viết Tắt; BẤM VÀO là mở bảng mẫu (chip mã · sale · thư mục + ô tìm)
 * để lướt tìm mẫu NGAY, không cần gõ viết tắt trước. ExpanderService lo phần cửa sổ/sự kiện; ở đây chỉ quyết định: khi nào hiện, đặt ở đâu, chèn vào đâu.
 */
object QuickBtn {
    /** Có nên hiện nút cho ô đang focus: phải là ô SỬA ĐƯỢC, không phải ô mật khẩu, và không phải chính app Viết Tắt (đang ở trong app thì không cần). */
    fun offer(ownPkg: String, pkg: String, editable: Boolean, password: Boolean): Boolean =
        editable && !password && pkg.isNotEmpty() && pkg != ownPkg

    /**
     * Vị trí nút, tính bằng khoảng cách (right, bottom) từ GÓC DƯỚI-PHẢI màn hình (cùng kiểu với bảng chọn: gravity BOTTOM nên không phụ thuộc thanh trạng thái).
     * Nút nằm ngay TRÊN góc phải của ô gõ (không che ô gõ, không che bàn phím), rồi kẹp trong màn hình: cách mép [margin], không tràn lên quá [minTop] từ mép trên.
     */
    fun place(screenW: Int, screenH: Int, fieldTop: Int, fieldRight: Int, size: Int, margin: Int, minTop: Int): Pair<Int, Int> {
        val right = (screenW - fieldRight + margin).coerceIn(margin, maxOf(margin, screenW - size - margin))
        val bottom = (screenH - fieldTop + margin).coerceIn(margin, maxOf(margin, screenH - size - minTop))
        return right to bottom
    }

    /** KÉO NÚT (Duyên 10/12/2026): kẹp (right, bottom) trong màn hình — cách mỗi mép tối thiểu [margin]; màn nhỏ hơn nút không làm giá trị âm/đảo ngược. */
    fun clampPos(screenW: Int, screenH: Int, size: Int, margin: Int, right: Int, bottom: Int): Pair<Int, Int> =
        right.coerceIn(margin, maxOf(margin, screenW - size - margin)) to bottom.coerceIn(margin, maxOf(margin, screenH - size - margin))

    /** Lưu vị trí theo TỈ LỆ (0..1) của khoảng trượt được, để xoay màn hình/đổi cỡ vẫn đúng chỗ. */
    fun toFraction(screenW: Int, screenH: Int, size: Int, right: Int, bottom: Int): Pair<Float, Float> {
        val rw = maxOf(1, screenW - size); val rh = maxOf(1, screenH - size)
        return (right.toFloat() / rw).coerceIn(0f, 1f) to (bottom.toFloat() / rh).coerceIn(0f, 1f)
    }

    /** Từ tỉ lệ đã lưu → (right, bottom) cho màn hình HIỆN TẠI, đã kẹp trong màn hình. */
    fun fromFraction(screenW: Int, screenH: Int, size: Int, margin: Int, fx: Float, fy: Float): Pair<Int, Int> =
        clampPos(screenW, screenH, size, margin, (fx.coerceIn(0f, 1f) * maxOf(1, screenW - size)).toInt(), (fy.coerceIn(0f, 1f) * maxOf(1, screenH - size)).toInt())

    /** Cửa sổ đang hoạt động đổi sang [activePkg]: chỉ ẨN nút khi sang MỘT APP KHÁC thật sự. Cửa sổ hệ thống thoáng qua (thanh thông báo/bảng âm lượng = systemui) hoặc chưa biết (null/rỗng) → GIỮ nút (trước đây ẩn nhầm → "lúc ẩn lúc hiện"). */
    fun shouldHide(btnPkg: String, activePkg: String?): Boolean = !activePkg.isNullOrEmpty() && activePkg != btnPkg && activePkg != "com.android.systemui"

    /** Cử chỉ: di chuyển quá [slop] px so với điểm chạm = KÉO (không phải bấm). */
    fun isDrag(dx: Float, dy: Float, slop: Float): Boolean = dx * dx + dy * dy > slop * slop

    /** Chữ hiện có trong ô chat để NỐI mẫu vào cuối: ô đang hiện chữ gợi ý (hint, vd "Nhập tin nhắn") coi như TRỐNG — nếu không sẽ chèn lẫn cả chữ gợi ý. */
    fun currentText(text: CharSequence?, showingHint: Boolean): String = if (showingHint) "" else text?.toString().orEmpty()
}
