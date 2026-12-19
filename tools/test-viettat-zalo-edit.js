#!/usr/bin/env node
// Test (2026-12-10): SỬA / XOÁ bản riêng / ĐỔI TÊN THƯ MỤC ở bảng `\` của Zalo AI (extension-zalo/zalo-viettat.js, sinh từ Pancake).
// Zalo không có service worker → lệnh lưu chạy THẲNG tới GAS bằng POST; test kiểm tra đúng nội dung POST. Chạy NGUYÊN file thật. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'extension-zalo', 'zalo-viettat.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const pickF = (E, v) => { const s = E.sr().querySelector('.q select[data-f="folder"]'); s.value = v; s.dispatchEvent(new E.w.Event('change', { bubbles: true, composed: true })); };   // thư mục là DROPDOWN (2026-12-17)
const SN = [
  { id: 'vt_me1', abbr: 'riengA', keyword: 'k1', options: ['Chào {tên} ạ', 'Dòng hai'], scope: 'me', nhom: 'TC Chào chung', images: [{ id: 'IMG0123456789ABCDEF', name: 'a.jpg', opt: 1 }], audios: [], updatedAt: 111 },
  { id: 'vt_team1', abbr: 'chungB', keyword: '', options: ['Mẫu chung B'], scope: 'team', nhom: 'TC Chào chung', updatedAt: 222 },
  { id: 'vt_ov1', abbr: 'chungB', baseId: 'vt_team1', keyword: '', options: ['Bản riêng của B'], scope: 'me', nhom: 'TC Chào chung', updatedAt: 333 },
  { id: 'tpl_7', abbr: 'tplC', keyword: '', options: ['Mẫu tin CRM C'], scope: 'team', fromTpl: true, tplId: '7', nhom: 'CRM', updatedAt: 444 }];
async function boot(o) {
  o = o || {};
  const dom = new JSDOM('<!doctype html><body><textarea id="t"></textarea></body>', { runScripts: 'outside-only', url: 'https://chat.zalo.me/x', pretendToBeVisual: true });
  const w = dom.window, posts = [], gets = [];
  const store = { local: { vtData: SN, vtOn: true, vtAt: Date.now(), vtBy: o.cs === undefined ? 'Lan' : o.cs, ome_gas_url: 'https://gas.test/exec', ome_current_cs: o.cs === undefined ? 'Lan' : o.cs, ome_ext_key: 'ek_1' } };
  w.CSS = w.CSS || { escape: (s) => String(s) };
  w.chrome = { storage: { local: { get: (keys, cb) => { const r = {}; if (typeof keys === 'string') keys = [keys]; if (Array.isArray(keys)) keys.forEach((x) => { if (x in store.local) r[x] = store.local[x]; }); else Object.keys(keys).forEach((x) => { r[x] = x in store.local ? store.local[x] : keys[x]; }); cb(r); }, set: (v, cb) => { Object.assign(store.local, v); cb && cb(); } }, onChanged: { addListener() {} } }, runtime: {} };
  w.fetch = async (u, init) => {
    if (init && init.method === 'POST') { const b = JSON.parse(init.body); posts.push(b); const r = o.reply && o.reply(b); return { json: async () => r || { ok: true } }; }
    gets.push(String(u)); return { json: async () => ({ snippets: SN }) };
  };
  w.prompt = () => o.prompt === undefined ? null : o.prompt; w.confirm = () => false;
  w.eval(code); await sleep(30);
  const ta = w.document.getElementById('t'), sr = () => { const h = w.document.getElementById('zai-viettat-host'); return h && h.shadowRoot; };
  const type = (txt) => { ta.focus(); ta.value = txt; ta.setSelectionRange(txt.length, txt.length); ta.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' })); };
  const md = (el) => el.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }));
  const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
  return { w, posts, gets, ta, sr, type, md, click, store, ed: () => sr().querySelector('.e'), vis: () => sr() && sr().querySelector('.e').style.display === 'flex', toast: () => sr().querySelector('.t').textContent, btns: () => [...sr().querySelectorAll('.q [data-ed]')] };
}
(async () => {
  let E = await boot(); E.type('\\');
  const eb = E.btns(); ok(eb.length >= 4, 'bảng \\ có nút ✏️ ở mỗi dòng (' + eb.length + ')');
  // mục RIÊNG
  E.md(eb[0]); ok(E.vis(), 'bấm ✏️ → mở hộp sửa (Zalo KHÔNG còn chặn)');
  E.ed().querySelector('textarea').value = 'Chào {tên} ạ, em tư vấn nhé'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(40);
  let p = E.posts.find((x) => x.action === 'saveVietTat');
  ok(p && p.by === 'Lan' && p.src === 'zalo' && p.ek === 'ek_1' && p.snippet.id === 'vt_me1' && p.snippet.scope === 'me' && p.snippet.options[0] === 'Chào {tên} ạ, em tư vấn nhé' && p.snippet.options[1] === 'Dòng hai', 'mục riêng: POST saveVietTat (by, src=zalo, ek, id, nội dung mới, dòng 2 giữ)');
  ok(p.snippet.images.length === 1 && p.snippet.images[0].opt === 1 && p.snippet.keyword === 'k1' && p.snippet.nhom === 'TC Chào chung', 'gửi kèm ảnh/từ khoá/thư mục cũ');
  ok(!E.vis() && E.gets.length >= 1 && /Đã lưu/.test(E.toast()), 'lưu xong: đóng hộp, nạp lại danh sách, báo "Đã lưu"');
  // mục CHUNG → chỉ riêng tôi
  E = await boot(); E.type('\\'); E.md(E.btns()[1]);
  ok(/gửi admin duyệt/.test(E.ed().querySelector('[data-r="note"]').textContent) && E.ed().querySelector('[data-a="team"]').textContent === 'Lưu riêng + gửi admin duyệt', 'mục chung: ghi chú + nút "Lưu riêng + gửi admin duyệt" (Zalo không có admin đăng nhập)');
  E.ed().querySelector('textarea').value = 'Mẫu chung B (sửa)'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(40);
  ok(E.posts.length === 1 && E.posts[0].action === 'saveVietTat' && E.posts[0].snippet.baseId === 'vt_team1' && E.posts[0].snippet.id === '' && E.posts[0].snippet.scope === 'me', '"Lưu cho riêng tôi": 1 POST saveVietTat bản riêng (baseId = mục chung), KHÔNG đề xuất');
  // mục CHUNG → riêng + gửi admin
  E = await boot(); E.type('\\'); E.md(E.btns()[1]); E.ed().querySelector('textarea').value = 'Mẫu chung B (sửa 2)'; E.click(E.ed().querySelector('[data-a="team"]')); await sleep(40);
  ok(E.posts.length === 2 && E.posts[0].action === 'saveVietTat' && E.posts[0].by === 'Lan' && E.posts[0].snippet.baseId === 'vt_team1' && E.posts[1].action === 'vietTatPropose' && E.posts[1].targetId === 'vt_team1' && E.posts[1].baseUpdatedAt === '222' && E.posts[1].by === 'Lan' && E.posts[1].options[0] === 'Mẫu chung B (sửa 2)' && E.posts[1].token === undefined, 'riêng + gửi admin: saveVietTat rồi vietTatPropose (targetId, baseUpdatedAt, by; KHÔNG kèm token admin)');
  ok(/gửi admin duyệt/.test(E.toast()) && /bản riêng/.test(E.toast()), 'toast báo cả 2 việc');
  // đề xuất lỗi nhưng bản riêng đã lưu
  E = await boot({ reply: (b) => b.action === 'vietTatPropose' ? { error: 'Máy chủ bận' } : null }); E.type('\\'); E.md(E.btns()[1]); E.ed().querySelector('textarea').value = 'X'; E.click(E.ed().querySelector('[data-a="team"]')); await sleep(40);
  ok(!E.vis() && /chưa gửi được đề xuất: Máy chủ bận/.test(E.toast()), 'đề xuất lỗi: bản riêng vẫn lưu, báo rõ lý do');
  // mẫu tin CRM
  E = await boot(); E.type('\\'); E.md(E.btns()[3]); E.ed().querySelector('textarea').value = 'CRM sửa'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(40);
  ok(E.posts[0] && E.posts[0].snippet.baseId === 'tpl_7' && E.posts[0].snippet.scope === 'me', 'mẫu tin CRM (tpl_) coi là chung: lưu bản riêng baseId=tpl_7');
  // từ cấm từ server
  E = await boot({ reply: () => ({ error: 'Từ cấm “tài lộc” không được phép' }) }); E.type('\\'); E.md(E.btns()[0]); E.ed().querySelector('textarea').value = 'tài lộc'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(40);
  ok(E.vis() && /Từ cấm/.test(E.ed().querySelector('[data-r="err"]').textContent), 'server từ chối (từ cấm): hộp sửa giữ nguyên + hiện lỗi');
  // chưa chọn CS
  E = await boot({ cs: '' }); E.type('\\'); E.md(E.btns()[0]); E.ed().querySelector('textarea').value = 'Y'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(40);
  ok(E.posts.length === 0 && /Chưa biết bạn là ai/.test(E.ed().querySelector('[data-r="err"]').textContent), 'chưa chọn Tên CS: không gửi, báo rõ');
  // để trống
  E = await boot(); E.type('\\'); E.md(E.btns()[1]); E.ed().querySelector('textarea').value = '   '; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(30);
  ok(E.posts.length === 0 && /không được để trống/.test(E.ed().querySelector('[data-r="err"]').textContent), 'để trống: không gửi POST');
  // Dùng lại bản chung (xoá bản riêng)
  E = await boot(); E.type('\\'); E.md(E.btns()[2]); const rv = E.ed().querySelector('[data-a="revert"]'); ok(!!rv, 'bản riêng ghi đè có nút "Dùng lại bản chung"'); E.click(rv); await sleep(40);
  ok(E.posts.length === 1 && E.posts[0].action === 'deleteVietTat' && E.posts[0].id === 'vt_ov1' && E.posts[0].by === 'Lan', 'revert: POST deleteVietTat đúng id + by');
  // đổi tên thư mục: mục riêng sửa tại chỗ, mục chung -> BẢN RIÊNG (as=me), KHÔNG đề xuất cho team
  E = await boot(); E.type('\\'); pickF(E, 'TC Chào chung'); E.w.prompt = () => 'TC Hỏi chung';
  const rn = E.sr().querySelector('.q [data-f="rename"]'); ok(!!rn && rn.style.display !== 'none', 'chọn thư mục → hiện nút ✏️ Đổi tên (Zalo không còn chặn)');
  E.md(rn); await sleep(300);
  const sv = E.posts.filter((x) => x.action === 'saveVietTat');
  ok(sv.length === 3 && E.posts.every((x) => x.action === 'saveVietTat') && sv.every((x) => x.snippet.nhom === 'TC Hỏi chung'), 'đổi tên: 3 POST saveVietTat, thư mục mới, KHÔNG có vietTatPropose (' + E.posts.map((x) => x.action).join(',') + ')');
  ok(sv.some((x) => x.snippet.id === 'vt_me1') && sv.some((x) => x.snippet.baseId === 'vt_team1' && x.snippet.id === ''), 'mục riêng sửa tại chỗ (id), mục chung tạo bản riêng (baseId)');
  // Sale + Thư mục là DROPDOWN, sale tự thêm tên mình (mã số hoặc chữ) — cùng mã với Pancake (file sinh tự động)
  E = await boot(); E.type('\\'); const ssel = () => E.sr().querySelector('.q select[data-f="sale"]');
  ok(!!ssel() && [...ssel().options].some((o) => /Thêm tên của mình/.test(o.textContent)), 'Zalo: dropdown Sale có "➕ Thêm tên của mình…"');
  let pn = ['Hạnh', 'ha']; E.w.prompt = () => pn.shift(); ssel().value = '__add'; ssel().dispatchEvent(new E.w.Event('change', { bubbles: true, composed: true }));
  ok(E.store.local.vtMySale && E.store.local.vtMySale.ha === 'Hạnh' && ssel().value === 'ha', 'Zalo: thêm tên + mã chữ "ha" → lưu vtMySale và chọn luôn');
  console.log(bad ? ('\n' + bad + ' LOI') : '\nALL VIETTAT-ZALO-EDIT TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
