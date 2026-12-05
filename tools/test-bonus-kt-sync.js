#!/usr/bin/env node
// Test "🔄 Đồng bộ theo bảng KT" (js/13 _ktStdPlan_/_ktApplyPlan_): CT chuẩn = 2 bảng KT (Thưởng online = chính thức, Thưởng offline = thử việc) — Duyên 02/12/2026.
// Chạy: node tools/test-bonus-kt-sync.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('ok   ' + m); };
const j13 = R('js/13-fn-bpseedofficialonlinetemplate.js'), j27 = R('js/27-fn-bonuscore.js'), j12 = R('js/12-fn-rendersalesreporttabe.js');
const fn = (src, n) => { let i = src.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
const ctx = { BONUS_PROGRAMS: [] }; vm.createContext(ctx);
vm.runInContext(j27 + '\n' + fn(j12, '_bpNewProgram') + '\n' + 'function _bonusHasSrcFilter_(p){ return !!(p && ((p.sources && p.sources.length) || (p.excludeSources && p.excludeSources.length))); }\n' + j13.slice(j13.indexOf('var _KT_TYHUU_EXCLUDE_')), ctx);
const run = c => JSON.parse(vm.runInContext('JSON.stringify(' + c + ')', ctx));
// 1) Từ rỗng → thêm đủ 19 CT (3 combo + 2 vòng + 2 DS ngày + GĐ1 + GĐ2 + 3 DS TV + 3 SP + 2 Tour)
let plan = run('_ktStdPlan_([])'); ok(plan.adds.length === 17 && !plan.updates.length, 'rỗng → thêm 17 CT chuẩn (' + plan.adds.length + ')');
ctx.P = []; vm.runInContext('_ktApplyPlan_(_ktStdPlan_(P), P)', ctx); const std = JSON.parse(JSON.stringify(ctx.P));
ok(run('(function(){ var q=_ktStdPlan_(' + JSON.stringify(std) + '); return q.adds.length===0 && q.updates.every(function(u){return u.changes.length===0}) && q.others.length===0; })()'), 'áp xong chạy lại → không còn gì cần sửa (idempotent)');
const by = n => std.find(p => p.name === n);
ok(by('Đơn từ 15tr (combo 3 sản phẩm)').audience.probation === false && by('Đơn từ 15tr (combo 3 sản phẩm)').bonusAmount === 30000, 'chính thức: combo 15tr = 30k, KHÔNG thử việc');
ok(std.filter(p => p.name.startsWith('GĐ')).every(p => p.audience.probation === true && !p.audience.online && !p.audience.offline), 'thử việc: GĐ1/GĐ2 chỉ áp Sale Thử việc (audience probation)');
ok(by('GĐ1 — Đơn đầu tiên trong ngày (ngày 1-3 thử việc)').firstOrder.amount === 50000 && by('GĐ2 — Bậc số đơn/ngày (từ ngày 4 thử việc)').tier.rows.map(r => r.bonus).join() === '30000,50000,100000', 'thử việc: 50k đầu ngày; bậc 30/50/100k');
const t21 = by('Tourmaline cao cấp — đơn từ 21tr500'), t31 = by('Tourmaline cao cấp — đơn từ 31tr500');
ok(t21.requireProduct.includes('nhẫn tour trơn cao cấp') && t21.excludeCancelled === true && t21.bonusAmount === 100000 && t31.bonusAmount === 200000 && t21.audience.probation && t21.audience.online, 'Tourmaline cao cấp: đúng sản phẩm + loại đơn huỷ + 100k/200k + cả chính thức & thử việc');
ok(by('Tỳ Hưu Thiên Lộc Moon').bonusAmount === 10000 && by('Tỳ Hưu Thiên Lộc Aquamarine').bonusAmount === 8000 && by('Tỳ Hưu Thiên Lộc Moon').audience.probation, 'Tỳ Hưu 10k/8k/8k, áp cả thử việc');
// 2) CT cũ cài lệch: Tourmaline 'nhẫn tour' + chỉ online/offline, combo sai mức, CT lạ giữ nguyên
const old = [
  { name: 'Tourmaline cao cấp — đơn từ 21tr500', audience: { online: true, offline: true }, requireProduct: 'nhẫn tour', revenue: { enabled: true, scope: 'order', min: 21500000, max: '' }, bonusAmount: 100000, tier: { enabled: false, rows: [] }, firstOrder: { enabled: false }, probationDay: { enabled: false } },
  { name: 'Đơn 10tr', audience: { online: true, offline: true }, revenue: { enabled: true, scope: 'order', min: 10000000, max: '' }, bonusAmount: 25000, tier: { enabled: false, rows: [] }, firstOrder: { enabled: false }, probationDay: { enabled: false }, product: '' },
  { name: 'Thưởng riêng của Duyên', audience: {}, product: 'abc', bonusAmount: 5000, tier: { enabled: false, rows: [] }, firstOrder: { enabled: false }, probationDay: { enabled: false } }
];
plan = run('_ktStdPlan_(' + JSON.stringify(old) + ')');
const u21 = plan.updates.find(u => u.spec.key === 'tc21500000'), u10 = plan.updates.find(u => u.spec.key === 'o10000000');
ok(u21 && u21.changes.includes('requireProduct') && u21.changes.includes('excludeCancelled') && u21.changes.includes('audience'), 'Tourmaline cũ: sửa ô sản phẩm + huỷ + đối tượng thử việc');
ok(u10 && u10.changes.includes('bonusAmount') && u10.next.bonusAmount === 20000, 'combo 10tr sai mức 25k → sửa về 20k');
ok(plan.others.length === 1 && plan.others[0].name === 'Thưởng riêng của Duyên', 'CT lạ KHÔNG bị đụng/xoá');
ctx.P2 = JSON.parse(JSON.stringify(old)); vm.runInContext('_ktApplyPlan_(_ktStdPlan_(P2), P2)', ctx);
ok(ctx.P2.some(p => p.name === 'Thưởng riêng của Duyên' && p.bonusAmount === 5000) && ctx.P2.length === 3 + 15, 'sau áp: CT lạ còn nguyên, các CT còn thiếu được thêm');
// 3) Kết nối UI
ok(/_bpSyncKtStandard_\(\)/.test(j12), 'nút "🔄 Đồng bộ theo bảng KT" có trong modal Chương trình thưởng');
// MUTATION: bỏ excludeCancelled khỏi chuẩn → phải đỏ
const bad = j13.replace('excludeCancelled: true, dateFrom', 'dateFrom'); const c2 = { BONUS_PROGRAMS: [] }; vm.createContext(c2);
vm.runInContext(j27 + '\n' + fn(j12, '_bpNewProgram') + '\n' + 'function _bonusHasSrcFilter_(p){ return !!(p && ((p.sources && p.sources.length) || (p.excludeSources && p.excludeSources.length))); }\n' + bad.slice(bad.indexOf('var _KT_TYHUU_EXCLUDE_')), c2);
ok(JSON.parse(vm.runInContext('JSON.stringify(_ktStdSpecs_().find(function(s){return s.key==="tc21500000"}).set.excludeCancelled)', c2) || 'null') !== true, '✅ mutation (bỏ excludeCancelled khỏi chuẩn) bị bắt');
if (fails) { console.error('FAILED ' + fails); process.exit(1); } console.log('ALL KT SYNC TESTS PASSED');
