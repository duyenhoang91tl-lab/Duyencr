#!/usr/bin/env node
// Test: extension-pancake/ai-menh-tinh.js = BẢN SAO NGUYÊN VĂN js/79-b-menh-tinh.js (CRM) + xuất window.PkMenh; manifest nạp file này TRƯỚC pancake-content.js ở cả 2 nhóm. Chạy: node tools/test-pk-menh-sync.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const crm = read('js/79-b-menh-tinh.js').replace(/\s+$/, ''), ext = read('extension-pancake/ai-menh-tinh.js');
const a = ext.indexOf('//<<< BEGIN js/79-b-menh-tinh.js\n'), b = ext.indexOf('\n//>>> END js/79-b-menh-tinh.js');
ok(a >= 0 && b > a, 'có cặp dấu BEGIN/END');
ok(ext.slice(a + '//<<< BEGIN js/79-b-menh-tinh.js\n'.length, b) === crm, 'phần giữa BEGIN/END GIỐNG HỆT js/79 (không lệch 1 ký tự)');
const sb = { window: {} }; vm.createContext(sb); vm.runInContext(ext, sb);
const P = sb.window.PkMenh;
ok(P && ['parse', 'tinh', 'reply', 'iso'].every((k) => typeof P[k] === 'function'), 'window.PkMenh có parse/tinh/reply/iso');
const r90 = P.tinh(1990); ok(r90.ok && r90.napAm === 'Lộ Bàng Thổ' && r90.hanh === 'Thổ' && r90.canChi === 'Canh Ngọ', '1990 = Canh Ngọ · Lộ Bàng Thổ · Thổ');
ok(P.tinh(2000, 2, 4).canChi === 'Kỷ Mão' && P.tinh(2000, 2, 5).canChi === 'Canh Thìn', 'ranh giới Tết: 04/02/2000 = Kỷ Mão, 05/02/2000 = Canh Thìn (âm lịch)');
const pp = P.parse('khách sinh 15/03/1990 nhé'); ok(pp && pp.year === 1990 && pp.month === 3 && pp.day === 15 && P.iso(pp) === '1990-03-15', 'parse + iso: 15/03/1990');
const rp = P.reply(r90); ok(/Lộ Bàng Thổ/.test(rp) && /tương hợp/i.test(rp) && /tương sinh/i.test(rp) && /nên tránh/i.test(rp), 'câu gửi khách có nạp âm + hợp/sinh/tránh');
ok(P.tinh(1850).ok === false, 'năm ngoài 1900–2100 bị từ chối');
// manifest: nạp file TRƯỚC pancake-content.js ở cả Pancake lẫn Messenger
const m = JSON.parse(read('extension-pancake/manifest.json'));
m.content_scripts.forEach((g, i) => { const i1 = g.js.indexOf('ai-menh-tinh.js'), i2 = g.js.indexOf('pancake-content.js'); ok(i1 >= 0 && i1 < i2, 'nhóm ' + i + ': ai-menh-tinh.js nạp trước pancake-content.js'); });
process.exit(bad ? 1 : 0);
