#!/usr/bin/env node
// Test TỔNG HỢP đơn CRM: đơn vừa DÙNG ĐIỂM (4b) vừa TRỪ KHO (4c) rồi Hủy/Hoàn → cả điểm lẫn kho cùng được trả; lỗi kho thì điểm không bị hoàn dở.
// Chạy: node tools/test-crm-order-combined.js -> "ALL CRM ORDER COMBINED TESTS PASSED".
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


const st = (orderId, status, note) => J(ctx.crmOrderDoPost_('crmOrderStatus', { token: 't', orderId, status, note }));
const get = id => list().orders.find(o => o.orderId === id);
const retry = id => J(ctx.crmOrderDoPost_('crmOrderStockRetry', { token: 't', orderId: id }));
function seed(name, headers, rows) { const sh = ctx.getSheet_(name, headers); rows.forEach(r => sh.getRange(sh.getLastRow() + 1, 1, 1, r.length).setValues([r])); return sh; }
const ton = (kho, code) => { const r = sheets['TonKho'].rows.slice(1).find(x => x[0] === kho && String(x[1]).toUpperCase() === code); return r ? Number(r[3]) : null; };
const ledger = id => { const r = (sheets['TonKhoTruDon'] ? sheets['TonKhoTruDon'].rows.slice(1) : []).find(x => x[0] === 'CRM|' + id); return r ? { status: r[4], applied: JSON.parse(r[5] || '[]'), shortage: r[6], problems: r[7] } : null; };
const logs = () => (sheets['TonKhoLog'] ? sheets['TonKhoLog'].rows.slice(1) : []);
const mk = (items, ref) => save({ phone: '0943028399', custName: 'An', items }, ref).order.orderId;
const it = (code, qty, name) => ({ code, name: name || 'SP ' + code, qty, price: 100000 });

const PH = '0943028399', bal = () => J(ctx.loyaltyDoGet_('loyaltyGet', { token: 't', phone: PH })).points.balance;
const saveP = (items, pts, ref) => J(ctx.crmOrderDoPost_('crmOrderSave', { token: 't', refKey: ref, pointsUse: pts, order: { phone: PH, custName: 'An', items } }));
const itx = (code, qty) => ({ code, name: 'SP ' + code, qty, price: 100000 });
tokenUser = { role: 'admin', username: 'boss' };
pos = [{ soDienThoai: PH, ngayTaoDon: '10/01/2026', giaTriSauGiam: 16000000 }];   // khách có 160 điểm
seed('Kho', ctx.KHO_HEADERS, [['K1', 'Kho 1', '[]', '[]', true, '', '', '']]);
seed('TonKho', ctx.TONKHO_HEADERS, [['K1', 'A', 'SP A', 10, '', '', '', 1]]);
seed('KhoCauHinh', ctx.KHOCFG_HEADERS, [['mode', 'on']]);
const b0 = bal(); ok(b0 === 160, 'khách có 160 điểm: ' + b0);
// 1) dùng 50 điểm + xác nhận (trừ kho 2) → Hủy: điểm VÀ kho cùng được trả
let A = saveP([itx('A', 2)], 50, 'C1').order.orderId; const a1 = bal(), e1 = a1 - (b0 - 50);   // e1 = điểm đơn A đã tích (tích ngay khi tạo đơn)
ok(e1 > 0, 'đơn A có tích điểm (' + e1 + ') — để bước chốt tháng bên dưới thật sự được kiểm');
const MONTH = String(ctx._vnYmd_(new Date())).slice(0, 7), closeM = () => ctx._loyaltyCrmCloseMonth_(MONTH, 'boss'); ok(a1 >= b0 - 50 && a1 <= b0 - 50 + 3, 'dùng 50 điểm (đơn CRM còn tích thêm ≤3 điểm): ' + a1);
let r = st(A, 'Đã xác nhận'); ok(r.ok && r.stock.status === 'deducted' && ton('K1', 'A') === 8 && bal() === a1, 'xác nhận: kho trừ 2, điểm giữ nguyên');
r = st(A, 'Hủy', 'khách đổi ý'); ok(r.ok && r.pointsRefunded === 50 && r.stock.status === 'returned' && ton('K1', 'A') === 10 && bal() === b0 + e1, 'Hủy: hoàn 50 điểm đã dùng + trả kho 2; điểm ĐÃ TÍCH (' + e1 + ') giữ đến chốt tháng: ' + JSON.stringify({ p: r.pointsRefunded, s: r.stock, b: bal() }));
// màn Đơn CRM (action crmOrders) phải báo rõ điểm đã tích đang CHỜ trừ lúc chốt tháng
let oA = list().orders.filter(x => x.orderId === A)[0]; ok(oA && oA.pointsEarned === e1 && oA.pointsRevokePending === e1 && !oA.pointsRevoked, 'danh sách đơn: đơn Hủy báo điểm đã tích ' + e1 + ' đang chờ trừ khi chốt tháng: ' + JSON.stringify({ e: oA && oA.pointsEarned, w: oA && oA.pointsRevokePending }));
let cm = closeM(); ok(cm.ok && bal() === b0, 'chốt tháng: trừ điểm đã tích của đơn Hủy, số dư về ' + b0 + ': ' + bal());
oA = list().orders.filter(x => x.orderId === A)[0]; ok(oA.pointsRevokePending === 0 && oA.pointsRevoked === e1, 'sau chốt tháng: danh sách đơn báo đã trừ ' + e1 + ' điểm, hết chờ');
r = st(A, 'Hủy', 'bấm lại'); ok(r.ok && r.unchanged && ton('K1', 'A') === 10 && bal() === b0, 'bấm Hủy lần 2 không trả thêm');
// 2) đơn đã giao rồi Hoàn: cũng trả cả điểm lẫn kho (tổng điểm về đúng số ban đầu dù đơn có tích điểm khi giao)
let B = saveP([itx('A', 3)], 60, 'C2').order.orderId; const e2 = bal() - (b0 - 60);
['Đã xác nhận', 'Đang giao', 'Đã giao'].forEach(x => ok(st(B, x).ok, 'B → ' + x));
ok(ton('K1', 'A') === 7, 'B đã trừ kho 3');
r = st(B, 'Hoàn', 'trả hàng'); ok(r.ok && r.pointsRefunded === 60 && r.stock.status === 'returned' && ton('K1', 'A') === 10 && bal() === b0 + e2, 'Hoàn: trả đủ điểm đã dùng + kho; điểm đã tích (' + e2 + ') giữ đến chốt tháng: ' + bal());
cm = closeM(); ok(cm.ok && bal() === b0, 'chốt tháng: trừ điểm đã tích của đơn Hoàn, số dư về ' + b0 + ': ' + bal());
// 3) lỗi kho thật khi Hủy (sổ kho hỏng): trả lời lỗi, trạng thái giữ nguyên; thử lại thì điểm hoàn ĐÚNG 1 lần (không hoàn đôi)
let C = saveP([itx('A', 1)], 40, 'C3').order.orderId; st(C, 'Đã xác nhận'); const c1 = bal(), e3 = c1 - (b0 - 40); ok(c1 >= b0 - 40 && c1 <= b0 - 40 + 3 && ton('K1', 'A') === 9, 'C: dùng 40 điểm, trừ kho 1: ' + c1);
const keep = ctx._crmStockReverse_; ctx._crmStockReverse_ = () => { throw new Error('sheet kho hong'); };
r = st(C, 'Hủy', 'x'); ctx._crmStockReverse_ = keep;
ok(!r.ok && /Loi kho/.test(r.error) && get(C).status === 'Đã xác nhận', 'lỗi kho: báo lỗi, trạng thái giữ nguyên: ' + JSON.stringify(r).slice(0, 120));
r = st(C, 'Hủy', 'thử lại'); ok(r.ok && get(C).status === 'Hủy' && r.stock.status === 'returned' && ton('K1', 'A') === 10 && bal() === b0 + e3, 'thử lại: kho trả, điểm đã dùng hoàn đúng 1 lần (số dư ' + bal() + ' = ' + b0 + ' + điểm tích ' + e3 + ')');
cm = closeM(); ok(cm.ok && bal() === b0, 'chốt tháng xong số dư về ' + b0 + ' (không hoàn đôi): ' + bal());
let oB0 = save({ phone: PH, custName: 'An', items: [itx('A', 1)] }, 'C9'); ok(!(list().orders.filter(x => x.orderId === oB0.order.orderId)[0] || {}).pointsRevokePending, 'đơn bình thường (không Hủy/Hoàn) không gắn thông tin điểm chờ trừ');   // (đặt cuối: tạo thêm 1 đơn nên làm đổi số dư điểm)
console.log('ALL CRM ORDER COMBINED TESTS PASSED');
