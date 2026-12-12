#!/usr/bin/env node
// Test (jsdom) Pancake AI — form "Tao mau luu san" (Duyen 21/10/2026): nhom SP tu bang gia, goi y ten SP, tu nhan nhom, tu dat tieu de, payload co `nhom`.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: chua cai jsdom'); process.exit(0); }
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const psrc = fs.readFileSync(path.join(__dirname, '..', 'extension-pancake', 'pancake-content.js'), 'utf8');
function fnSrc(src, name) { const i = src.indexOf('function ' + name); if (i < 0) throw new Error('khong thay ' + name); let d = 0, k = src.indexOf('{', i); for (let m = k; m < src.length; m++) { if (src[m] === '{') d++; else if (src[m] === '}') { d--; if (d === 0) return src.slice(i, m + 1); } } }
const a = psrc.indexOf('const _fold_ ='), b = psrc.indexOf('};', psrc.indexOf('const _itemNames_ =')) + 2;
const consts = psrc.slice(a, b);
const help = ['_stripVNlocal_', 'ensureTplCatalog_', 'tplLines_', 'tplBlocks_', 'blocksToContent_', 'tplText_', '_tplMeta_', 'openTplForm_'].map(n => fnSrc(psrc, n)).join('\n');
const esc = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ITEMS = [{ n: 'Nhẫn', t: 'Nhẫn Vàng 9999', m: 'Nhẫn Lộc', s: '', c: '', img: '' }, { n: 'Nhẫn', t: 'Nhẫn Bạc', m: '', s: '', c: '', img: '' },
  { n: 'Lắc', t: 'Lắc Tay Vàng', m: '', s: '', c: '', img: '' }, { n: 'Charm', t: 'Lắc Tay Vàng', m: '', s: '', c: '', img: '' }];
async function mk(catalogOk) {
  const dom = new JSDOM('<!doctype html><body><div id="panel"><div id="pk-tpl-form"></div></div></body>', { runScripts: 'outside-only' }), w = dom.window;
  const env = { calls: [], status: '', loaded: 0, listReload: 0 };
  const safe = (msg, cb) => { if (msg.type === 'GET_PRODUCT_IMAGE_FLAT') { env.loaded++; setTimeout(() => cb(catalogOk ? { ok: true, data: { items: ITEMS } } : { ok: false, error: 'loi' }), 0); }
    else { env.calls.push(msg.payload); setTimeout(() => cb({ ok: true }), 0); } };
  const f = new w.Function('panelEl', 'settings', 'safeSendMessage_', 'escapeHtml', 'setStatus', 'PK_API_ERR', 'loadMsgTemplates_',
    'let _imgFlatItems = null, _imgFlatLoading = false;\n' + consts + '\n' + help + '\nreturn { open: openTplForm_, items: () => _imgFlatItems };');
  const S = f(w.document.getElementById('panel'), { csName: 'Hoa' }, safe, esc, t => { env.status = t; }, 'LOI API', () => { env.listReload++; });
  return Object.assign(S, { env, w, host: w.document.getElementById('pk-tpl-form'), $: id => w.document.querySelector(id), err: () => (w.document.querySelector('#pk-tplm-err') || { textContent: '' }).textContent,
    setC: v => { const ta = w.document.querySelector('textarea[data-ta="0"]'); ta.value = v; ta.dispatchEvent(new w.Event('input', { bubbles: true })); } });
}
(async () => {
  let S = await mk(true); S.open(null); await sleep(20);
  const opts = id => [...S.w.document.querySelectorAll(id + ' option')].map(o => o.value);
  ok(S.$('.pk-tplm-title').textContent.includes('Tạo câu trả lời nhanh'), 'tieu de cua so la "Tao cau tra loi nhanh" (nhu Pancake)');
  ok(opts('#pk-tplm-nhom-dl').join('|') === 'Charm|Lắc|Nhẫn', 'datalist NHOM lay tu bang gia (sap xep, khong trung): ' + opts('#pk-tplm-nhom-dl').join('|'));
  ok(opts('#pk-tplm-prod-dl').length === 4 && opts('#pk-tplm-prod-dl').includes('Nhẫn Lộc'), 'datalist ten SP gom ten + ten thuong mai, khong trung');
  // chon nhom -> goi y ten SP thu hep theo nhom
  S.$('#pk-tplm-nhom').value = 'Nhẫn'; S.$('#pk-tplm-nhom').dispatchEvent(new S.w.Event('input'));
  ok(opts('#pk-tplm-prod-dl').join('|') === 'Nhẫn Bạc|Nhẫn Lộc|Nhẫn Vàng 9999', 'chon nhom Nhan -> chi goi y san pham trong nhom: ' + opts('#pk-tplm-prod-dl').join('|'));
  // tu nhan nhom khi ten khop (nhom dang trong)
  S.$('#pk-tplm-nhom').value = ''; S.$('#pk-tplm-product').value = 'nhan vang 9999'; S.$('#pk-tplm-product').dispatchEvent(new S.w.Event('input'));
  ok(S.$('#pk-tplm-nhom').value === 'Nhẫn' && S.$('#pk-tplm-hint').textContent.includes('tự nhận nhóm'), 'go ten SP (khong dau/khong phan biet hoa-thuong) -> tu nhan nhom Nhan');
  // khong ghi de nhom CS da chon
  S.$('#pk-tplm-nhom').value = 'Charm'; S.$('#pk-tplm-product').value = 'Nhẫn Bạc'; S.$('#pk-tplm-product').dispatchEvent(new S.w.Event('input'));
  ok(S.$('#pk-tplm-nhom').value === 'Charm', 'khong ghi de nhom CS da tu chon');
  // ten thuoc nhieu nhom -> khong tu chon, co goi y
  S.$('#pk-tplm-nhom').value = ''; S.$('#pk-tplm-product').value = 'Lắc Tay Vàng'; S.$('#pk-tplm-product').dispatchEvent(new S.w.Event('input'));
  ok(S.$('#pk-tplm-nhom').value === '' && S.$('#pk-tplm-hint').textContent.includes('nhiều nhóm'), 'ten SP thuoc nhieu nhom: khong tu doan, goi y chon');
  // ten chua co trong bang gia -> van luu duoc
  S.$('#pk-tplm-product').value = 'San pham moi tinh'; S.$('#pk-tplm-product').dispatchEvent(new S.w.Event('input'));
  ok(S.$('#pk-tplm-hint').textContent.includes('chưa có trong bảng giá'), 'ten ngoai bang gia: bao van luu duoc, AI nhan dien theo ten go');
  // validate
  S.$('#pk-tplm-product').value = ''; S.$('#pk-tplm-nhom').value = ''; S.$('#pk-tplm-topic').value = ''; S.setC('');
  S.$('#pk-tplm-save').click(); ok(S.env.calls.length === 0 && S.err().includes('nội dung'), 'thieu noi dung -> khong gui, bao loi ngay trong cua so');
  S.setC('Em chào chị\nDạ vâng ạ'); S.$('#pk-tplm-save').click();
  ok(S.env.calls.length === 0 && S.err().includes('nhóm sản phẩm'), 'khong co nhom/SP/tinh huong -> khong gui (AI khong biet dung cho dau)');
  // luu thanh cong: tu dat tieu de + payload co nhom
  S.$('#pk-tplm-nhom').value = 'Nhẫn'; S.$('#pk-tplm-product').value = 'Nhẫn Vàng 9999'; S.$('#pk-tplm-topic').value = 'Khách hỏi giá'; S.$('#pk-tplm-save').click(); await sleep(20);
  const p = S.env.calls[0];
  ok(p && p.nhom === 'Nhẫn' && p.product === 'Nhẫn Vàng 9999' && p.topic === 'Khách hỏi giá' && p.content === 'Em chào chị\u2028Dạ vâng ạ' && p.createdBy === 'Hoa', 'payload day du co nhom; khoi nhieu dong giu xuong dong (ma hoa U+2028)');
  ok(p.title === 'Nhẫn Vàng 9999 — Khách hỏi giá', 'bo trong tieu de -> tu dat theo san pham + tinh huong: ' + p.title);
  ok(!S.$('#pk-tplm-ovl') && S.env.listReload === 1 && S.env.status.includes('chờ duyệt'), 'luu xong: dong form, tai lai danh sach, bao cho duyet');
  // sua mau co san: dien lai nhom
  S = await mk(true); S.open({ id: 'z', title: 'T', content: 'C', nhom: 'Lắc', product: 'Lắc Tay Vàng', topic: 'x', tags: 'g' }); await sleep(20);
  ok(S.$('#pk-tplm-nhom').value === 'Lắc' && S.$('#pk-tplm-title').value === 'T' && S.$('textarea[data-ta="0"]').value === 'C', 'sua mau: dien san nhom/tieu de/noi dung');
  S.$('#pk-tplm-save').click(); await sleep(20); ok(S.env.calls[0].id === 'z' && S.env.calls[0].nhom === 'Lắc', 'sua giu id + nhom');
  // bang gia khong tai duoc -> form van dung duoc, go tay
  S = await mk(false); S.open(null); await sleep(20);
  S.$('#pk-tplm-nhom').value = 'Nhom tu go'; S.setC('Noi dung'); S.$('#pk-tplm-save').click(); await sleep(20);
  ok(S.env.calls.length === 1 && S.env.calls[0].nhom === 'Nhom tu go' && S.w.document.querySelectorAll('#pk-tplm-nhom-dl option').length === 0 && S.items() === null, 'bang gia loi: form van go tay duoc, khong khoa cache tai lai');
  // nhieu khoi: moi khoi = 1 DONG cua content (xuong dong trong khoi ma hoa U+2028), bo khoi rong; mau cu (ke ca CO dong trong) van moi dong 1 tin
  const bc = new Function(fnSrc(psrc, 'blocksToContent_') + '; return blocksToContent_;')(), tb = new Function(fnSrc(psrc, 'tplBlocks_') + '\n' + fnSrc(psrc, 'tplLines_') + '; return tplBlocks_;')();
  ok(bc(['Chào chị', '', ' Giá 1tr \n Ship free ']) === 'Chào chị\nGiá 1tr\u2028Ship free', 'blocksToContent_: moi khoi 1 dong, bo khoi rong, cat dong, xuong dong trong khoi = U+2028');
  ok(JSON.stringify(tb('A\nB')) === '["A","B"]' && JSON.stringify(tb('A\nA2\n\nB')) === '["A","A2","B"]' && JSON.stringify(tb('A\u2028A2\nB')) === '["A\\nA2","B"]', 'tplBlocks_: mau cu (ke ca co dong trong) moi dong 1 khoi, KHONG doi; khoi nhieu dong doc lai dung');
  console.log('ALL PANCAKE TPL FORM TESTS PASSED');
})().catch(e => { console.error('FAIL (ngoai le):', e); process.exit(1); });
