// Test GAS thu vien san pham cho extension (plibProduct / plibImage, khong can dang nhap) voi Sheet/Drive gia. Chay: node tools/test-plib-ext.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const { fnSource } = require('./_gas-fn');
const src = fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8');
const i0 = src.indexOf('var SH_PLIB_ ='), i1 = src.indexOf('function plibDoGet_');
const x0 = src.indexOf('var PLIBX_MAX_PRODUCTS_'), x1 = src.indexOf('\n}\n', src.indexOf('function plibExtGet_(')) + 3;
assert(i0 > 0 && i1 > i0 && x0 > 0 && x1 > x0);
const code = src.slice(i0, i1) + src.slice(x0, x1);

const shs = {}, rowsOf = {};
const mk = n => { const rows = rowsOf[n] = [['h']]; return { getLastRow: () => rows.length, getRange: (r, c, nr, nc) => ({ getValues: () => rows.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + (nc || 1))) }) }; };
const getSheet = n => shs[n] || (shs[n] = mk(n));
const it = a => { let i = 0; return { hasNext: () => i < a.length, next: () => a[i++] }; };
const folders = {}, files = {}; let scans = 0;
const mkF = (id, name, parent) => { const f = { id, kids: [], files: [], getId: () => id, getName: () => name, getParents: () => it(parent ? [parent] : []), getFolders: () => { scans++; return it(f.kids); }, getFiles: () => it(f.files) }; if (parent) parent.kids.push(f); folders[id] = f; return f; };
const img = (id, name, parent, mime, bytes) => { const f = { getId: () => id, getName: () => name, getMimeType: () => mime || 'image/jpeg', getParents: () => it(parent ? [parent] : []), getBlob: () => ({ getBytes: () => Buffer.alloc(bytes || 10, 1), getContentType: () => mime || 'image/jpeg' }) }; if (parent) parent.files.push(f); files[id] = f; return f; };
const root = mkF('SRCROOT0001', 'Hình ảnh theo File Giá', null);
const nhom = mkF('GRPNHAN00001', 'Nhẫn', root), fKim = mkF('FOLDKIM00001', 'Nhẫn Kim Tiền', nhom), fAlt = mkF('FOLDALT00001', 'KIM TIEN phu quy', nhom), fTay = mkF('FOLDTAY00001', 'Thư mục gắn tay', nhom);
img('d_b', 'b.jpg', fKim); img('d_a', 'a.jpg', fKim); img('d_pdf', 'bang-gia.pdf', fKim, 'application/pdf'); img('d_alt', 'c.jpg', fAlt); img('d_tay', 't.png', fTay, 'image/png');
img('d_big', 'big.jpg', fKim, 'image/jpeg', 4 * 1024 * 1024);
const outside = mkF('OUTSIDE00001', 'Ngoài', null); img('o_secret', 'cccd.jpg', outside); img('o_up', 'upload.jpg', null); img('o_del', 'xoa.jpg', null); img('o_doc', 'hopdong.pdf', null, 'application/pdf');
// ThuVienSP: id,key,productName,group,fileId,url,name,mime,size,by,at,deleted
getSheet('ThuVienSP'); const plRow = (id, key, fid, del) => rowsOf.ThuVienSP.push([id, key, 'x', '', fid, '', fid + '.jpg', 'image/jpeg', 1, 'a', 't', del || '']);
plRow('p1', 'nhan kim tien', 'o_up'); plRow('p2', 'nhan kim tien', 'o_del', '1'); plRow('p3', 'vong khac', 'o_other'); plRow('p4', 'nhan kim tien', 'o_doc', '1');
getSheet('ThuVienSPInfo'); rowsOf.ThuVienSPInfo.push(['nhan kim tien', 'Nhẫn Kim Tiền', '', '- Ý nghĩa: tài lộc', 'ad', 't']);
getSheet('ThuVienSPLink');

const cache = {}; const fetches = []; let thumbMode = 'ok';
const ctx = {
  getSheet_: getSheet, jsonOut_: o => o,
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => k === 'PLIB_SRC_FOLDER_ID' ? 'SRCROOT0001' : null }) },
  _cacheGetBig_: k => cache[k] || null, _cachePutBig_: (k, v) => { cache[k] = v; },
  Session: { getEffectiveUser: () => ({ getEmail: () => 'owner@x.com' }) },
  ScriptApp: { getOAuthToken: () => 'OAUTH' },
  UrlFetchApp: { fetch: (url, o) => { fetches.push({ url, o }); if (thumbMode === 'throw') throw new Error('net'); const ok = thumbMode === 'ok'; return { getResponseCode: () => thumbMode === '403' ? 403 : 200, getBlob: () => ({ getContentType: () => ok || thumbMode === '403' ? 'image/jpeg' : 'text/html', getBytes: () => Buffer.from('thumb') }) }; } },
  DriveApp: { getFolderById: id => { if (!folders[id]) throw new Error('khong co'); return folders[id]; }, getFileById: id => { if (!files[id]) throw new Error('khong co'); return files[id]; } },
  Utilities: { base64Encode: b => Buffer.from(b).toString('base64') },
  Date, Math, Number, String, JSON, encodeURIComponent
};
vm.createContext(ctx);
vm.runInContext(fnSource('_stripVN_') + '\n' + code, ctx);
vm.runInContext('var _DRIVE_IMG_MAX_BYTES_ = 3 * 1024 * 1024;\n' + fnSource('_driveImageBase64_'), ctx);
const prod = q => ctx.plibProduct_({ q: JSON.stringify(q) });
const ids = p => p.images.map(x => x.id).join(',');

// ── plibProduct ──
for (const bad of [{}, { q: '' }, { q: 'rac' }, { q: '[]' }, { q: '[[""]]' }, { q: '{"a":1}' }]) assert.strictEqual(ctx.plibProduct_(bad).ok, false, JSON.stringify(bad));
let r = prod([['Nhẫn Kim Tiền', 'Kim Tiền Phú Quý']]);
assert(r.ok && r.products.length === 1 && !r.srcError, JSON.stringify(r));
let p = r.products[0];
assert.strictEqual(p.key, 'nhan kim tien'); assert.strictEqual(p.info, '- Ý nghĩa: tài lộc', 'tra ca noi dung tu van');
assert.strictEqual(ids(p), 'o_up,d_a,d_b,d_big,d_alt', 'anh CRM truoc, roi anh thu muc trung ten SP + ten thuong mai, xep theo ten, bo pdf va anh da xoa');
assert.strictEqual(p.images[0].src, 'crm'); assert.strictEqual(p.images[1].src, 'drive'); assert.strictEqual(p.more, false);
const s0 = scans; prod([['Nhẫn Kim Tiền']]); assert.strictEqual(scans, s0, 'lan 2 dung cache cay thu muc');
// gan tay thang khop ten
rowsOf.ThuVienSPLink.push(['nhan kim tien', 'Nhẫn Kim Tiền', 'FOLDTAY00001', 'Thư mục gắn tay', 'ad', 't']);
assert.strictEqual(ids(prod([['Nhẫn Kim Tiền', 'Kim Tiền Phú Quý']]).products[0]), 'o_up,d_tay', 'link gan tay thang');
// link gan tay tro ra ngoai cay anh -> khong liet ke
rowsOf.ThuVienSPLink[1][2] = 'OUTSIDE00001';
assert.strictEqual(ids(prod([['Nhẫn Kim Tiền']]).products[0]), 'o_up', 'thu muc ngoai goc khong duoc doc');
rowsOf.ThuVienSPLink[1][2] = 'GONE00000001';
r = prod([['Nhẫn Kim Tiền']]); assert(r.ok && /owner@x.com/.test(r.srcError) && ids(r.products[0]) === 'o_up' && r.products[0].info, 'loi Drive van tra anh CRM + noi dung');
rowsOf.ThuVienSPLink.length = 1;
// san pham khong co gi; trung key gop; toi da 5
r = prod([['Chưa Có Gì'], ['chua co gi'], ['A'], ['B'], ['C'], ['D'], ['E']]);
assert.strictEqual(r.products.length, 4, 'chi xet 5 muc dau, trung key gop');
assert(r.products[0].info === '' && r.products[0].images.length === 0);
// gioi han so anh
for (let i = 0; i < 70; i++) plRow('m' + i, 'nhieu anh', 'many' + i);
p = prod([['Nhiều Ảnh']]).products[0]; assert(p.images.length === 60 && p.more === true && p.images[0].id === 'many69', 'toi da 60, moi nhat truoc');

// ── plibImage: CHI anh thuoc thu vien ──
const im = (id, w) => ctx.plibImage_({ id, w });
r = im('d_a'); assert(r.ok && r.base64 === Buffer.from('thumb').toString('base64') && r.mimeType === 'image/jpeg', JSON.stringify(r));
assert(/thumbnail\?id=d_a&sz=w400$/.test(fetches.at(-1).url) && fetches.at(-1).o.headers.Authorization === 'Bearer OAUTH');
im('d_a', 99999); assert(/sz=w1600$/.test(fetches.at(-1).url)); im('d_a', 5); assert(/sz=w100$/.test(fetches.at(-1).url));
assert(im('o_up').ok, 'anh tai len CRM');
for (const id of ['o_secret', 'o_del', 'o_doc', 'd_pdf']) { const n = fetches.length; const x = im(id); assert(!x.ok && x.code === 'FORBIDDEN' && !x.base64, id + ' phai bi chan'); assert.strictEqual(fetches.length, n, 'khong tai byte anh bi chan'); }
for (const id of ['', 'a/b', '../x', 'nope']) assert.strictEqual(im(id).ok, false, 'id ' + id);
for (const mode of ['403', 'html', 'throw']) { thumbMode = mode; r = im('d_a'); assert(r.ok && r.base64 === Buffer.alloc(10, 1).toString('base64'), 'thumbnail loi (' + mode + ') -> dung tep goc'); r = im('d_big'); assert(!r.ok && /3MB/.test(r.error), 'tep goc qua 3MB'); }
thumbMode = 'ok'; assert(im('d_big').ok, 'anh lon van lay duoc ban thu nho');

// ── route: mo cho extension, KHONG can token ──
assert(ctx.plibExtGet_('plibProduct', { q: '[["Nhẫn Kim Tiền"]]' }).ok && ctx.plibExtGet_('plibImage', { id: 'd_a' }).ok);
assert.strictEqual(ctx.plibExtGet_('plibProduct', undefined).ok, false);
assert(/action === 'plibProduct' \|\| action === 'plibImage'\) return plibExtGet_/.test(fnSource('doGetCore_')), 'doGetCore_ co route');
console.log('OK test-plib-ext');

// ── noi dung tu van cho AI ──
const info = rowsOf.ThuVienSPInfo; info.length = 1;
const addInfo = (name, text) => info.push([ctx._plibKey_(name), name, '', text, 'ad', 't']);
addInfo('Nhẫn', 'CHUNG-NHAN'); addInfo('Nhẫn Kim Tiền', 'KIM-TIEN'); addInfo('Vòng cuốn Nam Bích', 'NAM-BICH'); addInfo('Charm Hồ Ly', 'HO-LY'); addInfo('Hạt Moon', ''); addInfo('Combo: Tết An Khang', 'COMBO-TET');
const ai = m => ctx._plibAiBlock_(m);
assert.strictEqual(ai('[TN khách] nhẫn kim tiền ý nghĩa gì shop'), '## Nhẫn Kim Tiền\nKIM-TIEN', 'ten dai thang ten ngan nam trong no');
assert.strictEqual(ai('[TN khách] NHAN KIM TIEN y nghia gi'.normalize('NFD')), '## Nhẫn Kim Tiền\nKIM-TIEN', 'khong dau / hoa thuong');
assert.strictEqual(ai('tư vấn nhẫn kim tiền'.normalize('NFD')), '## Nhẫn Kim Tiền\nKIM-TIEN', 'chu to hop (NFD)');
assert.strictEqual(ai('nhẫn nào đẹp'), '## Nhẫn\nCHUNG-NHAN');
assert.strictEqual(ai('vòng nam bích cuốn giá sao'), '## Vòng cuốn Nam Bích\nNAM-BICH', 'ten >=3 tu cho dao thu tu');
assert.strictEqual(ai('hồ ly có charm không'), '## Charm Hồ Ly\nHO-LY', '3 tu dao thu tu');
assert.strictEqual(ai('combo tết an khang gồm gì'), '## Combo: Tết An Khang\nCOMBO-TET', 'combo: khong can go chu combo');
assert(ai('tết an khang').includes('COMBO-TET'));
for (const m of ['', 'ok', 'chào shop', 'nhanh lên shop', 'hạt moon còn không', 'kim tiền']) assert.strictEqual(ai(m), '', 'khong khop: ' + m);
const all = ai('nhẫn kim tiền, vòng cuốn nam bích, charm hồ ly và combo tết an khang'); assert.strictEqual((all.match(/^## /gm) || []).length, 3, 'toi da 3 SP');
addInfo('Lắc Tay Dài', 'x'.repeat(3000)); assert(ai('lắc tay dài').length < 1560 && ai('lắc tay dài').endsWith('...'), 'cat noi dung dai');
const bp = fnSource('_buildAISystemPrompt_'); assert(bp.indexOf('_plibAiBlock_(userMsg)') > 0 && bp.indexOf('_plibAiBlock_') > bp.indexOf('if (withProducts)') && /if \(plibBlock\) parts\.push/.test(bp));
// chay that _buildAISystemPrompt_ voi cac nguon khac de trong: khong bat Tra cuu san pham van co noi dung
Object.assign(ctx, { readAIContext_: () => ({ products: [], faqs: [], combos: [] }), _bannedWordsPromptBlock_: () => '', readFaqSheet_: () => '', _tplPromptBlock_: () => '', readCTKMPromotions_: () => '', _priceVariantsForPrompt_: () => '', readExternalProductSheet_: () => '', readDriveKnowledgeFolder_: () => '', _aiStyleBlock_: () => '' });   // _aiStyleBlock_ (khối giọng văn, commit 8965826e) không liên quan thư viện SP → giả rỗng
vm.runInContext(bp, ctx);
assert(ctx._buildAISystemPrompt_('nhẫn kim tiền', false).includes('THONG TIN TU VAN SAN PHAM') && ctx._buildAISystemPrompt_('nhẫn kim tiền', false).includes('KIM-TIEN'));
assert(!ctx._buildAISystemPrompt_('chào shop', true).includes('THONG TIN TU VAN SAN PHAM'));
ctx._plibInfoRows_ = () => { throw new Error('sheet loi'); }; assert(ctx._buildAISystemPrompt_('nhẫn kim tiền', true).length > 50, 'loi thu vien khong lam hong AI');
console.log('OK test-plib-ext AI');
