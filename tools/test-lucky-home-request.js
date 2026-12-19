#!/usr/bin/env node
// Ô nhanh "🎁 Mã bốc thăm" ở TRANG CHỦ (js/111-lucky.js): gặp DUP → sale xin QUẢN LÝ DUYỆT (luckyHomeRequest_). Chạy: node tools/test-lucky-home-request.js -> "ALL LUCKY-HOME-REQUEST TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '111-lucky.js'), 'utf8');
function make(role) {
  const posts = [], els = {}, vals = { 'lkh-phone': '0966 238 929', 'lkh-n': '2' }; const rep = {};
  const mk = id => (els[id] = els[id] || { innerHTML: '', disabled: false });
  const ctx = { console, JSON, Math, Object, Array, String, Number, Promise, Date, RegExp, Error, encodeURIComponent, gsUrl: 'https://gas', localStorage: { getItem: () => 'TOK' }, _EXTRA_TABS: {}, _authAccount: { role }, _bootstrapAdmin: false, navigator: {},
    document: { getElementById: id => { if (id in vals) { const o = mk(id); Object.defineProperty(o, 'value', { get: () => vals[id], set: v => { vals[id] = v; }, configurable: true }); return o; } return mk(id); }, querySelector: () => ({}) },
    fetch: async (u, o) => { const b = JSON.parse(o.body); posts.push(b); const r = rep[b.action]; return { json: async () => (typeof r === 'function' ? r(b) : r) }; } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx); return { ctx, posts, els, vals, rep };
}
(async () => {
  const s = make('sale'); s.rep.luckyCreate = { ok: false, code: 'DUP', existing: ['T12-AAAAAA'] };
  await s.ctx.luckyHomeCreate_(); let h = s.els['lkh-res'].innerHTML;
  ok(/id="lkh-rq-reason"/.test(h) && /luckyHomeRequest_\(\)/.test(h) && !/Tạo thêm lô/.test(h) && !/nhờ admin/.test(h), 'sale gặp DUP ở trang chủ → ô lý do + nút "Gửi quản lý duyệt", không có "Tạo thêm lô"');
  s.vals['lkh-rq-reason'] = 'ab'; let n0 = s.posts.length; await s.ctx.luckyHomeRequest_();
  ok(s.posts.length === n0 && /ít nhất 5 ký tự/.test(s.els['lkh-res'].innerHTML), 'lý do < 5 ký tự → báo, không gửi');
  s.vals['lkh-rq-reason'] = '  khách  mua thêm 1 nhẫn '; s.rep.luckyRequest = { ok: true, reqId: 'LQ7' }; n0 = s.posts.length;
  await Promise.all([s.ctx.luckyHomeRequest_(), s.ctx.luckyHomeRequest_()]);
  const p = s.posts[s.posts.length - 1];
  ok(s.posts.length - n0 === 1, 'bấm Gửi 2 lần liên tiếp → chỉ 1 yêu cầu');
  const today = new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10);
  ok(p.action === 'luckyRequest' && p.token === 'TOK' && p.phone === '0966 238 929' && p.date === today && p.n === 2 && p.reason === 'khách mua thêm 1 nhẫn', 'gửi đúng SĐT/ngày/số mã của lần vừa bị DUP + lý do: ' + JSON.stringify(p));
  ok(/Đã gửi quản lý duyệt/.test(s.els['lkh-res'].innerHTML) && /LQ7/.test(s.els['lkh-res'].innerHTML) && s.vals['lkh-phone'] === '', 'thành công → báo đã gửi + xoá ô SĐT');
  // máy chủ từ chối / mất mạng
  const b = make('sale'); b.rep.luckyCreate = { ok: false, code: 'DUP', existing: ['A'] }; await b.ctx.luckyHomeCreate_(); b.vals['lkh-rq-reason'] = 'mua thêm nhẫn';
  b.rep.luckyRequest = { ok: false, code: 'PENDING', error: 'Da co yeu cau cho Quan ly duyet cho khach nay' }; await b.ctx.luckyHomeRequest_();
  ok(/Da co yeu cau cho Quan ly duyet/.test(b.els['lkh-res'].innerHTML) && /lkh-rq-reason/.test(b.els['lkh-res'].innerHTML), 'máy chủ từ chối → hiện lý do, giữ ô nhập');
  b.rep.luckyRequest = () => { throw new Error('net'); }; await b.ctx.luckyHomeRequest_(); ok(/Không kết nối được máy chủ/.test(b.els['lkh-res'].innerHTML), 'mất mạng → báo, không im lặng');
  // Admin: vẫn "Tạo thêm lô", không hiện ô xin duyệt; tạo mã bình thường thì không có ô xin duyệt
  const a = make('admin'); a.rep.luckyCreate = { ok: false, code: 'DUP', existing: ['A'] }; await a.ctx.luckyHomeCreate_();
  ok(/Tạo thêm lô/.test(a.els['lkh-res'].innerHTML) && !/lkh-rq-reason/.test(a.els['lkh-res'].innerHTML), 'admin gặp DUP → vẫn "Tạo thêm lô", không hiện ô xin duyệt');
  const c = make('sale'); c.rep.luckyCreate = { ok: false, code: 'PHONE' }; await c.ctx.luckyHomeCreate_(); ok(!/lkh-rq-reason/.test(c.els['lkh-res'].innerHTML), 'lỗi khác DUP → không hiện ô xin duyệt');
  // Tạo lại / Đóng → xoá trạng thái xin duyệt cũ (không gửi nhầm khách cũ)
  s.ctx.luckyHomeClear_(); ok(!/lkh-rq-reason|LQ7/.test(s.els['lkh-res'].innerHTML), 'Đóng → xoá trạng thái xin duyệt');
  const d = make('sale'); d.rep.luckyCreate = { ok: false, code: 'DUP', existing: ['A'] }; await d.ctx.luckyHomeCreate_(); d.rep.luckyCreate = { ok: false, code: 'PHONE' }; d.vals['lkh-phone'] = '12'; await d.ctx.luckyHomeCreate_(); d.vals['lkh-rq-reason'] = 'mua thêm nhẫn'; const m0 = d.posts.length; await d.ctx.luckyHomeRequest_();
  ok(d.posts.length === m0, 'tạo lại với SĐT khác (không còn DUP) → không gửi yêu cầu cho khách cũ');
  finished = true; console.log(fails ? '\nFAILED ' + fails : '\nALL LUCKY-HOME-REQUEST TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
var finished = false;
