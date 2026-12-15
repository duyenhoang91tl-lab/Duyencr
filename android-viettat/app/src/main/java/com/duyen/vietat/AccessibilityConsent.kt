package com.duyen.vietat

import android.content.Context
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp

/**
 * THÔNG BÁO NỔI BẬT + ĐỒNG Ý trước khi đưa người dùng sang Cài đặt › Trợ năng (yêu cầu của Google Play về AccessibilityService, 14/12/2026).
 * NGUYÊN NHÂN GỐC: app KHÔNG phải công cụ trợ năng cho người khuyết tật (không đặt isAccessibilityTool) nên Play bắt buộc có thông báo TRONG APP, hiện khi dùng bình thường,
 * nêu rõ dữ liệu nào bị truy cập, dùng để làm gì, có chia sẻ không, và người dùng phải CHỦ ĐỘNG bấm đồng ý (không được chỉ nằm trong chính sách riêng tư).
 * Nội dung dưới đây phải KHỚP code ExpanderService: bỏ qua ô mật khẩu (isPassword), không gửi chữ đang gõ ra ngoài máy, chỉ mạng để tải/gửi MẪU viết tắt. Sửa code thì sửa chữ này
 * và docs/CHPLAY-PHIEU-KHAI-BAO.md, rồi tăng VERSION để hỏi lại mọi người.
 * Ghi nhớ đã đồng ý theo VERSION: người đã đồng ý bản cũ sẽ được hỏi lại nếu nội dung thay đổi.
 */
object AccessibilityConsentPrefs {
    const val VERSION = 1
    private const val FILE = "viettat_prefs"
    private const val KEY = "a11y_consent_version"
    fun accepted(c: Context): Boolean = c.getSharedPreferences(FILE, Context.MODE_PRIVATE).getInt(KEY, 0) >= VERSION
    fun accept(c: Context) { c.getSharedPreferences(FILE, Context.MODE_PRIVATE).edit().putInt(KEY, VERSION).apply() }
}

@Composable
fun AccessibilityConsentDialog(onAccept: () -> Unit, onCancel: () -> Unit) {
    AlertDialog(
        onDismissRequest = onCancel,
        title = { Text("Text Shortcut cần quyền Trợ năng") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Để gõ viết tắt ở Zalo, Messenger, Pancake…, app dùng dịch vụ Trợ năng (Accessibility Service) của Android. Đây KHÔNG phải công cụ dành cho người khuyết tật.", style = MaterialTheme.typography.bodySmall)
                Text("App sẽ truy cập:", style = MaterialTheme.typography.titleSmall)
                Text("• Chữ bạn đang gõ trong ô nhập liệu của ứng dụng khác (chỉ để nhận ra từ viết tắt).", style = MaterialTheme.typography.bodySmall)
                Text("• Tên ứng dụng đang mở và việc có ô nhập liệu đang được chọn (để hiện bảng mẫu / nút Viết Tắt đúng chỗ).", style = MaterialTheme.typography.bodySmall)
                Text("Dùng để làm gì:", style = MaterialTheme.typography.titleSmall)
                Text("• Khi chữ cuối khớp một viết tắt của bạn, hiện bảng chọn mẫu rồi CHÈN mẫu bạn chọn vào ô đang gõ. Không tự gửi tin, không tự bấm thay bạn.", style = MaterialTheme.typography.bodySmall)
                Text("Không làm:", style = MaterialTheme.typography.titleSmall)
                Text("• Bỏ qua ô mật khẩu. Không lưu và không gửi chữ bạn gõ ra khỏi điện thoại, không chia sẻ cho bên thứ ba. Mạng chỉ dùng để tải/gửi các MẪU viết tắt của bạn với CRM.", style = MaterialTheme.typography.bodySmall)
                Text("• Bạn có thể tắt bất cứ lúc nào: Cài đặt › Trợ năng › Text Shortcut.", style = MaterialTheme.typography.bodySmall)
                Text("English: Text Shortcut uses the Accessibility Service only to read the text you type in other apps' input fields (password fields are ignored) so it can detect your abbreviations and insert the template you choose. Typed text is not stored or sent off the device or shared. It is not an accessibility tool for people with disabilities.", style = MaterialTheme.typography.labelSmall)
            }
        },
        confirmButton = { TextButton(onAccept) { Text("Tôi đồng ý, tiếp tục") } },
        dismissButton = { TextButton(onCancel) { Text("Không đồng ý") } })
}
