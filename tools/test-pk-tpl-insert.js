#!/usr/bin/env node
// Test (Duyên 05/12/2026): CHÈN MẪU TIN VÀO Ô CHAT PANCAKE = chữ (đã thay biến {tên khách}/{sđt}/{tên CS}) + tệp đính kèm của các khối (ảnh dán bằng paste, audio/PDF thả bằng drop).
// Chạy: node tools/test-pk-tpl-insert.js   (cần jsdom: npm i jsdom hoặc NODE_PATH; không có thì chỉ chạy phần thuần)
const fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'extension-pancake/pancake-content.js'), 'utf8');
let JSDOM = null; for (const p of ['jsdom', '/tmp/jd/node_modules/jsdom']) { try { JSDOM = require(p).JSDOM; break; } catch (e) {} }
const fnSrc = (src, name) => { let i = src.indexOf('async function ' + name + '('); if (i < 0) i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let d = 0, k = src.indexOf('{', src.indexOf(')', i)); for (let m = k; m < src.length; m++) { if (src[m] === '{') d++; else if (src[m] === '}' && --d === 0) return src.slice(i, m + 1); } };
function build(src) {
  const names = ['tplLines_', 'tplText_', '_tplMeta_', 'tplFill_', 'tplLeftVars_', 'tplBlockFiles_', 'tplAttBadge_', 'tplCtx_', 'tplOut_', '_getTplFile_', 'tplAttach_', 'tplInsert_'];
  const body = 'const _tplFileCache_ = new Map();\n' + names.map((n) => fnSrc(src, n)).join('\n') + '\nreturn { ' + names.join(', ') + ' };';
  const dom = JSDOM ? new JSDOM('<!doctype html><form id="f"><div id="box" contenteditable="true"></div></form>') : null;
  const W = dom && dom.window, env = { inserted: [], status: [], msgs: [], events: [], ctx: { care: { name: 'Lan' }, phone: '0909123456', cs: 'Hoa' }, hasBox: true, failIds: {} };
  class CE extends (W ? W.Event : Object) { constructor(t, i) { super(t, i); this.clipboardData = i && i.clipboardData; } }
  class DE extends (W ? W.Event : Object) { constructor(t, i) { super(t, i); this.dataTransfer = i && i.dataTransfer; } }
  class DT { constructor() { this.list = []; this.items = { add: (f) => this.list.push(f) }; } get files() { return this.list; } }
  const box = W ? W.document.getElementById('box') : null;
  if (box) ['paste', 'dragenter', 'dragover', 'drop'].forEach((tp) => W.document.getElementById('f').addEventListener(tp, (e) => env.events.push({ type: tp, target: e.target === box ? 'box' : 'form', files: ((e.clipboardData || e.dataTransfer || {}).files || []).map((f) => f.name + '|' + f.type) }), true));
  const send = (m, cb) => { env.msgs.push(m); if (env.failIds[m.id]) return cb({ ok: false, error: 'Không đọc được tệp ' + m.id.slice(0, 5) }); const aud = /^AUD/.test(m.id), pdf = /^PDF/.test(m.id); cb({ ok: true, data: { base64: Buffer.from('abc').toString('base64'), mimeType: aud ? 'audio/aac' : pdf ? 'application/pdf' : 'image/jpeg', name: aud ? 'VONG.aac' : pdf ? 'bg.pdf' : '' } }); };
  const make = new Function('settings', '_currentCare', '_currentPhone', 'safeSendMessage_', 'setStatus', 'insertReply', '_slashGetChatBox_', 'PK_API_ERR', 'DataTransfer', 'ClipboardEvent', 'DragEvent', 'File', 'atob', body);
  const api = make({ csName: env.ctx.cs }, env.ctx.care, env.ctx.phone, send, (m) => env.status.push(m), (t) => env.inserted.push(t), () => (env.hasBox ? box : null), 'ERR', DT, CE, DE, W ? W.File : class {}, (x) => Buffer.from(x, 'base64').toString('binary'));
  return Object.assign(api, { env });
}
const U = (id, ex) => 'https://drive.google.com/uc?export=' + (ex || 'view') + '&id=' + id;
const ID = (p, n) => p + String(n).padStart(12, '0');
function pure(a) {
  assert.strictEqual(a.tplFill_('Chào {tên khách}, SĐT {sđt}, em {tên CS}', { name: 'Lan', phone: '09', cs: 'Hoa' }), 'Chào Lan, SĐT 09, em Hoa');
  assert.strictEqual(a.tplFill_('Chào {Tên Khách} ơi {ten khach}', { name: 'Lan' }), 'Chào Lan ơi Lan', 'không phân biệt hoa/thường, có/không dấu');
  assert.strictEqual(a.tplFill_('Chào {tên khách}', {}), 'Chào anh/chị', 'thiếu tên khách → anh/chị');
  assert.strictEqual(a.tplFill_('Gọi {sđt} gặp {tên CS}', {}), 'Gọi {sđt} gặp {tên CS}', 'thiếu SĐT/CS → GIỮ biến để CS thấy');
  assert.deepStrictEqual(a.tplLeftVars_('a {sđt} b {tên CS} {tên khách}'), ['{sđt}', '{tên CS}'], 'nhận diện biến còn sót (tên khách luôn có giá trị)');
  assert.strictEqual(a.tplFill_('{a} {b} giá {1tr}', { name: 'x' }), '{a} {b} giá {1tr}', 'ngoặc nhọn khác không bị đụng');
  const t = { content: 'l1\n\u200b\nl3', extra: { blocks: [{ i: [U(ID('IMG', 1))] }, { i: [U(ID('IMG', 2)), U(ID('IMG', 3))], f: [{ n: 'v.aac', u: U(ID('AUD', 4), 'download'), m: 'audio/aac' }] }, { f: [{ n: 'b.pdf', u: U(ID('PDF', 5), 'download'), m: 'application/pdf' }] }] } };
  assert.deepStrictEqual(a.tplBlockFiles_(t, [1]).map((x) => [x.n, x.img]), [['anh-2-1', true], ['anh-2-2', true], ['v.aac', false]], 'tệp của 1 khối: ảnh trước, tệp sau');
  assert.strictEqual(a.tplBlockFiles_(t, [0, 1, 2]).length, 5, 'cả mẫu: 5 tệp'); assert.strictEqual(a.tplBlockFiles_({ content: 'x' }, [0]).length, 0, 'mẫu cũ không extra → không tệp');
  assert.strictEqual(a.tplAttBadge_(t, [0, 1, 2]), ' <span class="pk-tpl-att">🖼 3 · 🎙 1 · 📎 1</span>', 'huy hiệu: 3 ảnh · 1 audio · 1 tệp'); assert.strictEqual(a.tplAttBadge_({ content: 'x' }, [0]), '');
}
async function flows(src) {
  const tick = () => new Promise((r) => setTimeout(r, 5));
  const T = { content: 'Chào {tên khách} ạ\n\u200b\nEm {tên CS} gọi {sđt}', extra: { blocks: [{ i: [U(ID('IMG', 1)), U(ID('IMG', 2))] }, { i: [U(ID('IMG', 3))], f: [{ n: 'v.aac', u: U(ID('AUD', 4), 'download'), m: 'audio/aac' }] }, { f: [{ n: 'b.pdf', u: U(ID('PDF', 5), 'download'), m: 'application/pdf' }] }] } };
  let a = build(src);
  await a.tplInsert_(T);
  assert.deepStrictEqual(a.env.inserted, ['Chào Lan ạ\nEm Hoa gọi 0909123456'], 'chèn cả mẫu: chữ đã thay biến, bỏ dòng chỉ-đính-kèm');
  const paste = a.env.events.filter((e) => e.type === 'paste'), drops = a.env.events.filter((e) => e.type === 'drop');
  assert.ok(paste.length === 1 && paste[0].files.length === 3 && paste[0].files.every((f) => /image\/jpeg$/.test(f)), '3 ảnh dán bằng 1 sự kiện paste');
  assert.ok(drops.length === 1 && drops[0].target === 'form' && drops[0].files.length === 2 && drops[0].files.some((f) => /VONG\.aac\|audio\/aac/.test(f)) && drops[0].files.some((f) => /bg\.pdf\|application\/pdf/.test(f)), 'audio + PDF thả (drop) vào khung soạn');
  assert.ok(a.env.events.some((e) => e.type === 'dragenter') && a.env.events.some((e) => e.type === 'dragover'), 'có dragenter/dragover trước drop');
  assert.ok(a.env.msgs.length === 5 && a.env.msgs.every((m) => m.type === 'GET_TEMPLATE_FILE' && /^[A-Z]{3}\d{12}$/.test(m.id)), 'lấy 5 tệp qua GET_TEMPLATE_FILE bằng id Drive');
  assert.ok(/Đã dán 3 ảnh/.test(a.env.status[a.env.status.length - 1]) && /Đã thả 2 tệp/.test(a.env.status[a.env.status.length - 1]) && !/Còn biến/.test(a.env.status[a.env.status.length - 1]), 'trạng thái cuối báo số ảnh dán + tệp thả');
  // chèn lần 2: dùng cache, không lấy lại
  a.env.msgs.length = 0; await a.tplInsert_(T); assert.strictEqual(a.env.msgs.length, 0, 'lần chèn thứ 2 dùng cache, không gọi lại server');
  // chỉ 1 khối (Từng đoạn): chữ + tệp CỦA KHỐI ĐÓ
  a = build(src); await a.tplInsert_(T, 1);
  assert.deepStrictEqual(a.env.inserted, [], 'khối chỉ-đính-kèm: KHÔNG chèn chữ'); assert.strictEqual(a.env.msgs.length, 2, 'chỉ lấy 2 tệp của khối 2 (1 ảnh + 1 audio)');
  a = build(src); await a.tplInsert_(T, 2); assert.deepStrictEqual(a.env.inserted, ['Em Hoa gọi 0909123456']); assert.strictEqual(a.env.msgs.length, 1, 'khối 3: chữ + 1 PDF'); assert.strictEqual(a.env.events.filter((e) => e.type === 'paste').length, 0, 'khối chỉ có PDF → không paste ảnh');
  // không có ô chat: vẫn chèn chữ (insertReply tự lo), tệp báo lỗi gọn không ném
  a = build(src); a.env.hasBox = false; await a.tplInsert_(T);
  assert.ok(a.env.inserted.length === 1 && /Chưa thấy ô chat/.test(a.env.status.join('|')) && !a.env.msgs.length, 'không có ô chat: chữ vẫn chèn, báo mở cuộc chat, không gọi server');
  // 1 tệp lỗi, các tệp khác vẫn đính
  a = build(src); a.env.failIds[ID('AUD', 4)] = true; await a.tplInsert_(T);
  assert.ok(a.env.events.filter((e) => e.type === 'paste')[0].files.length === 3 && a.env.events.filter((e) => e.type === 'drop')[0].files.length === 1 && /lỗi 1 tệp/.test(a.env.status.join('|')), '1 tệp lỗi: ảnh + PDF vẫn đính, báo "lỗi 1 tệp"');
  a = build(src); ['IMG', 'AUD', 'PDF'].forEach((p) => [1, 2, 3, 4, 5].forEach((n) => { a.env.failIds[ID(p, n)] = true; })); await a.tplInsert_(T);
  assert.ok(/Không lấy được tệp đính kèm/.test(a.env.status.join('|')) && !a.env.events.length, 'tất cả tệp lỗi: báo "không lấy được", không bắn sự kiện');
  // cả mẫu chèn NGUYÊN VĂN (dòng trống + khoảng trắng của mẫu cũ không mất); từng đoạn thì theo khối
  a = build(src); await a.tplInsert_({ content: 'Em chào chị\n\n  Em tư vấn nhé  ' }); assert.deepStrictEqual(a.env.inserted, ['Em chào chị\n\n  Em tư vấn nhé  '], 'chèn cả mẫu cũ: giữ nguyên dòng trống/khoảng trắng như trước');
  a = build(src); await a.tplInsert_({ content: 'Em chào chị\n\n  Em tư vấn nhé  ' }, 1); assert.deepStrictEqual(a.env.inserted, ['Em tư vấn nhé'], 'từng đoạn: theo khối (đã cắt khoảng trắng)');
  // mẫu cũ (không extra): chỉ chèn chữ, không gọi server
  a = build(src); await a.tplInsert_({ content: 'Chào {tên khách}\nGiá 1tr' }); assert.deepStrictEqual(a.env.inserted, ['Chào Lan\nGiá 1tr']); assert.strictEqual(a.env.msgs.length, 0, 'mẫu cũ không extra: không gọi server');
  // chỉ-đính-kèm cả mẫu: không chèn chữ nhưng đính tệp
  a = build(src); await a.tplInsert_({ content: '\u200b', extra: { blocks: [{ i: [U(ID('IMG', 9))] }] } }); assert.ok(!a.env.inserted.length && a.env.events.filter((e) => e.type === 'paste').length === 1, 'mẫu chỉ-đính-kèm: chỉ đính ảnh');
  // tplOut_ (copy / gõ "/"): đã thay biến, bỏ dòng \u200b
  a = build(src); assert.strictEqual(a.tplOut_('Chào {tên khách}\n\u200b\nHết'), 'Chào Lan\nHết', 'tplOut_ thay biến + bỏ dòng chỉ-đính-kèm');
}
async function leftTest(src) {
  const body = fnSrc(src, 'tplInsert_'), st = [], ins = [];
  const mk = new Function('tplLines_', 'tplText_', 'tplFill_', 'tplLeftVars_', 'tplBlockFiles_', 'tplCtx_', 'insertReply', 'setStatus', 'tplAttach_', body + '\nreturn tplInsert_;');
  const names = ['tplLines_', 'tplFill_', 'tplLeftVars_', 'tplBlockFiles_', '_tplMeta_', 'tplText_'];
  const h = new Function(names.map((n) => fnSrc(src, n)).join('\n') + '\nreturn { tplLines_, tplText_, tplFill_, tplLeftVars_, tplBlockFiles_ };')();
  const ti = mk(h.tplLines_, h.tplText_, h.tplFill_, h.tplLeftVars_, h.tplBlockFiles_, () => ({ name: '', phone: '', cs: '' }), (t) => ins.push(t), (m) => st.push(m), async () => ({}));
  await ti({ content: 'Chào {tên khách}, gọi {sđt} gặp {tên CS}' });
  assert.deepStrictEqual(ins, ['Chào anh/chị, gọi {sđt} gặp {tên CS}'], 'thiếu dữ liệu: tên → anh/chị, SĐT/CS giữ biến');
  assert.ok(/Còn biến chưa có dữ liệu \(\{sđt\}, \{tên CS\}\)/.test(st[st.length - 1]), 'cảnh báo rõ biến còn sót');
}
(async () => {
  const a0 = build(SRC); pure(a0);
  if (JSDOM) await flows(SRC);
  if (JSDOM) await leftTest(SRC);
  console.log('✅ test-pk-tpl-insert: đạt' + (JSDOM ? '' : ' (CHỈ phần thuần — không có jsdom)'));
  if (!JSDOM) return;
  const muts = [
    ['không thay biến', (s) => s.replace("const text = tplFill_(/^\\u200b+$/.test(String(raw).trim()) ? '' : raw, tplCtx_());", "const text = /^\\u200b+$/.test(String(raw).trim()) ? '' : raw;")],
    ['khối chỉ-đính-kèm vẫn chèn \\u200b khi chèn từng đoạn', (s) => s.replace("tplFill_(/^\\u200b+$/.test(String(raw).trim()) ? '' : raw, tplCtx_());", "tplFill_(raw, tplCtx_());")],
    ['tplText_ không bỏ dòng chỉ-đính-kèm', (s) => s.replace(".filter((l) => !/^\\u200b+$/.test(l.trim()))", "")],
    ['chèn từng khối vẫn đính tệp cả mẫu', (s) => s.replace("const files = tplBlockFiles_(t, idxs);", "const files = tplBlockFiles_(t, blocks.map((_, i) => i));")],
    ['không dán ảnh (paste)', (s) => s.replace("box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt })); pasted = imgs.length;", "pasted = imgs.length;")],
    ['không thả tệp (drop)', (s) => s.replace("['dragenter', 'dragover', 'drop'].forEach", "[].forEach")],
    ['chèn cả mẫu mất dòng trống', (s) => s.replace("const raw = (typeof only === 'number') ? (blocks[only] || '') : tplText_(t.content);", "const raw = (typeof only === 'number') ? (blocks[only] || '') : idxs.map((i) => blocks[i] || '').join('\\n');")],
    ['một tệp lỗi làm hỏng tất cả', (s) => s.replace("(e) => ({ err: String((e && e.message) || e) }))));\n    const okL", "(e) => { throw e; })));\n    const okL")],
    ['không dùng cache tệp', (s) => s.replace("if (_tplFileCache_.has(id)) return Promise.resolve(_tplFileCache_.get(id));", "")],
    ['thiếu tên khách để trống thay vì anh/chị', (s) => s.replace("() => name || 'anh/chị')", "() => name)")],
    ['không cảnh báo biến sót', (s) => s.replace("if (left.length) setStatus(", "if (false) setStatus(")],
  ];
  let bad = 0;
  for (const [n, f] of muts) {
    const m = f(SRC); if (m === SRC) { console.log('❌ mutation không áp dụng:', n); bad++; continue; }
    let c = false; const so = console.log; console.log = () => {};
    try { const a = build(m); pure(a); await flows(m); await leftTest(m); } catch (e) { c = true; }
    console.log = so; console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++;
  }
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
