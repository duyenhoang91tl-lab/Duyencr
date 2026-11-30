# 17 — Đơn các kênh (bảng đơn theo giai đoạn kiểu Base)

Menu 👤 Hồ sơ → **📦 Đơn các kênh** (tab `kenhboard`). Thực thể RIÊNG: không đụng "Đơn CRM", kho, điểm tích luỹ, DT Tổng.

## File
| Web (`js/`, nạp đúng thứ tự) | Việc | Test (`tools/`) |
|---|---|---|
| `100-a-kenh-board.js` | bảng: kênh bên trái, cột giai đoạn, lọc, kéo thả; helper dùng chung `_kn*` | `test-kenh-board-ui.js` |
| `100-b-kenh-create.js` | hộp Tạo nhiệm vụ mới + Sửa đơn (`_knOpenEdit`, chỉ gửi trường đã đổi) | `test-kenh-create-ui.js`, `test-kenh-create-input.js` |
| `100-c-kenh-detail.js` | trang chi tiết: giai đoạn, thông tin, người theo dõi, thời gian | `test-kenh-detail-ui.js` |
| `100-d-kenh-tasks.js` | công việc trong đơn (giao check tiền…) | `test-kenh-tasks-ui.js` |
| `100-e-kenh-comments.js` | thảo luận + dòng hệ thống | `test-kenh-comments-ui.js` |
| `100-f-kenh-files.js` | hình chuyển khoản, tài liệu, ảnh trong bình luận | `test-kenh-files-ui.js` |
| `39-fn-notify.js` | chuông: kind `kenh_task` / `kenh_done` / `kenh_comment` / `kenh_mention`, refType `kenh` | `test-kenh-notify-ui.js` |

Backend: khối `36_CrmStage` cuối `gas_v13.js` (test `test-kenh-gas.js`). Test web chạy cùng server thật trên sheet giả: `tools/kenh-test-world.js`.

## Dữ liệu & action
- Sheet: `Đơn Kênh`, `Đơn Kênh GĐ` (nhật ký giai đoạn), `Đơn Kênh Việc`, `Đơn Kênh BL`.
- Giai đoạn: Tiếp nhận đơn → Tạo đơn POS → Phân loại đơn → Phòng sản xuất → Kho thành phẩm → Đóng hàng → Hoàn thành / Thất bại.
- GET: `kenhBoard`, `kenhOrder`. POST: `kenhSave` (refKey chống trùng), `kenhUpdate`, `kenhMove`, `kenhFollow`, `kenhTaskSave`, `kenhTaskEdit`, `kenhTaskDelete`, `kenhTaskDone`, `kenhComment`, `kenhUpload`, `kenhAttach`. Danh sách kênh cố định: Settings `kenhBanList` (kênh mới gõ ở đơn tự hiện thêm).

## Luật quyền (server quyết, web chỉ ẩn nút theo)
- Xem: admin · người xem được theo phạm vi Đơn CRM (`_crmCanSee_`) · người theo dõi · người được giao việc.
- Sửa / chuyển giai đoạn / giao việc / gắn tệp: admin · người tạo · Sale bán · người còn việc CHƯA xong trong đơn.
- Thất bại bắt buộc lý do; đơn Hoàn thành / Thất bại chỉ admin mở lại.
- Đánh dấu việc xong / mở lại: người được giao, người tạo việc, admin.
- Sửa / xoá việc: người tạo việc, admin. Việc đã xong phải mở lại mới sửa được; xoá là xoá hẳn dòng (lịch sử còn trong bình luận hệ thống). Đổi người được giao → chuông cho người mới. Mã việc = mốc thời gian tạo (không cấp lại mã đã xoá). Riêng việc Check tiền tự động (`kind=money`): không sửa; chỉ admin xoá và chỉ khi còn chờ (đã check thì bấm Bỏ xác nhận trước); khi check xong dùng chuông "kế toán đã check tiền", không gửi `kenh_done`.
- Chuông: việc vừa chuyển sang xong → người giao việc, người tạo đơn, Sale bán, người theo dõi (không báo lại nếu bấm Xong trên việc đã xong, không báo khi mở lại); giao việc → người được giao; bình luận → người tạo, Sale, người theo dõi, người còn việc mở + người được @tag. Không tự báo mình, không báo người không xem được đơn.

## Bẫy
- Tệp lưu ở thư mục Drive `CRM_DonKenh` (đổi bằng Script Property `KENH_FOLDER_ID`), **ai có link thì xem được** (như thư viện ảnh). Tối đa 6MB/tệp, 20 tệp mỗi mục; web thu ảnh lớn còn 1600px. Gỡ tệp khỏi đơn không xoá file trên Drive.
- Server không lọc giao thức link trong bình luận → web chỉ hiện link `http/https`.
- `kenhUpload` chạy ngoài khoá script; `kenhAttach` gộp trong khoá (đừng ghi đè cả mảng bằng `kenhUpdate`).
- Chưa có: xoá bình luận.
