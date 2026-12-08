package com.duyen.vietat

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.text.Layout
import android.text.StaticLayout
import android.text.TextPaint
import android.view.View

/**
 * Lớp phủ "dịch đè lên màn hình gốc" (giống Google Lens): mỗi khối chữ đã dịch được vẽ đúng chỗ khối chữ gốc —
 * ô nền lấy màu từ chính ảnh chụp (che chữ gốc) + chữ Việt co cỡ cho vừa ô.
 * Toạ độ trong [Item.rect] là toạ độ ẢNH CHỤP (= toạ độ màn hình thật, gồm cả thanh trạng thái);
 * khi vẽ, view tự bù vị trí của chính nó trên màn hình nên không lệch dù cửa sổ có bị chừa thanh trạng thái hay tai thỏ.
 */
class ScreenTranslateOverlay(context: Context) : View(context) {

    /** Một khối chữ đã dịch. [lines] = số dòng của khối chữ gốc (để ước cỡ chữ ban đầu). */
    class Item(val rect: Rect, val text: String, val bg: Int, val fg: Int, val lines: Int)

    private class Laid(val item: Item, val layout: StaticLayout, val height: Int)

    private val laid = ArrayList<Laid>()
    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val loc = IntArray(2)
    private val density = context.resources.displayMetrics.density

    /** Thay toàn bộ nội dung bản dịch rồi vẽ lại. Truyền danh sách rỗng để xoá. */
    fun setItems(items: List<Item>) {
        laid.clear()
        for (it in items) {
            val w = it.rect.width().coerceAtLeast(1)
            val h = it.rect.height().coerceAtLeast(1)
            val minSize = 9f * density
            var size = (h.toFloat() / it.lines.coerceAtLeast(1)) * 0.8f
            if (size < minSize) size = minSize
            var layout = build(it, w, size)
            // Tiếng Việt dài hơn tiếng Trung → thu nhỏ dần cho vừa chiều cao khối gốc, nhưng không nhỏ hơn 9sp.
            while (layout.height > h && size > minSize) {
                size = (size * 0.92f).coerceAtLeast(minSize)
                layout = build(it, w, size)
            }
            laid.add(Laid(it, layout, maxOf(h, layout.height)))
        }
        invalidate()
    }

    fun isEmpty() = laid.isEmpty()

    private fun build(it: Item, width: Int, size: Float): StaticLayout {
        val tp = TextPaint(Paint.ANTI_ALIAS_FLAG)
        tp.color = it.fg
        tp.textSize = size
        return StaticLayout.Builder.obtain(it.text, 0, it.text.length, tp, width)
            .setAlignment(Layout.Alignment.ALIGN_NORMAL)
            .setIncludePad(false)
            .build()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (laid.isEmpty()) return
        getLocationOnScreen(loc)
        canvas.save()
        canvas.translate(-loc[0].toFloat(), -loc[1].toFloat())   // đưa hệ toạ độ canvas về hệ toạ độ màn hình thật
        val pad = 3f * density   // rộng hơn chút (trước 2dp) để ô đậm che kín chữ Trung gốc ở mép
        val box = RectF()
        for (l in laid) {
            val r = l.item.rect
            box.set(r.left - pad, r.top - pad, r.right + pad, r.top + l.height + pad)
            bgPaint.color = l.item.bg
            canvas.drawRoundRect(box, 3f * density, 3f * density, bgPaint)
            canvas.save()
            canvas.translate(r.left.toFloat(), r.top.toFloat())
            l.layout.draw(canvas)
            canvas.restore()
        }
        canvas.restore()
    }
}
