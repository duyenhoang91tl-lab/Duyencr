#!/usr/bin/env node
// Test: hỏi năm sinh trong Trợ lý AI (js/38) ra mệnh + màu như ô năm sinh hồ sơ khách (js/04). Chạy: node tools/test-pro-dock-menh.js
const fs = require('fs'), vm = require('vm');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const ctx = { console }; vm.createContext(ctx);
const src04 = fs.readFileSync('js/04-fn-synczalophonesettingsfromgas.js', 'utf8'), src38 = fs.readFileSync('js/38-pro-dock.js', 'utf8');
const fn = (s, n) => { const i = s.indexOf('function ' + n + '('); let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) return s.slice(i, k + 1); } };
vm.runInContext(['menhMau_', 'menhSwatch_', 'menhFromYear', 'menhYearValid', 'menhNapAm_', 'menhCanChi_', 'menhBoxHtml'].map(n => fn(src04, n)).join('\n') + '\n' + fn(src38, 'proMenhYear_'), ctx);
const Y = q => vm.runInContext('proMenhYear_(' + JSON.stringify(q) + ')', ctx);
['sinh năm 1990', '1985 mệnh gì', 'Tuổi 1992 hợp màu gì?', '1990', 'năm sinh 2001', 'sinh nam 1984 menh gi', 'mệnh 1978'].forEach(q => ok(Y(q) !== '', 'nhận ra năm sinh: ' + q));
['giá vòng 1990', 'tồn kho 2000 chiếc', 'doanh số tháng 11 2026', 'đơn 0901234567', 'hello', 'khách 1234'].forEach(q => ok(Y(q) === '', 'KHÔNG nhầm: ' + q));
const box = y => vm.runInContext('menhBoxHtml("' + y + '")', ctx);
ok(/Mệnh Thổ/.test(box(1990)) && /Mệnh Kim/.test(box(1985)) && /Mệnh Hỏa/.test(box(1995)), 'mệnh đúng (1990 Thổ, 1985 Kim, 1995 Hỏa)');
ok(/Tương sinh/.test(box(1990)) && /Đỏ/.test(box(1990)) && /Vàng/.test(box(1990)), 'có màu tương sinh/hợp');
ok(/không hợp lệ/.test(box(1850)) === false || !vm.runInContext('menhYearValid("1850")', ctx), 'năm quá cũ bị từ chối');
ok(/proMenhYear_\(question\)/.test(src38) && /html:menhBoxHtml\(menhY\)/.test(src38), 'proAiSend_ gọi tra mệnh trước các nhánh khác');
process.exit(bad ? 1 : 0);
