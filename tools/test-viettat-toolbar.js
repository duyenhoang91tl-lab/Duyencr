#!/usr/bin/env node
// Test (2026-12-11): thanh công cụ mục ⌨️ Viết tắt trên CRM gọn lại — Ô TÌM + nút "+ Thêm" nằm hàng trên, bộ lọc xuống hàng nhỏ, nút "Nhập từ app cũ" nằm trong mục Cài/nhập;
// đếm số mẫu đang hiện (#vt-count) + nút ✕ xoá ô tìm (#vt-search-x). Cần jsdom: NODE_PATH=<thư mục có node_modules> node tools/test-viettat-toolbar.js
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
const pos = (id) => { const e = $(id); return e ? [...d.querySelectorAll('#vt-section *')].indexOf(e) : -1; };
// 1) thứ tự: ô tìm + nút Thêm TRƯỚC các bộ lọc
const add = [...d.querySelectorAll('#vt-section button')].find((b) => /vtOpenForm\(\)/.test(b.getAttribute('onclick') || '') && /Thêm viết tắt/.test(b.textContent));
const bar1 = d.querySelector('.vt-bar1'), bar2 = d.querySelector('.vt-bar2');
ok(!!bar1 && !!bar2 && bar1.contains($('vt-search')) && bar1.contains(add), 'ô tìm và nút "+ Thêm viết tắt" cùng hàng trên');
ok(bar2 && ['vt-nf-btn', 'vt-scope-filter', 'vt-sort', 'vt-view', 'vt-count'].every((id) => bar2.contains($(id))), 'thư mục / chung-của tôi / sắp xếp / kiểu xem / đếm mẫu nằm hàng lọc nhỏ');
ok(pos('vt-search') < pos('vt-nf-btn'), 'ô tìm đứng TRƯỚC các bộ lọc');
// 2) nút nhập từ app cũ chuyển vào mục Cài về điện thoại
const det = [...d.querySelectorAll('#vt-section details')].find((x) => /Cài về điện thoại/.test(x.textContent));
ok(!!det && det.contains($('vt-imp-file')) && /Nhập từ app Viết Tắt cũ/.test(det.textContent), 'nút "Nhập từ app Viết Tắt cũ" nằm trong mục Cài về điện thoại (không chiếm chỗ thanh công cụ)');
ok(!bar1.contains($('vt-imp-file')) && !bar2.contains($('vt-imp-file')), 'thanh công cụ không còn nút Nhập');
// 3) đếm mẫu + nút ✕
w.eval('_vtSt.list=[{id:"a",abbr:"1BGnhan",keyword:"gia",options:["Giá nhẫn"],scope:"team",nhom:"",images:[],audios:[]},{id:"b",abbr:"1TCchao",keyword:"chao",options:["Chào chị"],scope:"team",nhom:"",images:[],audios:[]},{id:"c",abbr:"1BGlac",keyword:"gia",options:["Giá lắc"],scope:"team",nhom:"",images:[],audios:[]}];');
w.vtRender();
ok($('vt-count').textContent === '3/3 mẫu', 'chưa lọc: đếm 3/3 mẫu (' + $('vt-count').textContent + ')');
ok($('vt-search-x').style.display === 'none', 'ô tìm trống: ẩn nút ✕');
$('vt-search').value = 'gia'; w.vtRender();
ok($('vt-count').textContent === '2/3 mẫu', 'tìm "gia": đếm 2/3 mẫu (' + $('vt-count').textContent + ')');
ok($('vt-search-x').style.display !== 'none', 'đang tìm: hiện nút ✕');
w.eval($('vt-search-x').getAttribute('onclick'));   // (jsdom outside-only không chạy onclick inline → chạy đúng chuỗi onclick của nút)

ok($('vt-search').value === '' && $('vt-count').textContent === '3/3 mẫu' && $('vt-search-x').style.display === 'none', 'bấm ✕: xoá ô tìm, đếm lại 3/3, ẩn ✕');
$('vt-search').value = 'zzz'; w.vtRender();
ok($('vt-count').textContent === '0/3 mẫu', 'không khớp: đếm 0/3 (nhánh "Không có mục nào khớp")');
console.log(bad ? bad + ' LỖI' : 'ALL VIETTAT-TOOLBAR TESTS PASSED'); process.exit(bad ? 1 : 0);
