/* 📗 XUẤT EXCEL DANH SÁCH KHÁCH HÀNG — CHỈ tài khoản duyenht (Duyên 18/12/2026: "chỉ mình admin duyenht được xuất file excel. gom đủ 3 nguồn chống trùng KH").
 * File NẠP KHI CẦN (module "khexport", js/00-lazy.js): chỉ tải khi duyenht bấm nút "📗 Xuất Excel KH" (nút + hàm kiểm quyền ở js/113-kh-export-stub.js).
 * Khác nút "Xuất CSV" cũ (chỉ khách đang lọc, ai cũng bấm được): file này xuất TOÀN BỘ khách (không theo bộ lọc đang xem) của đủ các nguồn tạo nên Danh sách KH
 *   DT tổng (đơn Base) · Chăm sóc (CareData + KH Chăm sóc mới) · Dữ liệu đơn (Pos) · CSKH-Duyên  (cờ c.dataSrc, xem buildCustomers ở js/02),
 * CHỐNG TRÙNG theo SĐT chuẩn hoá (normPhone, js/05): khách nằm ở nhiều dòng / nhiều dạng SĐT (0912…, 912…, 84912…) gộp thành 1 dòng, GIỮ ĐỦ thông tin
 * (tên thật, ghi chú, CS, nguồn…). Số đơn / doanh thu lấy bản LỚN NHẤT trong nhóm (KHÔNG cộng dồn để khỏi đếm đôi đơn của cùng 1 khách).
 * Máy chủ xác nhận quyền trước khi dựng file (action khExportCheck, gas_v13.js) — ome_auth ở localStorage sửa tay được nên không tin phía web.
 * Hàm thuần (test: node tools/test-kh-export.js): khxKey_, khxMerge_, khxSrcLabel_, khxBuildSheets_. */
var KHX_SRC_ = [['dt', 'DT tổng'], ['cs', 'Chăm sóc'], ['don', 'Dữ liệu đơn'], ['cskh', 'CSKH-Duyên']];
var _khxBusy_ = false;

function khxNorm_(v) {   // cùng logic normPhone (js/05) — tự có để file thuần không phụ thuộc
  var s = String(v == null ? '' : v).replace(/\D/g, '');
  if (s.length < 8) return null;
  if (s.indexOf('84') === 0 && (s.length === 11 || s.length === 12)) return '0' + s.slice(2);
  if (s.length === 9 && /^[35789]/.test(s)) return '0' + s;
  return s.slice(-10) || s;
}
// Khoá gộp: SĐT chuẩn hoá; SĐT hỏng/quá ngắn → khoá riêng theo chữ gốc (không gộp nhầm mọi dòng hỏng vào nhau).
function khxKey_(phone) {
  var f = (typeof normPhone === 'function') ? normPhone : khxNorm_;
  var k = f(phone);
  return k ? k : 'raw:' + String(phone == null ? '' : phone).trim();
}
function khxArr_(x) { return x ? (Array.isArray(x) ? x : Array.from(x)) : []; }
function khxUnion_(a, b) { var out = khxArr_(a).slice(); khxArr_(b).forEach(function (v) { if (v !== '' && v != null && out.indexOf(v) < 0) out.push(v); }); return out; }
function khxIsPhoneName_(name, key) { var n = String(name == null ? '' : name).trim(); return !n || n === key || khxNorm_(n) === key; }

// Gộp trùng. list = allCustomers. Trả { rows, groups, total, merged, extra }.
//  - rows: mỗi khách 1 dòng (thứ tự xuất hiện đầu tiên); groups: các nhóm có >1 bản ghi (để ghi sheet "SĐT trùng đã gộp").
function khxMerge_(list) {
  var order = [], byKey = {};
  (list || []).forEach(function (c) { if (!c) return; var k = khxKey_(c.phone); if (!byKey[k]) { byKey[k] = []; order.push(k); } byKey[k].push(c); });
  var rows = [], groups = [], extra = 0;
  order.forEach(function (k) {
    var g = byKey[k];
    if (g.length === 1) { rows.push(Object.assign({}, g[0], { _key: k, _n: 1 })); return; }
    // nền = bản có nhiều đơn nhất (rồi doanh thu cao nhất, rồi đứng trước)
    var base = g.slice().sort(function (a, b) { return (Number(b.totalOrders) || 0) - (Number(a.totalOrders) || 0) || (Number(b.totalRevenue) || 0) - (Number(a.totalRevenue) || 0); })[0];
    var m = Object.assign({}, base, { _key: k, _n: g.length });
    var ds = {}; KHX_SRC_.forEach(function (p) { ds[p[0]] = g.some(function (c) { return c.dataSrc && c.dataSrc[p[0]]; }); }); m.dataSrc = ds;
    g.forEach(function (c) {
      if (khxIsPhoneName_(m.name, k) && !khxIsPhoneName_(c.name, k)) m.name = c.name;
      ['careStatus', 'khStatus', 'zaloStatus', 'tier'].forEach(function (f) { if (!m[f] && c[f]) m[f] = c[f]; });
      m.brands = khxUnion_(m.brands, c.brands); m.sources = khxUnion_(m.sources, c.sources); m.nickZalos = khxUnion_(m.nickZalos, c.nickZalos);
      m.csArr = khxUnion_(m.csArr || khxArr_(base.csSet), c.csSet);
      if (c.careNote && String(m.careNote || '').indexOf(c.careNote) < 0) m.careNote = m.careNote ? m.careNote + '\n' + c.careNote : c.careNote;
      m.totalOrders = Math.max(Number(m.totalOrders) || 0, Number(c.totalOrders) || 0); m.totalRevenue = Math.max(Number(m.totalRevenue) || 0, Number(c.totalRevenue) || 0);
      if ((c.lastPosDate || 0) > (m.lastPosDate || 0)) m.lastPosDate = c.lastPosDate;
      var cu = Object.assign({}, c.custom || {}, m.custom || {}); m.custom = cu;
    });
    if (!m.csArr) m.csArr = khxArr_(base.csSet);
    rows.push(m); extra += g.length - 1;
    groups.push({ key: k, count: g.length, phones: khxUnion_([], g.map(function (c) { return c.phone; })), names: khxUnion_([], g.map(function (c) { return c.name; })) });
  });
  return { rows: rows, groups: groups, total: rows.length, merged: groups.length, extra: extra };
}
function khxSrcLabel_(ds) {
  var l = KHX_SRC_.filter(function (p) { return ds && ds[p[0]]; }).map(function (p) { return p[1]; });
  return l.length ? l.join(', ') : 'Khác';
}
function khxYmd_(ms) { if (!ms) return ''; var d = new Date(ms); return isNaN(d) ? '' : ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear(); }

// Dựng 3 sheet (mảng 2 chiều) từ kết quả khxMerge_. opt: {csLabel, custom:[{id,label}], hangLabel:{}, noteFn, by, now}
function khxBuildSheets_(res, opt) {
  opt = opt || {};
  var custom = opt.custom || [], noteFn = typeof opt.noteFn === 'function' ? opt.noteFn : function (x) { return String(x == null ? '' : x); };
  var head = ['STT', 'Tên KH', 'SĐT', 'Hạng', 'Phân loại', opt.csLabel || 'Tình trạng CS', 'Trạng thái KH', 'Zalo', 'Số đơn', 'Doanh thu', 'Mua gần nhất (Pos)', 'Sản phẩm', 'Nguồn đơn', 'Nguồn dữ liệu', 'CS phụ trách', 'Ghi chú'].concat(custom.map(function (f) { return f.label; }));
  var data = res.rows.map(function (c, i) {
    var cs = c.csArr || khxArr_(c.csSet);
    var ph = (c._key && c._key.indexOf('raw:') !== 0) ? c._key : String(c.phone == null ? '' : c.phone);   // SĐT chuẩn hoá (0912…) cho thống nhất; số hỏng giữ nguyên chữ gốc
    return [i + 1, c.name || '', ph, (opt.hangLabel && opt.hangLabel[c.hangKey]) || c.hang || '', c.tier || '', c.careStatus || '', c.khStatus || '', c.zaloStatus || '',
      Number(c.totalOrders) || 0, Number(c.totalRevenue) || 0, khxYmd_(c.lastPosDate), khxArr_(c.brands).join('; '), khxArr_(c.sources).join('; '), khxSrcLabel_(c.dataSrc), cs.join('; '), noteFn(c.careNote)]
      .concat(custom.map(function (f) { return String((c.custom && c.custom[f.id]) || ''); }));
  });
  var cnt = {}; KHX_SRC_.forEach(function (p) { cnt[p[0]] = res.rows.filter(function (c) { return c.dataSrc && c.dataSrc[p[0]]; }).length; });
  var multi = [0, 0, 0, 0, 0];   // số khách theo số nguồn (0..4)
  res.rows.forEach(function (c) { multi[KHX_SRC_.filter(function (p) { return c.dataSrc && c.dataSrc[p[0]]; }).length]++; });
  var sum = [['Xuất danh sách khách hàng', ''], ['Ngày giờ xuất', opt.now || ''], ['Người xuất', opt.by || ''], ['', ''],
    ['Tổng khách (đã chống trùng SĐT)', res.total], ['SĐT bị trùng đã gộp (nhóm)', res.merged], ['Dòng thừa đã bỏ do trùng', res.extra], ['', ''], ['Nguồn dữ liệu (1 khách có thể thuộc nhiều nguồn)', 'Số khách']]
    .concat(KHX_SRC_.map(function (p) { return [p[1], cnt[p[0]]]; }))
    .concat([['Khác (không thuộc nguồn nào ở trên)', multi[0]], ['', ''], ['Khách chỉ có ở 1 nguồn', multi[1]], ['Khách có ở 2 nguồn', multi[2]], ['Khách có ở 3 nguồn', multi[3]], ['Khách có ở cả 4 nguồn', multi[4]], ['', ''],
      ['Ghi chú', 'Số đơn / doanh thu của khách trùng lấy bản lớn nhất trong nhóm (không cộng dồn). File gồm TOÀN BỘ khách, không theo bộ lọc đang xem.']]);
  var dup = [['SĐT chuẩn hoá', 'Số bản ghi gộp', 'Các SĐT gốc', 'Các tên']].concat(res.groups.map(function (g) { return [g.key.indexOf('raw:') === 0 ? g.key.slice(4) : g.key, g.count, g.phones.join(' | '), g.names.join(' | ')]; }));
  return { data: [head].concat(data), summary: sum, dup: dup, counts: cnt };
}

function _khxToast_(m) { if (typeof toast === 'function') toast(m); else console.warn(m); }
async function _khxServerOk_() {
  if (typeof gsUrl === 'undefined' || !gsUrl) return { ok: false, error: 'Chưa kết nối Google Sheets nên chưa xác nhận được quyền xuất.' };
  var tok = ''; try { tok = localStorage.getItem('ome_sess_token') || ''; } catch (e) {}
  try {
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'khExportCheck', token: tok }) });
    var d = await r.json();
    if (d && d.ok === true) return { ok: true };
    if (d && d.code === 'AUTH') return { ok: false, error: 'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.' };
    if (d && d.code === 'FORBIDDEN') return { ok: false, error: 'Chỉ tài khoản duyenht được xuất Excel danh sách khách hàng.' };
    if (d && /unknown|khong hop le|không hợp lệ|invalid action/i.test(String(d.error || ''))) return { ok: false, error: 'Máy chủ chưa có chức năng này — chờ workflow deploy-gas xanh rồi thử lại.' };
    return { ok: false, error: String((d && d.error) || 'Máy chủ không xác nhận được quyền xuất.') };
  } catch (e) { return { ok: false, error: 'Lỗi mạng: ' + (e && e.message || e) }; }
}
async function exportKhExcel_() {
  if (typeof _khxOwnerOk_ !== 'function' || !_khxOwnerOk_()) { _khxToast_('Chỉ tài khoản duyenht được xuất Excel danh sách khách hàng.'); return; }
  if (_khxBusy_) return;
  _khxBusy_ = true;
  try {
    var list = (typeof allCustomers !== 'undefined' && Array.isArray(allCustomers)) ? allCustomers : [];
    if (!list.length) { _khxToast_('Chưa có dữ liệu khách — tải dữ liệu xong rồi xuất.'); return; }
    if (typeof XLSX === 'undefined') { _khxToast_('Thư viện Excel chưa tải xong — thử lại sau vài giây.'); return; }
    var chk = await _khxServerOk_();
    if (!chk.ok) { _khxToast_(chk.error); return; }
    var res = khxMerge_(list);
    var opt = {
      csLabel: (typeof FIELD_LABEL_CS !== 'undefined') ? FIELD_LABEL_CS : 'Tình trạng CS', custom: (typeof CUSTOM_FIELDS !== 'undefined' && Array.isArray(CUSTOM_FIELDS)) ? CUSTOM_FIELDS : [],
      noteFn: (typeof _latestNoteText === 'function') ? _latestNoteText : null, by: (typeof _authAccount !== 'undefined' && _authAccount) ? _authAccount.username : '', now: new Date().toLocaleString('vi-VN')
    };
    var sh = khxBuildSheets_(res, opt), c = sh.counts;
    var msg = 'Xuất ' + res.total.toLocaleString('vi-VN') + ' khách (đã gộp ' + res.merged.toLocaleString('vi-VN') + ' SĐT trùng, bỏ ' + res.extra.toLocaleString('vi-VN') + ' dòng thừa).\n' +
      'DT tổng ' + c.dt.toLocaleString('vi-VN') + ' · Chăm sóc ' + c.cs.toLocaleString('vi-VN') + ' · Dữ liệu đơn ' + c.don.toLocaleString('vi-VN') + ' · CSKH-Duyên ' + c.cskh.toLocaleString('vi-VN') + ' (1 khách có thể thuộc nhiều nguồn).\n' +
      'File gồm TOÀN BỘ khách, không theo bộ lọc đang xem. Tiếp tục?';
    if (typeof uiConfirm === 'function' && !(await uiConfirm(msg))) return;
    var wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sh.data), 'Danh sách KH');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sh.summary), 'Tổng hợp nguồn');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(sh.dup), 'SĐT trùng đã gộp');
    XLSX.writeFile(wb, 'DanhSachKH_' + (typeof _ymd === 'function' ? _ymd(new Date()) : new Date().toISOString().slice(0, 10)) + '.xlsx');
    _khxToast_('✓ Đã xuất ' + res.total.toLocaleString('vi-VN') + ' khách.');
  } catch (e) { _khxToast_('Không xuất được: ' + (e && e.message || e)); console.error('exportKhExcel_', e); }
  finally { _khxBusy_ = false; }
}
if (typeof module !== 'undefined') module.exports = { khxNorm_, khxKey_, khxMerge_, khxSrcLabel_, khxBuildSheets_, khxYmd_, exportKhExcel_, _khxServerOk_ };
