# 00 — ĐỌC FILE NÀY TRƯỚC (BẮT BUỘC)

Dự án: Duyên AI CRM (Sasum) — repo `duyenhoang91tl-lab/Duyencr` (nhánh main).
Gồm: 1 backend Google Apps Script (`gas_v13.js`) + web app (`index.html`) + 2 Chrome extension (Zalo AI, Pancake AI).

## Cách dùng bộ tài liệu này (để nhanh, không lag)
1. Đọc file này xong → CHỈ mở thêm đúng 1–2 file theo bảng định tuyến bên dưới. KHÔNG đọc hết mọi file.
2. Chỉ đọc đúng phần code liên quan trong repo (grep/view theo hàm), không đọc nguyên file lớn.
3. Đừng hỏi lại người dùng những gì đã có trong các file KB này.
4. Luôn đọc `01-rules-and-deploy.md` (đặc biệt mục **QUY TẮC GIT: merge-only**) trước khi commit/push hoặc khi sửa `gas_v13.js`.
5. **Chỉ sửa theo YÊU CẦU MỚI NHẤT của Duyên** (quy tắc 14 trong `01-rules-and-deploy.md`): không tự sửa/dọn/xoá mục cũ; chỉ chỉnh mục cũ khi Duyên báo xoá/chỉnh liên quan. Thấy lỗi ở mục cũ ngoài phạm vi thì chỉ BÁO, không tự sửa.

## Bảng định tuyến: sửa gì → đọc file KB nào → sửa file nào trong repo
| Việc cần làm | Đọc file KB | Sửa trong repo |
|---|---|---|
| Backend: action GAS, sheet, cột CareData, AI (`callAI_`), Settings, gửi hàng loạt phía server | `02-backend-gas.md` (+ `07-reference-tables.md`) | `gas_v13.js` (root) |
| Báo cáo doanh số A–F, biểu đồ, bộ lọc, giao diện Sasum | `05-sasum-reports-ui.md` | `js/*.js` + `css/*.css` (client, tra hàm ở `js/INDEX.md`; `index.html` chỉ còn khung HTML) + `gas_v13.js` (các hàm `buildSalesReport*_`) |
| Extension Zalo AI (panel, tra cứu, kết bạn, gửi hàng loạt, quét trạng thái) | `03-extension-zalo.md` | `extension-zalo/zalo-content.js`, `zalo-content.css`, `zalo-options.*`, `zalo-popup.*`, `manifest.json` |
| Extension Pancake AI (panel, selector DOM, giỏ hàng, Soạn đơn, bảng giá) | `04-extension-pancake.md` | `extension-pancake/pancake-content.js`, `pancake-background.js`, `pancake-content.css`, `pancake-options.*`, `pancake-popup.*`, `manifest.json` |
| Deploy, commit, push, rebase, quy tắc bắt buộc, checklist | `01-rules-and-deploy.md` | — |
| Tìm hàm GAS nằm file `gas/*.gs` nào (file tự sinh, không sửa tay) | `gas/INDEX.md` hoặc `node tools/split-gas.js --where <hàm>` | `gas_v13.js` là nguồn chính |
| CI deploy GAS bị đỏ / cài secret `CLASPRC_JSON`, `GAS_SCRIPT_ID` | `docs/GAS-AUTO-DEPLOY.md` (mục "Xử lý lỗi thường gặp") | `.github/workflows/deploy-gas.yml` |
| Thêm/sửa tính năng cho Zalo AI hoặc Pancake AI (QUY TẮC SONG SONG: bên này có thì bên kia cũng có) | `08-extension-parity.md` | cả `extension-zalo/*` VÀ `extension-pancake/*` + `tools/ext-parity-allow.json` |
| Tính/đối chiếu THƯỞNG Sale (bảng chính thức / thử việc, mốc ≥, gộp NG-ghép, giá niêm yết Tourmaline, đơn Base) | `09-thuong-t10-cach-tinh-chuan.md` | `tools/bonus-t10/*`, `js/12` (`_computeBonusData_`), `gas_v13.js` (`buildCsStats_`) |

| Danh sách KH khớp đơn POS (lọc ngày/CS theo đơn POS, khách chỉ có POS, DT 2 mục, thanh đối soát) | `05-sasum-reports-ui.md` mục "Tab Danh sách KH — khớp đơn POS" | `js/88`–`js/92`, `gas_v13.js` (`donDaily`, `donDayDiag`) |
| Cập nhật Project knowledge "Crm" cho phần Danh sách KH khớp đơn POS (bản dán sẵn: bảng action, quy ước, cấu trúc js/86–92, bài học biến `let`) | `11-project-knowledge-pos.md` | — |
| Combo có sẵn (sheet COMBO: action comboList/Save/Delete, tab 🎁 Combo, Trợ lý AI giá, Pancake Soạn đơn thêm combo vào giỏ, bẫy giá nghìn/đồng) | `12-combo-co-san.md` | `gas_v13.js`, `js/93-combo-tab.js`, `js/38-pro-dock.js`, `extension-pancake/*` |
| Thư viện sản phẩm (menu Social: thư mục ảnh theo SP bảng giá + combo, tối đa 50 ảnh, action plibList/Upload/Delete/InfoSave/DriveScan/FolderImages/LinkSave; ảnh có sẵn trên Drive tự khớp tên) | `13-thu-vien-san-pham.md` | `gas_v13.js`, `js/94-plib-tab.js` |
| Nhập báo cáo nguồn từ Base → cập nhật Kênh bán (cột M) DT TỔNG theo mã đơn / mã bộ đếm (thẻ "Nguồn đơn từ Base" ở Up dữ liệu, action importBaseSource) | `05-sasum-reports-ui.md` mục "Up dữ liệu › Nguồn đơn từ Base" (+ `07-reference-tables.md`) | `gas_v13.js` (`doImportBaseSource_`), `js/11-fn-srload.js` (`_impUploadBaseSrc`, `_impSrcCard_`) |
| Top sản phẩm bán (menu Báo cáo: xếp hạng SP theo SỐ LƯỢNG, lọc ngày + nhiều team, danh sách SP loại trừ; action topProducts / saveTopSpExclude) | `14-top-san-pham-ban.md` | `gas_v13.js`, `js/95-top-sp-tab.js` |
| Tốc độ tải & ổn định (số đo dung lượng, ngân sách CI, những thứ ĐÃ cân nhắc và không làm: bundle/defer/lazy-load/immutable) | `15-toc-do-va-on-dinh.md` | `tools/measure-load.js`, `.github/workflows/deploy-web.yml` |
| Tài khoản Trưởng nhóm (Lead): nhận data, chia lại cho team, báo cáo nhân viên, giới hạn tháng xem (action leadAssignInfo / leadAssign, cột Users.viewMonths) | `16-tai-khoan-lead.md` | `gas_v13.js`, `js/96-lead-assign.js`, `js/08`, `js/14`, `js/15`, `js/29` |
| Đơn các kênh (bảng đơn theo giai đoạn kiểu Base: tạo, chi tiết, công việc check tiền, bình luận, ảnh, chuông; action kenh*) | `17-don-kenh.md` | `gas_v13.js` (khối 36_CrmStage), `js/100-a…f`, `js/39-fn-notify.js` |
| AI: key chung team / key riêng từng người, thứ tự nhà & model (`callAI_`, `_aiProviders_`, `aiKey*`, khối 🔑 ở Trợ lý AI + Options extension) | `19-ai-key-ca-nhan.md` | `gas_v13.js`, `js/38-pro-dock.js`, `extension-pancake/pancake-background.js`+`pancake-options.*`, `extension-zalo/zalo-options.*` |
| Pancake POS Open API: đơn hàng (phân trang, lọc `updateStatus`+epoch, UTC, `VND100`, trường đơn, câu hỏi cần mẫu thật) — làm B2/B3 đồng bộ POS → CRM | `20-pos-api-don-hang.md` |
| Đối chiếu hướng dẫn Project "Crm" trên Claude (bản sao ghi rõ quy trình git merge-only, token, deploy kiểm tra Actions, trạng thái Supabase S2c) | `18-project-instruction-claude.md` | — |
| Tìm lại lịch sử làm việc cũ (HANDOFF trước 26/11/2026 đã chuyển nguyên văn vào kho, chia 5 file, có mục lục + cách grep) | `docs/handoff-archive/README.md` | — |
| Tra bảng nhanh: action GAS, 20 cột CareData, storage key, tiền tố CSS, quyền manifest | `07-reference-tables.md` | — |
| Báo lỗi lặp lại / dò lịch sử lỗi đã sửa | `06-bug-history.md` | — |
| Bảo mật backend: đăng nhập server/token, việc còn lại (bước 3-4) | `docs/SECURITY-PLAN.md` | — |
| Chuyển HẲN sang Supabase (kế hoạch 6 giai đoạn, đã được Duyên đồng ý 2026-10-11) | `docs/MIGRATE-SUPABASE-FULL.md` (+ `docs/SUPABASE-PLAN.md`) | `gas_v13.js` (khối Supabase), `cloudflare/worker.mjs`, `supabase/schema.sql` |
| Lộ trình thực hiện file yêu cầu CRM (8 mục: mốc sau mua, resale, hạng, AI tóm tắt, hồ sơ sale, hộp thư chung, quy trình đơn) | `docs/ROADMAP-YEU-CAU.md` | — |
| Kế hoạch bổ sung CRM 2026-10-16 (phân quyền theo bộ phận/trường, đơn hàng 5 bước, khuyến mãi, tích điểm, báo cáo 30/70, UI nhập đơn; phần API tạm bỏ) — việc U1–U6, mỗi việc có issue GitHub nhãn `crm-update` | `docs/ROADMAP-CRM-UPDATE.md` | — |
| Sửa giao diện web (token `--ui-*`, bộ `ui*_()`, khuôn báo cáo, ngân sách dung lượng, PWA `sw.js`, dark) — quy ước R0–R12 | `10-ui-redesign-notes.md` | `js/68`, `js/76`, `css/00,20–27`, `sw.js` |

## Web app Sasum đã TÁCH FILE (2026-10-08, chống lag)
`index.html` (~112KB) chỉ còn khung HTML; CSS ở `css/01..04`, JS ở `js/NN-*.js` (nạp bằng `<script src>` đúng thứ tự cũ). Tra hàm → file: `js/INDEX.md` hoặc `grep -n "function tenHam" js/*.js`. KHÔNG đổi thứ tự thẻ `<script>` trong `index.html`. Chi tiết quy ước (file `fn-*` / `main-*`) ở đầu `js/INDEX.md`.

## Tuyệt đối không
- Không sửa thư mục `extension/` (bản gộp cũ, chỉ để tham khảo).
- Không lưu Personal Access Token vào file/memory/tài liệu nào. Token mỗi tin nhắn chỉ dùng cho đúng thao tác đó.
- **Không force-push, không `reset --hard` rồi push, không `rebase`/`amend` commit đã push. Push bị rejected ⇒ BẮT BUỘC `git merge origin/main` rồi push thường** (dùng `TK=… bash tools/safe-push.sh`). Đã có sự cố mất 7 commit vì ghi đè lịch sử `main` (2026-10-12) — chi tiết ở `01-rules-and-deploy.md` mục "QUY TẮC GIT".
- Không commit khi chưa syntax-check.
- Không dò lại chuyện `gas-code-v9` / "2 cơ chế đồng bộ mã GAS": đã xác minh 2026-10-08 chỉ còn cơ chế `getGasSource`/`setGasSource` (chi tiết ở `01-rules-and-deploy.md`).

## Thứ tự làm việc chuẩn
1. Clone repo MỚI NHẤT bằng token trong tin nhắn hiện tại → đọc đúng phần code liên quan.
2. Sửa nhỏ, từng mục → syntax-check → commit (nêu NGUYÊN NHÂN GỐC) → push ngay từng mục nhỏ.
3. Mỗi lần push: ghi rõ "đã làm gì / việc cần làm tiếp" trong commit message (và/hoặc file `HANDOFF.md` ở root repo) để phiên khác tiếp tục được ngay.
4. Báo người dùng chỉ những bước thủ công THỰC SỰ còn lại: reload extension, Ctrl+F5 web, hàm cần chạy tay trong Apps Script. KHÔNG nhắc deploy GAS / Worker / Supabase / đồng bộ mã (đã tự động bằng GitHub Actions từ 2026-10-11) — xem `01-rules-and-deploy.md`.
5. Phát hiện quy ước/lỗi mới đáng nhớ → đề xuất cập nhật đúng file KB tương ứng (không nhét vào file nào cũng được).

## Quy tắc giữ KB gọn
- Mỗi file KB giữ dưới ~150 dòng. Quá dài → tách thêm file mới và thêm 1 dòng vào bảng định tuyến ở trên.
- Mỗi thông tin chỉ nằm ở 1 file (tránh lệch nhau).

- Kế hoạch đưa các mục của CRM mẫu (clip 2026-10-11) vào CRM: `docs/ROADMAP-CRM-MAU.md` (B1–B6, việc cần Duyên chốt ở mục 4).
