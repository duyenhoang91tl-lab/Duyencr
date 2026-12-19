#!/usr/bin/env node
// Test (jsdom): lenh phu luc mo app (getKnowledge, chatPoll...) CHO toi khi html.ev-boot go; customers/users/POST/_noFb khong bi hoan; toi da 12 s; ome_boot_defer=0 tat.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: chua cai jsdom'); process.exit(0); }
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'js', '59-conn-diag.js'), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
const W = 'https://cache.test';
function boot(boot, ls) {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', url: 'http://localhost/' });
  const w = dom.window, calls = [];
  if (boot) w.document.documentElement.classList.add('ev-boot');
  if (ls) w.localStorage.setItem('ome_boot_defer', '0');
  w.eval("var gsUrl='" + W + "'; var allCustomers=[]; var customerMap={};");
  w.Response = class { constructor(b, i) { this.status = 200; this.ok = true; this.headers = { get: () => '' }; } };
  const mk = () => ({ ok: true, status: 200, headers: { get: () => '' }, json: async () => ({}), text: async () => '{}', clone() { return this; } });
  w.fetch = async (url) => { calls.push(new URL(url).searchParams.get('action')); return mk(); };
  w.eval(code);
  return { w, calls };
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  let t = boot(true);
  t.w.fetch(W + '?action=getKnowledge'); t.w.fetch(W + '?action=chatPoll'); t.w.fetch(W + '?action=customers'); t.w.fetch(W + '?action=users');
  t.w.fetch(W, { method: 'POST', body: '{"action":"todayTasks"}' }); t.w.fetch(W + '?action=todayTasks', { _noFb: true });
  await sleep(50);
  ok(t.calls.indexOf('customers') >= 0 && t.calls.indexOf('users') >= 0, 'customers/users di ngay');
  ok(t.calls.indexOf('getKnowledge') < 0 && t.calls.indexOf('chatPoll') < 0, 'getKnowledge/chatPoll CHO khi ev-boot con');
  ok(t.calls.filter(a => a === 'todayTasks').length === 2 || t.calls.filter(a => a === null || a === 'todayTasks').length >= 2, 'POST va _noFb khong bi hoan');
  t.w.document.documentElement.classList.remove('ev-boot');
  await sleep(600);
  ok(t.calls.indexOf('getKnowledge') >= 0 && t.calls.indexOf('chatPoll') >= 0, 'go ev-boot -> cac lenh cho duoc gui');
  const n = t.calls.length; await t.w.fetch(W + '?action=notifications'); ok(t.calls.length === n + 1, 'sau khi mo cong: gui ngay');
  t = boot(false); await t.w.fetch(W + '?action=getKnowledge'); ok(t.calls.indexOf('getKnowledge') >= 0, 'khong co ev-boot -> khong hoan');
  t = boot(true, true); t.w.fetch(W + '?action=getKnowledge'); await sleep(30); ok(t.calls.indexOf('getKnowledge') >= 0, 'ome_boot_defer=0 tat tinh nang');
  console.log(fails ? 'FAILED ' + fails : 'ALL BOOT-DEFER TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
