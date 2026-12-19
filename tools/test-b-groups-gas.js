#!/usr/bin/env node
// Test (18/12/2026) Báo cáo B mục 8–15: backend trả groups {quay, cskh} (TÁCH RIÊNG, ngoài cache) cho salesReportB. Dùng hàm THẬT _viewExtraShared_/_bGroupNames_ trong gas_v13.js.
// Chạy: node tools/test-b-groups-gas.js
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8');
const grab = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const stripVN = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
function boot(settings, depts, saleDepts) {
  const ctx = { Logger: { log() {} }, _csJsonSetting_: (k, f) => settings[k] || f, readSaleGroups_: () => settings.saleGroups, readDeptList_: () => depts, readSaleDepts_: () => ({ raw: saleDepts, byNorm: {} }), _stripVN_: stripVN };
  vm.createContext(ctx); ['_foldSaleKey_', '_viewExtraShared_', '_bGroupNames_'].forEach((n) => vm.runInContext(grab(n), ctx));
  vm.runInContext('var __viewExtraShared_ = null;', ctx); return ctx;
}
const settings = { saleChannels: { 'Hoa Online': 'online', 'Nam Văn Phòng': 'offline', ' Lan Quầy ': 'quay', 'Minh Quầy': 'quay', 'Tân Thử Việc': 'probation' },
  saleGroups: [{ key: 'online', label: 'Online' }, { key: 'offline', label: 'Văn phòng' }, { key: 'quay', label: 'Quầy' }, { key: 'probation', label: 'Thử việc' }] };
const depts = [{ key: 'sale', label: 'Sale' }, { key: 'cskh', label: 'CSKH' }], sd = { 'Quỳnh CS': 'cskh', 'Mến CS': 'cskh', 'Hoa Online': 'sale' };
let c = boot(settings, depts, sd), g = c.__proto__ && JSON.parse(JSON.stringify(vm.runInContext('_bGroupNames_()', c)));
ok(JSON.stringify(g.quay.sort()) === JSON.stringify(['Lan Quầy', 'Minh Quầy']), 'quay = 2 người nhóm "Quầy" (đã cắt khoảng trắng thừa), không lẫn Online/Văn phòng/Thử việc');
ok(JSON.stringify(g.cskh.sort()) === JSON.stringify(['Mến CS', 'Quỳnh CS']), 'cskh = 2 người phòng CSKH, KHÔNG có "Hoa Online" (phòng Sale)');
ok(JSON.stringify(vm.runInContext('_viewExtraShared_().names.slice().sort()', c)) === JSON.stringify(['Lan Quầy', 'Minh Quầy', 'Mến CS', 'Quỳnh CS'].sort().map((x) => x).sort()) || vm.runInContext('_viewExtraShared_().names.length', c) === 4, 'names (gộp Quầy+CSKH, dùng cho phân quyền) KHÔNG đổi: vẫn đủ 4 người');
// trả bản sao: sửa kết quả không làm hỏng bộ nhớ dùng chung
const g1 = vm.runInContext('_bGroupNames_()', c); g1.quay.push('X'); ok(vm.runInContext('_bGroupNames_().quay.length', c) === 2, 'kết quả là BẢN SAO (sửa không ảnh hưởng lần gọi sau)');
// nhóm/phòng viết khác (không dấu, "Kênh Quầy", nhãn CSKH)
c = boot({ saleChannels: { 'Hoa': 'online', 'Lan': 'kenhquay' }, saleGroups: [{ key: 'online', label: 'Online' }, { key: 'kenhquay', label: 'Kênh Quầy' }] }, [{ key: 'p2', label: 'CSKH' }], { 'Thu': 'p2' });
g = JSON.parse(JSON.stringify(vm.runInContext('_bGroupNames_()', c))); ok(g.quay.join() === 'Lan' && g.cskh.join() === 'Thu', 'nhận "Kênh Quầy" và phòng có nhãn "CSKH" (khớp không dấu)');
// chưa cấu hình gì → rỗng, không lỗi
c = boot({ saleChannels: {}, saleGroups: [] }, [], {}); g = JSON.parse(JSON.stringify(vm.runInContext('_bGroupNames_()', c))); ok(g.quay.length === 0 && g.cskh.length === 0, 'chưa cấu hình → quay/cskh rỗng (không lỗi)');
// cấu hình hỏng → vẫn trả {quay:[],cskh:[]}
c = boot({ saleChannels: 'x', saleGroups: null }, null, null); g = JSON.parse(JSON.stringify(vm.runInContext('_bGroupNames_()', c))); ok(Array.isArray(g.quay) && Array.isArray(g.cskh), 'cấu hình hỏng → vẫn trả mảng (không ném lỗi)');
// nối dây: action salesReportB gắn groups SAU reportBCached_ (ngoài cache)
const h = src.indexOf("if (action === 'salesReportB') {"), blk = src.slice(h, h + 900);
ok(/reportBCached_\([^;]*\);[\s\S]*\.groups = _bGroupNames_\(\)/.test(blk), 'salesReportB: groups gắn SAU reportBCached_ (không nằm trong cache)');
ok(src.indexOf('groups') > 0 && !/_repStore_\([^)]*groups/.test(src), 'groups không được đưa vào _repStore_');
ok(/_ADMIN_ONLY_SETTING_KEYS_ = \{[^}]*bBossCfg: 1/.test(src), 'GAS: bBossCfg (cấu hình Boss mục 10 Báo cáo B) chỉ admin được ghi');
console.log(fail ? '\n' + fail + ' FAIL' : '\nALL B-GROUPS-GAS TESTS PASSED'); process.exit(fail ? 1 : 0);
