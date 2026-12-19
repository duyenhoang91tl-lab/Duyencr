#!/usr/bin/env node
// Test (2026-12-19): Pancake AI "Lich su don" — hien them khoi "Don Base · theo doi" canh don Pos. background handlePosOrders tra baseOrders; content _pkBaseRecentHtml_ + noi day. Chay: node tools/test-pancake-base-history.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const R = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const bg = R('extension-pancake/pancake-background.js'), ct = R('extension-pancake/pancake-content.js'), css = R('extension-pancake/pancake-content.css'), mf = JSON.parse(R('extension-pancake/manifest.json'));
const fn = (src, head) => { const i = src.indexOf(head); if (i < 0) throw new Error('thieu ' + head); let d = 0, k = src.indexOf('{', i), e = k; for (; e < src.length; e++) { if (src[e] === '{') d++; else if (src[e] === '}' && --d === 0) break; } return src.slice(i, e + 1); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const B = (o) => Object.assign({ date: '2026-12-18', product: 'Nhẫn vàng', revenue: 10000000, source: 'Page HT3', sale: 'ninhnga99', status: 'Đang chạy', stage: 'Phân loại đơn', phanLoai: 'Cọc trước' }, o);
// ── content: khoi Base ──
const cx = { escapeHtml: esc, _pkFmtMoney_: n => (Math.round(Number(n) || 0)).toLocaleString('vi-VN') + 'đ', _pkIsoToVn_: iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || '—'); } };
vm.createContext(cx); ['function _pkShipHtml_(', 'function _pkBasePosHtml_(', 'function _pkBaseRecentHtml_('].forEach(h => vm.runInContext(fn(ct, h), cx));
cx.R = [B({}), B({ date: '2026-12-10', revenue: 0, product: '<b>x</b>', stage: '', status: '', phanLoai: '', source: '', sale: '' })];
const h = vm.runInContext('_pkBaseRecentHtml_(R)', cx);
ok(h.includes('Đơn Base · theo dõi (2 đơn gần đây)') && (h.match(/class="pk-hist-item base"/g) || []).length === 2, 'khoi Base: tieu de + 2 the (class pk-hist-item base)');
ok(h.includes('18/12/2026') && h.includes('📍 Phân loại đơn') && h.includes('Đang chạy') && h.includes('Cọc trước') && h.includes('Page HT3') && h.includes('👤 ninhnga99') && h.includes('pk-hist-base-tag">Base<'), 'the Base: ngay, giai doan, trang thai, phan loai, kenh, sale, nhan Base');
ok(/10\/12\/2026[\s\S]*?<b>—<\/b>/.test(h) && h.includes('&lt;b&gt;x&lt;/b&gt;') && !h.includes('<b>x</b></div>'), 'don chua co gia hien "—"; escape HTML san pham');
ok(vm.runInContext('_pkBaseRecentHtml_([])', cx) === '' && vm.runInContext('_pkBaseRecentHtml_(undefined)', cx) === '', 'khong co don Base → khong ve gi');
cx.R2 = Array.from({ length: 40 }, () => B({})); ok((vm.runInContext('_pkBaseRecentHtml_(R2)', cx).match(/pk-hist-item base/g) || []).length === 30, 'toi da 30 the');
// ── content: noi day ──
ok(/_pkHistHtml_\(posRows, baseOrders\) \+ \(posRows\.length \? _pkBaseRecentHtml_\(resp\.data\?\.baseOrders\) : ''\)/.test(ct), 'khi khach co don Pos: ve khoi Base ngay duoi danh sach Pos; chua co Pos thi giu danh sach Base cu');
ok(/_pkHistHtml_\(\[\], baseOrders\)/.test(ct) && !/_pkHistHtml_\(\[\], baseOrders\) \+ _pkBaseRecentHtml_/.test(ct), 'loi tai Pos: van chi hien danh sach Base cu (khong ve khoi trung)');
// ── css + manifest ──
ok(/\.pk-hist-item\.base \{ border-left-color: #f59e0b; \}/.test(css) && /\.pk-hist-tags \.pk-hist-base-tag/.test(css), 'CSS: vien cam cho the Base + nhan Base');
ok(/^2026\.12\.19\.([2-9]|\d{2,})$/.test(mf.version), 'manifest Pancake AI da tang phien ban (' + mf.version + ')');
// ── background: handlePosOrders ──
(async () => {
  let calls = 0, payload;
  const bx = { DEFAULT_SETTINGS: {}, chrome: { storage: { sync: { get: async () => ({ gasUrl: 'https://gs/exec' }) } } }, _posOrdersCache: new Map(), POS_ORDERS_TTL_MS: 60000, Date, Error, encodeURIComponent, Array,
    fetch: async (u) => { calls++; bx.url = u; return { json: async () => payload }; } };
  vm.createContext(bx); vm.runInContext(fn(bg, 'async function handlePosOrders('), bx);
  payload = { ok: true, orders: [{ date: '2026-12-01' }], baseOrders: [B({})] };
  let r = await bx.handlePosOrders({ phone: '0912345678' });
  ok(/action=donOrdersByPhone&phone=0912345678/.test(bx.url) && r.orders.length === 1 && r.baseOrders.length === 1 && r.baseOrders[0].stage === 'Phân loại đơn', 'background: tra ca orders (Pos) va baseOrders');
  payload = { ok: true, orders: [] }; r = await bx.handlePosOrders({ phone: '0912345678' });
  ok(calls === 1 && r.baseOrders.length === 1, 'cache 60s: goi lai khong fetch, van tra du baseOrders');
  bx._posOrdersCache.clear(); r = await bx.handlePosOrders({ phone: '0912345678' });
  ok(calls === 2 && r.orders.length === 0 && Array.isArray(r.baseOrders) && r.baseOrders.length === 0, 'server cu khong co baseOrders → [] (khong loi)');
  payload = { ok: false, error: 'loi GAS' }; bx._posOrdersCache.clear();
  let err = ''; try { await bx.handlePosOrders({ phone: '0912345678' }); } catch (e) { err = e.message; }
  ok(/loi GAS/.test(err), 'GAS bao loi → nem loi nhu cu');
  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL PANCAKE-BASE-HISTORY TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
