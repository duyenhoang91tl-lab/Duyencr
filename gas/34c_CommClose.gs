// ════════════════════════════════════════════════════════════════════════════════════════
//  CHỐT KỲ HOA HỒNG + TRỪ ĐƠN HOÀN Ở KỲ SAU (mục 7, docs/CRM-11-HANG-MUC-TRANG-THAI.md) — bước 7b: HÀM THUẦN, chưa có sheet/UI,
//  CHƯA nối vào báo cáo hoa hồng hiện có (các hàm báo cáo vẫn tính như cũ).
//  Quy tắc chốt (Duyên 2026-11-27): kỳ = THÁNG theo NGÀY LÊN ĐƠN; đầu tháng sau chốt tháng trước, thường ngày 1–5; đơn hủy/hoàn KHÔNG có hoa hồng;
//  đơn HOÀN SAU KHI ĐÃ TRẢ hoa hồng → TRỪ LẠI ở kỳ sau. Số tiền âm không mất: phần trừ không hết được CHUYỂN sang kỳ kế tiếp (carry).
//  Dữ liệu vào: lines = hoa hồng TỪNG ĐƠN của từng sale (đã chia doanh thu theo mục 10), ledger = sổ đã trả/đã trừ của các kỳ ĐÃ CHỐT.
// ════════════════════════════════════════════════════════════════════════════════════════
var COMMCLOSE_SECTION_ = 1;
var COMMCLOSE_DEFAULT_ = { closeDay: 5 };   // "thường từ 1–5": quá ngày này mà chưa chốt → báo 'overdue'
function _commPeriodOf_(ymd) { var m = /^(\d{4})-(\d{2})-\d{2}/.exec(String(ymd || '')); return m ? m[1] + '-' + m[2] : ''; }
function _commNextPeriod_(period) {
  var m = /^(\d{4})-(\d{2})$/.exec(String(period || '')); if (!m) return '';
  var y = +m[1], mo = +m[2] + 1; if (mo > 12) { mo = 1; y++; } return y + '-' + String(mo).padStart(2, '0');
}
// Trạng thái kỳ so với hôm nay: open (tháng chưa kết thúc) · closing (đang trong cửa sổ chốt 1..closeDay của tháng sau)
// · overdue (quá cửa sổ mà CHƯA chốt) · closed (đã chốt). closedPeriods = danh sách kỳ đã chốt.
function _commPeriodState_(period, todayYmd, closedPeriods, closeDay) {
  if ((closedPeriods || []).indexOf(period) >= 0) return 'closed';
  var next = _commNextPeriod_(period), today = String(todayYmd || '').slice(0, 10), cd = Number(closeDay);
  if (!next || !/^\d{4}-\d{2}-\d{2}$/.test(today)) return 'open';
  if (today < next + '-01') return 'open';
  return (_commPeriodOf_(today) === next && Number(today.slice(8, 10)) <= (cd >= 1 && cd <= 28 ? cd : COMMCLOSE_DEFAULT_.closeDay)) ? 'closing' : 'overdue';
}
// Quyết toán 1 kỳ CHO MỌI SALE.
//  lines:  [{orderId, sale, date:'YYYY-MM-DD' (ngày lên đơn), commission (đồng, phần của sale này), refunded:bool (trạng thái HIỆN TẠI: hủy/hoàn)}]
//  ledger: [{orderId, sale, period, type:'pay'|'claw', amount}]  — pay = đã trả (dương), claw = đã trừ lại (ÂM) ở các kỳ trước
//  carryIn: {sale: số âm} — phần trừ chưa hết từ kỳ trước (tuỳ chọn)
// Trả { period, sales: {sale: {commission, clawback, carryIn, net, payable, carryOut, payItems, clawItems}}, totals }.
//  • commission: đơn của KỲ NÀY, chưa hủy/hoàn, chưa từng trả → trả lần này (mỗi đơn chỉ trả 1 lần dù chốt lại)
//  • clawback: đơn đã TRẢ ở kỳ trước nhưng NAY đã hủy/hoàn, chưa trừ → trừ đúng số đã trả (mỗi đơn chỉ trừ 1 lần)
//  • net = commission + clawback + carryIn; payable = max(0, net); carryOut = min(0, net) (chuyển sang kỳ sau)
function _commSettle_(lines, ledger, period, carryIn) {
  var paid = {}, clawed = {}, sales = {}, byOrder = {};
  function key(o, s) { return String(o) + '|' + String(s); }
  (ledger || []).forEach(function (e) {
    if (!e || String(e.period) > String(period)) return;   // sổ của kỳ SAU kỳ đang chốt không liên quan
    var k = key(e.orderId, e.sale), same = String(e.period) === String(period);
    if (e.type === 'pay') paid[k] = same ? (paid[k] || 0) : (paid[k] || 0) + (Number(e.amount) || 0);   // đã trả TRONG kỳ này (chốt lại) → không trả lại, cũng không trừ lại
    else if (e.type === 'claw') clawed[k] = true;
  });
  function S(name) { return sales[name] || (sales[name] = { commission: 0, clawback: 0, carryIn: Math.min(0, Math.round(Number((carryIn || {})[name]) || 0)), net: 0, payable: 0, carryOut: 0, payItems: [], clawItems: [] }); }
  (lines || []).forEach(function (l) {
    if (!l) return; var k = key(l.orderId, l.sale), c = Math.round(Number(l.commission) || 0); byOrder[k] = l;
    if (_commPeriodOf_(l.date) !== period || l.refunded || c <= 0 || paid[k] !== undefined) return;
    var s = S(l.sale); s.commission += c; s.payItems.push({ orderId: l.orderId, amount: c });
  });
  Object.keys(paid).forEach(function (k) {
    var amt = Math.round(paid[k]); if (amt <= 0 || clawed[k]) return;
    var l = byOrder[k]; if (!l || !l.refunded) return;
    var s = S(l.sale); s.clawback -= amt; s.clawItems.push({ orderId: l.orderId, amount: -amt });
  });
  Object.keys(carryIn || {}).forEach(function (n) { S(n); });
  var totals = { commission: 0, clawback: 0, payable: 0, carryOut: 0 };
  Object.keys(sales).forEach(function (n) {
    var s = sales[n]; s.net = s.commission + s.clawback + s.carryIn; s.payable = Math.max(0, s.net); s.carryOut = Math.min(0, s.net);
    totals.commission += s.commission; totals.clawback += s.clawback; totals.payable += s.payable; totals.carryOut += s.carryOut;
  });
  return { period: period, sales: sales, totals: totals };
}
// Dòng sổ cần GHI khi chốt kỳ (để kỳ sau không trả/trừ trùng): pay cho từng đơn trả lần này, claw cho từng đơn trừ lần này.
function _commLedgerRows_(settle) {
  var rows = [];
  Object.keys(settle.sales).forEach(function (n) {
    var s = settle.sales[n];
    s.payItems.forEach(function (i) { rows.push({ orderId: i.orderId, sale: n, period: settle.period, type: 'pay', amount: i.amount }); });
    s.clawItems.forEach(function (i) { rows.push({ orderId: i.orderId, sale: n, period: settle.period, type: 'claw', amount: i.amount }); });
  });
  return rows;
}

// ── 7c bước 3: SỔ CHỐT KỲ (sheet CommLedger + CommClose) + action commCloseState / commClosePreview / commCloseSave (CHỈ ADMIN) ──
// Dòng hoa hồng từng đơn do CLIENT gửi lên (tính bằng chính luật Báo cáo E, xem js/99-h-comm-lines.js). Server: chống trả trùng theo (maBoDem, sale),
// tra trạng thái HIỆN TẠI của đơn theo mã bộ đếm (cột R "dữ liệu đơn") để trừ lại đơn đã trả mà nay Hủy/Hoàn, rồi _commSettle_. Chỉ GHI khi commCloseSave.
var SH_COMMLEDGER_ = 'CommLedger', COMMLEDGER_HEADERS_ = ['orderId', 'sale', 'period', 'type', 'amount', 'createdAt', 'createdBy'];
var SH_COMMCLOSE_ = 'CommClose', COMMCLOSE_HEADERS_ = ['period', 'closedAt', 'closedBy', 'totals', 'carryOut', 'rows'];
var COMMCLOSE_GET_ACTIONS_ = { commCloseState: 1 };
var COMMCLOSE_POST_ACTIONS_ = { commClosePreview: 1, commCloseSave: 1 };
// Hàm thuần. in: {period, lines, ledger, closed:[{period,carryOut:{sale:số âm}}], excluded:{maBoDem:true nếu đơn nay Hủy/Hoàn}, todayYmd}
// out: {ok, error?, settle, rows, dup, noCode, refundNow:[orderId...]}
function _commCloseCompute_(a) {
  var period = String(a.period || ''), closed = a.closed || [];
  if (!/^\d{4}-\d{2}$/.test(period)) return { ok: false, error: 'Ky khong hop le (can YYYY-MM).' };
  if (closed.some(function (c) { return c.period === period; })) return { ok: false, error: 'Ky ' + period + ' da chot roi.', code: 'CLOSED' };
  if (_commPeriodState_(period, a.todayYmd, [], COMMCLOSE_DEFAULT_.closeDay) === 'open') return { ok: false, error: 'Ky ' + period + ' chua ket thuc, chua chot duoc.', code: 'OPEN' };
  var ex = a.excluded || {}, seen = {}, lines = [], dup = 0, noCode = 0, refundNow = [];
  (a.lines || []).forEach(function (l) {
    var code = String(l && l.orderId || '').trim(), sale = String(l && l.sale || '').trim(), c = Math.round(Number(l && l.commission) || 0);
    if (!code || !sale) { noCode++; return; }
    var k = code + '|' + sale; if (seen[k]) { dup++; return; } seen[k] = 1;
    var rf = !!ex[code]; if (rf) refundNow.push(code);
    lines.push({ orderId: code, sale: sale, date: String(l.date || ''), commission: c, refunded: rf });
  });
  // đơn ĐÃ TRẢ ở kỳ trước nhưng không còn trong lines (B loại đơn Hủy/Hoàn) → thêm dòng refunded theo trạng thái hiện tại để _commSettle_ trừ lại
  var inLines = {}; lines.forEach(function (l) { inLines[l.orderId + '|' + l.sale] = 1; });
  (a.ledger || []).forEach(function (e) {
    if (!e || e.type !== 'pay' || String(e.period) >= period) return;
    var k = e.orderId + '|' + e.sale;
    if (inLines[k] || !ex[e.orderId]) return;
    inLines[k] = 1; lines.push({ orderId: e.orderId, sale: e.sale, date: '', commission: 0, refunded: true }); refundNow.push(e.orderId);
  });
  var prev = closed.filter(function (c) { return String(c.period) < period; }).sort(function (x, y) { return x.period < y.period ? -1 : 1; }).pop();
  var settle = _commSettle_(lines, a.ledger || [], period, prev ? prev.carryOut : null);
  return { ok: true, settle: settle, rows: _commLedgerRows_(settle), dup: dup, noCode: noCode, refundNow: refundNow, prevPeriod: prev ? prev.period : '' };
}
function _commLedgerReadAll_() {
  var sh = getSheet_(SH_COMMLEDGER_, COMMLEDGER_HEADERS_), last = sh.getLastRow();
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, COMMLEDGER_HEADERS_.length).getValues().map(function (r) { return { orderId: String(r[0]), sale: String(r[1]), period: String(r[2]), type: String(r[3]), amount: Number(r[4]) || 0 }; });
}
function _commClosedReadAll_() {
  var sh = getSheet_(SH_COMMCLOSE_, COMMCLOSE_HEADERS_), last = sh.getLastRow();
  return last < 2 ? [] : sh.getRange(2, 1, last - 1, COMMCLOSE_HEADERS_.length).getValues().map(function (r) {
    var co = {}; try { co = r[4] ? JSON.parse(r[4]) : {}; } catch (e) { co = {}; }
    var tt = {}; try { tt = r[3] ? JSON.parse(r[3]) : {}; } catch (e2) { tt = {}; }
    return { period: String(r[0]), closedAt: String(r[1]), closedBy: String(r[2]), totals: tt, carryOut: co };
  });
}
// Trạng thái HIỆN TẠI theo mã bộ đếm: {maBoDem: true} nếu có dòng "dữ liệu đơn" mang mã đó đang Hủy/Hoàn/Đã hoàn/Đang hoàn.
function _commExcludedByCode_(codes) {
  var want = {}; (codes || []).forEach(function (c) { want[String(c)] = 1; });
  var out = {}; if (!Object.keys(want).length) return out;
  readDonChiTiet_().forEach(function (o) { var c = String(o.maBoDem || '').trim(); if (c && want[c] && _donHasExcludedStatus_(o.trangThai)) out[c] = true; });
  return out;
}
function commCloseDoGet_(action, p) {
  try {
    var a = _khoAuth_(p); if (a.err) return a.err;
    if (String(a.user.role || '').toLowerCase() !== 'admin') return jsonOut_({ ok: false, error: 'Chi admin xem/chot ky hoa hong.', code: 'FORBIDDEN' });
    var closed = _commClosedReadAll_(), today = _vnYmd_(new Date());
    return jsonOut_({ ok: true, closed: closed, today: today, closeDay: COMMCLOSE_DEFAULT_.closeDay });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi doc chot ky: ' + (err && err.message || err) }); }
}
function commCloseDoPost_(action, d) {
  try {
    var a = _khoAuth_(d); if (a.err) return a.err;
    if (String(a.user.role || '').toLowerCase() !== 'admin') return jsonOut_({ ok: false, error: 'Chi admin chot ky hoa hong.', code: 'FORBIDDEN' });
    var pf = { t0: Date.now() };   // perf (ms TICH LUY, chi do — khong doi cach tinh): cho khoa, doc so, doc "du lieu don" tra don Huy/Hoan, tinh, ghi
    return _khoWithLock_(function () {
      pf.khoa = Date.now() - pf.t0;
      var codes = []; (d.lines || []).forEach(function (l) { if (l && l.orderId) codes.push(String(l.orderId).trim()); });
      var ledger = _commLedgerReadAll_(); ledger.forEach(function (e) { if (e.type === 'pay') codes.push(e.orderId); });
      var closedAll = _commClosedReadAll_(); pf.docSo = Date.now() - pf.t0; pf.soDong = (d.lines || []).length; pf.soSo = ledger.length;
      var exMap = _commExcludedByCode_(codes); pf.docDonHuyHoan = Date.now() - pf.t0;
      var res = _commCloseCompute_({ period: String(d.period || ''), lines: d.lines, ledger: ledger, closed: closedAll, excluded: exMap, todayYmd: _vnYmd_(new Date()) }); pf.tinh = Date.now() - pf.t0;
      if (!res.ok) return jsonOut_({ ok: false, error: res.error, code: res.code || '' });
      var by = _kpiMyNames_(a.user)[0] || '', now = new Date();
      if (action === 'commCloseSave') {
        var sh = getSheet_(SH_COMMLEDGER_, COMMLEDGER_HEADERS_);
        if (res.rows.length) {
          var vals = res.rows.map(function (r) { return [r.orderId, r.sale, r.period, r.type, r.amount, now, by]; }), rng = sh.getRange(sh.getLastRow() + 1, 1, vals.length, COMMLEDGER_HEADERS_.length);
          if (rng.setNumberFormat) rng.setNumberFormat('@');
          rng.setValues(vals);
        }
        var co = {}; Object.keys(res.settle.sales).forEach(function (n) { var c = res.settle.sales[n].carryOut; if (c < 0) co[n] = c; });
        getSheet_(SH_COMMCLOSE_, COMMCLOSE_HEADERS_).appendRow([res.settle.period, now, by, JSON.stringify(res.settle.totals), JSON.stringify(co), res.rows.length]);
        _loyaltyAudit_(by, 'comm-close', res.settle.period, '', 'payable=' + res.settle.totals.payable + ' claw=' + res.settle.totals.clawback + ' rows=' + res.rows.length);
      }
      pf.tong = Date.now() - pf.t0;
      try { Logger.log('commClose ' + action + ' period=' + res.settle.period + ' perf(ms tich luy)=' + JSON.stringify(pf)); } catch (eLg) {}
      return jsonOut_({ ok: true, saved: action === 'commCloseSave', settle: res.settle, rows: res.rows.length, dup: res.dup, noCode: res.noCode, refundNow: res.refundNow.length, prevPeriod: res.prevPeriod, perf: pf });
    });
  } catch (err) { return jsonOut_({ ok: false, error: 'Loi chot ky hoa hong: ' + (err && err.message || err) }); }
}

