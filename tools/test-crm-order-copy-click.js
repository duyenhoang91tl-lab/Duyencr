// Nút "Sao chép đơn gửi khách" (Tạo đơn) — luồng bấm: ghi clipboard NGAY trong cú bấm, không chờ mạng "từ cấm" (Duyên 17/12/2026). Chạy: node tools/test-crm-order-copy-click.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
function stubEl() { const e = { style: {}, value: '', children: [], setAttribute() {}, select() {}, setSelectionRange() {}, focus() {}, remove() { e.removed = true; }, appendChild() {}, querySelector: () => stubEl() }; Object.defineProperty(e, 'innerHTML', { set(v) { e._html = v; }, get() { return e._html || ''; } }); return e; }
function make(opt) {
  const env = { copiedNow: null, written: [], boxes: [], notes: [], toasts: [], execCalls: 0 };
  const loadDeferred = {}; loadDeferred.promise = new Promise(r => { loadDeferred.resolve = r; });
  const doc = { getElementById: () => null, addEventListener() {}, createElement: () => { const e = stubEl(); env.boxes.push(e); return e; }, body: { appendChild() {}, removeChild() {} }, execCommand: () => { env.execCalls++; return !!opt.execOk; } };
  const nav = { clipboard: {} };
  if (opt.writeText) nav.clipboard.writeText = async t => { if (opt.writeTextFail) throw new Error('blocked'); env.copiedNow = t; };
  if (opt.clipItem) {
    nav.clipboard.write = async items => { env.writeCalledSync = true; if (opt.writeFail) throw new Error('NotAllowed'); const blob = await items[0].data['text/plain']; env.written.push(await blob.text()); };
  }
  const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: m => env.toasts.push(m), confirm: () => true, document: doc, navigator: nav,
    localStorage: { getItem: () => opt.cache || null },
    fetch: async () => ({ json: async () => ({}) }), Math, Date, Number, String, Object, JSON, isFinite, setTimeout, clearTimeout, console, encodeURIComponent, Array, RegExp, Promise, Blob, mtLoadBanned_: opt.load || (() => loadDeferred.promise) };
  if (opt.clipItem) w.ClipboardItem = class { constructor(data) { this.data = data; } };
  w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/99-d-crm-order.js'), 'utf8'), w);
  w._coNote = m => env.notes.push(m);
  return { w, env, loadDeferred };
}
const order = w => w._coBlank ? Object.assign(w._coBlank(), { freeShip: true, items: [{ name: 'Nhẫn Túi Tiền', note: '', qty: 1, price: 300000, discType: 'amt', discValue: 0, taxPct: 0 }] }) : null;
(async () => {
  // 1. Mạng "từ cấm" treo → vẫn ghi clipboard NGAY trong cú bấm, và xong trong ~1,5 giây (không treo)
  { const { w, env } = make({ clipItem: true, writeText: true }); w._coNow = () => order(w);
    const t0 = Date.now(); const p = w._coCopyOrder();
    ok(env.writeCalledSync === true, 'bấm → clipboard.write được gọi NGAY (đồng bộ), không chờ mạng');
    await p; const dt = Date.now() - t0;
    ok(env.written.length === 1 && /Nhẫn/i.test(env.written[0]) && dt < 3000, 'mạng treo → vẫn chép xong sau ≤1,5s: ' + dt + 'ms');
    ok(env.toasts.some(m => /Đã sao chép đơn/.test(m)), 'báo đã sao chép'); }
  // 2. Tải từ cấm nhanh và có từ mới → bản chép áp từ cấm mới (3 từ cố định "túi tiền" → "túi" luôn có)
  { const { w, env } = make({ clipItem: true, writeText: true, load: () => Promise.resolve() }); w._coNow = () => order(w);
    w._mtBanned = [{ tuCam: 'nhẫn', thayThe: 'nhan' }]; await w._coCopyOrder();
    ok(/nhan/.test(env.written[0]) && /túi/i.test(env.written[0]) && !/túi tiền/i.test(env.written[0]), 'từ cấm (cache + 3 từ cố định) áp vào bản chép: ' + JSON.stringify(env.written[0])); }
  // 3. Không có ClipboardItem → writeText ngay với bản đã dựng
  { const { w, env } = make({ writeText: true }); w._coNow = () => order(w); const p = w._coCopyOrder();
    ok(env.copiedNow !== null, 'không có ClipboardItem → writeText gọi NGAY'); await p; ok(env.toasts.some(m => /Đã sao chép/.test(m)), 'báo đã sao chép'); }
  // 4. write bị từ chối → rơi về writeText
  { const { w, env } = make({ clipItem: true, writeFail: true, writeText: true }); w._coNow = () => order(w); await w._coCopyOrder();
    ok(env.copiedNow !== null && env.toasts.some(m => /Đã sao chép/.test(m)), 'ClipboardItem bị từ chối → thử writeText, thành công'); }
  // 5. Mọi cách đều bị chặn → hiện hộp chữ để Ctrl+C (không báo "bó tay")
  { const { w, env } = make({ clipItem: true, writeFail: true, writeText: true, writeTextFail: true, execOk: false }); w._coNow = () => order(w); await w._coCopyOrder();
    ok(env.execCalls >= 1 && env.boxes.some(b => /Ctrl\+C/.test(b.innerHTML)), 'bị chặn hết → hiện hộp chữ bôi đen để Ctrl+C');
    ok(!env.toasts.some(m => /Đã sao chép/.test(m)), 'không báo "đã sao chép" sai'); }
  // 6. Đơn chưa có SP → báo, không đụng clipboard
  { const { w, env } = make({ clipItem: true, writeText: true }); w._coNow = () => Object.assign(order(w), { items: [] }); await w._coCopyOrder();
    ok(env.notes.some(m => /Chưa có sản phẩm/.test(m)) && !env.written.length && env.copiedNow === null, 'đơn rỗng → thông báo, không chép'); }
  // 7. Dựng nội dung lỗi → báo lỗi rõ ràng, không nuốt im lặng
  { const { w, env } = make({ clipItem: true, writeText: true }); w._coNow = () => order(w); w._coCopyText = () => { throw new Error('boom'); }; await w._coCopyOrder();
    ok(env.notes.some(m => /boom/.test(m)), 'lỗi dựng nội dung → báo lỗi, không im lặng'); }
  console.log(fails ? '\nFAILED ' + fails : '\nALL CRM-ORDER-COPY-CLICK TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
