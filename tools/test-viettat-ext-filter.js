#!/usr/bin/env node
// Test (2026-12-09): BỘ LỌC bảng `\` của Pancake AI — bấm mã (XL…), tên sale, thư mục sản phẩm, ô tìm nội dung (bỏ dấu). Chạy NGUYÊN file thật. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'extension-pancake', 'pancake-viettat.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = (id, abbr, text, nhom) => ({ id, abbr, keyword: '', options: [text], scope: 'team', nhom: nhom || '', images: [] });
const SN = [
  mk('1', '1TCchung5', 'Dạ em chào chị', 'Chào chung'),
  mk('2', '2TVlackimvangda1', 'Lắc kim vàng đá rất đẹp', 'Lắc kim/Vàng'),
  mk('3', '3XLdat1', 'Giá này đã rẻ nhất rồi ạ', 'Xử lý từ chối'),
  mk('4', '1XLkimtui2', 'Kim túi bên em là hàng chuẩn', 'Túi tiền/Cổ'),
  mk('5', '2Cchot1', 'Chị chốt đơn giúp em nhé', ''),
  mk('6', '4CSsaumua1', 'Chị dùng có hài lòng không ạ', 'Chăm sóc'),
  mk('7', 'ch', 'Chào chị nhé', ''),
  mk('8', '7Csale', 'Sale số bảy', 'Lắc kim'),
  mk('9', '2CTeam', 'Mẫu team', 'Túi tiền')];
async function boot(extra) {
  const dom = new JSDOM('<!doctype html><body><textarea id="t"></textarea></body>', { runScripts: 'outside-only', url: 'https://pancake.vn/x', pretendToBeVisual: true });
  const w = dom.window, store = { local: Object.assign({ vtData: SN, vtOn: true, vtAt: Date.now(), vtBy: 'Lan' }, extra || {}), sync: { csName: 'Lan' } };
  w.CSS = w.CSS || { escape: (s) => String(s) };
  const area = (k) => ({ get: (keys, cb) => { const r = {}; if (typeof keys === 'string') keys = [keys]; if (Array.isArray(keys)) keys.forEach((x) => { if (x in store[k]) r[x] = store[k][x]; }); else Object.keys(keys).forEach((x) => { r[x] = x in store[k] ? store[k][x] : keys[x]; }); cb(r); }, set: (o, cb) => { Object.assign(store[k], o); cb && cb(); } });
  w.chrome = { storage: { local: area('local'), sync: area('sync'), onChanged: { addListener() {} } }, runtime: { sendMessage: (m, cb) => setTimeout(() => cb({ ok: true, data: { snippets: SN } }), 0) } };
  w.eval(code); await sleep(30);
  const ta = w.document.getElementById('t'), sr = () => w.document.getElementById('pk-viettat-host').shadowRoot;
  const type = (txt) => { ta.focus(); ta.value = txt; ta.setSelectionRange(txt.length, txt.length); ta.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' })); };
  const md = (el) => el.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }));
  const abbrs = () => [...sr().querySelectorAll('.q .r .ab')].map((e) => e.textContent);
  const chip = (f, v) => sr().querySelector('.q [data-f="' + f + '"][data-v="' + v + '"]');
  const search = (t) => { const i = sr().querySelector('.q .qs'); i.value = t; i.dispatchEvent(new w.Event('input', { bubbles: true, composed: true })); };
  const sel = (f) => sr().querySelector('.q select[data-f="' + f + '"]');
  const pick = (f, v) => { const e = sel(f); e.value = v; e.dispatchEvent(new w.Event('change', { bubbles: true, composed: true })); };   // Sale / Thư mục là DROPDOWN (2026-12-17)
  return { w, ta, sr, type, md, abbrs, chip, search, store, sel, pick };
}
(async () => {
  let E = await boot(); E.type('\\');
  ok(E.abbrs().length === 9, 'gõ \\ → hiện đủ 9 mẫu, chưa lọc');
  E.md(E.chip('code', 'XL'));
  ok(JSON.stringify(E.abbrs().sort()) === JSON.stringify(['1XLkimtui2', '3XLdat1']), 'bấm chip XL → chỉ mẫu XL (sale nào cũng được)');
  ok(E.chip('code', 'XL').classList.contains('on'), 'chip XL được tô đậm');
  E.md(E.chip('code', 'XL'));
  ok(E.abbrs().length === 9, 'bấm lại chip XL → bỏ lọc');
  E.md(E.chip('code', 'C'));
  ok(JSON.stringify(E.abbrs().sort()) === JSON.stringify(['2CTeam', '2Cchot1', '7Csale']), 'chip C chỉ ra C (không lẫn CS: 4CSsaumua1; 2CTeam = C)');
  E.md(E.chip('code', 'CS'));
  ok(JSON.stringify(E.abbrs()) === JSON.stringify(['4CSsaumua1']), 'chip CS → 4CSsaumua1');
  E.md(E.chip('code', 'CS'));
  E.pick('sale', '2');
  ok(JSON.stringify(E.abbrs().sort()) === JSON.stringify(['2CTeam', '2Cchot1', '2TVlackimvangda1', 'ch']), 'bấm sale 2 (Thủy) → mẫu số 2 + mẫu CHUNG cả team (không số: "ch"), KHÔNG có mẫu đánh số của sale khác');
  ok(!E.abbrs().some((a) => /^[13-9]/.test(a)), 'sale 2: không lẫn mẫu cá nhân hoá của sale 1,3,4,7');
  E.md(E.chip('code', 'TV'));
  ok(JSON.stringify(E.abbrs()) === JSON.stringify(['2TVlackimvangda1']), 'sale 2 + TV → kết hợp AND');
  E.md(E.chip('code', 'TV')); E.pick('sale', '4');
  ok(JSON.stringify(E.abbrs().sort()) === JSON.stringify(['4CSsaumua1', 'ch']), 'đổi sang sale 4 → mẫu số 4 + mẫu chung');
  E.pick('sale', '');
  E.md(E.sr().querySelector('.q [data-f="clear"]'));
  ok(E.abbrs().length === 9 && E.sel('sale').value === '', 'Bỏ lọc → về đủ 9 mẫu');
  E.search('kim tui');
  ok(JSON.stringify(E.abbrs()) === JSON.stringify(['1XLkimtui2']), 'tìm "kim tui" (không dấu) → mẫu có "Kim túi" trong nội dung');
  E.search('KIM TÚI');
  ok(E.abbrs().length === 1 && E.abbrs()[0] === '1XLkimtui2', 'tìm HOA có dấu "KIM TÚI" vẫn ra');
  E.search('kim');
  ok(E.abbrs().length >= 3 && E.abbrs().includes('2TVlackimvangda1') && E.abbrs().includes('1XLkimtui2'), 'tìm "kim" → ra cả mẫu trong nội dung lẫn mã');
  E.search(''); E.pick('folder', 'Lắc kim');
  ok(JSON.stringify(E.abbrs().sort()) === JSON.stringify(['2TVlackimvangda1', '7Csale']), 'bấm thư mục "Lắc kim" → gồm cả thư mục con "Lắc kim/Vàng"');
  E.pick('folder', 'Túi tiền');
  ok(JSON.stringify(E.abbrs().sort()) === JSON.stringify(['1XLkimtui2', '2CTeam']), 'bấm thư mục "Túi tiền" → mẫu của thư mục đó');
  E.search('kim');
  ok(JSON.stringify(E.abbrs()) === JSON.stringify(['1XLkimtui2']), 'thư mục + tìm nội dung kết hợp');
  ok(E.sr().querySelector('.q .qn').textContent === '1 mẫu', 'hiện số mẫu khi đang lọc');
  const lab = [...E.sr().querySelectorAll('.q .qf')].map((e) => e.textContent).join('|');
  ok(/1 · Ngà/.test(lab) && /2 · Thủy/.test(lab) && /3 · Phương Anh/.test(lab) && /4 · Thương/.test(lab) && /5 · Nguyệt/.test(lab) && /6 · Ngọc/.test(lab), 'dropdown Sale hiện đủ 6 tên mặc định');
  E.type('\\x');
  ok(E.sr().querySelectorAll('.q .lg.on').length === 0, 'gõ chữ mới sau \\ → bỏ lọc cũ');
  E.md(E.chip('code', 'XL')); E.ta.dispatchEvent(new E.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  E.type('\\');
  ok(E.sr().querySelectorAll('.q .lg.on').length === 0 && E.abbrs().length === 9, 'Esc/đóng rồi mở lại → không giữ lọc cũ');
  const inp = E.sr().querySelector('.q .qs'); let pd = null; const ev = new E.w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }); inp.dispatchEvent(ev);
  ok(ev.defaultPrevented === false, 'mousedown ô tìm KHÔNG bị preventDefault (để gõ được)');
  const row = E.sr().querySelector('.q .r'); const ev2 = new E.w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }); row.dispatchEvent(ev2);
  await sleep(20); ok(E.ta.value.indexOf('Dạ em chào chị') >= 0 && E.ta.value.indexOf('\\') < 0, 'bấm dòng vẫn chèn nội dung thay cho \\ như cũ');
  // admin gán sale
  E = await boot({ vtSaleMap: { 1: 'Lan', 2: 'Mai', 7: 'Hạnh' } }); E.type('\\');
  const lab2 = [...E.sr().querySelectorAll('.q .qf')][0].textContent;
  ok(/1 · Lan/.test(lab2) && /2 · Mai/.test(lab2) && /7 · Hạnh/.test(lab2) && !/Ngà/.test(lab2), 'admin gán sale (vtSaleMap) → hiện đúng tên mới, không còn mặc định');
  E.pick('sale', '7');
  ok(JSON.stringify(E.abbrs()) === JSON.stringify(['ch', '7Csale']), 'lọc theo sale 7 do admin thêm → mẫu 7 + mẫu chung');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-EXT-FILTER TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
