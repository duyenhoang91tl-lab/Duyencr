#!/usr/bin/env node
// Test (2026-12-11, B5): CHÈN MẪU TIN VÀO Ô CHAT ZALO = chữ (đã thay biến {tên khách}/{sđt}/{tên CS}) + tệp đính kèm của các khối
// (ảnh dán bằng paste, audio/PDF thả bằng drop), song song Pancake AI (tools/test-pk-tpl-insert.js). Cần jsdom (NODE_PATH).
const fs = require('fs'), path = require('path'), assert = require('assert');
let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const SRC = fs.readFileSync(path.join(__dirname, '..', 'extension-zalo/zalo-content.js'), 'utf8');
const fnSrc = (name) => { let i = SRC.indexOf('async function ' + name + '('); if (i < 0) i = SRC.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let d = 0, k = SRC.indexOf('{', i); for (let j = k; j < SRC.length; j++) { if (SRC[j] === '{') d++; else if (SRC[j] === '}' && --d === 0) return SRC.slice(i, j + 1); } throw new Error('khong dong ' + name); };
const NAMES = ['zaiTplLines_', 'zaiTplText_', '_zaiTplMeta_', 'zaiTplFill_', 'zaiTplLeftVars_', 'zaiTplCtx_', 'zaiTplBlockFiles_', 'zaiTplAttBadge_', '_zaiGetTplFile_', 'zaiTplAttach_', 'zaiTplInsert_'];
const U = (id, ex) => 'https://drive.google.com/uc?export=' + (ex || 'view') + '&id=' + id;
const ID = (p, n) => p + String(n).padStart(12, '0');
function build(o) {
  o = o || {};
  const body = 'const _zaiTplFileCache_ = new Map();\n' + NAMES.map(fnSrc).join('\n') + '\nreturn { ' + NAMES.join(', ') + ' };';
  const dom = new JSDOM('<!doctype html><form id="f"><div id="box" contenteditable="true"></div></form><input id="zai-name-input" value="' + (o.name === undefined ? 'Lan' : o.name) + '">');
  const W = dom.window, env = { inserted: [], status: [], events: [], fetches: [], failIds: o.failIds || {}, hasBox: o.hasBox !== false, gasReply: o.gasReply };
  class DE extends W.Event { constructor(t, i) { super(t, i); this.dataTransfer = i && i.dataTransfer; } }
  class DT { constructor() { this.list = []; this.items = { add: (f) => this.list.push(f) }; } get files() { return this.list; } }
  const box = W.document.getElementById('box');
  ['paste', 'dragenter', 'dragover', 'drop'].forEach((tp) => W.document.getElementById('f').addEventListener(tp, (e) => env.events.push({ type: tp, files: ((e.clipboardData || e.dataTransfer || {}).files || []).map((f) => f.name + '|' + f.type) })));
  const fetchMock = async (url) => {
    env.fetches.push(url); const id = (/id=([^&]+)/.exec(url) || [])[1] || '';
    if (env.gasReply) return { json: async () => env.gasReply };
    if (env.failIds[id]) return { json: async () => ({ error: 'Không đọc được tệp ' + id.slice(0, 5) }) };
    const mime = /^AUD/.test(id) ? 'audio/aac' : /^PDF/.test(id) ? 'application/pdf' : 'image/jpeg';
    return { json: async () => ({ ok: true, base64: Buffer.from('data-' + id).toString('base64'), mimeType: mime, name: /^AUD/.test(id) ? 'ghi-am' : /^PDF/.test(id) ? 'bang-gia.pdf' : '' }) };
  };
  const pasteFiles = (files) => { box.focus(); env.events.push({ type: 'paste', files: files.map((f) => f.name + '|' + f.type) }); return true; };
  const make = new Function('GAS_URL', 'fetch', 'document', '_currentPhone', '_currentCS', 'fillZaloInput_', 'findZaloComposeInput_', '_zaiPasteFiles_', '_zaiTplStatus_', 'DataTransfer', 'DragEvent', 'File', 'atob', body);
  const api = make(o.gas === undefined ? 'https://gas.test/exec' : o.gas, fetchMock, W.document, o.phone === undefined ? '0909123456' : o.phone, o.cs === undefined ? 'Hoa' : o.cs,
    (t) => env.inserted.push(t), () => (env.hasBox ? box : null), pasteFiles, (m) => env.status.push(m), DT, DE, W.File, (x) => Buffer.from(x, 'base64').toString('binary'));
  return Object.assign(api, { env });
}
function pure() {
  const a = build();
  assert.deepStrictEqual(a.zaiTplLines_('a\u2028b\n\u200b\nc\n\n  d  '), ['a\nb', '\u200b', 'c', 'd'], 'khối nhiều dòng (U+2028) → xuống dòng thật; khối chỉ-tệp giữ để thẳng hàng; bỏ dòng trống');
  assert.strictEqual(a.zaiTplText_('l1\u2028l1b\n\u200b\nl3'), 'l1\nl1b\nl3', 'chữ: bỏ khối chỉ-tệp, đổi U+2028 thành xuống dòng');
  assert.strictEqual(a.zaiTplText_('a\n\nb'), 'a\n\nb', 'mẫu cũ có dòng trống giữ nguyên (chỉ bỏ dòng U+200B)');
  assert.strictEqual(a.zaiTplFill_('Chào {tên khách}, SĐT {sđt}, em {tên CS}', { name: 'Lan', phone: '09', cs: 'Hoa' }), 'Chào Lan, SĐT 09, em Hoa');
  assert.strictEqual(a.zaiTplFill_('Chào {Tên Khách} ơi {ten khach}', { name: 'Lan' }), 'Chào Lan ơi Lan', 'không phân biệt hoa/thường, có/không dấu');
  assert.strictEqual(a.zaiTplFill_('Chào {tên khách}', {}), 'Chào anh/chị', 'thiếu tên khách → anh/chị');
  assert.strictEqual(a.zaiTplFill_('Gọi {sđt} gặp {tên CS}', {}), 'Gọi {sđt} gặp {tên CS}', 'thiếu SĐT/CS → GIỮ biến');
  assert.strictEqual(a.zaiTplFill_('{a} {b} giá {1tr}', { name: 'x' }), '{a} {b} giá {1tr}', 'ngoặc nhọn khác không bị đụng');
  assert.deepStrictEqual(a.zaiTplLeftVars_('a {sđt} b {tên CS} {tên khách}'), ['{sđt}', '{tên CS}'], 'biến còn sót');
  assert.deepStrictEqual(a.zaiTplCtx_(), { name: 'Lan', phone: '0909123456', cs: 'Hoa' }, 'ngữ cảnh: tên khách từ ô #zai-name-input, SĐT, tên CS');
  assert.strictEqual(build({ name: '  ' }).zaiTplCtx_().name, '', 'ô tên trống → rỗng (→ anh/chị)');
  const t = { content: 'l1\n\u200b\nl3', extra: { blocks: [{ i: [U(ID('IMG', 1))] }, { i: [U(ID('IMG', 2)), U(ID('IMG', 3))], f: [{ n: 'v.aac', u: U(ID('AUD', 4), 'download'), m: 'audio/aac' }] }, { f: [{ n: 'b.pdf', u: U(ID('PDF', 5), 'download'), m: 'application/pdf' }] }] } };
  assert.deepStrictEqual(a.zaiTplBlockFiles_(t, [1]).map((x) => [x.n, x.img]), [['anh-2-1', true], ['anh-2-2', true], ['v.aac', false]], 'tệp 1 khối: ảnh trước, tệp sau');
  assert.strictEqual(a.zaiTplBlockFiles_(t, [0, 1, 2]).length, 5, 'cả mẫu: 5 tệp');
  assert.strictEqual(a.zaiTplBlockFiles_({ content: 'x' }, [0]).length, 0, 'mẫu cũ không extra → không tệp');
  assert.strictEqual(a.zaiTplBlockFiles_({ content: 'x', extra: { blocks: 'hong' } }, [0]).length, 0, 'extra hỏng → không lỗi');
  assert.ok(/🖼 3 · 🎙 1 · 📎 1/.test(a.zaiTplAttBadge_(t, [0, 1, 2])), 'huy hiệu: 3 ảnh · 1 audio · 1 tệp');
  assert.strictEqual(a.zaiTplAttBadge_({ content: 'x' }, [0]), '', 'không đính kèm → không huy hiệu');
}
const tick = () => new Promise((r) => setTimeout(r, 5));
async function flows() {
  const T = { content: 'Chào {tên khách} ạ\n\u200b\nEm {tên CS} gọi {sđt}', extra: { blocks: [{ i: [U(ID('IMG', 1)), U(ID('IMG', 2))] }, { i: [U(ID('IMG', 3))], f: [{ n: 'v.aac', u: U(ID('AUD', 4), 'download'), m: 'audio/aac' }] }, { f: [{ n: 'b.pdf', u: U(ID('PDF', 5), 'download'), m: 'application/pdf' }] }] } };
  let a = build();
  await a.zaiTplInsert_(T, undefined, null);
  assert.deepStrictEqual(a.env.inserted, ['Chào Lan ạ\nEm Hoa gọi 0909123456'], 'cả mẫu: chữ đã thay biến, bỏ khối chỉ-tệp');
  assert.strictEqual(a.env.fetches.length, 5, 'tải 5 tệp qua GAS action=templateFile');
  assert.ok(a.env.fetches.every((u) => u.startsWith('https://gas.test/exec?action=templateFile&id=')), 'URL GAS đúng dạng');
  const paste = a.env.events.filter((e) => e.type === 'paste'), drops = a.env.events.filter((e) => e.type === 'drop');
  assert.strictEqual(paste.length, 1, 'ảnh dán 1 lần'); assert.strictEqual(paste[0].files.length, 3, '3 ảnh (2 + 1) dán cùng lúc'); assert.ok(paste[0].files.every((f) => /image\/jpeg$/.test(f)));
  assert.strictEqual(drops.length, 1, 'tệp khác thả 1 lần'); assert.deepStrictEqual(drops[0].files.map((f) => f.split('|')[1]), ['audio/aac', 'application/pdf'], 'audio + pdf thả vào khung soạn');
  assert.ok(/Đã dán 3 ảnh/.test(a.env.status.join('|')) && /Đã thả 2 tệp/.test(a.env.status.join('|')), 'báo trạng thái: dán 3 ảnh, thả 2 tệp');
  assert.ok(/aac/.test(drops[0].files[0].split('|')[0]) && /\.pdf$/.test(drops[0].files[1].split('|')[0]), 'tên tệp có đuôi đúng (ghi-am.aac, bang-gia.pdf)');
  // chèn lại: cache, không tải lại
  const n0 = a.env.fetches.length; await a.zaiTplInsert_(T, undefined, null); assert.strictEqual(a.env.fetches.length, n0, 'chèn lần 2: dùng cache, KHÔNG tải lại');
  // chỉ 1 khối chỉ-tệp
  a = build(); await a.zaiTplInsert_(T, 1, null);
  assert.deepStrictEqual(a.env.inserted, [], 'khối chỉ-tệp: KHÔNG chèn chữ (không dán U+200B)'); assert.strictEqual(a.env.fetches.length, 2, 'chỉ tải tệp của khối 1 (ảnh + audio)');
  // chỉ khối 2 (chữ + pdf)
  a = build(); await a.zaiTplInsert_(T, 2, null);
  assert.deepStrictEqual(a.env.inserted, ['Em Hoa gọi 0909123456'], 'khối 2: chữ có biến'); assert.strictEqual(a.env.events.filter((e) => e.type === 'drop').length, 1, 'pdf của khối 2 được thả');
  // mẫu cũ: chỉ chữ
  a = build(); await a.zaiTplInsert_({ content: 'Dạ {tên khách} nhé\nDòng 2' }, undefined, null);
  assert.deepStrictEqual(a.env.inserted, ['Dạ Lan nhé\nDòng 2']); assert.strictEqual(a.env.fetches.length, 0, 'mẫu cũ: không gọi GAS'); assert.strictEqual(a.env.events.length, 0, 'mẫu cũ: không dán/thả');
  // khối nhiều dòng từ Pancake (U+2028)
  a = build(); await a.zaiTplInsert_({ content: 'a\u2028b\nc' }, 0, null); assert.deepStrictEqual(a.env.inserted, ['a\nb'], 'chèn 1 đoạn nhiều dòng đúng xuống dòng');
  // 1 tệp lỗi: các tệp còn lại vẫn vào, chữ vẫn chèn
  a = build({ failIds: { [ID('IMG', 2)]: 1 } }); await a.zaiTplInsert_(T, undefined, null);
  assert.strictEqual(a.env.inserted.length, 1, 'chữ vẫn chèn'); assert.strictEqual(a.env.events.find((e) => e.type === 'paste').files.length, 2, 'còn 2 ảnh dán'); assert.ok(/lỗi 1 tệp/.test(a.env.status.join('|')), 'báo lỗi 1 tệp');
  // tất cả lỗi
  a = build({ failIds: { [ID('IMG', 1)]: 1, [ID('IMG', 2)]: 1, [ID('IMG', 3)]: 1, [ID('AUD', 4)]: 1, [ID('PDF', 5)]: 1 } }); await a.zaiTplInsert_(T, undefined, null);
  assert.ok(a.env.inserted.length === 1 && /Không lấy được tệp đính kèm/.test(a.env.status.join('|')) && a.env.events.length === 0, 'tất cả lỗi: vẫn chèn chữ, báo rõ, không dán gì');
  // không có ô chat
  a = build({ hasBox: false }); await a.zaiTplInsert_(T, undefined, null);
  assert.ok(/Chưa thấy ô chat/.test(a.env.status.join('|')) && a.env.fetches.length === 0, 'không thấy ô chat: báo rõ, không tải tệp thừa');
  // chưa cài GAS
  a = build({ gas: '' }); await a.zaiTplInsert_(T, 0, null); assert.ok(/Chưa cài đặt URL GAS/.test(a.env.status.join('|')), 'chưa cài URL GAS: báo rõ');
  // GAS cũ chưa có action
  a = build({ gasReply: { error: 'Unknown action: templateFile' } }); await a.zaiTplInsert_(T, 0, null); assert.ok(/GAS chưa lên bản có tệp đính kèm/.test(a.env.status.join('|')), 'GAS cũ: gợi ý chờ deploy');
  // link tệp hỏng
  a = build(); await a.zaiTplInsert_({ content: 'x', extra: { blocks: [{ i: ['http://x/y'] }] } }, undefined, null); assert.ok(/Link tệp không hợp lệ/.test(a.env.status.join('|')), 'link tệp hỏng: báo, không văng');
  // biến thiếu dữ liệu
  a = build({ phone: '', cs: '' }); await a.zaiTplInsert_({ content: 'Gọi {sđt} gặp {tên CS}' }, undefined, null);
  assert.deepStrictEqual(a.env.inserted, ['Gọi {sđt} gặp {tên CS}']); assert.ok(/Còn biến chưa có dữ liệu \(\{sđt\}, \{tên CS\}\)/.test(a.env.status.join('|')), 'thiếu SĐT/CS: giữ biến + cảnh báo');
}
function source() {
  assert.ok(!/fillZaloInput_\(t\.content/.test(SRC), 'KHÔNG còn chèn thẳng t.content (ký tự ẩn U+2028/U+200B, biến chưa thay) ở bất kỳ chỗ nào');
  assert.ok(!/writeText\(t\.content\)/.test(SRC), 'KHÔNG còn copy thẳng t.content');
  assert.strictEqual((SRC.match(/zaiTplInsert_\(/g) || []).length, 1 + 4, '1 định nghĩa + 4 chỗ gọi (bấm thẻ, ➡ Chèn cả câu, ➡ Chèn đoạn, gợi ý theo sản phẩm)');
  const wrap = SRC.slice(SRC.indexOf('function openTplFormZai_(t)'), SRC.indexOf('function openTplFormZai_(t)') + 500);
  assert.ok(/zaiTplBlockForm_\(t, host\)/.test(wrap) && !/sửa ở CRM hoặc Pancake AI/.test(wrap), 'B5c: Zalo MỞ trình soạn khối cho mọi mẫu (không còn chặn mẫu có đính kèm)');
  assert.ok(wrap.indexOf('_currentCS') > 0 && wrap.indexOf('_currentCS') < wrap.indexOf('zaiTplBlockForm_(t, host)'), 'vẫn bắt chọn Tên CS trước khi mở');
}
(async () => { try { pure(); await flows(); source(); console.log('ALL ZAI-TPL-INSERT TESTS PASSED'); } catch (e) { console.log('FAIL', e.message); console.log(e.stack.split('\n').slice(1, 4).join('\n')); process.exit(1); } })();
