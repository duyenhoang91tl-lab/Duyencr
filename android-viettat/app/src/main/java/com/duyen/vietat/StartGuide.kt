package com.duyen.vietat

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/**
 * Thẻ "Bắt đầu trong 3 bước" — hiện ở đầu tab Viết tắt khi dịch vụ Trợ năng CHƯA bật.
 * NGUYÊN NHÂN GỐC cần có (rà soát "app đã dễ dùng cho mọi người chưa", 10/12/2026): người mới cài chỉ thấy dòng "Bật trong Cài đặt › Trợ năng" và 1 nút
 * nhảy thẳng vào cài đặt hệ thống, không biết (1) phải tìm đúng mục "Viết Tắt" trong Ứng dụng đã tải về, (2) APK cài ngoài CH Play bị Android 13+ KHOÁ công tắc Trợ năng
 * ("Cài đặt bị hạn chế") đến khi vào Thông tin ứng dụng › ⋮ › Cho phép cài đặt bị hạn chế, (3) gõ viết tắt xong KHÔNG được bấm cách, (4) máy Xiaomi/Oppo/Samsung hay tắt app ngầm.
 */
@Composable
fun StartGuideCard(ctx: Context, onOpenAccessibility: () -> Unit = { ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }) {
    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Bắt đầu trong 3 bước", style = MaterialTheme.typography.titleSmall)
            Text("1. Bấm \"Mở Trợ năng\" › chọn \"Text Shortcut\" (trong mục Ứng dụng đã tải về) › bật công tắc › bấm Cho phép.", style = MaterialTheme.typography.bodySmall)
            Text("2. Công tắc bị mờ hoặc báo \"Cài đặt bị hạn chế\"? Bấm \"Mở thông tin app\" › dấu ⋮ góc phải trên › \"Cho phép cài đặt bị hạn chế\" › quay lại làm bước 1.", style = MaterialTheme.typography.bodySmall)
            Text("3. Mở Zalo / Messenger / Pancake: gõ viết tắt (vd: ch) rồi KHÔNG bấm cách — bảng mẫu hiện ra. Hoặc chạm ô chat và bấm nút tròn Viết Tắt để lướt mẫu.", style = MaterialTheme.typography.bodySmall)
            Text("Máy hay tắt app ngầm (Xiaomi, Oppo, Samsung)? Vào Cài đặt › Pin › Text Shortcut › chọn \"Không hạn chế\".", style = MaterialTheme.typography.labelSmall)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button({ onOpenAccessibility() }) { Text("Mở Trợ năng") }
                OutlinedButton({
                    ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName)))
                }) { Text("Mở thông tin app") }
            }
        }
    }
}
