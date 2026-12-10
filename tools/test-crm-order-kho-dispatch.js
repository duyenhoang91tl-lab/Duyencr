#!/usr/bin/env node
// Test ĐIỀU PHỐI ĐƠN KHO ONLINE (gas_v13.js): tạo đơn Online → tự trừ theo ưu tiên (tách nguồn khi thiếu), báo kho ngay, duyệt không trừ 2 lần, Hủy trả kho.
// Chạy: node tools/test-crm-order-kho-dispatch.js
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
const J = o => JSON.parse(o.getContent());
const rowsOf = n => (sheets[n] ? sheets[n].rows.slice(1) : []);
const save = (order, refKey) => J(ctx.crmOrderDoPost_('crmOrderSave', { token: 't', order, refKey }));
const list = (p) => J(ctx.crmOrderDoGet_('crmOrders', Object.assign({ token: 't' }, p || {})));
const base = { phone: '0943028399', custName: 'Đỗ hằng', source: 'Online', warehouse: 'KHO ONLINE', saleName: 'linhTT1997', tags: ['linhTT1997'], items: [{ code: 'DTTT-CT-TYPE B', name: 'DÂY TREO THÂN TÀI NGỌC CẨM THẠCH TYPE B', qty: 1, price: 990000, discType: 'pct', discValue: 10 }], shipFee: 40000, paid: 300000 };



const st = (orderId, status, note) => { const keep = tokenUser; if (status === 'Đã xác nhận') tokenUser = { role: 'admin', username: 'admin' }; const r = J(ctx.crmOrderDoPost_('crmOrderStatus', { token: 't', orderId, status, note })); tokenUser = keep; return r; };
function seed(name, headers, rows) { const sh = ctx.getSheet_(name, headers); rows.forEach(r => sh.getRange(sh.getLastRow() + 1, 1, 1, r.length).setValues([r])); return sh; }
const ton = (kho, code) => { const r = sheets['TonKho'].rows.slice(1).find(x => x[0] === kho && String(x[1]).toUpperCase() === code); return r ? Number(r[3]) : null; };
const ledger = id => { const r = (sheets['TonKhoTruDon'] ? sheets['TonKhoTruDon'].rows.slice(1) : []).find(x => x[0] === 'CRM|' + id); return r ? { status: r[4], applied: JSON.parse(r[5] || '[]') } : null; };
const it = (code, qty) => ({ code, name: 'SP ' + code, qty, price: 100000 });
const mk = (items, wh, ref) => save({ phone: '0943028399', custName: 'An', warehouse: wh, items }, ref);
tokenUser = { role: 'sale', username: 'hoa' };
// Kho: TP (online, ưu tiên chung 1), NVL (online), NCC (online, trống), QUAY (quầy). KHO_HEADERS: ...,group,kind
seed('Kho', ctx.KHO_HEADERS, [
  ['TP', 'Kho Thanh pham', '["lanh"]', '["nv1"]', true, '', '', '', 'online', 'thanhpham'],
  ['NVL', 'Kho NVL', '[]', '["nv2"]', true, '', '', '', 'online', 'nvl'],
  ['NCC', 'Kho NCC', '["ncc1"]', '[]', true, '', '', '', 'online', 'ncc'],
  ['QUAY', 'Kho Quay', '[]', '["q1"]', true, '', '', '', 'quay', '']]);
seed('TonKho', ctx.TONKHO_HEADERS, [['TP', 'A', 'SP A', 5, '', '', '', 1], ['NVL', 'A', 'SP A', 10, '', '', '', 1], ['NCC', 'A', 'SP A', 100, '', '', '', 1],
  ['TP', 'B', 'SP B', 0, '', '', '', 1], ['NVL', 'B', 'SP B', 8, '', '', '', 1], ['QUAY', 'A', 'SP A', 50, '', '', '', 1], ['TP', 'C', 'SP C', 2, '', '', '', 1]]);
// kho CHƯA bật → đơn Online vẫn tạo bình thường, không trừ
let r = mk([it('A', 2)], 'Kho Online', 'R0'); ok(r.ok && r.dispatch.status === 'off' && ton('TP', 'A') === 5, 'kho tắt → không trừ: ' + JSON.stringify(r.dispatch));
seed('KhoCauHinh', ctx.KHOCFG_HEADERS, [['mode', 'on'], ['priority', JSON.stringify(['TP', 'NVL'])]]);
// 1) đủ ở kho ưu tiên 1 (TP): trừ TP, báo nhân sự TP (lanh, nv1), KHÔNG báo kho khác
r = mk([it('A', 2)], 'Kho Online', 'R1'); const o1 = r.order.orderId;
ok(r.ok && r.dispatch.status === 'deducted' && r.dispatch.assigned.length === 1 && r.dispatch.assigned[0].khoId === 'TP' && ton('TP', 'A') === 3 && ton('NVL', 'A') === 10, 'đủ ở kho 1 → trừ kho 1: ' + JSON.stringify(r.dispatch));
const notifTo = id => (sheets['Notifications'] ? sheets['Notifications'].rows.slice(1) : []).filter(x => x[5] === id && x[4] === 'crmorder' && /Đơn mới cho/.test(x[7])).map(x => x[1]).sort();
ok(JSON.stringify(notifTo(o1)) === '["lanh","nv1"]', 'chuông đơn mới về nhân sự kho TP: ' + JSON.stringify(notifTo(o1)));
ok(sheets['Đơn CRM kho'].rows.slice(1).filter(x => x[1] === o1).length === 1, 'ghi phân bổ 1 dòng');
// 2) hết kho 1 → sang kho 2, và tách nguồn: cần 9 A, TP còn 3 → TP 3 + NVL 6
r = mk([it('A', 9)], 'Kho Online', 'R2'); const o2 = r.order.orderId;
ok(r.dispatch.status === 'deducted' && r.dispatch.assigned.length === 2 && ton('TP', 'A') === 0 && ton('NVL', 'A') === 4, 'tách nguồn TP+NVL: ' + JSON.stringify(r.dispatch));
ok(JSON.stringify(notifTo(o2)) === '["lanh","nv1","nv2"]', 'cả 2 kho đều được báo');
// 3) kho 1 hết sạch (B) → lấy hoàn toàn kho 2
r = mk([it('B', 3)], 'Kho Online', 'R3'); ok(r.dispatch.assigned.length === 1 && r.dispatch.assigned[0].khoId === 'NVL' && ton('NVL', 'B') === 5, 'B hết ở TP → NVL');
// 4) ưu tiên RIÊNG của SP thắng thứ tự chung: A ưu tiên NCC trước
seed('KhoUuTien', ctx.KHOUUTIEN_HEADERS, [['A', JSON.stringify(['NCC', 'TP']), '', '']]);
r = mk([it('A', 4)], 'Kho Online', 'R4'); ok(r.dispatch.assigned.length === 1 && r.dispatch.assigned[0].khoId === 'NCC' && ton('NCC', 'A') === 96, 'ưu tiên riêng NCC: ' + JSON.stringify(r.dispatch)); const o4 = r.order.orderId;
// 5) thiếu cả hệ thống: lấy hết có, báo thiếu, không âm
r = mk([it('C', 5)], 'Kho Online', 'R5'); ok(r.dispatch.status === 'deducted' && ton('TP', 'C') === 0 && /C thieu 3/.test(r.dispatch.shortage.join()), 'thiếu → lấy hết + báo thiếu 3: ' + JSON.stringify(r.dispatch));
// 6) đơn Quầy / không chọn kho: KHÔNG tự điều phối, không báo
const before = ton('QUAY', 'A'); r = mk([it('A', 1)], 'Kho Quầy', 'R6'); ok(r.ok && !r.dispatch && ton('QUAY', 'A') === before && !notifTo(r.order.orderId).length, 'đơn Quầy không điều phối');
r = mk([it('A', 1)], '', 'R7'); ok(r.ok && !r.dispatch, 'không chọn kho → không điều phối');
// 7) duyệt (Đã xác nhận) KHÔNG trừ lần 2
const a0 = ton('NCC', 'A'); r = st(o4, 'Đã xác nhận'); ok(r.ok && r.stock.status === 'already' && ton('NCC', 'A') === a0, 'duyệt không trừ 2 lần: ' + JSON.stringify(r.stock));
// 8) Hủy → trả đúng kho đã trừ
r = st(o4, 'Hủy', 'khách đổi ý'); ok(r.ok && r.stock.status === 'returned' && ton('NCC', 'A') === 100 && ledger(o4).status === 'da_hoan', 'Hủy trả về NCC');
r = st(o2, 'Hủy', 'x'); ok(ton('TP', 'A') === 3 && ton('NVL', 'A') === 10, 'Hủy đơn tách nguồn trả về cả 2 kho');
// 9) nhân sự kho xem được đơn (handoff)
ok(sheets['Đơn CRM chuyển'].rows.slice(1).some(x => x[1] === o1 && /nv1/.test(x[5])), 'nhân sự kho được cấp quyền xem đơn');
// 10) tài khoản test: không điều phối
tokenUser = { role: 'demo', username: 'demo1' }; const t = ton('TP', 'A'); r = mk([it('A', 1)], 'Kho Online', 'R8'); ok(r.ok && !r.dispatch && ton('TP', 'A') === t, 'demo không trừ kho');

// ===== S3: CHUYỂN KHO =====
const users = { lanh: { role: 'cs', username: 'lanh' }, nv2: { role: 'cs', username: 'nv2' }, ngoai: { role: 'cs', username: 'ngoai' }, admin: { role: 'admin', username: 'admin' } };
const xfer = (u, d) => { const keep = tokenUser; tokenUser = users[u]; const r = J(ctx.crmOrderDoPost_('crmOrderKhoTransfer', Object.assign({ token: 't' }, d))); tokenUser = keep; return r; };
tokenUser = { role: 'sale', username: 'hoa' };
r = mk([it('A', 2)], 'Kho Online', 'T1'); const t1 = r.order.orderId;   // A: ưu tiên riêng NCC → NCC
ok(r.dispatch.assigned[0].khoId === 'NCC', 'đơn T1 ở NCC'); const ncc0 = ton('NCC', 'A'), nvl0 = ton('NVL', 'A');
ok(xfer('ngoai', { orderId: t1, toKhoId: 'NVL' }).code === 'FORBIDDEN', 'người ngoài kho không chuyển được');
ok(/Online/.test(xfer('admin', { orderId: t1, toKhoId: 'QUAY' }).error), 'không chuyển sang kho Quầy');
ok(!xfer('admin', { orderId: t1, toKhoId: 'NCC' }).ok, 'không chuyển về chính kho đang giữ');
r = xfer('admin', { orderId: t1, toKhoId: 'NVL', note: 'lệch tồn' });   // ncc1 là leader NCC, dùng admin cho đơn giản; thử leader bên dưới
ok(r.ok && ton('NCC', 'A') === ncc0 + 2 && ton('NVL', 'A') === nvl0 - 2 && r.moved[0].khoId === 'NVL', 'trả kho cũ, trừ kho mới: ' + JSON.stringify(r));
ok(JSON.stringify(ledger(t1).applied.map(x => x.khoId)) === '["NVL"]', 'sổ cái đổi sang kho mới');
ok(JSON.stringify(notifTo(t1).filter(x => x === 'nv2')) === '["nv2"]', 'báo chuông nhân sự kho mới');
ok(sheets['Đơn CRM kho'].rows.slice(1).filter(x => x[1] === t1).map(x => x[5]).join() === 'da_chuyen,dang_xu_ly', 'dòng kho cũ da_chuyen, kho mới dang_xu_ly');
ok(sheets['Đơn CRM chuyển'].rows.slice(1).some(x => x[1] === t1 && /nv2/.test(x[5])), 'nhân sự kho mới xem được đơn');
// leader kho đang giữ chuyển tiếp: NVL(nv2 là staff) → TP; TP còn 3? (A ở TP = 3)
const tp0 = ton('TP', 'A'); r = xfer('nv2', { orderId: t1, toKhoId: 'TP' }); ok(r.ok && ton('TP', 'A') === tp0 - 2 && ton('NVL', 'A') === nvl0, 'nhân viên kho giữ đơn chuyển được; hoàn trả NVL');
// kho mới thiếu hàng: chuyển sang kho không có mã
r = mk([it('B', 3)], 'Kho Online', 'T2'); const t2 = r.order.orderId; r = xfer('admin', { orderId: t2, toKhoId: 'NCC' });
ok(r.ok && /B thieu 3/.test(r.shortage.join()) && ton('NVL', 'B') === 5, 'kho nhận không có hàng → báo thiếu, kho cũ được trả: ' + JSON.stringify(r));
// Hủy sau chuyển: trả đúng kho đang giữ, không dư
const tpA = ton('TP', 'A'); r = st(t1, 'Hủy', 'x'); ok(r.stock.status === 'returned' && ton('TP', 'A') === tpA + 2, 'Hủy sau chuyển trả kho hiện tại');
ok(/Hủy/.test(xfer('admin', { orderId: t1, toKhoId: 'NVL' }).error || 'Hủy'), 'đơn Hủy không chuyển');
ok(!xfer('admin', { orderId: t1, toKhoId: 'NVL' }).ok, 'đơn đã Hủy từ chối');
// đơn tách 2 kho phải chỉ định fromKhoId
r = mk([it('B', 1), it('A', 1)], 'Kho Online', 'T3'); const t3 = r.order.orderId;   // A→NCC, B→NVL: đơn nằm ở 2 kho
ok(r.dispatch.assigned.length === 2, 'T3 tách 2 kho');
ok(/fromKhoId/.test(xfer('admin', { orderId: t3, toKhoId: 'TP' }).error), 'tách nhiều kho phải chỉ định kho chuyển');
r = xfer('admin', { orderId: t3, toKhoId: 'TP', fromKhoId: 'NCC' }); ok(r.ok && r.assigned.length === 2 && r.assigned.some(x => x.khoId === 'NVL') && r.assigned.some(x => x.khoId === 'TP'), 'chuyển 1 phần: NCC→TP, NVL giữ nguyên: ' + JSON.stringify(r));

// ===== S5: GET đơn trả phân bổ kho + quyền chuyển =====
const glist = u => { const keep = tokenUser; tokenUser = users[u]; const r = J(ctx.crmOrderDoGet_('crmOrders', { token: 't', limit: 500 })); tokenUser = keep; return r; };
let gl = glist('admin'), g3 = gl.orders.find(o => o.orderId === t3);
ok(g3 && g3.khoAssign.length === 2 && g3.khoAssign.every(x => x.can) && gl.khoOnline.length === 3, 'admin thấy phân bổ + chuyển được + danh sách kho Online: ' + JSON.stringify(g3 && g3.khoAssign));
const gn = glist('nv2').orders.find(o => o.orderId === t3);   // nv2 là nhân viên kho NVL (không phải TP) → thấy đơn (được cấp quyền xem), chỉ chuyển được phần NVL
ok(gn && gn.khoAssign.find(x => x.khoId === 'NVL').can === true && gn.khoAssign.find(x => x.khoId === 'TP').can === false, 'nhân sự kho chỉ chuyển được phần kho mình: ' + JSON.stringify(gn && gn.khoAssign));
ok(!gl.orders.find(o => o.orderId === t1).khoAssign, 'đơn đã Hủy không còn hiện kho xuất/nút chuyển');

// ===== Màn "Chờ kho" + Đã xuất (Duyên 6/12) =====
const done = (u, d) => { const keep = tokenUser; tokenUser = users[u]; const r = J(ctx.crmOrderDoPost_('crmOrderKhoDone', Object.assign({ token: 't' }, d))); tokenUser = keep; return r; };
const wait = u => { const keep = tokenUser; tokenUser = users[u]; const r = J(ctx.crmOrderDoGet_('crmOrders', { token: 't', limit: 500, khoWait: '1' })); tokenUser = keep; return r; };
let w1 = wait('nv2').orders.map(o => o.orderId);
ok(w1.indexOf(t3) >= 0 && w1.indexOf(t1) < 0, 'nv2 (kho NVL) thấy đơn T3 chờ kho, không thấy đơn đã Hủy: ' + w1);
ok(wait('ngoai').orders.length === 0, 'người ngoài kho không có đơn chờ');
ok(done('ngoai', { orderId: t3 }).code === 'FORBIDDEN', 'người ngoài kho không bấm Đã xuất được');
r = done('nv2', { orderId: t3, khoId: 'NVL' }); ok(r.ok && r.done === 1, 'nv2 bấm Đã xuất phần NVL: ' + JSON.stringify(r));
ok(wait('nv2').orders.map(o => o.orderId).indexOf(t3) < 0, 'sau Đã xuất đơn rời danh sách chờ của nv2');
ok(wait('admin').orders.map(o => o.orderId).indexOf(t3) >= 0, 'admin vẫn thấy đơn vì phần TP còn chờ');
let ga = glist('admin').orders.find(o => o.orderId === t3).khoAssign; ok(ga.find(x => x.khoId === 'NVL').done === true && ga.find(x => x.khoId === 'NVL').can === false && !ga.find(x => x.khoId === 'TP').done, 'khoAssign đánh dấu done: ' + JSON.stringify(ga));
ok(!done('nv2', { orderId: t3, khoId: 'NVL' }).ok, 'bấm lần 2 bị từ chối');
r = done('admin', { orderId: t3 }); ok(r.ok && wait('admin').orders.map(o => o.orderId).indexOf(t3) < 0, 'admin xong nốt phần TP → hết chờ');
console.log('ALL KHO DISPATCH TESTS PASSED');
