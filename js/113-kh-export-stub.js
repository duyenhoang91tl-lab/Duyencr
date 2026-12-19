/* CỬA VÀO "📗 XUẤT EXCEL KH" — file NHỎ nạp ngay; phần dựng file (js/114-kh-export.js) nạp KHI BẤM (js/00-lazy.js, module "khexport").
 * CHỈ tài khoản duyenht (Duyên 18/12/2026): nút chỉ HIỆN cho đúng tài khoản này (admin + username duyenht), hàm `exportKhExcel_` tự kiểm lại và MÁY CHỦ xác nhận lần nữa
 * (khExportCheck, gas_v13.js). Nút "Xuất CSV" cũ (ai cũng bấm được) nay chỉ duyenht thấy (đổi tên "Xuất CSV (đang lọc)", id kh-csv-btn, ẩn/hiện ở _khxSync_) và `exportCSV` ở js/05 tự khoá bằng _khxOwnerOk_.
 * Gỡ = xoá 2 thẻ trong index.html + 2 file js + action khExportCheck. Test: tools/test-kh-export.js, tools/test-kh-export-ui.js. */
var KHX_OWNER_ = 'duyenht';
function _khxOwnerOk_() { try { return typeof _authAccount !== 'undefined' && !!_authAccount && _authAccount.role === 'admin' && String(_authAccount.username || '').trim().toLowerCase() === KHX_OWNER_; } catch (e) { return false; } }
LazyJs.stub('khexport', ['exportKhExcel_']);
// Nút ở thanh công cụ Danh sách KH (cạnh "Thêm KH/Đơn mới"): tạo 1 lần, rồi ẨN/HIỆN theo tài khoản đang đăng nhập (đăng nhập/đăng xuất đổi tài khoản → _khxSync_ chạy lại).
function _khxSync_() {
  if (typeof document === 'undefined' || !document.getElementById) return;
  var cb = document.getElementById('kh-csv-btn'); if (cb) cb.style.display = _khxOwnerOk_() ? '' : 'none';   // nút CSV cũ (khách đang lọc) cũng CHỈ duyenht thấy
  var b = document.getElementById('kh-xlsx-btn');
  if (!b) {
    var anchor = document.getElementById('quick-add-btn');
    if (!anchor) return;
    b = document.createElement('button'); b.type = 'button'; b.id = 'kh-xlsx-btn'; b.className = 'btn sm'; b.textContent = '📗 Xuất Excel KH';
    b.title = 'Xuất TOÀN BỘ khách (đủ nguồn DT tổng · Chăm sóc · Dữ liệu đơn · CSKH-Duyên, đã chống trùng SĐT) ra file Excel — chỉ tài khoản duyenht';
    b.addEventListener('click', function () { exportKhExcel_(); });
    anchor.insertAdjacentElement('afterend', b);
  }
  b.style.display = _khxOwnerOk_() ? '' : 'none';
}
(function () {
  if (typeof document === 'undefined' || !document.getElementById) return;
  if (typeof _applyAuthIdentity === 'function' && !_applyAuthIdentity.__khx) {   // sau mỗi lần đăng nhập đổi tài khoản
    var orig = _applyAuthIdentity;
    _applyAuthIdentity = function () { var r = orig.apply(this, arguments); try { _khxSync_(); } catch (e) {} return r; };
    _applyAuthIdentity.__khx = 1;
  }
  var tries = 0, t = setInterval(function () { tries++; try { _khxSync_(); } catch (e) {} if (document.getElementById('kh-xlsx-btn') || tries > 40) clearInterval(t); }, 1500);
  setTimeout(function () { try { _khxSync_(); } catch (e) {} }, 0);
})();
