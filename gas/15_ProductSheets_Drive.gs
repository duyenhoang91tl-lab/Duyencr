// ─── SAN PHAM CHI TIET TU GOOGLE SHEET RIENG, NHIEU TAB (moi tab = 1 hang) ─────────
// Cau hinh: setSetting_('productSheetUrl', <link Google Sheet>) — file phai duoc chia
// se cho tai khoan dang chay Apps Script nay (hoac "Bat ky ai co lien ket" > Xem).
// Dong 1 moi tab = tieu de cot (ten tuy y). Cot dau = ten san pham. Cac o mo ta co the
// RAT DAI (nhu anh Duyen gui — mo ta chi tiet thanh phan/cong dung tung dong nhieu tram
// tu) VA co nhieu tab (nhieu hang) => KHONG duoc nhet toan bo sheet vao 1 prompt (qua
// nang, cham, ton phi AI). Cach lam:
//   1) Cache 1 "muc luc" NHE cho tung tab (ten SP + vi tri dong + doan trich ngan) —
//      cache rieng tung tab de khong vuot gioi han 100KB/1 cache key.
//   2) Khi co cau hoi (query = noi dung prompt dang gui cho AI, gom ca "Ngu canh" CS
//      nhap tay vd go "AHA"), tim trong muc luc cac dong co TU KHOA khop, xep hang theo
//      so tu khop.
//   3) CHI luc do moi doc lai NGUYEN VAN vai dong diem cao nhat (toi da 4 dong) tu dung
//      sheet — vua chinh xac vua khong lam prompt qua tai.
var _PSHEET_STOPWORDS_ = ['khach','san','pham','hang','chao','nhan','tin','giong','van',
  'yeu','cau','tra','loi','cham','soc','mua','goi','ngan','gon','tieng','viet','duoc',
  'nay','cho','voi','theo','mot','cac','trong','nguoi','minh','ban','the','nao','khong'];

function _psheetNoAccent_(s) {
  return String(s||'').toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');
}

// Map SDT (da normPhone_) -> care object day du (status, khStatus, zalo, nickZalos...) —
// dung de loc Bao cao B theo tieu chi CRM (chi B co cot SDT trong "dữ liệu đơn").
function _careMapByPhone_() {
  var rows = readCare_(getCrmSS_().getSheetByName(SH_CARE));
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var ph = normPhone_(rows[i].phone);
    if (ph) map[ph] = rows[i];
  }
  return map;
}
// Khop 1 chuoi voi bat ky tu khoa nao trong danh sach (khong dau, khong phan biet hoa/thuong).
// terms rong -> coi nhu KHONG loc (tra ve true).
function _pMatchAny_(text, foldedTerms) {
  if (!foldedTerms || !foldedTerms.length) return true;
  var t = _psheetNoAccent_(text || '');
  for (var i = 0; i < foldedTerms.length; i++) {
    if (foldedTerms[i] && t.indexOf(foldedTerms[i]) !== -1) return true;
  }
  return false;
}
function _foldTermsCSV_(s) {
  return s ? String(s).split(',').map(function(x){ return _psheetNoAccent_(x.trim()); }).filter(function(x){ return x; }) : [];
}

function _productSheetIndexForTab_(ss, tabName) {
  var cacheKey = 'ext_idx_v2_' + tabName;
  try {
    var cached = CacheService.getScriptCache().get(cacheKey);
    if (cached !== null) return JSON.parse(cached);
  } catch (ec) {}
  var idx = [];
  try {
    var sh = ss.getSheetByName(tabName);
    if (sh && sh.getLastRow() >= 2 && sh.getLastColumn() >= 1) {
      var vals = sh.getDataRange().getValues();
      for (var i = 1; i < vals.length; i++) {
        var row = vals[i];
        if (!row[0]) continue;
        var snippet = row.map(function(v){ return String(v||'').trim(); }).filter(Boolean).join(' ').substring(0, 250);
        idx.push({ row: i + 1, name: String(row[0]).trim(), snippet: snippet });
      }
    }
  } catch (e) { /* tab loi/khong doc duoc -> bo qua tab nay */ }
  try { CacheService.getScriptCache().put(cacheKey, JSON.stringify(idx), 900); } catch (ec2) {} // 15 phut
  return idx;
}

// ─── Q&A / FAQ / KICH BAN MAU: doc sheet "FAQ" trong CareData, xep hang cau hoi khach voi tung kich ban -> lay top 3 ───
// Cot: A=STT | B=Ten SP | C=Trang thai | D=CAU HOI (tinh huong khach) | E=CAU TRA LOI (kich ban mau) (dong 1 la tieu de)
// Duyen 2026-12-10: co ~3000 kich ban mau cho AI hoc van phong. Cach xep hang cu dem "tu co mat" kieu chuoi con (indexOf) nen voi 3000 dong se
// NHIEU: tu pho bien (vang, khach...) khop gan het, tu hiem moi la tin hieu that. Nay: khop NGUYEN TU (khong phai chuoi con) + trong so IDF
// (tu cang hiem trong thu vien cang quan trong) + cap tu LIEN TIEP (bigram, vd "bi phai") + tu trong CAU HOI/TINH HUONG nang gap doi tu trong cau tra loi.
function _faqTokens_(text) {
  return _psheetNoAccent_(text).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/).filter(function (w) { return w.length >= 2; });
}
// rows: [{sp,q,a}]. Tra ve {top:[{sp,q,a,score}], strong:boolean}. strong = co kich ban khop DU manh de AI bam sat van phong (xem _buildAISystemPrompt_).
function _faqRank_(rows, query, topN) {
  topN = topN || 3;
  var qAll = _faqTokens_(query).filter(function (w) { return w.length >= 3 && _PSHEET_STOPWORDS_.indexOf(w) === -1; });
  var qWords = [], seenW = {};
  qAll.forEach(function (w) { if (!seenW[w]) { seenW[w] = 1; qWords.push(w); } });
  if (!qWords.length || !rows.length) return { top: [], strong: false };
  var N = rows.length, df = {}, prep = rows.map(function (r) {
    var qt = _faqTokens_((r.sp || '') + ' ' + (r.q || '')), qs = {};
    qt.forEach(function (w) { qs[w] = 1; });
    Object.keys(qs).forEach(function (w) { df[w] = (df[w] || 0) + 1; });
    return { r: r, qt: qt, qs: qs };
  });
  var idf = function (w) { return Math.log(1 + N / (1 + (df[w] || 0))); };
  var cands = [];
  prep.forEach(function (x) {
    var as = null, score = 0, hit = 0, qHit = 0, i;
    for (i = 0; i < qWords.length; i++) {
      var w = qWords[i];
      if (x.qs[w]) { score += 2 * idf(w); hit++; qHit++; }
      else {
        if (!as) { as = {}; _faqTokens_(x.r.a || '').forEach(function (t) { as[t] = 1; }); }
        if (as[w]) { score += 0.5 * idf(w); hit++; }
      }
    }
    if (!qHit && hit < 2) return;   // chi 1 tu le khop o PHAN TRA LOI (vd "qua" trong "qua trinh") la nhieu — bo
    for (i = 0; i + 1 < qAll.length; i++) {   // cap tu lien tiep trong cau khach xuat hien lien tiep o phan cau hoi cua kich ban
      for (var j = 0; j + 1 < x.qt.length; j++) {
        if (x.qt[j] === qAll[i] && x.qt[j + 1] === qAll[i + 1]) { score += 1.5 * (idf(qAll[i]) + idf(qAll[i + 1])) / 2; break; }
      }
    }
    cands.push({ sp: x.r.sp, q: x.r.q, a: x.r.a, score: score, hit: hit });
  });
  if (!cands.length) return { top: [], strong: false };
  cands.sort(function (a, b) { return b.score - a.score; });
  var best = cands[0].score, top = cands.filter(function (c) { return c.score >= best * 0.45; }).slice(0, topN);
  // "manh" = khop it nhat 2 tu rieng biet (hoac 1 tu neu cau khach chi co 1 tu) va diem top du lon so voi 1 tu hiem don le
  var strong = cands[0].hit >= Math.min(2, qWords.length) && best >= 2 * Math.log(1 + N / 3);
  return { top: top, strong: strong };
}
function _faqBlock_(query) {
  var ss = getCrmSS_();
  var sh = null;
  var names = ['FAQ', 'Q&A', 'QA', 'FAQs', 'Hỏi đáp', 'Hoi dap', 'HoiDap'];
  for (var n = 0; n < names.length; n++) { sh = ss.getSheetByName(names[n]); if (sh) break; }
  if (!sh || sh.getLastRow() < 2) return { text: '', strong: false };
  var vals = sh.getDataRange().getValues();
  // Tu do cot: tim cot tieu de chua "cau hoi" / "cau tra loi" / "ten sp"
  var header = vals[0].map(function(h){ return _psheetNoAccent_(h); });
  var findCol = function(kw, def){ for (var c=0;c<header.length;c++){ if (header[c].indexOf(kw)!==-1) return c; } return def; };
  var cQ  = findCol('cau hoi', 3);
  var cA  = findCol('tra loi', 4);
  var cSP = findCol('ten sp', 1);
  var rows = [];
  for (var i = 1; i < vals.length; i++) {
    var ques = String(vals[i][cQ] || '').trim(), ans = String(vals[i][cA] || '').trim();
    if (ques && ans) rows.push({ sp: String(vals[i][cSP] || '').trim(), q: ques, a: ans });
  }
  var rk = _faqRank_(rows, query, 3);
  if (!rk.top.length) return { text: '', strong: false };
  var blocks = rk.top.map(function (t) {
    var a = t.a; if (a.length > 1400) a = a.substring(0, 1400) + '...';
    return (t.sp ? '[' + t.sp + '] ' : '') + 'HOI: ' + t.q + '\nTRA LOI MAU: ' + a;
  });
  return { text: blocks.join('\n\n'), strong: rk.strong };
}
// _faqLastStrong_: co "khop manh" cua lan doc gan nhat (de _buildAISystemPrompt_ van goi readFaqSheet_ nhu cu — cac test/stub cu thay readFaqSheet_ van chay).
var _faqLastStrong_ = false;
function readFaqSheet_(query) { var b = _faqBlock_(query); _faqLastStrong_ = !!b.strong; return b.text; }

function readExternalProductSheet_(query) {
  var url = getSetting_('productSheetUrl') || DEFAULT_PRODUCT_SHEET_URL;
  if (!url) return '';
  var ss;
  try { ss = SpreadsheetApp.openByUrl(url); } catch (e) { return ''; } // chua chia se quyen / URL sai

  var qWords = _psheetNoAccent_(query).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter(function(w) { return w.length >= 3 && _PSHEET_STOPWORDS_.indexOf(w) === -1; });
  if (!qWords.length) return '';

  var tabNames = ss.getSheets().map(function(s) { return s.getName(); });
  var candidates = [];
  for (var t = 0; t < tabNames.length; t++) {
    var idx = _productSheetIndexForTab_(ss, tabNames[t]);
    for (var i = 0; i < idx.length; i++) {
      var hay = _psheetNoAccent_(idx[i].name + ' ' + idx[i].snippet);
      var score = 0;
      for (var w = 0; w < qWords.length; w++) { if (hay.indexOf(qWords[w]) !== -1) score++; }
      if (score > 0) candidates.push({ brand: tabNames[t], row: idx[i].row, score: score });
    }
  }
  if (!candidates.length) return '';
  candidates.sort(function(a, b) { return b.score - a.score; });
  var top = candidates.slice(0, 4);

  var blocks = [];
  for (var k = 0; k < top.length; k++) {
    try {
      var sh2 = ss.getSheetByName(top[k].brand);
      var lastCol = sh2.getLastColumn();
      var headerVals = sh2.getRange(1, 1, 1, lastCol).getValues()[0];
      var rowVals = sh2.getRange(top[k].row, 1, 1, lastCol).getValues()[0];
      var parts = [];
      for (var c = 0; c < headerVals.length; c++) {
        var h = String(headerVals[c] || '').trim();
        var v = String(rowVals[c] || '').trim();
        if (h && v && !/hinh|image|ảnh/i.test(h)) parts.push(h + ': ' + v);
      }
      var block = '[Hãng: ' + top[k].brand + ']\n' + parts.join('\n');
      if (block.length > 1800) block = block.substring(0, 1800) + '...';
      blocks.push(block);
    } catch (e) { /* bo qua dong loi, khong chan cac dong khac */ }
  }
  return blocks.join('\n\n---\n\n');
}

function callGroqAI_(data) { return callAI_(data); } // alias tuong thich cu

// ═══════════════════════════════════════════════════════════════
//  CHI SO POS DUNG CHUNG (P0d cua docs/ROADMAP-YEU-CAU.md) — posMetrics_
//  MOT cho tinh cac chi so cua nguon Pos ("dữ liệu đơn") cho moi man moi (tong quan, ho so sale, AI tom tat, chien dich):
//  doanh thu, so don, don huy/hoan, ty le huy/hoan, don BAN LAI (renew). KHONG tinh lai logic: doanh thu + so don lay NGUYEN tu
//  buildSalesReportB_ (da loc "Đã hoàn"/"Đang hoàn", gop don tach, chia sale), huy/hoan lay NGUYEN tu buildFailedOrderReport_ (Bao cao G)
//  -> so tren man moi KHONG THE lech Bao cao B/G. Chi phan "ban lai" la moi (tinh tren chinh danh sach don cua B).
//  Dinh nghia (Duyen chot 2026-10-11, Q5/Q6):
//   - Huy/hoan = don Pos co cot "Trạng thái" la "Đã hoàn"/"Đang hoàn" (_donHasExcludedStatus_). Ty le = huy/hoan ÷ (don tinh doanh thu + huy/hoan).
//   - Ban lai (renew; "renew" va "bán lại" la MOT khai niem) = don tinh doanh thu ma KHACH (SDT chuan hoa) da co it nhat 1 don Pos hop le
//     (khong bi loai) o NGAY TRUOC do. Don cung ngay voi don dau tien cua khach van la don MOI. Don khong co SDT -> khong xep loai duoc
//     (dem rieng o unknownPhoneOrders, khong tinh vao ty le). Lich su doc tu CA sheet "dữ liệu đơn" (khong chi trong ky loc).
//     CHUA CHOT (Q6): neu Duyen muon "renew" tinh theo NGUON don thay vi theo lich su khach thi chi can sua _posIsResale_.
//   - Moi sale: don dem 1 cho MOI sale tren don, doanh thu chia dung ty le nhu Bao cao B (chia deu / ghep Base / quay 30-70).
//   - Chi so khong co du lieu -> null (khong tra 0) de man hinh hien "chua co du lieu".
//  Luu y: neu sau nay bat luu tru don cu (ARCHIVE_APPLY_ENABLED_), lich su ban lai phai doc them sheet luu tru (docs/ARCHIVE-PLAN.md buoc 2).
// ═══════════════════════════════════════════════════════════════
function _posEarliestValidDayByPhone_() {
  var rows = readDonChiTiet_(), first = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (_donHasExcludedStatus_(r.trangThai)) continue;
    var ph = normPhone_(r.soDienThoai); if (!ph) continue;
    var d = _vnYmd_(parseVNDate_(r.ngayTaoDon)); if (!d) continue;
    if (first[ph] === undefined || d < first[ph]) first[ph] = d;
  }
  return first;
}
// 1 don (phan tu cua buildSalesReportB_().orders) co phai don BAN LAI khong. true/false; null = khong xep loai duoc (thieu SDT hoac ngay).
function _posIsResale_(order, firstDayByPhone) {
  var ph = normPhone_(order.soDienThoai); if (!ph) return null;
  var d = _vnYmd_(parseVNDate_(order.ngayTaoDon)); if (!d) return null;
  var f = firstDayByPhone[ph];
  return f !== undefined && f < d;
}
// Ty le chia cua 1 don cho tung sale — GIONG HET vong lap bySale trong buildSalesReportB_ (ghep Base -> frac; thuong -> chia deu; quay 30/70 -> x saleRatio).
function _posSaleFractions_(order) {
  var out = [], ratio = order.saleRatio || 1, names;
  if (order.saleShares && order.saleShares.length) {
    order.saleShares.forEach(function(x) { out.push({ name: x.name, frac: x.frac * ratio }); });
    return out;
  }
  names = String(order.saleBanValid || '').split(',').map(function(s) { return s.trim(); }).filter(Boolean);
  names.forEach(function(n) { out.push({ name: n, frac: ratio / names.length }); });
  return out;
}
// opts: { from, to ('YYYY-MM-DD'), sale[], nguon[], marketer[], sanPham } — cung bo loc voi Bao cao B/G.
function posMetrics_(opts) {
  opts = opts || {};
  var today = _vnYmd_(new Date());
  var from = opts.from || opts.dateFrom || (today.substring(0, 8) + '01'), to = opts.to || opts.dateTo || today;
  var warnings = [];
  var f = { dateFrom: from, dateTo: to, sale: opts.sale || [], nguon: opts.nguon || [], marketer: opts.marketer || [], sanPham: opts.sanPham || '', careStatus: [], khStatus: [], zaloStatus: [], nickZalo: '', withDaily: !!opts.withDaily, skipCloseRate: true };   // posMetrics_ chi dung doanh thu/so don/bySale/orders cua B, khong dung Ty le chot
  // opts.parts (mac dinh du 3): ['revenue','failed','resale'] — man chi can 1 phan (vd tong quan chi can huy/hoan) thi khong phai doc/tinh phan kia.
  var want = { revenue: true, failed: true, resale: true };
  if (Array.isArray(opts.parts)) { want = {}; opts.parts.forEach(function(x) { want[x] = true; }); }
  var out = { ok: true, source: 'pos', from: from, to: to, total: null, bySale: [], byDay: [], resale: null, warnings: warnings };
  var rb = null, rg = null;
  var _pt0 = Date.now();   // do rieng Bao cao B va G (chi ghi khi caller truyen opts.timing, vd orgOverview_) — khong doi ket qua
  if (want.revenue || want.resale) try { rb = buildSalesReportB_(f); } catch (e1) { warnings.push('Không đọc được doanh thu Pos: ' + e1.message); }
  if (opts.timing) { opts.timing.posB = Date.now() - _pt0; if (rb && rb.perf) opts.timing.posBPerf = rb.perf; }
  _pt0 = Date.now();
  if (want.failed) try { rg = buildFailedOrderReport_(f); } catch (e2) { warnings.push('Không đọc được đơn hủy/hoàn Pos: ' + e2.message); }
  if (opts.timing) opts.timing.posG = Date.now() - _pt0;
  if (!rb && !rg) { out.ok = false; return out; }

  var bySale = {};
  function S(name) { return bySale[name] || (bySale[name] = { name: name, orders: 0, revenue: 0, failedOrders: 0, failedValue: 0, resaleOrders: 0, resaleRevenue: 0 }); }
  var byDay = {};
  function Dy(d) { return byDay[d] || (byDay[d] = { day: d, orders: 0, revenue: 0, failedOrders: 0, failedValue: 0, resaleOrders: 0 }); }

  if (rb) {
    (rb.bySale || []).forEach(function(r) { var s = S(r.name); s.orders = r.orders; s.revenue = r.giaTri; });
    (rb.orders || []).forEach(function(o) { var d = _vnYmd_(parseVNDate_(o.ngayTaoDon)); if (!d) return; var y = Dy(d); y.orders += 1; y.revenue += Number(o.giaTriSauGiam) || 0; });
  }
  if (rg) {
    (rg.bySale || []).forEach(function(r) { var s = S(r.name); s.failedOrders = r.orders; s.failedValue = r.giaTri; });
    (rg.orders || []).forEach(function(o) { var d = _vnYmd_(parseVNDate_(o.ngayTao)); if (!d) return; var y = Dy(d); y.failedOrders += 1; y.failedValue += Number(o.giaTriDon) || 0; });
  }

  // BAN LAI (renew) — chi tinh tren cac don da qua bo loc cua Bao cao B
  var resale = null;
  if (rb && want.resale) {
    try {
      var first = _posEarliestValidDayByPhone_();
      resale = { orders: 0, revenue: 0, newOrders: 0, newRevenue: 0, unknownPhoneOrders: 0, unknownPhoneRevenue: 0, rate: null };
      (rb.orders || []).forEach(function(o) {
        var v = Number(o.giaTriSauGiam) || 0, isR = _posIsResale_(o, first), d = _vnYmd_(parseVNDate_(o.ngayTaoDon));
        if (isR === null) { resale.unknownPhoneOrders += 1; resale.unknownPhoneRevenue += v; return; }
        if (isR) { resale.orders += 1; resale.revenue += v; if (d) Dy(d).resaleOrders += 1; } else { resale.newOrders += 1; resale.newRevenue += v; }
        if (isR) _posSaleFractions_(o).forEach(function(sf) { var s = S(sf.name); s.resaleOrders += 1; s.resaleRevenue += v * sf.frac; });
      });
      var classified = resale.orders + resale.newOrders;
      resale.rate = classified ? Math.round(resale.orders / classified * 1000) / 10 : null;
    } catch (e3) { warnings.push('Không tính được đơn bán lại: ' + e3.message); resale = null; }
  }
  if (typeof ARCHIVE_APPLY_ENABLED_ !== 'undefined' && ARCHIVE_APPLY_ENABLED_) warnings.push('Đã bật lưu trữ đơn cũ: lịch sử khách để tính "bán lại" có thể thiếu (xem docs/ARCHIVE-PLAN.md bước 2).');

  var revenue = rb ? rb.totalGiaTri : null, orders = rb ? rb.totalOrders : null;
  var failed = rg ? rg.totalOrders : null, failedValue = rg ? rg.totalGiaTri : null;
  out.total = {
    revenue: revenue, orders: orders, aov: orders ? Math.round(revenue / orders) : null,
    failedOrders: failed, failedValue: failedValue,
    failRate: (orders !== null && failed !== null && (orders + failed)) ? Math.round(failed / (orders + failed) * 1000) / 10 : null
  };
  out.resale = resale;
  if (opts.keepRawB && rb) out._rawB = rb;   // chi cho caller trong cung lan chay (orgOverview_) dung lai, khong dua ra JSON
  if (opts.withDaily && rb) out.bySaleDay = rb.bySaleDay || {};   // {ten sale: {YYYY-MM-DD: [so don, doanh thu]}} — nguyen tu Bao cao B
  out.bySale = Object.keys(bySale).map(function(k) {
    var s = bySale[k], n = s.orders + s.failedOrders;
    s.aov = s.orders ? Math.round(s.revenue / s.orders) : null;
    s.failRate = n ? Math.round(s.failedOrders / n * 1000) / 10 : null;
    return s;
  }).sort(function(a, b) { return b.revenue - a.revenue; });
  out.byDay = Object.keys(byDay).sort().map(function(k) { return byDay[k]; });
  return out;
}
// Chay tay trong Apps Script Editor (chon ten ham o o "Run" -> Run -> xem "Execution log"): chi so Pos thang nay + doi chieu voi Bao cao B/G.
function xemChiSoPos() {
  var today = _vnYmd_(new Date()), from = today.substring(0, 8) + '01';
  var m = posMetrics_({ from: from, to: today });
  var f = { dateFrom: from, dateTo: today, sale: [], nguon: [], marketer: [], sanPham: '', careStatus: [], khStatus: [], zaloStatus: [], nickZalo: '' };
  var b = buildSalesReportB_(f), g = buildFailedOrderReport_(f);
  var khop = m.total.orders === b.totalOrders && m.total.revenue === b.totalGiaTri && m.total.failedOrders === g.totalOrders;
  Logger.log('Kỳ ' + from + ' → ' + today + ' | doanh thu Pos ' + m.total.revenue + ' | ' + m.total.orders + ' đơn | hủy/hoàn ' + m.total.failedOrders + ' đơn (' + m.total.failRate + '%) | bán lại ' + (m.resale ? m.resale.orders + ' đơn (' + m.resale.rate + '%)' : 'chưa có dữ liệu'));
  Logger.log('Đối chiếu với Báo cáo B/G: ' + (khop ? 'KHỚP' : 'LỆCH — B: ' + b.totalOrders + ' đơn / ' + b.totalGiaTri + ', G: ' + g.totalOrders + ' đơn'));
  if (m.warnings.length) Logger.log('Cảnh báo: ' + m.warnings.join(' | '));
  return m;
}

// ═══════════════════════════════════════════════════════════════
//  AI PHAN TICH TOAN TEAM (v13.23) — action GET teamAnalysis
//  Gom so lieu tung nguoi tu CAC BAO CAO DA CO (KPI Sale / Pancake KPI / don that bai / CS them KH moi),
//  CHAM DIEM + XEP LOAI bang quy tac CO DINH (on dinh, giai thich duoc) roi nho AI viet nhan xet. AI loi/thieu key van ra bang
//  day du (nhan xet dung quy tac). Khong gui SDT khach cho AI — chi gui ten nhan vien + chi so tong hop.
//  Chi admin/leader dung duoc (client an menu; tai khoan test khong nam trong DEMO_ALLOWED_GET_).
// ═══════════════════════════════════════════════════════════════
function _taNum_(v) { v = Number(v); return isFinite(v) ? v : 0; }
function _taClamp_(x, lo, hi) { return Math.max(lo, Math.min(hi, x)); }
function _taMedian_(arr) {
  var a = arr.slice().sort(function(x, y) { return x - y; });
  if (!a.length) return 0;
  var m = Math.floor(a.length / 2);
  return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2;
}
// B (ky from..to, khong loc) CHINH LA doanh thu ca thang neu ky bat dau ngay 1 va phu den het thang/hom nay -> dung cho _computeSaleMonthlyRevenue_ khoi tinh lai thang hien tai.
function _monthKnownFromB_(from, to, rawB) {
  if (!rawB || !rawB.bySale || !from || !to) return null;
  var ym = String(from).substring(0, 7);
  if (String(to).substring(0, 7) !== ym || from !== _ymFirstDay_(ym)) return null;
  if (to < _ymLastDay_(ym) && to < _vnYmd_(new Date())) return null;   // ky ngan hon thang va khong toi hom nay -> khong phai ca thang
  var o = {}; o[ym] = rawB.bySale.map(function(x) { return { name: x.name, giaTri: x.giaTri }; });
  return o;
}
// pos (tuy chon) = ket qua posMetrics_ da co san: lay don huy/hoan tu do (cung so voi Bao cao G) thay vi goi G lan nua.
function buildTeamMetrics_(from, to, pos, timing) {
  var warnings = [], people = {};
  var _tm0 = Date.now();   // do thoi gian tung buoc (chi ghi khi co `timing`, vd orgOverview_) — khong doi ket qua
  function _tk(label) { var n = Date.now(); if (timing) timing[label] = n - _tm0; _tm0 = n; }
  var pkeyTM = _salePersonKeyFn_();   // KHOP SALE: KPI Sale (Pos/Base), KPI Pancake, don huy, CS them KH co the goi CUNG 1 nguoi bang cac ten khac nhau -> gom ve 1 nguoi
  function P(name) {
    var k = pkeyTM(name); if (!k) return null;
    if (!people[k]) people[k] = { name: String(name).trim(), nhom: '', tier: '', revenue: 0, orders: 0, target: 0, pct: null, commit: 0, pctCommit: null,
      tongTT: 0, sdtMangVe: 0, tyLeChot: null, failedOrders: 0, careLeads: 0, deptKey: '', dept: '' };
    return people[k];
  }
  try {
    var k1 = buildSaleKpiReport_({ dateFrom: from, dateTo: to, dateField: 'ngayTao', sale: [], kenh: [], sanPham: '', byCreator: false }, pos && pos._rawB ? pos._rawB : null, _monthKnownFromB_(from, to, pos && pos._rawB));   // dung lai B cua posMetrics_ (cung ky, khong loc) thay vi tinh lai
    (k1.rows || []).forEach(function(r) {
      var p = P(r.name); if (!p) return;
      // 1 nguoi co the co NHIEU dong KPI (moi ten 1 dong) -> CONG don doanh thu/so don; nhom/bac/muc tieu lay dong dau co gia tri (1 nguoi chi co 1 muc tieu)
      if (!p.nhom) p.nhom = r.nhomChung || r.nhom || ''; if (!p.tier) p.tier = r.tier || '';
      if (!p.deptKey) { p.deptKey = r.nhomChungKey || ''; p.dept = r.nhomChung || ''; }
      p.revenue += _taNum_(r.revenue); p.orders += _taNum_(r.orders);
      var tg = _taNum_(r.target), cm = _taNum_(r.commit);
      if (!p.target && tg) p.target = tg; if (!p.commit && cm) p.commit = cm;
    });
    // pct tinh lai tu doanh thu DA GOP (cung cong thuc buildSaleKpiReport_)
    Object.keys(people).forEach(function(k) {
      var q = people[k];
      q.pct = (q.target && q.target > 0) ? Math.round(q.revenue / q.target * 1000) / 10 : null;
      q.pctCommit = (q.commit && q.commit > 0) ? Math.round(q.revenue / q.commit * 1000) / 10 : null;
    });
  } catch (e1) { warnings.push('Không đọc được KPI Sale: ' + e1.message); }
  if (timing && k1 && k1.perf) timing.kpiSalePerf = k1.perf;
  _tk('kpiSale');
  try {
    var k2 = buildKpiReport_(from, to, []);
    var tcW = {};   // tong (ty le chot x tuong tac) de tinh trung binh co trong so khi 1 nguoi co nhieu ten tren Pancake
    (k2.bySale || []).forEach(function(r) {
      var p = P(r.name); if (!p) return;
      var tt = _taNum_(r.tongTT), kk = pkeyTM(r.name);
      p.tongTT += tt; p.sdtMangVe += _taNum_(r.sdtMangVe);
      tcW[kk] = (tcW[kk] || 0) + (tt ? _taNum_(r.tyLeChot) * tt : 0);
      p.tyLeChot = p.tongTT ? Math.round(tcW[kk] / p.tongTT * 100) / 100 : null;
      // KHONG con lay doanh thu/so don tu Pancake khi Pos chua co (Duyen chot 2026-10-12: bao cao tinh tu Pos; Base chi check nguoc cho don GHEP/TACH, viec do nam trong buildSalesReportB_). Pancake chi cho chi so hoi thoai (tongTT/sdtMangVe/tyLeChot).
    });
  } catch (e2) { warnings.push('Không đọc được KPI Pancake: ' + e2.message); }
  if (timing && k2 && k2.perf) timing.kpiPancakePerf = k2.perf;
  _tk('kpiPancake');
  if (pos && pos.total && pos.total.failedOrders !== null && pos.total.failedOrders !== undefined) {
    (pos.bySale || []).forEach(function(r) { if (!r.failedOrders) return; var p = P(r.name); if (p) p.failedOrders += _taNum_(r.failedOrders); });   // chi nguoi CO don huy/hoan, giong G (khong tao them nguoi chi co doanh thu)
  } else try {
    var k3 = buildFailedOrderReport_({ dateFrom: from, dateTo: to, sale: [], nguon: [], marketer: [], sanPham: '' });
    (k3.bySale || []).forEach(function(r) { var p = P(r.name); if (p) p.failedOrders += _taNum_(r.orders); });
  } catch (e3) { warnings.push('Không đọc được báo cáo đơn thất bại: ' + e3.message); }
  _tk('failedOrders');
  try {
    var k4 = buildCareLeadReport_({ dateFrom: from, dateTo: to, cs: [] });
    (k4.byCS || []).forEach(function(r) { var p = P(r.name); if (p) p.careLeads += _taNum_(r.count); });
  } catch (e4) { warnings.push('Không đọc được báo cáo CS thêm KH: ' + e4.message); }
  _tk('careLeads');
  return { list: Object.keys(people).map(function(k) { return people[k]; }), warnings: warnings };
}
// Cham diem 0-100 + xep loai. Diem = trung binh co trong so cua cac thanh phan CO DU LIEU (khong phat nguoi thieu 1 nguon so lieu).
function scoreTeam_(list) {
  var act = list.filter(function(p) { return p.orders > 0 || p.tongTT > 0 || p.failedOrders > 0 || p.careLeads > 0 || p.revenue > 0; });
  var closeVals = act.filter(function(p) { return p.tongTT >= 10 && p.tyLeChot !== null; }).map(function(p) { return p.tyLeChot; });
  var medClose = _taMedian_(closeVals);
  var totOrders = 0, totFailed = 0, totRev = 0;
  act.forEach(function(p) { totOrders += p.orders; totFailed += p.failedOrders; totRev += p.revenue; });
  var teamFail = (totOrders + totFailed) ? totFailed / (totOrders + totFailed) : 0;
  var byRev = act.slice().sort(function(a, b) { return b.revenue - a.revenue; });
  byRev.forEach(function(p, i) { p._revPct = byRev.length > 1 ? (byRev.length - 1 - i) / (byRev.length - 1) * 100 : 100; });
  act.forEach(function(p) {
    var comps = [], strengths = [], issues = [];
    p.failRate = (p.orders + p.failedOrders) ? p.failedOrders / (p.orders + p.failedOrders) : null;
    if (p.pct !== null) {
      comps.push({ w: 45, v: _taClamp_(p.pct, 0, 120) / 120 * 100 });
      if (p.pct >= 100) strengths.push('Đạt ' + p.pct + '% KPI');
      else if (p.pct < 70) issues.push('Mới đạt ' + p.pct + '% KPI');
    }
    if (p.revenue > 0 || p.orders > 0) {
      comps.push({ w: 20, v: p._revPct });
      if (p._revPct >= 75 && byRev.length >= 4) strengths.push('Doanh thu thuộc nhóm đứng đầu team');
      else if (p._revPct <= 25 && byRev.length >= 4) issues.push('Doanh thu thuộc nhóm thấp nhất team');
    }
    if (p.tongTT >= 10 && p.tyLeChot !== null && medClose > 0) {
      comps.push({ w: 20, v: _taClamp_(p.tyLeChot / (medClose * 1.5) * 100, 0, 100) });
      if (p.tyLeChot >= medClose * 1.2) strengths.push('Tỷ lệ chốt ' + p.tyLeChot + '% cao hơn mức giữa team (' + Math.round(medClose * 10) / 10 + '%)');
      else if (p.tyLeChot < medClose * 0.7) issues.push('Tỷ lệ chốt ' + p.tyLeChot + '% thấp hơn mức giữa team (' + Math.round(medClose * 10) / 10 + '%)');
    }
    if (p.failRate !== null && (p.orders + p.failedOrders) >= 5) {
      comps.push({ w: 15, v: _taClamp_(100 - p.failRate * 100 * 2.5, 0, 100) });
      if (p.failedOrders >= 3 && p.failRate > Math.max(teamFail * 1.5, 0.1)) issues.push(p.failedOrders + ' đơn thất bại (' + Math.round(p.failRate * 1000) / 10 + '% so với mức chung ' + Math.round(teamFail * 1000) / 10 + '%)');
      else if (p.failRate <= teamFail * 0.5 && p.orders >= 5) strengths.push('Ít đơn thất bại');
    }
    var wSum = comps.reduce(function(s, c) { return s + c.w; }, 0);
    p.score = wSum ? Math.round(comps.reduce(function(s, c) { return s + c.w * c.v; }, 0) / wSum) : null;
    p.enough = comps.length >= 2 || (p.pct !== null);
    p.rating = !p.enough || p.score === null ? 'chuadu' : (p.score >= 70 ? 'tot' : (p.score >= 45 ? 'trungbinh' : 'kem'));
    if (p.rating === 'chuadu') { p.score = null; strengths = []; issues = []; }   // it so lieu -> khong ket luan hay/do, tranh nhan xet gay hieu nham
    p.strengths = strengths; p.issues = issues;
    p.comment = p.rating === 'chuadu' ? 'Chưa đủ số liệu trong kỳ này để đánh giá (ít đơn / chưa có KPI hoặc dữ liệu Pancake).' : ((strengths.concat(issues)).join('; ') || 'Chưa có điểm nổi bật hay điểm yếu rõ ràng trong kỳ này.');
    delete p._revPct;
  });
  var order = { tot: 0, trungbinh: 1, kem: 2, chuadu: 3 };
  act.sort(function(a, b) { return (order[a.rating] - order[b.rating]) || ((b.score || 0) - (a.score || 0)) || (b.revenue - a.revenue); });
  return { people: act, team: { soNguoi: act.length, totalRevenue: Math.round(totRev), totalOrders: totOrders, totalFailed: totFailed, tyLeThatBai: Math.round(teamFail * 1000) / 10, tyLeChotGiuaTeam: Math.round(medClose * 10) / 10,
    tot: act.filter(function(p) { return p.rating === 'tot'; }).length, trungbinh: act.filter(function(p) { return p.rating === 'trungbinh'; }).length,
    kem: act.filter(function(p) { return p.rating === 'kem'; }).length, chuadu: act.filter(function(p) { return p.rating === 'chuadu'; }).length } };
}
// Goi AI da nha cung cap, tra ve chuoi JSON (parse tai _taParseJson_). Gioi han token cao hon callAI_ (400) vi bang nhieu nguoi.
function _taCallAI_(sys, userMsg) {
  var providers = _aiProviders_({ exclude: ['openrouter'] });   // bang nhieu nguoi can model manh: bo model free nho cua OpenRouter
  var errors = [], any = false;
  for (var i = 0; i < providers.length; i++) {
    var pv = providers[i]; if (!pv.key) continue; any = true;
    pv.maxTokens = 6000; pv.temperature = 0.3;
    var r = pv.fn(pv, sys, userMsg);
    if (r.ok && r.text) return { ok: true, text: r.text, provider: pv.name };
    errors.push(pv.name + ': ' + (r.error || 'tra loi rong'));
  }
  return { ok: false, error: any ? errors.join(' | ') : 'Chưa cấu hình key AI (Settings: apiGroq / apiOpenAI / apiGrok / apiGemini / apiAnthropic…).' };
}
function _taParseJson_(t) {
  var s = String(t || '').replace(/```json|```/gi, '').trim();
  var a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(s.substring(a, b + 1)); } catch (e) { return null; }
}
function teamAnalysis_(p) {
  var today = _vnYmd_(new Date());
  var from = p.from || p.dateFrom || (today.substring(0, 8) + '01'), to = p.to || p.dateTo || today;
  if (from > to) return jsonOut_({ ok: false, error: 'Khoảng ngày bị ngược (từ ' + from + ' sau đến ' + to + ').' });
  var wantAI = p.ai !== '0', cacheKey = 'teamAI_v1_' + from + '_' + to, cache = CacheService.getScriptCache();
  if (wantAI && p.refresh !== '1') {
    var hit = cache.get(cacheKey);
    if (hit) { try { var o = JSON.parse(hit); o.cached = true; return jsonOut_(o); } catch (eh) {} }
  }
  var m = buildTeamMetrics_(from, to), sc = scoreTeam_(m.list);
  var out = { ok: true, from: from, to: to, generatedAt: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm'), team: sc.team, people: sc.people,
    overview: '', highlights: [], risks: [], aiProvider: '', aiError: '', warnings: m.warnings,
    note: 'Điểm = trung bình có trọng số: %KPI (45) + doanh thu so với team (20) + tỷ lệ chốt so với mức giữa team (20) + chất lượng đơn (15; tỷ lệ thất bại = đơn thất bại ÷ (đơn + đơn thất bại)). Thành phần thiếu số liệu thì bỏ qua, không trừ điểm. Từ 70 là "Làm tốt", 45–69 "Trung bình", dưới 45 "Cần cải thiện".' };
  if (!sc.people.length) { out.overview = 'Không có số liệu của nhân viên nào trong khoảng ngày này.'; return jsonOut_(out); }
  if (wantAI) {
    var slim = sc.people.slice(0, 40).map(function(x) { return { ten: x.name, nhom: x.nhom, doanhThu: Math.round(x.revenue), soDon: x.orders, kpiPct: x.pct, tyLeChotPct: x.tyLeChot, soTinNhan: x.tongTT,
      donThatBai: x.failedOrders, khThemMoi: x.careLeads, diem: x.score, xepLoai: x.rating, diemManh: x.strengths, diemYeu: x.issues }; });
    var sys = 'Bạn là chuyên viên phân tích vận hành bán hàng cho một doanh nghiệp bán trang sức phong thủy. Trả lời bằng TIẾNG VIỆT, chỉ dùng số liệu được cung cấp, không bịa số, không đổi xếp loại đã tính. ' +
      'Giọng điệu thẳng thắn nhưng công bằng, nêu việc cụ thể cần làm. Chỉ trả về MỘT đối tượng JSON, không kèm văn bản hay markdown khác.';
    var user = 'Kỳ phân tích: ' + from + ' → ' + to + '. Tổng quan team: ' + JSON.stringify(sc.team) + '.\nDữ liệu từng người (xepLoai: tot=làm tốt, trungbinh, kem=cần cải thiện, chuadu=chưa đủ dữ liệu):\n' + JSON.stringify(slim) +
      '\nTrả về JSON đúng dạng: {"overview":"3-5 câu tổng quan hiệu quả team","highlights":["2-4 điểm tốt của team"],"risks":["2-4 rủi ro/điểm cần xử lý"],"people":[{"name":"đúng tên như dữ liệu","comment":"1-2 câu nhận xét vì sao làm tốt/chưa tốt","action":"1 việc cụ thể nên làm tiếp"}]}';
    var ai = _taCallAI_(sys, user);
    if (ai.ok) {
      var j = _taParseJson_(ai.text);
      if (j) {
        out.overview = String(j.overview || ''); out.highlights = Array.isArray(j.highlights) ? j.highlights.slice(0, 6).map(String) : []; out.risks = Array.isArray(j.risks) ? j.risks.slice(0, 6).map(String) : [];
        var byName = {}; (Array.isArray(j.people) ? j.people : []).forEach(function(x) { if (x && x.name) byName[_normTxt_(x.name)] = x; });
        out.people.forEach(function(x) { var a = byName[_normTxt_(x.name)]; if (a) { if (a.comment) x.comment = String(a.comment); x.action = a.action ? String(a.action) : ''; } });
        out.aiProvider = ai.provider;
        try { cache.put(cacheKey, JSON.stringify(out), 600); } catch (ec) {}
      } else { out.aiError = 'AI trả về không đúng định dạng JSON — đang hiển thị nhận xét theo quy tắc.'; }
    } else { out.aiError = ai.error; }
  }
  if (!out.overview) {
    var t = sc.team;
    out.overview = 'Kỳ ' + from + ' → ' + to + ': ' + t.soNguoi + ' nhân viên có số liệu, ' + t.tot + ' làm tốt, ' + t.trungbinh + ' trung bình, ' + t.kem + ' cần cải thiện, ' + t.chuadu + ' chưa đủ dữ liệu. (Nhận xét tự động theo quy tắc, chưa có phần AI viết.)';
  }
  return jsonOut_(out);
}

// ═══════════════════════════════════════════════════════════════
//  TONG QUAN TO CHUC (v13.24) — action GET orgOverview
//  Man hinh dau tien cua CRM + ho so nhan su: tong hop theo CONG TY -> PHONG -> TEAM -> NHAN VIEN.
//  - Phong = nhom Sale da phan loai o "Phan loai doi Sale" (saleChannels/saleGroups: Online, Van phong, ...), CHUA phan loai = "(chua phan phong)".
//  - Team = sheet Teams (leader + members). 1 nguoi o nhieu team thi tinh vao CA 2 team (tong team co the lech tong phong/cong ty).
//  - Moi nguoi: doanh thu, so don, don/ngay, don trung binh, %KPI, ty le chot, don that bai, diem + xep loai (dung scoreTeam_), don theo ngay.
//  Phan quyen XEM (admin: tat ca; quan ly: phong cua minh; leader: team cua minh; nhan vien: chinh minh) do CLIENT loc (giong cac bao cao khac).
// ═══════════════════════════════════════════════════════════════
function _orgAgg_(plist, days) {
  var a = { soNguoi: plist.length, revenue: 0, orders: 0, failed: 0, careLeads: 0, target: 0, revTarget: 0, tongTT: 0, closeW: 0, tot: 0, trungbinh: 0, kem: 0, chuadu: 0, scoreSum: 0, scoreN: 0 };
  plist.forEach(function(p) {
    a.revenue += p.revenue; a.orders += p.orders; a.failed += p.failedOrders; a.careLeads += p.careLeads;
    if (p.target > 0) { a.target += p.target; a.revTarget += p.revenue; }
    a.tongTT += p.tongTT; if (p.tyLeChot !== null && p.tyLeChot !== undefined) a.closeW += p.tyLeChot * p.tongTT;
    a[p.rating] = (a[p.rating] || 0) + 1;
    if (p.score !== null && p.score !== undefined) { a.scoreSum += p.score; a.scoreN++; }
  });
  return { soNguoi: a.soNguoi, revenue: Math.round(a.revenue), orders: a.orders,
    aov: a.orders ? Math.round(a.revenue / a.orders) : 0,
    ordersPerDay: Math.round(a.orders / days * 10) / 10,
    pct: a.target > 0 ? Math.round(a.revTarget / a.target * 1000) / 10 : null,
    tyLeChot: a.tongTT ? Math.round(a.closeW / a.tongTT * 10) / 10 : null,
    failed: a.failed, careLeads: a.careLeads,
    failRate: (a.orders + a.failed) ? Math.round(a.failed / (a.orders + a.failed) * 1000) / 10 : 0,
    tot: a.tot, trungbinh: a.trungbinh, kem: a.kem, chuadu: a.chuadu, avgScore: a.scoreN ? Math.round(a.scoreSum / a.scoreN) : null };
}
// ── PHONG BAN (yeu cau Duyen 2026-10-11): TACH RIENG khoi 'doi' Online/Van phong/Thu viec (SALE_GROUPS) de gan phong KHONG anh huong
//    doi tuong Chuong trinh thuong. Luu o Settings: deptList = [{key,label}], saleDepts = {tenNguoi: keyPhong}.
var DEPT_LIST_DEFAULT_ = [
  { key: 'marketing', label: 'Marketing' }, { key: 'sale', label: 'Sale' }, { key: 'cuahang', label: 'Cửa hàng' },
  { key: 'sanxuat', label: 'Sản xuất' }, { key: 'thanhpham', label: 'Thành phẩm' }, { key: 'nguon', label: 'Nguồn' },
  { key: 'ketoan', label: 'Kế toán' }, { key: 'hr', label: 'HR' }, { key: 'media', label: 'Media' }
];
function readDeptList_() {
  try {
    var raw = getSetting_('deptList');
    if (raw) {
      var arr = JSON.parse(raw);
      if (Array.isArray(arr) && arr.length) return arr.filter(function(g) { return g && g.key; }).map(function(g) { return { key: String(g.key), label: String(g.label || g.key) }; });
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEPT_LIST_DEFAULT_));
}
// raw: {ten: key} dung nguyen de tra client; byNorm: {tenChuanHoa: {name,key}} de khop ten khong phan biet hoa/thuong/dau
function readSaleDepts_() {
  var out = { raw: {}, byNorm: {} };
  try {
    var raw = getSetting_('saleDepts');
    if (raw) {
      var o = JSON.parse(raw);
      if (o && typeof o === 'object') Object.keys(o).forEach(function(n) {
        var k = _normTxt_(n);
        if (k && o[n]) { out.raw[n] = String(o[n]); out.byNorm[k] = { name: String(n).trim(), key: String(o[n]) }; }
      });
    }
  } catch (e) {}
  return out;
}
// Gan phong cho tung nguoi theo saleDepts (nguoi nao chua gan = '(chua phan phong)'); nguoi CHI co trong saleDepts (ke toan, HR...)
// ma chua co so lieu thi them vao danh sach voi so lieu 0 de dem dau nguoi cua phong.
function _orgApplyDepts_(people, byKey, sd, deptList, UNK) {
  var lbl = {}; deptList.forEach(function(g) { lbl[g.key] = g.label; });
  var pkeyOD = _salePersonKeyFn_(), byPk = {};   // cau hinh phong luu theo TEN Sale; doi sang khoa danh tinh de ten khac cua cung nguoi cung ra phong do
  Object.keys(sd.byNorm).forEach(function(k0) { var pk0 = pkeyOD(k0); if (!byPk[pk0]) byPk[pk0] = sd.byNorm[k0]; });
  Object.keys(byPk).forEach(function(k) {
    if (byKey[k]) return;
    byKey[k] = { name: byPk[k].name, nhom: '', tier: '', deptKey: '', dept: '', revenue: 0, orders: 0, target: 0, pct: null, tongTT: 0, sdtMangVe: 0, tyLeChot: null, failedOrders: 0, careLeads: 0, score: null, rating: 'chuadu', strengths: [], issues: [], comment: 'Chưa có số liệu trong kỳ này.' };
    people.push(byKey[k]);
  });
  people.forEach(function(x) {
    var dm = byPk[pkeyOD(x.name)];
    if (dm && lbl[dm.key]) { x.deptKey = dm.key; x.dept = lbl[dm.key]; } else { x.deptKey = ''; x.dept = UNK; }
  });
}
// ── PHAN BO PHONG BAN THEO FILE NHAN SU (Duyen yeu cau 2026-10-21) ──
// Nguon: FILE_NHAN_SU_TONG_HOP.xlsx (cot BO PHAN + TEN NHAN VIEN; KHONG luu CCCD/ngay sinh/SDT/dia chi). Ghi 2 Settings: deptList (them phong con thieu) + saleDepts (ten -> key phong).
// CHAY TAY 1 LAN trong Apps Script Editor: datPhongBanTuFileNhanSu() = XEM TRUOC (chi ghi Logger, khong ghi gi); datPhongBanTuFileNhanSu(true) = GHI THAT.
// GOP, khong de: giu moi phong/nguoi dang co ngoai file; nguoi da co (khop ten khong phan biet hoa/thuong) thi doi sang phong theo file, khong tao khoa trung.
// Ten xuat hien o 2 bo phan khac nhau trong file (cung ten 2 nguoi) -> BO QUA va bao trong Logger de gan tay o Settings > Phong ban.
var PHONGBAN_NHANSU_NEW_ = [
  { key: 'banlanhdao', label: 'Ban lãnh đạo' }, { key: 'cskh', label: 'CSKH' }, { key: 'khobaohanh', label: 'Kho bảo hành' },
  { key: 'khoncc', label: 'Kho NCC + SX' }, { key: 'khonhacungcap', label: 'Kho nhà cung cấp' }
];
var PHONGBAN_NHANSU_ = [
  ['Lại Thị Thảo', 'banlanhdao'],
  ['Nguyễn Thị Diệu My', 'hr'],
  ['Nguyễn Thị Mậu', 'hr'],
  ['Lê Xuân Cảnh', 'hr'],
  ['Nguyễn Thị Thúy Hoàn', 'cuahang'],
  ['Lê Trà My', 'cuahang'],
  ['Nguyễn Thùy Trang', 'cuahang'],
  ['Nguyễn Lan Hương', 'cuahang'],
  ['Trần Tú Anh', 'cuahang'],
  ['Hà Thị Kim Thúy', 'cuahang'],
  ['Dương Thị Thanh Tâm', 'nguon'],
  ['Nguyễn Thanh Hồng', 'nguon'],
  ['Hoàng Ngọc Tuấn Tú', 'khobaohanh'],
  ['Vương Minh Anh', 'khobaohanh'],
  ['Võ Hoàng Lan', 'khobaohanh'],
  ['Nguyễn Thị Xoan', 'thanhpham'],
  ['Nguyễn Thị Hồng Vân', 'thanhpham'],
  ['Nghiêm Thị Thu Hằng', 'thanhpham'],
  ['Nguyễn Thu Huyền', 'thanhpham'],
  ['Trần Thị Thơm', 'thanhpham'],
  ['Lê Thị Thanh Hoa', 'thanhpham'],
  ['Vương Thị Trang', 'thanhpham'],
  ['Nguyễn Thị Kim Thu', 'khoncc'],
  ['Phạm Thu Hà', 'sanxuat'],
  ['Nguyễn Thị Lan', 'sanxuat'],
  ['Nguyễn Thu Thủy', 'sanxuat'],
  ['Nguyễn Thị Nhung', 'sanxuat'],
  ['Ngô Trung Thành', 'khonhacungcap'],
  ['Lê Hồng Vân', 'khonhacungcap'],
  ['Ngô Duy Nguyện', 'khonhacungcap'],
  ['Nguyễn Khánh Ly', 'ketoan'],
  ['Nguyễn Thu Huyền', 'ketoan'],
  ['Vương Thúy Anh', 'ketoan'],
  ['Phạm Thị Oanh', 'ketoan'],
  ['Đào Thị Hồng Hạnh', 'ketoan'],
  ['Kiều Mai Thanh Thùy', 'ketoan'],
  ['Âu Thị Hải Yến', 'ketoan'],
  ['Phạm Thị Hồng', 'ketoan'],
  ['Trịnh Tuấn Anh', 'ketoan'],
  ['Nguyễn Lâm Yến Nhi', 'ketoan'],
  ['Nguyễn Thế Anh', 'ketoan'],
  ['Trần Văn Trường', 'media'],
  ['Trần Anh Tuấn', 'media'],
  ['Trần Huy Hoàng', 'media'],
  ['Nguyễn Thúy Quỳnh', 'cskh'],
  ['Bùi Đoàn Thùy Mến', 'cskh'],
  ['Vũ Thị Thu Trang', 'cskh'],
  ['Trịnh Hằng Nga', 'cskh'],
  ['Nguyễn Mỹ Linh', 'cskh'],
  ['Ngô Việt Huy', 'marketing'],
  ['Nguyễn Văn Hưng', 'marketing'],
  ['Hoàng Thị Duyên', 'sale'],
  ['Trịnh Phương Anh', 'sale'],
  ['Nguyễn Thị Hải Yến', 'sale'],
  ['Nguyễn Phương Anh', 'sale'],
  ['Nguyễn Huyền Trang', 'sale'],
  ['Lê Kiều Ninh', 'sale'],
  ['Phan Thị Ngọc Hà', 'sale'],
  ['Nguyễn Phương Thanh', 'sale'],
  ['NguyễN Bích Ngọc', 'sale'],
  ['Đinh Thị Thu Thủy', 'sale'],
  ['Ninh Thị Ngà', 'sale'],
  ['Nguyễn Thị Phương Thảo', 'sale'],
  ['Mai Thi Thu Huyền', 'sale'],
  ['Nguyễn Thị Bích', 'sale'],
  ['Nguyễn Thị Thùy Dung', 'sale'],
  ['Tạ Thúy Hà', 'sale'],
  ['Quách Thị Minh', 'sale'],
  ['Phạm Thị Hoàng Tươi', 'sale'],
  ['Nguyễn Thị Tuyết Mai', 'sale']
];
function _phongBanNhanSuPlan_(deptListCur, saleDeptsCur) {
  var list = (deptListCur || []).map(function (g) { return { key: g.key, label: g.label }; });
  var haveKey = {}; list.forEach(function (g) { haveKey[g.key] = 1; });
  var addDepts = [];
  // Them MOI phong ma file dung ma deptList dang chay chua co (ke ca phong mac dinh da bi xoa/sua tren CRM) — thieu key thi nguoi duoc gan se hien '(chua phan phong)'.
  var used = {}; PHONGBAN_NHANSU_.forEach(function (r) { used[r[1]] = 1; });
  DEPT_LIST_DEFAULT_.concat(PHONGBAN_NHANSU_NEW_).forEach(function (g) { if (used[g.key] && !haveKey[g.key]) { haveKey[g.key] = 1; list.push({ key: g.key, label: g.label }); addDepts.push(g.key); } });
  var cnt = {}; PHONGBAN_NHANSU_.forEach(function (r) { var k = _normTxt_(r[0]); cnt[k] = (cnt[k] || {}); cnt[k][r[1]] = 1; });
  var map = {}; Object.keys(saleDeptsCur || {}).forEach(function (n) { map[n] = saleDeptsCur[n]; });
  var byNorm = {}; Object.keys(map).forEach(function (n) { byNorm[_normTxt_(n)] = n; });
  var added = [], changed = [], same = [], skipped = [];
  PHONGBAN_NHANSU_.forEach(function (r) {
    var k = _normTxt_(r[0]);
    if (Object.keys(cnt[k]).length > 1) { if (skipped.indexOf(r[0]) < 0) skipped.push(r[0]); return; }
    var exist = byNorm[k];
    if (exist === undefined) { map[r[0]] = r[1]; byNorm[k] = r[0]; added.push(r[0] + ' -> ' + r[1]); }
    else if (map[exist] !== r[1]) { changed.push(exist + ': ' + map[exist] + ' -> ' + r[1]); map[exist] = r[1]; }
    else same.push(exist);
  });
  return { deptList: list, saleDepts: map, addDepts: addDepts, added: added, changed: changed, same: same, skipped: skipped };
}
function datPhongBanTuFileNhanSu(apply) {
  var cur = {}; try { cur = JSON.parse(getSetting_('saleDepts') || '{}') || {}; } catch (e) { cur = {}; }
  var plan = _phongBanNhanSuPlan_(readDeptList_(), cur);
  Logger.log('Phong moi them vao danh sach: ' + (plan.addDepts.join(', ') || '(khong)'));
  Logger.log('Nguoi THEM MOI (' + plan.added.length + '): ' + plan.added.join(' | '));
  Logger.log('Nguoi DOI PHONG (' + plan.changed.length + '): ' + (plan.changed.join(' | ') || '(khong)'));
  Logger.log('Nguoi da dung phong (' + plan.same.length + ') — giu nguyen');
  Logger.log('BO QUA vi trung ten o nhieu bo phan (' + plan.skipped.length + '): ' + (plan.skipped.join(', ') || '(khong)') + ' — gan tay o Settings > Phong ban');
  if (apply !== true) { Logger.log('=> XEM TRUOC, chua ghi gi. Chay datPhongBanTuFileNhanSu(true) de ghi that.'); return plan; }
  setSetting_('deptList', JSON.stringify(plan.deptList));
  setSetting_('saleDepts', JSON.stringify(plan.saleDepts));
  try { CacheService.getScriptCache().remove('orgOv_v2_'); } catch (e2) {}
  Logger.log('=> DA GHI deptList + saleDepts. Vao CRM Ctrl+F5 > Settings > Phong ban de kiem tra (hoac bam Lam moi o Tong quan).');
  return plan;
}

// ── HO SO NHAN SU: luu NGAY SINH + SDT + DIA CHI (Duyen yeu cau 2026-10-21) ──
// DU LIEU CA NHAN => KHONG dua vao repo (repo GitHub dang CONG KHAI). Nguon la 1 TAB trong chinh Google Sheet CRM do Duyen tu nhap file xlsx vao
// (Google Sheets > File > Nhap > tai file > "Chen trang tinh moi", dat ten tab = NhanSuImport). CHAY TAY trong Apps Script Editor:
// nhapHoSoNhanSu() = XEM TRUOC (khong ghi); nhapHoSoNhanSu(true) = ghi vao sheet 'HoSoNhanSu'. Sheet nay KHONG co action GAS nao doc/tra ra
// (chi mo truc tiep bang Google Sheets) nen chi nguoi co quyen sua Sheet moi thay. KHONG nhap CCCD (co chu y bo qua cot CCCD).
// Khoa dong = ten + bo phan (khong phan biet hoa/thuong/dau) nen 2 nguoi trung ten o 2 bo phan van la 2 dong. Chay lai = cap nhat dong cu, khong nhan doi.
var SH_HOSO_NS = 'HoSoNhanSu';
var HOSO_NS_HEADERS = ['name', 'dept', 'position', 'birthday', 'phone', 'address', 'updatedAt'];
function _nsFold_(s) { return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim(); }
function _nsDate_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'GMT+7', 'dd/MM/yyyy');
  return String(v == null ? '' : v).trim();
}
function _nsPhone_(v) {
  var d = String(v == null ? '' : v).replace(/[\s.\-()]/g, '');
  if (/^\d{9}$/.test(d)) d = '0' + d;   // Sheets bo so 0 dau khi doc SDT thanh so
  return d;
}
// values = mang 2 chieu cua tab nguon (dong 1 = tieu de). Tra { rows:[{name,dept,position,birthday,phone,address}], missing:[cot thieu] }. Khong bao gio doc cot CCCD.
function _nsBuildRows_(values) {
  var hdr = (values && values[0] || []).map(_nsFold_), col = {};
  [['name', 'ten nhan vien'], ['dept', 'bo phan'], ['position', 'vi tri'], ['birthday', 'ngay sinh'], ['phone', 'so dien thoai'], ['address', 'dia chi hien tai']]
    .forEach(function (x) { col[x[0]] = hdr.indexOf(x[1]); });
  var missing = []; Object.keys(col).forEach(function (k) { if (col[k] < 0) missing.push(k); });
  var rows = [];
  if (col.name < 0) return { rows: rows, missing: missing };
  for (var i = 1; i < values.length; i++) {
    var r = values[i], nm = String(r[col.name] == null ? '' : r[col.name]).replace(/\s+/g, ' ').trim();
    if (!nm) continue;
    rows.push({ name: nm, dept: col.dept >= 0 ? String(r[col.dept] || '').replace(/\s+/g, ' ').trim() : '',
      position: col.position >= 0 ? String(r[col.position] || '').trim() : '', birthday: col.birthday >= 0 ? _nsDate_(r[col.birthday]) : '',
      phone: col.phone >= 0 ? _nsPhone_(r[col.phone]) : '', address: col.address >= 0 ? String(r[col.address] || '').replace(/\s+/g, ' ').trim() : '' });
  }
  return { rows: rows, missing: missing };
}
function nhapHoSoNhanSu(apply, tenTabNguon) {
  var src = getCrmSS_().getSheetByName(tenTabNguon || 'NhanSuImport');
  if (!src) throw new Error('Chua co tab "' + (tenTabNguon || 'NhanSuImport') + '" trong Google Sheet CRM. Nhap file xlsx vao thanh tab moi voi ten do (File > Nhap) roi chay lai.');
  var b = _nsBuildRows_(src.getDataRange().getValues());
  if (b.missing.length) Logger.log('CANH BAO thieu cot: ' + b.missing.join(', ') + ' (cot thieu se de trong)');
  var sh = getSheet_(SH_HOSO_NS, HOSO_NS_HEADERS), last = sh.getLastRow();
  var cur = last >= 2 ? sh.getRange(2, 1, last - 1, HOSO_NS_HEADERS.length).getValues() : [], idx = {};
  cur.forEach(function (r, i) { idx[_nsFold_(r[0]) + '|' + _nsFold_(r[1])] = i; });
  var now = Utilities.formatDate(new Date(), 'GMT+7', 'yyyy-MM-dd HH:mm'), add = 0, upd = 0, same = 0;
  b.rows.forEach(function (x) {
    var line = [x.name, x.dept, x.position, x.birthday, x.phone, x.address, now], k = _nsFold_(x.name) + '|' + _nsFold_(x.dept);
    if (idx[k] === undefined) { idx[k] = cur.length; cur.push(line); add++; return; }
    var o = cur[idx[k]];
    if (o.slice(0, 6).join('\u0001') === line.slice(0, 6).join('\u0001')) { same++; return; }
    cur[idx[k]] = line; upd++;
  });
  Logger.log('Doc ' + b.rows.length + ' nguoi tu tab nguon: THEM MOI ' + add + ' · CAP NHAT ' + upd + ' · khong doi ' + same + '. Tong dong sau khi ghi: ' + cur.length);
  if (apply !== true) { Logger.log('=> XEM TRUOC, chua ghi gi. Chay nhapHoSoNhanSu(true) de ghi that.'); return { add: add, upd: upd, same: same }; }
  if (!cur.length) return { add: 0, upd: 0, same: 0 };
  var rng = sh.getRange(2, 1, cur.length, HOSO_NS_HEADERS.length);
  rng.setNumberFormat('@');   // luu dang CHU: giu so 0 dau cua SDT, ngay sinh khong bi Sheets doi thanh Date, chu dau = + - @ khong thanh cong thuc
  rng.setValues(cur);
  Logger.log('=> DA GHI sheet ' + SH_HOSO_NS + '. Nen XOA tab nguon sau khi kiem tra (de khong con ban sao CCCD) va chi chia se Sheet cho nguoi can.');
  return { add: add, upd: upd, same: same };
}

// ═══ TỔNG QUAN: TRẢ NGAY SỐ LIỆU GẦN NHẤT, CẬP NHẬT NỀN (Duyên 30/11: "xử lý báo cáo load nhanh ko lỗi") ═══
// NGUYÊN NHÂN GỐC: orgOverview_ tính từ đầu mỗi khi cache 5 phút hết (đo thực: 51–59 s lúc ấm, ước 90–100 s lúc nguội) mà Cloudflare cắt ở 100 s (lỗi 524)
// → người dùng chờ rất lâu hoặc gặp lỗi. Nay: (1) mỗi lần tính xong lưu thêm bản "gần nhất" TTL 6 giờ (orgOvLast_v2_*); (2) request thường mà hết cache 5 phút
// → trả NGAY bản gần nhất (stale:true, staleAgeMin) KHÔNG tính lại; trình duyệt tự gọi refresh=1 chạy nền (js/31); (3) nhịp tim 5 phút (sbNhipTimTick_) gọi
// orgOverviewWarm_ làm nóng kỳ mặc định (1 tháng hiện tại → hôm nay) nên thường luôn có bản mới. Chỉ tắt bằng Settings orgWarm = 0. Chưa có bản nào → tính như cũ.
var ORG_OV_LAST_TTL_S_ = 21600;                 // 6 giờ (tối đa của CacheService)
var ORG_WARM_MIN_AGE_MS_ = 8 * 60 * 1000;       // bản gần nhất mới hơn 8 phút thì nhịp tim không tính lại
function _orgOvKeys_(from, to) { return { fresh: 'orgOv_v2_' + from + '_' + to, last: 'orgOvLast_v2_' + from + '_' + to }; }
// Trả đối tượng đã cache (bản mới còn hạn 5 phút → cached; không thì bản gần nhất → stale), hoặc null (phải tính).
function _orgOvServe_(from, to, refresh) {
  if (refresh) return null;
  var k = _orgOvKeys_(from, to), hit = _cacheGetBig_(k.fresh);
  if (hit) { try { var o = JSON.parse(hit); o.cached = true; return o; } catch (eh) {} }
  var last = _cacheGetBig_(k.last);
  if (last) { try { var os = JSON.parse(last); os.cached = true; os.stale = true; os.staleAgeMin = os.generatedMs ? Math.max(0, Math.round((Date.now() - os.generatedMs) / 60000)) : null; return os; } catch (el) {} }
  return null;
}
function _orgOvStore_(from, to, out) {
  var k = _orgOvKeys_(from, to);
  try { out.generatedMs = Date.now(); var str = JSON.stringify(out); _cachePutBig_(k.fresh, str, 300); _cachePutBig_(k.last, str, ORG_OV_LAST_TTL_S_); } catch (e) {}
}
// Làm nóng Tổng quan kỳ mặc định. Trả 'off' | 'fresh' | 'running' | 'warmed'. Không để 2 lần chạy chồng nhau (khoá cache 240 s).
function orgOverviewWarm_(force) {
  try { if (String(getSetting_('orgWarm') || '').trim() === '0') return 'off'; } catch (e0) {}
  var today = _vnYmd_(new Date()), from = today.substring(0, 8) + '01', k = _orgOvKeys_(from, today);
  if (!force) {
    var cur = _cacheGetBig_(k.last);
    if (cur) { try { var o = JSON.parse(cur); if (o.generatedMs && Date.now() - o.generatedMs < ORG_WARM_MIN_AGE_MS_) return 'fresh'; } catch (e1) {} }
  }
  var cache = CacheService.getScriptCache();
  if (cache.get('orgWarmRun')) return 'running';
  cache.put('orgWarmRun', '1', 240);
  try { _rptMemoRun_(function () { return orgOverview_({ from: from, to: today, refresh: '1' }); }); return 'warmed'; }
  finally { try { cache.remove('orgWarmRun'); } catch (e2) {} }
}
// ═══ BÁO CÁO B / F / G: CÙNG CƠ CHẾ "TRẢ NGAY SỐ GẦN NHẤT" (Duyên 30/11: "báo cáo B F G lỗi, quay tít") ═══
// NGUYÊN NHÂN GỐC: F (saleKpiReport) KHÔNG có cache máy chủ nào nên lần nào cũng tính lại (đọc đơn nhiều tháng + KPI từng Sale); B và G (G gọi salesReportB kéo thêm 30 ngày Pos)
// chỉ cache 120 s ⇒ mở sau 2 phút là chờ lâu, vượt 55 s của trình duyệt (G: 150 s) thì báo lỗi/quay mãi. Nay: mỗi lần tính xong lưu thêm bản "gần nhất" 6 giờ (L_<khoá>);
// hết 120 s mà còn bản gần nhất → TRẢ NGAY (stale:true, staleAgeMin), trình duyệt tự gọi refresh=1 chạy nền (js/10 _srBgRefresh_); nhịp tim 5 phút làm nóng
// MỖI LẦN 1 báo cáo (xoay vòng B → G → F, kỳ "Tháng này", bộ lọc mặc định) — tắt bằng Settings repWarm = 0.
var REP_LAST_TTL_S_ = 21600;
var REP_WARM_MIN_AGE_MS_ = 10 * 60 * 1000;
function _repServe_(freshKey, refresh) {
  if (refresh) return null;
  var hit = _cacheGetBig_(freshKey);
  if (hit) { try { var o = JSON.parse(hit); o.cached = true; return o; } catch (e1) {} }
  var last = _cacheGetBig_('L_' + freshKey);
  if (last) { try { var os = JSON.parse(last); os.cached = true; os.stale = true; os.staleAgeMin = os.generatedMs ? Math.max(0, Math.round((Date.now() - os.generatedMs) / 60000)) : null; return os; } catch (e2) {} }
  return null;
}
function _repStore_(freshKey, obj, freshTtl) {
  try { obj.generatedMs = Date.now(); var str = JSON.stringify(obj); _cachePutBig_(freshKey, str, freshTtl); _cachePutBig_('L_' + freshKey, str, REP_LAST_TTL_S_); } catch (e) {}
}
function _repLastAgeMs_(freshKey) {
  var last = _cacheGetBig_('L_' + freshKey); if (!last) return null;
  try { var o = JSON.parse(last); return o.generatedMs ? Date.now() - o.generatedMs : null; } catch (e) { return null; }
}
function _repSplit_(s) { return s ? String(s).split(',').map(function (x) { return x.trim(); }).filter(function (x) { return x; }) : []; }
// Khi DANG LOC Sale: cho client biet loc co ra don khong va, neu khong, ten nao tren don trong ky GAN GIONG (khoi doan: sai chinh ta / ten khac / khong co don trong ky).
function _saleFilterInfo_(asked, matchedN, seen, showHidden) {
  var keys = Object.keys(seen || {}), sim = [];
  (asked || []).forEach(function(a) {
    var fa = _normTxt_(a); if (!fa) return;
    keys.forEach(function(nm) { var fn = _normTxt_(nm); if (sim.length < 8 && sim.indexOf(nm) < 0 && fn !== fa && (fn.indexOf(fa) !== -1 || fa.indexOf(fn) !== -1 || (fa.length >= 4 && fn.slice(0, 4) === fa.slice(0, 4)))) sim.push(nm); });
  });
  return { asked: asked || [], matchedOrders: matchedN, showHidden: !!showHidden, similar: sim, scanned: keys.length };
}
function _reportBFilters_(pB) {
  return { dateFrom: pB.dateFrom || '', dateTo: pB.dateTo || '',
           sale: _repSplit_(pB.sale), nguon: _repSplit_(pB.nguon), marketer: _repSplit_(pB.marketer),
           sanPham: pB.sanPham || '',
           careStatus: _repSplit_(pB.careStatus), khStatus: _repSplit_(pB.khStatus),
           zaloStatus: _repSplit_(pB.zaloStatus), nickZalo: pB.nickZalo || '',
           // Duyen 2026-12-17: LOC THEO SALE => luon hien du don cua nguoi do KE CA khi ho nam trong hiddenSales (vd hoangkieu1997 loc khong ra); cong tac "Hien ca sale/kenh da an" (showHidden=1) = xem toan cong ty.
           // NGUYEN NHAN GOC: Bao cao B an Sale/Page theo cai dat admin (_donHiddenChecker_) ke ca khi nguoi dung chu dong loc dung ten nguoi bi an -> 0 don. Chi ap cho Bao cao B tren web (buildSalesReportB_ goi noi bo khac KHONG doi).
           showHidden: pB.showHidden === '1' || pB.showHidden === 'true' || _repSplit_(pB.sale).length > 0,
           withBaseProduct: true };   // Bao cao check nguoc Base can san pham + kenh cua tung don goc Base (Duyen 2026-11-09); co trong filters nen vao khoa cache luon
}
function _reportBKey_(fB) {
  var snapB_ = _readPosSnapshots_();   // dau moc chot vao khoa cache: bam Chot/Chot lai la bang Theo Sale doi NGAY (khong doi het 120s cache cu)
  return _reportCacheKey_('salesB7_' + Object.keys(snapB_).sort().map(function (k) { return k.slice(2).replace('-', '') + String((snapB_[k] || {}).closedAt || '').replace(/\D/g, ''); }).join('.') + '_', fB);
}
function reportBCached_(fB, refresh) {
  var cKeyB = _reportBKey_(fB), served = _repServe_(cKeyB, refresh);
  if (served) return served;
  var t0 = Date.now(), resB = buildSalesReportB_(fB), t1 = Date.now();
  _repStore_(cKeyB, resB, 120);   // CacheService chi nhan <=100KB/gia tri nen luu theo cum (_cachePutBig_)
  try { Logger.log('PERF salesReportB from=' + fB.dateFrom + ' to=' + fB.dateTo + ' buildMs=' + (t1 - t0) + ' totalMs=' + (Date.now() - t0) + ' orders=' + (resB.totalOrders || '')); } catch (eL) {}
  return resB;
}
function _reportFFilters_(pF) {
  return { dateFrom: pF.dateFrom || '', dateTo: pF.dateTo || '', dateField: pF.dateField || 'ngayTao',
           sale: _repSplit_(pF.sale), kenh: _repSplit_(pF.kenh), sanPham: pF.sanPham || '', byCreator: false };
}
function _reportFKey_(fF) {
  // F phu thuoc cau hinh KPI + phan loai doi => dau van tay vao khoa de doi cai dat la co hieu luc NGAY (khong doi het cache cu).
  var raw = ''; try { raw = String(getSetting_('saleKpiConfig') || '') + '|' + String(getSetting_('saleChannels') || ''); } catch (e) {}
  var h = 5381; for (var i = 0; i < raw.length; i++) h = ((h << 5) + h + raw.charCodeAt(i)) | 0;
  return _reportCacheKey_('kpiF1_x' + (h >>> 0) + '_', fF);
}
function reportFCached_(fF, refresh) {
  var key = _reportFKey_(fF), served = _repServe_(key, refresh);
  if (served) return served;
  var t0 = Date.now(), res = buildSaleKpiReport_(fF);
  _repStore_(key, res, 120);
  try { Logger.log('PERF saleKpiReport from=' + fF.dateFrom + ' to=' + fF.dateTo + ' totalMs=' + (Date.now() - t0)); } catch (eL) {}
  return res;
}
// Làm nóng 1 báo cáo mỗi lượt nhịp tim (xoay vòng B → G → F). Trả 'off' | 'fresh' | 'running' | 'B' | 'G' | 'F'.
function reportsWarmTick_(force) {
  try { if (String(getSetting_('repWarm') || '').trim() === '0') return 'off'; } catch (e0) {}
  var today = _vnYmd_(new Date()), ym = today.substring(0, 7), from = ym + '-01', to = _tbMonthEnd_(ym);
  var jobs = [
    { name: 'B', key: function () { return _reportBKey_(_reportBFilters_({ dateFrom: from, dateTo: to })); }, run: function () { reportBCached_(_reportBFilters_({ dateFrom: from, dateTo: to }), true); } },
    { name: 'G', key: function () { return _reportBKey_(_reportBFilters_({ dateFrom: from, dateTo: _tbYmdAdd_(to, 30) })); }, run: function () { reportBCached_(_reportBFilters_({ dateFrom: from, dateTo: _tbYmdAdd_(to, 30) }), true); } },
    { name: 'F', key: function () { return _reportFKey_(_reportFFilters_({ dateFrom: from, dateTo: to })); }, run: function () { reportFCached_(_reportFFilters_({ dateFrom: from, dateTo: to }), true); } }
  ];
  var cache = CacheService.getScriptCache();
  if (cache.get('repWarmRun')) return 'running';
  var start = Number(cache.get('repWarmIdx') || 0) % jobs.length, pick = -1;
  for (var n = 0; n < jobs.length; n++) {
    var j = (start + n) % jobs.length, age = _repLastAgeMs_(jobs[j].key());
    if (force || age === null || age >= REP_WARM_MIN_AGE_MS_) { pick = j; break; }
  }
  if (pick < 0) return 'fresh';
  cache.put('repWarmRun', '1', 300);
  try { jobs[pick].run(); cache.put('repWarmIdx', String((pick + 1) % jobs.length), 21600); return jobs[pick].name; }
  finally { try { cache.remove('repWarmRun'); } catch (e2) {} }
}
function reportsWarmNow() { var r = reportsWarmTick_(true); Logger.log('reportsWarm: ' + r); return r; }
// Chạy tay trong Apps Script Editor để làm nóng ngay (và xem kết quả trong Execution log).
function orgOverviewWarmNow() { var r = orgOverviewWarm_(true); Logger.log('orgOverviewWarm: ' + r); return r; }
function orgOverview_(p) {
  var today = _vnYmd_(new Date());
  var from = p.from || p.dateFrom || (today.substring(0, 8) + '01'), to = p.to || p.dateTo || today;
  if (from > to) return jsonOut_({ ok: false, error: 'Khoảng ngày bị ngược (từ ' + from + ' sau đến ' + to + ').' });
  var served = _orgOvServe_(from, to, p.refresh === '1');
  if (served) return jsonOut_(served);
  var pkeyOrg = _salePersonKeyFn_(); function nkOrg(n) { return pkeyOrg(n); }   // KHOP SALE: ten khac nhau cua cung 1 nguoi (KPI, Pancake, Teams, ngay) -> 1 nguoi
  var effTo = to > today ? today : to;
  var days = Math.max(1, Math.round((Date.parse(effTo + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 86400000) + 1);
  // Chi so Pos (don huy/hoan + don theo ngay tung nguoi) lay qua posMetrics_ DUNG CHUNG (P0d) — 1 lan doc Pos thay vi tu goi B/G rieng. Doanh thu/so don/KPI van tu KPI Sale (Base), KHONG doi.
  var dailySkipped = days > 93, daily = {}, posWarn = [];
  var pos = null, tmOrg = {}, _tO0 = Date.now();   // tmOrg = ms tung buoc (tra ve o `timing`, ghi Logger) — de tim buoc gay 524 (Cloudflare cho Apps Script >100 s)
  try { pos = posMetrics_({ from: from, to: to, parts: dailySkipped ? ['failed'] : ['revenue', 'failed'], withDaily: !dailySkipped, keepRawB: true, timing: tmOrg }); } catch (eP) { posWarn.push('Không đọc được chỉ số Pos: ' + eP.message); }
  tmOrg.posMetrics = Date.now() - _tO0;
  if (pos) posWarn = posWarn.concat(pos.warnings || []);
  var m = buildTeamMetrics_(from, to, pos && pos.ok ? pos : null, tmOrg), sc = scoreTeam_(m.list), warnings = m.warnings.concat(posWarn);
  var people = sc.people, byKey = {};
  people.forEach(function(x) { byKey[nkOrg(x.name)] = x; });
  // Don theo ngay tung nguoi (chi khi ky <= 93 ngay de payload gon)
  if (!dailySkipped) {
    if (pos && pos.bySaleDay) Object.keys(pos.bySaleDay).forEach(function(nm) { daily[nkOrg(nm)] = pos.bySaleDay[nm]; });
    else { warnings.push('Không đọc được đơn theo ngày.'); dailySkipped = true; }
  }
  // Team + thanh vien (ke ca nguoi chua co so lieu -> hien o "Chua du du lieu" de quan ly thay)
  var teams = [];
  try { teams = readTeams_(getCrmSS_().getSheetByName(SH_TEAM)); } catch (eT) { warnings.push('Không đọc được danh sách team: ' + eT.message); }
  var teamsOf = {}, leaderOf = {};
  teams.forEach(function(t) {
    var names = [], seen = {};
    function add(n) { var k = nkOrg(n); if (!k || seen[k]) return; seen[k] = true; names.push(String(n).trim());
      if (!byKey[k]) { byKey[k] = { name: String(n).trim(), nhom: '', tier: '', deptKey: '', dept: '', revenue: 0, orders: 0, target: 0, pct: null, tongTT: 0, sdtMangVe: 0, tyLeChot: null, failedOrders: 0, careLeads: 0, score: null, rating: 'chuadu', strengths: [], issues: [], comment: 'Chưa có số liệu trong kỳ này.' }; people.push(byKey[k]); }
      (teamsOf[k] = teamsOf[k] || []).push(t.name); }
    add(t.leader); (t.members || []).forEach(add);
    t._names = names;
    if (nkOrg(t.leader)) (leaderOf[nkOrg(t.leader)] = leaderOf[nkOrg(t.leader)] || []).push(t.name);
  });
  var UNK = '(chưa phân phòng)';
  var deptList = readDeptList_(), saleDeptsCfg = readSaleDepts_();
  _orgApplyDepts_(people, byKey, saleDeptsCfg, deptList, UNK);   // phong = cai dat rieng (deptList/saleDepts), KHONG dung doi Online/Offline
  people.forEach(function(x) {
    var k = nkOrg(x.name);
    x.ordersPerDay = Math.round(x.orders / days * 10) / 10;
    x.aov = x.orders ? Math.round(x.revenue / x.orders) : 0;
    x.teams = teamsOf[k] || []; x.leaderOf = leaderOf[k] || []; x.isLeader = x.leaderOf.length > 0;
    var ls = {}; teams.forEach(function(t) { if ((teamsOf[k] || []).indexOf(t.name) !== -1 && t.leader && nkOrg(t.leader) !== k) ls[String(t.leader).trim()] = true; });
    x.leaders = Object.keys(ls);
    var d = daily[k] || {}, ds = Object.keys(d).sort();
    x.activeDays = ds.length;
    x.ordersPerActiveDay = ds.length ? Math.round(x.orders / ds.length * 10) / 10 : 0;
    x.daily = dailySkipped ? null : ds.map(function(dd) { return [dd, d[dd][0], Math.round(d[dd][1])]; });
  });
  var teamOut = teams.map(function(t) {
    var pl = t._names.map(function(n) { return byKey[nkOrg(n)]; }).filter(Boolean), cnt = {};
    pl.forEach(function(x) { if (x.deptKey) { cnt[x.deptKey] = cnt[x.deptKey] || { n: 0, rev: 0, label: x.dept }; cnt[x.deptKey].n++; cnt[x.deptKey].rev += x.revenue; } });
    var best = Object.keys(cnt).sort(function(a, b) { return (cnt[b].n - cnt[a].n) || (cnt[b].rev - cnt[a].rev); })[0];
    var o = _orgAgg_(pl, days);
    o.id = t.id; o.name = t.name; o.color = t.color || ''; o.leader = t.leader || ''; o.members = t._names; o.deptKey = best || ''; o.dept = best ? cnt[best].label : UNK;
    return o;
  });
  var dmap = {};
  people.forEach(function(x) { var k = x.deptKey || '_none'; (dmap[k] = dmap[k] || { key: x.deptKey || '', label: x.dept, list: [] }).list.push(x); });
  deptList.forEach(function(g) { if (!dmap[g.key]) dmap[g.key] = { key: g.key, label: g.label, list: [] }; });   // hien du cac phong ke ca phong chua co ai
  var deptOut = Object.keys(dmap).map(function(k) {
    var g = dmap[k], o = _orgAgg_(g.list, days);
    o.key = g.key; o.label = g.label;
    o.teams = teamOut.filter(function(t) { return t.deptKey === g.key; }).map(function(t) { return t.name; });
    var ls = {}; teamOut.forEach(function(t) { if (t.deptKey === g.key && t.leader) ls[t.leader] = true; }); o.leaders = Object.keys(ls);
    return o;
  }).sort(function(a, b) { return b.revenue - a.revenue; });
  teamOut.sort(function(a, b) { return b.revenue - a.revenue; });
  var order = { tot: 0, trungbinh: 1, kem: 2, chuadu: 3 };
  people.sort(function(a, b) { return (order[a.rating] - order[b.rating]) || ((b.score || 0) - (a.score || 0)) || (b.revenue - a.revenue); });
  var out = { ok: true, from: from, to: to, days: days, generatedAt: Utilities.formatDate(new Date(), 'Asia/Ho_Chi_Minh', 'dd/MM/yyyy HH:mm'),
    company: _orgAgg_(people, days), depts: deptOut, teams: teamOut, people: people, deptList: deptList, saleDepts: saleDeptsCfg.raw, dailySkipped: dailySkipped, warnings: warnings,
    note: 'Phòng = cài đặt riêng ở nút “Cài đặt phòng” (không liên quan Online/Văn phòng/Thử việc và không ảnh hưởng thưởng). Một người thuộc nhiều team thì được tính ở cả các team đó (tổng các team có thể lớn hơn tổng phòng/công ty). Đơn/ngày = số đơn ÷ số ngày trong kỳ (tính đến hôm nay). Điểm & xếp loại: xem quy tắc ở "AI phân tích team".' };
  tmOrg.total = Date.now() - _tO0; out.timing = tmOrg;
  try { Logger.log('orgOverview ' + from + '..' + to + ' ms: ' + JSON.stringify(tmOrg)); } catch (el) {}
  _orgOvStore_(from, to, out);   // bản mới 5 phút + bản gần nhất 6 giờ (trả ngay khi hết hạn 5 phút)
  return jsonOut_(out);
}
// Chay tay trong Apps Script Editor (chon ten ham -> Run -> xem Execution log): do ms tung buoc cua Tong quan, bo qua cache. Gui dong log cho nguoi sua.
function _orgTimeRun_(from, to) {
  var r = JSON.parse(orgOverview_({ from: from, to: to, refresh: '1' }).getContent());
  Logger.log('orgOverview ' + from + '..' + to + ' ok=' + r.ok + ' people=' + (r.people ? r.people.length : '-') + ' timing(ms)=' + JSON.stringify(r.timing || null));
  return r.timing || null;
}
// Chay tay: KIEM TRA nhip tim lam nong cache co hoat dong khong (trigger co duoc cai? cache cac bao cao nang co dang co?). Doc-chi, khong tinh gi nang, khong ghi gi.
// Gui dong log 'nhipTim ...' cho Claude. Neu thieu trigger sbNhipTimTick_ -> chay installSbHeartbeatTrigger_().
function kiemTraNhipTim() {
  var out = { trigger: [], orgWarmSetting: '', cache: {} };
  try { out.trigger = ScriptApp.getProjectTriggers().map(function(t) { return t.getHandlerFunction() + '/' + t.getEventType(); }); } catch (e1) { out.trigger = ['loi:' + e1]; }
  out.coNhipTim = out.trigger.some(function(x) { return x.indexOf('sbNhipTimTick_') === 0; });
  try { out.orgWarmSetting = String(getSetting_('orgWarm') || ''); } catch (e2) {}
  var today = _vnYmd_(new Date()), from = today.substring(0, 8) + '01', ym = today.substring(0, 7);
  function has(k) { try { var v = _cacheGetBig_(k); return v ? v.length : 0; } catch (e) { return -1; } }
  out.cache.donChiTiet_v4 = has('donChiTiet_v4');
  out.cache.acct_split_v3 = has('acct_split_v3');
  var ov = _orgOvKeys_(from, today), last = 0, ageS = null;
  try { var lv = _cacheGetBig_(ov.last); if (lv) { last = lv.length; var o = JSON.parse(lv); if (o.generatedMs) ageS = Math.round((Date.now() - o.generatedMs) / 1000); } } catch (e3) {}
  out.cache.orgOverviewLast = last; out.orgOverviewTuoiGiay = ageS;
  var startYm = '2026-09'; try { startYm = readSaleKpiConfig_().trackingStartMonth || startYm; } catch (e4) {}
  out.cache.doanhThuThang = {};
  _ymMonthsBetween_(startYm, ym).forEach(function(m) { out.cache.doanhThuThang[m] = has('saleMonthlyRevMo_v1_' + m); });
  Logger.log('nhipTim ' + JSON.stringify(out));
  return out;
}
function xemThoiGianOrgOverview() {   // THANG NAY (tu dau thang den hom nay)
  var today = _vnYmd_(new Date());
  return _orgTimeRun_(today.substring(0, 8) + '01', today);
}
function xemThoiGianOrgOverviewThangTruoc() {   // CA THANG TRUOC — dung ky gay loi 524 (vd 01-29/11); dau thang moi 'thang nay' chi co 1 ngay nen khong tai hien duoc
  var t = _vnYmd_(new Date()), y = Number(t.substring(0, 4)), m = Number(t.substring(5, 7));
  var py = m === 1 ? y - 1 : y, pm = m === 1 ? 12 : m - 1;
  var last = new Date(Date.UTC(py, pm, 0)).getUTCDate(), mm = ('0' + pm).slice(-2);
  return _orgTimeRun_(py + '-' + mm + '-01', py + '-' + mm + '-' + last);
}
// Chay tay trong Apps Script Editor (Duyen 2026-12-01: "don chia quay voi Sale khong thay doanh thu o CRM / Excel doi soat"): DO THEO TUNG SDT xem don Pos nam o dau, la don quay hay khong
// (saleRatio 0.3), khach co trong trang tinh "Khach Sale qua cua hang" (Bao cao L) khong, phan chia 30% da duoc tinh cho ai / bi bo qua vi sao (trung the, hoan, Ko den, thieu ten Sale...).
// Doi mang SDT_ hoac truyen vao: xemDonChiaQuayTheoSdt(['0986908365', ...], '2026-10-01'). KHONG ghi gi vao sheet (chi doc + Logger.log).
function traDonChiaQuayTheoSdt_(phones, dateFrom, dateTo) {
  var want = {}, list = [];
  (phones || []).forEach(function(p) { var n = normPhone_(p); if (n && !want[n]) { want[n] = true; list.push(n); } });
  var out = { dateFrom: dateFrom, dateTo: dateTo, phones: list, byPhone: {} };
  list.forEach(function(n) { out.byPhone[n] = { pos: [], store: [], ketLuan: [] }; });
  // 1) Don Pos trong Bao cao B (da qua ghep Base / file ke toan / quay 30-70)
  var b = _rptMemoRun_(function() { return buildSalesReportB_({ dateFrom: dateFrom, dateTo: dateTo, sale: [], nguon: [], marketer: [], sanPham: '', careStatus: [], khStatus: [], zaloStatus: [], nickZalo: '', withBaseProduct: false }); });
  (b.orders || []).forEach(function(o) {
    var n = normPhone_(o.soDienThoai);
    if (!want[n]) return;
    out.byPhone[n].pos.push({ ngay: o.ngayTaoDon, nguon: o.nguonDon, theSale: o.theSale, trangThai: o.trangThai, giaTriSauGiam: o.giaTriSauGiam, saleRatio: o.saleRatio || 1,
      dieuChinh: o.dieuChinh || '', saleShares: o.saleShares || '', ghiChu: String(o.ghiChu || '').substring(0, 80), posRow: o.posRow });
  });
  // 2) Bao cao L (khach qua cua hang) — khong doi chieu ke toan cho nhanh
  var l = _rptMemoRun_(function() { return buildStoreCaseReport_({ dateFrom: dateFrom, dateTo: dateTo, fresh: true, noAcct: true }); });
  out.storeErr = (l && (l.error || (l.ok === false ? 'ok=false' : ''))) || '';
  ((l && l.rows) || []).forEach(function(r) {
    (r.phones && r.phones.length ? r.phones : [normPhone_(r.phone)]).forEach(function(n) {
    if (!want[n]) return;
    out.byPhone[n].store.push({ dong: r.row, ngayQuaCH: (r.visitDates || []).join(';'), kenh: r.kenh, saleGhi: r.saleRaw, saleKhop: (r.sales || []).map(function(x) { return x.name; }).join(','), flags: (r.flags || []).join(' | '), koDen: !!r.koDen,
      orders: (r.orders || []).map(function(o) { return { ngay: o.ngay, nguon: o.nguonDon, giaTri: o.giaTri, status: o.status, note: o.note, credits: (o.credits || []).map(function(c) { return c.sale + ':' + c.amount + (c.dup ? '(trung the)' : '') + (c.lap ? '(da tinh o dong ' + c.lap + ')' : ''); }).join(', ') }; }) });
    });
  });
  // 3) Ket luan tung SDT (de doc nhanh)
  list.forEach(function(n) {
    var d = out.byPhone[n], k = d.ketLuan;
    if (!d.pos.length) k.push('KHONG co don Pos nao trong khoang ngay (kiem tra SDT / ngay tao don / don bi an hoac hoan).');
    d.pos.forEach(function(o) { k.push('Pos ' + o.ngay + ' | nguon=' + o.nguon + ' | the=' + (o.theSale || '(trong)') + ' | ' + o.giaTriSauGiam + 'd | saleRatio=' + o.saleRatio + (o.saleRatio === 1 ? '' : ' (don quay 30/70)')); });
    if (!d.store.length) k.push('KHONG co dong nao trong trang tinh "Khach Sale qua cua hang" khop SDT nay trong khoang ngay -> phan 30% KHONG duoc cong cho Sale nao o Bao cao L/B.');
    d.store.forEach(function(r) {
      if (r.koDen) k.push('Dong ' + r.dong + ': ghi "Ko den" -> BO QUA, khong tinh doanh thu.');
      if (!r.saleKhop) k.push('Dong ' + r.dong + ': ten Sale tren trang tinh KHONG khop ten nao (' + (r.saleGhi || 'trong') + ') -> chua tinh cho ai.');
      if (!r.orders.length && !r.koDen) k.push('Dong ' + r.dong + ': khong ghep duoc don Pos (sai SDT / lech ngay > 1 ngay so voi ngay qua CH ' + r.ngayQuaCH + ').');
      r.orders.forEach(function(o) { k.push('Dong ' + r.dong + ' -> don Pos ' + o.ngay + ' [' + o.status + ']: ' + (o.credits || 'khong chia cho ai') + ' | ' + o.note); });
    });
  });
  return out;
}
// ── DO "VI SAO DON KHONG VAO DOANH THU SALE O BAO CAO B" THEO SDT (Duyen 2026-12-01: 4 khach 0393797463, 0379629689, 0964464138, 0947561909 — Base khong That bai ma B/CRM 0d) ──
// CHI DOC (khong ghi sheet). Moi SDT di qua DUNG thu tu cac buoc loai/doi tien cua buildSalesReportB_ de chi ra don ROI O BUOC NAO:
//  (1) dong Pos trong sheet "du lieu don" (cot trang thai, ngay, tien doc duoc, the sale, ghi chu/ma bo dem)  (2) don co nam trong KET QUA B that khong (tien, sale duoc chia)
//  (3) don goc Base theo SDT + theo ma bo dem trong ghi chu (trang thai Base, tien, sale ban)  (4) file ke toan / bang chia CRM khop ma don (tong ke toan, co ghi 0 khong)
//  (5) bi AN theo cai dat admin (hiddenSales/hiddenChannels)  (6) don quay (30/70).
function traViSaoDonKhongVaoB_(phones, dateFrom, dateTo) {
  var want = {}, list = [];
  (phones || []).forEach(function(p) { var n = normPhone_(p); if (n && !want[n]) { want[n] = true; list.push(n); } });
  var out = { dateFrom: dateFrom, dateTo: dateTo, phones: list, byPhone: {} };
  list.forEach(function(n) { out.byPhone[n] = { posRows: [], inB: [], baseByPhone: [], baseByCode: [], acct: [], ketLuan: [] }; });
  // (1) dong Pos tho (khong qua bo loc nao)
  var posAll = readDonChiTiet_(), hiddenB = null, ovrErr = '';
  try { hiddenB = _donHiddenChecker_(); } catch (eH) { ovrErr = String(eH && eH.message || eH); }
  var wantedCodes = {}, anyCode = false;
  // BUOC 0: sheet Pos co cap nhat toi ngay nao? (don Base 30/11 ma Pos moi nhat < 30/11 => dong bo cham, chua co don de tinh)
  var newT = -1, newDay = '', newRow = 0;
  posAll.forEach(function(r) { var d0 = parseVNDate_(r.ngayTaoDon), tt = d0 && d0.getTime ? d0.getTime() : null; if (tt !== null && tt > newT) { newT = tt; newDay = r.ngayTaoDon; newRow = r.posRow; } });
  out.posInfo = { soDong: posAll.length, ngayMoiNhat: newDay || (posAll.length ? String(posAll[posAll.length - 1].ngayTaoDon) : ''), dongMoiNhat: newRow || (posAll.length ? posAll[posAll.length - 1].posRow : 0) };
  posAll.forEach(function(r) {
    var n = normPhone_(r.soDienThoai); if (!want[n]) return;
    var codes = _splitBhCodes_(_extractCounterCodes_(r.ghiChu)), dt = parseVNDate_(r.ngayTaoDon);
    var o = { dong: r.posRow, ngay: r.ngayTaoDon, trongKy: dateInRange_(dt, dateFrom, dateTo), trangThaiPos: r.trangThai || '', biLoaiTrangThaiPos: _donHasExcludedStatus_(r.trangThai), nguon: r.nguonDon || '', the: r.theSale || '',
      tienDocDuoc: Number(r.giaTriSauGiam) || 0, cod: Number(r.cod) || 0, giaNiemYet: Number(r.giaNiemYet) || 0, ghiChu: String(r.ghiChu || '').substring(0, 100), maBoDemCotR: r.maBoDem || '', maTrongGhiChu: codes.normal, maBH: codes.bh,
      saleBiAn: false, kenhBiAn: false, quayRatio: 1 };
    var sn = _donSaleNamesFromThe_(r.theSale).filter(function(x) { return x && x !== '(chưa gán sale)'; });
    if (hiddenB) { try { o.saleBiAn = !!(sn.length && sn.every(hiddenB.saleHidden)); o.kenhBiAn = !!hiddenB.channelHidden(r.nguonDon); } catch (eH2) {} }
    o.quayRatio = _quaySaleRatio_(r.nguonDon, r.ghiChu, sn.length > 0);
    out.byPhone[n].posRows.push(o);
    codes.normal.forEach(function(c) { wantedCodes[c] = true; anyCode = true; });
  });
  // (2) KET QUA THAT cua Bao cao B (khong loc) — don co o day thi tien/sale la so sale nhin thay
  var b = _rptMemoRun_(function() { return buildSalesReportB_({ dateFrom: dateFrom, dateTo: dateTo, sale: [], nguon: [], marketer: [], sanPham: '', careStatus: [], khStatus: [], zaloStatus: [], nickZalo: '', withBaseProduct: false }); });
  (b.orders || []).forEach(function(o) {
    var n = normPhone_(o.soDienThoai); if (!want[n]) return;
    out.byPhone[n].inB.push({ ngay: o.ngayTaoDon, giaTriTinh: o.giaTriSauGiam, giaTriPos: o.giaTriPos === undefined ? null : o.giaTriPos, the: o.theSale, saleRatio: o.saleRatio || 1, dieuChinh: o.dieuChinh || '', acctStatus: o.acctStatus || '',
      chiaCho: (o.ghepShares || []).map(function(s) { return s.name + ':' + Math.round((s.frac || 0) * 1000) / 10 + '%'; }).join(', '), ghepBase: (o.ghepBase || []).map(function(g) { return g.ma + '[' + g.trangThai + ']=' + g.giaTri + (g.tinh ? '' : '(LOAI)'); }).join('; ') });
  });
  // (3) don goc tren Base: theo SDT (DT TONG cot D) va theo ma bo dem ghi o ghi chu Pos
  var dt = []; try { dt = readDTTong_(true, true); } catch (eD) { out.baseErr = String(eD && eD.message || eD); }
  dt.forEach(function(r) {
    if (!want[r.soDienThoai]) return;
    out.byPhone[r.soDienThoai].baseByPhone.push({ ngay: r.ngayTao, trangThai: String(r.trangThai || ''), biLoai: _isExcludedOrderStatus_(r.trangThai), saleBan: String(r.saleBan || ''), giaTriDon: r.giaTriDon, kenh: r.kenhBan, ma: String(r.maBoDem || r.id || ''), phanLoai: String(r.phanLoai || '') });
  });
  // BUOC 0b: don Base cua SDT nay co ma bo dem X -> tim dong Pos co X trong ghi chu/ma bo dem (DU SDT KHAC hoac trong) de biet don Pos co ton tai nhung ghi SDT khac khong
  var noYr = function(c) { return String(c || '').toUpperCase().replace(/\s+/g, '').replace(/\/\d{2,4}$/, ''); };
  list.forEach(function(n) {
    out.byPhone[n].posByCode = [];
    var codes = {}; out.byPhone[n].baseByPhone.forEach(function(b) { var c = noYr(b.ma); if (c) codes[c] = b.ma; });
    if (!Object.keys(codes).length) return;
    posAll.forEach(function(r) {
      var cs = _extractCounterCodes_(r.ghiChu).map(noYr); cs.push(noYr(r.maBoDem));
      cs.forEach(function(c) { if (codes[c]) { out.byPhone[n].posByCode.push({ ma: codes[c], dong: r.posRow, sdtPos: r.soDienThoai || '(trong)', ngay: r.ngayTaoDon, the: r.theSale || '', tien: Number(r.giaTriSauGiam) || 0, trangThai: r.trangThai || '', khach: r.khachHang || '' }); } });
    });
  });
  var idx = null;
  if (anyCode) { try { idx = _readBaseRowsByCounterCodes_(wantedCodes, false); } catch (eI) { out.baseCodeErr = String(eI && eI.message || eI); } }
  list.forEach(function(n) {
    var seen = {};
    out.byPhone[n].posRows.forEach(function(o) {
      o.maTrongGhiChu.forEach(function(c) {
        if (seen[c] || !idx) return; seen[c] = 1;
        var rows = _pickBaseRowsForCode_(c, idx);
        if (!rows || !rows.length) { out.byPhone[n].baseByCode.push({ ma: c, ketQua: 'KHONG THAY don Base khop ma nay (hoac ma mo ho nhieu nam)' }); return; }
        rows.forEach(function(br) { out.byPhone[n].baseByCode.push({ ma: c, dongBase: br.rowIndex, maBase: br.code, ngay: br.ngayTao, trangThai: String(br.trangThai || ''), biLoai: _isExcludedOrderStatus_(br.trangThai), saleBan: String(br.saleBan || ''), giaTriDon: Number(br.giaTriDon) || 0, sdtBase: br.soDienThoai || '' }); });
      });
    });
  });
  // (4) file ke toan / bang chia CRM
  var acctInfo = null; try { acctInfo = _loadAcctSplit_(); } catch (eA) { out.acctErr = String(eA && eA.message || eA); }
  if (acctInfo) {
    list.forEach(function(n) {
      out.byPhone[n].posRows.forEach(function(o) {
        var cds = _extractCounterCodes_(o.ghiChu); if (!cds.length) return;
        var am = null; try { am = (acctInfo.exCount ? _acctMatchExtra_(acctInfo, _acctRowCodes_(o.ghiChu)) : null) || _acctMatchCodes_(acctInfo, cds); } catch (eM) {}
        if (!am) return;
        var calc = _acctSharesOf_(am.rows);
        out.byPhone[n].acct.push({ ma: am.code, nguon: am.extra ? 'BANG CHIA CRM' : 'FILE KE TOAN', tongKeToan: calc.total, chiaCho: calc.shares.map(function(s) { return s.name + ':' + Math.round((s.frac || 0) * 1000) / 10 + '%'; }).join(', '), daXacNhan: am.rows.every(function(rw) { return rw.confirmed; }), tienPos: o.tienDocDuoc, ghi0: calc.total === 0 });
      });
    });
  }
  // (5) ket luan de doc
  list.forEach(function(n) {
    var d = out.byPhone[n], k = d.ketLuan, inB = d.inB.length > 0;
    if (!d.posRows.length) k.push('KHONG co dong nao trong sheet "du lieu don" (Pos) voi SDT nay -> bao cao B khong the tinh vi khong co don Pos (kiem tra SDT go sai / don chua dong bo ve sheet).');
    d.posRows.forEach(function(o) {
      var why = [];
      if (!o.trongKy) why.push('[BUOC 1] ngay tao don ' + o.ngay + ' NGOAI khoang ' + dateFrom + '..' + dateTo);
      if (o.biLoaiTrangThaiPos) why.push('[BUOC 1] trang thai Pos "' + o.trangThaiPos + '" nam trong danh sach LOAI (Huy/Hoan/Da hoan/Dang hoan)');
      if (o.saleBiAn) why.push('[BUOC 5] tat ca sale tren the bi AN theo cai dat admin (hiddenSales)');
      if (o.kenhBiAn) why.push('[BUOC 5] kenh/nguon bi AN theo cai dat admin (hiddenChannels)');
      if (!o.the) why.push('[BUOC 4] the sale TRONG -> don vao "(chua gan sale)", khong ai nhan doanh thu');
      if (o.tienDocDuoc === 0) why.push('[BUOC 1] TIEN doc tu cot "Gia tri sau giam" cua Pos = 0 (kiem tra o tien tren sheet: de trong/chuoi chu/so am)');
      if (o.quayRatio !== 1) why.push('[BUOC 6] nguon cua hang -> sale chi nhan ' + o.quayRatio * 100 + '% (phan con lai la cua quay)');
      k.push('Pos dong ' + o.dong + ' ' + o.ngay + ' | nguon=' + o.nguon + ' | the=' + (o.the || '(trong)') + ' | tien=' + o.tienDocDuoc + ' | TT Pos=' + (o.trangThaiPos || '(trong)') + ' | ghi chu=' + (o.ghiChu || '(trong)') + (why.length ? '\n    => ' + why.join('; ') : ''));
    });
    if (!d.posRows.length) {
      k.push('SHEET POS: ' + out.posInfo.soDong + ' dong, don MOI NHAT ' + out.posInfo.ngayMoiNhat + ' (dong ' + out.posInfo.dongMoiNhat + ').');
      (d.posByCode || []).forEach(function(r) { k.push('POS CO MA ' + r.ma + ' NHUNG SDT KHAC: dong ' + r.dong + ' | SDT Pos=' + r.sdtPos + ' | ' + r.ngay + ' | khach=' + r.khach + ' | the=' + r.the + ' | tien=' + r.tien + ' | TT=' + r.trangThai); });
    }
    if (d.posRows.length && !inB) k.push('=> KHONG co don nao cua SDT nay trong ket qua B (bi loai o 1 trong cac buoc tren, hoac bi loai vi don goc Base That bai / ghep Base).');
    d.inB.forEach(function(o) { k.push('TRONG B: ' + o.ngay + ' tinh=' + o.giaTriTinh + ' (Pos=' + o.giaTriPos + ') | the=' + o.the + (o.chiaCho ? ' | chia: ' + o.chiaCho : '') + (o.ghepBase ? ' | Base: ' + o.ghepBase : '') + (o.dieuChinh ? ' | ' + o.dieuChinh : '') + (o.saleRatio !== 1 ? ' | saleRatio=' + o.saleRatio : '')); });
    d.baseByPhone.forEach(function(r) { k.push('BASE theo SDT: ' + r.ngay + ' | ' + r.trangThai + (r.biLoai ? ' (LOAI)' : '') + ' | ' + r.giaTriDon + 'd | sale=' + (r.saleBan || '(trong)') + ' | ' + r.kenh + ' | ma=' + r.ma); });
    d.baseByCode.forEach(function(r) { k.push('BASE theo ma ' + r.ma + ': ' + (r.ketQua || (r.ngay + ' | ' + r.trangThai + (r.biLoai ? ' (LOAI)' : '') + ' | ' + r.giaTriDon + 'd | sale=' + (r.saleBan || '(trong)') + ' | sdtBase=' + r.sdtBase))); });
    // TOM TAT (in dau tien): don roi o BUOC nao, theo thu tu code chay: 1 Pos(trang thai/ngay/tien) > 2 don goc Base That bai > 3 ghep Base 0d > 4 ke toan/CRM ghi 0 hoac the sale trong > 5 bi an > 6 quay 30%.
    var tom = [];
    d.posRows.forEach(function(o) {
      if (!o.trongKy) tom.push('BUOC 1: ngay tao don ngoai khoang');
      if (o.biLoaiTrangThaiPos) tom.push('BUOC 1: trang thai Pos "' + o.trangThaiPos + '" bi loai');
      if (o.tienDocDuoc === 0) tom.push('BUOC 1: tien Pos doc ra = 0');
      if (o.saleBiAn || o.kenhBiAn) tom.push('BUOC 5: sale/kenh bi AN');
      if (!o.the) tom.push('BUOC 4: the sale trong -> (chua gan sale)');
      if (o.quayRatio !== 1) tom.push('BUOC 6: nguon quay -> sale chi nhan ' + o.quayRatio * 100 + '%');
    });
    if (d.baseByCode.length && d.baseByCode.every(function(r) { return r.biLoai; })) tom.push('BUOC 2: MOI don Base khop ma ghi chu deu "That bai" -> don Pos bi loai (nghi khop nham ma)');
    else if (d.baseByCode.some(function(r) { return r.biLoai; })) tom.push('BUOC 2: co don Base khop ma bi "That bai" (xem chi tiet)');
    if (d.baseByCode.some(function(r) { return !r.biLoai && r.giaTriDon === 0; })) tom.push('BUOC 3: don Base khop ma co tien 0d -> ghep Base ra 0');
    if (d.acct.some(function(r) { return r.ghi0; })) tom.push('BUOC 4: ' + d.acct.filter(function(r) { return r.ghi0; })[0].nguon + ' GHI TONG 0 -> don bi bo');
    if (!d.posRows.length) {
      if ((d.posByCode || []).length) tom.push('BUOC 0b: Pos CO don mang ma Base nhung ghi SDT KHAC (' + d.posByCode.map(function(r) { return r.sdtPos + ' dong ' + r.dong + ' tien ' + r.tien; }).join('; ') + ') -> sua SDT tren Pos');
      else tom.push('BUOC 0: KHONG co dong Pos nao (theo SDT lan theo ma Base). Sheet Pos moi nhat toi ' + out.posInfo.ngayMoiNhat + (d.baseByPhone.length ? '; Base co don ' + d.baseByPhone.map(function(b) { return b.ngay + ' ' + b.trangThai; }).join(', ') + ' => don CHUA co tren Pos (chua len don / dong bo cham)' : ''));
    }
    if (inB) tom.push('DON CO TRONG B: ' + d.inB.map(function(o) { return o.giaTriTinh + 'd chia ' + (o.chiaCho || o.the); }).join(' ; '));
    else if (d.posRows.length && !tom.length) tom.push('KHONG thay buoc nao ro rang loai don nhung don khong co trong B (xem chi tiet)');
    d.tomTat = tom;
    d.acct.forEach(function(r) { k.push('KE TOAN/CRM [' + r.nguon + '] ma ' + r.ma + ': tong=' + r.tongKeToan + (r.ghi0 ? ' (GHI 0 -> don bi bo)' : '') + ' | chia: ' + r.chiaCho + ' | daXacNhan=' + r.daXacNhan + ' | tien Pos=' + r.tienPos); });
  });
  return out;
}
function xemDonChiaQuayTheoSdt(phones, dateFrom) {
  var SDT_ = ['986908365', '386841236', '396116789', '972269139', '392200158'];   // gui 2026-12-01 (thieu so 0 dau — normPhone_ tu xu ly)
  var today = _vnYmd_(new Date());
  var r = traDonChiaQuayTheoSdt_(phones && phones.length ? phones : SDT_, dateFrom || (today.substring(0, 5) + '10-01'), today);
  r.phones.forEach(function(n) { Logger.log('SDT ' + n + ':\n  ' + r.byPhone[n].ketLuan.join('\n  ')); });
  if (r.storeErr) Logger.log('LOI Bao cao L: ' + r.storeErr);
  return r;
}
// Chay tay trong Apps Script Editor: do tung buoc cua Bao cao B (thang nay, khong loc, giong man Bao cao B - Pos). Moc TICH LUY (ms).
function xemThoiGianBaoCaoB() {
  var today = _vnYmd_(new Date());
  var t0 = Date.now();
  var r = _rptMemoRun_(function () { return buildSalesReportB_({ dateFrom: today.substring(0, 8) + '01', dateTo: today, sale: [], nguon: [], marketer: [], sanPham: '', careStatus: [], khStatus: [], zaloStatus: [], nickZalo: '', withBaseProduct: true }); });   // do dung nhu duong web (co nho tam)
  var bytes = 0; try { bytes = JSON.stringify(r).length; } catch (e) {}
  Logger.log('salesReportB orders=' + r.totalOrders + ' bytes=' + bytes + ' wallMs=' + (Date.now() - t0) + ' perf(ms tich luy)=' + JSON.stringify(r.perf || null));
  return r.perf || null;
}
// Chay tay RIENG (1 lan chay Execution moi, tranh nhieu >1 lan B trong 1 execution lam bo nho day -> vong ghep cham gap ~9 lan, do 30/11): B co LOC SALE giong man that
// (toi da 26 ten lay tu bang phong ban sale) + do buoc dong goi tra ve (stringify + ghi cache cum + doc lai + parse).
function xemThoiGianBaoCaoBLoc() {
  var today = _vnYmd_(new Date());
  var saleNames = [];
  try { saleNames = Object.keys((readSaleDepts_() || {}).raw || {}).slice(0, 26); } catch (eD) {}
  var t1 = Date.now();
  var r2 = buildSalesReportB_({ dateFrom: today.substring(0, 8) + '01', dateTo: today, sale: saleNames, nguon: [], marketer: [], sanPham: '', careStatus: [], khStatus: [], zaloStatus: [], nickZalo: '', withBaseProduct: true });
  var tBuilt = Date.now();
  var js = JSON.stringify(r2), tStr = Date.now();
  var cKey = 'perfTestB_' + tStr;
  _cachePutBig_(cKey, js, 60); var tPut = Date.now();
  var back = _cacheGetBig_(cKey); var tGet = Date.now();
  if (back) JSON.parse(back); var tParse = Date.now();
  try { CacheService.getScriptCache().remove(cKey); } catch (eR) {}
  Logger.log('salesReportB CO LOC sale=' + saleNames.length + ' orders=' + r2.totalOrders + ' bytes=' + js.length + ' buildMs=' + (tBuilt - t1) + ' stringifyMs=' + (tStr - tBuilt) + ' cachePutMs=' + (tPut - tStr) + ' cacheGetMs=' + (tGet - tPut) + ' parseMs=' + (tParse - tGet) + ' perf=' + JSON.stringify(r2.perf || null));
  return r2.perf || null;
}
// Chay tay trong Apps Script Editor: do tung doan cua bao cao KPI Pancake (thang nay, tat ca Sale). Moi so la ms RIENG cua doan do. Gui dong log cho nguoi sua.
function xemThoiGianKpiPancake() {
  var today = _vnYmd_(new Date()), t0 = Date.now();
  var r = _rptMemoRun_(function () { return buildKpiReport_(today.substring(0, 8) + '01', today, []); });   // do dung nhu duong web (co nho tam)
  var wall = Date.now() - t0, bytes = 0; try { bytes = JSON.stringify(r).length; } catch (e) {}
  Logger.log('kpiPancake ' + r.from + '..' + r.to + ' page=' + r.byPage.length + ' sale=' + r.bySale.length + ' bytes=' + bytes + ' wallMs=' + wall + ' perf(ms tung doan)=' + JSON.stringify(r.perf));
  return r.perf;
}
// Chay tay RIENG (1 lan/ execution): KPI Sale (man F) thang nay, khong loc, giong man that. Moc TICH LUY ms.
function xemThoiGianKpiSale() {
  var today = _vnYmd_(new Date()), t0 = Date.now();
  var r = _rptMemoRun_(function () { return buildSaleKpiReport_({ dateFrom: today.substring(0, 8) + '01', dateTo: today, dateField: 'ngayTao', sale: [], kenh: [], sanPham: '', byCreator: false }); });   // do dung nhu duong web (co nho tam)
  var bytes = 0; try { bytes = JSON.stringify(r).length; } catch (e) {}
  Logger.log('saleKpiReport rows=' + (r.rows || []).length + ' bytes=' + bytes + ' wallMs=' + (Date.now() - t0) + ' perf(ms tich luy)=' + JSON.stringify(r.perf || null));
  return r.perf || null;
}
// Chay tay trong Apps Script Editor (chon ten ham -> Run -> xem Execution log): do ms tung buoc cua Tong quan thang nay, bo qua cache. Gui dong log cho nguoi sua.
// Chay tay trong Apps Script Editor: do thoi gian tung buoc Bao cao L/E (storeCaseReport) cho thang nay, doc dong log "storeCase timing". Gui dong do cho Claude de toi uu dung cho cham.
function xemThoiGianStoreCase() {
  var today = _vnYmd_(new Date()), f = { dateFrom: today.substring(0, 8) + '01', dateTo: today };
  function run_(o) { return _rptMemoRun_(function () { return buildStoreCaseReport_(Object.assign(o, f)); }); }   // moi lan = 1 request web rieng
  var full = run_({ fresh: true, acctFresh: true });
  var cached = run_({ fresh: true });
  var lite = run_({ fresh: true, noAcct: true });
  Logger.log('storeCase timing(ms) L-day-du-fresh=' + JSON.stringify(full.timing) + ' | L-co-cache-KT=' + JSON.stringify(cached.timing) + ' | E-noAcct=' + JSON.stringify(lite.timing));
  return { full: full.timing, cached: cached.timing, lite: lite.timing };
}
// Chay tay RIENG: Thuong doi Sale (teamBonusReport) thang nay, KHONG cache (nocache) — do tung buoc tinh thuong. Moc TICH LUY ms.
function xemThoiGianTeamBonus() {
  var month = _vnYmd_(new Date()).substring(0, 7), t0 = Date.now();
  var out = _rptMemoRun_(function () { return _tbComputeRewards_(month, teamBonusCfg_()); });   // do dung nhu duong web (co nho tam)
  var bytes = 0; try { bytes = JSON.stringify(out).length; } catch (e) {}
  Logger.log('teamBonus month=' + month + ' bytes=' + bytes + ' wallMs=' + (Date.now() - t0) + ' perf(ms tich luy)=' + JSON.stringify(out.perf || null));
  return out.perf || null;
}
// Chay tay RIENG: do CHI TIET 1 lan tinh Ty le chot cua Thuong doi (thang nay) — lap lai tung buoc cua _srCloseRateSectionsFromBase_ voi dong ho rieng; lan 1 + lan 2 (cung ky) de thay phan nao nho/ca duoc.
function xemThoiGianTyLeChot() {
  var today = _vnYmd_(new Date()), from = today.substring(0, 8) + '01', to = today, f = { dateFrom: from, dateTo: to };
  var T = {}, t = Date.now();
  function mark(k) { var n = Date.now(); T[k] = n - t; t = n; }
  var rows = readDTTong_(true); mark('readDTTong');
  for (var pass = 1; pass <= 2; pass++) {
    t = Date.now();
    var tracked = _pkTrackedDatesByPageAndSale_(_dateStrToVnYmd_(from), _dateStrToVnYmd_(to)); mark('l' + pass + '_pkTracked');
    var inRange = [];
    for (var i = 0; i < rows.length; i++) { var r = rows[i]; if (r.bhZero || _isExcludedOrderStatus_(r.trangThai)) continue; if (!dateInRange_(parseVNDate_(r.ngayTao), from, to)) continue; inRange.push(r); }
    mark('l' + pass + '_locDong');
    var pkFn = _salePersonKeyFn_(); mark('l' + pass + '_danhTinh');
    var byCS = []; try { byCS = buildPancakeReport_(from, to, 'equal').byCS || []; } catch (e1) {} mark('l' + pass + '_pancakeReport');
    var anchor = byCS.filter(function(n) { return (n.tongTT || 0) > 0; }).map(function(n) { return n.name; });
    var creators = inRange.map(function(x) { return x.nguoiTao ? String(x.nguoiTao).trim() : ''; }).filter(Boolean);
    var foldFn = _salePersonKeyWithOrphanFold_(pkFn, anchor, creators), known = {};
    byCS.forEach(function(n) { known[foldFn(n.name)] = 1; });
    try { Object.keys(readSaleDirectory_().byName || {}).forEach(function(k) { known[foldFn(k)] = 1; }); } catch (e2) {}
    var norm = [];
    for (i = 0; i < inRange.length; i++) { var c = inRange[i].nguoiTao ? String(inRange[i].nguoiTao).trim() : ''; norm.push({ kenhBan: inRange[i].kenhBan, dateStr: inRange[i].ngayTao, saleBanRaw: (c && known[foldFn(c)]) ? c : '' }); }
    mark('l' + pass + '_gopTenMoCoi');
    _srCloseRateSections_(norm, f); mark('l' + pass + '_sections');
  }
  Logger.log('tyLeChot dong=' + rows.length + ' ms(tung buoc)=' + JSON.stringify(T));
  return T;
}
function xemViSaoDonKhongVaoB(phones, dateFrom) {
  var SDT_ = ['0393797463', '0379629689', '0964464138', '0947561909'];   // Duyen gui 2026-12-01: Nguyen Thu / Tran Ha (chia chi Huyen) / Hien Tran / Bella-by Bui
  var today = _vnYmd_(new Date());
  var r = traViSaoDonKhongVaoB_(phones && phones.length ? phones : SDT_, dateFrom || (today.substring(0, 5) + '10-01'), today);
  Logger.log('CACH DOC: moi SDT co dong "KET LUAN" dau tien (don roi o BUOC nao), roi toi chi tiet. BUOC 1 Pos (trang thai/ngay/tien) > 2 don goc Base That bai > 3 ghep Base 0d > 4 ke toan/CRM ghi 0 hoac the sale trong > 5 bi an > 6 quay 30%.');
  r.phones.forEach(function(n) { var d = r.byPhone[n]; Logger.log('===== SDT ' + n + ' =====\nKET LUAN: ' + (d.tomTat.length ? d.tomTat.join(' | ') : '(khong co)') + '\n--- chi tiet ---\n  ' + d.ketLuan.join('\n  ')); });
  ['baseErr', 'baseCodeErr', 'acctErr'].forEach(function(f) { if (r[f]) Logger.log('LOI ' + f + ': ' + r[f]); });
  return r;
}

// Duyen 2026-12-02: don 1179T11 (SDT 0973838084, Pos 30/11, 2.250.000d, sale KT ghi anhtrinh1995) co trong "du lieu don"/tim kiem CRM nhung doi soat KT bao "KT co them (CRM khong co)" => don khong vao ket qua Bao cao B.
// CHAY TAY trong Apps Script Editor (CHI DOC): chon xemViSaoDon1179T11 -> Run -> mo Execution log, doc dong "KET LUAN" (don roi o BUOC nao).
function xemViSaoDon1179T11() { return xemViSaoDonKhongVaoB(['0973838084'], '2026-11-01'); }

// ── DO TUNG KHACH TAB "QUAY T11" CUA KE TOAN: vi sao CRM (Bao cao B tich Chia quay) cong THIEU so voi phan sale 30% ke toan ghi (Duyen 2026-12-02: KT 365,7tr -> sale ~109,7tr, CRM chi +57,9tr). CHI DOC, khong ghi gi.
// NGUYEN LY: CRM chi chia quay tu trang tinh cua hang (SDT + ngay KH qua CH) roi ghep don Pos; KH co trong KT ma khong co dong trang tinh / thieu Thang / Ko den / sai ten Sale... thi khong duoc cong.
// Chay tay trong Apps Script Editor: xemViSaoQuayT11 (khong tham so). Ket qua: Execution log (dong "KET LUAN" + tung khach thieu) va gia tri tra ve.
function xemViSaoQuayKTKhongVaoCRM(tabKey, dateFrom, dateTo) {
  var from = dateFrom || '2026-11-01', to = dateTo || '2026-11-30', key = _stripVN_(String(tabKey || 'QUẦY T11'));
  var acct = _loadAcctCodeSet_(true);
  if (acct.err) { Logger.log(acct.err); return { ok: false, error: acct.err }; }
  var sh = null;
  SpreadsheetApp.openById(ACCT_SPLIT_SS_ID_).getSheets().forEach(function(x) { if (!sh && _stripVN_(x.getName()).indexOf(key) !== -1) sh = x; });
  if (!sh) { var e0 = 'Không thấy tab có tên chứa "' + tabKey + '" trong file kế toán.'; Logger.log(e0); return { ok: false, error: e0 }; }
  var vals = sh.getDataRange().getValues(), hi = -1, pc = -1;
  for (var i = 0; i < Math.min(vals.length, 8) && hi < 0; i++) for (var c = 0; c < vals[i].length; c++) if (_stripVN_(String(vals[i][c] || '')).indexOf('ma bo dem') !== -1) { hi = i; break; }
  if (hi >= 0) for (var c2 = 0; c2 < vals[hi].length; c2++) { var hh = _stripVN_(String(vals[hi][c2] || '')).replace(/\s+/g, ' ').trim(); if (hh === 'sdt' || hh.indexOf('so dien thoai') !== -1) { pc = c2; break; } }
  if (pc < 0) { var e1 = 'Tab ' + sh.getName() + ': không tìm thấy cột SĐT.'; Logger.log(e1); return { ok: false, error: e1 }; }
  var isQ = function(r) { return _stripVN_(String(r.kenh || '')).indexOf('quay') !== -1; };
  var byPh = {}, noPhone = [];
  Object.keys(acct.codes).forEach(function(code) {
    var cd = acct.codes[code]; if (cd.sheet !== sh.getName()) return;
    var ph = '';
    (cd.rows || []).forEach(function(r) { if (!ph) { var a = _storePhones_((vals[r.line - 1] || [])[pc]); if (a.length) ph = a[0]; } });
    var tong = 0, sale = 0;
    (cd.rows || []).forEach(function(r) { tong += r.tong || 0; if (!isQ(r)) sale += r.tong || 0; });
    if (!ph) { noPhone.push({ code: code, ktTong: tong, ktSale: sale }); return; }
    var g = byPh[ph] || (byPh[ph] = { phone: ph, codes: [], ktTong: 0, ktSale: 0 });
    g.codes.push(code); g.ktTong += tong; g.ktSale += sale;
  });
  var rep = buildStoreCaseReport_({ noAcct: 1, fresh: 1 });   // KHONG loc ngay: de thay ca dong thieu Thang
  if (!rep || !rep.ok) { var e2 = 'Không dựng được báo cáo chia quầy: ' + (rep && rep.error); Logger.log(e2); return { ok: false, error: e2 }; }
  var idx = {};
  (rep.rows || []).forEach(function(r) { (r.phones || []).forEach(function(p) { (idx[p] = idx[p] || []).push(r); }); });
  var items = [], tot = { ktSale: 0, crm: 0, thieu: 0, soKhach: 0 }, byReason = {};
  Object.keys(byPh).forEach(function(ph) {
    var g = byPh[ph], rs = idx[ph] || [], crm = 0;
    rs.forEach(function(r) { (r.orders || []).forEach(function(o) { if (o.excluded || o.ymd < from || o.ymd > to) return; (o.credits || []).forEach(function(cr) { if (!cr.lap) crm += cr.amount || 0; }); }); });
    tot.soKhach++; tot.ktSale += g.ktSale; tot.crm += crm;
    var lech = g.ktSale - crm; if (lech <= Math.max(1000, g.ktSale * 0.002)) return;   // khop (dung sai)
    var why, detail = '';
    if (!rs.length) why = 'KHONG_CO_TRONG_SHEET';
    else {
      var r0 = rs[0];
      if (rs.every(function(r) { return r.koDen; })) why = 'KO_DEN';
      else if (rs.every(function(r) { return !(r.visitDates || []).length; })) { why = 'THIEU_THANG'; detail = 'dòng trang tính ' + rs.map(function(r) { return r.row; }).join(','); }
      else if (rs.every(function(r) { return !(r.sales || []).length; })) { why = 'SALE_CHUA_KHOP'; detail = 'ghi "' + rs.map(function(r) { return r.saleRaw; }).join(' | ') + '"'; }
      else if (!rs.some(function(r) { return (r.orders || []).length; })) { why = 'KHONG_CO_DON_POS'; detail = 'ngày hẹn ' + rs.map(function(r) { return (r.visitDates || []).join('/'); }).join(' | '); }
      else if (!rs.some(function(r) { return (r.orders || []).some(function(o) { return !o.excluded; }); })) why = 'DON_HOAN';
      else if (!rs.some(function(r) { return (r.orders || []).some(function(o) { return !o.excluded && o.ymd >= from && o.ymd <= to; }); })) { why = 'NGOAI_KY'; detail = 'đơn Pos ngoài ' + from + '→' + to; }
      else if (crm === 0) why = 'TRUNG_THE_POS';
      else why = 'LECH_TIEN';
    }
    tot.thieu += lech; var br = byReason[why] || (byReason[why] = { soKhach: 0, thieu: 0 }); br.soKhach++; br.thieu += lech;
    items.push({ phone: ph, codes: g.codes, ktSale: g.ktSale, crm: crm, thieu: lech, why: why, detail: detail });
  });
  items.sort(function(a, b) { return b.thieu - a.thieu; });
  Logger.log('Tab ' + sh.getName() + ': ' + tot.soKhach + ' khách (có SĐT), ' + noPhone.length + ' mã không đọc được SĐT. Sale KT (dòng không phải Quầy) = ' + tot.ktSale + ' | CRM cộng khớp các SĐT đó = ' + tot.crm + ' | thiếu = ' + tot.thieu);
  Object.keys(byReason).forEach(function(k) { Logger.log('KET LUAN ' + k + ': ' + byReason[k].soKhach + ' khách, thiếu ' + byReason[k].thieu); });
  items.forEach(function(x) { Logger.log(x.why + ' | SĐT ' + x.phone + ' | ' + x.codes.join(',') + ' | KT sale ' + x.ktSale + ' | CRM ' + x.crm + ' | thiếu ' + x.thieu + (x.detail ? ' | ' + x.detail : '')); });
  noPhone.forEach(function(x) { Logger.log('KHONG_DOC_DUOC_SDT | ' + x.code + ' | KT sale ' + x.ktSale); });
  return { ok: true, tab: sh.getName(), from: from, to: to, tong: tot, byReason: byReason, items: items, noPhone: noPhone };
}
function xemViSaoQuayT11() { return xemViSaoQuayKTKhongVaoCRM('QUẦY T11', '2026-11-01', '2026-11-30'); }

// ═══════════════════════════════════════════════════════════════
//  KIEN THUC TU THU MUC DRIVE (PDF / Google Doc / Google Sheet)
// ═══════════════════════════════════════════════════════════════
// Cau hinh: setSetting_('driveKnowledgeFolderUrl', <link thu muc Drive>) — thu muc phai
// duoc chia se cho tai khoan chay Apps Script nay (hoac "Bat ky ai co lien ket" > Xem).
// File anh trong thu muc bi bo qua o day (chi dung cho "kien thuc" van ban) — gui anh cho
// khach la tinh nang rieng, xem findDriveProductImage_() + _driveImageBase64_() ben duoi
// (da lam, dung chung thu muc nay lam nguon fallback anh khi chua co productSheetUrl/anh rieng).
//
// Cach hoat dong (giong het trieet ly readExternalProductSheet_ o tren — KHONG nhet ca
// thu muc vao 1 prompt vi qua nang/cham/ton phi AI):
//   1) Danh muc luc NHE cho tung file (ten file + tung "doan" van ban ~900 ky tu, kem
//      snippet 300 ky tu de tim kiem) — cache rieng tung file 15 phut.
//   2) Khi co cau hoi, tim cac doan co TU KHOA khop cau hoi khach, xep hang theo so tu khop.
//   3) CHI luc do moi lay lai NGUYEN VAN toi da 4 doan diem cao nhat de dua vao prompt.
//
// PDF: Apps Script co ban KHONG doc duoc chu trong PDF. Ham _extractPdfText_ thu OCR qua
// Drive Advanced Service (Drive.Files.copy voi ocr:true) — CAN BAT truoc trong Apps Script:
// Extensions > Apps Script > Services (dau +) > chon "Drive API" > Add. Neu chua bat, file
// PDF se tu dong bi bo qua (khong loi, khong chan cac file Doc/Sheet khac trong thu muc).
// Cach thay the KHONG can bat gi ca: trong Drive, chuot phai file PDF > Mo bang > Google
// Tai lieu — Drive tu OCR va tao ra 1 Google Doc cung thu muc, ham nay doc duoc Doc do binh
// thuong (khong can Advanced Service).

function _driveFolderIdFromUrl_(url) {
  if (!url) return '';
  var s = String(url).trim();
  var m = s.match(/folders\/([a-zA-Z0-9_-]+)/);
  if (m) return m[1];
  if (/^[a-zA-Z0-9_-]{10,}$/.test(s)) return s; // CS dan thang ID thay vi URL day du
  return '';
}

// Chia van ban dai thanh cac doan ~chunkLen ky tu, cat theo ranh gioi doan van (xuong dong)
// de khong cat ngang giua cau — dung cho Doc/PDF (khong co cau truc hang/cot nhu Sheet).
function _chunkText_(text, chunkLen) {
  var out = [];
  var paras = String(text || '').split(/\n{1,}/).map(function(p) { return p.trim(); }).filter(Boolean);
  var buf = '';
  for (var i = 0; i < paras.length; i++) {
    if (buf && (buf + '\n' + paras[i]).length > chunkLen) { out.push(buf); buf = paras[i]; }
    else buf = buf ? (buf + '\n' + paras[i]) : paras[i];
  }
  if (buf) out.push(buf);
  return out;
}

function _driveKnowFullTextCacheKey_(fileId) { return 'dkf_full_v1_' + fileId; }

// Cache tam noi dung day du cua 1 file (Doc/PDF) sau khi da doc/OCR 1 lan, de lan sau tra
// lai dung doan (chunk) khop khong phai doc/OCR lai (OCR PDF kha cham va ton quota).
function _cacheDriveKnowFullText_(fileId, text) {
  try {
    if (text && text.length <= 95000) CacheService.getScriptCache().put(_driveKnowFullTextCacheKey_(fileId), text, 900);
  } catch (e) {}
}

// PDF khong co API doc van ban truc tiep trong Apps Script co ban — thu OCR bang Drive
// Advanced Service. Neu chua bat service nay, ham nay se loi va tra ve '' (file bi bo qua,
// khong chan cac file khac).
function _extractPdfText_(fileId) {
  try {
    var tmp = Drive.Files.copy({ title: 'tmp_ocr_' + fileId }, fileId, { ocr: true, ocrLanguage: 'vi' });
    var text = DocumentApp.openById(tmp.id).getBody().getText();
    try { DriveApp.getFileById(tmp.id).setTrashed(true); } catch (ecTrash) {} // dep file OCR tam
    return text || '';
  } catch (e) { return ''; }
}

// Lay dung 1 doan (chunk) da tung duoc index cho 1 file Doc/PDF — uu tien doc tu cache
// full-text, chi doc/OCR lai truc tiep khi cache da het han (hiem, vi cung TTL voi muc luc).
function _driveKnowChunkText_(fileId, kind, chunkIdx, fallbackSnippet) {
  try {
    var full = CacheService.getScriptCache().get(_driveKnowFullTextCacheKey_(fileId));
    if (full !== null) {
      var chunks = _chunkText_(full, 900);
      if (chunks[chunkIdx]) return chunks[chunkIdx];
    }
  } catch (e) {}
  try {
    if (kind === 'doc') {
      var t = DocumentApp.openById(fileId).getBody().getText();
      var cs = _chunkText_(t, 900);
      return cs[chunkIdx] || fallbackSnippet;
    }
    if (kind === 'pdf') {
      var t2 = _extractPdfText_(fileId);
      var cs2 = _chunkText_(t2, 900);
      return cs2[chunkIdx] || fallbackSnippet;
    }
  } catch (e2) {}
  return fallbackSnippet;
}

// Muc luc 1 file trong thu muc kien thuc Drive (cache rieng tung file, 15 phut).
function _driveKnowledgeFileIndex_(file) {
  var fileId = file.getId();
  var idxKey = 'dkf_idx_v1_' + fileId;
  try {
    var cached = CacheService.getScriptCache().get(idxKey);
    if (cached !== null) return JSON.parse(cached);
  } catch (ec) {}

  var mime = file.getMimeType();
  var name = file.getName();
  var items = []; // {kind, name, tab?, row?, chunkIdx?, snippet}

  try {
    if (mime === MimeType.GOOGLE_DOCS) {
      var text = DocumentApp.openById(fileId).getBody().getText();
      _cacheDriveKnowFullText_(fileId, text);
      var chunks = _chunkText_(text, 900);
      for (var i = 0; i < chunks.length; i++) {
        items.push({ kind: 'doc', name: name, chunkIdx: i, snippet: chunks[i].substring(0, 300) });
      }
    } else if (mime === MimeType.GOOGLE_SHEETS) {
      var ss2 = SpreadsheetApp.openById(fileId);
      var tabs = ss2.getSheets();
      for (var t = 0; t < tabs.length; t++) {
        var tabName = tabs[t].getName();
        var idx = _productSheetIndexForTab_(ss2, tabName);
        for (var r = 0; r < idx.length; r++) {
          items.push({ kind: 'sheet', name: name, tab: tabName, row: idx[r].row, snippet: idx[r].name + ' ' + idx[r].snippet });
        }
      }
    } else if (mime === MimeType.PDF) {
      var pdfText = _extractPdfText_(fileId);
      if (pdfText) {
        _cacheDriveKnowFullText_(fileId, pdfText);
        var chunksP = _chunkText_(pdfText, 900);
        for (var p = 0; p < chunksP.length; p++) {
          items.push({ kind: 'pdf', name: name, chunkIdx: p, snippet: chunksP[p].substring(0, 300) });
        }
      }
    }
    // Anh (jpg/png...) va cac dinh dang khac: bo qua o day — dung cho "kien thuc" van ban.
  } catch (e) { /* file loi/khong doc duoc (chua chia se, dinh dang la...) -> bo qua file nay */ }

  try { CacheService.getScriptCache().put(idxKey, JSON.stringify(items), 900); } catch (ec2) {}
  return items;
}

// Doc toan bo thu muc kien thuc Drive (PDF/Doc/Sheet), khop tu khoa cau hoi khach, tra ve
// toi da 4 doan lien quan nhat de dua vao prompt AI.
function readDriveKnowledgeFolder_(query) {
  var url = getSetting_('driveKnowledgeFolderUrl') || DEFAULT_DRIVE_KNOWLEDGE_FOLDER_URL;
  var folderId = _driveFolderIdFromUrl_(url);
  if (!folderId) return '';

  var qWords = _psheetNoAccent_(query).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter(function(w) { return w.length >= 3 && _PSHEET_STOPWORDS_.indexOf(w) === -1; });
  if (!qWords.length) return '';

  var folder;
  try { folder = DriveApp.getFolderById(folderId); } catch (e) { return ''; } // chua chia se / ID sai

  var files = folder.getFiles();
  var candidates = [];
  var count = 0;
  while (files.hasNext() && count < 40) { // gioi han so file quet 1 lan, tranh cham qua
    var f = files.next(); count++;
    var items = _driveKnowledgeFileIndex_(f);
    for (var i = 0; i < items.length; i++) {
      var hay = _psheetNoAccent_(items[i].name + ' ' + items[i].snippet);
      var score = 0;
      for (var w = 0; w < qWords.length; w++) { if (hay.indexOf(qWords[w]) !== -1) score++; }
      if (score > 0) candidates.push({ fileId: f.getId(), item: items[i], score: score });
    }
  }
  if (!candidates.length) return '';
  candidates.sort(function(a, b) { return b.score - a.score; });
  var top = candidates.slice(0, 4);

  var blocks = [];
  for (var k = 0; k < top.length; k++) {
    var c = top[k];
    var block = '';
    try {
      if (c.item.kind === 'sheet') {
        var ss3 = SpreadsheetApp.openById(c.fileId);
        var sh3 = ss3.getSheetByName(c.item.tab);
        var lastCol = sh3.getLastColumn();
        var headerVals = sh3.getRange(1, 1, 1, lastCol).getValues()[0];
        var rowVals = sh3.getRange(c.item.row, 1, 1, lastCol).getValues()[0];
        var parts = [];
        for (var cc = 0; cc < headerVals.length; cc++) {
          var h = String(headerVals[cc] || '').trim();
          var v = String(rowVals[cc] || '').trim();
          if (h && v && !/hinh|image|ảnh/i.test(h)) parts.push(h + ': ' + v);
        }
        block = '[' + c.item.name + ' — ' + c.item.tab + ']\n' + parts.join('\n');
      } else {
        var seg = _driveKnowChunkText_(c.fileId, c.item.kind, c.item.chunkIdx, c.item.snippet);
        block = '[' + c.item.name + ']\n' + seg;
      }
    } catch (e) { continue; }
    if (block.length > 1500) block = block.substring(0, 1500) + '...';
    blocks.push(block);
  }
  return blocks.join('\n\n---\n\n');
}

// ═══════════════════════════════════════════════════════════════
//  ANH SAN PHAM — doc tu thu muc RIENG driveProductImagesFolderUrl (khac voi
//  driveKnowledgeFolderUrl o tren) vi day thuong la thu muc CHUA CAC THU MUC
//  CON theo tung san pham, vd "Serum AHA 30ml/anh1.jpg". Neu chua cau hinh
//  thu muc rieng nay thi fallback dung tam driveKnowledgeFolderUrl.
//  Quet ca file anh nam THANG trong thu muc goc LAN anh nam trong 1 cap
//  thu muc con (khong quet sau hon 1 cap). So khop dung TEN THU MUC CON (neu
//  co) + TEN FILE voi tu khoa cau hoi khach — khong doc noi dung anh, nen dat
//  ten thu muc con / ten file ro rang (vd thu muc "Serum AHA 30ml") thi AI
//  moi tim dung.
// ═══════════════════════════════════════════════════════════════

// Muc luc NHE cac file anh trong thu muc + 1 cap thu muc con (cache rieng 15
// phut, tach voi muc luc van ban _driveKnowledgeFileIndex_ de khong dam cache).
function _driveImageIndex_(folderId) {
  var cacheKey = 'dkf_img_v2_' + folderId;
  try {
    var cached = CacheService.getScriptCache().get(cacheKey);
    if (cached !== null) return JSON.parse(cached);
  } catch (ec) {}

  var out = [];
  try {
    var folder = DriveApp.getFolderById(folderId);

    // 1) Anh nam thang trong thu muc goc (truong hop khong chia theo thu muc con)
    var files = folder.getFiles();
    var count = 0;
    while (files.hasNext() && count < 200) {
      var f = files.next(); count++;
      if (f.getMimeType().indexOf('image/') === 0) {
        out.push({ fileId: f.getId(), tag: f.getName(), name: f.getName() });
      }
    }

    // 2) 1 cap thu muc con — vd moi san pham 1 thu muc rieng chua nhieu anh.
    // Ten thu muc con duoc gop vao 'tag' de so khop (anh ben trong co the dat
    // ten chung chung nhu 1.jpg, IMG_001.jpg...); 'name' hien cho CS lay theo
    // TEN THU MUC (de doc/co nghia hon ten file), lay toi da 3 anh dai dien
    // moi thu muc con la du, khong can liet ke het.
    var subfolders = folder.getFolders();
    var fCount = 0;
    while (subfolders.hasNext() && fCount < 150) {
      var sf = subfolders.next(); fCount++;
      var sfFiles = sf.getFiles();
      var picked = 0;
      while (sfFiles.hasNext() && picked < 3) {
        var sf_f = sfFiles.next();
        if (sf_f.getMimeType().indexOf('image/') === 0) {
          out.push({ fileId: sf_f.getId(), tag: sf.getName() + ' ' + sf_f.getName(), name: sf.getName() });
          picked++;
        }
      }
    }
  } catch (e) { /* chua chia se / ID sai -> danh sach rong, khong chan cac tinh nang khac */ }

  try { CacheService.getScriptCache().put(cacheKey, JSON.stringify(out), 900); } catch (ec2) {}
  return out;
}

// Nhan 1 link Drive (FILE hoac FOLDER, nhieu dinh dang khac nhau tuy cach copy-share
// cua Drive) va tra ve 1 anh dai dien {fileId, name}. La FILE anh -> dung luon. La
// FOLDER -> lay anh dau tien tim thay ben trong. Tra ve null neu khong doc duoc/khong
// phai anh.
function _driveImageFromLink_(link) {
  var s = String(link || '').trim();
  if (!s) return null;

  var m = s.match(/\/file\/d\/([a-zA-Z0-9_-]{10,})/) || s.match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  var fileId = m ? m[1] : null;
  if (fileId) {
    try {
      var f = DriveApp.getFileById(fileId);
      if (f.getMimeType().indexOf('image/') === 0) return { fileId: f.getId(), name: f.getName() };
    } catch (e) {}
  }

  var folderId = _driveFolderIdFromUrl_(s);
  if (folderId) {
    try {
      var folder = DriveApp.getFolderById(folderId);
      var files = folder.getFiles();
      while (files.hasNext()) {
        var ff = files.next();
        if (ff.getMimeType().indexOf('image/') === 0) return { fileId: ff.getId(), name: ff.getName() };
      }
    } catch (e2) {}
    if (!fileId) { // la bare ID nhung khong phai folder -> co the la fileId, thu lai truoc khi bo cuoc
      try {
        var f2 = DriveApp.getFileById(folderId);
        if (f2.getMimeType().indexOf('image/') === 0) return { fileId: f2.getId(), name: f2.getName() };
      } catch (e3) {}
    }
  }
  return null;
}

// Tim anh gan DUNG voi dong san pham dang khop nhat trong Sheet ngoai
// (productSheetUrl) — chinh xac hon so ten thu muc vi bam theo DUNG dong/
// variant (vd dung Kieu/Size) dang tra loi khach. Doc lai cot co tieu de chua
// "hinh/image/ảnh" (dung chinh quy tac da dung de LOAI cot nay khoi prompt
// van ban o readExternalProductSheet_) — CS dan link Drive (file hoac folder)
// vao do la dung duoc ngay, khong can sua code khi dien them dong moi.
function findProductSheetImage_(query) {
  var url = getSetting_('productSheetUrl') || DEFAULT_PRODUCT_SHEET_URL;
  if (!url) return null;
  var ss;
  try { ss = SpreadsheetApp.openByUrl(url); } catch (e) { return null; }

  var qWords = _psheetNoAccent_(query).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter(function(w) { return w.length >= 3 && _PSHEET_STOPWORDS_.indexOf(w) === -1; });
  if (!qWords.length) return null;

  var tabNames = ss.getSheets().map(function(s) { return s.getName(); });
  var bestTab = null, bestRow = 0, bestScore = 0;
  for (var t = 0; t < tabNames.length; t++) {
    var idx = _productSheetIndexForTab_(ss, tabNames[t]);
    for (var i = 0; i < idx.length; i++) {
      var hay = _psheetNoAccent_(idx[i].name + ' ' + idx[i].snippet);
      var score = 0;
      for (var w = 0; w < qWords.length; w++) { if (hay.indexOf(qWords[w]) !== -1) score++; }
      if (score > bestScore) { bestScore = score; bestTab = tabNames[t]; bestRow = idx[i].row; }
    }
  }
  if (!bestTab) return null;

  try {
    var sh = ss.getSheetByName(bestTab);
    var lastCol = sh.getLastColumn();
    var headerVals = sh.getRange(1, 1, 1, lastCol).getValues()[0];
    var rowVals = sh.getRange(bestRow, 1, 1, lastCol).getValues()[0];
    var imgCol = -1;
    for (var c = 0; c < headerVals.length; c++) {
      if (/hinh|image|ảnh/i.test(String(headerVals[c] || ''))) { imgCol = c; break; }
    }
    if (imgCol === -1) return null;
    return _driveImageFromLink_(rowVals[imgCol]);
  } catch (e2) { return null; }
}

// Tim 1 anh san pham phu hop voi cau hoi khach — 2 nguon, thu lan luot:
// 1) Link anh dien truc tiep trong dong Sheet san pham dang khop (chinh xac
//    nhat — xem findProductSheetImage_).
// 2) Fallback: thu muc anh rieng (driveProductImagesFolderUrl), so ten thu
//    muc con + ten file — dung cho san pham CHUA kip dien link vao Sheet.
// Tra ve {fileId, name} hoac null neu ca 2 nguon deu khong khop.
function findDriveProductImage_(query) {
  var fromSheet = findProductSheetImage_(query);
  if (fromSheet) return fromSheet;

  var url = getSetting_('driveProductImagesFolderUrl') || DEFAULT_DRIVE_PRODUCT_IMAGES_FOLDER_URL
    || getSetting_('driveKnowledgeFolderUrl') || DEFAULT_DRIVE_KNOWLEDGE_FOLDER_URL;
  var folderId = _driveFolderIdFromUrl_(url);
  if (!folderId) return null;

  var qWords = _psheetNoAccent_(query).replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)
    .filter(function(w) { return w.length >= 3 && _PSHEET_STOPWORDS_.indexOf(w) === -1; });
  if (!qWords.length) return null;

  var images = _driveImageIndex_(folderId);
  if (!images.length) return null;

  var best = null, bestScore = 0;
  for (var i = 0; i < images.length; i++) {
    var hay = _psheetNoAccent_(images[i].tag);
    var score = 0;
    for (var w = 0; w < qWords.length; w++) { if (hay.indexOf(qWords[w]) !== -1) score++; }
    if (score > bestScore) { bestScore = score; best = images[i]; }
  }
  return best;
}

// Doc noi dung anh ra base64 de gui thang trong cung response voi cau tra loi AI —
// KHONG doi quyen chia se cua file, chi doc byte qua tai khoan dang chay Apps Script.
// Gioi han ~3MB de tranh payload qua nang lam cham/loi ca response; anh qua lon se
// tra ve null (van tra loi text binh thuong, chi thieu anh) thay vi lam hong tat ca.
var _DRIVE_IMG_MAX_BYTES_ = 3 * 1024 * 1024;
function _driveImageBase64_(fileId) {
  try {
    var blob = DriveApp.getFileById(fileId).getBlob();
    var bytes = blob.getBytes();
    if (bytes.length > _DRIVE_IMG_MAX_BYTES_) return null;
    return { base64: Utilities.base64Encode(bytes), mimeType: blob.getContentType() };
  } catch (e) { return null; }
}

// Tra byte 1 anh COMBO (base64) cho extension Pancake/Zalo dan vao o chat (giong vietTatImage_). CHI cho file Drive nam trong cot Anh cua combo
// DANG AP DUNG (chong doc Drive tuy y qua ID). NGUYEN NHAN GOC them: anh combo chi o dang link thumbnail, extension khong co quyen tai drive.google.com.
function comboImage_(id) {
  id = String(id || '').trim();
  if (!/^[A-Za-z0-9_-]{15,}$/.test(id)) return { ok: false, error: 'ID anh khong hop le' };
  var rows;
  try { rows = readComboCatalog_(); } catch (e) { return { ok: false, error: 'Khong doc duoc sheet COMBO: ' + String(e && e.message || e) }; }
  var allowed = false;
  for (var i = 0; i < rows.length && !allowed; i++) {
    if (!rows[i].usable) continue;
    var ids = _comboImageIds_(rows[i].imagesText || '');
    for (var j = 0; j < ids.length; j++) if (ids[j] === id) { allowed = true; break; }
  }
  if (!allowed) return { ok: false, error: 'Anh nay khong thuoc combo nao dang ap dung', code: 'FORBIDDEN' };
  var img = _driveImageBase64_(id);
  if (!img) return { ok: false, error: 'Khong doc duoc anh (qua 3MB hoac chua chia se cho tai khoan chay GAS)' };
  return { ok: true, id: id, base64: img.base64, mimeType: img.mimeType };
}

