#!/usr/bin/env node
// Test 5c KPI thuong: _salePersonIdentity_() KHONG co `observed` duoc nho 30 s trong 1 lan chay (khong dung lai union-find Users/The/SaleDirectory/PancakeMap moi lan) + bo do chi tiet Ty le chot.
// NGUYEN NHAN GOC: Thuong doi (xemThoiGianTeamBonus 30/11) Ty le chot thang 7,0 s + 5 tuan 16,9 s; moi _srCloseRateSectionsFromBase_ goi _salePersonKeyFn_() (dung lai danh tinh) it nhat 2 lan/ky.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), Logger: { log() {} }, console };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
vm.runInContext(`
  var __ug = 0;
  _userAliasGroups_ = function() { __ug++; return { anna: ['Anna', 'anna99'], binh: ['Binh', 'binh95'] }; };
  readSaleDirectory_ = function() { return { list: [{ maSale: 'S01', code: '', tenFacebook: 'Anna FB', userBase: 'anna99', tenTagPancake: '' }], byName: {} }; };
  readPancakeMap_ = function() { return { 'Cuong FB': 'Cuong' }; };
  getSetting_ = function() { return '{}'; }; readUsers_ = function() { return []; }; getCrmSS_ = function() { return { getSheetByName: function() { return null; } }; };
`, ctx);
const probe = ['Anna', 'anna99', 'Anna FB', 'Binh', 'binh95', 'Cuong', 'Cuong FB', 'Zed'];
const dump = () => JSON.stringify(vm.runInContext("(function(){ var id = _salePersonIdentity_(); var o = {}; " + JSON.stringify(probe) + ".forEach(function(n){ o[n] = [id.key(n), id.members(n), id.primary(n)]; }); return o; })()", ctx));
vm.runInContext('_aliasSrcMemoClear_(); __ug = 0;', ctx);
const offRes = dump(); dump(); dump();
ok(vm.runInContext('__ug', ctx) === 3, 'MAC DINH TAT: moi lan goi dung lai (khong lam hong cho khac/test doi cau hinh): ' + vm.runInContext('__ug', ctx));
vm.runInContext('_identityMemoOn_ = true; _aliasSrcMemoClear_(); __ug = 0;', ctx);
const memoRes = dump(); dump(); dump();
ok(vm.runInContext('__ug', ctx) === 1, 'BAT: goi _salePersonIdentity_() nhieu lan chi dung lai 1 lan: ' + vm.runInContext('__ug', ctx));
ok(memoRes === offRes, 'ket qua key/members/primary giong het khi bat/tat nho');
vm.runInContext('_aliasSrcMemoClear_(); __ug = 0;', ctx);
ok(dump() === memoRes && vm.runInContext('__ug', ctx) === 1, 'ket qua key/members/primary giong het sau khi xoa nho va dung lai');
vm.runInContext('__ug = 0;', ctx);
const obs = JSON.parse(vm.runInContext("JSON.stringify(_salePersonIdentity_(['ZedObserved']).primary('ZedObserved'))", ctx));
ok(vm.runInContext('__ug', ctx) === 1 && obs === 'ZedObserved', 'goi CO observed khong dung nho (luon dung lai): ' + obs);
vm.runInContext('_salePersonIdentity_(); __ug = 0; _salePersonIdentity_(["Q"]); _salePersonIdentity_(["Q"]);', ctx);
ok(vm.runInContext('__ug', ctx) === 2, 'moi lan co observed dung lai, khong lam hong nho khong-observed');
ok(/function setSetting_\(key, value\) \{\n  _aliasSrcMemoClear_\(\);/.test(src), 'setSetting_ xoa nho danh tinh (qua _aliasSrcMemoClear_)');
ok(/function _aliasSrcMemoClear_\(\) \{ _aliasSrcMemo_ = null; _identityMemo_ = null;/.test(src), '_aliasSrcMemoClear_ xoa ca nho alias + nho danh tinh');
// _tbComputeRewards_ bat nho CHI trong ham va tat sau (ke ca khi loi) — dung ham THAT (khong thay the)
const seen = [];
vm.runInContext(`
  _tbTeam_ = function() { __seen.push(_identityMemoOn_); _salePersonIdentity_(); _salePersonIdentity_(); return { list: [], memberOf: {} }; };
  readDTTong_ = function() { return []; }; _tbDailyCounts_ = function() { return {}; }; _tbCloseFor_ = function() { return { avgHeld: 0, rows: [], winners: [], noData: true }; };
`, Object.assign(ctx, { __seen: seen }));
vm.runInContext('_identityMemoOn_ = false; __ug = 0; _aliasSrcMemoClear_(); _tbComputeRewards_("2026-11", teamBonusCfg_());', ctx);
ok(seen[0] === true && vm.runInContext('_identityMemoOn_ === false && __ug === 1', ctx), '_tbComputeRewards_ bat nho trong ham (goi 2 lan chi dung 1 lan) va tat sau');
vm.runInContext('_tbTeam_ = function() { throw new Error("x"); };', ctx);
try { vm.runInContext('_tbComputeRewards_("2026-11", teamBonusCfg_())', ctx); } catch (e) {}
ok(vm.runInContext('_identityMemoOn_ === false', ctx), 'loi giua chung van tat nho (finally)');
// ham do chi tiet Ty le chot chay duoc va ghi log
const logs = []; ctx.Logger = { log: m => logs.push(m) };
vm.runInContext(`
  _vnYmd_ = function() { return '2026-11-30'; }; readDTTong_ = function() { return [{ nguoiTao: 'Anna', kenhBan: 'FB', ngayTao: '2026-11-02', trangThai: 'x' }]; };
  _pkTrackedDatesByPageAndSale_ = function() { return { datesByPage: { p1: 1 }, datesBySale: {} }; };
  _isExcludedOrderStatus_ = function() { return false; }; dateInRange_ = function() { return true; }; parseVNDate_ = function() { return new Date(); };
  buildPancakeReport_ = function() { return { byCS: [{ name: 'Anna', tongTT: 5 }] }; }; _srCloseRateSections_ = function(n) { return { n: n.length }; };
`, ctx);
const T = vm.runInContext('xemThoiGianTyLeChot()', ctx);
ok(['readDTTong', 'l1_pkTracked', 'l1_locDong', 'l1_danhTinh', 'l1_pancakeReport', 'l1_gopTenMoCoi', 'l1_sections', 'l2_sections'].every(k => typeof T[k] === 'number'), 'xemThoiGianTyLeChot do 2 lan tung buoc: ' + JSON.stringify(T));
ok(logs.length === 1 && /tyLeChot dong=1 ms\(tung buoc\)=\{/.test(logs[0]), 'ghi 1 dong log');
console.log('ALL IDENTITY-MEMO TESTS PASSED');
