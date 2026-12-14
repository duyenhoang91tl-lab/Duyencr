// Sao chép đơn gửi khách ở Tạo đơn (js/99-d-crm-order.js) — CÙNG mẫu Pancake AI. Chạy: node tools/test-crm-order-copy.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
let copied = null, toasts = [];
const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: m => toasts.push(m), confirm: () => true,
  document: { getElementById: () => null, addEventListener() {} }, navigator: { clipboard: { writeText: async t => { copied = t; } } },
  fetch: async () => ({ json: async () => ({}) }), Math, Date, Number, String, Object, JSON, isFinite, setTimeout, clearTimeout, console, encodeURIComponent, Array, RegExp };
w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/99-d-crm-order.js'), 'utf8'), w);
const O = (x) => Object.assign(w._coBlank(), x);
(async () => {
  // đúng mẫu Duyên: khách + địa chỉ + dòng SP + Tổng sau giảm + Freeship
  let o = O({ phone: '0979766576', custName: 'My Dung Luu', gender: 'Nữ', address: '244 nguyễn thái học', province: 'Hà Nội', freeShip: true,
    items: [{ name: 'TRANG SỨC CUỐN 5 NGỌC LAM THUỶ', note: 'Ngọc lam · size 54', qty: 1, price: 4950000, discType: 'pct', discValue: 10, taxPct: 0 },
            { name: 'Mix bi vàng 10k', note: '', qty: 2, price: 380000, discType: 'amt', discValue: 0, taxPct: 0 }] });
  let t = w._coCopyText(o, []);
  const L = t.split('\n');
  ok(L[0] === 'Chị My Dung Luu 0979766576', 'dòng khách: xưng hô + tên + SĐT');
  ok(L[1] === 'Địa chỉ: 244 nguyễn thái học, Hà Nội', 'dòng địa chỉ');
  ok(L[2] === 'Cuốn 5 ngọc lam thuỷ ngọc lam size 54 4.950k giảm 10% còn 4.455k', 'SP: bỏ "trang sức", viết hoa đầu câu, giảm % còn');
  ok(L[3] === 'Mix bi vàng 10k 380x2 = 760k', 'SP nhiều cái: 380x2 = 760k (số nhân không kèm k)');
  ok(L[4] === 'Tổng sau giảm: 5.215k', 'có giảm → "Tổng sau giảm"');
  ok(L[5] === 'Freeship' && L.length === 6, 'Freeship; không thêm "Tổng cộng" khi trùng');
  // không giảm → "Báo giá"; có ship → Phí ship + Tổng cộng
  o = O({ items: [{ name: 'Nhẫn A', qty: 1, price: 500000 }], freeShip: false, shipFee: 40000 });
  t = w._coCopyText(o, '');
  ok(t === 'Nhẫn a 500k\nBáo giá: 500k\nPhí ship: 40k\nTổng cộng: 540k', 'không giảm → Báo giá; có ship → Phí ship + Tổng cộng');
  // giảm tiền dòng
  o = O({ freeShip: true, items: [{ name: 'Nhẫn B', qty: 1, price: 1000000, discType: 'amt', discValue: 100000 }] });
  ok(/Nhẫn b 1\.000k giảm 100k còn 900k/.test(w._coCopyText(o, [])), 'giảm tiền dòng: "giảm 100k còn 900k"');
  // giảm giá cả đơn
  o = O({ freeShip: true, discType: 'pct', discValue: 10, items: [{ name: 'Nhẫn C', qty: 1, price: 1000000 }] });
  ok(/Tổng sau giảm: 900k/.test(w._coCopyText(o, [])), 'giảm cả đơn → Tổng sau giảm');
  // đã chuyển khoản
  o = O({ freeShip: true, paid: 500000, items: [{ name: 'Nhẫn D', qty: 1, price: 500000 }] });
  ok(/ĐÃ CHUYỂN FULL$/.test(w._coCopyText(o, [])), 'chuyển đủ → ĐÃ CHUYỂN FULL');
  // từ cấm: 3 từ cố định + danh sách sheet
  o = O({ freeShip: true, items: [{ name: 'Charm thiên lộc', note: 'túi tiền', qty: 1, price: 100000 }, { name: 'Vòng may mắn', qty: 1, price: 100000 }] });
  t = w._coCopyText(o, [{ tuCam: 'may mắn', thayThe: 'MM' }]);
  ok(/Charm tl túi 100k/i.test(t) && /Vòng mm 100k/i.test(t), 'từ cấm cố định (thiên lộc→TL, túi tiền→túi) + từ cấm sheet được thay');
  // đơn rỗng
  ok(w._coCopyText(O({}), []) === '', 'chưa có SP → rỗng');
  // nút: chép vào clipboard + báo
  w._co = O({ freeShip: true, items: [{ name: 'Nhẫn E', qty: 1, price: 250000 }] });
  await w._coCopyOrder();
  ok(copied === 'Nhẫn e 250k\nBáo giá: 250k\nFreeship', 'bấm nút → chép đúng nội dung vào clipboard');
  ok(toasts.some(m => /Đã sao chép/.test(m)), 'báo đã sao chép');
  // LƯU ĐƠN → TỰ chép đơn (13/12): chữ dựng từ form TRƯỚC khi lưu; đơn trùng không đè clipboard; clipboard bị chặn → báo dùng nút
  w._coValidate = () => ''; w._coRender = () => {}; w._coMsgRender = () => {};
  const form = () => O({ freeShip: true, items: [{ name: 'Nhẫn F', qty: 1, price: 300000 }] });
  copied = null; toasts.length = 0; w._co = form(); w._coPost = async () => { w._co.items = []; return { ok: true, order: { orderId: 'D1' } }; };   // form đổi sau khi lưu → vẫn chép đúng bản lúc bấm Lưu
  await w._coSave();
  ok(copied === 'Nhẫn f 300k\nBáo giá: 300k\nFreeship', 'lưu xong → TỰ chép đơn vào clipboard');
  ok(toasts.some(m => /Đã lưu đơn D1/.test(m) && /đã sao chép/.test(m)), 'toast báo đã lưu + đã sao chép');
  copied = 'CU'; toasts.length = 0; w._co = form(); w._coPost = async () => ({ ok: true, duplicate: true, order: { orderId: 'D2' } });
  await w._coSave();
  ok(copied === 'CU', 'đơn trùng (lưu trước đó) → KHÔNG đè clipboard');
  copied = 'CU'; w._co = form(); w._coPost = async () => ({ ok: false, error: 'lỗi' });
  await w._coSave();
  ok(copied === 'CU', 'lưu lỗi → không chép');
  w.navigator.clipboard.writeText = async () => { throw new Error('blocked'); }; w.document.createElement = () => { throw new Error('no dom'); };
  toasts.length = 0; w._co = form(); w._coPost = async () => ({ ok: true, order: { orderId: 'D3' } });
  await w._coSave();
  ok(toasts.some(m => /Đã lưu đơn D3/.test(m) && /Sao chép đơn/.test(m)), 'clipboard bị chặn → toast chỉ nút "Sao chép đơn", đơn vẫn lưu');
  console.log('ALL CRM-ORDER-COPY TESTS PASSED');
})();
