#!/usr/bin/env node
// Test màn "🏆 Thưởng Sale" (js/13, tiền tố _tb) — tab Phân loại Sale: Thử việc / Chính thức ghi đúng SALE_CHANNELS + SALE_CHANNEL_PERIODS (Duyên 02/12/2026).
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('ok   ' + m); };
const j13 = R('js/13-fn-bpseedofficialonlinetemplate.js'), j62 = R('js/62-sale-channel-periods.js'), j01 = R('js/01-fn-splitmulti.js');
const fn = (src, n) => { let i = src.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
const els = {}; const mkEl = () => ({ classList: { _s: new Set(), add(c){ this._s.add(c); }, remove(c){ this._s.delete(c); }, contains(c){ return this._s.has(c); } }, innerHTML: '' });
const ctx = { console, loadLS: () => null, SALE_CHANNELS: {}, SALE_CHANNEL_PERIODS: {}, SALE_GROUPS: [{ key: 'online', label: 'Online' }, { key: 'offline', label: 'Văn phòng' }], currentUser: { role: 'admin' }, gsUrl: '', toast: m => (ctx.toasts.push(m)), toasts: [],
  esc: s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), _cfgByAlias: (o, n) => o[n], _cfgAliasesOf: n => [n], _allCSNames: () => ['An', 'Binh', 'Chi'],
  _groupNamesByPerson: ns => ns.map(n => ({ names: [n], primary: n })), saveSaleChannels: () => { ctx.savedCh++; }, savedCh: 0, document: { body: { classList: { add(){}, remove(){} } }, getElementById: id => els[id] || null, createElement: () => mkEl() } };
ctx.document.body.appendChild = e => { els['tb-page'] = e; };
vm.createContext(ctx);
vm.runInContext(['_scpNorm_', '_scpListOf_', '_scpSet_', '_scpGroupNames_', '_scpGroupListOf_', '_scpFmtDate_', '_scpTeamGroups_'].map(n => fn(j62, n)).join('\n') + '\nvar _scpGroupMemo_=null; function _scpGroupMap_(){ return new Map(); }\n' + fn(R('js/27-fn-bonuscore.js'), '_bcAddMonthYmd_') + fn(j01, '_saleChannelOf_') + '\n' + fn(j01, '_saleChannelOf_').replace('_saleChannelOf_', '_x_') + '\n' +
  fn(j62, '_saleChannelOn_') + '\nfunction saveSaleChannelPeriods(){ savedPer = (typeof savedPer==="undefined"?0:savedPer)+1; }\nvar savedPer = 0;\n' + j13.slice(j13.indexOf('var _tb = {')), ctx);
const run = c => vm.runInContext(c, ctx), J = c => { const s = vm.runInContext('JSON.stringify(' + c + ')', ctx); return s === undefined ? undefined : JSON.parse(s); };
// 1) Chọn Thử việc cho An (+ ngày bắt đầu tính thưởng) → mốc probation
run("_tbSet_(encodeURIComponent('An'),'stage','tv')"); run("_tbSet_(encodeURIComponent('An'),'bonusFrom','2026-11-05')");
ok(J("SALE_CHANNEL_PERIODS['An']").length === 1 && J("SALE_CHANNEL_PERIODS['An']")[0].channel === 'probation' && J("SALE_CHANNEL_PERIODS['An']")[0].bonusFrom === '2026-11-05', 'Thử việc → mốc probation + ngày bắt đầu tính thưởng');
ok(run("_saleChannelOn_('An','2026-11-10')") === 'probation', 'báo cáo đọc ra Sale thử việc');
// 2) Đặt "lên chính thức từ" → 2 mốc; trước ngày = thử việc, sau ngày = chính thức đội mặc định
run("_tbSet_(encodeURIComponent('An'),'tvFrom','2026-11-01')");
ok(run("_tbModel_('An').ctFrom") === '2026-12-01' && J("SALE_CHANNEL_PERIODS['An'][0]").from === '2026-11-01' && J("SALE_CHANNEL_PERIODS['An'][0]").bonusFrom === '2026-11-05', 'chọn ngày bắt đầu thử việc 01/11 → tự lên chính thức 01/12 (+1 tháng), giữ ngày áp dụng CT 05/11');
ok(J("SALE_CHANNEL_PERIODS['An']").length === 2 && run("_saleChannelOn_('An','2026-11-30')") === 'probation' && run("_saleChannelOn_('An','2026-12-02')") === 'online', 'mốc lên chính thức: trước = thử việc, sau = Online');
ok(run("_tbModel_('An').stage") === 'ct' && run("_tbModel_('An').complex") === false, 'mô hình đọc lại đúng (hôm nay > mốc → Chính thức), không bị coi là phức tạp');
// 3) Chính thức trực tiếp cho Binh, chọn đội Văn phòng
run("_tbSet_(encodeURIComponent('Binh'),'stage','ct')"); run("_tbSet_(encodeURIComponent('Binh'),'team','offline')");
ok(run("SALE_CHANNELS['Binh']") === 'offline' && !J("SALE_CHANNEL_PERIODS['Binh']") && run("_tbModel_('Binh').stage") === 'ct', 'Chính thức + đội Văn phòng → SALE_CHANNELS, không mốc');
// 4) Về chưa phân loại xoá hết; đổi Thử việc → Chính thức (không ngày) xoá mốc
run("_tbSet_(encodeURIComponent('Binh'),'stage','')"); ok(run("SALE_CHANNELS['Binh']") === undefined, 'Chưa phân loại → xoá đội');
run("_tbSet_(encodeURIComponent('Chi'),'stage','tv')"); run("_tbSet_(encodeURIComponent('Chi'),'stage','ct')");
ok(!J("SALE_CHANNEL_PERIODS['Chi']") && run("SALE_CHANNELS['Chi']") === 'online', 'Thử việc → Chính thức: bỏ mốc probation, đội Online');
// 5) Nhiều mốc phức tạp: khoá, không ghi đè
run("SALE_CHANNEL_PERIODS['An'] = [{from:'',channel:'probation'},{from:'2026-10-01',channel:'online'},{from:'2026-12-01',channel:'offline'}]");
const before = JSON.stringify(ctx.SALE_CHANNEL_PERIODS['An']); run("_tbSet_(encodeURIComponent('An'),'stage','tv')");
ok(JSON.stringify(ctx.SALE_CHANNEL_PERIODS['An']) === before && run("_tbModel_('An').complex") === true, 'Sale có ≥3 mốc: không bị ghi đè, hiện nút Sửa mốc');
// 6) Không phải admin → chặn
ctx.currentUser.role = 'cs'; run("SALE_CHANNELS['Chi'] = 'online'; _tbSet_(encodeURIComponent('Chi'),'stage','tv')"); ok(run("SALE_CHANNELS['Chi']") === 'online' && !J("SALE_CHANNEL_PERIODS['Chi']"), 'không phải admin → không ghi'); ctx.currentUser.role = 'admin';
// 7) Mở màn: dựng HTML đủ cột + bộ lọc
run('openThuongSale()'); const html = els['tb-page'].innerHTML; ok(/Thưởng Sale/.test(html) && /Thử việc/.test(html) && /Chính thức/.test(html) && /Chưa phân loại/.test(html), 'màn mở ra có tab + bộ lọc 3 giai đoạn');
ok(/f:'openThuongSale'/.test(R('js/29-sidenav.js')) && /thuongsale/.test(R('js/37-fn-configpage.js')) && /'act:thuongsale'/.test(R('js/29-sidenav.js')), 'đã đăng ký trong Settings (sidenav + hub)');
// ── BƯỚC B: tab Chương trình thưởng ──
const j27 = R('js/27-fn-bonuscore.js'), j12 = R('js/12-fn-rendersalesreporttabe.js');
vm.runInContext(j27 + '\n' + fn(j13, '_ktIsTourCC_') + '\nvar BONUS_PROGRAMS = [], _savedProg = 0; function saveBonusPrograms(){ _savedProg++; }', ctx);
const P = (o) => Object.assign({ id: 'x' + Math.random(), name: '', audience: { online: false, offline: false }, product: '', requireProduct: '', tier: { enabled: false, rows: [] }, revenue: { enabled: false, scope: 'order', min: '', max: '' }, firstOrder: { enabled: false, amount: '' }, probationDay: { enabled: false }, sources: [], prodRules: { enabled: false, items: [] }, bonusAmount: '' }, o);
ctx.PS = [P({ id: 'a', name: 'Đơn từ 15tr', audience: { online: true, offline: true }, revenue: { enabled: true, scope: 'order', min: 15e6, max: '' }, bonusAmount: 30000 }),
  P({ id: 'b', name: 'GĐ1', audience: { probation: true }, firstOrder: { enabled: true, amount: 50000 }, probationDay: { enabled: true, from: 1, to: 3 } }),
  P({ id: 'c', name: 'Tỳ Hưu Moon', audience: { online: true, offline: true, probation: true }, product: 'tỳ hưu thiên lộc+moon', bonusAmount: 10000 }),
  P({ id: 'd', name: 'Thưởng lạ', audience: {} })];
run('BONUS_PROGRAMS = PS');
ok(J("BONUS_PROGRAMS.map(_tbProgGroup_)").join() === 'ct,tv,both,other', 'nhóm CT theo đối tượng: Chính thức / Thử việc / Dùng chung / Khác');
run("_tbProgSet_('a','on',false)"); ok(run("BONUS_PROGRAMS[0].disabled") === true && run('_savedProg') >= 1, 'bỏ tích Bật → p.disabled=true và đã lưu (không xoá)');
run("_tbProgSet_('a','on',true)"); ok(run("BONUS_PROGRAMS[0].disabled") === false, 'tích lại Bật');
run("_tbProgSet_('a','tv',true)"); ok(run("BONUS_PROGRAMS[0].audience.probation") === true && run("BONUS_PROGRAMS[0].audience.online") === true, 'tích Thử việc giữ nguyên Chính thức → thành Dùng chung');
run("_tbProgSet_('a','ct',false)"); ok(run("BONUS_PROGRAMS[0].audience.online") === false && run("BONUS_PROGRAMS[0].audience.offline") === false && run("BONUS_PROGRAMS[0].audience.probation") === true, 'bỏ Chính thức (online+offline cùng tắt)');
run("_tbProgSet_('a','amount','45.000')"); ok(run("BONUS_PROGRAMS[0].bonusAmount") === 45000, 'sửa mức tiền "45.000" → 45000');
run("_tb.tab='prog'; _tbProgSet_('c','on',true)"); run('openThuongSale()'); run("_tb.tab='prog'; _tbRender_()");
const h2 = els['tb-page'].innerHTML; run("_tbProgSet_('a','ct',true);_tbProgSet_('a','tv',false)"); run('_tbRender_()'); const h3 = els['tb-page'].innerHTML; ok(/CHÍNH THỨC/.test(h3) && /THỬ VIỆC/.test(h2) && /DÙNG CHUNG/.test(h2) && /Đồng bộ theo bảng KT/.test(h2) && /Thưởng lạ/.test(h2), 'tab hiện đủ 4 nhóm + nút Đồng bộ');
ctx.currentUser.role = 'cs'; run("_tbProgSet_('c','on',false)"); ok(run("BONUS_PROGRAMS[2].disabled") !== true, 'không phải admin → không đổi'); ctx.currentUser.role = 'admin';
// Engine & GAS tôn trọng cờ disabled
ok(/if \(p\.disabled\) return false;/.test(j12.slice(j12.indexOf('function _bonusProgramApplies_'), j12.indexOf('function _bonusProgramApplies_') + 200)) && /function _csBonusApplies_[^\n]*\n  if \(p\.disabled\) return false;/.test(R('gas_v13.js')), 'engine web + GAS bỏ qua CT disabled');
// ── BƯỚC C: tab Nhóm sản phẩm ──
vm.runInContext(fn(R('js/12-fn-rendersalesreporttabe.js'), '_bonusProductQty_') + '\n' + fn(R('js/12-fn-rendersalesreporttabe.js'), '_bpNormalize_'), ctx);
const prods = [{ code: 'M1', name: 'NHẪN TỲ HƯU THIÊN LỘC MOON', qty: 9 }, { code: 'M2', name: 'LẮC TỲ HƯU THIÊN LỘC MOON NGỌC LAM', qty: 3 }, { code: 'A1', name: 'NHẪN TỲ HƯU THIÊN LỘC AQUA', qty: 4 }, { code: 'T1', name: 'TRANG SỨC NHẪN TOUR TRƠN CAO CẤP', qty: 2 }, { code: 'V1', name: 'VÒNG CHUỖI', qty: 5 }];
ctx.PL = prods; ctx.PS2 = [P({ id: 'moon', name: 'Tỳ Hưu Thiên Lộc Moon', product: 'tỳ hưu thiên lộc+moon', excludeProduct: 'ngọc lam', bonusAmount: 10000 }), P({ id: 't21', name: 'Tourmaline cao cấp — đơn từ 21tr500', revenue: { enabled: true, scope: 'order', min: 21.5e6, max: '' }, bonusAmount: 100000 })];
run('BONUS_PROGRAMS = PS2; _tbP.list = PL; _tbP.draft = {}');
ok(J("_tbSuggest_(BONUS_PROGRAMS[0], PL).map(function(x){return x.code})").join() === 'M1', 'gợi ý Moon: chỉ M1 (loại M2 chất liệu ngọc lam)');
ok(J("_tbSuggest_(BONUS_PROGRAMS[1], PL).map(function(x){return x.code})").join() === 'T1', 'gợi ý Tourmaline cao cấp: chỉ nhẫn tour trơn cao cấp (T1)');
ok(J("_tbCodeProgs_().map(function(p){return p.id})").join() === 'moon,t21', 'nhóm theo SP: CT có từ khoá + Tourmaline cao cấp');
ok(J("Object.keys(_tbDraftOf_(BONUS_PROGRAMS[0]))").join() === 'm1', 'chưa lưu mã → mặc định tích sẵn các mã gợi ý');
run("_tbCodeTick_('moon', encodeURIComponent('V1'), true)"); run("_tbCodeTick_('moon', encodeURIComponent('M1'), false)");
ok(J("Object.keys(_tbDraftOf_(BONUS_PROGRAMS[0]))").join() === 'v1', 'tích thêm V1, bỏ M1 trong bản nháp');
run("_tbCodeSave_('moon')"); ok(J("BONUS_PROGRAMS[0].productCodes").join() === 'v1', 'Lưu mã → p.productCodes = [v1]');
run("_tbCodeTick_('moon', encodeURIComponent('V1'), false)"); run("_tbCodeSave_('moon')"); ok(run("BONUS_PROGRAMS[0].productCodes") === undefined, 'bỏ hết mã → xoá productCodes (quay về từ khoá tên)');
run("_tb.tab='prod'; _tbRender_()"); const h4 = els['tb-page'].innerHTML; ok(/Nhóm sản phẩm/.test(h4) && /gợi ý/.test(h4) && /Lưu mã/.test(h4), 'tab Nhóm sản phẩm hiện gợi ý + nút Lưu mã');
ctx.currentUser.role = 'cs'; run("_tbCodeTick_('t21', encodeURIComponent('T1'), true)"); run("_tbCodeSave_('t21')"); ok(run("BONUS_PROGRAMS[1].productCodes") === undefined, 'không phải admin → không lưu mã'); ctx.currentUser.role = 'admin';
// ── +1 THÁNG (Duyên 02/12/2026) ──
vm.runInContext(fn(R('js/27-fn-bonuscore.js'), '_bcAddMonthYmd_'), ctx);
ok(run("_bcAddMonthYmd_('2026-11-05',1)") === '2026-12-05' && run("_bcAddMonthYmd_('2026-01-31',1)") === '2026-02-28' && run("_bcAddMonthYmd_('2026-12-15',1)") === '2027-01-15', '+1 tháng: thường / kẹp cuối tháng (31/01→28/02) / qua năm');
run("_tbSet_(encodeURIComponent('Chi'),'stage','tv'); _tbSet_(encodeURIComponent('Chi'),'tvFrom','2026-11-20')");
ok(run("_tbModel_('Chi').bonusFrom") === '2026-11-20', 'chưa nhập ngày áp dụng CT → tự lấy = ngày bắt đầu thử việc');
// Engine: CT thử việc mở (không đặt "đến ngày") tự dừng sau 1 tháng kể từ ngày áp dụng; GĐ1 (đến ngày 3) không đổi
const c3 = { _saleStartDate_: () => '2026-11-05', splitMulti_: () => [] }; vm.createContext(c3);
const j12b = R('js/12-fn-rendersalesreporttabe.js'); vm.runInContext(fn(R('js/27-fn-bonuscore.js'), '_bcAddMonthYmd_') + fn(j12b, '_bonusProgramApplies_') + fn(j12b, '_daysSinceStart_'), c3);
c3.pd = { probationDay: { enabled: true, from: 4, to: '' }, audience: { probation: true } };
const ap = (d, ch) => { c3.d = d; c3.ch = ch; return vm.runInContext("_bonusProgramApplies_(pd, d, ch, 'X')", c3); };
ok(ap('2026-11-10', 'probation') === true && ap('2026-12-04', 'probation') === true && ap('2026-12-05', 'probation') === false, 'GĐ2 áp từ ngày 4, DỪNG từ 05/12 (= 05/11 + 1 tháng)');
c3.pd = { probationDay: { enabled: true, from: 1, to: 3 }, audience: { probation: true } };
ok(ap('2026-11-06', 'probation') === true && ap('2026-11-08', 'probation') === false, 'GĐ1 (ngày 1–3) giữ nguyên');
ok(/dateStr >= _bcAddMonthYmd_\(startYmd, 1\)/.test(R('gas_v13.js')), 'GAS (thưởng CS) cùng giới hạn 1 tháng');
// MUTATION: Thử việc ghi nhầm sang chính thức → phải đỏ
const bad = j13.replace("if (m.stage === 'tv'){ var l = [{ from: m.tvFrom || '', channel: 'probation' }];", "if (m.stage === 'tv'){ var l = [{ from: m.tvFrom || '', channel: 'online' }];");
const c2 = Object.assign({}, ctx, { SALE_CHANNELS: {}, SALE_CHANNEL_PERIODS: {} }); vm.createContext(c2);
vm.runInContext(['_scpNorm_', '_scpListOf_', '_scpSet_', '_scpGroupNames_', '_scpGroupListOf_', '_scpFmtDate_', '_scpTeamGroups_'].map(n => fn(j62, n)).join('\n') + '\nvar _scpGroupMemo_=null; function _scpGroupMap_(){ return new Map(); }\n' + fn(R('js/27-fn-bonuscore.js'), '_bcAddMonthYmd_') + fn(j01, '_saleChannelOf_') + '\n' + fn(j62, '_saleChannelOn_') + '\nfunction saveSaleChannelPeriods(){}\n' + bad.slice(bad.indexOf('var _tb = {')), c2);
vm.runInContext("_tbSet_(encodeURIComponent('An'),'stage','tv')", c2); ok(vm.runInContext("_saleChannelOn_('An','2026-11-10')", c2) !== 'probation', '✅ mutation (thử việc ghi nhầm) bị bắt');
if (fails) { console.error('FAILED ' + fails); process.exit(1); } console.log('ALL THUONG SALE PAGE TESTS PASSED');
