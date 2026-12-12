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
  console.log('ALL CRM-ORDER-COPY TESTS PASSED');
})();
