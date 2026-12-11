#!/usr/bin/env node
// Test (2026-12-10): CRM mục Viết tắt — chip lọc MÃ (TC/XL…) + SALE (kết hợp AND với thư mục/ô tìm/chung-riêng), cả kiểu Thẻ lẫn Bảng. Nạp NGUYÊN js/57-viettat.js + #vt-section thật. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js', '57-viettat.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const m = html.match(/<div id="vt-section"[\s\S]*?<div id="vt-list"[^>]*><\/div>\s*<\/div>/); ok(!!m, 'index.html có khối #vt-section');
const mk = (id, abbr, text, nhom, scope) => ({ id, abbr, keyword: '', options: [text], scope: scope || 'team', nhom: nhom || '', images: [], audios: [] });
const SN = [mk('1', '1TCchung5', 'Dạ em chào chị'), mk('2', '2TVlackim1', 'Lắc kim vàng', 'Lắc'), mk('3', '3XLdat1', 'Giá này rẻ nhất'), mk('4', '1XLkimtui2', 'Kim túi chuẩn', 'Túi'),
  mk('5', '2Cchot1', 'Chị chốt giúp em'), mk('6', '4CSsaumua1', 'Chị dùng ổn không'), mk('7', 'ch', 'Chào chị nhé'), mk('8', '2CTeam', 'Mẫu team', '', 'me')];
async function boot(saleMap) {
  const dom = new JSDOM('<!doctype html><body>' + m[0] + '</body>', { runScripts: 'outside-only', url: 'https://crm.test/', pretendToBeVisual: true });
  const w = dom.window;
  w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.alert = () => {}; w.confirm = () => true;
  w.fetch = async () => ({ json: async () => ({ ok: true, snippets: SN, canTeam: true, me: 'Hoa', saleMap }) });
  w.eval(code); await sleep(10); w.loadVietTat(true); await sleep(30);
  const $ = (id) => w.document.getElementById(id);
  const abs = () => [...$('vt-list').querySelectorAll('code')].map((e) => e.textContent).sort();
  const on = (kind, v) => { const b = $('vt-fchips').querySelector('[data-chip="' + kind + '"][data-v="' + v + '"]'); return b && /color:#fff/.test(b.getAttribute('style')); };
  return { w, $, abs, on };
}
(async () => {
  let E = await boot();
  ok(E.$('vt-fchips').querySelectorAll('[data-chip="code"]').length === 9 && E.$('vt-fchips').querySelectorAll('[data-chip="sale"]').length === 6, '9 chip mã + 6 chip sale mặc định');
  ok(/1 Ngà/.test(E.$('vt-fchips').textContent) && /6 Ngọc/.test(E.$('vt-fchips').textContent), 'chip sale có tên Ngà … Ngọc');
  ok(E.abs().length === 8, 'chưa lọc → đủ 8 mục');
  E.w.vtChip('code', 'XL'); ok(JSON.stringify(E.abs()) === JSON.stringify(['1XLkimtui2', '3XLdat1']), 'bấm XL → chỉ mẫu XL');
  ok(E.on('code', 'XL'), 'chip XL tô đậm');
  E.w.vtChip('code', 'XL'); ok(E.abs().length === 8 && !E.on('code', 'XL'), 'bấm lại → bỏ lọc');
  E.w.vtChip('code', 'C'); ok(JSON.stringify(E.abs()) === JSON.stringify(['2CTeam', '2Cchot1']), 'chip C không lẫn CS');
  E.w.vtChip('code', 'C'); E.w.vtChip('sale', '2'); ok(JSON.stringify(E.abs()) === JSON.stringify(['2CTeam', '2Cchot1', '2TVlackim1']), 'sale 2 → mẫu bắt đầu số 2');
  E.w.vtChip('code', 'TV'); ok(JSON.stringify(E.abs()) === JSON.stringify(['2TVlackim1']), 'sale 2 + TV → AND');
  E.w.vtChipsClear(); ok(E.abs().length === 8 && !E.on('sale', '2'), 'Bỏ lọc mã/sale → đủ 8');
  E.w.vtChip('sale', '2'); E.$('vt-scope-filter').value = 'me'; E.w.vtRender(); ok(JSON.stringify(E.abs()) === JSON.stringify(['2CTeam']), 'kết hợp với lọc Chung/Của tôi');
  E.$('vt-scope-filter').value = ''; E.w.vtChipsClear(); E.w.vtChip('code', 'TV'); E.$('vt-search').value = 'xyz'; E.w.vtRender();
  ok(/không có mục nào khớp/i.test(E.$('vt-list').textContent), 'lọc ra rỗng → báo không có mục khớp'); E.$('vt-search').value = '';
  E.w.vtChipsClear(); E.w.vtSetView('table'); E.w.vtChip('code', 'XL'); ok(E.$('vt-list').textContent.indexOf('1XLkimtui2') >= 0 && E.$('vt-list').textContent.indexOf('1TCchung5') < 0, 'kiểu Bảng cũng lọc theo chip');
  E = await boot({ 1: 'Lan', 7: 'Hạnh' });
  ok(/1 Lan/.test(E.$('vt-fchips').textContent) && /7 Hạnh/.test(E.$('vt-fchips').textContent) && !/Ngà/.test(E.$('vt-fchips').textContent), 'chip sale theo bảng admin gán');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-CRM-CHIPS TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
