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
import androidx.compose.foundation.clickable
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

/** Yêu cầu mở hộp sửa mẫu từ bảng chọn nổi (✏ sửa / ➕ thêm): id rỗng = thêm mới. App() nhận rồi xoá. */
object EditRequest {
    var pending by mutableStateOf<Pair<String, String>?>(null)   // (id mẫu cần sửa hoặc "", viết tắt điền sẵn khi thêm mới)
}

class MainActivity : ComponentActivity() {
    companion object { const val EXTRA_EDIT_ID = "edit_id"; const val EXTRA_EDIT_ABBR = "edit_abbr" }
    private lateinit var crm: CrmWeb
    // Ngôn ngữ giao diện do người dùng chọn (mặc định tiếng Anh) — xem LangPrefs.kt.
    override fun attachBaseContext(newBase: android.content.Context) { super.attachBaseContext(LangPrefs.wrap(newBase)) }
    private fun readEdit(i: Intent?) {
        if (i != null && i.hasExtra(EXTRA_EDIT_ID)) {
            EditRequest.pending = i.getStringExtra(EXTRA_EDIT_ID).orEmpty() to i.getStringExtra(EXTRA_EDIT_ABBR).orEmpty()
            i.removeExtra(EXTRA_EDIT_ID)
        }
    }
    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); setIntent(intent); readEdit(intent) }
    override fun onCreate(b: Bundle?) {
        super.onCreate(b); Store.init(this)
        crm = CrmWeb(this)
        readEdit(intent)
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
    LaunchedEffect(EditRequest.pending) { if (EditRequest.pending != null) tab = 1 }   // ✏/➕ từ bảng chọn nổi → sang tab Viết tắt
    // Thanh tab chỉ hiện khi đã kết nối web CRM (tab 0 = Web, tab 1 = Viết tắt). Chưa kết nối thì chỉ có màn Viết tắt, không cần thanh tab.
    Scaffold(bottomBar = {
        if (webOn) NavigationBar {
            NavigationBarItem(tab == 0, { tab = 0 }, { Text("🏠") }, label = { Text(stringResource(R.string.tab_web)) })
            NavigationBarItem(tab == 1, { tab = 1 }, { Text("⌨") }, label = { Text(stringResource(R.string.tab_shortcuts)) })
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
    val editReq = EditRequest.pending
    LaunchedEffect(editReq) {
        if (editReq != null) {
            editing = if (editReq.first.isEmpty()) Snippet("", "default", editReq.second, "", listOf(""))
                      else Store.snippets.firstOrNull { it.id == editReq.first }
            EditRequest.pending = null
        }
    }
    var quick by remember { mutableStateOf(QuickBtnPrefs.enabled(ctx)) }   // nút nổi
    var suggest by remember { mutableStateOf(SuggestPrefs.enabled(ctx)) }   // gợi ý theo từ khoá khi gõ
    var newFolder by remember { mutableStateOf(false) }
    var q by remember { mutableStateOf("") }
    var scope by remember { mutableStateOf(SnipFilter.SCOPE_ALL) }   // tìm ở: tất cả / nội dung / chủ đề / mã
    var status by remember { mutableStateOf("") }
    var menu by remember { mutableStateOf(false) }
    var diag by remember { mutableStateOf(false) }
    var showCombos by remember { mutableStateOf(false) }
    var on by remember { mutableStateOf(serviceOn(ctx)) }
    // Google Play: phải CÔNG BỐ NỔI BẬT + xin đồng ý trước khi đưa người dùng tới Cài đặt Trợ năng (lần đầu mở app tự hiện nếu chưa đồng ý và dịch vụ chưa bật).
    val appPrefs = ctx.getSharedPreferences("app", 0)
    var showDisc by remember { mutableStateOf(!appPrefs.getBoolean("a11yConsent", false) && !serviceOn(ctx)) }
    var showServer by remember { mutableStateOf(false) }
    var showLang by remember { mutableStateOf(false) }
    val askService: () -> Unit = {
        if (appPrefs.getBoolean("a11yConsent", false)) { ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) } else { showDisc = true }
    }
    // Đọc kho Viết tắt của CRM (chung + của tôi) — kết nối mặc định, không còn hộp cài đặt; tên CS tự lấy từ tài khoản đăng nhập CRM.
    val doSync = { thread { status = if (Crm.configured(ctx)) Crm.pull(ctx) else ctx.getString(R.string.srv_offline) }; Unit }
    LaunchedEffect(Unit) { SnipUsageStore.load(ctx); crm.detectName(); doSync() }
    LaunchedEffect(Unit) { while (true) { on = serviceOn(ctx); kotlinx.coroutines.delay(1500) } }
    val exporter = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("application/zip")) { u ->
        if (u != null) runCatching { ctx.contentResolver.openOutputStream(u)?.use { Store.exportZip(it) } }
            .onSuccess { Toast.makeText(ctx, ctx.getString(R.string.toast_exported), Toast.LENGTH_SHORT).show() }
    }
    val templater = rememberLauncherForActivityResult(ActivityResultContracts.CreateDocument("text/csv")) { u ->
        if (u != null) runCatching { ctx.contentResolver.openOutputStream(u)?.use { it.write(("\uFEFF" + Store.CSV_TEMPLATE).toByteArray()) } }
            .onSuccess { Toast.makeText(ctx, ctx.getString(R.string.toast_exported), Toast.LENGTH_SHORT).show() }
    }
    val importer = rememberLauncherForActivityResult(ActivityResultContracts.OpenDocument()) { u ->
        if (u != null) {
            val t = runCatching { ctx.contentResolver.openInputStream(u)?.use { it.readBytes() } }.getOrNull()
            val n = if (t == null) -1 else Store.importAny(t)
            Toast.makeText(ctx, if (n >= 0) ctx.getString(R.string.toast_imported, n) else ctx.getString(R.string.toast_bad_file), Toast.LENGTH_SHORT).show()
        }
    }

    // Thư mục mẹ/con dạng cây (xem FolderTree.kt): chọn mẹ = lọc cả con cháu.
    val node = selKey?.let { FolderTree.index(FolderTree.build(Store.folders))[it] }
    val selIds = node?.ids?.toSet()
    // Tìm NHIỀU TỪ, không phân biệt dấu/hoa thường (gõ "bao gia" ra "báo giá"); mẫu khớp VIẾT TẮT xếp lên đầu (SnipFilter.searchScore — đồng bộ với app CRM).
    val shown = Store.snippets.filter { selIds == null || it.folderId in selIds }
        .map { x -> x to SnipFilter.searchScore(x.abbr, x.keyword, x.options.filter { kindOf(it) == null }, q, scope) }
        .filter { it.second >= 0 }.sortedByDescending { it.second }.map { it.first }
        .let { base ->
            // GHIM luôn lên đầu; "🕘 Gần dùng" xếp theo lần dùng gần nhất (chỉ khi KHÔNG đang tìm — đang tìm thì giữ thứ tự khớp nhất). SnipUsage.order có test JVM.
            val rank = SnipUsage.order(base.map { it.id }, SnipUsageStore.pinned, SnipUsageStore.used, SnipUsageStore.sortRecent && q.isBlank())
                .withIndex().associate { it.value to it.index }
            base.sortedBy { rank[it.id] ?: Int.MAX_VALUE }
        }
    var copyChoose by remember { mutableStateOf<Snippet?>(null) }   // mẫu nhiều nội dung đang chọn nội dung để chép
    // Chép 1 nội dung ra bộ nhớ tạm (ký hiệu {tên}… giữ nguyên chữ) + ghi nhận "đã dùng" để xếp Gần dùng.
    val doCopy = { sn: Snippet, text: String ->
        (ctx.getSystemService(android.content.Context.CLIPBOARD_SERVICE) as android.content.ClipboardManager)
            .setPrimaryClip(android.content.ClipData.newPlainText("VietTat", text))
        SnipUsageStore.touch(ctx, sn.id)
        Toast.makeText(ctx, ctx.getString(R.string.copied_toast), Toast.LENGTH_SHORT).show()
    }
    Scaffold(floatingActionButton = {
        ExtendedFloatingActionButton(onClick = {
            // Mục mới KHÔNG được rơi vào thư mục CRM (bị xoá mỗi lần ☁ CRM) → về "default" nếu đang đứng trong thư mục CRM.
            val fid = (node?.folderId ?: node?.ids?.firstOrNull() ?: Store.folders.first().id).let { if (Store.isCrm(it)) "default" else it }
            editing = Snippet("", fid, "", "", listOf(""))
        }) { Text(stringResource(R.string.add_snippet)) }
    }) { pad ->
        Column(Modifier.padding(pad).padding(horizontal = 12.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(
                containerColor = if (on) MaterialTheme.colorScheme.secondaryContainer else MaterialTheme.colorScheme.errorContainer)) {
                Row(Modifier.padding(start = 16.dp, top = 8.dp, bottom = 8.dp, end = 4.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(if (on) stringResource(R.string.svc_on) else stringResource(R.string.svc_off), style = MaterialTheme.typography.titleSmall)
                        Text(if (on) stringResource(R.string.svc_on_hint) else stringResource(R.string.svc_off_hint), style = MaterialTheme.typography.bodySmall)
                        if (status.isNotEmpty()) Text(status, style = MaterialTheme.typography.bodySmall, maxLines = 4, overflow = TextOverflow.Ellipsis)
                    }
                    if (!on) Button({ askService() }) { Text(stringResource(R.string.enable)) }
                    Box {
                        IconButton({ menu = true }) { Text("⋮", style = MaterialTheme.typography.titleLarge) }
                        DropdownMenu(menu, { menu = false }) {
                            if (Crm.configured(ctx)) DropdownMenuItem({ Text(stringResource(R.string.menu_sync)) }, { menu = false; crm.detectName(); doSync() })
                            DropdownMenuItem({ Text(stringResource(if (quick) R.string.menu_quick_on else R.string.menu_quick_off)) }, {
                                menu = false; quick = !quick; QuickBtnPrefs.set(ctx, quick)
                            })
                            DropdownMenuItem({ Text(stringResource(if (suggest) R.string.menu_suggest_on else R.string.menu_suggest_off)) }, {
                                menu = false; suggest = !suggest; SuggestPrefs.set(ctx, suggest)
                            })
                            DropdownMenuItem({ Text("🎁 " + stringResource(R.string.combo_title)) }, { menu = false; showCombos = true })
                            DropdownMenuItem({ Text(stringResource(R.string.menu_export)) }, { menu = false; exporter.launch("viettat-backup.zip") })
                            DropdownMenuItem({ Text(stringResource(R.string.menu_template)) }, { menu = false; templater.launch("viettat-form-mau.csv") })
                            DropdownMenuItem({ Text(stringResource(R.string.menu_import)) }, { menu = false; importer.launch(arrayOf("application/json", "text/*", "*/*")) })
                            DropdownMenuItem({ Text(stringResource(R.string.menu_server)) }, { menu = false; showServer = true })
                            // Play yêu cầu người duyệt thấy được đường MỞ LẠI màn công bố (video khai báo Trợ năng: đồng ý, từ chối, và cách gọi lại).
                            DropdownMenuItem({ Text(stringResource(R.string.disc_title)) }, { menu = false; showDisc = true })
                            DropdownMenuItem({ Text(stringResource(R.string.menu_privacy)) }, { menu = false; runCatching { ctx.startActivity(Intent(Intent.ACTION_VIEW, android.net.Uri.parse(ctx.getString(R.string.privacy_url)))) } })
                            // Hộp chẩn đoán (tiếng Việt, cho nhà phát triển) chỉ hiện ở bản debug — bản phát hành trên Play không có.
                            if ((ctx.applicationInfo.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0) DropdownMenuItem({ Text("🩺 Diagnostics") }, { menu = false; diag = true })
                            DropdownMenuItem({ Text(stringResource(R.string.lang_menu)) }, { menu = false; showLang = true })
                            if (on) DropdownMenuItem({ Text(stringResource(R.string.menu_a11y)) }, { menu = false; ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) })
                        }
                    }
                }
            }
            if (!on) StartGuideCard(ctx, onOpenAccessibility = askService)   // hướng dẫn bật Trợ năng, qua hộp công bố nổi bật khi chưa đồng ý
            OutlinedTextField(q, { q = it }, Modifier.fillMaxWidth(), singleLine = true, shape = RoundedCornerShape(28.dp),
                placeholder = { Text(stringResource(R.string.search_hint)) },
                trailingIcon = { if (q.isNotEmpty()) TextButton({ q = "" }) { Text("✕") } })
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                items(listOf(SnipFilter.SCOPE_ALL to R.string.scope_all, SnipFilter.SCOPE_CONTENT to R.string.scope_content, SnipFilter.SCOPE_TOPIC to R.string.scope_topic, SnipFilter.SCOPE_CODE to R.string.scope_code)) { (v, r) ->
                    FilterChip(scope == v, { scope = v }, { Text(stringResource(r)) })
                }
            }
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                AssistChip({ pickFolder = true }, { Text("📁 " + (node?.key ?: stringResource(R.string.all_folders)) + " ▾", maxLines = 1, overflow = TextOverflow.Ellipsis) }, Modifier.weight(1f, fill = false))
                AssistChip({ newFolder = true }, { Text(stringResource(R.string.new_folder_chip)) })
                Spacer(Modifier.weight(1f))
                Text(stringResource(R.string.n_items, shown.size), style = MaterialTheme.typography.labelMedium)
            }
            // Hàng CHIP THƯ MỤC ở trên (như CRM): bấm 1 chip = lọc ngay; chọn thư mục mẹ thì hiện thêm hàng chip thư mục con.
            val tree = FolderTree.build(Store.folders)
            val rootNode = selKey?.let { k -> tree.firstOrNull { it.key == k.substringBefore(FolderTree.SEP) } }
            LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                item { FilterChip(selKey == null, { selKey = null }, { Text(stringResource(R.string.all_folders) + " (" + Store.snippets.size + ")") }) }
                items(tree) { t ->
                    FilterChip(rootNode === t, { selKey = t.key }, { Text(t.label + " (" + Store.snippets.count { x -> x.folderId in t.ids } + ")", maxLines = 1) })
                }
            }
            if (rootNode != null && rootNode.kids.isNotEmpty()) LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                item { FilterChip(selKey == rootNode.key, { selKey = rootNode.key }, { Text(stringResource(R.string.all_folders)) }) }
                items(rootNode.kids.values.toList()) { c ->
                    FilterChip(selKey != null && (selKey == c.key || selKey!!.startsWith(c.key + FolderTree.SEP)), { selKey = c.key },
                        { Text(c.label + " (" + Store.snippets.count { x -> x.folderId in c.ids } + ")", maxLines = 1) })
                }
            }
            // Chip sắp xếp "Gần dùng" (ghim ★ luôn lên đầu ở cả hai kiểu).
            Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                FilterChip(SnipUsageStore.sortRecent, { SnipUsageStore.setSortRecent(ctx, !SnipUsageStore.sortRecent) }, { Text(stringResource(R.string.sort_recent)) })
            }
            val delId = node?.folderId
            if (delId != null && delId != "default" && !Store.isCrm(delId)) TextButton({
                Store.deleteFolder(delId); selKey = null; doSync()
            }) { Text(stringResource(R.string.delete_folder)) }
            LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp), contentPadding = PaddingValues(bottom = 88.dp)) {
                if (shown.isEmpty()) item {
                    Box(Modifier.fillMaxWidth().padding(32.dp), contentAlignment = androidx.compose.ui.Alignment.Center) {
                        Text(if (q.isBlank()) stringResource(R.string.empty_folder) else stringResource(R.string.not_found, q), style = MaterialTheme.typography.bodyMedium)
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
                                if (crmItem) Text(if (Store.isPersonal(s.id)) stringResource(R.string.crm_personal) else stringResource(R.string.crm_label), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.primary)
                                // ★ Ghim: mẫu ghim luôn nằm đầu danh sách (tối đa SnipUsage.MAX_PINNED).
                                TextButton({
                                    if (!SnipUsageStore.togglePin(ctx, s.id)) Toast.makeText(ctx, ctx.getString(R.string.pin_max, SnipUsage.MAX_PINNED), Toast.LENGTH_LONG).show()
                                }, contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)) { Text(if (isPinned) "★" else "☆", style = MaterialTheme.typography.titleMedium) }
                                // Chép nhanh (không cần mở hộp sửa) để dán vào ô chat. 1 nội dung → chép thẳng; nhiều nội dung → hỏi chép cái nào.
                                if (texts.isNotEmpty()) TextButton({
                                    if (texts.size == 1) doCopy(s, texts[0]) else copyChoose = s
                                }, contentPadding = PaddingValues(horizontal = 8.dp, vertical = 0.dp)) { Text(stringResource(if (texts.size > 1) R.string.copy_btn_more else R.string.copy_btn)) }
                            }
                            if (s.keyword.isNotBlank()) Text(s.keyword, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            if (preview.isNotBlank()) Text(preview, style = MaterialTheme.typography.bodyMedium, maxLines = 2, overflow = TextOverflow.Ellipsis)
                            Text(stringResource(R.string.n_contents, s.options.size) + (if (nImg > 0) " · 🖼 $nImg" else "") + (if (nAud > 0) " · 🎤 $nAud" else ""), style = MaterialTheme.typography.labelSmall)
                        }
                    }
                }
            }
        }
    }
    copyChoose?.let { cs -> CopyChooserDialog(cs, onPick = { t -> doCopy(cs, t); copyChoose = null }, onDismiss = { copyChoose = null }) }
    if (showLang) {
        val cur = LangPrefs.code(ctx)
        AlertDialog(onDismissRequest = { showLang = false },
            title = { Text(stringResource(R.string.lang_title)) },
            text = {
                Column(Modifier.verticalScroll(rememberScrollState())) {
                    LangPrefs.LANGS.forEach { (code, name) ->
                        Row(Modifier.fillMaxWidth().clickable {
                            showLang = false
                            if (code != cur) { LangPrefs.set(ctx, code); (ctx as? android.app.Activity)?.recreate() }
                        }.padding(vertical = 10.dp), verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
                            RadioButton(code == cur, null)
                            Spacer(Modifier.width(12.dp))
                            Text(name, style = MaterialTheme.typography.bodyLarge)
                        }
                    }
                }
            },
            confirmButton = { TextButton({ showLang = false }) { Text(stringResource(R.string.close)) } })
    }
    if (diag) DiagDialog { diag = false }
    if (showCombos) ComboScreen { showCombos = false }
    if (showDisc) A11yDisclosure(
        onAgree = { appPrefs.edit().putBoolean("a11yConsent", true).apply(); showDisc = false; ctx.startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) },
        onDecline = { showDisc = false; Toast.makeText(ctx, ctx.getString(R.string.disc_declined), Toast.LENGTH_LONG).show() })
    if (showServer) ServerDialog(onDone = { showServer = false }, onSaved = { showServer = false; onServerSaved(); doSync() })
    editing?.let { SnippetDialog(it) { editing = null; doSync() } }
    if (pickFolder) FolderTreeDialog(stringResource(R.string.pick_folder), Store.folders, selKey, true,
        count = { n -> Store.snippets.count { it.folderId in n.ids } },
        canPick = { true },
        onPick = { n -> selKey = n?.key; pickFolder = false },
        onDismiss = { pickFolder = false })
    if (newFolder) {
        // Thư mục con: gõ "Mẹ › Con" (đang đứng trong 1 thư mục tự tạo thì điền sẵn tên mẹ). Cây dựng từ tên nên không đổi dữ liệu/đồng bộ.
        var name by remember { mutableStateOf(if (node != null && !node.key.startsWith("☁")) node.key + " › " else "") }
        AlertDialog(onDismissRequest = { newFolder = false }, title = { Text(stringResource(R.string.folder_new_title)) },
            text = { OutlinedTextField(name, { name = it }, singleLine = true, label = { Text(stringResource(R.string.folder_name_label)) },
                supportingText = { Text(stringResource(R.string.folder_sub_hint)) }) },
            confirmButton = { TextButton({
                val nm = name.trim().trimEnd('›', ' ')
                if (nm.isNotBlank()) { Store.folders += Folder(UUID.randomUUID().toString(), nm, System.currentTimeMillis()); Store.save() }
                newFolder = false; doSync()
            }) { Text(stringResource(R.string.create)) } })
    }
}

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
    // Mục lấy từ CRM (id "crm_…"): xem đủ nội dung + sửa thành BẢN CÁ NHÂN HOÁ chỉ trên máy này (Store.savePersonal); không xoá được, không đổi thư mục.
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
        if (bad > 0) Toast.makeText(ctx, ctx.getString(R.string.bad_images, bad), Toast.LENGTH_SHORT).show()
    }
    // Ảnh từ link Google Drive (tệp phải chia sẻ "Bất kỳ ai có liên kết"): lấy id tệp rồi tải qua uc?export=download về Store.mediaDir.
    var driveDlg by remember { mutableStateOf(false) }
    var driveLink by remember { mutableStateOf("") }
    var driveBusy by remember { mutableStateOf(false) }
    fun driveId(l: String): String? =
        Regex("/d/([A-Za-z0-9_-]{10,})").find(l)?.groupValues?.get(1) ?: Regex("[?&]id=([A-Za-z0-9_-]{10,})").find(l)?.groupValues?.get(1)
    fun fetchDrive(link: String) {
        val id = driveId(link.trim())
        if (id == null) { Toast.makeText(ctx, ctx.getString(R.string.drive_bad_link), Toast.LENGTH_LONG).show(); return }
        driveBusy = true
        thread {
            val name = runCatching {
                val c = java.net.URL("https://drive.google.com/uc?export=download&id=$id").openConnection() as java.net.HttpURLConnection
                c.connectTimeout = 15000; c.readTimeout = 30000; c.instanceFollowRedirects = true
                if (c.responseCode != 200) error("http ${c.responseCode}")
                val mime = (c.contentType ?: "").substringBefore(';').trim().lowercase()
                if (!mime.startsWith("image/")) error("not image")
                val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(mime) ?: "jpg"
                val n = "${UUID.randomUUID()}.$ext"
                c.inputStream.use { i -> File(Store.mediaDir, n).outputStream().use { o -> i.copyTo(o) } }
                n
            }.getOrNull()
            android.os.Handler(android.os.Looper.getMainLooper()).post {
                driveBusy = false
                if (name != null) { opts.add("[[img:$name]]"); driveDlg = false; driveLink = "" }
                else Toast.makeText(ctx, ctx.getString(R.string.drive_fail), Toast.LENGTH_LONG).show()
            }
        }
    }
    if (driveDlg) AlertDialog(
        onDismissRequest = { if (!driveBusy) driveDlg = false },
        title = { Text(stringResource(R.string.add_image_drive)) },
        text = { OutlinedTextField(driveLink, { driveLink = it }, singleLine = true, enabled = !driveBusy, placeholder = { Text("https://drive.google.com/file/d/…") }, supportingText = { Text(stringResource(R.string.drive_hint)) }) },
        confirmButton = { TextButton({ fetchDrive(driveLink) }, enabled = !driveBusy && driveLink.isNotBlank()) { Text(if (driveBusy) "…" else stringResource(R.string.save)) } },
        dismissButton = { TextButton({ driveDlg = false }, enabled = !driveBusy) { Text(stringResource(R.string.cancel)) } }
    )
    val pickAud = rememberLauncherForActivityResult(ActivityResultContracts.GetMultipleContents()) { us ->
        var bad = 0
        us.forEach { u -> runCatching { opts.add("[[aud:${copyIn(u, "m4a")}]]") }.onFailure { bad++ } }
        if (bad > 0) Toast.makeText(ctx, ctx.getString(R.string.bad_audio, bad), Toast.LENGTH_SHORT).show()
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
        }.onFailure { r.release(); Toast.makeText(ctx, ctx.getString(R.string.rec_fail), Toast.LENGTH_SHORT).show() }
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
        if (!f.exists()) { Toast.makeText(ctx, ctx.getString(R.string.rec_missing), Toast.LENGTH_SHORT).show(); return }
        runCatching {
            val mp = MediaPlayer()
            mp.setDataSource(f.absolutePath); mp.setOnCompletionListener { playing = "" }; mp.prepare(); mp.start()
            player = mp; playing = name
        }.onFailure { Toast.makeText(ctx, ctx.getString(R.string.play_fail), Toast.LENGTH_SHORT).show() }
    }
    DisposableEffect(Unit) { onDispose { player?.let { p -> runCatching { p.stop() }; p.release() } } }

    fun doSave() {
        if (rec != null) stopRec()
        val n = Snippet(s.id.ifEmpty { UUID.randomUUID().toString() }, folder, abbr.trim(), kw.trim(), opts.filter { it.isNotBlank() }.let { l -> l.filter { kindOf(it) == null } + l.filter { kindOf(it) == "img" } + l.filter { kindOf(it) == "aud" } }, System.currentTimeMillis())
        if (n.abbr.isNotEmpty() && n.options.isNotEmpty()) {
            if (crm) Store.savePersonal(n)   // mục CRM → bản cá nhân hoá (☁ CRM áp lại, không bị ghi đè)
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
            Text(if (s.id.isEmpty()) stringResource(R.string.snip_add_title) else if (crm) stringResource(R.string.snip_server_title) else stringResource(R.string.snip_edit_title), style = MaterialTheme.typography.headlineSmall, modifier = Modifier.weight(1f))
            TextButton(onDone) { Text(stringResource(R.string.close)) }
            // Nút Lưu cũng đặt ở thanh TRÊN: trên một số máy (cử chỉ điều hướng) cửa sổ Dialog toàn màn hình bị tràn xuống dưới thanh điều hướng nên thanh dưới bị cắt mất nút Lưu.
            Button({ doSave() }) { Text(stringResource(R.string.save)) }
        }
        HorizontalDivider()
        Box(Modifier.weight(1f).fillMaxWidth()) {
            Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(horizontal = 20.dp, vertical = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (crm) Text(if (personal) stringResource(R.string.notice_personal)
                    else stringResource(R.string.notice_server),
                    style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.primary)
                if (personal) OutlinedButton({
                    Store.restoreCrm(s.id)
                    Toast.makeText(ctx, ctx.getString(R.string.restoring), Toast.LENGTH_SHORT).show()
                    onDone()   // App gọi lại ☁ CRM sau khi đóng hộp → bản chung quay lại
                }, Modifier.fillMaxWidth()) { Text(stringResource(R.string.restore_btn)) }
                OutlinedTextField(abbr, { abbr = it }, singleLine = true, label = { Text(stringResource(R.string.abbr_label)) })
                OutlinedTextField(kw, { kw = it }, singleLine = true, label = { Text(stringResource(R.string.kw_label)) })
                // Chủ đề nhanh: bấm 1 chủ đề đã có để dùng lại (gõ tên mới = tạo chủ đề mới ngay)
                val topics = remember(kw) { SnipFilter.topicSuggestions(Store.snippets.map { it.keyword }, kw) }
                if (topics.isNotEmpty()) LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    items(topics) { tp -> SuggestionChip({ kw = tp }, { Text(tp, maxLines = 1, overflow = TextOverflow.Ellipsis) }) }
                }
                if (crm) Text("📁 " + (Store.folders.firstOrNull { it.id == folder }?.name ?: "☁"), style = MaterialTheme.typography.bodySmall)
                else OutlinedButton({ pickFolderDlg = true }, Modifier.fillMaxWidth()) {
                    Text("📁 " + (Store.folders.firstOrNull { it.id == folder }?.name ?: stringResource(R.string.folder_default)) + "  ▾", maxLines = 1, overflow = TextOverflow.Ellipsis)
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
                            Text(when (kindOf(o)) { "img" -> stringResource(R.string.kind_img); "aud" -> stringResource(R.string.kind_aud); else -> o }, Modifier.weight(1f))
                            if (!isImg && mf.exists()) TextButton({ togglePlay(mname) }) { Text(if (playing == mname) stringResource(R.string.stop) else stringResource(R.string.listen)) }
                            TextButton({ if (playing == mname) stopPlay(); opts.removeAt(i) }) { Text("✕") }
                        }
                        if (isImg) {
                            val bmp = remember(o) { thumb(mf.absolutePath) }
                            if (bmp != null) Image(bmp, null, Modifier.fillMaxWidth().heightIn(max = 360.dp), contentScale = ContentScale.Fit)
                            else Text(stringResource(R.string.img_missing), style = MaterialTheme.typography.bodySmall)
                        } else if (!mf.exists()) Text(stringResource(R.string.aud_missing), style = MaterialTheme.typography.bodySmall)
                    }
                }

                Text(stringResource(R.string.msgs_title, textIdx.size), style = MaterialTheme.typography.titleSmall)
                textIdx.forEachIndexed { k, i ->
                    Row(verticalAlignment = androidx.compose.ui.Alignment.Top) {
                        OutlinedTextField(opts[i], { opts[i] = it }, label = { Text(stringResource(R.string.content_n, k + 1)) },
                            supportingText = { if (k == 0) Text(stringResource(R.string.vars_hint)) },
                            modifier = Modifier.weight(1f))
                        TextButton({ opts.removeAt(i) }) { Text("✕") }
                    }
                }
                OutlinedButton({ opts.add("") }, Modifier.fillMaxWidth()) { Text(stringResource(R.string.add_msg)) }

                Text(stringResource(R.string.images_title, imgIdx.size), style = MaterialTheme.typography.titleSmall)
                OutlinedButton({ pickImg.launch(androidx.activity.result.PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, Modifier.fillMaxWidth()) { Text(stringResource(R.string.add_image)) }
                OutlinedButton({ driveDlg = true }, Modifier.fillMaxWidth()) { Text(stringResource(R.string.add_image_drive)) }
                imgIdx.forEach { i -> mediaRow(i, opts[i]) }

                Text(stringResource(R.string.audio_title, audIdx.size), style = MaterialTheme.typography.titleSmall)
                Row(Modifier.horizontalScroll(rememberScrollState())) {
                    TextButton({
                        if (rec != null) stopRec()
                        else if (ContextCompat.checkSelfPermission(ctx, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) startRec()
                        else perm.launch(Manifest.permission.RECORD_AUDIO)
                    }) { Text(if (rec != null) stringResource(R.string.rec_stop) else stringResource(R.string.rec_start)) }
                    TextButton({ pickAud.launch("audio/*") }) { Text(stringResource(R.string.add_audio)) }
                }
                audIdx.forEach { i -> mediaRow(i, opts[i]) }
                Spacer(Modifier.height(24.dp))
            }
        }
        HorizontalDivider()
        Row(Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, top = 8.dp, bottom = 8.dp).navigationBarsPadding().padding(bottom = 24.dp), horizontalArrangement = Arrangement.End, verticalAlignment = androidx.compose.ui.Alignment.CenterVertically) {
            if (s.id.isNotEmpty() && !crm) TextButton({ Store.deleteSnippet(s.id); onDone() }) { Text(stringResource(R.string.delete)) }
            Spacer(Modifier.weight(1f))
            TextButton(onDone) { Text(stringResource(R.string.cancel)) }
            Button({ doSave() }) { Text(stringResource(R.string.save)) }
        }
    }
    }
    }
    if (pickFolderDlg) {
        val own = Store.folders.filter { !Store.isCrm(it.id) }   // mục tự tạo không được lưu vào thư mục CRM (bị ghi đè khi ☁ CRM)
        val curName = own.firstOrNull { it.id == folder }?.name
        FolderTreeDialog(stringResource(R.string.save_to_folder), own, curName?.let { FolderTree.segs(it).joinToString(FolderTree.SEP) }, false,
            count = { n -> Store.snippets.count { it.folderId in n.ids } },
            canPick = { it.folderId != null },
            onPick = { n -> n?.folderId?.let { folder = it }; pickFolderDlg = false },
            onDismiss = { pickFolderDlg = false })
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
