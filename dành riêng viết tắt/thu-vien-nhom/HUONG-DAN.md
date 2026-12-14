# Thư viện viết tắt cho đội nhóm (app Viết Tắt bản CH Play)

Trưởng nhóm soạn trong 1 Google Sheet, cả nhóm tải về app. Miễn phí, dữ liệu nằm trong Google của trưởng nhóm.

## Trưởng nhóm làm 1 lần (nên dùng máy tính)
1. Vào sheets.google.com → tạo trang tính mới, đặt tên "Thư viện viết tắt".
2. Menu **Tiện ích mở rộng → Apps Script**. Xoá chữ có sẵn, dán toàn bộ file `Code.gs`, bấm **Lưu**.
3. Chọn hàm **caiDat** → **Chạy** → cho phép quyền (nếu báo "chưa được xác minh": Nâng cao → Chuyển đến dự án). Mở **Nhật ký thực thi**, chép **mã đội nhóm**.
4. **Triển khai → Triển khai mới → Ứng dụng web**: *Thực thi với tư cách* = **Tôi**, *Người có quyền truy cập* = **Bất kỳ ai** → **Triển khai** → chép link (đuôi `/exec`).
5. Link gửi nhân viên = `link/exec?key=MÃ` (dán mã vào sau `?key=`).

## Soạn nội dung (trang `thu_vien`)
| Cột | Ghi gì |
|---|---|
| viet_tat | chữ gõ tắt (bắt buộc) |
| tu_khoa | từ khoá gợi ý, cách nhau dấu phẩy |
| noi_dung | tin nhắn; `{tên}` = tên khách |
| thu_muc | tên thư mục |
| anh / ghi_am | link Google Drive của tệp (nhiều link: xuống dòng trong ô, Alt+Enter) |
| rieng_cho | để trống = cả nhóm; ghi tên = chỉ máy đặt đúng tên đó |

Nhiều dòng cùng `viet_tat` + `thu_muc` = một mục có nhiều lựa chọn. Ảnh không cần chia sẻ công khai, chỉ cần tài khoản trưởng nhóm mở được.

## Mỗi nhân viên
Mở app → **⋮ → Kết nối máy chủ** → dán link vào **Địa chỉ đồng bộ**, nhập tên, để trống ô trang web → **Lưu**.
Khi trưởng nhóm sửa Sheet: nhân viên bấm **⋮ → ☁ Cập nhật** (mở lại app cũng tự cập nhật).

## Lưu ý
- Ai có link là đọc được thư viện. Có người nghỉ: chạy hàm **doiMa**, gửi link mới.
- `rieng_cho` chỉ để lọc cho gọn, **không phải bảo mật** (ai cũng có thể đặt tên giống).
- Nhân viên sửa mục trên máy mình thì không ảnh hưởng người khác. **Combo** chưa chia sẻ qua thư viện này.
- Sửa `Code.gs` sau này: **Triển khai → Quản lý triển khai → ✎ → Phiên bản mới** (giữ nguyên link).
