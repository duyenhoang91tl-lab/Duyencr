#!/usr/bin/env node
// Test (19/12/2026) Báo cáo B mục 8–14: tổng kết + danh sách theo Quầy / CSKH / Boss / toàn công ty — js/99-p-b-groups.js chạy cùng hàm THẬT của js/10, js/11.
// Chạy: node tools/test-b-groups.js -> "ALL B-GROUPS TESTS PASSED"
const fs = require('fs'), vm = require('vm'), path = require('path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const grab = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const s10 = read('js/10-fn-pkkpipct.js'), s11 = read('js/11-fn-srload.js'), s05 = read('js/05-fn-saveeditphone.js'), s32 = read('js/99-n-b-src32.js');
const els = {}; const ctx = { console, Math, Object, Array, String, Number, JSON, parseInt, isNaN, document: { getElementById: (id) => els[id] || null }, _srState: {} };
vm.createContext(ctx);
const defs = s11.slice(s11.indexOf('var _SR_TEAMVIEW_DEFS_ ='), s11.indexOf('];', s11.indexOf('var _SR_TEAMVIEW_DEFS_ =')) + 2);
vm.runInContext([grab(s05, 'fmt'), grab(s10, '_srMoney'), grab(s10, '_srTotalRowHtml_'), grab(s11, '_srTeamFold_'), grab(s11, '_srTeamFind_'), grab(s11, '_srTeamNameSet_'), grab(s11, '_srTeamPick_'), grab(s11, '_srDistinctOrdersOf_'), grab(s11, '_srSecBanner_'), grab(s11, '_srDrillAttr_'),
  'function esc(s){return String(s==null?"":s).replace(/[&<>"\']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","\'":"&#39;"}[c];});}',
  'function _srOrderShares_(o){return o.shares||[];}', defs].join('\n'), ctx);
vm.runInContext(read('js/99-p-b-groups.js'), ctx);
const J = (x) => JSON.parse(JSON.stringify(x));
const teams = [
  { name: 'Phòng KD 1', leader: 'Nguyễn Thị Thủy', members: ['thuy_a', 'dual'] },
  { name: 'Phòng KD 2', leader: 'Dương Thanh Tâm', members: ['hoa_on', 'mai02'] },
  { name: 'Team Hưng', leader: 'Lê Văn Hưng', members: ['nam_vp'] },
  { name: 'Team Huyền', leader: 'Trần Huyền', members: ['x1'] },
  { name: 'Team Huy A', leader: 'Phạm Quốc Huy', members: ['h1', 'h2'] },
  { name: 'Team Huy B', leader: 'Phạm Quốc Huy', members: ['h2', 'h3'] }];
const R = (name, orders, giaTri, cod) => ({ name, orders, giaTri, cod: cod || 0 });
const rows = [R('lan_quay', 5, 5000000, 1000000), R('minh_quay', 3, 3000000), R('quynh_cs', 4, 8000000, 500000), R('men_cs', 2, 1000000), R('dual', 6, 6000000), R('hoa_on', 7, 9000000, 2000000), R('mai02', 2, 1500000),
  R('Phạm Quốc Huy', 1, 700000), R('h2', 2, 2500000), R('nam_vp', 3, 4000000), R('zero', 0, 0), R('<img src=x>', 1, 100000), R('x1', 1, 300000)];
const d = { orders: [{ shares: [{ name: 'lan_quay' }, { name: 'minh_quay' }] }, { shares: [{ name: 'lan_quay' }] }, { shares: [{ name: 'quynh_cs' }] }, { shares: [{ name: 'hoa_on' }, { name: 'mai02' }] }] };
const groups = { quay: ['lan_quay', 'minh_quay', 'dual', 'zero'], cskh: ['quynh_cs', 'men_cs', 'dual'] };
const keys = (o) => Object.keys(o).sort().join(',');
// 1) Nhóm / Boss
const sets = ctx._bgGroupSets_(groups, teams);
ok(sets.boss.tam.teams.length === 1 && sets.boss.tam.set['hoa_on'] === 1 && sets.boss.tam.set['duong thanh tam'] === 1 && !sets.boss.tam.set['thuy_a'], 'Boss Tâm = team có leader Tâm: gồm thành viên + chính leader, không lẫn team khác');
ok(sets.boss.hung.teams.length === 1 && sets.boss.hung.set['nam_vp'] === 1, 'Boss Hưng = team Hưng');
ok(sets.boss.huy.teams.length === 2 && ['h1', 'h2', 'h3', 'pham quoc huy'].every((k) => sets.boss.huy.set[k] === 1), 'Boss Huy = 2 team gộp (h2 ở cả 2 team vẫn 1 phần tử)');
ok(!sets.boss.huy.set['x1'] && !sets.boss.huy.set['tran huyen'], '"Huyền" KHÔNG bị nhận nhầm là Boss Huy (khớp theo từ)');
ok(sets.boss.xoan.teams.length === 0 && keys(sets.boss.xoan.set) === '', 'Boss Xoan chưa có team → rỗng, không lỗi');
ok(sets.kd1['thuy_a'] === 1 && sets.kd2['hoa_on'] === 1 && sets.kdAll['thuy_a'] === 1 && sets.kdAll['hoa_on'] === 1 && !sets.kd1['hoa_on'], 'Phòng KD 1 / 2 / chung đúng người');
ok(sets.quay['lan_quay'] === 1 && !sets.quay['quynh_cs'] && sets.cskh['men_cs'] === 1 && sets.quayCskh['lan_quay'] === 1 && sets.quayCskh['men_cs'] === 1, 'Quầy / CSKH / Quầy+CSKH từ groups máy chủ');
// 2) Tổng kết
const q = ctx._bgActive_(ctx._bgPick_(rows, sets.quay)), sq = J(ctx._bgSummary_(d, q));
ok(q.map((r) => r.name).join() === 'dual,lan_quay,minh_quay', 'Quầy: chỉ người CÓ đơn ("zero" bị loại), doanh thu giảm dần');
ok(sq.sales === 3 && sq.giaTri === 14000000 && sq.cod === 1000000, 'Quầy: 3 người, doanh thu 14.000.000, COD 1.000.000');
ok(sq.sumOrders === 14 && sq.orders === 2, 'Quầy: cộng từng người = 14 nhưng đơn THỰC không trùng = 2');
ok(ctx._bgSummary_({ orders: [] }, q).orders === 14 && ctx._bgSummary_(null, q).orders === 14, 'không có d.orders → cộng số đơn từng người');
ok(ctx._bgSummary_(d, []).orders === 0 && ctx._bgSummary_(d, []).tb === 0, 'nhóm rỗng → 0, không chia 0');
// 3) HTML mục 8–15
const html = ctx._bgSectionsHtml_(d, rows, groups, teams);
for (let n = 8; n <= 15; n++) ok(html.indexOf('>' + n + '. ') >= 0, 'có banner mục ' + n);
ok(html.indexOf('>16. ') < 0, 'không có mục 16 khi chưa nạp module KD theo kênh');
const sec = (a, b) => html.slice(html.indexOf('>' + a + '. '), b ? html.indexOf('>' + b + '. ') : undefined);
ok(/Tổng kết nhóm Quầy/.test(sec(8, 9)) && /14\.000\.000₫/.test(sec(8, 9)) && />2</.test(sec(8, 9)), 'mục 8: Quầy doanh thu 14.000.000₫, 2 đơn');
ok(/phòng CSKH/.test(sec(9, 10)) && /15\.000\.000₫/.test(sec(9, 10)), 'mục 9: CSKH 15.000.000₫ (8tr + 1tr + dual 6tr)');
const sec10 = sec(10, 11); ok(['Tâm', 'Hưng', 'Huy', 'Xoan'].every((b) => sec10.indexOf('<b>' + b + '</b>') >= 0), 'mục 10: bảng đủ 4 Boss');
ok(/hưa có team nào trong Quản lý Team có leader tên "Xoan"/.test(sec10), 'mục 10: Xoan ghi rõ chưa có team');
ok(/Team Huy A, Team Huy B/.test(sec10), 'mục 10: Huy liệt kê 2 team');
ok(sec(11, 12).indexOf('lan_quay') >= 0 && sec(11, 12).indexOf('quynh_cs') < 0 && /Tổng \(3 người\)/.test(sec(11, 12)), 'mục 11: Quầy 3 người + Tổng, không lẫn CSKH');
ok(sec(12, 13).indexOf('quynh_cs') >= 0 && sec(12, 13).indexOf('lan_quay') < 0, 'mục 12: CSKH');
ok((sec(13, 14).match(/<td>dual<\/td>/g) || []).length === 1 && /Tổng \(5 người\)/.test(sec(13, 14)), 'mục 13: Quầy+CSKH 5 người, "dual" ở cả 2 nhóm chỉ 1 dòng');
// Mục 14 (Duyên chốt 21/12): DS sale từng Boss, mỗi Boss 1 bảng
const s14 = sec(14, 15);
ok(/Danh sách sale — theo Boss/.test(s14) && ['Tâm', 'Hưng', 'Huy', 'Xoan'].every((b) => s14.indexOf('Boss ' + b + '</div>') >= 0), 'mục 14: có đủ 4 tiêu đề Boss Tâm / Hưng / Huy / Xoan');
ok((s14.match(/<table class="dash-table"/g) || []).length === 3, 'mục 14: 3 bảng sale (Tâm, Hưng, Huy); Xoan chưa có team → chỉ ghi chú, không bảng rỗng');
ok(s14.indexOf('hoa_on') >= 0 && s14.indexOf('nam_vp') >= 0 && s14.indexOf('h2') >= 0 && s14.indexOf('lan_quay') < 0 && s14.indexOf('quynh_cs') < 0, 'mục 14: đúng người từng Boss (không lẫn Quầy/CSKH)');
ok((s14.match(/>h2</g) || []).length === 1, 'mục 14: "h2" ở 2 team của Huy chỉ 1 dòng');
ok(/Chưa có team nào trong Quản lý Team có leader tên (?:&quot;|")Xoan/.test(s14), 'mục 14: Xoan ghi chú hướng dẫn');
ok(s14.indexOf('>x1<') < 0, 'mục 14: người team "Huyền" KHÔNG lẫn vào Boss Huy');
const s15 = sec(15); ok((s15.match(/<option /g) || []).length === 11 && /selected>Toàn công ty/.test(s15), 'mục 15: ô lọc 11 lựa chọn, mặc định Toàn công ty');
ok(s15.indexOf('<td>zero</td>') < 0 && /Tổng \(12 người\)/.test(s15), 'mục 15: 12 người có đơn ("zero" không có đơn bị loại)');
ok(/KD 1 · Quầy · CSKH/.test(s15), 'mục 15: cột Thuộc cho thấy nhóm (dual = KD 1 · Quầy · CSKH)');
ok(html.indexOf('<img src=x>') < 0 && html.indexOf('&lt;img src=x&gt;') >= 0, 'tên sale chứa HTML được escape (XSS)');
// 3b) Ô lọc phải TÌM THẤY khối danh sách trong HTML thật: id khối = id mà _bgSetFilter_ gọi getElementById (lỗi đã gặp: HTML còn id cũ bg-list14, test chỉ dùng phần tử giả nên không thấy)
ok(/id="bg-list15"/.test(html) && !/bg-list14/.test(html), 'HTML mục 15 có id="bg-list15" (khớp _bgSetFilter_), không còn id cũ');
ok(/getElementById\('bg-list15'\)/.test(read('js/99-p-b-groups.js')), '_bgSetFilter_ tìm đúng id bg-list15');
// 4) Ô lọc mục 15 vẽ lại không cần tải lại báo cáo
els['bg-list15'] = { innerHTML: '' }; const L = () => els['bg-list15'].innerHTML;
ctx._bgSetFilter_('boss:huy'); ok(L().indexOf('h2') >= 0 && L().indexOf('hoa_on') < 0 && ctx._srState.bgFilter === 'boss:huy', 'lọc Boss Huy: chỉ người team Huy, nhớ lựa chọn');
ctx._bgSetFilter_('boss:xoan'); ok(/Chưa có team nào trong Quản lý Team có leader tên "Xoan"/.test(L()), 'lọc Boss Xoan: báo chưa có team');
ctx._bgSetFilter_('kd2'); ok(L().indexOf('hoa_on') >= 0 && L().indexOf('mai02') >= 0 && L().indexOf('thuy_a') < 0 && L().indexOf('lan_quay') < 0, 'lọc Phòng KD 2: đúng người');
ctx._bgSetFilter_('quayCskh'); ok(L().indexOf('men_cs') >= 0 && L().indexOf('lan_quay') >= 0 && L().indexOf('hoa_on') < 0, 'lọc Quầy + CSKH');
ctx._bgSetFilter_('all'); ok(/Tổng \(12 người\)/.test(L()), 'lọc Toàn công ty: đủ 12 người');
ctx._srState.bgFilter = 'cskh'; ok(/selected>CSKH/.test(ctx._bgSectionsHtml_(d, rows, groups, teams)), 'vẽ lại báo cáo: giữ lựa chọn lọc'); ctx._srState.bgFilter = '';
// 5) Máy chủ chưa trả groups
ctx.SALE_GROUPS = [{ key: 'online', label: 'Online' }, { key: 'kenhquay', label: 'Kênh Quầy' }]; ctx.SALE_CHANNELS = { lan_quay: 'kenhquay', hoa_on: 'online' };
const h2 = ctx._bgSectionsHtml_(d, rows, null, teams);
ok(/Chưa nhận danh sách Quầy\/CSKH từ máy chủ/.test(h2), 'chưa có groups → ghi chú chờ deploy');
ok(h2.slice(h2.indexOf('>11. '), h2.indexOf('>12. ')).indexOf('lan_quay') >= 0, 'chưa có groups: Quầy lấy từ SALE_CHANNELS ở trình duyệt');
// 6) Trống
const h3 = ctx._bgSectionsHtml_({}, [], groups, []); ok(h3.indexOf('>15. ') >= 0 && /Chưa có ai có đơn/.test(h3), 'không có dòng/không có team → vẫn vẽ đủ mục, không lỗi');
// 6b) Có module Boss (js/99-q-b-boss.js): mục 10 dùng báo cáo theo nhân viên + kênh; mục 15 lọc Boss gồm cả nhân viên kênh Boss
vm.runInContext([grab(s32, '_bs32Fold_'), grab(s32, '_bs32Keys_')].join('\n') + '\n' + read('js/99-q-b-boss.js'), ctx);
ctx.currentUser = { role: 'cs' };
const rowsB = rows.concat([R('thuyNTT1991', 2, 700000)]);
const hq = ctx._bgSectionsHtml_(d, rowsB, groups, teams), sq10 = hq.slice(hq.indexOf('>10. '), hq.indexOf('>11. '));
ok(/DT kênh Boss/.test(sq10) && /Chi tiết Boss Tâm/.test(sq10) && /team: Phòng KD 2/.test(sq10), 'có module Boss: mục 10 hiện báo cáo nhân viên + kênh, kèm team của Boss');
ctx._bgSetFilter_('boss:tam'); ok(L().indexOf('thuyNTT1991') >= 0 && L().indexOf('hoa_on') >= 0, 'mục 15 lọc Boss Tâm: gồm cả nhân viên kênh Boss (thuyNTT1991) lẫn team KD 2');
ctx._bgSetFilter_('boss:xoan'); ok(/Chưa có team nào trong Quản lý Team có leader tên "Xoan" và chưa cài nhân viên kênh Boss Xoan/.test(L()), 'Boss chưa có team lẫn nhân viên → ghi chú hướng dẫn');
// 6c) Có module KD theo kênh (js/99-r-b-kd-channel.js): báo cáo B có thêm MỤC 16 KD 1 / KD 2 theo kênh (14 = DS sale theo Boss, 15 = toàn công ty)
vm.runInContext('function _srOrderShares_(o){return o.shares||[];}', ctx);
vm.runInContext(read('js/99-r-b-kd-channel.js'), ctx);
const dk = { orders: [{ nguonDon: 'Facebook / HT 3 (999)', shares: [{ name: 'hoa_on', giaTri: 100, cod: 0 }] }] };
const h16 = ctx._bgSectionsHtml_(dk, rowsB, groups, teams);
ok(h16.indexOf('>16. ') >= 0 && /Phòng KD 2/.test(h16.slice(h16.indexOf('>16. '))) && /Kênh công ty \(page công ty\)/.test(h16), 'có module KD theo kênh: báo cáo B hiện MỤC 16 với KD 1 / KD 2 và bảng theo chủ kênh');
ok(h16.indexOf('>14. ') < h16.indexOf('>15. ') && h16.indexOf('>15. ') < h16.indexOf('>16. '), 'thứ tự mục: 14 (Boss) → 15 (toàn công ty) → 16 (KD theo kênh)');
// 7) Đã nối vào báo cáo B + index.html
ok(/_srIsAdmin\(\) && typeof _bgSectionsHtml_ === 'function'[\s\S]{0,200}_bgSectionsHtml_\(dAll_, bSaleMergedAll_\.rows/.test(s11), 'js/11: _srRenderB gọi _bgSectionsHtml_ (chỉ admin, dòng toàn công ty, có try/catch)');
ok(/js\/99-p-b-groups\.js\?v=/.test(read('index.html')), 'index.html nạp js/99-p-b-groups.js');
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL B-GROUPS TESTS PASSED'); process.exit(bad ? 1 : 0);
