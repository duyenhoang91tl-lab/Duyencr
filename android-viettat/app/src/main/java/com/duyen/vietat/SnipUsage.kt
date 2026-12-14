package com.duyen.vietat

/**
 * GHIM + "DÙNG GẦN NHẤT" cho tab Viết tắt (Duyên yêu cầu 14/12/2026). Thuần Kotlin (không Android) để test trên JVM (test/run-snipusage-test.sh).
 * Khoá = Snippet.id (mục CRM là "crm_<id máy chủ>" nên ổn định qua các lần ☁ CRM). Lưu ở SnipUsageStore.kt (SharedPreferences, riêng từng máy).
 */
object SnipUsage {
    /** Giữ tối đa chừng này mục "đã dùng" (cắt mục cũ nhất) để bộ nhớ không phình mãi. */
    const val MAX_USED = 300
    /** Tối đa số mẫu ghim (ghim quá nhiều thì mất ý nghĩa "lên đầu"). */
    const val MAX_PINNED = 30

    /**
     * Xếp lại danh sách [ids] (đã theo thứ tự cần: liên quan khi đang tìm / thứ tự gốc):
     * mẫu GHIM luôn lên đầu (giữ thứ tự gốc trong nhóm ghim), rồi — nếu [recent] — mẫu đã dùng xếp theo gần nhất trước, mẫu chưa dùng giữ thứ tự gốc ở cuối.
     * [recent]=false: chỉ đẩy ghim lên đầu. Sắp xếp ổn định (không đảo thứ tự các mục bằng nhau).
     */
    fun order(ids: List<String>, pinned: Set<String>, used: Map<String, Long>, recent: Boolean): List<String> {
        val pin = ids.filter { it in pinned }
        val rest = ids.filter { it !in pinned }
        if (!recent) return pin + rest
        val usedRest = rest.filter { used.containsKey(it) }.sortedByDescending { used[it] }   // sortedByDescending ổn định
        val fresh = rest.filter { !used.containsKey(it) }
        return pin + usedRest + fresh
    }

    /** Ghi nhận vừa dùng [id] lúc [now]; vượt [MAX_USED] thì bỏ mục cũ nhất. Trả bản đồ MỚI (không sửa bản cũ). */
    fun touch(used: Map<String, Long>, id: String, now: Long): Map<String, Long> {
        val m = LinkedHashMap(used); m[id] = now
        if (m.size > MAX_USED) m.entries.sortedBy { it.value }.take(m.size - MAX_USED).forEach { m.remove(it.key) }
        return m
    }

    /** Bật/tắt ghim [id]. Đã đủ [MAX_PINNED] mà ghim thêm → trả nguyên (null = không đổi được). */
    fun togglePin(pinned: Set<String>, id: String): Set<String>? =
        if (id in pinned) pinned - id else if (pinned.size >= MAX_PINNED) null else pinned + id

    /** Bỏ các id không còn mẫu nào (mẫu bị xoá / CRM đã xoá) khỏi ghim + đã dùng. */
    fun prune(pinned: Set<String>, used: Map<String, Long>, valid: Set<String>): Pair<Set<String>, Map<String, Long>> =
        pinned.filter { it in valid }.toSet() to used.filterKeys { it in valid }

    // ---- Mã hoá để lưu chuỗi: id không chứa ký tự xuống dòng; dùng \n phân cách, "id\tmốc" cho đã dùng. Dòng hỏng bị bỏ qua. ----
    fun encodePinned(p: Set<String>): String = p.filter { it.isNotEmpty() && '\n' !in it }.joinToString("\n")
    fun decodePinned(s: String?): Set<String> = s.orEmpty().split('\n').filter { it.isNotEmpty() }.toCollection(LinkedHashSet())
    fun encodeUsed(u: Map<String, Long>): String = u.entries.filter { it.key.isNotEmpty() && '\n' !in it.key && '\t' !in it.key }.joinToString("\n") { it.key + "\t" + it.value }
    fun decodeUsed(s: String?): Map<String, Long> {
        val m = LinkedHashMap<String, Long>()
        for (line in s.orEmpty().split('\n')) {
            val i = line.lastIndexOf('\t'); if (i <= 0) continue
            val t = line.substring(i + 1).toLongOrNull() ?: continue
            m[line.substring(0, i)] = t
        }
        return m
    }
}
