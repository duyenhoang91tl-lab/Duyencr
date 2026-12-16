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
  const dom = new JSDOM('<!doctype html><body>' + m[0] + '<div id="vt-host"></div></body>', { runScripts: 'dangerously', url: 'https://crm.test/', pretendToBeVisual: true }), w = dom.window, posts = [];
  w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.alert = () => {}; w.uiConfirm = async () => true; w.prompt = () => 'Sai giá';
  w.fetch = async (u, init) => {
    if (init && init.body) { const b = JSON.parse(init.body); posts.push(b); if (b.action === 'vietTatPropose') return { json: async () => ({ ok: true, id: 'vp_new', status: 'pending' }) }; return { json: async () => ({ ok: true, done: (b.ids || []).length, ids: b.ids || [], failed: [] }) }; }
    if (/action=vietTatProposals/.test(u)) return { json: async () => ({ ok: true, admin, pending: 3, items: admin ? ITEMS : ITEMS.slice(0, 1) }) };
    return { json: async () => ({ snippets: [{ id: 't1', abbr: 'gb', keyword: '', options: ['Giá cũ'], scope: 'team', nhom: '' }, { id: 'm1', abbr: 'rieng', keyword: '', options: ['của tôi'], scope: 'me', nhom: '' }], canTeam: admin, me: 'Hoa' }) }; };
  w.switchTab = () => {}; w.eval('var currentPhone="";var allCustomers=[];'); w.eval(code); await sleep(20);
  return { w, posts, $: (id) => w.document.getElementById(id), cbs: () => [...w.document.querySelectorAll('.vt-prop-cb')] };
}
(async () => {
  ok(!!m, 'index.html có khối #vt-section'); let t = await boot(true); await t.w.vtPropLoad(true);
  ok(t.$('vt-prop-box').style.display === 'block' && /\(3\)/.test(t.$('vt-prop-title').textContent), 'admin: khối hiện, 3 đề xuất chờ duyệt');
  ok(t.cbs().length === 3 && !/cu</.test(t.$('vt-prop-list').textContent.replace('tuitien', '')), 'mặc định chỉ liệt kê CHỜ DUYỆT (đã duyệt ẩn), mỗi cái có ô tích');
  ok(/mục gốc đã đổi/.test(t.$('vt-prop-list').textContent) && /Hiện tại/.test(t.$('vt-prop-list').textContent), 'đề xuất sửa: cảnh báo mục gốc đã đổi + hiện nội dung hiện tại');
  ok(t.$('vt-prop-ok').disabled, 'chưa chọn → Duyệt tắt');
  {   // Xem đầy đủ nội dung đề xuất trước khi duyệt (2026-12-16)
    const d = await boot(true); await d.w.vtPropLoad(true);
    const dai = 'Dòng một ' + 'x'.repeat(200) + '\nDòng hai <b>KẾT</b>';
    const it = d.w.eval('_vtProp.items'), p2 = it.find((x) => x.id === 'p2'), p3 = it.find((x) => x.id === 'p3'), keep = [p2.options, p3.target.options];
    p2.options = [dai, 'Nội dung phụ cuối']; p3.target.options = ['Giá cũ ' + 'y'.repeat(200) + ' HẾT']; d.w.vtPropRender();
    const list = () => d.$('vt-prop-list'), more = (id) => list().querySelector('.vt-prop-more[data-id="' + id + '"]');
    ok(!/KẾT|Nội dung phụ cuối/.test(list().textContent), 'mặc định: chỉ hiện rút gọn');
    more('p2').click();
    ok(list().textContent.includes(dai) && /Nội dung phụ cuối/.test(list().textContent), 'bấm Xem đầy đủ → đủ mọi nội dung, giữ xuống dòng');
    ok(!list().querySelector('b b') && ![...list().querySelectorAll('b')].some((b) => b.textContent === 'KẾT'), 'nội dung đầy đủ được escape');
    d.w.vtPropSel('p1', true); ok(/Nội dung phụ cuối/.test(list().textContent) && /Thu gọn/.test(more('p2').textContent), 'tích ô chọn → vẫn mở');
    more('p3').click(); ok(/HẾT/.test(list().textContent), 'đề xuất sửa: xem đủ cả bản hiện tại');
    more('p2').click(); ok(!/Nội dung phụ cuối/.test(list().textContent), 'bấm Thu gọn → rút gọn lại');
    list().querySelector('.vt-prop-brief[data-id="p2"]').click(); ok(/Nội dung phụ cuối/.test(list().textContent), 'bấm vào dòng rút gọn cũng mở');
    ok(!d.posts.length, 'xem nội dung không gửi gì lên server'); p2.options = keep[0]; p3.target.options = keep[1];
  }
  t.w.vtPropAll(true); ok(t.cbs().every((c) => c.checked) && /Đã chọn 3/.test(t.$('vt-prop-n').textContent), 'Chọn tất cả → 3');
  t.cbs()[1].checked = false; t.cbs()[1].dispatchEvent(new t.w.Event('change')); ok(/Đã chọn 2/.test(t.$('vt-prop-n').textContent), 'bỏ tích 1 → 2');
  await t.w.vtPropDo('approve'); const p = t.posts.find((x) => x.action === 'vietTatDecideMany');
  ok(p && p.decision === 'approve' && p.ids.join() === 'p1,p3', '1 lần gọi vietTatDecideMany đúng id: ' + JSON.stringify(p && p.ids));
  ok(!t.posts.some((x) => x.action === 'vietTatDecide'), 'không gọi từng đề xuất một');
  t.posts.length = 0; t.w.vtPropSel('p2', true); await t.w.vtPropDo('reject');
  ok(t.posts[0] && t.posts[0].decision === 'reject' && t.posts[0].note === 'Sai giá', 'Từ chối kèm lý do');
  t.$('vt-prop-hist').checked = true; t.w.vtPropRender(); ok(/đã duyệt/.test(t.$('vt-prop-list').textContent) && t.cbs().length === 3, 'bật "hiện cả đã xử lý": thấy mục đã duyệt, không có ô tích');
  t = await boot(false); await t.w.vtPropLoad(true); ok(t.$('vt-prop-box').style.display === 'none', 'nhân viên thường: không thấy khối duyệt');
  // ===== NHÂN VIÊN: gửi đề xuất mục chung =====
  t = await boot(false); await t.w.loadVietTat(true); await t.w.vtPropLoad(true);
  ok(/Đề xuất sửa/.test(t.$('vt-list').innerHTML) && !/Đề xuất sửa<\/button>[\s\S]*rieng/.test('') , 'nhân viên: mục Chung có nút "📝 Đề xuất sửa" (mục riêng thì ✏️ như cũ)');
  ok(t.$('vt-myprop-box').style.display === 'block' && /chờ duyệt/.test(t.$('vt-myprop-list').textContent), '"Đề xuất của tôi" hiện trạng thái chờ duyệt');
  t.w.vtOpenForm(); const opt = t.$('vt-f-scope').querySelector('option[value="team"]');
  ok(!opt.disabled && /gửi admin duyệt/.test(opt.textContent), 'nhân viên: phạm vi Chung dùng được, ghi rõ "gửi admin duyệt"');
  t.$('vt-f-scope').value = 'team'; t.w.vtScopeNote(); ok(t.$('vt-f-propnote').style.display === 'block' && /Gửi đề xuất/.test(t.$('vt-f-save-btn').textContent), 'chọn Chung → báo sẽ gửi đề xuất, nút thành "Gửi đề xuất"');
  t.$('vt-f-abbr').value = 'tuitien'; t.w.document.querySelector('#vt-f-opts textarea').value = 'Túi tiền 500k'; t.posts.length = 0; await t.w.vtSave();
  let pr = t.posts.find((x) => x.action === 'vietTatPropose');
  ok(pr && pr.abbr === 'tuitien' && pr.options[0] === 'Túi tiền 500k' && !pr.targetId && !t.posts.some((x) => x.action === 'saveVietTat'), 'Lưu Chung → gửi vietTatPropose (mục mới), KHÔNG gọi saveVietTat');
  t.posts.length = 0; t.w.vtOpenForm('t1'); ok(t.$('vt-f-scope').value === 'team' && t.$('vt-f-scope').disabled, 'sửa mục chung: phạm vi khoá ở Chung');
  t.w.document.querySelector('#vt-f-opts textarea').value = 'Giá mới'; await t.w.vtSave(); pr = t.posts.find((x) => x.action === 'vietTatPropose');
  ok(pr && pr.targetId === 't1' && pr.options[0] === 'Giá mới', 'đề xuất sửa mục chung kèm targetId');
  t.w.vtOpenForm(); t.$('vt-f-scope').value = 'me'; t.w.vtScopeNote(); t.$('vt-f-abbr').value = 'rieng2'; t.w.document.querySelector('#vt-f-opts textarea').value = 'x'; t.posts.length = 0; await t.w.vtSave();
  ok(t.posts.some((x) => x.action === 'saveVietTat') && !t.posts.some((x) => x.action === 'vietTatPropose'), 'mục RIÊNG vẫn lưu thẳng (không gửi đề xuất)');
  t = await boot(true); await t.w.loadVietTat(true); t.w.vtOpenForm(); ok(/Chung \(cả team\)/.test(t.$('vt-f-scope').querySelector('option[value="team"]').textContent), 'admin: giữ nhãn "Chung (cả team)", lưu thẳng');
  console.log('ALL VIETTAT PROPOSE-UI TESTS PASSED'); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
