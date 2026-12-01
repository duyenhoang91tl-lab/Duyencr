#!/usr/bin/env node
// Test (jsdom) khoi "Thu vien san pham" trong muc Tim anh san pham: extension-*/ai-thuvien.js + noi day vao Pancake AI / Zalo AI. Chay: node tools/test-ai-thuvien.js
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: chua cai jsdom'); process.exit(0); }
const fs = require('fs'), path = require('path'), assert = require('assert');
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const lib = read('extension-pancake/ai-thuvien.js');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const b64 = s => Buffer.from(s).toString('base64');

function page(html) {
  const dom = new JSDOM('<!doctype html><body>' + (html || '<div id="h"></div>') + '</body>', { runScripts: 'outside-only' }), w = dom.window;
  const clip = { writes: [], texts: [], fail: false };
  w.ClipboardItem = class { constructor(o) { this.o = o; } };
  Object.defineProperty(w.navigator, 'clipboard', { value: {
    write: items => { const rec = { items, blob: null }; clip.writes.push(rec); return Promise.resolve(items[0].o['image/png']).then(bl => { if (clip.fail) throw new Error('blocked'); rec.blob = bl; }); },
    writeText: t => { clip.texts.push(t); return clip.fail ? Promise.reject(new Error('x')) : Promise.resolve(); } } });
  w.createImageBitmap = async () => ({ width: 4, height: 3 });
  w.HTMLCanvasElement.prototype.getContext = () => ({ drawImage() {} });
  w.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new w.Blob(['PNG' + this.width + 'x' + this.height], { type: 'image/png' })); };
  w.eval(lib);
  return { w, clip, host: w.document.getElementById('h'), $: s => w.document.querySelectorAll(s) };
}
const imgs = n => Array.from({ length: n }, (_, i) => ({ id: 'img' + i, name: i + '.jpg', src: 'drive' }));
function fakeApi(data) {
  const a = { q: [], im: [], live: 0, max: 0, fail: null, imgFail: {}, mime: 'image/jpeg', data };
  a.product = async q => { a.q.push(q); await sleep(5); if (a.fail) throw new Error(a.fail); return typeof a.data === 'function' ? a.data(q) : a.data; };
  a.image = async (id, w) => { a.im.push(id + '@' + w); a.live++; a.max = Math.max(a.max, a.live); await sleep(5); a.live--; if (a.imgFail[id]) throw new Error('hong ' + id); return { base64: b64(id), mimeType: a.mime }; };
  return a;
}
const texts = (S, sel) => [...S.$(sel)].map(e => e.textContent);
const click = (S, label) => { const b = [...S.$('button')].find(x => x.textContent.startsWith(label)); assert(b, 'khong co nut ' + label); b.click(); return b; };
const copyAt = (S, i) => { const b = S.$('.aiplib-card button')[i]; assert(b && b.textContent === '📷 Copy ảnh', 'nut copy anh ' + i); b.click(); return b; };   // theo vi tri anh

(async () => {
  // ── pairs ──
  let S = page();
  const P = S.w.AiPlib.pairs, items = [{ t: 'Nhẫn Kim Tiền', m: 'Phú Quý' }, { t: 'Nhẫn Kim Tiền', m: 'Phú Quý', s: '12' }, { t: 'Nhẫn Khác', m: 'Phú Quý' }, { t: '', m: 'Chỉ Thương Mại' }, { t: 'Vòng', m: '' }];
  const j = x => JSON.stringify(x);
  assert.strictEqual(j(P(items, 'nhan kim tien')), j([['Nhẫn Kim Tiền', 'Phú Quý']]), 'gop trung, khong dau');
  assert.strictEqual(j(P(items, 'Phú Quý')), j([['Nhẫn Kim Tiền', 'Phú Quý'], ['Nhẫn Khác', 'Phú Quý']]), 'ten thuong mai -> cac ten san pham');
  assert.strictEqual(j(P(items, 'Chỉ Thương Mại'.normalize('NFD'))), j([['Chỉ Thương Mại', 'Chỉ Thương Mại']]));
  assert.strictEqual(j(P(items, '')), '[]'); assert.strictEqual(j(P(null, 'x')), '[]');
  assert.strictEqual(P(Array.from({ length: 9 }, (_, i) => ({ t: 'T' + i, m: 'Chung' })), 'chung').length, 5);

  // ── show ──
  const evil = '- Ý nghĩa: tài lộc\n<img src=x onerror=alert(1)>';
  const api = fakeApi({ ok: true, products: [{ name: 'Nhẫn', info: evil, images: imgs(8), more: true }, { name: 'Rỗng', info: '', images: [] }] });
  const L = [['Nhẫn', '']];
  S.w.AiPlib.show(S.host, L, api); assert(/Đang tải/.test(S.host.textContent) && /Thư viện sản phẩm/.test(S.host.textContent));
  await sleep(80);
  assert.strictEqual(api.q[0], JSON.stringify(L));
  assert.strictEqual(S.$('.aiplib-info')[0].textContent, evil, 'noi dung hien dang chu'); assert.strictEqual(S.$('.aiplib-info img').length, 0);
  assert.strictEqual(S.$('.aiplib-card').length, 6, '6 anh dau'); assert.strictEqual(S.$('.aiplib-thumb img').length, 6); assert(S.$('.aiplib-thumb img')[0].src === 'data:image/jpeg;base64,' + b64('img0'));
  assert(api.im.length === 6 && api.im.every(x => x.endsWith('@300')), 'anh nho'); assert(api.max <= 3, 'toi da 3 yeu cau song song: ' + api.max);
  assert.strictEqual(S.$('.aiplib-name').length, 0, 'bo san pham rong, con 1 thi khong ghi ten');
  assert(/Còn ảnh khác/.test(S.host.textContent));
  assert.strictEqual(S.$('.aiplib-open')[0].href, 'https://drive.google.com/file/d/img0/view');
  click(S, 'Xem thêm ảnh (còn 2)'); await sleep(60);
  assert.strictEqual(S.$('.aiplib-card').length, 8); assert([...S.$('button')].find(b => /Xem thêm/.test(b.textContent)).style.display === 'none');
  S.w.AiPlib.show(S.host, [['Nhẫn', '']], api); await sleep(20); assert(api.q.length === 1 && S.$('.aiplib-card').length === 8, 'goi lai cung san pham: giu nguyen');
  S.w.AiPlib.show(S.host, [], api); assert.strictEqual(S.host.textContent, '', 'bo chon -> xoa khoi');
  S.w.AiPlib.show(S.host, L, api); await sleep(60); assert(api.q.length === 1 && api.im.length === 8 && S.$('.aiplib-thumb img').length === 6, 'dung cache, khong tai lai');

  // ── copy ──
  let b = click(S, '📋 Copy nội dung'); await sleep(20); assert(S.clip.texts[0] === evil && /Đã copy/.test(b.textContent));
  b = copyAt(S, 1); assert.strictEqual(S.clip.writes.length, 1, 'goi clipboard.write ngay trong cu bam'); await sleep(40);
  assert(api.im.at(-1) === 'img1@1600', 'copy lay ban lon'); assert(S.clip.writes[0].blob.type === 'image/png' && S.clip.writes[0].blob.size === 'PNG4x3'.length, 'jpeg doi sang png');
  assert(/Đã copy — Ctrl\+V/.test(b.textContent) && b.disabled); await sleep(2600); assert(b.textContent === '📷 Copy ảnh' && !b.disabled, 'nut tro lai');
  api.mime = 'image/png'; copyAt(S, 2); await sleep(40); assert.strictEqual(S.clip.writes[1].blob.size, 'img2'.length, 'png dua thang');
  api.imgFail.img3 = 1; b = copyAt(S, 3); await sleep(40); assert(/Chưa copy được/.test(b.textContent) && b.title === 'hong img3', 'bao nguyen nhan: ' + b.title);
  S.clip.fail = true; b = copyAt(S, 4); await sleep(40); assert(/Chưa copy được/.test(b.textContent) && b.title === 'blocked');
  b = click(S, '📋 Copy nội dung'); await sleep(20); assert(/Chưa copy được/.test(b.textContent));

  // ── nhieu san pham, loi, rong, tra loi cu ──
  S = page(); const a2 = fakeApi({ ok: true, products: [{ name: 'A', info: 'ia', images: [] }, { name: 'B', info: '', images: imgs(1) }] });
  S.w.AiPlib.show(S.host, [['A', ''], ['B', '']], a2); await sleep(40); assert.strictEqual(texts(S, '.aiplib-name').join(), 'A,B');
  S = page(); const a3 = fakeApi({ ok: true, products: [{ name: 'A', info: '', images: [] }] }); S.w.AiPlib.show(S.host, [['A', '']], a3); await sleep(30); assert(/chưa có ảnh hay nội dung/.test(S.host.textContent));
  S = page(); const a4 = fakeApi({ ok: true, products: [{ name: 'A', info: 'ok', images: [] }] }); a4.fail = 'Lỗi API'; S.w.AiPlib.show(S.host, [['A', '']], a4); await sleep(30); assert(/Lỗi API/.test(S.host.textContent));
  a4.fail = null; click(S, 'Thử lại'); await sleep(30); assert(a4.q.length === 2 && /ok/.test(S.host.textContent), 'thu lai tai lai that');
  S = page(); const a5 = fakeApi({ ok: true, srcError: 'Khong mo duoc thu muc', products: [{ name: 'A', info: 'ok', images: [] }] }); S.w.AiPlib.show(S.host, [['A', '']], a5); await sleep(30); assert(/Khong mo duoc thu muc/.test(S.host.textContent));
  S.w.AiPlib.show(S.host, [], a5); S.w.AiPlib.show(S.host, [['A', '']], a5); await sleep(30); assert.strictEqual(a5.q.length, 2, 'loi Drive khong nho tam');
  S = page(); const a6 = fakeApi(q => ({ ok: true, products: [{ name: 'x', info: 'INFO ' + q, images: [] }] })); const slow = a6.product; a6.product = async q => { if (/CU/.test(q)) await sleep(60); return slow(q); };
  S.w.AiPlib.show(S.host, [['CU', '']], a6); S.w.AiPlib.show(S.host, [['MOI', '']], a6); await sleep(120); assert(/MOI/.test(S.host.textContent) && !/CU/.test(S.host.textContent), 'bo qua tra loi cu');
  S.w.AiPlib.show(null, [['A', '']], a6);

  // ── noi vao Pancake AI ──
  const psrc = read('extension-pancake/pancake-content.js'), bg = read('extension-pancake/pancake-background.js');
  const fnSpan = (src, sig) => { const i = src.indexOf(sig); if (i < 0) throw new Error('khong thay ' + sig); const st = src.lastIndexOf('\n', i) + 1; let d = 0, k = src.indexOf('{', i); for (let m = k; m < src.length; m++) { if (src[m] === '{') d++; else if (src[m] === '}' && --d === 0) return src.slice(st, m + 1); } };
  const wire = psrc.slice(psrc.indexOf('  const _pkPlibCall_ ='), psrc.indexOf('  function renderImgDyn_() {'));
  assert(wire.includes('function syncImgLib_'));
  S = page('<div id="panel"><div id="pk-img-dyn"></div><div id="pk-img-lib"></div></div>');
  const sent = []; let reply = m => (m.type === 'GET_PLIB_PRODUCT' ? { ok: true, data: { products: [{ name: 'Nhẫn', info: 'TU-VAN', images: imgs(1) }] } } : { ok: true, data: { base64: b64('z'), mimeType: 'image/png' } });
  const st = { ten: '' };
  const f = new S.w.Function('panelEl', 'safeSendMessage_', 'PK_API_ERR', '_imgFlatItems', '_imgBld', wire + '\nreturn syncImgLib_;');
  const sync = f(S.w.document.getElementById('panel'), (m, cb) => { sent.push(m); setTimeout(() => cb(reply(m)), 0); }, 'Lỗi API', [{ t: 'Nhẫn', m: 'N1' }], st);
  const lh = S.w.document.getElementById('pk-img-lib');
  sync(); assert.strictEqual(lh.textContent, ''); st.ten = 'Nhẫn'; sync(); await sleep(60);
  assert(/TU-VAN/.test(lh.textContent) && lh.querySelector('img')); assert.strictEqual(JSON.stringify(sent[0]), JSON.stringify({ type: 'GET_PLIB_PRODUCT', payload: { q: '[["Nhẫn","N1"]]' } }));
  assert.strictEqual(JSON.stringify(sent[1]), JSON.stringify({ type: 'GET_PLIB_IMAGE', payload: { id: 'img0', w: 300 } }));
  st.ten = ''; sync(); assert.strictEqual(lh.textContent, '');
  assert(/<div id="pk-img-dyn"><\/div>\s*<div id="pk-img-lib"><\/div>/.test(psrc), 'co cho hien trong panel');
  assert(/function renderImgDyn_\(\) \{\s*if \(typeof AiPlib !== 'undefined'\) Promise\.resolve\(\)\.then\(syncImgLib_\);/.test(psrc), 'moi lan ve lai deu dong bo');
  // background: dung URL
  const urls = []; let answer = { ok: true, products: [] };
  const handle = new Function('chrome', 'DEFAULT_SETTINGS', 'fetch', fnSpan(bg, 'async function handlePlib') + '\nreturn handlePlib;')({ storage: { sync: { get: async () => ({}) } } }, { gasUrl: 'https://gas.test/exec' }, async u => { urls.push(u); return { json: async () => answer }; });
  await handle('GET_PLIB_PRODUCT', { q: '[["A & B",""]]' }); await handle('GET_PLIB_IMAGE', { id: 'x_1', w: 300 });
  assert.strictEqual(urls[0], 'https://gas.test/exec?action=plibProduct&q=' + encodeURIComponent('[["A & B",""]]')); assert.strictEqual(urls[1], 'https://gas.test/exec?action=plibImage&id=x_1&w=300');
  answer = { error: 'Unknown action' }; await assert.rejects(handle('GET_PLIB_PRODUCT', { q: '' }), /Unknown action/);
  assert(/msg\?\.type === "GET_PLIB_PRODUCT" \|\| msg\?\.type === "GET_PLIB_IMAGE"/.test(bg));
  for (const cs of JSON.parse(read('extension-pancake/manifest.json')).content_scripts) assert(cs.js.indexOf('ai-thuvien.js') >= 0 && cs.js.indexOf('ai-thuvien.js') < cs.js.indexOf('pancake-content.js'), 'manifest nap ai-thuvien.js truoc content');
  // ── noi vao Zalo AI (song song) ──
  assert.strictEqual(read('extension-zalo/ai-thuvien.js'), lib, 'hai ban ai-thuvien.js phai giong het');
  const cssOf = p => { const s = read(p), i = s.indexOf('/* Khối "Thư viện sản phẩm"'); assert(i >= 0, p); return s.slice(i, s.indexOf('.aiplib-note', i) + 120).split('\n.aiplib-note')[0]; };
  assert.strictEqual(cssOf('extension-zalo/zalo-content.css'), cssOf('extension-pancake/pancake-content.css'), 'CSS khoi thu vien giong nhau');
  const zsrc = read('extension-zalo/zalo-content.js');
  const zwire = zsrc.slice(zsrc.indexOf('  async function _zaiPlibGet_'), zsrc.indexOf('  function renderImgDynZai_() {'));
  assert(zwire.includes('function syncImgLibZai_'));
  S = page('<div id="zai-img-lib"></div>');
  const zurls = []; let zfail = false;
  const zf = new S.w.Function('GAS_URL', 'fetch', '_zaiApiErr_', '_zaiImgFlatItems', '_zaiImgBld', zwire + '\nreturn syncImgLibZai_;');
  const zst = { ten: 'Nhẫn' };
  const zsync = zf('https://gas.test/exec', async u => { zurls.push(u); return { json: async () => zfail ? { error: 'Unknown action' } : /plibProduct/.test(u) ? { ok: true, products: [{ name: 'Nhẫn', info: 'TU-VAN-Z', images: imgs(1) }] } : { ok: true, base64: b64('z'), mimeType: 'image/png' } }; },
    (tag, raw) => ({ ok: false, error: 'Lỗi API', errorRaw: raw }), [{ t: 'Nhẫn', m: 'N1' }, { t: 'Vòng', m: '' }], zst);
  const zh = S.w.document.getElementById('zai-img-lib');
  zsync(); await sleep(60); assert(/TU-VAN-Z/.test(zh.textContent) && zh.querySelector('img'), zh.textContent);
  assert.strictEqual(zurls[0], 'https://gas.test/exec?action=plibProduct&q=' + encodeURIComponent('[["Nhẫn","N1"]]')); assert.strictEqual(zurls[1], 'https://gas.test/exec?action=plibImage&id=img0&w=300');
  zfail = true; zst.ten = 'Vòng'; zsync(); await sleep(40); assert(/Lỗi API/.test(zh.textContent) && !/Unknown/.test(zh.textContent), 'loi API chuan hoa');
  assert(zsrc.includes('<div id="zai-img-dyn"></div><div id="zai-img-lib"></div>'));
  assert(/function renderImgDynZai_\(\) \{\s*if \(typeof AiPlib !== 'undefined'\) Promise\.resolve\(\)\.then\(syncImgLibZai_\);/.test(zsrc));
  for (const cs of JSON.parse(read('extension-zalo/manifest.json')).content_scripts) assert(cs.js.indexOf('ai-thuvien.js') >= 0 && cs.js.indexOf('ai-thuvien.js') < cs.js.indexOf('zalo-content.js'));
  console.log('ALL AI THUVIEN TESTS PASSED');
  process.exit(0);
})().catch(e => { console.error('FAIL', e && e.stack || e); process.exit(1); });
