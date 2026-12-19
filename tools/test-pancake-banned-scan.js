#!/usr/bin/env node
// Test nut "🚫 Quet tu cam" (Pancake AI, 2026-10-21): (A) GAS scanBannedText_ dung bo phat hien that cua giam sat chat; (B) UI extension (jsdom).
// (B) can jsdom (thieu thi tu bo qua phan B). Chay: node tools/test-pancake-banned-scan.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const gas = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ext = fs.readFileSync(path.join(__dirname, '..', 'extension-pancake', 'pancake-content.js'), 'utf8');
const bg = fs.readFileSync(path.join(__dirname, '..', 'extension-pancake', 'pancake-background.js'), 'utf8');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL', m); } else console.log('ok  ', m); };
function fnSrc(src, name, indent) {
  const i = src.indexOf((indent || '') + 'function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name);
  let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); }
}
// ---------- A: server ----------
const names = ['_stripVN_', '_cvNorm_', '_cvHasVN_', '_cvStrip_', '_cvWordCh_', '_cvFindPhrase_', '_cvSplitCsv_', '_cvCompile_', 'cvDetect_', 'scanBannedText_'];
let code = names.map(n => fnSrc(gas, n)).join('\n');
const list = [{ tuCam: 'Thỉnh', thayThe: 'mời' }, { tuCam: 'lộc', thayThe: 'TL' }, { tuCam: 'thiên lộc', thayThe: 'TL' }];
const ctx = { _cvBannedCompiled_: null, String, Object, Array, JSON, Error };
vm.createContext(ctx); vm.runInContext(code, ctx);
ctx._cvBannedCompiled_ = () => ctx._cvCompile_(list, '');
const W = r => r.hits.map(h => h.word).join('|');
ok(W(ctx.scanBannedText_('Dạ em xin Thỉnh vòng về nhà ạ')) === 'Thỉnh', 'co "Thỉnh" -> bat');
ok(W(ctx.scanBannedText_('dạ em xin thỉnh vòng')) === 'Thỉnh', 'khong phan biet hoa/thuong');
ok(W(ctx.scanBannedText_('em xin thinh vong ve nha')) === 'Thỉnh', 'go KHONG DAU (thinh) van bat');
ok(ctx.scanBannedText_('Dạ chào anh chị ạ').hits.length === 0 && ctx.scanBannedText_('Dạ chào anh chị ạ').ok === true, 'tin sach -> hits rong');
ok(ctx.scanBannedText_('   ').hits.length === 0, 'chuoi trong -> khong bat');
ok(W(ctx.scanBannedText_('vòng thiên lộc')) === 'thiên lộc', 'cum dai nuot cum ngan ("thiên lộc" khong bao them "lộc")');
ok(ctx.scanBannedText_('thịnh vượng').hits.length === 0, '"thịnh" (tu khac) KHONG bi bat nham thanh "Thỉnh"');
ok(ctx.scanBannedText_('x'.repeat(9000) + ' Thỉnh').hits.length === 0, 'cat tai 5000 ky tu (khong treo)');
ctx._cvBannedCompiled_ = () => { throw new Error('sheet loi'); };
const er = ctx.scanBannedText_('abc'); ok(er.ok === false && /sheet loi/.test(er.error), 'loi doc danh sach -> ok:false + thong bao, khong nem loi');
ok(/if \(action === 'scanBanned'\)\s+return jsonOut_\(scanBannedText_\(data\.text\)\)/.test(gas), 'doPost co action scanBanned');
ok(/msg\?\.type === "SCAN_BANNED"[\s\S]{0,400}action: "scanBanned"/.test(bg), 'background co handler SCAN_BANNED -> action scanBanned');
// ---------- B: UI ----------
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/jt/node_modules/jsdom')); } catch (e2) { console.log('SKIP phan B: chua cai jsdom'); process.exit(fail ? 1 : 0); } }
const uiNames = ['_readDraftText_', '_banWarnHtml_', 'scanBannedDraft_'];
const uiCode = uiNames.map(n => fnSrc(ext, n, '  ')).join('\n');
function mk(draft, resp, box) {
  const dom = new JSDOM('<!doctype html><body><div id="pk-ai-panel"><button id="pk-ban-btn">🚫 Quét từ cấm</button><div id="pk-ban-result" style="display:none"></div></div>' +
    (box === 'ta' ? '<textarea id="rb"></textarea>' : box === 'ce' ? '<div id="rb" contenteditable="true"></div>' : '') + '</body>', { runScripts: 'outside-only' });
  const w = dom.window, d = w.document; const rb = d.getElementById('rb');
  if (rb && draft != null) { if (box === 'ta') rb.value = draft; else Object.defineProperty(rb, 'innerText', { value: draft, configurable: true }); }
  w.panelEl = d.getElementById('pk-ai-panel'); w.sent = null;
  w._slashGetChatBox_ = () => rb || null; w._lastEditableEl_ = null; w.PK_API_ERR = 'Lỗi API';
  w.escapeHtml = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  w.safeSendMessage_ = (m, cb) => { w.sent = m; cb(resp); };
  w.eval('const panelEl = window.panelEl; let _lastEditableEl_ = window._lastEditableEl_; const _slashGetChatBox_ = window._slashGetChatBox_; const escapeHtml = window.escapeHtml; const safeSendMessage_ = window.safeSendMessage_; const PK_API_ERR = window.PK_API_ERR;\n' + uiCode + '\nwindow.run = scanBannedDraft_;');
  return { w, out: d.getElementById('pk-ban-result'), btn: d.getElementById('pk-ban-btn') };
}
let t = mk('Dạ em xin Thỉnh vòng ạ', { ok: true, data: { hits: [{ word: 'Thỉnh', thayThe: '' }] } }, 'ta'); t.w.run();
ok(t.w.sent && t.w.sent.type === 'SCAN_BANNED' && t.w.sent.payload.text === 'Dạ em xin Thỉnh vòng ạ', 'gui dung noi dung o tra loi (textarea)');
ok(t.out.textContent === '⚠️ Từ cấm “Thỉnh” không được phép sử dụng nhé!', 'canh bao dung cau Duyen yeu cau: ' + t.out.textContent);
ok(t.out.className === 'pk-ban-warn' && t.out.style.display !== 'none' && t.btn.disabled === false, 'hien khung do + nut bam lai duoc');
t = mk('Thỉnh lộc', { ok: true, data: { hits: [{ word: 'Thỉnh', thayThe: 'mời' }, { word: 'lộc', thayThe: '' }] } }, 'ce'); t.w.run();
ok(/Từ cấm “Thỉnh”, “lộc” không được phép/.test(t.out.textContent) && /Thỉnh” → mời/.test(t.out.textContent), 'nhieu tu (contenteditable) + goi y thay the');
t = mk('Dạ chào chị', { ok: true, data: { hits: [] } }, 'ta'); t.w.run();
ok(t.out.className === 'pk-ban-ok' && /Không có từ cấm/.test(t.out.textContent), 'tin sach -> bao xanh');
t = mk('   ', { ok: true, data: { hits: [] } }, 'ta'); t.w.run();
ok(t.w.sent === null && /trống/.test(t.out.textContent), 'o trong -> khong goi server, nhac go tin');
t = mk(null, null, null); t.w.run();
ok(t.w.sent === null && /Không tìm thấy ô soạn tin/.test(t.out.textContent), 'khong thay o tra loi -> nhac, khong goi server');
t = mk('abc', { ok: false, error: 'Chưa cấu hình URL Web App GAS.' }, 'ta'); t.w.run();
ok(t.out.className === 'pk-ban-info' && /Không quét được từ cấm: Chưa cấu hình/.test(t.out.textContent), 'loi mang/GAS -> bao ro, KHONG bao "sach"');
t = mk('<img src=x onerror=1>Thỉnh', { ok: true, data: { hits: [{ word: '<b>x</b>', thayThe: '' }] } }, 'ta'); t.w.run();
ok(t.out.innerHTML.indexOf('<b>') < 0, 'tu tra ve duoc escape (khong chen HTML)');

// ── Bổ sung 2026-12-19 (Duyên: "Pancake quét từ cấm mục chat không hoạt động"): ô soạn tin bị chọn/đọc sai, phản hồi không về, extension vừa nạp lại, lỗi thật bị che ──
// mk2: DOM tuỳ ý. o.slash = id ô trả về bởi _slashGetChatBox_ (hoặc null), o.last = id ô focus gần nhất, o.active = id ô đang focus,
// o.respond(m, cb) = giả lập background (không gọi cb = phản hồi KHÔNG BAO GIỜ về), o.inv = extension bị vô hiệu hoá.
function mk2(o) {
  const dom = new JSDOM('<!doctype html><body><div id="pk-ai-panel"><button id="pk-ban-btn">🚫 Quét từ cấm</button><div id="pk-ban-result" style="display:none"></div>' + (o.panelHtml || '') + '</div>' + o.html + '</body>', { runScripts: 'outside-only' });
  const w = dom.window, d = w.document, g = id => (id ? d.getElementById(id) : null);
  w.panelEl = d.getElementById('pk-ai-panel'); w.sent = []; w.timers = [];
  w._slashGetChatBox_ = () => g(o.slash); w._lastEditableEl_ = g(o.last); w.PK_API_ERR = 'Lỗi API'; w._extInvalidated = !!o.inv;
  w.escapeHtml = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  w.safeSendMessage_ = (m, cb) => { w.sent.push(m); if (o.respond) o.respond(m, cb); };
  w.setTimeout = (fn, ms) => { w.timers.push({ fn, ms }); return w.timers.length; }; w.clearTimeout = () => {};
  if (o.active) g(o.active).focus();
  w.eval('const panelEl = window.panelEl; let _lastEditableEl_ = window._lastEditableEl_; let _extInvalidated = window._extInvalidated; const _slashGetChatBox_ = window._slashGetChatBox_; const escapeHtml = window.escapeHtml; const safeSendMessage_ = window.safeSendMessage_; const PK_API_ERR = window.PK_API_ERR;\n' + uiCode + '\nwindow.run = scanBannedDraft_; window.read = _readDraftText_;');
  return { w, out: d.getElementById('pk-ban-result'), btn: d.getElementById('pk-ban-btn') };
}
const clean = (m, cb) => cb({ ok: true, data: { hits: [] } });
// 1) selector trỏ vào KHUNG BỌC NGOÀI chứa textarea → đọc chữ của ô bên trong (trước đây innerText của khung bọc = rỗng → luôn báo "đang trống")
let u = mk2({ html: '<div id="wrap"><span>Aa</span><textarea id="inner"></textarea></div>', slash: 'wrap', respond: clean }); u.w.document.getElementById('inner').value = 'Dạ em xin Thỉnh vòng';
u.w.run(); ok(u.w.sent.length === 1 && u.w.sent[0].payload.text === 'Dạ em xin Thỉnh vòng', 'selector trỏ khung bọc ngoài → lấy chữ của textarea bên trong: ' + JSON.stringify(u.w.sent[0] && u.w.sent[0].payload));
u = mk2({ html: '<div id="wrap"><div id="ce" contenteditable="true">Tin trong ô contenteditable</div></div>', slash: 'wrap', respond: clean }); u.w.run();
ok(u.w.sent.length === 1 && /contenteditable/.test(u.w.sent[0].payload.text), 'khung bọc ngoài chứa contenteditable → đọc đúng ô gõ');
// 2) ô theo selector trống nhưng ô focus gần nhất có chữ → dùng ô có chữ (selector Pancake đổi/lệch)
u = mk2({ html: '<textarea id="sel"></textarea><textarea id="real"></textarea><textarea id="other"></textarea>', slash: 'sel', last: 'real', respond: clean }); u.w.document.getElementById('real').value = 'Chữ ở ô thật'; u.w.document.getElementById('other').value = 'Ô khác trên trang có chữ dài hơn rất nhiều so với ô thật'; u.w.run();
ok(u.w.sent.length === 1 && u.w.sent[0].payload.text === 'Chữ ở ô thật', 'ô theo selector trống nhưng ô focus gần nhất có chữ → ưu tiên ô focus gần nhất (không phải ô dài nhất trang)');
u = mk2({ html: '<textarea id="sel"></textarea><textarea id="act"></textarea><textarea id="other"></textarea>', slash: 'sel', active: 'act', respond: clean }); u.w.document.getElementById('act').value = 'Ô đang focus'; u.w.document.getElementById('other').value = 'Ô khác trên trang có chữ dài hơn rất nhiều so với ô đang focus'; u.w.run();
ok(u.w.sent.length === 1 && u.w.sent[0].payload.text === 'Ô đang focus', 'ô selector trống, không có ô focus gần nhất → dùng ô ĐANG focus (ưu tiên hơn ô dài nhất)');
// 3) selector không ra gì, không ô nào được ghi nhận focus nhưng có ô gõ hiển thị đang có chữ → vẫn tìm ra; ô ẨN bị bỏ qua
u = mk2({ html: '<textarea id="hid" style="display:none">chữ ẩn rất dài rất dài rất dài rất dài</textarea><textarea id="vis">tin đang soạn</textarea>', respond: clean }); u.w.document.getElementById('hid').value = 'chữ ẩn rất dài rất dài rất dài rất dài'; u.w.document.getElementById('vis').value = 'tin đang soạn'; u.w.run();
ok(u.w.sent.length === 1 && u.w.sent[0].payload.text === 'tin đang soạn', 'cuối cùng tìm ô gõ đang có chữ trên trang; ô ẩn (display:none) bị bỏ qua');
// 4) ô trong panel KHÔNG bị quét nhầm
u = mk2({ html: '', respond: clean }); const pin = u.w.document.createElement('textarea'); pin.value = 'ô của panel'; u.w.panelEl.appendChild(pin); u.w.run();
ok(u.w.sent.length === 0 && /Không tìm thấy ô soạn tin/.test(u.out.textContent), 'ô gõ nằm trong panel không bị quét nhầm');
{ const v = mk2({ html: '', panelHtml: '<textarea id="pin2"></textarea>', last: 'pin2', respond: clean }); v.w.document.getElementById('pin2').value = 'ô của panel'; v.w.run();
  ok(v.w.sent.length === 0, 'ô trong panel được ghi nhận là "focus gần nhất" cũng KHÔNG bị quét nhầm'); }
// 5) PHẢN HỒI KHÔNG BAO GIỜ VỀ: nút không được kẹt "Đang quét…"
u = mk2({ html: '<textarea id="t">Dạ chào</textarea>', slash: 't' }); u.w.document.getElementById('t').value = 'Dạ chào'; u.w.run();
ok(u.btn.disabled === true && /Đang quét/.test(u.btn.textContent) && u.w.timers.length === 1 && u.w.timers[0].ms === 20000, 'đang chờ: nút khoá + hẹn giờ 20 giây');
u.w.timers[0].fn();
ok(u.btn.disabled === false && /Quét từ cấm/.test(u.btn.textContent) && /F5/.test(u.out.textContent) && u.out.className === 'pk-ban-info', 'hết 20 giây không có phản hồi → nút dùng lại được + báo bấm F5, KHÔNG báo "sạch"');
// phản hồi về trễ sau khi đã báo hết giờ → bị bỏ qua (không ghi đè)
{ let late; const v = mk2({ html: '<textarea id="t"></textarea>', slash: 't', respond: (m, cb) => { late = cb; } }); v.w.document.getElementById('t').value = 'abc'; v.w.run(); v.w.timers[0].fn(); late({ ok: true, data: { hits: [] } });
  ok(v.out.className === 'pk-ban-info' && !/Không có từ cấm/.test(v.out.textContent), 'phản hồi trễ sau khi hết giờ không ghi đè thông báo'); }
// 6) extension vừa nạp lại: báo ngay, không gửi gì, không kẹt
u = mk2({ html: '<textarea id="t"></textarea>', slash: 't', inv: true, respond: clean }); u.w.document.getElementById('t').value = 'abc'; u.w.run();
ok(u.w.sent.length === 0 && /F5/.test(u.out.textContent) && u.btn.disabled === false, 'extension bị vô hiệu hoá → báo F5 ngay, không gửi, nút không khoá');
// 7) lỗi thật không bị che bởi "Lỗi API"
u = mk2({ html: '<textarea id="t"></textarea>', slash: 't', respond: (m, cb) => cb({ ok: false, error: 'Lỗi API', errorRaw: 'Khong quet duoc tu cam: sheet loi' }) }); u.w.document.getElementById('t').value = 'abc'; u.w.run();
ok(/Không quét được từ cấm: Lỗi API/.test(u.out.textContent) && /sheet loi/.test(u.out.textContent), 'lỗi từ GAS hiện kèm chi tiết thật, không chỉ "Lỗi API": ' + u.out.textContent);
u = mk2({ html: '<textarea id="t"></textarea>', slash: 't', respond: (m, cb) => cb({ ok: false, error: 'Chưa cấu hình URL Web App GAS.', errorRaw: 'Chưa cấu hình URL Web App GAS.' }) }); u.w.document.getElementById('t').value = 'abc'; u.w.run();
ok(!/\(.*Chưa cấu hình.*\)/.test(u.out.textContent), 'chi tiết trùng với thông báo chính thì không lặp lại');
u = mk2({ html: '<textarea id="t"></textarea>', slash: 't', respond: (m, cb) => cb({ ok: false, error: 'Lỗi API', errorRaw: '<img src=x onerror=alert(1)>' }) }); u.w.document.getElementById('t').value = 'abc'; u.w.run();
ok(u.out.innerHTML.indexOf('<img') < 0, 'chi tiết lỗi được escape (không chèn HTML)');
// 8) báo sạch có kèm số ký tự đã quét (CS thấy nút THẬT SỰ đã đọc tin)
u = mk2({ html: '<textarea id="t"></textarea>', slash: 't', respond: clean }); u.w.document.getElementById('t').value = '  Dạ chào chị  '; u.w.run();
ok(u.out.className === 'pk-ban-ok' && /\(11 ký tự đã quét\)/.test(u.out.textContent), 'báo sạch kèm số ký tự đã quét: ' + u.out.textContent);
process.exit(fail ? 1 : 0);
