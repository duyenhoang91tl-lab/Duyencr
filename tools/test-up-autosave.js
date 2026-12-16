#!/usr/bin/env node
// Duyên 2026-12-15: tab "Up dữ liệu" — up xong là TỰ LƯU, không cần bấm "Lưu tất cả". Chạy: node tools/test-up-autosave.js
// Tách ĐÚNG hàm thật từ js/14-fn-aasplit.js (_upAddFiles, _upSetKind, _upAutoSave_) rồi chạy với đồ giả (không chép lại logic).
const fs = require('fs'), path = require('path'), vm = require('vm');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '14-fn-aasplit.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
function grab(name) {
  const re = new RegExp('(?:async )?function ' + name + '\\b'), m = re.exec(SRC); if (!m) throw new Error('không thấy hàm ' + name);
  let i = SRC.indexOf('{', m.index), d = 0; for (let j = i; j < SRC.length; j++) { if (SRC[j] === '{') d++; else if (SRC[j] === '}') { d--; if (d === 0) return SRC.slice(m.index, j + 1); } }
  throw new Error('không đóng được ' + name);
}
const CODE = ['_upAddFiles', '_upSetKind', '_upAutoSave_'].map(grab).join('\n');
function world(opts) {
  opts = opts || {};
  const ctx = { saved: [], toasts: [], renders: 0, parseDelay: opts.parseDelay || {} };
  ctx.toast = (m) => ctx.toasts.push(m); ctx.renderUploadDataTab = () => { ctx.renders++; };
  ctx._upState = { items: [], busy: !!opts.busy, seq: 0 };
  ctx._upSniffKind_ = async (f) => (/unknown/i.test(f.name) ? '' : /pos/i.test(f.name) ? 'pos' : 'base');
  ctx._upParse_ = async (it) => { if (ctx.parseDelay[it.name]) await new Promise((r) => setTimeout(r, ctx.parseDelay[it.name])); it.status = it.kind ? 'ready' : 'unknown'; it.rows = [{}]; };
  ctx._upSaveAll = async () => { ctx.saved.push(ctx._upState.items.filter((i) => i.status === 'ready').map((i) => i.name)); };
  vm.createContext(ctx); vm.runInContext(CODE + '\nthis._upAddFiles=_upAddFiles;this._upSetKind=_upSetKind;this._upAutoSave_=_upAutoSave_;', ctx);
  return ctx;
}
const F = (name) => ({ name, size: 10 + name.length });
(async () => {
  let w = world(); await w._upAddFiles([F('Base.xlsx'), F('Pos.xlsx'), F('pk.xlsx')]);
  ok(w.saved.length === 1 && w.saved[0].length === 3, 'thả 3 file → tự lưu ĐÚNG 1 lượt cho cả 3 file (không bấm gì): ' + JSON.stringify(w.saved));
  w = world(); await w._upAddFiles([F('Base.xlsx'), F('unknown.xlsx')]);
  ok(w.saved.length === 1 && w.saved[0].join() === 'Base.xlsx', 'có file chưa nhận ra loại → vẫn tự lưu file đã nhận ra, KHÔNG lưu file lạ');
  w = world(); await w._upAddFiles([F('unknown.xlsx')]);
  ok(w.saved.length === 0, 'chỉ có file chưa nhận ra loại → KHÔNG tự lưu gì');
  const it = w._upState.items[0]; await w._upSetKind(it.id, 'pos');
  ok(w.saved.length === 1 && w.saved[0].join() === 'unknown.xlsx', 'chọn loại cho file lạ xong → tự lưu luôn');
  w = world({ busy: true }); await w._upAddFiles([F('Base.xlsx')]);
  ok(w.saved.length === 0 && w._upState.items.length === 0 && w.toasts.some((m) => /Đang lưu lượt trước/.test(m)), 'đang lưu mà thả thêm → báo "đợi xong", không bỏ qua im lặng, không lưu chồng');
  w = world({ parseDelay: { 'Slow.xlsx': 60 } });
  const p1 = w._upAddFiles([F('Slow.xlsx')]); await new Promise((r) => setTimeout(r, 5)); const p2 = w._upAddFiles([F('Pos.xlsx')]);
  await Promise.all([p1, p2]); await new Promise((r) => setTimeout(r, 20));
  ok(w.saved.length === 1 && w.saved[0].length === 2, 'thả lượt 2 khi lượt 1 còn đang đọc → CHỜ đọc xong hết rồi lưu 1 lượt (2 file): ' + JSON.stringify(w.saved));
  w = world(); ok(w._upAutoSave_() === false && w.saved.length === 0, 'danh sách rỗng → không lưu');
  w = world({ busy: true }); w._upState.items.push({ id: 1, name: 'Base.xlsx', status: 'ready', kind: 'base' });
  ok(w._upAutoSave_() === false && w.saved.length === 0, 'đang lưu (busy) mà có file ready → KHÔNG gọi lưu chồng');
  const src = SRC;
  ok(/Up xong <b>tự lưu<\/b>/.test(src), 'giao diện có ghi chú "Up xong tự lưu" + nút Lưu để lưu lại file lỗi');
  process.exit(bad ? 1 : 0);
})();
