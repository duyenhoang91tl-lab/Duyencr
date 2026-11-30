#!/usr/bin/env node
// Test 4 mục bổ sung theo clip Pancake POS (bước 5): NV đóng hàng, Mã vận đơn, Kích thước kiện (D×R×C cm), "Chỉ thu phí nếu hoàn".
// Gồm: form Tạo đơn (js/99-d-crm-order.js) hiện đủ ô, payload gửi đúng, Miễn phí giao ⇒ tắt cờ, khớp server (gas/35_CrmOrder.gs),
// picker NV đóng hàng (js/99-f), chi tiết + phiếu in (js/99-d-crm-orders.js). Chạy: node tools/test-crm-order-extra-fields.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const rd = f => fs.readFileSync(path.join(root, f), 'utf8');
// server
// hàm SĐT THẬT trích từ gas_v13.js (không dùng bản giả: _crmOrderNormalize_ nay kiểm SĐT hợp lệ)
const g = {}; vm.createContext(g); require('./_gas-fn').load(g, ['normPhone_', 'isValidVnPhone_']); vm.runInContext(rd('gas/35_CrmOrder.gs'), g);
// web tạo đơn (+ picker)
const els = {}; const el = id => (els[id] = els[id] || { id, innerHTML: '', style: {}, textContent: '', disabled: false, checked: true, parentNode: { style: {} } });
const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: () => {}, confirm: () => true,
  document: { getElementById: id => els[id] || (id === 'xt-wrap-taodon' ? el(id) : null), addEventListener() {} }, fetch: async () => ({ json: async () => ({}) }),
  Math, Date, Number, String, Object, JSON, isFinite, setTimeout, console, encodeURIComponent };
w.window = w; vm.createContext(w); vm.runInContext(rd('js/99-d-crm-order.js'), w); vm.runInContext(rd('js/99-f-crm-order-pick.js'), w);
const S = extra => Object.assign({ phone: '0912345678', items: [{ name: 'SP', qty: 1, price: 100000 }] }, extra || {});

// 1) trạng thái mặc định có đủ 6 trường mới
const b = w._coBlank();
ok(b.shipCode === '' && b.packerName === '' && b.dimL === '' && b.dimW === '' && b.dimH === '' && b.shipOnlyIfReturn === false, 'trạng thái mặc định có shipCode, packerName, dimL/W/H, shipOnlyIfReturn');
// 2) payload gửi đúng + server hiểu
let P = w._coPayload(S({ shipCode: ' GHN123 ', packerName: 'Kho An', dimL: '30', dimW: '20,5', dimH: 10, shipOnlyIfReturn: true, shipFee: 40000 }));
ok(P.shipCode === 'GHN123' && P.packerName === 'Kho An' && P.dimL === 30 && P.dimH === 10 && P.shipOnlyIfReturn === true, 'payload: mã vận đơn (cắt khoảng trắng), NV đóng hàng, kích thước, cờ: ' + JSON.stringify([P.shipCode, P.packerName, P.dimL, P.dimW, P.dimH, P.shipOnlyIfReturn]));
let n = g._crmOrderNormalize_(P).order;
ok(n.shipCode === 'GHN123' && n.packerName === 'Kho An' && n.dims === '30x20.5x10' && n.shipOnlyIfReturn === true && n.total === 140000, 'server nhận payload web: dims=30x20.5x10, cờ bật, tiền KHÔNG đổi (140.000): ' + JSON.stringify([n.dims, n.shipOnlyIfReturn, n.total]));
P = w._coPayload(S({ freeShip: true, shipOnlyIfReturn: true, shipFee: 40000 }));
ok(P.shipOnlyIfReturn === false && g._crmOrderNormalize_(P).order.shipOnlyIfReturn === false, 'miễn phí giao ⇒ payload tắt cờ hoàn phí');
P = w._coPayload(S({ dimL: -3, dimW: 'abc' })); ok(P.dimL === 0 && P.dimW === 0 && g._crmOrderNormalize_(P).order.dims === '', 'kích thước âm/chữ → 0, không lưu');
// 3) form hiện đủ ô
w._co = w._coBlank(); w._coRender();
const html = (els['xt-wrap-taodon'] || {}).innerHTML || '';
ok(html.length > 1000, 'form Tạo đơn dựng được (' + html.length + ' ký tự)');
['id="co-f-shipCode"', 'id="co-f-packerName"', 'id="co-f-dimL"', 'id="co-f-dimW"', 'id="co-f-dimH"', 'id="co-soir"', 'Mã vận đơn', 'NV đóng hàng', 'Kích thước kiện', 'Chỉ thu phí nếu hoàn'].forEach(k => ok(html.indexOf(k) >= 0, 'form có ' + k));
ok(/id="co-f-packerName" data-cop="packerName"/.test(html), 'NV đóng hàng là ô CHỌN có tìm kiếm (picker), không phải ô chữ thường');
// 4) Miễn phí giao ⇒ tắt + khoá ô hoàn phí; bỏ miễn phí ⇒ mở lại
w._co.shipOnlyIfReturn = true; els['co-soir'] = { disabled: false, checked: true, parentNode: { style: {} } };
w._coFreeShipChg(true);
ok(w._co.freeShip === true && w._co.shipOnlyIfReturn === false && els['co-soir'].disabled === true && els['co-soir'].checked === false && els['co-soir'].parentNode.style.opacity === '.5', 'tick Miễn phí giao: bỏ tick + khoá ô hoàn phí');
w._coFreeShipChg(false); ok(w._co.freeShip === false && els['co-soir'].disabled === false && els['co-soir'].parentNode.style.opacity === '', 'bỏ Miễn phí giao: mở khoá lại');
w._co = Object.assign(w._coBlank(), { freeShip: true }); w._coRender();
ok(/id="co-soir"[^>]*disabled/.test((els['xt-wrap-taodon'] || {}).innerHTML), 'dựng lại form khi đang Miễn phí giao: ô hoàn phí bị khoá');
// 5) giữ NV đóng hàng khi tạo đơn mới liên tiếp (cùng ca đóng hàng)
w._co = Object.assign(w._coBlank(), { packerName: 'Kho An', shipCode: 'X1', dimL: 5 }); w._coNew();
ok(w._co.packerName === 'Kho An' && w._co.shipCode === '' && w._co.dimL === '', 'Đơn mới: giữ NV đóng hàng, xoá mã vận đơn + kích thước');
// 6) chi tiết đơn + phiếu in
const reg = {}; const t = { console, Date, JSON, Math, Number, String, Object, Array, setTimeout, encodeURIComponent, Error, gsUrl: 'x', localStorage: { getItem: () => null },
  registerExtraTab: (id, l, f) => { reg[id] = f; }, uiConfirm: async () => true, switchTab() {}, document: { querySelector: () => null, createElement: () => ({}), getElementById: () => null }, fetch: async () => ({ json: async () => ({}) }) };
vm.createContext(t); vm.runInContext(rd('js/99-d-crm-orders.js'), t);
const O = { orderId: 'CRM261129-0001', status: 'Mới', createdAt: 1, phone: '912345678', custName: 'Lan', items: [{ name: 'A', qty: 1, price: 1000, discount: 0, amount: 1000 }], shipCode: 'GHN123', packerName: 'Kho An', dims: '30x20.5x10', shipOnlyIfReturn: true, total: 1000, due: 1000, paid: 0, gross: 1000 };
const d = vm.runInContext('_croDetailHtml', t)(O);
ok(d.indexOf('Kích thước (cm)') >= 0 && d.indexOf('30 × 20.5 × 10') >= 0 && d.indexOf('Chỉ thu nếu hoàn') >= 0 && d.indexOf('GHN123') >= 0 && d.indexOf('Kho An') >= 0, 'chi tiết đơn hiện kích thước 30 × 20.5 × 10, phí ship chỉ thu nếu hoàn, mã vận đơn, NV đóng hàng');
const d2 = vm.runInContext('_croDetailHtml', t)(Object.assign({}, O, { dims: '', shipOnlyIfReturn: false }));
ok(d2.indexOf('Kích thước (cm)') < 0 && d2.indexOf('Chỉ thu nếu hoàn') < 0, 'đơn không có kích thước/cờ: không hiện dòng thừa');
console.log('ALL CRM ORDER EXTRA FIELDS TESTS PASSED');
