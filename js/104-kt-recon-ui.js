// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  ĐỐI SOÁT CRM ↔ KẾ TOÁN — GIAO DIỆN (bước 3/3, Duyên yêu cầu 2026-12-01)
//  Nút "🧾 Đối soát kế toán (up file)" ở menu Tác vụ của Báo cáo B (js/13 `_srbSubCfg_`), CHỈ admin (file có doanh thu cả công ty).
//  Luồng: chọn file .xlsx kế toán gửi → đọc + tự điền khoảng ngày theo đơn Pos trong file → "Đối soát" tải salesReportB KHÔNG lọc cùng khoảng
//  → so theo mã bộ đếm (js/102) → xem tóm tắt → "Tải Excel đối soát" (js/103 dựng sheet, js/61 `_reconBuildWorkbook_` dựng file).
//  Không ghi gì lên server, không đổi _srState (không làm hỏng màn hình Báo cáo B đang xem). Gỡ = xoá dòng menu trong js/13 + 3 thẻ script (js/102-104).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
var _ktState = { kt: null, res: null, fileName: '', busy: false, dateFrom: '', dateTo: '', crmWarn: [] };

function _ktAllowed_(){ try { return typeof _srIsAdmin === 'function' && !!_srIsAdmin(); } catch (e){ return false; } }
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
  h += '<div class="modal" style="max-width:760px;width:96vw;max-height:88vh;overflow:auto;padding:18px 20px;background:var(--surface);border-radius:12px">';
  h += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px"><b style="font-size:16px;flex:1">🧾 Đối soát CRM ↔ Kế toán cuối tháng</b><button class="btn btn-sm" onclick="closeKtRecon_()">✕</button></div>';
  h += '<div style="font-size:12.5px;color:var(--muted);margin-bottom:10px">Up file kế toán gửi (vd CHECK_DTHU_THÁNG 10) → CRM tự đối chiếu theo <b>mã bộ đếm</b> → tải Excel xem kế toán thiếu hay CRM thiếu.</div>';
  h += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><input type="file" id="kt-file" accept=".xlsx,.xls" onchange="_ktOnFile_(this)"' + (S.busy ? ' disabled' : '') + '>' + (S.fileName ? '<span style="font-size:12px;color:var(--muted)">' + e(S.fileName) + '</span>' : '') + '</div>';
  if (kt){
    h += '<div style="font-size:12.5px;line-height:1.6;background:var(--bg);border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin-bottom:10px">';
    h += '📄 Nhận ra: ' + (kt.sheetsUsed.ledger ? '<b>sổ chốt</b> "' + e(kt.sheetsUsed.ledger) + '" (' + _ktFmt_(kt.ledger.length) + ' dòng)' : '<span style="color:#b45309">không thấy sổ chốt</span>') +
      ' · ' + (kt.sheetsUsed.pos ? 'Pos gốc "' + e(kt.sheetsUsed.pos) + '" (' + _ktFmt_(kt.pos.length) + ' đơn)' : 'không có Pos gốc') +
      (kt.mp.length ? ' · MP ' + kt.mp.length + ' đơn (không so)' : '') + (kt.cancel.length ? ' · đơn huỷ ' + kt.cancel.length + ' dòng' : '');
    (kt.warnings || []).forEach(function(w){ h += '<div style="color:#b45309">⚠ ' + e(w) + '</div>'; });
    h += '</div>';
    h += '<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-bottom:10px"><span style="font-size:13px">Khoảng ngày tạo đơn của CRM:</span>' +
      '<input type="date" id="kt-from" value="' + e(S.dateFrom) + '" onchange="_ktState.dateFrom=this.value" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">' +
      '<span>→</span><input type="date" id="kt-to" value="' + e(S.dateTo) + '" onchange="_ktState.dateTo=this.value" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">' +
      '<button class="btn btn-primary" onclick="_ktRun_()"' + (S.busy ? ' disabled' : '') + '>' + (S.busy ? '⏳ Đang tải CRM… (có thể ~1 phút)' : '▶ Đối soát') + '</button></div>';
  }
  if (res){
    var t = res.tot, c = res.cnt, s = res.sum, row = function(ic, label, n, v, hint){ return '<tr><td style="padding:5px 8px">' + ic + ' ' + label + '</td><td style="padding:5px 8px;text-align:right"><b>' + _ktFmt_(n) + '</b> mã</td><td style="padding:5px 8px;text-align:right">' + _ktFmt_(v) + ' đ</td><td style="padding:5px 8px;font-size:11.5px;color:var(--muted)">' + hint + '</td></tr>'; };
    h += '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px">' +
      '<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px"><div style="font-size:11.5px;color:var(--muted)">Kế toán</div><b style="font-size:15px">' + _ktFmt_(t.ktValue) + ' đ</b><div style="font-size:11.5px">' + _ktFmt_(t.ktRows) + ' dòng · ' + _ktFmt_(t.ktCodes) + ' mã</div></div>' +
      '<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px"><div style="font-size:11.5px;color:var(--muted)">CRM (Pos gốc)</div><b style="font-size:15px">' + _ktFmt_(t.crmValue) + ' đ</b><div style="font-size:11.5px">' + _ktFmt_(t.crmRows) + ' đơn · ' + _ktFmt_(t.crmCodes) + ' mã</div></div>' +
      '<div style="border:1px solid var(--border);border-radius:8px;padding:8px 10px"><div style="font-size:11.5px;color:var(--muted)">Chênh (KT − CRM)</div><b style="font-size:15px;color:' + (Math.abs(t.diff) < 1 ? '#15803d' : '#b91c1c') + '">' + _ktFmt_(t.diff) + ' đ</b></div></div>';
    h += '<table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:8px"><tbody>' +
      row('✅', 'Khớp', c.khop, s.khop, '') + row('🔴', '<b>CRM thiếu</b> (KT có)', c.chiKT, s.chiKT, 'KT ghi, CRM không có mã') + row('🟠', '<b>Kế toán thiếu</b> (CRM có)', c.chiCRM, s.chiCRM, 'CRM có, KT chưa ghi') +
      row('⚠', 'Lệch giá trị', c.lechGiaTri, s.lechGiaTri, 'cùng mã, tiền khác') + row('⚠', 'Lệch sale', c.lechSale, s.lechSale, 'cùng mã+tiền, thẻ sale khác') + '</tbody></table>';
    h += '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Gợi ý ghép mã: ' + res.suggest.length + ' · KT bỏ sót so Pos gốc: ' + res.skipped.length + ' · Dòng không mã: KT ' + t.ktNoKey + ' / CRM ' + t.crmNoKey + ' · Đơn huỷ KT: ' + t.cancelRows + ' (' + _ktFmt_(t.cancelValue) + ' đ)</div>';
    (S.crmWarn || []).forEach(function(w){ h += '<div style="color:#b45309;font-size:12.5px;margin-bottom:4px">⚠ ' + e(w) + '</div>'; });
    h += '<div style="margin-top:10px"><button class="btn btn-primary" onclick="_ktDownload_()">📥 Tải Excel đối soát (11 sheet)</button></div>';
  }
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

async function _ktRun_(){
  var S = _ktState; if (S.busy || !S.kt) return;
  if (!S.dateFrom || !S.dateTo){ alert('Chọn đủ khoảng ngày (từ – đến).'); return; }
  S.busy = true; S.res = null; S.crmWarn = []; _ktRender_();
  try {
    var dB = await _srFetch('salesReportB', { dateFrom: S.dateFrom, dateTo: S.dateTo, sale: '' }, false, 170000);   // KHÔNG lọc gì: đối soát phải phủ mọi đơn
    if (!dB || !dB.orders){ alert('Không tải được dữ liệu CRM (Báo cáo B): ' + ((_srState && _srState.lastFetchError) || 'không có phản hồi') + '\nThử lại, hoặc thu hẹp khoảng ngày.'); return; }
    var res = ktReconcile_(S.kt, dB.orders, dB.bySale || []);
    if (S.kt.dateFrom && S.dateFrom > S.kt.dateFrom || S.kt.dateTo && S.dateTo < S.kt.dateTo) S.crmWarn.push('Khoảng ngày CRM (' + S.dateFrom + ' → ' + S.dateTo + ') hẹp hơn ngày đơn trong file kế toán (' + S.kt.dateFrom + ' → ' + S.kt.dateTo + ') — "CRM thiếu" có thể do đơn nằm ngoài khoảng.');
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
    toast('📥 Đã tải Excel đối soát: ' + items.length + ' sheet · CRM thiếu ' + S.res.cnt.chiKT + ' · KT thiếu ' + S.res.cnt.chiCRM + ' · lệch ' + (S.res.cnt.lechGiaTri + S.res.cnt.lechSale));
  } catch (e){ alert('Không xuất được Excel: ' + ((e && e.message) || e)); }
}
