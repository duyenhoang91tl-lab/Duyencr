package com.duyen.vietat

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.unit.dp

/**
 * Hộp hướng dẫn LẦN ĐẦU bấm "🌐 Dịch màn hình" (rà soát dễ dùng 10/12/2026).
 * NGUYÊN NHÂN GỐC: bấm lần đầu app liền nhảy sang màn xin quyền hệ thống (Hiển thị trên ứng dụng khác → Chụp màn hình) mà không giải thích; người dùng không biết
 * phải bật gì, ở Android 14 còn phải chọn "Toàn bộ màn hình" (hoặc đúng app cần dịch), và không biết cách dùng nút nổi sau đó. Hiện 1 lần rồi nhớ (TranslateGuidePrefs).
 */
object TranslateGuidePrefs {
    private const val FILE = "viettat_prefs"
    private const val KEY = "tr_guide_seen"
    fun seen(c: Context): Boolean = c.getSharedPreferences(FILE, Context.MODE_PRIVATE).getBoolean(KEY, false)
    fun markSeen(c: Context) { c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putBoolean(KEY, true).apply() }
}

@Composable
fun TranslateGuideDialog(onContinue: () -> Unit, onCancel: () -> Unit) {
    AlertDialog(
        onDismissRequest = onCancel,
        title = { Text("🌐 Dịch màn hình — dùng lần đầu") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("1. Máy sẽ hỏi quyền \"Hiển thị trên ứng dụng khác\": bật cho Text Shortcut rồi bấm quay lại, bấm \"Dịch màn hình\" thêm lần nữa.", style = MaterialTheme.typography.bodySmall)
                Text("2. Máy hỏi quyền chụp màn hình: chọn \"Toàn bộ màn hình\" (hoặc chỉ app cần dịch, vd Taobao) rồi bấm Bắt đầu.", style = MaterialTheme.typography.bodySmall)
                Text("3. Mở app cần dịch, bấm nút nổi \"Dịch\": chữ dịch hiện đè lên màn hình. \"Xoá\" để bỏ bản dịch, \"Tắt\" để dừng.", style = MaterialTheme.typography.bodySmall)
                Text("Lần đầu dùng mỗi ngôn ngữ cần có mạng để tải gói dịch (~30MB).", style = MaterialTheme.typography.labelSmall)
            }
        },
        confirmButton = { TextButton(onContinue) { Text("Đã hiểu, tiếp tục") } },
        dismissButton = { TextButton(onCancel) { Text("Để sau") } })
}
