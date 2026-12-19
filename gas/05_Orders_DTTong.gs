function buildDashboard_() {
  var care = readCare_(getCrmSS_().getSheetByName(SH_CARE));
  var orders = readAllOrders_();
  var phones = {}, revenue = 0, friend = 0;
  for (var i = 0; i < care.length; i++) {
    if (care[i].zalo === 'Da ket ban' || care[i].zalo === 'Đã kết bạn') friend++;
  }
  var validOrders = 0;
  for (var j = 0; j < orders.length; j++) {
    // Bo don "Thất bại" (cot H, nguon Base) khoi tong doanh thu/so don/so khach — cung quy tac
    // voi Bao cao A/C/KPI Pancake/Checklist MKT, truoc day ham nay cong het ca don that bai nen
    // tong doanh thu o dashboard cao hon cac bao cao con lai.
    if (_isExcludedOrderStatus_(orders[j].status)) continue;
    phones[orders[j].phone] = true;
    revenue += Number(orders[j].revenue) || 0;
    validOrders++;
  }
  return { totalCustomers: Object.keys(phones).length, totalOrders: validOrders,
           totalRevenue: revenue, careRows: care.length, zaloFriends: friend };
}

// ═══════════════════════════════════════════════════════════════
//  BAO CAO DOANH SO CRM MOI (nguon: Google Sheet "DT tong" goc)
//  KHONG dung ORDER_SS_ID/ORDER_SHEETS cu — day la nguon doc lap moi.
//  Bao cao A = sheet "DT TỔNG " (cap don hang)
//  Bao cao B = sheet "dữ liệu đơn" (cap san pham, da gui khach)
// ═══════════════════════════════════════════════════════════════

var DT_SS_ID = '1fiWXPMZcHuEh0zYqD6pgQjZDM0PhWzpiSK7Igj6Cug8'; // Google Sheet "DT tong" goc

var DT_TONG_SHEET     = 'DT TỔNG ';    // luu y: co dau cach o cuoi ten sheet, giu nguyen
var DON_CHITIET_SHEET = 'dữ liệu đơn';
// SUA 2026-10-04: 15 -> 17 (them cot P + Q). Cot Q (index 16) = GHI CHU don ("Ghép cùng đơn" + ma bo dem
// don goc ben Base) — readDonChiTiet_ doc them cot nay. Dung chung cho _autoDedupExactRowsInSheet_: nang
// len 17 de 2 dong giong het A:O nhung KHAC ghi chu Q (vd 2 don ghep khac nhau) KHONG bi xoa nham la trung.
var DON_CHITIET_WIDTH = 17; // A:Q
var DON_COL_GHICHU = 16;    // cot Q (thu 17) trong "dữ liệu đơn"
// Cot S (thu 19) "Tiền trả trước" (KT yeu cau 2026-11-03): CHI doc them o readDonChiTiet_ (DON_CHITIET_WIDTH van 17 de khong doi khoa dedup/nhap file/Supabase).
// Cot R (thu 18) "mã bộ đếm" (Duyen 2026-11-29) = MA DON CO DINH, dung lam khoa chot ky hoa hong (7c). CHI doc o _donConvertRows_ (khong doi DON_CHITIET_WIDTH).
var DON_COL_MABODEM = 17;
var DON_COL_TRATRUOC = -1;   // 11/12/2026: HET cot "Tien tra truoc" — Duyen xac nhan cot S gio la GIA NIEM YET tung SP (don gia tu T don sang S). -1 = khong doc (tienTraTruoc luon 0); doc S lam tra truoc se bien gia niem yet cua don 1 SP thanh tien tra truoc -> tru nham doanh thu don Bao hanh.
// Cot T (thu 20) "Đơn giá" (Duyen 2026-11-05) = GIA NIEM YET truoc giam cua tung san pham (cung thu tu voi cot Ma san pham ';' / So luong ','). CHI doc o readDonChiTiet_ (DON_CHITIET_WIDTH van 17).
var DON_COL_DONGIA = 18;   // 11/12/2026: cot S (truoc la T) — Duyen xac nhan
var POS_COL_DONGIA_ = DON_COL_DONGIA;   // cot S — DON GIA tung SP (vd "5550000 ;0 ;0") DUNG CHO TIM GIA POS (Hoi AI / Tao don / combo). Duyen xac nhan 11/12/2026: gia chuan o cot S, KHONG phai T. (giaNiemYet bao cao van doc DON_COL_DONGIA — xem HANDOFF)


// ─── DT TỔNG = nguon "don hang" CHUAN MOI (thay the hoan toan OrderData21_22..26 cu) ───
// Cot (0-indexed, A=0): A=ngayTao | C=giaoCho | D=SDT khach (dat ten cot la "Ten nhiem vu"
// nhung thuc chat luu SDT theo quy uoc noi bo) | G=giaiDoan | H=trangThai | K=thoiGianHT
// (dung lam "ngay mua" chinh, theo yeu cau Duyen 22/8/2026) | M=kenhBan | N=saleBan |
// O=sanPham (LUU Y: cot nay la text tu do nhan vien go tay ten KH+dia chi, KHONG phai
// ten san pham sach — khong dung de so khop san pham cho hoi tham tu dong/bao cao SP) |
// P=phanLoai | Q=giaTriCoc | R=giaTriDon (dung lam revenue) | S=giaTriChenh | T=id (duy
// nhat, dung de sua/xoa dong chinh xac thay vi do theo phone+nam+thang+doanh thu nhu truoc)
var DT_COL_NGAYTAO    = 0;
var DT_COL_GIAOCHO    = 2;
var DT_COL_PHONE      = 3;
var DT_COL_GIAIDOAN   = 6;
var DT_COL_TRANGTHAI  = 7;
var DT_COL_THOIGIANHT = 10;
var DT_COL_KENHBAN    = 12;
var DT_COL_SALEBAN    = 13;
var DT_COL_SANPHAM    = 14;
var DT_COL_PHANLOAI   = 15;
var DT_COL_GIATRICOC  = 16;
var DT_COL_GIATRIDON  = 17;
var DT_COL_GIATRICHENH= 18;
var DT_COL_ID         = 19;
var DT_COL_BODEM      = 20;   // cột U = 'Mã bộ đếm' (vd BH196T10/2026) — NGOÀI vùng A:T (DT_TONG_WIDTH); chỉ đọc riêng khi tính tỷ lệ chốt
var DT_TONG_WIDTH     = 20; // A:T
// Sentinel dung thay cho "instanceof Date" khi gia tri tho cua "DT TỔNG " di qua cache (xem
// _readDTTongRawValuesCached_) — JSON.stringify bien Date thanh chuoi ISO, mat instanceof Date.
var DT_DATE_SENTINEL_ = '\u0000__DATE__\u0000';

// Chuyen 1 hang tho cua DT TONG thanh object "don hang" (giu ten truong nhu ORDER_HEADERS
// cu de cac cho khac trong code/frontend it phai sua nhat co the)
// ĐƠN BẢO HÀNH (BH) KHÔNG DOANH THU: mã bộ đếm dạng BH196T10/2026: ở Base nằm ở cột U 'Mã bộ đếm' (DT_COL_BODEM), ở Pos nằm ở cột ghi chú (Q). Đơn BH mà doanh thu = 0
// KHÔNG tính là 1 đơn khi tính tỷ lệ chốt; BH có doanh thu (vd 160k) vẫn tính, gắn đúng page nếu có Kênh bán.
var BH_ORDER_RE_ = /(^|[^A-Za-z0-9])BH\s*\d{1,6}[A-Za-z]{0,3}\s*T\d{1,2}(?:\/\d{2,4})?/i;
var _dtBoDemMemo_ = null;
// Cột U "Mã bộ đếm" của DT TỔNG (mảng chuỗi, phần tử i = dòng sheet i+2). 1 lần đọc 1 cột, nhớ 5s trong cùng request. null nếu sheet không có cột U.
function _dtBoDemCol_() {
  var now = Date.now();
  if (_dtBoDemMemo_ && now - _dtBoDemMemo_.t < 5000) return _dtBoDemMemo_.v;
  var v = null;
  try {
    var sh = getDTSS_().getSheetByName(DT_TONG_SHEET);
    if (sh) {
      var last = sh.getLastRow();
      if (last >= 2 && sh.getLastColumn() >= DT_COL_BODEM + 1) {
        var blk = _RPT_MEMO_ && _RPT_MEMO_['dtblk:' + (last - 1)];   // da doc khoi toi cot U trong request nay thi lay luon, khong doc lai
        var raw = (blk && blk.width > DT_COL_BODEM) ? blk.vals.map(function(r) { return r[DT_COL_BODEM]; })
          : sh.getRange(2, DT_COL_BODEM + 1, last - 1, 1).getValues().map(function(x) { return x[0]; });
        v = raw.map(function(c) { return (c === null || c === undefined) ? '' : String(c); });
      }
    }
  } catch (e) {}
  _dtBoDemMemo_ = { t: now, v: v };
  return v;
}
// Gắn mã bộ đếm (cột U) + cờ bhZero cho danh sách order từ readAllOrders_ (dùng rowIndex = dòng sheet).
function _dtApplyBoDem_(orders) {
  var bd = _dtBoDemCol_();
  if (!bd) return;
  for (var i = 0; i < orders.length; i++) {
    var c = bd[(orders[i].rowIndex || 0) - 2];
    if (c) { orders[i].maBoDem = c; orders[i].bhZero = orders[i].bhZero || _isBhZeroOrder_(c, orders[i].revenue); }
  }
}
function _isBhZeroOrder_(textBlob, revenue) { return BH_ORDER_RE_.test(String(textBlob || '')) && !(Number(revenue) > 0); }
// TỶ LỆ CHỐT (theo Sale / Kênh / Sale×Page) LUÔN TÍNH TRÊN BASE, dùng chung cho Báo cáo A (Base) và B (Pos) nên xem báo cáo nào cũng ra CÙNG số:
// tử số = đơn Base theo ngày tạo trong kỳ (bỏ đơn huỷ/hoàn và đơn BH không doanh thu; tính cho NGƯỜI TẠO đơn), mẫu số = tương tác Pancake. Không phụ thuộc bộ lọc
// Sale/Kênh/Sản phẩm/Nguồn của từng báo cáo (các bộ lọc đó chỉ áp cho bảng doanh thu).
// Cach gan don cho sale trong Ty le chot: 'saleban' (MAC DINH, Duyen chot 2026-10-16) = moi sale ghi o cot "Sale ban" cua don duoc +1 don (giong bang "Theo Sale ban");
// 'nguoitao' = chi NGUOI TAO (cot B DT TONG), khong chia cho sale khac. Doi bang Editor: datTyLeChotTheo('saleban' | 'nguoitao'). Setting 'closeRateBy' (sheet Settings).
function _closeRateBy_() {
  var v = ''; try { v = String(getSetting_('closeRateBy') || '').trim().toLowerCase(); } catch (e) {}
  return v === 'nguoitao' ? 'nguoitao' : 'saleban';
}
function datTyLeChotTheo(mode) {
  if (mode !== 'saleban' && mode !== 'nguoitao') throw new Error("datTyLeChotTheo('saleban' | 'nguoitao')");
  setSetting_('closeRateBy', mode);
  Logger.log('Ty le chot theo Sale gan don theo: ' + (mode === 'saleban' ? 'SALE BAN (moi sale ghi tren don)' : 'NGUOI TAO (cot B DT TONG)') + '. Bao cao co the cache vai phut: bam Loc lai / doi them.');
  return mode;
}
function _srCloseRateSectionsFromBase_(filters, preRows, forceBy, perf) {   // perf (tuy chon) = object, CONG DON ms tung doan: ngayPancake, locDon, bcPancake, ghepTen, bangTyLe. Cac tham so: preRows (tuy chon) = readDTTong_(true) da doc san, de tinh nhieu ky (tuan/thang) ma khong doc lai sheet; forceBy (tuy chon) = 'nguoitao'|'saleban' ep cach gan don, KHONG phu thuoc Settings closeRateBy (Thuong phat doi Sale dung 'nguoitao'; Bao cao A/B khong truyen => theo Settings nhu cu)
  var tLast = Date.now();
  function moc(k) { if (!perf) return; var n = Date.now(); perf[k] = (perf[k] || 0) + (n - tLast); tLast = n; }
  function bang(rowsNorm) { var out = _srCloseRateSections_(rowsNorm, filters); moc('bangTyLe'); return out; }
  var tracked = _pkTrackedDatesByPageAndSale_(_dateStrToVnYmd_(filters.dateFrom), _dateStrToVnYmd_(filters.dateTo));
  moc('ngayPancake');
  if (!Object.keys(tracked.datesByPage).length) return _srCloseRateSections_([], filters);   // chưa có dữ liệu Pancake → không cần đọc Base
  var by = (forceBy === 'nguoitao' || forceBy === 'saleban') ? forceBy : _closeRateBy_();
  var rows = preRows || readDTTong_(true), inRange = [], i;
  for (i = 0; i < rows.length; i++) {
    var r = rows[i];
    if (r.bhZero || _isExcludedOrderStatus_(r.trangThai)) continue;
    if (!dateInRange_(parseVNDate_(r.ngayTao), filters.dateFrom, filters.dateTo)) continue;
    inRange.push(r);
  }
  moc('locDon');
  var norm = [];
  if (by === 'saleban') {
    // Moi sale ghi o "Sale ban" duoc tinh 1 don (don nhieu sale tinh cho tung sale, nhu bang "Theo Sale ban"); don khong co sale -> "(chua gan sale)".
    // Ten POS khac Pancake (vd thuydinh95 / thuydinh1995) duoc gop trong _srCloseRateSections_ (khoa cung 1 nguoi + gop ten mo coi).
    for (i = 0; i < inRange.length; i++) norm.push({ kenhBan: inRange[i].kenhBan, dateStr: inRange[i].ngayTao, saleBanRaw: inRange[i].saleBan ? String(inRange[i].saleBan).trim() : '', creatorRaw: inRange[i].nguoiTao ? String(inRange[i].nguoiTao).trim() : '' });
    return bang(norm);
  }
  // 'nguoitao': don tinh cho dung 1 sale = NGUOI TAO (cot B DT TONG). Nguoi tao khong phai sale (khong co trong Pancake/Danh sach Sale, ke ca ten khac cung nguoi)
  // -> don vao "(chua gan sale)". Kenh van dem moi don. Khoa "cung 1 nguoi" co GOP TEN MO COI (minhquach95 -> minhquach1995) de khong loai nham nguoi tao.
  var pkFn = _salePersonKeyFn_(), byCS = [], known = {};
  try { byCS = buildPancakeReport_(filters.dateFrom, filters.dateTo, 'equal').byCS || []; } catch (e1) {}
  moc('bcPancake');
  var anchorNames = byCS.filter(function(n) { return (n.tongTT || 0) > 0; }).map(function(n) { return n.name; });
  var creatorNames = inRange.map(function(x) { return x.nguoiTao ? String(x.nguoiTao).trim() : ''; }).filter(Boolean);
  var foldFn = _salePersonKeyWithOrphanFold_(pkFn, anchorNames, creatorNames);
  byCS.forEach(function(n) { known[foldFn(n.name)] = 1; });
  try { Object.keys(readSaleDirectory_().byName || {}).forEach(function(k) { known[foldFn(k)] = 1; }); } catch (e2) {}
  for (i = 0; i < inRange.length; i++) {
    var creator = inRange[i].nguoiTao ? String(inRange[i].nguoiTao).trim() : '';
    norm.push({ kenhBan: inRange[i].kenhBan, dateStr: inRange[i].ngayTao, saleBanRaw: (creator && known[foldFn(creator)]) ? creator : '', creatorRaw: creator });
  }
  moc('ghepTen');
  return bang(norm);
}
// Bộ lọc Sale của báo cáo áp luôn lên "Tỷ lệ chốt theo Sale" (trước đây biểu đồ này luôn ra TẤT CẢ sale dù đã lọc — Duyên báo 2026-10-12): giữ dòng của
// đúng những người được chọn; tên trong bộ lọc (Pos/Base, vd 'thuydinh95') gộp về dòng biểu đồ (Pancake, vd 'thuydinh1995') theo CÙNG quy tắc gộp tên mồ côi.
// Số của từng sale KHÔNG đổi vì tỷ lệ mỗi người độc lập với người khác.
// BO LOC SALE CHI HIEN NGUOI TRONG BO LOC (Duyen bao 2026-10-17: loc 16 Sale nhung bang "Theo Sale ban" van hien menbui2002 / phongketoan...).
// NGUYEN NHAN GOC: bo loc Sale chon DON co it nhat 1 sale trong danh sach, roi cac bang Theo Sale / Theo Team cong don MOI sale co tren don do — ke ca nguoi dong ban khong nam trong bo loc.
// Nay khi co loc Sale: bang chi ghi nguoi trong bo loc (foldArr da mo rong theo ten khac cua cung nguoi). Tien van chia deu cho TOAN BO sale tren don nen phan cua tung nguoi khong doi;
// cac the KPI tong (tong don/tong tien) van la tong cua cac don khop bo loc.
function _saleWantedFn_(foldArr) {
  var idx = {}, memo = {}; (foldArr || []).forEach(function(x) { idx[x] = 1; });
  var hasFilter = !!(foldArr && foldArr.length);
  return function(name) {
    if (!hasFilter) return true;
    var k = _normTxt_(name); if (memo[k] !== undefined) return memo[k];
    var ok = !!idx[k];
    if (!ok) { try { ok = _expandSaleFilterWithPancakeAliases_([name]).some(function(a) { return !!idx[_normTxt_(a)]; }); } catch (e) {} }   // ten chuan tren don <-> ten Pancake dang chon trong bo loc
    return (memo[k] = ok);
  };
}
// Ban RONG dung hinh voi ket qua cua _srCloseRateSections_ — cho nhanh filters.skipCloseRate cua Bao cao B. NGUYEN NHAN GOC (do 01/12, ky 01-30/11: buoc tyLeChot 4,2 s du da 'bo qua'):
// truoc day nhanh nay van goi _srCloseRateSections_([], filters), ham do VAN doc Pancake (_pkTrackedDatesByPageAndSale_, readPancakePageMap_, buildPancakeReport_) du khong co don nao => khong that su bo qua.
// Caller co skipCloseRate (posMetrics_/orgOverview_, KPI Sale, doanh thu theo thang) khong dung truong ty le chot nao => tra ban rong, khong doc gi.
function _srCloseRateSectionsEmpty_() {
  return { saleCloseRate: [], kenhCloseRate: [], saleCloseByPage: { pages: [], rows: [] }, closeFrom: null, closeExcluded: null };
}
function _srFilterCloseBySale_(sections, saleFilter) {
  if (!sections || !saleFilter || !saleFilter.length) return sections;
  var names = saleFilter;
  try { names = _expandSaleFilterWithPancakeAliases_(saleFilter); } catch (e) {}
  var pk = _salePersonKeyFn_();
  var rowNames = (sections.saleCloseRate || []).map(function(r) { return r.name; });   // neo = dòng biểu đồ chính (tên Pancake)
  var pageNames = ((sections.saleCloseByPage && sections.saleCloseByPage.rows) || []).map(function(r) { return r.name; });
  var fold = _salePersonKeyWithOrphanFold_(pk, rowNames, names.concat(pageNames)), want = {};
  names.forEach(function(n) { var k = fold(n); if (k) want[k] = 1; });
  function keep(rows) { return (rows || []).filter(function(r) { return !!want[fold(r.name)]; }); }
  sections.saleCloseRate = keep(sections.saleCloseRate);
  if (sections.saleCloseByPage && sections.saleCloseByPage.rows) sections.saleCloseByPage.rows = keep(sections.saleCloseByPage.rows);
  return sections;
}
function dtRowToOrder_(row, rowIndex) {
  var dtVal = _dtCellToVnStr_(row[DT_COL_THOIGIANHT]);
  var ngayTaoStr = _dtCellToVnStr_(row[DT_COL_NGAYTAO]);
  var d = parseVNDate_(dtVal);
  return {
    id: row[DT_COL_ID] != null ? String(row[DT_COL_ID]) : '',
    rowIndex: rowIndex,
    phone: normPhone_(String(row[DT_COL_PHONE] || '')),
    name: '', // KHONG co san ten khach rieng trong DT TONG (chi co SDT), de trong
    date: dtVal || ngayTaoStr || '',
    // orderDate: LUON la Ngay tao, KHONG bao gio doi theo trang thai don (khac voi 'date' o
    // tren, von chuyen sang Thoi gian hoan thanh ngay khi don duoc danh dau xong). Dung field
    // nay lam moc goc cho cac tinh toan can ON DINH qua thoi gian (vd: lich nhac auto Data Dao
    // +7/+14 ngay) — neu dung 'date' cu, moc goc se nhay sang ngay khac ngay khi don hoan thanh,
    // lam ID lich nhac doi theo va khien lich da xoa/da lam bi tao lai y het (bug da gap).
    orderDate: ngayTaoStr || '',
    year: d ? _vnYmdParts_(d).y : '',
    month: d ? _vnYmdParts_(d).mo : '',
    cs: String(row[DT_COL_SALEBAN] || ''),   // cot "Sale bán" — sale tham gia ban (co the nhieu ten, tach bang dau phay)
    creator: row[1] ? String(row[1]).trim() : '',   // cot B "Người tạo" cua DT TONG = NGUOI LEN DON (xem readDTTong_ nguoiTao)
    source: row[DT_COL_KENHBAN] ? String(row[DT_COL_KENHBAN]).trim() : '',
    revenue: _normMoney_(row[DT_COL_GIATRIDON]),
    product: String(row[DT_COL_SANPHAM] || ''),       // text tu do, xem luu y o tren
    productDetail: String(row[DT_COL_PHANLOAI] || ''),
    status: String(row[DT_COL_TRANGTHAI] || ''),
    zalo: '',
    note: String(row[DT_COL_GIAIDOAN] || ''),
    bhZero: _isBhZeroOrder_([row[DT_COL_ID], row[DT_COL_SANPHAM], row[DT_COL_PHANLOAI], row[DT_COL_GIAIDOAN], row[DT_COL_GIAOCHO]].join(' '),
      _normMoney_(row[DT_COL_GIATRIDON]) + (_dtIsExchangeOrder_(row[DT_COL_PHANLOAI]) ? _normMoney_(row[DT_COL_GIATRICHENH]) : 0)),
    careCS: '' // DT TONG khong co cot rieng cho careCS — xem setOrderCareCS_ ben duoi
  };
}

function readAllOrders_() {
  // Reset thong ke loi cua lan goi truoc (doc qua readAllOrders_.lastErrorCount/lastErrorSample
  // NGAY SAU khi goi ham nay trong cung 1 request — dung de tra ve kem theo response cho action
  // 'orders', tranh tinh trang loi hang loat bi NUOT AM THAM chi con thay trong Logger.log rieng
  // ma khong ai de y — xem bug ngay 20/09: 1 dong loi -> ca readAllOrders_ throw -> 'orders'
  // tra error -> app KHONG rebuild allCustomers (giu nguyen ban cu, van con du 2k2 KH, khong ai
  // phat hien). Sau khi them try/catch (giao dien am tham hon), N dong loi bi bo qua -> chi con
  // vai dong song sot -> app REBUILD allCustomers day du nhung chi voi vai KH — mat du lieu am
  // tham con nguy hiem hon ban dau. Phai bao loi ro ra ngoai thay vi chi Logger.log noi bo.
  readAllOrders_.lastErrorCount = 0;
  readAllOrders_.lastErrorSample = '';
  var ss = getDTSS_();
  var sh = ss.getSheetByName(DT_TONG_SHEET);
  // QUAN TRONG: truoc day dong nay la `if (!sh || sh.getLastRow() < 2) return [];` — gop chung
  // 2 truong hop rat khac nhau vao 1 nhanh IM LANG (khong loi, khong log): (a) sheet CO ton tai
  // nhung chua co don nao (hop le, dung tra ve rong) va (b) sheet KHONG con ton tai/bi doi ten
  // (vd DT_TONG_SHEET = 'DT TỔNG ' co dau cach cuoi rat de bi xoa nham khi co ai sua sheet, hoac
  // DT_SS_ID tro sang spreadsheet khac/mat quyen truy cap) — day la LOI THAT nhung truoc day bi
  // nuot am tham thanh "0 don", khien app chi con hien vai KH tu luu tay (careLeads) ma khong ai
  // biet ly do vi khong co canh bao nao ca. Tach rieng: sheet KHONG ton tai -> throw ro rang
  // (doGet se bat va tra { error: ... } cho client hien canh bao that su); sheet CO ton tai nhung
  // rong -> van tra ve [] nhu cu (hop le, khong phai loi).
  if (!sh) {
    throw new Error('Khong tim thay sheet "' + DT_TONG_SHEET + '" trong spreadsheet don hang (DT_SS_ID) — kiem tra sheet co bi doi ten/xoa khong, hoac DT_SS_ID co con dung khong.');
  }
  if (sh.getLastRow() < 2) return [];
  var last = sh.getLastRow();
  var vals = _dtBlock_(sh, last - 1, DT_TONG_WIDTH);   // trong request bao cao dung chung khoi DT TONG da doc (Tong quan: B ghep Base doc roi, KPI Pancake khong doc lai)
  var out = [];
  var errCount = 0, firstErr = '';
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i];
    if (!r[DT_COL_PHONE] && !r[DT_COL_ID]) continue; // dong rong
    try {
      out.push(dtRowToOrder_(r, i + 2));
    } catch (eRow) {
      // 1 dong loi (vd gia tri ngay bat thuong) KHONG duoc lam hong ca danh sach — bo qua
      // rieng dong do, ghi log de con dieu tra, cac dong khac van doc binh thuong.
      errCount++;
      var msg = 'dong ' + (i + 2) + ': ' + (eRow && eRow.message ? eRow.message : eRow);
      if (!firstErr) firstErr = msg;
      Logger.log('readAllOrders_: loi doc dong ' + (i + 2) + ': ' + eRow);
    }
  }
  readAllOrders_.lastErrorCount = errCount;
  readAllOrders_.lastErrorSample = firstErr;
  return out;
}

// Cac don cua 1 SDT trong sheet "dữ liệu đơn" (Base/Pos): ngay, danh sach SALE THAM GIA DON (cot "Thẻ" da loc tag/trang thai bang
// _donSaleNamesFromThe_), kenh, san pham (cat ngan), gia tri. Dung cho extension (action=lookup -> don). Loi doc sheet khong lam hong lookup.
function findDonRowsByPhone_(phone) {
  var ph = normPhone_(phone), out = [];
  try {
    var sbRows = ph ? sbReadDonByPhone_(ph) : undefined;   // Supabase buoc 4c; undefined = doc Sheets nhu cu
    var rows = sbRows !== undefined ? sbRows : readDonChiTiet_();
    for (var i = 0; i < rows.length; i++) {
      if (normPhone_(String(rows[i].soDienThoai || '')) !== ph) continue;
      out.push({
        date: String(rows[i].ngayTaoDon || ''),
        sales: _donSaleNamesFromThe_(rows[i].theSale),
        source: String(rows[i].nguonDon || ''),
        product: String(rows[i].sanPham || '').slice(0, 80),
        value: rows[i].giaTriSauGiam || 0,
        marketer: String(rows[i].marketer || '')
      });
    }
  } catch (e) { Logger.log('findDonRowsByPhone_: ' + e); }
  return out.length > 30 ? out.slice(out.length - 30) : out;
}

function readOrdersByPhone_(phone) {
  var ph0 = normPhone_(phone);
  if (ph0) {
    var sbo = sbReadOrdersByPhone_(ph0);   // Supabase buoc 4c; undefined = doc Sheets nhu cu
    if (sbo !== undefined) return _dedupeSameOrders_(sbo);
  }
  return _readOrdersByPhoneSheets_(phone);
}

// Khu trung dong GIONG HET (cung ngay+doanh thu+san pham) — dung chung cho duong doc Sheets va Supabase.
function _dedupeSameOrders_(out) {
  var seen = {}, deduped = [];
  for (var k = 0; k < out.length; k++) {
    var key = String(out[k].date) + '|' + String(out[k].revenue) + '|' + String(out[k].product);
    if (!seen[key]) { seen[key] = true; deduped.push(out[k]); }
  }
  return deduped;
}

function _readOrdersByPhoneSheets_(phone) {
  var ph = normPhone_(phone);
  // TOI UU TOC DO (06/10/2026): truoc day goi readAllOrders_() = doc A:T TOAN BO DT TONG roi dung
  // object cho TUNG dong chi de loc 1 SDT. Gio chi doc cot SDT (cot D) de tim so dong khop, roi
  // chi doc A:T cua dung cac dong do va dung dtRowToOrder_ y het nhu cu (ket qua giong het).
  var out = [];
  if (!ph) return out;
  var ss = getDTSS_();
  var sh = ss.getSheetByName(DT_TONG_SHEET);
  if (!sh) {
    throw new Error('Khong tim thay sheet "' + DT_TONG_SHEET + '" trong spreadsheet don hang (DT_SS_ID) — kiem tra sheet co bi doi ten/xoa khong, hoac DT_SS_ID co con dung khong.');
  }
  var last = sh.getLastRow();
  if (last < 2) return out;
  var phoneCol = sh.getRange(2, DT_COL_PHONE + 1, last - 1, 1).getValues();
  var hits = [];
  for (var h = 0; h < phoneCol.length; h++) {
    if (normPhone_(String(phoneCol[h][0] || '')) === ph) hits.push(h + 2);
  }
  if (hits.length) {
    var rowsData = [];
    if (hits.length <= 12) {
      for (var q = 0; q < hits.length; q++) rowsData.push(sh.getRange(hits[q], 1, 1, DT_TONG_WIDTH).getValues()[0]);
    } else {
      var blk = sh.getRange(hits[0], 1, hits[hits.length - 1] - hits[0] + 1, DT_TONG_WIDTH).getValues();
      for (var q2 = 0; q2 < hits.length; q2++) rowsData.push(blk[hits[q2] - hits[0]]);
    }
    for (var z = 0; z < rowsData.length; z++) {
      try { out.push(dtRowToOrder_(rowsData[z], hits[z])); } catch (eRow) { Logger.log('readOrdersByPhone_: loi doc dong ' + hits[z] + ': ' + eRow); }
    }
  }
  // Khu trung dong GIONG HET (cung ngay+doanh thu+san pham) — giu logic cu, KHONG tu dong
  // xoa o day, chi de UI/extension tu phat hien va hoi xac nhan (xem findDuplicateOrders_)
  return _dedupeSameOrders_(out);
}

// ═══════════════════════════════════════════════════════════════
//  TACH TEN KHACH TU DON HANG (backfill hang loat)
//  Cot "San pham" trong DT TONG la text tu do NV go tay, KHONG theo khuon co dinh: co don ghi
//  "Ten Sdt Dia chi...", co don ghi "Dia chi Sdt ... Ten Nhắn...", co don chi toan dia chi/ghi
//  chu gop don khong he co ten. Doan ten tu dong, CHI de xuat cho SDT hien CHUA co ten trong
//  CareData — nguoi dung phai xem/duyet tren UI truoc khi ghi that (giong het co che
//  findDuplicateOrders_ + confirm truoc khi xoa), tranh doan sai lam hong du lieu ten dang co.
// ═══════════════════════════════════════════════════════════════
var NAME_ADDR_KEYWORDS_RE_ = /\b(đường|phố|phường|xã|quận|huyện|thành phố|tỉnh|ngõ|ngách|khu|tổ|ấp|thôn|xóm|số nhà|tòa|chung cư|đc|địa chỉ)\b/i;
var NAME_MERGE_LABEL_RE_ = /^(gộp\s*(đơn|cùng)|ghép\s*đơn|địa chỉ)/i;
var NAME_ALLOWED_CHARS_RE_ = /^[a-zA-ZÀ-ỹ\s.'-]+$/;

function _stripHonorific_(s) {
  return s.replace(/^(anh|chị|chi|ông|ong|bà|ba|em|c|a)(?=[\s:.]|$)\s*[:.]?\s*/i, '').trim();
}
function _truncateAtAddressOrDigit_(s) {
  var digitIdx = s.search(/\d/);
  var kwMatch = s.match(NAME_ADDR_KEYWORDS_RE_);
  var kwIdx = kwMatch ? kwMatch.index : -1;
  var cut = -1;
  if (digitIdx >= 0 && kwIdx >= 0) cut = Math.min(digitIdx, kwIdx);
  else if (digitIdx >= 0) cut = digitIdx;
  else if (kwIdx >= 0) cut = kwIdx;
  if (cut >= 0) s = s.substring(0, cut);
  return s.trim();
}
function _isPlausibleName_(s) {
  if (!s) return false;
  s = s.trim();
  if (s.length < 2 || s.length > 40) return false;
  if (!NAME_ALLOWED_CHARS_RE_.test(s)) return false;
  if (s.split(/\s+/).length > 5) return false;
  return true;
}
// Tra ve TAT CA ten "ung vien" hop le tim duoc trong 1 doan text don hang, thu 2 cach:
// (A) dau dong, cat truoc so/tu khoa dia chi dau tien (bat truong hop "Ten Sdt Dia chi...")
// (B) doan ngay SAU so dien thoai, truoc chu "Nhắn" (bat truong hop "...Sdt Ten Nhắn...")
function _guessNameCandidatesFromOrderText_(text, phoneDigits) {
  var out = [];
  if (!text) return out;
  var raw = String(text);
  var firstLine = raw.split('\n')[0].trim();
  if (firstLine && !NAME_MERGE_LABEL_RE_.test(firstLine)) {
    var a = firstLine.replace(/(\+?84|0)\d{8,10}/g, '');
    a = _stripHonorific_(a);
    a = a.replace(/^[:.\-–]\s*/, '').replace(/[:.\-–]\s*$/, '');
    a = _truncateAtAddressOrDigit_(a);
    if (_isPlausibleName_(a)) out.push(a);
  }
  if (phoneDigits) {
    var idx = raw.indexOf(phoneDigits);
    if (idx >= 0) {
      var after = raw.substring(idx + phoneDigits.length);
      var nhanMatch = after.match(/nh[ắaằ]n\b/i);
      var seg = nhanMatch ? after.substring(0, nhanMatch.index) : after.substring(0, 40);
      seg = _stripHonorific_(seg.trim());
      seg = seg.replace(/^[:.\-–]\s*/, '').replace(/[:.\-–]\s*$/, '');
      seg = _truncateAtAddressOrDigit_(seg);
      if (_isPlausibleName_(seg)) out.push(seg);
    }
  }
  return out;
}
// Giu lai ten cu de tuong thich cac cho khac co the dang goi (tra ve ung vien dau tien theo
// cach (A) - hanh vi gan giong ham cu, chi them buoc cat tai dia chi/so cho chinh xac hon).
function _parseNameFromOrderText_(text) {
  var cands = _guessNameCandidatesFromOrderText_(text, '');
  return cands.length ? cands[0] : '';
}
// Quet TAT CA don cua 1 sdt, gom ung vien ten tu tung don, lay ten xuat hien NHIEU LAN NHAT
// (thay vi chi lay don dau tien tim thay — tranh vo tinh chon phai don khong co ten/co nhan
// gop don ma bo qua cac don khac cua cung khach da co ten ro rang).
function _guessNameForPhone_(orders, phoneDigits) {
  var freq = {}, bestKey = null;
  for (var i = 0; i < orders.length; i++) {
    var cands = _guessNameCandidatesFromOrderText_(orders[i].product, phoneDigits);
    for (var j = 0; j < cands.length; j++) {
      var key = cands[j].toLowerCase();
      if (!freq[key]) freq[key] = { count: 0, sample: cands[j] };
      freq[key].count++;
      if (!bestKey || freq[key].count > freq[bestKey].count) bestKey = key;
    }
  }
  return bestKey ? freq[bestKey].sample : '';
}

// Quet toan bo DT TONG, doan ten cho tung SDT (gom TAT CA don cua sdt do, lay ten xuat hien
// nhieu lan nhat) — CHI tra ve de UI hien danh sach cho nguoi dung duyet, KHONG ghi gi vao Sheet.
function previewCustomerNameGuesses_() {
  var orders = readAllOrders_();
  var careRows = readCare_(getCrmSS_().getSheetByName(SH_CARE));
  var existingNames = {};
  for (var c = 0; c < careRows.length; c++) {
    if (careRows[c].name) existingNames[normPhone_(String(careRows[c].phone))] = true;
  }
  var byPhone = {};
  for (var i = 0; i < orders.length; i++) {
    var o = orders[i];
    if (!o.phone || existingNames[o.phone]) continue;
    if (!byPhone[o.phone]) byPhone[o.phone] = [];
    byPhone[o.phone].push(o);
  }
  var out = [];
  Object.keys(byPhone).forEach(function (phone) {
    var phoneOrders = byPhone[phone];
    var guess = _guessNameForPhone_(phoneOrders, phone);
    if (!guess) return;
    out.push({ phone: phone, guessedName: guess, sample: String(phoneOrders[0].product || '').split('\n')[0].trim().substring(0, 120) });
  });
  return { ok: true, count: out.length, items: out };
}


// Ghi that danh sach ten DA DUOC NGUOI DUNG XAC NHAN tren UI (items: [{phone, name}]).
// Kiem tra lai lan nua tren server: chi ghi cho SDT VAN CHUA co ten tai thoi diem ghi
// (tranh ghi de neu vua co ai do — vd Pancake AI — cap nhat ten trong luc dang duyet danh sach).
function applyCustomerNameGuesses_(items) {
  if (!items || !items.length) return jsonOut_({ ok: false, error: 'Danh sach rong' });
  var sh = getSheet_(SH_CARE, CARE_HEADERS);
  var last = sh.getLastRow();
  var index = {};
  if (last >= 2) {
    var vals = sh.getRange(2, 1, last - 1, CARE_HEADERS.length).getValues();
    for (var i = 0; i < vals.length; i++) {
      if (vals[i][0]) index[normPhone_(String(vals[i][0]))] = { rowNum: i + 2, name: vals[i][19] || '' };
    }
  }
  var updated = 0, appended = 0, skipped = 0, touchedRows = [];
  var newRows = [];
  for (var k = 0; k < items.length; k++) {
    var it = items[k];
    var phone = normPhone_(String(it.phone || ''));
    var name = String(it.name || '').trim();
    if (!phone || !name) { skipped++; continue; }
    var ex = index[phone];
    if (ex) {
      if (ex.name) { skipped++; continue; }
      sh.getRange(ex.rowNum, 20).setValue(name);
      updated++; touchedRows.push(ex.rowNum);
    } else {
      newRows.push(careRow_({ phone: phone, name: name }));
      appended++;
    }
  }
  if (newRows.length) sh.getRange(sh.getLastRow() + 1, 1, newRows.length, CARE_HEADERS.length).setValues(newRows);
  try { CacheService.getScriptCache().remove('customers_v12'); } catch (ec) {}
  sbMirrorSheetRows_(sh, touchedRows, newRows, 'applyCustomerNameGuesses_');
  return jsonOut_({ ok: true, updated: updated, appended: appended, skipped: skipped });
}

function getDTSS_() {
  return _rptMemo_('ss:dt', function () {
    return DT_SS_ID
      ? SpreadsheetApp.openById(DT_SS_ID)
      : SpreadsheetApp.getActiveSpreadsheet();
  });
}

// Chuyen 1 gia tri o "Ngay tao"/"Thoi gian hoan thanh" cua sheet DT TONG thanh chuoi
// 'dd/MM/yyyy HH:mm'.
//
// QUAN TRONG — DA DOI CHIEU TUNG DON VOI BAO CAO CHUAN CUA BASE (19/09/2026) DE XAC NHAN:
// Date object doc duoc tu cot nay co GIO/PHUT DUNG Y HET so dang hien tren man hinh Sheet
// (vd o hien "18/09/2026 23:14" thi val.getUTCHours()=23, val.getUTCMinutes()=14) — TUC LA
// KHONG CAN CONG/TRU GI THEM, chi can doc thang cac thanh phan UTC cua Date la ra dung.
//
// Vi vay ham nay KHONG dung Utilities.formatDate(val, tz, ...) voi bat ky ma mui gio nao
// (khong ss.getSpreadsheetTimeZone(), cang khong hardcode 'Asia/Ho_Chi_Minh') — ca 2 cach
// do DEU SAI cho rieng cot nay:
//   - 'Asia/Ho_Chi_Minh' (GMT+7): CONG THEM +7 tieng vao so da dung san -> don tao khung
//     18h-24h bi day nham sang NGAY HOM SAU (bug goc, da fix 20/09 sang nhung bi 1 ban vá
//     sau do vo tinh dua "Asia/Ho_Chi_Minh" vao lam fallback nen tai dien: Page HT3 nhay
//     tu dung 106tr len sai 180tr — chinh la trieu chung Duyen bao lai).
//   - ss.getSpreadsheetTimeZone(): co the tra ve gia tri khien Utilities.formatDate throw
//     "Đối số không hợp lệ: timeZone" hang loat (2.432 dong), lam rong ca danh sach don.
// Doc thang tu cac ham getUTC*() cua JS Date (khong qua Utilities/mui gio nao ca) vua tranh
// duoc crash (thuan JS, khong goi API nao co the loi "timeZone khong hop le") vua khong bao
// gio cong/tru sai gio, bat ke Date object do lay tu Sheet dang cau hinh mui gio gi.
function _dtCellToVnStr_(val) {
  if (val === '' || val === null || val === undefined) return '';
  if (Object.prototype.toString.call(val) === '[object Date]') {
    if (isNaN(val.getTime())) return '';
    var pad2 = function(n) { return (n < 10 ? '0' : '') + n; };
    return pad2(val.getUTCDate()) + '/' + pad2(val.getUTCMonth() + 1) + '/' + val.getUTCFullYear() +
      ' ' + pad2(val.getUTCHours()) + ':' + pad2(val.getUTCMinutes());
  }
  return val;
}

// ── Parse ngay dang DD/MM/YYYY (chuoi) hoac Date that (doc truc tiep tu Google Sheet) ──
// KHONG dung new Date(chuoi) truc tiep: JS hieu chuoi kieu MM/DD/YYYY, se sai am tham
// voi cac ngay <=12 (vd 01/07/2026 se bi hieu la 1 thang 7 thay vi 7 thang 1).
// Chuan hoa gio VN: dung Date.UTC() (LUON tuyet doi, khong phu thuoc cau hinh Time Zone cua du
// an Apps Script) roi tru/cong 7 tieng — TRANH HOAN TOAN phu thuoc vao "Time Zone" cua du an
// (Project Settings > Time zone / appsscript.json). Neu cau hinh do vo tinh KHONG phai gio VN
// (vd bi de mac dinh khac, hoac chua ai chinh), moi cho dung new Date(chuoi)/new
// Date(y,mo-1,d)/.getFullYear() kieu cu se BI LECH GIO AM THAM — day chinh la nguyen nhan bug
// "ngay hom truoc lan sang ngay hom sau" da gap (Duyen xac nhan ngay 19/09/2026).
var VN_OFFSET_MS = 7 * 3600 * 1000;
function _vnMidnight_(y, mo, d) { return new Date(Date.UTC(y, mo - 1, d) - VN_OFFSET_MS); }
// Tra ve chuoi 'yyyy-MM-dd' CUA DUNG NGAY DUONG LICH VIET NAM cho 1 thoi diem (Date) bat ky —
// khong dung Utilities.formatDate/Session.getScriptTimeZone() vi ban than 2 cai do cung phu
// thuoc cau hinh du an; tu tinh tay bang offset co dinh +7 (Viet Nam khong co DST) la chac chan
// dung 100% du du an cau hinh Time Zone la gi.
function _vnYmd_(dt) {
  if (!dt || isNaN(dt.getTime())) return '';
  var shifted = new Date(dt.getTime() + VN_OFFSET_MS);
  return shifted.getUTCFullYear() + '-' + String(shifted.getUTCMonth() + 1).padStart(2, '0') + '-' + String(shifted.getUTCDate()).padStart(2, '0');
}
// Tra ve {y, mo (1-12), d} la NGAY DUONG LICH VN dung cua 1 thoi diem (Date) bat ky — dung
// cho MOI noi can tach nam/thang/ngay (tuan/thang/quy Bao cao C, year/month cua don hang...).
// Cung 1 co che UTC + offset co dinh voi _vnMidnight_/_vnYmd_ o tren, khong bao gio dung
// .getFullYear()/.getMonth()/.getDate() truc tiep (phu thuoc cau hinh Time Zone du an).
function _vnYmdParts_(dt) {
  if (!dt || isNaN(dt.getTime())) return null;
  var shifted = new Date(dt.getTime() + VN_OFFSET_MS);
  return { y: shifted.getUTCFullYear(), mo: shifted.getUTCMonth() + 1, d: shifted.getUTCDate() };
}

function parseVNDate_(val) {
  if (!val && val !== 0) return null;
  if (Object.prototype.toString.call(val) === '[object Date]') {
    return isNaN(val.getTime()) ? null : val;
  }
  var s = String(val).trim();
  if (!s) return null;
  // tach phan ngay khoi phan gio neu co (vd "21/08/2026 10:30")
  var datePart = s.split(' ')[0];
  var m = datePart.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (!m) return null;
  var d = Number(m[1]), mo = Number(m[2]), y = Number(m[3]);
  if (y < 100) y += 2000;
  var dt = _vnMidnight_(y, mo, d);
  return isNaN(dt.getTime()) ? null : dt;
}

// Chuyen 1 chuoi ngay bat ky (co the la 'yyyy-MM-dd' tu <input type=date>, hoac 'DD/MM/YYYY')
// thanh chuoi 'yyyy-MM-dd' CHUAN GIO VN. Voi 'yyyy-MM-dd' thi dung thang khong qua Date object
// nao ca — an toan tuyet doi, khong co co hoi lech gio.
function _dateStrToVnYmd_(s) {
  if (!s) return '';
  s = String(s).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  var d = parseVNDate_(s);
  return d ? _vnYmd_(d) : '';
}

function dateInRange_(dt, fromStr, toStr) {
  if (!dt) return !fromStr && !toStr; // khong parse duoc: chi loai neu co bo loc ngay
  // So sanh bang CHUOI 'yyyy-MM-dd' (gio VN, tinh tay bang offset co dinh +7) thay vi tru Date
  // object — tranh hoan toan cac bug lech gio do Date instant + ambient timezone gay ra (da gap
  // bug "ngay hom truoc lan sang ngay hom sau" khi so sanh kieu cu).
  var dKey = _vnYmd_(dt);
  if (fromStr) {
    var fKey = _dateStrToVnYmd_(fromStr);
    if (fKey && dKey < fKey) return false;
  }
  if (toStr) {
    var tKey = _dateStrToVnYmd_(toStr);
    if (tKey && dKey > tKey) return false;
  }
  return true;
}

// ═══════════════════════════════════════════════════════════════
//  QUY TAC TINH DOANH THU / HOA HONG CAU HINH DUOC (bizRules) — yeu cau Duyen 2026-10-20: CRM se mo rong/ban cho cong ty khac,
//  nen cac quy tac kinh doanh KHONG duoc nam cung trong code. Luu o Settings key 'bizRules' (JSON), admin sua o CRM > Cau hinh.
//  NGUYEN TAC: moi truong de trong / sai kieu => dung GIA TRI MAC DINH ben duoi (= dung hanh vi cu cua Hien Tour), nen chua cai gi
//  thi ket qua khong doi. Ket qua doc 1 lan moi lan chay (GAS khoi tao lai bien toan cuc moi request) vi ham duoc goi trong vong lap don.
//  Client (index.html) doc cung key nay (js/06 COMMISSION_THRESHOLD) — hoa hong o CRM va o Pancake AI (csStats) phai cung 1 nguong.
// ═══════════════════════════════════════════════════════════════
var BIZ_RULES_DEFAULT_ = {
  commissionThreshold: 15000000,                                   // don >= nguong => % hoa hong "tren nguong", nguoc lai "duoi nguong"
  baseExcludedStatuses: ['Thất bại'],                              // Base (DT TONG cot H): trang thai bi loai khoi doanh so — khop CA chuoi
  posExcludedStatuses: ['Hủy đơn', 'Hoàn đơn', 'Đã hoàn', 'Đang hoàn'], // Pos (sheet "du lieu don"): trang thai bi loai — khop CA chuoi
  quayRatio: 0.3,                                                  // don nguon cua hang co gan the sale: sale duoc tinh ty le nay (0.3 = 30/70)
  quayKeywords: ['Quầy Hào Nam', 'Cửa hàng']                       // nguon don chua tu khoa nay (khong dau/hoa-thuong) => ap quayRatio
};
var _BIZ_RULES_MEMO_ = null;
function _bizStrList_(v, fallback) {
  if (!Array.isArray(v)) return fallback.slice();
  var out = [], seen = {};
  v.forEach(function (x) { x = String(x == null ? '' : x).replace(/\s+/g, ' ').trim(); var k = _stripVN_(x); if (x && !seen[k]) { seen[k] = 1; out.push(x); } });
  return out; // mang rong HOP LE (vd khong loai trang thai nao) — chi roi ve mac dinh khi khong phai mang
}
function _bizRules_() {
  if (_BIZ_RULES_MEMO_) return _BIZ_RULES_MEMO_;
  var D = BIZ_RULES_DEFAULT_, raw = null;
  try { var t = getSetting_('bizRules'); if (t) raw = JSON.parse(t); } catch (e) { raw = null; }
  if (!raw || typeof raw !== 'object') raw = {};
  var thr = Number(raw.commissionThreshold), ratio = Number(raw.quayRatio);
  var r = {
    commissionThreshold: (isFinite(thr) && thr > 0) ? thr : D.commissionThreshold,
    baseExcludedStatuses: _bizStrList_(raw.baseExcludedStatuses, D.baseExcludedStatuses),
    posExcludedStatuses: _bizStrList_(raw.posExcludedStatuses, D.posExcludedStatuses),
    quayRatio: (isFinite(ratio) && ratio > 0 && ratio <= 1) ? ratio : D.quayRatio,
    quayKeywords: _bizStrList_(raw.quayKeywords, D.quayKeywords)
  };
  var fold = function (a) { var o = {}; a.forEach(function (x) { var k = _stripVN_(x).replace(/\s+/g, ' ').trim(); if (k) o[k] = 1; }); return o; };
  r.baseSet = fold(r.baseExcludedStatuses); r.posSet = fold(r.posExcludedStatuses);
  r.quayFold = Object.keys(fold(r.quayKeywords));
  _BIZ_RULES_MEMO_ = r;
  return r;
}

// Cac KHOA CAU HINH moi (2026-11) CHI ADMIN duoc ghi qua setSetting — truoc day khong nam trong danh sach chan nen tai khoan nao dang nhap cung sua duoc
// (VD tu bat 'kpiCommitConfig.requireApproval=false' de cam ket khong can duyet, hoac doi nguoi duoc giao/bao tre o 'ticketConfig').
var _ADMIN_ONLY_SETTING_KEYS_ = { ticketConfig: 1, kpiCommitConfig: 1, loyaltyConfig: 1, loyaltyBenefits: 1, kpiPointsConfig: 1, bSrcExclude32: 1, bBossCfg: 1, menhContentCfg: 1, luckyGraceDays: 1, luckyRules: 1 };   // luckyGraceDays/luckyRules (Ma boc tham B4b): chi admin ghi qua setSetting; kpiPointsConfig: chi ghi qua action kpiPointsSave (leader chi sua bo phan cua minh); bSrcExclude32: nguon don bi LOAI khoi Bao cao B muc 3.2 (Duyen 14/12/2026) - chi admin ghi, ai cung doc duoc
// Ghi bizRules = doi cach tinh tien hoa hong/doanh thu cua ca cong ty => BAT BUOC token phien cua ADMIN (khac cac setting thuong: khong token
// van qua duoc cho extension cu). Extension khong bao gio ghi key nay; web luon tu gan token (js/06 fetch wrapper).
function _bizRulesWriteDenied_(token) {
  var u = null;
  try { u = token ? _sessUser_(token) : null; } catch (e) { u = null; }
  if (!u || String(u.role || '') !== 'admin') return { error: 'Chi admin (da dang nhap) moi duoc sua quy tac tinh doanh thu/hoa hong, danh sach bao cao, tu cam va thong bao khach mua lai.', code: 'FORBIDDEN', action: 'setSetting' };
  return null;
}

// Loai don khoi doanh so/so don cho cac BAO CAO TINH TREN BASE (DT TONG, cot H "Trạng thái") —
// THEO XAC NHAN CUOI CUNG CUA DUYEN (2026-10): CHI loai DUY NHAT trang thai "Thất bại", khop
// TOAN BO chuoi (khong phai substring) de tuyet doi khong dung nham cac trang thai khac. KHONG
// con loai Huy/Hoan hang/Hoan tien... nhu ban truoc — thay doi nay AP DUNG CHO MOI bao cao doc
// tu Base (A, C, KPI Pancake, Checklist MKT, Dashboard...). Rieng Bao cao B/POS dung quy tac
// RIENG o POS_EXCLUDED_ORDER_STATUSES_ ben duoi (khac cot, khac gia tri).
var EXCLUDED_ORDER_STATUSES_ = ['that bai'];
function _isExcludedOrderStatus_(trangThai) {
  var s = _stripVN_(trangThai).trim();
  if (!s) return false;
  return _bizRules_().baseSet[s.replace(/\s+/g, ' ')] === 1; // danh sach cau hinh duoc (bizRules.baseExcludedStatuses), mac dinh = EXCLUDED_ORDER_STATUSES_
}


// Chuan hoa gia tri tien: khong co don nao thuc te duoi 1 nghin dong. Neu Sheet nhap thieu 3 so 0
// (vd go "900" thay vi "900000" — pho bien khi go tat theo don vi nghin), gia tri doc len se < 1000
// va SAI mot cach am tham (thieu dung 1000 lan) neu khong xu ly. Voi moi so > 0 va < 1000, hieu la
// dang nhap theo don vi nghin dong va nhan lai 1000 cho dung don vi dong that.
function _normMoney_(n) {
  // Neu o tien la CHUOI TEXT (thuong gap khi copy/paste tu Excel/file khac, hoac o duoc dinh
  // dang dang Text trong Sheet) co dau phay/cham phan cach hang nghin va/hoac ky hieu tien te
  // (vd "1,000,000", "1.000.000đ", "1,000,000 ₫") thi Number(...) se ra NaN, va "NaN || 0" se
  // AM THAM tra ve 0 — lam mat doanh thu ma khong bao loi gi. Don vi VND khong dung phan thap
  // phan (khong co le), nen an toan de bo HET dau cham/phay/khoang trang/ky hieu tien te truoc
  // khi parse so.
  if (typeof n === 'string') {
    n = n.replace(/[.,\s₫đĐ]/g, '');
  }
  n = Number(n) || 0;
  if (n > 0 && n < 1000) return n * 1000;
  return n;
}

function splitMulti_(str, delimiter) {
  if (!str && str !== 0) return [];
  var s = String(str);
  if (!s.trim()) return [];
  return s.split(delimiter).map(function(x){ return x.trim(); }).filter(function(x){ return x !== ''; });
}

// Toan bo ten that da tung duoc ghi nhan la Nhan vien/Sale (gop ca ten hien thi tren Pancake
// VA ten Sale CRM da khop trong bang "Khớp tên Nhân viên Pancake ↔ Sale CRM"), chuan hoa qua
// _normTxt_ (bo khoang trang thua + chu thuong, GIU dau) de so khop khong phan biet hoa/thuong.
// Cache trong pham vi 1 lan chay (doGet/doPost) — khong can doc lai sheet nhieu lan trong cung
// 1 request du goi _donSaleNamesFromThe_ hang chuc/hang tram lan (vd duyet het dong "dữ liệu đơn").
var __pancakeKnownSaleSet_ = null;
function _pancakeKnownSaleNameSet_() {
  if (__pancakeKnownSaleSet_) return __pancakeKnownSaleSet_;
  var set = {};
  try { pancakeAllNames_().forEach(function(n){ set[_normTxt_(n)] = true; }); } catch (e) {}
  try {
    var map = readPancakeMap_();
    Object.keys(map).forEach(function(k){
      set[_normTxt_(k)] = true;
      if (map[k]) set[_normTxt_(map[k])] = true;
    });
  } catch (e) {}
  __pancakeKnownSaleSet_ = set;
  return set;
}

// Cot "Thẻ" trong sheet "dữ liệu đơn" (Pancake POS) chua CA ten sale LAN cac tag KHONG PHAI
// sale (trang thai don nhu "Đang giao hàng"/"Chưa đối soát"/"Giao không thành", hoac cac nhan
// khac nhu "VIP"/"Freeship"...), vd "anhNP1999, Đang đối soát, VIP" hoac "dungnguyen1995,
// bichnguyen1993, Giao không thành" (nhieu sale + nhieu tag khac). Ban chat: don vAn chia cho
// DUNG NHUNG SALE THAT SU co mat, bat ke con lai bao nhieu hang muc the khac khong phai sale.
// Uu tien doi chieu tung token voi danh sach Nhan vien/Sale THAT SU da tung ghi nhan (xem
// _pancakeKnownSaleNameSet_) — cach nay dung duoc ca voi tag 1-tu khong phai sale (vd "VIP",
// "Freeship") ma heuristic khoang-trang truoc day khong loai duoc. Chi khi KHONG token nao
// khop duoc danh sach da biet (vd sale qua moi, chua tung xuat hien o dau) moi lui ve heuristic
// cu: giu token khong co khoang trang (ten dang nhap Pancake khong co dau cach; tag/trang thai
// tieng Viet nhieu chu luon co) — de khong lam mat hoan toan 1 sale that nhung chua kip ghi nhan.
// Loc "Theo Team" o Bao cao B (POS) bi ra 0 doanh thu du Team da co du thanh vien — nguyen nhan:
// cot "Thẻ" trong sheet "dữ liệu đơn" ghi USERNAME dang nhap Pancake (vd "ninhnga99"), trong khi
// Team/CareData.cs dung TEN SALE CHUAN (vd "Ngà") — 2 dang ten KHAC NHAU, so sanh truc tiep
// khong bao gio khop. PancakeNameMap da co san anh xa 2 chieu nay (dung cho Bao cao tuong tac/SDT
// Pancake) — tai su dung de MO RONG moi ten trong bo loc thanh ca chinh no LAN cac username
// Pancake da tung khop voi ten do, truoc khi dem so sanh voi "Thẻ".
// Tên Sale của CÙNG 1 NGƯỜI (tài khoản gắn nhiều tên, vd thuthuy95 + thuthuy1995): fold tên → mọi tên cùng người.
// Nguồn: cột "names" của sheet Users (admin gắn trong 🔑 Tài khoản). Dùng để bộ lọc Sale/Team và bảng "Theo Team" của
// mọi báo cáo nhận ra các tên khác nhau của 1 người (Base ghi tên này, Pos ghi tên kia) thay vì coi là 2 người.
// KHOP DANH TINH CHUAN cho bo loc Sale cua MOI bao cao: tap ten (da _normTxt_) = cac ten nguoi dung chon + moi ten cung nguoi (Khop Sale:
// The/tai khoan Sale/SaleDirectory/PancakeNameMap). Chon ten nao trong nhom cung ra du du lieu cua ca nhom (2 chieu). Truoc day Bao cao D, KPI Pancake
// va L so khop ten THO nen ten da khop van bi bo sot (ra soat 2026-10-15).
function _saleFilterNameSet_(arr) {
  var set = {};
  _expandSaleFilterWithPancakeAliases_((arr || []).filter(Boolean)).forEach(function(n) { var k = _normTxt_(n); if (k) set[k] = true; });
  return set;
}
function _userAliasGroups_() {
  var map = {};
  try {
    readUsers_(getCrmSS_().getSheetByName(SH_USER)).forEach(function(u) {
      // CHI tai khoan Sale (role 'cs') moi tinh "nhieu ten = 1 nguoi" — dung nhu phia client (_personAliases). Tai khoan Leader/Quan ly/Admin
      // cung co cot 'names' nhung do la DANH SACH NHIEU NGUOI KHAC NHAU (pham vi quan ly): neu gop vao thi chon 1 Sale hay 1 Team keo theo ca danh sach
      // do (va cac danh sach chong nhau gop thanh 1 cuc) -> loc Sale/Team ra sai (loi 'loc Team VP/OL van sai', sua 2026-10-15).
      if (String(u.role || 'cs') !== 'cs') return;
      var all = [];
      (u.names || []).concat([u.name]).forEach(function(n) { n = String(n || '').trim(); if (n && all.indexOf(n) === -1) all.push(n); });
      if (all.length < 2) return;
      all.forEach(function(n) {
        var k = _normTxt_(n), cur = map[k] || [];
        all.forEach(function(x) { if (cur.indexOf(x) === -1) cur.push(x); });
        map[k] = cur;
      });
    });
  } catch (e) {}
  // Thẻ do admin gán trong Quản lý Team (Settings 'salePersonTags' = { "<tên chính>": ["thẻ", ...] }): cùng 1 người.
  try {
    var rawTags = getSetting_('salePersonTags');
    if (rawTags) {
      var tagObj = JSON.parse(rawTags) || {};
      Object.keys(tagObj).forEach(function(primary) {
        var uniq = [];
        [primary].concat(Array.isArray(tagObj[primary]) ? tagObj[primary] : []).forEach(function(x) { x = String(x || '').trim(); if (x && uniq.indexOf(x) === -1) uniq.push(x); });
        if (uniq.length < 2) return;
        uniq.forEach(function(n) {
          var k = _normTxt_(n), cur = map[k] || [];
          uniq.forEach(function(x) { if (cur.indexOf(x) === -1) cur.push(x); });
          map[k] = cur;
        });
      });
    }
  } catch (e2) {}
  return map;
}
// Tra ham (ten sale bat ky) -> KHOA "cung 1 nguoi" (chuoi da chuan hoa): moi ten cua CUNG 1 nguoi cho cung 1 khoa.
// Dung cho Ty le chot (don dem theo ten Sale tren POS, tuong tac lay theo ten Sale Pancake — 2 ten co the KHAC nhau
// du cung 1 nguoi, vd base 'thuydinh1995' vs pos 'thuydinh95'). Hop nhat TAT CA nguon lien ket da co:
//  (1) cot 'names' sheet Users + Settings 'salePersonTags' (qua _userAliasGroups_);
//  (2) SaleDirectory: ma Sale / ten Facebook / user Base / the tag Pancake cua cung 1 dong;
//  (3) PancakeNameMap: ten Pancake -> DUNG 1 ten Sale. Dong gan 'saleA|saleB' (1 ten Pancake chia nhieu Sale) BO QUA,
//      vi noi qua ten Pancake se gop nham 2 NGUOI KHAC NHAU thanh 1.
// Union-find, goc = khoa nho nhat theo thu tu chu cai -> ket qua on dinh, khong phu thuoc thu tu doc sheet.
function _salePersonKeyFn_() { return _salePersonIdentity_().key; }
// DANH TINH CHUAN: key(name) = khoa cung nguoi; members(name) = MOI ten da biet cua nguoi do (de tra cau hinh theo ten, vd % hoa hong/kenh dat duoi 1 ten khac);
// primary(name) = TEN CHINH on dinh de hien thi/tinh hoa hong-thuong (E/G): uu tien (1) khoa 'ten chinh' cua The (salePersonTags), (2) ten dau tien cua tai khoan Sale,
// (3) 'user Base' cua SaleDirectory, (4) neu van chua co: ten nho nhat theo thu tu chu cai trong cac ten da biet + cac ten truyen vao (observed).
var _identityMemo_ = null, _identityMemoOn_ = false;   // MAC DINH TAT (nhieu cho/ test doi cau hinh giua 2 lan goi trong 1 lan chay); chi _tbComputeRewards_ bat
function _salePersonIdentity_(observed) {
  // TOI UU 2026-11-30: khi _identityMemoOn_ (chi trong _tbComputeRewards_), goi KHONG co `observed` (_salePersonKeyFn_, _tbTeam_...) nho 30 s trong 1 lan chay — truoc day moi lan goi dung lai
  // union-find tu Users + The + SaleDirectory + PancakeMap (Thuong doi: _srCloseRateSectionsFromBase_ goi it nhat 2 lan/ky x 6 ky). Goi CO observed giu nguyen. Xoa nho: _aliasSrcMemoClear_.
  var __memoOn = typeof _identityMemoOn_ !== 'undefined' && _identityMemoOn_ && (!observed || !observed.length);
  if (__memoOn && _identityMemo_ && Date.now() - _identityMemo_.t < 30000) return _identityMemo_.v;
  var parent = {}, disp = {};
  function find(x) {
    var r = x;
    while (parent[r] !== undefined && parent[r] !== r) r = parent[r];
    while (x !== r && parent[x] !== undefined) { var nx = parent[x]; parent[x] = r; x = nx; }
    return r;
  }
  // Duyen chot 2026-10-25: KHONG co sale nao ten toan so. Token so (STT Pancake "8", "13"...) lot vao danh sach ten/the cua 1 nguoi thi KHONG duoc gop vao nhom va KHONG bao gio thanh ten chinh
  // (truoc day "8" nam trong nhom huyenmaii1990, quy tac 'ten nho nhat theo chu cai' chon "8" lam ten chinh nen file doi soat in "ninhnga99,8" thay cho huyenmaii1990).
  function note(raw) { if (_isNumericTag_(raw)) return; var k = _normTxt_(raw); if (k && !disp[k]) disp[k] = String(raw).trim(); }
  function union(a, b) {
    if (_isNumericTag_(a) || _isNumericTag_(b)) return;
    note(a); note(b);
    a = _normTxt_(a); b = _normTxt_(b);
    if (!a || !b) return;
    var ra = find(a), rb = find(b);
    if (ra === rb) return;
    if (ra < rb) parent[rb] = ra; else parent[ra] = rb;
  }
  function unionAll(arr) { arr = (arr || []).filter(function(x) { return !_isNumericTag_(x); }); for (var i = 1; i < arr.length; i++) union(arr[0], arr[i]); if (arr.length === 1) note(arr[0]); }
  var prim = {};   // goc nhom -> ten chinh
  function setPrim(name) { if (_isNumericTag_(name)) return; var k = _normTxt_(name); if (!k) return; note(name); var r = find(k); if (!prim[r]) prim[r] = disp[k]; }
  var tagPrimaries = [];
  try {
    var groups = _userAliasGroups_();
    Object.keys(groups).forEach(function(k) { unionAll(groups[k] || []); });
  } catch (e1) {}
  try {
    (readSaleDirectory_().list || []).forEach(function(rec) {
      unionAll([rec.maSale, rec.code, rec.tenFacebook, rec.userBase, rec.tenTagPancake].filter(Boolean));
    });
  } catch (e2) {}
  try {
    var pkMap = readPancakeMap_();
    Object.keys(pkMap).forEach(function(pn) {
      var t = String(pkMap[pn] || '').split('|').map(function(x) { return x.trim(); }).filter(Boolean);
      if (t.length === 1) union(pn, t[0]);
    });
  } catch (e3) {}
  // ten chinh theo thu tu uu tien (cac quy tac chay SAU khi da gop xong nen khoa 'find' la khoa cuoi cung)
  var tagFixed = {};   // nhom da co TEN CHINH do admin dat o Khop sale -> khong doi
  try { var tg = JSON.parse(getSetting_('salePersonTags') || '{}') || {}; Object.keys(tg).forEach(function(p) { if ((tg[p] || []).length) { setPrim(p); var kp = _normTxt_(p); if (kp) tagFixed[find(kp)] = 1; } }); } catch (e4) {}
  try { readUsers_(getCrmSS_().getSheetByName(SH_USER)).forEach(function(u) { if (String(u.role || 'cs') !== 'cs') return; var first = ((u.names || []).filter(function(x) { return !_isNumericTag_(x); })[0]) || u.name; if (first) setPrim(first); }); } catch (e5) {}
  try { (readSaleDirectory_().list || []).forEach(function(rec) { if (rec.userBase) setPrim(rec.userBase); }); } catch (e6) {}
  // quy tac cuoi: chua co ten chinh -> ten nho nhat (chu cai) trong cac ten da biet + ten quan sat duoc
  (observed || []).forEach(function(n) { note(n); });
  var minOf = {};
  Object.keys(disp).forEach(function(k) { var r = find(k); if (prim[r]) return; if (!minOf[r] || k < _normTxt_(minOf[r])) minOf[r] = disp[k]; });
  // TEN CHINH KHONG DUOC LA TEN HIEN THI CO KHOANG TRANG (Duyen 2026-11-10: Bao cao B hien "Nguyễn Thị Bích", "Trịnh Phương Anh", "Nguyễn Phương Anh",
  // "Nguyễn Thị Hải Yến" thay cho Biichnguyen1993/anhtrinh1995/anhNP1999/yenNTH2004 nhu Bao cao A). NGUYEN NHAN GOC: quy tac (2) lay TEN DAU TIEN cua tai khoan
  // CRM, voi 1 so nguoi do la ten day du. Ten Base/Pos/Pancake la username KHONG khoang trang (token co khoang trang bi loai khoi cot The) nen neu ten chinh dang
  // chua khoang trang ma nhom co username -> doi sang username (uu tien co chu so, roi theo user Base trong danh ba, roi chu cai). Nhom admin da dat ten chinh
  // o Khop sale (tagFixed) KHONG doi. Them: ten chinh la chu khong co so ("ninhLTK") ma nhom co username Base tuong ung ("ninhLTK1984") -> doi ve username Base.
  var dirBase = {}; try { (readSaleDirectory_().list || []).forEach(function(rec) { if (rec.userBase) dirBase[_normTxt_(rec.userBase)] = 1; }); } catch (e7) {}
  var fixedWs = {};
  Object.keys(disp).forEach(function(k0) {
    var r = find(k0); if (fixedWs[r] || tagFixed[r]) return;
    var cur = prim[r] || minOf[r]; if (!cur) return;
    var curWs = /\s/.test(cur), curNorm = _normTxt_(cur), cands = [];
    // ten chinh la chu khong co so (vd "ninhLTK") ma nhom co username Base bat dau bang chinh no + so (vd "ninhLTK1984") -> cung doi ve username Base de khop Bao cao A
    if (!curWs && /\d/.test(cur)) return;
    Object.keys(disp).forEach(function(k1) {
      if (find(k1) !== r || /\s/.test(disp[k1])) return;
      if (curWs || (/\d/.test(disp[k1]) && _normTxt_(disp[k1]).indexOf(curNorm) === 0)) cands.push(disp[k1]);
    });
    if (!cands.length) return;
    cands.sort(function(a, b) {
      var sa = (dirBase[_normTxt_(a)] ? 0 : 2) + (/\d/.test(a) ? 0 : 1), sb = (dirBase[_normTxt_(b)] ? 0 : 2) + (/\d/.test(b) ? 0 : 1);
      return sa !== sb ? sa - sb : (_normTxt_(a) < _normTxt_(b) ? -1 : 1);
    });
    fixedWs[r] = 1; prim[r] = cands[0];
  });
  var __idv = {
    key: function(name) { return find(_normTxt_(name)); },
    members: function(name) {
      var k = _normTxt_(name), r = find(k), out = [], seen = {};
      function add(n) { var nk = _normTxt_(n); if (nk && !seen[nk]) { seen[nk] = 1; out.push(n); } }
      add(String(name).trim());
      Object.keys(disp).forEach(function(x) { if (find(x) === r) add(disp[x]); });
      return out;
    },
    primary: function(name) { var raw = String(name == null ? '' : name).trim(); if (!raw) return raw; var r = find(_normTxt_(raw)); return prim[r] || minOf[r] || raw; }
  };
  if (__memoOn) _identityMemo_ = { t: Date.now(), v: __idv };
  return __idv;
}
// Gop them cac ten "mo coi" theo QUY UOC SAN CO cua _resolveBonusSale_ (tinh thuong): ten co DON nhung KHONG co tuong tac Pancake
// nao (vd POS ghi 'thuydinh95', Pancake/CRM ghi 'thuydinh1995') duoc gop vao ten co tuong tac neu phan CHU (bo so duoi, >= 4 ky tu)
// trung KHOP DUNG 1 ten. Nhap nhang (>= 2 ung vien) hoac khong co ung vien -> KHONG gop (de canh bao hien ra, khong doan bua).
// Chi gop ten mo coi; ten da co tuong tac rieng khong bao gio bi gop sang ten khac. baseKey = ket qua _salePersonKeyFn_().
function _salePersonKeyWithOrphanFold_(baseKey, anchorNames, orderNames) {
  function stem(n) { var k = _foldSaleKey_(n).replace(/[0-9]+$/, ''); return k.length >= 4 ? k : ''; }
  var anchorKeys = {}, stemToAnchors = {};
  (anchorNames || []).forEach(function(n) {
    var k = baseKey(n); anchorKeys[k] = true;
    var st = stem(n); if (st) { if (!stemToAnchors[st]) stemToAnchors[st] = {}; stemToAnchors[st][k] = true; }
  });
  var redirect = {};
  (orderNames || []).forEach(function(n) {
    var k = baseKey(n);
    if (anchorKeys[k] || redirect[k] !== undefined) return;
    var st = stem(n); if (!st) return;
    var cands = Object.keys(stemToAnchors[st] || {});
    if (cands.length === 1) redirect[k] = cands[0];
  });
  return function(name) { var k = baseKey(name); return redirect[k] !== undefined ? redirect[k] : k; };
}
// Trả hàm (tên sale bất kỳ) → tên Team; tìm theo chính tên đó, rồi theo MỌI tên khác của cùng người, rồi theo bảng khớp tên Pancake.
// Thành viên Team gồm cả leader (giống tab Quản lý Team). Không tìm ra → unassigned.
function _makeTeamResolver_(unassigned) {
  var teamFold = {};
  readTeams_(getCrmSS_().getSheetByName(SH_TEAM)).forEach(function(t) {
    [t.leader].concat(t.members || []).forEach(function(u) { if (u) teamFold[_normTxt_(u)] = t.name; });
  });
  var groups = _userAliasGroups_();
  var pk = readPancakeMap_(), pkFold = {};
  Object.keys(pk).forEach(function(n) { pkFold[_normTxt_(n)] = pk[n]; });
  return function(raw) {
    var f = _normTxt_(raw);
    if (teamFold[f]) return teamFold[f];
    var al = groups[f] || [];
    for (var i = 0; i < al.length; i++) { var t1 = teamFold[_normTxt_(al[i])]; if (t1) return t1; }
    var mapped = pkFold[f];
    if (mapped) {
      var cands = String(mapped).split('|').map(function(x) { return x.trim(); }).filter(Boolean);
      for (var j = 0; j < cands.length; j++) {
        var t2 = teamFold[_normTxt_(cands[j])]; if (t2) return t2;
        var al2 = groups[_normTxt_(cands[j])] || [];
        for (var k = 0; k < al2.length; k++) { var t3 = teamFold[_normTxt_(al2[k])]; if (t3) return t3; }
      }
    }
    return unassigned;
  };
}
// TOI UU 2026-11-30 (do xemThoiGianTeamBonus: _tbTeam_ = 15,3 s tren 42,9 s): ham nay nap 3 nguon (PancakeMap, nhom ten Users/the, SaleDirectory) MOI LAN goi, ma _tbTeam_ goi cho TUNG thanh vien doi (~30 lan).
// Nay tach buoc nap ra _expandAliasSources_() — caller goi nhieu lan nap 1 lan roi truyen vao tham so 2 (TUY CHON; khong truyen = tu nap nhu cu). Ket qua y het.
// Nho TRONG 1 LAN CHAY (30 s) — moi noi goi _expandSaleFilterWithPancakeAliases_ theo TUNG TEN (B co loc sale: aliasMemoB_ ~60 ten; _saleWantedFn_; _tbTeam_ ~30 nguoi) khong con doc lai Users/tag moi lan
// (_userAliasGroups_ doc sheet Users + Settings ~0,5 s/lan — do 30/11: _tbTeam_ 15,3 s). Xoa nho khi ghi Settings / PancakeMap / SaleDirectory (_aliasSrcMemoClear_). Web app + trigger = moi request 1 global moi nen khong cu qua request khac.
var _aliasSrcMemo_ = null;
function _aliasSrcMemoClear_() { _aliasSrcMemo_ = null; _identityMemo_ = null; _pkTrIdx_ = null; }
function _expandAliasSources_() {
  if (_aliasSrcMemo_ && Date.now() - _aliasSrcMemo_.t < 30000) return _aliasSrcMemo_.v;
  var pkMap = {}, grp = {}, dirList = [];
  try { pkMap = readPancakeMap_(); } catch (e0) {}
  try { grp = _userAliasGroups_(); } catch (e1) {}
  try { dirList = readSaleDirectory_().list || []; } catch (e2) {}
  var pkEntries = Object.keys(pkMap).map(function(pn) {
    return { pn: pn, sales: String(pkMap[pn] || '').split('|').map(function(x) { return x.trim(); }).filter(Boolean) };
  });
  var dirVariants = dirList.map(function(rec) { return [rec.maSale, rec.code, rec.tenFacebook, rec.userBase, rec.tenTagPancake].filter(Boolean); });
  var v = { grp: grp, pkEntries: pkEntries, dirVariants: dirVariants };
  _aliasSrcMemo_ = { t: Date.now(), v: v };
  return v;
}
function _expandSaleFilterWithPancakeAliases_(names, src) {
  if (!names || !names.length) return names;
  // SUA 2026-10-15 (Duyen: "loc team van sai"): ban cu mo rong THEO TUNG BUOC 1 LAN (PancakeMap -> Users/the -> SaleDirectory) nen chuoi
  // A~B (the) roi B~C (SaleDirectory) chi noi duoc khi dung thu tu; ten them o buoc sau khong duoc mo rong lai bang buoc truoc. Nay nap 3 nguon
  // MOT LAN roi lap DEN KHI KHONG THEM DUOC TEN NAO NUA (dong day chuyen A~B~C bat ke thu tu) — ket qua 2 chieu: chon ten nao trong nhom
  // cung ra DU moi ten da khop. Nguon "Khop sale" = salePersonTags (xem _userAliasGroups_).
  src = src || _expandAliasSources_();
  var grp = src.grp, pkEntries = src.pkEntries, dirVariants = src.dirVariants;
  var out = [], seen = {};
  function add(n) { var k = _normTxt_(n); if (!k || seen[k]) return false; seen[k] = true; out.push(n); return true; }
  names.forEach(function(n) { if (n) add(n); });
  // PancakeNameMap: ten Pancake -> "saleA" hoac "saleA|saleB". Chieu thuan: co sale trong bo loc -> them ten Pancake. Chieu nguoc: CHI khi 1-1
  // (giong _salePersonKeyFn_) — dong chia 2 nguoi khong duoc gop 2 nguoi do lam 1.
  var changed = true, guard = 0;
  while (changed && guard++ < 10) {
    changed = false;
    pkEntries.forEach(function(e) {
      if (e.sales.some(function(sn) { return seen[_normTxt_(sn)]; })) { if (add(e.pn)) changed = true; }
      if (e.sales.length === 1 && seen[_normTxt_(e.pn)]) { if (add(e.sales[0])) changed = true; }
    });
    out.slice().forEach(function(n) { (grp[_normTxt_(n)] || []).forEach(function(a) { if (add(a)) changed = true; }); });
    dirVariants.forEach(function(v) {
      if (v.some(function(x) { return seen[_normTxt_(x)]; })) v.forEach(function(x) { if (add(x)) changed = true; });
    });
  }
  return out;
}

// Ten "sale" dac biet co khoang trang tren cot The (khong phai username Pancake) nhung ke toan van tinh la 1 sale rieng — vd
// "Diệu Tâm DMP" (don Kenh Duoc, thang 9: 2 don / 32.250.000d). Khong them thi bi coi la tag va don roi vao "(chưa gán sale)".
// Gia tri phai o dang chuan hoa _normTxt_ (chu thuong, giu dau).
var POS_EXTRA_SALE_NAMES_ = ['diệu tâm dmp'];
// ═══ KHOP SALE (2026-10-15) — mot muc duy nhat de admin khop moi ten cua 1 nguoi: Pancake, Base (Sale ban / Nguoi tao), Pos (cot The),
// ten + tai khoan CRM, "🗂️ Quan ly tai khoan" (ma Sale, TK Facebook, user Base, the Pancake). Luu o Settings 'salePersonTags' = { "<ten chinh>": ["ten khac", ...] }
// (cung kho voi "The nhan vien" cu — _userAliasGroups_ / _expandSaleFilterWithPancakeAliases_ / _salePersonKeyFn_ DA doc san => loc Sale/Team,
// bao cao A/B/E/F/G, an Sale deu dung chung, 2 chieu). Ham duoi chi LIET KE ten dang co o tung nguon + so lan xuat hien de admin khop.
function saleMatchCandidates_(p) {
  var u = _sessUser_(p && p.token);
  if (!u) return { ok: false, error: 'Can dang nhap.', code: 'AUTH' };
  if (u.role !== 'admin' && u.role !== 'manager') return { ok: false, error: 'Chi admin/quan ly moi dung muc Khop sale.', code: 'FORBIDDEN' };
  var byKey = {}, errors = [];
  function add(name, src, n) {
    name = String(name == null ? '' : name).trim(); if (!name || name === '(chưa gán sale)') return;
    var k = _normTxt_(name), rec = byKey[k] || (byKey[k] = { name: name, srcs: {} });
    rec.srcs[src] = (rec.srcs[src] || 0) + (n || 1);
  }
  function safe(label, fn) { try { fn(); } catch (e) { errors.push(label + ': ' + (e && e.message || e)); } }
  safe('crm', function() { readUsers_(getCrmSS_().getSheetByName(SH_USER)).forEach(function(x) { add(x.username, 'crm_user'); add(x.name, 'crm_name'); (x.names || []).forEach(function(n) { add(n, 'crm_name'); }); }); });
  safe('directory', function() { (readSaleDirectory_().list || []).forEach(function(r) { add(r.maSale, 'dir_ma'); add(r.tenFacebook, 'facebook'); add(r.userBase, 'dir_base'); add(r.tenTagPancake, 'pancake'); }); });
  safe('pancake', function() { pancakeAllNames_().forEach(function(n) { add(n, 'pancake'); }); Object.keys(readPancakeMap_()).forEach(function(n) { add(n, 'pancake'); }); });
  safe('base', function() { readDTTong_().forEach(function(r) { splitMulti_(r.saleBan, ',').filter(function(n) { return !_isNumericTag_(n); }).forEach(function(n) { add(n, 'base'); }); if (r.nguoiTao) add(r.nguoiTao, 'base_creator'); }); });
  safe('pos', function() { readDonChiTiet_().forEach(function(r) { _donSaleNamesFromThe_(r.theSale).forEach(function(n) { add(n, 'pos'); }); }); });
  var keyFn = _salePersonKeyFn_();
  var names = Object.keys(byKey).map(function(k) { var r = byKey[k]; r.person = keyFn(r.name); return r; });
  names.sort(function(a, b) { return a.name.toLowerCase() < b.name.toLowerCase() ? -1 : 1; });
  var tags = {}; try { var raw = getSetting_('salePersonTags'); if (raw) tags = JSON.parse(raw) || {}; } catch (e3) {}
  return { ok: true, names: names, tags: tags, errors: errors };
}

// Token CHI GOM CHU SO (vd "8", "10", "2.5") la TAG/so thu tu cua Pancake, KHONG phai ten sale. SUA 2026-10-23 (Duyen thay bang Bao cao tinh don thuan co 2 "sale" ten 8 va 10
// duoc chia doanh so): NGUYEN NHAN GOC = quy tac nhan token "khong khoang trang + co chu so" (de bat ten dang nhap kieu ninhnga99) vo tinh nhan ca "8"/"10" vi chung cung co chu so.
// Duyen chot 2026-10-24: KHONG co sale nao ten toan so (ten sale = ten trong profile: Base/Pos/Pancake/CRM). Token chi gom so/dau ("8", "13", "#8", "8.", "(13)") hoac "STT 8" la so thu tu Pancake.
function _isNumericTag_(tok) { var t = String(tok == null ? '' : tok).trim(); return /^[#\d\s.,\-\/()]+$/.test(t) || /^stt\s*[#\d.\s]+$/i.test(t); }
function _saleNamesClean_(csv) { return String(csv == null ? '' : csv).split(',').map(function(x) { return x.trim(); }).filter(function(x) { return x && !_isNumericTag_(x); }); }
function _donSaleNamesFromThe_(theStr) {
  var tokens = splitMulti_(theStr, ',').filter(function(t) { return !_isNumericTag_(t); });
  if (!tokens.length) return [];
  var known = _pancakeKnownSaleNameSet_();
  // SUA 2026-10-05 (loi lech doanh thu Pos vs ke toan, vd ninhnga99 906.411.333 vs 816.953.667): TRUOC DAY chi giu token
  // nam trong danh sach "known" (PancakeStats + PancakeNameMap). Sale THAT chua tung duoc nhap vao 2 sheet do (vd
  // biichnguyen1993, dungnguyen1995, giangnguyen1990, nguyenngo1988, thuydinh95, nonghong88, mainguyen97...) bi BO RA ngay khi
  // don co >=1 sale khac da biet — don chia 2 nguoi chi con 1 nguoi nhan CA tien (nguoi kia mat phan), nen sale nay bi thieu
  // (bichnguyen1993 86 don -> 39) va sale di cung bi thua (ninhnga99 +89tr). Fix: ngoai danh sach known, van nhan token
  // KHONG khoang trang va co CHU SO (ten dang nhap Pancake luon dang "ninhnga99"), con tag/trang thai thuong co khoang trang
  // ("Chưa đối soát", "Giao không thành") hoac khong co so ("VIP", "Freeship") van bi loai nhu cu.
  var matched = tokens.filter(function(tok) {
    if (known[_normTxt_(tok)]) return true;
    if (POS_EXTRA_SALE_NAMES_.indexOf(_normTxt_(tok)) !== -1) return true;
    return !/\s/.test(tok) && /\d/.test(tok);
  });
  if (matched.length) return matched;
  return tokens.filter(function(tok) { return tok && !/\s/.test(tok); });
}
// SUA 2026-09-30 theo xac nhan CUOI CUNG cua Duyen: viec loai don khoi doanh so Bao cao B
// CHI dua vao MOT nguon DUY NHAT — cot rieng "Trạng thái" (cot O trong sheet "dữ liệu đơn"):
// loai neu la Huỷ / Đã hoàn / Đang hoàn. Cot "Thẻ" (C) TUYET DOI KHONG con dung de xet trang
// thai nua — chi dung de tach ten sale chia doanh thu (xem _donSaleNamesFromThe_ o tren).
// (Ban than sheet cung da duoc Duyen xoa het cac dong Huy/Hoan/Dang hoan thu cong; ham nay
// van giu de an toan cho du lieu phat sinh sau nay.)
// SUA 2026-10 theo xac nhan CUOI CUNG cua Duyen: POS (sheet "dữ liệu đơn", cot "Trạng thái đơn")
// loai DUNG 4 trang thai "Hủy đơn", "Hoàn đơn", "Đã hoàn", "Đang hoàn" (khop TOAN BO chuoi, khong dau/khong
// phan biet hoa-thuong; 'Đã hoàn' duoc Duyen xac nhan bo sung 2026-10-12 — ban 711bd52 lo bo mat) — KHAC HOAN TOAN quy tac cua Base (chi "Thất bại", xem EXCLUDED_ORDER_STATUSES_
// o tren). Ham nay CHI duoc goi boi Bao cao B (+E che do Pos, F, G) — khong dung cho Base.
var POS_EXCLUDED_ORDER_STATUSES_ = ['huy don', 'hoan don', 'da hoan', 'dang hoan'];
function _donHasExcludedStatus_(trangThaiCol) {
  var s = _stripVN_(trangThaiCol).trim();
  if (!s) return false;
  return _bizRules_().posSet[s.replace(/\s+/g, ' ')] === 1; // danh sach cau hinh duoc (bizRules.posExcludedStatuses), mac dinh = POS_EXCLUDED_ORDER_STATUSES_
}

// ── Doc toan bo sheet "DT TỔNG " thanh mang object ──
// Cai dat "An/Hien Page & Sale khoi bao cao chung" (yeu cau 2026-09-25): admin tu chon
// nhung Page/kenh va Sale khong thuoc pham vi quan ly cua minh de AN khoi moi bao cao
// dung chung (Dashboard, Bao cao doanh so A-E, KPI Pancake...). Luu 2 setting JSON array
// dung chung pattern voi cac setting khac (getSetting_/setSetting_).
// Bao cao B (Pos) cung phai AN Page/Sale theo cai dat admin (hiddenChannels/hiddenSales) nhu Bao cao A — truoc day B khong kiem tra nen sale da nghi/an
// (vd Dung1987) van hien trong bao cao Pos. So khop theo NGUOI (moi ten cung 1 nguoi qua _salePersonKeyFn_), khong theo chuoi y nguyen.
// Tra ve null neu admin khong an gi. Don chi bi an khi MOI sale tren don deu bi an (con >=1 sale khong an thi giu, giong _isDTRowHidden_).
function _donHiddenChecker_() {
  var sets = _hiddenPageSaleSets_();
  if (!sets.sales.length && !sets.channels.length) return null;
  var keyFn = sets.sales.length ? _salePersonKeyFn_() : null, hiddenKeys = {};
  if (keyFn) sets.sales.forEach(function(n) { var k = keyFn(n); if (k) hiddenKeys[k] = true; });
  var pageById = null, pageByName = null;
  return {
    saleHidden: function(name) { if (!keyFn) return false; var k = keyFn(name); return !!k && !!hiddenKeys[k]; },
    channelHidden: function(nguonDon) {
      if (!sets.channels.length) return false;
      if (!pageById) { pageById = readPancakePageMap_(); pageByName = readPancakePageMapByName_(); }
      var kenh = _donKenhFromNguon_(nguonDon, pageById, pageByName);
      return !!kenh && sets.channels.indexOf(kenh) !== -1;
    }
  };
}
// Nguon don Pos -> kenh ban chuan: (1) ID Page o cuoi chuoi qua PancakePageMap; (2) khong co thi TEN Page qua readPancakePageMapByName_.
function _donKenhFromNguon_(nguonDon, pageById, pageByName) {
  var pid = _extractPageIdFromNguonDon_(nguonDon), kenh = pid ? (pageById[pid] || '') : '';
  if (!kenh) { var pn = _extractPageNameFromNguonDon_(nguonDon); if (pn) kenh = pageByName[_normTxt_(pn)] || ''; }
  return kenh;
}

function _hiddenPageSaleSets_() {
  var hc = [], hs = [];
  try { var v = getSetting_('hiddenChannels'); if (v) hc = JSON.parse(v); } catch (e) {}
  try { var v2 = getSetting_('hiddenSales'); if (v2) hs = JSON.parse(v2); } catch (e2) {}
  return { channels: hc, sales: hs };
}
// 1 dong DT TONG bi AN neu: kenh ban nam trong danh sach an, HOAC tat ca sale tren dong do
// (co the nhieu ten, cach nhau dau phay) deu nam trong danh sach an sale (con >=1 sale
// KHONG bi an thi van hien binh thuong, tranh an nham don co ca sale minh quan ly dung chung).
function _isDTRowHidden_(kenhBan, saleBan, sets) {
  if (sets.channels.length && kenhBan && sets.channels.indexOf(kenhBan) !== -1) return true;
  if (sets.sales.length && saleBan) {
    var names = String(saleBan).split(',').map(function(s){ return s.trim(); }).filter(function(s){ return s && !_isNumericTag_(s); }); // loai token toan so (STT Pancake)
    if (names.length && names.every(function(n){ return sets.sales.indexOf(n) !== -1; })) return true;
  }
  return false;
}

function readDTTong_(withBoDem, withPhone) {   // withBoDem=true: đọc thêm cột U (mã bộ đếm) để nhận đơn BH không doanh thu; withPhone=true: thêm soDienThoai (cột D) — CHỈ Bảng giai đoạn dùng, mặc định KHÔNG trả SĐT
  var _t0 = Date.now();
  var vals, rowNums = null;
  // Supabase buoc 4c: khi cho phep (SB_ORD_READ=on, ban sao dong bo moi, khong dirty) doc dt_tong thay vi quet ca sheet.
  // undefined = phai doc Sheets nhu cu. Ca 2 nguon di qua CUNG 1 vong lap chuyen doi ben duoi (khong co ban logic thu hai).
  var sbd = sbReadDTTongVals_();
  if (sbd !== undefined) { vals = sbd.vals; rowNums = sbd.rowNums; }
  else {
    var ss = getDTSS_();
    var sh = ss.getSheetByName(DT_TONG_SHEET);
    if (!sh) return [];
    var last = sh.getLastRow();
    if (last < 2) return [];
    vals = _dtBlock_(sh, last - 1, 20);
  }
  var _tRead = Date.now() - _t0;
  var hiddenSets = _hiddenPageSaleSets_();
  var boDem = withBoDem ? _dtBoDemCol_() : null;
  var out = [];
  for (var i = 0; i < vals.length; i++) {
    var r = vals[i];
    // Dong rong that su: khong SDT, khong ID, VA khong co gia tri don hang (r[17]) — truoc day
    // chi check thieu SDT+ID la bo qua ca dong, nhung neu dong do LAI CO gia tri doanh thu that
    // (vd don nhap tay/import cu chua kip gan SDT/ID) thi se bi am tham mat doanh thu khoi
    // Bao cao A (thap hon thuc te ma khong bao loi gi). Them dieu kien r[17] de an toan hon.
    if (!r[3] && !r[19] && !r[17]) continue;
    var kenhBan = r[12] ? String(r[12]).trim() : '';
    var saleBan = r[13] ? String(r[13]) : '';
    if (_isDTRowHidden_(kenhBan, saleBan, hiddenSets)) continue;
    try {
      out.push({
        ngayTao:        _dtCellToVnStr_(r[0]),
        nguoiTao:       r[1] ? String(r[1]).trim() : '',
        giaoCho:        r[2],
        giaiDoan:       r[6],
        trangThai:      r[7],
        thoiGianHT:     _dtCellToVnStr_(r[10]),
        kenhBan:        kenhBan,
        saleBan:        saleBan,
        sanPham:        r[14],
        phanLoai:       r[15],
        giaTriCoc:      _normMoney_(r[16]),
        giaTriDon:      _normMoney_(r[17]),
        giaTriChenh:    _normMoney_(r[18]),
        id:             r[19],
        maBoDem:        boDem ? (boDem[(rowNums ? rowNums[i] : i + 2) - 2] || '') : '',
        soDienThoai:    withPhone ? (function (ph0) { return ph0.length >= 9 ? ph0 : ''; })(normPhone_(String(r[DT_COL_PHONE] || ''))) : undefined,
        bhZero:         _isBhZeroOrder_([r[19], r[14], r[15], r[6], r[2], boDem ? (boDem[(rowNums ? rowNums[i] : i + 2) - 2] || '') : ''].join(' '), _normMoney_(r[17]) + (_dtIsExchangeOrder_(r[15]) ? _normMoney_(r[18]) : 0))
      });
    } catch (eRow) {
      Logger.log('readDTTong_: loi doc dong ' + (rowNums ? rowNums[i] : i + 2) + ': ' + eRow);
    }
  }
  // DO HIEU NANG (xem Apps Script -> Executions): so dong, ms doc sheet (getValues) vs ms xu ly lai.
  // Neu _tRead chiem phan lon -> nghen o Google Sheets (can snapshot/luu tru); neu _tConvert lon -> nghen o code.
  Logger.log('PERF readDTTong_ src=' + (sbd !== undefined ? 'supabase' : 'sheets') + ' rows=' + vals.length + ' kept=' + out.length + ' readMs=' + _tRead + ' convertMs=' + (Date.now() - _t0 - _tRead));
  return out;
}

