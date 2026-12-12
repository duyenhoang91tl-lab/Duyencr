#!/usr/bin/env node
// Test (5/12): KHUNG NOI DUNG kieu Pancake — the "Noi dung n", len/xuong, gap, xoa, chen bien { }, the cuoi co anh/ghi am, them noi dung, them yeu cau dia chi, luu dung thu tu.
// Chay: NODE_PATH=<noi co jsdom> node tools/test-viettat-cards.js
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

const SNIP = [{ id: 'a', abbr: 'vong', keyword: '', options: ['Vòng đơn Ngọc Bích 5 li 1650k', 'Ngọc Bích không kén mệnh'], scope: 'me', nhom: '', images: [{ id: 'IMGabcdefghijklmnopqrs', name: 'a.jpg' }, { id: 'IMGbbbbbbbbbbbbbbbbbbb', name: 'b.jpg' }], audios: [{ id: 'AUDxxxxxxxxxxxxxxxxxxx', name: 'VÒNG CUỐN.aac' }] }];
(async () => {
  const E = await boot({ admin: true, resp: { ok: true, snippets: SNIP, canTeam: true, me: 'Duyen' } });
  const w = E.w, $ = E.$, d = w.document; E.w.switchTab('zaloai'); await sleep(30);
  const cards = () => [...d.querySelectorAll('#vt-f-opts > .vt-opt')], titles = () => cards().map(c => c.querySelector('.vt-o-title').textContent);
  const vals = () => cards().map(c => c.querySelector('textarea').value);
  const click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  w.vtOpenForm('a');
  ok(cards().length === 2 && titles().join('|') === 'Nội dung 1|Nội dung 2', 'mở mục 2 nội dung → 2 thẻ "Nội dung 1/2": ' + titles());
  ok(cards()[1].querySelector('.vt-o-media').style.display !== 'none' && cards()[0].querySelector('.vt-o-media').style.display !== 'none', 'MỖI thẻ có 🖼📎 (ảnh riêng từng nội dung)');
  ok(/\(2\)/.test(cards()[1].querySelector('.vt-badge-i').textContent) && /\(1\)/.test(cards()[1].querySelector('.vt-badge-a').textContent), 'badge số ảnh (2) / ghi âm (1) như Pancake');
  // thêm nội dung → thẻ 3, 🖼📎 chuyển xuống thẻ cuối
  ok($('vt-f-addopt').getAttribute('onclick') === 'vtAddOpt()' && $('vt-f-addaddr').getAttribute('onclick') === 'vtAddAddressReq()', 'nút gắn đúng hàm'); w.vtAddOpt(); ok(cards().length === 3 && titles()[2] === 'Nội dung 3' && cards()[2].querySelector('.vt-o-media').style.display !== 'none' && /\(2\)/.test(cards()[2].querySelector('.vt-badge-i').textContent) && !cards()[1].querySelector('.vt-badge-i').textContent, 'Thêm nội dung → thẻ 3 có 🖼📎; ảnh CHƯA gắn thẻ (kèm mọi nội dung) hiện ở thẻ cuối như trước');
  // thêm yêu cầu địa chỉ: thẻ cuối đang TRỐNG → điền vào đó (không thêm thẻ)
  w.vtAddAddressReq(); ok(cards().length === 3 && /Địa chỉ/.test(vals()[2]) && /Số điện thoại/.test(vals()[2]), 'Thêm yêu cầu địa chỉ → điền vào thẻ trống cuối');
  w.vtAddAddressReq(); ok(cards().length === 4 && /Địa chỉ/.test(vals()[3]), 'thẻ cuối đã có chữ → thêm thẻ mới chứa câu hỏi địa chỉ');
  // đưa lên / xuống
  const first = vals()[0]; click(cards()[0].querySelector('.vt-o-dn')); ok(vals()[1] === first && titles()[1] === 'Nội dung 2', '▼ đưa nội dung 1 xuống vị trí 2: ' + vals().map(x => x.slice(0, 8)));
  click(cards()[1].querySelector('.vt-o-up')); ok(vals()[0] === first, '▲ đưa lên lại');
  ok(cards()[0].querySelector('.vt-o-up').style.visibility === 'hidden' && cards()[3].querySelector('.vt-o-dn').style.visibility === 'hidden', 'đầu/cuối ẩn nút không dùng được');
  // gập: tiêu đề kèm vài chữ đầu, ô soạn ẩn
  click(cards()[0].querySelector('.vt-o-fold')); ok(/Nội dung 1 — Vòng đơn Ngọc Bích/.test(titles()[0]) && cards()[0].querySelector('.vt-opt-body').style.display === 'none', 'gập → hiện tóm tắt, ẩn ô soạn');
  click(cards()[0].querySelector('.vt-o-fold')); ok(cards()[0].querySelector('.vt-opt-body').style.display !== 'none', 'mở lại');
  // chèn biến { } tại vị trí con trỏ
  const t0 = cards()[0].querySelector('textarea'); t0.value = 'Chào chị , em là CS'; t0.setSelectionRange(9, 9);
  click(cards()[0].querySelector('.vt-o-var')); const chip = [...cards()[0].querySelectorAll('.vt-o-vars [data-v]')].find(c => c.dataset.v === '{tên}'); click(chip);
  ok(t0.value === 'Chào chị {tên}, em là CS', 'chèn {tên} đúng chỗ con trỏ: ' + t0.value);
  // xoá thẻ → đánh số lại; thẻ cuối còn 1 thì xoá = làm trống
  click(cards()[1].querySelector('.vt-o-del')); ok(cards().length === 3 && titles().join('|') === 'Nội dung 1|Nội dung 2|Nội dung 3', 'xoá 1 thẻ → đánh số lại');
  // lưu: thứ tự thẻ = thứ tự options gửi lên máy chủ
  w.vtSave(); await sleep(30);
  const body = E.calls.filter(c => c.body && /saveVietTat/.test(String(c.body))).pop(); const sent = body && JSON.parse(body.body).snippet;
  ok(sent && sent.options && sent.options[0] === 'Chào chị {tên}, em là CS' && sent.options.length === 3 && /Địa chỉ/.test(sent.options[2]), 'lưu đúng thứ tự thẻ: ' + (sent && JSON.stringify(sent.options).slice(0, 120)));
  ok(sent && sent.images && sent.images.length === 2 && sent.audios && sent.audios.length === 1, 'ảnh + ghi âm vẫn lưu cùng mục');
  // đủ 10 thẻ → khoá nút thêm
  w.vtOpenForm(); for (let i = 0; i < 12; i++) w.vtAddOpt(); ok(cards().length === 10 && $('vt-f-addopt').disabled && $('vt-f-addaddr').disabled, 'tối đa 10 nội dung, nút thêm bị khoá');
  console.log(bad ? 'FAILED ' + bad : 'ALL VIETTAT-CARDS TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
