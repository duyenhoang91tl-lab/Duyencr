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

data class Folder(val id: String, val name: String, val updatedAt: Long = 0)
data class Snippet(val id: String, val folderId: String, val abbr: String, val keyword: String, val options: List<String>, val updatedAt: Long = 0)

/** Nội dung dạng media được lưu trong chuỗi: [[img:tên_file]] hoặc [[aud:tên_file]] */
fun kindOf(o: String): String? = when {
    o.startsWith("[[img:") && o.endsWith("]]") -> "img"
    o.startsWith("[[aud:") && o.endsWith("]]") -> "aud"
    else -> null
}
fun mediaNameOf(o: String) = o.substring(6, o.length - 2)
fun labelOf(o: String) = when (kindOf(o)) { "img" -> "🖼 Hình ảnh"; "aud" -> "🎤 Ghi âm"; else -> o }

object Store {
    val mediaDir: File get() = File(file!!.parentFile, "media").also { it.mkdirs() }

    val folders = mutableStateListOf<Folder>()
    val snippets = mutableStateListOf<Snippet>()
    private var file: File? = null

    fun init(c: Context) {
        if (file != null) return
        file = File(c.filesDir, "data.json")
        runCatching { parse(file!!.readText(), true) }
        if (folders.isEmpty()) { folders += Folder("default", "Chung", 1); save() }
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
        if (local) {
            o.optJSONObject("folderRenames")?.let { r -> r.keys().forEach { k -> folderRenames[k] = r.getString(k) } }
            o.optJSONObject("crmMoves")?.let { r -> r.keys().forEach { k -> crmMoves[k] = r.getString(k) } }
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
        o.put("folderRenames", JSONObject().also { r -> folderRenames.forEach { (k, v) -> r.put(k, v) } })
        o.put("crmMoves", JSONObject().also { r -> crmMoves.forEach { (k, v) -> r.put(k, v) } })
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
    fun restoreCrm(id: String) { overrides.remove(id); crmMoves.remove(id); save() }

    /**
     * GOM CHUNG MỘT KHO (Duyên 12/12/2026): trước đây thư mục CRM ("CRM · …") bị tách riêng khỏi thư mục tự tạo trên điện thoại — mục CRM không đổi được thư mục,
     * mục tự tạo không lưu được vào thư mục CRM, thư mục CRM không đổi tên được. NGUYÊN NHÂN GỐC: replaceCrm xoá-rồi-nạp lại TOÀN BỘ thư mục + mục crm_* mỗi lần ☁ CRM
     * nên mọi thay đổi trên chúng mất, và UI chặn luôn từ đầu. Nay lưu riêng 2 bản đồ CHỈ TRÊN MÁY NÀY và ÁP LẠI mỗi lần ☁ CRM (như overrides):
     *  - folderRenames: id thư mục CRM → tên hiển thị mới (đặt trùng tên thư mục khác = gom chung, vì cây dựng từ tên);
     *  - crmMoves: id mục CRM → id thư mục người dùng chọn (thư mục tự tạo hoặc thư mục CRM khác).
     */
    val folderRenames = mutableMapOf<String, String>()
    val crmMoves = mutableMapOf<String, String>()

    @Synchronized
    fun moveCrm(id: String, folderId: String) {
        crmMoves[id] = folderId
        val i = snippets.indexOfFirst { it.id == id }
        if (i >= 0 && folders.any { it.id == folderId }) snippets[i] = snippets[i].copy(folderId = folderId)
        save()
    }

    /** Tên thư mục `name` sau khi đổi tiền tố đường dẫn `oldKey` (vd "CRM") thành `newKey` (rỗng = bỏ cấp đó). Không khớp tiền tố → giữ nguyên. */
    fun renamedPath(name: String, oldKey: String, newKey: String): String {
        val sg = pathSegs(name); val old = pathSegs(oldKey)
        if (sg.size < old.size || sg.take(old.size) != old) return name
        val nw = if (newKey.isBlank()) emptyList() else pathSegs(newKey)
        return (nw + sg.drop(old.size)).joinToString(" › ").ifEmpty { "Chung" }
    }

    /** Bản sao FolderTree.segs (FolderTree.kt phụ thuộc Compose nên Data.kt — chạy được trên JVM để test — không gọi trực tiếp). Phải GIỮ GIỐNG FolderTree.segs. */
    private fun pathSegs(name: String): List<String> {
        val parts = name.split(" › ").map { it.trim() }.filter { it.isNotEmpty() }
        if (parts.isEmpty()) return listOf(name.ifBlank { "(không tên)" })
        val head = parts[0].split(" · ").map { it.trim() }.filter { it.isNotEmpty() }
        return (head + parts.drop(1)).ifEmpty { listOf(name.ifBlank { "(không tên)" }) }
    }

    /**
     * Đổi tên một nút của cây thư mục (cả các thư mục con cháu): tự tạo → đổi tên thật (đồng bộ lên server); thư mục CRM → chỉ nhớ tên mới trên máy này (folderRenames).
     * Trả về số thư mục đã đổi. newKey trùng tên thư mục khác = gom chung; newKey rỗng = đưa các thư mục con ra cấp ngoài.
     */
    @Synchronized
    fun renameTree(oldKey: String, newKey: String, ids: List<String>): Int {
        var n = 0
        val now = System.currentTimeMillis()
        for (id in ids.toSet()) {
            val i = folders.indexOfFirst { it.id == id }; if (i < 0) continue
            val nn = renamedPath(folders[i].name, oldKey, newKey)
            if (nn == folders[i].name) continue
            if (isCrm(id)) { folderRenames[id] = nn; folders[i] = folders[i].copy(name = nn) }
            else folders[i] = folders[i].copy(name = nn, updatedAt = now)
            n++
        }
        if (n > 0) save()
        return n
    }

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
            val abbr = j.optString("abbr").trim(); if (abbr.isEmpty() || oa.length() == 0) continue
            val mine = j.optString("scope") == "me"
            val nhom = j.optString("nhom").trim()
            val label = nhom.split('/').map { it.trim() }.filter { it.isNotEmpty() }.joinToString(" › ")
            val fid = if (mine) (if (nhom.isEmpty()) "crm_me" else "crm_me_" + nhom) else "crm_team_" + nhom
            val fname = if (mine) "CRM · Của tôi" + (if (label.isEmpty()) "" else " · " + label) else "CRM · " + label.ifEmpty { "Chung" }
            if (fresh.none { it.id == fid }) fresh += Folder(fid, folderRenames[fid] ?: fname, 1)
            // Ảnh của mục CRM (2026-10-25): CRM lưu tham chiếu file Drive [{id,name}] → Sync.Crm.pull đã tải về thành file crm_<id>.<đuôi>; ở đây nối vào cuối danh sách
            // lựa chọn dưới dạng [[img:tên_file]] như ảnh tự tạo trên máy (ảnh chưa tải được thì bỏ qua, lần cập nhật sau thử lại).
            val imgs = j.optJSONArray("images")?.let { ia -> (0 until ia.length()).mapNotNull { k -> imgFiles[ia.optJSONObject(k)?.optString("id").orEmpty()]?.let { f -> "[[img:$f]]" } } } ?: emptyList()
            // Tệp ghi âm đính kèm (audios, 2026-11-14): như ảnh nhưng dạng [[aud:tên_file]] (🎤 Ghi âm); tệp chưa tải được thì bỏ qua, lần cập nhật sau thử lại.
            val auds = j.optJSONArray("audios")?.let { aa -> (0 until aa.length()).mapNotNull { k -> audFiles[aa.optJSONObject(k)?.optString("id").orEmpty()]?.let { f -> "[[aud:$f]]" } } } ?: emptyList()
            val base = Snippet("crm_" + j.optString("id", abbr), fid, abbr, j.optString("keyword"),
                (0 until oa.length()).map { oa.getString(it) } + imgs + auds, j.optLong("updatedAt", 1))
            seen += base.id
            // Bản cá nhân hoá (nếu có) đè nội dung chung; giữ thư mục của CRM. Hình/ghi âm CRM đã nằm trong options của bản cá nhân hoá (cùng tên file crm_<id>.<đuôi>).
            val ov = overrides[base.id]
            snippets += if (ov != null) base.copy(abbr = ov.abbr, keyword = ov.keyword, options = ov.options, updatedAt = ov.updatedAt) else base
            n++
        }
        folders.addAll(fresh.sortedBy { it.name })
        // Mục CRM người dùng đã chuyển sang thư mục khác (crmMoves): áp lại; thư mục đích không còn (đã xoá / CRM bỏ nhóm) → về thư mục gốc của CRM.
        for (i in snippets.indices) {
            val x = snippets[i]; val mv = crmMoves[x.id] ?: continue
            if (isCrm(x.id) && mv != x.folderId && folders.any { it.id == mv }) snippets[i] = x.copy(folderId = mv)
        }
        // Mục tự tạo đang nằm trong thư mục CRM mà CRM đã bỏ nhóm đó: không để mất tăm (thư mục không còn → không hiện) → về "Chung". CHỈ khi CRM trả về ≥ 1 mục (như bên dưới).
        if (a.length() > 0) for (i in snippets.indices) {
            val x = snippets[i]
            if (!isCrm(x.id) && isCrm(x.folderId) && folders.none { it.id == x.folderId }) snippets[i] = x.copy(folderId = "default")
        }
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
        // Tệp ảnh/ghi âm CRM (crm_*) vừa tải về (< 30 phút) được GIỮ dù chưa có mục nào tham chiếu: Sync.pull tải từng tệp rồi MỚI gọi replaceCrm nối vào mục;
        // nếu trong lúc tải có thao tác khác gọi save() (sửa mục, đồng bộ nền…) thì cleanup xoá sạch tệp vừa tải → mục có tên file nhưng file mất → bấm viết tắt không ra ảnh (2026-12-09).
        val now = System.currentTimeMillis()
        // Ảnh combo (combo_*) tải về cho bảng chọn 🎁 không thuộc mục viết tắt nào → GIỮ 14 ngày kể từ lần tải (nếu không cleanup xoá ngay lần save() kế tiếp, chọn combo sẽ mất ảnh)
        mediaDir.listFiles()?.forEach { if (it.name !in used && !(it.name.startsWith("crm_") && now - it.lastModified() < 30 * 60 * 1000L) && !(it.name.startsWith("combo_") && now - it.lastModified() < 14 * 24 * 3600 * 1000L)) it.delete() }
    }

    fun exportZip(out: OutputStream) {
        ZipOutputStream(out).use { z ->
            z.putNextEntry(ZipEntry("data.json")); z.write(toJson().toByteArray()); z.closeEntry()
            mediaDir.listFiles()?.forEach { f ->
                z.putNextEntry(ZipEntry("media/${f.name}")); f.inputStream().use { it.copyTo(z) }; z.closeEntry()
            }
        }
    }

    /** Nhập file .zip (có hình/ghi âm) hoặc .json cũ. */
    fun importAny(b: ByteArray): Int {
        if (b.size > 1 && b[0] == 'P'.code.toByte() && b[1] == 'K'.code.toByte()) {
            var json: String? = null
            ZipInputStream(b.inputStream()).use { z ->
                var e = z.nextEntry
                while (e != null) {
                    if (e.name == "data.json") json = String(z.readBytes())
                    else if (e.name.startsWith("media/") && !e.isDirectory)
                        File(mediaDir, File(e.name).name).outputStream().use { z.copyTo(it) }
                    e = z.nextEntry
                }
            }
            return json?.let { importJson(it) } ?: -1
        }
        return importJson(String(b))
    }

    /** Biến có sẵn: {ngày} {giờ} {thứ} {ngày mai}. Biến khác ({tên khách}...) được giữ lại và bôi đen để gõ đè. */
    fun given(full: String) = full.trim().split(Regex("\\s+")).last()

    fun resolve(t: String, name: String? = null): String {
        val vn = Locale("vi", "VN"); val now = Calendar.getInstance()
        fun f(p: String, c: Calendar = now) = SimpleDateFormat(p, vn).format(c.time)
        val tm = (now.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, 1) }
        var r = t.replace("{ngày mai}", f("dd/MM/yyyy", tm)).replace("{ngày}", f("dd/MM/yyyy"))
            .replace("{giờ}", f("HH:mm")).replace("{thứ}", f("EEEE"))
        if (name != null) r = r.replace("{tên đầy đủ}", name.trim()).replace("{tên khách}", given(name)).replace("{tên}", given(name))
        return r
    }

    /** Khớp chính xác từ viết tắt, hoặc từ khoá bắt đầu bằng từ đang gõ (>= 2 ký tự). */
    // GOM TRÙNG VIẾT TẮT (2026-12-02)
    fun baseOf(a: String): String = a.trim().trimEnd { it.isDigit() }.ifEmpty { a.trim() }
    fun nextAbbr(a: String): String { val b = baseOf(a); var n = 1; while (snippets.any { it.abbr.equals(b + n, true) }) n++; return b + n }
    fun folderFor(name: String): String {
        folders.firstOrNull { it.name.equals(name, true) }?.let { return it.id }
        val nf = Folder(java.util.UUID.randomUUID().toString(), name, System.currentTimeMillis()); folders += nf; return nf.id
    }

    /** [suggest]=false (công tắc Gợi ý TẮT): chỉ khớp viết tắt, KHÔNG gợi ý theo từ khoá. Mặc định true = như cũ. */
    fun match(w: String, suggest: Boolean = true): List<Snippet> {
        // NGUYÊN NHÂN GỐC "chọn 3 mẫu mà chèn ra cả mẫu của nhóm khác" (Duyên 16/11): trước đây khớp viết tắt VÀ khớp từ khoá được GỘP chung,
        // nên mục của nhóm khác chỉ cần có từ khoá bắt đầu bằng chữ đang gõ là bị đổ hết nội dung vào bảng chọn. Nay có mục khớp ĐÚNG viết tắt thì CHỈ lấy các mục đó;
        // chỉ khi không có mục nào trùng viết tắt mới dùng khớp từ khoá.
        // Gõ từ gốc (tuitien) → hiện cả nhóm tuitien, tuitien1, tuitien2… (2026-12-02); gõ có số (tuitien1) thì chỉ đúng mục đó.
        val exact = snippets.filter { it.abbr.equals(w, true) || (w.isNotEmpty() && !w.last().isDigit() && it.abbr.length > w.length && it.abbr.startsWith(w, true) && it.abbr.substring(w.length).all { c -> c.isDigit() }) }
        if (exact.isNotEmpty()) return exact
        if (!suggest) return emptyList()
        return snippets.filter { s ->
            w.length >= 2 && s.keyword.split(",").map { it.trim() }.any { it.isNotEmpty() && it.startsWith(w, true) }
        }
    }
}
