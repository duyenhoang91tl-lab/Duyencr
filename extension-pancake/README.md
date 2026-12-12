# Duyên AI - Pancake

Extension riêng cho **Pancake (POS/Chat, pancake.vn / pages.fm)** và **Messenger (messenger.com)** —
tách ra từ extension gộp "Duyên AI" trước đây.

## Cài đặt (load unpacked)
1. Mở `chrome://extensions`
2. Bật "Developer mode" (góc trên phải)
3. Bấm "Load unpacked" → chọn thư mục `extension-pancake/`

## Cấu hình
Bấm icon extension → "Mở cài đặt chi tiết" → trang Options có:
- URL backend GAS (dùng chung với extension "Duyên AI - Zalo")
- Bật/tắt cho từng nền tảng (Pancake / Messenger)
- Selector CSS cho từng nền tảng (messageList, messageItem, replyBox, v.v.)

## Ghi chú kỹ thuật
- `pancake-background.js` là service worker, tự gọi thẳng GAS backend — cùng payload shape với `zalo-content.js`
  bên extension Zalo (action `ai`, `lookup`, `saveSingle`, `users`...), nhưng đây là 2 extension độc lập,
  không share code hay share `chrome.storage` với nhau.
- Cấu hình lưu ở `chrome.storage.sync`.

## Giao diện/chức năng đồng bộ với Zalo AI

Panel Pancake AI đi theo đúng bố cục và các tính năng của Zalo AI:
- Chọn CS đang dùng (sticky; ô chọn có **tìm kiếm** — bấm vào rồi gõ tên, không cần gõ dấu, ↑/↓ + Enter để chọn), quét SĐT, form sửa Tên/Trạng thái CS/Trạng thái Zalo/Trạng thái KH/Sinh nhật/Lịch hẹn/Ghi chú, đồng bộ về CareData
- Bộ chọn **giọng văn** (Thân thiện/Chuyên nghiệp/Ngắn gọn/Nhiệt tình) + ô **Ngữ cảnh** tự do + checkbox **Tra cứu sản phẩm** ngay trong panel (không cần vào Options)
- Nút **"💬 Tạo 3 câu mở đầu"** — soạn sẵn 3 hướng chủ động nhắn khách (hỏi thăm trải nghiệm / gợi ý sản phẩm liên quan / khơi gợi trò chuyện), y hệt nội dung 3 hướng bên Zalo AI
- Prompt AI được ghép thêm hồ sơ khách (tên, SĐT, số đơn đã mua, sản phẩm đã mua, tình trạng CS, ghi chú gần nhất) — cùng cấu trúc `buildCustLines()` bên Zalo AI, để 2 kênh tư vấn nhất quán

### 2 khác biệt cố ý (không port 1:1)

1. **Quét trạng thái kết bạn Zalo tự động** — tính năng này CHỈ có bên Zalo AI vì nó quét số điện thoại đang hiển thị trên chính giao diện Zalo Web để đoán trạng thái kết bạn. Pancake không chạy trên nền Zalo nên không có tín hiệu này — trạng thái Zalo bên Pancake AI vẫn luôn là **điền tay** qua dropdown (đúng như yêu cầu).
2. **Nút tự động Gửi** — bên Zalo AI, 3 câu mở đầu có nút "📤 Gởi Zalo" tự điền + bấm gửi luôn. Bên Pancake AI, nút tương ứng chỉ là **"📥 Chèn vào ô trả lời"** — CS vẫn phải tự kiểm tra và bấm Gửi. Lý do: Messenger/Pancake không có API gửi tin công khai ổn định, và để tránh gửi nhầm tin không qua kiểm duyệt của người — giữ đúng nguyên tắc an toàn đã áp dụng cho tính năng gửi ảnh sản phẩm.

Các tính năng khác của Zalo AI **chưa port** vì cần xác nhận thêm trước khi làm (tránh đoán sai kiến trúc rồi phải sửa lại): **Gửi hàng loạt** (broadcast — cần biết cách Pancake cho phép tự động mở từng hội thoại + gửi).

## Nick Zalo/kênh + Liên kết đoạn chat (đã thêm)

- **💬 Nick**: dropdown chọn nick Zalo/kênh CS đang dùng, dùng CHUNG 1 danh sách với Zalo AI (setting `nickZaloList` trên GAS — thêm nick mới ở bên nào cũng thấy ở bên kia). Lựa chọn hiện tại tự nhớ theo máy (sticky), và được ghi kèm vào cột `nickZalos` của khách mỗi khi Lưu — giữ lại lịch sử nick nào đã từng tiếp xúc khách này, giống hệt cách Zalo AI ghi nhận.
- **🔗 Liên kết đoạn chat**: sau khi tra cứu đúng khách (dù là tự nhận diện SĐT hay gõ tay), bấm nút này 1 lần để "học" — extension ghi nhớ hội thoại đang mở (theo URL trang) tương ứng với SĐT đó. Lần sau mở lại ĐÚNG hội thoại này, dù không tự đọc được SĐT/khung "Sản phẩm order" (VD khách đổi tên hiển thị), Pancake AI vẫn tự nhận ra đúng khách — nhờ vậy **ghi chú/trạng thái CS/lịch hẹn nhập trong Pancake luôn cập nhật đúng khách trên CRM**, không bị lạc mất vì lỗi nhận diện.
  - Lưu cục bộ trên máy (`chrome.storage.local`), không đồng bộ giữa các máy CS khác nhau — mỗi máy cần liên kết riêng 1 lần cho mỗi hội thoại.
  - Khoá nhận diện dùng đường dẫn URL của hội thoại (ổn định hơn dùng tên hiển thị như bên Zalo AI, vì URL thường không đổi ngay cả khi khách đổi tên/biệt danh).

## Tư vấn phong thủy Thu Hiền (chỉ hiện trên Messenger, không ảnh hưởng Pancake)

Vì trang Messenger "Thu Hiền phong thủy" dùng chung extension này nhưng là **business khác** với
sản phẩm sức khỏe bên Pancake, các mục dưới đây chỉ bật khi `PLATFORM === 'messenger'`, không đổi
gì hành vi/danh sách trạng thái bên Pancake:

- **Trạng thái CS** đổi sang danh sách riêng phong thủy (Chờ gọi tư vấn / Đã gọi - đang theo dõi /
  Hẹn gọi lại / Không nghe máy / Đã chốt / Từ chối / Đang khiếu nại / Tạm ngừng chăm sóc) thay vì
  danh sách sản phẩm sức khỏe.
- **"Tình trạng KH"** và **"Trạng thái Zalo"** giữ nguyên y hệt bên Pancake — CS tự điền tay theo
  đúng nhu cầu thực tế, không đổi nhãn/danh sách/khoá cho kênh Messenger.
- **Sinh nhật → Mệnh**: gõ ngày sinh, panel tự tính mệnh Ngũ hành nạp âm ngay bên cạnh (tra bảng
  cục bộ, không gọi AI). ⚠ Đây là bảng CS cung cấp, chỉ khớp năm 1954–2013 — nên nhờ người có
  chuyên môn phong thủy trong công ty kiểm tra/bổ sung trước khi dùng chính thức rộng rãi hơn.
- **📋 Mẫu có sẵn**: panel mới liệt kê 11 mẫu canned response (5 mẫu theo mệnh + 6 mẫu giá/chính
  sách, từ file mẫu Beeftext CS cung cấp) — bấm 1 mẫu để **chèn thẳng vào ô trả lời** (dùng lại hàm
  `insertReply` có sẵn, tự xử lý cả contenteditable của Messenger).
- Dữ liệu mệnh + mẫu canned response đọc từ 2 sheet mới `Menh`/`CannedResponses` (tự tạo trong file
  CRM dùng chung) qua action `getKnowledge` mới thêm ở `gas_v13.js` — cache 20 phút trên máy CS
  (`chrome.storage.local`), không gọi Sheet mỗi tin nhắn. CS sửa trực tiếp 2 sheet này trên Google
  Sheets (không cần sửa code) để cập nhật mẫu/mệnh mới nhất.

## Nhập giá theo nghìn (k) trong "🧾 Đơn hàng đang tính"

Tính năng giỏ hàng tạm (`#pk-cart-section`, dùng chung cho mọi nền tảng) đã có sẵn tính tổng
Số lượng × Đơn giá + giảm giá/freeship + nút Sao chép đơn hàng — không cần làm lại. Chỉ thêm 1
checkbox nhỏ **"Nhập giá theo nghìn (k)"** ở đầu khung giỏ hàng: khi bật, ô Đơn giá của từng dòng
hiển thị/nhận số theo đơn vị nghìn (gõ `2800` = 2.800.000đ) thay vì phải gõ đủ số 0 — dữ liệu lưu
trong storage và mọi phép tính (tổng, giảm giá, đơn hàng sao chép) vẫn luôn ở đơn vị đồng đầy đủ
như cũ, chỉ đổi cách hiển thị/nhập tại ô đó. Mặc định tắt, không ảnh hưởng cách dùng hiện tại.

## Chất liệu / Màu sắc / Size trong giỏ hàng

Mỗi dòng sản phẩm trong "🧾 Đơn hàng đang tính" giờ có thêm 3 ô nhỏ **Chất liệu / Màu sắc / Size**
(áp dụng cho cả dòng thêm thủ công lẫn dòng thêm từ tra bảng giá). Khi bấm "+ Thêm" từ kết quả tra
bảng giá, hệ thống tự dò cột `Chất liệu` / `Màu`/`Màu sắc` / `Size`/`Kiểu` trong DANH_MUC (nếu có)
để điền sẵn — không có cột nào khớp thì để trống, Sale tự gõ. Khi bấm "📋 Sao chép đơn hàng", 3 chi
tiết này được ghép vào ngay sau tên sản phẩm, ví dụ: `Vòng tay ngọc bích (Ngọc bích, Xanh, 8li) x2
— 2.800.000đ`.

## File bảng giá (PRICE_SS_ID)

Đã cập nhật `gas_v13.js` trỏ sang file bảng giá mới:
https://docs.google.com/spreadsheets/d/1I4wr226_QUJuCZSKASsxXxOjloCW9UtpYz87TSy-Ldk — vẫn giữ đúng
tên sheet `DANH_MUC` như cũ nên không cần đổi gì khác trong code; đơn vị giá trong file này là
NGHÌN VNĐ, hợp với toggle "Nhập giá theo nghìn (k)" ở mục trên.

## Tự sửa tên sản phẩm dính "từ cấm" khi Sao chép đơn hàng

Khi bấm "📋 Sao chép đơn hàng", tên sản phẩm được tự động rà theo danh sách **"Lưu ý từ cấm"** (đọc
trực tiếp từ file Report Sale: https://docs.google.com/spreadsheets/d/1qyyG2Pj8QOVNTb4B9JX8VQsrjFlZX-WhpovX1qDkvzM,
tab "Lưu ý từ cấm") — có từ cấm thì tự sửa/rút gọn, ví dụ `túi tiền` → `túi`, `Lộc phúc tình` →
`lpt`. Team sửa/thêm dòng trực tiếp trên tab đó là tự động áp dụng, không cần sửa code (đọc live
mỗi 20 phút, cache y hệt cơ chế mệnh/canned response ở trên).

**Lưu ý vận hành:**
- Chỉ áp dụng cho **tên sản phẩm** khi copy đơn — không sửa Chất liệu/Màu sắc/Size, và không sửa gì
  trong lúc Sale đang gõ (chỉ sửa ở bản Sao chép cuối cùng), để Sale vẫn thấy đúng tên gốc khi nhập.
- 2 trường hợp `túi tiền`/`Lộc phúc tình` dùng đúng cách viết bạn yêu cầu (`túi`/`lpt`), ưu tiên hơn
  cột "Cách viết lại" trong sheet cho 2 dòng đó (vì nội dung ở đó thực chất là ghi chú hướng dẫn cho
  Sale, không phải tên rút gọn).
- File Report Sale khác với file CRM (CareData) — nếu tài khoản chạy GAS (Apps Script) chưa được
  **chia sẻ quyền xem** file Report Sale, hệ thống tự dùng danh sách mặc định (chép lại đúng nội
  dung tab tại thời điểm 09/2026) để tính năng không bị gián đoạn. Nếu thấy tên sản phẩm không được
  sửa dù có từ cấm, kiểm tra lại quyền chia sẻ file Report Sale cho tài khoản deploy GAS.

## 📊 Doanh số & hoa hồng của tôi
Menu "— Chọn mục —" → **📊 Doanh số & hoa hồng của tôi**: CS xem tổng đơn, doanh thu, tỷ lệ chốt, hoa hồng (đơn ≥15tr / <15tr / kênh có % riêng), tổng hoa hồng và chương trình thưởng của **CS đang chọn** ở đầu panel. Bộ lọc nhanh như CRM (Hôm nay … Năm trước + Tuỳ chỉnh). Số liệu do GAS action `csStats` tính (xem README gốc, mục 5–6); extension chỉ gọi qua message `GET_CS_STATS` ở `pancake-background.js`.

## Khối "Người lên đơn & sale bán" (2026.10.7.1)
Khi tra SĐT, thẻ khách hiện thêm khối 👥: **Người lên đơn** (cột B "Người tạo" của DT TỔNG → `orders[].creator`), **Sale tham gia bán** (cột "Sale bán" của DT TỔNG → `orders[].cs`, và cột "Thẻ" của "dữ liệu đơn" → `lookup.don[].sales`), kèm 5 đơn gần nhất. Cần GAS ≥ `v13.15-order-people` (kiểm tra `action=count`); GAS cũ thì khối này tự ẩn. Sửa thêm: `parseDateSafe` hiểu ngày `dd/MM/yyyy` (trước đây `Date.parse` đọc nhầm thành tháng/ngày nên đơn "gần nhất" có thể sai). Zalo AI chưa hiện khối này.

## 🤖 Hỏi AI về giá (tab 💰 Tra cứu bảng giá → "🔎 Gõ tìm")
Nhân viên gõ câu hỏi (vd: `giá nhẫn bạc trơn size 12`) rồi bấm **🤖 Hỏi AI** → nhận câu trả lời VĂN NGẮN (tối đa ~3 câu; nhiều lựa chọn chất liệu/size thì mỗi lựa chọn 1 dòng). Có nút 📋 Copy.
- Giá luôn lấy từ bảng giá DANH_MUC ở backend (GAS action `priceQa`, POST) — AI chỉ diễn đạt lại ngắn gọn, KHÔNG tự nghĩ giá; đơn vị trong bảng là nghìn đồng, AI quy ra đồng.
- Không tìm thấy sản phẩm khớp → KHÔNG gọi AI, chỉ gợi ý tên sản phẩm gần đúng (bấm để hỏi lại). AI lỗi (hết quota/429…) → hiện danh sách giá chính xác thay vì báo lỗi.
- Luôn đi qua GAS (cần đọc Sheet giá), kể cả khi CS cấu hình "AI cá nhân" trong Options.
- Sau khi cập nhật: reload extension ở `chrome://extensions`; GAS tự deploy qua GitHub Actions. Test: `node tools/test-pancake-price-ai.js`, `node tools/test-price-ask.js`.

## 🐱 Mèo AI — khung "Trợ lý AI" (2026-12-11, `pancake-meo-ai.js`)
Bản Pancake của dock Trợ lý AI trên CRM (`js/38-pro-dock.js`). Nút mèo Samoyed nổi ở góc trái dưới (**kéo đi chỗ khác được**, nhớ vị trí trong `storage.local.pkMeoPos`) → khung có thanh chế độ, nhật ký, gợi ý, ô nhập (Enter gửi, Esc đóng). Chỉ TRA CỨU + nút Copy, không tự gửi tin cho khách, không ghi gì lên server.

| Chế độ | Làm gì | Nguồn |
|---|---|---|
| 👤 Khách đang mở | Hồ sơ khách (trạng thái, CS, lịch hẹn, ghi chú, mệnh nếu có ngày sinh, đơn gần đây). SĐT: gõ thẳng trong khung → hoặc ô SĐT của panel | `LOOKUP_CUSTOMER` |
| ⏰ Nhắc hẹn hôm nay | Danh sách khách hẹn hôm nay của CS đang chọn; bấm SĐT mở hồ sơ | `GET_REMINDERS` |
| 💰 Giá sản phẩm | Hỏi giá theo bảng giá DANH_MUC | `ASK_PRICE` |
| 📦 Tồn kho | Còn hàng / số lượng | `ASK_STOCK` → GAS `tonKhoAsk&force=1` |
| 🔮 Tính mệnh | Gõ NĂM SINH hoặc NGÀY SINH → "Mệnh Thổ – Lộ Bàng Thổ" + màu tương sinh / tương hợp / tương khắc (nên tránh) + nút "Copy câu gửi khách" | tại chỗ, `window.PkMenh` |

- **Tính mệnh**: công thức (âm lịch + nạp âm) chỉ nằm ở `js/79-b-menh-tinh.js`; `ai-menh-tinh.js` là BẢN SAO NGUYÊN VĂN (test `tools/test-pk-menh-sync.js` đỏ nếu lệch). Bảng màu theo team: `js/04 menhMau_` = `MAU` trong `pancake-meo-ai.js` (test ép khớp). Ở chế độ khác, câu chỉ gồm năm/ngày sinh + từ khoá mệnh tự tra mệnh ("giá nhẫn bạc 2020" vẫn hỏi giá; 📦 và 👤 có cờ `noMenh`).
- **Thêm chế độ**: thêm 1 mục vào mảng `MODES` ({id,label,ph,hint,sug,run(q)→{text|html,copy,chips,provider,note}}; chip có thể mang `mode` để chạy ở chế độ khác). Cần gọi GAS → thêm message ở `pancake-background.js` (mẫu `handleAskStock`).
- **Không có so với CRM (Duyên chốt 12/12: không làm)**: 🧊 Khách cần chăm (điểm khách trên toàn bộ danh sách, cần dữ liệu CRM đầy đủ), 📊 Doanh số. Zalo AI đã có bản song song (`extension-zalo/zalo-meo-ai.js`, khối SHARED giống hệt — `tools/test-meo-sync.js`). Ô "Hỏi AI" trong panel đã dùng chung `PkMenh` + tra tồn kho.
- Khối `ENV` (gọi dữ liệu, SĐT, CS) là phần riêng; khối `SHARED` KHÔNG sửa tay ở bản Zalo, chép nguyên từ file này.
- Test: `node tools/test-pk-meo-ai.js` (cần `npm i --no-save jsdom`), `node tools/test-pk-menh-sync.js`, `node tools/test-meo-sync.js`.
