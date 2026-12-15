/* CỬA VÀO "ĐỐI SOÁT" — file NHỎ nạp ngay; phần nặng (95 KB: js/61-recon-export, 102–105-kt-*) nạp KHI BẤM (js/00-lazy.js, module "kt-recon").
 * Menu Tác vụ của Báo cáo B (js/13 `_srbSubCfg_`) gọi 2 hàm kiểm quyền dưới đây ĐỒNG BỘ để quyết định có hiện nút hay không → phải ở file nạp ngay
 * (hàm giả của LazyJs trả Promise nên không dùng được cho việc này). 2 nút bấm gọi openKtRecon_() / exportReconAll_() qua chuỗi onclick → là hàm giả, nạp rồi chạy hàm thật.
 * Test: tools/test-kt-recon-ui.js, tools/test-recon-export.js (nạp file này + file thật). Tài liệu: docs/crm-kb/15-toc-do-va-on-dinh.md. */
// Chỉ hiện cho người xem được CẢ E, G, L, N (admin luôn được): file gộp có hoa hồng/thưởng nên không mở cho người không có quyền xem các báo cáo đó.
function _reconAllowed_(){
  if (typeof _srIsAdmin === 'function' && _srIsAdmin()) return true;
  if (typeof _srItems_ !== 'function') return false;
  var items = _srItems_(), need = ['E', 'G', 'L', 'N'];
  return need.every(function(code){ var it = items.filter(function(x){ return x[0] === code; })[0]; return !!it && !it[2]; });
}
// Đối soát với file kế toán: CHỈ admin (file có doanh thu cả công ty).
function _ktAllowed_(){ try { return typeof _srIsAdmin === 'function' && !!_srIsAdmin(); } catch (e){ return false; } }
LazyJs.stub('kt-recon', ['openKtRecon_', 'exportReconAll_']);
