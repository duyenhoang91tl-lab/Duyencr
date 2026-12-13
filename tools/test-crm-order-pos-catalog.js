// Test Tạo đơn dùng danh mục Pancake POS (GAS posCatalog). Chạy: node tools/test-crm-order-pos-catalog.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const els = {}; const fakeEl = id => (els[id] = els[id] || { id, innerHTML: '', style: {}, textContent: '', value: '' });
['co-pick-res', 'co-code-warn'].forEach(fakeEl);
let cat, history = 0;
const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: () => {}, confirm: () => true,
  document: { getElementById: id => (id === 'xt-wrap-taodon' ? fakeEl(id) : (els[id] || null)), addEventListener() {} },
  fetch: async u => {
    if (/priceCatalogFlat/.test(u)) return { json: async () => ({ ok: true, items: [{ t: 'NHẪN TỲ HƯU', c: 'Aqua', s: '', p: 7000, sp: 9950 }] }) };
    if (/posCatalog/.test(u)) return { json: async () => cat };
    if (/posProductsFlat/.test(u)) { history++; return { json: async () => ({ ok: true, items: [{ n: 'SP TỪ ĐƠN', p: 1000000 }] }) }; }
    return { json: async () => ({ ok: true, results: [] }) };
  }, Math, Date, Number, String, Object, JSON, isFinite, setTimeout, clearTimeout, console, encodeURIComponent, Array, RegExp };
w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/99-d-crm-order.js'), 'utf8'), w);
const load = async c => { cat = c; history = 0; w._coCat.loaded = false; w._coCat.loading = false; await w._coCatLoad(); };
const P = (code, p, n) => ({ n: n || 'TRANG SỨC NHẪN TỲ HƯU TRUYỀN THỐNG ' + code, c: code, m: '', p });
(async () => {
  await load({ ok: true, configured: true, items: [P('AQUA SIZE 1', 7950000), P('AQUA SIZE 2', 8950000), P('MOON SIZE 1', 7950000), P('M10', 1, 'MẪU SỐ 10'), P('M100', 2, 'MẪU SỐ 100')] });
  ok(history === 0 && w._coCat.pos.length === 5, 'có danh mục POS → không dùng SP suy từ đơn');
  let r = w._coSearch('tỳ hư');
  ok(r.length === 1 && r.filter(x => x.live).length === 0, 'mặc định ẩn giá POS: chỉ bảng giá');
  w._coPick.usePos = true; r = w._coSearch('tỳ hư');
  ok(r.length >= 4 && !r[0].live && r.some(x => x.live && x.vnd === 8950000), 'tích Giá POS: bảng giá đứng trước, POS thêm phía sau');
  ok(w._coSearch('mẫu số 10').length === 1, '"10" không dính "100"');
  w._coPick.q = 'aqua size 2'; w._coPickRender();
  ok(/AQUA SIZE 2/.test(els['co-pick-res'].innerHTML) && /8\.950\.000/.test(els['co-pick-res'].innerHTML), 'hiện đúng chất liệu + giá POS');
  w._co = w._coBlank(); w._co.phone = '0912345678'; w._coRender();
  await load({ ok: true, configured: true, items: [{ n: 'ÁO', c: 'AO-S', m: 'S', p: 100000 }, { n: 'ÁO', c: 'AO-M', m: 'M', p: 120000 }] });
  for (const i of [0, 1, 0]) { w._coPick.list = w._coSearch('áo'); await w._coPickAdd(i); }
  ok(w._co.items.length === 2 && w._co.items[0].qty === 2 && w._co.items[0].code === 'AO-S' && w._co.items[1].note === 'M' && w._co.items[1].price === 120000, 'cùng tên khác mẫu → dòng riêng, đúng mã + giá');
  await load({ ok: true, configured: false, items: [] });
  ok(history === 1 && !w._coCat.live && w._coCat.pos.length === 1, 'chưa đặt khóa → như cũ');
  await load({ ok: false, configured: true, items: [], error: 'POS API tra ma 403' }); w._coPick.q = 'nhẫn'; w._coPickRender();
  ok(history === 1 && /403/.test(els['co-pick-res'].innerHTML) && /7\.000\.000/.test(els['co-pick-res'].innerHTML), 'POS lỗi → báo lỗi, bảng giá vẫn chạy');
  console.log('ALL CRM-ORDER-POS-CATALOG TESTS PASSED');
})();
