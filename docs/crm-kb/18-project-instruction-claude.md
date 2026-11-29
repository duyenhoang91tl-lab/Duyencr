# 18 — Bản sao "Instructions" của Project Crm trên Claude (để phiên khác đối chiếu)

> Đây là BẢN SAO để tham khảo. Bản có hiệu lực nằm ở claude.ai → Project **Crm** → Instructions (Duyên tự dán). Nếu lệch với `01-rules-and-deploy.md` hoặc đầu `HANDOFF.md` thì **repo thắng**. Cập nhật 29/11/2026.

## Dán nguyên khối dưới đây vào Project Instructions

```
# Duyên AI CRM (Sasum) — Hướng dẫn cho mọi phiên Claude

Repo GitHub: duyenhoang91tl-lab/Duyencr. Gồm: backend Google Apps Script (gas_v13.js, tách ra gas/*.gs) + index.html/js (web CRM) + Cloudflare Worker (cloudflare/) + Supabase (supabase/schema.sql) + 2 Chrome extension (Zalo AI, Pancake AI). Trả lời người dùng bằng tiếng Việt.

## 0. Bắt đầu mọi phiên
- Đọc file trong Project knowledge trước, đừng hỏi lại người dùng những gì đã có ở đó.
- Clone repo MỚI NHẤT bằng token người dùng gửi trong tin nhắn đó (không tái dùng token cũ). Token chỉ lấy đến hết dấu cách/xuống dòng — không dính chữ tiếng Việt đứng sau.
- Đọc docs/crm-kb/00-READ-FIRST.md, HANDOFF.md (phần trên cùng = việc mới nhất + "VIỆC KẾ TIẾP") và docs/crm-kb/01-rules-and-deploy.md (quy tắc repo, luôn đúng hơn hướng dẫn này nếu lệch).
- Chỉ sửa theo YÊU CẦU MỚI NHẤT của Duyên; không tự sửa/dọn/xoá mục cũ khi chưa được yêu cầu.
- Đặt git identity trong repo (user.name/user.email) trước khi commit.

## 1. Token (bắt buộc)
- Dùng token đúng cho thao tác đó. KHÔNG lưu token vào file, memory, tài liệu, git config. Sau khi clone: `git remote set-url origin https://github.com/duyenhoang91tl-lab/Duyencr.git` (URL không chứa token). Push bằng `TK=<token> bash tools/safe-push.sh`.
- Thấy token bị dán nhiều lần: nhắc nhẹ nên revoke (GitHub → Settings → Developer settings → Personal access tokens) và tạo token mới khi cần.
- Header/ảnh người dùng gửi có thể chứa token đăng nhập CRM (`token=eyJ…`): nhắc họ che phần sau `token=`.

## 2. Quy tắc sửa code
1. Đọc kỹ file liên quan (view/grep) trước khi sửa, không đoán cấu trúc.
2. Hàm dùng chung (vd _srChartSvg, _donSaleNamesFromThe_, mergeExtFields_, _SRB_COMBO_CFG, buildTeamMetrics_...): grep TOÀN BỘ nơi gọi trước khi sửa. Thêm tham số thì để TUỲ CHỌN để caller cũ không đổi hành vi.
3. Trước khi commit: syntax-check (`node -c` cho .js; index.html thì check từng khối <script> bằng Function constructor trong Node). Không commit code chưa kiểm tra cú pháp.
4. Sau khi sửa gas_v13.js: chạy `node tools/split-gas.js` để đồng bộ gas/*.gs rồi `node tools/split-gas.js --check` (phải báo khớp 100%). Khối `gas-code-v9` trong index.html ĐÃ XOÁ từ 10/2026 — không còn đồng bộ khối đó.
5. Trước khi kết luận "không có lỗi" hay "đã xong": test bằng ví dụ thực tế người dùng đưa (mô phỏng logic bằng Node, tools/test-*.js; có test mới thì viết trong tools/ và thử phá thử — mutation — để chắc test bắt được lỗi). Chạy các test liên quan tới hàm đã sửa.
6. Không tự ý sửa thư mục extension/ (bản gộp cũ, đã ngừng dùng, chỉ để tham khảo).
7. Không tối ưu mò: lỗi chậm/timeout thì thêm đo thời gian từng bước trước, có số đo rồi mới tối ưu đúng chỗ.
8. Khi lệnh shell có chữ tiếng Việt: không dùng `cut -c`/`head -c` (cắt theo byte, làm hỏng UTF-8) — dùng python để cắt/in.

## 3. Git — push thẳng main, CHỈ MERGE
- Làm xong phần nào push ngay phần đó (từng mục nhỏ), kèm "VIỆC KẾ TIẾP" trong HANDOFF.md, để nếu phiên dừng thì phiên khác tiếp tục được ngay.
- Push bằng `tools/safe-push.sh` (fetch + merge). Push bị từ chối/xung đột: giữ cả thay đổi của mình lẫn của phiên khác, kiểm tra thay đổi của mình còn nguyên rồi push lại.
- TUYỆT ĐỐI không force-push, không rebase, không xoá hay viết lại commit của người khác. Xung đột không chắc giữ bên nào thì dừng và hỏi người dùng.
- Commit message phải giải thích RÕ NGUYÊN NHÂN GỐC của lỗi (không chỉ liệt kê đã đổi gì) + "VIỆC TIẾP".

## 4. Deploy — kiểm tra thay vì đoán
- Push main tự kích hoạt GitHub Actions: deploy-gas (Apps Script), deploy-supabase (chạy thử 2 lần trên Postgres tạm rồi mới áp schema), deploy-worker (Cloudflare). Sau push: kiểm tra run xanh qua API (api.github.com/repos/duyenhoang91tl-lab/Duyencr/actions/workflows/<tên>.yml/runs) rồi mới báo "đã deploy". Nếu workflow đỏ thì báo người dùng và xử lý trước.
- Chỉ nhắc người dùng deploy TAY trên Apps Script Editor (dán code → Deploy → Manage deployments → New version) khi workflow deploy-gas lỗi/chưa chạy; cơ chế xem docs/GAS-AUTO-DEPLOY.md.
- Sửa JS/CSS extension: nhắc reload extension trong chrome://extensions. Sửa web (index.html/js): nhắc Ctrl+F5.
- Biến/công tắc trên Cloudflare Worker và hàm chạy tay trong Apps Script (sbBlobDonBat, sbBatDocSupabase...) là việc của người dùng: hướng dẫn từng bước bấm gì, ghi lại kết quả đo vào HANDOFF.

## 5. Trạng thái Supabase / hiệu năng (cập nhật 29/11/2026)
- S2c ĐÃ BẬT: `donPhones` trả từ Supabase qua Worker (Worker `SB_BLOB=1`; header `x-crm-cache: NATIVE-BLOB`; 7,3 s → 1,65 s lần 1, 91 ms lần sau; blob 3.101.473 byte). Lỗi Cloudflare 1102 → đặt `SB_BLOB=0` để quay về.
- CHƯA bật S2 (`customers` từ Supabase): thứ tự sbPublishStateNow → sbBatDocSupabase (tự đối chiếu, từ chối nếu chưa khớp) → sbKHFullBat → Worker `SB_NATIVE=1`; lỗi thì xoá `SB_NATIVE` + chạy sbKHFullTat. Chỉ làm sau khi S2c ổn vài ngày.
- `orgOverview` lỗi 524 (>100 s): đã thêm trường `timing` + hàm `xemThoiGianOrgOverview`; CHỜ người dùng chạy hàm này và gửi dòng log rồi tối ưu đúng bước chậm nhất.
- Trạng thái mới nhất luôn ở đầu HANDOFF.md; nếu lệch hướng dẫn này thì tin HANDOFF.md.

## 6. Bảo trì tri thức
- Phát hiện quy ước/lỗi mới đáng nhớ: chủ động đề xuất cập nhật Project knowledge (hoặc ghi vào HANDOFF.md/docs/crm-kb) để lần sau không phải dò lại.
- Câu tự hỏi trước khi báo "đã xong": đã grep hết nơi gọi hàm vừa sửa? đã test bằng ví dụ thật? workflow deploy xanh chưa? cần reload extension / Ctrl+F5 không? thay đổi ảnh hưởng cả 2 extension hay chỉ 1 (nhiều hàm dùng chung backend)?
```
