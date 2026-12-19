#!/usr/bin/env node
// Test MA BOC THAM B5c: luckyByPhone_ / luckyLookupByPhone_ (nhân viên tra mã theo SĐT, không ghi sheet, không dùng hạn mức công khai).
// Chạy: node tools/test-lucky-byphone.js -> "ALL LUCKY-BYPHONE TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const sheets = {}; let created = 0, cachePuts = 0;
const mk = rows => ({ rows, getLastRow() { return this.rows.length; }, getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; } }; } });
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => { created++; return (sheets[n] = mk([])); } };
const USERS = { s1: { role: 'sale', username: 'hoa', name: 'Hoa' } };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp, Error, Logger: { log() {} },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() { cachePuts++; }, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261215120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx.SpreadsheetApp = { openById: () => ss }; ctx._sessUser_ = t => USERS[t] || null; ctx.getCrmSS_ = () => ss;
ctx._extKeyWho_ = ek => (ek === 'PK' ? 'pancake' : '');
const J = o => JSON.parse(o.getContent());
const R = (code, phone, status, date, sale, pos) => [code, phone, '', sale || '', date, 'LB1', 1, '', '', status, pos || '', '', '2026-12', ''];
const call = d => J(ctx.luckyByPhone_(d));

ok(call({ phone: '0966238929' }).code === 'AUTH', 'không token/khoá → AUTH');
ok(call({ token: 'xxx', phone: '0966238929' }).code === 'AUTH', 'token sai → AUTH');
ok(!sheets['Mã bốc thăm'] && call({ token: 's1', phone: '0966238929' }).ok && created === 0, 'chưa có sheet: trả rỗng, KHÔNG tạo sheet');
ok(call({ token: 's1', phone: '123' }).code === 'PHONE' && call({ token: 's1', phone: '' }).code === 'PHONE', 'SĐT sai → PHONE');

sheets['Mã bốc thăm'] = mk([ctx.LUCKY_HEADERS_.slice(),
  R('T12-AAAAAA', '0966238929', 'cho', '2026-12-10', 'Lan'),
  R('T12-BBBBBB', '0966238929', 'active', '2026-12-12', 'Hoa', 'P1'),
  R('T12-CCCCCC', '0966238929', 'huy', '2026-12-12', 'Hoa'),
  R('T12-DDDDDD', '0966238929', 'trung', new Date(Date.UTC(2026, 11, 14, 17, 30)), 'Mai', 'P2'),
  R('T12-EEEEEE', '0911111111', 'cho', '2026-12-12', 'Lan'),
  R('T12-FFFFFF', '0966238929', 'la', '2026-12-12', 'Lan'),
  R('', '0966238929', 'cho', '2026-12-12', 'Lan')]);
let r = call({ token: 's1', phone: '0966 238 929' });
ok(r.ok && r.n === 4 && r.active === 1 && r.cho === 1 && r.huy === 1 && r.trung === 1, 'đếm đủ mọi trạng thái, bỏ SĐT khác/status lạ/mã trống');
ok(r.codes.map(c => c.code).join() === 'T12-DDDDDD,T12-CCCCCC,T12-BBBBBB,T12-AAAAAA', 'sắp mới nhất trước (ô Date 15/12 giờ VN; cùng ngày dòng sau trước)');
ok(r.codes[0].date === '2026-12-15' && r.codes[0].saleName === 'Mai' && r.codes[0].posOrderId === 'P2' && r.codes[2].posOrderId === 'P1', 'trả ngày, sale, mã đơn POS');
ok(call({ token: 's1', phone: '84966238929' }).n === 4, 'SĐT dạng 84... khớp');
ok(call({ token: 's1', phone: '0966238920' }).n === 0, 'SĐT khác 1 số → không khớp (khớp chính xác)');
ok(call({ ek: 'PK', userName: 'Hoa', phone: '0911111111' }).n === 1, 'khoá extension hợp lệ tra được');
ok(cachePuts === 0 && created === 0, 'không dùng cache/hạn mức công khai, không ghi sheet');
const big = [ctx.LUCKY_HEADERS_.slice()]; for (let i = 0; i < 60; i++) big.push(R('T12-' + String(100000 + i), '0922222222', 'cho', '2026-12-01', 'Lan'));
sheets['Mã bốc thăm'] = mk(big); r = call({ token: 's1', phone: '0922222222' });
ok(r.n === 60 && r.codes.length === 50, 'n đếm đủ 60 nhưng danh sách cắt 50');
ok(ctx.LUCKY_POST_ACTIONS_.luckyByPhone === 1, 'đăng ký trong LUCKY_POST_ACTIONS_');
ok(J(ctx.luckyDoPost_('luckyByPhone', { token: 's1', phone: '0922222222' })).n === 60, 'luckyDoPost_ chuyển đúng');
console.log(fails ? fails + ' FAIL' : 'ALL LUCKY-BYPHONE TESTS PASSED'); process.exit(fails ? 1 : 0);
