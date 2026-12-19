#!/usr/bin/env node
// Test (20/12/2026) Báo cáo B mục 15 "KD 1 / KD 2 theo kênh": doanh thu thuộc CHỦ PAGE bán; cột Tổng hiện hết — js/99-r-b-kd-channel.js
// (dùng hàm THẬT của js/99-q-b-boss.js, js/99-n-b-src32.js, js/11). Chạy: node tools/test-b-kd-channel.js -> "ALL B-KD-CHANNEL TESTS PASSED"
const fs = require('fs'), vm = require('vm'), path = require('path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const grab = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const s11 = read('js/11-fn-srload.js'), s32 = read('js/99-n-b-src32.js'), s10 = read('js/10-fn-pkkpipct.js'), s05 = read('js/05-fn-saveeditphone.js');
const ctx = { console, Math, Object, Array, String, Number, JSON }; vm.createContext(ctx);
vm.runInContext([grab(s05, 'fmt'), grab(s10, '_srMoney'), grab(s10, '_srTotalRowHtml_'), grab(s11, '_srTeamFold_'), grab(s32, '_bs32Fold_'), grab(s32, '_bs32Keys_'), 'function _srOrderShares_(o){return o.shares||[];}'].join('\n'), ctx);
vm.runInContext(read('js/99-q-b-boss.js') + '\n' + read('js/99-r-b-kd-channel.js'), ctx);
const J = (x) => JSON.parse(JSON.stringify(x)), S = (name, giaTri, cod) => ({ name, giaTri, cod: cod || 0 });
const cfg = ctx._bbNorm_({ pages: { 'ht 3': 'company', '111': 'tam', '222': 'huy' }, staff: { tam: ['ChamTN2001'] } });
const d = { orders: [
  { nguonDon: 'Facebook / HT 3 (999)', shares: [S('huyenmai1990', 100, 5)] },                    // KD2 bán page công ty
  { nguonDon: 'Facebook / Page Tâm (111)', shares: [S('huyenmai1990', 200)] },                    // KD2 chạy page Boss Tâm
  { nguonDon: 'Facebook / Page Huy (222)', shares: [S('minhquach95', 300), S('thuy_a', 50)] },   // KD2 + KD1 chia 1 đơn trên page Huy
  { nguonDon: 'Facebook / HT 3 (999)', shares: [S('ChamTN2001', 400)] },                         // sale kênh Boss bán page công ty
  { nguonDon: 'Facebook / Page Tâm (111)', shares: [S('ChamTN2001', 500)] },
  { nguonDon: 'Facebook / Page Lạ (555)', shares: [S('thuy_a', 60)] }] };
const sets = [{ key: 'kd1', label: 'Phòng KD 1', set: { thuy_a: 1 } }, { key: 'kd2', label: 'Phòng KD 2', set: { huyenmai1990: 1, minhquach95: 1 } }];
const R = J(ctx._bkCalc_(d, cfg, sets)), kd1 = R.depts[0], kd2 = R.depts[1], by = (rows, n) => rows.filter((r) => r.name === n)[0];
ok(R.owners.company.giaTri === 500 && R.owners.company.orders === 2, 'chủ kênh Công ty: 500 (100 của KD2 + 400 của sale kênh Boss bán page công ty), 2 đơn');
ok(R.owners.tam.giaTri === 700 && R.owners.tam.orders === 2, 'chủ kênh Tâm: 700 = 200 (sale công ty chạy page Boss) + 500 (nhân viên kênh Boss)');
ok(R.owners.huy.giaTri === 350 && R.owners.huy.orders === 1, 'đơn chia 2 sale trên page Huy: 350, đếm 1 đơn');
ok(R.owners[''].giaTri === 60, 'page chưa gán được tách riêng (60)');
ok(kd2.giaTri === 600 && kd2.byOwner.company === 100 && kd2.byOwner.tam === 200 && kd2.byOwner.huy === 300, 'KD 2: Tổng 600 HIỆN HẾT = 100 kênh công ty + 200 Boss Tâm + 300 Boss Huy');
ok(by(kd2.rowList, 'huyenmai1990').giaTri === 300 && by(kd2.rowList, 'huyenmai1990').by.tam === 200 && by(kd2.rowList, 'huyenmai1990').by.company === 100, 'huyenmai1990: tổng 300 = 100 công ty + 200 Boss Tâm (sale công ty vào page Boss → tính Boss)');
ok(kd2.orders === 3 && kd2.ordersByOwner.company === 1 && kd2.ordersByOwner.tam === 1 && kd2.ordersByOwner.huy === 1, 'KD 2: 3 đơn thực, mỗi kênh 1 đơn');
ok(kd1.giaTri === 110 && kd1.byOwner.huy === 50 && kd1.byOwner[''] === 60 && kd1.byOwner.company === 0, 'KD 1: 110 (50 page Huy + 60 page chưa gán), chia đơn với KD 2 không mất phần');
ok(!by(kd1.rowList, 'ChamTN2001') && !by(kd2.rowList, 'ChamTN2001'), 'nhân viên kênh Boss KHÔNG nằm trong bảng KD 1/KD 2 (nhưng doanh thu page công ty của họ vẫn vào chủ kênh Công ty)');
const pg = kd2.pageList; ok(pg.length === 3 && pg[0].owner === 'huy' && pg[0].giaTri === 300 && pg[0].orders === 1 && pg.some((p) => p.owner === 'company' && p.giaTri === 100) && pg.some((p) => p.owner === 'tam' && p.giaTri === 200), 'bảng theo page của KD 2: đúng chủ, doanh thu, số đơn');
const dd = { orders: [{ nguonDon: 'Facebook / Page Tâm (111)', shares: [S('huyenmai1990', 10), S('minhquach95', 20)] }] };   // 1 đơn, 2 sale CÙNG phòng KD 2 chia nhau
const Rd = J(ctx._bkCalc_(dd, cfg, [sets[1]])).depts[0]; ok(Rd.pageList[0].orders === 1 && Rd.orders === 1 && Rd.giaTri === 30, 'đơn chia 2 sale cùng phòng: page đếm 1 đơn (không đếm 2), doanh thu 30');
const r0 = J(ctx._bkCalc_({}, cfg, sets)); ok(r0.depts[0].giaTri === 0 && r0.depts[0].rowList.length === 0 && r0.owners.company.orders === 0, 'không có đơn → 0, không lỗi');
const r1 = J(ctx._bkCalc_(d, cfg, [])); ok(r1.depts.length === 0 && r1.owners.tam.giaTri === 700, 'không có phòng nào → vẫn có bảng theo chủ kênh');
// HTML
ctx._bbCfg_ = () => cfg;
const html = ctx._bkSectionHtml_(d, sets);
ok(/Kênh công ty \(page công ty\)/.test(html) && /Boss Tâm/.test(html) && /Page chưa gán/.test(html), 'HTML: bảng theo chủ kênh đủ Công ty / Boss / chưa gán');
ok(/Phòng KD 1/.test(html) && /Phòng KD 2/.test(html) && /Tổng \(2 người\)/.test(html) && /Chạy kênh Boss \(tính cho Boss\)/.test(html) && /Tổng \(hiện hết\)/.test(html), 'HTML: mỗi phòng có thẻ KPI + bảng sale + dòng Tổng, nói rõ "hiện hết"');
const dx = { orders: [{ nguonDon: 'Facebook / <img src=x> (111)', shares: [S('<b>x</b>', 5)] }] };
const hx = ctx._bkSectionHtml_(dx, [{ key: 'kd2', label: 'Phòng KD 2', set: { '<b>x</b>': 1 } }]); ok(hx.indexOf('<img src=x>') < 0 && hx.indexOf('<b>x</b>') < 0, 'tên page/sale chứa HTML được escape (XSS)');
const hE = ctx._bkSectionHtml_({ orders: [] }, sets); ok(/Chưa có ai trong phòng này có đơn/.test(hE), 'phòng không có ai → thông báo, không lỗi');
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL B-KD-CHANNEL TESTS PASSED'); process.exit(bad ? 1 : 0);
