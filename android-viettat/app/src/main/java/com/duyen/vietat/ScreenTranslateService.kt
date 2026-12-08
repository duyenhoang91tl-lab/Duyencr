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
 * Luồng: nút nổi [Dịch] → ẩn nút + bản dịch cũ → lấy khung hình mới nhất (MediaProjection) → OCR theo từng loại chữ
 * → (Latin) nhận diện Anh/Tây Ban Nha → ML Kit Translate → ScreenTranslateOverlay vẽ đè.
 * ⚠ Tiếng Nga: ML Kit chưa có OCR chữ Cyrillic → chọn "Nga" sẽ báo chưa hỗ trợ quét (dịch Nga cần OCR khác).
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
        startFg()
        val code = intent.getIntExtra(EXTRA_CODE, 0)
        @Suppress("DEPRECATION") val data = intent.getParcelableExtra<Intent>(EXTRA_DATA)
        if (data == null) { stopSelf(); return START_NOT_STICKY }
        val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        projection = mpm.getMediaProjection(code, data)
        // Android 14 bắt buộc đăng ký callback trước khi tạo VirtualDisplay.
        projection?.registerCallback(object : MediaProjection.Callback() {
            override fun onStop() { ui.post { stopSelf() } }
        }, ui)
        startCapture()
        showBar()
        running = true
        return START_NOT_STICKY
    }

    private fun startFg() {
        val ch = "viettat_translate"
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel(ch, "Dịch màn hình", NotificationManager.IMPORTANCE_LOW))
        val n = (if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, ch) else Notification.Builder(this))
            .setContentTitle("Dịch màn hình đang bật").setContentText("Bấm nút nổi 🌐 Dịch để dịch màn hình hiện tại")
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
                if (now - lastFrameAt < 150) return@setOnImageAvailableListener   // giảm tải khi màn hình đang chuyển động
                val p = img.planes[0]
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

        val d = resources.displayMetrics.density
        fun chip(t: String, click: (() -> Unit)?): TextView = TextView(this).apply {
            text = t; setTextColor(Color.WHITE); textSize = 14f
            setPadding((10 * d).toInt(), (8 * d).toInt(), (10 * d).toInt(), (8 * d).toInt())
            if (click != null) setOnClickListener { click() }
        }
        val row = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            setBackgroundColor(Color.argb(220, 30, 30, 30))
        }
        val handle = chip("⠿", null)
        row.addView(handle)
        row.addView(chip("🌐 Dịch") { translateNow() })
        langBtn = chip(langLabel()) { langIdx = (langIdx + 1) % LANGS.size; langBtn?.text = langLabel() }
        row.addView(langBtn)
        row.addView(chip("Xoá") { overlay?.setItems(emptyList()) })
        row.addView(chip("✕ Tắt") { stopSelf() })
        val lp = WindowManager.LayoutParams(WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT, overlayType(),
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS, PixelFormat.TRANSLUCENT)
        lp.gravity = Gravity.TOP or Gravity.START; lp.x = (8 * d).toInt(); lp.y = (120 * d).toInt()
        // Kéo thả nút bằng tay cầm ⠿.
        var sx = 0f; var sy = 0f; var ox = 0; var oy = 0
        handle.setOnTouchListener { _, e ->
            when (e.action) {
                MotionEvent.ACTION_DOWN -> { sx = e.rawX; sy = e.rawY; ox = lp.x; oy = lp.y }
                MotionEvent.ACTION_MOVE -> { lp.x = ox + (e.rawX - sx).toInt(); lp.y = oy + (e.rawY - sy).toInt(); wm.updateViewLayout(row, lp) }
            }
            true
        }
        wm.addView(row, lp); bar = row; barLp = lp
    }

    private fun langLabel() = "Ngôn ngữ: " + LANGS[langIdx].second

    private fun toast(t: String) = ui.post { Toast.makeText(this, t, Toast.LENGTH_LONG).show() }

    private fun translateNow() {
        if (busy) return
        val mode = LANGS[langIdx].first
        if (mode == "ru") { toast("Tiếng Nga: ML Kit chưa có OCR chữ Cyrillic nên chưa quét được. Hãy chọn Tự động/Anh/Nhật/Trung/Hàn/Tây Ban Nha."); return }
        busy = true
        overlay?.setItems(emptyList())           // overlay cũ cũng bị chụp → xoá trước
        bar?.visibility = View.INVISIBLE
        latest = null
        ui.postDelayed({
            val bmp = latest
            bar?.visibility = View.VISIBLE
            if (bmp == null) { busy = false; toast("Chưa chụp được màn hình, thử bấm lại"); return@postDelayed }
            toast("Đang dịch…")
            worker.execute {
                try {
                    val items = process(bmp, mode)
                    ui.post { overlay?.setItems(items); if (items.isEmpty()) toast("Không thấy chữ cần dịch") }
                } catch (e: Exception) {
                    toast("Lỗi dịch: " + (e.message ?: e.javaClass.simpleName) + " (lần đầu cần mạng để tải gói dịch ~30MB/ngôn ngữ)")
                } finally { busy = false }
            }
        }, 450)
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
