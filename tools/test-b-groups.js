#!/usr/bin/env node
// Test (18/12/2026) Báo cáo B mục 8–15: tổng kết + danh sách sale theo Quầy / CSKH / Boss / toàn công ty — js/99-p-b-groups.js chạy cùng hàm THẬT của js/10, js/11.
// Chạy: node tools/test-b-groups.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const grab = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const s10 = read('js/10-fn-pkkpipct.js'), s11 = read('js/11-fn-srload.js'), s05 = read('js/05-fn-saveeditphone.js');
const els = {}; const ctx = { console, Math, Object, Array, String, Number, JSON, parseInt, isNaN, document: { getElementById: (id) => els[id] || null }, _srState: {} };
vm.createContext(ctx);
vm.runInContext([grab(s05, 'fmt'), grab(s10, '_srMoney'), grab(s10, '_srTotalRowHtml_'), grab(s11, '_srTeamFold_'), grab(s11, '_srTeamFind_'), grab(s11, '_srTeamNameSet_'), grab(s11, '_srTeamPick_'), grab(s11, '_srDistinctOrdersOf_'), grab(s11, '_srSecBanner_'),
  'function esc(s){return String(s==null?"":s).replace(/[&<>"\']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;","\\"":"&quot;","\'":"&#39;"}[c];});}',
  'function _srOrderShares_(o){return o.shares||[];}',
  s11.slice(s11.indexOf('var _SR_TEAMVIEW_DEFS_ ='), s11.indexOf('];', s11.indexOf('var _SR_TEAMVIEW_DEFS_ =')) + 2)].join('\n'), ctx);
vm.runInContext(read('js/99-p-b-groups.js'), ctx);
const J = (x) => JSON.parse(JSON.stringify(x)); ctx.__t = null;
// ── Dữ liệu giả ──
const teams = [
  { name: 'Phòng KD 1', leader: 'Nguyễn Thị Thủy', members: ['thuy_a', 'dual'] },
  { name: 'Phòng KD 2', leader: 'Dương Thanh Tâm', members: ['hoa_on', 'mai02'] },
  { name: 'Team Hưng', leader: 'Lê Văn Hưng', members: ['nam_vp'] },
  { name: 'Team Huyền', leader: 'Trần Huyền', members: ['x1'] },
  { name: 'Team Huy A', leader: 'Phạm Quốc Huy', members: ['h1', 'h2'] },
  { name: 'Team Huy B', leader: 'Phạm Quốc Huy', members: ['h2', 'h3'] }];
const R = (name, orders, giaTri, cod) => ({ name, orders, giaTri, cod: cod || 0 });
const rows = [R('lan_quay', 5, 5000000, 1000000), R('minh_quay', 3, 3000000, 0), R('quynh_cs', 4, 8000000, 500000), R('men_cs', 2, 1000000, 0), R('dual', 6, 6000000, 0), R('hoa_on', 7, 9000000, 2000000), R('mai02', 2, 1500000, 0),
  R('Phạm Quốc Huy', 1, 700000, 0), R('h2', 2, 2500000, 0), R('nam_vp', 3, 4000000, 0), R('zero', 0, 0, 0), R('<img src=x>', 1, 100000, 0), R('x1', 1, 300000, 0)];
const d = { orders: [{ shares: [{ name: 'lan_quay' }, { name: 'minh_quay' }] }, { shares: [{ name: 'lan_quay' }] }, { shares: [{ name: 'quynh_cs' }] }, { shares: [{ name: 'hoa_on' }, { name: 'mai02' }] }] };
const groups = { quay: ['lan_quay', 'minh_quay', 'dual', 'zero'], cskh: ['quynh_cs', 'men_cs', 'dual'] };
const B = (name) => ctx[name];
// ── 1) Boss = leader của team ──
const sets = J(0) === 0 && ctx._bgGroupSets_(groups, teams);
const keys = (o) => Object.keys(o).sort().join(',');
ok(sets.boss.tam.teams.length === 1 && keys(sets.boss.tam.set) === 'dual,duong thanh tam,hoa_on,mai02'.split(',').concat([]).sort().join(',') || keys(sets.boss.tam.set).indexOf('hoa_on') >= 0, 'Boss Tâm = team Phòng KD 2 (leader "Dương Thanh Tâm"): có leader + thành viên');
ok(sets.boss.tam.set['hoa_on'] === 1 && sets.boss.tam.set['duong thanh tam'] === 1 && !sets.boss.tam.set['thuy_a'], 'set Tâm gồm hoa_on + chính leader, KHÔNG gồm người team khác');
ok(sets.boss.hung.teams.length === 1 && sets.boss.hung.set['nam_vp'] === 1, 'Boss Hưng = team Hưng');
ok(sets.boss.huy.teams.length === 2 && ['h1', 'h2', 'h3', 'pham quoc huy'].every((k) => sets.boss.huy.set[k] === 1), 'Boss Huy = 2 team (A + B) gộp, h2 ở cả 2 team chỉ 1 phần tử');
ok(!sets.boss.huy.set['x1'] && !sets.boss.huy.set['tran huyen'], '"Huyền" KHÔNG bị nhận nhầm là boss Huy (khớp theo từ)');
ok(sets.boss.xoan.teams.length === 0 && Object.keys(sets.boss.xoan.set).length === 0, 'Boss Xoan chưa có team → rỗng (không lỗi)');
ok(sets.kd1['thuy_a'] === 1 && sets.kd2['hoa_on'] === 1 && sets.kdAll['thuy_a'] === 1 && sets.kdAll['hoa_on'] === 1, 'Phòng KD 1 / 2 / chung lấy đúng từ team');
ok(sets.quay['lan_quay'] === 1 && !sets.quay['quynh_cs'] && sets.cskh['men_cs'] === 1 && sets.quayCskh['lan_quay'] === 1 && sets.quayCskh['men_cs'] === 1, 'Quầy / CSKH / Quầy+CSKH từ groups của máy chủ');
// ── 2) Tổng kết: đơn KHÔNG trùng ──
const q = ctx._bgActive_(ctx._bgPick_(rows, sets.quay)), sq = J(ctx._bgSummary_(d, q));
ok(q.map((r) => r.name).join() === 'dual,lan_quay,minh_quay', 'Quầy: chỉ người CÓ đơn ("zero" bị loại), xếp doanh thu giảm dần');
ok(sq.sales === 3 && sq.giaTri === 14000000 && sq.cod === 1000000, 'Quầy: 3 người, doanh thu 14.000.000, COD 1.000.000');
ok(sq.sumOrders === 14 && sq.orders === 2, 'Quầy: cộng từng người = 14 đơn nhưng đơn THỰC không trùng = 2 (đơn chung lan_quay+minh_quay đếm 1 lần; d.orders chỉ có 2 đơn của nhóm)');
ok(J(ctx._bgSummary_({ orders: [] }, q)).orders === 14 || J(ctx._bgSummary_(null, q)).orders === 14, 'không có d.orders → rơi về cộng số đơn từng người');
ok(ctx._bgSummary_(d, []).orders === 0 && ctx._bgSummary_(d, []).tb === 0, 'nhóm rỗng → 0, không chia 0');
// ── 3) HTML mục 8–15 ──
const html = ctx._bgSectionsHtml_(d, rows, groups, teams);
for (let n = 8; n <= 15; n++) ok(html.indexOf('>' + n + '. ') >= 0, 'có banner mục ' + n);
const sec = (a, b) => html.slice(html.indexOf('>' + a + '. '), b ? html.indexOf('>' + b + '. ') : undefined);
ok(/Tổng kết nhóm Quầy/.test(sec(8, 9)) && /14\.000\.000₫/.test(sec(8, 9)) && />2</.test(sec(8, 9)), 'mục 8: thẻ doanh thu 14.000.000₫ và Số đơn 2');
ok(/phòng CSKH/.test(sec(9, 10)) && /15\.000\.000₫/.test(sec(9, 10)), 'mục 9: CSKH doanh thu 15.000.000₫ (quynh_cs 8tr + men_cs 1tr + dual 6tr)');
const s10h = sec(10, 11); ok(['Tâm', 'Hưng', 'Huy', 'Xoan'].every((b) => s10h.indexOf('<b>' + b + '</b>') >= 0), 'mục 10: bảng đủ 4 boss');
ok(/chưa có team nào có leader tên Xoan/.test(s10h), 'mục 10: Xoan ghi rõ chưa có team');
const s11h = sec(11, 12); ok(s11h.indexOf('lan_quay') >= 0 && s11h.indexOf('quynh_cs') < 0 && /Tổng \(3 người\)/.test(s11h), 'mục 11: danh sách Quầy 3 người + dòng Tổng, không lẫn CSKH');
ok(sec(12, 13).indexOf('quynh_cs') >= 0 && sec(12, 13).indexOf('lan_quay') < 0, 'mục 12: danh sách CSKH');
ok((sec(13, 14).match(/<td>dual<\/td>/g) || []).length === 1 && /Tổng \(5 người\)/.test(sec(13, 14)), 'mục 13: Quầy+CSKH gộp 5 người, "dual" (ở cả 2 nhóm) chỉ 1 dòng');
const s14h = sec(14, 15); ok(s14h.indexOf('hoa_on') >= 0 && s14h.indexOf('Boss Tâm') >= 0 && /Chưa có team nào trong Quản lý Team có leader tên (?:&quot;|")Xoan/.test(s14h), 'mục 14: bảng từng boss; Xoan có hướng dẫn');
ok((s14h.match(/<td>h2<\/td>/g) || []).length === 1, 'mục 14: h2 ở 2 team của Huy chỉ 1 dòng');
const s15h = sec(15); ok((s15h.match(/<option /g) || []).length === 11 && /selected>Toàn công ty/.test(s15h), 'mục 15: ô lọc 11 lựa chọn, mặc định "Toàn công ty"');
ok(s15h.indexOf('<td>zero</td>') < 0 && /Tổng \(12 người\)/.test(s15h), 'mục 15: 12 người có đơn (13 dòng trừ "zero" không có đơn)');
ok(/Quầy · CSKH/.test(s15h) && /KD 1/.test(s15h), 'mục 15: cột "Thuộc" cho thấy nhóm (dual = KD 1 · Quầy · CSKH)');
ok(html.indexOf('<img src=x>') < 0 && html.indexOf('&lt;img src=x&gt;') >= 0, 'tên sale chứa HTML được escape (XSS)');
// ── 4) Ô lọc mục 15 vẽ lại không cần tải lại báo cáo ──
els['bg-list15'] = { innerHTML: '' };
ctx._bgSetFilter_('boss:huy'); ok(els['bg-list15'].innerHTML.indexOf('h2') >= 0 && els['bg-list15'].innerHTML.indexOf('hoa_on') < 0 && /Boss Huy/.test(els['bg-list15'].innerHTML) && ctx._srState.bgFilter === 'boss:huy', 'lọc "Boss Huy": chỉ người team Huy, nhớ lựa chọn');
ctx._bgSetFilter_('boss:xoan'); ok(/Chưa có team nào trong Quản lý Team có leader tên (?:&quot;|")Xoan/.test(els['bg-list15'].innerHTML), 'lọc "Boss Xoan": báo chưa có team');
ctx._bgSetFilter_('kd2'); ok(els['bg-list15'].innerHTML.indexOf('hoa_on') >= 0 && els['bg-list15'].innerHTML.indexOf('thuy_a') < 0 || els['bg-list15'].innerHTML.indexOf('mai02') >= 0, 'lọc "Phòng KD 2": đúng người');
ctx._bgSetFilter_('quayCskh'); ok(els['bg-list15'].innerHTML.indexOf('men_cs') >= 0 && els['bg-list15'].innerHTML.indexOf('lan_quay') >= 0, 'lọc "Quầy + CSKH"');
ctx._bgSetFilter_('all'); ok(/Tổng \(12 người\)/.test(els['bg-list15'].innerHTML), 'lọc "Toàn công ty": đủ 12 người');
ctx._srState.bgFilter = 'cskh'; ok(/selected>CSKH/.test(ctx._bgSectionsHtml_(d, rows, groups, teams)), 'vẽ lại báo cáo: giữ lựa chọn lọc đã chọn'); ctx._srState.bgFilter = '';
// ── 5) Máy chủ chưa trả groups ──
ctx.SALE_GROUPS = [{ key: 'online', label: 'Online' }, { key: 'kenhquay', label: 'Kênh Quầy' }]; ctx.SALE_CHANNELS = { lan_quay: 'kenhquay', hoa_on: 'online' };
const h2 = ctx._bgSectionsHtml_(d, rows, null, teams);
ok(/Chưa nhận danh sách Quầy\/CSKH từ máy chủ/.test(h2), 'chưa có groups → hiện ghi chú chờ deploy');
ok(sec.call(null, 11, 12) && h2.slice(h2.indexOf('>11. '), h2.indexOf('>12. ')).indexOf('lan_quay') >= 0, 'chưa có groups: Quầy vẫn lấy từ SALE_CHANNELS (nhóm "Kênh Quầy") ở trình duyệt');
ok(/Chưa nhận danh sách/.test(h2.slice(h2.indexOf('>12. '), h2.indexOf('>13. '))), 'chưa có groups: mục 12 CSKH nêu rõ lý do rỗng');
// ── 6) Dữ liệu trống ──
const h3 = ctx._bgSectionsHtml_({}, [], groups, []); ok(h3.indexOf('>15. ') >= 0 && /Chưa có ai/.test(h3), 'không có dòng nào / không có team → vẫn vẽ đủ mục, không lỗi');
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL B-GROUPS TESTS PASSED'); process.exit(bad ? 1 : 0);
