#!/usr/bin/env node
// Test B4: readDonChiTiet_ doc "dữ liệu đơn" (don TRUOC POS_FROM) + sheet 'pos' (don TU POS_FROM) khi bat Script Property POS_SOURCE=1; TAT = nhu cu.
// Chay: node tools/test-pos-source-read.js -> "ALL POS-SOURCE-READ TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
const row = (ngay, the, phone, gia, extra) => { const r = new Array(20).fill(''); r[1] = ngay; r[2] = the; r[3] = 'Khach'; r[4] = phone; r[7] = 'Facebook'; r[8] = 'Nhan'; r[10] = '1'; r[11] = gia; r[14] = 'Hoàn thành'; return Object.assign(r, extra || {}); };
function makeEnv(props, sheets) {
  const env = { props: Object.assign({}, props), sheets, cache: {}, reads: [] };
  const mkSheet = (name, vals) => ({ getLastRow: () => vals.length + 1, getMaxColumns: () => 20, getRange: () => ({ getValues: () => { env.reads.push(name); return vals; } }) });
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in env.props ? env.props[k] : null) }) },
    CacheService: { getScriptCache: () => ({ get: k => (k in env.cache ? env.cache[k] : null), put: (k, v) => { env.cache[k] = String(v); }, putAll: o => { Object.assign(env.cache, o); },
      getAll: ks => { const o = {}; ks.forEach(k => { if (k in env.cache) o[k] = env.cache[k]; }); return o; }, removeAll: ks => ks.forEach(k => delete env.cache[k]) }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx.getDTSS_ = () => ({ getSheetByName: n => (env.sheets[n] ? mkSheet(n, env.sheets[n]) : null) });
  env.read = () => JSON.parse(JSON.stringify(vm.runInContext('readDonChiTiet_()', ctx)));
  env.run = c => vm.runInContext(c, ctx);
  return env;
}
const OLD = [row('28/11/2026', 'anh', '0900000001', 1000000), row('30/11/2026', 'anh', '0900000002', 2000000), row('02/12/2026', 'anh', '0900000003', 3000000), row('29/11/2026', 'bich', '0900000004', 4000000)];
const POS = [row('02/12/2026', 'anh', '0900000003', 3000000), row('05/12/2026', 'bich', '0900000005', 5000000), row('', 'bich', '0900000006', 6000000)];
const sum = r => r.reduce((a, o) => a + (Number(o.giaTriSauGiam) || 0), 0);

// 1) TAT (khong dat POS_SOURCE): CHI "dữ liệu đơn", posRow = dong that, KHONG doc sheet pos
let e = makeEnv({}, { 'dữ liệu đơn': OLD, 'pos': POS });
let r = e.read();
ok(r.length === 4 && sum(r) === 10000000 && r.map(x => x.posRow).join() === '2,3,4,5' && !r.some(x => x.posSheet), 'TAT: chi 4 don cua "du lieu don", posRow = dong that 2..5, khong co posSheet');
ok(e.reads.indexOf('pos') < 0, 'TAT: khong dong vao sheet pos');
e = makeEnv({ POS_SOURCE: '0' }, { 'dữ liệu đơn': OLD, 'pos': POS }); ok(e.read().length === 4, 'POS_SOURCE khac "1" van la TAT');
// 2) BAT mac dinh POS_FROM = 2026-12-01
e = makeEnv({ POS_SOURCE: '1' }, { 'dữ liệu đơn': OLD, 'pos': POS });
r = e.read();
ok(r.length === 6, 'BAT: 3 don cu truoc 01/12 + 3 dong pos (02/12, 05/12, 1 dong thieu ngay ke thua 05/12) = 6 → ' + r.length);
const dates = r.map(x => x.ngayTaoDon).join(',');
ok(dates === '28/11/2026,30/11/2026,29/11/2026,02/12/2026,05/12/2026,05/12/2026', 'BAT: giu don cu 28/11, 30/11, 29/11 + don pos 02/12, 05/12 va dong khong co ngay (ke thua 05/12) — khong con 02/12 cua sheet cu: ' + dates);
ok(sum(r) === 1000000 + 2000000 + 4000000 + 3000000 + 5000000 + 6000000 && r.filter(x => x.soDienThoai === '0900000003').length === 1, 'BAT: don 02/12 (SĐT ...003) co o CA 2 sheet nhung chi tinh 1 lan (lay ban pos) → tong doanh thu khong bi nhan doi');
const pr = r.filter(x => x.posSheet);
ok(pr.length === 3 && pr.every(x => x.posSheet === 'pos' && x.posRow >= 1000000) && pr.map(x => x.posRow).join() === '1000002,1000003,1000004', 'BAT: don tu pos co posRow = dong + 1.000.000 va posSheet="pos"');
ok(new Set(r.map(x => x.posRow)).size === r.length, 'BAT: posRow KHONG trung nhau giua 2 sheet (khoa duy nhat cua don o doi soat/thuong/chia quay)');
ok(r.filter(x => !x.posSheet).map(x => x.posRow).join() === '2,3,5', 'BAT: don cu giu posRow dong that (2,3,5 — dong 4 la don 02/12 da bi thay bang ban pos)');
// 3) AN TOAN: sheet pos chua co / rong → GIU NGUYEN toan bo "du lieu don" (khong mat don tu 01/12)
e = makeEnv({ POS_SOURCE: '1' }, { 'dữ liệu đơn': OLD });
r = e.read(); ok(r.length === 4 && sum(r) === 10000000, 'BAT nhung CHUA co sheet pos → van du 4 don cu (khong cat don 02/12)');
e = makeEnv({ POS_SOURCE: '1' }, { 'dữ liệu đơn': OLD, 'pos': [] });
r = e.read(); ok(r.length === 4, 'BAT nhung sheet pos RONG → van du 4 don cu');
// 4) POS_FROM tuy chinh + gia tri sai roi ve mac dinh
e = makeEnv({ POS_SOURCE: '1', POS_FROM: '2026-12-05' }, { 'dữ liệu đơn': OLD, 'pos': POS });
r = e.read(); ok(r.map(x => x.ngayTaoDon).join() === '28/11/2026,30/11/2026,02/12/2026,29/11/2026,05/12/2026,05/12/2026', 'POS_FROM=2026-12-05: don cu den 04/12 (ke ca 02/12 cu) + pos tu 05/12: ' + r.map(x => x.ngayTaoDon).join());
e = makeEnv({ POS_SOURCE: '1', POS_FROM: 'abc' }, { 'dữ liệu đơn': OLD, 'pos': POS }); ok(e.run('_posSourceCfg_().from') === '2026-12-01', 'POS_FROM sai dinh dang → mac dinh 2026-12-01');
// 5) Doi cong tac co hieu luc NGAY (cache theo mode), khong tron du lieu
e = makeEnv({}, { 'dữ liệu đơn': OLD, 'pos': POS });
ok(e.read().length === 4, 'cache: lan 1 (TAT) = 4 don'); const reads1 = e.reads.length; e.read(); ok(e.reads.length === reads1, 'cache: lan 2 doc tu cache, khong doc sheet lai');
e.env = null; e.props = e.props || {}; e.run("PropertiesService.getScriptProperties = function(){ return { getProperty: function(k){ return k==='POS_SOURCE' ? '1' : null; } }; };");
ok(e.read().length === 6, 'cache: vua BAT cong tac → NGAY lap tuc ra du lieu da gop (6), khong cho het han cache 10 phut');
e.run("PropertiesService.getScriptProperties = function(){ return { getProperty: function(){ return null; } }; };");
ok(e.read().length === 4, 'cache: TAT lai → quay ve 4 don cu ngay');
// 6) Ma nguon: khong con 2 ban doc sheet trong readDonChiTiet_ + cong tac mac dinh TAT
const src = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
ok(/=== '1'/.test(src.slice(src.indexOf('function _posSourceCfg_'), src.indexOf('function _posSourceCfg_') + 400)), 'cong tac chi bat khi POS_SOURCE dung bang "1" (mac dinh TAT)');
console.log(fails ? '\nFAILED ' + fails : '\nALL POS-SOURCE-READ TESTS PASSED'); process.exit(fails ? 1 : 0);
