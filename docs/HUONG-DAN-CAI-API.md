# Hướng dẫn cài API cho CRM (viết 2026-12-14, theo code hiện tại)

CRM dùng **3 loại API**. Loại 1 là loại hay cần nhất (AI trả lời khách, mèo AI, hỏi giá).

> Quy tắc sắt: **KHÔNG dán key vào chat, file code, GitHub, ảnh chụp màn hình.** Repo là public — key lộ là mất. Key chỉ dán vào đúng ô trong CRM / extension / Script Properties như dưới đây. Lộ key → vào trang nhà cung cấp xoá key đó, tạo key mới.

## 1. API AI (Groq, Gemini, Cerebras, … ) — để AI trả lời khách, gợi ý, mèo AI

Danh sách nhà hỗ trợ (1 danh mục duy nhất `_aiProviderCatalog_()` trong `gas_v13.js`):

| Nhà | Gói | Lấy key ở |
|---|---|---|
| Groq | FREE | https://console.groq.com/keys |
| Gemini (Google) | FREE | https://aistudio.google.com/apikey |
| Cerebras | FREE | https://cloud.cerebras.ai |
| Mistral | FREE | https://console.mistral.ai |
| NVIDIA NIM | FREE | https://build.nvidia.com |
| SambaNova | FREE | https://cloud.sambanova.ai |
| OpenRouter | FREE (model `:free`) | https://openrouter.ai/keys |
| OpenAI / Grok (xAI) / Claude (Anthropic) / DeepSeek | TRẢ PHÍ | trang console của hãng |

**Khuyên dùng để bắt đầu:** Groq + Gemini (miễn phí, không cần thẻ). Nhà đầu lỗi thì hệ thống tự chuyển sang nhà kế.

### 1a. Mỗi người tự cài key của mình (ai cũng làm được) — cách dễ nhất
1. Lấy key ở trang nhà cung cấp (bảng trên): đăng nhập → *Create API key* → copy.
2. Mở **CRM** (web) → bấm biểu tượng **Trợ lý AI** (con mèo) → bấm nút **🔑 "Key AI của tôi (miễn phí)"** ở thanh tiêu đề khung.
3. Tìm đúng nhà (vd Groq) → dán key vào ô → bấm **Lưu** → bấm **Thử** (phải báo OK). Hết hạn đăng nhập thì đăng nhập lại.
4. Dùng extension: vào **Tùy chọn extension Zalo AI / Pancake AI** (chuột phải biểu tượng extension → Options) → mục **🔑 Key AI của tôi** → *Đăng nhập để cài key AI* bằng tài khoản CRM → dán key → Lưu → Thử.
- Key riêng được **ưu tiên** hơn key chung của team; chưa có key riêng thì dùng key chung.

### 1b. Key chung cho cả team (Admin)
- Ghi vào sheet **Settings** (cột key/value) các khóa: `apiGroq`, `apiGemini`, `apiCerebras`, `apiMistral`, `apiNvidia`, `apiSambaNova`, `apiOpenRouter`, `apiOpenAI`, `apiGrok`, `apiAnthropic`, `apiDeepSeek`. Các khóa bắt đầu bằng `api` **tự bị ẩn** khỏi mọi chỗ hiển thị.
- Chọn nhà nào được dùng và thứ tự thử: CRM → **Trợ lý AI → 🔑 → khối "⚙ Cài đặt AI cho cả team (Admin)"** (bật/tắt từng nhà, kéo thứ tự, đổi model). Lưu vào Settings `aiProviderOrder`, `aiModel_<nhà>`. Để trống = dùng mọi nhà có key. **Muốn chỉ dùng key FREE thì chỉ bật nhà FREE** (nhà trả phí bị bật cùng lúc sẽ tính tiền).
- Đổi model riêng: Settings `aiModel_groq` = tên model của hãng (khi hãng khai tử model cũ thì AI báo lỗi hàng loạt → đổi tên model ở đây, không cần sửa code).

### Lỗi thường gặp
- "Invalid API Key": dán thừa dấu cách/xuống dòng, hoặc key đã bị xoá. Dán lại cho sạch.
- "Chưa cấu hình key AI": chưa nhà nào có key → làm 1a hoặc 1b.
- "unknown action … Key AI cá nhân": backend GAS chưa deploy bản mới → xem tab **Actions** trên GitHub (deploy-gas phải xanh).
- Tất cả nhà cùng lỗi mà key đúng: hãng khai tử model → đổi `aiModel_<nhà>`.

## 2. API Pancake POS (danh mục sản phẩm thật cho "Tạo đơn")
1. Pancake POS → **Cấu hình → Nâng cao → Kết nối bên thứ 3 → Webhook/API → API KEY** → copy.
2. Google Apps Script Editor của CRM → **Project Settings (⚙) → Script properties → Add** → tên `POS_API_KEY`, giá trị = key. (Chỉ cần thêm `POS_SHOP_ID` nếu key thấy nhiều shop.)
3. Chạy tay hàm thử trong Editor (hàm đọc lại danh mục POS) → log phải ghi "OK: N biến thể".
- Chưa đặt key → web tự dùng dữ liệu cũ, không hỏng.

## 3. Link GAS (Web App URL) cho extension
- Extension Zalo AI / Pancake AI cần **URL Web App** của Google Apps Script: Apps Script → **Deploy → Manage deployments → Web app → copy URL** → dán vào Options của extension (ô "GAS URL") → Lưu. Cập nhật code backend thì dùng *New version* trên đúng deployment đó để URL không đổi (hoặc để workflow deploy-gas tự làm, xem `docs/GAS-AUTO-DEPLOY.md`).

## Việc KHÔNG cần làm
- Không cần sửa code, không dán key vào `gas_v13.js`. Nhà mới (API tương thích OpenAI) = thêm 1 dòng vào `_aiProviderCatalog_()` (việc của dev).
