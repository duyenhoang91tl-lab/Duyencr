#!/usr/bin/env node
// Test B5b (27/11): giao diện "Lên đơn CRM" từ đơn kênh — khối ở chi tiết (js/100-d), điền sẵn màn Tạo đơn (js/99-g), khung 🔗 + gửi kenhId (js/99-d). SERVER THẬT cho phần Đơn kênh.
// Chạy: node tools/test-kenh-order-link-ui.js -> "ALL KENH ORDER LINK UI TESTS PASSED"
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const { makeKenhWorld } = require('./kenh-test-world');
(async () => {
  // ═══ A) trang chi tiết đơn kênh ═══
  const W = makeKenhWorld(), { w, run, flush, modal } = W;
  W.server.users.push({ username: 'ld1', name: 'Lan Lên Đơn', role: 'cs' });
  const settings = { deptList: JSON.stringify([{ key: 'lenden', label: 'Lên đơn' }]), saleDepts: JSON.stringify({ 'Lan Lên Đơn': 'lenden' }), kenhFlow: JSON.stringify({ stages: { 'Tạo đơn POS': { depts: ['lenden'] } } }) };
  W.server.ctx.getSetting_ = k => (settings[k] === undefined ? '' : settings[k]);
  const base = { phone: '0943028399', custName: 'Lan', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng <b>', phanLoai: 'Cọc trước', total: 2250000, deposit: 500000, splitNote: 'SP1 2 sale' };
  const id = (await W.post('kenhSave', { refKey: 'l1', order: base }, 'hoa')).order.id;
  W.as('hoa'); await w._knOpenDetail(id);
  ok(!/Lên đơn CRM|Chưa có đơn CRM/.test(modal().innerHTML), 'giai đoạn đầu: không hiện khối Đơn CRM với sale');
  W.as('sep'); await w._knOpenDetail(id);
  ok(/🧾 Lên đơn CRM<\/button>/.test(modal().innerHTML), 'admin ở giai đoạn đầu: có nút "🧾 Lên đơn CRM"');
  await W.post('kenhAdvance', { id }, 'hoa');
  W.as('hoa'); await w._knOpenDetail(id);
  ok(/Chưa có đơn CRM — chờ bộ phận lên đơn lập/.test(modal().innerHTML) && !/🧾 Lên đơn CRM<\/button>/.test(modal().innerHTML), 'sau chuyển tiếp: sale chỉ thấy "chờ bộ phận lên đơn lập", không có nút');
  W.as('ld1'); await w._knOpenDetail(id);
  ok(/🧾 Lên đơn CRM<\/button>/.test(modal().innerHTML), 'ld1 (phòng Lên đơn): có nút "🧾 Lên đơn CRM"');
  let opened = null; w._coOpenFromKenh = o => { opened = o; return true; };
  w._kndMakeOrder();
  ok(opened && String(opened.id) === String(id) && opened.product === 'Vòng <b>' && opened.splitNote === 'SP1 2 sale' && (!modal() || !modal().innerHTML.includes('knd-root')), 'bấm nút: đóng chi tiết + mở Tạo đơn với đúng dữ liệu đơn kênh');
  // sau khi đã có đơn CRM
  const r = JSON.parse(W.server.ctx.crmOrderDoPost_('crmOrderSave', { token: 't', refKey: 'c1', kenhId: id, order: { phone: '0943028399', custName: 'Lan', saleName: 'Hoa', items: [{ code: 'V1', name: 'Vòng', qty: 1, price: 2250000 }] } }).getContent());
  ok(r.ok && r.kenhLinked === true, 'lập đơn CRM từ đơn kênh qua máy chủ thật (chuẩn bị)');
  await w._knOpenDetail(id); const h2 = modal().innerHTML;
  ok(h2.includes('Đã lên đơn CRM ' + r.order.orderId) && !/🧾 Lên đơn CRM<\/button>/.test(h2), 'đã có đơn CRM: hiện "Đã lên đơn CRM <mã>", hết nút lập');
  // ═══ B) màn Tạo đơn (js/99-d) + điền sẵn (js/99-g) ═══
  const els = {}; const fakeEl = i => (els[i] = els[i] || { id: i, innerHTML: '', style: {}, textContent: '', value: '' });
  const sent = []; let tabs = 0;
  const g = { gsUrl: 'https://gs/exec', currentUser: { name: 'Lan Lên Đơn' }, registerExtraTab: () => {}, toast: () => {}, confirm: () => true, closeDp() {}, switchTab: () => { tabs++; },
    document: { getElementById: i => i === 'xt-wrap-taodon' ? fakeEl(i) : (els[i] || null), querySelector: () => null, addEventListener() {} },
    fetch: async (u, o) => { if (o && o.method === 'POST') { sent.push(JSON.parse(o.body)); return { json: async () => ({ ok: true, order: { orderId: 'CRM1', phone: '0943028399', itemCount: 1, qty: 1, total: 2250000, due: 0, paid: 2250000 } }) }; } return { json: async () => ({}) }; },
    Math, Date, Number, String, Object, JSON, isFinite, setTimeout, console, encodeURIComponent, localStorage: { getItem: () => 'tok', setItem() {} } };
  g.window = g; vm.createContext(g);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/99-d-crm-order.js'), 'utf8'), g);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/99-g-order-from-profile.js'), 'utf8'), g);
  const html = () => fakeEl('xt-wrap-taodon').innerHTML;
  const kenh = { id: '100001', maBoDem: 'HT3-0107', phone: '0943 028 399', custName: 'Lan', kenh: 'Page HT3', saleName: 'Hoa, Nam', product: 'SP1 <script>x</script> + SP2', splitNote: 'SP1 2 sale, SP2 1 sale', phanLoai: 'Cọc trước', deposit: 500000, total: 2250000, description: 'khách gấp' };
  ok(g._coOpenFromKenh(kenh) === true && tabs === 1, '_coOpenFromKenh: mở tab Tạo đơn');
  ok(g._co.phone === '0943028399' && g._co.custName === 'Lan' && g._co.source === 'Page HT3' && g._co.saleName === 'Hoa, Nam' && g._co.paid === 500000 && g._co.kenhId === '100001', 'điền sẵn: SĐT (bỏ khoảng trắng), tên, kênh→nguồn, sale ban đầu, tiền cọc → đã CK, kenhId');
  ok(/Đơn kênh HT3-0107 — khách gấp/.test(g._co.note), 'ghi chú đơn có mã đơn kênh + mô tả');
  ok(/Đang lên đơn cho nhiệm vụ HT3-0107/.test(html()) && html().includes('SP1 &lt;script&gt;x&lt;/script&gt; + SP2') && !html().includes('<script>x') && /SP1 2 sale, SP2 1 sale/.test(html()), 'khung 🔗 nhắc sản phẩm + ghi chú chia tỷ lệ (thoát HTML)');
  ok(g._co.items.length === 0, 'sản phẩm KHÔNG tự điền (người lên đơn chọn từ bảng giá)');
  g._co.items = [{ code: 'V1', name: 'Vòng', qty: 1, price: 2250000, discType: 'amt', discValue: 0, taxPct: 0, note: '' }];
  await g._coSave();
  ok(sent.length === 1 && sent[0].action === 'crmOrderSave' && sent[0].kenhId === '100001' && sent[0].order.phone === '0943028399', 'Lưu: gửi kenhId lên máy chủ cùng đơn');
  g._coNew(); ok(g._co.kenhId === '' && !/Đang lên đơn cho nhiệm vụ/.test(html()), 'sau khi lưu/Tạo đơn mới: hết liên kết');
  // đơn thường không có kenhId
  g._co.phone = '0943028399'; g._co.items = [{ code: 'V1', name: 'Vòng', qty: 1, price: 1000, discType: 'amt', discValue: 0, taxPct: 0, note: '' }]; await g._coSave();
  ok(sent.length === 2 && sent[1].kenhId === undefined, 'đơn thường: KHÔNG gửi kenhId');
  // bỏ liên kết
  g._coOpenFromKenh(kenh); g._coKenhUnlink(); ok(g._co.kenhId === '' && !/Đang lên đơn cho nhiệm vụ/.test(html()), 'nút "Bỏ liên kết": gỡ kenhId + khung');
  console.log('\nALL KENH ORDER LINK UI TESTS PASSED');
})().catch(e => { console.error('FAIL (lỗi chạy): ' + (e && e.stack || e)); process.exit(1); });
