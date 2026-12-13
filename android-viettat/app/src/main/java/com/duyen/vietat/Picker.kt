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
    /** ✏ cuối mỗi mẫu chữ = sửa mẫu đó (Snippet); ➕ ở thanh dưới = thêm mẫu mới (null). Mặc định không làm gì. */
    private val onEdit: (Snippet?) -> Unit = {},
    /** 💡 ở thanh dưới: bật/tắt "Gợi ý khi gõ" NGAY tại bảng (không cần mở lại app). Trả về trạng thái mới; null = không có nút. */
    private val onToggleSuggest: (() -> Boolean)? = null,
    private val suggestOn: Boolean = true,
    /** Địa chỉ trang Tra giá (GiaUrl.build). Rỗng = không hiện nút 💰; có = 💰 ở thanh dưới mở Tra giá phủ lên bảng chọn (không cần mở app chính). */
    private val giaUrl: String = "",
    /** Tra giá mở = true: service đổi cửa sổ nổi sang FULL MÀN HÌNH (nhận bàn phím, trang co lại khi bàn phím hiện); đóng = false: trả như cũ. */
    private val onGiaFull: (Boolean) -> Unit = {},
    /** Địa chỉ trang 🔮 Mệnh & chỉ số (GiaUrl.build(url, "viettat.html?menh=1")). Rỗng = không hiện nút 🔮; dùng chung khung + cửa sổ full màn hình với Tra giá. */
    private val menhUrl: String = "",
    /** 🎁 Combo (12/2026): true = hiện nút 🎁 ở thanh dưới → danh sách combo từ CRM; chọn combo = chữ combo + mẫu tin riêng + ảnh, rồi 🔍 để ghép thêm mẫu tin có sẵn. */
    private val comboOn: Boolean = false,
    /** ＋ Tạo combo mới: ExpanderService mở app (tab 🎁 Combo) rồi đóng bảng chọn. */
    private val onComboForm: () -> Unit = {},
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
    // ----- 🎁 Combo -----
    private var comboList = false                 // đang xem DANH SÁCH combo (thay cho danh sách mẫu)
    private var comboCur: Combo? = null           // combo đã chọn: cur = các lựa chọn của combo (chữ combo, mẫu tin, ảnh); các mục đã chọn giữ nguyên khi chuyển sang tìm mẫu để ghép
    private var comboOpts: List<String>? = null
    private var combos: List<Combo> = emptyList()
    private var comboMsg = ""
    private var comboLoading = false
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
        val head = if (comboList) "🎁 Chọn combo (${combos.size})"
            else if (comboCur != null && qry.active) "Ghép mẫu tin: $matchTotal mẫu (giữ nguyên mục combo đã chọn)"
            else if (comboCur != null) "🎁 ${comboCur!!.name}"
            else if (qry.active) "Đang lọc: $matchTotal mẫu" else if (browse && library.isNotEmpty()) "Tất cả: ${library.size} mẫu" else null
        title.text = listOfNotNull(head, if (name != null) "Khách: ${Store.given(name)}" else null, "chạm để chọn nhiều mục").joinToString("  ·  ").replaceFirstChar { it.uppercase() }
        count.text = if (n == 0) "" else "Đã chọn $n"
        count.setTextColor(cText)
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
        val sn = library.firstOrNull { opt in it.options }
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
        if (comboList) { drawComboList(list); return }
        fun header(t: String) = TextView(ctx).apply { text = t; textSize = 13f; setTextColor(cSub); typeface = Typeface.DEFAULT_BOLD; setPadding(dp(4), dp(8), dp(4), dp(2)) }
        if (comboOpts != null && !qry.active) list.addView(comboBanner())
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

    private fun chip(kind: String, value: String, label: String, color: Int): TextView {
        val tv = TextView(ctx).apply {
            text = label; textSize = 13f; gravity = Gravity.CENTER; maxLines = 1
            setPadding(dp(10), dp(5), dp(10), dp(5))
            layoutParams = LinearLayout.LayoutParams(WC, WC).apply { rightMargin = dp(6) }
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

    // ---------- DROPDOWN CS + CHỦ ĐỀ (Duyên 10/12/2026): danh sách xổ NGAY TRONG bảng (không dùng popup riêng — popup trong cửa sổ nổi Trợ năng không chắc hiện) ----------
    private val ddItems = HashMap<String, List<Pair<String, String>>>()   // loại (sale|folder) → (giá trị, nhãn)
    private val ddTitle = HashMap<String, String>()
    private val ddViews = HashMap<String, TextView>()
    private lateinit var ddPanel: android.widget.ScrollView
    private lateinit var ddList: LinearLayout
    private var ddOpen = ""

    private fun ddCur(kind: String) = if (kind == "sale") qry.sale else qry.folder

    private fun dropdown(kind: String, title: String, items: List<Pair<String, String>>): TextView {
        ddItems[kind] = items; ddTitle[kind] = title
        val tv = TextView(ctx).apply {
            textSize = 13f; gravity = Gravity.CENTER_VERTICAL; maxLines = 1; ellipsize = android.text.TextUtils.TruncateAt.END
            setPadding(dp(12), dp(9), dp(12), dp(9))
            layoutParams = LinearLayout.LayoutParams(0, WC, 1f).apply { setMargins(dp(3), dp(3), dp(3), dp(3)) }
            setOnClickListener { openDd(kind) }
        }
        ddViews[kind] = tv
        return tv
    }

    /** Cập nhật chữ + màu 2 dropdown theo bộ lọc hiện tại (đang chọn = nền màu, ghi rõ giá trị). */
    private fun refreshDd() {
        for ((kind, tv) in ddViews) {
            val cur = ddCur(kind)
            val label = ddItems[kind].orEmpty().firstOrNull { it.first == cur }?.second
            tv.text = if (cur.isEmpty() || label == null) "${ddTitle[kind]} ▾" else "${ddTitle[kind]}: $label ▾"
            styleChip(tv, cur.isNotEmpty(), cAccent)
        }
    }

    private lateinit var ddBox: LinearLayout
    private lateinit var ddSearch: EditText
    private var ddFocus = false   // dropdown đã bật chế độ nhận bàn phím (để gõ ô tìm trong dropdown)

    private fun closeDd() {
        ddOpen = ""
        if (::ddBox.isInitialized) ddBox.visibility = View.GONE
        if (ddFocus) { ddFocus = false; if (!expanded) onExpand(false) }   // trả focus lại cho ô chat của app
    }

    /** Vẽ lại các dòng của dropdown [kind] theo chữ đang gõ ở ô tìm (không dấu, không phân biệt hoa thường). */
    private fun fillDd(kind: String) {
        val cur = ddCur(kind)
        val q = if (::ddSearch.isInitialized) ddSearch.text?.toString().orEmpty() else ""
        ddList.removeAllViews()
        fun addRow(value: String, label: String) {
            ddList.addView(TextView(ctx).apply {
                text = (if (cur == value) "✓  " else "     ") + label; textSize = 14f
                setTextColor(if (cur == value) cAccent else cText)
                if (cur == value) typeface = Typeface.DEFAULT_BOLD
                setPadding(dp(14), dp(10), dp(14), dp(10))
                setOnClickListener { pickDd(kind, value); closeDd() }
            })
        }
        val shown = SnipFilter.filterItems(ddItems[kind].orEmpty(), q)
        if (q.isBlank()) addRow("", "Tất cả")
        shown.forEach { addRow(it.first, it.second) }
        if (shown.isEmpty()) ddList.addView(TextView(ctx).apply { text = "Không có kết quả"; textSize = 14f; setTextColor(cSub); setPadding(dp(14), dp(10), dp(14), dp(10)) })
        ddPanel.scrollTo(0, 0)
    }

    private fun openDd(kind: String) {
        if (ddOpen == kind) { closeDd(); return }
        ddOpen = kind
        ddSearch.hint = "🔍 Tìm ${ddTitle[kind].orEmpty().lowercase()}…"
        ddSearch.setText("")
        fillDd(kind)
        val rows = minOf((ddItems[kind]?.size ?: 0) + 1, 6)
        ddPanel.layoutParams = LinearLayout.LayoutParams(MP, dp(rows * 42 + 4))
        ddBox.visibility = View.VISIBLE
        // ô tìm trong dropdown cần bàn phím → cửa sổ nổi phải nhận focus (giống nút 🔍 ở dưới)
        if (!expanded && !ddFocus) { ddFocus = true; onExpand(true) }
        ddSearch.postDelayed({
            ddSearch.requestFocus()
            (ctx.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager).showSoftInput(ddSearch, InputMethodManager.SHOW_IMPLICIT)
        }, 200)
    }

    private fun pickDd(kind: String, v: String) {
        qry = if (kind == "sale") SnipFilter.Query(qry.code, v, qry.folder, qry.q) else SnipFilter.Query(qry.code, qry.sale, v, qry.q)
        applyQuery()
    }

    private fun buildChips(): View {
        val wrap = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; setPadding(dp(8), dp(2), dp(8), dp(2)) }
        // Mã viết tắt (Tiếp cận · Tư vấn · Báo giá…): LƯỚI 3 CỘT chia đều (3 hàng) để CS bấm cho dễ; mỗi nút có màu riêng khi bật.
        SnipFilter.LEGEND.chunked(3).forEach { part ->
            val row = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL }
            part.forEach { (c, n, col) ->
                row.addView(chip("code", c, "$c $n", col).apply {
                    textSize = 12f; maxLines = 2; setPadding(dp(4), dp(9), dp(4), dp(9))
                    layoutParams = LinearLayout.LayoutParams(0, WC, 1f).apply { setMargins(dp(3), dp(3), dp(3), dp(3)) }
                })
            }
            repeat(3 - part.size) { row.addView(View(ctx), LinearLayout.LayoutParams(0, 1, 1f)) }
            wrap.addView(row)
        }
        // Hàng dropdown: CS (Sale) | Chủ đề (Thư mục có thật trong kho).
        val dd = LinearLayout(ctx).apply { orientation = LinearLayout.HORIZONTAL }
        dd.addView(dropdown("sale", "CS", Crm.saleMap(ctx).map { (id, n) -> id to "$id $n" }))
        val folders = SnipFilter.folders(rowsLib)
        if (folders.isNotEmpty()) dd.addView(dropdown("folder", "Chủ đề", folders.map { it to it }))
        wrap.addView(dd)
        ddList = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL }
        ddPanel = android.widget.ScrollView(ctx).apply { addView(ddList) }
        ddSearch = EditText(ctx).apply {
            textSize = 14f; setTextColor(cText); setHintTextColor(cSub)
            inputType = InputType.TYPE_CLASS_TEXT; imeOptions = EditorInfo.IME_ACTION_SEARCH; setSingleLine(true)
            background = box(cBg, cLine, 1, 16); setPadding(dp(12), dp(8), dp(12), dp(8))
            layoutParams = LinearLayout.LayoutParams(MP, WC).apply { setMargins(dp(6), dp(6), dp(6), dp(4)) }
            addTextChangedListener(object : TextWatcher {
                override fun afterTextChanged(e: Editable?) { if (ddOpen.isNotEmpty()) fillDd(ddOpen) }
                override fun beforeTextChanged(s: CharSequence?, st: Int, c: Int, a: Int) {}
                override fun onTextChanged(s: CharSequence?, st: Int, b: Int, c: Int) {}
            })
            setOnEditorActionListener { _, act, _ ->
                if (act == EditorInfo.IME_ACTION_SEARCH) {
                    val kind = ddOpen
                    val first = SnipFilter.filterItems(ddItems[kind].orEmpty(), text?.toString().orEmpty()).firstOrNull()
                    if (first != null) { pickDd(kind, first.first); closeDd() }
                    true
                } else false
            }
        }
        ddBox = LinearLayout(ctx).apply {
            orientation = LinearLayout.VERTICAL; visibility = View.GONE; background = box(cCard, cLine, 1, 12)
            layoutParams = LinearLayout.LayoutParams(MP, WC).apply { setMargins(dp(8), dp(2), dp(8), dp(4)) }
            addView(ddSearch); addView(ddPanel)
        }
        wrap.addView(ddBox)
        refreshDd()
        return wrap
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
        if (comboList && (qry.code.isNotEmpty() || qry.sale.isNotEmpty() || qry.folder.isNotEmpty())) comboList = false   // chọn chip mã/sale/thư mục = quay về tìm mẫu
        pages = 1
        recompute()
        for ((k, v, tv) in chips) {
            val on = when (k) { "code" -> qry.code == v; "sale" -> qry.sale == v; else -> qry.folder == v }
            val col = if (k == "code") SnipFilter.LEGEND.firstOrNull { it.first == v }?.third ?: cAccent else cAccent
            styleChip(tv, on, col)
        }
        refreshDd()
        if (::matchTv.isInitialized) { matchTv.text = if (qry.active) "$matchTotal mẫu" else ""; clearTv.visibility = if (qry.active) View.VISIBLE else View.GONE }
        fillList(); refresh()
    }

    /** Chỉ tính [cur]/[matchTotal] (không đụng view): có lọc → toàn kho khớp; không lọc → (chế độ lướt) toàn kho, ngược lại các mẫu khớp chữ đang gõ. Hiện [pages] trang. */
    private fun recompute() {
        comboOpts?.let { if (!qry.active) { cur = it; matchTotal = 0; return } }   // đã chọn combo, chưa tìm/lọc → hiện các lựa chọn của combo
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

    // ===== 🎁 Combo (12/2026) =====
    private fun cardBox(text: String, sub: String = "", accent: Boolean = false, click: () -> Unit): View = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        background = box(if (accent) cTint else cCard, if (accent) cAccent else cLine, 1, 12)
        setPadding(dp(12), dp(10), dp(12), dp(10))
        addView(TextView(ctx).apply { this.text = text; textSize = 15f; setTextColor(if (accent) cAccent else cText); typeface = if (accent) Typeface.DEFAULT_BOLD else Typeface.DEFAULT })
        if (sub.isNotEmpty()) addView(TextView(ctx).apply { this.text = sub; textSize = 12f; setTextColor(cSub); maxLines = 2; ellipsize = TextUtils.TruncateAt.END })
        layoutParams = LinearLayout.LayoutParams(MP, WC).apply { topMargin = dp(6) }
        setOnClickListener { click() }
    }

    /** Danh sách combo từ CRM (lọc theo ô tìm nếu đang mở). Chạm 1 combo = chọn combo đó. */
    private fun drawComboList(list: LinearLayout) {
        list.addView(cardBox("← Quay lại danh sách mẫu") { comboList = false; recompute(); fillList(); refresh() })
        list.addView(cardBox("＋ Tạo combo mới (mở app, tab 🎁 Combo)", accent = true) { onComboForm() })
        val shown = combos.filter { ComboOpts.matches(it, qry.q) }
        if (comboLoading && combos.isEmpty()) list.addView(TextView(ctx).apply { text = "Đang tải combo từ CRM…"; textSize = 14f; setTextColor(cSub); setPadding(dp(8), dp(16), dp(8), dp(4)) })
        else if (shown.isEmpty()) list.addView(TextView(ctx).apply {
            text = comboMsg.ifEmpty { if (combos.isEmpty()) "Chưa có combo nào trên CRM — bấm ＋ Tạo combo mới." else "Không có combo khớp." }
            textSize = 14f; setTextColor(cSub); setPadding(dp(8), dp(16), dp(8), dp(4))
        })
        shown.take(60).forEach { c -> list.addView(cardBox("🎁 ${c.name} — ${ComboOpts.money(c.priceVnd)}", ComboOpts.subtitle(c)) { pickCombo(c) }) }
    }

    /** Đầu danh sách khi đã chọn combo: tên combo + bỏ combo + lối ghép mẫu tin có sẵn. */
    private fun comboBanner(): View = LinearLayout(ctx).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LinearLayout.LayoutParams(MP, WC)
        addView(cardBox("✕ Bỏ combo ${comboCur?.name.orEmpty()}", if (comboLoading) "Đang tải ảnh combo…" else "") { clearCombo() })
        if (library.isNotEmpty()) addView(cardBox("➕ Ghép thêm mẫu tin có sẵn", "Gõ vào ô tìm hoặc chọn chip mã/Sale/thư mục — các mục combo đã chọn được giữ lại", accent = true) { if (!expanded) setExpanded(true) })
    }

    private fun openCombos() {
        comboList = true; comboMsg = ""
        combos = Combos.cached(ctx)   // hiện ngay bản đã lưu, rồi cập nhật từ CRM
        comboLoading = true; fillList(); refresh()
        Thread {
            val got = Combos.refresh(ctx)
            val fresh = Combos.cached(ctx)
            listBox.post {
                comboLoading = false; combos = fresh
                comboMsg = if (!got && fresh.isEmpty()) "Không tải được combo — kiểm tra mạng rồi bấm 🎁 lại." else ""
                if (comboList) { fillList(); refresh() }
            }
        }.start()
    }

    private fun pickCombo(c: Combo) {
        comboList = false; comboCur = c
        val have = Combos.haveImages(c)
        comboOpts = ComboOpts.options(c, have)
        comboLoading = have.size < c.images.size
        recompute(); fillList(); refresh()
        if (comboLoading) Thread {
            val files = Combos.downloadImages(c)
            listBox.post {
                if (comboCur?.code == c.code) { comboLoading = false; comboOpts = ComboOpts.options(c, files); recompute(); fillList(); refresh() }
            }
        }.start()
    }

    private fun clearCombo() {
        comboCur = null; comboOpts = null; comboList = false; comboLoading = false
        recompute(); fillList(); refresh()
    }

    // ===== Tra giá trong bảng chọn (12/2026) =====
    private var giaPanel: GiaPanel? = null
    private var giaView: View? = null
    private var rootRef: FrameLayout? = null
    private var barView: View? = null

    private fun openGia() {
        val r = rootRef ?: return
        var p = giaPanel
        if (p == null) {
            p = GiaPanel(ctx, giaUrl, cBg, cText, cSub, cAccent) { closeGia() }
            val v = p.build()
            r.addView(v, FrameLayout.LayoutParams(MP, MP))   // thêm SAU cùng → phủ lên cả danh sách lẫn thanh dưới
            giaPanel = p; giaView = v
        }
        barView?.visibility = View.GONE   // thanh dưới có elevation nên nổi ĐÈ lên trang Tra giá (che nút Sao chép đơn mẫu) → ẩn khi đang tra
        onGiaFull(true)   // FULL MÀN HÌNH (Duyên 12/12/2026: không để ô ngắn) + nhận bàn phím để gõ ô tìm của trang Tra giá
        giaView?.visibility = View.VISIBLE
        p.show()
    }

    private fun closeGia() {
        giaView?.visibility = View.GONE
        barView?.visibility = View.VISIBLE
        onGiaFull(false)   // trả cửa sổ về như cũ (cao/focus theo trạng thái ô tìm mẫu), không cướp focus ô chat
    }

    // ===== 🔮 Mệnh & chỉ số trong bảng chọn (12/2026, Duyên: "check mệnh + chỉ số ngay trên trợ năng giống tra giá") =====
    private var menhPanel: GiaPanel? = null
    private var menhView: View? = null

    private fun openMenh() {
        val r = rootRef ?: return
        var p = menhPanel
        if (p == null) {
            p = GiaPanel(ctx, menhUrl, cBg, cText, cSub, cAccent, "🔮 Mệnh & chỉ số") { closeMenh() }
            val v = p.build()
            r.addView(v, FrameLayout.LayoutParams(MP, MP))
            menhPanel = p; menhView = v
        }
        barView?.visibility = View.GONE
        onGiaFull(true)   // cùng cửa sổ FULL màn hình + nhận bàn phím như Tra giá (cần gõ ngày sinh)
        menhView?.visibility = View.VISIBLE
        p.show()
    }

    private fun closeMenh() {
        menhView?.visibility = View.GONE
        barView?.visibility = View.VISIBLE
        onGiaFull(false)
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
        rootRef = root
        root.addOnAttachStateChangeListener(object : View.OnAttachStateChangeListener {   // bảng chọn đóng → giải phóng WebView Tra giá
            override fun onViewAttachedToWindow(v: View) {}
            override fun onViewDetachedFromWindow(v: View) { giaPanel?.destroy(); giaPanel = null; giaView = null; menhPanel?.destroy(); menhPanel = null; menhView = null }
        })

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
            text = "✕"; textSize = 18f; setTextColor(cText); gravity = Gravity.CENTER; typeface = Typeface.DEFAULT_BOLD
            background = box(cCard, cLine, 1, 22); elevation = 2 * d; contentDescription = "Đóng"   // dạng NÚT tròn
            setOnClickListener { onClose() }
        }, LinearLayout.LayoutParams(dp(44), dp(44)))
        count = TextView(ctx).apply { textSize = 16f; typeface = Typeface.DEFAULT_BOLD }
        bar.addView(count, LinearLayout.LayoutParams(0, WC, 1f).apply { leftMargin = dp(6) })
        btnSearch = TextView(ctx).apply {
            text = "🔍"; textSize = 20f; setTextColor(cText); gravity = Gravity.CENTER
            setOnClickListener { setExpanded(!expanded) }
        }
        if (comboOn) bar.addView(TextView(ctx).apply {
            text = "🎁"; textSize = 20f; gravity = Gravity.CENTER; contentDescription = "Combo"
            setOnClickListener { if (comboList) { comboList = false; recompute(); fillList(); refresh() } else openCombos() }
        }, LinearLayout.LayoutParams(dp(44), dp(44)))
        if (giaUrl.isNotEmpty()) bar.addView(TextView(ctx).apply {
            text = "💰"; textSize = 20f; gravity = Gravity.CENTER
            setOnClickListener { openGia() }
        }, LinearLayout.LayoutParams(dp(44), dp(44)))
        if (menhUrl.isNotEmpty()) bar.addView(TextView(ctx).apply {
            text = "🔮"; textSize = 20f; gravity = Gravity.CENTER; contentDescription = "Mệnh và chỉ số"
            setOnClickListener { openMenh() }
        }, LinearLayout.LayoutParams(dp(44), dp(44)))
        if (library.isNotEmpty()) bar.addView(btnSearch, LinearLayout.LayoutParams(dp(44), dp(44)))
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
        barView = bar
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
