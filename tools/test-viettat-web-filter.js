#!/usr/bin/env node
// Test (2026-12-09): app Viết Tắt (viettat.html — bản cài icon/PWA) có chip lọc MÃ (TC/XL…) + SALE + tìm "tv" ra mã nằm sau số sale. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/node_modules/jsdom')); } catch (e2) { console.log('SKIP: chua cai jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'viettat.html'), 'utf8');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL: ' + m); } else console.log('ok  ', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = (id, abbr, text, nhom) => ({ id, abbr, keyword: '', options: [text], images: [], scope: 'team', nhom: nhom || '' });
const SN = [mk('1', '1TCchung5', 'Dạ em chào chị'), mk('2', '2TVlackimvangda1', 'Lắc kim vàng đá', 'Lắc'), mk('3', '3XLdat1', 'Giá này rẻ nhất rồi'), mk('4', '1XLkimtui2', 'Kim túi bên em chuẩn', 'Túi'),
  mk('5', '2Cchot1', 'Chị chốt giúp em'), mk('6', '4CSsaumua1', 'Chị dùng có ổn không'), mk('7', 'ch', 'Chào chị nhé'), mk('8', '2CTeam', 'Mẫu team')];
function boot(saleMap) {
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/viettat.html', pretendToBeVisual: true, beforeParse(w) {
    w.localStorage.setItem('vt_name', 'Lan'); w.scrollTo = () => {};
    w.fetch = async () => ({ json: async () => (Object.assign({ ok: true, snippets: SN }, saleMap ? { saleMap } : {})) }); } });
  return dom.window;
}
const ab = (d) => [...d.querySelectorAll('#list .sn .ab')].map((e) => e.textContent).sort();
const click = (w, sel) => { const e = w.document.querySelector(sel); e.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
(async () => {
  let w = boot(); await sleep(150); let d = w.document;
  ok(ab(d).length === 8, 'mở app → đủ 8 mục, chưa lọc');
  ok(d.querySelectorAll('#fchips [data-code]').length === 9 && d.querySelectorAll('#fchips [data-sale]').length === 6, 'có 9 chip mã + 6 chip sale mặc định (Ngà…Ngọc)');
  ok(/1 Ngà/.test(d.getElementById('fchips').textContent) && /6 Ngọc/.test(d.getElementById('fchips').textContent), 'chip sale có tên Ngà … Ngọc');
  click(w, '#fchips [data-code="XL"]');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2', '3XLdat1']), 'bấm XL → chỉ mẫu XL');
  ok(d.querySelector('#fchips [data-code="XL"]').classList.contains('on'), 'chip XL tô đậm');
  click(w, '#fchips [data-code="XL"]'); ok(ab(d).length === 8, 'bấm lại → bỏ lọc');
  click(w, '#fchips [data-code="C"]'); ok(JSON.stringify(ab(d)) === JSON.stringify(['2CTeam', '2Cchot1']), 'chip C không lẫn CS (4CSsaumua1)');
  click(w, '#fchips [data-code="C"]');
  click(w, '#fchips [data-sale="2"]'); ok(JSON.stringify(ab(d)) === JSON.stringify(['2CTeam', '2Cchot1', '2TVlackimvangda1']), 'bấm sale 2 (Thủy) → mẫu bắt đầu số 2');
  click(w, '#fchips [data-code="TV"]'); ok(JSON.stringify(ab(d)) === JSON.stringify(['2TVlackimvangda1']), 'sale 2 + TV kết hợp');
  click(w, '#fchips [data-code="TV"]'); click(w, '#fchips [data-sale="2"]');
  const q = d.getElementById('q'); q.value = 'kim tui'; q.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2']), 'ô tìm "kim tui" (không dấu) → mẫu có "Kim túi"');
  q.value = 'tv'; q.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(ab(d).includes('2TVlackimvangda1'), 'gõ "tv" ra cả 2TVlackim… (mã sau số sale)');
  q.value = 'kim tui'; q.dispatchEvent(new w.Event('input', { bubbles: true })); click(w, '#fchips [data-code="XL"]'); click(w, '#fchips [data-sale="1"]');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2']), 'tìm + mã + sale kết hợp');
  click(w, '#fchips [data-sale="3"]'); ok(/Không tìm thấy/.test(d.getElementById('list').textContent), 'lọc ra rỗng → báo không tìm thấy');
  w = boot({ 1: 'Lan', 7: 'Hạnh' }); await sleep(150); d = w.document;
  ok(/1 Lan/.test(d.getElementById('fchips').textContent) && /7 Hạnh/.test(d.getElementById('fchips').textContent) && !/Ngà/.test(d.getElementById('fchips').textContent), 'CRM trả saleMap → chip sale đổi theo tên admin gán');
  ok(JSON.parse(w.localStorage.getItem('vt_sale'))[7] === 'Hạnh', 'saleMap được lưu trên máy (dùng lúc offline)');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-WEB-FILTER TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
