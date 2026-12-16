#!/usr/bin/env node
// Test Node cho S2c (GAS): ban sao tinh san `donPhones` len Supabase (bang sb_blob) de Cloudflare Worker tra nhanh. Khong goi mang that.
// Chay: node tools/test-supabase-blob-gas.js -> "ALL SB_BLOB GAS TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
function fnSrc(name) {
  const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ham ' + name);
  let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); }
  throw new Error('khong khop ngoac ' + name);
}
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('OK   ' + m); };
const props = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_KEY: 'K' };
const net = { calls: [], row: null, fail: false };
const ctx = {
  installSbHeartbeatTrigger_: () => { ctx.hbN = (ctx.hbN || 0) + 1; return 'Da tao trigger'; },
  sbPublishAcl_: () => { ctx.aclN = (ctx.aclN || 0) + 1; return { ok: true }; },
  Logger: { log() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => Object.assign({}, props) }) },
  UrlFetchApp: { fetch(url, o) {
    net.calls.push({ method: o.method, url, body: o.payload ? JSON.parse(o.payload) : null, prefer: o.headers.Prefer });
    if (net.fail) return { getResponseCode: () => 500, getContentText: () => 'boom', getAllHeaders: () => ({}) };
    const isGet = o.method === 'GET';
    return { getResponseCode: () => 200, getContentText: () => isGet ? JSON.stringify(net.row ? [net.row] : []) : '', getAllHeaders: () => ({}) };
  } },
};
vm.createContext(ctx);
vm.runInContext(['sbCfg_', 'sb_', 'sbBlobOn_', 'sbBlobGen_', 'sbBlobDrop_', 'sbPublishBlob_', 'sbBlobTick_', 'sbPublishBlobGuarded_', 'sbBlobStatus_', 'sbBlobSet_', 'sbBlobDonBat', 'sbBlobDonTat'].map(fnSrc).join('\n') +
  "\nvar SB_BLOB_DON_KEY_ = 'donPhones'; var SB_BLOB_REFRESH_MS_ = 10 * 60 * 1000; var SB_BLOB_MAX_BYTES_ = 8 * 1024 * 1024;", ctx);
const last = () => net.calls[net.calls.length - 1];
const reset = () => { net.calls.length = 0; net.fail = false; net.row = null; };
let buildN = 0; const DATA = { phones: ['0900000001'], saleByPhone: {}, orderCountByPhone: { '0900000001': 2 }, lastDateByPhone: {}, statsByPhone: {} };
ctx._donPhonesBuild_ = () => { buildN++; return DATA; };

// 1) cong tac TAT (mac dinh) -> khong goi mang, khong tinh
ok(ctx.sbBlobDrop_('donPhones') === false && net.calls.length === 0, 'cong tac tat: drop khong goi mang');
let r = ctx.sbBlobTick_(false); ok(r.ok === false && buildN === 0 && net.calls.length === 0, 'cong tac tat: tick khong tinh, khong goi mang');

// 2) bat + tick lan dau (chua co dong) -> tinh + upsert
props.SB_BLOB_DON = 'on';
r = ctx.sbBlobTick_(false);
ok(buildN === 1 && r.ok === true, 'chua co ban sao -> tinh 1 lan');
const post = net.calls.find(c => c.method === 'POST');
ok(post && /sb_blob\?on_conflict=key$/.test(post.url) && /merge-duplicates/.test(post.prefer), 'upsert sb_blob theo key');
ok(post.body[0].key === 'donPhones' && post.body[0].ok === true && JSON.stringify(post.body[0].body) === JSON.stringify(DATA) && post.body[0].n_bytes === JSON.stringify(DATA).length, 'ghi dung body/ok/n_bytes (body la object JSON, khong phai chuoi)');

// 3) ban sao con moi (<10 phut) va ok -> bo qua, KHONG tinh lai
reset(); net.row = { ok: true, updated_at: new Date(Date.now() - 2 * 60 * 1000).toISOString() };
buildN = 0; r = ctx.sbBlobTick_(false);
ok(r.skipped && buildN === 0 && !net.calls.some(c => c.method === 'POST'), 'ban sao moi 2 phut -> bo qua (tiet kiem ~7s/lan)');
// 4) cu hon 10 phut -> tinh lai ; ok=false -> tinh lai
reset(); net.row = { ok: true, updated_at: new Date(Date.now() - 11 * 60 * 1000).toISOString() };
buildN = 0; ctx.sbBlobTick_(false); ok(buildN === 1 && net.calls.some(c => c.method === 'POST'), 'ban sao cu 11 phut -> tinh lai');
reset(); net.row = { ok: false, updated_at: new Date().toISOString() };
buildN = 0; ctx.sbBlobTick_(false); ok(buildN === 1, 'ok=false (don vua doi) -> tinh lai ngay');
// 5) force bo qua kiem tra tuoi
reset(); net.row = { ok: true, updated_at: new Date().toISOString() };
buildN = 0; ctx.sbBlobTick_(true); ok(buildN === 1, 'force -> luon tinh');

// 6) drop: PATCH ok=false + tang GEN
reset(); const g0 = ctx.sbBlobGen_();
ok(ctx.sbBlobDrop_('donPhones') === true, 'drop tra true');
ok(last().method === 'PATCH' && /sb_blob\?key=eq\.donPhones$/.test(last().url) && last().body.ok === false, 'PATCH sb_blob key=donPhones ok=false');
ok(Number(ctx.sbBlobGen_()) === Number(g0) + 1, 'drop tang SB_BLOB_GEN');

// 7) DUA: don doi TRONG luc tinh -> KHONG ghi de ban cu len ban da huy
reset(); buildN = 0;
ctx._donPhonesBuild_ = () => { buildN++; ctx.sbBlobDrop_('donPhones'); return DATA; };   // don doi giua luc dang tinh
r = ctx.sbBlobTick_(true);
ok(r.ok === false && /don vua doi/.test(r.reason) && !net.calls.some(c => c.method === 'POST'), 'don doi luc dang tinh -> bo, khong POST ban cu');
ctx._donPhonesBuild_ = () => { buildN++; return DATA; };

// 8) loi mang khong nem ra ngoai (nam trong luong ghi don / nhip tim)
reset(); net.fail = true;
ok(ctx.sbBlobDrop_('donPhones') === false && /drop:/.test(props.SB_BLOB_ERR || ''), 'drop loi mang -> tra false, ghi SB_BLOB_ERR, khong nem');
r = ctx.sbBlobTick_(true); ok(r.ok === false && /tick:/.test(props.SB_BLOB_ERR || ''), 'tick loi mang -> {ok:false}, khong nem');
net.fail = false; ctx.sbBlobTick_(true); ok(!props.SB_BLOB_ERR, 'tick thanh cong -> xoa SB_BLOB_ERR');

// 9) qua lon -> khong ghi
reset(); ctx._donPhonesBuild_ = () => ({ phones: new Array(9 * 1024 * 1024 / 4).fill('0900000001') });
r = ctx.sbBlobTick_(true); ok(r.ok === false && /qua lon/.test(r.reason) && !net.calls.some(c => c.method === 'POST'), 'payload > 8MB -> khong ghi');
ctx._donPhonesBuild_ = () => DATA;

// 10) sbBlobDonTat: huy ban sao roi tat
reset(); props.SB_BLOB_DON = 'on'; ctx.sbBlobDonTat();
ok(props.SB_BLOB_DON === 'off' && net.calls.some(c => c.method === 'PATCH' && c.body.ok === false), 'sbBlobDonTat: PATCH ok=false roi tat cong tac');
reset(); ctx.sbBlobDonBat(); ok(props.SB_BLOB_DON === 'on' && net.calls.some(c => c.method === 'POST'), 'sbBlobDonBat: bat + ghi 1 ban ngay');

// 11) TINH TOAN: _donPhonesBuild_ dung cache GAS neu co, khong thi doc 1 lan + dung 5 ham; action donPhones dung chung ham do
const ctx2 = { _posModeStr_: () => '', _cacheModeOk_: () => true, _cacheModePut_: () => {}, _cacheGetBig_: () => null, _cachePutBig_: (k, s) => { ctx2.put = [k, s]; }, DON_CACHE_TTL_: 600, readDonChiTiet_: () => { ctx2.reads = (ctx2.reads || 0) + 1; return ['R']; },
  readDonPhones_: r => ['p'], getDonSaleByPhone_: r => ({ s: 1 }), getDonOrderCountByPhone_: r => ({ c: 1 }), getDonLastDateByPhone_: r => ({ d: 1 }), getDonStatsByPhone_: r => ({ t: 1 }) };
vm.createContext(ctx2); vm.runInContext(fnSrc('_donPhonesBuild_'), ctx2);
let out = ctx2._donPhonesBuild_();
ok(ctx2.reads === 1 && Object.keys(out).join() === 'phones,saleByPhone,orderCountByPhone,lastDateByPhone,statsByPhone' && ctx2.put[0] === 'don_phones_v6', '_donPhonesBuild_: doc 1 lan, du 5 map, cache qua _cachePutBig_');
ctx2._cacheGetBig_ = () => JSON.stringify({ phones: ['cache'] }); ctx2.reads = 0; out = ctx2._donPhonesBuild_();
ok(out.phones[0] === 'cache' && ctx2.reads === 0, '_donPhonesBuild_: co cache GAS -> khong doc sheet');
ok(/if \(action === 'donPhones'\) \{[^}]*_donPhonesBuild_\(\)/.test(src), "action donPhones dung _donPhonesBuild_ (cung 1 nguon logic voi ban sao)");

// 12) MUTATION GUARD: moi cho xoa cache 'don_phones_v6_n' (don doi) PHAI huy ban sao Supabase
const lines = src.split('\n'); const bad = [];
lines.forEach((l, i) => { if (/removeAll\(/.test(l) && /'don_phones_v6_n'/.test(l) && !/^\s*\/\//.test(l) && !/sbBlobDrop_\(/.test(l + (lines[i + 1] || ''))) bad.push(i + 1); });
ok(bad.length === 0, 'moi cho removeAll(don_phones_v6_n) deu goi sbBlobDrop_ (thieu: ' + bad.join(',') + ')');
ok((src.match(/sbBlobDrop_\('donPhones'\)/g) || []).length >= 6, 'co >= 6 cho goi sbBlobDrop_');
ok(/function sbNhipTimTick_\(\) \{[^\n]*sbBlobTick_\(false\)/.test(src), 'nhip tim sbNhipTimTick_ goi sbBlobTick_');

// 13) Trang thai + bat/tat tu WEB (action sbBlobStatus / sbBlobSet, can adminKey)
ctx._donPhonesBuild_ = () => { buildN++; return DATA; };
reset(); props.SB_BLOB_DON = 'off'; delete props.SB_BLOB_ERR;
let st = ctx.sbBlobStatus_(); ok(st.on === false && st.configured === true && st.row === null, 'status: tat, chua co dong');
net.row = { key: 'donPhones', ok: true, n_bytes: 1234, updated_at: new Date(Date.now() - 90 * 1000).toISOString() };
st = ctx.sbBlobStatus_(); ok(st.row.n_bytes === 1234 && st.ageSec >= 89 && st.ageSec <= 95, 'status: tra dong sb_blob + ageSec');
net.fail = true; st = ctx.sbBlobStatus_(); ok(/boom|500|sb_/i.test(st.rowErr || '') || !!st.rowErr, 'status: loi Supabase (vd chua ap schema) -> rowErr, khong nem'); net.fail = false;
reset(); buildN = 0; let sr = ctx.sbBlobSet_(true);
ctx.aclN = 0; ctx.hbN = 0; reset(); buildN = 0; sr = ctx.sbBlobSet_(true);
ok(props.SB_BLOB_DON === 'on' && buildN === 1 && sr.on === true && sr.publish.ok === true && net.calls.some(c => c.method === 'POST'), 'sbBlobSet(true): bat cong tac + tinh va ghi NGAY 1 ban');
ok(ctx.hbN === 1 && /trigger/i.test(sr.trigger), 'sbBlobSet(true): tu cai nhip tim 5 phut (khong can Editor)');
ok(ctx.aclN === 1 && sr.acl.ok === true, 'sbBlobSet(true): day ban quyen acl ngay (Worker can acl moi tra donPhones)');
reset(); sr = ctx.sbBlobSet_(false);
ok(props.SB_BLOB_DON === 'off' && sr.on === false && net.calls.some(c => c.method === 'PATCH' && c.body.ok === false), 'sbBlobSet(false): huy ban sao roi tat cong tac');
ok(/if \(action === 'sbBlobStatus'\) \{\s*if \(!_adminKeyOk_\(/.test(src), 'action GET sbBlobStatus doi adminKey');
ok(/if \(action === 'sbBlobSet'\) \{\s*if \(!_adminKeyOk_\(data\.adminKey\)\)/.test(src), 'action POST sbBlobSet doi adminKey');
ok(!/if \(action === 'sbBlobSet'\)[\s\S]{0,200}e\.parameter/.test(src), 'sbBlobSet chi qua POST (data), khong doc e.parameter');

// 14) trang thai nhip tim + loi cai nhip tim khong lam hong Bat
ctx.ScriptApp = { getProjectTriggers: () => [{ getHandlerFunction: () => 'sbNhipTimTick_' }, { getHandlerFunction: () => 'khac' }] };
reset(); st = ctx.sbBlobStatus_(); ok(st.heartbeat === 1, 'status: dem dung so trigger sbNhipTimTick_');
ctx.ScriptApp = { getProjectTriggers: () => [] }; st = ctx.sbBlobStatus_(); ok(st.heartbeat === 0, 'status: chua cai nhip tim -> heartbeat=0');
ctx.ScriptApp = { getProjectTriggers: () => { throw new Error('Authorization required'); } }; st = ctx.sbBlobStatus_(); ok(st.heartbeat === undefined && /Authorization/.test(st.heartbeatErr), 'status: khong doc duoc trigger -> heartbeatErr, khong nem');
ctx.installSbHeartbeatTrigger_ = () => { throw new Error('khong du quyen'); };
reset(); buildN = 0; sr = ctx.sbBlobSet_(true);
ok(sr.on === true && sr.publish.ok === true && /LOI cai nhip tim: khong du quyen/.test(sr.trigger), 'Bat: cai nhip tim loi -> van bat + ghi ban sao, bao ro loi');
ok(/heartbeat\b/.test(src) && /function sbBlobSet_[\s\S]{0,900}installSbHeartbeatTrigger_\(\)/.test(src), 'sbBlobSet_ goi installSbHeartbeatTrigger_');
if (fails) { console.error(fails + ' test FAIL'); process.exit(1); }
console.log('ALL SB_BLOB GAS TESTS PASSED');
