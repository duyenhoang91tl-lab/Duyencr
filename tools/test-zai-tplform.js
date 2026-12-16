#!/usr/bin/env node
// SINH TỰ ĐỘNG từ tools/test-pk-tpl-modal.js bằng tools/derive-zalo-tplform.js (B5c 2026-12-14) — ĐỪNG sửa tay.
// Test (Duyên 05/12/2026): Zalo AI (song song Pancake AI) tạo/sửa mẫu tin = CỬA SỔ NỔI nhiều khối "Nội dung" như Pancake chính (không phải form trong panel).
// Phần THUẦN (tplBlocks_/blocksToContent_) luôn chạy; phần DOM cần jsdom (npm i jsdom, hoặc NODE_PATH) — không có thì bỏ qua và báo rõ.
// Chạy: node tools/test-zai-tplform.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'extension-zalo/zalo-content.js'), 'utf8');
let JSDOM = null; for (const p of ['jsdom', '/tmp/jd/node_modules/jsdom']) { try { JSDOM = require(p).JSDOM; break; } catch (e) {} }
const cut = (src, startMark, endMark) => { const i = src.indexOf(startMark); if (i < 0) throw new Error('khong thay ' + startMark); const j = src.indexOf(endMark, i); return src.slice(i, j); };
function build(src, dom) {
  const helpers = cut(src, '  function zaiTplLines_(content) {', '\n  // Biến: {tên khách}');
  const open = cut(src, '  // <<ZAI-TPLFORM-BEGIN>>', '  // <<ZAI-TPLFORM-END>>');
  const sent = [], status = [];
  const host = dom ? dom.window.document.createElement('div') : null;
  const f = new Function('document', 'confirm', 'FileReader', 'URL', 'host', '_currentCS', '_zaiTplStatus_', '_zaiTplCall_', 'escHtml', 'zaiEnsureTplCatalog_', '_zaiVnSort_', 'zaiFold_', '_zaiItemNames_', 'loadMsgTemplatesZai_', 'ZAI_API_ERR', '_zaiTplCatalog_',
    helpers + '\n' + open + '\nreturn { openTplForm_: (t) => zaiTplBlockForm_(t, host), tplBlocks_: zaiTplLines_, blocksToContent_: zaiBlocksToContent_, tplLines_: zaiTplLines_, tplText_: zaiTplText_, _tplMeta_: _zaiTplMeta_ };');
  const confirms = []; let confirmAns = true;
  const uploads = [], upCtl = { mode: 'ok', held: [], n: 0 };
  // _zaiTplCall_ của Zalo trả Promise { ok, data | error } (thay lệnh nền của bản Pancake); giữ dạng { type, payload } trong sent để dùng lại nguyên kịch bản
  const call = (type, payload) => new Promise((res) => {
    if (type === 'UPLOAD_TEMPLATE_FILE') {
      uploads.push(payload); const n = ++upCtl.n;
      const reply = () => res(upCtl.mode === 'fail' ? { ok: false, error: 'Server bận' } : { ok: true, data: { url: 'https://drive.google.com/uc?export=' + (/^image\//.test(payload.mime) ? 'view' : 'download') + '&id=FILE' + String(n).padStart(12, '0'), name: payload.name, mime: payload.mime } });
      if (upCtl.mode === 'hold') upCtl.held.push(reply); else reply();
      return;
    }
    sent.push({ type, payload }); res({ ok: true, data: { status: 'pending' } });
  });
  const api = f(dom ? dom.window.document : null, (m) => { confirms.push(m); return confirmAns; }, dom ? dom.window.FileReader : null, dom ? dom.window.URL : null, host, 'CS1', (m) => status.push(m), call,
    (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), (cb) => cb(), (a, b) => String(a).localeCompare(String(b)), (x) => String(x).toLowerCase(), () => [], () => {}, 'ERR', null);
  return Object.assign(api, { sent, status, confirms, uploads, upCtl, setConfirm: (v) => { confirmAns = v; } });
}
function pure(api) {
  const NL = '\u2028';
  assert.deepStrictEqual(api.tplBlocks_('a\nb\nc'), ['a', 'b', 'c'], 'mẫu cũ: mỗi dòng 1 khối');
  assert.deepStrictEqual(api.tplBlocks_('Em chào\nChị khỏe không?\n\n  Em tư vấn  '), ['Em chào', 'Chị khỏe không?', 'Em tư vấn'], 'mẫu cũ CÓ dòng trống: hành vi không đổi (dòng trống bị bỏ, vẫn mỗi dòng 1 tin)');
  assert.deepStrictEqual(api.tplBlocks_('a\r\n\r\nb'), ['a', 'b'], 'CRLF'); assert.deepStrictEqual(api.tplBlocks_(''), []); assert.deepStrictEqual(api.tplBlocks_(null), []);
  assert.strictEqual(api.blocksToContent_(['a\nb', '', '  c  ']), 'a' + NL + 'b\nc', 'khối nhiều dòng → 1 dòng (U+2028), bỏ khối rỗng');
  assert.deepStrictEqual(api.tplLines_(api.blocksToContent_(['x\ny', 'z'])), ['x\ny', 'z'], 'tplLines_ (dùng khắp panel) đọc lại đúng khối, xuống dòng thật');
  assert.strictEqual(api.tplText_('a' + NL + 'b'), 'a\nb', 'tplText_ đổi U+2028 về xuống dòng thật');
  assert.strictEqual(api.blocksToContent_(['A', 'B']).split('\n').length, 2, 'nơi cũ (CRM web, AI…) vẫn thấy 1 khối = 1 dòng');
  assert.strictEqual(api.tplText_('a\n\u200b\nb'), 'a\nb', 'tplText_ bỏ dòng chỉ-đính-kèm (\\u200b)');
  assert.strictEqual(api.tplText_('a\n\nb'), 'a\n\nb', 'tplText_ KHÔNG đụng dòng trống của mẫu cũ');
  const mm = api._tplMeta_({ k: 'x', i: ['u1', '', null, 'u2', 'u3', 'u4', 'u5'], f: [{ n: 'a', u: 'U', m: 'm' }, { n: 'no-url' }, null] });
  assert.ok(mm.k === '' && mm.i.length === 4 && mm.f.length === 1 && mm.f[0].u === 'U' && api._tplMeta_(null).i.length === 0 && api._tplMeta_({ k: 'address' }).k === 'address', '_tplMeta_ chuẩn hoá: k, ≤4 ảnh, bỏ tệp thiếu url, chịu null');
}
async function domTest(api, dom) {
  const d = dom.window.document, $ = (q) => d.querySelector(q), $$ = (q) => [...d.querySelectorAll(q)];
  const ev = (el, type, init) => el.dispatchEvent(new dom.window.Event(type, Object.assign({ bubbles: true, cancelable: true }, init || {})));
  const typeIn = (el, v) => { el.value = v; ev(el, 'input'); };
  api.openTplForm_(null);
  assert.ok($('#zai-tplm-ovl') && $('.zai-tplm-title').textContent.indexOf('Tạo câu trả lời nhanh') >= 0, 'mở cửa sổ nổi "Tạo câu trả lời nhanh"');
  assert.strictEqual($$('.zai-tplm-blk').length, 1, 'bắt đầu 1 khối Nội dung 1');
  typeIn($('textarea[data-ta="0"]'), 'Em sinh năm bao nhiêu?');
  $('#zai-tplm-addblk').click(); assert.strictEqual($$('.zai-tplm-blk').length, 2, 'Thêm nội dung → 2 khối');
  assert.ok($('.zai-tplm-blk[data-i="1"] .zai-tplm-blk-t').textContent.indexOf('Nội dung 2') >= 0);
  typeIn($('textarea[data-ta="1"]'), 'Vòng đơn Ngọc Bích 1650k\nTổng 5980k');
  $('.zai-tplm-chev[data-chev="0"]').click(); assert.ok($('.zai-tplm-blk[data-i="0"]').classList.contains('is-collapsed'), 'thu gọn khối');
  $('.zai-tplm-chev[data-chev="0"]').click();
  // kéo khối 0 thả xuống khối 1
  ev($('[data-grip="0"]'), 'dragstart'); ev($('.zai-tplm-blk[data-i="1"]'), 'dragover'); ev($('.zai-tplm-blk[data-i="1"]'), 'drop');
  assert.strictEqual($('textarea[data-ta="0"]').value.split('\n')[0], 'Vòng đơn Ngọc Bích 1650k', 'kéo thả đổi thứ tự khối'); assert.strictEqual($('textarea[data-ta="1"]').value, 'Em sinh năm bao nhiêu?');
  // thiếu nhóm/SP/tình huống → báo lỗi trong cửa sổ, KHÔNG gửi
  $('#zai-tplm-save').click(); assert.ok(/nhóm sản phẩm/.test($('#zai-tplm-err').textContent) && !api.sent.length, 'thiếu nhóm/SP/tình huống → lỗi trong cửa sổ');
  typeIn($('#zai-tplm-topic'), 'Khách hỏi giá'); typeIn($('#zai-tplm-abbr'), 'vong ngoc');
  $('#zai-tplm-save').click(); assert.ok(/1 từ/.test($('#zai-tplm-err').textContent) && !api.sent.length, 'viết tắt có khoảng trắng → lỗi');
  typeIn($('#zai-tplm-abbr'), 'vongngocbich'); typeIn($('#zai-tplm-tags'), 'giá');
  $('#zai-tplm-save').click();
  const p = api.sent[0] && api.sent[0].payload;
  assert.ok(p && api.sent[0].type === 'SAVE_MESSAGE_TEMPLATE', 'gửi SAVE_MESSAGE_TEMPLATE');
  assert.strictEqual(p.content, 'Vòng đơn Ngọc Bích 1650k\u2028Tổng 5980k\nEm sinh năm bao nhiêu?', 'content = mỗi khối 1 dòng; xuống dòng trong khối mã hoá U+2028');
  assert.strictEqual(p.abbr, 'vongngocbich'); assert.strictEqual(p.createdBy, 'CS1'); assert.strictEqual(p.topic, 'Khách hỏi giá'); assert.strictEqual(p.id, '');
  await new Promise((r) => setTimeout(r, 5)); assert.ok(!$('#zai-tplm-ovl'), 'lưu xong → đóng cửa sổ');
  // sửa mẫu cũ (mỗi dòng 1 tin) → mỗi dòng thành 1 khối, giữ id
  api.sent.length = 0; api.openTplForm_({ id: 'T9', title: 'Mẫu cũ', content: 'l1\nl2\nl3', product: 'Nhẫn', nhom: '', abbr: 'cu', tags: '' });
  assert.ok($('.zai-tplm-title').textContent.indexOf('Sửa câu trả lời nhanh') >= 0 && $$('.zai-tplm-blk').length === 3, 'sửa mẫu cũ → 3 khối');
  api.setConfirm(false); $$('.zai-tplm-del')[2].click(); assert.strictEqual($$('.zai-tplm-blk').length, 3, 'xoá khối có chữ mà chọn Không → giữ');
  api.setConfirm(true); $$('.zai-tplm-del')[2].click(); assert.strictEqual($$('.zai-tplm-blk').length, 2, 'xoá khối có chữ, đồng ý → còn 2');
  $('#zai-tplm-save').click(); assert.strictEqual(api.sent[0].payload.id, 'T9'); assert.strictEqual(api.sent[0].payload.content, 'l1\nl2');
  // Esc: chưa sửa → đóng luôn; đã sửa → hỏi
  api.openTplForm_(null); ev(d, 'keydown'); d.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); assert.ok(!$('#zai-tplm-ovl'), 'Esc đóng khi chưa gõ gì');
  api.openTplForm_(null); typeIn($('textarea[data-ta="0"]'), 'dở dang'); api.setConfirm(false); d.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.ok($('#zai-tplm-ovl') && api.confirms.length, 'đã gõ dở → Esc hỏi xác nhận, chọn Không thì giữ');
  api.setConfirm(true); $('#zai-tplm-x').click(); assert.ok(!$('#zai-tplm-ovl'), 'xác nhận → đóng');
}

async function domTest2(api, dom) {
  const d = dom.window.document, W = dom.window, $ = (q) => d.querySelector(q), $$ = (q) => [...d.querySelectorAll(q)];
  const ev = (el, type, init) => el.dispatchEvent(new W.Event(type, Object.assign({ bubbles: true, cancelable: true }, init || {})));
  const tick = () => new Promise((r) => setTimeout(r, 30));
  const typeIn = (el, v) => { el.value = v; ev(el, 'input'); };
  const file = (name, type, bytes) => new W.File([bytes || 'abc'], name, { type });
  const pick = async (i, tool, files) => { $(`[data-tool="${tool}"][data-i="${i}"]`).click(); const inp = $('#zai-tplm-in-' + ({ img: 'img', file: 'file', aud: 'aud' })[tool]); Object.defineProperty(inp, 'files', { value: files, configurable: true }); ev(inp, 'change'); await tick(); if (api.upCtl.mode === 'hold') return; for (let k = 0; k < 60 && $('.zai-tplm-chip.is-pend'); k++) await tick(); };
  const save = () => { $('#zai-tplm-save').click(); return api.sent[api.sent.length - 1] && api.sent[api.sent.length - 1].payload; };
  const reset = (t) => { api.sent.length = 0; api.uploads.length = 0; api.upCtl.mode = 'ok'; api.upCtl.n = 0; api.upCtl.held.length = 0; api.openTplForm_(t || null); typeIn($('textarea[data-ta="0"]'), 'Chào chị'); typeIn($('#zai-tplm-topic'), 'Hỏi giá'); };
  const U = (n, ex) => 'https://drive.google.com/uc?export=' + (ex || 'view') + '&id=FILE' + String(n).padStart(12, '0');

  // 1) ảnh: tải lên, hình thu nhỏ + huy hiệu, gửi base64 + mime
  reset(); await pick(0, 'img', [file('a.jpg', 'image/jpeg', 'abc')]);
  assert.strictEqual($$('.zai-tplm-th').length, 1, 'ảnh tải xong → 1 hình thu nhỏ');
  assert.strictEqual($('[data-tool="img"][data-i="0"] .zai-tplm-badge').textContent, '1', 'huy hiệu số ảnh');
  assert.ok(api.uploads[0].base64 === 'YWJj' && api.uploads[0].mime === 'image/jpeg' && api.uploads[0].name === 'a.jpg', 'gửi base64 + mime + tên');
  let p = save(); assert.deepStrictEqual(p.extra.blocks[0].i, [U(1)], 'extra.blocks[0].i = url ảnh'); assert.strictEqual(p.content, 'Chào chị');
  // 2) tối đa 4 ảnh / khối
  reset(); await pick(0, 'img', ['1', '2', '3', '4', '5'].map((n) => file(n + '.png', 'image/png')));
  assert.strictEqual($$('.zai-tplm-th').length, 4, 'tối đa 4 ảnh / khối'); assert.ok(/tối đa 4 ảnh/.test($('#zai-tplm-err').textContent) && api.uploads.length === 4, 'ảnh thứ 5 bị từ chối, không upload');
  // 3) định dạng lạ bị từ chối
  reset(); await pick(0, 'img', [file('x.svg', 'image/svg+xml'), file('y.html', 'text/html')]); assert.ok(!api.uploads.length && /JPG, PNG/.test($('#zai-tplm-err').textContent), 'svg/html bị từ chối ở ô ảnh');
  await pick(0, 'file', [file('virus.exe', 'application/x-msdownload')]); assert.ok(!api.uploads.length && /Định dạng chưa hỗ trợ/.test($('#zai-tplm-err').textContent), 'exe bị từ chối ở ô tệp');
  // 4) audio .aac (trình duyệt không báo type) → suy từ đuôi
  reset(); await pick(0, 'aud', [file('VÒNG CUỐN.aac', '')]);
  assert.ok($('.zai-tplm-chip .zai-tplm-chip-t small').textContent === 'Audio' && /VÒNG CUỐN\.aac/.test($('.zai-tplm-chip b').textContent) && api.uploads[0].mime === 'audio/aac', 'audio .aac: chip "Audio", mime suy từ đuôi');
  p = save(); assert.strictEqual(p.extra.blocks[0].f[0].m, 'audio/aac'); assert.ok(/AUD|FILE/.test(p.extra.blocks[0].f[0].u));
  // 5) PDF OK, tệp > 8MB bị từ chối
  reset(); await pick(0, 'file', [file('bg.pdf', 'application/pdf')]); assert.strictEqual($('.zai-tplm-chip small').textContent, 'Tệp đính kèm', 'PDF thành chip tệp');
  reset(); await pick(0, 'file', [file('big.pdf', 'application/pdf', new Uint8Array(9 * 1024 * 1024))]); assert.ok(!api.uploads.length && /quá lớn/.test($('#zai-tplm-err').textContent), 'tệp > 8MB bị từ chối');
  // 6) upload lỗi → báo lỗi, không có tệp
  reset(); api.upCtl.mode = 'fail'; await pick(0, 'img', [file('a.jpg', 'image/jpeg')]); assert.ok(/Server bận/.test($('#zai-tplm-err').textContent) && !$$('.zai-tplm-th').length, 'upload lỗi → hiện lỗi, không thêm ảnh');
  // 7) đang tải thì không cho lưu
  reset(); api.upCtl.mode = 'hold'; await pick(0, 'img', [file('a.jpg', 'image/jpeg')]);
  assert.ok($('.zai-tplm-chip.is-pend'), 'đang tải: chip chờ'); p = save(); assert.ok(!p && /Đang tải tệp/.test($('#zai-tplm-err').textContent), 'đang tải → chặn Lưu');
  api.upCtl.held.forEach((fn) => fn()); await tick(); await tick(); p = save(); assert.ok(p && p.extra.blocks[0].i.length === 1, 'tải xong → Lưu được, có ảnh');
  // 8) khối chỉ có đính kèm → dòng \u200b, thẳng hàng với extra
  reset(); $('#zai-tplm-addblk').click(); await pick(1, 'img', [file('b.jpg', 'image/jpeg')]);
  p = save(); assert.strictEqual(p.content, 'Chào chị\n\u200b', 'khối chỉ ảnh lưu thành dòng \\u200b'); assert.ok(p.extra.blocks.length === 2 && p.extra.blocks[1].i.length === 1 && p.extra.blocks[0].i.length === 0, 'extra thẳng hàng với content');
  // 9) khối rỗng hoàn toàn bị bỏ, extra cũng bỏ theo
  reset(); $('#zai-tplm-addblk').click(); p = save(); assert.ok(p.content === 'Chào chị' && p.extra.blocks.length === 1, 'khối rỗng bỏ cả ở content lẫn extra');
  // 10) yêu cầu địa chỉ
  reset(); $('#zai-tplm-addaddr').click();
  assert.ok($$('.zai-tplm-blk.is-addr').length === 1 && /Yêu cầu địa chỉ/.test($('.zai-tplm-blk.is-addr .zai-tplm-blk-t').textContent) && /địa chỉ nhận hàng/.test($('.zai-tplm-blk.is-addr textarea').value) && $('#zai-tplm-addaddr').disabled, 'thêm khối "Yêu cầu địa chỉ" có sẵn câu hỏi, nút bị khoá (chỉ 1)');
  p = save(); assert.ok(p.extra.blocks[1].k === 'address' && /địa chỉ nhận hàng/.test(p.content) && p.extra.blocks[0].k === '', 'lưu cờ address đúng khối');
  // 11) kéo khối mang theo đính kèm; xoá khối bỏ đính kèm của nó
  reset(); await pick(0, 'img', [file('a.jpg', 'image/jpeg')]); $('#zai-tplm-addblk').click(); typeIn($('textarea[data-ta="1"]'), 'Khối hai');
  ev($('[data-grip="0"]'), 'dragstart'); ev($('.zai-tplm-blk[data-i="1"]'), 'dragover'); ev($('.zai-tplm-blk[data-i="1"]'), 'drop');
  assert.ok($('.zai-tplm-blk[data-i="1"] .zai-tplm-th') && !$('.zai-tplm-blk[data-i="0"] .zai-tplm-th'), 'kéo khối → ảnh đi theo khối');
  p = save(); assert.ok(p.content === 'Khối hai\nChào chị' && p.extra.blocks[0].i.length === 0 && p.extra.blocks[1].i.length === 1, 'content & extra đổi thứ tự cùng nhau');
  reset(); await pick(0, 'img', [file('a.jpg', 'image/jpeg')]); $('#zai-tplm-addblk').click(); typeIn($('textarea[data-ta="1"]'), 'Hai'); api.setConfirm(true); $('.zai-tplm-del[data-del="0"]').click();
  p = save(); assert.ok(p.content === 'Hai' && p.extra.blocks.length === 1 && p.extra.blocks[0].i.length === 0, 'xoá khối → đính kèm của nó mất theo, khối còn lại thẳng hàng');
  // 12) gỡ 1 ảnh bằng ✕
  reset(); await pick(0, 'img', [file('a.jpg', 'image/jpeg'), file('b.jpg', 'image/jpeg')]); $('.zai-tplm-rm[data-rm="0:i:0"]').click();
  p = save(); assert.deepStrictEqual(p.extra.blocks[0].i, [U(2)], 'gỡ ảnh đầu → còn ảnh thứ hai');
  // 13) biến { }: chèn tại con trỏ, đóng menu khi bấm ra ngoài
  reset(); const ta = $('textarea[data-ta="0"]'); typeIn(ta, 'Chào  ạ'); ta.setSelectionRange(5, 5);
  $('[data-tool="var"][data-i="0"]').click(); assert.strictEqual($$('.zai-tplm-varmenu button').length, 3, 'menu biến có 3 mục');
  $$('.zai-tplm-varmenu button')[0].click(); assert.strictEqual($('textarea[data-ta="0"]').value, 'Chào {tên khách} ạ', 'chèn biến đúng vị trí con trỏ'); assert.ok(!$('.zai-tplm-varmenu'), 'chèn xong đóng menu');
  $('[data-tool="var"][data-i="0"]').click(); $('.zai-tplm-title').click(); assert.ok(!$('.zai-tplm-varmenu'), 'bấm ra ngoài đóng menu');
  // 14) sửa mẫu có sẵn đính kèm: hiện lại, giữ nguyên khi không đổi, khối chỉ-đính-kèm đọc đúng
  const tt = { id: 'T7', title: 'Mẫu có ảnh', content: 'l1\n\u200b\nl3', product: 'Vòng', nhom: '', abbr: '', tags: '', extra: { blocks: [{ i: [U(5)], f: [] }, { i: [U(6)], f: [{ n: 'v.aac', u: U(7, 'download'), m: 'audio/aac' }] }, { k: 'address' }] } };
  api.sent.length = 0; api.openTplForm_(tt);
  assert.ok($$('.zai-tplm-blk').length === 3 && $$('.zai-tplm-th').length === 2 && $('.zai-tplm-chip b').textContent === 'v.aac' && $$('.zai-tplm-blk.is-addr').length === 1, 'sửa mẫu: hiện lại ảnh, audio, khối địa chỉ');
  assert.strictEqual($('textarea[data-ta="1"]').value, '', 'dòng \\u200b hiện thành ô trống');
  p = save(); assert.strictEqual(p.content, 'l1\n\u200b\nl3'); assert.deepStrictEqual(p.extra.blocks.map((b) => [b.k, b.i.length, b.f.length]), [['', 1, 0], ['', 1, 1], ['address', 0, 0]], 'lưu lại y nguyên đính kèm');
  // 15) mẫu cũ không có extra: vẫn mở & lưu bình thường (extra rỗng theo từng khối)
  api.sent.length = 0; api.openTplForm_({ id: 'T8', title: 'Cũ', content: 'a\nb', product: 'Nhẫn', nhom: '', abbr: '', tags: '' }); p = save();
  assert.ok(p.content === 'a\nb' && p.extra.blocks.length === 2 && p.extra.blocks.every((b) => !b.i.length && !b.f.length && b.k === ''), 'mẫu cũ không extra → extra rỗng, nội dung không đổi');
}
async function suite(src) { const dom = JSDOM ? new JSDOM('<!doctype html><body></body>') : null; const api = build(src, dom); pure(api); if (dom) { await domTest(api, dom); await domTest2(api, dom); } }
(async () => {
await suite(SRC); console.log('✅ test-zai-tplform: đạt' + (JSDOM ? '' : ' (CHỈ phần thuần — không có jsdom)'));
if (!JSDOM) process.exit(0);
const muts = [
  ['xuống dòng trong khối không mã hoá (vỡ thành nhiều tin)', s => s.replace(".join('\\u2028')).filter(Boolean).join('\\n');", ".join('\\n')).filter(Boolean).join('\\n');")],
  ['kéo thả không đổi thứ tự', s => s.replace('if (to !== from) { const [m] = B.splice(from, 1); B.splice(to, 0, m);', 'if (false) { const [m] = B.splice(from, 1); B.splice(to, 0, m);')],
  ['không gửi viết tắt', s => s.replace('product, nhom, topic, abbr, extra, createdBy', 'product, nhom, topic, extra, createdBy')],
  ['tplLines_ không đổi U+2028 về xuống dòng', s => s.replace(".map((x) => x.replace(/\\u2028/g, '\\n'));", ";")],
  ['không gửi extra', s => s.replace('product, nhom, topic, abbr, extra, createdBy', 'product, nhom, topic, abbr, createdBy')],
  ['khối chỉ-đính-kèm bị bỏ', s => s.replace("outB.push(txt || '\\u200b');", "if (!txt) return; outB.push(txt);")],
  ['bỏ giới hạn 4 ảnh', s => s.replace("(img ? b.m.i.length : b.m.f.length) + pn >= (img ? 4 : 6)", "false")],
  ['cho lưu khi đang tải', s => s.replace("if (upN > 0) { errBox('Đang tải tệp lên", "if (false) { errBox('Đang tải tệp lên")],
  ['không suy mime từ đuôi', s => s.replace("return MIME_BY_EXT[(String(f.name || '').split('.').pop() || '').toLowerCase()] || t0;", "return t0;")],
  ['tplText_ không bỏ dòng \\u200b', s => s.replace(".filter((l) => !/^\\u200b+$/.test(l.trim()))", "")],
  ['xoá khối không bỏ đính kèm (giữ meta)', s => s.replace("B.splice(i, 1); dirty = true; renderBlocks(); return;", "B.splice(i, 1); B.length && (B[0].m.i = B[0].m.i.concat(b.m.i)); dirty = true; renderBlocks(); return;")],
  ['cho lưu khi viết tắt có khoảng trắng', s => s.replace("if (/\\s/.test(abbr)) { errBox(", "if (false) { errBox(")],
];
let bad = 0;
for (const [n, f] of muts) { const m = f(SRC); if (m === SRC) { console.log('❌ mutation không áp dụng:', n); bad++; continue; } let c = false; try { await suite(m); } catch (e) { c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; }
process.exit(bad ? 1 : 0);
})();
