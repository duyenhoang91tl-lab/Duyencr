#!/usr/bin/env node
// Test (jsdom): chế độ "💎 Đá / Mệnh" của Mèo AI (Pancake + Zalo dùng chung khối SHARED).
// Duyên 2026-12-17: mục ý nghĩa đá/mệnh riêng — hỏi được mệnh (năm/ngày sinh) VÀ tên đá; gợi ý đá nào thì có ý nghĩa đá đó ngay bên dưới.
// Chạy: NODE_PATH=/tmp/jd/node_modules node tools/test-pk-meo-da.js   (tham số --mutate: tự phá thử, phải ĐỎ)
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const tick = async () => { for (let i = 0; i < 5; i++) await new Promise((r) => setTimeout(r, 0)); };
async function run(meoSrc, menhSrc, isZalo) {
  let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else if (!process.argv.includes('--mutate')) console.log('ok  ', t); };
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'outside-only', pretendToBeVisual: true, url: 'https://pancake.vn/' });
  const w = dom.window, sent = [], copied = [];
  w.chrome = { runtime: { lastError: null, sendMessage: (m, cb) => { if (m.type !== 'GET_KNOWLEDGE') sent.push(m); cb && cb(null); } }, storage: { local: { get: (d, cb) => cb && cb(d), set: () => {} } } };
  Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: (t) => { copied.push(t); return Promise.resolve(); } } });
  w.eval(menhSrc); w.eval(meoSrc);
  const $ = (s) => w.document.querySelector(s), $$ = (s) => [...w.document.querySelectorAll(s)];
  const type = async (q) => { const i = $('#pk-meo input'); i.value = q; i.dispatchEvent(new w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); await tick(); };
  const last = () => $$('.pk-meo-m.b').pop().textContent;
  $('#pk-meo-fab').click();
  const btn = $$('.pk-meo-modes button').filter((b) => /Đá \/ Mệnh/.test(b.textContent))[0];
  ok(!!btn, 'có nút chế độ "💎 Đá / Mệnh"'); if (!btn) return bad;
  btn.click();
  ok(/ĐÁ|NGỌC/.test($('.pk-meo-hint').textContent), 'có dòng hướng dẫn của chế độ');
  // mệnh: 1990 = Thổ → đá tương sinh Hỏa + tương hợp Thổ, MỖI đá có ý nghĩa bên dưới
  await type('1990');
  let b = last();
  ok(/Mệnh Thổ/.test(b) && /Lộ Bàng Thổ/.test(b), '1990 → Mệnh Thổ · Lộ Bàng Thổ');
  ok(/tương sinh.*Thạch anh dâu hồng.*Ruby/.test(b) && /tương hợp.*Citrine/.test(b), 'có câu gợi ý đá tương sinh + tương hợp');
  ok(/💎 Ý nghĩa/.test(b) && /• Ruby: .*nhiệt huyết/.test(b) && /• Citrine: .*lạc quan/.test(b) && /• Thạch anh tóc vàng: .*thăng tiến/.test(b), 'BÊN DƯỚI có ý nghĩa của từng đá được gợi ý (Ruby, Citrine, Thạch anh tóc vàng…)');
  ok(/• Ngọc bích \(không kén mệnh\)/.test(b), 'ngọc được gợi ý cũng có ý nghĩa');
  ok(/Hắc nguyệt quang, Opal, Tourmaline thì mệnh nào cũng đeo/.test(b) && !/Sự trầm ổn và vững vàng/.test(b), '3 đá mệnh nào cũng đeo: chỉ nêu tên (ý nghĩa chỉ khi khách hỏi)');
  ok(sent.length === 0, 'tra tại chỗ, không gọi mạng/AI');
  copied.length = 0; $$('[data-copy]').pop().click(); await tick();
  ok(copied.length === 1 && /• Ruby: /.test(copied[0]) && /^Với mệnh của chị/.test(copied[0]), 'Copy = câu gợi ý + ý nghĩa (gửi khách)');
  await type('15/01/1990');
  ok(/trước Tết nên tính năm âm 1989/.test(last()), 'có ngày sinh → tính theo âm lịch (trước Tết)');
  // tên đá
  await type('thạch anh tóc vàng');
  b = last(); ok(/Thạch anh tóc vàng \(đá hợp mệnh Thổ\)/.test(b) && /thăng tiến/.test(b) && !/💎 Ý nghĩa/.test(b), 'gõ TÊN đá (không cần chữ "ý nghĩa") → ý nghĩa đá đó');
  await type('ý nghĩa ruby và opal');
  b = last(); ok(/Ruby/.test(b) && /Opal \(mệnh nào cũng đeo được\)/.test(b), 'hỏi 2 đá cùng lúc → trả cả 2');
  await type('tourmaline');
  b = last(); ok(/Tourmaline/.test(b) && /tỳ hưu, hồ ly/.test(b), 'tourmaline: sale thấy lưu ý tỳ hưu/hồ ly');
  copied.length = 0; $$('[data-copy]').pop().click(); await tick();
  ok(copied.length === 1 && !/tỳ hưu|hồ ly/.test(copied[0]), '… nhưng bản COPY gửi khách không có lưu ý');
  // lạc đề
  await type('xyz abc');
  ok(/Gõ NĂM\/NGÀY SINH/.test(last()), 'câu không nhận ra → hướng dẫn cách hỏi');
  // chế độ khác vẫn không bị ảnh hưởng: giá "nhẫn bạc 2020" vẫn đi hỏi giá
  $$('.pk-meo-modes button').filter((x) => /Giá/.test(x.textContent))[0].click();
  if (!isZalo) { await type('giá nhẫn bạc 2020'); ok(sent.some((m) => m.type === 'ASK_PRICE' || m.type === 'PRICE_CATALOG'), 'chế độ Giá vẫn hỏi giá bình thường'); }
  return bad;
}
(async () => {
  const MENH = read('extension-pancake/ai-menh-tinh.js'), MEO = read('extension-pancake/pancake-meo-ai.js');
  if (process.argv.includes('--mutate')) {
    const muts = [
      ['bỏ chế độ da khỏi danh sách', (s) => s.replace("{ id: 'da', label: '💎 Đá / Mệnh'", "{ id: 'da2', label: '💎 Đá2'")],
      ['runDa_ không tra tên đá', (s) => s.replace('const list = safe(() => P.daTim(q), []);', 'const list = [];')],
      ['runDa_ không tra mệnh', (s) => s.replace('const p = P.parse(q);\n    if (p) {', 'const p = null;\n    if (p) {')],
      ['da-mode bị chuyển sang mode menh', (s) => s.replace("m.id !== 'menh' && m.id !== 'da' &&", "m.id !== 'menh' &&")],
      ['mất ý nghĩa dưới đá gợi ý', (s) => s.replace("const da = safe(() => P.daReply(r), '');", "const da = safe(() => P.daReply(r), '').split('\\n\\n💎')[0];")],
      ['copy không có', (s) => s.replace("return { html: html, copy: da, provider: 'Bảng đá ngọc + mệnh", "return { html: html, provider: 'Bảng đá ngọc + mệnh")],
    ];
    let caught = 0;
    for (const [n, f] of muts) { const m = f(MEO); if (m === MEO) { console.log('KHÔNG áp được phá thử:', n); continue; } const r = await run(m, MENH).catch(() => 1); if (r) { caught++; console.log('bắt được:', n); } else console.log('LỌT:', n); }
    console.log(caught + '/' + muts.length + ' phá thử bị test bắt'); process.exit(caught === muts.length ? 0 : 1);
  }
  const bad = await run(MEO, MENH);
  const zb = await run(read('extension-zalo/zalo-meo-ai.js'), read('extension-zalo/ai-menh-tinh.js'), true);
  process.exit(bad || zb ? 1 : 0);
})();
