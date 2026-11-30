#!/usr/bin/env node
// Test B3b (27/11): giao diện "Check tiền" — nhãn trên thẻ, khối ở trang chi tiết, nút xác nhận/bỏ xác nhận, quyền theo người; SERVER THẬT + web thật (js/100-*).
// Chạy: node tools/test-kenh-money-ui.js -> "ALL KENH MONEY UI TESTS PASSED"
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const { makeKenhWorld } = require('./kenh-test-world');
(async () => {
  const W = makeKenhWorld(), { w, run, flush, modal, posts } = W;
  const settings = { kenhFlow: JSON.stringify({ stages: {}, moneyDept: 'ketoan' }), deptList: JSON.stringify([{ key: 'ketoan', label: 'Kế toán' }]), saleDepts: JSON.stringify({ 'Mai': 'ketoan' }) };
  W.server.ctx.getSetting_ = k => (settings[k] === undefined ? '' : settings[k]);
  const base = { phone: '0943028399', custName: 'Lan', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: 2250000, deposit: 500000 };
  const card = async id => { await w._knLoad(); await flush(); return run("_knCardHtml(_kn.data.orders.filter(function(x){return x.id==='" + id + "'})[0], _kn.data.stages)"); };
  const noImg = (await W.post('kenhSave', { refKey: 'u0', order: base }, 'hoa')).order.id;
  const id = (await W.post('kenhSave', { refKey: 'u1', order: Object.assign({ transferImages: [{ name: 'ck.jpg', url: 'https://d/ck' }] }, base) }, 'hoa')).order.id;
  // 1) thẻ
  W.as('hoa');
  ok(/💰 chờ check/.test(await card(id)) && !/💰/.test(await card(noImg)), 'thẻ: có ảnh CK → "💰 chờ check"; đơn không ảnh CK → không nhãn');
  // 2) sale xem chi tiết: thấy trạng thái chờ, KHÔNG có nút xác nhận, nút "Giao check tiền" thủ công ẩn (đã có việc tự động)
  await w._knOpenDetail(id); let h = modal().innerHTML;
  ok(/⏳ Chờ Mai check tiền chuyển khoản/.test(h) && !/Đã check tiền<\/button>/.test(h) && /Bạn vẫn chuyển tiếp đơn bình thường/.test(h), 'sale: thấy "Chờ Mai check tiền", không có nút xác nhận, được nhắc vẫn chuyển tiếp');
  ok(!/Giao check tiền/.test(h) && /💰 tự động từ ảnh CK/.test(h), 'đã có việc tự động: ẩn nút "Giao check tiền" thủ công; việc ghi rõ tự động');
  await w._knOpenDetail(noImg); ok(!/check tiền chuyển khoản/.test(modal().innerHTML) && /Giao check tiền/.test(modal().innerHTML), 'đơn không ảnh CK: không khối check tiền, vẫn có nút giao thủ công');
  // 3) kế toán thấy nút và xác nhận (ghi chú chứa HTML được thoát), bấm đúp chỉ gửi 1 lần
  W.as('mai'); await w._knOpenDetail(id); h = modal().innerHTML;
  ok(/id="knt-mnote"/.test(h) && /✅ Đã check tiền<\/button>/.test(h), 'kế toán (Mai): thấy ô ghi chú + nút "Đã check tiền"');
  w._knMoneyNote('Đủ 500.000đ <b>x</b>');
  const n = posts.length; const p = w._knMoneyOk(); w._knMoneyOk(); await p; await flush();
  const last = posts[posts.length - 1];
  ok(posts.length === n + 1 && last.action === 'kenhMoneyOk' && last.id === id && last.ok === true && last.note === 'Đủ 500.000đ <b>x</b>', 'xác nhận: gửi đúng 1 lần (bấm đúp không gửi 2), kèm ghi chú');
  h = modal().innerHTML;
  ok(/✅ Đã check tiền chuyển khoản/.test(h) && h.includes('Đủ 500.000đ &lt;b&gt;x&lt;/b&gt;') && !h.includes('<b>x</b>') && /Bỏ xác nhận/.test(h), 'sau xác nhận: hiện "Đã check" + người/giờ + ghi chú (thoát HTML) + nút Bỏ xác nhận cho kế toán');
  ok(/💰 đã check ✓/.test(await card(id)), 'thẻ: "💰 đã check ✓"');
  // 4) sale thấy đã check nhưng không có nút bỏ
  W.as('hoa'); await w._knOpenDetail(id); h = modal().innerHTML;
  ok(/✅ Đã check tiền chuyển khoản/.test(h) && !/Bỏ xác nhận/.test(h), 'sale thấy đã check, KHÔNG có nút bỏ xác nhận');
  // 5) kế toán bỏ xác nhận -> chờ lại
  W.as('mai'); await w._knOpenDetail(id); await w._knMoneyUndo(); await flush();
  h = modal().innerHTML;
  ok(/⏳ Chờ Mai check tiền/.test(h) && /💰 chờ check/.test(await card(id)), 'bỏ xác nhận: về trạng thái chờ + thẻ chờ check');
  // 6) tick xong việc check tiền (checkbox công việc) cũng tính là đã check
  const tid = run('_knd.data.tasks[0].id');
  ok(run("_kntCanTick(_knd.data, _knd.data.tasks[0])") === true, 'Mai (người nhận việc trong DANH SÁCH) được tick việc');
  W.as('hoa'); await w._knOpenDetail(id);
  ok(run("_kntCanTick(_knd.data, _knd.data.tasks[0])") === false && !/✓ Xong<\/button>/.test(modal().innerHTML), 'sale (người tạo việc tự động) KHÔNG có nút tick việc Check tiền');
  const bad2 = await W.post('kenhTaskDone', { taskId: tid, done: true }, 'hoa'); ok(bad2.ok === false && bad2.code === 'FORBIDDEN', 'server chặn sale tick việc Check tiền (không tự xác nhận qua đường tick)');
  const bad = await W.post('kenhMoneyOk', { id, ok: true }, 'hoa'); ok(bad.ok === false, 'server chặn sale tự xác nhận dù giao diện có gọi');
  W.as('mai'); await w._knOpenDetail(id); run("_kntAsk('" + tid + "'); _knd.tick.note = 'tick'"); await w._kntDone(); await flush();
  ok(/✅ Đã check tiền chuyển khoản/.test(modal().innerHTML), 'tick xong việc money → khối chuyển sang "Đã check"');
  // 7) lỗi máy chủ hiện rõ
  W.as('mai'); await w._knMoneyUndo(); await flush();
  const real = w.fetch; w.fetch = async (u, o) => { if (o && o.method === 'POST') return { json: async () => ({ ok: false, error: 'Khong co quyen' }) }; return real(u, o); };
  w._knMoneyNote('thử'); await w._knMoneyOk(); await flush();
  ok(/Khong co quyen/.test(modal().innerHTML) && /✅ Đã check tiền<\/button>/.test(modal().innerHTML), 'lỗi máy chủ: hiện lý do, nút vẫn còn để thử lại');
  w.fetch = real;
  console.log('\nALL KENH MONEY UI TESTS PASSED');
})().catch(e => { console.error('FAIL (lỗi chạy): ' + (e && e.stack || e)); process.exit(1); });
