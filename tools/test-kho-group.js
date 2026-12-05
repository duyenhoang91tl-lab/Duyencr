#!/usr/bin/env node
// Test nhóm kho (Quầy/Online + loại kho con) và thứ tự ưu tiên lấy hàng theo từng sản phẩm (gas_v13.js). Chạy: node tools/test-kho-group.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const code = src.slice(src.indexOf('var SH_KHO ='));
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const J = x => JSON.stringify(x);

// ---- sheet gia ----
const sheets = {};
function mkSheet(headers) {
  const rows = [headers.slice()];
  return { rows,
    getLastRow: () => rows.length,
    getRange: (r, c, nr, nc) => ({
      getValues: () => { const out = []; for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; const y = []; for (let j = 0; j < nc; j++) y.push(row[c - 1 + j] === undefined ? '' : row[c - 1 + j]); out.push(y); } return out; },
      setValues: v => { for (let i = 0; i < v.length; i++) { while (rows.length < r + i) rows.push([]); const row = rows[r - 1 + i] || (rows[r - 1 + i] = []); for (let j = 0; j < v[i].length; j++) row[c - 1 + j] = v[i][j]; } } }),
    deleteRow: r => { rows.splice(r - 1, 1); } };
}
const users = { admintok: { username: 'Admin1', role: 'admin', active: true }, l1tok: { username: 'leader1', role: 'cs', active: true }, s1tok: { username: 'staff1', role: 'cs', active: true },
  s2tok: { username: 'staff2', role: 'cs', active: true }, otok: { username: 'outsider', role: 'cs', active: true } };
let lockFail = false, locks = 0, unlocks = 0, uuid = 0;
const ctx = { jsonOut_: x => x,
  getSheet_: (name, headers) => sheets[name] || (sheets[name] = mkSheet(headers)),
  _sessUser_: tok => users[tok] || null,
  readUsers_: () => Object.values(users),
  getCrmSS_: () => ({ getSheetByName: n => sheets[n] || null }), SH_USER: 'Users',
  LockService: { getScriptLock: () => ({ waitLock: () => { if (lockFail) throw new Error('busy'); locks++; }, releaseLock: () => { unlocks++; } }) },
  Utilities: { getUuid: () => String(++uuid).padStart(8, '0') + 'ab-0000-0000-0000-000000000000' } };
vm.createContext(ctx); vm.runInContext(code, ctx);
const run = (fn, data) => { ctx.__d = data; return vm.runInContext(fn + '(__d)', ctx); };


// ===== NHÓM KHO + ƯU TIÊN THEO SẢN PHẨM (Duyên 4/12) =====
let r = run('khoSave_', { token: 'admintok', kho: { name: 'KHO QUAY', leaders: ['leader1'], group: 'quay', kind: 'thanhpham' } });
ok(r.ok && r.kho.group === 'quay' && r.kho.kind === '', 'Kho Quầy: lưu nhóm, loại kho con bị bỏ (chỉ Online mới có): ' + J(r)); const Q = r.kho.id;
r = run('khoSave_', { token: 'admintok', kho: { name: 'TP', leaders: ['leader1'], staff: ['staff1'], group: 'online', kind: 'thanhpham' } }); ok(r.ok && r.kho.group === 'online' && r.kho.kind === 'thanhpham', 'Kho Online + Thành phẩm'); const TP = r.kho.id;
r = run('khoSave_', { token: 'admintok', kho: { name: 'NVL', staff: ['staff2'], group: 'online', kind: 'nvl' } }); const NV = r.kho.id; ok(r.ok, 'Kho NVL');
ok(run('khoSave_', { token: 'admintok', kho: { name: 'Z', group: 'xyz' } }).error && run('khoSave_', { token: 'admintok', kho: { name: 'Z2', group: 'online', kind: 'abc' } }).error, 'nhóm/loại lạ bị từ chối');
r = run('khoSave_', { token: 'admintok', kho: { id: TP, name: 'TP', leaders: ['leader1'], staff: ['staff1'] } }); ok(r.kho.group === 'online' && r.kho.kind === 'thanhpham', 'sửa kho không gửi nhóm → giữ nhóm cũ');
r = run('khoSave_', { token: 'admintok', kho: { id: TP, name: 'TP', leaders: ['leader1'], group: 'quay' } }); ok(r.kho.group === 'quay' && r.kho.kind === '', 'đổi sang Quầy → bỏ loại con'); run('khoSave_', { token: 'admintok', kho: { id: TP, name: 'TP', leaders: ['leader1'], staff: ['staff1'], group: 'online', kind: 'thanhpham' } });
const lst = ctx.readKho_(); ok(lst.find(k => k.id === Q).group === 'quay' && lst.find(k => k.id === NV).kind === 'nvl', 'readKho_ trả nhóm/loại');
// kho cũ (sheet chưa có 2 cột) đọc không lỗi
ok(vm.runInContext('_khoFromRow_(["K9","Cu","[]","[]",true,"","","admin"])', ctx).group === '', 'dòng kho cũ: nhóm rỗng');
// ưu tiên theo sản phẩm
const U = (tok, code, order) => run('khoUuTienSave_', { token: tok, maHang: code, order });
ok(U('', 'VT01', [TP]).code === 'AUTH', 'phải đăng nhập');
r = U('admintok', 'vt01', [TP, NV]); ok(r.ok && J(ctx.readKhoUuTien_()) === J({ VT01: [TP, NV] }), 'admin cài ưu tiên: mã chuẩn hoá in hoa');
r = U('admintok', 'VT01', [NV, TP]); ok(r.ok && J(ctx.readKhoUuTien_().VT01) === J([NV, TP]) && sheets['KhoUuTien'].rows.length === 2, 'cài lại = ghi đè, không thêm dòng');
ok(U('l1tok', 'VT02', [TP, NV]).code === 'FORBIDDEN', 'leader kho TP không cài được khi danh sách có kho người khác');
ok(U('l1tok', 'VT02', [TP, Q]).ok, 'leader của mọi kho trong danh sách thì được');
ok(U('s1tok', 'VT03', [TP]).code === 'FORBIDDEN' && U('otok', 'VT03', [TP]).code === 'FORBIDDEN', 'nhân viên/người ngoài không được');
ok(/khong ton tai/.test(U('admintok', 'VT04', ['K_xx']).error) && /Thieu ma/.test(U('admintok', '', [TP]).error), 'kho lạ / thiếu mã');
r = U('admintok', 'VT01', []); ok(r.ok && J(ctx.readKhoUuTien_().VT01) === '[]', 'order rỗng = xoá cài riêng');
console.log('ALL KHO GROUP TESTS PASSED');
