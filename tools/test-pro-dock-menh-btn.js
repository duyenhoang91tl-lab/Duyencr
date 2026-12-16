#!/usr/bin/env node
// Test nút 🔮 TÍNH MỆNH ở Trợ lý AI (js/38): đọc ngày sinh trong câu hỏi, proMenhCompute_ (thuần), overlay thật bằng jsdom.
// Chạy: node tools/test-pro-dock-menh-btn.js → "ALL PRO-DOCK-MENH-BTN TESTS PASSED" (phần jsdom tự bỏ qua nếu thiếu: npm i --no-save jsdom@24).
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(root, f), 'utf8');
const src04 = rd('js/04-fn-synczalophonesettingsfromgas.js'), src38 = rd('js/38-pro-dock.js'), lib = rd('js/79-b-menh-tinh.js');
const fn = (s, n) => { const i = s.indexOf('function ' + n + '('); if (i < 0) throw new Error('thiếu ' + n); let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) return s.slice(i, k + 1); } };
const F04 = ['menhMau_', 'menhSwatch_', 'menhFromYear', 'menhYearValid', 'menhBoxHtml'].map(n => fn(src04, n)).join('\n');
const F38 = ['proMenhYear_', 'proMenhDate_', 'proMenhCompute_'].map(n => fn(src38, n)).join('\n');
function mk(withLib) { const c = vm.createContext({ console, Math, String, Number, Date, parseInt }); vm.runInContext(F04 + '\n' + (withLib ? lib + '\n' : '') + F38, c); return c; }
const C = mk(true), R = (c, code) => vm.runInContext(code, c), J = (c, code) => JSON.parse(R(c, 'JSON.stringify(' + code + ')'));

// 1) nút + dây nối trong source
ok(/data-ai="menh"[^>]*>🔮<\/button><button type="button" data-ai="keys"/.test(src38), 'nút 🔮 nằm trong thanh đầu Trợ lý AI, cạnh 🔑');
ok(/\[data-ai="menh"\]'\)\) \{ proMenhOpen_\(\); return; \}/.test(src38), 'bấm 🔮 gọi proMenhOpen_');
ok(/<script src="js\/79-b-menh-tinh\.js/.test(rd('index.html')), 'index.html nạp thư viện tính mệnh');

// 2) hỏi trong ô chat: nhận ngày sinh, vẫn không nhầm
const Y = q => R(C, 'proMenhYear_(' + JSON.stringify(q) + ')'), D = q => R(C, 'proMenhDate_(' + JSON.stringify(q) + ')');
['15/03/1990', 'sinh ngày 15/03/1990', 'mệnh 1990-03-15', 'khách sinh 5-3-1992 mệnh gì', '1990', 'sinh năm 1985 mệnh gì'].forEach(q => ok(Y(q) !== '', 'nhận ra: ' + q));
['giá vòng 15/03/1990', 'giá vòng 1990', 'tồn kho 2000 chiếc', 'đơn 0901234567', 'hello', 'doanh số 11/2026'].forEach(q => ok(Y(q) === '', 'KHÔNG nhầm: ' + q));
ok(D('sinh ngày 15/03/1990') === '1990-03-15' && D('5-3-1992') === '1992-03-05' && D('sinh năm 1990') === '' && D('31/02/1990') === '', 'proMenhDate_: ISO khi có ngày hợp lệ, rỗng khi chỉ năm / ngày sai');
ok(R(mk(false), 'proMenhYear_("sinh 1990")') === '1990' && R(mk(false), 'proMenhDate_("sinh 15/03/1990")') === '', 'chưa nạp thư viện: hỏi theo năm vẫn chạy như cũ, không văng lỗi khi thiếu menhParse_');

// 3) proMenhCompute_
let r = J(C, 'proMenhCompute_("1990")');
ok(r.ok && /Mệnh Thổ – <span[^>]*>Lộ Bàng Thổ/.test(r.html) && r.reply.startsWith('Dạ anh/chị sinh năm 1990 (năm Canh Ngọ) thuộc mệnh Thổ – Lộ Bàng Thổ') && !/xin ngày sinh|Tết/.test(r.reply) && !r.warn, '1990 → Lộ Bàng Thổ, câu gửi khách xưng anh/chị, KHÔNG còn dòng xin ngày sinh');
ok(/Màu tương hợp[^\n]*vàng, nâu/.test(r.reply) && /Màu tương sinh[^\n]*đỏ, hồng, tím/.test(r.reply) && !/Màu nên tránh|xanh lá/.test(r.reply), 'câu gửi khách có 2 nhóm màu (tương hợp / tương sinh), KHÔNG còn dòng nên tránh');
r = J(C, 'proMenhCompute_(" 04/02/2000 ","chị")');
ok(r.ok && /Thành Đầu Thổ/.test(r.html) && /trước Tết/.test(r.html) && r.reply.startsWith('Dạ chị sinh ngày 4/2/2000') && !/xin ngày sinh/.test(r.reply), '04/02/2000 → trước Tết: Thành Đầu Thổ; xưng chị; không xin ngày sinh nữa');
r = J(C, 'proMenhCompute_("05/02/2000")'); ok(/Bạch Lạp Kim/.test(r.html) && /Mệnh Kim/.test(r.html), '05/02/2000 → Bạch Lạp Kim');
r = J(C, 'proMenhCompute_("31/02/1990")'); ok(r.ok && /Lộ Bàng Thổ/.test(r.html) && /không hợp lệ/.test(r.warn), 'ngày sai (31/02/1990) → cảnh báo + tính theo năm');
['', '   ', 'abc', '1850', '12345'].forEach(v => { const x = J(C, 'proMenhCompute_(' + JSON.stringify(v) + ')'); ok(x.ok === false && x.error, 'từ chối: "' + v + '" → ' + x.error); });
r = J(C, 'proMenhCompute_("2099")'); ok(r.ok === false && /chưa hợp lệ/.test(r.error), 'năm trong tương lai bị từ chối');
r = J(mk(false), 'proMenhCompute_("1990")'); ok(r.ok === false && /Ctrl\+F5/.test(r.error), 'thiếu thư viện → báo Ctrl+F5, không văng lỗi');

// 4) overlay thật (jsdom)
let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) { console.log('SKIP phần jsdom (npm i --no-save jsdom@24)'); console.log('\nALL PRO-DOCK-MENH-BTN TESTS PASSED'); process.exit(0); }
const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', pretendToBeVisual: true }), w = dom.window;
let copied = null; Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: t => { copied = t; return Promise.resolve(); } }, configurable: true });
w.eval(F04 + '\n' + lib + '\n' + F38 + '\n' + fn(src38, 'proMenhOpen_') + '\nfunction proEsc_(v){ return String(v==null?"":v).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }');
const $ = s => w.document.querySelector(s), click = el => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
w.eval('proMenhOpen_()');
ok($('#pro-menh') && $('#pro-menh-in') && $('#pro-menh-act').style.display === 'none', 'mở overlay: có ô nhập, chưa hiện câu gửi khách');
$('#pro-menh-in').value = '15/03/1990'; click($('[data-menh="go"]'));
ok(/Lộ Bàng Thổ/.test($('#pro-menh-out').textContent) && $('#pro-menh-act').style.display === 'block' && /sinh ngày 15\/3\/1990/.test($('#pro-menh-reply').value), 'bấm Tính: hiện hộp mệnh + câu gửi khách');
$('#pro-menh-xh').value = 'anh'; $('#pro-menh-in').value = '1985'; $('#pro-menh-in').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
ok(/Hải Trung Kim/.test($('#pro-menh-out').textContent) && $('#pro-menh-reply').value.startsWith('Dạ anh sinh năm 1985'), 'Enter trong ô nhập cũng tính; đổi xưng hô sang "anh"');
$('#pro-menh-in').value = 'xyz'; click($('[data-menh="go"]'));
ok(/Chưa thấy năm sinh/.test($('#pro-menh-out').textContent) && $('#pro-menh-act').style.display === 'none', 'nhập sai: báo lỗi và ẩn khu sao chép');
ok($('#pro-menh-dact').style.display === 'none', 'nhập sai: ẩn luôn ô 💎 gợi ý đá ngọc');
$('#pro-menh-in').value = '1990'; click($('[data-menh="go"]')); $('#pro-menh-reply').value += '\nEm gửi chị tham khảo nhé'; click($('[data-menh="copy"]'));
setTimeout(() => {
  ok(copied && copied.includes('Lộ Bàng Thổ') && copied.endsWith('tham khảo nhé') && /Đã sao chép/.test($('#pro-menh-msg').textContent), 'Sao chép lấy đúng nội dung đã sửa trong ô');
  ok($('#pro-menh-dact').style.display === 'block' && /^Với mệnh của anh thì em khuyên mình/.test($('#pro-menh-da').value) && !/Lộ Bàng Thổ/.test($('#pro-menh-da').value), '💎 ô gợi ý đá ngọc riêng: đúng câu mẫu, xưng hô "anh", không lẫn câu mệnh');
  $('#pro-menh-da').value += '\nEm gửi anh tham khảo nhé'; copied = null; click($('[data-menh="copyda"]'));
  setTimeout(() => {
    ok(copied && copied.startsWith('Với mệnh của anh') && copied.endsWith('tham khảo nhé') && !/Lộ Bàng Thổ/.test(copied) && /Đã sao chép/.test($('#pro-menh-dmsg').textContent), 'nút 💎 Sao chép lấy đúng nội dung ô đá ngọc (đã sửa), báo ở dòng riêng');
    w.eval('proMenhOpen_()'); ok(w.document.querySelectorAll('#pro-menh').length === 1, 'mở lại không nhân đôi overlay');
    click($('[data-menh="close"]')); ok(!$('#pro-menh'), 'nút × đóng overlay');
    w.eval('proMenhOpen_()'); click($('#pro-menh')); ok(!$('#pro-menh'), 'bấm ra ngoài cũng đóng');
    console.log('\nALL PRO-DOCK-MENH-BTN TESTS PASSED');
  }, 30);
}, 30);
