#!/usr/bin/env node
// Test B3c: GHI đơn Base → "DT TỔNG " (gas_v13.js: baseOrdersImport_). Máy chủ ghi thật được giả lập bằng spy doImportSheetRows_ (đường nhập file đã có test riêng).
// Chạy: node tools/test-base-import.js -> "ALL BASE-IMPORT TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..'), KEY = 'basekey0123456789abcdef0123456789', CFG = { BASE_API_KEY: KEY, BASE_DOMAIN: 'workflow.congty.com' };
const JOB = (o) => Object.assign({ id: '5001', status: '0', state: 'active', stage_export: { id: '9', name: 'Chốt đơn', metatype: 'done' }, since: '1797581299', finish_at: '0',
  creator_username: 'hoa', username: 'lan', name: '0912345678', title: 'Kênh bán: Facebook', content: '<p>NHẪN KIM TIỀN</p>', data: { counter_code: 'B1T12/2026' },
  form: [{ id: 'tong_gia_tri_don_hang_ko_ship', value: '3500000' }, { id: 'kenh_ban', value: 'Facebook', display: 'Facebook' }, { id: 'sale_ban', value: 'hoa' }] }, o || {});
function makeEnv(props, opts) {
  opts = opts || {}; const env = { calls: [], imports: [], writes: 0 };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, RegExp, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty() { env.writes++; }, deleteProperty() { env.writes++; } }) },
    CacheService: { getScriptCache: () => ({ remove() {} }) },
    UrlFetchApp: { fetch: (url, o) => { env.calls.push({ url, payload: o.payload || {} }); const r = (opts.reply || (() => ({ code: 200, body: { code: 1, total_items: '2', jobs: [JOB(), JOB({ id: '5002' })] } })))(url, o);
      return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.body) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx._sessUser_ = t => t === 'TOK-ADMIN' ? { username: 'duyenht', role: 'admin' } : t === 'TOK-ADMIN2' ? { username: 'ngoc', role: 'admin' } : t === 'TOK-SALE' ? { username: 'hoa', role: 'sale' } : null;
  ctx.getSetting_ = () => null;
  ctx.doImportSheetRows_ = (sheet, rows, dry, upd, who) => { env.imports.push({ sheet, rows, dry, upd, who }); return ctx.jsonOut_(opts.importReply ? opts.importReply(dry) : (dry ? { ok: true, dryRun: true, wouldWrite: rows.length, skippedExisting: 0, wouldUpdateRows: 0, wouldUpdateCells: 0 } : { ok: true, written: rows.length, skippedExisting: 0, updatedRows: 0, updatedCells: 0 })); };
  env.post = d => JSON.parse(vm.runInContext('baseOrdersImport_(' + JSON.stringify(d) + ')', ctx).getContent());
  env.route = d => JSON.parse(vm.runInContext('doPostCore_(' + JSON.stringify({ postData: { contents: JSON.stringify(Object.assign({ action: 'baseOrdersImport' }, d)) } }) + ')', ctx).getContent());
  return env;
}
// quyền / đầu vào: không gọi mạng, không ghi
let e = makeEnv(CFG); let r = e.post({ workflowId: '12747' }); ok(r.code === 'AUTH' && !e.calls.length && !e.imports.length, 'không token → AUTH, không mạng, không ghi');
r = e.post({ token: 'TOK-SALE', workflowId: '12747', dryRun: false }); ok(r.code === 'FORBIDDEN' && !e.calls.length && !e.imports.length, 'không phải admin → FORBIDDEN');
r = e.post({ token: 'TOK-ADMIN2', workflowId: '12747', dryRun: false }); ok(r.code === 'FORBIDDEN' && !e.calls.length && !e.imports.length, 'admin khác duyenht → FORBIDDEN (không ghi được)');
e = makeEnv({}); r = e.post({ token: 'TOK-ADMIN', workflowId: '12747', dryRun: false }); ok(r.ok === false && /Chua gan/.test(r.error) && !e.imports.length, 'chưa gán API → báo, không ghi');
e = makeEnv(CFG); r = e.post({ token: 'TOK-ADMIN', dryRun: false }); ok(r.ok === false && /ma luong/i.test(r.error) && !e.calls.length, 'thiếu mã luồng → báo');
r = e.post({ token: 'TOK-ADMIN', workflowId: '12747;x', dryRun: false }); ok(r.ok === false && !e.calls.length && !e.imports.length, 'mã luồng không phải số → từ chối');
// luồng POS bị chặn
r = e.post({ token: 'TOK-ADMIN', workflowId: '15444', dryRun: false }); ok(r.ok === false && r.fromPos === true && /POS/.test(r.error) && !e.calls.length && !e.imports.length, 'luồng 15444 (từ POS): TỪ CHỐI, không gọi Base, không ghi (kể cả dryRun:false)');
r = e.post({ token: 'TOK-ADMIN', workflowId: ' 15444 ' }); ok(r.fromPos === true && !e.imports.length, 'mã luồng có khoảng trắng vẫn bị chặn');
// mặc định chỉ xem trước
e = makeEnv(CFG); r = e.post({ token: 'TOK-ADMIN', workflowId: '12747' });
ok(r.ok && r.dryRun === true && e.imports.length === 1 && e.imports[0].dry === true && e.imports[0].sheet === 'base' && e.imports[0].upd === true && r.wouldWrite === 2, 'không gửi dryRun → CHỈ xem trước (dry=true), sheet base, updateExisting');
for (const v of [undefined, true, 'false', 0, null, 1]) { e = makeEnv(CFG); e.post(Object.assign({ token: 'TOK-ADMIN', workflowId: '12747' }, v === undefined ? {} : { dryRun: v })); ok(e.imports[0].dry === true, 'dryRun=' + JSON.stringify(v) + ' → vẫn xem trước (chỉ === false mới ghi)'); }
// ghi thật
e = makeEnv(CFG); r = e.post({ token: 'TOK-ADMIN', workflowId: '12747', dryRun: false, days: 5, limit: 50 });
ok(r.ok && r.dryRun === false && r.written === 2 && e.imports[0].dry === false && e.imports[0].who === 'duyenht', 'dryRun:false → ghi thật, ghi người thao tác = duyenht');
ok(e.imports[0].rows.length === 2 && e.imports[0].rows.every(x => x.length === 21) && e.imports[0].rows[0][19] === '5001' && e.imports[0].rows[0][17] === 3500000 && e.imports[0].rows[0][12] === 'Facebook', 'dòng gửi đi: 21 ô, id cột T, giá cột R, kênh cột M');
ok(e.calls.length === 1 && /workflow\/jobs$/.test(e.calls[0].url) && e.calls[0].payload.limit === 50 && e.calls[0].payload.access_token_v2 === KEY, 'chỉ 1 lần gọi Base (workflow/jobs) với limit/token v2');
ok(JSON.stringify(r).indexOf(KEY) < 0 && JSON.stringify(r).indexOf('0912345678') < 0, 'kết quả không lộ key / SĐT');
// giới hạn
e = makeEnv(CFG); e.post({ token: 'TOK-ADMIN', workflowId: '12747', limit: 99999, days: 999 }); ok(e.calls[0].payload.limit === 500, 'limit bị chặn ở 500');
e = makeEnv(CFG); e.post({ token: 'TOK-ADMIN', workflowId: '12747', limit: 0, days: 0 }); ok(e.calls[0].payload.limit === 100, 'limit 0/rỗng → mặc định 100');
// Base trả nhiều hơn limit (phòng API bỏ qua limit) → chỉ ghi đúng limit dòng
e = makeEnv(CFG, { reply: () => ({ code: 200, body: { code: 1, total_items: '5', jobs: [1, 2, 3, 4, 5].map(n => JOB({ id: '60' + n })) } }) }); r = e.post({ token: 'TOK-ADMIN', workflowId: '12747', dryRun: false, limit: 2 });
ok(e.imports[0].rows.length === 2 && r.fetched === 2 && r.truncated === true, 'Base trả 5 job mà limit=2 → chỉ ghi 2 dòng, báo truncated');
// không id → bỏ qua; đếm
e = makeEnv(CFG, { reply: () => ({ code: 200, body: { code: 1, total_items: '900', jobs: [JOB(), JOB({ id: '' }), JOB({ id: '5003', name: 'khach le', form: [], title: '', status: '-10', state: 'failed' })] } }) });
r = e.post({ token: 'TOK-ADMIN', workflowId: '12747', dryRun: false });
ok(e.imports[0].rows.length === 2 && r.skippedNoId === 1 && r.fetched === 3 && r.thatBai === 1 && r.khongTien === 1 && r.khongSdt === 1, 'job không id bị bỏ qua + đếm; đếm thất bại / không tiền / không SĐT');
ok(r.truncated === true && r.totalItems === '900', 'lấy ít hơn tổng → báo truncated (để Duyên tăng limit/chia ngày)');
e = makeEnv(CFG); r = e.post({ token: 'TOK-ADMIN', workflowId: '12747' }); ok(r.truncated === false, 'lấy đủ → truncated=false');
// toàn bộ không id / không có job → không gọi import
e = makeEnv(CFG, { reply: () => ({ code: 200, body: { code: 1, jobs: [JOB({ id: '' })] } }) }); r = e.post({ token: 'TOK-ADMIN', workflowId: '12747', dryRun: false });
ok(r.ok && r.written === 0 && !e.imports.length, 'không còn dòng hợp lệ → không gọi ghi');
e = makeEnv(CFG, { reply: () => ({ code: 200, body: { code: 1, jobs: [] } }) }); r = e.post({ token: 'TOK-ADMIN', workflowId: '12747', dryRun: false }); ok(r.ok && !e.imports.length && r.fetched === 0, 'Base không có job → không ghi');
// lỗi
e = makeEnv(CFG, { reply: () => ({ code: 401, body: {} }) }); r = e.post({ token: 'TOK-ADMIN', workflowId: '12747', dryRun: false }); ok(r.ok === false && /401/.test(r.error) && !e.imports.length, 'Base lỗi 401 → báo, không ghi');
e = makeEnv(CFG, { importReply: () => ({ error: 'Hệ thống đang xử lý 1 lần nhập khác' }) }); r = e.post({ token: 'TOK-ADMIN', workflowId: '12747', dryRun: false }); ok(r.ok === false && /đang xử lý/.test(r.error), 'lỗi khoá/ghi của đường nhập → ok:false + báo đúng lỗi');
// route
e = makeEnv(CFG); r = e.route({ token: 'TOK-ADMIN', workflowId: '12747' }); ok(r.ok === true && r.dryRun === true && e.imports.length === 1, 'doPost định tuyến action baseOrdersImport');
// tĩnh: chỉ đi qua POST và dùng đúng đường nhập
const SRC = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
ok(/doImportSheetRows_\('base', rows, dry, true/.test(SRC) && /baseFlowFromPos_\(wf\)/.test(SRC.slice(SRC.indexOf('function baseOrdersImport_'))), 'dùng đường nhập file (base, updateExisting) + chặn luồng POS');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-IMPORT TESTS PASSED'); process.exit(fails ? 1 : 0);
