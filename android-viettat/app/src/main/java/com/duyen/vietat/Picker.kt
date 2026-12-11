package com.duyen.vietat

import android.content.Context
import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.text.Editable
import android.text.InputType
import android.text.TextUtils
import android.text.TextWatcher
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import android.widget.HorizontalScrollView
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
 *  - thanh nổi phía dưới: ✕ đóng · "Đã chọn n" · Chia sẻ · Chèn;
 *  - cao tối đa ~50% màn hình (do ExpanderService quyết định qua [heightPx]); tự đổi sáng/tối theo hệ thống.
 * CHIP BẤM NHANH + Ô TÌM (Duyên 09/12/2026, giống bảng "\" của máy tính): đầu bảng có chip mã (TC/TV/BG/XL…) · Sale · Thư mục; icon 🔍 ở thanh dưới MỞ RỘNG bảng
 *    (cao hơn, nhận bàn phím) và hiện ô tìm. Đang lọc/tìm → tìm trong TOÀN kho [library] ([SnipFilter]), không chỉ các mẫu khớp chữ đang gõ; bỏ lọc → về lại các mẫu khớp chữ gõ.
 * Chỉ dựng giao diện; việc chèn/gửi do [onInsert]/[onShare] (ExpanderService) làm, nhận các lựa chọn đã chọn theo đúng thứ tự trong danh sách.
 */
class Picker(
    private val ctx: Context,
    private val options: List<String>,
    private val name: String?,
    private val heightPx: Int,
    private val onInsert: (List<String>) -> Unit,
    private val onShare: (List<String>) -> Unit,
    private val onClose: () -> Unit,
    /** Toàn kho mẫu để lọc bằng chip/ô tìm; rỗng = không hiện chip/nút tìm (hành vi cũ). */
    private val library: List<Snippet> = emptyList(),
    private val folderName: (Snippet) -> String = { "" },
    /** Báo ExpanderService đổi cửa sổ: true = mở rộng + nhận bàn phím (để gõ ô tìm), false = thu gọn như cũ. */
    private val onExpand: (Boolean) -> Unit = {},
    /** Chế độ LƯỚT (nút nổi, không có chữ viết tắt): mở ra là thấy ngay các mẫu của toàn kho (40 mẫu đầu + "Xem thêm"); chip/ô tìm lọc toàn kho như thường. */
    private val browse: Boolean = false,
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

    private val selected = LinkedHashSet<String>()   // theo NỘI DUNG lựa chọn (không theo vị trí) để giữ lựa chọn khi danh sách đổi theo bộ lọc
    private var cur: List<String> = options          // danh sách đang hiển thị (options gốc, hoặc kết quả lọc toàn kho)
    private var qry = SnipFilter.Query()
    private var matchTotal = 0
    private var pages = 1                            // số trang (mỗi trang SnipFilter.PAGE mẫu) đang mở bằng nút "Xem thêm"
    private var expanded = false
    private lateinit var listBox: LinearLayout
    private lateinit var searchRow: LinearLayout
    private lateinit var search: EditText
    private lateinit var matchTv: TextView
    private lateinit var clearTv: TextView
    private lateinit var btnSearch: TextView
    private val chips = ArrayList<Triple<String, String, TextView>>()   // (loại: code|sale|folder, giá trị, view)
    private val rowsLib by lazy { library.map { SnipFilter.Row(it.abbr, it.keyword, folderName(it), it.options.filter { o -> kindOf(o) == null }) } }
    private val frames = HashMap<Int, View>()
    private val marks = HashMap<Int, TextView>()
    private val tiles = HashSet<Int>()
    private lateinit var title: TextView
    private lateinit var count: TextView
    private lateinit var btnInsert: TextView
    private lateinit var btnShare: TextView
    private lateinit var preview: ImageView

    fun selectedOptions(): List<String> = cur.filter { it in selected }.distinct() + selected.filter { it !in cur }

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
        val head = if (qry.active) "Đang lọc: $matchTotal mẫu" else if (browse && library.isNotEmpty()) "Tất cả: ${library.size} mẫu" else null
        title.text = listOfNotNull(head, if (name != null) "Khách: ${Store.given(name)}" else null, "chạm để chọn nhiều mục").joinToString("  ·  ").replaceFirstChar { it.uppercase() }
        count.text = if (n == 0) "Chưa chọn" else "Đã chọn $n"
        count.setTextColor(if (n == 0) cSub else cText)
        btnShare.alpha = if (n == 0) 0.4f else 1f
        btnInsert.alpha = if (n == 0) 0.4f else 1f
        for ((i, v) in frames) {
            val on = cur[i] in selected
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

    private fun toggle(i: Int) { val o = cur[i]; if (!selected.add(o)) selected.remove(o); refresh() }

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
                text = "🎤\nGhi âm"; textSize = 13f; setTextColor(cSub); gravity = Gravity.CENTER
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
        val list = listBox
        list.removeAllViews(); frames.clear(); marks.clear(); tiles.clear()
        fun header(t: String) = TextView(ctx).apply { text = t; textSize = 13f; setTextColor(cSub); typeface = Typeface.DEFAULT_BOLD; setPadding(dp(4), dp(8), dp(4), dp(2)) }
        val textIdx = cur.indices.filter { kindOf(cur[it]) == null }
        val mediaIdx = cur.indices.filter { kindOf(cur[it]) != null }
        if (cur.isEmpty()) list.addView(TextView(ctx).apply { text = "Không có viết tắt nào khớp"; textSize = 14f; setTextColor(cSub); setPadding(dp(8), dp(16), dp(8), dp(16)) })
        // Tách 2 nhóm có tiêu đề + số lượng để biết ngay có những mẫu chữ nào / hình nào (Duyên 16/11).
        if (textIdx.isNotEmpty()) list.addView(header("💬 Tin nhắn mẫu (${textIdx.size})"))
        textIdx.forEach { list.addView(textCard(it, cur[it])) }
        val cell = (ctx.resources.displayMetrics.widthPixels - dp(20) - dp(8)) / 3
        if (mediaIdx.isNotEmpty()) list.addView(header("🖼 Hình ảnh / ghi âm (${mediaIdx.size})"))
        mediaIdx.chunked(3).forEach { idx ->
            val row = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL }
            idx.forEachIndexed { c, i -> row.addView(tile(i, cur[i], cell, c)) }
            list.addView(row)
        }
        if ((qry.active || browse) && SnipFilter.remaining(matchTotal, pages) > 0) list.addView(moreBtn(SnipFilter.remaining(matchTotal, pages)))
    }

    // ---------- CHIP + Ô TÌM ----------
    private fun styleChip(tv: TextView, on: Boolean, color: Int) {
        tv.background = box(if (on) color else cCard, if (on) color else cLine, 1, 16)
        tv.setTextColor(if (on) Color.WHITE else cText)
    }

    /** [grid] = nút mã xếp lưới 3 cột (mỗi ô chia đều bề ngang, chữ dài xuống 2 dòng) thay vì 1 hàng cuộn ngang. */
    private fun chip(kind: String, value: String, label: String, color: Int, grid: Boolean = false): TextView {
        val tv = TextView(ctx).apply {
            text = label; textSize = if (grid) 12.5f else 13f; gravity = Gravity.CENTER; maxLines = if (grid) 2 else 1
            setPadding(dp(8), dp(6), dp(8), dp(6))
            layoutParams = if (grid) LinearLayout.LayoutParams(0, WC, 1f).apply { rightMargin = dp(6); bottomMargin = dp(6) }
                           else LinearLayout.LayoutParams(WC, WC).apply { rightMargin = dp(6) }
            setOnClickListener {
                // Bấm lại chip đang bật = bỏ chọn (như máy tính).
                val on = when (kind) { "code" -> qry.code == value; "sale" -> qry.sale == value; else -> qry.folder == value }
                val v = if (on) "" else value
                qry = when (kind) {
                    "code" -> SnipFilter.Query(v, qry.sale, qry.folder, qry.q)
                    "sale" -> SnipFilter.Query(qry.code, v, qry.folder, qry.q)
                    else -> SnipFilter.Query(qry.code, qry.sale, v, qry.q)
                }
                applyQuery()
            }
        }
        styleChip(tv, false, color)
        chips += Triple(kind, value, tv)
        return tv
    }

    private fun hscroll(views: List<View>) = HorizontalScrollView(ctx).apply {
        isHorizontalScrollBarEnabled = false
        addView(LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL; views.forEach { addView(it) } })
        setPadding(dp(12), dp(2), dp(6), dp(2))
    }

    // Ô chọn xổ xuống (Duyên 11/12/2026): tên CS + chủ đề (thư mục) thành 2 nút bấm mở danh sách, thay cho 1 hàng chip dài phải cuộn ngang.
    private lateinit var saleBtn: TextView
    private lateinit var folderBtn: TextView
    private val saleList: List<Pair<String, String>> by lazy { Crm.saleMap(ctx).toList() }

    private fun dropdown(): TextView = TextView(ctx).apply {
        textSize = 13.5f; gravity = Gravity.CENTER_VERTICAL; maxLines = 1; ellipsize = TextUtils.TruncateAt.END
        setPadding(dp(12), dp(8), dp(12), dp(8))
        layoutParams = LinearLayout.LayoutParams(0, WC, 1f).apply { rightMargin = dp(6) }
    }

    /** Mở danh sách chọn gắn dưới nút [anchor]: dòng đầu = "Tất cả" (bỏ lọc), còn lại là [labels] theo thứ tự [values]. */
    private fun showMenu(anchor: View, all: String, labels: List<String>, values: List<String>, onPick: (String) -> Unit) {
        val pm = android.widget.PopupMenu(ctx, anchor)
        pm.menu.add(0, 0, 0, all)
        labels.forEachIndexed { i, l -> pm.menu.add(0, i + 1, i + 1, l) }
        pm.setOnMenuItemClickListener { it ->
            onPick(if (it.itemId == 0) "" else values[it.itemId - 1]); true
        }
        pm.show()
    }

    /** Cập nhật chữ + màu 2 ô chọn theo bộ lọc hiện tại (đang lọc = tô nổi, chữ hiện giá trị đã chọn). */
    private fun updateDropdowns() {
        if (!::saleBtn.isInitialized || !::folderBtn.isInitialized) return
        val sName = saleList.firstOrNull { it.first == qry.sale }?.let { "${it.first} ${it.second}" } ?: qry.sale
        saleBtn.text = "👤 " + (if (qry.sale.isEmpty()) "Tất cả CS" else sName) + " ▾"
        folderBtn.text = "📁 " + (if (qry.folder.isEmpty()) "Tất cả chủ đề" else qry.folder) + " ▾"
        styleChip(saleBtn, qry.sale.isNotEmpty(), cAccent)
        styleChip(folderBtn, qry.folder.isNotEmpty(), cAccent)
    }

    private fun buildChips(): View {
        val box = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL }
        // Mã viết tắt (TC/TV/BG/XL…): lưới 3 cột × 3 hàng ngay phía trên, bấm thẳng không phải cuộn ngang.
        val codes = SnipFilter.LEGEND.map { (c, n, col) -> chip("code", c, "$c $n", col, grid = true) }
        codes.chunked(3).forEach { rowViews ->
            box.addView(LinearLayout(ctx).apply {
                orientation = LinearLayout.HORIZONTAL; setPadding(dp(12), dp(2), dp(6), 0)
                rowViews.forEach { addView(it) }
                repeat(3 - rowViews.size) { addView(View(ctx), LinearLayout.LayoutParams(0, 1, 1f).apply { rightMargin = dp(6) }) }
            })
        }
        // Hàng dưới: 2 ô chọn xổ xuống — tên CS · chủ đề (chỉ hiện những thư mục có thật trong kho).
        val folders = SnipFilter.folders(rowsLib)
        saleBtn = dropdown(); folderBtn = dropdown()
        saleBtn.setOnClickListener {
            showMenu(saleBtn, "Tất cả CS", saleList.map { "${it.first} ${it.second}" }, saleList.map { it.first }) { v ->
                qry = SnipFilter.Query(qry.code, v, qry.folder, qry.q); applyQuery()
            }
        }
        folderBtn.setOnClickListener {
            showMenu(folderBtn, "Tất cả chủ đề", folders, folders) { v ->
                qry = SnipFilter.Query(qry.code, qry.sale, v, qry.q); applyQuery()
            }
        }
        box.addView(LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL; setPadding(dp(12), dp(4), dp(6), dp(4))
            addView(saleBtn)
            if (folders.isNotEmpty()) addView(folderBtn)
        })
        updateDropdowns()
        return box
    }

    private fun buildSearchRow(): View {
        searchRow = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL; visibility = View.GONE
            setPadding(dp(12), dp(4), dp(12), dp(4))
        }
        search = EditText(ctx).apply {
            hint = "🔍 Tìm trong nội dung mẫu (vd: kim túi)"; textSize = 14f; setTextColor(cText); setHintTextColor(cSub)
            inputType = InputType.TYPE_CLASS_TEXT; imeOptions = EditorInfo.IME_ACTION_SEARCH; setSingleLine(true)
            background = box(cCard, cLine, 1, 18); setPadding(dp(14), dp(8), dp(14), dp(8))
            addTextChangedListener(object : TextWatcher {
                override fun afterTextChanged(e: Editable?) {
                    val t = e?.toString().orEmpty()
                    if (t == qry.q) return
                    qry = SnipFilter.Query(qry.code, qry.sale, qry.folder, t); applyQuery()
                }
                override fun beforeTextChanged(s: CharSequence?, st: Int, c: Int, a: Int) {}
                override fun onTextChanged(s: CharSequence?, st: Int, b: Int, c: Int) {}
            })
        }
        searchRow.addView(search, LinearLayout.LayoutParams(0, WC, 1f))
        matchTv = TextView(ctx).apply { textSize = 12f; setTextColor(cSub); setPadding(dp(8), 0, dp(4), 0) }
        searchRow.addView(matchTv)
        clearTv = TextView(ctx).apply {
            text = "✕ Bỏ lọc"; textSize = 13f; setTextColor(cAccent); visibility = View.GONE; setPadding(dp(6), dp(6), dp(2), dp(6))
            setOnClickListener { qry = SnipFilter.Query(); search.setText(""); applyQuery() }
        }
        searchRow.addView(clearTv)
        return searchRow
    }

    /** Tính lại danh sách theo bộ lọc, vẽ lại chip + danh sách. Có lọc → tìm trong TOÀN kho (tối đa 40 mẫu); không lọc → về các mẫu khớp chữ đang gõ. */
    private fun applyQuery() {
        pages = 1
        recompute()
        for ((k, v, tv) in chips) {
            val on = when (k) { "code" -> qry.code == v; "sale" -> qry.sale == v; else -> qry.folder == v }
            val col = if (k == "code") SnipFilter.LEGEND.firstOrNull { it.first == v }?.third ?: cAccent else cAccent
            styleChip(tv, on, col)
        }
        updateDropdowns()
        if (::matchTv.isInitialized) { matchTv.text = if (qry.active) "$matchTotal mẫu" else ""; clearTv.visibility = if (qry.active) View.VISIBLE else View.GONE }
        fillList(); refresh()
    }

    /** Chỉ tính [cur]/[matchTotal] (không đụng view): có lọc → toàn kho khớp; không lọc → (chế độ lướt) toàn kho, ngược lại các mẫu khớp chữ đang gõ. Hiện [pages] trang. */
    private fun recompute() {
        if (!qry.active && !browse) { cur = options; matchTotal = 0; return }
        val ok = if (qry.active) library.indices.filter { SnipFilter.matches(rowsLib[it], qry) } else library.indices.toList()
        matchTotal = ok.size
        cur = ok.take(SnipFilter.shown(ok.size, pages)).flatMap { library[it].options }
    }

    private fun moreBtn(left: Int) = TextView(ctx).apply {
        text = "Xem thêm ($left mẫu nữa)"; textSize = 14f; setTextColor(cAccent); typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER
        background = box(cCard, cLine, 1, 18); setPadding(dp(12), dp(10), dp(12), dp(10))
        layoutParams = LinearLayout.LayoutParams(MP, WC).apply { topMargin = dp(10) }
        setOnClickListener { pages++; recompute(); fillList(); refresh() }
    }

    private fun setExpanded(on: Boolean) {
        expanded = on
        searchRow.visibility = if (on) View.VISIBLE else View.GONE
        btnSearch.setTextColor(if (on) cAccent else cText)
        onExpand(on)   // service đổi cửa sổ (cao hơn + nhận bàn phím) rồi mới focus ô tìm
        if (on) search.postDelayed({
            search.requestFocus()
            (ctx.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager).showSoftInput(search, InputMethodManager.SHOW_IMPLICIT)
        }, 200)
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
        col.addView(title)

        if (library.isNotEmpty()) { col.addView(buildChips()); col.addView(buildSearchRow()) }
        listBox = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(10), dp(2), dp(10), dp(84)) }
        recompute()
        fillList()
        col.addView(ScrollView(ctx).apply { addView(listBox) }, LinearLayout.LayoutParams(MP, 0, 1f))
        root.addView(col, FrameLayout.LayoutParams(MP, MP))

        val bar = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            background = box(cBar, cBar, 0, 28); elevation = 6 * d
            setPadding(dp(6), dp(6), dp(8), dp(6))
        }
        bar.addView(TextView(ctx).apply {
            text = "✕"; textSize = 20f; setTextColor(cText); gravity = Gravity.CENTER
            setOnClickListener { onClose() }
        }, LinearLayout.LayoutParams(dp(44), dp(44)))
        count = TextView(ctx).apply { textSize = 16f; typeface = Typeface.DEFAULT_BOLD }
        bar.addView(count, LinearLayout.LayoutParams(0, WC, 1f).apply { leftMargin = dp(6) })
        btnSearch = TextView(ctx).apply {
            text = "🔍"; textSize = 20f; setTextColor(cText); gravity = Gravity.CENTER
            setOnClickListener { setExpanded(!expanded) }
        }
        if (library.isNotEmpty()) bar.addView(btnSearch, LinearLayout.LayoutParams(dp(44), dp(44)))
        btnShare = TextView(ctx).apply {
            text = "Chia sẻ"; textSize = 15f; setTextColor(cAccent); typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(14), dp(10), dp(14), dp(10))
            setOnClickListener { if (selected.isNotEmpty()) onShare(selectedOptions()) }
        }
        bar.addView(btnShare)
        btnInsert = TextView(ctx).apply {
            text = "Chèn"; textSize = 15f; setTextColor(Color.WHITE); typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER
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
