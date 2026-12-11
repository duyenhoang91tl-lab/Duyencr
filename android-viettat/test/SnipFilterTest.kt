import com.duyen.vietat.ChipLayout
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
    check("sale: toàn rác → mặc định", SnipFilter.sanitizeSales(mapOf("a" to "x", "1" to "  ", "123" to "dài")) == SnipFilter.SALE_DEFAULT)
    SnipFilter.sanitizeSales(mapOf("7" to " Hạnh ", "1" to "Lan", "2" to "Mai")).let { check("sale: cắt khoảng trắng + xếp theo số", it.keys.toList() == listOf("1", "2", "7") && it["7"] == "Hạnh") }
    SnipFilter.sanitizeSales(linkedMapOf("01" to "Lan", "1" to "Mai")).let { check("sale: khoá chuẩn 1 thắng 01", it.size == 1 && it["1"] == "Mai") }
    SnipFilter.sanitizeSales(linkedMapOf("1" to "Mai", "01" to "Lan")).let { check("sale: khoá chuẩn thắng dù đứng trước", it.size == 1 && it["1"] == "Mai") }
    check("sale: tên cắt 40", SnipFilter.sanitizeSales(mapOf("1" to "x".repeat(100)))["1"]!!.length == 40)
    check("sale: tối đa 30", SnipFilter.sanitizeSales((0..59).associate { it.toString() to "S$it" }).size == 30)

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

    // ChipLayout: chip mã xếp 2–3 hàng đều nhau; dropdown Sale/Thư mục
    check("rows 9 → [3,3,3]", ChipLayout.rows(9) == listOf(3, 3, 3))
    check("rows 7 → [3,2,2] (hàng đầu nhiều hơn)", ChipLayout.rows(7) == listOf(3, 2, 2))
    check("rows 10 → [4,3,3]", ChipLayout.rows(10) == listOf(4, 3, 3))
    check("rows 6 → 2 hàng [3,3]", ChipLayout.rows(6) == listOf(3, 3))
    check("rows 5 → [3,2]", ChipLayout.rows(5) == listOf(3, 2))
    check("rows 1 → [1]", ChipLayout.rows(1) == listOf(1))
    check("rows 2 → [1,1]", ChipLayout.rows(2) == listOf(1, 1))
    check("rows 0 và âm → rỗng", ChipLayout.rows(0).isEmpty() && ChipLayout.rows(-3).isEmpty())
    check("LEGEND hiện tại (${SnipFilter.LEGEND.size} mã) xếp đúng 2–3 hàng và đủ số chip", ChipLayout.rows(SnipFilter.LEGEND.size).let { it.size in 2..3 && it.sum() == SnipFilter.LEGEND.size && it.all { c -> c >= 1 } })
    check("rows: mọi n 1..30 → tổng đúng, ≤3 hàng, chênh giữa các hàng ≤1", (1..30).all { n -> ChipLayout.rows(n).let { r -> r.sum() == n && r.size <= 3 && (r.maxOrNull()!! - r.minOrNull()!!) <= 1 } })
    check("dropLabel chưa chọn", ChipLayout.dropLabel("👤", "CS", "") == "👤 CS: Tất cả ▾" && ChipLayout.dropLabel("📁", "Chủ đề", null) == "📁 Chủ đề: Tất cả ▾")
    check("dropLabel đã chọn", ChipLayout.dropLabel("👤", "CS", "1 Ngà") == "👤 1 Ngà ▾")
    check("dropItems có 'Tất cả' (giá trị rỗng) đứng đầu", ChipLayout.dropItems(listOf("1 Ngà" to "1", "2 Thủy" to "2")) == listOf("Tất cả" to "", "1 Ngà" to "1", "2 Thủy" to "2"))

    if (fails == 0) println("TAT CA QUA") else { println("$fails LOI"); System.exit(1) }
}
