// Tạo đơn CRM: ô Chất liệu nhiều lựa chọn → ô tick, tick cái nào ghi cái đó (Duyên 2026-12-12). Chạy: node tools/test-crm-order-material.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const w = { gsUrl: 'x', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: () => {}, confirm: () => true,
  document: { getElementById: () => null, addEventListener() {} }, fetch: async () => ({ json: async () => ({}) }), Math, Date, Number, String, Object, JSON, isFinite, setTimeout, clearTimeout, console, encodeURIComponent, Array, RegExp };
w.window = w; vm.createContext(w); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/99-d-crm-order.js'), 'utf8'), w);
const R = vm.runInContext('_coMatOptions', w);
const L = R('1. Aqua xanh biển 2. Citrin: vàng mỡ gà, cam 3. Thạch anh: dâu xanh');
ok(JSON.stringify(L) === JSON.stringify(['Aqua xanh biển', 'Citrin: vàng mỡ gà', 'Citrin: cam', 'Thạch anh: dâu xanh']), 'tách danh sách đánh số + con sau dấu ":"');
ok(R('BẠC 925 CÓ XỈ TRẮNG') === null && R('Bạc 925') === null && R('') === null, 'chất liệu đơn / có số không phải thứ tự → không tách');
ok(JSON.stringify(R('Ngọc bích; Lam thủy'))=== JSON.stringify(['Ngọc bích','Lam thủy']), 'nhiều dòng ngăn bằng ;');
// luồng thêm dòng
vm.runInContext("_coPick.list = [{ t: 'Nhẫn tỳ hưu', c: '1. Aqua 2. Citrin 3. Thạch anh', s: 'size 14', mau: '', p: 450 }]; _coCodeAsk = function(){};", w);
vm.runInContext("_coPickAdd(0)", w);
let it = vm.runInContext("_co.items[0]", w);
ok(it.note === 'size 14' && !/Aqua/.test(it.note) && it.matOpts.length === 3 && it.matSel.length === 0, 'thêm dòng: KHÔNG đổ cả cụm chất liệu vào mô tả, chờ tick');
vm.runInContext("_coMatToggle(0,1)", w); it = vm.runInContext("_co.items[0]", w);
ok(it.note === 'Citrin · size 14', 'tick Citrin → mô tả ghi đúng chất liệu: ' + it.note);
vm.runInContext("_coMatToggle(0,2)", w); it = vm.runInContext("_co.items[0]", w);
ok(it.note === 'Citrin, Thạch anh · size 14', 'tick thêm → nối theo thứ tự');
vm.runInContext("_coMatToggle(0,1)", w); vm.runInContext("_coMatToggle(0,2)", w); it = vm.runInContext("_co.items[0]", w);
ok(it.note === 'size 14', 'bỏ hết tick → về như chưa chọn');
// cùng SP nhiều chất liệu không gộp số lượng
vm.runInContext("_coPickAdd(0)", w);
ok(vm.runInContext("_co.items.length", w) === 2, 'chất liệu nhiều lựa chọn: thêm lần nữa = dòng mới (để chọn chất liệu khác)');
// SP chất liệu đơn: như cũ
vm.runInContext("_coPick.list = [{ t: 'Vòng bạc', c: 'Bạc 925', s: '', mau: '', p: 300 }]; _coPickAdd(0)", w);
ok(vm.runInContext("_co.items[2].note", w) === 'Bạc 925' && !vm.runInContext("_co.items[2].matOpts", w), 'chất liệu đơn giữ nguyên hành vi cũ');
const html = vm.runInContext("_coMatHtml(_co.items[0], 0)", w);
ok(/<details/.test(html) && /type="checkbox"/.test(html) && /bỏ qua cũng được/.test(html) && !/ open[ >]/.test(html.split('>')[0] + '>'), 'giao diện là DROPDOWN (details) đóng sẵn + ô tick + ghi "bỏ qua cũng được"');
ok((html.match(/type="checkbox"/g) || []).length === vm.runInContext("_co.items[0].matOpts.length", w), 'dropdown liệt kê ĐỦ mọi chất liệu');
vm.runInContext("_co.items[0].matOpen = true", w); ok(/<details open/.test(vm.runInContext("_coMatHtml(_co.items[0], 0)", w)), 'nhớ trạng thái mở dropdown');
vm.runInContext("_coMatOpen(0, false)", w); ok(!/<details open/.test(vm.runInContext("_coMatHtml(_co.items[0], 0)", w)), 'đóng lại được');
const rowHtml = vm.runInContext("_coItemRow(_co.items[0], 0)", w);
ok(/display:none;gap:6px 8px[^"]*"><input id="co-code-0"/.test(rowHtml), 'hàng Mã SP (POS) ẨN mặc định');
vm.runInContext("_co.showCodes = true", w); ok(/display:flex;gap:6px 8px[^"]*"><input id="co-code-0"/.test(vm.runInContext("_coItemRow(_co.items[0], 0)", w)), 'bật "Hiện mã SP" thì hiện hàng mã');
vm.runInContext("_co.showCodes = false", w);
console.log('ALL CRM-ORDER-MATERIAL TESTS PASSED');
