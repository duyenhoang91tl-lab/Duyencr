#!/usr/bin/env node
// Test (2026-12-09): NÚT ✏️ SỬA mẫu trả lời nhanh ở bảng `\` (extension-pancake/pancake-viettat.js) + handleSaveVietTat (pancake-background.js). Chạy NGUYÊN file thật. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', 'extension-pancake');
const code = fs.readFileSync(path.join(root, 'pancake-viettat.js'), 'utf8'), bg = fs.readFileSync(path.join(root, 'pancake-background.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SN = [
  { id: 'vt_me1', abbr: 'riengA', keyword: 'k1', options: ['Chào {tên} ạ', 'Dòng hai'], scope: 'me', nhom: 'TC Chào chung', images: [{ id: 'IMG0123456789ABCDEF', name: 'a.jpg', opt: 1 }], audios: [], updatedAt: 111 },
  { id: 'vt_team1', abbr: 'chungB', keyword: '', options: ['Mẫu chung B'], scope: 'team', nhom: 'TC Chào chung', updatedAt: 222 },
  { id: 'tpl_7', abbr: 'tplC', keyword: '', options: ['Mẫu tin CRM C'], scope: 'team', fromTpl: true, tplId: '7', nhom: 'CRM', updatedAt: 333 }];
async function boot(o) {
  o = o || {};
  const dom = new JSDOM('<!doctype html><body><textarea id="t"></textarea></body>', { runScripts: 'outside-only', url: 'https://pancake.vn/x', pretendToBeVisual: true });
  const w = dom.window, msgs = [], store = { local: { vtData: SN, vtOn: true, vtAt: Date.now(), vtBy: 'Lan' }, sync: { csName: 'Lan' } };
  w.CSS = w.CSS || { escape: (s) => String(s) };
  const area = (k) => ({ get: (keys, cb) => { const r = {}; if (typeof keys === 'string') keys = [keys]; if (Array.isArray(keys)) keys.forEach((x) => { if (x in store[k]) r[x] = store[k][x]; }); else Object.keys(keys).forEach((x) => { r[x] = x in store[k] ? store[k][x] : keys[x]; }); cb(r); }, set: (v, cb) => { Object.assign(store[k], v); cb && cb(); } });
  w.chrome = { storage: { local: area('local'), sync: area('sync'), onChanged: { addListener() {} } },
    runtime: { sendMessage: (m, cb) => { msgs.push(m); setTimeout(() => cb((o.reply && o.reply(m)) || (m.type === 'APPROVER_STATUS' ? { ok: true, data: { loggedIn: !!o.admin } } : m.type === 'GET_VIETTAT' ? { ok: true, data: { snippets: SN } } : { ok: true, data: { mode: 'saved' } })), 0); } } };
  w.eval(code); await sleep(30);
  const ta = w.document.getElementById('t');
  const sr = () => { const h = w.document.getElementById('pk-viettat-host'); return h && h.shadowRoot; };
  const type = (txt) => { ta.focus(); ta.value = txt; ta.setSelectionRange(txt.length, txt.length); ta.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' })); };
  const md = (el) => el.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }));
  const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
  return { w, msgs, ta, sr, type, md, click, store, ed: () => sr().querySelector('.e'), vis: () => sr() && sr().querySelector('.e').style.display === 'flex', tableVis: () => sr() && sr().querySelector('.q').style.display === 'flex', btns: () => [...sr().querySelectorAll('.q [data-ed]')] };
}
const bgSrc = (() => { const i = bg.indexOf('async function handleSaveVietTat'); let d = 0, k = bg.indexOf('{', i); for (let m = k; m < bg.length; m++) { if (bg[m] === '{') d++; else if (bg[m] === '}' && --d === 0) return bg.slice(i, m + 1); } })();
(async () => {
  let E = await boot(); E.type('\\');
  ok(E.tableVis(), 'gõ \\ → bảng hiện');
  ok(E.btns().length === 3 && E.sr().querySelectorAll('.q .qc span').length === 5, 'mỗi dòng có 1 nút ✏️ (3 dòng) + tiêu đề cột đủ 5 ô');
  E.md(E.btns()[0]);
  ok(E.vis() && !E.tableVis(), 'bấm ✏️ dòng 1 → mở hộp sửa, bảng tự đóng');
  let tas = () => [...E.ed().querySelectorAll('textarea')];
  ok(tas().length === 2 && tas()[0].value === 'Chào {tên} ạ' && tas()[1].value === 'Dòng hai', 'hộp sửa có 2 ô, giữ NGUYÊN biến {tên} (không thay bằng tên khách)');
  ok(/riêng của bạn/.test(E.ed().querySelector('[data-r="note"]').textContent) && /riengA/.test(E.ed().querySelector('h3').textContent), 'mục riêng: ghi chú "lưu xong dùng ngay"');
  E.ed().dispatchEvent(new E.w.KeyboardEvent('keydown', { key: 'a', bubbles: true, composed: true })); E.type('xx'); // gõ chữ thường
  tas()[0].value = 'Chào {tên} ạ, em tư vấn nhé'; tas()[0].focus();
  E.ta.value = ''; tas()[0].dispatchEvent(new E.w.InputEvent('input', { bubbles: true, composed: true, data: '\\' }));
  ok(!E.tableVis(), 'gõ trong hộp sửa KHÔNG làm bật bảng \\ của ô chat');
  E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(30);
  const sv = E.msgs.find((m) => m.type === 'VIETTAT_SAVE');
  ok(sv && sv.payload.id === 'vt_me1' && sv.payload.scope === 'me' && sv.payload.options[0] === 'Chào {tên} ạ, em tư vấn nhé' && sv.payload.options[1] === 'Dòng hai', 'Lưu → gửi VIETTAT_SAVE đúng id/scope/nội dung mới (dòng 2 giữ)');
  ok(sv.payload.images.length === 1 && sv.payload.images[0].id === 'IMG0123456789ABCDEF' && sv.payload.images[0].opt === 1 && sv.payload.keyword === 'k1' && sv.payload.nhom === 'TC Chào chung', 'gửi kèm ảnh + từ khoá + thư mục cũ (server ghi đè cột ảnh nếu thiếu)');
  ok(!E.vis() && E.msgs.some((m) => m.type === 'GET_VIETTAT'), 'lưu xong: đóng hộp sửa + nạp lại danh sách từ CRM');
  ok(/Đã lưu/.test(E.sr().querySelector('.t').textContent), 'báo "Đã lưu"');
  // ---- không đổi gì → đóng, không gọi server
  E = await boot(); E.type('\\'); E.md(E.btns()[0]); E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(20);
  ok(!E.vis() && !E.msgs.some((m) => m.type === 'VIETTAT_SAVE'), 'không sửa gì → bấm Lưu chỉ đóng, KHÔNG gọi server');
  // ---- để trống
  E = await boot(); E.type('\\'); E.md(E.btns()[1]); E.ed().querySelector('textarea').value = '   '; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(20);
  ok(E.vis() && /không được để trống/.test(E.ed().querySelector('[data-r="err"]').textContent) && !E.msgs.some((m) => m.type === 'VIETTAT_SAVE'), 'để trống → báo lỗi, không gửi');
  // ---- mục chung (sale thường) → đề xuất
  E = await boot({ reply: (m) => m.type === 'VIETTAT_SAVE' ? { ok: true, data: { mode: 'proposed' } } : null }); E.type('\\'); E.md(E.btns()[1]); await sleep(10);
  ok(/gửi admin duyệt/.test(E.ed().querySelector('[data-r="note"]').textContent), 'mục chung: ghi chú "gửi admin duyệt"');
  E.ed().querySelector('textarea').value = 'Mẫu chung B (sửa)'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(30);
  const sv2 = E.msgs.find((m) => m.type === 'VIETTAT_SAVE');
  ok(sv2.payload.scope === 'team' && sv2.payload.id === 'vt_team1' && sv2.payload.updatedAt === 222 && /Đã gửi đề xuất/.test(E.sr().querySelector('.t').textContent), 'mục chung → payload scope team + báo "Đã gửi đề xuất"');
  // ---- admin đã đăng nhập: ghi chú đổi
  E = await boot({ admin: true }); E.type('\\'); E.md(E.btns()[1]); await sleep(20);
  ok(/áp dụng ngay/.test(E.ed().querySelector('[data-r="note"]').textContent), 'admin đã đăng nhập extension: ghi chú "áp dụng ngay"');
  // ---- mẫu tin CRM (fromTpl) coi là chung
  E = await boot(); E.type('\\'); E.md(E.btns()[2]); E.ed().querySelector('textarea').value = 'Mẫu CRM sửa'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(20);
  const sv3 = E.msgs.find((m) => m.type === 'VIETTAT_SAVE'); ok(sv3.payload.fromTpl === true && sv3.payload.id === 'tpl_7', 'mẫu tin CRM (tpl_) gửi kèm fromTpl');
  // ---- DÍNH TỪ CẤM
  const BAN = '⚠️ Từ cấm “tài lộc” không được phép sử dụng nhé! (nội dung 2) Gợi ý thay: tài lộc → may mắn';
  E = await boot({ reply: (m) => m.type === 'VIETTAT_SAVE' ? { ok: false, error: BAN } : null }); E.type('\\'); E.md(E.btns()[0]);
  tas = () => [...E.ed().querySelectorAll('textarea')]; tas()[1].value = 'Hút tài lộc'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(30);
  ok(E.vis() && /Từ cấm/.test(E.ed().querySelector('[data-r="err"]').textContent) && /may mắn/.test(E.ed().querySelector('[data-r="err"]').textContent), 'dính từ cấm → hộp sửa KHÔNG đóng, hiện từ cấm + gợi ý thay');
  ok(tas()[1].classList.contains('bad') && !tas()[0].classList.contains('bad') && tas()[1].value === 'Hút tài lộc', 'tô đỏ đúng ô "nội dung 2", chữ đang gõ còn nguyên');
  ok(!E.ed().querySelector('[data-a="ok"]').disabled && !E.sr().querySelector('.t').textContent.includes('Đã lưu') && !E.msgs.some((m) => m.type === 'GET_VIETTAT' && E.msgs.indexOf(m) > 0 && false), 'nút Lưu bật lại để sửa tiếp, KHÔNG báo "Đã lưu"');
  // ---- Esc + Hủy
  E.ed().querySelector('textarea').dispatchEvent(new E.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true })); ok(!E.vis(), 'Esc đóng hộp sửa');
  E = await boot(); E.type('\\'); E.md(E.btns()[0]); E.click(E.ed().querySelector('[data-a="x"]')); ok(!E.vis(), 'Hủy đóng hộp sửa');
  // ---- background: handleSaveVietTat
  async function run(p, o) {
    o = o || {}; const posts = [];
    const f = new Function('chrome', '_apprGet_', '_postGas_', bgSrc + '\nreturn handleSaveVietTat;');
    const h = f({ storage: { sync: { get: async () => ({ csName: o.by === undefined ? 'Lan' : o.by }) } } }, async () => (o.admin ? { token: 'TKN' } : null), async (b) => { posts.push(b); if (o.fail && o.fail(b)) throw new Error(o.fail(b)); return { ok: true, id: 'vp_1' }; });
    let r = null, err = null; try { r = await h(p); } catch (e) { err = String(e.message); } return { r, err, posts };
  }
  let q = await run({ id: 'vt_me1', abbr: 'riengA', options: ['x'], scope: 'me', images: [{ id: 'I' }], audios: [{ id: 'A' }] });
  ok(q.r && q.r.mode === 'saved' && q.posts.length === 1 && q.posts[0].action === 'saveVietTat' && q.posts[0].by === 'Lan' && q.posts[0].snippet.scope === 'me' && q.posts[0].snippet.images.length === 1 && q.posts[0].snippet.audios.length === 1 && !q.posts[0].token, 'background: mục riêng → saveVietTat (by=tên CS, kèm ảnh/ghi âm, KHÔNG token)');
  q = await run({ id: 'vt_team1', abbr: 'chungB', options: ['x'], scope: 'team', updatedAt: 222 });
  ok(q.r.mode === 'proposed' && q.posts.length === 1 && q.posts[0].action === 'vietTatPropose' && q.posts[0].targetId === 'vt_team1' && q.posts[0].by === 'Lan' && !q.posts[0].token && q.posts[0].baseUpdatedAt === '222' && !q.r.note, 'background: mục chung (sale thường) → CHỈ vietTatPropose, không token, không thử duyệt');
  q = await run({ id: 'tpl_7', abbr: 'tplC', options: ['x'], scope: 'team', fromTpl: true }, { admin: true });
  ok(q.r.mode === 'saved' && q.posts.map((x) => x.action).join() === 'vietTatPropose,vietTatDecide' && q.posts[0].token === 'TKN' && q.posts[1].token === 'TKN' && q.posts[1].decision === 'approve' && q.posts[1].id === 'vp_1', 'background: admin đã đăng nhập → đề xuất rồi DUYỆT NGAY (có token)');
  q = await run({ id: 'vt_team1', abbr: 'chungB', options: ['x'], scope: 'team' }, { admin: true, fail: (b) => b.action === 'vietTatDecide' ? 'Chỉ admin mới duyệt' : '' });
  ok(q.r.mode === 'proposed' && /chưa tự duyệt/.test(q.r.note), 'background: duyệt thất bại (token hết hạn) → vẫn báo đã gửi đề xuất + lý do');
  q = await run({ id: 'vt_team1', abbr: 'chungB', options: ['hút tài lộc'], scope: 'team' }, { admin: true, fail: (b) => b.action === 'vietTatPropose' ? '⚠️ Từ cấm “tài lộc” không được phép sử dụng nhé!' : '' });
  ok(/Từ cấm/.test(q.err) && q.posts.length === 1, 'background: dính từ cấm → báo lỗi nguyên văn, KHÔNG gọi duyệt');
  q = await run({ id: 'vt_me1', abbr: 'a', options: ['x'], scope: 'me' }, { by: '' }); ok(/Tên CS/.test(q.err) && q.posts.length === 0, 'background: chưa nhập Tên CS → báo, không gọi server');
  q = await run({ id: 'vt_team1', abbr: 'a', options: ['x'], scope: 'team' }, { by: '' }); ok(/Tên CS/.test(q.err), 'background: mục chung + chưa có tên + chưa đăng nhập admin → báo');
  q = await run({ id: 'vt_me1', abbr: 'a', options: ['  '], scope: 'me' }); ok(/để trống/.test(q.err) && q.posts.length === 0, 'background: nội dung rỗng → báo, không gọi server');
  ok(/\.e \.ba\{[^}]*position:sticky;bottom:-16px/.test(code) && /\.e\{position:fixed;inset:0;z-index:2147483647/.test(code), 'hộp sửa: dải Hủy/Lưu dính đáy (mẫu nhiều Nội dung không đẩy nút Lưu khuất) + nổi trên cùng');
  console.log(bad ? '\nCÓ ' + bad + ' LỖI' : '\nALL VIETTAT EXT EDIT TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
