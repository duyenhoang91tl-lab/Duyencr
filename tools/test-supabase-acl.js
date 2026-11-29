#!/usr/bin/env node
// Test Node: danh sach quyen GAS ghi cho Worker (sb_blob key 'acl'). Chay: node tools/test-supabase-acl.js -> "ALL SB ACL TESTS PASSED". Khong goi mang that.
// Dung CHINH _scopeMode_ / _scopeAllowedNames_ / _leadMonths_ cua gas_v13.js de danh sach 'full' khop cach GAS loc danh sach khach.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
function fnSrc(name) {
  const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ham ' + name);
  let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); }
  throw new Error('khong khop ngoac ' + name);
}
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('OK   ' + m); };
const props = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_KEY: 'K' };
const net = { calls: [], fail: false };
let USERS = [];
const ctx = {
  Logger: { log() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; } }) },
  UrlFetchApp: { fetch(url, o) {
    net.calls.push({ method: o.method, url, body: o.payload ? JSON.parse(o.payload) : null });
    return { getResponseCode: () => net.fail ? 500 : 200, getContentText: () => '', getAllHeaders: () => ({}) };
  } },
  SH_USER: 'Users', SH_TEAM: 'Teams',
  getCrmSS_: () => ({ getSheetByName: () => ({}) }),
  readUsers_: () => USERS,
  readTeams_: () => [],
  _roleBase_: k => ({ admin: 'admin', ceo: 'viewer', tp: 'manager', manager: 'manager', leader: 'leader', 'nhom-truong': 'leader', cs: 'cs', demo: 'cs' })[k] || 'cs',
  _viewExtraNames_: () => ({ names: [] }),
};
vm.createContext(ctx);
vm.runInContext(['sbCfg_', 'sb_', 'sbPublishBlob_', '_scopeMode_', '_leadMonths_', '_scopeAllowedNames_', 'sbBuildAcl_', 'sbPublishAcl_'].map(fnSrc).join('\n') +
  "\nvar SB_ACL_KEY_ = 'acl'; var SB_BLOB_MAX_BYTES_ = 8 * 1024 * 1024;", ctx);
const U = (username, role, extra) => Object.assign({ username, role, name: username, names: [username], active: true, viewMonths: [] }, extra || {});
USERS = [U('Sep', 'admin'), U('giamdoc', 'ceo'), U('lan', 'cs'), U('truong', 'leader'), U('ql', 'manager'), U('thang', 'leader', { viewMonths: ['2026-11'] }),
  U('thang2', 'nhom-truong', { viewMonths: ['2026-11'] }), U('thu', 'demo'), U('nghi', 'cs', { active: false }), U('lan', 'admin'), U('', 'cs')];
const s = a => a.slice().sort().join(',');
// 1) scopeMode off
let a = ctx.sbBuildAcl_();
ok(s(a.staff) === 'giamdoc,lan,ql,sep,thang,thang2,truong', 'staff: dang hoat dong, khong demo, chu thuong, khong trung (' + s(a.staff) + ')');
ok(s(a.full) === 'giamdoc,lan,ql,sep,truong', 'off: chi tai khoan gioi han thang bi loai khoi full (' + s(a.full) + ')');
// 2) log = khong loc
props.scopeMode = 'log'; ok(s(ctx.sbBuildAcl_().full) === 'giamdoc,lan,ql,sep,truong', 'log: nhu off');
// 3) enforce: cs/manager/leader bi loc; admin/ceo xem tat ca
props.scopeMode = 'enforce'; a = ctx.sbBuildAcl_();
ok(s(a.full) === 'giamdoc,sep', 'enforce: chi admin/ceo duoc full (' + s(a.full) + ')');
ok(a.staff.length === 7, 'enforce khong doi staff');
// 4) publish: upsert key acl
net.calls.length = 0; let r = ctx.sbPublishAcl_();
ok(r.ok === true && r.staff === 7 && r.full === 2 && net.calls.length === 1 && net.calls[0].body[0].key === 'acl' && net.calls[0].body[0].ok === true, 'ghi sb_blob key=acl ok=true');
// 5) doc Users loi -> huy ban cu, khong nem
const keep = ctx.readUsers_; ctx.readUsers_ = () => { throw new Error('sheet loi'); }; net.calls.length = 0;
r = ctx.sbPublishAcl_();
ok(r.ok === false && net.calls.length === 1 && net.calls[0].method === 'PATCH' && /key=eq\.acl$/.test(net.calls[0].url) && net.calls[0].body.ok === false, 'loi -> PATCH ok=false');
ok(/sheet loi/.test(props.SB_ACL_ERR || ''), 'ghi SB_ACL_ERR'); ctx.readUsers_ = keep;
net.fail = true; r = ctx.sbPublishAcl_(); ok(r.ok === false, 'loi mang -> {ok:false}, khong nem'); net.fail = false;
ctx.sbPublishAcl_(); ok(!props.SB_ACL_ERR, 'thanh cong -> xoa SB_ACL_ERR');
// 6) chua cau hinh Supabase -> khong goi mang
delete props.SUPABASE_URL; net.calls.length = 0; ok(ctx.sbPublishAcl_().ok === false && net.calls.length === 0, 'chua cau hinh: khong goi mang');
// 7) duoc noi vao nhip tim, luu tai khoan, doi pham vi
['sbNhipTimTick_', 'saveUsers_', 'datPhamVi'].forEach(n => ok(fnSrc(n).indexOf('sbPublishAcl_()') !== -1, n + ' goi sbPublishAcl_'));
if (fails) { console.error(fails + ' test FAIL'); process.exit(1); }
console.log('ALL SB ACL TESTS PASSED');
