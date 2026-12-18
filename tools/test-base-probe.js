#!/usr/bin/env node
// Test XEM MAU JOB BASE (gas_v13.js: baseJobsProbe_, _baseCall_, _baseMaskSample_, _baseFindList_). Chay: node tools/test-base-probe.js -> "ALL BASE-PROBE TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
const KEY = 'basekey0123456789abcdef0123456789';
const JOB = { id: 777, name: 'Nguyen Van A mua nhan', content: 'Khach Nguyen Van A SDT 0912345678 dia chi 12 Hang Bac', status: 'active', stage_id: 31, username: 'lan.cs', created: '2026-12-01 10:00:00', custom_gia_tri_don_hang: '4550000', custom_sdt_khach: '0912345678', custom_so_hop_dong: 'HD12345', coc: 500000 };
function defaultReply(url, opts) {
  const p = opts.payload || {};
  if (/workflows\/get/.test(url)) return { code: 200, body: { code: 1, workflows: [{ id: 5, name: 'DON CAC KENH' }, { id: 6, name: 'Khac' }] } };
  if (/workflow\/stages/.test(url)) return { code: 200, body: { code: 1, stages: [{ id: 31, name: 'Moi' }, { id: 32, name: 'Giao' }] } };
  if (/workflow\/jobs/.test(url)) return { code: 200, body: { code: 1, jobs: [JOB, Object.assign({}, JOB, { id: 778 })] } };
  if (/job\/get/.test(url)) return { code: 200, body: { code: 1, job: JOB, todos: [], files: [] } };
  if (/job\/custom\.table/.test(url)) return { code: 200, body: { code: 1, table: [{ key: 'custom_gia_tri_don_hang', value: '4550000' }] } };
  return { code: 404, body: '' };
}
function makeEnv(props, reply) {
  const env = { props: Object.assign({}, props), calls: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in env.props ? env.props[k] : null), setProperty: (k, v) => { env.props[k] = String(v); }, deleteProperty: k => { delete env.props[k]; } }) },
    CacheService: { getScriptCache: () => ({ remove() {} }) },
    UrlFetchApp: { fetch: (url, opts) => { env.calls.push({ url, opts }); const r = (reply || defaultReply)(url, opts); if (r.throw) throw new Error(r.throw);
      return { getResponseCode: () => r.code, getContentText: () => typeof r.body === 'string' ? r.body : JSON.stringify(r.body) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx._sessUser_ = tok => tok === 'TOK-ADMIN' ? { username: 'duyenht', role: 'admin' } : tok === 'TOK-ADMIN2' ? { username: 'ngoc', role: 'admin' } : null;
  env.run = c => vm.runInContext(c, ctx);
  env.post = (fn, d) => JSON.parse(env.run(fn + '(' + JSON.stringify(d) + ')').getContent());
  return env;
}
const CFG = { BASE_API_KEY: KEY, BASE_DOMAIN: 'workflow.congty.com' };
const urls = e => e.calls.map(c => c.url.replace('https://workflow.congty.com/extapi/v1/', ''));

// chua gan key / khong phai duyenht
let e = makeEnv({});
let r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN' });
ok(r.ok === false && /Chua gan/.test(r.error) && e.calls.length === 0, 'chua gan key -> bao, khong goi Base');
e = makeEnv(CFG);
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN2', workflowId: '5' });
ok(r.code === 'FORBIDDEN' && e.calls.length === 0, 'admin khac bi chan, khong goi Base');

// chua chon luong: chi 1 lan goi workflows/get, tra danh sach de chon
e = makeEnv(CFG);
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN' });
ok(r.ok && r.need === 'workflowId' && r.workflows.length === 2 && r.workflows[0].id === '5' && r.workflows[0].name === 'DON CAC KENH', 'chua chon luong → liet ke luong de chon');
ok(urls(e).join() === 'workflows/get', 'chi goi workflows/get');

// chon luong: 5 lan goi dung thu tu, dung tham so, khoa trong body
e = makeEnv(CFG);
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5' });
ok(r.ok && urls(e).join() === 'workflows/get,workflow/stages,workflow/jobs,job/get,job/custom.table', 'goi du 5 endpoint theo thu tu: ' + urls(e).join());
const P = n => e.calls.find(c => c.url.endsWith(n)).opts.payload;
ok(P('workflow/stages').id === '5' && P('workflow/jobs').id === '5' && P('workflow/jobs').limit === 3, 'stages/jobs dung id luong, limit mac dinh 3');
ok(P('job/get').id === '777' && P('job/custom.table').id === '777', 'job/get va custom.table dung id job dau tien tim thay');
ok(e.calls.every(c => c.opts.method === 'post' && c.opts.payload.access_token_v2 === KEY && c.url.indexOf(KEY) < 0 && c.opts.muteHttpExceptions === true), 'moi lan goi: POST, khoa trong body, khong trong URL');
ok(r.jobsFound === 2 && r.calls.jobs.paths['jobs'] === 'array[2]' && 'jobs[].custom_gia_tri_don_hang' in r.calls.jobs.paths, 'tra duong dan truong (ke ca truong tuy bien) cua danh sach job');
ok(Object.keys(e.props).join() === Object.keys(CFG).join() && e.props.BASE_API_KEY === KEY, 'khong ghi/doi Script Properties');

// che du lieu ca nhan
const dump = JSON.stringify(r);
ok(dump.indexOf(KEY) < 0, 'khong lo key');
['Nguyen Van A', '0912345678', 'Hang Bac', 'lan.cs'].forEach(x => ok(dump.indexOf(x) < 0, 'mau da che: khong con "' + x + '"'));
ok(/"status":"active"/.test(dump) && /"stage_id":31/.test(dump) && /"id":777/.test(dump), 'giu lai id/trang thai/giai doan de doi chieu');
ok(/"custom_gia_tri_don_hang":"4550000"/.test(dump) && /"coc":500000/.test(dump), 'giu gia tri tien (khoa gia/coc) de doi chieu cot gia tri don');
ok(/"created":"2026-12-01 10:00:00"/.test(dump), 'giu ngay gio');

// gioi han limit + ma luong sai
e = makeEnv(CFG); e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5', limit: 99 });
ok(e.calls.find(c => /workflow\/jobs/.test(c.url)).opts.payload.limit === 5, 'limit toi da 5');
e = makeEnv(CFG); e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5', limit: 0 });
ok(e.calls.find(c => /workflow\/jobs/.test(c.url)).opts.payload.limit === 3, 'limit 0 → mac dinh 3');
e = makeEnv(CFG); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5; drop' });
ok(r.ok === false && /Ma luong/.test(r.error) && e.calls.length === 0, 'ma luong khong phai so → bi tu choi truoc khi goi');

// khong co job → khong goi job/get; loi tung buoc khong lam hong buoc khac
e = makeEnv(CFG, (u, o) => /workflow\/jobs/.test(u) ? { code: 200, body: { code: 1, jobs: [] } } : defaultReply(u, o));
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5' });
ok(r.ok && r.jobsFound === 0 && !r.calls.jobGet && urls(e).indexOf('job/get') < 0, 'khong co job → khong goi job/get');
e = makeEnv(CFG, (u, o) => /workflow\/jobs/.test(u) ? { code: 403, body: '' } : defaultReply(u, o));
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5' });
ok(r.ok && /403/.test(r.calls.jobs.error) && r.calls.stages.paths && !r.calls.jobGet, 'workflow/jobs loi 403 → bao o buoc do, cac buoc khac van tra');
e = makeEnv(CFG, (u, o) => /workflows\/get/.test(u) ? { code: 401, body: '' } : defaultReply(u, o));
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5' });
ok(r.ok === false && /401/.test(r.error) && e.calls.length === 1, 'workflows/get loi → dung ngay');
e = makeEnv(CFG, () => ({ throw: 'Request failed access_token=' + KEY + ' xx ' + KEY }));
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5' });
ok(r.ok === false && JSON.stringify(r).indexOf(KEY) < 0, 'loi mang co chua key → bi che');
e = makeEnv(CFG, (u, o) => /workflow\/jobs/.test(u) ? { code: 200, body: { code: 1, jobs: [{ id: '12; x' }] } } : defaultReply(u, o));
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5' });
ok(urls(e).indexOf('job/get') < 0, 'id job la (khong phai so) → khong goi job/get');

// ham thuan
ok(JSON.stringify(e.run("_baseMaskSample_({name:'Tran Thi B',custom_sdt:'0987654321',status:'done',gia:'12000',n:5,ok:true,x:null,arr:[{content:'abc def'}]}, '', 0)")) === '{"name":"Tr***","custom_sdt":"09***","status":"done","gia":"12000","n":5,"ok":true,"x":null,"arr":[{"content":"ab***"}]}', '_baseMaskSample_: che chuoi, giu so/bool/null/khoa an toan (khoa sdt vẫn che)');
ok(e.run("_baseMaskSample_({sdt_value:'0912345678', phone_id:'0988111222', gia_value:'350000'}, '', 0).sdt_value") === '09***' && e.run("_baseMaskSample_({phone_id:'0988111222'}, '', 0).phone_id") === '09***' && e.run("_baseMaskSample_({gia_value:'350000'}, '', 0).gia_value") === '350000', 'khoa vua la "value/id" vua la SDT van bi che; tien thi giu');
ok(e.run("_baseFindList_({a:{b:[{id:1},{id:2}]}}, 0).length") === 2, '_baseFindList_ tim mang long trong 2 cap');
ok(e.run("_baseFindList_({a:[1,2],b:[]}, 0)") === null && e.run("_baseFindList_(null, 0)") === null, '_baseFindList_ khong co → null');
const deep = "{a:{b:{c:{d:[{id:1}]}}}}"; ok(e.run("_baseFindList_(" + deep + ", 0)") === null, '_baseFindList_ gioi han do sau 3');

console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-PROBE TESTS PASSED'); process.exit(fails ? 1 : 0);
