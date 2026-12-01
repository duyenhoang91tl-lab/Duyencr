function doGet(e) {
  var p = (e && e.parameter) || {};
  var action = p.action || '';
  // ping (28/11/2026): trả lời NGAY, KHÔNG mở Sheet nào, KHÔNG đọc Script Properties — để ĐO độ trễ thuần của Apps Script (so với `count` mở 2 bảng tính ≈3,9 s đo từ máy Duyên).
  // NGUYÊN NHÂN GỐC cần có: doGetCore_ luôn `getCrmSS_()` (mở bảng tính) trước MỌI action nên không biết 3,9 s là do mở Sheet hay do nền tảng Apps Script. Hai hướng xử lý khác nhau hoàn toàn.
  if (action === 'ping') return jsonOut_({ ok: true, ver: PK_GAS_VER_, t: Date.now() });
  if (action === 'ntlReport') return _adminKeyOk_(p.adminKey) ? jsonOut_(_ntlReport_()) : jsonOut_({ error: 'Can khoa quan tri (adminKey).' });
  if (action === 'getSetting' && _isSensitiveSettingKey_(p.key)) return jsonOut_({ value: null });
  if (action === 'getGasSource' && !_adminKeyOk_(p.adminKey)) return jsonOut_({ error: 'Can khoa quan tri (adminKey) de lay ma nguon GAS.' });
  if (p.token) { var _dsu = _demoSessionUser_(p.token); if (_dsu) return _demoSessionGet_(action, p, e, _dsu); }   // tai khoan test nhan ra tu token phien: loc theo sale da chon
  if (p.demo) {
    if (!_demoTokenOk_(p.demo)) return jsonOut_({ error: 'Phien tai khoan test khong hop le — dang nhap lai.' });
    if (DEMO_ALLOWED_GET_[action] !== 1) return jsonOut_({ error: 'Tai khoan test khong duoc phep thao tac nay.' });
    return _demoClip_(doGetCore_(e), action);
  }
  if (PLIB_GET_ACTIONS_[action] === 1) return plibDoGet_(action, p);   // thu vien san pham (thu muc anh theo SP/combo): tu kiem token
  if (MLIB_GET_ACTIONS_[action] === 1) return mlibDoGet_(action, p);   // thu vien anh/ghi am/mau tin: tu kiem token
  if (KHD_GET_ACTIONS_[action] === 1) return khdDoGet_(p);   // thao luan khach (noi bo): tu kiem token
  if (LOYALTY_GET_ACTIONS_[action] === 1) return loyaltyDoGet_(action, p);
  if (TICKET_GET_ACTIONS_[action] === 1) return ticketDoGet_(action, p);   // Ticket (token): danh sach
  if (COMMCLOSE_GET_ACTIONS_[action] === 1) return commCloseDoGet_(action, p);   // chot ky hoa hong (token, admin): ky da chot
  if (KPICOMMIT_GET_ACTIONS_[action] === 1) return kpiCommitDoGet_(action, p);   // KPI tu cam ket (token): danh sach theo thang   // diem tich luy + lich su hang khach (token, moi tai khoan dang nhap)
  if (CRM_ORDER_GET_ACTIONS_[action] === 1) return crmOrderDoGet_(action, p);   // danh sach Don CRM (sheet rieng, token): admin xem tat ca, tai khoan khac chi don cua minh
  if (KENH_GET_ACTIONS_[action] === 1) return kenhDoGet_(action, p);   // Don cac kenh theo giai doan kieu Base (sheet rieng 'Don Kenh', token)
  if (POS_ORDER_GET_ACTIONS_[action] === 1) return posOrderDoGet_(action, p);   // Don POS (sheet 'du lieu don') CHI XEM, token, phan quyen nhu Don CRM
  if (TEAMBONUS_GET_ACTIONS_[action] === 1) return teamBonusDoGet_(action, p);   // thuong phat doi Sale Online/Van phong (Bao cao B): token -> phan quyen
  if (SPLIT_GET_ACTIONS_[action] === 1) return splitDoGet_(action, p);   // don chia (bao cao M + danh sach don chia): token -> phan quyen theo vai tro
  if (CHAT_GET_ACTIONS_[action] === 1) return chatDoGet_(action, p);   // chat noi bo: tu kiem token, khong qua doGetCore_
  _ntlNote_('GET', action, p.token, p.src, p.ek);
  var _denG = _enforceCheck_(action, p.token, p.ek, p.src);
  if (_denG) return jsonOut_(_denG);
  var _gateErr = _featureGate_(action, p.token);
  if (_gateErr) return jsonOut_(_gateErr);
  var _ownErr = _ownerGate_(action, p.token);
  if (_ownErr) return jsonOut_(_ownErr);
  var _scpErr = _scopeGate_(action, p.token, p.phone, p.via);
  if (_scpErr) return jsonOut_(_scpErr);
  if (SCOPE_LIST_ACTIONS_[action] && p.token) { var _scpL = _scopeListServe_(action, p, e); if (_scpL) return _scpL; }
  return doGetCore_(e);
}

// ═══════════════════════════════════════════════════════════════
//  doGet
// ═══════════════════════════════════════════════════════════════
function doGetCore_(e) {
  var aRpt_ = (e && e.parameter && e.parameter.action) || '';
  if (!_RPT_MEMO_ && _RPT_MEMO_ACTIONS_[aRpt_] === 1) return _rptMemoRun_(function () { return doGetCore_(e); });   // bao cao: doc moi sheet cau hinh 1 lan / request
  try {
    var ss = getCrmSS_();
    var action = (e && e.parameter && e.parameter.action) ? e.parameter.action : '';

    // ── lookup theo phone (ZaloAI extension) ──
    // donOrdersByPhone: cac don POS (sheet 'du lieu don') cua 1 SDT -- Sasum dung cho muc "Lich su dat hang": KH da co don Pos thi
    // chi hien don Pos (Pos la chuan; don len Base cung da co tren Pos), BO QUA don Base. Moi don: ngay ISO, san pham, doanh thu sau giam, nguon...
    if (action === 'donOrdersByPhone') {
      var phDo = (e && e.parameter && e.parameter.phone) ? String(e.parameter.phone) : '';
      if (!phDo) return jsonOut_({ ok: false, error: 'Thieu phone' });
      return jsonOut_({ ok: true, orders: getDonOrdersByPhone_(phDo) });
    }
    // cskhDetail: CHI chi tiet CSKH-Duyen cua 1 SDT (Sasum tab Tong quan, lazy khi CS mo ho so).
    // Nhe hon 'lookup' rat nhieu: KHONG doc CareData/Orders, chi findCskhRowsByPhone_ (index SDT + vai dong). Cache 60s theo SDT.
    if (action === 'cskhDetail') {
      var phCk = (e && e.parameter && e.parameter.phone) ? String(e.parameter.phone) : '';
      if (!phCk) return jsonOut_({ ok: false, error: 'Thieu phone' });
      var cacheCk = CacheService.getScriptCache();
      var cKeyCk = 'ckd_' + normPhone_(phCk);
      var hitCk = cacheCk.get(cKeyCk);
      if (hitCk) { try { return jsonOut_(JSON.parse(hitCk)); } catch (eh) {} }
      var resCk = { ok: true, cskh: findCskhRowsByPhone_(phCk) };
      try { cacheCk.put(cKeyCk, JSON.stringify(resCk), 60); } catch (ep) {}
      return jsonOut_(resCk);
    }
    if (action === 'lookup') {
      var phone = (e && e.parameter && e.parameter.phone) ? String(e.parameter.phone) : '';
      if (!phone) return jsonOut_({ error: 'Thieu phone' });
      var cache = CacheService.getScriptCache();
      var cKey = 'lk_' + normPhone_(phone);
      var cached = cache.get(cKey);
      if (cached) { try { return jsonOut_(JSON.parse(cached)); } catch(ec) {} }
      var res = { ok: true, care: findCareByPhone_(phone), orders: readOrdersByPhone_(phone), cskh: findCskhRowsCached_(phone), don: findDonRowsByPhone_(phone) };
      try { cache.put(cKey, JSON.stringify(res), 15); } catch(ec) {}
      return jsonOut_(res);
    }

    // ── danh sach KH + trang thai CS (appweb + extension) ──
    if (action === 'customers') {
      var sinceC = (e && e.parameter && e.parameter.since) ? String(e.parameter.since) : '';
      if (sinceC) {
        var sbDlt = sbReadCareDelta_(sinceC);   // Supabase buoc 4e-1; undefined = doc Sheets nhu cu, null = qua nhieu thay doi -> keo FULL
        var dlt = sbDlt !== undefined ? sbDlt : readCareDelta_(ss.getSheetByName(SH_CARE), sinceC);
        if (dlt) return jsonOut_(dlt);   // chi cac dong doi (khong kem careStatus — client lay o lan keo FULL)
      }
      var cache2 = CacheService.getScriptCache();
      var cKey2  = 'customers_v12';
      var cached2 = cache2.get(cKey2);
      if (cached2) { try { return jsonOut_(JSON.parse(cached2)); } catch(ec) {} }
      var sbAllRows = sbReadCareAll_();   // Supabase buoc 4e-2; undefined = doc Sheets nhu cu
      var res2 = { rows: sbAllRows !== undefined ? sbAllRows : readCare_(ss.getSheetByName(SH_CARE)), careStatus: readCareStatus_(ss) };
      try { cache2.put(cKey2, JSON.stringify(res2), 300); } catch(ec) {}
      return jsonOut_(res2);
    }

    if (action === 'orders') {
      // TOI UU (v13.20): NGUYEN NHAN GOC cham — action nay doc NGUYEN sheet DT TONG moi lan, khong cache, ma moi tab CRM dang mo
      // keo no dinh ky -> N CS = N lan doc toan sheet moi chu ky. Nay cache 45s (_cachePutBig_ chia manh, vuot gioi han 100KB/key);
      // xoa ngay khi CRM ghi DT TONG (patchOrder_/deleteOrder_/deleteDuplicateOrders_/dedup/import). Sua tay tren Sheet: toi da 45s.
      // KHONG cache khi co dong loi doc (de lan sau thu lai + app tiep tuc canh bao).
      var _ordCached = _cacheGetBig_('orders_v1');
      if (_ordCached) { try { return jsonOut_(JSON.parse(_ordCached)); } catch (ecOrd) {} }
      var _ordersOut = readAllOrders_();
      var _ordersResp = { orders: _ordersOut };
      // Neu co dong bi loi khi doc, bao ve ngoai response (khong chi nam trong Logger.log noi
      // bo) de app hien canh bao ro rang thay vi am tham coi so dong doc duoc la toan bo su that.
      if (readAllOrders_.lastErrorCount) {
        _ordersResp.errorCount = readAllOrders_.lastErrorCount;
        _ordersResp.errorSample = readAllOrders_.lastErrorSample;
      } else {
        try { _cachePutBig_('orders_v1', JSON.stringify(_ordersResp), 45); } catch (ecOrd2) {}
      }
      return jsonOut_(_ordersResp);
    }
    if (action === 'teams')     return jsonOut_({ teams: readTeams_(ss.getSheetByName(SH_TEAM)) });
    if (action === 'mktTeams')  return jsonOut_({ teams: readMktTeams_() });
    if (action === 'saleMatchCandidates') return jsonOut_(saleMatchCandidates_(e.parameter || {}));
    if (action === 'khoList')   return jsonOut_({ kho: readKho_() });
    if (action === 'khoCombo')  return jsonOut_({ combos: readKhoCombo_() });
    if (action === 'tonKhoTruDonTrangThai') return jsonOut_(tonKhoTruDonStatus_());
    if (action === 'tonKho')    return jsonOut_({ items: readTonKho_((e && e.parameter && e.parameter.khoId) || '') });
    if (action === 'tonKhoAsk') return jsonOut_({ ok: true, text: _tkAiAnswer_(String((e && e.parameter && e.parameter.q) || '').slice(0, 200)) });
    if (action === 'tonKhoLog') return jsonOut_({ log: readTonKhoLog_((e && e.parameter) || {}) });
    // KHONG tra passHash (2026-10-11). Co token hop le -> du truong (perms...); khong token -> rut gon cho extension.
    if (action === 'users')     return jsonOut_({ users: _usersForClient_(readUsers_(ss.getSheetByName(SH_USER)), !!_sessUser_(e && e.parameter && e.parameter.token)) });
    // ── Bao cao Pancake (nhap tu file Excel "Thong ke tuong tac") ──
    if (action === 'pancakeNameMap') return jsonOut_({ map: readPancakeMap_(), allNames: pancakeAllNames_() });
    if (action === 'pancakeReport')  return jsonOut_(buildPancakeReport_(e.parameter.from, e.parameter.to, e.parameter.split));
    // ── Bao cao SDT mang ve/don chot Pancake (nhap tu file "Thong ke nhan vien") ──
    if (action === 'pancakeSdtReport') return jsonOut_(buildPancakeSdtReport_(e.parameter.from, e.parameter.to, e.parameter.split));
    // ── Khop Page Pancake (pageId) <-> Kenh ban chuan trong DT TONG ──
    if (action === 'pancakePageMap') return jsonOut_({ map: readPancakePageMap_(), allPages: pancakeAllPages_() });
    // ── Bao cao KPI tong hop (DT TONG + Pancake tuong tac + SDT) ──
    if (action === 'kpiReport') {
      var pKpiSale = (e.parameter.sale || '').split(',').map(function(s){return s.trim();}).filter(function(s){return s;});
      return jsonOut_(buildKpiReport_(e.parameter.from, e.parameter.to, pKpiSale));
    }
    if (action === 'saleDirectory') return jsonOut_(readSaleDirectory_());
    if (action === 'saleGroups') return jsonOut_({ ok: true, groups: readSaleGroups_() });
    if (action === 'posMonthAdjust') return jsonOut_(posMonthAdjust_(e.parameter.month));
      if (action === 'posBaseFailed') return jsonOut_(posBaseFailed_(e.parameter.month));   // Bao cao don that bai tren Base (chot thang): liet ke don Pos bi loai vi goc Base That bai
    if (action === 'posMonthK') return jsonOut_(posKReport_(e.parameter.month));   // Bao cao K — Chot thang (doanh thu + sau hoan/huy, chi sale phong kinh doanh/phong Sale/Online)
    // ── Nguon "Cham soc" (KH them nhanh, sheet rieng) — khong gop CareData/bao cao A-B-C ──
    if (action === 'careLeads') return jsonOut_({ rows: readCareLeads_() });
    // ── Nguon "CSKH-Duyên" (sheet thu 3, cung file DT TONG) — CRM gop vao khach theo SDT, xem readCskhDuyen_ ──
    if (action === 'cskhDuyen') { var rowsCk = readCskhDuyen_(); return jsonOut_({ ok: true, found: rowsCk.found, rows: rowsCk.rows, total: rowsCk.total, noPhone: rowsCk.noPhone, noPhoneSample: rowsCk.noPhoneSample, cols: rowsCk.cols }); }
    // Ban NHE cho FE keo hang loat (xem readCskhDuyenLite_) — FE da goi action nay tu truoc
    // nhung backend truoc day CHUA CO handler, khien danh sach CSKH-Duyên khong len duoc tren CRM.
    if (action === 'cskhDuyenLite') {
      var liteCk = readCskhDuyenLite_();
      return jsonOut_({ ok: true, found: liteCk.found, rows: liteCk.rows, total: liteCk.total, noPhone: liteCk.noPhone, noPhoneSample: liteCk.noPhoneSample });
    }
    // ── Tap SDT co trong "dữ liệu đơn" — chi de loc nguon o man hinh chinh (cache 10') ──
    // Danh sach san pham (ma + ten) trong "du lieu don" cho o tim/tick san pham cua Chuong trinh thuong (cache 10').
    if (action === 'fuResults') {   // ket qua viec cham soc theo moc: ?from=yyyy-MM-dd&to=yyyy-MM-dd
      return jsonOut_({ ok: true, results: readFuResults_(e && e.parameter && e.parameter.from, e && e.parameter && e.parameter.to) });
    }
    if (action === 'searchOrder') {   // tim theo ma don -> { ok, results:[{src,code,phone,date,product,revenue,note}] }
      return jsonOut_({ ok: true, results: searchOrderCode_(e && e.parameter && e.parameter.q) });
    }
    if (action === 'donProducts') {
      var cachedDPr = _cacheGetBig_('don_products_v1');
      if (cachedDPr) { try { return jsonOut_(JSON.parse(cachedDPr)); } catch (ecP) {} }
      var resDPr = { ok: true, products: buildDonProducts_() };
      try { _cachePutBig_('don_products_v1', JSON.stringify(resDPr), 600); } catch (ecP2) {}
      return jsonOut_(resDPr);
    }
    if (action === 'donPhones') {
      // Logic tinh nam trong _donPhonesBuild_ (S2c: nhip tim Supabase dung CHUNG ham nay de Worker tra san ket qua — 1 nguon logic duy nhat, khong sao chep).
      return jsonOut_(_donPhonesBuild_());
    }
    if (action === 'donDaily') {   // don POS THEO TUNG DON (xem _donDailyRows_) — ?days=90 (1..400). Chi cache ban mac dinh 90 ngay, key 'don_daily_v1' xoa CUNG LUC voi donChiTiet_v4/don_phones_v6.
      var daysDD = Math.floor(Number(e && e.parameter && e.parameter.days));
      if (!(daysDD >= 1)) daysDD = 90;
      if (daysDD > 400) daysDD = 400;
      if (daysDD === 90) { var cachedDD = _cacheGetBig_('don_daily_v1'); if (cachedDD) { try { return jsonOut_(JSON.parse(cachedDD)); } catch(ecDD) {} } }
      var resDD = buildDonDaily_(daysDD);
      if (daysDD === 90) { try { _cachePutBig_('don_daily_v1', JSON.stringify(resDD), DON_CACHE_TTL_); } catch(ecDD2) {} }
      return jsonOut_(resDD);
    }
    // CHAN DOAN (chi doc, khong ghi): don POS cua 1 ngay (+ loc theo 1 sale trong the) de doi chieu voi Danh sach KH cua CRM — xem donDayDiag_ + js/86-pos-diag.js.
    // GET ?action=donDayDiag&date=2026-11-16&sale=biichnguyen1993  (sale de trong = moi sale)
    if (action === 'donDayDiag') {
      try { return jsonOut_(donDayDiag_(e && e.parameter ? e.parameter.date : '', e && e.parameter ? e.parameter.sale : '')); }
      catch (edd) { return jsonOut_({ ok: false, error: String(edd && edd.message || edd) }); }
    }

    // ── Tra cuu bang gia (Sheet DANH_MUC, file rieng PRICE_SS_ID) — dung chung cho
    // portal/Sasum/Pancake. Tim khong dau, khop tren MOI cot dang text cua sheet, khong
    // can biet truoc ten cot (tu doc dong tieu de dong 1). ──
    if (action === 'priceAsk') return jsonOut_(priceAsk_(e && e.parameter ? e.parameter.q : '', null, !!(e && e.parameter && String(e.parameter.combo) === '1')));   // tro ly noi bo hoi gia (js/38-pro-dock.js)
    if (action === 'priceItem') return jsonOut_(priceItem_(e && e.parameter ? e.parameter.name : ''));   // tro ly noi bo: bam 1 goi y -> thong tin + bien the (chat lieu/size) + gia (js/38-pro-dock.js)
    if (action === 'goldWeightList') return jsonOut_(goldWeightList_(String((e && e.parameter && e.parameter.refresh) || '') === '1'));   // Check phan vang (CRM + Pancake AI)
    if (action === 'comboList' || action === 'comboSearch') return jsonOut_(comboList_(e && e.parameter ? e.parameter.q : ''));   // combo co san (sheet COMBO)
    if (action === 'posPrice') return jsonOut_(posPrice_(e && e.parameter ? e.parameter.q : ''));   // don gia niem yet cua don POS GAN NHAT theo tung SP (form tao combo, js/93)
    if (action === 'ctkmComboList') return jsonOut_({ ok: true, rows: readCtkmComboList_() });   // CTKM combo tao san (sheet CTKM_COMBO)
    if (action === 'comboImage') return jsonOut_(comboImage_(e && e.parameter ? e.parameter.id : ''));   // byte anh combo (extension dan vao o chat)
    if (action === 'priceSearch') {
      var q = (e && e.parameter && e.parameter.q) ? String(e.parameter.q) : '';
      var cachePS = CacheService.getScriptCache();
      var cKeyPS = 'price_catalog_v4';
      var cachedPS = cachePS.get(cKeyPS);
      var rowsPS;
      if (cachedPS) { try { rowsPS = JSON.parse(cachedPS); } catch(ec) {} }
      if (!rowsPS) {
        rowsPS = readPriceCatalog_();
        try { cachePS.put(cKeyPS, JSON.stringify(rowsPS), 600); } catch(ec) {} // cache 10 phut, sheet gia it doi
      }
      var matched = q ? searchPriceCatalog_(rowsPS, q) : rowsPS.slice(0, 50);
      return jsonOut_({ ok: true, total: rowsPS.length, count: matched.length, rows: matched });
    }

    // ── Tra cuu CHUONG TRINH KHUYEN MAI (Sheet CTKM, cung file PRICE_SS_ID voi DANH_MUC) —
    // tra cuu TRUC TIEP theo tu khoa (giong het co che priceSearch o tren, dung lai
    // searchPriceCatalog_ vi ham do khong hardcode ten cot/sheet), KHONG qua AI — de dung duoc
    // ngay ca khi cac API AI (Groq/Cerebras/Gemini/OpenRouter) dang loi (yeu cau Duyen 26/09/2026).
    if (action === 'ctkmSearch') {
      var qCT = (e && e.parameter && e.parameter.q) ? String(e.parameter.q) : '';
      var cacheCT = CacheService.getScriptCache();
      var cKeyCT = 'ctkm_search_catalog_v1'; // key rieng, KHONG trung voi 'ctkm_catalog_v1' cua action ctkmCatalog (dung _cacheGetBig_/_cachePutBig_ khac co che)
      var cachedCT = cacheCT.get(cKeyCT);
      var rowsCT;
      if (cachedCT) { try { rowsCT = JSON.parse(cachedCT); } catch(ec) {} }
      if (!rowsCT) {
        rowsCT = readCTKMCatalog_();
        try { cacheCT.put(cKeyCT, JSON.stringify(rowsCT), 600); } catch(ec) {} // cache 10 phut, CTKM it doi
      }
      var matchedCT = qCT ? searchPriceCatalog_(rowsCT, qCT) : rowsCT.slice(0, 50);
      return jsonOut_({ ok: true, total: rowsCT.length, count: matchedCT.length, rows: matchedCT });
    }

    // ── TIM ANH SAN PHAM (cot "Link ảnh sản phẩm" CS da dien san trong DANH_MUC, chua link
    // Google Drive) — theo yeu cau Duyen 30/09/2026: thu hep dan giong "Soan don" (Nhom SP ->
    // Ten SP -> Kieu/Size -> Chat lieu, deu co the bo trong) de tim dung bien the, thay vi chi
    // go ten tu do roi doan dai nhat (de nham khi 1 ten co nhieu Size/Chat lieu khac anh nhau).
    if (action === 'plibProduct' || action === 'plibImage') return plibExtGet_(action, (e && e.parameter) || {});   // thu vien SP cho extension (khong can dang nhap)
    if (action === 'productImageFlat') {
      var cacheKeyPIF = 'product_img_flat_v1';
      var cachePIF = CacheService.getScriptCache();
      var cachedPIF = cachePIF.get(cacheKeyPIF);
      if (cachedPIF) { try { return jsonOut_(JSON.parse(cachedPIF)); } catch (ecPIF) {} }
      var resultPIF = buildProductImageFlat_();
      try { if (resultPIF.ok) cachePIF.put(cacheKeyPIF, JSON.stringify(resultPIF), 600); } catch (ecPIF2) {} // cache 10 phut
      return jsonOut_(resultPIF);
    }
    if (action === 'driveImageFromLink') {
      var linkParam = (e && e.parameter && e.parameter.link) ? String(e.parameter.link) : '';
      return jsonOut_(driveImageFromLinkAction_(linkParam));
    }

    // ── CHECKLIST CHAT LUONG TIN NHAN MKT (tab "Checklist MKT" tren index.html) ──
    if (action === 'mktChecklist') return jsonOut_(buildMktChecklistReport_(e.parameter.from, e.parameter.to));

    // ─── Danh muc PHANG cho "Soan don" (Pancake AI): tra cuu theo ten -> dropdown thu hep dan ───
    if (action === 'priceCatalogFlat') {
      var flatJson = _cacheGetBig_('price_flat_v3');
      if (!flatJson) {
        flatJson = JSON.stringify(buildPriceCatalogFlat_());
        _cachePutBig_('price_flat_v3', flatJson, 600); // cache 10 phut, sheet gia it doi
      }
      return ContentService.createTextOutput(flatJson).setMimeType(ContentService.MimeType.JSON);
    }
    // ─── CTKM (Sheet CTKM, cung file PRICE_SS_ID, nam canh sheet DANH_MUC) cho "Soan don" cua
    // Pancake AI: tra ve NGUYEN VAN toan bo dong (khong loc theo tu khoa nhu readCTKMPromotions_,
    // vi o day CS can XEM DUOC het cac CTKM dang co de tu doi chieu, khong phai dang hoi AI).
    // Cache 10 phut, giong het cach lam voi bang gia — CTKM cung it doi trong ngay. ──
    if (action === 'ctkmCatalog') {
      var ctkmJson = _cacheGetBig_('ctkm_catalog_v1');
      if (!ctkmJson) {
        ctkmJson = JSON.stringify({ ok: true, rows: readCTKMCatalog_() });
        _cachePutBig_('ctkm_catalog_v1', ctkmJson, 600);
      }
      return ContentService.createTextOutput(ctkmJson).setMimeType(ContentService.MimeType.JSON);
    }
    // ─── Cay Nhom SP → Ten SP → Kieu/Size (ban cu, giu tuong thich) ───
    if (action === 'priceCatalogTree') {
      var treeJson = _cacheGetBig_('price_tree_v4');
      if (!treeJson) {
        treeJson = JSON.stringify(buildPriceCatalogTree_());
        _cachePutBig_('price_tree_v4', treeJson, 600);
      }
      return ContentService.createTextOutput(treeJson).setMimeType(ContentService.MimeType.JSON);
    }

    if (action === 'audit') {
      var shA = ss.getSheetByName(SH_AUDIT); var auditRows = [];
      var _apAu = String((e.parameter || {}).actionPrefix || '');   // R9c: co tien to -> loc tren toan sheet (xem _auditReadByPrefix_); khong co -> 200 dong moi nhat nhu cu
      if (_apAu) { auditRows = _auditReadByPrefix_(shA, _apAu, (e.parameter || {}).limit); }
      else if (shA && shA.getLastRow() > 1) {
        var lastA = shA.getLastRow();
        var nA = Math.min(200, lastA - 1);
        var vA = shA.getRange(lastA - nA + 1, 1, nA, 6).getValues();
        for (var ai = vA.length - 1; ai >= 0; ai--) {
          auditRows.push({ timestamp: vA[ai][0], user: vA[ai][1], action: vA[ai][2],
            phone: vA[ai][3], oldValue: vA[ai][4], newValue: vA[ai][5] });
        }
      }
      return jsonOut_({ audit: auditRows });
    }

    if (action === 'dashboard') return jsonOut_(buildDashboard_());

    // ── Bao cao doanh so CRM moi (nguon: Google Sheet "DT tong" goc) ──
    if (action === 'salesReportA') {
      var pA = e.parameter || {};
      var fA = { dateFrom: pA.dateFrom || '', dateTo: pA.dateTo || '',
                 dateField: pA.dateField || 'ngayTao',
                 sale: pA.sale ? pA.sale.split(',').map(function(s){return s.trim();}).filter(function(s){return s;}) : [],
                 kenh: pA.kenh ? pA.kenh.split(',').map(function(s){return s.trim();}).filter(function(s){return s;}) : [],
                 sanPham: pA.sanPham || '',
                 byCreator: pA.byCreator === '1' || pA.byCreator === 'true' };
      var cKeyA = _reportCacheKey_('salesA_', fA);
      var cachedA = _cacheGetBig_(cKeyA);   // luu theo cum: ket qua > 100KB truoc day khong bao gio luu duoc (cung loi Bao cao B 2026-11-09)
      if (cachedA) { try { return jsonOut_(JSON.parse(cachedA)); } catch(ec) {} }
      var resA = buildSalesReportA_(fA);
      try { _cachePutBig_(cKeyA, JSON.stringify(resA), 120); } catch(ec) {}
      return jsonOut_(resA);
    }
    if (action === 'teamAnalysis') return teamAnalysis_(e.parameter || {});
    if (action === 'orgOverview') return orgOverview_(e.parameter || {});
    if (action === 'storeCaseReport') {
      var pK = e.parameter || {};
      return jsonOut_(buildStoreCaseReport_({
        dateFrom: pK.dateFrom || '', dateTo: pK.dateTo || '', pct: pK.pct || '', fresh: pK.fresh === '1', noAcct: pK.noAcct === '1', acctFresh: pK.acctFresh === '1',
        sale: pK.sale ? pK.sale.split(',').map(function(s){return s.trim();}).filter(function(s){return s;}) : []
      }));
    }
    if (action === 'salaryReport') return jsonOut_(buildSalaryReport_((e && e.parameter) || {}));
    if (action === 'saleKpiReport') {
      var pF = e.parameter || {};
      var fF = { dateFrom: pF.dateFrom || '', dateTo: pF.dateTo || '',
                 dateField: pF.dateField || 'ngayTao',
                 sale: pF.sale ? pF.sale.split(',').map(function(s){return s.trim();}).filter(function(s){return s;}) : [],
                 kenh: pF.kenh ? pF.kenh.split(',').map(function(s){return s.trim();}).filter(function(s){return s;}) : [],
                 sanPham: pF.sanPham || '', byCreator: false };
      return jsonOut_(buildSaleKpiReport_(fF));
    }
    // ── BAO CAO G: Don bi loai (Huy/Da hoan/Dang hoan/Hoan tien...) — NGUON POS ("dữ liệu đơn"), cung bo loc voi B ──
    // SUA 2026-10-03 theo yeu cau Duyen: G truoc doc "DT TỔNG " (Base) nen so don bi loai lech voi E/F (da Pos).
    if (action === 'failedOrderReport') {
      var pG = e.parameter || {};
      var splitG_ = function(s){ return s ? s.split(',').map(function(x){return x.trim();}).filter(function(x){return x;}) : []; };
      var fG = { dateFrom: pG.dateFrom || '', dateTo: pG.dateTo || '',
                 sale: splitG_(pG.sale), nguon: splitG_(pG.nguon), marketer: splitG_(pG.marketer),
                 sanPham: pG.sanPham || '' };
      var cKeyG = _reportCacheKey_('salesG_pos3_', fG);
      var cachedG = _cacheGetBig_(cKeyG);   // luu theo cum: ket qua > 100KB truoc day khong bao gio luu duoc (cung loi Bao cao B 2026-11-09)
      if (cachedG) { try { return jsonOut_(JSON.parse(cachedG)); } catch(ec) {} }
      var resG = buildFailedOrderReport_(fG);
      try { _cachePutBig_(cKeyG, JSON.stringify(resG), 120); } catch(ec) {}
      return jsonOut_(resG);
    }
    if (action === 'salesReportB') {
      var pB = e.parameter || {};
      var splitCSV_ = function(s){ return s ? s.split(',').map(function(x){return x.trim();}).filter(function(x){return x;}) : []; };
      var fB = { dateFrom: pB.dateFrom || '', dateTo: pB.dateTo || '',
                 sale: splitCSV_(pB.sale), nguon: splitCSV_(pB.nguon), marketer: splitCSV_(pB.marketer),
                 sanPham: pB.sanPham || '',
                 careStatus: splitCSV_(pB.careStatus), khStatus: splitCSV_(pB.khStatus),
                 zaloStatus: splitCSV_(pB.zaloStatus), nickZalo: pB.nickZalo || '',
                 withBaseProduct: true };   // Bao cao check nguoc Base can san pham + kenh cua tung don goc Base (Duyen 2026-11-09); co trong filters nen vao khoa cache luon
      var cacheB = CacheService.getScriptCache();
      var snapB_ = _readPosSnapshots_();   // dau moc chot vao khoa cache: bam Chot/Chot lai la bang Theo Sale doi NGAY (khong doi het 120s cache cu)
      var cKeyB = _reportCacheKey_('salesB6_' + Object.keys(snapB_).sort().map(function(k) { return k.slice(2).replace('-', '') + String((snapB_[k] || {}).closedAt || '').replace(/\D/g, ''); }).join('.') + '_', fB);   // salesB4_ -> salesB5_: ket qua gio co the da tru hoan/huy theo moc chot
      // NGUYEN NHAN GOC Bao cao B "dao nay tai rat lau / khong tai duoc" (Duyen 2026-11-09): CacheService.put CHI nhan gia tri <= 100KB, vuot thi NEM LOI (truoc day bi nuot im lang trong try/catch
      // => KHONG BAO GIO cache duoc). Ket qua B ngay cang phinh (them bao cao don hoan/huy thang truoc toi 3000 don, danh sach don chia...) nen moi lan bam Xem deu tinh lai tu dau.
      // Nay luu/doc theo CUM 30KB (_cachePutBig_/_cacheGetBig_, cung co che donChiTiet_v4) => bam Xem lai trong 120s la tra ngay.
      var cachedB = _cacheGetBig_(cKeyB);
      if (cachedB) { try { return jsonOut_(JSON.parse(cachedB)); } catch(ec) {} }
      var tB0_ = Date.now();
      var resB = buildSalesReportB_(fB);
      var tB1_ = Date.now();
      // Duyen 2026-11-10: Bao cao B "load mai khong duoc bao cao thang 10" -> B CHI tinh binh thuong, KHONG con tru hoan/huy thang truoc (applyPosMonthAdjustToReportB_ chay LAI ca Bao cao B thang truoc de lay so
      // hien tai => xem thang 10 la tinh them ca thang 9). Phan Chot thang + tru hoan/huy chuyen sang man K (action posMonthAdjust / closePosMonth_, doc so moi, KHONG qua Bao cao B).
      var tB2_ = Date.now(), jsB_ = '';
      try { jsB_ = JSON.stringify(resB); _cachePutBig_(cKeyB, jsB_, 120); } catch(ec) {}
      try { Logger.log('PERF salesReportB from=' + fB.dateFrom + ' to=' + fB.dateTo + ' buildMs=' + (tB1_ - tB0_) + ' adjustMs=' + (tB2_ - tB1_) + ' totalMs=' + (Date.now() - tB0_) + ' bytes=' + jsB_.length + ' orders=' + (resB.totalOrders || 0)); } catch (eL) {}   // xem: Apps Script -> Executions
      return jsonOut_(resB);
    }
    // So lieu ca nhan cua 1 CS cho extension Pancake AI (chi doc) — xem buildCsStats_.
    if (action === 'csStats') {
      var pCs = e.parameter || {};
      var cacheCs = CacheService.getScriptCache();
      var cKeyCs = 'csStats1_' + (pCs.cs || '') + '|' + (pCs.dateFrom || '') + '|' + (pCs.dateTo || '');
      try { var cachedCs = cacheCs.get(cKeyCs); if (cachedCs) return jsonOut_(JSON.parse(cachedCs)); } catch(ecs) {}
      var resCs = buildCsStats_(pCs.cs, pCs.dateFrom, pCs.dateTo);
      if (resCs && resCs.ok) { try { cacheCs.put(cKeyCs, JSON.stringify(resCs), 90); } catch(ecs2) {} }
      return jsonOut_(resCs);
    }
    if (action === 'salesReportOptions') return jsonOut_(getSalesReportOptions_());
    if (action === 'topProducts') { try { return jsonOut_(buildTopProducts_(e.parameter || {})); } catch (errTp) { return jsonOut_({ ok: false, error: 'Loi Top san pham: ' + (errTp && errTp.message || errTp) }); } }   // 2026-11-21
    // ── TACH TEN KH: xem truoc danh sach ten doan duoc tu don hang (chua ghi gi) ──
    if (action === 'previewCustomerNameGuesses') return jsonOut_(previewCustomerNameGuesses_());
    if (action === 'salesReportC') {
      var pC = e.parameter || {};
      var fC = { dateField: pC.dateField || 'ngayTao', periodType: pC.periodType || 'week',
                 weekOffset: pC.weekOffset || 0, monthOffset: pC.monthOffset || 0, quarterOffset: pC.quarterOffset || 0, yearOffset: pC.yearOffset || 0,
                 customCurFrom: pC.customCurFrom || '', customCurTo: pC.customCurTo || '',
                 customPrevFrom: pC.customPrevFrom || '', customPrevTo: pC.customPrevTo || '',
                 sale: pC.sale ? pC.sale.split(',').map(function(s){return s.trim();}).filter(function(s){return s;}) : [],
                 kenh: pC.kenh ? pC.kenh.split(',').map(function(s){return s.trim();}).filter(function(s){return s;}) : [],
                 sanPham: pC.sanPham || '',
                 byCreator: pC.byCreator === '1' || pC.byCreator === 'true',
                 part: pC.part || '' };   // 'cur'/'prev' = chi khoi dong cache Pos cua 1 ky (client goi song song truoc khi lay ket qua)
      var cKeyC = _reportCacheKey_('salesC2_', fC);
      var cachedC = _cacheGetBig_(cKeyC);   // luu theo cum: ket qua > 100KB truoc day khong bao gio luu duoc (cung loi Bao cao B 2026-11-09)
      if (cachedC) { try { return jsonOut_(JSON.parse(cachedC)); } catch(ec) {} }
      var resC = buildSalesReportC_(fC);
      try { _cachePutBig_(cKeyC, JSON.stringify(resC), 120); } catch(ec) {}
      return jsonOut_(resC);
    }

    // ── BAO CAO D: KH "Chăm sóc" thêm nhanh (sheet riêng, KHÔNG gộp báo cáo A/B/C) ──
    if (action === 'careLeadReport') {
      var pD = e.parameter || {};
      var fD = { dateFrom: pD.dateFrom || '', dateTo: pD.dateTo || '',
                 cs: pD.cs ? pD.cs.split(',').map(function(s){return s.trim();}).filter(function(s){return s;}) : [] };
      return jsonOut_(buildCareLeadReport_(fD));
    }

    if (action === 'leadAssignInfo') return leadAssignInfo_(e);   // Truong nhom: team + data duoc chia + tien do nhan vien (can token)

    // SUA 2026-10-08: them loc tuy chon theo ?csName= — dung cho Pancake AI (muc "Data duoc chia",
    // xem renderAssignTab_ trong pancake-content.js) de CHI tai ve cac dot chia CUA DUNG 1 CS thay
    // vi toan bo assignHistory (co the rat nang khi nhieu CS/nhieu dot chia cong lai). Khong truyen
    // csName (CRM van goi nhu cu) -> tra ve DAY DU nhu truoc, khong doi hanh vi cu.
    if (action === 'assign') {
      var allAssignH_ = readAssign_(ss.getSheetByName(SH_ASSIGN));
      var csFilterA_ = (e.parameter && e.parameter.csName) ? String(e.parameter.csName).trim() : '';
      if (csFilterA_) { var csSetA_ = _saleFilterNameSet_([csFilterA_]); var csKeyA_ = {}; Object.keys(csSetA_).forEach(function(k) { csKeyA_[_scopeNameKey_(k)] = 1; }); allAssignH_ = allAssignH_.filter(function(h) { return csSetA_[_normTxt_(h.csName)] || csKeyA_[_scopeNameKey_(h.csName)]; }); }   // KHOP SALE: cac dot chia ghi bang ten khac cua cung 1 CS van ra
      return jsonOut_({ assignHistory: allAssignH_, deletedIds: _assignDeletedIds_() });   // deletedIds: may khac go ban cu cua dot admin da xoa
    }
    if (action === 'tasks') {
      var tasksOut_ = readTasks_(ss.getSheetByName(SH_TASK));
      // Gan yeu cau DANG CHO DUYET vao tung task (de UI hien "cho duyet" + loc viec cho toi duyet)
      var pendMap_ = {};
      readTaskRequests_('', true).forEach(function (q) { (pendMap_[q.taskId] = pendMap_[q.taskId] || []).push(q); });
      tasksOut_.forEach(function (t) { t.pendingReq = pendMap_[t.id] || []; });
      return jsonOut_({ tasks: tasksOut_ });
    }
    // ── Chat Pancake trong CRM (doc tu Supabase) ──
    if (action === 'pkChat')     return pkChat_(e);
    if (action === 'pkChatFind') return pkChatFind_(e);
    if (action === 'pkChatInbox') return pkChatInbox_(e);
    if (action === 'pkChatFilterOpts') return pkChatFilterOpts_(e);
    if (action === 'pkChatConv') return pkChatConv_(e);
    if (action === 'pkChatTags') return pkChatTags_(e);
    if (action === 'pkChatDiag') return pkChatDiag_(e);
    if (action === 'chatCoach') return chatCoach_(e);
    if (action === 'roleConfig') {
      var _ru = _sessUser_(e && e.parameter && e.parameter.token);
      if (!_ru) return jsonOut_({ error: 'Can dang nhap.', code: 'AUTH' });
      return jsonOut_(roleConfigForClient_(_ru));
    }
    if (action === 'notifications') {
      var _gu = _sessUser_(e && e.parameter && e.parameter.token);
      if (!_gu) return jsonOut_({ error: 'Can dang nhap.', code: 'AUTH' });
      _rbScanMaybe_();   // thong bao khach mua lai o sale khac (toi da 10 phut/lan; loi bi nuot)
      ticketOverdueSweep_(false);   // ticket qua han -> chuong (moi ticket 1 lan; toi da 3 phut/lan; loi bi nuot)
      return jsonOut_(readNotifications_(_gu.username));
    }
    if (action === 'importBatches') return jsonOut_(_impWho_(e && e.parameter && e.parameter.token) ? importBatchesList_() : { error: 'Cần đăng nhập.', code: 'AUTH' });   // OWNER_ONLY_ACTIONS_ da chan nguoi khong phai chu so huu o doGet
    if (action === 'chatViolations') return jsonOut_(cvList_((e && e.parameter) || {}));   // giam sat chat: CHI admin (cvList_ tu kiem)
    if (action === 'profileGet')    return jsonOut_(profileGet_((e && e.parameter) || {}));
    if (action === 'staffNamesList') return jsonOut_(staffNamesList_((e && e.parameter) || {}));
    if (action === 'profileNameOptions') return jsonOut_(profileNameOptions_((e && e.parameter) || {}));
    if (action === 'staffOverview') return jsonOut_(staffOverview_((e && e.parameter) || {}));
    if (action === 'taskFlows')    return jsonOut_({ flows: readTaskFlows_() });
    if (action === 'taskRequests') return jsonOut_({ requests: readTaskRequests_((e && e.parameter && e.parameter.taskId) || '', false) });

    // ── Danh sach binh luan cua 1 cong viec (tab "Thao luan") ──
    if (action === 'taskComments') {
      var taskIdQ = (e && e.parameter && e.parameter.taskId) ? String(e.parameter.taskId) : '';
      if (!taskIdQ) return jsonOut_({ error: 'Thieu taskId' });
      return jsonOut_({ comments: readTaskComments_(ss.getSheetByName(SH_TASK_COMMENT), taskIdQ) });
    }

    if (action === 'count') {
      var shC = ss.getSheetByName(SH_CARE);
      var shDT = getDTSS_().getSheetByName(DT_TONG_SHEET);
      var totalOrders = shDT ? Math.max(0, shDT.getLastRow() - 1) : 0;
      return jsonOut_({ orderRows: totalOrders, careRows: shC ? Math.max(0, shC.getLastRow()-1) : 0, ver: 'v13.64-nguon-gold' });   // PHAI la chuoi viet thang (test-crm-ask/test-kh-discuss doi chieu); giu = PK_GAS_VER_
    }

    // ── lich hen hom nay / qua han (ZaloAI extension) ──
    // ── NHAC VIEC HOM NAY (don Base ket giai doan > N gio). names = ten sale cua CS cach nhau '|' (rong = tat ca) ──
    if (action === 'todayTasks') return jsonOut_(ttTodayTasks_(e && e.parameter ? e.parameter.names : ''));
    if (action === 'stageBoard') return jsonOut_(ttStageBoard_(e && e.parameter ? e.parameter.names : '', e && e.parameter ? e.parameter : {}));   // Bang Kanban don Base theo giai doan (B5)
    if (action === 'reminders') {
      var csFilter = (e && e.parameter && e.parameter.cs) ? String(e.parameter.cs) : '';
      return jsonOut_({ reminders: readRemindersToday_(csFilter) });
    }

    // ── lay 1 setting (ZaloAI extension: careStatus, nickZaloList) ──
    if (action === 'getSettings') {   // nhieu key 1 lan: ?keys=a,b,c  -> { values: {a:..., b:...} }
      var skeys = (e && e.parameter && e.parameter.keys) ? String(e.parameter.keys).split(',') : [];
      return jsonOut_({ values: getSettingsMulti_(skeys.slice(0, 30)) });
    }
    if (action === 'getSetting') {
      var skey = (e && e.parameter && e.parameter.key) ? String(e.parameter.key) : '';
      return jsonOut_({ value: getSetting_(skey) });
    }

    // ── lay ma nguon gas_v13.js (nut "Copy Apps Script Code" trong index.html) — luu cac
    // manh (chunk) qua getSetting_/setSetting_ (key gasSourceChunk_0, _1, ...) vi 1 o tinh Sheet
    // gioi han 50.000 ky tu, code hien ~330k ky tu nen phai chia manh. Xem setGasSource (doPost)
    // — moi lan Duyen sua xong gas_v13.js VA da Deploy lai thu cong, phai vao CRM > nut Google
    // Sheets > dan lai code moi + bam "Dong bo" 1 lan de nut Copy luon dua dung ban moi nhat.
    if (action === 'getGasSource') {
      var gsChunks = parseInt(getSetting_('gasSourceChunkCount') || '0', 10) || 0;
      var gsCode = '';
      for (var gci = 0; gci < gsChunks; gci++) gsCode += (getSetting_('gasSourceChunk_' + gci) || '');
      return jsonOut_({ code: gsCode, chunks: gsChunks, updatedAt: getSetting_('gasSourceUpdatedAt') || null });
    }

    // ── BROADCAST: hang doi tin gui hang loat cho 1 CS (ZaloAI extension) ──
    if (action === 'broadcastQueue') {
      var bcCs = (e && e.parameter && e.parameter.cs) ? String(e.parameter.cs) : '';
      return jsonOut_({ broadcasts: broadcastQueueForCS_(bcCs) });
    }
    // ── BROADCAST: danh sach toan bo chien dich (Sasum quan ly) ──
    if (action === 'broadcastList') {
      return jsonOut_({ broadcasts: readBroadcasts_() });
    }

    // ── HOI THAM TU DONG: xem mau tin hien co (de kiem tra da cau hinh chua) ──
    if (action === 'followUpTemplates') {
      var fuTpls = readFollowUpTemplates_();
      var fuDays = {};
      Object.keys(fuTpls).forEach(function (k) { var dd = parseInt(k.split('|')[1], 10); if (dd >= 0) fuDays[dd] = true; });
      var fuDayList = Object.keys(fuDays).map(Number).sort(function(a,b){return a-b;});
      return jsonOut_({ templates: fuTpls, list: listFollowUpTemplates_(), checkpoints: fuDayList.length ? fuDayList : FU_CHECKPOINTS });
    }
    // ── HOI THAM TU DONG: bang ma san pham (doc dong tu sheet "Mã Zalo", ZaloAI extension dung de doc ten Zalo) ──
    if (action === 'productCodeMap') {
      return jsonOut_({ map: getProductCodeMap_() });
    }
    // ── HOI THAM TU DONG: kich hoat thu cong ngay (thay vi cho Time-driven trigger) ──
    if (action === 'runFollowUpScan') {
      return jsonOut_(runFollowUpScan_());
    }
    // ── XOA DON TRUNG: quet don trung (cung SDT+nam+thang+doanh thu). Truyen &phone= de chi quet 1 khach (ZaloAI extension) ──
    if (action === 'findDuplicateOrders') {
      var fdoPhone = (e && e.parameter && e.parameter.phone) ? String(e.parameter.phone) : '';
      return jsonOut_(findDuplicateOrders_(fdoPhone));
    }
    if (action === 'dedupeCare') return dedupeCare_();
    // ── R5d buoc 1: KHACH TRUNG (CHI DOC) — nhom cac dong CareData cung SDT chuan hoa (0912.../+84912.../84912.../thieu so 0). KHONG sua/xoa gi, KHONG dung toi don hang ──
    if (action === 'findDuplicateCustomers') return jsonOut_(findDuplicateCustomers_());
    // ── LUU TRU DON CU: xem truoc (dry-run) so dong se chuyen. Can adminKey. &months=6..12 &which=base|pos|both ──
    if (action === 'archivePreview') {
      if (!_adminKeyOk_(e && e.parameter ? e.parameter.adminKey : '')) return jsonOut_({ error: 'Can khoa quan tri (adminKey) de xem truoc luu tru don cu.' });
      return jsonOut_(archiveOldOrders_({ months: e.parameter.months, which: e.parameter.which, dryRun: true }));
    }
    // ── SUPABASE (buoc 2b): kiem tra ket noi. Can adminKey ──
    if (action === 'sbPing') {
      if (!_adminKeyOk_(e && e.parameter ? e.parameter.adminKey : '')) return jsonOut_({ error: 'Can khoa quan tri (adminKey) cho thao tac Supabase.' });
      return jsonOut_(sbPing_());
    }
    // ── SUPABASE (buoc 3a): xem che do / STALE / danh sach dirty. Can adminKey ──
    if (action === 'sbStatus') {
      if (!_adminKeyOk_(e && e.parameter ? e.parameter.adminKey : '')) return jsonOut_({ error: 'Can khoa quan tri (adminKey) cho thao tac Supabase.' });
      return jsonOut_(sbStatus_());
    }
    // ── SUPABASE (S2c): xem ban sao tinh san donPhones (cong tac, tuoi, bytes, loi). Can adminKey ──
    if (action === 'sbBlobStatus') {
      if (!_adminKeyOk_(e && e.parameter ? e.parameter.adminKey : '')) return jsonOut_({ error: 'Can khoa quan tri (adminKey) cho thao tac Supabase.' });
      return jsonOut_(sbBlobStatus_());
    }
    // ── SUPABASE (buoc 2d): doi chieu CareData Sheet vs Supabase (&sample=1..300). Can adminKey ──
    if (action === 'sbCompareCare') {
      if (!_adminKeyOk_(e && e.parameter ? e.parameter.adminKey : '')) return jsonOut_({ error: 'Can khoa quan tri (adminKey) cho thao tac Supabase.' });
      return jsonOut_(sbCompareCare_({ sample: e.parameter.sample }));
    }

    // ── MAU TIN NHAN TU VAN KHACH: danh sach mau (CRM tab ZALO AI va extension Pancake AI dung chung) ──
    if (action === 'messageTemplates') {
      var _tc = _tplCaller_(e.parameter.token, e.parameter.ek, e.parameter.by);
      var _tl = readMessageTemplates_(_tc);
      return jsonOut_({ templates: _tl, groups: _tplGroupList_(_tl), canApprove: !!_tc.priv, pendingCount: _tc.priv ? _tl.filter(function (t) { return t.status === 'pending'; }).length : 0 });
    }

    // ── VIET TAT (go tat -> chen noi dung; 2026-10-25): danh sach cho CRM (quan ly) va extension Pancake AI (go tat trong o chat). Chi tra muc CHUNG team + muc CUA MINH. ──
    if (action === 'vietTat') {
      var _vc = _tplCaller_(e.parameter.token, e.parameter.ek, e.parameter.by);
      var _vo = { ok: true, snippets: readVietTat_(_vc), canTeam: !!_vc.priv, me: _vc.name || '' };
      try { var _vs = _vpSummaryFor_(_vc); _vo.proposals = _vs.own; if (_vs.adminPending !== null) _vo.adminPending = _vs.adminPending; } catch (eVs) {}   // app/extension: trạng thái đề xuất CỦA MÌNH + số đề xuất chờ duyệt (admin)
      return jsonOut_(_vo);
    }
    if (action === 'vietTatProposals') return jsonOut_(vietTatProposalsList_(_tplCaller_(e.parameter.token, e.parameter.ek, e.parameter.by)));   // admin: tất cả (chờ duyệt trước); người khác: đề xuất của mình
    if (action === 'vietTatImage') return jsonOut_(vietTatImage_(e.parameter.id, _tplCaller_(e.parameter.token, e.parameter.ek, e.parameter.by)));
    if (action === 'vietTatAudio') return jsonOut_(vietTatAudio_(e.parameter.id, _tplCaller_(e.parameter.token, e.parameter.ek, e.parameter.by)));   // app/extension tai byte 1 tep ghi am cua muc Viet tat (base64)
    if (action === 'vietTatResolveImages') {   // CRM: doi link file/thu muc Drive thanh danh sach anh co san (can dang nhap)
      var _vr = _tplCaller_(e.parameter.token, e.parameter.ek, e.parameter.by);
      if (!String(_vr.name || '').trim()) return jsonOut_({ error: 'Can dang nhap CRM (hoac nhap ten CS) de chon anh.', code: 'FORBIDDEN' });
      return jsonOut_(vietTatResolveImages_(e.parameter.links));
    }

    // ── MAU AI DA HOC (sheet AIContext, type combo_template): CRM xem/sua/xoa ──
    if (action === 'tplPending') return tplPendingList_(_tplCaller_(e.parameter.token, '', ''));   // extension Pancake AI hoi dinh ky: chi admin (theo token phien)
    if (action === 'aiExamples') {
      return jsonOut_({ examples: readAIExamples_() });
    }

    // default — backward compat voi appweb v10
    var resD = { rows: readCare_(ss.getSheetByName(SH_CARE)), orders: [] };
    if (!(e && e.parameter && e.parameter.noOrders)) resD.orders = readAllOrders_();
    resD.careStatus = readCareStatus_(ss);
    return jsonOut_(resD);

  } catch(err) {
    return jsonOut_({ error: err.message });
  }
}

