#!/usr/bin/env node
// Test (2026-12-09): approveMessageTemplates_ — duyệt/từ chối HÀNG LOẠT mẫu tin (GAS). Chỉ admin/quản lý; id không có → missing, không đổ cả lô.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8');
const i = src.indexOf('function approveMessageTemplates_('); assert(i > 0, 'thiếu hàm');
let d = 0, j = src.indexOf('{', i), k = j; for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) break; }
const code = src.slice(i, k + 1);
const rows = [['t1', 'a', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'pending', '', '', ''], ['t2', 'b', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'pending', '', '', ''], ['t3', 'c', 'x', 'x', 'x', 'x', 'x', 'x', 'x', 'approved', 'Lan', '', '']];
const cleared = [], sheet = { getDataRange: () => ({ getValues: () => [['id'], ...rows.map((r) => r.slice())] }), getRange: (r, c, n, w) => ({ setValues: (v) => { for (let q = 0; q < w; q++) rows[r - 2][c - 1 + q] = v[0][q]; } }) };
const ctx = { jsonOut_: (o) => o, getSheet_: () => sheet, SH_MSG_TPL: 'T', MSG_TPL_HEADERS: [], _tplNotifClear_: (id) => cleared.push(id), Array, String, Date };
vm.createContext(ctx); vm.runInContext(code, ctx);
const adm = { priv: true, name: 'Duyen' }, cs = { priv: false, name: 'Hoa' };
assert.strictEqual(ctx.approveMessageTemplates_(['t1'], 'approve', '', cs).code, 'FORBIDDEN');
assert.strictEqual(rows[0][9], 'pending', 'nhân viên không được duyệt');
assert(ctx.approveMessageTemplates_([], 'approve', '', adm).error, 'rỗng → lỗi');
assert(ctx.approveMessageTemplates_(['t1'], 'xoa', '', adm).error, 'decision sai → lỗi');
let r = ctx.approveMessageTemplates_(['t1', 't2', 't1', 'zzz'], 'approve', '', adm);
assert(r.ok && r.done === 2 && r.missing.length === 1 && r.missing[0] === 'zzz', 'duyệt 2, trùng id chỉ tính 1, id lạ vào missing');
assert.strictEqual(rows[0][9], 'approved'); assert.strictEqual(rows[0][10], 'Duyen'); assert.strictEqual(rows[1][9], 'approved');
assert.deepStrictEqual(cleared.sort(), ['t1', 't2'], 'xoá thông báo chờ duyệt của từng mẫu đã xử lý');
r = ctx.approveMessageTemplates_(['t3'], 'reject', 'Sai giá', adm); assert(r.ok && rows[2][9] === 'rejected' && rows[2][12] === 'Sai giá', 'từ chối kèm lý do');
r = ctx.approveMessageTemplates_(Array.from({ length: 301 }, (_, n) => 'a' + n), 'approve', '', adm); assert(r.error, 'quá 300 → lỗi');
console.log('OK: duyệt hàng loạt mẫu (GAS) 9 ca');
