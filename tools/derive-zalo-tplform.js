#!/usr/bin/env node
// SINH trình soạn KHỐI mẫu tin của Zalo AI từ openTplForm_ của Pancake AI (B5c, 2026-12-14, Duyên chốt làm; quy tắc song song 2 extension).
//   node tools/derive-zalo-tplform.js          → ghi vùng <<ZAI-TPLFORM>> trong extension-zalo/zalo-content.js + vùng CSS trong zalo-content.css
//   node tools/derive-zalo-tplform.js --check  → báo lệch (CI/phiên sau) — sửa Pancake rồi chạy lại, ĐỪNG sửa tay vùng sinh.
// Lệnh "nền" của Pancake (safeSendMessage_) đổi sang _zaiTplCall_ (Zalo gọi thẳng GAS, không service worker).
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const P = rd('extension-pancake/pancake-content.js'), PC = rd('extension-pancake/pancake-content.css');
let Z = rd('extension-zalo/zalo-content.js'), ZC = rd('extension-zalo/zalo-content.css');
const check = process.argv.includes('--check');
const die = (m) => { console.error('LOI derive-zalo-tplform:', m); process.exit(1); };
function rep(s, a, b, n) { const c = s.split(a).length - 1; if (c !== (n || 1)) die('mốc "' + String(a).slice(0, 70) + '" gặp ' + c + ' lần (cần ' + (n || 1) + ') — Pancake đã đổi? cập nhật script'); return s.split(a).join(b); }
function rx(s, re, b, n) { const c = (s.match(re) || []).length; if (c !== n) die('regex ' + re + ' gặp ' + c + ' lần (cần ' + n + ')'); return s.replace(re, b); }
function fnSrc(src, name) { let i = src.indexOf('function ' + name + '('); if (i < 0) die('không thấy ' + name); let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); } die('không đóng ' + name); }

// ── JS: thân cửa sổ nổi (từ "host.innerHTML = ''" đến hết hàm) ──
const fnStart = P.indexOf('  function openTplForm_(t) {'); if (fnStart < 0) die('không thấy openTplForm_');
const bodyStart = P.indexOf("    host.innerHTML = '';\n    const oldOvl", fnStart); if (bodyStart < 0) die('không thấy đầu cửa sổ nổi');
const fnEnd = P.indexOf('\n  }\n', bodyStart); if (fnEnd < 0) die('không thấy cuối openTplForm_');
let body = P.slice(bodyStart, fnEnd);
body = rep(body, 'pk-tplm', 'zai-tplm', body.split('pk-tplm').length - 1);
body = rx(body, /(?<![A-Za-z_])escapeHtml\(/g, 'escHtml(', (body.match(/(?<![A-Za-z_])escapeHtml\(/g) || []).length);
body = rep(body, "createdBy: settings.csName || ''", "createdBy: _currentCS || ''");
body = rep(body, 'setStatus(', '_zaiTplStatus_(');
body = rep(body, 'PK_API_ERR', 'ZAI_API_ERR', 2);
body = rx(body, /(?<![A-Za-z_])_tplMeta_\(/g, '_zaiTplMeta_(', (body.match(/(?<![A-Za-z_])_tplMeta_\(/g) || []).length);
body = rx(body, /(?<![A-Za-z_])tplBlocks_\(/g, 'zaiTplLines_(', 1);
body = rx(body, /(?<![A-Za-z_])blocksToContent_\(/g, 'zaiBlocksToContent_(', 1);
body = rx(body, /(?<![A-Za-z_])TPL_ADDR_DEFAULT_/g, 'ZAI_TPL_ADDR_DEFAULT_', 1);
body = rep(body, 'loadMsgTemplates_();', 'loadMsgTemplatesZai_();');
// tải tệp lên: safeSendMessage_ → _zaiTplCall_
body = rep(body, "const data = await new Promise((res, rej) => safeSendMessage_({ type: 'UPLOAD_TEMPLATE_FILE', payload: { base64, name: pr.name, mime: pr.mime || mime } }, (resp) => (resp && resp.ok && resp.data && resp.data.url ? res(resp.data) : rej(new Error((resp && resp.error) || ZAI_API_ERR)))));",
  "const data = await _zaiTplCall_('UPLOAD_TEMPLATE_FILE', { base64, name: pr.name, mime: pr.mime || mime }).then((resp) => { if (resp && resp.ok && resp.data && resp.data.url) return resp.data; throw new Error((resp && resp.error) || ZAI_API_ERR); });");
// lưu: safeSendMessage_ → _zaiTplCall_ (Promise)
body = rep(body, "safeSendMessage_({ type: 'SAVE_MESSAGE_TEMPLATE', payload: {", "_zaiTplCall_('SAVE_MESSAGE_TEMPLATE', {");
body = rep(body, "} }, (resp) => {", "}).then((resp) => {");
// bảng giá (gợi ý nhóm/tên SP): tên hàm của Zalo
body = rx(body, /(?<![A-Za-z_])_imgFlatItems/g, '_zaiTplCatalog_', 2);
body = rx(body, /(?<![A-Za-z_])ensureTplCatalog_\(/g, 'zaiEnsureTplCatalog_(', 1);
body = rx(body, /\.sort\(_vnSort_\)/g, '.sort(_zaiVnSort_)', 2);
body = rx(body, /(?<![A-Za-z_])_itemNames_\(/g, '_zaiItemNames_(', (body.match(/(?<![A-Za-z_])_itemNames_\(/g) || []).length);
body = rx(body, /(?<![A-Za-z_])_fold_\(/g, 'zaiFold_(', (body.match(/(?<![A-Za-z_])_fold_\(/g) || []).length);
for (const bad of ['safeSendMessage_', 'settings.', 'panelEl', 'pk-', 'escapeHtml', 'setStatus', '_tplMeta_', 'loadMsgTemplates_']) if (body.indexOf(bad) >= 0) die('còn sót "' + bad + '" trong bản sinh');

const addr = (P.match(/(?:const|let|var) TPL_ADDR_DEFAULT_ = ([^\n]*);/) || [])[1]; if (!addr) die('không thấy TPL_ADDR_DEFAULT_');
const b2c = fnSrc(P, 'blocksToContent_').replace('function blocksToContent_(', 'function zaiBlocksToContent_(');
const BEGIN = '  // <<ZAI-TPLFORM-BEGIN>>', END = '  // <<ZAI-TPLFORM-END>>';
const gen = BEGIN + ' — SINH TỰ ĐỘNG từ openTplForm_ (pancake-content.js) bằng tools/derive-zalo-tplform.js — ĐỪNG sửa tay\n' +
  '  const ZAI_TPL_ADDR_DEFAULT_ = ' + addr + ';\n' +
  '  ' + b2c + '\n' +
  '  function zaiTplBlockForm_(t, host) {\n' + body + '\n  }\n' + END;
const zi = Z.indexOf(BEGIN), ze = Z.indexOf(END);
if (zi < 0 || ze < 0) die('thiếu mốc ' + BEGIN + ' / ' + END + ' trong zalo-content.js (đặt 2 dòng mốc trước openTplFormZai_ rồi chạy lại)');
const Z2 = Z.slice(0, zi) + gen + Z.slice(ze + END.length);

// ── CSS: các luật .pk-tplm* (khối, chip, menu biến…) ──
const cl = PC.split('\n'); const first = cl.findIndex((l) => l.indexOf('.pk-tplm-ovl {') >= 0); if (first < 0) die('không thấy CSS .pk-tplm-ovl');
let last = first; cl.forEach((l, i) => { if (l.indexOf('pk-tplm') >= 0) last = i; });
const cssBlk = cl.slice(first, last + 1).filter((l) => !/\.pk-img-|Tìm ảnh sản phẩm/.test(l) && !/^\s*$/.test(l)).join('\n').split('pk-tplm').join('zai-tplm');
if (/\bpk-/.test(cssBlk)) die('CSS còn sót pk-');
const CB = '/* <<ZAI-TPLFORM-CSS-BEGIN>> — SINH TỰ ĐỘNG từ .pk-tplm* của pancake-content.css (tools/derive-zalo-tplform.js) — ĐỪNG sửa tay */', CE = '/* <<ZAI-TPLFORM-CSS-END>> */';
let ZC2; const ci = ZC.indexOf(CB.slice(0, 30)), ce = ZC.indexOf(CE);
if (ci < 0 || ce < 0) ZC2 = ZC.replace(/\s*$/, '\n') + '\n' + CB + '\n' + cssBlk + '\n' + CE + '\n';
else ZC2 = ZC.slice(0, ci) + CB + '\n' + cssBlk + '\n' + ZC.slice(ce);

// ── TEST: sinh tools/test-zai-tplform.js từ tools/test-pk-tpl-modal.js (cùng kịch bản DOM + phá thử; chỉ đổi phần dựng môi trường sang tên hàm của Zalo) ──
let T = rd('tools/test-pk-tpl-modal.js');
const tb = T.indexOf('function build(src, dom) {'), te = T.indexOf('function pure(api) {'); if (tb < 0 || te < 0) die('test-pk-tpl-modal.js đổi cấu trúc (build/pure)');
const ZBUILD = `function build(src, dom) {
  const helpers = cut(src, '  function zaiTplLines_(content) {', '\\n  // Biến: {tên khách}');
  const open = cut(src, '  // <<ZAI-TPLFORM-BEGIN>>', '  // <<ZAI-TPLFORM-END>>');
  const sent = [], status = [];
  const host = dom ? dom.window.document.createElement('div') : null;
  const f = new Function('document', 'confirm', 'FileReader', 'URL', 'host', '_currentCS', '_zaiTplStatus_', '_zaiTplCall_', 'escHtml', 'zaiEnsureTplCatalog_', '_zaiVnSort_', 'zaiFold_', '_zaiItemNames_', 'loadMsgTemplatesZai_', 'ZAI_API_ERR', '_zaiTplCatalog_',
    helpers + '\\n' + open + '\\nreturn { openTplForm_: (t) => zaiTplBlockForm_(t, host), tplBlocks_: zaiTplLines_, blocksToContent_: zaiBlocksToContent_, tplLines_: zaiTplLines_, tplText_: zaiTplText_, _tplMeta_: _zaiTplMeta_ };');
  const confirms = []; let confirmAns = true;
  const uploads = [], upCtl = { mode: 'ok', held: [], n: 0 };
  // _zaiTplCall_ của Zalo trả Promise { ok, data | error } (thay lệnh nền của bản Pancake); giữ dạng { type, payload } trong sent để dùng lại nguyên kịch bản
  const call = (type, payload) => new Promise((res) => {
    if (type === 'UPLOAD_TEMPLATE_FILE') {
      uploads.push(payload); const n = ++upCtl.n;
      const reply = () => res(upCtl.mode === 'fail' ? { ok: false, error: 'Server bận' } : { ok: true, data: { url: 'https://drive.google.com/uc?export=' + (/^image\\//.test(payload.mime) ? 'view' : 'download') + '&id=FILE' + String(n).padStart(12, '0'), name: payload.name, mime: payload.mime } });
      if (upCtl.mode === 'hold') upCtl.held.push(reply); else reply();
      return;
    }
    sent.push({ type, payload }); res({ ok: true, data: { status: 'pending' } });
  });
  const api = f(dom ? dom.window.document : null, (m) => { confirms.push(m); return confirmAns; }, dom ? dom.window.FileReader : null, dom ? dom.window.URL : null, host, 'CS1', (m) => status.push(m), call,
    (x) => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), (cb) => cb(), (a, b) => String(a).localeCompare(String(b)), (x) => String(x).toLowerCase(), () => [], () => {}, 'ERR', null);
  return Object.assign(api, { sent, status, confirms, uploads, upCtl, setConfirm: (v) => { confirmAns = v; } });
}
`;
T = T.slice(0, tb) + ZBUILD + T.slice(te);
T = rep(T, "extension-pancake/pancake-content.js", "extension-zalo/zalo-content.js");
T = rep(T, 'pk-tplm', 'zai-tplm', T.split('pk-tplm').length - 1);
T = rep(T, 'function domTest(api, dom) {', 'async function domTest(api, dom) {');
T = rep(T, 'domTest(api, dom); await domTest2', 'await domTest(api, dom); await domTest2');
T = rep(T, "assert.ok(!$('#zai-tplm-ovl'), 'lưu xong → đóng cửa sổ');", "await new Promise((r) => setTimeout(r, 5)); assert.ok(!$('#zai-tplm-ovl'), 'lưu xong → đóng cửa sổ');");
T = rep(T, '// Test (Duyên 05/12/2026): Pancake AI tạo/sửa mẫu tin', '// SINH TỰ ĐỘNG từ tools/test-pk-tpl-modal.js bằng tools/derive-zalo-tplform.js (B5c 2026-12-14) — ĐỪNG sửa tay.\n// Test (Duyên 05/12/2026): Zalo AI (song song Pancake AI) tạo/sửa mẫu tin');
T = rep(T, 'node tools/test-pk-tpl-modal.js', 'node tools/test-zai-tplform.js');
T = rep(T, "✅ test-pk-tpl-modal: đạt", "✅ test-zai-tplform: đạt");
{ const m = T.replace(/test-pk-tpl-modal\.js/g, '').match(/.{0,40}(\bpk-|panelEl|safeSendMessage_).{0,40}/); if (m) die('test sinh còn sót tên Pancake: ' + m[0].replace(/\n/g, ' ')); }
const TP = path.join(root, 'tools/test-zai-tplform.js');
if (check) { const ok = Z2 === Z && ZC2 === ZC && (fs.existsSync(TP) ? fs.readFileSync(TP, 'utf8') === T : false); console.log(ok ? 'OK: trình soạn khối Zalo khớp Pancake' : 'LỆCH: chạy node tools/derive-zalo-tplform.js'); process.exit(ok ? 0 : 1); }
fs.writeFileSync(path.join(root, 'extension-zalo/zalo-content.js'), Z2); fs.writeFileSync(path.join(root, 'extension-zalo/zalo-content.css'), ZC2); fs.writeFileSync(TP, T);
console.log('Đã sinh zaiTplBlockForm_ (' + body.split('\n').length + ' dòng) + CSS .zai-tplm* (' + cssBlk.split('\n').length + ' dòng)');
