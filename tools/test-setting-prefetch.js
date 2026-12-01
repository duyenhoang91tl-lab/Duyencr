#!/usr/bin/env node
// Test (jsdom): NẠP TRƯỚC CÀI ĐẶT TĨNH (js/59): lần đọc đầu → 1 lệnh getSettings ~30 khóa; các lần sau trả từ bộ nhớ 60 s; khóa trạng thái KHÔNG bị cache; ghi cài đặt xóa bộ nhớ; lỗi → đường cũ.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: chua cai jsdom'); process.exit(0); }
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'js', '59-conn-diag.js'), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
const WORKER = 'https://cache.test';
const VALS = { khStatusTree: '{"a":1}', goldUnitAmount: '1000', customFields: null, fuStart: '8', fuSources: 'x', fuOffDays: '0', autoAssignState: 'RUNNING', chotOrders_: 'U1' };
function boot(mode) {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'http://localhost/' });
  const w = dom.window, calls = [];
  w.eval("var gsUrl='" + WORKER + "'; var allCustomers=[]; var customerMap={}; var __n=1000000; Date.now=function(){return __n;};");
  w.Response = class { constructor(b, i) { this._b = b; this.status = (i && i.status) || 200; this.ok = this.status < 300; this.headers = { get: () => '' }; } json() { return Promise.resolve(JSON.parse(this._b)); } text() { return Promise.resolve(this._b); } clone() { return this; } };
  const mk = (st, body) => ({ ok: st < 300, status: st, headers: { get: () => '' }, json: async () => body, text: async () => JSON.stringify(body), clone() { return this; } });
  w.fetch = async (url, o) => {
    calls.push({ url, o });
    const q = new URL(url).searchParams, act = q.get('action');
    if (act === 'getSettings') {
      if (mode === 'pf500' && q.get('keys').split(',').length > 20) return mk(500, { error: 'x' });
      const out = {}; q.get('keys').split(',').forEach(k => { out[k] = k in VALS ? VALS[k] : null; }); return mk(200, { values: out });
    }
    if (act === 'getSetting') return mk(200, { value: VALS[q.get('key')] === undefined ? null : VALS[q.get('key')] });
    return mk(200, { ok: true });
  };
  w.eval(code);
  return { w, calls, adv: ms => w.eval('__n+=' + ms) };
}
const val = async p => (await (await p).json()).value;
(async () => {
  let t = boot('ok');
  let v = await val(t.w.fetch(WORKER + '?action=getSetting&key=khStatusTree'));
  ok(t.calls.length === 1 && /action=getSettings&keys=khStatusTree,closeRateThresholds,/.test(t.calls[0].url) && t.calls[0].url.split('keys=')[1].split('&')[0].split(',').length <= 30 && v === '{"a":1}', 'doc khoa dau tien -> 1 lenh getSettings nap truoc (<=30 khoa), nhan dung gia tri');
  v = await val(t.w.fetch(WORKER + '?action=getSetting&key=goldUnitAmount'));
  ok(t.calls.length === 1 && v === '1000', 'khoa tinh khac: tra tu bo nho, KHONG goi mang');
  v = await val(t.w.fetch(WORKER + '?action=getSetting&key=customFields'));
  ok(t.calls.length === 1 && v === null, 'gia tri null duoc nho dung (khong goi lai)');
  const m = await (await t.w.fetch(WORKER + '?action=getSettings&keys=fuStart,fuSources,fuOffDays')).json();
  ok(t.calls.length === 1 && m.values.fuStart === '8' && m.values.fuSources === 'x' && m.values.fuOffDays === '0', 'getSettings nhieu khoa tinh: tra tu bo nho dung {values}');
  // khoa trang thai KHONG cache
  v = await val(t.w.fetch(WORKER + '?action=getSetting&key=autoAssignState')); const c1 = t.calls.length;
  v = await val(t.w.fetch(WORKER + '?action=getSetting&key=autoAssignState'));
  ok(v === 'RUNNING' && t.calls.length === c1 + 1 && /action=getSetting&key=autoAssignState/.test(t.calls[t.calls.length - 1].url), 'khoa trang thai (autoAssignState) KHONG nam trong nhom nap truoc: moi lan goi that');
  const c2 = t.calls.length; await t.w.fetch(WORKER + '?action=getSettings&keys=fuStart,autoAssignState');
  ok(t.calls.length === c2 + 1, 'getSettings tron khoa tinh + khoa trang thai -> di mang that');
  // het han 60 s -> nap lai
  t.adv(61000); const c3 = t.calls.length; v = await val(t.w.fetch(WORKER + '?action=getSetting&key=khStatusTree'));
  ok(t.calls.length === c3 + 1 && /keys=khStatusTree,/.test(t.calls[t.calls.length - 1].url), 'qua 60 s: nap truoc lai');
  // ghi cai dat -> xoa bo nho
  await t.w.fetch(WORKER, { method: 'POST', body: JSON.stringify({ action: 'setSetting', key: 'goldUnitAmount', value: '2000' }) });
  const c4 = t.calls.length; v = await val(t.w.fetch(WORKER + '?action=getSetting&key=goldUnitAmount'));
  ok(t.calls.length === c4 + 1 && /action=getSettings&keys=/.test(t.calls[t.calls.length - 1].url), 'POST setSetting xoa bo nho: lan doc sau nap lai (khong tra gia tri cu)');
  // 12 lan doc cung luc -> 1 lenh
  t = boot('ok'); const ks = ['khStatusTree', 'closeRateThresholds', 'goldUnitAmount', 'customFields', 'individualRates', 'saleChannels', 'channelCommissionRates', 'bonusPrograms', 'nickZaloList', 'hiddenChannels', 'hiddenSales', 'fieldLabelCS'];
  await Promise.all(ks.map(k => t.w.fetch(WORKER + '?action=getSetting&key=' + k)));
  ok(t.calls.length === 1, '12 lan doc cung luc -> dung 1 lenh Apps Script: ' + t.calls.length);
  // nap truoc loi -> duong cu
  t = boot('pf500'); v = await val(t.w.fetch(WORKER + '?action=getSetting&key=goldUnitAmount'));
  ok(v === '1000' && t.calls.length === 2 && /action=getSetting&key=goldUnitAmount/.test(t.calls[1].url), 'nap truoc loi 500 -> goi rieng nhu cu, van dung ket qua');
  // khac token: nap truoc dung token cua lan goi dau
  t = boot('ok'); await t.w.fetch(WORKER + '?action=getSetting&key=goldUnitAmount&token=T1');
  ok(/&token=T1$/.test(t.calls[0].url), 'nap truoc giu nguyen token cua nguoi goi');
  // khong co Response -> khong nap truoc (moi truong cu)
  t = boot('ok'); t.w.Response = undefined; await t.w.fetch(WORKER + '?action=getSetting&key=goldUnitAmount');
  ok(t.calls.length === 1 && /action=getSetting&key=goldUnitAmount/.test(t.calls[0].url), 'khong co Response -> khong nap truoc, goi nhu cu');
  console.log(fails ? '\n' + fails + ' LOI' : '\nALL SETTING-PREFETCH TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
