#!/usr/bin/env node
// Test (jsdom): GET doc-du-lieu qua Worker gap 502/404/loi mang -> tu goi lai THANG Apps Script; POST/action ghi KHONG thu lai; Worker tot thi khong dong.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: chua cai jsdom'); process.exit(0); }
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'js', '59-conn-diag.js'), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
const WORKER = 'https://cache.test', DIRECT = 'https://script.google.test/exec';
function boot(net) {
  const dom = new JSDOM('<!doctype html><body><div id="data-view"></div></body>', { runScripts: 'outside-only', url: 'http://localhost/' });
  const w = dom.window, calls = [];
  w.eval("var gsUrl='" + WORKER + "'; var WORKER_URL='" + WORKER + "'; var GAS_URL_DIRECT='" + DIRECT + "'; var allCustomers=[]; var customerMap={};");
  w.toast = (m) => { (w.__t = w.__t || []).push(m); };
  w.fetch = async (url) => { calls.push(url); const r = net(url); if (r === 'abort') throw new Error('net::ERR'); return { ok: r === 200, status: r, headers: { get: () => '' }, text: async () => '{}' }; };
  try { w.eval(code); } catch (e) { /* phan giao dien cua file co the thieu hamtro: bo qua */ }
  return { w, calls };
}
(async () => {
  let t = boot(u => u.indexOf(WORKER) === 0 ? 502 : 200);
  let r = await t.w.fetch(WORKER + '?action=orders&src=web');
  ok(r.status === 200 && t.calls[1] === DIRECT + '?action=orders&src=web', 'Worker 502 -> goi lai THANG Apps Script, nhan 200');
  ok(t.w.eval('gsUrl') === DIRECT && (t.w.__t || []).length === 1, 'doi sang Apps Script cho ca phien + bao 1 lan');
  ok(t.w.eval('_wkLastFb') && t.w.eval('_wkLastFb.act') === 'orders' && t.w.eval('_wkLastFb.why') === 'HTTP 502', 'ghi LY DO bo Worker: action + HTTP 502');
  ok(/Worker từng bị bỏ lúc \d\d:\d\d:\d\d: action=orders · HTTP 502/.test(t.w.eval('_cdState()')), 'Chan doan hien dong "Worker tung bi bo" kem ly do');
  // ── THU LAI WORKER SAU 90 s ──
  t = boot(u => u.indexOf(WORKER) === 0 ? 502 : 200); let _now = Date.now();
  t.w.eval('var __n=' + _now + '; Date.now=function(){return __n;}');
  await t.w.fetch(WORKER + '?action=orders');   // lui ve Apps Script
  ok(t.w.eval('gsUrl') === DIRECT, 'sau 502: dang goi thang Apps Script');
  t.w.eval('__n+=60000'); await t.w.fetch(DIRECT + '?action=donPhones&token=X');
  ok(t.w.eval('gsUrl') === DIRECT, 'moi 60 s: CHUA quay lai Worker');
  t.w.eval('__n+=40000'); await t.w.fetch(DIRECT + '?action=donPhones&token=Y');
  ok(t.w.eval('gsUrl') === WORKER && t.w.eval('_wkFellBack') === false, 'qua 90 s: request ke tiep tu quay ve Worker');
  await t.w.fetch(WORKER + '?action=orders&z=1');   // Worker van loi -> lui lai, khong bao toast lan 2
  ok(t.w.eval('gsUrl') === DIRECT && (t.w.__t || []).length === 1, 'Worker van loi: lui lai nhung chi bao toast 1 lan');
  t = boot(u => u.indexOf(WORKER) === 0 ? 404 : 200);
  r = await t.w.fetch(WORKER + '?action=donPhones&token=X'); ok(r.status === 200, 'Worker 404 -> thu lai thang, 200');
  t = boot(u => u.indexOf(WORKER) === 0 ? 'abort' : 200);
  r = await t.w.fetch(WORKER + '?action=customers'); ok(r.status === 200, 'loi mang Worker -> thu lai thang, 200');
  ok(t.w.eval('_wkLastFb.act') === 'customers' && t.w.eval('_wkLastFb.why') === 'lỗi mạng' && /net::ERR/.test(t.w.eval('_wkLastFb.body')), 'loi mang: ghi ly do + noi dung loi');
  t = boot(() => 502);
  r = await t.w.fetch(WORKER + '?action=orders'); ok(r.status === 502 && t.w.eval('gsUrl') === WORKER, 'ca hai deu loi -> tra loi goc va giu Worker (khong ket o Apps Script)');
  t = boot(() => 502);
  await t.w.fetch(WORKER + '?action=saveSingle'); ok(t.calls.length === 1, 'action ghi (saveSingle) KHONG thu lai');
  t = boot(() => 502);
  await t.w.fetch(WORKER, { method: 'POST', body: '{}' }); ok(t.calls.length === 1, 'POST KHONG thu lai');
  t = boot(() => 200);
  await t.w.fetch(WORKER + '?action=orders'); ok(t.calls.length === 1 && t.w.eval('gsUrl') === WORKER, 'Worker tot -> khong dong gi');
  t = boot(() => 200);
  await Promise.all([t.w.fetch(WORKER + '?action=donPhones&token=X'), t.w.fetch(WORKER + '?action=donPhones&token=X')]); await t.w.fetch(WORKER + '?action=count');
  const tl = t.w.eval('_cdState()');
  ok(/Dòng thời gian mở app/.test(tl) && /\+\d+\.\ds → \+\d+\.\ds  donPhones · 200/.test(tl) && /donPhones · 200 \[gộp với lời gọi trùng\]/.test(tl) && /count · 200/.test(tl), 'Chan doan co dong thoi gian mo app (bat dau/ket thuc, danh dau goi gop)');
  // ── GỘP LỜI GỌI TRÙNG (single-flight) ──
  t = boot(() => 200);
  let [d1, d2] = await Promise.all([t.w.fetch(WORKER + '?action=donPhones&token=X'), t.w.fetch(WORKER + '?action=donPhones&token=X')]);
  ok(t.calls.length === 1 && d1.status === 200 && d2.status === 200, 'hai GET giong het cung luc -> chi 1 lan goi mang, ca hai nhan 200');
  t = boot(() => 200);
  await Promise.all([t.w.fetch(WORKER + '?action=getSetting&key=a'), t.w.fetch(WORKER + '?action=getSetting&key=b')]);
  ok(t.calls.length === 2, 'URL khac nhau (key khac) -> KHONG gop');
  t = boot(() => 200);
  await t.w.fetch(WORKER + '?action=donPhones&token=X'); await t.w.fetch(WORKER + '?action=donPhones&token=X');
  ok(t.calls.length === 2, 'tuan tu (khong cung luc) -> goi lai binh thuong, khong cache o day');
  t = boot(() => 200);
  await Promise.all([t.w.fetch(WORKER, { method: 'POST', body: '{"action":"x"}' }), t.w.fetch(WORKER, { method: 'POST', body: '{"action":"x"}' })]);
  ok(t.calls.length === 2, 'POST KHONG gop');
  t = boot(() => 200);
  await Promise.all([t.w.fetch(WORKER + '?action=saveSingle&p=1'), t.w.fetch(WORKER + '?action=saveSingle&p=1')]);
  ok(t.calls.length === 2, 'action ghi KHONG gop');
  t = boot(() => 200);
  await Promise.all([t.w.fetch(WORKER + '?action=orders', { signal: new t.w.AbortController().signal }), t.w.fetch(WORKER + '?action=orders', { signal: new t.w.AbortController().signal })]);
  ok(t.calls.length === 2, 'co AbortSignal KHONG gop (1 ben huy se lam hong ben kia)');
  t = boot(u => u.indexOf(WORKER) === 0 ? 502 : 200);
  [d1, d2] = await Promise.all([t.w.fetch(WORKER + '?action=orders&src=web'), t.w.fetch(WORKER + '?action=orders&src=web')]);
  ok(t.calls.length === 2 && d1.status === 200 && d2.status === 200, 'Worker 502 + 2 GET trung: chi 1 lan Worker + 1 lan Apps Script (khong 4 lan)');
  t = boot(u => 'abort');
  const rj = await Promise.allSettled([t.w.fetch(WORKER + '?action=customers'), t.w.fetch(WORKER + '?action=customers')]);
  ok(t.calls.length === 2 && rj.every(x => x.status === 'rejected'), 'loi that: ca hai cung nhan loi, khong ket treo');
  process.exit(fails ? 1 : 0);
})();
