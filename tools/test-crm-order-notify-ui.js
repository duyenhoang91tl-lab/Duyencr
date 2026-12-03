#!/usr/bin/env node
// Test chuông "Đơn chờ duyệt" (js/39-fn-notify.js, refType 'crmorder') + dòng "chờ ... duyệt" ở màn lưu đơn (js/99-d-crm-order.js).
// Chạy: node tools/test-crm-order-notify-ui.js -> "ALL CRM ORDER NOTIFY UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const nt = fs.readFileSync(path.join(__dirname, '..', 'js', '39-fn-notify.js'), 'utf8');
const fnSrc = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const calls = [], toasts = [];
const ctx = { toast: m => toasts.push(m), croOpen: o => calls.push(o), console };
vm.createContext(ctx);
vm.runInContext(['_ntIsTaskEvt', '_ntTaskIcon', 'ntOpenItem'].map(n => fnSrc(nt, n)).join('\n') + '\nvar _ntItems = [{ id: "n1", kind: "crmorder", refType: "crmorder", refId: "CRM261201-0001", read: true }]; function _ntMark(){} function ntClose(){}', ctx);
vm.runInContext('ntOpenItem("n1")', ctx);
ok(calls.length === 1 && calls[0].orderId === 'CRM261201-0001' && calls[0].anyDate === true, 'bấm chuông: mở đúng đơn, mọi ngày');
ok(vm.runInContext('_ntIsTaskEvt({kind:"crmorder"}) && _ntTaskIcon({kind:"crmorder"})', ctx) === '🧾', 'chuông đơn dùng câu đầy đủ + biểu tượng');
ctx.croOpen = undefined; vm.runInContext('ntOpenItem("n1")', ctx); ok(/Ctrl\+F5/.test(toasts[0] || ''), 'web cũ chưa có croOpen: báo tải lại');
// màn lưu đơn
const co = fs.readFileSync(path.join(__dirname, '..', 'js', '99-d-crm-order.js'), 'utf8');
ok(/_co\.approvers = Array\.isArray\(d\.approvers\)/.test(co) && /chờ ' \+ _coEsc\(_co\.approvers\.length/.test(co) && /String\(s\.status \|\| 'Mới'\) === 'Mới'/.test(co), 'màn lưu đơn: có dòng chờ duyệt, chỉ khi đơn còn Mới và máy chủ trả approvers');
console.log('ALL CRM ORDER NOTIFY UI TESTS PASSED');
