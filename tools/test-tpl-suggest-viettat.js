#!/usr/bin/env node
// Test (jsdom) CRM — ô "Gợi ý tin nhắn" tìm cả KHO VIẾT TẮT (2026-12-09): "tv" ra "2TVlackimvangda1" (chứa chuỗi, hoa/thường đều ra),
// tìm theo tên/nội dung ("kim túi"), mã viết tắt của mẫu tin, bỏ mục fromTpl (tránh trùng), chọn chủ đề thì chỉ lọc mẫu. Nạp THẬT js/20-loadaiexamples.js.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/jsd/node_modules/jsdom')); } catch (e2) { console.log('SKIP: thiếu jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'js', '20-loadaiexamples.js'), 'utf8');
const fv = fs.readFileSync(path.join(root, 'js', '01-fn-splitmulti.js'), 'utf8'), fi = fv.indexOf('function _foldVi('); let d0 = 0, fe = fv.indexOf('{', fi); for (let k = fe; k < fv.length; k++) { if (fv[k] === '{') d0++; else if (fv[k] === '}' && --d0 === 0) { fe = k + 1; break; } }
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok  ', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const TPLS = [
  { id: 't1', title: 'Tư vấn tỷ hưu', content: 'Dạ tỷ hưu hút tài lộc ạ', product: 'Tỷ hưu', topic: 'Khách hỏi tư vấn', tags: '', status: 'approved', abbr: 'tvth' },
  { id: 't2', title: 'Chào khách', content: 'Dạ chào chị ạ', product: '', topic: 'Chào', tags: '', status: 'approved', abbr: '' }];
const VT = [
  { id: 'v1', abbr: '2TVlackimvangda1', keyword: '', nhom: 'Tư vấn/Lắc', options: ['Dạ lắc kim vàng đá ạ', 'Dạ bên em còn mẫu khác ạ'], images: [{ id: 'i', name: 'a.jpg' }] },
  { id: 'v2', abbr: 'TV', keyword: 'tu van', nhom: '', options: ['Dạ em tư vấn cho chị {tên} ạ'] },
  { id: 'v3', abbr: 'ch', keyword: '', nhom: '', options: ['Chào chị, bên em có túi kim loại'] },
  { id: 'v4', abbr: 'zz', keyword: '', nhom: '', options: ['không liên quan'] },
  { id: 'v5', abbr: 'tvth', fromTpl: true, tplId: 't1', options: ['Dạ tỷ hưu hút tài lộc ạ'] }];
(async () => {
  const dom = new JSDOM('<!doctype html><body><div id="h"></div></body>', { runScripts: 'dangerously', url: 'https://crm.test/' });
  const w = dom.window; let loads = 0;
  w.esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  w.switchTab = () => {}; w.toast = () => {}; w.gsUrl = 'https://gas.test/exec'; w.currentUser = { name: 'Admin' };
  w.fetch = async () => ({ json: async () => ({ templates: TPLS, groups: [], canApprove: false, pendingCount: 0 }) });
  w.eval(fv.slice(fi, fe) + '\n' + js);
  w.eval('var _vtSt = { list: [], at: 0, loading: null }; var _VT_STALE_MS = 300000; var _noted = [];' +
    'function _vtNoteUse(id) { _noted.push(id); }; function _vtCustomerName() { return "Lan Anh"; }; function _vtResolve(t, n) { return t.split("{tên}").join(n.split(" ").pop()); };' +
    'function loadVietTat() { window.__loads = (window.__loads || 0) + 1; return Promise.resolve().then(function () { _vtSt.list = ' + JSON.stringify(VT) + '; _vtSt.at = Date.now(); }); }');
  await w.loadMsgTemplates(); await sleep(10);
  const host = w.document.getElementById('h'), picks = [];
  w.tplSuggestMount(host, { onPick: (t) => picks.push(t) }); await sleep(10);
  ok(w.__loads === 1, 'mở ô gợi ý → tự nạp kho Viết tắt đúng 1 lần');
  const q = host.querySelector('.tpl-sg-q'), res = () => host.querySelector('.tpl-sg-res').innerHTML, type = async (v) => { q.value = v; q.dispatchEvent(new w.Event('input')); await sleep(5); };
  await type('tv');
  ok(/2TVlackimvangda1/.test(res()), '"tv" ra mã 2TVlackimvangda1 (khớp chuỗi giữa mã)');
  ok(res().indexOf('2TVlackimvangda1') > -1 && /Viết tắt khớp \(2\)/.test(res()), 'ra đúng 2 viết tắt (2TV… và TV), mục fromTpl không bị đếm trùng');
  ok(/tvth/.test(res()) && /Mẫu tin nhắn khớp \(1\)/.test(res()), 'mẫu tin có mã viết tắt tvth cũng ra ở phần mẫu');
  await type('TV'); const up = res(); await type('tV'); ok(up === res(), 'viết hoa / thường cho kết quả y hệt');
  ok(res().indexOf('>⌨️ TV<') < res().indexOf('>⌨️ 2TVlackimvangda1<'), 'khớp NGUYÊN mã (TV) xếp trước khớp một phần');
  await type('kim túi'); ok(/⌨️ ch</.test(res()) && !/2TVlackimvangda1/.test(res()), '"kim túi": chỉ mục có cả 2 từ (nội dung "túi kim loại") ra, không ra mục chỉ có "kim vàng"');
  await type('lac kim vang'); ok(/2TVlackimvangda1/.test(res()), 'gõ không dấu "lac kim vang" vẫn ra theo nội dung "lắc kim vàng"');
  await type('tư vấn'); ok(/>⌨️ TV</.test(res()), 'tìm theo từ khoá của viết tắt (tu van) ra mục TV');
  await type('zzzxxx'); ok(/Không có mẫu hay viết tắt nào khớp/.test(res()), 'không khớp → báo rõ');
  await type('');
  ok(!/Viết tắt khớp/.test(res()) && /Tư vấn tỷ hưu/.test(res()), 'ô trống: KHÔNG đổ cả kho viết tắt, chỉ hiện mẫu như cũ');
  await type('tv'); const btn = [...host.querySelectorAll('button[data-vi]')].find((x) => /lắc kim vàng/.test(x.parentNode.textContent)); btn.click();
  ok(picks.length === 1 && picks[0].content === 'Dạ lắc kim vàng đá ạ' && w.eval('_noted').join() === 'v1', 'bấm nút → onPick nhận nội dung đã xử lý + ghi lượt dùng');
  const b2 = [...host.querySelectorAll('button[data-vi]')].find((x) => /em tư vấn/.test(x.parentNode.textContent)); b2.click();
  ok(picks[1].content === 'Dạ em tư vấn cho chị Anh ạ', 'biến {tên} được thay bằng tên khách đang chọn');
  await type('tv'); host.querySelector('button[data-ti]') && host.querySelector('button[data-ti]').click(); await sleep(5);
  ok(!/Viết tắt khớp/.test(res()), 'chọn chủ đề hội thoại → chỉ lọc mẫu tin, ẩn phần viết tắt');
  console.log('ALL TPL SUGGEST VIETTAT TESTS PASSED');
})();
