package com.duyen.vietat

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import kotlin.concurrent.thread

/**
 * 🎁 Mã bốc thăm — THẺ NHANH hiện sẵn ngay đầu tab Viết tắt (Duyên 17/12: "vào thấy luôn", trước đây phải mở menu ⋮).
 * Nhập SĐT + chọn số mã → Tạo mã → hiện mã + câu gửi khách → Copy. Ngày = hôm nay (giờ VN). Cần chọn ngày / ghi tên khách → "Chọn ngày / tên ›" mở hộp đầy đủ (LuckyDialog).
 * Dùng chung logic kiểm tra + gọi CRM với hộp đầy đủ (LuckyLogic.validate, Crm.luckyCreate, phiên đăng nhập của tab CRM qua crm.readToken).
 */
@Composable
fun LuckyQuickCard(crm: CrmWeb, onMore: () -> Unit) {
    val ctx = LocalContext.current
    var phone by remember { mutableStateOf("") }
    var n by remember { mutableStateOf(1) }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<Crm.LuckyResult?>(null) }

    fun copy(text: String) {
        (ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Mã bốc thăm", text))
        Toast.makeText(ctx, "Đã copy câu gửi khách", Toast.LENGTH_SHORT).show()
    }
    fun create() {
        if (busy) return   // chặn bấm 2 lần liên tiếp
        val date = LuckyLogic.todayYmd()
        err = LuckyLogic.validate(phone, date, n)
        if (err.isNotEmpty()) return
        busy = true
        crm.readToken { token ->   // chạy ở luồng chính (WebView) → gọi mạng ở luồng nền
            thread {
                val r = Crm.luckyCreate(ctx, token, phone, date, n, "")
                Handler(Looper.getMainLooper()).post {
                    busy = false
                    if (r.err.isEmpty()) { result = r; phone = "" } else err = r.err   // tạo xong → xoá ô SĐT để khỏi bấm tạo lại trùng lô
                }
            }
        }
    }

    Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.tertiaryContainer)) {
        Column(Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("🎁 Mã bốc thăm", style = MaterialTheme.typography.titleSmall, modifier = Modifier.weight(1f))
                TextButton(onMore, enabled = !busy, contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)) { Text("Chọn ngày / tên ›") }
            }
            val r = result
            if (r == null) {
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    OutlinedTextField(phone, { phone = it }, singleLine = true, enabled = !busy, placeholder = { Text("SĐT khách") },
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone), modifier = Modifier.weight(1f))
                    Button({ create() }, enabled = !busy) { Text(if (busy) "Đang tạo…" else "Tạo mã") }
                }
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp), verticalAlignment = Alignment.CenterVertically) {
                    Text("Số mã", style = MaterialTheme.typography.labelMedium)
                    for (k in 1..LuckyLogic.MAX_N) FilterChip(n == k, { n = k }, { Text("$k") }, enabled = !busy)
                }
                if (err.isNotEmpty()) Text(err, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
            } else {
                Text("✅ Đã tạo ${r.codes.size} mã: " + r.codes.joinToString(", "), style = MaterialTheme.typography.titleSmall)
                Text(r.text, style = MaterialTheme.typography.bodyMedium)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                    Button({ copy(r.text) }) { Text("📋 Copy câu gửi khách") }
                    TextButton({ result = null; err = "" }) { Text("✕ Đóng") }
                }
            }
        }
    }
}
