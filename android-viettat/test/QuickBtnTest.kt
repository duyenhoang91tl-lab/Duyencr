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

    // 4) nút nổi KÉO ĐƯỢC (10/12/2026): vị trí mặc định, kẹp khi kéo, phân biệt kéo/bấm
    var q = QuickBtn.defaultPos(1080, 2400, 144, 24)
    ok(q.first == 1080 - 144 - 24 && q.second == 1080, "vị trí mặc định: sát mép phải, 45% chiều cao: $q")
    q = QuickBtn.clampPos(-500, -500, 1080, 2400, 144, 24, 240)
    ok(q.first == 24 && q.second == 240, "kéo ra ngoài góc trên-trái → kẹp về lề/minTop: $q")
    q = QuickBtn.clampPos(5000, 5000, 1080, 2400, 144, 24, 240)
    ok(q.first == 1080 - 144 - 24 && q.second == 2400 - 144 - 24, "kéo ra ngoài góc dưới-phải → kẹp trong màn hình: $q")
    q = QuickBtn.clampPos(300, 900, 1080, 2400, 144, 24, 240)
    ok(q.first == 300 && q.second == 900, "vị trí hợp lệ giữ nguyên: $q")
    q = QuickBtn.clampPos(300, 900, 100, 100, 144, 24, 240)
    ok(q.first == 24 && q.second == 240, "màn quá nhỏ không đảo ngược: $q")
    ok(!QuickBtn.isDrag(3, 4, 8), "xê dịch nhỏ (≤ slop) = BẤM, không phải kéo")
    ok(QuickBtn.isDrag(30, 0, 8) && QuickBtn.isDrag(0, -30, 8), "xê dịch lớn = KÉO")

    println(if (bad == 0) "TAT CA QUA" else "$bad LOI"); if (bad > 0) System.exit(1)
}
