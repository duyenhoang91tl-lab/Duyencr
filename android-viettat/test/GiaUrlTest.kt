// Test GiaUrl.kt (logic thuần) trên JVM — chạy: bash test/run-giaurl-test.sh -> "TAT CA QUA".
import com.duyen.vietat.GiaUrl

var bad = 0
fun eq(got: String, want: String, m: String) { if (got != want) { bad++; println("FAIL: $m\n   được: $got\n   cần : $want") } else println("ok   $m") }

fun main() {
    val tail = "viettat.html?gia=1"
    // LỖI THẬT (ảnh Duyên): địa chỉ mặc định có dấu chấm trong tên miền
    eq(GiaUrl.build("https://duyen-crm-web.duyenhoang91-tl.workers.dev"), "https://duyen-crm-web.duyenhoang91-tl.workers.dev/$tail", "tên miền có dấu chấm (mặc định của app) — KHÔNG được cắt mất tên miền")
    eq(GiaUrl.build("https://duyen-crm-web.duyenhoang91-tl.workers.dev/"), "https://duyen-crm-web.duyenhoang91-tl.workers.dev/$tail", "có / cuối")
    eq(GiaUrl.build("  https://crm.example.com//  "), "https://crm.example.com/$tail", "khoảng trắng + nhiều / cuối")
    eq(GiaUrl.build("https://crm.example.com/index.html"), "https://crm.example.com/$tail", "trỏ tới tệp ở gốc → lấy thư mục (gốc)")
    eq(GiaUrl.build("https://crm.example.com/app/index.html?x=1#top"), "https://crm.example.com/app/$tail", "tệp trong thư mục con, bỏ ?query và #hash")
    eq(GiaUrl.build("https://crm.example.com/app/"), "https://crm.example.com/app/$tail", "thư mục con có / cuối")
    eq(GiaUrl.build("https://crm.example.com/app"), "https://crm.example.com/app/$tail", "thư mục con không / cuối")
    eq(GiaUrl.build("crm.example.com"), "https://crm.example.com/$tail", "gõ thiếu https:// → tự thêm")
    eq(GiaUrl.build("http://192.168.1.5:8080"), "http://192.168.1.5:8080/$tail", "IP:cổng (http giữ nguyên)")
    eq(GiaUrl.build("http://192.168.1.5:8080/crm/v1.2/"), "http://192.168.1.5:8080/crm/v1.2/$tail", "thư mục có dấu chấm nhưng kết thúc bằng / → giữ")
    eq(GiaUrl.build(""), tail, "rỗng → đường dẫn tương đối (không sập)")
    println(if (bad == 0) "TAT CA QUA" else "$bad LOI"); if (bad != 0) System.exit(1)
}
