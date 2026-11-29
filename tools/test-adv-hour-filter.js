// Test: ô lọc "⏰ Giờ" nằm TRONG hộp Lọc nâng cao (không còn trên thanh lọc chính), id giữ nguyên, được đếm vào badge, và "Xóa bộ lọc" xoá cả giờ.
// Chạy: node tools/test-adv-hour-filter.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const mStart = html.indexOf('<div class="adv-modal-overlay" id="adv-modal">'), mEnd = html.indexOf('<div class="adv-modal-footer">', mStart);
ok(mStart > 0 && mEnd > mStart, 'tìm thấy hộp Lọc nâng cao');
const modal = html.slice(mStart, mEnd), rest = html.slice(0, mStart) + html.slice(mEnd);
ok((modal.match(/id="ymf-hour-from"/g) || []).length === 1 && (modal.match(/id="ymf-hour-to"/g) || []).length === 1, 'ymf-hour-from/to nằm trong hộp Lọc nâng cao, mỗi id đúng 1 lần');
ok(!/id="ymf-hour-(from|to)"/.test(rest), 'thanh lọc chính không còn ô giờ (không trùng id)');
ok(!/⏰ Giờ<\/span>/.test(rest), 'thanh lọc chính không còn nhãn "⏰ Giờ"');
ok((modal.match(/<option value="\d+">\d+:00<\/option>/g) || []).length === 48, 'mỗi ô giờ đủ 0:00–23:00');
const sec = modal.slice(modal.indexOf('⏰ Giờ đặt hàng'));
ok(modal.indexOf('📅 Khoảng thời gian đặt hàng') < modal.indexOf('⏰ Giờ đặt hàng') && modal.indexOf('⏰ Giờ đặt hàng') < modal.indexOf('👤 CS phụ trách'), 'mục giờ nằm giữa "Khoảng thời gian" và "CS phụ trách"');
// countAdvFilters / clearAdvFilters
const src = fs.readFileSync(path.join(root, 'js/05-fn-saveeditphone.js'), 'utf8');
const grab = n => { const i = src.indexOf('function ' + n + '('); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
const els = { 'ymf-hour-from': { value: '' }, 'ymf-hour-to': { value: '' }, 'adv-year-from': { value: '2025' } };
let applied = 0, opened = 0;
const ctx = { document: { getElementById: id => els[id] || null }, advFilters: null, _advCfCount: () => 0, applyFilters: () => applied++, openAdvModal: () => opened++ };
vm.createContext(ctx);
vm.runInContext('advFilters = { cs:new Set(), products:new Set(), sources:new Set(), careStatus:new Set(), zaloStatus:new Set(), custom:{}, yearFrom:"", monthFrom:"", yearTo:"", monthTo:"" };' + grab('countAdvFilters') + grab('clearAdvFilters'), ctx);
ok(vm.runInContext('countAdvFilters()', ctx) === 0, 'chưa chọn gì → 0 bộ lọc');
els['ymf-hour-from'].value = '9'; ok(vm.runInContext('countAdvFilters()', ctx) === 1, 'chọn Từ giờ → badge +1');
els['ymf-hour-to'].value = '17'; ok(vm.runInContext('countAdvFilters()', ctx) === 1, 'chọn cả Từ–Đến giờ vẫn chỉ +1 (1 bộ lọc giờ)');
els['ymf-hour-from'].value = ''; ok(vm.runInContext('countAdvFilters()', ctx) === 1, 'chỉ Đến giờ cũng tính');
vm.runInContext('clearAdvFilters()', ctx);
ok(els['ymf-hour-from'].value === '' && els['ymf-hour-to'].value === '' && els['adv-year-from'].value === '' && applied === 1, 'Xóa bộ lọc xoá luôn giờ + lọc lại');
console.log('ALL PASS');
