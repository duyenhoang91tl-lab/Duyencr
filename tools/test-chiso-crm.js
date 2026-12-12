#!/usr/bin/env node
// Test (2026-12-10): CRM — hồ sơ khách tự hiện "🔢 Chỉ số" khi điền đủ ngày/tháng/năm sinh (ô #cs-birthday), xoá ngày → mất; chỉ có năm → không hiện. Chạy NGUYÊN hàm _bdayUiSync_ của js/04 + thư viện thật. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..');
const rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const j04 = rd('js/04-fn-synczalophonesettingsfromgas.js'), j03 = rd('js/03-fn-refreshopendptab.js'), idx = rd('index.html');
function fn(src, name) { const i = src.indexOf('function ' + name + '('); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } }
ok(/<script src="js\/79-c-than-so-hoc\.js/.test(idx), 'index.html nạp js/79-c-than-so-hoc.js');
ok(/id="cs-chiso-box"[^>]*>\$\{typeof chiSoBoxHtml_ === 'function' \? chiSoBoxHtml_\(care\.birthday\) : ''\}/.test(j03), 'hồ sơ khách có khối #cs-chiso-box dựng sẵn từ care.birthday');
const dom = new JSDOM('<body><input id="cs-birthday" type="date"><input id="cs-birthyear"><div id="cs-menh-box"></div><div id="cs-chiso-box"></div></body>', { runScripts: 'outside-only' });
const w = dom.window;
w.eval(rd('js/79-c-than-so-hoc.js')); w.eval('function menhBoxHtml(){return "";}'); w.eval(fn(j04, '_bdayUiSync_'));
const set = (v) => { w.document.getElementById('cs-birthday').value = v; w._bdayUiSync_(); return w.document.getElementById('cs-chiso-box').innerHTML; };
let h = set('1993-03-29'); ok(/Ngày <b>2<\/b> · Tháng <b>3<\/b> · Năm <b>4<\/b>/.test(h) && /Chỉ số đường đời: <b>9<\/b>/.test(h) && /Chỉ số năm 2027: <b>11<\/b>/.test(h), 'điền 29/03/1993 → 2 · 3 · 4 (cụm rút hết về 1 chữ số) + đường đời 9 + chỉ số năm 2027 = 11');
h = set('1999-12-15'); ok(/Ngày <b>6<\/b> · Tháng <b>3<\/b> · Năm <b>1<\/b>/.test(h), 'đổi sang 15/12/1999 → 6 · 3 · 1 (tự cập nhật)');
h = set(''); ok(h === '', 'xoá ngày sinh → khối chỉ số biến mất');
w.document.getElementById('cs-birthyear').value = '1995'; h = set(''); ok(h === '', 'chỉ có năm sinh → không hiện chỉ số');
w.eval('chiSoBoxHtml_ = undefined;'); h = set('1993-03-29'); ok(h === '', 'thiếu thư viện → không lỗi, để trống');
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL CHISO-CRM TESTS PASSED'); process.exit(bad ? 1 : 0);
