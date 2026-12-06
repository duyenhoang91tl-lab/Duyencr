#!/usr/bin/env node
// Test (Duyên 05/12/2026): Pancake AI tạo/sửa mẫu tin = CỬA SỔ NỔI nhiều khối "Nội dung" như Pancake chính (không phải form trong panel).
// Phần THUẦN (tplBlocks_/blocksToContent_) luôn chạy; phần DOM cần jsdom (npm i jsdom, hoặc NODE_PATH) — không có thì bỏ qua và báo rõ.
// Chạy: node tools/test-pk-tpl-modal.js
const fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'extension-pancake/pancake-content.js'), 'utf8');
let JSDOM = null; for (const p of ['jsdom', '/tmp/jd/node_modules/jsdom']) { try { JSDOM = require(p).JSDOM; break; } catch (e) {} }
const cut = (src, startMark, endMark) => { const i = src.indexOf(startMark); if (i < 0) throw new Error('khong thay ' + startMark); const j = src.indexOf(endMark, i); return src.slice(i, j); };
function build(src, dom) {
  const helpers = cut(src, '  // Mẫu = các KHỐI tin nhắn', '\n  function renderMsgTemplateRows_');
  const open = cut(src, '  function openTplForm_(t) {', '\n  // ── TÌM ẢNH SẢN PHẨM');
  const sent = [], status = [];
  const host = dom ? dom.window.document.createElement('div') : null;
  const panelEl = host ? { querySelector: (q) => (q === '#pk-tpl-form' ? host : null) } : null;
  const f = new Function('document', 'confirm', 'panelEl', 'settings', 'setStatus', 'safeSendMessage_', 'escapeHtml', 'ensureTplCatalog_', '_vnSort_', '_fold_', '_itemNames_', 'loadMsgTemplates_', 'PK_API_ERR', '_imgFlatItems',
    helpers + '\n' + open + '\nreturn { openTplForm_, tplBlocks_, blocksToContent_, tplLines_, tplText_ };');
  const confirms = []; let confirmAns = true;
  const api = f(dom ? dom.window.document : null, (m) => { confirms.push(m); return confirmAns; }, panelEl, { csName: 'CS1' }, (m) => status.push(m), (msg, cb) => { sent.push(msg); cb({ ok: true, data: { status: 'pending' } }); },
    (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), (cb) => cb(), (a, b) => String(a).localeCompare(String(b)), (x) => String(x).toLowerCase(), () => [], () => {}, 'ERR', null);
  return Object.assign(api, { sent, status, confirms, setConfirm: (v) => { confirmAns = v; } });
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
}
function domTest(api, dom) {
  const d = dom.window.document, $ = (q) => d.querySelector(q), $$ = (q) => [...d.querySelectorAll(q)];
  const ev = (el, type, init) => el.dispatchEvent(new dom.window.Event(type, Object.assign({ bubbles: true, cancelable: true }, init || {})));
  const typeIn = (el, v) => { el.value = v; ev(el, 'input'); };
  api.openTplForm_(null);
  assert.ok($('#pk-tplm-ovl') && $('.pk-tplm-title').textContent.indexOf('Tạo câu trả lời nhanh') >= 0, 'mở cửa sổ nổi "Tạo câu trả lời nhanh"');
  assert.strictEqual($$('.pk-tplm-blk').length, 1, 'bắt đầu 1 khối Nội dung 1');
  typeIn($('textarea[data-ta="0"]'), 'Em sinh năm bao nhiêu?');
  $('#pk-tplm-addblk').click(); assert.strictEqual($$('.pk-tplm-blk').length, 2, 'Thêm nội dung → 2 khối');
  assert.ok($('.pk-tplm-blk[data-i="1"] .pk-tplm-blk-t').textContent.indexOf('Nội dung 2') >= 0);
  typeIn($('textarea[data-ta="1"]'), 'Vòng đơn Ngọc Bích 1650k\nTổng 5980k');
  $('.pk-tplm-chev[data-chev="0"]').click(); assert.ok($('.pk-tplm-blk[data-i="0"]').classList.contains('is-collapsed'), 'thu gọn khối');
  $('.pk-tplm-chev[data-chev="0"]').click();
  // kéo khối 0 thả xuống khối 1
  ev($('[data-grip="0"]'), 'dragstart'); ev($('.pk-tplm-blk[data-i="1"]'), 'dragover'); ev($('.pk-tplm-blk[data-i="1"]'), 'drop');
  assert.strictEqual($('textarea[data-ta="0"]').value.split('\n')[0], 'Vòng đơn Ngọc Bích 1650k', 'kéo thả đổi thứ tự khối'); assert.strictEqual($('textarea[data-ta="1"]').value, 'Em sinh năm bao nhiêu?');
  // thiếu nhóm/SP/tình huống → báo lỗi trong cửa sổ, KHÔNG gửi
  $('#pk-tplm-save').click(); assert.ok(/nhóm sản phẩm/.test($('#pk-tplm-err').textContent) && !api.sent.length, 'thiếu nhóm/SP/tình huống → lỗi trong cửa sổ');
  typeIn($('#pk-tplm-topic'), 'Khách hỏi giá'); typeIn($('#pk-tplm-abbr'), 'vong ngoc');
  $('#pk-tplm-save').click(); assert.ok(/1 từ/.test($('#pk-tplm-err').textContent) && !api.sent.length, 'viết tắt có khoảng trắng → lỗi');
  typeIn($('#pk-tplm-abbr'), 'vongngocbich'); typeIn($('#pk-tplm-tags'), 'giá');
  $('#pk-tplm-save').click();
  const p = api.sent[0] && api.sent[0].payload;
  assert.ok(p && api.sent[0].type === 'SAVE_MESSAGE_TEMPLATE', 'gửi SAVE_MESSAGE_TEMPLATE');
  assert.strictEqual(p.content, 'Vòng đơn Ngọc Bích 1650k\u2028Tổng 5980k\nEm sinh năm bao nhiêu?', 'content = mỗi khối 1 dòng; xuống dòng trong khối mã hoá U+2028');
  assert.strictEqual(p.abbr, 'vongngocbich'); assert.strictEqual(p.createdBy, 'CS1'); assert.strictEqual(p.topic, 'Khách hỏi giá'); assert.strictEqual(p.id, '');
  assert.ok(!$('#pk-tplm-ovl'), 'lưu xong → đóng cửa sổ');
  // sửa mẫu cũ (mỗi dòng 1 tin) → mỗi dòng thành 1 khối, giữ id
  api.sent.length = 0; api.openTplForm_({ id: 'T9', title: 'Mẫu cũ', content: 'l1\nl2\nl3', product: 'Nhẫn', nhom: '', abbr: 'cu', tags: '' });
  assert.ok($('.pk-tplm-title').textContent.indexOf('Sửa câu trả lời nhanh') >= 0 && $$('.pk-tplm-blk').length === 3, 'sửa mẫu cũ → 3 khối');
  api.setConfirm(false); $$('.pk-tplm-del')[2].click(); assert.strictEqual($$('.pk-tplm-blk').length, 3, 'xoá khối có chữ mà chọn Không → giữ');
  api.setConfirm(true); $$('.pk-tplm-del')[2].click(); assert.strictEqual($$('.pk-tplm-blk').length, 2, 'xoá khối có chữ, đồng ý → còn 2');
  $('#pk-tplm-save').click(); assert.strictEqual(api.sent[0].payload.id, 'T9'); assert.strictEqual(api.sent[0].payload.content, 'l1\nl2');
  // Esc: chưa sửa → đóng luôn; đã sửa → hỏi
  api.openTplForm_(null); ev(d, 'keydown'); d.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); assert.ok(!$('#pk-tplm-ovl'), 'Esc đóng khi chưa gõ gì');
  api.openTplForm_(null); typeIn($('textarea[data-ta="0"]'), 'dở dang'); api.setConfirm(false); d.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.ok($('#pk-tplm-ovl') && api.confirms.length, 'đã gõ dở → Esc hỏi xác nhận, chọn Không thì giữ');
  api.setConfirm(true); $('#pk-tplm-x').click(); assert.ok(!$('#pk-tplm-ovl'), 'xác nhận → đóng');
}
function suite(src) { const dom = JSDOM ? new JSDOM('<!doctype html><body></body>') : null; const api = build(src, dom); pure(api); if (dom) domTest(api, dom); }
suite(SRC); console.log('✅ test-pk-tpl-modal: đạt' + (JSDOM ? '' : ' (CHỈ phần thuần — không có jsdom)'));
if (!JSDOM) process.exit(0);
const muts = [
  ['xuống dòng trong khối không mã hoá (vỡ thành nhiều tin)', s => s.replace(".join('\\u2028')).filter(Boolean).join('\\n');", ".join('\\n')).filter(Boolean).join('\\n');")],
  ['kéo thả không đổi thứ tự', s => s.replace('if (to !== from) { const [m] = blocks.splice(from, 1); blocks.splice(to, 0, m);', 'if (false) { const [m] = blocks.splice(from, 1); blocks.splice(to, 0, m);')],
  ['không gửi viết tắt', s => s.replace('product, nhom, topic, abbr, createdBy', 'product, nhom, topic, createdBy')],
  ['tplLines_ không đổi U+2028 về xuống dòng', s => s.replace(".map((x) => x.replace(/\\u2028/g, '\\n'));", ";")],
  ['cho lưu khi viết tắt có khoảng trắng', s => s.replace("if (/\\s/.test(abbr)) { errBox(", "if (false) { errBox(")],
];
let bad = 0;
muts.forEach(([n, f]) => { const m = f(SRC); if (m === SRC) { console.log('❌ mutation không áp dụng:', n); bad++; return; } let c = false; try { suite(m); } catch (e) { c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);
