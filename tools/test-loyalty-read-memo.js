#!/usr/bin/env node
// Test TỐI ƯU loyaltyGet: bỏ 2 lần đọc sheet thừa lúc ổn định, KẾT QUẢ y hệt, không đọc phải dữ liệu cũ sau khi ghi.
// Chạy: node tools/test-loyalty-read-memo.js -> "ALL LOYALTY READ MEMO TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const sheets = {};
function mkSheet() { return { rows: [], getLastRow() { return this.rows.length; }, getMaxColumns() { return 30; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, appendRow(r) { this.rows.push(r.slice()); }, setFrozenRows() {}, insertColumnsAfter() {},
  getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; },
    setValues: v => { for (let i = 0; i < v.length; i++) { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; for (let j = 0; j < v[i].length; j++) s.rows[r - 1 + i][c - 1 + j] = v[i][j]; } }, setNumberFormat() { return this; }, setFontWeight() { return this; }, setBackground() { return this; } }; } }; }
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
let tokenUser = { role: 'sale', username: 'hoa' };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261117120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx.SpreadsheetApp = { openById: () => ss };
ctx._sessUser_ = () => tokenUser;
let pos = [];
ctx.readDonChiTiet_ = () => pos;
ctx.getSetting_ = () => '';
const J = o => JSON.parse(o.getContent());
const PH = '0912345678', o = (d, v, st) => ({ soDienThoai: PH, ngayTaoDon: d, giaTriSauGiam: v, trangThai: st || '' });
const get = () => J(ctx.loyaltyDoGet_('loyaltyGet', { token: 't', phone: PH }));
// đếm số lần ĐỌC (getValues) từng sheet điểm/hạng
const reads = { LoyaltyPoints: 0, LoyaltyTier: 0 };
const origIns = ss.insertSheet;
ss.insertSheet = n => { const sh = origIns(n); if (n in reads) { const gr = sh.getRange.bind(sh); sh.getRange = (r, c, nr, nc) => { const x = gr(r, c, nr, nc), gv = x.getValues; x.getValues = () => { reads[n]++; return gv(); }; return x; }; } return sh; };
const reset = () => { reads.LoyaltyPoints = 0; reads.LoyaltyTier = 0; };
pos = [o('10/01/2026', 16000000), o('10/02/2026', 12000000), o('10/03/2026', 3000000)];
// 1) lần đầu (có ghi dòng mới): phải đọc lại sau khi ghi (KHÔNG được dùng bản nhớ cũ sau khi ghi) — kết quả đúng chứng minh điều đó
reset(); let g1 = get();
ok(g1.ok && g1.points.earned === 310 && g1.points.balance === 310 && g1.tierHistory.length === 2, 'lần đầu đúng số điểm/hạng: ' + JSON.stringify(g1.points));
ok(reads.LoyaltyPoints >= 1 && reads.LoyaltyTier >= 1, 'lần đầu (sheet mới trống, có ghi) vẫn ĐỌC LẠI sau khi ghi (không dùng bản nhớ cũ): ' + JSON.stringify(reads));
// 2) lần sau (ổn định, không dòng mới): chỉ 1 lần/sheet thay vì 2 (trước tối ưu: 2+2)
reset(); let g2 = get();
ok(reads.LoyaltyPoints === 1 && reads.LoyaltyTier === 1, 'lần sau chỉ đọc 1+1 lần (trước đây 2+2): ' + JSON.stringify(reads));
ok(JSON.stringify(g2.points) === JSON.stringify(g1.points) && JSON.stringify(g2.tierHistory) === JSON.stringify(g1.tierHistory) && JSON.stringify(g2.ledger) === JSON.stringify(g1.ledger) && g2.synced.earn === 0, 'kết quả y hệt lần đầu, đồng bộ lại không thêm dòng');
// 3) đơn mới giữa 2 lần gọi → lần gọi sau THẤY ngay (không kẹt bản nhớ cũ: bản nhớ chỉ sống trong 1 lần gọi)
pos.push(o('10/04/2026', 5000000)); reset(); let g3 = get();
ok(g3.points.earned === 360 && g3.points.balance === 360 && g3.synced.earn === 1, 'đơn mới được tính ngay lần gọi kế: ' + JSON.stringify(g3.points));
ok(reads.LoyaltyPoints === 2, 'có ghi mới thì đọc lại sau khi ghi: ' + JSON.stringify(reads));
// 4) dùng điểm (POST, không bật bản nhớ) rồi gọi get: số dư giảm đúng
const rd = J(ctx.loyaltyDoPost_('loyaltyRedeem', { token: 't', phone: PH, orderValue: 5000000, points: 50, refKey: 'R1' }));
ok(rd.ok, 'dùng điểm: ' + JSON.stringify(rd).slice(0, 100)); reset(); let g4 = get();
ok(g4.points.balance === 310 && g4.ledger.some(r => r.type === 'redeem' && r.points === 50), 'số dư sau dùng điểm 360−50=310: ' + JSON.stringify(g4.points));
// 5) bản nhớ luôn tắt sau khi gọi (kể cả khi lỗi): ghi thẳng sheet rồi đọc phải thấy ngay
ok(ctx._LOY_MEMO_ === null, 'bản nhớ tắt sau lần gọi thường');
ctx.loyaltyDoGet_('loyaltyGet', { token: 't', phone: '' }); ok(ctx._LOY_MEMO_ === null, 'bản nhớ tắt sau lần gọi lỗi (thiếu SĐT)');
const keep = ctx.loyaltyState_; ctx.loyaltyState_ = () => { throw new Error('boom'); };
const er = J(ctx.loyaltyDoGet_('loyaltyGet', { token: 't', phone: PH })); ctx.loyaltyState_ = keep;
ok(!er.ok && ctx._LOY_MEMO_ === null, 'bản nhớ tắt sau khi ném lỗi giữa chừng');
console.log('ALL LOYALTY READ MEMO TESTS PASSED');
