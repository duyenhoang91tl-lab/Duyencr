#!/usr/bin/env node
// Test ĐƠN CRM bước 4c (gas_v13.js): trừ kho khi Đã xác nhận, cộng trả khi Hủy/Hoàn — sổ cái chống trừ 2 lần, combo, thiếu tồn, bị giữ, kho tắt.
// Chạy: node tools/test-crm-order-stock.js -> "ALL CRM ORDER STOCK TESTS PASSED".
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


// 'Đã xác nhận' = DUYỆT đơn (1/12): chỉ người duyệt/admin — test này bấm duyệt bằng admin rồi trả lại tài khoản đang thử.
const st = (orderId, status, note) => { const keep = tokenUser; if (status === 'Đã xác nhận') tokenUser = { role: 'admin', username: 'admin' }; const r = J(ctx.crmOrderDoPost_('crmOrderStatus', { token: 't', orderId, status, note })); tokenUser = keep; return r; };
const get = id => list().orders.find(o => o.orderId === id);
const retry = id => J(ctx.crmOrderDoPost_('crmOrderStockRetry', { token: 't', orderId: id }));
function seed(name, headers, rows) { const sh = ctx.getSheet_(name, headers); rows.forEach(r => sh.getRange(sh.getLastRow() + 1, 1, 1, r.length).setValues([r])); return sh; }
const ton = (kho, code) => { const r = sheets['TonKho'].rows.slice(1).find(x => x[0] === kho && String(x[1]).toUpperCase() === code); return r ? Number(r[3]) : null; };
const ledger = id => { const r = (sheets['TonKhoTruDon'] ? sheets['TonKhoTruDon'].rows.slice(1) : []).find(x => x[0] === 'CRM|' + id); return r ? { status: r[4], applied: JSON.parse(r[5] || '[]'), shortage: r[6], problems: r[7] } : null; };
const logs = () => (sheets['TonKhoLog'] ? sheets['TonKhoLog'].rows.slice(1) : []);
const mk = (items, ref) => save({ phone: '0943028399', custName: 'An', items }, ref).order.orderId;
const it = (code, qty, name) => ({ code, name: name || 'SP ' + code, qty, price: 100000 });

const U = (username, name, role, extra) => Object.assign({ username, name, names: [name], role, team: '', active: true }, extra || {});
const users = [U('boss', 'Boss', 'admin'), U('boss2', 'Boss Hai', 'admin'), U('ceo1', 'Giám Đốc', 'ceo'), U('tp1', 'TP Một', 'tp', { team: 'd1' }), U('tp2', 'TP Hai', 'tp', { team: 'd2' }),
  U('lead1', 'Lead1', 'leader'), U('lead2', 'Lead2', 'leader'), U('hoa', 'Hoa', 'cs'), U('lan', 'Lan', 'cs'), U('an', 'An', 'cs')];
const byU = n => users.find(u => u.username === n);
ctx.readUsers_ = () => users;
ctx.readTeams_ = () => [{ name: 'T1', leader: 'Lead1', members: ['Hoa', 'Lan'] }, { name: 'T2', leader: 'Lead2', members: ['An'] }];
ctx.readSaleDepts_ = () => ({ raw: { Hoa: 'd1', Lan: 'd1', An: 'd2', Lead1: 'd1', Lead2: 'd2' }, byNorm: {} });
ctx.getSetting_ = () => '';
let pos = []; ctx.readDonChiTiet_ = () => pos;
const as = (n, fn) => { const keep = tokenUser; tokenUser = byU(n); const r = fn(); tokenUser = keep; return r; };
const post = (n, action, d) => as(n, () => J(ctx.crmOrderDoPost_(action, Object.assign({ token: 't' }, d))));
const edit = (n, orderId, order, note) => post(n, 'crmOrderEdit', { orderId, order, note });
const respond = (n, editId, decision, note) => post(n, 'crmOrderEditRespond', { editId, decision, note });
const decide = (n, editId, decision, note) => post(n, 'crmOrderEditDecide', { editId, decision, note });
const edits = (n, orderId) => as(n, () => J(ctx.crmOrderDoGet_('crmOrderEdits', { token: 't', orderId })));
const stAs = (n, orderId, status, note) => post(n, 'crmOrderStatus', { orderId, status, note });
const notifs = kind => rowsOf('Notifications').filter(x => !kind || x[3] === kind);
const getO = id => as('boss', () => list().orders.find(o => o.orderId === id));
const mkOrder = (items, extra, ref) => as('hoa', () => save(Object.assign({ phone: '0943028399', custName: 'An', saleName: 'Hoa', shipFee: 0, paid: 0, items }, extra || {}), ref).order.orderId);
const earnPts = id => { const r = rowsOf('LoyaltyPoints').find(x => x[0] === 'earn|crm|' + id); return r ? Number(r[5]) : null; };
seed('Kho', ctx.KHO_HEADERS, [['K1', 'Kho 1', '[]', '[]', true, '', '', '']]);
seed('TonKho', ctx.TONKHO_HEADERS, [['K1', 'A', 'SP A', 10, '', '', '', 1], ['K1', 'B', 'SP B', 20, '', '', '', 1]]);
seed('KhoCauHinh', ctx.KHOCFG_HEADERS, [['mode', 'on']]);
const P = (code, qty, price) => ({ code, name: 'SP ' + code, qty, price: price == null ? 100000 : price });

// 1) QUYỀN SỬA
let O1 = mkOrder([P('A', 2)], {}, 'E1');
ok(edit('hoa', O1, { note: 'x' }).code === 'FORBIDDEN', 'sale không sửa được đơn');
ok(edit('ceo1', O1, { note: 'x' }).code === 'FORBIDDEN', 'CEO (chỉ xem) không sửa được');
ok(edit('lead2', O1, { note: 'x' }).code === 'FORBIDDEN', 'trưởng team KHÁC team không sửa được');
ok(edit('tp2', O1, { note: 'x' }).code === 'FORBIDDEN', 'trưởng phòng KHÁC phòng không sửa được');
let r = edit('lead1', O1, { note: 'Ghi chú mới' }); ok(r.ok && !r.unchanged && getO(O1).note === 'Ghi chú mới', 'trưởng team đúng team sửa được: ' + JSON.stringify(r).slice(0, 100));
// 2) không đổi gì → unchanged, không ghi sổ
const nLog = rowsOf('Sửa đơn CRM').length; r = edit('lead1', O1, { note: 'Ghi chú mới' }); ok(r.ok && r.unchanged === true && rowsOf('Sửa đơn CRM').length === nLog, 'không đổi gì → unchanged, không ghi sổ sửa');
// 3) THÊM SẢN PHẨM + THÊM SALE
const nN = notifs().length, nEd = notifs('crmorder_edit').length;
r = edit('lead1', O1, { items: [P('A', 2), P('B', 1, 50000)], saleName: 'Hoa, Lan' }, 'Khách thêm 1 B, Lan hỗ trợ');
ok(r.ok && r.order.total === 250000 && r.order.itemCount === 2 && r.order.saleName === 'Hoa, Lan', 'thêm SP + thêm sale: tổng 250.000: ' + JSON.stringify(r).slice(0, 140));
ok(/Thêm SP: SP B ×1/.test(r.edit.summary) && /Sale: Hoa → Hoa, Lan/.test(r.edit.summary) && /Tổng đơn: 200\.000đ → 250\.000đ/.test(r.edit.summary), 'tóm tắt thay đổi: ' + r.edit.summary);
const logRow = rowsOf('Sửa đơn CRM').slice(-1)[0];
ok(logRow[1] === O1 && logRow[3] === 'lead1' && logRow[10] === 'applied' && JSON.parse(logRow[8]).items.length === 1 && JSON.parse(logRow[9]).items.length === 2 && logRow[7] === 'Khách thêm 1 B, Lan hỗ trợ', 'sổ sửa: người sửa, trạng thái applied, ảnh chụp TRƯỚC (1 SP) / SAU (2 SP), ghi chú');
ok(notifs().length - nN === 2 && notifs('crmorder_edit').slice(nEd).map(x => x[1]).sort().join() === 'hoa,lan', 'thông báo cho Hoa (người tạo/sale) + Lan (sale mới); KHÔNG báo người sửa: ' + notifs('crmorder_edit').slice(nEd).map(x => x[1]));
const nt = notifs('crmorder_edit').slice(nEd)[0]; ok(nt[4] === 'crmorder' && nt[5] === O1 && nt[6] === r.edit.editId && /Lead1 sửa đơn/.test(nt[7]), 'thông báo trỏ tới đơn + mã sửa: ' + nt[7].slice(0, 80));
const E1 = r.edit.editId;
// 4) BỚT SALE
let O2 = mkOrder([P('A', 1)], { saleName: 'Hoa, Lan' }, 'E2'); const nN2 = notifs('crmorder_edit').length;
r = edit('lead1', O2, { saleName: 'Hoa' }); ok(r.ok && /Sale: Hoa, Lan → Hoa/.test(r.edit.summary) && notifs('crmorder_edit').slice(nN2).map(x => x[1]).sort().join() === 'hoa,lan', 'bớt sale: cả Hoa và Lan (người bị bỏ) đều được báo');
// 5) kiểm tra như lúc tạo
const keepTot = getO(O1).total;
ok(/Khong doi duoc SDT/.test(edit('lead1', O1, { phone: '0912345678' }).error), 'không đổi SĐT khách');
r = edit('lead1', O1, { paid: 999999999 }); ok(!r.ok && r.code === 'OVERPAID' && getO(O1).total === keepTot && getO(O1).paid === 0, 'sửa CK thừa bị chặn, đơn giữ nguyên');
r = edit('lead1', O1, { items: [] }); ok(!r.ok && /chua co san pham/.test(r.error), 'xoá hết SP bị chặn');
r = edit('lead1', O1, { items: [P('A', 0)] }); ok(!r.ok && getO(O1).itemCount === 2, 'SL 0 bị chặn, đơn giữ nguyên');
// 6) trạng thái được sửa
let O3 = mkOrder([P('A', 1)], {}, 'E3'); stAs('lead1', O3, 'Hủy', 'khách bỏ'); r = edit('lead1', O3, { note: 'z' }); ok(!r.ok && /Hủy/.test(r.error), 'đơn Hủy không sửa được');
let O4 = mkOrder([P('A', 1)], {}, 'E4'); ['Đã xác nhận', 'Đang giao', 'Đã giao'].forEach(s => stAs('boss', O4, s)); r = edit('boss', O4, { note: 'z' }); ok(!r.ok && /Đã giao/.test(r.error), 'đơn Đã giao không sửa được (tiền/kho đã chốt)');
// 7) KHO
const tA0 = ton('K1', 'A'), tB0 = ton('K1', 'B');
let O5 = mkOrder([P('A', 2)], {}, 'E5'); stAs('boss', O5, 'Đã xác nhận'); ok(ton('K1', 'A') === tA0 - 2, 'xác nhận trừ A-2');
r = edit('lead1', O5, { items: [P('A', 5), P('B', 3)] }); ok(r.ok && r.stock.status === 'deducted' && ton('K1', 'A') === tA0 - 5 && ton('K1', 'B') === tB0 - 3, 'sửa SP A 2→5, thêm B×3: kho A −5, B −3: ' + JSON.stringify(r.stock));
r = edit('lead1', O5, { items: [P('B', 3)] }); ok(r.ok && ton('K1', 'A') === tA0 && ton('K1', 'B') === tB0 - 3, 'bỏ A: kho A được trả đủ');
r = edit('lead1', O5, { note: 'chỉ đổi ghi chú' }); ok(r.ok && ton('K1', 'A') === tA0 && ton('K1', 'B') === tB0 - 3, 'đổi ghi chú không đụng kho');
// 8) ĐIỂM TÍCH
let O6 = mkOrder([P('A', 1, 1000000)], {}, 'E6'); ok(earnPts(O6) === 10, 'đơn 1.000.000 tích 10 điểm: ' + earnPts(O6));
r = edit('lead1', O6, { items: [P('A', 1, 2500000)] }); ok(r.ok && earnPts(O6) === 25 && r.pointsEarn.before === 10 && r.pointsEarn.after === 25, 'tổng tăng → điểm tích 10→25: ' + earnPts(O6) + ' ' + JSON.stringify(r.pointsEarn));
ok(Number(rowsOf('Sửa đơn CRM').slice(-1)[0][16]) === 10 && Number(rowsOf('Sửa đơn CRM').slice(-1)[0][17]) === 25, 'sổ sửa ghi điểm tích trước/sau');
pos = [{ soDienThoai: '0943028399', ngayTaoDon: '10/01/2026', giaTriSauGiam: 50000000 }];
let O7 = as('hoa', () => J(ctx.crmOrderDoPost_('crmOrderSave', { token: 't', refKey: 'E7', pointsUse: 100, order: { phone: '0943028399', custName: 'An', saleName: 'Hoa', shipFee: 0, paid: 0, items: [P('A', 1, 1000000)] } }))).order.orderId;
ok(getO(O7).pointsDiscount === 100000 && getO(O7).total === 900000, 'đơn dùng 100 điểm: 1.000.000 − 100.000 = 900.000');
r = edit('lead1', O7, { items: [P('A', 1, 50000)] }); ok(!r.ok && r.code === 'POINTS' && getO(O7).total === 900000, 'tổng mới 50.000 < 100.000 đã giảm bằng điểm → chặn: ' + (r.error || '').slice(0, 70));
r = edit('lead1', O7, { items: [P('A', 1, 1500000)] }); ok(r.ok && r.order.total === 1400000 && r.order.pointsUsed === 100 && r.order.pointsDiscount === 100000, 'tổng tăng: điểm đã dùng giữ nguyên (100 điểm), tổng 1.400.000');
// 9) PHẢN HỒI
ok(respond('an', E1, 'disagree', 'x').code === 'FORBIDDEN', 'người KHÔNG liên quan không phản hồi được');
ok(/nguoi sua/.test(respond('lead1', E1, 'agree').error), 'người sửa không tự phản hồi');
ok(/ly do/.test(respond('hoa', E1, 'disagree', '').error), 'không đồng ý phải ghi lý do');
let nDs = notifs('crmorder_dispute').length; r = respond('hoa', E1, 'disagree', 'Lan không thuộc đơn này');
ok(r.ok && r.edit.status === 'disputed' && r.edit.responses.length === 1 && r.edit.myResponse.decision === 'disagree', 'Hoa không đồng ý → disputed');
ok(notifs('crmorder_dispute').slice(nDs).map(x => x[1]).sort().join() === 'boss,boss2,lead1,tp1', 'báo CẤP CAO HƠN trưởng team (2 admin + trưởng phòng đúng phòng) + người sửa; KHÔNG báo tp2, CEO: ' + notifs('crmorder_dispute').slice(nDs).map(x => x[1]));
const nd0 = notifs('crmorder_dispute').length; respond('hoa', E1, 'disagree', 'Lan không thuộc đơn này'); ok(notifs('crmorder_dispute').length === nd0, 'bấm lại cùng ý kiến không báo lại');
r = respond('lan', E1, 'agree'); ok(r.ok && r.edit.status === 'disputed' && r.edit.responses.length === 2, 'Lan đồng ý: vẫn disputed vì Hoa còn phản đối');
r = respond('hoa', E1, 'agree'); ok(r.ok && r.edit.status === 'applied', 'Hoa đổi sang đồng ý → hết phản đối → applied');
respond('hoa', E1, 'disagree', 'Lan không thuộc đơn này');
// 10) QUYẾT
['lead1', 'hoa', 'lead2', 'tp2', 'ceo1'].forEach(n => ok(!decide(n, E1, 'keep').ok, n + ' không quyết được'));
ok(/ly do/.test(decide('boss', E1, 'revert', '').error), 'hoàn lại phải ghi lý do');
const before1 = getO(O1); ok(before1.itemCount === 2 && before1.saleName === 'Hoa, Lan', 'trước khi hoàn lại: 2 SP, sale Hoa+Lan');
const nDec = notifs('crmorder_decide').length; r = decide('tp1', E1, 'revert', 'Lan không làm đơn này');
ok(r.ok && r.status === 'reverted' && r.order.itemCount === 1 && r.order.saleName === 'Hoa' && r.order.total === 200000, 'trưởng phòng quyết HOÀN LẠI: về 1 SP, sale Hoa, 200.000: ' + JSON.stringify(r).slice(0, 120));
ok(getO(O1).itemCount === 1 && getO(O1).note === 'Ghi chú mới', 'đơn thật đã về trạng thái trước lần sửa (giữ ghi chú của lần sửa trước)');
ok(notifs('crmorder_decide').length > nDec && /HOÀN LẠI/.test(notifs('crmorder_decide').slice(-1)[0][7]), 'báo mọi người: đã hoàn lại');
ok(/da duoc quyet/.test(decide('boss', E1, 'keep').error) && /da duoc cap tren quyet/.test(respond('hoa', E1, 'disagree', 'x').error), 'đã quyết rồi thì không quyết/phản hồi thêm');
// 10b) hoàn lại kéo theo KHO + ĐIỂM TÍCH
let O8 = mkOrder([P('A', 1, 1000000)], { saleName: 'Hoa' }, 'E8'); stAs('boss', O8, 'Đã xác nhận'); const tA = ton('K1', 'A');
r = edit('lead1', O8, { items: [P('A', 4, 1000000)] }); const e8 = r.edit.editId; ok(ton('K1', 'A') === tA - 3 && earnPts(O8) === 40, 'sửa A 1→4: kho −3 nữa, điểm tích 40');
respond('hoa', e8, 'disagree', 'khách chỉ lấy 1'); r = decide('boss', e8, 'revert', 'khách chỉ lấy 1');
ok(r.ok && ton('K1', 'A') === tA && earnPts(O8) === 10 && getO(O8).itemCount === 1 && getO(O8).qty === 1, 'hoàn lại: kho về ' + tA + ', điểm tích về 10, SL về 1');
// 10c) chặn hoàn lại nếu đã sửa tiếp / đơn đã sang trạng thái không sửa
let O9 = mkOrder([P('A', 1)], {}, 'E9'); r = edit('lead1', O9, { note: 'lần 1' }); const e9a = r.edit.editId; r = edit('lead1', O9, { note: 'lần 2' }); const e9b = r.edit.editId;
respond('hoa', e9a, 'disagree', 'sai'); r = decide('boss', e9a, 'revert', 'sai'); ok(!r.ok && /sua tiep/.test(r.error), 'đã sửa tiếp sau đó → không hoàn lại lần cũ: ' + r.error);
ok(decide('boss', e9a, 'keep').ok && edits('boss', O9).edits.find(e => e.editId === e9a).status === 'upheld', 'nhưng vẫn quyết GIỮ được');
respond('hoa', e9b, 'disagree', 'sai'); ['Đã xác nhận', 'Đang giao', 'Đã giao'].forEach(s => stAs('boss', O9, s)); r = decide('boss', e9b, 'revert', 'sai'); ok(!r.ok && /Đã giao/.test(r.error), 'đơn đã giao → không hoàn lại tự động');
// 11) cấp bậc
let O10 = mkOrder([P('A', 1)], { saleName: 'Hoa' }, 'E10'); r = edit('tp1', O10, { note: 'tp sửa' }); const e10 = r.edit.editId; const nd1 = notifs('crmorder_dispute').length;
respond('hoa', e10, 'disagree', 'không ổn'); ok(notifs('crmorder_dispute').slice(nd1).map(x => x[1]).sort().join() === 'boss,boss2,tp1', 'tp sửa bị phản đối → báo 2 admin + người sửa: ' + notifs('crmorder_dispute').slice(nd1).map(x => x[1]));
ok(!decide('tp1', e10, 'keep').ok && !decide('lead1', e10, 'keep').ok, 'trưởng phòng đó/trưởng team không tự quyết đơn do trưởng phòng sửa');
ok(decide('boss2', e10, 'keep').ok, 'admin quyết được');
let O11 = mkOrder([P('A', 1)], { saleName: 'Hoa' }, 'E11'); r = edit('boss', O11, { note: 'admin sửa' }); const e11 = r.edit.editId; respond('hoa', e11, 'disagree', 'sai');
ok(!decide('boss', e11, 'keep').ok && decide('boss2', e11, 'keep').ok, 'đơn do admin sửa: chính admin đó không tự quyết, admin KHÁC quyết được');
// 12) lịch sử + cờ quyền
let h = edits('hoa', O1); ok(h.ok && h.edits.length === 2 && h.edits[0].status === 'reverted' && h.edits[1].status === 'applied' && h.canEdit === false, 'lịch sử mới → cũ (2 lần sửa; lần thêm SP đã bị hoàn lại); sale không sửa được: ' + JSON.stringify(h.edits.map(e => e.status)));
ok(edits('lead1', O1).canEdit === true && edits('boss', O1).canEdit === true && edits('ceo1', O1).canEdit === false, 'cờ canEdit đúng theo vai trò');
r = edits('an', O1); ok(!r.ok && r.code === 'FORBIDDEN', 'người ngoài không đọc được lịch sử đơn');
// 13) ĐỔI TRẠNG THÁI cũng báo người liên quan (trừ người đổi). Hủy/Duyệt: người TẠO đã được báo riêng (kind 'crmorder') nên không báo trùng.
let O12 = mkOrder([P('A', 1)], { saleName: 'Hoa, Lan' }, 'E12'); const nS = notifs('crmorder_status').length, nB = notifs('crmorder').length; r = stAs('lead1', O12, 'Hủy', 'khách bỏ');
ok(r.ok && notifs('crmorder_status').slice(nS).map(x => x[1]).join() === 'lan' && notifs('crmorder').slice(nB).map(x => x[1]).join() === 'hoa', 'Hủy: Lan nhận thông báo mới, Hoa (người tạo) nhận thông báo hủy có sẵn — không báo trùng');
let O13 = mkOrder([P('A', 1)], { saleName: 'Hoa, Lan' }, 'E13'); stAs('boss', O13, 'Đã xác nhận'); const nS2 = notifs('crmorder_status').length; r = stAs('boss', O13, 'Đang giao');
ok(r.ok && notifs('crmorder_status').slice(nS2).map(x => x[1]).sort().join() === 'hoa,lan,lead1' && /Đang giao/.test(notifs('crmorder_status').slice(-1)[0][7]), 'admin đổi trạng thái → báo Hoa, Lan và trưởng team Lead1 (không báo người đổi): ' + notifs('crmorder_status').slice(nS2).map(x => x[1]));
console.log('ALL CRM ORDER EDIT TESTS PASSED');
