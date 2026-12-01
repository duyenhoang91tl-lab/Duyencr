#!/usr/bin/env node
// Test KHÓA CHỐNG ĐỒNG BỘ CHỒNG của syncFromGS (js/01): không bao giờ có 2 lần đồng bộ tự động chạy cùng lúc.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '01-fn-splitmulti.js'), 'utf8');
const a = src.indexOf('async function syncFromGS('), b = src.indexOf('async function _syncFromGSImpl(');
ok(a > 0 && b > a, 'tim thay wrapper + impl');
function mk() {
  const ctx = { customerMap: {}, _isEmptyObj: o => !Object.keys(o).length, log: [], running: 0, maxRunning: 0, gates: [] };
  vm.createContext(ctx);
  vm.runInContext(src.slice(a, b), ctx);
  vm.runInContext(`async function _syncFromGSImpl(o){ log.push(!!(o&&o.pullOrders)+(o&&o.manual?'M':'')); running++; maxRunning=Math.max(maxRunning,running); try { await new Promise((res,rej)=>gates.push({res,rej})); } finally { running--; } return 'done'; }`, ctx);
  return ctx;
}
const tick = () => new Promise(r => setTimeout(r, 1));
(async () => {
  let c = mk();
  const p1 = c.syncFromGS({ pullOrders: true }), p2 = c.syncFromGS({ pullOrders: true }), p3 = c.syncFromGS();
  await tick(); ok(c.log.length === 1, '3 lan goi cung luc (deu can don) -> chi 1 lan chay that: ' + c.log);
  c.gates[0].res(); ok((await Promise.all([p1, p2, p3])).every(x => x === 'done'), 'ca 3 nhan chung ket qua');
  // lan dang chay KHONG keo don, lan sau can don -> doi xong roi chay tiep (khong chong)
  c = mk(); const q1 = c.syncFromGS({ pullOrders: false }); const q2 = c.syncFromGS({ pullOrders: true }); await tick();
  ok(c.log.join() === 'false' && c.running === 1, 'can don nhung lan dang chay khong keo don: dang doi, chua chay chong');
  c.gates[0].res(); await q1; await tick();
  ok(c.log.join() === 'false,true' && c.maxRunning === 1, 'sau khi xong moi chay lan can don (toi da 1 lan cung luc)');
  c.gates[1].res(); await q2;
  // lan dang chay da keo don, lan sau khong can -> dung chung
  c = mk(); const r1 = c.syncFromGS({ pullOrders: true }), r2 = c.syncFromGS({ pullOrders: false }); await tick();
  ok(c.log.length === 1, 'lan sau khong can don: dung chung lan dang chay'); c.gates[0].res(); await Promise.all([r1, r2]);
  // manual chay rieng
  c = mk(); const m1 = c.syncFromGS({ pullOrders: true }), m2 = c.syncFromGS({ pullOrders: true, manual: true }); await tick();
  ok(c.log.join() === 'true,trueM' && c.running === 2, 'bam Sync GS thu cong van chay rieng nhu cu'); c.gates[0].res(); c.gates[1].res(); await Promise.all([m1, m2]);
  // xong roi goi lai -> chay moi
  c = mk(); const s1 = c.syncFromGS({ pullOrders: true }); await tick(); c.gates[0].res(); await s1; await tick();
  const s2 = c.syncFromGS({ pullOrders: true }); await tick(); ok(c.log.length === 2, 'sau khi xong, lan goi moi chay lai binh thuong'); c.gates[1].res(); await s2;
  // loi: ca hai nhan loi, khoa duoc nha
  c = mk(); const e1 = c.syncFromGS({ pullOrders: true }).catch(e => 'E1:' + e.message), e2 = c.syncFromGS({ pullOrders: true }).catch(e => 'E2:' + e.message); await tick();
  c.gates[0].rej(new Error('x')); const er = await Promise.all([e1, e2]); ok(er.every(x => /:x$/.test(x)), 'loi: ca hai cung nhan loi');
  await tick(); const e3 = c.syncFromGS({ pullOrders: true }); await tick(); ok(c.log.length === 2, 'sau loi khoa duoc nha, lan sau chay lai'); c.gates[1].res(); await e3;
  console.log('ALL SYNC-GUARD TESTS PASSED');
})().catch(e => { console.error('LOI', e); process.exit(1); });
