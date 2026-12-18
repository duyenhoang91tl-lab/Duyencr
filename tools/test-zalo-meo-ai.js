#!/usr/bin/env node
// Test (jsdom): Mèo AI của ZALO AI — extension-zalo/zalo-meo-ai.js gọi GAS trực tiếp (không service worker). Chạy: node tools/test-zalo-meo-ai.js (cần jsdom)
const fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const MENH = read('extension-zalo/ai-menh-tinh.js'), MEO = read('extension-zalo/zalo-meo-ai.js');
const tick = async (n) => { for (let i = 0; i < (n || 5); i++) await new Promise((r) => setTimeout(r, 0)); };
const GAS = 'https://script.google.com/macros/s/AKX/exec';

function boot(route, store) {
  const dom = new JSDOM('<!doctype html><body><input id="zai-phone-input" value=""></body>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://chat.zalo.me/' });
  const w = dom.window, calls = [], stored = [], copied = [], data = Object.assign({ ome_gas_url: GAS, ome_current_cs: 'Hà' }, store || {});
  w.chrome = { runtime: { lastError: null }, storage: { local: { get: (k, cb) => { const o = {}; (Array.isArray(k) ? k : Object.keys(k)).forEach((x) => { if (x in data) o[x] = data[x]; else if (!Array.isArray(k)) o[x] = k[x]; }); cb(o); }, set: (o) => stored.push(o) } } };
  w.fetch = async (url, opt) => { if (!/action=getKnowledge/.test(url)) calls.push({ url, opt }); const r = route(url, opt); if (r instanceof Error) throw r; return { json: async () => r }; };
  Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: (t) => { copied.push(t); return Promise.resolve(); } } });
  w.eval(MENH); w.eval(MEO);
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const type = async (q) => { const i = $('#pk-meo input'); i.value = q; i.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await tick(); };
  return { w, calls, stored, copied, data, $, $$, type, logText: () => $('.pk-meo-log').textContent, last: () => $$('.pk-meo-m.b').pop().textContent };
}
(async () => {
  // 1. khung + mệnh (tại chỗ)
  {
    const t = boot(() => ({})); const { $, $$, type, logText, calls, copied } = t;
    ok(!!$('#pk-meo-fab') && $$('.pk-meo-modes button').length === 7, 'có nút mèo + 7 chế độ');
    $('#pk-meo-fab').click(); $('[data-mode="menh"]').click(); await type('15/03/1990');
    ok(/Mệnh Thổ – Lộ Bàng Thổ/.test(logText()) && /Canh Ngọ/.test(logText()) && calls.length === 0, 'Zalo: 15/03/1990 → Lộ Bàng Thổ, tính tại chỗ (không gọi mạng)');
    $('[data-copy]').click(); await tick(); ok(/Lộ Bàng Thổ/.test(copied[0]) && /màu tương sinh[^.]*đỏ, hồng, tím/i.test(copied[0]) && !/nên tránh/i.test(copied[0]), 'Copy câu gửi khách đúng (hợp + sinh, từ 17/12 không còn dòng tránh)');

    // 💎 Gợi ý đá ngọc theo mệnh (Duyên 2026-12-17): hiện trong thẻ + nút Copy RIÊNG (không lẫn câu mệnh)
    ok(/Gợi ý đá ngọc/.test(logText()) && /Thạch anh dâu hồng, Ruby, Đá đào hoa, Garnet/.test(logText()), 'Mệnh Thổ: thẻ hiện gợi ý đá ngọc (tương sinh = đá hành Hỏa)');
    ok($$('[data-copy2]').length === 1 && /Copy gợi ý đá ngọc/.test($('[data-copy2]').textContent), 'có nút "💎 Copy gợi ý đá ngọc" RIÊNG');
    copied.length = 0; $('[data-copy2]').click(); await tick();
    ok(copied.length === 1 && /^Với mệnh của chị thì em khuyên mình nên lựa chọn màu đá tương sinh cho mình là: Thạch anh dâu hồng, Ruby, Đá đào hoa, Garnet hoặc chị đeo màu đá tương hợp: Citrine, Tourmaline vàng, Thạch anh khói, Thạch anh tóc vàng\./.test(copied[0]) && /Ngọc bên em có: Ngọc lam thủy, ngọc cẩm thạch, ngọc bích ạ/.test(copied[0]) && !/Lộ Bàng Thổ/.test(copied[0]) && !/tỳ hưu/.test(copied[0]), 'Copy gợi ý đá ngọc: đúng câu mẫu Duyên, KHÔNG lẫn câu mệnh/lưu ý tỳ hưu');
    ok(/Đã copy/.test($('[data-copy2]').textContent), 'nút đá ngọc đổi thành "✓ Đã copy"');

    // 💎 Hỏi Ý NGHĨA đá/ngọc ở MỌI chế độ: tra bảng tại chỗ, không gọi mạng
    {
      const n0 = calls.length;
      await type('ý nghĩa thạch anh tóc vàng là gì'); const b = t.last();
      ok(/Thạch anh tóc vàng \(đá hợp mệnh Thổ\)/.test(b) && /thăng tiến trong công việc/.test(b) && calls.length === n0, 'hỏi ý nghĩa thạch anh tóc vàng → trả lời từ bảng, không gọi mạng');
      await type('ý nghĩa tourmaline xanh'); const b2 = t.last();
      copied.length = 0; $$('[data-copy]').pop().click(); await tick();
      ok(/tỳ hưu, hồ ly/.test(b2) && copied.length === 1 && !/tỳ hưu|hồ ly/.test(copied[0]) && /Tourmaline xanh/.test(copied[0]), 'tourmaline: sale thấy lưu ý tỳ hưu/hồ ly, bản COPY gửi khách không có');
      await type('ngọc bích có tác dụng gì'); ok(/Ngọc bích \(ngọc không kén mệnh\)/.test(t.last()), 'ngọc bích: ghi rõ không kén mệnh');
      await type('ý nghĩa hắc nguyệt quang'); ok(/mệnh nào cũng đeo được/.test(t.last()) && !/đá hợp mệnh/.test(t.last()), 'hắc nguyệt quang: mệnh nào cũng đeo được, không bịa ý nghĩa');
    }
    await type('04/02/2000'); ok(/Kỷ Mão/.test(logText()), '04/02/2000 → Kỷ Mão (âm lịch)');
    $('.pk-meo-x').click(); ok(!$('#pk-meo').classList.contains('on'), 'đóng khung');
    $('#pk-meo-fab').dispatchEvent(new t.w.MouseEvent('pointerdown', { clientX: 10, clientY: 10, bubbles: true })); $('#pk-meo-fab').dispatchEvent(new t.w.MouseEvent('pointermove', { clientX: 90, clientY: 60, bubbles: true })); $('#pk-meo-fab').dispatchEvent(new t.w.MouseEvent('pointerup', { clientX: 90, clientY: 60, bubbles: true }));
    ok(t.stored.some((o) => o.zaiMeoPos) && !t.stored.some((o) => o.pkMeoPos), 'kéo nút lưu vào khoá zaiMeoPos (không đụng pkMeoPos)');
  }
  // 2. 💰 giá (POST priceQa + token)
  {
    const route = (u, o) => { const b = o && o.body ? JSON.parse(o.body) : {}; return b.q === 'nhẫn bạc' ? { ok: true, found: true, text: 'Nhẫn bạc: 500k', provider: 'Gemini' } : b.q === 'xyz' ? { ok: true, found: false, suggestions: ['A', 'B'] } : b.q === 'cũ' ? { ok: false, error: 'unknown action priceQa' } : b.q === 'mạng' ? new Error('net') : { ok: true, found: false }; };
    const t = boot(route, { ome_user_auth: { token: 'USERTK' }, ome_admin_auth: { token: 'ADMINTK' } }); const { $, $$, type, logText, calls, copied } = t; $('#pk-meo-fab').click();
    const posts = () => calls.filter((x) => x.opt && x.opt.method === 'POST');   // bảng giá (GET priceCatalogFlat) không về → hỏi AI bằng POST priceQa
    await type('nhẫn bạc'); const c = posts()[0], b = JSON.parse(c.opt.body);
    ok(/action=priceCatalogFlat/.test(calls[0].url) && !calls[0].opt.method, 'thử tải bảng giá trước (GET priceCatalogFlat), không được → hỏi AI');
    ok(c.url === GAS && c.opt.method === 'POST' && b.action === 'priceQa' && b.q === 'nhẫn bạc' && b.token === 'USERTK', 'POST priceQa tới ome_gas_url, kèm token phiên CRM (ome_user_auth ưu tiên)');
    ok(/Nhẫn bạc: 500k/.test(logText()) && /AI: Gemini/.test(logText()), 'hiện giá + nhà AI');
    $('[data-copy]').click(); await tick(); ok(copied.pop() === 'Nhẫn bạc: 500k', 'Copy giá');
    await type('xyz'); ok($$('[data-chip]').length === 2, 'không thấy → chip gợi ý'); $$('[data-chip]')[1].click(); await tick(); ok(JSON.parse(posts()[posts().length - 1].opt.body).q === 'B', 'bấm chip hỏi lại "B"');
    await type('cũ'); ok(/chờ deploy xong/.test(t.last()), 'GAS cũ chưa có priceQa → nhắc chờ deploy');
    await type('mạng'); ok(/Không gọi được GAS: net/.test(t.last()), 'mất mạng → ⚠ Không gọi được GAS');
    await type('sinh năm 1990'); ok(/Lộ Bàng Thổ/.test(t.last()), 'ở tab Giá: "sinh năm 1990" tự ra mệnh');
  }
  // 2a. 💰 giá — tra bảng giá y như ô chọn sản phẩm khi Tạo đơn CRM (GET priceCatalogFlat, không dùng AI)
  {
    const ITEMS = [{ t: 'Nhẫn bạc trơn', m: '', n: 'Nhẫn', c: 'Bạc 925', s: 'Size 12', p: 500, sp: 0, r: 0 }, { t: 'Vòng tay thạch anh', m: '', n: 'Vòng', c: '1. Aqua 2. Citrin: vàng, cam', s: '', p: 1200, sp: 1500, r: 1800 }];
    const t = boot((u) => /action=priceCatalogFlat/.test(u) ? { ok: true, count: 2, items: ITEMS } : { ok: true, found: false }); const { $, $$, type, logText, calls, copied } = t; $('#pk-meo-fab').click();
    await type('nhan bac');
    ok(calls.length === 1 && calls[0].url === GAS + '?action=priceCatalogFlat' && !calls[0].opt.method, 'GET priceCatalogFlat tới ome_gas_url, KHÔNG gọi AI (POST)');
    ok(/Nhẫn bạc trơn/.test(logText()) && /Bạc 925/.test(logText()) && /Size 12/.test(logText()) && /500\.000đ/.test(logText()), 'gõ không dấu vẫn ra; giá nghìn ×1000');
    await type('vong thach anh'); ok(calls.length === 1, 'bảng giá chỉ tải 1 lần');
    ok(/3 chất liệu để chọn/.test(logText()) && /Saphia\s*1\.500\.000đ/.test(logText()) && /Ruby\s*1\.800\.000đ/.test(logText()), 'nhiều chất liệu → đếm lựa chọn; có giá đá Saphia/Ruby');
    await type('nhẫn vàng'); ok(/Không có sản phẩm khớp/.test(t.last()), 'mọi từ gõ phải có trong dòng — không khớp thì báo');
    $$('[data-copy]').pop(); await type('nhan bac'); $$('[data-copy]').pop().click(); await tick(); ok(copied.pop() === 'Nhẫn bạc trơn · Bạc 925 · Size 12: 500.000đ', 'Copy đúng dòng giá');
  }
  {
    const t = boot((u) => /action=priceCatalogFlat/.test(u) ? { ok: false, error: 'chưa có sheet giá' } : { ok: true, found: true, text: 'Nhẫn bạc: 500k', provider: 'Gemini' }); t.$('#pk-meo-fab').click();
    await t.type('nhẫn bạc'); ok(/Nhẫn bạc: 500k/.test(t.last()) && /AI: Gemini/.test(t.last()), 'GAS lỗi bảng giá → quay về hỏi AI (priceQa) như cũ');
    const n = boot(() => ({}), { ome_gas_url: '' }); n.$('#pk-meo-fab').click(); await n.type('nhẫn bạc'); ok(/Nhấn ⚙/.test(n.last()) && n.calls.length === 0, 'chưa có link GAS → báo \"Nhấn ⚙\", không gọi mạng');
  }
  // 2b. 🛍️ Thông tin SP — GET spInfo / spInfoImage trực tiếp (không token, không AI)
  {
    const ITEMS = [{ row: 5, group: 'NHÓM', name: 'Nhẫn Kim Cát 2027', priceK: 5350, priceText: '', mean: 'Vàng 10K.', ask: 'Chị muốn?', msg: 'Nhẫn Kim Cát…', hid: '' }, { row: 6, group: '', name: 'Tỳ hưu', priceK: 0, priceText: '6.150.000', mean: '', ask: '', msg: '', hid: '' }];
    const t = boot((u) => /action=spInfoImage/.test(u) ? (/row=6/.test(u) ? { ok: false, code: 'NOIMG', n: 0 } : { ok: true, n: 1, base64: Buffer.from('IMG').toString('base64'), mimeType: 'image/png' }) : /action=spInfo/.test(u) ? { ok: true, items: ITEMS } : { ok: false });
    const { $, $$, type, calls, copied, logText } = t; $('#pk-meo-fab').click(); t.w.PkMeo.setMode('sp'); await tick();
    await type('kim cat'); await tick(80);
    ok(calls[0].url === GAS + '?action=spInfo' && !calls[0].opt.method && !/token=/.test(calls[0].url), 'GET spInfo tới ome_gas_url, không token, không POST');
    ok(/Nhẫn Kim Cát 2027/.test(logText()) && /5\.350\.000đ/.test(logText()) && /Ý nghĩa nên nói/.test(logText()) && /Tin nhắn mẫu/.test(logText()), 'thẻ: tên + giá + ý nghĩa + tin nhắn mẫu');
    ok(calls.some((c) => /action=spInfoImage&row=5&k=0&w=400/.test(c.url)) && /data:image\/png;base64,/.test($$('.pk-meo-m.b').pop().innerHTML), 'xin ảnh qua spInfoImage và hiện ảnh');
    $$('[data-spcopy]')[2].click(); await tick(); ok(copied.pop() === 'Nhẫn Kim Cát…', 'Copy tin nhắn mẫu đúng nội dung');
    await type('ty huu'); await tick(80); ok(/6\.150\.000/.test(logText()) && !$$('.pk-meo-m.b').pop().querySelector('img'), 'dòng không ảnh (NOIMG) → không hiện khung ảnh');
    ok(calls.filter((c) => /action=spInfo$/.test(c.url)).length === 1, 'bảng thông tin chỉ tải 1 lần');
  }
  // 3. token: admin / hết hạn / không có
  {
    const mk = (store) => { const t = boot(() => ({ ok: true, found: true, text: 'x' }), store); t.$('#pk-meo-fab').click(); t.posts = () => t.calls.filter((x) => x.opt && x.opt.method === 'POST'); return t; };
    let t = mk({ ome_admin_auth: { token: 'ADM' } }); await t.type('a'); ok(JSON.parse(t.posts()[0].opt.body).token === 'ADM', 'không có phiên user → dùng token admin');
    t = mk({ ome_user_auth: { token: 'OLD', expiresAt: Date.now() - 1000 }, ome_admin_auth: { token: 'ADM' } }); await t.type('a'); ok(JSON.parse(t.posts()[0].opt.body).token === 'ADM', 'token user hết hạn → bỏ qua, dùng admin');
    t = mk({}); await t.type('a'); ok(!('token' in JSON.parse(t.posts()[0].opt.body)), 'không đăng nhập → không gửi token (backend dùng key chung)');
  }
  // 4. 📦 tồn kho
  {
    const t = boot((u) => /action=tonKhoAsk/.test(u) ? (/q=l%E1%BB%97i/.test(u) ? { ok: false, error: 'GAS 500' } : { ok: true, text: 'Còn 7 chiếc' }) : {});
    const { $, type, logText, calls } = t; $('#pk-meo-fab').click(); $('[data-mode="stock"]').click(); await type('nhẫn bạc');
    ok(calls[0].url === GAS + '?action=tonKhoAsk&force=1&q=' + encodeURIComponent('nhẫn bạc') && !calls[0].opt.method, 'GET tonKhoAsk&force=1&q= đúng như CRM');
    ok(/Còn 7 chiếc/.test(logText()), 'hiện tồn kho'); await type('1990'); ok(/q=1990/.test(calls[1].url), 'mã toàn số ở 📦 vẫn hỏi kho'); await type('lỗi'); ok(/Không tra được: GAS 500/.test(t.last()), 'lỗi → ⚠');
  }
  // 5. 👤 khách đang mở (SĐT từ #zai-phone-input)
  {
    const care = { name: 'Lan', status: 'Đang chăm', cs: 'Hà', birthday: '1990-03-15', schedHen: '2026-12-13', note: 'thích bạc' };
    const orders = [{ date: '01/10/2026', product: 'CŨ', revenue: 100000 }, { date: '15/11/2026', product: 'MỚI', revenue: 200000 }, { date: '2026-11-01', product: 'GIỮA', revenue: 300000 }];
    const t = boot((u) => /phone=0900000009/.test(u) ? { error: 'Sheet lỗi' } : /phone=0900000008/.test(u) ? { care: null, orders: [] } : { care, orders });
    const { $, $$, w, type, logText, calls } = t; $('#pk-meo-fab').click(); $('[data-mode="customer"]').click();
    $('[data-send]').click(); await tick(); ok(calls.length === 0 && /Chưa có khách đang mở/.test(logText()), 'chưa có SĐT → hướng dẫn');
    w.document.getElementById('zai-phone-input').value = '0912 345 678'; $('[data-send]').click(); await tick();
    ok(/action=lookup&phone=0912345678&_ts=\d+/.test(calls[0].url), 'ô trống → lấy SĐT từ #zai-phone-input của panel Zalo');
    const L = logText(); ok(/Lan · 0912345678/.test(L) && /Mệnh: Thổ – Lộ Bàng Thổ/.test(L) && /3 đơn/.test(L), 'hiện hồ sơ + mệnh theo ngày sinh + 3 đơn');
    const i1 = L.indexOf('MỚI'), i2 = L.indexOf('GIỮA'), i3 = L.indexOf('CŨ'); ok(i1 > 0 && i1 < i2 && i2 < i3, 'đơn xếp MỚI → CŨ (cả dạng dd/mm/yyyy lẫn yyyy-mm-dd)');
    await type('0900000009'); ok(/⚠ Không tra được: Sheet lỗi/.test(t.last()), 'GAS trả error → ⚠'); await type('0900000008'); ok(/Chưa có khách 0900000008 trong CRM/.test(t.last()), 'khách chưa có → nói rõ');
  }
  // 6. ⏰ nhắc hẹn (CS từ storage)
  {
    const t = boot((u) => /action=reminders/.test(u) ? { reminders: [{ phone: '0911111111', schedHenNote: 'gọi lại' }] } : /action=lookup/.test(u) ? { care: { name: 'Mai' }, orders: [] } : {});
    const { $, $$, type, logText, calls } = t; $('#pk-meo-fab').click(); $('[data-mode="rem"]').click(); $('[data-send]').click(); await tick();
    ok(/action=reminders&cs=H%C3%A0/.test(calls[0].url), 'gọi reminders kèm CS lấy từ storage (ome_current_cs = Hà)');
    ok(/1 khách cần nhắc hẹn/.test(logText()) && $$('[data-chip]').length === 1, 'liệt kê 1 khách'); $$('[data-chip]')[0].click(); await tick(); ok(/action=lookup&phone=0911111111/.test(calls[calls.length - 1].url) && /Mai/.test(logText()), 'bấm SĐT → mở hồ sơ ngay trong khung');
    t.data.ome_current_cs = ''; $('[data-send]').click(); await tick(); ok(!/cs=/.test(calls[calls.length - 1].url), 'chưa chọn CS → không gửi tham số cs');
  }
  // 7. chưa có link GAS
  {
    const t = boot(() => ({}), { ome_gas_url: '' }); const { $, type } = t; $('#pk-meo-fab').click(); await type('nhẫn'); ok(/Chưa cài đặt URL GAS/.test(t.last()), 'chưa có ome_gas_url → báo "Nhấn ⚙"'); ok(t.calls.length === 0, 'không gọi mạng khi chưa có link');
    for (const [m, q, name] of [['stock', 'nhẫn', '📦 tồn kho'], ['customer', '0912345678', '👤 khách'], ['rem', '', '⏰ nhắc hẹn']]) { $('[data-mode="' + m + '"]').click(); if (q) await type(q); else { $('[data-send]').click(); await tick(); } ok(/Chưa cài đặt URL GAS/.test(t.last()), name + ': chưa có link GAS → báo "Nhấn ⚙"'); }
    ok(t.calls.length === 0, 'cả 4 chế độ gọi GAS đều KHÔNG gọi mạng khi chưa có link');
    $('[data-mode="menh"]').click(); await type('1990'); ok(/Lộ Bàng Thổ/.test(t.last()), 'tính mệnh vẫn chạy được dù chưa có link GAS');
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log('FAIL ngoại lệ:', e && e.message); process.exit(1); });
