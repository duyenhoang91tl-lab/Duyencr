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
  o = o || {}; const DATA = o.snips || SN;
  const dom = new JSDOM('<!doctype html><body><textarea id="t"></textarea></body>', { runScripts: 'outside-only', url: 'https://pancake.vn/x', pretendToBeVisual: true });
  const w = dom.window, msgs = [], store = { local: { vtData: DATA, vtOn: true, vtAt: Date.now(), vtBy: 'Lan' }, sync: { csName: 'Lan' } };
  w.CSS = w.CSS || { escape: (s) => String(s) };
  const area = (k) => ({ get: (keys, cb) => { const r = {}; if (typeof keys === 'string') keys = [keys]; if (Array.isArray(keys)) keys.forEach((x) => { if (x in store[k]) r[x] = store[k][x]; }); else Object.keys(keys).forEach((x) => { r[x] = x in store[k] ? store[k][x] : keys[x]; }); cb(r); }, set: (v, cb) => { Object.assign(store[k], v); cb && cb(); } });
  w.chrome = { storage: { local: area('local'), sync: area('sync'), onChanged: { addListener() {} } },
    runtime: { sendMessage: (m, cb) => { msgs.push(m); setTimeout(() => cb((o.reply && o.reply(m)) || (m.type === 'APPROVER_STATUS' ? { ok: true, data: { loggedIn: !!o.admin } } : m.type === 'GET_VIETTAT' ? { ok: true, data: { snippets: DATA } } : { ok: true, data: { mode: 'saved' } })), 0); } } };
  w.eval(code); await sleep(30);
  const ta = w.document.getElementById('t');
  const sr = () => { const h = w.document.getElementById('pk-viettat-host'); return h && h.shadowRoot; };
  const type = (txt) => { ta.focus(); ta.value = txt; ta.setSelectionRange(txt.length, txt.length); ta.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' })); };
  const md = (el) => el.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }));
  const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
  return { w, msgs, ta, sr, type, md, click, store, ed: () => sr().querySelector('.e'), vis: () => sr() && sr().querySelector('.e').style.display === 'flex', tableVis: () => sr() && sr().querySelector('.q').style.display === 'flex', btns: () => [...sr().querySelectorAll('.q [data-ed]')] };
}
const fnSrc = (name) => { const i = bg.indexOf('async function ' + name); let d = 0, k = bg.indexOf('{', i); for (let m = k; m < bg.length; m++) { if (bg[m] === '{') d++; else if (bg[m] === '}' && --d === 0) return bg.slice(i, m + 1); } };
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
  ok(E.ed().querySelector('[data-a="ok"]').textContent === 'Lưu cho riêng tôi' && E.ed().querySelector('[data-a="team"]').textContent === 'Lưu riêng + gửi admin duyệt', 'mục chung: 2 nút "Lưu cho riêng tôi" (chính) + "Lưu riêng + gửi admin duyệt"');
  E.ed().querySelector('textarea').value = 'Mẫu chung B (sửa)'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(30);
  const sv2 = E.msgs.find((m) => m.type === 'VIETTAT_SAVE');
  ok(sv2.payload.scope === 'team' && sv2.payload.id === 'vt_team1' && sv2.payload.updatedAt === 222 && sv2.payload.as === 'me', 'mục chung + "Lưu cho riêng tôi" → payload scope team, as=me (chỉ bản riêng, KHÔNG đề xuất)');
  E = await boot({ reply: (m) => m.type === 'VIETTAT_SAVE' ? { ok: true, data: { mode: 'saved-me-proposed' } } : null }); E.type('\\'); E.md(E.btns()[1]); await sleep(10);
  E.ed().querySelector('textarea').value = 'Mẫu chung B (sửa 2)'; E.click(E.ed().querySelector('[data-a="team"]')); await sleep(30);
  const sv2b = E.msgs.find((m) => m.type === 'VIETTAT_SAVE');
  ok(sv2b.payload.as === 'both' && /gửi admin duyệt/.test(E.sr().querySelector('.t').textContent) && /bản riêng/.test(E.sr().querySelector('.t').textContent), 'nút "Lưu riêng + gửi admin duyệt" → as=both + toast báo cả 2 việc');
  // ---- admin đã đăng nhập: ghi chú đổi
  E = await boot({ admin: true }); E.type('\\'); E.md(E.btns()[1]); await sleep(20);
  ok(/áp dụng ngay/.test(E.ed().querySelector('[data-r="note"]').textContent) && E.ed().querySelector('[data-a="team"]').textContent === 'Áp dụng cho cả team', 'admin đã đăng nhập extension: ghi chú "áp dụng ngay" + nút "Áp dụng cho cả team"');
  E.ed().querySelector('textarea').value = 'Admin sửa chung'; E.click(E.ed().querySelector('[data-a="team"]')); await sleep(30);
  ok(E.msgs.find((m) => m.type === 'VIETTAT_SAVE').payload.as === 'team', 'admin bấm "Áp dụng cho cả team" → as=team (background sẽ duyệt ngay)');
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
  // ======== 2026-12-09: THƯ MỤC / CHỦ ĐỀ CÁ NHÂN + BẢN RIÊNG ========
  const SN2 = [
    { id: 'vt_me1', abbr: 'riengA', keyword: '', options: ['Chào A'], scope: 'me', nhom: 'Túi tiền/Cổ', images: [], audios: [], updatedAt: 1 },
    { id: 'vt_team1', abbr: 'chungB', keyword: 'kb', options: ['Mẫu chung B'], scope: 'team', nhom: 'Lắc kim/Vàng', images: [{ id: 'IMG0123456789ABCDEF', name: 'a.jpg' }], audios: [], updatedAt: 222 },
    { id: 'vt_cp1', abbr: 'chungC', keyword: '', options: ['Bản riêng C'], scope: 'me', baseId: 'vt_team9', nhom: 'Nhẫn', images: [], audios: [], updatedAt: 5 },
    { id: 'tpl_7', abbr: 'tplC', keyword: '', options: ['Mẫu tin CRM C'], scope: 'team', fromTpl: true, tplId: '7', nhom: 'Mẫu tin/Nhẫn', updatedAt: 333 }];
  E = await boot({ snips: SN2 }); E.type('\\'); E.md(E.btns()[1]); await sleep(10);
  const fdi = () => E.ed().querySelector('input.fd');
  ok(fdi() && fdi().value === 'Lắc kim/Vàng' && /Thư mục \/ chủ đề/.test(E.ed().textContent), 'hộp sửa có ô "Thư mục / chủ đề" điền sẵn thư mục hiện tại');
  const dl = [...E.ed().querySelectorAll('datalist option')].map((o) => o.value);
  ok(dl.includes('Túi tiền') && dl.includes('Túi tiền/Cổ') && dl.includes('Lắc kim') && dl.includes('Lắc kim/Vàng') && dl.includes('Mẫu tin/Nhẫn') && dl.includes('Mẫu tin'), 'gợi ý thư mục: có cả thư mục cha (Túi tiền) lẫn con (Túi tiền/Cổ), mẫu tin CRM');
  // chỉ đổi thư mục (chữ giữ nguyên) vẫn tính là có thay đổi → lưu bản riêng với nhom mới
  fdi().value = '  Túi tiền \\ Cổ  >  Mới  >  Thừa '; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(30);
  let sv4 = E.msgs.find((m) => m.type === 'VIETTAT_SAVE');
  ok(sv4 && sv4.payload.as === 'me' && sv4.payload.id === 'vt_team1' && sv4.payload.nhom === 'Túi tiền/Cổ/Mới' && sv4.payload.options[0] === 'Mẫu chung B', 'chỉ đổi thư mục: gửi as=me + thư mục đã chuẩn hoá (tối đa 3 cấp, tách / \\ >), chữ giữ nguyên');
  // tạo thư mục MỚI + mục riêng sửa tại chỗ
  E = await boot({ snips: SN2 }); E.type('\\'); E.md(E.btns()[0]); await sleep(10);
  ok(!E.ed().querySelector('[data-a="team"]') && !E.ed().querySelector('[data-a="revert"]') && E.ed().querySelector('[data-a="ok"]').textContent === 'Lưu', 'mục riêng thường: chỉ Hủy/Lưu (không có nút đề xuất, không có "dùng lại bản chung")');
  fdi().value = 'Thư mục mới/Chủ đề mới'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(30);
  sv4 = E.msgs.find((m) => m.type === 'VIETTAT_SAVE');
  ok(sv4.payload.scope === 'me' && sv4.payload.id === 'vt_me1' && sv4.payload.nhom === 'Thư mục mới/Chủ đề mới', 'mục riêng: tạo thư mục MỚI "Thư mục mới/Chủ đề mới" (lưu tại chỗ)');
  // xoá hết thư mục → ra thư mục gốc
  E = await boot({ snips: SN2 }); E.type('\\'); E.md(E.btns()[0]); await sleep(10); fdi().value = '   '; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(30);
  ok(E.msgs.find((m) => m.type === 'VIETTAT_SAVE').payload.nhom === '', 'để trống ô thư mục → nhom rỗng (ra thư mục gốc)');
  // bản riêng ghi đè: có nút "Dùng lại bản chung" + sao ★ ở bảng
  E = await boot({ snips: SN2 }); E.type('\\');
  ok(E.sr().querySelectorAll('.q .r .mine').length === 1 && /bản riêng của bạn/.test(E.sr().querySelectorAll('.q .r .ab')[2].title), 'bảng: bản riêng ghi đè mẫu chung có dấu ★ + chú thích (chỉ 1 dòng)');
  E.md(E.btns()[2]); await sleep(10);
  ok(E.ed().querySelector('[data-a="revert"]') && /bản riêng/.test(E.ed().querySelector('[data-r="note"]').textContent), 'bản riêng: hiện nút "↩ Dùng lại bản chung" + ghi chú');
  E.click(E.ed().querySelector('[data-a="revert"]')); await sleep(30);
  const dv = E.msgs.find((m) => m.type === 'VIETTAT_DELETE');
  ok(dv && dv.payload.id === 'vt_cp1' && !E.vis() && /dùng lại bản chung/.test(E.sr().querySelector('.t').textContent) && E.msgs.some((m) => m.type === 'GET_VIETTAT'), 'bấm "Dùng lại bản chung" → VIETTAT_DELETE đúng id, đóng hộp, nạp lại danh sách, báo toast');
  // bản chung sale thường: kiểm tra nút 'team'/'ok' không bị nhầm cho mẫu tin CRM
  E = await boot({ snips: SN2 }); E.type('\\'); E.md(E.btns()[3]); await sleep(10); fdi().value = 'Mẫu tin/Nhẫn vàng'; E.click(E.ed().querySelector('[data-a="team"]')); await sleep(30);
  sv4 = E.msgs.find((m) => m.type === 'VIETTAT_SAVE'); ok(sv4.payload.as === 'both' && sv4.payload.fromTpl === true && sv4.payload.nhom === 'Mẫu tin/Nhẫn vàng', 'mẫu tin CRM (tpl_): gửi as=both + fromTpl + thư mục mới');
  // ---- background: 3 chế độ cho mục CHUNG
  async function run2(p, o) {
    o = o || {}; const posts = [];
    const f = new Function('chrome', '_apprGet_', '_postGas_', bgSrc + '\nreturn handleSaveVietTat;');
    const h = f({ storage: { sync: { get: async () => ({ csName: o.by === undefined ? 'Lan' : o.by }) } } }, async () => (o.admin ? { token: 'TKN' } : null), async (b) => { posts.push(b); if (o.fail && o.fail(b)) throw new Error(o.fail(b)); return { ok: true, id: 'vp_1' }; });
    let r = null, err = null; try { r = await h(p); } catch (e) { err = String(e.message); } return { r, err, posts };
  }
  const TEAM = { id: 'vt_team1', abbr: 'chungB', keyword: 'kb', options: ['x'], scope: 'team', nhom: 'Túi tiền/Cổ', updatedAt: 222, images: [{ id: 'I' }], audios: [{ id: 'A' }] };
  let q2 = await run2({ ...TEAM, as: 'me' });
  ok(q2.r.mode === 'saved-me' && q2.posts.length === 1 && q2.posts[0].action === 'saveVietTat' && q2.posts[0].by === 'Lan' && q2.posts[0].snippet.scope === 'me' && q2.posts[0].snippet.baseId === 'vt_team1' && q2.posts[0].snippet.id === '' && q2.posts[0].snippet.nhom === 'Túi tiền/Cổ' && q2.posts[0].snippet.images.length === 1 && q2.posts[0].snippet.audios.length === 1 && !q2.posts[0].token, 'background as=me: CHỈ saveVietTat bản riêng (scope me, baseId = mục chung gốc, id rỗng, kèm ảnh/ghi âm, KHÔNG token, KHÔNG đề xuất)');
  q2 = await run2({ ...TEAM, as: 'me' }, { admin: true });
  ok(q2.r.mode === 'saved-me' && q2.posts.length === 1 && !q2.posts[0].token, 'background as=me cả với admin đã đăng nhập: vẫn chỉ bản riêng, không duyệt');
  q2 = await run2({ ...TEAM, as: 'both' });
  ok(q2.r.mode === 'saved-me-proposed' && q2.posts.map((x) => x.action).join() === 'saveVietTat,vietTatPropose' && q2.posts[1].targetId === 'vt_team1' && q2.posts[1].nhom === 'Túi tiền/Cổ' && !q2.posts[1].token && q2.posts[1].baseUpdatedAt === '222', 'background as=both: bản riêng RỒI đề xuất (kèm nhom, không token, không duyệt)');
  q2 = await run2({ ...TEAM, as: 'both' }, { admin: true });
  ok(q2.posts.map((x) => x.action).join() === 'saveVietTat,vietTatPropose' && !q2.posts[1].token, 'background as=both: không bao giờ tự duyệt dù admin đã đăng nhập (admin muốn áp dụng thì chọn "Áp dụng cho cả team")');
  q2 = await run2({ ...TEAM, as: 'both' }, { fail: (b) => b.action === 'vietTatPropose' ? 'Bạn đang có 20 đề xuất chờ duyệt' : '' });
  ok(q2.r.mode === 'saved-me' && /chưa gửi được đề xuất/.test(q2.r.note) && /20 đề xuất/.test(q2.r.note), 'background as=both: đề xuất lỗi → bản riêng VẪN lưu, báo lý do (không mất bản riêng)');
  q2 = await run2({ ...TEAM, as: 'both', options: ['hút tài lộc'] }, { fail: (b) => b.action === 'saveVietTat' ? '⚠️ Từ cấm “tài lộc” không được phép sử dụng nhé!' : '' });
  ok(/Từ cấm/.test(q2.err) && q2.posts.length === 1, 'background: dính từ cấm ở bản riêng → báo nguyên văn, KHÔNG gửi đề xuất');
  q2 = await run2({ ...TEAM, as: 'team', nhom: 'Túi tiền/Cổ' }, { admin: true });
  ok(q2.r.mode === 'saved' && q2.posts.map((x) => x.action).join() === 'vietTatPropose,vietTatDecide' && q2.posts[0].nhom === 'Túi tiền/Cổ' && q2.posts[0].token === 'TKN', 'background as=team (admin): đề xuất kèm nhom rồi duyệt ngay');
  q2 = await run2({ ...TEAM }, {});
  ok(q2.r.mode === 'proposed' && q2.posts.length === 1 && q2.posts[0].action === 'vietTatPropose', 'background không có as (bản cũ/đường dẫn cũ): như trước — chỉ đề xuất');
  q2 = await run2({ ...TEAM, as: 'me' }, { by: '' }); ok(/Tên CS/.test(q2.err) && q2.posts.length === 0, 'background as=me chưa nhập Tên CS → báo, không gọi server');
  q2 = await run2({ id: 'vt_me1', abbr: 'a', options: ['x'], scope: 'me', nhom: 'Thư mục mới' }); ok(q2.posts[0].snippet.nhom === 'Thư mục mới' && q2.posts[0].snippet.id === 'vt_me1', 'background mục riêng: gửi nhom mới, sửa tại chỗ (id giữ)');
  // ---- background: VIETTAT_DELETE
  async function runDel(p, o) {
    o = o || {}; const posts = [];
    const f = new Function('chrome', '_postGas_', fnSrc('handleDeleteVietTat') + '\nreturn handleDeleteVietTat;');
    const h = f({ storage: { sync: { get: async () => ({ csName: o.by === undefined ? 'Lan' : o.by }) } } }, async (b) => { posts.push(b); return { ok: true }; });
    let r = null, err = null; try { r = await h(p); } catch (e) { err = String(e.message); } return { r, err, posts };
  }
  let dq = await runDel({ id: 'vt_cp1' }); ok(dq.r.mode === 'deleted' && dq.posts[0].action === 'deleteVietTat' && dq.posts[0].id === 'vt_cp1' && dq.posts[0].by === 'Lan' && !dq.posts[0].token, 'background xoá bản riêng: deleteVietTat theo tên CS, không token');
  dq = await runDel({ id: 'tpl_7' }); ok(/bản riêng/.test(dq.err) && !dq.posts.length, 'background xoá: chỉ nhận id vt_ (không xoá mẫu tin CRM)');
  dq = await runDel({ id: 'vt_cp1' }, { by: '' }); ok(/Tên CS/.test(dq.err) && !dq.posts.length, 'background xoá: chưa nhập Tên CS → báo');
  ok(/VIETTAT_DELETE/.test(bg) && /handleDeleteVietTat/.test(bg), 'background đăng ký message VIETTAT_DELETE');
  // ======== ĐỔI TÊN CẢ THƯ MỤC (bản riêng) ========
  const SN3 = [
    { id: 'vt_a', abbr: 'a1', options: ['A1'], scope: 'me', nhom: 'Túi tiền', images: [], audios: [], updatedAt: 1 },
    { id: 'vt_b', abbr: 'b1', options: ['B1'], scope: 'team', nhom: 'Túi tiền/Cổ', images: [{ id: 'IMG0123456789ABCDEF', name: 'a.jpg' }], audios: [], updatedAt: 2 },
    { id: 'tpl_9', abbr: 'c1', options: ['C1'], scope: 'team', fromTpl: true, nhom: 'Túi tiền', images: [], audios: [], updatedAt: 3 },
    { id: 'vt_d', abbr: 'd1', options: ['D1'], scope: 'team', nhom: 'Túi tiền xách', images: [], audios: [], updatedAt: 4 },
    { id: 'vt_e', abbr: 'e1', options: ['E1'], scope: 'team', nhom: 'Lắc', images: [], audios: [], updatedAt: 5 }];
  E = await boot({ snips: SN3 }); E.type('\\');
  const fchip = (v) => E.sr().querySelector('.q [data-f="folder"][data-v="' + v + '"]'), rn = () => E.sr().querySelector('.q [data-f="rename"]');
  ok(rn() && rn().style.display === 'none', 'nút "✏️ Đổi tên" ẩn khi chưa chọn thư mục');
  E.md(fchip('Túi tiền')); ok(rn().style.display !== 'none', 'chọn chip thư mục → hiện nút "✏️ Đổi tên"');
  E.w.prompt = () => 'Ví  >  Mới'; E.msgs.length = 0; E.md(rn()); await sleep(80);
  const sv5 = E.msgs.filter((m) => m.type === 'VIETTAT_SAVE').map((m) => m.payload);
  ok(sv5.length === 3 && sv5.map((x) => x.id).sort().join() === 'tpl_9,vt_a,vt_b', 'đổi tên: chỉ 3 mẫu thuộc "Túi tiền" + thư mục con (KHÔNG đụng "Túi tiền xách" / "Lắc")');
  ok(sv5.every((x) => x.as === 'me') && sv5.find((x) => x.id === 'vt_a').nhom === 'Ví/Mới' && sv5.find((x) => x.id === 'vt_b').nhom === 'Ví/Mới/Cổ' && sv5.find((x) => x.id === 'tpl_9').fromTpl === true, 'thư mục con giữ phần đuôi (Ví/Mới/Cổ), mọi lệnh as=me (mẫu chung → bản riêng, KHÔNG đề xuất), mẫu tin CRM giữ fromTpl');
  ok(sv5.find((x) => x.id === 'vt_b').images.length === 1 && sv5.find((x) => x.id === 'vt_b').options[0] === 'B1', 'chữ + ảnh giữ nguyên khi đổi tên');
  ok(!E.msgs.some((m) => m.type === 'VIETTAT_SAVE' && m.payload.as === 'team' || m.type === 'VIETTAT_DELETE') && /Đã đổi tên thư mục thành "Ví\/Mới" \(3 mẫu/.test(E.sr().querySelector('.t').textContent) && E.msgs.some((m) => m.type === 'GET_VIETTAT'), 'không gửi đề xuất/xoá; báo xong + nạp lại danh sách');
  E = await boot({ snips: SN3 }); E.type('\\'); E.md(E.sr().querySelector('.q [data-f="folder"][data-v="Túi tiền"]')); E.w.prompt = () => null; E.msgs.length = 0; E.md(E.sr().querySelector('.q [data-f="rename"]')); await sleep(30);
  ok(!E.msgs.some((m) => m.type === 'VIETTAT_SAVE'), 'bấm Huỷ ở hộp nhập tên → không gửi gì');
  E = await boot({ snips: SN3 }); E.type('\\'); E.md(E.sr().querySelector('.q [data-f="folder"][data-v="Túi tiền"]')); E.w.prompt = () => 'Túi tiền'; E.msgs.length = 0; E.md(E.sr().querySelector('.q [data-f="rename"]')); await sleep(30);
  ok(!E.msgs.some((m) => m.type === 'VIETTAT_SAVE'), 'tên không đổi → không gửi gì');
  E = await boot({ snips: SN3, reply: (m) => m.type === 'VIETTAT_SAVE' && m.payload.id === 'vt_b' ? { ok: false, error: '⚠️ Từ cấm “x”' } : null }); E.type('\\'); E.md(E.sr().querySelector('.q [data-f="folder"][data-v="Túi tiền"]')); E.w.prompt = () => 'Ví'; E.md(E.sr().querySelector('.q [data-f="rename"]')); await sleep(80);
  ok(/Đổi được 2\/3 mẫu/.test(E.sr().querySelector('.t').textContent), 'một mẫu lỗi (từ cấm) → vẫn đổi các mẫu khác, báo 2/3 + lý do');
  // admin đã đăng nhập: hỏi đổi cho cả team
  E = await boot({ snips: SN3, admin: true }); E.type('\\'); E.md(E.sr().querySelector('.q [data-f="folder"][data-v="Túi tiền"]')); E.w.prompt = () => 'Ví'; E.w.confirm = () => true; E.msgs.length = 0; E.md(E.sr().querySelector('.q [data-f="rename"]')); await sleep(80);
  const sv6 = E.msgs.filter((m) => m.type === 'VIETTAT_SAVE').map((m) => m.payload);
  ok(sv6.length === 3 && sv6.every((x) => x.as === 'team') && /CẢ TEAM/.test(E.sr().querySelector('.t').textContent), 'admin chọn OK → mọi lệnh as=team (áp dụng cho cả team) + toast ghi rõ');
  E = await boot({ snips: SN3, admin: true }); E.type('\\'); E.md(E.sr().querySelector('.q [data-f="folder"][data-v="Túi tiền"]')); E.w.prompt = () => 'Ví'; E.w.confirm = () => false; E.msgs.length = 0; E.md(E.sr().querySelector('.q [data-f="rename"]')); await sleep(80);
  ok(E.msgs.filter((m) => m.type === 'VIETTAT_SAVE').every((x) => x.payload.as === 'me') && /bản riêng/.test(E.sr().querySelector('.t').textContent), 'admin chọn Hủy → chỉ bản riêng (as=me)');
  E = await boot({ snips: SN3 }); E.type('\\'); E.md(E.sr().querySelector('.q [data-f="folder"][data-v="Túi tiền"]')); E.w.prompt = () => 'Ví'; let asked = 0; E.w.confirm = () => { asked++; return true; }; E.md(E.sr().querySelector('.q [data-f="rename"]')); await sleep(80);
  ok(asked === 0, 'sale thường (chưa đăng nhập admin): KHÔNG bao giờ hỏi đổi cho cả team');
  const BIG = Array.from({ length: 61 }, (_, i) => ({ id: 'vt_' + i, abbr: 'x' + i, options: ['x'], scope: 'me', nhom: 'Lớn', images: [], audios: [], updatedAt: 1 }));
  E = await boot({ snips: BIG }); E.type('\\'); E.md(E.sr().querySelector('.q [data-f="folder"][data-v="Lớn"]')); E.w.prompt = () => 'Nhỏ'; E.msgs.length = 0; E.md(E.sr().querySelector('.q [data-f="rename"]')); await sleep(30);
  ok(!E.msgs.some((m) => m.type === 'VIETTAT_SAVE') && /quá nhiều/.test(E.sr().querySelector('.t').textContent), 'thư mục > 60 mẫu: từ chối, bảo đổi theo thư mục con (không dội GAS)');
  ok(/\.e \.ba\{[^}]*position:sticky;bottom:-16px/.test(code) && /\.e\{position:fixed;inset:0;z-index:2147483647/.test(code), 'hộp sửa: dải Hủy/Lưu dính đáy (mẫu nhiều Nội dung không đẩy nút Lưu khuất) + nổi trên cùng');
  console.log(bad ? '\nCÓ ' + bad + ' LỖI' : '\nALL VIETTAT EXT EDIT TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
