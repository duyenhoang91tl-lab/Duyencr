#!/usr/bin/env node
// Test tools/check-lost-functions.js: phat hien ham bi mat, cho phep ALLOW, khong bao oan khi them ham.
const { names, lostFunctions } = require('./check-lost-functions.js');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const oldSrc = 'function a() {}\nfunction b_(x) {}\n  function indented() {}\nfunction xemThoiGianBaoCaoB() {}\n';
ok([...names(oldSrc)].sort().join() === 'a,b_,xemThoiGianBaoCaoB', 'chi tinh ham o dau dong (ham long ben trong khong tinh)');
ok(lostFunctions(oldSrc, oldSrc + 'function moi() {}\n').length === 0, 'them ham moi khong bao oan');
ok(lostFunctions(oldSrc, 'function a() {}\n').join() === 'b_,xemThoiGianBaoCaoB', 'bao dung cac ham bi mat (kich ban su co 01/12)');
ok(lostFunctions(oldSrc, 'function a() {}\n', ['b_']).join() === 'xemThoiGianBaoCaoB', 'ALLOW bo qua ham chu y xoa');
console.log('ALL CHECK-LOST-FUNCTIONS TESTS PASSED');
