#!/usr/bin/env node
// Test (Duyên 02/12/2026): thưởng riêng nguồn "CSKH Duyên" theo giá trị đơn: 950k–<3tr 50k · 3–<5tr 70k · 5–<10tr 100k · 10–<15tr 150k · 15–<20tr 200k · 20–<25tr 250k · ≥25tr 300k.
// Chạy: node tools/test-bonus-cskh-duyen.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const j12 = R('js/12-fn-rendersalesreporttabe.js'), j13 = R('js/13-fn-bpseedofficialonlinetemplate.js'), j01 = R('js/01-fn-splitmulti.js'), j05 = R('js/05-fn-saveeditphone.js'), j27 = R('js/27-fn-bonuscore.js'), j62 = R('js/62-sale-channel-periods.js');
const fn = (src, n) => { let i = src.indexOf('\nfunction ' + n + '('); if (i < 0) i = src.indexOf('\nasync function ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
const fnAny = (n) => { try { return fn(j13, n); } catch (e) { return fn(j12, n); } };
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('ok   ' + m); };
function load(m13) {
  const ctx = { loadLS: () => null, SALE_CHANNELS: { 'Dung Nguyen': 'online' }, SALE_CHANNEL_PERIODS: {}, BONUS_PROGRAMS: [], _srMoney: n => String(n), accounts: [], _acctNamesOf: () => [] };
  vm.createContext(ctx);
  const s13 = m13 ? m13(j13) : j13;
  const f13 = n => { try { return fn(s13, n); } catch (e) { return fn(j12, n); } };
  vm.runInContext(j27 + '\n' + fn(j05, 'esc') + fn(j01, 'splitMulti_') + j01.match(/function isNumTagSale_\(x\)\{[^\n]*\}/)[0] + '\nvar _SALE_ALIAS_MAP = {};\n' + fn(j01, '_cfgAliasesOf') + fn(j01, '_cfgByAlias') + fn(j01, '_saleChannelOf_') + ['_scpNorm_', '_scpListOf_', '_saleChannelOn_'].map(n => fn(j62, n)).join('\n') +
    ['_bonusProgramApplies_', '_ddmmyyyyToYmd_', '_daysSinceStart_', '_saleStartDate_', '_bonusProductQty_', '_bonusNamesOfOrder_', '_bonusParticipants_', '_bonusCodeTokens_', '_bonusMergeGhep_', '_bonusDedupeOrders_', '_bonusIsTourCaoCap_', '_orderRevenueShares_',
      '_bonusNormSrc_', '_bonusSourceOk_', '_bonusHasSrcFilter_', '_bonusSourceExcluded_', '_bonusOrderProductQtys_', '_bonusAggSources_', '_bonusRequireKw_', '_bonusRequireProductOk_', '_computeBonusData_', '_bpNewProgram', '_ktFold_', '_ktIsTourCC_', '_ktRev_', '_ktSame_', '_ktDupSafe_'].map(n => fnAny(n)).join('\n') +
    `\nvar _KT_TYHUU_EXCLUDE_ = 'x';\n` + ['_ktStdSpecs_', '_ktStdPlan_'].map(f13).join('\n') + `\nvar _CSKH_PREFIX_ = 'CSKH Duyên — ';\n` + ['_cskhSpecs_', '_cskhPlan_', '_cskhApplyPlan_', '_cskhFindSources_'].map(f13).join('\n'), ctx);
  return ctx;
}
const SRC = 'CSKH Duyên';
function seed(ctx, progs) { return vm.runInContext('(function(P,S){ var pl=_cskhPlan_(P,S); _cskhApplyPlan_(pl,P,S); return P; })', ctx)(progs, [SRC]); }
const ord = (id, val, nguon) => ({ id, saleBan: 'Dung Nguyen', nguonDon: nguon || SRC, sanPham: 'NHẪN', soLuong: '1', giaTriDon: val, ghiChu: id + 'T11/2026', ngayTao: '12/11/2026 10:00', baseNgayTao: '2026-11-12', donGoc: true });
function suite(ctx) {
  const run = (progs, orders) => { ctx.P = progs; ctx.O = orders; return JSON.parse(vm.runInContext('BONUS_PROGRAMS = P; JSON.stringify(_computeBonusData_(O))', ctx)); };
  const tot = r => (r.bySale.find(x => x.name === 'Dung Nguyen') || { total: 0 }).total;
  const progs = seed(ctx, []);
  ok(progs.length === 7 && progs.every(p => p.sources.length === 1 && p.sources[0] === SRC), 'tạo đúng 7 CT, gắn nguồn ' + SRC);
  const sorted = progs.slice().sort((a, b) => a.revenue.min - b.revenue.min);
  ok(sorted.every((p, i) => i === sorted.length - 1 ? p.revenue.max === '' : Number(p.revenue.max) === sorted[i + 1].revenue.min - 1), 'các bậc liền nhau, KHÔNG chồng (max = mốc bậc sau − 1; bậc cuối bỏ trống)');
  [[949999, 0], [950000, 50000], [2999999, 50000], [3000000, 70000], [4999999, 70000], [5850000, 100000], [8895000, 100000], [9999999, 100000], [10000000, 150000], [14999999, 150000], [15000000, 200000], [19999999, 200000], [20000000, 250000], [24999999, 250000], [25000000, 300000], [60000000, 300000]]
    .forEach(([v, e]) => { const t = tot(run(JSON.parse(JSON.stringify(progs)), [ord('1', v)])); ok(t === e, 'đơn CSKH ' + v + ' → ' + e + ' (được ' + t + ')'); });
  ok(tot(run(JSON.parse(JSON.stringify(progs)), [ord('2', 12000000, 'fb')])) === 0, 'đơn nguồn khác (fb) 12tr → KHÔNG thưởng CSKH');
  ok(tot(run(JSON.parse(JSON.stringify(progs)), [ord('3', 12000000, 'cskh duyên')])) === 150000, 'tên nguồn không phân biệt hoa/thường');
  // 1 bill 1 CT: đơn CSKH 12tr có thêm CT combo 10tr (20k) → chỉ CT cao nhất 150k, không cộng 170k
  const bill10 = { id: 'c', name: 'Don tu 10tr', dateFrom: '', dateTo: '', audience: { online: true, offline: true }, product: '', requireProduct: '', tier: { enabled: false, rows: [] }, revenue: { enabled: true, scope: 'order', min: 10000000, max: '' }, firstOrder: { enabled: false }, probationDay: { enabled: false }, sources: [], excludeSources: [], bonusAmount: 20000 };
  ok(tot(run(JSON.parse(JSON.stringify(progs)).concat([bill10]), [ord('4', 12000000)])) === 150000, 'đơn CSKH 12tr + CT combo thường → chỉ 150k (1 bill 1 CT, cao nhất)');
  ok(tot(run(JSON.parse(JSON.stringify(progs)).concat([bill10]), [ord('5', 12000000, 'fb')])) === 20000, 'đơn nguồn khác vẫn ăn CT thường 20k như cũ');
  // chạy lại không nhân đôi + sửa CT lệch
  const again = seed(ctx, JSON.parse(JSON.stringify(progs))); ok(again.length === 7, 'tạo mẫu lần 2 → vẫn 7 CT (không trùng)');
  const bad = JSON.parse(JSON.stringify(progs)); bad[2].bonusAmount = 1; bad[3].sources = [];
  const fixed = seed(ctx, bad); ok(fixed.length === 7 && fixed[2].bonusAmount === 100000 && fixed[3].sources[0] === SRC, 'CT lệch mức/nguồn được sửa lại, không thêm bản mới');
  ok(vm.runInContext('_cskhFindSources_(["fb","CSKH-Duyên","CSKH Khác","Tiktok"]).join("|")', ctx) === 'CSKH-Duyên', 'tìm nguồn: ưu tiên tên có "cskh" + "duyên"');
  // Đồng bộ KT không được nhận nhầm/sửa/xoá 7 CT CSKH (min 10/15/20tr trùng mốc combo)
  const plan = JSON.parse(vm.runInContext('JSON.stringify((function(P){ var pl=_ktStdPlan_(P); return {upd:pl.updates.map(u=>u.program.name), dups:pl.dups.length, others:pl.others.map(p=>p.name)}; })(P))', Object.assign(ctx, { P: JSON.parse(JSON.stringify(progs)) }) && ctx));
  ok(plan.dups === 0 && !plan.upd.some(n => /CSKH/.test(n)) && plan.others.length === 7, 'đồng bộ KT bỏ qua 7 CT CSKH (không sửa, không coi là trùng): others=' + plan.others.length);
}
suite(load()); console.log(fails ? '❌ ' + fails + ' lỗi' : '✅ test-bonus-cskh-duyen: đạt');
if (fails) process.exit(1);
const muts = [
  ['max inclusive sai (dưới 3tr = 3tr)', s => s.replace('[950000, 2999999, 50000', '[950000, 3000000, 50000')],
  ['sai mức 5–10tr', s => s.replace('5000000, 9999999, 100000', '5000000, 9999999, 90000')],
  ['không gắn nguồn khi tạo', s => s.replace("sources: (sources || []).slice() }); programs.push(p);", "sources: [] }); programs.push(p);")],
  ['tạo mẫu luôn thêm mới (nhân đôi)', s => s.replace('if (!p){ plan.adds.push(sp); return; }', 'plan.adds.push(sp); return;')],
  ['bỏ guard đồng bộ KT', s => s.replace('!_bonusHasSrcFilter_(p) && sp.match(p)', 'sp.match(p)')],
];
let bad = 0;
muts.forEach(([n, f]) => { if (f(j13) === j13) { console.log('❌ mutation không áp dụng:', n); bad++; return; } const so = console.log, se = console.error; let c = false; console.log = () => {}; console.error = () => {}; const f0 = fails; try { fails = 0; suite(load(f)); c = fails > 0; } catch (e) { c = true; } fails = f0; console.log = so; console.error = se; console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);
