#!/usr/bin/env node
// Test (2026-12-10): Pancake AI — "🔢 Chỉ số": (1) ô ngày sinh tự hiện chỉ số (#pk-chiso-box trong updateMenhBadge_); (2) ô hỏi nhận "chỉ số 15/03/1992" (askPriceAi_) tính tại chỗ, không gọi AI; (3) than-so-hoc.js = bản sao nguyên văn js/79-c và manifest nạp TRƯỚC pancake-content. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const pc = rd('extension-pancake/pancake-content.js');
function fn(name) { const i = pc.indexOf('function ' + name + '('); if (i < 0) throw new Error('thiếu ' + name); let d = 0, j = pc.indexOf('{', i); for (let k = j; k < pc.length; k++) { if (pc[k] === '{') d++; else if (pc[k] === '}' && --d === 0) return pc.slice(i, k + 1); } }
ok(rd('extension-pancake/than-so-hoc.js') === rd('js/79-c-than-so-hoc.js'), 'extension-pancake/than-so-hoc.js = bản sao NGUYÊN VĂN js/79-c-than-so-hoc.js');
const mf = JSON.parse(rd('extension-pancake/manifest.json'));
mf.content_scripts.forEach((g, i) => { const a = g.js.indexOf('than-so-hoc.js'), b = g.js.indexOf('pancake-content.js'); ok(a >= 0 && a < b, 'manifest nhóm ' + i + ': than-so-hoc.js nạp TRƯỚC pancake-content.js'); });
ok(/id="pk-chiso-box"/.test(pc), 'form khách có khối #pk-chiso-box');
const dom = new JSDOM('<body><div id="p"><input id="pk-birthday" type="date"><input id="pk-birthyear"><div id="pk-menh-box"></div><div id="pk-chiso-box"></div><input id="pk-ask-q"><div id="pk-price-ai"></div></div></body>', { runScripts: 'outside-only' });
const w = dom.window; let sent = 0;
w.eval(rd('extension-pancake/than-so-hoc.js'));
w.eval('var panelEl = document.getElementById("p"); var _priceAiSeq = 0; function menhBoxHtml(){return "MENH";} function menhYearValid(y){return /^\\d{4}$/.test(y)&&+y>=1900;} function escapeHtml(s){return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;");} var PK_API_ERR="err"; function safeSendMessage_(){ window.__sent=(window.__sent||0)+1; }');
w.eval(((pc.match(/^\s*const MENH_ASK_KW_ = .*$/m) || [''])[0]) + '\n' + fn('_stripVNlocal_') + '\n' + fn('menhMau_') + '\n' + fn('menhSwatch_') + '\n' + fn('menhAskYear_') + '\n' + fn('menhAskParsed_') + '\n' + fn('menhPkBoxHtml_') + '\n' + fn('pkStockIntent_') + '\n' + fn('updateMenhBadge_') + '\n' + fn('askPriceAi_'));   // + hàm mệnh/tồn kho mới của ô Hỏi AI (2026-12-12)
const $ = (id) => w.document.getElementById(id);
const setDate = (v) => { $('pk-birthday').value = v; w.updateMenhBadge_(); return $('pk-chiso-box').innerHTML; };
let h = setDate('1993-03-29'); ok(/Ngày <b>2<\/b> · Tháng <b>3<\/b> · Năm <b>4<\/b>/.test(h) && /Chỉ số đường đời: <b>9<\/b>/.test(h) && /Chỉ số năm 2027: <b>11<\/b>/.test(h), 'điền 29/03/1993 → 2 · 3 · 4 + đường đời 9 + chỉ số năm 2027 = 11');
h = setDate('1999-12-15'); ok(/Ngày <b>6<\/b> · Tháng <b>3<\/b> · Năm <b>1<\/b>/.test(h), 'đổi ngày → tự cập nhật 6 · 3 · 1');
h = setDate(''); ok(h === '', 'xoá ngày → mất khối chỉ số');
$('pk-birthyear').value = '1995'; h = setDate(''); ok(h === '', 'chỉ có năm → không hiện chỉ số');
const ask = (q) => { $('pk-ask-q').value = q; w.askPriceAi_(); return $('pk-price-ai').innerHTML; };
h = ask('chỉ số 29/03/1993'); ok(/Chỉ số: 2 · 3 · 4/.test(h) && !/giữ nguyên/.test(h) && !w.__sent, 'hỏi "chỉ số 29/03/1993" → kết quả, KHÔNG gọi AI');
h = ask('chỉ số 29/03/1993'); ok(/Chỉ số đường đời: 9/.test(h) && /Chỉ số năm 2027: 11/.test(h) && /2\+0\+2\+7 = 11 → 1\+1 = 2/.test(h), 'ô hỏi Pancake: đường đời 9, năm thế giới rút 2, chỉ số năm 2027 = 11');
  h = ask('Thần số học 15/12/1999'); ok(/Chỉ số: 6 · 3 · 1/.test(h) && /28 → 2\+8 = 10 → 1\+0 = 1/.test(h), 'từ khoá "thần số học" cũng nhận, hiện đủ các bước');
h = ask('chỉ số'); ok(/pk-price-ai-err/.test(h) && /Gõ kèm ngày sinh/.test(h), 'có từ khoá mà thiếu ngày → hướng dẫn');
h = ask('chỉ số 31/02/1990'); ok(/pk-price-ai-err/.test(h) && /không hợp lệ/.test(h) && !/Chỉ số: /.test(h), 'ngày sai → báo lỗi');
h = ask('15/03/1992'); ok(!/Chỉ số/.test(h) && w.__sent === 1, 'chỉ gõ ngày, không có từ khoá → đi đường cũ (hỏi AI), không tự trả chỉ số');
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL CHISO-PANCAKE TESTS PASSED'); process.exit(bad ? 1 : 0);
