package com.duyen.dichmanhinh

import android.app.Activity
import android.app.AlertDialog
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.Gravity
import android.view.ViewGroup
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView

/**
 * Màn hình chính của app RIÊNG "Dịch màn hình" (CH Play).
 * Chỉ có: giải thích rõ app làm gì + 2 nút (cấp quyền nổi trên ứng dụng khác · Bật/Tắt dịch màn hình).
 * CH Play yêu cầu LỜI GIẢI THÍCH NỔI BẬT (prominent disclosure) trước khi xin quyền chụp màn hình → hiện hộp thoại [showDisclosure]
 * ở lần bật đầu tiên, người dùng bấm "Đồng ý" mới gọi hộp xin quyền của hệ thống.
 */
class MainActivity : Activity() {
    private companion object {
        const val REQ_PROJECTION = 4101
        const val REQ_NOTIF = 4102
        const val PREFS = "dichmanhinh"
        const val KEY_AGREED = "agreed"
    }

    private val ui = Handler(Looper.getMainLooper())
    private lateinit var overlayBtn: Button
    private lateinit var toggleBtn: Button
    private lateinit var statusTv: TextView

    private fun dp(v: Int) = (v * resources.displayMetrics.density).toInt()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(28), dp(20), dp(24))
        }
        fun text(t: String, size: Float, bold: Boolean = false, color: Int = Color.rgb(40, 40, 40)) = TextView(this).apply {
            text = t; textSize = size; setTextColor(color)
            if (bold) setTypeface(typeface, android.graphics.Typeface.BOLD)
            setPadding(0, 0, 0, dp(10))
        }
        col.addView(text("🌐 Dịch màn hình", 26f, true))
        col.addView(text(
            "Dịch chữ đang hiện trên màn hình điện thoại sang tiếng Việt, hiển thị đè đúng vị trí chữ gốc (tiếng Trung, Anh, Nhật, Hàn, Tây Ban Nha; có chế độ truyện tranh và tự dịch khi cuộn).", 15f))
        col.addView(text("Cách dùng", 17f, true))
        col.addView(text(
            "1. Cấp quyền \"Hiển thị trên ứng dụng khác\".\n2. Bấm \"Bật dịch màn hình\" và cho phép ghi màn hình.\n3. Mở ứng dụng cần dịch, bấm icon 🌐 nổi → \"Dịch màn hình\".", 15f))
        col.addView(text("Quyền riêng tư", 17f, true))
        col.addView(text(
            "• Ảnh màn hình chỉ được xử lý ngay trên máy của bạn để nhận chữ và dịch; app KHÔNG lưu và KHÔNG gửi ảnh hay nội dung màn hình đi đâu.\n• Mạng chỉ dùng để tải gói ngôn ngữ dịch (khoảng 30 MB mỗi ngôn ngữ, tải một lần).\n• App chỉ ghi màn hình khi bạn bấm \"Dịch\"; tắt bất cứ lúc nào bằng nút bên dưới hoặc nút ✕ ở menu nổi.", 14f))

        overlayBtn = Button(this).apply { setOnClickListener { askOverlay() } }
        toggleBtn = Button(this).apply { setOnClickListener { toggle() } }
        statusTv = text("", 14f, false, Color.rgb(90, 90, 90)).apply { gravity = Gravity.CENTER; setPadding(0, dp(10), 0, 0) }
        col.addView(overlayBtn, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        col.addView(toggleBtn, LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT))
        col.addView(statusTv)
        setContentView(ScrollView(this).apply { addView(col) })
    }

    override fun onResume() {
        super.onResume()
        refresh()
    }

    private fun refresh() {
        val canOverlay = Settings.canDrawOverlays(this)
        overlayBtn.text = if (canOverlay) "✅ Đã cấp quyền hiển thị nổi" else "1. Cấp quyền hiển thị trên ứng dụng khác"
        overlayBtn.isEnabled = !canOverlay
        val on = ScreenTranslateService.running
        toggleBtn.text = if (on) "✕ Tắt dịch màn hình" else "2. Bật dịch màn hình"
        statusTv.text = if (on) "Đang bật — bấm icon 🌐 nổi trên màn hình để dịch." else "Đang tắt."
    }

    private fun askOverlay() {
        startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:$packageName")))
    }

    private fun toggle() {
        if (ScreenTranslateService.running) {
            ScreenTranslateService.stop(this)
            ui.postDelayed({ refresh() }, 300)
            return
        }
        if (!Settings.canDrawOverlays(this)) { askOverlay(); return }
        if (!getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_AGREED, false)) { showDisclosure(); return }
        askNotifThenCapture()
    }

    private fun showDisclosure() {
        AlertDialog.Builder(this)
            .setTitle("Cho phép ghi màn hình?")
            .setMessage(
                "Để dịch, app cần ghi lại nội dung màn hình điện thoại của bạn (kể cả khi bạn đang dùng ứng dụng khác) để nhận chữ và dịch sang tiếng Việt.\n\n" +
                "• Ảnh chỉ xử lý trên máy, không lưu, không gửi đi.\n" +
                "• Chỉ chụp khi bạn bấm \"Dịch\".\n" +
                "• Bạn có thể tắt bất cứ lúc nào.")
            .setNegativeButton("Không đồng ý", null)
            .setPositiveButton("Đồng ý") { _, _ ->
                getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean(KEY_AGREED, true).apply()
                askNotifThenCapture()
            }.show()
    }

    /** Android 13+: thông báo "đang dịch" của dịch vụ nền cần quyền thông báo (không cấp vẫn chạy, chỉ không thấy thông báo). */
    private fun askNotifThenCapture() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(android.Manifest.permission.POST_NOTIFICATIONS), REQ_NOTIF)
        } else askCapture()
    }

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<out String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        if (requestCode == REQ_NOTIF) askCapture()
    }

    private fun askCapture() {
        val mpm = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        @Suppress("DEPRECATION") startActivityForResult(mpm.createScreenCaptureIntent(), REQ_PROJECTION)
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        @Suppress("DEPRECATION") super.onActivityResult(requestCode, resultCode, data)
        if (requestCode == REQ_PROJECTION && resultCode == RESULT_OK && data != null) {
            ScreenTranslateService.start(this, resultCode, data)
            ui.postDelayed({ refresh() }, 700)
        }
    }
}
