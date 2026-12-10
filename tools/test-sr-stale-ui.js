#!/usr/bin/env node
// Test Bao cao B/F/G (js/10 _srFetch): hien ngay ban cu + tu cap nhat nen, cat/loi thi im lang hoi lai, khong bao loi. Chay: node tools/test-sr-stale-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '10-fn-pkkpipct.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const grab = (name, isAsync) => { const i = src.search(new RegExp((isAsync ? 'async ' : '') + 'function ' + name + '\\(')); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); } } };
const timers = []; let calls = [], script = [], toasts = [], reloads = 0;
const ctx = { console, gsUrl: 'https://gas/exec', toast: m => toasts.push(m), document: {}, AbortController: class { constructor() { this.signal = {}; } abort() {} },
  setTimeout: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; }, clearTimeout: t => { if (t) t.dead = true; },
  fetch: (url, o) => { calls.push(url); const f = script.shift(); return f ? f(url) : Promise.reject(new Error('no script')); } };
vm.createContext(ctx);
vm.runInContext(`var _srState = { sub: 'F', loading: false, lastFetchError: '' }; function _srLoad(uc) { __reload(uc); }`, ctx); ctx.__reload = () => { reloads++; };
vm.runInContext(src.slice(src.indexOf('var _SR_CACHE_ACTIONS_'), src.indexOf('function _srCacheClear_')), ctx);
['_srCacheClear_', '_srCachePut_'].forEach(n => vm.runInContext(grab(n), ctx));
vm.runInContext(grab('_srFetchText_', true), ctx);
vm.runInContext('var _SR_STALE_ACTIONS_ = { salesReportB: 1, saleKpiReport: 1 }; var _srBgBusy_ = {};', ctx);
['_srBgRefresh_'].forEach(n => vm.runInContext(grab(n), ctx));
vm.runInContext(grab('_srFetch', true), ctx);
const resp = (obj, ok_) => Promise.resolve({ ok: ok_ !== false, status: ok_ === false ? 524 : 200, text: () => Promise.resolve(JSON.stringify(obj)), json: () => Promise.resolve(obj) });
const flush = () => new Promise(r => setImmediate(r));
(async () => {
  const P = { dateFrom: '2026-11-01', dateTo: '2026-11-30', sale: '' };
  // 1) F tra ban cu -> tra ve ngay cho man hinh + thong bao + goi nen refresh=1
  script = [() => resp({ ok: true, rows: [], stale: true, staleAgeMin: 12 }), () => resp({ ok: true, rows: [{ name: 'A' }] })];
  let d = await vm.runInContext(`_srFetch('saleKpiReport', ${JSON.stringify(P)}, true)`, ctx); await flush(); await flush(); await flush();
  ok(d && d.stale === true && calls.length === 2 && /refresh=1/.test(calls[1]) && !/refresh=1/.test(calls[0]), 'F: tra ngay ban cu cho man hinh, roi goi nen refresh=1');
  ok(toasts.length === 1 && /12 phút/.test(toasts[0]), 'thong bao nhe "so lieu cach day 12 phut — dang cap nhat"');
  ok(reloads === 1 && vm.runInContext('Object.keys(_srCache_).length', ctx) === 1, 'so moi ve: luu cache trinh duyet + ve lai bao cao (1 lan)');
  // 2) lan sau (UC) doc tu cache trinh duyet = ban moi
  const hit = await vm.runInContext(`_srFetch('saleKpiReport', ${JSON.stringify(P)}, true)`, ctx);
  ok(hit.rows.length === 1 && !hit.stale, 've lai tu cache trinh duyet ra ban MOI (khong con stale)');
  // 3) Cap nhat nen bi cat (524): im lang, cho 70 s, hoi lai khong refresh
  calls = []; toasts = []; reloads = 0; timers.length = 0; ctx._srCache_ = {}; vm.runInContext('_srCache_ = {}; _srBgBusy_ = {};', ctx);
  script = [() => resp({ ok: true, totalOrders: 5, stale: true, staleAgeMin: 3 }), () => resp({ error: 'x' }, false), () => resp({ ok: true, totalOrders: 9 })];
  d = await vm.runInContext(`_srFetch('salesReportB', ${JSON.stringify(P)}, true)`, ctx); await flush(); await flush(); await flush();
  const t70 = timers.filter(t => t.ms === 70000 && !t.dead)[0];
  ok(d.stale === true && !!t70 && vm.runInContext('_srState.lastFetchError', ctx) === '' && reloads === 0, 'B: nen bi cat -> KHONG bao loi, chua ve lai, doi 70 s');
  t70.fn(); await flush(); await flush(); await flush(); await flush();
  ok(calls.length === 3 && !/refresh=1/.test(calls[2]) && reloads === 1, 'sau 70 s hoi lai (khong refresh) -> may chu da luu cache -> ve lai bang so moi');
  // 4) Cung 1 yeu cau khong chay nen 2 lan cung luc
  calls = []; vm.runInContext('_srCache_ = {}; _srBgBusy_ = {};', ctx);
  script = [() => resp({ ok: true, stale: true, staleAgeMin: 1 }), () => new Promise(() => {}), () => resp({ ok: true, stale: true, staleAgeMin: 1 })];
  await vm.runInContext(`_srFetch('saleKpiReport', ${JSON.stringify(P)}, false)`, ctx); await vm.runInContext(`_srFetch('saleKpiReport', ${JSON.stringify(P)}, false)`, ctx); await flush();
  ok(calls.filter(u => /refresh=1/.test(u)).length === 1, 'bam Loc lien tiep: chi 1 yeu cau nen cho cung bo loc');
  // 5) Ban binh thuong (khong stale) va cac bao cao khac: khong chay nen
  calls = []; vm.runInContext('_srCache_ = {}; _srBgBusy_ = {};', ctx);
  script = [() => resp({ ok: true, rows: [], cached: true })]; await vm.runInContext(`_srFetch('saleKpiReport', ${JSON.stringify(P)}, false)`, ctx); await flush();
  script = [() => resp({ ok: true, stale: true })]; await vm.runInContext(`_srFetch('salesReportA', ${JSON.stringify(P)}, false)`, ctx); await flush();
  ok(calls.length === 2, 'ban moi / bao cao khong thuoc B-F-G: khong goi them lan nao');
  // 6) Loi that cua may chu van bao nhu cu
  vm.runInContext('_srCache_ = {}; _srBgBusy_ = {};', ctx); script = [() => resp({ error: 'Het phien', code: 'AUTH' })];
  d = await vm.runInContext(`_srFetch('salesReportB', ${JSON.stringify(P)}, false)`, ctx);
  ok(d === null && /Máy chủ báo lỗi/.test(vm.runInContext('_srState.lastFetchError', ctx)), 'loi that tu may chu (het phien) van bao ro nhu cu');
  console.log(bad ? bad + ' LOI' : 'DAT'); process.exit(bad ? 1 : 0);
})();
