#!/usr/bin/env node
// Test tab "🧾 Đơn CRM" (js/99-d-crm-orders.js): hàm thuần, HTML + escape, lọc/tổng, tải GAS (token, khoảng ngày), lỗi, bỏ kết quả cũ, đăng ký tab.
// Chạy: node tools/test-crm-orders-tab.js -> "ALL CRM ORDERS TAB TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const calls = [], bodies = [], reasonEl = { value: '', focus() {} }, resolvers = [], wrap = { innerHTML: '' }, list = { innerHTML: '' }; const reg = {};
let reply = null, confirmAns = true;
const ctx = { console, Date, JSON, Math, Number, String, Object, Array, setTimeout, encodeURIComponent, Error,
  gsUrl: 'https://x/exec', localStorage: { getItem: k => k === 'ome_sess_token' ? 'TK en' : null },
  registerExtraTab: (id, label, fn) => { reg[id] = { label, fn }; },
  uiConfirm: async () => confirmAns, switchTabCalls: [], switchTab: (t, el) => ctx.switchTabCalls.push(t),
  document: { querySelector: () => null, createElement: () => ({}), getElementById: id => id === 'xt-wrap-crmorders' ? wrap : id === 'cro-list' ? list : id === 'cro-reason' ? reasonEl : null },
  fetch: (url, o) => { calls.push(url); if (o && o.body) bodies.push(JSON.parse(o.body)); const rp = reply; return new Promise(res => resolvers.push(() => res({ json: async () => rp(url) }))); } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', '99-d-crm-orders.js'), 'utf8'), ctx, { filename: '99-d-crm-orders.js' });
const run = s => vm.runInContext(s, ctx), flush = () => new Promise(r => setTimeout(r, 5));
const O1 = { orderId: 'CRM261127-0001', status: 'Mới', createdAt: new Date(2026, 10, 27, 9, 5).getTime(), createdBy: 'duyen', custName: 'Lan <b>', phone: '912345678', saleName: 'anhNP1999', tags: 'vip',
  items: [{ code: 'N01', name: 'Nhẫn "A"', qty: 1, price: 990000, discType: 'pct', discValue: 10, discount: 99000, amount: 891000, note: 'size 12' }],
  qty: 1, gross: 990000, itemDiscount: 99000, orderDiscount: 0, shipFee: 40000, surcharge: 0, total: 931000, paid: 300000, due: 631000, recvName: 'Lan', address: '1 Lê Lợi', province: 'HCM', note: 'giao giờ HC <script>', printNote: '' };
O1.tax = 72000; O1.items[0].taxPct = 8; O1.items[0].tax = 72000;
const O2 = { orderId: 'CRM261127-0002', status: 'Mới', createdAt: new Date(2026, 10, 27, 10, 0).getTime(), custName: 'Mai', phone: '987654321', saleName: 'dungnguyen1995', items: [{ name: 'Vòng', qty: 2, price: 625000, discount: 0, amount: 1250000 }],
  qty: 2, gross: 1250000, itemDiscount: 0, orderDiscount: 0, shipFee: 40000, surcharge: 0, total: 1290000, paid: 1290000, due: 0 };
// ── hàm thuần
ok(run('_croVnd(931000)') === '931.000đ' && run('_croVnd(0)') === '0đ' && run('_croVnd("x")') === '0đ', 'format tiền');
ok(run('_croDmyHm(' + O1.createdAt + ')') === '27/11/2026 09:05' && run('_croDmyHm("")') === '', 'format ngày giờ');
ok(run('_croAddDays("2026-11-01", -1)') === '2026-10-31', 'cộng ngày qua tháng');
ok(run('_croFiltered(' + JSON.stringify([O1, O2]) + ', "")').length === 2, 'không tìm = tất cả');
ok(run('_croFiltered(' + JSON.stringify([O1, O2]) + ', "NHAN")').length === 1, 'tìm theo tên SP, không dấu');
ok(run('_croFiltered(' + JSON.stringify([O1, O2]) + ', "mai")')[0].orderId === 'CRM261127-0002', 'tìm theo tên khách');
ok(run('_croFiltered(' + JSON.stringify([O1, O2]) + ', "dung")').length === 1 && run('_croFiltered(' + JSON.stringify([O1, O2]) + ', "0002")').length === 1, 'tìm theo sale / mã đơn');
const T = run('_croTotals(' + JSON.stringify([O1, O2]) + ')'); ok(T.n === 2 && T.total === 2221000 && T.paid === 1590000 && T.due === 631000, 'tổng');
// ── HTML + escape
let h = run('_croCardHtml(' + JSON.stringify(O1) + ', false)');
ok(h.includes('931.000đ') && h.includes('thiếu 631.000đ') && h.includes('Lan &lt;b&gt;') && !h.includes('Lan <b>') && !h.includes('size 12'), 'thẻ đóng: số tiền, escape, chưa hiện chi tiết');
h = run('_croCardHtml(' + JSON.stringify(O1) + ', true)');
ok(h.includes('Nhẫn &quot;A&quot;') && h.includes('-99.000đ (10%)') && h.includes('891.000đ') && h.includes('size 12'), 'chi tiết: dòng SP + giảm %');
ok(h.includes('Thuế') && h.includes('72.000đ') && h.includes('Thuế 8%: +72.000đ'), 'chi tiết: thuế tổng + thuế dòng');
ok(h.includes('Tiền cần thu') && h.includes('Còn thiếu') && h.includes('631.000đ') && h.includes('Phí vận chuyển') && h.includes('40.000đ') && !h.includes('Phụ thu'), 'chi tiết: khối tiền (ẩn phụ thu = 0)');
ok(h.includes('giao giờ HC &lt;script&gt;') && !h.includes('<script>'), 'escape ghi chú');
ok(run('_croCardHtml(' + JSON.stringify(O2) + ', false)').includes('đã đủ'), 'đơn đủ tiền');
// ── tải
reply = () => ({ ok: true, scope: 'team', total: 2, orders: [O2, O1] });
run('_croSetRange("month")'); ok(calls.length === 1 && /action=crmOrders/.test(calls[0]) && /token=TK%20en/.test(calls[0]) && /from=\d{4}-\d{2}-01/.test(calls[0]) && /to=\d{4}-\d{2}-\d{2}/.test(calls[0]) && /limit=500/.test(calls[0]), 'gọi crmOrders có token + khoảng ngày');
ok(wrap.innerHTML.includes('Đang tải'), 'hiện đang tải');
(async () => {
  reply = () => ({ ok: true, total: 2, orders: [O2, O1] });
  resolvers.shift()(); await flush();
  ok(wrap.innerHTML.includes('CRM261127-0001') && wrap.innerHTML.includes('CRM261127-0002') && wrap.innerHTML.includes('Số đơn'), 'vẽ danh sách + tổng kết');
  ok(wrap.innerHTML.includes('đơn của team bạn làm trưởng'), 'hiện phạm vi xem theo scope');
  run('_croSel("CRM261127-0001")'); ok(list.innerHTML.includes('Tiền cần thu'), 'bấm đơn → mở chi tiết');
  run('_croSel("CRM261127-0001")'); ok(!list.innerHTML.includes('Tiền cần thu'), 'bấm lại → đóng');
  run('_croSetQ("mai")'); ok(list.innerHTML.includes('0002') && !list.innerHTML.includes('0001'), 'ô tìm lọc ngay');
  run('_croSetQ("zzz")'); ok(list.innerHTML.includes('Không có đơn nào khớp'), 'tìm không ra');
  run('_croSetQ("")');
  // cảnh báo bị cắt bớt
  reply = () => ({ ok: true, total: 900, orders: [O1] }); run('_croLoad()'); resolvers.shift()(); await flush();
  ok(wrap.innerHTML.includes('có 900 đơn') || wrap.innerHTML.includes('Có 900 đơn'), 'cảnh báo chỉ hiện đơn mới nhất');
  // lỗi GAS (chưa deploy / không quyền)
  reply = () => ({ ok: false, error: 'Unknown action' }); run('_croLoad()'); resolvers.shift()(); await flush();
  ok(wrap.innerHTML.includes('Unknown action') && wrap.innerHTML.includes('Thử lại'), 'hiện lỗi server + nút thử lại');
  reply = () => ({ ok: false }); run('_croLoad()'); resolvers.shift()(); await flush();
  ok(wrap.innerHTML.includes('cần deploy lại GAS'), 'không có error → nhắc deploy GAS');
  // kết quả muộn của lần tải cũ bị bỏ
  reply = () => ({ ok: true, total: 1, orders: [O1] }); run('_croLoad()');
  const oldR = resolvers.shift(); reply = () => ({ ok: true, total: 1, orders: [O2] }); run('_croLoad()'); const newR = resolvers.shift();
  newR(); await flush(); oldR(); await flush();
  ok(wrap.innerHTML.includes('0002') && !wrap.innerHTML.includes('CRM261127-0001'), 'lần tải cũ về muộn không đè lần mới');
  // ── đổi trạng thái
  reply = () => ({ ok: true, total: 1, orders: [O1] }); run('_croLoad()'); resolvers.shift()(); await flush(); run('_croSel("CRM261127-0001")');
  h = list.innerHTML; ok(h.includes('Trạng thái: Mới') && h.includes('→ Đã xác nhận') && h.includes('>Hủy<') && !h.includes('→ Đang giao') && !h.includes('>Hoàn<'), 'trạng thái Mới: chỉ Đã xác nhận / Hủy');
  const n0 = bodies.length; confirmAns = false; await run('_croAskStatus("CRM261127-0001","Đã xác nhận")'); ok(bodies.length === n0, 'không đồng ý xác nhận → không gửi');
  confirmAns = true; reply = () => ({ ok: true, unchanged: false, order: Object.assign({}, O1, { status: 'Đã xác nhận', statusBy: 'duyen', statusAt: '' + Date.now(), statusNote: '', items: [] }) });
  await run('_croAskStatus("CRM261127-0001","Đã xác nhận")'); resolvers.shift()(); await flush();
  const b = bodies[bodies.length - 1]; ok(b.action === 'crmOrderStatus' && b.token === 'TK en' && b.orderId === 'CRM261127-0001' && b.status === 'Đã xác nhận' && b.note === '', 'gửi đúng body crmOrderStatus');
  h = list.innerHTML; ok(h.includes('Trạng thái: Đã xác nhận') && h.includes('→ Đang giao') && h.includes('Đã chuyển sang') && h.includes('Nhẫn &quot;A&quot;'), 'đơn cập nhật tại chỗ, giữ dòng SP khi server không trả items');
  // Hủy cần lý do
  await run('_croAskStatus("CRM261127-0001","Hủy")'); ok(list.innerHTML.includes('Lý do huỷ đơn (bắt buộc)') && !list.innerHTML.includes('→ Đang giao'), 'Hủy → hiện ô lý do, ẩn các nút khác');
  const n1 = bodies.length; reasonEl.value = '   '; run('_croSubmitReason()'); ok(bodies.length === n1 && list.innerHTML.includes('Phải ghi lý do'), 'lý do trống → không gửi + báo');
  reply = () => ({ ok: false, error: 'Ban chi doi duoc trang thai don do minh tao.' }); reasonEl.value = 'khách đổi ý <i>'; run('_croSubmitReason()'); resolvers.shift()(); await flush();
  ok(bodies[bodies.length - 1].status === 'Hủy' && bodies[bodies.length - 1].note === 'khách đổi ý <i>', 'gửi Hủy kèm lý do');
  ok(list.innerHTML.includes('Ban chi doi duoc') && list.innerHTML.includes('Trạng thái: Đã xác nhận'), 'server từ chối → hiện lỗi, trạng thái không đổi');
  reply = () => ({ ok: true, unchanged: false, order: Object.assign({}, O1, { status: 'Hủy', statusBy: 'duyen', statusAt: '' + Date.now(), statusNote: 'khách <b>đổi</b> ý' }) }); run('_croSubmitReason()'); resolvers.shift()(); await flush();
  h = list.innerHTML; ok(h.includes('Trạng thái: Hủy') && h.includes('khách &lt;b&gt;đổi&lt;/b&gt; ý') && h.includes('Trạng thái cuối') && !h.includes('→ '), 'Hủy: hiện lý do (escape), trạng thái cuối, hết nút');
  run('_croSel("CRM261127-0001")'); run('_croSel("CRM261127-0001")'); ok(!list.innerHTML.includes('Đã chuyển sang') && !list.innerHTML.includes('Ban chi doi'), 'mở lại đơn: xoá thông báo cũ');
  // ── croOpen: từ màn Tạo đơn (đơn vừa lưu) và từ hồ sơ khách (lọc theo SĐT)
  reply = () => ({ ok: true, total: 1, orders: [O1] }); run('croOpen({orderId:"CRM261127-0001"})');
  ok(ctx.switchTabCalls.slice(-1)[0] === 'crmorders' && run('_cro.sel') === 'CRM261127-0001' && run('_cro.from') === run('_croToday()') && run('_cro.to') === run('_croToday()') && run('_cro.phone') === '', 'croOpen(orderId): sang tab, chọn đơn, khoảng hôm nay');
  run('_croLoad()'); ok(!/phone=/.test(calls[calls.length - 1]) && /from=\d{4}/.test(calls[calls.length - 1]), 'không lọc SĐT');
  resolvers.shift()(); await flush();
  run('croOpen({phone:"0912345678"})'); run('_croLoad()'); resolvers.shift()(); await flush();
  ok(/&phone=0912345678/.test(calls[calls.length - 1]) && !/from=/.test(calls[calls.length - 1]) && !/to=/.test(calls[calls.length - 1]), 'croOpen(phone): gửi phone, mọi thời gian');
  ok(wrap.innerHTML.includes('Chỉ đơn của khách') && wrap.innerHTML.includes('Bỏ lọc khách'), 'hiện chip lọc khách');
  run('_croClearPhone()'); ok(run('_cro.phone') === '' && !/phone=/.test(calls[calls.length - 1]), 'bỏ lọc khách → tải lại không có phone');
  // ── nút trong hồ sơ khách
  const dp = { id: '', style: {}, innerHTML: '' }; ctx.currentPhone = '0987654321'; ctx.closeDp = () => ctx.closed = (ctx.closed || 0) + 1;
  ctx.document.querySelector = q => q === '#dp .dp-tabs' ? { parentNode: { insertBefore: h => {} } } : null; ctx.document.createElement = () => dp;
  run('_croDpRender()'); ok(dp.innerHTML.includes('Đơn CRM của khách') && dp.innerHTML.includes('Đơn POS của khách') && dp.innerHTML.includes("_croDpOpen('crm')") && dp.innerHTML.includes("_croDpOpen('pos')"), 'hồ sơ khách có nút Đơn CRM');
  const n2 = calls.length; run("_croDpOpen('crm')"); ok(ctx.closed === 1 && run('_cro.phone') === '0987654321' && ctx.switchTabCalls.slice(-1)[0] === 'crmorders' && calls.length === n2, 'bấm nút: đóng hồ sơ, sang tab lọc theo SĐT, KHÔNG gọi GAS lúc mở hồ sơ');
  // ── ĐƠN POS (chỉ xem, tách riêng)
  const P1 = { source: 'pos', orderId: 'POS-R10', posRow: 10, orderCode: 'M44756', date: '2026-11-27', dateRaw: '27/11/2026', custName: 'Lan <i>', phone: '0912345678', saleName: 'anhNP1999', marketer: 'mkt1', nguon: 'Facebook', status: 'Đang giao hàng',
    items: [{ code: 'N01', name: 'Nhẫn A', qty: 1 }, { code: 'V02', name: 'Vòng B', qty: 2 }], qty: 3, lineMismatch: false, productRaw: 'Nhẫn A, Vòng B', listTotal: 1700000, discount: 200000, total: 1500000, cod: 1200000, paid: 300000, note: 'Ghép <b>' };
  const P2 = { source: 'pos', orderId: 'POS-R11', posRow: 11, orderCode: '', date: '2026-11-26', dateRaw: '26/11/2026', custName: 'Mai', phone: '0987654321', saleName: 'dungnguyen1995', nguon: 'Zalo', status: 'Hoàn', items: [{ code: 'D1', name: 'Dây treo, thân tài', qty: 1 }], qty: 1, lineMismatch: true, productRaw: 'Dây treo, thân tài', listTotal: 0, discount: 0, total: 500000, cod: 0, paid: 0, note: '' };
  ok(run('_croYmdToDmy("2026-11-27")') === '27/11/2026' && run('_croYmdToDmy("")') === '', 'định dạng ngày POS');
  const pt = run('_croPosTotals(' + JSON.stringify([P1, P2]) + ')'); ok(pt.n === 2 && pt.total === 2000000 && pt.cod === 1200000 && pt.paid === 300000, 'tổng POS');
  ok(run('_croFiltered(' + JSON.stringify([P1, P2]) + ', "zalo")').length === 1 && run('_croFiltered(' + JSON.stringify([P1, P2]) + ', "m44756")').length === 1 && run('_croFiltered(' + JSON.stringify([P1, P2]) + ', "mkt1")').length === 1, 'tìm theo nguồn / mã đơn POS / marketer');
  h = run('_croPosCardHtml(' + JSON.stringify(P1) + ', false)');
  ok(h.includes('M44756') && h.includes('27/11/2026') && h.includes('Lan &lt;i&gt;') && h.includes('1.500.000đ') && h.includes('COD 1.200.000đ') && !h.includes('Nhẫn A'), 'thẻ POS đóng: mã đơn, ngày, escape, tiền + COD');
  h = run('_croPosCardHtml(' + JSON.stringify(P1) + ', true)');
  ok(h.includes('Nhẫn A') && h.includes('Vòng B') && h.includes('Tổng giá niêm yết') && h.includes('1.700.000đ') && h.includes('-200.000đ') && h.includes('Giá trị đơn (sau giảm)') && h.includes('Khách đã chuyển trước') && h.includes('Ghép &lt;b&gt;') && !h.includes('Ghép <b>'), 'chi tiết POS: SP, niêm yết, giảm, sau giảm, trả trước, escape ghi chú');
  ok(!h.includes('_croAskStatus') && !h.includes('→ ') && h.includes('chỉ xem') && !h.includes('Cần thu') && !h.includes('Còn thiếu') && !h.includes('Phí vận chuyển'), 'POS: KHÔNG có nút đổi trạng thái, không có khối tiền/ship của đơn CRM');
  ok(!h.includes('không tách chắc'), 'đơn tách khớp: không cảnh báo');
  { const PT = Object.assign({}, P1, { tracking: 'EE123456789VN', carrier: 'EMS' });
    h = run('_croPosCardHtml(' + JSON.stringify(PT) + ', false)'); ok(h.includes('🚚 EMS: EE123456789VN'), 'thẻ POS: hiện mã vận đơn + đơn vị VC');
    h = run('_croPosCardHtml(' + JSON.stringify(PT) + ', true)'); ok(h.includes('Mã vận đơn') && h.includes('EE123456789VN') && h.includes('Đơn vị VC'), 'chi tiết POS: Mã vận đơn + Đơn vị VC');
    h = run('_croPosCardHtml(' + JSON.stringify(Object.assign({}, P1, { tracking: '<b>x</b>' })) + ', false)'); ok(h.includes('&lt;b&gt;x&lt;/b&gt;') && !h.includes('<b>x</b>'), 'mã vận đơn được escape');
    h = run('_croPosCardHtml(' + JSON.stringify(P1) + ', false)'); ok(!h.includes('🚚'), 'đơn chưa có mã vận đơn → không hiện 🚚');
    ok(run('_croFiltered(' + JSON.stringify([PT, P2]) + ', "ee1234")').length === 1, 'tìm theo mã vận đơn'); }
  h = run('_croPosCardHtml(' + JSON.stringify(P2) + ', true)'); ok(h.includes('không tách chắc từng dòng') && h.includes('Dây treo, thân tài') && !h.includes('Tổng giá niêm yết') && !h.includes('Giảm giá'), 'đơn lệch dòng: cảnh báo + chuỗi gốc; không niêm yết thì ẩn dòng niêm yết/giảm');
  // chuyển chế độ → gọi posOrders, danh sách TÁCH RIÊNG
  reply = () => ({ ok: true, scope: 'own', total: 2, orders: [P1, P2] }); run('_croSetMode("pos")');
  ok(/action=posOrders/.test(calls[calls.length - 1]) && !/action=crmOrders/.test(calls[calls.length - 1]) && run('_cro.mode') === 'pos' && run('_cro.data') === null, 'sang Đơn POS: gọi posOrders, xoá dữ liệu CRM cũ');
  resolvers.splice(0).pop()(); await flush();
  ok(wrap.innerHTML.includes('M44756') && wrap.innerHTML.includes('Tổng COD') && wrap.innerHTML.includes('Đơn POS (chỉ xem)') && wrap.innerHTML.includes('đơn của chính bạn') && !wrap.innerHTML.includes('Tổng cần thu'), 'danh sách POS: tổng COD, không trộn tổng CRM');
  run('_croSel("POS-R10")'); ok(list.innerHTML.includes('Giá trị đơn (sau giảm)'), 'bấm đơn POS → chi tiết');
  reply = () => ({ ok: true, scope: 'all', total: 1, orders: [O1] }); run('_croSetMode("crm")'); ok(/action=crmOrders/.test(calls[calls.length - 1]) && run('_cro.sel') === '', 'về Đơn CRM: gọi crmOrders, bỏ chọn đơn'); resolvers.splice(0).pop()(); await flush();
  ok(!wrap.innerHTML.includes('Tổng COD') && wrap.innerHTML.includes('Tổng cần thu'), 'Đơn CRM không lẫn đơn POS');
  const nm = calls.length; run('_croSetMode("crm")'); ok(calls.length === nm, 'bấm lại đúng chế độ đang xem: không tải lại');
  run('croOpen({phone:"0912345678", mode:"pos"})'); run('_croLoad()'); resolvers.splice(0).pop()(); await flush();
  ok(/action=posOrders/.test(calls[calls.length - 1]) && /&phone=0912345678/.test(calls[calls.length - 1]) && run('_cro.mode') === 'pos', 'croOpen({phone, mode:pos}): đơn POS của khách');
  run('croOpen({orderId:"CRM261127-0001"})'); ok(run('_cro.mode') === 'crm', 'croOpen đơn vừa lưu luôn mở chế độ CRM');
  reply = () => ({ ok: false }); run('_croSetMode("pos")'); resolvers.splice(0).pop()(); await flush(); ok(wrap.innerHTML.includes('chưa có action posOrders'), 'GAS chưa deploy posOrders → nhắc deploy');
  // đăng ký tab
  ok(reg.crmorders && reg.crmorders.label.includes('Đơn CRM'), 'đăng ký tab crmorders');
  // Đơn Hủy/Hoàn: điểm ĐÃ TÍCH chờ trừ lúc chốt tháng phải hiện rõ; đã trừ thì báo đã trừ; đơn thường không hiện
{
  const base = { qty: 1, gross: 100000, total: 100000, shipFee: 0, status: 'Hủy' };
  const hWait = ctx._croMoneyHtml(Object.assign({}, base, { pointsEarned: 3, pointsRevokePending: 3 }));
  ok(/Điểm đã tích 3/.test(hWait) && /sẽ trừ khi chốt tháng/.test(hWait), 'Hủy chưa chốt tháng: hiện "Điểm đã tích 3 … sẽ trừ khi chốt tháng"');
  const hDone = ctx._croMoneyHtml(Object.assign({}, base, { pointsEarned: 3, pointsRevoked: 3, pointsRevokePending: 0 }));
  ok(/đã trừ khi chốt tháng/.test(hDone) && /-3 điểm/.test(hDone) && !/sẽ trừ/.test(hDone), 'Hủy đã chốt tháng: hiện "đã trừ khi chốt tháng" -3 điểm, không còn "sẽ trừ"');
  const hNorm = ctx._croMoneyHtml(Object.assign({}, base, { status: 'Đã giao' }));
  ok(!/chốt tháng/.test(hNorm), 'đơn bình thường không hiện dòng chốt tháng');
}
  // ── DUYỆT ĐƠN (1/12): đơn 'Mới' chờ người duyệt; người duyệt thấy ✅ Duyệt + 📨 Chuyển bộ phận; admin chọn người duyệt
  {
    const A = Object.assign({}, O1, { handoffs: [] }), B = Object.assign({}, O2, { status: 'Đã xác nhận', handoffs: [{ at: O2.createdAt, byName: 'Thơm <XuXi>', by: 'thom', depts: ['Kho vận'], users: ['ship1'], userNames: ['Ship Một'], note: 'gói <quà>' }] });
    const extra = { approvers: ['Thơm XuXi'], depts: [{ key: 'kho', label: 'Kho vận', count: 2 }, { key: 'trong', label: 'Trống', count: 0 }], people: [{ username: 'ship1', name: 'Ship Một' }, { username: 'kt', name: 'Kế <Toán>' }] };
    const load = async (more) => { reply = () => Object.assign({ ok: true, scope: 'own', total: 2, orders: [JSON.parse(JSON.stringify(A)), JSON.parse(JSON.stringify(B))] }, more); run('_croSetRange("month")'); resolvers.splice(0).pop()(); await flush(); };
    run('_cro.mode = "crm"; _cro.data = null; _cro.sel = ""; _cro.err = ""; _cro.q = ""; _cro.phone = ""');
    // người thường
    await load({ approver: false, approvers: ['Thơm XuXi'] }); run('_croSel("CRM261127-0001")');
    let x = list.innerHTML;
    ok(x.includes('Chờ duyệt') && x.includes('Chờ <b>Thơm XuXi</b> duyệt') && !x.includes('Duyệt đơn</button>') && !x.includes('data-to="Đã xác nhận"') && x.includes('data-to="Hủy"') && !x.includes('Chuyển bộ phận') && !wrap.innerHTML.includes('Xem đơn chờ duyệt') && !wrap.innerHTML.includes('Đổi người duyệt') && wrap.innerHTML.includes('Người duyệt đơn: <b>Thơm XuXi</b>'), 'người thường: chỉ chờ duyệt / hủy');
    run('_croSel("CRM261127-0002")'); x = list.innerHTML;
    ok(x.includes('Kho vận (Ship Một)') && x.includes('Thơm &lt;XuXi&gt;') && x.includes('gói &lt;quà&gt;') && x.includes('data-to="Đang giao"') && !x.includes('Chuyển bộ phận'), 'lịch sử chuyển bộ phận (escape)');
    // người duyệt
    await load(Object.assign({ approver: true }, extra)); run('_croSel("CRM261127-0001")'); x = list.innerHTML;
    ok(x.includes('Duyệt đơn</button>') && !x.includes('data-to="Đã xác nhận"') && wrap.innerHTML.includes('Xem đơn chờ duyệt') && !wrap.innerHTML.includes('Đổi người duyệt'), 'người duyệt: nút Duyệt');
    run('_croOpenPanel("CRM261127-0001","approve")'); x = list.innerHTML;
    ok(x.includes('Kho vận') && x.includes('2 người') && /data-k="trong"[^>]*disabled/.test(x) && !/data-k="kho"[^>]*disabled/.test(x) && x.includes('✅ Duyệt đơn</button>') && x.includes('Kế &lt;Toán&gt;') && !x.includes('data-to='), 'bảng duyệt: phòng trống bị khoá');
    run('_croPanelDept("kho",true)'); run('_croPanelUser("kt")'); run('_croPanelUser("kt")'); run('_croPanelNote("giao gấp \\"hôm nay\\"")'); x = list.innerHTML;
    run('_croRenderList()'); x = list.innerHTML;
    ok(x.includes('Duyệt &amp; chuyển') && run('_cro.panel.users.length') === 1 && x.includes('Kế &lt;Toán&gt; ✕') && x.includes('value="giao gấp &quot;hôm nay&quot;"') && /data-k="kho"[^>]*checked/.test(x), 'chọn phòng + người + ghi chú giữ qua vẽ lại');
    let nb = bodies.length; reply = () => ({ ok: true, order: Object.assign({}, A, { status: 'Đã xác nhận', items: [] }), stock: { status: 'off' }, handoff: { sent: 3, depts: ['Kho vận'], userNames: ['Ship Một', 'Kế Toán'] }, handoffs: [{ at: 1, byName: 'Thơm', depts: ['Kho vận'], userNames: ['Ship Một'], note: 'giao gấp' }] });
    run('_croPanelSubmit()'); resolvers.splice(0).pop()(); await flush(); x = list.innerHTML;
    let b = bodies[nb];
    ok(bodies.length === nb + 1 && b.action === 'crmOrderStatus' && b.status === 'Đã xác nhận' && b.orderId === 'CRM261127-0001' && b.handoff.depts.join() === 'kho' && b.handoff.users.join() === 'kt' && b.handoff.note === 'giao gấp "hôm nay"', 'gửi duyệt + chuyển: ' + JSON.stringify(b));
    ok(run('_cro.panel') === null && x.includes('Đã duyệt đơn.') && x.includes('Đã chuyển cho Kho vận (Ship Một, Kế Toán) (báo chuông 3 người)') && x.includes('data-to="Đang giao"') && x.includes('Chuyển bộ phận') && x.includes('giao gấp') && x.includes('Nhẫn &quot;A&quot;'), 'sau duyệt: báo kết quả, giữ sản phẩm');
    // duyệt không chọn ai: hỏi lại; Không → không gửi
    await load(Object.assign({ approver: true }, extra)); run('_cro.sel = "CRM261127-0001"'); run('_croOpenPanel("CRM261127-0001","approve")'); confirmAns = false; nb = bodies.length; run('_croPanelSubmit()'); await flush(); ok(bodies.length === nb && run('_cro.panel') !== null, 'không chọn bộ phận + bấm Không → không duyệt');
    confirmAns = true; reply = () => ({ ok: false, error: 'Phòng X chưa có tài khoản nào' }); run('_croPanelSubmit()'); await flush(); resolvers.splice(0).pop()(); await flush(); ok(bodies.length === nb + 1 && !bodies[nb].handoff && run('_cro.panel') !== null && list.innerHTML.includes('chưa có tài khoản'), 'lỗi server: giữ bảng + báo lỗi');
    run('_croPanelNote("abc")'); nb = bodies.length; run('_croPanelSubmit()'); await flush(); ok(bodies.length === nb && list.innerHTML.includes('Chọn bộ phận'), 'có ghi chú mà không chọn người → nhắc');
    // chuyển bộ phận sau khi duyệt
    run('_croSel("CRM261127-0002")'); ok(run('_cro.panel') === null, 'đổi đơn → đóng bảng'); run('_croOpenPanel("CRM261127-0002","forward")'); nb = bodies.length; run('_croPanelSubmit()'); await flush(); ok(bodies.length === nb && list.innerHTML.includes('Chọn bộ phận'), 'chuyển mà chưa chọn ai → nhắc');
    run('_croPanelUser("ship1")'); run('_croPanelUserDel("ship1")'); run('_croPanelDept("kho",true)'); reply = () => ({ ok: true, handoff: { sent: 2, depts: ['Kho vận'], userNames: ['Ship Một'] }, handoffs: [{ at: 2, byName: 'Thơm', depts: ['Kho vận'], userNames: ['Ship Một'], note: 'lần hai' }] });
    run('_croPanelSubmit()'); resolvers.splice(0).pop()(); await flush(); b = bodies[nb];
    ok(b.action === 'crmOrderForward' && b.orderId === 'CRM261127-0002' && b.handoff.depts.join() === 'kho' && b.handoff.users.length === 0 && run('_cro.panel') === null && list.innerHTML.includes('lần hai') && list.innerHTML.includes('báo chuông 2 người'), 'chuyển thêm: ' + JSON.stringify(b));
    // lọc đơn chờ duyệt: mọi ngày + status
    reply = () => ({ ok: true, scope: 'all', total: 0, orders: [], approver: true, approvers: ['Thơm XuXi'] }); run('_croToggleNew()'); const u = calls[calls.length - 1]; resolvers.splice(0).pop()(); await flush();
    ok(u.includes('status=' + encodeURIComponent('Mới')) && !/from=|to=/.test(u) && wrap.innerHTML.includes('Không có đơn nào đang chờ duyệt') && wrap.innerHTML.includes('Đang xem đơn chờ duyệt (0)'), 'xem đơn chờ duyệt: ' + u);
    run('_croToggleNew()'); const u2 = calls[calls.length - 1]; resolvers.splice(0).pop()(); await flush(); ok(!u2.includes('status=') && /from=\d{4}-\d{2}-01/.test(u2), 'bỏ lọc → tháng này');
    // chuông: mở đúng đơn mọi ngày; không thấy → báo
    reply = () => ({ ok: true, scope: 'own', total: 1, orders: [A], approvers: ['Thơm XuXi'] }); run('croOpen({orderId:"CRM261127-0001", anyDate:true})'); run('_croLoad()'); const u3 = calls[calls.length - 1]; resolvers.splice(0).pop()(); await flush();
    ok(!/from=|to=/.test(u3) && run('_cro.sel') === 'CRM261127-0001', 'chuông mở đơn mọi ngày'); 
    run('croOpen({orderId:"CRM000000-9999", anyDate:true})'); run('_croLoad()'); resolvers.splice(0).pop()(); await flush(); ok(wrap.innerHTML.includes('Không thấy đơn CRM000000-9999'), 'đơn ngoài phạm vi → báo rõ');
    // admin chọn người duyệt
    await load(Object.assign({ approver: true, approverUsers: ['ship1'] }, extra)); ok(wrap.innerHTML.includes('Đổi người duyệt'), 'admin thấy nút đổi'); run('_croCfgOpen()'); run('_croCfgAdd("kt")'); run('_croCfgDel("ship1")'); ok(wrap.innerHTML.includes('Ai được duyệt đơn?') && wrap.innerHTML.includes('Kế &lt;Toán&gt; ✕') && !wrap.innerHTML.includes('Ship Một ✕'), 'bảng chọn người duyệt');
    nb = bodies.length; reply = () => ({ ok: true }); run('_croCfgSave()'); resolvers.splice(0).pop()(); await flush(); b = bodies[nb]; ok(b.action === 'crmOrderApprovers' && b.users.join() === 'kt' && run('_cro.cfg') === null, 'lưu người duyệt: ' + JSON.stringify(b)); resolvers.splice(0).forEach(f => f()); await flush();
    await load({ approver: false, approvers: [] }); ok(wrap.innerHTML.includes('Chưa tìm thấy tài khoản người duyệt'), 'chưa có người duyệt → cảnh báo');
    // luồng do admin vẽ (máy chủ trả `flow`) phải tới được nút bấm; đơn chờ duyệt vẫn đi qua nút Duyệt
    await load({ approver: false, approvers: ['Thơm XuXi'], flow: { 'Mới': ['Đã xác nhận', 'Hủy'], 'Đã xác nhận': ['Đã giao'], 'Đang giao': [], 'Đã giao': [], 'Hủy': [], 'Hoàn': [] } });
    run('_cro.sel = "CRM261127-0002"; _croRenderList()'); ok(list.innerHTML.includes('data-to="Đã giao"') && !list.innerHTML.includes('data-to="Đang giao"') && !list.innerHTML.includes('data-to="Hủy"'), 'nút đi theo luồng máy chủ');
    run('_cro.sel = "CRM261127-0001"; _croRenderList()'); ok(!list.innerHTML.includes('data-to="Đã xác nhận"'), 'luồng admin vẽ không mở lại đường tự xác nhận');
    // server cũ (chưa trả approvers): như trước
    await load({}); run('_cro.sel = "CRM261127-0001"; _croRenderList()'); ok(list.innerHTML.includes('data-to="Đã xác nhận"') && !list.innerHTML.includes('Chờ duyệt'), 'GAS cũ: giữ hành vi cũ');
  }
console.log('ALL CRM ORDERS TAB TESTS PASSED');
})();
