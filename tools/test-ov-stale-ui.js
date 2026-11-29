#!/usr/bin/env node
// Test TONG QUAN (js/31): hien ngay so lieu cu + tu cap nhat nen; loi/qua 100 s khong de thong bao loi. Chay: node tools/test-ov-stale-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '31-fn-orgoverview.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const grab = name => { const i = src.search(new RegExp('(async )?function ' + name + '\\(')); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); } } };
const timers = []; let rendered = [], toasts = [], bodyHtml = '', calls = [], script = [];
const els = { 'ov-body': { set innerHTML(v) { bodyHtml = v; }, get innerHTML() { return bodyHtml; } }, 'ov-from': { value: '2026-11-01' }, 'ov-to': { value: '2026-11-30' } };
const ctx = { console, document: { getElementById: id => els[id] || null }, gsUrl: 'https://gas/exec', toast: m => toasts.push(m), esc: x => String(x), _ovIsAdmin: () => false,
  setTimeout: (fn, ms) => { const t = { fn, ms }; timers.push(t); return t; }, clearTimeout: t => { if (t) t.dead = true; }, AbortController: class { constructor() { this.signal = {}; } abort() {} },
  fetch: (url) => { calls.push(url); const f = script.shift(); return f ? f(url) : Promise.reject(new Error('no script')); }, DEPT_LIST: [] };
vm.createContext(ctx);
vm.runInContext('var _ov = { data: null, key: "", busy: false, dept: "", team: "", q: "", mem: {}, landed: false }; function _ovRender() { __rendered(_ov.data); }', ctx);
ctx.__rendered = d => rendered.push(d);
['_ovLoad', '_ovApplyFresh_', '_ovBgRefresh_', '_ovErrorHtml_'].forEach(n => vm.runInContext(grab(n), ctx));
const resp = (obj) => Promise.resolve({ json: () => Promise.resolve(obj) });
const D = (o) => Object.assign({ ok: true, from: '2026-11-01', to: '2026-11-30', days: 30, people: [] }, o);
const flush = () => new Promise(r => setImmediate(r));
(async () => {
  // 1) May chu tra NGAY ban cu -> hien ngay + tu keo so moi nen
  script = [() => resp(D({ stale: true, staleAgeMin: 20, v: 'cu' })), () => resp(D({ v: 'moi' }))];
  await vm.runInContext('_ovLoad(false)', ctx); await flush(); await flush();
  ok(rendered.length >= 1 && rendered[0].v === 'cu' && rendered[0].stale === true, 'hien NGAY ban cu (stale) truoc khi co so moi');
  ok(calls.length === 2 && /refresh=1/.test(calls[1]) && !/refresh=1/.test(calls[0]), 'tu goi refresh=1 chay nen sau khi hien ban cu');
  ok(rendered[rendered.length - 1].v === 'moi' && !bodyHtml.includes('Chưa tải được'), 'so moi ve -> ve lai bang so moi, khong co thong bao loi');
  ok(vm.runInContext('_ov.mem["2026-11-01|2026-11-30"].t', ctx) > Date.now() - 5000, 'ban moi luu tam day du 5 phut');
  // 2) Lan cap nhat nen bi cat (524/mat mang): im lang, hoi lai sau ~70 giay, ra so moi
  rendered = []; calls = []; timers.length = 0; vm.runInContext('_ov.mem = {}; _ov.data = null; _ov.key = ""; _ov.bg = false;', ctx);
  script = [() => resp(D({ stale: true, staleAgeMin: 3, v: 'cu2' })), () => Promise.reject(new Error('524')), () => resp(D({ v: 'moi2' }))];
  await vm.runInContext('_ovLoad(false)', ctx); await flush(); await flush();
  const t70 = timers.filter(t => t.ms === 70000 && !t.dead)[0];
  ok(!!t70 && rendered.length === 1 && !/Chưa tải được/.test(bodyHtml) && toasts.length === 0, 'cap nhat nen bi cat: KHONG bao loi, KHONG xoa so dang hien, doi 70 s hoi lai');
  t70.fn(); await flush(); await flush(); await flush();
  ok(calls.length === 3 && !/refresh=1/.test(calls[2]) && rendered[rendered.length - 1].v === 'moi2', 'sau 70 s hoi lai (khong refresh) -> may chu da luu cache -> so moi hien');
  // 3) Nguoi dung bam Thu lai (refresh) khi dang co so cu, may chu cat 100 s: giu so cu + thong bao nhe, tu thu lai
  rendered = []; calls = []; timers.length = 0; toasts = [];
  vm.runInContext('_ov.data = { ok: true, v: "dang-hien" }; _ov.key = "2026-11-01|2026-11-30"; _ov.busy = false; _ov.bg = false;', ctx);
  script = [() => Promise.reject(new Error('524'))];
  await vm.runInContext('_ovLoad(true)', ctx); await flush();
  ok(!/Chưa tải được/.test(bodyHtml) && toasts.length === 1 && vm.runInContext('_ov.data.v', ctx) === 'dang-hien' && timers.some(t => t.ms === 70000), 'bam Thu lai bi cat: giu so dang hien + thong bao nhe + tu thu lai sau 70 s (khong hien khung loi)');
  // 4) Chua co gi tren man hinh ma loi: van hien khung loi + nut Thu lai nhu cu
  bodyHtml = ''; vm.runInContext('_ov.mem = {}; _ov.data = null; _ov.key = ""; _ov.busy = false;', ctx); toasts = []; script = [() => Promise.reject(new Error('mat mang'))];
  await vm.runInContext('_ovLoad(false)', ctx); await flush();
  ok(/Chưa tải được số liệu/.test(bodyHtml) && /Thử lại/.test(bodyHtml), 'chua co so nao + loi: van hien khung loi co nut Thu lai (nhu cu)');
  // 5) Tra thang ban moi (khong stale): khong goi them lan nao
  rendered = []; calls = []; vm.runInContext('_ov.mem = {}; _ov.data = null; _ov.key = ""; _ov.bg = false;', ctx);
  script = [() => resp(D({ cached: true, v: 'nong' }))]; await vm.runInContext('_ovLoad(false)', ctx); await flush();
  ok(calls.length === 1 && rendered[0].v === 'nong', 'ban moi con han: 1 lan goi duy nhat, khong chay nen');
  console.log(bad ? bad + ' LOI' : 'DAT'); process.exit(bad ? 1 : 0);
})();
