#!/usr/bin/env node
// Test API KEY POS nhap tren web (gas_v13.js: posKeyStatus_/posKeySave_/posKeyDelete_/posKeyTest_).
// Chay: node tools/test-pos-key.js -> "ALL POS-KEY TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
function makeEnv(props, shops) {
  const env = { props: Object.assign({}, props), calls: [], cacheRemoved: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in env.props ? env.props[k] : null), setProperty: (k, v) => { env.props[k] = String(v); }, deleteProperty: k => { delete env.props[k]; } }) },
    CacheService: { getScriptCache: () => ({ remove: k => env.cacheRemoved.push(k) }) },
    UrlFetchApp: { fetch: (url) => { env.calls.push(url);
      const bad = /api_key=BADKEYBADKEY/.test(url);
      const body = /products\/variations/.test(url) ? { success: true, total_entries: 321, total_pages: 321, data: [] } : { success: true, shops: shops || [{ id: 7, name: 'Shop A' }] };
      return { getResponseCode: () => bad ? 401 : 200, getContentText: () => JSON.stringify(bad ? { success: false } : body) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx._sessUser_ = tok => tok === 'TOK-ADMIN' ? { username: 'duyenht', role: 'admin' } : tok === 'TOK-ADMIN2' ? { username: 'ngoc', role: 'admin' } : tok === 'TOK-OWNER-CASE' ? { username: '  DuyenHT ', role: 'admin' } : tok === 'TOK-CS' ? { username: 'lan', role: 'cs' } : null;
  env.run = c => vm.runInContext(c, ctx);
  env.post = (fn, d) => JSON.parse(env.run(fn + '(' + JSON.stringify(d) + ')').getContent());
  return env;
}
const KEY = 'abcdef0123456789abcdef0123456789';

// 1) quyen: khong token / khong phai admin bi chan o ca 4 action, va KHONG ghi gi
let e = makeEnv({});
['posKeyStatus_', 'posKeySave_', 'posKeyDelete_', 'posKeyTest_'].forEach(f => {
  let r = e.post(f, { key: KEY });
  ok(r.code === 'AUTH', f + ': khong token -> AUTH');
  r = e.post(f, { token: 'TOK-CS', key: KEY });
  ok(r.code === 'FORBIDDEN', f + ': role cs -> FORBIDDEN');
});
ok(!('POS_API_KEY' in e.props) && e.calls.length === 0, 'bi chan thi khong ghi key va khong goi POS');

// 1b) CHI tai khoan duyenht (Duyen chot 15/12/2026): admin KHAC cung bi chan o ca 4 action, khong ghi key, khong goi POS, khong lo key da luu
const eo = makeEnv({ POS_API_KEY: KEY, POS_SHOP_ID: '7' });
['posKeyStatus_', 'posKeySave_', 'posKeyDelete_', 'posKeyTest_'].forEach(f => {
  const r2 = eo.post(f, { token: 'TOK-ADMIN2', key: 'zzzzzzzzzzzzzzzzzzzz1234' });
  ok(r2.code === 'FORBIDDEN' && /duyenht/.test(r2.error) && JSON.stringify(r2).indexOf(KEY) < 0 && !('masked' in r2), f + ': admin khac (ngoc) -> FORBIDDEN, khong lo key');
});
ok(eo.props.POS_API_KEY === KEY && eo.props.POS_SHOP_ID === '7' && eo.calls.length === 0, 'admin khac KHONG sua/xoa duoc key da luu va khong goi POS');
ok(eo.post('posKeyStatus_', { token: 'TOK-OWNER-CASE' }).ok === true, 'duyenht viet hoa/thua khoang trang van duoc (so khop khong phan biet hoa thuong)');
ok(eo.post('posKeyStatus_', { token: 'TOK-ADMIN' }).configured === true, 'duyenht xem duoc trang thai key');

// 1c) TINH: moi route POS (key/thu/xem mau/dong bo/tu dong bo) deu di qua _posKeyAdmin_ — them route moi ma quen chot thi test do
const SRC_ = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
const gated = ['posSyncOrders_', 'posSyncStatus_', 'posSyncTrigger_', 'posSourceSet_', 'posKeyStatus_', 'posKeySave_', 'posKeyDelete_', 'posKeyTest_', 'posOrdersProbe_'];
gated.forEach(n => ok(new RegExp('function ' + n + '\\(data\\) \\{\\s*var a = _posKeyAdmin_\\(data\\); if \\(a\\.err\\) return a\\.err;').test(SRC_), n + ': dong dau goi _posKeyAdmin_ (chot duyenht)'));
const routes = (SRC_.match(/if \(action === 'pos(?:Key|Sync|OrdersProbe|OrdersSync|Source)\w*'\)\s*return (\w+)\(/g) || []).map(x => x.match(/return (\w+)\(/)[1]);
ok(routes.length === gated.length && routes.every(n => gated.indexOf(n) >= 0), 'moi action pos(Key|Sync|OrdersProbe|OrdersSync) deu tro vao 1 trong ' + gated.length + ' ham co chot: ' + routes.join(','));
ok(/var POS_KEY_OWNER_ = 'duyenht';/.test(SRC_), 'chu so huu muc Ket noi POS = duyenht');
ok(/function posOrdersList_\(data\) \{\s*var a = _posAdminOnly_\(data\);/.test(SRC_), 'man Don POS (danh sach don) chi can admin, KHONG bi khoa theo duyenht');
const aoBody = SRC_.slice(SRC_.indexOf('function _posAdminOnly_'), SRC_.indexOf('function _posKeyAdmin_'));
ok(aoBody.length > 50 && /role !== 'admin'/.test(aoBody) && !/POS_KEY_OWNER_/.test(aoBody), '_posAdminOnly_ chi kiem admin, khong dung POS_KEY_OWNER_');

// 2) luu: validate, luu dung Script Property, xoa cache, KHONG tra key nguyen
let r = e.post('posKeySave_', { token: 'TOK-ADMIN', key: 'ngan' });
ok(r.error && !('POS_API_KEY' in e.props), 'key qua ngan bi tu choi');
r = e.post('posKeySave_', { token: 'TOK-ADMIN', key: 'co khoang trang 123456' });
ok(r.error && !('POS_API_KEY' in e.props), 'key co khoang trang bi tu choi');
r = e.post('posKeySave_', { token: 'TOK-ADMIN', key: KEY, shopId: 'a b' });
ok(r.error && !('POS_API_KEY' in e.props), 'ma shop la bi tu choi');
r = e.post('posKeySave_', { token: 'TOK-ADMIN', key: '  ' + KEY + '  ', shopId: '7' });
ok(r.ok && e.props.POS_API_KEY === KEY && e.props.POS_SHOP_ID === '7', 'luu key (cat khoang trang 2 dau) + shop vao Script Property');
ok(JSON.stringify(r).indexOf(KEY) < 0 && r.masked.indexOf('***') > 0, 'phan hoi luu chi co key da che');
ok(e.cacheRemoved.length === 1, 'luu xong xoa cache danh muc POS');
r = e.post('posKeySave_', { token: 'TOK-ADMIN', key: KEY });
ok(r.ok && !('POS_SHOP_ID' in e.props), 'luu lai khong kem shop -> xoa POS_SHOP_ID cu');

// 3) status: da che, khong lo key
e.post('posKeySave_', { token: 'TOK-ADMIN', key: KEY, shopId: '7' });
r = e.post('posKeyStatus_', { token: 'TOK-ADMIN' });
ok(r.ok && r.configured && r.shopId === '7' && JSON.stringify(r).indexOf(KEY) < 0, 'status: configured, shopId, khong lo key');
r = makeEnv({}).post('posKeyStatus_', { token: 'TOK-ADMIN' });
ok(r.ok && r.configured === false && r.masked === '', 'status khi chua dat key');

// 4) test ket noi
e = makeEnv({});
r = e.post('posKeyTest_', { token: 'TOK-ADMIN' });
ok(r.ok === false && /Chua co key/.test(r.error), 'test khi chua co key -> bao chua co');
r = e.post('posKeyTest_', { token: 'TOK-ADMIN', key: KEY });
ok(r.ok && r.shop.id === '7' && r.variations === 321 && !r.needShop && !('POS_API_KEY' in e.props), 'test key vua go: 1 shop tu chon, dem bien the, KHONG luu');
e = makeEnv({}, [{ id: 1, name: 'A' }, { id: 2, name: 'B' }]);
r = e.post('posKeyTest_', { token: 'TOK-ADMIN', key: KEY });
ok(r.ok && r.needShop && r.shops.length === 2 && !r.shop, 'nhieu shop + chua chon -> needShop + danh sach');
r = e.post('posKeyTest_', { token: 'TOK-ADMIN', key: KEY, shopId: '2' });
ok(r.ok && r.shop.id === '2' && r.variations === 321, 'chon shop 2 -> doc bien the shop 2');
r = e.post('posKeyTest_', { token: 'TOK-ADMIN', key: KEY, shopId: '99' });
ok(r.ok === false && /99/.test(r.error), 'shop khong co trong key -> loi');
e = makeEnv({});
r = e.post('posKeyTest_', { token: 'TOK-ADMIN', key: 'BADKEYBADKEY1' });
ok(r.ok === false && /401/.test(r.error) && JSON.stringify(r).indexOf('BADKEYBADKEY1') < 0, 'key sai -> bao ma 401, KHONG lo key trong loi');

// 5) xoa
e = makeEnv({ POS_API_KEY: KEY, POS_SHOP_ID: '7' });
r = e.post('posKeyDelete_', { token: 'TOK-ADMIN' });
ok(r.ok && !('POS_API_KEY' in e.props) && !('POS_SHOP_ID' in e.props) && e.cacheRemoved.length === 1, 'xoa key + shop + cache');

// 6) 4 action da noi vao doPost
const src = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
['posKeyStatus', 'posKeySave', 'posKeyDelete', 'posKeyTest'].forEach(a => ok(new RegExp("action === '" + a + "'\\)\\s+return " + a + "_\\(data\\)").test(src), 'doPost noi action ' + a));
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-KEY TESTS PASSED'); process.exit(fails ? 1 : 0);
