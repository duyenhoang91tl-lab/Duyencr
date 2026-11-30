// Test ô chọn có tìm kiếm (dropdown / @tag) của khối "Thông tin đơn" ở màn Tạo đơn (js/99-f-crm-order-pick.js). Chạy: node tools/test-crm-order-pick.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const els = {}; const handlers = {};
const mkBox = () => ({ id: 'cop-box', style: {}, innerHTML: '', children: [], addEventListener() {}, offsetHeight: 100 });
const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: () => {}, confirm: () => true,
  accounts: [{ name: 'Hòa', role: 'sale', active: true }, { name: 'Nga', role: 'cs', active: true }, { name: 'Lan Anh', role: 'sale' }, { name: 'Đức', role: 'cs', active: true }, { name: 'Nghỉ Việc', role: 'sale', active: false }],
  _srState: { nguonOptions: ['Messenger', 'Zalo', 'Landipage'], saleOptions: ['Hòa', 'Trang', 'Minh Tâm'], marketerOptions: ['Phương', 'Quân'] },
  window: { innerHeight: 800 },
  document: { getElementById: id => id === 'xt-wrap-taodon' ? (els[id] = els[id] || { innerHTML: '' }) : (id === 'cop-box' ? els.box || null : null),
    createElement: () => (els.box = mkBox()), body: { appendChild() {} }, addEventListener: (t, fn) => { (handlers[t] = handlers[t] || []).push(fn); } },
  fetch: async () => ({ json: async () => ({}) }), Math, Date, Number, String, Object, JSON, isFinite, setTimeout, console, encodeURIComponent, Array };
w._srFetch = async (a) => a === 'salesReportOptions' ? { sale: ['Trang', 'Bảo Ngọc'], nguon: ['Hotline'], marketer: ['Hương'] } : null;
vm.createContext(w);
for (const f of ['99-d-crm-order.js', '99-f-crm-order-pick.js']) vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/' + f), 'utf8'), w);

// 1) nguồn dữ liệu
ok(JSON.stringify(w._copOptions('source')) === JSON.stringify(['Messenger', 'Zalo', 'Landipage']), 'Nguồn đơn lấy từ danh sách nguồn có sẵn');
ok(JSON.stringify(w._copOptions('marketer')) === JSON.stringify(['Phương', 'Quân']), 'Marketer lấy từ danh sách marketer có sẵn');
const sale = w._copOptions('saleName');
ok(sale.indexOf('Hòa') >= 0 && sale.indexOf('Trang') >= 0 && sale.indexOf('Nghỉ Việc') < 0 && sale.filter(n => n === 'Hòa').length === 1, 'Sale = tài khoản đang hoạt động + sale trong dữ liệu, bỏ tài khoản đã khoá, không trùng');
const care = w._copOptions('careName');
ok(care[0] === 'Nga' && care[1] === 'Đức', 'NV chăm sóc: tài khoản CS lên đầu danh sách');

ok(w._copOptions('carrier').indexOf('GHN') >= 0 && w._copOptions('carrier').indexOf('EMS') >= 0 && w._copList('carrier', 'viettel').join() === 'Viettel Post', 'Đơn vị vận chuyển: gợi ý các đơn vị phổ biến, gõ "viettel" tìm ra "Viettel Post"');
// 2) lọc không dấu, gọi bằng @
ok(JSON.stringify(w._copList('saleName', 'hoa')) === JSON.stringify(['Hòa']), 'gõ "hoa" (không dấu) tìm ra "Hòa"');
ok(JSON.stringify(w._copList('saleName', '@tran')) === JSON.stringify(['Trang']), 'gõ "@tran" tìm ra "Trang" (bỏ @)');
ok(w._copList('saleName', '').length === sale.length, 'ô trống → xổ đủ danh sách');
ok(w._copList('saleName', 'Hòa').length === sale.length, 'ô đã chọn đúng 1 mục → mở lại vẫn thấy đủ danh sách để đổi');
ok(w._copList('source', 'xyz').length === 0, 'không khớp → danh sách rỗng (vẫn cho gõ tự do)');

// 3) ô Thẻ nhiều tên
ok(w._copQuery('tags', 'Hòa, @ng') === 'ng', 'ô Thẻ: đoạn đang gõ là phần sau dấu phẩy cuối, bỏ @');
ok(w._copList('tags', 'Hòa, ').indexOf('Hòa') < 0 && w._copList('tags', 'Hòa, ').indexOf('Trang') >= 0, 'ô Thẻ: tên đã chọn không gợi ý lại');
ok(w._copApply('tags', '', 'Hòa') === 'Hòa, ', 'chọn thẻ đầu → "Hòa, "');
ok(w._copApply('tags', 'Hòa, @ng', 'Nga') === 'Hòa, Nga, ', 'chọn thẻ thứ 2 thay đoạn "@ng" → "Hòa, Nga, "');
ok(w._copApply('source', 'mess', 'Messenger') === 'Messenger', 'ô 1 giá trị: chọn → thay cả ô');

// 4) hiển thị ô
w._co = w._coBlank(); w._coRender();
const html = w.document.getElementById('xt-wrap-taodon').innerHTML;
['carrier', 'source', 'saleName', 'careName', 'marketer', 'tags'].forEach(k => ok(new RegExp('id="co-f-' + k + '" data-cop="' + k + '"').test(html), 'ô ' + k + ' là ô chọn có tìm kiếm'));
ok(/Chọn hoặc gõ để tìm/.test(html) && /Chọn hoặc gõ @tên/.test(html) && html.indexOf('▾') > 0, 'có gợi ý "Chọn hoặc gõ" và mũi tên xổ xuống');
ok(/value="Hoa"/.test(html), 'Sale mặc định vẫn là người đang đăng nhập');

// 5) tags gửi đi đã chuẩn hoá
w._co.tags = '@Hòa, , Nga,'; w._co.phone = '0912345678';
ok(w._coPayload(w._co).tags === 'Hòa, Nga', 'thẻ gửi đi: bỏ @, bỏ dấu phẩy treo/trống → "Hòa, Nga"');

// 6) tải danh sách từ máy chủ
(async () => {
  await w._copLoad();
  ok(w._copOptions('source').indexOf('Hotline') >= 0 && w._copOptions('marketer').indexOf('Hương') >= 0 && w._copOptions('saleName').indexOf('Bảo Ngọc') >= 0, 'nạp thêm nguồn/sale/marketer thật từ salesReportOptions');

  // 7) thao tác trên giao diện: focus → xổ list → mũi tên + Enter chọn
  const mkInput = (key, val) => ({ value: val, getAttribute: a => a === 'data-cop' ? key : null, getBoundingClientRect: () => ({ left: 10, bottom: 50, top: 20, width: 200 }), focus() {}, setSelectionRange() {} });
  const fire = (t, e) => (handlers[t] || []).forEach(fn => fn(e));
  let el = mkInput('source', '');
  fire('focusin', { target: el });
  ok(els.box && els.box.style.display === 'block' && /Messenger/.test(els.box.innerHTML) && /Hotline/.test(els.box.innerHTML), 'bấm vào ô Nguồn đơn → xổ danh sách');
  let prevented = false; fire('keydown', { target: el, key: 'ArrowDown', preventDefault() { prevented = true; } });
  fire('keydown', { target: el, key: 'Enter', preventDefault() {} });
  // danh sách sau khi nạp máy chủ: Hotline, Messenger, Zalo, Landipage → mũi tên xuống 1 lần = mục thứ 2
ok(el.value === 'Messenger' && w._co.source === 'Messenger' && els.box.style.display === 'none', 'mũi tên xuống + Enter → chọn mục thứ 2 ("Messenger"), lưu vào đơn, đóng danh sách');
  el = mkInput('tags', '');
  fire('focusin', { target: el });
  fire('keydown', { target: el, key: 'Enter', preventDefault() {} });
  ok(el.value === 'Hòa, ' && w._co.tags === 'Hòa' && els.box.style.display === 'block', 'ô Thẻ: chọn xong vẫn mở tiếp để chọn thẻ kế, dữ liệu không giữ dấu phẩy treo');
  fire('keydown', { target: el, key: 'Escape', preventDefault() {} });
  ok(els.box.style.display === 'none', 'Esc đóng danh sách');
  el.value = 'Hòa, @zzz'; fire('input', { target: el });
  ok(els.box.style.display === 'none', 'gõ không khớp → danh sách đóng, vẫn giữ chữ tự gõ');
  console.log('ALL PASS');
})();
