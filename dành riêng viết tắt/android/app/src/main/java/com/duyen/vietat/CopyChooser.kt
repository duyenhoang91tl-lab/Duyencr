package com.duyen.vietat

import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp

/** Các nội dung CHỮ của mẫu có thể chép (bỏ ảnh/ghi âm và nội dung trống). */
fun copyableTexts(s: Snippet): List<String> = s.options.filter { kindOf(it) == null && it.isNotBlank() }

/**
 * Hộp "Chép nội dung nào?" cho mẫu có NHIỀU nội dung chữ (Duyên 14/12/2026): trước đây nút 📋 chỉ chép nội dung đầu tiên.
 * Bấm 1 dòng = chép dòng đó ([onPick] nhận đúng chuỗi) rồi đóng. Mẫu chỉ có 1 nội dung thì giao diện chép thẳng, không gọi hộp này.
 */
@Composable
fun CopyChooserDialog(s: Snippet, onPick: (String) -> Unit, onDismiss: () -> Unit) {
    val texts = copyableTexts(s)
    AlertDialog(onDismissRequest = onDismiss,
        title = { Text(stringResource(R.string.copy_which, s.abbr), maxLines = 1, overflow = TextOverflow.Ellipsis) },
        text = {
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                itemsIndexed(texts) { i, t ->
                    Card(onClick = { onPick(t) }, Modifier.fillMaxWidth(),
                        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(stringResource(R.string.content_n, i + 1), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                            Text(t, style = MaterialTheme.typography.bodyMedium, maxLines = 4, overflow = TextOverflow.Ellipsis)
                        }
                    }
                }
            }
        },
        confirmButton = { TextButton(onDismiss) { Text(stringResource(R.string.close)) } })
}
