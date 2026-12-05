// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  FILE THƯỞNG SALE THEO ĐÚNG LAYOUT "Thuong_T11_chuan.xlsx" (Duyên 02/12/2026). THUẦN: chỉ dựng mảng-của-mảng.
//  4 sheet: "Thưởng T<m> chuẩn" (mỗi dòng = 1 sale × 1 khoản thưởng; cột Mức thưởng = CÔNG THỨC tra sheet "Quy tắc", đã chia sẵn /1 sale),
//  "Quy tắc" (bảng viết tắt → mức thưởng, Online | Offline), "Tổng theo sale" (SUMIFS), "Cần check tay".
//  Mã đơn = ghi chú Pos (gồm cả mã Base NG…/BH…) VÀ cột riêng "Mã bộ đếm Pos"; thêm "Thưởng cả đơn (trước chia)" + "Số sale chia".
//  Đầu vào x = _srGBuildExport_(d) (js/12): x.detail theo dòng, x.review = đơn engine không tự quyết được.
// ═══════════════════════════════════════════════════════════════════════════════════════════════
var KT_BONUS_COL_ = { grp: 0, sale: 1, date: 4, scope: 6, program: 7, detail: 8, note: 9, amount: 10, counter: 11, nsp: 12, posR: 14, spDon: 15, spCT: 16, dtDon: 17, full: 18, nShare: 20 };

function _ktbCol_(i){ var s = ''; i = i + 1; while (i > 0){ var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
function _ktbNum_(v){ var n = Number(v); return isFinite(n) ? n : 0; }
function _ktbOneLine_(s){ return String(s == null ? '' : s).replace(/\s*[\r\n]+\s*/g, ' ⏎ ').trim(); }
function _ktbFirstLine_(s){ return String(s == null ? '' : s).split(/\r?\n/)[0].trim(); }
// Mã bộ đếm Pos: ưu tiên cột R của Pos (maBoDemR), rồi mã engine đã tính, rồi mã đầu trong ghi chú
function _ktbCounter_(row){
  var C = KT_BONUS_COL_, c = String(row[C.posR] || '').trim() || String(row[C.counter] || '').trim(); if (c) return c;
  try { if (typeof ktCodes_ === 'function'){ var l = ktCodes_(row[C.note]); return l.length ? l[0] : ''; } } catch (e) {}
  return '';
}
// Tên chương trình → viết tắt như bảng KT (THT/THMoon/10tr/V15tr/T21…). Không map được thì giữ nguyên tên (không làm hỏng file).
function _ktbAbbr_(prog, off, detail){
  var p = String(prog || '').normalize('NFC'), m;
  if (/Bậc số đơn/i.test(p)){ m = /bậc từ (\d+) đơn/i.exec(String(detail || '').normalize('NFC')); return m ? m[1] + ' đơn' : p; }
  var T = [[/combo 2/i, '10tr'], [/combo 3/i, '15tr'], [/combo 4/i, '20tr'], [/Bill vòng mix charm.*15tr/i, 'V15tr'], [/Bill vòng mix charm.*20tr/i, 'V20tr'], [/Moon/i, off ? 'THM' : 'THMoon'],
    [/Tourmaline \(Hồng/i, 'THT'], [/Aquamarine/i, 'THA'], [/Tourmaline cao cấp.*31tr/i, 'T31'], [/Tourmaline cao cấp.*21tr/i, 'T21']];
  for (var i = 0; i < T.length; i++) if (T[i][0].test(p)) return T[i][1];
  m = /(\d+)\s*triệu\/ngày/i.exec(p) || /đạt từ (\d+)\s*tr/i.exec(p); if (m) return m[1] + 'tr';
  if (/đơn đầu/i.test(p)) return 'Đơn đầu';
  return p;
}

function ktBonusSheets_(x, info){
  info = info || {};
  var C = KT_BONUS_COL_, det = (x.detail || []).slice(1), recs = [], rate = { on: {}, off: {} }, names = { on: {}, off: {} };
  det.forEach(function(r){
    var off = String(r[C.grp]) === 'Thử việc', sc = String(r[C.scope] || ''), prod = sc === 'Theo sản phẩm', ord = prod || sc === 'Theo đơn', d = String(r[C.detail] || '');
    var slm = /SL:\s*(\d+)/.exec(d), n = Math.max(1, _ktbNum_(r[C.nShare]) || 1), amount = _ktbNum_(r[C.amount]);
    var full = (r[C.full] === '' || r[C.full] == null) ? amount * n : _ktbNum_(r[C.full]);
    var sl = prod ? (slm ? +slm[1] : null) : (sc === 'Theo đơn' ? (r[C.nsp] === '' ? null : _ktbNum_(r[C.nsp])) : null);
    var k = r[C.dtDon] !== '' && r[C.dtDon] != null ? _ktbNum_(r[C.dtDon]) : null;
    if (k == null && sc === 'Theo ngày (doanh số)'){ var dm = /Doanh số ngày\s*([\d.,]+)/i.exec(d); k = dm ? _ktbNum_(dm[1].replace(/\D/g, '')) : null; }
    var sp = ord ? String(r[C.spDon] || r[C.spCT] || '') : (sc === 'Theo ngày (doanh số)' ? 'Thưởng doanh số ngày' : 'Thưởng số đơn/ngày — ' + d);
    var ab = _ktbAbbr_(r[C.program], off, d), t = off ? 'off' : 'on', base = full / ((prod && sl) ? sl : 1);
    if (rate[t][ab] == null){ rate[t][ab] = Math.round(base); names[t][ab] = String(r[C.program] || ''); }
    var dp = String(r[C.date] || '').split('-');
    recs.push({ sale: String(r[C.sale]), off: off, y: +dp[0] || 0, mo: +dp[1] || 0, day: +dp[2] || 0, date: String(r[C.date] || ''), ab: ab, amount: amount, n: n, full: full, sl: sl, prod: prod,
      code: ord ? (_ktbFirstLine_(r[C.note]) || _ktbCounter_(r)) : '', counter: ord ? _ktbCounter_(r) : '', sp: sp.slice(0, 200), k: k, dayLevel: !ord });
  });
  recs.sort(function(a, b){ return (a.date || '').localeCompare(b.date || '') || a.sale.localeCompare(b.sale, 'vi') || a.code.localeCompare(b.code); });

  var months = {}; recs.forEach(function(r){ if (r.mo) months[r.mo] = 1; });
  var mk = Object.keys(months), tag = (mk.length === 1) ? ('T' + mk[0]) : '', sheetName = tag ? 'Thưởng ' + tag + ' chuẩn' : 'Thưởng chuẩn', q = "'" + sheetName + "'";
  var ruleOn = Object.keys(rate.on), ruleOff = Object.keys(rate.off), nOn = Math.max(ruleOn.length, 1) + 1, nOff = Math.max(ruleOff.length, 1) + 1;

  // 1) Sheet chính
  var head = ['STT', 'Tên Sale', 'Ngày nhận thưởng', 'Tháng thưởng', 'Phân loại thưởng', 'Mức thưởng (đ) — đã chia /1 sale', 'Mã đơn (ghi chú Pos + mã Base)', 'Sản phẩm', 'Số lượng SP', 'Giá trị đơn (đ)', 'Bảng áp dụng', 'Mã bộ đếm Pos', 'Thưởng cả đơn (đ, trước chia)', 'Số sale chia'];
  var main = [head], totalAmt = 0;
  recs.forEach(function(r, i){
    var row = i + 2, tb = r.off ? rate.off : rate.on, base = tb[r.ab], expect = (base != null) ? base * ((r.prod && r.sl) ? r.sl : 1) / r.n : null, F;
    if (expect != null && Math.abs(expect - r.amount) <= 1){
      var A = r.off ? '$E$2:$E$' + nOff : '$A$2:$A$' + nOn, V = r.off ? '$G$2:$G$' + nOff : '$C$2:$C$' + nOn;
      F = { t: 'n', v: r.amount, f: 'INDEX(\'Quy tắc\'!' + V + ',MATCH(E' + row + ',\'Quy tắc\'!' + A + ',0))' + ((r.prod && r.sl) ? '*I' + row : '') + (r.n > 1 ? '/' + r.n : '') };
    } else F = r.amount;
    totalAmt += r.amount;
    main.push([i + 1, r.sale, r.day, r.mo, r.ab, F, r.code || null, r.sp || null, r.dayLevel ? null : r.sl, r.k, r.off ? 'Thử việc (offline)' : 'Chính thức (online)', r.counter || null, Math.round(r.full), r.n]);
  });
  var last = recs.length + 1;
  main.push(['', 'TỔNG', '', '', '', recs.length ? { t: 'n', v: Math.round(totalAmt), f: 'SUM(F2:F' + last + ')' } : 0]);
  main.push([]);
  main.push(['', 'Mỗi dòng = 1 sale × 1 khoản thưởng; đơn nhiều sale: cột F đã là thưởng/1 sale (= thưởng cả đơn ở cột M chia số sale ở cột N). Ngày tính = ngày lên đơn trên Base. Kỳ: ' + (info.dateFrom || '') + ' → ' + (info.dateTo || '') + '.']);
  var items = [{ name: sheetName, rows: main, mode: 'num', widths: [6, 32, 11, 9, 14, 17, 34, 60, 10, 16, 18, 18, 18, 9] }];

  // 2) Quy tắc (bảng viết tắt suy ra từ chính các lượt thưởng)
  var qr = [['ONLINE / CHÍNH THỨC — Viết tắt', 'Nội dung thưởng', 'Mức thưởng (đ)', '', 'OFFLINE / THỬ VIỆC — Viết tắt', 'Nội dung thưởng', 'Mức thưởng (đ)']];
  for (var i = 0; i < Math.max(ruleOn.length, ruleOff.length); i++){
    var a = ruleOn[i], b = ruleOff[i];
    qr.push([a || '', a ? names.on[a] : '', a ? rate.on[a] : '', '', b || '', b ? names.off[b] : '', b ? rate.off[b] : '']);
  }
  qr.push([]); qr.push(['Mức thưởng = mức 1 sản phẩm / 1 bill trước khi chia sale. Cột Mức thưởng ở sheet chính tra bảng này.']);
  items.push({ name: 'Quy tắc', rows: qr, mode: 'num', widths: [26, 40, 16, 3, 26, 40, 16] });

  // 3) Tổng theo sale (SUMIFS theo sheet chính; Sale 0 thưởng lấy thêm từ x.summary)
  var tot = {}, order = [];
  recs.forEach(function(r){ if (!tot[r.sale]){ tot[r.sale] = { off: r.off, sum: 0 }; order.push(r.sale); } tot[r.sale].sum += r.amount; });
  (x.summary || []).slice(1).forEach(function(r){ if (r[1] && !/TỔNG/.test(String(r[0])) && !tot[r[1]]){ tot[r[1]] = { off: String(r[0]) === 'Thử việc', sum: 0 }; order.push(r[1]); } });
  order.sort(function(a, b){ return tot[b].sum - tot[a].sum; });
  var sm = [['Tên Sale', 'Bảng áp dụng', 'Tổng thưởng' + (tag ? ' ' + tag : '') + ' (đ)', 'Số khoản']];
  order.forEach(function(nm, i){
    var rr = i + 2, cnt = recs.filter(function(r){ return r.sale === nm; }).length;
    sm.push([nm, tot[nm].off ? 'Thử việc (offline)' : 'Chính thức (online)', { t: 'n', v: Math.round(tot[nm].sum), f: 'SUMIFS(' + q + '!$F$2:$F$' + last + ',' + q + '!$B$2:$B$' + last + ',A' + rr + ')' }, { t: 'n', v: cnt, f: 'COUNTIFS(' + q + '!$B$2:$B$' + last + ',A' + rr + ')' }]);
  });
  var e = order.length + 1;
  sm.push(order.length ? ['TỔNG', '', { t: 'n', v: Math.round(totalAmt), f: 'SUM(C2:C' + e + ')' }, { t: 'n', v: recs.length, f: 'SUM(D2:D' + e + ')' }] : ['(chưa có Sale nào có thưởng trong kỳ)']);
  items.push({ name: 'Tổng theo sale', rows: sm, mode: 'num', widths: [34, 20, 20, 10] });

  // 4) Cần check tay (chỉ đơn engine thật sự không tự quyết được; đơn chuỗi vòng mix charm KHÔNG còn nằm đây — tính thẳng thưởng vòng mix charm)
  var rv = (x.review || []).slice().sort(function(a, b){ return String(a.date).localeCompare(String(b.date)) || String(a.sale).localeCompare(String(b.sale)); });
  var ck = [['Sale', 'Ngày', 'Mã đơn', 'Lý do cần check', 'Ghi chú Pos']];
  rv.forEach(function(r){ ck.push([r.sale, r.date, r.counter || '', (r.reasons || []).join('; '), _ktbOneLine_(r.ghiChu).slice(0, 200)]); });
  ck.push([]); ck.push([rv.length ? 'Số dòng cần check tay: ' + rv.length + ' (engine không tự quyết được).' : '(không có đơn nào cần check tay)']);
  items.push({ name: 'Cần check tay', rows: ck, mode: 'num', widths: [30, 12, 26, 70, 60] });
  return items;
}

if (typeof module !== 'undefined' && module.exports) module.exports = { ktBonusSheets_: ktBonusSheets_ };
