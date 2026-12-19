// Pancake AI "🔎 Tra mã" (B5c, 2026-12-17): hàm thuần _luckyLookMsg_ + handler background luckyByPhone. node tools/test-pancake-lucky-look.js
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(__dirname + '/../extension-pancake/pancake-content.js', 'utf8');
const bg = fs.readFileSync(__dirname + '/../extension-pancake/pancake-background.js', 'utf8');
const grab = (s, kw, n) => { const i = s.indexOf(kw + n + '('); if (i < 0) throw new Error('khong thay ' + n); let d = 0; for (let j = s.indexOf('{', i); j < s.length; j++) { if (s[j] === '{') d++; else if (s[j] === '}' && --d === 0) return s.slice(i, j + 1); } throw new Error('thieu }'); };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const ctx = {}; vm.createContext(ctx);
vm.runInContext(grab(src, '  function ', '_luckyLookMsg_'), ctx);
const M = r => vm.runInContext('_luckyLookMsg_(' + JSON.stringify(r) + ')', ctx);
let m = M({ ok: true, data: { ok: true, n: 4, active: 1, cho: 1, huy: 1, trung: 1, codes: [
  { code: 'T12-AAAAAA', status: 'trung', date: '2026-12-15', saleName: 'Mai', posOrderId: 'P2' }, { code: 'T12-BBBBBB', status: 'cho', date: '2026-12-10', saleName: '', posOrderId: '' },
  { code: 'T12-CCCCCC', status: 'active', date: '', saleName: 'Hoa', posOrderId: 'P1' }, { code: 'T12-DDDDDD', status: 'huy', date: '2026-12-01', saleName: 'Lan', posOrderId: '' }] } });
ok(m.ok && m.n === 4 && m.counts.active === 1 && m.counts.cho === 1 && m.counts.huy === 1 && m.counts.trung === 1, 'đếm trạng thái');
ok(m.rows.map(x => x.label).join('|') === 'Đã trúng thưởng|Chờ đơn hàng|Đã kích hoạt|Đã hủy', 'nhãn tiếng Việt từng trạng thái, giữ thứ tự backend');
ok(m.rows[0].code === 'T12-AAAAAA' && m.rows[0].date === '2026-12-15' && m.rows[0].sale === 'Mai' && m.rows[0].pos === 'P2', 'giữ mã/ngày/sale/đơn POS');
m = M({ ok: true, data: { ok: true, n: 0, active: 0, cho: 0, huy: 0, trung: 0, codes: [] } });
ok(m.ok && m.n === 0 && m.rows.length === 0, 'khách chưa có mã → ok, rỗng');
m = M({ ok: true, data: { ok: false, code: 'AUTH', error: 'x' } });
ok(!m.ok && /CS đang dùng/.test(m.error), 'AUTH → hướng dẫn chọn CS');
m = M({ ok: true, data: { ok: false, code: 'PHONE', error: 'x' } });
ok(!m.ok && /SĐT chưa đúng/.test(m.error), 'PHONE → báo SĐT');
m = M({ ok: false, error: 'Không gọi được GAS: x' }); ok(!m.ok && /GAS/.test(m.error), 'lỗi mạng → báo lỗi');
ok(!M(null).ok && !M({ ok: true, data: { ok: false, error: 'boom' } }).ok && M({ ok: true, data: { ok: false, error: 'boom' } }).error === 'boom', 'null / lỗi lạ → không ném');
// background
const h = grab(bg, 'async function ', 'handleLuckyByPhone');
ok(/action: "luckyByPhone"/.test(h) && /saleName: cs, userName: cs/.test(h) && !/force/.test(h), 'handler gọi luckyByPhone với tên CS');
ok(!/_postGas_/.test(h) && /return data;/.test(h), 'handler riêng, không dùng _postGas_ (không ném khi data.error)');
ok(/msg\?\.type === "LUCKY_BY_PHONE"[\s\S]{0,120}handleLuckyByPhone/.test(bg), 'route message LUCKY_BY_PHONE');
ok(/id="pk-lucky-look"/.test(src) && /type: 'LUCKY_BY_PHONE'/.test(src) && /#pk-lucky-look/.test(fs.readFileSync(__dirname + '/../extension-pancake/pancake-content.css', 'utf8')), 'nút + gửi message + CSS có đủ');
ok(/\^0\\d\{9,10\}\$/.test(grab(src, '  function ', 'doLuckyLook_')), 'chặn SĐT sai trước khi gọi mạng');
console.log(fails ? fails + ' FAIL' : 'ALL PANCAKE-LUCKY-LOOK TESTS PASSED'); process.exit(fails ? 1 : 0);
