#!/usr/bin/env node
// Test (jsdom) ZALO AI — o TIM GIA gom cac dong CUNG SAN PHAM thanh 1 the (song song voi tools/test-pancake-price-group.js, quy tac docs/crm-kb/08-extension-parity.md).
// NGUYEN NHAN GOC (Duyen 21/11/2026, kem anh): renderPriceRowsZai_ ve MOI DONG SHEET 1 THE lap du Nhom/Ten/Chat lieu, va nhan cot gia bang /gia|price/i truc tiep tren tieu de CO DAU
// ("Giá thường") nen KHONG BAO GIO khop -> gia hien lan trong cac truong khac, la so NGHIN tho. 
// 29/11: ket qua tim gia co nut "+ Them" (y het Pancake) -> addToCartZai_ (gio hang rieng #zai-cart-section). Chay: node tools/test-zalo-price-group.js -> "ALL ZALO PRICE-GROUP TESTS PASSED".
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/jt/node_modules/jsdom')); } catch (e2) { console.log('SKIP: chua cai jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'extension-zalo', 'zalo-content.js'), 'utf8');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL: ' + m); } else console.log('ok  ', m); };
function fnSrc(name) { const i = src.indexOf('  function ' + name + '('); if (i < 0) throw new Error('khong thay ham ' + name); let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); } }
function cst(name) { const i = src.indexOf('const ' + name + ' = '); if (i < 0) throw new Error('khong thay const ' + name); return src.slice(i, src.indexOf(';\n', i) + 1); }
const chunk = "let _zaiStonePref = '';\n" + cst('escAttrZai_') + '\n' + ['escHtml', 'zaiFold_', 'renderPriceRowsZai_'].map(fnSrc).join('\n') + "\nreturn { renderPriceRowsZai_, setStone: (v) => { _zaiStonePref = v; } };";
function mk() {
  const dom = new JSDOM('<!doctype html><body><div id="zai-price-result"></div></body>', { runScripts: 'outside-only', url: 'https://x.test/' });
  const w = dom.window, cart = []; const api = new w.Function('addToCartZai_', chunk)((x) => cart.push(x));
  return { d: w.document, api, cart, box: w.document.getElementById('zai-price-result') };
}
const txt = (el) => el.textContent.replace(/\s+/g, ' ').trim();
const MAT1 = 'VÀNG 10K\nNgọc bích, lam thủy, cẩm thạch type B\nĐá Tourmaline ( Xanh lá, vàng, hồng tím )\nĐá moon trắng';
const NAME = 'TRANG SỨC NHẪN TỶ HƯU THIÊN LỘC';
const TY = (size, gia, cl) => ({ 'Nhóm sản phẩm': 'NHẪN 10K', 'Tên thương mại': NAME, 'Tên sản phẩm': NAME, 'Chất liệu': cl || '', 'Kiểu/Size': size, 'Giá thường': gia });

// 1) CA TRONG ANH
let { d, api, cart, box } = mk();
api.renderPriceRowsZai_([TY('SIZE 1', 6350, MAT1), TY('SIZE 2', 7350), TY('SIZE 3', 8350)], 'nhẫn tỷ hưu');
ok(box.querySelectorAll('.zai-price-item').length === 1 && box.querySelectorAll('.zai-price-group').length === 1, 'ca trong anh: 3 dong sheet -> CHI 1 the');
ok((txt(box).match(/TRANG SỨC NHẪN TỶ HƯU THIÊN LỘC/g) || []).length === 1 && (txt(box).match(/Nhóm sản phẩm/g) || []).length === 1, 'ten san pham + nhom hien DUNG 1 LAN ("Ten thuong mai" trung bi an)');
ok(box.querySelectorAll('.zai-price-mat').length === 1 && /VÀNG 10K · Ngọc bích, lam thủy, cẩm thạch type B · Đá Tourmaline \( Xanh lá, vàng, hồng tím \) · Đá moon trắng/.test(txt(box.querySelector('.zai-price-mat'))), 'chat lieu 1 lan, o nhieu dong gop 1 dong');
const vars = [...box.querySelectorAll('.zai-price-var')];
ok(vars.length === 3 && vars.map(v => txt(v.querySelector('.zai-price-vlabel')) + '=' + txt(v.querySelector('.zai-price-vprice'))).join('|') === 'SIZE 1=6.350.000đ|SIZE 2=7.350.000đ|SIZE 3=8.350.000đ', '3 dong LIEN TIEP: SIZE 1=6.350.000đ | SIZE 2=7.350.000đ | SIZE 3=8.350.000đ');
ok(!/\(không ghi\)|6350/.test(txt(box)), 'khong con gia nghin tho');

// 2) xen ke + the le: gia QUY RA DONG, nhan cot gia co dau duoc nhan dung
({ d, api, cart, box } = mk());
const A = (s, g) => ({ 'Tên sản phẩm': 'NHẪN A', 'Kiểu/Size': s, 'Giá': g }), B = { 'Tên sản phẩm': 'VÒNG B', 'Giá': 900 };
api.renderPriceRowsZai_([A('12', 450), B, A('13', 480)], 'x');
let items = [...box.querySelectorAll('.zai-price-item')];
ok(items.length === 2 && items[0].classList.contains('zai-price-group') && !items[1].classList.contains('zai-price-group'), 'A xen ke B: A gom 1 the, B la the le');
ok(/Size 12/.test(txt(items[0])) && /Size 13/.test(txt(items[0])) && /450\.000đ/.test(txt(items[0])) && /480\.000đ/.test(txt(items[0])), 'size so -> "Size 12", "Size 13", gia ra dong');
ok(/Giá thường:\s*900\.000đ/.test(txt(items[1])) && box.querySelectorAll('.zai-price-amount').length === 1, 'the le: cot "Giá" (co dau) nay duoc NHAN la cot gia -> "Giá thường: 900.000đ" tach dong rieng (truoc day lan trong truong khac, so tho 900)');

// 3) nhieu chat lieu khong lien tiep
({ d, api, cart, box } = mk());
const V = (cl, s, g) => ({ 'Tên sản phẩm': 'VÒNG CUỐN', 'Chất liệu': cl, 'Kiểu/Size': s, 'Giá thường': g });
api.renderPriceRowsZai_([V('BẠC 925', '12', 450), V('VÀNG 10K', '12', 2310), V('BẠC 925', '13', 480)], 'x');
ok(box.querySelectorAll('.zai-price-mat').length === 2 && /Size 12.*450\.000đ.*Size 13.*480\.000đ.*Size 12.*2\.310\.000đ/.test(txt(box)), 'chat lieu khong lien tiep: BAC 925 (12,13) gom 1 dong, roi VANG 10K');

// 4) truong khac nhau giua cac dong
({ d, api, cart, box } = mk());
const M = (mau, s, g) => ({ 'Tên sản phẩm': 'CHARM', 'Màu': mau, 'Kiểu/Size': s, 'Giá': g });
api.renderPriceRowsZai_([M('Đỏ', 'S', 100), M('Xanh', 'S', 120)], 'x');
ok(/\(Màu: Đỏ\)/.test(txt(box)) && /\(Màu: Xanh\)/.test(txt(box)), 'truong khac nhau (Mau) ghi tren tung dong');

// 5) loai da RUBY (radio Zalo)
({ d, api, cart, box } = mk()); api.setStone('RUBY');
const S = (s, g, r) => { const o = { 'Tên sản phẩm': 'NHẪN RUBY', 'Kiểu/Size': s, 'Giá thường': g }; if (r) o['Giá RUBY'] = r; return o; };
api.renderPriceRowsZai_([S('1', 500, 700), S('2', 600)], 'x');
ok(/Loại giá:\s*Giá RUBY/.test(txt(box)) && /700\.000đ/.test(txt(box)) && /không có giá riêng cho RUBY/.test(txt(box)) && /600\.000đ/.test(txt(box)), 'tick RUBY: "Loai gia: Gia RUBY", 700.000đ, dong thieu lui ve gia thuong + ghi chu');

// 6) khong co gia; 7) escape; 8) 2 SP khac nhau cung nhom; khong co cot ten; >30; rong
({ d, api, cart, box } = mk()); api.renderPriceRowsZai_([{ 'Tên sản phẩm': 'MẪU', 'Kiểu/Size': 'A' }, { 'Tên sản phẩm': 'MẪU', 'Kiểu/Size': 'B' }], 'x');
ok(/chưa có giá/.test(txt(box.querySelector('.zai-price-vprice'))), 'dong khong co cot gia -> "chua co gia"');
({ d, api, cart, box } = mk());
api.renderPriceRowsZai_([{ 'Tên sản phẩm': '<b>X</b>', 'Chất liệu': '<i>m</i>', 'Kiểu/Size': '"><img src=x onerror=1>', 'Giá': 100 }, { 'Tên sản phẩm': '<b>X</b>', 'Chất liệu': '<i>m</i>', 'Kiểu/Size': 'S2', 'Giá': 200 }], 'x');
ok(box.querySelectorAll('img, i').length === 0 && /<b>X<\/b>/.test(txt(box)) && box.querySelectorAll('[onerror]').length === 0, 'ten/chat lieu/size co HTML duoc escape');
({ d, api, cart, box } = mk());
const NH = (ten, s, g) => ({ 'Nhóm sản phẩm': 'NHẪN 10K', 'Tên sản phẩm': ten, 'Kiểu/Size': s, 'Giá thường': g });
api.renderPriceRowsZai_([NH('NHẪN TỶ HƯU', 'SIZE 1', 6350), NH('NHẪN LỘC PHÚC', 'SIZE 1', 4100), NH('NHẪN TỶ HƯU', 'SIZE 2', 7350)], 'x');
items = [...box.querySelectorAll('.zai-price-item')];
ok(items.length === 2 && items[0].querySelectorAll('.zai-price-var').length === 2 && items[1].querySelectorAll('.zai-price-var').length === 0, '2 san pham KHAC nhau cung nhom: chi gom dung san pham');
({ d, api, cart, box } = mk()); api.renderPriceRowsZai_([{ 'Nhóm sản phẩm': 'NHẪN 10K', 'Kiểu/Size': 'S1', 'Giá': 100 }, { 'Nhóm sản phẩm': 'NHẪN 10K', 'Kiểu/Size': 'S2', 'Giá': 200 }], 'x');
ok(box.querySelectorAll('.zai-price-item').length === 2 && box.querySelectorAll('.zai-price-group').length === 0, 'chi co cot nhom (khong co cot TEN) -> KHONG gom');
({ d, api, cart, box } = mk()); api.renderPriceRowsZai_([{ 'STT': 1, 'Tên sản phẩm': 'SP', 'Khóa tra cứu (ẩn)': 'xxkey', 'Giá': 100 }], 'x');
ok(!/xxkey|STT/.test(txt(box)), 'cot STT + "Khoa" bi an (nhu Pancake)');
({ d, api, cart, box } = mk()); api.renderPriceRowsZai_(Array.from({ length: 45 }, (_, i) => ({ 'Tên sản phẩm': 'SP ' + i, 'Giá': 10 })), 'x'); ok(box.querySelectorAll('.zai-price-item').length === 30, 'toi da 30 dong');
({ d, api, cart, box } = mk()); api.renderPriceRowsZai_([], 'zzz'); ok(/Không tìm thấy sản phẩm cho "zzz"/.test(box.textContent), 'rong -> "Khong tim thay" nhu cu');

// 9) NUT "+ THEM" (y het Pancake): the le + tung dong size, data-* dung dong sheet, bam -> addToCartZai_
({ d, api, cart, box } = mk());
api.renderPriceRowsZai_([TY('SIZE 1', 6350, MAT1), TY('SIZE 2', 7350), TY('SIZE 3', 8350), { 'Nhóm sản phẩm': 'NHẪN 10K', 'Tên sản phẩm': 'NHẪN LỘC PHÚC', 'Chất liệu': 'BẠC 925', 'Màu': 'Đỏ', 'Kiểu/Size': '12', 'Giá thường': 450 }], 'x');
const btns = [...box.querySelectorAll('.zai-price-addbtn')];
ok(btns.length === 4 && btns.slice(0, 3).every(b => b.closest('.zai-price-var')) && box.querySelectorAll('.zai-price-addrow .zai-price-addbtn').length === 1, '3 dong size moi dong 1 nut + 1 nut o the le (khung .zai-price-addrow): ' + btns.length);
ok(btns.map(b => b.dataset.size + ':' + b.dataset.price).join() === 'SIZE 1:6350000,SIZE 2:7350000,SIZE 3:8350000,12:450000', 'nut mang dung size + gia (nghin -> dong): ' + btns.map(b => b.dataset.size + ':' + b.dataset.price).join());
ok(btns[0].dataset.chatlieu === MAT1 && btns[1].dataset.chatlieu === '' && btns[0].dataset.name === NAME && btns[3].dataset.mausac === 'Đỏ' && btns[3].dataset.name === 'NHẪN LỘC PHÚC', 'data-* giu nguyen cua tung dong sheet: ten SAN PHAM (khong phai ten nhom NHAN 10K), chat lieu that (khong ke thua), mau');
ok(/Loại giá: Giá thường/.test(btns[1].dataset.note) && /Kiểu\/Size: SIZE 2/.test(btns[1].dataset.note), 'ghi chu dong gio: ' + btns[1].dataset.note);
btns[1].click(); ok(cart.length === 1 && cart[0].price === 7350000 && cart[0].size === 'SIZE 2' && cart[0].name === NAME && cart[0].qty === 1 && cart[0].chatLieu === '', 'bam + Them o SIZE 2 -> addToCartZai_ dung 7.350.000đ, size 2: ' + JSON.stringify(cart[0]));
btns[3].click(); ok(cart.length === 2 && cart[1].mauSac === 'Đỏ' && cart[1].name === 'NHẪN LỘC PHÚC' && cart[1].price === 450000, 'bam + Them o the le -> addToCartZai_ dung');
// an toan: ten/ghi chu/size co dau " khong chen duoc thuoc tinh
({ d, api, cart, box } = mk());
api.renderPriceRowsZai_([{ 'Tên sản phẩm': 'A" onmouseover="alert(1)', 'Chất liệu': 'c" onfocus="x', 'Kiểu/Size': 's" onclick="y', 'Giá': 100 }, { 'Tên sản phẩm': 'A" onmouseover="alert(1)', 'Chất liệu': 'c" onfocus="x', 'Kiểu/Size': 's2', 'Giá': 200 }], 'x');
ok(box.querySelectorAll('[onmouseover],[onfocus],[onclick]').length === 0 && box.querySelector('.zai-price-addbtn').dataset.name === 'A" onmouseover="alert(1)', 'ten/chat lieu/size co dau " khong chen duoc onmouseover/onfocus/onclick vao nut (escAttrZai_)');
({ d, api, cart, box } = mk()); api.renderPriceRowsZai_([{ 'Tên sản phẩm': 'MẪU', 'Kiểu/Size': 'A' }, { 'Tên sản phẩm': 'MẪU', 'Kiểu/Size': 'B' }], 'x');
ok(/\+ Thêm \(chưa có giá\)/.test(box.querySelector('.zai-price-addbtn').textContent) && box.querySelector('.zai-price-addbtn').dataset.price === '0', 'dong khong co gia -> nut "+ Them (chua co gia)", gia 0');
({ d, api, cart, box } = mk()); api.renderPriceRowsZai_([{ 'Giá': 100 }, { 'Giá': 200 }], 'x');
ok([...box.querySelectorAll('.zai-price-addbtn')].map(b => b.dataset.name).join() === 'Sản phẩm 1,Sản phẩm 2', 'khong co cot ten -> ten tam "San pham N" (nhu Pancake)');
({ d, api, cart, box } = mk()); api.setStone('RUBY'); api.renderPriceRowsZai_([{ 'Tên sản phẩm': 'N', 'Giá thường': 500, 'Giá RUBY': 700 }], 'x');
ok(box.querySelector('.zai-price-addbtn').dataset.price === '700000' && /Loại giá: Giá RUBY/.test(box.querySelector('.zai-price-addbtn').dataset.note), 'tick RUBY -> nut mang gia RUBY 700.000đ + ghi chu Loai gia');
console.log(bad ? '\n' + bad + ' LOI' : '\nALL ZALO PRICE-GROUP TESTS PASSED'); process.exit(bad ? 1 : 0);
