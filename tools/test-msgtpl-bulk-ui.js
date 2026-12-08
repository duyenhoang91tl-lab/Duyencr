#!/usr/bin/env node
// Test (jsdom) CRM — Quản lý mẫu: tích chọn + duyệt / từ chối HÀNG LOẠT (2026-12-09). Nạp THẬT js/20-loadaiexamples.js + khối HTML index.html. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/jsd/node_modules/jsdom')); } catch (e2) { console.log('SKIP: thiếu jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'js', '20-loadaiexamples.js'), 'utf8'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const a = html.indexOf('<div id="mt-suggest"'), b = html.indexOf('<div id="mt-list"'), frag = html.slice(a, html.indexOf('</div>', b) + 6);
const fv = fs.readFileSync(path.join(root, 'js', '01-fn-splitmulti.js'), 'utf8'), fi = fv.indexOf('function _foldVi('); let d0 = 0, fe = fv.indexOf('{', fi); for (let k = fe; k < fv.length; k++) { if (fv[k] === '{') d0++; else if (fv[k] === '}' && --d0 === 0) { fe = k + 1; break; } }
const foldSrc = fv.slice(fi, fe);
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok  ', m); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mk = (id, st) => ({ id, title: 'Mau ' + id, content: 'nd ' + id, product: '', topic: '', tags: '', status: st, createdBy: 'Hoa', nhom: '', nhomAuto: false });
let TPLS = [mk('p1', 'pending'), mk('p2', 'pending'), mk('p3', 'pending'), mk('r1', 'rejected'), mk('a1', 'approved')], CAN = true;
(async () => {
  const dom = new JSDOM('<!doctype html><body><div id="tc">' + frag + '</div></body>', { runScripts: 'dangerously', url: 'https://crm.test/' });
  const w = dom.window, posts = [];
  w.esc = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  w.switchTab = () => {}; w.toast = () => {}; w.gsUrl = 'https://gas.test/exec'; w.currentUser = { name: 'Admin' }; w.alert = (m) => posts.push({ alert: m }); w.uiConfirm = async () => true; w.prompt = () => 'Sai giá';
  w.fetch = async (url, o) => { if (o && o.method === 'POST') { const body = JSON.parse(o.body); posts.push(body); return { json: async () => ({ ok: true, done: body.ids.length, ids: body.ids, missing: [] }) }; }
    return { json: async () => ({ templates: TPLS, groups: [], canApprove: CAN, pendingCount: 3 }) }; };
  w.eval(foldSrc + '\n' + js);
  const $ = (id) => w.document.getElementById(id), boxes = () => [...w.document.querySelectorAll('.mt-sel')];
  await w.loadMsgTemplates(); await sleep(10);
  ok(boxes().length === 4 && $('mt-bulk').style.display === 'flex', 'admin: 4 mẫu chưa duyệt có ô tích (mẫu đã duyệt không có), thanh hàng loạt hiện');
  ok($('mt-bulk-ok').disabled && /Chưa chọn/.test($('mt-bulk-n').textContent), 'chưa chọn → nút Duyệt tắt');
  $('mt-status-filter').value = 'pending'; w.renderMsgTemplateList();
  ok(boxes().length === 3 && /3 mẫu/.test($('mt-bulk-allt').textContent), 'lọc Chờ duyệt → 3 mẫu, nhãn "Chọn tất cả 3 mẫu"');
  $('mt-bulk-all').checked = true; w.mtBulkAll(true);
  ok(boxes().every((c) => c.checked) && /Đã chọn 3/.test($('mt-bulk-n').textContent) && !$('mt-bulk-ok').disabled, 'Chọn tất cả → tích đủ 3, đếm đúng');
  boxes()[0].checked = false; boxes()[0].dispatchEvent(new w.Event('change')); ok(/Đã chọn 2/.test($('mt-bulk-n').textContent), 'bỏ tích 1 mẫu → còn 2');
  await w.mtBulkDo('approve');
  const p = posts.find((x) => x.action === 'approveMessageTemplates');
  ok(p && p.decision === 'approve' && p.ids.length === 2 && !p.ids.includes('p1'), 'Duyệt đã chọn → 1 lần gọi approveMessageTemplates với đúng 2 id: ' + JSON.stringify(p && p.ids));
  ok(!posts.some((x) => x.action === 'approveMessageTemplate'), 'không gọi từng mẫu một');
  await sleep(20); ok(Object.keys(w._mtSel).length === 0, 'duyệt xong → bỏ chọn');
  w.mtBulkSel('p1', true); posts.length = 0; await w.mtBulkDo('reject');
  ok(posts[0] && posts[0].decision === 'reject' && posts[0].reason === 'Sai giá', 'Từ chối đã chọn → gửi kèm lý do');
  CAN = false; await w.loadMsgTemplates(); await sleep(10);
  ok(boxes().length === 0 && $('mt-bulk').style.display === 'none', 'nhân viên thường: không có ô tích, thanh hàng loạt ẩn');
  console.log('ALL MSGTPL BULK UI TESTS PASSED');
})();
