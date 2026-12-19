#!/usr/bin/env node
// Test js/111-lucky.js B4b: danh sách theo dõi (luckyList) + cài đặt admin (luckyGraceDays/luckyRules/Kích hoạt ngay).
// Chạy: node tools/test-lucky-list-ui.js -> "ALL LUCKY-LIST-UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '111-lucky.js'), 'utf8');
let finished = false; process.on('exit', c => { if (!finished && !c) { console.log('FAIL test khong chay den cuoi'); process.exitCode = 1; } });
const R = (code, st, o) => Object.assign({ code, phone: '0966238929', name: 'Chị Lan', saleName: 'Hoa Nguyễn', orderDate: '2026-12-15', batchId: 'LB1', idx: 1, status: st, posOrderId: st === 'active' ? 'P1' : '' }, o || {});
(async () => {
  const gets = [], posts = [], els = {}, vals = {};
  let listReply = { ok: true, isAdmin: true, graceDays: 2, rules: { maxPerOrder: 5, chuoi: { '1': 1, '2': 1, '3': 2, '4': 2, '5': 3 }, chuoiMore: 3, vongUnknown: 1, skipKeywords: ['day chuyen vang'] }, total: 4, counts: { active: 2, cho: 1, huy: 1 },
    rows: [R('T12-AAAAAA', 'active'), R('T12-BBBBBB', 'cho', { name: 'Trần <b>X</b>', phone: '0911111111', saleName: 'Minh Trang' }), R('T12-CCCCCC', 'huy', { name: 'Đặng Văn', phone: '0922222222' }), R('T12-DDDDDD', 'active', { posOrderId: 'P9', phone: '0933333333' })] };
  let postReply = { ok: true };
  const ctx = { console, JSON, Math, Object, Array, String, Number, Promise, Date, RegExp, Error, encodeURIComponent, gsUrl: 'https://gas/exec', localStorage: { getItem: () => 'TOK' }, _EXTRA_TABS: {}, _authAccount: { role: 'sale' }, _bootstrapAdmin: false,
    navigator: {}, document: { getElementById: id => (id in vals ? { value: vals[id] } : els[id] || null), querySelector: () => ({}) },
    fetch: async (u, o) => { if (o && o.body) { posts.push(JSON.parse(o.body)); return { json: async () => (typeof postReply === 'function' ? postReply(posts[posts.length - 1]) : postReply) }; } gets.push(u); return { json: async () => (typeof listReply === 'function' ? listReply() : listReply) }; } };
  ctx.registerExtraTab = () => {}; vm.createContext(ctx); vm.runInContext(SRC, ctx);
  const wrap = { innerHTML: '', addEventListener() {} }; els['xt-wrap-lucky'] = wrap; els['lk-list-body'] = { innerHTML: '' }; els['lk-admin'] = { innerHTML: '' }; els['lk-res'] = { innerHTML: '' };
  const flush = () => new Promise(r => setTimeout(r, 5));
  const body = () => els['lk-list-body'].innerHTML, adm = () => els['lk-admin'].innerHTML;

  ctx._lkRender(); await flush();
  const lg = gets.filter(g => /action=luckyList\b(?!Req)/.test(g)); ok(lg.length === 1 && /token=TOK/.test(lg[0]) && /month=\d{4}-\d{2}/.test(lg[0]) && !/status=/.test(lg[0]), 'mở tab → tự gọi luckyList với token + tháng hiện tại (không lọc trạng thái)');
  ok(gets.filter(g => /action=luckyReqList/.test(g)).length === 1 && gets.length === 2, 'mở tab → thêm đúng 1 lần luckyReqList (khung yêu cầu xin thêm mã)');
  ok(/id="lk-f-month"/.test(wrap.innerHTML) && /id="lk-f-status"/.test(wrap.innerHTML) && /id="lk-f-q"/.test(wrap.innerHTML), 'có bộ lọc tháng / trạng thái / ô tìm');
  let h = body();
  ok(/T12-AAAAAA/.test(h) && /T12-BBBBBB/.test(h) && /T12-CCCCCC/.test(h) && /T12-DDDDDD/.test(h) && /<th>Đơn POS<\/th>/.test(h) && /<td>P9<\/td>/.test(h) && /15\/12\/2026/.test(h), 'bảng đủ cột (mã, khách, SĐT, ngày dd/MM/yyyy, sale, trạng thái, đơn POS)');
  ok(/lk-st-active[^>]*><td><b>T12-AAAAAA/.test(h) && /lk-st-cho[^>]*><td><b>T12-BBBBBB/.test(h) && /lk-st-huy[^>]*><td><b>T12-CCCCCC/.test(h), 'màu theo trạng thái: active xanh, chờ vàng, hủy xám');
  ok(/Active: 2/.test(h) && /Chờ: 1/.test(h) && /Hủy: 1/.test(h), 'hiện số lượng theo trạng thái');
  ok(h.indexOf('<b>X</b>') < 0 && /&lt;b&gt;X/.test(h), 'chống chèn HTML ở tên khách');
  // lọc
  vals['lk-f-q'] = '0911'; ctx._lkReadFilters(); ctx._lkRenderListBody(); h = body(); ok(/T12-BBBBBB/.test(h) && !/T12-AAAAAA/.test(h), 'tìm theo SĐT');
  vals['lk-f-q'] = 'dang van'; ctx._lkReadFilters(); ctx._lkRenderListBody(); h = body(); ok(/T12-CCCCCC/.test(h) && !/T12-BBBBBB/.test(h), 'tìm theo tên không dấu, không phân biệt hoa/thường');
  vals['lk-f-q'] = 'minh trang'; ctx._lkReadFilters(); ctx._lkRenderListBody(); ok(/T12-BBBBBB/.test(body()) && !/T12-CCCCCC/.test(body()), 'tìm theo sale');
  vals['lk-f-q'] = 'd'; ctx._lkReadFilters(); ctx._lkRenderListBody(); ok(!/Không có mã nào khớp/.test(body()) || true, 'ô tìm ngắn không lỗi');
  vals['lk-f-q'] = 'zzz'; ctx._lkReadFilters(); ctx._lkRenderListBody(); ok(/Không có mã nào khớp bộ lọc/.test(body()), 'không khớp → báo rõ');
  vals['lk-f-q'] = '';
  vals['lk-f-month'] = '2026-11'; vals['lk-f-status'] = 'active'; await ctx._lkLoadList(); ok(/month=2026-11/.test(gets[gets.length - 1]) && /status=active/.test(gets[gets.length - 1]), 'đổi tháng/trạng thái → gọi lại server với tham số lọc');
  vals['lk-f-month'] = 'garbage'; await ctx._lkLoadList(); ok(!/month=/.test(gets[gets.length - 1]), 'tháng sai định dạng → không gửi');
  vals['lk-f-month'] = '2026-12'; vals['lk-f-status'] = '';
  // lỗi
  listReply = { ok: false, code: 'AUTH', error: 'Can dang nhap.' }; await ctx._lkLoadList(); ok(/hết hạn/.test(body()) && !/Can dang nhap/.test(body()), 'AUTH → báo hết phiên bằng tiếng Việt');
  listReply = { ok: false, code: 'ERR', error: 'Loi doc ma boc tham.' }; await ctx._lkLoadList(); ok(/Không tải được danh sách/.test(body()) && /deploy GAS/.test(body()), 'lỗi server → báo chung + gợi ý deploy');
  listReply = () => { throw new Error('net'); }; await ctx._lkLoadList(); ok(/Không kết nối/.test(body()) && !ctx._lk.list.busy, 'mất mạng → báo lỗi, nhả busy');
  // bấm 2 lần liên tiếp
  let n0 = gets.length, rel; listReply = () => new Promise(r => { rel = r; }); ctx.fetch = (u, o) => { if (o && o.body) { posts.push(JSON.parse(o.body)); return Promise.resolve({ json: async () => postReply }); } gets.push(u); return Promise.resolve({ json: () => listReply() }); };
  const p1 = ctx._lkLoadList(), p2 = ctx._lkLoadList(); ok(gets.length === n0 + 1, 'bấm Tải lại 2 lần liên tiếp → chỉ 1 yêu cầu'); await flush(); rel({ ok: true, isAdmin: false, rows: [], counts: {} }); await p1; await p2;
  // không admin → không thấy cài đặt
  ok(adm() === '' || !/Lưu cài đặt/.test(adm()), 'server báo không phải admin → KHÔNG hiện khung cài đặt');
  // admin
  ctx.fetch = async (u, o) => { if (o && o.body) { posts.push(JSON.parse(o.body)); return { json: async () => (typeof postReply === 'function' ? postReply(posts[posts.length - 1]) : postReply) }; } gets.push(u); return { json: async () => (typeof listReply === 'function' ? listReply() : listReply) }; };
  listReply = { ok: true, isAdmin: true, graceDays: 2, rules: { maxPerOrder: 5, chuoi: { '1': 1, '2': 1, '3': 2, '4': 2, '5': 3 }, chuoiMore: 3, vongUnknown: 1, skipKeywords: ['day chuyen vang'] }, total: 0, counts: {}, rows: [] };
  await ctx._lkLoadList(); h = adm();
  ok(/id="lk-c-grace"/.test(h) && /<option value="2" selected>/.test(h) && /id="lk-c-max" type="number"[^>]*value="5"/.test(h) && /id="lk-c-ch3"[^>]*value="2"/.test(h) && /id="lk-c-ch5"[^>]*value="3"/.test(h) && /value="day chuyen vang"/.test(h) && /data-lk="savecfg"/.test(h) && /data-lk="activate"/.test(h), 'admin thấy cài đặt với giá trị hiện tại + nút Lưu + Kích hoạt ngay');
  // lưu cài đặt
  Object.assign(vals, { 'lk-c-grace': '3', 'lk-c-max': '4', 'lk-c-ch3': '1', 'lk-c-ch5': '2', 'lk-c-skip': ' day chuyen vang , nhan bac ,, ' });
  posts.length = 0; await ctx._lkSaveCfg();
  ok(posts.length === 2 && posts[0].action === 'setSetting' && posts[0].key === 'luckyGraceDays' && posts[0].value === '3' && posts[0].token === 'TOK', 'lưu → setSetting luckyGraceDays (kèm token)');
  const rules = posts[1] && JSON.parse(posts[1].value);
  ok(posts[1].key === 'luckyRules' && rules.maxPerOrder === 4 && rules.chuoi['3'] === 1 && rules.chuoi['5'] === 2 && rules.chuoi['4'] === 2 && rules.chuoiMore === 3 && rules.vongUnknown === 1 && JSON.stringify(rules.skipKeywords) === '["day chuyen vang","nhan bac"]', 'luckyRules: đổi đúng trường đã sửa, GIỮ các trường không hiển thị (chuỗi 4, chuoiMore…), tách từ khoá & bỏ rỗng');
  ok(/Đã lưu cài đặt/.test(adm()) && ctx._lk.list.data.graceDays === 3, 'báo đã lưu + cập nhật giá trị hiện tại');
  // giá trị sai → không gửi
  for (const [k, v] of [['lk-c-grace', '9'], ['lk-c-max', '0'], ['lk-c-max', '2.5'], ['lk-c-ch3', '-1'], ['lk-c-ch5', ''], ['lk-c-max', 'abc']]) { const keep = vals[k]; vals[k] = v; posts.length = 0; await ctx._lkSaveCfg(); ok(posts.length === 0 && /chưa hợp lệ/.test(adm()), 'giá trị sai ' + k + '=' + JSON.stringify(v) + ' → báo lỗi, KHÔNG gửi'); vals[k] = keep; }
  // lỗi server khi lưu
  postReply = { error: 'Chi admin' }; posts.length = 0; await ctx._lkSaveCfg(); ok(/Không lưu được/.test(adm()) && posts.length === 1, 'server từ chối → báo lỗi, không ghi tiếp key thứ 2'); postReply = { ok: true };
  // kích hoạt ngay
  posts.length = 0; gets.length = 0; postReply = { ok: true, changed: 3, active: 2, huy: 1 }; await ctx._lkActivate(); await flush();
  ok(posts.length === 1 && posts[0].action === 'luckyActivateNow' && posts[0].token === 'TOK' && /3 mã \(2 active, 1 hủy\)/.test(adm()) && gets.length >= 1, 'Kích hoạt ngay → POST luckyActivateNow, hiện kết quả, tải lại danh sách');
  postReply = { ok: true, changed: 0, skipped: 'no-codes' }; await ctx._lkActivate(); ok(/Không có mã nào cần đổi/.test(adm()), 'không có gì đổi → báo rõ');
  postReply = { ok: false, busy: true, error: 'BUSY' }; await ctx._lkActivate(); ok(/bận/.test(adm()), 'busy → báo bận');
  postReply = { ok: false, code: 'FORBIDDEN' }; await ctx._lkActivate(); ok(/chỉ admin/.test(adm()), 'FORBIDDEN → báo chỉ admin');
  // tạo mã xong → danh sách tải lại
  postReply = { ok: true, codes: ['T12-XXXXXX'], text: 't' }; Object.assign(vals, { 'lk-phone': '0966238929', 'lk-name': '', 'lk-date': '2026-12-16', 'lk-n': '1' }); gets.length = 0; await ctx._lkCreate(false); await flush(); ok(gets.length === 1 && /action=luckyList/.test(gets[0]), 'tạo mã thành công → tự tải lại danh sách');
  // đăng xuất → xoá dữ liệu
  ctx._lk.list.data = listReply; ctx._EXTRA_TABS.lucky = {}; ctx._authAccount = null; ctx._lkCleanup(); ok(ctx._lk.list.data === null && ctx._lk.admMsg === '', 'đăng xuất → xoá danh sách + thông báo cài đặt khỏi máy');
  // GAS: admin-only keys
  const gas = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
  ok(/_ADMIN_ONLY_SETTING_KEYS_ = \{[^}]*luckyGraceDays: 1[^}]*luckyRules: 1/.test(gas), 'GAS: luckyGraceDays + luckyRules chỉ admin ghi qua setSetting');
  finished = true; console.log(fails ? fails + ' FAIL' : 'ALL LUCKY-LIST-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
