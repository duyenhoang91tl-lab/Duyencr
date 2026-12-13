#!/usr/bin/env node
// Test: app Viết Tắt điện thoại (viettat.html — bản cài icon/PWA): ô chọn "Chủ đề" (thư mục CẤP 1) lọc gồm cả thư mục con, kết hợp AND với nút Mã / ô Tên CS / ô tìm,
// đồng bộ với nút 📁 thả xuống. (Từ 2026-12 là ô chọn xổ xuống, trước đó là hàng chip.) Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/node_modules/jsdom')); } catch (e2) { console.log('SKIP: chua cai jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path');
const html = fs.readFileSync(path.join(__dirname, '..', 'viettat.html'), 'utf8');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.error('FAIL: ' + m); } else console.log('ok  ', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = (id, abbr, text, nhom) => ({ id, abbr, keyword: '', options: [text], images: [], scope: 'team', nhom: nhom || '' });
const SN = [mk('1', '1TCchung5', 'Dạ em chào chị'), mk('2', '2TVlackimvangda1', 'Lắc kim vàng đá', 'Lắc'), mk('3', '3XLdat1', 'Giá này rẻ nhất rồi', 'Túi'), mk('4', '1XLkimtui2', 'Kim túi bên em chuẩn', 'Túi/Kim'),
  mk('5', '2Cchot1', 'Chị chốt giúp em', 'Lắc/Vàng'), mk('6', '4CSsaumua1', 'Chị dùng có ổn không', 'Đá quý'), mk('7', 'ch', 'Chào chị nhé', 'Túi/Da/Đen'), mk('8', '2CTeam', 'Mẫu team', ' / Lắc / ')];
function boot(snips) {
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/viettat.html', pretendToBeVisual: true, beforeParse(w) {
    w.localStorage.setItem('vt_name', 'Lan'); w.scrollTo = () => {};
    w.fetch = async () => ({ json: async () => ({ ok: true, snippets: snips || SN }) }); } });
  return dom.window;
}
const ab = (d) => [...d.querySelectorAll('#list .sn .ab')].map((e) => e.textContent).sort();
const click = (w, sel) => { const e = w.document.querySelector(sel); if (!e) throw new Error('khong thay ' + sel); e.dispatchEvent(new w.MouseEvent('click', { bubbles: true })); };
// Từ 2026-12 (commit ec915790) Tên CS + Chủ đề là 2 Ô CHỌN XỔ XUỐNG (#selSale, #selFold) thay cho hàng chip; nút Mã vẫn là nút. Các ô bị dựng lại sau mỗi lần đổi → luôn truy vấn lại.
const selFold = (d) => d.getElementById('selFold');
const folderChips = (d) => [...d.querySelectorAll('#selFold option')].map((o) => o.value).filter((v) => v !== '');   // các thư mục cấp 1 trong ô chọn
const pickFold = (w, v) => { const s = w.document.getElementById('selFold'); s.value = v; s.dispatchEvent(new w.Event('change', { bubbles: true })); };
const pickSale = (w, v) => { const s = w.document.getElementById('selSale'); s.value = v; s.dispatchEvent(new w.Event('change', { bubbles: true })); };
(async () => {
  let w = boot(); await sleep(150); let d = w.document;
  // 1) ô "Chủ đề": chỉ thư mục CẤP 1, không trùng, xếp theo tiếng Việt, bỏ khoảng trắng/gạch thừa
  ok(JSON.stringify(folderChips(d)) === JSON.stringify(['Đá quý', 'Lắc', 'Túi']), 'ô chủ đề = thư mục cấp 1, không trùng, xếp tiếng Việt: ' + JSON.stringify(folderChips(d)));
  ok(!!selFold(d) && !!d.getElementById('selSale') && d.querySelectorAll('#fchips .fr').length === 2 && d.querySelectorAll('#fchips [data-code]').length > 0, 'có đủ: hàng nút Mã + hàng 2 ô chọn (Tên CS · Chủ đề)');
  ok(ab(d).length === 8, 'chưa chọn gì → đủ 8 mục');
  // 2) chọn chủ đề = lọc, GỒM thư mục con; ô tô đậm; chọn "Tất cả" = bỏ
  pickFold(w, 'Túi');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2', '3XLdat1', 'ch']), 'chọn Túi → mẫu thư mục Túi + con (Túi/Kim, Túi/Da/Đen): ' + JSON.stringify(ab(d)));
  ok(selFold(d).value === 'Túi' && selFold(d).classList.contains('on'), 'ô chủ đề hiện Túi và tô đậm');
  pickFold(w, ''); ok(ab(d).length === 8 && selFold(d).value === '' && !selFold(d).classList.contains('on'), 'chọn "Tất cả chủ đề" → bỏ lọc, hết tô đậm');
  // 3) chọn thư mục khác thay thư mục cũ (1 thư mục tại 1 thời điểm), "Lắc" không lẫn thư mục tên bắt đầu giống
  pickFold(w, 'Lắc'); pickFold(w, 'Đá quý');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['4CSsaumua1']) && selFold(d).value === 'Đá quý', 'chọn Đá quý thay Lắc');
  // 4) đồng bộ với nút 📁 thả xuống
  ok(/Đá quý/.test(d.getElementById('nhomBtn').textContent), 'nút 📁 hiện đúng thư mục đang lọc: ' + d.getElementById('nhomBtn').textContent);
  pickFold(w, ''); ok(/Tất cả/.test(d.getElementById('nhomBtn').textContent), 'chọn "Tất cả chủ đề" → nút 📁 về "Tất cả"');
  click(w, '#nhomBtn'); click(w, '#nhomPanel [data-pick="Lắc"]');
  ok(selFold(d).value === 'Lắc' && selFold(d).classList.contains('on') && JSON.stringify(ab(d)) === JSON.stringify(['2CTeam', '2Cchot1', '2TVlackimvangda1']), 'chọn "Lắc" ở bảng cây 📁 → ô chủ đề tự hiện Lắc + lọc đúng (gồm Lắc/Vàng và " / Lắc / "): ' + JSON.stringify(ab(d)));
  click(w, '#nhomBtn'); click(w, '#nhomPanel [data-pick="Túi/Kim"]');
  ok(selFold(d).value === 'Túi' && JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2']), 'chọn thư mục CON ở bảng cây: ô chủ đề hiện thư mục cha (Túi) nhưng vẫn lọc đúng đúng thư mục con');
  click(w, '#nhomBtn'); click(w, '#nhomPanel [data-pick="*chung"]'); ok(selFold(d).value === '' && !selFold(d).classList.contains('on') && JSON.stringify(ab(d)) === JSON.stringify(['1TCchung5']), 'chọn "Chung" ở bảng cây: ô chủ đề về "Tất cả", không tô đậm');
  click(w, '#nhomBtn'); click(w, '#nhomPanel [data-pick=""]');
  // 5) kết hợp AND với Mã / Sale / ô tìm
  pickFold(w, 'Túi'); click(w, '#fchips [data-code="XL"]');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2', '3XLdat1']), 'thư mục Túi + mã XL: ' + JSON.stringify(ab(d)));
  pickSale(w, '3'); ok(JSON.stringify(ab(d)) === JSON.stringify(['3XLdat1']), '+ sale 3 → còn 3XLdat1');
  pickSale(w, ''); click(w, '#fchips [data-code="XL"]');
  const q = d.getElementById('q'); q.value = 'kim tui'; q.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2']), 'thư mục Túi + ô tìm "kim tui"');
  q.value = ''; q.dispatchEvent(new w.Event('input', { bubbles: true })); pickFold(w, '');
  // 6) cập nhật từ CRM làm đổi thư mục → ô chủ đề làm mới; không có thư mục nào → chỉ còn "Tất cả chủ đề"
  w = boot([mk('1', '1TCa', 'a'), mk('2', '2TVb', 'b')]); await sleep(150); d = w.document;
  ok(folderChips(d).length === 0 && selFold(d).options.length === 1 && d.querySelectorAll('#fchips .fr').length === 2, 'kho chưa có thư mục nào: ô chủ đề chỉ còn "Tất cả chủ đề"');
  w = boot([mk('1', '1TCa', 'a', 'Nhẫn'), mk('2', '2TVb', 'b', 'Nhẫn/Vàng'), mk('3', '3TVc', 'c', 'Nhẫn')]); await sleep(150); d = w.document;
  ok(JSON.stringify(folderChips(d)) === JSON.stringify(['Nhẫn']), 'dữ liệu mới từ CRM → ô chủ đề theo dữ liệu mới: ' + JSON.stringify(folderChips(d)));
  // 7) tên thư mục có ký tự đặc biệt không phá giao diện
  const ODD = 'A"B<i>&';
  w = boot([mk('1', '1TCa', 'a', ODD), mk('2', '2TVb', 'b', 'Khác')]); await sleep(150); d = w.document;
  ok(folderChips(d).length === 2 && !d.querySelector('#fchips i'), 'tên thư mục có " < > & được escape, không chèn HTML');
  ok(folderChips(d).indexOf(ODD) !== -1, 'ô chủ đề hiện đúng chữ gốc của tên đặc biệt');
  pickFold(w, ODD); ok(JSON.stringify(ab(d)) === JSON.stringify(['1TCa']) && selFold(d).value === ODD && selFold(d).classList.contains('on'), 'chọn tên đặc biệt vẫn lọc đúng + tô đậm');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-WEB-FOLDERS TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
