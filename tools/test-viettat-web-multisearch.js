#!/usr/bin/env node
// Test (2026-12-11): app Viết Tắt điện thoại (viettat.html) — ô tìm gõ NHIỀU TỪ (cách nhau dấu cách / chấm / phẩy): mẫu phải khớp ĐỦ các từ, mỗi từ theo luật cũ; 1 từ vẫn như trước. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/node_modules/jsdom')); } catch (e2) { console.log('SKIP: chua cai jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'viettat.html'), 'utf8');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL: ' + m); } else console.log('ok  ', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = (id, abbr, keyword, text) => ({ id, abbr, keyword, options: [text], images: [], scope: 'team', nhom: '' });
const SN = [mk('1', '1BGnhankim', 'giá nhẫn', 'Giá nhẫn Kim Cát 2027'), mk('2', '2TCchao', 'chào', 'Dạ em chào chị ạ'), mk('3', '1BGlac', 'giá lắc', 'Giá lắc Như Ý'),
  mk('4', '3TVnhan', 'tư vấn', 'Nhẫn này hợp mệnh Kim'), mk('5', '4XLgia', 'chê đắt', 'Giá bên em đã tốt rồi'), mk('6', 'nhan', 'giá', 'Giá nhẫn bạc')];
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/viettat.html', pretendToBeVisual: true, beforeParse(w) {
  w.localStorage.setItem('vt_name', 'Lan'); w.scrollTo = () => {}; w.fetch = async () => ({ json: async () => ({ ok: true, snippets: SN }) }); } });
const w = dom.window, d = w.document;
const run = (q) => { const i = d.getElementById('q'); i.value = q; i.dispatchEvent(new w.Event('input', { bubbles: true })); return [...d.querySelectorAll('#list .sn .ab')].map((e) => e.textContent); };
const eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
(async () => {
  await sleep(150); let r;
  ok(run('').length === 6, 'chưa tìm: đủ 6 mục');
  r = run('gia nhan'); ok(eq(r.slice().sort(), ['1BGnhankim', 'nhan']), 'gõ 2 từ "gia nhan" → chỉ mẫu có ĐỦ cả hai → ' + r);
  r = run('nhan gia'); ok(eq(r.slice().sort(), ['1BGnhankim', 'nhan']), 'đảo thứ tự "nhan gia" vẫn ra → ' + r);
  ok(eq(run('GIÁ.nhẫn').slice().sort(), ['1BGnhankim', 'nhan']) && eq(run('gia, nhan').slice().sort(), ['1BGnhankim', 'nhan']) && eq(run('  gia   nhan ').slice().sort(), ['1BGnhankim', 'nhan']), 'chữ hoa/có dấu, ngăn bằng chấm / phẩy / nhiều cách đều được');
  r = run('gia nhan'); ok(eq(r, ['nhan', '1BGnhankim']), 'viết tắt khớp NGUYÊN "nhan" xếp lên đầu → ' + r);
  r = run('gia zzz'); ok(r.length === 0 && /Không tìm thấy/.test(d.getElementById('list').textContent), 'thêm 1 từ không khớp → báo không tìm thấy');
  r = run('tv'); ok(eq(r, ['3TVnhan']), '1 từ "tv" vẫn ra mã nằm sau số sale (như trước) → ' + r);
  r = run('chao'); ok(eq(r, ['2TCchao']), '1 từ "chao" vẫn khớp từ khoá không dấu (như trước) → ' + r);
  r = run('...'); ok(r.length === 6, 'chỉ có dấu chấm → coi như chưa tìm, không lỗi');
  r = run('3tv nhan'); ok(eq(r, ['3TVnhan']), 'viết tắt + từ nội dung kết hợp ("3tv nhan") → ' + r);
  console.log(bad ? bad + ' LỖI' : 'ALL VIETTAT-WEB-MULTISEARCH TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
