# 20 — Pancake POS Open API: đơn hàng (để làm B2/B3 đồng bộ POS → CRM)

Nguồn: tài liệu CHÍNH THỨC https://order.pancake.vn/developers/api (bản máy đọc: `/developers/api/llms-full.txt`), tra 2026-12-14. Không đoán — chỗ nào chưa chắc ghi "CẦN MẪU THẬT".

## Gọi API
- Gốc: `https://pos.pages.fm/api/v1`. Khoá qua query `api_key=`. Danh sách đơn: `GET /shops/{SHOP_ID}/orders`.
- Phân trang: `page_size` + `page_number` (từ 1) → trả `data[]`, `total_entries`, `total_pages`. Đọc hết bằng cách tăng `page_number` tới `total_pages`; **ưu tiên `page_size` lớn** thay vì nhiều trang nhỏ.
- **Lọc thời gian CHỈ có tác dụng khi kèm `updateStatus`**: `updateStatus=inserted_at` (lúc tạo đơn) hoặc `updated_at` (lúc sửa gần nhất) + `startDateTime`/`endDateTime` = **unix giây**. Đồng bộ định kỳ nên dùng `updated_at` để chỉ kéo đơn thay đổi (đơn đổi trạng thái/hoàn/hủy sau này cũng được cập nhật). Không có tham số `start_date/end_date`.
- Tham số khác hữu ích: `filter_status[]` (mảng lặp tên `[]`), `include_removed=1`, `option_sort`, `fields[]` (chọn trường trả về, giảm dung lượng), `order_sources[]`, `search`.
- Giới hạn tốc độ: GET < 30 req/giây/shop (mọi key cùng shop dùng chung); vượt → HTTP 429 `error_code 106`, header `Retry-After`. 5xx/429: thử lại 1-2-4-8 giây, tối đa vài lần. Sai key 20 lần/phút từ 1 IP → khoá IP 5 phút (429, code 109).
- Lỗi luôn có `success:false`, `message`, `error_code` (105 key sai, 114 IP không được phép).
- ⚠ **KHÔNG đặt "Allowed IPs" cho key POS**: tài liệu nói Google Apps Script đổi IP liên tục → đặt IP sẽ bị 403/114. Key chỉ nên để "Read-only" (chỉ GET) — an toàn hơn vì CRM chỉ đọc.

## Định dạng dữ liệu (dễ làm lệch doanh thu nếu quên)
- Giờ là **ISO 8601 UTC không có múi giờ** (vd `2026-01-15T03:20:00`) → đổi sang giờ VN (+7) trước khi lấy NGÀY (đơn 18h UTC = 01h sáng hôm sau ở VN). CRM đã có `_vnYmdParts_` (offset +7 cố định).
- Tiền là **số nguyên theo đơn vị lưu trữ**: VND/IDR/JPY… = đúng số hiển thị; các tiền tệ khác ×100. **`order_currency` hoặc `currency` của shop có thể là `VND100`** (= nhân 100) → phải CHIA 100. Mặc định shop VND thì không chia — B2 phải đọc `order_currency` mỗi đơn rồi quyết, không giả định.
- `%` (vd `discount_each_product` khi `is_discount_percent=true`), số lượng, cân nặng KHÔNG nhân 100.
- Trạng thái `status` là số: 0 Mới · 17 Chờ xác nhận · 11 Nhập lại hàng · 12 Chờ in · 13 Đã in · 20 Đã mua · 1 Đã xác nhận · 8 Đóng gói · 9 Chờ lấy hàng · 2 Đã gửi · 3 Đã nhận · 16 Đã thu tiền · 4 Đang hoàn · 15 Hoàn một phần · 5 Đã hoàn · 6 Hủy · 7 Mới xoá. (`status_name` kèm theo.) Báo cáo hiện loại đơn Hủy/Hoàn theo chữ ở cột "Trạng thái" của sheet → B2 phải ánh xạ số → ĐÚNG chữ mà `_donConvertRows_`/bộ lọc đang so.

## Trường đơn có thể dùng (tên đúng theo tài liệu)
Đơn: `id`, `system_id`, `display_id`, `custom_id`, `inserted_at`, `updated_at`, `status`, `status_name`, `bill_full_name`, `bill_phone_number`, `shipping_address.{full_name,phone_number,full_address}`, `total_price`, `total_discount`, `discount`, `shipping_fee`, `cod`, `cash`, `transfer_money`, `surcharge`, `note`, `note_print`, `account` + `account_name` (nguồn đơn), `order_sources`, `page_id`, `marketplace_id`, `creator{name}`, `assigning_seller{name}`, `assigning_care{name}`, `marketer{name}`, `tags[{id,name}]`, `partner{partner_name,extend_code,partner_status}`, `received_at_shop` (true = bán tại quầy), `order_currency`.
Dòng hàng `items[]`: `quantity`, `variation_id`, `product_id`, `discount_each_product`, `is_discount_percent`, `is_bonus_product`, `variation_info{name,retail_price,display_id,product_display_id,barcode,fields[{name,value}]}`.

## CẦN MẪU THẬT (nút 🧪 Xem mẫu đơn POS) — đừng đoán
- Cột "Thẻ" của sheet cũ chứa **username Pancake của sale** lẫn tag → đơn API: sale nằm ở `assigning_seller`, `creator`, hay `tags[]`? Báo cáo B tính sale qua `_donSaleNamesFromThe_`.
- "Nguồn đơn" của sheet cũ (chữ) ↔ `account_name`/`order_sources`: cùng chuỗi hay khác?
- "Ghi chú đơn" cột Q có mã bộ đếm ("980T09 + 16QT09/2026", "Ghép cùng đơn") ↔ `note` hay `note_print`?
- Cột "Giá trị sau giảm giá" ↔ `total_price` hay `total_price - total_discount…`? Đơn nhiều dòng hàng → sheet cũ có 1 dòng/đơn (SP nối `;`)? B2 phải tái tạo ĐÚNG dạng đó (tên SP/mã SP/số lượng/đơn giá nối bằng dấu `,`/`;`).
- Mã đơn duy nhất để upsert: `id` (số) hay `system_id`/`display_id`? Khuyến nghị `id` — xác nhận trên mẫu.
- Đơn hủy/hoàn: API có trả `status` 6/5 thật không và `include_removed` có cần không?

## B2 — ĐÃ ÁNH XẠ (14/12/2026, `posOrderToRow_` trong gas_v13.js, test `tools/test-pos-order-map.js`)
Đối chiếu MẪU ĐƠN THẬT Duyên gửi 14/12 (3 đơn: M49578, M49577, M50905) với cách `_donConvertRows_` đọc từng cột. Dòng sinh ra = 20 cột A:T:

| Cột | Nội dung | Lấy từ API | Chắc? |
|---|---|---|---|
| A | STT | (B3 điền = dòng − 1) | — |
| B | Ngày tạo `dd/MM/yyyy` giờ VN | `inserted_at` (UTC) + 7 giờ | chắc |
| C | Thẻ | `tags[].name` nối `, ` (tag sale + tag trạng thái "Chưa đối soát") | **khá chắc** — tag `id 93` có ở cả 2 đơn của 1 sale; đơn quầy không tag = "chưa gán sale" (đúng dòng "Quầy Hào Nam không gắn sale" của báo cáo). `assigning_seller`/`creator` = chủ shop nhập đơn, KHÔNG phải sale |
| D, E | Khách, SĐT | `bill_full_name`, `bill_phone_number` (chỉ số, +84→0) | chắc |
| H | Nguồn đơn | `order_sources_name` ("Quầy Hào Nam"); có `page_id` thì `<tên> / <account_name> (<page_id>)` | **CHƯA chắc** |
| I, J, K | Tên SP, Mã SP, SL | `items[].variation_info.name` (`, `), `product_display_id` (`; `), `quantity` (`, `) | mã SP: khá chắc |
| L | Giá trị sau giảm giá | `total_price_after_sub_discount` (= tổng hàng − giảm từng SP + phí ship, 3/3 đơn khớp) | **CHƯA chắc có gồm ship không** (công tắc `POS_VALUE_MODE='goods'` = trừ ship) |
| M | COD | `cod` | chắc |
| N | Marketer | `marketer.name` | chắc (mẫu đều null) |
| O | Trạng thái (CHỮ) | số → chữ: 6 và 7 → "Hủy đơn", 5 → "Đã hoàn", 4 → "Đang hoàn" (cả 4 bị loại khỏi doanh số như cũ), 15 "Hoàn một phần" (KHÔNG loại — như cũ, cần Duyên xác nhận), 3 "Đã nhận"… | chắc phần loại trừ |
| Q | Ghi chú | `note` (mã bộ đếm kiểu `NG8T12/2026`) | chắc |
| R | Mã đơn | `id` ("M49578", dạng quầy "M44756") | chắc |
| S | Đơn giá niêm yết từng SP (`; `) | `variation_info.retail_price`, quà tặng (`is_bonus_product`) = 0 | chắc |
| F G P T | để trống | không nơi nào đọc | — |

Tiền: `order_currency='VND100'` → chia 100. Ghi sheet (B3): cột B và E PHẢI định dạng văn bản `@` (tránh Sheets đổi `01/12` thành ngày Mỹ và xoá số 0 đầu SĐT).
**Cách chốt 2 điểm chưa chắc:** B3 làm công cụ đối chiếu `pos` ↔ "dữ liệu đơn" cho 01–14/12 theo mã bộ đếm trong ghi chú; lệch cột H/L ở đâu thì chỉnh `_posNguonDon_`/`POS_VALUE_MODE` rồi mới bật `POS_SOURCE`.
