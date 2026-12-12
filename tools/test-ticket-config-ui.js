#!/usr/bin/env node
// Test "⚙ Cài luồng ticket" trong tab Ticket (js/99-g-order-from-profile.js): CHỈ ADMIN; tải cấu hình hiện tại; kiểm tra dữ liệu trước khi lưu
// (hạn, giờ làm việc, phút, người được giao bắt buộc khi có người được báo thêm); ghi Settings 'ticketConfig'. Chạy: node tools/test-ticket-config-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '99-g-order-from-profile.js'), 'utf8');
const wrap = { innerHTML: '' }, calls = [], vals = {}; let saved = '', saveOk = true;
const ctx = { console, Date, JSON, Math, Object, Number, String, Array, encodeURIComponent, localStorage: { getItem: () => 'TK' }, gsUrl: 'https://gas/x', toast: m => calls.push('toast:' + m), prompt: () => '',
  registerExtraTab() {}, document: { getElementById: id => (id === 'xt-wrap-ticket' ? wrap : (id in vals ? { value: vals[id] } : null)) },
  fetch: async (url, o) => { if (o && o.body) { calls.push('POST ' + o.body); return { json: async () => (saveOk ? { ok: true } : { ok: false, error: 'FORBIDDEN' }) }; } calls.push('GET ' + url);
    return { json: async () => (/getSetting/.test(url) ? { value: saved } : { ok: true, canManage: true, types: { khieu_nai: 'Khiếu nại', ho_tro: 'Hỗ trợ', doi_tra: 'Đổi trả', danh_bong: 'Đánh bóng', bao_hanh: 'Bảo hành', kiem_dinh: 'Kiểm định' }, rows: [] }) }; } };
vm.createContext(ctx); vm.runInContext(src, ctx);
const run = c => vm.runInContext(c, ctx), J = x => JSON.stringify(x);
const V = o => Object.assign({ h: { khieu_nai: 24, ho_tro: 24, doi_tra: 72, danh_bong: 72, bao_hanh: 168, kiem_dinh: 168 }, a: {}, n: {}, os: '08:00', oe: '17:00', im: 30, fm: 120 }, o);
const B = v => run('_tkcBuild(' + J(v) + ')');
(async () => {
  // 1) chỉ admin thấy nút cài
  await ctx._tktLoad(); ok(!/Cài luồng ticket/.test(wrap.innerHTML), 'chưa đăng nhập admin: không có nút cài luồng');
  ctx.currentUser = { role: 'leader' }; ctx._tktRender(); ok(!/Cài luồng ticket/.test(wrap.innerHTML), 'leader không thấy (chỉ admin)');
  ctx.currentUser = { role: 'admin' }; ctx._tktRender(); ok(/Cài luồng ticket/.test(wrap.innerHTML) && !/tkc-h-/.test(wrap.innerHTML), 'admin thấy nút, form đóng sẵn');
  // 2) mở: tải cấu hình hiện tại (chưa cài → mặc định)
  saved = ''; calls.length = 0; ctx._tkcToggle(); await new Promise(r => setTimeout(r, 10));
  ok(calls.some(c => /GET .*action=getSetting&key=ticketConfig/.test(c)), 'mở form → đọc ticketConfig: ' + calls.join('|'));
  ok(/tkc-h-khieu_nai/.test(wrap.innerHTML) && /tkc-h-kiem_dinh/.test(wrap.innerHTML) && (wrap.innerHTML.match(/tkc-a-/g) || []).length === 6 && /value="24"/.test(wrap.innerHTML) && /value="168"/.test(wrap.innerHTML) && /value="08:00"/.test(wrap.innerHTML) && /value="17:00"/.test(wrap.innerHTML), 'form 6 loại với mặc định 24/72/168h, 08:00–17:00');
  // 3) cấu hình đã cài sẵn được hiện lại (người giao + người báo thêm), escape HTML
  saved = J({ dueHours: { khieu_nai: 12 }, owners: { doi_tra: ['Lan <x>', 'Trưởng phòng CSKH', 'Duyên'] }, officeStart: '09:00', inHoursMinutes: 20 });
  ctx._tkt.cfg = null; await ctx._tkcLoad();
  ok(/id="tkc-h-khieu_nai" type="number" min="1" value="12"/.test(wrap.innerHTML) && /id="tkc-a-doi_tra" value="Lan &lt;x&gt;"/.test(wrap.innerHTML) && /id="tkc-n-doi_tra" value="Trưởng phòng CSKH, Duyên"/.test(wrap.innerHTML) && !/Lan <x>/.test(wrap.innerHTML), 'hiện lại cấu hình đã lưu + escape');
  ok(/value="09:00"/.test(wrap.innerHTML) && /id="tkc-im" type="number" min="1" value="20"/.test(wrap.innerHTML) && /id="tkc-fm" type="number" min="1" value="120"/.test(wrap.innerHTML) && /id="tkc-h-doi_tra" type="number" min="1" value="72"/.test(wrap.innerHTML), 'trường thiếu dùng mặc định');
  // 4) kiểm tra dữ liệu
  ok(B(V({ h: Object.assign(V().h, { ho_tro: 0 }) })).err, 'hạn ≤ 0 bị chặn');
  ok(B(V({ h: Object.assign(V().h, { ho_tro: 'abc' }) })).err, 'hạn không phải số bị chặn');
  ok(B(V({ os: '17:00', oe: '08:00' })).err && B(V({ os: '08:00', oe: '08:00' })).err && B(V({ os: 'xx', oe: '17:00' })).err, 'giờ làm việc ngược/bằng/sai định dạng bị chặn');
  ok(!B(V({ os: '9:00', oe: '17:00' })).err && !B(V({ os: '08:00', oe: '21:00' })).err, 'so giờ theo SỐ phút ("9:00" < "17:00" đúng, dù chuỗi dài ngắn khác nhau)');
  ok(B(V({ im: 0 })).err && B(V({ fm: -1 })).err, 'phút trả lời ≤ 0 bị chặn');
  ok(/NGƯỜI ĐƯỢC GIAO/.test(B(V({ n: { doi_tra: 'Trưởng phòng' } })).err), 'có người báo thêm mà thiếu người được giao → bị chặn');
  let r = B(V({ a: { doi_tra: ' Lan ', khieu_nai: 'Hoa' }, n: { doi_tra: 'Trưởng phòng, lan, , Duyên', khieu_nai: '' } }));
  ok(!r.err && J(r.cfg.owners) === J({ khieu_nai: ['Hoa'], doi_tra: ['Lan', 'Trưởng phòng', 'Duyên'] }), 'owners = [người giao, ...báo thêm], bỏ trống, bỏ trùng không phân biệt hoa thường: ' + J(r.cfg && r.cfg.owners));
  ok(r.cfg.dueHours.bao_hanh === 168 && r.cfg.officeStart === '08:00' && r.cfg.inHoursMinutes === 30, 'giữ đủ hạn/giờ/phút');
  ok(J(B(V()).cfg.owners) === '{}', 'không nhập ai → owners rỗng (vẫn hợp lệ)');
  // 5) lưu: POST setSetting đúng khoá; thiếu dữ liệu không gửi; lỗi quyền hiện ra
  Object.assign(vals, { 'tkc-os': '08:00', 'tkc-oe': '21:00', 'tkc-im': '30', 'tkc-fm': '120' });
  ['khieu_nai', 'ho_tro', 'doi_tra', 'danh_bong', 'bao_hanh', 'kiem_dinh'].forEach(k => { vals['tkc-h-' + k] = '24'; vals['tkc-a-' + k] = ''; vals['tkc-n-' + k] = ''; });
  vals['tkc-a-khieu_nai'] = 'Hoa'; vals['tkc-n-khieu_nai'] = 'Trưởng phòng CSKH';
  calls.length = 0; await ctx._tkcSave();
  const post = calls.filter(c => /^POST/.test(c))[0] || ''; const body = post ? JSON.parse(post.slice(5)) : {};
  ok(body.action === 'setSetting' && body.key === 'ticketConfig' && body.token === 'TK', 'POST setSetting ticketConfig có token: ' + post.slice(0, 120));
  const cfg = JSON.parse(body.value); ok(J(cfg.owners) === J({ khieu_nai: ['Hoa', 'Trưởng phòng CSKH'] }) && cfg.officeEnd === '21:00' && cfg.dueHours.doi_tra === 24, 'giá trị lưu đúng: ' + body.value.slice(0, 160));
  ok(calls.some(c => /toast:✓ Đã lưu luồng ticket/.test(c)), 'báo lưu thành công');
  vals['tkc-h-ho_tro'] = '0'; calls.length = 0; await ctx._tkcSave(); ok(!calls.some(c => /^POST/.test(c)) && calls.some(c => /toast:❌/.test(c)), 'dữ liệu sai → không gửi, báo lỗi');
  vals['tkc-h-ho_tro'] = '24'; saveOk = false; calls.length = 0; await ctx._tkcSave(); ok(calls.some(c => /toast:❌ FORBIDDEN/.test(c)), 'GAS từ chối (không phải admin) → báo lỗi');
  // 6) cấu hình hỏng không làm vỡ form
  saved = '{xấu'; ctx._tkt.cfg = null; await ctx._tkcLoad(); ok(/value="24"/.test(wrap.innerHTML) && /tkc-os/.test(wrap.innerHTML), 'JSON hỏng → dùng mặc định');
  console.log('ALL TICKET CONFIG UI TESTS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
