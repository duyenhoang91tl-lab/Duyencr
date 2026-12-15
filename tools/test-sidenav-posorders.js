#!/usr/bin/env node
// Test muc menu chinh "Don POS" (js/29): header ngang hang nhom, bam = mo thang, chi admin, tab that bi an, quay lai duoc.
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '29-sidenav.js'), 'utf8');
function run(admin) {
  const dom = new JSDOM('<body><header></header><div id="data-view"><div class="tabs"><div class="tab" data-bar-id="tab-kh">KH</div><div class="tab active" data-bar-id="posorders">Đơn POS</div></div></div></body>', { runScripts: 'outside-only', url: 'http://localhost/' });
  const w = dom.window; w.eval('var _authAccount={role:"' + (admin ? 'admin' : 'sale') + '"};var currentUser={role:"' + (admin ? 'admin' : 'sale') + '"};var gsUrl="";var __opened=[];function polOpen_(){__opened.push(1)}');
  w.matchMedia = () => ({ matches: false });
  w.eval(SRC); w.document.dispatchEvent(new w.Event('DOMContentLoaded')); return w;
}
for (const admin of [true, false]) {
  const w = run(admin), d = w.document;
  w._snLayout && w._snLayout();
  const h = d.querySelector('.sn-gh[data-k="pos"]'), kh = d.querySelector('.sn-gh[data-k="kh"]');
  if (admin) {
    ok(h && h.style.display !== 'none' && /Đơn POS/.test(h.textContent) && !h.querySelector('.sn-car'), 'admin: co muc "Đơn POS" o menu chinh, khong dau +/-');
    ok(parseInt(h.style.order) < parseInt(kh.style.order), 'nam truoc nhom Ho so');
    h.click(); ok(w.__opened.length === 1, 'bam tieu de -> mo thang man hinh');
    const tab = d.querySelector('.tab[data-bar-id="posorders"]');
    ok(tab.classList.contains('sn-hide') && tab.classList.contains('sn-direct'), 'tab that an khoi menu, danh dau direct');
    ok(h.style.boxShadow !== '', 'dang o man nay -> sang thanh ben trai');
  } else ok(!h || h.style.display === 'none', 'khong phai admin: muc bi an');
  ok(!d.querySelector('.sn-act[data-act="posorders"]:not(.sn-hide)'), 'muc con tac vu luon an');
}
console.log(fails ? fails + ' FAIL' : 'ALL SIDENAV-POSORDERS TESTS PASSED'); process.exit(fails ? 1 : 0);
