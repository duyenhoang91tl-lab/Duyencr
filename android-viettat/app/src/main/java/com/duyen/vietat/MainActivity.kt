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
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.unit.dp
import java.util.UUID
import kotlin.concurrent.thread

/** Yêu cầu mở hộp sửa mẫu từ bảng chọn nổi (✏ sửa / ➕ thêm): id rỗng = thêm mới. App() nhận rồi xoá. */
object ComboRequest { var open by mutableStateOf(0) }   // ＋ Tạo combo từ bảng chọn nổi → mở tab 🎁 Combo (đếm lần để mỗi lần bấm đều kích hoạt)

object EditRequest {
    var pending by mutableStateOf<Pair<String, String>?>(null)   // (id mẫu cần sửa hoặc "", viết tắt điền sẵn khi thêm mới)
}

class MainActivity : ComponentActivity() {
    companion object { const val EXTRA_EDIT_ID = "edit_id"; const val EXTRA_EDIT_ABBR = "edit_abbr"; const val EXTRA_OPEN_COMBO = "open_combo" }
    private lateinit var crm: CrmWeb
    private lateinit var comboWeb: CrmWeb   // tab 🎁 Combo: viettat.html?combo=1 trong WebView riêng (có bộ chọn ảnh/tệp như tab CRM)
    private fun readEdit(i: Intent?) {
        if (i != null && i.getBooleanExtra(EXTRA_OPEN_COMBO, false)) { ComboRequest.open++; i.removeExtra(EXTRA_OPEN_COMBO) }
        if (i != null && i.hasExtra(EXTRA_EDIT_ID)) {
            EditRequest.pending = i.getStringExtra(EXTRA_EDIT_ID).orEmpty() to i.getStringExtra(EXTRA_EDIT_ABBR).orEmpty()
            i.removeExtra(EXTRA_EDIT_ID)
        }
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); readEdit(intent) }
    override fun onCreate(b: Bundle?) {
        super.onCreate(b); Store.init(this)
        crm = CrmWeb(this)
        comboWeb = CrmWeb(this) { GiaUrl.build(Crm.webUrl(this), "viettat.html?combo=1") }
        readEdit(intent)
        thread { Crm.pull(this) }   // nạp sẵn kho Viết tắt từ CRM để gõ tắt dùng được ngay (kết nối mặc định, không hỏi gì)
        if (b == null) crm.load() else crm.web.restoreState(b)
        setContent { MaterialTheme { Root(crm, comboWeb) } }
    }
    override fun onSaveInstanceState(out: Bundle) { super.onSaveInstanceState(out); crm.web.saveState(out) }
    override fun onPause() { super.onPause(); crm.web.onPause(); comboWeb.web.onPause() }
    override fun onResume() { super.onResume(); crm.web.onResume(); comboWeb.web.onResume(); crm.detectName() }
    override fun onDestroy() { crm.web.destroy(); comboWeb.web.destroy(); super.onDestroy() }
}

/** App "Duyên CRM": tab CRM (web CRM trong app) + tab Viết tắt (gõ tắt, dữ liệu lấy từ CRM). */
@Composable
fun Root(crm: CrmWeb, comboWeb: CrmWeb) {
    var tab by remember { mutableStateOf(0) }
    val rctx = LocalContext.current
    LaunchedEffect(ComboRequest.open) { if (ComboRequest.open > 0) tab = 4 }   // ＋ Tạo combo từ bảng chọn nổi → tab 🎁 Combo
    LaunchedEffect(EditRequest.pending) { if (EditRequest.pending != null) tab = 1 }   // ✏/➕ từ bảng chọn nổi → sang tab Viết tắt để hiện hộp sửa
    val gia = remember { GiaWeb(rctx) }   // tab Tra giá / Đơn mẫu: WebView riêng, giữ nguyên khi chuyển tab
    Scaffold(bottomBar = {
        NavigationBar {
            NavigationBarItem(tab == 0, { tab = 0 }, { Text("🏠") }, label = { Text("CRM") })
            NavigationBarItem(tab == 1, { tab = 1 }, { Text("⌨") }, label = { Text("Viết tắt") })
            NavigationBarItem(tab == 3, { tab = 3 }, { Text("💰") }, label = { Text("Tra giá") })
            NavigationBarItem(tab == 4, { tab = 4 }, { Text("🎁") }, label = { Text("Combo") })
            NavigationBarItem(tab == 2, { tab = 2 }, { Text("✍") }, label = { Text("Gõ dịch") })
        }
    }) { pad ->
        Box(Modifier.padding(pad).fillMaxSize()) { when (tab) { 0 -> CrmWebScreen(crm); 1 -> App(crm); 3 -> GiaWebScreen(gia, rctx); 4 -> { LaunchedEffect(Unit) { comboWeb.ensureLoaded() }; CrmWebScreen(comboWeb) }; else -> GoDichScreen() } }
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
fun App(crm: CrmWeb) {
    val ctx = LocalContext.current
    var selKey by remember { mutableStateOf<String?>(null) }   // khoá nút cây thư mục đang lọc (null = Tất cả)
    var pickFolder by remember { mutableStateOf(false) }
    var renameKey by remember { mutableStateOf<String?>(null) }
    var renameText by remember { mutableStateOf("") }
    var editing by remember { mutableStateOf<Snippet?>(null) }
    val editReq = EditRequest.pending
    LaunchedEffect(editReq) {
        if (editReq != null) {
            editing = if (editReq.first.isEmpty()) Snippet("", "default", editReq.second, "", listOf(""))
                      else Store.snippets.firstOrNull { it.id == editReq.first }
            EditRequest.pending = null
        }
    }
    var newFolder by remember { mutableStateOf(false) }
    var q by remember { mutableStateOf("") }
    var status by remember { mutableStateOf("") }
    var menu by remember { mutableStateOf(false) }
    var quick by remember { mutableStateOf(QuickBtnPrefs.enabled(ctx)) }   // nút nổi Viết Tắt ở ô chat (bấm = lướt mẫu)
    var suggest by remember { mutableStateOf(SuggestPrefs.enabled(ctx)) }   // gợi ý theo từ khoá khi gõ (tắt = chỉ khi gõ đúng viết tắt)
    var diag by remember { mutableStateOf(false) }
    var lucky by remember { mutableStateOf(false) }   // 🎁 Mã bốc thăm (B6)
    var on by remember { mutableStateOf(serviceOn(ctx)) }
    // Đọc kho Viết tắt của CRM (chung + của tôi) — kết nối mặc định, không còn hộp cài đặt; tên CS tự lấy từ tài khoản đăng nhập CRM.
    val doSync = { thread { status = Crm.pull(ctx) }; Unit }
    LaunchedEffect(Unit) { SnipUsageStore.load(ctx); crm.detectName(); doSync() }
    LaunchedEffect(Unit) { while (true) { on = serviceOn(ctx); kotlinx.coroutines.delay(1500) } }
    val exporter = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { u ->
        if (u != null) runCatching { ctx.contentResolver.openOutputStream(u)?.use { Store.exportZip(it) } }
            .onSuccess { Toast.makeText(ctx, "Đã xuất file", Toast.LENGTH_SHORT).show() }
    }
    // 🌐 Dịch màn hình: xin quyền quay/chụp màn hình rồi bật dịch vụ nút nổi (cần quyền "Hiển thị trên ứng dụng khác" trước).
    val projLauncher = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { r ->
        val d = r.data
        if (r.resultCode == android.app.Activity.RESULT_OK && d != null) ScreenTranslateService.start(ctx, r.resultCode, d)
        else Toast.makeText(ctx, "Chưa cho phép chụp màn hình", Toast.LENGTH_SHORT).show()
    }
    var trGuide by remember { mutableStateOf(false) }   // hộp hướng dẫn lần đầu Dịch màn hình
    val startTranslate0 = {
        if (!Settings.canDrawOverlays(ctx)) {
            Toast.makeText(ctx, "Bật \"Hiển thị trên ứng dụng khác\" cho Text Shortcut rồi quay lại bấm lần nữa", Toast.LENGTH_LONG).show()
            ctx.startActivity(Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, android.net.Uri.parse("package:" + ctx.packageName)))
        } else if (ScreenTranslateService.running) ScreenTranslateService.stop(ctx)
        else projLauncher.launch((ctx.getSystemService(android.content.Context.MEDIA_PROJECTION_SERVICE) as android.media.projection.MediaProjectionManager).createScreenCaptureIntent())
    }
    val startTranslate = { if (!ScreenTranslateService.running && !TranslateGuidePrefs.seen(ctx)) trGuide = true else startTranslate0() }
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
    // Tìm NHIỀU TỪ, không phân biệt dấu/hoa thường (gõ "bao gia" ra "báo giá"); mẫu khớp VIẾT TẮT xếp lên đầu (SnipFilter.searchScore, có test JVM).
    val shown = Store.snippets.filter { selIds == null || it.folderId in selIds }
        .map { x -> x to SnipFilter.searchScore(x.abbr, x.keyword, x.options.filter { kindOf(it) == null }, q) }
        .filter { it.second >= 0 }.sortedByDescending { it.second }.map { it.first }
        .let { base ->
            // GHIM luôn lên đầu; "🕘 Gần dùng" xếp theo lần chép gần nhất (chỉ khi KHÔNG đang tìm — đang tìm thì giữ thứ tự khớp nhất). SnipUsage.order có test JVM.
            val rank = SnipUsage.order(base.map { it.id }, SnipUsageStore.pinned, SnipUsageStore.used, SnipUsageStore.sortRecent && q.isBlank())
                .withIndex().associate { it.value to it.index }
            base.sortedBy { rank[it.id] ?: Int.MAX_VALUE }
        }
    var folderMenu by remember { mutableStateOf(false) }
    var copyChoose by remember { mutableStateOf<Snippet?>(null) }   // mẫu nhiều nội dung đang chọn nội dung để chép
    // Chép 1 nội dung ra bộ nhớ tạm + ghi nhận "đã dùng" (để xếp Gần dùng).
    val doCopy = { sn: Snippet, text: String ->
        (ctx.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager)
            .setPrimaryClip(android.content.ClipData.newPlainText("Viết tắt", text))
        SnipUsageStore.touch(ctx, sn.id)
        Toast.makeText(ctx, "Đã chép nội dung", Toast.LENGTH_SHORT).show()
    }
    // Thông báo nổi bật + đồng ý (Google Play) TRƯỚC khi đưa người dùng sang Cài đặt › Trợ năng để BẬT dịch vụ. Chỉ các nút "bật" qua cổng này; mở cài đặt để tắt/gỡ nút thì không cần.
    var a11yConsent by remember { mutableStateOf(false) }
    fun openAccessibilityGated() {
        if (AccessibilityConsentPrefs.accepted(ctx)) { ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) } else { a11yConsent = true }
    }
    if (a11yConsent) AccessibilityConsentDialog(
        onAccept = { AccessibilityConsentPrefs.accept(ctx); a11yConsent = false; ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) },
        onCancel = { a11yConsent = false })
    Scaffold(floatingActionButton = {
        ExtendedFloatingActionButton(onClick = {
            // Mục mới KHÔNG được rơi vào thư mục CRM (bị xoá mỗi lần ☁ CRM) → về "default" nếu đang đứng trong thư mục CRM.
            val fid = (node?.folderId ?: node?.ids?.firstOrNull() ?: Store.folders.first().id)
            editing = Snippet("", fid, "", "", listOf(""))
        }) { Text("+ Thêm viết tắt") }
    }) { pad ->
        Column(Modifier.padding(pad).padding(horizontal = 12.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (!on) StartGuideCard(ctx, onOpenAccessibility = { openAccessibilityGated() })   // người mới: hướng dẫn 3 bước (tìm mục Viết Tắt, gỡ "Cài đặt bị hạn chế", gõ xong không bấm cách)
            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(
                containerColor = if (on) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.errorContainer)) {
                Row(Modifier.padding(start = 16.dp, top = 8.dp, bottom = 8.dp, end = 4.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(if (on) "● Viết tắt đang bật" else "○ Chưa bật dịch vụ Viết Tắt", style = MaterialTheme.typography.titleSmall)
                        Text(if (on) "Gõ viết tắt ở ô chat (gõ xong KHÔNG bấm cách) hoặc bấm nút tròn để lướt mẫu" else "Làm theo hướng dẫn phía trên để bật", style = MaterialTheme.typography.bodySmall)
                        if (status.isNotEmpty()) Text(status, style = MaterialTheme.typography.bodySmall, maxLines = 4, overflow = TextOverflow.Ellipsis)
                    }
                    if (!on) Button({ openAccessibilityGated() }) { Text("Bật") }
                    Box {
                        IconButton({ menu = true }) { Text("⋮", style = MaterialTheme.typography.titleLarge) }
                        DropdownMenu(menu, { menu = false }) {
                            DropdownMenuItem({ Text("☁ Cập nhật từ CRM") }, { menu = false; crm.detectName(); doSync() })
                            DropdownMenuItem({ Text("Xuất file") }, { menu = false; exporter.launch("viettat-backup.zip") })
                            DropdownMenuItem({ Text("Nhập file") }, { menu = false; importer.launch(arrayOf("application/json", "text/*", "*/*")) })
                            HorizontalDivider()
                            DropdownMenuItem({ Text(if (ScreenTranslateService.running) "🌐 Tắt dịch màn hình" else "🌐 Dịch màn hình") }, { menu = false; startTranslate() })
                            DropdownMenuItem({ Text(if (suggest) "💡 Gợi ý khi gõ: BẬT (bấm để tắt)" else "💡 Gợi ý khi gõ: TẮT (bấm để bật)") }, {
                                menu = false; suggest = !suggest; SuggestPrefs.set(ctx, suggest)
                                Toast.makeText(ctx, if (suggest) "Bật gợi ý: gõ chữ có trong từ khoá cũng hiện mẫu" else "Tắt gợi ý: phải gõ đúng viết tắt mới hiện mẫu", Toast.LENGTH_LONG).show()
                            })
                            DropdownMenuItem({ Text(if (quick) "🔘 Tắt nút nổi Viết Tắt" else "🔘 Bật nút nổi Viết Tắt") }, {
                                menu = false; quick = !quick; QuickBtnPrefs.set(ctx, quick)
                                Toast.makeText(ctx, if (quick) "Đã bật: ở ô chat sẽ có nút Viết Tắt, bấm để lướt mẫu" else "Đã tắt nút nổi", Toast.LENGTH_SHORT).show()
                            })
                            HorizontalDivider()
                            // Nút CRM thứ 2 (bám mép màn hình, bấm không có tác dụng) KHÔNG phải do app vẽ: đó là "Nút Trợ năng" nổi của Android gắn với dịch vụ Viết Tắt → chỉ gỡ được ở Cài đặt hệ thống.
                            DropdownMenuItem({ Text("🧹 Gỡ nút CRM nổi của hệ thống") }, {
                                menu = false
                                val detail = if (Build.VERSION.SDK_INT >= 31)
                                    Intent("android.settings.ACCESSIBILITY_DETAILS_SETTINGS").putExtra(Intent.EXTRA_COMPONENT_NAME, android.content.ComponentName(ctx, ExpanderService::class.java).flattenToString())
                                else Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)
                                Toast.makeText(ctx, "Ở trang này: bấm «Lối tắt» (Shortcut) rồi TẮT «Nút Trợ năng» cho Text Shortcut. Nếu không thấy: Cài đặt › Hỗ trợ tiếp cận › Nút Trợ năng › bỏ chọn Text Shortcut.", Toast.LENGTH_LONG).show()
                                runCatching { ctx.startActivity(detail) }.onFailure { ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }
                            })
                            DropdownMenuItem({ Text("🎁 Mã bốc thăm") }, { menu = false; lucky = true })
                            DropdownMenuItem({ Text("🩺 Kiểm tra gõ tắt") }, { menu = false; diag = true })
                            if (on) DropdownMenuItem({ Text("Mở cài đặt Trợ năng") }, { menu = false; ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) })
                        }
                    }
                }
            }
            LuckyQuickCard(crm, onMore = { lucky = true })   // 🎁 Mã bốc thăm hiện sẵn đầu tab (Duyên 17/12); "Chọn ngày / tên ›" mở hộp đầy đủ
            OutlinedTextField(q, { q = it }, Modifier.fillMaxWidth(), singleLine = true, shape = RoundedCornerShape(28.dp),
                placeholder = { Text("Tìm viết tắt, từ khoá, nội dung (gõ không dấu cũng được)") },
                trailingIcon = { if (q.isNotEmpty()) TextButton({ q = "" }) { Text("✕") } })
            val delId = node?.folderId
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                AssistChip({ pickFolder = true }, { Text("📁 " + (node?.key ?: "Tất cả") + " ▾", maxLines = 1, overflow = TextOverflow.Ellipsis) }, Modifier.weight(1f, fill = false))
                if (node != null) TextButton({ selKey = null }, contentPadding = PaddingValues(horizontal = 8.dp)) { Text("✕ Bỏ lọc") }
                Spacer(Modifier.weight(1f))
                Text("${shown.size} mục", style = MaterialTheme.typography.labelMedium)
                // Thao tác thư mục gom vào 1 menu (trước đây 2 nút chữ chiếm thêm 2 hàng khi chọn thư mục).
                Box {
                    IconButton({ folderMenu = true }) { Text("📂", style = MaterialTheme.typography.titleMedium) }
                    DropdownMenu(folderMenu, { folderMenu = false }) {
                        DropdownMenuItem({ Text("+ Thư mục mới") }, { folderMenu = false; newFolder = true })
                        // GOM CHUNG MỘT KHO (Duyên 12/12): đổi tên được MỌI thư mục (cả CRM, cả thư mục mẹ như "CRM"); đặt trùng tên thư mục khác = gom vào nhau.
                        if (node != null) DropdownMenuItem({ Text("✎ Đổi tên / gom thư mục này") }, { folderMenu = false; renameKey = node.key; renameText = node.key })
                        if (delId != null && delId != "default" && !Store.isCrm(delId)) DropdownMenuItem({ Text("Xoá thư mục này") }, {
                            folderMenu = false; Store.deleteFolder(delId); selKey = null; doSync()
                        })
                    }
                }
            }
            // Hàng chip cuộn ngang: sắp xếp + nút dịch màn hình (lộ ra ngoài, trước đây chỉ nằm trong menu ⋮ nên người dùng không thấy).
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(SnipUsageStore.sortRecent, { SnipUsageStore.setSortRecent(ctx, !SnipUsageStore.sortRecent) }, { Text("🕘 Gần dùng") })
                AssistChip({ startTranslate() }, { Text(if (ScreenTranslateService.running) "🌐 Tắt dịch" else "🌐 Dịch màn hình") })
            }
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
                    val isPinned = s.id in SnipUsageStore.pinned
                    val texts = copyableTexts(s)
                    Card(onClick = { editing = s }, Modifier.fillMaxWidth(),
                        colors = if (isPinned) CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.tertiaryContainer) else CardDefaults.cardColors()) {
                        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                                Text(s.abbr, style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                                if (crmItem) Text(if (Store.isPersonal(s.id)) "☁ CRM · ✎ cá nhân hoá" else "☁ CRM", style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                                // ★ Ghim: mẫu ghim luôn nằm đầu danh sách (tối đa SnipUsage.MAX_PINNED).
                                TextButton({
                                    if (!SnipUsageStore.togglePin(ctx, s.id)) Toast.makeText(ctx, "Đã ghim tối đa ${SnipUsage.MAX_PINNED} mẫu — bỏ ghim bớt rồi ghim tiếp", Toast.LENGTH_LONG).show()
                                }, contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)) { Text(if (isPinned) "★" else "☆", style = MaterialTheme.typography.titleMedium) }
                                // Chép nhanh (không cần mở hộp sửa) để dán vào ô chat; ký hiệu {tên}… giữ nguyên chữ. 1 nội dung → chép thẳng; nhiều nội dung → hỏi chép cái nào.
                                if (texts.isNotEmpty()) TextButton({
                                    if (texts.size == 1) doCopy(s, texts[0]) else copyChoose = s
                                }, contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)) { Text(if (texts.size > 1) "📋 Chép ▾" else "📋 Chép") }
                            }
                            if (s.keyword.isNotBlank()) Text(s.keyword, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            if (preview.isNotBlank()) Text(preview, style = MaterialTheme.typography.bodyLarge, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text("${s.options.size} nội dung" + (if (nImg > 0) " · 🖼 $nImg" else "") + (if (nAud > 0) " · 🎤 $nAud" else ""), style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
        }
    }
    if (trGuide) TranslateGuideDialog(
        onContinue = { TranslateGuidePrefs.markSeen(ctx); trGuide = false; startTranslate0() },
        onCancel = { trGuide = false })
    if (diag) DiagDialog { diag = false }
    if (lucky) LuckyDialog(crm) { lucky = false }
    copyChoose?.let { cs -> CopyChooserDialog(cs, onPick = { t -> doCopy(cs, t); copyChoose = null }, onDismiss = { copyChoose = null }) }
    editing?.let { SnippetDialog(it) { editing = null; doSync() } }
    if (pickFolder) FolderTreeDialog("Chọn thư mục", Store.folders, selKey, true,
        count = { n -> Store.snippets.count { it.folderId in n.ids } },
        canPick = { true },
        onPick = { n -> selKey = n?.key; pickFolder = false },
        onDismiss = { pickFolder = false })
    renameKey?.let { rk ->
        val rn = node?.takeIf { it.key == rk }
        AlertDialog(onDismissRequest = { renameKey = null }, title = { Text("Đổi tên / gom thư mục") },
            text = { OutlinedTextField(renameText, { renameText = it }, singleLine = true, label = { Text("Tên mới") },
                supportingText = { Text("Gõ trùng tên thư mục khác để GOM vào nhau (vd CRM › BH Bảo hành → Bảo hành). Để trống = đưa các thư mục con ra ngoài, bỏ cấp này. Thư mục con: Mẹ › Con. Đổi tên thư mục CRM chỉ áp dụng trên máy này.") }) },
            confirmButton = { TextButton({
                val nk = renameText.trim().trim('›', ' ')
                if (rn != null) Store.renameTree(rk, nk, rn.ids)
                selKey = nk.ifBlank { null }; renameKey = null; doSync()
            }) { Text("Lưu") } },
            dismissButton = { TextButton({ renameKey = null }) { Text("Huỷ") } })
    }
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

/** Hình thu nhỏ để XEM trong hộp sửa (giải mã giảm kích thước, tránh tràn bộ nhớ với ảnh lớn); null nếu tệp chưa có/hỏng. */
private fun thumb(path: String, target: Int = 480): androidx.compose.ui.graphics.ImageBitmap? = runCatching {
    val b = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(path, b)
    var sample = 1
    while (b.outWidth / (sample * 2) >= target && b.outHeight / (sample * 2) >= target) sample *= 2
    BitmapFactory.decodeFile(path, BitmapFactory.Options().apply { inSampleSize = sample })?.asImageBitmap()
}.getOrNull()

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun SnippetDialog(s: Snippet, onDone: () -> Unit) {
    val ctx = LocalContext.current
    // Mục lấy từ CRM (id "crm_…"): xem đủ nội dung + sửa thành BẢN CÁ NHÂN HOÁ chỉ trên máy này (Store.savePersonal); không xoá được; chuyển thư mục được (chỉ trên máy này).
    val crm = Store.isCrm(s.id)
    val personal = crm && Store.isPersonal(s.id)
    var player by remember { mutableStateOf<MediaPlayer?>(null) }
    var playing by remember { mutableStateOf("") }
    var abbr by remember { mutableStateOf(s.abbr) }
    var kw by remember { mutableStateOf(s.keyword) }
    var folder by remember { mutableStateOf(s.folderId) }
    var pickFolderDlg by remember { mutableStateOf(false) }
    val opts = remember { s.options.toMutableStateList() }
    var rec by remember { mutableStateOf<MediaRecorder?>(null) }
    var recName by remember { mutableStateOf("") }
    var sending by remember { mutableStateOf(false) }
    // ĐỀ XUẤT MỤC CHUNG (2026-12-14, như CRM web): mục MỚI hoặc mục CHUNG của team từ CRM → gửi đề xuất cho admin duyệt (cả team dùng). Mục riêng/cá nhân hoá không cần.
    val canPropose = s.id.isEmpty() || (crm && !personal && s.folderId.startsWith("crm_team"))

    fun copyIn(u: android.net.Uri, def: String): String {
        val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(ctx.contentResolver.getType(u)) ?: def
        val name = "${UUID.randomUUID()}.$ext"
        (ctx.contentResolver.openInputStream(u) ?: error("không mở được tệp")).use { i -> File(Store.mediaDir, name).outputStream().use { i.copyTo(it) } }
        return name
    }
    // NGUYÊN NHÂN GỐC (14/11/2026): trước đây dùng GetContent() = bộ chọn đúng 1 tệp/lần nên "+ Hình ảnh" không chọn được nhiều ảnh cùng lúc
    // (phải bấm lại từng ảnh một). GetMultipleContents() cho chọn nhiều; mỗi ảnh thành 1 lựa chọn [[img:..]] riêng, giữ đúng thứ tự đã chọn.
    // Một tệp lỗi (không đọc được) chỉ bỏ qua tệp đó, không làm mất các tệp còn lại.
    val pickImg = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia()) { us ->
        var bad = 0
        us.forEach { u -> runCatching { opts.add("[[img:${copyIn(u, "jpg")}]]") }.onFailure { bad++ } }
        if (bad > 0) Toast.makeText(ctx, "$bad ảnh không đọc được, đã bỏ qua", Toast.LENGTH_SHORT).show()
    }
    val pickAud = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { us ->
        var bad = 0
        us.forEach { u -> runCatching { opts.add("[[aud:${copyIn(u, "m4a")}]]") }.onFailure { bad++ } }
        if (bad > 0) Toast.makeText(ctx, "$bad tệp âm thanh không đọc được, đã bỏ qua", Toast.LENGTH_SHORT).show()
    }
    fun startRec() {
        val name = "${UUID.randomUUID()}.m4a"
        val r = if (Build.VERSION.SDK_INT >= 31) MediaRecorder(ctx) else @Suppress("DEPRECATION") MediaRecorder()
        runCatching {
            r.setAudioSource(MediaRecorder.AudioSource.MIC)
            r.setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
            r.setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
            r.setOutputFile(File(Store.mediaDir, name).absolutePath)
            r.prepare(); r.start()
            rec = r; recName = name
        }.onFailure { r.release(); Toast.makeText(ctx, "Không ghi âm được", Toast.LENGTH_SHORT).show() }
    }
    fun stopRec() {
        rec?.let { runCatching { it.stop() }; it.release() }
        rec = null; opts.add("[[aud:$recName]]")
    }
    val perm = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { if (it) startRec() }
    DisposableEffect(Unit) { onDispose { rec?.let { r -> runCatching { r.stop() }; r.release() } } }
    fun stopPlay() { player?.let { runCatching { it.stop() }; it.release() }; player = null; playing = "" }
    fun togglePlay(name: String) {
        val was = playing; stopPlay()
        if (was == name) return
        val f = File(Store.mediaDir, name)
        if (!f.exists()) { Toast.makeText(ctx, "Tệp ghi âm chưa có trên máy — bấm ⋮ › ☁ Cập nhật từ CRM", Toast.LENGTH_SHORT).show(); return }
        runCatching {
            val mp = MediaPlayer()
            mp.setDataSource(f.absolutePath); mp.setOnCompletionListener { playing = "" }; mp.prepare(); mp.start()
            player = mp; playing = name
        }.onFailure { Toast.makeText(ctx, "Không phát được tệp này", Toast.LENGTH_SHORT).show() }
    }
    DisposableEffect(Unit) { onDispose { player?.let { p -> runCatching { p.stop() }; p.release() } } }

    fun doPropose() {
        if (sending) return
        val a = abbr.trim()
        if (a.isEmpty() || a.any { it.isWhitespace() } || a.length > 30) { Toast.makeText(ctx, "Viết tắt phải là 1 từ (không khoảng trắng, tối đa 30 ký tự).", Toast.LENGTH_LONG).show(); return }
        val texts = opts.filter { it.isNotBlank() && kindOf(it) == null }
        if (texts.isEmpty()) { Toast.makeText(ctx, "Cần ít nhất 1 nội dung chữ để đề xuất (hình/ghi âm không gửi được).", Toast.LENGTH_LONG).show(); return }
        val fname = Store.folders.firstOrNull { it.id == folder }?.name.orEmpty()
        val nhom = if (folder == "default" || folder.startsWith("crm_")) "" else FolderTree.segs(fname).joinToString("/")
        val target = if (crm) s.id else ""
        val kwv = kw.trim()
        sending = true
        kotlin.concurrent.thread {
            val msg = Crm.propose(ctx, a, kwv, nhom, texts, target)
            android.os.Handler(android.os.Looper.getMainLooper()).post {
                sending = false
                if (msg.isEmpty()) { Toast.makeText(ctx, "📨 Đã gửi đề xuất \"" + a + "\" cho admin duyệt", Toast.LENGTH_LONG).show(); onDone() }
                else Toast.makeText(ctx, msg, Toast.LENGTH_LONG).show()
            }
        }
    }
    fun doSave() {
        if (rec != null) stopRec()
        var n = Snippet(s.id.ifEmpty { UUID.randomUUID().toString() }, folder, abbr.trim(), kw.trim(), opts.filter { it.isNotBlank() }.let { l -> l.filter { kindOf(it) == null } + l.filter { kindOf(it) == "img" } + l.filter { kindOf(it) == "aud" } }, System.currentTimeMillis())
        // GOM TRÙNG VIẾT TẮT (2026-12-02): mục MỚI trùng viết tắt có sẵn → tự đặt tuitien1, tuitien2… + gom vào thư mục tên từ gốc; từ gốc thêm vào từ khoá.
        if (s.id.isEmpty() && !crm && n.abbr.isNotEmpty() && Store.snippets.any { it.abbr.equals(n.abbr, true) }) {
            val base = Store.baseOf(n.abbr)
            val fid = if (n.folderId == "default") Store.folderFor(base) else n.folderId
            val kws = n.keyword.split(",").map { it.trim() }.filter { it.isNotEmpty() }
            n = n.copy(abbr = Store.nextAbbr(n.abbr), folderId = fid,
                keyword = if (base.length < 2 || kws.any { it.equals(base, true) }) n.keyword else (kws + base).joinToString(", "))
            if (fid != "default") for (i in Store.snippets.indices) {
                val x = Store.snippets[i]
                if (!Store.isCrm(x.id) && x.folderId == "default" && Store.baseOf(x.abbr).equals(base, true)) Store.snippets[i] = x.copy(folderId = fid, updatedAt = System.currentTimeMillis())
            }
            Toast.makeText(ctx, "Trùng viết tắt → lưu thành " + n.abbr + ", gom vào thư mục " + base, Toast.LENGTH_LONG).show()
        }
        if (n.abbr.isNotEmpty() && n.options.isNotEmpty()) {
            if (crm) { Store.savePersonal(n); if (n.folderId != s.folderId) Store.moveCrm(n.id, n.folderId) }   // mục CRM → bản cá nhân hoá (☁ CRM áp lại, không bị ghi đè) + nhớ thư mục đã chuyển
            else {
                val i = Store.snippets.indexOfFirst { it.id == n.id }
                if (i >= 0) Store.snippets[i] = n else Store.snippets += n
                Store.save()
            }
        }
        stopPlay()
        onDone()
    }
    // NGUYÊN NHÂN GỐC (Duyên 02/12/2026): hộp thoại là AlertDialog (khung nhỏ ~ 85% rộng, thân cuộn chung với nút thêm) nên (1) khi đã có nhiều ảnh thì
    // nút "+ Thêm hình ảnh"/"Ghi âm" nằm DƯỚI cả chục ảnh to, cuộn mãi mới thấy; (2) khung hẹp, khó nhìn. Nay là Dialog TOÀN MÀN HÌNH:
    // thanh trên cố định (tiêu đề + Đóng), thân cuộn, thanh dưới cố định (Xoá/Huỷ/Lưu); nút thêm ảnh/ghi âm nằm NGAY DƯỚI tiêu đề từng phần, trên danh sách.
    androidx.compose.ui.window.Dialog(onDismissRequest = onDone,
        properties = androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
    Surface(Modifier.fillMaxSize(), color = MaterialTheme.colorScheme.surface) {
    Column(Modifier.fillMaxSize().systemBarsPadding().imePadding()) {
        Row(Modifier.fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 8.dp, bottom = 4.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
            Text(if (s.id.isEmpty()) "Thêm viết tắt" else if (crm) "Mục từ CRM" else "Sửa viết tắt", style = MaterialTheme.typography.headlineSmall, modifier = Modifier.weight(1f))
            TextButton(onDone) { Text("Đóng") }
        }
        HorizontalDivider()
        Box(Modifier.weight(1f).fillMaxWidth()) {
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (crm) Text(if (personal) "✎ Đang dùng BẢN CÁ NHÂN HOÁ của bạn — chỉ áp dụng trên máy này, không đổi trên CRM."
                    else "☁ Mục lấy từ CRM. Bạn xem đủ nội dung và sửa được — bản sửa CHỈ áp dụng trên máy này (không đổi trên CRM, người khác không bị ảnh hưởng).",
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
                if (personal) OutlinedButton({
                    Store.restoreCrm(s.id)
                    Toast.makeText(ctx, "Đang lấy lại bản chung từ CRM…", Toast.LENGTH_SHORT).show()
                    onDone()   // App gọi lại ☁ CRM sau khi đóng hộp → bản chung quay lại
                }, Modifier.fillMaxWidth()) { Text("↩ Khôi phục bản chung từ CRM") }
                OutlinedTextField(abbr, { abbr = it }, singleLine = true, label = { Text("Viết tắt (vd: stk)") })
                OutlinedTextField(kw, { kw = it }, singleLine = true, label = { Text("Từ khoá (cách nhau dấu phẩy)") })
                // GOM CHUNG MỘT KHO (Duyên 12/12): mục CRM cũng chuyển được sang thư mục khác (chỉ trên máy này), mục tự tạo cũng lưu được vào thư mục CRM.
                OutlinedButton({ pickFolderDlg = true }, Modifier.fillMaxWidth()) {
                    Text("📁 " + (Store.folders.firstOrNull { it.id == folder }?.name ?: "Chung") + "  ▾", maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
                // NGUYÊN NHÂN GỐC (Duyên 16/11) "không thấy nút thêm tin nhắn" + "chữ lẫn hình khó xem": trước đây vẽ theo THỨ TỰ trong danh sách nên chữ/hình xen kẽ,
                // còn nút "+ Nội dung" nằm ở hàng nút CUỐI (cuộn ngang) sau cả chục hình. Nay chia 3 phần có tiêu đề + số lượng, nút thêm nằm ngay dưới từng phần, ô chữ có ✕.
                val textIdx = opts.indices.filter { kindOf(opts[it]) == null }
                val imgIdx = opts.indices.filter { kindOf(opts[it]) == "img" }
                val audIdx = opts.indices.filter { kindOf(opts[it]) == "aud" }

                @Composable
                fun mediaRow(i: Int, o: String) {
                    // XEM đủ: hình hiện thu nhỏ, ghi âm có nút ▶ Nghe.
                    val isImg = kindOf(o) == "img"
                    val mname = mediaNameOf(o)
                    val mf = File(Store.mediaDir, mname)
                    Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                        Row(verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                            Text(labelOf(o), Modifier.weight(1f))
                            if (!isImg && mf.exists()) TextButton({ togglePlay(mname) }) { Text(if (playing == mname) "■ Dừng" else "▶ Nghe") }
                            TextButton({ if (playing == mname) stopPlay(); opts.removeAt(i) }) { Text("✕") }
                        }
                        if (isImg) {
                            val bmp = remember(o) { thumb(mf.absolutePath) }
                            if (bmp != null) Image(bmp, null, Modifier.fillMaxWidth().heightIn(max = 360.dp), contentScale = ContentScale.Fit)
                            else Text("(hình chưa có trên máy — bấm ⋮ › ☁ Cập nhật từ CRM)", style = MaterialTheme.typography.bodySmall)
                        } else if (!mf.exists()) Text("(tệp ghi âm chưa có trên máy — bấm ⋮ › ☁ Cập nhật từ CRM)", style = MaterialTheme.typography.bodySmall)
                    }
                }

                Text("💬 Tin nhắn mẫu (${textIdx.size})", style = MaterialTheme.typography.titleSmall)
                textIdx.forEachIndexed { k, i ->
                    Row(verticalAlignment = androidx.compose.ui.Alignment.Top) {
                        OutlinedTextField(opts[i], { opts[i] = it }, label = { Text("Nội dung ${k + 1}") },
                            supportingText = { if (k == 0) Text("Biến: {ngày} {giờ} {thứ} {ngày mai} · {tên} = tên khách, tự lấy từ màn hình (hoặc gõ: viết tắt + tên) · {tên đầy đủ}") },
                            modifier = Modifier.weight(1f))
                        TextButton({ opts.removeAt(i) }) { Text("✕") }
                    }
                }
                OutlinedButton({ opts.add("") }, Modifier.fillMaxWidth()) { Text("+ Thêm tin nhắn mẫu") }

                Text("🖼 Hình ảnh (${imgIdx.size})", style = MaterialTheme.typography.titleSmall)
                OutlinedButton({ pickImg.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, Modifier.fillMaxWidth()) { Text("+ Thêm hình ảnh") }
                imgIdx.forEach { i -> mediaRow(i, opts[i]) }

                Text("🎤 Ghi âm / âm thanh (${audIdx.size})", style = MaterialTheme.typography.titleSmall)
                Row(Modifier.horizontalScroll(rememberScrollState())) {
                    TextButton({
                        if (rec != null) stopRec()
                        else if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) startRec()
                        else perm.launch(Manifest.permission.RECORD_AUDIO)
                    }) { Text(if (rec != null) "■ Dừng ghi" else "● Ghi âm") }
                    TextButton({ pickAud.launch("audio/*") }) { Text("+ File âm thanh") }
                }
                audIdx.forEach { i -> mediaRow(i, opts[i]) }
                Spacer(Modifier.height(24.dp))
            }
        }
        HorizontalDivider()
        Row(Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 8.dp), horizontalArrangement = Arrangement.End, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
            if (s.id.isNotEmpty() && !crm) TextButton({ Store.deleteSnippet(s.id); onDone() }) { Text("Xoá") }
            Spacer(Modifier.weight(1f))
            if (canPropose) TextButton({ doPropose() }, enabled = !sending) { Text(if (sending) "Đang gửi…" else "📨 Đề xuất") }
            TextButton(onDone) { Text("Huỷ") }
            Button({ doSave() }) { Text("Lưu") }
        }
    }
    }
    }
    if (pickFolderDlg) {
        val own = Store.folders.toList()   // MỌI thư mục (cả CRM): mục CRM chuyển được (Store.moveCrm), mục tự tạo vào thư mục CRM được giữ lại khi ☁ CRM
        val curName = own.firstOrNull { it.id == folder }?.name
        FolderTreeDialog("Lưu vào thư mục", own, curName?.let { FolderTree.segs(it).joinToString(FolderTree.SEP) }, false,
            count = { n -> Store.snippets.count { it.folderId in n.ids } },
            canPick = { it.folderId != null },
            onPick = { n -> n?.folderId?.let { folder = it }; pickFolderDlg = false },
            onDismiss = { pickFolderDlg = false })
    }
}

@Composable
fun CrmDialog(onDone: () -> Unit, onSave: () -> Unit) {
    // Viết tắt đã MẶC ĐỊNH nối sẵn với CRM (Crm.DEFAULT_URL / DEFAULT_WEB) nên hộp này chỉ còn hỏi Tên CS — không còn chữ "Kết nối" và 2 ô địa chỉ.
    // Địa chỉ đã lưu riêng trên máy (nếu từng đổi) vẫn được giữ nguyên: Lưu chỉ ghi "name", không đụng "url"/"web".
    val ctx = LocalContext.current
    val p = Crm.prefs(ctx)
    var name by remember { mutableStateOf(Crm.name(ctx)) }
    var mine by remember { mutableStateOf<List<String>?>(null) }   // "Đề xuất của tôi": null = chưa tải
    var mineErr by remember { mutableStateOf("") }
    var mineBusy by remember { mutableStateOf(false) }
    AlertDialog(onDismissRequest = onDone, title = { Text("Cập nhật viết tắt") },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text("Nhập đúng tên CS của bạn (giống tên trong CRM) để thấy cả mục viết tắt riêng của bạn. Mục chung của team luôn có.", style = MaterialTheme.typography.bodySmall)
                OutlinedTextField(name, { name = it }, singleLine = true, label = { Text("Tên CS của bạn") }, modifier = Modifier.fillMaxWidth())
                // 📨 ĐỀ XUẤT CỦA TÔI (2026-12-14): xem đề xuất mục chung đã gửi (nút 📨 Đề xuất ở form sửa/thêm) đang chờ / đã duyệt / bị từ chối.
                TextButton({
                    if (name.isBlank() || mineBusy) return@TextButton
                    mineBusy = true; mineErr = ""
                    val by = name.trim()
                    kotlin.concurrent.thread {
                        val (err, lines) = Crm.myProposals(ctx, by)
                        android.os.Handler(android.os.Looper.getMainLooper()).post { mineBusy = false; mineErr = err; mine = if (err.isEmpty()) lines else null }
                    }
                }, enabled = name.isNotBlank() && !mineBusy) { Text(if (mineBusy) "Đang tải…" else "📨 Đề xuất của tôi") }
                if (mineErr.isNotEmpty()) Text(mineErr, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.error)
                mine?.let { l ->
                    if (l.isEmpty()) Text("Chưa có đề xuất nào.", style = MaterialTheme.typography.bodySmall)
                    else l.forEach { Text(it, style = MaterialTheme.typography.bodySmall) }
                }
            }
        },
        confirmButton = {
            TextButton({
                if (name.isNotBlank()) { p.edit().putString("name", name.trim()).apply(); onSave() }
                onDone()
            }) { Text("Lưu & cập nhật") }
        },
        dismissButton = { TextButton(onDone) { Text("Huỷ") } })
}
