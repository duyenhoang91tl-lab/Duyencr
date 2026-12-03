package com.duyen.vietat

import android.content.Intent
import android.os.Bundle
import android.provider.Settings
import androidx.activity.ComponentActivity
import android.Manifest
import android.content.pm.PackageManager
import android.media.MediaRecorder
import android.os.Build
import android.webkit.MimeTypeMap
import android.widget.Toast
import android.graphics.BitmapFactory
import android.media.MediaPlayer
import androidx.compose.foundation.Image
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.core.content.ContextCompat
import java.io.File
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.unit.dp
import java.util.UUID
import kotlin.concurrent.thread

class MainActivity : ComponentActivity() {
    private lateinit var crm: CrmWeb
    override fun onCreate(b: Bundle?) {
        super.onCreate(b); Store.init(this)
        crm = CrmWeb(this)
        thread { Crm.pull(this) }   // nạp sẵn kho Viết tắt từ CRM để gõ tắt dùng được ngay (kết nối mặc định, không hỏi gì)
        if (b == null) crm.load() else crm.web.restoreState(b)
        setContent { MaterialTheme { Root(crm) } }
    }
    override fun onSaveInstanceState(out: Bundle) { super.onSaveInstanceState(out); crm.web.saveState(out) }
    override fun onPause() { super.onPause(); crm.web.onPause() }
    override fun onResume() { super.onResume(); crm.web.onResume(); crm.detectName() }
    override fun onDestroy() { crm.web.destroy(); super.onDestroy() }
}

/** App "Duyên CRM": tab CRM (web CRM trong app) + tab Viết tắt (gõ tắt, dữ liệu lấy từ CRM). */
@Composable
fun Root(crm: CrmWeb) {
    val ctx = LocalContext.current
    // BẢN ĐỘC LẬP: tab CRM (trang web) chỉ hiện khi người dùng đã nhập địa chỉ web ở "Kết nối máy chủ"; mặc định chỉ có màn Viết tắt, chạy offline.
    var webOn by remember { mutableStateOf(Crm.webConfigured(ctx)) }
    var tab by remember { mutableStateOf(if (webOn) 0 else 1) }
    Scaffold(bottomBar = {
        if (webOn) NavigationBar {
            NavigationBarItem(tab == 0, { tab = 0 }, { Text("🏠") }, label = { Text("Web") })
            NavigationBarItem(tab == 1, { tab = 1 }, { Text("⌨") }, label = { Text("Viết tắt") })
        }
    }) { pad ->
        Box(Modifier.padding(pad).fillMaxSize()) {
            if (webOn && tab == 0) CrmWebScreen(crm)
            else App(crm) { webOn = Crm.webConfigured(ctx); if (webOn) { crm.load() } else { tab = 1 } }
        }
    }
}

/** Dịch vụ Trợ năng "Viết Tắt" đang bật chưa (đọc từ cài đặt hệ thống) — để hiện trạng thái ngay đầu màn hình thay vì bắt Duyên mở Cài đặt xem. */
fun serviceOn(ctx: android.content.Context): Boolean = runCatching {
    Settings.Secure.getString(ctx.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES).orEmpty().contains(ctx.packageName)
}.getOrDefault(false)

/**
 * Hộp "🩺 Kiểm tra gõ tắt" (mở từ menu ⋮): cho biết gõ tắt hỏng ở bước nào bằng `Diag.report()` và có ô GÕ THỬ viết tắt (`Diag.trial`).
 * NGUYÊN NHÂN GỐC báo cáo "❌ CHƯA gửi sự kiện gõ nào" dù gõ tắt ở Zalo đã hiện màn chọn (video Duyên 2026-10-27): báo cáo chỉ tính 1 LẦN lúc mở rồi đứng yên
 * khi Duyên sang Zalo gõ và quay lại → hiện số liệu CŨ. Nay tự đọc lại mỗi giây khi hộp đang mở.
 */
@Composable
fun DiagDialog(onDone: () -> Unit) {
    var report by remember { mutableStateOf(Diag.report()) }
    var test by remember { mutableStateOf("") }
    LaunchedEffect(Unit) { while (true) { report = Diag.report(); kotlinx.coroutines.delay(1000) } }
    AlertDialog(onDismissRequest = onDone, title = { Text("🩺 Kiểm tra gõ tắt") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(report, style = MaterialTheme.typography.bodySmall)
                OutlinedTextField(test, { test = it }, singleLine = true, label = { Text("Gõ thử viết tắt (vd: ch)") }, modifier = Modifier.fillMaxWidth())
                Text(Diag.trial(test), style = MaterialTheme.typography.bodySmall)
                Text("Mẹo: gõ viết tắt ở app chat khác (Zalo/Messenger/Pancake), KHÔNG bấm cách; quay lại đây, báo cáo trên tự cập nhật mỗi giây.", style = MaterialTheme.typography.bodySmall)
            }
        },
        confirmButton = { TextButton(onDone) { Text("Đóng") } })
}

/**
 * Màn Viết tắt (thiết kế lại 14/11/2026): ĐẦU MÀN HÌNH là 1 thẻ trạng thái (xanh = dịch vụ đang bật, đỏ nhạt = chưa bật + nút Bật) kèm kết quả đồng bộ CRM;
 * Xuất/Nhập/Cập nhật CRM/Kiểm tra gập vào menu ⋮ (trước đây 4 nút chiếm gần nửa màn hình); ô tìm kiếm bo tròn; mỗi mục là thẻ có viết tắt đậm,
 * nhãn ☁ CRM (mục từ CRM, chỉ sửa trên CRM), từ khoá, xem trước nội dung, số nội dung/hình/ghi âm; có trạng thái trống và nút "+ Thêm viết tắt" không che mục cuối.
 * Logic dữ liệu (Store/Crm/thư mục cây/hộp sửa) GIỮ NGUYÊN — chỉ đổi cách hiển thị.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun App(crm: CrmWeb, onServerSaved: () -> Unit) {
    val ctx = LocalContext.current
    var selKey by remember { mutableStateOf<String?>(null) }   // khoá nút cây thư mục đang lọc (null = Tất cả)
    var pickFolder by remember { mutableStateOf(false) }
    var editing by remember { mutableStateOf<Snippet?>(null) }
    var newFolder by remember { mutableStateOf(false) }
    var q by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var menu by remember { mutableStateOf(false) }
    var diag by remember { mutableStateOf(false) }
    var on by remember { mutableStateOf(serviceOn(ctx)) }
    // Google Play: phải CÔNG BỐ NỔI BẬT + xin đồng ý trước khi đưa người dùng tới Cài đặt Trợ năng (lần đầu mở app tự hiện nếu chưa đồng ý và dịch vụ chưa bật).
    val appPrefs = ctx.getSharedPreferences("app", 0)
    var showDisc by remember { mutableStateOf(!appPrefs.getBoolean("a11yConsent", false) && !serviceOn(ctx)) }
    var showServer by remember { mutableStateOf(false) }
    val askService: () -> Unit = {
        if (appPrefs.getBoolean("a11yConsent", false)) { ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) } else { showDisc = true }
    }
    // Đọc kho Viết tắt của CRM (chung + của tôi) — kết nối mặc định, không còn hộp cài đặt; tên CS tự lấy từ tài khoản đăng nhập CRM.
    val doSync = { thread { status = if (Crm.configured(ctx)) Crm.pull(ctx) else ctx.getString(R.string.srv_offline) }; Unit }
    LaunchedEffect(Unit) { crm.detectName(); doSync() }
    LaunchedEffect(Unit) { while (true) { on = serviceOn(ctx); kotlinx.coroutines.delay(1500) } }
    val exporter = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { u ->
        if (u != null) runCatching { ctx.contentResolver.openOutputStream(u)?.use { Store.exportZip(it) } }
            .onSuccess { Toast.makeText(ctx, "Đã xuất file", Toast.LENGTH_SHORT).show() }
    }
    val importer = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u ->
        if (u != null) {
            val t = runCatching { ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } }.getOrNull()
            val n = if (t == null) -1 else Store.importAny(t)
            Toast.makeText(ctx, if (n >= 0) "Đã nhập $n mục" else "File không hợp lệ", Toast.LENGTH_SHORT).show()
        }
    }

    // Thư mục mẹ/con dạng cây (xem FolderTree.kt): chọn mẹ = lọc cả con cháu.
    val node = selKey?.let { FolderTree.index(FolderTree.build(Store.folders))[it] }
    val selIds = node?.ids?.toSet()
    val shown = Store.snippets.filter { x ->
        (selIds == null || x.folderId in selIds) && (q.isBlank() || listOf(x.abbr, x.keyword).plus(x.options).any { it.contains(q, true) })
    }
    Scaffold(floatingActionButton = {
        ExtendedFloatingActionButton(onClick = {
            // Mục mới KHÔNG được rơi vào thư mục CRM (bị xoá mỗi lần ☁ CRM) → về "default" nếu đang đứng trong thư mục CRM.
            val fid = (node?.folderId ?: node?.ids?.firstOrNull() ?: Store.folders.first().id).let { if (Store.isCrm(it)) "default" else it }
            editing = Snippet("", fid, "", "", listOf(""))
        }) { Text("+ Thêm viết tắt") }
    }) { pad ->
        Column(Modifier.padding(pad).padding(horizontal = 12.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(
                containerColor = if (on) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.errorContainer)) {
                Row(Modifier.padding(start = 16.dp, top = 8.dp, bottom = 8.dp, end = 4.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(if (on) "● Viết tắt đang bật" else "○ Chưa bật dịch vụ Viết Tắt", style = MaterialTheme.typography.titleSmall)
                        Text(if (on) "Gõ viết tắt ở Zalo, Messenger, Pancake…" else "Bật trong Cài đặt › Trợ năng để gõ tắt hoạt động", style = MaterialTheme.typography.bodySmall)
                        if (status.isNotEmpty()) Text(status, style = MaterialTheme.typography.bodySmall, maxLines = 4, overflow = TextOverflow.Ellipsis)
                    }
                    if (!on) Button({ askService() }) { Text("Bật") }
                    Box {
                        IconButton({ menu = true }) { Text("⋮", style = MaterialTheme.typography.titleLarge) }
                        DropdownMenu(menu, { menu = false }) {
                            if (Crm.configured(ctx)) DropdownMenuItem({ Text("☁ Cập nhật từ CRM") }, { menu = false; crm.detectName(); doSync() })
                            DropdownMenuItem({ Text("Xuất file") }, { menu = false; exporter.launch("viettat-backup.zip") })
                            DropdownMenuItem({ Text("Nhập file") }, { menu = false; importer.launch(arrayOf("application/json", "text/*", "*/*")) })
                            DropdownMenuItem({ Text(stringResource(R.string.menu_server)) }, { menu = false; showServer = true })
                            // Play yêu cầu người duyệt thấy được đường MỞ LẠI màn công bố (video khai báo Trợ năng: đồng ý, từ chối, và cách gọi lại).
                            DropdownMenuItem({ Text(stringResource(R.string.disc_title)) }, { menu = false; showDisc = true })
                            DropdownMenuItem({ Text(stringResource(R.string.menu_privacy)) }, { menu = false; runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(ctx.getString(R.string.privacy_url)))) } })
                            DropdownMenuItem({ Text("🩺 Kiểm tra gõ tắt") }, { menu = false; diag = true })
                            if (on) DropdownMenuItem({ Text("Mở cài đặt Trợ năng") }, { menu = false; ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) })
                        }
                    }
                }
            }
            OutlinedTextField(q, { q = it }, Modifier.fillMaxWidth(), singleLine = true, shape = RoundedCornerShape(28.dp),
                placeholder = { Text("Tìm viết tắt, từ khoá, nội dung") },
                trailingIcon = { if (q.isNotEmpty()) TextButton({ q = "" }) { Text("✕") } })
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                AssistChip({ pickFolder = true }, { Text("📁 " + (node?.key ?: "Tất cả") + " ▾", maxLines = 1, overflow = TextOverflow.Ellipsis) }, Modifier.weight(1f, fill = false))
                AssistChip({ newFolder = true }, { Text("+ Thư mục") })
                Spacer(Modifier.weight(1f))
                Text("${shown.size} mục", style = MaterialTheme.typography.labelMedium)
            }
            val delId = node?.folderId
            if (delId != null && delId != "default" && !Store.isCrm(delId)) TextButton({
                Store.deleteFolder(delId); selKey = null; doSync()
            }) { Text("Xoá thư mục này") }
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(bottom = 88.dp)) {
                if (shown.isEmpty()) item {
                    Box(Modifier.fillMaxWidth().padding(32.dp), contentAlignment = androidx.compose.ui.Alignment.Center) {
                        Text(if (q.isBlank()) "Thư mục này chưa có viết tắt.\nBấm \"+ Thêm viết tắt\" hoặc chọn 📁 Tất cả." else "Không tìm thấy \"$q\"", style = MaterialTheme.typography.bodyMedium)
                    }
                }
                items(shown) { s ->
                    val crmItem = Store.isCrm(s.id)
                    val nImg = s.options.count { kindOf(it) == "img" }
                    val nAud = s.options.count { kindOf(it) == "aud" }
                    val preview = s.options.firstOrNull { kindOf(it) == null }.orEmpty()
                    // Mục CRM cũng bấm vào xem được ĐỦ nội dung và sửa CÁ NHÂN HOÁ (chỉ trên máy này) — SnippetDialog xử lý theo Store.isCrm(s.id).
                    Card(onClick = { editing = s }, Modifier.fillMaxWidth()) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                                Text(s.abbr, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                if (crmItem) Text(if (Store.isPersonal(s.id)) "☁ CRM · ✎ cá nhân hoá" else "☁ CRM", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                            }
                            if (s.keyword.isNotBlank()) Text(s.keyword, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            if (preview.isNotBlank()) Text(preview, style = MaterialTheme.typography.bodyMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text("${s.options.size} nội dung" + (if (nImg > 0) " · 🖼 $nImg" else "") + (if (nAud > 0) " · 🎤 $nAud" else ""), style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
        }
    }
    if (diag) DiagDialog { diag = false }
    if (showDisc) A11yDisclosure(
        onAgree = { appPrefs.edit().putBoolean("a11yConsent", true).apply(); showDisc = false; ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) },
        onDecline = { showDisc = false; Toast.makeText(ctx, ctx.getString(R.string.disc_declined), Toast.LENGTH_LONG).show() })
    if (showServer) ServerDialog(onDone = { showServer = false }, onSaved = { showServer = false; onServerSaved(); doSync() })
    editing?.let { SnippetDialog(it) { editing = null; doSync() } }
    if (pickFolder) FolderTreeDialog("Chọn thư mục", Store.folders, selKey, true,
        count = { n -> Store.snippets.count { it.folderId in n.ids } },
        canPick = { true },
        onPick = { n -> selKey = n?.key; pickFolder = false },
        onDismiss = { pickFolder = false })
    if (newFolder) {
        // Thư mục con: gõ "Mẹ › Con" (đang đứng trong 1 thư mục tự tạo thì điền sẵn tên mẹ). Cây dựng từ tên nên không đổi dữ liệu/đồng bộ.
        var name by remember { mutableStateOf(if (node != null && !node.key.startsWith("CRM")) node.key + " › " else "") }
        AlertDialog(onDismissRequest = { newFolder = false }, title = { Text("Thư mục mới") },
            text = { OutlinedTextField(name, { name = it }, singleLine = true, label = { Text("Tên thư mục") },
                supportingText = { Text("Thư mục con: gõ  Mẹ › Con  (vd: Túi tiền › Cổ)") }) },
            confirmButton = { TextButton({
                val nm = name.trim().trimEnd('›', ' ')
                if (nm.isNotBlank()) { Store.folders += Folder(UUID.randomUUID().toString(), nm, System.currentTimeMillis()); Store.save() }
                newFolder = false; doSync()
            }) { Text("Tạo") } })
    }
}

/**
 * CÔNG BỐ NỔI BẬT dịch vụ Trợ năng (Google Play: Accessibility API – Prominent Disclosure). Hiện TRƯỚC khi mở Cài đặt Trợ năng, có "Đồng ý" và "Không" rõ ràng,
 * nội dung ở strings.xml (EN mặc định + VI) và đã đối chiếu với ExpanderService. Chỉ chuyển người dùng sang Cài đặt sau khi bấm Đồng ý.
 */
@Composable
fun A11yDisclosure(onAgree: () -> Unit, onDecline: () -> Unit) {
    AlertDialog(onDismissRequest = onDecline,
        title = { Text(stringResource(R.string.disc_title)) },
        text = { Column(Modifier.verticalScroll(rememberScrollState())) { Text(stringResource(R.string.disc_body), style = MaterialTheme.typography.bodyMedium) } },
        confirmButton = { TextButton(onAgree) { Text(stringResource(R.string.disc_agree)) } },
        dismissButton = { TextButton(onDecline) { Text(stringResource(R.string.disc_decline)) } })
}

/** Kết nối máy chủ RIÊNG (tuỳ chọn): địa chỉ đồng bộ + địa chỉ trang web + tên. Chỉ nhận https; để trống = offline, ẩn tab Web. */
@Composable
fun ServerDialog(onDone: () -> Unit, onSaved: () -> Unit) {
    val ctx = LocalContext.current
    var sync by remember { mutableStateOf(Crm.url(ctx)) }
    var web by remember { mutableStateOf(Crm.webUrl(ctx)) }
    var name by remember { mutableStateOf(Crm.name(ctx)) }
    var bad by remember { mutableStateOf(false) }
    AlertDialog(onDismissRequest = onDone, title = { Text(stringResource(R.string.srv_title)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(stringResource(R.string.srv_help), style = MaterialTheme.typography.bodySmall)
                OutlinedTextField(sync, { sync = it; bad = false }, singleLine = true, label = { Text(stringResource(R.string.srv_sync_label)) }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(web, { web = it; bad = false }, singleLine = true, label = { Text(stringResource(R.string.srv_web_label)) }, modifier = Modifier.fillMaxWidth())
                OutlinedTextField(name, { name = it }, singleLine = true, label = { Text(stringResource(R.string.srv_name_label)) }, modifier = Modifier.fillMaxWidth())
                if (bad) Text(stringResource(R.string.srv_invalid), style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
            }
        },
        confirmButton = {
            TextButton({
                if (Crm.saveServer(ctx, sync, web)) {
                    Crm.prefs(ctx).edit().putString("name", name.trim()).apply()
                    Toast.makeText(ctx, ctx.getString(R.string.srv_saved), Toast.LENGTH_SHORT).show()
                    onSaved()
                } else { bad = true }
            }) { Text(stringResource(R.string.srv_save)) }
        },
        dismissButton = { TextButton(onDone) { Text(stringResource(R.string.srv_cancel)) } })
}
