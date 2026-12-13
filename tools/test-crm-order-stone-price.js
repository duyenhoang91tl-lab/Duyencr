// Test Tạo đơn: SP có giá đá SAPHIA/RUBY (cột H/I bảng giá) hiện thêm giá và chọn được. Chạy: node tools/test-crm-order-stone-price.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const els = {}; const fakeEl = id => (els[id] = els[id] || { id, innerHTML: '', style: {}, textContent: '', value: '' });
['co-pick-res', 'co-code-warn'].forEach(fakeEl);
const asked = [];
const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: () => {}, confirm: () => true,
  document: { getElementById: id => (id === 'xt-wrap-taodon' ? fakeEl(id) : (els[id] || null)), addEventListener() {} },
  fetch: async u => { if (/posPrice/.test(u)) asked.push(JSON.parse(decodeURIComponent(u.split('q=')[1]))); return { json: async () => ({ ok: true, results: [{ found: true, code: 'AQ1', name: 'NHẪN TỲ HƯU AQUA' }] }) }; },
  Math, Date, Number, String, Object, JSON, isFinite, setTimeout, clearTimeout, console, encodeURIComponent, Array, RegExp };
w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/99-d-crm-order.js'), 'utf8'), w);
const list = () => [{ t: 'NHẪN TỲ HƯU', c: 'Aqua', s: 'SIZE 1', p: 7950, sp: 9950, r: 10950 }, { t: 'LẮC BẠC', c: 'Bạc', s: '', p: 450, sp: 0, r: 0 }];
(async () => {
  w._co = w._coBlank(); w._co.phone = '0912345678'; w._coRender();
  w._coCat.loaded = true; w._coCat.items = list().map(x => { x._w = w._coWords(x.t); return x; });
  const html = q => { w._coPick.q = q; w._coPickRender(); return els['co-pick-res'].innerHTML; };
  let h = html('nhẫn');
  ok(/7\.950\.000/.test(h) && /Saphia <b[^>]*>9\.950\.000/.test(h) && /Ruby <b[^>]*>10\.950\.000/.test(h), 'hiện giá mặc định + Saphia + Ruby');
  h = html('lắc');
  ok(/450\.000/.test(h) && !/Saphia|Ruby|mặc định/i.test(h), 'SP không có giá đá: chỉ giá mặc định, không ghi nhãn');
  w._coPick.list = list(); await w._coPickAdd(0, 'sp');
  let it = w._co.items[0];
  ok(it.price === 9950000 && /Đá Saphia/.test(it.note), 'chọn Saphia: đúng giá + mô tả ghi Đá Saphia');
  ok(asked[0][0].c === 'Aqua Saphia' && it.code === '' && it.codeHint.code === 'AQ1', 'mã đơn POS không có chữ Saphia → chỉ gợi ý, không tự điền');
  w._coPick.list = list(); await w._coPickAdd(0, 'r');
  ok(w._co.items.length === 2 && w._co.items[1].price === 10950000 && /Đá Ruby/.test(w._co.items[1].note), 'chọn Ruby: dòng riêng, giá Ruby');
  w._coPick.list = list(); await w._coPickAdd(0);
  it = w._co.items[2];
  ok(w._co.items.length === 3 && it.price === 7950000 && !/Saphia|Ruby/.test(it.note) && it.code === 'AQ1', 'bấm dòng như cũ: giá mặc định, tự điền mã');
  w._coPick.list = list(); await w._coPickAdd(0, 'sp');
  ok(w._co.items.length === 3 && w._co.items[0].qty === 2, 'thêm Saphia lần 2 → tăng SL đúng dòng Saphia');
  console.log('ALL CRM-ORDER-STONE-PRICE TESTS PASSED');
})();
