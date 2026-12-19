#!/usr/bin/env node
// Test (19/12/2026) Báo cáo B mục 10 "Theo Boss": cấu hình page/nhân viên kênh + tính (a) doanh thu nhân viên, (b) doanh thu theo kênh Boss — js/99-q-b-boss.js
// dùng hàm THẬT _bs32Keys_/_bs32Fold_ của js/99-n-b-src32.js và _srTeamFold_ của js/11. Chạy: node tools/test-b-boss.js -> "ALL B-BOSS TESTS PASSED"
const fs = require('fs'), vm = require('vm'), path = require('path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const grab = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const s11 = read('js/11-fn-srload.js'), s32 = read('js/99-n-b-src32.js');
const ctx = { console, Math, Object, Array, String, Number, JSON, document: { getElementById: () => null, querySelectorAll: () => [] } };
vm.createContext(ctx);
vm.runInContext([grab(s11, '_srTeamFold_'), grab(s32, '_bs32Fold_'), grab(s32, '_bs32Keys_'), 'function _srOrderShares_(o){return o.shares||[];}'].join('\n'), ctx);
vm.runInContext(read('js/99-q-b-boss.js'), ctx);
const J = (x) => JSON.parse(JSON.stringify(x));
// ── cấu hình ──
const def = J(ctx._bbDefault_());
ok(def.pages['ht 3'] === 'company' && def.pages['hien tour shop'] === 'company' && def.pages['facebook chinh'] === 'company' && def.pages['hien pham tourmaline'] === 'company', 'mặc định: 4 page công ty (khớp tên không dấu)');
ok(def.staff.tam.length === 8 && def.staff.tam.indexOf('thuyNTT1991') >= 0 && def.staff.hung.length === 0, 'mặc định: nhân viên kênh Boss Tâm 8 người, Boss khác rỗng');
ok(ctx._bbOwnerOfPage_('Facebook / Hiền Tour Shop (123456)') === 'company', 'page công ty nhận ra qua TÊN dù nguồn có tiền tố "Facebook /" và hậu tố (ID)');
ok(ctx._bbOwnerOfPage_('Facebook / Page Lạ (555)') === '', 'page chưa gán → rỗng');
const cfg = ctx._bbNorm_({ pages: { 'ht 3': 'company', '111': 'tam', '222': 'huy', '333': 'sai', 'x': 'tam' }, staff: { tam: ['ChamTN2001', 'chamtn2001', ' ', 'thuyNTT1991'], hung: 'khong phai mang' } });
ok(cfg.pages['333'] === undefined && cfg.pages['111'] === 'tam' && cfg.pages['222'] === 'huy', 'chuẩn hoá: bỏ chủ page không hợp lệ');
ok(J(cfg.staff.tam).join() === 'ChamTN2001,thuyNTT1991' && J(cfg.staff.hung).length === 0, 'chuẩn hoá: bỏ rỗng/trùng (không phân biệt hoa thường); sai kiểu → rỗng');
ok(J(ctx._bbNorm_([1, 2])).staff.tam.length === 8 && J(ctx._bbNorm_(null)).pages['ht 3'] === 'company', 'cấu hình hỏng/mảng/null → quay về mặc định');
ok(ctx._bbPageKey_('Facebook / Page Tâm (111)') === '111' && ctx._bbPageKey_('Page Không ID') === 'page khong id', 'khoá page: ID nếu có, không thì tên bỏ dấu');
ok(ctx._bbOwnerOfPage_('Facebook / Page Tâm (111)', cfg) === 'tam' && ctx._bbOwnerOfPage_('111', cfg) === 'tam', 'page Boss nhận ra qua ID (cả khi nguồn chỉ là số)');
// ── tính ──
const S = (name, giaTri, cod) => ({ name, giaTri, cod: cod || 0 });
const d = { orders: [
  { nguonDon: 'Facebook / HT 3 (999)', shares: [S('thuyNTT1991', 100, 10)] },                       // sale kênh Boss bán page CÔNG TY
  { nguonDon: 'Facebook / Page Tâm (111)', shares: [S('huyenmai1990', 200)] },                       // sale KD2 chạy page Boss
  { nguonDon: 'Facebook / Page Tâm (111)', shares: [S('ChamTN2001', 300, 30)] },
  { nguonDon: 'Facebook / Page Tâm (111)', shares: [S('salehuy', 400)] },                           // team khác vào bán page Boss
  { nguonDon: 'Facebook / Page Lạ (555)', shares: [S('ChamTN2001', 50)] },
  { nguonDon: 'Facebook / Page Tâm (111)', shares: [S('ChamTN2001', 100), S('salehuy', 100)] }] };   // đơn bán chung
const teamTam = { huyenmai1990: 1, 'minhquach95': 1 };
const R = J(ctx._bbCalc_(d, cfg, 'tam', teamTam)), by = (rows, n) => rows.filter((r) => r.name === n)[0];
ok(R.staffRows.length === 3 && !by(R.staffRows, 'salehuy'), '(a) nhân viên Tâm = team KD2 + nhân viên kênh; sale team khác KHÔNG tính vào (a)');
ok(by(R.staffRows, 'thuyNTT1991').company === 100 && by(R.staffRows, 'thuyNTT1991').boss === 0, '(a) thuyNTT1991 bán page công ty: 100 nằm ở cột "trên page công ty"');
ok(by(R.staffRows, 'huyenmai1990').boss === 200 && by(R.staffRows, 'huyenmai1990').kind === 'Team Boss quản lý', '(a) huyenmai1990 (team KD2) chạy page Boss: 200 ở cột "trên page Boss"');
ok(by(R.staffRows, 'ChamTN2001').giaTri === 450 && by(R.staffRows, 'ChamTN2001').boss === 400 && by(R.staffRows, 'ChamTN2001').other === 50 && by(R.staffRows, 'ChamTN2001').orders === 3, '(a) ChamTN2001: 450 = 400 page Boss + 50 page lạ, 3 đơn');
ok(R.staffTotals.giaTri === 750 && R.staffTotals.orders === 5 && R.staffTotals.people === 3, '(a) tổng 750, 5 đơn KHÔNG trùng, 3 người');
ok(R.chanRows.length === 3 && by(R.chanRows, 'salehuy').giaTri === 500 && by(R.chanRows, 'salehuy').kind === 'Sale nơi khác vào bán', '(b) sale team khác vào bán page Boss VẪN tính vào kênh (500, nhóm "nơi khác")');
ok(!by(R.chanRows, 'thuyNTT1991'), '(b) sale kênh Boss bán page công ty KHÔNG tính vào kênh Boss');
ok(by(R.chanRows, 'huyenmai1990').giaTri === 200 && by(R.chanRows, 'ChamTN2001').giaTri === 400, '(b) sale công ty chạy page Boss → tính cho kênh Boss; ChamTN2001 chỉ 400 (không lấy 50 page lạ)');
ok(R.chanTotals.giaTri === 1100 && R.chanTotals.orders === 4 && R.chanTotals.tb === 275, '(b) tổng 1100, 4 đơn thực (đơn bán chung đếm 1), TB 275');
const R2 = J(ctx._bbCalc_(d, cfg, 'huy', {})); ok(R2.staffRows.length === 0 && R2.chanRows.length === 0 && R2.chanTotals.tb === 0, 'Boss chưa có page/nhân viên → rỗng, không chia 0');
const R3 = J(ctx._bbCalc_({}, cfg, 'tam', teamTam)); ok(R3.staffTotals.orders === 0 && R3.chanTotals.giaTri === 0, 'không có đơn → 0, không lỗi');
// ── HTML ──
ctx.currentUser = { role: 'admin' };
const html = ctx._bbSectionBodyHtml_(d, { tam: teamTam }, { tam: ['Phòng KD 2'] });
ok(['Tâm', 'Hưng', 'Huy', 'Xoan'].every((b) => html.indexOf('<td><b>' + b + '</b></td>') >= 0), 'mục 10: bảng tổng đủ 4 Boss');
ok(/Chưa gán page nào cho Boss Xoan/.test(html) && /chưa có team nào có leader tên Xoan/.test(html), 'Boss chưa có page/team → ghi rõ hướng dẫn');
ok(/team: Phòng KD 2/.test(html) && /Page Tâm \(111\)|Facebook \/ Page Tâm \(111\)/.test(html), 'chi tiết Boss Tâm hiện tên team + page đã gán');
ok(html.indexOf('class="sr-input bb-pg"') >= 0 && html.indexOf('id="bb-staff-xoan"') >= 0, 'admin: có bảng cài đặt (ô chọn page + ô nhân viên 4 Boss)');
ctx.currentUser = { role: 'cs' }; ok(ctx._bbSectionBodyHtml_(d, {}, {}).indexOf('bb-pg') < 0, 'không phải admin: KHÔNG thấy bảng cài đặt');
ctx.currentUser = { role: 'admin' };
const dx = { orders: [{ nguonDon: 'Facebook / <img src=x> (111)', shares: [S('<b>x</b>', 5)] }] };
const hx = ctx._bbSectionBodyHtml_(dx, {}, {}); ok(hx.indexOf('<img src=x>') < 0 && hx.indexOf('<b>x</b>') < 0, 'tên page/sale chứa HTML được escape (XSS)');
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL B-BOSS TESTS PASSED'); process.exit(bad ? 1 : 0);
