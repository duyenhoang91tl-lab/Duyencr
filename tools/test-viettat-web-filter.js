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
const pick = (w, sel, v) => { const e = w.document.querySelector(sel); e.value = v; e.dispatchEvent(new w.Event('change', { bubbles: true })); };
const click = (w, sel) => { const e = w.document.querySelector(sel); e.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
(async () => {
  let w = boot(); await sleep(150); let d = w.document;
  ok(ab(d).length === 8, 'mở app → đủ 8 mục, chưa lọc');
  ok(d.querySelectorAll('#fchips [data-code]').length === 9 && d.querySelectorAll('#selSale option[value]:not([value=""])').length === 6, 'có 9 nút mã + ô chọn CS có 6 tên mặc định (Ngà…Ngọc)');
  ok(/1 Ngà/.test(d.getElementById('fchips').textContent) && /6 Ngọc/.test(d.getElementById('fchips').textContent), 'ô chọn CS có tên Ngà … Ngọc');
  click(w, '#fchips [data-code="XL"]');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2', '3XLdat1']), 'bấm XL → chỉ mẫu XL');
  ok(d.querySelector('#fchips [data-code="XL"]').classList.contains('on'), 'chip XL tô đậm');
  click(w, '#fchips [data-code="XL"]'); ok(ab(d).length === 8, 'bấm lại → bỏ lọc');
  click(w, '#fchips [data-code="C"]'); ok(JSON.stringify(ab(d)) === JSON.stringify(['2CTeam', '2Cchot1']), 'chip C không lẫn CS (4CSsaumua1)');
  click(w, '#fchips [data-code="C"]');
  pick(w, '#selSale', '2'); ok(JSON.stringify(ab(d)) === JSON.stringify(['2CTeam', '2Cchot1', '2TVlackimvangda1']), 'bấm sale 2 (Thủy) → mẫu bắt đầu số 2');
  click(w, '#fchips [data-code="TV"]'); ok(JSON.stringify(ab(d)) === JSON.stringify(['2TVlackimvangda1']), 'sale 2 + TV kết hợp');
  click(w, '#fchips [data-code="TV"]'); pick(w, '#selSale', '');
  const q = d.getElementById('q'); q.value = 'kim tui'; q.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2']), 'ô tìm "kim tui" (không dấu) → mẫu có "Kim túi"');
  q.value = 'tv'; q.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(ab(d).includes('2TVlackimvangda1'), 'gõ "tv" ra cả 2TVlackim… (mã sau số sale)');
  q.value = 'kim tui'; q.dispatchEvent(new w.Event('input', { bubbles: true })); click(w, '#fchips [data-code="XL"]'); pick(w, '#selSale', '1');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2']), 'tìm + mã + sale kết hợp');
  pick(w, '#selSale', '3'); ok(/Không tìm thấy/.test(d.getElementById('list').textContent), 'lọc ra rỗng → báo không tìm thấy');
  w = boot({ 1: 'Lan', 7: 'Hạnh' }); await sleep(150); d = w.document;
  ok(/1 Lan/.test(d.getElementById('fchips').textContent) && /7 Hạnh/.test(d.getElementById('fchips').textContent) && !/Ngà/.test(d.getElementById('fchips').textContent), 'CRM trả saleMap → ô chọn CS đổi theo tên admin gán');
  ok(JSON.parse(w.localStorage.getItem('vt_sale'))[7] === 'Hạnh', 'saleMap được lưu trên máy (dùng lúc offline)');
  w = boot(); await sleep(150); d = w.document;
  ok(d.querySelector('#fchips .fr.codes') && !d.querySelector('#fchips .fr.codes').closest('[style*="overflow"]'), 'hàng Mã dùng kiểu xuống dòng (codes), không cuộn ngang');
  ok(/flex-wrap:\s*wrap/.test(html.match(/#fchips \.fr\.codes\s*\{[^}]*\}/)[0]), 'CSS hàng Mã: flex-wrap (2–3 hàng)');
  ok(d.querySelectorAll('#fchips .fr.sels select').length === 2 && d.getElementById('selFold'), 'CS + chủ đề là 2 ô chọn xổ xuống');
  const fo = [...d.querySelectorAll('#selFold option')].map((o) => o.value).filter(Boolean).sort(); ok(JSON.stringify(fo) === JSON.stringify(['Lắc', 'Túi']), 'ô chủ đề liệt kê thư mục cấp 1 (Lắc, Túi)');
  pick(w, '#selFold', 'Lắc'); ok(JSON.stringify(ab(d)) === JSON.stringify(['2TVlackimvangda1']), 'chọn chủ đề Lắc → chỉ mẫu thư mục Lắc');
  ok(d.getElementById('selFold').value === 'Lắc' && d.getElementById('selFold').classList.contains('on'), 'ô chủ đề giữ giá trị + tô nổi khi đang lọc');
  pick(w, '#selFold', ''); ok(ab(d).length === 8, 'chọn "Tất cả chủ đề" → bỏ lọc');
  // Mã sale CHỮ HOA (NA, NHA) do admin gán: nằm sau số trong ô chọn CS; lọc đúng đầu ký tự tắt; mã dài nhất khớp trước.
  SN.push(mk('11', 'NATCchung', 'Mẫu tiếp cận của Nga'), mk('12', 'NACSsau', 'Mẫu chăm sóc của Nga'), mk('13', 'NHAGgiuc', 'Mẫu giục của Nhã'), mk('14', 'NAvong', 'Mẫu NA không mã hoá'));
  w = boot({ 1: 'Lan', 10: 'Mười', NA: 'Nga', NHA: 'Nhã' }); await sleep(150); d = w.document;
  ok(JSON.stringify([...d.querySelectorAll('#selSale option')].map((o) => o.textContent)) === JSON.stringify(['👤 Tất cả CS', '1 Lan', '10 Mười', 'NA Nga', 'NHA Nhã']), 'ô chọn CS: số tăng dần rồi mã chữ A–Z');
  pick(w, '#selSale', 'NA'); ok(JSON.stringify(ab(d)) === JSON.stringify(['NACSsau', 'NATCchung', 'NAvong']), 'chọn NA → mẫu của NA (không lẫn NHA, không lẫn sale số): ' + ab(d).join(','));
  click(w, '#fchips [data-code="TC"]'); ok(JSON.stringify(ab(d)) === JSON.stringify(['NATCchung']), 'NA + mã TC → NATCchung');
  click(w, '#fchips [data-code="TC"]'); pick(w, '#selSale', 'NHA'); ok(JSON.stringify(ab(d)) === JSON.stringify(['NHAGgiuc']), 'chọn NHA (dài hơn NA) → chỉ NHAGgiuc');
  pick(w, '#selSale', ''); click(w, '#fchips [data-code="G"]'); ok(JSON.stringify(ab(d)) === JSON.stringify(['NHAGgiuc']), 'lọc mã G thấy mẫu của sale mã chữ');
  SN.push(mk('15', 'NXLdat', 'Mẫu XL của En'));
  w = boot({ N: 'En', NA: 'Nga' }); await sleep(150); d = w.document;
  pick(w, '#selSale', 'NA'); ok(JSON.stringify(ab(d)) === JSON.stringify(['NACSsau', 'NATCchung', 'NAvong']), 'mã chữ dài nhất khớp trước: NA thắng N (NATCchung không bị đọc thành sale N)');
  pick(w, '#selSale', 'N'); ok(JSON.stringify(ab(d)) === JSON.stringify(['NHAGgiuc', 'NXLdat']), 'chọn N → NXLdat và NHAGgiuc (NHA chưa là sale trong bảng này → còn tính N): ' + ab(d).join(','));
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-WEB-FILTER TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
