// useCache===true CHI cho duong XEM (bam Loc/doi bao cao: _srApply, _srSetSub) -> duoc dung bo nho dem 60s cua _srFetch (js/10).
// Moi duong GHI (luu/xoa chia tay, doi cong tat, chot thang...) goi _srLoad() KHONG tham so => xoa cache va lay so moi, nen khong bao gio thay so cu sau khi vua sua.
// Đồng hồ giây cho "Đang tải…" (tự dừng khi loading=false).
var _srTk_ = 0, _srTk0_ = 0;
function _srLoadTicker_(){
  _srTk0_ = Date.now(); if (_srTk_) return;
  _srTk_ = setInterval(function(){
    if (!_srState.loading){ clearInterval(_srTk_); _srTk_ = 0; return; }
    var s = Math.round((Date.now() - _srTk0_) / 1000), m = 'Đang tải… ' + s + ' giây' + (s >= 20 ? ' — báo cáo lớn, lần đầu có thể mất 1–2 phút, vui lòng chờ' : '');
    Array.prototype.forEach.call(document.querySelectorAll('.rf-loading'), function(e){ e.textContent = m; });
  }, 1000);
}
async function _srLoadInner_(useCache){
  var UC = (useCache === true);
  if (!UC && typeof _srCacheClear_ === 'function') _srCacheClear_();
  if (_srState.sub === 'H'){
    // H tinh hoan toan client (assignHistory + careData) — khong goi GAS; chi keo so don/doanh thu nhap tay cua cac thang trong khoang.
    if (_srState.hDateQuick && _srState.hDateQuick !== 'custom'){
      var rH2 = _pkQuickRange(_srState.hDateQuick);
      if (rH2){ _srState.hDateFrom = rH2.from; _srState.hDateTo = rH2.to; }
    }
    _srState.loading = false;
    renderSalesReportTab();
    _hLoadManual_();
    _hLoadChot_();
    return;
  }
  _srState.loading = true; _srLoadTicker_();
  renderSalesReportTab();
  if (_srState.sub === 'A'){
    _srState.dataA = await _srFetch('salesReportA', {
      dateFrom: _srState.dateFrom, dateTo: _srState.dateTo,
      dateField: _srState.dateField, sale: (_srState.sale||[]).join(','), kenh: (_srState.kenh||[]).join(','),
      sanPham: _srState.aSanPham || '',
      byCreator: _srState.byCreator ? '1' : ''
    }, UC);
  } else if (_srState.sub === 'B') {
    // Duyen 2026-11-09: Bao cao B mo lan DAU ma chua chon ngay (dateFrom/dateTo rong) = tinh TOAN BO don tu truoc toi nay -> vuot 55s cua _srFetch, bao "signal is aborted" va khong ra gi.
    // Lan dau trong phien tu dat "Thang nay" (nhu cac bao cao khac nguoi dung hay xem); sau do neu Duyen CHU DONG xoa ngay de xem tat ca thi ton trong (khong ep lai).
    if (!_srState.bAutoMonthDone_) {
      _srState.bAutoMonthDone_ = true;
      if (!_srState.dateFrom && !_srState.dateTo) {
        var rBm = _pkQuickRange('thisMonth');
        if (rBm) { _srState.dateFrom = rBm.from; _srState.dateTo = rBm.to; _srState.dateQuick = 'thisMonth'; renderSalesReportTab(); }
      }
    }
    // Chay SONG SONG salesReportB va storeCaseReport (truoc day cho B xong roi moi goi store -> cong don thoi gian). Loi/thieu quyen o store KHONG lam hong B (nhu cu).
    _srState.dataBStore = null;
    var _wantStoreB = (typeof _srStoreForBOk_ === 'function' && _srStoreForBOk_());
    var _pStoreB = _wantStoreB
      ? _srFetch('storeCaseReport', { dateFrom: _srState.dateFrom, dateTo: _srState.dateTo, sale: (_srState.bSale||[]).join(','), noAcct: '1' }, UC).catch(function(){ return null; })
      : Promise.resolve(null);
    // Duyên 2026-12-09: mục 1 "Tổng kết cả công ty" PHẢI là toàn công ty, không bị bộ lọc Sale (vd preset "Phòng kinh doanh 26 sale") bóp lại.
    // NGUYÊN NHÂN GỐC: backend lọc đơn theo `sale` ngay từ đầu nên d.totalOrders/totalGiaTri/byTeamSale chỉ còn phần của 26 người → thẻ 330 đơn thay vì cả công ty.
    // Nay khi ĐANG lọc Sale, tải thêm 1 bản salesReportB (+ storeCaseReport) với sale='' (các bộ lọc khác giữ nguyên) vào dataBAll/dataBStoreAll, chạy SONG SONG;
    // lỗi bản phụ KHÔNG làm hỏng B (mục 1 tự rơi về số theo bộ lọc như cũ). Không lọc Sale → dataBAll=null, dùng thẳng dataB.
    _srState.dataBAll = null; _srState.dataBStoreAll = null;
    var _needAllB = !!((_srState.bSale || []).length && !_srState.byCreator);
    var _pAllB = _needAllB ? _srFetch('salesReportB', {
      dateFrom: _srState.dateFrom, dateTo: _srState.dateTo,
      sale: '', nguon: (_srState.bNguon||[]).join(','), marketer: (_srState.bMarketer||[]).join(','),
      sanPham: _srState.bSanPham || '',
      careStatus: (_srState.bCareStatus||[]).join(','), khStatus: (_srState.bKhStatus||[]).join(','),
      zaloStatus: (_srState.bZaloStatus||[]).join(','), nickZalo: _srState.bNickZalo || '',
      showHidden: _srState.bShowHidden ? '1' : ''
    }, UC).catch(function(){ return null; }) : Promise.resolve(null);
    var _pStoreAllB = (_needAllB && _wantStoreB)
      ? _srFetch('storeCaseReport', { dateFrom: _srState.dateFrom, dateTo: _srState.dateTo, sale: '', noAcct: '1' }, UC).catch(function(){ return null; })
      : Promise.resolve(null);
    _srState.dataB = await _srFetch('salesReportB', {
      dateFrom: _srState.dateFrom, dateTo: _srState.dateTo,
      sale: (_srState.bSale||[]).join(','), nguon: (_srState.bNguon||[]).join(','), marketer: (_srState.bMarketer||[]).join(','),
      sanPham: _srState.bSanPham || '',
      careStatus: (_srState.bCareStatus||[]).join(','), khStatus: (_srState.bKhStatus||[]).join(','),
      zaloStatus: (_srState.bZaloStatus||[]).join(','), nickZalo: _srState.bNickZalo || '',
      showHidden: _srState.bShowHidden ? '1' : ''
    }, UC);
    // Phan Sale 30% DON QUAY (Bao cao L) gop vao bieu do/bang "Theo Sale" cho du doanh thu sale (Duyen 2026-11-03); loi/thieu quyen KHONG lam hong Bao cao B.
    var _lastErrB = _srState.lastFetchError;   // loi cua chinh B (request store chay song song cung ghi lastFetchError nen chup lai ngay khi B xong)
    var dAllB = await _pAllB, dStoreAllB = await _pStoreAllB;
    if (dAllB && dAllB.ok !== false && !dAllB.error && dAllB.totalOrders != null) {
      _srState.dataBAll = dAllB;
      if (dStoreAllB && dStoreAllB.ok !== false && !dStoreAllB.error) _srState.dataBStoreAll = dStoreAllB;
    }
    var dStoreB = await _pStoreB;
    if (dStoreB && dStoreB.ok !== false && !dStoreB.error) _srState.dataBStore = dStoreB;
    else if (_wantStoreB && typeof toast === 'function' && typeof _srChiaQuayPrefIsExplicit_ === 'function' && _srChiaQuayPrefIsExplicit_()) toast('⚠ Đã tích "Chia quầy" nhưng không tải được đơn chia quầy (Báo cáo L) — số liệu B đang CHỈ có Pos. Bấm "Lọc" lại.');   // trước đây lỗi này bị nuốt im. Mặc định bật (chưa từng tự bấm) mà không tải được (vd tài khoản không có quyền Báo cáo L) thì KHÔNG toast mỗi lần vào.
    _srState.lastFetchError = _srState.dataB ? '' : _lastErrB;   // B co du lieu thi khong hien loi cua store; B hong thi giu dung loi cua B
  } else if (_srState.sub === 'C') {
    // C tính theo Pos = tính 2 kỳ (mỗi kỳ chạy Báo cáo B, chậm): bắn 2 request SONG SONG để backend tính + cache từng kỳ, rồi mới lấy kết quả (1 request nối tiếp 2 kỳ vượt 55s → treo "Đang tải").
    // Bỏ qua lỗi ở bước này; request chính bên dưới tự tính lại nếu cache không có.
    if (!_srState.byCreator && _srState.cDateField !== 'thoiGianHT') {
      var _cBase = {
        dateField: _srState.cDateField, periodType: _srState.cPeriodType,
        weekOffset: _srState.cWeekOffset, monthOffset: _srState.cMonthOffset, quarterOffset: _srState.cQuarterOffset, yearOffset: _srState.cYearOffset,
        customCurFrom: _srState.cCustomCurFrom, customCurTo: _srState.cCustomCurTo,
        customPrevFrom: _srState.cCustomPrevFrom, customPrevTo: _srState.cCustomPrevTo,
        sale: (_srState.cSale||[]).join(','), kenh: (_srState.cKenh||[]).join(','), sanPham: _srState.cSanPham || '', byCreator: ''
      };
      try { await Promise.all(['cur', 'prev'].map(function(pt){ return _srFetch('salesReportC', Object.assign({}, _cBase, { part: pt }), UC); })); } catch (eWarmC) { /* bỏ qua */ }
    }
    _srState.dataC = await _srFetch('salesReportC', {
      dateField: _srState.cDateField, periodType: _srState.cPeriodType,
      weekOffset: _srState.cWeekOffset, monthOffset: _srState.cMonthOffset, quarterOffset: _srState.cQuarterOffset, yearOffset: _srState.cYearOffset,
      customCurFrom: _srState.cCustomCurFrom, customCurTo: _srState.cCustomCurTo,
      customPrevFrom: _srState.cCustomPrevFrom, customPrevTo: _srState.cCustomPrevTo,
      sale: (_srState.cSale||[]).join(','), kenh: (_srState.cKenh||[]).join(','),
      sanPham: _srState.cSanPham || '',
      byCreator: _srState.byCreator ? '1' : ''
    }, UC);
  } else if (_srState.sub === 'D') {
    _srState.dataD = await _srFetch('careLeadReport', {
      dateFrom: _srState.dDateFrom, dateTo: _srState.dDateTo, cs: (_srState.dCs||[]).join(',')
    });
  } else if (_srState.sub === 'E') {
    // Hoa hong & Chuong trinh thuong: LUON dung action=salesReportB ("dữ liệu đơn"/POS) — khong
    // con nhanh 'base' (salesReportA/DT TONG) nua. Chuan hoa lai ten field cho khop shape
    // {saleBan, giaTriDon} ma _computeCommissionData_()/_computeBonusData_() can, de CACH TINH
    // (splitMulti_ + chia deu/theo nguong) dung chung y het, khong viet lai.
    // storeCaseReport (don chia voi cua hang) chay SONG SONG voi salesReportB thay vi cho B xong (Duyen 2026-11-16: tai bao cao cham); ket qua doc o cuoi nhu cu.
    var _pStoreE = _srFetch('storeCaseReport', { dateFrom: _srState.eDateFrom, dateTo: _srState.eDateTo, sale: (_srState.eSale||[]).join(','), noAcct: '1' }, UC);   // noAcct: E KHÔNG đối chiếu file kế toán (chậm/treo) — đối chiếu chỉ ở Báo cáo L / Excel đối soát
    _pStoreE.catch(function(){});   // tranh canh bao unhandled khi store loi truoc luc doc ket qua
    var dPos = await _srFetch('salesReportB', {
      dateFrom: _srState.eDateFrom, dateTo: _srState.eDateTo,
      sale: (_srState.eSale||[]).join(',')
    }, UC);
    var _lastErrE = _srState.lastFetchError;
    // Lọc Sale ra 0 đơn: gần như chắc chắn do tên đã chọn (từ Team) KHÔNG trùng tên trong cột "Thẻ" của Pos.
    // Thay vì để 0đ không rõ lý do, tải lại không lọc Sale, hiển thị tất cả và báo rõ tên Sale thật trong Pos.
    _srState.eMismatch = null;
    var _saleSelE = _srState.eSale || [];
    if (_saleSelE.length && dPos && !(dPos.orders && dPos.orders.length)) {
      var dAllE = await _srFetch('salesReportB', { dateFrom: _srState.eDateFrom, dateTo: _srState.eDateTo, sale: '' }, UC);
      if (dAllE && dAllE.orders && dAllE.orders.length) {
        var cntE = {};
        dAllE.orders.forEach(function(o){
          String(o.saleBanValid !== undefined ? o.saleBanValid : (o.theSale || '')).split(',').forEach(function(x){ x = x.trim(); if (x && !isNumTagSale_(x)) cntE[x] = (cntE[x] || 0) + 1; });
        });
        _srState.eMismatch = {
          total: dAllE.orders.length, selected: _saleSelE.slice(),
          tokens: Object.keys(cntE).sort(function(a, b){ return cntE[b] - cntE[a]; }).slice(0, 40).map(function(k){ return k + ' (' + cntE[k] + ')'; })
        };
        dPos = dAllE;
      }
    }
    // QUAN TRONG: phai map ca ngayTaoDon -> ngayTao (don Pos KHONG co san field "ngayTao") —
    // thieu dong nay thi moi bo loc theo ngay/ngay thu viec cua _computeBonusData_ se LUON
    // rong vi o.ngayTao undefined o moi don Pos, du da map dung saleBan/giaTriDon. Dung
    // saleBanValid (ten sale da loc hop le, xem _donSaleNamesFromThe_) thay vi theSale tho de
    // tranh ghi chu/ten sai chinh ta trong cot Thẻ bi tinh nham thanh 1 "sale" ao.
    _srRegisterIdentity_(dPos);
    if (dPos && dPos.orders) dPos.orders = dPos.orders.map(function(o){ return Object.assign({}, o, { saleBan: (o.saleBanValid !== undefined ? o.saleBanValid : o.theSale), giaTriDon: o.giaTriSauGiam, ngayTao: o.ngayTaoDon }); });
    _srState.dataE = dPos;
    // Don chia voi CUA HANG (Bao cao L) cho muc "Thu nhap tung Sale": cung khoang ngay/Sale; loi/thieu quyen KHONG lam hong Bao cao E.
    _srState.dataEStore = null; _srState.dataEStoreErr = '';
    try {
      var dStoreE = await _pStoreE;
      if (dStoreE && dStoreE.ok !== false && !dStoreE.error) _srState.dataEStore = dStoreE; else _srState.dataEStoreErr = String((dStoreE && (dStoreE.error || dStoreE.message)) || 'không có dữ liệu');
    } catch (eStoreE) { _srState.dataEStoreErr = String((eStoreE && eStoreE.message) || eStoreE); }
    _srState.lastFetchError = _srState.dataE ? '' : _lastErrE;   // E hong thi giu dung loi cua B/Pos, khong bi loi cua store ghi de
  } else if (_srState.sub === 'F') {
    // Dropdown khong phai 'custom' -> khoang ngay PHAI khop dropdown (tranh dropdown 'Tháng này'
    // ma 2 o ngay rong / cu sang thang khac => bao cao tinh nham toan bo lich su don).
    if (_srState.fDateQuick && _srState.fDateQuick !== 'custom'){
      var rF = _pkQuickRange(_srState.fDateQuick);
      if (rF){ _srState.fDateFrom = rF.from; _srState.fDateTo = rF.to; }
    }
    _srState.dataF = await _srFetch('saleKpiReport', {
      dateFrom: _srState.fDateFrom, dateTo: _srState.fDateTo,
      sale: (_srState.fSale||[]).join(',')
    }, UC);
  } else if (_srState.sub === 'L') {
    // KH qua cua hang (trang tinh cua hang) — khop SDT+ngay voi don Pos, chia 30% cho Sale chua co the
    if (_srState.lDateQuick && _srState.lDateQuick !== 'custom'){
      var rLq = _pkQuickRange(_srState.lDateQuick);
      if (rLq){ _srState.lDateFrom = rLq.from; _srState.lDateTo = rLq.to; }
    }
    _srState.dataL = await _srFetch('storeCaseReport', {
      dateFrom: _srState.lDateFrom, dateTo: _srState.lDateTo,
      fresh: '1',
      sale: (_srState.lSale||[]).join(',')
    });
  } else if (_srState.sub === 'M') {
    // Tổng quan đơn chia (js/50): tổng đơn thực tế, doanh thu, TB/đơn + theo từng sale số đơn chia / doanh thu từ đơn chia — GAS splitOrderReport
    await splitReportLoad_();
  } else if (_srState.sub === 'K') {
    await _srKLoad_();   // Báo cáo K — Chốt tháng (js/67-report-k.js)
  } else if (_srState.sub === 'G' || _srState.sub === 'BD') {
    // Chuong trinh thuong Thu viec/Chinh thuc: CUNG nguon va cach map field voi Bao cao E (salesReportB/Pos)
    // de _computeBonusData_ dung chung nguyen ven. Dropdown khong phai 'custom' -> khoang ngay PHAI khop dropdown.
    if (_srState.gDateQuick && _srState.gDateQuick !== 'custom'){
      var rGq = _pkQuickRange(_srState.gDateQuick);
      if (rGq){ _srState.gDateFrom = rGq.from; _srState.gDateTo = rGq.to; }
    }
    // THUONG tinh theo DON GOC + NGAY LEN DON TREN BASE (co don Pos): keo Pos den hon (_srGPosTo_) roi loc theo baseNgayTao trong khoang loc (js/12 _srGFilterByBaseDate_)
    // Duyen 26/11/2026: "bao cao G load mai ko ra". G keo salesReportB them 30 ngay Pos (khoang dai hon B/E nen KHONG dung chung cache) va B ngay cang nang -> hay vuot 55s mac dinh.
    // Nay: cho toi 150s (GAS cache ket qua 120s nen bam lai la ra ngay) + moi buoc xu ly bao loi RA MAN HINH thay vi nem loi lam trang ket o 'Dang tai'.
    var dPosG = null, _tG0 = Date.now(), _tG1 = 0;
    try {
      dPosG = await _srFetch('salesReportB', {
        dateFrom: _srState.gDateFrom, dateTo: _srGPosTo_(_srState.gDateTo),
        sale: (_srState.gSale||[]).join(',')
      }, UC, 150000);
      _tG1 = Date.now();
      _srRegisterIdentity_(dPosG);
      if (dPosG && dPosG.orders) dPosG.orders = dPosG.orders.map(function(o){ return Object.assign({}, o, { saleBan: (o.saleBanValid !== undefined ? o.saleBanValid : o.theSale), giaTriDon: o.giaTriSauGiam, ngayTao: o.ngayTaoDon }); });
      if (dPosG && dPosG.orders){
        var flG = _srGFilterByBaseDate_(dPosG.orders, _srState.gDateFrom, _srState.gDateTo);
        dPosG.orders = flG.orders; dPosG.baseBasis = flG.info;   // baseBasis: ghi chu cach loc de hien tren bao cao
      }
    } catch (eG) {
      dPosG = null; _srState.lastFetchError = 'Báo cáo G lỗi khi xử lý dữ liệu: ' + (eG && eG.message || eG);
    }
    _srState.dataG = dPosG;
    _srState.gTiming = { fetchMs: (_tG1 || Date.now()) - _tG0, prepMs: _tG1 ? Date.now() - _tG1 : 0 };   // hiện ở cuối báo cáo G (⏱)
  }
  _srState.loading = false;
  renderSalesReportTab();
}

// Vỏ an toàn (Duyên 30/11 "báo cáo B/F/G quay tít"): _srLoadInner_ bật loading rồi mới tải; nếu BẤT KỲ bước nào nén lỗi (parse, tính phía trình duyệt...) thì cờ loading kẹt = quay mãi.
// Nay mọi lỗi đều tắt loading + hiện thông báo lỗi ra màn hình (nút Lọc/Thử lại vẫn dùng được).
async function _srLoad(useCache){
  try { await _srLoadInner_(useCache); }
  catch (e) {
    _srState.loading = false;
    _srState.lastFetchError = 'Báo cáo gặp lỗi khi xử lý dữ liệu: ' + (e && e.message || e) + ' — bấm Lọc để thử lại, nếu vẫn lỗi hãy gửi ảnh màn hình này.';
    try { console.error('[srLoad]', e && e.stack ? e.stack : e); } catch (e1) {}
    try { renderSalesReportTab(); } catch (e2) {}
  }
}

// Gom TOÀN BỘ báo cáo con (A–L, Nhập dữ liệu) vào 1 ô chọn duy nhất cho gọn màn hình (thay dải ~11 nút).
// K (chi tiết đơn thưởng) là màn con của G nên hiển thị như đang ở G. Dùng chung cho mọi báo cáo con.
function _srSubSelectHtml_(){
  var admin = _srIsAdmin();   // danh sách + tên + bật/tắt theo Cấu hình (_srItems_ ở js/06); admin vẫn thấy báo cáo đang ẩn
  var items = _srItems_().filter(function(it){ return admin || !it[2]; }).map(function(it){ return [it[0], it[1] + (it[2] ? ' (đang ẩn)' : '')]; });
  var cur = _srCurCode_();
  function opt(it){ return '<option value="' + it[0] + '"' + (it[0] === cur ? ' selected' : '') + '>' + it[1] + '</option>'; }
  var used = {}, body = '';
  (typeof _SR_GROUPS_ !== 'undefined' ? _SR_GROUPS_ : []).forEach(function(g){
    var inG = items.filter(function(it){ return g[1].indexOf(it[0]) >= 0; });
    inG.forEach(function(it){ used[it[0]] = 1; });
    if (inG.length) body += '<optgroup label="' + g[0] + '">' + inG.map(opt).join('') + '</optgroup>';
  });
  var rest = items.filter(function(it){ return !used[it[0]]; });   // mã mới chưa xếp nhóm: vẫn hiện, không mất
  if (rest.length) body += '<optgroup label="Khác">' + rest.map(opt).join('') + '</optgroup>';
  if (_srIsAdmin()) body += '<optgroup label="⚙ Quản trị">' + opt(['J','📤 Nhập dữ liệu Base/Pos']) + '</optgroup>';
  return '<select onchange="_srSetSub(this.value)" title="Chọn báo cáo" style="padding:6px 10px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-weight:600;font-size:13px;max-width:100%">' + body + '</select>';
}
// ── Duyên 2026-12-15: BÁO CÁO B VÀO LÀ MẶC ĐỊNH LỌC "THÁNG NÀY" (mỗi lần vào B, không chỉ lần đầu trong phiên) ──
// NGUYÊN NHÂN GỐC: A và B DÙNG CHUNG dateFrom/dateTo; cờ bAutoMonthDone_ chỉ đặt tháng này đúng 1 lần/phiên nên sang B sau khi xem A (hoặc vào lại B) vẫn mang khoảng ngày cũ/rỗng.
// Cách làm: vào B từ báo cáo khác (đổi báo cáo con hoặc mở tab Báo cáo từ tab khác) → đặt Tháng này. Vào B từ A thì CẤT khoảng ngày của A, rời B về A trả lại (A không bị đổi ngày ngoài ý muốn).
// Trong lúc đang ở B, người dùng đổi ngày thoải mái — không bị ép lại. Trả true nếu khoảng ngày thật sự đổi (để tải lại số).
function _srBSetMonth_(){
  var r = (typeof _pkQuickRange === 'function') ? _pkQuickRange('thisMonth') : null; if (!r) return false;
  var ch = (_srState.dateFrom !== r.from || _srState.dateTo !== r.to || _srState.dateQuick !== 'thisMonth');
  _srState.dateFrom = r.from; _srState.dateTo = r.to; _srState.dateQuick = 'thisMonth'; _srState.bAutoMonthDone_ = true;
  return ch;
}
function _srBEnterFromA_(){ _srState.aRangeSaved_ = { from: _srState.dateFrom, to: _srState.dateTo, quick: _srState.dateQuick }; return _srBSetMonth_(); }
function _srBLeaveToA_(){ var s = _srState.aRangeSaved_; if (!s) return false; _srState.dateFrom = s.from; _srState.dateTo = s.to; _srState.dateQuick = s.quick; _srState.aRangeSaved_ = null; return true; }
function _srSetSub(sub){ _srApplySub_(sub); _srLoad(true); }   // duong XEM: duoc dung bo nho dem 60s (xem _srLoad)
function _srSetField(key, val){ _srState[key] = val; }
// Bo loc nhanh khoang ngay dung chung cho A/D/E cua Bao cao doanh so — quickKey la ten field
// luu lua chon dropdown ('dateQuick'/'dDateQuick'/'eDateQuick'), fromKey/toKey la 2 field ngay
// tuong ung cua tung tab con.
function _srApplyQuickRange(quickKey, fromKey, toKey, key){
  _srState[quickKey] = key;
  if (key !== 'custom'){
    var r = _pkQuickRange(key);
    if (r){ _srState[fromKey] = r.from; _srState[toKey] = r.to; }
  }
  _srApply();
}
// (Da thay bang combo go-tim/tick-nhieu dung chung _srbComboHTML — xem _SRB_COMBO_CFG.cs/kh/zalo)

// Xuat bao cao dang loc (dung filter hien tai tren UI) ra 1 tab moi trong Google Sheet CRM.
// Tai su dung dung filter payload nhu _srLoad() de so lieu tren Sheet khop 100% voi UI dang xem.
async function exportSalesReportToSheet(){
  if (_srState.sub === 'M') return splitExportSheet_();   // Báo cáo M (đơn chia): xuất riêng, js/50
  if (!gsUrl){ alert('Chưa kết nối Google Apps Script (gsUrl trống).'); return; }
  var filters;
  if (_srState.sub === 'A') {
    filters = { dateFrom: _srState.dateFrom, dateTo: _srState.dateTo, dateField: _srState.dateField,
      sale: _srState.sale || [], kenh: _srState.kenh || [], byCreator: _srState.byCreator ? '1' : '' };
  } else if (_srState.sub === 'C') {
    filters = { dateField: _srState.cDateField, periodType: _srState.cPeriodType,
      weekOffset: _srState.cWeekOffset, monthOffset: _srState.cMonthOffset, quarterOffset: _srState.cQuarterOffset, yearOffset: _srState.cYearOffset,
      customCurFrom: _srState.cCustomCurFrom, customCurTo: _srState.cCustomCurTo,
      customPrevFrom: _srState.cCustomPrevFrom, customPrevTo: _srState.cCustomPrevTo,
      sale: _srState.cSale || [], kenh: _srState.cKenh || [], byCreator: _srState.byCreator ? '1' : '' };
  } else if (_srState.sub === 'D') {
    filters = { dateFrom: _srState.dDateFrom, dateTo: _srState.dDateTo, cs: _srState.dCs || [] };
  } else if (_srState.sub === 'G') {
    filters = { dateFrom: _srState.gDateFrom, dateTo: _srState.gDateTo,
      sale: _srState.gSale || [], nguon: _srState.gNguon || [], marketer: _srState.gMarketer || [], sanPham: _srState.gSanPham || '' };
  } else {
    filters = { dateFrom: _srState.dateFrom, dateTo: _srState.dateTo,
      sale: _srState.bSale || [], nguon: _srState.bNguon || [], marketer: _srState.bMarketer || [],
      careStatus: _srState.bCareStatus || [], khStatus: _srState.bKhStatus || [],
      zaloStatus: _srState.bZaloStatus || [], nickZalo: _srState.bNickZalo || '' };
  }
  var btn = document.getElementById('sr-export-sheet-btn');
  if (btn){ btn.disabled = true; btn.textContent = '⏳ Đang xuất...'; }
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow',
      body: JSON.stringify({ action:'exportSalesReportSheet', reportType: _srState.sub, filters: filters }) });
    var res = await r.json();
    if (res && res.tabName){
      if (res.fixedTab) alert('Đã cập nhật báo cáo Base vào tab cố định "'+res.tabName+'" (ghi đè, không tạo tab mới).'+(res.sheetUrl?'\n'+res.sheetUrl:''));
      else alert('Đã xuất báo cáo ra tab "'+res.tabName+'" trong Google Sheet.'+(res.sheetUrl?'\n'+res.sheetUrl:''));
    } else {
      alert('Xuất thất bại: '+(res && res.error ? res.error : 'không rõ lỗi'));
    }
  } catch(e){
    alert('Lỗi khi xuất ra Sheet: '+e.message);
  } finally {
    if (btn){ btn.disabled = false; btn.textContent = '📄 Xuất ra Sheet'; }
  }
}

function _srBuildSaleComboData(){
  _srSaleComboData = (_srState.saleOptions||[]).map(function(sv){ return {value:sv, label:sv}; });
}
function srSaleComboRender(filter){
  var list = document.getElementById('sr-sale-combo-list');
  if (!list) return;
  if (!_srSaleComboData.length) _srBuildSaleComboData();
  var q = _foldVi(filter||'');
  var selArr = _srState.sale || [];
  var items = q ? _srSaleComboData.filter(function(it){ return _foldVi(it.label).indexOf(q)!==-1; }) : _srSaleComboData;
  if (!items.length){ list.innerHTML = '<div class="cs-combo-empty">Không tìm thấy Sale</div>'; _srSaleComboIdx=-1; return; }
  list.innerHTML = items.map(function(it){
    var checked = selArr.indexOf(it.value)!==-1;
    return '<div class="cs-combo-opt '+(checked?'is-sel':'')+'" data-v="'+esc(it.value)+'" onmousedown="srSaleComboToggleItem(event, this.getAttribute(\'data-v\'))">'+
      '<span>'+(checked?'☑':'☐')+' '+esc(it.label)+'</span></div>';
  }).join('');
  _srSaleComboIdx = -1;
}
function srRenderSaleChips(){
  var wrap = document.getElementById('sr-sale-chips');
  if (!wrap) return;
  var selArr = _srState.sale || [];
  if (!selArr.length){ wrap.innerHTML = ''; return; }
  wrap.innerHTML = selArr.map(function(name){
    return '<span style="display:inline-flex;align-items:center;gap:3px;background:var(--green-bg);color:var(--green);border-radius:10px;padding:2px 6px 2px 8px;font-size:10.5px;white-space:nowrap" data-name="'+esc(name)+'">'+
      esc(name)+'<span style="cursor:pointer;font-weight:700" onclick="srSaleComboRemove(this.parentNode.dataset.name)">✕</span></span>';
  }).join('');
}
function srSaleComboOpen(){
  _srBuildSaleComboData();
  var ci = document.getElementById('sr-sale-combo-input');
  srSaleComboRender(ci ? ci.value : '');
  var l = document.getElementById('sr-sale-combo-list'); if (l) l.classList.add('open');
}
function srSaleComboClose(){ var l=document.getElementById('sr-sale-combo-list'); if(l) l.classList.remove('open'); }
function srSaleComboToggle(e){
  if (e) e.stopPropagation();
  var l=document.getElementById('sr-sale-combo-list'); if(!l) return;
  if (l.classList.contains('open')) srSaleComboClose();
  else { var ci=document.getElementById('sr-sale-combo-input'); if(ci) ci.focus(); srSaleComboOpen(); }
}
function srSaleComboFilter(v){
  srSaleComboRender(v);
  var l=document.getElementById('sr-sale-combo-list'); if (l) l.classList.add('open');
}
// Click 1 ten trong dropdown: TICK/BO TICK ten do, KHONG dong dropdown (de chon tiep ten khac).
// Ap dung bo loc van can bam nut "Lọc" nhu cac o khac (khong tu dong fetch moi lan tick).
function srSaleComboToggleItem(e, value){
  if (e && e.preventDefault) e.preventDefault();
  var arr = (_srState.sale || []).slice();
  var idx = arr.indexOf(value);
  if (idx !== -1) arr.splice(idx, 1); else arr.push(value);
  _srState.sale = arr;
  var ci = document.getElementById('sr-sale-combo-input');
  srSaleComboRender(ci ? ci.value : '');
  srRenderSaleChips();
}
function srSaleComboRemove(value){
  var arr = (_srState.sale || []).filter(function(v){ return v !== value; });
  _srState.sale = arr;
  srRenderSaleChips();
  var l = document.getElementById('sr-sale-combo-list');
  if (l && l.classList.contains('open')) { var ci=document.getElementById('sr-sale-combo-input'); srSaleComboRender(ci?ci.value:''); }
}
function srSaleComboClear(e){
  if (e) e.stopPropagation();
  _srState.sale = [];
  var ci = document.getElementById('sr-sale-combo-input'); if (ci) ci.value = '';
  srRenderSaleChips();
  var l = document.getElementById('sr-sale-combo-list');
  if (l && l.classList.contains('open')) srSaleComboRender('');
}
function srSaleComboKey(e){
  var list = document.getElementById('sr-sale-combo-list');
  if (!list || !list.classList.contains('open')){ if (e.key==='ArrowDown') srSaleComboOpen(); return; }
  var opts = [...list.querySelectorAll('.cs-combo-opt')];
  if (!opts.length) return;
  if (e.key==='ArrowDown'){ e.preventDefault(); _srSaleComboIdx = Math.min(_srSaleComboIdx+1, opts.length-1); }
  else if (e.key==='ArrowUp'){ e.preventDefault(); _srSaleComboIdx = Math.max(_srSaleComboIdx-1, 0); }
  else if (e.key==='Enter'){
    e.preventDefault();
    var pick = (_srSaleComboIdx>=0 && opts[_srSaleComboIdx]) ? opts[_srSaleComboIdx] : (opts.length===1 ? opts[0] : null);
    if (pick) srSaleComboToggleItem(e, pick.getAttribute('data-v'));
    return;
  }
  else if (e.key==='Escape'){ srSaleComboClose(); return; }
  else { return; }
  opts.forEach(function(o,i){ o.classList.toggle('active', i===_srSaleComboIdx); });
  if (_srSaleComboIdx>=0 && opts[_srSaleComboIdx]) opts[_srSaleComboIdx].scrollIntoView({block:'nearest'});
}
function _srApply(){ _srLoad(true); }   // duong XEM (Loc/doi ky/doi bo loc): duoc dung bo nho dem 60s; cac duong GHI goi _srLoad() khong tham so => lay so moi

// ── An/Hien Page & Sale khoi bao cao chung (yeu cau 2026-09-25) ──
function _srToggleHiddenPanel(){
  _srState.hiddenPanelOpen = !_srState.hiddenPanelOpen;
  if (_srState.hiddenPanelOpen) {
    _srState.hiddenDraftChannels = HIDDEN_CHANNELS.slice();
    _srState.hiddenDraftSales = HIDDEN_SALES.slice();
  }
  renderSalesReportTab();
}
function _srSetHiddenDraft(el){
  var kind = el.dataset.kind, name = el.dataset.name, visible = el.checked;
  var key = kind === 'channel' ? 'hiddenDraftChannels' : 'hiddenDraftSales';
  var arr = _srState[key] || [];
  if (visible) arr = arr.filter(function(n){ return n !== name; }); // tick = hien -> bo khoi danh sach an
  else if (arr.indexOf(name) === -1) arr.push(name);               // bo tick = an -> them vao danh sach an
  _srState[key] = arr;
}
function _srHiddenPageSaleCol_(title, allNames, draftArr, kind, searchKey){
  var q = (_srState[searchKey]||'').toLowerCase();
  var html = '<div style="min-width:220px;flex:1">';
  html += '<b style="font-size:12px">'+title+'</b>';
  html += '<input type="text" placeholder="🔍 Tìm..." value="'+esc(_srState[searchKey]||'')+'" oninput="_srState.'+searchKey+'=this.value;renderSalesReportTab()" style="width:100%;margin:6px 0;padding:4px 7px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-size:11.5px">';
  html += '<div style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:2px">';
  allNames.filter(function(n){ return !q || n.toLowerCase().indexOf(q)!==-1; }).forEach(function(n){
    var visible = draftArr.indexOf(n) === -1;
    html += '<label style="display:flex;align-items:center;gap:6px;font-size:12px;padding:2px 4px;border-radius:4px'+(visible?'':';opacity:.55;text-decoration:line-through')+'">'+
      '<input type="checkbox" '+(visible?'checked':'')+' data-kind="'+kind+'" data-name="'+esc(n)+'" onchange="_srSetHiddenDraft(this)">'+esc(n)+'</label>';
  });
  if (!allNames.length) html += '<div style="color:var(--muted);font-size:11.5px;padding:6px">Chưa có dữ liệu.</div>';
  html += '</div></div>';
  return html;
}
function _srHiddenPageSaleHtml(){
  var html = '<div style="border:1px solid var(--border);border-radius:8px;padding:12px;margin-bottom:14px;background:var(--surface2)">';
  html += '<div class="guide-text" style="font-size:12.5px;color:var(--muted);margin-bottom:8px">Bỏ tích Page/kênh hoặc Sale KHÔNG thuộc phạm vi quản lý của bạn — sẽ ẩn khỏi Dashboard, Báo cáo doanh số A–E và KPI Pancake ngay khi bấm Lưu (không xoá dữ liệu, chỉ ẩn khỏi báo cáo chung).</div>';
  html += '<div style="display:flex;gap:20px;flex-wrap:wrap">';
  html += _srHiddenPageSaleCol_('📡 Page / Kênh bán', _allChannelNames(), _srState.hiddenDraftChannels||[], 'channel', 'hiddenSearchChannel');
  html += _srHiddenPageSaleCol_('👤 Sale', _allCSNames(), _srState.hiddenDraftSales||[], 'sale', 'hiddenSearchSale');
  html += '</div>';
  html += '<div style="margin-top:10px;display:flex;gap:8px">'+
    '<button class="btn primary sm" onclick="_srSaveHiddenPanel()">💾 Lưu &amp; ẩn ngay</button>'+
    '<button class="btn sm secondary" onclick="_srToggleHiddenPanel()">Đóng</button></div>';
  html += '</div>';
  return html;
}
function _srSaveHiddenPanel(){
  HIDDEN_CHANNELS = (_srState.hiddenDraftChannels||[]).slice();
  HIDDEN_SALES = (_srState.hiddenDraftSales||[]).slice();
  _srState.hiddenPanelOpen = false;
  _saveHiddenPageSale();
  toast('✓ Đã lưu — Page/Sale bị ẩn sẽ biến mất khỏi báo cáo.');
  _srApply();
}

function _srComboInit(domId, field, optKey){ _srComboReg[domId] = { field: field, optKey: optKey }; }
// Danh sách Sale do việc chọn Team điền vào (khác danh sách người dùng tự chọn) — nhớ chữ ký để khi BỎ HẾT Team thì gỡ đúng danh sách đó,
// còn nếu người dùng đã tự sửa Sale sau khi chọn Team thì giữ nguyên. Trước đây bỏ Team không gỡ Sale -> báo cáo vẫn lọc theo Team cũ (nguyên nhân 'lọc Team sai').
function _srSaleSig_(arr){ return JSON.stringify((arr || []).slice().sort()); }
function _srClearAutoSale_(saleField){
  var sig = _srState['_autoSaleSig_' + saleField];
  if (sig && _srSaleSig_(_srState[saleField]) === sig) {
    _srState[saleField] = [];
    if (saleField === 'eSale') _srState.eSaleCustomized = true;
    if (saleField === 'gSale') _srState.gSaleCustomized = true;
  }
  _srState['_autoSaleSig_' + saleField] = '';
  if (_srState._teamSyncInfo) delete _srState._teamSyncInfo[saleField];
}
function _srSyncTeamToSale_(teamField){
  var saleField = _srTeamFieldToSaleField_[teamField];
  if (!saleField) return;
  var selTeams = _srState[teamField] || [];
  if (!selTeams.length) { _srClearAutoSale_(saleField); return; }
  var union = [];
  var notFound = [];
  var _people = [];   // MỖI thành viên Team = 1 NGƯỜI: { name: tên ghi trong Team, names: mọi tên/thẻ cùng người } — để báo thiếu theo NGƯỜI, không theo từng tên phụ
  selTeams.forEach(function(tname){
    var want = String(tname||'').trim().toLowerCase();
    var t = (teams||[]).find(function(x){ return String(x.name || '(chưa đặt tên)').trim().toLowerCase() === want; });
    if (!t) { notFound.push(tname); return; }
    [t.leader].concat(t.members||[]).filter(Boolean).forEach(function(n){
      var grp = []; (_personAliases(n) || [n]).concat([n]).forEach(function(a){ if (a && grp.indexOf(a)===-1) grp.push(a); });   // gồm mọi thẻ/tên cùng người
      _people.push({ name: n, names: grp });
      grp.forEach(function(a){ if (union.indexOf(a)===-1) union.push(a); });
    });
  });
  // KHONG ghi de bo loc Sale bang mang RONG: backend coi mang Sale rong = KHONG LOC GI (hien het
  // du lieu) -> user tuong dang loc theo Team ma thuc ra dang xem toan bo. Neu khong khop duoc Team
  // nao / Team khong co thanh vien nao -> bao ro va giu nguyen lua chon Sale hien co.
  if (!union.length) {
    toast('⚠ Không tìm thấy thành viên nào cho Team đã chọn' + (notFound.length ? ' ('+notFound.join(', ')+')' : ' (Team chưa có thành viên)') + ' — bấm "Đồng bộ" để cập nhật danh sách Team rồi thử lại');
    return;
  }
  // Mọi báo cáo đều lọc Sale theo tên CHÍNH XÁC trong dữ liệu nguồn (KPI/Pos). Tên trong Team ghi khác
  // (hoa/thường, dấu, khoảng trắng) hoặc không có trong nguồn → bộ lọc ra 0 đơn → doanh thu 0đ.
  // Nên với MỌI báo cáo: đổi tên Team sang đúng tên trong danh sách Sale của báo cáo đó, bỏ tên không có thật và báo rõ.
  var _srcOpts = (saleField === 'eSale' || saleField === 'fSale' || saleField === 'bSale') ? (_srState.saleBOptions||[]) : (_srState.saleOptions||[]);
  var _missingAll = [];
  if (_srcOpts.length){
    var _fold = function(x){ return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').replace(/\s+/g,' ').trim().toLowerCase(); };
    var _canon = {}; _srcOpts.forEach(function(n){ _canon[_fold(n)] = n; });
    // Tên gõ kiểu "S6 anhtrinh1995" / "6" (số thứ tự sale + thẻ) → bỏ tiền tố "S<số>" và số đứng riêng để khớp đúng thẻ trong dữ liệu.
    var _stripTag = function(x){ return _fold(x).replace(/^s\d+\s+/, '').replace(/(^|\s)\d+(?=\s|$)/g, ' ').replace(/\s+/g, ' ').trim(); };
    var _kept = [], _missing = [], _seenMiss = {};
    var _keepName = function(c){ if (c !== undefined && _kept.indexOf(c) === -1) _kept.push(c); };
    _people.forEach(function(pp){
      var hit = false;
      pp.names.forEach(function(n){
        var c = _canon[_fold(n)];
        if (c === undefined) { var st = _stripTag(n); if (st && st !== _fold(n)) c = _canon[st]; }
        if (c !== undefined) { hit = true; _keepName(c); }
      });
      // Chỉ báo "bị bỏ" khi KHÔNG tên/thẻ nào của người đó có trong dữ liệu báo cáo (các tên phụ không khớp nhưng người đó đã có tên khớp thì không phải lỗi).
      if (!hit && !_seenMiss[_fold(pp.name)]) { _seenMiss[_fold(pp.name)] = 1; _missing.push(pp.name); }
    });
    // Tên lẻ trong union không thuộc người nào ở trên (phòng hờ) vẫn được khớp như cũ.
    union.forEach(function(n){ _keepName(_canon[_fold(n)]); });
    _missingAll = _missing;
    if (_missing.length) toast('⚠ ' + _missing.length + ' người trong Team không có tên nào khớp dữ liệu báo cáo (bỏ qua): ' + _missing.slice(0,6).join(', ') + (_missing.length>6?'...':''));
    if (!_kept.length){
      toast('⚠ Không tên nào trong Team khớp tên Sale của báo cáo — giữ nguyên bộ lọc Sale hiện tại. Sửa tên trong "Quản lý Team" cho đúng tên trong báo cáo.');
      return;
    }
    union = _kept;
  }
  if (notFound.length) toast('⚠ Không khớp được Team: ' + notFound.join(', ') + ' — kết quả lọc chỉ gồm các Team còn lại');
  _srState[saleField] = union;
  _srState['_autoSaleSig_' + saleField] = _srSaleSig_(union);
  (_srState._teamSyncInfo = _srState._teamSyncInfo || {})[saleField] = { teams: selTeams.slice(), sales: union.slice(), missing: _missingAll.slice(), notFound: notFound.slice() };
  if (saleField === 'eSale') _srState.eSaleCustomized = true;
  if (saleField === 'gSale') _srState.gSaleCustomized = true;
}
function _srComboBuildData(domId){
  var r = _srComboReg[domId]; if (!r) return;
  _srComboData[domId] = (_srState[r.optKey] || []).map(function(v){ return { value: v, label: v }; });
}
function srComboRender(domId, filter){
  var r = _srComboReg[domId]; if (!r) return;
  var list = document.getElementById(domId+'-list'); if (!list) return;
  if (!_srComboData[domId]) _srComboBuildData(domId);
  var q = _foldVi(filter || '');
  var selArr = _srState[r.field] || [];
  var items = q ? _srComboData[domId].filter(function(it){ return _foldVi(it.label).indexOf(q)!==-1; }) : _srComboData[domId];
  if (!items.length){ list.innerHTML = '<div class="cs-combo-empty">Không tìm thấy</div>'; _srComboIdx[domId]=-1; return; }
  list.innerHTML = items.map(function(it){
    var checked = selArr.indexOf(it.value)!==-1;
    return '<div class="cs-combo-opt '+(checked?'is-sel':'')+'" data-v="'+esc(it.value)+'" onmousedown="srComboToggleItem(event,\''+domId+'\',this.getAttribute(\'data-v\'))">'+
      '<span>'+(checked?'☑':'☐')+' '+esc(it.label)+'</span></div>';
  }).join('');
  _srComboIdx[domId] = -1;
}
function srRenderComboChips(domId){
  var r = _srComboReg[domId]; if (!r) return;
  var wrap = document.getElementById(domId+'-chips'); if (!wrap) return;
  var selArr = _srState[r.field] || [];
  wrap.innerHTML = selArr.map(function(name){
    return '<span style="display:inline-flex;align-items:center;gap:3px;background:var(--green-bg);color:var(--green);border-radius:10px;padding:2px 6px 2px 8px;font-size:10.5px;white-space:nowrap" data-name="'+esc(name)+'">'+
      esc(name)+'<span style="cursor:pointer;font-weight:700" onclick="srComboRemove(\''+domId+'\',this.parentNode.dataset.name)">✕</span></span>';
  }).join('');
}
function srComboOpen(domId){
  _srComboBuildData(domId);
  var ci = document.getElementById(domId+'-input');
  srComboRender(domId, ci ? ci.value : '');
  var l = document.getElementById(domId+'-list'); if (l) l.classList.add('open');
}
function srComboClose(domId){ var l=document.getElementById(domId+'-list'); if(l) l.classList.remove('open'); }
function srComboToggle(e, domId){
  if (e) e.stopPropagation();
  var l=document.getElementById(domId+'-list'); if(!l) return;
  if (l.classList.contains('open')) srComboClose(domId);
  else { var ci=document.getElementById(domId+'-input'); if(ci) ci.focus(); srComboOpen(domId); }
}
function srComboFilter(domId, v){ srComboRender(domId, v); var l=document.getElementById(domId+'-list'); if (l) l.classList.add('open'); }
function srComboToggleItem(e, domId, value){
  if (e && e.preventDefault) e.preventDefault();
  var r = _srComboReg[domId]; if (!r) return;
  var arr = (_srState[r.field] || []).slice();
  var idx = arr.indexOf(value);
  if (idx !== -1) arr.splice(idx, 1); else arr.push(value);
  _srState[r.field] = arr;
  if (r.field === 'eSale') _srState.eSaleCustomized = true;
  if (r.field === 'gSale') _srState.gSaleCustomized = true;
  if (_srTeamFieldToSaleField_[r.field]){ _srSyncTeamToSale_(r.field); renderSalesReportTab(); return; }
  var ci = document.getElementById(domId+'-input');
  srComboRender(domId, ci ? ci.value : '');
  srRenderComboChips(domId);
}
function srComboRemove(domId, value){
  var r = _srComboReg[domId]; if (!r) return;
  _srState[r.field] = (_srState[r.field] || []).filter(function(v){ return v !== value; });
  if (r.field === 'eSale') _srState.eSaleCustomized = true;
  if (r.field === 'gSale') _srState.gSaleCustomized = true;
  if (_srTeamFieldToSaleField_[r.field]){ _srSyncTeamToSale_(r.field); renderSalesReportTab(); return; }
  srRenderComboChips(domId);
  var l = document.getElementById(domId+'-list');
  if (l && l.classList.contains('open')) { var ci=document.getElementById(domId+'-input'); srComboRender(domId, ci?ci.value:''); }
}
function srComboClear(e, domId){
  if (e) e.stopPropagation();
  var r = _srComboReg[domId]; if (!r) return;
  _srState[r.field] = [];
  if (r.field === 'eSale') _srState.eSaleCustomized = true;
  if (r.field === 'gSale') _srState.gSaleCustomized = true;
  if (_srTeamFieldToSaleField_[r.field]){ _srSyncTeamToSale_(r.field); renderSalesReportTab(); return; }
  var ci = document.getElementById(domId+'-input'); if (ci) ci.value = '';
  srRenderComboChips(domId);
  var l = document.getElementById(domId+'-list');
  if (l && l.classList.contains('open')) srComboRender(domId, '');
}
function srComboKey(e, domId){
  var list = document.getElementById(domId+'-list');
  if (!list || !list.classList.contains('open')){ if (e.key==='ArrowDown') srComboOpen(domId); return; }
  var opts = [...list.querySelectorAll('.cs-combo-opt')];
  if (!opts.length) return;
  var idx = _srComboIdx[domId]===undefined ? -1 : _srComboIdx[domId];
  if (e.key==='ArrowDown'){ e.preventDefault(); idx = Math.min(idx+1, opts.length-1); }
  else if (e.key==='ArrowUp'){ e.preventDefault(); idx = Math.max(idx-1, 0); }
  else if (e.key==='Enter'){
    e.preventDefault();
    var pick = (idx>=0 && opts[idx]) ? opts[idx] : (opts.length===1 ? opts[0] : null);
    if (pick) srComboToggleItem(e, domId, pick.getAttribute('data-v'));
    return;
  }
  else if (e.key==='Escape'){ srComboClose(domId); return; }
  else { return; }
  _srComboIdx[domId] = idx;
  opts.forEach(function(o,i){ o.classList.toggle('active', i===idx); });
  if (idx>=0 && opts[idx]) opts[idx].scrollIntoView({block:'nearest'});
}
// Render san 1 combo hoan chinh (nhan/o tim/chip) — goi lai trong renderSalesReportTab moi lan ve.
function _srComboHtml(domId, field, optKey, label, placeholder, widthPx, hideChips){
  if (hideChips === undefined) hideChips = true;   // chip tên đã chọn không hiện ngoài ô — chỉ tick trong danh sách thả xuống
  _srComboInit(domId, field, optKey);
  var selArr = _srState[field] || [];
  return '<div class="cs-filter-wrap" style="margin-bottom:0"><div class="cs-filter-label">'+esc(label)+(selArr.length?' <span style="color:var(--green)">('+selArr.length+' đã chọn)</span>':'')+'</div>'+
    '<div class="cs-combo" id="'+domId+'" style="width:'+(widthPx||170)+'px">'+
    '<input type="text" id="'+domId+'-input" class="cs-combo-input" placeholder="'+esc(placeholder)+'" autocomplete="off" '+
    'oninput="srComboFilter(\''+domId+'\',this.value)" onfocus="srComboOpen(\''+domId+'\')" onkeydown="srComboKey(event,\''+domId+'\')">'+
    '<button type="button" class="cs-combo-clear" onclick="srComboClear(event,\''+domId+'\')" style="display:'+(selArr.length?'':'none')+'">✕</button>'+
    '<span class="cs-combo-caret" onclick="srComboToggle(event,\''+domId+'\')">▾</span>'+
    '<div class="cs-combo-list" id="'+domId+'-list"></div>'+
    '</div>'+
    '<div id="'+domId+'-chips" style="display:'+(hideChips?'none':'flex')+';flex-wrap:wrap;gap:4px;margin-top:4px;max-width:210px">'+
    selArr.map(function(name){
      return '<span style="display:inline-flex;align-items:center;gap:3px;background:var(--green-bg);color:var(--green);border-radius:10px;padding:2px 6px 2px 8px;font-size:10.5px;white-space:nowrap" data-name="'+esc(name)+'">'+
        esc(name)+'<span style="cursor:pointer;font-weight:700" onclick="srComboRemove(\''+domId+'\',this.parentNode.dataset.name)">✕</span></span>';
    }).join('')+
    '</div></div>';
}

// ── Chọn theo Team: đổ toàn bộ thành viên của 1 team (leader + members, đã set up sẵn ở tab
//    "Quản lý Team") vào ô Sale multi-select — chỉ điền, không tự bấm Lọc, để có thể bỏ bớt/
//    thêm tay trước khi xem báo cáo. Dùng lại biến global `teams` đã có sẵn cho tab Quản lý Team.
function _srTeamOptionsHtml(){
  return (teams||[]).map(function(t){ return '<option value="'+esc(t.id)+'">'+esc(t.name||'(chưa đặt tên)')+'</option>'; }).join('');
}
function srPickTeam(teamId, saleField, domId){
  if (!teamId) return;
  var t = (teams||[]).find(function(x){ return x.id === teamId; });
  if (!t){ toast('Không tìm thấy team.'); return; }
  var members = [...(new Set([t.leader].concat(t.members||[]).filter(Boolean)))];
  if (!members.length){ toast('Team "'+(t.name||'')+'" chưa có thành viên — set up ở tab Quản lý Team.'); return; }
  _srState[saleField] = members;
  // QUAN TRỌNG: combo "sr-sale-combo" (Báo cáo A) là combo dựng tay riêng (KHÔNG đăng ký qua
  // _srComboReg như combo "sr-sale-combo-c" của Báo cáo C), nên gọi srRenderComboChips(domId)
  // ở đây bị no-op (tìm _srComboReg[domId] ra undefined) — danh sách đã chọn KHÔNG hiện lên,
  // khiến người dùng tưởng chọn Team không có tác dụng và không bấm "Lọc" để load lại doanh thu.
  // Render lại toàn bộ thanh lọc để chip + nhãn "(N đã chọn)" luôn cập nhật đúng cho cả 2 combo.
  renderSalesReportTab();
}

// Tỷ lệ chốt CHUNG của từng Page (cộng đơn chốt ÷ cộng tương tác của MỌI sale trên Page đó) — hiện ngay trên tiêu đề cột của bảng "Tỷ lệ chốt theo Sale — từng Page"
// (Duyên yêu cầu 2026-10-25). Lấy cả sale đang bị ô tìm kiếm ẩn để tỷ lệ Page không đổi theo bộ lọc tên. Trả {pages:[{closed,held,rate}], all:{closed,held,rate}}.
function _srPageTotals_(scbp, rowsOverride){
  var rate = function(c,h){ return h ? Math.round(c / h * 1000) / 10 : 0; };
  var rows = rowsOverride || scbp.rows || [];
  // ĐƠN THỰC (Duyên 2026-12-14): tỷ lệ chốt của PAGE / của TEAM trên page = đơn thực (người tạo, mỗi đơn 1 lần) ÷ tương tác; chỉ từng ô cá nhân của sale mới tính đơn chia.
  var real = function(x){ return (x.closedReal !== undefined && x.closedReal !== null) ? Number(x.closedReal) : Number(x.closed); };
  var pr = (!rowsOverride && scbp.pageReal) ? scbp.pageReal : null;
  var pg = scbp.pages.map(function(p){
    if (pr && pr[p.kenhBan]) { var q = pr[p.kenhBan]; return { closed: Number(q.closed)||0, held: Number(q.held)||0, rate: rate(Number(q.closed)||0, Number(q.held)||0) }; }
    var c = 0, h = 0; rows.forEach(function(r){ var x = r.perPage && r.perPage[p.kenhBan]; if (x && x.held){ c += real(x)||0; h += Number(x.held)||0; } }); return { closed:c, held:h, rate:rate(c,h) }; });
  var ac = 0, ah = 0;
  if (pr) pg.forEach(function(t){ ac += t.closed; ah += t.held; });
  else rows.forEach(function(r){ if (r.total){ ac += real(r.total)||0; ah += Number(r.total.held)||0; } });
  return { pages: pg, all: { closed:ac, held:ah, rate:rate(ac,ah) } };
}
// TLC RIÊNG TỪNG PHÒNG KD (Duyên 2026-12-11: "tlc chia theo PKD 1, PKD 2"): Phòng KD 1 / KD 2 = team trong tab Quản lý Team (_SR_TEAMVIEW_DEFS_, _srTeamFind_).
// Cùng công thức _srPageTotals_ trên dòng của thành viên (+ leader) từng team. Chưa có team nào → [] (không thêm cột); chỉ trả phòng ĐÃ tìm thấy.
function _srPageDeptTotals_(scbp){
  if (typeof teams === 'undefined' || !teams || !_SR_TEAMVIEW_DEFS_) return [];
  var out = [];
  _SR_TEAMVIEW_DEFS_.forEach(function(def){
    var t = _srTeamFind_(teams, def); if (!t) return;
    out.push({ def: def, t: _srPageTotals_(scbp, _srTeamPick_(scbp.rows || [], _srTeamNameSet_(t))) });
  });
  return out;
}
// Bảng TÓM TẮT theo Page (Báo cáo B phần 5, Duyên 2026-12-04): mỗi Page đã nạp báo cáo Pancake 1 dòng — tỷ lệ chốt của CẢ Page và tỷ lệ riêng PHÒNG KD trên Page đó.
// Cùng nguồn + công thức với tiêu đề cột bảng ngang bên dưới (_srPageTotals_, _srKdScopeRows_) nên 2 chỗ luôn khớp nhau. Chưa phân loại ai vào PKD (hoặc cả bảng đều là PKD) → bỏ 3 cột PKD.
function _srPageSummaryHtml_(scbp, fromNote){
  var allRows = scbp.rows || [], kdRows = _srKdScopeRows_(allRows);
  var showKd = kdRows.length > 0 && kdRows.length < allRows.length;
  var T = _srPageTotals_(scbp), K = showKd ? _srPageTotals_(scbp, kdRows) : null, D = _srPageDeptTotals_(scbp);   // D = TLC riêng Phòng KD 1 / KD 2 (nếu đã có team)
  var rateCell = function(t, color){ return t && t.held ? '<td class="r"><b style="color:' + color + '">' + t.rate + '%</b></td>' : '<td class="r" style="color:var(--muted)">—</td>'; };
  var cnt = function(t){ return '<div style="font-size:10.5px;color:var(--muted)">' + fmt(t.closed) + '/' + fmt(t.held) + '</div>'; };   // đơn chốt / tương tác
  var deptCell = function(t, color){ return t && t.held ? '<td class="r"><b style="color:' + color + '">' + t.rate + '%</b>' + cnt(t) + '</td>' : '<td class="r" style="color:var(--muted)">—</td>'; };
  var list = scbp.pages.map(function(p, i){ return { p: p, t: T.pages[i], k: K ? K.pages[i] : null }; })
    .filter(function(x){ return x.t.held > 0 || x.t.closed > 0; })
    .sort(function(a, b){ return b.t.held - a.t.held; });
  var h = '<div class="dash-section-title">Tỷ lệ chốt theo Page <span class="sr-sub">(Số đơn Base ÷ Tổng tương tác Pancake' + (fromNote || '') + ' — mỗi Page đã nạp báo cáo 1 dòng; cột PKD = chỉ người Online + Văn phòng' + (D.length ? '; PKD 1 / PKD 2 = thành viên từng phòng trong Quản lý Team, dưới tỷ lệ là đơn chốt/tương tác' : '') + ')</span></div>';
  h += '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Page</th><th class="r">Tương tác</th><th class="r">Đơn chốt</th><th class="r">TLC cả Page</th>' +
    (showKd ? '<th class="r">Tương tác PKD</th><th class="r">Đơn chốt PKD</th><th class="r">TLC PKD</th>' : '') +
    D.map(function(x){ return '<th class="r" style="color:' + x.def.color + '">TLC ' + esc(x.def.label.replace('Phòng ', 'P')) + '</th>'; }).join('') + '</tr></thead><tbody>';
  if (!list.length) h += '<tr><td colspan="' + ((showKd ? 7 : 4) + D.length) + '" class="sr-empty">Chưa có Page nào có tương tác trong kỳ</td></tr>';
  list.forEach(function(x){
    h += '<tr><td>' + esc(x.p.pageName) + '</td><td class="r">' + fmt(x.t.held) + '</td><td class="r">' + fmt(x.t.closed) + '</td>' + rateCell(x.t, 'var(--green,#15803d)') +
      (showKd ? '<td class="r">' + fmt(x.k.held) + '</td><td class="r">' + fmt(x.k.closed) + '</td>' + rateCell(x.k, '#0e7490') : '') +
      D.map(function(d){ return deptCell(d.t.pages[scbp.pages.indexOf(x.p)], d.def.color); }).join('') + '</tr>';
  });
  if (list.length){
    var tot = ['Tổng', fmt(T.all.held), fmt(T.all.closed), '<b>' + T.all.rate + '%</b>'];
    if (showKd) tot.push(fmt(K.all.held), fmt(K.all.closed), '<b>' + K.all.rate + '%</b>');
    D.forEach(function(d){ tot.push(d.t.all.held ? '<b>' + d.t.all.rate + '%</b>' + cnt(d.t.all) : '—'); });
    h += _srTotalRowHtml_(tot);
  }
  return h + '</tbody></table></div>';
}
// Tiêu đề cột bảng "Tỷ lệ chốt theo Sale — từng Page": tỷ lệ chốt TỔNG của Page (mọi người) và, khi đang có phạm vi phòng KD
// (_srKdScopeRows_ lọc được ít nhất 1 người), thêm dòng "PKD" = tỷ lệ riêng người Online + Văn phòng bên cạnh (Duyên yêu cầu 2026-11-21).
function _srPageThHtml_(scbp, withDept){
  var allRows = scbp.rows || [], kdRows = _srKdScopeRows_(allRows);
  var showKd = kdRows.length > 0 && kdRows.length < allRows.length;
  var T = _srPageTotals_(scbp), K = showKd ? _srPageTotals_(scbp, kdRows) : null;
  // withDept (CHỈ Báo cáo B, Duyên 2026-12-11 "tỷ lệ chốt theo page của MKT có thêm TLC theo PKD 1, PKD 2 và tổng"): thêm dòng TLC riêng Phòng KD 1 / KD 2 dưới mỗi Page.
  var D = withDept ? _srPageDeptTotals_(scbp) : [];
  var sub = function(t, lbl, color){ return t.held ? '<div style="font-weight:600;color:'+color+';white-space:nowrap">'+(lbl?'<span style="font-weight:400;font-size:10.5px">'+lbl+' </span>':'')+t.rate+'% <span style="font-weight:400;color:var(--muted);font-size:10.5px">('+t.closed+'/'+t.held+')</span></div>' : '<div style="font-weight:400;color:var(--muted)">'+(lbl?lbl+' ':'')+'—</div>'; };
  var cell = function(t, k, di){
    return sub(t, (showKd || D.length) ? 'Tổng' : '', 'var(--green,#15803d)') + (showKd ? sub(k, D.length ? 'PKD chung' : 'PKD', '#0e7490') : '') +
      D.map(function(d){ return sub(di == null ? d.t.all : d.t.pages[di], d.def.label.replace('Phòng KD', 'PKD'), d.def.color); }).join('');
  };
  return scbp.pages.map(function(p,i){ return '<th style="text-align:right">'+esc(p.pageName)+cell(T.pages[i], K && K.pages[i], i)+'</th>'; }).join('') +
    '<th style="text-align:right"><b>Tổng cá nhân</b>'+cell(T.all, K && K.all, null)+'</th>';
}
// Tô màu chữ tỷ lệ chốt của từng Sale so với TRUNG BÌNH (Duyên yêu cầu 2026-12-05): <60% TB đỏ · 60–85% cam · 85–100% vàng · >100% xanh.
// "Trung bình" = tỷ lệ chốt chung ở tiêu đề cột (cộng chốt ÷ cộng tương tác của mọi sale): ô theo Page so với TB của Page đó, ô "Tổng cá nhân" so với TB tổng.
// avg <= 0 (chưa có số liệu) → không tô, để không ra màu sai. Mốc: đúng 60% / 85% / 100% TB tính vào nhóm cao hơn, riêng 100% thuộc nhóm 85–100 (chỉ "trên 100%" mới xanh).
function _srRateColor_(rate, avg){
  rate = Number(rate); avg = Number(avg);
  if (!isFinite(rate) || !isFinite(avg) || avg <= 0) return '';
  var ratio = rate / avg;
  if (ratio > 1) return '#15803d';
  if (ratio >= 0.85) return '#ca8a04';
  if (ratio >= 0.6) return '#ea580c';
  return '#dc2626';
}
function _srRateLegendHtml_(){
  var dot = function(c, t){ return '<span style="color:'+c+';font-weight:600;white-space:nowrap">● '+t+'</span>'; };
  return '<div style="font-size:11px;color:var(--muted);margin:2px 0 6px;display:flex;gap:12px;flex-wrap:wrap">Màu chữ so với tỷ lệ chốt trung bình: '+
    dot('#dc2626','dưới 60% TB')+dot('#ea580c','60–85% TB')+dot('#ca8a04','85–100% TB')+dot('#15803d','trên 100% TB')+'</div>';
}
// 1 dòng Sale của bảng "Tỷ lệ chốt theo Sale — từng Page" (dùng chung Báo cáo A và B). T = _srPageTotals_(scbp) (trung bình theo từng cột).
function _srSaleCloseRowHtml_(r, scbp, T){
  var cellHtml = function(cell, avg, bold){
    var col = _srRateColor_(cell.rate, avg), st = col ? ' style="color:'+col+'"' : '';
    var rt = bold ? '<b>'+cell.rate+'%</b>' : cell.rate+'%';
    return '<td class="r"><span'+st+'>'+rt+'</span> <span style="color:var(--muted);font-size:10.5px">('+cell.closed+'/'+cell.held+')</span></td>';
  };
  return '<tr><td>'+esc((typeof _staffShort_==='function'?_staffShort_(r.name):r.name))+'</td>'+
    scbp.pages.map(function(p, i){
      var cell = r.perPage[p.kenhBan];
      if (!cell || !cell.held) return '<td style="text-align:right;color:var(--muted)">—</td>';
      return cellHtml(cell, T.pages[i] && T.pages[i].rate, false);
    }).join('')+
    cellHtml(r.total, T.all.rate, true)+'</tr>';
}
// CHẨN ĐOÁN lệch số mục 1 Báo cáo B (Duyên 2026-12-05: thẻ "Tổng kết cả công ty" 4,64 tỷ / 2.046 đơn nhưng tổng bảng Theo Team Sale 10,2 tỷ / 2.192 đơn).
// Lý thuyết từ code: byTeamSale backend = tổng tiền chia theo sale (không thể vượt totalGiaTri), thẻ và bảng Team cùng điều kiện cộng chia quầy → KHÔNG tự lệch được; nên cần SỐ ĐO thật thay vì đoán (quy tắc repo #7).
// Chỉ admin thấy, chỉ hiện khi 2 số lệch > 1% (và > 1.000đ). Khi Duyên gửi lại dòng này sẽ biết lệch ở Pos / bySale / byTeam / phần quầy / bộ lọc.
// Duyên 2026-12-11: MẶC ĐỊNH ẨN. Bật khi cần soi: localStorage.setItem('srDiag','1') (tắt: removeItem) hoặc gọi srDiagToggle() trong console; sau đó tải lại báo cáo.
// Chênh của Duyên (-173.492.200đ) nằm hoàn toàn ở phía Pos (Thẻ = Pos + quầy, Team = Σ byTeamSale + quầy, 2 phần quầy bằng nhau) → nghi phần 70% đơn Quầy 30/70 (không thuộc sale nào) → backend trả thêm quayRest để đối chiếu.
function _srDiagOn_(){ try { return localStorage.getItem('srDiag') === '1'; } catch (e) { return false; } }
function srDiagToggle(){ try { var on = !_srDiagOn_(); if (on) localStorage.setItem('srDiag', '1'); else localStorage.removeItem('srDiag'); toast(on ? 'Đã BẬT dòng chẩn đoán lệch — tải lại báo cáo.' : 'Đã TẮT dòng chẩn đoán lệch.'); return on; } catch (e) { return false; } }
function _srBTeamDiagHtml_(x){
  if (!_srDiagOn_()) return '';
  var kpi = Number(x.kpiGiaTri) || 0, team = Number(x.teamSum) || 0, diff = team - kpi;
  if (Math.abs(diff) <= 1000 || Math.abs(diff) <= Math.max(kpi, team) * 0.01) return '';
  var f = function(n){ return (typeof _srMoney === 'function') ? _srMoney(Number(n) || 0) : String(Math.round(Number(n) || 0)); };
  var rows = [
    ['Thẻ trên cùng (Tổng giá trị)', f(kpi)], ['Tổng bảng Theo Team Sale', f(team)], ['Chênh (Team − Thẻ)', f(diff)],
    ['Pos gốc d.totalGiaTri', f(x.pos)], ['Σ d.bySale (gốc)', f(x.sumBySale)], ['Σ d.byTeamSale (gốc)', f(x.sumByTeam)],
    ['Quầy cộng vào Sale / vào Team', f(x.storeSale) + ' / ' + f(x.storeTeam)],
    ['Chia quầy bật · cộng được · có dữ liệu quầy', (x.chiaQuay ? 'bật' : 'tắt') + ' · ' + (x.storeOk ? 'được' : 'không') + ' · ' + (x.hasStore ? 'có' : 'không')],
    ['Đang chọn Sale · theo người tạo đơn', (x.selCount || 0) + ' · ' + (x.byCreator ? 'có' : 'không')],
    ['Số đơn thẻ / Σ đơn bảng Team', (x.kpiOrders || 0) + ' / ' + (x.teamOrders || 0)]
  ];
  if (x.quayRest != null) {   // đối chiếu: phần 70% đơn Quầy 30/70 có trong Thẻ nhưng không thuộc sale/team nào
    var qr = Number(x.quayRest) || 0;
    rows.push(['Phần Quầy 70% không thuộc sale (số đơn)', f(qr) + ' (' + (x.quayCount || 0) + ')'], ['Chênh còn lại chưa giải thích được', f(-diff - qr)]);
  }
  return '<div style="margin:8px 0;padding:8px 10px;border:1px dashed #d97706;border-radius:8px;background:#fffbeb;color:#92400e;font-size:12px;line-height:1.6">' +
    '<b>⚠ Thẻ tổng và bảng Team đang lệch nhau</b> — số liệu đối chiếu:<br>' +
    rows.map(function(r){ return esc(r[0]) + ': <b>' + esc(r[1]) + '</b>'; }).join(' · ') + '</div>';
}
function renderSalesReportTab(){
  var wrap = document.getElementById('salesreport-wrap');
  if (!wrap) return;
  if (!gsUrl){
    wrap.innerHTML = '<div style="color:var(--muted);text-align:center;padding:40px">Chưa kết nối Google Apps Script (gsUrl trống).</div>';
    return;
  }
  _srEnforceScope();
  if (!_srState.optionsLoaded) _srLoadOptions();
  // `teams` (biến global) CHỈ được đồng bộ lại từ server khi bấm "Đồng bộ" đầy đủ (xem wrap
  // syncFromGS, opts.manual/opts.pullOrders) — nếu team vừa được đổi tên/tạo mới ở máy/phiên khác,
  // `teams` trong localStorage ('ome_teams') có thể cũ, khiến _srSyncTeamToSale_ không khớp được
  // tên Team đã chọn -> am tham tra ve mang rong -> bo loc Sale coi nhu KHONG LOC GI (hien het du
  // lieu thay vi loc dung Team). Tu dong keo lai 1 lan moi phien khi vao tab Bao cao de giam rui ro.
  if (!_srState._teamsAutoSynced && gsUrl) {
    _srState._teamsAutoSynced = true;
    (async function(){
      try {
        var sep = gsUrl.includes('?') ? '&' : '?';
        var r = await fetch(gsUrl + sep + 'action=teams', { redirect:'follow' });
        var d = await r.json();
        if (d && d.teams && d.teams.length) {
          teams = d.teams;
          saveLS('ome_teams', teams);
          _srState.teamOptions = teams.map(function(t){ return t.name || '(chưa đặt tên)'; });
          if (_srState.sub) renderSalesReportTab();
        }
      } catch(e) { /* GAS cu chua ho tro action=teams -> bo qua, giu ban local */ }
    })();
  }
  // Danh sách team cho combo "Lọc theo Team" — lấy trực tiếp từ `teams` (tab Quản lý Team), không
  // cần gọi thêm action backend. Đặt tên trùng để tránh 2 team trùng tên gây nhầm khi lọc.
  _srState.teamOptions = (teams||[]).map(function(t){ return t.name || '(chưa đặt tên)'; });

  if (_srEnsureSubAllowed_()){ _srLoad(); return; }   // báo cáo hiện tại bị ẩn với người này => sang báo cáo bật đầu tiên
  _srChiaQuayBarSync_();   // ẩn ô chia quầy trên thanh khi chuyển sang báo cáo khác B
  var subTabs = '<div style="margin-bottom:14px">' + _srSubSelectHtml_() + '</div>';

  if (_srState.sub === 'C') { renderSalesReportTabC_(wrap, subTabs); return; }
  if (_srState.sub === 'D') { renderSalesReportTabD_(wrap, subTabs); return; }
  if (_srState.sub === 'E') { renderSalesReportTabE_(wrap, subTabs); return; }
  if (_srState.sub === 'F') { renderSalesReportTabF_(wrap, subTabs); return; }
  if (_srState.sub === 'G') { renderSalesReportTabG_(wrap, subTabs); return; }
  if (_srState.sub === 'H') { renderSalesReportTabH_(wrap, subTabs); return; }
  if (_srState.sub === 'I') { renderSalesReportTabI_(wrap, subTabs); return; }
  if (_srState.sub === 'J') { renderSalesReportTabJ_(wrap, subTabs); return; }
  if (_srState.sub === 'L') { renderSalesReportTabL_(wrap, subTabs); return; }
  if (_srState.sub === 'M') { renderSalesReportTabM_(wrap, subTabs); return; }
  if (_srState.sub === 'K') { renderSalesReportTabK_(wrap, subTabs); return; }
  if (_srState.sub === 'BD') { renderSalesReportTabBD_(wrap, subTabs); return; }

  var bar = _srBarHtml_();

  var body = '';
  var hiddenPanelHtml = (_srIsAdmin() && _srState.hiddenPanelOpen) ? _srHiddenPageSaleHtml() : '';
  if (_srState.loading){
    body = '<div style="color:var(--muted);text-align:center;padding:40px">Đang tải...</div>';
  } else if (_srState.sub === 'A'){
    body = _srRenderA(_srState.dataA);
  } else if (_srState.bView === 'pure') {
    body = _srRenderPure_(_srState.dataB);   // Báo cáo N — Tính đơn thuần (cùng dữ liệu + bộ lọc với B)
  } else {
    body = _srRenderB(_srState.dataB);
  }
  _srPaintMain_(wrap, bar + hiddenPanelHtml, body, !!_srState.loading);
  _srChiaQuayBarSync_();
}
// Báo cáo A / B / N: vẽ qua khuôn uiReportFrame_ (js/76) — thanh lọc (+ bảng ẩn trang/sale của Admin) → nội dung; đang tải giữ thanh lọc.
// Thiếu js/76 → ghép như cũ. `body` đã là HTML hoàn chỉnh của _srRenderA/_srRenderB/_srRenderPure_ (KHÔNG sửa các hàm đó nên số liệu không đổi).
function _srPaintMain_(wrap, barHtml, body, loading){
  if (typeof uiReportFrame_ !== 'function'){ wrap.innerHTML = barHtml + body; return; }
  wrap.innerHTML = uiReportFrame_({ id: _srState.sub === 'A' ? 'A' : 'B', barHtml: barHtml, loading: loading, bodyHtml: loading ? '' : body });
}

// ── Tỷ lệ chốt (theo Sale / theo Kênh) ─────────────────────────────────────
// Dùng CHUNG cách tính "chốt" đã có sẵn ở tab Dashboard (careStatus === 'Chốt' trên tổng số
// KH được giao/ghi nhận) — khác nguồn dữ liệu với bảng doanh thu bên trên (bảng doanh thu lấy
// từ Google Sheet qua salesReportA, còn tỷ lệ chốt lấy từ allCustomers ở client vì cần careStatus).
function _srCustKenh_(c){
  if (!c || !c.orders || !c.orders.length) return (c && c.sources && c.sources[0]) || '';
  var latest = null;
  for (var i=0;i<c.orders.length;i++){
    var o = c.orders[i]; if (!o.source) continue;
    if (!latest || (o.date instanceof Date && (!(latest.date instanceof Date) || o.date > latest.date))) latest = o;
  }
  return (latest && latest.source) || (c.sources && c.sources[0]) || '';
}
function _srCloseRateGroups_(keyFn, hiddenSet){
  var arr = (typeof allCustomers !== 'undefined' ? allCustomers : []).filter(_inUserScope);
  var map = {};
  arr.forEach(function(c){
    var k = keyFn(c);
    if (!k) return;
    if (hiddenSet && hiddenSet.length && hiddenSet.indexOf(k) !== -1) return; // an theo cai dat admin
    if (!map[k]) map[k] = {name:k, held:0, closed:0};
    map[k].held++;
    if (c.careStatus === 'Chốt') map[k].closed++;
  });
  return Object.keys(map).map(function(k){
    var g = map[k]; g.closeRate = g.held ? Math.round(g.closed/g.held*100) : 0; return g;
  });
}
function _srCloseRateBySale_(){ return _srCloseRateGroups_(function(c){ return _heldBy(c) || ''; }, HIDDEN_SALES); }
function _srCloseRateByKenh_(){ return _srCloseRateGroups_(_srCustKenh_, HIDDEN_CHANNELS); }

// Tỷ lệ chốt TRUNG BÌNH CHUNG = tổng đơn chốt ÷ tổng tương tác Pancake của các dòng có tương tác — CÙNG công thức với dòng "Trung bình" của biểu đồ
// bên dưới (không phụ thuộc ô tìm nhanh). Đưa lên cụm thẻ tổng đầu báo cáo (Duyên yêu cầu 2026-10-16). Chỉ có khi báo cáo đã nạp được tương tác Pancake (saleCloseRateFrom).
// ĐƠN THỰC (Duyên 2026-12-14): từ số chốt của 1 nhóm người, lấy số đơn do chính họ TẠO (closedReal, mỗi đơn 1 lần) — cộng `closed` sẽ đếm trùng đơn bán chung.
// Chỉ tỷ lệ chốt CÁ NHÂN của từng sale mới tính cả đơn chia (r.closed). Dữ liệu cũ chưa có closedReal → rơi về closed.
function _srRealClosed_(rows){
  var list = (rows || []).filter(function(r){ return r; });
  var has = list.length > 0 && list.every(function(r){ return r.closedReal !== undefined && r.closedReal !== null; });
  return list.reduce(function(a, r){ return a + (Number(has ? r.closedReal : r.closed) || 0); }, 0);
}
// ── TRUNG BÌNH ĐƠN THỐNG NHẤT CHO BÁO CÁO B (Duyên 2026-12-14: "mục 1 2 3 đang tính trung bình đơn khác nhau, đưa về cùng 1 cách") ──
// QUY TẮC DUY NHẤT: TB đơn = doanh thu ÷ số đơn, trong đó
//  · Sale / team / phòng ban: doanh thu bán được của sale đó ÷ số đơn do CHÍNH sale đó lên (người tạo = closedReal của d.saleCloseRate);
//  · MKT: doanh thu các đơn ÷ các đơn bán theo page (số đơn thật, không chia).
// ĐƠN CHIA chỉ dùng để tính DOANH THU TỔNG và TỶ LỆ CHỐT — KHÔNG dùng làm mẫu số TB đơn.
// NGUYÊN NHÂN GỐC lệch: mục 1 (Theo Team) và mục 2 (Theo Sale) lấy mẫu số = số đơn CHIA cho từng sale/team (đơn bán chung bị đếm lặp, vd 514) còn thẻ mục 2/3 đã dùng đơn thực theo người tạo (vd 310).
// Thiếu closedReal (dữ liệu cũ) → giữ nguyên số đơn cũ của dòng đó (không đoán).
function _srCreatorOrdersMap_(closeRows){
  var m = {};
  (closeRows || []).forEach(function(r){
    if (!r || r.closedReal === undefined || r.closedReal === null) return;
    var k = _srTeamFold_(r.name); m[k] = (m[k] || 0) + (Number(r.closedReal) || 0);
  });
  return m;
}
function _srCreatorOrdersOf_(map, name){   // số đơn người này tự lên (gộp cả tên khác của cùng 1 người); null = không có dữ liệu
  if (!map) return null;
  var keys = [_srTeamFold_(name)];
  try { ((typeof _personAliases === 'function' ? _personAliases(name) : []) || []).forEach(function(a){ keys.push(_srTeamFold_(a)); }); } catch (e) {}
  var seen = {}, has = false, n = 0;
  keys.forEach(function(k){ if (seen[k]) return; seen[k] = 1; if (Object.prototype.hasOwnProperty.call(map, k)){ has = true; n += map[k]; } });
  return has ? n : null;
}
function _srApplyCreatorOrders_(row, n){   // bản sao của dòng với Số đơn = đơn tự lên, TB đơn = Giá trị ÷ Số đơn đó
  var c = {}; for (var k in row) c[k] = row[k];
  c.ordersShared = row.orders; c.orders = n; c.trungBinhDon = n ? Math.round((Number(row.giaTri) || 0) / n) : 0;
  return c;
}
function _srWithCreatorOrders_(rows, map){   // dòng THEO SALE
  return (rows || []).map(function(r){
    var n = r ? _srCreatorOrdersOf_(map, r.name) : null;
    if (n == null) return r;
    // Duyên 17/12 (Mai, Hoàng Ngọc Anh… "0 đơn" mà có 2–15 triệu): closedReal = đơn do CHÍNH người đó TẠO trong Base (kênh có dữ liệu Pancake) nên người có đơn Pos (đơn do người khác tạo hộ,
    // đơn chỉ có trên Pos, kênh chưa khớp Page…) ra 0 và ghi đè luôn số đơn thật. n = 0 mà dòng còn đơn → KHÔNG ghi đè: giữ số đơn có tên sale (TB đơn = giá trị ÷ số đó). Dòng 0 đơn thật (chỉ có tiền chia quầy) vẫn 0.
    if (n === 0 && Number(r.orders) > 0) return r;
    return _srApplyCreatorOrders_(r, n);
  });
}
function _srWithCreatorOrdersTeam_(rows, map, teamsArr){   // dòng THEO TEAM: Σ đơn tự lên của thành viên team (cùng tập tên với mục 3)
  return (rows || []).map(function(r){
    if (!r) return r;
    var key = _srTeamFold_(r.name);
    var t = (teamsArr || []).filter(function(x){ return x && _srTeamFold_(x.name) === key; })[0];
    if (!t) return r;
    var set = _srTeamNameSet_(t), has = false, n = 0;
    Object.keys(map || {}).forEach(function(k){ if (set[k]){ has = true; n += map[k]; } });
    return has ? _srApplyCreatorOrders_(r, n) : r;
  });
}
// TB đơn CẢ CÔNG TY / cả phòng = giá trị ÷ Σ đơn người tạo (closedReal) — cùng quy tắc mục 2/3 (Duyên 2026-12-14: "mục 1 giữ y như 2 3; báo cáo A cũng vậy"). Thiếu closedReal → mẫu số cũ (fallbackOrders).
function _srCompanyTb_(giaTri, closeRows, fallbackOrders){
  var rows = (closeRows || []).filter(function(r){ return r && (Number(r.held) > 0 || Number(r.closed) > 0 || Number(r.closedReal) > 0); });
  var ord = Number(fallbackOrders) || 0;
  if (rows.length && rows.every(function(r){ return r.closedReal !== undefined && r.closedReal !== null; })) ord = _srRealClosed_(rows);
  return ord ? Math.round((Number(giaTri) || 0) / ord) : 0;
}
function _srCloseRateAvg_(rows){
  var held = 0, closed = 0;
  var withHeld = (rows||[]).filter(function(r){ return r && r.held > 0; });
  withHeld.forEach(function(r){ held += r.held; });
  closed = (typeof _srRealClosed_ === 'function') ? _srRealClosed_(withHeld) : withHeld.reduce(function(x, r){ return x + (r.closed||0); }, 0);
  return { held: held, closed: closed, avg: held ? Math.round(closed/held*1000)/10 : 0, has: held > 0 };
}
function _srCloseRateKpiCard_(d){
  if (!d || !d.saleCloseRateFrom) return '';
  var a = _srCloseRateAvg_(d.saleCloseRate);
  if (!a.has) return '';
  return '<div class="kpi-card" style="border:1.5px solid #0e7490"><div class="kpi-val" style="color:#0e7490">'+a.avg+'%</div>'+
    '<div class="kpi-label"><b>Tỷ lệ chốt TB</b> ('+fmt(a.closed)+' đơn ÷ '+fmt(a.held)+' tương tác Pancake)</div></div>';
}
// Vẽ cột ngang tỷ lệ chốt — xanh/vàng/đỏ theo mức %, kèm số liệu chốt/tổng bên cạnh mỗi cột,
// và dòng trung bình chung ở trên để dễ đối chiếu nhanh khi chụp màn hình gửi sếp.
function _srCloseRateBarHtml_(rows, searchTerm, unitLabel, excluded, opts){
  unitLabel = unitLabel || 'KH';
  var filtered = (rows||[]).filter(function(r){ return r.held>0 && (!searchTerm || r.name.toLowerCase().indexOf(searchTerm.toLowerCase())!==-1); });
  if (!filtered.length) return '<div style="color:var(--muted);text-align:center;padding:20px;font-size:12px">Không có dữ liệu để tính tỷ lệ chốt</div>';
  filtered.sort(function(a,b){ return b.closeRate-a.closeRate; });
  var totHeld = filtered.reduce(function(s,r){return s+r.held;},0);
  var totClosed = (typeof _srRealClosed_ === 'function') ? _srRealClosed_(filtered) : filtered.reduce(function(s,r){return s+r.closed;},0);   // dòng TB TOÀN TEAM = đơn thực ÷ tương tác (không cộng đơn chia); từng người bên dưới vẫn tính đơn chia
  var avgRate = totHeld ? Math.round(totClosed/totHeld*1000)/10 : 0;   // 1 chữ số thập phân, cùng độ chính xác với từng dòng (333/39781 = 0.8%, không làm tròn thành 1%)
  // Dong co DON nhung 0 tuong tac Pancake (thuong la 2 ten khac nhau cua cung 1 nguoi chua duoc lien ket) khong ve duoc thanh cot
  // (khong co mau so) — truoc day bi AN im lang nen don cua ho 'bien mat' khoi bieu do. Nay liet ke ro de biet ma lien ket.
  var orphans = (rows||[]).filter(function(r){ return !(r.held>0) && r.closed>0; }).sort(function(a,b){ return b.closed-a.closed; });
  var orphanTot = orphans.reduce(function(s,r){return s+r.closed;},0);
  var orphanBox_ = orphans.length ? '<div style="font-size:11px;color:#9a3412;background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;padding:6px 8px;margin:6px 0">⚠️ <b>'+orphanTot+' đơn</b> chưa gán được vào tương tác Pancake nên KHÔNG nằm trong biểu đồ/trung bình: '+orphans.slice(0,8).map(function(r){ return esc((typeof _staffShort_==='function'?_staffShort_(r.name):r.name))+' ('+r.closed+')'; }).join(', ')+(orphans.length>8?' …':'')+'. Nếu đây là tên khác của 1 Sale đã có → thêm vào "Tên khác" ở 🔑 Tài khoản (hoặc Quản lý tài khoản) để gộp.</div>' : '';
  // MẶC ĐỊNH ẨN — bấm 👁 mới hiện (Duyên yêu cầu 2026-10-12; _warnBox ở js/10-fn-pkkpipct.js)
  var orphanHtml = orphanBox_ ? _warnBox('cr-orphan', orphanBox_, orphanTot+' đơn chưa gán vào tương tác Pancake') : '';
  // Mẫu số CHỈ tính tương tác của Page đã khớp Kênh bán (cùng quy tắc bảng theo Kênh / Sale×Page). Phần ở Page chưa khớp được báo ở đây (ẩn sau 👁).
  // (18/10/2026) Duyên yêu cầu TẮT HẲN ô "👁 N tương tác ở M Page chưa khớp kênh (không tính)" — số tương tác ở Page chưa khớp Kênh vẫn KHÔNG tính vào mẫu số (không đổi cách tính),
  // chỉ không hiện cảnh báo nữa; muốn xem/sửa thì vào tab "📥 Báo cáo Pancake" → "🔗 Khớp Page Pancake ↔ Kênh bán CRM".
  var lv = CLOSE_RATE_THRESHOLDS.levels;
  function colorFor(p){ return _crColorFor_(p); }
  // Độ dài cột tính theo TỶ LỆ SO VỚI NGƯỜI CAO NHẤT (không phải so với 100%): tỷ lệ chốt thật chỉ 0–3% nên trước đây mọi cột chỉ rộng 1–3% khung → chỉ còn chấm tròn nhỏ.
  var maxRate = filtered.reduce(function(m,r){ return Math.max(m, r.closeRate||0); }, 0);
  // Cột phụ (Duyên yêu cầu 2026-10-26): chỉ biểu đồ theo SALE mới có (dữ liệu từ backend: pctMoi/pctCu/perDay). Cột chốt ngắn lại để nhường chỗ; dòng "TB TOÀN TEAM" luôn ở trên cùng để so sánh.
  var extra = filtered.some(function(r){ return r.days > 0; });
  var GRID = 'display:grid;grid-template-columns:84px minmax(28px,1fr) 94px 40px 40px 40px;align-items:center;gap:5px;margin-bottom:6px';
  var bars = filtered.map(function(r){
    var w = maxRate > 0 ? Math.max(r.closeRate > 0 ? 3 : 0, Math.min(100, r.closeRate/maxRate*100)) : 0;
    var nameCell = '<div style="font-size:11px;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc((typeof _staffShort_==='function'?_staffShort_(r.name):r.name))+'">'+esc((typeof _staffShort_==='function'?_staffShort_(r.name):r.name))+'</div>';
    var barCell = '<div style="background:var(--surface2);border-radius:4px;overflow:hidden;height:15px"><div style="width:'+w+'%;height:100%;background:'+colorFor(r.closeRate)+';border-radius:4px"></div></div>';
    var numCell = '<div style="font-size:11px;color:var(--muted);white-space:nowrap"><b style="color:var(--text)">'+r.closeRate+'%</b> ('+r.closed+'/'+r.held+')</div>';
    if (!extra) return '<div style="display:flex;align-items:center;gap:8px;margin-bottom:7px"><div style="width:112px;font-size:11.5px;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="'+esc((typeof _staffShort_==='function'?_staffShort_(r.name):r.name))+'">'+esc((typeof _staffShort_==='function'?_staffShort_(r.name):r.name))+'</div><div style="flex:1;background:var(--surface2);border-radius:4px;overflow:hidden;height:15px"><div style="width:'+w+'%;height:100%;background:'+colorFor(r.closeRate)+';border-radius:4px"></div></div><div style="width:104px;font-size:11px;color:var(--muted);white-space:nowrap"><b style="color:var(--text)">'+r.closeRate+'%</b> ('+r.closed+'/'+r.held+')</div></div>';
    return '<div style="'+GRID+'">'+nameCell+barCell+numCell+_srCrExtraCells_(r)+'</div>';
  }).join('');
  if (extra) {
    var kn = filtered.reduce(function(a,r){ return a + (r.khMoi||0); }, 0), kc = filtered.reduce(function(a,r){ return a + (r.khCu||0); }, 0);
    var withDays = filtered.filter(function(r){ return r.days > 0; });
    var team = { pctMoi: (kn+kc) ? Math.round(kn/(kn+kc)*1000)/10 : 0, pctCu: (kn+kc) ? Math.round(kc/(kn+kc)*1000)/10 : 0,
      perDay: withDays.length ? Math.round(withDays.reduce(function(a,r){ return a + (r.perDay||0); }, 0)/withDays.length*10)/10 : 0, days: 1 };
    var wT = maxRate > 0 ? Math.min(100, avgRate/maxRate*100) : 0;
    var head = '<div style="'+GRID.replace('align-items:center','align-items:end').replace('margin-bottom:7px','margin-bottom:4px')+';font-size:10.5px;color:var(--muted);line-height:1.15"><div></div><div></div><div>Tỷ lệ chốt</div><div style="text-align:right" title="Số tương tác là KHÁCH MỚI ÷ (khách mới + khách cũ)">% khách mới</div><div style="text-align:right" title="Số tương tác là KHÁCH CŨ ÷ (khách mới + khách cũ)">% khách cũ</div><div style="text-align:right" title="Tổng tương tác Pancake ÷ số ngày có tương tác của Sale đó">Khách/ ngày</div></div>';
    var teamRow = '<div style="'+GRID+';background:var(--surface2);border-radius:6px;padding:5px 0;margin-bottom:9px"><div style="font-size:11.5px;font-weight:700;text-align:right">TB TOÀN TEAM</div>'+
      '<div style="background:var(--surface);border-radius:4px;overflow:hidden;height:15px"><div style="width:'+wT+'%;height:100%;background:#334155;border-radius:4px"></div></div>'+
      '<div style="font-size:11px;color:var(--muted);white-space:nowrap"><b style="color:var(--text)">'+avgRate+'%</b> ('+totClosed+'/'+totHeld+')</div>'+_srCrExtraCells_(team, true)+'</div>';
    bars = '<div style="overflow-x:auto"><div style="min-width:352px">'+head+teamRow+bars+'</div></div>';
  }
  var isAdmin = currentUser.role === 'admin';   // tai khoan test chi xem: khong co nut sua moc ty le chot
  var legend = _srCrLegendHtml_(lv);
  var editBtn = isAdmin ? ' &nbsp;<a href="javascript:void(0)" onclick="_srToggleCloseRateEdit(this)" style="font-size:10.5px;color:var(--muted);text-decoration:underline">✎ sửa mốc</a>' : '';
  return '<div style="padding:4px 0 10px">'+
    ((opts && opts.noHead) ? '' :
    '<div style="font-size:11px;color:var(--muted);margin-bottom:10px">Trung bình: <b style="color:var(--text)">'+avgRate+'%</b> ('+totClosed+'/'+totHeld+' '+esc(unitLabel)+') &nbsp;·&nbsp; '+legend+editBtn+'</div>'+
    (isAdmin ? _srCrFormHtml_(lv) : ''))+
    orphanHtml+
    bars+'</div>';
}
function _srCrExtraCells_(r, bold){
  var st = 'font-size:11px;text-align:right;white-space:nowrap;'+(bold ? 'font-weight:700;color:var(--text)' : 'color:var(--text)'), d = r.days > 0;
  return '<div style="'+st+'">'+(d ? r.pctMoi+'%' : '–')+'</div><div style="'+st+'">'+(d ? r.pctCu+'%' : '–')+'</div><div style="'+st+'" title="'+(bold ? 'Trung bình khách/ngày của mỗi Sale' : 'Trên '+r.days+' ngày có tương tác')+'">'+(d ? r.perDay : '–')+'</div>';
}
function _srCrLegendHtml_(lv){
  return lv.map(function(l,i){
    var nx = lv[i+1], txt;
    if (!nx) txt = '≥'+l.from+'%';
    else if (i===0) txt = '<'+nx.from+'%';
    else txt = l.from+'–'+(nx.from % 1 === 0 && l.from % 1 === 0 && nx.from - l.from >= 1 ? (nx.from-1) : '<'+nx.from)+'%';   // tỷ lệ hiển thị là số nguyên nên "đến mốc kế - 1"
    return '<span style="color:'+l.color+'">■</span> '+esc(txt).replace(/</g,'&lt;');
  }).join(' &nbsp;');
}
var CR_INPUT_CSS = 'width:60px;padding:3px 5px;border:1px solid var(--border);border-radius:4px;background:var(--surface)';
function _srCrRowHtml_(from, color, first){
  return '<div class="cr-row" style="display:flex;gap:6px;align-items:center">'+
    '<input type="color" class="cr-color" value="'+esc(color)+'" style="width:34px;height:26px;padding:0;border:1px solid var(--border);border-radius:4px;background:none;cursor:pointer">'+
    '<span>Từ</span><input type="number" class="cr-from" min="0" max="100" step="0.1" value="'+from+'" '+(first?'disabled ':'')+'style="'+CR_INPUT_CSS+'">'+
    '<span>% trở lên</span>'+(first ? '<span style="color:var(--muted)">(mức thấp nhất)</span>' : '<button type="button" class="btn sm" onclick="_srCrDelRow(this)" title="Xoá mức này">✕</button>')+
  '</div>';
}
function _srCrFormHtml_(lv){
  return '<div class="close-rate-edit-form" style="display:none;flex-direction:column;gap:6px;margin:-4px 0 10px;padding:8px;background:var(--surface2);border-radius:6px;font-size:11.5px">'+
    '<div style="color:var(--muted)">Mỗi mức có 1 màu và tỷ lệ chốt bắt đầu từ bao nhiêu %. Thêm/bớt tuỳ ý (2–'+CLOSE_RATE_MAX_LEVELS+' mức).</div>'+
    '<div class="cr-rows" style="display:flex;flex-direction:column;gap:6px">'+lv.map(function(l,i){ return _srCrRowHtml_(l.from, l.color, i===0); }).join('')+'</div>'+
    '<div style="display:flex;gap:6px;flex-wrap:wrap">'+
      '<button type="button" class="btn sm" onclick="_srCrAddRow(this)">＋ Thêm mức</button>'+
      '<button type="button" class="btn sm" onclick="_srCrReset(this)">↺ Về mặc định (3 màu)</button>'+
      '<button type="button" class="btn sm primary" onclick="_srSaveCloseRateEdit(this)">Lưu</button>'+
    '</div></div>';
}
function _srToggleCloseRateEdit(a){
  var form = a.closest('div').nextElementSibling;
  if (form && form.classList.contains('close-rate-edit-form')) form.style.display = form.style.display==='none' ? 'flex' : 'none';
}
var CR_PALETTE = ['#dc2626','#ea580c','#d97706','#eab308','#84cc16','#16a34a','#0d9488','#2563eb'];
function _srCrAddRow(btn){
  var box = btn.closest('.close-rate-edit-form').querySelector('.cr-rows');
  var rows = box.querySelectorAll('.cr-row');
  if (rows.length >= CLOSE_RATE_MAX_LEVELS){ toast('⚠️ Tối đa '+CLOSE_RATE_MAX_LEVELS+' mức.'); return; }
  var froms = [].map.call(rows, function(r){ return parseFloat(r.querySelector('.cr-from').value) || 0; });
  var next = Math.min(100, Math.max.apply(null, froms) + 5);
  box.insertAdjacentHTML('beforeend', _srCrRowHtml_(next, CR_PALETTE[Math.min(rows.length, CR_PALETTE.length-1)], false));
}
function _srCrDelRow(btn){
  var box = btn.closest('.cr-rows');
  if (box.querySelectorAll('.cr-row').length <= CLOSE_RATE_MIN_LEVELS){ toast('⚠️ Cần ít nhất '+CLOSE_RATE_MIN_LEVELS+' mức.'); return; }
  btn.closest('.cr-row').remove();
}
function _srCrReset(btn){
  var form = btn.closest('.close-rate-edit-form');
  form.querySelector('.cr-rows').innerHTML = CLOSE_RATE_DEFAULT_LEVELS.map(function(l,i){ return _srCrRowHtml_(l.from, l.color, i===0); }).join('');
}
function _srSaveCloseRateEdit(btn){
  var form = btn.closest('.close-rate-edit-form');
  var lv = [].map.call(form.querySelectorAll('.cr-row'), function(r){ return { from: parseFloat(r.querySelector('.cr-from').value), color: r.querySelector('.cr-color').value }; });
  if (lv.length < CLOSE_RATE_MIN_LEVELS || lv.length > CLOSE_RATE_MAX_LEVELS){ toast('⚠️ Cần từ '+CLOSE_RATE_MIN_LEVELS+' đến '+CLOSE_RATE_MAX_LEVELS+' mức.'); return; }
  if (lv.some(function(x){ return isNaN(x.from) || x.from < 0 || x.from > 100; })){ toast('⚠️ Mốc % không hợp lệ (0–100).'); return; }
  lv[0].from = 0;
  var froms = lv.map(function(x){ return x.from; }).slice().sort(function(a,b){ return a-b; });
  for (var i = 1; i < froms.length; i++) if (froms[i] === froms[i-1]){ toast('⚠️ Hai mức đang trùng mốc '+froms[i]+'%. Mỗi mức cần 1 mốc % khác nhau.'); return; }
  _saveCloseRateThresholds(lv);
  form.style.display = 'none'; // ẩn form sau khi lưu
  toast('✓ Đã lưu '+lv.length+' mức màu Tỷ lệ chốt');
  if (_activeV9Tab === 'salesreport') renderSalesReportTab();
  if (_activeV9Tab === 'kpipancake') renderKpiPancakeTab();
}

function _srCocTh(){ return _srState.showCoc ? '<th style="text-align:right">Cọc</th>' : ''; }
function _srCocTd(v){ return _srState.showCoc ? '<td style="text-align:right">'+_srMoney(v)+'</td>' : ''; }
function _srCocColspan(base){ return _srState.showCoc ? base : base-1; }

// Báo cáo A ra 0 đơn: hiện bảng chẩn đoán từ backend (diag) — mất ở bước nào (dữ liệu / ngày / trạng thái / kênh / tên Sale) + tên Sale thật trong dữ liệu.
function _srZeroDiagA_(d){
  if (d && !d.totalOrders && !d.diag) {
    // Tự hỏi backend (action=count -> ver) rồi ghi vào khung: cho biết bản GAS đang chạy THẬT + web đang gọi qua Worker hay thẳng Apps Script.
    setTimeout(function(){
      var el = document.getElementById('sr-ver-probe'); if (!el) return;
      var via = (typeof GAS_URL_DIRECT !== 'undefined' && gsUrl === GAS_URL_DIRECT) ? 'gọi THẲNG Apps Script' : 'gọi qua Worker cache';
      fetch(gsUrl + (gsUrl.indexOf('?') >= 0 ? '&' : '?') + 'action=count&_=' + Date.now(), { redirect: 'follow' }).then(function(r){ return r.text(); }).then(function(t){
        var j = null; try { j = JSON.parse(t); } catch (e) {}
        el.textContent = j && j.ver ? ('Bản backend đang chạy: ' + j.ver + ' (' + via + '). Bản mới nhất có chẩn đoán là v13.56-diag-a' + (j.ver === 'v13.56-diag-a' ? ' → ĐÃ là bản mới.' : ' → CHƯA phải bản mới.')) : ('Không đọc được phiên bản backend (' + via + '): ' + String(t).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').slice(0, 140));
      }).catch(function(er){ el.textContent = 'Không gọi được backend (' + via + '): ' + (er && er.message || er); });
    }, 0);
    return '<div class="fp-info" style="margin:0 0 12px"><b>⚠ 0 đơn</b> — máy chủ <b>không trả phần chẩn đoán</b> (bản backend GAS chạy thật chưa phải bản mới, hoặc Worker đang trả bản cache cũ).<br><span id="sr-ver-probe" style="font-size:12px"><i>Đang kiểm tra phiên bản backend…</i></span></div>';
  }
  var g = d && d.diag; if (!g || d.totalOrders) return '';
  var why;
  if (!g.rows) why = 'Nguồn dữ liệu đơn (DT TỔNG) đang <b>trống</b> — kiểm tra sheet DT TỔNG / đồng bộ Supabase.';
  else if (!g.inDate) why = 'Có ' + g.rows + ' đơn trong dữ liệu nhưng <b>không đơn nào nằm trong khoảng ngày đã chọn</b> (dữ liệu từ ' + e_(g.dateMin) + ' đến ' + e_(g.dateMax) + (g.badDate ? '; ' + g.badDate + ' dòng sai định dạng ngày, vd “' + e_(g.sampleDate) + '”' : '') + ').';
  else if (!g.notExcluded) why = 'Trong ngày có ' + g.inDate + ' đơn nhưng <b>tất cả bị loại do trạng thái</b> (Thất bại).';
  else if (!g.afterKenh) why = 'Còn ' + g.notExcluded + ' đơn nhưng <b>không đơn nào thuộc Kênh đã chọn</b>.';
  else if (!g.afterSale) why = 'Còn ' + g.afterKenh + ' đơn trong ngày nhưng <b>không đơn nào có Sale trùng bộ lọc Sale</b> (' + g.saleFilterN + ' tên đang lọc). Tên Sale thật trên các đơn đó bên dưới — gắn thẻ/Khớp sale cho đúng tên này.';
  else why = 'Còn ' + g.afterSale + ' đơn nhưng bị loại ở bộ lọc Sản phẩm.';
  return '<div class="fp-info" style="margin:0 0 12px"><b>⚠ 0 đơn — vì sao?</b><br>' + why +
    '<br><span style="font-size:11px;color:var(--muted)">Dòng dữ liệu: ' + g.rows + ' → trong ngày: ' + g.inDate + ' → không bị hủy/trả: ' + g.notExcluded + ' → đúng kênh: ' + g.afterKenh + ' → đúng Sale: ' + g.afterSale + '</span>' +
    ((g.missNames && g.missNames.length && g.inDate) ? '<br><span style="font-size:11.5px"><b>Tên Sale trên các đơn bị loại (nhiều nhất):</b> ' + g.missNames.map(e_).join(', ') + '</span>' : '') + '</div>';
}
function e_(s){ return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function(ch){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]; }); }
// Khi đang lọc theo Sale/Team: đơn có nhiều sale (vd "Kd + kế toán + Mến") khiến người ĐỒNG BÁN không thuộc bộ lọc cũng hiện thành 1 dòng trong bảng "Theo Sale".
// Chỉ giữ các dòng thuộc người đã chọn (kể cả tên phụ cùng 1 người). Tổng/tiền chia đều vẫn do máy chủ tính, không đổi.
function _srKeepSelectedSales_(rows, sel){
  if (!sel || !sel.length || _srState.byCreator) return rows;   // chế độ 'người tạo đơn': dòng là người tạo, không lọc theo Sale bán
  var fold = function(x){ return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').replace(/\s+/g,' ').trim().toLowerCase(); };
  var ok = {};
  sel.forEach(function(n){ ok[fold(n)] = 1; ((typeof _personAliases === 'function' ? _personAliases(n) : []) || []).forEach(function(a){ ok[fold(a)] = 1; }); });
  return (rows || []).filter(function(r){ return ok[fold(r && r.name)]; });
}
// Thuộc tính gắn vào <tr>/ô KPI để bấm xem đơn chi tiết (cửa sổ + logic ở js/59-report-drill.js).
function _srDrillAttr_(kind, key){
  return ' data-drill="' + kind + '" data-drill-key="' + esc(key == null ? '' : key) + '" title="Bấm để xem đơn chi tiết"';
}
// Phạm vi PHÒNG KINH DOANH = đội Online + Văn phòng (Báo cáo E → Phân loại Sale; theo mốc ngày _saleChannelOn_ tại ngày cuối kỳ xem). Duyên chốt 2026-11-20:
// mục 1 (tổng doanh thu theo Sale) + mục 2 (Tỷ lệ chốt theo Sale + thẻ Tỷ lệ chốt TB) của Báo cáo A/B CHỈ tính người trong phạm vi này;
// từ mục 3 ("Tỷ lệ chốt theo Sale — từng Page") trở đi vẫn tính TẤT CẢ. Chưa phân loại ai (SALE_CHANNELS rỗng) → không lọc để không ra trống.
function _srKdInScope_(name){   // CÁCH DỰ PHÒNG (dòng chưa có cờ kd từ server): tra theo tên trong SALE_CHANNELS
  if (typeof _saleChannelOn_ !== 'function') return true;
  var to = String(_srState.dateTo || ''), m = to.match(/(\d{4})-(\d{2})-(\d{2})/) || to.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  var ymd = ''; if (m) ymd = (m[1].length === 4) ? m[0].slice(0,10) : (m[3] + '-' + m[2] + '-' + m[1]);
  var ch = _saleChannelOn_(name, ymd);
  return ch === 'online' || ch === 'offline' || ch === 'probation';
}
// 2026-11-21: server (GAS _srKdMark_) gắn kd:true/false theo NGƯỜI (Online + Văn phòng + Thử việc + phòng ban Sale, khớp tên Pancake↔Sale) — ưu tiên cờ này.
// Dòng không có cờ (vd dòng đơn quầy mới thêm ở B) → cách dự phòng theo tên; chưa phân loại ai cả → không lọc để không ra trống.
function _srKdScopeRows_(rows){
  rows = rows || [];
  var anyKd = rows.some(function(r){ return r && typeof r.kd === 'boolean'; });
  var anyCh = typeof SALE_CHANNELS !== 'undefined' && SALE_CHANNELS && Object.keys(SALE_CHANNELS).some(function(n){ var v = SALE_CHANNELS[n]; return v === 'online' || v === 'offline' || v === 'probation'; });
  if (!anyKd && !anyCh) return rows;
  return rows.filter(function(r){
    if (r && typeof r.kd === 'boolean') return r.kd;
    return anyCh ? _srKdInScope_(r && r.name) : true;
  });
}
function _srKdScopeData_(d){
  if (!d) return d;
  var c = {}; Object.keys(d).forEach(function(k){ c[k] = d[k]; });
  var all = d.saleCloseRate || [];
  c.saleCloseRate = _srKdScopeRows_(all);
  var keep = {}; c.saleCloseRate.forEach(function(r){ keep[r.name] = 1; });
  c.kdHidden = all.filter(function(r){ return !keep[r.name] && (Number(r.held) > 0 || Number(r.closed) > 0); }).map(function(r){ return r.name; });
  return c;
}
// Ghi chú dưới biểu đồ: ai đang BỊ ẨN (ngoài phòng kinh doanh) để Duyên đối chiếu — thiếu bạn mới nghĩa là chưa khớp tên/chưa phân loại.
function _srKdNoteHtml_(dKd){
  var h = (dKd && dKd.kdHidden) || [];
  if (!h.length) return '';
  return '<div style="font-size:11px;color:var(--muted);margin:4px 0 8px">Đang ẩn <b>' + h.length + '</b> tài khoản ngoài phòng kinh doanh (vẫn tính ở mục từng Page trở đi): ' + esc(h.slice(0, 14).join(', ')) + (h.length > 14 ? '…' : '') +
    '. Thiếu bạn nào → vào Báo cáo E › Phân loại Sale (Online/Văn phòng/Thử việc) hoặc khớp tên Sale↔Pancake.</div>';
}
// Ghi chú Báo cáo A: đơn kênh nguồn (mã NG…) lấy từ Pos vì Base "đơn các kênh" không chứa mã NG (Duyên 2026-12-10; GAS _aNgExtraRows_). Hết khi Base đã có mã NG (không cộng trùng).
function _srNgPosNoteA_(d) {
  var n = d && d.ngPos; if (!n) return '';
  if (n.err) return '<div style="font-size:11px;color:#b45309;margin:-6px 0 8px">⚠ Không đọc được đơn kênh nguồn (NG…) từ Pos nên số trên chỉ gồm Base: ' + esc(n.err) + '</div>';
  if (!n.count) return '';
  return '<div style="font-size:11px;color:var(--muted);margin:-6px 0 8px" title="Base “đơn các kênh” không chứa mã NG; khi bạn cập nhật báo cáo nguồn lên Base thì mã NG tự thôi lấy từ Pos (không cộng trùng).">ℹ Tổng đơn đã gồm <b>' + fmt(n.count) + '</b> đơn kênh nguồn (mã NG…) lấy từ Pos: <b>' + _srMoney(n.total) + '</b> (toàn bộ đơn NG chưa có trên Base, trước khi lọc ngày/sale).</div>';
}
function _srRenderA(d){
  if (!d) return _srNoDataHtml_();
  var dKd_ = _srKdScopeData_(d);   // bản chỉ phòng kinh doanh cho mục 1-2; d gốc giữ cho mục 3 trở đi
  var html = _srZeroDiagA_(d) + _srSecBanner_('1','🏢 Tổng kết cả công ty','doanh thu, số đơn, tỷ lệ chốt toàn công ty · theo Team Sale') + '<div class="kpi-grid" style="margin-bottom:16px">' +
    '<div class="kpi-card"'+_srDrillAttr_('aAll','')+'><div class="kpi-val">'+fmt(d.totalOrders)+'</div><div class="kpi-label">Số lượng đơn</div></div>' +
    '<div class="kpi-card"><div class="kpi-val">'+_srMoney(d.totalCoc)+'</div><div class="kpi-label">Tổng tiền đã cọc/CK (tham khảo)</div></div>' +
    (d.totalGiaTriChenh ? '<div class="kpi-card"><div class="kpi-val">'+_srMoney(d.totalGiaTriChenh)+'</div><div class="kpi-label">Trong đó: chênh lệch đơn đổi</div></div>' : '') +
    '<div class="kpi-card" style="border:1.5px solid #16a34a"'+_srDrillAttr_('aAll','')+'><div class="kpi-val" style="color:#16a34a">'+_srMoney(d.totalGiaTri)+'</div><div class="kpi-label"><b>Tổng đơn (doanh thu, ko ship)</b></div></div>' +
    '<div class="kpi-card"><div class="kpi-val">'+_srMoney(_srCompanyTb_(d.totalGiaTri, d.saleCloseRate, d.totalOrders) || d.trungBinhDon)+'</div><div class="kpi-label">Trung bình đơn (Doanh thu ÷ đơn sale tự lên)</div></div>' +
    _srCloseRateKpiCard_(dKd_) +
    '</div>' +
    '<div style="font-size:11px;color:var(--muted);margin:-10px 0 10px">Tổng đơn = cộng dồn "Tổng giá trị đơn hàng" (không ship) của TỪNG đơn + phần "Giá trị chênh lệch" của riêng các đơn đổi hàng — đây mới là số doanh thu chuẩn để đối chiếu, không phải cột Cọc.</div>' +
    _srNgPosNoteA_(d) +
    '<label style="display:inline-flex;align-items:center;gap:5px;font-size:11.5px;color:var(--muted);margin-bottom:12px;cursor:pointer">'+
      '<input type="checkbox" '+(_srState.showCoc!==false?'checked':'')+' onchange="_srState.showCoc=this.checked;renderSalesReportTab()"> Hiện cột Cọc trong các bảng bên dưới'+
    '</label>';
  // Báo cáo A chia 6 phần như Báo cáo B (Duyên 2026-12-11: "chỉnh báo cáo A cũng xem được như báo cáo B"). Thứ tự: 1 Cả công ty (KPI + Theo Team Sale) · 2 Phòng KD (Theo Sale + Tỷ lệ chốt) · 3 KD 1 / KD 2 · 4 MKT · 5 Page của MKT · 6 Kênh bán.
  if (_srIsAdmin()){
    _SR_COLTH_ROWSFN_['aTeam'] = function(){ return (_srState.dataA && _srState.dataA.byTeamSale) || []; };
    _SR_COLTH_GETTER_['aTeam'] = { name: function(r){ return r.name; } };
    var teamRows = _srApplyColFilters_(d.byTeamSale||[], 'aTeam', _SR_COLTH_GETTER_['aTeam']).filter(function(t){ return !_srState.teamSearch || t.name.toLowerCase().indexOf(_srState.teamSearch.toLowerCase())!==-1; });
    teamRows = _srWithCreatorOrdersTeam_(teamRows, _srCreatorOrdersMap_(d.saleCloseRate), (typeof teams !== 'undefined') ? teams : []);   // TB đơn thống nhất như Báo cáo B
    var teamHtml = '<div class="dash-section-title">Theo Team Sale'+_srViewToggleHtml('aTeamView')+'</div>';
    teamHtml += '<input type="text" placeholder="🔍 Tìm nhanh theo tên team..." value="'+esc(_srState.teamSearch)+'" oninput="_srState.teamSearch=this.value;renderSalesReportTab()" class="sr-input sr-w220">';
    if (_srState.aTeamView === 'table'){
      teamHtml += '<table class="dash-table"><thead><tr>'+_srColTh_('aTeam','name','Team Sale',_SR_COLTH_ROWSFN_['aTeam'],_SR_COLTH_GETTER_['aTeam'].name)+'<th class="r">Số đơn</th>'+_srCocTh()+'<th class="r"><b>Tổng đơn</b></th><th class="r">TB đơn</th></tr></thead><tbody>';
      teamRows.forEach(function(t){
        teamHtml += '<tr'+_srDrillAttr_('aTeam',t.name)+'><td>'+esc(t.name)+'</td><td class="r">'+fmt(t.orders)+'</td>'+_srCocTd(t.coc)+'<td class="r"><b>'+_srMoney(t.giaTri)+'</b></td><td class="r">'+_srMoney(t.trungBinhDon)+'</td></tr>';
      });
      if (!teamRows.length) teamHtml += '<tr><td colspan="'+_srCocColspan(5)+'" class="sr-empty">Chưa có Team nào — vào tab "Quản lý Team" để tạo và thêm thành viên.</td></tr>';
      else {
        var teamTotOrders = teamRows.reduce(function(s,r){ return s+(r.orders||0); },0);
        var teamTotCoc = teamRows.reduce(function(s,r){ return s+(r.coc||0); },0);
        var teamTotGT = teamRows.reduce(function(s,r){ return s+(r.giaTri||0); },0);
        var teamTotCells = ['Tổng', fmt(teamTotOrders)];
        if (_srState.showCoc) teamTotCells.push(_srMoney(teamTotCoc));
        teamTotCells.push(_srMoney(teamTotGT), _srMoney(teamTotOrders?teamTotGT/teamTotOrders:0));
        teamHtml += _srTotalRowHtml_(teamTotCells);
      }
      teamHtml += '</tbody></table>';
    } else {
      teamHtml += _srChartSvg(teamRows, 'name', 'giaTri', _srState.aTeamView, true);
    }
    html += teamHtml;

  }
  html += _srSecBanner_('2','🏬 Tổng kết Phòng Kinh doanh','doanh thu + tỷ lệ chốt từng sale');
  _SR_COLTH_ROWSFN_['aSale'] = function(){ return (_srState.dataA && _srState.dataA.bySale) || []; };
  _SR_COLTH_GETTER_['aSale'] = { name: function(r){ return r.name; } };
  var saleRows = _srApplyColFilters_(_srKdScopeRows_(_srKeepSelectedSales_(d.bySale||[], _srState.sale)), 'aSale', _SR_COLTH_GETTER_['aSale']).filter(function(s){ return !_srState.saleSearch || s.name.toLowerCase().indexOf(_srState.saleSearch.toLowerCase())!==-1; });
  saleRows = _srWithCreatorOrders_(saleRows, _srCreatorOrdersMap_(d.saleCloseRate));   // Số đơn + TB đơn = đơn sale tự lên (đơn chia chỉ để tính doanh thu/tỷ lệ chốt)
  var saleHtml = '<div class="dash-section-title">Theo Sale bán <span class="sr-sub">'+
    (_srState.byCreator ? '(tính trọn vẹn cho người tạo đơn — không chia đều)' : '(Giá trị = phần của sale, đơn chia tính vào doanh thu · Số đơn & TB đơn = đơn sale tự lên)')+
    '</span>'+_srViewToggleHtml('aSaleView')+'</div>';
  saleHtml += '<input type="text" placeholder="🔍 Tìm nhanh theo tên sale..." value="'+esc(_srState.saleSearch)+'" oninput="_srState.saleSearch=this.value;renderSalesReportTab()" class="sr-input sr-w220">';
  if (_srState.aSaleView === 'table'){
    saleHtml += '<table class="dash-table"><thead><tr>'+_srColTh_('aSale','name','Sale',_SR_COLTH_ROWSFN_['aSale'],_SR_COLTH_GETTER_['aSale'].name)+'<th class="r">Số đơn</th>'+_srCocTh()+'<th class="r"><b>Tổng đơn</b></th><th class="r">TB đơn</th></tr></thead><tbody>';
    saleRows.forEach(function(s){
      saleHtml += '<tr'+_srDrillAttr_('aSale',s.name)+'><td>'+esc((typeof _staffShort_==='function'?_staffShort_(s.name):s.name))+'</td><td class="r">'+fmt(s.orders)+'</td>'+_srCocTd(s.coc)+'<td class="r"><b>'+_srMoney(s.giaTri)+'</b></td><td class="r">'+_srMoney(s.trungBinhDon)+'</td></tr>';
    });
    if (!saleRows.length) saleHtml += '<tr><td colspan="'+_srCocColspan(5)+'" class="sr-empty">Không có dữ liệu</td></tr>';
    else {
      var saleTotOrders = saleRows.reduce(function(s,r){ return s+(r.orders||0); },0);
      var saleTotCoc = saleRows.reduce(function(s,r){ return s+(r.coc||0); },0);
      var saleTotGT = saleRows.reduce(function(s,r){ return s+(r.giaTri||0); },0);
      var saleTotCells = ['Tổng', fmt(saleTotOrders)];
      if (_srState.showCoc) saleTotCells.push(_srMoney(saleTotCoc));
      saleTotCells.push(_srMoney(saleTotGT), _srMoney(saleTotOrders?saleTotGT/saleTotOrders:0));
      saleHtml += _srTotalRowHtml_(saleTotCells);
    }
    saleHtml += '</tbody></table>';
  } else {
    saleHtml += _srChartSvg(saleRows, 'name', 'giaTri', _srState.aSaleView, true, 'orders', _srState.byCreator ? null : { ordersLabel: 'Tổng số đơn', ordersTotal: _srDistinctOrdersOf_(d, saleRows), ordersHint: 'Tổng số đơn = số đơn thực (đơn bán chung nhiều sale chỉ tính 1). Số đơn từng người trong bảng vẫn tính đủ cho mỗi người tham gia.' });
  }
  // Tỷ lệ chốt theo Sale — đặt BÊN CẠNH biểu đồ doanh thu theo Sale (2 cột, tự xuống dòng trên màn hẹp)
  // Công thức: Số đơn trong kỳ / Tổng tương tác Pancake trong kỳ (byCS), tính THEO TỪNG SALE
  // riêng lẻ (không gộp nhiều sale vào 1 dòng), và chỉ tính từ ngày có dữ liệu tương tác Pancake
  // trở đi (xem saleCloseRateFrom, bo qua nếu chưa từng nạp báo cáo Pancake ngày nào).
  var saleCloseNote = d.saleCloseRateFrom ? ' — tính từ '+esc(d.saleCloseRateFrom) : '';
  var saleCloseHtml = '<div class="dash-section-title">Tỷ lệ chốt theo Sale <span class="sr-sub">(Số đơn Base ÷ Tổng tương tác Pancake'+saleCloseNote+')</span></div>'+
    (d.saleCloseRateFrom ? _srCloseRateBarHtml_(dKd_.saleCloseRate, _srState.saleSearch, 'tương tác', d.saleCloseRateExcluded) + _srKdNoteHtml_(dKd_) :
      '<div class="sr-empty sr-empty-lg">Chưa nạp báo cáo tương tác Pancake ngày nào — vào tab "📥 Báo cáo Pancake" để nạp trước khi xem tỷ lệ chốt theo Sale.</div>');
  html += '<div class="sr-split">'+
    '<div class="sr-col-lg">'+saleHtml+_srSaleNoFbHtml_(d)+'</div>'+
    '<div class="sr-col-md">'+saleCloseHtml+'</div>'+
    '</div>';

  html += _srSecBanner_('3','🏢 Tổng kết Phòng Kinh doanh · Phòng KD 1 · Phòng KD 2','Phòng KD 1 = Duyên (Team Thủy · văn phòng, offline) · Phòng KD 2 = chị Tâm (Team Huyền · sale online) · doanh thu + tỷ lệ chốt từng người và cả phòng');
  // d.orders của Báo cáo A có dạng KHÁC Báo cáo B (saleBan/bs… không có saleShares/saleThe) → _srOrderShares_ không đọc được; bỏ orders để số đơn lấy từ từng dòng sale (bySale đã chia đều theo sale bán).
  html += _srTeamViewHtml_(Object.assign({}, d, { orders: null }), _srKeepSelectedSales_(d.bySale||[], _srState.sale));
  if (_srIsAdmin()){
  html += _srSecBanner_('4','📣 Tổng kết theo MKT','lấy từ nhóm MKT đã tạo ở tab Team');
    html += '<div class="dash-section-title">Theo MKT'+_srViewToggleHtml('aMktView')+'</div>';
    _SR_COLTH_ROWSFN_['aMkt'] = function(){ return (_srState.dataA && _srState.dataA.byMkt) || []; };
    _SR_COLTH_GETTER_['aMkt'] = { name: function(r){ return r.name; } };
    var mktRowsF = _srApplyColFilters_(d.byMkt||[], 'aMkt', _SR_COLTH_GETTER_['aMkt']);
    if (_srState.aMktView === 'table'){
      html += '<table class="dash-table"><thead><tr>'+_srColTh_('aMkt','name','MKT',_SR_COLTH_ROWSFN_['aMkt'],_SR_COLTH_GETTER_['aMkt'].name)+'<th class="r">Số đơn</th>'+_srCocTh()+'<th class="r"><b>Tổng đơn</b></th><th class="r">TB đơn</th></tr></thead><tbody>';
      mktRowsF.forEach(function(k){
        html += '<tr'+_srDrillAttr_('aMkt',k.name)+'><td>'+esc(k.name)+'</td><td class="r">'+fmt(k.orders)+'</td>'+_srCocTd(k.coc)+'<td class="r"><b>'+_srMoney(k.giaTri)+'</b></td><td class="r">'+_srMoney(k.trungBinhDon)+'</td></tr>';
      });
      if (!mktRowsF.length) html += '<tr><td colspan="'+_srCocColspan(5)+'" class="sr-empty">Chưa có nhóm MKT — vào tab Team → "Nhóm MKT" để tạo.</td></tr>';
      else {
        var mktTotOrders = mktRowsF.reduce(function(s,r){ return s+(r.orders||0); },0);
        var mktTotCoc = mktRowsF.reduce(function(s,r){ return s+(r.coc||0); },0);
        var mktTotGT = mktRowsF.reduce(function(s,r){ return s+(r.giaTri||0); },0);
        var mktTotCells = ['Tổng', fmt(mktTotOrders)];
        if (_srState.showCoc) mktTotCells.push(_srMoney(mktTotCoc));
        mktTotCells.push(_srMoney(mktTotGT), _srMoney(mktTotOrders?mktTotGT/mktTotOrders:0));
        html += _srTotalRowHtml_(mktTotCells);
      }
      html += '</tbody></table>';
    } else {
      html += _srChartSvg(mktRowsF, 'name', 'giaTri', _srState.aMktView, true, 'orders');
    }
  }
  html += _srSecBanner_('5','📄 Tổng kết theo Page của MKT','tỷ lệ chốt từng sale theo từng Page đã nạp báo cáo Pancake');
  if (!(d.saleCloseByPage && d.saleCloseByPage.pages && d.saleCloseByPage.pages.length)) html += '<div class="sr-empty sr-empty-lg">Chưa có Page nào khớp để tính tỷ lệ chốt — nạp báo cáo tương tác ở tab “📥 Báo cáo Pancake” và gắn Page cho nhóm MKT.</div>';
  // Bang Ty le chot theo Sale x TUNG PAGE rieng + cot Tong ca nhan — theo yeu cau Duyen, de
  // moi Sale doi chieu duoc phong do tren tung Page rieng thay vi chi 1 con so gop chung.
  if (d.saleCloseByPage && d.saleCloseByPage.pages && d.saleCloseByPage.pages.length){
    var scbp = d.saleCloseByPage;
    var scbpRows = scbp.rows.filter(function(r){ return !_srState.saleSearch || r.name.toLowerCase().indexOf(_srState.saleSearch.toLowerCase())!==-1; });
    scbpRows.sort(function(a,b){ return b.total.rate - a.total.rate; });
    html += '<div class="dash-section-title" style="margin-top:18px">Tỷ lệ chốt theo Sale — từng Page<span class="sr-sub">'+saleCloseNote+'</span></div>';
    html += _srRateLegendHtml_();
    html += '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Sale</th>'+
      _srPageThHtml_(scbp)+'</tr></thead><tbody>';   // tiêu đề cột: tên Page + tỷ lệ chốt chung của Page
    if (!scbpRows.length){
      html += '<tr><td colspan="'+(scbp.pages.length+2)+'" class="sr-empty">Không có dữ liệu</td></tr>';
    } else {
      var scbpT_ = _srPageTotals_(scbp);   // trung bình từng cột (mọi sale, không phụ thuộc ô tìm tên) để tô màu
      scbpRows.forEach(function(r){ html += _srSaleCloseRowHtml_(r, scbp, scbpT_); });
    }
    html += '</tbody></table></div>';
  }

  if (_srIsAdmin()){
  html += _srSecBanner_('6','🧾 Tổng kết theo Kênh bán','doanh thu + tỷ lệ chốt theo từng kênh');
    _SR_COLTH_ROWSFN_['aKenh'] = function(){ return (_srState.dataA && _srState.dataA.byKenh) || []; };
    _SR_COLTH_GETTER_['aKenh'] = { name: function(r){ return r.name; } };
    var kenhRows = _srApplyColFilters_(d.byKenh||[], 'aKenh', _SR_COLTH_GETTER_['aKenh']).filter(function(k){ return !_srState.kenhSearch || k.name.toLowerCase().indexOf(_srState.kenhSearch.toLowerCase())!==-1; });
    var kenhHtml = '<div class="dash-section-title">Theo Kênh bán'+_srViewToggleHtml('aKenhView')+'</div>';
    kenhHtml += '<input type="text" placeholder="🔍 Tìm nhanh theo tên kênh..." value="'+esc(_srState.kenhSearch)+'" oninput="_srState.kenhSearch=this.value;renderSalesReportTab()" class="sr-input sr-w220">';
    if (_srState.aKenhView === 'table'){
      kenhHtml += '<table class="dash-table"><thead><tr>'+_srColTh_('aKenh','name','Kênh',_SR_COLTH_ROWSFN_['aKenh'],_SR_COLTH_GETTER_['aKenh'].name)+'<th class="r">Số đơn</th>'+_srCocTh()+'<th class="r"><b>Tổng đơn</b></th><th class="r">TB đơn</th></tr></thead><tbody>';
      kenhRows.forEach(function(k){
        kenhHtml += '<tr'+_srDrillAttr_('aKenh',k.name)+'><td>'+esc(k.name)+'</td><td class="r">'+fmt(k.orders)+'</td>'+_srCocTd(k.coc)+'<td class="r"><b>'+_srMoney(k.giaTri)+'</b></td><td class="r">'+_srMoney(k.trungBinhDon)+'</td></tr>';
      });
      if (!kenhRows.length) kenhHtml += '<tr><td colspan="'+_srCocColspan(5)+'" class="sr-empty">Không có dữ liệu</td></tr>';
      else {
        var kenhTotOrders = kenhRows.reduce(function(s,r){ return s+(r.orders||0); },0);
        var kenhTotCoc = kenhRows.reduce(function(s,r){ return s+(r.coc||0); },0);
        var kenhTotGT = kenhRows.reduce(function(s,r){ return s+(r.giaTri||0); },0);
        var kenhTotCells = ['Tổng', fmt(kenhTotOrders)];
        if (_srState.showCoc) kenhTotCells.push(_srMoney(kenhTotCoc));
        kenhTotCells.push(_srMoney(kenhTotGT), _srMoney(kenhTotOrders?kenhTotGT/kenhTotOrders:0));
        kenhHtml += _srTotalRowHtml_(kenhTotCells);
      }
      kenhHtml += '</tbody></table>';
    } else {
      kenhHtml += _srChartSvg(kenhRows, 'name', 'giaTri', _srState.aKenhView, true, 'orders');
    }
    // Tỷ lệ chốt theo Kênh — cũng đặt bên cạnh biểu đồ doanh thu theo Kênh. Công thức: Số đơn
    // bán từ kênh / Tổng tương tác Pancake của (các) Page đã khớp với kênh đó — CHỈ tính được
    // từ ngày có dữ liệu tương tác Pancake trở đi (xem kenhCloseRateFrom), giống hệt cách làm
    // ở "Tỷ lệ chốt theo Sale".
    var kenhCloseNote = d.kenhCloseRateFrom ? ' — tính từ '+esc(d.kenhCloseRateFrom) : '';
    var kenhCloseHtml = '<div class="dash-section-title">Tỷ lệ chốt theo Kênh <span class="sr-sub">(Số đơn Base ÷ Tổng tương tác Pancake'+kenhCloseNote+')</span></div>'+
      (d.kenhCloseRateFrom ? _srCloseRateBarHtml_(d.kenhCloseRate, _srState.kenhSearch, 'tương tác') :
        '<div class="sr-empty sr-empty-lg">Chưa nạp báo cáo tương tác Pancake ngày nào — vào tab "📥 Báo cáo Pancake" để nạp trước khi xem tỷ lệ chốt theo Kênh.</div>');
    html += '<div class="sr-split">'+
      '<div class="sr-col-lg">'+kenhHtml+'</div>'+
      '<div class="sr-col-md">'+kenhCloseHtml+'</div>'+
      '</div>';
  }
  return html;
}

// ═══ BPRD-CFG BEGIN — Báo cáo B › "Báo cáo sản phẩm" (Duyên yêu cầu 2026-10-23) ═══
// Mặc định chỉ hiện TOP 10 sản phẩm bán chạy nhất (trước đây hiện hết) + ẨN cột "Mã sản phẩm"; bấm 👁 để chọn cách hiện:
//   • top N bán chạy nhất (cài N)  • CHỌN SẢN PHẨM CỤ THỂ (tick từng SP)  • tất cả; và bật/tắt cột Mã.
// Ô tìm kiếm tên/mã LUÔN tìm trên TẤT CẢ sản phẩm (không bị giới hạn bởi top / danh sách đã chọn). Cài đặt lưu theo trình duyệt (localStorage 'ome_bprd_cfg' = {mode,n,pick[],showCode}).
// Chỉ đổi cách HIỂN THỊ ở trình duyệt — d.products từ máy chủ (đã sắp theo số lượng giảm dần) và nút xuất Excel (js/13) giữ nguyên, KHÔNG đổi GAS.
var _BPRD_KEY_ = 'ome_bprd_cfg';
function _bprdKey_(p){ return String((p && (p.code || p.name)) || ''); }   // khoá nhận diện 1 SP (mã; thiếu mã thì dùng tên)
function _bprdCfg_(){
  var c = {};
  try { c = JSON.parse(localStorage.getItem(_BPRD_KEY_) || '{}') || {}; } catch(e){ c = {}; }
  var n = parseInt(c.n, 10), seen = {}, pick = [];
  (Array.isArray(c.pick) ? c.pick : []).forEach(function(k){ k = String(k); if (k && !seen[k]){ seen[k] = 1; pick.push(k); } });
  return { mode: (c.mode === 'pick' || c.mode === 'all') ? c.mode : 'top', n: (n >= 1 && n <= 9999) ? n : 10, pick: pick, showCode: c.showCode === true };
}
function _bprdSave_(c){ try { localStorage.setItem(_BPRD_KEY_, JSON.stringify(c)); } catch(e){} }
function _bprdSorted_(products){ return (products || []).slice().sort(function(a,b){ return (b.soLuong||0) - (a.soLuong||0); }); }
function _bprdMatch_(p, q){ return (p.name||'').toLowerCase().indexOf(q) !== -1 || (p.code||'').toLowerCase().indexOf(q) !== -1; }
// Dòng sản phẩm sẽ hiện: đang tìm kiếm → khớp tên/mã trên TOÀN BỘ danh sách; không tìm → theo chế độ (top N / đã chọn / tất cả).
function _bprdRows_(products, cfg, q){
  var all = _bprdSorted_(products);
  q = String(q || '').trim().toLowerCase();
  if (q) return all.filter(function(p){ return _bprdMatch_(p, q); });
  if (cfg.mode === 'all') return all;
  if (cfg.mode === 'pick'){ var set = {}; cfg.pick.forEach(function(k){ set[k] = 1; }); return all.filter(function(p){ return set[_bprdKey_(p)]; }); }
  return all.slice(0, cfg.n);
}
// Khoá các SP khớp ô lọc trong danh sách tick (rỗng = tất cả) — dùng cho nút "Chọn tất cả".
function _bprdPickKeys_(products, q){
  q = String(q || '').trim().toLowerCase();
  return _bprdSorted_(products).filter(function(p){ return !q || _bprdMatch_(p, q); }).map(_bprdKey_);
}
function _bprdBodyHtml_(d){
  var cfg = _bprdCfg_(), all = _bprdAll_(d), q = _srState.productSearch || '';
  var rows = _bprdRows_(all, cfg, q), searching = !!String(q).trim();
  var totalAll = all.reduce(function(s,r){ return s + (r.soLuong||0); }, 0);
  var shown = rows.reduce(function(s,r){ return s + (r.soLuong||0); }, 0);
  var what = cfg.mode === 'pick' ? 'sản phẩm đã chọn' : (cfg.mode === 'all' ? 'sản phẩm' : 'sản phẩm bán chạy nhất');
  var html = '<div style="font-size:11px;color:var(--muted);margin-bottom:6px">' + (searching
    ? 'Tìm trên tất cả ' + fmt(all.length) + ' sản phẩm: ' + fmt(rows.length) + ' khớp'
    : 'Đang hiện ' + fmt(rows.length) + '/' + fmt(all.length) + ' ' + what + ' · tổng số lượng tất cả sản phẩm: ' + fmt(totalAll)) + '</div>';
  if (_srState.bProductView === 'table'){
    var canEx_ = typeof tspCanEdit === 'function' && tspCanEdit(), nCol_ = (cfg.showCode ? 3 : 2) + (canEx_ ? 1 : 0);
    _srState.bprdShown = rows;   // dòng đang hiện (cho nút 🚫 Loại theo chỉ số)
    html += '<table class="dash-table"><thead><tr>' + (cfg.showCode ? '<th>Mã sản phẩm</th>' : '') + '<th>Tên sản phẩm</th><th class="r">Tổng số lượng</th>' + (canEx_ ? '<th style="width:70px"></th>' : '') + '</tr></thead><tbody>';
    rows.forEach(function(p, i){
      html += '<tr'+(typeof _srDrillAttr_==='function' ? _srDrillAttr_('bProd',p.code) : '')+'>' + (cfg.showCode ? '<td style="font-family:monospace;font-size:12px">'+esc(p.code)+'</td>' : '') + '<td>'+esc(p.name)+'</td><td class="r">'+fmt(p.soLuong)+'</td>' + (canEx_ ? '<td><button type="button" class="btn sm" style="padding:2px 7px;font-size:11px" title="Không đưa sản phẩm này vào thống kê" onclick="event.stopPropagation();_bprdExclude_('+i+')">🚫 Loại</button></td>' : '') + '</tr>';
    });
    if (!rows.length) html += '<tr><td colspan="'+nCol_+'" class="sr-empty">' + (!searching && cfg.mode === 'pick' && all.length ? 'Chưa chọn sản phẩm nào (hoặc sản phẩm đã chọn không có trong kỳ này) — bấm 👁 Cài đặt hiển thị để chọn' : 'Không có dữ liệu') + '</td></tr>';
    else html += _srTotalRowHtml_((cfg.showCode ? ['Tổng', '', fmt(shown)] : [searching ? 'Tổng (kết quả tìm)' : 'Tổng (đang hiện)', fmt(shown)]).concat(canEx_ ? [''] : []));
    html += '</tbody></table>';
  } else {
    html += _srChartSvg(rows, 'name', 'soLuong', _srState.bProductView, false);
  }
  return html;
}
function _bprdPickCountText_(d){
  var cfg = _bprdCfg_(), set = {}; cfg.pick.forEach(function(k){ set[k] = 1; });
  var all = _bprdAll_(d), n = all.filter(function(p){ return set[_bprdKey_(p)]; }).length;
  return 'Đã chọn ' + fmt(n) + '/' + fmt(all.length) + ' sản phẩm';
}
function _bprdPanelHtml_(d){
  var cfg = _bprdCfg_(), all = _bprdSorted_(_bprdAll_(d)), total = all.length, lq = String(_srState.bprdListQ || '').trim().toLowerCase();
  function radio(v, labelHtml){ return '<label style="cursor:pointer;display:inline-flex;align-items:center;gap:5px"><input type="radio" name="bprd-mode" '+(cfg.mode===v?'checked ':'')+'onchange="_bprdSetMode_(\''+v+'\')"> '+labelHtml+'</label>'; }
  var sel = {}; cfg.pick.forEach(function(k){ sel[k] = 1; });
  var h = '<div style="border:1px solid var(--border);border-radius:8px;padding:10px 12px;margin:0 0 8px;background:var(--surface2);font-size:12px">' +
    '<div style="display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center">' +
      radio('top', 'Hiện top <input type="number" min="1" max="9999" value="'+cfg.n+'" '+(cfg.mode==='top'?'':'disabled ')+'oninput="_bprdSetN_(this.value)" style="width:72px;padding:3px 6px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-size:12px"> sản phẩm bán chạy nhất') +
      radio('pick', 'Chọn sản phẩm cụ thể') +
      radio('all', 'Hiện tất cả <span style="color:var(--muted)">(' + fmt(total) + ' sản phẩm)</span>') +
    '</div>' +
    '<div style="display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;margin-top:8px">' +
      '<label style="cursor:pointer"><input type="checkbox" '+(cfg.showCode?'checked ':'')+'onchange="_bprdSetShowCode_(this.checked)"> Hiện cột Mã sản phẩm</label>' +
      '<button type="button" class="btn sm" style="padding:3px 9px;font-size:11px" onclick="_bprdReset_()">↺ Mặc định (top 10, ẩn mã)</button>' +
    '</div>';
  if (cfg.mode === 'pick'){
    h += '<div style="margin-top:10px;border-top:1px dashed var(--border);padding-top:8px">' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px 10px;align-items:center;margin-bottom:6px">' +
        '<input type="text" placeholder="🔍 Lọc danh sách theo tên/mã..." value="'+esc(_srState.bprdListQ || '')+'" oninput="_bprdFilterList_(this.value)" style="padding:4px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-size:12px;width:230px">' +
        '<button type="button" class="btn sm" style="padding:3px 9px;font-size:11px" onclick="_bprdPickTopN_()">Chọn top '+cfg.n+'</button>' +
        '<button type="button" class="btn sm" style="padding:3px 9px;font-size:11px" onclick="_bprdPickAll_()">Chọn tất cả'+(lq?' (đang lọc)':'')+'</button>' +
        '<button type="button" class="btn sm" style="padding:3px 9px;font-size:11px" onclick="_bprdPickNone_()">Bỏ chọn hết</button>' +
        '<span id="bprd-pick-count" style="color:var(--muted)">'+_bprdPickCountText_(d)+'</span>' +
      '</div>' +
      '<div id="bprd-pick-list" style="max-height:240px;overflow:auto;border:1px solid var(--border);border-radius:6px;background:var(--surface);padding:4px 8px">';
    all.forEach(function(p){
      var k = _bprdKey_(p), s = ((p.name||'') + ' ' + (p.code||'')).toLowerCase();
      h += '<label data-s="'+esc(s)+'" style="display:'+(lq && s.indexOf(lq) === -1 ? 'none' : 'flex')+';align-items:center;gap:6px;padding:2px 0;cursor:pointer">' +
        '<input type="checkbox" data-k="'+esc(k)+'" '+(sel[k]?'checked ':'')+'onchange="_bprdTogglePick_(this)">' +
        '<span style="flex:1">'+esc(p.name)+(p.code ? ' <span style="color:var(--muted);font-family:monospace;font-size:11px">('+esc(p.code)+')</span>' : '')+'</span>' +
        '<span style="color:var(--muted)">'+fmt(p.soLuong)+'</span></label>';
    });
    if (!all.length) h += '<div style="color:var(--muted);padding:8px 0">Chưa có sản phẩm nào trong kỳ đang xem.</div>';
    h += '</div><div style="margin-top:4px;color:var(--muted);font-size:11px">Danh sách gồm các sản phẩm có bán trong kỳ/bộ lọc đang xem (xếp theo số lượng giảm dần). Sản phẩm đã chọn nhưng kỳ này không bán thì không hiện trong bảng.</div></div>';
  }
  h += '<div style="margin-top:6px;color:var(--muted);font-size:11px">Ô tìm kiếm theo tên/mã luôn tìm trên tất cả sản phẩm, không bị giới hạn. Cài đặt lưu theo trình duyệt này.</div></div>';
  return h;
}
function _bprdEyeBtnHtml_(){
  return '<button type="button" class="btn sm" style="padding:3px 9px;font-size:11px;margin-left:10px;vertical-align:middle" title="Cài số lượng / chọn sản phẩm muốn hiện" onclick="_bprdTogglePanel_()">' +
    (_srState.bprdOpen ? '🙈 Đóng cài đặt' : '👁 Cài đặt hiển thị') + '</button>';
}
function _bprdTogglePanel_(){ _srState.bprdOpen = !_srState.bprdOpen; renderSalesReportTab(); }
// Vẽ lại CHỈ phần bảng/biểu đồ (không vẽ lại cả tab) để ô nhập số / ô tìm kiếm không mất con trỏ khi gõ.
function _bprdRefresh_(){
  var el = document.getElementById('bprd-body');
  if (el) el.innerHTML = _bprdBodyHtml_(_srState.dataB);
}
function _bprdRefreshPanel_(){
  var el = document.getElementById('bprd-cfg');
  if (el) el.innerHTML = _srState.bprdOpen ? _bprdPanelHtml_(_srState.dataB) : '';
}
function _bprdSetMode_(m){
  var c = _bprdCfg_(); c.mode = (m === 'pick' || m === 'all') ? m : 'top'; _bprdSave_(c);
  _bprdRefreshPanel_(); _bprdRefresh_();
}
function _bprdSetN_(v){
  var n = parseInt(v, 10);
  if (!(n >= 1)) return;   // đang xoá/gõ dở → giữ giá trị cũ, chưa lưu
  var c = _bprdCfg_(); c.n = Math.min(n, 9999); _bprdSave_(c); _bprdRefresh_();
}
function _bprdSetShowCode_(on){ var c = _bprdCfg_(); c.showCode = !!on; _bprdSave_(c); _bprdRefresh_(); }
function _bprdUpdatePickUi_(){
  var cnt = document.getElementById('bprd-pick-count'); if (cnt) cnt.textContent = _bprdPickCountText_(_srState.dataB);
}
function _bprdTogglePick_(el){
  var k = el.getAttribute('data-k'), c = _bprdCfg_(), i = c.pick.indexOf(k);
  if (el.checked && i === -1) c.pick.push(k); else if (!el.checked && i !== -1) c.pick.splice(i, 1);
  _bprdSave_(c); _bprdUpdatePickUi_(); _bprdRefresh_();
}
function _bprdSyncChecks_(){
  var set = {}; _bprdCfg_().pick.forEach(function(k){ set[k] = 1; });
  var list = document.querySelectorAll('#bprd-pick-list input[type=checkbox]');
  for (var i = 0; i < list.length; i++) list[i].checked = !!set[list[i].getAttribute('data-k')];
}
function _bprdSetPick_(keys){ var c = _bprdCfg_(); c.pick = keys; _bprdSave_(c); _bprdSyncChecks_(); _bprdUpdatePickUi_(); _bprdRefresh_(); }
function _bprdPickTopN_(){ _bprdSetPick_(_bprdSorted_(_bprdAll_(_srState.dataB)).slice(0, _bprdCfg_().n).map(_bprdKey_)); }
function _bprdPickAll_(){   // gộp thêm các SP đang hiện trong danh sách (đang lọc thì chỉ gộp SP khớp ô lọc), không bỏ các SP đã chọn
  var c = _bprdCfg_(), keys = c.pick.slice();
  _bprdPickKeys_(_bprdAll_(_srState.dataB), _srState.bprdListQ).forEach(function(k){ if (keys.indexOf(k) === -1) keys.push(k); });
  _bprdSetPick_(keys);
}
function _bprdPickNone_(){ _bprdSetPick_([]); }
function _bprdFilterList_(v){
  _srState.bprdListQ = String(v || '');
  var q = _srState.bprdListQ.trim().toLowerCase(), list = document.querySelectorAll('#bprd-pick-list label[data-s]');
  for (var i = 0; i < list.length; i++) list[i].style.display = (!q || (list[i].getAttribute('data-s') || '').indexOf(q) !== -1) ? 'flex' : 'none';
}
function _bprdReset_(){
  try { localStorage.removeItem(_BPRD_KEY_); } catch(e){}
  _srState.bprdListQ = '';
  _bprdRefreshPanel_(); _bprdRefresh_();
}
// ─── LỌC RIÊNG + LOẠI TRỪ cho "Báo cáo sản phẩm" (Duyên 2026-11-21): xem top SP theo NGÀY + TEAM ngay tại đây, loại SP khỏi thống kê ───
// Mặc định ("Theo kỳ của B") = d.products của Báo cáo B, chỉ bỏ SP trong danh sách loại trừ (tspIsExcluded, js/95). Bấm Hôm nay/Hôm qua/chọn ngày/chip Team = lọc RIÊNG:
// lấy từ GAS topProducts (cùng nguồn Pos, bỏ đơn hoàn/huỷ; server tự bỏ SP loại trừ) — KHÔNG phụ thuộc bộ lọc ngày/sale của cả Báo cáo B. Bảng vẫn là _bprdBodyHtml_ nên top N / chọn SP / tìm / cột Mã / biểu đồ dùng như cũ.
// Danh sách loại trừ + chip Team + hàm ghi nằm ở js/95 (dùng chung với tab "🏆 Top sản phẩm bán").
function _bprdAll_(d){
  var st = _srState;
  if (st.bpOwn && st.bpData && st.bpData.rows) return st.bpData.rows.map(function(r){ return { code:r.code, name:r.name, soLuong:r.soLuong, orders:r.orders }; });
  var src = (d && d.products) || [];
  return (typeof tspIsExcluded === 'function') ? src.filter(function(p){ return !tspIsExcluded(p); }) : src;
}
function _bprdYmd_(dt){ var p = function(n){ return (n < 10 ? '0' : '') + n; }; return dt.getFullYear() + '-' + p(dt.getMonth() + 1) + '-' + p(dt.getDate()); }
function _bprdAddDays_(ymd, n){ var m = String(ymd).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? _bprdYmd_(new Date(+m[1], +m[2] - 1, +m[3] + n)) : ymd; }
function _bprdOwnBarHtml_(){
  var st = _srState, on = !!st.bpOwn, teams = (typeof _ts !== 'undefined' && _ts.cfg && _ts.cfg.teams) || [], exN = (typeof tspExclude === 'function') ? tspExclude().length : 0;
  var b = function(label, k, act){ return '<button type="button" class="btn sm" style="padding:3px 9px;font-size:11px;' + (act ? 'background:#0ea5e9;color:#fff;border-color:#0ea5e9' : '') + '" onclick="_bprdOwnSet_(\'' + k + '\')">' + label + '</button>'; };
  var h = '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0">' +
    '<span style="font-size:11px;color:var(--muted)">Top theo:</span>' + b('Kỳ của Báo cáo B', 'b', !on) + b('Hôm nay', 'today', on && st.bpKind === 'today') + b('Hôm qua', 'yday', on && st.bpKind === 'yday') + b('7 ngày', '7d', on && st.bpKind === '7d');
  if (on) h += '<input type="date" class="sr-input" style="width:140px" value="' + esc(st.bpFrom) + '" onchange="_bprdOwnDate_(\'bpFrom\',this.value)"><span style="font-size:11px;color:var(--muted)">→</span><input type="date" class="sr-input" style="width:140px" value="' + esc(st.bpTo) + '" onchange="_bprdOwnDate_(\'bpTo\',this.value)">';
  h += '<button type="button" class="btn sm" style="padding:3px 9px;font-size:11px" onclick="_bprdToggleEx_()">' + (st.bpExOpen ? '▼' : '▶') + ' 🚫 SP loại trừ (' + exN + ')</button></div>';
  if (on){
    h += '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 6px"><span style="font-size:11px;color:var(--muted)">Team:</span>' +
      '<button type="button" class="btn sm" style="padding:3px 9px;font-size:11px;' + (!(st.bpTeams || []).length ? 'background:#0ea5e9;color:#fff;border-color:#0ea5e9' : '') + '" onclick="_bprdOwnTeam_(\'\')">Tất cả</button>' +
      teams.map(function(t){ var a = (st.bpTeams || []).indexOf(t) > -1; return '<button type="button" class="btn sm" style="padding:3px 9px;font-size:11px;' + (a ? 'background:#0ea5e9;color:#fff;border-color:#0ea5e9' : '') + '" onclick="_bprdOwnTeam_(' + JSON.stringify(t).replace(/"/g, '&quot;') + ')">' + esc(t) + '</button>'; }).join('') +
      (st.bpLoading ? '<span style="font-size:11px;color:var(--muted)">Đang tải…</span>' : '') + (st.bpErr ? '<span style="font-size:11px;color:#b91c1c">' + esc(st.bpErr) + '</span>' : '') + '</div>';
    if (st.bpData && !st.bpErr) h += '<div style="font-size:11px;color:var(--muted);margin-bottom:4px">Lọc riêng: ' + esc(st.bpData.dateFrom) + (st.bpData.dateTo !== st.bpData.dateFrom ? ' → ' + esc(st.bpData.dateTo) : '') + ((st.bpTeams || []).length ? ' · Team ' + esc(st.bpTeams.join(', ')) : ' · tất cả team') + ' · ' + fmt(st.bpData.totalOrders) + ' đơn' + (st.bpData.excludedQty ? ' · đã loại ' + fmt(st.bpData.excludedQty) + ' cái' : '') + ' (không phụ thuộc bộ lọc ngày/sale của Báo cáo B)</div>';
  }
  return h;
}
function _bprdRefreshBar_(){
  var el = document.getElementById('bprd-bar'); if (el) el.innerHTML = _bprdOwnBarHtml_();
  var ex = document.getElementById('bprd-ex'); if (ex) ex.innerHTML = (_srState.bpExOpen && typeof tspExcludePanelHtml === 'function') ? tspExcludePanelHtml('b') : '';
}
function _bprdRefreshAll_(){ _bprdRefreshBar_(); _bprdRefreshPanel_(); _bprdRefresh_(); }
async function _bprdOwnLoad_(){
  var st = _srState; if (typeof gsUrl === 'undefined' || !gsUrl) return;
  var my = (st.bpSeq = (st.bpSeq || 0) + 1); st.bpLoading = true; st.bpErr = ''; _bprdRefreshBar_();
  try {
    var tok = ''; try { tok = localStorage.getItem('ome_sess_token') || ''; } catch(e){}
    var url = gsUrl + (gsUrl.indexOf('?') < 0 ? '?' : '&') + 'action=topProducts&dateFrom=' + encodeURIComponent(st.bpFrom) + '&dateTo=' + encodeURIComponent(st.bpTo) + '&team=' + encodeURIComponent((st.bpTeams || []).join(',')) + '&limit=500&token=' + encodeURIComponent(tok);
    var r = await fetch(url, { redirect:'follow' }), d = await r.json();
    if (my !== st.bpSeq) return;   // đã bấm lọc mới hơn → bỏ kết quả cũ
    if (!d || d.ok === false || d.error) st.bpErr = (d && (d.error || d.message)) || 'Không tải được top sản phẩm.'; else st.bpData = d;
  } catch(e){ if (my === st.bpSeq) st.bpErr = 'Lỗi kết nối: ' + (e && e.message || e); }
  if (my === st.bpSeq){ st.bpLoading = false; _bprdRefreshAll_(); }
}
function _bprdOwnSet_(kind){
  var st = _srState, t = _bprdYmd_(new Date());
  if (kind === 'b'){ st.bpOwn = false; st.bpSeq = (st.bpSeq || 0) + 1; st.bpLoading = false; _bprdRefreshAll_(); return; }
  st.bpOwn = true; st.bpKind = kind;
  if (kind === 'today'){ st.bpFrom = t; st.bpTo = t; } else if (kind === 'yday'){ st.bpFrom = _bprdAddDays_(t, -1); st.bpTo = st.bpFrom; } else if (kind === '7d'){ st.bpFrom = _bprdAddDays_(t, -6); st.bpTo = t; }
  if (typeof tspLoadConfig === 'function') tspLoadConfig(_bprdRefreshBar_);
  _bprdOwnLoad_();
}
function _bprdOwnDate_(key, v){
  var st = _srState; if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
  st[key] = v; st.bpKind = 'custom'; if (st.bpFrom > st.bpTo){ if (key === 'bpFrom') st.bpTo = v; else st.bpFrom = v; }
  _bprdOwnLoad_();
}
function _bprdOwnTeam_(name){
  var st = _srState, a = st.bpTeams || (st.bpTeams = []);
  if (name === '') st.bpTeams = []; else { var i = a.indexOf(name); if (i < 0) a.push(name); else a.splice(i, 1); }
  _bprdOwnLoad_();
}
function _bprdToggleEx_(){ _srState.bpExOpen = !_srState.bpExOpen; if (typeof tspLoadConfig === 'function') tspLoadConfig(_bprdRefreshBar_); _bprdRefreshBar_(); }
function _bprdExclude_(i){ var r = (_srState.bprdShown || [])[i]; if (r && typeof tspExcludeSp === 'function') tspExcludeSp(r.code, r.name); }
// js/95 gọi sau mỗi lần lưu loại trừ: đang lọc riêng → tải lại (server áp loại trừ); không thì chỉ vẽ lại (client lọc d.products).
function _bprdOnExcludeChange_(changed){ if (changed && _srState.bpOwn) _bprdOwnLoad_(); else _bprdRefreshAll_(); }
// ═══ BPRD-CFG END ═══

// ── Báo cáo A: mục "Doanh thu theo Sale — loại kênh Facebook" NGAY DƯỚI "Theo Sale bán" (Duyên yêu cầu 2026-10-31). Dữ liệu d.bySaleNoFb / d.noFb do GAS
//    buildSalesReportA_ tính (kênh đúng chữ "Facebook" = kênh mỹ phẩm bị loại; "Facebook Phạm Thu Hiền"… vẫn tính). Chia tiền/đếm đơn giống bảng Theo Sale bán. ──
function _srSaleNoFbHtml_(d){
  var nf = (d && d.noFb) || null, q = String(_srState.saleSearch || '').toLowerCase();
  var kenhTxt = nf && nf.kenh && nf.kenh.length ? nf.kenh.map(function(k){ return '“' + esc(k.charAt(0).toUpperCase() + k.slice(1)) + '”'; }).join(', ') : '“Facebook”';
  var h = '<div class="dash-section-title" style="margin-top:20px">💰 Doanh thu theo Sale <span class="sr-sub">(loại kênh ' + kenhTxt + ' — kênh mỹ phẩm; cách chia như bảng trên)</span>' + _srViewToggleHtml('aSaleNoFbView') + '</div>';
  if (!d || !d.bySaleNoFb || !nf) return h + '<div style="color:var(--muted);font-size:12px;padding:10px 0">Chưa có số liệu mục này — máy chủ (GAS) chưa cập nhật bản mới. Deploy lại GAS rồi bấm Lọc lại.</div>';
  var rows = d.bySaleNoFb.filter(function(r){ return !q || String(r.name || '').toLowerCase().indexOf(q) !== -1; });
  if (_srState.aSaleNoFbView === 'table' || !_srState.aSaleNoFbView){
    h += '<table class="dash-table"><thead><tr><th>Sale</th><th class="r">Số đơn</th><th class="r"><b>Doanh thu</b></th><th class="r">TB đơn</th></tr></thead><tbody>';
    rows.forEach(function(r){ h += '<tr><td>' + esc((typeof _staffShort_==='function'?_staffShort_(r.name):r.name)) + '</td><td class="r">' + fmt(r.orders) + '</td><td class="r"><b>' + _srMoney(r.giaTri) + '</b></td><td class="r">' + _srMoney(r.trungBinhDon) + '</td></tr>'; });
    if (!rows.length) h += '<tr><td colspan="4" class="sr-empty">Không có dữ liệu</td></tr>';
    else { var o = rows.reduce(function(a, r){ return a + (r.orders || 0); }, 0), g = rows.reduce(function(a, r){ return a + (r.giaTri || 0); }, 0); h += _srTotalRowHtml_(['Tổng', fmt(o), _srMoney(g), _srMoney(o ? Math.round(g / o) : 0)]); }
    h += '</tbody></table>';
  } else {
    h += _srChartSvg(rows, 'name', 'giaTri', _srState.aSaleNoFbView, true, 'orders', { ordersLabel: 'Tổng số đơn (không gồm kênh Facebook)', ordersTotal: _srDistinctOrdersOf_(d, rows) });
  }
  h += '<div style="font-size:11px;color:var(--muted);margin-top:6px">Đã loại khỏi mục này: <b>' + fmt(nf.excludedOrders || 0) + ' đơn</b>, <b>' + _srMoney(nf.excludedRevenue || 0) + '</b> của kênh ' + kenhTxt + ' (chỉ kênh đúng tên này; kênh khác có chữ Facebook như “Facebook Phạm Thu Hiền” vẫn được tính). Còn lại: ' + fmt(nf.keptOrders || 0) + ' đơn, ' + _srMoney(nf.keptRevenue || 0) + '.</div>';
  return h;
}
// Ghi chú "đã trừ hoàn/hủy tháng trước" ở đầu Báo cáo B (d.posAdjust do GAS trả khi xem đúng 1 tháng lịch). Không có posAdjust (xem khoảng ngày tuỳ ý) → không hiện gì.
// Duyên 2026-11-05: Báo cáo B LUÔN hiện FULL doanh thu chuẩn của tháng (thẻ Tổng giá trị + bảng Theo Sale KHÔNG bị trừ). Cuối tháng (xem đúng 1 tháng lịch + đã chốt tháng trước)
// mới có THÊM khối riêng "Chốt tháng — trừ hoàn/hủy tháng trước" ngay dưới bảng Theo Sale (_srPosAdjustBlockHtml_). Vì khối đó tự giải thích nên đã bỏ banner xanh cũ ở đầu trang.
function _srPosAdjustBannerHtml_(a){
  if (!a || a.applied) return '';
  return '<div style="background:#f9fafb;border:1px solid var(--border);border-radius:6px;padding:6px 10px;margin-bottom:10px;font-size:11.5px;color:var(--muted)">🔓 '+esc(a.reason||'Chưa có báo cáo đơn hoàn/hủy tháng trước.')+'</div>';
}
// Khối "📋 Đơn hoàn/hủy tháng trước" (Duyên chốt 2026-11-06): chỉ có khi d.posAdjust.applied (xem đúng 1 tháng lịch + ĐÃ CHỐT tháng trước). CHỈ LIỆT KÊ các đơn tháng trước đang hoàn/hủy
// (d.posAdjust.refund từ GAS `_posRefundOrders_`) — KHÔNG trừ vào doanh thu chuẩn ở trên và KHÔNG có cột "sau trừ". Sale chỉ thấy đơn của mình (GAS lọc theo thẻ). Ô tìm nhanh Sale lọc cả khối này.
function _srPosAdjustBlockHtml_(a){
  if (!a || !a.applied || !a.refund) return '';
  var rf = a.refund, q = String(_srState.bSaleSearch || '').toLowerCase(), N = 200;
  var all = rf.orders || [];
  var orders = all.filter(function(o){ return !q || (o.sales || []).some(function(n){ return String(n).toLowerCase().indexOf(q) !== -1; }) || String(o.theSale || '').toLowerCase().indexOf(q) !== -1; });
  var by = {};   // theo Sale: đơn nhiều Sale trên thẻ → chia đều giá trị (cùng cách B chia đơn nhiều thẻ)
  orders.forEach(function(o){
    var ns = (o.sales && o.sales.length) ? o.sales : ['(thẻ không có tên Sale)'], part = (Number(o.giaTri) || 0) / ns.length;
    ns.forEach(function(n){ var e = by[n] || (by[n] = { name: n, so: 0, gt: 0 }); e.so++; e.gt += part; });
  });
  var sales = Object.keys(by).map(function(k){ return by[k]; }).sort(function(x, y){ return (y.gt - x.gt) || (x.name < y.name ? -1 : 1); });
  var tongGt = orders.reduce(function(s, o){ return s + (Number(o.giaTri) || 0); }, 0);
  // Gọn như các khối khác (Duyên 2026-11-06 đã bỏ ghi chú thừa): CHỈ 1 dòng tiêu đề — số đơn · tổng giá trị (· phát sinh sau chốt nếu có); không hộp giải thích.
  var cnt = q ? orders.length : rf.soDon, tot = q ? tongGt : rf.tongGiaTri;
  var h = '<div class="dash-section-title" style="margin-top:18px">📋 Đơn hoàn/hủy tháng '+esc(a.prevMonth)+' <span class="sr-sub sr-keep">· '+(cnt ? '<b>'+fmt(cnt)+'</b> đơn · <b style="color:#dc2626">'+_srMoney(tot)+'</b>' : 'không có đơn')+
    (a.totalDeduction && cnt ? ' · phát sinh sau chốt '+_srMoney(a.totalDeduction) : '')+(rf.truncated ? ' · chỉ tải 3.000 đơn đầu' : '')+'</span></div>';
  if (!orders.length) return h;
  h += '<table class="dash-table"><thead><tr><th>Sale</th><th class="r">Số đơn hoàn/hủy</th><th class="r">Giá trị (đơn nhiều Sale chia đều)</th></tr></thead><tbody>';
  sales.forEach(function(r){ h += '<tr><td>'+esc((typeof _staffShort_==='function'?_staffShort_(r.name):r.name))+'</td><td class="r">'+fmt(r.so)+'</td><td class="r">'+_srMoney(r.gt)+'</td></tr>'; });
  h += _srTotalRowHtml_(['Tổng (đơn không trùng)', fmt(orders.length), _srMoney(tongGt)]) + '</tbody></table>';
  h += '<div style="overflow-x:auto;margin-top:10px"><table class="dash-table"><thead><tr><th>Ngày đơn</th><th class="r">Dòng Pos</th><th>Nguồn</th><th>Sale (thẻ)</th><th class="r">Giá trị</th><th>Trạng thái</th><th>Khách</th><th>SĐT</th></tr></thead><tbody>';
  orders.slice(0, N).forEach(function(o){
    h += '<tr><td style="white-space:nowrap">'+esc(o.ngay)+'</td><td class="r">'+esc(o.posRow)+'</td><td>'+esc(o.nguonDon)+'</td><td>'+esc(o.theSale)+'</td><td class="r">'+_srMoney(o.giaTri)+'</td><td>'+esc(o.trangThai)+'</td><td>'+esc(o.khachHang)+'</td><td>'+esc(o.soDienThoai)+'</td></tr>';
  });
  h += '</tbody></table></div>';
  if (orders.length > N) h += '<div style="font-size:11px;color:var(--muted);margin-top:4px">Chỉ hiện '+N+'/'+fmt(orders.length)+' đơn đầu — tải file Excel đối soát để xem đủ.</div>';
  return h;
}
// Thẻ KPI Báo cáo B khi có lọc Sale = tổng phần các sale được chọn (cùng nguồn với bảng Theo Sale). Hàm THUẦN: tools/test-b-kpi-sale-filter.js.
function _srBKpiForSaleFilter_(d, mergedRows, sel, byCreator, storeExtra){   // storeExtra (TUỲ CHỌN): tiền chia quầy đã cộng vào các dòng Sale — không lọc Sale thì cộng thêm vào tổng Pos (trước đây thẻ KPI bỏ sót)
  var base = { orders: d.totalOrders || 0, giaTri: (d.totalGiaTri || 0) + (Number(storeExtra) || 0), cod: d.totalCod || 0 };
  if (!sel || !sel.length || byCreator) return base;
  var rows = _srKeepSelectedSales_(mergedRows || [], sel);
  if (!rows.length) return base;
  return { orders: base.orders, giaTri: rows.reduce(function(a, r){ return a + (r.giaTri || 0); }, 0), cod: rows.reduce(function(a, r){ return a + (r.cod || 0); }, 0) };
}
// Ô "Chia quầy" GỌN trên thanh Báo cáo, cạnh ô Tra khách (Duyên 2026-12-04: bỏ khung ghi chú, chỉ cần 1 ô dò SĐT bé + số doanh thu chia quầy).
// Chỉ hiện ở Báo cáo B khi đã tích "Chia quầy". Chưa cộng được (đang lọc Nguồn…/tải lỗi) thì hiện "—" (KHÔNG hiện 0₫ gây hiểu nhầm), lý do nằm ở tooltip.
function _srStPh_(r){ return (typeof _srStorePhonesText_ === 'function') ? _srStorePhonesText_(r) : String((r && r.phone) || ''); }   // hiển thị đủ SĐT khi ô ghi 2 số (hàm gốc ở js/63)
function _srChiaQuayTra_(){
  var el = document.getElementById('sr-cq-tra-in'), out = document.getElementById('sr-cq-tra-out'); if (!el || !out) return;
  if (!String(el.value || '').trim()){ out.style.display = 'none'; out.innerHTML = ''; return; }
  out.style.display = 'block';
  if (!_srState.dataBStore){ out.innerHTML = '<span style="color:#b91c1c">Chưa có dữ liệu đơn chia quầy (không tải được hoặc đang lọc Nguồn/Marketer/…) nên chưa dò được.</span>'; return; }
  var res = _srChiaQuayTraSdt_(_srState.dataBStore, el.value, _srState.dateFrom, _srState.dateTo);
  out.innerHTML = res.length ? res.map(function(r){ return '<div style=\"margin-top:6px\"><b>SĐT …'+esc(r.phone)+'</b><br>'+r.lines.map(esc).join('<br>').replace(/ /g,' ')+'</div>'; }).join('') : '<i>SĐT chưa đủ số.</i>';
}
function _srChiaQuayInfo_(){
  var st = _srState;
  if (st.sub !== 'B' || st.bView === 'pure' || !st.bChiaQuay) return null;
  if (st.loading) return { text: '…', tip: 'Đang tải' };
  if (typeof _srStoreForBOk_ === 'function' && !_srStoreForBOk_()) return { text: '—', tip: 'Chưa cộng: đang lọc Nguồn / Marketer / Sản phẩm / Tình trạng CS / KH / Zalo / Nick' };
  if (!st.dataBStore) return { text: '—', tip: 'Không tải được đơn chia quầy — bấm Lọc lại' };
  var m = _srMergeStoreIntoBySale_((st.dataB && st.dataB.bySale) || [], st.dataBStore);
  return { text: _srMoney((m && m.storeTotal) || 0), tip: 'Doanh thu chia quầy trong kỳ' };
}
function _srChiaQuayBarSync_(){
  var qs = document.getElementById('rpt-qs-input'), box = document.getElementById('rpt-cq');
  var mode = document.getElementById('rpt-mode-sel');
  var info = (qs && (!mode || mode.value === 'salesreport')) ? _srChiaQuayInfo_() : null;
  if (!info){ if (box) box.style.display = 'none'; return; }
  if (!box){   // tạo 1 lần, các lần sau chỉ cập nhật số → không mất SĐT đang gõ
    box = document.createElement('div'); box.id = 'rpt-cq';
    box.innerHTML = '<input id="sr-cq-tra-in" type="search" inputmode="tel" placeholder="🔎 Dò SĐT quầy" title="Gõ SĐT rồi Enter" autocomplete="off" onkeydown="if(event.key===\'Enter\')_srChiaQuayTra_()" oninput="if(!this.value)_srChiaQuayTra_()">'
      + '<span id="rpt-cq-money"></span><div id="sr-cq-tra-out" style="display:none"></div>';
    qs.parentNode.insertBefore(box, qs.nextSibling);
  }
  box.style.display = '';
  var money = document.getElementById('rpt-cq-money');
  money.innerHTML = 'Chia quầy: <b>' + esc(info.text) + '</b>'; money.title = info.tip;
}
// ── Báo cáo B: ô "👥 Xem theo team" (Duyên 2026-12-04) — 2 biểu đồ tròn Team Thủy (Văn phòng/offline) + Team Huyền (Online) và Tỷ lệ chốt tách 2 team (chỉ số từng người + chỉ số cả team) ──
// Team lấy từ tab "Quản lý Team" (biến global `teams`): team nào có TÊN chứa "KD 1" / "KD 2" (không phân biệt dấu/hoa thường; xem _SR_TEAMVIEW_DEFS_); Duyên tự cài thành viên. Hàm THUẦN: tools/test-b-team-view.js.
// Duyên 2026-12-10 (chốt, kèm ảnh Quản lý Team CS): Phòng KD CHUNG (Duyên + Tâm) gồm 2 phòng nhỏ — PHÒNG KD 1 = Duyên = TEAM THỦY (sale VĂN PHÒNG / offline) · PHÒNG KD 2 = chị Tâm = TEAM HUYỀN (đội sale ONLINE, Huyền lead).
// Bố cục y như trước đây Team Thủy / Team Huyền: 1 Cả công ty → 2 Phòng KD chung → 3 Phòng KD 1 | Phòng KD 2 (2 biểu đồ tròn + tỷ lệ chốt từng người và cả phòng).
// Tìm team (tab Quản lý Team) theo `key` rồi tới `alts` (đã bỏ dấu/hoa thường): tên chứa "KD 1" (vd "Phòng KD 1") là Phòng KD 1; chưa kịp đổi tên thì team CŨ tên có "Thủy" (văn phòng/offline) vẫn được nhận là KD 1
// và team CŨ tên có "Huyền" (online) là KD 2 — KHÔNG nhận chéo (Team Thủy không thành KD 2, Team Huyền không thành KD 1). Lead hiển thị lấy từ leader của team trong Quản lý Team — xem _srDefSub_.
var _SR_TEAMVIEW_DEFS_ = [
  { key: 'kd 1', alts: ['kd1', 'kinh doanh 1', 'thuy'],  label: 'Phòng KD 1', sub: 'Duyên · văn phòng (offline)', color: '#9333ea' },
  { key: 'kd 2', alts: ['kd2', 'kinh doanh 2', 'huyen'], label: 'Phòng KD 2', sub: 'chị Tâm · sale online',            color: '#0e7490' }
];
// Dòng phụ cạnh tên phòng: mô tả cố định (def.sub) + tên team THẬT trong Quản lý Team (nếu khác nhãn, vd "Team Thủy") + "Lead <leader>" nếu đã đặt leader.
function _srDefSub_(def, t){
  var p = [], b = String((def && def.sub) || ''), nm = t && String(t.name || '').trim(), ld = t && String(t.leader || '').trim();
  if (b) p.push(b);
  if (nm && def && _srTeamFold_(nm) !== _srTeamFold_(def.label)) p.push(nm);
  if (ld) p.push('Lead ' + (typeof _staffShort_==='function'?_staffShort_(ld):ld));
  return p.join(' · ');
}
function _srDefHead_(def, t, mb){
  var sub = _srDefSub_(def, t);
  return '<div style="font-weight:700;font-size:14px;color:' + def.color + ';margin-bottom:' + (mb == null ? 6 : mb) + 'px">' + esc(def.label) + (sub ? ' <span style="font-weight:400;font-size:11.5px;color:var(--muted)">· ' + esc(sub) + '</span>' : '') + '</div>';
}
// Đặt/bỏ tiền tố "Phòng KD n · " cho tên team (panel "Cài đặt Phòng Kinh doanh" ở Quản lý Team). n=0 → chỉ bỏ tiền tố. Tên gốc (vd "Team Thủy") giữ nguyên phía sau.
function _srKdRename_(name, n){
  var base = String(name == null ? '' : name).replace(/^\s*ph\S*\s+kd\s*[12]\s*[·\-–:|]?\s*/i, '').trim();
  if (!n) return base;
  return 'Phòng KD ' + n + (base ? ' · ' + base : '');
}
function _srTeamFold_(x){ return String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').replace(/\s+/g, ' ').trim().toLowerCase(); }
// key: chuỗi, hoặc 1 phần tử _SR_TEAMVIEW_DEFS_ (thử key rồi lần lượt alts — khoá nào khớp trước thắng)
function _srTeamFind_(teamsArr, key){
  var keys = (key && typeof key === 'object') ? [key.key].concat(key.alts || []) : [key];
  for (var i = 0; i < keys.length; i++){
    var k = _srTeamFold_(keys[i]);
    var plain = !/\d/.test(k);   // alt không có số (vd "thuy", "huyen"): KHÔNG nhận team đã ghi rõ phòng khác ("Phòng KD 2 · Team Thủy" không được tính KD 1)
    var t = (teamsArr || []).filter(function(x){ var f = x && _srTeamFold_(x.name); return x && f.indexOf(k) !== -1 && !(plain && /\bkd ?[12]\b|kinh doanh [12]/.test(f)); })[0];
    if (t) return t;
  }
  return null;
}
// Tên (đã bỏ dấu) của mọi thành viên + leader, kèm mọi tên/thẻ cùng người (_personAliases nếu có)
function _srTeamNameSet_(t){
  var ok = {};
  if (!t) return ok;
  [t.leader].concat(t.members || []).filter(Boolean).forEach(function(n){
    ok[_srTeamFold_(n)] = 1;
    ((typeof _personAliases === 'function' ? _personAliases(n) : []) || []).forEach(function(a){ ok[_srTeamFold_(a)] = 1; });
  });
  return ok;
}
function _srTeamPick_(rows, set){ return (rows || []).filter(function(r){ return r && set[_srTeamFold_(r.name)]; }); }
// saleRows: dòng "Theo Sale" của B (đã gồm chia quầy nếu tích) · closeRows: d.saleCloseRate · trả mảng 2 phần tử theo _SR_TEAMVIEW_DEFS_
// Số đơn THỰC (không trùng) của 1 nhóm dòng sale: đơn bán chung nhiều người chỉ đếm 1 lần. Không có d.orders → null (caller rơi về cộng số đơn từng người).
function _srDistinctOrdersOf_(d, rows){
  if (!d || !d.orders || !d.orders.length || typeof _srOrderShares_ !== 'function' || !rows) return null;
  var set = {}; rows.forEach(function(r){ set[_srTeamFold_(r.name)] = 1; });
  var n = 0;
  d.orders.forEach(function(o){ var sh = _srOrderShares_(o, 'adj'); for (var i = 0; i < sh.length; i++){ if (set[_srTeamFold_(sh[i].name)]){ n++; break; } } });
  return n;
}
function _srTeamViewData_(teamsArr, saleRows, closeRows, dOrders){
  return _SR_TEAMVIEW_DEFS_.map(function(def){
    var t = _srTeamFind_(teamsArr, def), set = _srTeamNameSet_(t);
    var sRows = t ? _srTeamPick_(saleRows, set) : [], cRows = t ? _srTeamPick_(closeRows, set).filter(function(r){ return Number(r.held) > 0 || Number(r.closed) > 0 || Number(r.closedReal) > 0; }) : [];
    var orders = sRows.reduce(function(a, r){ return a + (Number(r.orders) || 0); }, 0), giaTri = sRows.reduce(function(a, r){ return a + (Number(r.giaTri) || 0); }, 0);
    var dOrd = dOrders ? _srDistinctOrdersOf_(dOrders, sRows) : null; if (dOrd != null) orders = dOrd;   // số đơn thực (không trùng), chỉ khi caller truyền d
    var closed = _srRealClosed_(cRows), held = cRows.reduce(function(a, r){ return a + (Number(r.held) || 0); }, 0);
    if (cRows.length && cRows.every(function(r){ return r.closedReal !== undefined && r.closedReal !== null; })) orders = closed;   // Số đơn của team = đơn thực theo NGƯỜI TẠO (Duyên 2026-12-14)
    return { def: def, team: t, saleRows: sRows, closeRows: cRows, orders: orders, giaTri: giaTri, tb: orders ? Math.round(giaTri / orders) : 0,
      closed: closed, held: held, rate: held ? Math.round(closed / held * 1000) / 10 : 0 };
  });
}
// Duyên 2026-12-10 (chốt "3 thẻ xếp dọc: chung → KD 1 → KD 2, như ảnh"): thẻ "Phòng KD chung" = GỘP thành viên của các phòng KD tìm thấy (Duyên + Tâm).
// Người nằm ở 2 phòng chỉ tính 1 lần; SỐ ĐƠN đếm không trùng (đơn bán chung nhiều người chỉ 1 đơn) từ d.orders nếu có — cùng cách đếm với dải KPI mục 2 (_srKdKpiHtml_); không có d.orders → cộng số đơn từng người.
// Tỷ lệ chốt chung = Σ đơn ÷ Σ tương tác của những người đã khử trùng (không phải TB các tỷ lệ). Không tìm thấy phòng nào → team=null (báo hướng dẫn).
var _SR_TEAMVIEW_COMMON_ = { key: 'chung', label: 'Phòng Kinh doanh', sub: '', color: '#6d28d9' };
function _srTeamCommonData_(data, d){
  var found = (data || []).filter(function(x){ return x && x.team; });
  var dedupe = function(key){
    var seen = {}, out = [];
    found.forEach(function(x){ (x[key] || []).forEach(function(r){ var k = _srTeamFold_(r.name); if (!seen[k]){ seen[k] = 1; out.push(r); } }); });
    return out;
  };
  var sRows = dedupe('saleRows').sort(function(a, b){ return (Number(b.giaTri) || 0) - (Number(a.giaTri) || 0); }), cRows = dedupe('closeRows');
  var giaTri = sRows.reduce(function(a, r){ return a + (Number(r.giaTri) || 0); }, 0), orders = sRows.reduce(function(a, r){ return a + (Number(r.orders) || 0); }, 0);
  if (d && d.orders && d.orders.length && typeof _srOrderShares_ === 'function'){
    var set = {}; sRows.forEach(function(r){ set[_srTeamFold_(r.name)] = 1; });
    orders = 0;
    d.orders.forEach(function(o){ var sh = _srOrderShares_(o, 'adj'); for (var i = 0; i < sh.length; i++){ if (set[_srTeamFold_(sh[i].name)]){ orders++; break; } } });
  }
  var closed = _srRealClosed_(cRows), held = cRows.reduce(function(a, r){ return a + (Number(r.held) || 0); }, 0);
  if (cRows.length && cRows.every(function(r){ return r.closedReal !== undefined && r.closedReal !== null; })) orders = closed;   // đơn thực theo NGƯỜI TẠO
  return { def: _SR_TEAMVIEW_COMMON_, team: found.length ? { name: _SR_TEAMVIEW_COMMON_.label, leader: '', members: [] } : null,
    saleRows: sRows, closeRows: cRows, orders: orders, giaTri: giaTri, tb: orders ? Math.round(giaTri / orders) : 0,
    closed: closed, held: held, rate: held ? Math.round(closed / held * 1000) / 10 : 0 };
}
// Duyên 2026-12-10 (chốt: "báo cáo phòng kinh doanh Duyên Tâm (KD1 KD2) chỉ tính trong các bạn nhân viên thuộc 2 team này"): MỤC 2 của Báo cáo B (KPI Phòng KD chung + bảng Theo Sale)
// chỉ lấy người là THÀNH VIÊN (hoặc leader) của team KD 1 + KD 2 trong Quản lý Team — KHÔNG còn lấy theo phân loại Online/Văn phòng/Thử việc như mục A. Mỗi người 1 lần (ở cả 2 team vẫn 1 dòng).
// Doanh thu của họ gồm cả đơn mã NG (kênh nguồn): đơn NG chưa có trên Base tính theo Thẻ Pos, có trên Base thì chia theo sale Base — đã nằm sẵn trong dòng bySale nên không cần cộng thêm.
// Chưa tìm thấy team KD 1/KD 2 nào trong Quản lý Team → rơi về phạm vi cũ _srKdScopeRows_ (không ra trống).
function _srKdTeamScopeRows_(rows){
  var data = (typeof teams !== 'undefined' && teams) ? _srTeamViewData_(teams, rows || [], null).filter(function(x){ return x && x.team; }) : [];
  if (!data.length) return _srKdScopeRows_(rows);
  var seen = {}, out = [];
  data.forEach(function(x){ (x.saleRows || []).forEach(function(r){ var k = _srTeamFold_(r.name); if (!seen[k]){ seen[k] = 1; out.push(r); } }); });
  return out;
}
function _srKdTeamScopeData_(d){
  var c = _srKdScopeData_(d);
  if (!c) return c;
  var all = d.saleCloseRate || [];
  var data = (typeof teams !== 'undefined' && teams) ? _srTeamViewData_(teams, all, null).filter(function(x){ return x && x.team; }) : [];
  if (!data.length) return c;
  var keep = {}, out = [];
  data.forEach(function(x){ (x.saleRows || []).forEach(function(r){ keep[_srTeamFold_(r.name)] = 1; }); });
  out = all.filter(function(r){ return keep[_srTeamFold_(r.name)]; });
  c.saleCloseRate = out;
  c.kdHidden = all.filter(function(r){ return !keep[_srTeamFold_(r.name)] && (Number(r.held) > 0 || Number(r.closed) > 0); }).map(function(r){ return r.name; });
  return c;
}
// 1 ô duy nhất thể hiện các mốc màu tỷ lệ chốt cho cả khối phòng KD (Duyên 2026-12-11); admin sửa mốc ngay tại đây.
function _srTeamLegendHtml_(){
  var lv = CLOSE_RATE_THRESHOLDS.levels, isAdmin = currentUser.role === 'admin';
  var edit = isAdmin ? ' &nbsp;<a href="javascript:void(0)" onclick="_srToggleCloseRateEdit(this)" style="font-size:11px;color:var(--muted);text-decoration:underline">✎ sửa mốc</a>' : '';
  return '<div style="display:inline-block;margin:2px 0 10px;padding:6px 14px;border:1.5px solid var(--border);border-radius:8px;background:var(--surface);font-size:12px">Mốc tỷ lệ chốt: &nbsp;'+_srCrLegendHtml_(lv)+edit+'</div>'+
    (isAdmin ? _srCrFormHtml_(lv) : '');
}
function _srTeamViewHtml_(d, saleRows){
  var data = _srTeamViewData_(teams, saleRows, d && d.saleCloseRate, d), hasRate = !!(d && d.saleCloseRateFrom);
  data = [_srTeamCommonData_(data, d)].concat(data);   // thứ tự thẻ: Phòng KD chung → Phòng KD 1 → Phòng KD 2
  var grid = 'display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px;align-items:start';
  var head = function(x, mb){ return _srDefHead_(x.def, x.team, mb); };
  var miss = function(x){
    if (x.def.key === 'chung') return '<div class="sr-empty sr-empty-lg">Chưa có Phòng KD 1 / Phòng KD 2 nào trong tab <b>Quản lý Team</b> nên chưa có số liệu chung — xem hướng dẫn ở hai thẻ bên dưới.</div>';
    return '<div class="sr-empty sr-empty-lg">Chưa có team nào tên “'+esc(x.def.label)+'” trong tab <b>Quản lý Team</b> — tạo team (đặt tên có chữ “'+esc(x.def.label.replace('Phòng ', ''))+'”, vd “'+esc(x.def.label)+'”), đặt leader và thêm thành viên, báo cáo sẽ tự hiện.</div>';
  };
  var noRateMsg = '<div class="sr-empty sr-empty-lg">Chưa nạp báo cáo tương tác Pancake ngày nào — vào tab “📥 Báo cáo Pancake” để nạp trước.</div>';
  var quick = !!_srState.bTeamQuick;
  var toggle = '<label style="display:inline-flex;align-items:center;gap:5px;margin-left:14px;padding:4px 10px;border:1.5px solid var(--border);border-radius:8px;background:var(--surface);cursor:pointer;font-size:13px;font-weight:600;vertical-align:middle" title="Tích: chia đôi màn hình — bên trái biểu đồ tròn doanh thu, bên phải biểu đồ cột tỷ lệ chốt, mỗi team một hàng"><input type="checkbox" id="sr-b-teamquick"'+(quick?' checked':'')+' onchange="_srTeamQuickToggle_(this.checked)"> ⚡ Xem nhanh</label>';
  // Mảnh dùng chung cho 2 chế độ: dòng chỉ số doanh thu · biểu đồ tròn · ô "Cả team" · biểu đồ cột tỷ lệ chốt
  var kpiHtml = function(x, mb){
    return '<div style="display:flex;gap:18px;flex-wrap:wrap;font-size:12px;color:var(--muted);margin-bottom:'+mb+'px">'+
      '<span>Doanh thu: <b style="color:var(--green)">'+_srMoney(x.giaTri)+'</b></span><span>Số đơn: <b style="color:var(--text)">'+fmt(x.orders)+'</b></span><span>TB đơn: <b style="color:var(--text)">'+_srMoney(x.tb)+'</b></span></div>';
  };
  var pillHtml = function(x, mb){
    return '<div style="display:inline-block;margin-bottom:'+mb+'px;padding:6px 12px;border-radius:8px;border:1.5px solid '+x.def.color+';font-size:12px">Tỷ lệ chốt TB: <b style="font-size:15px;color:'+x.def.color+'">'+x.rate+'%</b> <span style="color:var(--muted)">('+fmt(x.closed)+' đơn ÷ '+fmt(x.held)+' tương tác)</span></div>';
  };
  var pieCell = function(x){
    if (!x.team) return '<div>'+head(x)+miss(x)+'</div>';
    return '<div>'+head(x)+kpiHtml(x, 8)+_srChartSvg(x.saleRows, 'name', 'giaTri', 'pie', true, 'orders', { ordersTotal: x.orders })+'</div>';
  };
  var rateCell = function(x){
    if (!x.team) return '<div>'+head(x)+miss(x)+'</div>';
    if (!hasRate) return '<div>'+head(x)+noRateMsg+'</div>';
    return '<div>'+head(x)+pillHtml(x, 8)+_srCloseRateBarHtml_(x.closeRows, '', 'tương tác', null, { noHead: true })+'</div>';
  };
  // ⚡ Xem nhanh (Duyên 2026-12-06 "nhìn cân đối"): MỖI TEAM = 1 THẺ có thanh tiêu đề chung (tên team + doanh thu/số đơn/TB đơn/Cả team) rồi 2 CỘT BẰNG NHAU bên dưới
  // — trước đây tên team lặp ở cả 2 cột, 2 cột bắt đầu lệch dòng, biểu đồ tròn (thấp ~270px) dính trên cùng còn bảng tỷ lệ chốt cao ~350px nên trống hẳn nửa dưới bên trái.
  // Nay biểu đồ tròn + chú thích được CĂN GIỮA theo chiều dọc so với bảng bên phải, cả 2 cột có nhãn nhỏ cùng kiểu.
  var cardStyle = function(x){ return 'border:1px solid var(--border);border-left:5px solid '+x.def.color+';border-radius:10px;padding:12px 16px 8px;margin-bottom:14px;background:var(--surface)'; };
  var capStyle = 'font-size:11px;font-weight:700;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px';
  var quickRow = function(x){
    if (!x.team) return '<div class="sr-teamquick-row" style="'+cardStyle(x)+'">'+head(x)+miss(x)+'</div>';
    var top = '<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 20px;margin-bottom:8px">'+
      head(x, 0)+'<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 18px">'+kpiHtml(x, 0)+(hasRate ? pillHtml(x, 0) : '')+'</div></div>';
    // Nhãn nằm trên cùng của MỖI cột (cùng dòng); phần biểu đồ chiếm hết chiều cao còn lại của cột rồi căn giữa dọc + ngang
    var left = '<div style="min-width:0;display:flex;flex-direction:column"><div style="'+capStyle+'">Doanh thu theo người</div>'+
      '<div style="flex:1;display:flex;align-items:center;justify-content:center;min-height:240px">'+_srChartSvg(x.saleRows, 'name', 'giaTri', 'pie', true, null, { compact: true })+'</div></div>';
    var right = '<div style="min-width:0"><div style="'+capStyle+'">Tỷ lệ chốt theo người</div>'+(hasRate ? _srCloseRateBarHtml_(x.closeRows, '', 'tương tác', null, { noHead: true }) : noRateMsg)+'</div>';
    return '<div class="sr-teamquick-row" style="'+cardStyle(x)+'">'+top+
      '<div class="sr-teamquick-cols" style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(440px,100%),1fr));gap:8px 28px;align-items:stretch">'+left+right+'</div></div>';
  };
  var rateSub = '(chỉ số từng người + chỉ số cả phòng · Số đơn Base ÷ Tổng tương tác Pancake'+(d && d.saleCloseRateFrom ? ' — tính từ '+esc(d.saleCloseRateFrom) : '')+')';
  var legendBox = _srTeamLegendHtml_();
  var h = '<div id="sr-teamview" class="dash-section-title" style="margin-top:18px">👥 Xem theo phòng KD <span class="sr-sub">(doanh thu từng người trong phòng · gồm phần chia quầy nếu đã tích)</span>'+toggle+'</div>';
  if (quick){
    h += legendBox + '<div class="sr-sub guide-text" style="margin-bottom:8px">Trái: doanh thu · Phải: tỷ lệ chốt '+rateSub+'</div>';
    h += data.map(quickRow).join('');
    return h;
  }
  h += '<div style="'+grid+'">' + data.map(pieCell).join('') + '</div>';
  h += '<div class="dash-section-title" style="margin-top:18px">🎯 Tỷ lệ chốt theo phòng KD</div>' + legendBox + '<div class="sr-sub guide-text" style="margin-bottom:8px">'+rateSub+'</div>';
  h += '<div style="'+grid+'">' + data.map(rateCell).join('') + '</div>';
  return h;
}
// ── Báo cáo B chia 6 phần (Duyên 2026-12-04): 1 Cả công ty · 2 Phòng KD · 3 Team nhỏ · 4 MKT · 5 Page · 6 Nguồn đơn (+7 Sản phẩm).
// Tiêu đề lớn ngăn các phần cho dễ cuộn/chụp gửi sếp.
function _srSecBanner_(num, title, sub){
  return '<div class="sr-sec-banner" style="margin:28px 0 12px;padding:8px 12px;border-left:5px solid #6d28d9;background:rgba(109,40,217,.07);border-radius:6px">' +
    '<span style="font-size:16px;font-weight:800">' + num + '. ' + title + '</span>' +
    (sub ? ' <span class="sr-sub" style="font-size:11.5px;color:var(--muted);font-weight:400">— ' + sub + '</span>' : '') + '</div>';
}
// Dải KPI của PHÒNG KINH DOANH: tiền + COD = cộng các dòng Sale thuộc phòng (cùng phạm vi bảng Theo Sale, đã chia đều đơn bán chung);
// SỐ ĐƠN đếm KHÔNG TRÙNG (1 đơn bán chung nhiều sale chỉ tính 1) từ d.orders; không có d.orders → rơi về cộng số đơn từng sale.
function _srKdKpiHtml_(d, dKd, kdRows){
  kdRows = kdRows || [];
  if (!kdRows.length) return '<div class="sr-empty sr-empty-lg">Chưa có ai thuộc Phòng KD 1 / KD 2 trong bộ lọc này (Quản lý Team: tên team có "KD 1" / "KD 2" và thêm thành viên).</div>';
  var set = {}, gt = 0, cod = 0, sumOrd = 0;
  kdRows.forEach(function(r){ set[r.name] = 1; gt += Number(r.giaTri) || 0; cod += Number(r.cod) || 0; sumOrd += Number(r.orders) || 0; });
  var ord = sumOrd;
  if (d && d.orders && d.orders.length){
    ord = 0;
    d.orders.forEach(function(o){ var sh = _srOrderShares_(o, 'adj'); for (var i = 0; i < sh.length; i++){ if (set[sh[i].name]){ ord++; break; } } });
  }
  // NGUYÊN NHÂN GỐC (Duyên 2026-12-14, ảnh 514 vs 310): mục 3 (thẻ Phòng KD chung) đã đổi Số đơn = đơn thực theo NGƯỜI TẠO (Σ closedReal, cùng số với 'Tỷ lệ chốt TB 310 đơn'),
  // còn mục 2 vẫn đếm theo đơn chia cho sale (ra 514) nên cùng 1 phòng hiện 2 số đơn + 2 mức Trung bình đơn. Nay mục 2 dùng đúng cùng quy tắc với mục 3.
  var cRows_ = ((dKd && dKd.saleCloseRate) || []).filter(function(r){ return r && (Number(r.held) > 0 || Number(r.closed) > 0 || Number(r.closedReal) > 0); });
  if (cRows_.length && cRows_.every(function(r){ return r.closedReal !== undefined && r.closedReal !== null; })) ord = _srRealClosed_(cRows_);
  var tb = ord ? Math.round(gt / ord) : 0;
  return '<div class="kpi-grid" style="margin-bottom:16px">' +
    '<div class="kpi-card" style="border:1.5px solid #6d28d9"><div class="kpi-val" style="color:#6d28d9">' + fmt(ord) + '</div><div class="kpi-label"><b>Số đơn Phòng Kinh doanh</b></div></div>' +
    '<div class="kpi-card" style="border:1.5px solid #6d28d9"><div class="kpi-val" style="color:#6d28d9">' + _srMoney(gt) + '</div><div class="kpi-label"><b>Doanh thu Phòng Kinh doanh</b></div></div>' +
    '<div class="kpi-card"><div class="kpi-val">' + _srMoney(tb) + '</div><div class="kpi-label">Trung bình đơn</div></div>' +
    _srCloseRateKpiCard_(dKd) +
    '<div class="kpi-card"><div class="kpi-val">' + _srMoney(cod) + '</div><div class="kpi-label">COD Phòng Kinh doanh</div></div></div>';
}
// Đổi ô "Xem nhanh": chỉ vẽ lại (không tải lại dữ liệu) rồi cuộn về đúng khối team để không bị nhảy chỗ
function _srTeamQuickToggle_(on){
  _srState.bTeamQuick = !!on;
  renderSalesReportTab();
  var el = document.getElementById('sr-teamview');
  if (el && el.scrollIntoView) el.scrollIntoView({ block: 'start' });
}
// ── Báo cáo B phần 6 (Duyên 2026-12-04): Theo Nguồn đơn tách 3 lớp — cả công ty (d.byNguon, như cũ) / Phòng KD / từng team nhỏ.
// Lớp KD + team tính ở trình duyệt từ d.orders: mỗi đơn lấy phần của NHỮNG NGƯỜI THUỘC nhóm (_srOrderShares_ 'adj': giá trị + COD theo tỷ lệ chia sale),
// số đơn đếm 1 lần/đơn (đơn bán chung 2 người cùng nhóm vẫn là 1 đơn) — cùng cách đếm với dải KPI Phòng KD (_srKdKpiHtml_). nameSet = {tên đã _srTeamFold_ → 1}.
function _srNguonByScope_(orders, nameSet){
  var map = {}, list = [];
  (orders || []).forEach(function(o){
    var sh = _srOrderShares_(o, 'adj'), gt = 0, cd = 0, hit = false;
    for (var i = 0; i < sh.length; i++){ if (nameSet[_srTeamFold_(sh[i].name)]){ hit = true; gt += sh[i].giaTri; cd += sh[i].cod; } }
    if (!hit) return;
    var nm = o.nguonDon || '(chưa có nguồn)', r = map[nm];
    if (!r){ r = map[nm] = { name: nm, orders: 0, giaTri: 0, cod: 0 }; list.push(r); }
    r.orders += 1; r.giaTri += gt; r.cod += cd;
  });
  list.forEach(function(r){ r.giaTri = Math.round(r.giaTri); r.cod = Math.round(r.cod); r.trungBinhDon = r.orders ? Math.round(r.giaTri / r.orders) : 0; });
  list.sort(function(a, b){ return b.giaTri - a.giaTri; });
  return list;
}
function _srNguonScopeTableHtml_(rows, color){
  var tot = rows.reduce(function(a, r){ return { o: a.o + r.orders, g: a.g + r.giaTri, c: a.c + r.cod }; }, { o: 0, g: 0, c: 0 });
  var h = '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Nguồn đơn</th><th class="r">Số đơn</th><th class="r"><b>Giá trị sau giảm giá</b></th><th class="r">% doanh thu</th><th class="r">TB đơn</th><th class="r">COD</th></tr></thead><tbody>';
  if (!rows.length) return h + '<tr><td colspan="6" class="sr-empty">Không có đơn nào của nhóm này trong bộ lọc</td></tr></tbody></table></div>';
  rows.forEach(function(r){
    h += '<tr><td>' + esc(r.name) + '</td><td class="r">' + fmt(r.orders) + '</td><td class="r"><b style="color:' + color + '">' + _srMoney(r.giaTri) + '</b></td><td class="r">' + (tot.g ? Math.round(r.giaTri / tot.g * 1000) / 10 : 0) + '%</td><td class="r">' + _srMoney(r.trungBinhDon) + '</td><td class="r">' + _srMoney(r.cod) + '</td></tr>';
  });
  h += _srTotalRowHtml_(['Tổng (' + rows.length + ' nguồn)', fmt(tot.o), '<b>' + _srMoney(tot.g) + '</b>', '100%', _srMoney(tot.o ? Math.round(tot.g / tot.o) : 0), _srMoney(tot.c)]);
  return h + '</tbody></table></div>';
}
// Lớp 2 + 3 của phần 6. kdRows = dòng Theo Sale thuộc Phòng KD (cùng phạm vi bảng/KPI Phòng KD); teamsArr = danh sách team (Quản lý Team).
function _srNguonLayersHtml_(d, kdRows, teamsArr){
  if (!d || !d.orders || !d.orders.length) return '<div class="sr-empty sr-empty-lg">Chưa có dữ liệu đơn để tách nguồn theo Phòng KD / từng phòng.</div>';
  var kdSet = {}; (kdRows || []).forEach(function(r){ kdSet[_srTeamFold_(r.name)] = 1; });
  var h = '<div class="dash-section-title" style="margin-top:18px">🏬 Nguồn đơn — Phòng Kinh doanh <span class="sr-sub">(chỉ phần của người thuộc phòng KD; đơn bán chung nhiều người chia theo tỷ lệ, số đơn đếm 1 lần)</span></div>';
  h += (kdRows && kdRows.length) ? _srNguonScopeTableHtml_(_srNguonByScope_(d.orders, kdSet), '#6d28d9')
    : '<div class="sr-empty sr-empty-lg">Chưa có ai thuộc Phòng Kinh doanh trong bộ lọc này.</div>';
  h += '<div class="dash-section-title" style="margin-top:18px">🏢 Nguồn đơn — Phòng KD 1 · Phòng KD 2 <span class="sr-sub">(cách tính như trên, theo thành viên từng phòng trong tab Quản lý Team)</span></div>';
  h += '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:18px;align-items:start">' + _SR_TEAMVIEW_DEFS_.map(function(def){
    var t = _srTeamFind_(teamsArr, def);
    var head = _srDefHead_(def, t);
    if (!t) return '<div>' + head + '<div class="sr-empty sr-empty-lg">Chưa có team “' + esc(def.label) + '” trong tab <b>Quản lý Team</b>.</div></div>';
    return '<div>' + head + _srNguonScopeTableHtml_(_srNguonByScope_(d.orders, _srTeamNameSet_(t)), def.color) + '</div>';
  }).join('') + '</div>';
  return h;
}
// Đang lọc Sale mà không ra đơn nào (Duyên 2026-12-17): nói rõ nguyên nhân + gợi ý tên gần giống (server trả saleFilterInfo), thay vì bảng trống khó hiểu.
function _srSaleFilterEmptyHtml_(d){
  var i = d && d.saleFilterInfo; if (!i || i.matchedOrders > 0) return '';
  var ask = (i.asked || []).map(function(n){ return '<b>' + esc(n) + '</b>'; }).join(', ');
  var sim = (i.similar || []).map(function(n){ return '<a href="javascript:void(0)" onclick="_srPickSaleB_(\'' + String(n).replace(/\\/g,'\\\\').replace(/'/g, "\\'") + '\')" style="font-weight:700;text-decoration:underline">' + esc(n) + '</a>'; }).join(' · ');
  return '<div style="margin:0 0 12px;padding:10px 14px;border:1.5px solid #f59e0b;background:#fffbeb;border-radius:8px;color:#92400e;font-size:13px">⚠️ Không có đơn nào của ' + ask + ' trong khoảng ngày đã chọn' +
    (sim ? '.<br>Có phải ý bạn là: ' + sim + ' ?' : ' (đã quét ' + (i.scanned || 0) + ' tên sale khác có đơn trong kỳ, không có tên nào gần giống) — kiểm tra lại khoảng ngày / các bộ lọc khác (nguồn, trạng thái…).') + '</div>';
}
function _srPickSaleB_(name){ _srState.bSale = [name]; if (typeof _srApply === 'function') _srApply(); }   // chọn tên gợi ý rồi lọc lại luôn
function _srRenderB(d){
  if (!d) return _srNoDataHtml_();
  var dKd_ = _srKdTeamScopeData_(d);   // mục 2 chỉ người thuộc team KD 1 + KD 2
  // Đang lọc Sale: thẻ KPI phải là PHẦN CỦA SALE (khớp bảng "Theo Sale"), không phải giá trị CẢ ĐƠN.
  // NGUYÊN NHÂN GỐC lệch (vd ngocNB2003saleoff 120.527.000 vs 113.812.000): backend giữ nguyên đơn có sale đó nên totalGiaTri/totalCod là cả đơn,
  // còn bySale chia theo frac cho đơn bán chung. Số đơn giữ nguyên (đơn đếm đủ cho từng sale). Không lọc Sale -> giữ nguyên số backend.
  var bSaleMerged_ = _srMergeStoreIntoBySale_(d.bySale||[], (typeof _srStoreForBOk_ === 'function' && _srStoreForBOk_()) ? _srState.dataBStore : null);   // Pos + phần Sale 30% đơn quầy (Báo cáo L)
  var kpi_ = _srBKpiForSaleFilter_(d, bSaleMerged_.rows, _srState.bSale, _srState.byCreator, bSaleMerged_.storeTotal);
  // Mục 1 = TOÀN CÔNG TY (Duyên 2026-12-09): đang lọc Sale mà đã tải được bản sale='' (dataBAll) → thẻ KPI + bảng Theo Team Sale lấy từ bản đó; không thì như cũ (theo d).
  var allMode_ = !!_srState.dataBAll;
  var dAll_ = allMode_ ? _srState.dataBAll : d;
  var storeAll_ = (typeof _srStoreForBOk_ === 'function' && _srStoreForBOk_()) ? (allMode_ ? _srState.dataBStoreAll : _srState.dataBStore) : null;
  var bSaleMergedAll_ = allMode_ ? _srMergeStoreIntoBySale_(dAll_.bySale||[], storeAll_) : bSaleMerged_;
  var kpiAll_ = allMode_ ? _srBKpiForSaleFilter_(dAll_, bSaleMergedAll_.rows, [], false, bSaleMergedAll_.storeTotal) : kpi_;
  var bTb = _srCompanyTb_(kpiAll_.giaTri, dAll_.saleCloseRate, kpiAll_.orders);   // cùng quy tắc mục 2/3: giá trị ÷ đơn người tạo
  var pAdj = d.posAdjust || null;   // Chốt tháng Pos: GAS giữ doanh thu CHUẨN, chỉ trả thêm phần trừ hoàn/hủy tháng trước (gas_v13.js applyPosMonthAdjustToReportB_) → hiện ở khối riêng dưới bảng Theo Sale
  var html = (typeof _srSaleFilterEmptyHtml_ === 'function' ? _srSaleFilterEmptyHtml_(d) : '') + _srPosAdjustBannerHtml_(pAdj) + _srSecBanner_('1','🏢 Tổng kết cả công ty', allMode_ ? 'toàn bộ đơn, MỌI sale — không bị bộ lọc Sale giới hạn (các bộ lọc khác vẫn áp dụng) · Tỷ lệ chốt TB tính trên mọi tài khoản Pancake' : 'toàn bộ đơn trong bộ lọc, mọi sale · Tỷ lệ chốt TB tính trên mọi tài khoản Pancake') + '<div class="kpi-grid" style="margin-bottom:16px">' +
    '<div class="kpi-card" style="border:1.5px solid #16a34a"'+_srDrillAttr_('bAll','')+'><div class="kpi-val" style="color:#16a34a">'+fmt(dAll_.totalOrders)+'</div><div class="kpi-label"><b>Số lượng đơn</b></div></div>' +
    '<div class="kpi-card" style="border:1.5px solid #16a34a"'+_srDrillAttr_('bAll','')+'><div class="kpi-val" style="color:#16a34a">'+_srMoney(kpiAll_.giaTri)+'</div><div class="kpi-label"><b>Tổng giá trị đơn hàng sau giảm giá</b></div></div>' +
    '<div class="kpi-card"><div class="kpi-val">'+_srMoney(bTb)+'</div><div class="kpi-label">Trung bình đơn</div></div>' +
    _srCloseRateKpiCard_(dAll_) +
    '<div class="kpi-card"><div class="kpi-val">'+_srMoney(kpiAll_.cod)+'</div><div class="kpi-label">Tổng COD</div></div>' +
    '</div>';
  var kdRows_ = _srKdTeamScopeRows_(_srKeepSelectedSales_(bSaleMerged_.rows, _srState.bSale));   // người thuộc Phòng KD (Online + Văn phòng + Thử việc) — cùng phạm vi bảng Theo Sale
  if (_srIsAdmin()){
      // Theo Team Sale — cung bang/bieu do nhu Bao cao A, du lieu tu byTeamSale moi tra ve tu backend.
      _SR_COLTH_ROWSFN_['bTeam'] = function(){ var x = _srState.dataBAll || _srState.dataB; return (x && x.byTeamSale) || []; };   // toàn công ty (dataBAll khi đang lọc Sale)
      _SR_COLTH_GETTER_['bTeam'] = { name: function(r){ return r.name; } };
      var bTeamBase_ = (typeof _srMergeStoreIntoByTeam_ === 'function' && storeAll_) ? _srMergeStoreIntoByTeam_(dAll_.byTeamSale||[], storeAll_).rows : (dAll_.byTeamSale||[]);   // Pos + phần Sale 30% đơn quầy theo team (cùng nguồn với Theo Sale)
      var bTeamRows = _srApplyColFilters_(bTeamBase_, 'bTeam', _SR_COLTH_GETTER_['bTeam']).filter(function(t){ return !_srState.bTeamSearch || t.name.toLowerCase().indexOf(_srState.bTeamSearch.toLowerCase())!==-1; });
      bTeamRows = _srWithCreatorOrdersTeam_(bTeamRows, _srCreatorOrdersMap_(dAll_.saleCloseRate), (typeof teams !== 'undefined') ? teams : []);   // TB đơn thống nhất (xem _srCreatorOrdersMap_)
      try {   // chẩn đoán lệch thẻ ↔ bảng Team (chỉ hiện khi lệch); lỗi ở đây KHÔNG được làm hỏng báo cáo
        var _sumOf = function(a, k){ return (a || []).reduce(function(t, r){ return t + (Number(r && r[k]) || 0); }, 0); };
        var _stTeam = (typeof _srMergeStoreIntoByTeam_ === 'function' && storeAll_) ? _srMergeStoreIntoByTeam_([], storeAll_).storeTotal : 0;
        html += _srBTeamDiagHtml_({ kpiGiaTri: kpiAll_.giaTri, kpiOrders: kpiAll_.orders, teamSum: _sumOf(bTeamBase_, 'giaTri'), teamOrders: _sumOf(bTeamBase_, 'orders'),
          pos: dAll_.totalGiaTri, sumBySale: _sumOf(dAll_.bySale, 'giaTri'), sumByTeam: _sumOf(dAll_.byTeamSale, 'giaTri'), storeSale: bSaleMergedAll_.storeTotal, storeTeam: _stTeam,
          quayRest: dAll_.quayRest ? dAll_.quayRest.total : null, quayCount: dAll_.quayRest ? dAll_.quayRest.count : 0, chiaQuay: !!_srState.bChiaQuay, storeOk: !!_srStoreForBOk_(), hasStore: !!(allMode_ ? _srState.dataBStoreAll : _srState.dataBStore), selCount: allMode_ ? 0 : (_srState.bSale || []).length, byCreator: !!_srState.byCreator });
      } catch (eDg) {}
      html += '<div class="dash-section-title" style="margin-top:18px">Theo Team Sale'+_srViewToggleHtml('bTeamView')+'</div>';
      html += '<input type="text" placeholder="🔍 Tìm nhanh theo tên team..." value="'+esc(_srState.bTeamSearch)+'" oninput="_srState.bTeamSearch=this.value;renderSalesReportTab()" class="sr-input sr-w220">';
      if (_srState.bTeamView === 'table'){
        html += '<table class="dash-table"><thead><tr>'+_srColTh_('bTeam','name','Team Sale',_SR_COLTH_ROWSFN_['bTeam'],_SR_COLTH_GETTER_['bTeam'].name)+'<th class="r">Số đơn</th><th class="r"><b>Giá trị sau giảm giá</b></th><th class="r">TB đơn</th><th class="r">COD</th></tr></thead><tbody>';
        bTeamRows.forEach(function(t){
          html += '<tr'+_srDrillAttr_('bTeam',t.name)+'><td>'+esc(t.name)+'</td><td class="r">'+fmt(t.orders)+'</td><td class="r"><b>'+_srMoney(t.giaTri)+'</b></td><td class="r">'+_srMoney(t.trungBinhDon)+'</td><td class="r">'+_srMoney(t.cod)+'</td></tr>';
        });
        if (!bTeamRows.length) html += '<tr><td colspan="5" class="sr-empty">Chưa có Team nào — vào tab "Quản lý Team" để tạo và thêm thành viên.</td></tr>';
        else { var bTOrd=bTeamRows.reduce(function(s,r){return s+(r.orders||0);},0), bTGt=bTeamRows.reduce(function(s,r){return s+(r.giaTri||0);},0);
          html += _srTotalRowHtml_(['Tổng', fmt(bTOrd), '<b>'+_srMoney(bTGt)+'</b>', _srMoney(bTOrd?Math.round(bTGt/bTOrd):0), _srMoney(bTeamRows.reduce(function(s,r){return s+(r.cod||0);},0))]); }
        html += '</tbody></table>';
      } else {
        html += _srChartSvg(bTeamRows, 'name', 'giaTri', _srState.bTeamView, true, 'orders');
      }
  
  }
  html += _srSecBanner_('2','🏬 Tổng kết Phòng Kinh doanh') + _srKdKpiHtml_(d, dKd_, kdRows_);
  // Da bo 2 dong thong bao vang (lech so phan tu cot San pham/Ma/So luong + thong ke ghep don Pos<->Base) theo yeu cau Duyen 2026-10-05.
  // Du lieu d.mismatchRows / d.ghep van duoc backend tra ve (dung de debug), chi khong hien tren man hinh nua.

  _SR_COLTH_ROWSFN_['bSale'] = function(){ return (_srState.dataB && _srState.dataB.bySale) || []; };
  _SR_COLTH_GETTER_['bSale'] = { name: function(s){ return s.name; } };
  var saleRows = _srApplyColFilters_(_srKdTeamScopeRows_(_srKeepSelectedSales_(bSaleMerged_.rows, _srState.bSale)), 'bSale', _SR_COLTH_GETTER_['bSale']).filter(function(s){ return !_srState.bSaleSearch || (s.name||'').toLowerCase().indexOf(_srState.bSaleSearch.toLowerCase())!==-1; });
  saleRows = _srWithCreatorOrders_(saleRows, _srCreatorOrdersMap_(d.saleCloseRate));   // Số đơn + TB đơn = đơn sale tự lên (đơn chia chỉ để tính doanh thu/tỷ lệ chốt)
  var saleHtmlB_ = '<div class="dash-section-title">Theo Sale <span class="sr-sub">(Giá trị = phần của sale, đơn chia tính vào doanh thu · Số đơn & TB đơn = đơn sale tự lên; sale chưa có đơn tự tạo thì hiện số đơn có tên trên Pos)</span>'+_srViewToggleHtml('bSaleView')+'</div>';
  saleHtmlB_ += '<input type="text" placeholder="🔍 Tìm nhanh theo tên sale..." value="'+esc(_srState.bSaleSearch)+'" oninput="_srState.bSaleSearch=this.value;renderSalesReportTab()" class="sr-input sr-w220">';
  if (_srState.bSaleView === 'table'){
    saleHtmlB_ += '<table class="dash-table"><thead><tr>'+_srColTh_('bSale','name','Sale',_SR_COLTH_ROWSFN_['bSale'],_SR_COLTH_GETTER_['bSale'].name)+'<th class="r">Số đơn</th><th class="r">Giá trị sau giảm giá</th><th class="r">TB đơn</th><th class="r">COD</th></tr></thead><tbody>';
    saleRows.forEach(function(s){
      var tb = s.orders ? Math.round(s.giaTri/s.orders) : 0;
      saleHtmlB_ += '<tr'+_srDrillAttr_('bSale',s.name)+'><td>'+esc((typeof _staffShort_==='function'?_staffShort_(s.name):s.name))+'</td><td class="r">'+fmt(s.orders)+'</td><td class="r">'+_srMoney(s.giaTri)+'</td><td class="r">'+_srMoney(tb)+'</td><td class="r">'+_srMoney(s.cod)+'</td></tr>';
    });
    if (!saleRows.length) saleHtmlB_ += '<tr><td colspan="5" class="sr-empty">Không có dữ liệu</td></tr>';
    else { var bSOrd=saleRows.reduce(function(s,r){return s+(r.orders||0);},0), bSGt=saleRows.reduce(function(s,r){return s+(r.giaTri||0);},0);
      var bSTotCells = ['Tổng', fmt(bSOrd), _srMoney(bSGt)];
      bSTotCells.push(_srMoney(bSOrd?Math.round(bSGt/bSOrd):0), _srMoney(saleRows.reduce(function(s,r){return s+(r.cod||0);},0)));
      saleHtmlB_ += _srTotalRowHtml_(bSTotCells); }
    saleHtmlB_ += '</tbody></table>';
  } else {
    saleHtmlB_ += _srChartSvg(saleRows, 'name', 'giaTri', _srState.bSaleView, true, 'orders', { ordersLabel: 'Tổng số đơn', ordersTotal: saleRows.reduce(function(a, r){ return a + (Number(r.orders) || 0); }, 0), ordersHint: 'Số đơn = đơn mỗi sale tự lên (người tạo); đơn chia chỉ dùng để tính doanh thu tổng và tỷ lệ chốt.' });
  }
  // Tỷ lệ chốt theo Sale — đặt bên cạnh "Theo Sale", cùng công thức/hàm dùng chung với Báo cáo A.
  var bSaleCloseNote = d.saleCloseRateFrom ? ' — tính từ '+esc(d.saleCloseRateFrom) : '';
  var saleCloseHtmlB_ = '<div class="dash-section-title">Tỷ lệ chốt theo Sale <span class="sr-sub">(Số đơn Base ÷ Tổng tương tác Pancake'+bSaleCloseNote+')</span></div>'+
    (d.saleCloseRateFrom ? _srCloseRateBarHtml_(dKd_.saleCloseRate, _srState.bSaleSearch, 'tương tác', d.saleCloseRateExcluded) + _srKdNoteHtml_(dKd_) :
      '<div class="sr-empty sr-empty-lg">Chưa nạp báo cáo tương tác Pancake ngày nào — vào tab "📥 Báo cáo Pancake" để nạp trước khi xem tỷ lệ chốt theo Sale.</div>');
  html += '<div class="sr-split">'+
    '<div class="sr-col-lg">'+saleHtmlB_+'</div>'+
    '<div class="sr-col-md">'+saleCloseHtmlB_+'</div>'+
    '</div>';
  html += _srPosAdjustBlockHtml_(pAdj, bSaleMerged_.rows);   // đã chốt tháng trước: báo cáo ĐƠN hoàn/hủy tháng trước NGAY DƯỚI bảng Theo Sale (chỉ liệt kê); không thì trả '' (B giữ như thường)
  html += _srSecBanner_('3.1','🏢 Báo cáo tổng hợp team Duyên, Tâm · Phòng KD 1 · Phòng KD 2','Phòng KD 1 = Duyên (Team Thủy · văn phòng, offline) · Phòng KD 2 = chị Tâm (Team Huyền · sale online) · doanh thu + tỷ lệ chốt từng người và cả phòng · thành viên + lead lấy từ tab Quản lý Team');
  html += _srTeamViewHtml_(d, _srKeepSelectedSales_(bSaleMerged_.rows, _srState.bSale));   // luôn hiện (Duyên 2026-12-04: Báo cáo B theo 6 phần) — 2 team nhỏ Thủy/Huyền
  // Mục 3.2 (Duyên 2026-12-14): y hệt 3.1 nhưng TRỪ doanh thu/số đơn/COD của các đơn thuộc "Nguồn thi đua" bị loại (admin tích ở ô cài đặt ngay dưới mục 3.2) — js/99-n-b-src32.js
  if (typeof _bs32SectionHtml_ === 'function'){
    html += _srSecBanner_('3.2','🏢 Báo cáo tổng hợp team Duyên, Tâm — đã loại doanh thu một số nguồn đơn','giống mục 3.1 nhưng trừ doanh thu của các nguồn đơn không tính thi đua · admin chỉnh trong ô ⚙ Cài đặt nguồn thi đua');
    html += _bs32SectionHtml_(d, _srKeepSelectedSales_(bSaleMerged_.rows, _srState.bSale));
  }
  if (_srIsAdmin()){
  html += _srSecBanner_('4','📣 Tổng kết theo MKT','lấy từ cột Marketer trên từng đơn');
      // Theo MKT — lay truc tiep tu cot "Marketer" co san tren tung dong cua Bao cao B (don gian
      // va chinh xac hon cach suy ra qua Page/Kenh cua Bao cao A).
      _SR_COLTH_ROWSFN_['bMkt'] = function(){ return (_srState.dataB && _srState.dataB.byMkt) || []; };
      _SR_COLTH_GETTER_['bMkt'] = { name: function(r){ return r.name; } };
      var bMktRows = _srApplyColFilters_(d.byMkt||[], 'bMkt', _SR_COLTH_GETTER_['bMkt']).filter(function(k){ return !_srState.bMktSearch || k.name.toLowerCase().indexOf(_srState.bMktSearch.toLowerCase())!==-1; });
      html += '<div class="dash-section-title" style="margin-top:18px">Theo MKT'+_srViewToggleHtml('bMktView')+'</div>';
      html += '<input type="text" placeholder="🔍 Tìm nhanh theo tên MKT..." value="'+esc(_srState.bMktSearch)+'" oninput="_srState.bMktSearch=this.value;renderSalesReportTab()" class="sr-input sr-w220">';
      if (_srState.bMktView === 'table'){
        html += '<table class="dash-table"><thead><tr>'+_srColTh_('bMkt','name','MKT',_SR_COLTH_ROWSFN_['bMkt'],_SR_COLTH_GETTER_['bMkt'].name)+'<th class="r">Số đơn</th><th class="r"><b>Giá trị sau giảm giá</b></th><th class="r">TB đơn</th><th class="r">COD</th></tr></thead><tbody>';
        bMktRows.forEach(function(k){
          html += '<tr'+_srDrillAttr_('bMkt',k.name)+'><td>'+esc(k.name)+'</td><td class="r">'+fmt(k.orders)+'</td><td class="r"><b>'+_srMoney(k.giaTri)+'</b></td><td class="r">'+_srMoney(k.trungBinhDon)+'</td><td class="r">'+_srMoney(k.cod)+'</td></tr>';
        });
        if (!bMktRows.length) html += '<tr><td colspan="5" class="sr-empty">Chưa có nhóm MKT — vào tab Team → "Nhóm MKT" để tạo.</td></tr>';
        else { var bMOrd=bMktRows.reduce(function(s,r){return s+(r.orders||0);},0), bMGt=bMktRows.reduce(function(s,r){return s+(r.giaTri||0);},0);
          html += _srTotalRowHtml_(['Tổng', fmt(bMOrd), '<b>'+_srMoney(bMGt)+'</b>', _srMoney(bMOrd?Math.round(bMGt/bMOrd):0), _srMoney(bMktRows.reduce(function(s,r){return s+(r.cod||0);},0))]); }
        html += '</tbody></table>';
      } else {
        html += _srChartSvg(bMktRows, 'name', 'giaTri', _srState.bMktView, true, 'orders');
      }
  
  }
  html += _srSecBanner_('5','📄 Tổng kết theo Page của MKT','tỷ lệ chốt từng sale theo từng Page đã nạp báo cáo Pancake');
  // Tỷ lệ chốt theo Sale — từng Page (chỉ gồm Page đã trích được ID từ "Nguồn đơn" và khớp PancakePageMap).
  if (d.saleCloseByPage && d.saleCloseByPage.pages && d.saleCloseByPage.pages.length){
    var scbpB_ = d.saleCloseByPage;
    html += _srPageSummaryHtml_(scbpB_, bSaleCloseNote);   // bảng tóm tắt từng Page: TLC cả Page + TLC riêng PKD
    var scbpRowsB_ = scbpB_.rows.filter(function(r){ return !_srState.bSaleSearch || r.name.toLowerCase().indexOf(_srState.bSaleSearch.toLowerCase())!==-1; });
    scbpRowsB_.sort(function(a,b){ return b.total.rate - a.total.rate; });
    html += '<div class="dash-section-title" style="margin-top:18px">Tỷ lệ chốt theo Sale — từng Page<span class="sr-sub"> (Số đơn Base ÷ Tổng tương tác Pancake'+bSaleCloseNote+')</span></div>';
    html += _srRateLegendHtml_();
    html += '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Sale</th>'+
      _srPageThHtml_(scbpB_, true)+'</tr></thead><tbody>';   // tiêu đề cột: tên Page + tỷ lệ chốt chung của Page
    if (!scbpRowsB_.length){
      html += '<tr><td colspan="'+(scbpB_.pages.length+2)+'" class="sr-empty">Không có dữ liệu</td></tr>';
    } else {
      var scbpTB_ = _srPageTotals_(scbpB_);
      scbpRowsB_.forEach(function(r){ html += _srSaleCloseRowHtml_(r, scbpB_, scbpTB_); });
    }
    html += '</tbody></table></div>';
  }
  if (_srIsAdmin()){
  html += _srSecBanner_('6','🧾 Tổng kết theo Nguồn đơn','3 lớp: cả công ty · Phòng Kinh doanh · Phòng KD 1 / Phòng KD 2');
      // Theo Nguồn đơn — tương đương vị trí "Theo Kênh bán" của Báo cáo A, nay đã có "Tỷ lệ chốt"
      // đi kèm nhờ trích được ID Page từ cuối chuỗi "Nguồn đơn" (khớp PancakePageMap).
      _SR_COLTH_ROWSFN_['bNguon'] = function(){ return (_srState.dataB && _srState.dataB.byNguon) || []; };
      _SR_COLTH_GETTER_['bNguon'] = { name: function(r){ return r.name; } };
      var bNguonRows = _srApplyColFilters_(d.byNguon||[], 'bNguon', _SR_COLTH_GETTER_['bNguon']).filter(function(k){ return !_srState.bNguonSearch || k.name.toLowerCase().indexOf(_srState.bNguonSearch.toLowerCase())!==-1; });
      var nguonHtmlB_ = '<div class="dash-section-title">🏢 Nguồn đơn — cả công ty'+_srViewToggleHtml('bNguonView')+'</div>';
      nguonHtmlB_ += '<input type="text" placeholder="🔍 Tìm nhanh theo nguồn đơn..." value="'+esc(_srState.bNguonSearch)+'" oninput="_srState.bNguonSearch=this.value;renderSalesReportTab()" class="sr-input sr-w220">';
      if (_srState.bNguonView === 'table'){
        nguonHtmlB_ += '<table class="dash-table"><thead><tr>'+_srColTh_('bNguon','name','Nguồn đơn',_SR_COLTH_ROWSFN_['bNguon'],_SR_COLTH_GETTER_['bNguon'].name)+'<th class="r">Số đơn</th><th class="r"><b>Giá trị sau giảm giá</b></th><th class="r">TB đơn</th><th class="r">COD</th></tr></thead><tbody>';
        bNguonRows.forEach(function(k){
          nguonHtmlB_ += '<tr'+_srDrillAttr_('bNguon',k.name)+'><td>'+esc(k.name)+'</td><td class="r">'+fmt(k.orders)+'</td><td class="r"><b>'+_srMoney(k.giaTri)+'</b></td><td class="r">'+_srMoney(k.trungBinhDon)+'</td><td class="r">'+_srMoney(k.cod)+'</td></tr>';
        });
        if (!bNguonRows.length) nguonHtmlB_ += '<tr><td colspan="5" class="sr-empty">Không có dữ liệu</td></tr>';
        else { var bNOrd=bNguonRows.reduce(function(s,r){return s+(r.orders||0);},0), bNGt=bNguonRows.reduce(function(s,r){return s+(r.giaTri||0);},0);
          nguonHtmlB_ += _srTotalRowHtml_(['Tổng', fmt(bNOrd), '<b>'+_srMoney(bNGt)+'</b>', _srMoney(bNOrd?Math.round(bNGt/bNOrd):0), _srMoney(bNguonRows.reduce(function(s,r){return s+(r.cod||0);},0))]); }
        nguonHtmlB_ += '</tbody></table>';
      } else {
        nguonHtmlB_ += _srChartSvg(bNguonRows, 'name', 'giaTri', _srState.bNguonView, true, 'orders');
      }
      // Tỷ lệ chốt theo Nguồn đơn — ghép từ "kenhCloseRate" (tên gọi nội bộ kế thừa từ Báo cáo A;
      // với B, kenh đã được suy ra từ ID Page trong "Nguồn đơn" nên vẫn đúng khái niệm).
      var bKenhCloseNote = d.kenhCloseRateFrom ? ' — tính từ '+esc(d.kenhCloseRateFrom) : '';
      var nguonCloseHtmlB_ = '<div class="dash-section-title">Tỷ lệ chốt theo Nguồn đơn <span class="sr-sub">(Số đơn Base ÷ Tổng tương tác Pancake'+bKenhCloseNote+' — chỉ tính được các dòng Nguồn đơn có kèm ID Page, vd "Facebook / Tên Page (ID)")</span></div>'+
        (d.kenhCloseRateFrom ? _srCloseRateBarHtml_(d.kenhCloseRate, _srState.bNguonSearch, 'tương tác') :
          '<div class="sr-empty sr-empty-lg">Chưa nạp báo cáo tương tác Pancake ngày nào — vào tab "📥 Báo cáo Pancake" để nạp trước khi xem tỷ lệ chốt theo Nguồn.</div>');
      html += '<div class="sr-split">'+
        '<div class="sr-col-lg">'+nguonHtmlB_+'</div>'+
        '<div class="sr-col-md">'+nguonCloseHtmlB_+'</div>'+
        '</div>';
      html += _srNguonLayersHtml_(d, kdRows_, teams);   // lớp 2 + 3: riêng Phòng KD + từng team nhỏ (tính từ d.orders)
  
  html += _srSecBanner_('7','📦 Báo cáo sản phẩm','');
      // Báo cáo sản phẩm: mặc định top 10 bán chạy, ẩn cột Mã, 👁 cài đặt — xem khối BPRD-CFG phía trên (Duyên yêu cầu 2026-10-23).
      html += '<div class="dash-section-title" style="margin-top:18px">Báo cáo sản phẩm'+_srViewToggleHtml('bProductView')+_bprdEyeBtnHtml_()+'</div>';
      html += '<div id="bprd-cfg">'+(_srState.bprdOpen ? _bprdPanelHtml_(d) : '')+'</div>';
      html += '<div id="bprd-bar">'+_bprdOwnBarHtml_()+'</div><div id="bprd-ex">'+((_srState.bpExOpen && typeof tspExcludePanelHtml === 'function') ? tspExcludePanelHtml('b') : '')+'</div>';
      if (typeof tspLoadConfig === 'function' && !(typeof _ts !== 'undefined' && _ts.cfg && _ts.cfg.loaded)) tspLoadConfig(_bprdRefreshAll_);   // nạp danh sách loại trừ + team 1 lần rồi vẽ lại phần sản phẩm
      html += '<input type="text" placeholder="🔍 Tìm nhanh theo tên/mã sản phẩm (tìm trên tất cả)..." value="'+esc(_srState.productSearch)+'" oninput="_srState.productSearch=this.value;_bprdRefresh_()" class="sr-input sr-w300">';
      html += '<div id="bprd-body">'+_bprdBodyHtml_(d)+'</div>';
  }
  // Mục 8–14 (Duyên 2026-12-19): tổng kết + danh sách sale theo Quầy / CSKH / 4 Boss / toàn công ty (js/99-p-b-groups.js). Chỉ admin; lỗi ở đây không làm hỏng các mục trên.
  if (_srIsAdmin() && typeof _bgSectionsHtml_ === 'function'){ try { html += _bgSectionsHtml_(dAll_, bSaleMergedAll_.rows, d.groups || dAll_.groups || null, (typeof teams !== 'undefined' && teams) ? teams : []); } catch (eBg_){ console.warn('[bao cao B muc 8-14]', eBg_); } }
  if (typeof _tbPanelHtml_ === 'function') html += _tbPanelHtml_();   // Thưởng phạt đội Sale Online + Văn phòng (js/60-team-bonus.js): riêng, không cộng vào các chương trình thưởng công ty
  html += _srBaseCheckPanelHtml_(d);   // Báo cáo check ngược Base (đơn Pos ghép đơn gốc Base) + nút xuất Excel cho kế toán
  // Duyên 2026-11-10: khối 🔒 Chốt tháng Pos & trừ hoàn/hủy KHÔNG còn ở Báo cáo B (B tính bình thường cho nhanh) — đã chuyển sang Báo cáo K — Chốt tháng (js/67-report-k.js).
  return html;
}

// ═══════════════════════════════════════════════════════════════════════════
//  BÁO CÁO POS — TÍNH ĐƠN THUẦN (yêu cầu Duyên 20/10/2026) — nằm DƯỚI CÙNG Báo cáo B.
//  Giống bảng "Theo Sale" nhưng CHƯA áp 3 loại điều chỉnh: (1) ghép/đối chiếu đơn với Base (mã bộ đếm), (2) chia theo file kế toán,
//  (3) quầy 30/70. Mỗi đơn chỉ lấy sale ghi trên cột "Thẻ" (chia đều), giá trị = giá Pos gốc. Số đơn giữ nguyên.
//  Nút "Xuất Excel đối chiếu" liệt kê từng đơn đã điều chỉnh (thuần vs sau điều chỉnh) + các đơn cần kiểm tra tay.
//  Chạy ở trình duyệt từ d.orders (máy chủ trả saleThe / dieuChinh / giaTriPos / saleShares / saleRatio / saleBanValid) — không cần action mới.
//  Đang lọc Sale/Team: chỉ gồm các đơn máy chủ đã giữ lại (đơn lọc theo sale SAU điều chỉnh) và các dòng thuộc người đã chọn.
// ═══════════════════════════════════════════════════════════════════════════
var _SR_UNASSIGNED_ = '(chưa gán sale)';
// Bỏ token chỉ gồm chữ số ("8", "10"): là tag/số thứ tự Pancake, KHÔNG phải tên sale (cùng quy tắc với _isNumericTag_ ở gas_v13.js — lọc cả ở client để đúng ngay khi GAS chưa deploy).
function _srOrdNames_(csv){ return String(csv || '').split(',').map(function(x){ return x.trim(); }).filter(function(x){ return x && !isNumTagSale_(x); }); }
// Phần tiền của từng sale trên 1 đơn. mode 'pure' = theo cột Thẻ, giá Pos gốc, chia đều; mode 'adj' = như bảng chính (ghép Base/kế toán, quầy 30/70).
function _srOrderShares_(o, mode){
  var out = [], i;
  if (mode === 'pure'){
    var nm = _srOrdNames_(o.saleThe); if (!nm.length) nm = [_SR_UNASSIGNED_];
    var v = (o.giaTriPos !== undefined && o.giaTriPos !== null) ? Number(o.giaTriPos) : Number(o.giaTriSauGiam);
    var c = Number(o.cod) || 0, f = 1 / nm.length;
    for (i = 0; i < nm.length; i++) out.push({ name: nm[i], frac: f, giaTri: (v || 0) * f, cod: c * f });
    return out;
  }
  var ratio = Number(o.saleRatio) || 1, gt = Number(o.giaTriSauGiam) || 0, cd = Number(o.cod) || 0;
  if (o.saleShares && o.saleShares.length){
    o.saleShares.forEach(function(x){ var fr = (Number(x.frac) || 0) * ratio; out.push({ name: x.name, frac: fr, giaTri: gt * fr, cod: cd * fr }); });
  } else {
    var n2 = _srOrdNames_(o.saleBanValid !== undefined ? o.saleBanValid : o.saleThe); if (!n2.length) n2 = [_SR_UNASSIGNED_];
    var f2 = 1 / n2.length * ratio;
    for (i = 0; i < n2.length; i++) out.push({ name: n2[i], frac: f2, giaTri: gt * f2, cod: cd * f2 });
  }
  return out;
}
function _srPureCalc_(orders, mode){
  var map = {}, list = [], unassigned = { orders: 0, giaTri: 0, cod: 0 };
  (orders || []).forEach(function(o){
    _srOrderShares_(o, mode).forEach(function(x){
      if (x.name === _SR_UNASSIGNED_){ unassigned.orders += 1; unassigned.giaTri += x.giaTri; unassigned.cod += x.cod; return; }   // giống bảng chính: không liệt kê "(chưa gán sale)"
      var r = map[x.name] || (map[x.name] = { name: x.name, orders: 0, giaTri: 0, cod: 0 });
      if (list.indexOf(r) === -1) list.push(r);
      r.orders += 1; r.giaTri += x.giaTri; r.cod += x.cod;
    });
  });
  list.sort(function(a, b){ return b.giaTri - a.giaTri; });
  return { rows: list, unassigned: unassigned };
}
function _srAdjTypes_(o){
  var t = [];
  if (o.dieuChinh === 'base') t.push('Ghép Base');
  if (o.dieuChinh === 'acct') t.push('Chia theo file kế toán');
  if (o.saleRatio && Number(o.saleRatio) !== 1) t.push('Quầy 30/70');
  return t;
}
function _srPureOrders_(d){
  var sel = _srState.bSale;
  var all = (d && d.orders) || [];
  if (!sel || !sel.length || _srState.byCreator) return all;
  var keep = {}; _srKeepSelectedSales_(_srPureCalc_(all, 'pure').rows, sel).forEach(function(r){ keep[r.name] = 1; });
  return all.filter(function(o){ return _srOrderShares_(o, 'pure').some(function(x){ return keep[x.name]; }); });
}
// Báo cáo N — Tính đơn thuần: đứng riêng (trước đây là mục cuối của Báo cáo B). Lọc/ngày/sale dùng thanh lọc của B phía trên.
function _srRenderPure_(d){
  if (!d || !d.orders) return _srNoDataHtml_();
  return _srPurePanelHtml_(d);
}
function _srPurePanelHtml_(d){
  if (!d || !d.orders) return '';
  var orders = _srPureOrders_(d);
  var calc = _srPureCalc_(orders, 'pure');
  var rows = _srKeepSelectedSales_(calc.rows, _srState.bSale);
  var adj = { base: 0, acct: 0, quay: 0, any: 0 };
  orders.forEach(function(o){ var t = _srAdjTypes_(o); if (!t.length) return; adj.any++; if (o.dieuChinh === 'base') adj.base++; if (o.dieuChinh === 'acct') adj.acct++; if (o.saleRatio && Number(o.saleRatio) !== 1) adj.quay++; });
  var tOrd = rows.reduce(function(s, r){ return s + r.orders; }, 0), tGt = rows.reduce(function(s, r){ return s + r.giaTri; }, 0), tCod = rows.reduce(function(s, r){ return s + r.cod; }, 0);
  var h = '<div class="dash-section-title" style="margin-top:4px">🧮 Báo cáo tính đơn thuần <span style="font-weight:400;color:var(--muted);font-size:11px">(chỉ theo cột "Thẻ" + giá Pos gốc — CHƯA ghép Base, CHƯA chia file kế toán, CHƯA chia quầy 30/70)</span></div>';
  h += '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Trong kỳ có <b>' + fmt(adj.any) + '</b> đơn đã bị điều chỉnh ở bảng chính: ghép Base <b>' + fmt(adj.base) + '</b> · file kế toán <b>' + fmt(adj.acct) + '</b> · quầy 30/70 <b>' + fmt(adj.quay) + '</b>. ' +
       'Bấm nút để tải Excel đối chiếu từng đơn (thuần ↔ sau điều chỉnh) + danh sách cần kiểm tra tay. ' +
       '<button class="btn sm" onclick="_srPureExport_()">📥 Xuất Excel đối chiếu Base / quầy</button></div>';
  h += '<table class="dash-table"><thead><tr><th>Sale</th><th style="text-align:right">Số đơn</th><th style="text-align:right">Giá trị (Pos gốc)</th><th style="text-align:right">TB đơn</th><th style="text-align:right">COD</th></tr></thead><tbody>';
  rows.forEach(function(r){ h += '<tr' + (typeof _srDrillAttr_ === 'function' ? _srDrillAttr_('nSale', r.name) : '') + '><td>' + esc((typeof _staffShort_==='function'?_staffShort_(r.name):r.name)) + '</td><td style="text-align:right">' + fmt(r.orders) + '</td><td style="text-align:right">' + _srMoney(r.giaTri) + '</td><td style="text-align:right">' + _srMoney(r.orders ? r.giaTri / r.orders : 0) + '</td><td style="text-align:right">' + _srMoney(r.cod) + '</td></tr>'; });
  if (!rows.length) h += '<tr><td colspan="5" style="text-align:center;color:var(--muted);padding:14px">Không có dữ liệu</td></tr>';
  else h += _srTotalRowHtml_(['Tổng', fmt(tOrd), _srMoney(tGt), _srMoney(tOrd ? tGt / tOrd : 0), _srMoney(tCod)]).replace('<tr ', '<tr' + (typeof _srDrillAttr_ === 'function' ? _srDrillAttr_('nAll', '') : '') + ' ');
  h += '</tbody></table>';
  if (calc.unassigned.orders) h += '<div style="font-size:11.5px;color:var(--muted);margin-top:6px">Không nằm trong bảng: ' + fmt(calc.unassigned.orders) + ' đơn không có sale trên cột "Thẻ" (' + _srMoney(calc.unassigned.giaTri) + ') — vd đơn Quầy Hào Nam không gắn sale, giống bảng "Theo Sale" chính.</div>';
  return h;
}
// Sheet CHI TIẾT của file Excel đối chiếu (20/10/2026, Duyên hỏi vì sao Pos đơn thuần lệch file Pancake gốc): MỖI DÒNG = 1 đơn × 1 sale (chia đều theo Thẻ, giá Pos gốc) — đúng các dòng cộng nên bảng "Theo Sale".
// Kèm trạng thái đang có TRONG CRM + dòng trong sheet "dữ liệu đơn" để dò từng đơn với file Pancake (VLOOKUP theo SĐT/ngày/giá, hoặc cột STT = dòng − 1). Lọc cột "Sale" rồi SUM cột "Tiền chia" = số trên bảng.
function _srPureDetailRows_(orders){
  var rows = [['Dòng trong sheet "dữ liệu đơn"', 'Ngày tạo', 'Khách', 'SĐT', 'Nguồn đơn', 'Thẻ (nguyên văn)', 'Trạng thái (trong CRM)', 'Giá Pos gốc', 'Số sale chia', 'Sale', 'Phần chia (%)', 'Tiền chia (thuần)', 'Ghi chú Pos', 'Gộp từ đơn tách']];
  (orders || []).forEach(function(o){
    var sh = _srOrderShares_(o, 'pure');
    var v = (o.giaTriPos !== undefined && o.giaTriPos !== null) ? Number(o.giaTriPos) : Number(o.giaTriSauGiam);
    var tach = (o.tachSoDon && o.tachSoDon > 1) ? ('Gộp ' + o.tachSoDon + ' phần: ' + (o.tachGiaTri || []).join(' + ')) : '';
    sh.forEach(function(x){
      rows.push([o.posRow || '', o.ngayTaoDon || '', o.khachHang || '', o.soDienThoai || '', o.nguonDon || '', o.theSale || '', o.trangThai || '', Math.round(v || 0), sh.length, x.name,
        Math.round(x.frac * 1000) / 10, Math.round(x.giaTri), o.ghiChu || '', tach]);
    });
  });
  return rows;
}
// Dựng 4 bảng của file Excel đối chiếu Báo cáo N. Tách khỏi _srPureExport_ để nút "Excel đối soát" gộp ở Báo cáo B dùng lại ĐÚNG số liệu này (xuất lẻ không đổi).
function _srPureBuildSheets_(d){
  var orders = _srPureOrders_(d);
  var pure = _srPureCalc_(orders, 'pure'), adjC = _srPureCalc_(orders, 'adj');
  var srv = {}; (d.bySale || []).forEach(function(r){ srv[r.name] = r; });
  var pm = {}, am = {}, names = [];
  pure.rows.forEach(function(r){ pm[r.name] = r; if (names.indexOf(r.name) < 0) names.push(r.name); });
  adjC.rows.forEach(function(r){ am[r.name] = r; if (names.indexOf(r.name) < 0) names.push(r.name); });
  names.sort(function(a, b){ return ((am[b] || {}).giaTri || 0) - ((am[a] || {}).giaTri || 0); });
  var z = { orders: 0, giaTri: 0 };
  var sum = [['Sale', 'Số đơn (thuần)', 'Giá trị (thuần)', 'Số đơn (sau điều chỉnh)', 'Giá trị (sau điều chỉnh)', 'Chênh số đơn', 'Chênh giá trị (sau − thuần)', 'Bảng chính trên màn hình: số đơn', 'Bảng chính: giá trị']];
  names.forEach(function(n){
    var a = pm[n] || z, b = am[n] || z, s = srv[n] || {};
    sum.push([n, a.orders, Math.round(a.giaTri), b.orders, Math.round(b.giaTri), b.orders - a.orders, Math.round(b.giaTri - a.giaTri), s.orders === undefined ? '' : s.orders, s.giaTri === undefined ? '' : Math.round(s.giaTri)]);
  });
  var fmtShares = function(arr){ return arr.map(function(x){ return x.name + ' ' + Math.round(x.giaTri).toLocaleString('vi-VN') + ' (' + Math.round(x.frac * 1000) / 10 + '%)'; }).join(' | '); };
  var det = [['Ngày tạo', 'Khách', 'SĐT', 'Nguồn đơn', 'Thẻ (sale gốc)', 'Loại điều chỉnh', 'Mã bộ đếm đã khớp', 'Người tạo bên Base', 'Giá Pos gốc', 'Giá sau điều chỉnh', 'Chênh giá', 'Chia THUẦN (theo Thẻ)', 'Chia SAU điều chỉnh', 'Ghi chú Pos']];
  orders.forEach(function(o){
    var t = _srAdjTypes_(o); if (!t.length) return;
    var posV = (o.giaTriPos !== undefined && o.giaTriPos !== null) ? Number(o.giaTriPos) : Number(o.giaTriSauGiam);
    det.push([o.ngayTaoDon || '', o.khachHang || '', o.soDienThoai || '', o.nguonDon || '', o.theSale || '', t.join(' + '), (o.ghepCodes || []).join(', '), o.nguoiTaoBase || '',
      Math.round(posV || 0), Math.round(Number(o.giaTriSauGiam) || 0), Math.round((Number(o.giaTriSauGiam) || 0) - (posV || 0)),
      fmtShares(_srOrderShares_(o, 'pure')), fmtShares(_srOrderShares_(o, 'adj')), o.ghiChu || '']);
  });
  var chk = [['Nhóm', 'Ngày', 'SĐT', 'Thẻ sale', 'Mã bộ đếm', 'Giá', 'Ghi chú / chi tiết']];
  var g = d.ghep || {};
  (g.khongKhop || []).forEach(function(x){ chk.push(['Có mã bộ đếm nhưng KHÔNG khớp Base', x.ngay, x.sdt, '', (x.maCoDon || []).join(', '), '', (x.ghiChu || '') + (x.maKhongTim && x.maKhongTim.length ? ' — mã không tìm thấy: ' + x.maKhongTim.join(', ') : '')]); });
  (g.trungDonGoc || []).forEach(function(x){ chk.push(['Mã trùng nhiều đơn gốc Base (đã dùng)', x.ngay, x.sdt, '', (x.maCoDon || []).join(', '), '', x.ghiChu || '']); });
  ((d.ghepCheck && d.ghepCheck.list) || []).forEach(function(x){ chk.push(['Nghi ghép nhưng CHƯA ghép (≥2 mã / chữ "ghép")', x.ngay, x.sdt, x.theSale, (x.ma || []).join(', '), x.gia, x.ghiChu || '']); });
  var ac = d.acct || {};
  (ac.needConfirm || []).forEach(function(x){ chk.push(['File kế toán lệch giá Pos — chưa xác nhận', x.ngay, x.sdt, x.theSale, x.ma, x.giaPos, 'Giá kế toán ' + x.giaKeToan + ' · chênh ' + x.chenh + ' · dòng KT ' + (x.dongKeToan || []).join(',')]); });
  (ac.unmatched || []).forEach(function(x){ chk.push(['Dòng kế toán chưa khớp đơn Pos nào', '', '', x.sale, x.ma, x.tong, 'Dòng ' + x.dong + ' · kênh ' + (x.kenh || '')]); });
  if (chk.length === 1) chk.push(['(không có mục nào cần kiểm tra tay)', '', '', '', '', '', '']);
  return { sum: sum, det: det, chk: chk, detail: _srPureDetailRows_(orders), orders: orders, pure: pure, adj: adjC };
}
function _srPureExport_(){
  var d = _srState.dataB;
  if (!d || !d.orders){ alert('Chưa có dữ liệu Báo cáo B — hãy tải báo cáo trước.'); return; }
  if (typeof XLSX === 'undefined'){ alert('Thiếu thư viện Excel (XLSX).'); return; }
  var x = _srPureBuildSheets_(d);
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(x.sum), 'Tổng hợp theo Sale');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(x.det), 'Đơn đã điều chỉnh');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(x.chk), 'Cần kiểm tra tay');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(x.detail), 'Chi tiết thuần từng đơn');
  XLSX.writeFile(wb, 'BaoCao_Pos_DonThuan_DoiChieu_' + _ymd(new Date()) + '.xlsx');
}

// ═══════════════════════════════════════════════════════════════════════════
// BÁO CÁO CHECK NGƯỢC BASE (21/10/2026, Duyên: kế toán đối chiếu TỪNG đơn Pos ↔ đơn gốc Base ↔ chia sale, xuất Excel)
// Nguồn: d.orders[].ghepBase (backend trả từng đơn gốc Base đã khớp qua mã bộ đếm ở ghi chú Pos) + saleShares (tỷ lệ chia).
// Chỉ liệt kê đơn Pos ĐÃ GHÉP được với Base (có ghepBase). Đơn có mã nhưng không khớp / trùng đơn gốc / gốc bị loại nằm ở sheet "Cần kiểm tra tay".
// ═══════════════════════════════════════════════════════════════════════════
function _srBcOrders_(d){ return ((d && d.orders) || []).filter(function(o){ return o.ghepBase && o.ghepBase.length; }); }
function _srBcBaseSum_(o){ return (o.ghepBase || []).reduce(function(s, b){ return s + (b.tinh ? (Number(b.giaTri) || 0) : 0); }, 0); }
// 2026-11-13: + giaTriPosPhu = các dòng Pos CÙNG SĐT + CÙNG bộ mã (1 đơn Pos bị tách nhiều dòng trong "dữ liệu đơn", vd #M47323 "62T11 + 79T11/2026" = 8.123.000 + 5.850.000) — backend chỉ ghép dòng đầu với Base nên trước đây so 8.123.000 với tổng Base 13.973.000 và báo lệch sai.
function _srBcPosVal_(o){ return ((o.giaTriPos !== undefined && o.giaTriPos !== null) ? (Number(o.giaTriPos) || 0) : (Number(o.giaTriSauGiam) || 0)) + (Number(o.giaTriPosPhu) || 0); }
function _srBcQuayTxt_(o){ return (o.saleRatio && Number(o.saleRatio) !== 1) ? ('Quầy ' + Math.round(Number(o.saleRatio) * 100) + '%') : ''; }
// Dựng 3 bảng dữ liệu (mảng-của-mảng, dòng đầu là tiêu đề) + tổng. Tiền của đơn (Giá Pos / Tổng Base / Chênh) CHỈ ghi ở dòng đầu mỗi đơn để SUM cột không bị cộng lặp.
// Duyên 2026-11-09: Base > Pos đúng 40.000đ = tiền SHIP khách trả (Base cộng ship, Pos không) → coi là KHỚP, không báo lệch. Chỉ chiều Base cao hơn; muốn thêm mức ship khác thì thêm vào mảng này.
var _SRBC_SHIP_FEES_ = [40000];
// Phí bảo hiểm 1% đơn trên 6 triệu: Pos = Base + ~1% Base (làm tròn chục nghìn, vd Base 6.033.000 → Pos 6.093.000, chênh −60.000) → cũng KHỚP (Duyên xác nhận 2026-11-09). Chỉ chiều Pos CAO hơn Base, Base ≥ 6.000.000, sai số ≤ 5.000đ.
// Nhan NGUYEN NHAN gon cho 1 dong lech (Duyen 18/11: khoi doc tay). Tra mang chuoi, uu tien tu tren xuong; rong = chua ro.
// Chi GOI Y de nguoi check biet nhin vao dau — KHONG doi so tien/cach tinh.
function _srBcCause_(o){
  var posV = _srBcPosVal_(o), baseV = _srBcBaseSum_(o), diff = baseV - posV, out = [];
  var gb = o.ghepBase || [];
  var txt = (String(o.ghiChu || '') + ' ' + gb.map(function(x){ return (x.trangThai || '') + ' ' + (x.sanPham || ''); }).join(' ')).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
  if (/bao hanh|\bbh\b|tien cong|chi phi|len lai|\bdoi (hang|size|mau|sp|san pham|nhan|vong|day|lai)/.test(txt)) out.push('Đơn bảo hành / chi phí / đổi — Base thường ghi số khác');
  if (gb.length && baseV === 0 && posV > 0) out.push('Base nhập 0đ (hoặc mọi đơn gốc Base bị loại) — kiểm tra đơn Base');
  else if (gb.some(function(x){ return !x.tinh; }) && gb.some(function(x){ return x.tinh; })) out.push('Có đơn gốc Base bị loại (Thất bại…) nên Base chỉ tính phần còn lại');
  if (o.posBoQuaRows) out.push('Đã bỏ qua ' + o.posBoQuaRows + ' dòng Pos trùng (' + fmt(Math.round(o.posBoQuaGia || 0)) + 'đ) — nghi dòng lặp');
  if (baseV > 0 && posV > 0 && Math.abs(posV - 2 * baseV) <= Math.max(1, baseV * 0.01)) out.push('Pos gấp đôi Base — nghi dòng Pos lặp');
  else if (baseV > 0 && posV > 0 && Math.abs(baseV - 2 * posV) <= Math.max(1, posV * 0.01)) out.push('Base gấp đôi Pos — nghi Pos thiếu 1 dòng');
  if (!out.length) {
    if (diff > 1) out.push(gb.length > 1 ? 'Base lớn hơn Pos (' + gb.length + ' đơn gốc Base)' : 'Base lớn hơn Pos — Pos thiếu tiền hoặc Base nhập dư');
    else if (diff < -1) out.push(gb.length > 1 ? 'Pos lớn hơn Base (' + gb.length + ' đơn gốc Base)' : 'Pos lớn hơn Base — Base nhập thiếu hoặc Pos có phụ phí');
  }
  return out;
}
function _srBcIsLech_(diff, baseV){   // diff = Base − Pos
  if (Math.abs(diff) <= 1) return false;
  if (baseV >= 6000000 && diff < 0 && Math.abs(-diff - baseV * 0.01) <= 5000) return false;
  for (var k = 0; k < _SRBC_SHIP_FEES_.length; k++) if (Math.abs(diff - _SRBC_SHIP_FEES_[k]) <= 1) return false;
  return true;
}
function _srBcBuild_(orders){
  var detail = [['STT đơn Pos', 'Dòng trong sheet "dữ liệu đơn"', 'Ngày Pos', 'Khách', 'SĐT', 'Nguồn đơn', 'Thẻ Pos (nguyên văn)', 'Giá Pos gốc (1 lần/đơn)', 'Ghi chú Pos', 'Mã bộ đếm đã khớp',
    'Dòng trong DT TỔNG (Base)', 'Mã Base', 'Ngày tạo Base', 'Người tạo Base', 'Sale bán (Base)', 'Trạng thái Base', 'Giá trị đơn gốc Base', 'Có tính doanh thu?', 'Tổng Base được tính (1 lần/đơn)', 'Chênh Base − Pos (1 lần/đơn)', 'Phần còn lại tính theo Thẻ Pos (1 lần/đơn)', 'Sale nhận phần còn lại (Thẻ Pos)', 'Doanh thu tính = Base + phần còn lại (1 lần/đơn)', 'Nguyên nhân lệch (gợi ý, 1 lần/đơn)']];
  var chia = [['STT đơn Pos', 'Dòng trong sheet "dữ liệu đơn"', 'Ngày Pos', 'Khách', 'SĐT', 'Sale', 'Phần chia (%)', 'Tiền chia (đơn gốc Base + phần còn lại theo Thẻ Pos)', 'Ghi chú']];
  var tot = { don: 0, pos: 0, base: 0, lech: 0, du: 0 };
  (orders || []).forEach(function(o, i){
    var posV = _srBcPosVal_(o), baseV = _srBcBaseSum_(o);
    tot.don++; tot.pos += posV; tot.base += baseV; tot.du += Number(o.ghepDu) || 0;
    if (_srBcIsLech_(baseV - posV, baseV)) tot.lech++;
    (o.ghepBase || []).forEach(function(b, k){
      var first = k === 0;
      detail.push([i + 1, o.posRow || '', o.ngayTaoDon || '', o.khachHang || '', o.soDienThoai || '', o.nguonDon || '', o.theSale || '', first ? Math.round(posV) : '', o.ghiChu || '', (o.ghepCodes || []).join(', '),
        b.dong || '', b.ma || '', b.ngay || '', b.nguoiTao || '', b.saleBan || '', b.trangThai || '', Math.round(Number(b.giaTri) || 0), b.tinh ? 'Có' : 'Không (đơn Base bị loại)',
        first ? Math.round(baseV) : '', first ? Math.round(baseV - posV) : '',
        first && o.ghepDu ? Math.round(Number(o.ghepDu)) : '', first ? (o.ghepDuSale || '') : '', first ? Math.round(baseV + (Number(o.ghepDu) || 0)) : '',
        first && _srBcIsLech_(baseV - posV, baseV) ? _srBcCause_(o).join('; ') : '']);   // 2026-11-18 bước 3: cùng nhãn với cột trên màn hình; đơn khớp để trống
    });
    _srOrderShares_(o, 'adj').forEach(function(x){
      chia.push([i + 1, o.posRow || '', o.ngayTaoDon || '', o.khachHang || '', o.soDienThoai || '', x.name, Math.round(x.frac * 1000) / 10, Math.round(x.giaTri), _srBcQuayTxt_(o)]);
    });
  });
  return { detail: detail, chia: chia, tot: tot };
}
// Sheet "Cần kiểm tra tay": mã có nhưng không khớp Base / mã trùng đơn gốc / đơn Pos bị bỏ vì gốc Base đã Thất bại / nghi ghép nhưng chưa ghép.
function _srBcCheckRows_(d){
  var chk = [['Nhóm', 'Ngày', 'SĐT', 'Khách / Thẻ sale', 'Mã bộ đếm', 'Giá Pos', 'Ghi chú / chi tiết']];
  var g = (d && d.ghep) || {};
  (g.khongKhop || []).forEach(function(x){ chk.push(['Có mã bộ đếm nhưng KHÔNG khớp Base (đang tính theo Thẻ Pos)', x.ngay, x.sdt, '', (x.maCoDon || []).join(', '), '', (x.ghiChu || '') + (x.maKhongTim && x.maKhongTim.length ? ' — mã không tìm thấy: ' + x.maKhongTim.join(', ') : '')]); });
  (g.trungDonGoc || []).forEach(function(x){ chk.push(['Mã trùng đơn gốc Base đã dùng cho đơn Pos khác (đang tính theo Thẻ Pos)', x.ngay, x.sdt, '', (x.maCoDon || []).join(', '), '', x.ghiChu || '']); });
  (g.gocBiLoaiList || []).forEach(function(x){ chk.push(['Đơn Pos BỊ BỎ khỏi doanh thu vì mọi đơn gốc Base đã Thất bại', x.ngay, x.sdt, (x.khach || '') + (x.theSale ? ' / ' + x.theSale : ''), (x.ma || []).join(', '), x.giaPos, x.ghiChu || '']); });
  ((d && d.ghepCheck && d.ghepCheck.list) || []).forEach(function(x){ chk.push(['Nghi ghép nhưng CHƯA ghép (≥2 mã / chữ "ghép")', x.ngay, x.sdt, x.theSale, (x.ma || []).join(', '), x.gia, x.ghiChu || '']); });
  if (chk.length === 1) chk.push(['(không có mục nào cần kiểm tra tay)', '', '', '', '', '', '']);
  return chk;
}
// ═══ SỬA TAY TIỀN TỪNG SALE NGAY TRONG BẢNG CHECK NGƯỢC BASE (Duyên 2026-11-09) ═══
// Đơn Pos ghép Base LỆCH giá mà có ≥2 sale: hệ thống chia theo tỷ lệ chưa chuẩn thì Admin nhập tay tiền 1 sale, các sale còn lại TỰ BÙ cho đủ tổng
// (vd đơn 5tr: nhập sale A 3tr → sale B tự = 2tr). Lưu = cùng cơ chế nút "🛠 Đơn lệch Pos–Base": Settings acctSplitExtra, mỗi sale 1 dòng {code, sales:[tên], tong}.
// Đơn quầy (saleRatio ≠ 1) KHÔNG sửa ở đây (tổng đã nhân tỷ lệ quầy) — dùng nút "🛠 Đơn lệch Pos–Base".
var _SR_BC_LIM_ = 100;
function _srBcEditable_(o){
  if (typeof _srIsAdmin_ !== 'function' || !_srIsAdmin_()) return null;
  if (o.saleRatio && Number(o.saleRatio) !== 1) return null;
  var sh = _srOrderShares_(o, 'adj').filter(function(x){ return x.name !== _SR_UNASSIGNED_; });
  var code = (o.ghepCodes && o.ghepCodes[0]) || '';
  if (sh.length < 2 || !code) return null;
  var amts = sh.map(function(x){ return Math.round(x.giaTri); });
  return { code: code, names: sh.map(function(x){ return x.name; }), amts: amts, total: amts.reduce(function(a, b){ return a + b; }, 0) };
}
// Đặt tiền sale thứ k = val (0..total); phần còn lại chia cho các sale KHÁC theo tỷ lệ số hiện có (đều nhau nếu đang 0), sale cuối nhận số dư làm tròn → tổng luôn = total.
function _srBcRebalance_(amts, total, k, val){
  var n = amts.length, v = Math.max(0, Math.min(total, Math.round(Number(val) || 0))), out = amts.slice(), others = [], i;
  for (i = 0; i < n; i++) if (i !== k) others.push(i);
  out[k] = v;
  var rest = total - v, base = others.reduce(function(s, j){ return s + amts[j]; }, 0), used = 0;
  others.forEach(function(j, idx){
    if (idx === others.length - 1){ out[j] = rest - used; return; }
    var part = base > 0 ? Math.round(rest * amts[j] / base) : Math.round(rest / others.length);
    out[j] = part; used += part;
  });
  return out;
}
function _srBcEditState_(i){
  var st = _srState.bcEdit = _srState.bcEdit || {}, o = (_srState.bcView || [])[i];
  if (!o) return null;
  var ed = _srBcEditable_(o); if (!ed) return null;
  var cur = st[ed.code];
  if (!cur || cur.names.join('|') !== ed.names.join('|') || cur.total !== ed.total) cur = st[ed.code] = { names: ed.names, total: ed.total, amts: ed.amts.slice(), orig: ed.amts.slice(), dirty: false };
  cur.code = ed.code;
  return cur;
}
function _srBcSumHtml_(cur){
  var sum = cur.amts.reduce(function(a, b){ return a + b; }, 0);
  return cur.dirty ? 'Tổng <b>' + _srMoney(sum) + '</b> = tổng đơn ' + _srMoney(cur.total) + (sum === cur.total ? ' ✓' : ' <span style="color:#c00">(lệch ' + _srMoney(sum - cur.total) + ')</span>') : 'Tổng đơn <b>' + _srMoney(cur.total) + '</b> — nhập tiền 1 sale, sale còn lại tự bù';
}
function _srBcEdit_(i, k, v){
  var cur = _srBcEditState_(i); if (!cur) return;
  cur.amts = _srBcRebalance_(cur.amts, cur.total, k, String(v || '').replace(/[^0-9]/g, ''));
  cur.dirty = true;
  cur.amts.forEach(function(a, j){ if (j === k) return; var el = document.getElementById('sr-bc-in-' + i + '-' + j); if (el) el.value = fmt(a); });
  var s = document.getElementById('sr-bc-sum-' + i); if (s) s.innerHTML = _srBcSumHtml_(cur);
}
function _srBcReset_(i){
  var cur = _srBcEditState_(i); if (!cur) return;
  cur.amts = cur.orig.slice(); cur.dirty = false;
  cur.amts.forEach(function(a, j){ var el = document.getElementById('sr-bc-in-' + i + '-' + j); if (el) el.value = fmt(a); });
  var s = document.getElementById('sr-bc-sum-' + i); if (s) s.innerHTML = _srBcSumHtml_(cur);
}
function _srBcEditCellHtml_(i, o){
  var cur = _srBcEditState_(i); if (!cur) return '';
  var h = cur.names.map(function(nm, k){
    return '<div style="display:flex;gap:6px;align-items:center;margin:2px 0"><span style="min-width:92px">' + esc(nm) + '</span>' +
      '<input type="text" inputmode="numeric" id="sr-bc-in-' + i + '-' + k + '" value="' + fmt(cur.amts[k]) + '" oninput="_srBcEdit_(' + i + ',' + k + ',this.value)" onchange="this.value=fmt(parseInt(String(this.value).replace(/[^0-9]/g,\'\'),10)||0)" style="width:110px;text-align:right;padding:3px 6px;border:1px solid var(--border);border-radius:6px"> đ</div>';
  }).join('');
  return h + '<div id="sr-bc-sum-' + i + '" style="margin:3px 0;color:var(--muted)">' + _srBcSumHtml_(cur) + '</div>' +
    '<button type="button" class="btn sm primary" onclick="_srBcSave_(' + i + ')">💾 Lưu chia tay</button> <button type="button" class="btn sm" onclick="_srBcReset_(' + i + ')">↺ Hoàn tác</button>';
}
async function _srBcSave_(i){
  var cur = _srBcEditState_(i); if (!cur) return;
  var sum = cur.amts.reduce(function(a, b){ return a + b; }, 0);
  if (sum !== cur.total){ toast('❌ Tổng các sale (' + fmt(sum) + ') chưa bằng tổng đơn (' + fmt(cur.total) + ')'); return; }
  var rows = [];
  cur.names.forEach(function(nm, k){ if (cur.amts[k] > 0) rows.push({ sales: [nm], tong: cur.amts[k] }); });
  if (!rows.length){ toast('❌ Chưa có sale nào có tiền'); return; }
  var txt = cur.names.map(function(nm, k){ return nm + ': ' + fmt(cur.amts[k]) + 'đ'; }).join('\n');
  if (typeof confirm === 'function' && !(await uiConfirm('Lưu chia tay đơn ' + cur.code + '?\n\n' + txt + '\n\nTổng ' + fmt(cur.total) + 'đ. Từ giờ đơn này tính theo số bạn nhập (ưu tiên hơn ghép Base).'))) return;
  try{
    var old = await _splitFixGetExtra_();
    await _splitFixPutExtra_(splitFixMergeExtra_(old, cur.code, rows));
    delete _srState.bcEdit[cur.code];
    toast('✅ Đã lưu chia tay ' + cur.code + ' — đang tính lại báo cáo');
    if (typeof _srLoad === 'function') _srLoad();
  }catch(e){ toast('❌ Chưa lưu được: ' + (e && e.message || e)); }
}
function _srBaseCheckPanelHtml_(d){
  if (!d || !d.orders) return '';
  var orders = _srBcOrders_(d), g = d.ghep || {};
  var b = _srBcBuild_(orders), t = b.tot;
  // Duyên 2026-11-09: màn hình CHỈ hiện đơn Pos lệch Base (|Base − Pos| > 1đ, cùng ngưỡng tô đỏ + t.lech) để check tay/chia tiền tay; đơn khớp thì ẩn. Xếp lệch lớn nhất lên đầu. Excel xuất vẫn đủ mọi đơn ghép.
  var lechOrders = orders.filter(function(o){ return _srBcIsLech_(_srBcBaseSum_(o) - _srBcPosVal_(o), _srBcBaseSum_(o)); })
    .sort(function(x, y){ return Math.abs(_srBcBaseSum_(y) - _srBcPosVal_(y)) - Math.abs(_srBcBaseSum_(x) - _srBcPosVal_(x)); });
  var lechTot = lechOrders.reduce(function(sum, o){ return sum + (_srBcBaseSum_(o) - _srBcPosVal_(o)); }, 0);
  var h = '<div class="dash-section-title" style="margin-top:26px">🔁 Báo cáo check ngược Base <span style="font-weight:400;color:var(--muted);font-size:11px">(đơn Pos đã ghép với đơn gốc Base qua mã bộ đếm ở ghi chú — CHỈ hiện đơn Pos lệch Base để check tay &amp; chia tiền tay; đơn khớp thì ẩn)</span></div>';
  h += '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Đơn Pos đã ghép: <b>' + fmt(t.don) + '</b> · Giá Pos gốc <b>' + _srMoney(t.pos) + '</b> · Doanh thu theo Base <b>' + _srMoney(t.base) + '</b> · Chênh <b>' + _srMoney(t.base - t.pos) + '</b> · <span style="color:#c00">Đơn lệch cần check tay <b>' + fmt(lechOrders.length) + '</b> (tổng chênh <b>' + _srMoney(lechTot) + '</b>)</span>' + (t.du ? ' · Phần còn lại tính theo Thẻ Pos <b>' + _srMoney(t.du) + '</b>' : '') +
    ' · Cần kiểm tra tay: không khớp <b>' + fmt(g.khongKhopCount || 0) + '</b>, trùng đơn gốc <b>' + fmt(g.trungDonGocCount || 0) + '</b>, gốc Base Thất bại (đơn Pos bị bỏ) <b>' + fmt(g.gocBiLoai || 0) + '</b>, nghi ghép chưa ghép <b>' + fmt((d.ghepCheck && d.ghepCheck.count) || 0) + '</b>.' +
    (g.ngChuaCapNhatCount ? ' <span title="Mã NG = đơn kênh nguồn. Chưa cập nhật báo cáo kênh nguồn lên Base thì đơn vẫn tính theo Thẻ Pos (nhân viên trên thẻ) như bình thường — không phải lỗi.">ℹ Đơn mã NG chưa có trên Base (tính theo Thẻ Pos): <b>' + fmt(g.ngChuaCapNhatCount) + '</b>.</span>' : '') + ' ' +
    '<button class="btn sm" onclick="_srBaseCheckExport_()">📥 Xuất Excel check ngược Base</button></div>';
  if (!orders.length){ return h + '<div style="font-size:12px;color:var(--muted)">Trong kỳ đang chọn không có đơn Pos nào ghép được với Base (ghi chú Pos cần ≥2 mã bộ đếm).</div>'; }
  if (!lechOrders.length){ return h + '<div style="font-size:12px;color:var(--muted)">✅ Cả ' + fmt(orders.length) + ' đơn Pos ghép Base đều khớp giá với Base — không có đơn nào cần check tay.</div>'; }
  var LIM = _SR_BC_LIM_;
  _srState.bcView = lechOrders.slice(0, LIM);
  h += '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Ngày</th><th>Khách / SĐT</th><th>Thẻ Pos</th><th style="text-align:right">Giá Pos gốc</th><th style="text-align:right">Theo Base</th><th style="text-align:right">Chênh</th><th style="min-width:190px">Nguyên nhân (gợi ý)</th><th style="min-width:320px">Đơn gốc Base (mã · kênh · sale · sản phẩm)</th><th style="min-width:230px">Chia sale (theo Base) — Admin sửa tay</th></tr></thead><tbody>';
  _srState.bcView.forEach(function(o, oi){
    var posV = _srBcPosVal_(o), baseV = _srBcBaseSum_(o), lech = baseV - posV;
    // Mỗi đơn gốc Base = 1 khối riêng (Duyên 2026-11-09): mã · ngày · KÊNH · SALE BASE · người tạo · giá, dòng dưới = SẢN PHẨM/nội dung đơn Base, để check ngược từng đơn.
    var src = (o.ghepBase || []).map(function(x){
      var gv = fmt(Math.round(Number(x.giaTri) || 0));
      return '<div style="padding:3px 0;border-bottom:1px dashed var(--border)"><b>' + esc(x.ma || '') + '</b>' + (x.ngay ? ' · ' + esc(x.ngay) : '') + (x.kenh ? ' · <span title="Kênh bán trên Base">📣 ' + esc(x.kenh) + '</span>' : '') +
        '<br>Sale Base: <b>' + esc(x.saleBan || '(chưa gán)') + '</b> · tạo: ' + esc(x.nguoiTao || '?') + ' · <b>' + gv + 'đ</b>' + (x.trangThai ? ' · ' + esc(x.trangThai) : '') + (x.tinh ? '' : ' <span style="color:#c00">(bị loại: ' + esc(x.trangThai || '') + ')</span>') +
        (x.sanPham ? '<br><span style="color:var(--muted)">🛒 ' + esc(x.sanPham) + '</span>' : '') + '</div>';
    }).join('');
    var sh = _srOrderShares_(o, 'adj').map(function(x){ return esc(x.name) + ' ' + fmt(Math.round(x.giaTri)) + ' (' + (Math.round(x.frac * 1000) / 10) + '%)'; }).join('<br>') + (_srBcQuayTxt_(o) ? '<br><i>' + esc(_srBcQuayTxt_(o)) + '</i>' : '');
    var edCell = _srBcEditCellHtml_(oi, o);
    if (edCell) sh = '<div style="color:var(--muted);margin-bottom:3px">✏️ Admin sửa tay:</div>' + edCell;
    h += '<tr><td>' + esc(o.ngayTaoDon || '') + '</td><td>' + _custLinkHtml_(o.soDienThoai, esc(o.khachHang || '') + '<br><span style="color:var(--muted)">' + esc(o.soDienThoai || '') + '</span>') + '</td><td>' + esc(o.theSale || '') + (o.sanPham ? '<br><span style="color:var(--muted);font-size:11px">🛒 ' + esc(String(o.sanPham).substring(0, 120)) + '</span>' : '') + '</td>' +
      '<td style="text-align:right">' + _srMoney(posV) + (o.giaTriPosPhu ? '<br><span style="color:var(--muted);font-size:11px" title="Đơn Pos này nằm ở ' + ((o.posPhuRows || 0) + 1) + ' dòng cùng SĐT + cùng mã bộ đếm; đã cộng dòng còn lại">gồm ' + ((o.posPhuRows || 0) + 1) + ' dòng Pos</span>' : '') + (o.posBoQuaRows ? '<br><span style="color:var(--muted);font-size:11px" title="Dòng Pos cùng SĐT + cùng mã bộ đếm nhưng cộng vào không làm gần Base hơn (nghi dòng lặp) nên KHÔNG cộng; kiểm tra tay nếu nghi ngờ">bỏ qua ' + o.posBoQuaRows + ' dòng Pos trùng (' + _srMoney(o.posBoQuaGia || 0) + ')</span>' : '') + '</td><td style="text-align:right">' + _srMoney(baseV) + '</td><td style="text-align:right;' + (Math.abs(lech) > 1 ? 'color:#c00;font-weight:600' : '') + '">' + _srMoney(lech) + '</td><td style="font-size:11.5px">' + (_srBcCause_(o).map(function(c){ return '<div style="padding:1px 0">• ' + esc(c) + '</div>'; }).join('') || '<span style="color:var(--muted)">chưa rõ — kiểm tra tay</span>') + '</td><td style="font-size:11.5px">' + src + '</td><td style="font-size:11.5px">' + sh + '</td></tr>';
  });
  h += '</tbody></table></div>';
  if (lechOrders.length > LIM) h += '<div style="font-size:11.5px;color:var(--muted);margin-top:6px">Đang hiện ' + LIM + '/' + fmt(lechOrders.length) + ' đơn lệch (lệch lớn nhất trước) — bấm <b>Xuất Excel</b> để xem đủ.</div>';
  return h;
}
function _srBaseCheckExport_(){
  var d = _srState.dataB;
  if (!d || !d.orders){ alert('Chưa có dữ liệu Báo cáo B — hãy tải báo cáo trước.'); return; }
  if (typeof XLSX === 'undefined'){ alert('Thiếu thư viện Excel (XLSX).'); return; }
  var orders = _srBcOrders_(d), b = _srBcBuild_(orders), t = b.tot, g = d.ghep || {};
  var pure = _srPureCalc_(orders, 'pure'), adj = _srPureCalc_(orders, 'adj'), pm = {}, am = {}, names = [];
  pure.rows.forEach(function(r){ pm[r.name] = r; if (names.indexOf(r.name) < 0) names.push(r.name); });
  adj.rows.forEach(function(r){ am[r.name] = r; if (names.indexOf(r.name) < 0) names.push(r.name); });
  names.sort(function(x, y){ return ((am[y] || {}).giaTri || 0) - ((am[x] || {}).giaTri || 0); });
  var z = { orders: 0, giaTri: 0 };
  var bySale = [['Sale', 'Số đơn (chia theo Thẻ Pos)', 'Giá trị (theo Thẻ Pos, giá Pos gốc)', 'Số đơn (theo đơn gốc Base)', 'Giá trị (theo đơn gốc Base)', 'Chênh số đơn', 'Chênh giá trị (Base − Thẻ Pos)']];
  names.forEach(function(n){ var p = pm[n] || z, a = am[n] || z; bySale.push([n, p.orders, Math.round(p.giaTri), a.orders, Math.round(a.giaTri), a.orders - p.orders, Math.round(a.giaTri - p.giaTri)]); });
  var ov = [['Chỉ tiêu', 'Giá trị'],
    ['Ngày xuất', new Date().toLocaleString('vi-VN')],
    ['Số đơn Pos đã ghép với Base (trong kỳ đang chọn)', t.don],
    ['Tổng giá Pos gốc của các đơn này', Math.round(t.pos)],
    ['Tổng doanh thu theo đơn gốc Base (chỉ đơn Base còn tính)', Math.round(t.base)],
    ['Chênh (Base − Pos)', Math.round(t.base - t.pos)],
    ['Số đơn Pos có giá lệch Base (> 1đ)', t.lech],
    ['Đơn Pos có mã bộ đếm (≥2 mã)', g.donCoMa || 0],
    ['— đã ghép được', g.daGhep || 0],
    ['— có mã nhưng KHÔNG khớp Base', g.khongKhopCount || 0],
    ['— mã trùng đơn gốc đã dùng', g.trungDonGocCount || 0],
    ['— bị bỏ vì mọi đơn gốc Base Thất bại', g.gocBiLoai || 0],
    ['— mã NG (kênh nguồn) chưa có trên Base → tính theo Thẻ Pos (không phải lỗi)', g.ngChuaCapNhatCount || 0],
    ['Nghi ghép nhưng CHƯA ghép', (d.ghepCheck && d.ghepCheck.count) || 0],
    // CHAN DOAN khi "da ghep duoc" = 0: backend doc Base (DT TONG) co that bai khong? (cotBase: -1 = khong tim thay cot ma bo dem, -2 = loi khi doc, so >= 0 = cot da dung)
    ['Chẩn đoán — cột mã bộ đếm trên Base (−1: không thấy cột, −2: lỗi đọc)', g.cotBase === undefined || g.cotBase === null ? '(backend chưa trả — cần deploy bản mới)' : g.cotBase],
    ['Chẩn đoán — lỗi đọc Base', g.loi ? String(g.loi) : '(không có)'],
    ['Chẩn đoán — thời gian đọc Base (ms)', g.msDocBase === undefined ? '' : g.msDocBase],
    ['Chẩn đoán — phiên bản dò cột (bodem-u-v3 = bản mới đã chạy)', g.ver || '(không có → backend CŨ hoặc dữ liệu cũ: bấm Lọc lại rồi xuất)'],
    ['Chẩn đoán — chi tiết dò cột Base (dòng/cột sheet, cột có nhiều mã nhất)', g.dbgBase ? JSON.stringify(g.dbgBase) : '(không có — kết quả dò lấy từ cache, hoặc backend cũ)'],
    ['', ''],
    ['Cách đọc', 'Sheet "Check ngược từng đơn": mỗi dòng = 1 đơn Pos × 1 đơn gốc Base; các cột tiền của đơn Pos chỉ ghi ở dòng đầu mỗi đơn nên SUM cột không bị lặp.'],
    ['', 'Sheet "Chia theo sale": phần tiền từng sale của mỗi đơn Pos theo đơn gốc Base (đã gồm quầy 30/70 nếu có). Lọc cột Sale rồi SUM "Tiền chia" = số trên bảng Theo Sale.'],
    ['', 'Đơn Pos KHÔNG có trong sheet này: đơn không ghi mã bộ đếm hoặc chỉ 1 mã (tính thuần theo Thẻ Pos).']];
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(ov), 'Tổng quan');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(b.detail), 'Check ngược từng đơn');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(b.chia), 'Chia theo sale');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(bySale), 'Tổng theo sale (đơn ghép)');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(_srBcCheckRows_(d)), 'Cần kiểm tra tay');
  XLSX.writeFile(wb, 'BaoCao_Pos_CheckNguocBase_' + _ymd(new Date()) + '.xlsx');
}

// ── CHOT THANG POS + TRU HOAN/HUY THANG TRUOC (quy tac 5, Duyen 10/2026) — chi Admin ──
// Chua chot thang truoc thi KHONG tru gi: cac bao cao giu nguyen. Xem ghi chu o closePosMonth_/posMonthAdjust_ (gas_v13.js).
function _srPosMonthPanelHtml_(){
  if (!_srIsAdmin()) return '';
  var now = new Date();
  var cur = now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  var pd = new Date(now.getFullYear(), now.getMonth()-1, 1);
  var prev = pd.getFullYear()+'-'+String(pd.getMonth()+1).padStart(2,'0');
  // Cuối tháng (hôm nay là ngày cuối) → mặc định chốt CHÍNH tháng này (Duyên 2026-11-02); các ngày khác mặc định chốt tháng trước.
  var isLastDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()+1).getDate() === 1;
  var closeDef = isLastDay ? cur : prev;
  var st = 'padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)';
  return '<div class="dash-section-title" style="margin-top:22px">🔒 Chốt tháng Pos &amp; báo cáo đơn hoàn/hủy tháng trước</div>'+
    '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Báo cáo Pos <b>luôn hiện đủ doanh thu chuẩn</b> của tháng (đơn hoàn/hủy trong tháng vốn không tính). Làm vào <b>ngày cuối tháng</b> (hoặc mùng 1), sau khi cập nhật đủ dữ liệu: bấm <b>Chốt tháng</b> để lưu mốc; '+
    'từ đó, khi xem đúng tháng kế tiếp, Báo cáo B có thêm <b>báo cáo các đơn hoàn/hủy của tháng đã chốt</b> ngay dưới bảng <b>Theo Sale</b> (chỉ liệt kê để đối chiếu, <b>không trừ</b> vào doanh thu). Chưa chốt thì không có báo cáo này.</div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:10px">'+
      '<span style="font-size:12px">Chốt tháng:</span><input type="month" id="sr-posm-close" value="'+closeDef+'" style="'+st+'">'+
      '<button class="btn sm" onclick="_srPosMonthClose_()">🔒 Chốt tháng này làm mốc</button>'+
    '</div>';
}
// Chạy lại RIÊNG phần trừ điểm khi chốt tháng (admin; idempotent: đơn đã trừ rồi thì bỏ qua) — hệ thống TỰ gọi khi lúc chốt phần điểm báo lỗi.
async function _srLoyaltyCloseRetry_(month){
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'loyaltyCloseMonth', month: month }) });
    var d = await r.json();
    if (!d || !d.ok){ toast('❌ Chưa trừ được điểm đơn CRM Hủy/Hoàn: '+((d&&d.error)||'lỗi')+'. Bấm Chốt tháng lại sau (sẽ tự trừ nốt).'); return; }
    toast(Number(d.orders) > 0 ? '✓ Đã trừ '+Number(d.points)+' điểm của '+Number(d.orders)+' đơn CRM Hủy/Hoàn' : '✓ Không còn đơn Hủy/Hoàn nào chờ trừ điểm');
  } catch(e){ toast('❌ Lỗi: '+e.message); }
}
async function _srPosMonthClose_(force){
  var month = (document.getElementById('sr-posm-close')||{}).value;
  if (!month){ toast('Chọn tháng cần chốt'); return; }
  if (!force && !(await uiConfirm('Chốt doanh thu Pos tháng '+month+' làm mốc?\n\nChỉ nên chốt khi đã cập nhật ĐỦ dữ liệu tháng này. Sau khi chốt, đơn tháng '+month+' bị hoàn/hủy về sau sẽ bị trừ vào doanh thu tháng kế tiếp.\n\nĐồng thời TRỪ điểm đã tích của các đơn CRM bị Hủy/Hoàn đến hết tháng này.'))) return;
  try {
    var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'closePosMonth', month: month, force: !!force }) });
    var d = await r.json();
    if (d && d.needForce){ if ((await uiConfirm(d.error+'\n\nGhi đè mốc cũ?'))) return _srPosMonthClose_(true); return; }
    if (!d || !d.ok){ toast('❌ '+((d&&d.error)||'Chốt thất bại')); return; }
    var ly = d.loyalty, lyMsg = (ly && ly.ok && Number(ly.orders) > 0) ? ' · đã trừ '+Number(ly.points)+' điểm của '+Number(ly.orders)+' đơn CRM Hủy/Hoàn' : '';
    toast('✓ Đã chốt tháng '+d.month+' — tổng '+_srMoney(d.total)+' ('+d.saleCount+' sale)'+lyMsg);
    if (ly && ly.ok === false){
      // Hệ thống TỰ chạy lại 1 lần phần trừ điểm (action admin loyaltyCloseMonth, idempotent — đơn đã trừ thì bỏ qua), không bắt người dùng bấm gì thêm.
      toast('⚠ Phần trừ điểm đơn CRM Hủy/Hoàn lỗi ('+(ly.error||'lỗi')+') — hệ thống đang tự chạy lại…');
      await _srLoyaltyCloseRetry_(d.month);
    }
    try { _srLoad(); } catch(e2){}   // tải lại màn đang xem (K); Báo cáo B không còn bị trừ nên không cần nhảy theo mốc
  } catch(e){ toast('❌ Lỗi: '+e.message); }
}
// ── BAO CAO C: SO SANH THEO KY (tuan/thang/quy/tuy chinh) ──
// Bo loc nhanh cho 2 khoang ngay cua Bao cao C che do "Tuy chinh" (ky nay / so voi)
function _srApplyQuickC(which, key){
  if (key === 'custom') return;
  var r = _pkQuickRange(key); if (!r) return;
  if (which === 'cur'){ _srState.cCustomCurFrom = r.from; _srState.cCustomCurTo = r.to; }
  else { _srState.cCustomPrevFrom = r.from; _srState.cCustomPrevTo = r.to; }
  renderSalesReportTab();
}
function renderSalesReportTabC_(wrap, subTabs){
  var pt = _srState.cPeriodType;
  var filters = '';
  filters += '<select onchange="_srState.cPeriodType=this.value;renderSalesReportTab()" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">'+
    '<option value="week"'+(pt==='week'?' selected':'')+'>Theo Tuần (Thứ 2 → CN)</option>'+
    '<option value="month"'+(pt==='month'?' selected':'')+'>Theo Tháng</option>'+
    '<option value="quarter"'+(pt==='quarter'?' selected':'')+'>Theo Quý</option>'+
    '<option value="year"'+(pt==='year'?' selected':'')+'>Theo Năm</option>'+
    '<option value="custom"'+(pt==='custom'?' selected':'')+'>Tùy chỉnh (2 khoảng ngày)</option>'+
    '</select>';

  if (pt !== 'custom'){
    var offKey = pt==='week' ? 'cWeekOffset' : (pt==='month' ? 'cMonthOffset' : (pt==='year' ? 'cYearOffset' : 'cQuarterOffset'));
    var unitLabel = pt==='week' ? 'tuần' : (pt==='month' ? 'tháng' : (pt==='year' ? 'năm' : 'quý'));
    filters += '<div style="display:flex;align-items:center;gap:4px;border:1px solid var(--border);border-radius:6px;padding:2px 4px;background:var(--surface)">'+
      '<button class="btn sm" onclick="_srState.'+offKey+'--;_srApply()" title="Lùi 1 '+unitLabel+'">◀</button>'+
      '<span style="font-size:12px;padding:0 4px;min-width:26px;text-align:center">'+
        (_srState[offKey]===0?'Kỳ này':(_srState[offKey]<0?(-_srState[offKey])+' '+unitLabel+' trước':_srState[offKey]+' '+unitLabel+' sau'))+
      '</span>'+
      '<button class="btn sm" onclick="_srState.'+offKey+'++;_srApply()" title="Tiến 1 '+unitLabel+'">▶</button>'+
      (_srState[offKey]!==0 ? '<button class="btn sm" onclick="_srState.'+offKey+'=0;_srApply()" title="Về kỳ hiện tại">⟲</button>' : '')+
      '</div>';
  } else {
    filters += '<span style="font-size:11px;color:var(--muted)">Kỳ này:</span>'+
      _quickRangeSelectHtml('custom', "_srApplyQuickC('cur',this.value)")+
      '<input type="date" value="'+esc(_srState.cCustomCurFrom)+'" onchange="_srState.cCustomCurFrom=this.value" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">'+
      '<span style="color:var(--muted)">→</span>'+
      '<input type="date" value="'+esc(_srState.cCustomCurTo)+'" onchange="_srState.cCustomCurTo=this.value" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">'+
      '<span style="font-size:11px;color:var(--muted)">so với:</span>'+
      _quickRangeSelectHtml('custom', "_srApplyQuickC('prev',this.value)")+
      '<input type="date" value="'+esc(_srState.cCustomPrevFrom)+'" onchange="_srState.cCustomPrevFrom=this.value" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">'+
      '<span style="color:var(--muted)">→</span>'+
      '<input type="date" value="'+esc(_srState.cCustomPrevTo)+'" onchange="_srState.cCustomPrevTo=this.value" style="padding:5px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface)">';
  }
  filters = _srBarHtml_(filters);

  if (typeof uiReportFrame_ !== 'function'){   // dự phòng: js/76 chưa nạp → giao diện cũ
    wrap.innerHTML = filters + (_srState.loading ? '<div style="color:var(--muted);text-align:center;padding:40px">Đang tải...</div>' : _srRenderC(_srState.dataC));
    return;
  }
  // nhiều mục có tiêu đề riêng → ô bodyHtml của khuôn (js/76): thanh lọc C → nội dung C (KHÔNG sửa _srRenderC nên số liệu không đổi)
  wrap.innerHTML = uiReportFrame_({ id: 'C', barHtml: filters, loading: !!_srState.loading, bodyHtml: _srState.loading ? '' : _srRenderC(_srState.dataC) });
}

function _impParseFile(file, kind){ // kind: 'base' | 'pos'
  return new Promise(function(resolve, reject){
    var reader = new FileReader();
    reader.onload = function(ev){
      try {
        var wb = XLSX.read(ev.target.result, {type:'array'});
        var sheetName = kind === 'base' ? (wb.SheetNames.indexOf('Tất cả') !== -1 ? 'Tất cả' : wb.SheetNames[0]) : wb.SheetNames[0];
        var ws = wb.Sheets[sheetName];
        var aoa = XLSX.utils.sheet_to_json(ws, {header:1, defval:'', raw:false});
        if (!aoa.length) { resolve({ rows: [], warn: 'File rỗng.' }); return; }
        var header = aoa[0];
        // Cắt bỏ các cột header RỖNG ở cuối (cột thừa do file xuất ra, không thuộc dữ liệu thật)
        var lastCol = header.length - 1;
        while (lastCol >= 0 && !String(header[lastCol]||'').trim()) lastCol--;
        var width = lastCol + 1;
        var warn = '';
        if (kind === 'base'){
          if (String(header[0]||'').trim() !== 'Ngày tạo') warn = '⚠️ Cột đầu tiên của file là "'+(header[0]||'(rỗng)')+'" — không phải "Ngày tạo" như file Base chuẩn (sheet "Tất cả"). Kiểm tra lại đúng file chưa trước khi nhập.';
        } else {
          if (String(header[1]||'').trim() !== 'Ngày tạo đơn') warn = '⚠️ Cột B của file là "'+(header[1]||'(rỗng)')+'" — không phải "Ngày tạo đơn" như file Pos chuẩn. Kiểm tra lại đúng file chưa trước khi nhập.';
        }
        var rows = [];
        for (var i = 1; i < aoa.length; i++){
          var row = aoa[i].slice(0, width);
          while (row.length < width) row.push('');
          if (row.every(function(v){ return v === '' || v === null || v === undefined; })) continue;
          rows.push(row);
        }
        resolve({ rows: rows, warn: warn });
      } catch(err){ reject(err); }
    };
    reader.onerror = function(){ reject(new Error('Không đọc được file.')); };
    reader.readAsArrayBuffer(file);
  });
}

async function _impOnFileSelected(input, kind){
  var file = input.files && input.files[0];
  if (!file) return;
  try {
    var res = await _impParseFile(file, kind);
    if (!res.rows.length){ toast('⚠️ Không đọc được dòng dữ liệu nào trong file này.'); return; }
    if (kind === 'base'){ _impState.baseRows = res.rows; _impState.baseFileName = file.name; _impState.baseWarn = res.warn; }
    else { _impState.posRows = res.rows; _impState.posFileName = file.name; _impState.posWarn = res.warn; }
    _impState.result = null;
    renderSalesReportTab();
  } catch(e){
    toast('❌ Lỗi đọc file: ' + e.message);
  }
}

// Doc phan hoi nhap file: neu khong phai JSON (trang loi HTML / "error code: 524") thi bao loi de hieu thay vi "Unexpected token".
async function _impJson_(res, phase){
  var txt = await res.text();
  try { return JSON.parse(txt); }
  catch(e){
    var tail = (phase === 'write')
      ? ' — LẦN NHẬP THẬT: có thể máy chủ đã ghi một phần/đủ dù báo lỗi. KHÔNG nhập lại ngay: mở "Lịch sử nhập" xem lần nhập mới nhất, hoặc bấm nhập lại để xem trước (hệ thống tự bỏ qua đơn đã có).'
      : ' — nếu là "524"/"502" nghĩa là quá thời gian chờ/máy chủ bận; chưa ghi gì với bước xem trước.';
    throw new Error('Máy chủ không trả kết quả hợp lệ (' + (res && res.status ? 'HTTP ' + res.status + ': ' : '') + String(txt).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) + ')' + tail);
  }
}
// Hop xac nhan TRONG TRANG (thay confirm() cua trinh duyet). NGUYEN NHAN GOC (Duyen 2026-10-21: up Base + Pos cung bao "Da huy — chua ghi gi" du khong bam Huy):
// confirm() bi trinh duyet tu dong tra ve false (tab dang o nen / da bam "chan hop thoai" / nhieu hop thoai lien tiep) va KHONG bao gi -> tuong nhu nguoi dung huy.
// Hop trong trang luon cho den khi nguoi dung bam; hien du so lieu xem truoc nen chup gui duoc.
function _impAsk_(title, body, okLabel){
  if (typeof document === 'undefined' || !document.body) return Promise.resolve(confirm(title + '\n\n' + body));
  return new Promise(function(resolve){
    var ov = document.createElement('div');
    ov.id = 'imp-ask-ov';
    ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:16px';
    ov.innerHTML = '<div role="dialog" aria-modal="true" style="background:var(--surface,#fff);color:var(--text,#111);border-radius:10px;max-width:600px;width:100%;max-height:calc(var(--vh,1vh)*88);overflow:auto;padding:18px 20px;box-shadow:0 10px 40px rgba(0,0,0,.3)">'
      + '<div style="font-weight:700;font-size:15px;margin-bottom:10px">' + esc(title) + '</div>'
      + '<div style="white-space:pre-wrap;font-size:13px;line-height:1.55;user-select:text">' + esc(body) + '</div>'
      + '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px">'
      + '<button type="button" class="btn secondary" data-v="0">Hủy</button>'
      + '<button type="button" class="btn primary" data-v="1">' + esc(okLabel || 'Đồng ý') + '</button></div></div>';
    function done(v){ document.removeEventListener('keydown', onKey, true); if (ov.parentNode) ov.parentNode.removeChild(ov); resolve(v); }
    function onKey(e){ if (e.key === 'Escape') { e.preventDefault(); done(false); } }
    ov.addEventListener('click', function(e){ var b = e.target && e.target.closest ? e.target.closest('button[data-v]') : null; if (b) done(b.getAttribute('data-v') === '1'); });
    document.addEventListener('keydown', onKey, true);
    document.body.appendChild(ov);
  });
}
// Goi Apps Script cho nhap file. XEM TRUOC (dryRun) khong ghi gi -> an toan thu lai toi da `retries` lan khi gap 502/524/loi mang/phan hoi khong phai JSON.
// Lan GHI THAT khong thu lai o day (de nguoi dung kiem tra lich su truoc, tranh ghi chong khi may chu da ghi nhung tra loi hong).
async function _impPost_(url, payload, phase, retries){
  var last, n = retries || 0;
  for (var a = 0; a <= n; a++){
    try {
      var res = await fetch(url, { method:'POST', body: JSON.stringify(payload) });
      return await _impJson_(res, phase);
    } catch(e){
      last = e;
      if (a < n) await new Promise(function(r){ setTimeout(r, 2500 * (a + 1)); });
    }
  }
  throw last;
}

// Ve lai bao cao SAU/TRUOC khi nhap file: loi ve (vd 1 bang dang mo gap du lieu null) KHONG duoc lam hong viec nhap file va KHONG duoc hien nhu 'Loi luu file'.
// NGUYEN NHAN GOC (21/10/2026, Duyen: up file Pos 1 thang bao "Cannot read properties of null (reading 'length')"): renderSalesReportTab() duoc goi o dau ham
// (ngoai try) va trong finally -> 1 exception khi ve lai bay ra khoi _impUpload va bi tab 'Up du lieu hang ngay' bao la loi luu, du viec nhap (hoac xem truoc) chua/da xong.
function _impRender_(){ try { renderSalesReportTab(); } catch (e) { console.error('[nhap file] loi ve lai bao cao (da bo qua, khong anh huong viec nhap):', e && e.stack ? e.stack : e); } }
async function _impUpload(kind){
  if (!gsUrl){ toast('❌ Chưa cấu hình URL Google Apps Script.'); return; }
  var rows = kind === 'base' ? _impState.baseRows : _impState.posRows;
  if (!rows || !rows.length) return;
  if (_impState.uploading) return; // chong bam dup -> 2 request cung luc
  _impState.uploading = true; _impRender_();
  try {
    // BƯỚC 1 — XEM TRƯỚC (không ghi gì): backend đếm dòng MỚI / đơn ĐÃ CÓ. Backend cũ chưa hỗ trợ dryRun sẽ trả kết quả ghi thật
    // (không có d0.dryRun) -> không bao giờ ghi 2 lần: dùng kết quả đó luôn như trước.
    var _lbl = kind === 'base' ? 'Base (DT TỔNG)' : 'Pos (dữ liệu đơn)';
    var _isReal = false, d = null;
    // NHAP FILE GOI THANG Apps Script (khong qua Worker/Cloudflare): Cloudflare cat moi request sau ~100 giay (loi 524 "error code: 524"),
    // trong khi doc+doi chieu ca sheet DT TONG co the lau hon -> nhap that bai TRUOC khi cap nhat duoc don (vd don da "That bai" van giu "Dang xu ly").
    var impUrl = (typeof GAS_URL_DIRECT !== 'undefined' && GAS_URL_DIRECT) ? GAS_URL_DIRECT : gsUrl;
    var d0 = await _impPost_(impUrl, { action:'importSheetRows', token: _impTok_(), sheet: kind, rows: rows, dryRun: true, updateExisting: true }, 'preview', 2);
    if (d0.error) throw new Error(d0.error);
    if (d0.dryRun) {
      if (!d0.wouldWrite && !d0.wouldUpdateRows) {
        toast('ℹ️ Không có dòng mới: cả ' + fmt(d0.skippedExisting || 0) + ' đơn trong file đều ĐÃ CÓ trong hệ thống — không ghi gì, dữ liệu cũ giữ nguyên.');
        _impState.result = Object.assign({ kind: kind, written: 0 }, d0);
        return;
      }
      // Duyên 2026-11-11: "cho mình nhập dữ liệu thì nhập luôn đi, không cần hỏi lại" — bỏ hộp xác nhận xem trước; vẫn đã dry-run ở trên để báo 'không có dòng mới'. Dữ liệu cũ vẫn giữ nguyên (chỉ thêm dòng mới + cập nhật ô đổi, có nhật ký).
    } else { _isReal = true; d = d0; }
    if (!_isReal) {
      d = await _impPost_(impUrl, { action:'importSheetRows', token: _impTok_(), sheet: kind, rows: rows, updateExisting: true }, 'write', 0);
    }
    if (d.error) throw new Error(d.error);
    _impState.result = Object.assign({ kind: kind }, d);
    toast('✓ Đã nhập '+fmt(d.written)+' dòng mới'+(d.skippedExisting?', '+fmt(d.skippedExisting)+' đơn ĐÃ CÓ'+(d.updatedRows?' (cập nhật '+fmt(d.updatedRows)+' đơn có thông tin đổi, còn lại bỏ qua)':' (bỏ qua)'):'')+(d.dedupedAfter?' (tự dọn '+fmt(d.dedupedAfter)+' dòng trùng'+(kind==='pos'?' — giống nhau trừ STT/Trạng thái/Ghi chú, đã ghi đè Trạng thái/Ghi chú mới nhất':'')+')':'')+' vào '+(kind==='base'?'DT TỔNG':'dữ liệu đơn')+'.');
    logAudit('import_'+kind, '', '', 'Nhập dữ liệu '+(kind==='base'?'Base':'Pos')+' từ file: +'+d.written+' dòng, cập nhật '+(d.updatedRows||0)+' đơn/'+(d.updatedCells||0)+' ô, loại trùng '+(d.dedupedAfter||0));
    if (kind === 'base'){ _impState.baseRows = null; _impState.baseFileName = ''; _impState.baseWarn = ''; }
    else { _impState.posRows = null; _impState.posFileName = ''; _impState.posWarn = ''; }
    var fi = document.getElementById('imp-file-'+kind); if (fi) fi.value = '';
    _impHist.items = null;   // co lan nhap moi -> tai lai lich su
    // Du lieu goc da doi -> cac bao cao doanh so dang cache tren client (neu co) co the sai lech,
    // xoa de buoc tai lai tu server khi nguoi dung xem lai cac tab bao cao.
    _srState.dataA = _srState.dataB = _srState.dataC = _srState.dataE = _srState.dataF = _srState.dataG = _srState.dataH = null;
  } catch(e){
    // 2026-10-24: 'Failed to fetch' = may chu Apps Script khong tra loi kip (qua thoi gian) -> Google tra trang loi khong co CORS. Viec ghi CO THE da xong 1 phan.
    var _m = String(e && e.message || e);
    if (/failed to fetch|networkerror|load failed/i.test(_m)) _m = 'Máy chủ không trả lời kịp (file nhiều ngày có thể làm Apps Script quá thời gian). Dữ liệu có thể đã ghi MỘT PHẦN — bấm lưu lại ĐÚNG file này (an toàn: đơn đã có sẽ được bỏ qua, không ghi trùng).';
    toast('❌ Nhập lỗi: ' + _m);
  } finally {
    _impState.uploading = false; _impRender_();
  }
}

// ═══ NHẬP "BÁO CÁO NGUỒN" TỪ BASE → CẬP NHẬT KÊNH BÁN (cột M) CỦA DT TỔNG (2026-11-21, Duyên) ═══
// Đơn Pos có nguồn nhưng đơn Base tương ứng chưa có Kênh bán → xuất thêm báo cáo nguồn từ Base rồi nhập ở đây "như update data Base".
// Không biết trước tên cột nên DÒ THEO TÊN TIÊU ĐỀ (bỏ dấu, không phân biệt hoa/thường): cột mã (Mã đơn / ID / Mã bộ đếm — dùng TẤT CẢ cột mã tìm thấy)
// + cột nguồn (Kênh bán / Nguồn). Chỉ gửi các cặp {ma, kenh}; backend `importBaseSource` khớp theo cột T (ID) hoặc U (Mã bộ đếm) của DT TỔNG, chỉ ghi cột M.
// Mã bị Excel đổi sang dạng khoa học (3.46E+14) KHÔNG khớp được → đếm riêng và cảnh báo (xuất lại cột mã dạng văn bản).
var _IMP_SRC_KENH = ['kenh ban', 'kenh nguon', 'nguon don', 'nguon khach', 'nguon', 'kenh'];   // theo thứ tự ưu tiên
var _IMP_SRC_MAX = 50000;   // = BASESRC_MAX_ITEMS ở gas_v13.js
function _impFold_(s){ return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim(); }
function _impIsSrcKeyHeader_(h){ return h === 'id' || /(^| )ma (don|cong viec|bo dem)( |$)/.test(h) || /(^| )bo dem( |$)/.test(h) || /(^| )id (don|cong viec)( |$)/.test(h) || h === 'order id'; }
function _impDetectSrcCols_(aoa){
  var maxScan = Math.min(aoa.length, 10);
  for (var r = 0; r < maxScan; r++){
    var hdr = aoa[r] || [], folded = hdr.map(_impFold_), keyCols = [], kenhCol = null, c;
    for (c = 0; c < folded.length; c++) if (folded[c] && _impIsSrcKeyHeader_(folded[c])) keyCols.push({ col: c, name: String(hdr[c]).trim() });
    for (var p = 0; p < _IMP_SRC_KENH.length && !kenhCol; p++){ c = folded.indexOf(_IMP_SRC_KENH[p]); if (c > -1) kenhCol = { col: c, name: String(hdr[c]).trim() }; }
    if (!kenhCol) for (c = 0; c < folded.length && !kenhCol; c++) if (/(^| )(kenh ban|nguon)( |$)/.test(folded[c])) kenhCol = { col: c, name: String(hdr[c]).trim() };
    if (keyCols.length && kenhCol) return { headerRow: r, keyCols: keyCols, kenhCol: kenhCol };
  }
  return null;
}
function _impBuildSrcItems_(aoa, det){
  var items = [], rows = 0, noKenh = 0, sci = 0;
  for (var r = det.headerRow + 1; r < aoa.length; r++){
    var row = aoa[r] || [], kenh = String(row[det.kenhCol.col] == null ? '' : row[det.kenhCol.col]).trim(), any = false;
    for (var k = 0; k < det.keyCols.length; k++){
      var ma = String(row[det.keyCols[k].col] == null ? '' : row[det.keyCols[k].col]).trim();
      if (!ma) continue;
      if (/^\d(\.\d+)?e\+?\d+$/i.test(ma)) { sci++; continue; }
      any = true;
      if (kenh) items.push({ ma: ma, kenh: kenh });
    }
    if (any){ rows++; if (!kenh) noKenh++; }
  }
  return { items: items, rows: rows, noKenh: noKenh, sci: sci };
}
function _impParseSrcFile(file){
  return new Promise(function(resolve, reject){
    var reader = new FileReader();
    reader.onload = function(ev){
      try {
        var wb = XLSX.read(ev.target.result, {type:'array'}), headers = null;
        for (var i = 0; i < wb.SheetNames.length; i++){
          var aoa = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[i]], {header:1, defval:'', raw:false});
          if (!aoa.length) continue;
          var det = _impDetectSrcCols_(aoa);
          if (det){ var b = _impBuildSrcItems_(aoa, det); b.det = det; b.sheet = wb.SheetNames[i]; resolve(b); return; }
          if (!headers) headers = (aoa[0] || []).map(function(x){ return String(x == null ? '' : x).trim(); }).filter(Boolean).slice(0, 15);
        }
        resolve({ items: [], det: null, headers: headers || [] });
      } catch(err){ reject(err); }
    };
    reader.onerror = function(){ reject(new Error('Không đọc được file.')); };
    reader.readAsArrayBuffer(file);
  });
}
async function _impOnSrcFileSelected(input){
  var file = input.files && input.files[0];
  if (!file) return;
  try {
    var res = await _impParseSrcFile(file);
    _impState.srcItems = null; _impState.srcFileName = ''; _impState.srcInfo = ''; _impState.srcWarn = ''; _impState.result = null;
    if (!res.det){
      toast('⚠️ Không tìm thấy cột MÃ ĐƠN / MÃ BỘ ĐẾM và cột KÊNH BÁN / NGUỒN trong file. Tiêu đề đọc được: ' + (res.headers.length ? res.headers.join(' | ') : '(không có)'));
    } else if (!res.items.length){
      toast('⚠️ Tìm thấy cột "' + res.det.kenhCol.name + '" nhưng không dòng nào có cả mã đơn lẫn nguồn' + (res.sci ? ' (' + fmt(res.sci) + ' mã bị Excel đổi sang dạng E+ — xuất lại cột mã dạng văn bản)' : '') + '.');
    } else if (res.items.length > _IMP_SRC_MAX){
      toast('⚠️ File quá lớn (' + fmt(res.items.length) + ' cặp mã–nguồn, tối đa ' + fmt(_IMP_SRC_MAX) + ') — chia nhỏ file rồi nhập lại.');
    } else {
      _impState.srcItems = res.items; _impState.srcFileName = file.name;
      _impState.srcInfo = 'Cột mã: ' + res.det.keyCols.map(function(k){ return '"' + k.name + '"'; }).join(' + ') + ' · Cột nguồn: "' + res.det.kenhCol.name + '"' + (res.sheet ? ' · sheet "' + res.sheet + '"' : '') + ' · ' + fmt(res.rows) + ' đơn';
      var w = [];
      if (res.noKenh) w.push(fmt(res.noKenh) + ' đơn có mã nhưng ô nguồn TRỐNG — sẽ bỏ qua (không xoá nguồn cũ trên Base).');
      if (res.sci) w.push(fmt(res.sci) + ' mã bị Excel đổi sang dạng số khoa học (vd 3.46E+14) — không khớp được, đã bỏ qua. Xuất lại file với cột mã dạng văn bản.');
      _impState.srcWarn = w.join(' ');
    }
    _impRender_();
  } catch(e){
    toast('❌ Lỗi đọc file: ' + e.message);
  }
}
// Nhập: XEM TRƯỚC (dryRun, thử lại được) → nếu có đơn cần cập nhật thì GHI THẬT ngay (Duyên 11/11: không hỏi lại). Gọi THẲNG Apps Script như _impUpload.
async function _impUploadBaseSrc(){
  if (!gsUrl){ toast('❌ Chưa cấu hình URL Google Apps Script.'); return; }
  var items = _impState.srcItems;
  if (!items || !items.length) return;
  if (_impState.uploading) return;
  _impState.uploading = true; _impRender_();
  try {
    var impUrl = _impGasUrl_();
    var d0 = await _impPost_(impUrl, { action:'importBaseSource', token: _impTok_(), items: items, dryRun: true }, 'preview', 2);
    if (d0.error) throw new Error(d0.error);
    if (!d0.dryRun) throw new Error('Máy chủ chưa có bản cập nhật mới (workflow "deploy-gas" chưa xong) — đợi vài phút rồi bấm lại. Chưa ghi gì.');
    if (!d0.wouldUpdateRows){
      _impState.result = Object.assign({ kind: 'src', updatedRows: 0, updatedCells: 0 }, d0);
      toast('ℹ️ Không có đơn nào cần cập nhật: ' + fmt(d0.matchedSame || 0) + ' đơn đã đúng nguồn' + (d0.unmatched ? ', ' + fmt(d0.unmatched) + ' mã không tìm thấy trên Base' : '') + '. Không ghi gì.');
      return;
    }
    var d = await _impPost_(impUrl, { action:'importBaseSource', token: _impTok_(), items: items }, 'write', 0);
    if (d.error) throw new Error(d.error);
    _impState.result = Object.assign({ kind: 'src' }, d);
    toast('✓ Đã cập nhật Kênh bán cho ' + fmt(d.updatedRows || 0) + ' đơn Base' + (d.unmatched ? ' · ' + fmt(d.unmatched) + ' mã không tìm thấy' : '') + (d.updateOverLimit ? ' · còn ' + fmt(d.updateOverLimit) + ' đơn — nhập lại cùng file để làm tiếp' : '') + '.');
    logAudit('import_basesrc', '', '', 'Nhập báo cáo nguồn Base: cập nhật Kênh bán ' + (d.updatedRows || 0) + ' đơn/' + (d.updatedCells || 0) + ' ô, không tìm thấy ' + (d.unmatched || 0));
    _impState.srcItems = null; _impState.srcFileName = ''; _impState.srcInfo = ''; _impState.srcWarn = '';
    var fi = document.getElementById('imp-file-src'); if (fi) fi.value = '';
    _impHist.items = null;   // có lần nhập mới → tải lại lịch sử (hoàn tác được)
    _srState.dataA = _srState.dataB = _srState.dataC = _srState.dataE = _srState.dataF = _srState.dataG = _srState.dataH = null;   // Kênh bán đổi → báo cáo cache cũ có thể sai
  } catch(e){
    var _m = String(e && e.message || e);
    if (/failed to fetch|networkerror|load failed/i.test(_m)) _m = 'Máy chủ không trả lời kịp. Dữ liệu có thể đã ghi MỘT PHẦN — bấm nhập lại ĐÚNG file này (an toàn: đơn đã đúng nguồn sẽ được bỏ qua) hoặc xem "Lịch sử nhập" bên dưới.';
    toast('❌ Nhập lỗi: ' + _m);
  } finally {
    _impState.uploading = false; _impRender_();
  }
}
function _impSrcCard_(){
  var items = _impState.srcItems;
  var html = '<div style="border:1px solid var(--border);border-radius:var(--rsm);padding:14px;flex:1;min-width:280px">';
  html += '<div style="font-weight:600;margin-bottom:4px">📥 Nguồn đơn từ Base</div>';
  html += '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">Báo cáo nguồn xuất từ Base (cần cột <b>Mã đơn / Mã bộ đếm</b> và cột <b>Kênh bán / Nguồn</b>), .xlsx — chỉ cập nhật cột <b>Kênh bán</b> của sheet <b>"DT TỔNG "</b>, khớp theo mã đơn/mã bộ đếm; không xoá nguồn cũ, hoàn tác được ở Lịch sử nhập.</div>';
  html += '<input type="file" id="imp-file-src" accept=".xlsx,.xls" onchange="_impOnSrcFileSelected(this)" style="font-size:12px">';
  if (_impState.srcFileName && items && items.length){
    html += '<div style="margin-top:8px;font-size:12px">📄 ' + esc(_impState.srcFileName) + '<br><span style="color:var(--muted)">' + esc(_impState.srcInfo) + '</span></div>';
    if (_impState.srcWarn) html += '<div style="margin-top:6px;padding:6px 8px;background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;font-size:11.5px;color:#9a3412">' + esc(_impState.srcWarn) + '</div>';
    html += '<button class="btn sm primary" style="margin-top:8px" ' + (_impState.uploading ? 'disabled' : '') + ' onclick="_impUploadBaseSrc()">' + (_impState.uploading ? 'Đang nhập...' : '💾 Cập nhật nguồn cho Base') + '</button>';
  }
  var res = _impState.result;
  if (res && res.kind === 'src'){
    var li = [];
    li.push('✓ Đã cập nhật Kênh bán cho <b>' + fmt(res.updatedRows || 0) + '</b> đơn Base' + (res.updatedRows ? ' (giá trị cũ lưu ở sheet "Nhật ký cập nhật nhập file")' : ''));
    if (res.matchedSame) li.push(fmt(res.matchedSame) + ' đơn đã đúng nguồn — bỏ qua');
    if (res.unmatched) li.push('<b>' + fmt(res.unmatched) + '</b> mã KHÔNG tìm thấy trên Base' + ((res.unmatchedSample || []).length ? ' (vd: ' + esc(res.unmatchedSample.slice(0, 5).join(', ')) + ')' : ''));
    if (res.ambiguous) li.push(fmt(res.ambiguous) + ' mã khớp NHIỀU dòng Base — bỏ qua' + ((res.ambiguousSample || []).length ? ' (vd: ' + esc(res.ambiguousSample.slice(0, 5).join(', ')) + ')' : ''));
    if (res.conflictInFile) li.push(fmt(res.conflictInFile) + ' đơn file ghi 2 nguồn khác nhau — bỏ qua');
    if (res.updateOverLimit) li.push('còn <b>' + fmt(res.updateOverLimit) + '</b> đơn chưa cập nhật (quá giới hạn mỗi lần) — nhập lại cùng file để làm tiếp');
    html += '<div style="margin-top:8px;padding:8px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;font-size:12px;color:#166534;line-height:1.6">' + li.join('<br>• ') + '</div>';
  }
  html += '</div>';
  return html;
}

function _impPickCard_(kind, label, hint, sheetTarget){
  var rows = kind === 'base' ? _impState.baseRows : _impState.posRows;
  var fname = kind === 'base' ? _impState.baseFileName : _impState.posFileName;
  var warn = kind === 'base' ? _impState.baseWarn : _impState.posWarn;
  var html = '<div style="border:1px solid var(--border);border-radius:var(--rsm);padding:14px;flex:1;min-width:280px">';
  html += '<div style="font-weight:600;margin-bottom:4px">'+label+'</div>';
  html += '<div style="font-size:12px;color:var(--muted);margin-bottom:8px">'+hint+' — sẽ nối tiếp vào sheet <b>"'+esc(sheetTarget)+'"</b>.</div>';
  html += '<input type="file" id="imp-file-'+kind+'" accept=".xlsx,.xls" onchange="_impOnFileSelected(this,\''+kind+'\')" style="font-size:12px">';
  if (fname && rows && rows.length){   // NGUYEN NHAN GOC 21/10/2026: tab 'Up du lieu' dat rows=null khi luu loi nhung ten file con -> rows.length ném lỗi moi lan ve lai
    html += '<div style="margin-top:8px;font-size:12px">📄 '+esc(fname)+' — <b>'+fmt(rows.length)+'</b> dòng đọc được.</div>';
    if (warn) html += '<div style="margin-top:6px;padding:6px 8px;background:#fff7ed;border:1px solid #fed7aa;border-radius:6px;font-size:11.5px;color:#9a3412">'+esc(warn)+'</div>';
    html += '<button class="btn sm primary" style="margin-top:8px" '+(_impState.uploading?'disabled':'')+' onclick="_impUpload(\''+kind+'\')">'+(_impState.uploading?'Đang nhập...':'💾 Nhập '+fmt(rows.length)+' dòng vào CRM')+'</button>';
  }
  var res = _impState.result;
  if (res && res.kind === kind){
    html += '<div style="margin-top:8px;padding:8px;background:#f0fdf4;border:1px solid #bbf7d0;border-radius:6px;font-size:12px;color:#166534">✓ Đã thêm <b>'+fmt(res.written)+'</b> dòng mới'+(res.skippedExisting?', bỏ qua <b>'+fmt(res.skippedExisting)+'</b> đơn ĐÃ CÓ sẵn trong hệ thống (không ghi lại → không nhân đôi doanh thu)':'')+(res.updatedRows?', <b>cập nhật '+fmt(res.updatedRows)+'</b> đơn cũ có thông tin đổi ('+fmt(res.updatedCells)+' ô — giá trị cũ lưu ở sheet "Nhật ký cập nhật nhập file")':'')+(res.skippedDupInFile?', bỏ qua '+fmt(res.skippedDupInFile)+' dòng trùng ngay trong file':'')+(res.dedupedAfter?', tự động loại '+fmt(res.dedupedAfter)+' dòng trùng tuyệt đối với dữ liệu sẵn có':'')+'.</div>';
  }
  html += '</div>';
  return html;
}

// ── LỊCH SỬ NHẬP + HOÀN TÁC (backend: importBatches / importUndo, chỉ chủ sở hữu; xem docs/crm-kb + HANDOFF 2026-10-20) ──
// Đường nhập file gọi THẲNG Apps Script (không qua Worker) nên bộ gắn token ở js/06 (chỉ áp cho URL Worker) không chạy -> gắn token thủ công.
var _impHist = { items: null, loading: false, err: '', busy: '' };
function _impTok_(){ try { return localStorage.getItem('ome_sess_token') || ''; } catch(e){ return ''; } }
function _impGasUrl_(){ return (typeof GAS_URL_DIRECT !== 'undefined' && GAS_URL_DIRECT) ? GAS_URL_DIRECT : gsUrl; }
async function _impLoadHist_(){
  if (_impHist.loading) return;
  _impHist.loading = true; _impHist.err = ''; renderSalesReportTab();
  try {
    var u = _impGasUrl_();
    var res = await fetch(u + (u.indexOf('?') > -1 ? '&' : '?') + 'action=importBatches&token=' + encodeURIComponent(_impTok_()));
    var d = await _impJson_(res);
    if (d.error) { _impHist.items = []; _impHist.err = (d.code === 'FORBIDDEN') ? 'Chỉ chủ sở hữu (admin chính) xem và hoàn tác được lịch sử nhập.' : d.error; }
    else _impHist.items = d.items || [];
  } catch(e){ _impHist.items = []; _impHist.err = 'Không tải được lịch sử nhập: ' + e.message; }
  finally { _impHist.loading = false; renderSalesReportTab(); }
}
async function _impUndo_(batchId){
  if (_impHist.busy) return;
  _impHist.busy = batchId; renderSalesReportTab();
  try {
    var u = _impGasUrl_(), call = async function(dry){
      var r = await fetch(u, { method:'POST', body: JSON.stringify({ action:'importUndo', token: _impTok_(), batchId: batchId, dryRun: dry }) });
      return await _impJson_(r);
    };
    var d0 = await call(true);
    if (d0.error) throw new Error(d0.error);
    var when = d0.time ? new Date(d0.time).toLocaleString('vi-VN') : '';
    var msg = 'HOÀN TÁC lần nhập ' + when + (d0.who ? ' của ' + d0.who : '') + ' (' + (d0.sheet || '') + ') — xem trước:\n\n'
      + '• XÓA ' + fmt(d0.wouldDelete || 0) + ' dòng đã thêm (có SAO LƯU vào sheet "Sao lưu hoàn tác nhập" trước khi xóa)\n'
      + '• KHÔI PHỤC ' + fmt(d0.wouldRestoreCells || 0) + ' ô đã cập nhật về giá trị cũ\n'
      + (d0.skippedEdited ? '• GIỮ NGUYÊN ' + fmt(d0.skippedEdited) + ' ô đã bị sửa tay sau lần nhập\n' : '')
      + (d0.missing ? '• ' + fmt(d0.missing) + ' dòng không còn trên Sheet (đã bị xóa tay trước) — bỏ qua\n' : '')
      + (d0.skippedNoRow ? '• ' + fmt(d0.skippedNoRow) + ' ô không tìm thấy đơn tương ứng — bỏ qua\n' : '')
      + '\nChỉ hoàn tác được 1 lần. Tiếp tục?';
    if (!d0.wouldDelete && !d0.wouldRestoreCells) { toast('ℹ️ Không còn gì để hoàn tác (các dòng/ô của lần nhập này đã không còn hoặc đã bị sửa).'); return; }
    if (!(await uiConfirm(msg))) { toast('Đã hủy — chưa thay đổi gì.'); return; }
    var d = await call(false);
    if (d.error) throw new Error(d.error);
    toast('↩️ Đã hoàn tác: xóa ' + fmt(d.deleted || 0) + ' dòng, khôi phục ' + fmt(d.restoredCells || 0) + ' ô.');
    try { logAudit('import_undo', '', '', 'Hoàn tác lần nhập ' + batchId + ': xóa ' + (d.deleted||0) + ' dòng, khôi phục ' + (d.restoredCells||0) + ' ô'); } catch(eA){}
    _srState.dataA = _srState.dataB = _srState.dataC = _srState.dataE = _srState.dataF = _srState.dataG = _srState.dataH = null;
    _impHist.items = null;
  } catch(e){
    toast('❌ Hoàn tác lỗi: ' + e.message);
  } finally {
    _impHist.busy = ''; renderSalesReportTab();
  }
}
function _impHistHtml_(){
  var h = '<div class="dash-section-title" style="margin-top:22px">🕘 Lịch sử nhập (30 lần gần nhất) '
    + '<button class="btn sm secondary" style="margin-left:8px" onclick="_impHist.items=null;_impLoadHist_()" ' + (_impHist.loading ? 'disabled' : '') + '>↻ Tải lại</button></div>';
  if (_impHist.loading && !_impHist.items) return h + '<div style="color:var(--muted);padding:10px">Đang tải...</div>';
  if (_impHist.err) return h + '<div style="padding:10px;font-size:12.5px;color:#9a3412;background:#fff7ed;border:1px solid #fed7aa;border-radius:6px">' + esc(_impHist.err) + '</div>';
  var items = _impHist.items || [];
  if (!items.length) return h + '<div style="color:var(--muted);padding:10px;font-size:12.5px">Chưa có lần nhập nào được ghi nhật ký (chỉ các lần nhập SAU khi bật tính năng này mới hoàn tác được).</div>';
  h += '<table class="dash-table"><thead><tr><th>Thời gian</th><th>Người nhập</th><th>Sheet</th><th>Thêm dòng</th><th>Ô cập nhật</th><th>Trạng thái</th></tr></thead><tbody>';
  items.forEach(function(it){
    var when = it.time ? new Date(it.time).toLocaleString('vi-VN') : '';
    var st;
    if (it.status === 'da-hoan-tac') st = '<span style="color:#6b7280">↩️ Đã hoàn tác' + (it.undoneBy ? ' bởi ' + esc(it.undoneBy) : '') + '</span>';
    else if (it.status === 'ok') st = '<button class="btn sm danger" ' + (_impHist.busy ? 'disabled' : '') + ' onclick="_impUndo_(\'' + esc(it.id) + '\')">' + (_impHist.busy === it.id ? 'Đang xử lý...' : '↩️ Hoàn tác') + '</button>';
    else st = '<span style="color:#9a3412" title="Lần nhập quá 5000 dòng nên không lưu dấu vân">⛔ Không hoàn tác được</span>';
    h += '<tr><td>' + esc(when) + '</td><td>' + esc(it.who || '(không rõ)') + '</td><td>' + esc(it.sheet || '') + '</td><td>' + fmt(it.written || 0) + '</td><td>' + fmt(it.updatedCells || 0) + '</td><td>' + st + '</td></tr>';
  });
  return h + '</tbody></table>';
}
function renderSalesReportTabJ_(wrap, subTabs){
  if (!_srIsAdmin()){ wrap.innerHTML = '<div class="dash-section-title" style="margin-top:0">📈 Báo cáo doanh số</div>' + subTabs + '<div style="color:var(--muted);padding:20px;text-align:center">🔒 Chỉ Admin được nhập dữ liệu Base/Pos.</div>'; return; }
  var html = '<div style="font-size:12.5px;color:var(--muted);margin-bottom:14px">Tải lên file export từ Base platform / Pancake POS — hệ thống tự đọc và nối tiếp vào đúng sheet nguồn trên Google Sheet (không cần copy tay), tự loại bỏ các dòng trùng tuyệt đối (giống hệt mọi cột) với dữ liệu đã có sẵn.</div>';
  html += '<div style="display:flex;gap:14px;flex-wrap:wrap">';
  html += _impPickCard_('base', '📥 Dữ liệu Base', 'File export "Danh sách công việc" (sheet "Tất cả"), .xls/.xlsx', 'DT TỔNG ');
  html += _impPickCard_('pos', '📥 Dữ liệu Pos', 'File export đơn hàng (Pancake POS), .xlsx', 'dữ liệu đơn');
  html += _impSrcCard_();
  html += '</div>';
  if (_impHist.items === null && !_impHist.loading) setTimeout(_impLoadHist_, 0);   // tai lich su 1 lan khi mo tab (lan nhap moi / bam Tai lai thi dat items=null)
  html += _impHistHtml_();
  wrap.innerHTML = '<div class="dash-section-title" style="margin-top:0">📈 Báo cáo doanh số</div>' + subTabs + html;
}

// ── "XEM THÊM" CHO BẢNG DÀI (tránh vẽ hàng nghìn <tr> một lúc làm đứng trình duyệt) ──
// Chỉ vẽ _MORE_ROWS_PAGE_ dòng đầu, bấm "Xem thêm" để vẽ tiếp. Bảng khách hàng chính ở tab Danh sách ĐÃ cuộn ảo riêng
// (renderTable/_renderVirtualWindow) nên không dùng cái này; helper này cho các bảng chi tiết khác.
var _MORE_ROWS_PAGE_ = 200, _moreRows_ = {};
function _moreRowsLimit_(key){ return _moreRows_[key] || _MORE_ROWS_PAGE_; }
function _moreRowsBtn_(key, shown, total, cols, rerenderFn){
  if (shown >= total) return '';
  return '<tr><td colspan="'+cols+'" style="text-align:center;padding:10px"><button class="btn sm secondary" onclick="_moreRowsShow_(\''+key+'\','+total+',\''+rerenderFn+'\')">Xem thêm '+Math.min(_MORE_ROWS_PAGE_, total-shown)+' dòng (đang hiện '+shown+'/'+total+')</button></td></tr>';
}
function _moreRowsShow_(key, total, rerenderFn){
  _moreRows_[key] = Math.min(total, _moreRowsLimit_(key) + _MORE_ROWS_PAGE_);
  if (typeof window[rerenderFn] === 'function') window[rerenderFn]();
}
// ── CHÂN PHÂN TRANG DÙNG CHUNG (kiểu clip: "1–20 trên 26 · Dòng / trang · « ‹ Trang x / y › »") ──
// Cho bảng chi tiết có lọc/tìm (Công việc…): mỗi bảng 1 key riêng; đổi bộ lọc thì gọi _pgReset_(key) để về trang 1.
// KHÔNG dùng cho bảng Danh sách KH chính (đã cuộn ảo riêng) và tab Đơn CRM (có chân trang riêng trong js/99-d-crm-orders.js).
var _PG_SIZES_ = [10, 20, 50, 100], _pg_ = {};
function _pgState_(key){ return _pg_[key] || (_pg_[key] = { page: 1, size: 20 }); }
function _pgReset_(key){ if (_pg_[key]) _pg_[key].page = 1; }
function _pgInfo_(total, page, size){
  total = Math.max(0, Math.floor(Number(total) || 0)); size = Number(size); if (_PG_SIZES_.indexOf(size) < 0) size = 20;
  var pages = Math.max(1, Math.ceil(total / size)); page = Math.min(pages, Math.max(1, Math.floor(Number(page) || 1)));
  return { size: size, pages: pages, page: page, from: total ? (page - 1) * size + 1 : 0, to: Math.min(total, page * size), total: total };
}
// Cắt danh sách theo trang hiện tại của key → { items, info }
function _pgSlice_(key, list){
  var st = _pgState_(key), info = _pgInfo_(list.length, st.page, st.size); st.page = info.page;
  return { items: list.slice(info.from - 1, info.to), info: info };
}
function _pgGo_(key, n, rerenderFn){ _pgState_(key).page = Math.max(1, Math.floor(Number(n) || 1)); if (typeof window[rerenderFn] === 'function') window[rerenderFn](); }
function _pgSize_(key, v, rerenderFn){ var st = _pgState_(key); st.size = _PG_SIZES_.indexOf(Number(v)) > -1 ? Number(v) : 20; st.page = 1; if (typeof window[rerenderFn] === 'function') window[rerenderFn](); }
// HTML chân trang; cols>0 → bọc trong <tr><td colspan> để chèn cuối <tbody>
function _pgBarHtml_(key, info, rerenderFn, unit, cols){
  if (!info.total) return '';
  var nav = function(label, to, off, title){ return '<button class="btn sm" title="' + title + '" onclick="_pgGo_(\'' + key + '\',' + to + ',\'' + rerenderFn + '\')"' + (off ? ' disabled' : '') + '>' + label + '</button>'; };
  var bar = '<div class="pg-bar" style="display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;justify-content:space-between;padding:8px 2px;font-size:12px;color:var(--muted)">' +
    '<span>' + info.from + '–' + info.to + ' trên ' + info.total + ' ' + unit + '</span>' +
    '<span>Dòng / trang <select onchange="_pgSize_(\'' + key + '\',this.value,\'' + rerenderFn + '\')" style="padding:3px 6px;border:1px solid var(--border);border-radius:6px">' +
      _PG_SIZES_.map(function(n){ return '<option value="' + n + '"' + (n === info.size ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></span>' +
    '<span style="display:inline-flex;gap:4px;align-items:center">' + nav('«', 1, info.page <= 1, 'Trang đầu') + nav('‹', info.page - 1, info.page <= 1, 'Trang trước') +
      '<span style="padding:0 6px">Trang <b>' + info.page + '</b> / ' + info.pages + '</span>' + nav('›', info.page + 1, info.page >= info.pages, 'Trang sau') + nav('»', info.pages, info.page >= info.pages, 'Trang cuối') + '</span></div>';
  return cols ? '<tr><td colspan="' + cols + '" style="padding:0">' + bar + '</td></tr>' : bar;
}
// Báo cáo D: phần nội dung tách riêng (HTML GIỮ NGUYÊN so với bản cũ) để vẽ qua khuôn uiReportFrame_ (js/76).
// 4 ô thông tin nhập ở form "Thêm KH / Đơn mới" (Nguồn · Nhu cầu · Vị trí đeo · Vật phẩm quan tâm) cho bảng chi tiết Báo cáo D. Nhiều lựa chọn lưu ngăn ' | ' → hiện cách nhau dấu phẩy. Khách cũ chưa có → ô trống.
function _srDLeadCellsHtml_(r){
  var multi = function(v){ return String(v || '').split('|').map(function(x){ return x.trim(); }).filter(Boolean).join(', '); };
  return '<td>' + esc(r && r.source || '') + '</td><td>' + esc(multi(r && r.nhuCau)) + '</td><td>' + esc(multi(r && r.viTriDeo)) + '</td><td>' + esc(multi(r && r.vatPham)) + '</td>';
}
function _srRenderD_(d){
  if (!d) return _srNoDataHtml_();
  var html = '<div class="kpi-grid" style="margin-bottom:16px"><div class="kpi-card"><div class="kpi-label">Số KH thêm mới (nguồn Chăm sóc)</div><div class="kpi-val">'+fmt(d.total||0)+'</div></div></div>';
  html += '<div class="dash-section-title">Theo CS thêm'+_srViewToggleHtml('dCsView')+'</div>';
  if (_srState.dCsView === 'table'){
    html += '<table class="dash-table"><thead><tr><th>CS</th><th>Số KH thêm</th></tr></thead><tbody>';
    (d.byCS||[]).forEach(function(x){ html += '<tr><td>'+esc(x.name)+'</td><td>'+fmt(x.count)+'</td></tr>'; });
    if (!(d.byCS||[]).length) html += '<tr><td colspan="2" style="text-align:center;color:var(--muted)">Không có dữ liệu</td></tr>';
    else html += _srTotalRowHtml_(['Tổng', fmt((d.byCS||[]).reduce(function(s,r){return s+(r.count||0);},0))]);
    html += '</tbody></table>';
  } else {
    html += _srChartSvg(d.byCS||[], 'name', 'count', _srState.dCsView, false);
  }
  html += '<div class="dash-section-title" style="margin-top:16px">Chi tiết khách thêm mới</div>';
  html += '<table class="dash-table"><thead><tr><th>SĐT</th><th>Tên khách</th><th>Ghi chú mới nhất</th><th>Nguồn</th><th>Nhu cầu</th><th>Vị trí đeo</th><th>Vật phẩm quan tâm</th><th>CS thêm</th><th>Ngày thêm</th></tr></thead><tbody>';
  var dKey_ = 'dRows|'+(d.total||0), dAll_ = d.rows||[], dShow_ = Math.min(dAll_.length, _moreRowsLimit_(dKey_));
  dAll_.slice(0, dShow_).forEach(function(r){
    var latestNote = r.note || '';
    try { var arr = JSON.parse(r.note||'[]'); if (Array.isArray(arr) && arr.length) latestNote = arr[0].text || ''; } catch(eN){}
    html += '<tr><td>'+_custLinkHtml_(r.phone, esc(r.phone))+'</td><td>'+_custLinkHtml_(r.phone, esc(r.name))+'</td><td>'+esc(latestNote)+'</td>'+_srDLeadCellsHtml_(r)+'<td>'+esc(r.cs)+'</td><td>'+esc(String(r.createdAt||'').slice(0,16).replace('T',' '))+'</td></tr>';
  });
  if (!dAll_.length) html += '<tr><td colspan="9" style="text-align:center;color:var(--muted)">Không có dữ liệu</td></tr>';
  else html += _moreRowsBtn_(dKey_, dShow_, dAll_.length, 9, 'renderSalesReportTab');
  html += '</tbody></table>';
  return html;
}
function renderSalesReportTabD_(wrap, subTabs){
  var filters = _srBarHtml_();
  if (typeof uiReportFrame_ !== 'function'){   // dự phòng: js/76 chưa nạp → giao diện cũ
    wrap.innerHTML = filters + (_srState.loading ? '<div style="color:var(--muted);text-align:center;padding:40px">Đang tải...</div>' : _srRenderD_(_srState.dataD));
    return;
  }
  // nhiều mục có tiêu đề riêng → ô bodyHtml của khuôn: thanh lọc → nội dung D
  wrap.innerHTML = uiReportFrame_({ id: 'D', barHtml: filters, loading: !!_srState.loading, bodyHtml: _srState.loading ? '' : _srRenderD_(_srState.dataD) });
}

// ═══════════════════════════════════════════════════════
//  BAO CAO L — KHACH QUA CUA HANG (trang tinh cua hang ghi lich hen)
//  Backend: action=storeCaseReport (gas_v13.js buildStoreCaseReport_) — khop SDT + ngay qua CH voi don Pos,
//  Sale duoc 30% doanh thu don (nhieu Sale chia deu), don da co the Sale tren Pos = trung (bo qua).
// ═══════════════════════════════════════════════════════
var _SR_L_STATUS_ = {
  'tinh':      ['✅ Tính thêm cho Sale', '#166534', '#dcfce7'],
  'trung':     ['↩️ Trùng thẻ Pos — bỏ qua', '#92400e', '#fef3c7'],
  'mot-phan':  ['◐ Trùng một phần', '#1e40af', '#dbeafe'],
  'hoan':      ['⛔ Đơn hoàn', '#991b1b', '#fee2e2'],
  'khong-sale':['❔ Chưa khớp tên Sale', '#6b7280', '#f3f4f6']
};
function _srLDmy_(ymd){ var m = String(ymd||'').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? (m[3]+'/'+m[2]) : String(ymd||''); }
function _srLRowMatchesSearch_(r, q){
  if (!q) return true;
  var hay = [r.tenKh, r.phone, r.saleRaw, (r.sales||[]).map(function(x){return x.name;}).join(' '), r.kenh, r.tinhTrang, r.capNhat].join(' ').toLowerCase();
  return hay.indexOf(q) !== -1;
}
// Nhan doi chieu file ke toan canh don (2026-10-31, Duyen: ke toan chua ghi thi hien "KT chua ghi" de Sale xuat file doi chieu). Chi don co Sale duoc chia moi co o.acct.
// KHỚP TIỀN với kế toán (backend `_storeAcctMoney_`): nhãn từng loại lệch
function _srLTienLbl_(st){
  return { 'lech-tong':'Tổng KT ≠ giá trị đơn Pos', 'lech-chia':'Phần sale KT ≠ tỷ lệ chia', 'thieu-dong-sale':'KT thiếu dòng sale (chỉ ghi dòng Quầy)', 'sai-sale':'Tên sale KT ≠ Sale báo cáo L' }[st] || st || '';
}
function _srLAcctBadge_(o){
  var a = o && o.acct; if (!a) return '';
  var m = { 'chua-ghi': ['❌ KT chưa ghi', '#b91c1c', '#fee2e2', 'Mã bộ đếm của đơn KHÔNG có trong file kế toán "THEO DÕI ĐƠN CHIA SALE"'],
            'thieu-ma': ['⚠ Thiếu mã bộ đếm', '#92400e', '#fef3c7', 'Chưa có mã (cột R trang tính cửa hàng / ghi chú Pos) nên chưa đối chiếu được với kế toán'],
            'co-sdt': ['🔎 KT có SĐT (chưa có mã)', '#1e40af', '#dbeafe', 'SĐT khách này đã có trong file kế toán nhưng đơn chưa có mã bộ đếm (cột R) → chưa chắc đúng đơn. Điền mã bộ đếm vào cột R để đối chiếu chắc chắn' + (a.sheet ? ' (tab ' + a.sheet + ', dòng ' + a.line + ')' : '')],
            'da-ghi': ['✔ KT đã ghi', '#166534', '#dcfce7', 'Đã có trong file kế toán' + (a.sheet ? ' (tab ' + a.sheet + ', dòng ' + a.line + ')' : '')] }[a.status];
  var main = m ? ' <span title="'+esc(m[3])+'" style="display:inline-block;padding:1px 7px;border-radius:10px;font-weight:700;background:'+m[2]+';color:'+m[1]+'">'+m[0]+'</span>' : '';
  var tn = a.tien;   // da ghi nhung SO TIEN lech so voi Pos
  if (a.status === 'da-ghi' && tn && tn.status !== 'khop' && tn.status !== 'khong-ro')
    main += ' <span title="'+esc(_srLTienLbl_(tn.status)+' — KT ghi sale '+_srMoney(tn.ktSale)+' / dự kiến '+_srMoney(tn.saleDuKien)+' · tổng KT '+_srMoney(tn.ktTong)+' / Pos '+_srMoney(tn.posTong))+'" style="display:inline-block;padding:1px 7px;border-radius:10px;font-weight:700;background:#ffedd5;color:#9a3412">💸 KT lệch tiền</span>';
  return main;
}
function _srLAcctHtml_(d){
  var ac = d.acctCheck; if (!ac) return '';
  if (ac.ok === false) return '<div style="background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:8px;padding:8px 12px;margin-bottom:12px;font-size:12px">⚠️ '+esc(ac.error||'Không đọc được file kế toán')+' — chưa đối chiếu được, KHÔNG có nghĩa là kế toán đã ghi đủ.</div>';
  var sm = ac.summary || {}, miss = ac.missing || [], lech = ac.lech || [], chua = miss.filter(function(e){ return e.status === 'chua-ghi'; }), thieu = miss.filter(function(e){ return e.status === 'thieu-ma'; });
  var h = '<div style="border:1px solid '+(chua.length?'#fecaca':'var(--border)')+';border-radius:10px;padding:10px 12px;margin-bottom:14px">'+
    '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:6px"><span style="font-weight:700;font-size:13px">🧾 Đối chiếu file kế toán</span>'+
    '<span style="padding:1px 9px;border-radius:10px;font-weight:700;background:'+(chua.length?'#fee2e2':'#dcfce7')+';color:'+(chua.length?'#b91c1c':'#166534')+'">❌ KT chưa ghi: '+fmt(sm.chuaGhi||0)+' đơn'+(sm.chuaGhi?' · '+_srMoney(sm.chuaGhiChia)+' chia Sale':'')+'</span>'+
    '<span style="color:var(--green);font-weight:600">✔ đã ghi '+fmt(sm.daGhi||0)+'</span>'+(sm.thieuMa?'<span style="color:#92400e;font-weight:600">⚠ thiếu mã '+fmt(sm.thieuMa)+'</span>':'')+(sm.coSdt?'<span style="color:#1e40af;font-weight:600" title="SĐT khách có trong file kế toán nhưng đơn chưa có mã bộ đếm — chưa chắc đúng đơn">🔎 có SĐT, chưa mã '+fmt(sm.coSdt)+'</span>':'')+
    (sm.lechTien?'<span style="padding:1px 9px;border-radius:10px;font-weight:700;background:#ffedd5;color:#9a3412" title="Đã ghi nhưng SỐ TIỀN lệch so với Pos (tổng / phần sale / thiếu dòng sale / sai sale)">💸 KT ghi lệch tiền: '+fmt(sm.lechTien)+' đơn · lệch phần sale '+_srMoney(sm.lechSaleTong||0)+'</span>':'')+(sm.khopTien?'<span style="color:var(--green);font-weight:600" title="Tổng và phần sale khớp Pos">✔ tiền khớp '+fmt(sm.khopTien)+'</span>':'')+
    ((miss.length||lech.length)?'<button class="btn sm" onclick="_srLExportAcct_()">📥 Xuất file đối chiếu kế toán</button>':'')+
    '<a href="'+esc(ac.sheetUrl||'#')+'" target="_blank" rel="noopener" style="font-size:11px">mở file kế toán</a></div>'+
    '<div style="font-size:10.5px;color:var(--hint);margin-bottom:6px">Đọc cột mã đơn: <b>'+esc((d.dataQuality||{}).cotMaDon||'?')+'</b> — <b>'+fmt((d.dataQuality||{}).coMaDon||0)+'</b>/'+fmt((d.dataQuality||{}).tongDong||0)+' dòng trang tính cửa hàng có mã. Đối chiếu:'+' mã đơn cột R trang tính cửa hàng (+ mã trong ghi chú Pos) ↔ cột "Mã bộ đếm" của file kế toán (đọc '+fmt(ac.soMa||0)+' mã ở '+fmt((ac.tabs||[]).length)+' tab). Chỉ xét đơn có Sale được chia ('+esc(d.sharePct)+'%).</div>';
  if (miss.length){
    h += '<div style="overflow-x:auto;max-height:340px;overflow-y:auto"><table class="dash-table"><thead><tr><th>Ngày đơn</th><th>SĐT</th><th>Khách</th><th>Sale</th><th>Mã bộ đếm</th><th style="text-align:right">Giá trị đơn</th><th style="text-align:right">Sale '+esc(d.sharePct)+'%</th><th style="text-align:right">Quầy</th><th>Trạng thái</th></tr></thead><tbody>';
    miss.slice(0, 300).forEach(function(e){
      h += '<tr><td style="white-space:nowrap">'+esc(e.ngay||'')+'</td><td>'+esc(e.phone||'')+'</td><td>'+esc(e.khachHang||e.tenKh||'')+'</td><td>'+esc((e.sales||[]).join(', '))+'</td><td>'+esc((e.codes||[]).join(', ')||'—')+
        '</td><td style="text-align:right">'+_srMoney(e.giaTri)+'</td><td style="text-align:right">'+_srMoney(e.chiaSale)+'</td><td style="text-align:right">'+_srMoney(e.phanQuay)+'</td><td>'+
        (e.status==='chua-ghi'?'<b style="color:#b91c1c">❌ KT chưa ghi</b>':'<span style="color:#92400e">⚠ thiếu mã bộ đếm</span>')+'</td></tr>';
    });
    h += '</tbody></table></div>'+(miss.length>300?'<div style="font-size:11px;color:var(--muted)">Hiện 300/'+miss.length+' đơn — xuất file để xem đủ.</div>':'');
  } else h += '<div style="color:var(--green);font-size:12px">✔ Mọi đơn có Sale được chia đều đã có trong file kế toán.</div>';
  if (lech.length){   // ĐÃ GHI nhưng SỐ TIỀN lệch: sắp theo mức lệch phần sale giảm dần (âm = KT ghi THIẾU cho sale)
    var ls = lech.slice().sort(function(a, b){ return Math.abs((b.tien||{}).lechSale||0) - Math.abs((a.tien||{}).lechSale||0); });
    h += '<div style="margin-top:12px;font-weight:700;font-size:13px;color:#9a3412">💸 KT ghi LỆCH TIỀN — '+fmt(lech.length)+' đơn (lệch phần sale cộng lại '+_srMoney(sm.lechSaleTong||0)+'; âm = KT ghi thiếu cho Sale)</div>'+
      '<div style="overflow-x:auto;max-height:340px;overflow-y:auto"><table class="dash-table"><thead><tr><th>Mã bộ đếm</th><th>Loại lệch</th><th>Sale (báo cáo L)</th><th>Sale (KT ghi)</th><th style="text-align:right">Giá trị Pos</th><th style="text-align:right">Tổng KT</th><th style="text-align:right">Sale dự kiến</th><th style="text-align:right">Sale KT ghi</th><th style="text-align:right">Lệch sale</th><th>Dòng trong file KT</th></tr></thead><tbody>';
    ls.slice(0, 300).forEach(function(e){
      var t = e.tien || {};
      h += '<tr><td style="white-space:nowrap"><b>'+esc((e.codes||[]).join(' ; ')||'—')+'</b></td><td>'+esc(_srLTienLbl_(t.status))+'</td><td>'+esc((e.sales||[]).join(', '))+'</td><td>'+esc((t.salesKT||[]).join(', ')||'—')+'</td>'+
        '<td style="text-align:right">'+_srMoney(t.posTong||0)+'</td><td style="text-align:right">'+_srMoney(t.ktTong||0)+'</td><td style="text-align:right">'+_srMoney(t.saleDuKien||0)+'</td><td style="text-align:right">'+_srMoney(t.ktSale||0)+'</td>'+
        '<td style="text-align:right;font-weight:700;color:'+((t.lechSale||0)<0?'#b91c1c':'#9a3412')+'">'+_srMoney(t.lechSale||0)+'</td><td style="font-size:11px;color:var(--muted)">'+esc((e.sheet||'')+(t.lines&&t.lines.length?' · dòng '+t.lines.join(', '):''))+'</td></tr>';
    });
    h += '</tbody></table></div>'+(ls.length>300?'<div style="font-size:11px;color:var(--muted)">Hiện 300/'+ls.length+' đơn — xuất file để xem đủ.</div>':'');
  }
  return h + '</div>';
}
// Xuat file doi chieu cho Sale gui ke toan: sheet "KT chưa ghi" (theo ma bo dem, bo cuc giong file ke toan: cap dong Quay + Sale) + sheet "Thiếu mã bộ đếm".
function _srLLechSheet_(d){   // [header, ...dong] cho sheet "KT ghi lệch tiền"; so tien la SO
  var ac = (d && d.acctCheck) || {}, pct = d && d.sharePct != null ? d.sharePct : 30;
  var head = ['Mã bộ đếm','Loại lệch','Ngày đơn Pos','SĐT','Khách','Sale (báo cáo L)','Sale (KT ghi)','Giá trị đơn Pos','Tổng KT','Lệch tổng','Sale dự kiến ('+pct+'%)','Sale KT ghi','Lệch sale','Quầy dự kiến','Quầy KT ghi','Tab KT','Dòng trong file KT','Dòng Pos','Dòng trang tính cửa hàng'];
  var rows = (ac.lech || []).slice().sort(function(a, b){ var ca = (a.codes||[])[0] || '', cb = (b.codes||[])[0] || ''; return ca < cb ? -1 : ca > cb ? 1 : 0; }).map(function(e){
    var t = e.tien || {};
    return [(e.codes||[]).join(' ; '), _srLTienLbl_(t.status), e.ngay||'', e.phone||'', e.khachHang||e.tenKh||'', (e.sales||[]).join(', '), (t.salesKT||[]).join(', '), t.posTong||0, t.ktTong||0, t.lechTong||0, t.saleDuKien||0, t.ktSale||0, t.lechSale||0, t.quayDuKien||0, t.ktQuay||0, e.sheet||'', (t.lines||[]).join(', '), e.posRow, (e.storeRows||[]).join(', ')];
  });
  return [head].concat(rows);
}
// Dựng 3 bảng đối chiếu kế toán của Báo cáo L (KT chưa ghi / Thiếu mã bộ đếm / KT ghi lệch tiền). Tách khỏi _srLExportAcct_ để "Excel đối soát" gộp ở Báo cáo B dùng lại (xuất lẻ không đổi).
function _srLBuildAcctSheets_(d){
  var ac = (d && d.acctCheck) || {};
  var head = ['Mã bộ đếm','Ngày đơn','SĐT','Khách','Kênh bán','Sale bán','Giá trị đơn','Phần Sale ('+d.sharePct+'%)','Phần Quầy','Dòng Pos','Dòng trang tính cửa hàng','Cách xử lý (Báo cáo L)'];
  var lbl = { 'tinh':'Tính thêm cho Sale', 'trung':'Trùng thẻ Pos', 'mot-phan':'Trùng một phần', 'chua-ghep-don':'Chưa ghép được đơn Pos (giá trị lấy từ cột Doanh thu trang tính cửa hàng)' };
  var chua = [head], thieu = [head];
  (ac.missing||[]).forEach(function(e){
    var base = [(e.codes||[]).join(' ; '), e.ngay||'', e.phone||'', e.khachHang||e.tenKh||'', 'Quầy Hào Nam / ' + (e.nguonDon||''), (e.sales||[]).join(', '), Math.round(e.giaTri||0), e.chiaSale||0, e.phanQuay||0, e.posRow, (e.storeRows||[]).join(', '), lbl[e.loaiXuLy]||e.loaiXuLy||''];
    (e.status === 'chua-ghi' ? chua : thieu).push(base);
  });
  return { head: head, chua: chua, thieu: thieu, lech: _srLLechSheet_(d) };
}
function _srLExportAcct_(){
  var d = _srState.dataL, ac = d && d.acctCheck;
  if (!ac || !((ac.missing||[]).length || (ac.lech||[]).length)){ toast('Không có đơn nào cần xuất.'); return; }
  var tag = (d.dateFrom || _srState.lDateFrom || 'tu-dau') + '_' + (d.dateTo || _srState.lDateTo || 'den-nay');
  var xa = _srLBuildAcctSheets_(d), head = xa.head, chua = xa.chua, thieu = xa.thieu;
  if (typeof XLSX === 'undefined'){
    if (typeof _srGDownloadCsv_ === 'function') _srGDownloadCsv_('KT-chua-ghi_'+tag+'.csv', chua);
    return;
  }
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(chua.length > 1 ? chua : [head, ['(không có đơn nào)']]), 'KT chưa ghi');
  if (thieu.length > 1) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(thieu), 'Thiếu mã bộ đếm');
  var lechRows = xa.lech;   // KT đã ghi nhưng SỐ TIỀN lệch so với Pos
  if (lechRows.length > 1) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(lechRows), 'KT ghi lệch tiền');
  XLSX.writeFile(wb, 'DoiChieuKeToan_'+tag+'.xlsx');
}
function _srLOrderHtml_(o){
  var st = _SR_L_STATUS_[o.status] || ['', '#6b7280', '#f3f4f6'];
  var codes = (o.codes||[]).join(', ');
  var credit = (o.credits||[]).reduce(function(s,c){ return s + (c.amount||0); }, 0);
  return '<div style="border-top:1px dashed var(--border);padding:4px 0;font-size:11px;line-height:1.45">'+
    '<span style="display:inline-block;padding:1px 7px;border-radius:10px;font-weight:600;background:'+st[2]+';color:'+st[1]+'">'+st[0]+'</span> '+
    '<b>'+_srMoney(o.giaTri)+'</b> · '+esc(o.ngay||'')+' · '+esc(o.nguonDon||'')+_srLAcctBadge_(o)+
    '<br><span style="color:var(--muted)">Mã bộ đếm: <b>'+esc(codes||'—')+'</b> · Dòng Pos: <b>'+esc(o.posRow)+'</b> · Thẻ Pos: '+esc(o.theSale||'(trống)')+'</span>'+
    (o.credits && o.credits.length ? '<br>'+o.credits.map(function(c){ return esc(c.sale)+': '+(c.lap?'<span style="color:#92400e">đã tính ở dòng '+esc(c.lap)+'</span>':c.dup?'<span style="color:#92400e">đã có thẻ (bỏ qua '+_srMoney(c.wouldBe)+')</span>':'<b style="color:var(--green)">+'+_srMoney(c.amount)+'</b>'); }).join(' · ') : '')+
    (o.note ? '<br><span style="color:var(--hint)">'+esc(o.note)+'</span>' : '')+
  '</div>';
}
// ── Báo cáo L tách thành các phần để khuôn chung (js/76 uiReportFrame_) xếp lại; HTML từng phần giữ nguyên như cũ ──
function _srLCardsHtml_(d){   // 6-7 thẻ kpi-card (bản cũ, dùng khi chưa nạp js/76)
  var t = d.totals || {}, h = '';
  h += '<div class="kpi-grid" style="margin-bottom:12px">'+
    '<div class="kpi-card"><div class="kpi-val">'+fmt(t.dongHen)+'</div><div class="kpi-label">Lượt KH hẹn qua cửa hàng</div></div>'+
    '<div class="kpi-card"><div class="kpi-val">'+fmt(t.dongCoDon)+'</div><div class="kpi-label">KH có đơn Pos khớp</div></div>'+
    '<div class="kpi-card"><div class="kpi-val">'+fmt(t.soDon)+'</div><div class="kpi-label">Số đơn Pos khớp</div></div>'+
    '<div class="kpi-card"><div class="kpi-val">'+_srMoney(t.doanhThuDon)+'</div><div class="kpi-label">Doanh thu bán được khi khách qua</div></div>'+
    '<div class="kpi-card" style="border-color:var(--green)"><div class="kpi-val" style="color:var(--green)">'+_srMoney(t.daTinh)+'</div><div class="kpi-label">Doanh thu chia thêm cho Sale ('+esc(d.sharePct)+'%)</div></div>'+
    '<div class="kpi-card"><div class="kpi-val" style="color:#92400e">'+_srMoney(t.trungBoQua)+'</div><div class="kpi-label">Đã có thẻ trên Pos (bỏ qua, tránh trùng)</div></div>'+
    (d.acctCheck && d.acctCheck.ok ? '<div class="kpi-card" style="border-color:'+(d.acctCheck.summary.chuaGhi?'#dc2626':'var(--green)')+'"><div class="kpi-val" style="color:'+(d.acctCheck.summary.chuaGhi?'#dc2626':'var(--green)')+'">'+fmt(d.acctCheck.summary.chuaGhi)+'</div><div class="kpi-label">Đơn KT chưa ghi</div></div>' : '')+
  '</div>';
  return h;
}
function _srLStats_(d){   // cùng số liệu với _srLCardsHtml_, cho uiStat_
  var t = d.totals || {}, a = d.acctCheck;
  var s = [
    { label: 'Lượt KH hẹn qua cửa hàng', value: fmt(t.dongHen) },
    { label: 'KH có đơn Pos khớp', value: fmt(t.dongCoDon) },
    { label: 'Số đơn Pos khớp', value: fmt(t.soDon) },
    { label: 'Doanh thu bán được khi khách qua', value: _srMoney(t.doanhThuDon) },
    { label: 'Doanh thu chia thêm cho Sale (' + d.sharePct + '%)', value: _srMoney(t.daTinh), tone: 'success' },
    { label: 'Đã có thẻ trên Pos (bỏ qua, tránh trùng)', value: _srMoney(t.trungBoQua), tone: 'warning' }
  ];
  if (a && a.ok) s.push({ label: 'Đơn KT chưa ghi', value: fmt(a.summary.chuaGhi), tone: a.summary.chuaGhi ? 'danger' : 'success' });
  return s;
}
function _srLTopHtml_(d){   // khối đối chiếu kế toán + dòng nguồn
  var h = '';
  h += _srLAcctHtml_(d);
  h += '<div style="font-size:11.5px;color:var(--muted);margin-bottom:10px">'+esc(d.note||'')+' · Nguồn: tab "'+esc(d.sheetName||'')+'" · <a href="https://docs.google.com/spreadsheets/d/'+esc(d.sheetId)+'" target="_blank" rel="noopener">mở trang tính</a></div>';
  return h;
}
function _srLWarnHtml_(d){   // cảnh báo chất lượng dữ liệu (rỗng nếu không có)
  var dq = d.dataQuality || {}, h = '';
  var warns = [];
  if (dq.thieuSdt) warns.push(dq.thieuSdt+' dòng thiếu SĐT (không khớp được đơn)');
  if (dq.thieuNgay) warns.push(dq.thieuNgay+' dòng thiếu/sai ngày hẹn');
  if (dq.thieuSale) warns.push(dq.thieuSale+' dòng chưa ghi tên Sale');
  if (d.unresolved && d.unresolved.length) warns.push('Chưa khớp được tên Sale: <b>'+d.unresolved.map(function(u){ return esc(u.raw)+' ('+u.count+')'; }).join(', ')+'</b> — vào "📥 Báo cáo Pancake → Khớp tên" hoặc bảng Danh sách Sale để khớp');
  if (warns.length) h += '<div style="background:#fff7ed;border:1px solid #fed7aa;color:#9a3412;border-radius:8px;padding:8px 12px;margin-bottom:12px;font-size:12px">⚠️ '+warns.join('<br>⚠️ ')+'<div style="font-size:10.5px;color:#b45309;margin-top:3px">(thống kê trên toàn bộ trang tính, không phụ thuộc bộ lọc ngày)</div></div>';
  return h;
}
function _srLTablesHtml_(d, rows){   // bảng Theo Sale + chú thích + chi tiết khách qua cửa hàng
  var h = '';
  // Theo Sale
  h += '<div style="font-weight:700;font-size:13px;margin:6px 0">Theo Sale</div>';
  h += '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Sale</th><th style="text-align:right">KH hẹn</th><th style="text-align:right">KH có đơn</th><th style="text-align:right">Số đơn</th><th style="text-align:right">Doanh thu đơn</th><th style="text-align:right">Doanh thu chia thêm ('+esc(d.sharePct)+'%)</th><th style="text-align:right">Đã trùng thẻ Pos</th></tr></thead><tbody>';
  var tot = { kh:0, co:0, don:0, dt:0, cr:0, dup:0 };
  (d.bySale||[]).forEach(function(x){
    tot.kh+=x.khHen; tot.co+=x.khCoDon; tot.don+=x.soDon; tot.dt+=x.doanhThuDon; tot.cr+=x.credited; tot.dup+=x.dupSkipped;
    h += '<tr><td><b>'+esc(x.sale)+'</b></td><td style="text-align:right">'+fmt(x.khHen)+'</td><td style="text-align:right">'+fmt(x.khCoDon)+'</td><td style="text-align:right">'+fmt(x.soDon)+'</td><td style="text-align:right">'+_srMoney(x.doanhThuDon)+'</td><td style="text-align:right;font-weight:700;color:var(--green)">'+_srMoney(x.credited)+'</td><td style="text-align:right;color:#92400e">'+_srMoney(x.dupSkipped)+'</td></tr>';
  });
  if (!(d.bySale||[]).length) h += '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:16px">Không có dữ liệu trong khoảng ngày này</td></tr>';
  else h += _srTotalRowHtml_(['Tổng (cộng theo từng Sale)', fmt(tot.kh), fmt(tot.co), fmt(tot.don), _srMoney(tot.dt), _srMoney(tot.cr), _srMoney(tot.dup)]);
  h += '</tbody></table></div>';
  h += '<div class="guide-text" style="font-size:10.5px;color:var(--hint);margin:3px 0 12px">Cột "Doanh thu đơn" của từng Sale là doanh thu đầy đủ của các đơn khách mua khi qua cửa hàng (đơn có 2 Sale sẽ hiện ở cả 2 dòng); "Doanh thu chia thêm" mới là số tính cho Sale.</div>';

  // Chi tiet
  h += '<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0"><span style="font-weight:700;font-size:13px">Chi tiết khách qua cửa hàng ('+fmt(rows.length)+' dòng)</span>'+
    '<input type="text" value="'+esc(_srState.lSearch||'')+'" placeholder="🔍 Tìm tên KH / SĐT / Sale..." oninput="_srState.lSearch=this.value;_srLRerenderDetail_()" style="padding:5px 9px;border:1px solid var(--border);border-radius:6px;min-width:220px;background:var(--surface)"></div>';
  h += '<div id="sr-l-detail">'+_srLDetailTable_(rows)+'</div>';
  return h;
}
function _srLRows_(d){ var q = String(_srState.lSearch||'').trim().toLowerCase(); return (d.rows||[]).filter(function(r){ return _srLRowMatchesSearch_(r, q); }); }
function _srRenderL_(d){   // bản cũ (không khuôn): ghép đúng thứ tự thẻ → đối chiếu → cảnh báo → bảng
  if (!d) return '<div style="color:var(--muted);text-align:center;padding:40px">'+esc(_srState.lastFetchError || 'Chưa có dữ liệu — bấm "Lọc".')+'</div>';
  if (d.ok === false || d.error) return '<div style="color:var(--red);padding:20px">⚠️ '+esc(d.error || 'Lỗi tải báo cáo')+'</div>';
  var rows = _srLRows_(d);
  return _srLCardsHtml_(d) + _srLTopHtml_(d) + _srLWarnHtml_(d) + _srLTablesHtml_(d, rows);
}
function _srLDetailTable_(rows){
  var h = '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>Ngày qua CH</th><th>Khách</th><th>Sale (khớp tên)</th><th>Tình trạng ghi trên sheet</th><th style="min-width:330px">Đơn Pos khớp (SĐT + ngày)</th><th style="text-align:right">DT đơn</th><th style="text-align:right">DT chia Sale</th><th>Cảnh báo</th></tr></thead><tbody>';
  rows.forEach(function(r){
    var valid = (r.orders||[]).filter(function(o){ return !o.excluded; });
    var dt = valid.reduce(function(s,o){ return s + (o.giaTri||0); }, 0);
    var cr = valid.reduce(function(s,o){ return s + (o.credits||[]).reduce(function(s2,c){ return s2 + (c.amount||0); }, 0); }, 0);
    h += '<tr'+(r.koDen?' style="opacity:.6"':'')+'>'+
      '<td style="white-space:nowrap">'+esc((r.visitDates||[]).map(_srLDmy_).join(', ') || esc(r.ngayHen))+(r.dateSrc==='den'?'<div style="font-size:10px;color:var(--green)" title="Dùng cột N Ngày KH đến'+(r.ngayHen?' (ngày hẹn ghi: '+esc(r.ngayHen)+')':'')+'">✔ ngày khách đến</div>':'')+'<div style="font-size:10px;color:var(--hint)">sheet dòng '+esc(r.row)+(r.stt?' · STT '+esc(r.stt):'')+'</div></td>'+
      '<td>'+_custLinkHtml_(r.phone, '<b>'+esc(r.tenKh||'—')+'</b>')+'<div style="font-size:11px;color:var(--muted)">'+_custLinkHtml_(r.phone, esc(_srStPh_(r)))+(r.kenh?' · '+esc(r.kenh):'')+'</div></td>'+
      '<td>'+((r.sales||[]).map(function(x){ return '<b>'+esc(x.name)+'</b>'+(x.raw!==x.name?'<span style="font-size:10px;color:var(--hint)"> ('+esc(x.raw)+')</span>':''); }).join('<br>') || '<span style="color:var(--muted)">—</span>')+'</td>'+
      '<td style="font-size:11px;max-width:200px">'+esc([r.tinhTrang, r.capNhat].filter(Boolean).join(' · ')).substring(0,220)+'</td>'+
      '<td>'+((r.orders||[]).map(_srLOrderHtml_).join('') || '<span style="color:var(--muted);font-size:11px">— chưa có đơn Pos khớp —</span>')+'</td>'+
      '<td style="text-align:right">'+(valid.length?_srMoney(dt):'—')+'</td>'+
      '<td style="text-align:right;font-weight:700;color:var(--green)">'+(cr?_srMoney(cr):'—')+'</td>'+
      '<td style="font-size:11px;color:#9a3412">'+esc((r.flags||[]).join(' · '))+'</td></tr>';
  });
  if (!rows.length) h += '<tr><td colspan="8" style="text-align:center;color:var(--muted);padding:20px">Không có dòng nào</td></tr>';
  return h + '</tbody></table></div>';
}
function _srLRerenderDetail_(){
  var d = _srState.dataL, el = document.getElementById('sr-l-detail');
  if (!d || !el) return;
  var q = String(_srState.lSearch||'').trim().toLowerCase();
  el.innerHTML = _srLDetailTable_((d.rows||[]).filter(function(r){ return _srLRowMatchesSearch_(r, q); }));
}
async function _srLSavePct_(){
  var el = document.getElementById('sr-l-pct');
  var v = el ? parseFloat(String(el.value).replace(',', '.')) : NaN;
  if (isNaN(v) || v <= 0 || v > 100){ toast('Nhập % trong khoảng 1–100'); return; }
  try {
    await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'setSetting', key:'storeCaseSharePct', value:String(v) }) });
    toast('✓ Đã lưu tỷ lệ chia '+v+'%'); _srLoad();
  } catch(e){ toast('❌ Lỗi lưu: '+e.message); }
}
function renderSalesReportTabL_(wrap, subTabs){
  var filters = _srBarHtml_(), d = _srState.dataL;
  if (typeof uiReportFrame_ !== 'function'){   // dự phòng: js/76 chưa nạp → giao diện cũ
    wrap.innerHTML = filters + (_srState.loading ? '<div style="color:var(--muted);text-align:center;padding:40px">Đang tải...</div>' : _srRenderL_(d));
    return;
  }
  var o = { id: 'L', barHtml: filters, loading: !!_srState.loading, retry: '_srApply()' };
  if (!_srState.loading){
    if (!d) o.empty = _srState.lastFetchError || 'Chưa có dữ liệu — bấm "Lọc".';
    else if (d.ok === false || d.error) o.error = d.error || 'Lỗi tải báo cáo';
    else { o.noticeHtml = _srLWarnHtml_(d); o.stats = _srLStats_(d); o.tableHtml = _srLTopHtml_(d) + _srLTablesHtml_(d, _srLRows_(d)); }
  }
  wrap.innerHTML = uiReportFrame_(o);
}
// Dựng bảng "tổng hợp theo Sale" (kind='summary') hoặc "chi tiết từng đơn" (mặc định) của Báo cáo L. Tách khỏi _srLExportCsv_ để "Excel đối soát" gộp ở Báo cáo B dùng lại (xuất CSV lẻ không đổi).
function _srLBuildRows_(d, kind){
  if (kind === 'summary'){
    var rs = [['Sale','KH hẹn qua CH','KH có đơn','Số đơn','Doanh thu đơn (đầy đủ)','Doanh thu chia thêm ('+d.sharePct+'%)','Đã có thẻ trên Pos (bỏ qua)']];
    (d.bySale||[]).forEach(function(x){ rs.push([x.sale, x.khHen, x.khCoDon, x.soDon, x.doanhThuDon, x.credited, x.dupSkipped]); });
    rs.push(['Tổng đơn duy nhất', d.totals.dongHen, d.totals.dongCoDon, d.totals.soDon, d.totals.doanhThuDon, d.totals.daTinh, d.totals.trungBoQua]);
    return rs;
  }
  var head = ['Dòng trang tính','STT','Ngày qua CH','Tên KH','SĐT','Kênh','Sale ghi trên sheet','Sale (đã khớp)','Tình trạng KH (sheet)','Doanh thu NV cửa hàng ghi (sheet)','NV cửa hàng lên đơn',
    'Ngày đơn Pos','Nguồn đơn','Mã bộ đếm','Dòng sheet Pos (dữ liệu đơn)','Ghi chú đơn Pos (cột Q)','Sản phẩm','Giá trị đơn (sau giảm giá)','Thẻ Pos hiện tại','Trạng thái xử lý','Sale nhận','% chia','Doanh thu chia cho Sale','Sale đã có thẻ (bỏ qua)','Ghi chú / lý do','Cảnh báo dòng sheet'];
  var out = [head];
  var statusLbl = { 'tinh':'Tính thêm cho Sale', 'trung':'Trùng thẻ Pos - bỏ qua', 'mot-phan':'Trùng một phần', 'hoan':'Đơn hoàn - không tính', 'khong-sale':'Chưa khớp tên Sale' };
  (d.rows||[]).forEach(function(r){
    var base = [r.row, r.stt, (r.visitDates||[]).join(' ; ') + (r.dateSrc==='den' ? ' (ngày KH đến)' : ''), r.tenKh, _srStPh_(r), r.kenh, r.saleRaw, (r.sales||[]).map(function(x){return x.name;}).join(', '), [r.tinhTrang, r.capNhat].filter(Boolean).join(' · '), r.doanhThuSheet, r.nvCh];
    var flags = (r.flags||[]).join(' · ');
    if (!(r.orders||[]).length){ out.push(base.concat(['','','','','','','','','','','','','','','', flags])); return; }
    r.orders.forEach(function(o){
      var ord = [o.ngay, o.nguonDon, (o.codes||[]).join(' ; '), o.posRow, o.ghiChu, o.sanPham, o.giaTri, o.theSale];
      if (!(o.credits||[]).length){ out.push(base.concat(ord, [statusLbl[o.status]||o.status, '', '', 0, '', o.note, flags])); return; }
      o.credits.forEach(function(c){
        out.push(base.concat(ord, [statusLbl[o.status]||o.status, c.sale, d.sharePct+'%', c.amount, c.lap?'Đã tính ở dòng '+c.lap:(c.dup?'Có':''), o.note, flags]));
      });
    });
  });
  return out;
}
function _srLExportCsv_(kind){
  var d = _srState.dataL;
  if (!d || !d.rows){ toast('Chưa có dữ liệu — bấm "Lọc" trước.'); return; }
  var tag = (d.dateFrom || _srState.lDateFrom || 'tu-dau') + '_' + (d.dateTo || _srState.lDateTo || 'den-nay');
  _srGDownloadCsv_((kind === 'summary' ? 'KH-qua-cua-hang_tong-hop_' : 'KH-qua-cua-hang_chi-tiet_')+tag+'.csv', _srLBuildRows_(d, kind));
}
