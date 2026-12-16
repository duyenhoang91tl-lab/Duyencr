package com.duyen.vietat

import android.content.Context
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue

/**
 * Nơi LƯU ghim + "dùng gần nhất" + kiểu sắp xếp của tab Viết tắt (SharedPreferences "snipusage", riêng từng máy, không đồng bộ lên server).
 * Dùng state của Compose nên đổi ghim/lần dùng là danh sách vẽ lại ngay. Logic thuần (xếp, cắt, mã hoá) ở SnipUsage.kt có test JVM.
 */
object SnipUsageStore {
    private const val FILE = "snipusage"
    var pinned by mutableStateOf<Set<String>>(emptySet()); private set
    var used by mutableStateOf<Map<String, Long>>(emptyMap()); private set
    /** true = xếp mẫu theo "dùng gần nhất"; false = thứ tự gốc (ghim luôn lên đầu ở cả hai kiểu). */
    var sortRecent by mutableStateOf(false); private set
    private var loaded = false

    private fun sp(c: Context) = c.applicationContext.getSharedPreferences(FILE, Context.MODE_PRIVATE)

    /** Đọc từ máy 1 lần (gọi lại không sao). */
    fun load(c: Context) {
        if (loaded) return
        val p = sp(c)
        pinned = SnipUsage.decodePinned(p.getString("pinned", null))
        used = SnipUsage.decodeUsed(p.getString("used", null))
        sortRecent = p.getBoolean("sort_recent", false)
        loaded = true
    }

    /** Bật/tắt ghim. Trả false nếu đã đủ [SnipUsage.MAX_PINNED] mẫu ghim mà còn ghim thêm (không đổi gì). */
    fun togglePin(c: Context, id: String): Boolean {
        load(c)
        val n = SnipUsage.togglePin(pinned, id) ?: return false
        pinned = n; sp(c).edit().putString("pinned", SnipUsage.encodePinned(n)).apply(); return true
    }

    /** Ghi nhận vừa chép/dùng mẫu [id] (để xếp "gần nhất"). */
    fun touch(c: Context, id: String, now: Long = System.currentTimeMillis()) {
        load(c)
        val n = SnipUsage.touch(used, id, now)
        used = n; sp(c).edit().putString("used", SnipUsage.encodeUsed(n)).apply()
    }

    fun setSortRecent(c: Context, on: Boolean) { load(c); sortRecent = on; sp(c).edit().putBoolean("sort_recent", on).apply() }

    /** Dọn ghim/lần dùng của mẫu không còn nữa; chỉ ghi lại khi thật sự có thay đổi. Gọi sau khi danh sách mẫu đã nạp xong (không gọi khi danh sách còn rỗng vì chưa nạp). */
    fun prune(c: Context, validIds: Set<String>) {
        load(c)
        if (validIds.isEmpty()) return
        val (p, u) = SnipUsage.prune(pinned, used, validIds)
        if (p.size == pinned.size && u.size == used.size) return
        pinned = p; used = u
        sp(c).edit().putString("pinned", SnipUsage.encodePinned(p)).putString("used", SnipUsage.encodeUsed(u)).apply()
    }
}
