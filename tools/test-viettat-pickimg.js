#!/usr/bin/env node
// Test: form viet tat mo man chon anh, anh chon xong hien duoi the noi dung cuoi.
const fs = require('fs'), path = require('path');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: can jsdom'); process.exit(0); }
const root = path.join(__dirname, '..'), rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const m = rd('index.html').match(/<div id="vt-section"[\s\S]*?<div id="vt-list"[^>]*><\/div>\s*<\/div>/);
const w = new JSDOM('<body>' + m[0] + '</body>', { runScripts: 'outside-only', url: 'https://crm.test/', pretendToBeVisual: true }).window, d = w.document;
w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.alert = () => {};
w.fetch = async () => ({ json: async () => ({ ok: true, snippets: [] }) });
w.eval(rd('js/57-viettat.js'));
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
let opt = null; w.IMGPICK = { open: (o) => { opt = o; } };
w.vtOpenForm(); w.vtAddOpt();
const cards = () => d.querySelectorAll('#vt-f-opts > .vt-opt');
cards()[1].querySelector('.vt-o-img').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
ok(opt && opt.room === 50, 'nut anh mo man chon, con nhan 50');
opt.onDone([{ id: 'A'.repeat(20), name: 'a' }, { id: 'B'.repeat(20), name: 'b' }]);
ok(cards()[1].querySelectorAll('.vt-o-thumbs img').length === 2 && cards()[0].querySelectorAll('.vt-o-thumbs img').length === 0, 'anh hien duoi the cuoi');
w.vtRemoveImg(0); ok(cards()[1].querySelectorAll('.vt-o-thumbs img').length === 1, 'bo anh');
w.vtAddOpt(); ok(cards()[2].querySelectorAll('.vt-o-thumbs img').length === 0 && cards()[1].querySelectorAll('.vt-o-thumbs img').length === 1, 'them the: anh o lai the da them (gan rieng the do)');
const stale = opt; w.vtOpenForm(); stale.onDone([{ id: 'C'.repeat(20), name: 'c' }]); ok(d.querySelectorAll('.vt-o-thumbs img').length === 0, 'doi muc: khong nhan anh cua muc cu');
process.exit(bad ? 1 : 0);
