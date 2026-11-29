# KẾ HOẠCH — Luồng lên đơn Sale → Kế toán → Lên đơn → Kho → In → Giao (27/11/2026, CHỜ DUYÊN DUYỆT, CHƯA CODE)

Đề bài Duyên: Sale tạo nhiệm vụ (như ảnh Base) → thêm ảnh CK thì tự giao Kế toán check tiền (song song) → Sale bấm chuyển tiếp → bộ phận lên đơn lên đơn chi tiết (như Tạo đơn CRM) có "Chia đơn" theo sản phẩm → chuyển tiếp qua các kho → báo bộ phận in, bấm "Đã in" → chạy các bước giao như danh sách trạng thái Base. Mọi người bình luận / tag / tạo yêu cầu / gắn ảnh; Sale sửa đơn phải ghi chú và được người lên đơn hoặc quản lý duyệt.

## ĐÃ CÓ SẴN (không làm lại) — xem `17-don-kenh.md`
Tab 📦 Đơn các kênh (`kenhboard`): hộp Tạo nhiệm vụ mới (kênh, sale bán, sản phẩm order, phân loại, cọc, tổng, ảnh CK, người theo dõi), giai đoạn Tiếp nhận đơn → Tạo đơn POS → Phân loại đơn → Phòng sản xuất → Kho thành phẩm → Đóng hàng → Hoàn thành/Thất bại, kéo thả, công việc giao bộ phận (thủ công), thảo luận + @tag + ảnh, chuông. Tạo đơn CRM (`taodon`, `crmorders`) với trạng thái Mới → Đã xác nhận → Đang giao → Đã giao / Hủy / Hoàn, trừ kho, tích điểm.

## CÒN THIẾU (so với đề bài)
1. Ô "ghi chú chia tỷ lệ" của Sale. 2. Thêm ảnh CK chưa TỰ giao Kế toán; chưa có nút "Đã check tiền". 3. Chưa có nút "Chuyển tiếp" tự báo đúng bộ phận kế tiếp (cần biết AI thuộc bộ phận nào). 4. Đơn kênh chưa nối với Đơn CRM (không có `crmOrderId`, không điền sẵn). 5. Đơn CRM chưa chia đơn theo TỪNG sản phẩm (chỉ có `saleName` cả đơn). 6. Chưa có luồng Sale sửa → ghi chú → duyệt. 7. Chưa có bước In (Chờ in / Đã in). 8. Trạng thái sau đóng hàng chưa theo danh sách Base (ảnh cuối).

## CÁC BƯỚC (mỗi bước 1 mục nhỏ: code + test + push + cập nhật HANDOFF; bước GAS nhớ Actions deploy-gas xanh, bước web nhớ Ctrl+F5)
- **B1 Bộ phận & người phụ trách.** Settings `kenhDeptMembers` {Kế toán, Lên đơn, Phòng sản xuất, Kho thành phẩm, Đóng hàng, In đơn → danh sách username} + ô khai trong Cài đặt; map giai đoạn → bộ phận. Cột mới ở Đơn Kênh: `splitNote`, `crmOrderId`, `handoffAt/By`; sheet `Đơn Kênh Duyệt` (yêu cầu chỉnh sửa). *Test:* map đúng, đơn cũ không vỡ.
- **B2 Ô ghi chú chia tỷ lệ** ở hộp Tạo/Sửa nhiệm vụ + hiện ở chi tiết đơn (chỉ để sale tự ghi, không tính toán).
- **B3 Ảnh CK → tự giao Kế toán.** Khi đơn có ảnh CK (lúc tạo hoặc thêm sau) tự tạo việc "Check tiền" cho bộ phận Kế toán + chuông (không tạo trùng). Kế toán bấm **Đã check tiền** (thêm ảnh, ghi chú) → thẻ đơn có nhãn "Đã check tiền ✓ + người + giờ". Chạy SONG SONG với luồng của Sale.
- **B4 Nút "Chuyển tiếp".** Sale bấm → sang Tạo đơn POS và chuông + việc tự động cho bộ phận Lên đơn (không phải chờ Kế toán). Mỗi giai đoạn sau cũng có "Chuyển tiếp": người của bộ phận đó bấm xong → sang giai đoạn kế, báo bộ phận kế. Quyền: chỉ người thuộc bộ phận giai đoạn đó (hoặc admin) được chuyển tiếp.
- **B5 Lên đơn chi tiết từ đơn kênh.** Nút "Lên đơn CRM" mở Tạo đơn CRM điền sẵn (SĐT/khách, kênh, sale ban đầu, SP order, tổng, cọc); lưu xong ghi `crmOrderId` vào đơn kênh và hiện liên kết hai chiều.
- **B6 Chia đơn theo sản phẩm.** Mỗi dòng sản phẩm trong Tạo đơn CRM có nút **Chia đơn**: hiện danh sách sale mà sale ban đầu đã chọn, người lên đơn thêm/bớt người, nhập tỷ lệ %; để trống = chia đều (2 người 50/50, 3 người 33,3…); tổng luôn quy về 100%. Lưu trong `items[].sales` (không đổi cột sheet). Có hàm dùng chung tính doanh thu theo sale từng dòng. *(Nối vào báo cáo/hoa hồng làm ở bước riêng sau khi Duyên chốt — xem câu hỏi 2.)*
- **B7 Bình luận nâng cao.** Từ một bình luận bấm "Tạo yêu cầu" → thành công việc giao người (có tag); ảnh trong bình luận đã có, rà lại trên di động.
- **B8 Sale sửa đơn cần duyệt.** Người lên đơn / admin sửa thẳng. Sale sửa → bắt buộc ghi chú → thành "Yêu cầu chỉnh sửa" (hiện trường đổi cũ → mới) chờ người lên đơn hoặc quản lý **Duyệt / Từ chối**; duyệt xong mới áp vào đơn; ghi dòng hệ thống + chuông cho Sale.
- **B9 Bước In.** Đơn CRM đủ thông tin in → trạng thái **Chờ in** + chuông bộ phận In; ai in bấm **Đã in** (lưu người + giờ) → **Đã in** → tự chuyển tiếp sang Đóng hàng.
- **B10 Trạng thái giao hàng theo Base.** Mở rộng luồng: Đã xác nhận → Chờ in → Đã in → Đang đóng hàng → Chờ chuyển hàng → Đã gửi hàng → Đã nhận → Đã thu tiền; nhánh Đang hoàn / Hoàn một phần / Đã hoàn / Đang đổi / Đã đổi / Đã hủy. GIỮ luật cũ: trừ kho khi Đã xác nhận, cộng trả khi Hủy/Hoàn, tích điểm theo trạng thái hợp lệ — phải xếp trạng thái mới vào đúng nhóm trước khi sửa (đây là bước rủi ro nhất, làm sau cùng và test kỹ kho/điểm).
- **B11 Tổng kiểm.** Test chạy trọn luồng trên sheet giả, cập nhật `17-don-kenh.md`, HANDOFF.

## CÂU HỎI CẦN DUYÊN CHỐT (mình đề xuất sẵn, bạn gật hoặc sửa)
1. Ai thuộc bộ phận nào (Kế toán, Lên đơn, In, PSX, Kho TP, Đóng hàng)? Đề xuất: bạn tự khai trong ô Cài đặt ở B1 (mình không đoán).
2. Tỷ lệ chia đơn có ảnh hưởng ngay báo cáo doanh số / hoa hồng / thưởng không? Đề xuất: B6 chỉ LƯU + HIỂN THỊ, nối vào báo cáo thành bước riêng sau (liên quan chia đơn KT `splitextra` đang có).
3. Trạng thái sau Đóng hàng (Đã gửi/Đã nhận/Đã thu tiền…): người dùng bấm tay, hay lấy từ Base/đơn vị vận chuyển? Đề xuất: bấm tay trước.
4. Sale được sửa những trường nào cần duyệt (mọi trường hay chỉ SP/giá/địa chỉ)? Đề xuất: mọi trường.
