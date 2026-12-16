#!/usr/bin/env node
// Test (jsdom, 2026-12-16): mục "⚙ Cài đặt cá nhân → Đổi mật khẩu" trong Hồ sơ nhân viên. Nạp THẬT js/47-staff-profile.js + _pwWeak_ của js/15.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/jsd/node_modules/jsdom')); } catch (e2) { console.log('SKIP: thiếu jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path'), root = path.join(__dirname, '..');
const code = fs.readFileSync(path.join(root, 'js', '47-staff-profile.js'), 'utf8'), j15 = fs.readFileSync(path.join(root, 'js', '15-fn-hidelogin.js'), 'utf8');
const weak = j15.slice(j15.indexOf('function _pwWeak_('), j15.indexOf('\n}\n', j15.indexOf('function _pwWeak_(')) + 3);
const ok = (c, t) => { if (!c) { console.error('FAIL ' + t); process.exit(1); } console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function boot(role) {
  const dom = new JSDOM('<!doctype html><body></body>', { runScripts: 'dangerously', url: 'https://crm.test/' }), w = dom.window, posts = [], st = { reply: { ok: true }, hold: null };
  w.fetch = async (u, init) => {
    if (init && init.body) { posts.push(JSON.parse(init.body)); if (st.hold) await st.hold; if (st.reply === 'net') throw new Error('net'); return { json: async () => st.reply }; }
    const un = (/username=([^&]+)/.exec(u) || [])[1];
    if (/profileGet/.test(u)) return { json: async () => ({ ok: true, username: un, accountName: un, role, profile: {}, names: [], canEdit: true }) };
    return { json: async () => ({ ok: false, error: 'x' }) };
  };
  w.eval(`var gsUrl='https://gas.test/exec', currentUser={role:'${role}'}, _authAccount={username:'lan'}, accounts=[{username:'lan',role:'${role}'},{username:'mai',role:'cs'}], allCustomers=[]; function toast(){}`);
  w.eval(weak); w.eval(code); w.openProfileModal(); await sleep(20);
  const $ = (id) => w.document.getElementById(id);
  const type = (id, v) => { $(id).value = v; $(id).dispatchEvent(new w.Event('input', { bubbles: true })); };
  const fill = (o, a, b) => { type('sp-pw-old', o); type('sp-pw-n1', a); type('sp-pw-n2', b === undefined ? a : b); };
  const click = async (id) => { $(id).click(); await sleep(20); };
  return { w, posts, st, $, type, fill, click };
}
(async () => {
  let t = await boot('cs');
  ok(t.$('sp-pw-toggle') && !t.$('sp-pw-old'), 'sale thấy Cài đặt cá nhân, form đóng sẵn');
  await t.click('sp-pw-toggle'); ok(t.$('sp-pw-old').type === 'password' && t.$('sp-pw-n2'), 'bấm → mở 3 ô mật khẩu (che)');
  const msg = () => t.$('sp-pw-msg').textContent;
  for (const [o, a, b, re, name] of [['', 'Abcxyz123', 'Abcxyz123', /đủ 3 ô/, 'thiếu ô'], ['cu123456', 'Abcxyz123', 'Abcxyz124', /không khớp/, 'nhập lại không khớp'],
    ['cu123456', 'ab1', 'ab1', /8 ký tự/, 'quá ngắn'], ['Abcxyz123', 'Abcxyz123', 'Abcxyz123', /phải khác/, 'trùng mật khẩu cũ'], ['cu123456', '12345678', '12345678', /phổ biến/, 'quá dễ đoán']]) {
    t.fill(o, a, b); await t.click('sp-pw-save'); ok(re.test(msg()) && !t.posts.length, name + ' → báo lỗi, không gửi');
  }
  t.$('sp-pw-show').checked = true; t.$('sp-pw-show').dispatchEvent(new t.w.Event('change', { bubbles: true })); ok(t.$('sp-pw-old').type === 'text', 'Hiện mật khẩu');
  t.fill('cu123456', 'Abcxyz123'); t.$('sp-quick') && 0;
  t.st.reply = { ok: false, error: 'Mật khẩu hiện tại không đúng.' }; await t.click('sp-pw-save');
  ok(/hiện tại không đúng/.test(msg()) && t.$('sp-pw-n1').value === 'Abcxyz123', 'server từ chối → hiện lý do, giữ chữ đã gõ');
  let release; t.st.hold = new Promise((r) => { release = r; }); t.st.reply = { ok: true }; t.posts.length = 0;
  await t.click('sp-pw-save'); t.$('sp-pw-n2').dispatchEvent(new t.w.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  ok(t.posts.length === 1 && t.$('sp-pw-save').disabled, 'đang đổi: bấm thêm / Enter không gửi lần 2');
  release(); await sleep(20);
  const p = t.posts[0]; ok(p.action === 'changeMyPassword' && p.oldPassword === 'cu123456' && p.newPassword === 'Abcxyz123' && !('username' in p), 'gửi đúng action, không gửi username');
  ok(/Đã đổi mật khẩu/.test(msg()) && !t.$('sp-pw-old'), 'thành công → đóng form, xoá mật khẩu khỏi màn hình');
  await t.click('sp-pw-toggle'); ok(t.$('sp-pw-old').value === '' && t.$('sp-pw-n1').value === '', 'mở lại → ô trống');
  t.fill('cu123456', 'Abcxyz123'); await t.click('sp-close'); t.w.openProfileModal(); await sleep(20); await t.click('sp-pw-toggle');
  ok(t.$('sp-pw-old').value === '', 'đóng hồ sơ → xoá chữ đã gõ');
  t.st.hold = null; t.st.reply = 'net'; t.fill('cu123456', 'Abcxyz123'); await t.click('sp-pw-save'); ok(/chưa rõ đã đổi/.test(msg()), 'mất mạng → nhắc thử đăng nhập mật khẩu mới');
  t = await boot('demo'); ok(!t.$('sp-pw-toggle'), 'tài khoản test không thấy');
  t = await boot('admin'); t.w.openProfileModal('mai'); await sleep(20); ok(!t.$('sp-pw-toggle'), 'xem hồ sơ người khác → không có mục đổi mật khẩu');
  console.log('ALL CHANGE-PASSWORD UI TESTS PASSED');
})();
