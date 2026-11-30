#!/usr/bin/env node
// (khung test dùng chung) Test ĐƠN CÁC KÊNH theo giai đoạn (gas_v13.js, khối 36_CrmStage): tạo đơn, mã bộ đếm, chuyển giai đoạn + nhật ký, công việc con (check tiền), bình luận, quyền xem/sửa.
// Chạy: node tools/test-kenh-gas.js -> "ALL KENH GAS TESTS PASSED".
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
ctx.readUsers_ = () => [{ username: 'ketoan1', name: 'Kế toán Oanh', role: 'cs' }, { username: 'hoa', name: 'Hoa', role: 'sale' }, { username: 'admin', name: 'Admin', role: 'admin' }];

// ═══ B1: CẤU HÌNH LUỒNG LÊN ĐƠN (gas_v13.js kenhFlowRead_/_kenhDeptUsers_/action kenhFlow) ═══
// Chạy: node tools/test-kenh-flow.js -> "ALL KENH FLOW TESTS PASSED"
const settings = {};
ctx.getSetting_ = k => (settings[k] === undefined ? '' : settings[k]);
ctx.readUsers_ = () => [
  { username: 'ketoan1', name: 'Kế toán Oanh', names: ['Kế toán Oanh'], role: 'cs' },
  { username: 'lenden1', name: 'Lan Lên Đơn', names: ['Lan Lên Đơn', 'lanld'], role: 'cs' },
  { username: 'hoa', name: 'Hoa', names: ['Hoa'], role: 'sale' },
  { username: 'khoa1', name: 'Bị khoá', names: ['Bị khoá'], role: 'cs', active: false },
  { username: 'admin', name: 'Admin', names: ['Admin'], role: 'admin' }];
const get = (action, p) => J(ctx.kenhDoGet_(action, Object.assign({ token: 't' }, p)));
let r;
// 1) Chưa cấu hình -> mặc định: Tiếp nhận = sale, check tiền = ketoan, còn lại trống
let fl = ctx.kenhFlowRead_();
ok(JSON.stringify(fl.stages['Tiếp nhận đơn']) === '["sale"]' && fl.moneyDept === 'ketoan' && fl.printDept === '' && fl.approveDepts.length === 0, 'mặc định: Tiếp nhận=sale, check tiền=ketoan, in/duyệt trống');
ok(fl.stages['Tạo đơn POS'].length === 0 && fl.stages['Đóng hàng'].length === 0, 'mặc định: các giai đoạn khác KHÔNG tự đoán bộ phận');
ok(fl.stages['Hoàn thành'] === undefined && fl.stages['Thất bại'] === undefined, 'giai đoạn cuối (Hoàn thành/Thất bại) không có bộ phận');
// 2) Đã cấu hình: đọc đúng, lọc trùng/rỗng, cắt dài
settings.kenhFlow = JSON.stringify({ stages: { 'Tiếp nhận đơn': { depts: ['sale', 'ketoan', 'sale', ' '] }, 'Tạo đơn POS': { depts: ['lenden'] }, 'Phòng sản xuất': ['sanxuat'], 'Giai đoạn lạ': { depts: ['x'] } }, moneyDept: 'ketoan', printDept: 'in', approveDepts: ['lenden', 'lenden'] });
fl = ctx.kenhFlowRead_();
ok(JSON.stringify(fl.stages['Tiếp nhận đơn']) === '["sale","ketoan"]', 'bỏ phòng trùng / rỗng');
ok(JSON.stringify(fl.stages['Tạo đơn POS']) === '["lenden"]' && JSON.stringify(fl.stages['Phòng sản xuất']) === '["sanxuat"]', 'đọc cả dạng {depts:[…]} lẫn mảng thẳng');
ok(fl.stages['Giai đoạn lạ'] === undefined, 'bỏ giai đoạn không có trong luồng');
ok(fl.printDept === 'in' && JSON.stringify(fl.approveDepts) === '["lenden"]', 'đọc printDept, approveDepts (bỏ trùng)');
// 3) Hỏng JSON / sai kiểu -> không vỡ
settings.kenhFlow = '{hỏng';
ok(ctx.kenhFlowRead_().moneyDept === 'ketoan', 'JSON hỏng: quay về mặc định, không vỡ');
settings.kenhFlow = JSON.stringify({ stages: 'x', moneyDept: 5, approveDepts: 'a' });
fl = ctx.kenhFlowRead_();
ok(fl.moneyDept === '5' && fl.approveDepts.length === 0 && fl.stages['Tiếp nhận đơn'].length === 0, 'sai kiểu: ép an toàn');
// 4) Người thuộc phòng (saleDepts theo tên; khớp tên/bí danh; bỏ tài khoản khoá)
settings.deptList = JSON.stringify([{ key: 'ketoan', label: 'Kế toán' }, { key: 'lenden', label: 'Lên đơn' }, { key: 'sale', label: 'Sale' }]);
settings.saleDepts = JSON.stringify({ 'Kế toán Oanh': 'ketoan', 'lanld': 'lenden', 'Bị khoá': 'lenden', 'Hoa': 'sale', 'Người chưa có tài khoản': 'lenden' });
settings.kenhFlow = JSON.stringify({ stages: { 'Tạo đơn POS': { depts: ['lenden'] } }, moneyDept: 'ketoan' });
tokenUser = { role: 'sale', username: 'hoa', name: 'Hoa' };
r = get('kenhFlow', {});
ok(r.ok === true && r.canEdit === false, 'kenhFlow: tài khoản thường đọc được, canEdit=false');
const dLen = r.depts.filter(d => d.key === 'lenden')[0];
ok(dLen && dLen.label === 'Lên đơn' && JSON.stringify(dLen.users.map(u => u.username)) === '["lenden1"]', 'phòng Lên đơn: khớp theo BÍ DANH (lanld → lenden1), bỏ tài khoản bị khoá, bỏ tên chưa có tài khoản');
ok(JSON.stringify(r.depts.filter(d => d.key === 'ketoan')[0].users.map(u => u.username)) === '["ketoan1"]', 'phòng Kế toán: ketoan1');
ok(r.stages.indexOf('Tạo đơn POS') >= 0 && r.stages.indexOf('Hoàn thành') < 0, 'trả danh sách giai đoạn có bộ phận (không gồm Hoàn thành/Thất bại)');
ok(JSON.stringify(r.flow.stages['Tạo đơn POS']) === '["lenden"]', 'trả cấu hình hiện tại');
tokenUser = { role: 'admin', username: 'admin', name: 'Admin' };
ok(get('kenhFlow', {}).canEdit === true, 'admin: canEdit=true');
ctx._sessUser_ = () => null;
ok(get('kenhFlow', {}).code === 'AUTH', 'chưa đăng nhập: bị từ chối');
console.log('ALL KENH FLOW TESTS PASSED');
