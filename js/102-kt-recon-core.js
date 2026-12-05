// ═══════════════════════════════════════════════════════════════════════════════════════════════
//  ĐỐI SOÁT CRM ↔ KẾ TOÁN CUỐI THÁNG — LÕI THUẦN (bước 1/3, Duyên yêu cầu 2026-12-01)
//
//  Bối cảnh: cuối tháng kế toán gửi file (vd CHECK_DTHU_THANG_10.xlsx: sheet "ĐƠN PT" = export Pos gốc, "ĐƠN MP" = shop mỹ phẩm,
//  "Trang_tính1" = sổ doanh thu kế toán CHỐT: Thẻ / Ghi chú nội bộ / Nguồn / Giá trị + tổng từng sale, "đơn huỷ" = đơn huỷ tháng trước).
//  CRM cũng lấy từ đúng file Pos của công ty → muốn biết "kế toán thiếu đơn hay lệch" rồi ra báo cáo chuẩn (đơn kế toán CÓ THÊM mà CRM không có thì tự coi là đúng).
//
//  KHOÁ ĐỐI SOÁT = MÃ BỘ ĐẾM đầu tiên trong "Ghi chú nội bộ" (vd 765T10/2026, NG141T10, BH442T10) — bỏ năm để chịu được gõ cụt ("NG102T10/202");
//  không có mã bộ đếm thì dùng mã quầy M12345. Cả 2 bên đều GỘP THEO MÃ rồi so TỔNG (kế toán hay tách 1 đơn thành 2 dòng hoặc ghép đơn).
//  Toàn bộ hàm ở đây THUẦN (không đụng DOM/XLSX/mạng) → test bằng Node: tools/test-kt-recon.js. UI + xuất Excel: js/103-kt-recon-ui.js.
//  Không sửa hàm dùng chung nào; chỉ cần 1 hàm trong gas_v13.js đã có (_extractCounterCodes_) được PORT sang đây (cùng regex).
// ═══════════════════════════════════════════════════════════════════════════════════════════════
var KT_TOL_ = 1;   // sai số cho phép (đ) khi coi 2 số là bằng nhau

function ktFold_(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/\s+/g, ' ').trim(); }
function ktNum_(v){
  if (typeof v === 'number') return isFinite(v) ? v : 0;
  if (v === null || v === undefined || v === '') return 0;
  var s = String(v).replace(/[^\d,.\-]/g, '');
  if (!s) return 0;
  if (/,\d{1,2}$/.test(s) && s.indexOf('.') >= 0) s = s.replace(/\./g, '').replace(',', '.');   // 1.234,5
  else s = s.replace(/[,.](?=\d{3}(\D|$))/g, '');                                                // 1,234,567 / 1.234.567
  var n = parseFloat(s); return isFinite(n) ? n : 0;
}
function ktR2_(n){ return Math.round((Number(n) || 0) * 100) / 100; }

// ── Mã bộ đếm (PORT của _extractCounterCodes_ / _storeCodesFromNote_ trong gas_v13.js — giữ cùng regex) ──────────────────────
var KT_CODE_INNER_ = '[A-Za-z]{0,3}\\d{1,6}[A-Za-z]{0,3}T\\d{1,2}(?:\\/\\d{2,4})?';
var KT_CODE_RE_SRC_ = '(^|[^A-Za-z0-9])(' + KT_CODE_INNER_ + ')(?![A-Za-z0-9])';
var KT_M_RE_SRC_ = '(^|[^A-Za-z0-9])(M\\d{3,7})(?![A-Za-z0-9])';
function ktNormCode_(c){ return String(c || '').replace(/\s+/g, '').toUpperCase(); }
function ktNoYear_(c){ return String(c).replace(/\/\d{2,4}$/, ''); }
function ktCodes_(text){
  var out = [], seen = {};
  if (text === null || text === undefined || text === '') return out;
  var str = String(text), m, re = new RegExp(KT_CODE_RE_SRC_, 'gi');   // 'gi': kế toán hay gõ thường "765t10" (GAS dùng 'g' — ở đây rộng hơn có chủ ý)
  while ((m = re.exec(str)) !== null){
    var c = ktNormCode_(m[2]);
    if (c && !seen[c]){ seen[c] = true; out.push(c); }
    re.lastIndex = m.index + m[1].length + m[2].length;
  }
  var re2 = new RegExp(KT_M_RE_SRC_, 'gi');
  while ((m = re2.exec(str)) !== null){
    var c2 = ktNormCode_(m[2]);
    if (!seen[c2]){ seen[c2] = true; out.push(c2); }
    re2.lastIndex = m.index + m[1].length + m[2].length;
  }
  return out;
}
// Khoá đối soát của 1 ghi chú: mã đầu tiên (đã bỏ năm). Rỗng nếu ghi chú không có mã.
function ktKey_(note){ var c = ktCodes_(note); return c.length ? ktNoYear_(c[0]) : ''; }
// THÁNG của mã bộ đếm: đuôi "T<tháng>" ("1059T10" = tháng 10, "NG102T10/2026" = tháng 10, "5T9" = tháng 9; chấp nhận cả khoá có /năm). Không có đuôi hợp lệ (vd "M444") → ''.
function ktCodeMonth_(key){ var m = /T(\d{1,2})(?:\/\d{2,4})?$/i.exec(String(key == null ? '' : key)); if (!m) return ''; var n = parseInt(m[1], 10); return (n >= 1 && n <= 12) ? String(n) : ''; }
// Tháng đang đối soát: opts.month ('11' / 11 / '2026-11') nếu có; không thì THÁNG PHỔ BIẾN NHẤT trong các mã của file kế toán (file T11 → mã T11). Hoà hoặc không có mã → '' (không lọc theo tháng).
function ktRefMonth_(optMonth, codes){
  if (optMonth != null && optMonth !== ''){ var mm = /(\d{1,2})\s*$/.exec(String(optMonth)); if (mm){ var n = parseInt(mm[1], 10); if (n >= 1 && n <= 12) return String(n); } }
  var freq = {}, best = '', bestN = 0, tie = false;
  (codes || []).forEach(function(k){ var m = ktCodeMonth_(k); if (!m) return; freq[m] = (freq[m] || 0) + 1; });
  Object.keys(freq).forEach(function(m){ if (freq[m] > bestN){ best = m; bestN = freq[m]; tie = false; } else if (freq[m] === bestN) tie = true; });
  return tie ? '' : best;
}

// Khoá đối soát CÓ NĂM (Duyên 02/12: đối soát phải theo đúng năm — 1179T11/2026 ≠ 1179T11/2025, sang năm là /2027).
// Năm lấy theo thứ tự: (1) năm ghi trong mã (/2026 hoặc /26; "/202" gõ dở = không rõ) → (2) năm của ngày đơn (mã Tn ghi ở tháng nhỏ hơn ≥6 tháng = năm trước,
// vd T12 đơn ngày 02/01) → (3) defYear (năm cuối khoảng ngày đối soát) → không có gì thì để khoá không năm. Mã quầy M12345 không có năm.
function ktKeyY_(note, ymd, defYear){
  var c = ktCodes_(note); if (!c.length) return '';
  var code = c[0], m = /^(.*)\/(\d{2,4})$/.exec(code), base = m ? m[1] : code, yr = 0;
  if (/^M\d/.test(base)) return base;
  if (m){ var t = m[2]; if (t.length === 4) yr = Number(t); else if (t.length === 2) yr = 2000 + Number(t); }
  if (!yr){
    var d = /^(\d{4})-(\d{2})/.exec(String(ymd || '')), tm = /T(\d{1,2})$/.exec(base);
    if (d){ yr = Number(d[1]); if (tm && Number(tm[1]) - Number(d[2]) >= 6) yr -= 1; }
    else if (defYear) yr = Number(defYear);
  }
  return yr ? base + '/' + yr : base;
}

// ── Tên sale: tách theo dấu phẩy, CHỈ giữ token không có khoảng trắng (username Pancake không có dấu cách — cùng luật _donSaleNamesFromThe_) ──
function ktSales_(the){
  var out = [], seen = {};
  String(the == null ? '' : the).split(/[,;\n]+/).forEach(function(t){
    t = t.trim(); if (!t || /\s/.test(t)) return;
    var k = ktFold_(t); if (seen[k]) return; seen[k] = 1; out.push(t);
  });
  return out;
}
// saleBanValid của CRM đã là TÊN CHÍNH của người (_saleCanonOrders_), có thể CÓ dấu cách ("Mai Ninh", "Hoàng Kiều") → chỉ tách theo dấu phẩy, KHÔNG áp luật "token không dấu cách"
// (luật đó chỉ dành cho cột Thẻ Pancake thô). Dùng nhầm luật thẻ ở đây làm rơi sạch sale tên có dấu cách → ~1.450 đơn T11 hiện "chưa gán sale".
function ktSalesCanon_(str){
  var out = [], seen = {};
  String(str == null ? '' : str).split(/[,;\n]+/).forEach(function(t){ t = t.trim(); if (!t) return; var k = ktFold_(t); if (seen[k]) return; seen[k] = 1; out.push(t); });
  return out;
}
function ktSaleSetKey_(arr){ return (arr || []).map(ktFold_).sort().join('|'); }

// ── Đọc workbook kế toán ────────────────────────────────────────────────────────────────────────────────────────────────────
// sheets = [{ name, rows: mảng-của-mảng }] (từ XLSX.utils.sheet_to_json(ws,{header:1,raw:true,defval:null})).
function ktFindHeader_(rows, needs){
  for (var i = 0; i < Math.min(rows.length, 8); i++){
    var cells = (rows[i] || []).map(ktFold_), idx = {}, ok = true;
    for (var n = 0; n < needs.length; n++){
      var want = needs[n], at = -1;
      for (var c = 0; c < cells.length; c++){ if (cells[c] && (cells[c] === want || cells[c].indexOf(want) === 0)) { at = c; break; } }
      if (at < 0){ ok = false; break; } idx[want] = at;
    }
    if (ok) return { row: i, idx: idx, cells: cells };
  }
  return null;
}
function ktParseDate_(v){   // dd/mm/yyyy (có thể kèm giờ) | Date | số serial Excel → 'yyyy-mm-dd' | ''
  if (v instanceof Date && !isNaN(v)) return v.getFullYear() + '-' + ('0' + (v.getMonth() + 1)).slice(-2) + '-' + ('0' + v.getDate()).slice(-2);
  var s = String(v == null ? '' : v), m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  return '';
}
function ktParseWorkbook_(sheets){
  var out = { ledger: [], pos: [], mp: [], cancel: [], saleTotals: [], sheetsUsed: {}, warnings: [], dateFrom: '', dateTo: '' };
  (sheets || []).forEach(function(sh){
    var rows = sh.rows || [];
    var hPos = ktFindHeader_(rows, ['ma don hang', 'ghi chu noi bo', 'gia tri don hang sau giam gia', 'the']);
    var hLed = ktFindHeader_(rows, ['ghi chu noi bo', 'gia tri don hang sau giam gia', 'the']);
    var hCan = ktFindHeader_(rows, ['ma bo dem', 'dthu huy']);
    if (hPos){   // export Pos gốc (ĐƠN PT / ĐƠN MP)
      var I = hPos.idx, cells = hPos.cells, col = function(name){ for (var c = 0; c < cells.length; c++) if (cells[c] === name || cells[c].indexOf(name) === 0) return c; return -1; };
      var cDate = col('ngay tao don'), cStat = col('trang thai'), cName = col('khach hang'), cPhone = col('so dien thoai'), cSrc = col('nguon don'), cProc = col('nguoi xu ly');
      var list = [];
      for (var r = hPos.row + 1; r < rows.length; r++){
        var x = rows[r]; if (!x) continue;
        var note = x[I['ghi chu noi bo']], val = x[I['gia tri don hang sau giam gia']], the = x[I['the']];
        if ((note == null || note === '') && (val == null || val === '') && (the == null || the === '')) continue;
        list.push({ sheet: sh.name, row: r + 1, madon: x[I['ma don hang']], the: the == null ? '' : String(the), note: note == null ? '' : String(note), value: ktNum_(val),
          date: cDate >= 0 ? ktParseDate_(x[cDate]) : '', status: cStat >= 0 ? (x[cStat] == null ? '' : String(x[cStat])) : '', name: cName >= 0 ? x[cName] : '', phone: cPhone >= 0 ? x[cPhone] : '',
          source: cSrc >= 0 ? x[cSrc] : '', handler: cProc >= 0 ? x[cProc] : '' });
      }
      // "ĐƠN MP" = shop mỹ phẩm: Pos mã đơn riêng, không nằm trong sổ doanh thu/CRM Pos → tách riêng để không lẫn
      var isMp = /(^|[^a-z])mp([^a-z]|$)/.test(ktFold_(sh.name)) && !/pt/.test(ktFold_(sh.name));
      (isMp ? out.mp : out.pos).push.apply(isMp ? out.mp : out.pos, list);
      out.sheetsUsed[isMp ? 'mp' : 'pos'] = (out.sheetsUsed[isMp ? 'mp' : 'pos'] ? out.sheetsUsed[isMp ? 'mp' : 'pos'] + ', ' : '') + sh.name;
    } else if (hLed){   // sổ doanh thu kế toán chốt (Trang_tính1)
      var I2 = hLed.idx, cc2 = hLed.cells, cNg = -1, cTs = -1, cTot = -1;
      for (var c = 0; c < cc2.length; c++){
        if (cNg < 0 && cc2[c].indexOf('nguon don') === 0) cNg = c;
        if (cTs < 0 && cc2[c] === 'ten sale') cTs = c;
        if (cTot < 0 && cc2[c] === 'tong') cTot = c;
      }
      for (var r2 = hLed.row + 1; r2 < rows.length; r2++){
        var y = rows[r2]; if (!y) continue;
        var n2 = y[I2['ghi chu noi bo']], v2 = y[I2['gia tri don hang sau giam gia']], t2 = y[I2['the']];
        // Sổ chốt T11: mỗi sale 1 CỘT (cột "Thẻ" + các cột trống tiêu đề màu đỏ bên phải, tới trước "Ghi chú nội bộ") → gộp mọi ô có tên
        var cT = I2['the'], cN = I2['ghi chu noi bo'];
        if (cN > cT + 1){ var tp = []; for (var k = cT; k < cN; k++){ var tv = y[k]; if (tv != null && String(tv).trim() !== '') tp.push(String(tv).trim()); } t2 = tp.join(', '); }
        if (!((n2 == null || n2 === '') && (v2 == null || v2 === '') && (t2 == null || t2 === '')))
          out.ledger.push({ sheet: sh.name, row: r2 + 1, the: t2 == null ? '' : String(t2), note: n2 == null ? '' : String(n2), value: ktNum_(v2), source: cNg >= 0 && y[cNg] != null ? String(y[cNg]) : '' });
        if (cTs >= 0 && cTot >= 0 && y[cTs] != null && String(y[cTs]).trim() !== '' && ktFold_(y[cTs]) !== 'ten sale')
          out.saleTotals.push({ sale: String(y[cTs]).trim(), total: ktNum_(y[cTot]) });
      }
      out.sheetsUsed.ledger = sh.name;
    } else if (hCan){   // đơn huỷ tháng trước
      var cs = hCan.cells, cS = -1, cK = -1, cV = -1;
      for (var q = 0; q < cs.length; q++){
        if (cS < 0 && cs[q] === 'sale') cS = q;
        if (cK < 0 && cs[q].indexOf('kenh') === 0) cK = q;
        if (cV < 0 && cs[q].indexOf('dthu huy') === 0) cV = q;
      }
      var cCode = hCan.idx['ma bo dem'];
      for (var r3 = hCan.row + 1; r3 < rows.length; r3++){
        var z = rows[r3]; if (!z || z[cCode] == null || String(z[cCode]).trim() === '') continue;
        out.cancel.push({ sheet: sh.name, row: r3 + 1, sale: cS >= 0 && z[cS] != null ? String(z[cS]).trim() : '', code: String(z[cCode]).trim(), kenh: cK >= 0 && z[cK] != null ? String(z[cK]) : '', value: ktNum_(z[cV]) });
      }
      out.sheetsUsed.cancel = sh.name;
    }
  });
  var ds = out.pos.map(function(o){ return o.date; }).filter(Boolean).sort();
  if (ds.length){ out.dateFrom = ds[0]; out.dateTo = ds[ds.length - 1]; }
  if (!out.ledger.length) out.warnings.push('Không tìm thấy sheet sổ doanh thu kế toán (cột "Thẻ" + "Ghi chú nội bộ" + "Giá trị đơn hàng sau giảm giá" + "Tên sale/TỔNG"). Sẽ đối soát bằng sheet Pos gốc nếu có.');
  if (!out.ledger.length && !out.pos.length) out.warnings.push('Không nhận ra sheet nào của file kế toán — kiểm tra đúng file chưa.');
  return out;
}

// ── Gộp theo mã ─────────────────────────────────────────────────────────────────────────────────────────────────────────────
// items: [{ note, value, sales:[…], … }] → { map: key → {key, note, rows, value, sales:{khoá-người→tên}, items[]}, noKey: [items] }
// canon(name) → khoá NGƯỜI (tên hiển thị CRM "Mai Ninh" và tài khoản Pancake "ninhnga99" cùng 1 người → cùng khoá). Mặc định = tên viết thường bỏ dấu.
function ktGroup_(items, canon, defYear){
  canon = canon || ktFold_;
  var map = {}, order = [], noKey = [];
  items.forEach(function(it){
    var k = ktKeyY_(it.note, ktParseDate_(it.date), defYear);
    if (!k){ noKey.push(it); return; }
    var g = map[k]; if (!g){ g = map[k] = { key: k, note: it.note, rows: 0, value: 0, sales: {}, items: [] }; order.push(k); }
    g.rows++; g.value += Number(it.value) || 0; g.items.push(it);
    (it.sales || []).forEach(function(s){ var ck = canon(s); if (!g.sales[ck]) g.sales[ck] = s; });
  });
  return { map: map, order: order, noKey: noKey };
}
// Tiền chia đều cho các sale trong thẻ (luật "chia đều theo cột Thẻ" của CRM/kế toán). Thẻ rỗng → "(chưa gán sale)".
function ktSplitBySale_(items, canon){
  canon = canon || ktFold_;
  var out = {};
  items.forEach(function(it){
    var s = (it.sales && it.sales.length) ? it.sales : ['(chưa gán sale)'], v = Number(it.value) || 0;
    s.forEach(function(n){ var k = canon(n); if (!out[k]) out[k] = { sale: n, value: 0, orders: 0 }; out[k].value += v / s.length; out[k].orders += 1 / s.length; });
  });
  return out;
}
function ktKeysOf_(g){ return g ? Object.keys(g.sales).sort() : []; }
function ktNamesOf_(g){ return g ? Object.keys(g.sales).map(function(x){ return g.sales[x]; }) : []; }

// ── ĐỐI SOÁT ───────────────────────────────────────────────────────────────────────────────────────────────────────────────
// kt   = kết quả ktParseWorkbook_
// crm  = mảng đơn Báo cáo B (dB.orders) — giá trị so sánh = giá Pos GỐC (giaTriPos nếu đơn đã ghép Base, ngược lại giaTriSauGiam)
// crmBySale = dB.bySale (để đối chiếu thêm với số bảng "Theo Sale" của B), tuỳ chọn
// opts (tuỳ chọn, Duyên 02/12: "chỉ quan tâm đội sale, ngoài đội sale bỏ qua"):
//   canon(name) → khoá người (gộp tên hiển thị ↔ tài khoản Pancake); inScope(khoá) → true nếu người thuộc đội sale (Phòng kinh doanh online + offline);
//   label(khoá) → tên hiển thị. Đơn/dòng KHÔNG có sale nào thuộc đội (cả 2 bên) bị bỏ khỏi đối soát, chỉ đếm ở tot.outScope.
function ktReconcile_(kt, crm, crmBySale, opts){
  opts = opts || {};
  var tol = KT_TOL_, canon = opts.canon || ktFold_, inScope = opts.inScope || null;
  var ktSource = kt.ledger.length ? 'ledger' : 'pos';
  var ktItems0 = (ktSource === 'ledger' ? kt.ledger : kt.pos).map(function(o){ return Object.assign({}, o, { sales: ktSales_(o.the) }); });
  var crmItems0 = (crm || []).map(function(o){
    var v = (o.giaTriPos != null) ? Number(o.giaTriPos) : Number(o.giaTriSauGiam);
    return { note: o.ghiChu || '', value: isFinite(v) ? v : 0, sales: (o.saleBanValid != null && String(o.saleBanValid).trim() !== '') ? ktSalesCanon_(o.saleBanValid) : ktSales_(o.theSale), the: o.theSale || '', date: o.ngayTaoDon || '', status: o.trangThai || '', name: o.khachHang || '', phone: o.soDienThoai || '',
      source: o.nguonDon || '', posRow: o.posRow || '', reportValue: Number(o.giaTriSauGiam) || 0 };
  });
  function itemIn(it){ if (!inScope) return true; return (it.sales || []).some(function(s){ return inScope(canon(s)); }); }
  var dy = Number(opts.defYear) || 0;
  if (!dy){   // không ai truyền năm: lấy năm xuất hiện nhiều nhất trong ngày đơn / mã có năm của 2 bên (đối soát 1 kỳ = 1 năm)
    var yc = {}; function yv(y){ if (y >= 2000 && y <= 2100) yc[y] = (yc[y] || 0) + 1; }
    ktItems0.concat(crmItems0).forEach(function(it){ var d = /^(\d{4})/.exec(ktParseDate_(it.date)); if (d) yv(Number(d[1])); var cc = ktCodes_(it.note)[0], mm = cc && /\/(\d{4})$/.exec(cc); if (mm) yv(Number(mm[1])); });
    Object.keys(yc).forEach(function(y){ if (!dy || yc[y] > yc[dy]) dy = Number(y); });
  }   // năm đối soát (UI truyền năm cuối khoảng ngày) — dùng khi mã & ngày đơn đều không cho biết năm
  var K0 = ktGroup_(ktItems0, canon, dy), C0 = ktGroup_(crmItems0, canon, dy), P0 = ktGroup_(kt.pos.map(function(o){ return Object.assign({}, o, { sales: ktSales_(o.the) }); }), canon, dy);
  // Phạm vi đội sale theo MÃ: mã thuộc đội nếu BẤT KỲ bên nào (KT / CRM / Pos gốc của file KT) gắn mã đó với 1 người trong đội
  var keyIn = {};
  [K0, C0, P0].forEach(function(G){ G.order.forEach(function(k){ if (keyIn[k]) return; if (!inScope || Object.keys(G.map[k].sales).some(inScope)) keyIn[k] = true; }); });
  var out = { ktCodes: 0, ktValue: 0, crmCodes: 0, crmValue: 0, ktNoKey: 0, ktNoKeyValue: 0, crmNoKey: 0, crmNoKeyValue: 0 };
  function scoped(G, codesF, valF, nkF, nkvF){
    var order = [], map = {}, noKey = [];
    G.order.forEach(function(k){ if (keyIn[k]){ order.push(k); map[k] = G.map[k]; } else { out[codesF]++; out[valF] += G.map[k].value; } });
    G.noKey.forEach(function(it){ if (itemIn(it)) noKey.push(it); else { out[nkF]++; out[nkvF] += Number(it.value) || 0; } });
    return { order: order, map: map, noKey: noKey };
  }
  var K = scoped(K0, 'ktCodes', 'ktValue', 'ktNoKey', 'ktNoKeyValue'), C = scoped(C0, 'crmCodes', 'crmValue', 'crmNoKey', 'crmNoKeyValue'), posG = { order: P0.order.filter(function(k){ return keyIn[k]; }), map: P0.map, noKey: [] };
  // CRM x2 (Duyên 02/12: 722T11, 442T11, 286T11 CRM gấp đôi KT): cùng 1 mã có >1 dòng CRM GIỐNG HỆT nhau (cùng SĐT + ngày + giá trị + ghi chú) = bản sao của 1 đơn Pos.
  // Chỉ gộp về 1 dòng khi việc đó làm tổng CRM KHỚP kế toán (KT có ít dòng hơn) — không đoán mò; nếu không khớp thì giữ nguyên để người dùng thấy lệch thật.
  var dupFixed = {};
  C.order.forEach(function(k){
    var g = C.map[k], a = K.map[k]; if (!a || g.rows < 2 || a.rows >= g.rows || Math.abs(a.value - g.value) <= tol) return;
    var sig = {}, uniq = [];
    g.items.forEach(function(it){ var s2 = [String(it.phone || '').replace(/\D/g, ''), it.date, ktR2_(it.value), ktNormCode_(it.note)].join('|'); if (sig[s2]) return; sig[s2] = 1; uniq.push(it); });
    if (uniq.length === g.rows) return;
    var v = 0; uniq.forEach(function(it){ v += Number(it.value) || 0; });
    if (Math.abs(a.value - v) > tol) return;
    dupFixed[k] = { before: g.rows, after: uniq.length, beforeValue: ktR2_(g.value) };
    C.map[k] = Object.assign({}, g, { rows: uniq.length, value: v, items: uniq });
  });
  var ktItems = [], crmItems = [];
  K.order.forEach(function(k){ K.map[k].items.forEach(function(it){ ktItems.push(it); }); }); K.noKey.forEach(function(it){ ktItems.push(it); });
  C.order.forEach(function(k){ C.map[k].items.forEach(function(it){ crmItems.push(it); }); }); C.noKey.forEach(function(it){ crmItems.push(it); });
  var rows = [], seen = {};
  var refMonth = ktRefMonth_(opts.month, K0.order);   // mã THÁNG KHÁC với tháng đang đối soát → không tính là kế toán thiếu (Duyên 02/12: 1059T10 khi đối soát T11)
  var cnt = { khop: 0, lechGiaTri: 0, lechSale: 0, chiKT: 0, chiCRM: 0, ngoaiKy: 0 }, sum = { khop: 0, lechGiaTri: 0, lechSale: 0, chiKT: 0, chiCRM: 0, ngoaiKy: 0 };
  function first(g, f){ for (var i = 0; i < g.items.length; i++) if (g.items[i][f]) return g.items[i][f]; return ''; }
  function push(k){
    if (seen[k]) return; seen[k] = 1;
    var a = K.map[k], b = C.map[k], p = posG.map[k], st, diff = 0, why = '';
    var sa = ktNamesOf_(a), sb = ktNamesOf_(b), ka = ktKeysOf_(a).join('|'), kb = ktKeysOf_(b).join('|');
    if (a && b){
      diff = ktR2_(a.value - b.value);
      if (Math.abs(diff) > tol){ st = 'LECH_GIA_TRI'; why = diff > 0 ? 'Kế toán ghi CAO hơn CRM ' + Math.abs(diff) + 'đ' : 'Kế toán ghi THẤP hơn CRM ' + Math.abs(diff) + 'đ'; if (a.rows > 1 || b.rows > 1) why += ' (KT ' + a.rows + ' dòng / CRM ' + b.rows + ' dòng)'; }
      else if (ka !== kb){ st = 'LECH_SALE'; why = 'Giá trị khớp nhưng thẻ sale khác: KT [' + sa.join(', ') + '] ≠ CRM [' + sb.join(', ') + ']'; }
      else st = 'KHOP';
    } else if (a){ st = 'CHI_KT'; diff = ktR2_(a.value); why = 'Kế toán có thêm đơn mà CRM không có mã này — coi là ĐÚNG, không đối soát (có thể đơn bị CRM loại: hủy/hoàn, gốc Base thất bại, ngoài khoảng ngày)'; }
    else {
      var cm = ktCodeMonth_(k);
      if (cm && refMonth && cm !== refMonth){ st = 'NGOAI_KY'; diff = ktR2_(-b.value); why = 'Mã ' + k + ' thuộc THÁNG ' + cm + ', đang đối soát THÁNG ' + refMonth + ' — không tính là kế toán thiếu (kế toán chốt đơn này ở tháng ' + cm + ')'; }
      else { st = 'CHI_CRM'; diff = ktR2_(-b.value); why = 'Kế toán không có dòng mang mã này — KẾ TOÁN THIẾU'; }
    }
    var row = { key: k, status: st, diff: diff, why: why, ktKeys: ka, crmKeys: kb,
      ktNote: a ? a.note : '', ktRows: a ? a.rows : 0, ktValue: a ? ktR2_(a.value) : 0, ktSales: sa.join(', '), ktSource: a ? first(a, 'source') : '',
      crmNote: b ? b.note : '', crmRows: b ? b.rows : 0, crmValue: b ? ktR2_(b.value) : 0, crmSales: sb.join(', '), crmDate: b ? first(b, 'date') : (p ? first(p, 'date') : ''),
      crmName: b ? first(b, 'name') : (p ? first(p, 'name') : ''), crmPhone: b ? first(b, 'phone') : (p ? first(p, 'phone') : ''), crmStatus: b ? first(b, 'status') : (p ? first(p, 'status') : ''),
      crmDupRows: dupFixed[k] ? dupFixed[k].before - dupFixed[k].after : 0, crmPosRow: b ? first(b, 'posRow') : '', ktPosFileRow: p ? p.items[0].row : '', ktInPosFile: !!p };
    if (dupFixed[k]) row.why = (row.why ? row.why + ' · ' : '') + 'CRM có ' + dupFixed[k].before + ' dòng trùng hệt (' + dupFixed[k].beforeValue + 'đ) — đã tính 1 dòng, nên xoá dòng trùng trong CRM (findDuplicateOrders)';
    rows.push(row);
    var bucket = { KHOP: 'khop', LECH_GIA_TRI: 'lechGiaTri', LECH_SALE: 'lechSale', CHI_KT: 'chiKT', CHI_CRM: 'chiCRM', NGOAI_KY: 'ngoaiKy' }[st];
    cnt[bucket]++; sum[bucket] += (st === 'CHI_CRM' || st === 'NGOAI_KY') ? row.crmValue : (st === 'CHI_KT' ? row.ktValue : (st === 'LECH_GIA_TRI' ? Math.abs(diff) : row.ktValue));
  }
  K.order.forEach(push); C.order.forEach(push);

  // Gợi ý ghép: mã khác nhau (kế toán gõ lại mã) nhưng CÙNG tiền + CÙNG người → khả năng cao là 1 đơn
  var onlyC = rows.filter(function(r){ return r.status === 'CHI_CRM'; }), usedC = {}, suggest = [];
  rows.filter(function(r){ return r.status === 'CHI_KT'; }).forEach(function(r){
    var hit = null;
    for (var i = 0; i < onlyC.length; i++){
      var c = onlyC[i]; if (usedC[c.key]) continue;
      if (Math.abs(c.crmValue - r.ktValue) <= tol && c.crmKeys === r.ktKeys){ hit = c; break; }
    }
    if (hit){ usedC[hit.key] = 1; suggest.push({ ktKey: r.key, ktNote: r.ktNote, crmKey: hit.key, crmNote: hit.crmNote, value: r.ktValue, sales: r.ktSales }); }
  });

  // Pos gốc trong file KT có mã nhưng sổ chốt không có
  var skipped = [];
  if (kt.ledger.length && kt.pos.length) posG.order.forEach(function(k){ if (!K.map[k]) { var g = posG.map[k]; skipped.push({ key: k, note: g.note, value: ktR2_(g.value), sales: ktNamesOf_(g).join(', '), status: first(g, 'status'), date: first(g, 'date'), name: first(g, 'name'), phone: first(g, 'phone'), inCrm: !!C.map[k] }); } });

  // Theo sale — CHỈ người thuộc đội. Mẫu số chia đều vẫn là MỌI sale trên thẻ (đúng luật kế toán), chỉ lọc dòng hiển thị.
  var sKT = ktSplitBySale_(ktItems, canon), sCRM = ktSplitBySale_(crmItems, canon), chot = {}, rep = {}, names = {}, order2 = [];
  function lab(k, fallback){ return (opts.label && opts.label(k)) || fallback || k; }
  function ok(k){ return !inScope || inScope(k); }
  kt.saleTotals.forEach(function(x){ var k = canon(x.sale); if (!ok(k)) return; chot[k] = (chot[k] || 0) + x.total; names[k] = names[k] || lab(k, x.sale); });
  (crmBySale || []).forEach(function(x){ var k = canon(x.name); if (!ok(k)) return; rep[k] = (rep[k] || 0) + (Number(x.giaTri) || 0); names[k] = names[k] || lab(k, x.name); });
  Object.keys(sKT).forEach(function(k){ if (ok(k)) names[k] = names[k] || lab(k, sKT[k].sale); });
  Object.keys(sCRM).forEach(function(k){ if (ok(k)) names[k] = names[k] || lab(k, sCRM[k].sale); });
  Object.keys(names).forEach(function(k){ order2.push(k); });
  // Đơn kế toán CÓ THÊM mà CRM không có mã (Duyên 02/12: "auto xem như đúng"): tách riêng theo sale để giải thích phần chênh KT − CRM, KHÔNG tính là lỗi
  var extraItems = []; rows.forEach(function(r){ if (r.status === 'CHI_KT') K.map[r.key].items.forEach(function(it){ extraItems.push(it); }); });
  var sExtra = ktSplitBySale_(extraItems, canon);
  var outItems = []; rows.forEach(function(r){ if (r.status === 'NGOAI_KY') C.map[r.key].items.forEach(function(it){ outItems.push(it); }); });
  var sOut = ktSplitBySale_(outItems, canon);   // đơn CRM mã tháng khác: bỏ khỏi phần chênh
  var bySale = order2.map(function(k){
    var kr = sKT[k] ? ktR2_(sKT[k].value) : 0, cr = sCRM[k] ? ktR2_(sCRM[k].value) : 0, ch = chot[k] != null ? ktR2_(chot[k]) : null, rp = rep[k] != null ? ktR2_(rep[k]) : null;
    var ex = sExtra[k] && ok(k) ? ktR2_(sExtra[k].value) : 0, ot = sOut[k] && ok(k) ? ktR2_(sOut[k].value) : 0;
    return { sale: names[k], key: k, ktExtra: ex, crmOtherMonth: ot, diffAdj: ktR2_(kr - ex - (cr - ot)), ktRecalc: kr, ktChot: ch, crmPos: cr, crmReport: rp, diffPos: ktR2_(kr - cr), diffChot: ch == null ? null : ktR2_(ch - cr), ktOrders: sKT[k] ? Math.round(sKT[k].orders * 100) / 100 : 0, crmOrders: sCRM[k] ? Math.round(sCRM[k].orders * 100) / 100 : 0 };
  }).sort(function(x, y){ return Math.max(y.ktRecalc, y.crmPos) - Math.max(x.ktRecalc, x.crmPos); });

  // Tổng (chỉ phần thuộc đội; phần ngoài đội để ở tot.outScope)
  var tot = { ktRows: ktItems.length, ktValue: 0, ktCodes: K.order.length, ktNoKey: K.noKey.length, ktNoKeyValue: 0, crmRows: crmItems.length, crmValue: 0, crmReportValue: 0, crmCodes: C.order.length, crmNoKey: C.noKey.length, crmNoKeyValue: 0,
    mpRows: kt.mp.length, mpValue: 0, cancelRows: 0, cancelValue: 0, ktSource: ktSource, scoped: !!inScope };
  ktItems.forEach(function(o){ tot.ktValue += o.value; }); K.noKey.forEach(function(o){ tot.ktNoKeyValue += o.value; });
  crmItems.forEach(function(o){ tot.crmValue += o.value; tot.crmReportValue += o.reportValue; }); C.noKey.forEach(function(o){ tot.crmNoKeyValue += o.value; });
  kt.mp.forEach(function(o){ tot.mpValue += o.value; });
  var cancel = (kt.cancel || []).filter(function(x){ return ok(canon(x.sale)); }); cancel.forEach(function(x){ tot.cancelRows++; tot.cancelValue += x.value; });
  tot.outScope = { ktCodes: out.ktCodes, ktValue: ktR2_(out.ktValue + out.ktNoKeyValue), ktNoKey: out.ktNoKey, crmCodes: out.crmCodes, crmValue: ktR2_(out.crmValue + out.crmNoKeyValue), crmNoKey: out.crmNoKey, cancelRows: (kt.cancel || []).length - cancel.length };
  ['ktValue', 'ktNoKeyValue', 'crmValue', 'crmReportValue', 'crmNoKeyValue', 'mpValue', 'cancelValue'].forEach(function(f){ tot[f] = ktR2_(tot[f]); });
  tot.diff = ktR2_(tot.ktValue - tot.crmValue);
  tot.ktExtraValue = ktR2_(sum.chiKT); tot.crmOtherMonthValue = ktR2_(sum.ngoaiKy); tot.diffAdj = ktR2_(tot.diff - tot.ktExtraValue + tot.crmOtherMonthValue);   // chênh sau khi coi đơn KT có thêm là đúng và bỏ đơn CRM mã tháng khác
  Object.keys(sum).forEach(function(f){ sum[f] = ktR2_(sum[f]); });
  var by = function(st){ return rows.filter(function(r){ return r.status === st; }); };
  // Từng dòng CRM của các mã còn LỆCH mà CRM có >=2 dòng (Duyên 02/12: 722T11/442T11/286T11 CRM nhiều hơn KT đúng bằng 1 dòng thứ 2) — để thấy dòng nào là dòng thừa
  var crmMulti = []; rows.forEach(function(r){ if (r.status !== 'KHOP' && r.crmRows > 1 && C.map[r.key]) C.map[r.key].items.forEach(function(it, i){ crmMulti.push({ key: r.key, n: i + 1, of: r.crmRows, ktValue: r.ktValue, note: it.note, value: it.value, phone: it.phone, date: it.date, name: it.name, sales: (it.sales || []).join(', '), status: it.status, posRow: it.posRow, source: it.source }); }); });
  return { crmMulti: crmMulti, dupFixed: dupFixed, rows: rows, cnt: cnt, sum: sum, tot: tot, bySale: bySale, suggest: suggest, skipped: skipped, cancel: cancel, ktNoKey: K.noKey, crmNoKey: C.noKey, chiKT: by('CHI_KT'), chiCRM: by('CHI_CRM'), ngoaiKy: by('NGOAI_KY'), refMonth: refMonth, lechGiaTri: by('LECH_GIA_TRI'), lechSale: by('LECH_SALE'), khop: by('KHOP') };
}

if (typeof module !== 'undefined' && module.exports) module.exports = { ktFold_: ktFold_, ktNum_: ktNum_, ktCodes_: ktCodes_, ktKey_: ktKey_, ktKeyY_: ktKeyY_, ktSales_: ktSales_, ktSalesCanon_: ktSalesCanon_, ktParseWorkbook_: ktParseWorkbook_, ktReconcile_: ktReconcile_, ktGroup_: ktGroup_ };
