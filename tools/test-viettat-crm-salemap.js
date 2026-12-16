#!/usr/bin/env node
// Test (2026-12-10): CRM — admin gán mã sale 1-6 (ô "🏷 Gán mã sale" ở mục Viết tắt, tab Zalo AI) → POST setSetting key vtSaleMap. Nạp NGUYÊN js/57-viettat.js + khối #vt-section thật. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js', '57-viettat.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const m = html.match(/<div id="vt-section"[\s\S]*?<div id="vt-list"[^>]*><\/div>\s*<\/div>/); ok(!!m, 'index.html có khối #vt-section');
async function boot(o) {
  const dom = new JSDOM('<!doctype html><body>' + m[0] + '</body>', { runScripts: 'outside-only', url: 'https://crm.test/', pretendToBeVisual: true });
  const w = dom.window, calls = [];
  if (o.accs) w.accounts = o.accs;
  w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.alert = () => {}; w.confirm = () => true;
  w.fetch = async (u, init) => {
    if (init && init.body) { calls.push(JSON.parse(init.body)); return { json: async () => (o.saveResp || { ok: true }) }; }
    return { json: async () => ({ ok: true, snippets: [], canTeam: !!o.admin, me: 'Hoa', saleMap: o.saleMap }) };
  };
  w.eval(code); await sleep(10); w.loadVietTat(true); await sleep(30);
  const $ = (id) => w.document.getElementById(id);
  const rows = () => [...w.document.querySelectorAll('#vt-sale-rows .vt-sale-row')].map((r) => [r.querySelector('.vt-sale-num').value, r.querySelector('.vt-sale-name').value]);
  const setRow = (i, n, nm) => { const r = w.document.querySelectorAll('#vt-sale-rows .vt-sale-row')[i]; r.querySelector('.vt-sale-num').value = n; r.querySelector('.vt-sale-name').value = nm; };
  return { w, calls, $, rows, setRow };
}
(async () => {
  let E = await boot({ admin: true });
  ok(E.$('vt-sale-box').style.display !== 'none', 'admin thấy ô gán mã sale');
  ok(JSON.stringify(E.rows()) === JSON.stringify([['1', 'Ngà'], ['2', 'Thủy'], ['3', 'Phương Anh'], ['4', 'Thương'], ['5', 'Nguyệt'], ['6', 'Ngọc']]), 'server chưa gán → hiện 6 tên mặc định');
  E.setRow(0, '1', 'Lan'); E.w.vtSaleAdd(); E.setRow(6, '7', ' Hạnh ');
  await E.w.vtSaleSave();
  const c = E.calls[E.calls.length - 1];
  ok(c && c.action === 'setSetting' && c.key === 'vtSaleMap', 'Lưu → POST setSetting key vtSaleMap');
  ok(c && JSON.stringify(JSON.parse(c.value)) === JSON.stringify({ 1: 'Lan', 2: 'Thủy', 3: 'Phương Anh', 4: 'Thương', 5: 'Nguyệt', 6: 'Ngọc', 7: 'Hạnh' }), 'giá trị lưu đúng (cắt khoảng trắng, thêm mã 7)');
  ok(/Đã lưu 7 mã/.test(E.$('vt-sale-msg').textContent), 'báo đã lưu 7 mã');
  E.w.vtRender(); ok(E.rows().length === 7 && E.rows()[0][1] === 'Lan', 'vẽ lại danh sách (tìm/lọc) không làm mất bảng vừa lưu');
  E.w.vtSaleAdd(); E.setRow(7, '8', 'dở dang'); E.w.vtRender(); ok(E.rows().length === 8 && E.rows()[7][1] === 'dở dang', 'đang gõ dở không bị xoá khi vtRender');
  const n0 = E.calls.length; E.setRow(7, 'ab', 'X'); await E.w.vtSaleSave();
  ok(E.calls.length === n0 && /số 1–2 chữ số/.test(E.$('vt-sale-msg').textContent), 'mã không phải số → báo lỗi, KHÔNG gửi');
  E.setRow(7, '1', 'Trùng'); await E.w.vtSaleSave(); ok(E.calls.length === n0 && /trùng/.test(E.$('vt-sale-msg').textContent), 'mã trùng → báo lỗi, không gửi');
  E.setRow(7, '8', ''); await E.w.vtSaleSave(); ok(E.calls.length === n0 && /chưa có tên/.test(E.$('vt-sale-msg').textContent), 'thiếu tên → báo lỗi, không gửi');
  E.w.vtSaleReset(); ok(E.rows().length === 6 && E.rows()[5][1] === 'Ngọc', 'Về mặc định điền lại 6 tên (chưa lưu cho tới khi bấm Lưu)');
  E = await boot({ admin: true, saleMap: { 1: 'Lan', 9: 'Mai' } });
  ok(JSON.stringify(E.rows()) === JSON.stringify([['1', 'Lan'], ['9', 'Mai']]), 'server đã gán → hiện đúng bảng admin gán');
  E = await boot({ admin: true, saveResp: { error: 'Chi admin (da dang nhap) moi duoc sua' } }); await E.w.vtSaleSave();
  ok(/Chi admin/.test(E.$('vt-sale-msg').textContent) && E.$('vt-sale-save').disabled === false, 'server từ chối (không phải admin) → hiện lỗi, nút Lưu mở lại');
  E = await boot({ admin: false });
  ok(E.$('vt-sale-box').style.display === 'none', 'nhân viên KHÔNG thấy ô gán mã sale');
  // Nhân viên mới / tài khoản test chưa có mã: nút điền sẵn dòng với số trống kế tiếp (chưa lưu), rồi admin bấm Lưu.
  const ACC = [{ username: 'admin', name: 'Duyên', role: 'admin' }, { username: 'nga', name: 'Ngà', role: 'cs' }, { username: 't123', name: 'test 123', role: 'demo' }, { username: 'hanh', name: 'Hạnh', role: 'cs' }, { username: 'cu', name: 'Đã nghỉ', role: 'cs', active: false }];
  E = await boot({ admin: true, accs: ACC });
  ok(E.$('vt-sale-staff').style.display !== 'none' && /\(2\)/.test(E.$('vt-sale-staff').textContent), 'có nút thêm nhân viên chưa có mã, đếm đúng 2 (test 123, Hạnh; bỏ admin/Ngà đã có mã/đã nghỉ)');
  const nCalls0 = E.calls.length;
  ok(E.w.vtSaleAddStaff() === 2, 'bấm nút → thêm 2 dòng');
  ok(JSON.stringify(E.rows().slice(6)) === JSON.stringify([['7', 'Hạnh'], ['8', 'test 123']]), 'số trống kế tiếp 7, 8, tên theo thứ tự chữ cái: ' + JSON.stringify(E.rows().slice(6)));
  ok(E.$('vt-sale-staff').style.display === 'none', 'thêm xong → ẩn nút (không thêm trùng)');
  ok(E.calls.length === nCalls0, 'chưa lưu gì lên server khi mới điền sẵn');
  await E.w.vtSaleSave(); const c2 = E.calls[E.calls.length - 1];
  ok(c2.action === 'setSetting' && c2.key === 'vtSaleMap' && JSON.parse(c2.value)['8'] === 'test 123' && JSON.parse(c2.value)['7'] === 'Hạnh', 'bấm Lưu → vtSaleMap có 7 Hạnh, 8 test 123');
  E = await boot({ admin: true, accs: ACC, saleMap: { 1: 'Ngà', 2: 'Hạnh', 9: 'test 123' } });
  ok(E.$('vt-sale-staff').style.display === 'none', 'đã có mã đủ → không hiện nút');
  E = await boot({ admin: false, accs: ACC });
  ok(E.$('vt-sale-box').style.display === 'none', 'không phải admin → khối gán mã ẩn');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-CRM-SALEMAP TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
