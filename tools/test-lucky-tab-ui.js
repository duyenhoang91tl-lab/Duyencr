// Test tab "🎁 Mã bốc thăm" (B4a): hàm thuần + luồng form → luckyCreate → hiện mã/Copy/DUP/force. Cần jsdom (NODE_PATH).
const fs = require('fs'), { JSDOM } = require('jsdom');
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('✗ ' + m); } };
const dom = new JSDOM('<div id="xt-wrap-luckytab"></div>', { runScripts: 'outside-only' }); const w = dom.window;
let posts = [], reply = null, copied = null, admin = false;
w.gsUrl = 'https://x/exec'; w.toast = () => {}; w.esc = s => String(s).replace(/</g, '&lt;');
w.registerExtraTab = (id, label, fn) => { w._reg = { id, label, fn }; };
w.fetch = async (u, o) => { posts.push(JSON.parse(o.body)); return { json: async () => reply }; };
Object.defineProperty(w.navigator, 'clipboard', { value: { writeText: t => { copied = t; return Promise.resolve(); } } });
w.eval(fs.readFileSync('js/99-o-lucky-tab.js', 'utf8'));
w.eval('var _authAccount = null; function _setAdmin(v){ _authAccount = v ? {role:"admin"} : null; }');
const $ = id => w.document.getElementById(id), tick = () => new Promise(r => setTimeout(r, 5));
(async () => {
  ok(w._reg && w._reg.id === 'luckytab', 'đăng ký tab luckytab');
  ok(w._lkTodayVn_(new Date('2026-12-15T18:30:00Z')) === '2026-12-16', 'hôm nay theo giờ VN (qua nửa đêm UTC)');
  ok(w._lkValidate_({ phone: '123', date: '2026-12-16', n: 3 }).error, 'SĐT sai bị chặn');
  ok(w._lkValidate_({ phone: '0912 345 678', date: '2026-02-31', n: 3 }).error, 'ngày 31/02 bị chặn');
  ok(w._lkValidate_({ phone: '0912345678', date: '2026-12-16', n: 6 }).error, 'n=6 bị chặn');
  ok(w._lkValidate_({ phone: '0912345678', date: '2026-12-16', n: 1.5 }).error, 'n lẻ bị chặn');
  const v = w._lkValidate_({ phone: '+84 912-345-678', date: '2026-12-16', n: 2, name: '  Lan   Anh ' });
  ok(v.ok && v.body.phone === '0912345678' && v.body.name === 'Lan Anh', '84→0, gọn tên');
  w._reg.fn();
  ok($('lk-date').value === w._lkTodayVn_(), 'ngày mặc định hôm nay');
  // tạo sai → không gọi server
  w._lkSet('phone', '12'); await w._lkCreate(); ok(posts.length === 0 && /Số điện thoại/.test($('xt-wrap-luckytab').textContent), 'lỗi form không gọi server');
  // tạo đúng
  reply = { ok: true, codes: ['T12-AAAAAA', 'T12-BBBBBB'], text: 'Em gửi chị 2 mã\n1. T12-AAAAAA\n2. T12-BBBBBB' };
  w._lkSet('phone', '0912345678'); w._lkSet('n', 2); await w._lkCreate(); await tick();
  ok(posts.length === 1 && posts[0].action === 'luckyCreate' && posts[0].phone === '0912345678' && posts[0].n === 2 && !('force' in posts[0]), 'POST luckyCreate đúng, không force');
  ok(/T12-AAAAAA/.test($('xt-wrap-luckytab').textContent) && /Copy câu gửi khách/.test($('xt-wrap-luckytab').innerHTML), 'hiện mã + nút Copy');
  w._lkCopy(); ok(copied === reply.text, 'Copy đúng câu server trả');
  // DUP: thường không có nút force, admin có
  reply = { ok: false, code: 'DUP', existing: ['T12-AAAAAA'] };
  await w._lkCreate(); await tick();
  ok(/đã có 1 mã/.test($('xt-wrap-luckytab').textContent) && !/Vẫn tạo thêm/.test($('xt-wrap-luckytab').innerHTML), 'DUP: báo trùng, sale thường KHÔNG có nút force');
  w._setAdmin(true); w._lkRender();
  ok(/Vẫn tạo thêm/.test($('xt-wrap-luckytab').innerHTML), 'DUP: admin có nút force');
  reply = { ok: true, codes: ['T12-CCCCCC'], text: 't' }; await w._lkCreate(true); await tick();
  ok(posts[posts.length - 1].force === true, 'force gửi force:true');
  // lỗi mạng
  w.fetch = async () => { throw new Error('off'); }; await w._lkCreate(); await tick();
  ok(/Mất kết nối/.test($('xt-wrap-luckytab').textContent), 'lỗi mạng báo rõ');
  // chống bấm đúp
  w.fetch = async (u, o) => { posts.push(1); await tick(); return { json: async () => ({ ok: true, codes: ['T12-DDDDDD'], text: 'x' }) }; };
  const n0 = posts.length; w._lkCreate(); w._lkCreate(); await tick(); await tick(); ok(posts.length - n0 === 1, 'bấm đúp chỉ gửi 1 lần');
  console.log(fail ? `✗ ${fail} lỗi / ${pass + fail}` : `✓ test-lucky-tab-ui: ${pass} ca đạt`); process.exit(fail ? 1 : 0);
})();
