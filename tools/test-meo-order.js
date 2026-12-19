#!/usr/bin/env node
// Test (jsdom): 3 nút 🔮 Mệnh · 📦 Kho · 🔢 Chỉ số sau khi tạo đơn ở Pancake AI (pancake-content.js bắn 'pk-meo-order' → pancake-meo-order.js mở Mèo AI).
// Chạy: node tools/test-meo-order.js (cần jsdom)
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const tick = async (n) => { for (let i = 0; i < (n || 12); i++) await new Promise((r) => setTimeout(r, 0)); };
function boot(withOrder) {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://pancake.vn/' });
  const w = dom.window, sent = [];
  w.chrome = { runtime: { lastError: null, sendMessage: (m, cb) => { if (m.type !== 'GET_KNOWLEDGE') sent.push(m); Promise.resolve(m.type === 'ASK_STOCK' ? { ok: true, data: { text: 'Còn 3: ' + m.payload.q } } : null).then((r) => cb && cb(r)); } }, storage: { local: { get: (d, cb) => cb && cb(d), set: () => {} } } };
  Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: () => Promise.resolve() } });
  ['extension-pancake/ai-menh-tinh.js', 'extension-pancake/than-so-hoc.js', 'extension-pancake/pancake-meo-ai.js'].forEach((f) => w.eval(read(f)));
  if (withOrder !== false) w.eval(read('extension-pancake/pancake-meo-order.js'));
  const fire = (d) => w.document.dispatchEvent(new w.CustomEvent('pk-meo-order', { detail: d }));
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  return { w, sent, fire, $, $$, user: () => $$('.pk-meo-m.u').map((e) => e.textContent), bot: () => $$('.pk-meo-m.b').map((e) => e.textContent), mode: () => ($('.pk-meo-modes button.on') || {}).textContent };
}
(async () => {
  const ITEMS = [{ name: 'Nhẫn tỳ hưu', size: '12', qty: 1 }, { name: 'Vòng thạch anh', size: '(mặc định)', qty: 2 }, { name: 'Nhẫn tỳ hưu', size: '12', qty: 1 }];
  {  // 🔮 Mệnh: ngày sinh đầy đủ → mở mèo ở chế độ Tính mệnh và hỏi luôn
    const t = boot(); t.fire({ kind: 'menh', birthday: '1990-03-15', items: [] }); await tick();
    ok(t.$('#pk-meo').classList.contains('on') && /Tính mệnh/.test(t.mode()), '🔮 mở mèo ở chế độ Tính mệnh');
    ok(t.user().join() === '15/03/1990' && /Mệnh Thổ – Lộ Bàng Thổ/.test(t.bot().pop()), 'hỏi sẵn 15/03/1990 → Mệnh Thổ – Lộ Bàng Thổ (tính tại chỗ)');
    t.fire({ kind: 'menh', birthday: '1995', items: [] }); await tick(); ok(t.user().pop() === '1995' && /Mệnh/.test(t.bot().pop()), 'chỉ có năm sinh → vẫn tính mệnh theo năm');
    const t2 = boot(); t2.fire({ kind: 'menh', birthday: '', items: [] }); await tick();
    ok(t2.$('#pk-meo').classList.contains('on') && t2.user().length === 0 && /NĂM SINH/.test(t2.$('.pk-meo-hint').textContent), 'chưa có ngày sinh → mở chế độ Mệnh + hướng dẫn, KHÔNG hỏi bừa');
  }
  {  // 📦 Kho: hỏi lần lượt từng SP đang tick, trùng chỉ hỏi 1 lần, bỏ "(mặc định)"
    const t = boot(); t.fire({ kind: 'kho', birthday: '', items: ITEMS }); await tick(40);
    ok(/Tồn kho/.test(t.mode()), '📦 mở mèo ở chế độ Tồn kho');
    ok(t.sent.map((m) => m.type + ':' + m.payload.q).join('|') === 'ASK_STOCK:Nhẫn tỳ hưu 12|ASK_STOCK:Vòng thạch anh', 'hỏi lần lượt đúng 2 SP (gộp trùng, bỏ "(mặc định)")');
    ok(t.bot().length === 2 && /Còn 3: Nhẫn tỳ hưu 12/.test(t.bot()[0]) && /Còn 3: Vòng thạch anh/.test(t.bot()[1]), 'cả 2 kết quả tồn đều hiện trong nhật ký');
    const many = Array.from({ length: 10 }, (_, i) => ({ name: 'SP ' + i, size: '', qty: 1 })), t3 = boot(); t3.fire({ kind: 'kho', birthday: '', items: many }); await tick(80);
    ok(t3.sent.length === 6, 'tối đa 6 SP một lần (không dội GAS): ' + t3.sent.length);
    const t4 = boot(); t4.fire({ kind: 'kho', birthday: '', items: [] }); await tick(); ok(t4.sent.length === 0 && /Tồn kho/.test(t4.mode()), 'đơn chưa tick SP → mở chế độ Tồn kho, không gọi GAS');
  }
  {  // 🔢 Chỉ số
    const t = boot(); t.fire({ kind: 'chiso', birthday: '1993-03-29', items: [] }); await tick();
    ok(/Chỉ số/.test(t.mode()) && /Chỉ số: 2 · 3 · 4/.test(t.bot().pop()) && t.sent.length === 0, '🔢 29/03/1993 → 2 · 3 · 4 (tính tại chỗ)');
    const t2 = boot(); t2.fire({ kind: 'chiso', birthday: '1993', items: [] }); await tick();
    ok(/Chỉ số/.test(t2.mode()) && t2.user().length === 0 && /NGÀY SINH đầy đủ/.test(t2.$('.pk-meo-hint').textContent), 'chỉ có năm sinh → mở chế độ + nhắc cần ngày sinh đầy đủ, không hỏi bừa');
  }
  {  // an toàn
    const t = boot(); t.fire({ kind: 'lạ', birthday: '', items: [] }); await tick(); ok(!t.$('#pk-meo').classList.contains('on'), 'loại nút lạ → bỏ qua');
    t.w.eval(read('extension-pancake/pancake-meo-order.js')); const n = t.sent.length; t.fire({ kind: 'kho', birthday: '', items: [{ name: 'A', size: '', qty: 1 }] }); await tick(20); ok(t.sent.length === n + 1, 'nạp lại file KHÔNG gắn trùng bộ nghe (chỉ hỏi 1 lần)');
    const t2 = boot(false); t2.fire({ kind: 'kho', birthday: '', items: ITEMS }); await tick(); ok(t2.sent.length === 0, 'chưa nạp pancake-meo-order.js thì sự kiện không làm gì (không lỗi)');
  }
  {  // chèn nút vào hàng nút giỏ hàng + bấm nút → mở mèo
    const dom = new JSDOM('<!doctype html><body><div id="pk-cart-actions"><button id="pk-cart-copy">📋 Sao chép đơn hàng</button><button id="pk-cart-clear">🗑 Xoá hết</button></div></body>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://pancake.vn/' });
    const w = dom.window, sent = [];
    w.chrome = { runtime: { lastError: null, sendMessage: (m, cb) => { if (m.type !== 'GET_KNOWLEDGE') sent.push(m); cb && cb(m.type === 'ASK_STOCK' ? { ok: true, data: { text: 'Còn 2' } } : null); } }, storage: { local: { get: (d, cb) => cb && cb(d), set: () => {} } } };
    Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: () => Promise.resolve() } });
    ['extension-pancake/ai-menh-tinh.js', 'extension-pancake/than-so-hoc.js', 'extension-pancake/pancake-meo-ai.js', 'extension-pancake/pancake-meo-order.js'].forEach((f) => w.eval(read(f)));
    const ids = [...w.document.querySelectorAll('#pk-cart-actions button')].map((b) => b.id);
    ok(ids.join() === 'pk-cart-copy,pk-cart-meo-menh,pk-cart-meo-kho,pk-cart-meo-chiso,pk-cart-clear', 'nút chèn ĐÚNG chỗ: Copy · 🔮 · 📦 · 🔢 · Xoá hết: ' + ids.join());
    ok(w.PkMeoOrder.inject() === false && w.document.querySelectorAll('[data-meo-order]').length === 3, 'chèn lần 2 không nhân đôi nút');
    // giả lập bộ nghe click chung của pancake-content.js (kiểm chuỗi mã ở dưới) → bắn sự kiện như thật
    w.document.getElementById('pk-cart-actions').addEventListener('click', (e) => { const b = e.target.closest('[data-meo-order]'); if (b) w.document.dispatchEvent(new w.CustomEvent('pk-meo-order', { detail: { kind: b.getAttribute('data-meo-order'), birthday: '1990-03-15', items: [{ name: 'Nhẫn', size: '', qty: 1 }] } })); });
    w.document.getElementById('pk-cart-meo-menh').click(); await tick();
    ok(w.document.querySelector('#pk-meo').classList.contains('on') && /Mệnh Thổ/.test(w.document.querySelector('.pk-meo-log').textContent), 'bấm 🔮 Mệnh trong giỏ hàng → mèo mở + ra mệnh');
    w.document.getElementById('pk-cart-meo-kho').click(); await tick(30);
    ok(sent.some((m) => m.type === 'ASK_STOCK' && m.payload.q === 'Nhẫn'), 'bấm 📦 Kho → hỏi tồn kho SP đang tick');
  }
  {  // nối với pancake-content.js + manifest + CSS
    const C = read('extension-pancake/pancake-content.js'), M = JSON.parse(read('extension-pancake/manifest.json')), CSS = read('extension-pancake/pancake-content.css');
    ok(!/id="pk-cart-meo-/.test(C), 'markup giỏ hàng KHÔNG chứa nút mèo (HTML phải giống Zalo — test-cart-ui)');
    ok(/panelEl\.querySelector\('#pk-cart-actions'\)\.addEventListener\('click'/.test(C) && /closest\('\[data-meo-order\]'\)/.test(C) && /new CustomEvent\('pk-meo-order'/.test(C) && /items: _cartItems\.filter\(\(i\) => i\.checked\)/.test(C) && /birthday: readBirthdayValue_\(\)/.test(C), 'content.js: nghe click chung → bắn pk-meo-order kèm ngày sinh + SP đang tick');
    M.content_scripts.forEach((g, i) => { const a = g.js.indexOf('pancake-meo-ai.js'), b = g.js.indexOf('pancake-meo-order.js'); ok(a >= 0 && b === a + 1, 'manifest nhóm ' + i + ': pancake-meo-order.js nạp NGAY SAU pancake-meo-ai.js'); });
    ok(/#pk-cart-actions \{[^}]*flex-wrap: wrap/.test(CSS) && /#pk-cart-meo-menh/.test(CSS) && /#pk-cart-copy \{ flex: 1 1 100%/.test(CSS), 'CSS: 2 hàng nút, nút copy chiếm cả hàng đầu');
  }
  process.exit(bad ? 1 : 0);
})();
