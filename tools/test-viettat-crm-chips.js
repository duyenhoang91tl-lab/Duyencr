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
const mk2 = (id, abbr, text, owner, by) => Object.assign(mk(id, abbr, text, '', owner ? 'me' : 'team'), { owner: owner || '', createdBy: by || '' });
const SN = [mk('1', '1TCchung5', 'Dạ em chào chị'), mk('2', '2TVlackim1', 'Lắc kim vàng', 'Lắc'), mk('3', '3XLdat1', 'Giá này rẻ nhất'), mk('4', '1XLkimtui2', 'Kim túi chuẩn', 'Túi'),
  mk('5', '2Cchot1', 'Chị chốt giúp em'), mk('6', '4CSsaumua1', 'Chị dùng ổn không'), mk('7', 'ch', 'Chào chị nhé'), mk('8', '2CTeam', 'Mẫu team', '', 'me'), mk2('9', 'riengtest', 'Mẫu riêng test', 'test 123'), mk2('10', 'moi1', 'Mẫu chung do Hạnh tạo', '', 'Nguyễn Thị Hạnh')];
async function boot(saleMap, accs) {
  const dom = new JSDOM('<!doctype html><body>' + m[0] + '</body>', { runScripts: 'outside-only', url: 'https://crm.test/', pretendToBeVisual: true });
  const w = dom.window;
  if (accs) w.accounts = accs;
  w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.alert = () => {}; w.confirm = () => true;
  w.fetch = async () => ({ json: async () => ({ ok: true, snippets: SN, canTeam: true, me: 'Hoa', saleMap }) });
  w.eval(code); await sleep(10); w.loadVietTat(true); await sleep(30);
  const $ = (id) => w.document.getElementById(id);
  const abs = () => [...$('vt-list').querySelectorAll('code')].map((e) => e.textContent).sort();
  const saleOpts = () => [...$('vt-fsale').options].map((o) => o.textContent);
  const on = (kind, v) => { const b = $('vt-fchips').querySelector('[data-chip="' + kind + '"][data-v="' + v + '"]'); return b && /color:#fff/.test(b.getAttribute('style')); };
  return { w, $, abs, on, saleOpts };
}
(async () => {
  let E = await boot();
  ok(E.$('vt-fchips').querySelectorAll('[data-chip="code"]').length === 9 && E.$('vt-fsale').tagName === 'SELECT' && E.$('vt-fchips').querySelectorAll('[data-chip="sale"]').length === 0, '9 chip mã + Sale là DROPDOWN (không còn chip sale)');
  ok(JSON.stringify(E.saleOpts()) === JSON.stringify(['Tất cả sale', '1 Ngà', '2 Thủy', '3 Phương Anh', '4 Thương', '5 Nguyệt', '6 Ngọc']), 'dropdown: Tất cả + 6 sale gốc (không có tài khoản → không thêm ai)');
  ok(E.abs().length === 10, 'chưa lọc → đủ 10 mục');
  E.w.vtChip('code', 'XL'); ok(JSON.stringify(E.abs()) === JSON.stringify(['1XLkimtui2', '3XLdat1']), 'bấm XL → chỉ mẫu XL');
  ok(E.on('code', 'XL'), 'chip XL tô đậm');
  E.w.vtChip('code', 'XL'); ok(E.abs().length === 10 && !E.on('code', 'XL'), 'bấm lại → bỏ lọc');
  E.w.vtChip('code', 'C'); ok(JSON.stringify(E.abs()) === JSON.stringify(['2CTeam', '2Cchot1']), 'chip C không lẫn CS');
  E.w.vtChip('code', 'C'); ok(/vtSaleSel\(this\.value\)/.test(E.$('vt-fsale').getAttribute('onchange')), 'dropdown gắn onchange → vtSaleSel'); E.w.vtSaleSel('2'); ok(E.$('vt-fsale').value === '2' && JSON.stringify(E.abs()) === JSON.stringify(['2CTeam', '2Cchot1', '2TVlackim1']), 'sale 2 → mẫu bắt đầu số 2');
  E.w.vtChip('code', 'TV'); ok(JSON.stringify(E.abs()) === JSON.stringify(['2TVlackim1']), 'sale 2 + TV → AND');
  E.w.vtChipsClear(); ok(E.abs().length === 10 && E.$('vt-fsale').value === '', 'Bỏ lọc mã/sale → đủ 10, dropdown về Tất cả');
  E.w.vtSaleSel('2'); E.$('vt-scope-filter').value = 'me'; E.w.vtRender(); ok(JSON.stringify(E.abs()) === JSON.stringify(['2CTeam']), 'kết hợp với lọc Chung/Của tôi');
  E.$('vt-scope-filter').value = ''; E.w.vtChipsClear(); E.w.vtChip('code', 'TV'); E.$('vt-search').value = 'xyz'; E.w.vtRender();
  ok(/không có mục nào khớp/i.test(E.$('vt-list').textContent), 'lọc ra rỗng → báo không có mục khớp'); E.$('vt-search').value = '';
  E.w.vtChipsClear(); E.w.vtSetView('table'); E.w.vtChip('code', 'XL'); ok(E.$('vt-list').textContent.indexOf('1XLkimtui2') >= 0 && E.$('vt-list').textContent.indexOf('1TCchung5') < 0, 'kiểu Bảng cũng lọc theo chip');
  E = await boot({ 1: 'Lan', 7: 'Hạnh' });
  ok(/1 Lan/.test(E.$('vt-fchips').textContent) && /7 Hạnh/.test(E.$('vt-fchips').textContent) && !/Ngà/.test(E.$('vt-fchips').textContent), 'dropdown sale theo bảng admin gán');
  // Nhân viên chưa có mã (sale mới tạo, tài khoản test) tự có mục trong dropdown; quản lý/admin/đã nghỉ/đã có mã thì không.
  const ACC = [{ username: 'admin', name: 'Duyên', role: 'admin' }, { username: 'nga', name: 'Ngà', role: 'cs' }, { username: 't123', name: 'test 123', role: 'demo', active: true },
    { username: 'hanh', name: 'Nguyễn Thị Hạnh', role: 'cs' }, { username: 'cu', name: 'Nhân viên nghỉ', role: 'cs', active: false }, { username: 'ql', name: 'Quản lý A', role: 'manager' }, { username: 'tl', name: 'Trưởng team B', role: 'leader', names: ['Tl B'] }];
  E = await boot(null, ACC);
  ok(JSON.stringify(E.saleOpts()) === JSON.stringify(['Tất cả sale', '1 Ngà', '2 Thủy', '3 Phương Anh', '4 Thương', '5 Nguyệt', '6 Ngọc', 'Nguyễn Thị Hạnh', 'test 123', 'Trưởng team B']), 'thêm nhân viên chưa có mã (test 123, Hạnh, trưởng team), bỏ admin/quản lý/đã nghỉ/đã có mã (Ngà): ' + E.saleOpts().join('|'));
  ok(E.$('vt-fsale').querySelector('optgroup') && /chưa có mã/.test(E.$('vt-fsale').querySelector('optgroup').label), 'nhóm riêng "Nhân viên chưa có mã"');
  E.w.vtSaleSel('u:test 123'); ok(JSON.stringify(E.abs()) === JSON.stringify(['riengtest']), 'chọn test 123 → mục của test 123');
  E.w.vtSaleSel('u:Nguyễn Thị Hạnh'); ok(JSON.stringify(E.abs()) === JSON.stringify(['moi1']), 'chọn Hạnh → mục Hạnh tạo (createdBy)');
  E.w.vtChip('code', 'TC'); ok(/không có mục nào khớp/i.test(E.$('vt-list').textContent), 'nhân viên + mã TC → AND, rỗng');
  E.w.vtChipsClear(); E.w.vtSaleSel('5'); ok(E.abs().length === 0, 'sale 5 chưa có mẫu → rỗng (lọc theo số, không lẫn nhân viên)');
  // Mã sale CHỮ (NA): hiện trong dropdown sau các số; lọc theo chữ đầu ký tự tắt; mã số cũ không ảnh hưởng.
  SN.push(mk('11', 'NATCchung', 'Mẫu tiếp cận của Nga'), mk('12', 'NACSsau', 'Mẫu chăm sóc của Nga'), mk('13', 'NHAGgiuc', 'Mẫu giục của Nhã'));
  E = await boot({ 1: 'Lan', 2: 'Mai', NA: 'Nga', NHA: 'Nhã' });
  ok(JSON.stringify(E.saleOpts()) === JSON.stringify(['Tất cả sale', '1 Lan', '2 Mai', 'NA Nga', 'NHA Nhã']), 'dropdown: số trước, mã chữ sau: ' + E.saleOpts().join('|'));
  E.w.vtSaleSel('NA'); ok(JSON.stringify(E.abs().sort()) === JSON.stringify(['NACSsau', 'NATCchung']), 'chọn NA → chỉ mẫu mang mã NA (không lẫn NHA, không lẫn mã số): ' + E.abs().join(','));
  E.w.vtChip('code', 'TC'); ok(JSON.stringify(E.abs()) === JSON.stringify(['NATCchung']), 'NA + mã TC → NATCchung');
  E.w.vtChipsClear(); E.w.vtSaleSel('NHA'); ok(JSON.stringify(E.abs()) === JSON.stringify(['NHAGgiuc']), 'chọn NHA (mã dài hơn NA) → chỉ NHAGgiuc');
  E.w.vtChipsClear(); E.w.vtChip('code', 'G'); ok(E.abs().includes('NHAGgiuc') && E.abs().length === 1, 'lọc mã G thấy mẫu của sale mã chữ');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-CRM-CHIPS TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
