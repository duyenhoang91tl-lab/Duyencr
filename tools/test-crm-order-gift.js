// Test màn Tạo đơn (js/99-d-crm-order.js): (1) dropdown chất liệu có ô TÌM; (2) ô tích "🎁 Quà" cạnh sản phẩm — chọn quà từ dropdown hoặc ghi tay.
// Yêu cầu Duyên 2026-12-17. Chạy: node tools/test-crm-order-gift.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const els = {}, store = {}, asked = [];
const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: () => {}, confirm: () => true,
  localStorage: { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
  document: { getElementById: id => (els[id] = els[id] || { id, innerHTML: '', style: {}, value: '', children: [] }), createElement: () => ({ style: {} }), body: { appendChild() {} }, addEventListener() {} },
  window: { innerHeight: 800 }, fetch: async (u) => { asked.push(decodeURIComponent(String(u))); return { json: async () => ({ ok: true, results: [] }) }; }, Math, Date, Number, String, Object, JSON, isFinite, setTimeout, console, encodeURIComponent, decodeURIComponent, Array };
vm.createContext(w);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/99-d-crm-order.js'), 'utf8'), w);
const reset = () => { w._co = w._coBlank(); w._co.phone = '0912345678'; Object.keys(store).forEach(k => delete store[k]); asked.length = 0; };
const run = c => vm.runInContext(c, w);
const MATS = ['Aqua xanh biển', 'Citrin: vàng mỡ gà', 'Thạch anh hồng', 'Thạch anh tóc vàng'];
const addMatItem = () => { w._coAddItem({ name: 'Vòng', note: 'size 14', price: 1000000, matOpts: MATS.slice(), matSel: [], noteBase: 'size 14' }); return w._co.items[w._co.items.length - 1]; };

// ═════ 1) Dropdown chất liệu có ô tìm ═════
ok(w._coMatMatch('Citrin: vàng mỡ gà', 'cit') && w._coMatMatch('Thạch anh hồng', 'thach anh') && w._coMatMatch('Thạch anh hồng', 'THẠCH hong'), 'khớp không dấu, không phân biệt hoa thường, nhiều từ');
ok(!w._coMatMatch('Aqua xanh biển', 'citrin') && w._coMatMatch('Aqua', '') && w._coMatMatch('Aqua', '   '), 'không khớp thì loại; ô trống = hiện hết');
ok(!w._coMatMatch('Thạch anh hồng', 'thach vang'), 'mọi từ gõ phải có trong tên');
reset(); addMatItem();
let h = w._coMatHtml(w._co.items[0], 0);
ok(/<input type="search" id="co-mat-q-0"/.test(h) && /Tìm chất liệu/.test(h), 'dropdown có ô tìm chất liệu');
ok((h.match(/type="checkbox"/g) || []).length === 4 && (h.match(/display:flex;gap:6px;align-items:center;cursor:pointer/g) || []).length === 4 && /id="co-mat-none-0" style="display:none/.test(h), 'chưa gõ: hiện đủ 4 chất liệu, ẩn câu "không khớp"');
w._co.items[0].matQ = 'thach';
h = w._coMatHtml(w._co.items[0], 0);
ok((h.match(/data-opt="[^"]*" style="[^"]*display:flex/g) || []).length === 2 && (h.match(/data-opt="[^"]*" style="[^"]*display:none/g) || []).length === 2 && /value="thach"/.test(h), 'đang lọc "thach": chỉ 2 dòng hiện, ô tìm giữ chữ đã gõ sau khi vẽ lại');
ok((h.match(/type="checkbox"/g) || []).length === 4, 'vẫn đủ 4 ô tick trong HTML (ẩn bằng style, tick không mất)');
w._co.items[0].matQ = 'zzz'; h = w._coMatHtml(w._co.items[0], 0);
ok(/id="co-mat-none-0" style="display:block/.test(h) && /Không có chất liệu khớp/.test(h), 'gõ không khớp gì → hiện "Không có chất liệu khớp"');
// lọc tại chỗ (không vẽ lại)
w._co.items[0].matQ = '';
const mk = o => ({ getAttribute: k => (k === 'data-opt' ? o : null), style: { display: 'flex' } });
els['co-mat-list-0'] = { children: MATS.map(mk).concat([{ getAttribute: () => null, style: {} }]) }; els['co-mat-none-0'] = { style: { display: 'none' } };
w._coMatFilter(0, 'citr');
ok(w._co.items[0].matQ === 'citr' && els['co-mat-list-0'].children.map(c => c.style.display).slice(0, 4).join() === 'none,flex,none,none' && els['co-mat-none-0'].style.display === 'none', 'gõ "citr" → chỉ Citrin còn hiện, các dòng khác ẩn');
w._coMatFilter(0, 'qqq'); ok(els['co-mat-none-0'].style.display === 'block', 'gõ không khớp → hiện câu "không khớp"');
w._coMatFilter(0, ''); ok(els['co-mat-list-0'].children.slice(0, 4).every(c => c.style.display === 'flex') && els['co-mat-none-0'].style.display === 'none', 'xoá ô tìm → hiện lại hết');
// tick vẫn giữ khi lọc
w._coMatToggle(0, 1); w._co.items[0].matQ = 'thach'; w._coMatToggle(0, 2);
ok(w._co.items[0].matSel.join() === 'Citrin: vàng mỡ gà,Thạch anh hồng', 'tick Citrin rồi lọc "thach" tick tiếp → giữ cả 2 chất liệu');

// ═════ 2) Ô tích Quà ═════
reset(); w._coAddItem({ name: 'Nhẫn A', price: 5000000 }); w._coAddItem({ name: 'Nhẫn B', price: 3000000 });
let row = w._coItemRow(w._co.items[0], 0);
ok(/<input type="checkbox" id="co-gift-on-0"/.test(row) && !/ checked onchange="_coGiftToggle/.test(row) && !/co-gift-sel-0/.test(row), 'mỗi SP có ô tích "🎁 Quà", chưa tích thì chưa hiện ô chọn quà');
w._coGiftToggle(0, true);
ok(w._co.items[0].giftOn === true && w._co.items[0].ref, 'tích → bật quà cho SP và cấp mã liên kết');
row = w._coItemRow(w._co.items[0], 0);
ok(/co-gift-on-0"[^>]* checked/.test(row) && /<select id="co-gift-sel-0"/.test(row) && /<input id="co-gift-txt-0"/.test(row) && /Thêm quà/.test(row), 'tích rồi: hiện dropdown chọn quà + ô ghi tay + nút Thêm quà');
ok(!/co-gift-sel-1/.test(w._coItemRow(w._co.items[1], 1)), 'SP khác chưa tích thì không hiện');

// ghi tay
els['co-gift-txt-0'] = { value: '  Hộp quà  ', };
w._coGiftAddTxt(0);
ok(w._co.items.length === 3 && w._co.items[1].name === 'Hộp quà' && w._co.items[1].giftOf === w._co.items[0].ref && w._co.items[1].price === 0 && w._co.items[1].qty === 1 && w._co.items[1].note === 'Quà tặng' && els['co-gift-txt-0'].value === '', 'ghi tay "Hộp quà" → thêm dòng quà 0đ NGAY DƯỚI SP, xoá ô gõ');
ok(w._co.items[2].name === 'Nhẫn B', 'SP khác không bị chen');
ok(asked.some(u => /posPrice/.test(u) && /Hộp quà/.test(u)), 'quà được tra mã SP (để trừ kho) như dòng thường');
// chọn từ dropdown
w._coGiftPick(0, 'Túi vải');
ok(w._co.items.map(i => i.name).join('|') === 'Nhẫn A|Hộp quà|Túi vải|Nhẫn B', 'chọn quà từ dropdown → nằm dưới quà trước, trên SP kế tiếp');
w._coGiftPick(0, '');
ok(w._co.items.length === 4, 'chọn dòng trống trong dropdown không thêm gì');
// trùng quà → tăng SL
w._coGiftAdd(0, 'HỘP QUÀ');
ok(w._co.items.length === 4 && w._co.items[1].qty === 2, 'quà trùng tên (không phân biệt hoa thường) → tăng SL, không thêm dòng');
ok(w._coGiftOptions()[0] === 'Túi vải' && w._coGiftOptions().indexOf('Hộp quà') >= 0, 'quà vừa dùng được nhớ, hiện đầu danh sách gợi ý');
// Enter trong ô gõ
els['co-gift-txt-1'] = { value: 'Kẹp tóc' }; w._coGiftKey({ key: 'Enter', preventDefault() {} }, 1);
ok(w._co.items.length === 4, 'Enter ở ô gõ của SP khác (chưa tích) không thêm quà');
els['co-gift-txt-0'] = { value: 'Kẹp tóc' }; w._coGiftKey({ key: 'Enter', preventDefault() {} }, 0);
ok(w._co.items.some(i => i.name === 'Kẹp tóc' && i.giftOf === w._co.items[0].ref), 'Enter ở ô gõ → thêm quà');
els['co-gift-txt-0'] = { value: '   ' }; const before = w._co.items.length; w._coGiftAddTxt(0); ok(w._co.items.length === before, 'ô gõ trống → không thêm');
// hàng quà
const gi = w._co.items.indexOf(w._co.items.filter(x => x.name === 'Hộp quà')[0]);
const gr = w._coItemRow(w._co.items[gi], gi);
ok(/🎁/.test(gr) && /value="Hộp quà"/.test(gr) && /Số lượng quà/.test(gr) && !/co-gift-on-/.test(gr) && !/Thành tiền/.test(gr), 'dòng quà gọn: tên + SL + xoá, không có ô tích quà/đơn giá');
w._co.showCodes = true; ok(new RegExp('id="co-code-' + gi + '"').test(w._coItemRow(w._co.items[gi], gi)), 'bật "Hiện mã SP": dòng quà cũng có ô mã');
w._co.showCodes = false;
// gợi ý từ CTKM + combo, bỏ trùng
vm.runInContext("_coPromo.list = [{ type:'gift', gift:'Hộp quà', giftQty:1 }, { type:'gift', gift:'Vòng chỉ đỏ' }, { type:'percent' }]; _coCmb.rows = [{ gifts:[{ gift:'Túi vải' }, { name:'Thiệp' }], items:[{ name:'Bi vàng', gift:true }, { name:'Nhẫn', gift:false }] }];", w);
let opts = w._coGiftOptions();
ok(opts.indexOf('Vòng chỉ đỏ') >= 0 && opts.indexOf('Thiệp') >= 0 && opts.indexOf('Bi vàng') >= 0 && opts.indexOf('Nhẫn') < 0, 'gợi ý gồm quà trong CTKM + quà của combo (không lấy món trả tiền)');
ok(opts.filter(o => o.toLowerCase() === 'hộp quà').length === 1 && opts.filter(o => o === 'Túi vải').length === 1, 'không trùng tên gợi ý');
ok(new RegExp('<option value="Vòng chỉ đỏ">').test(w._coItemRow(w._co.items[0], 0)), 'dropdown trong dòng SP liệt kê các gợi ý');

// tiền, payload, CTKM
const c = w._coCalc(w._coNow());
ok(c.gross === 8000000 && c.total === 8000000, 'quà 0đ không làm đổi tiền đơn: ' + c.gross);
const P = w._coPayload(w._co);
ok(P.items.length === w._co.items.length && P.items.filter(x => x.note === 'Quà tặng' && x.price === 0).length === 3 && P.items.filter(x => x.name === 'Hộp quà')[0].qty === 2, 'payload lưu đơn có đủ dòng quà (giá 0, ghi chú "Quà tặng", đúng SL)');
let seen = null; w.calcPromo_ = (items) => { seen = items; return { applied: [], gifts: [], discount: 0, subtotal: 0, total: 0, skipped: [] }; };
w._coPromo.list = [{ id: 1 }]; w._coPromoEval();
ok(seen && seen.length === 2 && seen.every(x => /^Nhẫn/.test(x.name)), 'quà kèm không đưa vào bộ tính CTKM (chỉ 2 SP trả tiền)');

// bỏ tích / xoá / chọn lại
w._coGiftToggle(0, false);
ok(w._co.items.map(i => i.name).join('|') === 'Nhẫn A|Nhẫn B' && w._co.items[0].giftOn === false, 'bỏ tích → xoá các quà đã thêm cho SP đó, SP khác còn nguyên');
w._coGiftToggle(1, true); w._coGiftAdd(1, 'Dây đeo'); w._coGiftAdd(1, 'Hộp');
w._coDelItem(w._co.items.length - 1);
ok(w._co.items.map(i => i.name).join('|') === 'Nhẫn A|Nhẫn B|Dây đeo', 'xoá 1 quà → chỉ mất quà đó');
w._coDelItem(0);
ok(w._co.items.map(i => i.name).join('|') === 'Nhẫn B|Dây đeo', 'xoá SP khác không ảnh hưởng quà của SP còn lại');
w._coDelItem(0);
ok(w._co.items.length === 0, 'xoá SP → xoá luôn quà gắn kèm');
// chọn lại SP đã có → cả khối (SP + quà) lên đầu
reset(); w._coAddItem({ name: 'X', note: 'a', price: 1000 }); w._coGiftAdd(0, 'Q1'); w._coAddItem({ name: 'Y', note: 'b', price: 2000 }, true);
ok(w._co.items.map(i => i.name).join('|') === 'Y|X|Q1', 'chuẩn bị: Y trên cùng, X + quà Q1 dưới');
w._coBumpItem(w._co.items[1]);
ok(w._co.items.map(i => i.name).join('|') === 'X|Q1|Y' && w._co.items[0].qty === 2, 'chọn lại X → X và quà Q1 cùng lên đầu, quà vẫn ngay dưới X');
// SP quà tặng CTKM không có ô tích
ok(!/co-gift-on-/.test(w._coItemRow({ name: 'Quà CTKM', promoGift: true, qty: 1, price: 0, discType: 'amt', note: '' }, 0)), 'dòng quà CTKM tự động không có ô tích quà');

console.log(fails ? '\n' + fails + ' FAILED' : '\nALL CRM-ORDER-GIFT TESTS PASSED'); process.exit(fails ? 1 : 0);
