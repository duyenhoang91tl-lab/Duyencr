#!/usr/bin/env node
// Test B4: readDonChiTiet_ doc "dữ liệu đơn" (don TRUOC POS_FROM) + sheet 'pos' (don TU POS_FROM) khi bat Script Property POS_SOURCE=1; TAT = nhu cu.
// Chay: node tools/test-pos-source-read.js -> "ALL POS-SOURCE-READ TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
const row = (ngay, the, phone, gia, extra) => { const r = new Array(20).fill(''); r[1] = ngay; r[2] = the; r[3] = 'Khach'; r[4] = phone; r[7] = 'Facebook'; r[8] = 'Nhan'; r[10] = '1'; r[11] = gia; r[14] = 'Hoàn thành'; return Object.assign(r, extra || {}); };
function makeEnv(props, sheets) {
  const env = { props: Object.assign({}, props), sheets, cache: {}, reads: [] };
  const mkSheet = (name, vals) => ({ getLastRow: () => vals.length + 1, getMaxColumns: () => 20, getRange: (r, c, nr, nc) => ({ getValues: () => { env.reads.push(name); return vals.slice(r - 2, r - 2 + nr).map(x => x.slice(c - 1, c - 1 + nc)); } }) });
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
// 7) B5: gia POS lan gan nhat (Tao don) + danh sach ten-ma SP doc THANG sheet → khi BAT phai thay ca don moi o sheet 'pos'
const prow = (ngay, name, code, price) => { const r = new Array(20).fill(''); r[1] = ngay; r[7] = 'Facebook'; r[8] = name; r[9] = code; r[10] = '1'; r[14] = 'Hoàn thành'; r[18] = price; return r; };
const POLD = [prow('28/11/2026', 'Nhan Bac A', 'NBA', '1000000'), prow('30/11/2026', 'Vong Da B', 'VDB', '2000000')];
const PPOS = [prow('05/12/2026', 'Nhan Bac A', 'NBA', '1200000'), prow('06/12/2026', 'Mat Co C', 'MCC', '3000000')];
const priceOf = (lst, code) => (lst.filter(x => x.c === code)[0] || {}).p;
e = makeEnv({}, { 'dữ liệu đơn': POLD, 'pos': PPOS });
let lp = JSON.parse(JSON.stringify(e.run('readPosLastPrices_()')));
ok(priceOf(lp, 'NBA') === 1000000 && priceOf(lp, 'MCC') === undefined && e.reads.indexOf('pos') < 0, 'gia POS TAT: chi gia cu 1.000.000, khong thay SP chi co o pos, khong dong vao sheet pos');
e = makeEnv({ POS_SOURCE: '1' }, { 'dữ liệu đơn': POLD, 'pos': PPOS });
lp = JSON.parse(JSON.stringify(e.run('readPosLastPrices_()')));
ok(priceOf(lp, 'NBA') === 1200000 && priceOf(lp, 'MCC') === 3000000 && priceOf(lp, 'VDB') === 2000000, 'gia POS BAT: lay gia MOI NHAT tu pos (NBA 1.200.000, SP chi co o pos MCC 3.000.000) + giu SP cu VDB');
e = makeEnv({ POS_SOURCE: '1' }, { 'dữ liệu đơn': POLD });
lp = JSON.parse(JSON.stringify(e.run('readPosLastPrices_()'))); ok(priceOf(lp, 'NBA') === 1000000 && priceOf(lp, 'VDB') === 2000000, 'gia POS BAT nhung chua co sheet pos → giu nguyen gia tu sheet cu');
e = makeEnv({}, { 'dữ liệu đơn': POLD, 'pos': PPOS });
e.run('readPosLastPrices_()'); e.run("PropertiesService.getScriptProperties = function(){ return { getProperty: function(k){ return k==='POS_SOURCE' ? '1' : null; } }; };");
ok(priceOf(JSON.parse(JSON.stringify(e.run('readPosLastPrices_()'))), 'MCC') === 3000000, 'gia POS: doi cong tac sang BAT co hieu luc NGAY (cache tach theo che do), khong cho 10 phut');
e = makeEnv({}, { 'dữ liệu đơn': POLD, 'pos': PPOS });
let nc = JSON.parse(JSON.stringify(e.run('_posNameCodeList_()')));
ok(nc.map(x => x.c).sort().join() === 'NBA,VDB', 'ten-ma SP TAT: chi NBA, VDB');
e = makeEnv({ POS_SOURCE: '1' }, { 'dữ liệu đơn': POLD, 'pos': PPOS });
nc = JSON.parse(JSON.stringify(e.run('_posNameCodeList_()')));
ok(nc.map(x => x.c).sort().join() === 'MCC,NBA,VDB', 'ten-ma SP BAT: them MCC (chi co o sheet pos), khong lap NBA');
e = makeEnv({ POS_SOURCE: '1' }, { 'dữ liệu đơn': POLD, 'pos': [] });
ok(e.run('_posSheetTail_(1, 20, 100)').length === 0, '_posSheetTail_: sheet pos rong → []');
e = makeEnv({}, { 'dữ liệu đơn': POLD, 'pos': PPOS });
ok(e.run('_posSheetTail_(1, 20, 100)').length === 0, '_posSheetTail_: TAT → [] (khong doc sheet pos)');
e = makeEnv({ POS_SOURCE: '1' }, { 'dữ liệu đơn': POLD, 'pos': PPOS });
ok(e.run('_posSheetTail_(1, 20, 1)').length === 1 && e.run('_posSheetTail_(9, 2, 100)')[0].length === 2, '_posSheetTail_: gioi han so dong cuoi + dung cot/so cot yeu cau');

// 8) B5-2a: donPhones (blob/Worker) + tra don theo SDT theo cong tac; cache donPhones/donDaily doi cong tac co hieu luc NGAY
const OLDQ = [row('28/11/2026', 'anh', '0900000001', 1000000), row('02/12/2026', 'anh', '0900000003', 3000000)];
const POSQ = [row('02/12/2026', 'anh', '0900000003', 3000000), row('05/12/2026', 'bich', '0900000005', 5000000)];
const phonesOf = x => x.phones.slice().sort().join();
const setSw = (en, on) => en.run("PropertiesService.getScriptProperties = function(){ return { getProperty: function(k){ return k==='POS_SOURCE' ? '" + (on ? '1' : '0') + "' : null; } }; };");
e = makeEnv({}, { 'dữ liệu đơn': OLDQ, 'pos': POSQ });
e.run("getSetting_ = function(){ return null; };");
let dp = JSON.parse(JSON.stringify(e.run('_donPhonesBuild_()')));
ok(phonesOf(dp) === '0900000001,0900000003', 'donPhones TAT: chi SDT cua sheet cu');
setSw(e, true);
dp = JSON.parse(JSON.stringify(e.run('_donPhonesBuild_()')));
ok(phonesOf(dp) === '0900000001,0900000003,0900000005', 'donPhones: vua BAT cong tac → NGAY co SDT 0900000005 (chi co o sheet pos), khong cho het han cache');
setSw(e, false);
dp = JSON.parse(JSON.stringify(e.run('_donPhonesBuild_()')));
ok(phonesOf(dp) === '0900000001,0900000003', 'donPhones: TAT lai → ve nhu cu ngay');
// tra don theo SDT: BAT → doc Sheets gop 2 nguon (thay don chi co o pos); Supabase KHONG duoc goi
let sbCalls = 0;
e = makeEnv({}, { 'dữ liệu đơn': OLDQ, 'pos': POSQ });
e.run("getSetting_ = function(){ return null; }; _sbOrdReadGate_ = function(){ return true; }; sb_ = function(){ __sbCalls++; return { json: [{ src_row: 2, ngay_tao_don: '28/11/2026', phone: '0900000001', nguon_don: 'Facebook', the_sale: 'anh', san_pham: 'Nhan', marketer: '', gia_tri_sau_giam: 1000000 }] }; };");
e.run('var __sbCalls = 0;');
let sbr = e.run("sbReadDonByPhone_('0900000001')");
ok(Array.isArray(sbr) && sbr.length === 1 && e.run('__sbCalls') === 1, 'TAT: sbReadDonByPhone_ van doc Supabase nhu cu (1 lan goi)');
setSw(e, true);
sbr = e.run("sbReadDonByPhone_('0900000001')");
ok(sbr === undefined && e.run('__sbCalls') === 1, 'BAT: sbReadDonByPhone_ → undefined (doc Sheets), KHONG goi Supabase them');
const fd = JSON.parse(JSON.stringify(e.run("findDonRowsByPhone_('0900000005')")));
ok(fd.length === 1 && fd[0].date === '05/12/2026' && fd[0].value === 5000000, 'BAT: findDonRowsByPhone_ thay don chi co o sheet pos (SDT ...005, 5.000.000)');
const fd3 = JSON.parse(JSON.stringify(e.run("findDonRowsByPhone_('0900000003')")));
ok(fd3.length === 1 && fd3[0].date === '02/12/2026', 'BAT: don 02/12 (SDT ...003) co o ca 2 sheet nhung chi 1 don (lay ban pos)');
ok(e.run("_posModeStr_()") === 'pos:2026-12-01' && (setSw(e, false), e.run('_posModeStr_()') === ''), '_posModeStr_: BAT = "pos:<POS_FROM>", TAT = ""');
const srcAll = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
ok(/modeDD = _posModeStr_\(\)/.test(srcAll) && /cachedDD = _cacheModeOk_\('don_daily_v1', modeDD\)/.test(srcAll) && /_cacheModePut_\('don_daily_v1', modeDD\)/.test(srcAll), 'donDaily 90 ngay cung cache theo che do (ca doc lan ghi)');

// 6) Ma nguon: khong con 2 ban doc sheet trong readDonChiTiet_ + cong tac mac dinh TAT
const src = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
ok(/=== '1'/.test(src.slice(src.indexOf('function _posSourceCfg_'), src.indexOf('function _posSourceCfg_') + 400)), 'cong tac chi bat khi POS_SOURCE dung bang "1" (mac dinh TAT)');
console.log(fails ? '\nFAILED ' + fails : '\nALL POS-SOURCE-READ TESTS PASSED'); process.exit(fails ? 1 : 0);
