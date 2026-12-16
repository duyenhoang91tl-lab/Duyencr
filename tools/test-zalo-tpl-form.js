#!/usr/bin/env node
// Test (jsdom) Zalo AI — form "Tao mau luu san" (song song voi Pancake AI): nhom SP tu bang gia, goi y ten SP, tu nhan nhom, tu dat tieu de, payload co `nhom`; nhom de trong = '' (server tu phan loai).
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: chua cai jsdom'); process.exit(0); }
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const zsrc = fs.readFileSync(path.join(__dirname, '..', 'extension-zalo', 'zalo-content.js'), 'utf8');
function fnSrc(src, name) { const i = src.indexOf('function ' + name); if (i < 0) throw new Error('khong thay ' + name); let d = 0, k = src.indexOf('{', i); for (let m = k; m < src.length; m++) { if (src[m] === '{') d++; else if (src[m] === '}') { d--; if (d === 0) return src.slice(i, m + 1); } } }
function constSrc(src, name) { const i = src.indexOf('const ' + name + ' ='); if (i < 0) throw new Error('khong thay const ' + name); const j = src.indexOf('\n  };', i); const k = src.indexOf('\n', i); return src.slice(i, (src.slice(i, k).trim().endsWith(';') || src.slice(i, k).trim().endsWith('}') ) ? k : j + 5); }
const help = [fnSrc(zsrc, 'zaiTplLines_'), fnSrc(zsrc, '_zaiTplMeta_'), fnSrc(zsrc, 'zaiTplBlockFiles_'), fnSrc(zsrc, 'zaiFold_'), fnSrc(zsrc, '_zaiLocalStripVN_'), constSrc(zsrc, '_zaiItemFold_'), constSrc(zsrc, '_zaiItemNames_'), fnSrc(zsrc, 'zaiEnsureTplCatalog_'), fnSrc(zsrc, 'openTplFormZai_'), zsrc.slice(zsrc.indexOf('  // <<ZAI-TPLFORM-BEGIN>>'), zsrc.indexOf('  // <<ZAI-TPLFORM-END>>')), "const _zaiVnSort_ = (a, b) => String(a).localeCompare(String(b), 'vi', { numeric: true });"].join('\n');   // B5c: trình soạn khối sinh từ Pancake
const setTxt = (S, v) => { const ta = S.w.document.querySelector('textarea[data-ta="0"]'); ta.value = v; ta.dispatchEvent(new S.w.Event('input', { bubbles: true })); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ITEMS = [{ n: 'Nhẫn', t: 'Nhẫn Vàng 9999', m: 'Nhẫn Lộc' }, { n: 'Nhẫn', t: 'Nhẫn Bạc', m: '' }, { n: 'Lắc', t: 'Lắc Tay Vàng', m: '' }, { n: 'Charm', t: 'Lắc Tay Vàng', m: '' }];
async function mk(catalogOk) {
  const dom = new JSDOM('<!doctype html><body><div id="zai-tpl-form"></div></body>', { runScripts: 'outside-only' }), w = dom.window;
  const env = { calls: [], status: '', reload: 0, fetches: 0 };
  const fetchFn = async (url) => { env.fetches++; if (!catalogOk) throw new Error('mang loi'); return { json: async () => ({ ok: true, items: ITEMS }) }; };
  const call = async (type, p) => { env.calls.push(p); return { ok: true }; };
  const f = new w.Function('document', 'escHtml', 'escAttrZai_', '_currentCS', '_zaiTplStatus_', '_zaiTplCall_', 'loadMsgTemplatesZai_', 'GAS_URL', 'fetch',
    'let _zaiTplCatalog_ = null, _zaiTplCatalogLoading_ = false;\n' + help + '\nreturn { open: openTplFormZai_, cat: () => _zaiTplCatalog_ };');
  const S = f(w.document, esc, esc, 'Hoa', t => { env.status = t; }, call, () => { env.reload++; }, 'https://gas.test/exec', fetchFn);
  return Object.assign(S, { env, w, host: w.document.getElementById('zai-tpl-form'), $: id => w.document.querySelector(id) });
}
(async () => {
  let S = await mk(true); S.open(null); await sleep(20);
  const opts = id => [...S.w.document.querySelectorAll(id + ' option')].map(o => o.value);
  const fire = (el, ev) => el.dispatchEvent(new S.w.Event(ev));
  ok(S.w.document.querySelector('.zai-tplm-title').textContent.includes('Tạo câu trả lời nhanh'), 'tieu de cua so noi');
  ok(opts('#zai-tplm-nhom-dl').join('|') === 'Charm|Lắc|Nhẫn', 'datalist nhom tu bang gia: ' + opts('#zai-tplm-nhom-dl').join('|'));
  S.$('#zai-tplm-nhom').value = 'Nhẫn'; fire(S.$('#zai-tplm-nhom'), 'input');
  ok(opts('#zai-tplm-prod-dl').join('|') === 'Nhẫn Bạc|Nhẫn Lộc|Nhẫn Vàng 9999', 'chon nhom -> goi y ten SP trong nhom: ' + opts('#zai-tplm-prod-dl').join('|'));
  S.$('#zai-tplm-nhom').value = ''; S.$('#zai-tplm-product').value = 'nhan vang 9999'; fire(S.$('#zai-tplm-product'), 'input');
  ok(S.$('#zai-tplm-nhom').value === 'Nhẫn' && S.$('#zai-tplm-hint').textContent.includes('tự nhận nhóm'), 'go ten SP -> tu nhan nhom');
  S.$('#zai-tplm-nhom').value = 'Charm'; S.$('#zai-tplm-product').value = 'Nhẫn Bạc'; fire(S.$('#zai-tplm-product'), 'input');
  ok(S.$('#zai-tplm-nhom').value === 'Charm', 'khong ghi de nhom da chon');
  S.$('#zai-tplm-nhom').value = ''; S.$('#zai-tplm-product').value = 'Lắc Tay Vàng'; fire(S.$('#zai-tplm-product'), 'input');
  ok(S.$('#zai-tplm-nhom').value === '' && S.$('#zai-tplm-hint').textContent.includes('nhiều nhóm'), 'ten thuoc nhieu nhom: chi goi y');
  S.$('#zai-tplm-product').value = 'SP la'; fire(S.$('#zai-tplm-product'), 'input');
  ok(S.$('#zai-tplm-hint').textContent.includes('chưa có trong bảng giá'), 'ten ngoai bang gia: van luu duoc');
  S.$('#zai-tplm-product').value = ''; S.$('#zai-tplm-save').click(); ok(S.env.calls.length === 0 && S.$('#zai-tplm-err').textContent.includes('nội dung'), 'thieu noi dung (loi trong cua so)');
  setTxt(S, 'A\nB'); S.$('#zai-tplm-save').click(); ok(S.env.calls.length === 0 && S.$('#zai-tplm-err').textContent.includes('nhóm sản phẩm'), 'khong nhom/SP/tinh huong -> khong gui');
  S.$('#zai-tplm-nhom').value = 'Nhẫn'; S.$('#zai-tplm-product').value = 'Nhẫn Vàng 9999'; S.$('#zai-tplm-topic').value = 'Hỏi giá'; S.$('#zai-tplm-save').click(); await sleep(20);
  const p = S.env.calls[0];
  ok(p && p.nhom === 'Nhẫn' && p.product === 'Nhẫn Vàng 9999' && p.content === 'A\u2028B' && p.createdBy === 'Hoa' && p.title === 'Nhẫn Vàng 9999 — Hỏi giá', 'payload day du + tieu de tu dat: ' + JSON.stringify(p));
  ok(!S.$('#zai-tplm-ovl') && S.env.reload === 1 && S.env.status.includes('chờ duyệt'), 'luu xong: dong form, tai lai, bao cho duyet');
  // nhom de trong -> gui '' (server tu phan loai)
  S = await mk(true); S.open(null); await sleep(20);
  S.$('#zai-tplm-topic').value = 'Hỏi giá'; setTxt(S, 'X'); S.$('#zai-tplm-save').click(); await sleep(20);
  ok(S.env.calls[0].nhom === '', 'nhom de trong gui "" de server tu phan loai');
  // sua: nhom tu phan loai khong dien san; nhom chon tay dien san
  S = await mk(true); S.open({ id: 'z', title: 'T', content: 'C', nhom: 'Lắc', nhomAuto: true, product: 'x' }); await sleep(20);
  ok(S.$('#zai-tplm-nhom').value === '', 'nhom tu phan loai KHONG dien san vao o');
  S.$('#zai-tplm-save').click(); await sleep(20); ok(S.env.calls[0].id === 'z' && S.env.calls[0].nhom === '', 'sua giu id, nhom van de trong (tiep tuc tu phan loai)');
  S = await mk(true); S.open({ id: 'z', title: 'T', content: 'C', nhom: 'Lắc', nhomAuto: false, product: 'x' }); await sleep(20);
  ok(S.$('#zai-tplm-nhom').value === 'Lắc', 'nhom chon tay duoc dien san khi sua');
  // bang gia loi
  S = await mk(false); S.open(null); await sleep(20);
  S.$('#zai-tplm-nhom').value = 'Tu go'; setTxt(S, 'N'); S.$('#zai-tplm-save').click(); await sleep(20);
  ok(S.env.calls.length === 1 && S.env.calls[0].nhom === 'Tu go' && S.cat() === null, 'bang gia loi: van go tay duoc, khong khoa cache');
  console.log('ALL ZALO TPL FORM TESTS PASSED');
})().catch(e => { console.error('FAIL (ngoai le):', e && e.message); process.exit(1); });
