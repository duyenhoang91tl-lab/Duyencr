package com.duyen.vietat

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import java.io.File

/**
 * Bảng chọn nội dung GỌN kiểu bảng chọn ảnh của Android/Google Photos (Duyên yêu cầu 2026-10-27):
 *  - chữ: thẻ gọn (tối đa 3 dòng); hình + ghi âm: LƯỚI 3 cột ô vuông nhỏ, dấu tích tròn ở góc trên trái;
 *  - chạm = chọn / bỏ chọn, chọn NHIỀU chữ + nhiều hình cùng lúc; NHẤN GIỮ một hình = xem to (chạm để đóng);
 *  - thanh nổi phía dưới: ✕ đóng · "Đã chọn n" · Chia sẻ · Chèn; nút 🎁 ở hàng tiêu đề = ghép combo tạo trên máy;
 *  - cao tối đa ~50% màn hình (do ExpanderService quyết định qua [heightPx]); tự đổi sáng/tối theo hệ thống.
 * Chỉ dựng giao diện; việc chèn/gửi do [onInsert]/[onShare] (ExpanderService) làm, nhận các lựa chọn đã chọn theo đúng thứ tự trong danh sách.
 */
class Picker(
    private val ctx: Context,
    base: List<String>,
    private val name: String?,
    private val heightPx: Int,
    private val onInsert: (List<String>) -> Unit,
    private val onShare: (List<String>) -> Unit,
    private val onClose: () -> Unit,
    /** ✏ cuối mỗi tin mẫu chữ = sửa mẫu đó; ➕ ở thanh dưới = thêm mẫu mới (null). */
    private val onEdit: (Snippet?) -> Unit = {},
    /** 💡 ở thanh dưới: bật/tắt "Gợi ý khi gõ" NGAY tại bảng (không cần mở lại app). Trả về trạng thái mới; null = không có nút. */
    private val onToggleSuggest: (() -> Boolean)? = null,
    private val suggestOn: Boolean = true,
) {
    private val d = ctx.resources.displayMetrics.density
    private fun dp(v: Int) = (v * d).toInt()
    private val MP = ViewGroup.LayoutParams.MATCH_PARENT
    private val WC = ViewGroup.LayoutParams.WRAP_CONTENT

    private val dark = (ctx.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
    private val cBg = if (dark) 0xFF1F1F21.toInt() else 0xFFF8F7F5.toInt()
    private val cCard = if (dark) 0xFF2A2A2D.toInt() else Color.WHITE
    private val cLine = if (dark) 0xFF3C3C40.toInt() else 0xFFDDDDDD.toInt()
    private val cText = if (dark) 0xFFEEEEEE.toInt() else 0xFF111111.toInt()
    private val cSub = if (dark) 0xFFAAAAAA.toInt() else 0xFF666666.toInt()
    private val cAccent = if (dark) 0xFF6FA0FF.toInt() else 0xFF1E66F5.toInt()
    private val cBar = if (dark) 0xFF38383B.toInt() else 0xFFECEAF0.toInt()
    private val cTint = if (dark) 0xFF2B3A55.toInt() else 0xFFDCE8FE.toInt()

    /** Danh sách đang hiện = mẫu tin khớp viết tắt, cộng thêm combo người dùng chọn bằng nút 🎁. */
    private var options: List<String> = base
    private lateinit var list: LinearLayout
    private val selected = LinkedHashSet<Int>()
    private val frames = HashMap<Int, View>()
    private val marks = HashMap<Int, TextView>()
    private val tiles = HashSet<Int>()
    private lateinit var title: TextView
    private lateinit var count: TextView
    private lateinit var btnInsert: TextView
    private lateinit var btnShare: TextView
    private lateinit var preview: ImageView

    fun selectedOptions(): List<String> = selected.sorted().map { options[it] }

    private fun decode(path: String, target: Int): Bitmap? = runCatching {
        val b = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeFile(path, b)
        var s = 1
        while (b.outWidth / (s * 2) >= target && b.outHeight / (s * 2) >= target) s *= 2
        BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = s })
    }.getOrNull()

    private fun pathOf(opt: String) = File(Store.mediaDir, mediaNameOf(opt)).absolutePath

    private fun box(fill: Int, stroke: Int, strokeDp: Int, radiusDp: Int) = GradientDrawable().apply {
        setColor(fill); cornerRadius = radiusDp * d; setStroke(dp(strokeDp), stroke)
    }

    private fun round(v: View, radiusDp: Int) {
        v.clipToOutline = true
        v.outlineProvider = object : ViewOutlineProvider() {
            override fun getOutline(view: View, outline: Outline) {
                outline.setRoundRect(0, 0, view.width, view.height, radiusDp * d)
            }
        }
    }

    private fun styleMark(mk: TextView, on: Boolean) {
        mk.text = if (on) "✓" else ""
        mk.background = if (on) box(cAccent, Color.WHITE, 2, 12) else box(0x33000000, Color.WHITE, 2, 12)
    }

    private fun refresh() {
        val n = selected.size
        title.text = if (name != null) ctx.getString(R.string.pk_customer, Store.given(name)) else ctx.getString(R.string.pk_multi)
        count.text = if (n == 0) "" else ctx.getString(R.string.pk_n, n)
        count.setTextColor(cText)
        btnShare.alpha = if (n == 0) 0.4f else 1f
        btnInsert.alpha = if (n == 0) 0.4f else 1f
        for ((i, v) in frames) {
            val on = i in selected
            if (i in tiles) {
                val p = if (on) dp(6) else 0
                v.setPadding(p, p, p, p)
                v.setBackgroundColor(if (on) cTint else cCard)
            } else {
                v.background = box(if (on) cTint else cCard, if (on) cAccent else cLine, if (on) 2 else 1, 12)
            }
            marks[i]?.let { styleMark(it, on) }
        }
    }

    private fun toggle(i: Int) { if (!selected.add(i)) selected.remove(i); refresh() }

    private fun showPreview(opt: String) {
        preview.setImageBitmap(decode(pathOf(opt), 1600))
        preview.visibility = View.VISIBLE
    }

    private fun textCard(i: Int, opt: String): View {
        val row = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(12), dp(10), dp(12), dp(10))
        }
        val mk = TextView(ctx).apply {
            textSize = 14f; setTextColor(Color.WHITE); gravity = Gravity.CENTER
            layoutParams = LinearLayout.LayoutParams(dp(24), dp(24)).apply { rightMargin = dp(10) }
        }
        marks[i] = mk; row.addView(mk)
        row.addView(TextView(ctx).apply {
            text = Store.resolve(opt, name); textSize = 15f; setTextColor(cText)
            maxLines = 3; ellipsize = TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(0, WC, 1f)
        })
        val sn = Store.snippets.firstOrNull { opt in it.options }
        if (sn != null) row.addView(TextView(ctx).apply {
            text = "✏"; textSize = 18f; setTextColor(cAccent); gravity = Gravity.CENTER
            setOnClickListener { onEdit(sn) }
        }, LinearLayout.LayoutParams(dp(44), dp(44)).apply { leftMargin = dp(4) })
        row.layoutParams = LinearLayout.LayoutParams(MP, WC).apply { topMargin = dp(6) }
        row.setOnClickListener { toggle(i) }
        frames[i] = row
        return row
    }

    private fun tile(i: Int, opt: String, cell: Int, col: Int): View {
        val f = FrameLayout(ctx)
        if (kindOf(opt) == "img") {
            val iv = ImageView(ctx).apply { scaleType = ImageView.ScaleType.CENTER_CROP; setImageBitmap(decode(pathOf(opt), 320)) }
            f.addView(iv, FrameLayout.LayoutParams(MP, MP))
            f.setOnLongClickListener { showPreview(opt); true }
        } else {
            f.addView(TextView(ctx).apply {
                text = ctx.getString(R.string.pk_voice); textSize = 13f; setTextColor(cSub); gravity = Gravity.CENTER
            }, FrameLayout.LayoutParams(MP, MP))
        }
        val mk = TextView(ctx).apply { textSize = 14f; setTextColor(Color.WHITE); gravity = Gravity.CENTER }
        f.addView(mk, FrameLayout.LayoutParams(dp(24), dp(24), Gravity.TOP or Gravity.START).apply { topMargin = dp(6); leftMargin = dp(6) })
        marks[i] = mk; frames[i] = f; tiles += i
        round(f, 8)
        f.setOnClickListener { toggle(i) }
        f.layoutParams = LinearLayout.LayoutParams(cell, cell).apply { rightMargin = if (col < 2) dp(4) else 0; topMargin = dp(4) }
        return f
    }

    private fun fillList() {
        list.removeAllViews(); frames.clear(); marks.clear(); tiles.clear()
        fun header(t: String) = TextView(ctx).apply { text = t; textSize = 13f; setTextColor(cSub); typeface = Typeface.DEFAULT_BOLD; setPadding(dp(4), dp(8), dp(4), dp(2)) }
        val textIdx = options.indices.filter { kindOf(options[it]) == null }
        val mediaIdx = options.indices.filter { kindOf(options[it]) != null }
        // Tách 2 nhóm có tiêu đề + số lượng để biết ngay có những mẫu chữ nào / hình nào (Duyên 16/11).
        if (textIdx.isNotEmpty()) list.addView(header(ctx.getString(R.string.msgs_title, textIdx.size)))
        textIdx.forEach { list.addView(textCard(it, options[it])) }
        val cell = (ctx.resources.displayMetrics.widthPixels - dp(20) - dp(8)) / 3
        if (mediaIdx.isNotEmpty()) list.addView(header(ctx.getString(R.string.pk_media, mediaIdx.size)))
        mediaIdx.chunked(3).forEach { idx ->
            val row = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL }
            idx.forEachIndexed { c, i -> row.addView(tile(i, options[i], cell, c)) }
            list.addView(row)
        }
    }

    /** Lớp phủ danh sách combo; chạm 1 combo = đưa chữ + mẫu tin + ảnh lên đầu danh sách và tích sẵn (mục đã tích trước đó giữ nguyên). */
    private fun showCombos(root: FrameLayout) {
        val panel = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(12), dp(10), dp(12), dp(12)) }
        val scroll = ScrollView(ctx).apply { setBackgroundColor(cBg); elevation = 10 * d; isClickable = true; addView(panel) }
        fun row(t: String, onTap: () -> Unit) = TextView(ctx).apply {
            text = t; textSize = 15f; setTextColor(cText); background = box(cCard, cLine, 1, 12)
            setPadding(dp(12), dp(12), dp(12), dp(12)); setOnClickListener { onTap() }
            layoutParams = LinearLayout.LayoutParams(MP, WC).apply { topMargin = dp(6) }
        }
        panel.addView(row(ctx.getString(R.string.combo_back)) { root.removeView(scroll) })
        if (ComboStore.combos.isEmpty()) panel.addView(TextView(ctx).apply {
            text = ctx.getString(R.string.combo_empty); textSize = 14f; setTextColor(cSub); setPadding(dp(4), dp(12), dp(4), dp(4))
        })
        ComboStore.combos.forEach { c ->
            panel.addView(row("🎁 " + c.name + if (c.images.isEmpty()) "" else "  ·  🖼 " + c.images.size) {
                val items = ComboOpts.options(c).filter { kindOf(it) == null || File(pathOf(it)).exists() }
                val (all, on) = ComboOpts.merge(items, options, selectedOptions())
                options = all; selected.clear(); selected.addAll(on)
                root.removeView(scroll); fillList(); refresh()
            })
        }
        root.addView(scroll, FrameLayout.LayoutParams(MP, MP))
    }

    fun build(): View {
        val root = FrameLayout(ctx).apply { background = box(cBg, cBg, 0, 20); elevation = 12 * d }
        round(root, 20)

        val col = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL }
        col.addView(View(ctx).apply { background = box(0x55888888, 0x55888888, 0, 2) },
            LinearLayout.LayoutParams(dp(36), dp(4)).apply { gravity = Gravity.CENTER_HORIZONTAL; topMargin = dp(8) })
        title = TextView(ctx).apply {
            textSize = 13f; setTextColor(cSub); setPadding(dp(16), dp(8), dp(16), dp(4))
        }
        val head = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL }
        head.addView(title, LinearLayout.LayoutParams(0, WC, 1f))
        head.addView(TextView(ctx).apply {
            text = "🎁 " + ctx.getString(R.string.combo_title); textSize = 14f; setTextColor(cAccent); typeface = Typeface.DEFAULT_BOLD
            background = box(cCard, cLine, 1, 18); setPadding(dp(12), dp(7), dp(12), dp(7))
            setOnClickListener { showCombos(root) }
        }, LinearLayout.LayoutParams(WC, WC).apply { rightMargin = dp(10); topMargin = dp(4) })
        col.addView(head)

        list = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(10), dp(2), dp(10), dp(84)) }
        fillList()
        col.addView(ScrollView(ctx).apply { addView(list) }, LinearLayout.LayoutParams(MP, 0, 1f))
        root.addView(col, FrameLayout.LayoutParams(MP, MP))

        val bar = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            background = box(cBar, cBar, 0, 28); elevation = 6 * d
            setPadding(dp(6), dp(6), dp(8), dp(6))
        }
        bar.addView(TextView(ctx).apply {
            text = "✕"; textSize = 18f; setTextColor(cText); gravity = Gravity.CENTER; typeface = Typeface.DEFAULT_BOLD
            background = box(cCard, cLine, 1, 22); elevation = 2 * d
            setOnClickListener { onClose() }
        }, LinearLayout.LayoutParams(dp(44), dp(44)))
        count = TextView(ctx).apply { textSize = 16f; typeface = Typeface.DEFAULT_BOLD }
        bar.addView(count, LinearLayout.LayoutParams(0, WC, 1f).apply { leftMargin = dp(6) })
        onToggleSuggest?.let { tg ->
            bar.addView(TextView(ctx).apply {
                text = "💡"; textSize = 18f; gravity = Gravity.CENTER; alpha = if (suggestOn) 1f else 0.35f
                setOnClickListener { alpha = if (tg()) 1f else 0.35f }
            }, LinearLayout.LayoutParams(dp(44), dp(44)))
        }
        bar.addView(TextView(ctx).apply {
            text = "➕"; textSize = 18f; setTextColor(cAccent); gravity = Gravity.CENTER
            setOnClickListener { onEdit(null) }
        }, LinearLayout.LayoutParams(dp(44), dp(44)))
        btnShare = TextView(ctx).apply {
            text = ctx.getString(R.string.pk_share); textSize = 15f; setTextColor(cAccent); typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(14), dp(10), dp(14), dp(10))
            setOnClickListener { if (selected.isNotEmpty()) onShare(selectedOptions()) }
        }
        bar.addView(btnShare)
        btnInsert = TextView(ctx).apply {
            text = ctx.getString(R.string.pk_insert); textSize = 15f; setTextColor(Color.WHITE); typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER
            background = box(cAccent, cAccent, 0, 22)
            setPadding(dp(22), dp(10), dp(22), dp(10))
            setOnClickListener { if (selected.isNotEmpty()) onInsert(selectedOptions()) }
        }
        bar.addView(btnInsert)
        root.addView(bar, FrameLayout.LayoutParams(MP, WC, Gravity.BOTTOM).apply { setMargins(dp(10), 0, dp(10), dp(10)) })

        preview = ImageView(ctx).apply {
            visibility = View.GONE; setBackgroundColor(0xEE000000.toInt()); scaleType = ImageView.ScaleType.FIT_CENTER
            setOnClickListener { visibility = View.GONE }
        }
        root.addView(preview, FrameLayout.LayoutParams(MP, MP))

        refresh()
        return root
    }
}
