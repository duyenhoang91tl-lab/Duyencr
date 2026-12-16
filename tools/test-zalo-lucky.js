// Zalo AI mục "🎁 Mã bốc thăm" (B5b, 2026-12-15) — 4 hàm thuần GIỐNG HỆT Pancake AI + nối dây menu. node tools/test-zalo-lucky.js
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(__dirname + '/../extension-zalo/zalo-content.js', 'utf8');
const pk = fs.readFileSync(__dirname + '/../extension-pancake/pancake-content.js', 'utf8');
const grabFrom = (s, n) => { const i = s.indexOf('  function ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); let d = 0; for (let j = s.indexOf('{', i); j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) return s.slice(i, j + 1); } throw new Error('thieu }'); };
const grab = n => grabFrom(src, n);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const ctx = {}; vm.createContext(ctx);
vm.runInContext(['_luckyTodayVN_', '_luckyPhone_', '_luckyCheck_', '_luckyMsg_'].map(grab).join('\n'), ctx);
const call = (f, ...a) => vm.runInContext(f + '.apply(null,' + JSON.stringify(a) + ')', ctx);
// ── _luckyPhone_ ──
ok(call('_luckyPhone_', '0912 345 678') === '0912345678', 'bỏ khoảng trắng');
ok(call('_luckyPhone_', '+84912345678') === '0912345678', '+84 → 0');
ok(call('_luckyPhone_', '84912345678') === '0912345678', '84 → 0');
ok(call('_luckyPhone_', '0912.345.678') === '0912345678', 'bỏ dấu chấm');
ok(call('_luckyPhone_', '') === '' && call('_luckyPhone_', null) === '', 'rỗng/null → rỗng');
// ── _luckyCheck_ ──
const C = (p, d, n, cs) => call('_luckyCheck_', p, d, n, cs === undefined ? 'Lan' : cs);
ok(C('0912345678', '2026-12-15', 3) === '', 'hợp lệ');
ok(C('0912345678', '2026-12-15', '10') === '', 'n là chuỗi "10" hợp lệ (ô input trả chuỗi)');
ok(C('0912345678', '2026-12-15', 1, '') !== '', 'chưa chọn CS → báo');
ok(C('12345', '2026-12-15', 1) !== '', 'SĐT ngắn → báo');
ok(C('1912345678', '2026-12-15', 1) !== '', 'SĐT không bắt đầu 0 → báo');
ok(C('0912345678', '', 1) !== '' && C('0912345678', '15/12/2026', 1) !== '', 'ngày rỗng / sai định dạng → báo');
ok(C('0912345678', '2026-13-45', 1) !== '', 'ngày không có thật → báo');
ok(C('0912345678', '2026-12-15', 0) !== '' && C('0912345678', '2026-12-15', 11) !== '' && C('0912345678', '2026-12-15', 1.5) !== '' && C('0912345678', '2026-12-15', '') !== '' && C('0912345678', '2026-12-15', 'abc') !== '', 'n ngoài 1–10 / không nguyên / rỗng / chữ → báo');
ok(C('0912345678', '2026-12-15', 10) === '' && C('0912345678', '2026-12-15', 1) === '', 'biên 1 và 10 hợp lệ');
// ── _luckyTodayVN_ ──
ok(/^\d{4}-\d{2}-\d{2}$/.test(call('_luckyTodayVN_')), 'ngày hôm nay dạng yyyy-MM-dd');
// ── _luckyMsg_ ──
const M = r => call('_luckyMsg_', r);
let m = M({ ok: true, data: { ok: true, batchId: 'LB1', codes: ['T12-AAAAAA', 'T12-BBBBBB'], text: 'Em gửi chị 2 mã' } });
ok(m.ok && m.codes.length === 2 && m.text === 'Em gửi chị 2 mã' && m.batchId === 'LB1', 'thành công: lấy text + codes');
m = M({ ok: true, data: { ok: false, code: 'DUP', error: 'Khach nay da co 2 ma cho ngay 2026-12-15.', existing: ['T12-AAAAAA', 'T12-BBBBBB'] } });
ok(!m.ok && m.dup === true && m.existing.length === 2 && /nhờ admin/.test(m.error), 'DUP: giữ mã đã có + hướng dẫn nhờ admin (không cho force)');
m = M({ ok: true, data: { ok: false, code: 'AUTH', error: 'x' } });
ok(!m.ok && /Khoá extension/.test(m.error), 'AUTH: nhắc nhập khoá extension');
m = M({ ok: true, data: { ok: false, code: 'BUSY', error: 'x' } });
ok(!m.ok && /bận/.test(m.error), 'BUSY: báo bận');
m = M({ ok: true, data: { ok: false, code: 'PHONE', error: 'SDT khong hop le.' } });
ok(!m.ok && m.error === 'SDT khong hop le.', 'lỗi khác: hiện nguyên thông báo server');
m = M({ ok: false, error: 'Không gọi được GAS: x' });
ok(!m.ok && /Không gọi được GAS/.test(m.error), 'lỗi mạng từ background → hiện lỗi');
ok(!M(null).ok && !M(undefined).ok && !M({ ok: true }).ok, 'phản hồi rỗng/thiếu data → không crash, báo lỗi');
ok(M({ ok: true, data: { ok: true, codes: 'x', text: null } }).codes.length === 0, 'codes sai kiểu → mảng rỗng');
// ── GIỐNG HỆT Pancake AI (parity): so từng chữ 4 hàm thuần ──
['_luckyTodayVN_', '_luckyPhone_', '_luckyCheck_', '_luckyMsg_'].forEach(n => ok(grabFrom(src, n) === grabFrom(pk, n), 'hàm ' + n + ' phải GIỐNG HỆT giữa Zalo AI và Pancake AI'));
// ── nối dây ──
ok(/\{ v: 'lucky', label: '🎁 Mã bốc thăm' \}/.test(src), 'menu có mục lucky');
ok(/id = 'zai-lucky-body'/.test(src) && /luckyBody\.style\.display = v === 'lucky'/.test(src) && /if \(v === 'lucky'\) initLuckyTabZai_\(\)/.test(src), 'body hiện/ẩn + init khi chọn lucky');
const f = src.slice(src.indexOf('async function doLuckyCreateZai_'), src.indexOf('function renderReminderPanel_'));
ok(/action: 'luckyCreate'/.test(f) && /userName: cs/.test(f) && /saleName: cs/.test(f), 'gửi action luckyCreate kèm userName + saleName');
ok(!/force/.test(f), 'KHÔNG bao giờ gửi force từ extension');
ok(/_currentCS/.test(f) && /GAS_URL/.test(f), 'lấy CS từ _currentCS, URL từ GAS_URL');
ok(/Chưa cấu hình URL/.test(f), 'chưa có URL GAS → báo, không gọi mạng');
console.log(fails ? fails + ' FAIL' : 'ALL ZALO-LUCKY TESTS PASSED'); process.exit(fails ? 1 : 0);
