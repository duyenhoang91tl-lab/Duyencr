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


    // 4) 1 nút, không nhấp nháy: focus sang chỗ không gõ được trong CÙNG app thì giữ nút; chỉ ẩn khi đổi app / mật khẩu / app mình
    val A = QuickBtn.Act.SHOW; val K = QuickBtn.Act.KEEP; val H = QuickBtn.Act.HIDE
    ok(QuickBtn.afterFocus(false, "", own, "com.zing.zalo", true, false) == A, "chưa có nút + ô chat → HIỆN")
    ok(QuickBtn.afterFocus(true, "com.zing.zalo", own, "com.zing.zalo", true, false) == K, "đã có nút ở cùng app + focus lại ô chat → GIỮ (không vẽ lại, không chớp)")
    ok(QuickBtn.afterFocus(true, "com.zing.zalo", own, "com.zing.zalo", false, false) == K, "đã có nút, focus vào danh sách tin (không gõ được) → GIỮ, không ẩn")
    ok(QuickBtn.afterFocus(false, "", own, "com.zing.zalo", false, false) == H, "chưa có nút + focus chỗ không gõ được → không hiện")
    ok(QuickBtn.afterFocus(true, "com.zing.zalo", own, "com.facebook.orca", false, false) == H, "sang app khác (không gõ được) → ẨN")
    ok(QuickBtn.afterFocus(true, "com.zing.zalo", own, "com.facebook.orca", true, false) == A, "sang app khác có ô chat → HIỆN lại cho app mới")
    ok(QuickBtn.afterFocus(true, "com.zing.zalo", own, "com.zing.zalo", true, true) == H, "ô mật khẩu → ẨN")
    ok(QuickBtn.afterFocus(true, "com.zing.zalo", own, own, false, false) == H, "vào chính app Viết Tắt → ẨN")
    ok(QuickBtn.afterFocus(true, "com.zing.zalo", own, "", false, false) == H, "không biết app (rỗng) → ẨN")
    var c = QuickBtn.clampPos(1080, 2400, 500, 700, 132)
    ok(c.first == 500 && c.second == 700, "kéo trong màn hình → giữ nguyên: $c")
    c = QuickBtn.clampPos(1080, 2400, -50, -9, 132); ok(c.first == 0 && c.second == 0, "kéo ra ngoài mép dưới/phải → kẹp về 0: $c")
    c = QuickBtn.clampPos(1080, 2400, 5000, 9000, 132); ok(c.first == 1080 - 132 && c.second == 2400 - 132, "kéo quá mép trái/trên → kẹp: $c")
    c = QuickBtn.clampPos(100, 100, 50, 50, 132); ok(c.first == 0 && c.second == 0, "màn nhỏ hơn nút → không âm: $c")

    println(if (bad == 0) "TAT CA QUA" else "$bad LOI"); if (bad > 0) System.exit(1)
}
