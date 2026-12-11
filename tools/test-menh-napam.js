#!/usr/bin/env node
// Test: tên NẠP ÂM (Lộ Bàng Thổ…) + Can Chi + đọc ngày sinh + câu gửi khách (js/04). Chạy: node tools/test-menh-napam.js
const fs = require('fs'), vm = require('vm');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const FILE = process.argv[2] || 'js/04-fn-synczalophonesettingsfromgas.js';
const src = fs.readFileSync(FILE, 'utf8');
const fn = (s, n) => { const i = s.indexOf('function ' + n + '('); if (i < 0) return ''; let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) return s.slice(i, k + 1); } return ''; };
const ctx = { console, Math, Date, parseInt, String, Array, Object }; vm.createContext(ctx);
const names = ['menhMau_', 'menhSwatch_', 'menhFromYear', 'menhYearValid', 'menhNapAm_', 'menhCanChi_', 'menhParseBirth_', 'menhBoxHtml', 'menhReplyText_'];
names.forEach(n => ok(fn(src, n) !== '', 'có hàm ' + n));
vm.runInContext(names.map(n => fn(src, n)).join('\n'), ctx);
const R = e => vm.runInContext(e, ctx);
// 1) chữ cuối tên nạp âm = hành mệnh, MỌI năm 1900–2100
let mismatch = 0; for (let y = 1900; y <= 2100; y++) { const na = R('menhNapAm_(' + y + ')'), m = R('menhFromYear(' + y + ')'); if (!na || na.split(' ').pop() !== m) { mismatch++; console.log('  lệch', y, na, m); } }
ok(mismatch === 0, 'tên nạp âm khớp hành mệnh cả 201 năm (1900–2100)');
// 2) mỗi tên dùng đúng 2 năm liền trong chu kỳ 60 năm, 30 tên khác nhau
const seen = {}; for (let y = 1984; y < 2044; y++) { const n = R('menhNapAm_(' + y + ')'); (seen[n] = seen[n] || []).push(y); }
ok(Object.keys(seen).length === 30 && Object.values(seen).every(a => a.length === 2 && a[1] - a[0] === 1), '30 tên, mỗi tên đúng 2 năm liền');
// 3) giá trị đã biết (đối chiếu lịch vạn niên)
const K = { 1984: 'Hải Trung Kim', 1985: 'Hải Trung Kim', 1988: 'Đại Lâm Mộc', 1990: 'Lộ Bàng Thổ', 1992: 'Kiếm Phong Kim', 1995: 'Sơn Đầu Hỏa', 1996: 'Giản Hạ Thủy', 1975: 'Đại Khê Thủy', 2000: 'Bạch Lạp Kim', 2024: 'Phú Đăng Hỏa' };
Object.keys(K).forEach(y => ok(R('menhNapAm_(' + y + ')') === K[y], y + ' = ' + K[y]));
ok(R('menhNapAm_(1899)') === '' && R('menhNapAm_(2101)') === '' && R('menhNapAm_("abc")') === '', 'ngoài 1900–2100 / không phải số → rỗng');
ok(R('menhCanChi_(1990)') === 'Canh Ngọ' && R('menhCanChi_(1984)') === 'Giáp Tý' && R('menhCanChi_(2024)') === 'Giáp Thìn' && R('menhCanChi_(1995)') === 'Ất Hợi', 'Can Chi 1990/1984/2024/1995');
// 4) đọc năm / ngày sinh
const P = t => JSON.stringify(R('menhParseBirth_(' + JSON.stringify(t) + ')'));
ok(P('1990') === '{"y":1990,"m":0,"d":0}', 'năm: 1990');
ok(P('sinh năm 1990') === '{"y":1990,"m":0,"d":0}', 'năm: sinh năm 1990');
ok(P('15/03/1990') === '{"y":1990,"m":3,"d":15}', 'ngày: 15/03/1990');
ok(P('5.3.1990') === '{"y":1990,"m":3,"d":5}', 'ngày: 5.3.1990');
ok(P('15-3-1990') === '{"y":1990,"m":3,"d":15}', 'ngày: 15-3-1990');
ok(P('1990-03-15') === '{"y":1990,"m":3,"d":15}', 'ngày: 1990-03-15 (ISO, như cột birthday)');
ok(P('ngày 5 tháng 3 năm 1990') === '{"y":1990,"m":3,"d":5}', 'ngày: ngày 5 tháng 3 năm 1990');
ok(P('Khách sinh 20 / 11 / 1985 nhé') === '{"y":1985,"m":11,"d":20}', 'ngày có khoảng trắng + chữ xung quanh');
['31/02/1990', '15/13/1990', 'abc', '', '1850', '2999', '15/03/2999', '12345'].forEach(t => ok(P(t) === 'null', 'từ chối: "' + t + '"'));
// 5) hộp hiển thị
const B = (y, md) => R('menhBoxHtml(' + JSON.stringify(String(y)) + ',' + JSON.stringify(md || null) + ')');
const b1 = B(1990);
ok(/Mệnh Thổ – Lộ Bàng Thổ/.test(b1) && /Canh Ngọ/.test(b1) && /sinh năm 1990/.test(b1), 'hộp 1990: "Mệnh Thổ – Lộ Bàng Thổ", Canh Ngọ');
ok(/Tương sinh/.test(b1) && /Tương hợp/.test(b1) && /Tương khắc \(màu cần tránh\)/.test(b1), 'đủ 3 dòng: tương sinh / tương hợp / màu cần tránh');
ok(/Tương khắc[^<]*<\/b>.*Xanh lá cây/.test(b1), 'Thổ tránh Xanh lá cây');
ok(!/⚠ Sinh tháng 1–2/.test(b1), 'chỉ năm sinh → không nhắc Tết');
ok(/sinh ngày 15\/3\/1990/.test(B(1990, { m: 3, d: 15 })) && !/⚠ Sinh tháng 1–2/.test(B(1990, { m: 3, d: 15 })), 'có ngày (tháng 3) → hiện ngày, không nhắc Tết');
const t1 = B(1990, { m: 1, d: 10 });
ok(/⚠ Sinh tháng 1–2 dương lịch: nếu trước Tết Nguyên Đán thì tính theo năm 1989 \(Kỷ Tỵ\) → Mệnh Mộc – Đại Lâm Mộc/.test(t1), '10/01/1990 nhắc Tết: 1989 = Mộc – Đại Lâm Mộc');
ok(!/⚠ Sinh tháng 1–2/.test(B(1991, { m: 1, d: 10 })), '10/01/1991: năm trước (1990) cùng nạp âm → KHÔNG nhắc Tết thừa');
ok(/Năm sinh không hợp lệ/.test(B(1850)), 'năm 1850 → báo không hợp lệ');
ok(R('menhBoxHtml("")') === '', 'rỗng → rỗng');
// 6) câu gửi khách
const rp = R('menhReplyText_("1990")');
ok(rp === 'Dạ chị/anh sinh năm 1990 (Canh Ngọ) thuộc mệnh Thổ – Lộ Bàng Thổ ạ. Màu tương sinh: đỏ, hồng, tím. Màu tương hợp: vàng, nâu. Màu nên tránh: xanh lá cây ạ.', 'câu gửi khách 1990 đúng nguyên văn');
ok(R('menhReplyText_("1850")') === '' && R('menhReplyText_("")') === '', 'năm sai/rỗng → câu rỗng');
process.exit(bad ? 1 : 0);
