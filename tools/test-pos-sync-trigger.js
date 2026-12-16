#!/usr/bin/env node
// Test B3c: trigger tu dong dong bo don POS (posDongBoTick_ / install/remove / posSyncStatus_ / posSyncTrigger_) voi API/Properties/Lock/ScriptApp gia lap.
// Chay: node tools/test-pos-sync-trigger.js -> "ALL POS-SYNC-TRIGGER TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  → ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));
const SRC = fs.readFileSync(process.env.GAS_SRC || path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const KEY = 'KEYSECRET1234567';
// Dung lai khung gia lap cua test-pos-sync-io (makeSheet/makeEnv/mkOrder/page) de khong lech nhau.
const T = fs.readFileSync(path.join(__dirname, 'test-pos-sync-io.js'), 'utf8');
eval(T.slice(T.indexOf('function makeSheet'), T.indexOf('// ── 1. Thu lai')).replace(/^const /gm, 'var '));   // var → khai bao thoat khoi eval
function withTriggers(env, opt) {
  env.triggers = []; opt = opt || {};
  env.ctx.ScriptApp = {
    getProjectTriggers: () => { if (opt.denyList) throw new Error('Specified permissions are not sufficient'); return env.triggers.slice(); },
    deleteTrigger: t => { env.triggers = env.triggers.filter(x => x !== t); },
    newTrigger: fn => ({ timeBased: () => ({ everyMinutes: n => ({ create: () => { if (opt.denyCreate) throw new Error('You do not have permission to call ScriptApp.newTrigger'); env.triggers.push({ getHandlerFunction: () => fn, minutes: n }); } }) }) })
  };
  return env;
}
const tick = e => e.call('_posDongBoTickRun_', { clock: () => NOW, sleep() {} });
const log = e => JSON.parse(e.props.POS_SYNC_TICK);
const adm = { token: 'ADMIN' };

// ── 1. Tick: lan dau ghi don vao sheet 'pos', tien moc, luu ket qua ──
{ const e = withTriggers(makeEnv({ pages: [page([mkOrder('M1'), mkOrder('M2')], 1)] }));
  const r = tick(e);
  ok(r.ok && r.fetched === 2 && r.appended === 2 && r.mode === 'lan dau', 'tick lan dau: doc 2 don, ghi 2 dong, mode "lan dau": ' + JSON.stringify(r));
  eq(e.sheets.pos.rows.length, 3, "sheet 'pos' co tieu de + 2 dong");
  ok(Number(e.props.POS_SYNC_LAST) === Math.floor(NOW / 1000), 'tien moc POS_SYNC_LAST khi doc xong het cua so');
  eq(log(e).appended, 2, 'ket qua luu o POS_SYNC_TICK');
  tick(e); /* tick 2 = va don cu 1 lan (da co moc) */ const r2 = tick(e); ok(r2.ok && r2.mode === 'dinh ky' && r2.appended === 0 && r2.updated === 0, 'tick lan 2 (dinh ky) khong doi gi (idempotent): ' + JSON.stringify(r2));
  ok(!/KEYSECRET/.test(JSON.stringify(e.props.POS_SYNC_TICK)), 'ket qua tick khong lo key'); }
// ── 1b. Va don cu 1 lan (nguon don doi) ──
{ const e = withTriggers(makeEnv({ pages: [page([mkOrder('M1')], 1)], props: { POS_SYNC_LAST: String(Math.floor(NOW / 1000) - 3600) } }));
  const r = tick(e);
  ok(r.backfill === true && r.backfillDone === true && e.props.POS_BACKFILL_NGUON === 'done', 'tick dau: va don cu tu POS_FROM, xong het → danh dau done: ' + JSON.stringify(r));
  const r2 = tick(e); ok(!r2.backfill && r2.mode === 'dinh ky', 'sau khi done: tick tro lai dinh ky binh thuong: ' + JSON.stringify(r2));
  const e2 = withTriggers(makeEnv({ pages: [{ code: 500, body: {} }], props: { POS_SYNC_LAST: String(Math.floor(NOW / 1000) - 3600) } })); tick(e2);
  ok(e2.props.POS_BACKFILL_NGUON !== 'done' && !e2.props.POS_BACKFILL_TRY, 'API loi → KHONG danh dau done, khong tinh lan thu'); 
  const e3 = withTriggers(makeEnv({ pages: [page([mkOrder('M1')], 1)], props: { POS_BACKFILL_TRY: '12', POS_SYNC_LAST: String(Math.floor(NOW / 1000) - 3600) } })); const r3 = tick(e3);
  ok(!r3.backfill && r3.mode === 'dinh ky', 'da thu 12 lan → thoi va, chay dinh ky binh thuong'); }
// ── 2. Tick khong bao gio nem loi ──
{ const e = withTriggers(makeEnv({ pages: [{ code: 500, body: {} }] })); let thrown = false, r; try { r = tick(e); } catch (x) { thrown = true; }
  ok(!thrown && r.ok === false && /500/.test(r.error), 'API loi 5xx → tick KHONG nem loi, ghi loi vao log: ' + (r && r.error));
  ok(!e.props.POS_SYNC_LAST, 'loi → KHONG tien moc');
  const e2 = withTriggers(makeEnv({ props: { POS_API_KEY: '' } })); const r2 = tick(e2); ok(r2.ok === false && /API key/.test(r2.error), 'chua cai key → ghi loi, khong nem');
  const e3 = withTriggers(makeEnv({ lockOk: false, pages: [page([mkOrder('M1')], 1)] })); const r3 = tick(e3); ok(r3.ok === false && r3.busy === true && !e3.props.POS_SYNC_LAST, 'khoa ban → busy:true, khong tien moc');
  const e4 = withTriggers(makeEnv({ props: { POS_API_KEY: KEY } })); e4.ctx.PropertiesService.getScriptProperties().setProperty = () => { throw new Error('quota'); }; let t4 = false; try { e4.call('_posDongBoTickRun_', { clock: () => NOW }); } catch (x) { t4 = true; } ok(!t4, 'ghi log loi cung khong lam tick nem loi'); }
// ── 3. Trigger: bat/tat, khong tao trung ──
{ const e = withTriggers(makeEnv());
  ok(/Da tao trigger posDongBoTick_ chay moi 10 phut/.test(e.call('installPosSyncTrigger_')) && e.triggers.length === 1 && e.triggers[0].minutes === 10, 'bat → 1 trigger moi 10 phut');
  ok(/da ton tai/.test(e.call('installPosSyncTrigger_')) && e.triggers.length === 1, 'bat lan 2 → KHONG tao them');
  e.triggers.push({ getHandlerFunction: () => 'sbOrdersTick_' });
  ok(/Da go 1 trigger/.test(e.call('removePosSyncTrigger_')) && e.triggers.length === 1 && e.triggers[0].getHandlerFunction() === 'sbOrdersTick_', 'tat → chi go trigger POS, KHONG dung trigger khac'); }
// ── 4. Trang thai ──
{ const e = withTriggers(makeEnv({ posSheet: makeSheet([['STT'], ['1'], ['2']]), props: { POS_SOURCE: '1' } }));
  let st = e.call('posSyncStatusInfo_'); ok(st.configured && st.trigger === false && st.sourceOn === true && st.rows === 2 && st.last === 0 && st.lastVN === '' && st.tick === null, 'trang thai ban dau: co key, chua bat trigger, POS_SOURCE bat, 2 dong: ' + JSON.stringify(st));
  e.call('installPosSyncTrigger_'); e.props.POS_SYNC_LAST = String(Math.floor(NOW / 1000));
  st = e.call('posSyncStatusInfo_'); ok(st.trigger === true && st.lastVN === '14/12/2026 12:00', 'sau khi bat: trigger true, moc 14/12/2026 12:00 gio VN: ' + st.lastVN);
  ok(!/KEYSECRET/.test(JSON.stringify(st)), 'trang thai khong lo key');
  const e2 = withTriggers(makeEnv(), { denyList: true }); const s2 = e2.call('posSyncStatusInfo_'); ok(s2.ok && s2.triggerKnown === false && s2.triggerError, 'khong doc duoc danh sach trigger → bao triggerKnown:false, khong lam hong man hinh'); }
// ── 5. Action admin ──
{ const e = withTriggers(makeEnv());
  eq([e.json(e.call('posSyncStatus_', { token: 'x' })).code, e.json(e.call('posSyncTrigger_', { token: 'x', on: true })).code], ['FORBIDDEN', 'FORBIDDEN'], 'khong phai admin → FORBIDDEN ca 2 action (khong bat duoc trigger)');
  ok(e.triggers.length === 0, 'khong phai admin → trigger KHONG duoc tao');
  const r = e.json(e.call('posSyncTrigger_', Object.assign({ on: true }, adm))); ok(r.ok && r.trigger === true && /Da tao/.test(r.message), 'admin bat → ok, trigger true');
  const r2 = e.json(e.call('posSyncTrigger_', Object.assign({ on: false }, adm))); ok(r2.ok && r2.trigger === false && e.triggers.length === 0, 'admin tat → trigger false');
  const r3 = e.json(e.call('posSyncTrigger_', Object.assign({}, adm))); ok(r3.ok && r3.trigger === false, 'thieu on → coi la TAT (khong bat nham)');
  const e2 = withTriggers(makeEnv(), { denyCreate: true }); const r4 = e2.json(e2.call('posSyncTrigger_', Object.assign({ on: true }, adm))); ok(r4.ok === false && /posSyncCaiTrigger/.test(r4.error), 'thieu quyen ScriptApp → huong dan chay posSyncCaiTrigger trong Editor');
  ok(e.json(e.call('posSyncStatus_', adm)).ok === true, 'admin xem trang thai duoc'); }
// ── 6. Dang ky action ──
ok(/action === 'posSyncStatus'\s+\) ?return|action === 'posSyncStatus'\s*\)\s*return posSyncStatus_\(data\)/.test(SRC) && /action === 'posSyncTrigger'\s*\)\s*return posSyncTrigger_\(data\)/.test(SRC), 'doPost co dang ky 2 action posSyncStatus / posSyncTrigger');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-SYNC-TRIGGER TESTS PASSED'); process.exit(fails ? 1 : 0);
