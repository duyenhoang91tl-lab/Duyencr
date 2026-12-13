// Test (2026-12-12): viettat.html — mục "💰 Tra giá / Đơn mẫu": tra giá như Tạo đơn của CRM + lên đơn mẫu gửi khách theo mẫu Duyên đưa.
// Chạy: NODE_PATH=<nơi có jsdom> node tools/test-viettat-gia.js
let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) { console.log('SKIP: can `npm i jsdom` (NODE_PATH)'); process.exit(0); }
const fs = require('fs');
const html = fs.readFileSync(process.env.VT_HTML || (__dirname + '/../viettat.html'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CAT = [
  { n: 'Tỳ hưu', t: 'TRANG SỨC TỲ HƯU THIÊN LỘC', m: '', c: 'Vàng 10k ngọc bích', s: '', p: 3950, sp: 4500, r: 4700 },
  { n: 'Nhẫn', t: 'Nhẫn kim cát', m: '', c: 'Vàng 10k', s: '', p: 5850, sp: 0, r: 0 },
  { n: 'Chuỗi', t: 'Chuỗi ngọc bích cuốn 5', m: '', c: '', s: '5 li', p: 2300, sp: 0, r: 0 },
  { n: 'Nhẫn', t: 'Nhẫn bạc trơn', m: '', c: 'Bạc', s: 'Size 10', p: 380, sp: 0, r: 0 }
];
const calls = [];
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/viettat.html', pretendToBeVisual: true, beforeParse(w) {
  w.localStorage.setItem('vt_name', 'Lan'); w.localStorage.setItem('vt_cs', 'Lan');
  w.fetch = (u, o) => {
    calls.push(String(u)); let j = { snippets: [] };
    if (/action=priceCatalogFlat/.test(u)) j = { ok: true, count: CAT.length, items: CAT };
    else if (/action=tonKhoAsk/.test(u)) j = { ok: true, text: '📦 Tỳ hưu — tổng 5' };
    else if (/action=getKnowledge/.test(u)) j = { bannedWords: [{ tuCam: 'ngọc bích', thayThe: 'NB' }] };
    else if (/action=posCatalog/.test(u)) j = { ok: true, configured: false };
    else if (/action=posProductsFlat/.test(u)) j = { ok: true, items: [{ n: 'Lắc POS riêng', c: 'LPR-1', p: 1200000, d: '2099-01-01' }, { n: 'Nhẫn bạc trơn', c: 'NBT', p: 400000, d: '2099-01-01' }, { n: 'Lắc cũ quá hạn', c: 'LCQ', p: 900000, d: '2000-01-01' }] };
    return Promise.resolve({ json: () => Promise.resolve(j) });
  };
  w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, addEventListener() {} }));
  w.navigator.clipboard = { writeText: (t) => { w.__clip = t; return Promise.resolve(); } };
} });
const w = dom.window, $ = (i) => w.document.getElementById(i);
const type = (el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
(async () => {
  await sleep(300);
  ok(!!$('giabtn') && /Tra giá/.test($('giabtn').textContent), '1) menu ⋮ có nút "Tra giá / Đơn mẫu"');
  ok($('gia-wrap').hidden === true, '1b) lúc đầu màn tra giá đóng');
  click($('giabtn')); await sleep(80);
  ok($('gia-wrap').hidden === false, '2) bấm nút → mở toàn màn hình');
  ok(calls.some((u) => /action=priceCatalogFlat/.test(u)), '2b) tải bảng giá bằng action=priceCatalogFlat (như Tạo đơn)');
  ok(!calls.some((u) => /posCatalog|posProductsFlat/.test(u)), '2c) Giá POS mặc định TẮT: chưa gọi POS');
  ok($('gi-cust').checked === false && $('gi-custbox').hidden === true, '3) tên + SĐT khách mặc định ẨN');
  // tìm
  type($('gi-q'), 'ty huu thien loc');
  ok(/3\.950k/.test($('gi-res').textContent) && /Saphia/.test($('gi-res').textContent) && /Ruby/.test($('gi-res').textContent), '4) tìm KHÔNG DẤU ra Tỳ hưu + giá 3.950k + nút đá Saphia/Ruby: ' + $('gi-res').textContent);
  type($('gi-q'), 'nhan'); ok(($('gi-res').textContent.match(/Nhẫn/g) || []).length >= 2, '4b) gõ "nhan" ra nhiều loại nhẫn');
  type($('gi-q'), 'khong co hang nay'); ok(/Không có sản phẩm khớp/.test($('gi-res').textContent), '4c) không khớp → báo');
  // lên đơn đúng ví dụ Duyên
  type($('gi-q'), 'ty huu'); click($('gi-res').querySelector('.r'));
  type($('gi-q'), 'kim cat'); click($('gi-res').querySelector('.r'));
  type($('gi-q'), 'chuoi ngoc bich'); click($('gi-res').querySelector('.r'));
  ok(w.GI.items.length === 3, '5) chạm 3 SP → 3 dòng đơn mẫu');
  const rows = $('gi-items').querySelectorAll('.gi');
  type(rows[1].querySelector('[data-k=discValue]'), '500');                                  // nhẫn kim cát giảm 500k
  type(rows[2].querySelector('[data-k=discValue]'), '10'); rows[2].querySelector('[data-k=discType]').value = 'pct'; rows[2].querySelector('[data-k=discType]').dispatchEvent(new w.Event('change', { bubbles: true }));
  type($('gi-gift'), '1 combo ba món trị giá 390k');
  const want = ['1. Tỳ hưu TL vàng 10k NB 3.950k', '2. Nhẫn kim cát vàng 10k 5.850k giảm còn 5.350k', '3. Chuỗi NB cuốn 5 2.300k giảm 10% còn 2.070k', 'Quà tặng: 1 combo ba món trị giá 390k', 'Tổng đơn: 11.370k (+ Giá ship 40k)'].join('\n');
  ok($('gi-out').textContent === want, '6) đơn mẫu ĐÚNG dạng Duyên đưa (ẩn cột size "5 li" 13/12; có số thứ tự, giảm còn, giảm 10% còn, quà tặng, tổng + ship 40k; từ cấm thiên lộc→TL, ngọc bích→NB):\n' + $('gi-out').textContent);
  ok(!/Chị|Anh/.test($('gi-out').textContent) && !/Lan/.test($('gi-out').textContent), '6b) khách chưa tích → KHÔNG có tên/SĐT');
  // freeship
  click($('gi-free')); $('gi-free').checked = true; $('gi-free').dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(/Tổng đơn: 11\.370k freeship$/.test($('gi-out').textContent) && !/Giá ship/.test($('gi-out').textContent), '7) tích Freeship → "Tổng đơn: … freeship", không còn giá ship: ' + $('gi-out').textContent.split('\n').pop());
  $('gi-free').checked = false; $('gi-free').dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(!$('gi-ship') && !$('gi-shiprow') && /\(\+ Giá ship 40k\)$/.test($('gi-out').textContent), '7b) bỏ tích → mặc định +40k, không còn ô nhập giá ship');
  // sửa tên SP
  const nameBox = () => $('gi-items').querySelector('.gi [data-k=label]');
  ok(nameBox().value === 'Tỳ hưu thiên lộc vàng 10k ngọc bích', '7c) ô tên điền sẵn tên SP: ' + nameBox().value);
  type(nameBox(), 'Tỳ Hưu Vàng 10K Cao Cấp'); ok(/^1\. Tỳ Hưu Vàng 10K Cao Cấp 3\.950k$/.test($('gi-out').textContent.split('\n')[0]), '7d) sửa tên → đơn mẫu dùng đúng chữ đã sửa: ' + $('gi-out').textContent.split('\n')[0]);
  type(nameBox(), ''); ok(/^1\. Tỳ hưu TL vàng 10k NB 3\.950k$/.test($('gi-out').textContent.split('\n')[0]), '7e) xoá trắng tên → dùng lại tên gốc');
  // kiểm tra kho
  type($('tk-q'), 'ty huu'); click($('tk-go')); await sleep(30);
  ok(calls.some((u) => /action=tonKhoAsk&force=1&q=ty%20huu/.test(u)) && $('tk-out').hidden === false && /tổng 5/.test($('tk-out').textContent), '7f) ô Kiểm tra kho gọi tonKhoAsk và hiện kết quả: ' + $('tk-out').textContent);
  type($('tk-q'), ''); ok($('tk-out').hidden === true, '7g) xoá ô kho → ẩn kết quả');
  ok(/#gia-wrap input\[type=checkbox\] \{[^}]*appearance:auto/.test(require('fs').readFileSync(__dirname + '/../viettat.html', 'utf8')), '7h) ô tích hiện được (ghi đè appearance:none chung) — trước đây vô hình');
  // khách
  $('gi-cust').checked = true; $('gi-cust').dispatchEvent(new w.Event('change', { bubbles: true }));
  type($('gi-name'), 'Chị Mai'); type($('gi-phone'), '0912345678');
  ok($('gi-custbox').hidden === false && $('gi-out').textContent.split('\n')[0] === 'Chị Mai 0912345678', '8) tích ô khách → dòng đầu "tên SĐT": ' + $('gi-out').textContent.split('\n')[0]);
  $('gi-cust').checked = false; $('gi-cust').dispatchEvent(new w.Event('change', { bubbles: true }));
  ok(!/0912345678/.test($('gi-out').textContent), '8b) bỏ tích → lại ẩn');
  // sao chép
  click($('gi-copy')); await sleep(30);
  ok(w.__clip === $('gi-out').textContent && /^1\. /.test(w.__clip), '9) Sao chép đúng chữ xem trước');
  // đá + SL
  click($('gi-clear')); ok(w.GI.items.length === 0 && /Chưa có sản phẩm/.test($('gi-out').textContent) && $('gi-copy').disabled, '10) Xoá đơn → trống, nút chép khoá');
  type($('gi-q'), 'ty huu'); click($('gi-res').querySelector('[data-st=sp]'));
  ok(w.GI.items[0].price === 4500000 && /Đá Saphia/.test(w.GI.items[0].note) && /saphia/.test($('gi-out').textContent), '11) chọn đá Saphia → giá 4.500k + ghi "đá saphia": ' + $('gi-out').textContent.split('\n')[0]);
  type($('gi-q'), 'ty huu'); click($('gi-res').querySelector('.r'));
  ok(w.GI.items.length === 2, '11b) cùng SP khác đá → dòng riêng (không gộp)');
  type($('gi-q'), 'ty huu'); click($('gi-res').querySelector('.r')); ok(w.GI.items.length === 2 && w.GI.items[1].qty === 2, '11c) cùng SP cùng đá → tăng SL');
  ok(/3\.950kx2 = 7\.900k|3\.950x2 = 7\.900k/.test($('gi-out').textContent), '11d) SL 2 → "3.950x2 = 7.900k": ' + $('gi-out').textContent);
  // sửa giá tay
  type($('gi-items').querySelectorAll('.gi')[1].querySelector('[data-k=price]'), '3800'); ok(/3\.800x2 = 7\.600k/.test($('gi-out').textContent), '12) sửa giá tay (k) → tính lại');
  // POS
  click($('gi-clear')); $('gi-pos').checked = true; $('gi-pos').dispatchEvent(new w.Event('change', { bubbles: true })); await sleep(80);
  ok(calls.some((u) => /posProductsFlat/.test(u)), '13) tích Giá POS → mới gọi POS');
  type($('gi-q'), 'lac pos'); ok(/Lắc POS riêng/.test($('gi-res').textContent) && /1\.200k/.test($('gi-res').textContent), '13b) ra SP chỉ có ở POS, giá 1.200k');
  type($('gi-q'), 'nhan bac tron'); ok(($('gi-res').textContent.match(/Nhẫn bạc trơn/gi) || []).length === 1, '13c) SP POS trùng tên bảng giá → bỏ (bảng giá thắng)');
  type($('gi-q'), 'lac cu qua han'); ok(/Không có sản phẩm khớp/.test($('gi-res').textContent), '13d) đơn POS quá 10 ngày → không hiện');
  $('gi-pos').checked = false; $('gi-pos').dispatchEvent(new w.Event('change', { bubbles: true }));
  type($('gi-q'), 'lac pos'); ok(/Không có sản phẩm khớp/.test($('gi-res').textContent), '13e) bỏ tích Giá POS → SP POS biến mất (dù đã tải)');
  click($('gi-clear')); ok($('gi-opts').hidden === true, '16) màn gọn: chưa có SP → ẩn khối quà/khách/freeship/xem trước');
  type($('gi-q'), 'ty huu'); click($('gi-res').querySelector('.r')); ok($('gi-opts').hidden === false, '16b) thêm SP → hiện khối đó');
  ok(!/Xem trước/.test(html.slice(html.indexOf('id="gia-wrap"'), html.indexOf('id="gi-out"') + 20)) && !$('gia-wrap').querySelector('#gi-items label'), '16c) bỏ tiêu đề/nhãn thừa (Xem trước, nhãn Giá/SL/Giảm)');
  // hàm thuần
  ok(w.giaText({ items: [] }) === '', '14) chưa có SP → chữ rỗng');
  ok(w.giaText({ items: [{ name: 'A', note: '', qty: 1, price: 1000000, discType: 'amt', discValue: '9999' }], freeShip: true, ship: '' }) === '1. A 1.000k giảm còn 0k\nTổng đơn: 0k freeship', '14b) giảm lố → không âm (về 0)');
  // chế độ ?gia=1 (tab "Tra giá" của app Android): mở thẳng màn Tra giá, không đòi Tên CS, ẩn phần viết tắt
  const calls2 = [];
  const dom2 = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/viettat.html?gia=1', pretendToBeVisual: true, beforeParse(w2) {
    w2.fetch = (u) => { calls2.push(String(u)); return Promise.resolve({ json: () => Promise.resolve(/priceCatalogFlat/.test(u) ? { ok: true, items: CAT } : {}) }); };
    w2.matchMedia = w2.matchMedia || (() => ({ matches: false, addListener() {}, addEventListener() {} }));
  } });
  await sleep(300);
  const d2 = dom2.window.document;
  ok(d2.getElementById('gia-wrap').hidden === false && d2.body.classList.contains('giaonly'), '15) ?gia=1 → mở thẳng màn Tra giá (app Android) dù chưa có Tên CS');
  ok(!calls2.some((u) => /action=vietTat&/.test(u)) && calls2.some((u) => /priceCatalogFlat/.test(u)), '15b) ?gia=1 không tải kho viết tắt, chỉ tải bảng giá');
  ok(/giaonly[^{]*header/.test(html) && /body\.giaonly[^}]*#gi-close[^}]*display:none/.test(html), '15c) CSS ẩn phần viết tắt + nút Đóng của web trong chế độ app');
  ok(w.document.getElementById('gia-wrap').hidden === false && !w.document.body.classList.contains('giaonly'), '15d) bản web thường (không ?gia=1) KHÔNG vào chế độ app');
  console.log(bad ? ('\n' + bad + ' FAIL') : '\nALL VIETTAT GIA TESTS PASSED'); process.exit(bad ? 1 : 0);
})().catch((e) => { console.error('ERR', e); process.exit(1); });
