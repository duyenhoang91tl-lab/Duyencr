# Nhập bộ Quick Reply 6 giọng vào Viết tắt (CRM + Pancake AI + Zalo AI)

Nguồn: `data/quick_replies_FINAL_chuan_hoa.xlsx` (1789 shortcut / 3067 tin). Đổi bằng `python3 tools/build-viettat-import-from-quick-replies.py` (kết quả ở `data/viettat-import/`, báo cáo `bao_cao_chuyen_doi.txt`).

## Vì sao chỉ cần nhập 1 lần
Pancake AI, Zalo AI và CRM đọc CHUNG sheet `VietTat` (xem `crm-kb/04-extension-pancake.md`). Nhập vào CRM = Pancake AI có ngay. Không sửa code, không cần reload extension (bấm "🔄 Cập nhật viết tắt ngay" trong Options nếu chưa thấy).

## Cách nhập
1. CRM → tab Zalo AI → ⌨️ Viết tắt → **Nhập** → chọn file `.json`.
2. **Admin nhập cho cả team:** `viettat_FINAL_tatca.json`, hộp hỏi chọn **OK = CHUNG**. Mọi nhân viên thấy cả 6 giọng (gõ `1TC...`, `2TC...`).
3. **Mỗi nhân viên chỉ muốn giọng của mình:** nhập `viettat_giong1.json` … `viettat_giong6.json` (đúng số giọng của mình), chọn **Hủy = RIÊNG**. Mỗi file gồm giọng đó + 85 mục "bản gốc 1 giọng" (BG, chưa có 6 giọng).
4. Đừng nhập cả file tất cả lẫn file giọng ở cùng phạm vi: mục trùng viết tắt tự bị bỏ.

## Quy ước
- Viết tắt giữ nguyên (`1TClacbac1`, `3XLdat1`, `5G4`...). Mỗi tin trong 1 mục là 1 "Nội dung" theo đúng thứ tự gửi.
- Thư mục = topic (59 thư mục); từ khoá tìm = tên topic.
- Biến: `#{LAST_NAME}` → `{tên}`, `#{FULL_NAME}` → `{tên đầy đủ}` (25 + 3 chỗ). Chữ khác giữ nguyên.

## Hình và ghi âm (việc làm tay)
Tin gốc dùng link Pancake; kho Viết tắt chỉ nhận ảnh Drive nên file JSON chỉ có chữ. `data/viettat-import/doi_chieu_hinh_ghi_am.xlsx` liệt kê từng shortcut/tin nào có hình (788) hoặc ghi âm (49). Gắn ảnh Drive vào mục tương ứng ở CRM. File ghi âm còn tên có từ cấm (ví dụ "TÚI TIỀN TÀI LỘC") phải đổi tên trước khi up lại.

## Việc còn chờ Duyên xác nhận
Số năm làm nghề 10/15; mức cọc (G1 1.000.000đ, G9 200.000đ, XLckTruoc3 1.500.000đ); TCmongcau đang xưng "chị" gọi khách "em". Chi tiết ở sheet `ghi_chu` của file xlsx.
