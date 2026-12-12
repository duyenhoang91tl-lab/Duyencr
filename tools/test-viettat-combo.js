// Test (2026-12-12): viettat.html?combo=1 — màn "🎁 Combo": tạo/sửa combo lưu LÊN CRM (comboList/comboSave), chọn SP từ bảng giá, ảnh, MẪU TIN riêng.
// Chạy: NODE_PATH=<nơi có jsdom> node tools/test-viettat-combo.js
let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) { console.log('SKIP: can `npm i jsdom` (NODE_PATH)'); process.exit(0); }
const fs = require('fs');
const html = fs.readFileSync(process.env.VT_HTML || (__dirname + '/../viettat.html'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CAT = [
  { n: 'Nhẫn', t: 'Nhẫn kim cát', m: '', c: 'Vàng 10k', s: '', p: 5850 },
  { n: 'Chuỗi', t: 'Chuỗi lam thủy 6 li', m: '', c: '', s: '1 vòng đơn', p: 1550 },
  { n: 'Nhẫn', t: 'Nhẫn bạc trơn', m: '', c: 'Bạc', s: 'Size 10', p: 380 }
];
const ROWS = [
  { code: 'CB1', name: 'Combo lắc bốn lá', priceVnd: 1299000, price: 1299, active: true, usable: true, statusLabel: '✅ Đang áp dụng', keywords: 'bốn lá', note: 'online', start: '2026-12-01', end: '2026-12-31', ship: 40000, freeship: true, ctkmCodes: ['KM1'], template: 'Dạ chị ơi combo này đang ưu đãi', images: ['https://drive.google.com/thumbnail?id=AAAAAAAAAAAA&sz=w600'], items: [{ name: 'Lắc cỏ 4 lá', chatLieu: 'Bạc', size: '16cm', qty: 1, price: 900000, vang: '', gift: false }, { name: 'Nhẫn trơn', chatLieu: '', size: '', qty: 2, price: 200000, vang: '', gift: false }], itemsText: 'Lắc cỏ 4 lá | Bạc | 16cm | 1' },
  { code: 'CB2', name: 'Combo tắt', priceVnd: 500000, price: 500, active: false, usable: false, statusLabel: '⛔ Đã tắt', keywords: '', note: '', start: '', end: '', ship: 0, freeship: false, ctkmCodes: [], template: '', images: [], items: [{ name: 'Nhẫn', qty: 1 }], itemsText: 'Nhẫn' }
];
function boot(opts) {
  opts = opts || {}; const calls = [];
  const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/viettat.html?combo=1', pretendToBeVisual: true, beforeParse(w) {
    if (opts.token !== false) w.localStorage.setItem('vt_token', 'TOK123');
    w.fetch = (u, o) => {
      let body = null; if (o && o.body) { try { body = JSON.parse(o.body); } catch (e) { body = o.body; } }
      calls.push({ url: String(u), body });
      let j = { snippets: [] };
      if (/action=comboList/.test(u)) j = { ok: true, total: ROWS.length, rows: ROWS };
      else if (/action=priceCatalogFlat/.test(u)) j = { ok: true, count: CAT.length, items: CAT };
      else if (body && body.action === 'comboSave') j = opts.saveResp || { ok: true, code: body.combo.code || 'CBNEW1', created: !body.combo.code };
      else if (body && body.action === 'uploadTemplateImage') j = { ok: true, url: 'https://drive.google.com/uc?export=view&id=UPLOADED12345' };
      return Promise.resolve({ json: () => Promise.resolve(j) });
    };
    w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, addEventListener() {} }));
  } });
  return { w: dom.window, calls };
}
const type = (w, el, v) => { el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
const click = (w, el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
setTimeout(() => { console.log('FAIL: test treo (có promise không bao giờ xong)'); process.exit(1); }, 40000).unref();
(async () => {
  let { w, calls } = boot(); const $ = (i) => w.document.getElementById(i);
  await sleep(300);
  ok($('cbw-wrap').hidden === false, '1) ?combo=1 mở thẳng màn Combo');
  ok(w.document.body.classList.contains('giaonly'), '1b) ẩn phần viết tắt (giaonly) như màn Tra giá');
  ok(calls.some((c) => /action=comboList/.test(c.url)), '1c) tải danh sách bằng comboList');
  ok(/Combo lắc bốn lá/.test($('cbw-body').textContent) && /1\.299\.000đ/.test($('cbw-body').textContent) && /có mẫu tin/.test($('cbw-body').textContent), '2) danh sách hiện tên + giá đồng + nhãn "có mẫu tin": ' + $('cbw-body').textContent.slice(0, 160));
  type(w, $('cbw-q'), 'tat'); ok(!/Combo lắc bốn lá/.test($('cbw-body').textContent) && /Combo tắt/.test($('cbw-body').textContent), '2b) tìm combo không dấu');
  type(w, $('cbw-q'), '');
  // ---- TẠO MỚI ----
  click(w, $('cbw-new')); await sleep(60);
  ok(!!$('cbf-name') && !$('cbw-foot').hidden, '3) bấm ➕ → form tạo combo + thanh Lưu');
  type(w, $('cbf-name'), 'Combo nhẫn đôi'); type(w, $('cbf-kw'), 'nhẫn đôi');
  type(w, $('cbf-find'), 'nhan kim'); ok(/5\.850k/.test($('cbw-res').textContent), '4) tìm SP không dấu trong bảng giá: ' + $('cbw-res').textContent);
  click(w, $('cbw-res').querySelector('[data-add]'));
  type(w, $('cbf-find'), 'chuoi lam'); click(w, $('cbw-res').querySelector('[data-add]'));
  ok(w.CB.edit.items.length === 2 && w.CB.edit.items[0].price === 5850000, '5) chạm 2 SP → 2 dòng, giá niêm yết đổi k→đồng (5850k = 5.850.000)');
  ok(/7\.400\.000đ/.test($('cbw-total').textContent), '5b) tổng niêm yết 7.400.000đ: ' + $('cbw-total').textContent);
  type(w, $('cbw-items').querySelectorAll('[data-k=qty]')[1], '2');
  ok(/8\.950\.000đ/.test($('cbw-total').textContent), '5c) đổi SL → tổng tính lại (5.850.000 + 2×1.550.000)');
  click(w, $('cbw-usetotal')); ok($('cbf-price').value === '8950000', '6) "Dùng tổng làm giá combo" điền giá');
  type(w, $('cbf-price'), '8000000');
  type(w, $('cbf-tpl'), 'Dạ combo nhẫn đôi đang ưu đãi ạ\nChị chốt giúp em nhé');
  type(w, $('cbf-link'), 'https://drive.google.com/drive/folders/XYZ'); click(w, $('cbf-addlink'));
  ok(w.CB.edit.images.length === 0 && /không hợp lệ/.test($('cbw-imgs').textContent), '7) link THƯ MỤC Drive bị từ chối');
  type(w, $('cbf-link'), 'https://drive.google.com/file/d/ABCDEFGHIJKLM/view'); click(w, $('cbf-addlink'));
  ok(w.CB.edit.images.length === 1, '7b) link file Drive được thêm');
  calls.length = 0; click(w, $('cbw-save')); await sleep(120);
  let sv = calls.filter((c) => c.body && c.body.action === 'comboSave')[0];
  ok(!!sv && sv.body.token === 'TOK123', '8) lưu gọi comboSave kèm token đăng nhập');
  ok(sv && sv.body.combo.price === 8000000 && !('priceText' in sv.body.combo) && sv.body.combo.template === 'Dạ combo nhẫn đôi đang ưu đãi ạ\nChị chốt giúp em nhé', '8b) giá đồng đầy đủ (≥100000), KHÔNG gửi priceText, kèm MẪU TIN');
  ok(sv && sv.body.combo.items.length === 2 && sv.body.combo.items[1].qty === 2 && sv.body.combo.images.length === 1 && sv.body.combo.keywords === 'nhẫn đôi' && sv.body.combo.active === true, '8c) items/SL/ảnh/từ khoá/hoạt động đúng');
  ok(w.CB.edit === null && !!$('cbw-new') && calls.some((c) => /action=comboList/.test(c.url)), '8d) lưu xong → về danh sách + tải lại');
  // ---- SỬA: phải GIỮ ship/freeship/ctkm/ngày ----
  click(w, $('cbw-body').querySelector('[data-edit=CB1]')); await sleep(60);
  ok($('cbf-name').value === 'Combo lắc bốn lá' && $('cbf-price').value === '1299000' && $('cbf-tpl').value === 'Dạ chị ơi combo này đang ưu đãi', '9) sửa: nạp đúng tên/giá đồng/mẫu tin');
  type(w, $('cbf-tpl'), 'Mẫu tin mới'); calls.length = 0; click(w, $('cbw-save')); await sleep(120);
  sv = calls.filter((c) => c.body && c.body.action === 'comboSave')[0];
  ok(sv && sv.body.combo.code === 'CB1' && sv.body.combo.template === 'Mẫu tin mới', '9b) sửa gửi đúng mã CB1 + mẫu tin mới');
  ok(sv && sv.body.combo.ship === 40000 && sv.body.combo.freeship === true && sv.body.combo.ctkmCodes.join() === 'KM1' && sv.body.combo.start === '2026-12-01' && sv.body.combo.end === '2026-12-31', '9c) GIỮ NGUYÊN ship/freeship/CTKM/ngày (comboSave ghi đè cả hàng, không được làm mất)');
  ok(sv && sv.body.combo.items[1].qty === 2 && sv.body.combo.items[0].chatLieu === 'Bạc', '9d) giữ chất liệu/SL của món cũ');
  // ---- giá nhỏ: quy ước nghìn ----
  click(w, $('cbw-body').querySelector('[data-edit=CB2]')); await sleep(40);
  type(w, $('cbf-price'), '85000'); calls.length = 0; click(w, $('cbw-save')); await sleep(100);
  sv = calls.filter((c) => c.body && c.body.action === 'comboSave')[0];
  ok(sv && sv.body.combo.price === 85, '10) giá 85000đ gửi 85 (server coi <100000 là nghìn đồng)');
  click(w, $('cbw-body').querySelector('[data-edit=CB2]')); await sleep(40);
  type(w, $('cbf-price'), '85500'); calls.length = 0; click(w, $('cbw-save')); await sleep(60);
  ok(!calls.some((c) => c.body && c.body.action === 'comboSave') && /tròn nghìn/.test($('cbw-err').textContent), '10b) 85500 bị chặn, báo tròn nghìn');
  click(w, $('cbw-cancel'));
  // ---- thiếu thông tin ----
  click(w, $('cbw-new')); await sleep(30); calls.length = 0; click(w, $('cbw-save')); await sleep(40);
  ok(/tên combo/i.test($('cbw-err').textContent) && !calls.some((c) => c.body && c.body.action === 'comboSave'), '11) thiếu tên → báo, không gọi server');
  type(w, $('cbf-name'), 'X'); click(w, $('cbw-save')); await sleep(30); ok(/ít nhất 1 sản phẩm/.test($('cbw-err').textContent), '11b) thiếu SP → báo');
  // ---- ảnh tải từ máy ----
  type(w, $('cbf-find'), 'nhan bac'); click(w, $('cbw-res').querySelector('[data-add]')); type(w, $('cbf-price'), '380000');
  w.CB_IMG_WAIT = 20;   // jsdom không giải mã ảnh → dùng đường dự phòng hết hạn chờ
  const file = new w.File(['x'], 'a.png', { type: 'image/png' });
  await w.cbPickImgs([file]); await sleep(60);
  const up = calls.filter((c) => c.body && c.body.action === 'uploadTemplateImage')[0];
  ok(!!up && up.body.token === 'TOK123' && w.CB.edit.images[0] === 'https://drive.google.com/uc?export=view&id=UPLOADED12345', '12) tải ảnh từ máy → uploadTemplateImage (kèm token) → link vào combo');
  await w.cbPickImgs([new w.File(['x'], 'a.pdf', { type: 'application/pdf' })]); ok(/không phải ảnh/.test(w.CB.imgMsg), '12b) tệp không phải ảnh bị từ chối');
  // ---- chưa đăng nhập ----
  let t2 = boot({ token: false }); await sleep(300); const $2 = (i) => t2.w.document.getElementById(i);
  click(t2.w, $2('cbw-new')); await sleep(30); type(t2.w, $2('cbf-name'), 'A'); type(t2.w, $2('cbf-find'), 'nhan bac'); click(t2.w, $2('cbw-res').querySelector('[data-add]')); type(t2.w, $2('cbf-price'), '380000');
  t2.calls.length = 0; click(t2.w, $2('cbw-save')); await sleep(60);
  ok(!!$2('cbw-login') && !t2.calls.some((c) => c.body && c.body.action === 'comboSave'), '13) chưa đăng nhập → hiện khung đăng nhập, KHÔNG gọi comboSave');
  // ---- không phải admin ----
  let t3 = boot({ saveResp: { error: 'Chi admin moi duoc them/sua combo.', code: 'FORBIDDEN' } }); await sleep(300); const $3 = (i) => t3.w.document.getElementById(i);
  click(t3.w, $3('cbw-new')); await sleep(30); type(t3.w, $3('cbf-name'), 'A'); type(t3.w, $3('cbf-find'), 'nhan bac'); click(t3.w, $3('cbw-res').querySelector('[data-add]')); type(t3.w, $3('cbf-price'), '380000');
  click(t3.w, $3('cbw-save')); await sleep(80);
  ok(/admin/i.test($3('cbw-err').textContent) && t3.w.CB.edit !== null, '14) tài khoản không phải admin → báo rõ, GIỮ form để không mất công nhập');
  console.log(bad ? ('\n' + bad + ' FAIL') : '\nALL VIETTAT-COMBO TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
