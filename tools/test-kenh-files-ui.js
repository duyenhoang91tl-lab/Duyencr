// Test ảnh/tệp đính kèm đơn kênh (js/100-f-kenh-files.js) chạy cùng SERVER THẬT (Drive giả): tải lên, gắn khi tạo đơn, thêm/gỡ trên đơn, ảnh trong bình luận.
// Chạy: node tools/test-kenh-files-ui.js -> "ALL KENH FILES UI TESTS PASSED".
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const { makeKenhWorld } = require('./kenh-test-world');
(async () => {
  const W = makeKenhWorld(), { w, run, flush, modal, posts, toasts } = W;
  let n = 0, confirmAns = true; w.uiConfirm = async () => confirmAns;
  W.server.useDrive({ createFile: () => { n++; const k = n; return { setSharing() {}, getId: () => 'DRIVEFILE000' + k }; } });
  w._knReadFile = async (f, mime) => ({ b64: Buffer.from('x'.repeat(f.size || 3)).toString('base64'), mime, name: f.name });   // trình duyệt thật đọc bằng FileReader
  const file = (name, type, size) => ({ name, type, size: size || 3 });
  const h = () => modal().innerHTML;
  // 1) hộp tạo đơn
  w._knOpenCreate(); ok(/Hình chuyển khoản/.test(h()) && /Tài liệu đính kèm/.test(h()) && /id="knf-files-transferImages"/.test(h()) && /type="file"/.test(h()), 'hộp tạo đơn có 2 ô đính kèm');
  run("Object.assign(_knf, { phone: '0943028399', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: '2.250.000', deposit: '1.000.000' })");
  const up = w._knAddFiles('f:transferImages', [file('bill.jpg', 'image/jpeg')]); ok(w._knUploading('f:transferImages'), 'đang tải');
  const before = posts.filter(p => p.action === 'kenhSave').length; await w._knfSave(); ok(posts.filter(p => p.action === 'kenhSave').length === before && /Đợi tải/.test(h()), 'chưa tải xong thì chưa tạo đơn');
  await up; w._knfRender(); ok(run('_knf.transferImages.length') === 1 && h().includes('thumbnail?id=DRIVEFILE0001&amp;sz=w200'), 'tải xong: hiện ảnh xem trước');
  await w._knAddFiles('f:attachments', [file('virus.exe', 'application/x-msdownload'), file('hd.pdf', '')]);
  ok(run('_knf.attachments.length') === 1 && run('_knf.up.attachments.err').includes('virus.exe') && posts[posts.length - 1].mimeType === 'application/pdf', 'tệp lạ bị bỏ (báo tên); PDF thiếu mime đoán theo đuôi');
  await w._knfSave(); await flush();
  const saved = posts.filter(p => p.action === 'kenhSave').pop();
  ok(saved.order.transferImages.length === 1 && saved.order.attachments[0].name === 'hd.pdf', 'tạo đơn kèm ảnh + tài liệu');
  const id = W.server.get('kenhBoard', {}).orders[0].id;
  // 2) trang chi tiết
  await w._knOpenDetail(id);
  ok(/HÌNH CHUYỂN KHOẢN/.test(h()) && /DRIVEFILE0001\/view/.test(h()) && /📎 hd\.pdf/.test(h()) && /_knRemoveFile\(&#39;d:transferImages&#39;,0\)|_knRemoveFile\('d:transferImages',0\)|_knRemoveFile\(\\?&#39;/.test(h()), 'chi tiết hiện tệp + nút gỡ');
  await w._knAddFiles('d:transferImages', [file('bill2.png', 'image/png'), file('bill3.webp', 'image/webp')]); await flush();
  ok(run('_knd.data.order.transferImages.length') === 3 && /đã thêm 2 hình chuyển khoản/.test(h()) && posts[posts.length - 1].action === 'kenhAttach', 'thêm 2 ảnh vào đơn + dòng hệ thống');
  confirmAns = false; const p0 = posts.length; await w._knRemoveFile('d:transferImages', 0); ok(posts.length === p0, 'bấm Huỷ ở hộp hỏi: không gỡ');
  confirmAns = true; await w._knRemoveFile('d:transferImages', 0); await flush();
  ok(run('_knd.data.order.transferImages.length') === 2 && /đã gỡ hình chuyển khoản &quot;bill\.jpg&quot;|đã gỡ hình chuyển khoản "bill\.jpg"/.test(h()) && !w._knUploading('d:transferImages'), 'gỡ ảnh');
  // lỗi tải / giới hạn
  await w._knAddFiles('d:attachments', [file('to.pdf', 'application/pdf', 6 * 1024 * 1024 + 10)]); const box = () => W.el('knd-files-attachments').innerHTML; ok(/quá 6MB/.test(box()), 'quá 6MB: báo tại ô');
  const p1 = posts.length; await w._knAddFiles('d:attachments', Array.from({ length: 21 }, (_, i) => file(i + '.pdf', 'application/pdf'))); ok(posts.length === p1 && /Tối đa 20 tệp/.test(box()), 'quá số tệp: chặn trước khi tải');
  // đóng đơn khi đang tải: ảnh vẫn gắn vào đúng đơn, không bật lại hộp
  const p2 = w._knAddFiles('d:attachments', [file('muon.pdf', 'application/pdf')]); w._kndClose(); await p2; await flush();
  ok(modal() === null && W.server.get('kenhOrder', { id }).order.attachments.some(a => a.name === 'muon.pdf'), 'đóng khi đang tải: vẫn gắn vào đơn');
  // 3) ảnh trong bình luận (chọn tệp + dán)
  await w._knOpenDetail(id);
  await w._knPaste({ clipboardData: { files: [file('image.png', 'image/png')] }, preventDefault() {} }, 'cmt');
  ok(run('_knd.cmt.attach.length') === 1, 'dán ảnh vào ô bình luận');
  w._kncSend(); await flush(); await flush();
  const c = posts.filter(p => p.action === 'kenhComment').pop();
  ok(c && c.attach.length === 1 && run('_knd.cmt.attach.length') === 0 && /alt="image\.png"/.test(h()), 'gửi bình luận chỉ có ảnh; ảnh hiện trong thảo luận');
  await w._knPick('cmt', { files: [file('a.pdf', 'application/pdf')], value: 'x' }); w._knRemoveFile('cmt', 0); ok(run('_knd.cmt.attach.length') === 0, 'chọn rồi bỏ ảnh trước khi gửi');
  // 4) người theo dõi: chỉ xem
  await W.post('kenhFollow', { id, followers: ['nam'] }, 'hoa'); W.as('nam'); await w._knOpenDetail(id);
  ok(/📎 hd\.pdf/.test(h()) && !/_knRemoveFile\([^)]*d:/.test(h()) && !/_knPick\(\\?(&#39;|')d:/.test(h()) && /_knPick\(\\?(&#39;|')cmt/.test(h()), 'người theo dõi xem tệp, không thêm/gỡ tệp đơn, vẫn đính ảnh khi bình luận');
  ok(/js\/100-e-kenh-comments\.js\?v=[\s\S]*js\/100-f-kenh-files\.js\?v=/.test(W.R('index.html')), 'index.html nạp 100-f sau 100-e');
  console.log('ALL KENH FILES UI TESTS PASSED');
})().catch(e => { console.error('FAIL (exception): ' + (e && e.stack || e)); process.exit(1); });
