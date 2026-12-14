package com.duyen.vietat

import androidx.compose.runtime.mutableStateListOf
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/** Lưu combo cục bộ vào filesDir/combos.json. [Store] gọi [init], [usedMedia] (giữ ảnh khi dọn media) và xuất/nhập cùng file sao lưu .zip. */
object ComboStore {
    val combos = mutableStateListOf<Combo>()
    private var file: File? = null
    /** false = combos.json đọc lỗi: KHÔNG ghi đè file và KHÔNG xoá ảnh combo. */
    private var readable = true

    fun init(dir: File) {
        if (file != null) return
        val f = File(dir, "combos.json"); file = f
        if (f.exists()) readable = runCatching { merge(f.readText()) }.isSuccess
    }

    /** Ảnh đang được combo dùng; null = chưa biết (chưa nạp / đọc lỗi) → nơi dọn media phải giữ mọi ảnh "combo_". */
    fun usedMedia(): Set<String>? = if (file == null || !readable) null else combos.flatMap { it.images }.toSet()

    fun upsert(c: Combo) {
        val i = combos.indexOfFirst { it.id == c.id }
        if (i >= 0) combos[i] = c else combos += c
        save()
    }

    fun delete(id: String) { combos.removeAll { it.id == id }; save() }

    fun toJson(): String = JSONArray().also { a ->
        combos.forEach {
            a.put(JSONObject().put("id", it.id).put("name", it.name).put("text", it.text).put("template", it.template)
                .put("images", JSONArray(it.images)).put("updatedAt", it.updatedAt))
        }
    }.toString()

    /** Gộp theo id: bản mới hơn (hoặc bằng) thắng; combo chỉ có trên máy được giữ. JSON hỏng → ném lỗi, không đổi gì. */
    private fun merge(json: String) {
        val a = JSONArray(json)
        val read = (0 until a.length()).map { i ->
            val j = a.getJSONObject(i); val im = j.optJSONArray("images") ?: JSONArray()
            Combo(j.getString("id"), j.getString("name"), j.optString("text"), j.optString("template"),
                (0 until im.length()).map { im.getString(it) }, j.optLong("updatedAt", 1))
        }
        read.forEach { c ->
            val i = combos.indexOfFirst { it.id == c.id }
            if (i < 0) combos += c else if (c.updatedAt >= combos[i].updatedAt) combos[i] = c
        }
    }

    fun importJson(json: String) { if (runCatching { merge(json) }.isSuccess) save() }

    private fun save() { if (readable) file?.writeText(toJson()) }
}
