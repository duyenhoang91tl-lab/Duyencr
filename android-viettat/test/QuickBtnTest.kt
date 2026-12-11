// Test QuickBtn.kt (logic thuần) trên JVM — chạy: bash test/run-quickbtn-test.sh -> "TAT CA QUA".
import com.duyen.vietat.QuickBtn

var bad = 0
fun ok(c: Boolean, m: String) { if (!c) { bad++; println("FAIL: $m") } else println("ok   $m") }

fun main() {
    val own = "com.duyen.vietat"
    // 1) khi nào hiện nút
    ok(QuickBtn.offer(own, "com.zing.zalo", editable = true, password = false), "ô chat của Zalo → hiện nút")
    ok(!QuickBtn.offer(own, "com.zing.zalo", editable = false, password = false), "không phải ô sửa được → không hiện")
    ok(!QuickBtn.offer(own, "com.zing.zalo", editable = true, password = true), "ô mật khẩu → không hiện")
    ok(!QuickBtn.offer(own, own, editable = true, password = false), "đang ở trong chính app Viết Tắt → không hiện")
    ok(!QuickBtn.offer(own, "", editable = true, password = false), "không biết app nào (rỗng) → không hiện")

    // 2) vị trí: ngay TRÊN góc phải ô gõ. Màn 1080x2400, nút 132px, lề 24px, cách mép trên tối thiểu 240px
    var p = QuickBtn.place(1080, 2400, fieldTop = 2000, fieldRight = 1000, size = 132, margin = 24, minTop = 240)
    ok(p.first == 104 && p.second == 424, "ô gõ thường: cách mép phải 104, cách mép dưới 424 (nằm trên ô gõ 24px): $p")
    p = QuickBtn.place(1080, 2400, fieldTop = 2000, fieldRight = 1080, size = 132, margin = 24, minTop = 240)
    ok(p.first == 24, "ô gõ sát mép phải → nút cách mép phải đúng lề: $p")
    p = QuickBtn.place(1080, 2400, fieldTop = 2000, fieldRight = 0, size = 132, margin = 24, minTop = 240)
    ok(p.first == 1080 - 132 - 24, "ô gõ lệch hẳn sang trái (fieldRight=0) → nút kẹp không tràn mép trái: $p")
    p = QuickBtn.place(1080, 2400, fieldTop = 50, fieldRight = 1000, size = 132, margin = 24, minTop = 240)
    ok(p.second == 2400 - 132 - 240, "ô gõ sát mép TRÊN màn hình → nút kẹp không tràn lên trên: $p")
    p = QuickBtn.place(1080, 2400, fieldTop = 2400, fieldRight = 1000, size = 132, margin = 24, minTop = 240)
    ok(p.second == 24, "ô gõ chạm đáy màn hình → nút vẫn cách mép dưới đúng lề: $p")
    p = QuickBtn.place(1080, 2400, fieldTop = 3000, fieldRight = 2000, size = 132, margin = 24, minTop = 240)
    ok(p.first >= 24 && p.second >= 24 && p.first <= 1080 && p.second <= 2400, "toạ độ lạ (ngoài màn hình) vẫn kẹp trong màn hình: $p")
    p = QuickBtn.place(200, 300, fieldTop = 100, fieldRight = 100, size = 132, margin = 24, minTop = 240)
    ok(p.first >= 24 && p.second >= 24, "màn quá nhỏ không làm giá trị âm/đảo ngược: $p")

    // 3) chữ hiện có để nối vào cuối
    ok(QuickBtn.currentText("Dạ chị", false) == "Dạ chị", "ô có chữ → giữ nguyên để nối mẫu vào cuối")
    ok(QuickBtn.currentText("Nhập tin nhắn", true) == "", "ô đang hiện chữ gợi ý (hint) → coi như trống")
    ok(QuickBtn.currentText(null, false) == "", "ô null → trống")
    ok(QuickBtn.currentText("", false) == "", "ô trống → trống")

    // 4) KÉO NÚT: kẹp trong màn hình, lưu theo tỉ lệ, bấm khác kéo
    var c = QuickBtn.clampPos(1080, 2400, 132, 24, right = 500, bottom = 700)
    ok(c == 500 to 700, "vị trí hợp lệ giữ nguyên: $c")
    c = QuickBtn.clampPos(1080, 2400, 132, 24, right = -300, bottom = -50)
    ok(c == 24 to 24, "kéo ra ngoài mép phải/dưới → kẹp về lề 24: $c")
    c = QuickBtn.clampPos(1080, 2400, 132, 24, right = 5000, bottom = 9000)
    ok(c == 1080 - 132 - 24 to 2400 - 132 - 24, "kéo ra ngoài mép trái/trên → kẹp không tràn: $c")
    c = QuickBtn.clampPos(100, 100, 132, 24, right = 10, bottom = 10)
    ok(c.first >= 24 && c.second >= 24, "màn nhỏ hơn nút không cho giá trị âm: $c")
    val f = QuickBtn.toFraction(1080, 2400, 132, right = 474, bottom = 1134)
    ok(Math.abs(f.first - 0.5f) < 0.001f && Math.abs(f.second - 0.5f) < 0.001f, "giữa màn hình → tỉ lệ 0.5: $f")
    ok(QuickBtn.toFraction(1080, 2400, 132, 0, 0) == 0f to 0f, "sát góc dưới-phải → (0,0)")
    ok(QuickBtn.toFraction(1080, 2400, 132, 99999, 99999) == 1f to 1f, "ngoài màn hình → kẹp về (1,1)")
    val back = QuickBtn.fromFraction(1080, 2400, 132, 24, f.first, f.second)
    ok(Math.abs(back.first - 474) <= 1 && Math.abs(back.second - 1134) <= 1, "lưu rồi nạp lại cùng màn hình → đúng chỗ cũ: $back")
    val rot = QuickBtn.fromFraction(2400, 1080, 132, 24, f.first, f.second)
    ok(Math.abs(rot.first - 1134) <= 1 && Math.abs(rot.second - 474) <= 1, "xoay ngang: vẫn ở giữa màn hình mới: $rot")
    ok(QuickBtn.fromFraction(1080, 2400, 132, 24, -5f, 7f) == QuickBtn.clampPos(1080, 2400, 132, 24, 0, 2268), "tỉ lệ hỏng (âm/>1) được kẹp, không văng")
    ok(!QuickBtn.isDrag(3f, 4f, 10f) && QuickBtn.isDrag(30f, 0f, 10f) && QuickBtn.isDrag(0f, -11f, 10f) && !QuickBtn.isDrag(0f, 0f, 10f), "rung tay < ngưỡng = bấm; vượt ngưỡng = kéo")

    // 5) khi nào ẨN nút (chống "lúc ẩn lúc hiện")
    ok(!QuickBtn.shouldHide("com.zing.zalo", "com.zing.zalo"), "vẫn ở app chat → giữ nút")
    ok(!QuickBtn.shouldHide("com.zing.zalo", "com.android.systemui"), "kéo thanh thông báo/bảng âm lượng (systemui) → GIỮ nút")
    ok(!QuickBtn.shouldHide("com.zing.zalo", null) && !QuickBtn.shouldHide("com.zing.zalo", ""), "chưa biết app đang hoạt động → giữ nút")
    ok(QuickBtn.shouldHide("com.zing.zalo", "com.facebook.orca"), "sang Messenger → ẩn (sẽ hiện lại khi bấm vào ô chat ở đó)")
    ok(QuickBtn.shouldHide("com.zing.zalo", "com.google.android.apps.nexuslauncher"), "về màn hình chính (launcher) → ẩn")
    ok(QuickBtn.shouldHide("com.zing.zalo", own), "mở chính app Viết Tắt → ẩn")

    println(if (bad == 0) "TAT CA QUA" else "$bad LOI"); if (bad > 0) System.exit(1)
}
