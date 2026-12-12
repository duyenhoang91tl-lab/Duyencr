#!/usr/bin/env node
// Test web Đơn CRM: khối "Kho xuất hàng" + nút Chuyển kho (js/99-d-crm-orders.js). Chạy: node tools/test-cro-kho-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '99-d-crm-orders.js'), 'utf8');
const i = src.indexOf('function _croKhoHtml('); let d = 0, k = src.indexOf('{', i); for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) break; }
const ctx = { _cro: { data: null }, _croEsc: s => String(s == null ? '' : s) }; vm.createContext(ctx); vm.runInContext(src.slice(i, k + 1), ctx);
const on = [{ id: 'TP', name: 'Kho TP' }, { id: 'NVL', name: 'Kho NVL' }];
ok(ctx._croKhoHtml({ orderId: 'X' }, on) === '' && ctx._croKhoHtml({ orderId: 'X', khoAssign: [] }, on) === '', 'đơn không điều phối → không hiện');
let h = ctx._croKhoHtml({ orderId: 'CRM1', khoAssign: [{ khoId: 'TP', khoName: 'Kho TP', lines: [{ maHang: 'A', qty: 2 }], can: true }] }, on);
ok(/Kho TP<\/b>: A ×2/.test(h) && /Chuyển kho/.test(h) && /value="NVL"/.test(h) && !/value="TP"/.test(h), 'hiện kho + nút chuyển, chỉ liệt kê kho KHÁC: ' + h);
h = ctx._croKhoHtml({ orderId: 'CRM1', khoAssign: [{ khoId: 'TP', khoName: 'Kho TP', lines: [{ maHang: 'A', qty: 2 }], can: false }] }, on);
ok(/Kho TP/.test(h) && !/Chuyển kho/.test(h), 'không có quyền → chỉ xem, không nút');
h = ctx._croKhoHtml({ orderId: 'CRM1', khoAssign: [{ khoId: 'TP', khoName: 'Kho TP', lines: [{ maHang: 'A', qty: 2 }], can: true }] }, on);
ok(/_croKhoDone\(this\.dataset\.id,this\.dataset\.from\)">✓ Đã xuất/.test(h), 'nhân sự kho có nút Đã xuất');
h = ctx._croKhoHtml({ orderId: 'CRM1', khoAssign: [{ khoId: 'TP', khoName: 'Kho TP', lines: [{ maHang: 'A', qty: 2 }], can: false, done: true }] }, on);
ok(/✓ Đã xuất<\/span>/.test(h) && !/_croKhoDone/.test(h) && !/Chuyển kho/.test(h), 'đã xuất → nhãn, không còn nút');
h = ctx._croKhoHtml({ orderId: 'CRM1', khoAssign: [{ khoId: 'TP', khoName: 'Kho TP', lines: [], can: false }] }, on); ok(!/_croKhoDone/.test(h), 'không quyền → không nút Đã xuất');
ok(/khoOnline: d\.khoOnline/.test(src), '_croLoad giữ khoOnline (trước đây rơi mất → không hiện ô Chuyển kho)');
ok(/&khoWait=1/.test(src) && /_croToggleKhoWait/.test(src), 'có lọc Đơn chờ kho');
console.log('ALL CRO KHO UI TESTS PASSED');
