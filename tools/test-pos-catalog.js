// Test GAS action posCatalog (danh muc that cua Pancake POS qua Open API). Chạy: node tools/test-pos-catalog.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const a = src.indexOf('var POS_API_BASE_'), b = src.indexOf('// GET action=posProductsFlat. Tra {');
let props = {}, cache = null, urls = [], shops, pages, status = 200, boom = false;
const resp = o => ({ getResponseCode: () => status, getContentText: () => JSON.stringify(o) });
const get = u => { if (boom) throw new Error('Address unavailable: ' + u); urls.push(u); return resp(/\/shops\?/.test(u) ? { shops } : pages[Number(/page_number=(\d+)/.exec(u)[1]) - 1]); };
const ctx = { PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) }, UrlFetchApp: { fetch: get, fetchAll: rs => rs.map(r => get(r.url)) },
  _cacheGetBig_: () => cache, _cachePutBig_: (k, s) => { cache = s; }, encodeURIComponent, JSON, Math, Number, String };
vm.createContext(ctx); vm.runInContext(src.slice(a, b), ctx);
const v = (name, code, price, extra) => Object.assign({ display_id: code, retail_price: price, product: { name }, fields: [] }, extra);
shops = [{ id: 7, name: 'Shop', currency: 'VND' }];
pages = [{ total_pages: 7, data: [v('NHẪN AQUA SIZE 1', 'NTHTT-AQ-SIZE 1', 7950000), v('ẨN', 'X', 1, { is_hidden: true })] }];
for (let i = 2; i <= 7; i++) pages.push({ total_pages: 7, data: [v('NHẪN ' + i, 'C' + i, 1000 * i, { fields: [{ value: 'Saphia' }, { value: '2' }] })] });
let r = ctx.posCatalog_();
ok(r.ok && r.configured === false && urls.length === 0, 'chưa đặt khóa → configured:false, không gọi POS');
props = { POS_API_KEY: 'SECRET123' }; r = ctx.posCatalog_();
ok(r.ok && r.total === 7 && r.items[0].c === 'NTHTT-AQ-SIZE 1' && r.items[0].p === 7950000 && r.items[6].m === 'Saphia · 2', 'đọc đủ 7 trang, đúng tên/mã/giá/thuộc tính, bỏ mẫu ẩn');
urls = []; ok(ctx.posCatalog_().total === 7 && urls.length === 0, 'lần sau lấy từ cache');
cache = null; shops = [{ id: 7, currency: 'VND100' }]; pages = [{ total_pages: 1, data: [v('A', 'A', 795000000)] }];
ok(ctx.posCatalog_().items[0].p === 7950000, 'shop VND100 → chia 100');
cache = null; shops = [{ id: 7, name: 'A' }, { id: 8, name: 'B' }]; r = ctx.posCatalog_();
ok(!r.ok && /POS_SHOP_ID/.test(r.error) && /8 = B/.test(r.error), 'nhiều shop mà chưa chọn → báo danh sách id');
props.POS_SHOP_ID = '8'; urls = []; ok(ctx.posCatalog_().ok && /\/shops\/8\//.test(urls[1]), 'dùng đúng POS_SHOP_ID');
cache = null; status = 403; r = ctx.posCatalog_(); ok(!r.ok && /403/.test(r.error) && !cache, 'sai khóa → báo mã lỗi, không lưu cache');
status = 200; boom = true; r = ctx.posCatalog_(); ok(!r.ok && !/SECRET123/.test(r.error) && /api_key=\*\*\*/.test(r.error), 'lỗi mạng không làm lộ khóa API');
ok(/action === 'posCatalog'\) return jsonOut_\(posCatalog_\(\)\)/.test(src), 'doGet có action posCatalog');
console.log('ALL POS-CATALOG TESTS PASSED');
