// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  ĐỐI SOÁT CRM ↔ KẾ TOÁN — GIAO DIỆN (bước 3/3, Duyên yêu cầu 2026-12-01)
//  Nút "🧾 Đối soát kế toán (up file)" ở menu Tác vụ của Báo cáo B (js/13 `_srbSubCfg_`), CHỈ admin (file có doanh thu cả công ty).
//  Luồng: chọn file .xlsx kế toán gửi → đọc + tự điền khoảng ngày theo đơn Pos trong file → "Đối soát" tải salesReportB KHÔNG lọc cùng khoảng
//  → so theo mã bộ đếm (js/102) → xem tóm tắt → "Tải Excel đối soát" (js/103 dựng sheet, js/61 `_reconBuildWorkbook_` dựng file).
//  Không ghi gì lên server, không đổi _srState (không làm hỏng màn hình Báo cáo B đang xem). Gỡ = xoá dòng menu trong js/13 + 3 thẻ script (js/102-104).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
var _ktState = { kt: null, res: null, fileName: '', busy: false, dateFrom: '', dateTo: '', crmWarn: [] };

// _ktAllowed_ (kiểm quyền admin) nằm ở js/60-kt-recon-stub.js (nạp ngay) vì js/13 gọi đồng bộ để hiện nút; file này nạp khi bấm.
function _ktEsc_(s){ return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/[&<>"]/g, function(m){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]; }); }
function _ktFmt_(n){ return (typeof fmt === 'function') ? fmt(Math.round(Number(n) || 0)) : String(Math.round(Number(n) || 0)); }

function openKtRecon_(){
  if (!_ktAllowed_()){ alert('Chỉ admin được đối soát với file kế toán.'); return; }
  if (typeof XLSX === 'undefined'){ alert('Thư viện Excel chưa tải xong — thử lại sau vài giây.'); return; }
  _ktState = { kt: null, res: null, fileName: '', busy: false, dateFrom: '', dateTo: '', crmWarn: [] };
  var ov = document.getElementById('kt-modal');
  if (!ov){ ov = document.createElement('div'); ov.id = 'kt-modal'; ov.className = 'modal-overlay'; ov.style.cssText = 'align-items:flex-start;justify-content:center;padding-top:30px;z-index:800';
    ov.onclick = function(e){ if (e.target === ov) closeKtRecon_(); }; document.body.appendChild(ov); }
  ov.style.display = 'flex'; ov.classList.add('open');
  _ktRender_();
}
function closeKtRecon_(){ var ov = document.getElementById('kt-modal'); if (ov){ ov.style.display = 'none'; ov.classList.remove('open'); } }

function _ktRender_(){
  var ov = document.getElementById('kt-modal'); if (!ov) return;
  var S = _ktState, kt = S.kt, res = S.res, e = _ktEsc_, h = '';
  h += '<div class="modal" style="max-width:760px;width:96vw;max-height:calc(var(--vh,1vh)*88);overflow:auto;padding:18px 20px;background:var(--surface);border-radius:12px">';
  h += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><b style="font-size:16px;flex:1">🧾 Đối soát CRM ↔ Kế toán cuối tháng</b><button class="btn btn-sm" onclick="closeKtRecon_()">✕</button></div>';
  h += '<div style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Up file kế toán gửi (vd CHECK_DTHU_THÁNG 10) → CRM tự đối chiếu theo <b>mã bộ đếm</b> → tải Excel xem kế toán thiếu đơn / lệch giá trị / lệch sale (đơn KT có thêm mà CRM không có tự coi là đúng).</div>';
  h += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><input type="file" id="kt-file" accept=".xlsx,.xls" onchange="_ktOnFile_(this)"' + (S.busy ? ' disabled' : '') + '>' + (S.fileName ? '<span style="font-size:12px;color:var(--muted)">' + e(S.fileName) + '</span>' : '') + '</div>';
  if (kt){
    h += '<div style="font-size:12.5px;line-height:1.6;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:10px">';
    h += '📄 Nhận ra: ' + (kt.sheetsUsed.ledger ? '<b>sổ chốt</b> "' + e(kt.sheetsUsed.ledger) + '" (' + _ktFmt_(kt.ledger.length) + ' dòng)' : '<span style="color:#b45309">không thấy sổ chốt</span>') +
      ' · ' + (kt.sheetsUsed.pos ? 'Pos gốc "' + e(kt.sheetsUsed.pos) + '" (' + _ktFmt_(kt.pos.length) + ' đơn)' : 'không có Pos gốc') +
      (kt.mp.length ? ' · MP ' + kt.mp.length + ' đơn (không so)' : '') + (kt.cancel.length ? ' · đơn huỷ ' + kt.cancel.length + ' dòng' : '');
    (kt.warnings || []).forEach(function(w){ h += '<div style="color:#b45309">⚠ ' + e(w) + '</div>'; });
    h += '</div>';
  }
  if (!S.dateFrom || !S.dateTo){ var _n = new Date(), _p = function(x){ return (x < 10 ? '0' : '') + x; }; S.dateFrom = S.dateFrom || (_n.getFullYear() + '-' + _p(_n.getMonth() + 1) + '-01'); S.dateTo = S.dateTo || (_n.getFullYear() + '-' + _p(_n.getMonth() + 1) + '-' + _p(_n.getDate())); }
  h += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><span style="font-size:13px">Khoảng ngày tạo đơn của CRM:</span>' +
      '<input type="date" id="kt-from" value="' + e(S.dateFrom) + '" onchange="_ktState.dateFrom=this.value" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">' +
      '<span>→</span><input type="date" id="kt-to" value="' + e(S.dateTo) + '" onchange="_ktState.dateTo=this.value" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">' +
      (kt ? '<button class="btn btn-primary" onclick="_ktRun_()"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? '⏳ Đang tải CRM… (có thể ~1 phút)' : '▶ Đối soát') + '</button>' : '') + '</div>';
  if (res){
    var t = res.tot, c = res.cnt, s = res.sum, row = function(ic, label, n, v, hint){ return '<tr><td style="padding:5px 8px">' + ic + ' ' + label + '</td><td style="padding:5px 8px;text-align:right"><b>' + _ktFmt_(n) + '</b> mã</td><td style="padding:5px 8px;text-align:right">' + _ktFmt_(v) + ' đ</td><td style="padding:5px 8px;font-size:11.5px;color:var(--muted)">' + hint + '</td></tr>'; };
    h += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px">' +
      '<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px"><div style="font-size:11.5px;color:var(--muted)">Kế toán</div><b style="font-size:15px">' + _ktFmt_(t.ktValue) + ' đ</b><div style="font-size:11.5px">' + _ktFmt_(t.ktRows) + ' dòng · ' + _ktFmt_(t.ktCodes) + ' mã</div></div>' +
      '<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px"><div style="font-size:11.5px;color:var(--muted)">CRM (Pos gốc)</div><b style="font-size:15px">' + _ktFmt_(t.crmValue) + ' đ</b><div style="font-size:11.5px">' + _ktFmt_(t.crmRows) + ' đơn · ' + _ktFmt_(t.crmCodes) + ' mã</div></div>' +
      '<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px"><div style="font-size:11.5px;color:var(--muted)">Chênh (KT − CRM)</div><b style="font-size:15px;color:' + (Math.abs(t.diff) < 1 ? '#15803d' : '#b91c1c') + '">' + _ktFmt_(t.diff) + ' đ</b></div></div>';
    h += '<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:8px"><tbody>' +
      row('✅', 'Khớp', c.khop, s.khop, '') + row('✔', 'KT có thêm (coi là đúng)', c.chiKT, s.chiKT, 'KT có, CRM không có đơn — không tính lỗi') + row('🟠', '<b>Kế toán thiếu</b> (CRM có)', c.chiCRM, s.chiCRM, 'CRM có, KT chưa ghi') + ((c.ngoaiKy || 0) ? row('↪', 'Mã tháng khác (không tính thiếu)', c.ngoaiKy, s.ngoaiKy, 'vd mã T10 khi đối soát T11 — KT chốt ở tháng của mã') : '') +
      row('⚠', 'Lệch giá trị', c.lechGiaTri, s.lechGiaTri, 'cùng mã, tiền khác') + row('⚠', 'Lệch sale', c.lechSale, s.lechSale, 'cùng mã+tiền, thẻ sale khác') + '</tbody></table>';
    if (t.scoped && t.outScope) h += '<div style="font-size:12px;color:var(--muted);margin-bottom:6px">👥 Chỉ đội sale (' + _ktFmt_(res.teamSize || 0) + ' người). Đã bỏ qua ngoài đội: KT ' + _ktFmt_(t.outScope.ktCodes) + ' mã (+' + _ktFmt_(t.outScope.ktNoKey) + ' dòng không mã) · CRM ' + _ktFmt_(t.outScope.crmCodes) + ' mã (+' + _ktFmt_(t.outScope.crmNoKey) + ' dòng không mã).</div>';
    h += '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Gợi ý ghép mã: ' + res.suggest.length + ' · KT bỏ sót so Pos gốc: ' + res.skipped.length + ' · Dòng không mã: KT ' + t.ktNoKey + ' / CRM ' + t.crmNoKey + ' · Đơn huỷ KT: ' + t.cancelRows + ' (' + _ktFmt_(t.cancelValue) + ' đ)</div>';
    (S.crmWarn || []).forEach(function(w){ h += '<div style="color:#b45309;font-size:12.5px;margin-bottom:4px">⚠ ' + e(w) + '</div>'; });
    h += '<div style="margin-top:10px"><button class="btn btn-primary" onclick="_ktDownload_()">📥 Tải Excel đối soát (11 sheet)</button></div>';
  }
  // Thưởng Sale (báo cáo B/G) xuất ĐỘC LẬP — KHÔNG cần up file kế toán (Duyên 02/12 14:21). Dùng khoảng ngày ở trên.
  h += '<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border)"><button class="btn" onclick="_ktDownloadBonus_()"' + (S.busyBonus ? ' disabled' : '') + '>' + (S.busyBonus ? '⏳ Đang tính thưởng…' : '🏆 Tải Excel thưởng Sale (chi tiết từng lượt)') + '</button>' +
    '<div style="font-size:11.5px;color:var(--muted);margin-top:4px">Không cần up file kế toán. File thưởng: 1 sheet chi tiết (có ghi chú đơn + mã bộ đếm) + 1 sheet tổng hợp theo Sale, theo khoảng ngày trên.</div></div>';
  h += '</div>';
  ov.innerHTML = h;
}

// Đọc file → dựng mảng-của-mảng từng sheet → ktParseWorkbook_
function _ktOnFile_(inp){
  var f = inp && inp.files && inp.files[0]; if (!f) return;
  var rd = new FileReader();
  rd.onerror = function(){ alert('Không đọc được file.'); };
  rd.onload = function(){
    try {
      var wb = XLSX.read(new Uint8Array(rd.result), { type: 'array', cellDates: false });
      var sheets = wb.SheetNames.map(function(n){ return { name: n, rows: XLSX.utils.sheet_to_json(wb.Sheets[n], { header: 1, raw: true, defval: null, blankrows: false }) }; });
      var kt = ktParseWorkbook_(sheets);
      _ktState.kt = kt; _ktState.res = null; _ktState.fileName = f.name; _ktState.crmWarn = [];
      _ktState.dateFrom = kt.dateFrom || ''; _ktState.dateTo = kt.dateTo || '';
      _ktRender_();
    } catch (e){ alert('Không đọc được file Excel: ' + ((e && e.message) || e)); }
  };
  rd.readAsArrayBuffer(f);
}

// Phạm vi đội sale + gộp "tên hiển thị CRM" với "tài khoản Pancake" của cùng 1 người (Duyên 02/12/2026: chỉ quan tâm đội sale — Phòng kinh doanh online + offline).
// canon: union-find qua _cfgAliasesOf (tên chính ↔ bí danh backend ↔ Thẻ nhân viên). inScope: người nằm trong đội = _srGEligible_ (online/offline/thử việc theo cài đặt)
// HOẶC bảng Theo Sale của B gắn kd:true (server _posKMembers_). Không có cấu hình kênh nào → không lọc (tránh báo cáo rỗng).
function _ktScopeOpts_(kt, dB){
  var names = {}, add = function(n){ n = String(n == null ? '' : n).trim(); if (n) names[n] = 1; };
  (kt.ledger || []).concat(kt.pos || []).forEach(function(o){ ktSales_(o.the).forEach(add); });
  (kt.saleTotals || []).forEach(function(x){ add(x.sale); }); (kt.cancel || []).forEach(function(x){ add(x.sale); });
  (dB.orders || []).forEach(function(o){ ((o.saleBanValid != null && String(o.saleBanValid).trim() !== '') ? ktSalesCanon_(o.saleBanValid) : ktSales_(o.theSale)).forEach(add); });
  (dB.bySale || []).forEach(function(x){ add(x.name); });
  try { Object.keys(SALE_CHANNELS || {}).forEach(add); Object.keys(SALE_CHANNEL_PERIODS || {}).forEach(add); } catch (e) {}
  var par = {}, find = function(x){ while (par[x] !== x){ par[x] = par[par[x]]; x = par[x]; } return x; };
  Object.keys(names).forEach(function(n){ par[ktFold_(n)] = ktFold_(n); });
  Object.keys(names).forEach(function(n){
    var al = (typeof _cfgAliasesOf === 'function') ? _cfgAliasesOf(n) : [n], fn = ktFold_(n);
    al.forEach(function(a){ var fa = ktFold_(a); if (par[fa] === undefined) par[fa] = fa; var r1 = find(fn), r2 = find(fa); if (r1 !== r2) par[r1] = r2; });
  });
  var canon = function(n){ var k = ktFold_(n); return par[k] === undefined ? k : find(k); };
  var scope = {}, label = {}, kdNames = {};
  (dB.bySale || []).forEach(function(x){ if (x && x.kd === true){ kdNames[x.name] = 1; label[canon(x.name)] = label[canon(x.name)] || x.name; } });
  Object.keys(names).forEach(function(n){
    var ok = false; try { ok = (typeof _srGEligible_ === 'function') && _srGEligible_(n); } catch (e) {}
    if (ok || kdNames[n]){ var k = canon(n); scope[k] = true; if (!label[k]) label[k] = n; }
  });
  var n = Object.keys(scope).length;
  return { canon: canon, inScope: n ? function(k){ return !!scope[k]; } : null, label: function(k){ return label[k] || ''; }, teamSize: n };
}

async function _ktRun_(){
  var S = _ktState; if (S.busy || !S.kt) return;
  if (!S.dateFrom || !S.dateTo){ alert('Chọn đủ khoảng ngày (từ – đến).'); return; }
  S.busy = true; S.res = null; S.crmWarn = []; _ktRender_();
  try {
    var dB = await _srFetch('salesReportB', { dateFrom: S.dateFrom, dateTo: S.dateTo, sale: '', refresh: '1' }, false, 170000);   // KHÔNG lọc gì: đối soát phải phủ mọi đơn
    if (!dB || !dB.orders){ alert('Không tải được dữ liệu CRM (Báo cáo B): ' + ((_srState && _srState.lastFetchError) || 'không có phản hồi') + '\nThử lại, hoặc thu hẹp khoảng ngày.'); return; }
    if (dB.stale) S.crmWarn.push('Dữ liệu CRM là bản lưu cũ (' + (dB.staleAgeMin == null ? '?' : dB.staleAgeMin) + ' phút trước) — đơn mới có thể chưa có; bấm Đối soát lại.');
    try { if (typeof _srRegisterIdentity_ === 'function') _srRegisterIdentity_(dB); } catch (e0) {}
    var so = _ktScopeOpts_(S.kt, dB);
    so.defYear = Number(String(S.dateTo || S.dateFrom || '').slice(0, 4)) || 0;   // đối soát theo đúng năm (2026 → sang năm 2027 tự theo khoảng ngày chọn)
    if (!so.inScope) S.crmWarn.push('Chưa có cài đặt kênh Online/Offline cho Sale nào → CHƯA lọc được đội sale, đang đối soát toàn bộ đơn.');
    var res = ktReconcile_(S.kt, dB.orders, dB.bySale || [], so);
    res.teamSize = so.teamSize;
    if (S.kt.dateFrom && S.dateFrom > S.kt.dateFrom || S.kt.dateTo && S.dateTo < S.kt.dateTo) S.crmWarn.push('Khoảng ngày CRM (' + S.dateFrom + ' → ' + S.dateTo + ') hẹp hơn ngày đơn trong file kế toán (' + S.kt.dateFrom + ' → ' + S.kt.dateTo + ') — "KT thiếu" có thể do đơn nằm ngoài khoảng.');
    if (!dB.orders.length) S.crmWarn.push('CRM không trả đơn nào trong khoảng này.');
    if (dB.orders.length && !res.cnt.khop && !res.cnt.lechGiaTri && !res.cnt.lechSale) S.crmWarn.push('Không mã nào trùng giữa 2 bên — kiểm tra đúng tháng/đúng file chưa.');
    S.res = res; S.crmCount = dB.orders.length;
  } catch (e){ alert('Lỗi đối soát: ' + ((e && e.message) || e)); }
  finally { S.busy = false; _ktRender_(); }
}

function _ktDownload_(){
  var S = _ktState; if (!S.res || !S.kt) return;
  if (typeof _reconBuildWorkbook_ !== 'function' || typeof XLSX === 'undefined'){ alert('Thiếu thư viện xuất Excel — Ctrl+F5 rồi thử lại.'); return; }
  try {
    var info = { at: new Date().toLocaleString('vi-VN'), user: (typeof currentUser !== 'undefined' && currentUser && currentUser.name) || '', fileName: S.fileName, dateFrom: S.dateFrom, dateTo: S.dateTo, warnings: S.crmWarn || [] };
    var items = ktBuildSheets_(S.res, S.kt, info), wb = _reconBuildWorkbook_({ items: items });
    XLSX.writeFile(wb, 'DoiSoat_KeToan_' + S.dateFrom + '_' + S.dateTo + '.xlsx');
    toast('📥 Đã tải Excel đối soát: ' + items.length + ' sheet · KT thiếu ' + S.res.cnt.chiCRM + ' · lệch ' + (S.res.cnt.lechGiaTri + S.res.cnt.lechSale));
  } catch (e){ alert('Không xuất được Excel: ' + ((e && e.message) || e)); }
}

// File thưởng Online/Offline chi tiết: chạy ĐÚNG đường Báo cáo G (js/11 `_srLoadInner_` nhánh 'G'): kéo salesReportB dài hơn khoảng lọc BONUS_POS_LAG_DAYS ngày,
// giữ đơn có ngày lên đơn Base trong kỳ, rồi _srGBuildExport_ → js/105 tách Online / Offline / Thử việc. Không đụng _srState.
async function _ktDownloadBonus_(){
  var S = _ktState; if (S.busyBonus) return;
  if (!S.dateFrom || !S.dateTo){ alert('Chọn đủ khoảng ngày (từ – đến).'); return; }
  if (typeof _srGBuildExport_ !== 'function' || typeof ktBonusSheets_ !== 'function' || typeof _reconBuildWorkbook_ !== 'function'){ alert('Thiếu module thưởng — Ctrl+F5 rồi thử lại.'); return; }
  if (typeof BONUS_PROGRAMS !== 'undefined' && !BONUS_PROGRAMS.length){ alert('Chưa có chương trình thưởng nào (⚙ Cài đặt → 🏆 Chương trình thưởng).'); return; }
  S.busyBonus = true; _ktRender_();
  try {
    var dP = await _srFetch('salesReportB', { dateFrom: S.dateFrom, dateTo: _srGPosTo_(S.dateTo), sale: '' }, false, 170000);
    if (!dP || !dP.orders){ alert('Không tải được dữ liệu CRM để tính thưởng: ' + ((_srState && _srState.lastFetchError) || 'không có phản hồi')); return; }
    try { if (typeof _srRegisterIdentity_ === 'function') _srRegisterIdentity_(dP); } catch (e0) {}
    var ords = dP.orders.map(function(o){ return Object.assign({}, o, { saleBan: (o.saleBanValid !== undefined ? o.saleBanValid : o.theSale), giaTriDon: o.giaTriSauGiam, ngayTao: o.ngayTaoDon }); });
    var fl = _srGFilterByBaseDate_(ords, S.dateFrom, S.dateTo), d = { orders: fl.orders, baseBasis: fl.info };
    var x = _srGBuildExport_(d);
    var info = { at: new Date().toLocaleString('vi-VN'), user: (typeof currentUser !== 'undefined' && currentUser && currentUser.name) || '', dateFrom: S.dateFrom, dateTo: S.dateTo, orderCount: d.orders.length };
    var items = ktBonusSheets_(x, info), wb = _reconBuildWorkbook_({ items: items });
    XLSX.writeFile(wb, 'Thuong_Sale_' + S.dateFrom + '_' + S.dateTo + '.xlsx');
    toast('🏆 Đã tải Excel thưởng: ' + items.length + ' sheet · tổng ' + _ktFmt_(x.groups && x.groups.total) + ' đ · ' + _ktFmt_(d.orders.length) + ' đơn');
  } catch (e){ alert('Không tạo được file thưởng: ' + ((e && e.message) || e)); }
  finally { S.busyBonus = false; _ktRender_(); }
}
