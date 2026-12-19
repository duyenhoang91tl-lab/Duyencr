#!/usr/bin/env node
// Test (jsdom): Mèo AI của Pancake AI — extension-pancake/pancake-meo-ai.js. Chạy: node tools/test-pk-meo-ai.js (cần: npm i --no-save jsdom)
const fs = require('fs'), path = require('path'), assert = require('assert');
const { JSDOM } = require('jsdom');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const MENH = read('extension-pancake/ai-menh-tinh.js'), MEO = read('extension-pancake/pancake-meo-ai.js');
const tick = async (n) => { for (let i = 0; i < (n || 4); i++) await new Promise((r) => setTimeout(r, 0)); };

function boot(handler) {
  const dom = new JSDOM('<!doctype html><body><div id="page"></div></body>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://pancake.vn/' });
  const w = dom.window, sent = [], stored = [], copied = [];
  w.chrome = { runtime: { lastError: null, sendMessage: (msg, cb) => { if (msg.type !== 'GET_KNOWLEDGE') sent.push(msg); Promise.resolve(handler ? handler(msg) : null).then((r) => cb && cb(r)); } },
    storage: { local: { get: (d, cb) => cb && cb(d), set: (o) => stored.push(o) } } };
  Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: (t) => { copied.push(t); return Promise.resolve(); } } });
  w.eval(MENH); w.eval(MEO);
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const type = async (q) => { const i = $('#pk-meo input'); i.value = q; i.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await tick(); };
  const logText = () => $('.pk-meo-log').textContent;
  return { w, sent, stored, copied, $, $$, type, logText };
}

// ── 1. khung + mở/đóng ──
{
  const t = boot(); const { $, $$, w } = t;
  ok(!!$('#pk-meo-fab') && !!$('#pk-meo') && !$('#pk-meo').classList.contains('on'), 'có nút mèo nổi + khung đang ĐÓNG');
  ok($('#pk-meo-fab svg.pk-meo-cat') && $('#pk-meo .pk-meo-h svg'), 'icon mèo ở nút nổi + tiêu đề');
  ok($$('.pk-meo-modes button').map((b) => b.textContent).join('|') === '👤 Khách đang mở|⏰ Nhắc hẹn hôm nay|💰 Giá sản phẩm|🛍️ Thông tin SP|📦 Tồn kho|🔮 Tính mệnh|💎 Đá / Mệnh', 'thanh chế độ: Khách + Nhắc hẹn + Giá + Thông tin SP + Tồn kho + Tính mệnh + Đá / Mệnh');
  $('#pk-meo-fab').click(); ok($('#pk-meo').classList.contains('on'), 'bấm nút mèo → MỞ khung');
  ok(/GIÁ/.test($('.pk-meo-hint').textContent), 'chế độ mặc định = Giá, có dòng hướng dẫn');
  $('.pk-meo-x').click(); ok(!$('#pk-meo').classList.contains('on'), 'bấm × → ĐÓNG');
  $('#pk-meo-fab').click(); $('#pk-meo input').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); ok(!$('#pk-meo').classList.contains('on'), 'Esc → ĐÓNG');
  w.eval(MEO); ok(w.document.querySelectorAll('#pk-meo-fab').length === 1, 'nạp lại file KHÔNG tạo thêm nút (chống nạp đôi)');
  let leaked = false; w.document.addEventListener('keydown', () => { leaked = true; });
  $('#pk-meo input').dispatchEvent(new w.KeyboardEvent('keydown', { key: 'a', bubbles: true })); ok(!leaked, 'phím gõ trong ô nhập KHÔNG lọt ra phím tắt của trang');
}
// ── 2. 🔮 Tính mệnh ──
(async () => {
  {
    const t = boot(); const { $, $$, type, logText, copied, sent } = t;
    $('#pk-meo-fab').click(); $('[data-mode="menh"]').click();
    ok(/NĂM SINH hoặc NGÀY THÁNG NĂM SINH/.test($('.pk-meo-hint').textContent), 'chế độ 🔮 có hướng dẫn năm/ngày sinh');
    await type('1990');
    const L = logText();
    ok(/Mệnh Thổ – Lộ Bàng Thổ/.test(L) && /Canh Ngọ/.test(L), '1990 → "Mệnh Thổ – Lộ Bàng Thổ", Canh Ngọ');
    ok(/Tương sinh:\s*Đỏ\s*Hồng\s*Tím/.test(L) && /Tương hợp:\s*Vàng\s*Nâu/.test(L) && /Tương khắc \(nên tránh\):\s*Xanh lá cây/.test(L), 'màu theo BẢNG MÀU TEAM: sinh Đỏ/Hồng/Tím · hợp Vàng/Nâu · tránh Xanh lá cây');
    ok($$('.pk-meo-sw i').length === 6 && /rgb\(220, 38, 38\)|#dc2626/i.test($$('.pk-meo-sw i')[0].style.background), 'có chấm màu cho từng màu (6 chấm, Đỏ = #dc2626)');
    ok(/Chỉ có năm sinh/.test(L), 'chỉ có năm → nhắc cần ngày sinh nếu sinh tháng 1–2');
    ok(sent.length === 0, 'tính mệnh chạy TẠI CHỖ, không gửi gì cho background');
    $('[data-copy]').click(); await tick();
    ok(copied.length === 1 && /Lộ Bàng Thổ/.test(copied[0]) && /màu tương sinh[^.]*đỏ, hồng, tím/i.test(copied[0]) && /tương hợp[^.]*vàng, nâu/i.test(copied[0]) && !/nên tránh/i.test(copied[0]), 'Copy câu gửi khách: nạp âm + màu tương hợp/sinh theo bảng team (từ 17/12 KHÔNG còn dòng nên tránh)');
    ok(!/xám|ghi|bạc/.test(copied[0]), 'câu gửi khách KHÔNG lẫn màu mặc định của js/79 (xám/ghi/bạc) — khớp thẻ hiển thị');
    ok(/Đã copy/.test($('[data-copy]').textContent), 'nút đổi thành "✓ Đã copy"');

    // 💎 Gợi ý đá ngọc theo mệnh (Duyên 2026-12-17): hiện trong thẻ + nút Copy RIÊNG (không lẫn câu mệnh)
    ok(/Gợi ý đá ngọc/.test(logText()) && /Thạch anh dâu hồng, Ruby, Đá đào hoa, Garnet/.test(logText()), 'Mệnh Thổ: thẻ hiện gợi ý đá ngọc (tương sinh = đá hành Hỏa)');
    ok($$('[data-copy2]').length === 1 && /Copy gợi ý đá ngọc/.test($('[data-copy2]').textContent), 'có nút "💎 Copy gợi ý đá ngọc" RIÊNG');
    copied.length = 0; $('[data-copy2]').click(); await tick();
    ok(copied.length === 1 && /^Với mệnh của chị thì em khuyên mình nên lựa chọn màu đá tương sinh cho mình là: Thạch anh dâu hồng, Ruby, Đá đào hoa, Garnet hoặc chị đeo màu đá tương hợp: Citrine, Tourmaline vàng, Thạch anh khói, Thạch anh tóc vàng\./.test(copied[0]) && /Ngọc bên em có: Ngọc lam thủy, ngọc cẩm thạch, ngọc bích ạ/.test(copied[0]) && !/Lộ Bàng Thổ/.test(copied[0]) && !/tỳ hưu/.test(copied[0]), 'Copy gợi ý đá ngọc: đúng câu mẫu Duyên, KHÔNG lẫn câu mệnh/lưu ý tỳ hưu');
    ok(/Đã copy/.test($('[data-copy2]').textContent), 'nút đá ngọc đổi thành "✓ Đã copy"');

    // 💎 Hỏi Ý NGHĨA đá/ngọc ở MỌI chế độ: tra bảng tại chỗ, không gọi mạng
    {
      const n0 = sent.length;
      await type('ý nghĩa thạch anh tóc vàng là gì'); const b = $$('.pk-meo-m.b').pop().textContent;
      ok(/Thạch anh tóc vàng \(đá hợp mệnh Thổ\)/.test(b) && /thăng tiến trong công việc/.test(b) && sent.length === n0, 'hỏi ý nghĩa thạch anh tóc vàng → trả lời từ bảng, không gọi mạng');
      await type('ý nghĩa tourmaline xanh'); const b2 = $$('.pk-meo-m.b').pop().textContent;
      copied.length = 0; $$('[data-copy]').pop().click(); await tick();
      ok(/tỳ hưu, hồ ly/.test(b2) && copied.length === 1 && !/tỳ hưu|hồ ly/.test(copied[0]) && /Tourmaline xanh/.test(copied[0]), 'tourmaline: sale thấy lưu ý tỳ hưu/hồ ly, bản COPY gửi khách không có');
      await type('ngọc bích có tác dụng gì'); ok(/Ngọc bích \(ngọc không kén mệnh\)/.test($$('.pk-meo-m.b').pop().textContent), 'ngọc bích: ghi rõ không kén mệnh');
      await type('ý nghĩa hắc nguyệt quang'); ok(/mệnh nào cũng đeo được/.test($$('.pk-meo-m.b').pop().textContent) && !/đá hợp mệnh/.test($$('.pk-meo-m.b').pop().textContent), 'hắc nguyệt quang: mệnh nào cũng đeo được, không bịa ý nghĩa');
    }
    await type('04/02/2000'); ok(/Kỷ Mão/.test(logText()) && /trước Tết/.test(logText()) && /Đã tính theo ngày sinh/.test(logText()), '04/02/2000 → Kỷ Mão, nói rõ trước Tết (âm lịch)');
    await type('05/02/2000'); ok(/Canh Thìn/.test($$('.pk-meo-m.b').pop().textContent), '05/02/2000 → Canh Thìn');
    await type('khách sinh ngày 15/03/1985 nhé'); ok(/Hải Trung Kim/.test($$('.pk-meo-m.b').pop().textContent), 'câu có chữ xung quanh: 15/03/1985 → Hải Trung Kim');
    await type('1850'); ok(/Chưa nhận ra năm sinh|1900–2100/.test($$('.pk-meo-m.b').pop().textContent), '1850 → báo lỗi, không tính');
    await type('xin chào'); ok(/Chưa nhận ra năm sinh/.test($$('.pk-meo-m.b').pop().textContent), 'câu không có năm sinh → hướng dẫn gõ');
    $('[data-sug="1990"]').click(); await tick(); ok($$('.pk-meo-m.u').pop().textContent === '1990', 'bấm gợi ý "1990" = hỏi luôn');
  }
  // ── 3. 💰 Giá ──
  {
    const t = boot((m) => m.type === 'PRICE_CATALOG' ? { ok: false, error: 'GAS chưa trả bảng giá' }   // bảng giá chưa tải được → Mèo hỏi AI (priceQa) như bản cũ
      : m.payload.q === 'nhẫn bạc'
      ? { ok: true, data: { found: true, text: 'Nhẫn bạc trơn: 500.000đ', provider: 'Gemini' } }
      : m.payload.q === 'xyz' ? { ok: true, data: { found: false, suggestions: ['Nhẫn bạc A', 'Nhẫn bạc B'] } }
      : m.payload.q === 'lỗi' ? { ok: false, error: 'GAS không phản hồi' }
      : m.payload.q === 'aierr' ? { ok: true, data: { found: true, text: 'Danh sách giá gốc', provider: '', aiError: 'x' } }
      : m.payload.q === 'mất' ? null : { ok: true, data: { found: false, suggestions: [] } });
    const { $, $$, type, logText, copied, sent } = t;
    $('#pk-meo-fab').click();
    await type('nhẫn bạc');
    ok(sent.length === 2 && sent[0].type === 'PRICE_CATALOG' && sent[1].type === 'ASK_PRICE' && sent[1].payload.q === 'nhẫn bạc', 'thử tải bảng giá trước; không được → gửi ASK_PRICE {q}');
    ok(/Nhẫn bạc trơn: 500\.000đ/.test(logText()) && /AI: Gemini/.test(logText()) && /bảng giá DANH_MUC/.test(logText()), 'hiện giá + nguồn + nhà AI');
    $('[data-copy]').click(); await tick(); ok(copied.pop() === 'Nhẫn bạc trơn: 500.000đ', 'Copy đúng nội dung giá');
    await type('xyz'); ok(/Chưa tìm thấy sản phẩm/.test(logText()) && $$('[data-chip]').length === 2, 'không thấy → gợi ý 2 chip tên sản phẩm');
    $$('[data-chip]')[1].click(); await tick(); ok(sent[sent.length - 1].payload.q === 'Nhẫn bạc B', 'bấm chip → hỏi lại đúng tên gợi ý');
    await type('lỗi'); ok(/⚠ GAS không phản hồi/.test($$('.pk-meo-m.b').pop().textContent), 'lỗi từ background → hiện ⚠ + lý do');
    await type('mất'); ok(/Không gọi được extension/.test($$('.pk-meo-m.b').pop().textContent), 'mất kết nối extension (null) → báo tải lại trang, không treo');
    await type('aierr'); ok(/Lỗi API — hiện danh sách giá gốc/.test($$('.pk-meo-m.b').pop().textContent), 'AI lỗi nhưng có giá gốc → có cảnh báo');
    const n = sent.length;
    await type('sinh năm 1990'); ok(sent.length === n && /Lộ Bàng Thổ/.test($$('.pk-meo-m.b').pop().textContent), 'ở chế độ Giá: "sinh năm 1990" tự tra MỆNH (không hỏi giá)');
    await type('15/03/1990'); ok(sent.length === n && /Mệnh Thổ/.test($$('.pk-meo-m.b').pop().textContent), 'ở chế độ Giá: gõ riêng ngày sinh → tự tra mệnh');
    await type('giá nhẫn bạc 2020'); ok(sent.length === n + 2 && sent[sent.length - 1].payload.q === 'giá nhẫn bạc 2020', '"giá nhẫn bạc 2020" vẫn đi HỎI GIÁ (không nhầm năm sinh)');
    await type('<img src=x onerror=alert(1)>'); ok(!t.w.document.querySelector('.pk-meo-log img') && /<img/.test($$('.pk-meo-m.u').pop().textContent), 'chữ khách gõ được escape, không chèn thẻ HTML (XSS)');
  }
  // ── 3a. 💰 Giá — tra bảng giá y như ô chọn sản phẩm khi Tạo đơn CRM ──
  {
    const ITEMS = [
      { t: 'Nhẫn bạc trơn', m: '', n: 'Nhẫn', c: 'Bạc 925', s: 'Size 12', p: 500, sp: 0, r: 0 },
      { t: 'Vòng tay thạch anh', m: '', n: 'Vòng', c: '1. Aqua xanh biển 2. Citrin: vàng mỡ gà, cam 3. Thạch anh hồng', s: '', p: 1200, sp: 1500, r: 1800 },
      { t: 'Mặt dây đá', m: '', n: 'Mặt', c: 'Đá', s: '', p: 120000, sp: 0, r: 0 },
      { t: 'Nhẫn chưa niêm yết', m: '', n: 'Nhẫn', c: '', s: '', p: 0, sp: 0, r: 0 },
      { t: '<b>x</b> độc', m: '', n: '', c: '', s: '', p: 10, sp: 0, r: 0 }
    ].concat(Array.from({ length: 15 }, (_, i) => ({ t: 'Lắc tay ' + i, m: '', n: 'Lắc', c: '', s: '', p: 100 + i, sp: 0, r: 0 })));
    const t = boot((m) => m.type === 'PRICE_CATALOG' ? { ok: true, data: { items: JSON.parse(JSON.stringify(ITEMS)) } } : null);
    const { $, $$, type, logText, copied, sent } = t; $('#pk-meo-fab').click();
    const rows = () => $$('.pk-meo-m.b').pop().querySelectorAll('.pk-meo-pr').length;   // số dòng của câu trả lời CUỐI (nhật ký giữ các câu cũ)
    ok(/y như ô chọn sản phẩm khi Tạo đơn/.test($('.pk-meo-hint').textContent), 'hướng dẫn nói rõ tra y như Tạo đơn CRM');
    await type('nhan bac tron');
    ok(sent.length === 1 && sent[0].type === 'PRICE_CATALOG', 'tải bảng giá (PRICE_CATALOG), KHÔNG gọi AI');
    ok(/Nhẫn bạc trơn/.test(logText()) && /Bạc 925/.test(logText()) && /Size 12/.test(logText()) && /500\.000đ/.test(logText()), 'gõ KHÔNG DẤU vẫn ra; giá nghìn ×1000 = 500.000đ; có chất liệu + size');
    ok(rows() === 1, 'một dòng khớp = một dòng kết quả');
    await type('vong tay thach anh');
    ok(sent.length === 1, 'bảng giá chỉ tải 1 lần (hỏi tiếp dùng bản đã nhớ)');
    ok(/4 chất liệu để chọn/.test(logText()) && !/1\. Aqua/.test(logText()), 'ô chất liệu nhiều lựa chọn → \"4 chất liệu để chọn\" (không đổ cả cụm)');
    ok(/Saphia\s*1\.500\.000đ/.test(logText()) && /Ruby\s*1\.800\.000đ/.test(logText()) && /1\.200\.000đ/.test(logText()), 'có giá đá Saphia / Ruby + giá mặc định');
    await type('mặt dây'); ok(/120\.000đ/.test(logText()), 'giá ≥ 100000 coi là đồng đầy đủ (không nhân 1000)');
    await type('nhẫn chưa'); ok(/chưa có giá/.test(logText()), 'giá 0 → \"chưa có giá\"');
    await type('nhẫn vàng'); ok(/Không có sản phẩm khớp/.test(logText()) && rows() === 0, 'MỌI từ gõ phải có trong dòng: \"nhẫn vàng\" không khớp gì');
    await type('lắc tay'); ok(rows() === 12 && /12 dòng đầu/.test(logText()), 'tối đa 12 dòng như Tạo đơn + nhắc gõ thêm chữ để lọc');
    await type('độc'); ok(!t.w.document.querySelector('.pk-meo-log b b, .pk-meo-pr b > b') && /<b>x<\/b> độc/.test(logText()), 'tên sản phẩm được escape (không chèn HTML)');
    await type('vong tay thach anh'); $$('[data-copy]').pop().click(); await tick();
    ok(/^Vòng tay thạch anh \(Aqua xanh biển, Citrin: vàng mỡ gà, Citrin: cam, Thạch anh hồng\): 1\.200\.000đ · Saphia 1\.500\.000đ · Ruby 1\.800\.000đ$/.test(copied.pop()), 'Copy: tên + các chất liệu + giá + giá đá');
    await type('sinh năm 1990'); ok(sent.length === 1 && /Lộ Bàng Thổ/.test($$('.pk-meo-m.b').pop().textContent), 'ở chế độ Giá vẫn tự nhận câu hỏi mệnh');
  }
  // ── 3c. 🛍️ Thông tin SP — từ sheet (SP_INFO / SP_INFO_IMAGE) ──
  {
    const ITEMS = [
      { row: 5, group: 'NHÓM CHỦ LỰC 2027', name: 'Nhẫn Kim Cát 2027', priceK: 5350, priceText: '', mean: 'Vàng 10K kết hợp ngọc bích.', ask: 'Chị đang muốn mở rộng?', msg: 'Nhẫn Kim Cát 2027 kết hợp 3 biểu tượng…', hid: 'TRANG SỨC NHẪN KIM TIỀN|VẠN LỘC' },
      { row: 6, group: 'NHÓM CHỦ LỰC 2027', name: 'Lắc Kim Như Ý: · Bạc', priceK: 0, priceText: '2.500.000 (bạc)', mean: 'Dạ, mẫu lắc…', ask: '', msg: 'Dạ, mẫu lắc Kim Như Ý…', hid: '' },
      { row: 7, group: 'NHÓM TỲ HƯU', name: 'Tỳ hưu <b>x</b>', priceK: 6150, priceText: '', mean: '', ask: '', msg: '', hid: '' }
    ].concat(Array.from({ length: 4 }, (_, i) => ({ row: 20 + i, group: 'NHÓM LẮC', name: 'Charm vòng ' + i, priceK: 100 + i, priceText: '', mean: 'ý nghĩa ' + i, ask: '', msg: '', hid: '' })));
    let imgMode = 'ok';
    const t = boot((m) => m.type === 'SP_INFO' ? { ok: true, data: { items: JSON.parse(JSON.stringify(ITEMS)) } }
      : m.type === 'SP_INFO_IMAGE' ? { ok: true, data: imgMode === 'none' || m.payload.row === 6 ? { ok: false, code: 'NOIMG', n: 0 } : { ok: true, n: m.payload.row === 5 ? 3 : 1, base64: Buffer.from('IMG' + m.payload.row + '-' + m.payload.k).toString('base64'), mimeType: 'image/png' } } : null);
    const { $, $$, type, logText, copied, sent } = t; $('#pk-meo-fab').click();
    t.w.PkMeo.setMode('sp'); await tick();
    ok(/TÊN · GIÁ · ẢNH/.test($('.pk-meo-hint').textContent), 'chế độ 🛍️: hướng dẫn nói rõ tên · giá · ảnh · ý nghĩa · câu hỏi · tin nhắn mẫu');
    await type('kim cat'); await tick(60);
    ok(sent.filter((m) => m.type === 'SP_INFO').length === 1, 'tải SP_INFO (không gọi AI/giá)');
    ok(/Nhẫn Kim Cát 2027/.test(logText()) && /5\.350\.000đ/.test(logText()) && /Ý nghĩa nên nói/.test(logText()) && /Câu hỏi gợi mở/.test(logText()) && /Tin nhắn mẫu/.test(logText()), 'gõ không dấu "kim cat" → thẻ: tên + giá 5.350.000đ + ý nghĩa + câu hỏi + tin nhắn mẫu');
    ok(/data:image\/png;base64,/.test($$('.pk-meo-m.b').pop().innerHTML) && /1\/3/.test(logText()), 'có ảnh (SP_INFO_IMAGE) + ‹ 1/3 ›');
    ok(sent.some((m) => m.type === 'SP_INFO_IMAGE' && m.payload.w === 400), 'xin ảnh cỡ 400px (nhẹ cho khung nhỏ)');
    ok(sent.some((m) => m.type === 'SP_INFO_IMAGE' && m.payload.row === 5 && m.payload.k === 0), 'xin ảnh dòng 5, ảnh đầu');
    $$('[data-spnav]')[0].click(); await tick(80);
    ok(/3\/3/.test(logText()) && sent.some((m) => m.type === 'SP_INFO_IMAGE' && m.payload.row === 5 && m.payload.k === 2), 'bấm ‹ ở ảnh 1 → quay vòng sang ảnh cuối 3/3');
    $$('[data-spnav]')[1].click(); await tick(80);
    ok(/1\/3/.test(logText()) && sent.some((m) => m.type === 'SP_INFO_IMAGE' && m.payload.row === 5 && m.payload.k === 0), 'bấm › ở ảnh cuối → quay về ảnh 1');
    $$('[data-spnav]')[1].click(); await tick(80);
    ok(/2\/3/.test(logText()), 'bấm › → ảnh thứ 2');
    $$('[data-spcopy]').filter((b) => /:msg$/.test(b.getAttribute('data-spcopy')))[0].click(); await tick();
    ok(copied.pop() === 'Nhẫn Kim Cát 2027 kết hợp 3 biểu tượng…' && /Đã copy tin nhắn mẫu/.test(logText()), 'Copy tin nhắn mẫu → đúng nội dung + báo đã copy');
    $$('[data-spcopy]').filter((b) => /:ask$/.test(b.getAttribute('data-spcopy')))[0].click(); await tick(); ok(copied.pop() === 'Chị đang muốn mở rộng?', 'Copy câu hỏi gợi mở → đúng nội dung');
    await type('lac kim'); await tick(60);
    ok(/2\.500\.000 \(bạc\)/.test(logText()) && !$$('.pk-meo-m.b').pop().querySelector('img'), 'giá chữ giữ nguyên; dòng NOIMG → không có ảnh, không có lỗi');
    await type('ty huu'); await tick(60);
    ok(/Tỳ hưu &lt;b&gt;x&lt;\/b&gt;/.test($$('.pk-meo-m.b').pop().innerHTML) && !$$('.pk-meo-m.b').pop().querySelector('b b') && /chưa có nội dung tư vấn/.test(logText()), 'tên được escape; dòng chưa có nội dung → báo');
    await type('charm vong'); await tick(60);
    ok($$('.pk-meo-m.b').pop().querySelectorAll('.pk-meo-pr').length === 3 && /hiện 3\/4 dòng/.test(logText()), 'nhiều dòng khớp → hiện tối đa 3 + nhắc gõ thêm chữ');
    await type('xyz'); ok(/Không có sản phẩm khớp/.test(logText()), 'không khớp → báo + gợi ý');
    ok(sent.filter((m) => m.type === 'SP_INFO').length === 1, 'bảng thông tin chỉ tải 1 lần (nhớ 10 phút)');
    const t2 = boot((m) => m.type === 'SP_INFO' ? { ok: false, error: 'Khong tim thay tab' } : null); t2.$('#pk-meo-fab').click(); t2.w.PkMeo.setMode('sp'); await tick();
    await t2.type('kim'); await tick(60); ok(/Khong tim thay tab/.test(t2.logText()), 'GAS lỗi → báo lỗi rõ (không treo)');
  }
  // ── 3b. 📦 Tồn kho ──
  {
    const t = boot((m) => m.type !== 'ASK_STOCK' ? null : m.payload.q === 'lỗi' ? { ok: false, error: 'GAS 500' } : m.payload.q === 'mất' ? null : { ok: true, data: { text: 'Nhẫn bạc trơn: còn 12 chiếc' } });
    const { $, $$, type, logText, sent, copied } = t; $('#pk-meo-fab').click(); $('[data-mode="stock"]').click();
    ok(/CÒN HÀNG/.test($('.pk-meo-hint').textContent), 'chế độ 📦 có hướng dẫn');
    await type('nhẫn bạc trơn'); ok(sent.length === 1 && sent[0].type === 'ASK_STOCK' && sent[0].payload.q === 'nhẫn bạc trơn', 'gửi ASK_STOCK {q}');
    ok(/còn 12 chiếc/.test(logText()) && /Tồn kho tra từ sheet/.test(logText()), 'hiện số tồn + nguồn');
    $('[data-copy]').click(); await tick(); ok(copied.pop() === 'Nhẫn bạc trơn: còn 12 chiếc', 'Copy đúng nội dung tồn kho');
    await type('1990'); ok(sent.length === 2 && sent[1].type === 'ASK_STOCK' && sent[1].payload.q === '1990', 'mã hàng toàn số "1990" ở 📦 vẫn HỎI TỒN KHO (không nhầm năm sinh)');
    await type('lỗi'); ok(/⚠ Không tra được: GAS 500/.test($$('.pk-meo-m.b').pop().textContent), 'lỗi → ⚠ Không tra được + lý do');
    await type('mất'); ok(/Không gọi được extension/.test($$('.pk-meo-m.b').pop().textContent), 'mất kết nối → báo, không treo');
  }
  // ── 3c. background handleAskStock (mock fetch/chrome) ──
  {
    const vm = require('vm'), bg = read('extension-pancake/pancake-background.js');
    const fn = (s, n) => { const i = s.indexOf('async function ' + n + '('); let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) return s.slice(i, k + 1); } };
    const run = async (gasUrl, q, resp, throws) => { const urls = []; const ctx = { DEFAULT_SETTINGS: {}, encodeURIComponent, String, Error, chrome: { storage: { sync: { get: async () => ({ gasUrl }) } } }, fetch: async (u) => { urls.push(u); if (throws) throw new Error('net'); return { json: async () => resp }; } };
      vm.createContext(ctx); vm.runInContext(fn(bg, 'handleAskStock'), ctx);
      try { return { r: await ctx.handleAskStock({ q }), urls }; } catch (e) { return { e: e.message, urls }; } };
    let o = await run('https://x/exec', 'nhẫn bạc', { ok: true, text: 'còn 3' });
    ok(o.r && o.r.text === 'còn 3' && o.urls[0] === 'https://x/exec?action=tonKhoAsk&force=1&q=' + encodeURIComponent('nhẫn bạc'), 'handleAskStock gọi GET tonKhoAsk&force=1&q= đúng như CRM');
    o = await run('https://x/exec?a=1', 'x', { ok: true, text: 't' }); ok(/\?a=1&action=tonKhoAsk/.test(o.urls[0]), 'URL đã có "?" → nối bằng &');
    o = await run('', 'x', {}); ok(/Chưa cấu hình URL/.test(o.e || ''), 'chưa có link GAS → báo rõ');
    o = await run('https://x/exec', '  ', {}); ok(/Thiếu câu hỏi/.test(o.e || ''), 'câu rỗng → báo thiếu');
    o = await run('https://x/exec', 'x', { ok: false, error: 'Không có quyền' }); ok(/Không có quyền/.test(o.e || ''), 'GAS trả ok:false → ném lỗi gốc');
    o = await run('https://x/exec', 'x', {}, true); ok(/Không gọi được GAS: net/.test(o.e || ''), 'mất mạng → "Không gọi được GAS"');
    o = await run('https://x/exec', 'x', { ok: true }); ok(o.r && o.r.text === 'Chưa rõ mặt hàng.', 'GAS không có text → câu mặc định như CRM');
    ok(/msg\?\.type === "ASK_STOCK"/.test(bg), 'background có listener ASK_STOCK');
  }
  // ── 3d. 👤 Khách đang mở ──
  {
    const care = { name: 'Lan', status: 'Đang chăm', khStatus: 'VIP', cs: 'Hà', schedHen: '2026-12-13', schedHenNote: 'gọi lại', note: 'thích bạc', birthday: '1990-03-15' };
    const orders = [{ date: '2026-11-01', product: 'Nhẫn bạc', revenue: '500000', status: 'Hoàn thành' }, { date: '2026-10-01', product: 'Vòng thạch anh', revenue: 500000 }];
    const t = boot((m) => m.type !== 'LOOKUP_CUSTOMER' ? null : m.payload.phone === '0900000001' ? { ok: false, error: 'GAS 500' } : m.payload.phone === '0900000002' ? { ok: true, data: { care: null, orders: [] } }
      : m.payload.phone === '0900000003' ? { ok: true, data: { care: { name: '<b>x</b>' }, orders: [] } } : m.payload.phone === '0900000004' ? null : { ok: true, data: { care, orders } });
    const { $, $$, w, type, logText, sent, copied } = t; $('#pk-meo-fab').click(); $('[data-mode="customer"]').click();
    ok(/KHÁCH ĐANG MỞ/.test($('.pk-meo-hint').textContent), 'chế độ 👤 có hướng dẫn');
    $('[data-send]').click(); await tick(); ok(sent.length === 0 && /Chưa có khách đang mở/.test(logText()), 'không có SĐT → hướng dẫn, không gửi gì');
    const inp = w.document.createElement('input'); inp.id = 'pk-ai-phone-input'; inp.value = '0912 345.678'; w.document.body.appendChild(inp);
    $('[data-send]').click(); await tick();
    ok(sent.length === 1 && sent[0].type === 'LOOKUP_CUSTOMER' && sent[0].payload.phone === '0912345678', 'ô trống → lấy SĐT từ ô SĐT của panel (chuẩn hoá bỏ dấu cách/chấm)');
    const L = logText();
    ok(/Lan · 0912345678/.test(L) && /Đang chăm · VIP/.test(L) && /CS phụ trách: Hà/.test(L) && /Lịch hẹn: 2026-12-13 — gọi lại/.test(L) && /Ghi chú: thích bạc/.test(L), 'hiện tên, trạng thái, CS, lịch hẹn, ghi chú');
    ok(/Mệnh: Thổ – Lộ Bàng Thổ \(Canh Ngọ\)/.test(L) && /màu hợp: Vàng, Nâu · sinh: Đỏ, Hồng, Tím · tránh: Xanh lá cây/.test(L), 'có ngày sinh → hiện mệnh + nạp âm + màu theo bảng team');
    ok(/2 đơn/.test(L) && /1[.,]000[.,]000đ/.test(L) && /Nhẫn bạc/.test(L) && /Vòng thạch anh/.test(L), 'đơn hàng: 2 đơn, tổng 1.000.000đ, liệt kê sản phẩm');
    $('[data-copy]').click(); await tick(); ok(/Lan · 0912345678/.test(copied.pop()), 'Copy được bản tóm tắt');
    await type('+84 987 654 321'); ok(sent[sent.length - 1].payload.phone === '0987654321', 'SĐT gõ thẳng (+84…) ưu tiên hơn ô panel, đổi về 0…');
    await type('0900000001'); ok(/⚠ Không tra được: GAS 500/.test($$('.pk-meo-m.b').pop().textContent), 'lỗi GAS → ⚠');
    await type('0900000002'); ok(/Chưa có khách 0900000002 trong CRM/.test($$('.pk-meo-m.b').pop().textContent), 'khách chưa có → nói rõ');
    await type('0900000003'); ok(!t.w.document.querySelector('.pk-meo-log b') && /<b>x<\/b>/.test($$('.pk-meo-m.b').pop().textContent), 'tên khách có HTML được escape (XSS)');
    await type('0900000004'); ok(/Không gọi được extension/.test($$('.pk-meo-m.b').pop().textContent), 'mất kết nối → báo');
  }
  // ── 3e. ⏰ Nhắc hẹn hôm nay ──
  {
    let rem = [{ phone: '0911111111', schedHenNote: 'gọi lại về nhẫn' }, { phone: '0922222222' }];
    const t = boot((m) => m.type === 'GET_REMINDERS' ? (rem === 'err' ? { ok: false, error: 'AUTH' } : { ok: true, data: { reminders: rem } }) : m.type === 'LOOKUP_CUSTOMER' ? { ok: true, data: { care: { name: 'Mai' }, orders: [] } } : null);
    const { $, $$, w, logText, sent } = t; const sel = w.document.createElement('select'); sel.id = 'pk-cs-sel'; sel.innerHTML = '<option value="Hà" selected>Hà</option>'; w.document.body.appendChild(sel);
    $('#pk-meo-fab').click(); $('[data-mode="rem"]').click(); $('[data-send]').click(); await tick();
    ok(sent[0].type === 'GET_REMINDERS' && sent[0].payload.cs === 'Hà', 'gửi GET_REMINDERS kèm CS đang chọn trong panel');
    ok(/2 khách cần nhắc hẹn hôm nay/.test(logText()) && $$('[data-chip]').length === 2 && /0911111111 · gọi lại về nhẫn/.test($$('[data-chip]')[0].textContent), 'liệt kê 2 khách, chip = SĐT + ghi chú hẹn');
    $$('[data-chip]')[0].click(); await tick();
    ok(sent[sent.length - 1].type === 'LOOKUP_CUSTOMER' && sent[sent.length - 1].payload.phone === '0911111111' && /Mai/.test(logText()), 'bấm SĐT → mở hồ sơ khách (tra LOOKUP_CUSTOMER) ngay trong khung');
    ok($('[data-mode="rem"]').classList.contains('on'), 'vẫn ở tab Nhắc hẹn (không bị nhảy tab)');
    rem = []; $('[data-send]').click(); await tick(); ok(/Không có nhắc hẹn hôm nay/.test($$('.pk-meo-m.b').pop().textContent), 'danh sách rỗng → thông báo');
    rem = 'err'; $('[data-send]').click(); await tick(); ok(/⚠ Không lấy được nhắc hẹn: AUTH/.test($$('.pk-meo-m.b').pop().textContent), 'lỗi → ⚠ + lý do');
  }
  // ── 4. kết quả cũ bị bỏ khi đổi chế độ ──
  {
    let release; const t = boot(() => new Promise((r) => { release = () => r({ ok: true, data: { found: true, text: 'GIÁ CŨ' } }); }));
    const { $, type, logText } = t; $('#pk-meo-fab').click();
    const p = type('nhẫn'); await tick(2); ok(/⏳/.test(logText()), 'đang chờ → hiện ⏳');
    $('[data-mode="menh"]').click(); await type('1990');
    ok(/Lộ Bàng Thổ/.test(logText()), 'đổi sang 🔮 và hỏi mệnh xong');
    release(); await tick(); await p;
    ok(!/GIÁ CŨ/.test(logText()) && /Lộ Bàng Thổ/.test(logText()), 'giá cũ về muộn KHÔNG đè lên kết quả mệnh mới');
  }
  // ── 5. kéo nút mèo ──
  {
    const t = boot(); const { $, w, stored } = t; const f = $('#pk-meo-fab');
    const ev = (type, x, y) => f.dispatchEvent(new w.MouseEvent(type, { clientX: x, clientY: y, bubbles: true }));
    const l0 = f.style.left; ev('pointerdown', 100, 100); ev('pointermove', 160, 140); ev('pointerup', 160, 140); f.click();
    ok(f.style.left !== l0 && stored.some((o) => o.pkMeoPos), 'kéo nút → đổi vị trí + lưu pkMeoPos');
    ok(!$('#pk-meo').classList.contains('on'), 'thả sau khi kéo KHÔNG bật khung (chỉ bấm thật mới mở)');
    f.click(); ok($('#pk-meo').classList.contains('on'), 'bấm thật sau đó → mở');
  }
  // ── 6. looksLikeMenh + parity bảng màu với CRM + manifest ──
  {
    const t = boot(); const K = (q) => t.w.PkMeo.looksLikeMenh(q);
    ['1990', 'sinh năm 1990', 'mệnh 15/03/1990', 'tuổi 1992 hợp màu gì', 'khách sinh năm 1995 hợp màu gì ạ'].forEach((q) => ok(K(q) === true, 'nhận là hỏi mệnh: ' + q));
    ['giá nhẫn bạc 2020', 'vòng 1990 giá', 'mã 2020 giá bao nhiêu', 'xin chào', 'giá'].forEach((q) => ok(K(q) === false, 'KHÔNG nhận (không phải mệnh): ' + q));
    const crm = read('js/04-fn-synczalophonesettingsfromgas.js'), vm = require('vm'); const fn = (s, n) => { const i = s.indexOf('function ' + n + '('); let d = 0; for (let k = s.indexOf('{', i); k < s.length; k++) { if (s[k] === '{') d++; else if (s[k] === '}' && --d === 0) return s.slice(i, k + 1); } };
    const ctx = {}; vm.createContext(ctx); vm.runInContext(fn(crm, 'menhMau_') + '\n' + fn(crm, 'menhSwatch_'), ctx);
    const M = vm.runInContext('menhMau_()', ctx), SWc = vm.runInContext('menhSwatch_()', ctx);
    try { assert.deepStrictEqual(JSON.parse(JSON.stringify(t.w.PkMeo.MAU)), JSON.parse(JSON.stringify(M))); ok(true, 'bảng màu team Pancake = js/04 menhMau_ (giống từng màu)'); } catch (e) { ok(false, 'bảng màu team lệch js/04'); }
    try { assert.deepStrictEqual(JSON.parse(JSON.stringify(t.w.PkMeo.SW)), JSON.parse(JSON.stringify(SWc))); ok(true, 'màu chấm swatch = js/04 menhSwatch_'); } catch (e) { ok(false, 'swatch lệch js/04'); }
    const low = (a) => a.map((v) => v.toLowerCase()).join(', '), YR = { Kim: 1984, 'Mộc': 1988, 'Thủy': 1996, 'Hỏa': 1995, 'Thổ': 1990 };
    Object.keys(YR).forEach((h) => { const r = t.w.PkMenh.tinh(YR[h]), tx = t.w.PkMenh.reply(r), T = t.w.PkMeo.MAU[h];
      ok(r.hanh === h && tx.includes('hợp (bản mệnh ' + h + '): ' + low(T.hop) + '.') && tx.includes(': ' + low(T.sinh) + '.') && !tx.includes(low(T.khac) + '.'), 'câu gửi khách mệnh ' + h + ' = đúng màu bảng team (hợp + sinh, không có dòng tránh)'); });
    const m = JSON.parse(read('extension-pancake/manifest.json'));
    m.content_scripts.forEach((g, i) => { const a = g.js.indexOf('ai-menh-tinh.js'), c = g.js.indexOf('pancake-content.js'), e = g.js.indexOf('pancake-meo-ai.js'); ok(a >= 0 && a < e && c >= 0 && c < e, 'nhóm ' + i + ': pancake-meo-ai.js nạp SAU ai-menh-tinh.js và pancake-content.js'); });
  }
  process.exit(bad ? 1 : 0);
})();
