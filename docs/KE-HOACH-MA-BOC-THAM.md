# Kế hoạch: MÃ BỐC THĂM TRÚNG THƯỞNG (sale tạo mã cho khách, active khi có đơn POS)

Trạng thái: CHỈ LÊN KẾ HOẠCH (15/12/2026), chưa code. Duyên đã trả lời 6 câu hỏi (mục 7) — mục 7 GHI ĐÈ các đề xuất mặc định ở mục 3/6 nếu lệch.

## 1. Yêu cầu (theo lời Duyên)
- Sale nhập SĐT khách + ngày + số mã quà (vd 3) → CRM tự sinh đúng ngần ấy mã KHÔNG trùng nhau; sale copy gửi khách.
- Mã dùng để bốc thăm cuối tháng. Mã chỉ CÓ HIỆU LỰC (active) khi khách đó có đơn trên POS ứng với ngày sale lập đơn.
- POS có thể lên chậm: đơn sau 17:00 → hôm sau; tối T7/CN → thứ Hai. Nên khớp phải có "độ trễ cho phép".
- Mã ghi vào MỘT TRANG TÍNH RIÊNG để mọi người theo dõi; cuối tháng copy/in để bốc thăm.
- Tạo mã được từ: app Viết tắt (Android), web Viết tắt, CRM web, Pancake AI.

## 2. Thiết kế dữ liệu — sheet "Mã bốc thăm" (file CRM chính, cạnh "KH Chăm sóc mới")
Cột: `code | phone | name | saleName | orderDate(ngày sale lập đơn, yyyy-MM-dd) | batchId | idx(1..n của lô) | createdAt | createdBy | status | posOrderId | activatedAt | month(yyyy-MM bốc thăm) | note`
- `status`: `cho` (chờ đơn POS) → `active` (đã khớp đơn POS) → `huy` (hết hạn/sale hủy) → (tuỳ chọn) `trung` (đã bốc trúng).
- Mã dạng ngắn dễ đọc/gõ: 6 ký tự A-Z/0-9 bỏ ký tự dễ nhầm (0/O,1/I) — vd `K7M2QX`; kiểm tra trùng với TOÀN BỘ sheet trước khi ghi (dưới LockService), sinh lại nếu trùng. Không suy ra được từ SĐT.
- Tái dùng pattern có sẵn: `SH_CARE_LEAD`/`addCareLead_` (ghi nhẹ, chống trùng), `_posKeyAdmin_`/`_tplCaller_` (nhận diện người gọi).

## 3. Luật nghiệp vụ (cần chốt, đề xuất mặc định)
1. Mỗi lô = (SĐT, ngày, n mã). Chống tạo trùng: cùng SĐT + cùng ngày đã có lô → hỏi "đã có N mã, tạo thêm?" (mặc định chặn, chỉ admin tạo thêm).
2. Khớp active: có đơn trong sheet `pos` (sheet pos đã đồng bộ 10 phút/lần) với SĐT khách (chuẩn hoá 0/84) VÀ ngày đơn nằm trong [orderDate, orderDate+hạn] — đề xuất hạn: hết ngày làm việc kế tiếp (đơn 17:00+ → hôm sau), T7/CN gom sang thứ Hai; rộng hơn: +3 ngày để chắc. Đơn không thuộc trạng thái hủy/hoàn (dùng `POS_EXCLUDED_ORDER_STATUSES_` có sẵn).
3. Sale phải khớp: đơn POS có tên sale ≈ sale tạo mã (dùng `_donSaleNamesFromThe_`/gộp tên có sẵn) — để chặn mượn SĐT khách khác. (câu hỏi 6.3)
4. Quá hạn khớp (vd sau 7 ngày chưa có đơn POS) → `huy` tự động, hiển thị rõ lý do.
5. Đơn sau đó bị hoàn/hủy trên POS → mã quay về `huy` (đồng bộ lại mỗi lượt quét).
6. Mỗi mã thuộc `month` của orderDate; cuối tháng chỉ in mã `active` của tháng đó.

## 4. Các bước triển khai (mỗi bước = 1 file/1 push, có test, cập nhật HANDOFF)
- B1 — Backend sinh mã (gas_v13.js, action `luckyCreate`): sinh n mã không trùng, ghi sheet "Mã bốc thăm" (tạo sheet nếu thiếu), trả danh sách; chuẩn hoá SĐT; giới hạn n (1–10) + chống lô trùng; ghi người tạo. Test: trùng mã/đua 2 lượt (Lock), SĐT sai, n quá lớn; phá thử.
- B2 — Backend kích hoạt (`luckyActivate_` + action `luckyList`): đọc các mã `cho`, đối chiếu sheet `pos` theo luật mục 3; đặt `active`/`huy`, ghi posOrderId. Hàm thuần `luckyMatch_(lo, posRows)` test kỹ các ca: đơn cùng ngày, sau 17h, T7/CN→T2, đơn hủy, sai sale, SĐT 84/0. Gắn vào tick 10 phút sau đồng bộ POS (+ chạy tay được).
- B3 — CRM web: tab/nút "🎁 Mã bốc thăm": form SĐT + ngày + số mã → hiện mã + nút "Copy tất cả" (kèm câu mẫu "Mã của anh/chị: A, B, C"); danh sách theo dõi lọc theo sale/ngày/trạng thái (active xanh, chờ vàng, hủy xám); admin xuất danh sách in (Ctrl+P / "Xuất ra Sheet"). Nạp lazy (đang sát ngưỡng 900 KB gzip) → file js riêng, đăng ký LazyJs.
- B4 — Viết tắt web (viettat.html/PWA) + Pancake AI + Zalo AI (nếu muốn): form nhỏ dùng lại API B1, SĐT tự điền từ khách đang mở chat (Pancake/Zalo đã có `lookup`). Thêm `luckyCreate`/`luckyList` vào bảng quyền theo extension (dòng ~2819: pancake/zalo) — parity 2 extension.
- B5 — App Android Viết tắt: màn/hộp thoại "Mã bốc thăm" trong CrmWeb/Picker (SĐT, ngày mặc định hôm nay, số mã, nút Tạo → Copy). Tăng versionCode/versionName; không có SDK nên dựa workflow Build Android.
- B6 — Báo cáo cuối tháng: màn "Mã bốc thăm tháng X": đếm mã active theo sale/khách, nút in (mỗi mã 1 ô, có tên khách mask SĐT), nút "Bốc thăm ngẫu nhiên" (chọn N mã trúng, ghi `trung`, lưu lịch sử để minh bạch).
- B7 — Soát: thử với đơn thật (Duyên đưa 3–5 ca: đơn 17h+, đơn T7), đối chiếu, tài liệu docs/crm-kb, HANDOFF.

## 5. Rủi ro/lưu ý
- Đồng bộ POS chậm hoặc đơn lên POS trễ >hạn → mã bị huỷ oan: cho admin nút "kích hoạt tay" + hạn cấu hình trong Settings.
- Sale gian lận (tạo mã không có đơn): đã chặn bằng active chỉ khi có đơn POS khớp SĐT (+ sale).
- Bảo mật: sheet chứa SĐT khách → chỉ hiển thị cho tài khoản đã đăng nhập; không đưa vào log công khai.
- Dung lượng web: bắt buộc nạp khi cần để không vượt ngưỡng deploy-web.

## 6. Câu hỏi cần Duyên chốt
1. "Số mã" tối đa bao nhiêu/khách? Số mã có phụ thuộc giá trị đơn (vd mỗi 5tr = 1 mã) hay sale tự nhập?
2. Hạn khớp đơn POS: chốt +1 ngày làm việc (đơn 17h+ / T7–CN → T2) hay rộng hơn (3 ngày)? Quá bao lâu mã bị huỷ?
3. Có bắt buộc đơn POS đúng SALE tạo mã không, hay chỉ cần đúng SĐT?
4. Một khách mua nhiều đơn nhiều ngày: mỗi ngày sale tạo mã riêng, hay 1 khách/tháng chỉ nhận 1 lô?
5. Định dạng mã: 6 ký tự ngẫu nhiên (K7M2QX) hay có tiền tố tháng (T12-K7M2)? Cần gửi kèm câu mẫu nào cho khách?
6. Ai được xem toàn bộ sheet / bốc thăm: chỉ admin hay cả team?

## 7. QUYẾT ĐỊNH CỦA DUYÊN (15/12 19:42) — thắng mọi đề xuất phía trên
1. SỐ MÃ TÍNH THEO SẢN PHẨM CỦA ĐƠN (không phải sale tự nhập tuỳ ý), tối đa 5 mã/đơn:
   - Bảng luật cài được (admin, Settings `luckyRules`): từ khoá sản phẩm → số mã. Có danh sách "không tính" (vd dây chuyền vàng = 0 mã).
   - Vòng chuỗi: tính theo SỐ CHUỖI — chuỗi 3 = 2 mã, chuỗi 5 = 3 mã. Vòng chuỗi mix nhiều món trên cùng vòng = chỉ 1 sản phẩm (tính theo số chuỗi).
   - Món khác cộng riêng: vd vòng chuỗi 5 (3) + nhẫn (1) + lắc tay (1) = 5 mã; mặt cổ = 1 mã (dây chuyền vàng = 0). Vượt 5 → cắt còn 5.
   - Khách mua nhiều đơn/nhiều ngày: nhiều lô, KHÔNG giới hạn tổng số mã.
2. Hạn khớp POS mặc định +1 ngày (admin chỉnh 2 hoặc 3 trong Settings `luckyGraceDays`). Điều kiện active: đơn POS đúng khách (SĐT) + đúng ngày sale đã điền (±1 ngày theo hạn trên). KHÔNG bắt buộc đúng sale.
3. Mã có tiền tố tháng: `T12-` + 6 ký tự (vd T12-K7M2QX). Câu sale gửi khách (nút "Copy"): "Em gửi chị {n} mã bốc thăm trúng thưởng sau nhé: 1. {mã} 2. {mã} … Chúc chị may mắn và mang về giải thưởng cao nhất."
4. AI cũng xem được: mọi người xem được, kể cả KHÁCH → thêm TAB RIÊNG công khai trên web CRM (link gửi được cho khách), xem mục 8.

## 8. TAB "TRA CỨU MÃ BỐC THĂM" CÔNG KHAI (làm SAU, chỉ làm nếu dễ — Duyên cho phép bỏ qua)
- Trang/tab riêng, không cần đăng nhập, link gửi được cho khách.
- Tra theo SĐT hoặc theo mã → khách thấy mình có bao nhiêu mã (và từng mã, trạng thái active/chờ).
- Danh sách khách tham gia: Tên khách + SĐT che 3 số cuối + mã che 5 ký tự cuối (vd T12-K*****). Chỉ mã active hiện trong danh sách.
- Rủi ro cần chặn: (a) action công khai chỉ trả dữ liệu đã che, không lộ SĐT/tên đầy đủ; (b) tra theo SĐT phải nhập ĐỦ số và giới hạn tần suất (chống dò từng số); (c) tra theo mã chỉ trả đúng khách đó, không liệt kê; (d) không dùng token admin; cache ngắn để không nặng GAS.
- Vì web CRM đang yêu cầu đăng nhập và sát ngưỡng dung lượng → đề xuất 1 file trang riêng `luckyview.html` (nhẹ, không nạp JS CRM) + action GAS công khai `luckyPublic` (đọc-chỉ).

## 9. KẾ HOẠCH CẬP NHẬT (thứ tự làm)
- B1 `luckyRules` + hàm thuần `luckyCount_(items, rules)` (luật chuỗi 3/5, mix = 1 sp, cắt 5, danh sách không tính, mặt cổ) + test đúng các ví dụ Duyên (chuỗi 5 + nhẫn + lắc tay = 5; dây chuyền vàng = 0; mặt cổ = 1) + phá thử.
- B2 Backend sinh mã (`luckyCreate`): nhận SĐT + ngày → TỰ lấy đơn Base của khách đúng ngày để tính số mã (sale xem/đổi sản phẩm trong đơn nếu cần), sinh `T12-xxxxxx` không trùng, ghi sheet "Mã bốc thăm".
- B3 Kích hoạt theo đơn POS (`luckyMatch_`, hạn `luckyGraceDays` mặc định 1, gắn tick 10 phút; đơn hủy/hoàn → hủy mã).
- B4 CRM web: form + Copy theo câu mẫu + danh sách theo dõi (lazy file).
- B5 Viết tắt web + Pancake AI (+Zalo nếu muốn) dùng chung API B2.
- B6 App Android Viết tắt (hộp thoại tạo mã + Copy).
- B7 Cuối tháng: in danh sách + bốc thăm ngẫu nhiên có lưu lịch sử.
- B8 (tuỳ chọn) Tab/trang tra cứu công khai mục 8.

## 10. Còn cần Duyên xác nhận (ít, có thể làm trước theo mặc định)
1. Số mã tự tính từ ĐƠN BASE của khách ngày đó (sale chỉ nhập SĐT + ngày) — đúng ý chưa? Nếu đơn Base chưa có thì sale chọn sản phẩm tay.
2. Bảng luật khởi đầu: nêu giúp danh sách từ khoá (vòng chuỗi 3/5/…, nhẫn, lắc tay, mặt cổ, dây chuyền vàng, các sản phẩm khác muốn tính hoặc bỏ). Em sẽ đưa bảng mặc định để chị sửa.
3. Tra cứu theo SĐT trên trang công khai: cho khách thấy ĐỦ mã của mình khi nhập đúng SĐT (kèm giới hạn tần suất) — ok không?

## 11. CHỐT LẦN 3 (15/12 19:49) — thắng mọi mục trước nếu lệch
- LUỒNG: sale đang chat, CHƯA lập đơn → nhập SĐT + ngày + SỐ MÃ (sale tự ghi) → CRM sinh mã (trạng thái `cho`) → sale gửi khách → khách xác nhận → sale lên đơn → đơn POS lên thì mã mới ACTIVE. KHÔNG tra đơn Base để tính số mã lúc tạo.
- Số mã ĐƯỢC PHÉP của đơn tính từ SẢN PHẨM ĐƠN POS lúc kích hoạt (B1 `luckyCountLines_`); mã active tối đa = số được phép (lô 5 mã nhưng đơn chỉ đủ 3 → 3 mã active, 2 mã giữ `cho`/`huy` theo hạn). Quà/bi vàng/dịch vụ = 0 mã — dùng ĐÚNG phân loại chương trình thưởng (`_bcLineCls_`, map `bonusProductMap`).
- Tra cứu công khai theo SĐT: OK (kèm giới hạn tần suất).
- Giả định đã cài trong B1 (xin Duyên xem lại): nhiều dòng "vòng" trong 1 đơn = 1 vòng mix (lấy dòng cao nhất, không cộng); charm đi kèm vòng = 0; chuỗi 1–2 = 1 mã, 3–4 = 2 mã, 5 trở lên = 3 mã; vòng không ghi số chuỗi = 1 mã; "dây chuyền vàng" bỏ qua theo từ khoá (Settings `luckyRules.skipKeywords`).

## 12. TIẾN ĐỘ
- ✅ B1 xong (15/12): `luckyCountLines_`/`luckyRulesParse_` trong gas_v13.js + `tools/test-lucky-count.js` (20 ca, phá thử 5 kiểu đều đỏ).
- ⏭ B2: action `luckyCreate` (SĐT + ngày + số mã → sinh `T12-xxxxxx`, ghi sheet "Mã bốc thăm").
