# 19 — AI: key chung của team, key riêng từng người, thứ tự nhà & model

Duyên 2026-12-09/10: "cài API của bên bất kỳ vào mã chung của team HOẶC từng bạn tự cài; chỉ dùng key FREE". Đọc file này trước khi sửa `callAI_`, `_aiProviders_`, `aiKey*`, hoặc khối 🔑 trong Trợ lý AI / Options extension.

## Cách AI chọn key (backend, `gas_v13.js`)
1. `_aiProviderCatalog_()` = danh mục cố định (id → `setting` chứa key chung, model mặc định, `free`, `keyUrl`): groq, cerebras, gemini, openrouter, mistral, nvidia, sambanova (FREE) · openai, grok, anthropic, deepseek (TRẢ PHÍ). Thêm nhà mới = thêm 1 dòng ở đây (UI tự hiện).
2. `_aiProviders_(opts)`: thứ tự thử = Settings `aiProviderOrder` (chuỗi id cách nhau dấu phẩy). **RỖNG = mọi nhà trong danh mục (kể cả trả phí) theo thứ tự danh mục; CÓ GIÁ TRỊ = CHỈ các nhà trong danh sách, đúng thứ tự.** Model: Settings `aiModel_<id>`, trống = model mặc định của danh mục.
3. Key của từng nhà: key CÁ NHÂN của người đang gọi (nếu có) → không có thì key chung `apiGroq`/`apiGemini`/… Nhà không có key nào thì bị bỏ qua. `callAI_` thử lần lượt tới khi 1 nhà trả lời; lỗi ghi rõ "Groq (key ca nhan) 401".
4. Người gọi được nhận ra bằng `token` đăng nhập CRM trong request (`_aiKeyUser_` → `_sessUser_`). Không token / token hết hạn → chỉ dùng key chung, không báo lỗi.
5. Sau khi có câu trả lời gửi khách (không phải crmAsk/priceQa): `_aiGuardBanned_` quét từ cấm → viết lại 1 lần → thay từ → còn sót trả `bannedHits` (xem `02-backend-gas.md`).

## Lưu key cá nhân ở đâu — vì sao KHÔNG qua setSetting chung
- Settings khoá `apiUser_<username>_<idNhà>` (username chuẩn hoá chữ thường, bỏ ký tự lạ). Bắt đầu bằng "api" nên tự bị ẩn khỏi `getSetting`/`getSettings`/audit; `_isSensitiveWriteKey_` chặn ghi qua `setSetting` thường.
- NGUYÊN NHÂN GỐC thiết kế này: `setSetting`/`getSetting` ai cũng gọi được → nếu key cá nhân đi qua đó thì đọc/ghi đè được key người khác. Nên chỉ 4 action POST **cần token**, tên khoá lấy từ phiên đăng nhập (không từ client): `aiKeyList` (chỉ trả đã che + cờ có/không, kèm `free`, `keyUrl`, `model`, `defaultModel`) · `aiKeySave` (10–400 ký tự, không khoảng trắng) · `aiKeyDelete` · `aiKeyTest` (thử key đã lưu, hoặc key vừa gõ mà KHÔNG lưu; chỉ trả OK/mã HTTP). Key không bao giờ trả nguyên về client.

## Nơi người dùng thao tác
| Nơi | Việc | File |
|---|---|---|
| CRM web → Trợ lý AI → 🔑 | mỗi người dán/thử/xoá key; **Admin** thấy thêm khung "⚙ Cài đặt AI cho cả team" (tích nhà, ▲▼ thứ tự, model, nút "Chỉ dùng nhà FREE", Lưu → `aiProviderOrder` + `aiModel_<id>`; bắt buộc ≥1 nhà vì rỗng = bật cả nhà trả phí) | `js/38-pro-dock.js` (`proKeysOpen_`, `proAdm*_`) |
| Pancake AI → Cài đặt → 🔑 Key AI của tôi | đăng nhập CRM (mọi vai trò) → cùng danh sách; token `pkUser` chỉ ở background (`AIUSER_*`, `AIKEY_*`) | `extension-pancake/pancake-background.js`, `pancake-options.*` |
| Zalo AI → Cài đặt → 🔑 Key AI của tôi | cùng khối; không có background nên gọi thẳng GAS, token `ome_user_auth` | `extension-zalo/zalo-options.*`, `zalo-content.js` (`_zaiAiTokenField_`) |
Token đi kèm action `ai` và `priceQa` (Pancake: `_aiTokenField_`; Zalo: `_zaiAiTokenField_`; web: `proAskRequest_`). Không có token admin/CS nào thì dùng key chung như cũ.

## Bẫy
- Extension có thể có "AI riêng" (`aiProvider`/`aiApiKey` trong Options Pancake) gọi THẲNG nhà cung cấp, không qua GAS → đi đường đó thì không dùng key team/cá nhân.
- Muốn đổi model/thứ tự mà không thấy tác dụng: kiểm `aiProviderOrder` có giá trị (chỉ nhà trong danh sách mới chạy) và nhà đó đã có key (cá nhân hoặc chung).
- Giới hạn gói FREE của từng nhà đổi thường xuyên — xem trang nhà cung cấp, đừng hardcode số.
- Ghi `aiProviderOrder` / `aiModel_*` qua `setSetting` CHỈ admin đã đăng nhập (`_isAiAdminWriteKey_` + `_aiAdminWriteDenied_` ở `doPost`; request phải kèm `token`, không token/không phải admin → `FORBIDDEN`). Client nào mới ghi 2 khoá này nhớ gửi `token`.

## Test (`tools/`)
`test-ai-user-keys.js` (backend key riêng + chặn ghi cài đặt team qua doPost, 38 ca) · `test-ai-providers.js` (catalog/thứ tự/lỗi) · `test-ai-key-ui.js` (cửa sổ 🔑 web) · `test-ai-admin-settings.js` (khung admin, cần jsdom) · `test-ai-key-options.js` (Options extension) · `test-pancake-ai-token.js` · `test-ai-style-guard.js` (khối giọng văn + từ cấm đầu ra).
