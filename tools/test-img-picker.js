#!/usr/bin/env node
// Test: man chon anh toan man hinh (IMGPICK trong js/48). Chay: NODE_PATH=<noi co jsdom> node tools/test-img-picker.js
const fs = require('fs'), path = require('path');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: can jsdom'); process.exit(0); }
const code = fs.readFileSync(path.join(__dirname, '..', 'js', '48-fn-medialib.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = () => new Promise((r) => setTimeout(r, 15));
const img = (c, size) => ({ fileId: c.repeat(20), name: c + '.jpg', size: size || 1000 });
(async () => {
  const w = new JSDOM('<body></body>', { runScripts: 'outside-only', url: 'https://crm.test/' }).window, d = w.document;
  w.gsUrl = 'https://gas.test/exec';
  w.fetch = async (u) => ({ json: async () => /plibDriveScan/.test(u) ? { ok: true, folders: [{ id: 'F1', name: 'Vòng' }, { id: 'F2', name: 'Nhẫn' }] } : /F1/.test(u) ? { ok: true, items: [img('a'), img('b'), img('c', 4e6), img('d')] } : /F2/.test(u) ? { ok: true, items: [img('e')] } : { ok: true, items: [Object.assign(img('f'), { type: 'image' }), { type: 'audio', fileId: 'x', name: 'x' }] } });
  w.eval(code);
  const click = (s) => d.querySelector(s).dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  const card = (c) => '.ip-card[data-id="' + c.repeat(20) + '"]';
  let got = null;
  w.IMGPICK.open({ room: 3, have: { ['d'.repeat(20)]: 1 }, onDone: (l) => { got = l; } }); await sleep();
  click('[data-f="F1"]'); await sleep();
  ok(d.querySelectorAll('.ip-card').length === 4, 'hien anh trong thu muc');
  click(card('c')); click(card('d')); ok(d.querySelectorAll('.ip-card.on').length === 0, 'anh qua 3MB / da co khong chon duoc');
  click(card('b')); click(card('a')); ok(d.querySelectorAll('.ip-card.on').length === 2, 'chon nhieu anh');
  click('[data-a="back"]'); click('[data-f="F2"]'); await sleep(); click(card('e'));
  click('[data-tab="lib"]'); await sleep(); ok(d.querySelectorAll('.ip-card').length === 1, 'tab thu vien chi hien anh');
  click(card('f')); ok(!d.querySelector('.ip-card.on'), 'khong vuot so anh con nhan duoc');
  click('#ip-done'); ok(got && got.map((x) => x.name).join() === 'b.jpg,a.jpg,e.jpg', 'tra dung thu tu chon, giu qua nhieu thu muc');
  ok(!d.getElementById('imgpick'), 'dong sau khi them');
  let local = 0; w.IMGPICK.open({ room: 5, onLocal: () => local++ }); click('[data-a="local"]'); ok(local === 1, 'nut tu may');
  process.exit(bad ? 1 : 0);
})();
