#!/usr/bin/env node
// Test (2026-12-11, B3): form THÊM/SỬA viết tắt gọn — hiện sẵn Viết tắt (+ Chung/Của tôi) và NỘI DUNG; Từ khoá + Thư mục gom vào mục gập #vt-f-more có dòng tóm tắt (#vt-f-moresum) luôn cập nhật.
// Cần jsdom: NODE_PATH=<thư mục có node_modules> node tools/test-viettat-formmore.js
const fs = require('fs'), path = require('path');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: can `npm i jsdom` (NODE_PATH)'); process.exit(0); }
const root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js', '57-viettat.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const m = html.match(/<div id="vt-section"[\s\S]*?<div id="vt-list"[^>]*><\/div>\s*<\/div>/); ok(!!m, 'index.html có khối #vt-section');
const dom = new JSDOM('<!doctype html><body>' + m[0] + '</body>', { runScripts: 'outside-only', url: 'https://crm.test/' });
const w = dom.window, d = w.document, $ = (id) => d.getElementById(id);
w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.fetch = async () => ({ json: async () => ({ ok: true }) });
w.eval('var currentPhone="";var allCustomers=[];'); w.eval(code);
const idx = (id) => [...d.querySelectorAll('#vt-form-wrap *')].indexOf($(id));
const more = $('vt-f-more');
// 1) cấu trúc
ok(!!more && more.tagName === 'DETAILS' && !more.open, 'có mục gập #vt-f-more, mặc định ĐÓNG');
ok(more.contains($('vt-f-keyword')) && more.contains($('vt-f-nhom')) && more.contains($('vt-f-chips')) && more.contains($('vt-np-btn')), 'Từ khoá + Thư mục + chip + nút chọn thư mục nằm trong mục gập');
ok(!more.contains($('vt-f-abbr')) && !more.contains($('vt-f-scope')) && !more.contains($('vt-f-opts')), 'Viết tắt, Chung/Của tôi, Nội dung KHÔNG bị gập');
ok(idx('vt-f-abbr') < idx('vt-f-opts') && idx('vt-f-opts') < idx('vt-f-more') && idx('vt-f-more') < idx('vt-f-media'), 'thứ tự: Viết tắt → Nội dung → Từ khoá/Thư mục (gập) → Ảnh/ghi âm (gập)');
ok(!more.contains($('vt-f-kwmsg')) && !more.contains($('vt-f-abbrmsg')), 'dòng cảnh báo trùng từ khoá/viết tắt nằm NGOÀI mục gập (luôn thấy)');
// 2) dòng tóm tắt
w.eval('_vtSt.canTeam=true;_vtSt.list=[{id:"a",abbr:"1BGnhan",keyword:"giá, nhẫn, kim",options:["Giá nhẫn"],scope:"me",nhom:"Nhẫn/Kim Cát",images:[],audios:[]},{id:"b",abbr:"2TCchao",keyword:"",options:["Chào"],scope:"me",nhom:"",images:[],audios:[]}];');
w.vtOpenForm();
ok($('vt-f-moresum').textContent === '(không bắt buộc)', 'form mới trống: tóm tắt "(không bắt buộc)" → ' + $('vt-f-moresum').textContent);
w.vtOpenForm('a');
ok($('vt-f-moresum').textContent === '— 📂 Nhẫn › Kim Cát · 🏷 3 từ khoá', 'sửa mẫu có thư mục + 3 từ khoá: tóm tắt đúng → ' + $('vt-f-moresum').textContent);
ok(!more.open, 'sửa mẫu: mục gập vẫn đóng (tóm tắt đã đủ xem)');
w.vtOpenForm('b');
ok($('vt-f-moresum').textContent === '(không bắt buộc)', 'mở sang mẫu không có từ khoá/thư mục: tóm tắt reset → ' + $('vt-f-moresum').textContent);
w.vtPickNhom('Chào hỏi'); ok($('vt-f-moresum').textContent === '— 📂 Chào hỏi', 'chọn chip thư mục → tóm tắt cập nhật → ' + $('vt-f-moresum').textContent);
$('vt-f-keyword').value = 'chào, xin chào'; w.eval($('vt-f-keyword').getAttribute('oninput'));
ok($('vt-f-moresum').textContent === '— 📂 Chào hỏi · 🏷 2 từ khoá', 'gõ từ khoá → tóm tắt đếm 2 từ khoá → ' + $('vt-f-moresum').textContent);
$('vt-f-nhom').value = ''; w.eval($('vt-f-nhom').getAttribute('oninput')); $('vt-f-keyword').value = ''; w.eval($('vt-f-keyword').getAttribute('oninput'));
ok($('vt-f-moresum').textContent === '(không bắt buộc)', 'xoá hết → về "(không bắt buộc)"');
// 3) giá trị trong mục gập vẫn được vtSave đọc (ô còn nguyên id, nằm trong DOM)
w.vtOpenForm('a'); ok($('vt-f-keyword').value === 'giá, nhẫn, kim' && $('vt-f-nhom').value === 'Nhẫn/Kim Cát', 'mở form sửa: ô từ khoá/thư mục (trong mục gập) vẫn nạp đủ giá trị để lưu');
console.log(bad ? bad + ' LỖI' : 'ALL VIETTAT-FORMMORE TESTS PASSED'); process.exit(bad ? 1 : 0);
