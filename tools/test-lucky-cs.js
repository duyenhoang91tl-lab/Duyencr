#!/usr/bin/env node
// Test luckycs.html (trang TỐI GIẢN cho CS tạo mã bốc thăm). Cần jsdom (deploy-web đã cài: npm i --no-save jsdom@24).
// Chạy: node tools/test-lucky-cs.js -> "ALL LUCKY-CS TESTS PASSED".
const fs = require('fs'), path = require('path');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require(process.env.JSDOM_PATH || '/tmp/jd/node_modules/jsdom')); } catch (e2) { console.log('SKIP: chua cai jsdom'); process.exit(0); } }
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const html = fs.readFileSync(process.env.LC_FILE || path.join(__dirname, '..', 'luckycs.html'), 'utf8');
const tick = (ms) => new Promise(r => setTimeout(r, ms || 20));
async function boot(handler, store, mut) {
  const calls = [];
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.com/luckycs.html' });
  const w = dom.window;
  Object.keys(store || {}).forEach(k => w.localStorage.setItem(k, store[k]));
  w.fetch = (url, opt) => { const body = opt && opt.body ? JSON.parse(opt.body) : null; calls.push(body); return Promise.resolve({ json: () => Promise.resolve(handler(body)) }); };
  let copied = ''; Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: (t) => { copied = t; return Promise.resolve(); } } });
  let code = Array.from(w.document.scripts).map(s => s.textContent).join('\n'); if (mut) code = mut(code); w.eval(code);
  return { w, d: w.document, calls, copied: () => copied };
}
const submit = (d, id) => d.getElementById(id).dispatchEvent(new d.defaultView.Event('submit', { cancelable: true, bubbles: true }));
const OKRES = { ok: true, batchId: 'B1', codes: ['T12-AAAAAA', 'T12-BBBBBB'], text: 'Mã của bạn: T12-AAAAAA, T12-BBBBBB' };
(async () => {
  // tĩnh
  ok(/name="robots" content="noindex/.test(html), 'có noindex');
  ok(!/src="https?:|href="https?:|<link /.test(html), 'không nạp tài nguyên ngoài (chỉ gọi GAS bằng fetch)');
  ok(!/innerHTML/.test(html), 'không dùng innerHTML (mọi chữ từ server đi qua textContent)');
  ok(/prefers-color-scheme:dark/.test(html) && /viewport-fit=cover/.test(html), 'có theme tối + viewport điện thoại');
  ok(/luckycs\.html/.test(fs.readFileSync(path.join(__dirname, 'build-dist.js'), 'utf8')), 'build-dist.js copy luckycs.html vào dist');
  ok(/luckycs\.html/.test(fs.readFileSync(path.join(__dirname, '..', '.github/workflows/deploy-web.yml'), 'utf8')), 'deploy-web.yml chạy lại khi đổi luckycs.html');

  // chưa đăng nhập: chỉ thấy khung đăng nhập, KHÔNG gọi mạng
  let s = await boot(() => OKRES);
  ok(!s.d.getElementById('login').hidden && s.d.getElementById('main').hidden, 'chưa có token: chỉ hiện đăng nhập');
  s.d.getElementById('u').value = 'cs1'; s.d.getElementById('p').value = ''; submit(s.d, 'login'); await tick();
  ok(s.calls.length === 0 && /Nhập đủ/.test(s.d.getElementById('lmsg').textContent), 'thiếu mật khẩu: báo lỗi, không gọi mạng');

  // đăng nhập thành công → vào form, lưu token (không lưu mật khẩu)
  s = await boot((b) => b.action === 'webLogin' ? { ok: true, token: 'TK1', user: { username: 'cs1', name: 'Lan CS' } } : OKRES);
  s.d.getElementById('u').value = 'cs1'; s.d.getElementById('p').value = 'secret'; submit(s.d, 'login'); await tick();
  ok(!s.d.getElementById('main').hidden && s.d.getElementById('login').hidden, 'đăng nhập xong: hiện form tạo mã');
  ok(s.w.localStorage.getItem('vt_token') === 'TK1' && !/secret/.test(JSON.stringify(Object.assign({}, s.w.localStorage))), 'lưu token, KHÔNG lưu mật khẩu');
  ok(/Lan CS/.test(s.d.getElementById('who').textContent), 'hiện tên CS đăng nhập');
  ok(/^\d{4}-\d{2}-\d{2}$/.test(s.d.getElementById('dt').value), 'ngày mặc định = hôm nay');
  s = await boot((b) => b.action === 'webLogin' ? { ok: false, error: 'Sai mật khẩu' } : OKRES);
  s.d.getElementById('u').value = 'cs1'; s.d.getElementById('p').value = 'x'; submit(s.d, 'login'); await tick();
  ok(/Sai mật khẩu/.test(s.d.getElementById('lmsg').textContent) && !s.d.getElementById('login').hidden, 'đăng nhập sai: báo lỗi từ server, ở lại màn đăng nhập');

  // tạo mã: kiểm tra đầu vào TRƯỚC khi gọi mạng
  s = await boot(() => OKRES, { vt_token: 'TK1' });
  ok(!s.d.getElementById('main').hidden, 'có token sẵn (dùng chung viettat): vào thẳng form');
  const fill = (ph, dt, n) => { s.d.getElementById('ph').value = ph; s.d.getElementById('dt').value = dt; s.d.getElementById('n').value = n; submit(s.d, 'form'); };
  fill('0912', '2026-12-20', '2'); await tick();
  ok(s.calls.length === 0 && /SĐT chưa đúng/.test(s.d.getElementById('out').textContent), 'SĐT ngắn: báo lỗi, không gọi mạng');
  fill('0912345678', '', '2'); await tick();
  ok(s.calls.length === 0 && /ngày/.test(s.d.getElementById('out').textContent), 'thiếu ngày: báo lỗi, không gọi mạng');
  fill('0912345678', '2026-12-20', '11'); await tick();
  ok(s.calls.length === 0 && /1 đến 10/.test(s.d.getElementById('out').textContent), 'số mã 11: báo lỗi, không gọi mạng');
  fill('0912345678', '2026-12-20', '0'); await tick();
  ok(s.calls.length === 0, 'số mã 0: không gọi mạng');
  fill('0912345678', '2026-12-20', '1.5'); await tick();
  ok(s.calls.length === 0, 'số mã lẻ: không gọi mạng');

  // tạo mã thành công: gửi đúng gói, SĐT chuẩn hoá (+84), hiện mã + câu gửi khách, Copy, lịch sử, xoá ô SĐT
  s = await boot(() => OKRES, { vt_token: 'TK1' });
  s.d.getElementById('ph').value = '+84 912 345 678'; s.d.getElementById('dt').value = '2026-12-20'; s.d.getElementById('n').value = '2'; submit(s.d, 'form'); await tick();
  const c = s.calls[0] || {};
  ok(c.action === 'luckyCreate' && c.token === 'TK1' && c.phone === '0912345678' && c.date === '2026-12-20' && c.n === 2, 'gửi luckyCreate đúng gói (token, SĐT 0xxxxxxxxx, ngày, n số)');
  ok(!('saleName' in c) && !('force' in c), 'KHÔNG tự gửi saleName/force (server lấy tên từ token; force chỉ admin)');
  const out = s.d.getElementById('out');
  ok(out.querySelectorAll('.chip').length === 2 && /T12-AAAAAA/.test(out.textContent) && /Mã của bạn/.test(out.querySelector('pre').textContent), 'hiện 2 mã + câu gửi khách');
  ok(/Chờ đơn/.test(out.textContent), 'ghi chú trạng thái ban đầu: Chờ đơn');
  out.querySelector('button.btn').click(); await tick();
  ok(s.copied() === OKRES.text, 'nút Copy chép đúng câu gửi khách');
  ok(!s.d.getElementById('histbox').hidden && /0912345678/.test(s.d.getElementById('hist').textContent) && /T12-BBBBBB/.test(s.d.getElementById('hist').textContent), 'lịch sử lần mở này có lô vừa tạo');
  ok(s.d.getElementById('ph').value === '' && s.d.getElementById('n').value === '1', 'xoá ô SĐT + số mã về 1 để tạo tiếp');

  // trùng lô: báo + hiện mã đã có, không có nút force
  s = await boot(() => ({ ok: false, code: 'DUP', error: 'Khách đã có mã ngày này.', existing: ['T12-OLD111'] }), { vt_token: 'TK1' });
  s.d.getElementById('ph').value = '0912345678'; s.d.getElementById('dt').value = '2026-12-20'; submit(s.d, 'form'); await tick();
  ok(/đã có mã/.test(s.d.getElementById('out').textContent) && /T12-OLD111/.test(s.d.getElementById('out').textContent) && /quản lý/.test(s.d.getElementById('out').textContent), 'DUP: báo + hiện mã đã có + nhờ quản lý');
  ok(!/force/i.test(html), 'trang không có đường force (ghi đè lô trùng là việc của admin trên CRM)');

  // hết phiên → đăng nhập lại, xoá token
  s = await boot(() => ({ ok: false, code: 'AUTH', error: 'x' }), { vt_token: 'OLD' });
  s.d.getElementById('ph').value = '0912345678'; s.d.getElementById('dt').value = '2026-12-20'; submit(s.d, 'form'); await tick();
  ok(s.w.localStorage.getItem('vt_token') === '' && !s.d.getElementById('login').hidden && /hết/.test(s.d.getElementById('lmsg').textContent), 'AUTH: xoá token, quay về đăng nhập kèm lý do');

  // lỗi khác + mạng chết + chống bấm 2 lần
  s = await boot(() => ({ ok: false, code: 'BUSY', error: 'bận' }), { vt_token: 'TK1' });
  s.d.getElementById('ph').value = '0912345678'; s.d.getElementById('dt').value = '2026-12-20'; submit(s.d, 'form'); await tick();
  ok(/bận/.test(s.d.getElementById('out').textContent) && !s.d.getElementById('go').disabled, 'BUSY: báo thử lại, nút bấm lại được');
  s = await boot(() => OKRES, { vt_token: 'TK1' }); s.w.fetch = () => Promise.reject(new Error('offline'));
  s.d.getElementById('ph').value = '0912345678'; s.d.getElementById('dt').value = '2026-12-20'; submit(s.d, 'form'); await tick();
  ok(/kết nối/.test(s.d.getElementById('out').textContent) && !s.d.getElementById('go').disabled, 'mất mạng: báo lỗi, nút bấm lại được');
  s = await boot(() => OKRES, { vt_token: 'TK1' });
  s.d.getElementById('ph').value = '0912345678'; s.d.getElementById('dt').value = '2026-12-20';
  submit(s.d, 'form'); ok(s.d.getElementById('go').disabled, 'đang gửi: nút bị khoá (chống tạo 2 lô)'); await tick();

  // XSS: chữ từ server luôn là text
  s = await boot(() => ({ ok: true, codes: ['<img src=x onerror=alert(1)>'], text: '<b>hi</b>' }), { vt_token: 'TK1' });
  s.d.getElementById('ph').value = '0912345678'; s.d.getElementById('dt').value = '2026-12-20'; submit(s.d, 'form'); await tick();
  ok(!s.d.getElementById('out').querySelector('img') && !s.d.getElementById('hist').querySelector('img') && !s.d.getElementById('out').querySelector('pre b'), 'mã/câu từ server không bị hiểu thành HTML');

  // đăng xuất
  s = await boot(() => OKRES, { vt_token: 'TK1' }); s.d.getElementById('logout').click();
  ok(s.w.localStorage.getItem('vt_token') === '' && !s.d.getElementById('login').hidden, 'Thoát: xoá token, về đăng nhập');

  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL LUCKY-CS TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
