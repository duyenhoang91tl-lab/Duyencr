#!/usr/bin/env node
// Test khExportCheck_ (gas_v13.js): CHI duyenht (admin) duoc xuat Excel danh sach khach hang. Chay: node tools/test-kh-export-gas.js -> "ALL KH-EXPORT-GAS TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, deleteProperty() {} }) }, CacheService: { getScriptCache: () => ({ remove() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
const USERS = { 'T-OWNER': { username: 'duyenht', role: 'admin' }, 'T-OWNER-CASE': { username: '  DuyenHT  ', role: 'admin' }, 'T-ADMIN2': { username: 'ngoc', role: 'admin' }, 'T-SALE': { username: 'duyenht', role: 'sale' }, 'T-FAKE': { username: 'duyenht2', role: 'admin' } };
ctx._sessUser_ = tok => USERS[tok] || null;
const call = d => JSON.parse(vm.runInContext('khExportCheck_(' + JSON.stringify(d) + ')', ctx).getContent());
let r = call({}); ok(r.code === 'AUTH' && !r.ok, 'khong token -> AUTH, khong ok');
r = call({ token: 'T-NONE' }); ok(r.code === 'AUTH' && !r.ok, 'token sai/het han -> AUTH');
r = call({ token: 'T-ADMIN2' }); ok(r.code === 'FORBIDDEN' && !r.ok && /duyenht/.test(r.error), 'admin KHAC duyenht -> FORBIDDEN (ke ca admin)');
r = call({ token: 'T-SALE' }); ok(r.code === 'FORBIDDEN' && !r.ok, 'ten duyenht nhung KHONG phai admin -> FORBIDDEN');
r = call({ token: 'T-FAKE' }); ok(r.code === 'FORBIDDEN' && !r.ok, 'ten gan giong (duyenht2) -> FORBIDDEN');
r = call({ token: 'T-OWNER' }); ok(r.ok === true && !r.code && Object.keys(r).join() === 'ok', 'duyenht + admin -> ok, KHONG tra du lieu nao khac');
r = call({ token: 'T-OWNER-CASE' }); ok(r.ok === true, 'duyenht viet hoa/thua khoang trang -> van ok');
// dinh tuyen: action nam TRONG doPost (POST, can token), KHONG nam trong doGet
const routeAt = src.search(/action === 'khExportCheck'\)\s+return khExportCheck_\(data\)/);
const fnRange = name => { const i = src.indexOf('function ' + name + '('); if (i < 0) return [-1, -1]; const j = src.indexOf('\nfunction ', i + 10); return [i, j < 0 ? src.length : j]; };
const [pa, pb] = fnRange('doPostCore_'), [ga, gb] = fnRange('doGet');
ok(routeAt > 0 && routeAt > pa && routeAt < pb, "action 'khExportCheck' duoc dinh tuyen trong doPostCore_ (xu ly POST)");
ok(routeAt > 0 && !(routeAt > ga && routeAt < gb), 'khong lo ra doGet');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL KH-EXPORT-GAS TESTS PASSED'); process.exit(fails ? 1 : 0);
