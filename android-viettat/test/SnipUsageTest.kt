import com.duyen.vietat.SnipUsage as U

var fails = 0
fun check(name: String, ok: Boolean) { if (!ok) { fails++; println("SAI: $name") } }

fun main() {
    val ids = listOf("a", "b", "c", "d", "e")
    // order: ghim lên đầu, giữ thứ tự gốc
    check("không ghim, không recent = nguyên", U.order(ids, emptySet(), emptyMap(), false) == ids)
    check("ghim d,b lên đầu theo thứ tự gốc", U.order(ids, setOf("d", "b"), emptyMap(), false) == listOf("b", "d", "a", "c", "e"))
    // recent: dùng gần nhất trước, chưa dùng giữ thứ tự gốc
    val used = mapOf("c" to 100L, "e" to 300L, "a" to 200L)
    check("recent: e,a,c rồi b,d", U.order(ids, emptySet(), used, true) == listOf("e", "a", "c", "b", "d"))
    check("recent + ghim: ghim trước dù mới dùng ít", U.order(ids, setOf("d"), used, true) == listOf("d", "e", "a", "c", "b"))
    check("ghim có dùng gần: giữ thứ tự gốc trong nhóm ghim", U.order(ids, setOf("e", "a"), used, true) == listOf("a", "e", "c", "b", "d"))
    check("recent=false bỏ qua used", U.order(ids, emptySet(), used, false) == ids)
    check("id ghim không có trong danh sách (đang lọc) bị bỏ", U.order(listOf("a", "b"), setOf("zzz"), emptyMap(), true) == listOf("a", "b"))
    check("cùng mốc: ổn định", U.order(listOf("x", "y", "z"), emptySet(), mapOf("x" to 5L, "y" to 5L, "z" to 5L), true) == listOf("x", "y", "z"))
    check("rỗng", U.order(emptyList(), setOf("a"), mapOf("a" to 1L), true).isEmpty())

    // touch: cập nhật mốc, không sửa bản cũ, cắt khi quá MAX_USED
    val base = mapOf("a" to 1L)
    val t1 = U.touch(base, "b", 5L)
    check("touch thêm", t1 == mapOf("a" to 1L, "b" to 5L) && base.size == 1)
    check("touch cập nhật mốc cũ", U.touch(t1, "a", 9L)["a"] == 9L)
    var big: Map<String, Long> = emptyMap()
    for (i in 1..(U.MAX_USED + 20)) big = U.touch(big, "id$i", i.toLong())
    check("cắt đúng MAX_USED", big.size == U.MAX_USED)
    check("cắt mục CŨ nhất (id1 mất, id mới nhất còn)", !big.containsKey("id1") && big.containsKey("id${U.MAX_USED + 20}"))

    // togglePin
    check("ghim thêm", U.togglePin(emptySet(), "a") == setOf("a"))
    check("bỏ ghim", U.togglePin(setOf("a", "b"), "a") == setOf("b"))
    val full = (1..U.MAX_PINNED).map { "p$it" }.toSet()
    check("đủ MAX_PINNED: ghim thêm bị từ chối", U.togglePin(full, "new") == null)
    check("đủ MAX_PINNED: vẫn bỏ ghim được", U.togglePin(full, "p1")?.size == U.MAX_PINNED - 1)

    // prune
    val (pp, uu) = U.prune(setOf("a", "x"), mapOf("a" to 1L, "y" to 2L), setOf("a", "b"))
    check("prune", pp == setOf("a") && uu == mapOf("a" to 1L))

    // mã hoá / giải mã
    check("pinned roundtrip", U.decodePinned(U.encodePinned(setOf("crm_1", "abc-def"))) == setOf("crm_1", "abc-def"))
    check("used roundtrip", U.decodeUsed(U.encodeUsed(mapOf("crm_1" to 123L, "u-2" to 9L))) == mapOf("crm_1" to 123L, "u-2" to 9L))
    check("decode null", U.decodePinned(null).isEmpty() && U.decodeUsed(null).isEmpty())
    check("decodeUsed bỏ dòng hỏng", U.decodeUsed("ok\t5\nhong\nabc\txyz\n\t7") == mapOf("ok" to 5L))
    check("encode bỏ id có xuống dòng/tab", U.decodeUsed(U.encodeUsed(mapOf("a\nb" to 1L, "c\td" to 2L, "ok" to 3L))) == mapOf("ok" to 3L))

    if (fails > 0) { println("$fails LOI"); kotlin.system.exitProcess(1) } else println("TAT CA QUA")
}
