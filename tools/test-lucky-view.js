#!/usr/bin/env node
// Test MA BOC THAM B8b: luckyview.html (trang khach tra cuu). Can jsdom (workflow deploy-web da cai: npm i --no-save jsdom@24).
// Chay: node tools/test-lucky-view.js -> "ALL LUCKY-VIEW TESTS PASSED".
const fs = require('fs'), path = require('path');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require(process.env.JSDOM_PATH || '/tmp/jd/node_modules/jsdom')); } catch (e2) { console.log('SKIP: chua cai jsdom'); process.exit(0); } }
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const html = fs.readFileSync(process.env.LV_FILE || path.join(__dirname, '..', 'luckyview.html'), 'utf8');
const tick = () => new Promise(r => setTimeout(r, 15));
async function boot(handler, mut) {
  const calls = [];
  const dom = new JSDOM(html, { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://example.com/luckyview.html' });
  const w = dom.window;
  w.fetch = (url) => { calls.push(String(url)); return Promise.resolve({ json: () => Promise.resolve(handler(String(url))) }); };
  let code = Array.from(w.document.scripts).map(s => s.textContent).join('\n'); if (mut) code = mut(code); w.eval(code);
  return { w, d: w.document, calls };
}
(async () => {
  // tĩnh
  ok(/name="robots" content="noindex/.test(html), 'có noindex');
  ok(!/src="https?:|href="https?:|<link /.test(html), 'không nạp tài nguyên ngoài (CSS/JS/font) — chỉ gọi GAS bằng fetch');
  ok(!/localStorage|sessionStorage|token/i.test(html), 'không dùng storage/token');
  ok(/prefers-color-scheme:dark/.test(html) && /viewport-fit=cover/.test(html), 'có theme tối + viewport điện thoại');
  ok(/luckyview\.html/.test(fs.readFileSync(path.join(__dirname, 'build-dist.js'), 'utf8')), 'build-dist.js copy luckyview.html vào dist (deploy-web)');
  ok(/luckyview\.html/.test(fs.readFileSync(path.join(__dirname, '..', '.github/workflows/deploy-web.yml'), 'utf8')), 'deploy-web.yml chạy lại khi đổi luckyview.html');

  // SĐT ngắn: không gọi mạng
  let s = await boot(() => ({ ok: true, n: 0, codes: [] }));
  s.d.getElementById('ph').value = '0912 345'; s.d.getElementById('go').click(); await tick();
  ok(s.calls.length === 0 && /chưa đủ/.test(s.d.getElementById('res').textContent), 'SĐT <9 số: báo lỗi, KHÔNG gọi server');

  // tra thành công + escape
  s = await boot(u => ({ ok: true, n: 3, active: 1, codes: [{ code: 'T12-K7M2QX', status: 'active' }, { code: 'T12-<b>X', status: 'cho' }, { code: 'T12-HUYQRS', status: 'huy' }] }));
  s.d.getElementById('ph').value = '0966 238 929'; s.d.getElementById('go').click(); await tick();
  let res = s.d.getElementById('res');
  ok(s.calls.length === 1 && s.calls[0].includes('action=luckyPublic') && s.calls[0].includes('phone=0966238929'), 'gọi luckyPublic với SĐT chỉ gồm số');
  ok(/Bạn có 3 mã/.test(res.textContent) && res.querySelectorAll('.code').length === 3, 'hiện "Bạn có 3 mã" + 3 dòng');
  ok(res.querySelector('.t-active') && res.querySelector('.t-cho') && res.querySelector('.t-huy') && /Đã kích hoạt/.test(res.textContent) && /Chờ đơn/.test(res.textContent) && !/Chờ đơn hàng/.test(res.textContent) && /Hủy/.test(res.textContent) && !/Đã hủy/.test(res.textContent), 'nhãn trạng thái đúng: Chờ đơn / Đã kích hoạt / Hủy');
  ok(!res.querySelector('b b') && res.textContent.includes('<b>'), 'mã chứa HTML được escape, không chèn thẻ');

  // không có mã
  s = await boot(() => ({ ok: true, n: 0, active: 0, codes: [] }));
  s.d.getElementById('ph').value = '0900000000'; s.d.getElementById('go').click(); await tick();
  ok(/Chưa tìm thấy/.test(s.d.getElementById('res').textContent), 'n=0 → thông báo chưa có mã');

  // LIMIT / ERR / mạng lỗi: câu chung, nút mở lại
  for (const [resp, re, name] of [[{ ok: false, code: 'LIMIT' }, /quá nhiều lượt/, 'LIMIT'], [{ ok: false, code: 'BAD' }, /chưa đủ/, 'BAD'], [{ ok: false, code: 'ERR', error: 'stack secret' }, /đang bận/, 'ERR']]) {
    s = await boot(() => resp); s.d.getElementById('ph').value = '0966238929'; s.d.getElementById('go').click(); await tick();
    ok(re.test(s.d.getElementById('res').textContent) && !/secret/.test(s.d.body.textContent) && !s.d.getElementById('go').disabled, name + ': câu thân thiện, không lộ chi tiết lỗi, nút mở lại');
  }
  s = await boot(() => ({})); s.w.fetch = () => Promise.reject(new Error('net')); s.d.getElementById('ph').value = '0966238929'; s.d.getElementById('go').click(); await tick();
  ok(/đang bận/.test(s.d.getElementById('res').textContent) && !s.d.getElementById('go').disabled, 'mạng lỗi: thông báo + nút mở lại');
  s = await boot(() => ({ ok: true, n: 0, codes: [] })); s.d.getElementById('ph').value = '0966238929'; s.d.getElementById('go').click(); s.d.getElementById('go').click(); await tick();
  ok(s.calls.length === 1, 'bấm 2 lần liên tiếp chỉ gọi server 1 lần');
  s = await boot(() => ({ ok: true, n: 0, codes: [] })); s.d.getElementById('ph').value = '0966238929'; for (let i = 0; i < 2; i++) s.d.getElementById('ph').dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Enter' })); await tick();
  ok(s.calls.length === 1, 'nhấn Enter 2 lần liên tiếp chỉ gọi server 1 lần (chặn bằng busy, không chỉ nhờ nút disabled)');
  s = await boot(() => ({ ok: true, n: 0, codes: [] })); s.d.getElementById('ph').value = '0966238929'; s.d.getElementById('ph').dispatchEvent(new s.w.KeyboardEvent('keydown', { key: 'Enter' })); await tick();
  ok(s.calls.length === 1, 'Enter trong ô SĐT kích hoạt tra cứu');

  // danh sách
  const LIST = { ok: true, total: 2, totalCodes: 3, truncated: false, items: [{ name: 'N. T. Hà', phone: '0966238***', codes: ['T12-K*****', 'T12-A*****'] }, { name: 'L***', phone: '0911222***', codes: ['T12-L*****'] }] };
  s = await boot(u => LIST);
  ok(s.calls.length === 0, 'mở trang chưa tải danh sách (chỉ tải khi bấm tab)');
  s.d.getElementById('tab2').click(); await tick();
  ok(!s.d.getElementById('p2').hidden && s.d.getElementById('p1').hidden && s.calls.length === 1 && s.calls[0].includes('list=1'), 'bấm tab 2: hiện tab, gọi list=1 một lần');
  ok(s.d.querySelectorAll('#list .row').length === 2 && /2 khách · 3 mã/.test(s.d.getElementById('stat').textContent), 'hiện 2 khách + thống kê');
  s.d.getElementById('tab1').click(); s.d.getElementById('tab2').click(); await tick(); ok(s.calls.length === 1, 'đổi tab qua lại không tải lại');
  const q = s.d.getElementById('q'); q.value = 'ha'; q.dispatchEvent(new s.w.Event('input')); ok(s.d.querySelectorAll('#list .row').length === 1, 'tìm "ha" (không dấu) ra 1 khách');
  q.value = '0911'; q.dispatchEvent(new s.w.Event('input')); ok(s.d.querySelectorAll('#list .row').length === 1 && /L\*\*\*/.test(s.d.getElementById('list').textContent), 'tìm theo SĐT che');
  q.value = 'zzz'; q.dispatchEvent(new s.w.Event('input')); ok(/Không có kết quả/.test(s.d.getElementById('list').textContent), 'không khớp → thông báo');
  s = await boot(() => ({ ok: true, total: 0, totalCodes: 0, items: [] })); s.d.getElementById('tab2').click(); await tick(); ok(/Chưa có mã nào/.test(s.d.getElementById('list').textContent), 'danh sách rỗng → thông báo');
  s = await boot(() => ({ ok: true, total: 1, totalCodes: 1, items: [{ name: '<img src=x onerror=1>', phone: '1', codes: ['<i>'] }] })); s.d.getElementById('tab2').click(); await tick(); ok(!s.d.querySelector('#list img') && !s.d.querySelector('#list i'), 'tên/mã trong danh sách được escape');

  // Giao diện Tết (đổi 16/12): khối giải thưởng, banner chúc mừng, vé mã
  s = await boot(() => ({ ok: true, n: 0, codes: [] }));
  ok(s.d.querySelectorAll('#prizes .pz').length === 4 && /50K/.test(s.d.getElementById('prizes').textContent) && /999K/.test(s.d.getElementById('prizes').textContent) && !s.d.getElementById('prizeBox').hidden, 'khối giải thưởng hiện 4 thẻ (50K/30K/20K/10K) từ PRIZES');
  s = await boot(() => ({ ok: true, n: 0, codes: [] }), c => c.replace(/var PRIZES = \[[^\n]*\];/, 'var PRIZES = [];')); ok(s.d.getElementById('prizeBox').hidden, 'PRIZES rỗng → ẩn cả khối giải thưởng');
  s = await boot(() => ({ ok: true, n: 0, codes: [] }), c => c.replace(/var PRIZES = \[[^\n]*\];/, "var PRIZES = [{ v: '<b>1</b>', min: '<i>2</i>' }];")); ok(!s.d.querySelector('#prizes b') && !s.d.querySelector('#prizes i') && s.d.getElementById('prizes').textContent.includes('<b>1</b>'), 'giá trị giải thưởng được escape');
  s = await boot(() => ({ ok: true, n: 2, active: 2, codes: [{ code: 'T12-AAAAAA', status: 'active' }, { code: 'T12-BBBBBB', status: 'active' }] }));
  s.d.getElementById('ph').value = '0966238929'; s.d.getElementById('go').click(); await tick();
  ok(/Chúc mừng/.test(s.d.getElementById('res').textContent) && /2 mã đã kích hoạt/.test(s.d.getElementById('res').textContent) && s.d.querySelectorAll('#res .code small').length === 2, 'có mã active → banner chúc mừng + mỗi mã là một vé');
  s = await boot(() => ({ ok: true, n: 1, active: 0, codes: [{ code: 'T12-CCCCCC', status: 'cho' }] }));
  s.d.getElementById('ph').value = '0966238929'; s.d.getElementById('go').click(); await tick();
  ok(!/Chúc mừng/.test(s.d.getElementById('res').textContent), 'chưa có mã active → không chúc mừng');
  ok(/prefers-reduced-motion/.test(html) && /<details>/.test(html) && /Cách tham gia/.test(html), 'có tắt hoạt ảnh khi người dùng yêu cầu + hướng dẫn tham gia');

  // B7c: mã đã bốc TRÚNG
  s = await boot(() => ({ ok: true, n: 3, active: 1, won: 1, codes: [{ code: 'T12-WINAAA', status: 'trung' }, { code: 'T12-ACTBBB', status: 'active' }, { code: 'T12-CHOCCC', status: 'cho' }] }));
  s.d.getElementById('ph').value = '0966238929'; s.d.getElementById('go').click(); await tick();
  res = s.d.getElementById('res');
  ok(res.querySelector('.win.won') && /TRÚNG THƯỞNG/.test(res.querySelector('.win.won').textContent) && /1 mã đã TRÚNG/.test(res.textContent), 'có mã trúng → khung chúc mừng trúng thưởng (số mã đúng)');
  ok(res.querySelector('.t-trung') && /Trúng thưởng/.test(res.querySelector('.t-trung').textContent) && res.querySelectorAll('.code').length === 3, 'mã trúng có nhãn 🏆 Trúng thưởng, vẫn hiện đủ 3 mã');
  ok(res.querySelectorAll('.win').length === 2 && /1 mã đã kích hoạt/.test(res.textContent), 'mã active còn lại vẫn có banner kích hoạt riêng (won không đếm vào active)');
  s = await boot(() => ({ ok: true, n: 1, active: 1, codes: [{ code: 'T12-ACTBBB', status: 'active' }] }));   // server cũ chưa có won
  s.d.getElementById('ph').value = '0966238929'; s.d.getElementById('go').click(); await tick();
  ok(!s.d.querySelector('#res .win.won') && !/TRÚNG THƯỞNG/.test(s.d.getElementById('res').textContent), 'không có won (server cũ) / won=0 → không báo trúng thưởng');
  ok(/\.t-trung\{[^}]*color:#5a0505/.test(html), 'nhãn trúng có màu chữ tối trên nền vàng (đọc được cả chế độ tối)');

  console.log(fails ? '\n' + fails + ' FAILED' : '\nALL LUCKY-VIEW TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
