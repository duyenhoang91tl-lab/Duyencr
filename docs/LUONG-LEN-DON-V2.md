# LUỒNG LÊN ĐƠN V2 — bản Duyên chốt 07/12/2026 (thay các câu hỏi mở của KE-HOACH-LUONG-LEN-DON.md)

Nền tảng: tab 📦 Đơn các kênh (`kenhboard`, xem `docs/crm-kb/17-don-kenh.md`) — KHÔNG làm hệ thống mới, mở rộng cái đang có.
Bản Word gốc Duyên đã duyệt: "Luồng lên đơn của Sale" (07/12/2026).

## 11 bước
| Bước | Tên | Ai chuyển tiếp |
|---|---|---|
| 1 | Đơn tổng quát | CHỈ Sale tạo; Sale chỉ bấm chuyển tiếp 1→2 |
| 2 | Tạo đơn (chi tiết) | Người tạo: Bộ phận tạo đơn / Quầy / Aloqua / Sale / bộ phận khác. Sale tạo → phải bộ phận tạo đơn duyệt |
| 3 | Phân loại đơn | bộ phận giữ bước đó |
| 4 | Kho sản xuất | bộ phận giữ bước đó |
| 5 | Kho thành phẩm | bộ phận giữ bước đó |
| 6 | Đang đóng hàng | bộ phận giữ bước đó |
| 7 | Chờ chuyển hàng | bộ phận giữ bước đó; Sale "Xác nhận đi đơn" khi có yêu cầu chụp ảnh / COD > 5tr |
| 8 | Đã gửi hàng | TỰ NHẢY theo đơn vị vận chuyển: 8.1 Chờ lấy hàng · 8.2 Lấy hàng không thành công · 8.3 Đã lấy hàng · 8.4 Đang vận chuyển · 8.5 Đang giao hàng · 8.6 Chờ xử lý · 8.7 Giao thành công · 8.8 Hoàn đơn |
| 9 | Thành công | tự nhảy khi 8.7 |
| 10 | Thất bại | tự nhảy khi 8.8 |
| 11 | Hủy đơn | mọi người bấm + lý do; duyệt: bước 1 Sale tự duyệt, từ bước 2 quản lý / bộ phận tạo đơn |

Quầy, Aloqua, Bảo hành: chọn tự do bước 2→8 bằng dropdown. Sale lùi đơn: phải gửi request bộ phận tạo đơn. Thời gian xử lý mặc định mỗi bước 24h, quá hạn thẻ đỏ (chỉ hiển thị ở bảng công việc, không chặn).

## Quy tắc xuyên suốt
- Chuyển khoản: ở BẤT KỲ bước nào có người up ảnh CK → tạo request Kế toán, người up điền SỐ TIỀN (bước sau đổi số thì điền lại); Kế toán xác nhận thì đơn mới được cộng tiền tương ứng. Còn CK chưa xác nhận → đơn KHÔNG qua bước 7→8.
- Media chụp ảnh: ô tích bật được bước 1–7. Bộ phận làm xong bấm "Xác nhận chụp ảnh" (up ảnh SP) → Media nhận thông báo → chụp, up ảnh, "Hoàn thành" → bộ phận yêu cầu + Sale nhận thông báo "đã có ảnh". CHỈ đơn có yêu cầu chụp ảnh mới cần Sale bấm lại "Xác nhận đi đơn" rồi mới sang bước 8.
- COD > 5 triệu: sau bước 7 hiện nhắc "thu thêm tiền KH". Sale thu thêm → add số tiền vào đơn → Kế toán xác nhận → đi đơn. Sale không thu → bấm "Xác nhận đi đơn" + lý do.

## ĐÃ CÓ SẴN trong code (map sang luồng mới)
- Giai đoạn, bảng kéo thả, Chuyển tiếp theo bộ phận (`kenhFlow` Settings), công việc tự giao bộ phận, Check tiền Kế toán (`kenhMoneyOk`), chuông, bình luận, ảnh CK, `crmOrderId` nối Đơn CRM. Giai đoạn hiện tại: Tiếp nhận đơn → Tạo đơn POS → Phân loại đơn → Phòng sản xuất → Kho thành phẩm → Đóng hàng → Hoàn thành / Thất bại.

## CÁC BƯỚC LÀM (mỗi bước: code + test + push + HANDOFF)
- V1 Ghi kế hoạch này (file này). ✅
- V2 Giai đoạn: thêm "Chờ chuyển hàng" và "Đã gửi hàng" sau "Đóng hàng"; "Hoàn thành" đổi thành "Thành công" (đọc đơn cũ "Hoàn thành" coi như Thành công, không mất dữ liệu).
- V3 Quyền chuyển bước theo vai: Sale chỉ 1→2; Quầy/Aloqua/Bảo hành dropdown 2→8; bước 3–7 bộ phận giữ bước.
- V4 Bước 2: ghi người tạo thuộc nhóm nào; Sale tạo → chờ bộ phận tạo đơn duyệt.
- V5 Chuyển khoản mọi bước: số tiền, Kế toán xác nhận → cộng tiền; chặn 7→8 khi chưa xác nhận.
- V6 Yêu cầu Media chụp ảnh + "Xác nhận đi đơn".
- V7 COD > 5 triệu.
- V8 Bước 8: 8 trạng thái con + tự nhảy 9/10 (CẦN chốt nguồn trạng thái vận chuyển, xem câu hỏi 1).
- V9 Lùi đơn (request) + Hủy đơn bước 11 + duyệt.
- V10 Thời gian xử lý 24h mặc định + thẻ quá hạn đỏ.
- V11 Tổng kiểm, cập nhật `17-don-kenh.md`.

## CÂU HỎI CÒN MỞ (em tạm hiểu như ghi, Duyên sửa nếu sai)
1. Trạng thái vận chuyển 8.1–8.8 lấy từ đâu? Tạm: nhập tay / chọn trong đơn trước (V8 mở sẵn chỗ nối), nối tự động Pancake POS làm sau khi Duyên chỉ nguồn.
2. "8.5 nhảy về bước 9": tạm hiểu 8.7 Giao thành công → bước 9 (8.5 là Đang giao hàng).
3. "Sale lùi đơn: request bộ phận tạo đơn hủy": tạm hiểu request để bộ phận tạo đơn DUYỆT lùi.
4. COD > 5 triệu: tạm tính theo số tiền COD còn thu hộ.
5. Bước 3–7 mỗi bước thuộc bộ phận nào: Duyên khai trong Cấu hình → Luồng lên đơn (đã có sẵn).
