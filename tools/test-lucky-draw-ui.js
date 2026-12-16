#!/usr/bin/env node
// Test js/111-lucky.js B7b: cuối tháng — in mã active (SĐT che) + bốc thăm (xác nhận 2 bước) + lịch sử. CHỈ admin.
// Chạy: node tools/test-lucky-draw-ui.js -> "ALL LUCKY-DRAW-UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '111-lucky.js'), 'utf8');
let finished = false; process.on('exit', c => { if (!finished && !c) { console.log('FAIL test khong chay den cuoi'); process.exitCode = 1; } });
const R = (code, st, o) => Object.assign({ code, phone: '0966238929', name: 'Chị Lan', saleName: 'Hoa Nguyễn', orderDate: '2026-12-15', batchId: 'LB1', idx: 1, status: st, posOrderId: 'P1' }, o || {});
(async () => {
  const gets = [], posts = [], els = {}, vals = { 'lk-e-uniq': '' }, checks = {}; let printed = 0;
  // luckyList trả MỚI NHẤT TRƯỚC: AAAAAA là mã cũ nhất → phải in đầu tiên
  const rowsNewestFirst = [R('T12-CCCCCC', 'active', { name: '<img src=x onerror=1>', phone: '0933333333' }), R('T12-HUYHUY', 'huy'), R('T12-BBBBBB', 'active', { phone: '0911222333' }), R('T12-AAAAAA', 'active')];
  let listReply = { ok: true, isAdmin: true, graceDays: 1, rules: {}, total: 4, counts: { active: 3, huy: 1 }, rows: rowsNewestFirst };
  let postReply = null, histReply = { ok: true, draws: [] }, netFail = false;
  const WIN = { ok: true, drawId: 'D1', month: '2026-12', poolSize: 3, drawnBy: 'Duyên', drawnAt: '2026-12-31 20:00:00', prize: 'Giải Nhất', winners: [{ rank: 1, code: 'T12-BBBBBB', phone: '0911222333', name: 'Chị <b>Mai</b>', saleName: 'Hoa <s>x</s>', posOrderId: 'P7<u>y</u>' }] };
  const ctx = { console, JSON, Math, Object, Array, String, Number, Promise, Date, RegExp, Error, encodeURIComponent, gsUrl: 'https://gas/exec', localStorage: { getItem: () => 'TOK' }, _EXTRA_TABS: {}, _authAccount: { role: 'admin' }, _bootstrapAdmin: false,
    window: { print() { printed++; } }, navigator: {},
    document: { getElementById: id => (id in vals ? { value: vals[id], checked: !!checks[id] } : els[id] || null), querySelector: () => ({}) },
    fetch: async (u, o) => {
      if (netFail && o && o.body && /luckyDraw/.test(o.body)) throw new Error('net');
      if (o && o.body) { posts.push(JSON.parse(o.body)); const b = posts[posts.length - 1]; return { json: async () => (typeof postReply === 'function' ? postReply(b) : (postReply || { ok: true })) }; }
      gets.push(u); return { json: async () => (/luckyDrawHistory/.test(u) ? histReply : (typeof listReply === 'function' ? listReply(u) : listReply)) };
    } };
  ctx.registerExtraTab = () => {}; vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const wrap = { innerHTML: '', addEventListener() {} }; els['xt-wrap-lucky'] = wrap; els['lk-list-body'] = { innerHTML: '' }; els['lk-admin'] = { innerHTML: '' }; els['lk-res'] = { innerHTML: '' }; els['lk-end'] = { innerHTML: '' };
  const flush = () => new Promise(r => setTimeout(r, 5)), end = () => els['lk-end'].innerHTML;
  const drawPosts = () => posts.filter(p => p.action === 'luckyDraw');
  const click = a => ctx._lkOnClick({ target: { closest: () => ({ getAttribute: () => a }) } });

  // --- không phải admin: không thấy phần bốc thăm
  listReply = Object.assign({}, listReply, { isAdmin: false }); ctx._lkRender(); await flush();
  ok(end() === '' && /id="lk-end"/.test(wrap.innerHTML), 'tài khoản không phải admin → KHÔNG có mục cuối tháng/bốc thăm');
  listReply = Object.assign({}, listReply, { isAdmin: true }); ctx._lk.list = { data: null, err: '', busy: false }; ctx._lkRender(); await flush();
  ok(/id="lk-e-month"/.test(end()) && /data-lk="end-load"/.test(end()) && !/data-lk="draw-ask"/.test(end()) && !/lk-print/.test(end()), 'admin: có chọn tháng + nút xem mã; CHƯA hiện nút bốc khi chưa tải mã');
  ok(/lk-e-month" type="month" value="\d{4}-\d{2}"/.test(end()), 'tháng mặc định = tháng hiện tại');

  // --- tải + in
  vals['lk-e-month'] = '2026-12'; const g0 = gets.length; await click('end-load'); await flush();
  const u = gets[gets.length - 1];
  ok(gets.length === g0 + 1 && /action=luckyList/.test(u) && /token=TOK/.test(u) && /month=2026-12/.test(u) && /status=active/.test(u), 'xem mã: gọi luckyList đúng tháng + status=active + token');
  let h = end();
  ok(/<b>3<\/b> mã active tháng 12\/2026/.test(h) && !/T12-HUYHUY/.test(h), 'chỉ hiện mã active (lọc cả khi server lẫn mã khác), đếm đúng');
  const pr = h.slice(h.indexOf('id="lk-print"'), h.indexOf('<div class="lk-draw">'));
  ok((pr.match(/class="lk-cell"/g) || []).length === 3 && pr.indexOf('T12-AAAAAA') < pr.indexOf('T12-BBBBBB') && pr.indexOf('T12-BBBBBB') < pr.indexOf('T12-CCCCCC'), 'mỗi mã 1 ô, in theo thứ tự tạo (cũ → mới)');
  ok(/0966238\*\*\*/.test(pr) && /0911222\*\*\*/.test(pr) && !/0966238929|0911222333|0933333333/.test(pr), 'SĐT trong vùng in che 3 số cuối, không lộ SĐT đầy đủ');
  ok(pr.indexOf('<img') < 0, 'vùng in chống chèn HTML');
  ok(/@media print/.test(SRC) && /#lk-print/.test(SRC) && /visibility:hidden/.test(SRC), 'có CSS chỉ in vùng #lk-print');
  click('end-print'); ok(printed === 1, 'nút In gọi window.print');
  ok(/data-lk="draw-ask"/.test(h) && /id="lk-e-count"/.test(h), 'sau khi có mã active → hiện ô bốc thăm');
  // cắt bớt
  listReply = Object.assign({}, listReply, { total: 2500 }); await click('end-load'); await flush(); ok(/CHỈ hiện 3\/2500/.test(end()), 'danh sách bị server cắt → cảnh báo rõ'); listReply = Object.assign({}, listReply, { total: 4 }); await click('end-load'); await flush();
  // tháng rỗng
  listReply = Object.assign({}, listReply, { rows: [], total: 0 }); await click('end-load'); await flush(); ok(/<b>0<\/b> mã active/.test(end()) && !/data-lk="draw-ask"/.test(end()), 'tháng không có mã active → không cho bốc'); listReply = Object.assign({}, listReply, { rows: rowsNewestFirst, total: 4 }); await click('end-load'); await flush();

  // --- kiểm tra đầu vào trước khi xác nhận
  for (const [v, re, name] of [['0', /1 đến 100/, '0 giải'], ['101', /1 đến 100/, '101 giải'], ['2.5', /1 đến 100/, '2,5 giải'], ['', /1 đến 100/, 'rỗng'], ['4', /nhiều hơn số mã active \(3\)/, '4 giải > 3 mã']]) {
    vals['lk-e-count'] = v; ctx._lkDrawAsk(); ok(re.test(end()) && !/draw-go/.test(end()) && drawPosts().length === 0, name + ' → báo lỗi, không vào bước xác nhận, không gọi server');
  }
  // --- xác nhận 2 bước
  vals['lk-e-count'] = '1'; vals['lk-e-prize'] = 'Giải Nhất'; checks['lk-e-uniq'] = true; ctx._lkDrawAsk(); h = end();
  ok(/data-lk="draw-go"/.test(h) && /data-lk="draw-cancel"/.test(h) && /KHÔNG hoàn tác/.test(h) && /“Giải Nhất”/.test(h) && /mỗi khách 1 giải/.test(h) && /<b>3<\/b> mã active tháng 12\/2026/.test(h) && drawPosts().length === 0, 'bấm Bốc → hiện bảng xác nhận (số giải, tên giải, không hoàn tác), CHƯA gọi server');
  ok(/id="lk-e-count"[^>]*disabled/.test(h), 'khi chờ xác nhận, ô nhập bị khóa');
  click('draw-cancel'); ok(!/draw-go/.test(end()) && /data-lk="draw-ask"/.test(end()) && drawPosts().length === 0, 'Hủy → quay lại, không gọi server');
  // --- bốc: gửi đúng số liệu đã xác nhận, chặn bấm 2 lần
  vals['lk-e-count'] = '1'; ctx._lkDrawAsk(); vals['lk-e-count'] = '50'; vals['lk-e-prize'] = 'ĐÃ ĐỔI'; checks['lk-e-uniq'] = false;   // sửa ô sau khi xác nhận → không được ảnh hưởng
  postReply = WIN; const a1 = click('draw-go'), a2 = click('draw-go'); await a1; await a2; await flush();
  ok(drawPosts().length === 1, 'bấm Xác nhận 2 lần liên tiếp → chỉ 1 lượt bốc');
  const dp = drawPosts()[0];
  ok(dp.action === 'luckyDraw' && dp.token === 'TOK' && dp.month === '2026-12' && dp.count === 1 && dp.prize === 'Giải Nhất' && dp.uniquePhone === true, 'gửi ĐÚNG số liệu đã xác nhận (không lấy giá trị ô vừa sửa): tháng, số giải, tên giải, uniquePhone');
  h = end(); ok(/Kết quả bốc thăm — Giải Nhất/.test(h) && /T12-BBBBBB/.test(h) && /0911222333/.test(h) && /P7/.test(h) && /1 giải \/ 3 mã/.test(h) && !/draw-go/.test(h), 'hiện kết quả: mã, SĐT đầy đủ (admin cần liên hệ), đơn POS; hết bước xác nhận');
  ok(h.indexOf('<b>Mai</b>') < 0 && /&lt;b&gt;Mai/.test(h) && h.indexOf('<s>') < 0 && h.indexOf('<u>') < 0, 'kết quả chống chèn HTML (tên, sale, đơn POS)');
  ok(!/id="lk-print"/.test(h), 'sau khi bốc xong, danh sách mã cũ bị xoá (phải tải lại để lấy danh sách mới)');
  // --- lỗi
  await click('end-load'); await flush();
  for (const [reply, re, name] of [[{ ok: false, code: 'NOTENOUGH', available: 2, pool: 5, error: 'Chi con 2 khach khac nhau hop le' }, /chỉ còn 2 khách khác nhau hợp lệ trong 5 mã/, 'NOTENOUGH (uniquePhone)'], [{ ok: false, code: 'EMPTY' }, /chưa có mã active/, 'EMPTY'], [{ ok: false, code: 'FORBIDDEN' }, /Chỉ admin/, 'FORBIDDEN'], [{ ok: false, code: 'BUSY' }, /bận/, 'BUSY'], [{ ok: false, code: 'ERR', error: 'secret stack' }, /Lịch sử bốc thăm/, 'ERR chung']]) {
    vals['lk-e-count'] = '1'; ctx._lkDrawAsk(); postReply = reply; await ctx._lkDrawGo(); ok(re.test(end()) && !/secret/.test(end()) && !/draw-go/.test(end()) && !ctx._lk.dr.busy, name + ' → thông báo dễ hiểu, không lộ lỗi kỹ thuật, nhả trạng thái bận');
  }
  const nBefore = drawPosts().length; vals['lk-e-count'] = '1'; ctx._lkDrawAsk(); netFail = true; await ctx._lkDrawGo(); netFail = false;
  ok(/CÓ THỂ máy chủ đã bốc/.test(end()) && /Lịch sử bốc thăm/.test(end()) && drawPosts().length === nBefore && !/draw-go/.test(end()), 'mất mạng khi bốc → cảnh báo xem Lịch sử trước khi bốc lại, KHÔNG tự thử lại');
  // --- đổi tháng xoá dữ liệu cũ
  vals['lk-e-month'] = '2026-11'; ctx._lkEndMonthChanged(); h = end(); ok(!/lk-print/.test(h) && !/draw-ask/.test(h) && !/Kết quả bốc/.test(h) && /value="2026-11"/.test(h), 'đổi tháng → bỏ danh sách/xác nhận/kết quả cũ, giữ tháng mới (không thể bốc nhầm tháng)');
  // --- lịch sử
  histReply = { ok: true, draws: [{ drawId: 'D2', drawnAt: '2026-12-31 20:00:00', drawnBy: 'Duyên', month: '2026-12', poolSize: 9, prize: 'Giải <i>Nhì</i>', winners: [{ rank: 1, code: 'T12-ZZZZZZ', phone: '09<em>1</em>', name: 'Khách A', saleName: 'S', posOrderId: 'P2' }, { rank: 2, code: 'T12-YYYYYY', phone: '0900000002', name: 'Khách B', saleName: 'S', posOrderId: 'P3' }] }] };
  const g1 = gets.length; await click('hist-load'); await flush(); const hu = gets[gets.length - 1];
  ok(gets.length === g1 + 1 && /action=luckyDrawHistory/.test(hu) && /token=TOK/.test(hu) && /month=2026-11/.test(hu), 'lịch sử: gọi luckyDrawHistory với token + tháng đang chọn');
  h = end(); ok(/2 giải/.test(h) && /T12-ZZZZZZ/.test(h) && /T12-YYYYYY/.test(h) && /<details/.test(h) && h.indexOf('<i>Nhì') < 0 && h.indexOf('<em>') < 0, 'lịch sử: mỗi lượt là một mục mở ra xem người trúng, chống chèn HTML');
  histReply = { ok: true, draws: [] }; await click('hist-load'); await flush(); ok(/Chưa có lượt bốc thăm nào/.test(end()), 'lịch sử rỗng → báo rõ');
  histReply = { ok: false, code: 'FORBIDDEN' }; await click('hist-load'); await flush(); ok(/Chỉ admin xem được lịch sử/.test(end()), 'lịch sử: FORBIDDEN → thông báo');
  // --- đăng xuất xoá dữ liệu
  ctx._lk.dr.res = WIN; ctx._lk.dr.codes = [R('X', 'active')]; ctx._authAccount = null; ctx._EXTRA_TABS.lucky = {}; ctx._lkCleanup();
  ok(ctx._lk.dr.res === null && ctx._lk.dr.codes === null && ctx._lk.dr.hist === null, 'đăng xuất → xoá danh sách mã/kết quả/lịch sử còn trên máy');
  finished = true; console.log(fails ? fails + ' FAIL' : 'ALL LUCKY-DRAW-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
