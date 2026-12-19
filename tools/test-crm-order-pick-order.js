// Test thứ tự kết quả tìm SP + dòng mới chọn lên trên cùng ở màn Tạo đơn (js/99-d-crm-order.js).
// Yêu cầu Duyên 2026-12-17: cùng 1 dòng sản phẩm (VD dây chuyền vàng) thì giá nhỏ lên trên; chọn SP xong thì dòng mới chọn nằm trên cùng.
// Chạy: node tools/test-crm-order-pick-order.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const els = {};
const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: () => {}, confirm: () => true,
  document: { getElementById: id => (els[id] = els[id] || { id, innerHTML: '', style: {}, value: '' }), createElement: () => ({ style: {} }), body: { appendChild() {} }, addEventListener() {} },
  window: { innerHeight: 800 }, fetch: async () => ({ json: async () => ({ ok: true, results: [] }) }), Math, Date, Number, String, Object, JSON, isFinite, setTimeout, console, encodeURIComponent, Array };
vm.createContext(w);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/99-d-crm-order.js'), 'utf8'), w);
w._co = w._coBlank(); w._co.phone = '0912345678';
// bảng giá theo đúng ảnh Duyên gửi (giá nghìn đồng); thứ tự bảng giá: size 1,2,3,4,8 / 14K / 18K như trong ảnh
const day = (c, s, p) => ({ t: 'TRANG SỨC DÂY CHUYỀN MẪU V', m: '', c, s, mau: '', p });
const V = [day('VÀNG 10K', 'VÀNG 10K SIZE 1', 4550), day('VÀNG 10K', 'VÀNG 10K SIZE 2', 4950), day('VÀNG 10K', 'VÀNG 10K SIZE 3', 5550), day('VÀNG 10K', 'VÀNG 10K SIZE 4', 6550), day('VÀNG 10K', 'VÀNG 10K SIZE 8', 4050), day('VÀNG 14K', 'VÀNG 14K SIZE 1', 4550), day('VÀNG 18K', 'VÀNG 18K SIZE 1', 2450)];
const other = [{ t: 'VÒNG CỔ HỔ LY LỘC NHƯ Ý', m: '', c: 'VÀNG 10K', s: 'KHÁC', mau: '', p: 8500 }, { t: 'VÒNG CỔ HỔ LY LỘC NHƯ Ý', m: '', c: '', s: '', mau: '', p: 9900 }, { t: 'VÒNG CỔ NHƯ Ý NGUYÊN MẪU', m: '', c: 'VÀNG 10K', s: '', mau: '', p: 6550 }];
const prep = l => l.map(x => Object.assign({ _w: w._coWords([x.t, x.m, x.n, x.c, x.s, x.mau].join(' ')) }, x));
w._coCat.loaded = true; w._coCat.items = prep(V.concat(other));
const sizes = r => r.map(x => x.s);

// 1) cùng dòng sản phẩm: giá nhỏ lên trên
let r = w._coSearch('dây chuyền');
ok(r.length === 7 && r.every(x => x.t === 'TRANG SỨC DÂY CHUYỀN MẪU V'), 'tìm "dây chuyền": đủ 7 dòng, cùng 1 sản phẩm');
ok(JSON.stringify(r.map(x => x.p)) === JSON.stringify([2450, 4050, 4550, 4550, 4950, 5550, 6550]), 'giá tăng dần: ' + r.map(x => x.p).join(','));
ok(r[0].s === 'VÀNG 18K SIZE 1' && r[1].s === 'VÀNG 10K SIZE 8', 'size 8 (4.050.000) đứng trên size 1 (4.550.000)');
ok(r[2].s === 'VÀNG 10K SIZE 1' && r[3].s === 'VÀNG 14K SIZE 1', 'giá bằng nhau giữ thứ tự bảng giá (10K trước 14K)');
// 2) nhiều sản phẩm: giữ thứ tự nhóm theo bảng giá, chỉ sắp trong từng nhóm
r = w._coSearch('vàng');
const names = r.map(x => x.t).filter((n, i, a) => a.indexOf(n) === i);
ok(names.join('|') === 'TRANG SỨC DÂY CHUYỀN MẪU V|VÒNG CỔ HỔ LY LỘC NHƯ Ý|VÒNG CỔ NHƯ Ý NGUYÊN MẪU' && r.length === 9, 'nhóm sản phẩm giữ thứ tự bảng giá, không mất dòng');
r = w._coSearch('hổ ly');
ok(r.length === 2 && r[0].p === 8500 && r[1].p === 9900, 'Vòng cổ Hổ Ly: 8.500.000 trước 9.900.000');
r = w._coSearch('như ý');
ok(r.map(x => x.t).join('|') === 'VÒNG CỔ HỔ LY LỘC NHƯ Ý|VÒNG CỔ HỔ LY LỘC NHƯ Ý|VÒNG CỔ NHƯ Ý NGUYÊN MẪU', 'tìm chung: nhóm không bị trộn, mỗi nhóm sắp theo giá');
// 3) SP chưa có giá xếp cuối nhóm; không mất dòng nào quá giới hạn cũ 12
w._coCat.items = prep([{ t: 'A', m: '', c: '', s: 'x1', mau: '', p: 0 }, { t: 'A', m: '', c: '', s: 'x2', mau: '', p: 100 }, { t: 'A', m: '', c: '', s: 'x3', mau: '', p: 50 }]);
r = w._coSearch('a'); ok(r.map(x => x.s).join() === 'x3,x2,x1', 'chưa có giá xếp cuối nhóm: ' + r.map(x => x.s).join());
const many = []; for (let i = 0; i < 20; i++) many.push({ t: 'DÂY', m: '', c: '', s: 's' + i, mau: '', p: 1000 - i });
w._coCat.items = prep(many); r = w._coSearch('dây');
ok(r.length === 20 && r[0].p === 981, 'bảng giá >12 dòng khớp: vẫn thấy dòng rẻ nhất (không bị cắt trước khi sắp xếp)');
// 4) render: thứ tự HTML đúng thứ tự giá
w._coCat.items = prep(V); w._coPick.q = 'dây chuyền'; w._coPickRender();
const html = els['co-pick-res'].innerHTML, pos = s => html.indexOf(s);
ok(pos('4.050.000') >= 0 && pos('4.050.000') < pos('4.550.000') && pos('2.450.000') < pos('4.050.000'), 'giao diện: 4.050.000 hiện trên 4.550.000');

// 5) chọn SP → dòng mới lên trên cùng
(async () => {
  w._co = w._coBlank(); w._co.phone = '0912345678'; w._coCat.items = prep(V.concat(other));
  const pick = async (q, i) => { w._coPick.list = w._coSearch(q); await w._coPickAdd(i); };
  await pick('dây chuyền', 1);   // size 8
  ok(w._co.items.length === 1 && /SIZE 8/.test(w._co.items[0].note), 'chọn SP đầu → có 1 dòng');
  await pick('hổ ly', 0);
  ok(w._co.items.length === 2 && w._co.items[0].name === 'VÒNG CỔ HỔ LY LỘC NHƯ Ý' && w._co.items[1].name === 'TRANG SỨC DÂY CHUYỀN MẪU V', 'chọn SP thứ 2 → nằm TRÊN CÙNG');
  await pick('nguyên mẫu', 0);
  ok(w._co.items[0].name === 'VÒNG CỔ NHƯ Ý NGUYÊN MẪU' && w._co.items.length === 3, 'chọn SP thứ 3 → lên trên cùng');
  await pick('dây chuyền', 1);   // chọn lại size 8 đã có
  ok(w._co.items.length === 3 && w._co.items[0].qty === 2 && /SIZE 8/.test(w._co.items[0].note), 'chọn lại SP đã có → tăng SL và đưa dòng đó lên trên cùng');
  ok(w._co.items[1].name === 'VÒNG CỔ NHƯ Ý NGUYÊN MẪU' && w._co.items[2].name === 'VÒNG CỔ HỔ LY LỘC NHƯ Ý', 'các dòng còn lại giữ thứ tự tương đối');
  // dòng thêm tay vẫn xuống cuối; trả về dòng vừa thêm
  const manual = w._coAddItem(); ok(w._co.items[w._co.items.length - 1] === manual, 'nút "Thêm dòng tay" vẫn thêm xuống cuối');
  const topIt = w._coAddItem({ name: 'Z' }, true); ok(w._co.items[0] === topIt && topIt.name === 'Z', '_coAddItem(it, true) thêm lên đầu và trả về dòng vừa thêm');
  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL CRM-ORDER-PICK-ORDER TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
