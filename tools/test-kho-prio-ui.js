#!/usr/bin/env node
// Test web màn Kho: nhóm kho + hàm xếp thứ tự ưu tiên lấy hàng (js/46-fn-kho.js). Chạy: node tools/test-kho-prio-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '46-fn-kho.js'), 'utf8');
const ctx = { console, document: { getElementById: () => null }, esc: s => String(s), window: {} }; vm.createContext(ctx); vm.runInContext(src, ctx);
const on = [{ id: 'TP', name: 'Thành phẩm', kind: 'thanhpham' }, { id: 'NVL', name: 'NVL', kind: 'nvl' }, { id: 'NCC', name: 'NCC', kind: 'ncc' }];
let r = ctx._tkPrioRows_(on, [], { TP: 5 });
ok(r.map(x => x.id).join() === 'TP,NVL,NCC' && r.every(x => !x.on) && r[0].ton === 5 && r[1].ton === null, 'chưa cài: thứ tự gốc, không tick, tồn rõ/— : ' + JSON.stringify(r));
r = ctx._tkPrioRows_(on, ['NCC', 'TP'], {});
ok(r.map(x => x.id).join() === 'NCC,TP,NVL' && r.map(x => x.on).join() === 'true,true,false', 'đã cài NCC,TP: xếp lên đầu và tick, kho chưa xếp cuối: ' + JSON.stringify(r));
r = ctx._tkPrioRows_(on, ['XX', 'NVL'], {}); ok(r.map(x => x.id).join() === 'NVL,TP,NCC', 'kho đã xoá/tắt trong thứ tự cũ bị bỏ qua');
ok(ctx._tkGroupTxt_({ group: 'online', kind: 'nvl' }) === '· Kho Online / Kho Nguyên vật liệu' && ctx._tkGroupTxt_({ group: 'quay' }) === '· Kho Quầy' && ctx._tkGroupTxt_({}) === '', 'nhãn nhóm');
console.log('ALL KHO PRIO UI TESTS PASSED');
