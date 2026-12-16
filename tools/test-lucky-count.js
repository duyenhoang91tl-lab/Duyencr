#!/usr/bin/env node
// Test MA BOC THAM B1: luckyCountLines_ (so ma toi da cua 1 don tu san pham) + luckyRulesParse_. Chay: node tools/test-lucky-count.js -> "ALL LUCKY-COUNT TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', process.env.GAS_SRC || 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const cnt = (lines, map, rules) => JSON.parse(JSON.stringify(vm.runInContext('luckyCountLines_', ctx)(lines, map || {}, rules)));
const L = (name, qty, code) => ({ name, qty: qty == null ? 1 : qty, code: code || '' });
// Vi du cua Duyen
ok(cnt([L('Vòng tay chuỗi 3')]).total === 2, 'chuoi 3 = 2 ma');
ok(cnt([L('Vòng tay chuỗi 5')]).total === 3, 'chuoi 5 = 3 ma');
ok(cnt([L('Vòng tay chuỗi 5'), L('Nhẫn bạc'), L('Lắc tay bạc')]).total === 5, 'chuoi 5 (3) + nhan (1) + lac tay (1) = 5');
ok(cnt([L('Mặt dây chuyền đá')]).total === 1 && cnt([L('Mặt cổ đá thạch anh')]).total === 1, 'mat co = 1 ma');
ok(cnt([L('Dây chuyền vàng 10K')]).total === 0, 'day chuyen vang = 0 ma');
ok(cnt([L('Vòng tay chuỗi 5'), L('Nhẫn'), L('Lắc tay'), L('Mặt cổ'), L('Nhẫn 2')]).total === 5 && cnt([L('Vòng tay chuỗi 5'), L('Nhẫn'), L('Lắc tay'), L('Mặt cổ'), L('Nhẫn 2')]).capped === true, 'vuot 5 → cat con 5, capped=true');
// Vong mix: nhieu dong vong = 1 vong; charm di kem = 0
let r = cnt([L('Vòng tay chuỗi 5 đá A'), L('Vòng tay chuỗi 5 đá B'), L('Hạt đá C'), L('Charm hoa sen')]);
ok(r.total === 3, 'vong mix nhieu dong + hat + charm = chi 1 vong chuoi 5 = 3 ma: ' + r.total);
ok(cnt([L('Charm hoa sen', 2)]).total === 2, 'charm le (khong kem vong) = 1/cai');
// Quà / bi vàng / dịch vụ = 0 (cùng phân loại chương trình thưởng)
ok(cnt([L('Quà tặng hộp quà'), L('Charm bi vàng'), L('Dịch vụ khắc'), L('Nhẫn')]).total === 1, 'qua tang, bi vang, dich vu = 0; chi nhan = 1');
ok(cnt([L('Combo quà')]).total === 0, 'combo qua = 0');
// So luong
ok(cnt([L('Nhẫn', 2)]).total === 2 && cnt([L('Nhẫn', 0)]).total === 0, 'so luong nhan 2 = 2 ma, 0 = 0 ma');
ok(cnt([L('Vòng tay chuỗi 3', 2)]).total === 4, 'chuoi 3 x2 = 4 ma');
// Map cau hinh (admin danh dau quà/bỏ) thang phan loai doan
ok(cnt([L('Nhẫn đặc biệt', 1, 'NH1')], { nh1: { gift: true } }).total === 0, 'map bonusProductMap danh dau gift → 0 ma');
ok(cnt([L('Hàng lạ', 1, 'X1')], { x1: { skip: true } }).total === 0, 'map skip → 0 ma');
// Chuoi khong ro / lon
ok(cnt([L('Vòng tay chuỗi')]).total === 1, 'vong khong ro so chuoi = 1 ma');
ok(cnt([L('Vòng tay chuỗi 9')]).total === 3, 'chuoi > 5 = chuoiMore (3)');
ok(cnt([L('Vòng tay 5 chuỗi')]).total === 3, '"5 chuoi" cung nhan');
// Rules: admin chinh
const rules = { maxPerOrder: 3, chuoi: { '5': 5 }, skipKeywords: ['nhan bac'] };
ok(cnt([L('Vòng tay chuỗi 5')], {}, rules).total === 3 && cnt([L('Vòng tay chuỗi 5')], {}, rules).capped, 'rules: tran 3 + chuoi 5 = 5 → cat 3');
ok(cnt([L('Nhẫn bạc'), L('Lắc tay')], {}, rules).total === 1, 'rules: tu khoa bo "nhan bac" = 0');
const P = vm.runInContext('luckyRulesParse_', ctx);
ok(JSON.stringify(P('{{hong')).includes('"maxPerOrder":5') && P(null).maxPerOrder === 5, 'rules hong / rong → mac dinh');
ok(P({ maxPerOrder: 999, chuoi: { 'abc': 1, '7': 4 } }).maxPerOrder === 5 && P({ chuoi: { 'abc': 1, '7': 4 } }).chuoi['7'] === 4 && !('abc' in P({ chuoi: { abc: 1 } }).chuoi), 'rules: gia tri ngoai khoang bi bo, khoa khong phai so bi bo');
ok(cnt([], {}).total === 0 && cnt(null, {}).total === 0, 'don rong = 0');
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } console.log('ALL LUCKY-COUNT TESTS PASSED');
