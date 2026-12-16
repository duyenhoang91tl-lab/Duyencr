// Trang Viết tắt web — mục "🎁 Mã bốc thăm" (B5b-2, 2026-12-16): 4 hàm thuần GIỐNG HỆT extension + nối dây. node tools/test-viettat-lucky.js
const fs = require('fs'), vm = require('vm');
const html = fs.readFileSync(__dirname + '/../viettat.html', 'utf8');
const pk = fs.readFileSync(__dirname + '/../extension-pancake/pancake-content.js', 'utf8');
const zl = fs.readFileSync(__dirname + '/../extension-zalo/zalo-content.js', 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const grabTop = (s, n) => { const i = s.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); let d = 0; for (let j = s.indexOf('{', i); j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) return s.slice(i + 1, j + 1); } throw new Error('thieu }'); };
const grabExt = (s, n) => { const i = s.indexOf('  function ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); let d = 0; for (let j = s.indexOf('{', i); j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) return s.slice(i, j + 1).split('\n').map(l => l.startsWith('  ') ? l.slice(2) : l).join('\n'); } throw new Error('thieu }'); };
const N = ['_luckyTodayVN_', '_luckyPhone_', '_luckyCheck_', '_luckyMsg_'];
N.forEach(n => { ok(grabTop(html, n) === grabExt(pk, n), n + ': web phải GIỐNG HỆT Pancake AI'); ok(grabTop(html, n) === grabExt(zl, n), n + ': web phải GIỐNG HỆT Zalo AI'); });
const ctx = {}; vm.createContext(ctx); vm.runInContext(N.map(n => grabTop(html, n)).join('\n'), ctx);
const call = (f, ...a) => vm.runInContext(f + '.apply(null,' + JSON.stringify(a) + ')', ctx);
ok(call('_luckyPhone_', '+84912345678') === '0912345678', 'SĐT +84 → 0');
ok(call('_luckyCheck_', '0912345678', '2026-12-16', 3, 'Lan') === '' && call('_luckyCheck_', '0912345678', '2026-12-16', 11, 'Lan') !== '' && call('_luckyCheck_', '0912345678', '2026-12-16', 3, '') !== '', 'kiểm đầu vào cơ bản');
ok(call('_luckyMsg_', { ok: true, data: { ok: false, code: 'DUP', existing: ['A'], error: 'x' } }).dup === true, 'DUP giữ mã đã có');
// ── nối dây ──
ok(/id="lkbtn">🎁 Mã bốc thăm<\/button>/.test(html) && /id="lk-wrap" hidden/.test(html) && /id="lk-go"/.test(html) && /id="lk-login" hidden/.test(html), 'menu + panel + ô đăng nhập có trong trang');
const g = html.slice(html.indexOf('async function lkGo()'), html.indexOf("$('lkbtn').addEventListener"));
ok(/action: 'luckyCreate'/.test(g) && /token: pkToken\(\)/.test(g) && /saleName: cs/.test(g) && /userName: cs/.test(g), 'gửi luckyCreate kèm token CRM + saleName/userName');
ok(!/force/.test(g), 'KHÔNG bao giờ gửi cờ ghi đè (force)');
ok(/code === 'AUTH'/.test(g) && /ls\('vt_token', ''\)/.test(g) && /lkLogin\(true\)/.test(g), 'AUTH → xoá token + hiện ô đăng nhập');
ok(/if \(!pkToken\(\)\)/.test(g), 'chưa có token → hiện ô đăng nhập, không gọi mạng');
ok(/\$\('lkbtn'\)\.addEventListener\('click', function \(\) \{ closeLayers\(\); lkOpen\(\); \}\)/.test(html) && /\$\('lk-close'\)\.addEventListener\('click', lkClose\)/.test(html), 'nút menu mở panel + nút Đóng');
console.log(fails ? fails + ' FAIL' : 'ALL VIETTAT-LUCKY TESTS PASSED'); process.exit(fails ? 1 : 0);
