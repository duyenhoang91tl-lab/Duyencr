#!/usr/bin/env node
// Test: app Viết Tắt điện thoại (viettat.html — bản cài icon/PWA) có hàng chip "Thư mục" như bảng \ của Pancake AI:
// thư mục CẤP 1, bấm = lọc (gồm cả thư mục con), bấm lại = bỏ, kết hợp AND với chip Mã/Sale/ô tìm, đồng bộ với nút 📁 thả xuống. Cần jsdom.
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
const folderChips = (d) => [...d.querySelectorAll('#fchips [data-fold]')].map((e) => e.dataset.fold);
(async () => {
  let w = boot(); await sleep(150); let d = w.document;
  // 1) hàng "Thư mục": chỉ thư mục CẤP 1, không trùng, xếp theo tiếng Việt, bỏ khoảng trắng/gạch thừa
  ok(JSON.stringify(folderChips(d)) === JSON.stringify(['Đá quý', 'Lắc', 'Túi']), 'chip thư mục = cấp 1, không trùng, xếp tiếng Việt: ' + JSON.stringify(folderChips(d)));
  ok(/Thư mục/.test(d.getElementById('fchips').textContent) && d.querySelectorAll('#fchips .fr').length === 3, 'có đủ 3 hàng chip: Mã · Sale · Thư mục');
  ok(ab(d).length === 8, 'chưa chọn gì → đủ 8 mục');
  // 2) bấm chip thư mục = lọc, GỒM thư mục con; tô đậm; bấm lại = bỏ
  click(w, '#fchips [data-fold="Túi"]');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2', '3XLdat1', 'ch']), 'bấm Túi → mẫu thư mục Túi + con (Túi/Kim, Túi/Da/Đen): ' + JSON.stringify(ab(d)));
  ok(d.querySelector('#fchips [data-fold="Túi"]').classList.contains('on') && !d.querySelector('#fchips [data-fold="Lắc"]').classList.contains('on'), 'chip Túi tô đậm, chip khác không');
  click(w, '#fchips [data-fold="Túi"]'); ok(ab(d).length === 8 && !d.querySelector('#fchips [data-fold="Túi"]').classList.contains('on'), 'bấm lại → bỏ lọc, hết tô đậm');
  // 3) chọn chip khác thay chip cũ (1 thư mục tại 1 thời điểm), "Lắc" không lẫn thư mục tên bắt đầu giống
  click(w, '#fchips [data-fold="Lắc"]'); click(w, '#fchips [data-fold="Đá quý"]');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['4CSsaumua1']) && !d.querySelector('#fchips [data-fold="Lắc"]').classList.contains('on'), 'chọn Đá quý thay Lắc');
  // 4) đồng bộ với nút 📁 thả xuống
  ok(/Đá quý/.test(d.getElementById('nhomBtn').textContent), 'nút 📁 hiện đúng thư mục đang lọc: ' + d.getElementById('nhomBtn').textContent);
  click(w, '#fchips [data-fold="Đá quý"]'); ok(/Tất cả/.test(d.getElementById('nhomBtn').textContent), 'bỏ chip → nút 📁 về "Tất cả"');
  click(w, '#nhomBtn'); click(w, '#nhomPanel [data-pick="Lắc"]');
  ok(d.querySelector('#fchips [data-fold="Lắc"]').classList.contains('on') && JSON.stringify(ab(d)) === JSON.stringify(['2CTeam', '2Cchot1', '2TVlackimvangda1']), 'chọn "Lắc" ở bảng cây 📁 → chip Lắc tự tô đậm + lọc đúng (gồm Lắc/Vàng và " / Lắc / "): ' + JSON.stringify(ab(d)));
  click(w, '#nhomBtn'); click(w, '#nhomPanel [data-pick="Túi/Kim"]');
  ok(!d.querySelector('#fchips [data-fold="Túi"]').classList.contains('on') && JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2']), 'chọn thư mục CON ở bảng cây: không tô chip cha, vẫn lọc đúng');
  click(w, '#nhomBtn'); click(w, '#nhomPanel [data-pick="*chung"]'); ok(folderChips(d).every((f) => !d.querySelector('#fchips [data-fold="' + f + '"]').classList.contains('on')) && JSON.stringify(ab(d)) === JSON.stringify(['1TCchung5']), 'chọn "Chung" ở bảng cây: không chip nào tô đậm');
  click(w, '#nhomBtn'); click(w, '#nhomPanel [data-pick=""]');
  // 5) kết hợp AND với Mã / Sale / ô tìm
  click(w, '#fchips [data-fold="Túi"]'); click(w, '#fchips [data-code="XL"]');
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2', '3XLdat1']), 'thư mục Túi + mã XL: ' + JSON.stringify(ab(d)));
  click(w, '#fchips [data-sale="3"]'); ok(JSON.stringify(ab(d)) === JSON.stringify(['3XLdat1']), '+ sale 3 → còn 3XLdat1');
  click(w, '#fchips [data-sale="3"]'); click(w, '#fchips [data-code="XL"]');
  const q = d.getElementById('q'); q.value = 'kim tui'; q.dispatchEvent(new w.Event('input', { bubbles: true }));
  ok(JSON.stringify(ab(d)) === JSON.stringify(['1XLkimtui2']), 'thư mục Túi + ô tìm "kim tui"');
  q.value = ''; q.dispatchEvent(new w.Event('input', { bubbles: true })); click(w, '#fchips [data-fold="Túi"]');
  // 6) cập nhật từ CRM làm đổi thư mục → hàng chip làm mới; không có thư mục nào → ẩn cả hàng
  w = boot([mk('1', '1TCa', 'a'), mk('2', '2TVb', 'b')]); await sleep(150); d = w.document;
  ok(d.querySelectorAll('#fchips [data-fold]').length === 0 && !/Thư mục/.test(d.getElementById('fchips').textContent) && d.querySelectorAll('#fchips .fr').length === 2, 'kho chưa có thư mục nào: ẩn hàng Thư mục (còn Mã + Sale)');
  w = boot([mk('1', '1TCa', 'a', 'Nhẫn'), mk('2', '2TVb', 'b', 'Nhẫn/Vàng'), mk('3', '3TVc', 'c', 'Nhẫn')]); await sleep(150); d = w.document;
  ok(JSON.stringify(folderChips(d)) === JSON.stringify(['Nhẫn']), 'dữ liệu mới từ CRM → chip thư mục theo dữ liệu mới: ' + JSON.stringify(folderChips(d)));
  // 7) tên thư mục có ký tự đặc biệt không phá giao diện
  w = boot([mk('1', '1TCa', 'a', 'A"B<i>&'), mk('2', '2TVb', 'b', 'Khác')]); await sleep(150); d = w.document;
  ok(d.querySelectorAll('#fchips [data-fold]').length === 2 && !d.querySelector('#fchips i'), 'tên thư mục có " < > & được escape, không chèn HTML');
  const oddChip = () => [...d.querySelectorAll('#fchips [data-fold]')].find((e) => e.dataset.fold === 'A"B<i>&');   // chip bị dựng lại sau mỗi lần bấm → luôn truy vấn lại
  click(w, '#fchips [data-fold="Khác"]'); click(w, '#fchips [data-fold="Khác"]');
  ok(!!oddChip(), 'chip tên đặc biệt hiện đúng chữ gốc'); if (oddChip()) { oddChip().dispatchEvent(new w.MouseEvent('click', { bubbles: true })); ok(JSON.stringify(ab(d)) === JSON.stringify(['1TCa']) && oddChip().classList.contains('on'), 'bấm chip tên đặc biệt vẫn lọc đúng + tô đậm'); }
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-WEB-FOLDERS TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
