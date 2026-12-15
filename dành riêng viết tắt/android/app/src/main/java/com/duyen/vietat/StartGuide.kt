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
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp

/**
 * Thẻ "Bắt đầu trong 3 bước" — hiện ở đầu tab Viết tắt khi dịch vụ Trợ năng CHƯA bật (bản Play, đồng bộ app CRM bước C4).
 * Khác bản CRM: BỎ bước "Cho phép cài đặt bị hạn chế" (chỉ xảy ra với APK cài ngoài CH Play; app cài từ Play không bị khoá).
 * [onOpenAccessibility] PHẢI đi qua hộp công bố nổi bật (A11yDisclosure) khi chưa đồng ý — MainActivity truyền askService.
 * Chuỗi nằm ở i18n/t_guide.py (8 ngôn ngữ).
 */
@Composable
fun StartGuideCard(ctx: Context, onOpenAccessibility: () -> Unit) {
    val app = stringResource(R.string.app_name)
    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surfaceVariant)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(stringResource(R.string.guide_title), style = MaterialTheme.typography.titleSmall)
            Text(stringResource(R.string.guide_s1, app), style = MaterialTheme.typography.bodySmall)
            Text(stringResource(R.string.guide_s2), style = MaterialTheme.typography.bodySmall)
            Text(stringResource(R.string.guide_s3, app), style = MaterialTheme.typography.labelSmall)
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Button({ onOpenAccessibility() }) { Text(stringResource(R.string.guide_open_a11y)) }
                OutlinedButton({
                    ctx.startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + ctx.packageName)))
                }) { Text(stringResource(R.string.guide_open_info)) }
            }
        }
    }
}
