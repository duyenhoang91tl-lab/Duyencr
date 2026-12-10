package com.duyen.dichmanhinh

/**
 * Gom các DÒNG chữ OCR thành BONG BÓNG thoại truyện tranh (thuần Kotlin, không phụ thuộc Android → test được trên JVM,
 * xem android-viettat/test/ComicBubblesTest.kt + run-comic-test.sh).
 *
 * Vì sao cần: ML Kit trả "khối chữ" theo bố cục trang, không theo bong bóng — một bong bóng hay bị tách thành nhiều khối,
 * còn 2 bong bóng sát nhau lại bị dính làm 1. Dịch từng dòng thì câu bị cắt vụn, nghĩa sai. Ở đây gom theo hình học:
 *  - Chữ NGANG: các dòng xếp chồng, chồng lấn theo chiều ngang đủ lớn, khe dọc nhỏ so với chiều cao dòng, cỡ chữ gần nhau.
 *  - Chữ DỌC (manga Nhật/Trung, cột chữ cao hẹp): các cột đứng cạnh nhau, chồng lấn theo chiều dọc, khe ngang nhỏ; đọc từ PHẢI sang TRÁI.
 *  - Khác ngôn ngữ ([Line.src]) hoặc khác kiểu (ngang/dọc) thì không gom. Hiệu ứng âm thanh (chữ to hơn hẳn) không dính vào thoại.
 */
object ComicBubbles {
    /** Một dòng chữ OCR. Toạ độ = pixel ảnh chụp. [src] = nhóm ngôn ngữ (vd "zh", "ja", "ko", "en", "latin?"). */
    class Line(val l: Int, val t: Int, val r: Int, val b: Int, val text: String, val src: String) {
        val w get() = (r - l).coerceAtLeast(1)
        val h get() = (b - t).coerceAtLeast(1)
        /** Cột chữ dọc: cao ≥ 2× rộng, tránh nhầm chữ ngắn "A", "!" thành dọc. */
        val vertical get() = h >= w * 2f
    }

    class Group(val l: Int, val t: Int, val r: Int, val b: Int, val src: String, val vertical: Boolean, val lines: List<Line>) {
        /** Văn bản đã ghép theo thứ tự đọc (xem [joinText]). */
        val text: String get() = joinText(lines, src, vertical)
    }

    // Ngưỡng — đã chỉnh bằng test; đổi thì chạy lại test-comic.
    const val MIN_OVERLAP = 0.35f      // chồng lấn tối thiểu (theo chiều song song với mép dòng), so với dòng ngắn hơn
    const val MAX_GAP = 0.9f           // khe tối đa so với cỡ chữ (chiều cao dòng ngang / bề rộng cột dọc) nhỏ hơn
    const val MAX_SIZE_RATIO = 1.8f    // cỡ chữ lệch quá mức này → khác loại (thoại vs hiệu ứng âm thanh/tiêu đề)

    fun group(lines: List<Line>): List<Group> {
        val n = lines.size
        val parent = IntArray(n) { it }
        fun find(x: Int): Int { var a = x; while (parent[a] != a) { parent[a] = parent[parent[a]]; a = parent[a] }; return a }
        for (i in 0 until n) for (j in i + 1 until n) if (linked(lines[i], lines[j])) parent[find(i)] = find(j)
        val buckets = LinkedHashMap<Int, MutableList<Line>>()
        for (i in 0 until n) buckets.getOrPut(find(i)) { ArrayList() }.add(lines[i])
        val out = ArrayList<Group>()
        for (ls in buckets.values) {
            out.add(Group(ls.minOf { it.l }, ls.minOf { it.t }, ls.maxOf { it.r }, ls.maxOf { it.b }, ls[0].src, ls[0].vertical, ls))
        }
        // Thứ tự đọc: trên → dưới, cùng hàng thì phải → trái nếu là chữ dọc, trái → phải nếu ngang.
        return out.sortedWith(compareBy<Group> { it.t / 40 }.thenBy { if (it.vertical) -it.r else it.l })
    }

    private fun overlap(a1: Int, a2: Int, b1: Int, b2: Int): Int = minOf(a2, b2) - maxOf(a1, b1)   // âm = có khe hở
    private fun len(a1: Int, a2: Int) = (a2 - a1).coerceAtLeast(1)

    private fun linked(a: Line, b: Line): Boolean {
        if (a.src != b.src || a.vertical != b.vertical) return false
        if (a.vertical) {   // cột chữ dọc: cạnh nhau, chồng lấn theo chiều dọc
            val ov = overlap(a.t, a.b, b.t, b.b)
            if (ov < MIN_OVERLAP * minOf(a.h, b.h)) return false
            val gap = -overlap(a.l, a.r, b.l, b.r)
            val sa = a.w; val sb = b.w
            if (maxOf(sa, sb).toFloat() / minOf(sa, sb) > MAX_SIZE_RATIO) return false
            return gap <= MAX_GAP * minOf(sa, sb)
        }
        val ov = overlap(a.l, a.r, b.l, b.r)
        if (ov < MIN_OVERLAP * minOf(a.w, b.w)) return false
        val gap = -overlap(a.t, a.b, b.t, b.b)
        val ha = a.h; val hb = b.h
        if (maxOf(ha, hb).toFloat() / minOf(ha, hb) > MAX_SIZE_RATIO) return false
        return gap <= MAX_GAP * minOf(ha, hb)
    }

    /**
     * Ghép chữ các dòng thành 1 câu: chữ Hán/Nhật không cần dấu cách; chữ Latin nối bằng dấu cách, dòng kết thúc bằng "-" thì nối liền từ.
     * Truyện Anh hay viết HOA TOÀN BỘ — ML Kit dịch kém → hạ về chữ thường, viết hoa chữ đầu câu.
     */
    fun joinText(lines: List<Line>, src: String, vertical: Boolean): String {
        val ordered = if (vertical) lines.sortedWith(compareBy({ -(it.l + it.r) / 2 / 8 }, { it.t }))   // cột phải trước
                      else lines.sortedWith(compareBy({ it.t / 6 }, { it.l }))
        val cjk = src == "zh" || src == "ja"
        val sb = StringBuilder()
        for (ln in ordered) {
            val s = ln.text.replace('\n', ' ').trim()
            if (s.isEmpty()) continue
            if (sb.isEmpty()) { sb.append(s); continue }
            when {
                cjk -> sb.append(s)
                sb.endsWith("-") && sb.length >= 2 && sb[sb.length - 2].isLetter() -> { sb.setLength(sb.length - 1); sb.append(s) }
                else -> sb.append(' ').append(s)
            }
        }
        var t = sb.toString().trim()
        if (!cjk && t.any { it.isLetter() } && t == t.uppercase()) t = sentenceCase(t)
        return t
    }

    private fun sentenceCase(s: String): String {
        val low = s.lowercase()
        val sbd = StringBuilder(low.length)
        var cap = true
        for (c in low) {
            if (cap && c.isLetter()) { sbd.append(c.uppercaseChar()); cap = false } else sbd.append(c)
            if (c == '.' || c == '!' || c == '?') cap = true
        }
        return sbd.toString()
    }
}
