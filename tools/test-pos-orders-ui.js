#!/usr/bin/env node
// Test js/110-pos-orders.js (man "Don POS truc tiep"). Chay: node tools/test-pos-orders-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '110-pos-orders.js'), 'utf8');
const ORDER = { id: 'M49578', created: '02/12/2026 01:30', status: 3, statusText: 'Đã nhận', name: '<img src=x>', phone: '0901234567', due: 2290000, cod: 2290000, total: 2540000, discount: 250000, ship: 40000, items: [{ name: 'Vòng', qty: 2, price: 1270000 }], tags: ['thuongBT'], note: '"><script>' };
(async () => {
  const calls = [], els = {};
  let reply = { ok: true, page: 1, totalPages: 3, total: 61, orders: [ORDER] };
  const ctx = { console, JSON, Math, Object, Array, String, Number, Promise, gsUrl: 'https://gas', localStorage: { getItem: () => 'TOK' }, _EXTRA_TABS: {}, _authAccount: null, _bootstrapAdmin: false,
    document: { getElementById: id => els[id] || null }, fetch: async (u, o) => { calls.push(JSON.parse(o.body)); return { json: async () => reply }; } };
  ctx.registerExtraTab = (id, label) => { ctx._EXTRA_TABS[id] = { label }; };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  let went = ''; ctx.switchTab = t => { went = t; }; ctx.document.querySelector = () => ({});
  ctx.polOpen_(); ok(!ctx._EXTRA_TABS.posorders && !went, 'chua dang nhap -> khong mo');
  ctx._authAccount = { role: 'sale' }; ctx.polOpen_(); ok(!ctx._EXTRA_TABS.posorders && !went, 'sale -> khong mo');
  ctx._authAccount = { role: 'admin' }; ctx.polOpen_(); ok(!!ctx._EXTRA_TABS.posorders && went === 'posorders', 'admin -> tao tab va chuyen toi');
  els['pol-list'] = { innerHTML: '' };
  await ctx._polLoad();
  ok(calls[0].action === 'posOrdersList' && calls[0].token === 'TOK' && calls[0].page === 1, 'goi dung action + token');
  let h = els['pol-list'].innerHTML;
  ok(/M49578/.test(h) && /2\.290\.000đ/.test(h) && /pol-ok/.test(h) && /Trang 1\/3 · 61 đơn/.test(h), 'hien ma don, tien, mau trang thai, phan trang');
  ok(h.indexOf('<img') < 0 && h.indexOf('<script') < 0, 'chong chen HTML o dong');
  ctx._pol.open = 'M49578'; ctx._polRenderList(); h = els['pol-list'].innerHTML;
  ok(/pol-detail/.test(h) && /250\.000đ/.test(h) && h.indexOf('<script') < 0, 'mo chi tiet, chong chen HTML');
  ok(!/data-pol="profile"/.test(h), 'khach chua co ho so -> khong co nut mo ho so');
  ctx._pol.page = 3; ctx._polApply({ status: 0 }); ok(calls[1].page === 1 && calls[1].status === 0, 'doi loc -> ve trang 1, giu trang thai 0');
  // ket qua cu ve sau khong duoc de len ket qua moi
  const waits = []; ctx.fetch = () => new Promise(res => waits.push(res));
  const p1 = ctx._polLoad(), p2 = ctx._polLoad();
  waits[1]({ json: async () => ({ ok: true, page: 1, totalPages: 1, total: 1, orders: [Object.assign({}, ORDER, { id: 'MOI' })] }) });
  waits[0]({ json: async () => ({ ok: true, page: 1, totalPages: 1, total: 1, orders: [Object.assign({}, ORDER, { id: 'CU' })] }) });
  await p1; await p2; ok(ctx._pol.data.orders[0].id === 'MOI', 'bo ket qua den tre');
  ctx.fetch = async () => ({ json: async () => ({ code: 'FORBIDDEN', error: 'x' }) }); await ctx._polLoad();
  ok(/Chỉ admin/.test(els['pol-list'].innerHTML), 'bao loi quyen');
  ctx._authAccount = { role: 'sale' }; ctx._polCleanup(); ok(!ctx._EXTRA_TABS.posorders && ctx._pol.data === null, 'doi tai khoan -> go tab, xoa don');
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), nav = rd('js/29-sidenav.js');
  ok(/type="text\/lazy" data-lazy="posorders" src="js\/110-pos-orders\.js/.test(rd('index.html')), 'index.html nap khi can');
  ok(nav.includes("LazyJs.stub('posorders', ['polOpen_'])") && nav.includes("'act:posorders'") && /posorders:\s+\{[^}]*f:'polOpen_', admin:true/.test(nav), 'menu + stub trong js/29');
  console.log(fails ? fails + ' FAIL' : 'ALL POS-ORDERS-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
