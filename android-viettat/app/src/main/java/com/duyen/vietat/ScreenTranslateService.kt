package com.duyen.vietat

import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.Color
import android.graphics.PixelFormat
import android.graphics.Rect
import android.graphics.drawable.GradientDrawable
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.Image
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.DisplayMetrics
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.widget.LinearLayout
import android.widget.TextView
import android.widget.Toast
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.nl.translate.TranslateLanguage
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.text.Text
import com.google.mlkit.vision.text.TextRecognition
import com.google.mlkit.vision.text.TextRecognizer
import com.google.mlkit.vision.text.chinese.ChineseTextRecognizerOptions
import kotlin.math.abs

/**
 * DỊCH TOÀN MÀN HÌNH (Trung → Việt) đè lên màn hình gốc, giống Google Lens. Đang tối ưu cho Taobao.
 *
 * Cách chạy: nút nổi [⠿ Dịch Xoá Tắt] → bấm "Dịch": ẩn nút + bản dịch cũ → lấy khung hình mới nhất của màn hình (MediaProjection)
 * → ML Kit nhận chữ Hán theo KHỐI chữ → ML Kit dịch zh→vi ngay trên máy → [ScreenTranslateOverlay] vẽ chữ Việt đè đúng chỗ chữ gốc.
 * Khối không có chữ Hán (giá tiền, số, tiếng Anh) giữ nguyên, không vẽ đè.
 *
 * Lưu ý kỹ thuật (đừng "đơn giản hoá"):
 *  - Android 14 chỉ cho tạo VirtualDisplay MỘT lần trên mỗi phiên chụp → tạo 1 lần lúc bật, giữ sống, luôn giữ khung hình mới nhất.
 *  - Cửa sổ overlay cũng bị chụp vào ảnh → phải ẩn nút + bản dịch cũ rồi chờ một khung mới trước khi lấy ảnh.
 *  - Bắt buộc registerCallback cho MediaProjection trước khi createVirtualDisplay (Android 14).
 */
class ScreenTranslateService : Service() {

    companion object {
        const val EXTRA_CODE = "code"
        const val EXTRA_DATA = "data"
        private const val CHANNEL = "viettat_screen_translate"
        private const val NOTI_ID = 4107

        @Volatile var running = false

        /** Gọi từ MainActivity sau khi người dùng đã đồng ý quyền chụp màn hình. */
        fun start(ctx: Context, resultCode: Int, data: Intent) {
            val i = Intent(ctx, ScreenTranslateService::class.java).putExtra(EXTRA_CODE, resultCode).putExtra(EXTRA_DATA, data)
            ContextCompat.startForegroundService(ctx, i)
        }

        fun stop(ctx: Context) { ctx.stopService(Intent(ctx, ScreenTranslateService::class.java)) }
    }

    private val handler = Handler(Looper.getMainLooper())
    private val wm get() = getSystemService(WINDOW_SERVICE) as WindowManager

    private var projection: MediaProjection? = null
    private var vd: VirtualDisplay? = null
    private var reader: ImageReader? = null
    private var latest: Image? = null
    private var capW = 0
    private var capH = 0

    private var overlay: ScreenTranslateOverlay? = null
    private var pill: LinearLayout? = null
    private var pillLp: WindowManager.LayoutParams? = null

    private var recognizer: TextRecognizer? = null
    private var translator: Translator? = null
    private var ready = false
    private var busy = false
    private val cache = HashMap<String, String>()

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (projection != null) return START_NOT_STICKY   // đã chạy rồi
        startForegroundNow()
        val code = intent?.getIntExtra(EXTRA_CODE, Activity.RESULT_CANCELED) ?: Activity.RESULT_CANCELED
        @Suppress("DEPRECATION")
        val data = intent?.getParcelableExtra<Intent>(EXTRA_DATA)
        if (code != Activity.RESULT_OK || data == null) {
            toast("Chưa được cấp quyền chụp màn hình")
            stopSelf(); return START_NOT_STICKY
        }
        try {
            val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
            val mp = mpm.getMediaProjection(code, data)
            projection = mp
            mp.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() { handler.post { stopSelf() } }
            }, handler)
            val s = realSize()
            setupCapture(s[0], s[1], s[2])
            recognizer = TextRecognition.getClient(ChineseTextRecognizerOptions.Builder().build())
            translator = Translation.getClient(
                TranslatorOptions.Builder().setSourceLanguage(TranslateLanguage.CHINESE).setTargetLanguage(TranslateLanguage.VIETNAMESE).build()
            )
            ensureModel()
            addOverlay()
            addPill(s[0], s[1])
            running = true
        } catch (e: Exception) {
            toast("Không bật được dịch màn hình: " + (e.message ?: e.javaClass.simpleName))
            stopSelf()
        }
        return START_NOT_STICKY
    }

    override fun onDestroy() {
        running = false
        handler.removeCallbacksAndMessages(null)
        try { pill?.let { wm.removeView(it) } } catch (_: Exception) {}
        try { overlay?.let { wm.removeView(it) } } catch (_: Exception) {}
        pill = null; overlay = null
        try { latest?.close() } catch (_: Exception) {}
        latest = null
        try { vd?.release() } catch (_: Exception) {}
        try { reader?.close() } catch (_: Exception) {}
        try { projection?.stop() } catch (_: Exception) {}
        vd = null; reader = null; projection = null
        try { recognizer?.close() } catch (_: Exception) {}
        try { translator?.close() } catch (_: Exception) {}
        super.onDestroy()
    }

    // ───────────── thông báo dịch vụ nền (bắt buộc khi chụp màn hình) ─────────────
    private fun startForegroundNow() {
        val nm = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Dịch màn hình", NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(this, 0, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        val n = Notification.Builder(this, CHANNEL)
            .setSmallIcon(android.R.drawable.ic_menu_search)
            .setContentTitle("Đang bật dịch màn hình")
            .setContentText("Bấm nút nổi \"Dịch\" để dịch Trung → Việt. Chạm thông báo để mở app.")
            .setContentIntent(open)
            .setOngoing(true)
            .build()
        ServiceCompat.startForeground(this, NOTI_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION)
    }

    // ───────────── chụp màn hình ─────────────
    /** [rộng, cao, dpi] thật của màn hình hiện tại (gồm cả thanh trạng thái/điều hướng). */
    private fun realSize(): IntArray {
        return if (Build.VERSION.SDK_INT >= 30) {
            val b = wm.maximumWindowMetrics.bounds
            intArrayOf(b.width(), b.height(), resources.configuration.densityDpi)
        } else {
            val dm = DisplayMetrics()
            @Suppress("DEPRECATION")
            wm.defaultDisplay.getRealMetrics(dm)
            intArrayOf(dm.widthPixels, dm.heightPixels, dm.densityDpi)
        }
    }

    /** Tạo (hoặc đổi cỡ) ImageReader; VirtualDisplay chỉ tạo đúng 1 lần, các lần sau chỉ resize + đổi surface. */
    private fun setupCapture(w: Int, h: Int, dpi: Int) {
        try { latest?.close() } catch (_: Exception) {}
        latest = null
        val old = reader
        val r = ImageReader.newInstance(w, h, PixelFormat.RGBA_8888, 3)
        r.setOnImageAvailableListener({ rd ->
            val img = try { rd.acquireLatestImage() } catch (_: Exception) { null }
            if (img != null) {
                try { latest?.close() } catch (_: Exception) {}
                latest = img
            }
        }, handler)
        val d = vd
        if (d == null) {
            vd = projection!!.createVirtualDisplay("viettat-translate", w, h, dpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, r.surface, null, handler)
        } else {
            d.resize(w, h, dpi)
            d.surface = r.surface
        }
        reader = r
        capW = w; capH = h
        try { old?.close() } catch (_: Exception) {}
    }

    private fun toBitmap(img: Image): Bitmap {
        val plane = img.planes[0]
        val buf = plane.buffer
        buf.rewind()
        val pixelStride = plane.pixelStride
        val rowPadding = plane.rowStride - pixelStride * img.width
        val bw = img.width + rowPadding / pixelStride
        val tmp = Bitmap.createBitmap(bw, img.height, Bitmap.Config.ARGB_8888)
        tmp.copyPixelsFromBuffer(buf)
        if (bw == img.width) return tmp
        val out = Bitmap.createBitmap(tmp, 0, 0, img.width, img.height)
        tmp.recycle()
        return out
    }

    // ───────────── gói dịch ─────────────
    private fun ensureModel() {
        translator?.downloadModelIfNeeded(DownloadConditions.Builder().build())
            ?.addOnSuccessListener { if (!ready) { ready = true; toast("Đã sẵn sàng dịch Trung → Việt") } }
            ?.addOnFailureListener { toast("Chưa tải được gói dịch (lần đầu cần mạng): " + (it.message ?: "")) }
    }

    // ───────────── quét → nhận chữ → dịch → vẽ ─────────────
    private fun scan() {
        if (busy) return
        if (!ready) { ensureModel(); toast("Đang tải gói dịch Trung → Việt (lần đầu cần mạng), đợi chút rồi bấm lại"); return }
        busy = true
        overlay?.setItems(emptyList())
        pill?.visibility = View.INVISIBLE
        handler.postDelayed({ grab() }, 400)   // chờ hệ thống vẽ lại màn hình không còn nút/bản dịch → có khung hình sạch
    }

    private fun grab() {
        val s = realSize()
        if (s[0] != capW || s[1] != capH) {
            setupCapture(s[0], s[1], s[2])
            giveUp("Vừa xoay màn hình, bấm Dịch lại")
            return
        }
        val img = latest
        val bmp = try { if (img != null) toBitmap(img) else null } catch (_: Exception) { null }
        pill?.visibility = View.VISIBLE
        if (bmp == null) { giveUp("Chưa lấy được khung hình, bấm Dịch lại"); return }
        recognizer!!.process(InputImage.fromBitmap(bmp, 0))
            .addOnSuccessListener { t -> translateAll(bmp, t) }
            .addOnFailureListener { e -> bmp.recycle(); giveUp("Không đọc được chữ: " + (e.message ?: "")) }
    }

    private fun giveUp(msg: String) {
        pill?.visibility = View.VISIBLE
        busy = false
        toast(msg)
    }

    private fun hasHan(s: String) = s.any { it.code in 0x4E00..0x9FFF }

    private fun translateAll(bmp: Bitmap, t: Text) {
        val blocks = t.textBlocks.filter { it.boundingBox != null && hasHan(it.text) }
        if (blocks.isEmpty()) { bmp.recycle(); giveUp("Không thấy chữ Trung trên màn hình"); return }
        val total = blocks.size
        val results = arrayOfNulls<String>(total)
        var done = 0
        val tr = translator!!
        for (i in 0 until total) {
            // Ghép các dòng của khối thành 1 câu (chữ Hán không có dấu cách; chỉ chèn cách giữa chữ/số Latin liền nhau).
            val src = blocks[i].text.replace(Regex("(?<=[A-Za-z0-9])\\n(?=[A-Za-z0-9])"), " ").replace("\n", "")
            val hit = cache[src]
            if (hit != null) {
                results[i] = hit; done++
                if (done == total) finish(bmp, blocks, results)
                continue
            }
            tr.translate(src).addOnCompleteListener { task ->
                if (task.isSuccessful) { results[i] = task.result; cache[src] = task.result }
                done++
                if (done == total) finish(bmp, blocks, results)
            }
        }
    }

    private fun finish(bmp: Bitmap, blocks: List<Text.TextBlock>, results: Array<String?>) {
        val items = ArrayList<ScreenTranslateOverlay.Item>()
        for (i in blocks.indices) {
            val txt = results[i]?.trim()
            if (txt.isNullOrEmpty()) continue
            val r = Rect(blocks[i].boundingBox!!)
            r.intersect(0, 0, bmp.width, bmp.height)
            if (r.width() < 4 || r.height() < 4) continue
            val bg = sampleBg(bmp, r)
            val lum = 0.299 * Color.red(bg) + 0.587 * Color.green(bg) + 0.114 * Color.blue(bg)
            items.add(ScreenTranslateOverlay.Item(r, txt, bg, if (lum > 140) 0xFF1A1A1A.toInt() else Color.WHITE, blocks[i].lines.size))
        }
        bmp.recycle()
        overlay?.setItems(items)
        busy = false
        if (items.isEmpty()) toast("Không dịch được khối chữ nào")
    }

    /** Màu nền quanh khối chữ: lấy 8 điểm sát viền ngoài, chọn điểm "giữa" (ít lệch nhất so với các điểm còn lại) để khỏi dính màu chữ. */
    private fun sampleBg(bmp: Bitmap, r: Rect): Int {
        val maxX = bmp.width - 1
        val maxY = bmp.height - 1
        val xs = intArrayOf((r.left - 3).coerceIn(0, maxX), ((r.left + r.right) / 2).coerceIn(0, maxX), (r.right + 3).coerceIn(0, maxX))
        val ys = intArrayOf((r.top - 3).coerceIn(0, maxY), ((r.top + r.bottom) / 2).coerceIn(0, maxY), (r.bottom + 3).coerceIn(0, maxY))
        val c = ArrayList<Int>()
        for (xi in 0..2) for (yi in 0..2) { if (xi == 1 && yi == 1) continue; c.add(bmp.getPixel(xs[xi], ys[yi])) }
        var best = c[0]
        var bestD = Int.MAX_VALUE
        for (a in c) {
            var d = 0
            for (b in c) d += abs(Color.red(a) - Color.red(b)) + abs(Color.green(a) - Color.green(b)) + abs(Color.blue(a) - Color.blue(b))
            if (d < bestD) { bestD = d; best = a }
        }
        return Color.rgb(Color.red(best), Color.green(best), Color.blue(best))
    }

    // ───────────── cửa sổ nổi: lớp phủ bản dịch + thanh nút ─────────────
    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    private fun addOverlay() {
        val v = ScreenTranslateOverlay(this)
        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.MATCH_PARENT, WindowManager.LayoutParams.MATCH_PARENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or
                WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        )
        lp.gravity = Gravity.TOP or Gravity.START
        if (Build.VERSION.SDK_INT >= 28) lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES
        wm.addView(v, lp)
        overlay = v
    }

    private fun btn(label: String, onClick: () -> Unit): TextView {
        val b = TextView(this)
        b.text = label
        b.setTextColor(Color.WHITE)
        b.textSize = 14f
        b.setPadding(dp(12), dp(10), dp(12), dp(10))
        b.setOnClickListener { onClick() }
        return b
    }

    private fun addPill(screenW: Int, screenH: Int) {
        val row = LinearLayout(this)
        row.orientation = LinearLayout.HORIZONTAL
        val bg = GradientDrawable()
        bg.setColor(0xE6202030.toInt())
        bg.cornerRadius = dp(24).toFloat()
        row.background = bg

        val lp = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT, WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS,
            PixelFormat.TRANSLUCENT
        )
        lp.gravity = Gravity.TOP or Gravity.START
        lp.x = dp(8)
        lp.y = (screenH * 0.35f).toInt()

        // Tay nắm kéo thả để dời nút sang chỗ không che nội dung.
        val handle = TextView(this)
        handle.text = "⠿"
        handle.setTextColor(0xFFB8B8C8.toInt())
        handle.textSize = 16f
        handle.setPadding(dp(12), dp(8), dp(6), dp(8))
        handle.setOnTouchListener(object : View.OnTouchListener {
            var sx = 0; var sy = 0; var tx = 0f; var ty = 0f
            override fun onTouch(v: View, e: MotionEvent): Boolean {
                when (e.actionMasked) {
                    MotionEvent.ACTION_DOWN -> { sx = lp.x; sy = lp.y; tx = e.rawX; ty = e.rawY }
                    MotionEvent.ACTION_MOVE -> {
                        lp.x = (sx + (e.rawX - tx)).toInt().coerceIn(0, (screenW - dp(60)).coerceAtLeast(0))
                        lp.y = (sy + (e.rawY - ty)).toInt().coerceIn(0, (screenH - dp(60)).coerceAtLeast(0))
                        try { wm.updateViewLayout(row, lp) } catch (_: Exception) {}
                    }
                }
                return true
            }
        })
        row.addView(handle)
        row.addView(btn("Dịch") { scan() })
        row.addView(btn("Xoá") { overlay?.setItems(emptyList()) })
        row.addView(btn("Tắt") { stopSelf() })
        wm.addView(row, lp)
        pill = row
        pillLp = lp
    }

    private fun toast(msg: String) { Toast.makeText(this, msg, Toast.LENGTH_SHORT).show() }
}
