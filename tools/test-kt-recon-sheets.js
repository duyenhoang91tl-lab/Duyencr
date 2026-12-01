// Test dung sheet Excel doi soat (js/103-kt-recon-sheets.js): so lieu + cong thuc dung o. Chay: node tools/test-kt-recon-sheets.js
// Dung XLSX that (neu co node_modules/xlsx hoac global) de TINH LAI cong thuc bang LibreOffice thi qua nang -> day kiem tra cong thuc bang cach tu danh gia SUM/ROUND/B-C don gian.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const R = f => fs.readFileSync(__dirname + '/../js/' + f, 'utf8');
function build(sheetsSrc){
  const ctx = {}; vm.createContext(ctx); vm.runInContext(R('102-kt-recon-core.js'), ctx); vm.runInContext(sheetsSrc, ctx); return ctx;
}
function fixtures(ctx){
  const H = ['Thẻ', null, null, null, null, null, null, null, 'Ghi chú nội bộ', 'Nguồn đơn', 'Giá trị đơn hàng sau giảm giá', null, null, null, null, null, null, 'Tên sale ', 'TỔNG '];
  const L = (the, note, val, ex) => [the, null, null, null, null, null, null, null, note, 'FB', val, null, null, null, null, null, null].concat(ex || []);
  const kt = ctx.ktParseWorkbook_([{ name: 'Trang_tính1', rows: [[null], H, L('a1', '1T10/2026', 1000000, ['a1', 1000000]), L('b2', '3T10/2026', 2000000, ['b2', 2500000]), L('a1', '5T10/2026', 700000), L('a1', '', 50000)] },
    { name: 'đơn huỷ', rows: [['Sale', 'bán', null, null, null, null, 'Mã bộ đếm', 'Kênh bán', 'DTHU HUỶ'], ['a1', null, null, null, null, null, '9T09', 'Z', 100000]] }]);
  const crm = [{ ghiChu: '1T10/2026', giaTriSauGiam: 1000000, theSale: 'a1' }, { ghiChu: '3T10/2026', giaTriSauGiam: 1500000, theSale: 'b2' }, { ghiChu: '7T10/2026', giaTriSauGiam: 400000, theSale: 'a1' }, { ghiChu: '8T10/2026', giaTriSauGiam: 700000, theSale: 'a1' }];
  return { kt, res: ctx.ktReconcile_(kt, crm, [{ name: 'a1', giaTri: 1400000 }]) };
}
// danh gia cong thuc don gian: SUM(X1:X9), ROUND(A2-B2,2), B5-C5
function evalF(f, rows){
  const cell = ref => { const m = /^([A-Z]+)(\d+)$/.exec(ref); let c = 0; for (const ch of m[1]) c = c * 26 + ch.charCodeAt(0) - 64; const v = (rows[+m[2] - 1] || [])[c - 1]; return Number((v && typeof v === 'object') ? v.v : v) || 0; };
  let e = f.replace(/SUM\(([A-Z]+)(\d+):([A-Z]+)(\d+)\)/g, (_, c1, r1, c2, r2) => { let s = 0; for (let r = +r1; r <= +r2; r++) s += cell(c1 + r); return String(s); });
  e = e.replace(/ROUND\((.+),2\)/, '($1)').replace(/[A-Z]+\d+/g, m => String(cell(m)));
  return Function('return (' + e + ')')();
}
function suite(src){
  const ctx = build(src), { kt, res } = fixtures(ctx), items = ctx.ktBuildSheets_(res, kt, { at: 'x', fileName: 'f.xlsx', dateFrom: '2026-10-01', dateTo: '2026-10-31' });
  const names = items.map(i => i.name);
  ['Tổng quan', 'Theo Sale', 'CRM thiếu', 'KT thiếu', 'Lệch giá trị', 'Lệch sale', 'Gợi ý ghép mã', 'KT bỏ sót so Pos gốc', 'Không có mã', 'KT đơn huỷ', 'Từng mã'].forEach(n => assert.ok(names.includes(n), 'thieu sheet ' + n));
  assert.ok(items.every(i => i.name.length <= 31), 'ten sheet <= 31 ky tu');
  // moi cong thuc phai tinh ra DUNG gia tri da ghi kem (v)
  let nf = 0;
  items.forEach(it => it.rows.forEach(row => row.forEach(c => { if (c && typeof c === 'object' && c.f){ nf++; const got = evalF(c.f, it.rows); assert.ok(Math.abs(got - c.v) < 0.01, it.name + ': ' + c.f + ' -> ' + got + ' != ' + c.v); } })));
  assert.ok(nf >= 10, 'phai co nhieu cong thuc, co ' + nf);
  const by = n => items.find(i => i.name === n).rows;
  // CRM thieu: 5T10 (700000) + dong tong
  assert.strictEqual(by('CRM thiếu')[1][0], '5T10'); assert.strictEqual(by('CRM thiếu')[1][3], 700000);
  assert.strictEqual(by('KT thiếu')[1][0], '7T10');
  const gy = by('Gợi ý ghép mã'); assert.strictEqual(gy[3][0], '5T10'); assert.strictEqual(gy[4][4].f, 'SUM(E4:E4)');   // tong cua sheet co 2 dong tieu de dau
  const lg = by('Lệch giá trị')[1]; assert.strictEqual(lg[0], '3T10'); assert.strictEqual(lg[5].v, 500000);
  assert.strictEqual(by('Không có mã')[3][3], 50000);   // 2 dong tieu de + header + 1 dong
  assert.strictEqual(by('KT đơn huỷ')[1][3], 100000);
  const ov = by('Tổng quan').map(r => r.join('|')).join('\n'); assert.ok(/CRM THIẾU/.test(ov) && /KẾ TOÁN THIẾU/.test(ov));
  return true;
}
const SRC = R('103-kt-recon-sheets.js');
suite(SRC); console.log('✅ test-kt-recon-sheets: đạt');
const muts = [
  ['cong thuc chenh dao dau', s => s.replace("f: 'ROUND(D' + r + '-E' + r + ',2)'", "f: 'ROUND(E' + r + '-D' + r + ',2)'")],
  ['tong sheet Goi y tinh sai dong dau', s => s.replace("[4], 3, '(không có gợi ý)'", "[4], 1, '(không có gợi ý)'")],
  ['dao CRM thieu va KT thieu', s => s.replace('res.chiKT.map', 'res.chiCRM.map')],
  ['quen sheet don huy', s => s.replace("name: 'KT đơn huỷ'", "name: 'KT huy'")],
];
let bad = 0;
muts.forEach(([n, f]) => { const m = f(SRC); if (m === SRC){ console.log('❌ mutation không áp dụng:', n); bad++; return; } let c = false; try { suite(m); } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);
