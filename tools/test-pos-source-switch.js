#!/usr/bin/env node
// Test CONG TAC "Bao cao doc don tu sheet pos" (posSourceSet_ + nut tren man hinh Ket noi POS). Chay: node tools/test-pos-source-switch.js -> "ALL POS-SOURCE-SWITCH TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const SRC = fs.readFileSync(process.env.GAS_SRC || path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const KEY = 'KEYSECRET1234567';
const T = fs.readFileSync(path.join(__dirname, 'test-pos-sync-io.js'), 'utf8');
eval(T.slice(T.indexOf('function makeSheet'), T.indexOf('// ── 1. Thu lai')).replace(/^const /gm, 'var '));
const adm = { token: 'ADMIN' };
const withRows = o => makeEnv(Object.assign({ posSheet: makeSheet([['STT'], ['1'], ['2']]) }, o || {}));
(async () => {
  // 1. Khong phai admin → khong doi duoc
  { const e = withRows(); const r = e.json(e.call('posSourceSet_', { token: 'x', on: true }));
    ok(r.code === 'FORBIDDEN' && !e.props.POS_SOURCE, 'khong phai admin → FORBIDDEN, POS_SOURCE khong doi'); }
  // 2. Sheet pos rong / chua co → tu choi BAT (khong mat doanh thu tu POS_FROM)
  { const e = makeEnv({}); const r = e.json(e.call('posSourceSet_', Object.assign({ on: true }, adm)));
    ok(r.ok === false && /chua co don/.test(r.error) && !e.props.POS_SOURCE, 'sheet pos chua co → tu choi bat, khong dat POS_SOURCE');
    const e2 = makeEnv({ posSheet: makeSheet([['STT']]) }); const r2 = e2.json(e2.call('posSourceSet_', Object.assign({ on: true }, adm)));
    ok(r2.ok === false && !e2.props.POS_SOURCE, 'sheet pos chi co tieu de → tu choi bat'); }
  // 3. Co don → bat; status bao sourceOn; nhan POS_FROM hop le, bo POS_FROM sai dinh dang
  { const e = withRows(); const r = e.json(e.call('posSourceSet_', Object.assign({ on: true }, adm)));
    ok(r.ok && e.props.POS_SOURCE === '1' && r.sourceOn === true && r.rows === 2 && /BAT/.test(r.message), 'co don → bat: POS_SOURCE=1, sourceOn=true');
    const e2 = withRows(); e2.call('posSourceSet_', Object.assign({ on: true, from: '2026-12-05' }, adm)); ok(e2.props.POS_FROM === '2026-12-05', 'from hop le → luu POS_FROM');
    const e3 = withRows(); e3.call('posSourceSet_', Object.assign({ on: true, from: 'abc' }, adm)); ok(!e3.props.POS_FROM, 'from sai dinh dang → bo qua'); }
  // 4. Tat → xoa POS_SOURCE (ve nguon cu); thieu "on" = TAT (khong bat nham)
  { const e = withRows({ props: { POS_SOURCE: '1' } }); const r = e.json(e.call('posSourceSet_', Object.assign({ on: false }, adm)));
    ok(r.ok && !('POS_SOURCE' in e.props && e.props.POS_SOURCE) && r.sourceOn === false, 'tat → xoa POS_SOURCE, sourceOn=false');
    const e2 = withRows({ props: { POS_SOURCE: '1' } }); const r2 = e2.json(e2.call('posSourceSet_', adm)); ok(r2.ok && r2.sourceOn === false, 'thieu on → coi la TAT'); }
  ok(/action === 'posSourceSet'\s*\)\s*return posSourceSet_\(data\)/.test(SRC), 'doPost dang ky action posSourceSet');
  // 5. Man hinh: nut + buoc goi
  const M = require(path.join(__dirname, '..', 'js/109-pos-key.js'));
  ok(/data-poskey="srcon"/.test(M.posKeyAutoHtml_({ ok: true, rows: 5, sourceOn: false, triggerKnown: true })), 'sheet co dong + chua bat → hien nut "Cho Bao cao B doc don tu sheet pos"');
  ok(!/data-poskey="srcon"/.test(M.posKeyAutoHtml_({ ok: true, rows: 0, sourceOn: false, triggerKnown: true })), 'sheet rong → KHONG hien nut bat');
  ok(/data-poskey="srcoff"/.test(M.posKeyAutoHtml_({ ok: true, rows: 5, sourceOn: true, triggerKnown: true })), 'dang bat → hien nut tat');
  let sent = null; const fetchOk = async (u, o) => { sent = JSON.parse(o.body); return { ok: true, json: async () => ({ ok: true, sourceOn: sent.on, from: '2026-12-01', rows: 5 }) }; };
  const gs = 'https://script.google.com/x';
  let r = await M.posKeySourceStep_('srcon', gs, fetchOk, () => false); ok(r.cancelled === true && sent === null, 'bat nhung khong xac nhan → huy, khong goi may chu');
  r = await M.posKeySourceStep_('srcon', gs, fetchOk, () => true); ok(r.say.ok && sent.action === 'posSourceSet' && sent.on === true, 'bat co xac nhan → goi posSourceSet on:true: ' + JSON.stringify(sent));
  r = await M.posKeySourceStep_('srcoff', gs, fetchOk, null); ok(r.say.ok && sent.on === false, 'tat khong can xac nhan → on:false');
  const fetchErr = async () => ({ ok: true, json: async () => ({ ok: false, error: 'Sheet "pos" chua co don nao' }) });
  r = await M.posKeySourceStep_('srcon', gs, fetchErr, () => true); ok(r.say.ok === false && /chua co don/.test(r.say.text), 'may chu tu choi → hien dung loi');
  console.log(fails ? '\nFAILED ' + fails : '\nALL POS-SOURCE-SWITCH TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
