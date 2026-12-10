import com.duyen.dichmanhinh.ComicBubbles
import com.duyen.dichmanhinh.ComicBubbles.Line

// Test gom bong bóng (JVM, không cần Android). Chạy: android-viettat/test/run-comic-test.sh
var fails = 0
fun ok(c: Boolean, m: String) { println((if (c) "ok   " else "FAIL ") + m); if (!c) fails++ }
fun L(l: Int, t: Int, r: Int, b: Int, s: String, src: String = "en") = Line(l, t, r, b, s, src)

fun main() {
    // 1) Hai bong bóng xếp dọc, mỗi bong bóng 3 dòng căn giữa, cách nhau xa → 2 nhóm, đúng nội dung.
    var g = ComicBubbles.group(listOf(
        L(100, 100, 300, 130, "I TOLD YOU"), L(110, 135, 290, 165, "NOT TO COME"), L(120, 170, 280, 200, "HERE!"),
        L(500, 600, 700, 630, "BUT I WAS"), L(510, 635, 690, 665, "WORRIED...")))
    ok(g.size == 2, "2 bong bóng tách riêng (có ${g.size})")
    ok(g[0].text == "I told you not to come here!", "bong bóng 1 ghép đúng + hạ chữ HOA: '${g[0].text}'")
    ok(g[1].text == "But i was worried...", "bong bóng 2 ghép đúng: '${g[1].text}'")

    // 2) Dòng ngắn nằm giữa dòng dài trong cùng bong bóng (căn giữa) vẫn dính.
    g = ComicBubbles.group(listOf(L(100, 100, 400, 130, "This is a long first line"), L(190, 136, 310, 166, "short")))
    ok(g.size == 1, "dòng ngắn căn giữa dưới dòng dài → 1 nhóm")

    // 3) Hai bong bóng cạnh nhau cùng độ cao (không chồng lấn ngang) → không dính.
    g = ComicBubbles.group(listOf(L(50, 100, 250, 130, "Left bubble"), L(400, 105, 600, 135, "Right bubble")))
    ok(g.size == 2, "2 bong bóng đứng cạnh nhau không dính")

    // 4) Hiệu ứng âm thanh to (cao gấp >1.8 lần) sát thoại → không dính.
    g = ComicBubbles.group(listOf(L(100, 100, 400, 190, "BOOM"), L(150, 200, 350, 230, "Duck!")))
    ok(g.size == 2, "chữ hiệu ứng to không dính vào thoại")

    // 5) Khe dọc lớn (lớn hơn 0.9 chiều cao dòng) → khác bong bóng dù thẳng hàng.
    g = ComicBubbles.group(listOf(L(100, 100, 300, 130, "First"), L(100, 175, 300, 205, "Second")))
    ok(g.size == 2, "khe 45px > 0.9×30px → tách")
    g = ComicBubbles.group(listOf(L(100, 100, 300, 130, "First"), L(100, 150, 300, 180, "Second")))
    ok(g.size == 1, "khe 20px ≤ 0.9×30px → gộp")

    // 6) Khác ngôn ngữ không gom.
    g = ComicBubbles.group(listOf(L(100, 100, 300, 130, "Hello", "en"), L(100, 135, 300, 165, "Hola", "es")))
    ok(g.size == 2, "khác ngôn ngữ không gom")

    // 7) Manga dọc: 3 cột đọc từ PHẢI sang TRÁI, ghép không dấu cách.
    g = ComicBubbles.group(listOf(
        L(300, 100, 330, 260, "二つ目", "ja"), L(340, 100, 370, 260, "最初の", "ja"), L(260, 110, 290, 250, "三つ目", "ja")))
    ok(g.size == 1 && g[0].vertical, "3 cột dọc → 1 nhóm dọc")
    ok(g[0].text == "最初の二つ目三つ目", "cột dọc đọc phải→trái: '${g[0].text}'")

    // 8) Chữ dọc & ngang không trộn.
    g = ComicBubbles.group(listOf(L(100, 100, 130, 260, "縦書き", "ja"), L(140, 100, 340, 130, "横書き", "ja")))
    ok(g.size == 2, "dọc và ngang không trộn")

    // 9) Nối từ bị ngắt bằng dấu gạch nối; chữ Hán không chèn dấu cách; có chữ thường thì giữ nguyên.
    g = ComicBubbles.group(listOf(L(100, 100, 300, 130, "Don't be ridic-"), L(100, 135, 300, 165, "ulous, okay?")))
    ok(g[0].text == "Don't be ridiculous, okay?", "nối từ ngắt bằng '-': '${g[0].text}'")
    g = ComicBubbles.group(listOf(L(100, 100, 300, 130, "你好吗", "zh"), L(100, 135, 300, 165, "我很好", "zh")))
    ok(g[0].text == "你好吗我很好", "chữ Hán nối liền: '${g[0].text}'")

    // 10) Thứ tự đọc: bong bóng trên trước dưới; cùng hàng thì trái → phải (ngang).
    g = ComicBubbles.group(listOf(L(500, 500, 700, 530, "third"), L(100, 100, 300, 130, "first"), L(500, 105, 700, 135, "second")))
    ok(g.map { it.text.lowercase() } == listOf("first", "second", "third"), "thứ tự đọc trên→dưới, trái→phải: ${g.map { it.text }}")

    // 11) Danh sách rỗng và 1 dòng.
    ok(ComicBubbles.group(emptyList()).isEmpty(), "rỗng → rỗng")
    ok(ComicBubbles.group(listOf(L(0, 0, 10, 10, "x"))).size == 1, "1 dòng → 1 nhóm")

    println(if (fails == 0) "\nALL COMIC TESTS PASSED" else "\nFAILED $fails")
    System.exit(if (fails == 0) 0 else 1)
}
