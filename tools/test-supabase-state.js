#!/usr/bin/env node
// Test Node cho S1a (docs/SUPABASE-PLAN.md): GAS publish "cong" sb_state de Cloudflare Worker biet co duoc doc Supabase khong.
// Chay: node tools/test-supabase-state.js -> "ALL SB_STATE TESTS PASSED". Khong goi mang that.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
function fnSrc(name) {
  const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ham ' + name);
  let d = 0, k = src.indexOf('{', i);
  for (let j = k; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); }
  throw new Error('khong khop ngoac ' + name);
}
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const props = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_KEY: 'K' };
const net = { posts: [], fail: false };
const ctx = {
  Logger: { log() {} },
  PropertiesService: { getScriptProperties: () => ({
    getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; },
    getProperties: () => Object.assign({}, props) }) },
  LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
  UrlFetchApp: { fetch(url, o) {
    if (net.fail) return { getResponseCode: () => 500, getContentText: () => 'boom', getAllHeaders: () => ({}) };
    net.posts.push({ url, body: JSON.parse(o.payload), prefer: o.headers.Prefer });
    return { getResponseCode: () => 201, getContentText: () => '', getAllHeaders: () => ({}) };
  } },
  SB_DIRTY_MAX_: 300,
  getCrmSS_: () => ({}), readCareStatus_: () => ctxCare.v,
  ScriptApp: { _t: [], getProjectTriggers() { return this._t; }, deleteTrigger(t) { this._t = this._t.filter(x => x !== t); },
    newTrigger(fn) { const self = this; return { timeBased: () => ({ everyMinutes: m => ({ create: () => { self._t.push({ getHandlerFunction: () => fn, m }); } }) }) }; } }
};
const ctxCare = { v: { a: 1 } };
vm.createContext(ctx);
vm.runInContext(['var SB_PUB_SUSPEND_ = false; var SB_HEARTBEAT_MINUTES_ = 5;', 'var SB_DIRTY_MAX_ = 300;', ...['sbCfg_', 'sb_', 'sbMode_', 'sbStaleInfo_', 'sbMarkStale_', 'sbDirtyList_', 'sbMarkDirty_', 'sbBuildState_', 'sbPublishState_',
  'sbNhipTimTick_', 'installSbHeartbeatTrigger_', 'removeSbHeartbeatTrigger_', 'sbStatus_', 'sbSetMode_', '_sbSetReadOn_', '_sbSetReadOff_', 'sbCareListStatus_'].map(n => { try { return fnSrc(n); } catch (e) { return 'function ' + n + '(){return {};}'; } })].join('\n'), ctx);
const last = () => net.posts[net.posts.length - 1];

// 1) chua publish gi -> bat write: 1 lan publish, mode=write, cong dong
ctx.sbSetMode_('write', false);
ok(net.posts.length === 1, 'sbSetMode_ publish 1 lan, thuc te ' + net.posts.length);
ok(last().url.includes('/rest/v1/sb_state?on_conflict=id') && last().prefer.includes('merge-duplicates'), 'upsert sb_state');
ok(last().body[0].id === 1 && last().body[0].mode === 'write' && last().body[0].care_full_ok === false, 'mode=write -> cong dong');

// 2) read + bat cong tac FULL -> cong mo; setMode 'read' + bat cong tac = 2 lan publish
ctx.sbSetMode_('read', false);
ok(net.posts.length === 2 && last().body[0].mode === 'read' && last().body[0].care_full_ok === false, 'read chua bat cong tac -> van dong');
ctx._sbSetReadOn_(ctx.PropertiesService.getScriptProperties(), 'SB_CARE_FULL_READ');
ok(net.posts.length === 3 && last().body[0].care_full_ok === true && last().body[0].care_delta_ok === false, 'FULL on -> care_full_ok');

// 3) noi dung khong doi -> khong goi mang
ctx.sbPublishState_(false);
ok(net.posts.length === 3, 'khong doi -> khong publish');
ctx.sbPublishState_(true);
ok(net.posts.length === 4, 'force -> publish lai');

// 4) dirty: dong dau tien (0 -> >0) publish dong; them dirty tiep theo KHONG publish
ctx.sbMarkDirty_(['0900000001'], 't');
ok(net.posts.length === 5 && last().body[0].care_full_ok === false && last().body[0].dirty_count === 1, 'dirty dau tien -> cong dong');
ctx.sbMarkDirty_(['0900000002'], 't');
ok(net.posts.length === 5, 'dirty thu 2 khong publish them');

// 5) STALE -> cong dong + ghi chu
ctx.sbMarkStale_('thu nghiem');
ok(net.posts.length === 6 && last().body[0].stale.includes('thu nghiem'), 'STALE publish');
ok(ctx.sbSetMode_('read', false).ok === false, 'read khi STALE van bi tu choi (hanh vi cu)');

// 6) sbSetMode_ off: tat het cong tac, chi 1 lan publish, mode=off
const before = net.posts.length;
delete props.SB_DIRTY_CARE; delete props.SB_STALE;
ctx.sbSetMode_('off', false);
ok(net.posts.length === before + 1 && last().body[0].mode === 'off' && last().body[0].care_full_ok === false, 'off -> 1 lan publish, cong dong');
ok(!props.SB_CARE_FULL_READ, 'off tat cong tac doc');

// 7) loi mang: khong nem loi, ghi SB_STATE_PUB_ERR, lan sau thanh cong thi xoa
net.fail = true;
let threw = false; try { ctx.sbMarkStale_('x'); } catch (e) { threw = true; }
ok(!threw && props.SB_STATE_PUB_ERR, 'loi publish khong nem, co ghi loi');
ok(ctx.sbStatus_().statePubErr, 'sbStatus_ hien statePubErr');
net.fail = false; ctx.sbPublishState_(true);
ok(!props.SB_STATE_PUB_ERR, 'publish lai ok thi xoa loi');

// 8) chua cau hinh -> khong goi mang
delete props.SUPABASE_URL; const n0 = net.posts.length; ctx.sbPublishState_(true);
ok(net.posts.length === n0, 'khong cau hinh -> khong goi');
// 9) nhip tim: force kem care_status; publish thuong KHONG kem (khong ghi de cot do); nhip tim luon ghi du hash khong doi
delete props.SB_STATE_HASH; props.SUPABASE_URL = 'https://x.supabase.co';
const np = net.posts.length; ctx.sbNhipTimTick_();
ok(net.posts.length === np + 1 && JSON.stringify(last().body[0].care_status) === '{"a":1}', 'nhip tim kem care_status');
ctx.sbNhipTimTick_(); ok(net.posts.length === np + 2, 'nhip tim ghi lai du noi dung khong doi (de updated_at moi)');
ctxCare.v = null; ctx.sbNhipTimTick_(); ok(!('care_status' in last().body[0]), 'careStatus null -> khong ghi de cot (giu ban cu)');
ctx.sbMarkStale_('lai'); ok(!('care_status' in last().body[0]), 'publish thuong khong kem care_status');
// 10) trigger nhip tim: cai 1 lan, khong nhan doi, go duoc
ok(/Da tao/.test(ctx.installSbHeartbeatTrigger_()) && /da ton tai/.test(ctx.installSbHeartbeatTrigger_()) && ctx.ScriptApp._t.length === 1, 'cai trigger 1 lan');
ok(/Da go 1/.test(ctx.removeSbHeartbeatTrigger_()) && ctx.ScriptApp._t.length === 0, 'go trigger');
console.log('ALL SB_STATE TESTS PASSED');
