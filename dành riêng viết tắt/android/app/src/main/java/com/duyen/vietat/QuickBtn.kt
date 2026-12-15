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

    /** Chữ hiện có trong ô chat để NỐI mẫu vào cuối: ô đang hiện chữ gợi ý (hint, vd "Nhập tin nhắn") coi như TRỐNG — nếu không sẽ chèn lẫn cả chữ gợi ý. */
    fun currentText(text: CharSequence?, showingHint: Boolean): String = if (showingHint) "" else text?.toString().orEmpty()

    /** Nút nổi KÉO ĐƯỢC (Duyên 10/12/2026): toạ độ góc TRÊN-TRÁI (px). Kẹp trong màn hình: cách mép [margin], không lên quá [minTop] từ mép trên. */
    fun clampPos(x: Int, y: Int, screenW: Int, screenH: Int, size: Int, margin: Int, minTop: Int): Pair<Int, Int> =
        x.coerceIn(margin, maxOf(margin, screenW - size - margin)) to y.coerceIn(minTop, maxOf(minTop, screenH - size - margin))

    /** Vị trí lần đầu: sát mép phải, 45% chiều cao màn hình. */
    fun defaultPos(screenW: Int, screenH: Int, size: Int, margin: Int): Pair<Int, Int> = (screenW - size - margin) to (screenH * 45 / 100)

    /** Ngón tay đã di chuyển quá ngưỡng [slop] = đang KÉO (không phải bấm). */
    fun isDrag(dx: Int, dy: Int, slop: Int): Boolean = dx * dx + dy * dy > slop * slop
}
