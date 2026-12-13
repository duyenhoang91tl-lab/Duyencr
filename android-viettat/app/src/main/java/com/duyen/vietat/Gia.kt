package com.duyen.vietat

import android.annotation.SuppressLint
import android.content.Context
import android.view.ViewGroup
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView

/**
 * Tab "Tra giá / Đơn mẫu" (Duyên yêu cầu 2026-12-12: phần Viết tắt phải có cả ở app lẫn web).
 * Dùng CHUNG một mã với trang web viettat.html (chế độ ?gia=1: bỏ phần viết tắt, mở thẳng màn Tra giá / Đơn mẫu) nên app và web luôn giống nhau
 * và mọi chỉnh sửa trên web có ngay ở app, không cần cài lại. Giữ nguyên WebView khi chuyển tab để đơn mẫu đang soạn không mất.
 */
class GiaWeb(act: Context) {
    var err by mutableStateOf<String?>(null)
    private var loaded = false

    @SuppressLint("SetJavaScriptEnabled")
    val web: WebView = WebView(act).apply {
        settings.javaScriptEnabled = true
        settings.domStorageEnabled = true
        webViewClient = object : WebViewClient() {
            override fun onReceivedError(view: WebView, request: WebResourceRequest, error: WebResourceError) {
                if (request.isForMainFrame) this@GiaWeb.err = "Không tải được trang Tra giá — kiểm tra mạng rồi bấm Tải lại."
            }
        }
    }

    /** Địa chỉ trang: cùng máy chủ web CRM (đã có viettat.html) + ?gia=1. Nếu địa chỉ web đã trỏ tới 1 tệp thì lấy thư mục chứa nó. */
    fun url(c: Context): String {
        val u = Crm.webUrl(c).substringBefore('?').substringBefore('#')
        val base = if (u.substringAfterLast('/').contains('.')) u.substringBeforeLast('/') else u
        return base.trimEnd('/') + "/viettat.html?gia=1"
    }

    fun ensureLoaded(c: Context) { if (!loaded) reload(c) }
    fun reload(c: Context) { loaded = true; err = null; web.loadUrl(url(c)) }
}

@Composable
fun GiaWebScreen(g: GiaWeb, ctx: Context) {
    LaunchedEffect(Unit) { g.ensureLoaded(ctx) }
    Column(Modifier.fillMaxSize()) {
        val e = g.err
        if (e != null) Row(Modifier.fillMaxWidth().padding(8.dp)) {
            Text(e, Modifier.weight(1f))
            TextButton({ g.reload(ctx) }) { Text("Tải lại") }
        }
        AndroidView(
            factory = { g.web.also { v -> (v.parent as? ViewGroup)?.removeView(v) } },
            modifier = Modifier.weight(1f).fillMaxWidth()
        )
    }
}
