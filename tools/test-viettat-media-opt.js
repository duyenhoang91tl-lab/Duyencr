#!/usr/bin/env node
// Test (6/12): ẢNH / GHI ÂM RIÊNG TỪNG "Nội dung" — thêm từ nút 🖼📎 của thẻ nào thì gắn thẻ đó; kéo ▲▼ ảnh đi theo thẻ; xoá thẻ → ảnh về "mọi nội dung";
// lưu gửi opt = số thứ tự nội dung KHÔNG rỗng; mở lại gắn đúng thẻ; ảnh từ khung chung (click thật) = kèm mọi nội dung.
const fs = require('fs'), path = require('path');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom'); process.exit(0); }
const root = path.join(__dirname, '..'), rd = (f) => fs.readFileSync(path.join(root, f), 'utf8');
const m = rd('index.html').match(/<div id="vt-section"[\s\S]*?<div id="vt-list"[^>]*><\/div>\s*<\/div>/);
const w = new JSDOM('<body>' + m[0] + '</body>', { runScripts: 'outside-only', url: 'https://crm.test/', pretendToBeVisual: true }).window, d = w.document;
const bodies = []; w.gsUrl = 'https://gas.test/exec'; w.toast = () => {}; w.alert = (t) => { bodies.push({ alert: t }); };
w.fetch = async (u, init) => { if (init && init.body) bodies.push(JSON.parse(init.body)); return { json: async () => ({ ok: true, id: 'vt_x', snippets: [] }) }; };
w.eval(rd('js/57-viettat.js'));
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const A = 'A'.repeat(20), B = 'B'.repeat(20), C = 'C'.repeat(20), AU = 'U'.repeat(20);
let opt = null; w.IMGPICK = { open: (o) => { opt = o; } };
const cards = () => [...d.querySelectorAll('#vt-f-opts > .vt-opt')], imgsIn = (i) => cards()[i].querySelectorAll('.vt-o-thumbs img').length;
const click = (el) => el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
const setTxt = (arr) => arr.forEach((t, i) => { cards()[i].querySelector('textarea').value = t; });
const pick = (i, list) => { click(cards()[i].querySelector('.vt-o-img')); opt.onDone(list); };
(async () => {
  w.vtOpenForm(); w.vtAddOpt(); w.vtAddOpt(); setTxt(['ND1', 'ND2', 'ND3']); w.eval('_vtOptRenumber()');
  d.getElementById('vt-f-abbr').value = 'tyhuu';
  pick(0, [{ id: A, name: 'a.jpg' }]); pick(2, [{ id: B, name: 'b.jpg' }, { id: C, name: 'c.jpg' }]);
  ok(imgsIn(0) === 1 && imgsIn(1) === 0 && imgsIn(2) === 2, 'ảnh hiện đúng thẻ vừa thêm: ' + [0, 1, 2].map(imgsIn));
  ok(/\(1\)/.test(cards()[0].querySelector('.vt-badge-i').textContent) && /\(2\)/.test(cards()[2].querySelector('.vt-badge-i').textContent), 'badge theo từng thẻ');
  // ghi âm vào thẻ 2
  click(cards()[1].querySelector('.vt-o-aud')); ok(w.eval('_vtTargetCard') === cards()[1]._cid, 'nút 📎 đặt thẻ đích'); w.eval("_vtDraftAuds.push({ id: '" + AU + "', name: 'loi.m4a', card: _vtTargetCard })"); w.vtRenderDraftAuds(); w.eval('_vtOptRenumber()');
  ok(cards()[1].querySelectorAll('.vt-aud-chip').length === 1 && cards()[0].querySelectorAll('.vt-aud-chip').length === 0, 'ghi âm hiện ở thẻ 2');
  // đưa thẻ 3 lên trước thẻ 2: ảnh đi theo thẻ
  click(cards()[2].querySelector('.vt-o-up'));
  ok(cards()[1].querySelector('textarea').value === 'ND3' && imgsIn(1) === 2 && imgsIn(2) === 0, 'kéo ▲: ảnh đi theo thẻ ND3');
  await w.vtSave(); const sv = bodies.filter(b => b.action === 'saveVietTat').pop(); const im = Object.fromEntries(sv.snippet.images.map(x => [x.id, x.opt])), au = sv.snippet.audios[0];
  ok(sv.snippet.options.join('|') === 'ND1|ND3|ND2' && im[A] === 1 && im[B] === 2 && im[C] === 2 && au.opt === 3, 'lưu: opt = vị trí nội dung sau khi sắp xếp: ' + JSON.stringify([im, au]));
  // xoá thẻ → ảnh về mọi nội dung
  click(cards()[1].querySelector('.vt-o-del'));
  ok(cards().length === 2 && imgsIn(1) === 2, 'xoá thẻ 2: ảnh KHÔNG mất, chuyển thành kèm mọi nội dung (hiện ở thẻ cuối)');
  await w.vtSave(); const sv2 = bodies.filter(b => b.action === 'saveVietTat').pop(); ok(sv2.snippet.images.filter(x => x.id === B || x.id === C).every(x => x.opt === 0) && sv2.snippet.images.find(x => x.id === A).opt === 1, 'xoá thẻ → opt 0 cho ảnh của thẻ đó: ' + JSON.stringify(sv2.snippet.images));
  // thẻ rỗng không tính vào số thứ tự
  w.vtOpenForm(); w.vtAddOpt(); w.vtAddOpt(); setTxt(['', 'X', 'Y']); d.getElementById('vt-f-abbr').value = 'kk'; pick(2, [{ id: A, name: 'a' }]);
  await w.vtSave(); const sv3 = bodies.filter(b => b.action === 'saveVietTat').pop(); ok(sv3.snippet.options.join('|') === 'X|Y' && sv3.snippet.images[0].opt === 2, 'thẻ rỗng bị bỏ → ảnh thẻ 3 = nội dung số 2: ' + JSON.stringify(sv3.snippet));
  // mở lại mục đã lưu có opt
  w.eval("_vtSt.list = [{ id: 'v1', abbr: 'tyhuu', scope: 'me', options: ['N1', 'N2', 'N3'], images: [{ id: '" + A + "', name: 'a', opt: 2 }, { id: '" + B + "', name: 'b' }], audios: [{ id: '" + AU + "', name: 'l', opt: 3 }] }]");
  w.vtOpenForm('v1');
  ok(imgsIn(1) === 1 && imgsIn(0) === 0 && imgsIn(2) === 1 && cards()[2].querySelectorAll('.vt-aud-chip').length === 1, 'mở lại: ảnh opt 2 ở thẻ 2, ảnh không opt + ghi âm opt 3 ở thẻ cuối: ' + [0, 1, 2].map(imgsIn));
  // click GIẢ (từ nút thẻ → input file trong khung chung) không được xoá thẻ đích; (click thật của người dùng thì đặt lại '' — jsdom không giả được isTrusted)
  click(cards()[0].querySelector('.vt-o-img')); d.getElementById('vt-f-media').dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
  ok(w.eval('_vtTargetCard') === cards()[0]._cid, 'click giả trong khung chung không đổi thẻ đích');
  ok(/isTrusted/.test(rd('js/57-viettat.js')), 'có listener đặt lại đích về "mọi nội dung" cho click thật');
  ['extension-pancake/pancake-viettat.js', 'extension-zalo/zalo-viettat.js'].forEach(f => ok(/filter\(\(im\) => !im\.opt \|\| im\.opt === oi \+ 1\)/.test(rd(f)), f + ': ảnh chỉ đi kèm đúng Nội dung n (không opt = mọi nội dung)'));
  console.log(bad ? '\n' + bad + ' LỖI' : '\nALL VIETTAT MEDIA-OPT TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
