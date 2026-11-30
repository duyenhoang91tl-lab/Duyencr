# Trừ tồn kho tự động theo đơn Pos

Mặc định **TẮT**. Nguồn: sheet Pos `dữ liệu đơn`, cột I (Sản phẩm) / J (Mã sản phẩm, ngăn bằng `;`) / K (Số lượng, ngăn bằng `,`). Code: khối "TON KHO — TRU TON TU DONG THEO DON" trong `gas_v13.js` (nằm trong `gas/24_TonKho.gs`). Test: `node tools/test-tonkho-trudon.js`.

## Quy tắc (Duyên chốt 12/10/2026)
- Mỗi **mã** trừ từ kho đang **chứa mã đó** (hiện có 2 kho: Kho sản xuất, Quầy). Mã nằm ở cả 2 kho → dùng thứ tự ưu tiên; chưa đặt thì **giữ đơn** (`cho_duyet`).
- **Combo**: admin khai báo thành phần (sheet `KhoCombo`); trừ theo thành phần × số lượng. Combo (mã `CB…` hoặc tên có "COMBO") **chưa khai báo → giữ cả đơn**, không trừ; khai báo xong lần chạy sau tự trừ.
- Mã không thuộc kho nào và không giống combo (dịch vụ, quà, nguyên vật liệu) → bỏ qua, không chặn đơn.
- Đơn **Hủy / Hoàn** (`Hủy đơn`, `Hoàn đơn`, `Đã hoàn`, `Đang hoàn`) → không trừ; nếu đã trừ thì **cộng trả đúng số đã trừ**; đơn hủy rồi có lại → trừ lại.
- **Không để tồn âm**: trừ tối đa bằng tồn hiện có, phần thiếu ghi vào báo cáo `shortages` để kho kiểm lại.
- Số lượng bất thường (≤ 0, không phải số, > 500 như `2001`), số mã ≠ số lượng → **giữ đơn**, không trừ.

## An toàn
- Chỉ xét đơn có ngày ≥ **ngày bắt đầu** (`start`) — admin PHẢI đặt; không bao giờ trừ lịch sử.
- **Sổ cái** (sheet `TonKhoTruDon`): khóa đơn = ngày | SĐT | mã | SL | giá trị | ghi chú → mỗi đơn trừ **đúng 1 lần**, chạy lại không trừ thêm; dòng import lặp chỉ tính 1.
- Đơn bị sửa (khóa đổi) hoặc mất khỏi sheet → báo **mồ côi** (`orphans`); admin tự hoàn bằng `tonKhoTruDonHoanTay`, hệ thống **không tự hoàn**.
- Mỗi lần chạy tối đa 300 đơn mới/đổi; phần còn lại chạy tiếp lần sau.
- Cấu hình nằm sheet riêng `KhoCauHinh` (KHÔNG dùng `setSetting` chung vì action đó cho client ghi khóa bất kỳ). Mọi lần trừ/cộng trả ghi `TonKhoLog` (loại `tru_don` / `hoan_don`, kèm `ref` = khóa đơn, người = `he-thong`).

## Cách bật (admin)
1. Deploy GAS bản mới (có `gas/24_TonKho.gs`).
2. Sheet **`KhoCauHinh`** (tự tạo lần đầu): thêm dòng `start` = `dd/MM/yyyy` (ngày bắt đầu trừ, vd `13/10/2026`). Nếu có mã nằm ở 2 kho: dòng `priority` = `["<id kho ưu tiên>", "<id kho kia>"]` (id lấy ở sheet `Kho`). Chưa bật gì cả: `mode` để trống/`off`.
3. Sheet **`KhoCombo`**: mỗi combo 1 dòng — `comboCode`, `name`, `components` dạng `[{"code":"MÃ-1","qty":1},{"code":"MÃ-2","qty":2}]`, `active` = TRUE.
4. Chạy `tonKhoTruDonXemTruocTay` (Apps Script Editor → Run → xem Execution log) — **chỉ xem, không ghi**: đơn nào sẽ trừ, đơn nào bị giữ và vì sao, mã không thuộc kho nào, thiếu tồn. Sửa combo/ưu tiên cho tới khi hợp lý.
5. Đặt `mode` = `on` trong `KhoCauHinh`, chạy `tonKhoTruDonCaiTrigger` (mỗi 10 phút tự trừ). Theo dõi sheet `TonKhoTruDon` (cột `status`: `da_tru` / `da_hoan` / `cho_duyet`) và `TonKhoLog`.
6. Tắt: đặt `mode` = `off` (hoặc chạy `tonKhoTruDonGoTrigger`). Không cần xóa gì; số đã trừ giữ nguyên.

## Action (cần token admin) — để làm giao diện sau
`tonKhoTruDonCauHinh` {mode, start, priority}, `tonKhoTruDonXemTruoc`, `tonKhoTruDonChay`, `tonKhoTruDonHoanTay` {key}, `khoComboSave` {combo:{code,name,components,active}}; GET `khoCombo`, `tonKhoTruDonTrangThai`.

## Đơn tạo từ CRM (bước 4c, 27/11/2026)
- Đơn CRM (sheet `Đơn CRM`) cũng trừ kho: đổi sang **Đã xác nhận** → trừ; **Hủy/Hoàn** → cộng trả đúng số đã trừ. Cùng sổ cái `TonKhoTruDon` nhưng khoá riêng `CRM|<mã đơn>` (không lẫn đơn POS, không bị báo "mồ côi"). Cùng công tắc `mode` (off → không đổi gì; cộng trả vẫn chạy dù đã tắt).
- Mã SP lấy từ cột `code` của từng dòng đơn. Dòng thiếu mã / combo chưa khai báo / mã 2 kho chưa đặt `priority` → giữ cả đơn (sổ cái `cho_duyet`, KHÔNG chặn đổi trạng thái). Admin sửa cấu hình rồi chạy lại bằng action `crmOrderStockRetry` {orderId}. Code: `_crmStockPlan_/_crmStockApply_/_crmStockReverse_` (gas/35_CrmOrder.gs). Test: `node tools/test-crm-order-stock.js`.

## Lấy số tồn thẳng từ link Drive (29/11/2026)
Web: 📦 Tồn kho → chọn kho → **🔗 Lấy từ link** → (admin) dán link file “Tổng hợp tồn kho” (.xlsx trên Drive hoặc Google Sheet) → **Xem trước** → **Lấy số tồn**.
- Số tồn đặt ĐÚNG theo file; ô “Cuối kỳ” trống = 0 (áp dụng cả “📥 Nhập Excel”). Mã chỉ có trong CRM, không có trong file → giữ nguyên.
- Tích “Tự cập nhật” → trigger `tonKhoLinkTick` kiểm tra mỗi giờ, CHỈ ghi khi dữ liệu file đổi. File không đổi thì số CRM đã trừ / sửa tay được giữ. File đổi thì ghi đè theo file.
- ⚠ Dùng chung với trừ kho tự động: sau khi file ghi đè, đơn đã trừ TRƯỚC đó mà bị hoàn/hủy vẫn được cộng trả — nếu file đã tính hàng hoàn thì số bị dư, kiểm tra lại.
- Không ghi gì khi: file không có dòng hàng, quá nửa ô trống, cột “Tên kho” khác tên kho CRM, file thiếu quá nửa mặt hàng của kho (kho từ 20 mã).
- Quyền: gắn/đổi link, bật/tắt tự cập nhật = admin; leader kho xem trước + lấy theo link đã lưu. File phải mở được bằng tài khoản chạy Apps Script (hoặc chia sẻ “ai có đường liên kết đều xem được”).
- Lưu ở `KhoCauHinh` khoá `link:<khoId>`; **không ghi link vào code** (repo công khai). Test: `node tools/test-tonkho-link.js`.

### Gắn sẵn file kho sản xuất — không phải dán link (30/11/2026)
- Mở 📦 Tồn kho (tài khoản bất kỳ) → web gọi `tonKhoLinkAuto` (1 lần mỗi lần tải trang). Nếu kho “KHO SẢN XUẤT” chưa gắn link: server tìm trong Drive của tài khoản chạy script, tự tạo kho nếu thiếu, lấy tồn, bật tự cập nhật.
- Code chỉ giữ **SHA-256 của ID file** (`TKLINK_AUTO_.idHash`), không giữ link. Đổi sang file khác: admin dán link mới trong “🔗 Lấy từ link”.
- Không thấy file → báo admin: mở link bằng tài khoản chạy CRM / chia sẻ file cho tài khoản đó; 10 phút sau thử lại. Admin đã tắt tự cập nhật hoặc ngưng kho thì không làm gì.

## AI tra tồn kho (30/11/2026)
- Gợi ý trả lời khách (cả 2 extension, action `ai`): khi tin khách hỏi còn hàng, prompt kèm **CÒN / HẾT** của mặt hàng khớp (không đưa số lượng). Không rõ mặt hàng → dặn AI không tự khẳng định.
- Nhân viên: ô “Hỏi AI” giá (`priceQa`) và trợ lý trên web CRM (`tonKhoAsk`) trả **số lượng** theo từng kho, lấy thẳng từ sheet (không qua AI).
- Nhận diện: mã hàng, hoặc ≥2 từ đặc trưng trong tên (có dấu hay không dấu), lọc theo loại (charm / hạt / vòng tay…) và size. Code: `_tkAi*` trong khối 24_TonKho.

