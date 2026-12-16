#!/usr/bin/env node
// Test (2026-12-15): NÚT "➕ Thêm viết tắt" ở bảng `\` (extension-pancake/pancake-viettat.js) → tạo viết tắt RIÊNG, gửi VIETTAT_SAVE id rỗng; + handleSaveVietTat (pancake-background.js) đưa đúng sang saveVietTat. Chạy NGUYÊN file thật. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..', 'extension-pancake');
const code = fs.readFileSync(path.join(root, 'pancake-viettat.js'), 'utf8'), bg = fs.readFileSync(path.join(root, 'pancake-background.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SN = [
  { id: 'vt_me1', abbr: 'riengA', keyword: 'k1', options: ['Chào {tên} ạ'], scope: 'me', nhom: 'TC/Chào', images: [], audios: [], updatedAt: 111 },
  { id: 'vt_team1', abbr: 'chungB', keyword: '', options: ['Mẫu chung B'], scope: 'team', nhom: 'TC/Chào', updatedAt: 222 }];
async function boot(o) {
  o = o || {}; const DATA = o.snips || SN;
  const dom = new JSDOM('<!doctype html><body><textarea id="t"></textarea></body>', { runScripts: 'outside-only', url: 'https://pancake.vn/x', pretendToBeVisual: true });
  const w = dom.window, msgs = [], store = { local: { vtData: DATA, vtOn: true, vtAt: Date.now(), vtBy: 'Lan' }, sync: { csName: 'Lan' } };
  w.CSS = w.CSS || { escape: (s) => String(s) };
  const area = (k) => ({ get: (keys, cb) => { const r = {}; if (typeof keys === 'string') keys = [keys]; if (Array.isArray(keys)) keys.forEach((x) => { if (x in store[k]) r[x] = store[k][x]; }); else Object.keys(keys).forEach((x) => { r[x] = x in store[k] ? store[k][x] : keys[x]; }); cb(r); }, set: (v, cb) => { Object.assign(store[k], v); cb && cb(); } });
  w.chrome = { storage: { local: area('local'), sync: area('sync'), onChanged: { addListener() {} } },
    runtime: { sendMessage: (m, cb) => { msgs.push(m); setTimeout(() => cb((o.reply && o.reply(m)) || (m.type === 'GET_VIETTAT' ? { ok: true, data: { snippets: DATA } } : { ok: true, data: { mode: 'saved' } })), 0); } } };
  w.eval(code); await sleep(30);
  const ta = w.document.getElementById('t');
  const sr = () => { const h = w.document.getElementById('pk-viettat-host'); return h && h.shadowRoot; };
  const type = (txt) => { ta.focus(); ta.value = txt; ta.setSelectionRange(txt.length, txt.length); ta.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' })); };
  const md = (el) => el.dispatchEvent(new w.MouseEvent('mousedown', { bubbles: true, cancelable: true, composed: true }));
  const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true, composed: true }));
  return { w, msgs, ta, sr, type, md, click, ed: () => sr().querySelector('.e'), vis: () => sr() && sr().querySelector('.e').style.display === 'flex', tableVis: () => sr() && sr().querySelector('.q').style.display === 'flex',
    newBtn: () => sr().querySelector('.q [data-new]'), f: (r) => sr().querySelector('.e [data-r="' + r + '"]'), saves: () => msgs.filter((m) => m.type === 'VIETTAT_SAVE') };
}
const bgSrc = (() => { const i = bg.indexOf('async function handleSaveVietTat'); let d = 0, k = bg.indexOf('{', i); for (let m = k; m < bg.length; m++) { if (bg[m] === '{') d++; else if (bg[m] === '}' && --d === 0) return bg.slice(i, m + 1); } })();
(async () => {
  // ---- mở hộp từ bảng \
  let E = await boot(); E.type('\\');
  ok(E.tableVis() && E.newBtn() && /Thêm viết tắt/.test(E.newBtn().textContent), 'gõ \\ → bảng có nút ➕ Thêm viết tắt');
  E.md(E.newBtn());
  ok(E.vis() && !E.tableVis() && /Thêm viết tắt mới/.test(E.ed().querySelector('h3').textContent), 'bấm ➕ → mở hộp tạo mới, bảng tự đóng');
  ok(E.f('abbr').value === '' && E.ed().querySelectorAll('textarea').length === 1, 'gõ \\ trơn → ô viết tắt trống, 1 ô nội dung');
  // ---- kiểm tra đầu vào (không gửi server)
  const save = () => E.click(E.ed().querySelector('[data-a="ok"]'));
  const errTxt = () => E.f('err').textContent;
  save(); ok(/Nhập ký tự viết tắt/.test(errTxt()) && !E.saves().length, 'để trống viết tắt → báo lỗi, không gửi');
  E.f('abbr').value = 'chào bạn'; save(); ok(/1 từ/.test(errTxt()) && !E.saves().length, 'viết tắt có khoảng trắng → báo lỗi');
  E.f('abbr').value = '\\abc'; save(); ok(/phím gọi bảng/.test(errTxt()) && !E.saves().length, 'viết tắt bắt đầu bằng phím \\ → báo lỗi');
  E.f('abbr').value = 'RiengA'; save(); ok(/đã có viết tắt/.test(errTxt()) && !E.saves().length, 'trùng viết tắt RIÊNG đã có (không phân biệt hoa/thường) → báo lỗi, không tạo trùng');
  E.f('abbr').value = 'moi1'; E.ed().querySelector('textarea').value = '   '; save(); ok(/không được để trống/.test(errTxt()) && !E.saves().length, 'nội dung trống → báo lỗi');
  // ---- trùng với mẫu CHUNG thì vẫn cho tạo (bản riêng của mình)
  E.f('abbr').value = 'chungB'; E.ed().querySelector('textarea').value = 'Bản riêng cạnh mẫu chung'; save(); await sleep(30);
  ok(E.saves().length === 1 && E.saves()[0].payload.abbr === 'chungB', 'trùng viết tắt với mẫu CHUNG vẫn tạo được (chỉ chặn trùng mẫu riêng)');
  // ---- tạo thành công, nhiều nội dung + từ khoá + thư mục
  E = await boot(); E.type('\\'); E.md(E.newBtn());
  E.f('abbr').value = ' 1TCmoi '; E.ed().querySelector('textarea').value = 'Chào {tên} ạ  \n';
  E.click(E.ed().querySelector('[data-a="more"]'));
  const tas = () => [...E.ed().querySelectorAll('textarea')];
  ok(tas().length === 2, 'bấm "+ Thêm nội dung nữa" → thêm ô thứ 2');
  tas()[1].value = 'Em tư vấn nhé'; E.f('kw').value = 'chào, hello'; E.f('nhom').value = 'Túi tiền / Cổ';
  save(); await sleep(30);
  const sv = E.saves()[0] && E.saves()[0].payload;
  ok(sv && sv.id === '' && sv.scope === 'me' && sv.as === 'me' && !sv.fromTpl && sv.abbr === '1TCmoi', 'gửi VIETTAT_SAVE: id rỗng (tạo mới), scope me, viết tắt đã trim');
  ok(sv && sv.options.length === 2 && sv.options[0] === 'Chào {tên} ạ' && sv.options[1] === 'Em tư vấn nhé' && sv.keyword === 'chào, hello' && sv.nhom === 'Túi tiền/Cổ', 'nội dung (giữ biến {tên}, bỏ khoảng trắng cuối) + từ khoá + thư mục chuẩn hoá đúng');
  ok(sv && Array.isArray(sv.images) && !sv.images.length && Array.isArray(sv.audios) && !sv.audios.length, 'không kèm ảnh/ghi âm');
  ok(!E.vis() && E.msgs.some((m) => m.type === 'GET_VIETTAT') && /Đã thêm viết tắt "1TCmoi"/.test(E.sr().querySelector('.t').textContent), 'lưu xong: đóng hộp, nạp lại danh sách, báo "Đã thêm"');
  // ---- ô nội dung dừng ở 10
  E = await boot(); E.type('\\'); E.md(E.newBtn()); for (let i = 0; i < 15; i++) E.click(E.ed().querySelector('[data-a="more"]'));
  ok(E.ed().querySelectorAll('textarea').length === 10, 'tối đa 10 ô nội dung (bằng giới hạn server)');
  // ---- điền sẵn chữ đã gõ sau \
  E = await boot(); E.type('\\xinchao'); ok(!E.tableVis(), 'gõ \\xinchao (chưa có mẫu khớp) → bảng không hiện (hành vi cũ giữ nguyên)');
  E = await boot(); E.type('\\riengA'); E.md(E.newBtn()); ok(E.f('abbr').value === '', 'chữ gõ sau \\ ĐÃ trùng hệt 1 mẫu → không điền sẵn');
  E = await boot(); E.type('\\rieng'); E.md(E.newBtn()); ok(E.f('abbr').value === 'rieng', 'chữ gõ sau \\ chưa có mẫu trùng hệt → điền sẵn vào ô viết tắt');
  // ---- server từ chối (từ cấm) → giữ hộp + chữ đang gõ + đánh dấu ô
  E = await boot({ reply: (m) => m.type === 'VIETTAT_SAVE' ? { ok: false, error: '⚠️ Từ cấm “xấu” không được phép sử dụng nhé! (nội dung 2)', code: 'BANNED' } : null });
  E.type('\\'); E.md(E.newBtn()); E.f('abbr').value = 'x1'; E.ed().querySelector('textarea').value = 'ok'; E.click(E.ed().querySelector('[data-a="more"]')); E.ed().querySelectorAll('textarea')[1].value = 'xấu'; save(); await sleep(30);
  ok(E.vis() && /từ cấm/i.test(errTxt()) && E.ed().querySelectorAll('textarea')[1].classList.contains('bad') && E.ed().querySelectorAll('textarea')[1].value === 'xấu' && !E.ed().querySelector('[data-a="ok"]').disabled, 'server từ chối từ cấm → giữ hộp + chữ, đánh dấu đúng ô 2, nút Lưu dùng lại được');
  // ---- ô trống ở giữa: số "nội dung N" của server là theo danh sách đã bỏ ô trống → phải đánh dấu đúng ô thật
  E = await boot({ reply: (m) => m.type === 'VIETTAT_SAVE' ? { ok: false, error: 'Từ cấm “xấu” (nội dung 2)' } : null });
  E.type('\\'); E.md(E.newBtn()); E.f('abbr').value = 'x2'; E.ed().querySelector('textarea').value = 'a';
  E.click(E.ed().querySelector('[data-a="more"]')); E.click(E.ed().querySelector('[data-a="more"]')); E.ed().querySelectorAll('textarea')[2].value = 'xấu'; save(); await sleep(30);
  ok(E.ed().querySelectorAll('textarea')[2].classList.contains('bad') && !E.ed().querySelectorAll('textarea')[1].classList.contains('bad') && E.saves()[0].payload.options.length === 2, 'có ô trống ở giữa: server báo "nội dung 2" → đánh dấu đúng ô thứ 3, chỉ gửi 2 nội dung');
  // ---- trạng thái "không khớp" khi lọc
  E = await boot(); E.type('\\');
  const flt = E.sr().querySelector('.qs'); flt.value = 'zzzzkhongco'; flt.dispatchEvent(new E.w.Event('input', { bubbles: true, composed: true }));
  ok(/Không có viết tắt nào khớp/.test(E.sr().querySelector('.ql').textContent) && E.sr().querySelector('.ql [data-new]'), 'lọc không ra gì → dòng "Không khớp" có link ➕ Thêm viết tắt mới');
  E.md(E.sr().querySelector('.ql [data-new]')); ok(E.vis() && E.f('abbr').value === '', 'bấm link đó → mở hộp (đang lọc thì không điền sẵn)');
  // ---- esc đóng hộp
  E.ed().dispatchEvent(new E.w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true })); ok(!E.vis() && !E.saves().length, 'Esc đóng hộp, không gửi gì');
  // ---- hộp ✏️ SỬA vẫn chạy (không bị đổi selector thư mục)
  E = await boot(); E.type('\\'); E.md(E.sr().querySelector('.q [data-ed]')); E.f('nhom').value = 'Thu/Muc'; E.click(E.ed().querySelector('[data-a="ok"]')); await sleep(30);
  ok(E.saves()[0] && E.saves()[0].payload.id === 'vt_me1' && E.saves()[0].payload.nhom === 'Thu/Muc', 'hộp ✏️ sửa vẫn đọc đúng ô thư mục');
  // ---- background: id rỗng + scope me → saveVietTat tạo mới (không baseId, không đề xuất)
  const calls = []; const f = new Function('chrome', '_postGas_', '_apprGet_', bgSrc + '; return handleSaveVietTat;')({ storage: { sync: { get: async () => ({ csName: 'Lan' }) } } }, async (b) => { calls.push(b); return { ok: true, id: 'vt_new' }; }, async () => null);
  const r = await f({ id: '', abbr: 'a1', keyword: '', nhom: 'X', scope: 'me', fromTpl: false, as: 'me', options: ['n'], images: [], audios: [] });
  ok(r.mode === 'saved' && calls.length === 1 && calls[0].action === 'saveVietTat' && calls[0].snippet.id === '' && calls[0].snippet.scope === 'me' && !calls[0].snippet.baseId && calls[0].by === 'Lan', 'background: tạo mới → 1 lệnh saveVietTat (id rỗng, scope me, không baseId, by = tên CS)');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nTẤT CẢ XANH'); process.exit(bad ? 1 : 0);
})();
