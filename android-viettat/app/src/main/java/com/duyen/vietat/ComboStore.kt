package com.duyen.vietat

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.atomic.AtomicBoolean

/**
 * Kho combo của app: ĐỌC combo từ CRM (GAS action=comboList) và nhớ bản gần nhất (mở bảng chọn là có ngay, mạng chậm vẫn dùng được);
 * tải ảnh combo về thư mục media dưới tên combo_<mã>_<n>.<đuôi> để hiện/chèn như ảnh của mẫu viết tắt.
 * TẠO/SỬA combo làm ở tab 🎁 Combo của app (trang web viettat.html?combo=1 → GAS comboSave, chỉ admin).
 */
object Combos {
    private val busy = AtomicBoolean(false)
    private fun prefs(c: Context) = c.getSharedPreferences("combos", 0)

    fun parse(raw: String): List<Combo> = runCatching {
        val a = JSONArray(raw)
        (0 until a.length()).mapNotNull { i ->
            val j = a.getJSONObject(i)
            val code = j.optString("code").trim(); val name = j.optString("name").trim()
            if (code.isEmpty() || name.isEmpty()) return@mapNotNull null
            val ims = j.optJSONArray("images")?.let { ia -> (0 until ia.length()).map { ia.getString(it) }.filter { it.startsWith("http") } } ?: emptyList()
            Combo(code, name, j.optLong("priceVnd"), j.optString("text"), j.optString("template"), ims, j.optBoolean("usable", true), j.optString("statusLabel"), j.optString("keywords"))
        }
    }.getOrDefault(emptyList())

    /** Bản đã lưu lần gần nhất (đã sắp: đang áp dụng lên trước). */
    fun cached(c: Context): List<Combo> = ComboOpts.sorted(parse(prefs(c).getString("rows", "").orEmpty()))

    private fun http(url: String): ByteArray? = try {
        val con = URL(url).openConnection() as HttpURLConnection
        con.requestMethod = "GET"; con.connectTimeout = 15000; con.readTimeout = 40000; con.instanceFollowRedirects = true
        val code = con.responseCode
        val b = if (code < 400) con.inputStream.use { it.readBytes() } else null
        con.disconnect(); b
    } catch (e: Exception) { null }

    /** Chạy trên luồng nền. Tải danh sách combo mới nhất từ CRM và lưu lại; true = thành công. */
    fun refresh(c: Context): Boolean {
        if (!busy.compareAndSet(false, true)) return false
        return try {
            val base = Crm.url(c)
            val body = http(base + (if (base.contains('?')) "&" else "?") + "action=comboList") ?: return false
            val j = JSONObject(String(body))
            if (!j.optBoolean("ok")) return false
            val rows = j.optJSONArray("rows") ?: return false
            prefs(c).edit().putString("rows", rows.toString()).apply()
            true
        } catch (e: Exception) { false } finally { busy.set(false) }
    }

    private fun fileOf(co: Combo, i: Int) = ComboOpts.imageFile(co.code, i, co.images[i])

    /** Ảnh của combo ĐÃ có sẵn trên máy (không tải thêm) — theo đúng thứ tự ảnh của combo. */
    fun haveImages(co: Combo): List<String> = co.images.indices.map { fileOf(co, it) }.filter { f -> File(Store.mediaDir, f).let { it.exists() && it.length() > 0 } }

    /** Chạy trên luồng nền. Tải ảnh còn thiếu (≤6MB/ảnh), trả về danh sách tên file đã có (theo thứ tự ảnh của combo). */
    fun downloadImages(co: Combo): List<String> {
        co.images.indices.forEach { i ->
            val f = File(Store.mediaDir, fileOf(co, i))
            if (f.exists() && f.length() > 0) return@forEach
            val b = http(co.images[i]) ?: return@forEach
            if (b.isNotEmpty() && b.size <= 6 * 1024 * 1024) runCatching { f.writeBytes(b) }
        }
        return haveImages(co)
    }
}
