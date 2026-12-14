#!/usr/bin/env node
// Test danh sach don giong POS: _posListQuery_ / _posListItem_ / _posListCore_ / posOrdersList_ (API gia lap).
// Chay: node tools/test-pos-orders-list.js -> "ALL POS-ORDERS-LIST TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  → ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));
const SRC = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const KEY = 'KEYSECRET1234567';
const ORDER = { id: 'M49578', status: 3, inserted_at: '2026-12-01T18:30:00', order_currency: 'VND', bill_full_name: 'Khách A', bill_phone_number: '0901234567',
  total_price: 2540000, total_discount: 250000, total_price_after_sub_discount: 2290000, shipping_fee: 40000, cod: 2290000, order_sources_name: 'Facebook',
  tags: [{ name: 'thuongBT' }], assigning_seller: { name: 'Thương' }, partner: { extend_code: 'VD123', partner_name: 'GHTK' },
  items: [{ quantity: 2, variation_info: { name: 'Vòng', product_display_id: 'SP1', retail_price: 1270000 } }] };

let env;
function load(cfg) {
  cfg = cfg || {};
  env = { urls: [], props: Object.assign({ POS_API_KEY: KEY, POS_SHOP_ID: '7' }, cfg.props || {}) };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (env.props[k] == null ? null : env.props[k]) }) },
    Utilities: { sleep() {} },
    UrlFetchApp: { fetch: url => { env.urls.push(url);
      if (/\/shops\?/.test(url)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ shops: [{ id: 7, name: 'Shop A' }] }) };
      const code = cfg.code || 200; return { getResponseCode: () => code, getContentText: () => JSON.stringify({ success: true, data: [ORDER], total_entries: 61, total_pages: 3 }) }; } } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  ctx.jsonOut_ = x => x;
  ctx._aiKeyUser_ = d => (d.token === 'adm' ? { role: 'admin' } : d.token === 'sale' ? { role: 'sale' } : null);
  return ctx;
}

let c = load();
let q = c._posListQuery_({});
eq([q.page, q.size], [1, 30], 'mac dinh trang 1, 30 don');
ok(/option_sort=inserted_at_desc/.test(q.query) && !/updateStatus|filter_status|search=/.test(q.query), 'mac dinh moi nhat truoc, khong loc');
q = c._posListQuery_({ from: '2026-12-01', to: '2026-12-14', status: 0, search: 'Nguyễn A&b', page: 3, sort: 'bay' });
ok(/updateStatus=inserted_at&startDateTime=(\d+)&endDateTime=(\d+)/.test(q.query), 'loc ngay kem updateStatus');
eq([+RegExp.$1, +RegExp.$2], [Date.parse('2026-12-01T00:00:00+07:00') / 1000, Date.parse('2026-12-14T23:59:59+07:00') / 1000], 'ngay theo gio VN');
ok(/filter_status\[\]=0(&|$)/.test(q.query), 'trang thai 0 (Moi) van loc');
ok(q.query.indexOf('search=' + encodeURIComponent('Nguyễn A&b')) >= 0 && /option_sort=inserted_at_desc/.test(q.query), 'ma hoa tu khoa, sort la -> mac dinh');
ok(c._posListQuery_({ from: '2026-12-05' }).query.indexOf('endDateTime=' + Date.parse('2026-12-05T23:59:59+07:00') / 1000) >= 0, 'chi co tu ngay -> 1 ngay');
ok(c._posListQuery_({ from: '01/12/2026' }).error && c._posListQuery_({ from: '2026-12-05', to: '2026-12-01' }).error && c._posListQuery_({ status: 99 }).error, 'bao loi dau vao sai');
eq(c._posListQuery_({ pageSize: 5000 }).size, 100, 'tran 100 don/trang');

const it = c._posListItem_(ORDER);
eq([it.id, it.created, it.statusText, it.total, it.discount, it.ship, it.due, it.cod], ['M49578', '02/12/2026 01:30', 'Đã nhận', 2540000, 250000, 40000, 2290000, 2290000], 'gio VN + tien khop vi du M49578');
eq([it.items[0], it.tags, it.seller, it.tracking, it.carrier], [{ name: 'Vòng', code: 'SP1', qty: 2, price: 1270000, gift: false }, ['thuongBT'], 'Thương', 'VD123', 'GHTK'], 'san pham, the, sale, van don');
eq(c._posListItem_(Object.assign({}, ORDER, { order_currency: 'VND100' })).due, 22900, 'VND100 chia 100');

let r = c.posOrdersList_({ token: 'adm' });
eq([r.ok, r.total, r.totalPages, r.orders.length, r.shop], [true, 61, 3, 1, 'Shop A'], 'admin lay duoc danh sach');
ok(JSON.stringify(r).indexOf(KEY) < 0, 'khong lo key');
for (const t of ['sale', '']) { c = load(); r = c.posOrdersList_({ token: t }); ok(r.code === (t ? 'FORBIDDEN' : 'AUTH') && env.urls.length === 0, 'chan ' + (t || 'khong token') + ', khong goi API'); }
c = load({ props: { POS_API_KEY: '' } }); ok(c.posOrdersList_({ token: 'adm' }).ok === false && env.urls.length === 0, 'thieu key');
c = load({ code: 401 }); r = c.posOrdersList_({ token: 'adm' }); ok(r.ok === false && /401/.test(r.error) && r.error.indexOf(KEY) < 0, 'loi API bao ro, khong lo key');
ok(/action === 'posOrdersList'\)\s+return posOrdersList_\(data\)/.test(SRC), 'da noi vao doPost');

console.log(fails ? fails + ' FAIL' : 'ALL POS-ORDERS-LIST TESTS PASSED'); process.exit(fails ? 1 : 0);
