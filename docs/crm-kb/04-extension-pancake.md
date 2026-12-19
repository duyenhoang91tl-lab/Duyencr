# 04 — Extension Pancake AI (`extension-pancake/`)

Chạy trên pancake.vn, pages.fm, messenger.com. File: `pancake-content.js` (~2400 dòng), `pancake-background.js` (service worker MV3 + `DEFAULT_SETTINGS`), `pancake-content.css`, `pancake-options.html/js`, `pancake-popup.html/js`, `manifest.json`, `icons/`. Sửa xong → reload extension trong `chrome://extensions`.

## Background (`pancake-background.js`)
Giữ `DEFAULT_SETTINGS` (URL GAS + selector DOM theo nền tảng); chuyển tiếp message `GET_SETTINGS`/`RESET_TO_DEFAULT`/`FETCH_SUGGESTION`/`LOOKUP_CUSTOMER`/`GET_PRICE`/lưu-care từ content script sang fetch GAS thật (giữ URL GAS/bí mật tách khỏi ngữ cảnh JS của trang).

## Selector `DEFAULT_SETTINGS.selectors.pancake` (xác minh DevTools + người dùng xác nhận, 9/2026)
- `messageList: "#message-col-list"` — cột tin nhắn của hội thoại đang mở (cố tình thu hẹp; `.mdl-js` đoán trước đây thực ra trúng `<html>` khiến dò SĐT quét nhầm cả trang).
- `messageItem: ".body-conver-item"` — 1 dòng tin nhắn hoàn chỉnh; chính phần tử này mang class `client-message`/`page-message` (KHÔNG phải con) nên `el.matches(customerMsgSelector)` khớp ngay trên item.
- `replyBox: "#replyBoxComposer"`, `customerMsgSelector: ".body-conver-item.client-message"`, `agentMsgSelector: ".body-conver-item.page-message"`.
- `phoneSelector` và `orderPanelSelector` còn TRỐNG → SĐT/tên khách đoán bằng quét chữ trong vùng tin nhắn (điểm mong manh nhất còn lại). Đã ngỏ ý nhờ người dùng lấy 2 selector này qua DevTools nhưng chưa gửi.

## Panel (tiền tố `pk-`, builder `pkb-`, z-index 2147483647)
Header (tiêu đề + thu gọn) → dòng tra cứu SĐT → thẻ thông tin khách → form cập nhật trạng thái/ghi chú CS (`#pk-name-input` bắt buộc cho khách mới, cùng quy ước Zalo AI) → dropdown gộp `#pk-menu-sel` (⏰ Nhắc hẹn hôm nay / 💰 Tra cứu bảng giá) → `#pk-cart-section` (giỏ hàng/soạn đơn nhiều dòng; cố tình KHÔNG gộp vào dropdown vì là tính năng thao tác trực tiếp).

## Giỏ hàng
- Lưu theo từng SĐT trong `chrome.storage.local`, key từ `_cartKey_(phone)`. Mỗi dòng: id, name, note, qty, price, chatLieu, chatLieuOptions (có thể null), mauSac, size, promoType (none/amount/percent/gift), promoValue, checked.
- 2 đường thêm dòng: (1) nút "+ Thêm" nhanh dưới kết quả 💰 tra giá — tự điền Chất liệu/Màu/Size bằng dò tên cột gần đúng trong dòng DANH_MUC (`chatLieuKey`/`mauKey`/`sizeKey`, khớp lỏng theo header, VD chứa "chat lieu"); (2) "Soạn đơn" từng bước (state `_bld`, id `pkb-`): Tên → Nhóm SP/Kiểu-Size/Chất liệu → Màu/ghi chú → số lượng/giá/CTKM; dropdown lấy option từ TẬP GIÁ TRỊ THẬT khác nhau trong các dòng DANH_MUC khớp (không lấy nguyên text 1 dòng).
- `_parseNumberedList_(str)`: nhận 1 ô DANH_MUC nhét nhiều lựa chọn thành chuỗi đánh số tăng dần liên tục ("1. Aqua xanh biển 2. Citrin: vàng mỡ gà 3. Thạch anh...") → mảng sạch; trả null mọi trường hợp khác (kể cả chuỗi có số nhưng không phải thứ tự, VD "BẠC 925 CÓ XỈ TRẮNG"). `addToCart_` gọi hàm này với chatLieu đường (1); nếu ra mảng → dòng giỏ có `chatLieuOptions` và `chatLieu` rỗng ban đầu; `renderCart_` đổi ô chữ thành nhóm checkbox tick-nhiều CHỈ cho dòng đó; lựa chọn nối lại thành chuỗi `chatLieu` phân cách phẩy nên chỗ khác (sinh nội dung sao chép đơn…) không cần sửa.

## Storage & quyền
Xem `07-reference-tables.md` (storage.sync cho DEFAULT_SETTINGS; giỏ hàng ở storage.local; host_permissions).

## Form chăm sóc ↔ CRM (2026-10-10) — Pancake phải khớp form CRM (README #9)
- Dữ liệu "mềm" nằm trong cột `custom` (JSON), KHÔNG có cột riêng: `custom.zaloReply` (ô 💬 Phản hồi Zalo, tick=true / bỏ tick=xoá khoá) và `custom.tag` (🏷 Nhãn phân loại; client gửi field `tag`, GAS `careRow_` ghi vào `custom.tag`, `careObjFromRow_` lộ ra `tag`; `tag` undefined = không đổi, chuỗi rỗng = xoá nhãn).
- 📅 Lịch nhắc hẹn nhanh: `addQuickRemind_` đọc lại bản mới nhất từ server rồi NỐI object `{id,phone,type,customLabel,date,note,done,owner,ownerUser}` vào mảng JSON cột `schedules` (cùng cấu trúc `addCustomRemind` của CRM). GAS `_remindersFromRows_` đọc cả `schedules` (hôm nay, chưa xong, không phải birthday) vào "Nhắc hẹn hôm nay"; đường Supabase `sbReadRemindersRows_` (SB_MODE=read) cũng kèm `schedules` bằng query thứ 2 `schedules=ilike.*YYYY-MM-DD*` rồi gộp theo SĐT (gas v13.30).
- 📋 Data được chia: mỗi dòng tra lười `LOOKUP_CUSTOMER` (tối đa 40 SĐT, 3 luồng) để hiện tên/trạng thái/ngày hẹn/nhãn; khách hẹn hôm nay/quá hạn xếp đầu tab "Chưa gọi"; Lưu khách thuộc đợt chia → tự `TOGGLE_ASSIGN_DONE`.
- 💡 Gợi ý tiếp theo (Pancake AI, 2026-10): `_pkComputeNba_` + bảng `_NBA_RULES_` (đầu khối "GỢI Ý HÀNH ĐỘNG TIẾP THEO") quyết định hành động + số ngày hẹn theo TRẠNG THÁI CS (khớp chữ không dấu, nên cũng chạy với trạng thái phong thủy/cây động; trạng thái lạ → mặc định "Gọi và cập nhật trạng thái", +1 ngày). Muốn đổi nhịp chăm sóc chỉ sửa `days`/`PK_NBA_REBUY_DAYS` (30 ngày). Chỉ ĐỀ XUẤT: chip "📅 Đặt hẹn" chỉ điền ô Ngày hẹn, sale tự bấm Lưu. "✍️ Soạn tin gợi ý" dùng lại `FETCH_OPENER` với `angleInstr` riêng từng luật (không đổi GAS). Cập nhật trực tiếp khi đổi trạng thái/ngày hẹn/Zalo trên form.

## 💰 Tra cứu giá (như cũ) + 📚 Mẫu tin nhắn tư vấn (ô riêng, có lọc nhóm SP) — 2026-10-24 (thay mục 2026-10-13)
Menu "💰 Tra cứu bảng giá" (`#pk-price-body`, `#pk-price-q`, nút **Tìm**): `doPriceSearch_` CHỈ gọi `GET_PRICE`, `renderPriceRows_` chỉ hiện sản phẩm + giá + "+ Thêm" — KHÔNG trộn tin nhắn mẫu (bản 2026-10-13 ghép mẫu vào kết quả giá đã gỡ theo yêu cầu Duyên 24/10: `_ensureTplsForSearch_`, `_tplsForRow_`, `_priceTplCardHtml_` xoá). Lỗi tra giá hiện đúng thông báo API, KHÔNG thêm tiền tố "Lỗi:" (`test-pancake-apierr`).
Tin nhắn gợi ý nằm ở mục RIÊNG "📚 Mẫu tin nhắn tư vấn" (`#pk-tpl-body`): chỉ DANH SÁCH mẫu (tìm kiếm `rankMsgTemplates_` + ô lọc **🗂 nhóm sản phẩm** `#pk-tpl-group`: Tất cả / từng nhóm DANH_MUC / "Chung" = mẫu chưa thuộc nhóm nào). Nhóm = cột `nhom` của MessageTemplates: người soạn CHỌN (CRM hoặc form "Tạo mẫu lưu sẵn") hoặc để trống → server TỰ PHÂN LOẠI khi đọc (`_tplClassify_`, trả `nhomAuto=true`; chip ghi "· tự phân loại"). Sửa mẫu chỉ-được-tự-phân-loại thì ô nhóm để trống (không ghim nhầm). Khi AI lỗi, `showAiFallbackHint_` có nút "📚 Mở mẫu tin nhắn" nhảy sang mục này (điền sẵn từ khoá từ ô ngữ cảnh). Test: `tools/test-pancake-price-tpl-split.js`. Zalo AI vẫn còn bản gộp cũ (`doPriceSearchZai_`) — chưa gỡ, chờ Duyên.

## Giám sát chat — từ cấm (2026-10-17)
Quét tin nhân viên gửi trong `pk_messages` theo sheet "Lưu ý từ cấm", cảnh báo admin `duyenht` (chuông + sheet `ChatViolations`). Giai đoạn 1 (server) xong; giai đoạn 2 (cảnh báo ngay trên extension Pancake AI) chưa làm. Xem docs/GIAM-SAT-CHAT.md.

### 🚫 Nút "Quét từ cấm" trong panel Pancake AI (2026-10-21, Duyên yêu cầu)
Sale gõ tin trong ô trả lời → bấm **🚫 Quét từ cấm** (`#pk-ban-btn`, ngay trên dòng trạng thái `#pk-ai-status`) → nếu có từ cấm hiện khung đỏ `Từ cấm “X” không được phép sử dụng nhé!` (nhiều từ: “A”, “B”; kèm gợi ý thay nếu sheet có cột thay thế); sạch → khung xanh; ô trống/không thấy ô soạn/lỗi mạng → khung xám (KHÔNG bao giờ báo "sạch" khi quét lỗi). Chỉ báo, không sửa/không gửi tin.
- **Luồng:** `scanBannedDraft_` (pancake-content.js) → `SCAN_BANNED` (pancake-background.js, `_postGas_`) → GAS `scanBanned` (doPost) → `scanBannedText_` = `cvDetect_(text, _cvBannedCompiled_())` — CÙNG danh sách ("Lưu ý từ cấm") + danh sách bỏ qua (`chatAuditIgnore`) + cách khớp không phân biệt hoa/thường/dấu với giám sát chat → nút báo sạch thì giám sát chat cũng không bắt.
- **Nguyên nhân chọn quét ở server:** `_bannedWords` phía extension chỉ nạp cho Messenger (`IS_PHONGTHUY`) và `handleGetKnowledge` (background) không trả `bannedWords` nên danh sách đó thực tế luôn rỗng — không dùng được.
- Ô đọc tin: `_slashGetChatBox_()` (selector `replyBox`) → dự phòng ô soạn tin focus gần nhất (`_lastEditableEl_`), vì bấm nút trong panel làm ô chat mất focus.
- **Zalo AI chưa có** (ghi `gap` trong `tools/ext-parity-allow.json`; chờ Duyên chốt). Test: `node tools/test-pancake-banned-scan.js` (phần giao diện cần jsdom).
- **Việc cần làm tiếp:** Duyên kiểm tra sheet "Lưu ý từ cấm" đã có từ "Thỉnh" chưa (nút chỉ bắt từ có trong sheet); nếu sale gõ không dấu thì "thinh" cũng bị bắt (theo quy tắc chung của giám sát chat).


## ⌨️ Viết tắt — gõ tắt trong ô chat (2026-10-25, Duyên yêu cầu tích hợp app "Viết Tắt" Chrome/Android vào Pancake AI + CRM)
- **Cách dùng (CS):** gõ viết tắt (khớp chính xác, không phân biệt hoa/thường) hoặc từ khoá (≥2 ký tự, khớp ĐẦU từ khoá, không phân biệt dấu) trong ô chat Pancake/Messenger → popup gợi ý (tối đa 8 lựa chọn) → **Tab** chèn lựa chọn đang sáng, **↑↓** đổi, **Alt+1…8** chọn nhanh, **Esc** đóng. Chỉ chèn chữ, KHÔNG tự gửi. Biến: `{tên}`/`{tên khách}` (chữ cuối của tên), `{tên đầy đủ}`, `{ngày}`, `{ngày mai}`, `{giờ}`, `{thứ}`. Tên khách lấy theo thứ tự: gõ kèm sau viết tắt (`ch Thanh Huyền`) → ô "Tên khách" của panel Pancake AI → vị trí đã chọn bằng "✎ chọn tên" (lưu theo domain) → tiêu đề hội thoại. Chưa có tên thì giữ nguyên `{tên}` để CS gõ đè.
- **Nguồn dữ liệu:** sheet `VietTat` (CRM; gas_v13.js khối "VIET TAT", cạnh Mẫu tin nhắn). GET `vietTat` trả mục CHUNG + mục RIÊNG của đúng tên CS (`by=csName`); POST `saveVietTat`/`deleteVietTat`. Chung = chỉ admin tạo/sửa/xoá; riêng = mỗi nhân viên tự quản. KHÔNG dùng server đồng bộ Cloudflare của app gốc; app Android gốc chưa nối được (cần server đó).
- **Extension:** `pancake-viettat.js` (content script thứ 3/4 cho pancake.vn, pages.fm, messenger.com; giao diện shadow DOM, không đụng CSS trang; bỏ qua ô nằm trong `#pk-ai-panel`). Background `GET_VIETTAT` → `handleGetVietTat`. Dữ liệu cache `chrome.storage.local` (`vtData`, `vtAt`, `vtBy`; `vtOn` bật/tắt; `vtPicks`), tự nạp lại khi >5 phút hoặc đổi CS; nút "🔄 Cập nhật viết tắt ngay" + công tắc ở trang Options. Chèn vào `<textarea>` dùng setter gốc (React nhận ra thay đổi); `contenteditable` dùng `execCommand('insertText')`.
- **Test:** `node tools/test-viettat-gas.js` (backend, 26 ca), `NODE_PATH=<jsdom> node tools/test-viettat-ext.js` (extension, nạp NGUYÊN file trong jsdom).
- **Thư mục con + ẢNH (2026-10-25, bản ext 2026.10.25.2):** `nhom` là đường dẫn `Túi tiền/Cổ` (≤3 cấp; hộp gợi ý hiện "Túi tiền › Cổ"). Mục có `images` (ID ảnh Drive CÓ SẴN, gắn ở CRM bằng link file/thư mục — KHÔNG tải lên lại; ảnh phải chia sẻ cho tài khoản chạy GAS). Tab chèn chữ xong → `sendImages`: background `GET_VIETTAT_IMAGE` → GET `vietTatImage&id=` (server chỉ trả ảnh thuộc mục người gọi được thấy, ≤3MB) → tạo `File`, cache 30 ảnh/phiên trang → dán TẤT CẢ bằng 1 `ClipboardEvent('paste')` có `DataTransfer` nhiều file. **Chưa kiểm chứng được trên Pancake thật** (sự kiện paste giả `isTrusted=false`; nếu Pancake bỏ qua) nên luôn hiện thanh dự phòng "Ảnh chưa hiện?" → nút 📋 copy từng ảnh (PNG qua canvas) vào clipboard để Ctrl+V; thanh tự tắt sau 45s. Không tự gửi tin. Ảnh lỗi 1 phần → vẫn dán phần còn lại.
- **Zalo AI:** có bản song song `extension-zalo/zalo-viettat.js` (chữ + thư mục con + ảnh kèm, 2026-10-25). **FILE TỰ SINH:** sửa `pancake-viettat.js` / `tools/test-viettat-ext.js` rồi chạy `node tools/derive-zalo-viettat.js` (sinh lại cả `zalo-viettat.js` và `tools/test-viettat-zalo.js`; `--check` báo lệch). Xem `08-extension-parity.md`. Ghi âm của app gốc chưa hỗ trợ.

## Giao diện v2 (2026-11-14, manifest .4 → .7)
- Khối "GIAO DIỆN V2" ở CUỐI `pancake-content.css` (chỉ CSS, không đổi id/class JS). Bảng màu tím chàm → hồng (`--pk-grad`, `--pk-accent`...) khai báo trên `#pk-ai-panel`. Quay về cũ: xoá từ khối đó đến hết file + bỏ đoạn "Giao diện v2" trong `injectPanel`.
- Nút `⌨ Gõ tắt: Tắt/Bật` (`#pk-vt-toggle`, header): ghi `vtOn` vào storage.local; MẶC ĐỊNH TẮT (`pancake-viettat.js`: `enabled = vtOn === true`), tắt thì không gọi GAS `vietTat`.
- Lưới nút công cụ 2 cột (`#pk-menu-chips`, `.pk-chip`, badge số đếm) thay ô chọn mục; `<select id="pk-menu-sel">` giữ nguyên trong DOM (ẩn) làm nguồn dữ liệu — mọi code gán `.value` / nghe `change` vẫn chạy. Test: `tools/test-pancake-chips.js`.
- Header hiện `· v<version>` (đọc từ manifest) để biết trình duyệt đang chạy bản nào.
- Bước 3 (.7): thẻ khách (`.pk-ai-cust-card` viền gradient trên, tên/SĐT/chip/nhãn), khối gợi ý AI (`.pk-ai-suggestion-item`), nút lưu mẫu và giỏ hàng cùng bảng màu. Chưa nhìn bằng mắt trên Pancake thật.

## ⌨️ Gõ `\` + viết tắt → bảng xem trước giống Pancake (2026-12-08, Duyên yêu cầu; bản ext 2026.12.08.1)
- Trong ô chat gõ `\` + viết tắt (vd `\vang`) → hiện BẢNG giống danh sách "Mẫu trả lời nhanh" của Pancake: **STT · Ký tự tắt · Chủ đề** (thư mục cuối, có màu) **· Tin nhắn** (ảnh nhỏ + "+N", nội dung 1 dòng, "(+k nội dung)" nếu mục có nhiều nội dung). Rê chuột / ↑↓ → khung đen bên trái hiện ĐỦ nội dung (mọi nội dung của mục).
- Khớp (`bsMatch`): trùng hệt viết tắt → bắt đầu bằng → từ khoá bắt đầu bằng → chứa trong viết tắt; gõ riêng `\` = hiện tất cả (vẽ tối đa 60 dòng, dưới có "còn N mục nữa — gõ thêm để lọc"). Hỗ trợ `\ch Thanh Huyền` (viết tắt + tên khách, mục dùng `{tên}`).
- **Tab** hoặc bấm dòng = chèn THAY chữ `\viết-tắt` (mục 1 nội dung: chèn chữ + dán ảnh kèm; mục NHIỀU nội dung: mở màn chọn lớn để chọn từng nội dung/hình). **Alt+1…8** chọn nhanh dòng 1–8, **↑↓** đổi dòng, **Esc** đóng. KHÔNG bắt Enter (Enter là gửi tin trên Pancake). Cách gõ cũ (không có `\`) giữ nguyên.
- Chỉ chạy khi nút `⌨ Gõ tắt` đang BẬT (mặc định tắt). Ảnh nhỏ lấy từ `drive.google.com/thumbnail` — nếu Pancake chặn tải ảnh ngoài thì ô ảnh tự ẩn, chữ vẫn hiện.
- Test: `NODE_PATH=<jsdom> node tools/test-viettat-ext.js` (31 ca mới cho `\`, đã thử phá thử). **Zalo AI có bản song song** (sinh bằng `node tools/derive-zalo-viettat.js`, Zalo mặc định BẬT gõ tắt).

### CRM → Viết tắt: kiểu hiển thị BẢNG (2026-12-08)
- `#vt-view` (cạnh `#vt-sort`): 🗂 Thẻ theo thư mục (MẶC ĐỊNH, như cũ) / 📋 Bảng giống Pancake (`_vtTableHtml`, class `vt-tbl`/`vt-tr`, CSS id `vt-table-css`). Lưu `localStorage.vtView`. Bảng vẫn dùng chung bộ lọc (tìm kiếm, phạm vi, thư mục) và sắp xếp (theo thư mục / dùng nhiều); ≤200 dòng mỗi lượt (`vtTableMore`). Nút 📄/✏️/🗑/⌨️ giống thẻ. Test: `node tools/test-viettat-table.js`.

## Nút ✏️ SỬA mẫu trả lời nhanh trong bảng `\` (2026-12-09, Duyên yêu cầu)
- Mỗi dòng bảng `\` có nút ✏️ → hộp sửa (pancake-viettat.js: `editorUi/openEditor/saveEditor`): mỗi nội dung 1 ô chữ (giữ nguyên biến `{tên}`…); ảnh/ghi âm/từ khoá/thư mục giữ nguyên (đổi ở CRM). Không đổi gì → Lưu chỉ đóng.
- Lưu qua background message `VIETTAT_SAVE` → `handleSaveVietTat`: mục RIÊNG của CS → `saveVietTat` (gửi kèm images/audios vì server ghi đè cột ảnh nếu thiếu); mục CHUNG hoặc mẫu tin CRM (`fromTpl`, id `tpl_…`) → `vietTatPropose` (chờ admin duyệt ở CRM); admin đã đăng nhập ở Cài đặt extension (pkApprover) → propose rồi `vietTatDecide approve` luôn = áp dụng ngay (duyệt lỗi → vẫn báo đã gửi đề xuất + lý do).
- TỪ CẤM: server (`_vtBannedErr_` trong gas_v13.js, gắn vào `saveVietTat_` + `vietTatPropose_`) từ chối `code:'BANNED'` bằng ĐÚNG danh sách của nút 🚫 Quét từ cấm; hộp sửa giữ nguyên chữ, tô đỏ ô vi phạm, hiện từ cấm + gợi ý thay. Áp cho mọi người gọi (kể cả admin/CRM/nhập hàng loạt). Không đọc được danh sách từ cấm → cho qua (ghi log).
- Test: tools/test-viettat-ext-edit.js (jsdom, 29 ca), tools/test-viettat-banned-gas.js (9 ca).


## Bộ lọc bảng `\` (2026-12-09)
Chip mã viết tắt / sale / thư mục + ô tìm nội dung ở bảng `\` (pancake-viettat.js: parseAbbr, filterHits, applyFilter). Sale = số đầu ký tự tắt; tên sale từ storage.local `vtSaleMap` (mặc định 1 Ngà … 6 Ngọc). Test: tools/test-viettat-ext-filter.js.
- **Phím gọi viết tắt (12/2026):** mỗi máy tự đặt ở Cài đặt Pancake AI › "Phím gọi viết tắt" → `chrome.storage.local.vtKey` (mặc định `\`; 1–2 ký tự không phải chữ/số/khoảng trắng; KHÔNG được là `/` vì trùng mẫu trả lời nhanh gốc của Pancake — đã bỏ hẳn phím `/`). Hai nơi đọc cùng khoá: `pancake-viettat.js` (bảng + Tab/↑↓; `TRIG`/`cleanKey`) và module slash trong `pancake-content.js` (`_slashKey_`/`_slashFind_`); đều nghe `storage.onChanged` nên đổi là có hiệu lực ngay. Test: `tools/test-viettat-ext.js`, `tools/test-pancake-slash-abbr.js`, `tools/test-pancake-options-key.js`.

### Zalo AI: sửa / xoá / đổi tên thư mục ở bảng `\` (2026-12-10, B3)
- Zalo AI KHÔNG có service worker; `zalo-viettat.js` (sinh từ Pancake bằng `tools/derive-zalo-viettat.js`) gọi THẲNG GAS: `zaiSave` (≈ `handleSaveVietTat`), `zaiDelete` (≈ `handleDeleteVietTat`). Sửa logic ở pancake-background.js thì PHẢI sửa shim trong derive (cùng luật). Chưa có đăng nhập admin ở Zalo → không có "áp dụng cho cả team" tại chỗ. Test: `node tools/test-viettat-zalo-edit.js`.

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

### Zalo AI: mẫu tin theo KHỐI + tệp đính kèm (2026-12-14, B5a/B5b)
- Định dạng (chung CRM/Pancake/Zalo): mỗi KHỐI = 1 dòng `content`; khối nhiều dòng lưu bằng U+2028; khối CHỈ có tệp = 1 dòng U+200B; tệp ở `extra.blocks[i] = { k, i:[url ảnh], f:[{n,u,m}] }`. Zalo: `zaiTplInsert_` (zalo-content.js) ≈ `tplInsert_` (pancake-content.js) — sửa logic bên nào thì sửa cả bên kia. Test: `node tools/test-zai-tpl-insert.js` (+ `test-pk-tpl-insert.js` bên Pancake). Zalo CHƯA có trình soạn khối nên chặn sửa mẫu có đính kèm.

### Zalo AI: trình soạn KHỐI mẫu tin (2026-12-14, B5c)
- `zaiTplBlockForm_(t, host)` trong zalo-content.js là bản SINH của `openTplForm_` (Pancake): sửa trình soạn ở pancake-content.js (+ css `.pk-tplm*`) rồi chạy `node tools/derive-zalo-tplform.js` (sinh cả CSS `.zai-tplm*` và `tools/test-zai-tplform.js`). Tên hàm phụ của Zalo được thay tự động (`escHtml`, `_zaiTplCall_`, `_zaiTplCatalog_`, `zaiEnsureTplCatalog_`…); nếu Pancake đổi mốc quan trọng, script báo lỗi rõ chỗ cần cập nhật. Tải tệp: `_zaiTplCall_('UPLOAD_TEMPLATE_FILE')` → GAS `uploadTemplateImage`.

### Pancake AI + Zalo AI: bảng `\` — Sale & Thư mục là DROPDOWN, sale tự thêm tên (2026-12-17)
- `extension-pancake/pancake-viettat.js` (Zalo sinh tự động bằng `node tools/derive-zalo-viettat.js`): hàng chip Sale/Thư mục → 2 `<select class="qsel">`. Sale: Tất cả · sale gốc/admin gán (`vtSaleMap`) · tên sale TỰ THÊM (`storage.local.vtMySale` {mã: tên}, riêng từng máy, tối đa 10) · "➕ Thêm tên của mình…". Mã tự thêm = SỐ (≤3 chữ số) hoặc CHỮ thường không dấu (≤6); trùng mã admin gán thì admin thắng.
- Ký tự tắt của sale chữ: `haTCchao` = sale `ha` + mã TC (sau mã chữ PHẢI là chữ HOA để `hangtay` không bị nhầm thành của `ha`) — `parseAbbr`.
- Dropdown Thư mục chỉ liệt kê thư mục cấp 1 CÓ mẫu của sale + mã đang chọn (kèm số mẫu); đổi sale/mã làm thư mục đang chọn không còn tương ứng → tự bỏ chọn (`fixFolder`). Mousedown/phím ↑↓ trên `<select>` KHÔNG bị bảng chặn (nếu không dropdown không mở được).
- Test: `tools/test-viettat-ext-saledrop.js` (phá thử 17 kiểu đều đỏ), `test-viettat-ext-filter.js`, `test-viettat-ext-edit.js`, `test-viettat-zalo-edit.js`. Cần `jsdom` (`NODE_PATH`).
- Chưa làm: đồng bộ tên sale tự thêm lên server (hiện chỉ lưu máy này); web CRM đã có dropdown Sale riêng (`js/57-viettat.js`).

## Nút 🚫 Quét từ cấm (panel Pancake AI) — cách đọc ô soạn tin & tự chẩn đoán (Duyên 2026-12-19)
- Luồng: content (`scanBannedDraft_`) đọc tin đang soạn (`_readDraftText_`) → background `SCAN_BANNED` → GAS `scanBanned` (`scanBannedText_`, cùng bộ từ cấm + danh sách bỏ qua với Giám sát chat) → hiện đỏ/xanh.
- `_readDraftText_` thử lần lượt: ô theo selector `replyBox` (nếu trỏ vào khung BỌC NGOÀI thì lấy chữ của textarea/contenteditable bên trong) → ô gõ focus gần nhất → ô đang focus → ô gõ nào trên trang đang có chữ (bỏ ô ẩn, bỏ ô trong panel). `null` = không thấy ô; `''` = ô trống.
- Nút KHÔNG còn kẹt "Đang quét…": hẹn giờ 20 giây; extension vừa nạp lại → báo F5 ngay; lỗi GAS hiện kèm chi tiết thật (`errorRaw`) thay vì chỉ "Lỗi API"; báo sạch kèm số ký tự đã quét để CS biết nút đã đọc tin. Test: `tools/test-pancake-banned-scan.js`.
- Giám sát chat phía server (quét hội thoại, báo admin) là chức năng KHÁC: chạy `chanDoanGiamSatChat()` trong Apps Script Editor để biết hỏng ở bước nào (trigger / mốc quét / webhook `pk_messages` / danh sách từ cấm / thông báo).

