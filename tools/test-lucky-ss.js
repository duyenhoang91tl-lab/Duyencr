#!/usr/bin/env node
// Test: ma boc tham luu o FILE SHEET RIENG (LUCKY_SS_ID), cac sheet khac van o file CRM. Chay: node tools/test-lucky-ss.js -> "ALL LUCKY-SS TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', process.env.GAS_SRC || 'gas_v13.js'), 'utf8');
function mk() {
  const books = {}, opened = [];
  const sheetOf = () => { const sh = { rows: [], fmt: 0 }; sh.getLastRow = () => sh.rows.length; sh.appendRow = r => sh.rows.push(r.slice()); sh.getLastColumn = () => (sh.rows[0] || []).length;
    sh.getRange = (r, c, nr, nc) => ({ getValues: () => { const o = []; for (let i = 0; i < nr; i++) o.push(Array.from({ length: nc }, (_, j) => ((sh.rows[r - 1 + i] || [])[c - 1 + j]) ?? '')); return o; },
      setValues: vv => vv.forEach((row, i) => { while (sh.rows.length < r + i) sh.rows.push([]); row.forEach((v, j) => { sh.rows[r - 1 + i][c - 1 + j] = v; }); }), setNumberFormat() { sh.fmt++; }, setValue() {} }); return sh; };
  const book = id => books[id] = books[id] || { id, sheets: {}, getSheetByName(n) { return this.sheets[n] || null; }, insertSheet(n) { return this.sheets[n] = sheetOf(); } };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, Error, Logger: { log() {} } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: 'gas_v13.js' });
  ctx.SpreadsheetApp = { openById: id => { opened.push(id); return book(id); }, getActiveSpreadsheet: () => book('ACTIVE') };
  return { ctx, books, opened, book };
}
const e = mk(), run = c => vm.runInContext(c, e.ctx);
const LUCKY = run('LUCKY_SS_ID'), CRM = run('CRM_SS_ID');
ok(LUCKY === '1WSlVLzH_PKaNJBwif_Pe2xYyxFBiNyIkGAE7LBm5d-U' && LUCKY !== CRM, 'LUCKY_SS_ID dung file Duyen chi dinh, khac file CRM');
const a = run("getSheet_(SH_LUCKY_, LUCKY_HEADERS_)"); ok(e.books[LUCKY] && e.books[LUCKY].sheets['Mã bốc thăm'] === a && !(e.books[CRM] && e.books[CRM].sheets['Mã bốc thăm']), 'sheet "Ma boc tham" tao/doc o FILE RIENG, khong o file CRM');
ok(a.rows[0].join() === run('LUCKY_HEADERS_').join(), 'co dong tieu de dung');
const b = run("getSheet_(SH_LUCKY_DRAW_, LUCKY_DRAW_HEADERS_)"); ok(e.books[LUCKY].sheets['Lịch sử bốc thăm'] === b, 'sheet "Lich su boc tham" cung o file rieng');
const c = run("getSheet_('CareData', ['phone'])"); ok(e.books[CRM] && e.books[CRM].sheets['CareData'] === c && !e.books[LUCKY].sheets['CareData'], 'sheet khac (CareData) van o file CRM');
// luckyPublic doc dung file rieng, khong tao sheet moi
ok(/getLuckySS_\(\)\.getSheetByName\(SH_LUCKY_\)/.test(SRC) && !/getCrmSS_\(\)\.getSheetByName\(SH_LUCKY_\)/.test(SRC), 'luckyPublic doc tu file rieng (khong con doc file CRM)');
// Chuyen du lieu cu
{ const f = mk(), r = c => vm.runInContext(c, f.ctx); const crm = f.book(r('CRM_SS_ID')); const old = crm.insertSheet('Mã bốc thăm'); const H = r('LUCKY_HEADERS_'); old.rows.push(H.slice()); old.rows.push(['T12-AAAAAA', '0911111111'].concat(Array(H.length - 2).fill('x'))); old.rows.push(['T12-BBBBBB', '0922222222'].concat(Array(H.length - 2).fill('y')));
  const o1 = JSON.parse(JSON.stringify(r('luckyChuyenSangSheetMoi()'))); const dst = f.book(r('LUCKY_SS_ID')).sheets['Mã bốc thăm'];
  ok(o1['Mã bốc thăm'] === 'da chep 2 dong' && dst.rows.length === 3 && dst.rows[1][0] === 'T12-AAAAAA' && old.rows.length === 3, 'chuyen: chep 2 dong sang file moi, giu nguyen ban cu');
  const o2 = JSON.parse(JSON.stringify(r('luckyChuyenSangSheetMoi()'))); ok(/bo qua/.test(o2['Mã bốc thăm']) && dst.rows.length === 3, 'chay lai: bo qua khi sheet moi da co du lieu (khong nhan doi)');
  const g = mk(), q = c => vm.runInContext(c, g.ctx); ok(JSON.stringify(q('luckyChuyenSangSheetMoi()')['Mã bốc thăm']) === '"khong co du lieu cu"', 'khong co du lieu cu → bao khong co'); }
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } console.log('ALL LUCKY-SS TESTS PASSED');
