// Test: mã viết tắt KHÔNG còn nhập ở form "Gợi ý tin nhắn → Quản lý mẫu tin nhắn"; chỉ sửa ở mục ⌨️ Viết tắt (Duyên 2026-12-10: "gom vào phần viết tắt").
const fs = require('fs'), vm = require('vm');
const js20 = fs.readFileSync('js/20-loadaiexamples.js', 'utf8'), html = fs.readFileSync('index.html', 'utf8'), gas = fs.readFileSync('gas_v13.js', 'utf8');
function fn(src, name){ const i = src.search(new RegExp('function ' + name + '\\s*\\(')); let j = src.indexOf('{', i), d = 0; for (let k = j; k < src.length; k++){ if (src[k] == '{') d++; else if (src[k] == '}'){ d--; if (!d) return src.slice(i, k + 1); } } }
let fail = 0; function ok(c, m){ if (!c){ fail++; console.log('FAIL', m); } else console.log('ok  ', m); }
ok(!/id="mt-f-abbr"/.test(html) && !/id="mt-f-abbr-err"/.test(html), 'index.html: không còn ô nhập mã viết tắt trong form mẫu tin');
ok(/id="mt-f-abbr-info"/.test(html), 'index.html: có dòng thông tin mã viết tắt (chỉ đọc)');
ok(/id="vt-section"/.test(html) && /id="vt-search"/.test(html), 'mục ⌨️ Viết tắt + ô tìm vẫn có (nơi duy nhất sửa mã)');
const save = fn(js20, 'saveMsgTemplateUI');
ok(!/abbr/.test(save.replace(/\/\/[^\n]*/g, '')), 'saveMsgTemplateUI KHÔNG gửi abbr (server giữ nguyên mã hiện có)');
ok(/data\.abbr !== undefined && data\.abbr !== null/.test(gas), 'GAS: không gửi abbr → giữ nguyên (abbrSet=false), không xoá mã');
// hiển thị thông tin + nút
const els = {}; const mk = id => els[id] || (els[id] = { id, value: '', innerHTML: '', style: {} });
const ctx = { document: { getElementById: id => mk(id) }, _msgTemplates: [{ id: 't1', title: 'T', content: 'c', tags: '', abbr: 'ckm', product: '', topic: '', nhom: '' }], _tplFillGroupSelects() {}, _mtImgRender() {}, _mtImgUrls: [], esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;') };
vm.createContext(ctx);
const open = fn(js20, 'openMsgTemplateForm'); 
try { vm.runInContext(open.replace(/var statusEl[\s\S]*$/, '}') , ctx); ctx.openMsgTemplateForm('t1'); } catch (e) { console.log('lỗi chạy openMsgTemplateForm:', e.message); fail++; }
ok(/Mã viết tắt: <b[^>]*>ckm<\/b>/.test(els['mt-f-abbr-info'].innerHTML), 'sửa mẫu có mã "ckm" → hiện "Mã viết tắt: ckm"');
ok(/mtOpenVietTat\(/.test(els['mt-f-abbr-info'].innerHTML) && /Mở Viết tắt/.test(els['mt-f-abbr-info'].innerHTML), 'có nút "Mở Viết tắt"');
ctx.openMsgTemplateForm(); ok(/tự lấy theo tiêu đề/.test(els['mt-f-abbr-info'].innerHTML), 'mẫu mới → "mã tự lấy theo tiêu đề khi được duyệt"');
// nhảy sang Viết tắt
let rendered = 0, scrolled = 0;
const c2 = { document: { getElementById: id => id === 'vt-search' ? els['vt-search'] || (els['vt-search'] = { value: '' }) : id === 'vt-section' ? { scrollIntoView: () => scrolled++ } : null }, vtRender: () => rendered++ };
vm.createContext(c2); vm.runInContext(fn(js20, 'mtOpenVietTat'), c2); c2.mtOpenVietTat('ckm');
ok(els['vt-search'].value === 'ckm' && rendered === 1 && scrolled === 1, 'nút → điền "ckm" vào ô tìm Viết tắt, vẽ lại, cuộn tới mục Viết tắt');
console.log(fail ? fail + ' lỗi' : 'TẤT CẢ OK'); process.exit(fail ? 1 : 0);
