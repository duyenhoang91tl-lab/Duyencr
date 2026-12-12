#!/usr/bin/env node
// Test ĐƠN MẪU (bước 1 luồng lên đơn 2 bước, gas_v13.js): kiểm dữ liệu, nháp/chuyển tiếp, THÔNG BÁO bộ phận lên đơn, quyền xem/sửa/huỷ, tự chuyển 'Đã lên đơn' khi crmOrderSave có fromBrief.
// Chạy: node tools/test-crm-brief.js -> "ALL CRM BRIEF TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const sheets = {};
function mkSheet() { return { rows: [], getLastRow() { return this.rows.length; }, getMaxColumns() { return 40; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, appendRow(r) { this.rows.push(r.slice()); },
  getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; },
    setValues: v => { for (let i = 0; i < v.length; i++) { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; for (let j = 0; j < v[i].length; j++) s.rows[r - 1 + i][c - 1 + j] = v[i][j]; } }, setNumberFormat() { return this; }, setFontWeight() { return this; }, setBackground() { return this; } }; },
  setFrozenRows() {}, getName() { return 'x'; } }; }
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
let tokenUser = null;
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261117120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx.SpreadsheetApp = { openById: () => ss };
const USERS = [{ username: 'hoa', name: 'Hoa', role: 'sale', active: true }, { username: 'lan', name: 'Lan', role: 'sale', active: true },
  { username: 'duyen', name: 'Duyên', role: 'admin', active: true }, { username: 'minh', name: 'Minh', role: 'cs', active: true }, { username: 'ceo', name: 'CEO', role: 'ceo', active: true }];
let settings = {};
ctx._sessUser_ = () => tokenUser; ctx.readUsers_ = () => USERS; ctx.getSetting_ = k => settings[k] || '';
const as = u => { tokenUser = USERS.find(x => x.username === u); };
const J = o => JSON.parse(o.getContent());
const post = (action, d) => J(ctx.crmOrderDoPost_(action, Object.assign({ token: 't' }, d)));
const get = p => J(ctx.crmOrderDoGet_('crmBriefs', Object.assign({ token: 't' }, p || {})));
const notifs = () => (sheets['Notifications'] ? sheets['Notifications'].rows.slice(1) : []);
const GOOD = { custName: 'Lê Thu', phone: '0943028399', address: '12 Lê Lợi, Hải Phòng', productInfo: 'Vòng tay vàng 10k, size 15, màu đậm, quà tặng túi', priceOrig: 15000000, priceAfter: 14500000, classification: 'Cọc trước', deposit: 5000000, totalNoShip: 14500000, shipFee: 40000,
  attachments: [{ kind: 'handsize', url: 'https://x/a.jpg' }, { kind: 'product', url: 'https://x/b.jpg' }, { kind: 'bay', url: 'zzz' }, { kind: 'product', url: '' }] };
// 1) hàm thuần
let n = ctx._crmBriefNormalize_(GOOD, true);
ok(n.brief && n.brief.attachments.length === 2 && n.brief.totalNoShip === 14500000, 'chuẩn hoá đúng, bỏ tệp đính kèm lạ/rỗng');
ok(/SDT/.test(ctx._crmBriefNormalize_(Object.assign({}, GOOD, { phone: '12345' }), false).error), 'SĐT sai bị chặn');
ok(/Phan loai/.test(ctx._crmBriefNormalize_(Object.assign({}, GOOD, { classification: 'Chuyển khoản' }), false).error), 'phân loại lạ bị chặn');
ok(/khong hop le/.test(ctx._crmBriefNormalize_(Object.assign({}, GOOD, { deposit: '1,5' }), false).error), 'số kiểu "1,5" bị báo lỗi (không âm thầm đổi)');
ok(ctx._crmBriefNormalize_(Object.assign({}, GOOD, { totalNoShip: '14.500.000' }), true).brief.totalNoShip === 14500000, 'số kiểu Việt 14.500.000 nhận đúng');
ok(/Thieu dia chi/.test(ctx._crmBriefNormalize_(Object.assign({}, GOOD, { address: '' }), true).error) && !ctx._crmBriefNormalize_(Object.assign({}, GOOD, { address: '' }), false).error, 'nháp không cần đủ trường, chuyển tiếp thì cần');
ok(/coc/i.test(ctx._crmBriefNormalize_(Object.assign({}, GOOD, { deposit: 0 }), true).error), 'Cọc trước mà cọc = 0 → chặn khi chuyển tiếp');
ok(/tong gia tri/.test(ctx._crmBriefNormalize_(Object.assign({}, GOOD, { totalNoShip: 0 }), true).error), 'thiếu tổng giá trị đơn → chặn khi chuyển tiếp');
ok(ctx._crmBriefNextId_('2026-11-30', ['DM261130-001', 'DM261130-007', 'DM261129-050']) === 'DM261130-008', 'mã đơn mẫu tăng theo ngày');
// 2) Sale lưu NHÁP: chưa thông báo
as('hoa');
let r = post('crmBriefSave', { brief: GOOD, refKey: 'K1' });
ok(r.ok && r.brief.status === 'Nháp' && r.brief.saleName === 'Hoa' && r.brief.createdBy === 'hoa' && /^DM\d{6}-001$/.test(r.brief.briefId) && notifs().length === 0, 'lưu nháp: trạng thái Nháp, chưa thông báo: ' + JSON.stringify(r).slice(0, 160));
const ID = r.brief.briefId;
ok(post('crmBriefSave', { brief: GOOD, refKey: 'K1' }).duplicate === true && sheets['Đơn mẫu'].rows.length === 2, 'bấm Lưu lại cùng refKey → không tạo trùng');
// 3) sửa nháp: chủ sửa được, người khác không
r = post('crmBriefSave', { briefId: ID, brief: Object.assign({}, GOOD, { note: 'khách gấp' }) }); ok(r.ok && r.brief.note === 'khách gấp' && sheets['Đơn mẫu'].rows.length === 2, 'chủ sửa nháp đúng dòng, không thêm dòng');
as('lan'); ok(!post('crmBriefSave', { briefId: ID, brief: GOOD }).ok, 'sale khác không sửa được đơn mẫu của Hoa');
// 4) chuyển tiếp + thông báo (mặc định: mọi admin; không báo người gửi)
as('hoa');
ok(!post('crmBriefForward', { briefId: ID }).ok === false, 'chuyển tiếp ok');
const nt = notifs(); ok(nt.length === 1 && nt[0][1] === 'duyen' && nt[0][3] === 'crmbrief' && nt[0][4] === 'crmbrief' && nt[0][5] === ID, 'thông báo tới admin (bộ phận lên đơn mặc định), refType crmbrief: ' + JSON.stringify(nt));
ok(post('crmBriefForward', { briefId: ID }).unchanged === true && notifs().length === 1, 'chuyển tiếp lần 2 không báo lại');
ok(!post('crmBriefSave', { briefId: ID, brief: GOOD }).ok, 'đã chuyển tiếp thì không sửa được nữa');
// 5) cấu hình bộ phận lên đơn qua Settings
settings.crmOrderEntryUsers = 'minh, hoa';
as('hoa'); r = post('crmBriefSave', { brief: Object.assign({}, GOOD, { custName: 'Khách 2' }), forward: true, refKey: 'K2' });
ok(r.ok && r.brief.status === 'Chờ lên đơn' && r.notified === 1 && notifs().filter(x => x[5] === r.brief.briefId).map(x => x[1]).join() === 'minh', 'lưu + chuyển tiếp 1 lần: báo đúng người trong cấu hình (minh), không báo chính Hoa');
const ID2 = r.brief.briefId;
ok(!post('crmBriefSave', { brief: Object.assign({}, GOOD, { address: '' }), forward: true, refKey: 'K3' }).ok && sheets['Đơn mẫu'].rows.length === 3, 'chuyển tiếp thiếu địa chỉ → từ chối, không ghi');
// 6) quyền xem
as('lan'); ok(get().briefs.length === 0 && get().entry === false, 'Lan không thấy đơn mẫu của Hoa');
as('hoa'); ok(get().briefs.length === 2, 'Hoa thấy 2 đơn mẫu của mình');
as('minh'); ok(get().briefs.length === 2 && get().entry === true && get({ status: 'Chờ lên đơn' }).briefs.length === 2, 'bộ phận lên đơn (minh) thấy hết');
as('duyen'); ok(get().briefs.length === 2, 'admin thấy hết');
// 7) quyền chỉ xem + huỷ
as('ceo'); ok(post('crmBriefSave', { brief: GOOD }).code === 'FORBIDDEN', 'tài khoản chỉ xem không tạo đơn mẫu');
as('lan'); ok(!post('crmBriefStatus', { briefId: ID2, status: 'Hủy', note: 'x' }).ok, 'sale khác không huỷ đơn mẫu của Hoa');
as('minh'); ok(/ly do/.test(post('crmBriefStatus', { briefId: ID2, status: 'Hủy', note: ' ' }).error), 'huỷ phải có lý do');
ok(!post('crmBriefStatus', { briefId: ID2, status: 'Đã lên đơn', note: 'x' }).ok, 'không tự đặt "Đã lên đơn" bằng tay');
const before = notifs().length; r = post('crmBriefStatus', { briefId: ID2, status: 'Hủy', note: 'khách đổi ý' });
ok(r.ok && r.brief.status === 'Hủy' && notifs().length === before + 1 && notifs()[notifs().length - 1][1] === 'hoa', 'bộ phận lên đơn huỷ có lý do → báo cho Hoa');
// 8) bước 2: crmOrderSave có fromBrief → đơn mẫu tự thành 'Đã lên đơn'
as('minh');
const order = { phone: '0943028399', custName: 'Lê Thu', source: 'Online', warehouse: 'KHO ONLINE', saleName: 'Hoa', items: [{ code: 'VT1', name: 'Vòng tay', qty: 1, price: 14500000 }], paid: 5000000 };
let o = post('crmOrderSave', { order, refKey: 'O1', fromBrief: ID });
ok(o.ok && o.briefConverted === true, 'lưu đơn chuẩn: ' + JSON.stringify(o).slice(0, 200));
as('hoa'); const b1 = get().briefs.find(x => x.briefId === ID);
ok(b1.status === 'Đã lên đơn' && b1.orderId === o.order.orderId, 'đơn mẫu liên kết mã đơn ' + o.order.orderId);
ok(notifs().some(x => x[1] === 'hoa' && /đã lên thành đơn/.test(x[7])), 'Hoa được báo đơn mẫu đã lên đơn');
as('minh'); const o2 = post('crmOrderSave', { order, refKey: 'O2', fromBrief: ID });
ok(!o2.ok && o2.code === 'BRIEF' && o2.error.includes(o.order.orderId), 'đơn mẫu đã lên đơn → từ chối đơn thứ 2: ' + JSON.stringify(o2));
ok(post('crmOrderSave', { order, refKey: 'O1', fromBrief: ID }).duplicate === true, 'bấm lại đúng đơn đã lưu (cùng refKey) vẫn trả đơn cũ');
ok(!post('crmBriefStatus', { briefId: ID, status: 'Hủy', note: 'x' }).ok, 'đơn mẫu đã lên đơn không huỷ được');
ok(post('crmOrderSave', { order, refKey: 'O3' }).briefConverted === false, 'đơn không có fromBrief → briefConverted false');

// ===== Admin chọn người nhận chuông đơn mẫu (Duyên 6/12) =====
ctx.setSetting_ = (k, v) => { settings[k] = v; };
settings = {};
as('hoa'); ok(post('crmBriefEntryUsers', { users: ['minh'] }).code === 'FORBIDDEN', 'không phải admin → từ chối');
ok(get().entryUsers === undefined, 'người thường không thấy danh sách cấu hình');
as('duyen'); let g0 = get(); ok(Array.isArray(g0.entryUsers) && g0.entryUsers.length === 0 && g0.receivers.join() === 'duyen' && g0.people.length === USERS.length, 'chưa chọn → nhận = mọi admin: ' + JSON.stringify(g0.receivers));
r = post('crmBriefEntryUsers', { users: ['minh', 'lan'] }); ok(r.ok && r.entryUsers.slice().sort().join() === 'lan,minh' && settings.crmOrderEntryUsers === 'minh,lan', 'lưu 2 người: ' + JSON.stringify(r));
ok(get().receivers.join() === 'lan,minh' || get().receivers.sort().join() === 'lan,minh', 'người nhận theo cấu hình');
ok(/Không thấy tài khoản/.test(post('crmBriefEntryUsers', { users: ['khongco'] }).error), 'tài khoản không có bị từ chối');
r = post('crmBriefEntryUsers', { users: [] }); ok(r.ok && r.entryUsers.length === 0 && settings.crmOrderEntryUsers === '', 'bỏ hết → quay về mọi admin');
console.log('ALL CRM BRIEF TESTS PASSED');
