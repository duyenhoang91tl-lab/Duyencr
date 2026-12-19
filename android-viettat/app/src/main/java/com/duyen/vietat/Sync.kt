package com.duyen.vietat

import android.content.Context
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.atomic.AtomicBoolean

object Sync {
    private val busy = AtomicBoolean(false)

    fun configured(c: Context) = c.getSharedPreferences("sync", 0).let {
        it.getString("url", "").orEmpty().startsWith("http") && it.getString("key", "").orEmpty().length >= 16
    }

    private fun call(c: Context, method: String, path: String, body: ByteArray? = null, type: String = "application/json"): Pair<Int, ByteArray> {
        val p = c.getSharedPreferences("sync", 0)
        val con = URL(p.getString("url", "")!!.trim().trimEnd('/') + path).openConnection() as HttpURLConnection
        con.requestMethod = method; con.connectTimeout = 15000; con.readTimeout = 60000
        con.setRequestProperty("Authorization", "Bearer " + p.getString("key", ""))
        if (body != null) {
            con.doOutput = true; con.setRequestProperty("Content-Type", type); con.setFixedLengthStreamingMode(body.size)
            con.outputStream.use { it.write(body) }
        }
        val code = con.responseCode
        val data = (if (code < 400) con.inputStream else con.errorStream)?.use { it.readBytes() } ?: ByteArray(0)
        con.disconnect()
        return code to data
    }

    /** Chạy trên luồng nền. Trả về thông báo trạng thái. */
    fun run(c: Context): String {
        if (!busy.compareAndSet(false, true)) return ""
        return try {
            val p = c.getSharedPreferences("sync", 0)
            val start = System.currentTimeMillis()
            val out = Store.changesSince(p.getLong("pushed", 0))
            val req = JSONObject().put("since", p.getLong("since", 0)).put("changes", out)
            val (code, bytes) = call(c, "POST", "/api/sync", req.toString().toByteArray())
            if (code == 401) return "Mã đồng bộ không hợp lệ (cần ≥ 16 ký tự)"
            if (code != 200) return "Lỗi server ($code)"
            val r = JSONObject(String(bytes))
            val got = Store.applyRemote(r.getJSONArray("changes"))

            val (mc, mb) = call(c, "GET", "/api/media")
            if (mc == 200) {
                val remote = JSONArray(String(mb)).let { a -> (0 until a.length()).map { a.getString(it) }.toSet() }
                // Chỉ đồng bộ ảnh của mục TỰ TẠO trên máy; ảnh lấy từ CRM (crm_…) tải từ CRM, không đẩy lên server đồng bộ riêng
                val need = Store.snippets.filter { !Store.isCrm(it.id) }.flatMap { it.options }.filter { kindOf(it) != null }.map { mediaNameOf(it) }.toSet()
                for (n in need) {
                    val f = File(Store.mediaDir, n)
                    if (f.exists() && n !in remote) call(c, "PUT", "/api/media/$n", f.readBytes(), "application/octet-stream")
                    else if (!f.exists() && n in remote) call(c, "GET", "/api/media/$n").let { (k, b) -> if (k == 200) f.writeBytes(b) }
                }
            }
            p.edit().putLong("since", r.getLong("now") - 2000).putLong("pushed", start).apply()
            "Đã đồng bộ (↑${out.length()} ↓$got)"
        } catch (e: Exception) {
            "Lỗi đồng bộ: ${e.message}"
        } finally { busy.set(false) }
    }
}

/** ĐỌC kho "Viết tắt" của CRM (sheet VietTat qua Google Apps Script): mục CHUNG của team + mục RIÊNG của chính mình (theo tên CS). Chỉ đọc — sửa trên CRM. */
object Crm {
    const val DEFAULT_URL = "https://script.google.com/macros/s/AKfycbx3QT6YIzQ7SQEwQPkljVeEdmTSBQQSxtTp2hTFYOeCKB_K4BHcUTSLi54LlmB9q_E6sQ/exec"
    private val busy = AtomicBoolean(false)
    fun prefs(c: Context) = c.getSharedPreferences("crm", 0)
    fun url(c: Context) = prefs(c).getString("url", "").orEmpty().trim().ifEmpty { DEFAULT_URL }
    fun name(c: Context) = prefs(c).getString("name", "").orEmpty().trim()
    const val DEFAULT_WEB = "https://duyen-crm-web.duyenhoang91-tl.workers.dev"
    fun webUrl(c: Context) = prefs(c).getString("web", "").orEmpty().trim().ifEmpty { DEFAULT_WEB }
    // Địa chỉ web CRM + địa chỉ dữ liệu đều có mặc định sẵn → luôn sẵn sàng; Tên CS tự lấy từ tài khoản đang đăng nhập trong tab CRM (CrmWeb.detectName), chưa có thì chỉ lấy mục CHUNG của team.
    fun configured(c: Context) = url(c).isNotEmpty()
    /** Bảng số → tên sale do admin gán ở CRM (đã lưu lần cập nhật gần nhất); chưa có → mặc định. Dùng cho chip Sale của bảng chọn. */
    fun saleMap(c: Context): Map<String, String> {
        val raw = prefs(c).getString("saleMap", "").orEmpty()
        val m = LinkedHashMap<String, String>()
        try { if (raw.isNotEmpty()) JSONObject(raw).let { o -> o.keys().forEach { k -> m[k] = o.optString(k) } } } catch (e: Exception) { m.clear() }
        return SnipFilter.sanitizeSales(m).also { SnipFilter.setSales(it) }   // mã chữ (NA…) cần cho parseAbbr khi lọc sale
    }

    /** GỬI ĐỀ XUẤT mục CHUNG lên CRM (GAS vietTatPropose, 2026-12-14; giống nút "Gửi đề xuất" ở CRM web): admin duyệt xong cả team dùng được.
     *  targetId rỗng = đề xuất mục MỚI; có id (vd "crm_vt_ab12") = đề xuất SỬA mục chung đó. Chỉ gửi được CHỮ (hình/ghi âm bỏ). Gọi trên luồng NỀN.
     *  Trả "" nếu gửi được, ngược lại là câu báo lỗi để hiện cho người dùng. */
    fun propose(c: Context, abbr: String, keyword: String, nhom: String, options: List<String>, targetId: String): String {
        return try {
            val texts = options.filter { it.isNotBlank() && kindOf(it) == null }
            if (texts.isEmpty()) return "Cần ít nhất 1 nội dung chữ để đề xuất."
            val body = JSONObject().put("action", "vietTatPropose").put("by", name(c)).put("abbr", abbr).put("keyword", keyword)
                .put("nhom", nhom).put("options", JSONArray(texts)).put("targetId", targetId)
            val bytes = body.toString().toByteArray(Charsets.UTF_8)
            val con = URL(url(c)).openConnection() as HttpURLConnection
            con.requestMethod = "POST"; con.connectTimeout = 15000; con.readTimeout = 60000; con.instanceFollowRedirects = true
            con.doOutput = true; con.setRequestProperty("Content-Type", "text/plain;charset=utf-8"); con.setFixedLengthStreamingMode(bytes.size)
            con.outputStream.use { it.write(bytes) }
            val code = con.responseCode
            val txt = (if (code < 400) con.inputStream else con.errorStream)?.use { String(it.readBytes()) }.orEmpty()
            con.disconnect()
            val j = JSONObject(txt)
            when {
                j.optString("error").isNotEmpty() -> j.optString("error")
                j.optBoolean("ok") -> ""
                else -> "CRM chưa nhận đề xuất (mã $code)"
            }
        } catch (e: Exception) { "Lỗi gửi đề xuất: ${e.message}" }
    }

    /** Kết quả tạo mã bốc thăm: err rỗng = OK (codes + text dùng để gửi khách). */
    class LuckyResult(val err: String, val codes: List<String> = emptyList(), val text: String = "")

    /** TẠO MÃ BỐC THĂM (GAS luckyCreate, B6 2026-12-15): token là phiên đăng nhập CRM lấy từ tab CRM (CrmWeb.readToken) — CHỈ giữ trong bộ nhớ, không lưu, không ghi log.
     *  Gọi trên luồng NỀN. Mọi lỗi (mạng, đăng nhập, trùng lô…) trả về trong err bằng câu tiếng Việt. */
    fun luckyCreate(c: Context, token: String, phone: String, date: String, n: Int, customerName: String): LuckyResult {
        val bad = LuckyLogic.validate(phone, date, n)
        if (bad.isNotEmpty()) return LuckyResult(bad)
        if (token.isBlank()) return LuckyResult(LuckyLogic.errorText("AUTH", "", date, emptyList()))
        return try {
            val body = JSONObject().put("action", "luckyCreate").put("token", token).put("phone", LuckyLogic.normPhone(phone))
                .put("date", date).put("n", n).put("name", customerName.trim()).put("saleName", name(c))
            val bytes = body.toString().toByteArray(Charsets.UTF_8)
            val con = URL(url(c)).openConnection() as HttpURLConnection
            con.requestMethod = "POST"; con.connectTimeout = 15000; con.readTimeout = 60000; con.instanceFollowRedirects = true
            con.doOutput = true; con.setRequestProperty("Content-Type", "text/plain;charset=utf-8"); con.setFixedLengthStreamingMode(bytes.size)
            con.outputStream.use { it.write(bytes) }
            val code = con.responseCode
            val txt = (if (code < 400) con.inputStream else con.errorStream)?.use { String(it.readBytes()) }.orEmpty()
            con.disconnect()
            if (txt.trimStart().startsWith("<")) return LuckyResult("Máy chủ CRM trả trang lỗi (mã $code) — thử lại sau vài phút.")
            val j = JSONObject(txt)
            if (j.optBoolean("ok")) {
                val arr = j.optJSONArray("codes") ?: JSONArray()
                val codes = (0 until arr.length()).map { arr.optString(it) }.filter { it.isNotEmpty() }
                val text = j.optString("text")
                if (codes.isEmpty() || text.isEmpty()) LuckyResult("CRM trả kết quả thiếu mã — kiểm tra lại trên CRM trước khi gửi khách.") else LuckyResult("", codes, text)
            } else {
                val ex = j.optJSONArray("existing")?.let { a -> (0 until a.length()).map { a.optString(it) } } ?: emptyList()
                LuckyResult(LuckyLogic.errorText(j.optString("code"), j.optString("error"), date, ex))
            }
        } catch (e: java.net.UnknownHostException) { LuckyResult("Không kết nối được mạng — kiểm tra Wi-Fi/4G rồi thử lại.")
        } catch (e: java.net.SocketTimeoutException) { LuckyResult("Mạng chậm nên chưa tạo xong — KHÔNG bấm tạo lại ngay: mở CRM xem khách đã có mã chưa.")
        } catch (e: Exception) { LuckyResult("Lỗi tạo mã: ${e.message}") }
    }

    /** "ĐỀ XUẤT CỦA TÔI" (2026-12-14): đọc trạng thái các đề xuất mục chung mình đã gửi (GAS vietTatProposals, theo Tên CS). Gọi trên luồng NỀN.
     *  Trả (câu báo lỗi, danh sách dòng): lỗi rỗng = OK; mỗi dòng "abbr — mục mới/sửa mục chung — ⏳ chờ duyệt / ✅ đã duyệt / ❌ bị từ chối: lý do". */
    fun myProposals(c: Context, byName: String): Pair<String, List<String>> {
        return try {
            val u = url(c)
            val full = u + (if (u.contains('?')) "&" else "?") + "action=vietTatProposals&by=" + URLEncoder.encode(byName.trim(), "UTF-8")
            val con = URL(full).openConnection() as HttpURLConnection
            con.requestMethod = "GET"; con.connectTimeout = 15000; con.readTimeout = 60000; con.instanceFollowRedirects = true
            val code = con.responseCode
            val txt = (if (code < 400) con.inputStream else con.errorStream)?.use { String(it.readBytes()) }.orEmpty()
            con.disconnect()
            val j = JSONObject(txt)
            if (j.optString("error").isNotEmpty()) return j.optString("error") to emptyList()
            val arr = j.optJSONArray("items") ?: JSONArray()
            val lines = (0 until minOf(arr.length(), 30)).map { i ->
                val o = arr.getJSONObject(i)
                val st = when (o.optString("status")) {
                    "approved" -> "✅ đã duyệt"
                    "rejected" -> "❌ bị từ chối" + o.optString("note").let { n -> if (n.isNotEmpty()) ": $n" else "" }
                    else -> "⏳ chờ duyệt"
                }
                o.optString("abbr") + " — " + (if (o.optString("kind") == "new") "mục mới" else "sửa mục chung") + " — " + st
            }
            "" to lines
        } catch (e: Exception) { ("Lỗi tải đề xuất: " + e.message) to emptyList() }
    }

    /** Tải 1 tệp CRM (Drive) về thư mục media dưới tên crm_<id>.<đuôi>; đã có thì dùng lại, không tải lại. Trả về tên file hoặc null nếu lỗi.
     *  action = vietTatImage (ảnh) hoặc vietTatAudio (tệp ghi âm đính kèm, 2026-11-14); khác nhau ở cách chọn đuôi file. */
    /** Lý do tải lỗi gần nhất (2026-12-09): trước đây chỉ đếm "N hình lỗi", không biết do quá 3MB / chưa chia sẻ Drive / tên CS không khớp / mạng. */
    @Volatile private var failWhy = ""
    private fun fetchMedia(base: String, c: Context, id: String, action: String): String? {
        Store.mediaDir.listFiles()?.firstOrNull { it.name.startsWith("crm_$id.") && it.length() > 0 }?.let { return it.name }
        return try {
            val full = base + (if (base.contains('?')) "&" else "?") + "action=$action&id=" + URLEncoder.encode(id, "UTF-8") + "&by=" + URLEncoder.encode(name(c), "UTF-8")
            val con = URL(full).openConnection() as HttpURLConnection
            con.requestMethod = "GET"; con.connectTimeout = 15000; con.readTimeout = 60000; con.instanceFollowRedirects = true
            val code = con.responseCode
            val body = (if (code < 400) con.inputStream else con.errorStream)?.use { String(it.readBytes()) }.orEmpty()
            con.disconnect()
            if (code != 200) { failWhy = "máy chủ trả mã $code"; return null }
            val j = JSONObject(body)
            if (!j.optBoolean("ok")) { failWhy = j.optString("error").ifEmpty { "CRM từ chối" }; return null }
            val ext = if (action == "vietTatAudio") audioExt(j.optString("name"), j.optString("mimeType"))
                else when (j.optString("mimeType")) { "image/png" -> "png"; "image/webp" -> "webp"; "image/gif" -> "gif"; else -> "jpg" }
            val fname = "crm_$id.$ext"
            File(Store.mediaDir, fname).writeBytes(Base64.decode(j.getString("base64"), Base64.DEFAULT))
            fname
        } catch (e: Exception) { failWhy = e.javaClass.simpleName + (e.message?.let { ": $it" } ?: ""); null }
    }
    private fun fetchImage(base: String, c: Context, id: String) = fetchMedia(base, c, id, "vietTatImage")
    private fun fetchAudio(base: String, c: Context, id: String) = fetchMedia(base, c, id, "vietTatAudio")

    /** Đuôi tệp ghi âm: ưu tiên đuôi trong tên gốc (m4a/mp3/…), không có thì đoán theo mime; mặc định m4a. Đuôi quyết định kiểu MIME khi chia sẻ sang Zalo (ExpanderService). */
    internal fun audioExt(name: String, mime: String): String {
        val known = setOf("m4a", "mp3", "aac", "wav", "ogg", "opus", "amr", "3gp", "webm", "flac")
        val e = name.substringAfterLast('.', "").lowercase()
        if (e in known) return e
        return when (mime.lowercase().substringBefore(';').trim()) {
            "audio/mpeg", "audio/mp3" -> "mp3"; "audio/aac" -> "aac"; "audio/wav", "audio/x-wav" -> "wav"; "audio/ogg" -> "ogg"
            "audio/opus" -> "opus"; "audio/amr" -> "amr"; "audio/3gpp", "video/3gpp" -> "3gp"; "audio/webm", "video/webm" -> "webm"; "audio/flac" -> "flac"
            else -> "m4a"
        }
    }

    /** Chạy trên luồng nền. Trả về thông báo trạng thái ("" nếu đang chạy dở). */
    fun pull(c: Context): String {
        if (!busy.compareAndSet(false, true)) return ""
        return try {
            val base = url(c)
            val full = base + (if (base.contains('?')) "&" else "?") + "action=vietTat&by=" + URLEncoder.encode(name(c), "UTF-8")
            val con = URL(full).openConnection() as HttpURLConnection
            con.requestMethod = "GET"; con.connectTimeout = 15000; con.readTimeout = 60000; con.instanceFollowRedirects = true
            val code = con.responseCode
            val body = (if (code < 400) con.inputStream else con.errorStream)?.use { String(it.readBytes()) }.orEmpty()
            con.disconnect()
            if (code != 200) return "Lỗi CRM ($code) — máy chủ CRM (Apps Script) đang lỗi hoặc quá tải, thử lại sau ít phút"
            // Apps Script lỗi thường trả TRANG HTML thay vì JSON → trước đây hiện thông báo khó hiểu "Value <!DOCTYPE… cannot be converted to JSONObject"
            if (body.trimStart().startsWith("<")) return "Máy chủ CRM trả trang lỗi thay vì dữ liệu (mã $code) — Apps Script đang lỗi hoặc chưa triển khai xong. Thử lại sau vài phút."
            val r = JSONObject(body)
            if (r.has("error")) return "CRM báo lỗi: " + r.optString("error")
            val arr = r.getJSONArray("snippets")
            r.optJSONObject("saleMap")?.let { prefs(c).edit().putString("saleMap", it.toString()).apply() }   // mã sale 1-6 admin gán ở CRM (server cũ không trả → giữ bản đã lưu)
            var teamN = 0; var mineN = 0
            for (i in 0 until arr.length()) { if (arr.getJSONObject(i).optString("scope") == "me") mineN++ else teamN++ }
            val ids = LinkedHashSet<String>()
            for (i in 0 until arr.length()) arr.getJSONObject(i).optJSONArray("images")?.let { ia ->
                for (k in 0 until ia.length()) ia.optJSONObject(k)?.optString("id")?.takeIf { it.isNotEmpty() }?.let { ids += it }
            }
            val files = HashMap<String, String>(); var failed = 0
            var firstWhy = ""
            for (id in ids) { val f = fetchImage(base, c, id); if (f != null) files[id] = f else { failed++; if (firstWhy.isEmpty()) firstWhy = failWhy } }
            // Tệp ghi âm đính kèm (2026-11-14): cùng cách với ảnh, tải về crm_<id>.<đuôi> → hiện như 🎤 Ghi âm
            val audIds = LinkedHashSet<String>()
            for (i in 0 until arr.length()) arr.getJSONObject(i).optJSONArray("audios")?.let { aa ->
                for (k in 0 until aa.length()) aa.optJSONObject(k)?.optString("id")?.takeIf { it.isNotEmpty() }?.let { audIds += it }
            }
            val audFiles = HashMap<String, String>(); var audFailed = 0
            for (id in audIds) { val f = fetchAudio(base, c, id); if (f != null) audFiles[id] = f else audFailed++ }
            val n = Store.replaceCrm(arr, files, audFiles)
            // Báo rõ chung/riêng: nếu đã lưu mục RIÊNG trên CRM mà riêng = 0 thì Tên CS trong app chưa khớp tên tài khoản CRM (mục riêng chỉ gửi cho đúng chủ).
            "Đã cập nhật từ CRM ($n mục: chung $teamN, riêng $mineN" + (if (ids.isNotEmpty()) ", ${files.size} hình" else "") + (if (failed > 0) ", $failed hình lỗi" + (if (firstWhy.isNotEmpty()) " (lý do: $firstWhy)" else "") else "") +
                (if (audIds.isNotEmpty()) ", ${audFiles.size} ghi âm" else "") + (if (audFailed > 0) ", $audFailed ghi âm lỗi" else "") + ")" +
                (if (n == 0) " ⚠ CRM chưa có mục viết tắt nào cho bạn (tạo ở CRM → Zalo AI → ⌨️ Viết tắt)" else "") +
                (if (Store.orphaned > 0) " ℹ ${Store.orphaned} mục bạn đã cá nhân hoá không còn trên CRM → đã GIỮ thành mục riêng (thư mục Chung)" else "") +
                (if (n > 0 && mineN == 0) " ⚠ Chưa thấy mục RIÊNG của \"${name(c)}\": nếu bạn đã lưu mục riêng trên CRM thì Tên CS (☁ CRM) chưa giống tên tài khoản CRM" else "")
        } catch (e: Exception) {
            // Lỗi mạng hiện nguyên văn tiếng Anh ("Unable to resolve host…") người dùng không hiểu → nói rõ việc cần làm.
            when (e) {
                is java.net.UnknownHostException, is java.net.ConnectException -> "Không kết nối được mạng — kiểm tra Wi-Fi/4G rồi bấm ⋮ › Cập nhật từ CRM"
                is java.net.SocketTimeoutException -> "Mạng chậm nên chưa tải xong — thử lại ở ⋮ › Cập nhật từ CRM"
                else -> "Lỗi cập nhật CRM: ${e.message}"
            }
        } finally { busy.set(false) }
    }
}
