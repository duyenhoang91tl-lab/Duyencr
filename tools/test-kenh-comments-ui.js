// Test thảo luận trong đơn kênh (js/100-e-kenh-comments.js) chạy cùng SERVER THẬT: gửi bình luận, dòng hệ thống, chặn link độc, lỗi mạng giữ nháp.
// Chạy: node tools/test-kenh-comments-ui.js -> "ALL KENH COMMENTS UI TESTS PASSED".
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const { makeKenhWorld } = require('./kenh-test-world');
(async () => {
  const W = makeKenhWorld(), { w, run, flush, modal, posts } = W;
  const id = (await W.post('kenhSave', { refKey: 'r1', order: { phone: '0943028399', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: 2250000, deposit: 1000000 } }, 'hoa')).order.id;
  await w._knOpenDetail(id);
  let h = () => modal().innerHTML;
  ok(/THẢO LUẬN</.test(h()) && /• <b>Hoa<\/b> đã tạo đơn 1T/.test(h()) && /id="knc-text"/.test(h()), 'có khối thảo luận, dòng hệ thống "đã tạo đơn"');
  const n = posts.length; run("_kncDraft().text = '   '"); await w._kncSend(); ok(posts.length === n && /Viết nội dung/.test(h()), 'bình luận trống: không gửi');
  run("_kncDraft().text = 'Đã nhận cọc <img src=x onerror=1>\\nxem https://x.vn/a?b=1&c=2'");
  const real = w.fetch; w.fetch = async (u, o) => { if (o && o.method === 'POST') throw new Error('mat mang'); return real(u, o); };
  await w._kncSend(); ok(/Đã nhận cọc/.test(run('_knd.cmt.text')) && /mat mang/.test(h()) && /kiểm tra đã gửi chưa/.test(h()), 'mất mạng: giữ nội dung, nhắc kiểm tra');
  w.fetch = real;
  const p = w._kncSend(); w._kncSend(); await p; await flush();
  ok(posts.length === n + 1 && posts[n].action === 'kenhComment' && posts[n].id === id, 'bấm đúp: gửi 1 lần');
  ok(run('_knd.cmt.text') === '' && /1 bình luận/.test(h()) && h().includes('&lt;img src=x') && !h().includes('<img src=x'), 'gửi xong xoá ô nhập, hiện bình luận đã thoát HTML');
  ok(h().includes('<a href="https://x.vn/a?b=1&amp;c=2" target="_blank"'), 'link http bấm được');
  // Ctrl+Enter
  run("_kncDraft().text = 'ok ctrl'"); w._kncKey({ key: 'Enter', ctrlKey: false }); ok(posts.length === n + 1, 'Enter thường: xuống dòng, không gửi');
  w._kncKey({ key: 'Enter', ctrlKey: true, preventDefault() {} }); await flush(); await flush(); ok(posts.length === n + 2 && /ok ctrl/.test(h()), 'Ctrl+Enter gửi');
  // đính kèm độc hại bị bỏ
  await W.post('kenhComment', { id, text: '', attach: [{ name: 'bẫy', url: 'javascript:alert(1)' }, { name: 'bill.jpg', url: 'https://drive.google.com/x' }] }, 'hoa');
  await w._kndLoad(); ok(!/javascript:/.test(h()) && !/bẫy/.test(h()) && /📎 bill\.jpg/.test(h()), 'link javascript: không hiện; tệp https hiện');
  w._kncOnly(true); ok(!/đã tạo đơn/.test(h()) && /ok ctrl/.test(h()), 'lọc chỉ xem bình luận');
  w._kncOnly(false); ok(/đã tạo đơn/.test(h()), 'bỏ lọc');
  // người theo dõi bình luận được, người ngoài không vào được
  await W.post('kenhFollow', { id, followers: ['nam'] }, 'hoa'); W.as('nam'); await w._knOpenDetail(id);
  run("_kncDraft().text = 'Nam theo dõi'"); await w._kncSend(); await flush(); ok(/<b style="color:var\(--text\)">Nam<\/b>/.test(h()) && /Nam theo dõi/.test(h()), 'người theo dõi bình luận được');
  // đóng đơn khi đang gửi: không bật lại
  run("_kncDraft().text = 'đóng'"); const p2 = w._kncSend(); w._kndClose(); await p2; await flush(); ok(modal() === null, 'đóng khi đang gửi: không bật lại');
  ok(/js\/100-c-kenh-detail\.js\?v=[\s\S]*js\/100-e-kenh-comments\.js\?v=/.test(W.R('index.html')), 'index.html nạp 100-e sau 100-c');
  console.log('ALL KENH COMMENTS UI TESTS PASSED');
})().catch(e => { console.error('FAIL (exception): ' + (e && e.stack || e)); process.exit(1); });
