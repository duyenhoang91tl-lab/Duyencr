# 21 — Mã bốc thăm (trạng thái + quy tắc) — cập nhật 16/12/2026

Đặc tả: `docs/KE-HOACH-MA-BOC-THAM.md` (thắng nếu lệch). Các bước: `docs/MA-BOC-THAM-CAC-BUOC.md`.

## Đã có trong gas_v13.js (test: tools/test-lucky-*.js, 7 file đều xanh 16/12)
| Bước | Hàm / action | Ghi chú |
|---|---|---|
| B1 | `luckyCountLines_`, `luckyRulesParse_` | đếm mã tối đa theo dòng sản phẩm của đơn |
| B2a | `luckyGenCodes_(existing,n,month,rng)` | mã `T<tháng>-` + 6 ký tự, bỏ I/O/0/1 |
| B2b | POST `luckyCreate` + sheet "Mã bốc thăm" (14 cột) | status đầu `cho`; trùng lô (cùng SĐT+ngày) → `DUP`, `force` chỉ admin; ghi dưới LockService |
| B3a | `luckyMatch_` (hàm thuần) | khớp lô ↔ đơn POS; hạn = ngày đặt + `graceDays` NGÀY LÀM VIỆC (T6/T7/CN → T2); đơn hủy/hoàn → mã `huy`; chạy lại ra `[]` |
| B8a | GET công khai `luckyPublic` | `phone=` (≥9 số, khớp chính xác) hoặc `list=1` (chỉ `active`, che tên/SĐT/mã); 20 lượt/10 phút khoá chung |
| B3b | `luckyActivateRun_` (+ `luckyActivatePlan_`, `_luckyBatchesFromRows_`, `_luckyPosOrdersFromRows_`) | gắn vào tick POS `_posDongBoTickRun_` (chỉ khi sync `ok`, không `partial`); đọc ĐUÔI sheet `pos` (4000 dòng, cột T = mã đơn POS); ghi J status / K posOrderId / L activatedAt / N note dưới LockService; pos thiếu/rỗng → bỏ qua, KHÔNG huỷ mã |
| B3b | GET `luckyList`, POST `luckyActivateNow` (admin) | `luckyList` ai đăng nhập cũng xem (demo không gọi được); extension KHÔNG có quyền 2 action này; chạy tay trong Editor: `luckyKichHoatNgay` |
| B8b | `luckyview.html` | trang khách tra theo SĐT + danh sách đã che; không nạp JS/CSS CRM; có trong build-dist + deploy-web |

## CHƯA làm (theo thứ tự)
B4a/B4b (CRM web: tab "🎁 Mã bốc thăm" + form + cài luật) → B5a/B5b (extension Zalo/Pancake, viết tắt) → B6 (Android) → B7 (bốc thăm, chỉ admin) → **B9 đầy đủ** (làm cuối).
Hệ quả hiện tại: mã đã có đường kích hoạt theo tick POS nhưng CHƯA có giao diện tạo mã trên web (B4a), nên chưa mã nào được sale tạo ngoài gọi API.
Mã `trung` (đã trúng) CHIẾM hạn mức đơn như `active` (`_luckyBatchesFromRows_` + `luckyMatch_` không bao giờ đổi trạng thái của nó) nên bốc xong không có đơn nào bị gắn thêm mã. Khách tra `luckyPublic` thấy mã `trung` (nhãn 🏆 Trúng thưởng) + trường `won`; danh sách khách tham gia vẫn giữ mã đó (đã che, không đánh dấu trúng) — B7c.
⚠ Chưa bắt buộc (cân nhắc): sale thường tối đa `luckyRules.maxPerOrder` mã/lô (main đang cho 1–10); chặn ngày lập đơn ngoài 35 ngày trước → ngày mai.

## B9 đầy đủ — cần Duyên đưa trước khi chốt
3–5 ca đơn thật: (1) đơn đặt 17h+ trước ngày nghỉ, (2) đơn tối thứ 7 (hạn rơi sang T2), (3) đơn bị hủy/hoàn sau khi đã active, (4) đơn có quà/bi vàng (loại khỏi đếm), (5) một SĐT tạo 2 lô cùng ngày (phải báo DUP). Mỗi ca: SĐT, ngày đặt, sản phẩm, mã đơn POS, kết quả mong đợi → đưa vào `tools/test-lucky-*.js`.

## Cách chỉnh luật (B3b đã xong; giao diện chỉnh ở B4b, tạm ghi qua setSetting/Settings)
`luckyGraceDays` (1–5, sai → 1) và `luckyRules` (tối đa/đơn, chuỗi 3/5, từ khoá bỏ) nằm ở sheet Settings; mã `huy`/`trung` không bao giờ bị đổi lại.

## Cần nhớ khi sửa
- Hàm lucky dùng chung `normPhone_`, `_donHasExcludedStatus_`: grep nơi gọi trước khi sửa.
- Sửa gas_v13.js → `node tools/split-gas.js` rồi `--check`; chờ deploy-gas xanh.

## B7d — Bốc GIẤY → đánh dấu trúng thủ công (17/12/2026)
- Duyên có thể in danh sách mã active (tab "🎁 Mã bốc thăm" → "Cuối tháng" → In) rồi **bốc giấy**; bốc xong dán các mã trúng vào ô "✍️ Đã bốc giấy? Nhập mã trúng" (mỗi dòng 1 mã, theo thứ tự giải, tên giải tuỳ chọn) → xác nhận → POST `luckyMarkWon {token, codes[], prize?}` (**chỉ admin**, extension KHÔNG gọi được).
- **Tất cả hoặc không**: có mã gõ sai / không có / còn `cho` / đã `trung` / `huy` → `INVALID` kèm lý do từng mã, KHÔNG đổi mã nào. Mã hợp lệ (đang `active`) → `trung`, ghi chú dòng mã "(boc giay)", ghi sheet "Lịch sử bốc thăm" (drawId `M…`, poolSize 0 = bốc ngoài hệ thống) TRƯỚC rồi mới đổi trạng thái; chạy trong LockService, tối đa 100 mã/lần. Khách tra trên luckyview thấy nhãn "🎉 Trúng thưởng" (B7c).
- Không có thao tác "bỏ trúng" trên giao diện (nhầm mã → sửa tay cột `status` về `active` trong sheet "Mã bốc thăm"; dòng lịch sử vẫn còn để đối chiếu).
- Test: `tools/test-lucky-mark.js` (backend), `tools/test-lucky-mark-ui.js` (giao diện).

## 1 SĐT = 1 khách = 1 tên (Duyên 2026-12-18)
- `luckyFirstNameMap_(vals)` (thuần): SĐT chuẩn hoá → tên ĐẦU TIÊN khác rỗng trong sheet. `luckyCreate_` luôn lưu tên đó cho lô mới (tên sale nhập khác chỉ ghi vào cột ghi chú + trả `nameNote {kept, ignored}`; web hiện cảnh báo vàng). So sánh tên bỏ hoa/dấu/khoảng trắng. Lô đầu không tên → tên đầu tiên có tên về sau thành "khách đầu".
- `luckyList_` hiện tên khách đầu cho mọi dòng cùng SĐT (dữ liệu cũ nhiều tên không cần sửa tay).
- Chống trùng lô KHÔNG phụ thuộc tên: cùng SĐT + cùng ngày còn mã chờ/active → DUP kể cả tên khác. Cùng SĐT, ngày khác vẫn tạo được (đơn ngày khác) nhưng tính cho khách đầu. Lô `huy` (vd quá hạn) không tính là trùng.
- Test: `tools/test-lucky-onename.js` (21 ca, phá thử 7 kiểu đều đỏ).

## Trang tạo mã tối giản cho CS: `luckycs.html` (20/12/2026)
- 1 file tĩnh (không nạp tài nguyên ngoài), cùng nơi với `luckyview.html`; CS đăng nhập tài khoản CRM (action `webLogin`), nhập SĐT + ngày đặt + số mã (1–10) → gọi `luckyCreate` bằng token → hiện mã + câu gửi khách + nút Copy; có danh sách các lô đã tạo trong lần mở trang (chỉ trong bộ nhớ, tải lại là mất).
- Dùng chung khoá `vt_token` với `viettat.html` nên đã đăng nhập bên đó là vào thẳng. KHÔNG lưu mật khẩu. Không có `force`: trùng lô (DUP) chỉ báo + hiện mã đã có, quản lý/admin tạo thêm lô trên CRM.
- Tên người tạo do server lấy từ token (trang không gửi `saleName`). Test: `tools/test-lucky-cs.js` (chạy trong deploy-web). Đã thêm vào `tools/build-dist.js` + `deploy-web.yml`.
- Trang khách `luckyview.html` hiện 4 nhãn: **Chờ đơn** (`cho`) · **Đã kích hoạt** (`active`) · **Hủy** (`huy`) · **🏆 Trúng thưởng** (`trung`).
