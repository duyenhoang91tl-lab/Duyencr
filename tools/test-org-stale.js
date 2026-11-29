#!/usr/bin/env node
// Test TONG QUAN tra ngay so lieu gan nhat (stale-while-revalidate) + lam nong bang nhip tim (gas_v13.js). Chay: node tools/test-org-stale.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
// CacheService gia lap trong bo nho, co het han theo "dong ho gia"
let NOW = 1e12; const store = {};
const cache = { get: k => (store[k] && store[k].exp > NOW ? store[k].v : null), put: (k, v, ttl) => { store[k] = { v: String(v), exp: NOW + (ttl || 600) * 1000 }; }, remove: k => { delete store[k]; },
  putAll: (o, ttl) => Object.keys(o).forEach(k => cache.put(k, o[k], ttl)), getAll: ks => { const r = {}; ks.forEach(k => { const v = cache.get(k); if (v !== null) r[k] = v; }); return r; } };
const RealDate = Date;
const ctx = { SpreadsheetApp: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console,
  CacheService: { getScriptCache: () => cache } };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
ctx.Date = class extends RealDate { constructor(...a) { if (a.length === 0) super(NOW); else super(...a); } static now() { return NOW; } static UTC(...a) { return RealDate.UTC(...a); } };
const run = c => vm.runInContext(c, ctx);
run(`_vnYmd_ = function(d) { return '2026-11-30'; }; getSetting_ = function(k) { return __set[k] || ''; };`);
ctx.__set = {};
let computes = 0;
run(`orgOverview_ = function(p) { __computes(); var out = { ok: true, from: p.from, to: p.to, people: [{ name: 'A' }], generatedAt: 'x' }; _orgOvStore_(p.from, p.to, out); return out; };`);
ctx.__computes = () => { computes++; };
const F = '2026-11-01', T = '2026-11-30';
// 1) chua co gi -> phai tinh (null)
ok(run(`_orgOvServe_('${F}','${T}', false)`) === null, 'chua co cache: phai tinh (khong tra gi)');
// 2) sau khi tinh xong: trong 5 phut tra ban cached
run(`_orgOvStore_('${F}','${T}', { ok: true, from: '${F}', to: '${T}', people: [{ name: 'A' }] })`);
let r = run(`_orgOvServe_('${F}','${T}', false)`);
ok(r && r.cached === true && !r.stale && r.people[0].name === 'A', 'trong 5 phut: ban cached binh thuong');
// 3) refresh=1 luon tinh moi
ok(run(`_orgOvServe_('${F}','${T}', true)`) === null, 'refresh=1: bo qua cache, tinh lai');
// 4) het han 5 phut nhung con ban gan nhat (6 gio): TRA NGAY, danh dau stale + tuoi
NOW += 20 * 60 * 1000;
r = run(`_orgOvServe_('${F}','${T}', false)`);
ok(r && r.stale === true && r.cached === true && r.staleAgeMin === 20 && r.people.length === 1, 'sau 20 phut: tra NGAY ban gan nhat, stale=true, tuoi 20 phut (khong tinh lai)');
// 5) qua 6 gio -> het ban gan nhat -> phai tinh
NOW += 6 * 3600 * 1000;
ok(run(`_orgOvServe_('${F}','${T}', false)`) === null, 'qua 6 gio: het ban gan nhat, tinh lai');
// 6) ky khac khong lan
run(`_orgOvStore_('2026-10-01','2026-10-31', { ok: true, people: [] })`);
ok(run(`_orgOvServe_('${F}','${T}', false)`) === null && run(`_orgOvServe_('2026-10-01','2026-10-31', false)`) !== null, 'moi ky co cache rieng');
// 7) nhip tim lam nong
computes = 0;
ok(run('orgOverviewWarm_(false)') === 'warmed' && computes === 1, 'nhip tim: chua co ban nao -> tinh 1 lan (warmed)');
ok(run('orgOverviewWarm_(false)') === 'fresh' && computes === 1, 'ban con moi (<8 phut): khong tinh lai (fresh)');
NOW += 9 * 60 * 1000;
ok(run('orgOverviewWarm_(false)') === 'warmed' && computes === 2, 'sau 9 phut: lam nong lai');
NOW += 9 * 60 * 1000; cache.put('orgWarmRun', '1', 240);
ok(run('orgOverviewWarm_(false)') === 'running' && computes === 2, 'dang co luot khac chay (khoa): khong chay chong');
cache.remove('orgWarmRun'); ctx.__set.orgWarm = '0';
ok(run('orgOverviewWarm_(true)') === 'off' && computes === 2, 'Settings orgWarm=0: tat hoan toan');
ctx.__set.orgWarm = '';
ok(run('orgOverviewWarm_(true)') === 'warmed' && computes === 3, 'force=true: tinh bat ke con moi hay khong');
// loi tinh -> khoa duoc go (khong ket 4 phut)
run(`orgOverview_ = function() { throw new Error('boom'); };`);
let thrown = false; try { run('orgOverviewWarm_(true)'); } catch (e) { thrown = true; }
ok(thrown && cache.get('orgWarmRun') === null, 'loi khi lam nong: nem loi len (nhip tim bat) nhung khoa duoc go');
// nhip tim bat loi, khong lam hong cac viec khac
run(`sbPublishState_ = function() {}; sbPublishAcl_ = function() {}; sbBlobTick_ = function() {};`);
let hb = true; try { run('sbNhipTimTick_()'); } catch (e) { hb = false; }
ok(hb, 'sbNhipTimTick_ khong nem loi du lam nong loi');
console.log(bad ? bad + ' LOI' : 'DAT'); process.exit(bad ? 1 : 0);
