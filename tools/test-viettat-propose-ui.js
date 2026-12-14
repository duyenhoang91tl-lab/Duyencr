#!/usr/bin/env node
// Test (jsdom, 2026-12-10): CRM Viết tắt — khối "Đề xuất mục chung chờ duyệt": admin tích chọn + duyệt/từ chối HÀNG LOẠT; nhân viên không thấy khối admin. Nạp THẬT js/57-viettat.js + khối #vt-section của index.html.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/jsd/node_modules/jsdom')); } catch (e2) { console.log('SKIP: thiếu jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js', '57-viettat.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const m = html.match(/<div id="vt-section"[\s\S]*?<div id="vt-list"[^>]*><\/div>\s*<\/div>/);
const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ITEMS = [
  { id: 'p1', kind: 'new', abbr: 'tuitien', nhom: 'Túi', options: ['Túi tiền giá 500k'], proposer: 'Hoa', status: 'pending', createdAt: '2026-12-09T01:00:00Z' },
  { id: 'p2', kind: 'new', abbr: 'chao', nhom: '', options: ['Chào chị', 'Dạ chào'], proposer: 'Lan', status: 'pending', createdAt: '2026-12-09T02:00:00Z' },
  { id: 'p3', kind: 'vt', targetId: 'vt_1', abbr: 'gb', nhom: '', options: ['Giá mới'], proposer: 'Hoa', status: 'pending', conflict: true, target: { abbr: 'gb', options: ['Giá cũ'] }, createdAt: '2026-12-09T03:00:00Z' },
  { id: 'p4', kind: 'new', abbr: 'cu', options: ['x'], proposer: 'Hoa', status: 'approved', decidedBy: 'Duyen', createdAt: '2026-12-01T01:00:00Z' }];
async function boot(admin) {
  const dom = new JSDOM('<!doctype html><body>' + m[0] + '</body>', { runScripts: 'dangerously', url: 'https://crm.test/', pretendToBeVisual: true }), w = dom.window, posts = [];
  w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.alert = () => {}; w.uiConfirm = async () => true; w.prompt = () => 'Sai giá';
  w.fetch = async (u, init) => {
    if (init && init.body) { const b = JSON.parse(init.body); posts.push(b); return { json: async () => ({ ok: true, done: b.ids.length, ids: b.ids, failed: [] }) }; }
    if (/action=vietTatProposals/.test(u)) return { json: async () => ({ ok: true, admin, pending: 3, items: admin ? ITEMS : ITEMS.slice(0, 1) }) };
    return { json: async () => ({ snippets: [], canTeam: admin, me: 'X' }) }; };
  w.switchTab = () => {}; w.eval('var currentPhone="";var allCustomers=[];'); w.eval(code); await sleep(20);
  return { w, posts, $: (id) => w.document.getElementById(id), cbs: () => [...w.document.querySelectorAll('.vt-prop-cb')] };
}
(async () => {
  ok(!!m, 'index.html có khối #vt-section'); let t = await boot(true); await t.w.vtPropLoad(true);
  ok(t.$('vt-prop-box').style.display === 'block' && /\(3\)/.test(t.$('vt-prop-title').textContent), 'admin: khối hiện, 3 đề xuất chờ duyệt');
  ok(t.cbs().length === 3 && !/cu</.test(t.$('vt-prop-list').textContent.replace('tuitien', '')), 'mặc định chỉ liệt kê CHỜ DUYỆT (đã duyệt ẩn), mỗi cái có ô tích');
  ok(/mục gốc đã đổi/.test(t.$('vt-prop-list').textContent) && /Hiện tại/.test(t.$('vt-prop-list').textContent), 'đề xuất sửa: cảnh báo mục gốc đã đổi + hiện nội dung hiện tại');
  ok(t.$('vt-prop-ok').disabled, 'chưa chọn → Duyệt tắt');
  t.w.vtPropAll(true); ok(t.cbs().every((c) => c.checked) && /Đã chọn 3/.test(t.$('vt-prop-n').textContent), 'Chọn tất cả → 3');
  t.cbs()[1].checked = false; t.cbs()[1].dispatchEvent(new t.w.Event('change')); ok(/Đã chọn 2/.test(t.$('vt-prop-n').textContent), 'bỏ tích 1 → 2');
  await t.w.vtPropDo('approve'); const p = t.posts.find((x) => x.action === 'vietTatDecideMany');
  ok(p && p.decision === 'approve' && p.ids.join() === 'p1,p3', '1 lần gọi vietTatDecideMany đúng id: ' + JSON.stringify(p && p.ids));
  ok(!t.posts.some((x) => x.action === 'vietTatDecide'), 'không gọi từng đề xuất một');
  t.posts.length = 0; t.w.vtPropSel('p2', true); await t.w.vtPropDo('reject');
  ok(t.posts[0] && t.posts[0].decision === 'reject' && t.posts[0].note === 'Sai giá', 'Từ chối kèm lý do');
  t.$('vt-prop-hist').checked = true; t.w.vtPropRender(); ok(/đã duyệt/.test(t.$('vt-prop-list').textContent) && t.cbs().length === 3, 'bật "hiện cả đã xử lý": thấy mục đã duyệt, không có ô tích');
  t = await boot(false); await t.w.vtPropLoad(true); ok(t.$('vt-prop-box').style.display === 'none', 'nhân viên thường: không thấy khối duyệt');
  console.log('ALL VIETTAT PROPOSE-UI TESTS PASSED'); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
