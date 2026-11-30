#!/usr/bin/env node
// Test B2 (27/11): ô "Ghi chú chia tỷ lệ" của sale — máy chủ THẬT (kenhDoPost_/kenhDoGet_ trên sheet giả) + giao diện thật (js/100-b, js/100-c).
// Chạy: node tools/test-kenh-split-note.js -> "ALL KENH SPLIT NOTE TESTS PASSED"
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const { makeKenhWorld } = require('./kenh-test-world');
(async () => {
  const W = makeKenhWorld(), { w, run, flush, modal, posts } = W;
  const base = { phone: '0943028399', custName: 'Lan', kenh: 'Page HT3', saleName: 'Hoa, Nam', product: 'SP1 + SP2', phanLoai: 'Thanh toán toàn bộ', total: 2250000, deposit: 0 };
  // 1) máy chủ: lưu, cắt gọn, mặc định rỗng (UI cũ không gửi trường này)
  let r = await W.post('kenhSave', { refKey: 'a1', order: Object.assign({ splitNote: '  SP1 chia 2 sale, SP2 chỉ 1 sale  ' }, base) });
  ok(r.ok && r.order.splitNote === 'SP1 chia 2 sale, SP2 chỉ 1 sale', 'tạo đơn: lưu ghi chú chia tỷ lệ (đã cắt khoảng trắng)');
  const id1 = r.order.id;
  r = await W.post('kenhSave', { refKey: 'a2', order: base });
  ok(r.ok && r.order.splitNote === '', 'tạo đơn KHÔNG gửi splitNote (giao diện cũ): lưu rỗng, không lỗi');
  const id2 = r.order.id;
  r = await W.post('kenhSave', { refKey: 'a3', order: Object.assign({ splitNote: 'x'.repeat(1500) }, base) });
  ok(r.ok && r.order.splitNote.length === 1000, 'ghi chú dài bị cắt ở 1000 ký tự');
  // 2) máy chủ: sửa từng phần, chỉ đổi đúng trường
  r = await W.post('kenhUpdate', { id: id2, patch: { splitNote: 'SP1 2 sale' } });
  ok(r.ok && r.order.splitNote === 'SP1 2 sale' && r.order.product === 'SP1 + SP2' && r.order.total === 2250000, 'kenhUpdate chỉ splitNote: lưu đúng, các trường khác giữ nguyên');
  r = await W.server.get('kenhOrder', { id: id2 });
  ok(r.ok && r.order.splitNote === 'SP1 2 sale' && r.comments.some(c => c.kind === 'sys' && /splitNote/.test(c.text)), 'đọc lại đúng + ghi dòng hệ thống "đã sửa thông tin đơn"');
  r = await W.post('kenhUpdate', { id: id2, patch: { splitNote: '' } });
  ok(r.ok && r.order.splitNote === '', 'xoá ghi chú (để trống) được');
  // 3) giao diện: form tạo có ô + payload
  run("_kn.data = { stages:['Tiếp nhận đơn'], channels:[{name:'Page HT3',count:1}], phanLoai:['Thanh toán toàn bộ','Cọc trước','Thu COD'], orders:[] }");
  w._knOpenCreateSafe();
  let h = modal().innerHTML;
  ok(h.includes('Ghi chú chia tỷ lệ') && h.includes('id="knf-splitNote"'), 'form tạo nhiệm vụ có ô "Ghi chú chia tỷ lệ"');
  run("_knfSet('splitNote','  SP1 2 sale  ')");
  ok(run("_knfPayload(_knf).splitNote") === 'SP1 2 sale', 'payload gửi lên: splitNote đã cắt khoảng trắng');
  // 4) giao diện: chi tiết hiển thị (thoát HTML) + chỉ hiện khi có
  await w._knOpenDetail(id1);
  h = modal().innerHTML;
  ok(h.includes('Ghi chú chia tỷ lệ (sale ghi)') && h.includes('SP1 chia 2 sale, SP2 chỉ 1 sale'), 'trang chi tiết hiện ghi chú chia tỷ lệ');
  await w._knOpenDetail(id2);
  ok(!modal().innerHTML.includes('Ghi chú chia tỷ lệ (sale ghi)'), 'đơn không có ghi chú: không hiện dòng thừa');
  await W.post('kenhUpdate', { id: id1, patch: { splitNote: '<img src=x onerror=1>' } });
  await w._knOpenDetail(id1);
  ok(!modal().innerHTML.includes('<img src=x') && modal().innerHTML.includes('&lt;img'), 'ghi chú chứa HTML được thoát');
  // 5) giao diện: sửa đơn chỉ gửi đúng trường đã đổi
  const o = (await W.server.get('kenhOrder', { id: id1 })).order;
  w._knOpenEdit(o);
  ok(modal().innerHTML.includes('id="knf-splitNote"') && run('_knf.splitNote') === '<img src=x onerror=1>', 'form sửa nạp sẵn ghi chú cũ');
  run("_knfSet('splitNote','SP1: An 30% - Bình 70%')");
  const n = posts.length; await w._knfSave(); await flush();
  const last = posts[posts.length - 1];
  ok(posts.length === n + 1 && last.action === 'kenhUpdate' && JSON.stringify(last.patch) === '{"splitNote":"SP1: An 30% - Bình 70%"}', 'sửa đơn: patch CHỈ gồm splitNote');
  ok((await W.server.get('kenhOrder', { id: id1 })).order.splitNote === 'SP1: An 30% - Bình 70%', 'máy chủ đã cập nhật');
  console.log('\nALL KENH SPLIT NOTE TESTS PASSED');
})().catch(e => { console.error('FAIL (lỗi chạy): ' + (e && e.stack || e)); process.exit(1); });
