import com.duyen.vietat.ScrollTracker

// Test dò độ dời cuộn (JVM, không cần Android). Chạy: android-viettat/test/run-scroll-test.sh
var fails = 0
fun ok(c: Boolean, m: String) { println((if (c) "ok   " else "FAIL ") + m); if (!c) fails++ }

const val W = 1080
const val H = 2400
fun hash(x: Int, row: Int): Int { var h = row * 73856093 xor (x * 19349663); h = h xor (h ushr 13); h *= 1274126177; return (h xor (h ushr 16)) and 0xFF }

/** Trang cuộn: pixel (x, y) của khung = trang[x][y + scroll]. Kiểu "nhiễu" (rất dễ phân biệt). */
fun noisePage(scroll: Int) = ScrollTracker.Frame { x, y -> hash(x, y + scroll) }

/** Kiểu "tranh": các dải màu phẳng dài 30..200 hàng + nhiễu nhẹ (gần giống trang webtoon hơn). */
val bands: IntArray = run {
    val r = java.util.Random(7); val a = IntArray(20000); var y = 0
    while (y < a.size) { val len = 30 + r.nextInt(170); val v = r.nextInt(256); for (i in 0 until len) if (y + i < a.size) a[y + i] = v; y += len }
    a
}
fun artPage(scroll: Int) = ScrollTracker.Frame { x, y -> (bands[y + scroll + 100] + (hash(x, y + scroll) % 9) - 4).coerceIn(0, 255) }

/** Bản dịch ĐỨNG YÊN: phủ [l,t,r,b] bằng hoạ tiết riêng (giống chữ bản dịch) không đổi theo cuộn — nếu lẫn vào phép dò sẽ kéo kết quả về dy=0. */
fun withOverlay(f: ScrollTracker.Frame, l: Int, t: Int, r: Int, b: Int) = ScrollTracker.Frame { x, y -> if (x in l until r && y in t until b) hash(x + 7777, y) else f.lum(x, y) }

fun prof(f: ScrollTracker.Frame, mask: List<IntArray>? = null) = ScrollTracker.profile(f, W, H, mask)

fun main() {
    // 1) Cuộn lên 37px (nội dung đi lên → dy âm), nhiều loại trang.
    var e = ScrollTracker.estimate(prof(noisePage(500)), prof(noisePage(537)))
    ok(e == -37, "nhiễu: cuộn lên 37px → dy=-37 (có $e)")
    e = ScrollTracker.estimate(prof(artPage(500)), prof(artPage(537)))
    ok(e == -37, "tranh: cuộn lên 37px → dy=-37 (có $e)")

    // 2) Cuộn xuống (dy dương), nhỏ và lớn: 1px, 3px, 150px, 790px (< 1/3 chiều cao = 800).
    for (d in listOf(1, 3, 150, 790)) {
        e = ScrollTracker.estimate(prof(noisePage(2000)), prof(noisePage(2000 - d)))
        ok(e == d, "nhiễu: cuộn xuống ${d}px → dy=+$d (có $e)")
    }
    e = ScrollTracker.estimate(prof(artPage(3000)), prof(artPage(3000 - 211)))
    ok(e == 211, "tranh: cuộn xuống 211px → dy=+211 (có $e)")

    // 3) Đứng yên → 0.
    ok(ScrollTracker.estimate(prof(noisePage(500)), prof(noisePage(500))) == 0, "đứng yên → 0")
    ok(ScrollTracker.estimate(prof(artPage(500)), prof(artPage(500))) == 0, "tranh đứng yên → 0")

    // 4) Bản dịch ĐỨNG YÊN che phần lớn màn hình (10/12 cột, hàng 300..1500): có mask thì vẫn dò đúng; không mask thì bị lệch/từ chối.
    val ovL = 60; val ovR = 1020; val ovT = 300; val ovB = 1500
    val mask = listOf(intArrayOf(ovL - 12, ovT - 12, ovR + 12, ovB + 12))
    val pa = withOverlay(noisePage(1000), ovL, ovT, ovR, ovB); val pb = withOverlay(noisePage(1060), ovL, ovT, ovR, ovB)
    e = ScrollTracker.estimate(prof(pa, mask), prof(pb, mask))
    ok(e == -60, "bản dịch đứng yên che 1200 hàng, CÓ mask → vẫn dò đúng dy=-60 (có $e)")
    e = ScrollTracker.estimate(prof(pa), prof(pb))
    ok(e != -60, "KHÔNG mask → bị bản dịch làm sai/từ chối (có $e) — chứng tỏ mask cần thiết")

    // 5) Hai khung hoàn toàn khác nhau (đổi trang) → null, không bịa số.
    e = ScrollTracker.estimate(prof(noisePage(100)), prof(ScrollTracker.Frame { x, y -> hash(x + 5000, y + 99999) }))
    ok(e == null, "nội dung đổi hẳn → null (có $e)")

    // 6) Dời quá 1/3 chiều cao (900 > 800) → null.
    e = ScrollTracker.estimate(prof(noisePage(2000)), prof(noisePage(1100)))
    ok(e == null, "dời 900px (> 1/3 màn hình) → null (có $e)")

    // 7) Hình lặp (sọc chu kỳ 40): dy thật +10 nhưng +50, -30… cũng khớp; dùng hint để phá thế hoà.
    val stripes = { s: Int -> ScrollTracker.Frame { _, y -> if (((y + s) / 20) % 2 == 0) 40 else 200 } }
    e = ScrollTracker.estimate(prof(stripes(400)), prof(stripes(390)), hint = 10)
    ok(e == 10, "sọc lặp, hint=10 → chọn dy=10 (có $e)")
    e = ScrollTracker.estimate(prof(stripes(400)), prof(stripes(390 + 40)), hint = -30)
    ok(e == -30, "sọc lặp, hint=-30 → chọn dy=-30 (có $e)")

    // 8) Hồ sơ: hàng bị che hết cột mẫu → -1.
    val p = ScrollTracker.profile(noisePage(0), W, H, listOf(intArrayOf(0, 100, W, 200)))
    ok(p[150] == -1 && p[50] >= 0 && p[250] >= 0, "hàng bị che hết cột → -1, hàng khác bình thường")

    // 10) Trang tranh + nhiễu rất mạnh ở mỗi khung (±120, khác nhau giữa 2 khung): khớp đúng vị trí nhưng sai số còn > MAX_ERR dù tốt hơn hẳn "không dời" → null.
    fun noisyArt(scroll: Int, seed: Int) = ScrollTracker.Frame { x, y -> (bands[y + scroll + 100] + (hash(x + seed, y) % 241) - 120).coerceIn(0, 255) }
    e = ScrollTracker.estimate(prof(noisyArt(3000, 11)), prof(noisyArt(3037, 22)))
    ok(e == null, "nhiễu rất mạnh (sai số > MAX_ERR dù khớp hơn hẳn không dời) → null (có $e)")

    // 9) Khung ngắn → null.
    ok(ScrollTracker.estimate(IntArray(10), IntArray(10)) == null, "hồ sơ quá ngắn → null")

    println(if (fails == 0) "\nALL SCROLL TESTS PASSED" else "\nFAILED $fails")
    System.exit(if (fails == 0) 0 else 1)
}
