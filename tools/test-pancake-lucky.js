// Pancake AI mục "🎁 Mã bốc thăm" (B5a, 2026-12-15) — hàm thuần trong pancake-content.js + handler background. node tools/test-pancake-lucky.js
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(__dirname + '/../extension-pancake/pancake-content.js', 'utf8');
const bg = fs.readFileSync(__dirname + '/../extension-pancake/pancake-background.js', 'utf8');
const grab = n => { const i = src.indexOf('  function ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); } throw new Error('thieu }'); };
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
ok(!m.ok && /CS đang dùng/.test(m.error) && /Khoá extension/.test(m.error), 'AUTH: nhắc chọn đúng CS đang dùng (tài khoản CRM đang hoạt động) trước, khoá extension chỉ là gợi ý phụ (Pancake không cần khoá — Duyên 17/12)');
ok(!/^Extension chưa được cấp khoá/.test(m.error), 'AUTH: không còn kết luận sai "chưa được cấp khoá"');
m = M({ ok: true, data: { ok: false, code: 'BUSY', error: 'x' } });
ok(!m.ok && /bận/.test(m.error), 'BUSY: báo bận');
m = M({ ok: true, data: { ok: false, code: 'PHONE', error: 'SDT khong hop le.' } });
ok(!m.ok && m.error === 'SDT khong hop le.', 'lỗi khác: hiện nguyên thông báo server');
m = M({ ok: false, error: 'Không gọi được GAS: x' });
ok(!m.ok && /Không gọi được GAS/.test(m.error), 'lỗi mạng từ background → hiện lỗi');
ok(!M(null).ok && !M(undefined).ok && !M({ ok: true }).ok, 'phản hồi rỗng/thiếu data → không crash, báo lỗi');
ok(M({ ok: true, data: { ok: true, codes: 'x', text: null } }).codes.length === 0, 'codes sai kiểu → mảng rỗng');
// ── nối dây: menu / body / background ──
ok(!/<option value="lucky">/.test(src), 'KHÔNG còn nằm trong menu chọn mục (đã hiện sẵn)');
const iBody = src.indexOf('id="pk-lucky-body"'), iMenu = src.indexOf('id="pk-menu-wrap"');
ok(iBody > 0 && iMenu > 0 && iBody < iMenu && !/id="pk-lucky-body" style="display:none"/.test(src), 'ô 🎁 nằm TRƯỚC hộp menu và KHÔNG bị ẩn (hiện ngay khi mở panel)');
ok(/id="pk-lucky-phone"/.test(src) && /id="pk-lucky-n"/.test(src) && /id="pk-lucky-date"/.test(src) && /id="pk-lucky-go"/.test(src) && /id="pk-lucky-out"/.test(src), 'đủ ô SĐT / số mã / ngày / nút Tạo / vùng kết quả');
ok(!/v === "lucky"/.test(src), 'handler chọn menu không còn nhánh lucky');
ok(/#pk-add-new-btn"\)\.addEventListener\("click", quickAddNewCustomer_\);\s*\n\s*initLuckyTab_\(\);/.test(src), 'initLuckyTab_() chạy ngay khi dựng panel');
const initSrc = src.slice(src.indexOf('function _luckySyncFields_'), src.indexOf('function doLuckyCreate_'));
ok(/ph\.value = _currentPhone/.test(initSrc) && /dataset\.touched/.test(initSrc) && /e\.key === 'Enter'\) doLuckyCreate_/.test(initSrc) && /setInterval\(/.test(initSrc) && /clearInterval/.test(initSrc), 'tự điền SĐT theo khách đang mở (trừ khi đang gõ tay), Enter = tạo, đồng bộ định kỳ và tự dừng khi panel mất');
ok(/type: 'LUCKY_CREATE'/.test(src) && /msg\?\.type === "LUCKY_CREATE"/.test(bg), 'content gửi LUCKY_CREATE, background xử lý');
const h = bg.slice(bg.indexOf('async function handleLuckyCreate'), bg.indexOf('async function handleSaveMessageTemplate'));
ok(/action: "luckyCreate"/.test(h) && /userName: cs/.test(h) && /saleName: cs/.test(h), 'background gửi action luckyCreate kèm userName + saleName');
ok(!/force/.test(h) && !/force/.test(src.slice(src.indexOf('function doLuckyCreate_'), src.indexOf('function initAssignTab_'))), 'KHÔNG bao giờ gửi force từ extension');
ok(!/_postGas_\(/.test(h), 'không dùng _postGas_ (nó ném lỗi làm mất danh sách mã DUP)');
console.log(fails ? fails + ' FAIL' : 'ALL PANCAKE-LUCKY TESTS PASSED'); process.exit(fails ? 1 : 0);
