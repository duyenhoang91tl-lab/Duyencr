#!/usr/bin/env node
// Test ô mật khẩu tài khoản (js/15): che chữ + nút hiện/ẩn + cảnh báo mật khẩu yếu (không chặn). Chạy: node tools/test-acct-password.js
const fs = require('fs'), vm = require('vm'), path = require('path'); const { JSDOM } = require('jsdom');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const src = fs.readFileSync(path.join(__dirname, '../js/15-fn-hidelogin.js'), 'utf8');
const grab = name => { const i = src.search(new RegExp('(async )?function ' + name + '\\(')); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (d === 0) return src.slice(i, k + 1); } } };
ok(/id="acct-password" type="password" autocomplete="new-password"/.test(src) && !/id="acct-password" type="text"/.test(src), 'ô mật khẩu là type=password (không còn hiện chữ rõ), autocomplete=new-password');
ok(/onclick="_acctTogglePw\(\)"/.test(src) && src.includes('id="acct-pw-eye"'), 'có nút 👁 hiện/ẩn mật khẩu');
const W = vm.createContext({}); vm.runInContext(grab('_pwWeak_'), W); const weak = (p, u) => vm.runInContext('_pwWeak_(' + JSON.stringify(p) + ',' + JSON.stringify(u || '') + ')', W);
ok(weak('12345678', 'cskh01') !== '' && weak('Password', 'x') !== '' && weak('1111111111', 'x') !== '', 'mật khẩu phổ biến / lặp → yếu');
ok(weak('abc', 'x').includes('ngắn') && weak('1234567x9', 'x') === '' , 'ngắn hơn 8 → yếu; 9 ký tự lẫn chữ → ổn');
ok(weak('cskh01abc!', 'cskh01').includes('tên đăng nhập') && weak('ab', 'ab') !== '', 'chứa tên đăng nhập → yếu');
ok(weak('Thu@Hien2026x', 'thao') === '' && weak('', 'x') === '', 'mật khẩu mạnh / rỗng (không đổi) → không cảnh báo');
ok(weak('123456789012', 'x') === '', 'số dài ≥10 ký tự (không nằm trong danh sách phổ biến) → không cảnh báo');
// nút hiện/ẩn
const d = new JSDOM('<input id="acct-password" type="password"><button id="acct-pw-eye">👁</button>'), w = d.window;
const Tg = vm.createContext({ document: w.document }); vm.runInContext(grab('_acctTogglePw'), Tg);
vm.runInContext('_acctTogglePw()', Tg); ok(w.document.getElementById('acct-password').type === 'text' && w.document.getElementById('acct-pw-eye').textContent === '🙈', 'bấm 👁 → hiện chữ');
vm.runInContext('_acctTogglePw()', Tg); ok(w.document.getElementById('acct-password').type === 'password' && w.document.getElementById('acct-pw-eye').textContent === '👁', 'bấm lần nữa → ẩn lại');
// addAccount với mật khẩu yếu
function mk(pw, answer) {
  const accounts = [], asked = []; let pushed = 0;
  const ctx = { accounts, console, gsUrl: 'x', _acctOpen: {}, _acctEditing: '', _authAccount: null, _aval: id => ({ 'acct-username': 'cskh01', 'acct-password': pw, 'acct-role': 'cs' })[id] || '', _acctCollectNames: () => [], _roleBaseOf: r => r,
    _findAccount: () => null, _teamOf: () => null, document: { querySelectorAll: () => [] }, pushUsers: async () => { pushed++; return {}; }, toast() {}, logAudit() {}, _acctKey: u => u, renderAcctModal() {}, _renderAuthHeader() {},
    uiConfirm: async (m, o) => { asked.push({ m, o }); return answer; } };
  vm.createContext(ctx); vm.runInContext(grab('_pwWeak_') + '\n' + grab('addAccount'), ctx); return { ctx, asked, accounts, pushed: () => pushed };
}
(async () => {
  let t = mk('12345678', false); await vm.runInContext('addAccount()', t.ctx);
  ok(t.asked.length === 1 && /Mật khẩu yếu/.test(t.asked[0].m) && t.asked[0].o.ok === 'Vẫn dùng' && t.asked[0].o.danger === false && t.accounts.length === 0, 'mật khẩu yếu + chọn "Đổi mật khẩu" → KHÔNG tạo tài khoản');
  t = mk('12345678', true); await vm.runInContext('addAccount()', t.ctx); ok(t.accounts.length === 1 && t.pushed() === 1, 'mật khẩu yếu + chọn "Vẫn dùng" → vẫn tạo (không chặn đội CSKH)');
  t = mk('Thu@Hien2026x', false); await vm.runInContext('addAccount()', t.ctx); ok(t.asked.length === 0 && t.accounts.length === 1, 'mật khẩu mạnh → không hỏi');
  console.log(bad ? bad + ' LỖI' : 'ĐẠT'); process.exit(bad ? 1 : 0);
})();
