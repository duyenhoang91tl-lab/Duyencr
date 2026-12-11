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

    /** Việc cần làm với nút nổi sau 1 sự kiện focus: hiện mới / giữ nguyên / ẩn. */
    enum class Act { SHOW, KEEP, HIDE }

    /**
     * CHỈ 1 NÚT, KHÔNG NHẤP NHÁY (Duyên 11/12/2026: "hiện 1 nút duy nhất", "lúc ẩn lúc hiện").
     * NGUYÊN NHÂN GỐC trước đây: mọi sự kiện focus vào chỗ KHÔNG gõ được (danh sách tin, nút gửi…) đều ẨN nút, rồi focus lại ô chat lại VẼ MỚI nút
     * → nút chớp tắt liên tục. Nay: nút đã có sẵn ở cùng app thì GIỮ NGUYÊN (không vẽ lại); chỉ ẨN khi sang app khác, ô mật khẩu hoặc chính app Viết Tắt.
     */
    fun afterFocus(hasBtn: Boolean, btnPkg: String, ownPkg: String, pkg: String, editable: Boolean, password: Boolean): Act {
        if (offer(ownPkg, pkg, editable, password)) return if (hasBtn && btnPkg == pkg) Act.KEEP else Act.SHOW
        if (!hasBtn || password || pkg.isEmpty() || pkg == ownPkg || pkg != btnPkg) return Act.HIDE
        return Act.KEEP
    }

    /** Kẹp vị trí nút (khoảng cách [right]/[bottom] từ góc dưới-phải) vào trong màn hình — dùng khi người dùng KÉO nút hoặc xoay màn hình. */
    fun clampPos(screenW: Int, screenH: Int, right: Int, bottom: Int, size: Int): Pair<Int, Int> =
        right.coerceIn(0, maxOf(0, screenW - size)) to bottom.coerceIn(0, maxOf(0, screenH - size))
}
