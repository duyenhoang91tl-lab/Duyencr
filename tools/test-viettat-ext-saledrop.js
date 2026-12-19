#!/usr/bin/env node
// Test (2026-12-17): Sale + Thư mục ở bảng `\` của Pancake AI là DROPDOWN; sale tự thêm tên mình kèm mã SỐ hoặc CHỮ; dropdown Thư mục chỉ hiện thư mục TƯƠNG ỨNG với sale/mã đang chọn.
// Chạy NGUYÊN file thật extension-pancake/pancake-viettat.js. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'extension-pancake', 'pancake-viettat.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const eq = (a, b, t) => ok(JSON.stringify(a) === JSON.stringify(b), t + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  → ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = (id, abbr, text, nhom) => ({ id, abbr, keyword: '', options: [text], scope: 'team', nhom: nhom || '', images: [] });
const SN = [
  mk('1', '1TCchung5', 'Dạ em chào chị', 'Chào chung'), mk('2', '2TVlackimvangda1', 'Lắc kim vàng đá', 'Lắc kim/Vàng'), mk('3', '3XLdat1', 'Giá đã rẻ nhất', 'Xử lý từ chối'),
  mk('4', '1XLkimtui2', 'Kim túi hàng chuẩn', 'Túi tiền/Cổ'), mk('5', '2Cchot1', 'Chốt đơn nhé', ''), mk('6', '4CSsaumua1', 'Chị dùng có hài lòng', 'Chăm sóc'),
  mk('7', 'ch', 'Chào chị nhé', 'Chào chung'), mk('8', '7Csale', 'Sale số bảy', 'Lắc kim'), mk('9', '2CTeam', 'Mẫu team', 'Túi tiền'),
  mk('10', 'haTVchao', 'Chào từ Hạnh', 'Hạnh riêng'), mk('11', 'hangtay', 'Vòng tay (ký tự tắt thường)', 'Vòng tay'), mk('12', '8TVxyz', 'Mẫu sale 8', 'Sale tám')];
async function boot(extra) {
  const dom = new JSDOM('<!doctype html><body><textarea id="t"></textarea></body>', { runScripts: 'outside-only', url: 'https://pancake.vn/x', pretendToBeVisual: true });
  const w = dom.window, store = { local: Object.assign({ vtData: SN, vtOn: true, vtAt: Date.now(), vtBy: 'Lan' }, extra || {}), sync: { csName: 'Lan' } };
  w.CSS = w.CSS || { escape: (s) => String(s) }; const alerts = [], prompts = []; w.alert = (m) => alerts.push(String(m));
  const area = (k) => ({ get: (keys, cb) => { const r = {}; if (typeof keys === 'string') keys = [keys]; if (Array.isArray(keys)) keys.forEach((x) => { if (x in store[k]) r[x] = store[k][x]; }); else Object.keys(keys).forEach((x) => { r[x] = x in store[k] ? store[k][x] : keys[x]; }); cb(r); }, set: (o, cb) => { Object.assign(store[k], o); cb && cb(); } });
  w.chrome = { storage: { local: area('local'), sync: area('sync'), onChanged: { addListener() {} } }, runtime: { sendMessage: (m, cb) => setTimeout(() => cb({ ok: true, data: { snippets: SN } }), 0) } };
  w.eval(code); await sleep(30);
  const ta = w.document.getElementById('t'), sr = () => w.document.getElementById('pk-viettat-host').shadowRoot;
  const type = (txt) => { ta.focus(); ta.value = txt; ta.setSelectionRange(txt.length, txt.length); ta.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' })); };
  const md = (el) => el.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }));
  const abbrs = () => [...sr().querySelectorAll('.q .r .ab')].map((e) => e.textContent).sort();
  const sel = (f) => sr().querySelector('.q select[data-f="' + f + '"]');
  const pick = (f, v) => { const e = sel(f); e.value = v; e.dispatchEvent(new w.Event('change', { bubbles: true, composed: true })); };
  const opts = (f) => [...sel(f).options].map((o) => o.textContent);
  const answer = (...a) => { w.prompt = (m) => { prompts.push(String(m)); return a.length ? a.shift() : null; }; };
  return { w, ta, sr, type, md, abbrs, sel, pick, opts, store, alerts, prompts, answer };
}
(async () => {
  let E = await boot(); E.type('\\');
  ok(E.sel('sale') && E.sel('sale').tagName === 'SELECT' && E.sel('folder') && E.sel('folder').tagName === 'SELECT', 'Sale + Thư mục là <select> (không còn chip)');
  ok(!E.sr().querySelector('.q [data-f="sale"][data-v]') && !E.sr().querySelector('.q [data-f="folder"][data-v]'), 'không còn chip sale/thư mục');
  eq(E.opts('sale'), ['Tất cả sale', '1 · Ngà', '2 · Thủy', '3 · Phương Anh', '4 · Thương', '5 · Nguyệt', '6 · Ngọc', '➕ Thêm tên của mình…'], 'dropdown Sale: Tất cả + 6 sale gốc + ➕ thêm tên');
  // thư mục tương ứng
  eq(E.opts('folder'), ['Tất cả thư mục', 'Chào chung (2)', 'Chăm sóc (1)', 'Hạnh riêng (1)', 'Lắc kim (2)', 'Sale tám (1)', 'Túi tiền (2)', 'Vòng tay (1)', 'Xử lý từ chối (1)'], 'chưa chọn sale: mọi thư mục + số mẫu');
  E.pick('sale', '2');
  eq(E.opts('folder'), ['Tất cả thư mục', 'Chào chung (1)', 'Hạnh riêng (1)', 'Lắc kim (1)', 'Túi tiền (1)', 'Vòng tay (1)'], 'chọn sale 2: thư mục có mẫu của sale 2 + mẫu CHUNG (ch, hangtay, haTVchao khi "ha" chưa là sale) — không có "Chăm sóc/Xử lý từ chối/Sale tám"');
  E.pick('sale', '4'); eq(E.opts('folder'), ['Tất cả thư mục', 'Chào chung (1)', 'Chăm sóc (1)', 'Hạnh riêng (1)', 'Vòng tay (1)'], 'đổi sang sale 4: thư mục đổi theo');
  E.pick('sale', '2'); E.pick('folder', 'Túi tiền'); eq(E.abbrs(), ['2CTeam'], 'sale 2 + thư mục Túi tiền → mẫu 2CTeam (1XLkimtui2 là của sale 1)');
  E.pick('sale', '4'); ok(E.sel('folder').value === '', 'đổi sale làm thư mục đang chọn không còn tương ứng → tự bỏ chọn thư mục');
  eq(E.abbrs(), ['4CSsaumua1', 'ch', 'haTVchao', 'hangtay'].sort(), 'sau đó danh sách theo sale 4 (mẫu 4 + mẫu chung)');
  E.pick('sale', '2'); E.pick('folder', 'Lắc kim'); E.pick('sale', '1'); ok(E.sel('folder').value === '' , 'sale 1 không có "Lắc kim" → bỏ chọn');
  E.pick('sale', ''); E.pick('folder', 'Lắc kim'); E.pick('sale', '2'); ok(E.sel('folder').value === 'Lắc kim' && E.abbrs().join() === '2TVlackimvangda1', 'thư mục vẫn tương ứng với sale mới → giữ nguyên lựa chọn');
  // mã chip làm thu hẹp thư mục
  E = await boot(); E.type('\\'); E.md(E.sr().querySelector('.q [data-f="code"][data-v="XL"]'));
  eq(E.opts('folder'), ['Tất cả thư mục', 'Túi tiền (1)', 'Xử lý từ chối (1)'], 'bấm chip mã XL → dropdown thư mục chỉ còn thư mục có mẫu XL');
  E = await boot(); E.type('\\'); E.pick('folder', 'Chăm sóc'); E.md(E.sr().querySelector('.q [data-f="code"][data-v="XL"]'));
  ok(E.sel('folder').value === '' && E.abbrs().join() === ['1XLkimtui2', '3XLdat1'].join(), 'đang chọn thư mục "Chăm sóc" rồi bấm chip mã XL (thư mục không có mẫu XL) → bỏ chọn thư mục, không ra danh sách rỗng');
  const big = {}; for (let i = 20; i < 33; i++) big[i] = 'N' + i;
  E = await boot({ vtMySale: big }); E.type('\\'); ok(E.opts('sale').filter((o) => /của tôi/.test(o)).length === 10, 'dữ liệu máy có 13 tên → chỉ nạp 10');
  E = await boot({ vtMySale: { 7: 'A'.repeat(100) } }); E.type('\\'); ok(E.opts('sale').some((o) => o === '7 · ' + 'A'.repeat(30) + ' (của tôi)'), 'tên quá dài trong dữ liệu máy bị cắt 30 ký tự');
  // chuột / bàn phím
  const sm = new E.w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }); E.sel('sale').dispatchEvent(sm); ok(sm.defaultPrevented === false, 'mousedown dropdown KHÔNG bị preventDefault (mở được)');
  const kd = new E.w.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true, composed: true }); E.sel('sale').dispatchEvent(kd); ok(kd.defaultPrevented === false, '↑↓ trong dropdown là của dropdown (không bị bảng cướp)');
  const rm = new E.w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }); E.sr().querySelector('.q [data-f="code"][data-v="XL"]').dispatchEvent(rm); ok(rm.defaultPrevented === true, 'bấm chip mã vẫn giữ con trỏ ở ô chat (preventDefault)');

  // ➕ thêm tên của mình: mã SỐ
  E = await boot(); E.type('\\'); E.answer('Hạnh', '8'); E.pick('sale', '__add');
  eq(E.store.local.vtMySale, { 8: 'Hạnh' }, 'thêm tên + mã số 8 → lưu storage.local.vtMySale');
  ok(E.sel('sale').value === '8' && E.opts('sale').includes('8 · Hạnh (của tôi)') && E.opts('sale').indexOf('8 · Hạnh (của tôi)') > E.opts('sale').indexOf('6 · Ngọc'), 'dropdown hiện "8 · Hạnh (của tôi)" sau 6 sale gốc và đang được chọn');
  eq(E.abbrs(), ['8TVxyz', 'ch', 'haTVchao', 'hangtay'].sort(), 'lọc theo mã số 8 → mẫu 8 + mẫu chung');
  eq(E.opts('folder'), ['Tất cả thư mục', 'Chào chung (1)', 'Hạnh riêng (1)', 'Sale tám (1)', 'Vòng tay (1)'], 'thư mục tương ứng sale 8');
  ok(/SỐ \(vd 7\)/.test(E.prompts[1]) && /7TCchao/.test(E.prompts[1]), 'gợi ý số trống kế tiếp (7) + ví dụ ký tự tắt');
  // mã CHỮ
  E.answer('Hạnh 2', 'HA'); E.pick('sale', '__add');
  eq(E.store.local.vtMySale, { 8: 'Hạnh', ha: 'Hạnh 2' }, 'mã chữ "HA" được chuẩn hoá thường "ha"');
  eq(E.abbrs(), ['haTVchao', 'hangtay', 'ch'].sort(), 'lọc sale "ha": haTVchao + mẫu chung; "hangtay" KHÔNG bị nhầm là của ha (sau "ha" không phải chữ HOA)');
  E.md(E.sr().querySelector('.q [data-f="code"][data-v="TV"]')); eq(E.abbrs(), ['haTVchao'], 'sale "ha" + mã TV → nhận ra mã TV sau mã chữ');
  // validate
  E = await boot(); E.type('\\');
  E.answer('Lan', '1'); E.pick('sale', '__add'); ok(E.alerts.length === 1 && /đã là của Ngà/.test(E.alerts[0]) && !E.store.local.vtMySale && E.sel('sale').value === '', 'mã trùng sale admin gán → báo, không lưu, dropdown về cũ');
  E.answer('Lan', 'a-b'); E.pick('sale', '__add'); ok(E.alerts.length === 2 && !E.store.local.vtMySale, 'mã sai định dạng → báo, không lưu');
  E.answer('Lan', 'abcdefg'); E.pick('sale', '__add'); ok(E.alerts.length === 3 && !E.store.local.vtMySale, 'mã chữ quá 6 ký tự → từ chối');
  E.answer('Lan', '1234'); E.pick('sale', '__add'); ok(E.alerts.length === 4 && !E.store.local.vtMySale, 'mã số quá 3 chữ số → từ chối');
  E.answer(null); E.pick('sale', '__add'); ok(!E.store.local.vtMySale && E.sel('sale').value === '' && E.alerts.length === 4, 'bỏ qua ở ô tên → không lưu, dropdown về "Tất cả sale"');
  E.answer('Lan', null); E.pick('sale', '__add'); ok(!E.store.local.vtMySale && E.sel('sale').value === '', 'bỏ qua ở ô mã → không lưu');
  E.answer('   ', '9'); E.pick('sale', '__add'); ok(!E.store.local.vtMySale, 'tên trống → không lưu');
  E.answer('Tên rất dài '.repeat(10), '9'); E.pick('sale', '__add'); ok(E.store.local.vtMySale[9].length <= 30, 'tên cắt tối đa 30 ký tự');
  E.answer('Đổi tên', '9'); E.pick('sale', '__add'); eq(Object.keys(E.store.local.vtMySale), ['9'], 'thêm lại cùng mã → cập nhật tên, không thành 2 mục'); ok(E.store.local.vtMySale[9] === 'Đổi tên', 'tên mới thay tên cũ');
  // tối đa 10
  const many = {}; for (let i = 20; i < 30; i++) many[i] = 'N' + i;
  E = await boot({ vtMySale: many }); E.type('\\'); E.answer('Thừa', '99'); E.pick('sale', '__add'); ok(E.alerts.length === 1 && /Tối đa 10/.test(E.alerts[0]) && !('99' in E.store.local.vtMySale), 'đủ 10 tên → chặn thêm');
  // nạp từ máy + làm sạch dữ liệu bẩn
  E = await boot({ vtMySale: { 7: 'Hạnh', AB: 'Hoa', 'x-y': 'Sai', 55: '', ha: '  Hà  ' } }); E.type('\\');
  eq(E.opts('sale').filter((o) => /của tôi/.test(o)), ['7 · Hạnh (của tôi)', 'ha · Hà (của tôi)'], 'nạp vtMySale: bỏ mã sai (AB hoa, x-y), tên rỗng; cắt khoảng trắng');
  E.pick('sale', '7'); eq(E.abbrs(), ['ch', 'hangtay', '7Csale'].sort(), 'sale 7 (tự thêm) lọc đúng');
  // xoá tên
  E = await boot({ vtMySale: { 7: 'Hạnh' } }); E.type('\\'); const del = () => E.sr().querySelector('.q [data-f="delsale"]');
  ok(del().style.display === 'none', 'chưa chọn tên tự thêm → ẩn nút 🗑');
  E.pick('sale', '3'); ok(del().style.display === 'none', 'chọn sale admin/gốc → KHÔNG có nút xoá');
  E.pick('sale', '7'); ok(del().style.display !== 'none', 'chọn tên tự thêm → hiện nút 🗑');
  E.w.confirm = () => false; E.md(del()); ok(E.store.local.vtMySale && E.sel('sale').value === '7', 'huỷ xác nhận → giữ nguyên');
  E.w.confirm = () => true; E.md(del()); ok(!('7' in E.store.local.vtMySale) && E.sel('sale').value === '' && !E.opts('sale').some((o) => /Hạnh/.test(o)), 'xác nhận → xoá tên, dropdown về Tất cả, mẫu viết tắt không bị xoá');
  ok(E.abbrs().length === 12, 'các mẫu vẫn còn đủ 12');
  // sale gốc do admin gán vẫn ưu tiên: tên tự thêm trùng mã admin bị bỏ khi nạp
  E = await boot({ vtSaleMap: { 1: 'Lan', 2: 'Mai' }, vtMySale: { 1: 'Giả', 5: 'Năm' } }); E.type('\\');
  eq(E.opts('sale').slice(1, -1), ['1 · Lan', '2 · Mai', '5 · Năm (của tôi)'], 'mã tự thêm trùng admin gán → admin thắng (không hiện 2 lần)');
  // Esc / mở lại: bộ lọc về mặc định, danh sách thư mục đủ
  E = await boot(); E.type('\\'); E.pick('sale', '2'); E.ta.dispatchEvent(new E.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); E.type('\\');
  ok(E.sel('sale').value === '' && E.opts('folder').length === 9, 'Esc rồi mở lại → Sale về "Tất cả", thư mục đủ');
  // Bỏ lọc
  E.pick('sale', '2'); E.pick('folder', 'Lắc kim'); E.md(E.sr().querySelector('.q [data-f="clear"]')); ok(E.sel('sale').value === '' && E.sel('folder').value === '' && E.abbrs().length === 12, '✕ Bỏ lọc → dropdown về mặc định');
  // nút Đổi tên thư mục theo dropdown
  E.pick('folder', 'Túi tiền'); ok(E.sr().querySelector('.q [data-f="rename"]').style.display !== 'none', 'chọn thư mục → hiện ✏️ Đổi tên');
  // MÃ SALE CHỮ HOA do admin gán (VD NA, NHA): đọc đầu ký tự tắt, dropdown xếp số trước chữ sau; mã chữ thường tự thêm giữ luật cũ.
  SN.push(mk('13', 'NATCchung', 'Mẫu tiếp cận của Nga', 'Chào chung'), mk('14', 'NACSsau', 'Mẫu chăm sóc của Nga', 'Chăm sóc'), mk('15', 'NHAGgiuc', 'Mẫu giục của Nhã', 'Sale nhã'), mk('16', 'NAvong', 'Mẫu NA không mã hoá', 'Vòng tay'));
  E = await boot({ vtSaleMap: { 1: 'Lan', 10: 'Mười', NA: 'Nga', NHA: 'Nhã' } }); E.type('\\');
  eq(E.opts('sale').slice(0, -1), ['Tất cả sale', '1 · Lan', '10 · Mười', 'NA · Nga', 'NHA · Nhã'], 'dropdown: số tăng dần (1, 10) rồi mã chữ A–Z');
  E.pick('sale', 'NA'); ok(['NACSsau', 'NATCchung', 'NAvong'].every((a) => E.abbrs().includes(a)) && !E.abbrs().includes('NHAGgiuc') && !E.abbrs().includes('1TCchung5'), 'chọn NA → mẫu của NA (kể cả NAvong không mã hoá), không lẫn NHA hay sale số: ' + E.abbrs().join(','));
  E.pick('sale', 'NHA'); ok(E.abbrs().includes('NHAGgiuc') && !E.abbrs().includes('NATCchung') && !E.abbrs().includes('NAvong'), 'chọn NHA (mã dài hơn NA) → NHAGgiuc; mẫu của NA (kể cả NAvong) bị loại, không lẫn');
  E = await boot({ vtSaleMap: { NA: 'Nga' } }); E.type('\\'); E.pick('sale', 'NA'); E.md(E.sr().querySelector('.q [data-f="code"][data-v="TC"]')); eq(E.abbrs().filter((a) => /^NA/.test(a)), ['NATCchung'], 'NA + mã TC → NATCchung');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-EXT-SALEDROP TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
