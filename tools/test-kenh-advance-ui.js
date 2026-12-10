#!/usr/bin/env node
// Test B4b (27/11): giao diện nút "Chuyển tiếp" + dòng "đang chờ ai tiếp nhận"; SERVER THẬT + web thật (js/100-*).
// Chạy: node tools/test-kenh-advance-ui.js -> "ALL KENH ADVANCE UI TESTS PASSED"
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const { makeKenhWorld } = require('./kenh-test-world');
(async () => {
  const W = makeKenhWorld(), { w, run, flush, modal, posts } = W;
  W.server.users.push({ username: 'ld1', name: 'Lan Lên Đơn', role: 'cs' });
  const settings = { deptList: JSON.stringify([{ key: 'lenden', label: 'Lên đơn' }]), saleDepts: JSON.stringify({ 'Lan Lên Đơn': 'lenden' }), kenhFlow: JSON.stringify({ stages: { 'Tạo đơn POS': { depts: ['lenden'] }, 'Phân loại đơn': { depts: ['lenden'] } } }) };
  W.server.ctx.getSetting_ = k => (settings[k] === undefined ? '' : settings[k]);
  const base = { phone: '0943028399', custName: 'Lan', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: 2250000, deposit: 0 };
  const id = (await W.post('kenhSave', { refKey: 'v1', order: base }, 'hoa')).order.id;
  // 1) sale ở giai đoạn đầu: có nút
  W.as('hoa'); await w._knOpenDetail(id); let h = modal().innerHTML;
  ok(/➡ Chuyển tiếp → Tạo đơn POS/.test(h) && /id="knd-advnote"/.test(h), 'sale (người tạo) thấy nút "➡ Chuyển tiếp → Tạo đơn POS" + ô ghi chú');
  // 2) bấm đúp chỉ gửi 1 lần, ghi chú đi kèm (thoát HTML khi hiển thị lại)
  run("_knd.advNote = ' đủ thông tin <b>x</b> '");
  const n = posts.length; const p = w._kndAdvance(); w._kndAdvance(); await p; await flush();
  const last = posts[posts.length - 1];
  ok(posts.length === n + 1 && last.action === 'kenhAdvance' && last.id === id && last.note === 'đủ thông tin <b>x</b>', 'gửi đúng 1 lần kèm ghi chú đã cắt khoảng trắng');
  h = modal().innerHTML;
  ok(/Đã chuyển tiếp sang &quot;Tạo đơn POS&quot;/.test(h) && run('_knd.data.order.stage') === 'Tạo đơn POS', 'sau chuyển: hiện thông báo + giai đoạn mới');
  ok(!/➡ Chuyển tiếp →/.test(h) && /Đang chờ <b>Lan Lên Đơn<\/b> tiếp nhận/.test(h), 'sale hết nút (không thuộc phòng Lên đơn) nhưng thấy "Đang chờ Lan Lên Đơn tiếp nhận"');
  ok(/➡ tự động theo luồng/.test(h), 'việc tự giao có nhãn "tự động theo luồng"');
  // 3) người phòng Lên đơn thấy nút → chuyển tiếp tiếp
  W.as('ld1'); await w._knOpenDetail(id); h = modal().innerHTML;
  ok(/➡ Chuyển tiếp → Phân loại đơn/.test(h) && /Đang chờ <b>Lan Lên Đơn<\/b>/.test(h), 'ld1 thấy nút "Chuyển tiếp → Phân loại đơn" + dòng đang chờ');
  await w._kndAdvance(); await flush();
  ok(run('_knd.data.order.stage') === 'Phân loại đơn', 'ld1 chuyển tiếp thành công');
  // 4) lỗi máy chủ hiện rõ, nút còn để thử lại
  const real = w.fetch; w.fetch = async (u, o) => { if (o && o.method === 'POST') return { json: async () => ({ ok: false, error: 'Khong co quyen' }) }; return real(u, o); };
  await w._kndAdvance(); await flush();
  ok(/Khong co quyen/.test(modal().innerHTML) && /➡ Chuyển tiếp →/.test(modal().innerHTML), 'lỗi máy chủ: hiện lý do, nút vẫn còn');
  w.fetch = real;
  // 5) đơn đã Thành công (V2: 8 bước từ Tiếp nhận đơn): không nút
  W.as('sep'); for (let i = 0; i < 8; i++) await W.post('kenhAdvance', { id }, 'sep');
  await w._knOpenDetail(id); h = modal().innerHTML;
  ok(run('_knd.data.order.stage') === 'Thành công' && !/➡ Chuyển tiếp →/.test(h), 'đơn Thành công: không còn nút chuyển tiếp');
  // 6) người tạo không có quyền nhưng đơn có việc chờ: chỉ thấy dòng chờ, không nút
  const id2 = (await W.post('kenhSave', { refKey: 'v2', order: base }, 'hoa')).order.id; await W.post('kenhAdvance', { id: id2 }, 'hoa');
  W.as('hoa'); await w._knOpenDetail(id2); ok(!/id="knd-advnote"/.test(modal().innerHTML), 'người không có quyền: không có ô ghi chú / nút');
  console.log('\nALL KENH ADVANCE UI TESTS PASSED');
})().catch(e => { console.error('FAIL (lỗi chạy): ' + (e && e.stack || e)); process.exit(1); });
