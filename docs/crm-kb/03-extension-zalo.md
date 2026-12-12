# 03 — Extension Zalo AI (`extension-zalo/`)

Chạy trên `chat.zalo.me`. File: `zalo-content.js` (~2800 dòng), `zalo-content.css`, `zalo-options.html/js`, `zalo-popup.html/js`, `manifest.json`, `icons/`. Sửa xong → reload extension trong `chrome://extensions`. Không có background service worker.

## Giao diện
- Nút tròn nổi `#ome-zai-toggle` (góc dưới phải, fixed) mở/đóng panel `#ome-zai-panel` qua class `.open`/`.shifted`. Toàn bộ style ở `zalo-content.css` (lỗi đầu tiên từng gặp: ban đầu KHÔNG có CSS nào → thiếu `position: fixed` nên panel vô hình).
- Tiền tố class `zai-`; id chính giữ tiền tố `ome` lịch sử (không đổi). z-index 2147483647.
- Panel từ trên xuống: header (tiêu đề + ⚙) → khối cấu hình (URL GAS + 3 API key + 3 link Drive/Sheet + checkbox tự soạn khi mở chat) → thanh CS dính (tên CS + nick Zalo, lưu storage, tự gắn vào mọi lần lưu) → dropdown gộp `#zai-menu-sel` (📢 Gửi hàng loạt / 🔍 Quét trạng thái kết bạn / 🔔 Lịch hẹn) → khu làm việc: tra cứu SĐT, chọn giọng văn + "3 câu mở đầu" + "Tạo gợi ý phản hồi", form cập nhật CS (status/zalo/khStatus/ngày hẹn+ghi chú/sinh nhật/ghi chú CS có lịch sử; luôn hiện kể cả khách mới — ô `#zai-name-input` BẮT BUỘC cho khách mới), thẻ thông tin khách (đơn, chip trạng thái, dò đơn trùng).

## Logic chính
- `doLookup()`: check cache cục bộ 5 phút, luôn hiện cache ngay rồi âm thầm đối chiếu server (`_revalidateFromServer_`). `pollCareTick_()` tự tra lại mỗi 6 giây khi panel mở+hiện, gộp thay đổi từ CS khác/Sasum mà không ghi đè field đang gõ dở (so với baseline `_lastServerCare`).
- `_syncZaloStatusForOpenChat_` / `detectZaloFriendStatus_` đọc DOM chat để đoán trạng thái kết bạn: tên có NHD→"Zalo ngừng hd", có CTN→"Chặn", có nút "Gửi kết bạn"→"Chưa kết bạn", có "Đã gửi/hủy yêu cầu"→"Chưa đồng ý", còn lại→"Đã kết bạn". Ghi qua action hẹp `syncZaloFriendStatus` (KHÔNG dùng `saveSingle` ở đây, tránh ghi đè field khác bằng cache cũ).
- Gửi hàng loạt (`startBroadcast_`...): giới hạn 200 khách/ngày/máy; bật/tắt riêng từng máy; tuỳ chọn khớp đúng nick Zalo khách trước khi gửi; tối đa 4 kịch bản luân phiên (1 bản gốc sửa tay + tối đa 3 bản AI viết lại, CS duyệt trước); tự dò+đồng bộ kết bạn từng khách; giãn cách ngẫu nhiên + nghỉ dài định kỳ chống spam.
- Quét trạng thái kết bạn (`scanZaloFriendStatus_`): phương án dự phòng cho khách chưa có lịch sử đơn — quét regex SĐT trên màn hình (loại khung chat và ô soạn tin), đoán theo chữ xung quanh, CS xem lại/sửa trước khi đồng bộ.

## Storage & quyền
Xem `07-reference-tables.md` (key `ome_*` trong storage.local; quyền manifest).

## 💰 Tìm sản phẩm & tin nhắn gợi ý (2026-10-13) — dùng được KHÔNG cần API key
Khung `#zai-price-wrap` (trước là "Tra cứu bảng giá"): gõ tên sản phẩm + **Tìm** (hoặc Enter) → `doPriceSearchZai_` chạy SONG SONG `action=priceSearch` (DANH_MUC) và `action=messageTemplates` (thư viện mẫu tin nhắn, cùng nguồn với CRM tab Zalo AI và Pancake AI; chỉ lấy mẫu `status==='approved'`, cache 60 giây). `renderPriceRowsZai_(rows, q, tpls)`: mỗi dòng sản phẩm kèm tối đa 3 mẫu có "sản phẩm áp dụng" (≥3 ký tự, so không dấu) xuất hiện trong chữ của dòng; mẫu khớp từ khoá nhưng chưa gắn sản phẩm nào (VD chủ đề "khách hỏi giá") hiện ở mục "💬 Tin nhắn gợi ý". Xếp hạng y hệt CRM `tplSearch` (sản phẩm 5, chủ đề 3, tag 3, tiêu đề 2, nội dung 1; mọi từ phải khớp ≥1 trường). Mỗi mẫu có **↳ Dán vào ô chat** (`fillZaloInput_`: chỉ ĐIỀN bằng `insertText`, KHÔNG bấm Gửi — CS đọc lại rồi tự gửi; không thấy ô chat thì copy clipboard) và **📋 Copy**. Lỗi tải mẫu không làm hỏng danh sách sản phẩm.
Khi `✨ Tạo gợi ý phản hồi` lỗi (chưa có key / hết lượt 429 / lỗi mạng) → `_zaiAiFallbackHint_` hiện nhắc + nút "🔎 Tìm sản phẩm & tin nhắn mẫu" (điền sẵn ô tìm bằng ô ngữ cảnh rồi tìm luôn). Test: `node tools/test-zalo-tpl-suggest.js` (cần jsdom). Pancake AI làm y hệt (xem `04-extension-pancake.md`).

## 🐱 Mèo AI — khung "Trợ lý AI" (2026-12-12, `zalo-meo-ai.js`)
Giống hệt Mèo AI của Pancake AI (xem `extension-pancake/README.md`, mục 🐱): nút mèo nổi (kéo được, nhớ vị trí ở `storage.local.zaiMeoPos`) → 5 chế độ 👤 Khách đang mở · ⏰ Nhắc hẹn hôm nay · 💰 Giá · 📦 Tồn kho · 🔮 Tính mệnh. Chỉ tra cứu + Copy, không tự gửi tin.
- **Khác Pancake**: Zalo AI KHÔNG có service worker nên khối `ENV` của file gọi GAS TRỰC TIẾP bằng `fetch` (priceQa POST kèm token `ome_user_auth` → `ome_admin_auth` → không token; `tonKhoAsk&force=1`; `lookup`; `reminders`). `window.fetch` đã bị `zalo-content.js` vá nên file này tự được thêm `src=zalo`/`ek`. GAS URL đọc từ `storage.local.ome_gas_url`, CS từ `ome_current_cs`, SĐT khách đang mở từ ô `#zai-phone-input`.
- **Không sửa tay khối SHARED**: giao diện + chế độ nằm giữa `//<<< SHARED` … `//>>> SHARED`, chép NGUYÊN từ `extension-pancake/pancake-meo-ai.js`; `node tools/test-meo-sync.js` đỏ nếu 2 bản lệch. Công thức mệnh: `ai-menh-tinh.js` = bản sao `js/79-b-menh-tinh.js` (`tools/test-pk-menh-sync.js`).
- Test: `node tools/test-zalo-meo-ai.js` (jsdom), `node tools/test-meo-sync.js`. Không có 🧊 Khách cần chăm / 📊 Doanh số (Duyên chốt 12/12: không làm).
