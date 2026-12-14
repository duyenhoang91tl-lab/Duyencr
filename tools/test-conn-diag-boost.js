#!/usr/bin/env node
// Test (jsdom) cho khu "⚡ Tang toc danh sach don" trong hop 🩺 Chan doan (js/59-conn-diag.js): Xem / Bat / Tat / Do thu bang adminKey, khong can may tinh.
// CAN: npm i jsdom (thieu thi tu bo qua).  node tools/test-conn-diag-boost.js
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/jt/node_modules/jsdom')); } catch (e2) { console.log('SKIP: chua cai jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'js', '59-conn-diag.js'), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('OK   ' + m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WORKER = 'https://cache.test';
function boot(handler, o) {
  o = o || {};
  const dom = new JSDOM('<!doctype html><body><div id="data-view"></div></body>', { url: 'https://crm.test/', runScripts: 'outside-only' });
  const w = dom.window, calls = [];
  w.eval("var gsUrl = '" + WORKER + "'; var WORKER_URL = '" + WORKER + "'; var allCustomers = [];");
  w.esc = (s) => String(s); w.toast = () => {}; w.confirm = () => (o.confirm !== false);
  w.localStorage.setItem('ome_sess_token', 'T'); w.localStorage.setItem('ome_sess_exp', String(Date.now() + 86400000));
  if (o.key) w.localStorage.setItem('ome_admin_key', o.key);
  w.eval("function _adminKeyGet(){ return localStorage.getItem('ome_admin_key') || ''; }");
  w.fetch = async (url, opts) => { calls.push({ url: String(url), opts: opts || {} }); const r = handler(String(url), opts || {}); if (r === 'abort') throw new Error('net::ERR'); return { ok: r.status === 200, status: r.status, headers: { get: (h) => (h === 'x-crm-cache' ? (r.cache || '') : null) }, text: async () => (typeof r.body === 'string' ? r.body : JSON.stringify(r.body)) }; };
  w.eval(code);
  return { w, d: w.document, calls };
}
const STATUS_OK = { on: true, gen: '3', err: null, configured: true, row: { key: 'donPhones', ok: true, n_bytes: 1800000, updated_at: 'x' }, ageSec: 120, acl: { key: 'acl', ok: true, n_bytes: 300, updated_at: 'x' }, aclAgeSec: 60 };
(async () => {
  // 1) ham dinh dang
  let t = boot(() => ({ status: 200, body: {} }));
  const fmt = (d) => t.w.eval('_cdBoostFmt_').call(null, d);
  let s = fmt(STATUS_OK);
  ok(/Công tắc: BẬT/.test(s) && /dùng được · 1\.7 MB · cách đây 2 phút/.test(s) && /acl\): ok/.test(s) && /Sẵn sàng/.test(s), 'dinh dang: BAT + ban sao dung duoc + acl ok -> bao San sang');
  s = fmt({ on: false, configured: true, row: null, acl: null }); ok(/TẮT/.test(s) && /chưa có/.test(s) && !/Sẵn sàng/.test(s), 'dinh dang: tat, chua co ban sao');
  s = fmt({ on: true, configured: true, row: { ok: false, n_bytes: 10 }, ageSec: 5, acl: { ok: true }, aclAgeSec: 1 }); ok(/đã huỷ/.test(s) && !/Sẵn sàng/.test(s), 'dinh dang: ban sao da huy (don vua doi) -> chua San sang');
  s = fmt({ on: false, configured: true, row: null, rowErr: 'HTTP 404 relation sb_blob' }); ok(/HTTP 404/.test(s), 'dinh dang: hien loi chua ap schema (rowErr)');
  s = fmt({ error: 'Can khoa quan tri (adminKey) cho thao tac Supabase.' }); ok(/Máy chủ báo lỗi/.test(s), 'dinh dang: loi tu may chu');
  s = fmt({ on: true, publish: { ok: true, bytes: 2500000 }, ms: 9000, status: STATUS_OK }); ok(/Đã bật và ghi bản sao \(2\.4 MB, mất 9 giây\)/.test(s), 'dinh dang: ket qua Bat');
  s = fmt({ on: true, publish: { ok: false, reason: 'don vua doi' }, status: STATUS_OK }); ok(/CHƯA ghi được bản sao: don vua doi/.test(s), 'dinh dang: Bat nhung ghi that bai -> noi ro');
  s = fmt({ on: false, status: { on: false, configured: true, row: null } }); ok(/Đã tắt và huỷ bản sao/.test(s), 'dinh dang: ket qua Tat');

  // 2) nut Xem: GET sbBlobStatus kem adminKey
  t = boot((u) => ({ status: 200, body: STATUS_OK }), { key: 'KEY1' }); t.w.eval('openConnDiag()'); await sleep(30);
  t.d.getElementById('cd-b-st').click(); await sleep(60);
  const g = t.calls.find((c) => /action=sbBlobStatus/.test(c.url));
  ok(g && /adminKey=KEY1/.test(g.url) && !g.opts.method, 'Xem: GET action=sbBlobStatus kem adminKey');
  ok(/Công tắc: BẬT/.test(t.d.getElementById('cd-b-msg').textContent), 'Xem: hien trang thai trong hop');
  // 3) nut Bat: POST sbBlobSet on:true
  t = boot((u, o) => ({ status: 200, body: { on: true, publish: { ok: true, bytes: 2000000 }, ms: 8000, status: STATUS_OK } }), { key: 'KEY1' }); t.w.eval('openConnDiag()'); await sleep(30);
  t.d.getElementById('cd-b-on').click(); await sleep(60);
  const p = t.calls.find((c) => c.opts.method === 'POST'), pb = p && JSON.parse(p.opts.body);
  ok(p && pb.action === 'sbBlobSet' && pb.on === true && pb.adminKey === 'KEY1', 'Bat: POST {action:sbBlobSet, on:true, adminKey}');
  ok(/Đã bật và ghi bản sao/.test(t.d.getElementById('cd-b-msg').textContent), 'Bat: hien ket qua');
  // 4) nut Tat: can xac nhan
  t = boot(() => ({ status: 200, body: { on: false, status: { on: false, configured: true } } }), { key: 'K', confirm: false }); t.w.eval('openConnDiag()'); await sleep(30);
  t.d.getElementById('cd-b-off').click(); await sleep(40); ok(!t.calls.some((c) => c.opts.method === 'POST'), 'Tat: bam Huy o hop xac nhan -> KHONG gui');
  t = boot(() => ({ status: 200, body: { on: false, status: { on: false, configured: true } } }), { key: 'K' }); t.w.eval('openConnDiag()'); await sleep(30);
  t.d.getElementById('cd-b-off').click(); await sleep(60); const po = t.calls.find((c) => c.opts.method === 'POST');
  ok(po && JSON.parse(po.opts.body).on === false, 'Tat: xac nhan -> POST on:false');
  // 5) sai khoa -> xoa khoa da luu de nhap lai
  t = boot(() => ({ status: 200, body: { error: 'Can khoa quan tri (adminKey) cho thao tac Supabase.' } }), { key: 'SAI' }); t.w.eval('openConnDiag()'); await sleep(30);
  t.d.getElementById('cd-b-st').click(); await sleep(60);
  ok(!t.w.localStorage.getItem('ome_admin_key') && /Đã xoá khoá đã lưu/.test(t.d.getElementById('cd-b-msg').textContent), 'sai adminKey: bao loi + xoa khoa da luu');
  // 6) chua co khoa (nguoi dung huy o prompt) -> khong goi mang
  t = boot(() => ({ status: 200, body: {} })); t.w.eval('openConnDiag()'); await sleep(30);
  const n0 = t.calls.length; t.d.getElementById('cd-b-on').click(); await sleep(40);
  ok(/Cần khoá quản trị/.test(t.d.getElementById('cd-b-msg').textContent) && !t.calls.slice(n0).some((c) => c.opts.method === 'POST'), 'khong co adminKey: khong gui, huong dan nhap khoa');
  // 7) loi mang / khong phai JSON
  t = boot(() => 'abort', { key: 'K' }); t.w.eval('openConnDiag()'); await sleep(30); t.d.getElementById('cd-b-st').click(); await sleep(60);
  ok(/Lỗi mạng/.test(t.d.getElementById('cd-b-msg').textContent), 'loi mang: hien thong bao, khong vo');
  t = boot((u) => (/sbBlobStatus/.test(u) ? { status: 200, body: '<html>Bad gateway</html>' } : { status: 200, body: {} }), { key: 'K' }); t.w.eval('openConnDiag()'); await sleep(30); t.d.getElementById('cd-b-st').click(); await sleep(60);
  ok(/không phải JSON/.test(t.d.getElementById('cd-b-msg').textContent), 'phan hoi khong phai JSON: bao ro');
  // 8) Do thu: goi donPhones 2 lan qua Worker kem token, nhan ra NATIVE-BLOB
  t = boot((u) => (/action=donPhones/.test(u) ? { status: 200, body: { phones: ['1'] }, cache: 'NATIVE-BLOB' } : { status: 200, body: {} }), { key: 'K' }); t.w.eval('openConnDiag()'); await sleep(30);
  t.calls.length = 0; t.d.getElementById('cd-b-ms').click(); await sleep(120);
  const dp = t.calls.filter((c) => /action=donPhones/.test(c.url));
  ok(dp.length === 2 && /token=T/.test(dp[0].url) && dp[0].url.indexOf(WORKER) === 0, 'Do thu: goi donPhones 2 lan qua Worker kem token');
  ok(/cache=NATIVE-BLOB/.test(t.d.getElementById('cd-b-msg').textContent) && /ĐANG CHẠY QUA SUPABASE/.test(t.d.getElementById('cd-b-msg').textContent), 'Do thu: nhan ra NATIVE-BLOB');
  t = boot((u) => (/action=donPhones/.test(u) ? { status: 200, body: { phones: [] }, cache: 'MISS' } : { status: 200, body: {} }), { key: 'K' }); t.w.eval('openConnDiag()'); await sleep(30);
  t.d.getElementById('cd-b-ms').click(); await sleep(120); ok(/Chưa qua Supabase/.test(t.d.getElementById('cd-b-msg').textContent), 'Do thu: MISS -> bao chua qua Supabase');
  // 9) khong dong thoi hai lenh (bam nhanh 2 lan)
  let n = 0; t = boot(() => { n++; return { status: 200, body: STATUS_OK }; }, { key: 'K' }); t.w.eval('openConnDiag()'); await sleep(30); n = 0;
  t.d.getElementById('cd-b-st').click(); t.d.getElementById('cd-b-st').click(); await sleep(80);
  ok(t.calls.filter((c) => /sbBlobStatus/.test(c.url)).length === 1, 'bam nhanh 2 lan chi gui 1 yeu cau');
  // 11) nhip tim: hien trang thai + ket qua cai tu dong
  s = fmt(Object.assign({}, STATUS_OK, { heartbeat: 0 })); ok(/Nhịp tim 5 phút.*CHƯA cài — bấm “Bật”/.test(s), 'dinh dang: chua cai nhip tim -> nhac bam Bat');
  s = fmt(Object.assign({}, STATUS_OK, { heartbeat: 1 })); ok(/Nhịp tim 5 phút.*đã cài/.test(s) && !/CHƯA cài/.test(s), 'dinh dang: da cai nhip tim');
  s = fmt(Object.assign({}, STATUS_OK, { heartbeatErr: 'Authorization required' })); ok(/không kiểm tra được \(Authorization required\)/.test(s), 'dinh dang: khong doc duoc trigger -> noi ro');
  s = fmt({ on: true, publish: { ok: true, bytes: 2000000 }, trigger: 'Da tao trigger sbNhipTimTick_ chay moi 5 phut.', status: STATUS_OK }); ok(/⏱ Da tao trigger/.test(s), 'ket qua Bat: bao da tao trigger nhip tim');
  s = fmt({ on: true, publish: { ok: true, bytes: 2000000 }, trigger: 'LOI cai nhip tim: khong du quyen', status: STATUS_OK }); ok(/⚠ LOI cai nhip tim: khong du quyen/.test(s), 'ket qua Bat: loi cai nhip tim hien ro');
  s = fmt({ on: false, status: { on: false, configured: true } }); ok(/Đã tắt và huỷ bản sao/.test(s) && !/⏱/.test(s), 'ket qua Tat: khong co dong trigger');
  // 10) goi y 0 khach: dung SO KHACH HIEN TAI, khong dung anh chup luc dau (bao dong gia tren 4G cham)
  {
    const mk = (cust) => { const b = boot((u) => ({ status: 200, body: { rows: [{}, {}] } }), { key: 'K' }); b.w.eval('var customerMap = {}; var cskhData = {}; var _autoSyncFailCount = 0; var _careSince = ""; var _cskhFailCount = 0; allCustomers = ' + JSON.stringify(cust)); return b; };
    let b = mk([]);
    // gia lap: luc chup anh dau 0 khach, ngay sau do trang tai xong (da co 3 khach) truoc buoc ket luan
    b.w.eval("var __first = true; var __orig = _cdState; _cdState = function(){ var r = __orig(); if (__first) { __first = false; allCustomers = [{},{},{}]; } return r; };");
    const rep = await b.w.eval('_cdRun(false, document.createElement("pre"))');
    ok(/bây giờ đã có 3 khách/.test(rep) && !/bộ nhớ trang vẫn 0 khách/.test(rep), 'luc dau 0 khach, cuoi da co khach -> KHONG bao loi phia trang');
    b = mk([]); b.w.eval("_gsNetLog.push({ t: Date.now(), a: 'donPhones' });");
    const rep2 = await b.w.eval('_cdRun(false, document.createElement("pre"))');
    ok(/Trang vẫn đang tải \(1 yêu cầu còn chờ/.test(rep2) && !/bộ nhớ trang vẫn 0 khách/.test(rep2), 'con request cho + 0 khach -> chua ket luan');
    b = mk([]); const rep3 = await b.w.eval('_cdRun(false, document.createElement("pre"))');
    ok(/bộ nhớ trang vẫn 0 khách → lỗi xử lý phía trang/.test(rep3), 'het cho ma van 0 khach -> van bao loi that');
  }
  if (fails) { console.error(fails + ' test FAIL'); process.exit(1); }
  console.log('ALL CONN DIAG BOOST TESTS PASSED');
})();
