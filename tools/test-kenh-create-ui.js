#!/usr/bin/env node
// Test form TẠO NHIỆM VỤ MỚI của Đơn các kênh (js/100-b-kenh-create.js, cần js/100-a nạp trước): đủ trường như Base, nhập tiền kiểu 14tr5, kiểm tra, chống bấm 2 lần, payload gửi GAS.
// Chạy: node tools/test-kenh-create-ui.js -> "ALL KENH CREATE UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const els = {}; const el = id => (els[id] = els[id] || { id, innerHTML: '', style: {}, value: '', textContent: '', disabled: false, focus() {} });
const posts = [], gets = [], toasts = []; let saveDelay = 0, saveResp = null;
const w = { gsUrl: 'https://gs/exec', toast: m => toasts.push(m), registerExtraTab() {}, currentUser: { name: 'Hoa', username: 'hoa' }, localStorage: { getItem: () => 'TOK' },
  document: { activeElement: null, getElementById: id => els[id] || (id.startsWith('knf-') || id === 'kn-modal' ? el(id) : null), createElement: () => el('kn-modal'), body: { appendChild() {} } },
  fetch: async (u, o) => {
    if (o && o.method === 'POST') { const b = JSON.parse(o.body); posts.push(b); if (saveDelay) await new Promise(r => setTimeout(r, saveDelay)); return { json: async () => saveResp || ({ ok: true, order: { id: '100005', maBoDem: '5T11/2026', kenh: b.order.kenh } }) }; }
    gets.push(u); if (/action=users/.test(u)) return { json: async () => ({ users: [{ username: 'ketoan1', name: 'Kế toán Oanh' }, { username: 'hoa', name: 'Hoa' }] }) };
    return { json: async () => ({ ok: true, scope: 'all', stages: [], channels: [{ name: 'Page HT3', count: 1 }, { name: 'Zalo cá nhân', count: 0 }], orders: [] }) };
  }, Math, Date, Number, String, Object, JSON, isFinite, isNaN, setTimeout, console, encodeURIComponent, Promise, Array, parseInt, RegExp };
w.window = w; vm.createContext(w);
['js/100-a-kenh-board.js', 'js/100-b-kenh-create.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), w));
const run = c => vm.runInContext(c, w), flush = (n) => new Promise(r => setTimeout(r, n || 8));
const P = v => run('_knParseMoney(' + JSON.stringify(v) + ')');
(async () => {
  // 1) nhập tiền kiểu Base
  const cases = [['15tr', 15000000], ['14tr5', 14500000], ['14tr540', 14540000], ['2tr250', 2250000], ['1,5tr', 1500000], ['1.5tr', 1500000], ['500k', 500000], ['2k5', 2500], ['2.250.000', 2250000], ['2,250,000', 2250000], ['1500000', 1500000], ['15 triệu', 15000000], [' 40k ', 40000], ['', 0], ['-500k', -500000], ['−1tr', -1000000], ['1.000.000đ', 1000000]];
  cases.forEach(([i, o]) => ok(P(i) === o, 'parse "' + i + '" = ' + o + ' (được ' + P(i) + ')'));
  ['abc', '12ab', '1.5', 'tr5'].forEach(x => ok(isNaN(P(x)), 'không hiểu "' + x + '" → NaN'));
  // ví dụ trong ảnh Base: đơn gốc 15tr giảm 500k còn 14tr5 + ship 40k → tổng giá trị (ko ship) 14tr500k
  ok(P('14tr5') === P('14.500.000') && P('14tr5') === P('15tr') - P('500k'), 'ví dụ Base: 15tr − 500k = 14tr5 = 14.500.000');
  // 2) mở form: đủ trường như ảnh Base
  run("_kn.data = { channels:[{name:'Page HT3',count:1},{name:'Zalo cá nhân',count:0}], phanLoai:['Thanh toán toàn bộ','Cọc trước','Thu COD'], stages:[], orders:[] }");
  w._knOpenCreate(); await flush();
  const h = els['kn-modal'].innerHTML;
  ['TẠO NHIỆM VỤ MỚI', 'SĐT Khách hàng viết liền tiếp', '0987181670', 'Tên nhiệm vụ', 'Kênh bán', 'Sale bán', 'Chọn nhiều nếu chung đơn', 'Sản phẩm order', 'Phân loại', 'Giá trị cọc đơn hàng (số tiền ck)', 'Tổng giá trị đơn hàng (ko ship)', 'Giá trị chênh của đơn đổi', 'TIẾP NHẬN ĐƠN', 'Hình ảnh chuyển khoản', 'Mô tả nhiệm vụ', 'Người theo dõi', 'Tài liệu đính kèm', 'Bỏ qua', 'Tạo nhiệm vụ mới', 'Thanh toán toàn bộ', 'Cọc trước', 'Thu COD']
    .forEach(t => ok(h.indexOf(t) >= 0, 'form có mục "' + t + '"'));
  ok(/value="Hoa"|>Hoa </.test(h) && run("_knf.sales.join()") === 'Hoa', 'Sale mặc định = người đang đăng nhập');
  ok(/Page HT3/.test(h) && /Zalo cá nhân/.test(h) === true, 'ô Kênh bán gợi ý các kênh có sẵn');
  ok(gets.some(u => /action=users/.test(u)) && /Kế toán Oanh/.test(els['kn-modal'].innerHTML), 'tải danh sách tài khoản để gợi ý Sale/Người theo dõi');
  // 3) kiểm tra từng lỗi (client)
  const chk = (patch) => run('(function(){var f=Object.assign(_knFormBlank(),{phone:"0987181670",kenh:"Page HT3",sales:["hoa"],product:"Nhẫn",phanLoai:"Cọc trước",deposit:"1tr",total:"14tr5",diff:""},' + JSON.stringify(patch) + ');return _knFormCheck(f);})()');
  ok(chk({}) === '', 'dữ liệu đủ → hợp lệ');
  ok(/SĐT/.test(chk({ phone: '098718' })) && /SĐT/.test(chk({ phone: '' })), 'SĐT sai/thiếu');
  ok(chk({ phone: '0987 181.670' }) === '' && chk({ phone: '+84987181670' }) === '', 'SĐT có khoảng trắng/chấm/+84 vẫn nhận');
  ok(/Kênh/.test(chk({ kenh: ' ' })) && /Sale/.test(chk({ sales: [] })) && /Sản phẩm/.test(chk({ product: '' })) && /Phân loại/.test(chk({ phanLoai: '' })), 'thiếu kênh/sale/sản phẩm/phân loại');
  ok(/cọc/.test(chk({ deposit: '' })) && /cọc/.test(chk({ deposit: 'xx' })) && /Tổng/.test(chk({ total: '' })) && /chênh/.test(chk({ diff: 'abc' })), 'thiếu/sai số tiền');
  ok(/không được lớn hơn/.test(chk({ deposit: '20tr' })) && chk({ deposit: '14tr540', phanLoai: 'Thanh toán toàn bộ' }) === '', 'cọc > tổng bị chặn, trừ Thanh toán toàn bộ (CK gồm ship)');
  // 4) tự điền cọc theo phân loại
  w._knOpenCreate(); await flush();
  w._knFSet('total', '14tr5'); w._knFSet('phanLoai', 'Thanh toán toàn bộ'); w._knPhanLoaiChanged();
  ok(run('_knf.deposit') === '14500000', 'Thanh toán toàn bộ → CK tự = tổng');
  w._knFSet('phanLoai', 'Thu COD'); w._knPhanLoaiChanged(); ok(run('_knf.deposit') === '0', 'Thu COD → CK = 0');
  w._knFSet('phanLoai', 'Cọc trước'); w._knPhanLoaiChanged(); w._knFSet('deposit', '1tr'); w._knFSet('total', '15tr');
  ok(run('_knf.deposit') === '1tr' && /14\.000\.000đ/.test(els['knf-rest'] ? els['knf-rest'].innerHTML : ''), 'đã tự gõ CK thì không bị ghi đè; hiện "còn phải thu COD" = tổng − cọc');
  // 5) chips Sale / người theo dõi
  w._knChipAdd('sales', 'minhquach1995'); w._knChipAdd('sales', 'MINHQUACH1995'); w._knChipAdd('sales', '  '); ok(run('_knf.sales.join("|")') === 'Hoa|minhquach1995', 'thêm sale (không trùng, bỏ rỗng)');
  w._knChipDel('sales', 0); ok(run('_knf.sales.join("|")') === 'minhquach1995', 'xoá sale');
  w._knChipAdd('followers', 'ketoan1'); ok(run('_knf.followers.join()') === 'ketoan1', 'thêm người theo dõi');
  // 6) lưu: payload, chống bấm 2 lần, đóng form + tải lại bảng
  w._knFSet('phone', '0987 181.670'); w._knFSet('kenh', 'Page HT3'); w._knFSet('product', 'Chị Lan - nhẫn bạc'); w._knFSet('diff', '-200k'); w._knFSet('description', 'khách gấp');
  saveDelay = 30; const ref = run('_knf.refKey'); const loads0 = gets.filter(u => /action=kenhBoard/.test(u)).length;
  const p1 = w._knFormSave(); const p2 = w._knFormSave(); await Promise.all([p1, p2]); await flush(40);
  ok(posts.length === 1, 'bấm Lưu 2 lần liên tiếp chỉ gửi 1 lần');
  const o = posts[0].order;
  ok(posts[0].action === 'kenhSave' && posts[0].token === 'TOK' && posts[0].refKey === ref && /^kn-/.test(ref), 'gửi POST kenhSave kèm token + refKey cố định');
  ok(o.phone === '0987181670' && o.kenh === 'Page HT3' && o.saleName === 'minhquach1995' && o.phanLoai === 'Cọc trước' && o.deposit === 1000000 && o.total === 15000000 && o.diffExchange === -200000 && o.description === 'khách gấp' && o.followers.join() === 'ketoan1', 'payload đúng: SĐT sạch, tiền ra số, chênh âm, người theo dõi: ' + JSON.stringify(o));
  ok(run('_knf') === null && /Đã tạo nhiệm vụ 5T11\/2026/.test(toasts[toasts.length - 1]), 'tạo xong: đóng form + báo mã bộ đếm');
  ok(gets.filter(u => /action=kenhBoard/.test(u)).length === loads0 + 1, 'tạo xong tải lại bảng');
  ok(run('_kn.lastKenh') === 'Page HT3', 'nhớ kênh vừa chọn cho lần tạo sau');
  w._knOpenCreate(); ok(run('_knf.kenh') === 'Page HT3', 'mở form mới tự điền kênh lần trước');
  // 7) mở chi tiết nếu B4 đã có
  run('var _det=[]; function _knOpenDetail(id){ _det.push(id); }');
  w._knFSet('phone', '0987181670'); w._knFSet('product', 'x'); w._knFSet('phanLoai', 'Thu COD'); w._knPhanLoaiChanged(); w._knFSet('total', '1tr');
  await w._knFormSave(); await flush(); ok(run('_det.join()') === '100005', 'tạo xong thì mở chi tiết đơn (khi có B4)');
  // 8) lỗi server: giữ form + dữ liệu đã nhập
  saveResp = { ok: false, error: 'Chua chon Kenh ban.' }; w._knOpenCreate(); w._knFSet('phone', '0987181670'); w._knFSet('kenh', 'K'); w._knFSet('product', 'x'); w._knFSet('phanLoai', 'Thu COD'); w._knPhanLoaiChanged(); w._knFSet('total', '1tr');
  await w._knFormSave(); await flush();
  ok(run('_knf') !== null && /Chua chon Kenh ban/.test(els['kn-modal'].innerHTML) && run('_knf.busy') === false && run('_knf.product') === 'x', 'server từ chối → form giữ nguyên, hiện lỗi, bấm lại được');
  // 9) chống chèn HTML
  w._knFSet('product', '<img src=x onerror=alert(1)>'); w._knFormRender(); ok(els['kn-modal'].innerHTML.indexOf('<img src=x') < 0, 'thoát HTML trong ô sản phẩm');
  console.log('ALL KENH CREATE UI TESTS PASSED');
})();
