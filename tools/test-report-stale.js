#!/usr/bin/env node
// Test BAO CAO B / F / G tra ngay ban gan nhat (stale-while-revalidate) + lam nong xoay vong bang nhip tim (gas_v13.js). Chay: node tools/test-report-stale.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
let NOW = 1e12; const store = {};
const cache = { get: k => (store[k] && store[k].exp > NOW ? store[k].v : null), put: (k, v, ttl) => { store[k] = { v: String(v), exp: NOW + (ttl || 600) * 1000 }; }, remove: k => { delete store[k]; },
  putAll: (o, ttl) => Object.keys(o).forEach(k => cache.put(k, o[k], ttl)), getAll: ks => { const r = {}; ks.forEach(k => { const v = cache.get(k); if (v !== null) r[k] = v; }); return r; } };
const RealDate = Date;
const ctx = { SpreadsheetApp: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console, CacheService: { getScriptCache: () => cache } };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
ctx.Date = class extends RealDate { constructor(...a) { if (a.length === 0) super(NOW); else super(...a); } static now() { return NOW; } static UTC(...a) { return RealDate.UTC(...a); } };
const run = c => vm.runInContext(c, ctx);
ctx.__set = {}; const builds = []; ctx.__b = x => builds.push(x);
run(`_vnYmd_ = function() { return '2026-11-30'; }; getSetting_ = function(k) { return __set[k] || ''; }; _readPosSnapshots_ = function() { return {}; };
  _reportCacheKey_ = function(prefix, f) { return prefix + JSON.stringify(f); };
  buildSalesReportB_ = function(f) { __b('B:' + f.dateFrom + '>' + f.dateTo); return { ok: true, totalOrders: 7, from: f.dateFrom, to: f.dateTo }; };
  buildSaleKpiReport_ = function(f) { __b('F:' + f.dateFrom + '>' + f.dateTo); return { ok: true, rows: [], from: f.dateFrom, to: f.dateTo }; };`);
const FB = { dateFrom: '2026-11-01', dateTo: '2026-11-30' };
const B = (extra, refresh) => run('reportBCached_(_reportBFilters_(' + JSON.stringify(Object.assign({}, FB, extra || {})) + '), ' + !!refresh + ')');
const F = (extra, refresh) => run('reportFCached_(_reportFFilters_(' + JSON.stringify(Object.assign({}, FB, extra || {})) + '), ' + !!refresh + ')');
// ---- B ----
let r = B(); ok(builds.length === 1 && r.totalOrders === 7 && !r.stale && !r.cached, 'B lan dau: tinh 1 lan');
r = B(); ok(builds.length === 1 && r.cached === true && !r.stale, 'B trong 120 s: tra cache, khong tinh lai');
NOW += 5 * 60 * 1000; r = B();
ok(builds.length === 1 && r.stale === true && r.staleAgeMin === 5 && r.totalOrders === 7, 'B sau 5 phut: tra NGAY ban gan nhat (stale, tuoi 5 phut), KHONG tinh lai');
r = B({}, true); ok(builds.length === 2 && !r.stale, 'B refresh=1: tinh moi (nen)'); r = B(); ok(r.cached === true && !r.stale && builds.length === 2, 'sau refresh: ban moi thay ban cu');
ok(B({ sale: 'An,Binh' }).stale === undefined && builds.length === 3, 'B bo loc khac (sale) co cache rieng, khong lan');
NOW += 7 * 3600 * 1000; r = B(); ok(builds.length === 4 && !r.stale, 'B qua 6 gio: het ban gan nhat, tinh lai');
// ---- F ----
builds.length = 0; r = F(); ok(builds.length === 1 && !r.stale, 'F lan dau: tinh 1 lan (truoc day F KHONG co cache may chu)');
r = F(); ok(builds.length === 1 && r.cached === true, 'F lan 2 trong 120 s: tra cache (truoc day luon tinh lai)');
NOW += 10 * 60 * 1000; r = F(); ok(builds.length === 1 && r.stale === true && r.staleAgeMin === 10, 'F sau 10 phut: tra ngay ban gan nhat');
ctx.__set.saleKpiConfig = '{"tierModel":2}'; r = F(); ok(builds.length === 2 && !r.stale, 'F doi Cai dat KPI: khoa cache doi -> tinh lai ngay (khong hien so theo cai dat cu)');
ctx.__set.saleChannels = '{"An":"offline"}'; r = F(); ok(builds.length === 3, 'F doi Phan loai doi Sale: cung tinh lai');
// ---- Lam nong xoay vong ----
for (const k of Object.keys(store)) delete store[k]; builds.length = 0;
const w = []; for (let i = 0; i < 4; i++) { w.push(run('reportsWarmTick_(false)')); NOW += 1000; }
ok(w.join() === 'B,G,F,fresh', 'nhip tim lam nong xoay vong B -> G -> F, moi luot 1 bao cao, het thi fresh: ' + w.join());
ok(builds[0] === 'B:2026-11-01>2026-11-30' && builds[1] === 'B:2026-11-01>2026-12-30' && builds[2] === 'F:2026-11-01>2026-11-30', 'dung ky: B thang nay (1->cuoi thang), G keo them 30 ngay Pos, F thang nay: ' + builds.join(' | '));
// khoa khop voi khoa nguoi dung bam (B thang nay mac dinh, khong dau them)
builds.length = 0; r = run(`reportBCached_(_reportBFilters_({ dateFrom: '2026-11-01', dateTo: '2026-11-30', sale: '' }), false)`); ok(builds.length === 0 && r.cached === true, 'nguoi dung mo B thang nay sau khi lam nong: ra NGAY tu cache (khong tinh)');
r = run(`reportBCached_(_reportBFilters_({ dateFrom: '2026-11-01', dateTo: '2026-12-30', sale: '' }), false)`); ok(builds.length === 0 && r.cached === true, 'nguoi dung mo G (kéo Pos +30 ngay) cung ra NGAY');
NOW += 11 * 60 * 1000; ok(run('reportsWarmTick_(false)') === 'B', 'sau 11 phut: lam nong lai tu B');
cache.put('repWarmRun', '1', 300); ok(run('reportsWarmTick_(false)') === 'running', 'dang chay: khong chay chong');
cache.remove('repWarmRun'); ctx.__set.repWarm = '0'; ok(run('reportsWarmTick_(true)') === 'off', 'Settings repWarm=0: tat');
ctx.__set.repWarm = ''; run(`buildSalesReportB_ = function() { throw new Error('boom'); };`);
for (const k of Object.keys(store)) delete store[k];
let thrown = false; try { run('reportsWarmTick_(true)'); } catch (e) { thrown = true; } ok(thrown && cache.get('repWarmRun') === null, 'loi khi lam nong: nem loi (nhip tim bat) nhung khoa duoc go');
run(`sbPublishState_ = function() {}; sbPublishAcl_ = function() {}; sbBlobTick_ = function() {}; orgOverviewWarm_ = function() {};`);
let hb = true; try { run('sbNhipTimTick_()'); } catch (e) { hb = false; } ok(hb, 'sbNhipTimTick_ khong nem loi du lam nong loi');
console.log(bad ? bad + ' LOI' : 'DAT'); process.exit(bad ? 1 : 0);
