#!/usr/bin/env node
// Test (jsdom): chế độ 🔢 Chỉ số của Mèo AI (khối SHARED trong pancake-meo-ai.js + zalo-meo-ai.js). Chạy: node tools/test-meo-chiso.js (cần jsdom)
// Pancake có than-so-hoc.js → chế độ HIỆN và tính đúng; Zalo (chưa có thư viện) → chế độ KHÔNG hiện (khối SHARED vẫn giống hệt nhau).
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const tick = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };
function boot(side, withLib) {
  const dom = new JSDOM('<!doctype html><body><input id="zai-phone-input" value=""></body>', { runScripts: 'outside-only', pretendToBeVisual: true, url: side === 'zalo' ? 'https://chat.zalo.me/' : 'https://pancake.vn/' });
  const w = dom.window, copied = [], sent = [];
  w.chrome = { runtime: { lastError: null, sendMessage: (m, cb) => { if (m.type !== 'GET_KNOWLEDGE') sent.push(m); cb && cb(null); } }, storage: { local: { get: (d, cb) => cb && cb(d), set: () => {} } } };
  w.fetch = async () => ({ json: async () => ({}) });
  Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: (t) => { copied.push(t); return Promise.resolve(); } } });
  w.eval(read(side === 'zalo' ? 'extension-zalo/ai-menh-tinh.js' : 'extension-pancake/ai-menh-tinh.js'));
  if (withLib) w.eval(read('extension-pancake/than-so-hoc.js'));
  w.eval(read(side === 'zalo' ? 'extension-zalo/zalo-meo-ai.js' : 'extension-pancake/pancake-meo-ai.js'));
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const type = async (q) => { const i = $('#pk-meo input'); i.value = q; i.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await tick(); };
  return { w, $, $$, type, copied, sent, last: () => $$('.pk-meo-m.b').pop().textContent, modes: () => $$('.pk-meo-modes button').map((b) => b.textContent) };
}
(async () => {
  {
    const t = boot('pancake', true), { $, type, copied, sent, last } = t;
    ok(t.modes().indexOf('🔢 Chỉ số') >= 0, 'Pancake (có than-so-hoc.js): có chế độ 🔢 Chỉ số');
    $('#pk-meo-fab').click(); $('[data-mode="chiso"]').click();
    ok(/NGÀY SINH đầy đủ/.test($('.pk-meo-hint').textContent), 'có hướng dẫn');
    await type('29/03/1993'); const L = t.$('.pk-meo-log').textContent;
    ok(/Chỉ số: 2 · 3 · 4/.test(L) && /đường đời: 9/.test(L) && /Chỉ số năm 2027: 11/.test(L), '29/03/1993 → 2 · 3 · 4, đường đời 9, chỉ số năm 2027 = 11');
    ok(sent.length === 0 && !/Mệnh/.test(L), 'tính TẠI CHỖ, ngày sinh không bị chuyển sang tra mệnh');
    $('[data-copy]').click(); await tick(); ok(/🔢 Chỉ số — sinh ngày 29\/03\/1993/.test(copied.pop()), 'Copy văn bản chỉ số đầy đủ');
    await type('khách sinh ngày 15/03/1992 nhé'); ok(/sinh ngày 15\/03\/1992/.test(last()), 'câu có chữ xung quanh vẫn tìm được ngày sinh');
    await type('31/02/1992'); ok(/không hợp lệ/.test(last()), 'ngày không có thật → báo không hợp lệ');
    await type('xin chào'); ok(/Chưa thấy ngày sinh đầy đủ/.test(last()), 'không có ngày sinh → hướng dẫn');
    await type('1992'); ok(/Chưa thấy ngày sinh đầy đủ/.test(last()), 'chỉ có năm → cần ngày sinh đầy đủ');
  }
  { const t = boot('pancake', false); ok(t.modes().indexOf('🔢 Chỉ số') < 0, 'thiếu than-so-hoc.js → chế độ KHÔNG hiện (không hiện nút hỏng)'); }
  { const t = boot('zalo', false); ok(t.modes().indexOf('🔢 Chỉ số') < 0 && t.modes().length === 7 && t.modes().indexOf('🛍️ Thông tin SP') >= 0, 'Zalo (chưa có thư viện): 7 chế độ (có Đá / Mệnh + 🛍️ Thông tin SP), không có Chỉ số'); }
  { const t = boot('zalo', true); ok(t.modes().indexOf('🔢 Chỉ số') >= 0, 'nếu sau này Zalo nạp than-so-hoc.js → chế độ tự hiện, không cần sửa code'); }
  process.exit(bad ? 1 : 0);
})();
