#!/usr/bin/env node
// Test js/111-lucky.js B7d: "Đã bốc giấy? Nhập mã trúng" → luckyMarkWon (xác nhận 2 bước, tất cả hoặc không). Chạy: node tools/test-lucky-mark-ui.js -> "ALL LUCKY-MARK-UI TESTS PASSED".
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

  const mk = () => ctx._lk.dr.mk;
  const markPosts = () => posts.filter(p => p.action === 'luckyMarkWon');
  ctx._lkRender(); await flush();
  const MK = { ok: true, drawId: 'M1', drawnBy: 'Duyên', drawnAt: '2026-12-31 20:00:00', prize: 'Giải <b>Nhất</b>', marked: [{ rank: 1, code: 'T12-AAAAAA', phone: '0966238929', name: 'Chị <i>Lan</i>', month: '2026-12' }, { rank: 2, code: 'T12-BBBBBB', phone: '0911111111', name: 'Mai', month: '2026-12' }] };
  // admin thấy khối; không phải admin thì không
  ok(/id="lk-m-text"/.test(end()) && /data-lk="mark-ask"/.test(end()) && /Đã bốc giấy/.test(end()), 'admin thấy khối "Đã bốc giấy? Nhập mã trúng" ngay cả khi chưa tải danh sách mã');
  listReply = Object.assign({}, listReply, { isAdmin: false }); ctx._lk.list = { data: null, err: '', busy: false }; ctx._lkRender(); await flush(); ok(end() === '', 'không phải admin → không có khối đánh dấu'); listReply = Object.assign({}, listReply, { isAdmin: true }); ctx._lk.list = { data: null, err: '', busy: false }; ctx._lkRender(); await flush();
  // kiểm tra đầu vào
  vals['lk-m-text'] = '  \n , '; click('mark-ask'); ok(/Chưa nhập mã nào/.test(end()) && !/mark-go/.test(end()) && markPosts().length === 0, 'rỗng → báo lỗi, không gọi server');
  vals['lk-m-text'] = Array.from({ length: 101 }, (_, i) => 'T12-X' + i).join('\n'); click('mark-ask'); ok(/Tối đa 100/.test(end()) && markPosts().length === 0, '101 mã → báo lỗi, không gọi server');
  // xác nhận 2 bước
  vals['lk-m-text'] = 't12-aaaaaa\nT12-BBBBBB, t12-aaaaaa'; vals['lk-m-prize'] = ' Giải Nhất '; click('mark-ask'); let h = end();
  ok(/data-lk="mark-go"/.test(h) && /data-lk="mark-cancel"/.test(h) && /<b>2<\/b> mã TRÚNG/.test(h) && /T12-AAAAAA, T12-BBBBBB/.test(h) && /KHÔNG hoàn tác/.test(h) && /id="lk-m-text"[^>]*disabled/.test(h) && markPosts().length === 0, 'bấm Đánh dấu → bảng xác nhận (2 mã sau khi bỏ trùng + IN HOA), ô nhập khóa, CHƯA gọi server');
  click('mark-cancel'); ok(!/mark-go/.test(end()) && markPosts().length === 0 && /t12-aaaaaa/.test(end()), 'Hủy → quay lại, giữ nguyên chữ đã nhập, không gọi server');
  // gửi đúng số liệu đã chốt + chặn bấm 2 lần
  vals['lk-m-text'] = 't12-aaaaaa\nT12-BBBBBB'; vals['lk-m-prize'] = 'Giải Nhất'; click('mark-ask'); vals['lk-m-text'] = 'SUA-SAU-XAC-NHAN'; vals['lk-m-prize'] = 'ĐÃ ĐỔI';
  postReply = MK; const a1 = click('mark-go'), a2 = click('mark-go'); await a1; await a2; await flush();
  ok(markPosts().length === 1, 'bấm Xác nhận 2 lần liên tiếp → chỉ 1 yêu cầu');
  const p = markPosts()[0]; ok(p.token === 'TOK' && JSON.stringify(p.codes) === JSON.stringify(['T12-AAAAAA', 'T12-BBBBBB']) && p.prize === 'Giải Nhất', 'gửi ĐÚNG mã/tên giải đã xác nhận (không lấy giá trị ô vừa sửa), mã IN HOA');
  h = end(); ok(/Đã đánh dấu 2 mã trúng/.test(h) && /T12-AAAAAA/.test(h) && /0911111111/.test(h) && !/mark-go/.test(h) && mk().text === '', 'thành công: hiện danh sách vừa đánh dấu, xoá ô nhập');
  ok(h.indexOf('<b>Nhất</b>') < 0 && h.indexOf('<i>Lan</i>') < 0, 'kết quả chống chèn HTML');
  ok(ctx._lk.dr.codes === null && ctx._lk.dr.hist === null, 'sau khi đánh dấu: danh sách mã/lịch sử cũ bị bỏ (phải tải lại)');
  // lỗi
  for (const [reply, re, name] of [[{ ok: false, code: 'INVALID', bad: [{ code: 'T12-GOSAI', why: 'khong co' }, { code: 'T12-CCCCCC', why: 'chua kich hoat' }, { code: 'T12-DDDDDD', why: 'da trung' }] }, /Chưa đánh dấu mã nào.*T12-GOSAI \(không có trong hệ thống\).*T12-CCCCCC \(chưa kích hoạt\).*T12-DDDDDD \(đã trúng rồi\)/, 'INVALID liệt kê từng mã + lý do'], [{ ok: false, code: 'FORBIDDEN' }, /Chỉ admin/, 'FORBIDDEN'], [{ ok: false, code: 'BUSY' }, /bận/, 'BUSY'], [{ ok: false, code: 'ERR', error: 'secret stack' }, /Lịch sử bốc thăm/, 'ERR chung']]) {
    vals['lk-m-text'] = 'T12-AAAAAA'; click('mark-ask'); postReply = reply; await ctx._lkMarkGo(); ok(re.test(end()) && !/secret/.test(end()) && !/mark-go/.test(end()) && !mk().busy, name);
  }
  const nb = markPosts().length; vals['lk-m-text'] = 'T12-AAAAAA'; click('mark-ask'); postReply = () => { throw new Error('net'); }; await ctx._lkMarkGo();
  ok(/CÓ THỂ máy chủ đã đánh dấu/.test(end()) && markPosts().length === nb + 1, 'mất mạng → cảnh báo xem Lịch sử trước khi gửi lại, đúng 1 lần gửi, KHÔNG tự thử lại');
  ok(/CÓ THỂ máy chủ đã đánh dấu/.test(end()) && !/mark-go/.test(end()), 'mất mạng: thoát bước xác nhận, hiện cảnh báo');
  // đăng xuất xoá
  mk().text = 'T12-SECRET'; mk().res = MK; ctx._authAccount = null; ctx._EXTRA_TABS.lucky = {}; ctx._lkCleanup(); ok(mk().text === '' && mk().res === null, 'đăng xuất → xoá mã đã nhập/kết quả còn trên máy');
  finished = true; console.log(fails ? fails + ' FAIL' : 'ALL LUCKY-MARK-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
