# Duyên AI - Zalo

Extension riêng cho **chat.zalo.me** — tách ra từ extension gộp "Duyên AI" trước đây.

## Cài đặt (load unpacked)
1. Mở `chrome://extensions`
2. Bật "Developer mode" (góc trên phải)
3. Bấm "Load unpacked" → chọn thư mục `extension-zalo/`

## Cấu hình
- **URL backend GAS**: bấm icon extension → "Mở cài đặt" → dán URL Web App GAS (dùng chung với extension "Duyên AI - Pancake").
- **API key (Groq/Cerebras/Gemini), tên CS, tự động trả lời theo khách**: mở trực tiếp trên `chat.zalo.me`, bấm nút ⚙ trong bảng nổi của extension (panel này tự chèn vào trang, không nằm ở trang Options của Chrome) — các key này lưu chung trên backend GAS cho cả team.

## Ghi chú kỹ thuật
- `zalo-content.js` hoàn toàn tự chủ: không có `background.js`, tự gọi thẳng GAS backend.
- Cấu hình lưu ở `chrome.storage.local` với các key `ome_gas_url`, `ome_current_cs`, `ome_current_nz`, `ome_auto_ai_reply`, `ome_auto_ai_per_phone`, `ome_chat_name_map`, `ome_bc_*`.

## 🐱 Mèo AI — khung "Trợ lý AI" (2026-12-12, `zalo-meo-ai.js`)
Giống hệt Mèo AI của Pancake AI (xem `extension-pancake/README.md`, mục 🐱): nút mèo nổi (kéo được, nhớ vị trí ở `storage.local.zaiMeoPos`) → 5 chế độ 👤 Khách đang mở · ⏰ Nhắc hẹn hôm nay · 💰 Giá · 📦 Tồn kho · 🔮 Tính mệnh. Chỉ tra cứu + Copy, không tự gửi tin.
- **Khác Pancake**: Zalo AI KHÔNG có service worker nên khối `ENV` của file gọi GAS TRỰC TIẾP bằng `fetch` (priceQa POST kèm token `ome_user_auth` → `ome_admin_auth` → không token; `tonKhoAsk&force=1`; `lookup`; `reminders`). `window.fetch` đã bị `zalo-content.js` vá nên file này tự được thêm `src=zalo`/`ek`. GAS URL đọc từ `storage.local.ome_gas_url`, CS từ `ome_current_cs`, SĐT khách đang mở từ ô `#zai-phone-input`.
- **Không sửa tay khối SHARED**: giao diện + chế độ nằm giữa `//<<< SHARED` … `//>>> SHARED`, chép NGUYÊN từ `extension-pancake/pancake-meo-ai.js`; `node tools/test-meo-sync.js` đỏ nếu 2 bản lệch. Công thức mệnh: `ai-menh-tinh.js` = bản sao `js/79-b-menh-tinh.js` (`tools/test-pk-menh-sync.js`).
- Test: `node tools/test-zalo-meo-ai.js` (jsdom), `node tools/test-meo-sync.js`. Không có 🧊 Khách cần chăm / 📊 Doanh số (Duyên chốt 12/12: không làm).
