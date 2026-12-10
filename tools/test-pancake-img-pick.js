// Test (2026-12-09): Pancake AI "Tìm ảnh sản phẩm" — tích chọn + chèn ảnh vào ô chat. Chạy: node tools/test-pancake-img-pick.js
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../extension-pancake/pancake-content.js', 'utf8');
const a = src.indexOf('function _b64ToImgFile_('), b = src.indexOf('function _loadImgSlot_(');
assert(a > 0 && b > a, 'thiếu khối hàm chèn ảnh');
// khung giả: panelEl, chat box, background, DataTransfer/ClipboardEvent/File
const status = [], pasted = [], ui = { ins: { textContent: '', disabled: false }, all: { textContent: '' } };
const panelEl = { querySelector: (q) => (q === '#pkimg-ins' ? ui.ins : q === '#pkimg-all' ? ui.all : null) };
const box = { focus() {}, dispatchEvent(ev) { pasted.push(ev.files); return true; } };
let bgFail = false, bgCalls = 0;
const safeSendMessage_ = (m, cb) => { bgCalls++; cb(bgFail ? { ok: false, error: 'file chưa chia sẻ' } : { ok: true, data: { image: { base64: Buffer.from('xyz').toString('base64'), mimeType: 'image/png' } } }); };
class DT { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } }
class CE { constructor(t, o) { this.files = o.clipboardData.files; } }
class FileX { constructor(parts, name, o) { this.name = name; this.type = o.type; } }
const fn = new Function('panelEl', 'setStatus', 'safeSendMessage_', '_slashGetChatBox_', 'DataTransfer', 'ClipboardEvent', 'File', 'atob',
  'const _imgSel = new Set(), _imgFiles = new Map(); let _imgShown = [];\n' + src.slice(a, b) + '\nreturn { sel: _imgSel, files: _imgFiles, setShown: (x) => { _imgShown = x; }, ins: _insertPickedImgs_, bar: _imgUpdateBar_, count: _imgTickCount_ };');
let chat = box;
const t = fn(panelEl, (m) => status.push(m), safeSendMessage_, () => chat, DT, CE, FileX, (s) => Buffer.from(s, 'base64').toString('binary'));
t.setShown(['L1', '', 'L3']);
t.bar(); assert(ui.ins.disabled && /\(0\)/.test(ui.ins.textContent), 'chưa tích → nút Chèn tắt (0)');
t.sel.add('L1'); t.sel.add('L3'); t.sel.add('LX'); t.bar();
assert.strictEqual(t.count(), 2, 'chỉ đếm ảnh đang hiện được tích (LX không hiện → bỏ)'); assert(!ui.ins.disabled && /\(2\)/.test(ui.ins.textContent) && /Bỏ chọn/.test(ui.all.textContent), 'đủ 2/2 → "Bỏ chọn tất cả"');
(async () => {
  await t.ins();
  assert.strictEqual(pasted.length, 1); assert.deepStrictEqual(pasted[0].map((f) => f.name), ['sp-1.png', 'sp-3.png'], 'dán đúng 2 ảnh theo thứ tự hiện');
  assert(/Đã chèn 2 ảnh/.test(status.pop()), 'báo đã chèn 2 ảnh'); const c1 = bgCalls;
  await t.ins(); assert.strictEqual(bgCalls, c1, 'lần 2 dùng cache, không tải lại');
  t.files.clear(); bgFail = true; pasted.length = 0; await t.ins();
  assert.strictEqual(pasted.length, 0); assert(/Không lấy được ảnh — file chưa chia sẻ/.test(status.pop()), 'tải lỗi → báo lý do, không dán');
  bgFail = false; chat = null; await t.ins(); assert(/Chưa thấy ô chat/.test(status.pop()), 'không có ô chat → báo');
  t.sel.clear(); chat = box; await t.ins(); assert(/Chưa tích ảnh nào/.test(status.pop()), 'chưa tích → báo');
  console.log('OK: pancake img pick (đếm, chèn đúng thứ tự, cache, lỗi, không ô chat)');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
