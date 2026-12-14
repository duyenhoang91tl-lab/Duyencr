package com.duyen.vietat

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Typeface
import android.view.Gravity
import android.view.View
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.LinearLayout
import android.widget.TextView

/**
 * Tra giá NGAY TRONG bảng chọn viết tắt (cửa sổ nổi) — Duyên 12/12/2026: "tra giá trực tiếp từ menu này, không cần vào app chính".
 * Mở chính trang Tra giá của web (viettat.html?gia=1, cùng mã với tab 💰 Tra giá trong app) phủ lên bảng chọn; "← Bảng chọn" quay lại bảng chọn
 * (bảng chọn giữ nguyên mục đang chọn). Trang được tạo lười ở lần bấm 💰 đầu tiên và giữ nguyên trạng thái cho tới khi đóng bảng chọn.
 */
class GiaPanel(
    private val ctx: Context,
    private val url: String,
    private val cBg: Int,
    private val cText: Int,
    private val cSub: Int,
    private val cAccent: Int,
    private val title: String = "💰 Tra giá",   // 🔮 Mệnh & chỉ số dùng lại đúng khung này (12/2026) → chỉ đổi tiêu đề
    private val onBack: () -> Unit,
) {
    private val d = ctx.resources.displayMetrics.density
    private fun dp(v: Int) = (v * d).toInt()
    private var loaded = false
    private var web: WebView? = null
    private var err: TextView? = null

    @SuppressLint("SetJavaScriptEnabled")
    fun build(): View {
        val root = LinearLayout(ctx).apply { orientation = LinearLayout.VERTICAL; setBackgroundColor(cBg) }
        val head = LinearLayout(ctx).apply {
            orientation = LinearLayout.HORIZONTAL; gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(8), dp(6), dp(8), dp(6))
        }
        head.addView(TextView(ctx).apply {
            text = "← Bảng chọn"; textSize = 15f; setTextColor(cAccent); typeface = Typeface.DEFAULT_BOLD
            setPadding(dp(10), dp(10), dp(10), dp(10))
            setOnClickListener { onBack() }
        })
        head.addView(TextView(ctx).apply {
            text = title; textSize = 16f; setTextColor(cText); typeface = Typeface.DEFAULT_BOLD; gravity = Gravity.CENTER
        }, LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f))
        head.addView(TextView(ctx).apply {
            text = "Tải lại"; textSize = 14f; setTextColor(cSub)
            setPadding(dp(10), dp(10), dp(10), dp(10))
            setOnClickListener { reload() }
        })
        root.addView(head)

        val e = TextView(ctx).apply {
            visibility = View.GONE; textSize = 13f; setTextColor(0xFFB91C1C.toInt()); setPadding(dp(16), dp(4), dp(16), dp(4))
        }
        err = e
        root.addView(e)

        val w = WebView(ctx).apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            webViewClient = object : WebViewClient() {
                override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                    if (request.isForMainFrame) {
                        e.text = "Không tải được trang — kiểm tra mạng rồi bấm Tải lại."
                        e.visibility = View.VISIBLE
                    }
                }
            }
        }
        web = w
        root.addView(w, LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f))
        return root
    }

    /** Lần đầu hiện thì tải trang; các lần sau giữ nguyên nội dung đang tra. */
    fun show() { if (!loaded) reload() }

    fun reload() {
        loaded = true
        err?.visibility = View.GONE
        web?.loadUrl(url)
    }

    fun destroy() { runCatching { web?.stopLoading(); web?.destroy() }; web = null }
}
