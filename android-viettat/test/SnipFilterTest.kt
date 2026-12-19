import com.duyen.vietat.SnipFilter
import com.duyen.vietat.SnipFilter.Query
import com.duyen.vietat.SnipFilter.Row

var fails = 0
fun check(name: String, ok: Boolean) { if (!ok) { fails++; println("SAI: $name") } }

fun main() {
    // parseAbbr: sale + mã dài nhất khớp tiền tố
    SnipFilter.parseAbbr("1TCchung5").let { check("1TCchung5", it.sale == "1" && it.code == "TC") }
    SnipFilter.parseAbbr("2CTeam").let { check("2CTeam→C", it.sale == "2" && it.code == "C") }
    SnipFilter.parseAbbr("3XLgia").let { check("3XLgia", it.sale == "3" && it.code == "XL") }
    SnipFilter.parseAbbr("5CSsau").let { check("5CSsau→CS không phải C", it.sale == "5" && it.code == "CS") }
    SnipFilter.parseAbbr("ch").let { check("ch không theo quy ước", it.sale == "" && it.code == "") }
    SnipFilter.parseAbbr("TVkim").let { check("TV không số", it.sale == "" && it.code == "TV") }
    SnipFilter.parseAbbr("").let { check("rỗng", it.sale == "" && it.code == "") }

    // thư mục cấp 1
    check("top1", SnipFilter.topFolder("CRM · Túi tiền › Cổ") == "Túi tiền")
    check("top2", SnipFilter.topFolder("CRM · Của tôi · Áo › Cổ") == "Áo")
    check("top3", SnipFilter.topFolder("CRM · Chung") == "Chung")
    check("top4", SnipFilter.topFolder("CRM · Của tôi") == "")
    check("top5", SnipFilter.topFolder("Chung") == "Chung")

    // mã BH (Bảo hành) có trong chú giải; sale "01" = "1"
    check("LEGEND có BH", SnipFilter.LEGEND.any { it.first == "BH" } && SnipFilter.LEGEND.size == 9)
    SnipFilter.parseAbbr("4BHcUTSLi54").let { check("4BHc → sale 4 + BH", it.sale == "4" && it.code == "BH") }
    SnipFilter.parseAbbr("01TCx").let { check("01TC → sale chuẩn hoá 1", it.sale == "1" && it.code == "TC") }
    // bảng sale admin gán (giống GAS vietTatSaleMap_)
    check("sale: null → mặc định", SnipFilter.sanitizeSales(null) == SnipFilter.SALE_DEFAULT)
    check("sale: rỗng → mặc định", SnipFilter.sanitizeSales(emptyMap()) == SnipFilter.SALE_DEFAULT)
    check("sale: toàn rác → mặc định", SnipFilter.sanitizeSales(mapOf("@" to "x", "1" to "  ", "123" to "dài", "a b" to "y")) == SnipFilter.SALE_DEFAULT)
    SnipFilter.sanitizeSales(mapOf("7" to " Hạnh ", "1" to "Lan", "2" to "Mai")).let { check("sale: cắt khoảng trắng + xếp theo số", it.keys.toList() == listOf("1", "2", "7") && it["7"] == "Hạnh") }
    SnipFilter.sanitizeSales(linkedMapOf("01" to "Lan", "1" to "Mai")).let { check("sale: khoá chuẩn 1 thắng 01", it.size == 1 && it["1"] == "Mai") }
    SnipFilter.sanitizeSales(linkedMapOf("1" to "Mai", "01" to "Lan")).let { check("sale: khoá chuẩn thắng dù đứng trước", it.size == 1 && it["1"] == "Mai") }
    check("sale: tên cắt 40", SnipFilter.sanitizeSales(mapOf("1" to "x".repeat(100)))["1"]!!.length == 40)
    check("sale: tối đa 30", SnipFilter.sanitizeSales((0..59).associate { it.toString() to "S$it" }).size == 30)

 // MÃ SALE CHỮ (VD NA): khoá chuẩn HOA, số trước chữ sau, loại mã dễ nhầm với mã hoá, mã dài nhất khớp trước
    check("key: na → NA", SnipFilter.saleKeyNorm("na") == "NA" && SnipFilter.saleKeyNorm(" NHA ") == "NHA" && SnipFilter.saleKeyNorm("01") == "1" && SnipFilter.saleKeyNorm("10") == "10")
    for (bad in listOf("C", "T", "TC", "TCA", "G", "H", "HD", "B", "BHX", "CS", "CA", "XLA", "x", "BGX", "NAAA", "a1", "@", "", "123"))
        check("key xấu: $bad", SnipFilter.saleKeyNorm(bad) == "")
    SnipFilter.sanitizeSales(linkedMapOf("na" to "Nga", "10" to "Mười", "1" to "Lan", "NHA" to " Nhã ", "TC" to "Sai", "C" to "Sai2")).let {
        check("sale chữ: số trước chữ sau, loại TC/C", it.keys.toList() == listOf("1", "10", "NA", "NHA") && it["NA"] == "Nga" && it["NHA"] == "Nhã")
    }
    SnipFilter.sanitizeSales(linkedMapOf("NA" to "Cao", "na" to "Thấp")).let { check("sale chữ: khoá chuẩn NA thắng na", it.size == 1 && it["NA"] == "Cao") }
    SnipFilter.sanitizeSales(linkedMapOf("na" to "Thấp", "NA" to "Cao")).let { check("sale chữ: khoá chuẩn thắng dù đứng sau", it.size == 1 && it["NA"] == "Cao") }
    val LET = listOf("NHA", "NA")   // đã sắp dài nhất trước
    SnipFilter.parseAbbr("NATCchung", LET).let { check("NATCchung → NA + TC", it.sale == "NA" && it.code == "TC") }
    SnipFilter.parseAbbr("NACSsau", LET).let { check("NACSsau → NA + CS", it.sale == "NA" && it.code == "CS") }
    SnipFilter.parseAbbr("NAvong", LET).let { check("NAvong → NA, không mã", it.sale == "NA" && it.code == "") }
    SnipFilter.parseAbbr("NHAGgiuc", LET).let { check("NHAGgiuc → NHA + G (dài nhất trước)", it.sale == "NHA" && it.code == "G") }
    SnipFilter.parseAbbr("NHAGgiuc", listOf("NA", "NHA")).let { check("không sắp thì sai thứ tự → vẫn phải ra NHA vì NA không phải tiền tố", it.sale == "NHA") }
    SnipFilter.parseAbbr("NATCchung", listOf("N", "NA").sortedByDescending { it.length }).let { check("NA thắng N", it.sale == "NA" && it.code == "TC") }
    SnipFilter.parseAbbr("NATCchung", emptyList()).let { check("chưa gán mã NA → không có sale", it.sale == "" && it.code == "") }
    SnipFilter.parseAbbr("1TCchung5", LET).let { check("mã số cũ không đổi khi có mã chữ", it.sale == "1" && it.code == "TC") }
    SnipFilter.parseAbbr("TCchung", LET).let { check("TCchung không sale vẫn TC", it.sale == "" && it.code == "TC") }
    // setSales (trạng thái dùng khi lọc): chỉ nhận mã chữ HOA, dài nhất trước
    SnipFilter.setSales(linkedMapOf("1" to "Lan", "NA" to "Nga", "NHA" to "Nhã"))
    check("setSales: chữ dài trước, bỏ số", SnipFilter.letterSales == listOf("NHA", "NA"))
    check("parseAbbr mặc định dùng letterSales", SnipFilter.parseAbbr("NHATVx").sale == "NHA" && SnipFilter.parseAbbr("NATCx").sale == "NA")
    val lrows = listOf(Row("NATCchung", "", "Chung", listOf("a")), Row("NACSsau", "", "Chung", listOf("b")), Row("NHAGgiuc", "", "Chung", listOf("c")), Row("1TCx", "", "Chung", listOf("d")))
    check("lọc sale NA → chỉ mẫu NA", SnipFilter.filter(lrows, Query(sale = "NA")).map { it.abbr }.sorted() == listOf("NACSsau", "NATCchung"))
    check("lọc sale NHA → chỉ NHAGgiuc", SnipFilter.filter(lrows, Query(sale = "NHA")).map { it.abbr } == listOf("NHAGgiuc"))
    check("lọc NA + TC → NATCchung", SnipFilter.filter(lrows, Query(sale = "NA", code = "TC")).map { it.abbr } == listOf("NATCchung"))
    SnipFilter.setSales(linkedMapOf("N" to "En", "NA" to "Nga"))
    check("setSales N + NA: NATCx → NA (dài nhất trước)", SnipFilter.letterSales == listOf("NA", "N") && SnipFilter.parseAbbr("NATCx").sale == "NA" && SnipFilter.parseAbbr("NXLx").sale == "N")
    SnipFilter.setSales(emptyMap())

    val rows = listOf(
        Row("1TCchung", "", "CRM · Túi tiền", listOf("Chào {tên}, bên em có kim túi tiền ạ")),
        Row("1BGgia", "bao gia", "CRM · Túi tiền › Cổ", listOf("Dạ giá kim túi 500k ạ")),
        Row("2XLdat", "", "CRM · Ví", listOf("Dạ em xin phép bảo lưu giá")),
        Row("ch", "chao", "Chung", listOf("Chào anh chị")),
    )
    check("không lọc → tất cả", SnipFilter.filter(rows, Query()).size == 4)
    check("không lọc → không active", !Query().active)
    check("code TC", SnipFilter.filter(rows, Query(code = "TC")).map { it.abbr } == listOf("1TCchung"))
    check("sale 1", SnipFilter.filter(rows, Query(sale = "1")).size == 2)
    check("sale 1 + BG (AND)", SnipFilter.filter(rows, Query(sale = "1", code = "BG")).map { it.abbr } == listOf("1BGgia"))
    check("thư mục Túi tiền gồm cả thư mục con", SnipFilter.filter(rows, Query(folder = "Túi tiền")).size == 2)
    check("tìm bỏ dấu/hoa thường 'KIM TUI'", SnipFilter.filter(rows, Query(q = "KIM TUI")).size == 2)
    check("tìm 2 từ phải đủ cả hai", SnipFilter.filter(rows, Query(q = "kim bao luu")).isEmpty())
    check("tìm theo từ khoá + nội dung (cả 2 mẫu có bao+gia)", SnipFilter.filter(rows, Query(q = "bao gia")).map { it.abbr } == listOf("1BGgia", "2XLdat"))
    check("tìm 'đặt'→dat", SnipFilter.filter(rows, Query(q = "bảo lưu")).map { it.abbr } == listOf("2XLdat"))
    check("danh sách thư mục", SnipFilter.folders(rows) == listOf("Chung", "Túi tiền", "Ví"))
    check("bảng chọn: 'kim.tui' (chấm) = 2 từ", SnipFilter.filter(rows, Query(q = "kim.tui")).size == 2)
    check("bảng chọn: 'bao, gia' (phẩy + cách) = 2 từ", SnipFilter.filter(rows, Query(q = "bao, gia")).map { it.abbr } == listOf("1BGgia", "2XLdat"))
    check("bảng chọn: 'kim;bao;luu' thiếu 1 từ → rỗng", SnipFilter.filter(rows, Query(q = "kim;bao;luu")).isEmpty())
    check("bảng chọn: chỉ dấu câu '...' coi như chưa tìm", SnipFilter.filter(rows, Query(q = "...")).size == 4)
    check("q chỉ khoảng trắng không active", !Query(q = "  ").active)

    // phân trang "Xem thêm" (chế độ lướt): 40 mẫu đầu, mỗi lần bấm thêm 40
    check("PAGE=40", SnipFilter.PAGE == 40)
    check("shown ít hơn 1 trang", SnipFilter.shown(12, 1) == 12)
    check("shown đúng 1 trang", SnipFilter.shown(100, 1) == 40)
    check("shown trang 2", SnipFilter.shown(100, 2) == 80)
    check("shown không vượt tổng", SnipFilter.shown(100, 5) == 100)
    check("shown pages=0 coi như 1", SnipFilter.shown(100, 0) == 40)
    check("shown tổng 0", SnipFilter.shown(0, 1) == 0)
    check("remaining còn", SnipFilter.remaining(100, 1) == 60)
    check("remaining hết", SnipFilter.remaining(100, 3) == 0)
    check("remaining đúng 40 mẫu → không còn nút", SnipFilter.remaining(40, 1) == 0)
    check("remaining 41 mẫu → còn 1", SnipFilter.remaining(41, 1) == 1)

    // ô tìm TRONG dropdown (CS / Chủ đề)
    val dd = listOf("Chung" to "Chung", "Túi tiền" to "Túi tiền", "Túi tiền › Cổ" to "Túi tiền › Cổ", "1" to "1 Ngà", "2" to "2 Thúy", "3" to "3 Phương Anh")
    check("dropdown: gõ rỗng giữ nguyên", SnipFilter.filterItems(dd, "  ") == dd)
    check("dropdown: không dấu 'tui' ra cả 2 mục Túi tiền", SnipFilter.filterItems(dd, "tui").map { it.first } == listOf("Túi tiền", "Túi tiền › Cổ"))
    check("dropdown: hoa/thường + đ: 'NGA' ra 1 Ngà", SnipFilter.filterItems(dd, "NGA").map { it.first } == listOf("1"))
    check("dropdown: 'phuong' ra 3 Phương Anh", SnipFilter.filterItems(dd, "phuong").map { it.first } == listOf("3"))
    check("dropdown: không khớp → rỗng", SnipFilter.filterItems(dd, "zzz").isEmpty())

    // searchScore: tìm nhiều từ, không dấu, khớp viết tắt xếp trước
    val SS = SnipFilter::searchScore
    check("ss rỗng = 0", SS("1BGnhan", "báo giá nhẫn", listOf("Dạ giá nhẫn ạ"), "  ") == 0)
    check("ss không dấu: 'bao gia' ra 'báo giá'", SS("1BGnhan", "báo giá nhẫn", listOf("x"), "bao gia") > 0)
    check("ss thiếu 1 từ → -1", SS("1BGnhan", "báo giá nhẫn", listOf("x"), "bao vong") == -1)
    check("ss từ nằm ở nội dung vẫn khớp", SS("ch", "", listOf("Dạ em chào chị"), "chao") > 0)
    check("ss phân tách chấm/phẩy", SS("1BGnhan", "báo giá", listOf("x"), "gia,nhan") > 0)
    check("ss viết tắt đúng > khớp từ khoá", SS("nhan", "", listOf("x"), "nhan") > SS("zz", "nhan", listOf("x"), "nhan"))
    check("ss bỏ số đầu: 1nhan khớp đúng nhan = 100", SS("1nhan", "", listOf("x"), "nhan") == 100)
    check("ss khớp tiền tố > khớp giữa", SS("nhankim", "", listOf("x"), "nhan") > SS("kimnhan", "", listOf("x"), "nhan"))
    check("ss đ = d", SS("dg", "đơn giá", listOf("x"), "don gia") > 0)

    if (fails == 0) println("TAT CA QUA") else { println("$fails LOI"); System.exit(1) }
}
