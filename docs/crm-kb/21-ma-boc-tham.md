# 21 — Mã bốc thăm (trạng thái + quy tắc) — cập nhật 15/12/2026

Đặc tả: `docs/KE-HOACH-MA-BOC-THAM.md` (thắng nếu lệch). Các bước: `docs/MA-BOC-THAM-CAC-BUOC.md`.

## Đã có trong gas_v13.js (test: tools/test-lucky-*.js, đều xanh 15/12)
| Bước | Hàm / action | Ghi chú |
|---|---|---|
| B1 | `luckyCountLines_`, `luckyRulesParse_` | đếm mã tối đa theo dòng sản phẩm của đơn |
| B2a | `luckyGenCodes_(existing,n,month,rng)` | mã `T<tháng>-` + 6 ký tự, bỏ I/O/0/1 |
| B2b | POST `luckyCreate` + sheet "Mã bốc thăm" (14 cột) | status đầu `cho`; trùng lô (cùng SĐT+ngày) → `DUP`, `force` chỉ admin; ghi dưới LockService |
| B3a | `luckyMatch_` (hàm thuần) | khớp lô ↔ đơn POS; hạn = ngày đặt + `graceDays` NGÀY LÀM VIỆC (T6/T7/CN → T2); đơn hủy/hoàn → mã `huy`; chạy lại ra `[]` |
| B8a | GET công khai `luckyPublic` | `phone=` (≥9 số, khớp chính xác) hoặc `list=1` (chỉ `active`, che tên/SĐT/mã); 20 lượt/10 phút khoá chung |

## CHƯA làm (theo thứ tự)
B3b (`luckyActivateRun_` ghi status, gắn vào tick POS, action `luckyList`/`luckyActivateNow`, Settings `luckyGraceDays`/`luckyRules`) → B4a/B4b (web) → B5a/B5b (extension, viết tắt) → B6 (Android) → B7 (cuối tháng) → B8b (`luckyview.html`) → B9 đầy đủ.
Hệ quả hiện tại: chưa có B3b nên chưa mã nào thành `active`; `luckyPublic list=1` trả rỗng.

## Cách chỉnh luật (sau khi B3b xong)
`luckyGraceDays` (1–5, sai → 1) và `luckyRules` (tối đa/đơn, chuỗi 3/5, từ khoá bỏ) nằm ở sheet Settings; mã `huy`/`trung` không bao giờ bị đổi lại.

## Cần nhớ khi sửa
- Hàm lucky dùng chung `normPhone_`, `_donHasExcludedStatus_`: grep nơi gọi trước khi sửa.
- Sửa gas_v13.js → `node tools/split-gas.js` rồi `--check`; chờ deploy-gas xanh.
