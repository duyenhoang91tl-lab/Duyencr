package com.duyen.vietat

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.widget.Toast
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.res.stringResource
import androidx.compose.ui.unit.dp
import com.google.android.gms.tasks.Task
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.nl.languageid.LanguageIdentification
import com.google.mlkit.nl.translate.Translation
import com.google.mlkit.nl.translate.Translator
import com.google.mlkit.nl.translate.TranslatorOptions
import kotlinx.coroutines.delay
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException
import kotlinx.coroutines.suspendCancellableCoroutine

/**
 * Tab "Gõ dịch" (Duyên 08/12/2026): gõ 1 câu → tự nhận ngôn ngữ → dịch sang ngôn ngữ chọn ở dropdown (như Google Dịch) → nút Sao chép kết quả.
 * Dịch bằng ML Kit Translate TRÊN MÁY (cùng thư viện với Dịch màn hình; lần đầu mỗi ngôn ngữ cần mạng tải gói ~30MB, sau đó dùng offline).
 * Ngôn ngữ đích được nhớ cho lần mở sau. Logic chọn (nhận diện/ trùng ngôn ngữ/ giới hạn) ở GoDichLogic.kt (có test JVM).
 */
private suspend fun <T> Task<T>.await(): T = suspendCancellableCoroutine { c ->
    addOnSuccessListener { c.resume(it) }
    addOnFailureListener { c.resumeWithException(it) }
    addOnCanceledListener { c.cancel() }
}

private fun copyText(ctx: Context, text: String) {
    (ctx.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager).setPrimaryClip(ClipData.newPlainText("VietTat", text))
    Toast.makeText(ctx, ctx.getString(R.string.gd_copied), Toast.LENGTH_SHORT).show()
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun GoDichScreen() {
    val ctx = LocalContext.current
    val prefs = remember { ctx.getSharedPreferences("godich", 0) }
    var input by remember { mutableStateOf("") }
    var target by remember { mutableStateOf(prefs.getString("target", GoDichLogic.DEFAULT_TARGET).orEmpty().ifEmpty { GoDichLogic.DEFAULT_TARGET }) }
    var menu by remember { mutableStateOf(false) }
    var result by remember { mutableStateOf("") }
    var info by remember { mutableStateOf("") }      // dòng trạng thái nhỏ: "Phát hiện: …", "Đang dịch…", lỗi
    var busy by remember { mutableStateOf(false) }
    val translators = remember { HashMap<String, Translator>() }
    DisposableEffect(Unit) { onDispose { translators.values.forEach { runCatching { it.close() } }; translators.clear() } }

    // Tự dịch khi ngừng gõ (hoặc đổi ngôn ngữ đích). LaunchedEffect huỷ lượt cũ khi gõ tiếp.
    LaunchedEffect(input, target) {
        if (input.isBlank()) { result = ""; info = ""; busy = false; return@LaunchedEffect }
        delay(GoDichLogic.DEBOUNCE_MS)
        busy = true; info = ctx.getString(R.string.gd_translating)
        try {
            val text = GoDichLogic.clip(input.trim())
            val det = LanguageIdentification.getClient().identifyLanguage(text).await()
            when (val p = GoDichLogic.plan(text, det, target)) {
                is GoDichLogic.Plan.Empty -> { result = ""; info = "" }
                is GoDichLogic.Plan.Unknown -> { result = ""; info = ctx.getString(R.string.gd_unknown) }
                is GoDichLogic.Plan.Same -> { result = text; info = ctx.getString(R.string.gd_same, GoDichLogic.displayName(p.code)) }
                is GoDichLogic.Plan.Translate -> {
                    val key = p.src + ">" + p.dst
                    val tr = translators.getOrPut(key) {
                        Translation.getClient(TranslatorOptions.Builder().setSourceLanguage(p.src).setTargetLanguage(p.dst).build())
                    }
                    info = ctx.getString(R.string.gd_downloading, GoDichLogic.displayName(p.src), GoDichLogic.displayName(p.dst))
                    tr.downloadModelIfNeeded(DownloadConditions.Builder().build()).await()
                    result = tr.translate(text).await()
                    info = ctx.getString(R.string.gd_detected, GoDichLogic.displayName(p.src))
                }
            }
        } catch (e: kotlinx.coroutines.CancellationException) { throw e
        } catch (e: Exception) { result = ""; info = ctx.getString(R.string.gd_fail, e.message ?: ctx.getString(R.string.gd_error)) }
        busy = false
    }

    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(12.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(stringResource(R.string.gd_title), style = MaterialTheme.typography.titleLarge)
        Box {
            OutlinedButton({ menu = true }, Modifier.fillMaxWidth()) { Text(stringResource(R.string.gd_translate_to, GoDichLogic.displayName(target))) }
            DropdownMenu(menu, { menu = false }) {
                GoDichLogic.LANGS.forEach { (code, _) ->
                    val name = GoDichLogic.displayName(code)
                    DropdownMenuItem({ Text(name + if (code == target) "  ✓" else "") }, {
                        menu = false; target = code; prefs.edit().putString("target", code).apply()
                    })
                }
            }
        }
        OutlinedTextField(input, { input = it }, Modifier.fillMaxWidth().heightIn(min = 120.dp), label = { Text(stringResource(R.string.gd_input_hint)) },
            trailingIcon = { if (input.isNotEmpty()) TextButton({ input = "" }) { Text("✕") } })
        if (info.isNotEmpty()) Text(info, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.secondaryContainer)) {
            Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Text(GoDichLogic.displayName(target), style = MaterialTheme.typography.labelLarge, modifier = Modifier.weight(1f))
                    if (busy) CircularProgressIndicator(Modifier.size(18.dp), strokeWidth = 2.dp)
                    TextButton({ copyText(ctx, result) }, enabled = result.isNotEmpty()) { Text(stringResource(R.string.gd_copy)) }
                }
                SelectionContainer { Text(result.ifEmpty { stringResource(R.string.gd_result_hint) }, style = MaterialTheme.typography.bodyLarge) }
            }
        }
    }
}
