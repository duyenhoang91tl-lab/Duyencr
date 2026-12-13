#!/usr/bin/env node
// Test (2026-12-11): TÌM THÔNG MINH ở mục ⌨️ Viết tắt (CRM) — gõ NHIỀU TỪ phải khớp ĐỦ (AND, không phân biệt dấu/hoa), cách nhau bằng dấu cách / chấm / phẩy; mẫu khớp VIẾT TẮT xếp lên đầu (cả kiểu Thẻ và Bảng).
// Cần jsdom: NODE_PATH=<thư mục có node_modules> node tools/test-viettat-search.js
const fs = require('fs'), path = require('path');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: can `npm i jsdom` (NODE_PATH)'); process.exit(0); }
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js', '57-viettat.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const m = html.match(/<div id="vt-section"[\s\S]*?<div id="vt-list"[^>]*><\/div>\s*<\/div>/); ok(!!m, 'index.html có khối #vt-section');
const dom = new JSDOM('<!doctype html><body>' + m[0] + '</body>', { runScripts: 'outside-only', url: 'https://crm.test/' });
const w = dom.window, d = w.document, $ = (id) => d.getElementById(id);
w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.fetch = async () => ({ json: async () => ({ ok: true }) });
w.eval('var currentPhone="";var allCustomers=[];'); w.eval(code);
const mk = (id, abbr, keyword, opt) => ({ id, abbr, keyword, options: [opt], scope: 'team', nhom: '', images: [], audios: [] });
w._L = [mk('a', '1BGnhankim', 'giá nhẫn', 'Giá nhẫn Kim Cát 2027'), mk('b', '2TCchao', 'chào', 'Dạ em chào chị ạ'), mk('c', '1BGlac', 'giá lắc', 'Giá lắc Như Ý'),
  mk('d', '3TVnhan', 'tư vấn', 'Nhẫn này hợp mệnh Kim'), mk('e', '4XLgia', 'chê đắt', 'Giá bên em đã tốt rồi')];
w.eval('_vtSt.list = _L;');
const run = (q, mode) => { w.localStorage.setItem('vtView', mode || 'card'); $('vt-search').value = q; w.vtRender(); return [...d.querySelectorAll('#vt-list code')].map((x) => x.textContent); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
let r;
r = run(''); ok(eq(r, ['1BGlac', '1BGnhankim', '2TCchao', '3TVnhan', '4XLgia']), 'không tìm: giữ thứ tự cũ (theo viết tắt A-Z) → ' + r);
r = run('gia nhan'); ok(eq(r, ['1BGnhankim']), 'gõ 2 từ "gia nhan" chỉ ra mẫu có ĐỦ cả hai (không dấu) → ' + r);
r = run('NHẪN Giá'); ok(eq(r, ['1BGnhankim']), 'đảo thứ tự + chữ hoa + có dấu vẫn ra → ' + r);
ok(eq(run('gia.nhan'), ['1BGnhankim']) && eq(run('gia, nhan'), ['1BGnhankim']) && eq(run('  gia   nhan  '), ['1BGnhankim']), 'ngăn bằng chấm / phẩy / nhiều dấu cách đều được');
r = run('gia'); ok(eq(r, ['4XLgia', '1BGlac', '1BGnhankim']), 'gõ "gia": mẫu có "gia" ở VIẾT TẮT lên đầu, rồi theo từ khoá → ' + r);
r = run('gia', 'table'); ok(eq(r, ['4XLgia', '1BGlac', '1BGnhankim']), 'kiểu BẢNG cũng xếp theo độ khớp → ' + r);
r = run('xlgia'); ok(eq(r, ['4XLgia']), 'gõ nguyên viết tắt → ra đúng mẫu → ' + r);
r = run('chao'); ok(eq(r, ['2TCchao']), 'gõ từ khoá không dấu → ra mẫu "chào" → ' + r);
r = run('gia zzz'); ok(eq(r, []), 'thêm 1 từ không khớp → không còn mẫu nào (AND) → ' + r);
r = run('...'); ok(r.length === 5, 'chỉ có dấu chấm → coi như chưa tìm, không lỗi → ' + r.length);
console.log(bad ? bad + ' LỖI' : 'ALL VIETTAT-SEARCH TESTS PASSED'); process.exit(bad ? 1 : 0);
