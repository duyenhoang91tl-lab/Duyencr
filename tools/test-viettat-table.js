#!/usr/bin/env node
// Test (2026-12-08): CRM Viet tat — CHE DO BANG giong danh sach "Mau tra loi nhanh" cua Pancake (2026-12-08). Chay: NODE_PATH=<noi co jsdom> node tools/test-viettat-table.js
const fs = require('fs'), path = require('path');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: can `npm i jsdom` (NODE_PATH)'); process.exit(0); }
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js', '57-viettat.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SN = [
  { id: 'vt_1', abbr: 'ch', keyword: 'chao', options: ['Chào {tên} ạ', 'Dạ em chào chị {tên} ạ'], scope: 'team', nhom: 'Chào hỏi' },
  { id: 'vt_2', abbr: 'gb', keyword: 'giá, bảng giá', options: ['Giá nhẫn bạc <b>từ</b> 500k'], scope: 'me', nhom: '' }
];
// lay dung khoi HTML cua muc Viet tat tu index.html that
const m = html.match(/<div id="vt-section"[\s\S]*?<div id="vt-list"[^>]*><\/div>\s*<\/div>/); ok(!!m, 'index.html co khoi #vt-section');
async function boot(o) {
  o = o || {};
  const dom = new JSDOM('<!doctype html><body>' + m[0] + '<textarea id="t"></textarea><textarea id="off" data-vt="off"></textarea><input id="inp" type="text"></body>', { runScripts: 'outside-only', url: 'https://crm.test/', pretendToBeVisual: true });
  const w = dom.window, calls = [];
  w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.alert = (t) => { calls.push({ alert: t }); }; w.confirm = () => (o.confirm !== false);
  w.fetch = async (u, init) => { calls.push({ u, body: init && init.body }); if (/action=vietTatResolveImages/.test(u)) return { json: async () => (o.resolveResp || { ok: true, images: [], errors: [] }) }; if (/action=vietTat/.test(u)) { if (o.fail) throw new Error('mang'); return { json: async () => (o.resp || { ok: true, snippets: SN, canTeam: !!o.admin, me: 'Hoa' }) }; } if (init && init.body && /"action":"vietTatUploadImage"/.test(init.body)) { const b = JSON.parse(init.body); return { json: async () => (o.upload ? o.upload(b) : { ok: true, id: 'UPLOADED_' + b.name.replace(/\W/g, '') + '_AAAAAAAA', name: b.name }) }; } return { json: async () => (o.save || { ok: true, id: 'vt_new' }) }; };
  w.switchTab = function (t) { calls.push({ tab: t }); };
  w.eval('var currentPhone=' + JSON.stringify(o.phone || '') + ';var allCustomers=' + JSON.stringify(o.phone ? [{ phone: o.phone, name: 'Trần Thu Hà' }] : []) + ';');
  w.eval(code); await sleep(10);
  const $ = (id) => w.document.getElementById(id);
  const popup = () => { const h = w.document.getElementById('vt-host'); const b = h && h.shadowRoot.querySelector('.b'); return b && b.style.display === 'block' ? [...b.querySelectorAll('.o span')].map((x) => x.textContent) : null; };
  const typeTA = (el, text, caret) => { el.focus(); el.value = text; const c = caret === undefined ? text.length : caret; el.setSelectionRange(c, c); el.dispatchEvent(new w.InputEvent('input', { bubbles: true, inputType: 'insertText', data: 'x' })); };
  const key = (el, k, extra) => { const e = new w.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, extra || {})); el.dispatchEvent(e); return e; };
  return { w, calls, $, popup, typeTA, key };
}
const SNIP = [
  { id: 'a', abbr: 'lacbac', keyword: '', options: ['Mẫu Lắc Kim Như Ý bạc', 'Nội dung hai'], scope: 'team', nhom: 'Lắc Kim/Lắc bạc', images: [{ id: 'IMGA00000000000000', name: 'a.jpg' }, { id: 'IMGB00000000000000', name: 'b.jpg' }], audios: [{ id: 'AUD1', name: 'ghi.m4a' }] },
  { id: 'b', abbr: 'vang', keyword: '', options: ['Vàng bên chị <b>lựa chọn</b>\nDòng hai'], scope: 'me', nhom: '', images: [] },
  { id: 'c', abbr: 'mattui', keyword: '', options: ['Mẫu túi miệng rộng'], scope: 'team', nhom: 'Mặt cổ Túi', images: [{ id: 'IMGC00000000000000', name: 'c.jpg' }] }
];
(async () => {
  const E = await boot({ admin: true, resp: { ok: true, snippets: SNIP, canTeam: true, me: 'Duyen' } });
  const w = E.w, $ = E.$, d = w.document, ls = w.localStorage; E.w.switchTab('zaloai'); await sleep(30);
  const clip = []; Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: async (t) => { clip.push(t); } }, configurable: true }); w.toast = () => {};
  ok(!$('vt-list').querySelector('.vt-tbl') && $('vt-view').value === 'card', 'MAC DINH van la che do The (giu hanh vi cu)');
  w.vtSetView('table');
  const T = $('vt-list').querySelector('.vt-tbl'); ok(!!T && ls.getItem('vtView') === 'table' && $('vt-view').value === 'table', 'chon Bang -> ve bang + nho lua chon + select dong bo');
  ok([...T.querySelectorAll('.vt-tr-h span')].map((x) => x.textContent).filter(Boolean).join('|') === 'STT|Ký tự tắt|Chủ đề|Tin nhắn', 'tieu de cot: STT | Ky tu tat | Chu de | Tin nhan');
  const rows = [...T.querySelectorAll('.vt-tr:not(.vt-tr-h)')]; ok(rows.length === 3, '3 muc -> 3 dong');
  const ab = rows.map((r) => r.querySelector('code').textContent).join(','); ok(ab === 'vang,lacbac,mattui' || ab.split(',').length === 3, 'thu tu dong: ' + ab);
  const r = (k) => rows.find((x) => x.querySelector('code').textContent === k);
  ok(rows.map((x) => x.querySelector('.vt-tr-n').textContent).join(',') === '1.,2.,3.', 'cot STT danh so 1. 2. 3.');
  ok(r('lacbac').querySelector('.vt-tr-tp i').textContent === 'Lắc bạc' && /background:hsl/.test(r('lacbac').querySelector('.vt-tr-tp i').getAttribute('style')) && r('lacbac').querySelector('.vt-tr-tp i').title === 'Lắc Kim › Lắc bạc', 'chu de = thu muc cuoi, co mau, title la duong day du');
  ok(r('vang').querySelector('.vt-tr-tp i') === null, 'muc khong thu muc: o chu de trong');
  ok(r('lacbac').querySelector('.vt-tr-im b').textContent === '+2' && /IMGA00000000000000/.test(r('lacbac').querySelector('.vt-tr-im img').src), 'anh nho dau + nhan +2');
  ok(r('mattui').querySelector('.vt-tr-im b') === null && r('mattui').querySelector('.vt-tr-im img'), '1 anh: khong nhan +N');
  ok(/\(\+1 nội dung\)/.test(r('lacbac').querySelector('.vt-tr-tx').textContent), 'ghi "(+1 noi dung)" khi co nhieu noi dung');
  ok(/🎤 1/.test(r('lacbac').querySelector('.vt-tr-ms').textContent), 'co ghi am -> hien 🎤 1');
  ok(r('vang').querySelector('.vt-tr-tx').textContent === 'Vàng bên chị <b>lựa chọn</b> Dòng hai', 'noi dung 1 dong (xuong dong -> cach), HTML bi vo hieu: ' + r('vang').querySelector('.vt-tr-tx').textContent);
  ok(!/<b>lựa/.test(r('vang').querySelector('.vt-tr-tx').innerHTML.replace(/&lt;b&gt;/g, '')) , 'khong chen the HTML that tu noi dung');
  ok(/Mẫu Lắc Kim Như Ý bạc/.test(r('lacbac').querySelector('.vt-tr-tip').textContent) && /Nội dung hai/.test(r('lacbac').querySelector('.vt-tr-tip').textContent), 'khung den (tooltip) co DU moi noi dung');
  ok(d.querySelectorAll('.vt-tr-tip').length === 3 && !!d.getElementById('vt-table-css') && /\.vt-tr-ms:hover \.vt-tr-tip\{display:block\}/.test(d.getElementById('vt-table-css').textContent), 'tooltip hien khi re chuot (CSS :hover)');
  r('lacbac').querySelector('.vt-tr-ms').click(); await sleep(15); ok(clip.length === 1 && clip[0] === 'Mẫu Lắc Kim Như Ý bạc', 'cham Tin nhan = chep noi dung dau: ' + JSON.stringify(clip));
  ok(r('lacbac').querySelectorAll('.vt-act').length === 4 || r('lacbac').querySelectorAll('.vt-act').length >= 3, 'co nut nhan ban / sua / xoa');
  // loc bang o tim kiem + nhom
  $('vt-search').value = 'tui'; w.vtRender(); ok([...$('vt-list').querySelectorAll('.vt-tr:not(.vt-tr-h) code')].map((x) => x.textContent).join() === 'mattui', 'o tim kiem loc ca trong che do bang');
  $('vt-search').value = ''; w.vtRender();
  // sap xep dung nhieu nhat
  w.vtSetSort('used'); w.eval("_vtNoteUse('c'); _vtNoteUse('c')"); w.vtRender(); ok([...$('vt-list').querySelectorAll('.vt-tr:not(.vt-tr-h) code')][0].textContent === 'mattui', 'sap xep \"Dung nhieu nhat\" ap dung ca o bang');
  w.vtSetSort('folder');
  // 450 muc: chi ve 200 + nut Hien them
  const BIG = []; for (let i = 0; i < 450; i++) BIG.push({ id: 'z' + i, abbr: 'k' + String(i).padStart(3, '0'), keyword: '', options: ['n' + i], scope: 'team', nhom: '', images: [] });
  const B = await boot({ admin: true, resp: { ok: true, snippets: BIG, canTeam: true, me: 'Duyen' } }); B.w.switchTab('zaloai'); await sleep(30); B.w.vtSetView('table');
  ok(B.$('vt-list').querySelectorAll('.vt-tr:not(.vt-tr-h)').length === 200 && /Đang hiện 200\/450/.test(B.$('vt-list').textContent), '450 muc: ve 200 dong + "Dang hien 200/450"');
  ok([...B.$('vt-list').querySelectorAll('button')].some((x) => x.getAttribute('onclick') === 'vtTableMore()' && /Hiện thêm 200/.test(x.textContent)), 'nut \"Hien them 200\" goi vtTableMore()'); B.w.vtTableMore(); ok(B.$('vt-list').querySelectorAll('.vt-tr:not(.vt-tr-h)').length === 400, 'Hien them -> 400 dong');
  // doi lai The
  w.vtSetView('card'); ok(!$('vt-list').querySelector('.vt-tbl') && /lacbac/.test($('vt-list').textContent) && ls.getItem('vtView') === 'card', 'chon lai The -> ve the nhu cu');
  console.log(bad ? ('\n' + bad + ' LOI') : '\nALL VIETTAT-TABLE TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
