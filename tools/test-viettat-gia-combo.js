// Test (2026-12-13): màn Tra giá (?gia=1) thêm COMBO vào Đơn mẫu: (1) gõ tên → combo khớp hiện ngay trong kết quả, chạm là thêm;
// (2) nút "🎁 Combo" mở danh sách combo (chế độ chọn) → ➕ Thêm → đóng về Tra giá, dòng vào đơn mẫu; (3) từ danh sách vẫn ➕ Tạo combo mới được.
// Chạy: NODE_PATH=<nơi có jsdom> node tools/test-viettat-gia-combo.js
let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) { console.log('SKIP: can `npm i jsdom` (NODE_PATH)'); process.exit(0); }
const fs = require('fs');
const html = fs.readFileSync(__dirname + '/../viettat.html', 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CAT = [{ n: 'Nhẫn', t: 'Nhẫn kim cát', m: '', c: 'Vàng 10k', s: '', p: 5850 }];
const ROWS = [
  { code: 'CB1', name: 'Combo lắc bốn lá', priceVnd: 1299000, price: 1299, active: true, usable: true, statusLabel: '✅ Đang áp dụng', keywords: 'bốn lá', note: '', start: '', end: '', ship: 0, freeship: false, ctkmCodes: [], template: '', images: [], itemsText: 'Lắc bốn lá, Vòng tay', items: [{ name: 'Lắc bốn lá', qty: 2, price: 600000 }, { name: 'Vòng tay', qty: 1, price: 400000 }, { name: 'Túi quà', qty: 1, price: 0, gift: true }] },
  { code: 'CB3', name: 'Combo free', priceVnd: 2000000, price: 2000, active: true, usable: true, statusLabel: '✅ Đang áp dụng', keywords: '', note: '', start: '', end: '', ship: 0, freeship: true, ctkmCodes: [], template: '', images: [], itemsText: 'Nhẫn', items: [{ name: 'Nhẫn', qty: 1, price: 2000000 }] },
  { code: 'CB2', name: 'Combo tắt', priceVnd: 500000, price: 500, active: false, usable: false, statusLabel: '⛔ Đã tắt', keywords: '', note: '', start: '', end: '', ship: 0, freeship: false, ctkmCodes: [], template: '', images: [], itemsText: 'x', items: [] }
];
setTimeout(() => { console.log('FAIL: test treo'); process.exit(1); }, 40000).unref();
(async () => {
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/viettat.html?gia=1', pretendToBeVisual: true, beforeParse(w) {
    w.fetch = (u, o) => { let j = { snippets: [] };
      if (/action=comboList/.test(u)) j = { ok: true, total: ROWS.length, rows: ROWS };
      else if (/action=priceCatalogFlat/.test(u)) j = { ok: true, count: CAT.length, items: CAT };
      return Promise.resolve({ json: () => Promise.resolve(j) }); };
    w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, addEventListener() {} })); } });
  const w = dom.window, $ = (i) => w.document.getElementById(i);
  const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
  const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  await sleep(400);
  ok(!$('gia-wrap').hidden && !!$('gi-cbpick'), '1) ?gia=1 mở Tra giá, có nút 🎁 Combo');
  type($('gi-q'), 'bon la'); await sleep(50);
  ok(/🎁 Combo lắc bốn lá/.test($('gi-res').textContent) && /1\.299k/.test($('gi-res').textContent), '2) gõ "bon la" (không dấu) → combo khớp hiện kèm giá 1.299k');
  ok(!/Combo tắt/.test($('gi-res').textContent), '2b) combo đang tắt không hiện');
  click($('gi-res').querySelector('[data-cbuse]')); await sleep(30);
  ok($('gi-q').value === '' && w.GI.items.length === 1 && w.GI.items[0].price === 1299000, '3) chạm combo → thêm 1 dòng, giá 1.299.000đ, xoá ô tìm');
  const t = $('gi-out').textContent;
  ok(/1\. Combo lắc bốn lá gồm: 2x Lắc bốn lá, Vòng tay 1\.299k/.test(t) && /Quà tặng: Túi quà/.test(t), '3b) đơn mẫu: tên combo + thành phần + giá; quà tặng sang dòng "Quà tặng:": ' + t.replace(/\n/g, ' | '));
  ok(/Tổng đơn: 1\.299k/.test(t) && $('gi-gift').value === 'Túi quà' && !$('gi-free').checked, '3c) tổng đơn đúng; ô Quà tặng = "Túi quà"; combo không freeship → không tích');
  w.GI.freeShip = false; type($('gi-q'), 'combo free'); click($('gi-res').querySelector('[data-cbuse="CB3"]')); await sleep(30);
  ok($('gi-free').checked && w.GI.freeShip && /freeship/.test($('gi-out').textContent), '3d) combo có freeship → tự tích Freeship, đơn ghi "freeship"');
  w.GI.items = w.GI.items.filter((e) => e.comboCode !== 'CB3'); w.GI.freeShip = false; $('gi-free').checked = false;
  // nút Combo → chế độ chọn
  click($('gi-cbpick')); await sleep(60);
  ok(!$('cbw-wrap').hidden && /Chọn combo/.test($('cbw-title').textContent), '4) bấm 🎁 Combo → danh sách combo chế độ Chọn');
  ok(!!$('cbw-body').querySelector('[data-use="CB1"]') && !!$('cbw-body').querySelector('[data-edit="CB1"]'), '4b) mỗi combo có ➕ Thêm và ✏ Sửa');
  ok(!!$('cbw-new'), '4c) vẫn có ➕ Tạo combo mới');
  ok(w.document.body.classList.contains('cb-pick'), '4d) body.cb-pick bật (để hiện nút Đóng ở chế độ giaonly)');
  click($('cbw-body').querySelector('[data-use="CB1"]')); await sleep(30);
  ok($('cbw-wrap').hidden && !w.document.body.classList.contains('cb-pick') && w.GI.items.length === 1 && w.GI.items[0].qty === 2 && $('gi-gift').value === 'Túi quà', '5) ➕ Thêm → đóng về Tra giá, cùng combo thêm lần 2 thì tăng SL (không tạo dòng trùng)');
  ok(!$('gia-wrap').hidden && w.document.body.classList.contains('lock'), '5b) màn Tra giá vẫn mở, vẫn khoá cuộn nền');
  click($('gi-cbpick')); await sleep(40); click($('cbw-new')); await sleep(40);
  ok(!!$('cbf-name'), '6) từ danh sách chọn bấm ➕ Tạo combo mới → mở form tạo');
  click($('cbw-cancel')); await sleep(30);
  ok(/Chọn combo/.test($('cbw-title').textContent) && !!$('cbw-body').querySelector('[data-use]'), '6b) ← Danh sách quay lại chế độ Chọn');
  click($('cbw-close')); ok($('cbw-wrap').hidden && !w.document.body.classList.contains('cb-pick'), '7) Đóng → về Tra giá, hết chế độ chọn');
  console.log(bad ? '\n' + bad + ' LỖI' : '\nĐẠT'); process.exit(bad ? 1 : 0);
})();
