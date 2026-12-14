function getSalesReportOptions_() {
  var cache = CacheService.getScriptCache();
  var cached = cache.get('srptOptions_v3');
  if (cached) { try { return JSON.parse(cached); } catch(ec) {} }
  var rows0 = readDTTong_();
  var saleSet = {}, kenhSet = {};
  for (var i0 = 0; i0 < rows0.length; i0++) {
    var salesList0 = splitMulti_(rows0[i0].saleBan, ',').filter(function(x){ return !_isNumericTag_(x); }); // loai STT Pancake
    for (var j0 = 0; j0 < salesList0.length; j0++) saleSet[salesList0[j0]] = true;
    if (rows0[i0].kenhBan) kenhSet[rows0[i0].kenhBan] = true;
  }
  var rowsB0 = readDonChiTiet_();
  var nguonSet = {}, marketerSet = {}, saleBSet = {};
  for (var iB0 = 0; iB0 < rowsB0.length; iB0++) {
    if (rowsB0[iB0].nguonDon) nguonSet[rowsB0[iB0].nguonDon] = true;
    if (rowsB0[iB0].marketer) marketerSet[rowsB0[iB0].marketer] = true;
    var saleBList0 = _donSaleNamesFromThe_(rowsB0[iB0].theSale);
    for (var jB0 = 0; jB0 < saleBList0.length; jB0++) saleBSet[saleBList0[jB0]] = true;
  }
  var srptOpt = {
    sale: Object.keys(saleSet).sort(), kenh: Object.keys(kenhSet).sort(),
    nguon: Object.keys(nguonSet).sort(), marketer: Object.keys(marketerSet).sort(),
    saleB: Object.keys(saleBSet).sort() // Sale rieng cua Bao cao B (cot "Thẻ" trong dữ liệu đơn)
  };
  try { cache.put('srptOptions_v3', JSON.stringify(srptOpt), 1800); } catch(ec) {}
  return srptOpt;
}

// "Đơn đổi" (doi hang) — giaTriDon van tinh doanh thu nhu binh thuong ("khong ship" — dung
// y voi nhan san co tren UI Bao cao A). Rieng cot "Gia tri chenh lech" (giaTriChenh, cot S)
// truoc gio CHUA duoc cong vao doanh thu o dau ca — sua: CONG THEM (khong thay the giaTriDon)
// phan chenh lech nay cho cac dong duoc phan loai la "doi hang", dung yeu cau "doanh thu =
// tong gia tri don khong ship + gia tri chenh lech cua don doi". Nhan dien don doi theo cot
// "Phan loai" chua tu "doi" (khong dau, khong phan biet hoa/thuong) — vd "Đơn đổi", "Đổi
// hàng"... deu khop; neu sheet dung 1 cum tu khac (khong chua "doi") thi dong do se khong
// duoc cong THEM phan chenh lech (van an toan, khong bi tru nham doanh thu that).
function _dtIsExchangeOrder_(phanLoai) {
  return _psheetNoAccent_(phanLoai).indexOf('doi') !== -1;
}
function _dtOrderRevenue_(m) {
  var extra = _dtIsExchangeOrder_(m.phanLoai) ? (m.giaTriChenh || 0) : 0;
  return m.giaTriDon + extra;
}

// ── Tỷ lệ chốt theo Sale / theo Kênh / theo Page — TACH DUNG CHUNG cho Bao cao A va B (2026-09).
// normRows: mang cac don DA CHUAN HOA ve 1 hinh dang chung {kenhBan, dateStr, saleBanRaw}, bat
// ke du lieu goc tu DT TONG (A) hay "du lieu don" (B). Noi dung ham nay la COPY NGUYEN VAN logic
// cu cua buildSalesReportA_ (chi doi ten bien mc[dateField]/mc.saleBan -> mc.dateStr/mc.saleBanRaw
// cho tong quat), KHONG duoc doi cong thuc khi sua — neu can doi cong thuc tinh ty le chot thi
// sua o day se anh huong CA Bao cao A lan B.
function _srCloseRateSections_(normRows, filters) {
  var UNASSIGNED = '(chưa gán sale)';
  var fFromYmd = _dateStrToVnYmd_(filters.dateFrom), fToYmd = _dateStrToVnYmd_(filters.dateTo);
  var pageCoveredDates = _pkTrackedDatesByPageAndSale_(fFromYmd, fToYmd).datesByPage;
  var hasAnyPkData = Object.keys(pageCoveredDates).length > 0;
  var pkPageMap = readPancakePageMap_(); // pageId -> kenhBan
  var kenhToPageIds = {};
  Object.keys(pkPageMap).forEach(function(pid) {
    var kn = pkPageMap[pid]; if (!kn) return;
    if (!kenhToPageIds[kn]) kenhToPageIds[kn] = [];
    kenhToPageIds[kn].push(pid);
  });
  function _srOrderCovered_(kenhBan, ymd){
    var pids = kenhToPageIds[kenhBan] || [];
    return pids.some(function(pid){ return pageCoveredDates[pid] && pageCoveredDates[pid][ymd]; });
  }

  var saleCloseRate = [];
  var closeFrom = '';
  var closeExcluded = null;   // { tongTT, pages:[{pageName,tongTT}] } tuong tac o Page CHUA khop Kenh ban nen khong tinh vao mau so ty le chot
  // Khoa "cung 1 nguoi" DUNG CHUNG cho bang theo Sale va theo Page: nguon lien ket khai bao + gop ten mo coi (xem 2 ham tren).
  var personKey = null;
  if (hasAnyPkData) {
    var pAnchor = buildPancakeReport_(filters.dateFrom, filters.dateTo, 'equal');
    var anchorNames = pAnchor.byCS.filter(function(r) { return (r.tongTT || 0) > 0; }).map(function(r) { return r.name; });
    var orderNamesAll = [];
    for (var oi0 = 0; oi0 < normRows.length; oi0++) splitMulti_(normRows[oi0].saleBanRaw, ',').filter(function(x){ return !_isNumericTag_(x); }).forEach(function(n) { orderNamesAll.push(n); }); // loai STT Pancake
    personKey = _salePersonKeyWithOrphanFold_(_salePersonKeyFn_(), anchorNames, orderNamesAll);
  }
  if (hasAnyPkData) {
    var closeOrdersBySale = {}, closeRealBySale = {}, orderDisp = {};
    for (var ci = 0; ci < normRows.length; ci++) {
      var mc = normRows[ci];
      var mcDt = parseVNDate_(mc.dateStr);
      if (!mcDt) continue;
      var mcYmd = _vnYmd_(mcDt);
      if (!_srOrderCovered_(mc.kenhBan, mcYmd)) continue;
      if (!closeFrom || mcYmd < closeFrom) closeFrom = mcYmd;
      var salesOnOrderC = splitMulti_(mc.saleBanRaw, ',').filter(function(x){ return !_isNumericTag_(x); }); // loai STT Pancake
      if (!salesOnOrderC.length) salesOnOrderC = [UNASSIGNED];
      salesOnOrderC.forEach(function(sn) {
        var pk = personKey(sn);
        closeOrdersBySale[pk] = (closeOrdersBySale[pk] || 0) + 1;
        if (!orderDisp[pk]) orderDisp[pk] = sn;
      });
      // DON THUC (Duyen 2026-12-14): moi don chi +1 cho DUNG NGUOI TAO, khong chia cho sale dong ban — dung cho ty le chot cua Team / Page (ty le tung sale van tinh ca don chia)
      if (mc.creatorRaw) { var pkCr = personKey(mc.creatorRaw); closeRealBySale[pkCr] = (closeRealBySale[pkCr] || 0) + 1; if (!orderDisp[pkCr]) orderDisp[pkCr] = mc.creatorRaw; }
    }
    var pInt2 = buildPancakeReport_(filters.dateFrom, filters.dateTo, 'equal');
    var closeAgg = {};
    // Tuong tac (Pancake) di truoc: ten hien thi uu tien ten phia Pancake; nhieu dong cung nguoi thi CONG DON tongTT (khong ghi de).
    // MAU SO = tuong tac CHI cua cac Page CO Kenh ban tuong ung (tongTTMapped) — cung quy tac voi bang theo Kenh va Sale x Page ben duoi va khop voi tu so
    // (don Base cua NGUOI TAO chi tinh khi kenh co Page Pancake + co du lieu ngay do). Truoc day cong TAT CA Page ke ca Page chua khop kenh (khong co don
    // tuong ung) -> ty le bi keo thap, lech giua bang theo Sale va bang theo Kenh/Page, lech giua bao cao thang va ngay. Chua khop Page nao (pageMapped=false)
    // thi giu cach cu (tat ca Page) de khong ra toan 0. Page bi loai duoc bao qua closeExcluded (UI an sau nut con mat).
    var useMappedTT = !!pInt2.pageMapped;
    if (useMappedTT) {
      var exclList = (pInt2.byPage || []).filter(function(p) { return !p.kenh && (p.tongTT || 0) > 0; })
        .map(function(p) { return { pageName: String(p.pageName || p.pageId), tongTT: p.tongTT || 0 }; })
        .sort(function(a, b) { return b.tongTT - a.tongTT; });
      closeExcluded = { tongTT: Math.round(exclList.reduce(function(a, p) { return a + p.tongTT; }, 0) * 100) / 100, pages: exclList.slice(0, 12) };
    }
    pInt2.byCS.forEach(function(r) {
      var k = personKey(r.name);
      if (!closeAgg[k]) closeAgg[k] = { name: r.name, tongTT: 0, orders: 0, khMoi: 0, khCu: 0, ttAll: 0, dayMap: {} };
      closeAgg[k].tongTT += useMappedTT ? (r.tongTTMapped || 0) : (r.tongTT || 0);
      closeAgg[k].khMoi += r.khMoi || 0; closeAgg[k].khCu += r.khCu || 0; closeAgg[k].ttAll += r.tongTT || 0;   // cho cac cot phu cua bieu do: % khach moi / cu, khach TB/ngay
      (r.dayList || []).forEach(function(dk) { closeAgg[k].dayMap[dk] = true; });
    });
    Object.keys(closeOrdersBySale).forEach(function(k) {
      if (!closeAgg[k]) closeAgg[k] = { name: orderDisp[k], tongTT: 0, orders: 0, khMoi: 0, khCu: 0, ttAll: 0, dayMap: {} };
      closeAgg[k].orders += closeOrdersBySale[k];
    });
    Object.keys(closeRealBySale).forEach(function(k) {
      if (closeAgg[k]) closeAgg[k].real = closeRealBySale[k];   // nguoi tao khong co dong (khong phai sale) -> bo qua, khong sinh dong moi
    });
    saleCloseRate = Object.keys(closeAgg).map(function(k) {
      var r = closeAgg[k];
      var days = Object.keys(r.dayMap).length, kh2 = r.khMoi + r.khCu;
      return { name: r.name, held: Math.round(r.tongTT * 100) / 100, closed: r.orders, closedReal: r.real || 0,   // closedReal = don do chinh nguoi nay TAO (khong tinh don chia)
               closeRate: r.tongTT ? Math.round(r.orders / r.tongTT * 1000) / 10 : 0,
               // Cot phu (Duyen yeu cau 2026-10-26): % tuong tac la KHACH MOI / KHACH CU (tren khMoi+khCu), so khach tuong tac TB moi ngay (ngay co tuong tac)
               khMoi: Math.round(r.khMoi * 100) / 100, khCu: Math.round(r.khCu * 100) / 100, days: days,
               pctMoi: kh2 ? Math.round(r.khMoi / kh2 * 1000) / 10 : 0, pctCu: kh2 ? Math.round(r.khCu / kh2 * 1000) / 10 : 0,
               perDay: days ? Math.round(r.ttAll / days * 10) / 10 : 0 };
    });
  }

  var kenhCloseRate = [];
  if (hasAnyPkData) {
    var closeOrdersByKenh = {};
    for (var cki = 0; cki < normRows.length; cki++) {
      var mck = normRows[cki];
      var mckDt = parseVNDate_(mck.dateStr);
      if (!mckDt) continue;
      var mckYmd = _vnYmd_(mckDt);
      var kn = mck.kenhBan || '(chưa có kênh)';
      if (!_srOrderCovered_(kn, mckYmd)) continue;
      closeOrdersByKenh[kn] = (closeOrdersByKenh[kn] || 0) + 1;
    }
    var pInt3 = buildPancakeReport_(filters.dateFrom, filters.dateTo, 'equal');
    var tongTTByKenh = {};
    pInt3.byPage.forEach(function(p) {
      var kn2 = pkPageMap[p.pageId] || '';
      if (!kn2) return;
      tongTTByKenh[kn2] = (tongTTByKenh[kn2] || 0) + (p.tongTT || 0);
    });
    var allKenhKeys = {};
    Object.keys(closeOrdersByKenh).forEach(function(k){ allKenhKeys[k]=1; });
    Object.keys(tongTTByKenh).forEach(function(k){ allKenhKeys[k]=1; });
    kenhCloseRate = Object.keys(allKenhKeys).map(function(kn3) {
      var tongTTk = tongTTByKenh[kn3] || 0;
      var closedK = closeOrdersByKenh[kn3] || 0;
      return { name: kn3, held: Math.round(tongTTk * 100) / 100, closed: closedK,
               closeRate: tongTTk ? Math.round(closedK / tongTTk * 1000) / 10 : 0 };
    });
  }

  var saleCloseByPage = { pages: [], rows: [] };
  if (hasAnyPkData) {
    var mapSaleK = readPancakeMap_();
    var personKeyP = personKey, pgDisp = {}; // khoa 'cung 1 nguoi' (dung chung o tren) + ten hien thi (Pancake di truoc)
    var pageInfoByKenh = {};
    var ttBySaleKenh = {};
    var vPk = _pkStatsRowsMemo_();
    if (vPk.length) {
      for (var pki = 0; pki < vPk.length; pki++) {
        var dPk = normOrderDate_(vPk[pki][0]);
        if (fFromYmd && dPk < fFromYmd) continue;
        if (fToYmd && dPk > fToYmd) continue;
        var pageIdPk = String(vPk[pki][1]), pageNamePk = String(vPk[pki][2]), nhanVienPk = String(vPk[pki][3]), ttPk = +vPk[pki][6] || 0;
        if (!ttPk) continue;
        var kenhPk = pkPageMap[pageIdPk] || '';
        if (!kenhPk) continue;
        if (!pageInfoByKenh[kenhPk]) pageInfoByKenh[kenhPk] = { pageId: pageIdPk, pageName: pageNamePk, kenhBan: kenhPk };
        var salesPk = String(mapSaleK[nhanVienPk] || '').split('|').map(function(x){return x.trim();}).filter(function(x){return x;});
        if (!salesPk.length) salesPk = [nhanVienPk];
        salesPk.forEach(function(spn) {
          var pkS = personKeyP(spn); if (!pgDisp[pkS]) pgDisp[pkS] = spn;
          var key = pkS + '|||' + kenhPk;
          ttBySaleKenh[key] = (ttBySaleKenh[key] || 0) + ttPk;
        });
      }
    }
    var closedBySaleKenh = {}, closedRealBySaleKenh = {};
    for (var cpi = 0; cpi < normRows.length; cpi++) {
      var mcp = normRows[cpi];
      var mcpDt = parseVNDate_(mcp.dateStr);
      if (!mcpDt) continue;
      var mcpYmd = _vnYmd_(mcpDt);
      var kenhP = mcp.kenhBan || '(chưa có kênh)';
      if (!_srOrderCovered_(kenhP, mcpYmd)) continue;
      var salesOnP = splitMulti_(mcp.saleBanRaw, ',').filter(function(x){ return !_isNumericTag_(x); }); // loai STT Pancake
      if (!salesOnP.length) salesOnP = [UNASSIGNED];
      salesOnP.forEach(function(spn2) {
        var pkS2 = personKeyP(spn2); if (!pgDisp[pkS2]) pgDisp[pkS2] = spn2;
        var key2 = pkS2 + '|||' + kenhP;
        closedBySaleKenh[key2] = (closedBySaleKenh[key2] || 0) + 1;
      });
      if (mcp.creatorRaw) { var pkC = personKeyP(mcp.creatorRaw); if (!pgDisp[pkC]) pgDisp[pkC] = mcp.creatorRaw; var keyC = pkC + '|||' + kenhP; closedRealBySaleKenh[keyC] = (closedRealBySaleKenh[keyC] || 0) + 1; }
    }
    var pagesList = Object.keys(pageInfoByKenh).map(function(k){ return pageInfoByKenh[k]; })
      .sort(function(a,b){ return a.pageName.localeCompare(b.pageName,'vi'); });
    var rowsMap = {};
    function ensureRow(k) { // k da la khoa 'cung 1 nguoi' (xem personKeyP o tren)
      if (!rowsMap[k]) rowsMap[k] = { name: pgDisp[k] || k, perPage: {}, totalHeld: 0, totalClosed: 0, totalReal: 0 };
      return rowsMap[k];
    }
    Object.keys(ttBySaleKenh).forEach(function(key) {
      var parts = key.split('|||'), sn = parts[0], kn = parts[1];
      var r = ensureRow(sn);
      var held = ttBySaleKenh[key] || 0, closed = closedBySaleKenh[key] || 0;
      r.perPage[kn] = { held: Math.round(held*100)/100, closed: closed, closedReal: closedRealBySaleKenh[key] || 0, rate: held ? Math.round(closed/held*1000)/10 : 0 };
      r.totalHeld += held; r.totalClosed += closed; r.totalReal += closedRealBySaleKenh[key] || 0;
    });
    Object.keys(closedBySaleKenh).forEach(function(key) {
      var parts = key.split('|||'), sn = parts[0], kn = parts[1];
      var r = ensureRow(sn);
      if (!r.perPage[kn]) { r.perPage[kn] = { held: 0, closed: closedBySaleKenh[key], closedReal: closedRealBySaleKenh[key] || 0, rate: 0 }; r.totalClosed += closedBySaleKenh[key]; r.totalReal += closedRealBySaleKenh[key] || 0; }
    });
    Object.keys(closedRealBySaleKenh).forEach(function(key) {   // nguoi tao CO dong nhung o Page nay chua co o nao -> them o de cong don thuc (khong sinh dong moi cho nguoi khong phai sale)
      var parts = key.split('|||'), r = rowsMap[parts[0]], kn = parts[1];
      if (r && !r.perPage[kn]) { r.perPage[kn] = { held: 0, closed: 0, closedReal: closedRealBySaleKenh[key], rate: 0 }; r.totalReal += closedRealBySaleKenh[key]; }
    });
    saleCloseByPage.pages = pagesList;
    // Ty le chot CUA PAGE = don THUC (moi don 1 lan) / tuong tac cua Page — lay tu bang Kenh (cung nguon, khong cong don chia)
    saleCloseByPage.pageReal = {};
    kenhCloseRate.forEach(function(kr) { saleCloseByPage.pageReal[kr.name] = { held: kr.held, closed: kr.closed, rate: kr.closeRate }; });
    saleCloseByPage.rows = Object.keys(rowsMap).map(function(k) {
      var r = rowsMap[k];
      return { name: r.name, perPage: r.perPage,
        total: { held: Math.round(r.totalHeld*100)/100, closed: r.totalClosed, closedReal: r.totalReal,
                 rate: r.totalHeld ? Math.round(r.totalClosed/r.totalHeld*1000)/10 : 0 } };
    });
  }

  return { saleCloseRate: saleCloseRate, kenhCloseRate: kenhCloseRate, saleCloseByPage: saleCloseByPage, closeFrom: closeFrom || null, closeExcluded: closeExcluded };
}

// Trich pageId (so cuoi trong ngoac don o cuoi chuoi) tu cot "Nguồn đơn" cua Bao cao B, vd
// "Facebook / Hiền Phạm Tourmaline (862972056891669)" -> "862972056891669". Dong khong co ID
// dang nay (vd "Bảo hành", "Quầy Hào Nam", "Fb Phạm Thu Hiền" go tay khong theo chuan) tra ve
// chuoi rong — cac don nay se duoc thu khop tiep theo TEN Page qua _extractPageNameFromNguonDon_
// (xem buildSalesReportB_), chi thuc su bi bo qua neu CA 2 cach deu khong khop duoc Page nao.
function _extractPageIdFromNguonDon_(nguonDon) {
  var m = String(nguonDon || '').match(/\((\d+)\)\s*$/);
  return m ? m[1] : '';
}

// Trich TEN Page tu cot "Nguồn đơn" (du phong khi khong co ID kem theo, theo yeu cau Duyen
// 2026-10: khop "theo ten Page HOAC Id Page"). Bo tien to "Nen tang / " (neu co dau "/") va hau
// to "(ID)" o cuoi (neu co) — vd "Facebook / Hiền Tour Shop (678324468689325)" -> "Hiền Tour
// Shop"; "Quầy Hào Nam" (khong co "/" , khong co ID) -> giu nguyen "Quầy Hào Nam"; "Fb Phạm Thu
// Hiền" (khong co "/") -> giu nguyen ca chuoi. Dung ket hop voi readPancakePageMapByName_ de
// khop cac Page KHONG co ID Pancake thuc (vd quay ban truc tiep/kenh thu cong) MA admin da tu
// dien ten + "Kênh bán" tuong ung thang vao sheet PancakePageMap (pageId co the la gia tri tu
// dat, khong can trung voi ID Pancake thuc vi cot nay chi dung lam khoa duy nhat cua dong).
function _extractPageNameFromNguonDon_(nguonDon) {
  var t = String(nguonDon || '').trim();
  if (!t) return '';
  var nameOnly = t.replace(/\(\d+\)\s*$/, '').trim();
  var slashIdx = nameOnly.indexOf('/');
  if (slashIdx !== -1) nameOnly = nameOnly.slice(slashIdx + 1).trim();
  return nameOnly;
}

// BAM O BAO CAO -> XEM DON CHI TIET (2026-10-25, Duyen yeu cau). Moi don tra ve kem "no dong gop bao nhieu cho tung dong bang" (bs = theo Sale, bt = theo Team,
// tinh DUNG tai vong tong hop de cong lai khop 100% so tren bang): [[ten, so tien]]. Lam tron dong de payload gon.
function _drillPairs_(arr) { return (arr || []).map(function(x) { return [x[0], Math.round(x[1])]; }); }
// Phan chia CHINH XAC (2 chu so thap phan, KHONG lam tron nguyen) cho Excel doi chieu ke toan: cong lai theo tung sale = DUNG bang "Theo Sale" (bs lam tron nguyen tung don nen cong lai co the lech vai dong).
function _drillPairs2_(arr) { return (arr || []).map(function(x) { return [x[0], Math.round(x[1] * 100) / 100]; }); }
function _drillPairsObj_(o) { return Object.keys(o || {}).map(function(k) { return [k, Math.round(o[k])]; }); }
// ── DOANH THU THEO SALE — LOAI KENH "FACEBOOK" (Duyen yeu cau 2026-10-31): muc moi ngay duoi "Theo Sale ban" cua bao cao doanh so (Base). ──
// "Kenh Facebook" o day = kenh ban DUNG CHU "Facebook" (kenh my pham). Ten khac chi chua chu facebook (vd "Facebook Phạm Thu Hiền") KHONG bi loai.
// So khop sau khi bo dau + chu thuong + gop khoang trang. Doi/them kenh loai: sua SALE_REV_EXCLUDE_KENH_ (viet thuong, khong dau).
// Quy uoc chia tien/dem don GIONG HET bang "Theo Sale ban": mac dinh moi sale tren don +1 don, tien chia deu N sale; byCreator: tinh tron cho nguoi tao.
var SALE_REV_EXCLUDE_KENH_ = ['facebook'];
function _srKenhExcluded_(kenhBan) {
  var k = _stripVN_(String(kenhBan || '')).toLowerCase().replace(/\s+/g, ' ').trim();
  return SALE_REV_EXCLUDE_KENH_.indexOf(k) >= 0;
}
// matched = don da qua bo loc cua bao cao A; wantSale(ten) = ham loc Sale; tra { rows:[{name,orders,coc,giaTri,trungBinhDon}], excludedOrders, excludedRevenue, keptOrders, keptRevenue }
function _srSaleRevExKenh_(matched, byCreator, wantSale, unassigned) {
  var by = {}, exOrders = 0, exRev = 0, keptOrders = 0, keptRev = 0;
  (matched || []).forEach(function (m) {
    var rev = _dtOrderRevenue_(m), ex = _srKenhExcluded_(m.kenhBan), shares = [];
    if (byCreator) shares.push([m.nguoiTao || unassigned, rev, m.giaTriCoc || 0]);
    else {
      var sl = splitMulti_(m.saleBan, ',').filter(function (x) { return !_isNumericTag_(x); });
      if (!sl.length) sl = [unassigned];
      sl.forEach(function (n) { if (wantSale(n)) shares.push([n, rev / sl.length, (m.giaTriCoc || 0) / sl.length]); });
    }
    if (!shares.length) return;
    if (ex) { exOrders++; shares.forEach(function (x) { exRev += x[1]; }); return; }
    keptOrders++; shares.forEach(function (x) {
      keptRev += x[1];
      var o = by[x[0]] || (by[x[0]] = { orders: 0, coc: 0, giaTri: 0 });
      o.orders += 1; o.coc += x[2]; o.giaTri += x[1];
    });
  });
  var rows = Object.keys(by).map(function (k) { var o = by[k]; return { name: k, orders: o.orders, coc: o.coc, giaTri: o.giaTri, trungBinhDon: o.orders ? Math.round(o.giaTri / o.orders) : 0 }; });
  rows.sort(function (a, b) { return b.giaTri - a.giaTri; });
  return { rows: rows, excludedOrders: exOrders, excludedRevenue: exRev, keptOrders: keptOrders, keptRevenue: keptRev };
}
// ── 2026-12-10 (Duyên): Báo cáo A CŨNG PHẢI tính đơn KÊNH NGUỒN mã "NG…" ──
// NGUYÊN NHÂN GỐC: A đọc Base (DT TỔNG) mà Base "đơn các kênh" KHÔNG chứa mã NG → A thiếu đơn NG (B đọc Pos nên đã có, xem tools/test-b-ng-counted.js).
// Cách làm: lấy đơn NG từ Pos ("dữ liệu đơn", ghi chú có mã NG…) và thêm vào A thành dòng kiểu Base (kênh = Nguồn đơn Pos, sale = Thẻ Pos, giá trị = giá Pos).
// CHỐNG ĐẾM TRÙNG: mã NG đã có trên Base (Duyên đã cập nhật báo cáo nguồn) → KHÔNG thêm. Đơn ghép "thường + NG": chỉ thêm PHẦN CÒN LẠI = giá Pos − tổng Base của các mã đã có.
// Tắt khẩn: Settings aIncludeNG = 0. Lỗi đọc Pos → A chạy như cũ (ngPos.err). Mọi bước lọc ngày/trạng thái/sale/kênh sau đó đi qua cùng vòng lọc với dòng Base.
function _aNgCodeKey_(c) { return _counterCodeNoYear_(_normCounterCode_(c)); }
function _aNgExtraRows_(baseRows) {
  var res = { rows: [], count: 0, total: 0, err: '' };
  try {
    var sw = getSetting_('aIncludeNG');
    if (String(sw == null ? '' : sw).trim() === '0') { res.off = true; return res; }
    var baseSum = {}, baseHas = {}, i, j;
    for (i = 0; i < baseRows.length; i++) {
      var br = baseRows[i], raw = String(br.maBoDem || '').trim();
      if (!raw) continue;
      var bc = _extractCounterCodes_(raw); if (!bc.length) bc = [raw];
      var live = !_isExcludedOrderStatus_(br.trangThai);
      for (j = 0; j < bc.length; j++) { var k = _aNgCodeKey_(bc[j]); baseHas[k] = true; if (live) baseSum[k] = (baseSum[k] || 0) + (Number(br.giaTriDon) || 0); }
    }
    var pos = _mergeTachDon_(readDonChiTiet_()), hid = _donHiddenChecker_();
    for (i = 0; i < pos.length; i++) {
      var p = pos[i], codes = _splitBhCodes_(_extractCounterCodes_(p.ghiChu)).normal;
      var ng = codes.filter(function(c) { return /^NG\d/.test(c); });
      if (!ng.length) continue;
      if (_donHasExcludedStatus_(p.trangThai)) continue;
      var missingNg = ng.filter(function(c) { return !baseHas[_aNgCodeKey_(c)]; });
      if (!missingNg.length) continue;   // mã NG đã có trên Base → A đã tính, không thêm lần nữa
      var posVal = Number(p.giaTriSauGiam) || 0, found = 0, seenK = {};
      codes.forEach(function(c) { var kk = _aNgCodeKey_(c); if (baseHas[kk] && !seenK[kk]) { seenK[kk] = true; found += baseSum[kk] || 0; } });
      var amount = posVal - found;
      if (!(amount > 0)) continue;
      var names = _donSaleNamesFromThe_(p.theSale);
      if (hid && (hid.channelHidden(p.nguonDon) || (names.length && names.every(function(n) { return hid.saleHidden(n); })))) continue;
      res.rows.push({ ngayTao: p.ngayTaoDon, nguoiTao: names[0] || '', giaoCho: '', giaiDoan: '', trangThai: p.trangThai || 'Hoàn thành', thoiGianHT: p.ngayTaoDon,
        kenhBan: p.nguonDon || 'Nguồn', saleBan: names.join(', '), sanPham: p.sanPham, phanLoai: '', giaTriCoc: 0, giaTriDon: amount, giaTriChenh: 0,
        id: 'POS-' + missingNg[0], maBoDem: missingNg.join(', '), soDienThoai: normPhone_(String(p.soDienThoai || '')), bhZero: false, fromPosNg: true });
      res.count++; res.total += amount;
    }
  } catch (e) { res.err = String(e && e.message || e); res.rows = []; res.count = 0; res.total = 0; }
  return res;
}
function buildSalesReportA_(filters) {
  filters = filters || {};
  var dateField = filters.dateField === 'thoiGianHT' ? 'thoiGianHT' : 'ngayTao';
  var saleFilterArr = Array.isArray(filters.sale) ? filters.sale.filter(function(s){return s;})
    : (filters.sale ? [String(filters.sale).trim()] : []);
  var kenhFilterArr = Array.isArray(filters.kenh) ? filters.kenh.filter(function(s){return s;})
    : (filters.kenh ? [String(filters.kenh).trim()] : []);
  var sanPhamTerms = _foldTermsCSV_(filters.sanPham);
  // Tich UI "Tinh theo nguoi tao don": KHONG chia deu doanh thu/so don cho tung sale tren don
  // nua, ma tinh TRON VEN cho DUNG 1 nguoi — lay tu cot "Người tạo" that su cua DT TONG (khac
  // voi "Sale bán", co the co nhieu ten). Bo tich (mac dinh): giu nguyen cach chia deu cu.
  var byCreator = !!filters.byCreator;
  // Bộ lọc Sale: mở rộng sang mọi tên cùng 1 người (tài khoản nhiều tên) + tên Pancake, so không phân biệt hoa/thường.
  var saleFilterFoldA = _expandSaleFilterWithPancakeAliases_(saleFilterArr).map(_normTxt_);
  var wantSaleA_ = _saleWantedFn_(saleFilterFoldA);

  var rows = readDTTong_(true, true), ngPosA_ = _aNgExtraRows_(rows);   // + đơn kênh nguồn NG… từ Pos (xem _aNgExtraRows_)
  if (ngPosA_.rows.length) rows = rows.concat(ngPosA_.rows);
  // withPhone=true (2026-10-25): de bam o bao cao mo duoc ho so khach / xem don chi tiet
  var matched = [];
  // CHAN DOAN (2026-10-17, Duyen: "Theo Sale van 0 dong"): dem so dong con lai sau TUNG buoc loc + ten Sale that cua cac don trong ky bi loai vi Sale,
  // de khi ra 0 don biet ngay mat o buoc nao (ngay / trang thai / kenh / ten Sale) thay vi doan.
  var dg = { rows: rows.length, badDate: 0, inDate: 0, notExcluded: 0, afterKenh: 0, afterSale: 0, dateMin: 0, dateMax: 0, sampleDate: '', miss: {} };
  for (var i = 0; i < rows.length; i++) {
    var row = rows[i];
    var dt = parseVNDate_(row[dateField]);
    if (!dt) { dg.badDate++; if (!dg.sampleDate && row[dateField]) dg.sampleDate = String(row[dateField]).slice(0, 30); }
    else { var tms = dt.getTime(); if (!dg.dateMin || tms < dg.dateMin) dg.dateMin = tms; if (tms > dg.dateMax) dg.dateMax = tms; }
    if (!dateInRange_(dt, filters.dateFrom, filters.dateTo)) continue;
    dg.inDate++;
    if (_isExcludedOrderStatus_(row.trangThai)) continue; // bo don Huy/Tra lai/Hoan tien/Thai bai/Khieu nai (Quy che thu lao Sale)
    dg.notExcluded++;
    if (kenhFilterArr.length && kenhFilterArr.indexOf(row.kenhBan) === -1) continue;
    dg.afterKenh++;
    var salesOnOrder = splitMulti_(row.saleBan, ',').filter(function(x){ return !_isNumericTag_(x); }); // loai STT Pancake
    if (saleFilterFoldA.length && !salesOnOrder.some(function(s){ return saleFilterFoldA.indexOf(_normTxt_(s)) !== -1; })) {
      salesOnOrder.forEach(function(sn) { if (Object.keys(dg.miss).length < 300 || dg.miss[sn]) dg.miss[sn] = (dg.miss[sn] || 0) + 1; });
      continue;
    }
    dg.afterSale++;
    if (!_pMatchAny_(row.sanPham, sanPhamTerms)) continue;
    matched.push(row);
  }
  function _dgDay(ms) { if (!ms) return ''; var d0 = new Date(ms + 7 * 3600000); return ('0' + d0.getUTCDate()).slice(-2) + '/' + ('0' + (d0.getUTCMonth() + 1)).slice(-2) + '/' + d0.getUTCFullYear(); }   // gio VN (UTC+7), khong phu thuoc mui gio may chay
  var diag = { rows: dg.rows, badDate: dg.badDate, inDate: dg.inDate, notExcluded: dg.notExcluded, afterKenh: dg.afterKenh, afterSale: dg.afterSale,
               dateMin: _dgDay(dg.dateMin), dateMax: _dgDay(dg.dateMax), sampleDate: dg.sampleDate, saleFilterN: saleFilterFoldA.length,
               missNames: Object.keys(dg.miss).sort(function(x, y) { return dg.miss[y] - dg.miss[x]; }).slice(0, 25).map(function(k) { return k + ' (' + dg.miss[k] + ')'; }) };

  // Tong chung: tinh du gia tri 1 lan, KHONG chia theo sale
  var totalCoc = 0, totalGiaTri = 0, totalGiaTriChenh = 0;
  var bySale = {}; // ten sale -> { orders, coc, giaTri }
  var byKenh = {}; // ten kenh -> { orders, coc, giaTri }
  var UNASSIGNED = '(chưa gán sale)';

  // Team Sale: sale -> ten team (readTeams_ dung chung voi tab "Quan ly Team")
  var UNASSIGNED_TEAM = '(chưa có Team)';
  var _teamOfA_ = _makeTeamResolver_(UNASSIGNED_TEAM);   // theo NGƯỜI: tên này hoặc bất kỳ tên nào cùng tài khoản nằm trong Team
  var byTeamSale = {};

  for (var j = 0; j < matched.length; j++) {
    var m = matched[j];
    var revenue = _dtOrderRevenue_(m);
    // (21/10/2026, Duyen: "cac o bao cao dau trang cung chi tinh theo nhung nguoi duoc loc") Dang loc Sale: tien tren o dau trang + bang Theo Kenh chi cong PHAN cua nhung nguoi
    // duoc chon (don co 3 sale, chon 1 nguoi -> 1/3), khop bang Theo Sale / bieu do. So DON van dem nguyen don. Khong loc Sale (hoac tinh theo nguoi tao) -> selFrac = 1 nhu cu.
    var selFrac = 1;
    if (!byCreator && saleFilterFoldA.length) {
      var sl0 = splitMulti_(m.saleBan, ',').filter(function(x){ return !_isNumericTag_(x); }); // loai STT Pancake
      selFrac = sl0.length ? sl0.filter(wantSaleA_).length / sl0.length : 0;
    }
    var revenueSel = revenue * selFrac, cocSel = m.giaTriCoc * selFrac;
    m.rv = revenue; m.rs = revenueSel;   // doanh thu don (day du) + phan duoc tinh (theo bo loc Sale) — cho cua so chi tiet
    var drillBs = [], drillBt = {};      // dong gop cua don nay vao bang Theo Sale / Theo Team
    m.bs = drillBs; m.bt = drillBt;
    if (_dtIsExchangeOrder_(m.phanLoai)) totalGiaTriChenh += (m.giaTriChenh || 0) * selFrac;
    totalCoc += cocSel;
    totalGiaTri += revenueSel;

    // breakdown theo kenh: kenh la single-value, khong chia
    var kName = m.kenhBan || '(chưa có kênh)';
    if (!byKenh[kName]) byKenh[kName] = { orders: 0, coc: 0, giaTri: 0 };
    byKenh[kName].orders += 1;
    byKenh[kName].coc += cocSel;
    byKenh[kName].giaTri += revenueSel;

    // breakdown theo sale:
    // - Mac dinh: so don GIU NGUYEN (khong chia), phan tien CHIA DEU cho N sale tren don.
    // - byCreator: ca so don LAN tien tinh TRON VEN cho DUNG 1 nguoi — nguoi duoc ghi trong cot
    //   "Người tạo" that su cua DT TONG (KHONG phai ten dau tien trong "Sale bán").
    if (byCreator) {
      var creatorName = m.nguoiTao || UNASSIGNED;
      if (!bySale[creatorName]) bySale[creatorName] = { orders: 0, coc: 0, giaTri: 0 };
      bySale[creatorName].orders += 1;
      bySale[creatorName].coc += m.giaTriCoc;
      bySale[creatorName].giaTri += revenue;
      drillBs.push([creatorName, revenue]);

      var creatorTeam = _teamOfA_(creatorName);
      if (!byTeamSale[creatorTeam]) byTeamSale[creatorTeam] = { orders: 0, coc: 0, giaTri: 0 };
      byTeamSale[creatorTeam].orders += 1;
      byTeamSale[creatorTeam].coc += m.giaTriCoc;
      byTeamSale[creatorTeam].giaTri += revenue;
      drillBt[creatorTeam] = (drillBt[creatorTeam] || 0) + revenue;
    } else {
      var salesList = splitMulti_(m.saleBan, ',').filter(function(x){ return !_isNumericTag_(x); }); // loai STT Pancake
      if (salesList.length === 0) salesList = [UNASSIGNED];
      var n = salesList.length;
      // So don theo Team: dem 1 lan cho moi TEAM KHAC NHAU xuat hien tren don (tranh 1 don co
      // 2 sale CUNG team bi dem 2 lan); tien van chia deu theo tung sale nhu bySale.
      var teamsOnOrder = {};
      for (var k = 0; k < salesList.length; k++) {
        var sName = salesList[k];
        if (!wantSaleA_(sName)) continue;   // dang loc Sale: khong liet ke nguoi dong ban nam ngoai bo loc (n van la TONG sale tren don nen tien chia khong doi)
        if (!bySale[sName]) bySale[sName] = { orders: 0, coc: 0, giaTri: 0 };
        bySale[sName].orders += 1;                 // so don: khong chia
        bySale[sName].coc += m.giaTriCoc / n;       // tien: chia deu cho N sale
        bySale[sName].giaTri += revenue / n;
        drillBs.push([sName, revenue / n]);

        var tName = _teamOfA_(sName);
        if (!byTeamSale[tName]) byTeamSale[tName] = { orders: 0, coc: 0, giaTri: 0 };
        byTeamSale[tName].coc += m.giaTriCoc / n;
        byTeamSale[tName].giaTri += revenue / n;
        drillBt[tName] = (drillBt[tName] || 0) + revenue / n;
        teamsOnOrder[tName] = true;
      }
      Object.keys(teamsOnOrder).forEach(function(tName2) { byTeamSale[tName2].orders += 1; });
    }
  }

  var saleRevNoFb_ = _srSaleRevExKenh_(matched, byCreator, wantSaleA_, UNASSIGNED);   // doanh thu theo Sale bo kenh "Facebook" (Duyen 2026-10-31)

  function toArr(obj) {
    var arr = [];
    for (var key in obj) {
      arr.push({ name: key, orders: obj[key].orders, coc: obj[key].coc, giaTri: obj[key].giaTri,
                 trungBinhDon: obj[key].orders ? Math.round(obj[key].giaTri / obj[key].orders) : 0 });
    }
    arr.sort(function(a, b){ return b.giaTri - a.giaTri; });
    return arr;
  }

  // Theo MKT: kenh ban -> Page (PancakePageMap) -> nhom MKT (MktTeams). Kenh chua gan MKT -> "(chưa gán MKT)".
  // Page chay chung nhieu MKT: so don/tien chia theo ty le 'share' da chuan hoa.
  var kenhW = _mktKenhWeights_(readMktTeams_(), readPancakePageMap_());
  var byMktObj = {}, mktKenhA = {};   // mktKenhA: ten MKT -> [[kenh, trong so]] (cua so chi tiet loc don theo kenh cua MKT do)
  Object.keys(byKenh).forEach(function(kn) {
    var ws = kenhW[kn] || [{ id: '_none', name: '(chưa gán MKT)', w: 1 }];
    ws.forEach(function(x) {
      (mktKenhA[x.name] = mktKenhA[x.name] || []).push([kn, x.w]);
      if (!byMktObj[x.name]) byMktObj[x.name] = { orders: 0, coc: 0, giaTri: 0 };
      byMktObj[x.name].orders += byKenh[kn].orders * x.w;
      byMktObj[x.name].coc += byKenh[kn].coc * x.w;
      byMktObj[x.name].giaTri += byKenh[kn].giaTri * x.w;
    });
  });
  var byMktArr = Object.keys(byMktObj).map(function(k) {
    var o = byMktObj[k];
    return { name: k, orders: Math.round(o.orders * 100) / 100, coc: Math.round(o.coc), giaTri: Math.round(o.giaTri),
             trungBinhDon: o.orders ? Math.round(o.giaTri / o.orders) : 0 };
  }).sort(function(a, b){ return b.giaTri - a.giaTri; });

  // ── Tỷ lệ chốt theo Sale / theo Kênh / theo Page — dùng hàm chung _srCloseRateSections_
  // (tách 2026-09 để Báo cáo B dùng lại cùng công thức). Chuẩn hoá "matched" (DT TỔNG) về hình
  // dạng chung {kenhBan, dateStr, saleBanRaw} rồi gọi — nội dung/công thức giữ NGUYÊN VẸN như cũ.
  var closeSectionsA_ = _srFilterCloseBySale_(_srCloseRateSectionsFromBase_(filters), filters.sale);   // cùng nguồn với Báo cáo B; bộ lọc Sale áp cả lên biểu đồ này
  var saleCloseRate = closeSectionsA_.saleCloseRate;
  var kenhCloseRate = closeSectionsA_.kenhCloseRate;
  var saleCloseByPage = closeSectionsA_.saleCloseByPage;
  var closeFrom = closeSectionsA_.closeFrom;

  return {
    totalOrders: matched.length,
    ngPos: { count: ngPosA_.count, total: Math.round(ngPosA_.total), err: ngPosA_.err, off: !!ngPosA_.off },   // đơn kênh nguồn NG… lấy từ Pos đã cộng vào A (tổng trước lọc ngày/sale)
    diag: diag,
    totalCoc: totalCoc,
    totalGiaTri: totalGiaTri,
    totalGiaTriChenh: totalGiaTriChenh,
    bySale: _srKdMark_(toArr(bySale), filters),
    bySaleNoFb: saleRevNoFb_.rows,   // doanh thu theo Sale LOAI kenh "Facebook" (muc moi duoi Theo Sale ban)
    noFb: { kenh: SALE_REV_EXCLUDE_KENH_, excludedOrders: saleRevNoFb_.excludedOrders, excludedRevenue: saleRevNoFb_.excludedRevenue, keptOrders: saleRevNoFb_.keptOrders, keptRevenue: saleRevNoFb_.keptRevenue },
    byKenh: toArr(byKenh),
    byTeamSale: toArr(byTeamSale),
    byMkt: byMktArr,
    saleCloseRate: _srKdMark_(saleCloseRate, filters),
    saleCloseRateFrom: closeFrom || null,
    saleCloseRateExcluded: closeSectionsA_.closeExcluded || null,
    kenhCloseRate: kenhCloseRate,
    kenhCloseRateFrom: closeFrom || null,
    saleCloseByPage: saleCloseByPage,
    trungBinhDon: matched.length ? Math.round(totalGiaTri / matched.length) : 0,
    mktKenh: mktKenhA,
    orders: matched.map(function(m){
      return {
        ngayTao: m.ngayTao, thoiGianHT: m.thoiGianHT, kenhBan: m.kenhBan,
        saleBan: m.saleBan, sanPham: m.sanPham, phanLoai: m.phanLoai,
        giaTriCoc: m.giaTriCoc, giaTriDon: m.giaTriDon, giaTriChenh: m.giaTriChenh,
        giaiDoan: m.giaiDoan, trangThai: m.trangThai, id: m.id,
        soDienThoai: m.soDienThoai || '', rs: Math.round(m.rs || 0), bs: _drillPairs_(m.bs), bt: _drillPairsObj_(m.bt)
      };
    })
  };
}

