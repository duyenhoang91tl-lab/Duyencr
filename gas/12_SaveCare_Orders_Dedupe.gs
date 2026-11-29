// ─── SAVE CARE ─────────────────────────────────────────────────
// BUG FIX: doc existing ext fields truoc khi xoa, de bao toan du lieu
// khi appweb sync khong gui khStatus/nickZalos/birthday
// Xoa cache 'lookup' theo tung SDT (goi sau moi lan ghi de dong bo GAY tuc thoi voi Zalo AI extension)
function invalidateLookupCache_(phones) {
  try {
    var cache = CacheService.getScriptCache();
    var keys = [];
    for (var i = 0; i < phones.length; i++) { if (phones[i]) keys.push('lk_' + normPhone_(String(phones[i]))); }
    for (var j = 0; j < keys.length; j += 100) { cache.removeAll(keys.slice(j, j + 100)); }
  } catch(ec) {}
}

function saveAllCare_(rows) {
  var sh = getSheet_(SH_CARE, CARE_HEADERS);
  var extMap = readExistingExtFields_(sh);
  sh.clearContents();
  var matrix = [CARE_HEADERS];
  var phones = [];
  for (var i = 0; i < rows.length; i++) {
    var r = rows[i];
    mergeExtFields_(r, extMap[String(r.phone)]);
    matrix.push(careRow_(r));
    phones.push(r.phone);
  }
  sh.getRange(1, 1, matrix.length, CARE_HEADERS.length).setValues(matrix);
  try { CacheService.getScriptCache().remove('customers_v12'); } catch(ec) {}
  invalidateLookupCache_(phones);
  if (sbMode_() !== 'off') sbMarkStale_('saveAllCare_ ghi de ca sheet CareData');   // Supabase se lech dien rong -> khong doc Supabase cho den khi backfill lai
  return jsonOut_({ ok: true, written: rows.length });
}

function saveSingleCare_(r) {
  var sh = getSheet_(SH_CARE, CARE_HEADERS);
  var last = sh.getLastRow(); var rowIdx = -1; var rowW;
  var npR = normPhone_(String(r.phone));
  if (last >= 2) {
    var colP = sh.getRange(2, 1, last-1, 1).getValues();
    for (var pi = 0; pi < colP.length; pi++) {
      if (normPhone_(String(colP[pi][0])) === npR) { rowIdx = pi + 2; break; }
    }
  }
  if (rowIdx > 0) {
    // Doc du lieu hien tai de bao toan truong mo rong neu incoming khong co
    var existRow = sh.getRange(rowIdx, 1, 1, CARE_HEADERS.length).getValues()[0];
    mergeExtFields_(r, { khStatus: existRow[15]||'', nickZalos: existRow[16]||'[]', birthday: existRow[17]||'', zaloSetBy: existRow[18]||'', name: existRow[19]||'', zaloPhones: existRow[21]||'[]' });
    rowW = careRow_(r);
    sh.getRange(rowIdx, 1, 1, CARE_HEADERS.length).setValues([rowW]);
  } else {
    rowW = careRow_(r);
    sh.appendRow(rowW);
  }
  try {
    var cache = CacheService.getScriptCache();
    cache.remove('customers_v12');
    cache.remove('lk_' + normPhone_(String(r.phone)));
  } catch(ec) {}
  sbMirrorCare_(sbRowsToRecs_([rowW]), 'saveSingleCare_');   // Sheets da ghi xong; mirror loi KHONG lam hong thao tac luu
  return jsonOut_({ ok: true, found: rowIdx > 0 });
}

function saveBatchCare_(rows) {
  var sh = getSheet_(SH_CARE, CARE_HEADERS);
  // LO NHO (da so voi moi lan CS sua 1-vai KH): truoc day LUON doc ca sheet roi ghi de ca sheet (hang trieu o) chi de luu vai dong.
  // Nay chi doc cot SDT, doc/ghi dung cac dong can doi, them dong moi bang 1 lan setValues. Lo lon (chia data) giu cach cu: 1 doc + 1 ghi.
  if (rows.length <= 50) {
    var Ws = CARE_HEADERS.length, lastS = sh.getLastRow(), idxS = {};
    if (lastS >= 2) {
      var colA = sh.getRange(2, 1, lastS - 1, 1).getValues();
      for (var ci = 0; ci < colA.length; ci++) { if (colA[ci][0]) idxS[normPhone_(String(colA[ci][0]))] = ci + 2; }
    }
    var exOf = function(row) { return { khStatus: row[15]||'', nickZalos: row[16]||'[]', birthday: row[17]||'', zaloSetBy: row[18]||'', name: row[19]||'', zaloPhones: row[21]||'[]' }; };
    var updS = 0, appS = 0, newRowsS = [], newIdxS = {}, mirS = [];
    for (var ks = 0; ks < rows.length; ks++) {
      var rs = rows[ks]; var keyS = normPhone_(String(rs.phone));
      if (idxS[keyS] !== undefined) {
        var exRow = sh.getRange(idxS[keyS], 1, 1, Ws).getValues()[0];
        mergeExtFields_(rs, exOf(exRow));
        var rowU = careRow_(rs); sh.getRange(idxS[keyS], 1, 1, Ws).setValues([rowU]); updS++; mirS.push(rowU);
      } else if (newIdxS[keyS] !== undefined) {
        mergeExtFields_(rs, exOf(newRowsS[newIdxS[keyS]]));
        newRowsS[newIdxS[keyS]] = careRow_(rs); updS++;
      } else {
        newRowsS.push(careRow_(rs)); newIdxS[keyS] = newRowsS.length - 1; appS++;
      }
    }
    if (newRowsS.length) sh.getRange(lastS + 1, 1, newRowsS.length, Ws).setValues(newRowsS);
    try { CacheService.getScriptCache().remove('customers_v12'); } catch(ec) {}
    invalidateLookupCache_(rows.map(function(r){ return r.phone; }));
    sbMirrorCare_(sbRowsToRecs_(mirS.concat(newRowsS)), 'saveBatchCare_');
    return jsonOut_({ ok: true, updated: updS, appended: appS });
  }
  var data = sh.getDataRange().getValues();
  var index = {};
  for (var i = 1; i < data.length; i++) { if (data[i][0]) index[normPhone_(String(data[i][0]))] = i; }
  var appended = 0, updated = 0;
  for (var k = 0; k < rows.length; k++) {
    var r = rows[k]; var key = normPhone_(String(r.phone));
    if (index[key] !== undefined) {
      mergeExtFields_(r, { khStatus: data[index[key]][15]||'', nickZalos: data[index[key]][16]||'[]', birthday: data[index[key]][17]||'', zaloSetBy: data[index[key]][18]||'', name: data[index[key]][19]||'', zaloPhones: data[index[key]][21]||'[]' });
      data[index[key]] = careRow_(r); updated++;
    } else {
      data.push(careRow_(r)); index[key] = data.length - 1; appended++;
    }
  }
  var Wb = CARE_HEADERS.length;
  for (var bi = 1; bi < data.length; bi++) {
    var brow = data[bi] || [];
    if (brow.length > Wb) brow = brow.slice(0, Wb);
    while (brow.length < Wb) brow.push('');
    data[bi] = brow;
  }
  sh.getRange(1, 1, data.length, Wb).setValues(data);
  try { CacheService.getScriptCache().remove('customers_v12'); } catch(ec) {}
  invalidateLookupCache_(rows.map(function(r){ return r.phone; }));
  if (sbWriteOn_()) {
    var mirB = [];
    for (var mk = 0; mk < rows.length; mk++) { var ixm = index[normPhone_(String(rows[mk].phone))]; if (ixm !== undefined) mirB.push(data[ixm]); }
    sbMirrorCare_(sbRowsToRecs_(mirB), 'saveBatchCare_(lo lon)');
  }
  return jsonOut_({ ok: true, updated: updated, appended: appended });
}

// ── ZALO AI: dong bo trang thai ket ban tu nut "Quet man hinh hien tai" trong extension ──
// rows: [{phone, zalo, scannedBy, nick}]
// CHI cap nhat cot 'zalo' (trang thai ket ban) + nickZalos + zaloSetBy, KHONG dung careRow_/saveBatchCare_
// vi careRow_ se ghi de rong cac cot status/cs/note/schedules neu incoming row thieu cac truong do.
//
// dryRun = true: CHI kiem tra xem SDT nao dang doi trang thai ma truoc do da duoc 1 CS/Nick KHAC ghi nhan
//          (zaloSetBy.cs khac scannedBy hien tai) VA gia tri zalo thuc su khac nhau -> tra ve danh sach
//          conflicts de extension hoi CS "co muon ghi de khong", KHONG ghi gi vao sheet ca.
// dryRun = false (mac dinh): ghi that su. Cac dong CS da xac nhan de-o het thi gui nguyen rows nhu binh thuong.
// TOI UU (v13.1): KHONG doc/ghi toan bo sheet CareData (co the toi 40.000+ dong).
// Truoc day ham nay lam sh.getDataRange().getValues() + setValues() lai TOAN BO sheet
// chi de cap nhat vai chuc dong -> voi sheet lon thao tac nay co the mat rat lau,
// khien ket noi bi ngat truoc khi Apps Script tra ve ket qua -> loi "Failed to fetch"
// phia extension (dung xem la loi mang; ban chat la request bi timeout do qua cham).
// Cach moi: chi doc cot A (phone) de dung index, roi CHI ghi dung cac o can doi cho
// tung dong duoc chon (thay vi ghi de ca sheet), va CHI them dong moi bang appendRow
// theo khoi (khong dung lai toan bo data array).
function syncZaloFriendStatus_(rows, dryRun) {
  if (!rows || !rows.length) return jsonOut_({ ok: false, error: 'Khong co du lieu de dong bo' });
  var sh = getSheet_(SH_CARE, CARE_HEADERS);
  var W = CARE_HEADERS.length;
  var lastRow = sh.getLastRow();

  // Chi doc cot A (phone) cho toan bo sheet -> nhe hon nhieu so voi doc ca 19 cot
  var index = {}; // phone -> so dong tren sheet (1-based, >=2)
  if (lastRow >= 2) {
    var phoneCol = sh.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < phoneCol.length; i++) {
      if (phoneCol[i][0]) index[normPhone_(String(phoneCol[i][0]))] = i + 2;
    }
  }
  // Toi uu (2026-11-15): truoc day moi dong quet doc 2-3 o rieng (getRange(..).getValue()) va ghi 3-4 o rieng -> 100 dong = 500+ lan goi Sheet, de qua
  // thoi gian Apps Script ("Failed to fetch"). Nay doc 3 cot C (zalo), Q (nickZalos), S (zaloSetBy) DUNG 1 LAN moi cot, kiem tra tren bo nho,
  // roi chi ghi cac o thay doi, gom cac dong LIEN NHAU thanh 1 lan setValues (khong bao gio nhieu lan goi hon cach cu).
  var colZalo = null, colNick = null, colSetBy = null;
  if (lastRow >= 2) {
    var _rd = function (c) { return sh.getRange(2, c, lastRow - 1, 1).getValues(); };
    colZalo = _rd(3); colSetBy = _rd(19);
    if (!dryRun && rows.some(function (r) { return r && String(r.nick || '').trim(); })) colNick = _rd(17); // chi doc cot Q khi co dong gui kem nick
  }
  var pend = {}; // cot -> { so dong: gia tri moi }
  var _put = function (col, rowNum, val, cache) {
    (pend[col] = pend[col] || {})[rowNum] = val;
    if (cache && rowNum - 2 < cache.length) cache[rowNum - 2][0] = val; // cung 1 SDT lap lai trong 1 lan gui: dong sau thay gia tri moi
  };
  var _flush = function () {
    Object.keys(pend).forEach(function (c) {
      var rowsN = Object.keys(pend[c]).map(Number).sort(function (a, b) { return a - b; });
      var i = 0;
      while (i < rowsN.length) {
        var j = i;
        while (j + 1 < rowsN.length && rowsN[j + 1] === rowsN[j] + 1) j++;
        var vals = []; for (var k = i; k <= j; k++) vals.push([pend[c][rowsN[k]]]);
        sh.getRange(rowsN[i], Number(c), vals.length, 1).setValues(vals);
        i = j + 1;
      }
    });
  };

  if (dryRun) {
    var conflicts = [];
    for (var c = 0; c < rows.length; c++) {
      var rc = rows[c];
      var phoneC = normPhone_(String(rc.phone || ''));
      var rn = phoneC ? index[phoneC] : undefined;
      if (!phoneC || rn === undefined) continue;
      // Chi doc 2 o can thiet (zalo + zaloSetBy) cho dong nay, khong doc ca dong/ca sheet
      var oldZalo = (colZalo && colZalo[rn - 2] ? colZalo[rn - 2][0] : '') || '';
      if (!oldZalo || oldZalo === (rc.zalo || '')) continue; // chua tung ghi, hoac gia tri khong doi -> khong tinh la xung dot
      var oldSetByRaw = colSetBy && colSetBy[rn - 2] ? colSetBy[rn - 2][0] : '';
      var oldSetBy = null;
      try { oldSetBy = JSON.parse(oldSetByRaw || 'null'); } catch (e) { oldSetBy = null; }
      var oldCs = oldSetBy ? (oldSetBy.cs || '') : '';
      var oldNick = oldSetBy ? (oldSetBy.nick || '') : '';
      if (oldCs && oldCs !== (rc.scannedBy || '')) {
        conflicts.push({ phone: rc.phone, oldZalo: oldZalo, oldCs: oldCs, oldNick: oldNick, newZalo: rc.zalo || '' });
      }
    }
    return jsonOut_({ ok: true, dryRun: true, conflicts: conflicts });
  }

  var lock = LockService.getScriptLock();
  try { lock.waitLock(20000); } catch (eLock) { /* tiep tuc, chap nhan rui ro hiem gap trung dong moi */ }

  var updated = 0, appended = 0, touchedRows = [];
  var now = new Date().toISOString();
  var newRows = [];
  for (var k = 0; k < rows.length; k++) {
    var r = rows[k];
    var phone = normPhone_(String(r.phone || ''));
    if (!phone) continue;
    var zaloStatus = r.zalo || '';
    var nick = String(r.nick || '').trim();
    var setBy = JSON.stringify({ cs: r.scannedBy || '', nick: nick, at: now });

    var rowNum = index[phone];
    if (rowNum !== undefined) {
      // FIX: chi ghi neu THUC SU co gi thay doi (zalo status khac, hoac nick moi chua co).
      // Truoc day ham nay luon ghi lai cot 'updated' (O) cho MOI dong duoc quet, ke ca khi
      // trang thai zalo khong doi gi ca -> Sasum tuong lam la "khach vua co cap nhat moi"
      // moi lan CS chi don gian mo lai doan chat / bam quet man hinh, gay bao dong gia.
      var curZalo = (colZalo && colZalo[rowNum - 2] ? colZalo[rowNum - 2][0] : '') || '';
      var nickAlreadyThere = true;
      var curNzRaw = '';
      if (nick) {
        curNzRaw = colNick && colNick[rowNum - 2] ? colNick[rowNum - 2][0] : '';
        var nzChk = [];
        try { nzChk = JSON.parse(curNzRaw || '[]'); } catch (e) { nzChk = []; }
        if (!Array.isArray(nzChk)) nzChk = [];
        nickAlreadyThere = nzChk.indexOf(nick) !== -1;
      }
      if (curZalo === zaloStatus && nickAlreadyThere) {
        // Khong co gi thay doi -> bo qua hoan toan, KHONG dung vao cot 'updated'
        continue;
      }
      // Chi ghi dung 3 vung o thay doi cua dong nay: zalo(C), updated(O), zaloSetBy(S) [+ nickZalos(Q) neu co nick moi]
      if (curZalo !== zaloStatus) _put(3, rowNum, zaloStatus, colZalo);
      _put(15, rowNum, now, null);
      if (nick && !nickAlreadyThere) {
        var nz = [];
        try { nz = JSON.parse(curNzRaw || '[]'); } catch (e) { nz = []; }
        if (!Array.isArray(nz)) nz = [];
        nz.push(nick);
        _put(17, rowNum, JSON.stringify(nz), colNick);
      }
      _put(19, rowNum, setBy, colSetBy);
      updated++; touchedRows.push(rowNum);
    } else {
      var newRow = careRow_({ phone: phone, zalo: zaloStatus, nickZalos: nick ? [nick] : [], zaloSetBy: setBy });
      if (newRow.length > W) newRow = newRow.slice(0, W);
      while (newRow.length < W) newRow.push('');
      newRows.push(newRow);
      index[phone] = lastRow + newRows.length; // du phong neu co SDT trung lap trong cung 1 lan sync
      appended++;
    }
  }

  _flush();
  if (newRows.length) {
    sh.getRange(lastRow + 1, 1, newRows.length, W).setValues(newRows);
  }

  try { lock.releaseLock(); } catch (eu) {}
  try { CacheService.getScriptCache().remove('customers_v12'); } catch (ec) {}
  invalidateLookupCache_(rows.map(function (r) { return r.phone; }));
  sbMirrorSheetRows_(sh, touchedRows, newRows, 'syncZaloFriendStatus_');
  return jsonOut_({ ok: true, updated: updated, appended: appended });
}

// ─── SAVE ORDERS ───────────────────────────────────────────────
// Import hang loat khong con duoc dung nua tu khi bo Sasum (DT TONG do nhan vien
// tu quan ly truc tiep tren Sheet) — tra loi ro de tranh ghi nham cot vao sheet
// dang duoc quan ly thu cong.
function saveOrders_(orders) {
  return jsonOut_({ ok: false, error: 'Da ngung ho tro import hang loat don hang (saveOrders). DT TONG gio duoc quan ly truc tiep tren Google Sheet, khong con dong bo tu Sasum nua.' });
}

// Sua 1 don hang trong DT TONG. Uu tien khop theo data.id (cot T, chinh xac tuyet doi).
// Neu khong co id (client cu chua gui), du phong khop theo phone + oldYear/oldMonth (tu
// Thoi gian hoan thanh) + oldRevenue nhu co che cu.
function patchOrder_(data) {
  var ss = getDTSS_();
  var sh = ss.getSheetByName(DT_TONG_SHEET);
  if (!sh || sh.getLastRow() < 2) return jsonOut_({ ok: false, error: 'Khong tim thay sheet DT TONG' });
  var last = sh.getLastRow();
  var vals = sh.getRange(2, 1, last - 1, DT_TONG_WIDTH).getValues();
  var rowIdx = -1;
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i];
    if (data.id) {
      if (String(r[DT_COL_ID]) === String(data.id)) { rowIdx = i + 2; break; }
      continue;
    }
    var ph = normPhone_(String(r[DT_COL_PHONE] || ''));
    if (ph !== normPhone_(String(data.phone || ''))) continue;
    var d = parseVNDate_(r[DT_COL_THOIGIANHT]);
    var _p = d ? _vnYmdParts_(d) : null; var yy = _p ? _p.y : '', mm = _p ? _p.mo : '';
    if (String(yy) !== String(data.oldYear)) continue;
    if (String(mm) !== String(data.oldMonth)) continue;
    if (_normMoney_(r[DT_COL_GIATRIDON]) !== _normMoney_(data.oldRevenue)) continue;
    rowIdx = i + 2; break;
  }
  if (rowIdx === -1) return jsonOut_({ ok: false, updated: false, error: 'Khong tim thay dong don hang phu hop trong DT TONG' });

  if (data.newDate !== undefined) {
    var dnew = parseVNDate_(data.newDate) || new Date(data.newDate);
    if (dnew && !isNaN(dnew.getTime())) sh.getRange(rowIdx, DT_COL_THOIGIANHT + 1).setValue(dnew);
  }
  if (data.newRevenue !== undefined) sh.getRange(rowIdx, DT_COL_GIATRIDON + 1).setValue(data.newRevenue);
  if (data.newProduct)               sh.getRange(rowIdx, DT_COL_SANPHAM + 1).setValue(data.newProduct);
  if (data.newDetail)                sh.getRange(rowIdx, DT_COL_PHANLOAI + 1).setValue(data.newDetail);
  _ordersCacheClear_();
  sbMarkOrdersDirty_('dt', 'patchOrder');   // Supabase buoc 4b: ban sao dt_tong dang cu cho toi lan dong bo ke tiep
  try { CacheService.getScriptCache().remove('lk_' + normPhone_(String(data.phone))); } catch (ec) {}
  return jsonOut_({ ok: true, updated: true });
}

// Xoa 1 don hang trong DT TONG. Uu tien khop theo data.id; du phong theo phone+year/month/revenue.
function deleteOrder_(data) {
  var ss = getDTSS_();
  var sh = ss.getSheetByName(DT_TONG_SHEET);
  if (!sh || sh.getLastRow() < 2) return jsonOut_({ ok: false, deleted: false, error: 'Khong tim thay sheet DT TONG' });
  var last = sh.getLastRow();
  var vals = sh.getRange(2, 1, last - 1, DT_TONG_WIDTH).getValues();
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i];
    if (data.id) {
      if (String(r[DT_COL_ID]) !== String(data.id)) continue;
    } else {
      var ph = normPhone_(String(r[DT_COL_PHONE] || ''));
      if (ph !== normPhone_(String(data.phone || ''))) continue;
      var d = parseVNDate_(r[DT_COL_THOIGIANHT]);
      var _p = d ? _vnYmdParts_(d) : null; var yy = _p ? _p.y : '', mm = _p ? _p.mo : '';
      if (String(yy) !== String(data.oldYear)) continue;
      if (String(mm) !== String(data.oldMonth)) continue;
      if (_normMoney_(r[DT_COL_GIATRIDON]) !== _normMoney_(data.oldRevenue)) continue;
    }
    sh.deleteRow(i + 2);
    _ordersCacheClear_();
    sbMarkOrdersDirty_('dt', 'deleteOrder');   // xoa dong lam lech src_row cac dong sau
    try { CacheService.getScriptCache().remove('lk_' + normPhone_(String(data.phone))); } catch (ec) {}
    return jsonOut_({ ok: true, deleted: true });
  }
  return jsonOut_({ ok: true, deleted: false });
}

// ─── XOA DON TRUNG ────────────────────────────────────────────────
// Truoc day so trung theo SDT+nam+thang+DOANH THU — nhung co truong hop
// 1 don bi nhan bản do loi sheet/import lam MAT 3 SO 0 o doanh thu (VD:
// 689 thay vi 689.000), khien 2 dong thuc chat la 1 don nhung KHONG
// trung theo doanh thu -> khong phat hien duoc. Nen doi key so trung
// sang SDT + NGAY MUA CU THE + san pham (BO doanh thu ra khoi key).
// - Neu ca nhom co doanh thu GIONG HET nhau -> "trung chinh xac", tu
//   dong de xuat giu dong dau, xoa cac dong con lai (extras da tick san).
// - Neu doanh thu KHAC NHAU trong nhom (nhu ca "mat so 0" o tren) ->
//   danh dau needsReview=true, KHONG tu chon dong nao de xoa — giao
//   dien phai hien ro doanh thu tung dong de CS/admin tu chon dong SAI
//   can xoa, tranh xoa nham dong co doanh thu DUNG.
function normOrderDate_(v) {
  if (!v) return '';
  // KHONG dung Session.getScriptTimeZone() nua (co the sai neu cau hinh Time Zone cua du an
  // khong phai gio VN) — dung parseVNDate_ (da chuan hoa gio VN tuyet doi qua Date.UTC+offset)
  // roi format bang _vnYmd_ (cung offset co dinh, khong qua ambient timezone nao ca).
  var d = parseVNDate_(v);
  if (d) return _vnYmd_(d);
  var d2 = (v instanceof Date) ? v : new Date(v);
  if (!isNaN(d2)) return _vnYmd_(d2);
  return String(v).trim();
}
// Chuan hoa ten de SO SANH (khong dung de hien thi): bo khoang trang dau/cuoi + cac ky tu
// khoang trang/vo hinh Unicode hay dinh kem khi copy-paste (NBSP, zero-width space...), gop
// nhieu khoang trang lien tiep thanh 1, roi ha chu thuong. Dung o MOI cho gop ten Sale/Nhan
// vien theo key (Pancake report, KPI report...) de tranh 1 nguoi bi tach thanh 2 dong chi vi
// khac hoa/thuong hoac dinh khoang trang an khi go/copy tu Pancake.
function _normTxt_(s) {
  return String(s || '')
    .replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, '') // NBSP + cac ky tu vo hinh thuong gap
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function findDuplicateOrders_(phoneFilter) {
  var ss = getDTSS_();
  var sh = ss.getSheetByName(DT_TONG_SHEET);
  var normP = phoneFilter ? normPhone_(phoneFilter) : '';
  var groupsByKey = {};
  if (sh && sh.getLastRow() >= 2) {
    var last = sh.getLastRow();
    var vals = sh.getRange(2, 1, last - 1, DT_TONG_WIDTH).getValues();
    for (var i = 0; i < vals.length; i++) {
      var r = vals[i];
      if (!r[DT_COL_PHONE]) continue;
      var np = normPhone_(String(r[DT_COL_PHONE]));
      if (normP && np !== normP) continue;
      var nDate = normOrderDate_(r[DT_COL_THOIGIANHT]);
      var key = np + '|' + nDate + '|' + _normTxt_(r[DT_COL_SANPHAM]);
      if (!groupsByKey[key]) groupsByKey[key] = [];
      groupsByKey[key].push({
        sheet: DT_TONG_SHEET, rowIndex: i + 2, id: r[DT_COL_ID] != null ? String(r[DT_COL_ID]) : '',
        phone: r[DT_COL_PHONE], name: '', date: r[DT_COL_THOIGIANHT] || '',
        year: '', month: '', cs: r[DT_COL_SALEBAN] || '', source: r[DT_COL_KENHBAN] || '',
        revenue: _normMoney_(r[DT_COL_GIATRIDON]), product: r[DT_COL_SANPHAM] || '',
        productDetail: r[DT_COL_PHANLOAI] || '', status: r[DT_COL_TRANGTHAI] || ''
      });
    }
  }
  var dupGroups = [];
  Object.keys(groupsByKey).forEach(function (k) {
    var g = groupsByKey[k];
    if (g.length < 2) return;
    g.sort(function (a, b) { return a.rowIndex - b.rowIndex; });
    var firstRev = Number(g[0].revenue) || 0;
    var allSameRevenue = g.every(function (row) { return (Number(row.revenue) || 0) === firstRev; });
    var note = '';
    var maxRev = firstRev;
    var zeroLossPattern = false;
    if (!allSameRevenue) {
      for (var a = 0; a < g.length; a++) { var ra0 = Number(g[a].revenue) || 0; if (ra0 > maxRev) maxRev = ra0; }
      for (var a = 0; a < g.length && !note; a++) {
        for (var b = 0; b < g.length && !note; b++) {
          if (a === b) continue;
          var ra = Number(g[a].revenue) || 0, rb = Number(g[b].revenue) || 0;
          if (ra > 0 && rb > 0 && ra !== rb && (ra === rb * 1000 || rb === ra * 1000)) {
            zeroLossPattern = true;
            note = 'Doanh thu lệch nhau đúng 1000 lần (VD ' + rb + ' vs ' + ra + ') — nghi ngờ lỗi MẤT 3 SỐ 0 khi nhập liệu, không phải 2 đơn thật. Đề xuất giữ dòng doanh thu LỚN HƠN (' + maxRev.toLocaleString('vi-VN') + 'đ), xóa (các) dòng nhỏ hơn — vui lòng xác nhận lại trước khi xóa.';
          }
        }
      }
      if (!note) note = 'Các dòng trùng ngày mua + sản phẩm nhưng DOANH THU KHÁC NHAU — kiểm tra kỹ trước khi xóa, có thể là 2 đơn thật khác nhau, hệ thống KHÔNG tự đề xuất dòng để xóa.';
    }
    // Đề xuất dòng để xóa (tick sẵn ở UI) — CHỈ đề xuất, người dùng vẫn phải xác nhận trước khi xóa thật:
    // - Nhóm giống hệt: giữ dòng đầu, đề xuất xóa các dòng còn lại.
    // - Nhóm nghi mất số 0 (lệch đúng 1000 lần): giữ dòng doanh thu LỚN hơn, đề xuất xóa (các) dòng NHỎ hơn.
    // - Nhóm lệch doanh thu kiểu khác: KHÔNG đề xuất dòng nào, để người dùng tự chọn.
    var autoDeleteRows;
    if (allSameRevenue) autoDeleteRows = g.slice(1);
    else if (zeroLossPattern) autoDeleteRows = g.filter(function (row) { return (Number(row.revenue) || 0) < maxRev; });
    else autoDeleteRows = [];
    dupGroups.push({
      key: k, phone: g[0].phone, name: g[0].name, year: g[0].year, month: g[0].month,
      date: g[0].date, product: g[0].product, productDetail: g[0].productDetail,
      count: g.length, exact: allSameRevenue, zeroLossPattern: zeroLossPattern, note: note,
      rows: g,
      keep: allSameRevenue ? g[0] : null,
      extras: autoDeleteRows
    });
  });
  var totalExtra = 0;
  dupGroups.forEach(function (g) { totalExtra += g.extras.length; });
  return { ok: true, groups: dupGroups, groupCount: dupGroups.length, totalExtra: totalExtra };
}

// items: [{sheet, rowIndex, phone?, date?, revenue?, product?}, ...] — lay tu extras (nhom exact)
// hoac do CS/admin tu chon (nhom needsReview) trong findDuplicateOrders_, hoac 1 dong le CS tu bam xoa.
// Neu co gui kem phone/date/revenue/product, se XAC MINH LAI dung dong do truoc khi xoa — tranh
// truong hop rowIndex bi lech (co CS khac vua them/xoa dong khac trong luc do) dan den xoa NHAM dong.
function deleteDuplicateOrders_(items) {
  if (!items || !items.length) return jsonOut_({ ok: true, deleted: 0, skipped: 0 });
  var ss = getDTSS_();
  var sh = ss.getSheetByName(DT_TONG_SHEET);
  if (!sh) return jsonOut_({ ok: false, deleted: 0, skipped: items.length, error: 'Khong tim thay sheet DT TONG' });
  // Xoa tu duoi len tren de khong lam lech chi so cac dong con lai
  var arr = items.slice().sort(function (a, b) { return (b.rowIndex||0) - (a.rowIndex||0); });
  var deleted = 0, skipped = 0, affectedPhones = {};
  arr.forEach(function (it) {
    if (!it || !it.rowIndex) { skipped++; return; }
    try {
      var rowVals = sh.getRange(it.rowIndex, 1, 1, DT_TONG_WIDTH).getValues()[0];
      var match = true;
      // Uu tien xac minh theo id (chinh xac tuyet doi); neu khong co id, du phong theo phone/date/revenue/product
      if (it.id) {
        if (String(rowVals[DT_COL_ID]) !== String(it.id)) match = false;
      } else {
        if (it.phone   != null && it.phone   !== '' && normPhone_(String(rowVals[DT_COL_PHONE])) !== normPhone_(String(it.phone))) match = false;
        if (match && it.date    != null && it.date    !== '' && normOrderDate_(rowVals[DT_COL_THOIGIANHT]) !== normOrderDate_(it.date)) match = false;
        if (match && it.revenue != null && it.revenue !== '' && _normMoney_(rowVals[DT_COL_GIATRIDON]) !== _normMoney_(it.revenue)) match = false;
        if (match && it.product != null && it.product !== '' && _normTxt_(rowVals[DT_COL_SANPHAM]) !== _normTxt_(it.product)) match = false;
      }
      if (!match) { skipped++; return; } // dong da bi dich/doi khac voi luc CS bam xoa -> KHONG xoa, tranh xoa nham
      if (rowVals[DT_COL_PHONE]) affectedPhones[normPhone_(String(rowVals[DT_COL_PHONE]))] = true;
      sh.deleteRow(it.rowIndex);
      deleted++;
    } catch (e) { skipped++; }
  });
  if (deleted) { _ordersCacheClear_(); sbMarkOrdersDirty_('dt', 'deleteDuplicateOrders'); }
  try {
    var cache = CacheService.getScriptCache();
    Object.keys(affectedPhones).forEach(function (p) { cache.remove('lk_' + p); });
  } catch (ec) {}
  return jsonOut_({ ok: true, deleted: deleted, skipped: skipped });
}

// ═══ TỰ ĐỘNG XOÁ DÒNG TRÙNG TUYỆT ĐỐI (Base + Pos) — thêm 2026-10-04 theo yêu cầu Duyên ═══
// Khác với findDuplicateOrders_/deleteDuplicateOrders_ ở trên (chỉ ĐỀ XUẤT, bắt buộc người
// dùng xác nhận trước khi xoá — vì nhóm trùng theo SĐT+ngày+SP có thể là 2 đơn THẬT lệch
// doanh thu): hàm dưới đây CHỈ xử lý trường hợp an toàn tuyệt đối — 1 dòng GIỐNG Y HỆT từng
// cột với 1 dòng khác (gần như chắc chắn là lỡ tay dán/nạp trùng 2 lần, không phải 2 đơn khác
// nhau) — nên mới được phép tự xoá mà KHÔNG cần ai xác nhận, chạy ngay khi sheet "DT TỔNG "
// (Base) hoặc "dữ liệu đơn" (Pos) có thay đổi (xem onChangeDedupTrigger_ + installAutoDedupTrigger_).
function _rowKeyExact_(row) {
  return JSON.stringify(row.map(function (v) {
    if (Object.prototype.toString.call(v) === '[object Date]') return 'D:' + v.getTime();
    return v;
  }));
}
function _rowIsBlank_(row) {
  return row.every(function (v) { return v === '' || v === null || v === undefined; });
}
// Xoá các dòng trùng TUYỆT ĐỐI (mọi cột giống y hệt) trong 1 sheet, giữ lại dòng ĐẦU TIÊN
// của mỗi nhóm trùng, xoá (các) dòng còn lại. Bỏ qua dòng rỗng hoàn toàn (không tính là trùng).
function _autoDedupExactRowsInSheet_(sh, width) {
  if (!sh) return { deleted: 0, groupCount: 0 };
  var last = sh.getLastRow();
  if (last < 3) return { deleted: 0, groupCount: 0 }; // can >=2 dong du lieu moi co the trung
  width = Math.min(width, sh.getMaxColumns()); // sheet co the it cot hon width (tranh getRange vuot cot)
  var vals = sh.getRange(2, 1, last - 1, width).getValues();
  var seen = {}, toDelete = [], groupCount = 0;
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i];
    if (_rowIsBlank_(row)) continue;
    var key = _rowKeyExact_(row);
    if (!seen[key]) { seen[key] = true; }
    else { toDelete.push(i + 2); groupCount++; }
  }
  if (!toDelete.length) return { deleted: 0, groupCount: 0 };
  toDelete.sort(function (a, b) { return b - a; }); // xoa tu duoi len tren, tranh lech chi so
  var deleted = 0;
  // Toi uu (2026-11-15): truoc day deleteRow tung dong (hang tram dong trung = hang tram lan goi Sheet, de qua thoi gian); nay gom cac dong LIEN NHAU
  // thanh 1 lan deleteRows (van xoa tu duoi len; loi cum nao thi thu xoa tung dong trong cum do nhu cu).
  var ri2 = 0;
  while (ri2 < toDelete.length) {
    var rj2 = ri2;
    while (rj2 + 1 < toDelete.length && toDelete[rj2 + 1] === toDelete[rj2] - 1) rj2++;
    var cnt2 = rj2 - ri2 + 1, first2 = toDelete[rj2];
    try { sh.deleteRows(first2, cnt2); deleted += cnt2; }
    catch (e0) { for (var q2 = ri2; q2 <= rj2; q2++) { try { sh.deleteRow(toDelete[q2]); deleted++; } catch (e) {} } }
    ri2 = rj2 + 1;
  }
  return { deleted: deleted, groupCount: groupCount };
}
var SH_AUTO_DEDUP_LOG = 'Nhật ký xoá trùng tự động';
var AUTO_DEDUP_LOG_HEADERS = ['thoiGian', 'sheet', 'soDongDaXoa', 'ghiChu'];
function _autoDedupLog_(sheetName, deleted) {
  if (!deleted) return;
  try {
    var sh = getSheet_(SH_AUTO_DEDUP_LOG, AUTO_DEDUP_LOG_HEADERS);
    sh.appendRow([new Date(), sheetName, deleted, 'Tự động xoá dòng trùng tuyệt đối (trigger onChange) — xem lại sheet "' + sheetName + '" nếu thấy nghi ngờ.']);
  } catch (e) {}
}
// ═══ DỌN TRÙNG POS "dữ liệu đơn" — bỏ qua STT (A), Trạng thái (O), Ghi chú nội bộ (Q) — thêm 2026-10-22 theo yêu cầu Duyên ═══
// NGUYÊN NHÂN GỐC đơn Pos bị trùng trên CRM: bộ dọn trùng cũ (_autoDedupExactRowsInSheet_) chỉ xoá dòng GIỐNG Y HỆT MỌI CỘT (kể cả A=STT,
// vốn đổi mỗi lần export Pancake, O=Trạng thái và Q=Ghi chú, vốn sửa theo thời gian). Cùng 1 đơn nằm 2 dòng, chỉ khác STT/Trạng thái/Ghi chú
// -> KHÔNG bao giờ bị coi là trùng -> dòng thừa nằm lại, doanh thu/đếm đơn bị nhân đôi. Quy tắc mới: gom dòng theo TẤT CẢ cột trừ A, O, Q
// (cùng khoá thời gian chịu lệch giờ như khoá nhập file: '' / '00:00' = chưa biết giờ, 2 giờ THẬT khác nhau = 2 đơn riêng). Mỗi nhóm trùng:
// GIỮ dòng ĐẦU (giữ vị trí, công thức); nếu dòng MỚI NHẤT (cuối nhóm) có Trạng thái/Ghi chú khác (và không rỗng) -> GHI ĐÈ vào dòng giữ lại
// (file Pos mới nhất thắng; không bao giờ xoá trắng ô cũ; không ghi đè ô công thức); rồi XOÁ các dòng còn lại — SAO LƯU nguyên dòng bị xoá
// + giá trị cũ của ô bị ghi đè vào nhật ký TRƯỚC khi xoá (sao lưu lỗi -> không xoá gì).
var SH_POS_DEDUP_LOG = 'Nhật ký dọn trùng Pos';
var POS_DEDUP_LOG_HEADERS = ['thoiGian', 'dongBiXoa', 'dongGiuLai', 'khoaDon', 'giaTriDongBiXoa'];
var POS_COL_TRANGTHAI = 14;      // cot O trong "dữ liệu đơn" (Q = DON_COL_GHICHU, A = STT) — 3 cot KHONG tham gia so khop
var POS_DEDUP_MAX_DELETE = 3000; // toi da dong xoa/lan chay (con du thi lan sau — nhap file / trigger — don tiep), tranh qua gio Apps Script
function _posDedupKeyParts_(row) {
  var cols = [];
  for (var j = 1; j < DON_CHITIET_WIDTH; j++) {
    if (j === POS_COL_TRANGTHAI || j === DON_COL_GHICHU) continue;
    var v = row[j];
    if (j === 1) cols.push(normOrderDate_(v));                                  // chi NGAY; gio tach rieng (hm) de chiu lech
    else if (j === 4) cols.push(normPhone_(String(v == null ? '' : v)));        // 837923113 == 0837923113
    else if (j === 11 || j === 12) cols.push(String(_normMoney_(v)));           // gia sau giam / COD: "6.950.000" == 6950000
    else cols.push(_normTxt_(_impCellStr_(v)));
  }
  return { k: 'pd|' + cols.join('|'), hm: _impHm_(row[1]) };
}
// preferRows (tuy chon) = { soDongSheet: true } — cac dong file Pos vua nhap KHOP: gia tri Trang thai/Ghi chu cua dong do la MOI NHAT (file la nguon
// su that), uu tien hon quy tac 'dong cuoi nhom'. Neu khong, sau khi nhap file cap nhat dong DAU, dong cuoi (cu) se ghi de nguoc lai.
function _dedupePosRelaxedInSheet_(sh, preferRows) {
  var res = { deleted: 0, groups: 0, updatedCells: 0 };
  if (!sh) return res;
  var last = sh.getLastRow();
  if (last < 3) return res;   // can >=2 dong du lieu moi co the trung
  var width = Math.min(DON_CHITIET_WIDTH, sh.getMaxColumns());
  var vals = sh.getRange(2, 1, last - 1, width).getValues();
  var idx = {}, clusters = [];
  for (var i = 0; i < vals.length; i++) {
    var row = vals[i];
    while (row.length < DON_CHITIET_WIDTH) row.push('');
    if (_rowIsBlank_(row)) continue;
    // Dong khong co SDT va khong du (ten + san pham): khong du dinh danh don -> KHONG dung vao (vd dong 'Tong', dong noi tiep)
    if (!normPhone_(String(row[4] == null ? '' : row[4])) && !(_normTxt_(row[3]) && _normTxt_(row[8]))) continue;
    var pk = _posDedupKeyParts_(row), hit = _impFindExist_(idx, pk);
    if (!hit) { hit = { hm: pk.hm, rows: [i] }; (idx[pk.k] = idx[pk.k] || []).push(hit); clusters.push(hit); }
    else { hit.rows.push(i); if (_impHmUnknown_(hit.hm) && !_impHmUnknown_(pk.hm)) hit.hm = pk.hm; }
  }
  var now = new Date(), delRows = [], backup = [], updLog = [], plans = [], planned = 0;
  for (var c = 0; c < clusters.length; c++) {
    var cl = clusters[c];
    if (cl.rows.length < 2) continue;
    var room = POS_DEDUP_MAX_DELETE - planned;
    if (room <= 0) break;
    if (cl.rows.length - 1 > room) cl.rows = cl.rows.slice(0, 1 + room);   // nhom khong lo: xu ly 1 phan, phan con lai de lan chay sau
    planned += cl.rows.length - 1;
    var keep = cl.rows[0], cellPlan = [], src = -1;
    if (preferRows) { for (var q2 = cl.rows.length - 1; q2 >= 0; q2--) if (preferRows[cl.rows[q2] + 2]) { src = q2; break; } }
    [POS_COL_TRANGTHAI, DON_COL_GHICHU].forEach(function (j) {
      if (src >= 0) {                                                      // co dong khop file Pos: chi lay gia tri cua dong do
        var pv = vals[cl.rows[src]][j];
        if (src > 0 && _impCellStr_(pv).trim() !== '' && !_impCellEq_(vals[keep][j], pv)) cellPlan.push({ j: j, oldV: vals[keep][j], newV: pv });
        return;
      }
      for (var q = cl.rows.length - 1; q >= 0; q--) {                      // dong MOI NHAT co gia tri khong rong
        var cv = vals[cl.rows[q]][j];
        if (_impCellStr_(cv).trim() === '') continue;
        if (q > 0 && !_impCellEq_(vals[keep][j], cv)) cellPlan.push({ j: j, oldV: vals[keep][j], newV: cv });
        return;                                                             // q === 0: dong giu lai da la moi nhat
      }
    });
    plans.push({ keep: keep, cl: cl, cellPlan: cellPlan });
  }
  if (!plans.length) return res;
  // 1) SAO LUU truoc: nguyen dong bi xoa. Loi sao luu -> KHONG xoa/ghi gi.
  plans.forEach(function (p) {
    for (var d = 1; d < p.cl.rows.length; d++) {
      var ri = p.cl.rows[d];
      backup.push([now, ri + 2, p.keep + 2, 'pos-dedupe', JSON.stringify(vals[ri].map(_impCellStr_)).substring(0, 45000)]);
    }
  });
  try {
    var lg = getSheet_(SH_POS_DEDUP_LOG, POS_DEDUP_LOG_HEADERS);
    lg.getRange(lg.getLastRow() + 1, 1, backup.length, POS_DEDUP_LOG_HEADERS.length).setValues(backup);
  } catch (eBk) { return res; }
  // 2) GHI DE Trang thai/Ghi chu vao dong giu lai (nhat ky gia tri cu o sheet SH_IMPORT_UPD_LOG nhu khi nhap file)
  plans.forEach(function (p) {
    var okPlan = true;
    p.cellPlan.forEach(function (cp) {
      try {
        var cell = sh.getRange(p.keep + 2, cp.j + 1, 1, 1);
        if (cell.getFormulas()[0][0]) return;                              // o cong thuc: khong ghi de
        cell.setValues([[cp.newV]]);
        updLog.push([now, sh.getName(), p.keep + 2, 'pos-dedupe', _impColName_(cp.j), _impCellStr_(cp.oldV), _impCellStr_(cp.newV)]);
        res.updatedCells++;
      } catch (eUp) { okPlan = false; }
    });
    if (okPlan) { for (var d = 1; d < p.cl.rows.length; d++) delRows.push(p.cl.rows[d] + 2); res.groups++; }
  });
  if (updLog.length) {
    try { var ul = getSheet_(SH_IMPORT_UPD_LOG, IMPORT_UPD_LOG_HEADERS); ul.getRange(ul.getLastRow() + 1, 1, updLog.length, IMPORT_UPD_LOG_HEADERS.length).setValues(updLog); } catch (eUl) {}
  }
  // 3) XOA tu duoi len tren, gom cac dong lien tiep thanh 1 lenh deleteRows (nhanh, khong lech chi so)
  delRows.sort(function (a, b) { return b - a; });
  var s = 0;
  while (s < delRows.length) {
    var e = s;
    while (e + 1 < delRows.length && delRows[e + 1] === delRows[e] - 1) e++;
    var cnt = e - s + 1;
    try { sh.deleteRows(delRows[e], cnt); res.deleted += cnt; } catch (eDel) {}
    s = e + 1;
  }
  return res;
}
// Nhap file Pos xong (script ghi KHONG kich hoat trigger onChange) -> don trung con sot trong sheet bang dung quy tac tren, roi xoa cache.
function _impPosCleanup_(sheetKey, sh, preferRows) {
  var r = { deleted: 0, updatedCells: 0 };
  if (sheetKey !== 'pos') return r;
  try {
    var x = _dedupePosRelaxedInSheet_(sh, preferRows);
    r.deleted = x.deleted; r.updatedCells = x.updatedCells;
    if (x.deleted || x.updatedCells) {
      sbMarkOrdersDirty_('don', 'posDedup');
      try { CacheService.getScriptCache().removeAll(['donChiTiet_v4_n', 'don_phones_v6_n', 'don_daily_v1_n']); sbBlobDrop_('donPhones'); } catch (ec) {}
      _autoDedupLog_(DON_CHITIET_SHEET, x.deleted);
    }
  } catch (e) { try { Logger.log('_impPosCleanup_ loi: ' + e); } catch (e2) {} }
  return r;
}
// Don trung Pos CO SAN ngay, khong cho nhap file/trigger. Chay lai nhieu lan van an toan.
// CHAY TAY: Apps Script Editor -> chon ham dedupePosNow (KHONG co dau _ cuoi) -> Run -> xem "Execution log". LUU Y: ham co dau _ o cuoi ten la ham RIENG TU cua Apps Script — bi AN khoi danh sach chon ham,
// khong chon/Run duoc tu Editor; vi vay moi ham can chay tay phai co 1 ham cong khai KHONG co _ o cuoi goi no (xem tools/test-gas-run-entrypoints.js).
function dedupePosNow_() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return 'Dang co thao tac khac ghi du lieu — doi vai giay roi chay lai.';
  try {
    var r = _impPosCleanup_('pos', getDTSS_().getSheetByName(DON_CHITIET_SHEET));
    return 'Da xoa ' + r.deleted + ' dong trung Pos, cap nhat ' + r.updatedCells + ' o (trang thai/ghi chu). Neu con du, chay lai (toi da ' + POS_DEDUP_MAX_DELETE + ' dong/lan).';
  } finally { lock.releaseLock(); }
}
function dedupePosNow() { Logger.log(dedupePosNow_()); }   // CHAY TAY tu Editor (ham cong khai — xem ghi chu o tren)
// Ham duoc Google Sheets TU GOI khi spreadsheet DT_SS_ID (chua ca Base + Pos) co bat ky thay
// doi nao (dan/nhap/xoa dong, sua 1 o...) — xem installAutoDedupTrigger_ o duoi de cai dat
// trigger nay 1 LAN. Dung LockService de tranh 2 lan chay cung luc dam vao nhau khi co nhieu
// thay doi lien tiep gan nhau (vd dan nhieu lo du lieu gan sat nhau).
function onChangeDedupTrigger_(e) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) return; // dang co lan chay khac xu ly, bo qua lan nay (se duoc don o lan thay doi tiep theo)
  try {
    var ss = getDTSS_();
    var resBase = _autoDedupExactRowsInSheet_(ss.getSheetByName(DT_TONG_SHEET), DT_TONG_WIDTH);
    _autoDedupLog_(DT_TONG_SHEET, resBase.deleted);
    // SUA 2026-10-22 (Duyen: don Pos trung): Pos dung quy tac moi _dedupePosRelaxedInSheet_ (bo qua STT/Trang thai/Ghi chu, ghi de TT/ghi chu moi nhat) thay cho 'giong y het moi cot'.
    var resPos = _dedupePosRelaxedInSheet_(ss.getSheetByName(DON_CHITIET_SHEET));
    _autoDedupLog_(DON_CHITIET_SHEET, resPos.deleted);
    if (resBase.deleted) sbMarkOrdersDirty_('dt', 'autoDedup');   // Supabase buoc 4b
    if (resPos.deleted || resPos.updatedCells) sbMarkOrdersDirty_('don', 'autoDedup');
    try {
      var cache = CacheService.getScriptCache();
      // SUA 2026-10-07: key cache dung truoc day la 'donChiTiet_v3_n' nhung readDonChiTiet_ da doi
      // sang luu duoi key 'donChiTiet_v4' tu lau (xem _cachePutBig_('donChiTiet_v4',...) o tren) —
      // xoa nham key cu 'v3_n' khong con ton tai KHONG lam gi ca, nen cache 'v4' van song toi het
      // 90s TTL du sheet Pos vua bi xoa dong trung, khien bao cao B/E/F/G co the tam thoi van hien
      // dong da bi xoa. _cacheGetBig_ chi can mat key "<key>_n" la coi nhu cache rong (xem ham do),
      // nen chi can xoa dung '_n' cua key HIEN TAI 'donChiTiet_v4' la du, khong can xoa tung manh.
      if (resPos.deleted || resPos.updatedCells) { cache.removeAll(['donChiTiet_v4_n', 'don_phones_v6_n', 'don_daily_v1_n']); sbBlobDrop_('donPhones'); } // force doc lai sheet Pos ngay, khong doi het 90s cache
      if (resBase.deleted) cache.removeAll(['srptOptions_v3', 'orders_v1_n']);
    } catch (ecCache) {}
  } finally {
    lock.releaseLock();
  }
}
// CHAY 1 LAN DUY NHAT tu Apps Script Editor (chon ham "installAutoDedupTrigger" — KHONG co dau _ cuoi, hoac "chayCaiDatTrigger" — trong dropdown
// -> bam Run, lan dau se hoi cap quyen thi Allow) de cai dat trigger "On change" cho spreadsheet
// DT_SS_ID. Trigger nay la installable trigger, TON TAI DOC LAP voi cac lan deploy Web App ve
// sau (khong bi mat khi dan de code moi + Deploy New version) — nen KHONG can chay lai ham nay
// moi lan sua code, chi can chay 1 LAN duy nhat. Ham tu kiem tra truoc, chay lai nhieu lan van
// an toan (khong tao trigger trung).
function installAutoDedupTrigger_() {
  var ss = getDTSS_();
  var existing = ScriptApp.getProjectTriggers().filter(function (t) {
    return t.getHandlerFunction() === 'onChangeDedupTrigger_' && t.getTriggerSourceId() === ss.getId();
  });
  if (existing.length) return 'Trigger "onChangeDedupTrigger_" da ton tai (' + existing.length + '), khong tao them.';
  ScriptApp.newTrigger('onChangeDedupTrigger_').forSpreadsheet(ss).onChange().create();
  return 'Da tao trigger "On change" cho spreadsheet DT_SS_ID (' + ss.getId() + ') thanh cong.';
}
function removeAutoDedupTrigger_() {
  var n = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'onChangeDedupTrigger_') { ScriptApp.deleteTrigger(t); n++; } });
  return 'Da go ' + n + ' trigger "On change" don trung.';
}
// Ham CONG KHAI (khong co _ cuoi) de chay tay tu Editor — ket qua ghi vao Execution log.
function installAutoDedupTrigger() { Logger.log(installAutoDedupTrigger_()); }
function removeAutoDedupTrigger() { Logger.log(removeAutoDedupTrigger_()); }

// ═══ NHAP DU LIEU BASE/POS TU FILE EXPORT (thay copy tay vao Google Sheet) — them 2026-10-07 theo
// yeu cau Duyen: "tạo 1 mục up data base pos lên CRM, nối tiếp vào 2 sheet [...] base là DT tổng
// và pos là dữ liệu đơn". Client (index.html, renderSalesReportTabI_/_impUpload) doc file Excel
// bang SheetJS, GUI NGUYEN mang 2 chieu (header + cot rong thua da bi cat o client) len day qua
// action 'importSheetRows'. Ham nay CHI ghi noi tiep (append) — khong bao gio ghi de/xoa du lieu
// cu, an toan voi sheet dang duoc nhan vien thao tac truc tiep hang ngay.
// SUA 2026-10-08 — KHOA KHU TRUNG THEO DON (khong con chi so khop "giong het moi cot").
// NGUYEN NHAN GOC cua loi "nhap lai file Excel van them don trung -> doanh thu x2": truoc day chi khu
// trung TUYET DOI (moi cot giong y het, xem _rowKeyExact_). Nhung nhan vien sua tay cac cot ben phai
// (Giao cho / Giai doan / Trang thai / Ghi chu) tren Sheet, va file export moi cung co the doi gia tri
// (trang thai don, dinh dang so "1,200,000" vs 1200000, ngay dang chuoi vs Date...) -> cung 1 don
// nhung KHAC o 1 cot la hoi tiet -> khong bi coi la trung -> ghi them dong thu 2 -> doanh thu x2.
// Cach moi: tinh KHOA DON da chuan hoa cho dong trong file VA dong da co san trong Sheet, bo qua dong
// nao khoa da ton tai (khong ghi de/khong xoa dong cu).
//  - Base (DT TONG): ID don (cot T) neu co; thieu ID thi SDT + ngay tao + thoi gian HT + gia tri don + san pham.
//  - Pos (du lieu don): khong co cot ID, cot A (STT) doi moi lan export nen BO QUA; dung ngay+gio tao,
//    SDT, ten khach, san pham, ma SP, so luong, gia tri sau giam, COD.
function _impHm_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    if (isNaN(v.getTime())) return '';
    var sh = new Date(v.getTime() + VN_OFFSET_MS);
    return String(sh.getUTCHours()).padStart(2, '0') + ':' + String(sh.getUTCMinutes()).padStart(2, '0');
  }
  var m = String(v == null ? '' : v).trim().match(/\s(\d{1,2}):(\d{2})/);
  return m ? String(m[1]).padStart(2, '0') + ':' + m[2] : '';
}
// SUA 2026-10-20 (HANDOFF: xem truoc nhap Pos bao "0 da co / 1.436 moi"): NGUYEN NHAN GOC = khoa Pos co GIO:PHUT (_impHm_) nhung file Excel chi co NGAY
// (gio rong) con dong da co trong Sheet co gio that hoac '00:00' -> khoa KHAC nhau -> don nao cung bi coi la moi (nhap that se them TRUNG toan bo).
// Nay khoa tach 2 phan: k = khoa KHONG co gio, hm = gio:phut. "Chua biet gio" (hm rong hoac '00:00' = Excel/Sheet luu ngay khong gio) khop voi MOI gio cua
// cung don; 2 gio THAT khac nhau (vd 09:15 va 14:40, cung khach/san pham/gia) van la 2 don rieng. full = khoa day du dang cu (giu cho test/nhat ky).
function _impHmUnknown_(hm) { return hm === '' || hm === '00:00'; }
function _impHmCompat_(a, b) { return a === b || _impHmUnknown_(a) || _impHmUnknown_(b); }
function _impOrderKeyParts_(sheetKey, row) {
  if (sheetKey === 'base') {
    var id = String(row[DT_COL_ID] == null ? '' : row[DT_COL_ID]).trim(), kb;
    if (id) kb = 'id|' + id;
    else {
      var ph = normPhone_(String(row[DT_COL_PHONE] || ''));
      kb = !ph ? 'x|' + _rowKeyExact_(row) : 'f|' + ph + '|' + normOrderDate_(row[DT_COL_NGAYTAO]) + '|' + normOrderDate_(row[DT_COL_THOIGIANHT]) + '|' +
        _normMoney_(row[DT_COL_GIATRIDON]) + '|' + _normTxt_(row[DT_COL_SANPHAM]);
    }
    // alt = khoa theo SDT+ngay+tien+SP: dung de khop dong cu CHUA co ID (cot T rong) voi dong file co ID — tranh coi la don moi roi them TRUNG (don cu van 'Dang xu ly').
    var ph2 = normPhone_(String(row[DT_COL_PHONE] || ''));
    var alt = (id && ph2) ? 'f|' + ph2 + '|' + normOrderDate_(row[DT_COL_NGAYTAO]) + '|' + normOrderDate_(row[DT_COL_THOIGIANHT]) + '|' + _normMoney_(row[DT_COL_GIATRIDON]) + '|' + _normTxt_(row[DT_COL_SANPHAM]) : '';
    return { k: kb, hm: '', full: kb, id: id, alt: alt };
  }
  var phP = normPhone_(String(row[4] || ''));
  var nameP = _normTxt_(row[3]), spP = _normTxt_(row[8]);
  if (!phP && !nameP && !spP) { var kx = 'x|' + _rowKeyExact_(row); return { k: kx, hm: '', full: kx }; }
  var dP = normOrderDate_(row[1]), hm = _impHm_(row[1]);
  var rest = phP + '|' + nameP + '|' + spP + '|' + _normTxt_(row[9]) + '|' + _normTxt_(row[10]) + '|' + _normMoney_(row[11]) + '|' + _normMoney_(row[12]);
  return { k: 'p|' + dP + '|' + rest, hm: hm, full: 'p|' + dP + '|' + hm + '|' + rest };
}
function _impOrderKey_(sheetKey, row) { return _impOrderKeyParts_(sheetKey, row).full; }
// Tim dong da co (idx[k] = [{hm, ...}]) khop khoa pe: uu tien cung gio y het, sau do gio tuong thich (1 ben chua biet gio).
function _impFindExist_(idx, pe) {
  var list = idx[pe.k], i;
  if (!list) return null;
  for (i = 0; i < list.length; i++) if (list[i].hm === pe.hm) return list[i];
  for (i = 0; i < list.length; i++) if (_impHmCompat_(list[i].hm, pe.hm)) return list[i];
  return null;
}

// ═══ CAP NHAT DON CU KHI FILE MOI DOI (them 2026-10-20 theo yeu cau Duyen) ═══
// Khi nhap file ma don DA CO (cung khoa don) nhung file moi co gia tri KHAC o 1 so cot -> cap nhat dung o do.
// AN TOAN: (1) chi ghi o co gia tri MOI KHAC RONG va KHAC gia tri cu (so sanh da chuan hoa: ngay/tien/chu); KHONG BAO GIO
// xoa trang o cu; (2) KHONG ghi de o dang la CONG THUC; (3) bo cot STT cua Pos (doi moi lan export) va cot Ma bo dem cua Base;
// (4) moi o doi deu ghi NHAT KY gia tri cu -> moi de khoi phuc (sheet SH_IMPORT_UPD_LOG); (5) toi da IMPORT_UPD_MAX_ROWS dong/lan.
var SH_IMPORT_UPD_LOG = 'Nhật ký cập nhật nhập file';
var IMPORT_UPD_LOG_HEADERS = ['thoiGian', 'sheet', 'dong', 'khoaDon', 'cot', 'giaTriCu', 'giaTriMoi'];
var IMPORT_UPD_MAX_ROWS = 1500;
function _impColName_(j) { var n = j + 1, o = ''; while (n > 0) { var m = (n - 1) % 26; o = String.fromCharCode(65 + m) + o; n = Math.floor((n - 1) / 26); } return o; }
function _impCellStr_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') return isNaN(v.getTime()) ? '' : v.toISOString();
  return String(v == null ? '' : v);
}
function _impCellEq_(a, b) {
  var sa = _impCellStr_(a).trim(), sb = _impCellStr_(b).trim();
  if (sa === '' && sb === '') return true;
  var da = Object.prototype.toString.call(a) === '[object Date]' || /^\d{1,2}\/\d{1,2}\/\d{4}/.test(sa);
  var db = Object.prototype.toString.call(b) === '[object Date]' || /^\d{1,2}\/\d{1,2}\/\d{4}/.test(sb);
  if (da && db) {
    if (normOrderDate_(a) !== normOrderDate_(b)) return false;
    var ha = _impHm_(a), hb = _impHm_(b);
    return ha === hb || ha === '' || hb === '' || ((ha === '00:00' || ha === '') && (hb === '00:00' || hb === ''));
  }
  var numRe = /^[\d.,\s₫đĐ]+$/;
  if (numRe.test(sa) && numRe.test(sb)) {
    var na = sa.replace(/[.,\s₫đĐ]/g, '').replace(/^0+/, ''), nb = sb.replace(/[.,\s₫đĐ]/g, '').replace(/^0+/, '');
    return na === nb;
  }
  return _normTxt_(sa) === _normTxt_(sb);
}
// So sanh 1 dong file voi dong da co -> danh sach { j, oldV, newV } (chi o moi khac rong va khac cu).
function _impDiffRow_(sheetKey, oldVals, newRow, width) {
  var out = [], lim = Math.min(width, oldVals.length);
  for (var j = 0; j < lim; j++) {
    if (sheetKey === 'pos' && j === 0) continue;               // STT doi moi lan export
    if (sheetKey === 'base' && j === DT_COL_BODEM) continue;   // Ma bo dem: noi bo
    var nv = newRow[j];
    if (nv === '' || nv === null || nv === undefined || _impCellStr_(nv).trim() === '') continue;   // khong bao gio xoa trang o cu
    if (!_impCellEq_(oldVals[j], nv)) out.push({ j: j, oldV: oldVals[j], newV: nv });
  }
  return out;
}

// Ap ke hoach cap nhat o (xem doImportSheetRowsLocked_). GOM THEO COT: moi cot co o can doi -> chia thanh cac CUM dong gan nhau (khoang cach <= IMPORT_UPD_RUN_GAP),
// moi cum doc values+formulas 1 lan, vá o can doi (BO QUA o la cong thuc), ghi lai ca cum 1 lan. Dong nam xen giua cum duoc ghi lai Y NGUYEN (cong thuc||gia tri) nen khong doi.
// Chi dung 1 cot/lan de hep pham vi ghi lai (cot Trang thai/Ghi chu/Giai doan... deu la chu, khong dung toi cot SDT tru khi file doi dung cot do).
// Ngan sach thoi gian: qua IMPORT_UPD_BUDGET_MS thi dung, so o chua ap tinh vao 'overTime' (nhap lai cung file de cap nhat tiep — an toan vi o da doi se khong con khac).
var IMPORT_UPD_RUN_GAP = 40;
var IMPORT_UPD_BUDGET_MS = 240000;
function _impApplyUpdPlan_(sh, updPlan, t0) {
  var out = { updatedRows: 0, updatedCells: 0, overTime: 0, logRows: [], now: new Date() };
  var byCol = {};
  updPlan.forEach(function (pl) { pl.diffs.forEach(function (d) { (byCol[d.j] = byCol[d.j] || []).push({ r: pl.r, key: pl.key, d: d }); }); });
  var rowDone = {}, stopped = false;
  Object.keys(byCol).map(Number).sort(function (a, b) { return a - b; }).forEach(function (j) {
    var cells = byCol[j].sort(function (a, b) { return a.r - b.r; });
    var runs = [], cur = null;
    cells.forEach(function (c) {
      if (cur && c.r - cur.last <= IMPORT_UPD_RUN_GAP) { cur.items.push(c); cur.last = c.r; }
      else { cur = { first: c.r, last: c.r, items: [c] }; runs.push(cur); }
    });
    runs.forEach(function (run) {
      if (stopped || (Date.now() - t0) > IMPORT_UPD_BUDGET_MS) { stopped = true; out.overTime += run.items.length; return; }
      var n = run.last - run.first + 1, rng = sh.getRange(run.first, j + 1, n, 1);
      var curV = rng.getValues(), curF = rng.getFormulas(), block = [], changed = 0, k;
      for (k = 0; k < n; k++) block.push([curF[k][0] ? curF[k][0] : curV[k][0]]);
      run.items.forEach(function (c) {
        if (curF[c.r - run.first][0]) return;                 // o dang la cong thuc: KHONG ghi de
        block[c.r - run.first][0] = c.d.newV; changed++;
        out.logRows.push([out.now, sh.getName(), c.r, c.key, _impColName_(j), _impCellStr_(c.d.oldV), _impCellStr_(c.d.newV)]);
        rowDone[c.r] = true;
      });
      if (changed) { rng.setValues(block); out.updatedCells += changed; }
    });
  });
  out.updatedRows = Object.keys(rowDone).length;
  return out;
}
function doImportSheetRows_(sheetKey, rows, dryRun, updateExisting, who) {
  if (!Array.isArray(rows) || !rows.length) return jsonOut_({ error: 'Không có dòng nào để nhập.' });
  var sheetName = sheetKey === 'pos' ? DON_CHITIET_SHEET : (sheetKey === 'base' ? DT_TONG_SHEET : '');
  if (!sheetName) return jsonOut_({ error: 'Tham số sheet không hợp lệ (chỉ nhận "base" hoặc "pos").' });
  var ss = getDTSS_();
  var sh = ss.getSheetByName(sheetName);
  if (!sh) return jsonOut_({ error: 'Không tìm thấy sheet "' + sheetName + '" trong Google Sheet.' });

  // Khoa: bam "Nhap" 2 lan / 2 admin nhap cung luc khong duoc cung doc-roi-ghi (se cung thay "chua co" -> ghi 2 lan).
  var impLock = LockService.getScriptLock();
  if (!impLock.tryLock(25000)) return jsonOut_({ error: 'Hệ thống đang xử lý 1 lần nhập khác — đợi vài giây rồi bấm lại (KHÔNG bấm liên tục).' });
  try {
    return doImportSheetRowsLocked_(sheetKey, sheetName, sh, rows, dryRun === true, updateExisting === true, who);
  } finally {
    try { impLock.releaseLock(); } catch (eRel) {}
  }
}
function doImportSheetRowsLocked_(sheetKey, sheetName, sh, rows, dryRun, updateExisting, who) {
  var width = 0;
  for (var i = 0; i < rows.length; i++) {
    if (!Array.isArray(rows[i])) return jsonOut_({ error: 'Dữ liệu dòng ' + (i + 1) + ' không đúng định dạng (không phải mảng).' });
    width = Math.max(width, rows[i].length);
  }
  if (width < 1 || width > 40) return jsonOut_({ error: 'Số cột dữ liệu không hợp lệ (' + width + ') — kiểm tra lại file.' });

  // Khu trung NGAY TRONG CHINH FILE dang nhap (vd lo xuat 2 lan trung 1 doan ngay) — chi so sanh
  // gia tri THO (chuoi/so) nhan tu JSON cua client, CHUA lien quan Date object cua Google Sheet
  // (xem giai thich ky hon o duoi, truoc khi goi _autoDedupExactRowsInSheet_).
  var toWrite = [], seenInFile = {}, skippedDupInFile = 0;
  for (var r = 0; r < rows.length; r++) {
    var row = rows[r].slice(0, width);
    while (row.length < width) row.push('');
    if (_rowIsBlank_(row)) continue;
    var key = JSON.stringify(row);
    if (seenInFile[key]) { skippedDupInFile++; continue; }
    seenInFile[key] = true;
    toWrite.push(row);
  }
  // Bo cac dong DON DA CO SAN trong Sheet (theo khoa don chuan hoa — xem _impOrderKey_). Doc lai chinh
  // Sheet (khong tin cache) trong luc dang giu khoa.
  var keyW = (sheetKey === 'pos') ? DON_CHITIET_WIDTH : DT_TONG_WIDTH;
  var _impT0 = Date.now();   // PERF (xem Apps Script -> Executions): do thoi gian doc+doi chieu de truy nguyen nhan neu nhap file cham
  var existIdx = {}, updPlan = [], updDone = {}, updCells = 0, updOverLimit = 0, matchedRows = {};
  var lastNow = sh.getLastRow();
  if (lastNow >= 2) {
    var readW = Math.min(Math.max(keyW, width), sh.getMaxColumns());
    var exVals = sh.getRange(2, 1, lastNow - 1, readW).getValues();
    for (var e = 0; e < exVals.length; e++) {
      var er = exVals[e];
      if (_rowIsBlank_(er)) continue;
      while (er.length < keyW) er.push('');
      var pe0 = _impOrderKeyParts_(sheetKey, er);
      var ent0 = { hm: pe0.hm, r: e + 2, vals: updateExisting ? er : null };   // moi dong cua khoa; khop theo khoa + gio (_impFindExist_)
      (existIdx[pe0.k] = existIdx[pe0.k] || []).push(ent0);
      if (sheetKey === 'base' && !pe0.id && pe0.k.indexOf('f|') === 0) ent0.noId = true;   // dong cu chua co ID: file co ID van khop duoc qua khoa 'f|' (xem alt)
    }
  }
  var _impTRead = Date.now() - _impT0;
  var fresh = [], skippedExisting = 0, seenIdx = {};
  for (var w = 0; w < toWrite.length; w++) {
    var kr = toWrite[w].slice(0);
    while (kr.length < keyW) kr.push('');
    var pk2 = _impOrderKeyParts_(sheetKey, kr), k2 = pk2.full, hit = _impFindExist_(existIdx, pk2);
    if (!hit && pk2.alt && existIdx[pk2.alt]) {   // dong cu khong co ID -> khop theo SDT+ngay+tien+SP (chi dong cu THIEU ID)
      var al = existIdx[pk2.alt];
      for (var ai = 0; ai < al.length; ai++) if (al[ai].noId) { hit = al[ai]; break; }
    }
    if (hit) {
      skippedExisting++;
      matchedRows[hit.r] = true;   // 2026-10-22: dong file Pos khop -> gia tri dong nay la moi nhat khi don trung (xem _dedupePosRelaxedInSheet_ preferRows)
      if (updateExisting && hit.vals && !updDone[hit.r]) {
        updDone[hit.r] = true;
        var df = _impDiffRow_(sheetKey, hit.vals, toWrite[w], width);
        if (df.length) {
          if (updPlan.length >= IMPORT_UPD_MAX_ROWS) updOverLimit++;
          else { updPlan.push({ r: hit.r, key: k2, diffs: df }); updCells += df.length; }
        }
      }
      continue;
    }
    if (_impFindExist_(seenIdx, pk2)) { skippedDupInFile++; continue; }
    (seenIdx[pk2.k] = seenIdx[pk2.k] || []).push({ hm: pk2.hm });
    fresh.push(toWrite[w]);
  }
  toWrite = fresh;
  try { Logger.log('PERF importSheetRows ' + sheetKey + ' sheetRows=' + (lastNow - 1) + ' fileRows=' + rows.length + ' readMs=' + _impTRead + ' totalMs=' + (Date.now() - _impT0) + ' dryRun=' + dryRun); } catch (eP) {}
  // XEM TRUOC (dryRun): CHI dem, KHONG ghi gi — client hien 'se them N dong moi, bo qua M don da co' de admin xac nhan truoc khi nhap that.
  if (dryRun) return jsonOut_({ ok: true, dryRun: true, wouldWrite: toWrite.length, skippedDupInFile: skippedDupInFile, skippedExisting: skippedExisting, readRows: rows.length,
    wouldUpdateRows: updPlan.length, wouldUpdateCells: updCells, updateOverLimit: updOverLimit });
  // CAP NHAT don cu (neu client bat updateExisting): chi ghi o doi, giu nguyen cong thuc, ghi nhat ky gia tri cu.
  var updatedRows = 0, updatedCells = 0, updLogFrom = 0, updLogCount = 0;
  if (updPlan.length) {
    // SUA 2026-10-24 (Duyen: up file Pos 15-24/10 = 897 dong bao 'Failed to fetch', up 1 ngay thi duoc): NGUYEN NHAN GOC = vong cap nhat cu goi
    // getRange+getValues+getFormulas+setValues RIENG cho TUNG don (toi 1.500 don x 4 loi goi API ~ vai phut) -> vuot gioi han thoi gian Apps Script
    // -> may chu tra trang loi cua Google (khong co header CORS) -> trinh duyet bao 'Failed to fetch'/CORS. File nhieu ngay co hang tram don CU doi trang thai
    // nen moi lo; file 1 ngay chi vai don nen nhanh. Nay gom theo COT + cum dong lien nhau: doc/ghi ca cum bang 3 loi goi (xem _impApplyUpdPlan_), co ngan sach thoi gian.
    var ap = _impApplyUpdPlan_(sh, updPlan, _impT0);
    updatedRows = ap.updatedRows; updatedCells = ap.updatedCells; updOverLimit += ap.overTime;
    var logRows = ap.logRows, nowU = ap.now;
    if (logRows.length) {
      try { var lgS = getSheet_(SH_IMPORT_UPD_LOG, IMPORT_UPD_LOG_HEADERS); updLogFrom = lgS.getLastRow() + 1; lgS.getRange(updLogFrom, 1, logRows.length, IMPORT_UPD_LOG_HEADERS.length).setValues(logRows); updLogCount = logRows.length; } catch (eLg) { updLogFrom = 0; updLogCount = 0; }
    }
    SpreadsheetApp.flush();
  }
  if (!toWrite.length) {
    if (updatedRows) { sbMarkOrdersDirty_(sheetName === DON_CHITIET_SHEET ? 'don' : 'dt', 'import'); try { var c0 = CacheService.getScriptCache(); if (sheetName === DON_CHITIET_SHEET) { c0.removeAll(['donChiTiet_v4_n', 'don_phones_v6_n', 'don_daily_v1_n']); sbBlobDrop_('donPhones'); } else c0.removeAll(['srptOptions_v3', 'orders_v1_n']); } catch (e0) {} }
    var batchId0 = updatedRows ? _impBatchLog_(sheetName, sheetKey, 0, [], updLogFrom, updLogCount, who) : '';
    var ddPos0 = _impPosCleanup_(sheetKey, sh, matchedRows);   // 2026-10-22: Pos -> don them don trung con sot (khac nhau chi o STT/Trang thai/Ghi chu), ke ca khi khong co dong moi
    return jsonOut_({ ok: true, written: 0, skippedDupInFile: skippedDupInFile, skippedExisting: skippedExisting, dedupedAfter: ddPos0.deleted, updatedRows: updatedRows, updatedCells: updatedCells, updateOverLimit: updOverLimit, batchId: batchId0 });
  }

  var rowsBefore = sh.getLastRow();
  sh.getRange(rowsBefore + 1, 1, toWrite.length, width).setValues(toWrite);
  SpreadsheetApp.flush();
  // KIEM TRA SAU GHI: so dong cuoi sheet phai tang DUNG bang so dong vua them, neu khong bao loi ro (khong im lang).
  var rowsAfter = sh.getLastRow();
  if (rowsAfter < rowsBefore + toWrite.length) return jsonOut_({ error: 'Ghi xong nhưng số dòng trên Sheet không tăng đủ (trước ' + rowsBefore + ', sau ' + rowsAfter + ', cần +' + toWrite.length + ') — KIỂM TRA sheet "' + sheetName + '" trước khi nhập lại.' });

  // SUA 2026-10-20 (Duyen: 'up du lieu khong duoc lam mat du lieu cu'): BO buoc _autoDedupExactRowsInSheet_ tren CA sheet
  // sau khi ghi. NGUYEN NHAN GOC rui ro: ham do quet TOAN BO sheet (khong chi dong vua nhap) va XOA dong 'giong y het
  // trong N cot dau' — co the xoa dong CU (vd 2 dong cu chi khac nhau o cot nhan vien nhap them ben phai N cot, hoac dong
  // cu da co ghi chu) chi vi lan nhap nay. Khong con can thiet: dong moi da duoc loc theo KHOA DON chuan hoa (_impOrderKey_,
  // thô hơn khop tuyet doi nen da bat moi dong trung) ngay tren — nhap lai file cu = bo qua het, khong xoa gi.
  // Nhap file CHI THEM dong moi; tuyet doi khong xoa/ghi de dong cu. (Trigger onChange xoa trung tuyet doi van la co che
  // rieng, khong chay khi script ghi.)
  var dedupRes = { deleted: 0, groupCount: 0 };
  sbMarkOrdersDirty_(sheetName === DON_CHITIET_SHEET ? 'don' : 'dt', 'import');   // Supabase buoc 4b

  try {
    var cache = CacheService.getScriptCache();
    if (sheetName === DON_CHITIET_SHEET) { cache.removeAll(['donChiTiet_v4_n', 'don_phones_v6_n', 'don_daily_v1_n']); sbBlobDrop_('donPhones'); }
    else cache.removeAll(['srptOptions_v3', 'orders_v1_n']);
  } catch (ec) {}

  var batchId = _impBatchLog_(sheetName, sheetKey, rowsBefore + 1, toWrite.map(function (wr) { var pr = wr.slice(0); while (pr.length < keyW) pr.push(''); return pr; }), updLogFrom, updLogCount, who);
  var ddPos = _impPosCleanup_(sheetKey, sh, matchedRows);   // 2026-10-22: sau khi ghi + nhat ky lan nhap (undo dinh vi theo DAU VAN, khong theo vi tri)
  return jsonOut_({ ok: true, written: toWrite.length, skippedDupInFile: skippedDupInFile, skippedExisting: skippedExisting, dedupedAfter: dedupRes.deleted + ddPos.deleted, updatedRows: updatedRows, updatedCells: updatedCells, updateOverLimit: updOverLimit, batchId: batchId });
}

// ═══ CAP NHAT "KENH BAN" (cot M) CUA BASE TU "BAO CAO NGUON" XUAT TU BASE (them 2026-11-21 theo yeu cau Duyen) ═══
// Duyen: don Pos co nguon nhung don Base tuong ung KHONG co Kenh ban -> se xuat them 1 bao cao nguon tu Base, cho CRM cap nhat nguon len NHU "update data base".
// Khop don theo MA DON (cot T 'ID') HOAC MA BO DEM (cot U) — KHONG khop theo SDT/ngay (de nham khi 1 khach mua nhieu don cung ngay). CHI ghi cot M (Kenh ban).
// AN TOAN giong nhap Base (doImportSheetRowsLocked_): (1) o nguon trong trong file -> BO QUA, khong bao gio xoa trang o cu; (2) khong ghi de o la CONG THUC;
// (3) gia tri cu ghi vao "Nhat ky cap nhat nhap file" + tao 1 lan nhap trong "Nhat ky lan nhap" -> HOAN TAC duoc nhu moi lan nhap khac;
// (4) 1 ma khop >1 dong Base, hoac cung 1 ma ma file ghi 2 nguon khac nhau -> BO QUA va bao so luong (khong doan); (5) toi da IMPORT_UPD_MAX_ROWS dong/lan (nhap lai file de lam tiep);
// (6) co xem truoc (dryRun). Client (js/11 _impUploadBaseSrc) tu do cot theo TEN tieu de roi chi gui cac cap {ma, kenh}.
var BASESRC_MAX_ITEMS = 50000;
function _bsKey_(v) {   // khoa khop: bo khoang trang, HOA; ma toan so thi bo so 0 dau (Excel hay lam mat/them so 0)
  var t = String(v == null ? '' : v).replace(/\s+/g, '').toUpperCase();
  return /^\d+$/.test(t) ? t.replace(/^0+(?=\d)/, '') : t;
}
function doImportBaseSource_(items, dryRun, who) {
  if (!Array.isArray(items) || !items.length) return jsonOut_({ error: 'Không có dòng nào để cập nhật.' });
  if (items.length > BASESRC_MAX_ITEMS) return jsonOut_({ error: 'File quá lớn (' + items.length + ' dòng, tối đa ' + BASESRC_MAX_ITEMS + ') — chia nhỏ file rồi nhập lại.' });
  var sh = getDTSS_().getSheetByName(DT_TONG_SHEET);
  if (!sh) return jsonOut_({ error: 'Không tìm thấy sheet "' + DT_TONG_SHEET + '" trong Google Sheet.' });
  var impLock = LockService.getScriptLock();   // dung chung khoa voi nhap file / hoan tac: khong 2 lan ghi DT TONG cung luc
  if (!impLock.tryLock(25000)) return jsonOut_({ error: 'Hệ thống đang xử lý 1 lần nhập khác — đợi vài giây rồi bấm lại (KHÔNG bấm liên tục).' });
  try {
    return doImportBaseSourceLocked_(sh, items, dryRun === true, who);
  } finally {
    try { impLock.releaseLock(); } catch (eRel) {}
  }
}
function doImportBaseSourceLocked_(sh, items, dryRun, who) {
  var t0 = Date.now();
  var byKey = {}, order = [], noKey = 0, emptyKenh = 0, conflictInFile = 0;
  for (var i = 0; i < items.length; i++) {
    var it = items[i] || {};
    var k = _bsKey_(it.ma), kenh = String(it.kenh == null ? '' : it.kenh).trim();
    if (!k) { noKey++; continue; }
    if (!kenh) { emptyKenh++; continue; }
    var cur0 = byKey[k];
    if (!cur0) { byKey[k] = { ma: String(it.ma).trim(), kenh: kenh, conflict: false }; order.push(k); }
    else if (_normTxt_(cur0.kenh) !== _normTxt_(kenh)) cur0.conflict = true;   // cung ma, 2 nguon khac nhau trong file -> khong biet tin cai nao
  }
  var lastNow = sh.getLastRow();
  var readW = Math.min(Math.max(DT_TONG_WIDTH, DT_COL_BODEM + 1), sh.getMaxColumns());   // cot U (Ma bo dem) nam NGOAI A:T nen doc them 1 cot
  var vals = lastNow >= 2 ? sh.getRange(2, 1, lastNow - 1, readW).getValues() : [];
  var idx = {};
  function addIdx(key, rn) { if (!key) return; var a = idx[key] || (idx[key] = []); if (a.indexOf(rn) === -1) a.push(rn); }
  for (var e = 0; e < vals.length; e++) {
    var er = vals[e];
    if (_rowIsBlank_(er)) continue;
    addIdx(_bsKey_(er[DT_COL_ID]), e + 2);
    if (er.length > DT_COL_BODEM) addIdx(_bsKey_(er[DT_COL_BODEM]), e + 2);
  }
  var plan = [], same = 0, unmatched = 0, ambiguous = 0, overLimit = 0, unSample = [], ambSample = [], preview = [];
  // Gom theo DONG Base: 1 don co the bi file nhac 2 lan (1 dong theo ma don, 1 dong theo ma bo dem). Cung nguon -> gop; 2 nguon khac nhau -> BO QUA don do (khong ghi de lan luot).
  var rowT = {}, rowOrder = [];
  for (var o = 0; o < order.length; o++) {
    var key = order[o], f = byKey[key];
    if (f.conflict) { conflictInFile++; continue; }
    var hits = idx[key];
    if (!hits) { unmatched++; if (unSample.length < 10) unSample.push(f.ma); continue; }
    if (hits.length > 1) { ambiguous++; if (ambSample.length < 10) ambSample.push(f.ma); continue; }
    var rt = rowT[hits[0]];
    if (!rt) { rowT[hits[0]] = { ma: f.ma, kenh: f.kenh, conflict: false }; rowOrder.push(hits[0]); }
    else if (_normTxt_(rt.kenh) !== _normTxt_(f.kenh)) rt.conflict = true;
  }
  for (var ro = 0; ro < rowOrder.length; ro++) {
    var rn = rowOrder[ro], f2 = rowT[rn];
    if (f2.conflict) { conflictInFile++; continue; }
    var row = vals[rn - 2], curV = row[DT_COL_KENHBAN];
    if (_impCellEq_(curV, f2.kenh)) { same++; continue; }
    if (plan.length >= IMPORT_UPD_MAX_ROWS) { overLimit++; continue; }
    var padded = row.slice(0, DT_TONG_WIDTH); while (padded.length < DT_TONG_WIDTH) padded.push('');
    plan.push({ r: rn, key: _impOrderKeyParts_('base', padded).k, diffs: [{ j: DT_COL_KENHBAN, oldV: curV, newV: f2.kenh }] });
    if (preview.length < 10) preview.push({ ma: f2.ma, dong: rn, cu: _impCellStr_(curV), moi: f2.kenh });
  }
  var stats = { fileRows: items.length, matchedSame: same, unmatched: unmatched, unmatchedSample: unSample, ambiguous: ambiguous, ambiguousSample: ambSample,
                conflictInFile: conflictInFile, emptyKenh: emptyKenh, noKey: noKey, updateOverLimit: overLimit, preview: preview };
  try { Logger.log('PERF importBaseSource sheetRows=' + vals.length + ' fileRows=' + items.length + ' plan=' + plan.length + ' totalMs=' + (Date.now() - t0) + ' dryRun=' + dryRun); } catch (eP) {}
  if (dryRun) { stats.ok = true; stats.dryRun = true; stats.wouldUpdateRows = plan.length; return jsonOut_(stats); }
  var updatedRows = 0, updatedCells = 0, updLogFrom = 0, updLogCount = 0, batchId = '';
  if (plan.length) {
    var ap = _impApplyUpdPlan_(sh, plan, t0);   // gom theo cum dong lien nhau (xem _impApplyUpdPlan_) — khong lap getRange tung don
    updatedRows = ap.updatedRows; updatedCells = ap.updatedCells; stats.updateOverLimit += ap.overTime;
    if (ap.logRows.length) {
      try { var lgS = getSheet_(SH_IMPORT_UPD_LOG, IMPORT_UPD_LOG_HEADERS); updLogFrom = lgS.getLastRow() + 1; lgS.getRange(updLogFrom, 1, ap.logRows.length, IMPORT_UPD_LOG_HEADERS.length).setValues(ap.logRows); updLogCount = ap.logRows.length; } catch (eLg) { updLogFrom = 0; updLogCount = 0; }
    }
    SpreadsheetApp.flush();
    if (updatedCells) {
      sbMarkOrdersDirty_('dt', 'importBaseSource');
      try { CacheService.getScriptCache().removeAll(['srptOptions_v3', 'orders_v1_n']); } catch (ec) {}
      batchId = _impBatchLog_(DT_TONG_SHEET, 'base', 0, [], updLogFrom, updLogCount, who);   // 0 dong them, chi co o cap nhat -> hoan tac khoi phuc dung o da sua
    }
  }
  stats.ok = true; stats.updatedRows = updatedRows; stats.updatedCells = updatedCells; stats.batchId = batchId;
  return jsonOut_(stats);
}

// ═══════════════════════════════════════════════════════════════
//  HOAN TAC LAN NHAP FILE (HANDOFF 2026-10-20 "Hoan tac lan nhap") — chi chu so huu (importUndo nam trong OWNER_ONLY_ACTIONS_).
//  Moi lan nhap GHI 1 dong vao sheet "Nhat ky lan nhap": batchId, ai nhap, vi tri dong them (dongDau, soDong), DAU VAN tung dong them (hash cua khoa don KHONG gio),
//  vung dong trong "Nhat ky cap nhat nhap file" (cac o da sua kem gia tri cu). Hoan tac = (1) KHOI PHUC gia tri cu cua cac o da cap nhat — chi o van con DUNG
//  gia tri moi (neu NV da sua tay sau do thi giu nguyen, bao so o bo qua) roi (2) XOA cac dong da them — dinh vi bang DAU VAN (khong tin vi tri, vi co the da chen/xoa dong),
//  SAO LUU ban sao cac dong bi xoa vao sheet "Sao luu hoan tac nhap" truoc. Co xem truoc (dryRun). Moi lan nhap chi hoan tac duoc 1 lan.
// ═══════════════════════════════════════════════════════════════
var SH_IMPORT_BATCH = 'Nhật ký lần nhập';
var IMPORT_BATCH_HEADERS = ['batchId', 'thoiGian', 'nguoi', 'sheet', 'dongDau', 'soDong', 'dauVan', 'updLogDau', 'updLogSo', 'trangThai', 'hoanTacLuc', 'hoanTacBoi'];
var SH_IMPORT_UNDO_BACKUP = 'Sao lưu hoàn tác nhập';
var IMPORT_UNDO_MAX_ROWS = 5000;   // vuot -> van nhap duoc nhung KHONG luu dau van (o 50.000 ky tu/o) -> trangThai 'khong-hoan-tac-duoc'
function _impWho_(token) { try { var u = token ? _sessUser_(token) : null; return u ? String(u.username || u.name || '') : ''; } catch (e) { return ''; } }
function _impFp_(str) { var h = 5381, t = String(str); for (var i = 0; i < t.length; i++) h = (((h << 5) + h) + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }
function _impKeyDropHm_(full) {   // 'p|ngay|gio|...' -> 'p|ngay|...' (khoa Pos co gio); cac khoa khac giu nguyen
  var t = String(full || ''); if (t.indexOf('p|') !== 0) return t;
  var a = t.split('|'); if (a.length < 4) return t; a.splice(2, 1); return a.join('|');
}
function _impColIdx_(letters) { var n = 0, t = String(letters || '').toUpperCase(); for (var i = 0; i < t.length; i++) n = n * 26 + (t.charCodeAt(i) - 64); return n - 1; }
function _impCellFromStr_(str) {   // nhat ky luu chuoi: ISO -> Date, so -> Number, con lai chuoi
  var t = String(str === null || str === undefined ? '' : str);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$/.test(t)) { var d = new Date(t); if (!isNaN(d.getTime())) return d; }
  if (/^-?\d+(\.\d+)?$/.test(t) && t.replace('-', '').replace('.', '').length < 16 && !/^0\d/.test(t.replace('-', ''))) return Number(t);
  return t;
}
function _impBatchLog_(sheetName, sheetKey, rowStart, rowsWritten, updFrom, updCount, who) {
  try {
    var sh = getSheet_(SH_IMPORT_BATCH, IMPORT_BATCH_HEADERS), n = (rowsWritten || []).length, fps = '', status = 'ok';
    var id = 'imp_' + Utilities.formatDate(new Date(), 'GMT+7', 'yyyyMMdd_HHmmss') + '_' + Math.floor(Math.random() * 1000);
    if (n > IMPORT_UNDO_MAX_ROWS) status = 'khong-hoan-tac-duoc';
    else fps = rowsWritten.map(function (r) { return _impFp_(_impOrderKeyParts_(sheetKey, r).k); }).join(',');
    sh.getRange(sh.getLastRow() + 1, 1, 1, IMPORT_BATCH_HEADERS.length).setValues([[id, new Date(), who || '', sheetName, rowStart, n, fps, updFrom || 0, updCount || 0, status, '', '']]);
    return id;
  } catch (e) { Logger.log('_impBatchLog_: ' + e); return ''; }
}
function _impReadBatch_(batchId) {
  var sh = getCrmSS_().getSheetByName(SH_IMPORT_BATCH);
  if (!sh || sh.getLastRow() < 2) return null;
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, IMPORT_BATCH_HEADERS.length).getValues();
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === String(batchId)) {
    var r = v[i];
    return { row: i + 2, sheet: sh, id: String(r[0]), time: r[1], who: String(r[2] || ''), sheetName: String(r[3] || ''), rowStart: Number(r[4]) || 0, count: Number(r[5]) || 0,
             fps: String(r[6] || '') ? String(r[6]).split(',') : [], updFrom: Number(r[7]) || 0, updCount: Number(r[8]) || 0, status: String(r[9] || 'ok') };
  }
  return null;
}
function importBatchesList_() {
  var sh = getCrmSS_().getSheetByName(SH_IMPORT_BATCH), items = [];
  if (sh && sh.getLastRow() >= 2) {
    var v = sh.getRange(2, 1, sh.getLastRow() - 1, IMPORT_BATCH_HEADERS.length).getValues();
    for (var i = v.length - 1; i >= 0 && items.length < 30; i--) {
      var r = v[i]; if (!r[0]) continue;
      items.push({ id: String(r[0]), time: r[1] instanceof Date ? r[1].toISOString() : String(r[1]), who: String(r[2] || ''), sheet: String(r[3] || ''), written: Number(r[5]) || 0, updatedCells: Number(r[8]) || 0,
                   status: String(r[9] || 'ok'), undoneAt: r[10] instanceof Date ? r[10].toISOString() : String(r[10] || ''), undoneBy: String(r[11] || ''), canUndo: String(r[9] || 'ok') === 'ok' });
    }
  }
  return { ok: true, items: items };
}
// Doc sheet 1 lan -> tra {rowsByFp, rowsByK, rowVals(row->mang), keyW}.
function _impScanSheet_(sheetKey, sh) {
  var keyW = (sheetKey === 'pos') ? DON_CHITIET_WIDTH : DT_TONG_WIDTH, last = sh.getLastRow(), out = { rowsByFp: {}, rowsByK: {}, vals: {}, keyW: keyW, last: last };
  if (last < 2) return out;
  var v = sh.getRange(2, 1, last - 1, Math.min(keyW, sh.getMaxColumns())).getValues();
  for (var i = 0; i < v.length; i++) {
    var r = v[i]; if (_rowIsBlank_(r)) continue;
    while (r.length < keyW) r.push('');
    var k = _impOrderKeyParts_(sheetKey, r).k, fp = _impFp_(k), rn = i + 2;
    (out.rowsByFp[fp] = out.rowsByFp[fp] || []).push(rn); (out.rowsByK[k] = out.rowsByK[k] || []).push(rn); out.vals[rn] = r;
  }
  return out;
}
function _impNearest_(cands, want, used) {
  var best = 0, bd = 1e12;
  for (var i = 0; i < (cands || []).length; i++) { if (used[cands[i]]) continue; var d = Math.abs(cands[i] - want); if (d < bd) { bd = d; best = cands[i]; } }
  return best;
}
// Dinh vi cac dong da them bang dau van. Tra {rows:[so dong tang dan], missing}.
function _impLocateAppended_(batch, scan) {
  var used = {}, rows = [], missing = 0;
  for (var i = 0; i < batch.fps.length; i++) {
    var cands = scan.rowsByFp[batch.fps[i]], want = batch.rowStart + i, pick = 0;
    if (cands && cands.indexOf(want) !== -1 && !used[want]) pick = want; else pick = _impNearest_(cands, want, used);
    if (pick) { used[pick] = 1; rows.push(pick); } else missing++;
  }
  rows.sort(function (a, b) { return a - b; });
  return { rows: rows, missing: missing };
}
// Ke hoach khoi phuc cac o da cap nhat: [{row, j, oldV, curV}] + so o bo qua (da bi sua sau do / khong tim thay dong).
function _impPlanRestore_(batch, sheetKey, scan) {
  var plan = [], skippedEdited = 0, skippedNoRow = 0;
  if (!batch.updFrom || !batch.updCount) return { plan: plan, skippedEdited: 0, skippedNoRow: 0 };
  var lg = getCrmSS_().getSheetByName(SH_IMPORT_UPD_LOG);
  if (!lg) return { plan: plan, skippedEdited: 0, skippedNoRow: batch.updCount };
  var rows = lg.getRange(batch.updFrom, 1, batch.updCount, IMPORT_UPD_LOG_HEADERS.length).getValues();
  rows.forEach(function (lr) {
    if (String(lr[1]) !== batch.sheetName) { skippedNoRow++; return; }
    var rn = Number(lr[2]), kk = _impKeyDropHm_(lr[3]), j = _impColIdx_(lr[4]);
    if (!(scan.vals[rn] && _impOrderKeyParts_(sheetKey, scan.vals[rn]).k === kk)) rn = _impNearest_(scan.rowsByK[kk], Number(lr[2]), {});   // hang da chen/xoa -> tim theo khoa don
    if (!rn || !scan.vals[rn]) { skippedNoRow++; return; }
    var cur = scan.vals[rn][j];
    if (!_impCellEq_(cur, lr[6])) { skippedEdited++; return; }   // o da bi doi sau lan nhap -> khong dong vao
    plan.push({ row: rn, j: j, oldV: _impCellFromStr_(lr[5]) });
  });
  return { plan: plan, skippedEdited: skippedEdited, skippedNoRow: skippedNoRow };
}
function doImportUndo_(batchId, dryRun, who) {
  if (!who) return jsonOut_({ error: 'Cần đăng nhập (token hợp lệ) để hoàn tác lần nhập.', code: 'AUTH' });
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return jsonOut_({ error: 'Hệ thống đang xử lý 1 lần nhập/hoàn tác khác — đợi vài giây rồi bấm lại.' });
  try { return jsonOut_(_impUndoLocked_(batchId, dryRun === true, who)); }
  catch (e) { return jsonOut_({ error: 'Lỗi hoàn tác: ' + (e && e.message || e) }); }
  finally { try { lock.releaseLock(); } catch (e9) {} }
}
function _impUndoLocked_(batchId, dryRun, who) {
  var batch = _impReadBatch_(batchId);
  if (!batch) return { error: 'Không tìm thấy lần nhập "' + batchId + '".' };
  if (batch.status === 'da-hoan-tac') return { error: 'Lần nhập này đã được hoàn tác rồi.' };
  if (batch.status !== 'ok') return { error: 'Lần nhập này quá lớn (> ' + IMPORT_UNDO_MAX_ROWS + ' dòng) nên không có dấu vân để hoàn tác an toàn.' };
  var sheetKey = batch.sheetName === DON_CHITIET_SHEET ? 'pos' : (batch.sheetName === DT_TONG_SHEET ? 'base' : '');
  if (!sheetKey) return { error: 'Sheet "' + batch.sheetName + '" không hợp lệ.' };
  var sh = getDTSS_().getSheetByName(batch.sheetName);
  if (!sh) return { error: 'Không tìm thấy sheet "' + batch.sheetName + '".' };
  var scan = _impScanSheet_(sheetKey, sh), loc = _impLocateAppended_(batch, scan), rs = _impPlanRestore_(batch, sheetKey, scan);
  var info = { ok: true, batchId: batch.id, who: batch.who, time: batch.time instanceof Date ? batch.time.toISOString() : String(batch.time), sheet: batch.sheetName,
               appended: batch.count, wouldDelete: loc.rows.length, missing: loc.missing, wouldRestoreCells: rs.plan.length, skippedEdited: rs.skippedEdited, skippedNoRow: rs.skippedNoRow };
  if (dryRun) { info.dryRun = true; return info; }
  var now = new Date();
  // (1) khoi phuc o da cap nhat (truoc khi xoa dong de vi tri con dung)
  rs.plan.forEach(function (it) { sh.getRange(it.row, it.j + 1).setValue(it.oldV); });
  // (2) sao luu roi xoa dong da them (xoa tu duoi len theo tung khoi lien tiep)
  if (loc.rows.length) {
    var bk = getSheet_(SH_IMPORT_UNDO_BACKUP, ['batchId', 'hoanTacLuc', 'sheet', 'dongGoc'].concat(Array.apply(null, Array(scan.keyW)).map(function (_, i) { return _impColName_(i); })));
    var bkRows = loc.rows.map(function (rn) { return [batch.id, now, batch.sheetName, rn].concat(scan.vals[rn].slice(0, scan.keyW)); });
    bk.getRange(bk.getLastRow() + 1, 1, bkRows.length, bkRows[0].length).setValues(bkRows);
    var blocks = [], i0 = 0;
    while (i0 < loc.rows.length) { var i1 = i0; while (i1 + 1 < loc.rows.length && loc.rows[i1 + 1] === loc.rows[i1] + 1) i1++; blocks.push([loc.rows[i0], i1 - i0 + 1]); i0 = i1 + 1; }
    for (var b = blocks.length - 1; b >= 0; b--) sh.deleteRows(blocks[b][0], blocks[b][1]);
  }
  batch.sheet.getRange(batch.row, IMPORT_BATCH_HEADERS.indexOf('trangThai') + 1, 1, 3).setValues([['da-hoan-tac', now, who || '']]);
  SpreadsheetApp.flush();
  sbMarkOrdersDirty_(batch.sheetName === DON_CHITIET_SHEET ? 'don' : 'dt', 'importUndo');
  try { var cache = CacheService.getScriptCache(); if (batch.sheetName === DON_CHITIET_SHEET) { cache.removeAll(['donChiTiet_v4_n', 'don_phones_v6_n', 'don_daily_v1_n']); sbBlobDrop_('donPhones'); } else cache.removeAll(['srptOptions_v3', 'orders_v1_n']); } catch (ec) {}
  info.deleted = loc.rows.length; info.restoredCells = rs.plan.length;
  return info;
}

// Da ngung ho tro thay toan bo du lieu don hang tu client (truoc day dung khi dong bo
// hang loat tu Sasum). DT TONG gio la sheet duoc nhan vien quan ly truc tiep — ghi de
// toan bo se rat nguy hiem (mat cot Giao cho/Giai doan... ma noi bo dang dung hang ngay).
function replaceOrders_(orders, data) {
  return jsonOut_({ ok: false, error: 'Da ngung ho tro thay toan bo don hang (replaceOrders). DT TONG gio duoc quan ly truc tiep tren Google Sheet — dung sua/xoa tung dong qua patchOrder/deleteOrder thay vi ghi de ca sheet.' });
}

// DT TONG khong co cot rieng danh cho "careCS" (CS phu trach cham soc sau ban hang cho
// tung don) — khac voi CareData.cs (CS phu trach chung 1 khach) van hoat dong binh thuong.
// Tam thoi bao loi ro rang thay vi im lang khong lam gi, de tranh CS tuong nham la da luu.
function setOrderCareCS_(phone, careCS) {
  return jsonOut_({ ok: false, updated: 0, error: 'Tinh nang gan careCS rieng cho tung don khong con duoc ho tro sau khi chuyen sang DT TONG (khong co cot luu). CS phu trach chung 1 khach van dung binh thuong o CareData.' });
}

function setOrderCareCSBatch_(updates) {
  return jsonOut_({ ok: false, updated: 0, error: 'Tinh nang gan careCS rieng cho tung don khong con duoc ho tro sau khi chuyen sang DT TONG (khong co cot luu). CS phu trach chung 1 khach van dung binh thuong o CareData.' });
}

// ─── TEAMS / USERS / AUDIT ─────────────────────────────────────
function _auditTeamSig_(t) { return (t.name || '') + ' | trưởng ' + (t.leader || '-') + ' | ' + (t.members || []).length + ' thành viên [' + (t.members || []).join(', ') + ']'; }
function _auditTeamMap_(list) { var o = {}; (list || []).forEach(function (t) { if (t) o[String(t.id || t.name || '?')] = _auditTeamSig_(t); }); return o; }
