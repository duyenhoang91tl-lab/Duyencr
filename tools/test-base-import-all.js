#!/usr/bin/env node
// Test B3c-3: GHI đơn Base từ NHIỀU luồng → "DT TỔNG " (gas_v13.js: baseOrdersImportAll_, _baseImportFlows_). Ghi thật giả lập bằng spy doImportSheetRows_.
// Chạy: node tools/test-base-import-all.js -> "ALL BASE-IMPORT-ALL TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..'), KEY = 'basekey0123456789abcdef0123456789', CFG = { BASE_API_KEY: KEY, BASE_DOMAIN: 'workflow.congty.com' };
const JOB = (o) => Object.assign({ id: '5001', status: '0', state: 'active', stage_export: { id: '9', name: 'Chốt đơn', metatype: 'done' }, since: '1797581299', finish_at: '0',
  creator_username: 'hoa', username: 'lan', name: '0912345678', title: 'Kênh bán: Facebook', content: '<p>NHẪN</p>', data: { counter_code: 'B1T12/2026' },
  form: [{ id: 'tong_gia_tri_don_hang_ko_ship', value: '3500000' }, { id: 'kenh_ban', value: 'Facebook', display: 'Facebook' }, { id: 'sale', value: 'hoa' }] }, o || {});
// reply theo luồng: { '12747': {code, body}|{throw}, ... }
function makeEnv(props, byFlow, settings, importReply) {
  const env = { calls: [], imports: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, RegExp, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty() {}, deleteProperty() {} }) },
    CacheService: { getScriptCache: () => ({ remove() {} }) },
    UrlFetchApp: { fetch: (url, o) => { const p = o.payload || {}; env.calls.push({ url, payload: p }); const r = (byFlow || {})[p.id] || { code: 200, body: { code: 1, total_items: '1', jobs: [JOB({ id: 'X' + p.id })] } };
      if (r.throw) throw new Error(r.throw); return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.body) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx._sessUser_ = t => t === 'TOK-ADMIN' ? { username: 'duyenht', role: 'admin' } : t === 'TOK-ADMIN2' ? { username: 'ngoc', role: 'admin' } : null;
  ctx.getSetting_ = k => (settings && k in settings) ? settings[k] : null;
  ctx.doImportSheetRows_ = (sheet, rows, dry, upd, who) => { env.imports.push({ sheet, rows, dry, upd, who }); return ctx.jsonOut_(importReply ? importReply(dry, rows) : (dry ? { ok: true, dryRun: true, wouldWrite: rows.length, skippedExisting: 0, wouldUpdateRows: 0, wouldUpdateCells: 0 } : { ok: true, written: rows.length, skippedExisting: 0, updatedRows: 0, updatedCells: 0, batchId: 'B9' })); };
  env.post = d => JSON.parse(vm.runInContext('baseOrdersImportAll_(' + JSON.stringify(d) + ')', ctx).getContent());
  env.route = d => JSON.parse(vm.runInContext('doPostCore_(' + JSON.stringify({ postData: { contents: JSON.stringify(Object.assign({ action: 'baseOrdersImportAll' }, d)) } }) + ')', ctx).getContent());
  env.flows = () => vm.runInContext('_baseImportFlows_()', ctx);
  return env;
}
const flowsCalled = e => e.calls.map(c => c.payload.id);

// quyền
let e = makeEnv(CFG); let r = e.post({ dryRun: false });
ok(r.code === 'AUTH' && !e.calls.length && !e.imports.length, 'không token → AUTH, không mạng, không ghi');
r = e.post({ token: 'TOK-ADMIN2', dryRun: false }); ok(r.code === 'FORBIDDEN' && !e.calls.length && !e.imports.length, 'admin khác duyenht → FORBIDDEN');
e = makeEnv({}); r = e.post({ token: 'TOK-ADMIN', dryRun: false }); ok(r.ok === false && /Chua gan/.test(r.error) && !e.imports.length, 'chưa gán API → báo, không ghi');

// danh sách luồng
e = makeEnv(CFG);
ok(e.flows().join() === '12747,10641,11963', 'mặc định 12747 + 10641 + 11963');
ok(makeEnv(CFG, null, { baseImportFlows: '12747, 10641;15444  abc 12747' }).flows().join() === '12747,10641,15444', 'Settings baseImportFlows: tách , ; khoảng trắng, bỏ chữ, bỏ trùng');
ok(makeEnv(CFG, null, { baseImportFlows: '   ' }).flows().join() === '12747,10641,11963', 'Settings rỗng → mặc định');

// mặc định xem trước, gọi đủ 3 luồng, gom 1 lần nhập
r = e.post({ token: 'TOK-ADMIN' });
ok(r.ok && r.dryRun === true && r.allFlows === true && flowsCalled(e).join() === '12747,10641,11963' && e.imports.length === 1 && e.imports[0].dry === true && e.imports[0].sheet === 'base' && e.imports[0].upd === true && e.imports[0].rows.length === 3, 'không gửi dryRun → chỉ xem trước; gọi đủ 3 luồng; GOM 3 dòng vào 1 lần nhập (1 nhật ký/1 hoàn tác)');
ok(r.wouldWrite === 3 && r.fetched === 3 && r.flows.length === 3 && r.flows.every(f => f.rows === 1 && f.fetched === 1), 'báo từng luồng + tổng');
ok(e.calls.every(c => c.payload.limit === 100 && /^\d\d\/\d\d\/\d{4}$/.test(c.payload.updated_from) && c.payload.access_token_v2 === KEY && c.url.indexOf(KEY) < 0), 'mỗi lần gọi: limit 100, updated_from dd/mm/yyyy, khoá trong body');
for (const v of [undefined, true, 'false', 0, null, 1]) { const x = makeEnv(CFG); x.post(Object.assign({ token: 'TOK-ADMIN' }, v === undefined ? {} : { dryRun: v })); ok(x.imports.length === 1 && x.imports[0].dry === true, 'dryRun=' + JSON.stringify(v) + ' → vẫn xem trước (chỉ === false mới ghi)'); }
e = makeEnv(CFG); r = e.post({ token: 'TOK-ADMIN', dryRun: false });
ok(r.ok && r.dryRun === false && r.written === 3 && r.batchId === 'B9' && e.imports.length === 1 && e.imports[0].dry === false && e.imports[0].rows.length === 3, 'dryRun:false → ghi thật 3 dòng trong MỘT lần nhập');
ok(e.imports[0].rows.map(x => x[19]).join() === 'X12747,X10641,X11963', 'dòng ghi đúng id job của từng luồng (cột T)');
ok(e.imports[0].who !== undefined, 'truyền người ghi (_impWho_)');

// luồng POS bị loại dù cấu hình
e = makeEnv(CFG, null, { baseImportFlows: '12747,15444' }); r = e.post({ token: 'TOK-ADMIN', dryRun: false });
ok(flowsCalled(e).join() === '12747' && r.skippedPosFlows.join() === '15444' && e.imports[0].rows.length === 1, 'luồng 15444 (POS) bị loại: không gọi Base, báo skippedPosFlows');
e = makeEnv(CFG, null, { baseImportFlows: '15444' }); r = e.post({ token: 'TOK-ADMIN', dryRun: false });
ok(r.ok === false && /Khong co luong/.test(r.error) && !e.calls.length && !e.imports.length, 'chỉ còn luồng POS → từ chối, không gọi, không ghi');

// 1 luồng lỗi: xem trước vẫn chạy (báo lỗi luồng đó); GHI THẬT → không ghi gì
const bad = { '10641': { code: 500, body: {} } };
e = makeEnv(CFG, bad); r = e.post({ token: 'TOK-ADMIN' });
ok(r.ok === true && r.failedFlows.join() === '10641' && r.flows.find(f => f.workflowId === '10641').error && e.imports.length === 1 && e.imports[0].rows.length === 2, 'xem trước: 1 luồng lỗi → vẫn xem 2 luồng còn lại, báo failedFlows');
e = makeEnv(CFG, bad); r = e.post({ token: 'TOK-ADMIN', dryRun: false });
ok(r.ok === false && /10641/.test(r.error) && /KHONG ghi/.test(r.error) && e.imports.length === 0, 'GHI THẬT mà 1 luồng lỗi → KHÔNG ghi gì (tránh ghi thiếu)');
e = makeEnv(CFG, { '12747': { throw: 'Request failed access_token_v2=' + KEY } }); r = e.post({ token: 'TOK-ADMIN', dryRun: false });
ok(r.ok === false && JSON.stringify(r).indexOf(KEY) < 0 && e.imports.length === 0, 'lỗi mạng chứa khoá → không lộ khoá, không ghi');

// trùng id giữa các luồng chỉ giữ 1 dòng
const same = { '12747': { code: 200, body: { code: 1, total_items: '1', jobs: [JOB({ id: 'S1' })] } }, '10641': { code: 200, body: { code: 1, total_items: '2', jobs: [JOB({ id: 'S1' }), JOB({ id: 'S2' })] } } };
e = makeEnv(CFG, same); r = e.post({ token: 'TOK-ADMIN', dryRun: false });
ok(e.imports[0].rows.map(x => x[19]).sort().join() === 'S1,S2,X11963' && r.dupAcrossFlows === 1, 'id trùng giữa 2 luồng chỉ ghi 1 dòng (không nhân đôi doanh thu), đếm dupAcrossFlows');
// job không id bỏ qua; đếm thiếu tiền/SĐT/kênh/thất bại từng luồng
const mix = { '12747': { code: 200, body: { code: 1, total_items: '4', jobs: [JOB({ id: '' }), JOB({ id: 'M1', name: 'abc', form: [] }), JOB({ id: 'M2', status: '-10', state: 'failed', stage_export: { name: 'Failed', metatype: 'failed' } }), JOB({ id: 'M3' })] } } };
e = makeEnv(CFG, mix); r = e.post({ token: 'TOK-ADMIN' });
const f1 = r.flows.find(f => f.workflowId === '12747');
ok(f1.skippedNoId === 1 && f1.rows === 3 && f1.khongSdt === 1 && f1.khongTien === 1 && f1.thatBai === 1 && f1.khongKenh === 1, 'thống kê từng luồng: không id / thiếu SĐT / thiếu tiền / thất bại / thiếu kênh');
ok(r.skippedNoId === 1 && r.khongSdt === 1 && r.khongTien === 1 && r.thatBai === 1 && r.fetched === 6, 'tổng gộp các luồng khớp');
// cắt bớt
const trunc = { '12747': { code: 200, body: { code: 1, total_items: '274', jobs: [JOB({ id: 'T1' })] } } };
e = makeEnv(CFG, trunc); r = e.post({ token: 'TOK-ADMIN' });
ok(r.truncated === true && r.flows.find(f => f.workflowId === '12747').truncated === true && r.flows.find(f => f.workflowId === '10641').truncated === false, 'luồng còn nhiều job hơn số đọc → truncated (tổng + từng luồng)');
// limit/days kẹp
e = makeEnv(CFG); e.post({ token: 'TOK-ADMIN', days: 99, limit: 9999 }); ok(e.calls.every(c => c.payload.limit === 500), 'limit tối đa 500'); 
e = makeEnv(CFG); r = e.post({ token: 'TOK-ADMIN', days: 0, limit: 0 }); ok(r.days === 3 && r.limit === 100, 'days/limit 0 → mặc định 3 / 100');
e = makeEnv(CFG); r = e.post({ token: 'TOK-ADMIN', days: 99 }); ok(r.days === 31, 'days tối đa 31');
// không có job nào
const none = {}; ['12747', '10641', '11963'].forEach(w => none[w] = { code: 200, body: { code: 1, total_items: '0', jobs: [] } });
e = makeEnv(CFG, none); r = e.post({ token: 'TOK-ADMIN', dryRun: false }); ok(r.ok && r.written === 0 && !e.imports.length, 'không có job → không gọi nhập, written 0');
// lỗi từ đường nhập
e = makeEnv(CFG, null, null, () => ({ error: 'Hệ thống đang xử lý 1 lần nhập khác' })); r = e.post({ token: 'TOK-ADMIN', dryRun: false });
ok(r.ok === false && /đang xử lý/.test(r.error), 'đường nhập báo lỗi → trả ok:false + lỗi');
// kết quả đường nhập được chép lên
e = makeEnv(CFG, null, null, d => d ? { ok: true, dryRun: true, wouldWrite: 2, skippedExisting: 1, wouldUpdateRows: 4, wouldUpdateCells: 9 } : {}); r = e.post({ token: 'TOK-ADMIN' });
ok(r.wouldWrite === 2 && r.skippedExisting === 1 && r.wouldUpdateRows === 4 && r.wouldUpdateCells === 9, 'chép số liệu kế hoạch từ đường nhập');
// kênh mặc định theo Settings baseKenhByFlow cho luồng không có kenh_ban
const nok = { '10641': { code: 200, body: { code: 1, total_items: '1', jobs: [JOB({ id: 'K1', form: [{ id: 'tong_gia_tri_don_hang_ko_ship', value: '1000000' }] })] } } };
e = makeEnv(CFG, nok, { baseKenhByFlow: '{"10641":"Đơn cũ"}' }); r = e.post({ token: 'TOK-ADMIN', dryRun: false });
ok(e.imports[0].rows.find(x => x[19] === 'K1')[12] === 'Đơn cũ', 'luồng không có kenh_ban → dùng Settings baseKenhByFlow');
// route
e = makeEnv(CFG); r = e.route({ token: 'TOK-ADMIN' }); ok(r.ok && r.allFlows === true && e.imports.length === 1, 'doPost nối action baseOrdersImportAll');
const SRC = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
ok(/function baseOrdersImportAll_\(data\) \{\s*var a = _baseKeyAdmin_\(data\); if \(a\.err\) return a\.err;/.test(SRC), 'dòng đầu hàm gọi _baseKeyAdmin_ (chốt duyenht)');
ok(!/EXT_ALLOWED_[^\n]*baseOrdersImportAll/.test(SRC), 'extension KHÔNG có quyền gọi action này');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-IMPORT-ALL TESTS PASSED'); process.exit(fails ? 1 : 0);
