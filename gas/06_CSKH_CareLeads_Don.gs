// ── KH "Chăm sóc" thêm nhanh — sheet RIÊNG, độc lập CareData/DT TỔNG/dữ liệu đơn ──
// ═══════════════════════════════════════════════════════════════
//  NGUON "CSKH-Duyên" — sheet thu 3 (cung file voi DT TONG / "dữ liệu đơn"), yeu cau Duyen 2026-10-06:
//  dua du lieu khach VIP/SPV (CSKH-Duyên) len CRM de CHIA DATA cho CS va CS cham soc; khach co cung SDT o DT TONG,
//  "dữ liệu đơn" va CSKH-Duyên thi CRM gop thanh 1 khach (gop theo SDT o index.html) co du thong tin tu 3 nguon.
//  Doc theo TEN TIEU DE cot (khong theo vi tri) nen them/doi thu tu cot khong lam hong. KHONG doc cot
//  "Mã số thuế/CCCD (theo dữ liệu gốc)" — CCCD la dinh danh ca nhan nhay cam, CS khong can de cham soc.
//  Dong KHONG co SDT khong the gop theo SDT -> khong dua vao danh sach khach, chi dem trong noPhone de bao.
// ═══════════════════════════════════════════════════════════════
var CSKH_DUYEN_SHEET_KEY_ = 'cskh-duyen'; // so khop ten sheet da bo dau/hoa-thuong: "CSKH-Duyên" / "cskh-duyen"
// Moi truong: [ten truong, [cac cum tu PHAI co mat (nguyen tu) trong tieu de da bo dau]] — xet theo thu tu, cum cu the truoc
var CSKH_DUYEN_FIELDS_ = [
  ['taxCompany', ['ma so thue', 'cong ty']],
  ['company',    ['ten', 'cong ty']],
  ['codeOrig',   ['ma khach hang', 'goc']],
  ['codeOther',  ['ma khach hang', 'khac']],
  ['dupCount',   ['so lan trung']],
  ['phone',      ['sdt']],
  ['name',       ['ten khach hang']],
  ['tier',       ['phan loai']],
  ['internal',   ['doi tuong noi bo']],
  ['address',    ['dia chi']],
  ['birthday',   ['ngay sinh']],
  ['gender',     ['gioi tinh']],
  ['debt',       ['cong no']],
  ['email',      ['email']],
  ['staff',      ['nhan vien phu trach']],
  ['source',     ['nguon du lieu']],
  ['note',       ['ghi chu']]
];
function _findCskhDuyenSheet_() {
  var sheets = getDTSS_().getSheets();
  for (var i = 0; i < sheets.length; i++) {
    if (_stripVN_(sheets[i].getName()).replace(/\s+/g, '') === CSKH_DUYEN_SHEET_KEY_) return sheets[i];
  }
  return null;
}
function _cskhHeaderMap_(headerRow) {
  var map = {}, used = {};
  CSKH_DUYEN_FIELDS_.forEach(function(f) {
    for (var c = 0; c < headerRow.length; c++) {
      if (used[c]) continue;
      var h = ' ' + _stripVN_(headerRow[c]).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
      if (h.trim() === '') continue;
      var ok = f[1].every(function(kw) { return h.indexOf(' ' + kw + ' ') !== -1; });
      if (ok) { map[f[0]] = c; used[c] = true; break; }
    }
  });
  return map;
}
function _cskhCell_(v) {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return Utilities.formatDate(v, Session.getScriptTimeZone() || 'Etc/GMT-7', 'dd/MM/yyyy');
  return String(v).replace(/\s+/g, ' ').trim();
}
// Tra ve { found, rows:[{phone,name,tier,...}], total, noPhone, noPhoneSample:[ten], cols:{truong:chi so cot} }
//
// CANH BAO HIEU NANG (van GIU lai ham nay vi action 'cskhDuyen' du khong con FE nao goi, nhung
// de phong can cho debug/export sau nay): doc+parse FULL moi truong x TOAN BO dong sheet, voi
// sheet toi ~134k dong ham nay RAT NANG (hang chuc MB) va cache _cacheGetBig_ gan nhu chac chan
// THAT BAI AM THAM voi payload lon co nay (CacheService khong du suc chua), nghia la MOI LAN goi
// deu doc+xu ly lai TU DAU. KHONG duoc goi ham nay cho cac thao tac THUONG XUYEN (vd tra cuu 1
// khach) — xem findCskhRowsByPhone_ (dung index nhe hon nhieu) va readCskhDuyenLite_ (ban rut
// gon 3 truong cho FE keo hang loat) ngay duoi day, day moi la 2 duong CHINH dang duoc dung.
function readCskhDuyen_() {
  var cached = _cacheGetBig_('cskhDuyen_v1');
  if (cached) { try { return JSON.parse(cached); } catch (e) {} }
  var out = { found: false, rows: [], total: 0, noPhone: 0, noPhoneSample: [], cols: {} };
  var sh = _findCskhDuyenSheet_();
  if (!sh) return out;
  out.found = true;
  var last = sh.getLastRow(), width = sh.getLastColumn();
  if (last < 2 || width < 1) return out;
  var vals = sh.getRange(1, 1, last, width).getValues();
  var map = _cskhHeaderMap_(vals[0]);
  out.cols = map;
  if (map.phone === undefined && map.name === undefined) return out; // khong nhan ra tieu de nao -> khong doan
  for (var i = 1; i < vals.length; i++) {
    var r = vals[i], o = {};
    Object.keys(map).forEach(function(k) { o[k] = _cskhCell_(r[map[k]]); });
    var raw = map.phone !== undefined ? r[map.phone] : '';
    o.phone = normPhone_(raw);
    if (!o.phone && !o.name) continue; // dong trong
    out.total++;
    if (!o.phone || o.phone.length < 8) {
      out.noPhone++;
      if (out.noPhoneSample.length < 20 && o.name) out.noPhoneSample.push(o.name);
      continue;
    }
    out.rows.push(o);
  }
  try { _cachePutBig_('cskhDuyen_v1', JSON.stringify(out), 300); } catch (e2) {}
  return out;
}

// ═══ FIX HIEU NANG (01/10/2026, Duyen bao CRM lag sau khi them sheet CSKH-Duyên len ~134k dong) ═══
// Nguyen nhan chinh: findCskhRowsByPhone_ (ban CU) goi THANG readCskhDuyen_() — doc+parse FULL
// 17 truong x TOAN BO ~134k dong MOI LAN tra cuu 1 SDT. Ham nay duoc goi tu action 'lookup',
// von duoc goi RAT THUONG XUYEN (moi lan CS/extension xem 1 ho so khach) — nen moi lan xem ho so
// la CRM phai doc lai toan bo sheet khong lo nay, rat cham. Cache _cacheGetBig_ cho ban FULL
// cung gan nhu chac chan that bai am tham voi payload hang chuc MB nay nen khong co tac dung.
//
// Fix: tach rieng 1 INDEX NHE — chi SDT -> so dong (khong keo du lieu 17 truong) — bang cach chi
// doc 1 COT SDT (thay vi 17 cot) cho TOAN BO sheet 1 lan, cache index nay (nho hon nhieu, de
// cache thanh cong hon). Tra cuu 1 SDT: tra index de biet SDT nam o (nhung) dong nao, roi CHI
// doc FULL BE RONG cho DUNG (vai) dong do — khong dong nao khac.
function _cskhPhoneIndex_() {
  var cached = _cacheGetBig_('cskhDuyen_idx_v1');
  if (cached) { try { return JSON.parse(cached); } catch (e) {} }
  var idx = { phoneCol: -1, map: {} }; // map: SDT -> [so dong 1-based tren sheet, co the >1 neu trung SDT]
  var sh = _findCskhDuyenSheet_();
  if (!sh) { try { _cachePutBig_('cskhDuyen_idx_v1', JSON.stringify(idx), 300); } catch (e2) {} return idx; }
  var last = sh.getLastRow(), width = sh.getLastColumn();
  if (last < 2 || width < 1) { try { _cachePutBig_('cskhDuyen_idx_v1', JSON.stringify(idx), 300); } catch (e2) {} return idx; }
  var headerRow = sh.getRange(1, 1, 1, width).getValues()[0];
  var map0 = _cskhHeaderMap_(headerRow);
  if (map0.phone === undefined) { try { _cachePutBig_('cskhDuyen_idx_v1', JSON.stringify(idx), 300); } catch (e2) {} return idx; }
  idx.phoneCol = map0.phone;
  var phoneVals = sh.getRange(2, map0.phone + 1, last - 1, 1).getValues(); // CHI 1 cot, khong phai 17
  for (var i = 0; i < phoneVals.length; i++) {
    var p = normPhone_(phoneVals[i][0]);
    if (!p || p.length < 8) continue;
    if (!idx.map[p]) idx.map[p] = [];
    idx.map[p].push(i + 2); // +2: hang 1 la tieu de, i bat dau tu 0
  }
  try { _cachePutBig_('cskhDuyen_idx_v1', JSON.stringify(idx), 300); } catch (e3) {} // co the van qua lon voi sheet SIEU to, nhung du khong cache duoc thi viec doc 1 cot van NHE HON NHIEU so voi doc 17 cot nhu truoc
  return idx;
}

function findCskhRowsByPhone_(phone) {
  var p = normPhone_(phone);
  if (!p) return [];
  try {
    var idx = _cskhPhoneIndex_();
    var rowNums = idx.map[p];
    if (!rowNums || !rowNums.length) return [];
    var sh = _findCskhDuyenSheet_();
    if (!sh) return [];
    var width = sh.getLastColumn();
    var headerRow = sh.getRange(1, 1, 1, width).getValues()[0];
    var map = _cskhHeaderMap_(headerRow);
    var out = [];
    rowNums.forEach(function(rn) {
      var r = sh.getRange(rn, 1, 1, width).getValues()[0];
      var o = {};
      Object.keys(map).forEach(function(k) { o[k] = _cskhCell_(r[map[k]]); });
      o.phone = p;
      out.push(o);
    });
    return out;
  } catch (e) { return []; }
}

// TOI UU TOC DO (06/10/2026): 'lookup' duoc extension goi moi lan chuyen chat + poll 6 giay, cache
// ket qua tong cua lookup chi 15s -> cu het han la findCskhRowsByPhone_ lai doc CA COT SDT cua sheet
// CSKH-Duyen (~134k dong; index qua lon nen _cachePutBig_ that bai am tham). Sheet nay gan nhu
// tinh (danh sach khach VIP), nen cache RIENG theo tung SDT 5 phut — ke ca ket qua RONG (da so
// khach khong co trong CSKH-Duyen, neu khong cache [] thi van doc lai index moi lan).
function findCskhRowsCached_(phone) {
  var p = normPhone_(phone);
  if (!p) return [];
  var cache = CacheService.getScriptCache();
  var key = 'ckr_' + p;
  try {
    var hit = cache.get(key);
    if (hit) return JSON.parse(hit);
  } catch (e) {}
  var rows = findCskhRowsByPhone_(phone);
  try { cache.put(key, JSON.stringify(rows), 300); } catch (e2) {}
  return rows;
}

// Ban "NHE" cua CSKH-Duyên — CHI 3 truong (phone,name,tier) thay vi du 17 truong, dung cho FE
// keo HANG LOAT khi tai trang/poll dinh ky (action=cskhDuyenLite — FE da san sang goi action nay
// nhung TRUOC DAY CHUA CO handler o backend nen luon loi am tham, khien danh sach CSKH-Duyên
// khong len duoc tren CRM). Chi tiet day du 1 khach (dia chi/cong ty/no/ghi chu...) CHI lay rieng
// qua findCskhRowsByPhone_ khi CS thuc su mo ho so khach do (lazy), KHONG keo full 17 truong x
// toan bo ~134k dong moi lan tai trang/poll nua.
function readCskhDuyenLite_() {
  var cached = _cacheGetBig_('cskhDuyen_lite_v2');
  if (cached) { try { return JSON.parse(cached); } catch (e) {} }
  // NGUYÊN NHÂN GỐC (đã sửa) lỗi thỉnh thoảng trả HTML 404/quá tải: khi cache hết hạn, MỌI request đang chờ (nhiều CS mở CRM
  // cùng lúc + vòng poll) đều tự đọc lại ~134k dòng của sheet CSKH-Duyên song song -> vượt giới hạn thực thi đồng thời của
  // Apps Script -> lỗi cho cả các action khác (customers, users, assignHistory...). Nay chỉ 1 request dựng lại; các request
  // còn lại thấy cờ "đang dựng" thì chờ tối đa ~18s rồi lấy kết quả từ cache (không dùng LockService để khỏi chặn các thao tác ghi).
  var _cacheB = null;
  try { _cacheB = CacheService.getScriptCache(); } catch (eCb) {}
  if (_cacheB && _cacheB.get('cskhDuyen_lite_building')) {
    for (var w = 0; w < 12; w++) {
      Utilities.sleep(1500);
      var c2 = _cacheGetBig_('cskhDuyen_lite_v2');
      if (c2) { try { return JSON.parse(c2); } catch (e3) {} }
      if (!_cacheB.get('cskhDuyen_lite_building')) break;
    }
  }
  try { if (_cacheB) _cacheB.put('cskhDuyen_lite_building', '1', 60); } catch (eFl) {}
  try {
    return _readCskhDuyenLiteBuild_();
  } finally {
    try { if (_cacheB) _cacheB.remove('cskhDuyen_lite_building'); } catch (eRm) {}
  }
}
function _readCskhDuyenLiteBuild_() {
  var out = { found: false, rows: [], total: 0, noPhone: 0, noPhoneSample: [] };
  var sh = _findCskhDuyenSheet_();
  if (!sh) return out;
  out.found = true;
  var last = sh.getLastRow(), width = sh.getLastColumn();
  if (last < 2 || width < 1) return out;
  var headerRow = sh.getRange(1, 1, 1, width).getValues()[0];
  var map = _cskhHeaderMap_(headerRow);
  if (map.phone === undefined && map.name === undefined) return out;
  // CHI lay SDT + TEN (de tim kiem/hien thi danh sach). Phan loai/dia chi/... lay luon khi mo ho so (action=cskhDetail).
  var wantedCols = [map.phone, map.name].filter(function(x) { return x !== undefined; });
  if (!wantedCols.length) return out;
  var minC = Math.min.apply(null, wantedCols), maxC = Math.max.apply(null, wantedCols);
  var block = sh.getRange(2, minC + 1, last - 1, maxC - minC + 1).getValues();
  for (var i = 0; i < block.length; i++) {
    var r = block[i];
    var nameV = map.name !== undefined ? _cskhCell_(r[map.name - minC]) : '';
    var rawPhone = map.phone !== undefined ? r[map.phone - minC] : '';
    var p = normPhone_(rawPhone);
    if (!p && !nameV) continue;
    out.total++;
    if (!p || p.length < 8) {
      out.noPhone++;
      if (out.noPhoneSample.length < 20 && nameV) out.noPhoneSample.push(nameV);
      continue;
    }
    out.rows.push([p, nameV]);
  }
  try { _cachePutBig_('cskhDuyen_lite_v2', JSON.stringify(out), 600); } catch (e2) {}
  return out;
}

// ═══ XOA HAN SDT KHONG PHAI DI DONG VIET NAM (them 2026-10-10 theo yeu cau Duyen: "xoa luon") ═══
// Pham vi = 3 sheet DANH SACH KHACH: CareData, "KH Cham soc moi", CSKH-Duyen. KHONG dong vao DT TONG / "du lieu don" (xoa don = mat doanh thu bao cao);
// dry-run se chi DEM so don co SDT la de Duyen tu quyet. Chi xoa dong co SDT khong hop le (isValidVnPhone_) VA co it nhat 1 chu so; o SDT trong/chu thuan
// (khong co so) giu nguyen. MOI dong bi xoa duoc luu truoc vao sheet "XoaSDT_Backup" (thoi gian | sheet | SDT | JSON ca dong) de khoi phuc duoc.
// Xoa tung KHOI dong lien tiep tu duoi len; het ngan sach thoi gian thi tra done:false -> chay lai (tinh lai tu dau, khong trung lap vi dong da xoa khong con).
var XOA_SDT_BUDGET_MS_ = 240000;
function _xoaSdtScan_(vals, phoneCol) {   // vals: mang 2 chieu tu dong 2; tra mang chi so (0-based theo vals) can xoa
  var bad = [];
  for (var i = 0; i < vals.length; i++) {
    var raw = vals[i][phoneCol];
    if (raw === '' || raw === null || raw === undefined) continue;
    if (!/\d/.test(String(raw))) continue;
    if (!isValidVnPhone_(raw)) bad.push(i);
  }
  return bad;
}
function _xoaSdtRuns_(bad) {   // [[start,end],...] cac khoi lien tiep (chi so 0-based)
  var runs = [];
  for (var i = 0; i < bad.length; i++) {
    if (runs.length && bad[i] === runs[runs.length - 1][1] + 1) runs[runs.length - 1][1] = bad[i];
    else runs.push([bad[i], bad[i]]);
  }
  return runs;
}
function xoaSdtKhongPhaiVN_(opts) {
  opts = opts || {};
  var dry = !(opts.dryRun === false || opts.dryRun === 'false');
  var which = opts.sheets || ['care', 'leads', 'cskh'];
  var t0 = new Date().getTime(), res = { ok: true, dryRun: dry, done: true, sheets: {}, orders: {} };
  var lock = null;
  try {
    if (!dry) { lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return { ok: false, error: 'Dang co thao tac luu khac, thu lai sau it phut.' }; }
    var targets = [];
    if (which.indexOf('care') >= 0) { var shC = getSheet_(SH_CARE, CARE_HEADERS); targets.push({ key: 'CareData', sh: shC, col: 0 }); }
    if (which.indexOf('leads') >= 0) { var shL = getSheet_(SH_CARE_LEAD, CARE_LEAD_HEADERS); targets.push({ key: SH_CARE_LEAD, sh: shL, col: 0 }); }
    if (which.indexOf('cskh') >= 0) {
      var shK = _findCskhDuyenSheet_();
      if (shK && shK.getLastRow() >= 2) {
        var mapK = _cskhHeaderMap_(shK.getRange(1, 1, 1, shK.getLastColumn()).getValues()[0]);
        if (mapK.phone !== undefined) targets.push({ key: 'CSKH-Duyen', sh: shK, col: mapK.phone });
        else res.sheets['CSKH-Duyen'] = { skipped: 'khong nhan ra cot SDT' };
      }
    }
    var bk = null, backupRows = 0;
    targets.forEach(function (tg) {
      var last = tg.sh.getLastRow(), info = { total: Math.max(0, last - 1), invalid: 0, deleted: 0, sample: [] };
      res.sheets[tg.key] = info;
      if (last < 2) return;
      var width = tg.sh.getLastColumn();
      var vals = tg.sh.getRange(2, 1, last - 1, width).getValues();
      var bad = _xoaSdtScan_(vals, tg.col);
      info.invalid = bad.length;
      if (tg.key === 'CSKH-Duyen') {   // chi DEM so SDT hop le bi lap nhieu dong (khong xoa — dong lap co the khac ten/phan loai); de Duyen tu quyet dinh
        var seenP = {}, dupRows = 0;
        for (var d = 0; d < vals.length; d++) { var np = normPhone_(String(vals[d][tg.col] || '')); if (!np || !isValidVnPhone_(np)) continue; if (seenP[np]) dupRows++; else seenP[np] = 1; }
        info.duplicateRowsKeptNotDeleted = dupRows;
      }
      for (var s = 0; s < bad.length && s < 10; s++) info.sample.push(String(vals[bad[s]][tg.col]));
      if (dry || !bad.length) return;
      if (!bk) { bk = getCrmSS_().getSheetByName('XoaSDT_Backup') || getCrmSS_().insertSheet('XoaSDT_Backup'); if (bk.getLastRow() === 0) bk.appendRow(['Thoi gian', 'Sheet', 'SDT', 'Du lieu dong (JSON)']); }
      var runs = _xoaSdtRuns_(bad), stamp = new Date().toISOString();
      for (var r = runs.length - 1; r >= 0; r--) {
        if (new Date().getTime() - t0 > XOA_SDT_BUDGET_MS_) { res.done = false; break; }
        var a = runs[r][0], b = runs[r][1], rowsOut = [];
        for (var k = a; k <= b; k++) {
          var jr = JSON.stringify(vals[k].map(function (v) { return v instanceof Date ? v.toISOString() : v; }));
          rowsOut.push([stamp, tg.key, String(vals[k][tg.col]), jr.length > 49000 ? jr.slice(0, 49000) : jr]);
        }
        bk.getRange(bk.getLastRow() + 1, 1, rowsOut.length, 4).setValues(rowsOut);   // LUU TRUOC khi xoa
        tg.sh.deleteRows(a + 2, b - a + 1);
        info.deleted += b - a + 1;
      }
    });
    if (!dry) {
      var cache = CacheService.getScriptCache();
      ['customers_v12', 'cskhDuyen_v1_n', 'cskhDuyen_idx_v1_n', 'cskhDuyen_lite_v2_n'].forEach(function (k) { try { cache.remove(k); } catch (e) {} });
      if (res.sheets.CareData && res.sheets.CareData.deleted) sbMarkStale_('xoaSdtKhongPhaiVN');   // Supabase care_data con dong cu -> khong doc Supabase cho toi khi backfill lai
    }
    // DT TONG / du lieu don: CHI DEM (khong xoa)
    try {
      var bo = 0; readAllOrders_().forEach(function (o) { if (o.phone && !isValidVnPhone_(o.phone)) bo++; });
      res.orders = { dtTongDonSdtKhongHopLe: bo, ghiChu: 'KHONG xoa don (mat doanh thu). Neu muon xoa, bao quan tri de lam rieng kem sao luu.' };
    } catch (eo) { res.orders = { error: String(eo && eo.message || eo) }; }
    res.ms = new Date().getTime() - t0;
    if (!dry && !res.done) res.hint = 'Chua het (het ngan sach thoi gian) — chay lai xoaSdtLoiThat.';
    return res;
  } catch (e) { return { ok: false, error: String(e && e.message || e), partial: res }; }
  finally { try { if (lock) lock.releaseLock(); } catch (e2) {} }
}
// Chay tay tu Editor (chon ten ham o o Run, xem Execution log): xoaSdtLoiThu (CHI DEM, khong xoa) -> xoaSdtLoiThat (xoa that, lap den khi XONG).
// Rieng sheet CSKH-Duyen (~134k dong): xoaSdtLoiCskhThu (CHI DEM) -> xoaSdtLoiCskhThat (xoa that, bam lai den khi XONG; moi lan toi da ~4 phut).
function xoaSdtLoiCskhThu() { Logger.log(JSON.stringify(xoaSdtKhongPhaiVN_({ dryRun: true, sheets: ['cskh'] }), null, 2)); }
function xoaSdtLoiCskhThat() {
  var r = xoaSdtKhongPhaiVN_({ dryRun: false, sheets: ['cskh'] });
  Logger.log(JSON.stringify(r, null, 2));
  Logger.log(!r.ok ? 'LOI — xem "error".' : (r.done ? 'XONG. Dong da xoa luu o sheet XoaSDT_Backup (CRM).' : 'CHUA HET — bam Run lai xoaSdtLoiCskhThat.'));
}
function xoaSdtLoiThu() { Logger.log(JSON.stringify(xoaSdtKhongPhaiVN_({ dryRun: true }), null, 2)); }
function xoaSdtLoiThat() {
  var r = xoaSdtKhongPhaiVN_({ dryRun: false });
  Logger.log(JSON.stringify(r, null, 2));
  Logger.log(!r.ok ? 'LOI — xem "error".' : (r.done ? 'XONG. Dong da xoa luu o sheet XoaSDT_Backup (CRM) — can thi khoi phuc tu do.' : 'CHUA HET — bam Run lai xoaSdtLoiThat.'));
}

function readCareLeads_() {
  var ss = getCrmSS_();
  var sh = ss.getSheetByName(SH_CARE_LEAD);
  if (!sh || sh.getLastRow() < 2) return [];
  var last = sh.getLastRow();
  var vals = sh.getRange(2, 1, last - 1, CARE_LEAD_HEADERS.length).getValues();
  var out = [];
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i];
    if (!r[0]) continue;
    out.push({
      phone: normPhone_(String(r[0])), name: String(r[1]||''), note: String(r[2]||''),
      cs: String(r[3]||''), createdAt: r[4] || '', page: String(r[5]||''),
      source: String(r[6]||''), nhuCau: String(r[7]||''), viTriDeo: String(r[8]||''), vatPham: String(r[9]||'')
    });
  }
  return out;
}

function addCareLead_(data) {
  var sh = getSheet_(SH_CARE_LEAD, CARE_LEAD_HEADERS);
  var phone = normPhone_(String(data.phone||''));
  if (!phone) return jsonOut_({ ok: false, error: 'Thieu SDT' });
  var last = sh.getLastRow(); var rowIdx = -1;
  if (last >= 2) {
    var colP = sh.getRange(2, 1, last-1, 1).getValues();
    for (var i = 0; i < colP.length; i++) {
      if (normPhone_(String(colP[i][0])) === phone) { rowIdx = i + 2; break; }
    }
  }
  // Cot "page" (page/fanpage khach den tu): chi ghi de khi client GUI KEM page. Zalo AI / Pancake AI cu
  // goi addCareLead KHONG co page -> giu nguyen page da luu o dong cu, de lan luu lai khong lam mat page.
  var pageVal = (data.page === undefined || data.page === null) ? null : String(data.page).trim();
  if (pageVal === null) pageVal = rowIdx > 0 ? String(sh.getRange(rowIdx, 6).getValue() || '') : '';
  // 4 cot moi (nguon / nhu cau / vi tri deo / vat pham): CUNG QUY TAC voi page — chi ghi de khi client GUI KEM; client cu (Zalo AI / Pancake AI / ban web cu) khong gui thi GIU gia tri da luu.
  // NGUYEN NHAN GOC can quy tac nay: addCareLead_ ghi de ca dong bang setValues, thieu no thi moi lan Zalo AI luu lai se XOA nhu cau/vi tri deo da nhap.
  var extra = ['source', 'nhuCau', 'viTriDeo', 'vatPham'].map(function(k, ix) {
    var v = (data[k] === undefined || data[k] === null) ? null : String(data[k]).trim();
    if (v === null) v = rowIdx > 0 ? String(sh.getRange(rowIdx, 7 + ix).getValue() || '') : '';
    return v;
  });
  var row = [phone, data.name||'', data.note||'', data.cs||'', new Date().toISOString(), pageVal].concat(extra);
  if (rowIdx > 0) sh.getRange(rowIdx, 1, 1, CARE_LEAD_HEADERS.length).setValues([row]);
  else sh.appendRow(row);
  try { CacheService.getScriptCache().remove('care_leads_v1'); } catch(ec) {}
  return jsonOut_({ ok: true, found: rowIdx > 0 });
}

// ── DON POS THEO TUNG DON cho client (HANDOFF 2026-11-16 "Danh sach KH khop don POS", BUOC 1) ──
// NGUYEN NHAN GOC can action nay: action donPhones chi cho client tap SDT + sale "tung co" + 1 ngay moi nhat/SDT + doanh thu CA DOI, nen client
// KHONG the loc Danh sach KH theo ngay/sale cua TUNG don POS (khach chi co o POS khong len danh sach, loc CS lech loc ngay, doanh thu khong theo sale dang loc).
// TAI DUNG, KHONG viet lai quy tac: moi don lay tu buildSalesReportB_ (Bao cao B) nen tu dong dung cung: tach the (_donSaleNamesFromThe_, gop 1 nguoi nhieu ten),
// loai don Huy/Hoan/Da hoan/Dang hoan (_donHasExcludedStatus_), gop don POS tach (_mergeTachDon_), ghep Base / file ke toan / Quay 30-70 va chia doanh thu cho tung sale (bs/bsx).
// Moi dong: [phone chuan hoa (normPhone_, da xu ly SDT thieu so 0), 'YYYY-MM-DD', 'ten khach', [sale...], doanhThuCaDon, [[sale, phanChia]...]].
// phanChia = DUNG so Bao cao B ghi cho sale do (da nhan ty le Quay 30/70) nen tong phanChia cua 1 sale trong ky = so cua sale do o bang "Theo Sale".
// skipped = { noPhone, noPhoneRev, noDate, noDateRev }: don co o Bao cao B nhung khong co SDT / khong doc duoc ngay nen KHONG gan vao khach duoc; rows + skipped = DUNG tong don cua Bao cao B.
// Luu y: sale/kenh admin da AN (hiddenSales/hiddenChannels) bi Bao cao B bo — don do cung khong co o day (dung y admin).
function _donDailyRows_(orders, skipped) {   // skipped (tuy chon) = { noPhone, noPhoneRev, noDate, noDateRev }: dem don Bao cao B CO nhung khong gan duoc vao khach — de client doi chieu tong (Buoc 6) khop 100% voi Bao cao B
  var out = [], sk = skipped || {};
  sk.noPhone = sk.noPhone || 0; sk.noPhoneRev = sk.noPhoneRev || 0; sk.noDate = sk.noDate || 0; sk.noDateRev = sk.noDateRev || 0;
  (orders || []).forEach(function(o) {
    var rv = Math.round(Number(o && o.giaTriSauGiam) || 0);
    var ph = normPhone_(String((o && o.soDienThoai) || ''));
    if (!ph) { sk.noPhone++; sk.noPhoneRev += rv; return; }
    var dt = parseVNDate_(o.ngayTaoDon);
    var ds = dt ? _vnYmd_(dt) : '';
    if (!ds) { sk.noDate++; sk.noDateRev += rv; return; }
    var shares = [];
    (o.bsx || []).forEach(function(x) {
      if (!x || !x[0] || x[0] === '(chưa gán sale)') return;
      shares.push([String(x[0]), Number(x[1]) || 0]);
    });
    out.push([ph, ds, String(o.khachHang || '').trim(), shares.map(function(x) { return x[0]; }), Math.round(Number(o.giaTriSauGiam) || 0), shares, String(o.nguonDon || '').trim()]);   // [6] = Nguon don (VD 2026-12-01: loc nang cao theo nguon thieu khach vi don POS khong mang nguon)
  });
  return out;
}
function buildDonDaily_(days) {
  var n = Math.floor(Number(days));
  if (!(n >= 1)) n = 90;
  if (n > 400) n = 400;
  var to = _vnYmd_(new Date()), from = _vnYmd_(new Date(Date.now() - (n - 1) * 86400000));
  var rep = buildSalesReportB_({ dateFrom: from, dateTo: to, skipCloseRate: true });   // chi dung rep.orders — khong doc Pancake lam Ty le chot
  var skipped = {};
  var rows = _donDailyRows_(rep && rep.orders, skipped);
  return { ok: true, ver: 'donDaily-v2', days: n, from: from, to: to, n: rows.length, skipped: skipped, rows: rows };
}

// ── Chỉ tra cứu tập SDT co trong "dữ liệu đơn" (Bao cao B) — dung de LOC nguon o
// man hinh chinh, KHONG keo chi tiet san pham vao danh sach khach ──
// Ket qua action donPhones (5 map theo SDT tu "du lieu don"). TOI UU (v13.20): NGUYEN NHAN GOC cham — (1) goi readDonChiTiet_() NAM LAN (moi ham getDon*_ tu doc lai,
// tuc 5 lan JSON.parse mang don lon, hoac 5 lan doc sheet khi cache 'donChiTiet_v4' het han); (2) cache.put 1 key duy nhat bi gioi han 100KB nen payload nay
// (5 map theo SDT) gan nhu chac chan THAT BAI AM THAM -> khong bao gio duoc cache. Nay doc 1 LAN roi truyen rows vao 5 ham, va cache qua _cachePutBig_ (chia manh)
// TTL DON_CACHE_TTL_ (600s) bang dung TTL cua 'donChiTiet_v4' (xoa cung luc, xem 'don_phones_v6_n').
function _donPhonesBuild_() {
  var modeDP = _posModeStr_();
  var cachedDP = _cacheModeOk_('don_phones_v6', modeDP) ? _cacheGetBig_('don_phones_v6') : null;   // B5-2: cache theo che do POS_SOURCE
  if (cachedDP) { try { return JSON.parse(cachedDP); } catch (ec) {} }
  var rowsDP = readDonChiTiet_();
  var resDP = { phones: readDonPhones_(rowsDP), saleByPhone: getDonSaleByPhone_(rowsDP), orderCountByPhone: getDonOrderCountByPhone_(rowsDP), lastDateByPhone: getDonLastDateByPhone_(rowsDP), statsByPhone: getDonStatsByPhone_(rowsDP) };
  try { _cachePutBig_('don_phones_v6', JSON.stringify(resDP), DON_CACHE_TTL_); _cacheModePut_('don_phones_v6', modeDP); } catch (ec) {}
  return resDP;
}
function readDonPhones_(rows) {
  rows = rows || readDonChiTiet_();   // tham so tuy chon: truyen san rows de khong doc lai (xem action donPhones)
  var set = {};
  for (var i = 0; i < rows.length; i++) {
    var ph = normPhone_(String(rows[i].soDienThoai || ''));
    if (ph) set[ph] = true;
  }
  return Object.keys(set);
}
// Map SDT -> mang ten sale tham gia don (cot "Thẻ", tach theo dau phay — 1 don co the nhieu
// sale). Dung o client de gop vao csSet, dam bao CS dung ten o BAT KY don nao trong
// "dữ liệu đơn" (du don co nhieu sale) van xem duoc KH do.
function getDonSaleByPhone_(rows) {
  rows = rows || readDonChiTiet_();
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var ph = normPhone_(String(rows[i].soDienThoai || ''));
    if (!ph) continue;
    var names = _donSaleNamesFromThe_(rows[i].theSale);
    if (!names.length) continue;
    if (!map[ph]) map[ph] = [];
    for (var j = 0; j < names.length; j++) {
      if (map[ph].indexOf(names[j]) === -1) map[ph].push(names[j]);
    }
  }
  return map;
}

// Map SDT -> so dong (so don) trong "dữ liệu đơn" — dung de PHAN LOAI HANG KH (VIP/Than
// thiet/Tiem nang/Chua ban lai duoc) theo tieu chi moi: dem theo SO DONG trong sheet nay,
// KHONG con dua theo nguon Renew trong DT TONG nhu truoc.
// Thong ke POS theo SDT: { phone: { n: so don, rev: tong doanh thu sau giam } } -- BO don 'Da hoan'/'Dang hoan' (cung quy tac Bao cao B).
// Dung cho tong don/tong doanh thu + PHAN HANG KH cua KH da co don Pos (Pos la chuan, bo qua Base). KHONG dung cho Phan loai (van dem n tu getDonOrderCountByPhone_).
function getDonStatsByPhone_(rows) {
  rows = rows || readDonChiTiet_();
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (_donHasExcludedStatus_(r.trangThai)) continue;
    var ph = normPhone_(String(r.soDienThoai || ''));
    if (!ph) continue;
    var m = map[ph] || (map[ph] = { n: 0, rev: 0 });
    m.n += 1;
    m.rev += Number(r.giaTriSauGiam) || 0;
  }
  return map;
}

function getDonOrderCountByPhone_(rows) {
  rows = rows || readDonChiTiet_();
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var ph = normPhone_(String(rows[i].soDienThoai || ''));
    if (!ph) continue;
    map[ph] = (map[ph] || 0) + 1;
  }
  return map;
}

// Ngay mua GAN NHAT (nguon Pos = sheet "dữ liệu đơn") theo SDT -> { phone: 'yyyy-mm-dd' }. Dung cho cot "Ngày mua gần nhất"
// o Danh sach KH (index.html). Bo qua dong khong parse duoc ngay.
// Don POS cua 1 SDT (moi nhat truoc). Doc tu readDonChiTiet_ (cache 90s) nen goi lien tiep nhieu KH khong doc lai sheet.
function getDonOrdersByPhone_(phone) {
  var ph = normPhone_(String(phone || ''));
  var out = [];
  if (!ph) return out;
  var rows = readDonChiTiet_();
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (normPhone_(String(r.soDienThoai || '')) !== ph) continue;
    if (_donHasExcludedStatus_(r.trangThai)) continue;   // bo don hoan -- khop getDonStatsByPhone_ (tong tren ho so = tong lich su Pos)
    var dt = parseVNDate_(r.ngayTaoDon);
    out.push({
      date: dt ? _vnYmd_(dt) : '',
      product: r.sanPham || '',
      productCode: r.maSanPham || '',
      qty: r.soLuong || '',
      revenue: Number(r.giaTriSauGiam) || 0,
      cod: Number(r.cod) || 0,
      source: r.nguonDon || '',
      status: r.trangThai || '',
      sale: r.theSale || '',
      marketer: r.marketer || '',
      note: r.ghiChu || '',
      tracking: r.maVanDon || '',     // ma van don (EMS...) tu sheet pos cot U — chi don Pos moi dong bo moi co
      carrier: r.donViVC || '',
      posId: r.posId || ''            // ma don Pos (cot T sheet pos, vd M49578) — de sale tra cuu / noi voi don Base
    });
  }
  out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  return out;
}

// Duyen 2026-12-19: "cho don Base cung hien thi nhu don Pos de sale theo doi duoc ca don Base va Pos cua khach".
// Don Base (sheet DT TONG, ghi tu API Base moi 10-15 phut) GAN DAY cua 1 SDT, hinh dang gan giong don Pos (date ISO, product, revenue, source, sale, status) + giai doan/phan loai/id Base.
// Khong thay don Pos (van o orders) — tra them 'baseOrders' de client tu quyet hien o khoi rieng (khong cong lan tong tien Pos). Ham thuan: orders = mang dtRowToOrder_; days 1..120 (mac dinh 30); nowMs de test.
function _baseOrdersForDisplay_(orders, days, nowMs) {
  days = Math.max(1, Math.min(120, parseInt(days, 10) || 30));
  var cut = _vnYmd_(new Date((nowMs == null ? Date.now() : nowMs) - days * 86400000)), out = [];
  (orders || []).forEach(function (o) {
    if (!o) return;
    var ymd = _dateStrToVnYmd_(o.orderDate || o.date);
    if (!ymd || ymd < cut) return;
    out.push({ date: ymd, product: String(o.product || ''), revenue: Number(o.revenue) || 0, source: String(o.source || ''), sale: String(o.cs || ''), status: String(o.status || ''),
      stage: String(o.note || ''), phanLoai: String(o.productDetail || ''), baseId: String(o.id || ''), creator: String(o.creator || ''), rowIndex: Number(o.rowIndex) || 0, code: String(o.code || '') });
  });
  out.sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  return out.slice(0, 30);
}
function getBaseOrdersByPhone_(phone, days) {
  try {
    var list = _baseOrdersForDisplay_(readOrdersByPhone_(phone), days);
    try {   // ma bo dem (cot U, NGOAI vung A:T) — chi doc dung cac dong dang hien thi (<=30), de noi voi don Pos
      var sh = getDTSS_().getSheetByName(DT_TONG_SHEET);
      if (sh && sh.getLastColumn() >= DT_COL_BODEM + 1) list.forEach(function (it) { if (it.rowIndex > 1) { var v = sh.getRange(it.rowIndex, DT_COL_BODEM + 1, 1, 1).getValues(); it.code = String((v && v[0] && v[0][0]) || '').trim(); } });
    } catch (e2) { try { Logger.log('doc ma bo dem loi (bo qua): ' + e2); } catch (el2) {} }
    return list;
  } catch (e) { try { Logger.log('getBaseOrdersByPhone_ loi (bo qua, van tra don Pos): ' + e); } catch (el) {} return []; }
}
// Duyen 2026-12-19: "kiem tra duoc ca don Base va Pos tu Pancake AI, don co MA VAN DON cua Pos thi lay duoc ma do". Don Base khong co ma van don — no nam o don Pos tuong ung.
// Noi don Base ↔ don Pos cua cung 1 SDT: (1) THEO MA BO DEM: ghi chu don Pos co ma bo dem Base (vd "980T09 + 16QT09/2026": so + T + thang, nam tuy chon; khong dinh vao so dai hon "1987T12");
// (2) du phong THEO TIEN + NGAY: cung gia tri, don Pos tao cung ngay hoac SAU don Base toi da 14 ngay (chon don Pos gan nhat; moi don Pos chi noi 1 don Base). Ham thuan.
// Moi don Base noi duoc them: pos = { posId, tracking, carrier, status, by: 'ma' | 'tien' }.
function _baseCodeParts_(code) {
  var m = /^\s*([A-Za-z]*\d+)\s*T\s*(\d{1,2})(?:\s*\/\s*(\d{4}))?\s*$/i.exec(String(code || ''));
  return m ? { head: m[1].toUpperCase(), mm: ('0' + m[2]).slice(-2), year: m[3] || '' } : null;
}
function _noteHasBaseCode_(note, parts) {
  if (!parts || !note) return false;
  var re = new RegExp('(^|[^A-Za-z0-9])' + parts.head + '\\s*T\\s*' + parts.mm + '(?:\\s*\\/\\s*(\\d{4}))?(?![0-9])', 'ig'), m;
  while ((m = re.exec(String(note).toUpperCase())) !== null) { if (!m[2] || !parts.year || m[2] === parts.year) return true; }
  return false;
}
function _ymdDiffDays_(a, b) {   // b - a, ngay (a, b = 'YYYY-MM-DD')
  var pa = /^(\d{4})-(\d{2})-(\d{2})$/.exec(a || ''), pb = /^(\d{4})-(\d{2})-(\d{2})$/.exec(b || '');
  if (!pa || !pb) return NaN;
  return Math.round((Date.UTC(+pb[1], +pb[2] - 1, +pb[3]) - Date.UTC(+pa[1], +pa[2] - 1, +pa[3])) / 86400000);
}
function _linkBaseToPos_(base, pos) {
  base = base || []; pos = pos || [];
  var usedPos = {};
  function attach(b, p, by) { usedPos[pos.indexOf(p)] = 1; b.pos = { posId: String(p.posId || ''), tracking: String(p.tracking || ''), carrier: String(p.carrier || ''), status: String(p.status || ''), by: by }; }
  base.forEach(function (b) {   // (1) theo ma bo dem
    var parts = _baseCodeParts_(b.code); if (!parts) return;
    for (var j = 0; j < pos.length; j++) { if (!usedPos[j] && _noteHasBaseCode_(pos[j].note, parts)) { attach(b, pos[j], 'ma'); return; } }
  });
  base.forEach(function (b) {   // (2) theo tien + ngay
    if (b.pos || !(Number(b.revenue) > 0)) return;
    var best = -1, bestD = 1e9;
    for (var j = 0; j < pos.length; j++) {
      if (usedPos[j] || Number(pos[j].revenue) !== Number(b.revenue)) continue;
      var d = _ymdDiffDays_(b.date, pos[j].date); if (!(d >= 0 && d <= 14)) continue;
      if (d < bestD) { bestD = d; best = j; }
    }
    if (best >= 0) attach(b, pos[best], 'tien');
  });
  return base;
}
// Danh sach SAN PHAM (ma + ten) co trong "du lieu don" — nguon cho o tim/tick san pham cua Chuong trinh thuong (js/12 modal "Chuong trinh thuong").
// 3 cot dung 3 dau phan cach KHAC NHAU (xem buildSalesReportB_): ten ',' | ma ';' | so luong ','; ghep theo VI TRI. Ten chi lay khi dong khop so luong
// ten = so luong ma (dong lech cot thi ten khong chac khop ma -> bo qua ten, van ghi nhan ma). Tra [{code,name,n(so dong don),qty}] sap theo qty giam dan.
// Tim don theo MA DON: (1) cot ID cua DT TONG, (2) ghi chu don Pos (cot Q "du lieu don" — chua ma don Pos).
// Khop theo chuoi con, khong phan biet hoa/thuong; tra toi da 30 don kem SDT de CRM nhay toi khach.
function searchOrderCode_(q) {
  q = String(q || '').trim().toLowerCase();
  var out = [];
  if (q.length < 3) return out;
  var seen = {};
  function push(o) {
    var k = o.phone + '|' + o.code + '|' + o.src;
    if (seen[k] || out.length >= 30) return;
    seen[k] = 1; out.push(o);
  }
  try {
    var all = readAllOrders_();
    // 2026-10-23: TIM THEO "MA BO DEM" (cot U DT TONG, vd 1011T09/2026) — Duyen bao ma co tren Base ma search CRM khong ra.
    // NGUYEN NHAN GOC: ham nay chi do cot ID (cot T) va ghi chu don Pos; ma bo dem nam o cot U (NGOAI vung A:T cua readAllOrders_)
    // nen khong bao gio duoc so khop. Doc 1 cot U (_dtBoDemCol_, nho 5s) roi khop theo rowIndex voi don vua doc.
    var bd = _dtBoDemCol_();
    if (bd) {
      var byRow = {};
      for (var b = 0; b < all.length; b++) byRow[all[b].rowIndex] = all[b];
      for (var bi = 0; bi < bd.length && out.length < 30; bi++) {
        var bc = String(bd[bi] || '');
        if (!bc || bc.toLowerCase().indexOf(q) === -1) continue;
        var od = byRow[bi + 2];
        if (!od) continue;   // dong khong co SDT/ID (dong rong) -> bo qua
        push({ src: 'Mã bộ đếm (Base)', code: bc, phone: od.phone || '', date: od.orderDate || od.date || '',
               product: String(od.product || '').slice(0, 80), revenue: od.revenue || 0, note: '' });
      }
    }
    for (var i = 0; i < all.length && out.length < 30; i++) {
      var id = String(all[i].id || '');
      if (id && id.toLowerCase().indexOf(q) !== -1) {
        push({ src: 'DT TỔNG', code: id, phone: all[i].phone || '', date: all[i].orderDate || all[i].date || '',
               product: String(all[i].product || '').slice(0, 80), revenue: all[i].revenue || 0, note: '' });
      }
    }
  } catch (e1) { Logger.log('searchOrderCode_ DT: ' + e1); }
  try {
    var rows = readDonChiTiet_();
    for (var j = 0; j < rows.length && out.length < 30; j++) {
      var gc = String(rows[j].ghiChu || '');
      if (gc && gc.toLowerCase().indexOf(q) !== -1) {
        push({ src: 'Dữ liệu đơn', code: gc.split(/[\r\n]/)[0].slice(0, 60), phone: normPhone_(String(rows[j].soDienThoai || '')),
               date: String(rows[j].ngayTaoDon || ''), product: String(rows[j].sanPham || '').slice(0, 80),
               revenue: rows[j].giaTriSauGiam || 0, note: gc.slice(0, 120) });
      }
    }
  } catch (e2) { Logger.log('searchOrderCode_ don: ' + e2); }
  return out;
}

function buildDonProducts_(rows) {
  rows = rows || readDonChiTiet_();
  var by = {};
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (_donHasExcludedStatus_(r.trangThai)) continue;
    var codes = splitMulti_(r.maSanPham, ';'), names = splitMulti_(r.sanPham, ','), qtys = splitMulti_(r.soLuong, ',');
    if (!codes.length) continue;
    var aligned = names.length === codes.length;
    for (var k = 0; k < codes.length; k++) {
      var code = String(codes[k] || '').trim(); if (!code) continue;
      var key = code.toLowerCase(), o = by[key] || (by[key] = { code: code, name: '', n: 0, qty: 0, nameVotes: {} });
      o.n++; o.qty += Number(String(qtys[k] || '0').replace(',', '.')) || 0;
      if (aligned && names[k]) { var nm = String(names[k]).trim(); o.nameVotes[nm] = (o.nameVotes[nm] || 0) + 1; }
    }
  }
  var out = Object.keys(by).map(function (key) {
    var o = by[key], best = '', bc = 0;
    Object.keys(o.nameVotes).forEach(function (nm) { if (o.nameVotes[nm] > bc) { bc = o.nameVotes[nm]; best = nm; } });
    return { code: o.code, name: best, n: o.n, qty: o.qty };
  });
  out.sort(function (a, b) { return b.qty - a.qty; });
  return out;
}

function getDonLastDateByPhone_(rows) {
  rows = rows || readDonChiTiet_();
  var map = {};
  for (var i = 0; i < rows.length; i++) {
    var ph = normPhone_(String(rows[i].soDienThoai || ''));
    if (!ph) continue;
    var dt = parseVNDate_(rows[i].ngayTaoDon);
    if (!dt) continue;
    var iso = _vnYmd_(dt); // ngay duong lich VN (parseVNDate_ tra ve 00:00 gio VN = 17:00Z hom truoc, KHONG dung getDate() theo mui gio du an)
    if (!iso) continue;
    if (!map[ph] || iso > map[ph]) map[ph] = iso;
  }
  return map;
}

// CHAN DOAN Danh sach KH vs POS (BUOC 0 ke hoach "Danh sach KH khop don POS", HANDOFF.md): liet ke don POS (sheet "dữ liệu đơn") cua 1 NGAY,
// tuy chon chi nhung don co sale do trong cot The (tach bang _donSaleNamesFromThe_ — dung quy tac nhu Bao cao B). CHI DOC.
// Tra { ok, date, sale, orders, phones, revenue (chi don KHONG bi loai), items:[{phone, rawPhone, name, the, sales[], rev, status, excluded}] } (toi da 800 dong).
function donDayDiag_(dateIso, sale) {
  var d = String(dateIso == null ? '' : dateIso).trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return { ok: false, error: 'date phai dang YYYY-MM-DD' };
  var want = _normTxt_(String(sale == null ? '' : sale).trim());
  var rows = readDonChiTiet_(), items = [], seen = {}, nPhones = 0, rev = 0, orders = 0;
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    var dt = parseVNDate_(r.ngayTaoDon);
    if (!dt || _vnYmd_(dt) !== d) continue;
    var names = _donSaleNamesFromThe_(r.theSale);
    if (want && names.map(_normTxt_).indexOf(want) === -1) continue;
    var ph = normPhone_(String(r.soDienThoai || ''));
    var ex = _donHasExcludedStatus_(r.trangThai);
    var v = Number(r.giaTriSauGiam) || 0;
    orders++;
    if (!ex) rev += v;
    if (ph && !seen[ph]) { seen[ph] = 1; nPhones++; }
    if (items.length < 800) items.push({ phone: ph, rawPhone: String(r.soDienThoai || ''), name: String(r.khachHang || ''), the: String(r.theSale || ''), sales: names, rev: v, status: String(r.trangThai || ''), excluded: !!ex });
  }
  return { ok: true, date: d, sale: String(sale || ''), orders: orders, phones: nPhones, revenue: rev, items: items };
}

// Chuyen cac dong tho cua "dữ liệu đơn" thanh object don (TACH TU readDonChiTiet_ 2026-10-09 de Supabase backfill/doc dung CHUNG 1 logic —
// khong duoc co 2 ban logic lech nhau). vals = mang dong (getValues, bat dau tu so dong firstRow, 1-based); lastNgay = ngay ke thua tu dong
// co ngay gan nhat TRUOC lo nay ('' o lo dau). Tra { items:[{srcRow, obj}], lastNgay } — dong bi bo (rong/dong Tong) khong co trong items.
// TONG GIA NIEM YET cua 1 dong Pos tu cot T "Đơn giá" (don gia niem yet tung san pham, KHONG phai tong don): tong = sum(don gia[k] x so luong[k]).
// Chap nhan o so (1 san pham) hoac chuoi nhieu gia tach ';' / xuong dong / '|' (hoac ',' khi so gia = so dong san pham). So gia phai khop so luong
// (hoac 1 gia + 1 so luong) — khong khop thi tra 0 (khong doan, tranh xet moc thuong sai). Gia tri VN: "31.500.000", "31,500,000", "31500000", "31.500.000đ".
function _donMoneyToken_(t) {
  t = String(t == null ? '' : t).replace(/(đ|vnd|vnđ|₫)/gi, '').replace(/\s+/g, '');
  if (!t) return NaN;
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) return Number(t.replace(/[.,]/g, ''));
  if (/^\d+([.,]\d+)?$/.test(t)) return Number(t.replace(',', '.'));
  return NaN;
}
function _donListPriceTotal_(rawDonGia, soLuong) {
  var prices;
  if (typeof rawDonGia === 'number') prices = [rawDonGia];
  else {
    var str = String(rawDonGia == null ? '' : rawDonGia).trim();
    if (!str) return 0;
    var qtys0 = String(soLuong == null ? '' : soLuong).split(',').map(function(x) { return x.trim(); }).filter(Boolean);
    var parts = str.split(/[;\n\r|]+/).map(function(x) { return x.trim(); }).filter(Boolean);
    if (parts.length === 1 && qtys0.length > 1 && str.indexOf(',') !== -1 && !/^\d{1,3}(,\d{3})+$/.test(str)) parts = str.split(',').map(function(x) { return x.trim(); }).filter(Boolean);
    prices = parts.map(_donMoneyToken_);
  }
  var qs = String(soLuong == null ? '' : soLuong).split(',').map(function(x) { return x.trim(); }).filter(Boolean);
  if (!qs.length) qs = ['1'];
  if (prices.length !== qs.length) return 0;
  var total = 0;
  for (var i = 0; i < prices.length; i++) {
    var pr = prices[i], q = Number(String(qs[i]).replace(',', '.'));
    if (!isFinite(pr) || pr < 0 || !isFinite(q) || q <= 0) return 0;
    total += pr * q;
  }
  return Math.round(total);
}
function _donConvertRows_(vals, firstRow, lastNgay) {
  var items = [];
  var lastNgayTaoDon = (lastNgay === undefined || lastNgay === null) ? '' : lastNgay; // ngay cua dong co ngay gan nhat phia tren — de dong thieu ngay van loc duoc theo ky
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i];
    // SUA 2026-10-04 theo yeu cau Duyen: dong KHONG co ngay va KHONG co ten khach van la don THAT neu cot Q
    // "Ghi chú đơn" co ma bo dem (= ma bo dem cot U cua don goc o DT TONG: don len DT TONG truoc, khong bi
    // huy moi len Pos kem ghi chu; don Pos huy thi Base huy theo) -> PHAI tinh. Dong khong ngay, khong khach,
    // khong ma o Q (dong rong, dong "Tong" cuoi sheet, dong noi tiep khong phai don) thi bo.
    if (!r[1] && !r[3] && !(r[DON_COL_GHICHU] && String(r[DON_COL_GHICHU]).trim())) continue;
    var nguonDon = r[7] ? String(r[7]).trim() : '';
    // SUA 2026-09-30: TRUOC DAY loai don nguon "Bảo hành" khoi Bao cao B/C — nhung doi chieu
    // voi bang ke toan (Duyen xac nhan), doanh thu don bao hanh CO duoc tinh (vd nguyenngo1988
    // ky 1-10/9: 18.505.000 chi khop tuyet doi neu TINH ca 28 don nguon "Bảo hành" trong ky).
    // Bo han dieu kien loai nay — khong con exclude theo nguonDon nua.
    // Chuan hoa ve chuoi "dd/MM/yyyy" NGAY TAI DAY (khong giu nguyen Date object) — de:
    //  (1) parseVNDate_ luon nhan dung 1 dinh dang bat ke o goc la Date hay text,
    //  (2) ket qua serialize/deserialize duoc qua JSON.stringify khi cache (Date bi doi
    //      thanh chuoi ISO "T..." se KHONG khop dinh dang parseVNDate_ dang cho, gay sai lech
    //      ngay am tham neu khong chuan hoa truoc).
    // FIX: KHONG dung Utilities.formatDate/Session.getScriptTimeZone() (code truoc do dung) —
    // ca 2 deu phu thuoc cau hinh Time Zone cua du an Apps Script, chinh la nguyen nhan da gay
    // bug "ngay hom truoc lan sang ngay hom sau" tung gap (xem giai thich day du o _vnYmd_ phia
    // tren). Dung _vnYmdParts_ (offset VN +7 co dinh, khong phu thuoc cau hinh du an) de chuyen
    // Date -> "dd/MM/yyyy" AN TOAN TUYET DOI, dung voi moi du an bat ke Time Zone dang de la gi.
    var ngayRaw = r[1];
    var ngayTaoDon = ngayRaw;
    if (Object.prototype.toString.call(ngayRaw) === '[object Date]' && !isNaN(ngayRaw)) {
      var pDon = _vnYmdParts_(ngayRaw);
      if (pDon) ngayTaoDon = String(pDon.d).padStart(2, '0') + '/' + String(pDon.mo).padStart(2, '0') + '/' + pDon.y;
    }
    // Dong thieu ngay -> ke thua ngay cua dong co ngay gan nhat phia tren (neu khong, dateInRange_ se loai no
    // ngay khi co bo loc ngay va doanh thu bi mat am tham).
    if (ngayTaoDon === '' || ngayTaoDon === null || ngayTaoDon === undefined) ngayTaoDon = lastNgayTaoDon;
    else lastNgayTaoDon = ngayTaoDon;
    items.push({ srcRow: firstRow + i, obj: {
      ngayTaoDon:    ngayTaoDon,
      khachHang:     r[3],
      soDienThoai:   r[4],
      nguonDon:      nguonDon,
      theSale:       r[2] ? String(r[2]) : '',   // cot "Thẻ" (C) — danh sach sale tham gia don, tach bang dau phay ','
      trangThai:     r[14] ? String(r[14]).trim() : '', // cot "Trạng thái" (O) — nguon RIENG, doc lap voi trang thai co the lap trong cot "Thẻ"
      sanPham:       r[8] ? String(r[8]) : '',   // tach bang dau phay ','
      maSanPham:     r[9] ? String(r[9]) : '',   // tach bang dau cham phay ';' — KHAC voi sanPham/soLuong
      soLuong:       r[10] ? String(r[10]) : '', // tach bang dau phay ','
      giaTriSauGiam: _normMoney_(r[11]),
      cod:           _normMoney_(r[12]),
      marketer:      r[13] ? String(r[13]).trim() : '',
      ghiChu:        r[DON_COL_GHICHU] ? String(r[DON_COL_GHICHU]) : '', // cot Q — ghi chu don ("Ghép cùng đơn" + ma bo dem)
      maBoDem:       r[DON_COL_MABODEM] ? String(r[DON_COL_MABODEM]).trim() : '', // cot R — ma don co dinh (khoa chot ky hoa hong 7c); '' neu thieu
      tienTraTruoc:  DON_COL_TRATRUOC >= 0 ? _normMoney_(r[DON_COL_TRATRUOC]) : 0,   // hien KHONG co cot tra truoc (DON_COL_TRATRUOC = -1)
      giaNiemYet:    _donListPriceTotal_(r[DON_COL_DONGIA], r[10])   // cot S — tong gia niem yet truoc giam (0 neu khong co/khong doc duoc)
    } });
  }
  return { items: items, lastNgay: lastNgayTaoDon };
}

// ── Doc toan bo sheet don thanh mang object (nguon Bao cao B — Pos): "dữ liệu đơn" (+ sheet 'pos' khi bat POS_SOURCE) ──
// ── NGUON DON TU POS API (Duyen 14/12/2026: "ket noi POS roi thi KHONG up doanh so nua, doc truc tiep tu POS, ghi sheet ten la pos") — B4 ──
// Sheet 'pos' (cung file DT goc, cung bo cuc cot A:T voi "du lieu don") do buoc B3 ghi tu API POS. Cong tac Script Property:
//   POS_SOURCE = '1' → bao cao doc "du lieu don" cho don TRUOC POS_FROM (mac dinh 2026-12-01) + sheet 'pos' cho don TU POS_FROM (de bao cao thang cu khong mat).  Khac '1' / trong → chi doc "du lieu don" NHU CU (mac dinh TAT).
// posRow cua don trong sheet 'pos' = so dong + POS_ROW_OFFSET_ (1.000.000) vi posRow dang lam KHOA DUY NHAT cua don o rat nhieu noi (doi soat, thuong, chia quay...): 2 sheet cung so dong se gop nham don.
var POS_ORDERS_SHEET = 'pos';
var POS_ROW_OFFSET_ = 1000000;

// ── B2: CHUYEN 1 DON POS (JSON API) → 1 DONG sheet 'pos' (bo cuc A:S cua "du lieu don") — Duyen 14/12/2026. THUAN (khong doc/ghi sheet) → test duoc: tools/test-pos-order-row.js ──
// Ket qua khop dung cach _donConvertRows_ doc: [0]STT [1]Ngay [2]The(sale) [3]Khach [4]SDT [5]? [6]? [7]Nguon don [8]San pham(',') [9]Ma SP(';') [10]So luong(',') [11]Gia tri sau giam [12]COD
// [13]Marketer [14]Trang thai [15]? [16]Ghi chu(Q) [17]Ma bo dem(R) [18]Don gia niem yet(S, dang "5550000 ;0 ;0"). Cot 0/5/6/15/17 de TRONG (chua ro nghia/khong co o POS; B3 dien STT; ma bo dem R do he thong khac cap).
// QUYET DINH DANG CHO DUYEN XAC NHAN bang cach so 1 don that voi sheet cu (ghi o HANDOFF/kb 20): (a) "The" = ten cac TAG cua don (mac dinh) — opts.saleFrom='seller' → assigning_seller.name;
// (b) "Nguon don" = order_sources_name; (c) "Gia tri sau giam" = total_price_after_sub_discount TRU phi ship (opts.shipInRevenue=true → giu ca ship).
var POS_STATUS_TEXT_ = { 0: 'Mới', 17: 'Chờ xác nhận', 11: 'Nhập lại hàng', 12: 'Chờ in', 13: 'Đã in', 20: 'Đã mua', 1: 'Đã xác nhận', 8: 'Đóng gói', 9: 'Chờ lấy hàng', 2: 'Đã gửi', 3: 'Đã nhận', 16: 'Đã thu tiền', 4: 'Đang hoàn', 15: 'Hoàn một phần', 5: 'Đã hoàn', 6: 'Hủy đơn', 7: 'Mới xoá' };
var POS_STATUS_DELETED_ = 7;   // don "Moi xoa": khong phai don ban that → posOrderToRow_ danh dau skip (B3 khong ghi)
// Tien API la so nguyen theo don vi luu: order_currency 'VND100' (hoac ket thuc 100) = nhan 100 → chia 100.
function _posMoney_(v, currency) {
  var n = Number(v); if (!isFinite(n)) return 0;
  if (/100$/.test(String(currency || ''))) n = n / 100;
  return Math.round(n);
}
// Gio API la UTC (kb 20) → doi sang gio VN, dang "dd/MM/yyyy HH:mm". Chuoi co mui gio ro (Z/+07:00) thi theo mui gio do.
function _posVnDateTime_(iso) {
  var str = String(iso == null ? '' : iso).trim(); if (!str) return '';
  var m = str.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2}))?/); if (!m) return '';
  var t;
  if (/(?:[zZ]|[+-]\d{2}:?\d{2})$/.test(str)) { t = new Date(str).getTime(); if (isNaN(t)) return ''; }
  else t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  var d = new Date(t + VN_OFFSET_MS), p2 = function(x) { return String(x).padStart(2, '0'); };
  return p2(d.getUTCDate()) + '/' + p2(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear() + ' ' + p2(d.getUTCHours()) + ':' + p2(d.getUTCMinutes());
}
// "Nguon don" day du dang "Nen tang / Ten Page (ID)" (vd "Facebook / Phạm Thu Hiền - Hiền Tour (595079630356410)", "Zalo / ZALO CSKH UP CŨ (1536024054)") — Duyen 2026-12-15.
// NGUYEN NHAN GOC: truoc day chi lay order_sources_name nen don Pos chi ghi "Facebook" (khong biet Page nao) → bao cao B muc 3.2 khong loai duoc page da loai (tinh chung het).
// Ten Page = account_name (du phong page.name / account.name); ID = account (so/chuoi) hoac page_id (du phong page.id / account.id). Khong co Page → giu nguyen order_sources_name nhu cu
// (don quay / go tay: "Quầy Hào Nam", "Fb Phạm Thu Hiền"). Khop dung quy uoc _extractPageIdFromNguonDon_ (ID o cuoi, trong ngoac) va _extractPageNameFromNguonDon_ (sau dau "/").
// ID Page cua don POS + TRUONG API cung cap no (de bao cao chan doan "ID nam o dau"). Thu tu uu tien: account.id → account (so) → page_id → page.id. Chi nhan ID dang so.
function _posNguonIdPick_(o) {
  o = o || {};
  var isObj = function(x) { return x && typeof x === 'object'; };
  var cands = [['account.id', isObj(o.account) ? o.account.id : null], ['account', isObj(o.account) ? null : o.account], ['page_id', o.page_id], ['page.id', isObj(o.page) ? o.page.id : null]];
  for (var i = 0; i < cands.length; i++) {
    var v = cands[i][1]; if (v == null || v === '') continue;
    var s = String(v).trim();
    if (/^\d+$/.test(s)) return { id: s, from: cands[i][0] };
    return { id: '', from: '' };   // truong dau tien co gia tri nhung khong phai so (vd ten) → khong lay ID (giu hanh vi cu)
  }
  return { id: '', from: '' };
}
function _posNguonDon_(o) {
  o = o || {};
  var src = String(o.order_sources_name || '').trim();
  var pick = function(x) { return (x && typeof x === 'object') ? x : null; };
  var acc = pick(o.account), pg = pick(o.page);
  var name = String(o.account_name || (acc && acc.name) || (pg && pg.name) || '').trim();
  var id = _posNguonIdPick_(o).id;
  if (!name && !id) return src;
  var tail = (name || '') + (id ? (name ? ' ' : '') + '(' + id + ')' : '');
  if (name && src && _normTxt_(name) === _normTxt_(src) && !id) return src;
  return src ? src + ' / ' + tail : tail;
}
function posOrderToRow_(o, opts) {
  opts = opts || {}; o = o || {};
  var cur = o.order_currency, items = Array.isArray(o.items) ? o.items : [];
  var clean = function(x, sep) { return String(x == null ? '' : x).replace(sep, ' ').replace(/\s+/g, ' ').trim(); };   // dau phay/cham phay trong ten lam LECH so luong khi tach → thay bang khoang trang
  var names = [], codes = [], qtys = [], prices = [];
  items.forEach(function(it) {
    var vi = (it && it.variation_info) || {};
    names.push(clean(vi.name, /,/g));
    codes.push(clean(vi.product_display_id || vi.display_id, /;/g));
    qtys.push(String(Number(it && it.quantity) || 0));
    prices.push(String(_posMoney_(vi.retail_price, cur)));
  });
  var sale;
  if (opts.saleFrom === 'seller') sale = String((o.assigning_seller && o.assigning_seller.name) || '').trim();
  else sale = (Array.isArray(o.tags) ? o.tags : []).map(function(t) { return String((t && t.name) || '').trim(); }).filter(Boolean).join(', ');
  var after, hasAfter = o.total_price_after_sub_discount != null;
  after = _posMoney_(hasAfter ? o.total_price_after_sub_discount : (Number(o.total_price) || 0) - (Number(o.total_discount) || 0), cur);
  if (hasAfter && !opts.shipInRevenue) after = Math.max(0, after - _posMoney_(o.shipping_fee, cur));
  var st = Number(o.status);
  var stText = POS_STATUS_TEXT_.hasOwnProperty(st) ? POS_STATUS_TEXT_[st] : String(o.status_name || (o.status == null ? '' : 'Trạng thái ' + o.status));
  var mk = o.marketer; mk = (mk && typeof mk === 'object') ? mk.name : mk;
  var sh = o.shipping_address || {}, cu = o.customer || {};
  var row = [
    '',                                                                                  // A STT (B3 dien)
    _posVnDateTime_(o.inserted_at),                                                      // B Ngay tao don (gio VN)
    sale,                                                                                // C The (sale)
    String(o.bill_full_name || sh.full_name || cu.name || '').trim(),                    // D Khach hang
    String(o.bill_phone_number || sh.phone_number || (cu.phone_numbers && cu.phone_numbers[0]) || '').trim(),   // E SDT
    '', '',                                                                              // F, G chua ro
    _posNguonDon_(o),                                                                    // H Nguon don (day du "Nen tang / Ten Page (ID)" neu API co account)
    names.join(', '),                                                                    // I San pham
    codes.join('; '),                                                                    // J Ma san pham
    qtys.join(', '),                                                                     // K So luong
    after,                                                                               // L Gia tri sau giam
    _posMoney_(o.cod, cur),                                                              // M COD
    String(mk || '').trim(),                                                             // N Marketer
    stText,                                                                              // O Trang thai
    '',                                                                                  // P chua ro
    String(o.note || ''),                                                                // Q Ghi chu don
    '',                                                                                  // R Ma bo dem (khong lay tu POS)
    prices.join(' ;'),                                                                   // S Don gia niem yet tung SP
    '',                                                                                  // T Ma don POS (dien o posSyncPlan_)
    String((o.partner && o.partner.extend_code) || '').trim(),                           // U Ma van don (EMS/GHTK/...)
    String((o.partner && o.partner.partner_name) || '').trim()                           // V Don vi van chuyen
  ];
  return { row: row, skip: st === POS_STATUS_DELETED_, id: String(o.id || ''), systemId: o.system_id == null ? '' : o.system_id, status: st };
}
// Nhieu don → mang dong (bo don "moi xoa"). Giu thu tu.
function posOrdersToRows_(orders, opts) {
  var out = [];
  (orders || []).forEach(function(o) { var r = posOrderToRow_(o, opts); if (!r.skip) out.push(r.row); });
  return out;
}

// ── B3a: KE HOACH GHI sheet 'pos' (HAM THUAN, khong doc/ghi sheet) — Duyen 14/12/2026. Test: tools/test-pos-sync-plan.js ──
// sheetRows = cac dong HIEN CO cua sheet 'pos' (A:T, bo dong tieu de; phan tu 0 = dong so 2). Cot T (chi so 19) = MA DON POS (order.id, vd "M49578") = KHOA UPSERT.
// Cot T nam NGOAI vung doc cua bao cao (A:S) nen khong anh huong bao cao. orders = mang don API. Tra:
//  { appends: [dong 20 cot moi, da gan STT cot A], updates: [{ rowNo (so dong THAT, 1-based), row (20 cot day du) }], unchanged, cancelled: [rowNo da dat "Huy don"], skippedDeleted, noId, dupSheetIds, dupOrders }
// QUY TAC: (1) don da co (theo cot T) → chi GHI cot B..Q va S khi GIA TRI DOI (so khop sau khi chuan hoa chuoi); KHONG BAO GIO dung toi cot A (STT) va cot R (ma bo dem) → chay lai nhieu lan khong doi gi.
// (2) don moi → noi cuoi, STT = (STT lon nhat dang co) + 1, sap theo gio tao tang dan. (3) don "Moi xoa" (status 7): chua co trong sheet thi BO QUA; da co thi dat cot O = "Hủy đơn" (KHONG xoa dong — posRow la khoa duy nhat o nhieu noi, xoa dong lam lech).
// (4) cung 1 don xuat hien 2 lan trong ket qua API (du lieu doi giua cac trang) → lay ban co updated_at moi hon.
var POS_COL_ORDERID_ = 19;     // cot T
var POS_SHEET_BASE_WIDTH_ = 20;   // A:T — phan cu (cac ham doc khac nhu ma boc tham chi can den T)
var POS_SHEET_WIDTH_ = 22;     // A:V — them U = Ma van don (partner.extend_code), V = Don vi van chuyen (partner.partner_name) — Duyen 19/12/2026
function _posCellKey_(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
function posSyncPlan_(sheetRows, orders, opts) {
  sheetRows = sheetRows || []; orders = orders || [];
  var out = { appends: [], updates: [], unchanged: 0, cancelled: [], skippedDeleted: 0, noId: 0, dupSheetIds: 0, dupOrders: 0 };
  var idRow = {}, maxStt = 0;
  for (var i = 0; i < sheetRows.length; i++) {
    var r = sheetRows[i] || [], id = _posCellKey_(r[POS_COL_ORDERID_]), stt = Number(r[0]);
    if (isFinite(stt) && stt > maxStt && r[0] !== '' && r[0] != null) maxStt = stt;
    if (!id) continue;
    if (idRow.hasOwnProperty(id)) { out.dupSheetIds++; continue; }   // trung trong sheet: giu dong DAU
    idRow[id] = i;
  }
  // gop trung trong ket qua API (giu ban moi hon theo updated_at; bang nhau → ban sau)
  var byId = {}, order = [];
  orders.forEach(function(o) {
    var id = _posCellKey_(o && o.id);
    if (!id) { out.noId++; return; }
    if (byId.hasOwnProperty(id)) { out.dupOrders++; if (String(o.updated_at || '') >= String(byId[id].updated_at || '')) byId[id] = o; return; }
    byId[id] = o; order.push(id);
  });
  var list = order.map(function(id) { return byId[id]; });
  list.sort(function(a, b) { var x = String(a.inserted_at || ''), y = String(b.inserted_at || ''); return x < y ? -1 : x > y ? 1 : 0; });   // on dinh: bang nhau giu thu tu API
  var CMP = []; for (var c = 1; c <= 16; c++) CMP.push(c); CMP.push(18); CMP.push(20); CMP.push(21);   // cot so sanh: B..Q, S, U, V (khong A, R, T)
  list.forEach(function(o) {
    var conv = posOrderToRow_(o, opts), id = conv.id;
    var at = idRow.hasOwnProperty(id) ? idRow[id] : -1;
    if (conv.skip) {   // "Moi xoa"
      if (at < 0) { out.skippedDeleted++; return; }
      var old0 = sheetRows[at].slice(); while (old0.length < POS_SHEET_WIDTH_) old0.push('');
      if (_posCellKey_(old0[14]) === POS_STATUS_TEXT_[6]) { out.unchanged++; return; }
      old0[14] = POS_STATUS_TEXT_[6]; out.updates.push({ rowNo: at + 2, row: old0 }); out.cancelled.push(at + 2); return;
    }
    var nr = conv.row.slice(); nr[POS_COL_ORDERID_] = id;
    if (at < 0) { nr[0] = ++maxStt; out.appends.push(nr); idRow[id] = sheetRows.length + out.appends.length - 1; return; }
    var old = sheetRows[at].slice(); while (old.length < POS_SHEET_WIDTH_) old.push('');
    var diff = false;
    CMP.forEach(function(k) { if (_posCellKey_(old[k]) !== _posCellKey_(nr[k])) diff = true; });
    if (!diff) { out.unchanged++; return; }
    var merged = nr.slice(); merged[0] = old[0]; merged[17] = old[17];   // giu STT + ma bo dem
    out.updates.push({ rowNo: at + 2, row: merged });
  });
  return out;
}

// ── B3b: DOC DON TU API POS (phan trang, thu lai 429/5xx) + GHI SHEET 'pos' — Duyen 14/12/2026. Test: tools/test-pos-sync-io.js ──
// Mac dinh DRY-RUN (chi bao so lieu, KHONG ghi). Ghi that khi dryRun === false. Khong dong toi sheet "du lieu don".
// Cua so thoi gian dung updateStatus=updated_at (don doi trang thai/huy/hoan sau nay cung duoc keo ve). Don tao TRUOC POS_FROM (mac dinh 2026-12-01) bi bo (thuoc ve sheet "du lieu don" cu).
var POS_ORDERS_PAGE_SIZE_ = 100;      // page_size: tai lieu khuyen dung lon; neu API tu choi thi giam o day
var POS_SYNC_MAX_MS_ = 240000;        // toi da ~4 phut doc API / lan (GAS gioi han 6 phut); chua het → partial + nextPage
var POS_SYNC_MAX_UPDATES_ = 400;      // toi da so dong CAP NHAT ghi / lan (moi dong 1 lenh setValues)
var POS_SYNC_OVERLAP_SEC_ = 600;      // lan chay dinh ky lui lai 10 phut de khong lo don sat moc
var POS_SHEET_HEADERS_ = ['STT', 'Ngày tạo đơn', 'Thẻ', 'Khách hàng', 'SĐT', '', '', 'Nguồn đơn', 'Sản phẩm', 'Mã sản phẩm', 'Số lượng', 'Giá trị sau giảm giá', 'COD', 'Marketer', 'Trạng thái', '', 'Ghi chú đơn', 'Mã bộ đếm', 'Đơn giá', 'Mã đơn POS', 'Mã vận đơn', 'Đơn vị vận chuyển'];
// GET co thu lai: 429 / 5xx → cho 1-2-4-8 giay (toi da 4 lan thu lai). Loi khac → nem loi (_posApiJson_). sleepFn de test.
function _posGetJsonRetry_(url, sleepFn) {
  var sleep = sleepFn || function(ms) { Utilities.sleep(ms); };
  for (var attempt = 0; ; attempt++) {
    var resp = UrlFetchApp.fetch(url, { muteHttpExceptions: true }), code = resp.getResponseCode();
    if ((code === 429 || code >= 500) && attempt < 4) { sleep(1000 << attempt); continue; }
    if (code === 429 || code >= 500) throw new Error('POS API tra ma ' + code + ' sau ' + (attempt + 1) + ' lan thu');
    return _posApiJson_(resp);
  }
}
// Doc don theo cua so [startEpoch, endEpoch] (giay) tu trang opts.page (mac dinh 1). Tra { orders, total, totalPages, pages, partial, nextPage }.
function posFetchOrders_(key, shopId, startEpoch, endEpoch, opts) {
  opts = opts || {};
  var clock = opts.clock || function() { return Date.now(); }, t0 = clock(), maxMs = opts.maxMs || POS_SYNC_MAX_MS_;
  var size = opts.pageSize || POS_ORDERS_PAGE_SIZE_, page = Math.max(1, Number(opts.page) || 1), orders = [], total = null, totalPages = null, pages = 0;
  var base = POS_API_BASE_ + '/shops/' + encodeURIComponent(shopId) + '/orders?api_key=' + encodeURIComponent(key) + '&updateStatus=updated_at&startDateTime=' + startEpoch + '&endDateTime=' + endEpoch + '&page_size=' + size + (opts.includeRemoved === false ? '' : '&include_removed=1');
  for (;;) {
    var d = _posGetJsonRetry_(base + '&page_number=' + page, opts.sleep), list = (d && (d.data || d.orders)) || [];
    pages++;
    if (d && d.total_entries != null) total = d.total_entries;
    if (d && d.total_pages != null) totalPages = d.total_pages;
    for (var i = 0; i < list.length; i++) orders.push(list[i]);
    var more = totalPages != null ? page < totalPages : list.length >= size;
    if (!list.length || !more) return { orders: orders, total: total, totalPages: totalPages, pages: pages, partial: false, nextPage: 0 };
    page++;
    if (clock() - t0 > maxMs) return { orders: orders, total: total, totalPages: totalPages, pages: pages, partial: true, nextPage: page };
  }
}
function _posOrderYmd_(o) {   // ngay tao don theo gio VN 'yyyy-MM-dd' ('' neu khong doc duoc)
  var m = String(_posVnDateTime_(o && o.inserted_at)).match(/^(\d{2})\/(\d{2})\/(\d{4})/);
  return m ? m[3] + '-' + m[2] + '-' + m[1] : '';
}
function _posEnsureSheet_(ss) {
  var sh = ss.getSheetByName(POS_ORDERS_SHEET);
  if (!sh) { sh = ss.insertSheet(POS_ORDERS_SHEET); sh.getRange(1, 1, 1, POS_SHEET_WIDTH_).setValues([POS_SHEET_HEADERS_]); return sh; }
  if (sh.getMaxColumns() < POS_SHEET_WIDTH_) sh.insertColumnsAfter(sh.getMaxColumns(), POS_SHEET_WIDTH_ - sh.getMaxColumns());
  for (var hc = POS_SHEET_BASE_WIDTH_; hc <= POS_SHEET_WIDTH_; hc++) if (!String(sh.getRange(1, hc).getValue() || '').trim()) sh.getRange(1, hc).setValue(POS_SHEET_HEADERS_[hc - 1]);   // dien tieu de cot T..V neu thieu
  return sh;
}
// Cot van ban (B..K, N..T) dat dinh dang '@' TRUOC khi ghi: SDT khong mat so 0, ngay "dd/MM/yyyy HH:mm" khong bi Sheets doi thanh Date. A, L, M giu so.
function _posFmtTextCols_(sh, row, n) { sh.getRange(row, 2, n, 10).setNumberFormat('@'); sh.getRange(row, 14, n, 9).setNumberFormat('@'); }
function _posSyncCore_(o) {   // o: { dryRun, from, to, page, includeRemoved, clock, sleep, maxMs, pageSize }. Khong kiem quyen (ham goi phai kiem).
  var pr = PropertiesService.getScriptProperties(), key = String(pr.getProperty('POS_API_KEY') || '').trim();
  if (!key) return { ok: false, error: 'Chua cai API key POS.' };
  var dry = o.dryRun !== false, cfg = _posSourceCfg_();
  var shop = _posShop_(key, String(pr.getProperty('POS_SHOP_ID') || '').trim());
  var nowSec = Math.floor((o.clock ? o.clock() : Date.now()) / 1000), startSec, endSec, mode;
  if (o.from) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(o.from)) || (o.to && !/^\d{4}-\d{2}-\d{2}$/.test(String(o.to)))) return { ok: false, error: 'Ngay phai dang yyyy-MM-dd.' };
    startSec = Math.floor(new Date(o.from + 'T00:00:00+07:00').getTime() / 1000); endSec = Math.floor(new Date((o.to || o.from) + 'T23:59:59+07:00').getTime() / 1000); mode = 'tay';
  } else {
    var last = Number(pr.getProperty('POS_SYNC_LAST'));
    startSec = (isFinite(last) && last > 0) ? Math.max(0, last - POS_SYNC_OVERLAP_SEC_) : Math.floor(new Date(cfg.from + 'T00:00:00+07:00').getTime() / 1000);
    endSec = nowSec; mode = (isFinite(last) && last > 0) ? 'dinh ky' : 'lan dau';
  }
  var got = posFetchOrders_(key, shop.id, startSec, endSec, { page: o.page, includeRemoved: o.includeRemoved, clock: o.clock, sleep: o.sleep, maxMs: o.maxMs, pageSize: o.pageSize });
  var fromNum = Number(cfg.from.replace(/-/g, '')), beforeFrom = 0;
  var orders = got.orders.filter(function(x) { var y = _posOrderYmd_(x); if (y && Number(y.replace(/-/g, '')) < fromNum) { beforeFrom++; return false; } return true; });
  var ss = getDTSS_(), sh = dry ? ss.getSheetByName(POS_ORDERS_SHEET) : _posEnsureSheet_(ss);
  var rows = [];
  if (sh && sh.getLastRow() >= 2) rows = sh.getRange(2, 1, sh.getLastRow() - 1, POS_SHEET_WIDTH_).getValues();
  var plan = posSyncPlan_(rows, orders, {});
  var nguonDoi = 0; plan.updates.forEach(function(u) { var old = rows[u.rowNo - 2]; if (old && String(old[7]) !== String(u.row[7])) nguonDoi++; });   // so don se DOI cot H "Nguon don" (cot 8)
  var res = { ok: true, dryRun: dry, mode: mode, shop: shop.name, window: { from: new Date(startSec * 1000).toISOString(), to: new Date(endSec * 1000).toISOString() },
    fetched: got.orders.length, total: got.total, pages: got.pages, partial: got.partial, nextPage: got.nextPage, beforeFrom: beforeFrom,
    plan: { nguonDoi: nguonDoi, append: plan.appends.length, update: plan.updates.length, unchanged: plan.unchanged, cancelled: plan.cancelled.length, skippedDeleted: plan.skippedDeleted, noId: plan.noId, dupOrders: plan.dupOrders, dupSheetIds: plan.dupSheetIds },
    nguonId: _posNguonIdReport_(orders),   // ID Page nam o dau (theo tung nguon) — xem _posNguonIdReport_
    sample: plan.appends.slice(0, 3).map(function(r) { var c = r.slice(); c[3] = _posMaskStr_('name', c[3]); c[4] = _posMaskStr_('phone', c[4]); c[16] = ''; return c; }) };
  if (dry) return res;
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, error: 'Dang co thao tac ghi khac, thu lai sau it phut.' };
  try {
    var written = 0, deferred = 0, ups = plan.updates.slice(0, POS_SYNC_MAX_UPDATES_);
    deferred = plan.updates.length - ups.length;
    ups.forEach(function(u) { _posFmtTextCols_(sh, u.rowNo, 1); sh.getRange(u.rowNo, 1, 1, POS_SHEET_WIDTH_).setValues([u.row]); written++; });
    if (plan.appends.length) {
      var start = Math.max(sh.getLastRow(), 1) + 1;
      if (sh.getMaxRows() < start + plan.appends.length - 1) sh.insertRowsAfter(sh.getMaxRows(), start + plan.appends.length - 1 - sh.getMaxRows());
      _posFmtTextCols_(sh, start, plan.appends.length);
      sh.getRange(start, 1, plan.appends.length, POS_SHEET_WIDTH_).setValues(plan.appends);
    }
    res.written = { updated: written, appended: plan.appends.length, deferred: deferred };
    if (written || plan.appends.length) { try { CacheService.getScriptCache().removeAll(['donChiTiet_v4_n', 'don_phones_v6_n', 'don_daily_v1_n']); sbBlobDrop_('donPhones'); } catch (ec) {} }
    if (mode !== 'tay' && !got.partial && !deferred) pr.setProperty('POS_SYNC_LAST', String(endSec));   // chi tien moc khi DA XONG het cua so
  } finally { lock.releaseLock(); }
  return res;
}
// Action admin (POST posOrdersSync {token, dryRun?:false, from?, to?, page?}). Mac dinh dryRun.
function posSyncOrders_(data) {
  var a = _posKeyAdmin_(data); if (a.err) return a.err;
  try { return jsonOut_(_posSyncCore_({ dryRun: data.dryRun === false ? false : true, from: data.from ? String(data.from).slice(0, 10) : '', to: data.to ? String(data.to).slice(0, 10) : '', page: data.page, includeRemoved: data.includeRemoved })); }
  catch (err) { return jsonOut_({ ok: false, error: _posApiClean_(err && err.message || err) }); }
}
// Chay tay trong Apps Script Editor (hoac gan trigger dinh ky — B3c): dong bo thang, ghi log ket qua. Khong tra key.
function posDongBoDon() {
  try { var r = _posSyncCore_({ dryRun: false }); Logger.log(JSON.stringify(r)); return r; }
  catch (err) { var m = _posApiClean_(err && err.message || err); Logger.log('posDongBoDon loi: ' + m); return { ok: false, error: m }; }
}
// ===== B3c: TU DONG DONG BO DON POS (trigger dinh ky) + nut bam o muc "Ket noi POS" =====
// Trigger goi posDongBoTick_ moi POS_SYNC_TICK_MINUTES_ phut → _posSyncCore_ (dinh ky: tu POS_SYNC_LAST − 10 phut; lan dau: tu POS_FROM). Idempotent (chay lap khong doi gi) nen an toan khi 2 lan chay cham nhau.
// KHONG nem loi ra ngoai (trigger loi lien tuc bi Google gui mail canh bao); ket qua ghi vao Script Property POS_SYNC_TICK de man hinh hien "lan chay gan nhat".
var POS_SYNC_TICK_MINUTES_ = 10;
var POS_SYNC_TICK_MAX_MS_ = 200000;   // trigger toi da 6 phut: chua ~3 phut doc API, phan con lai de ghi sheet
function _posDongBoTickRun_(o) {
  o = o || {};
  var pr = PropertiesService.getScriptProperties(), t0 = (o.clock ? o.clock() : Date.now()), log = { t: new Date(t0).toISOString() };
  try {
    // VA DON CU (1 lan): don cu nam NGOAI cua so dinh ky nen cot H 'Nguon don' cu ("Facebook", chua co "(ID)") khong bao gio duoc sua → bao cao 3.2 khong loai duoc page theo ID.
    // Chua xong thi moi tick quet lai tu POS_FROM → hom nay (idempotent, toi da POS_SYNC_MAX_UPDATES_ cap nhat/lan) cho toi khi het 'hoan' (deferred) roi danh dau xong; toi da 12 lan de khong lap vo han.
    var bfDone = String(pr.getProperty('POS_BACKFILL_NGUON') || ''), bfTry = Number(pr.getProperty('POS_BACKFILL_TRY')) || 0, bf = (bfDone !== 'done' && bfTry < 12 && Number(pr.getProperty('POS_SYNC_LAST')) > 0);   // chua tung dong bo (khong co moc) → lan dau da quet tu POS_FROM, khong co don cu de va
    var cfgBf = _posSourceCfg_(), todayVN = new Date(t0 + 7 * 3600000).toISOString().slice(0, 10);
    var r = _posSyncCore_(bf ? { dryRun: false, from: cfgBf.from, to: todayVN, maxMs: POS_SYNC_TICK_MAX_MS_, clock: o.clock, sleep: o.sleep } : { dryRun: false, maxMs: POS_SYNC_TICK_MAX_MS_, clock: o.clock, sleep: o.sleep });
    if (bf) {
      log.backfill = true;
      if (r.ok) { try { pr.setProperty('POS_BACKFILL_TRY', String(bfTry + 1)); if (!r.partial && !(r.written && r.written.deferred)) { pr.setProperty('POS_BACKFILL_NGUON', 'done'); log.backfillDone = true; } } catch (eb) {} }
    }
    log.ok = !!r.ok;
    if (r.ok) { log.mode = r.mode; log.fetched = r.fetched; log.partial = !!r.partial; log.appended = r.written ? r.written.appended : 0; log.updated = r.written ? r.written.updated : 0; }
    else { log.error = String(r.error || '').slice(0, 200); log.busy = /thao tac ghi khac/.test(log.error); }
  } catch (err) { log.ok = false; log.error = String(_posApiClean_(err && err.message || err)).slice(0, 200); }
  // MA BOC THAM B3b: kich hoat ma theo don POS vua dong bo. CHI chay khi dong bo tron ven (ok va khong partial) — don chua ve het ma khop thieu thi ma het han bi huy oan. Loi o day KHONG duoc lam hong tick POS.
  if (log.ok && !log.partial) {
    try { var lk = luckyActivateRun_({ clock: o.clock }); log.lucky = { ok: !!lk.ok, changed: lk.changed || 0 }; if (lk.skipped) log.lucky.skipped = lk.skipped; if (lk.busy) log.lucky.busy = true; if (lk.error) log.lucky.error = String(lk.error).slice(0, 100); }
    catch (eLk) { log.lucky = { ok: false, error: String(eLk && eLk.message || eLk).slice(0, 100) }; }
  }
  log.ms = (o.clock ? o.clock() : Date.now()) - t0;
  try { pr.setProperty('POS_SYNC_TICK', JSON.stringify(log)); } catch (e) {}
  return log;
}
function posDongBoTick_() { return _posDongBoTickRun_({}); }   // ham trigger goi (khong nhan tham so tu event)
function installPosSyncTrigger_() {
  var ex = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'posDongBoTick_'; });
  if (ex.length) return 'Trigger "posDongBoTick_" da ton tai (' + ex.length + '), khong tao them.';
  ScriptApp.newTrigger('posDongBoTick_').timeBased().everyMinutes(POS_SYNC_TICK_MINUTES_).create();
  return 'Da tao trigger posDongBoTick_ chay moi ' + POS_SYNC_TICK_MINUTES_ + ' phut.';
}
function removePosSyncTrigger_() {
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'posDongBoTick_') { ScriptApp.deleteTrigger(t); n++; } });
  return 'Da go ' + n + ' trigger posDongBoTick_.';
}
function posSyncCaiTrigger() { Logger.log(installPosSyncTrigger_()); }   // chay tay trong Apps Script Editor (du phong neu nut tren web bao thieu quyen)
function posSyncGoTrigger() { Logger.log(removePosSyncTrigger_()); }
function _posVnText_(sec) { if (!(sec > 0)) return ''; var d = new Date(sec * 1000 + 7 * 3600000).toISOString(); return d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) + ' ' + d.slice(11, 16); }
// Trang thai cho man hinh (khong chua key): trigger co dang bat, moc dong bo, lan chay gan nhat, cong tac POS_SOURCE, so dong sheet pos.
function posSyncStatusInfo_() {
  var pr = PropertiesService.getScriptProperties(), cfg = _posSourceCfg_(), n = -1, trigErr = '';
  try { n = ScriptApp.getProjectTriggers().filter(function (t) { return t.getHandlerFunction() === 'posDongBoTick_'; }).length; } catch (e) { trigErr = 'Khong doc duoc danh sach trigger tu web.'; }
  var last = Number(pr.getProperty('POS_SYNC_LAST')), tick = null, rows = 0;
  try { tick = JSON.parse(pr.getProperty('POS_SYNC_TICK') || 'null'); } catch (e2) {}
  try { var sh = getDTSS_().getSheetByName(POS_ORDERS_SHEET); rows = sh ? Math.max(0, sh.getLastRow() - 1) : 0; } catch (e3) {}
  return { ok: true, configured: !!String(pr.getProperty('POS_API_KEY') || '').trim(), trigger: n > 0, triggerKnown: n >= 0, triggerError: trigErr, everyMinutes: POS_SYNC_TICK_MINUTES_,
    last: last > 0 ? last : 0, lastVN: _posVnText_(last), tick: tick, sourceOn: cfg.on, from: cfg.from, rows: rows };
}
// Action admin (POST posSyncStatus {token}) va (POST posSyncTrigger {token, on:true|false}).
function posSyncStatus_(data) {
  var a = _posKeyAdmin_(data); if (a.err) return a.err;
  try { return jsonOut_(posSyncStatusInfo_()); } catch (err) { return jsonOut_({ ok: false, error: _posApiClean_(err && err.message || err) }); }
}
function posSyncTrigger_(data) {
  var a = _posKeyAdmin_(data); if (a.err) return a.err;
  var msg = '';
  try { msg = data.on === true ? installPosSyncTrigger_() : removePosSyncTrigger_(); }
  catch (err) { return jsonOut_({ ok: false, error: 'Khong bat/tat duoc trigger tu web (thieu quyen Apps Script). Mo Apps Script Editor, chon ham ' + (data.on === true ? 'posSyncCaiTrigger' : 'posSyncGoTrigger') + ' roi bam Run.' }); }
  var st = posSyncStatusInfo_(); st.message = msg; return jsonOut_(st);
}
// ── CONG TAC ADMIN: BAO CAO DOC DON TU SHEET 'pos' (POS API) — Duyen 14/12/2026: "bao cao B pos da API roi thi lay truc tiep tu sheet ghi pos API" ──
// Truoc day phai tu vao Script Properties de dat POS_SOURCE=1. Nay bat/tat ngay tren web (POST posSourceSet {token, on:true|false, from?:'yyyy-MM-dd'}).
// CHOT AN TOAN: chi cho BAT khi sheet 'pos' DA CO don (rong → tu choi, tranh bao cao mat doanh thu tu POS_FROM). TAT = xoa POS_SOURCE → bao cao ve nguon cu NHU CU. Cache don tu doi theo cong tac (donChiTiet_v4_mode).
function posSourceSet_(data) {
  var a = _posKeyAdmin_(data); if (a.err) return a.err;
  try {
    var pr = PropertiesService.getScriptProperties(), msg;
    if (data && data.on === true) {
      var rows = posSyncStatusInfo_().rows;
      if (!(rows > 0)) return jsonOut_({ ok: false, error: 'Sheet "pos" chua co don nao — bam "Ghi vao sheet pos" (hoac bat tu dong bo) truoc, roi moi bat.' });
      pr.setProperty('POS_SOURCE', '1');
      if (data.from != null && /^\d{4}-\d{2}-\d{2}$/.test(String(data.from))) pr.setProperty('POS_FROM', String(data.from));
      msg = 'Da BAT: bao cao doc don tu sheet pos (tu ' + _posSourceCfg_().from + ').';
    } else { pr.deleteProperty('POS_SOURCE'); msg = 'Da TAT: bao cao doc don nhu cu (sheet "du lieu don").'; }
    var swap = _posSourceAfterSwitch_({});   // B5-2b: xoa them don_products_v1 / srptOptions_v3 + huy/dang lai ban sao donPhones (truoc day nut web chi doi cong tac)
    var st = posSyncStatusInfo_(); st.message = msg; st.cache = swap.cache; st.blob = swap.blob; return jsonOut_(st);
  } catch (err) { return jsonOut_({ ok: false, error: _posApiClean_(err && err.message || err) }); }
}
// ── DANH SACH DON GIONG POS (Duyen 14/12/2026) — doc THANG API POS theo trang, KHONG ghi/doc sheet. Action admin POST posOrdersList. Test: tools/test-pos-orders-list.js ──
var POS_LIST_PAGE_SIZE_ = 30;
var POS_LIST_SORTS_ = ['inserted_at_desc', 'inserted_at_asc', 'last_updated_order_desc', 'order_valuation_desc', 'order_valuation_asc'];
// Ghep query (THUAN). data: { page, pageSize, from, to (yyyy-MM-dd gio VN), status (so), search, sort }. Tra { query, page, size } hoac { error }.
function _posListQuery_(data) {
  data = data || {};
  var page = Math.max(1, Math.floor(Number(data.page)) || 1);
  var size = Math.min(100, Math.max(10, Math.floor(Number(data.pageSize)) || POS_LIST_PAGE_SIZE_));
  var sort = POS_LIST_SORTS_.indexOf(String(data.sort)) >= 0 ? String(data.sort) : POS_LIST_SORTS_[0];
  var q = ['page_size=' + size, 'page_number=' + page, 'option_sort=' + sort];
  var from = String(data.from || ''), to = String(data.to || ''), re = /^\d{4}-\d{2}-\d{2}$/;
  if (from || to) {
    if ((from && !re.test(from)) || (to && !re.test(to))) return { error: 'Ngay phai dang yyyy-MM-dd.' };
    var a = Math.floor(new Date((from || to) + 'T00:00:00+07:00').getTime() / 1000), b = Math.floor(new Date((to || from) + 'T23:59:59+07:00').getTime() / 1000);
    if (!(b >= a)) return { error: 'Khoang ngay khong hop le.' };
    q.push('updateStatus=inserted_at', 'startDateTime=' + a, 'endDateTime=' + b);   // loc thoi gian chi co tac dung khi kem updateStatus
  }
  var st = data.status;
  if (st !== '' && st != null) {
    if (!POS_STATUS_TEXT_.hasOwnProperty(Number(st))) return { error: 'Trang thai khong hop le.' };
    q.push('filter_status[]=' + Number(st));
  }
  var search = String(data.search || '').trim().slice(0, 80);
  if (search) q.push('search=' + encodeURIComponent(search));
  return { query: q.join('&'), page: page, size: size };
}
// 1 don API → ban gon cho web (THUAN).
function _posListItem_(o) {
  o = o || {};
  var cur = o.order_currency, m = function (v) { return _posMoney_(v, cur); };
  var nm = function (x) { return String((x && typeof x === 'object' ? x.name : x) || '').trim(); };
  var sh = o.shipping_address || {}, cu = o.customer || {}, pt = o.partner || {}, st = Number(o.status);
  return {
    id: String(o.id == null ? '' : o.id),
    created: _posVnDateTime_(o.inserted_at),
    updated: _posVnDateTime_(o.updated_at),
    status: st,
    statusText: POS_STATUS_TEXT_.hasOwnProperty(st) ? POS_STATUS_TEXT_[st] : String(o.status_name || ''),
    name: String(o.bill_full_name || sh.full_name || cu.name || '').trim(),
    phone: String(o.bill_phone_number || sh.phone_number || (cu.phone_numbers && cu.phone_numbers[0]) || '').trim(),
    address: String(sh.full_address || '').trim(),
    items: (Array.isArray(o.items) ? o.items : []).map(function (it) {
      var v = (it && it.variation_info) || {};
      return { name: nm(v), code: String(v.product_display_id || v.display_id || ''), qty: Number(it && it.quantity) || 0, price: m(v.retail_price), gift: !!(it && it.is_bonus_product) };
    }),
    total: m(o.total_price), discount: m(o.total_discount), ship: m(o.shipping_fee),
    due: m(o.total_price_after_sub_discount != null ? o.total_price_after_sub_discount : (Number(o.total_price) || 0) - (Number(o.total_discount) || 0)),
    cod: m(o.cod), prepaid: m((Number(o.cash) || 0) + (Number(o.transfer_money) || 0)),
    source: nm(o.order_sources_name),
    tags: (Array.isArray(o.tags) ? o.tags : []).map(nm).filter(Boolean),
    seller: nm(o.assigning_seller), care: nm(o.assigning_care), creator: nm(o.creator), marketer: nm(o.marketer),
    note: String(o.note || ''), notePrint: String(o.note_print || ''),
    carrier: nm(pt.partner_name), tracking: String(pt.extend_code || ''), shipStatus: String(pt.partner_status || '')
  };
}
function _posListCore_(data, o) {   // o: { sleep } — khong kiem quyen (ham goi phai kiem)
  var pr = PropertiesService.getScriptProperties(), key = String(pr.getProperty('POS_API_KEY') || '').trim();
  if (!key) return { ok: false, error: 'Chua cai API key POS.' };
  var lq = _posListQuery_(data);
  if (lq.error) return { ok: false, error: lq.error };
  var shop = _posShop_(key, String(pr.getProperty('POS_SHOP_ID') || '').trim());
  var d = _posGetJsonRetry_(POS_API_BASE_ + '/shops/' + encodeURIComponent(shop.id) + '/orders?api_key=' + encodeURIComponent(key) + '&' + lq.query, o && o.sleep);
  var list = (d && (d.data || d.orders)) || [];
  return { ok: true, shop: shop.name, page: lq.page, pageSize: lq.size, total: d && d.total_entries != null ? Number(d.total_entries) : list.length, totalPages: d && d.total_pages != null ? Number(d.total_pages) : 1, orders: list.map(_posListItem_) };
}
function posOrdersList_(data) {
  var a = _posAdminOnly_(data); if (a.err) return a.err;   // co SDT/dia chi khach → chi admin (moi admin; KHONG gioi han duyenht — chi muc API key moi gioi han)
  try { return jsonOut_(_posListCore_(data, {})); }
  catch (err) { return jsonOut_({ ok: false, error: _posApiClean_(err && err.message || err) }); }
}
// Chuoi che do nguon don ('' = TAT; 'pos:<POS_FROM>' = BAT) — gan vao cac cache doc lai tu readDonChiTiet_ de DOI CONG TAC co hieu luc NGAY (khong cho het han cache).
function _posModeStr_() { var c = _posSourceCfg_(); return c.on ? ('pos:' + c.from) : ''; }
function _cacheModeOk_(key, mode) { var cm = ''; try { cm = CacheService.getScriptCache().get(key + '_mode') || ''; } catch (e) {} return cm === mode; }
function _cacheModePut_(key, mode) { try { CacheService.getScriptCache().put(key + '_mode', mode, DON_CACHE_TTL_); } catch (e) {} }
function _posSourceCfg_() {
  // Doc cau hinh LOI (Script Properties hong/khong co) → TAT (nhu cu), tuyet doi khong lam hong bao cao.
  try {
    var pr = PropertiesService.getScriptProperties();
    var on = String(pr.getProperty('POS_SOURCE') || '').trim() === '1';
    var from = String(pr.getProperty('POS_FROM') || '').trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) from = '2026-12-01';
    return { on: on, from: from };
  } catch (e) { return { on: false, from: '2026-12-01' }; }
}
// ── BAT / TAT nguon don POS an toan (chay tay trong Apps Script Editor: chon ham → Run → xem Execution log) — Duyen 15/12/2026 (B5-2b) ──
// Cache doc lai tu readDonChiTiet_ ma KHONG tu theo che do (don_products_v1, srptOptions_v3) + cache da theo che do (cho sach) + ban sao donPhones tren Supabase deu bi xoa/lam moi → khong con so cu.
var POS_SWITCH_CACHE_KEYS_ = ['donChiTiet_v4_n', 'don_phones_v6_n', 'don_daily_v1_n', 'don_products_v1_n', 'srptOptions_v3'];
// Sau khi DOI cong tac (nut tren web posSourceSet_ HOAC Editor posSourceApply_): xoa cac cache don + huy/dang lai ban sao donPhones tren Supabase. Khong nem loi.
function _posSourceAfterSwitch_(info) {
  info = info || {};
  try { CacheService.getScriptCache().removeAll(POS_SWITCH_CACHE_KEYS_); info.cache = 'da xoa'; } catch (e) { info.cache = 'loi xoa cache: ' + String(e && e.message || e).slice(0, 120); }
  try { info.blob = sbBlobOn_() ? (sbBlobDrop_('donPhones') ? 'da huy ban sao donPhones' : 'huy ban sao that bai (xem SB_BLOB_ERR)') : 'ban sao Supabase dang TAT (khong can)'; } catch (e2) { info.blob = 'loi: ' + String(e2 && e2.message || e2).slice(0, 120); }
  try { if (sbBlobOn_()) info.blobDang = sbBlobTick_(true); } catch (e3) { info.blobDang = 'loi dang lai: ' + String(e3 && e3.message || e3).slice(0, 120); }
  return info;
}
// Ban dung cho Editor (chay tay): posSourceBat / posSourceTat. KHAC posSourceSet_(data) la action web (can token admin).
function posSourceApply_(on) {
  var pr = PropertiesService.getScriptProperties(), before = _posSourceCfg_(), info = { ok: true, truoc: before.on ? 'BAT' : 'TAT' };
  if (on) {
    var sh = getDTSS_().getSheetByName(POS_ORDERS_SHEET), n = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    info.posRows = n;
    // CHOT AN TOAN: khong co don nao o sheet 'pos' thi KHONG bat (bat roi bao cao van dung "du lieu don" nhung se gay hieu nham "da chuyen xong").
    if (n < 1) return { ok: false, error: "Sheet 'pos' chua co don nao — vao Cai dat team > Ket noi POS > Ghi vao sheet pos truoc, roi moi bat.", posRows: n };
    pr.setProperty('POS_SOURCE', '1');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(pr.getProperty('POS_FROM') || '').trim())) pr.setProperty('POS_FROM', '2026-12-01');
  } else {
    pr.setProperty('POS_SOURCE', '0');
  }
  var cfg = _posSourceCfg_(); info.sau = cfg.on ? 'BAT' : 'TAT'; info.tuNgay = cfg.from;
  return _posSourceAfterSwitch_(info);
}
function posSourceBat() { Logger.log(JSON.stringify(posSourceApply_(true))); }
function posSourceTat() { Logger.log(JSON.stringify(posSourceApply_(false))); }
// DOI CHIEU truoc khi bat: tu POS_FROM tro di, so "du lieu don" (cu) voi sheet 'pos' (API) theo TUNG NGAY (so dong don + tong gia tri sau giam) va liet ke don chi co o 1 ben (khoa = ngay|SDT|gia tri; SDT che). Chi DOC, khong ghi.
function posSourceDoiChieu_(opts) {
  opts = opts || {};
  var cfg = _posSourceCfg_(), from = String(opts.from || cfg.from);
  var fromNum = _donYmdNum_(from.slice(8, 10) + '/' + from.slice(5, 7) + '/' + from.slice(0, 4));
  var oldI = _donReadSheetItems_(DON_CHITIET_SHEET, 0), posI = _donReadSheetItems_(POS_ORDERS_SHEET, POS_ROW_OFFSET_);
  var day = {}, keys = { cu: {}, pos: {} }, tot = { cu: { don: 0, tien: 0 }, pos: { don: 0, tien: 0 } };
  var add = function (side, r) {
    var n = _donYmdNum_(r.ngayTaoDon); if (!n || n < fromNum) return;
    var tien = Number(r.giaTriSauGiam) || 0, d = day[n] || (day[n] = { cu: { don: 0, tien: 0 }, pos: { don: 0, tien: 0 } });
    d[side].don++; d[side].tien += tien; tot[side].don++; tot[side].tien += tien;
    var k = n + '|' + normPhone_(String(r.soDienThoai || '')) + '|' + tien;
    (keys[side][k] = keys[side][k] || []).push(1);
  };
  oldI.forEach(function (r) { add('cu', r); }); posI.forEach(function (r) { add('pos', r); });
  var lech = Object.keys(day).map(function (n) { var d = day[n]; return { ngay: String(n).replace(/^(\d{4})(\d{2})(\d{2})$/, '$3/$2/$1'), cu: d.cu, pos: d.pos, lechDon: d.pos.don - d.cu.don, lechTien: d.pos.tien - d.cu.tien, _n: Number(n) }; })
    .filter(function (x) { return x.lechDon !== 0 || x.lechTien !== 0; })
    .sort(function (a, b) { return Math.abs(b.lechTien) - Math.abs(a.lechTien); });
  var only = function (a, b, label) {
    var out = [], c = 0;
    Object.keys(a).forEach(function (k) { var extra = a[k].length - ((b[k] || []).length); if (extra > 0) { c += extra; if (out.length < 8) { var p = k.split('|'); out.push({ ngay: p[0].replace(/^(\d{4})(\d{2})(\d{2})$/, '$3/$2/$1'), sdt: _posMaskStr_('phone', p[1]), tien: Number(p[2]), soDon: extra }); } } });
    return { tong: c, vd: out };
  };
  return { ok: true, tuNgay: from, sheetCu: oldI.length, sheetPos: posI.length, tong: tot, lechTong: { don: tot.pos.don - tot.cu.don, tien: tot.pos.tien - tot.cu.tien },
    ngayLech: lech.length, topNgayLech: lech.slice(0, 15).map(function (x) { delete x._n; return x; }),
    chiCoOCu: only(keys.cu, keys.pos), chiCoOPos: only(keys.pos, keys.cu) };
}
function posSourceDoiChieu() { Logger.log(JSON.stringify(posSourceDoiChieu_(), null, 1)); }
// Doc N dong CUOI cua sheet 'pos' (cot c0..c0+nc-1) CHI khi bat POS_SOURCE — cho cac ham doc THANG sheet don (khong qua readDonChiTiet_): gia POS lan gan nhat (Tao don), danh sach ten-ma SP.
// TAT / khong co sheet / rong / loi → [] (hanh vi cu). Don moi sau POS_FROM chi nam o sheet 'pos' nen thieu buoc nay thi gia/ten SP moi khong bao gio hien.
function _posSheetTail_(c0, nc, maxRows) {
  try {
    if (!_posSourceCfg_().on) return [];
    var sh = getDTSS_().getSheetByName(POS_ORDERS_SHEET);
    if (!sh) return [];
    var last = sh.getLastRow(); if (last < 2) return [];
    var first = Math.max(2, last - maxRows + 1);
    return sh.getRange(first, c0, last - first + 1, Math.max(1, Math.min(nc, sh.getMaxColumns() - c0 + 1))).getValues();
  } catch (e) { return []; }
}
// 'dd/MM/yyyy[ ...]' -> so yyyymmdd (0 neu khong doc duoc)
function _donYmdNum_(s) {
  var m = String(s == null ? '' : s).match(/^\s*(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  return m ? Number(m[3]) * 10000 + Number(m[2]) * 100 + Number(m[1]) : 0;
}
function _donReadSheetItems_(sheetName, rowOffset) {
  var sh = getDTSS_().getSheetByName(sheetName);
  if (!sh) return [];
  var last = sh.getLastRow();
  if (last < 2) return [];
  var isPos = sheetName === POS_ORDERS_SHEET;   // sheet 'pos' co them cot T (chi so 19) = MA DON POS (vd M49578) — khoa upsert cua dong bo; sheet "du lieu don" cu KHONG doc cot T
  var vals = sh.getRange(2, 1, last - 1, isPos ? Math.min(POS_SHEET_WIDTH_, sh.getMaxColumns()) : Math.min(Math.max(DON_CHITIET_WIDTH, DON_COL_DONGIA + 1), sh.getMaxColumns())).getValues();   // A:S (S = Don gia niem yet)
  var conv = _donConvertRows_(vals, 2, '');
  // posRow = so dong THAT trong sheet (header o dong 1) — de ke toan do lai tung don (Bao cao L). Chi gan o day (khong sua _donConvertRows_ dung chung voi Supabase backfill).
  return conv.items.map(function (it) {
    var o = it.obj; o.posRow = it.srcRow + (rowOffset || 0); if (rowOffset) o.posSheet = sheetName;
    if (isPos) { var pv = vals[it.srcRow - 2], pid = pv && pv.length > 19 && pv[19] != null ? String(pv[19]).trim() : ''; if (pid) o.posId = pid;
      var vd = pv && pv.length > 20 && pv[20] != null ? String(pv[20]).trim() : '', dv = pv && pv.length > 21 && pv[21] != null ? String(pv[21]).trim() : '';   // U/V: ma van don + don vi van chuyen (chi gan khi co)
      if (vd) o.maVanDon = vd; if (dv) o.donViVC = dv; }
    return o;
  });
}
// Gop 2 nguon: "du lieu don" chi giu don co ngay < fromYmd (hoac khong doc duoc ngay); 'pos' chi giu don co ngay >= fromYmd (hoac khong doc duoc ngay — khong bo am tham doanh thu). Khong don nao vao CA HAI nguon.
function _donMergeBySource_(oldRows, posRows, fromYmd) {
  var oldKept = (oldRows || []).filter(function (r) { var n = _donYmdNum_(r.ngayTaoDon); return n === 0 || n < fromYmd; });
  var posKept = (posRows || []).filter(function (r) { var n = _donYmdNum_(r.ngayTaoDon); return n === 0 || n >= fromYmd; });
  return oldKept.concat(posKept);
}
// Doc toan bo sheet don thanh mang object (nguon Bao cao B — Pos), co CACHE (DON_CACHE_TTL_) vi day la sheet lon (hang nghin dong).
// Cache KHONG ghi gi them khi tat POS_SOURCE (key 'donChiTiet_v4' nhu cu); them key 'donChiTiet_v4_mode' de doi cong tac co hieu luc NGAY (khac mode → bo cache cu).
function readDonChiTiet_() {
  var cfg = _posSourceCfg_(), mode = _posModeStr_();
  var cached = _cacheModeOk_('donChiTiet_v4', mode) ? _cacheGetBig_('donChiTiet_v4') : null; // v4: giu dong thieu ngay/khach co ma bo dem o cot Q + ke thua ngay
  if (cached) { try { return JSON.parse(cached); } catch (eParse) {} }

  var out = _donReadSheetItems_(DON_CHITIET_SHEET, 0);
  if (cfg.on) {
    var posItems = _donReadSheetItems_(POS_ORDERS_SHEET, POS_ROW_OFFSET_);
    // AN TOAN: sheet 'pos' chua co / rong (B3 chua chay hoac API loi) → GIU NGUYEN toan bo "du lieu don", khong cat don tu POS_FROM tro di (tranh mat doanh thu).
    if (posItems.length) out = _donMergeBySource_(out, posItems, _donYmdNum_(cfg.from.slice(8, 10) + '/' + cfg.from.slice(5, 7) + '/' + cfg.from.slice(0, 4)));
  }
  if (!out.length) return out;
  try { _cachePutBig_('donChiTiet_v4', JSON.stringify(out), DON_CACHE_TTL_); _cacheModePut_('donChiTiet_v4', mode); } catch (eCache) {}
  return out;
}

// ── BAO CAO A: theo "DT TỔNG " ──
// filters: { dateFrom, dateTo, dateField ('ngayTao'|'thoiGianHT'), sale (mang ten hoac ''), kenh ('' = tat ca) }
// ── Lay danh sach Sale ban / Kenh ban distinct (cho UI chon, thay vi go dung ten) ──
// Tim 1 tab trong spreadsheet theo gid (lay tu URL "#gid=..."). Khong thay thi lui ve tab DAU
// TIEN cua file (gid=0 hau het la tab mac dinh nay) de khong bao giolam ho ghi that bai vi le
// nguoi dung xoa/doi ten tab do.
function _sheetByGid_(ss, gid) {
  var sheets = ss.getSheets();
  for (var i = 0; i < sheets.length; i++) { if (sheets[i].getSheetId() === gid) return sheets[i]; }
  return sheets[0] || null;
}

