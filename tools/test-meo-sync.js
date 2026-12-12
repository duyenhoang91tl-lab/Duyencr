#!/usr/bin/env node
// Test: khối SHARED của Mèo AI (giao diện + 5 chế độ) GIỐNG HỆT giữa extension-pancake/pancake-meo-ai.js và extension-zalo/zalo-meo-ai.js; ENV khác nhau đúng chỗ; manifest nạp đúng thứ tự.
const fs = require('fs'), path = require('path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const cut = (s, a, b) => { const i = s.indexOf(a), j = s.indexOf(b); return i >= 0 && j > i ? s.slice(i + a.length, j) : null; };
const pk = read('extension-pancake/pancake-meo-ai.js'), za = read('extension-zalo/zalo-meo-ai.js');
const A = cut(pk, '//<<< SHARED', '//>>> SHARED'), B = cut(za, '//<<< SHARED', '//>>> SHARED');
ok(A && B, 'cả 2 file có cặp dấu SHARED');
ok(A === B, 'khối SHARED GIỐNG HỆT từng ký tự (Pancake ↔ Zalo)');
ok(A && A.length > 15000, 'khối SHARED có nội dung đầy đủ (' + (A ? A.length : 0) + ' ký tự)');
const EA = cut(pk, '//<<< ENV', '//>>> ENV'), EB = cut(za, '//<<< ENV', '//>>> ENV');
ok(EA && EB && EA !== EB, 'khối ENV khác nhau (đúng thiết kế)');
ok(/page: 'Pancake'/.test(EA) && /page: 'Zalo'/.test(EB), 'ENV.page đúng từng nền tảng');
ok(/posKey: 'pkMeoPos'/.test(EA) && /posKey: 'zaiMeoPos'/.test(EB), 'khoá nhớ vị trí nút khác nhau (không đè nhau)');
ok(/chrome\.runtime\.sendMessage/.test(EA) && !/chrome\.runtime\.sendMessage/.test(EB), 'Pancake gọi qua background; Zalo KHÔNG (không có service worker)');
ok(!/pk-ai-phone-input|pk-cs-sel/.test(A) && !/zai-phone-input/.test(A), 'SHARED không dính id riêng của nền tảng nào');
const mp = JSON.parse(read('extension-pancake/manifest.json')), mz = JSON.parse(read('extension-zalo/manifest.json'));
mp.content_scripts.forEach((g, i) => ok(g.js.indexOf('pancake-meo-ai.js') > g.js.indexOf('pancake-content.js') && g.js.indexOf('pancake-meo-ai.js') > g.js.indexOf('ai-menh-tinh.js'), 'pancake nhóm ' + i + ': meo-ai sau content + ai-menh-tinh'));
mz.content_scripts.forEach((g, i) => ok(g.js.indexOf('zalo-meo-ai.js') > g.js.indexOf('zalo-content.js') && g.js.indexOf('zalo-meo-ai.js') > g.js.indexOf('ai-menh-tinh.js'), 'zalo nhóm ' + i + ': zalo-meo-ai sau zalo-content + ai-menh-tinh'));
process.exit(bad ? 1 : 0);
