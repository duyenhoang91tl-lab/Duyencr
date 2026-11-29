#!/usr/bin/env node
// Test ĐIỂM TÍCH của ĐƠN CRM (gas_v13.js, Duyên 28/11): tích NGAY khi tạo đơn trên TIỀN HÀNG (không ship/phụ thu); hết hạn 31/12 năm tạo;
// Hủy/Hoàn KHÔNG trừ ngay — chỉ trừ khi CHỐT THÁNG (closePosMonth_ → _loyaltyCrmCloseMonth_), không âm.
// Chạy: node tools/test-crm-order-earn.js -> "ALL CRM ORDER EARN TESTS PASSED".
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
const rowsOf = n => (sheets[n] ? sheets[n].rows.slice(1) : []);
const save = (order, refKey) => J(ctx.crmOrderDoPost_('crmOrderSave', { token: 't', order, refKey }));
const list = (p) => J(ctx.crmOrderDoGet_('crmOrders', Object.assign({ token: 't' }, p || {})));
const base = { phone: '0943028399', custName: 'Đỗ hằng', source: 'Online', warehouse: 'KHO ONLINE', saleName: 'linhTT1997', tags: ['linhTT1997'], items: [{ code: 'DTTT-CT-TYPE B', name: 'DÂY TREO THÂN TÀI NGỌC CẨM THẠCH TYPE B', qty: 1, price: 990000, discType: 'pct', discValue: 10 }], shipFee: 40000, paid: 300000 };

const T = () => ctx._vnYmd_(new Date()), YEAR = Number(T().slice(0, 4)), MONTH = T().slice(0, 7);
const ddmmyyyy = () => { const t = T(); return t.slice(8, 10) + '/' + t.slice(5, 7) + '/' + t.slice(0, 4); };
const L = ph => rowsOf('LoyaltyPoints').filter(x => String(x[1]) === ph);
const bal = ph => J(ctx.loyaltyDoGet_('loyaltyGet', { token: 't', phone: ph })).points;
const st = (orderId, status, note) => J(ctx.crmOrderDoPost_('crmOrderStatus', { token: 't', orderId, status, note }));
const saveP = (ph, pts, refKey, extra) => J(ctx.crmOrderDoPost_('crmOrderSave', { token: 't', refKey, pointsUse: pts, order: Object.assign({}, base, { phone: ph }, extra || {}) }));
const small = n => ({ items: [{ name: 'Nhỏ', qty: 1, price: n }], shipFee: 0, paid: 0, freeShip: false, discValue: 0 });
const closeNow = () => ctx._loyaltyCrmCloseMonth_(MONTH, 'boss');
tokenUser = { role: 'admin', username: 'boss' };

// 1) TÍCH TRÊN TIỀN HÀNG: đơn mẫu 931.000 = hàng 891.000 + ship 40.000 → tích floor(891.000 × 1% ÷ 1.000) = 8 (KHÔNG phải 9)
const P1 = '0911000001';
let r = saveP(P1, 0, 'E1'); const A = r.order.orderId;
ok(r.ok && r.order.total === 931000 && r.order.shipFee === 40000 && r.pointsEarned === 8 && r.pointsExpireOn === YEAR + '-12-31' && !r.pointsEarnError, 'đơn 931.000 (hàng 891.000 + ship 40.000) → tích 8 điểm trên tiền hàng, hết hạn 31/12/' + YEAR + ': ' + JSON.stringify(r).slice(0, 160));
let rows = L(P1); ok(rows.length === 1 && rows[0][0] === 'earn|crm|' + A && rows[0][2] === 'earn' && rows[0][3] === 'crm|' + A && rows[0][4] === T() && Number(rows[0][5]) === 8 && Number(rows[0][6]) === 891000, 'sổ điểm: 1 dòng earn khoá earn|crm|<mã đơn>, ngày tạo, 8 điểm, cơ sở tính = tiền hàng 891.000: ' + JSON.stringify(rows[0]));
ok(bal(P1).balance === 8 && bal(P1).expiresOn === YEAR + '-12-31', 'số dư 8 điểm, hạn dùng 31/12/' + YEAR);
r = saveP(P1, 0, 'E1'); ok(r.ok && r.duplicate === true && r.pointsEarned === 8 && L(P1).length === 1 && bal(P1).balance === 8, 'cùng refKey không tích lần 2');
// ship / phụ thu KHÔNG làm tăng điểm: cùng tiền hàng, ship 40.000 + phụ thu 500.000 vẫn 8 điểm; freeShip cũng 8
const Pq = '0911000099'; r = saveP(Pq, 0, 'Eq1', { surcharge: 500000 }); ok(r.ok && r.order.total === 1431000 && r.pointsEarned === 8, 'thêm phụ thu 500.000: Cần thu 1.431.000 nhưng vẫn tích 8 điểm (bỏ phụ thu)');
r = saveP(Pq, 0, 'Eq2', { shipFee: 900000 }); ok(r.ok && r.order.total === 1791000 && r.pointsEarned === 8, 'ship 900.000: vẫn 8 điểm (bỏ ship)');
r = saveP(Pq, 0, 'Eq3', { freeShip: true }); ok(r.ok && r.pointsEarned === 8, 'miễn ship: vẫn 8 điểm');
r = saveP(Pq, 0, 'Eq4', Object.assign(small(40000), { shipFee: 30000, surcharge: 20000 })); ok(r.ok && r.order.total === 90000 && r.pointsEarned === 0 && L(Pq).length === 3, 'hàng 40.000 + ship 30.000 + phụ thu 20.000 (Cần thu 90.000): tiền hàng 40.000 → 0 điểm, không ghi sổ');
// 2) TÍCH TÍNH SAU KHI TRỪ ĐIỂM: khách có 160 điểm (POS) dùng 100 → Cần thu 831.000 → tiền hàng 791.000 → tích 7
const P2 = '0911000002'; pos = [{ soDienThoai: P2, ngayTaoDon: ddmmyyyy(), giaTriSauGiam: 16000000 }];
ok(bal(P2).balance === 160, 'khách có 160 điểm từ POS: ' + bal(P2).balance);
r = saveP(P2, 100, 'E2'); ok(r.ok && r.order.total === 831000 && r.order.pointsUsed === 100 && r.pointsEarned === 7, 'dùng 100 điểm → Cần thu 831.000 → tiền hàng 791.000 → tích 7: ' + JSON.stringify(r).slice(0, 160));
ok(bal(P2).balance === 160 - 100 + 7, 'số dư = 160 − 100 + 7 = 67: ' + bal(P2).balance);
// điểm tích từ đơn trước DÙNG ĐƯỢC ở đơn sau (cùng năm)
const P3 = '0911000003'; r = saveP(P3, 0, 'E3a'); ok(r.pointsEarned === 8 && bal(P3).balance === 8, 'đơn 1 tích 8');
r = saveP(P3, 8, 'E3b', small(50000)); ok(r.ok && r.order.pointsUsed === 8 && r.order.total === 42000 && r.pointsEarned === 0 && bal(P3).balance === 0, 'đơn 2 dùng 8 điểm tích từ đơn 1: 50.000 − 8.000 = 42.000 (tích 0 vì 420đ < 1 điểm), còn 0 điểm');
// 3) HẾT HẠN: sang năm sau quỹ năm này không còn
const led = L(P1).map(x => ({ type: String(x[2]), key: String(x[0]), orderId: String(x[3]), date: String(x[4]), points: Number(x[5]) }));
let nx = ctx._loyaltyBalance_(led, (YEAR + 1) + '-01-02'); ok(nx.balance === 0 && nx.expired === 8, 'đầu năm sau: số dư 0, hết hạn 8 điểm: ' + JSON.stringify(nx));
nx = ctx._loyaltyBalance_(led, YEAR + '-12-31'); ok(nx.balance === 8, 'ngày 31/12 vẫn còn dùng được');
// 4) HỦY đơn: KHÔNG trừ ngay — điểm còn nguyên, chỉ báo "chờ trừ khi chốt tháng"
r = st(A, 'Hủy', 'Khách đổi ý'); ok(r.ok && r.order.status === 'Hủy' && r.pointsRevokePending === 8 && r.pointsRevoked === undefined, 'hủy đơn A: báo 8 điểm CHỜ trừ khi chốt tháng, chưa trừ: ' + JSON.stringify(r).slice(0, 170));
ok(bal(P1).balance === 8 && L(P1).filter(x => x[2] === 'refund').length === 0, 'sau khi hủy: số dư vẫn 8, sổ chưa có dòng refund');
r = st(A, 'Hủy', 'bấm lại'); ok(r.ok && r.unchanged === true && L(P1).length === 1, 'bấm hủy lần 2: không ghi gì');
// 5) CHỐT THÁNG → mới trừ
let c = closeNow(); ok(c.ok && c.month === MONTH && c.orders >= 1 && c.points >= 8, 'chốt tháng: trừ điểm đơn Hủy: ' + JSON.stringify(c));
ok(bal(P1).balance === 0, 'sau chốt: số dư về 0 (không âm): ' + JSON.stringify(bal(P1)));
rows = L(P1).filter(x => x[2] === 'refund'); ok(rows.length === 1 && rows[0][0] === 'refund|crm|' + A && Number(rows[0][5]) === 8 && /chot thang/.test(String(rows[0][7])) && rows[0][4] === T(), 'sổ có đúng 1 dòng refund|crm|<mã đơn> 8 điểm (ghi chú "chot thang", ngày chốt)');
c = closeNow(); ok(c.ok && c.orders === 0 && c.points === 0 && L(P1).filter(x => x[2] === 'refund').length === 1, 'chốt lại lần 2: không trừ thêm (idempotent)');
// 6) HOÀN đơn đã giao: cũng chờ chốt tháng
const P4 = '0911000004'; r = saveP(P4, 0, 'E4'); const C = r.order.orderId; ok(bal(P4).balance === 8, 'đơn C tích 8');
['Đã xác nhận', 'Đang giao', 'Đã giao'].forEach(x => ok(st(C, x).ok && bal(P4).balance === 8, 'C → ' + x + ' giữ nguyên điểm'));
r = st(C, 'Hoàn', 'Khách trả hàng'); ok(r.ok && r.pointsRevokePending === 8 && bal(P4).balance === 8, 'Hoàn đơn đã giao: chờ 8 điểm, chưa trừ');
closeNow(); ok(bal(P4).balance === 0 && /Hoan don CRM/.test(String(L(P4).filter(x => x[2] === 'refund')[0][7])), 'chốt tháng: trừ 8 điểm đơn Hoàn');
// 7) TRONG LÚC CHỜ khách vẫn dùng được điểm; chốt xong KHÔNG ÂM, không để nợ trừ vào điểm tích sau
const P5 = '0911000005'; r = saveP(P5, 0, 'E5a'); const D = r.order.orderId; ok(bal(P5).balance === 8, 'D tích 8');
st(D, 'Hủy', 'hủy'); ok(bal(P5).balance === 8, 'D đã hủy nhưng chưa chốt: vẫn 8 điểm');
r = saveP(P5, 8, 'E5b', small(20000)); ok(r.ok && r.order.pointsUsed === 8 && bal(P5).balance === 0, 'khách DÙNG HẾT 8 điểm trong lúc chờ chốt');
c = closeNow(); ok(c.ok && c.capped >= 1, 'chốt tháng: đơn D chỉ trừ được 0/8 (đã dùng) → capped: ' + JSON.stringify(c));
ok(bal(P5).balance === 0 && bal(P5).deficit === 0, 'số dư 0, KHÔNG có nợ điểm: ' + JSON.stringify(bal(P5)));
rows = L(P5).filter(x => x[2] === 'refund'); ok(rows.length === 1 && Number(rows[0][5]) === 0 && /chi tru 0\/8/.test(String(rows[0][7])), 'sổ ghi dòng refund 0 điểm kèm ghi chú đã dùng bớt: ' + JSON.stringify(rows[0]));
r = saveP(P5, 0, 'E5c'); ok(r.pointsEarned === 8 && bal(P5).balance === 8, 'đơn mua sau vẫn được cộng đủ 8 điểm (không bị trừ nợ cũ)');
// trừ một phần: tích 8, dùng 4 → còn 4 → hủy → chốt chỉ trừ 4
const P6 = '0911000006'; r = saveP(P6, 0, 'E6a'); const F = r.order.orderId; saveP(P6, 4, 'E6b', small(20000));
ok(bal(P6).balance === 4, 'còn 4 điểm'); st(F, 'Hủy', 'x'); closeNow(); ok(bal(P6).balance === 0 && Number(L(P6).filter(x => x[2] === 'refund')[0][5]) === 4, 'chốt: trừ 4/8, số dư 0');
// 8) đơn vừa dùng điểm vừa tích → Hủy: điểm ĐÃ DÙNG hoàn NGAY; điểm đã tích chờ chốt; chốt xong về đúng trước khi mua
const P7 = '0911000007'; pos = [{ soDienThoai: P7, ngayTaoDon: ddmmyyyy(), giaTriSauGiam: 16000000 }];
const before = bal(P7).balance; r = saveP(P7, 100, 'E7'); const G = r.order.orderId; ok(r.pointsEarned === 7 && bal(P7).balance === before - 100 + 7, 'mua: −100 +7');
r = st(G, 'Hủy', 'x'); ok(r.ok && r.pointsRefunded === 100 && r.pointsRevokePending === 7 && bal(P7).balance === before + 7, 'hủy: hoàn NGAY 100 điểm đã dùng, 7 điểm đã tích chờ chốt → ' + (before + 7));
closeNow(); ok(bal(P7).balance === before, 'chốt tháng: trừ 7 điểm đã tích → về đúng ' + before);
// 9) đơn tích từ NĂM TRƯỚC (quỹ đã hết hạn) → ghi đủ số điểm, KHÔNG ảnh hưởng số dư năm nay
const P8 = '0911000008'; ctx._loyaltyAppend_('LoyaltyPoints', ctx.LOYALTY_HEADERS_, [['earn|crm|OLD1', P8, 'earn', 'crm|OLD1', (YEAR - 1) + '-12-30', 50, 5000000, 'Don CRM OLD1', 'x', new Date()]]);
saveP(P8, 0, 'E8'); const b8 = bal(P8).balance;
let rv = ctx._loyaltyCrmRevoke_({ phone: P8, orderId: 'OLD1' }, 'Hủy', 'boss'); ok(rv.points === 50 && rv.capped === false && bal(P8).balance === b8, 'đơn năm trước: ghi đủ 50 điểm, số dư năm nay không đổi (' + b8 + ')');
// 10) đơn chưa từng tích → chờ 0; chốt không ghi gì
const P9 = '0911000009'; r = saveP(P9, 0, 'E9', small(50000)); const H = r.order.orderId; ok(r.ok && r.pointsEarned === 0 && L(P9).length === 0, 'đơn 50.000đ (0 điểm) không ghi sổ');
r = st(H, 'Hủy', 'x'); ok(r.ok && r.pointsRevokePending === 0, 'hủy đơn không có điểm: chờ 0'); c = closeNow(); ok(L(P9).length === 0 && c.ok, 'chốt tháng: không ghi gì cho đơn 0 điểm');
// 11) tích lỗi KHÔNG làm hỏng đơn; lưu lại cùng refKey tích bù (khoá cố định, không tích 2 lần)
const P10 = '0911000010', origE = ctx._loyaltyCrmEarn_; ctx._loyaltyCrmEarn_ = () => { throw new Error('so cai hong'); };
r = saveP(P10, 0, 'E10'); const I = r.order && r.order.orderId; ok(r.ok && I && r.pointsEarned === 0 && /so cai hong/.test(r.pointsEarnError) && L(P10).length === 0, 'tích lỗi: đơn vẫn lưu, báo pointsEarnError: ' + JSON.stringify(r).slice(0, 150));
ctx._loyaltyCrmEarn_ = origE; r = saveP(P10, 0, 'E10'); ok(r.ok && r.duplicate === true && r.order.orderId === I && r.pointsEarned === 8 && L(P10).length === 1, 'lưu lại cùng refKey: tích bù 8 điểm');
r = saveP(P10, 0, 'E10'); ok(L(P10).length === 1, 'lưu lại lần nữa: vẫn 1 dòng');
r = st(I, 'Hủy', 'x'); ok(r.ok && r.pointsRevokePending === 8, 'hủy I: chờ 8'); closeNow(); r = saveP(P10, 0, 'E10'); ok(r.duplicate === true && r.pointsEarned === 0 && bal(P10).balance === 0, 'đơn đã hủy + đã chốt: lưu lại không tích');
// 12) CHƯA KỊP CHỐT THÁNG TRƯỚC: chốt tháng SAU vẫn trừ các đơn Hủy/Hoàn tồn đọng; chốt tháng TRƯỚC thì chưa đụng đơn hủy hôm nay
const P12 = '0911000012'; r = saveP(P12, 0, 'E12'); const K = r.order.orderId; st(K, 'Hủy', 'x');
const prev = ctx._ymAdd_(MONTH, -1), next = ctx._ymAdd_(MONTH, 1);
c = ctx._loyaltyCrmCloseMonth_(prev, 'boss'); ok(c.ok && L(P12).filter(x => x[2] === 'refund').length === 0 && bal(P12).balance === 8, 'chốt tháng TRƯỚC (' + prev + '): đơn hủy hôm nay chưa bị trừ');
c = ctx._loyaltyCrmCloseMonth_(next, 'boss'); ok(c.ok && c.orders === 1 && bal(P12).balance === 0, 'chốt tháng SAU (' + next + '): trừ nốt đơn hủy chưa kịp chốt');
ok(ctx._loyaltyCrmStatusYmd_({ statusAt: Date.UTC(2026, 9, 31, 16, 30) }) === '2026-10-31' && ctx._loyaltyCrmStatusYmd_({ statusAt: String(Date.UTC(2026, 9, 31, 17, 30)) }) === '2026-11-01' && ctx._loyaltyCrmStatusYmd_({ statusAt: '' }) === '' && ctx._loyaltyCrmStatusYmd_({}) === '', 'đọc ngày đổi trạng thái theo GIỜ VN (23:30 ngày 31/10 vs 00:30 ngày 1/11; số hoặc chuỗi); thiếu → rỗng (đơn đó không bị chốt nhầm)');
// 13) NÚT "CHỐT THÁNG" (closePosMonth_) gọi trừ điểm; lỗi phần điểm KHÔNG làm hỏng việc chốt
ctx._posCanCloseMonth_ = m => m <= MONTH ? { ok: true } : { ok: false, error: 'chua ket thuc' }; ctx._readPosSnapshots_ = () => ({}); ctx._posRevenueBySale_ = () => ({ total: 123, bySale: { a: 123 } }); ctx.setSetting_ = () => {};
const P13 = '0911000013'; r = saveP(P13, 0, 'E13'); const M = r.order.orderId; ok(st(M, 'Hủy', 'x').ok && bal(P13).balance === 8, 'đơn M đã hủy, chờ chốt');
let cp = ctx.closePosMonth_(MONTH, true); ok(cp.ok && cp.total === 123 && cp.loyalty && cp.loyalty.ok && cp.loyalty.orders === 1 && cp.loyalty.points === 8 && bal(P13).balance === 0, 'closePosMonth_ → kèm trừ điểm: ' + JSON.stringify(cp.loyalty));
const P14 = '0911000014'; r = saveP(P14, 0, 'E14'); st(r.order.orderId, 'Hủy', 'x'); const origCm = ctx._loyaltyCrmCloseMonth_; ctx._loyaltyCrmCloseMonth_ = () => { throw new Error('so diem hong'); };
cp = ctx.closePosMonth_(MONTH, true); ctx._loyaltyCrmCloseMonth_ = origCm; ok(cp.ok && cp.loyalty && cp.loyalty.ok === false && /so diem hong/.test(cp.loyalty.error) && bal(P14).balance === 8, 'phần điểm lỗi: vẫn chốt được doanh thu, báo loyalty.error, điểm chưa mất');
r = J(ctx.loyaltyDoPost_('loyaltyCloseMonth', { token: 't', month: MONTH })); ok(r.ok && r.orders === 1 && bal(P14).balance === 0, 'action loyaltyCloseMonth (admin) chạy lại riêng phần điểm → trừ nốt');
tokenUser = { role: 'sale', username: 'nv' }; r = J(ctx.loyaltyDoPost_('loyaltyCloseMonth', { token: 't', month: MONTH })); ok(!r.ok && r.code === 'FORBIDDEN', 'không phải admin: bị từ chối'); tokenUser = { role: 'admin', username: 'boss' };
r = J(ctx.loyaltyDoPost_('loyaltyCloseMonth', { token: 't', month: next })); ok(!r.ok && /chua ket thuc/.test(r.error), 'tháng chưa kết thúc: bị từ chối');
ok(!ctx._loyaltyCrmCloseMonth_('2026-13x', 'x').ok, 'tháng sai định dạng: báo lỗi');
// 13b) 2 đơn Hủy CÙNG MỘT KHÁCH trong 1 lượt chốt, khách đã tiêu bớt: đơn đầu trừ phần còn lại, đơn sau 0 — tổng KHÔNG vượt số dư, không nợ
const P15 = '0911000015'; const o1 = saveP(P15, 0, 'E15a').order.orderId, o2 = saveP(P15, 0, 'E15b').order.orderId; ok(bal(P15).balance === 16, 'khách có 16 điểm từ 2 đơn');
r = saveP(P15, 10, 'E15c', small(30000)); ok(r.ok && r.order.pointsUsed === 10 && bal(P15).balance === 6, 'khách dùng 10 điểm → còn 6');
st(o1, 'Hủy', 'x'); st(o2, 'Hủy', 'x'); c = closeNow(); const rf = L(P15).filter(x => x[2] === 'refund').map(x => Number(x[5]));
ok(rf.length === 2 && rf[0] + rf[1] === 6 && rf[0] === 6 && rf[1] === 0 && bal(P15).balance === 0 && bal(P15).deficit === 0, '2 đơn hủy cùng khách: trừ 6 rồi 0 (tổng 6 = số dư còn lại), không âm, không nợ: ' + JSON.stringify(rf) + ' ' + JSON.stringify(bal(P15)));
// 14) không đụng sheet nào ngoài Đơn CRM + sổ điểm
ok(Object.keys(sheets).filter(n => n !== 'Đơn CRM' && n !== 'LoyaltyPoints' && n !== 'LoyaltyTier' && n !== 'AuditLog').length === 0, 'không đụng sheet khác: ' + Object.keys(sheets));
console.log('ALL CRM ORDER EARN TESTS PASSED');
