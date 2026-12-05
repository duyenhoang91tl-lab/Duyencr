#!/usr/bin/env node
// Test web form đơn: ô Kho xuất hàng (mặc định Online, gửi lên máy chủ) + khối kết quả điều phối kho. Chạy: node tools/test-crm-order-warehouse-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '99-d-crm-order.js'), 'utf8');
function fn(n) { const i = src.indexOf('function ' + n + '('); if (i < 0) throw new Error('thiếu ' + n); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } }
const ctx = { console, _coInp: '', _coEsc: s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;'), _coNum: v => Number(v) || 0, _coDim: v => v, currentUser: { name: 'Hoa' } };
vm.createContext(ctx);
vm.runInContext(['_coBlank', '_coWhField', '_coDispatchHtml', '_coPayload'].map(fn).join('\n') + '\nvar _co = _coBlank();', ctx);
ok(vm.runInContext('_co.warehouse', ctx) === 'Kho Online', 'mặc định Kho Online');
ok(vm.runInContext('_coPayload(_co).warehouse', ctx) === 'Kho Online', 'payload gửi warehouse');
vm.runInContext("_co.warehouse = 'Kho Quầy'", ctx); ok(vm.runInContext('_coPayload(_co).warehouse', ctx) === 'Kho Quầy' && /<option selected>Kho Quầy/.test(vm.runInContext('_coWhField()', ctx)), 'chọn Kho Quầy: payload + select chọn đúng');
const H = x => vm.runInContext('_coDispatchHtml(' + JSON.stringify(x) + ')', ctx);
ok(H(null) === '' && H({ status: 'off' }) === '' && H({}) === '', 'không điều phối/kho tắt → không hiện gì');
let h = H({ status: 'deducted', assigned: [{ khoName: 'Kho TP', lines: [{ maHang: 'A', qty: 2 }] }, { khoName: 'Kho NVL', lines: [{ maHang: 'A', qty: 6 }] }], shortage: ['C thieu 3'] });
ok(/Kho TP<\/b>: A ×2/.test(h) && /Kho NVL<\/b>: A ×6/.test(h) && /Thiếu hàng.*C thieu 3/.test(h), 'hiện từng kho + thiếu hàng: ' + h);
ok(/Chưa tự điều phối/.test(H({ status: 'no_stock' })) && /Chưa tự điều phối.*Combo/.test(H({ status: 'held', reasons: ['Combo chua khai bao: X'] })), 'bị giữ / không có mã → cảnh báo');
console.log('ALL CRM ORDER WAREHOUSE UI TESTS PASSED');
