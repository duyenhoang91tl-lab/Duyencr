// Test (2026-12-10): Zalo AI "Tìm ảnh sản phẩm" — tích chọn + chèn ảnh vào ô chat (song song với Pancake AI). Chạy: node tools/test-zalo-img-pick.js
const fs = require('fs'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../extension-zalo/zalo-content.js', 'utf8');
const a = src.indexOf('function _zaiB64ToImgFile_('), b = src.indexOf('// ── MAU TIN NHAN TU VAN'); assert(a > 0 && b > a, 'thiếu khối hàm chèn ảnh');
const status = [], pasted = [], ui = { zaiimg_ins: { textContent: '', disabled: false }, zaiimg_all: { textContent: '' } };
const document = { getElementById: (id) => ui[id.replace('-', '_')] || null };
const box = { focus() {}, dispatchEvent(ev) { pasted.push(ev.files); return true; } };
let bgFail = false, bgCalls = 0, chat = box;
const _zaiImgCall_ = async () => { bgCalls++; return bgFail ? { ok: false, error: 'file chưa chia sẻ' } : { ok: true, data: { image: { base64: Buffer.from('xyz').toString('base64'), mimeType: 'image/png' } } }; };
class DT { constructor() { this.files = []; this.items = { add: (f) => this.files.push(f) }; } } class CE { constructor(t, o) { this.files = o.clipboardData.files; } } class FileX { constructor(p, name, o) { this.name = name; this.type = o.type; } }
const fn = new Function('document', 'findZaloComposeInput_', '_zaiImgStatus_', '_zaiImgCall_', 'DataTransfer', 'ClipboardEvent', 'File', 'atob',
  'const _zaiImgSel = new Set(), _zaiImgFiles = new Map(); let _zaiImgShown = [];\n' + src.slice(a, b) + '\nreturn { sel: _zaiImgSel, files: _zaiImgFiles, setShown: (x) => { _zaiImgShown = x; }, ins: _zaiInsertPickedImgs_, bar: _zaiImgUpdateBar_, count: _zaiImgTickCount_, paste: _zaiPasteFiles_ };');
const t = fn(document, () => chat, (m) => status.push(m), _zaiImgCall_, DT, CE, FileX, (s) => Buffer.from(s, 'base64').toString('binary'));
t.setShown(['L1', '', 'L3']); t.bar(); assert(ui.zaiimg_ins.disabled && /\(0\)/.test(ui.zaiimg_ins.textContent), 'chưa tích → Chèn tắt');
t.sel.add('L1'); t.sel.add('L3'); t.sel.add('LX'); t.bar(); assert.strictEqual(t.count(), 2); assert(/\(2\)/.test(ui.zaiimg_ins.textContent) && /Bỏ chọn/.test(ui.zaiimg_all.textContent));
(async () => {
  await t.ins(); assert.strictEqual(pasted.length, 1); assert.deepStrictEqual(pasted[0].map((f) => f.name), ['sp-1.png', 'sp-3.png']); assert(/Đã chèn 2 ảnh/.test(status.pop()));
  const c1 = bgCalls; await t.ins(); assert.strictEqual(bgCalls, c1, 'lần 2 dùng cache');
  t.files.clear(); bgFail = true; pasted.length = 0; await t.ins(); assert.strictEqual(pasted.length, 0); assert(/Không lấy được ảnh — file chưa chia sẻ/.test(status.pop()));
  bgFail = false; chat = null; await t.ins(); assert(/Chưa thấy ô chat/.test(status.pop())); assert.strictEqual(t.paste([1]), false, 'api.insert trả false khi không có ô chat');
  t.sel.clear(); chat = box; await t.ins(); assert(/Chưa tích ảnh nào/.test(status.pop()));
  assert.strictEqual(t.paste([new FileX([], 'a.png', { type: 'image/png' })]), true, 'api.insert dán được khi có ô chat');
  console.log('OK: zalo img pick (đếm, chèn đúng thứ tự, cache, lỗi, không ô chat, api.insert)');
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
