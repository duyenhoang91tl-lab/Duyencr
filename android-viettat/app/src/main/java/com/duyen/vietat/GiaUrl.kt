package com.duyen.vietat

/**
 * Tạo địa chỉ trang Tra giá (viettat.html?gia=1) từ địa chỉ web CRM người dùng đặt. Thuần Kotlin để test trên JVM (test/GiaUrlTest.kt).
 *
 * LỖI CŨ (Duyên 12/12/2026: "Không thể tải https://viettat.html/?gia=1 — ERR_NAME_NOT_RESOLVED"): code cũ coi đoạn cuối của địa chỉ là "tệp"
 * nếu có dấu chấm — nhưng TÊN MIỀN cũng có dấu chấm (duyen-crm-web.duyenhoang91-tl.workers.dev) nên bị cắt mất cả tên miền.
 * Nay chỉ xét phần ĐƯỜNG DẪN sau tên miền; đường dẫn trỏ tới 1 tệp (có dấu chấm ở đoạn cuối) thì lấy thư mục chứa nó.
 */
object GiaUrl {
    const val PAGE = "viettat.html?gia=1"

    fun build(webUrl: String, page: String = PAGE): String {
        var u = webUrl.trim().substringBefore('?').substringBefore('#')
        if (u.isEmpty()) return page
        if (!u.contains("://")) u = "https://$u"          // người dùng gõ thiếu https://
        val hostStart = u.indexOf("://") + 3
        val pathStart = u.indexOf('/', hostStart)
        val base = if (pathStart < 0) u else {
            val path = u.substring(pathStart)               // "/", "/a/b/", "/index.html"…
            val last = path.substringAfterLast('/')
            if (last.contains('.')) u.substring(0, pathStart + path.lastIndexOf('/')) else u   // đoạn cuối là tệp → bỏ nó
        }
        return base.trimEnd('/') + "/" + page
    }
}
