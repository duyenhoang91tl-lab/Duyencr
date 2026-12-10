# 02 — Backend GAS (`gas_v13.js`, ~5700+ dòng)

Sửa file này → nhớ deploy lại + đồng bộ mã GAS (xem `01-rules-and-deploy.md`). Bảng action & 20 cột: `07-reference-tables.md`.

## Các sheet dữ liệu
- **"CareData"** = bảng CRM chính (1 dòng/SĐT), cột theo `CARE_HEADERS` (20 cột, xem file 07). `careRow_(r)` dựng mảng từ request lưu. `mergeExtFields_(r, ex)` coi khStatus/nickZalos/birthday/zaloSetBy/name rỗng/thiếu là "không gửi" → lấy lại giá trị cũ trên sheet thay vì ghi đè rỗng (quan trọng: lưu 1 phần từ extension này không xoá dữ liệu extension kia vừa ghi).
- **"KH Chăm sóc mới"** (`SH_CARE_LEAD`) = log khách mới nhẹ, nuôi Báo cáo D. Cột `CARE_LEAD_HEADERS`: phone, name, note, cs, createdAt. `addCareLead_(data)` chống trùng theo SĐT (có → update, chưa → append), xoá cache `care_leads_v1`.
- **"DT TỔNG "** (CÓ khoảng trắng cuối, đúng tên thật) = sổ doanh thu/đơn cho Báo cáo A/C/E/F. `readDTTong_()` đọc thành mảng object.
- **"dữ liệu đơn"** = export thô đơn Pancake POS, chỉ cho Báo cáo B (`buildSalesReportB_`). Cột C "Thẻ" gộp CHUNG tên sale VÀ trạng thái đơn, cách nhau dấu phẩy (VD "anhNP1999, Đang giao hàng"; "dungnguyen1995, bichnguyen1993, Giao không thành"). CHỈ lấy tên sale qua `_donSaleNamesFromThe_(theStr)` (tách theo phẩy, chỉ giữ token KHÔNG có khoảng trắng — username Pancake không có dấu cách; cụm trạng thái tiếng Việt luôn có). Dùng ở đúng 4 chỗ trong `buildSalesReportB_` + hàm map SĐT→sale. Code mới đụng cột này phải dùng lại hàm, KHÔNG `splitMulti_` thô (kẻo trạng thái thành "sale ảo", chia doanh thu sai).
- **File Bảng giá riêng**, `PRICE_SS_ID` = `1Tfn2jOH20kv0Z-cb0BULqPuxZTap9FA3z8bXeeRl5l4` (tách khỏi file CRM). Sheet **DANH_MUC** (`PRICE_SHEET_NAME`) = bảng giá (`readPriceCatalog_()`/`searchPriceCatalog_`). Sheet **CTKM** = khuyến mãi; `readCTKMPromotions_(query)` chỉ nạp vào prompt AI khi khách hỏi đúng từ khoá khuyến mãi.
- **"Settings"** = kho key/value chung, `getSetting_(key)` / action `setSetting`. Key đã biết: apiGroq/apiCerebras/apiGemini (key AI dùng chung team, nhập 1 lần qua ⚙, không hiện lại), nickZaloList (JSON array), careStatus (JSON tree, sửa qua modal trong Sasum), productSheetUrl/driveKnowledgeFolderUrl/driveProductImagesFolderUrl (đã hardcode mặc định trong code, Settings rỗng vẫn chạy), gasSourceChunk_N/gasSourceChunkCount/gasSourceUpdatedAt (mã GAS cho nút Copy).

## AI
- `callAI_(data)` thử lần lượt: Groq (`openai/gpt-oss-120b`, api.groq.com) → Cerebras (`gpt-oss-120b`, api.cerebras.ai) → Gemini (`gemini-flash-latest`, generativelanguage.googleapis.com).
- Các model cũ (Groq `llama-3.3-70b-versatile`, Cerebras `llama-3.3-70b`, Google `gemini-2.0-flash`) đã bị hãng khai tử 2026. Nếu TẤT CẢ provider cùng lỗi mà không đổi code → kiểm tra hãng có ngừng model không, không phải sai key. `gemini-flash-latest` chọn cố ý vì là alias tự trôi.
- `_buildAISystemPrompt_` gộp ngữ cảnh từ: `readAIContext_()` (mẫu Q&A đã lưu), `readExternalProductSheet_(userMsg)`, `readDriveKnowledgeFolder_(userMsg)` (đều lọc từ khoá), và có điều kiện `readCTKMPromotions_(userMsg)`. Không nguồn nào nhét nguyên vào prompt.

## Báo cáo (phía server)
`buildSalesReportA_` (A — Base, đọc DT TỔNG), `buildSalesReportB_` (B — Pos, đọc dữ liệu đơn/Thẻ), C (so sánh kỳ, dùng chung `_srRenderCTable` phía client), D (KH tự thêm — đọc KH Chăm sóc mới), E (Hoa hồng nhân viên), F (KPI theo bậc — tái dùng `buildSalesReportA_` với cấu hình khác). Phần giao diện: xem `05-sasum-reports-ui.md`.

## Gửi hàng loạt (phía server)
Action `broadcastQueue` / `broadcastMark`. Phía client: `03-extension-zalo.md`.

## Đơn Pos TÁCH (2026-10-09)
Ghi chú nội bộ (cột Q "dữ liệu đơn") dạng `<mã gốc>/<năm>/<số>` (vd `254T10/2026/1 TÁCH`, `254T10/2026/2`) = các phần của CÙNG 1 đơn. `_mergeTachDon_` (gọi đầu `buildSalesReportB_`, trước mọi bộ lọc) gộp thành 1 đơn: doanh thu = tổng các phần, đếm 1 đơn, ngày = ngày sớm nhất, thẻ sale = hợp. Nhờ đó CS tính hoa hồng theo ngưỡng 15tr trên TỔNG (vd 9tr + 8,54tr = 17,54tr → đơn ≥15tr). Phần Đã hoàn/Đang hoàn không tham gia gộp (bị loại như cũ). Field thêm trong `orders[]`: `tachKey`, `tachSoDon`, `tachGiaTri[]`. Mã không có `/số` cuối (vd `254T10/2026`) KHÔNG bị gộp. Client (`js/01-fn-splitmulti.js` `_computeCommissionData_`) không đổi vì đọc `giaTriSauGiam` từ backend. Loại trùng do import lặp: cùng mã gốc + cùng số thứ tự + cùng SĐT/ngày/giá trị/sản phẩm → chỉ giữ 1 dòng; cùng "/1" nhưng nội dung khác thì giữ cả hai (không mất doanh thu). Ngày đơn gộp = ngày sớm nhất (Duyên xác nhận 2026-10-09).

## Quy tắc tính doanh thu/hoa hồng CẤU HÌNH ĐƯỢC — `bizRules` (2026-10-20, Duyên: CRM sẽ mở rộng/bán ra ngoài)
- Nguyên tắc: quy tắc kinh doanh KHÔNG cứng trong code. Settings key `bizRules` (JSON), admin sửa ở web **⚙ Cấu hình > 📐 Quy tắc tính doanh thu & hoa hồng** (`js/37-fn-configpage.js` `_cfgBizHtml_`/`_cfgBizSave`). Trống/JSON hỏng/sai kiểu ⇒ dùng mặc định = đúng hành vi cũ của Hiền Tour.
- Khóa: `commissionThreshold` (15tr), `baseExcludedStatuses` (['Thất bại']), `posExcludedStatuses` (Hủy đơn/Hoàn đơn/Đã hoàn/Đang hoàn), `quayRatio` (0.3), `quayKeywords` (Quầy Hào Nam/Cửa hàng). Danh sách trạng thái so khớp CẢ chuỗi, bỏ dấu/hoa-thường; mảng rỗng hợp lệ = không loại gì.
- Backend: `_bizRules_()` (memo mỗi lần chạy) + `BIZ_RULES_DEFAULT_` trong gas_v13.js, dùng ở `_isExcludedOrderStatus_`, `_donHasExcludedStatus_`, `_quaySaleRatio_`, csStats (ngưỡng), `_storeCaseShare_`. Các hằng cũ (`CS_COMMISSION_THRESHOLD_`, `QUAY_SALE_RATIO_`, `POS_EXCLUDED_ORDER_STATUSES_`...) GIỮ LẠI làm mặc định/mốc cắt file của `tools/split-gas.js` — đừng xóa.
- Client: `js/06` có `COMMISSION_THRESHOLD` (đã `let`), `BIZ_RULES`, `_bizApply_`, `_commThrLabel_()` (nhãn "15tr" động — dùng cho chữ trên UI thay vì gõ cứng "15tr"), nạp lúc khởi động qua `_syncBizRulesFromGAS`.
- Ghi `bizRules` BẮT BUỘC token phiên của admin (`_bizRulesWriteDenied_` ở doPost). Test: `node tools/test-biz-rules.js` + `node tools/test-biz-rules-client.js`.
- Thêm quy tắc mới ⇒ thêm khóa vào CẢ `BIZ_RULES_DEFAULT_` (GAS) và `_BIZ_DEFAULT_` (js/06) + ô nhập ở `_cfgBizHtml_`/`_cfgBizSave` + test.
- **Danh sách báo cáo cấu hình được — Settings `reportsConfig`** (2026-10-20): `{ "<A-L>": { enabled, label } }`, sửa ở ⚙ Cấu hình > 🗂 Báo cáo hiển thị. Mã/tên mặc định `_SR_DEFAULT_ITEMS_` + `_rcApply_`/`_srItems_`/`_srEnsureSubAllowed_` ở js/06; ô chọn báo cáo `_srSubSelectHtml_` (js/11) đọc từ đó. Chỉ ẨN trên giao diện (không thay quyền xem dữ liệu); admin vẫn thấy báo cáo ẩn; luôn ≥1 báo cáo bật. Ghi key này cũng chỉ admin (`_bizRulesWriteDenied_`). Thêm báo cáo mới ⇒ thêm vào `_SR_DEFAULT_ITEMS_`. Test: `node tools/test-reports-config.js`.

## AI học kịch bản mẫu (2026-12-10)
Sheet `FAQ` (CareData) = kho kịch bản; `_faqRank_` xếp hạng (IDF + bigram), `_faqBlock_`/`readFaqSheet_` lấy top 3; khớp mạnh → `_aiStyleGuide_()` (Settings `aiStyleGuide`). Chi tiết + cách nạp: `docs/ai-kich-ban/README.md`. Test: `node tools/test-faq-rank.js`.
