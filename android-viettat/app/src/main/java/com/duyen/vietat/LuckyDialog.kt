package com.duyen.vietat

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.widget.Toast
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.unit.dp
import kotlin.concurrent.thread

/**
 * 🎁 Mã bốc thăm (B6, 2026-12-15): sale nhập SĐT + ngày + số mã → CRM (GAS luckyCreate) sinh mã → bấm Copy để dán gửi khách.
 * Dùng phiên đăng nhập CRM của tab CRM trong app (CrmWeb.readToken); chưa đăng nhập thì báo mở tab CRM đăng nhập.
 * Mã chỉ "active" khi có đơn POS (CRM tự khớp) — hộp này chỉ TẠO mã và lấy câu gửi khách.
 */
@Composable
fun LuckyDialog(crm: CrmWeb, onDone: () -> Unit) {
    val ctx = LocalContext.current
    var phone by remember { mutableStateOf("") }
    var cname by remember { mutableStateOf("") }
    var date by remember { mutableStateOf(LuckyLogic.todayYmd()) }
    var n by remember { mutableStateOf(1) }
    var busy by remember { mutableStateOf(false) }
    var err by remember { mutableStateOf("") }
    var result by remember { mutableStateOf<Crm.LuckyResult?>(null) }   // có kết quả OK thì hiện mã + nút Copy, khoá form để khỏi bấm tạo lần 2

    fun copy(text: String) {
        (ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("Mã bốc thăm", text))
        Toast.makeText(ctx, "Đã copy câu gửi khách", Toast.LENGTH_SHORT).show()
    }
    fun create() {
        if (busy) return
        err = LuckyLogic.validate(phone, date, n)
        if (err.isNotEmpty()) return
        busy = true
        crm.readToken { token ->   // chạy ở luồng chính (WebView) → gọi mạng ở luồng nền
            thread {
                val r = Crm.luckyCreate(ctx, token, phone, date, n, cname)
                Handler(Looper.getMainLooper()).post { busy = false; if (r.err.isEmpty()) result = r else err = r.err }
            }
        }
    }

    AlertDialog(onDismissRequest = { if (!busy) onDone() }, title = { Text("🎁 Mã bốc thăm") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                val r = result
                if (r == null) {
                    Text("Nhập SĐT khách + ngày mua. Mã chỉ có hiệu lực khi khách có đơn (CRM tự khớp với đơn POS).", style = MaterialTheme.typography.bodySmall)
                    OutlinedTextField(phone, { phone = it }, singleLine = true, enabled = !busy, label = { Text("Số điện thoại khách") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(cname, { cname = it }, singleLine = true, enabled = !busy, label = { Text("Tên khách (không bắt buộc)") }, modifier = Modifier.fillMaxWidth())
                    OutlinedTextField(date, { date = it.trim() }, singleLine = true, enabled = !busy, label = { Text("Ngày (năm-tháng-ngày)") }, modifier = Modifier.fillMaxWidth())
                    Text("Số mã", style = MaterialTheme.typography.labelMedium)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        for (k in 1..LuckyLogic.MAX_N) {
                            if (k == n) Button({ }, enabled = !busy, contentPadding = PaddingValues(horizontal = 14.dp)) { Text("$k") }
                            else OutlinedButton({ n = k }, enabled = !busy, contentPadding = PaddingValues(horizontal = 14.dp)) { Text("$k") }
                        }
                    }
                    if (err.isNotEmpty()) Text(err, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                } else {
                    Text("✅ Đã tạo ${r.codes.size} mã:", style = MaterialTheme.typography.titleSmall)
                    Text(r.text, style = MaterialTheme.typography.bodyMedium)
                    Text("Bấm Copy rồi dán gửi khách. Đóng hộp này rồi tạo lại sẽ báo trùng lô — cần mã khác thì nhờ admin.", style = MaterialTheme.typography.bodySmall)
                }
            }
        },
        confirmButton = {
            val r = result
            if (r == null) TextButton({ create() }, enabled = !busy) { Text(if (busy) "Đang tạo…" else "Tạo mã") }
            else TextButton({ copy(r.text) }) { Text("Copy câu gửi khách") }
        },
        dismissButton = { TextButton({ onDone() }, enabled = !busy) { Text(if (result == null) "Huỷ" else "Đóng") } })
}
