package com.duyen.vietat

import android.content.Context
import androidx.compose.runtime.mutableStateListOf
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.OutputStream
import java.util.zip.ZipEntry
import java.util.zip.ZipInputStream
import java.util.zip.ZipOutputStream
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Locale
import java.util.UUID

data class Folder(val id: String, val name: String, val updatedAt: Long = 0)
data class Snippet(val id: String, val folderId: String, val abbr: String, val keyword: String, val options: List<String>, val updatedAt: Long = 0)

/** Nội dung dạng media được lưu trong chuỗi: [[img:tên_file]] hoặc [[aud:tên_file]] */
fun kindOf(o: String): String? = when {
    o.startsWith("[[img:") && o.endsWith("]]") -> "img"
    o.startsWith("[[aud:") && o.endsWith("]]") -> "aud"
    else -> null
}
fun mediaNameOf(o: String) = o.substring(6, o.length - 2)
/** Biến chèn tên khách có trong nội dung không: {tên} (vi) hoặc {name} / {full name} (các ngôn ngữ khác). */
fun hasNameToken(o: String) = o.contains("{tên") || o.contains("{name") || o.contains("{full name")

object Store {
    val mediaDir: File get() = File(file!!.parentFile, "media").also { it.mkdirs() }

    val folders = mutableStateListOf<Folder>()
    val snippets = mutableStateListOf<Snippet>()
    private var file: File? = null

    fun init(c: Context) {
        if (file != null) return
        ComboStore.init(c.filesDir)   // TRƯỚC mọi lần save(): cleanup() cần biết ảnh nào thuộc combo
        file = File(c.filesDir, "data.json")
        val firstRun = !file!!.exists()   // lần đầu cài: chưa có data.json → nạp vài mục MẪU để người dùng mới thấy ngay cách dùng (bản độc lập không có kho CRM để tải về)
        runCatching { parse(file!!.readText(), true) }
        if (folders.isEmpty()) { folders += Folder("default", defaultFolderName(), 1); if (firstRun) snippets += samples(); save() }
    }

    /** Tên thư mục mặc định theo ngôn ngữ máy khi cài lần đầu (id vẫn là "default"). vi giữ "Chung" như bản gốc. */
    internal fun defaultFolderName(lang: String = Locale.getDefault().language) = when (lang) {
        "vi" -> "Chung"; "es" -> "General"; "pt" -> "Geral"; "fr" -> "Général"; "de" -> "Allgemein"; "ja" -> "共通"; "in", "id" -> "Umum"; else -> "General"
    }

    /** Mục mẫu theo ngôn ngữ máy (vi, es, pt, fr, de, ja, id; còn lại = English). Người dùng sửa/xoá tuỳ ý.
     *  Biến: vi {tên} {ngày} {giờ} {thứ} {ngày mai} · ngôn ngữ khác {name} {date} {time} {weekday} {tomorrow} {full name} (cả hai bộ đều dùng được ở mọi ngôn ngữ). */
    internal fun samples(lang: String = Locale.getDefault().language): List<Snippet> {
        val t = System.currentTimeMillis()
        fun L(vararg x: Triple<String, String, String>) = x.mapIndexed { i, (a, k, o) -> Snippet("sample_${i + 1}", "default", a, k, listOf(o), t) }
        return when (lang) {
            "vi" -> L(Triple("ch", "chào hỏi", "Chào {tên} 😊 Mình có thể giúp gì cho bạn ạ?"),
                Triple("cn", "cảm ơn", "Cảm ơn {tên} nhiều nhé! Chúc bạn một ngày tốt lành 🌷"),
                Triple("dc", "đợi chút", "Bạn chờ mình một chút nhé, mình kiểm tra rồi báo lại ngay ạ."))
            "es" -> L(Triple("hola", "saludo", "¡Hola {name}! ¿En qué puedo ayudarte hoy? 😊"),
                Triple("gr", "gracias", "¡Gracias {name}! Que tengas un excelente día 🌷"),
                Triple("esp", "espera un momento", "Un momento, por favor: lo reviso y te respondo enseguida."))
            "pt" -> L(Triple("oi", "saudação", "Olá {name}! Como posso ajudar você hoje? 😊"),
                Triple("obg", "obrigado", "Obrigado, {name}! Tenha um ótimo dia 🌷"),
                Triple("um", "um momento", "Um momento, por favor — vou verificar e já retorno."))
            "fr" -> L(Triple("bj", "bonjour salutation", "Bonjour {name} ! Comment puis-je vous aider aujourd'hui ? 😊"),
                Triple("mrc", "merci", "Merci {name} ! Excellente journée 🌷"),
                Triple("att", "un instant", "Un instant, s'il vous plaît — je vérifie et je reviens vers vous tout de suite."))
            "de" -> L(Triple("hal", "hallo begrüßung", "Hallo {name}! Wie kann ich Ihnen heute helfen? 😊"),
                Triple("dk", "danke", "Vielen Dank, {name}! Einen schönen Tag noch 🌷"),
                Triple("mom", "einen moment", "Einen Moment bitte – ich prüfe das kurz und melde mich sofort zurück."))
            "ja" -> L(Triple("konnichiwa", "挨拶", "{name}さん、こんにちは！本日はどのようなご用件でしょうか？😊"),
                Triple("arigato", "お礼 ありがとう", "{name}さん、ありがとうございます！良い一日をお過ごしください 🌷"),
                Triple("shoshou", "少々お待ちください", "少々お待ちください。確認してすぐにご連絡いたします。"))
            "in", "id" -> L(Triple("hai", "sapaan halo", "Halo {name}! Ada yang bisa saya bantu hari ini? 😊"),
                Triple("tks", "terima kasih", "Terima kasih {name}! Semoga harimu menyenangkan 🌷"),
                Triple("tgg", "tunggu sebentar", "Mohon tunggu sebentar ya — saya cek dulu lalu segera kabari."))
            else -> L(Triple("hi", "hello greeting", "Hello {name}! How can I help you today? 😊"),
                Triple("ty", "thanks thank you", "Thank you {name}! Have a great day 🌷"),
                Triple("wait", "one moment", "One moment please — let me check and get right back to you."))
        }
    }

    private fun parse(text: String, local: Boolean = false): Int {
        val o = JSONObject(text); var n = 0
        o.getJSONArray("folders").let { a ->
            for (i in 0 until a.length()) a.getJSONObject(i).let { j ->
                if (folders.none { it.id == j.getString("id") }) folders += Folder(j.getString("id"), j.getString("name"), j.optLong("updatedAt", 1))
            }
        }
        o.getJSONArray("snippets").let { a ->
            for (i in 0 until a.length()) a.getJSONObject(i).let { j ->
                val oa = j.getJSONArray("options")
                val sn = Snippet(j.getString("id"), j.getString("folderId"), j.getString("abbr"),
                    j.getString("keyword"), (0 until oa.length()).map { oa.getString(it) }, j.optLong("updatedAt", 1))
                val k = snippets.indexOfFirst { it.id == sn.id }
                if (k >= 0) snippets[k] = sn else snippets += sn
                n++
            }
        }
        if (local) o.optJSONArray("tombstones")?.let { a ->
            for (i in 0 until a.length()) a.getJSONObject(i).let { tomb[it.getString("id")] = it.getString("kind") to it.getLong("ts") }
        }
        if (local) o.optJSONArray("overrides")?.let { a ->
            for (i in 0 until a.length()) {
                val j = a.getJSONObject(i)
                val oa = j.optJSONArray("options") ?: continue
                overrides[j.getString("id")] = Snippet(j.getString("id"), j.optString("folderId"), j.getString("abbr"), j.optString("keyword"),
                    (0 until oa.length()).map { oa.getString(it) }, j.optLong("updatedAt", 1))
            }
        }
        return n
    }

    fun toJson(): String {
        val o = JSONObject()
        o.put("folders", JSONArray().also { a -> folders.forEach { a.put(JSONObject().put("id", it.id).put("name", it.name).put("updatedAt", it.updatedAt)) } })
        o.put("snippets", JSONArray().also { a ->
            snippets.forEach {
                a.put(JSONObject().put("id", it.id).put("folderId", it.folderId).put("abbr", it.abbr)
                    .put("keyword", it.keyword).put("options", JSONArray(it.options)).put("updatedAt", it.updatedAt))
            }
        })
        o.put("tombstones", JSONArray().also { a -> tomb.forEach { (id, v) -> a.put(JSONObject().put("id", id).put("kind", v.first).put("ts", v.second)) } })
        o.put("overrides", JSONArray().also { a ->
            overrides.values.forEach {
                a.put(JSONObject().put("id", it.id).put("folderId", it.folderId).put("abbr", it.abbr)
                    .put("keyword", it.keyword).put("options", JSONArray(it.options)).put("updatedAt", it.updatedAt))
            }
        })
        return o.toString(2)
    }

    /** Nhập từ file JSON, trả về số mục đã nhập (-1 nếu lỗi). */
    fun importJson(text: String): Int = runCatching { parse(text).also { save() } }.getOrDefault(-1)

    val tomb = mutableMapOf<String, Pair<String, Long>>()

    /**
     * BẢN CÁ NHÂN HOÁ của mục CRM (Duyên yêu cầu 2026-11-15): mục lấy từ CRM (id "crm_…") bấm vào xem được ĐỦ nội dung và sửa được — bản sửa chỉ áp dụng cho
     * app trên máy này (không đổi trên CRM, không ảnh hưởng người khác). Lưu riêng theo id mục CRM và ÁP LẠI mỗi lần ☁ CRM (replaceCrm xoá-rồi-nạp lại
     * toàn bộ mục CRM nên nếu không lưu riêng thì bản sửa mất ngay lần cập nhật sau).
     */
    val overrides = mutableMapOf<String, Snippet>()
    /** Số bản cá nhân hoá mà CRM đã XOÁ mục gốc ở lần ☁ CRM gần nhất → đã giữ lại thành mục riêng (Crm.pull đọc để báo cho người dùng). */
    @Volatile var orphaned = 0

    fun isPersonal(id: String) = overrides.containsKey(id)

    /** Lưu bản cá nhân hoá của mục CRM `n` (n.id = "crm_…"): cập nhật ngay trong danh sách + nhớ để ☁ CRM không ghi đè. */
    @Synchronized
    fun savePersonal(n: Snippet) {
        overrides[n.id] = n
        val i = snippets.indexOfFirst { it.id == n.id }
        if (i >= 0) snippets[i] = n else snippets += n
        save()
    }

    /** Bỏ bản cá nhân hoá. Nội dung chung gốc quay lại ở lần ☁ CRM kế tiếp (gọi pull ngay sau khi gọi hàm này). */
    @Synchronized
    fun restoreCrm(id: String) { overrides.remove(id); save() }

    fun deleteSnippet(id: String) {
        snippets.removeAll { it.id == id }; tomb[id] = "snippet" to System.currentTimeMillis(); save()
    }
    fun deleteFolder(id: String) {
        snippets.filter { it.folderId == id }.forEach { deleteSnippet(it.id) }
        folders.removeAll { it.id == id }; tomb[id] = "folder" to System.currentTimeMillis(); save()
    }

    fun isCrm(id: String) = id.startsWith("crm_")

    /** Thay TOÀN BỘ mục lấy từ CRM (id bắt đầu "crm_") bằng danh sách mới; mục tự tạo trên máy giữ nguyên. Trả về số mục.
     *  Thư mục con (2026-10-25): CRM lưu nhóm dạng đường dẫn "Túi tiền/Cổ" → mỗi đường dẫn là 1 thư mục "CRM · Túi tiền › Cổ" (xếp theo tên nên
     *  các thư mục con đứng cạnh thư mục cha); mục "Của tôi" cũng chia theo nhóm. Ảnh kèm (images) của CRM được tải về và hiện cùng các lựa chọn chữ (xem imgFiles). */
    @Synchronized
    fun replaceCrm(a: JSONArray, imgFiles: Map<String, String> = emptyMap(), audFiles: Map<String, String> = emptyMap()): Int {
        folders.removeAll { isCrm(it.id) }; snippets.removeAll { isCrm(it.id) }
        var n = 0
        val fresh = mutableListOf<Folder>()
        val seen = HashSet<String>()
        for (i in 0 until a.length()) {
            val j = a.getJSONObject(i)
            val oa = j.optJSONArray("options") ?: continue
            val abbr = j.optString("abbr").trim(); if (abbr.isEmpty()) continue
            val mine = j.optString("scope") == "me"
            val nhom = j.optString("nhom").trim()
            val label = nhom.split('/').map { it.trim() }.filter { it.isNotEmpty() }.joinToString(" › ")
            val fid = if (mine) (if (nhom.isEmpty()) "crm_me" else "crm_me_" + nhom) else "crm_team_" + nhom
            val fname = if (mine) "☁ 👤" + (if (label.isEmpty()) "" else " " + label) else "☁ " + label.ifEmpty { "Team" }
            if (fresh.none { it.id == fid }) fresh += Folder(fid, fname, 1)
            // Ảnh của mục CRM (2026-10-25): CRM lưu tham chiếu file Drive [{id,name}] → Sync.Crm.pull đã tải về thành file crm_<id>.<đuôi>; ở đây nối vào cuối danh sách
            // lựa chọn dưới dạng [[img:tên_file]] như ảnh tự tạo trên máy (ảnh chưa tải được thì bỏ qua, lần cập nhật sau thử lại).
            val imgs = j.optJSONArray("images")?.let { ia -> (0 until ia.length()).mapNotNull { k -> imgFiles[ia.optJSONObject(k)?.optString("id").orEmpty()]?.let { f -> "[[img:$f]]" } } } ?: emptyList()
            // Tệp ghi âm đính kèm (audios, 2026-11-14): như ảnh nhưng dạng [[aud:tên_file]] (🎤 Ghi âm); tệp chưa tải được thì bỏ qua, lần cập nhật sau thử lại.
            val auds = j.optJSONArray("audios")?.let { aa -> (0 until aa.length()).mapNotNull { k -> audFiles[aa.optJSONObject(k)?.optString("id").orEmpty()]?.let { f -> "[[aud:$f]]" } } } ?: emptyList()
            val base = Snippet("crm_" + j.optString("id", abbr), fid, abbr, j.optString("keyword"),
                (0 until oa.length()).map { oa.getString(it) } + imgs + auds, j.optLong("updatedAt", 1))
            if (base.options.isEmpty()) continue   // không có chữ và ảnh/ghi âm chưa tải được → bỏ, lần sau thử lại
            seen += base.id
            // Bản cá nhân hoá (nếu có) đè nội dung chung; giữ thư mục của CRM. Hình/ghi âm CRM đã nằm trong options của bản cá nhân hoá (cùng tên file crm_<id>.<đuôi>).
            val ov = overrides[base.id]
            snippets += if (ov != null) base.copy(abbr = ov.abbr, keyword = ov.keyword, options = ov.options, updatedAt = ov.updatedAt) else base
            n++
        }
        folders.addAll(fresh.sortedBy { it.name })
        // Mục gốc đã bị XOÁ trên CRM mà người dùng từng cá nhân hoá: giữ bản của họ thành mục riêng (thư mục "Chung") thay vì để mất. CHỈ khi CRM trả về
        // ít nhất 1 mục — danh sách rỗng thường là lỗi máy chủ tạm thời (đã từng xảy ra), lúc đó giữ nguyên để lần sau áp lại.
        orphaned = 0
        if (seen.isNotEmpty()) {
            overrides.values.filter { it.id !in seen }.toList().forEach { ov ->
                snippets += ov.copy(id = java.util.UUID.randomUUID().toString(), folderId = "default", updatedAt = System.currentTimeMillis())
                overrides.remove(ov.id); orphaned++
            }
        }
        save(); return n
    }

    /** Các thay đổi cục bộ mới hơn mốc t, để đẩy lên server. */
    fun changesSince(t: Long): JSONArray = JSONArray().also { a ->
        folders.filter { it.updatedAt > t && !it.id.startsWith("crm_") }.forEach {
            a.put(JSONObject().put("id", it.id).put("kind", "folder").put("updated", it.updatedAt)
                .put("data", JSONObject().put("id", it.id).put("name", it.name).put("updatedAt", it.updatedAt)))
        }
        snippets.filter { it.updatedAt > t && !it.id.startsWith("crm_") }.forEach { s ->
            a.put(JSONObject().put("id", s.id).put("kind", "snippet").put("updated", s.updatedAt)
                .put("data", JSONObject().put("id", s.id).put("folderId", s.folderId).put("abbr", s.abbr)
                    .put("keyword", s.keyword).put("options", JSONArray(s.options)).put("updatedAt", s.updatedAt)))
        }
        tomb.filter { it.value.second > t }.forEach { (id, v) ->
            a.put(JSONObject().put("id", id).put("kind", v.first).put("updated", v.second).put("deleted", true))
        }
    }

    /** Áp thay đổi từ server (bản mới hơn thì thắng). Trả về số mục đã áp. */
    @Synchronized
    fun applyRemote(a: JSONArray): Int {
        var n = 0
        for (i in 0 until a.length()) {
            val c = a.getJSONObject(i); val id = c.getString("id"); val kind = c.getString("kind"); val up = c.getLong("updated")
            val localUp = (if (kind == "folder") folders.firstOrNull { it.id == id }?.updatedAt
                           else snippets.firstOrNull { it.id == id }?.updatedAt) ?: tomb[id]?.second ?: -1L
            if (up <= localUp) continue
            if (c.optBoolean("deleted")) {
                if (kind == "folder") folders.removeAll { it.id == id } else snippets.removeAll { it.id == id }
                tomb[id] = kind to up
            } else {
                val d = c.getJSONObject("data"); tomb.remove(id)
                if (kind == "folder") {
                    val f = Folder(id, d.getString("name"), up); val k = folders.indexOfFirst { it.id == id }
                    if (k >= 0) folders[k] = f else folders += f
                } else {
                    val oa = d.getJSONArray("options")
                    val sn = Snippet(id, d.getString("folderId"), d.getString("abbr"), d.optString("keyword"),
                        (0 until oa.length()).map { oa.getString(it) }, up)
                    val k = snippets.indexOfFirst { it.id == id }
                    if (k >= 0) snippets[k] = sn else snippets += sn
                }
            }
            n++
        }
        save(); return n
    }

    fun save() { file?.writeText(toJson()); cleanup() }

    private fun cleanup() {
        val used = snippets.flatMap { it.options }.filter { kindOf(it) != null }.map { mediaNameOf(it) }.toSet()
        val combo = ComboStore.usedMedia()   // null = chưa đọc được combos.json → giữ mọi ảnh combo
        mediaDir.listFiles()?.forEach {
            val keep = it.name in used || (if (combo == null) it.name.startsWith(ComboOpts.PREFIX) else it.name in combo)
            if (!keep) it.delete()
        }
    }

    fun exportZip(out: OutputStream) {
        ZipOutputStream(out).use { z ->
            z.putNextEntry(ZipEntry("data.json")); z.write(toJson().toByteArray()); z.closeEntry()
            z.putNextEntry(ZipEntry("combos.json")); z.write(ComboStore.toJson().toByteArray()); z.closeEntry()
            mediaDir.listFiles()?.forEach { f ->
                z.putNextEntry(ZipEntry("media/${f.name}")); f.inputStream().use { it.copyTo(z) }; z.closeEntry()
            }
        }
    }

    /** Nhập file .zip (có hình/ghi âm) hoặc .json cũ. */
    fun importAny(b: ByteArray): Int {
        if (b.size > 1 && b[0] == 'P'.code.toByte() && b[1] == 'K'.code.toByte()) {
            var json: String? = null
            var combos: String? = null
            ZipInputStream(b.inputStream()).use { z ->
                var e = z.nextEntry
                while (e != null) {
                    if (e.name == "data.json") json = String(z.readBytes())
                    else if (e.name == "combos.json") combos = String(z.readBytes())
                    else if (e.name.startsWith("media/") && !e.isDirectory)
                        File(mediaDir, File(e.name).name).outputStream().use { z.copyTo(it) }
                    e = z.nextEntry
                }
            }
            combos?.let { ComboStore.importJson(it) }   // TRƯỚC importJson: save() trong đó sẽ dọn ảnh chưa ai dùng
            return json?.let { importJson(it) } ?: -1
        }
        val txt = String(b).removePrefix("\uFEFF")
        if (!txt.trimStart().startsWith("{")) return importCsv(txt)
        return importJson(txt)
    }

    /** FORM MẪU (CSV): cột viet_tat, tu_khoa, noi_dung, thu_muc. Nhiều dòng cùng viết tắt + thư mục = nhiều lựa chọn của 1 mẫu. Dấu phân cách , hoặc ; (theo dòng tiêu đề). */
    const val CSV_TEMPLATE = "viet_tat,tu_khoa,noi_dung,thu_muc\r\nchao,chào xin chào,\"Dạ chào anh/chị ạ, em có thể giúp gì ạ?\",Mẫu\r\nchao,,\"Em chào anh/chị, anh/chị cần em hỗ trợ gì ạ?\",Mẫu\r\ncamon,cảm ơn,Em cảm ơn anh/chị nhiều ạ!,Mẫu\r\n"

    fun parseCsv(t: String): List<List<String>> {
        val head = t.lineSequence().firstOrNull().orEmpty()
        val d = if (head.count { it == ';' } > head.count { it == ',' }) ';' else ','
        val rows = mutableListOf<List<String>>(); var row = mutableListOf<String>(); val f = StringBuilder(); var q = false; var i = 0
        fun endField() { row.add(f.toString()); f.setLength(0) }
        fun endRow() { endField(); if (row.any { it.isNotBlank() }) rows.add(row); row = mutableListOf() }
        while (i < t.length) {
            val c = t[i]
            if (q) { if (c == '"') { if (i + 1 < t.length && t[i + 1] == '"') { f.append('"'); i++ } else q = false } else f.append(c) }
            else when {
                c == '"' && f.isEmpty() -> q = true
                c == d -> endField()
                c == '\n' -> endRow()
                c == '\r' -> {}
                else -> f.append(c)
            }
            i++
        }
        if (f.isNotEmpty() || row.isNotEmpty()) endRow()
        return rows
    }

    /** Nhập form CSV; trả về số mẫu mới/được thêm lựa chọn (-1 nếu không có dòng hợp lệ). */
    fun importCsv(text: String): Int {
        val rows = parseCsv(text).drop(1)
        var n = 0; val now = System.currentTimeMillis()
        for (r in rows) {
            val abbr = r.getOrNull(0).orEmpty().trim(); val msg = r.getOrNull(2).orEmpty().trim()
            if (abbr.isEmpty() || msg.isEmpty()) continue
            val kw = r.getOrNull(1).orEmpty().trim(); val fname = r.getOrNull(3).orEmpty().trim()
            val fid = if (fname.isEmpty()) folders.first().id else (folders.firstOrNull { it.name.equals(fname, true) }?.id
                ?: UUID.randomUUID().toString().also { folders += Folder(it, fname, now) })
            val k = snippets.indexOfFirst { it.folderId == fid && it.abbr.equals(abbr, true) }
            if (k >= 0) {
                val o = snippets[k]
                if (msg !in o.options) { snippets[k] = o.copy(keyword = if (o.keyword.isBlank()) kw else o.keyword, options = o.options + msg, updatedAt = now); n++ }
            } else { snippets += Snippet(UUID.randomUUID().toString(), fid, abbr, kw, listOf(msg), now); n++ }
        }
        if (n > 0) save()
        return if (n > 0) n else -1
    }

    /** Biến có sẵn: vi {ngày} {giờ} {thứ} {ngày mai} · en {date} {time} {weekday} {tomorrow}. Biến khác ({tên khách}...) được giữ lại và bôi đen để gõ đè. */
    fun given(full: String) = full.trim().split(Regex("\\s+")).last()

    fun resolve(t: String, name: String? = null): String {
        val vn = Locale("vi", "VN"); val loc = Locale.getDefault(); val now = Calendar.getInstance()
        fun f(p: String, c: Calendar = now, l: Locale = vn) = SimpleDateFormat(p, l).format(c.time)
        // Ngày theo kiểu của ngôn ngữ máy khi dùng biến tiếng Anh (vd 12/12/26, 12.12.26, 2026/12/12); biến tiếng Việt giữ dd/MM/yyyy như bản gốc.
        fun d(c: Calendar = now) = java.text.DateFormat.getDateInstance(java.text.DateFormat.SHORT, loc).format(c.time)
        val tm = (now.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, 1) }
        var r = t.replace("{ngày mai}", f("dd/MM/yyyy", tm)).replace("{ngày}", f("dd/MM/yyyy"))
            .replace("{giờ}", f("HH:mm")).replace("{thứ}", f("EEEE"))
            .replace("{tomorrow}", d(tm)).replace("{date}", d()).replace("{time}", f("HH:mm", now, loc)).replace("{weekday}", f("EEEE", now, loc))
        if (name != null) r = r.replace("{tên đầy đủ}", name.trim()).replace("{tên khách}", given(name)).replace("{tên}", given(name))
            .replace("{full name}", name.trim()).replace("{name}", given(name))
        return r
    }

    /** Khớp chính xác từ viết tắt, hoặc từ khoá bắt đầu bằng từ đang gõ (>= 2 ký tự). */
    /** [suggest]=false (công tắc Gợi ý TẮT): chỉ khớp viết tắt, KHÔNG gợi ý theo từ khoá. */
    fun match(w: String, suggest: Boolean = true): List<Snippet> {
        // NGUYÊN NHÂN GỐC "chọn 3 mẫu mà chèn ra cả mẫu của nhóm khác" (Duyên 16/11): trước đây khớp viết tắt VÀ khớp từ khoá được GỘP chung,
        // nên mục của nhóm khác chỉ cần có từ khoá bắt đầu bằng chữ đang gõ là bị đổ hết nội dung vào bảng chọn. Nay có mục khớp ĐÚNG viết tắt thì CHỈ lấy các mục đó;
        // chỉ khi không có mục nào trùng viết tắt mới dùng khớp từ khoá.
        val exact = snippets.filter { it.abbr.equals(w, true) }
        if (exact.isNotEmpty()) return exact
        if (!suggest) return emptyList()
        return snippets.filter { s ->
            w.length >= 2 && s.keyword.split(",").map { it.trim() }.any { it.isNotEmpty() && it.startsWith(w, true) }
        }
    }
}
