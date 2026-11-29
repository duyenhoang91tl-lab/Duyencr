#!/usr/bin/env node
// Test (jsdom): GỘP getSetting đồng thời → 1 lần getSettings, mỗi nơi gọi vẫn nhận đúng {value}; lỗi → gọi riêng như cũ; không gộp khi 1 khóa/AbortSignal/POST/khác action.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: chua cai jsdom'); process.exit(0); }
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'js', '59-conn-diag.js'), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
const WORKER = 'https://cache.test';
const VALS = { khStatusTree: '{"a":1}', goldUnitAmount: '1000', customFields: null, hiddenSales: '["x"]' };
function boot(mode) {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'http://localhost/' });
  const w = dom.window, calls = [];
  w.eval("var gsUrl='" + WORKER + "'; var allCustomers=[]; var customerMap={};");
  w.Response = class { constructor(b, i) { this._b = b; this.status = (i && i.status) || 200; this.ok = this.status < 300; this.headers = { get: () => '' }; } json() { return Promise.resolve(JSON.parse(this._b)); } text() { return Promise.resolve(this._b); } clone() { return this; } };
  const mk = (st, body) => ({ ok: st < 300, status: st, headers: { get: () => '' }, json: async () => body, text: async () => JSON.stringify(body), clone() { return this; } });
  w.fetch = async (url, o) => {
    calls.push(url);
    const q = new URL(url).searchParams, act = q.get('action');
    if (act === 'getSettings') {
      if (mode === 'batch500') return mk(500, { error: 'x' });
      if (mode === 'batchBad') return mk(200, { nope: 1 });
      const out = {}; q.get('keys').split(',').forEach(k => { if (k !== 'apiKey') out[k] = k in VALS ? VALS[k] : null; }); return mk(200, { values: out });
    }
    if (act === 'getSetting') return mk(200, { value: VALS[q.get('key')] === undefined ? null : VALS[q.get('key')] });
    return mk(200, {});
  };
  w.eval(code);
  return { w, calls };
}
const val = async p => (await (await p).json()).value;
(async () => {
  let t = boot('ok');
  let v = await Promise.all(['khStatusTree', 'goldUnitAmount', 'customFields'].map(k => val(t.w.fetch(WORKER + '?action=getSetting&key=' + k, { redirect: 'follow' }))));
  ok(t.calls.length === 1 && /action=getSettings&keys=khStatusTree,goldUnitAmount,customFields/.test(t.calls[0]), '3 getSetting cung luc -> 1 lan getSettings: ' + t.calls.join(' | '));
  ok(v[0] === '{"a":1}' && v[1] === '1000' && v[2] === null, 'moi noi goi nhan dung {value} (ke ca null)');
  t = boot('ok'); v = await Promise.all([val(t.w.fetch(WORKER + '?action=getSetting&key=goldUnitAmount')), val(t.w.fetch(WORKER + '?action=getSetting&key=apiKey'))]);
  ok(t.calls.length === 1 && v[0] === '1000' && v[1] === null, 'khoa nhay cam (apiKey) khong co trong values -> {value:null} nhu getSetting');
  t = boot('ok'); v = await val(t.w.fetch(WORKER + '?action=getSetting&key=goldUnitAmount'));
  ok(t.calls.length === 1 && /action=getSetting&key=goldUnitAmount/.test(t.calls[0]) && v === '1000', 'chi 1 khoa -> goi getSetting thuong (khong doi hanh vi)');
  t = boot('ok'); await Promise.all([t.w.fetch(WORKER + '?action=getSetting&key=a1'), t.w.fetch(WORKER + '?action=getSetting&key=a1')]);
  ok(t.calls.length === 1 && /action=getSetting&key=a1/.test(t.calls[0]), 'cung 1 khoa goi 2 lan -> khong thanh getSettings; single-flight gop thanh 1 lan getSetting');
  t = boot('batch500'); v = await Promise.all(['khStatusTree', 'goldUnitAmount'].map(k => val(t.w.fetch(WORKER + '?action=getSetting&key=' + k))));
  ok(t.calls.length === 3 && v[0] === '{"a":1}' && v[1] === '1000', 'getSettings loi 500 -> moi noi goi lai RIENG, van dung ket qua');
  t = boot('batchBad'); v = await Promise.all(['khStatusTree', 'goldUnitAmount'].map(k => val(t.w.fetch(WORKER + '?action=getSetting&key=' + k))));
  ok(t.calls.length === 3 && v[1] === '1000', 'getSettings tra JSON la -> goi lai RIENG');
  t = boot('ok'); await Promise.all([t.w.fetch(WORKER + '?action=getSetting&key=a', { signal: new t.w.AbortController().signal }), t.w.fetch(WORKER + '?action=getSetting&key=b', { signal: new t.w.AbortController().signal })]);
  ok(t.calls.length === 2 && t.calls.every(u => /action=getSetting&/.test(u)), 'co AbortSignal -> KHONG gop');
  t = boot('ok'); await Promise.all([t.w.fetch(WORKER, { method: 'POST', body: '{"action":"setSetting"}' }), t.w.fetch(WORKER + '?action=getSetting&key=a')]);
  ok(t.calls.length === 2, 'POST setSetting khong bi dong vao hang cho gop');
  t = boot('ok'); await Promise.all([t.w.fetch(WORKER + '?action=getSetting&key=a&token=T1'), t.w.fetch(WORKER + '?action=getSetting&key=b&token=T2')]);
  ok(t.calls.length === 2, 'tham so khac nhau (token khac) -> khong gop (khong tron nguoi dung)');
  t = boot('ok'); await Promise.all([t.w.fetch(WORKER + '?action=getSetting&key=a&token=T1'), t.w.fetch(WORKER + '?action=getSetting&key=b&token=T1')]);
  ok(t.calls.length === 1 && /&token=T1/.test(t.calls[0]) && /action=getSettings/.test(t.calls[0]), 'cung token -> gop va giu nguyen token');
  t = boot('ok'); const r = await t.w.fetch(WORKER + '?action=orders'); ok(t.calls.length === 1 && r.status === 200, 'action khac khong bi anh huong');
  console.log(fails ? '\n' + fails + ' LOI' : '\nALL SETTING-BATCH TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
