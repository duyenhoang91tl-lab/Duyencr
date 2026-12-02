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
vm.runInContext(['_scpNorm_', '_scpListOf_', '_scpSet_', '_scpGroupNames_', '_scpGroupListOf_', '_scpFmtDate_', '_scpTeamGroups_'].map(n => fn(j62, n)).join('\n') + '\nvar _scpGroupMemo_=null; function _scpGroupMap_(){ return new Map(); }\n' + fn(j01, '_saleChannelOf_') + '\n' + fn(j01, '_saleChannelOf_').replace('_saleChannelOf_', '_x_') + '\n' +
  fn(j62, '_saleChannelOn_') + '\nfunction saveSaleChannelPeriods(){ savedPer = (typeof savedPer==="undefined"?0:savedPer)+1; }\nvar savedPer = 0;\n' + j13.slice(j13.indexOf('var _tb = {')), ctx);
const run = c => vm.runInContext(c, ctx), J = c => { const s = vm.runInContext('JSON.stringify(' + c + ')', ctx); return s === undefined ? undefined : JSON.parse(s); };
// 1) Chọn Thử việc cho An (+ ngày bắt đầu tính thưởng) → mốc probation
run("_tbSet_(encodeURIComponent('An'),'stage','tv')"); run("_tbSet_(encodeURIComponent('An'),'bonusFrom','2026-11-05')");
ok(J("SALE_CHANNEL_PERIODS['An']").length === 1 && J("SALE_CHANNEL_PERIODS['An']")[0].channel === 'probation' && J("SALE_CHANNEL_PERIODS['An']")[0].bonusFrom === '2026-11-05', 'Thử việc → mốc probation + ngày bắt đầu tính thưởng');
ok(run("_saleChannelOn_('An','2026-11-10')") === 'probation', 'báo cáo đọc ra Sale thử việc');
// 2) Đặt "lên chính thức từ" → 2 mốc; trước ngày = thử việc, sau ngày = chính thức đội mặc định
run("_tbSet_(encodeURIComponent('An'),'ctFrom','2026-12-01')");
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
// MUTATION: Thử việc ghi nhầm sang chính thức → phải đỏ
const bad = j13.replace("if (m.stage === 'tv'){ var l = [{ from: '', channel: 'probation' }];", "if (m.stage === 'tv'){ var l = [{ from: '', channel: 'online' }];");
const c2 = Object.assign({}, ctx, { SALE_CHANNELS: {}, SALE_CHANNEL_PERIODS: {} }); vm.createContext(c2);
vm.runInContext(['_scpNorm_', '_scpListOf_', '_scpSet_', '_scpGroupNames_', '_scpGroupListOf_', '_scpFmtDate_', '_scpTeamGroups_'].map(n => fn(j62, n)).join('\n') + '\nvar _scpGroupMemo_=null; function _scpGroupMap_(){ return new Map(); }\n' + fn(j01, '_saleChannelOf_') + '\n' + fn(j62, '_saleChannelOn_') + '\nfunction saveSaleChannelPeriods(){}\n' + bad.slice(bad.indexOf('var _tb = {')), c2);
vm.runInContext("_tbSet_(encodeURIComponent('An'),'stage','tv')", c2); ok(vm.runInContext("_saleChannelOn_('An','2026-11-10')", c2) !== 'probation', '✅ mutation (thử việc ghi nhầm) bị bắt');
if (fails) { console.error('FAILED ' + fails); process.exit(1); } console.log('ALL THUONG SALE PAGE TESTS PASSED');
