#!/usr/bin/env node
// Test LOC NGUON DON theo don POS (js/88 parse + js/90 gop nguon + js/05 chip). Chay: node tools/test-pos-source-filter.js
// VI DU THAT (Duyen 01/12/2026): loc nang cao "Nguon don = quay Hao Nam" + ngay 18/11 chi ra 4 khach, doi soat POS co 82 khach (thieu 80).
// NGUYEN NHAN GOC: c.sources chi gom nguon don BASE; khach POS-only (vd C THOM 0979698511) co sources rong, don POS khong mang nguon.
const fs = require('fs'), vm = require('vm'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
const Q = 'Quầy Hào Nam';
// ── js/88: parse donDaily-v2 (7 cot) va ban cu (6 cot)
const c88 = { console, Set, Date, Promise, Math, isFinite, parseInt, String, Array, Object, Number, JSON, window: undefined };
c88.globalThis = c88; vm.createContext(c88); vm.runInContext(rd('js/88-pos-orders.js'), c88);
let p = c88.posOrdersParse_({ rows: [['0979698511', '2026-11-18', 'C THƠM', ['a'], 10497000, [['a', 10497000]], ' ' + Q + ' '], ['0900000001', '2026-11-18', 'x', [], 1, [] ]] });
ok(p.byPhone['0979698511'][0].src === Q, 'parse: r[6] -> src (cat khoang trang)');
ok(p.byPhone['0900000001'][0].src === '', 'parse: ban cu 6 cot -> src rong (khong vo)');
// ── js/90
const mk = (ph, name, sources, ym) => ({ phone: ph, name, orders: ym.map(() => ({ cs: '' })), ymList: ym.map(d => ({ ds: d, yr: 2026, mo: 11, hr: 9 })), csSet: new Set(), sources: sources.slice() });
const A = mk('0869389968', 'van anh', [Q], ['2026-11-18']);                 // co don Base nguon Quay -> luon khop
const B = mk('0979698511', 'C THOM', [], []);                                // POS-only: sources rong
const C = mk('0900000003', 'Khach Base nguon khac', ['Pancake'], ['2026-11-18']);   // Base nguon khac + don POS quay 18/11 -> phai khop
const D = mk('0900000004', 'Khach quay cu', [], []);                         // don POS quay 01/10 (ngoai khoang) -> KHONG khop khi loc ngay 18/11
const E = mk('0900000005', 'Khach POS Pancake', [], []);                     // don POS nguon Pancake -> KHONG khop quay
const all = [A, B, C, D, E];
const by = {
  [B.phone]: [{ ds: '2026-11-18', name: 'C THOM', sales: [], rev: 1, shares: [], src: Q }],
  [C.phone]: [{ ds: '2026-11-18', name: 'x', sales: [], rev: 1, shares: [], src: Q }],
  [D.phone]: [{ ds: '2026-10-01', name: 'x', sales: [], rev: 1, shares: [], src: Q }],
  [E.phone]: [{ ds: '2026-11-18', name: 'x', sales: [], rev: 1, shares: [], src: 'Pancake' }] };
function boot(dom, adv) {
  const ctx = { console, Set, Date, Promise, Math, isFinite, parseInt, String, Array, Object,
    document: { getElementById: id => (id in dom ? { value: dom[id] } : null) }, allCustomers: all, careLeads: {}, advFilters: { sources: new Set(adv) },
    posOrders: { loadedAt: 1, from: '2026-08-20', to: '2026-12-01', days: 90 }, posOrdersByPhone: by,
    posOrdersEnsureDays_: () => Promise.resolve(false), posOrdersOnChange_: () => {} };
  ctx.globalThis = ctx; ctx.result = null; vm.createContext(ctx);
  // applyFilters "goc" mo phong 2 phep kiem cua js/02: ngay doc ymList, nguon doc c.sources (y het dong 786 cua js/02)
  vm.runInContext(`function applyFilters(){ var f=document.getElementById('ymf-date-from'), t=document.getElementById('ymf-date-to'); var from=f&&f.value||'', to=t&&t.value||'';
    result = allCustomers.filter(function(c){ if(from||to){ if(!c.ymList.some(function(o){ return o.ds && !(from&&o.ds<from) && !(to&&o.ds>to); })) return false; }
      if (advFilters.sources.size>0 && ![...advFilters.sources].some(function(src){ return c.sources.includes(src); })) return false; return true; }).map(function(c){return c.name;}); }`, ctx);
  vm.runInContext(rd('js/90-pos-filter.js'), ctx);
  return ctx;
}
const run = c => { vm.runInContext('applyFilters()', c); return c.result; };
let c = boot({ 'ymf-date-from': '2026-11-18', 'ymf-date-to': '2026-11-18' }, [Q]); let r = run(c);
ok(r.indexOf('van anh') >= 0, 'khach co nguon Base = Quay + ngay 18/11 -> khop (nhu truoc)');
ok(r.indexOf('C THOM') >= 0, 'khach POS-only (C THOM) co don POS quay 18/11 -> KHOP (truoc: mat)');
ok(r.indexOf('Khach Base nguon khac') >= 0, 'khach Base Pancake nhung co don POS quay 18/11 -> khop');
ok(r.indexOf('Khach quay cu') < 0, 'don POS quay 01/10 (ngoai khoang 18/11) -> khong khop');
ok(r.indexOf('Khach POS Pancake') < 0, 'don POS nguon Pancake -> khong khop nguon Quay');
ok(B.sources.length === 0 && C.sources.join() === 'Pancake' && A.sources.join() === Q, 'tra nguyen c.sources sau khi loc');
c = boot({}, [Q]); r = run(c);
ok(r.indexOf('Khach quay cu') >= 0 && r.indexOf('C THOM') >= 0 && r.indexOf('Khach POS Pancake') < 0, 'khong loc ngay: moi don POS quay (ke ca cu) khop; nguon khac khong');
c = boot({ 'ymf-date-from': '2026-11-18', 'ymf-date-to': '2026-11-18' }, []); r = run(c);
ok(r.length === 4 && r.indexOf('Khach quay cu') < 0, 'khong chon nguon: chi loc ngay (4 khach co don 18/11) — khong doi hanh vi');
ok(JSON.stringify(vm.runInContext('posSourcesAll_()', c).sort()) === JSON.stringify([Q, 'Pancake'].sort()), 'posSourcesAll_ = tap nguon POS (cho chip)');
// ── js/05: chip dung posSourcesAll_
ok(/posSourcesAll_\(\)/.test(rd('js/05-fn-saveeditphone.js')) && (rd('js/05-fn-saveeditphone.js').match(/posSourcesAll_/g) || []).length >= 4, 'js/05: chip Loc nang cao + loc cot Nguon deu gop nguon POS');
console.log(fails ? '\n' + fails + ' FAIL' : '\nTAT CA QUA'); process.exit(fails ? 1 : 0);
