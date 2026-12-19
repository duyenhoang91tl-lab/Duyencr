package com.duyen.vietat

import java.text.Normalizer

/**
 * LỌC MẪU VIẾT TẮT bằng chip bấm nhanh + ô tìm — bản điện thoại của bảng "\" trên máy tính (extension-pancake/pancake-viettat.js, Duyên yêu cầu 09/12/2026).
 * Thuần Kotlin (không Android) để chạy test trên JVM (test/run-snipfilter-test.sh).
 *
 * Ký tự tắt = [số sale][MÃ viết hoa][chữ thường…], vd 1TCchung5 = sale 1 + mã TC; 2CTeam → mã C (mã dài nhất khớp tiền tố trong dãy chữ HOA).
 * Không theo quy ước (vd "ch") → không có mã/sale. Các điều kiện AND với nhau; tìm nội dung bỏ dấu/hoa thường, mỗi từ phải có mặt.
 */
object SnipFilter {
    /** (mã, tên, màu chip) — GIỮ ĐỒNG BỘ với LEGEND của pancake-viettat.js. */
    val LEGEND = listOf(
        Triple("TC", "Tiếp cận", 0xFF3B6FB6.toInt()), Triple("TV", "Tư vấn", 0xFF1F9E8F.toInt()),
        Triple("BG", "Báo giá", 0xFFF08A24.toInt()), Triple("XL", "Xử lý từ chối", 0xFFD94545.toInt()),
        Triple("C", "Chốt", 0xFF3AA655.toInt()), Triple("G", "Giục chuyển khoản", 0xFF8E5BC2.toInt()),
        Triple("HD", "Hướng dẫn đo size", 0xFF3F51B5.toInt()), Triple("BH", "Bảo hành", 0xFFE8A33D.toInt()), Triple("CS", "Chăm sóc sau mua", 0xFFE0707A.toInt()),
    )
    /** Số đầu ký tự tắt → tên sale mặc định; admin gán lại ở CRM (Settings vtSaleMap) → Crm.pull lưu, Picker dùng [sanitizeSales] (12/2026). */
    val SALE_DEFAULT: Map<String, String> = linkedMapOf("1" to "Ngà", "2" to "Thủy", "3" to "Phương Anh", "4" to "Thương", "5" to "Nguyệt", "6" to "Ngọc")

    private val CODES = LEGEND.map { it.first }.sortedByDescending { it.length }
    private val ABBR_RE = Regex("^(\\d+)?([A-Z]*)")
    private val LETTER_RE = Regex("^[A-Z]{1,3}$")

    class Parsed(val sale: String, val code: String)
    /** Một mẫu rút gọn cho việc lọc: [folder] là tên thư mục hiển thị của app (vd "CRM · Túi tiền › Cổ"), [texts] là các lựa chọn chữ (không gồm hình/ghi âm). */
    class Row(val abbr: String, val keyword: String, val folder: String, val texts: List<String>)
    class Query(val code: String = "", val sale: String = "", val folder: String = "", val q: String = "") {
        val active get() = code.isNotEmpty() || sale.isNotEmpty() || folder.isNotEmpty() || q.isNotBlank()
    }

    /**
     * MÃ SALE CHỮ HOA do admin gán (VD NA, NHA — 12/2026), đã sắp DÀI NHẤT TRƯỚC. Chỉ để đọc ký tự tắt: NATCchung = sale NA + mã TC.
     * Đặt bởi [setSales] mỗi lần nạp bảng sale (Crm.saleMap); trống = chỉ mã số như cũ.
     */
    @Volatile var letterSales: List<String> = emptyList()
        private set
    fun setSales(m: Map<String, String>) { letterSales = m.keys.filter { LETTER_RE.matches(it) }.sortedByDescending { it.length } }

    fun parseAbbr(abbr: String, letters: List<String> = letterSales): Parsed {
        val m = ABBR_RE.find(abbr)!!
        var sale = m.groupValues[1].toIntOrNull()?.toString() ?: ""
        var run = m.groupValues[2]
        if (m.groupValues[1].isEmpty()) {
            val lk = letters.firstOrNull { abbr.startsWith(it) }
            if (lk != null) { sale = lk; run = Regex("^[A-Z]*").find(abbr.substring(lk.length))!!.value }
        }
        return Parsed(sale, CODES.firstOrNull { run.startsWith(it) } ?: "")
    }

    /**
     * Khoá chuẩn của 1 mã sale (giống _vtSaleKeyNorm_ ở GAS): số 1–2 chữ số (bỏ số 0 đầu) HOẶC 1–3 chữ cái (viết HOA); mã chữ trùng / bắt đầu bằng / là tiền tố của MÃ HOA
     * (TC, TV, BG, XL, C, G, HD, BH, CS) bị loại vì dễ đọc nhầm. Không hợp lệ → "".
     */
    fun saleKeyNorm(k0: String): String {
        val k = k0.trim()
        if (Regex("^[0-9]{1,2}$").matches(k)) return k.toInt().toString()
        if (!Regex("^[A-Za-z]{1,3}$").matches(k)) return ""
        val up = k.uppercase()
        return if (CODES.any { up.startsWith(it) || it.startsWith(up) }) "" else up
    }

    /**
     * Lọc bảng gán sale từ CRM (giống vietTatSaleMap_ ở GAS): khoá là số 1-2 chữ số ("01" = "1") HOẶC 1-3 chữ cái ("na" = "NA"; xem [saleKeyNorm]), khoá chuẩn thắng,
     * tên cắt 40 ký tự, tối đa 30, xếp SỐ tăng dần rồi CHỮ A–Z; rỗng/hỏng → [SALE_DEFAULT].
     */
    fun sanitizeSales(m: Map<String, String>?): Map<String, String> {
        val out = HashMap<String, String>()
        m?.forEach { (k0, v0) ->
            val k = k0.trim(); val name = v0.trim().take(40); val norm = saleKeyNorm(k)
            if (norm.isNotEmpty() && name.isNotEmpty() && (out.size < 30 || out.containsKey(norm))) {
                if (k != norm && out.containsKey(norm)) return@forEach
                out[norm] = name
            }
        }
        if (out.isEmpty()) return SALE_DEFAULT
        return out.entries.sortedWith(compareBy<Map.Entry<String, String>>({ !it.key[0].isDigit() }, { if (it.key[0].isDigit()) it.key.toInt() else 0 }, { it.key }))
            .associateTo(LinkedHashMap()) { it.key to it.value }
    }

    fun fold(s: String): String = Normalizer.normalize(s.lowercase().replace('đ', 'd'), Normalizer.Form.NFD).replace(Regex("\\p{M}+"), "")

    /** Tên thư mục cấp 1: "CRM · Túi tiền › Cổ" → "Túi tiền"; "CRM · Của tôi · Áo › Cổ" → "Áo"; "CRM · Chung" / "Chung" → "Chung". */
    fun topFolder(folderName: String): String {
        var n = folderName.trim()
        if (n.startsWith("CRM · ")) n = n.removePrefix("CRM · ")
        if (n.startsWith("Của tôi · ")) n = n.removePrefix("Của tôi · ") else if (n == "Của tôi") return ""
        return n.substringBefore(" › ").trim()
    }

    /** Các thư mục cấp 1 (không trùng, xếp theo tên) để làm chip. */
    fun folders(rows: List<Row>): List<String> = rows.map { topFolder(it.folder) }.filter { it.isNotEmpty() }.distinct().sortedWith(compareBy(java.text.Collator.getInstance(java.util.Locale.forLanguageTag("vi"))) { it })

    fun matches(r: Row, qr: Query): Boolean {
        val p = parseAbbr(r.abbr)
        if (qr.code.isNotEmpty() && p.code != qr.code) return false
        if (qr.sale.isNotEmpty() && p.sale != qr.sale) return false
        if (qr.folder.isNotEmpty() && topFolder(r.folder) != qr.folder) return false
        val toks = fold(qr.q).split(Regex("[\\s.,;]+")).filter { it.isNotEmpty() }   // 12/2026: cùng cách tách với searchScore — "kim.tui", "bao,gia" cũng là 2 từ
        if (toks.isNotEmpty()) {
            val t = fold((listOf(r.abbr, r.keyword, r.folder) + r.texts).joinToString(" "))
            if (!toks.all { t.contains(it) }) return false
        }
        return true
    }

    fun filter(rows: List<Row>, qr: Query): List<Row> = rows.filter { matches(it, qr) }

    /**
     * TÌM Ở TAB VIẾT TẮT (Duyên 12/2026, giống tìm thông minh của web CRM): gõ NHIỀU TỪ (cách nhau dấu cách/chấm/phẩy), không phân biệt dấu/hoa thường,
     * mẫu phải chứa ĐỦ các từ ở viết tắt / từ khoá / nội dung. Trả -1 nếu không khớp; còn lại là điểm — khớp VIẾT TẮT điểm cao nhất (xếp lên đầu).
     * Ô tìm trống → 0 (giữ nguyên thứ tự).
     */
    fun searchScore(abbr: String, keyword: String, texts: List<String>, q: String): Int {
        val toks = fold(q).split(Regex("[\\s.,;]+")).filter { it.isNotEmpty() }
        if (toks.isEmpty()) return 0
        val a = fold(abbr); val a2 = a.replace(Regex("^\\d+"), ""); val k = fold(keyword); val body = fold(texts.joinToString(" "))
        var sc = 0
        for (t in toks) {
            val inAbbr = a.contains(t); val inKey = k.contains(t); val inBody = body.contains(t)
            if (!inAbbr && !inKey && !inBody) return -1
            if (a == t || a2 == t) sc += 100 else if (a2.startsWith(t)) sc += 60 else if (inAbbr) sc += 40
            if (inKey) sc += 20
            if (inBody) sc += 1
        }
        return sc
    }

    /** Ô tìm TRONG dropdown (CS / Chủ đề): lọc (giá trị, nhãn) theo nhãn, không dấu + không phân biệt hoa thường; ô trống = giữ nguyên. */
    fun filterItems(items: List<Pair<String, String>>, q: String): List<Pair<String, String>> {
        val f = fold(q).trim()
        return if (f.isEmpty()) items else items.filter { fold(it.second).contains(f) }
    }

    /** Số mẫu hiện mỗi "trang" của bảng chọn (40 mẫu đầu, bấm "Xem thêm" ra thêm 40). */
    const val PAGE = 40
    /** Số mẫu đang hiện khi có [total] mẫu khớp và đã mở [pages] trang (pages<1 coi như 1). */
    fun shown(total: Int, pages: Int): Int = minOf(maxOf(total, 0), PAGE * maxOf(pages, 1))
    /** Số mẫu còn lại chưa hiện (>0 thì hiện nút "Xem thêm"). */
    fun remaining(total: Int, pages: Int): Int = maxOf(total, 0) - shown(total, pages)
}
