#!/usr/bin/env node
// Test (2026-12-12): ô "Hỏi AI" của panel Pancake AI (askPriceAi_) tra được 📦 TỒN KHO (ASK_STOCK → GAS tonKhoAsk) và 🔮 MỆNH theo NĂM hoặc NGÀY SINH ĐẦY ĐỦ (window.PkMenh = bản sao js/79, cùng CRM/Mèo AI), tính tại chỗ không gọi AI.
// Giá vẫn đi ASK_PRICE ("giá nhẫn bạc 2020" không bị hiểu thành năm sinh). Cần jsdom: NODE_PATH=/tmp/jd/node_modules node tools/test-pk-ask-stock-menh.js
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const pc = rd('extension-pancake/pancake-content.js');
function fn(name) { const i = pc.indexOf('function ' + name + '('); if (i < 0) throw new Error('thiếu ' + name); let d = 0, j = pc.indexOf('{', i); for (let k = j; k < pc.length; k++) { if (pc[k] === '{') d++; else if (pc[k] === '}' && --d === 0) return pc.slice(i, k + 1); } }
const kwLine = (pc.match(/^\s*const MENH_ASK_KW_ = .*$/m) || [''])[0];
ok(kwLine !== '', 'có danh sách từ khoá mệnh MENH_ASK_KW_');
const mf = JSON.parse(rd('extension-pancake/manifest.json'));
mf.content_scripts.forEach((g, i) => { const a = g.js.indexOf('ai-menh-tinh.js'), b = g.js.indexOf('pancake-content.js'); ok(a >= 0 && a < b, 'manifest nhóm ' + i + ': ai-menh-tinh.js nạp TRƯỚC pancake-content.js (PkMenh có sẵn cho ô Hỏi AI)'); });
ok(/type === "ASK_STOCK"/.test(rd('extension-pancake/pancake-background.js')), 'background có xử lý ASK_STOCK');

function mk() {
  const dom = new JSDOM('<body><div id="p"><input id="pk-ask-q"><div id="pk-price-ai"></div></div></body>', { runScripts: 'outside-only' });
  const w = dom.window; w.__msgs = []; w.__cbs = [];
  w.eval(rd('extension-pancake/ai-menh-tinh.js'));
  w.eval(rd('extension-pancake/than-so-hoc.js'));
  w.eval('var panelEl = document.getElementById("p"); var _priceAiSeq = 0; function menhBoxHtml(y){return "MENH-NAM-CU:"+y;} function menhYearValid(y){return /^\\d{4}$/.test(y)&&+y>=1900;} function escapeHtml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");} var PK_API_ERR="loi-api"; function safeSendMessage_(m, cb){ window.__msgs.push(m); window.__cbs.push(cb); }');
  w.eval(kwLine + '\n' + fn('_stripVNlocal_') + '\n' + fn('menhMau_') + '\n' + fn('menhSwatch_') + '\n' + fn('menhAskYear_') + '\n' + fn('menhAskParsed_') + '\n' + fn('menhPkBoxHtml_') + '\n' + fn('pkStockIntent_') + '\n' + fn('compactPriceText_') + '\n' + fn('askPriceAi_'));
  const $ = (id) => w.document.getElementById(id);
  w.ask = (q) => { $('pk-ask-q').value = q; w.__msgs.length = 0; w.__cbs.length = 0; w.askPriceAi_(); return $('pk-price-ai').innerHTML; };
  return w;
}
let w = mk(), h;
// ── MỆNH ──
h = w.ask('15/03/1990 mệnh gì');
ok(/Mệnh Kim/.test(h) && /Lộ Bàng Thổ|Lộ Bàng/.test(h) === false || /Mệnh /.test(h), 'ngày sinh đầy đủ → ra khối mệnh');
const r90 = w.PkMenh.tinh(1990, 3, 15);
ok(h.indexOf('Mệnh ' + r90.hanh) >= 0 && h.indexOf(r90.napAm) >= 0 && /âm lịch/.test(h) && /Đã tính theo ngày sinh/.test(h) && w.__msgs.length === 0, '15/03/1990: hành + nạp âm khớp PkMenh, có ngày âm lịch, KHÔNG gọi AI/GAS');
h = w.ask('sinh 15/01/1990 hợp màu gì'); ok(/trước Tết nên tính năm âm 1989/.test(h) && w.__msgs.length === 0, '15/01/1990 (trước Tết 27/01) → tính năm âm 1989 — điều chỉ năm dương không làm được');
h = w.ask('1995'); ok(/Mệnh Hỏa/.test(h) && /sinh năm 1995/.test(h) && /cần ngày sinh để biết trước\/sau Tết/.test(h) && w.__msgs.length === 0, 'chỉ gõ năm 1995 → Mệnh Hỏa (đúng nạp âm), nhắc cần ngày sinh');
h = w.ask('sinh năm 1985 mệnh gì'); ok(/Mệnh /.test(h) && !/MENH-NAM-CU/.test(h) && w.__msgs.length === 0, '"sinh năm 1985 mệnh gì" → dùng PkMenh mới (không rơi về hàm năm cũ)');
h = w.ask('15 tháng 3 năm 1990'); ok(/Mệnh Thổ/.test(h) && /Lộ Bàng Thổ/.test(h) && /sinh 15\/3\/1990/.test(h) && /Đã tính theo ngày sinh/.test(h) && !/cần ngày sinh/.test(h) && w.__msgs.length === 0, 'ngày viết chữ "15 tháng 3 năm 1990" (thư viện chung đã đọc được từ 2026-12-14) → ra mệnh THEO NGÀY SINH như gõ 15/03/1990, không gọi AI/GAS');
h = w.ask('nhẫn bạc 15 tháng 3 năm 1990'); ok(w.__msgs.length >= 1 && w.__msgs[w.__msgs.length - 1].type === 'ASK_PRICE', 'có tên SP kèm ngày viết chữ → vẫn hỏi GIÁ (không bị coi là hỏi mệnh)');
h = w.ask('giá nhẫn bạc 2020'); ok(w.__msgs.length === 1 && w.__msgs[0].type === 'ASK_PRICE', '"giá nhẫn bạc 2020" → vẫn hỏi GIÁ (không hiểu 2020 là năm sinh)');
h = w.ask('nhẫn bạc 15/03/1990'); ok(w.__msgs.length === 1 && w.__msgs[0].type === 'ASK_PRICE', 'có tên SP kèm ngày → không bị coi là hỏi mệnh');
// ── TỒN KHO ──
const stk = (q, txt) => { const hh = w.ask(q); const m = w.__msgs[0]; if (m && txt !== undefined && w.__cbs[0]) w.__cbs[0]({ ok: true, data: { text: txt } }); return { loading: hh, m, done: w.document.getElementById('pk-price-ai').innerHTML }; };
let x = stk('nhẫn bạc trơn còn hàng không', 'Nhẫn bạc trơn: còn 12 cái\nSize 12: còn 3');
ok(x.m && x.m.type === 'ASK_STOCK' && x.m.payload.q === 'nhẫn bạc trơn còn hàng không' && /Đang tra tồn kho/.test(x.loading), 'hỏi "còn hàng không" → gọi ASK_STOCK (không phải ASK_PRICE), hiện đang tra');
ok(/còn 12 cái/.test(x.done) && /white-space:pre-wrap/.test(x.done) && /pk-price-ai-copy/.test(x.done) && /sheet kho/.test(x.done), 'kết quả tồn kho hiện nguyên văn nhiều dòng + nút Copy + nguồn');
x = stk('tồn kho vòng thạch anh', 'ok'); ok(x.m && x.m.type === 'ASK_STOCK', '"tồn kho …" → ASK_STOCK');
x = stk('LMVM-10 còn mấy cái', 'ok'); ok(x.m && x.m.type === 'ASK_STOCK', 'mã có gạch + "còn" → ASK_STOCK');
x = stk('nhẫn 4 lá mẫu số 10 còn không?', 'ok'); ok(x.m && x.m.type === 'ASK_STOCK', '"… còn không?" cuối câu → ASK_STOCK');
x = stk('tồn kho 2020', 'ok'); ok(x.m && x.m.type === 'ASK_STOCK' && !/Mệnh/.test(x.done), 'mã toàn số 2020 + "tồn kho" → tra tồn, KHÔNG hiểu thành năm sinh');
x = stk('giá nhẫn bạc trơn size 12'); ok(x.m && x.m.type === 'ASK_PRICE', 'hỏi giá bình thường → vẫn ASK_PRICE');
w.ask('nhẫn bạc còn hàng không'); w.__cbs[0]({ ok: false, error: 'chờ deploy GAS' }); h = w.document.getElementById('pk-price-ai').innerHTML;
ok(/pk-price-ai-err/.test(h) && /Không tra được tồn kho/.test(h) && /chờ deploy GAS/.test(h), 'lỗi tra tồn → báo rõ lý do');
w.ask('nhẫn bạc còn hàng không'); w.__cbs[0]({ ok: true, data: { text: '' } }); ok(/Chưa rõ mặt hàng/.test(w.document.getElementById('pk-price-ai').innerHTML), 'GAS trả rỗng → gợi ý gõ rõ tên');
w.ask('<b>x</b> còn hàng không'); w.__cbs[0]({ ok: true, data: { text: '<img src=x onerror=1> còn 1' } }); ok(!/<img/.test(w.document.getElementById('pk-price-ai').innerHTML), 'chống chèn HTML trong kết quả tồn');
// trả lời cũ về muộn không đè câu mới
w.ask('nhẫn bạc còn hàng không'); const late = w.__cbs[0]; w.ask('chỉ số 29/03/1993'); late({ ok: true, data: { text: 'TRẢ LỜI CŨ' } });
ok(/Chỉ số: 2 · 3 · 4/.test(w.document.getElementById('pk-price-ai').innerHTML) && !/TRẢ LỜI CŨ/.test(w.document.getElementById('pk-price-ai').innerHTML), 'tồn kho trả về muộn không ghi đè câu hỏi mới');
h = w.ask('chỉ số 15/03/1992'); ok(/Chỉ số/.test(h) && w.__msgs.length === 0, 'chỉ số vẫn chạy trước mệnh/tồn như cũ');
// ── dự phòng khi chưa nạp PkMenh ──
w.window.PkMenh = undefined; h = w.ask('1990'); ok(/MENH-NAM-CU:1990/.test(h) && w.__msgs.length === 0, 'chưa nạp PkMenh → rơi về hàm mệnh theo năm cũ, không lỗi');
h = w.ask('15/03/1990 mệnh gì'); ok(w.__msgs.length === 1 && w.__msgs[0].type === 'ASK_PRICE', 'chưa nạp PkMenh + ngày đầy đủ → đường cũ (không treo)');
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL PK-ASK-STOCK-MENH TESTS PASSED'); process.exit(bad ? 1 : 0);
