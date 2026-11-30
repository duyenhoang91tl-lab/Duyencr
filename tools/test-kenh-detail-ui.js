// Test trang chi tiết đơn kênh (js/100-c-kenh-detail.js) chạy cùng SERVER THẬT (kenhDoGet_/kenhDoPost_ trên sheet giả): giai đoạn, thời gian, người theo dõi, sửa đơn, quyền.
// Chạy: node tools/test-kenh-detail-ui.js -> "ALL KENH DETAIL UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const { makeKenhWorld } = require('./kenh-test-world');
(async () => {
  const W = makeKenhWorld(), { w, run, flush, modal, toasts, posts } = W;
  const id = (await W.post('kenhSave', { refKey: 'r1', order: { phone: '0943028399', custName: 'Lan <b>', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: 2250000, deposit: 1000000 } }, 'hoa')).order.id;
  ok(w._knDur(30000) === '1 phút' && w._knDur(90 * 60000) === '1 giờ 30 phút' && w._knDur(50 * 3600000) === '2 ngày 2 giờ' && w._knDur(0) === '', 'định dạng thời lượng');
  const T = w._knStageTimes([{ stage: 'A', enterAt: 1000, leaveAt: 4000 }, { stage: 'B', enterAt: 4000, leaveAt: 5000 }, { stage: 'A', enterAt: 5000, leaveAt: '' }, { stage: 'Hoàn thành', enterAt: 100, leaveAt: '' }], 9000);
  ok(T.A === 7000 && T.B === 1000 && T['Hoàn thành'] === 0, 'cộng dồn thời gian từng giai đoạn; giai đoạn kết thúc không chạy tiếp');
  await w._knOpenDetail(id);
  let h = modal().innerHTML;
  ok(['Số điện thoại', 'Kênh bán', 'Sale bán', 'Sản phẩm order', 'Giá trị cọc', 'MÃ BỘ ĐẾM', 'MÃ NHIỆM VỤ', 'NGƯỜI TẠO', 'NGƯỜI THEO DÕI', 'THỜI GIAN TỪNG GIAI ĐOẠN'].every(t => h.includes(t)), 'đủ thông tin đơn + cột phải');
  ok(h.includes('Lan &lt;b&gt;') && !h.includes('Lan <b>') && h.includes('2.250.000đ') && h.includes('← Quay lại') && h.includes('✏️ Sửa'), 'thoát HTML, tiền có chấm, có nút Quay lại + Sửa');
  // chuyển giai đoạn
  await w._kndMove('Tạo đơn POS'); await flush();
  ok(run('_knd.data.order.stage') === 'Tạo đơn POS' && /Đã chuyển sang/.test(modal().innerHTML) && run('_knd.data.log.length') === 2, 'bấm giai đoạn → server đổi, tải lại, có nhật ký');
  // thất bại bắt buộc lý do
  const n = posts.length; w._kndMove('Thất bại'); ok(posts.length === n && /Lý do thất bại \(bắt buộc\)/.test(modal().innerHTML), 'Thất bại: hỏi lý do trước, chưa gửi');
  await w._kndFailOk(); ok(posts.length === n && /Phải ghi lý do/.test(modal().innerHTML), 'lý do trống: không gửi');
  run("_knd.failNote = 'Khách huỷ'"); await w._kndFailOk(); await flush();
  ok(run('_knd.data.order.stage') === 'Thất bại' && /Khách huỷ/.test(modal().innerHTML) && run('_knd.failAsk') === false, 'ghi lý do → chuyển Thất bại, hiện lý do');
  ok(!/onclick="_kndMove\(/.test(modal().innerHTML), 'đơn đã kết thúc: sale không còn nút chuyển');
  W.as('sep'); await w._knOpenDetail(id); ok(/onclick="_kndMove\(/.test(modal().innerHTML), 'admin vẫn mở lại được'); await w._kndMove('Đóng hàng'); await flush(); ok(run('_knd.data.order.stage') === 'Đóng hàng', 'admin mở lại thành công');
  W.as('hoa'); await w._knOpenDetail(id);
  // người theo dõi
  await w._kndFollow('mai'); await flush(); ok(run('_knd.data.order.followers.join()') === 'mai' && /Mai/.test(modal().innerHTML), 'thêm người theo dõi');
  W.as('mai'); await w._knOpenDetail(id);
  ok(run('_knd.data.canEdit') === false && !/✏️ Sửa|_kndUnfollow|onclick="_kndMove\(/.test(modal().innerHTML), 'người theo dõi: xem được, không có nút sửa/chuyển/bỏ');
  W.as('nam'); await w._knOpenDetail(id); ok(/Khong co quyen xem/.test(modal().innerHTML) && /Thử lại/.test(modal().innerHTML) && !/2\.250\.000/.test(modal().innerHTML), 'người ngoài: server chặn, không lộ dữ liệu');
  W.as('hoa'); await w._knOpenDetail(id); await w._kndUnfollow(0); await flush(); ok(run('_knd.data.order.followers.length') === 0, 'bỏ người theo dõi');
  // sửa đơn: chỉ gửi trường đã đổi
  w._kndEdit(); ok(/Sửa thông tin đơn/.test(modal().innerHTML) && modal().innerHTML.includes('2.250.000') && !/Người theo dõi/.test(modal().innerHTML), 'mở form sửa điền sẵn');
  const n2 = posts.length; await w._knfSave(); await flush(); ok(posts.length === n2 && /← Quay lại/.test(modal().innerHTML), 'không đổi gì: không gửi, về trang đơn');
  w._kndEdit(); run("_knf.total = '3.000.000'; _knf.product = 'Vòng + charm'"); await w._knfSave(); await flush();
  const up = posts[posts.length - 1];
  ok(up.action === 'kenhUpdate' && Object.keys(up.patch).sort().join() === 'product,total' && up.patch.total === 3000000, 'chỉ gửi 2 trường đã đổi');
  ok(run('_knd.data.order.total') === 3000000 && /3\.000\.000đ/.test(modal().innerHTML), 'lưu xong về trang đơn với số mới');
  w._kndEdit(); run("_knf.deposit = '9.000.000'"); await w._knfSave(); ok(/cọc không được lớn hơn/.test(modal().innerHTML), 'sửa sai (cọc > tổng): chặn tại chỗ');
  w._knfCancel(); await flush(); ok(/← Quay lại/.test(modal().innerHTML), 'Huỷ sửa → về trang đơn');
  // nháp tạo mới không bị form sửa ghi đè
  w._kndClose(); w._knOpenCreate(); run("_knf.product = 'nháp'"); w._knModalClose(); await w._knOpenDetail(id); w._kndEdit(); w._knfCancel(); await flush(); w._kndClose(); w._knOpenCreate();
  ok(run('_knf.product') === 'nháp' && !run('_knf.editId'), 'sửa đơn không làm mất nháp tạo mới');
  // đóng hộp khi đang tải → không bật lại
  w._knModalClose(); const p = w._knOpenDetail(id); w._kndClose(); await p; ok(modal() === null, 'đóng khi đang tải: không bật lại');
  ok(/js\/100-b-kenh-create\.js\?v=[\s\S]*js\/100-c-kenh-detail\.js\?v=/.test(W.R('index.html')), 'index.html nạp 100-c sau 100-b');
  console.log('ALL KENH DETAIL UI TESTS PASSED');
})().catch(e => { console.error('FAIL (exception): ' + (e && e.stack || e)); process.exit(1); });
