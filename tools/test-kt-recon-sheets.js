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
  const crm = [{ ghiChu: '1T10/2026', giaTriSauGiam: 1000000, theSale: 'a1' }, { ghiChu: '3T10/2026', giaTriSauGiam: 1500000, theSale: 'b2' }, { ghiChu: '7T10/2026', giaTriSauGiam: 400000, theSale: 'a1' }, { ghiChu: '8T10/2026', giaTriSauGiam: 700000, theSale: 'a1' }, { ghiChu: '1059T09/2026', giaTriSauGiam: 300000, theSale: 'a1' }];   // 1059T09 = don THANG 9 khi doi soat T10 -> ngoai ky, KHONG tinh KT thieu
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
  ['Tổng quan', 'Theo Sale', 'KT thiếu', 'Lệch giá trị', 'Lệch sale', 'Gợi ý ghép mã', 'KT bỏ sót so Pos gốc', 'Không có mã', 'KT đơn huỷ', 'Từng mã'].forEach(n => assert.ok(names.includes(n), 'thieu sheet ' + n));
  assert.ok(items.every(i => i.name.length <= 31), 'ten sheet <= 31 ky tu');
  // moi cong thuc phai tinh ra DUNG gia tri da ghi kem (v)
  let nf = 0;
  items.forEach(it => it.rows.forEach(row => row.forEach(c => { if (c && typeof c === 'object' && c.f){ nf++; const got = evalF(c.f, it.rows); assert.ok(Math.abs(got - c.v) < 0.01, it.name + ': ' + c.f + ' -> ' + got + ' != ' + c.v); } })));
  assert.ok(nf >= 10, 'phai co nhieu cong thuc, co ' + nf);
  const by = n => items.find(i => i.name === n).rows;
  // Don KT CO THEM ma CRM khong co (5T10 = 700000, sale a1) tu coi la DUNG: khong con sheet 'CRM thieu', tach rieng theo sale, chenh duoc bo di phan nay
  assert.ok(!names.includes('CRM thiếu'), 'khong con sheet CRM thieu');
  const ts = by('Theo Sale'), th = ts.find(r => r[0] === 'Sale'), ra = ts.find(r => r[0] === 'a1');
  assert.ok(th && /KT có thêm/.test(th[9]) && /mã tháng khác/.test(th[10]) && /sau khi bỏ KT có thêm/.test(th[11]), 'Theo Sale co 3 cot moi (KT co them / CRM thang khac / chenh sau khi bo)');
  assert.strictEqual(ra[9], 700000, 'a1: KT co them = 700000 (don 5T10)');
  assert.strictEqual(ra[10], 300000, 'a1: CRM don ma thang khac (1059T09) = 300000');
  assert.ok(Math.abs(ra[11].v - (ra[5].v - 700000 + 300000)) < 0.01 && /^ROUND\(F\d+-J\d+\+K\d+,2\)$/.test(ra[11].f), 'a1: chenh sau khi bo = chenh KT tinh lai - KT co them + CRM thang khac (cong thuc F-J+K)');
  assert.strictEqual(res.cnt.ngoaiKy, 1); assert.strictEqual(res.cnt.chiCRM, 2, 'KT thieu chi gom 7T10 + 8T10 (1059T09 la thang khac)');
  assert.ok(!by('KT thiếu').some(r => r[0] === '1059T09/2026') && by('KT thiếu').some(r => r[0] === '7T10/2026'), 'sheet KT thieu KHONG lan don thang khac');
  assert.ok(by('Từng mã').some(r => r[0] === '1059T09/2026' && /Ngoài kỳ/.test(String(r[1]))), 'Tung ma ghi nhan Ngoai ky cho 1059T09');
  const adjRow = by('Tổng quan').find(r => /sau khi bỏ phần KT có thêm/.test(String(r[0])));
  assert.ok(adjRow && Math.abs(adjRow[3] - res.tot.diffAdj) < 0.01 && Math.abs(res.tot.diffAdj - (res.tot.diff - res.tot.ktExtraValue + res.tot.crmOtherMonthValue)) < 0.01 && res.tot.ktExtraValue === 700000 && res.tot.crmOtherMonthValue === 300000, 'Tong quan: chenh sau khi bo KT co them = diff - ktExtraValue (700000)');
  assert.strictEqual(by('KT thiếu')[1][0], '7T10/2026');
  const gy = by('Gợi ý ghép mã'); assert.strictEqual(gy[3][0], '5T10/2026'); assert.strictEqual(gy[4][4].f, 'SUM(E4:E4)');   // tong cua sheet co 2 dong tieu de dau
  const lg = by('Lệch giá trị')[1]; assert.strictEqual(lg[0], '3T10/2026'); assert.strictEqual(lg[5].v, 500000);
  assert.strictEqual(by('Không có mã')[3][3], 50000);   // 2 dong tieu de + header + 1 dong
  assert.strictEqual(by('KT đơn huỷ')[1][3], 100000);
  const ov = by('Tổng quan').map(r => r.join('|')).join('\n'); assert.ok(/CÓ THÊM/.test(ov) && !/CRM THIẾU/.test(ov) && /KẾ TOÁN THIẾU/.test(ov) && /THÁNG KHÁC/.test(ov) && /đang đối soát tháng 10/.test(ov));
  return true;
}
const SRC = R('103-kt-recon-sheets.js');
suite(SRC); console.log('✅ test-kt-recon-sheets: đạt');
const muts = [
  ['cong thuc chenh dao dau', s => s.replace("f: 'ROUND(D' + r + '-E' + r + ',2)'", "f: 'ROUND(E' + r + '-D' + r + ',2)'")],
  ['tong sheet Goi y tinh sai dong dau', s => s.replace("[4], 3, '(không có gợi ý)'", "[4], 1, '(không có gợi ý)'")],
  ['quen tach KT co them theo sale (cot J = 0)', s => s.replace('x.ktExtra || 0,', '0,')],
  ['chenh Tong quan khong bo phan KT co them', s => s.replace('R(t.diffAdj)]', 'R(t.diff)]')],
  ['cong thuc chenh sau khi bo dung cot sai', s => s.replace("'-J' + r + '+K' + r", "'-I' + r + '+K' + r")],
  ['cong thuc chenh sau khi bo quen cong CRM thang khac', s => s.replace("'-J' + r + '+K' + r + ',2)'", "'-J' + r + ',2)'")],
  ['don thang khac van vao sheet KT thieu', s => s.replace('res.chiCRM.map', 'res.chiCRM.concat(res.ngoaiKy || []).map')],
  ['quen sheet don huy', s => s.replace("name: 'KT đơn huỷ'", "name: 'KT huy'")],
];
let bad = 0;
muts.forEach(([n, f]) => { const m = f(SRC); if (m === SRC){ console.log('❌ mutation không áp dụng:', n); bad++; return; } let c = false; try { suite(m); } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);
