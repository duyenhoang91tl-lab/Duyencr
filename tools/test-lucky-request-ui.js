#!/usr/bin/env node
// Test js/111-lucky.js B6 (Duyên 19/12/2026): lô ĐÃ TỒN TẠI → sale GỬI QUẢN LÝ DUYỆT (luckyRequest) / admin Duyệt-Từ chối (luckyDecide) / sale xem yêu cầu của mình (luckyReqList).
// Chạy: node tools/test-lucky-request-ui.js -> "ALL LUCKY-REQUEST-UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '111-lucky.js'), 'utf8');
const flush = () => new Promise(r => setTimeout(r, 5));
function make(role, over) {
  const env = { gets: [], posts: [], els: {}, vals: {}, replies: {} };
  const ctx = { console, JSON, Math, Object, Array, String, Number, Promise, Date, RegExp, Error, encodeURIComponent, gsUrl: 'https://gas/exec', localStorage: { getItem: () => 'TOK' }, _EXTRA_TABS: {}, _authAccount: { role }, _bootstrapAdmin: false,
    navigator: {}, document: { getElementById: id => (id in env.vals ? { value: env.vals[id] } : env.els[id] || null), querySelector: () => ({}) },
    fetch: async (u, o) => {
      if (o && o.body) { const b = JSON.parse(o.body); env.posts.push(b); const r = env.replies[b.action]; return { json: async () => (typeof r === 'function' ? r(b) : r || { ok: true }) }; }
      env.gets.push(u); const g = /action=(\w+)/.exec(u)[1]; const r = env.replies[g]; return { json: async () => (typeof r === 'function' ? r(u) : r || { ok: true, rows: [] }) };
    } };
  ctx.registerExtraTab = () => {}; vm.createContext(ctx); vm.runInContext(SRC, ctx);
  ['lk-res', 'lk-rq-panel', 'lk-list-body', 'lk-admin', 'lk-end'].forEach(i => env.els[i] = { innerHTML: '' });
  env.els['xt-wrap-lucky'] = { innerHTML: '', addEventListener() {} };
  return { ctx, env };
}
const REQ = (o) => Object.assign({ reqId: 'LQ1', phone: '0966238929', name: 'Chị Lan', saleName: 'Hoa', createdBy: 'Hoa', date: '2026-12-15', n: 2, reason: 'mua thêm 1 nhẫn', status: 'cho_duyet', decideNote: '', batchId: '', codes: '' }, o || {});
(async () => {
  // 1. Sale: tạo mã gặp DUP → hiện ô lý do + nút gửi quản lý duyệt (không còn "nhờ admin"); admin vẫn có "Tạo thêm lô", không có ô xin duyệt
  { const { ctx, env } = make('sale'); env.replies.luckyCreate = { ok: false, code: 'DUP', existing: ['T12-AAAAAA'] };
    env.vals['lk-phone'] = '0966238929'; env.vals['lk-name'] = 'Lan'; env.vals['lk-date'] = '2026-12-15'; env.vals['lk-n'] = '2';
    await ctx._lkCreate(false); const h = env.els['lk-res'].innerHTML;
    ok(/data-lk="rq-send"/.test(h) && /id="lk-rq-reason"/.test(h) && /gửi quản lý duyệt/.test(h), 'sale gặp DUP → có ô lý do + nút "Gửi quản lý duyệt"');
    ok(!/data-lk="force"/.test(h) && !/nhờ admin/.test(h), 'sale KHÔNG có "Tạo thêm lô", không còn câu "nhờ admin"');
    const a = make('admin'); a.env.replies.luckyCreate = { ok: false, code: 'DUP', existing: ['T12-AAAAAA'] }; a.env.vals['lk-phone'] = '0966238929'; a.env.vals['lk-date'] = '2026-12-15'; a.env.vals['lk-n'] = '2';
    await a.ctx._lkCreate(false); ok(/data-lk="force"/.test(a.env.els['lk-res'].innerHTML) && !/data-lk="rq-send"/.test(a.env.els['lk-res'].innerHTML), 'admin gặp DUP → vẫn có "Tạo thêm lô", không hiện ô xin duyệt');
    // 2. Lý do quá ngắn / trống → báo, KHÔNG gọi máy chủ
    env.vals['lk-rq-reason'] = 'ab'; env.vals['lk-rq-n'] = '1'; const before = env.posts.length; await ctx._lkRqSend();
    ok(env.posts.length === before && /ít nhất 5 ký tự/.test(env.els['lk-res'].innerHTML), 'lý do < 5 ký tự → báo lỗi, không gửi');
    // 3. Gửi hợp lệ: đúng SĐT/ngày/tên của lần tạo bị DUP + lý do + n; thành công → báo đã gửi, tải lại danh sách yêu cầu
    env.vals['lk-rq-reason'] = '  mua   thêm 1 nhẫn '; env.vals['lk-rq-n'] = '2'; env.replies.luckyRequest = { ok: true, reqId: 'LQ99', status: 'cho_duyet', notified: 2 };
    await ctx._lkRqSend(); await flush(); const p = env.posts[env.posts.length - 1];
    ok(p.action === 'luckyRequest' && p.token === 'TOK' && p.phone === '0966238929' && p.date === '2026-12-15' && p.n === 2 && p.name === 'Lan' && p.reason === 'mua thêm 1 nhẫn', 'gửi đúng luckyRequest: ' + JSON.stringify(p));
    ok(/Đã gửi quản lý duyệt/.test(env.els['lk-res'].innerHTML) && /LQ99/.test(env.els['lk-res'].innerHTML) && !/data-lk="rq-send"/.test(env.els['lk-res'].innerHTML), 'thành công → báo đã gửi (mã yêu cầu), ẩn ô nhập');
    ok(env.gets.some(g => /action=luckyReqList/.test(g)), 'gửi xong → tải lại khung yêu cầu');
    // 4. Máy chủ từ chối (đã có yêu cầu chờ / NODUP) → hiện đúng lỗi, giữ ô nhập để sửa
    const b = make('sale'); b.env.replies.luckyCreate = { ok: false, code: 'DUP', existing: ['T12-A'] }; b.env.vals['lk-phone'] = '0966238929'; b.env.vals['lk-date'] = '2026-12-15'; b.env.vals['lk-n'] = '1'; await b.ctx._lkCreate(false);
    b.env.vals['lk-rq-reason'] = 'mua thêm nhẫn'; b.env.vals['lk-rq-n'] = '1'; b.env.replies.luckyRequest = { ok: false, code: 'PENDING', error: 'Da co yeu cau cho Quan ly duyet cho khach nay' };
    await b.ctx._lkRqSend(); ok(/Da co yeu cau cho Quan ly duyet/.test(b.env.els['lk-res'].innerHTML) && /data-lk="rq-send"/.test(b.env.els['lk-res'].innerHTML), 'máy chủ từ chối → hiện lý do, giữ ô nhập');
    b.env.replies.luckyRequest = { ok: false, code: 'NODUP' }; await b.ctx._lkRqSend(); ok(/chưa có mã ngày đó/.test(b.env.els['lk-res'].innerHTML), 'NODUP → hướng dẫn bấm Tạo mã bình thường');
    b.env.replies.luckyRequest = () => { throw new Error('net'); }; await b.ctx._lkRqSend(); ok(/Không kết nối được máy chủ/.test(b.env.els['lk-res'].innerHTML), 'mất mạng → báo, không im lặng'); }
  // 5. Khung yêu cầu: admin thấy Duyệt/Từ chối ở dòng chờ; sale chỉ thấy trạng thái (mã đã duyệt + Copy; lý do từ chối)
  { const { ctx, env } = make('admin'); env.replies.luckyReqList = { ok: true, isAdmin: true, counts: { cho_duyet: 1, duyet: 1, tu_choi: 1 }, rows: [REQ(), REQ({ reqId: 'LQ2', status: 'duyet', codes: 'T12-X1,T12-X2' }), REQ({ reqId: 'LQ3', status: 'tu_choi', decideNote: 'không đủ đơn' })] };
    await ctx._lkRqLoad(); const h = env.els['lk-rq-panel'].innerHTML;
    ok(/data-lk="rq-ok" data-id="LQ1"/.test(h) && /data-lk="rq-no" data-id="LQ1"/.test(h) && !/data-id="LQ2"/.test(h) && !/data-id="LQ3"/.test(h), 'admin: chỉ dòng CHỜ có nút Duyệt/Từ chối');
    ok(/T12-X1,T12-X2/.test(h) && /không đủ đơn/.test(h) && /mua thêm 1 nhẫn/.test(h), 'hiện mã đã duyệt, lý do từ chối, lý do xin');
    // 6. Duyệt: gửi luckyDecide approve + số mã admin chọn + ghi chú; hiện mã mới + câu gửi khách; tải lại
    env.vals['lk-rq-note-LQ1'] = 'ok nhé'; env.vals['lk-rq-dn-LQ1'] = '1'; env.replies.luckyDecide = { ok: true, status: 'duyet', codes: ['T12-N1'], text: 'Mã của chị: T12-N1' };
    await ctx._lkRqDecide('LQ1', 'approve'); await flush(); const p = env.posts[env.posts.length - 1];
    ok(p.action === 'luckyDecide' && p.reqId === 'LQ1' && p.decision === 'approve' && p.n === 1 && p.note === 'ok nhé' && p.token === 'TOK', 'duyệt → luckyDecide approve + n + ghi chú: ' + JSON.stringify(p));
    ok(/Đã duyệt/.test(env.els['lk-rq-panel'].innerHTML) && /T12-N1/.test(env.els['lk-rq-panel'].innerHTML) && /Mã của chị/.test(env.els['lk-rq-panel'].innerHTML), 'duyệt xong → hiện mã mới + câu gửi khách');
    // 7. Từ chối + đã xử lý (DONE) + không phải admin (PERM)
    await ctx._lkRqDecide('LQ1', 'reject'); ok(env.posts[env.posts.length - 1].decision === 'reject', 'từ chối → decision reject');
    env.replies.luckyDecide = { ok: false, code: 'DONE', status: 'duyet' }; await ctx._lkRqDecide('LQ1', 'approve'); ok(/đã được xử lý/.test(env.els['lk-rq-panel'].innerHTML), 'đã xử lý rồi → báo, không duyệt 2 lần');
    env.replies.luckyDecide = { ok: false, code: 'PERM' }; await ctx._lkRqDecide('LQ1', 'approve'); ok(/Chỉ quản lý/.test(env.els['lk-rq-panel'].innerHTML), 'không đủ quyền → báo rõ'); }
  // 7b. Bấm 2 lần liên tiếp chỉ gửi 1 lần (không duyệt/gửi trùng)
  { const { ctx, env } = make('admin'); env.replies.luckyReqList = { ok: true, isAdmin: true, counts: {}, rows: [REQ()] }; await ctx._lkRqLoad(); env.replies.luckyDecide = { ok: true, status: 'duyet', codes: ['T12-N1'], text: 't' };
    const n0 = env.posts.length; await Promise.all([ctx._lkRqDecide('LQ1', 'approve'), ctx._lkRqDecide('LQ1', 'approve')]); ok(env.posts.length - n0 === 1, 'bấm Duyệt 2 lần liên tiếp → chỉ 1 lần gọi máy chủ');
    const s2 = make('sale'); s2.env.replies.luckyCreate = { ok: false, code: 'DUP', existing: ['A'] }; s2.env.vals['lk-phone'] = '0966238929'; s2.env.vals['lk-date'] = '2026-12-15'; s2.env.vals['lk-n'] = '1'; await s2.ctx._lkCreate(false);
    s2.env.vals['lk-rq-reason'] = 'mua thêm nhẫn'; s2.env.vals['lk-rq-n'] = '1'; s2.env.replies.luckyRequest = { ok: true, reqId: 'LQ5' }; const m0 = s2.env.posts.length; await Promise.all([s2.ctx._lkRqSend(), s2.ctx._lkRqSend()]); ok(s2.env.posts.length - m0 === 1, 'bấm Gửi 2 lần liên tiếp → chỉ 1 yêu cầu'); }
  { const { ctx, env } = make('sale'); env.replies.luckyReqList = { ok: true, isAdmin: false, counts: { cho_duyet: 1, duyet: 0, tu_choi: 0 }, rows: [REQ()] };
    await ctx._lkRqLoad(); const h = env.els['lk-rq-panel'].innerHTML; ok(/Chờ duyệt/.test(h) && !/data-lk="rq-ok"/.test(h), 'sale: thấy yêu cầu của mình, KHÔNG có nút duyệt'); }
  // 8. Không có yêu cầu: admin thấy "Chưa có yêu cầu nào"; lỗi tải → báo
  { const { ctx, env } = make('admin'); env.replies.luckyReqList = { ok: true, isAdmin: true, counts: {}, rows: [] }; await ctx._lkRqLoad(); ok(/Chưa có yêu cầu nào/.test(env.els['lk-rq-panel'].innerHTML), 'rỗng → "Chưa có yêu cầu nào"');
    env.replies.luckyReqList = { ok: false, code: 'ERR' }; ctx._lk.rl.data = null; await ctx._lkRqLoad(); ok(/Không tải được yêu cầu/.test(env.els['lk-rq-panel'].innerHTML), 'lỗi tải → báo'); }
  // 9. Chống XSS: lý do/tên có thẻ HTML phải bị escape
  { const { ctx, env } = make('admin'); env.replies.luckyReqList = { ok: true, isAdmin: true, counts: {}, rows: [REQ({ reason: '<img src=x onerror=1>', name: '<b>X</b>' })] }; await ctx._lkRqLoad(); const h = env.els['lk-rq-panel'].innerHTML; ok(!/<img src=x/.test(h) && !/<b>X<\/b>/.test(h), 'lý do/tên khách được escape (chống chèn HTML)'); }
  finished = true; console.log(fails ? '\nFAILED ' + fails : '\nALL LUCKY-REQUEST-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
var finished = false;
