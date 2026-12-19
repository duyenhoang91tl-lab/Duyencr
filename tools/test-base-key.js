#!/usr/bin/env node
// Test API BASE (Base.vn Workflow) nhap tren web — gas_v13.js: baseKeyStatus_/baseKeySave_/baseKeyDelete_/baseKeyTest_ (+ _baseHostNorm_, _baseApiClean_).
// Chay: node tools/test-base-key.js -> "ALL BASE-KEY TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
// reply(url, opts) → { code, body } ; mac dinh tra danh sach luong cong viec hop le.
function makeEnv(props, reply) {
  const env = { props: Object.assign({}, props), calls: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in env.props ? env.props[k] : null), setProperty: (k, v) => { env.props[k] = String(v); }, deleteProperty: k => { delete env.props[k]; } }) },
    CacheService: { getScriptCache: () => ({ remove() {} }) },
    UrlFetchApp: { fetch: (url, opts) => { env.calls.push({ url, opts });
      const r = reply ? reply(url, opts) : { code: 200, body: { code: 1, workflows: [{ id: 11, name: 'DON CAC KENH' }, { id: 12, name: 'Khac' }] } };
      if (r.throw) throw new Error(r.throw);
      return { getResponseCode: () => r.code, getContentText: () => typeof r.body === 'string' ? r.body : JSON.stringify(r.body) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx._sessUser_ = tok => tok === 'TOK-ADMIN' ? { username: 'duyenht', role: 'admin' } : tok === 'TOK-ADMIN2' ? { username: 'ngoc', role: 'admin' } : tok === 'TOK-OWNER-CASE' ? { username: '  DuyenHT ', role: 'admin' } : tok === 'TOK-CS' ? { username: 'lan', role: 'cs' } : tok === 'TOK-DUYEN-CS' ? { username: 'duyenht', role: 'cs' } : null;
  env.run = c => vm.runInContext(c, ctx);
  env.post = (fn, d) => JSON.parse(env.run(fn + '(' + JSON.stringify(d) + ')').getContent());
  env.host = s => env.run('_baseHostNorm_(' + JSON.stringify(s) + ')');
  return env;
}
const KEY = 'basekey0123456789abcdef0123456789';
const ACT = ['baseKeyStatus_', 'baseKeySave_', 'baseKeyDelete_', 'baseKeyTest_', 'baseJobsProbe_', 'baseOrdersPreview_', 'baseOrdersImport_', 'baseOrdersImportAll_', 'baseAutoStatus_', 'baseAutoTrigger_', 'baseJobPosts_'];

// 1) quyen: khong token / khong phai admin → chan ca 4 action, khong ghi gi, khong goi Base
let e = makeEnv({});
ACT.forEach(f => {
  let r = e.post(f, { key: KEY, domain: 'congty.com' });
  ok(r.code === 'AUTH', f + ': khong token -> AUTH');
  r = e.post(f, { token: 'TOK-CS', key: KEY, domain: 'congty.com' });
  ok(r.code === 'FORBIDDEN', f + ': role cs -> FORBIDDEN');
});
ok(!('BASE_API_KEY' in e.props) && e.calls.length === 0, 'bi chan thi khong ghi key va khong goi Base');

// 1b) CHI duyenht: admin khac bi chan, khong sua/xoa duoc key da luu, khong lo key
const eo = makeEnv({ BASE_API_KEY: KEY, BASE_DOMAIN: 'workflow.congty.com' });
ACT.forEach(f => {
  const r2 = eo.post(f, { token: 'TOK-ADMIN2', key: 'zzzzzzzzzzzzzzzzzzzz1234', domain: 'khac.com' });
  ok(r2.code === 'FORBIDDEN' && /duyenht/.test(r2.error) && JSON.stringify(r2).indexOf(KEY) < 0 && !('masked' in r2), f + ': admin khac (ngoc) -> FORBIDDEN, khong lo key');
});
ok(eo.props.BASE_API_KEY === KEY && eo.props.BASE_DOMAIN === 'workflow.congty.com' && eo.calls.length === 0, 'admin khac KHONG sua/xoa key da luu va khong goi Base');
ok(eo.post('baseKeyStatus_', { token: 'TOK-OWNER-CASE' }).ok === true, 'duyenht viet hoa/thua khoang trang van duoc');

// 1a) ten duyenht nhung KHONG phai admin → van bi chan (phai dung ca role admin lan ten)
ACT.forEach(f => {
  const r3 = eo.post(f, { token: 'TOK-DUYEN-CS', key: 'zzzzzzzzzzzzzzzzzzzz1234', domain: 'khac.com' });
  ok(r3.code === 'FORBIDDEN' && /admin/i.test(r3.error) && JSON.stringify(r3).indexOf(KEY) < 0, f + ': ten duyenht nhung role cs -> FORBIDDEN (chot admin)');
});
ok(eo.props.BASE_API_KEY === KEY && eo.calls.length === 0, 'role cs mang ten duyenht KHONG sua duoc key, khong goi Base');

// 1c) TINH: moi route baseKey* di qua _baseKeyAdmin_ o dong dau ham; chu so huu = duyenht (cung POS_KEY_OWNER_)
const SRC_ = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
ACT.forEach(n => ok(new RegExp('function ' + n + '\\(data\\) \\{\\s*var a = _baseKeyAdmin_\\(data\\); if \\(a\\.err\\) return a\\.err;').test(SRC_), n + ': dong dau goi _baseKeyAdmin_'));
const routes = (SRC_.match(/if \(action === 'base\w*'\)\s*return (\w+)\(/g) || []).map(x => x.match(/return (\w+)\(/)[1]);
ok(routes.length === ACT.length && routes.every(n => ACT.indexOf(n) >= 0), 'moi action base* tro vao 1 trong ' + ACT.length + ' ham co chot: ' + routes.join(','));
ok(/var BASE_KEY_OWNER_ = POS_KEY_OWNER_;/.test(SRC_) && /var POS_KEY_OWNER_ = 'duyenht';/.test(SRC_), 'chu so huu muc Base = POS_KEY_OWNER_ = duyenht');
ACT.forEach(n => ok(new RegExp("action === '" + n.replace(/_$/, '') + "'\\)\\s+return " + n + "\\(data\\)").test(SRC_), 'doPost noi action ' + n.replace(/_$/, '')));

// 2) chuan hoa host
e = makeEnv({});
ok(e.host('congty.com') === 'workflow.congty.com', 'them workflow. khi thieu');
ok(e.host('workflow.congty.com') === 'workflow.congty.com', 'da co workflow. thi giu nguyen');
ok(e.host('  HTTPS://Workflow.CongTy.com/extapi/v1/x?a=1  ') === 'workflow.congty.com', 'bo giao thuc/duong dan/viet hoa');
ok(e.host('https://workflow.congty.com:8443/') === 'workflow.congty.com', 'bo cong');
['', '   ', 'khong co dau cham', 'a b.com', 'a..com', '-a.com', 'x.c', 'workflow.', 'http://'].forEach(b => ok(e.host(b) === '', 'host khong hop le bi tu choi: "' + b + '"'));
ok(e.host('evil.com/../x y') === 'workflow.evil.com', 'duong dan bi cat bo, khong nhet them duoc vao URL goi');
ok(e.host('workflow.congty.base.vn') === 'workflow.congty.base.vn', 'ten mien nhieu cap duoc giu (vd *.base.vn)');

// 3) luu: validate, luu dung Script Property, KHONG tra key nguyen
let r = e.post('baseKeySave_', { token: 'TOK-ADMIN', key: 'ngan', domain: 'congty.com' });
ok(r.error && !('BASE_API_KEY' in e.props), 'key qua ngan bi tu choi');
r = e.post('baseKeySave_', { token: 'TOK-ADMIN', key: 'co khoang trang 123456', domain: 'congty.com' });
ok(r.error && !('BASE_API_KEY' in e.props), 'key co khoang trang bi tu choi');
r = e.post('baseKeySave_', { token: 'TOK-ADMIN', key: KEY, domain: 'khong hop le' });
ok(r.error && /mien/.test(r.error) && !('BASE_API_KEY' in e.props) && !('BASE_DOMAIN' in e.props), 'ten mien sai bi tu choi, khong luu nua chung');
r = e.post('baseKeySave_', { token: 'TOK-ADMIN', key: KEY });
ok(r.error && !('BASE_API_KEY' in e.props), 'thieu ten mien bi tu choi');
r = e.post('baseKeySave_', { token: 'TOK-ADMIN', key: '  ' + KEY + '  ', domain: ' https://congty.com/ ' });
ok(r.ok && e.props.BASE_API_KEY === KEY && e.props.BASE_DOMAIN === 'workflow.congty.com' && r.host === 'workflow.congty.com', 'luu key (cat khoang trang) + host chuan hoa vao Script Properties');
ok(JSON.stringify(r).indexOf(KEY) < 0 && r.masked.indexOf('***') > 0, 'phan hoi luu chi co key da che');
ok(!('POS_API_KEY' in e.props), 'luu key Base KHONG dung vao key POS');

// 4) status
r = e.post('baseKeyStatus_', { token: 'TOK-ADMIN' });
ok(r.ok && r.configured && r.host === 'workflow.congty.com' && JSON.stringify(r).indexOf(KEY) < 0, 'status: configured, host, khong lo key');
r = makeEnv({}).post('baseKeyStatus_', { token: 'TOK-ADMIN' });
ok(r.ok && r.configured === false && r.masked === '' && r.host === '', 'status khi chua dat key');

// 5) thu ket noi
e = makeEnv({});
r = e.post('baseKeyTest_', { token: 'TOK-ADMIN' });
ok(r.ok === false && /Chua co key/.test(r.error) && e.calls.length === 0, 'chua co key -> bao, khong goi Base');
r = e.post('baseKeyTest_', { token: 'TOK-ADMIN', key: KEY });
ok(r.ok === false && /Chua co ten mien/.test(r.error) && e.calls.length === 0, 'co key chua co ten mien -> bao, khong goi Base');
r = e.post('baseKeyTest_', { token: 'TOK-ADMIN', key: KEY, domain: 'a b' });
ok(r.ok === false && /khong hop le/.test(r.error) && e.calls.length === 0, 'ten mien sai -> khong goi Base (khong gui key toi host la)');
r = e.post('baseKeyTest_', { token: 'TOK-ADMIN', key: 'ngan', domain: 'congty.com' });
ok(r.ok === false && /Key khong hop le/.test(r.error) && e.calls.length === 0, 'key sai dinh dang -> khong goi Base');
r = e.post('baseKeyTest_', { token: 'TOK-ADMIN', key: KEY, domain: 'congty.com' });
const c0 = e.calls[0] || { opts: {} };
ok(r.ok && r.host === 'workflow.congty.com' && r.workflows === 2 && r.names[0].id === '11' && r.names[0].name === 'DON CAC KENH', 'thu key vua go: ra so luong cong viec + ten');
ok(c0.url === 'https://workflow.congty.com/extapi/v1/workflows/get' && c0.opts.method === 'post' && c0.opts.payload && c0.opts.payload.access_token_v2 === KEY, 'goi dung endpoint workflows/get bang POST, key trong body');
ok(c0.url.indexOf(KEY) < 0 && c0.opts.muteHttpExceptions === true, 'key KHONG nam trong URL; bat muteHttpExceptions');
ok(!('BASE_API_KEY' in e.props) && !('BASE_DOMAIN' in e.props) && e.calls.length === 1, 'thu key vua go KHONG luu gi, dung 1 lan goi');
ok(JSON.stringify(r).indexOf(KEY) < 0 && Array.isArray(r.fields) && r.fields.indexOf('workflows') >= 0, 'tra TEN truong cap 1 de doi chieu, khong lo key');
// thu key da luu
e = makeEnv({ BASE_API_KEY: KEY, BASE_DOMAIN: 'workflow.luu.vn' });
r = e.post('baseKeyTest_', { token: 'TOK-ADMIN' });
ok(r.ok && e.calls[0].url === 'https://workflow.luu.vn/extapi/v1/workflows/get' && e.calls[0].opts.payload.access_token_v2 === KEY, 'thu key + host da luu');
r = e.post('baseKeyTest_', { token: 'TOK-ADMIN', key: 'khac0123456789abcdef', domain: 'moi.com' });
ok(e.calls[1].url === 'https://workflow.moi.com/extapi/v1/workflows/get' && e.calls[1].opts.payload.access_token_v2 === 'khac0123456789abcdef', 'key/ten mien go vao uu tien hon da luu');
// phan hoi khac nhau
const T = (reply, domain) => makeEnv({}, reply).post('baseKeyTest_', { token: 'TOK-ADMIN', key: KEY, domain: domain || 'congty.com' });
r = T(() => ({ code: 401, body: '' }));
ok(r.ok === false && /401/.test(r.error) && /kiem tra/.test(r.error), 'ma 401 -> bao ma + nhac kiem tra');
r = T(() => ({ code: 500, body: '' }));
ok(r.ok === false && /500/.test(r.error), 'ma 500 -> bao ma');
r = T(() => ({ code: 200, body: '<html>not json</html>' }));
ok(r.ok === false && /JSON/.test(r.error), 'khong phai JSON -> bao ro');
r = T(() => ({ code: 200, body: 'null' }));
ok(r.ok === false, 'JSON null -> loi, khong bao ok');
r = T(() => ({ code: 200, body: { code: 0, message: 'Invalid access_token=' + KEY + ' loi' } }));
ok(r.ok === false && /Base bao loi/.test(r.error) && JSON.stringify(r).indexOf(KEY) < 0, 'Base bao code 0 -> loi, key bi che neu Base lap lai trong thong bao');
r = T(() => ({ throw: 'Exception: Request failed for https://workflow.congty.com returned code 500. access_token=' + KEY + ' that bai' }));
ok(r.ok === false && JSON.stringify(r).indexOf(KEY) < 0 && /\*\*\*/.test(r.error), 'loi UrlFetchApp co chua key -> key bi che');
r = T(() => ({ throw: 'Exception: loi mang khi dung ' + KEY + ' o cuoi' }));
ok(r.ok === false && JSON.stringify(r).indexOf(KEY) < 0, 'loi UrlFetchApp chua key TRAN (khong co tien to access_token=) van bi che');
// token v2: PHAI gui bang access_token_v2 (gui access_token → Base bao access_token_invalid_2); ma loi dich ra tieng Viet
ok(Object.keys(c0.opts.payload).join() === 'access_token_v2' && !('access_token' in c0.opts.payload), 'chi gui key access_token_v2, KHONG gui access_token');
[['access_token_invalid_2', /access_token_v2/], ['access_token_v2_not_found', /khong nhan duoc/], ['access_token_v2_expired', /het han/], ['access_token_v2_invalid_3', /ung dung khac/], ['access_token_v2_invalid_1', /Hien thi/], ['access_token_v2_insufficient_scopes', /pham vi/]].forEach(function (x) {
  const rr = T(() => ({ code: 200, body: { code: 0, message: x[0] } }));
  ok(rr.ok === false && x[1].test(rr.error) && rr.error.indexOf('Base bao loi') < 0, 'dich ma loi ' + x[0]);
});
r = T(() => ({ code: 200, body: { code: 0, message: 'access_token_v2=' + KEY + ' la' } }));
ok(r.ok === false && JSON.stringify(r).indexOf(KEY) < 0, 'ma loi la co lap lai key dang access_token_v2=... → key bi che');
r = T(() => ({ code: 200, body: { code: 0, message: 'loi la access_token_v2=GIATRIKHAC99999 xx' } }));
ok(r.ok === false && JSON.stringify(r).indexOf('GIATRIKHAC99999') < 0 && /access_token_v2=\*\*\*/.test(r.error), 'gia tri sau access_token_v2= bi che du KHONG phai key dang luu (regex phu ca _v2)');
r = T(() => ({ code: 200, body: { code: 1, something: [1] } }));
ok(r.ok === true && r.workflows === undefined && r.fields.join() === 'code,something', 'phan hoi khong co danh sach cong viec van ok (chua xac nhan dinh dang), liet ke ten truong');
r = T(() => ({ code: 200, body: { code: 1, data: { workflows: [{ id: 5, name: 'X'.repeat(200) }] } } }));
ok(r.ok && r.workflows === 1 && r.names[0].name.length === 80, 'doc duoc workflows long trong data; cat ten dai 80');
r = T(() => ({ code: 200, body: { code: 1, workflows: Array.from({ length: 50 }, (_, i) => ({ id: i, name: 'W' + i })) } }));
ok(r.ok && r.workflows === 50 && r.names.length === 20, 'dem du 50 nhung chi liet ke 20 ten');

// 6) xoa
e = makeEnv({ BASE_API_KEY: KEY, BASE_DOMAIN: 'workflow.congty.com', POS_API_KEY: 'poskey0123456789abc' });
r = e.post('baseKeyDelete_', { token: 'TOK-ADMIN' });
ok(r.ok && !('BASE_API_KEY' in e.props) && !('BASE_DOMAIN' in e.props), 'xoa key + ten mien Base');
ok(e.props.POS_API_KEY === 'poskey0123456789abc', 'xoa key Base KHONG dung toi key POS');

console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-KEY TESTS PASSED'); process.exit(fails ? 1 : 0);
