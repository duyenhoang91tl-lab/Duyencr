#!/usr/bin/env node
// Test (2026-12-16): sale tự đổi mật khẩu — chạy THẬT changeMyPassword_ / _checkLogin_ trích từ gas_v13.js, Sheet/Cache giả.
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const grab = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thiếu ' + name); return src.slice(i, src.indexOf('\n}\n', i) + 3); };
let fail = 0; const ok = (c, t) => { console.log((c ? 'ok   ' : 'FAIL ') + t); if (!c) fail++; };
const sha = (salt, pw) => crypto.createHash('sha256').update(salt + pw, 'utf8').digest('hex');
const SALT = 'CRM-CS-Portal::v9::salt';
function boot() {
  const rows = [['username', 'passHash'], ['Admin', sha(SALT, 'adminpass1')], ['lan', sha(SALT, 'matkhaucu1')], ['test', sha(SALT, 'matkhaucu1')]];
  const role = { Admin: 'admin', lan: 'cs', test: 'demo' }, cache = {}, audit = [], locks = { n: 0, busy: false };
  const sheet = { getLastRow: () => rows.length, getRange: (r, c, n) => ({ getValues: () => rows.slice(r - 1, r - 1 + n).map((x) => [x[c - 1]]), setValue: (v) => { rows[r - 1][c - 1] = v; } }) };
  const ctx = {
    _PW_SALT_: SALT, _PW_SALT_OLD_: 'OME-CS-Portal::v9::salt', SH_USER: 'Users',
    jsonOut_: (o) => o, getCrmSS_: () => ({ getSheetByName: () => sheet }),
    readUsers_: () => rows.slice(1).map((r) => ({ username: r[0], passHash: r[1], role: role[r[0]], active: true })),
    _sessUser_: (t) => ctx.readUsers_().find((u) => 'tok-' + u.username === t) || null,
    _pwHash_: (pw, salt) => sha(salt, pw), _secEq_: (a, b) => !!a && a === b, _upgradePwHash_: () => {},
    _auditCfg_: (r) => audit.push(r), SpreadsheetApp: { flush() {} },
    CacheService: { getScriptCache: () => ({ get: (k) => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => { if (locks.busy) return false; locks.n++; return true; }, releaseLock: () => { locks.n--; } }) }
  };
  vm.createContext(ctx); vm.runInContext(grab('_checkLogin_') + grab('changeMyPassword_'), ctx);
  return { ctx, rows, audit, locks, change: (o) => ctx.changeMyPassword_(Object.assign({ token: 'tok-lan', oldPassword: 'matkhaucu1', newPassword: 'MatKhauMoi9' }, o)) };
}
let b = boot(), before = b.rows.map((r) => r.slice()), r = b.change({});
ok(r.ok === true, 'đổi đúng mật khẩu cũ → thành công');
ok(b.rows[2][1] === sha(SALT, 'MatKhauMoi9'), 'hash của đúng tài khoản được thay');
ok(b.rows[1][1] === before[1][1] && b.rows[3][1] === before[3][1], 'tài khoản khác không đổi');
ok(b.ctx._checkLogin_('lan', 'MatKhauMoi9').acct && b.ctx._checkLogin_('lan', 'matkhaucu1').error, 'đăng nhập được bằng mật khẩu mới, mật khẩu cũ hết dùng');
ok(b.audit.length === 1 && !JSON.stringify(b.audit).includes('MatKhauMoi9') && b.locks.n === 0, 'ghi nhật ký (không kèm mật khẩu), nhả khoá');
b = boot(); r = b.change({ username: 'Admin' });
ok(r.ok && b.rows[1][1] === sha(SALT, 'adminpass1'), 'gửi username người khác → vẫn chỉ đổi của chính mình');
const bad = (o, re, t) => { const x = boot(), h = x.rows[2][1], res = x.change(o); ok(!res.ok && re.test(res.error) && x.rows[2][1] === h && x.locks.n === 0, t); };
bad({ token: '' }, /đăng nhập/, 'không có token → từ chối');
bad({ token: 'tok-test' }, /test/, 'tài khoản test → từ chối');
bad({ oldPassword: 'saibet123' }, /hiện tại không đúng/, 'sai mật khẩu hiện tại → từ chối');
bad({ oldPassword: '' }, /Nhập đủ/, 'thiếu mật khẩu hiện tại');
bad({ newPassword: 'ngan7kt' }, /8 đến 100/, 'mật khẩu mới ngắn hơn 8');
bad({ newPassword: 'matkhaucu1' }, /phải khác/, 'trùng mật khẩu cũ');
bad({ newPassword: 'xxLANxx123', token: 'tok-lan' }, /tên đăng nhập/, 'chứa tên đăng nhập');
b = boot(); for (let i = 0; i < 5; i++) b.change({ oldPassword: 'saibet123' });
r = b.change({}); ok(!r.ok && /quá nhiều lần/.test(r.error), 'sai 5 lần → khoá tạm, chống dò mật khẩu');
b = boot(); b.locks.busy = true; r = b.change({}); ok(!r.ok && /bận/.test(r.error), 'không lấy được khoá → không ghi');
ok(/if \(action === 'changeMyPassword'\) return changeMyPassword_\(data\);/.test(src), 'doPost có định tuyến changeMyPassword');
console.log(fail ? fail + ' LỖI' : 'ALL CHANGE-PASSWORD TESTS PASSED'); process.exit(fail ? 1 : 0);
