package com.duyen.vietat

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.graphics.Typeface
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.view.View

/**
 * Lớp phủ "dịch đè lên màn hình gốc" (giống Google Lens): mỗi khối chữ đã dịch được vẽ đúng chỗ khối chữ gốc —
 * ô nền lấy màu từ chính ảnh chụp (che chữ gốc) + chữ Việt co cỡ cho vừa ô.
 * Toạ độ trong [Item.rect] là toạ độ ẢNH CHỤP (= toạ độ màn hình thật, gồm cả thanh trạng thái);
 * khi vẽ, view tự bù vị trí của chính nó trên màn hình nên không lệch dù cửa sổ có bị chừa thanh trạng thái hay tai thỏ.
 *
 * Kiểu BONG BÓNG truyện tranh ([Item.comic] = true): chữ căn GIỮA cả ngang lẫn dọc trong ô, ô rộng hơn chữ gốc ~15% và bo tròn
 * hơn (tiếng Việt dài hơn nên cần chỗ), ô mọc đều lên/xuống quanh tâm bong bóng thay vì chỉ tràn xuống dưới — để che kín chữ gốc
 * mà không lệch ra ngoài khung thoại.
 */
class ScreenTranslateOverlay(context: Context) : View(context) {

    /**
     * Một khối chữ đã dịch. [lines] = số dòng của khối chữ gốc (để ước cỡ chữ ban đầu).
     * [comic] mặc định false → vẽ như cũ (nơi gọi cũ không đổi hành vi).
     */
    class Item(val rect: Rect, val text: String, val bg: Int, val fg: Int, val lines: Int, val comic: Boolean = false)

    /** [box] = ô nền (toạ độ màn hình thật); chữ vẽ tại ([tx], [ty]) — đã gồm phần căn giữa của kiểu bong bóng. */
    private class Laid(val item: Item, val layout: StaticLayout, val box: RectF, val tx: Float, val ty: Float)

    private val laid = ArrayList<Laid>()
    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; color = 0xFFFFFFFF.toInt(); strokeWidth = 1.5f * context.resources.displayMetrics.density }   // viền trắng: tách ô dịch khỏi nền trang → dễ nhìn, tương phản cao (Duyên 12/12/2026)
    private val loc = IntArray(2)
    private val density = context.resources.displayMetrics.density

    /** Độ dời dọc cộng dồn (pixel) của TOÀN BỘ bản dịch so với lúc [setItems] — để bản dịch trượt theo khi cuộn (xem [ScrollTracker]). */
    private var offsetY = 0f

    /** Trượt cả bản dịch thêm [dy] pixel (dy > 0 = xuống) rồi vẽ lại; không dựng lại chữ nên rẻ, gọi được mỗi khung hình. */
    fun addOffsetY(dy: Float) {
        if (laid.isEmpty() || dy == 0f) return
        offsetY += dy
        invalidate()
    }

    /**
     * Các ô bản dịch đang vẽ, dạng [trái, trên, phải, dưới] theo toạ độ màn hình thật, ĐÃ tính độ dời hiện tại và nới ra [inflate] pixel mỗi phía.
     * ScrollTracker dùng làm vùng che: điểm ảnh nằm dưới ô bản dịch không được dùng để dò độ dời cuộn.
     */
    fun boxesOnScreen(inflate: Int, atOffset: Float = offsetY): List<IntArray> = laid.map {
        intArrayOf(it.box.left.toInt() - inflate, (it.box.top + atOffset).toInt() - inflate,
            it.box.right.toInt() + inflate, (it.box.bottom + atOffset).toInt() + inflate)
    }

    /** Độ dời dọc cộng dồn hiện tại — nơi gọi ghi lại tại lúc chụp khung hình để [addItems] / [boxesOnScreen] quy đổi đúng. */
    fun offsetYNow(): Float = offsetY

    /**
     * THÊM ô dịch cho phần nội dung mới lộ ra khi đang cuộn (không xoá ô cũ, không đặt lại độ dời). [items] có toạ độ của ẢNH CHỤP tại thời điểm
     * độ dời là [captureOffsetY]; ô được lưu theo hệ toạ độ gốc (trừ đi độ dời lúc chụp) nên dù OCR/dịch mất ~1 s và bản dịch đã trượt tiếp
     * theo tay thì ô mới vẫn nằm đúng chỗ.
     */
    fun addItems(items: List<Item>, captureOffsetY: Float) {
        if (items.isEmpty()) return
        val pad = 4f * density
        val minSize = 11f * density   // 11dp (trước 9dp): chữ dịch không bị co nhỏ khó đọc để chạy theo ô gốc; ô tự giãn chiều cao nếu cần (Duyên 12/12/2026)
        val dy = Math.round(captureOffsetY)
        for (it in items) {
            val r = Rect(it.rect); r.offset(0, -dy)
            laid.add(layOut(Item(r, it.text, it.bg, it.fg, it.lines, it.comic), pad, minSize))
        }
        invalidate()
    }

    /** Bỏ các ô đã trượt ra xa quá [margin] pixel ngoài màn hình cao [screenH] (giữ lại 1 màn hình mỗi phía để kéo ngược lại vẫn còn bản dịch). */
    fun pruneOffscreen(screenH: Int, margin: Int = screenH) {
        val before = laid.size
        laid.removeAll { it.box.bottom + offsetY < -margin || it.box.top + offsetY > screenH + margin }
        if (laid.size != before) invalidate()
    }

    /** Thay toàn bộ nội dung bản dịch rồi vẽ lại (độ dời về 0). Truyền danh sách rỗng để xoá. */
    fun setItems(items: List<Item>) {
        laid.clear()
        offsetY = 0f
        val pad = 4f * density   // 4dp (trước 3dp, từng 2dp): ô đậm trùm rộng hơn để che kín chữ Trung gốc ở mép (Duyên 11/12/2026: còn lộ nét chữ gốc quanh ô)
        val minSize = 11f * density   // 11dp (trước 9dp): chữ dịch không bị co nhỏ khó đọc để chạy theo ô gốc; ô tự giãn chiều cao nếu cần (Duyên 12/12/2026)
        for (it in items) laid.add(layOut(it, pad, minSize))
        invalidate()
    }

    /** Dựng 1 ô (chữ + hộp nền) cho [it]; toạ độ [Item.rect] đã ở hệ toạ độ gốc của overlay (chưa cộng độ dời). */
    private fun layOut(it: Item, pad: Float, minSize: Float): Laid {
            val h = it.rect.height().coerceAtLeast(1)
            if (it.comic) {
                var w = (it.rect.width() * 1.15f).toInt().coerceAtLeast(1)
                var size = ((h.toFloat() / it.lines.coerceAtLeast(1)) * 0.85f).coerceAtLeast(minSize)
                var layout = build(it, w, size, Layout.Alignment.ALIGN_CENTER)
                while (layout.height > h && size > minSize) {
                    size = (size * 0.92f).coerceAtLeast(minSize)
                    layout = build(it, w, size, Layout.Alignment.ALIGN_CENTER)
                }
                val wide = widenFor(it.text, size, w)
                if (wide > w) { w = wide; layout = build(it, w, size, Layout.Alignment.ALIGN_CENTER) }
                val boxH = maxOf(h, layout.height)
                val left = (it.rect.exactCenterX() - w / 2f).coerceIn(0f, (screenW - w).toFloat().coerceAtLeast(0f))
                val top = it.rect.exactCenterY() - boxH / 2f
                return Laid(it, layout, RectF(left - pad, top - pad, left + w + pad, top + boxH + pad),
                    left, top + (boxH - layout.height) / 2f)
            } else {
                var w = it.rect.width().coerceAtLeast(1)
                var size = ((h.toFloat() / it.lines.coerceAtLeast(1)) * 0.85f).coerceAtLeast(minSize)
                var layout = build(it, w, size, Layout.Alignment.ALIGN_NORMAL)
                // Tiếng Việt dài hơn tiếng Trung → thu nhỏ dần cho vừa chiều cao khối gốc, nhưng không nhỏ hơn 9sp.
                while (layout.height > h && size > minSize) {
                    size = (size * 0.92f).coerceAtLeast(minSize)
                    layout = build(it, w, size, Layout.Alignment.ALIGN_NORMAL)
                }
                // Nhãn hẹp (¥20, 6G…): chữ Việt dài hơn ô gốc → trước đây bị xuống dòng từng ký tự. Nay nới ô ngang cho vừa từ dài nhất.
                val wide = widenFor(it.text, size, w)
                if (wide > w) { w = wide; layout = build(it, w, size, Layout.Alignment.ALIGN_NORMAL) }
                val r = it.rect
                val left = r.left.toFloat().coerceIn(0f, (screenW - w).toFloat().coerceAtLeast(0f))
                return Laid(it, layout, RectF(left - pad, r.top - pad, left + w + pad, r.top + maxOf(h, layout.height) + pad),
                    left, r.top.toFloat())
            }
    }

    fun isEmpty() = laid.isEmpty()

    private val screenW get() = context.resources.displayMetrics.widthPixels

    /** Bề ngang cần để TỪ DÀI NHẤT không bị cắt giữa từ (≥ [w]), tối đa 90% bề ngang màn hình. Trả về [w] nếu đã đủ. */
    private fun widenFor(text: String, size: Float, w: Int): Int {
        val tp = TextPaint(Paint.ANTI_ALIAS_FLAG); tp.textSize = size; tp.typeface = Typeface.DEFAULT_BOLD   // đo bằng chữ ĐẬM như lúc vẽ
        var longest = 0f
        for (word in text.split(Regex("\\s+"))) if (word.isNotEmpty()) longest = maxOf(longest, tp.measureText(word))
        val need = Math.ceil(longest.toDouble()).toInt() + 1
        return if (need > w) need.coerceAtMost((screenW * 0.9f).toInt()).coerceAtLeast(w) else w
    }

    private fun build(it: Item, width: Int, size: Float, align: Layout.Alignment): StaticLayout {
        val tp = TextPaint(Paint.ANTI_ALIAS_FLAG)
        tp.color = it.fg
        tp.textSize = size
        tp.typeface = Typeface.DEFAULT_BOLD   // chữ đậm: nét dày hơn, dễ đọc hơn trên nền đen (Duyên 11/12/2026)
        return StaticLayout.Builder.obtain(it.text, 0, it.text.length, tp, width)
            .setAlignment(align)
            .setIncludePad(false)
            .build()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (laid.isEmpty()) return
        getLocationOnScreen(loc)
        canvas.save()
        canvas.translate(-loc[0].toFloat(), -loc[1].toFloat() + offsetY)   // đưa hệ toạ độ canvas về hệ toạ độ màn hình thật (+ độ dời cuộn)
        for (l in laid) {
            val radius = (if (l.item.comic) 10f else 3f) * density
            bgPaint.color = l.item.bg or 0xFF000000.toInt()   // luôn đặc 100% để che hẳn chữ gốc
            canvas.drawRoundRect(l.box, radius, radius, bgPaint)
            canvas.drawRoundRect(l.box, radius, radius, borderPaint)
            canvas.save()
            canvas.translate(l.tx, l.ty)
            l.layout.draw(canvas)
            canvas.restore()
        }
        canvas.restore()
    }
}
