# Kế hoạch bảo mật backend (GAS) — trạng thái & việc tiếp theo

Cập nhật 2026-10-11. Nguyên nhân gốc: trước đây `action=users` trả `passHash` cho bất kỳ ai, `saveUsers` không cần xác thực, đăng nhập so hash ngay trên trình duyệt; repo public nên URL GAS + salt ai cũng đọc được.

## Bước 1+2 — ĐÃ LÀM (gas v13.25-auth-session)
- `POST webLogin {username,password}` → server kiểm tra (giới hạn 5 lần sai/10 phút), trả `token` ký HMAC (hết hạn 7 ngày, bí mật `sessSecret` nằm trong Script Properties) + hồ sơ không có hash. Tài khoản role demo nhận thêm `demoToken`.
- `GET action=users`: KHÔNG BAO GIỜ trả `passHash`. Có `token` hợp lệ → thêm perms/saleType/startDate; không token → danh sách rút gọn (username,name,names,team,role,active) cho extension Zalo/Pancake.
- `POST saveUsers` bắt buộc token của admin đang hoạt động (trừ khi sheet Users trống = tạo admin đầu tiên). Hash giữ theo username; đổi mật khẩu qua trường `setPassword` (server tự băm). `passHash` do client gửi bị bỏ qua với tài khoản đã có.
- Client: `doLogin` gọi webLogin; token lưu `ome_sess_token`/`ome_sess_exp`; phiên cũ (không có token) bị buộc đăng nhập lại 1 lần.
- `verifyLogin` (extension Pancake) giữ nguyên hình dạng trả về; salt cũ OME được nâng lên salt mới ngay ở server.

## Bước 3 — ĐÃ LÀM (gas v13.26-auth-log-notoken): ghi log request không token, CHƯA chặn gì
- `doGet`/`doPost` gọi `_ntlNote_(method, action, token, src)` cho 39 action dữ liệu (`NTL_ACTIONS_`: customers, lookup, reminders, tasks, save*, patchOrder, deleteOrder, replaceOrders, setOrderCareCS*, broadcast*...). Tài khoản demo không đi qua log.
- Đếm theo ngày + `method action | src=… | token/NO-TOKEN` ở CacheService (TTL tối đa 6 giờ, không khoá, không ghi sheet → không làm chậm đường lưu của CS; đếm gần đúng khi nhiều request đồng thời; tối đa 200 khoá/ngày; mọi lỗi bị nuốt).
- Xem kết quả: `GET action=ntlReport&adminKey=…` hoặc chạy hàm `xemLogKhongToken` trong Apps Script Editor (xem Execution log). NO-TOKEN xếp trước.
- Nguồn gọi nhận diện qua tham số `src` (mặc định `?`). **Bước 3b — ĐÃ LÀM (2026-10-11):** web client gắn `src=web` + `token` phiên vào MỌI request tới GAS (bọc `fetch` ở `js/06-main-renew-sources.js`; POST chèn khoá bằng nối chuỗi, không parse lại body lớn); extension Zalo gắn `src=zalo` (bọc `fetch` ngay sau `let GAS_URL`), Pancake gắn `src=pancake` (bọc `self.fetch` đầu `pancake-background.js`, chỉ URL script.google.com / *.workers.dev); Worker gắn `src=worker` cho GET chưa có `src` và BỎ `token`/`src` khỏi khoá cache (cache vẫn dùng chung). Chưa chặn gì. Lưu ý: token đang nằm trên query string của GET (để GAS đọc được) — bước 4 nên chuyển các GET nhạy cảm sang POST hoặc xác thực ở Worker. Request trúng cache Worker không tới GAS nên không vào log (log đếm thiếu một phần).
**Sau 1–2 ngày:** xem `ntlReport` (hoặc chạy `xemLogKhongToken`): web phải toàn `token`; nếu còn `NO-TOKEN` với `src=web` → có đường gọi chưa đi qua `fetch` bọc (vd `<img>`/`navigator.sendBeacon`); `src=zalo`/`pancake` NO-TOKEN là bình thường tới khi xong cơ chế xác thực extension (bước 4).
Test: `node tools/test-cloudflare-worker.js`, `node tools/test-ntl.js`.

## Bước 4a — ĐÃ LÀM (gas v13.27-auth-extkey-log): khoá API riêng cho extension, CHỈ GHI LOG
- Mỗi extension 1 khoá (`zalo`, `pancake`) trong Script Properties (`extApiKeys`) — KHÔNG để trong sheet Settings, KHÔNG để trong code (repo public).
- **Lấy/đổi khoá:** chạy `xemKhoaExtension` (tự sinh nếu chưa có), `doiKhoaZalo`, `doiKhoaPancake` trong Apps Script Editor → xem Execution log. Dán khoá vào trang Cài đặt của đúng extension, ô "Khóa truy cập CRM" (lưu `chrome.storage.local['ome_ext_key']`, không đồng bộ).
- Extension gửi khoá qua tham số **`ek`** (GET) / trường **`"ek"`** (POST). Không dùng tên `key` vì `getSetting&key=` / `setSetting.key` đã dùng.
- `ntlReport` giờ có nhãn: `token` (web) | `key-zalo` / `key-pancake` (khoá đúng — tin vào KHOÁ chứ không tin `src` tự khai) | `NO-TOKEN(key-sai)` | `NO-TOKEN`; thêm `keyTotal`. Worker bỏ `ek` khỏi khoá cache.
- Test: `node tools/test-ntl.js` (case khoá), `node tools/test-cloudflare-worker.js`.

## Bước 4b — ĐÃ VIẾT CODE (gas v13.28-auth-enforce-switch), MẶC ĐỊNH TẮT
Deploy lên không đổi hành vi nào. Bật chặn bằng công tắc theo nguồn (`web`, `zalo`, `pancake`, `other` = src lạ/thiếu/worker), chạy trong Apps Script Editor (xem Execution log): `xemTrangThaiChan`, `batChanWeb`/`tatChanWeb`, `batChanZalo`/`tatChanZalo`, `batChanPancake`/`tatChanPancake`, `batChanKhac`/`tatChanKhac`. Công tắc lưu Script Properties (`enforceModes`), có hiệu lực ≤20 giây, KHÔNG cần deploy lại để bật/tắt.
- **Phạm vi:** 42 action dữ liệu trong `NTL_ACTIONS_`. Request được qua nếu (a) token phiên web hợp lệ, hoặc (b) khoá extension hợp lệ VÀ action nằm trong `EXT_ALLOWED_` của extension đó (Zalo: addCareLead, broadcastMark, customers, deleteDuplicateOrders, lookup, reminders, saveSingle, syncZaloFriendStatus; Pancake: addCareLead, customers, donOrdersByPhone, lookup, reminders, saveSingle, toggleAssignDone — rút từ code extension, `tools/test-enforce.js` tự đối chiếu), hoặc (c) công tắc của nguồn đó đang tắt.
- **Worker (đường vòng qua cache):** nếu đặt Secret `SESS_SECRET` (= kết quả hàm `xemBiMatPhien` trong GAS) thì Worker chỉ phục vụ/ghi cache cho request có token phiên hợp lệ; còn lại chuyển thẳng GAS (`x-crm-cache: BYPASS:no-valid-token`) để GAS quyết định. KHÔNG đặt `SESS_SECRET` = Worker hoạt động như cũ. Nếu bật chặn ở GAS mà quên đặt `SESS_SECRET` thì ai gọi qua Worker vẫn đọc được dữ liệu đã cache → phải đặt trước khi bật `web`.
- **Web:** token hết hạn (7 ngày) → `fetch` bọc xoá token và hiện màn hình đăng nhập.
- **Thứ tự bật gợi ý (mỗi bước theo dõi `ntlReport` + hỏi CS vài giờ; lỗi → chạy `tatChan...` tương ứng):**
  1. Điều kiện: đã dán khoá vào MỌI máy CS; log ≥2 ngày làm việc không còn `NO-TOKEN` cho `src=zalo|pancake` và `src=web`; đã đặt `SESS_SECRET` trên Worker.
  2. Thử trên 1 máy (cửa sổ ẩn danh, đăng nhập mới) rồi `batChanWeb` → tải CRM, lọc, lưu chăm sóc, tạo/xoá đơn thử.
  3. `batChanZalo`, `batChanPancake` → mở từng extension: tra khách, lưu chăm sóc, nhắc hẹn.
  4. `batChanKhac` CUỐI CÙNG — đây mới là bước chặn kẻ giả `src`; trước đó ai khai `src` của nguồn chưa bật vẫn qua được.
- **Điểm có thể gãy (kiểm tra khi thử):** request web gọi dữ liệu TRƯỚC khi đăng nhập (nếu có sẽ bị chặn và hiện lỗi); máy CS chưa dán khoá/chưa reload extension; extension gọi action chưa có trong `EXT_ALLOWED_` (báo `FORBIDDEN` kèm tên action → thêm vào `EXT_ALLOWED_`).
- Test: `node tools/test-enforce.js`, `node tools/test-ntl.js`, `node tools/test-cloudflare-worker.js`.

## Bước 4c — CHƯA LÀM (các lỗ hổng còn lại sau 4b)
- Token hợp lệ = MỌI vai trò gọi được MỌI action đã theo dõi (CS vẫn xoá đơn / ghi đè đơn được nếu gọi thẳng API). Cần gắn vai trò vào token (`r`) và bảng "action → vai trò được phép", sau khi xác nhận với client từng nút ai được dùng.
- Dữ liệu khách chưa lọc theo CS ở server: CS có token vẫn lấy được toàn bộ `customers`/`lookup` bằng cách gọi API trực tiếp (hiện chỉ lọc ở `_inUserScope` phía trình duyệt).
- Các action KHÔNG nằm trong `NTL_ACTIONS_` vẫn mở: `assign` (GET), `setSetting`/`getSetting` khoá thường, `saveCannedResponse`, `saveMessageTemplate`, `deleteMessageTemplate`, `saveAIContext`, `csStats`, `findDuplicateOrders`, `addZaloNick`... Cần rà từng cái rồi thêm vào `NTL_ACTIONS_` (+ `EXT_ALLOWED_` nếu extension dùng).
- Token nằm trên query string của GET (Apps Script không đọc được header) → lộ trong log/lịch sử; cân nhắc chuyển action nhạy cảm sang POST. Token hợp lệ chỉ kiểm HMAC, không đọc sheet nên tài khoản bị khoá vẫn dùng được token cũ tới hết hạn (≤7 ngày); đổi `sessSecret` trong Script Properties = đăng xuất toàn bộ.
- Khoá extension dùng chung cả extension: lộ khoá = ai cũng gọi được các action cho phép → `doiKhoaZalo`/`doiKhoaPancake` rồi phát khoá mới; nếu cần biết CS nào gọi → khoá riêng từng CS.
- **Mã bốc thăm không cần khoá (17/12/2026)**: `luckyCreate` nhận request `src=pancake|zalo` KHÔNG token/khoá nếu tên CS gửi (`userName`/`saleName`) khớp 1 tài khoản CRM đang hoạt động (`_luckyExtNoKey_`); không cấp quyền admin (`force` vẫn chỉ admin). Rủi ro còn lại: ai biết tên 1 CS đang hoạt động đều tạo được mã bốc thăm (chỉ ghi sheet \"Mã bốc thăm\", có chống trùng theo SĐT+ngày). Muốn đóng lại: Settings `luckyRequireKey` = `1` (bắt buộc token hoặc khoá extension như cũ).

## Việc thủ công sau mỗi lần sửa
Deploy lại GAS (dán `gas_v13.js` hoặc nút "Đồng bộ mã GAS mới nhất", rồi Deploy → New version) — nếu GAS cũ thì đăng nhập web báo "Máy chủ chưa hỗ trợ đăng nhập mới". Nên đổi mật khẩu các tài khoản yếu (hash cũ đã từng công khai) và cân nhắc để repo private.

## Buoc 4c-1 - LAM (gas v13.46-owner-gate, 2026-10-13): CHI CHU SO HUU moi duoc SUA/XOA don
- Nguyen nhan goc: token hop le = moi vai tro goi duoc moi action nen CS goi thang API van xoa/sua duoc don du UI da an nut. Them `_ownerGate_` (doGet + doPost, sau `_enforceCheck_`/`_featureGate_`) chan `OWNER_ONLY_ACTIONS_` = patchOrder, deleteOrder, deleteDuplicateOrders, replaceOrders, importSheetRows, dedupeCare voi token cua nguoi KHONG phai chu so huu (tra `FORBIDDEN`).
- Chu so huu: Script Properties `ownerUsers` (mang username). Chay `datChuSoHuu("ten_dang_nhap")` (them), `xoaChuSoHuu`, `xemChuSoHuu` trong Apps Script Editor. CHUA cai -> du phong = moi tai khoan role admin (khong doi hanh vi cu, an toan khi deploy).
- Chi chan khi co token hop le; thieu/het han token do cong tac 4b xu ly. Khoa extension (`ek`) KHONG qua gate nay.
- Test: `node tools/test-roles.js` (phan 4c-1).

## Viec tiep (4c-2, 4c-3) - CHUA LAM
- [ ] **Quyet dinh can xac nhan:** extension Zalo dang goi `deleteDuplicateOrders` (zalo-content.js:1057, 1361) bang khoa `ek` va `EXT_ALLOWED_.zalo` cho phep -> CS van xoa don trung duoc qua extension. Neu muon chi Duyent xoa: bo `deleteDuplicateOrders` khoi `EXT_ALLOWED_.zalo` + an nut trong extension (can reload extension).
- [~] 4c-2: (4c-2a LAM, xem duoi) loc `customers`/`lookup`/`donOrdersByPhone`/`reminders` THEO CS o server (CS chi nhan khach cua minh theo logic `_inUserScope` o js/08-fn-invalidatefiltercache.js: careCS, assign, hoac CS phu trach don o.cs; ai co quyen khac thi theo vai tro/bo phan). Luu y Worker cache: action nay phai khoa cache theo user (them vao `GATED_ACTIONS` o cloudflare/worker.mjs).
- [~] 4c-3: (PHAN LON LAM, xem 'Buoc 4c-3') dua cac action dang mo vao kiem soat: assign (GET), setSetting/getSetting khoa thuong, saveCannedResponse, saveMessageTemplate, deleteMessageTemplate, saveAIContext, csStats, findDuplicateOrders, addZaloNick.
- [ ] Sau khi xong: bat cong tac chan 4b theo thu tu trong "Buoc 4b" (can bat thi 4c-1 moi het ke ho khi gui khong token).

## Buoc 4c-2a - LAM (gas v13.47-scope-gate, 2026-10-14): pham vi khach theo CS cho tra cuu TUNG SDT
- Nguyen nhan goc: web chi loc "khach cua toi" o client (`_inUserScope`); token hop le goi thang `?action=lookup|donOrdersByPhone|cskhDetail&phone=` lay duoc ho so BAT KY khach nao.
- `_scopeGate_` (doGet, sau `_ownerGate_`) + `_scopeVerdict_`: CS/manager thuoc pham vi neu ten minh nam trong CareData.cs, "Sale ban" cua don (DT TONG), sale trong du lieu don, careLeads.cs, hoac AssignData. admin + viewer/ceo/... khong gioi han; **leader chua kiem o server** (can team) -> cho qua. Chi chay khi co token hop le (extension dung `ek` -> KHONG qua gate nay).
- Cong tac Script Properties `scopeMode`: `off` (mac dinh) | `log` (chi dem, khong chan) | `enforce`. Editor: `datPhamVi('log')`, `xemPhamVi`, `xemLogPhamVi` (dem theo user|action|in/OUT/unchecked + mau SDT da che).
- **Quy trinh bat:** `datPhamVi('log')` -> sau 2-3 ngay lam viec xem `xemLogPhamVi`: neu dong `... | OUT` chi la nguoi dang xem khach khong cua ho (khong phai CS hop le bi loai nham) -> `datPhamVi('enforce')`. Loi thi `datPhamVi('off')` co hieu luc ngay, KHONG can deploy.
- Worker KHONG cache lookup/donOrdersByPhone/cskhDetail (khong nam trong TTL_SEC) -> khong lo cache chia se.
- Test: `node tools/test-roles.js` (phan 4c-2a).

## Viec tiep sau 4c-2a - CHUA LAM
- [x] (LAM, xem 'Buoc 4c-2b') 4c-2b: `customers` (tra ca danh sach, Worker cache 15s DUNG CHUNG giua moi nguoi -> phai them `customers` vao `GATED_ACTIONS`/khoa cache theo user truoc khi loc), `reminders`, `orders`. Can quy tac leader (team) o server.
- [ ] Leader o server: doc `teams` (`readTeams_`) de kiem tra thanh vien team.

## Buoc 4c-2b - LAM (gas v13.48-scope-list, 2026-10-14): loc DANH SACH theo pham vi
- Nguyen nhan goc: 4c-2a moi chan tra cuu tung SDT; `customers`/`orders`/`careLeads`/`reminders` van tra CA DANH SACH cho moi token (client loc sau).
- `_scopeListServe_` (doGet, sau `_scopeGate_`): chay doGetCore_ roi loc mang du lieu (customers.rows, orders.orders, careLeads.rows, reminders.reminders) theo tap SDT thuoc pham vi (`_scopePhoneSet_`, cache 60s/nguoi; nguon: CareData.cs, Sale ban cua don, du lieu don, careLeads, AssignData). Dung chung cong tac `scopeMode` (off|log|enforce). `log` = ghi dem "LIST would-filter N/M" va tra nguyen ven.
- LEADER da duoc ho tro o server: pham vi = ten leader + thanh vien team (teams.leader/members, hoac team trung user.team); khong tim thay team -> chi ten minh. (4c-2a van de leader 'unchecked' cho tra cuu tung SDT - xem viec tiep.)
- Worker: `customers`, `orders`, `careLeads` vao GATED_ACTIONS -> cache khoa theo user (can SESS_SECRET; khong co thi khong cache). Neu khong khoa, ban cache cua admin se bi CS lay duoc. Test Worker doi sang action chung `cskhDuyenLite`.
- Gioi han con lai: (1) extension dung khoa `ek` (khong token) van lay toan bo; (2) `cskhDuyenLite`/`cskhDuyen`, `donSaleByPhone`, `searchOrder`... chua loc; (3) payload `customers?since=` (delta) loc cung kieu `rows`.
- Test: `node tools/test-roles.js` (4c-2b), `node tools/test-cloudflare-worker.js`.
- **Bat:** giu `scopeMode=log` vai ngay -> `xemLogPhamVi` xem dong `LIST would-filter` va `OUT`; kiem tra CS hop le khong bi mat khach (so khach "would-filter" ~ so khach khong thuoc ho) -> `datPhamVi('enforce')`. Loi -> `datPhamVi('off')` hieu luc ngay.

## Viec tiep sau 4c-2b - CHUA LAM
- [x] 4c-2c (LAM, xem duoi): leader cho tra cuu tung SDT; loc `cskhDuyenLite`/`cskhDuyen`/`searchOrder`. (`donSaleByPhone` KHONG phai action server - chi la bien client.)
- [ ] 4c-3: action dang mo (assign GET, setSetting/getSetting khoa thuong, saveCannedResponse, saveMessageTemplate, deleteMessageTemplate, saveAIContext, csStats, findDuplicateOrders, addZaloNick).
- [ ] Extension ek: quyet dinh co bo deleteDuplicateOrders khoi EXT_ALLOWED_.zalo khong; xem xet gan khoa ek theo nguoi.

## Buoc 4c-2c - LAM (gas v13.49-scope-cskh, 2026-10-14)
- Nguyen nhan goc: leader o 4c-2a bi de 'unchecked' (cho qua) nen leader van tra cuu duoc khach cua team khac; cskhDuyenLite/cskhDuyen/searchOrder tra du lieu khach (kem SDT) ma khong loc.
- `_scopeVerdict_` dung chung `_scopeAllowedNames_` cho CS/manager/leader (leader = ten minh + thanh vien team, hoac team trung user.team). Them cskhDuyenLite, cskhDuyen (mang `rows`) va searchOrder (mang `results`) vao `SCOPE_LIST_ACTIONS_` (`SCOPE_LIST_KEY_` ghi ten mang).
- Worker: `cskhDuyenLite` (cache chung 15s) vao `GATED_ACTIONS` de khoa theo user. Test Worker: phan cache chung tam go `cskhDuyenLite` khoi danh sach roi khoi phuc de test rieng.
- Con ho: `noPhone`/`noPhoneSample` cua cskhDuyen* (dong khong co SDT) van tra nguyen; extension `ek` van thay het.
- Bat/tat van la `scopeMode` (off|log|enforce) nhu 4c-2a/2b; khong can doi quy trinh.

## Buoc 4c-3 - LAM (2026-10-14): cau hinh cau truc, mau follow-up, mau chuan, extension Zalo
Quy tac Duyen chot: (1) doi team/nhom sale/cay trang thai cham soc: admin + leader + manager; trang thai cua TUNG KHACH van do CS doi (saveSingle). (2) CS tu sua mau cua minh, xem kho mau chung; chon mau chuan: CHI admin. (3) Extension Zalo khong con xoa don.
- `_cfgGate_` (doPost, sau `_ownerGate_`): `CFG_ACTIONS_` = saveTeams, saveMktTeams, saveSaleGroups, saveCareStatus -> chi `CFG_ROLES_` = admin/leader/manager (CS goi thang -> FORBIDDEN). Nguyen nhan goc: token hop le goi duoc moi action ghi cau hinh dung chung.
- `saveFollowUpTemplates_(list, user)`: nguyen nhan goc = ham `clearContents` ca sheet roi ghi lai theo payload nen 1 CS gui danh sach la xoa/ghi de mau cua TAT CA. Nay: admin (hoac khong token) ghi de nhu cu; nguoi khac -> `_fuMergeForUser_` giu nguyen moi dong cua nguoi khac va dong chung (cs rong), chi thay cac dong cs = ten/username/names cua minh.
- `MSG_TPL_APPROVER_ROLES_` = ['admin'] (bo 'manager'): chi admin duyet/sua/xoa mau chuan (kho mau chung `saveMessageTemplate_`/`deleteMessageTemplate_`/`approveMessageTemplate_`). CS tao -> pending, chi sua/xoa mau pending cua minh (da co san). **Manager mat quyen duyet** - day la thay doi hanh vi co chu y.
- Extension Zalo: go han code xoa don (`zaiCheckDuplicates_`, `_zaiDeleteOneOrder_` chi con stub, an nut kiem tra don trung + nut x tung don) + bo `deleteDuplicateOrders` khoi `EXT_ALLOWED_.zalo`. **Can reload extension Zalo AI trong chrome://extensions.** Test: `tools/test-zalo-no-delete.js`.
- Test: test-roles (4c-3), test-enforce, test-msgtpl (cap nhat theo admin-only), test-zalo-no-delete. Con ho: `ek` van doc duoc nhieu du lieu (xem 4c-2); `saveAudit`, `setSetting` khoa thuong, `saveAIContext`, `addZaloNick`, `csStats`, `assign`, `findDuplicateOrders` chua co luat vai tro (chua ro ai duoc dung).
- Luu y: 2 test `test-staff-profile-ui`, `test-supabase-read` hong san tren main (khong lien quan).

## Buoc 4c-3b - LAM (2026-10-14): rasoat not cac action con mo
- `findDuplicateOrders` (quet don trung; chi menu "Don trung" co co `admin:true` o js/29-sidenav.js, extension da go) vao `OWNER_ONLY_ACTIONS_` cung `deleteDuplicateOrders`.
- Da xem va CHU Y KHONG CHAN: `csStats` (khong phai action server, chi la ham tinh phia client), `saveAudit` (client ghi nhat ky thay doi cua MOI nguoi), `saveAIContext` (extension CS luu mau cau AI da sua), `addZaloNick` (server tu MERGE, khong ghi de nick nguoi khac), `setSetting` (key nhay cam da bat `adminKey`). `assign` (GET): khong loc vi client can toan bo bang chia de tinh `_heldBy`; xem lai neu doi logic.
- Chuoi bao mat 4c-1..4c-3 xong; con viec VAN HANH: `datChuSoHuu`, `datPhamVi('log')` -> xem `xemLogPhamVi` -> `datPhamVi('enforce')`; bat cong tac chan 4b (batChanWeb/Zalo/Pancake/Khac) theo thu tu.

