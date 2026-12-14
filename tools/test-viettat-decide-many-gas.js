#!/usr/bin/env node
// Test (2026-12-10): vietTatDecideMany_ — duyệt/từ chối HÀNG LOẠT đề xuất viết tắt. Chỉ admin; 1 đề xuất lỗi không đổ cả lô; gọi vietTatDecide_ cho từng cái.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8'), i = src.indexOf('function vietTatDecideMany_('); assert(i > 0);
let d = 0, k = src.indexOf('{', i); for (; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) break; }
const calls = [], ctx = { jsonOut_: (o) => ({ getContent: () => JSON.stringify(o), raw: o }), Array, String, JSON,
  vietTatDecide_: (x, c) => { calls.push(x); if (x.id === 'bad') return ctx.jsonOut_({ error: 'Đề xuất này đã được xử lý (approved).' }); if (x.id === 'boom') throw new Error('nổ'); return ctx.jsonOut_({ ok: true, id: x.id }); } };
vm.createContext(ctx); vm.runInContext(src.slice(i, k + 1), ctx);
const adm = { priv: true, name: 'Duyen' }, cs = { priv: false, name: 'Hoa' }, out = (r) => r.raw;
assert.strictEqual(out(ctx.vietTatDecideMany_({ ids: ['a'], decision: 'approve' }, cs)).code, 'FORBIDDEN'); assert.strictEqual(calls.length, 0, 'nhân viên không được duyệt');
assert(out(ctx.vietTatDecideMany_({ ids: [], decision: 'approve' }, adm)).error); assert(out(ctx.vietTatDecideMany_({ ids: ['a'], decision: 'x' }, adm)).error);
let r = out(ctx.vietTatDecideMany_({ ids: ['a', 'b', 'a', 'bad', 'boom'], decision: 'approve' }, adm));
assert(r.ok && r.done === 2 && r.ids.join() === 'a,b' && r.failed.length === 2 && r.failed[0].id === 'bad' && /đã được xử lý/.test(r.failed[0].error) && /nổ/.test(r.failed[1].error), 'trùng id tính 1, lỗi từng cái vào failed');
r = out(ctx.vietTatDecideMany_({ ids: ['z'], decision: 'reject', note: 'Sai giá' }, adm)); assert(r.status === 'rejected' && calls[calls.length - 1].note === 'Sai giá' && calls[calls.length - 1].decision === 'reject');
assert(out(ctx.vietTatDecideMany_({ ids: Array.from({ length: 101 }, (_, n) => 'x' + n), decision: 'approve' }, adm)).error, 'quá 100 → lỗi');
console.log('OK: duyệt hàng loạt đề xuất viết tắt (GAS) 8 ca');
