// Test xemViSaoQuayKTKhongVaoCRM bang du lieu that tu anh KT T11 (Duyen 2026-12-02). Chay: node tools/test-xem-quay-kt.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = process.env.GAS_SRC ? fs.readFileSync(process.env.GAS_SRC, 'utf8') : fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8');
const i0 = src.indexOf('function xemViSaoQuayKTKhongVaoCRM('), i1 = src.indexOf('function xemViSaoQuayT11()');
assert(i0 > 0 && i1 > i0, 'khong thay ham');
const logs = [];
const header = ['Kênh bán', 'Sale bán', 'SDT', 'Mã bộ đếm', 'Giá trị cọc'];
const sheetVals = [header,
  ['Quầy Hào Nam', 'Kim Thuy', '974534503', 'M47871', 1163400], ['HT3', 'thuydinh95', '974534503', 'M47871', 498600],
  ['Quầy Hào Nam', 'Nguyễn Huyền', '378771302', 'M47648', 4095000], ['CSKH UP CŨ', 'huyenmaii1990', '378771302', 'M47648', 1755000],
  ['Quầy Hào Nam', 'Lê Trà My', '966717787', 'M47480', 2310000], ['CSKH UP MỚI', 'trangbeCSKH1995', '966717787', 'M47480', 990000],
  ['Quầy Hào Nam', 'Tú Anh', '987190068', 'M47738', 10675000], ['HT3', 'huyenmaii1990', '987190068', 'M47738', 4575000]];
const codes = {}; // gom nhu _loadAcctCodeSet_
sheetVals.slice(1).forEach((r, k) => { const c = codes[r[3]] || (codes[r[3]] = { sheet: 'QUẦY T11', line: k + 2, rows: [] }); c.rows.push({ line: k + 2, kenh: r[0], sales: r[1], tong: r[4] }); });
const strip = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
const crmRows = [ // trang tinh cua hang: 974534503 co chia; 378771302 + 987190068 TRONG Thang (khong ngay); 966717787 khong co dong
  { row: 85, phones: ['974534503'], koDen: false, visitDates: ['2026-11-09'], sales: [{ name: 'thuydinh1995' }], saleRaw: 'thuydinh1995',
    orders: [{ excluded: false, ymd: '2026-11-09', credits: [{ amount: 498600 }] }] },
  { row: 107, phones: ['378771302'], koDen: false, visitDates: [], sales: [], saleRaw: 'Huyền', orders: [] },
  { row: 108, phones: ['987190068'], koDen: false, visitDates: [], sales: [], saleRaw: 'Huyền ', orders: [] }];
const ctx = { Logger: { log: m => logs.push(m) }, _stripVN_: strip,
  _loadAcctCodeSet_: () => ({ codes, err: '' }),
  SpreadsheetApp: { openById: () => ({ getSheets: () => [{ getName: () => 'QUẦY T11', getDataRange: () => ({ getValues: () => sheetVals }) }] }) },
  ACCT_SPLIT_SS_ID_: 'x', _storePhones_: v => String(v || '').match(/\d{9,10}/g) || [], buildStoreCaseReport_: () => ({ ok: true, rows: crmRows }) };
vm.createContext(ctx); vm.runInContext(src.slice(i0, i1), ctx);
// vi sheet gia khong co cot "so dien thoai" ten 'SDT' -> hh==='sdt' OK; header o hang 0 chua 'ma bo dem'
const r = vm.runInContext("xemViSaoQuayKTKhongVaoCRM('QUẦY T11','2026-11-01','2026-11-30')", ctx);
assert(r.ok, JSON.stringify(r));
const by = {}; r.items.forEach(x => by[x.phone] = x);
assert.strictEqual(by['974534503'], undefined, 'khach da khop khong duoc bao thieu');
assert.strictEqual(by['378771302'].why, 'THIEU_THANG');
assert.strictEqual(by['987190068'].why, 'THIEU_THANG');
assert.strictEqual(by['966717787'].why, 'KHONG_CO_TRONG_SHEET');
assert.strictEqual(by['966717787'].thieu, 990000);
assert.strictEqual(r.tong.thieu, 1755000 + 4575000 + 990000);
console.log('OK test-xem-quay-kt (4 khach that tu anh KT)');
