package com.duyen.vietat

import android.graphics.BitmapFactory
import android.webkit.MimeTypeMap
import android.widget.Toast
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import java.io.File
import java.util.UUID

/** Màn quản lý combo cục bộ (toàn màn hình): danh sách → bấm để sửa / thêm mới. Dùng trong bảng chọn viết tắt qua nút 🎁. */
@Composable
fun ComboScreen(onDone: () -> Unit) {
    var editing by remember { mutableStateOf<Combo?>(null) }
    val cur = editing
    // Nút Back của máy: đang sửa → về danh sách; đang ở danh sách → đóng.
    Dialog(onDismissRequest = { if (editing != null) editing = null else onDone() },
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        Surface(Modifier.fillMaxSize()) {
            Column(Modifier.fillMaxSize().systemBarsPadding().imePadding().padding(horizontal = 16.dp, vertical = 8.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text("🎁 " + stringResource(R.string.combo_title), style = MaterialTheme.typography.headlineSmall, modifier = Modifier.weight(1f))
                    if (cur == null) TextButton(onDone) { Text(stringResource(R.string.close)) }
                }
                if (cur == null) ComboList { editing = it } else ComboEditor(cur) { editing = null }
            }
        }
    }
}

@Composable
private fun ComboList(onEdit: (Combo) -> Unit) {
    var q by remember { mutableStateOf("") }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Button({ onEdit(Combo(UUID.randomUUID().toString(), "", "", "", emptyList())) }, Modifier.fillMaxWidth()) { Text(stringResource(R.string.combo_add)) }
        if (ComboStore.combos.size > 3) OutlinedTextField(q, { q = it }, Modifier.fillMaxWidth(), singleLine = true, placeholder = { Text("🔍") })
        ComboStore.combos.filter { ComboOpts.matches(it, q) }.forEach { c ->
            Card(onClick = { onEdit(c) }, modifier = Modifier.fillMaxWidth()) {
                Column(Modifier.padding(12.dp)) {
                    Text(c.name, style = MaterialTheme.typography.titleMedium)
                    if (c.text.isNotBlank()) Text(c.text, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    if (c.images.isNotEmpty()) Text("🖼 ${c.images.size}", style = MaterialTheme.typography.labelSmall)
                }
            }
        }
    }
}

@Composable
private fun ComboEditor(c: Combo, onClose: () -> Unit) {
    val ctx = LocalContext.current
    var name by remember { mutableStateOf(c.name) }
    var text by remember { mutableStateOf(c.text) }
    var template by remember { mutableStateOf(c.template) }
    val images = remember { c.images.toMutableStateList() }
    var choosing by remember { mutableStateOf(false) }
    val exists = ComboStore.combos.any { it.id == c.id }
    val pick = rememberLauncherForActivityResult(ActivityResultContracts.PickMultipleVisualMedia()) { uris ->
        var bad = 0
        uris.forEach { u ->
            runCatching {
                val ext = MimeTypeMap.getSingleton().getExtensionFromMimeType(ctx.contentResolver.getType(u)) ?: "jpg"
                val file = "${ComboOpts.PREFIX}${UUID.randomUUID()}.$ext"
                (ctx.contentResolver.openInputStream(u) ?: error("open")).use { i -> File(Store.mediaDir, file).outputStream().use { i.copyTo(it) } }
                images.add(file)
            }.onFailure { bad++ }
        }
        if (bad > 0) Toast.makeText(ctx, ctx.getString(R.string.bad_images, bad), Toast.LENGTH_SHORT).show()
    }
    Column(Modifier.fillMaxSize()) {
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            OutlinedTextField(name, { name = it }, Modifier.fillMaxWidth(), singleLine = true, label = { Text(stringResource(R.string.combo_name)) })
            OutlinedTextField(text, { text = it }, Modifier.fillMaxWidth(), minLines = 3, label = { Text(stringResource(R.string.combo_text)) })
            OutlinedTextField(template, { template = it }, Modifier.fillMaxWidth(), minLines = 2, label = { Text(stringResource(R.string.combo_template)) })
            TextButton({ choosing = true }) { Text(stringResource(R.string.combo_from_snippet)) }
            OutlinedButton({ pick.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)) }, Modifier.fillMaxWidth()) { Text(stringResource(R.string.add_image)) }
            images.toList().forEach { file ->
                val bmp = remember(file) { thumbnail(File(Store.mediaDir, file)) }
                Row(verticalAlignment = Alignment.Top) {
                    if (bmp != null) Image(bmp, null, Modifier.weight(1f).heightIn(max = 240.dp), contentScale = ContentScale.Fit)
                    else Text(stringResource(R.string.img_missing), Modifier.weight(1f))
                    TextButton({ images.remove(file) }) { Text("✕") }
                }
            }
        }
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            // Xoá: Store.save() dọn luôn ảnh không còn ai dùng.
            if (exists) TextButton({ ComboStore.delete(c.id); Store.save(); onClose() }) { Text(stringResource(R.string.delete)) }
            Spacer(Modifier.weight(1f))
            TextButton(onClose) { Text(stringResource(R.string.cancel)) }
            Button(
                { ComboStore.upsert(Combo(c.id, name.trim(), text.trim(), template.trim(), images.toList(), System.currentTimeMillis())); Store.save(); onClose() },
                enabled = name.isNotBlank() && (text.isNotBlank() || template.isNotBlank() || images.isNotEmpty()),
            ) { Text(stringResource(R.string.save)) }
        }
    }
    if (choosing) AlertDialog(
        onDismissRequest = { choosing = false },
        confirmButton = { TextButton({ choosing = false }) { Text(stringResource(R.string.close)) } },
        title = { Text(stringResource(R.string.combo_from_snippet)) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState())) {
                Store.snippets.forEach { s ->
                    s.options.filter { kindOf(it) == null && it.isNotBlank() }.forEach { o ->
                        TextButton({ template = if (template.isBlank()) o else template + "\n" + o; choosing = false }, Modifier.fillMaxWidth()) {
                            Text(s.abbr + " · " + o, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.fillMaxWidth())
                        }
                    }
                }
            }
        },
    )
}

private fun thumbnail(f: File) = runCatching {
    val b = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    BitmapFactory.decodeFile(f.absolutePath, b)
    var s = 1
    while (b.outWidth / (s * 2) >= 480 && b.outHeight / (s * 2) >= 480) s *= 2
    BitmapFactory.decodeFile(f.absolutePath, BitmapFactory.Options().apply { inSampleSize = s })?.asImageBitmap()
}.getOrNull()
