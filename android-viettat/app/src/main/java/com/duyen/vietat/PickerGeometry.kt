package com.duyen.vietat

/**
 * Kích thước + vị trí cửa sổ nổi của bảng chọn (Picker). Thuần Kotlin để test trên JVM (test/PickerGeometryTest.kt).
 * NGUYÊN NHÂN GỐC lỗi "thi thoảng bảng chỉ hiện NỬA màn hình, chọn ảnh không kéo xuống được" (Duyên 12/12/2026): chiều cao cũ = (đỉnh ô chat − 56dp)
 * nên phụ thuộc vị trí ô chat — bàn phím đang mở thì ô chat nằm giữa màn hình → bảng chỉ ~50% (hoặc rơi về mức tối thiểu 260dp khi toạ độ ô chat
 * đọc chưa kịp cập nhật), phần ảnh nằm dưới danh sách chữ bị cắt/khó kéo tới. Nay chiều cao KHÔNG còn phụ thuộc ô chat: luôn gần full màn hình
 * (tối đa 92%, chừa thanh trạng thái) và neo sát đáy trong phạm vi đó.
 */
object PickerGeometry {
    class Box(val height: Int, val bottomMargin: Int)

    /** [screenH] cao màn hình; [statusH] thanh trạng thái; [inputTop] đỉnh ô chat (toạ độ màn hình); [unit] = 1dp theo pixel. */
    fun compute(screenH: Int, statusH: Int, inputTop: Int, unit: Float): Box {
        val gap = (8 * unit).toInt()
        val maxH = (screenH - statusH - gap).coerceAtLeast((260 * unit).toInt())
        val height = (screenH * 0.92f).toInt().coerceIn((260 * unit).toInt(), maxH)
        // đáy cửa sổ ưu tiên ngay trên ô chat (như cũ) nhưng không để đỉnh cửa sổ chui lên thanh trạng thái
        val maxBottom = (screenH - statusH - height).coerceAtLeast(0)
        val bottom = (screenH - inputTop + gap).coerceIn(0, maxBottom)
        return Box(height, bottom)
    }
}
