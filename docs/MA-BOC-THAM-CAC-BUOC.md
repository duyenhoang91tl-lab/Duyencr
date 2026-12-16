# Mã bốc thăm — TÁCH BƯỚC để giao từng bước cho Claude (bản free, ngữ cảnh ngắn)

Đọc trước: `docs/KE-HOACH-MA-BOC-THAM.md` (đặc tả, mục 7, 11 thắng nếu lệch). B1, B2a, B2b, B3a và B3b ĐÃ XONG (`luckyCountLines_`, `luckyRulesParse_`, `luckyGenCodes_(existing, n, month, rng)` trong gas_v13.js; test tools/test-lucky-count.js, test-lucky-gen.js).
Còn **9 bước nhỏ** (B4a → B9). Mỗi bước = 1 lần giao việc = 1 push. Làm ĐÚNG THỨ TỰ (bước sau dùng kết quả bước trước).

## Đoạn mở đầu dán KÈM MỌI BƯỚC
```
[token GitHub mới] push main
Repo duyenhoang91tl-lab/Duyencr (nhánh main). Trả lời tiếng Việt, không nhắc AI trong commit.
Quy tắc: chia việc nhỏ; xong file nào push main; cuối bước cập nhật HANDOFF.md (đã xong gì / đang làm gì / bước kế tiếp).
Đọc: HANDOFF.md (phần đầu), docs/crm-kb/01-rules-and-deploy.md, docs/KE-HOACH-MA-BOC-THAM.md, docs/MA-BOC-THAM-CAC-BUOC.md. KHÔNG đọc cả file lớn — dùng grep tìm hàm cần.
Sau khi clone: git remote set-url origin https://github.com/duyenhoang91tl-lab/Duyencr.git (không lưu token). Push bằng: TK=<token> bash tools/safe-push.sh. Không force-push/rebase.
Sửa gas_v13.js xong: node tools/split-gas.js rồi node tools/split-gas.js --check (khớp 100%). node -c cho file .js. Có test mới thì phá thử (mutation) cho test bắt được lỗi.
Commit message ghi NGUYÊN NHÂN GỐC + VIỆC TIẾP. Không sửa thư mục extension/ (bản cũ).
```
Sau mỗi bước Duyên nhớ: Ctrl+F5 (web) / reload extension / chờ deploy-gas xanh.

---
## B2a — Hàm sinh mã (hàm thuần) — ✅ XONG 15/12
Mục tiêu: `luckyGenCodes_(existingSet, n, month, rng)` trong gas_v13.js (cuối file, cạnh `luckyCountLines_`). Mã `T<tháng>-` + 6 ký tự từ bảng `ABCDEFGHJKLMNPQRSTUVWXYZ23456789` (bỏ I,O,0,1). Ví dụ `T12-K7M2QX`. Không trùng `existingSet` và không trùng nhau trong lô; n từ 1–10; rng tiêm vào được để test. Trả mảng mã.
Test `tools/test-lucky-gen.js`: đúng định dạng, không trùng, tránh tập có sẵn, n sai → lỗi, đụng độ nhiều (rng cố định) vẫn ra đủ; phá thử.

## B2b — Action tạo mã `luckyCreate` + sheet "Mã bốc thăm" — ✅ XONG 15/12
Mục tiêu: action POST `luckyCreate {token, phone, date, n, name?, saleName?}` (đăng ký trong doPost + bảng quyền gần dòng `pancake: {…}` / `zalo: {…}` để 2 extension gọi được; người gọi nhận bằng `_tplCaller_`). Sheet "Mã bốc thăm" (file CRM chính, tạo nếu thiếu) cột: `code | phone | name | saleName | orderDate | batchId | idx | createdAt | createdBy | status | posOrderId | activatedAt | month | note`. Status ban đầu `cho`. Chuẩn hoá SĐT (0/84, chỉ số), date yyyy-MM-dd, n 1–10. Chống tạo trùng lô: cùng SĐT + cùng ngày đã có mã `cho`/`active` → trả `{ok:false, code:'DUP', existing:[…]}` (admin có cờ `force:true`). Ghi dưới `LockService`, đọc mã cũ để gọi `luckyGenCodes_`. Trả `{ok, batchId, codes[], text}` — `text` đúng câu: "Em gửi chị {n} mã bốc thăm trúng thưởng sau nhé:\n1. {mã}\n2. {mã}…\nChúc chị may mắn và mang về giải thưởng cao nhất."
Test `tools/test-lucky-create.js` với sheet giả (tham khảo cách giả lập ở tools/test-pos-sync-io.js): SĐT sai, n sai, lô trùng, force, 2 lượt cùng lúc không trùng mã, ghi đúng cột.

## B3a — Hàm khớp lô với đơn POS (hàm thuần) — ✅ XONG 15/12
Mục tiêu: `luckyMatch_(batches, posOrders, opts)` — batches: các lô `cho` (phone, orderDate, các mã); posOrders: dòng đơn POS (phone, ngày, trạng thái, dòng sản phẩm {code,name,qty}); opts: `graceDays` (mặc định 1), `rules`, `bonusMap`, `todayYmd`. Luật: đơn khớp khi cùng SĐT (chuẩn hoá) và ngày đơn nằm trong [orderDate, orderDate + graceDays NGÀY LÀM VIỆC] (T7/CN không tính ngày làm việc nên đơn tối T7/CN → T2 vẫn khớp); bỏ đơn có trạng thái hủy/hoàn (dùng `_donHasExcludedStatus_`); số mã active = min(số mã trong lô, `luckyCountLines_(dòng đơn).total`); mã active theo thứ tự idx; mã dư giữ `cho`; quá hạn mà vẫn `cho` → `huy` (ghi lý do); đơn đã gắn mã rồi không gắn lần 2 (idempotent); đơn sau đó bị hủy/hoàn → mã `active` quay về `huy`. Trả danh sách thay đổi {code,status,posOrderId,note}.
Test `tools/test-lucky-match.js`: đơn cùng ngày, 17h+ hôm sau, tối T7 → T2, hủy/hoàn, sai SĐT, chạy lại 2 lần không đổi, quota (lô 5, đơn đủ 3), quá hạn; phá thử.

## B3b — Chạy kích hoạt + action xem danh sách — ✅ XONG 16/12
Mục tiêu: `luckyActivateRun_()` đọc sheet "Mã bốc thăm" + sheet `pos` (hàm đọc đơn có sẵn: tham khảo `readDonChiTiet_`, `_posSheetTail_`), gọi `luckyMatch_`, ghi lại cột status/posOrderId/activatedAt (dưới Lock). Gắn vào `_posDongBoTickRun_` (sau khi đồng bộ POS, bọc try/catch — lỗi mã bốc thăm KHÔNG được làm hỏng tick POS). Settings `luckyGraceDays` (admin ghi qua setSetting, mặc định 1, 1–5) và `luckyRules`. Thêm action đọc `luckyList {token, month?, phone?, status?}` (đăng nhập, ai cũng xem) và `luckyActivateNow {token}` (chỉ admin). Test `tools/test-lucky-activate.js` (có cả ca tick POS vẫn chạy khi lỗi mã bốc thăm).

## B4a — CRM web: form tạo mã + Copy — ✅ XONG 16/12
Mục tiêu: tab "🎁 Mã bốc thăm" trong CRM web. LƯU Ý dung lượng JS đang sát ngưỡng 900 KB gzip → tạo file `js/NNN-lucky.js` nạp khi mở tab (xem cách `LazyJs` ở các tab "Đơn các kênh"/"Đối soát": grep `LazyJs.tab` / `registerExtraTab`), chạy `tools/measure-load.js` kiểm ngưỡng. Form: SĐT, ngày (mặc định hôm nay), số mã 1–5; bấm Tạo → hiện mã + nút "Copy câu gửi khách" (dùng `text` từ server). Báo lỗi trùng lô rõ ràng. Tăng `?v=` trong index.html. Test theo mẫu test-pos-key-ui.js / test-lazy-modules.

## B4b — CRM web: danh sách theo dõi + cài đặt — ✅ XONG 16/12
Mục tiêu: trong tab trên thêm danh sách (gọi `luckyList`): lọc tháng/sale/trạng thái/SĐT; màu: active xanh, cho vàng, huy xám; cột: mã, khách, SĐT, ngày, sale, đơn POS. Admin: ô cài `luckyGraceDays` (1–5) + bảng `luckyRules` (tối đa/đơn, chuỗi 3/5, từ khoá bỏ) + nút "Kích hoạt ngay". Test UI cùng kiểu B4a.

## B5a — Pancake AI: nút tạo mã — ✅ XONG 16/12
Mục tiêu: extension-pancake: mục "🎁 Mã bốc thăm" (thêm vào dropdown `#pk-menu-sel`): SĐT tự lấy từ khách đang mở, ngày hôm nay, số mã → gọi `luckyCreate` qua `pancake-background.js` (message mới, giữ URL GAS ở background) → hiện mã + Copy câu. Dùng `/Đặt lại` mặc định như cũ. Nhắc reload extension. Không đụng extension/.

## B5b — Zalo AI + Viết tắt web — ✅ XONG 16/12
Mục tiêu: làm tương tự B5a cho extension-zalo (dropdown `#zai-menu-sel`) và cho trang Viết tắt web (`viettat.html`). Hai extension phải cùng hành vi (parity).

## B6 — App Android Viết tắt — ✅ XONG 15/12 (làm trước B3b; chờ workflow Android biên dịch + thử máy thật)
Mục tiêu: android-viettat: hộp thoại "Mã bốc thăm" (SĐT, ngày mặc định hôm nay, số mã, nút Tạo, nút Copy) mở từ chỗ đang mở hộp thoại CRM (xem `CrmWeb.kt`, `Picker.kt`). Không có Android SDK → dựa workflow "Build Android"/"Check Android VietTat" trên GitHub; tăng versionCode/versionName; cập nhật README-vi.md. Giao cho phiên có công cụ build nếu có.

## B7 — Cuối tháng: in + bốc thăm — B7a (backend) ✅ XONG 16/12: `luckyDraw` (POST, admin) + `luckyDrawHistory` (GET, admin) + sheet "Lịch sử bốc thăm"; B7b (UI trong tab CRM: chọn tháng, in danh sách mã active, nút Bốc thăm, xem lịch sử) ✅ XONG 17/12; B7c (mã `trung` hiển thị đúng ở luckyPublic/luckyview) ✅ XONG 17/12
Mục tiêu: trong tab, mục "Cuối tháng": chọn tháng → danh sách mã `active` (in được: nút Ctrl+P, mỗi mã 1 ô, SĐT che); nút "Bốc thăm" chọn N mã ngẫu nhiên (ghi `trung` + thời điểm + người bốc vào sheet "Lịch sử bốc thăm", không bốc lại mã đã trúng). Chỉ admin. Test: không bốc trùng, chỉ bốc active.

## B8a — Backend tra cứu công khai `luckyPublic` — ✅ XONG 15/12 (GET `?action=luckyPublic&phone=` / `&list=1`; 20 lượt/10 phút khoá chung; test tools/test-lucky-public.js)
Mục tiêu: action GET/POST KHÔNG cần token: `luckyPublic {phone}` (phải đủ ≥9 số) → số mã + từng mã + trạng thái của đúng SĐT đó; `luckyPublic {list:1}` → danh sách khách tham gia: tên, SĐT che 3 số cuối (09xxxxxx***), mã che 5 ký tự cuối (`T12-K*****`), CHỈ mã active. Chặn lạm dụng: giới hạn lần tra theo cache (vd 20 lần/10 phút/ khoá chung), không lộ SĐT/tên đầy đủ ngoài kết quả tra đúng SĐT, không trả lỗi chi tiết. Test kiểm che dữ liệu + giới hạn tần suất + phá thử (bỏ che → đỏ).

## B8b — Trang tra cứu cho khách — ✅ XONG 15/12 (luckyview.html; test tools/test-lucky-view.js; đã thêm vào build-dist + deploy-web)
Mục tiêu: file riêng `luckyview.html` (nhẹ, không nạp JS CRM, giao diện điện thoại) gọi `luckyPublic`: ô nhập SĐT, hiện "Bạn có N mã" và danh sách mã; tab danh sách khách tham gia (đã che). Hướng dẫn Duyên lấy link để gửi khách. Kiểm deploy-web có phục vụ file này.

## B9 — Soát tổng + tài liệu — ⏳ MỘT PHẦN 16/12 (7 test lucky + pos-sync + demo-scope xanh, split-gas khớp, docs/crm-kb/21 đã cập nhật); CÒN: sau B4a→B7 + 3–5 ca đơn thật của Duyên (danh sách ca ở docs/crm-kb/21)
Chạy toàn bộ `tools/test-lucky-*.js` + test liên quan; thử với 3–5 ca đơn thật Duyên đưa (đơn 17h+, tối T7); ghi docs/crm-kb (quy tắc + cách chỉnh luật); cập nhật Project knowledge nếu cần; HANDOFF.
