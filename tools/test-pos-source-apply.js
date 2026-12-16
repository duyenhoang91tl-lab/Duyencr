#!/usr/bin/env node
// Test B5-2b (Editor): posSourceBat/Tat (bat tat nguon don POS an toan) + posSourceDoiChieu_ (doi chieu "du lieu don" vs sheet 'pos' theo ngay).
// Chay: node tools/test-pos-source-apply.js -> "ALL POS-SOURCE-APPLY TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
const row = (ngay, phone, gia, extra) => { const r = new Array(20).fill(''); r[1] = ngay; r[2] = 'anh'; r[3] = 'Khach'; r[4] = phone; r[7] = 'Facebook'; r[8] = 'Nhan'; r[10] = '1'; r[11] = gia; r[14] = 'Hoàn thành'; return Object.assign(r, extra || {}); };
function makeEnv(props, sheets, blob) {
  const env = { props: Object.assign({}, props), sheets, removed: [], blobCalls: [] };
  const mkSheet = vals => ({ getLastRow: () => vals.length + 1, getMaxColumns: () => 20, getRange: (r, c, nr, nc) => ({ getValues: () => vals.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)) }) });
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log(s) { env.log = s; } },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in env.props ? env.props[k] : null), setProperty: (k, v) => { env.props[k] = String(v); }, deleteProperty: k => { delete env.props[k]; } }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, getAll: () => ({}), removeAll: ks => { env.removed.push(ks.slice()); } }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx.getDTSS_ = () => ({ getSheetByName: n => (env.sheets[n] ? mkSheet(env.sheets[n]) : null) });
  blob = blob || {};
  ctx.sbBlobOn_ = () => !!blob.on; ctx.sbBlobDrop_ = k => { env.blobCalls.push('drop:' + k); return true; }; ctx.sbBlobTick_ = f => { env.blobCalls.push('tick:' + f); return { ok: true }; };
  env.run = c => vm.runInContext(c, ctx);
  env.json = c => JSON.parse(JSON.stringify(vm.runInContext(c, ctx)));
  return env;
}
const OLD = [row('28/11/2026', '0900000001', 1000000), row('02/12/2026', '0900000003', 3000000), row('03/12/2026', '0900000007', 700000)];
const POS = [row('02/12/2026', '0900000003', 3000000), row('05/12/2026', '0900000005', 5000000), row('03/12/2026', '0900000007', 800000)];

// 1) BAT khi sheet pos CHUA co / RONG -> tu choi, KHONG dat cong tac, khong dung cache
let e = makeEnv({}, { 'dữ liệu đơn': OLD });
let r = e.json('posSourceApply_(true)');
ok(r.ok === false && /Ghi vao sheet pos/.test(r.error) && !('POS_SOURCE' in e.props) && e.removed.length === 0, "BAT khi chua co sheet 'pos' → tu choi, khong dat POS_SOURCE, khong xoa cache");
e = makeEnv({}, { 'dữ liệu đơn': OLD, 'pos': [] }); r = e.json('posSourceApply_(true)');
ok(r.ok === false && r.posRows === 0 && !('POS_SOURCE' in e.props), "BAT khi sheet 'pos' rong → tu choi");
// 2) BAT khi co don: dat POS_SOURCE=1 + POS_FROM mac dinh, xoa cache DU 5 khoa, bao ro
e = makeEnv({}, { 'dữ liệu đơn': OLD, 'pos': POS }); r = e.json('posSourceApply_(true)');
ok(r.ok && r.sau === 'BAT' && r.truoc === 'TAT' && r.posRows === 3 && e.props.POS_SOURCE === '1' && e.props.POS_FROM === '2026-12-01' && r.tuNgay === '2026-12-01', 'BAT: dat POS_SOURCE=1, POS_FROM mac dinh 2026-12-01, bao posRows=3');
const keys = e.removed[0] || [];
ok(['donChiTiet_v4_n', 'don_phones_v6_n', 'don_daily_v1_n', 'don_products_v1_n', 'srptOptions_v3'].every(k => keys.indexOf(k) >= 0), 'BAT: xoa du cache donChiTiet/donPhones/donDaily/don_products (khong tu theo che do)/srptOptions');
ok(r.blob === 'ban sao Supabase dang TAT (khong can)' && e.blobCalls.length === 0, 'BAT khi ban sao Supabase TAT: khong goi gi them');
// 3) BAT khi ban sao Supabase BAT: huy + dang lai ngay
e = makeEnv({}, { 'dữ liệu đơn': OLD, 'pos': POS }, { on: true }); r = e.json('posSourceApply_(true)');
ok(e.blobCalls.join() === 'drop:donPhones,tick:true' && /da huy/.test(r.blob), 'BAT khi SB_BLOB_DON=on: huy ban sao donPhones roi dang lai ngay (Worker khong tra so cu)');
// 4) giu POS_FROM tuy chinh da co; TAT khong can sheet pos
e = makeEnv({ POS_FROM: '2026-12-05' }, { 'dữ liệu đơn': OLD, 'pos': POS }); e.run("posSourceApply_(true)"); ok(e.props.POS_FROM === '2026-12-05', 'BAT giu POS_FROM Duyen da dat (khong ghi de)');
e = makeEnv({ POS_SOURCE: '1' }, { 'dữ liệu đơn': OLD }); r = e.json('posSourceApply_(false)');
ok(r.ok && r.truoc === 'BAT' && r.sau === 'TAT' && e.props.POS_SOURCE === '0' && e.removed.length === 1, 'TAT: dat POS_SOURCE=0 (du khong co sheet pos), xoa cache');
e.run('posSourceTat()'); ok(/"sau":"TAT"/.test(e.log || ''), 'posSourceTat() ghi Execution log');
e = makeEnv({}, { 'dữ liệu đơn': OLD, 'pos': POS }); e.run('posSourceBat()'); ok(/"sau":"BAT"/.test(e.log || '') && e.props.POS_SOURCE === '1', 'posSourceBat() chay duoc va ghi log');
// 5) Doi chieu
e = makeEnv({}, { 'dữ liệu đơn': OLD, 'pos': POS });
let d = e.json('posSourceDoiChieu_()');
ok(d.ok && d.tuNgay === '2026-12-01' && d.tong.cu.don === 2 && d.tong.pos.don === 3, 'doi chieu tu 01/12: cu 2 don (02/12, 03/12), pos 3 don; don 28/11 bi bo (truoc ngay cat)');
ok(d.tong.cu.tien === 3700000 && d.tong.pos.tien === 8800000 && d.lechTong.don === 1 && d.lechTong.tien === 5100000, 'tong tien cu 3,7tr / pos 8,8tr → lech +1 don, +5,1tr');
ok(d.ngayLech === 2 && d.topNgayLech[0].ngay === '05/12/2026' && d.topNgayLech[0].lechTien === 5000000 && d.topNgayLech[1].ngay === '03/12/2026' && d.topNgayLech[1].lechTien === 100000, 'ngay lech xep theo |lech tien|: 05/12 (+5tr) roi 03/12 (+100k); 02/12 khop khong hien');
ok(d.chiCoOPos.tong === 2 && d.chiCoOCu.tong === 1, 'don chi co o 1 ben: pos 2 (05/12 + 03/12 gia 800k), cu 1 (03/12 gia 700k)');
ok(d.chiCoOPos.vd.some(x => x.ngay === '05/12/2026' && x.tien === 5000000 && /\*/.test(x.sdt) && x.sdt.indexOf('0900000005') < 0), 'vi du chi che SDT (khong lo so day du)');
d = e.json("posSourceDoiChieu_({ from: '2026-12-04' })");
ok(d.tong.cu.don === 0 && d.tong.pos.don === 1, 'doi chieu tu 04/12 (tham so from)');
e = makeEnv({}, { 'dữ liệu đơn': OLD, 'pos': OLD.slice(0, 2).concat([OLD[2]]) });
d = e.json('posSourceDoiChieu_()'); ok(d.ngayLech === 0 && d.lechTong.tien === 0 && d.chiCoOCu.tong === 0 && d.chiCoOPos.tong === 0, 'hai sheet giong het nhau → khong lech gi');
// 6) don trung khoa (cung ngay|SDT|gia) dem theo so luong, khong gop nham
e = makeEnv({}, { 'dữ liệu đơn': [row('02/12/2026', '0900000003', 1000), row('02/12/2026', '0900000003', 1000)], 'pos': [row('02/12/2026', '0900000003', 1000)] });
d = e.json('posSourceDoiChieu_()'); ok(d.chiCoOCu.tong === 1 && d.chiCoOPos.tong === 0, '2 don giong het o cu, 1 o pos → chi cu thua 1 (dem theo so luong)');
// 7) NUT WEB posSourceSet_(data) (cua phien khac) cung dung chung buoc xoa cache + huy/dang lai blob
e = makeEnv({}, { 'dữ liệu đơn': OLD, 'pos': POS }, { on: true });
e.run("_posKeyAdmin_ = function() { return {}; }; ScriptApp = { getProjectTriggers: function() { return []; } };");
let w = JSON.parse(e.run("posSourceSet_({ on: true }).getContent()"));
ok(w.sourceOn === true && /da huy/.test(w.blob || '') && w.cache === 'da xoa', 'nut web BAT: bao sourceOn=true, da xoa cache, da huy ban sao donPhones');
ok(e.removed.length === 1 && ['don_products_v1_n', 'srptOptions_v3'].every(k => e.removed[0].indexOf(k) >= 0) && e.blobCalls.join() === 'drop:donPhones,tick:true', 'nut web: xoa them don_products_v1 + srptOptions_v3 va huy-dang lai blob (truoc day chi doi cong tac)');
w = JSON.parse(e.run("posSourceSet_({ on: false }).getContent()"));
ok(w.sourceOn === false && e.props.POS_SOURCE === undefined && e.removed.length === 2 && e.blobCalls.length === 4, 'nut web TAT: xoa POS_SOURCE va cung xoa cache');
console.log(fails ? '\nFAILED ' + fails : '\nALL POS-SOURCE-APPLY TESTS PASSED'); process.exit(fails ? 1 : 0);
