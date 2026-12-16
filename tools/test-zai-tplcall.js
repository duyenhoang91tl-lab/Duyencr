#!/usr/bin/env node
// Test (2026-12-14, B5c): _zaiTplCall_ của Zalo AI gửi đúng cho GAS: SAVE (kèm abbr + extra theo khối chỉ khi có), UPLOAD (action uploadTemplateImage), DELETE.
// Song song handleSaveMessageTemplate / handleUploadTemplateFile của pancake-background.js. Không cần jsdom.
const fs = require('fs'), path = require('path'), assert = require('assert');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'extension-zalo/zalo-content.js'), 'utf8');
const fnSrc = (name) => { let i = SRC.indexOf('async function ' + name + '('); if (i < 0) i = SRC.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let d = 0; for (let j = SRC.indexOf('{', i); j < SRC.length; j++) { if (SRC[j] === '{') d++; else if (SRC[j] === '}' && --d === 0) return SRC.slice(i, j + 1); } throw new Error('khong dong ' + name); };
const make = (src, o) => {
  o = o || {}; const posts = [];
  const f = new Function('GAS_URL', 'fetch', '_zaiAdminTokenField_', 'ZAI_API_ERR', 'console', src(fnSrc('_zaiApiErr_')) + '\n' + src(fnSrc('_zaiTplCall_')) + '\nreturn _zaiTplCall_;');
  const call = f(o.gas === undefined ? 'https://gas.test/exec' : o.gas, async (u, init) => { posts.push({ u, body: JSON.parse(init.body), init }); return { json: async () => (o.reply || { ok: true, status: 'pending' }) }; }, async () => (o.admin ? { token: 'TK' } : {}), 'Lỗi API', { warn() {} });
  return { call, posts };
};
async function suite(src) {
  const id = (x) => x;
  let a = make(id); const extra = { blocks: [{ k: '', i: ['https://drive.google.com/uc?export=view&id=A'], f: [] }, { k: 'address', i: [], f: [] }] };
  let r = await a.call('SAVE_MESSAGE_TEMPLATE', { id: 'T1', title: 'x', content: 'a\u2028b\n\u200b', tags: 't', product: 'p', nhom: 'n', topic: 'tp', abbr: 'vongngoc', extra, createdBy: 'Lan' });
  assert.ok(r.ok && a.posts[0].body.action === 'saveMessageTemplate', 'SAVE → action saveMessageTemplate');
  const tpl = a.posts[0].body.template;
  assert.strictEqual(tpl.abbr, 'vongngoc', 'gửi viết tắt'); assert.deepStrictEqual(tpl.extra, extra, 'gửi extra.blocks nguyên vẹn (ảnh/tệp/cờ địa chỉ)'); assert.strictEqual(tpl.content, 'a\u2028b\n\u200b', 'content giữ U+2028/U+200B'); assert.strictEqual(tpl.createdBy, 'Lan');
  assert.strictEqual(a.posts[0].init.method, 'POST'); assert.strictEqual(a.posts[0].init.headers['Content-Type'], 'text/plain', 'text/plain (không preflight CORS)');
  a = make(id); await a.call('SAVE_MESSAGE_TEMPLATE', { id: '', title: 't', content: 'c', createdBy: 'Lan' });
  assert.ok(!('abbr' in a.posts[0].body.template) && !('extra' in a.posts[0].body.template), 'không có abbr/extra → KHÔNG gửi (server giữ nguyên giá trị cũ)');
  a = make(id); await a.call('SAVE_MESSAGE_TEMPLATE', { id: 'T', title: 't', content: 'c', abbr: '', extra: 'hong' }); assert.ok(a.posts[0].body.template.abbr === '' && !('extra' in a.posts[0].body.template), 'abbr rỗng vẫn gửi (xoá viết tắt); extra không phải object → bỏ');
  a = make(id, { admin: true }); await a.call('SAVE_MESSAGE_TEMPLATE', { content: 'c' }); assert.strictEqual(a.posts[0].body.token, 'TK', 'admin đăng nhập → kèm token (dùng được ngay)');
  // UPLOAD
  a = make(id, { reply: { ok: true, url: 'https://drive.google.com/uc?export=view&id=Z', name: 'a.jpg', mime: 'image/jpeg' } });
  r = await a.call('UPLOAD_TEMPLATE_FILE', { base64: 'YWJj', name: 'x'.repeat(150) + '.jpg', mime: 'image/jpeg' });
  const b = a.posts[0].body; assert.ok(r.ok && r.data.url, 'UPLOAD trả url');
  assert.ok(b.action === 'uploadTemplateImage' && b.imageBase64 === 'YWJj' && b.mimeType === 'image/jpeg' && b.filename.length === 100, 'UPLOAD → uploadTemplateImage (imageBase64, mimeType, tên cắt 100)');
  a = make(id, { admin: true }); await a.call('UPLOAD_TEMPLATE_FILE', { base64: 'YWJj', name: 'a', mime: 'x' }); assert.strictEqual(a.posts[0].body.token, 'TK', 'UPLOAD kèm token admin nếu có');
  a = make(id); r = await a.call('UPLOAD_TEMPLATE_FILE', { base64: '', name: 'a', mime: 'x' });
  assert.ok(!r.ok && /Thiếu dữ liệu tệp/.test(r.error) && !a.posts.length, 'thiếu base64: báo rõ, KHÔNG gọi GAS');
  // DELETE vẫn như cũ
  a = make(id); await a.call('DELETE_MESSAGE_TEMPLATE', { id: 'T9', createdBy: 'Lan' }); assert.ok(a.posts[0].body.action === 'deleteMessageTemplate' && a.posts[0].body.id === 'T9', 'DELETE không đổi');
  // lỗi
  a = make(id, { reply: { error: 'Từ cấm' } }); r = await a.call('SAVE_MESSAGE_TEMPLATE', { content: 'c' }); assert.ok(!r.ok && r.error === 'Lỗi API', 'lỗi server → thông báo chung (không lộ chi tiết nội bộ)');
  a = make(id, { gas: '' }); r = await a.call('UPLOAD_TEMPLATE_FILE', { base64: 'x', name: 'a', mime: 'b' }); assert.ok(!r.ok && /Chưa cài đặt URL/.test(r.error), 'chưa cài GAS: báo rõ');
}
(async () => {
  try { await suite(); console.log('✅ test-zai-tplcall: đạt'); } catch (e) { console.log('❌', e.message); process.exit(1); }
  const orig = SRC; let bad = 0;
  const muts = [
    ['không gửi extra', "...(p && p.extra && typeof p.extra === 'object' ? { extra: p.extra } : {}) } }", '} }'],
    ['không gửi viết tắt', "...(typeof p?.abbr === 'string' ? { abbr: p.abbr } : {}),", ''],
    ['UPLOAD sai action', "action: 'uploadTemplateImage'", "action: 'uploadImage'"],
    ['UPLOAD không chặn base64 rỗng', "if (type === 'UPLOAD_TEMPLATE_FILE' && !String(p?.base64 || '')) throw new Error('Thiếu dữ liệu tệp.');", ''],
    ['UPLOAD không cắt tên 100', ".slice(0, 100)", ''],
  ];
  for (const [n, a, b] of muts) {
    const m = SRC.split(a).join(b); if (m === SRC) { console.log('❌ mutation không áp dụng:', n); bad++; continue; }
    const fs2 = (name) => { let i = m.indexOf('async function ' + name + '('); if (i < 0) i = m.indexOf('function ' + name + '('); let d = 0; for (let j = m.indexOf('{', i); j < m.length; j++) { if (m[j] === '{') d++; else if (m[j] === '}' && --d === 0) return m.slice(i, j + 1); } };
    let caught = false;
    try {
      const posts = []; const f = new Function('GAS_URL', 'fetch', '_zaiAdminTokenField_', 'ZAI_API_ERR', 'console', fs2('_zaiApiErr_') + '\n' + fs2('_zaiTplCall_') + '\nreturn _zaiTplCall_;');
      // chạy lại suite với hàm đột biến: dùng make() có thể thay nguồn
      const make2 = (o) => { o = o || {}; const ps = []; const call = f(o.gas === undefined ? 'https://gas.test/exec' : o.gas, async (u, init) => { ps.push({ u, body: JSON.parse(init.body), init }); return { json: async () => (o.reply || { ok: true }) }; }, async () => (o.admin ? { token: 'TK' } : {}), 'Lỗi API', { warn() {} }); return { call, posts: ps }; };
      const r1 = make2(); await r1.call('SAVE_MESSAGE_TEMPLATE', { content: 'c', abbr: 'ab', extra: { blocks: [] } });
      const t1 = r1.posts[0].body.template; const r2 = make2(); const u = await r2.call('UPLOAD_TEMPLATE_FILE', { base64: '', name: 'x'.repeat(150), mime: 'm' }); const r3 = make2(); await r3.call('UPLOAD_TEMPLATE_FILE', { base64: 'Z', name: 'x'.repeat(150), mime: 'm' });
      if (!('extra' in t1) || t1.abbr !== 'ab' || r3.posts[0].body.action !== 'uploadTemplateImage' || r3.posts[0].body.filename.length !== 100 || !(u && !u.ok && /Thiếu dữ liệu tệp/.test(u.error))) caught = true;
    } catch (e) { caught = true; }
    console.log(caught ? '✅ bắt được — ' + n : '❌ KHÔNG bắt — ' + n); if (!caught) bad++;
  }
  process.exit(bad ? 1 : 0);
})();
