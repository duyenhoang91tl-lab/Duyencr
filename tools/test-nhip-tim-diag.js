#!/usr/bin/env node
// Test: kiemTraNhipTim doc-chi, log 1 dong. NGUYEN NHAN GOC them: KPI Sale/Thuong doi do 30/11 cho thay B 33 s (donChiTiet nguoi) du da co nhip tim lam nong Tong quan
// moi >=8 phut -> can biet trigger sbNhipTimTick_ co duoc cai khong va cac cache nang co dang ton tai khong.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const a = src.indexOf('function kiemTraNhipTim()'), b = src.indexOf('function xemThoiGianOrgOverview()');
ok(a > 0 && b > a, 'co ham kiemTraNhipTim');
const body = src.slice(a, b);
ok(!/\.put\(|_cachePutBig_|setSetting_|setValue|appendRow|ScriptApp\.new/.test(body), 'ham CHI DOC: khong ghi cache/setting/sheet/trigger');
const logs = [];
function run(triggers, withCache) {
  logs.length = 0;
  const store = withCache ? { 'donChiTiet_v4': 'x'.repeat(50), 'acct_split_v3': 'y'.repeat(20), 'orgOvLast_v2_2026-11-01_2026-11-30': JSON.stringify({ generatedMs: Date.now() - 120000 }), 'saleMonthlyRevMo_v1_2026-09': 'z' } : {};
  const ctx = { Logger: { log: m => logs.push(m) }, ScriptApp: { getProjectTriggers: () => triggers.map(h => ({ getHandlerFunction: () => h, getEventType: () => 'CLOCK' })) },
    getSetting_: () => '', _vnYmd_: () => '2026-11-30', _cacheGetBig_: k => store[k] || null, _orgOvKeys_: (f, t) => ({ fresh: 'orgOv_v2_' + f + '_' + t, last: 'orgOvLast_v2_' + f + '_' + t }),
    readSaleKpiConfig_: () => ({ trackingStartMonth: '2026-09' }), _ymMonthsBetween_: (x, y) => ['2026-09', '2026-10', '2026-11'] };
  vm.createContext(ctx); vm.runInContext(body, ctx);
  return vm.runInContext('kiemTraNhipTim()', ctx);
}
let r = run(['sbNhipTimTick_'], true);
ok(r.coNhipTim === true && r.cache.donChiTiet_v4 === 50 && r.cache.acct_split_v3 === 20, 'co trigger + co cache');
ok(r.orgOverviewTuoiGiay >= 119 && r.orgOverviewTuoiGiay <= 125, 'tuoi Tong quan ~120 s: ' + r.orgOverviewTuoiGiay);
ok(r.cache.doanhThuThang['2026-09'] === 1 && r.cache.doanhThuThang['2026-10'] === 0, 'cache doanh thu thang: co/khong tung thang');
ok(logs.length === 1 && /^nhipTim \{/.test(logs[0]), 'ghi 1 dong log');
r = run(['xxx'], false);
ok(r.coNhipTim === false && r.cache.donChiTiet_v4 === 0 && r.orgOverviewTuoiGiay === null, 'thieu trigger + cache nguoi: bao dung');
console.log('ALL NHIP-TIM-DIAG TESTS PASSED');
