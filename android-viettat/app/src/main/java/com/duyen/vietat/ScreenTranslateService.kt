package com.duyen.vietat

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Rect
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.nl.languageid.LanguageIdentification
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import com.google.mlkit.vision.text.japanese.JapaneseTextRecognizerOptions
import com.google.mlkit.vision.text.korean.KoreanTextRecognizerOptions
import com.google.mlkit.vision.text.latin.TextRecognizerOptions
import java.util.concurrent.Executors

/**
 * DỊCH TOÀN MÀN HÌNH ĐÈ LÊN MÀN GỐC (như Google Lens), dịch ra tiếng Việt, chạy trên máy.
 * 6 ngôn ngữ: Anh · Nhật · Trung · Hàn · Nga · Tây Ban Nha (+ chế độ Tự động).
 * Luồng: icon nổi 🌐 thu nhỏ (bấm → menu) → Dịch → ẩn nút + bản dịch cũ → lấy khung hình mới nhất (MediaProjection) → OCR theo từng loại chữ
 * → (Latin) nhận diện Anh/Tây Ban Nha → ML Kit Translate → ScreenTranslateOverlay vẽ đè.
 * ⚠ Tiếng Nga: ML Kit chưa có OCR chữ Cyrillic → chọn "Nga" sẽ báo chưa hỗ trợ quét (dịch Nga cần OCR khác).
 *
 * TRUYỆN TRANH (📖 Truyện): đọc theo DÒNG rồi gom thành BONG BÓNG bằng [ComicBubbles] → dịch cả câu, vẽ kiểu bong bóng.
 * TỰ DỊCH KHI CUỘN (🔄 Cuộn): mỗi khung hình lấy ~960 điểm mẫu so với khung gốc; lệch > 5% = đang cuộn → xoá bản dịch cũ ngay
 * (bản dịch dán theo toạ độ màn hình nên khi cuộn sẽ lệch), màn hình đứng yên ~0,5 s thì tự dịch lại. Những thay đổi do CHÍNH app gây ra
 * (ẩn/hiện nút, vẽ bản dịch) được bỏ qua 0,7 s ([selfChange]) để không tự kích hoạt vòng lặp.
 *
 * BẢN DỊCH TRƯỢT THEO TAY: đang có bản dịch mà cuộn → [ScrollTracker] dò độ dời dọc giữa 2 khung hình (≥ 66 ms/lần, bỏ qua điểm ảnh nằm dưới
 * ô bản dịch và thanh nổi) rồi [ScreenTranslateOverlay.addOffsetY] trượt cả bản dịch theo — không xoá. Dò không chắc (null) thì quay về cách cũ:
 * xoá bản dịch. Dừng cuộn ~0,5 s vẫn dịch lại để chuẩn vị trí và dịch phần nội dung mới lộ ra.
 */
class ScreenTranslateService : Service() {
    companion object {
        const val EXTRA_CODE = "code"
        const val EXTRA_DATA = "data"
        const val ACTION_STOP = "stop"
        @Volatile var running = false
        /** (mã, tên hiển thị) — "auto" = tự nhận ngôn ngữ từng khối. */
        val LANGS = listOf("auto" to "Tự động", "en" to "Anh", "ja" to "Nhật", "zh" to "Trung",
            "ko" to "Hàn", "ru" to "Nga", "es" to "Tây Ban Nha")

        fun start(ctx: Context, code: Int, data: Intent) {
            val i = Intent(ctx, ScreenTranslateService::class.java).putExtra(EXTRA_CODE, code).putExtra(EXTRA_DATA, data)
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i)
        }
        fun stop(ctx: Context) { ctx.stopService(Intent(ctx, ScreenTranslateService::class.java)) }
    }

    private val ui = Handler(Looper.getMainLooper())
    private val worker = Executors.newSingleThreadExecutor()
    private lateinit var wm: WindowManager
    private var projection: MediaProjection? = null
    private var reader: ImageReader? = null
    private var vdisplay: VirtualDisplay? = null
    private var bar: LinearLayout? = null
    private var barLp: WindowManager.LayoutParams? = null
    private var overlay: ScreenTranslateOverlay? = null
    private var langBtn: TextView? = null
    private var langIdx = 0
    private var comicOn = false
    private var scrollOn = false
    private var comicBtn: TextView? = null
    private var scrollBtn: TextView? = null
    private var statusTv: TextView? = null
    // Phát hiện cuộn (chỉ đụng tới trên luồng chính — listener ImageReader chạy trên [ui]).
    private var baseSig: IntArray? = null
    private var ignoreUntil = 0L
    @Volatile private var lastMoveAt = 0L
    private var lastAutoAt = 0L
    private var dirty = false
    private var prevProf: IntArray? = null   // hồ sơ hàng của khung trước (ScrollTracker.profile) để dò độ dời
    private var prevProfAt = 0L
    private var lastDy = 0                    // độ dời lần dò trước → gợi ý phá thế hoà khi hình lặp
    private var lastFollowAt = 0L             // lần cuối trượt được bản dịch theo nội dung
    private val cache = HashMap<String, String>()   // (ngôn ngữ|câu) → bản dịch; chỉ dùng trên luồng worker
    @Volatile private var latest: Bitmap? = null
    @Volatile private var lastFrameAt = 0L
    @Volatile private var busy = false
    private var sw = 0
    private var sh = 0
    private val translators = HashMap<String, Translator>()
    private val recognizers = HashMap<String, TextRecognizer>()

    override fun onBind(i: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent == null || intent.action == ACTION_STOP) { stopSelf(); return START_NOT_STICKY }
        if (running) return START_NOT_STICKY
        try {
            startFg()
            val code = intent.getIntExtra(EXTRA_CODE, 0)
            @Suppress("DEPRECATION") val data = intent.getParcelableExtra<Intent>(EXTRA_DATA)
            if (data == null) { toast("Dịch màn hình: không nhận được quyền chụp màn hình"); stopSelf(); return START_NOT_STICKY }
            val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            projection = mpm.getMediaProjection(code, data)
            // Android 14 bắt buộc đăng ký callback trước khi tạo VirtualDisplay.
            projection?.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() { ui.post { stopSelf() } }
            }, ui)
            startCapture()
            showBar()
            running = true
        } catch (e: Throwable) {
            // Trước đây lỗi ở bước nào cũng im lặng (không icon, không báo) nên không biết vì sao "chưa hiện".
            toast("Dịch màn hình lỗi: " + e.javaClass.simpleName + " - " + (e.message ?: "").take(120))
            stopSelf()
        }
        return START_NOT_STICKY
    }

    private fun startFg() {
        val ch = "viettat_translate"
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel(ch, "Dịch màn hình", NotificationManager.IMPORTANCE_LOW))
        val n = (if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, ch) else Notification.Builder(this))
            .setContentTitle("Dịch màn hình đang bật").setContentText("Bấm icon 🌐 nổi → Dịch màn hình để dịch màn hình hiện tại")
            .setSmallIcon(android.R.drawable.ic_menu_search).build()
        if (Build.VERSION.SDK_INT >= 29) startForeground(7101, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
        else startForeground(7101, n)
    }

    private fun screenSize() {
        if (Build.VERSION.SDK_INT >= 30) {
            val b = wm.currentWindowMetrics.bounds; sw = b.width(); sh = b.height()
        } else {
            @Suppress("DEPRECATION") val d = android.util.DisplayMetrics()
            @Suppress("DEPRECATION") wm.defaultDisplay.getRealMetrics(d); sw = d.widthPixels; sh = d.heightPixels
        }
    }

    /** VirtualDisplay giữ sống, luôn giữ khung hình mới nhất (không tạo lại nhiều lần — Android 14 cấm). */
    private fun startCapture() {
        wm = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        screenSize()
        val dpi = resources.displayMetrics.densityDpi
        val r = ImageReader.newInstance(sw, sh, PixelFormat.RGBA_8888, 3)
        r.setOnImageAvailableListener({ rd ->
            val img = try { rd.acquireLatestImage() } catch (e: Exception) { null } ?: return@setOnImageAvailableListener
            try {
                val now = System.currentTimeMillis()
                val p = img.planes[0]
                if (scrollOn) trackMotion(now, p.buffer, p.rowStride, p.pixelStride)
                if (now - lastFrameAt < 150) return@setOnImageAvailableListener   // giảm tải khi màn hình đang chuyển động
                if (scrollOn && now - lastMoveAt < 400) { latest = null; return@setOnImageAvailableListener }   // đang cuộn: khỏi dựng ảnh (nặng), không dùng ảnh cũ
                val rowPad = p.rowStride - p.pixelStride * sw
                val full = Bitmap.createBitmap(sw + rowPad / p.pixelStride, sh, Bitmap.Config.ARGB_8888)
                full.copyPixelsFromBuffer(p.buffer)
                val bmp = if (full.width != sw) Bitmap.createBitmap(full, 0, 0, sw, sh).also { full.recycle() } else full
                latest = bmp
                lastFrameAt = now
            } catch (e: Exception) { /* bỏ khung lỗi */ } finally { img.close() }
        }, ui)
        reader = r
        vdisplay = projection?.createVirtualDisplay("viettat-translate", sw, sh, dpi,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, r.surface, null, null)
    }

    private fun overlayType() = if (Build.VERSION.SDK_INT >= 26) WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
        else @Suppress("DEPRECATION") WindowManager.LayoutParams.TYPE_PHONE

    private fun showBar() {
        val ov = ScreenTranslateOverlay(this)
        val olp = WindowManager.LayoutParams(WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT, overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT)
        olp.gravity = Gravity.TOP or Gravity.START
        wm.addView(ov, olp); overlay = ov

        // NÚT NỔI THU NHỎ (như Bubble Translate): mặc định chỉ là 1 icon tròn 🌐 kéo thả được, thả xong tự hít vào mép trái/phải.
        // Bấm icon → bung menu dọc [🌐 Dịch · Ngôn ngữ · 📖 Truyện · 🔄 Cuộn · Xoá · ✕ Tắt · trạng thái]; Dịch/Xoá xong hoặc
        // bấm lại icon → thu về icon tròn. Bung/thu/kéo làm đổi điểm ảnh → gọi selfChange() để chế độ 🔄 Cuộn không tưởng là đang cuộn.
        val d = resources.displayMetrics.density
        fun px(v: Int) = (v * d).toInt()
        fun chip(t: String, click: (() -> Unit)?): TextView = TextView(this).apply {
            text = t; setTextColor(Color.WHITE); textSize = 15f
            setPadding(px(16), px(11), px(16), px(11))
            // Một dòng, không tự xuống dòng từng ký tự khi cửa sổ hẹp; thừa thì cắt "…".
            setSingleLine(true); ellipsize = android.text.TextUtils.TruncateAt.END
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
            if (click != null) setOnClickListener { click() }
        }
        val bubble = TextView(this).apply {
            text = "🌐"; textSize = 22f; gravity = Gravity.CENTER
            background = android.graphics.drawable.GradientDrawable().apply { shape = android.graphics.drawable.GradientDrawable.OVAL; setColor(Color.argb(230, 30, 30, 30)) }
            layoutParams = LinearLayout.LayoutParams(px(48), px(48))
            alpha = 0.85f
        }
        val menu = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            background = android.graphics.drawable.GradientDrawable().apply { cornerRadius = 14 * d; setColor(Color.argb(235, 30, 30, 30)) }
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, LinearLayout.LayoutParams.WRAP_CONTENT)
        }
        val row = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        row.addView(bubble); row.addView(menu)
        // NGUYÊN NHÂN GỐC lỗi hiển thị menu (chữ "Dịch màn hình" rớt từng ký tự, cột hẹp 48dp): cửa sổ để WRAP_CONTENT nên khi
        // bung menu hệ thống vẫn giữ bề ngang cũ của icon. Nay đặt bề ngang CỐ ĐỊNH: icon 48dp, bung menu 200dp (đổi trong expand/collapse).
        val lp = WindowManager.LayoutParams(px(48), WindowManager.LayoutParams.WRAP_CONTENT, overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT)
        lp.gravity = Gravity.TOP or Gravity.START; lp.x = px(4); lp.y = px(160)
        var expanded = false
        var restoreX = lp.x
        var restoreY = lp.y
        val menuW = px(200)
        val idleFade = Runnable { if (!expanded) bubble.animate().alpha(0.45f).setDuration(300).start() }   // rảnh 3 giây → icon mờ đi, đỡ vướng nội dung
        fun collapse() {
            if (!expanded) return
            selfChange()
            expanded = false; menu.visibility = View.GONE
            lp.width = px(48)
            lp.x = restoreX; lp.y = restoreY; runCatching { wm.updateViewLayout(row, lp) }
            ui.removeCallbacks(idleFade); ui.postDelayed(idleFade, 3000)
        }
        // Kích thước màn hình HIỆN TẠI (xoay ngang/dọc đổi) — sw/sh của khung chụp chỉ đặt 1 lần lúc bật nên không dùng cho vị trí icon.
        fun scrW() = resources.displayMetrics.widthPixels
        fun scrH() = resources.displayMetrics.heightPixels
        fun expand() {
            selfChange()
            expanded = true; menu.visibility = View.VISIBLE
            lp.width = menuW
            restoreX = lp.x; restoreY = lp.y
            // menu rộng/cao hơn icon: icon sát mép phải/dưới thì dịch sang trái/lên để menu không tràn màn hình.
            menu.measure(View.MeasureSpec.makeMeasureSpec(menuW, View.MeasureSpec.EXACTLY), View.MeasureSpec.UNSPECIFIED)
            if (lp.x + menuW > scrW()) lp.x = (scrW() - menuW - px(8)).coerceAtLeast(0)
            val need = px(48) + menu.measuredHeight
            if (lp.y + need > scrH()) lp.y = (scrH() - need - px(8)).coerceAtLeast(0)
            bubble.alpha = 1f; menu.alpha = 0f; menu.animate().alpha(1f).setDuration(120).start()   // hiện mượt, không bật cái rụp
            runCatching { wm.updateViewLayout(row, lp) }
        }
        menu.addView(chip("🌐 Dịch màn hình") { collapse(); translateNow() })
        langBtn = chip(langLabel()) { langIdx = (langIdx + 1) % LANGS.size; langBtn?.text = langLabel() }
        menu.addView(langBtn)
        comicBtn = chip(comicLabel()) { comicOn = !comicOn; comicBtn?.text = comicLabel() }
        scrollBtn = chip(scrollLabel()) { toggleScroll() }
        menu.addView(comicBtn); menu.addView(scrollBtn)
        menu.addView(chip("🧹 Xoá bản dịch") { selfChange(); overlay?.setItems(emptyList()); collapse() })
        menu.addView(chip("✕ Tắt dịch") { stopSelf() })
        statusTv = chip("Sẵn sàng", null).apply { textSize = 12f; setTextColor(Color.LTGRAY) }
        menu.addView(statusTv)
        // Kéo icon để đổi chỗ; chạm nhẹ (không kéo) = bung/thu menu. Thả xong hít vào mép gần nhất.
        var sx = 0f; var sy = 0f; var ox = 0; var oy = 0; var moved = false; var wasOpen = false
        bubble.setOnTouchListener { _, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { ui.removeCallbacks(idleFade); bubble.animate().cancel(); wasOpen = expanded; if (expanded) collapse(); sx = e.rawX; sy = e.rawY; ox = lp.x; oy = lp.y; moved = false; bubble.alpha = 1f }
                MotionEvent.ACTION_MOVE -> {
                    val dx = e.rawX - sx; val dy = e.rawY - sy
                    if (!moved && (Math.abs(dx) > px(8) || Math.abs(dy) > px(8))) moved = true
                    if (moved) { selfChange(); lp.x = ox + dx.toInt(); lp.y = oy + dy.toInt(); wm.updateViewLayout(row, lp) }
                }
                MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                    bubble.alpha = 0.85f
                    if (!expanded) { ui.removeCallbacks(idleFade); ui.postDelayed(idleFade, 3000) }
                    if (moved) {
                        lp.x = if (lp.x + px(24) < scrW() / 2) px(4) else scrW() - px(48) - px(4)
                        lp.y = lp.y.coerceIn(0, (scrH() - px(48)).coerceAtLeast(0))
                        restoreX = lp.x; restoreY = lp.y; wm.updateViewLayout(row, lp)
                    } else if (e.action == MotionEvent.ACTION_UP && !wasOpen) expand()
                }
            }
            true
        }
        wm.addView(row, lp); bar = row; barLp = lp
        ui.postDelayed(idleFade, 3000)
    }

    private fun langLabel() = "Ngôn ngữ: " + LANGS[langIdx].second

    private fun toast(t: String) = ui.post { Toast.makeText(this, t, Toast.LENGTH_LONG).show() }

    private fun comicLabel() = "📖 Truyện: " + (if (comicOn) "Bật" else "Tắt")
    private fun scrollLabel() = "🔄 Cuộn: " + (if (scrollOn) "Bật" else "Tắt")
    private fun setStatus(t: String) { if (statusTv?.text?.toString() != t) statusTv?.text = t }

    /** Đánh dấu: sắp có thay đổi màn hình do CHÍNH app gây ra (ẩn/hiện nút, vẽ/xoá bản dịch) → bỏ qua khi dò cuộn trong 0,7 s. */
    private fun selfChange() { ignoreUntil = System.currentTimeMillis() + 700; baseSig = null; prevProf = null; lastDy = 0 }

    private fun toggleScroll() {
        scrollOn = !scrollOn
        scrollBtn?.text = scrollLabel()
        ui.removeCallbacks(ticker)
        baseSig = null; prevProf = null; lastDy = 0
        if (scrollOn) {
            dirty = true; lastMoveAt = 0L; lastAutoAt = 0L
            setStatus("Tự dịch khi cuộn")
            ui.post(ticker)
        } else setStatus("Sẵn sàng")
    }

    /** Vòng kiểm tra 250 ms: màn hình đã đứng yên ≥ 0,5 s sau khi cuộn (và cách lần dịch tự động trước ≥ 1,2 s) → dịch lại. */
    private val ticker = object : Runnable {
        override fun run() {
            if (!scrollOn) return
            val now = System.currentTimeMillis()
            if (dirty && !busy && now >= ignoreUntil && now - lastMoveAt >= 500 && now - lastAutoAt >= 1200) {
                dirty = false
                translateNow(true)
            }
            ui.postDelayed(this, 250)
        }
    }

    /** 24×40 điểm mẫu (kênh xanh lá) của khung hình. */
    private fun signature(buf: java.nio.ByteBuffer, rowStride: Int, pixelStride: Int): IntArray {
        val cols = 24; val rows = 40
        val out = IntArray(cols * rows)
        val lim = buf.limit()
        for (j in 0 until rows) {
            val y = (j * 2 + 1) * sh / (rows * 2)
            for (i in 0 until cols) {
                val x = (i * 2 + 1) * sw / (cols * 2)
                val idx = y * rowStride + x * pixelStride + 1
                out[j * cols + i] = if (idx in 0 until lim) buf.get(idx).toInt() and 0xFF else 0
            }
        }
        return out
    }

    /** Đọc độ sáng (kênh xanh lá) của pixel trong bộ đệm khung hình, cho ScrollTracker. */
    private fun frameOf(buf: java.nio.ByteBuffer, rowStride: Int, pixelStride: Int): ScrollTracker.Frame {
        val lim = buf.limit()
        return ScrollTracker.Frame { x, y ->
            val idx = y * rowStride + x * pixelStride + 1
            if (idx in 0 until lim) buf.get(idx).toInt() and 0xFF else 0
        }
    }

    /**
     * Trượt bản dịch theo nội dung: dò độ dời dọc so với khung trước (tối đa ~15 lần/giây). Trả true nếu đã trượt được.
     * Vùng che = các ô bản dịch đang vẽ + thanh nổi (chúng đứng yên hoặc di chuyển khác nội dung nên không được dùng để dò).
     */
    private fun followScroll(now: Long, buf: java.nio.ByteBuffer, rowStride: Int, pixelStride: Int): Boolean {
        val ov = overlay ?: return false
        if (ov.isEmpty() || now - prevProfAt < 66) return false
        val mask = ArrayList<IntArray>(ov.boxesOnScreen(12))
        bar?.let { b ->
            if (b.visibility == View.VISIBLE && b.width > 0) {
                val l = IntArray(2); b.getLocationOnScreen(l)
                mask.add(intArrayOf(l[0] - 12, l[1] - 12, l[0] + b.width + 12, l[1] + b.height + 12))
            }
        }
        val prof = ScrollTracker.profile(frameOf(buf, rowStride, pixelStride), sw, sh, mask)
        val prev = prevProf
        prevProf = prof; prevProfAt = now
        if (prev == null) return false
        val dy = ScrollTracker.estimate(prev, prof, lastDy)
        if (dy == null) return false
        lastDy = dy
        if (dy == 0) return false
        ov.addOffsetY(dy.toFloat())
        lastFollowAt = now; lastMoveAt = now; dirty = true
        setStatus("Đang cuộn…")
        return true
    }

    /**
     * Mỗi khung hình khi 🔄 Cuộn bật: (1) thử trượt bản dịch theo nội dung [followScroll]; (2) so 960 điểm mẫu với khung "gốc" (chụp sau lần vẽ gần nhất),
     * lệch > 5% = đang cuộn → đánh dấu cần dịch lại; nếu bản dịch KHÔNG trượt theo được (dò không chắc/đổi nội dung kiểu khác) thì xoá để khỏi lệch.
     * So với gốc (không phải khung liền trước) nên cuộn chậm cũng dồn đủ để bắt được.
     */
    private fun trackMotion(now: Long, buf: java.nio.ByteBuffer, rowStride: Int, pixelStride: Int) {
        if (now < ignoreUntil) return
        followScroll(now, buf, rowStride, pixelStride)
        val sig = signature(buf, rowStride, pixelStride)
        val base = baseSig
        if (base == null) { baseSig = sig; return }
        var n = 0
        for (i in sig.indices) if (Math.abs(sig[i] - base[i]) > 24) n++
        if (n > sig.size * 0.05f) {
            lastMoveAt = now; dirty = true
            // Đang trượt theo được (trong 0,3 s gần đây) thì giữ bản dịch; không thì bản dịch cũ đã lệch → xoá ngay.
            if (overlay?.isEmpty() == false && now - lastFollowAt > 300) { overlay?.setItems(emptyList()); selfChange() }
            setStatus("Đang cuộn…")
        }
    }

    private fun translateNow(auto: Boolean = false) {
        if (busy) return
        val mode = LANGS[langIdx].first
        if (mode == "ru") { toast("Tiếng Nga: ML Kit chưa có OCR chữ Cyrillic nên chưa quét được. Hãy chọn Tự động/Anh/Nhật/Trung/Hàn/Tây Ban Nha."); return }
        busy = true
        val startedAt = System.currentTimeMillis()
        if (auto) lastAutoAt = startedAt
        selfChange()
        overlay?.setItems(emptyList())           // overlay cũ cũng bị chụp → xoá trước
        bar?.visibility = View.INVISIBLE
        latest = null
        if (auto) setStatus("Đang dịch…")
        ui.postDelayed({
            val bmp = latest
            bar?.visibility = View.VISIBLE
            selfChange()
            if (bmp == null) {
                busy = false
                if (auto) { dirty = true; setStatus("Thử lại…") } else toast("Chưa chụp được màn hình, thử bấm lại")
                return@postDelayed
            }
            if (!auto) toast("Đang dịch…")
            worker.execute {
                try {
                    val items = process(bmp, mode)
                    ui.post {
                        if (scrollOn && lastMoveAt > startedAt) { dirty = true; setStatus("Đang cuộn…") }   // vừa cuộn tiếp khi đang dịch → bỏ kết quả cũ, dịch lại
                        else {
                            overlay?.setItems(items); selfChange()
                            if (auto) setStatus(if (items.isEmpty()) "Không thấy chữ" else "Đã dịch ${items.size} khối")
                            else if (items.isEmpty()) toast("Không thấy chữ cần dịch")
                        }
                    }
                } catch (e: Exception) {
                    if (auto) ui.post { dirty = true; setStatus("Lỗi dịch") }
                    toast("Lỗi dịch: " + (e.message ?: e.javaClass.simpleName) + " (lần đầu cần mạng để tải gói dịch ~30MB/ngôn ngữ)")
                } finally { busy = false }
            }
        }, if (auto) 350L else 450L)
    }

    private fun recognizer(kind: String): TextRecognizer = recognizers.getOrPut(kind) {
        when (kind) {
            "zh" -> TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build())
            "ja" -> TextRecognition.getClient(JapaneseTextRecognizerOptions.Builder().build())
            "ko" -> TextRecognition.getClient(KoreanTextRecognizerOptions.Builder().build())
            else -> TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS)
        }
    }

    private fun hasKana(s: String) = s.any { it in '\u3040'..'\u30FF' }
    private fun hasHangul(s: String) = s.any { it in '\uAC00'..'\uD7AF' || it in '\u1100'..'\u11FF' }
    private fun hasHan(s: String) = s.any { it in '\u4E00'..'\u9FFF' }

    private class Raw(val rect: Rect, val text: String, val lines: Int, val src: String)

    private fun process(bmp: Bitmap, mode: String): List<ScreenTranslateOverlay.Item> {
        if (comicOn) return processComic(bmp, mode)
        val kinds = when (mode) { "auto" -> listOf("zh", "ja", "ko", "latin"); "en", "es" -> listOf("latin"); else -> listOf(mode) }
        val img = InputImage.fromBitmap(bmp, 0)
        val raws = ArrayList<Raw>()
        for (k in kinds) {
            val res = Tasks.await(recognizer(k).process(img))
            for (b in res.textBlocks) {
                val r = b.boundingBox ?: continue
                val t = b.text.trim()
                if (t.none { it.isLetter() }) continue                 // giá/số giữ nguyên
                val src: String? = when (k) {
                    "zh" -> if (hasKana(t) || hasHangul(t) || !hasHan(t)) null else "zh"
                    "ja" -> if (mode == "auto" && !hasKana(t)) null else "ja"
                    "ko" -> if (mode == "auto" && !hasHangul(t)) null else "ko"
                    else -> if (mode == "en" || mode == "es") mode else identifyLatin(t)
                }
                if (src == null) continue
                // Bỏ khối trùng vị trí với khối đã nhận (các bộ nhận diện đều đọc được một phần chữ của nhau).
                if (raws.any { overlapRatio(it.rect, r) > 0.5f }) continue
                raws.add(Raw(r, t, b.lines.size, src))
            }
        }
        val out = ArrayList<ScreenTranslateOverlay.Item>()
        for (raw in raws) {
            val tr = translator(raw.src)
            val src = if (raw.src == "zh" || raw.src == "ja") raw.text.replace("\n", "") else raw.text.replace("\n", " ")
            val vi = Tasks.await(tr.translate(src))
            if (vi.isBlank()) continue
            // Nền ĐẬM + đặc, chữ trắng (TranslateColors) — không còn chọn chữ đen/trắng theo độ sáng ảnh nên luôn tương phản cao.
            val bg = TranslateColors.darkBg(sampleBg(bmp, raw.rect))
            out.add(ScreenTranslateOverlay.Item(raw.rect, vi, bg, TranslateColors.FG, raw.lines))
        }
        return out
    }

    /**
     * Chế độ TRUYỆN: OCR theo DÒNG → gom thành bong bóng ([ComicBubbles]) → dịch cả câu (có cache) → vẽ kiểu bong bóng.
     * Chữ Latin ở chế độ Tự động: nhận diện ngôn ngữ trên CẢ bong bóng (dài hơn → chính xác hơn từng dòng); không nhận ra ("und") coi là Anh
     * vì truyện tranh hay có câu ngắn như "HAHA!", "NO!"; Việt/Pháp/… bỏ qua.
     */
    private fun processComic(bmp: Bitmap, mode: String): List<ScreenTranslateOverlay.Item> {
        val kinds = when (mode) { "auto" -> listOf("zh", "ja", "ko", "latin"); "en", "es" -> listOf("latin"); else -> listOf(mode) }
        val img = InputImage.fromBitmap(bmp, 0)
        val lines = ArrayList<ComicBubbles.Line>()
        for (k in kinds) {
            val res = Tasks.await(recognizer(k).process(img))
            for (b in res.textBlocks) for (ln in b.lines) {
                val r = ln.boundingBox ?: continue
                val t = ln.text.trim()
                if (t.none { it.isLetter() }) continue
                val src: String = when (k) {
                    "zh" -> if (hasKana(t) || hasHangul(t) || !hasHan(t)) continue else "zh"
                    "ja" -> if (mode == "auto" && !hasKana(t)) continue else "ja"
                    "ko" -> if (mode == "auto" && !hasHangul(t)) continue else "ko"
                    else -> if (mode == "en" || mode == "es") mode else "latin?"
                }
                if (lines.any { overlapRatio(Rect(it.l, it.t, it.r, it.b), r) > 0.5f }) continue   // bộ nhận diện khác đã đọc dòng này
                lines.add(ComicBubbles.Line(r.left, r.top, r.right, r.bottom, t, src))
            }
        }
        val out = ArrayList<ScreenTranslateOverlay.Item>()
        for (g in ComicBubbles.group(lines)) {
            val text = g.text
            if (text.isBlank()) continue
            val src = if (g.src == "latin?") identifyLatinComic(text) ?: continue else g.src
            val key = "$src|$text"
            val vi = cache[key] ?: Tasks.await(translator(src).translate(text)).also { if (cache.size > 500) cache.clear(); cache[key] = it }
            if (vi.isBlank()) continue
            val rect = Rect(g.l, g.t, g.r, g.b)
            val bg = sampleRing(bmp, rect)
            // Bong bóng giữ NỀN GỐC (trắng) cho tự nhiên; chữ đen/trắng chọn theo tỉ lệ tương phản WCAG (TranslateColors) — luôn đọc được kể cả bong bóng tối/màu.
            val fg = if (TranslateColors.contrast(bg, Color.BLACK) >= TranslateColors.contrast(bg, Color.WHITE)) Color.BLACK else Color.WHITE
            // Số dòng tiếng Việt ước tính (để chọn cỡ chữ đầu): chữ ngang = số dòng gốc; chữ dọc = chiều cao ÷ bề rộng 1 cột.
            val nLines = if (g.vertical) Math.round(rect.height().toFloat() / (rect.width().toFloat() / g.lines.size).coerceAtLeast(1f)).coerceAtLeast(1) else g.lines.size
            out.add(ScreenTranslateOverlay.Item(rect, vi, bg, fg, nLines, true))
        }
        return out
    }

    private fun identifyLatinComic(t: String): String? {
        val code = try { Tasks.await(LanguageIdentification.getClient().identifyLanguage(t)) } catch (e: Exception) { "und" }
        return when (code) { "en", "es" -> code; "und" -> "en"; else -> null }
    }

    /** Màu nền bong bóng = trung vị từng kênh của 16 điểm trên vòng viền ngay NGOÀI khối chữ (vùng trắng của bong bóng, không dính nét chữ). */
    private fun sampleRing(bmp: Bitmap, r: Rect): Int {
        val m = 4
        val l = r.left - m; val rr = r.right + m; val t = r.top - m; val b = r.bottom + m
        val xs = intArrayOf(l, (l + rr) / 2, rr, l, rr, l, (l + rr) / 2, rr, (l + 3 * rr) / 4, (3 * l + rr) / 4, (l + 3 * rr) / 4, (3 * l + rr) / 4, l, rr, l, rr)
        val ys = intArrayOf(t, t, t, (t + b) / 2, (t + b) / 2, b, b, b, t, t, b, b, (t + 3 * b) / 4, (t + 3 * b) / 4, (3 * t + b) / 4, (3 * t + b) / 4)
        val rs = IntArray(16); val gs = IntArray(16); val bs = IntArray(16)
        for (i in 0 until 16) {
            val c = bmp.getPixel(xs[i].coerceIn(0, bmp.width - 1), ys[i].coerceIn(0, bmp.height - 1))
            rs[i] = Color.red(c); gs[i] = Color.green(c); bs[i] = Color.blue(c)
        }
        rs.sort(); gs.sort(); bs.sort()
        return Color.rgb(rs[8], gs[8], bs[8])
    }

    /** Chữ Latin: chỉ dịch khi là tiếng Anh hoặc Tây Ban Nha (tiếng Việt đã đọc được nên bỏ qua). */
    private fun identifyLatin(t: String): String? {
        val code = try { Tasks.await(LanguageIdentification.getClient().identifyLanguage(t)) } catch (e: Exception) { "und" }
        return if (code == "en" || code == "es") code else null
    }

    private fun overlapRatio(a: Rect, b: Rect): Float {
        val i = Rect()
        if (!i.setIntersect(a, b)) return 0f
        val area = i.width().toLong() * i.height()
        val m = minOf(a.width().toLong() * a.height(), b.width().toLong() * b.height()).coerceAtLeast(1)
        return area.toFloat() / m
    }

    private fun sampleBg(bmp: Bitmap, r: Rect): Int {
        fun px(x: Int, y: Int) = bmp.getPixel(x.coerceIn(0, bmp.width - 1), y.coerceIn(0, bmp.height - 1))
        val pts = listOf(px(r.left + 1, r.top + 1), px(r.right - 1, r.top + 1), px(r.left + 1, r.bottom - 1), px(r.right - 1, r.bottom - 1))
        return Color.rgb(pts.sumOf { Color.red(it) } / 4, pts.sumOf { Color.green(it) } / 4, pts.sumOf { Color.blue(it) } / 4)
    }

    private fun translator(src: String): Translator = translators.getOrPut(src) {
        val t = Translation.getClient(TranslatorOptions.Builder().setSourceLanguage(src).setTargetLanguage(TranslateLanguage.VIETNAMESE).build())
        Tasks.await(t.downloadModelIfNeeded(DownloadConditions.Builder().build()))
        t
    }

    override fun onDestroy() {
        running = false
        scrollOn = false
        ui.removeCallbacks(ticker)
        runCatching { bar?.let { wm.removeView(it) } }
        runCatching { overlay?.let { wm.removeView(it) } }
        runCatching { vdisplay?.release() }
        runCatching { reader?.close() }
        runCatching { projection?.stop() }
        translators.values.forEach { runCatching { it.close() } }
        recognizers.values.forEach { runCatching { it.close() } }
        worker.shutdown()
        super.onDestroy()
    }
}
