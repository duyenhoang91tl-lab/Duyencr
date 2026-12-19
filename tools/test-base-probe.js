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
ok(r.ok && urls(e).join() === 'workflows/get,workflow/stages,workflow/jobs,job/get,job/custom.table,workflow/jobs,workflow/jobs', 'goi du endpoint theo thu tu (5 + 2 lan loc done/failed): ' + urls(e).join());
const P = n => e.calls.find(c => c.url.endsWith(n)).opts.payload;
ok(P('workflow/stages').id === '5' && P('workflow/jobs').id === '5' && P('workflow/jobs').limit === 3, 'stages/jobs dung id luong, limit mac dinh 3');
ok(P('job/get').id === '777' && P('job/custom.table').id === '777', 'job/get va custom.table dung id job dau tien tim thay');
ok(e.calls.every(c => c.opts.method === 'post' && c.opts.payload.access_token_v2 === KEY && c.url.indexOf(KEY) < 0 && c.opts.muteHttpExceptions === true), 'moi lan goi: POST, khoa trong body, khong trong URL');
ok(r.jobsFound === 2 && r.calls.jobs.paths['jobs'] === 'array[2]' && 'jobs[].custom_gia_tri_don_hang' in r.calls.jobs.paths, 'tra duong dan truong (ke ca truong tuy bien) cua danh sach job');
ok(Object.keys(e.props).join() === Object.keys(CFG).join() && e.props.BASE_API_KEY === KEY, 'khong ghi/doi Script Properties');

// che du lieu ca nhan
const dump = JSON.stringify(r);
ok(dump.indexOf(KEY) < 0, 'khong lo key');
['Nguyen Van A', '0912345678', 'Hang Bac'].forEach(x => ok(dump.indexOf(x) < 0, 'mau da che: khong con "' + x + '"'));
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

// ── B3a: hinh dang van ban + tom tat job (biet dinh dang name/title/content ma khong lo du lieu khach)
const SH = (v, n) => JSON.parse(makeEnv(CFG).run('JSON.stringify(_baseTextShape_(' + JSON.stringify(v) + ',' + (n || 25) + '))'));
let sh = SH('<p>Mã đơn: DH12345</p><p>Khách: Nguyễn Văn An - 0912345678</p><p>Sản phẩm: Nhẫn vàng 9999 x1</p><br>Tổng: 17.730.000đ<div>&nbsp;Địa chỉ: 12 Hàng Bạc, Hà Nội</div>');
ok(sh.length === 5 && sh[0] === 'Mã đơn: AA99999' && sh[3] === 'Tổng: 99.999.999a', 'tach dong theo the HTML, giu nhan, so → 9, chu → a/A: ' + JSON.stringify(sh));
const shj = JSON.stringify(sh);
['Nguyễn', 'Văn', '0912345678', '12345', 'Hàng Bạc', 'Hà Nội', '17.730.000'].forEach(x => ok(shj.indexOf(x) < 0, 'hinh dang khong con "' + x + '"'));
ok(sh[2].indexOf('Sản phẩm: Nhẫn') === 0, 'tu khoa mau (San pham, Nhan) duoc giu: ' + sh[2]);
ok(JSON.stringify(SH('0912345678', 2)) === '["9999999999"]', 'SDT tran (name) → 9999999999, giu do dai');
ok(SH('Nguyễn Thị Hoa: 5 triệu')[0].indexOf('Nguyễn') < 0, 'nhan la ten rieng nhieu tu van bi che neu khong nam trong tu khoa mau');
ok(SH('Số điện thoại 0912345678: x')[0].indexOf('0912345678') < 0, 'so trong nhan → khong giu nhan, khong lo so');
ok(SH('a\n\n  \nb\nc\nd', 2).length === 2 && SH(null).length === 0 && SH('').length === 0, 'gioi han so dong, rong → []');
ok(SH('x'.repeat(300))[0].length <= 91, 'cat dong dai');
const BR = j => JSON.parse(makeEnv(CFG).run('JSON.stringify(_baseJobBrief_(' + JSON.stringify(j) + '))'));
const b1 = BR({ id: '3709242', status: '-10', state: 'failed', stage_export: { name: 'Failed', metatype: 'failed' }, since: '1797440400', finish_at: '1797575179', data: { counter_code: '984T12/2026' }, on_failed: { failed_name: 'Khách hủy đơn' },
  creator_username: 'menbui2002', username: 'thuy1995', stats: { files: 3 }, name: '0912345678', title: 'Tổng giá trị 17.730.000', content: '<p>Khách: An 0912345678</p>',
  form: [{ id: 'kenh_ban', type: 'select', value: 'Fb Phạm Thu Hiền' }, { id: 'sale', type: 'select-m', value: 'a, b' }, { id: 'tong', type: 'int', value: '17730000' }, { id: 'ghi_chu', type: 'text', value: 'Giao cho An 0912345678' }] });
ok(b1.id === '3709242' && b1.status === '-10' && b1.state === 'failed' && b1.stage === 'Failed' && b1.created === '1797440400' && b1.finish === '1797575179' && b1.counter === '984T12/2026' && b1.failed === 'Khách hủy đơn', 'brief: id/status/state/giai doan/ngay/ma bo dem/ly do huy giu nguyen');
ok(b1.creator === 'menbui2002' && b1.assignee === 'thuy1995' && b1.files === 3, 'brief: nguoi tao/giao (username nhan vien) giu de anh xa');
ok(b1.form[0].value === 'Fb Phạm Thu Hiền' && b1.form[2].value === '17730000' && b1.form[3].value === undefined && JSON.stringify(b1.form[3].shape).indexOf('0912345678') < 0, 'brief form: select/int giu gia tri; text chi tra hinh dang');
ok(b1.name[0] === '9999999999' && JSON.stringify(b1).indexOf('0912345678') < 0, 'brief: SDT khach khong lo o name/content/form');
const bE = BR({}); ok(bE.id === '' && bE.files === null && Array.isArray(bE.form) && bE.form.length === 0 && bE.content.length === 0, 'brief job rong → khong loi');
e = makeEnv(CFG); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5' });
const jc = e.calls.filter(c => /workflow\/jobs/.test(c.url)).map(c => c.opts.payload);
ok(jc.length === 3 && jc[0].status === undefined && jc[1].status === 'done' && jc[1].limit === 2 && jc[2].status === 'failed', 'goi workflow/jobs 3 lan: khong loc, done, failed (limit 2)');
ok(r.briefs && r.briefs.all.length === 2 && Array.isArray(r.briefs.done) && Array.isArray(r.briefs.failed) && r.briefs.all[0].id === '777', 'probe tra briefs all/done/failed');
const dump2 = JSON.stringify(r);
['Nguyen Van A', '0912345678', 'Hang Bac', 'HD12345'].forEach(x => ok(dump2.indexOf(x) < 0, 'probe sau B3a van khong lo "' + x + '"'));
e = makeEnv(CFG, (url, opts) => /workflow\/jobs/.test(url) && (opts.payload || {}).status ? { code: 200, body: { code: 0, message: 'access_token_v2_insufficient_scopes' } } : defaultReply(url, opts));
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', workflowId: '5' });
ok(r.ok && r.briefs.done.error && /pham vi/.test(r.briefs.done.error) && r.briefs.all.length === 2, 'loi o lan loc done/failed → bao trong briefs, khong lam hong ca lenh');

// ── Kiem tra 1 don theo ma job (don 3711502: quet ra khong co gia tri don)
const JOBX = { id: '3711502', name: 'Nguyen Van A 0912345678', workflow_id: '12747', workflow_export: { id: '12747', name: 'DON CAC KENH' }, status: '0', state: 'active', stage_export: { name: 'Giai doan 2', metatype: 'active' }, since: '1797581299', creator_username: 'menbui2002', username: 'thuy1995',
  title: '<p>Tổng giá trị đơn hàng (ko ship): 3,000,000 ₫</p><p>Giá trị cọc: 500,000</p><p>SĐT: 0912345678</p><p>Địa chỉ: 12 Hàng Bạc</p>', content: 'Ghi chu rieng', form: [{ id: 'kenh_ban', type: 'select', value: 'Page HT3' }, { id: 'sale', type: 'select-m', value: 'menbui2002' }], data: { counter_code: '1001T12/2026' } };
const chkReply = (listTitle) => (url, opts) => /job\/get/.test(url) ? { code: 200, body: { code: 1, job: JOBX } }
  : /workflow\/jobs/.test(url) ? { code: 200, body: { code: 1, jobs: [Object.assign({}, JOBX, { title: listTitle })] } } : defaultReply(url, opts);
e = makeEnv(CFG, chkReply('<p>Tổng số tiền cần thanh toán: 3,500,000</p>'));
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(r.ok && r.id === '3711502' && r.workflowId === '12747' && r.workflowName === 'DON CAC KENH', 'kiem tra don: tra ma luong + ten luong');
ok(urls(e).slice(0, 2).join() === 'job/get,workflow/jobs' && e.calls[0].opts.payload.id === '3711502' && e.calls[1].opts.payload.q === 'Nguyen Van A 0912345678' && e.calls[1].opts.payload.id === '12747', 'goi job/get roi workflow/jobs (q = name) de so voi ban trong danh sach');
ok(r.mapped.giaTriDon === 3000000 && r.mapped.coc === '' && r.mapped.kenhBan === 'Page HT3' && r.mapped.saleBan === 'menbui2002' && r.mapped.coSdt === true && r.mapped.maBoDem === '1001T12/2026', 'ket qua anh xa cua job/get: gia tri don 3.000.000 tu title, kenh, sale, ma bo dem');
ok(r.moneySources.formField === null && r.moneySources.titleMoney === 3000000 && r.moneySources.moneyLines.length === 2 && r.moneySources.moneyLines[0].label === 'Tổng giá trị đơn hàng (ko ship)' && /3,000,000/.test(r.moneySources.moneyLines[0].value) && r.moneySources.moneyLines[1].label === 'Giá trị cọc', 'liet ke dong tien o title (nhan + so tien), khong lay dong SDT/dia chi: ' + JSON.stringify(r.moneySources.moneyLines));
ok(r.inList.found === true && r.inList.titleMoney === '' && r.inList.mappedGiaTriDon === '' && r.inList.formField === false, 'so voi danh sach: tim thay job nhung title trong danh sach KHONG co dong gia tri don → bat dung loi danh-sach-khac-job/get');
const dumpC = JSON.stringify(r);
['0912345678', 'Nguyen Van A', 'Hàng Bạc', 'Hang Bac', KEY].forEach(x => ok(dumpC.indexOf(x) < 0, 'kiem tra don khong lo "' + x + '"'));
ok(r.warns.some(w => /lay tu title/.test(w)) && r.titleShape.length === 4 && r.titleShape[0].indexOf('Tổng giá trị đơn hàng (ko ship):') === 0 && r.titleShape[0].indexOf('3,000') < 0, 'canh bao + hinh dang title (nhan "ko ship" giu, so che)');
e = makeEnv(CFG, (url, opts) => /job\/get/.test(url) ? { code: 200, body: { code: 1, job: Object.assign({}, JOBX, { title: 'Khong co tien', form: [{ id: 'tong_gia_tri_don_hang_ko_ship', type: 'int', value: '3000000' }] }) } } : /workflow\/jobs/.test(url) ? { code: 200, body: { code: 0, message: 'access_token_v2_insufficient_scopes' } } : defaultReply(url, opts));
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(r.ok && r.mapped.giaTriDon === 3000000 && r.moneySources.formField.value === '3000000' && r.inList.error && /pham vi/.test(r.inList.error), 'gia tri o truong form van ra; loi o buoc so danh sach chi ghi trong inList');
e = makeEnv(CFG); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '37; drop' });
ok(r.ok === false && /Ma job/.test(r.error) && e.calls.length === 0, 'ma job khong phai so → tu choi truoc khi goi Base');
e = makeEnv(CFG, (url) => /job\/get/.test(url) ? { code: 200, body: { code: 1 } } : { code: 404, body: '' });
r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '999' });
ok(r.ok === false && /khong tra ve job/.test(r.error), 'Base khong tra job → bao ro');
e = makeEnv(CFG); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN2', jobId: '3711502' });
ok(r.code === 'FORBIDDEN' && e.calls.length === 0, 'kiem tra don van chi duyenht');

// ── BINH LUAN (Duyen 2026-12-19): hinh dang that tu mau job 3697982 — binh luan = `posts` cua job/post/load; hid cho comment/load = hid CUA BAI DANG
const CMT = 'Khach Nguyen Van A 0912345678 o 12 Hàng Bạc hoi lai';
const P1 = { id: '7001', gid: 70010024, hid: 'NzAwMS5wb3N0cw', user_id: '5', username: 'thuy1995', since: '1797663110', title: 'note', content: '<p>' + CMT + '</p>', stats: { likes: 0, comments: 0 }, attachments: [], type: 'post', metatype: 'file' };
const P2 = { id: '7002', hid: 'NzAwMi5wb3N0cw', username: 'menbui2002', since: '1797488977', title: 'note', content: CMT, stats: { likes: 2, comments: 3 }, attachments: [{ id: 'A', name: 'anh1.jpg', image: 1, size: 123, url: 'https://cdn.base.vn/a.jpg', download: 'https://cdn.base.vn/d?token=SECRET' }, { name: 'tep.pdf', size: 9, url: 'http://khong-https/x.pdf' }] };
const REALISH = (posts) => ({ code: 1, message: 'ok', data: null, origin: { id: '3711502', stats: { notes: 5, posts: 6, files: 1, likes: 0 }, todos: [{ id: '2723914', name: 'x' }], moves: [{ id: '19249980' }] }, posts });
const cmtReply = (o) => (url, opts) => /job\/get/.test(url) ? { code: 200, body: { code: 1, job: JOBX, activities: o.act === undefined ? [{ id: '5', type: 'comment', content: CMT, username: 'thuy1995' }, { id: '6', content: CMT }, { id: '7', content: CMT }, { id: '8', content: CMT }] : o.act } }
  : /job\/post\/load/.test(url) ? ((opts.payload || {}).last_id ? (o.older || { code: 200, body: REALISH([P1, P2]) }) : (o.post || { code: 200, body: REALISH([P1, P2]) }))
  : /job\/comment\/load/.test(url) ? (o.cmt || { code: 200, body: { code: 1, comments: [{ id: '9', content: CMT, username: 'menbui2002' }] } })
  : /workflow\/jobs/.test(url) ? { code: 200, body: { code: 1, jobs: [JOBX] } } : defaultReply(url, opts);
e = makeEnv(CFG, cmtReply({})); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(urls(e).join() === 'job/get,workflow/jobs,job/post/load,job/comment/load,job/post/load', 'kiem tra don: job/get, workflow/jobs, post/load, comment/load, post/load (trang cu hon) — chi doc');
let pc = e.calls.filter(c => /post\/load|comment\/load/.test(c.url));
ok(pc[0].opts.payload.id === '3711502' && !('last_id' in pc[0].opts.payload) && pc[1].opts.payload.hid === 'NzAwMi5wb3N0cw' && r.comments.commentLoad.hid === 'NzAwMi5wb3N0cw' && r.comments.commentLoad.hidFrom === 'baiDangCoBinhLuan', 'comment/load nhan hid CUA BAI DANG co binh luan con (khong phai id todo 2723914 nhu ban loi cu)');
ok(pc[1].opts.payload.hid !== '2723914' && pc[1].opts.payload.hid !== '7002' && pc[2].opts.payload.last_id === '7002' && pc[2].opts.payload.id === '3711502', 'hid KHONG lay id todo/bai dang; trang cu hon gui last_id = id bai cuoi (7002)');
ok(pc.every(c => c.opts.payload.access_token_v2 === KEY && c.url.indexOf(KEY) < 0 && !('method' in c.opts.payload) && !('position' in c.opts.payload)), 'khoa trong body; KHONG doan method/position');
ok(r.comments.postsInfo.got === 2 && r.comments.postsInfo.total === 6 && r.comments.olderPage.lastId === '7002' && r.comments.olderPage.count === 2 && r.comments.olderPage.moi === 0 && r.comments.olderPage.ids.join() === '7001,7002', 'postsInfo (doc 2 / tong 6) + olderPage (so luong, id, bao 0 bai MOI khi trang sau lap lai)');
ok(Object.keys(r.comments.postLoad.paths).some(k => /^posts\[\]\.content/.test(k)) && Object.keys(r.comments.commentLoad.result.paths).some(k => /comments/.test(k)) && r.comments.activities.count === 4, 'van tra hinh dang post/load + comment/load + dem activities');
const dumpM = JSON.stringify(r); ['0912345678', 'Nguyen Van A', 'Hàng Bạc', 'Hang Bac', KEY, 'SECRET'].forEach(x => ok(dumpM.indexOf(x) < 0, 'hinh dang binh luan khong lo "' + x + '"'));
ok(r.ok === true && r.mapped.giaTriDon === 3000000, 'ket qua kiem tra don cu van nguyen');
// trang cu hon co bai moi
e = makeEnv(CFG, cmtReply({ older: { code: 200, body: REALISH([P2, Object.assign({}, P1, { id: '6500' })]) } })); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(r.comments.olderPage.moi === 1 && r.comments.olderPage.ids.join() === '7002,6500', 'trang cu hon tra bai moi 6500 → moi = 1');
e = makeEnv(CFG, cmtReply({ older: { code: 200, body: { code: 0, message: 'access_token_v2_insufficient_scopes' } } })); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(r.ok && r.comments.olderPage.error && /pham vi/.test(r.comments.olderPage.error), 'trang cu hon loi → ghi loi, khong lam hong ca lenh');
// chon hid: khong bai nao co binh luan con → bai dau tien; khong co bai → ma job; hid chua ky tu la → ma job
e = makeEnv(CFG, cmtReply({ post: { code: 200, body: REALISH([P1, Object.assign({}, P2, { stats: { comments: 0 } })]) } })); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(r.comments.commentLoad.hid === 'NzAwMS5wb3N0cw' && r.comments.commentLoad.hidFrom === 'baiDangDauTien', 'khong bai nao co binh luan con → hid cua bai dang dau tien');
e = makeEnv(CFG, cmtReply({ post: { code: 200, body: REALISH([]) } })); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(r.comments.commentLoad.hid === '3711502' && r.comments.commentLoad.hidFrom === 'maJob' && r.comments.postsInfo.got === 0 && !r.comments.olderPage && urls(e).length === 4, 'khong co bai dang → hid = ma job, khong goi trang cu hon');
e = makeEnv(CFG, cmtReply({ post: { code: 200, body: REALISH([Object.assign({}, P1, { hid: 'x; drop' })]) } })); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(e.calls.filter(c => /comment\/load/.test(c.url))[0].opts.payload.hid === '3711502', 'hid chua ky tu la → khong gui, dung ma job');
e = makeEnv(CFG, cmtReply({ post: { code: 200, body: { code: 0, message: 'access_token_v2_insufficient_scopes' } } })); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(r.ok && r.comments.postLoad.error && /pham vi/.test(r.comments.postLoad.error) && r.comments.commentLoad.hid === '3711502' && r.mapped.giaTriDon === 3000000, 'post/load loi pham vi → bao, van thu comment/load, ket qua chinh khong hong');
e = makeEnv(CFG, cmtReply({ cmt: { code: 200, body: { code: 0, message: 'missing param method' } } })); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(r.ok && /method/.test(r.comments.commentLoad.result.error), 'comment/load bao thieu tham so → ghi nguyen thong diep');
e = makeEnv(CFG, (url, opts) => /post\/load/.test(url) ? { throw: 'Request failed access_token_v2=' + KEY } : cmtReply({})(url, opts)); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' });
ok(r.ok && JSON.stringify(r).indexOf(KEY) < 0 && r.comments.postLoad.error, 'loi mang o post/load chua khoa → khong lo khoa, khong nem');
e = makeEnv(CFG, cmtReply({ act: null })); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN', jobId: '3711502' }); ok(r.comments.activities === null, 'job/get khong co activities → null');
e = makeEnv(CFG, cmtReply({})); r = e.post('baseJobsProbe_', { token: 'TOK-ADMIN2', jobId: '3711502' }); ok(r.code === 'FORBIDDEN' && e.calls.length === 0, 'binh luan: admin khac van khong goi Base');

// ── _basePostsFromJson_ (ham thuan)
const PF = (j) => JSON.parse(makeEnv(CFG).run('JSON.stringify(_basePostsFromJson_(' + JSON.stringify(j) + '))'));
let ps = PF(REALISH([P1, P2, { content: 'khong id' }, null]));
ok(ps.length === 2 && ps[0].id === '7001' && ps[0].hid === 'NzAwMS5wb3N0cw' && ps[0].username === 'thuy1995' && ps[0].text === CMT && ps[0].since === 1797663110 && /^\d\d\/\d\d\/\d{4} \d\d:\d\d$/.test(ps[0].at), 'posts: bo muc khong id/null; HTML → chu thuong; unix → gio VN; giu hid/username');
ok(ps[1].likes === 2 && ps[1].comments === 3 && ps[1].files.length === 2 && ps[1].files[0].name === 'anh1.jpg' && ps[1].files[0].image === true && ps[1].files[0].url === 'https://cdn.base.vn/a.jpg' && ps[1].files[1].url === '' && JSON.stringify(ps).indexOf('SECRET') < 0, 'posts: dem like/binh luan con; file chi giu ten/anh/size + url https (KHONG lay link download co token, bo link http)');
ok(PF(null).length === 0 && PF({}).length === 0 && PF({ posts: 'x' }).length === 0 && PF({ posts: {} }).length === 0, 'posts: rong / sai kieu → []');
ok(PF({ posts: [Object.assign({}, P1, { attachments: new Array(15).fill({ name: 'f', url: 'https://a/b' }) })] })[0].files.length === 10, 'posts: toi da 10 file/bai');
ok(PF({ posts: [Object.assign({}, P1, { content: 'x'.repeat(9000) })] })[0].text.length === 4000, 'posts: noi dung cat 4000 ky tu');

// ── action baseJobPosts
const jp = (e2, d) => JSON.parse(e2.run('baseJobPosts_(' + JSON.stringify(d) + ')').getContent());
e = makeEnv(CFG, cmtReply({})); ok(jp(e, {}).code === 'AUTH' && jp(e, { token: 'TOK-ADMIN2', jobId: '1' }).code === 'FORBIDDEN' && e.calls.length === 0, 'baseJobPosts: khong token → AUTH; admin khac → FORBIDDEN; khong goi Base');
e = makeEnv({}); ok(/Chua gan/.test(jp(e, { token: 'TOK-ADMIN', jobId: '1' }).error) && e.calls.length === 0, 'baseJobPosts: chua gan API → bao');
for (const bad of ['', 'abc', '12; drop', '1234567890123456']) { e = makeEnv(CFG, cmtReply({})); const x = jp(e, { token: 'TOK-ADMIN', jobId: bad }); ok(x.ok === false && /Ma job/.test(x.error) && e.calls.length === 0, 'baseJobPosts: ma job "' + bad + '" → tu choi truoc khi goi Base'); }
// trang 1: 2 bai; trang 2 (last_id=7002): 1 bai moi; trang 3 (last_id=6500) lap lai → dung
e = makeEnv(CFG, (url, opts) => { const li = (opts.payload || {}).last_id; return { code: 200, body: REALISH(!li ? [P1, P2] : li === '7002' ? [P2, Object.assign({}, P1, { id: '6500', hid: 'NjUwMC5wb3N0cw' })] : [Object.assign({}, P1, { id: '6500' })]) }; });
let x = jp(e, { token: 'TOK-ADMIN', jobId: '3711502' });
ok(x.ok && x.got === 3 && x.total === 6 && x.pages === 3 && x.posts.map(p => p.id).join() === '7001,7002,6500' && !x.partial, 'phan trang: 3 trang, khu trung theo id, dung khi khong co bai moi; dem got/total');
ok(e.calls.map(c => (c.opts.payload.last_id || '-')).join() === '-,7002,6500' && e.calls.every(c => /job\/post\/load$/.test(c.url) && c.opts.payload.id === '3711502' && c.opts.payload.access_token_v2 === KEY), 'moi trang goi job/post/load; last_id = id bai cuoi cua trang truoc; khong goi comment/load');
ok(x.posts[0].text === CMT && JSON.stringify(x).indexOf(KEY) < 0, 'tra noi dung that cho chu (duyenht), khong lo khoa');
// toi da 5 trang du moi trang deu co bai moi
let n = 0; e = makeEnv(CFG, () => ({ code: 200, body: REALISH([Object.assign({}, P1, { id: String(9000 + (n++)) })]) })); x = jp(e, { token: 'TOK-ADMIN', jobId: '1' }); ok(x.pages === 5 && x.got === 5 && e.calls.length === 5, 'toi da 5 trang/lan (chong lap vo han)');
// toi da 100 bai
e = makeEnv(CFG, () => ({ code: 200, body: REALISH(Array.from({ length: 80 }, (_, i) => Object.assign({}, P1, { id: String(100 + (n++)) }))) })); x = jp(e, { token: 'TOK-ADMIN', jobId: '1' }); ok(x.got === 100 && x.pages === 2, 'toi da 100 bai (cat sau trang thu 2)');
// loi trang dau → ok false; loi trang sau → partial
e = makeEnv(CFG, () => ({ code: 200, body: { code: 0, message: 'access_token_v2_insufficient_scopes' } })); x = jp(e, { token: 'TOK-ADMIN', jobId: '1' }); ok(x.ok === false && /pham vi/.test(x.error), 'loi o trang dau → ok:false + thong bao');
e = makeEnv(CFG, (url, opts) => (opts.payload || {}).last_id ? { throw: 'mang ' + KEY } : { code: 200, body: REALISH([P1, P2]) }); x = jp(e, { token: 'TOK-ADMIN', jobId: '1' }); ok(x.ok === true && x.partial === true && x.got === 2 && JSON.stringify(x).indexOf(KEY) < 0, 'loi o trang sau → giu bai da doc, partial:true, khong lo khoa');
// khong co bai nao
e = makeEnv(CFG, () => ({ code: 200, body: REALISH([]) })); x = jp(e, { token: 'TOK-ADMIN', jobId: '1' }); ok(x.ok && x.got === 0 && x.pages === 1 && Array.isArray(x.posts), 'job khong co bai dang → ok, got 0, 1 trang');
// dinh tuyen doPost
e = makeEnv(CFG, cmtReply({})); const rt = JSON.parse(e.run('doPostCore_(' + JSON.stringify({ postData: { contents: JSON.stringify({ action: 'baseJobPosts', token: 'TOK-ADMIN', jobId: '3711502' }) } }) + ')').getContent()); ok(rt.ok === true && rt.got === 2, 'doPost dinh tuyen baseJobPosts');
ok(JSON.parse(e.run('doPostCore_(' + JSON.stringify({ postData: { contents: JSON.stringify({ action: 'baseJobPosts', jobId: '1' }) } }) + ')').getContent()).code === 'AUTH', 'qua doPost: khong token → AUTH');

console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-PROBE TESTS PASSED'); process.exit(fails ? 1 : 0);
