#!/usr/bin/env node
// Test (Duyên 02/12/2026: "chương trình thưởng thử việc/chính thức trên CRM bị double"):
// NGUYÊN NHÂN GỐC: 2 nút "🎁 Tạo mẫu" cũ thêm thẳng CT mỗi lần bấm (bấm 2 lần / bấm cả mẫu cũ + Đồng bộ KT = nhân đôi), còn "Đồng bộ" chỉ BÁO trùng, không dọn.
// Chạy: node tools/test-bonus-no-double.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('ok   ' + m); };
const j13 = R('js/13-fn-bpseedofficialonlinetemplate.js'), j27 = R('js/27-fn-bonuscore.js'), j12 = R('js/12-fn-rendersalesreporttabe.js');
const fn = (src, n) => { let i = src.indexOf('\nfunction ' + n + '('); if (i < 0) i = src.indexOf('\nasync function ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
function mk(j13src){
  const c = { BONUS_PROGRAMS: [], uiConfirm: async () => true, toast() {}, saveBonusPrograms() {}, _renderBonusProgramsModal() {} }; vm.createContext(c);
  const seedP = j12.slice(j12.indexOf('async function _bpSeedProbationTemplate_'), j12.indexOf('\n', j12.indexOf('async function _bpSeedProbationTemplate_')) + 1);
  const a = j13src.indexOf('var _KT_TYHUU_EXCLUDE_'), b = j13src.indexOf('// ═', j13src.indexOf('async function _bpSyncKtStandard_'));
  vm.runInContext(j27 + '\n' + fn(j12, '_bpNewProgram') + '\n' + 'function _bonusHasSrcFilter_(p){ return !!(p && ((p.sources && p.sources.length) || (p.excludeSources && p.excludeSources.length))); }\n' + j13src.slice(a, b) + '\n' + seedP + '\n' + j13src.slice(j13src.indexOf('async function _bpSeedOfficialOnlineTemplate_'), j13src.indexOf('\n', j13src.indexOf('async function _bpSeedOfficialOnlineTemplate_')) + 1), c);
  return c;
}
const dupNames = c => { const n = {}; c.BONUS_PROGRAMS.forEach(p => n[p.name] = (n[p.name] || 0) + 1); return Object.keys(n).filter(k => n[k] > 1); };
const run = (c, code) => vm.runInContext(code, c);
(async () => {
  // 1) Bấm các nút mẫu nhiều lần → KHÔNG nhân đôi
  let c = mk(j13);
  for (let i = 0; i < 3; i++) { await run(c, '_bpSeedProbationTemplate_()'); await run(c, '_bpSeedOfficialOnlineTemplate_()'); }
  await run(c, '_bpSyncKtStandard_()');
  ok(c.BONUS_PROGRAMS.length === 17 && !dupNames(c).length, 'bấm mẫu thử việc + chính thức 3 lần + đồng bộ → đúng 17 CT, không trùng (' + c.BONUS_PROGRAMS.length + ')');
  // 2) Dữ liệu ĐÃ nhân đôi sẵn (CT mẫu cũ 5 CT thử việc ×2, audience rỗng + ngày 2026) → đồng bộ dọn về 1 bản, đối tượng = thử việc
  c = mk(j13);
  await run(c, '_bpSyncKtStandard_()');
  const std = JSON.parse(JSON.stringify(c.BONUS_PROGRAMS));
  const tv = std.filter(p => /^GĐ/.test(p.name)).map(p => Object.assign({}, p, { id: 'old_' + p.id, audience: { online: false, offline: false }, dateFrom: '2026-08-11', dateTo: '2026-12-31' }));
  c.BONUS_PROGRAMS = std.concat(tv, std.filter(p => p.name === 'Đơn từ 15tr (combo 3 sản phẩm)').map(p => Object.assign({}, p, { id: 'x' })));
  ok(c.BONUS_PROGRAMS.length === 17 + 5 + 1, 'dựng dữ liệu đã nhân đôi (6 CT thừa)');
  await run(c, '_bpSyncKtStandard_()');
  ok(c.BONUS_PROGRAMS.length === 17 && !dupNames(c).length, 'đồng bộ dọn hết bản sao → 17 CT (' + c.BONUS_PROGRAMS.length + ')');
  ok(c.BONUS_PROGRAMS.filter(p => /^GĐ/.test(p.name)).every(p => p.audience.probation === true && !p.audience.online), 'GĐ thử việc chỉ áp Sale Thử việc');
  // 3) Mức thưởng đúng bảng ảnh KT (chính thức / thử việc)
  const by = n => c.BONUS_PROGRAMS.find(p => p.name === n);
  const amt = n => by(n).bonusAmount;
  ok(amt('Đơn từ 10tr (combo 2 sản phẩm)') === 20000 && amt('Đơn từ 15tr (combo 3 sản phẩm)') === 30000 && amt('Đơn từ 20tr (combo 4 sản phẩm)') === 40000, 'chính thức: bill combo 10/15/20tr = 20k/30k/40k');
  ok(amt('Bill vòng mix charm — đơn từ 15tr') === 20000 && amt('Bill vòng mix charm — DT từ 20tr') === 30000, 'chính thức: bill vòng mix charm V15/V20 = 20k/30k');
  ok(amt('Thưởng doanh số/ngày — đạt từ 60tr') === 50000 && amt('Thưởng doanh số/ngày — đạt từ 100tr') === 100000, 'chính thức: doanh số ngày 60tr/100tr = 50k/100k');
  ok(amt('Tỳ Hưu Thiên Lộc Moon') === 10000 && amt('Tỳ Hưu Thiên Lộc Tourmaline (Hồng/Xanh)') === 8000 && amt('Tỳ Hưu Thiên Lộc Aquamarine') === 8000 && amt('Tourmaline cao cấp — đơn từ 21tr500') === 100000 && amt('Tourmaline cao cấp — đơn từ 31tr500') === 200000, 'chung: THMoon 10k, THT 8k, THA 8k, T21 100k, T31 200k');
  ok(by('GĐ1 — Đơn đầu tiên trong ngày (ngày 1-3 thử việc)').firstOrder.amount === 50000 && by('GĐ2 — Bậc số đơn/ngày (từ ngày 4 thử việc)').tier.rows.map(r => r.count + ':' + r.bonus).join() === '2:30000,3:50000,5:100000', 'thử việc: đơn đầu 50k; 2/3/5 đơn = 30k/50k/100k');
  ok([25, 50, 80].map(m => amt('GĐ2 — Doanh số ≥' + m + ' triệu/ngày (từ ngày 4 thử việc)')).join() === '30000,50000,100000', 'thử việc: doanh số ngày 25/50/80tr = 30k/50k/100k');
  // 4) CT sản phẩm KHÁC từ khoá (Tour Hồng vs Tour Xanh cài riêng) KHÔNG bị xoá nhầm
  c = mk(j13);
  await run(c, '_bpSyncKtStandard_()');
  const t = c.BONUS_PROGRAMS.find(p => p.name === 'Tỳ Hưu Thiên Lộc Tourmaline (Hồng/Xanh)');
  c.BONUS_PROGRAMS.push(Object.assign({}, t, { id: 'xanh', name: 'Tỳ Hưu Tour Xanh riêng', product: 'tỳ hưu thiên lộc+tour xanh' }));
  const n0 = c.BONUS_PROGRAMS.length; await run(c, '_bpSyncKtStandard_()');
  ok(c.BONUS_PROGRAMS.length === n0, 'CT sản phẩm khác từ khoá → giữ nguyên, chỉ cảnh báo (không xoá nhầm)');
  // 5) MUTATION: bỏ bước dọn bản trùng / seed lại thêm thẳng → test phải đỏ
  const m1 = j13.replace("if (!d.safe) return; var i = programs.indexOf(d.program); if (i >= 0) programs.splice(i, 1);", "return;");
  ok(m1 !== j13, 'mutation 1 áp dụng được');
  let cm = mk(m1); cm.BONUS_PROGRAMS = JSON.parse(JSON.stringify(c.BONUS_PROGRAMS.slice(0, 17))); cm.BONUS_PROGRAMS.push(Object.assign({}, cm.BONUS_PROGRAMS[0], { id: 'dupx' }));
  await run(cm, '_bpSyncKtStandard_()');
  ok(cm.BONUS_PROGRAMS.length === 18, '✅ mutation (không dọn bản trùng) bị bắt: vẫn còn 18 CT');
  const m2 = j13.replace('async function _bpSeedOfficialOnlineTemplate_(){ return _bpSyncKtStandard_(); }', 'async function _bpSeedOfficialOnlineTemplate_(){ BONUS_PROGRAMS = BONUS_PROGRAMS.concat([_bpNewProgram()]); }');
  ok(m2 !== j13, 'mutation 2 áp dụng được');
  cm = mk(m2); await run(cm, '_bpSeedOfficialOnlineTemplate_()'); await run(cm, '_bpSeedOfficialOnlineTemplate_()');
  ok(cm.BONUS_PROGRAMS.length === 2, '✅ mutation (mẫu thêm thẳng mỗi lần bấm) bị bắt');
  if (fails) { console.error('FAILED ' + fails); process.exit(1); } console.log('ALL NO-DOUBLE TESTS PASSED');
})();
