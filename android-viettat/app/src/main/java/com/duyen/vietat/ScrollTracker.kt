package com.duyen.vietat

/**
 * Dò ĐỘ DỜI DỌC của nội dung giữa 2 khung hình (kéo cuộn webtoon) — thuần Kotlin, không phụ thuộc Android → test được trên JVM
 * (android-viettat/test/ScrollTrackerTest.kt + run-scroll-test.sh).
 *
 * Vì sao cần: bản dịch vẽ theo toạ độ màn hình nên khi cuộn nó đứng yên còn nội dung chạy đi → lệch. Trước đây xoá bản dịch rồi dịch lại sau
 * khi dừng; nay dò xem nội dung đã dời bao nhiêu pixel để TRƯỢT bản dịch theo tay, dừng cuộn mới dịch lại để chuẩn lại vị trí.
 *
 * Cách làm: mỗi khung hình thu về 1 "hồ sơ hàng" ([profile]): với mỗi hàng pixel y lấy trung bình độ sáng ở [COLS] cột mẫu.
 * Nội dung cuộn dọc = hồ sơ bị dịch đi nguyên khối. [estimate] tìm độ dời dy làm 2 hồ sơ khớp nhất: dò THÔ (khối 4 hàng, ±1/3 chiều cao)
 * rồi dò TINH từng pixel quanh kết quả thô. Chỉ trả kết quả khi khớp rõ (sai số thấp và tốt hơn hẳn so với "không dời"), nếu không trả null
 * để nơi gọi quay về cách cũ (xoá bản dịch). Điểm mẫu nằm trong vùng bản dịch đang vẽ ([profile] tham số mask) bị bỏ qua — bản dịch đứng yên
 * hoặc đã dời khác nội dung sẽ làm lệch kết quả nếu để lẫn vào.
 *
 * Quy ước dấu: dy > 0 = nội dung đi XUỐNG dy pixel (người dùng kéo xuống), tức cur[y] ≈ prev[y - dy].
 */
object ScrollTracker {
    const val COLS = 12
    private const val MIN_VALID_COLS = 4          // hàng có ít hơn số cột mẫu hợp lệ này → coi là không dùng được (-1)
    private const val STATIC_ERR = 1.5            // sai số ≤ mức này khi không dời → màn hình đứng yên (dy = 0)
    const val MAX_ERR = 12.0                      // sai số tốt nhất phải ≤ mức này (thang 0..255)
    const val BEST_VS_STILL = 0.5                 // và ≤ nửa sai số khi không dời, nếu không là khớp mơ hồ → từ chối
    private const val TIE = 0.5                   // các độ dời chênh sai số ≤ mức này coi như hoà → chọn cái gần dự đoán (hint) nhất
    private const val COARSE = 4

    /** Truy cập độ sáng (0..255) của pixel (x, y). */
    fun interface Frame { fun lum(x: Int, y: Int): Int }

    /**
     * Hồ sơ hàng của khung w×h. [mask] = danh sách hình chữ nhật [trái, trên, phải, dưới] cần bỏ qua (vùng bản dịch đang vẽ).
     * profile[y] = -1 nếu hàng đó còn quá ít cột mẫu hợp lệ.
     */
    fun profile(f: Frame, w: Int, h: Int, mask: List<IntArray>? = null): IntArray {
        val xs = IntArray(COLS) { (it * 2 + 1) * w / (COLS * 2) }
        val out = IntArray(h)
        for (y in 0 until h) {
            var sum = 0
            var n = 0
            for (x in xs) {
                if (mask != null && inMask(mask, x, y)) continue
                sum += f.lum(x, y)
                n++
            }
            out[y] = if (n >= MIN_VALID_COLS) sum / n else -1
        }
        return out
    }

    private fun inMask(mask: List<IntArray>, x: Int, y: Int): Boolean {
        for (r in mask) if (x >= r[0] && x < r[2] && y >= r[1] && y < r[3]) return true
        return false
    }

    /** Sai số trung bình tuyệt đối giữa cur[y] và prev[y - dy] trên các hàng cùng hợp lệ; null nếu quá ít hàng so sánh được. */
    private fun err(prev: IntArray, cur: IntArray, dy: Int, n: Int): Double? {
        var sum = 0L
        var m = 0
        val lo = maxOf(0, dy)
        val hi = minOf(n, n + dy)
        for (y in lo until hi) {
            val a = cur[y]
            val b = prev[y - dy]
            if (a < 0 || b < 0) continue
            sum += Math.abs(a - b)
            m++
        }
        if (m < maxOf(20, n / 8)) return null
        return sum.toDouble() / m
    }

    /** Gộp [c] hàng thành 1 (trung bình các hàng hợp lệ; cần ≥ c-1 hàng hợp lệ, không thì -1). */
    private fun coarse(a: IntArray, c: Int, cn: Int): IntArray {
        val out = IntArray(cn)
        for (i in 0 until cn) {
            var s = 0
            var k = 0
            for (j in 0 until c) { val v = a[i * c + j]; if (v >= 0) { s += v; k++ } }
            out[i] = if (k >= c - 1) s / k else -1
        }
        return out
    }

    /** Trong các độ dời [from]..[to] chọn cái sai số nhỏ nhất; hoà (chênh ≤ [TIE]) thì chọn cái gần [hint] nhất. null nếu không độ dời nào so sánh được. */
    private fun pick(from: Int, to: Int, hint: Int, errOf: (Int) -> Double?): Pair<Int, Double>? {
        var minErr = Double.MAX_VALUE
        val errs = LinkedHashMap<Int, Double>()
        for (d in from..to) { val e = errOf(d) ?: continue; errs[d] = e; if (e < minErr) minErr = e }
        if (errs.isEmpty()) return null
        var best = 0; var bestDist = Int.MAX_VALUE
        for ((d, e) in errs) {
            if (e > minErr + TIE) continue
            val dist = Math.abs(d - hint)
            if (dist < bestDist || (dist == bestDist && e < (errs[best] ?: Double.MAX_VALUE))) { best = d; bestDist = dist }
        }
        return Pair(best, errs[best]!!)
    }

    /**
     * Độ dời dọc (pixel) của nội dung từ khung [prev] sang khung [cur]; 0 = đứng yên; null = không chắc (khớp mơ hồ, dời quá 1/3 màn hình,
     * hoặc nội dung đổi hẳn). [hint] = độ dời của lần dò trước (cuộn thường đều) dùng để phá thế hoà khi hình lặp (sọc, nền trơn).
     */
    fun estimate(prev: IntArray, cur: IntArray, hint: Int = 0): Int? {
        val n = minOf(prev.size, cur.size)
        if (n < 64) return null
        val e0 = err(prev, cur, 0, n) ?: return null
        if (e0 <= STATIC_ERR) return 0
        val maxShift = n / 3
        val cn = n / COARSE
        val pc = coarse(prev, COARSE, cn)
        val cc = coarse(cur, COARSE, cn)
        val maxK = maxShift / COARSE
        val rough = pick(-maxK, maxK, hint / COARSE) { k -> err(pc, cc, k, cn) } ?: return null
        val k0 = rough.first * COARSE
        val fine = pick(k0 - COARSE, k0 + COARSE, hint) { d -> if (Math.abs(d) > maxShift) null else err(prev, cur, d, n) } ?: return null
        val dy = fine.first
        val e = fine.second
        if (e > MAX_ERR || e > e0 * BEST_VS_STILL) return null
        return dy
    }
}
