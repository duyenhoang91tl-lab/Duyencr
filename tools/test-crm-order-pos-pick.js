// Test ô chọn SP ở màn Tạo đơn: SP NGUỒN (không có ở DANH_MUC) lấy từ đơn POS (GAS posProductsFlat), giá ĐỒNG. Chạy: node tools/test-crm-order-pos-pick.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const els = {}; const fakeEl = id => (els[id] = els[id] || { id, innerHTML: '', style: {}, textContent: '', value: '' });
['co-pick-res', 'co-code-warn'].forEach(fakeEl);
let posReply = null, posThrows = false, asked = [];
const flat = { ok: true, items: [{ t: 'VÒNG TAY BẠC', m: '', c: 'Bạc', s: '54', p: 450 }, { t: 'LẮC MẢNH VIÊN MÃN MẪU SỐ 10', m: '', c: '', s: '', p: 5550 }] };   // DANH_MUC co 1 SP "LAC MANH VIEN MAN MAU SO 10" (nghin dong)
const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: () => {}, confirm: () => true,
  document: { getElementById: id => (id === 'xt-wrap-taodon' ? fakeEl(id) : (els[id] || null)), addEventListener() {} },
  fetch: async u => {
    if (/priceCatalogFlat/.test(u)) return { json: async () => flat };
    if (/posProductsFlat/.test(u)) { if (posThrows) throw new Error('mang'); return { json: async () => posReply }; }
    if (/posPrice/.test(u)) { asked.push(u); return { json: async () => ({ ok: true, results: [{ found: false }] }) }; }
    return { json: async () => ({}) };
  }, Math, Date, Number, String, Object, JSON, isFinite, setTimeout, clearTimeout, console, encodeURIComponent, Array, RegExp };
w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(root, 'js/99-d-crm-order.js'), 'utf8'), w);
const POS = { ok: true, items: [
  { n: 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10', c: 'LMVM10', p: 5550000, d: '2026-12-11' },
  { n: 'TRANG SỨC NHẪN 4 LÁ MẪU SỐ 10', c: 'N4L10', p: 5550000, d: '2026-12-09' },
  { n: 'CHARM LẺ GIÁ NHỎ', c: '', p: 80000, d: '2026-12-01' },
  { n: 'TRANG SỨC NHẪN 4 LÁ MẪU SỐ 100', c: 'N4L100', p: 9990000, d: '2026-12-08' },
  { n: 'VÒNG TAY BẠC', c: 'VTB', p: 450000, d: '2026-12-02' } ] };
(async () => {
  posReply = POS; w._coCat.loaded = false; w._coCat.loading = false;
  await w._coCatLoad();
  ok(w._coCat.loaded && w._coCat.pos.length === 5, 'tải bảng giá + SP POS');
  let r = w._coSearch('nhẫn 4 lá mẫu số 10');
  ok(r.length === 1 && r[0].pos && r[0].vnd === 5550000 && r[0].code === 'N4L10', 'tìm NHẪN 4 LÁ mẫu số 10 → SP POS 5.550.000đ, mã N4L10 (không dính "mẫu số 100")');
  r = w._coSearch('vòng tay bạc');
  ok(r.length === 2 && r[0].pos && r[0].vnd === 450000 && !r[1].pos && r[1].p === 450, 'SP trùng tên: giá đơn POS đứng trước, dòng bảng giá có chất liệu/size vẫn còn');
  w._coCat.items[0].c = ''; w._coCat.items[0].s = '';
  r = w._coSearch('vòng tay bạc');
  ok(r.length === 1 && r[0].pos, 'dòng bảng giá trùng tên, không chất liệu/size/giá đá → bỏ, lấy giá đơn POS');
  w._coCat.items[0].c = 'Bạc'; w._coCat.items[0].s = '54';
  w._co = w._coBlank(); w._co.phone = '0912345678'; w._coRender();
  w._coPick.list = w._coSearch('nhẫn 4 lá mẫu số 10');
  await w._coPickAdd(0);
  const it = w._co.items[0];
  ok(it.name === 'TRANG SỨC NHẪN 4 LÁ MẪU SỐ 10' && it.price === 5550000 && it.code === 'N4L10' && it.codeSrc === 'pos', 'thêm vào đơn: tên, giá 5.550.000đ, mã tự điền từ POS');
  ok(asked.length === 0, 'đã có mã → không gọi posPrice thừa');
  w._coPick.list = w._coSearch('nhẫn 4 lá mẫu số 10'); await w._coPickAdd(0);
  ok(w._co.items.length === 1 && w._co.items[0].qty === 2, 'thêm lần 2 → tăng SL, không trùng dòng');
  // giá nhỏ: 80.000đ không bị nhân 1000
  w._coPick.list = w._coSearch('charm lẻ giá nhỏ'); ok(w._coPick.list.length === 1, 'tìm charm giá nhỏ');
  await w._coPickAdd(0);
  ok(w._co.items[1].price === 80000, 'giá POS 80.000đ giữ nguyên (không ×1000)');
  ok(asked.length === 1, 'SP POS không có mã → hỏi posPrice gợi ý mã');
  w._coPick.q = 'nhẫn 4 lá mẫu số 10'; w._coPickRender();
  ok(/5\.550\.000/.test(els['co-pick-res'].innerHTML) && /giá đơn POS 09\/12\/2026/.test(els['co-pick-res'].innerHTML), 'danh sách hiện giá + ngày đơn POS');
  // SP nguồn chưa có đơn giá cột T → GAS trả f:1 (giá sau giảm) → nhãn phải ghi rõ
  posReply = { ok: true, items: [{ n: 'TRANG SỨC LẮC MẢNH VIÊN MÃN MẪU SỐ 10', c: 'LMVM -10K', p: 5550000, d: '2026-12-10', f: 1 }] }; w._coCat.loaded = false; await w._coCatLoad();
  w._coPick.q = 'viên mãn'; w._coPickRender();
  ok(/5\.550\.000/.test(els['co-pick-res'].innerHTML) && /giá SAU GIẢM đơn POS 10\/12\/2026/.test(els['co-pick-res'].innerHTML), 'SP POS dùng giá sau giảm (f) → nhãn "giá SAU GIẢM đơn POS"');
  // tên cột I đủ chất liệu + size: mỗi mẫu 1 dòng, xếp theo tên, gõ dở vẫn ra, tên khác mã không gộp
  posReply = { ok: true, items: ['MOON SIZE 1', 'AQUA SIZE 2', 'AQUA SIZE 1'].map((v, i) => ({ n: 'NHẪN TỲ HƯU ' + v, c: 'C' + i, p: 7950000 + i, d: '2026-12-0' + (i + 1) })) }; w._coCat.loaded = false; await w._coCatLoad();
  r = w._coSearch('tỳ hư');
  ok(r.map(x => x.t.replace('NHẪN TỲ HƯU ', '')).join('|') === 'AQUA SIZE 1|AQUA SIZE 2|MOON SIZE 1', 'đủ chất liệu + size, xếp theo tên');
  w._coPick.q = 'tỳ hưu aqua'; w._coPickRender();
  ok(/C2 · giá đơn POS 03\/12\/2026/.test(els['co-pick-res'].innerHTML), 'hiện mã + ngày đơn');
  // POS lỗi / mạng lỗi → bảng giá vẫn chạy
  posReply = { ok: false, error: 'x' }; w._coCat.loaded = false; await w._coCatLoad();
  ok(w._coCat.loaded && w._coCat.pos.length === 0 && w._coSearch('vòng tay bạc').length === 1, 'GAS lỗi → bỏ qua SP POS, bảng giá vẫn dùng được');
  posThrows = true; w._coCat.loaded = false; await w._coCatLoad();
  ok(w._coCat.loaded && w._coCat.pos.length === 0, 'mất mạng khi tải POS → không làm hỏng bảng giá');
  console.log('ALL CRM-ORDER-POS-PICK TESTS PASSED');
})();
