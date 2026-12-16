package com.duyen.vietat

import android.accessibilityservice.AccessibilityService
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Intent
import android.graphics.BitmapFactory
import android.graphics.PixelFormat
import android.widget.ImageView
import android.widget.Toast
import androidx.core.content.FileProvider
import java.io.File
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.os.Build
import android.os.Bundle
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.WindowManager
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Công tắc an toàn cho bản Google Play: TẮT = dịch vụ KHÔNG BAO GIỜ tự bấm nút/ảnh của app khác (chính sách Trợ năng của Play dễ coi đó là "thao tác thay người dùng").
 * Khi tắt, nhiều hình → mở bảng chia sẻ của Android như nút "Chia sẻ" (người dùng tự chọn nơi gửi). Muốn bật lại sau khi Play đã duyệt: đổi thành true.
 */
internal const val AUTO_TAP_CHAT_PHOTO_BUTTON = false

class ExpanderService : AccessibilityService() {
    private var popup: View? = null
    // Chuỗi theo ngôn ngữ người dùng chọn trong app (mặc định tiếng Anh), đọc lại mỗi lần để đổi ngôn ngữ có hiệu lực ngay.
    private var resCode = ""; private var resCache: android.content.res.Resources? = null
    override fun getResources(): android.content.res.Resources {
        val b = try { baseContext } catch (_: Throwable) { null } ?: return super.getResources()
        val c = LangPrefs.code(b)
        if (c != resCode || resCache == null) { resCache = LangPrefs.resources(b); resCode = c }
        return resCache!!
    }
    private val wm get() = getSystemService(WINDOW_SERVICE) as WindowManager

    override fun onServiceConnected() { Store.init(this); Diag.connectedAt = System.currentTimeMillis(); onFocusEvent() }

    private var lastText = ""

    override fun onAccessibilityEvent(e: AccessibilityEvent) {
        if (e.eventType == AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED || e.eventType == AccessibilityEvent.TYPE_VIEW_FOCUSED) { onFocusEvent(); return }   // nút nổi: hiện/ẩn theo cửa sổ đang mở
        if (e.eventType != AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED &&
            e.eventType != AccessibilityEvent.TYPE_VIEW_TEXT_SELECTION_CHANGED) return
        val pkg = e.packageName?.toString().orEmpty()
        Diag.events++
        if (e.packageName == packageName) { Diag.note(pkg, "", "bỏ qua vì đang gõ TRONG app Duyên CRM — hãy gõ ở app chat khác (Zalo/Messenger/Pancake)"); hide(); return }
        val n = e.source ?: rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)
        if (n == null) { Diag.note(pkg, "", "KHÔNG lấy được ô gõ (app này chặn Trợ năng đọc ô nhập)"); return }
        if (n.isPassword) { Diag.note(pkg, "", "bỏ qua: ô mật khẩu"); hide(); return }
        if (n.isShowingHintText) { Diag.note(pkg, "", "ô đang trống (hiện chữ gợi ý) — bình thường, gõ viết tắt để thử"); hide(); return }
        var text = n.text?.toString().orEmpty()
        if (text.isEmpty() && e.eventType == AccessibilityEvent.TYPE_VIEW_TEXT_CHANGED) text = e.text.joinToString("")
        if (text.isEmpty()) { Diag.note(pkg, "", "ô gõ trống (app không đưa chữ cho Trợ năng đọc?)"); hide(); return }
        if (text.last().isWhitespace()) { Diag.note(pkg, text, "chữ cuối là khoảng trắng — gõ viết tắt xong KHÔNG bấm cách"); hide(); return }
        val toks = Regex("\\S+").findAll(text).toList()
        var span = ""; var typed: String? = null; var hits: List<Snippet> = emptyList()
        // Kiểu "viết tắt + tên", ví dụ: ch Thanh Huyền (chỉ với nội dung có {tên})
        for (k in 1..2) {
            if (toks.size <= k) break
            val a = toks[toks.size - 1 - k]
            val h = Store.snippets.filter { it.abbr.equals(a.value, true) && it.options.any { o -> hasNameToken(o) } }
            if (h.isNotEmpty()) { hits = h; span = text.substring(a.range.first); typed = toks.takeLast(k).joinToString(" ") { it.value }; break }
        }
        if (hits.isEmpty()) { span = toks.last().value; hits = Store.match(span, SuggestPrefs.enabled(this)) }
        if (hits.isEmpty()) {
            Diag.note(pkg, text, "không khớp mục nào với \"$span\" (máy có ${Store.snippets.size} mục viết tắt)")
            hide(); return
        }
        if (popup != null && text == lastText) return
        lastText = text
        val name = typed ?: if (hits.any { s -> s.options.any { hasNameToken(it) } }) findName() else null
        Diag.note(pkg, text, "khớp ${hits.size} mục với \"$span\" → hiện màn chọn")
        try { show(n, text, span, hits, name) }
        catch (ex: Exception) { Diag.note(pkg, text, "KHÔNG hiện được màn chọn: ${ex.javaClass.simpleName} ${ex.message.orEmpty()}") }
    }

    /** Lấy tên khách từ màn hình: dòng "Tới: <tên>" (bình luận) hoặc tiêu đề phía trên (tin nhắn). */
    private fun findName(): String? {
        val root = rootInActiveWindow ?: return null
        class T(val s: String, val r: Rect, val desc: Boolean, val click: Boolean)
        val all = ArrayList<T>()
        fun walk(n: AccessibilityNodeInfo?, depth: Int) {
            if (n == null || depth > 30 || all.size > 300) return
            val tx = n.text?.toString()?.trim()
            val ds = n.contentDescription?.toString()?.trim()
            val s = if (!tx.isNullOrEmpty()) tx else ds
            if (!s.isNullOrEmpty() && !n.isEditable) all += T(s, Rect().also { n.getBoundsInScreen(it) }, tx.isNullOrEmpty(), n.isClickable)
            for (i in 0 until n.childCount) walk(n.getChild(i), depth + 1)
        }
        walk(root, 0)
        val i = all.indexOfFirst { it.s.trimEnd(':').trim().equals("Tới", true) || it.s.startsWith("Tới:") }
        if (i >= 0) {
            val inline = all[i].s.substringAfter(':', "").trim()
            if (inline.isNotEmpty()) return inline
            return all.getOrNull(i + 1)?.s?.takeIf { it.length in 2..60 }
        }
        val h = resources.displayMetrics.heightPixels * 0.14
        val bad = setOf("tin nhắn mới", "tin nhắn", "bình luận")
        return all.filter { it.r.top >= 0 && it.r.top < h && it.s.lowercase() !in bad && it.s.length in 2..60 && it.s.any { c -> c.isLetter() } }
            .sortedWith(compareBy<T>({ it.desc }, { it.r.top / 40 }, { it.r.left }))
            .firstOrNull { !(it.desc && it.click) }?.s
    }

    // ───────────── NÚT NỔI (bản Play): luôn hiện, KÉO ĐƯỢC, BẤM = mở bảng lướt toàn bộ mẫu rồi chèn/nối vào ô chat đang focus ─────────────
    private var btn: View? = null

    private fun hideBtn() { btn?.let { runCatching { wm.removeView(it) } }; btn = null }

    private fun onFocusEvent() {
        if (!QuickBtnPrefs.enabled(this)) { hideBtn(); return }
        if (popup != null) return
        val ap = rootInActiveWindow?.packageName?.toString()
        if (ap == packageName) hideBtn() else if (btn == null) showBtn()
    }

    private fun showBtn() {
        if (btn != null || !QuickBtnPrefs.enabled(this)) return
        val dm = resources.displayMetrics
        fun dp(v: Int) = (v * dm.density).toInt()
        val size = dp(48); val margin = dp(8); val minTop = dp(80)
        val start = QuickBtnPrefs.pos(this) ?: QuickBtn.defaultPos(dm.widthPixels, dm.heightPixels, size, margin)
        val pos = QuickBtn.clampPos(start.first, start.second, dm.widthPixels, dm.heightPixels, size, margin, minTop)
        val iv = ImageView(this)
        iv.setImageDrawable(applicationInfo.loadIcon(packageManager))
        iv.contentDescription = getString(R.string.app_name)
        iv.setPadding(dp(6), dp(6), dp(6), dp(6))
        iv.background = GradientDrawable().apply { shape = GradientDrawable.OVAL; setColor(0xF2FFFFFF.toInt()); setStroke(dp(1), 0x33000000) }
        iv.elevation = dp(4).toFloat()
        val lp = WindowManager.LayoutParams(
            size, size, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply { gravity = Gravity.TOP or Gravity.START; x = pos.first; y = pos.second }
        var sx = 0; var sy = 0; var ox = 0; var oy = 0; var drag = false
        val slop = android.view.ViewConfiguration.get(this).scaledTouchSlop
        iv.setOnTouchListener { v, ev ->
            when (ev.actionMasked) {
                android.view.MotionEvent.ACTION_DOWN -> { sx = ev.rawX.toInt(); sy = ev.rawY.toInt(); ox = lp.x; oy = lp.y; drag = false; true }
                android.view.MotionEvent.ACTION_MOVE -> {
                    val dx = ev.rawX.toInt() - sx; val dy = ev.rawY.toInt() - sy
                    if (!drag && QuickBtn.isDrag(dx, dy, slop)) drag = true
                    if (drag) {
                        val m = resources.displayMetrics
                        val p = QuickBtn.clampPos(ox + dx, oy + dy, m.widthPixels, m.heightPixels, size, margin, minTop)
                        lp.x = p.first; lp.y = p.second
                        runCatching { wm.updateViewLayout(v, lp) }
                    }
                    true
                }
                android.view.MotionEvent.ACTION_UP -> { if (drag) QuickBtnPrefs.setPos(this, lp.x, lp.y) else openBrowse(); true }
                else -> true
            }
        }
        wm.addView(iv, lp)
        btn = iv
    }

    /** Bấm nút nổi: tìm ô gõ đang focus (không có thì ô gõ nhìn thấy đầu tiên), mở bảng lướt; chèn = NỐI vào cuối ô chat. */
    private fun openBrowse() {
        val root = rootInActiveWindow
        val n = root?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)?.takeIf { it.isEditable && !it.isPassword } ?: root?.let { findEditable(it) }
        if (n == null) { say(getString(R.string.svc_tap_field), 3500); return }
        val pkg = n.packageName?.toString().orEmpty()
        runCatching { n.refresh() }
        val text = QuickBtn.currentText(n.text, n.isShowingHintText)
        try { show(n, text, "", Store.snippets, findName()) }
        catch (ex: Exception) { Diag.note(pkg, text, "KHÔNG hiện được bảng lướt: ${ex.javaClass.simpleName} ${ex.message.orEmpty()}") }
    }

    private fun findEditable(root: AccessibilityNodeInfo): AccessibilityNodeInfo? {
        var found: AccessibilityNodeInfo? = null
        fun walk(x: AccessibilityNodeInfo?, depth: Int) {
            if (x == null || found != null || depth > 30) return
            if (x.isEditable && !x.isPassword && x.isVisibleToUser) { found = x; return }
            for (i in 0 until x.childCount) walk(x.getChild(i), depth + 1)
        }
        walk(root, 0)
        return found
    }

    /** Màn chọn TO (Picker): cuộn, chọn nhiều chữ + hình, bấm đúp hình để phóng/thu. Không giới hạn số lựa chọn như popup cũ (≤8). */
    private fun show(n: AccessibilityNodeInfo, text: String, word: String, hits: List<Snippet>, name: String?) {
        hide()
        val d = resources.displayMetrics.density
        fun dp(v: Int) = (v * d).toInt()
        val sh = resources.displayMetrics.heightPixels
        val r = Rect().also { n.getBoundsInScreen(it) }
        // Bảng chọn GỌN: cao tối đa 50% màn hình, nằm TRÊN ô gõ (không che ô gõ), tối thiểu 260dp
        val heightPx = (r.top - dp(24)).coerceIn(dp(260), (sh * 0.5f).toInt())
        val picker = Picker(this, hits.flatMap { it.options }, name, heightPx,
            onInsert = { sel -> markUsed(hits, sel); applySelection(n, text, word, sel, name, share = false); hide() },
            onShare = { sel -> markUsed(hits, sel); applySelection(n, text, word, sel, name, share = true); hide() },
            onClose = { hide() },
            onEdit = { sn -> openEditor(sn?.id.orEmpty(), if (sn == null) word else ""); hide() },
            suggestOn = SuggestPrefs.enabled(this),
            onToggleSuggest = {   // 💡 tắt/bật Gợi ý ngay tại bảng
                val n = !SuggestPrefs.enabled(this); SuggestPrefs.set(this, n)
                android.widget.Toast.makeText(this, if (n) "💡 Bật gợi ý: gõ chữ có trong từ khoá cũng hiện mẫu" else "💡 Tắt gợi ý: phải gõ đúng viết tắt mới hiện mẫu", android.widget.Toast.LENGTH_LONG).show()
                n
            })   // ✏ sửa / ➕ thêm mẫu: mở app ở hộp sửa
        val box = picker.build()
        val lp = WindowManager.LayoutParams(
            resources.displayMetrics.widthPixels, heightPx,
            WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            y = (sh - r.top + dp(8)).coerceAtLeast(dp(80))
        }
        wm.addView(box, lp); popup = box
    }

    /** Ghi nhận mẫu vừa dùng (xếp "🕘 Gần dùng" trong app): mẫu nào có nội dung nằm trong lựa chọn [sel]. */
    private fun markUsed(hits: List<Snippet>, sel: List<String>) {
        hits.filter { h -> h.options.any { it in sel } }.forEach { SnipUsageStore.touch(this, it.id) }
    }

    /** Mở app ở hộp sửa mẫu: [id] rỗng = thêm mới (điền sẵn [abbr] đang gõ). */
    private fun openEditor(id: String, abbr: String) {
        runCatching {
            startActivity(Intent(this, MainActivity::class.java)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)
                .putExtra(MainActivity.EXTRA_EDIT_ID, id).putExtra(MainActivity.EXTRA_EDIT_ABBR, abbr))
        }
    }

    private fun setText(n: AccessibilityNodeInfo, t: String): Boolean {
        fun go() = n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, Bundle().apply {
            putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, t)
        })
        if (go()) return true
        n.refresh()   // node có thể đã cũ sau khi màn chọn hiện → làm mới rồi thử lại 1 lần
        return go()
    }

    /**
     * NGUYÊN NHÂN GỐC "bấm mà không ra gì" (Duyên 2026-10-27): nhiều app chat (Zalo/Messenger/Pancake…) KHÔNG nhận ACTION_SET_TEXT —
     * performAction trả false nhưng code cũ bỏ qua kết quả nên không chèn gì và không báo gì. Dự phòng: chọn đúng đoạn viết tắt rồi DÁN
     * (clipboard); nếu app cũng không cho dán thì để nội dung trong clipboard + báo để người dùng nhấn giữ > Dán.
     */
    private fun pasteFallback(n: AccessibilityNodeInfo, text: String, word: String, filled: String): Boolean {
        (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("viettat", filled))
        val base = (text.length - word.length).coerceAtLeast(0)
        n.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, Bundle().apply {
            putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, base)
            putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, text.length)
        })
        val ok = n.performAction(AccessibilityNodeInfo.ACTION_PASTE)
        if (!ok) say(getString(R.string.svc_copied))
        return ok
    }

    /** Thay đoạn viết tắt cuối ô bằng nội dung `filled`; thử SET_TEXT trước, thất bại thì dán. Ghi kết quả vào Diag. */
    private fun replaceTail(n: AccessibilityNodeInfo, text: String, word: String, filled: String): Boolean {
        val full = text.dropLast(word.length) + filled
        if (setText(n, full)) { Diag.lastInsert = "SET_TEXT thành công (${filled.length} ký tự)"; return true }
        val ok = pasteFallback(n, text, word, filled)
        Diag.lastInsert = if (ok) "SET_TEXT bị app từ chối → đã DÁN thành công" else "SET_TEXT và DÁN đều bị app từ chối → nội dung đã nằm trong clipboard (nhấn giữ ô > Dán)"
        return ok
    }

    private fun insertText(n: AccessibilityNodeInfo, text: String, word: String, opt: String, name: String?) {
        val filled = Store.resolve(opt, name)
        val newText = text.dropLast(word.length) + filled
        val m = Regex("\\{[^}]+\\}").find(filled)
        val base = text.length - word.length
        val st = if (m != null) base + m.range.first else newText.length
        val en = if (m != null) base + m.range.last + 1 else newText.length
        if (!replaceTail(n, text, word, filled)) return   // đã dán/sao chép → không đặt vùng chọn theo nội dung cũ
        n.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, Bundle().apply {
            putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, st)
            putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, en)
        })
    }

    /**
     * Áp các lựa chọn đã chọn (theo thứ tự trong danh sách). Chữ: 1 lựa chọn chữ → chèn như cũ (con trỏ nhảy vào chỗ {…} còn trống);
     * nhiều chữ → nối bằng xuống dòng. Hình/ghi âm: Android chỉ dán được 1 hình vào ô chat nên 1 hình (nút Chèn) → sao chép + dán;
     * nhiều hình, có ghi âm, hoặc bấm Chia sẻ → mở bảng chia sẻ của Android (ACTION_SEND / ACTION_SEND_MULTIPLE).
     */
    private fun applySelection(n: AccessibilityNodeInfo, text: String, word: String, sel: List<String>, name: String?, share: Boolean) {
        val texts = sel.filter { kindOf(it) == null }
        val media = sel.filter { kindOf(it) != null }
        if (texts.size == 1 && media.isEmpty()) { insertText(n, text, word, texts[0], name); return }
        val joined = texts.joinToString("\n") { Store.resolve(it, name) }
        // Chia sẻ (có hình): chữ đi kèm bảng chia sẻ (EXTRA_TEXT + bộ nhớ tạm), không để lại ô gõ; Chèn: chữ vào ô gõ
        val shareText = share && media.isNotEmpty() && joined.isNotEmpty()
        replaceTail(n, text, word, if (shareText) "" else joined)
        if (media.isEmpty()) return
        // Nhiều hình (+ ghi âm) mà KHÔNG bấm "Chia sẻ" → đưa vào Thư viện máy rồi mở BỘ CHỌN ẢNH của app chat (Zalo…): chọn nhiều ảnh như gửi thường, gửi thẳng vào khung chat đang mở.
        val multiImg = !share && Build.VERSION.SDK_INT >= 29 && media.any { kindOf(it) == "img" } && media.size > 1
        // Tự bấm nút ảnh đang TẮT (AUTO_TAP_CHAT_PHOTO_BUTTON): vẫn lưu hình vào album VietTat để người dùng tự bấm nút ảnh của app chat và chọn — không bấm hộ.
        if (multiImg && !AUTO_TAP_CHAT_PHOTO_BUTTON) { saveForManualPick(media); return }
        if (AUTO_TAP_CHAT_PHOTO_BUTTON && multiImg) {
            // NGUYÊN NHÂN GỐC "chọn cả chữ lẫn hình → ô tin nhắn trống" (Duyên 16/11): mở bộ chọn ảnh làm app chat xoá/mất ô soạn tin nên chữ vừa chèn biến mất.
            // Nay giữ chữ trong clipboard và tự chèn lại vào ô soạn tin khi quay về app chat.
            val pk = rootInActiveWindow?.packageName?.toString().orEmpty()
            if (joined.isNotEmpty()) restoreTextLater(pk, joined)
            sendViaChatGallery(media); return
        }
        val uris = media.mapNotNull { m ->
            File(Store.mediaDir, mediaNameOf(m)).takeIf { it.exists() }?.let { FileProvider.getUriForFile(this, "$packageName.files", it) }
        }
        if (uris.isEmpty()) { say(getString(R.string.svc_no_file)); return }
        val allImg = media.all { kindOf(it) == "img" }
        if (uris.size < media.size) say(getString(R.string.svc_missing, media.size - uris.size), 9000)
        // Đúng 1 hình + "Chèn" → dán thẳng vào ô chat. Ghi âm/tệp lẫn vào, hoặc bấm "Chia sẻ" → bảng chia sẻ Android.
        if (allImg && !share && uris.size == 1) { pasteImages(uris, 0, n); return }
        (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(
            if (shareText) ClipData.newPlainText("viettat", joined) else ClipData.newUri(contentResolver, "viettat", uris[0]))
        shareChooser(uris, allImg, media.all { kindOf(it) == "aud" }, if (shareText) joined else null)
    }

    /**
     * NGUYÊN NHÂN GỐC "dán nhiều ảnh vẫn không được" (Duyên 2026-10-31): Android/Zalo chỉ nhận dán 1 hình qua clipboard, và ACTION_PASTE nối tiếp không đưa nhiều hình
     * vào khung chat; bảng chia sẻ chung thì bắt chọn lại người nhận. Cách làm: lưu các hình (đúng thứ tự, hình 1 mới nhất → nằm đầu danh sách) vào album "VietTat" của Thư viện,
     * ghi âm vào Tải xuống/VietTat, rồi BẤM HỘ nút ảnh của app chat → hiện bộ chọn nhiều ảnh quen thuộc của chính Zalo (tick, "Gửi (n)") và gửi vào đúng cuộc trò chuyện đang mở.
     */
    /** Lưu hình vào album "VietTat" (ghi âm vào Tải xuống/VietTat) rồi chỉ HIỆN hướng dẫn; không tự bấm gì trong app khác. */
    private fun saveForManualPick(media: List<String>) {
        Thread {
            val imgs = media.filter { kindOf(it) == "img" }.map { File(Store.mediaDir, mediaNameOf(it)) }.filter { it.exists() }
            val auds = media.filter { kindOf(it) == "aud" }.map { File(Store.mediaDir, mediaNameOf(it)) }.filter { it.exists() }
            if (imgs.size + auds.size < media.size) say(getString(R.string.svc_missing, media.size - imgs.size - auds.size), 9000)
            val okImg = saveMedia(imgs, true); val okAud = saveMedia(auds, false)
            ui.post {
                if (okImg == 0) { say(getString(R.string.svc_gallery_fail)); return@post }
                say(getString(R.string.svc_saved_pick, okImg) + (if (okAud > 0) getString(R.string.svc_audio_note, okAud) else ""), 10000)
            }
        }.start()
    }

    private fun sendViaChatGallery(media: List<String>) {
        Thread {
            val imgs = media.filter { kindOf(it) == "img" }.map { File(Store.mediaDir, mediaNameOf(it)) }.filter { it.exists() }
            val auds = media.filter { kindOf(it) == "aud" }.map { File(Store.mediaDir, mediaNameOf(it)) }.filter { it.exists() }
            if (imgs.size + auds.size < media.size) say(getString(R.string.svc_missing, media.size - imgs.size - auds.size), 9000)
            val okImg = saveMedia(imgs, true); val okAud = saveMedia(auds, false)
            ui.post {
                if (okImg == 0) { say(getString(R.string.svc_gallery_fail)); return@post }
                ui.postDelayed({
                    val pk = rootInActiveWindow?.packageName?.toString().orEmpty()
                    val clicked = clickChatGalleryButton()
                    val auto = clicked && pk.contains("pancake", true)
                    val msg = (if (clicked) getString(R.string.svc_pick_n, okImg) else getString(R.string.svc_tap_photo, okImg)) +
                        (if (okAud > 0) getString(R.string.svc_audio_note, okAud) else "")
                    if (clicked) {
                        say(if (auto) getString(R.string.svc_auto, okImg) else msg)
                        if (auto) startAutoUpload(okImg)
                    } else {
                        val all = media.mapNotNull { m -> File(Store.mediaDir, mediaNameOf(m)).takeIf { it.exists() }?.let { FileProvider.getUriForFile(this, "$packageName.files", it) } }
                        say(getString(R.string.svc_btn_fail) + (if (all.isNotEmpty()) getString(R.string.svc_share_n, all.size) else "") + getString(R.string.svc_saved_album) +
                            // Chi tiết chẩn đoán (tiếng Việt) chỉ cho bản debug.
                            (if ((applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) "\n" + Diag.lastInsert.take(240) else ""), 10000)
                        if (all.isNotEmpty()) shareChooser(all, media.all { kindOf(it) == "img" }, media.all { kindOf(it) == "aud" })
                    }
                }, 500)
            }
        }.start()
    }

    /** Giữ [text] trong clipboard, rồi chờ (tối đa ~90 giây) tới khi quay lại đúng app chat [pk] với ô soạn tin còn TRỐNG thì chèn lại chữ (SET_TEXT, không được thì dán). */
    private fun restoreTextLater(pk: String, text: String) {
        (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("viettat", text))
        var tries = 0; var seenAway = false
        fun tick() {
            tries++
            if (tries > 180) { say(getString(R.string.svc_text_copied_paste)); return }
            val root = rootInActiveWindow
            val cur = root?.packageName?.toString().orEmpty()
            if (cur != pk) seenAway = true
            else if (root != null && (seenAway || tries > 8)) {
                val ed = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)?.takeIf { it.isEditable }
                if (ed != null) {
                    val empty = ed.isShowingHintText || ed.text.isNullOrEmpty()
                    if (empty) {
                        val ok = setText(ed, text) || ed.performAction(AccessibilityNodeInfo.ACTION_PASTE)
                        dlog("khôi phục chữ sau bộ chọn ảnh: " + if (ok) "xong" else "app từ chối (chữ nằm trong clipboard)")
                        if (!ok) say(getString(R.string.svc_text_copied))
                        return
                    }
                    if (ed.text.toString().contains(text.take(20))) return   // chữ vẫn còn trong ô → không cần làm gì
                }
            }
            ui.postDelayed({ tick() }, 500)
        }
        ui.postDelayed({ tick() }, 1500)
    }

    private fun dlog(s: String) { Diag.lastInsert = Diag.lastInsert + " | " + s }
    private fun autoLabel(n: AccessibilityNodeInfo) = listOfNotNull(n.text?.toString(), n.contentDescription?.toString()).joinToString("|")
    private fun autoFind(root: AccessibilityNodeInfo, pred: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo? {
        fun go(n: AccessibilityNodeInfo?, d: Int): AccessibilityNodeInfo? {
            if (n == null || d > 40) return null
            if (pred(n)) return n
            for (k in 0 until n.childCount) go(n.getChild(k), d + 1)?.let { return it }
            return null
        }
        return go(root, 0)
    }
    private fun autoClickUp(n: AccessibilityNodeInfo?): Boolean {
        var x = n; var hops = 0
        while (x != null && hops < 4) { if (x.isClickable && x.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true; x = x.parent; hops++ }
        return false
    }

    /** Chọn [count] ô ảnh ĐẦU (mới nhất) trong bộ chọn ảnh của máy. Trả "ok…" nếu đã bấm đủ, còn lại là lý do (hiện ở Kiểm tra gõ tắt). */
    private fun autoPickPhotos(root: AccessibilityNodeInfo, count: Int): String {
        val sh = resources.displayMetrics.heightPixels; val sw = resources.displayMetrics.widthPixels
        val skip = Regex("camera|máy ảnh|chụp", RegexOption.IGNORE_CASE)
        val tiles = ArrayList<Pair<AccessibilityNodeInfo, Rect>>(); var clickable = 0; val cls = ArrayList<String>()
        fun go(n: AccessibilityNodeInfo?, d: Int) {
            if (n == null || d > 40) return
            val r = Rect().also { n.getBoundsInScreen(it) }
            val w = r.width(); val h = r.height()
            if (n.isClickable) { clickable++; if (cls.size < 4) cls += "${n.className?.toString()?.substringAfterLast('.')}${w}x$h" }
            val square = w > sw * 0.12 && w < sw * 0.6 && h > w * 0.75 && h < w * 1.35
            if (square && n.isClickable && r.top > sh * 0.12 && r.bottom < sh * 0.97 && !skip.containsMatchIn(autoLabel(n))) tiles += n to r
            for (k in 0 until n.childCount) go(n.getChild(k), d + 1)
        }
        go(root, 0)
        val uniq = tiles.distinctBy { (it.second.left / 12) to (it.second.top / 12) }.sortedWith(compareBy({ it.second.top / 12 }, { it.second.left }))
        if (uniq.size < count) return "chưa đủ ô ảnh: thấy ${uniq.size}/$count, nút bấm được $clickable, mẫu ${cls.joinToString(",")}, gói ${root.packageName}"
        var okc = 0
        uniq.take(count).forEach { if (autoClickUp(it.first)) okc++ }
        return if (okc == count) "ok: đã tick $count ô ảnh đầu" else "chỉ tick được $okc/$count ô"
    }

    /** Pancake: nút ảnh mở THƯ VIỆN ẢNH CỦA PANCAKE (không phải ảnh máy) → phải bấm "Tải ảnh lên" rồi tick ảnh trong bộ chọn ảnh của máy. Tự làm 2 bước đó. */
    private fun startAutoUpload(count: Int) {
        var stage = 0; var tries = 0; var pickTries = 0
        fun tick() {
            tries++
            if (tries > 70) { dlog("auto: hết giờ ở bước $stage"); return }
            val root = rootInActiveWindow
            val pk = root?.packageName?.toString().orEmpty()
            if (root != null) when (stage) {
                0 -> if (pk.contains("pancake", true)) {
                    val b = autoFind(root) { n -> val l = autoLabel(n); l.length < 40 && l.contains("tải ảnh lên", true) }
                    if (b != null && autoClickUp(b)) { dlog("auto: đã bấm \"Tải ảnh lên\""); stage = 1; tries = 0 }
                    else if (tries == 14) dlog("auto: chưa thấy nút \"Tải ảnh lên\"")
                }
                1 -> if (!pk.contains("pancake", true) && pk != packageName && Regex("photo|media|picker|gallery|documentsui|files", RegexOption.IGNORE_CASE).containsMatchIn(pk)) {
                    pickTries++
                    val r = autoPickPhotos(root, count)
                    if (r.startsWith("ok")) { dlog("auto: $r"); stage = 2; tries = 0 } else if (pickTries == 6) dlog("auto: $r")
                }
                2 -> {
                    val b = autoFind(root) { n -> val l = autoLabel(n); l.length <= 14 && n.isClickable && Regex("^(xong|done|thêm|add|chọn|select|ok)\\b.*", RegexOption.IGNORE_CASE).matches(l.trim()) }
                    if (b != null && autoClickUp(b)) { dlog("auto: đã bấm Xong → chờ Pancake tải lên rồi bấm Gửi"); return }
                    if (tries == 10) dlog("auto: không thấy nút Xong (bạn bấm Xong giúp)")
                }
            }
            ui.postDelayed({ tick() }, 500)
        }
        ui.postDelayed({ tick() }, 900)
    }

    /**
     * NGUYÊN NHÂN GỐC album "VietTat" phình to (2026-11-14): mỗi lần Chèn nhiều hình, saveMedia lưu thêm bản sao mới vào Thư viện/Tải xuống mà không bao giờ xoá.
     * Nay trước khi lưu đợt mới, xoá các bản sao vt_* do CHÍNH app tạo đã quá 24 giờ (hình đã gửi xong từ lâu). Chỉ xoá file mang tên vt_ trong thư mục VietTat;
     * file của app khác / do app bản cài cũ tạo (không còn quyền) bị Android từ chối → bỏ qua, không ảnh hưởng việc chèn.
     */
    private fun cleanOldMedia(image: Boolean, nowMs: Long) {
        try {
            val base = if (image) android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI else android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI
            val dir = if (image) "Pictures/VietTat%" else "Download/VietTat%"
            val cutoff = (nowMs / 1000 - 24 * 3600).toString()
            contentResolver.delete(base,
                "${android.provider.MediaStore.MediaColumns.DISPLAY_NAME} LIKE ? AND ${android.provider.MediaStore.MediaColumns.RELATIVE_PATH} LIKE ? AND ${android.provider.MediaStore.MediaColumns.DATE_ADDED} < ?",
                arrayOf("vt_%", dir, cutoff))
        } catch (ex: Exception) { /* không dọn được thì thôi, không chặn việc chèn */ }
    }

    /** Lưu file vào MediaStore (không cần quyền từ Android 10). Hình k có ngày chụp = now − k giây → hình 1 mới nhất = đầu danh sách, tick từ trái sang phải đúng thứ tự. */
    private fun saveMedia(files: List<File>, image: Boolean): Int {
        var ok = 0
        val nowMs = System.currentTimeMillis()
        cleanOldMedia(image, nowMs)
        files.forEachIndexed { k, f ->
            try {
                val ext = f.extension.lowercase()
                val mime = android.webkit.MimeTypeMap.getSingleton().getMimeTypeFromExtension(ext) ?: if (image) "image/jpeg" else "audio/mp4"
                val v = android.content.ContentValues().apply {
                    put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, "vt_${nowMs}_${k}.${ext.ifEmpty { if (image) "jpg" else "m4a" }}")
                    put(android.provider.MediaStore.MediaColumns.MIME_TYPE, mime)
                    put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, if (image) "Pictures/VietTat" else "Download/VietTat")
                    if (image) {
                        put(android.provider.MediaStore.Images.Media.DATE_TAKEN, nowMs - k * 1000L)
                        put(android.provider.MediaStore.MediaColumns.DATE_ADDED, (nowMs / 1000) - k)
                    }
                }
                val base = if (image) android.provider.MediaStore.Images.Media.EXTERNAL_CONTENT_URI else android.provider.MediaStore.Downloads.EXTERNAL_CONTENT_URI
                val u = contentResolver.insert(base, v) ?: return@forEachIndexed
                contentResolver.openOutputStream(u)?.use { o -> f.inputStream().use { it.copyTo(o) } }
                ok++
            } catch (ex: Exception) { Diag.lastInsert = "lưu Thư viện lỗi: ${ex.javaClass.simpleName} ${ex.message.orEmpty()}" }
        }
        return ok
    }

    /**
     * Bấm hộ nút "ảnh" của app chat. NGUYÊN NHÂN GỐC "KHÔNG thấy nút ảnh · nút ở dải dưới: (trống)" (Duyên quay video Zalo 2026-10-31): bản cũ chỉ quét 25% DƯỚI CÙNG màn hình,
     * nhưng khi bàn phím đang mở hàng nhập tin của Zalo nằm ở ~54% chiều cao (nút ảnh ở ngay cuối hàng đó) nên không quét tới. Nay tìm ô soạn tin rồi quét
     * ĐÚNG HÀNG đó (± 2 lần chiều cao ô), nút khớp nhãn ảnh|hình|photo|gallery|image… nằm phải nhất; không có ô soạn thì quét nửa dưới màn hình.
     * Mọi nút thấy được trong dải được ghi vào Diag (để chỉnh nhãn nếu Zalo đổi).
     */
    private fun clickChatGalleryButton(): Boolean {
        val root = rootInActiveWindow ?: run { Diag.lastInsert = "mở bộ chọn ảnh: không đọc được màn hình"; return false }
        val h = resources.displayMetrics.heightPixels
        // 1) ô soạn tin: ô đang lấy nét, không có thì ô gõ được nằm thấp nhất
        var input: AccessibilityNodeInfo? = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT)?.takeIf { it.isEditable }
        if (input == null) {
            var lowTop = -1
            fun findEd(n: AccessibilityNodeInfo?, d: Int) {
                if (n == null || d > 30) return
                if (n.isEditable) { val r = Rect().also { n.getBoundsInScreen(it) }; if (r.width() > 0 && r.top > lowTop) { lowTop = r.top; input = n } }
                for (k in 0 until n.childCount) findEd(n.getChild(k), d + 1)
            }
            findEd(root, 0)
        }
        val ir = Rect(); input?.getBoundsInScreen(ir)
        val bandTop = if (input != null) ir.top - ir.height() * 2 else (h * 0.5).toInt()
        val bandBottom = if (input != null) ir.bottom + ir.height() * 2 else h
        val re = Regex("ảnh|hình|photo|gallery|image|picture|media|thư viện|album", RegexOption.IGNORE_CASE)
        val seen = ArrayList<String>(); var best: AccessibilityNodeInfo? = null; var bestLeft = -1
        fun walk(n: AccessibilityNodeInfo?, d: Int) {
            if (n == null || d > 30) return
            val r = Rect().also { n.getBoundsInScreen(it) }
            val cy = (r.top + r.bottom) / 2
            if (cy in bandTop..bandBottom && !n.isEditable && r.width() > 0 && r.width() < 600) {
                val label = listOfNotNull(n.contentDescription?.toString(), n.text?.toString()).joinToString("|")
                val id = n.viewIdResourceName.orEmpty().substringAfterLast('/')
                val str = listOf(label, id).filter { it.isNotEmpty() }.joinToString("|")
                if (str.isNotEmpty() && seen.size < 20) seen += "${str.take(32)}@${r.left}"
                else if (str.isEmpty() && (n.isClickable || n.isFocusable) && seen.size < 20)
                    seen += "[${n.className?.toString()?.substringAfterLast('.').orEmpty().take(12)}${if (n.isClickable) "*" else ""}]@${r.left},${r.top} ${r.width()}x${r.height()}"
                // nhãn chữ phải NGẮN (≤ 25 ký tự) để khỏi bấm nhầm bong bóng tin nhắn có chữ "ảnh"; id thì không giới hạn
                val textHit = label.isNotEmpty() && label.length <= 25 && re.containsMatchIn(label)
                val idHit = id.isNotEmpty() && re.containsMatchIn(id)
                if ((textHit || idHit) && r.left > bestLeft) { best = n; bestLeft = r.left }
            }
            for (k in 0 until n.childCount) walk(n.getChild(k), d + 1)
        }
        walk(root, 0)
        // Dự phòng (không phải Zalo): nút ảnh Pancake KHÔNG có nhãn chữ/id → lấy nút bấm được NHỎ nằm ở nửa phải, TRÁI NHẤT trong cụm biểu tượng [ảnh][mẫu tin][gửi]
        var geo = false
        if (best == null && root.packageName?.toString()?.contains("zalo", true) != true) {
            val sw = resources.displayMetrics.widthPixels
            val cands = ArrayList<Pair<AccessibilityNodeInfo, Int>>()
            fun walk2(n: AccessibilityNodeInfo?, d: Int) {
                if (n == null || d > 30) return
                val r = Rect().also { n.getBoundsInScreen(it) }
                val cy = (r.top + r.bottom) / 2
                if ((n.isClickable || n.actionList.any { it.id == AccessibilityNodeInfo.ACTION_CLICK }) && !n.isEditable && cy in bandTop..bandBottom && r.width() in 1..(sw * 0.2).toInt() && r.left > sw * 0.45) cands += n to r.left
                for (k in 0 until n.childCount) walk2(n.getChild(k), d + 1)
            }
            walk2(root, 0)
            if (cands.size >= 2) { best = cands.minByOrNull { it.second }?.first; geo = best != null }
        }
        var t: AccessibilityNodeInfo? = best
        while (t != null && !t.isClickable) t = t.parent
        val ok = t?.performAction(AccessibilityNodeInfo.ACTION_CLICK) == true
        Diag.lastInsert = "mở bộ chọn ảnh: " + (if (ok) "đã bấm nút ảnh" + (if (geo) " (đoán theo vị trí)" else "") else "KHÔNG thấy nút ảnh") + " · ô soạn tin " + (if (input != null) "y=${ir.top}-${ir.bottom}" else "không thấy") +
            " · nút trên hàng đó: " + (if (seen.isEmpty()) "(trống)" else seen.joinToString(" ; "))
        return ok
    }

    private val ui = android.os.Handler(android.os.Looper.getMainLooper())

    /**
     * Thông báo VẼ TRỰC TIẾP trên màn hình (overlay trợ năng) thay cho Toast. NGUYÊN NHÂN GỐC "bấm Chèn mà không thấy báo gì" (video Duyên 2026-11-01, Pancake):
     * nhiều ROM (MIUI/ColorOS…) ẩn Toast của app không có quyền thông báo nên mọi lời nhắc/lỗi đều vô hình.
     */
    private var noteView: View? = null
    private fun say(msg: String, ms: Long = 7000) {
        ui.post {
            noteView?.let { v -> runCatching { wm.removeView(v) } }
            val d = resources.displayMetrics.density
            val tv = TextView(this).apply {
                text = msg; textSize = 14f; setTextColor(0xFFFFFFFF.toInt())
                setPadding((14 * d).toInt(), (10 * d).toInt(), (14 * d).toInt(), (10 * d).toInt())
                background = GradientDrawable().apply { setColor(0xEE222222.toInt()); cornerRadius = 14 * d }
            }
            val lp = WindowManager.LayoutParams(
                (resources.displayMetrics.widthPixels * 0.92).toInt(), WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE,
                PixelFormat.TRANSLUCENT
            ).apply { gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL; y = (96 * d).toInt() }
            runCatching { wm.addView(tv, lp); noteView = tv }
            ui.postDelayed({ if (noteView === tv) { runCatching { wm.removeView(tv) }; noteView = null } }, ms)
        }
    }

    /**
     * NGUYÊN NHÂN GỐC "chọn nhiều hình mà không vào khung chat" (Duyên 2026-10-27): Android chỉ dán được MỘT hình mỗi lần, nên code cũ với ≥2 hình
     * mở bảng chia sẻ chung (sang Zalo lại phải chọn người nhận). Nay dán TUẦN TỰ: đặt hình i vào clipboard → ACTION_PASTE ở ô gõ đang lấy nét → chờ
     * app chat nhận xong (1,6 giây) → hình kế tiếp. Hình đầu bị từ chối → dự phòng bảng chia sẻ; hình sau bị từ chối → báo còn bao nhiêu hình chưa dán.
     */
    private fun pasteImages(uris: List<android.net.Uri>, i: Int, first: AccessibilityNodeInfo) {
        if (i >= uris.size) { say(getString(R.string.svc_pasted_n, uris.size)); return }
        (getSystemService(CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newUri(contentResolver, "viettat", uris[i]))
        val node = rootInActiveWindow?.findFocus(AccessibilityNodeInfo.FOCUS_INPUT) ?: first.also { it.refresh() }
        val ok = node.performAction(AccessibilityNodeInfo.ACTION_PASTE)
        Diag.lastInsert = "dán hình ${i + 1}/${uris.size}: " + if (ok) "app nhận" else "app TỪ CHỐI dán"
        if (!ok) {
            if (i == 0) { say(getString(R.string.svc_no_paste)); shareChooser(uris, true, false) }
            else say(getString(R.string.svc_paste_partial, i, uris.size - i))
            return
        }
        ui.postDelayed({ pasteImages(uris, i + 1, node) }, 1600)
    }

    private fun shareChooser(uris: List<android.net.Uri>, allImg: Boolean, allAud: Boolean, caption: String? = null) {
        val send = Intent(if (uris.size == 1) Intent.ACTION_SEND else Intent.ACTION_SEND_MULTIPLE).apply {
            type = if (allImg) "image/*" else if (allAud) "audio/*" else "*/*"
            if (uris.size == 1) putExtra(Intent.EXTRA_STREAM, uris[0]) else putParcelableArrayListExtra(Intent.EXTRA_STREAM, ArrayList(uris))
            clipData = ClipData.newRawUri("", uris[0]).also { cd -> for (k in 1 until uris.size) cd.addItem(ClipData.Item(uris[k])) }
            if (caption != null) putExtra(Intent.EXTRA_TEXT, caption)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        startActivity(Intent.createChooser(send, getString(R.string.svc_share_via)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        if (caption != null) say(getString(R.string.svc_caption_copied))
    }

    private fun hide() { popup?.let { runCatching { wm.removeView(it) } }; popup = null; lastText = "" }
    override fun onInterrupt() = hide()
    override fun onDestroy() { Diag.connectedAt = 0L; hide(); hideBtn(); super.onDestroy() }
}
