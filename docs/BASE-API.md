# Kết nối CRM với Base (Base.vn) bằng API

> Trạng thái: **hướng dẫn + kế hoạch**. Repo hiện CHƯA có code gọi API Base — dữ liệu Base vào CRM bằng tay (tab "Nhập dữ liệu Base/Pos" → action `importSheetRows` → sheet `DT TỔNG `).
> Mục này ghi rõ phần đã kiểm chứng với tài liệu Base và phần còn phải xác nhận.

## 1. Base có API gì (đã đối chiếu tài liệu chính thức)
- Danh sách API công khai của các app Base: https://help.base.vn/support/solutions/articles/63000258324-base-public-api (Account, Wework, **Workflow**, Request, HRM, Checkin…).
- Workflow (app đang chứa luồng "ĐƠN CÁC KÊNH"): tài liệu https://documenter.getpostman.com/view/1345096/SWE84Hd1
  - Địa chỉ dạng `https://workflow.<domain-công-ty>/extapi/v1/...` (ví dụ đã xác nhận: `job/next`, `job/backward`, `workflow/get`, `workflows/get`).
  - Gọi bằng **POST**, body `application/x-www-form-urlencoded`, bắt buộc có `access_token` (token của app Workflow).
  - Giá trị trường tuỳ biến gửi dạng `custom_<tên-trường>` (ví dụ `custom_gia_tri_don_hang`).
- **Endpoint đã xác nhận qua ảnh Postman (Duyên gửi 18/12/2026)** — tất cả POST, body urlencoded, có `access_token`, host `https://workflow.{{domain}}/extapi/v1/`:
  - `workflows/get` (tuỳ chọn `page_id`) — danh sách luồng.
  - `workflow/stages` (`id` = id luồng, bắt buộc) — các giai đoạn của luồng.
  - **`workflow/jobs`** — **danh sách job của 1 luồng**: `id` (id luồng, bắt buộc), tuỳ chọn `page_id` (phân trang theo id), `stage_id`, `q`, `status` (`active|done|failed|overdue`), `limit` (mặc định 20, tối đa 500), `created_from/created_to`, `deadline_from/deadline_to`, `finish_from/finish_to` (dd/mm/yyyy, cho job done/failed), `updated_from/updated_to`, `created_by`, `assignee`. → dùng `updated_from` để lấy job đổi gần đây.
  - `job/get` (`id`) — thông tin job + luồng, todos, activities, files, giai đoạn.
  - `job/custom.table` (`id`) — job + luồng + giai đoạn + bảng trường tuỳ biến.
  - `job/post/load` (`id`, `last_id`), `job/comment/load` (`hid`, `method`, `position`) — bài đăng / bình luận của job.
  - `job/create`, `job/edit` — GHI dữ liệu thật (trường tuỳ biến gửi dạng `custom_<khoá>`, ngày `custom_<khoá>-date` dd/mm/yyyy, giờ `custom_<khoá>-time` H:i). Chưa dùng.
- **Vẫn chưa biết**: HÌNH DẠNG phản hồi (ảnh không có phần Example Response) → tên trường job/trường tuỳ biến. Cách lấy: web "Kết nối Base" → nút "🧪 Xem mẫu job Base" (action `baseJobsProbe`, chỉ đọc, dữ liệu khách đã che) rồi gửi kết quả cho Claude.

## 1b. TOKEN V2 — PHẢI GỬI BẰNG KEY `access_token_v2` (xác nhận qua tài liệu HDSD Access Token v2 của Base, Duyên gửi 18/12/2026)
- Từ 31/12/2025 Base chỉ cấp token v2; token v1 hết hiệu lực hết Quý II/2026. Token v2 tạo ở https://account.base.vn/tokensv2 (chỉ tài khoản Owner): Thêm token ứng dụng → chọn **Ứng dụng = Workflow**, chọn Phạm vi (scope), Hiển thị → Sao chép API Key.
- Gọi API: body urlencoded phải dùng key **`access_token_v2`** (KHÔNG phải `access_token`). Gửi token v2 vào key `access_token` → Base báo `access_token_invalid_2`.
- Bảng mã lỗi: `access_token_v2_not_found` (api bắt buộc v2 mà không thấy key v2) · `access_token_v2_expired` (vừa hết hạn, trong ~2 phút đầu) · `access_token_v2_invalid_3` (hết hạn từ lúc lưu / đã xoá / token ứng dụng khác / không tồn tại / bị vô hiệu hoá) · `access_token_v2_invalid_1` (rỗng hoặc sai cú pháp) · `access_token_v2_insufficient_scopes` (thiếu phạm vi).
- CRM: `_baseAuthKey_()` = `access_token_v2`; `_baseErrMsg_` dịch các mã trên ra tiếng Việt; `_baseApiClean_` che cả `access_token_v2=…`.

## 1c. ĐÃ XÁC NHẬN TỪ MẪU THẬT (Duyên gửi 18/12/2026, host `workflow.base.vn`, luồng 12747 + 15444)
- 10 luồng: BÁN HÀNG TẠI QUẦY T12.2026 (15444) · TEST QT (14968) · NGUỒN (14529) · **ĐƠN CÁC KÊNH 2025-2026 (12747)** · tri ân KH (12163) · bảo hành (11963) · đơn quà (10812) · đơn theo kênh CŨ (10641) · chi nội bộ (10576) · hoàn tiền/thu mua vàng (10574).
- `workflow/jobs` trả `{code, message, data:null, page, items_per_page, total_items, jobs:[…], workflow:{…}}`. **Khối lượng: 12747 có ~42.824 job, 15444 có ~342 job** → KHÔNG kéo hết mỗi lần; dùng `updated_from`/`created_from` + `limit` (≤500) + `page_id`.
- Job: `id` (→ cột T), `name`, `title`, `content` (HTML ở luồng 15444), `status` (`"0"` đang chạy; `"-10"` + `state` bắt đầu `fa…` = thất bại, nằm ở giai đoạn metatype `fa…`), `state`, `stage_id` + `stage_export{id,name,metatype}` (→ cột G giai đoạn), `since` (**unix giây**, giờ VN = UTC+7 → cột A ngày tạo; vd 1797581299 = 18/12/2026 15:08:19), `finish_at` (unix giây, `"0"` khi chưa xong → cột K), `creator_username` (người tạo, cột B), `username`/`user_id` (người đang được giao, cột C), `followers`, `moves[]` (lịch sử chuyển giai đoạn kèm `stage_start/stage_end`), `stats{notes,posts,files,likes}`, `files[]`, `on_failed{stage_id, failed_reason_id, failed_name, note, since}` (lý do huỷ), `is_archive`, `link`, `system_id`.
- **Mã bộ đếm (cột U)**: `data.counter_code` (vd `984T12/2026`; luồng 15444: `QUAY357T12/2026`). Trong danh sách `workflow/jobs` thì `counter_code` ở gốc job để trống, còn `job/get` có cả hai → ưu tiên `data.counter_code`.
- Trường tuỳ biến `form[]` (`{id,name,type,value[,display]}`): luồng 12747 CHỈ có `kenh_ban` (select, vd "Fb Phạm Thu Hiền" → cột M) và `sale` (select-m, nhiều user phân tách ", " → cột N); luồng 15444 có `tong_gia_tri_don_hang_ko_ship` (int, giá trị thô `"17730000"`, `display` có dấu phẩy → giá trị đơn) và `anh_san_pham` (file). `job/custom.table` trả `custom_table:{}` (rỗng) ở cả hai luồng.
- ⚠ Sản phẩm / phân loại / cọc / giá trị đơn của luồng 12747 KHÔNG có trường riêng → khả năng nằm trong `name`/`title`/`content` (văn bản tự do; `name` trong mẫu bắt đầu bằng `09`/`03` nên có thể là SĐT). Chưa đoán: bản B3a của "Xem mẫu job Base" thêm mục **TÓM TẮT JOB** (che hình dạng: chữ → a/A, số → 9, giữ nhãn + từ khoá mẫu) để biết đúng định dạng rồi mới viết bộ ánh xạ B3.

## 1d. ÁNH XẠ JOB → DÒNG `DT TỔNG ` (B3a, đã code: `baseJobToDtRow_` trong gas_v13.js) — dựa trên mẫu thật luồng **15444** (Duyên gửi 18/12/2026)
- Mẫu 15444: `name` = SĐT (10 số); `title` = `Tổng giá trị đơn hàng (ko ship): 17,730,000 ₫`; `content` = sản phẩm (HTML); `form.tong_gia_tri_don_hang_ko_ship` (int) = giá trị đơn; `status` `"0"` đang chạy / `"10"` xong (+ `state` `done`) / `"-10"` thất bại; job có thể đang `status 0` NHƯNG ở giai đoạn cuối "Done" (vẫn là Đang chạy). `workflow/jobs` đã trả sẵn `form`, `stage_export`, `creator_username`, `username` (không cần gọi `job/get` từng job).
- Bảng ánh xạ (0 = để trống, không đoán): A ← `since` (unix giây → `dd/MM/yyyy HH:mm` giờ VN) · B ← `creator_username` · C ← `username` · D ← `name` nếu là SĐT thuần (chuẩn hoá 84→0) · G ← `stage_export.name` · H ← Thất bại (`-10`/`state fa…`/giai đoạn `fa…`/có `on_failed.failed_name`) | Hoàn thành (`10`/`state done`) | Đang chạy · K ← `finish_at` · M ← form `kenh_ban` (display, rồi value), nếu thiếu thì Settings `baseKenhByFlow` = `{"15444":"tên kênh"}` · N ← form `sale`, nếu thiếu thì `creator_username` (cảnh báo) · O ← `content` (bỏ HTML, ≤500 ký tự, CHƯA tách phân loại/cọc) · R ← form `tong_gia_tri_don_hang_ko_ship`, nếu thiếu thì số sau dấu `:` trong `title` (cảnh báo) · T ← id job · U ← `data.counter_code` rồi `counter_code`. Cột **E, F, I, J, L, P, Q, S** để TRỐNG.
- **Duyên chốt 18/12/2026**: (1) cột B/C ghi **username Base**; (2) cột H dùng **Đang chạy / Hoàn thành / Thất bại**; (3) luồng 15444 là nguồn **"Quầy"** (không ghi "(cửa hàng)") → mặc định `BASE_KENH_DEFAULT_ = {'15444':'Quầy'}` (Settings `baseKenhByFlow` đè được), Sale = người tạo; (4) **đơn quầy 15444 lấy từ POS → KHÔNG ghi từ Base** (`BASE_POS_FLOWS_`, `baseFlowFromPos_`; xem trước ghi "bo qua (lay tu POS)", B3c bỏ qua luồng này). Còn lại cần đọc từ Base: luồng **12747**.
- Chỉ trạng thái **"Thất bại"** loại khỏi doanh số (`EXCLUDED_ORDER_STATUSES_`); các chuỗi "Hoàn thành"/"Đang chạy" là quy ước của B3a, chưa đối chiếu với giá trị đang có ở cột H.
- Action xem trước `baseOrdersPreview` (POST, chỉ duyenht, CHỈ ĐỌC): `{workflowId, days (1–31, mặc định 3), limit (1–100, mặc định 30)}` → gọi `workflow/jobs` với `updated_from`, trả các dòng đã ánh xạ (SĐT che giữa), "cap nhat"/"them moi" theo id có sẵn ở cột T, tổng hợp + cảnh báo. CHƯA ghi sheet.
- Luồng **12747** (ĐƠN CÁC KÊNH) — MẪU THẬT 18/12/2026 (TÓM TẮT JOB) + **Duyên chốt 18/12/2026**: (a) **giá đơn đúng = dòng "Tổng giá trị đơn hàng (ko ship): <số>"** (cột R) — lấy từ form `tong_gia_tri_don_hang_ko_ship` nếu có, không thì từ dòng cùng nhãn trong `title`; KHÔNG dùng `tong_so_tien_can_thanh_toan`, KHÔNG lấy số bất kỳ sau dấu ":" (title còn dòng "Giá trị cọc…: <số>" và SĐT); không có dòng đó → ô R trống + cảnh báo. (b) **SĐT lấy ở "Tên nhiệm vụ"** (= `name` của job): SĐT thuần hoặc dạng "Tên- SĐT" → tách cụm số 0xxxxxxxxx / 84xxxxxxxxx (10 số, cho phép dấu cách . -), số đầu tiên; tách từ tên có chữ thì ghi cảnh báo. Còn lại: `title` là chuỗi ghép tự do, `content` = ghi chú; form: `kenh_ban`→M, `sale`→N (có thể "a, b"), `san_pham_order` (textarea)→O (≤500 ký tự, giữ xuống dòng; không có thì `content`), `phan_loai` (Cọc trước / Thanh toán toàn bộ / Thu COD)→P, `gia_tri_coc_don_hang`→Q, `gia_tri_chenh_cua_don_doi` (có thể âm)→S. Cột **E, F, I, J, L** để trống. Cảnh báo: cọc > tổng khi phân loại KHÁC "Thanh toán toàn bộ" (cùng quy tắc form Tạo đơn kênh); tiền < 10.000đ.

## 2. Lấy access token
Trong Base: vào cài đặt của app Workflow (hoặc Base Account → ứng dụng/API) và tạo token cho app Workflow (tên mục có thể khác theo gói). Token này **cho quyền đọc/sửa job** → coi như mật khẩu:
- KHÔNG dán vào chat, không commit vào GitHub, không ghi vào sheet `Settings` (action `getSetting` đọc được qua link Web App).
- Lưu ở **Apps Script → Project Settings → Script properties**, ví dụ `BASE_WORKFLOW_TOKEN` và `BASE_DOMAIN` (cách Pancake token đang lưu, xem `docs/PANCAKE-INBOX.md`).

## 3. Kiến trúc đề xuất (chiều Base → CRM)
1. Trigger GAS chạy mỗi 10–15 phút: gọi API Base lấy các job đơn mới/đổi trạng thái kể từ lần chạy trước.
2. Đổi mỗi job thành 1 dòng đúng thứ tự cột sheet `DT TỔNG ` (A ngày tạo, B người tạo, C giao cho, D SĐT, G giai đoạn, H trạng thái, K thời gian HT, M kênh bán, N sale bán, O sản phẩm, P phân loại, Q cọc, R giá trị đơn, S chênh lệch, T id, **U mã bộ đếm**).
3. Ghi theo **id job** (cột T): có rồi thì cập nhật dòng, chưa có thì thêm dòng mới → chạy lại không sinh đơn trùng.
4. Ghi nhật ký (số job đọc/ghi/lỗi) vào 1 sheet log để theo dõi; lỗi API thì báo, không ghi nửa chừng.
5. Giữ nút nhập Excel làm phương án dự phòng.

## 4. Chiều CRM → Base (nếu cần)
Base cho chuyển giai đoạn job bằng `job/next` / `job/backward` (cần id job, `mover_username`). Chỉ làm khi có nhu cầu rõ (ví dụ CRM đánh dấu đơn đã giao thì đẩy sang giai đoạn tiếp theo) và phải có xác nhận người dùng trước khi gọi, vì thao tác này sửa dữ liệu thật bên Base.

## 5. API của chính CRM (GAS Web App)
CRM đã có API qua link Web App (GET `?action=...`, POST JSON `{action:...}`): xem bảng action trong `gas/INDEX.md` và `docs/GAS-AUTO-DEPLOY.md`. Muốn hệ thống ngoài đọc báo cáo CRM thì dùng cùng link đó; phần xác thực tài khoản test/demo xem `docs/TAI-KHOAN-TEST.md` và `docs/SECURITY-PLAN.md`.

## Việc cần làm tiếp
- [ ] Bạn gửi: URL + tham số của request "lấy danh sách job" trong Postman Workflow, và 1 ví dụ phản hồi (che SĐT/tên khách).
- [ ] Bạn tạo access token Workflow và lưu vào Script properties (`BASE_WORKFLOW_TOKEN`, `BASE_DOMAIN`).
- [ ] Mình viết `gas/NN_BaseSync.gs` (đọc job → upsert `DT TỔNG ` theo id + trigger + log), test bằng dữ liệu giả rồi bạn chạy thử 1 ngày.


## 1e. Ghi đơn Base vào DT TỔNG (B3c-1)
Action `baseOrdersImport` (POST, chỉ duyenht) = lấy job như `baseOrdersPreview` rồi gọi `doImportSheetRows_('base', rows, dryRun, true)`. Mặc định xem trước; chỉ `dryRun:false` mới ghi. Luồng POS (15444) bị từ chối. Khử trùng theo ID (cột T); ô trống không ghi đè ô cũ; có nhật ký + hoàn tác như nhập file. Một lần gọi tối đa 500 job (chưa phân trang) — kết quả có `truncated` khi còn job chưa lấy.

## 1f. Tự động ghi đơn Base định kỳ (B4)
Đơn Base ghi qua API vào CHÍNH sheet `DT TỔNG ` (cùng nơi nhập tay) nên báo cáo tự đọc — không cần công tắc báo cáo riêng. "Công tắc" của B4 = **trigger định kỳ**, mặc định TẮT. Trigger `baseAutoTick_` chạy mỗi 15 phút: lấy các luồng đơn (Settings `baseImportFlows`, bỏ luồng POS) cho `baseAutoDays` ngày gần nhất (Settings, mặc định 2, 1–7), limit 500/luồng, **ghi thật** (khử trùng theo id cột T; chạy lặp/chồng nhau an toàn); 1 luồng lỗi → không ghi gì. Không ném lỗi ra ngoài; kết quả lần chạy gần nhất lưu ở Script Property `BASE_AUTO_TICK` (đọc/ghi qua action `baseAutoStatus` / `baseAutoTrigger`, chỉ `duyenht`). Người ghi trong Nhật ký nhập = "Tự động (Base)" (hoàn tác như nhập tay). Chạy tay trong Apps Script Editor: `baseAutoCaiTrigger` / `baseAutoGoTrigger` / `baseAutoChayNgay`.

## 1g. Bình luận của job (đã xác nhận hình dạng từ mẫu thật job 3697982, 19/12/2026)
- **Bình luận trên Base = `posts` của `job/post/load`**: `{code, message, data:null, origin:{…job, stats:{notes,posts,files,likes}}, posts:[{id, gid, hid (chuỗi base64), user_id, username, since (unix giây), title, content, stats:{likes, comments}, attachments:[{id,fid,type,name,size,image,url,src,download}], type:'post', metatype}]}`. Mỗi lần trả vài bài mới nhất (mẫu: 2 bài trong khi `stats.posts`=6).
- `job/comment/load` {hid} lấy bình luận con của TỪNG bài (`stats.comments` > 0); `hid` phải là **`hid` của bài đăng**, không phải id todo/job (id todo cho lỗi "Invalid data"). Định dạng phản hồi + giá trị `method`/`position` CHƯA biết.
- `activities` trong `job/get` là nhật ký sự kiện (action, content, data.hid…), không phải nội dung bình luận.
- Phân trang `last_id` CHƯA xác nhận: 🔎 Kiểm tra 1 đơn gọi thử `job/post/load {id, last_id = id bài cuối}` và báo số bài + số bài MỚI. `baseJobPosts` (💬 Xem bình luận) đọc tối đa 5 trang/100 bài, khử trùng theo id, dừng khi không có bài mới (an toàn dù last_id hoạt động kiểu nào).
