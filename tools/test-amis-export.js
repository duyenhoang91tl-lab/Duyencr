// Test LOI xuat hoa don AMIS (js/106-amis-core.js). Chay: node tools/test-amis-export.js
// Du lieu GIA LAP (khong dung SDT/khach that). Co "mutation": pha 7 cho trong ma nguon, test PHAI do.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const SRC = fs.readFileSync(__dirname + '/../js/106-amis-core.js', 'utf8');
const CAT = JSON.parse(fs.readFileSync(__dirname + '/../data/amis-catalog.json', 'utf8'));
function load(src){ const ctx = {}; vm.createContext(ctx); vm.runInContext(src, ctx); return ctx; }
const J = x => JSON.parse(JSON.stringify(x));
const T = (y, m, d) => new Date(y, m - 1, d, 10, 0, 0).getTime();

function suite(ctx){
  assert.strictEqual(ctx.AMIS_HEADERS.length, 39);
  assert.strictEqual(ctx.amisSerial_(T(2026, 12, 3)), 46359);                  // dong mau cua ke toan: 46359 = 03/12/2026
  assert.strictEqual(ctx.amisSerial_(T(2026, 12, 4)), 46360);
  assert.strictEqual(ctx.amisSerial_(new Date(2026, 11, 3, 23, 59).getTime()), 46359);   // 23:59 van la cung ngay
  assert.strictEqual(ctx.amisMtk_('Facebook', CAT), 'ONLINE'); assert.strictEqual(ctx.amisMtk_('Quầy Hào Nam', CAT), 'QUAY');
  assert.strictEqual(ctx.amisMtk_('zalo oa', CAT), 'ZALO'); assert.strictEqual(ctx.amisMtk_('TikTok', CAT), 'ONLINE');
  assert.strictEqual(ctx.amisKho_('Kho Quầy', 'ONLINE', ctx.amisCfg_(), CAT), 'KH.QUAY');   // khop theo ten kho trong danh muc
  assert.strictEqual(ctx.amisKho_('', 'ONLINE', ctx.amisCfg_(), CAT), 'KH.TP');
  assert.deepStrictEqual(J(ctx.amisSplit_(100, [1, 1, 1])), [34, 33, 33]);     // tong luon dung, du don vao dong lon nhat (dau tien)
  assert.strictEqual(ctx.amisSplit_(1000003, [5950000, 95000, 5250000]).reduce((a, b) => a + b, 0), 1000003);

  // don quay: 2 dong, giam gia don 60.000 chia theo tien hang; da CK du
  const codeA = CAT.items[1].code, codeB = CAT.items[3].code;   // ma co day du TK trong danh muc that
  const quay = { orderId: 'CRM261204-0001', status: 'Đã xác nhận', createdAt: T(2026, 12, 4), source: 'Quầy Hào Nam', warehouse: 'Kho Quầy', saleName: 'Sale A',
    custName: 'c Mai', phone: '0900000001', total: 940000, shipFee: 0, surcharge: 0, tax: 0, paid: 940000,
    items: [{ code: codeA, name: 'x', qty: 1, price: 600000, discount: 0 }, { code: codeB, name: 'y', qty: 2, price: 200000, discount: 0 }] };
  let r = ctx.amisBuildRows_([quay], { nvMap: { 'Sale A': 'NV-07' } }, CAT);
  assert.strictEqual(r.rows.length, 2); assert.ok(r.rows.every(x => x.length === 39));
  assert.strictEqual(r.rows[0][8], 'CRM261204-0001'); assert.strictEqual(r.rows[0][10], '0900000001'); assert.strictEqual(r.rows[0][17], 'NV-07');
  assert.strictEqual(r.rows[0][13], 'Khách mua hàng tại quầy'); assert.strictEqual(r.rows[0][19], 'QUAY'); assert.strictEqual(r.rows[0][34], 'KH.QUAY');
  assert.strictEqual(r.rows[0][18], 'TT CK'); assert.strictEqual(r.rows[0][14], 'Bán cho người tiêu dùng - c Mai - 0900000001');
  const sumNet = r.rows.reduce((a, x) => a + x[28] - x[30], 0); assert.strictEqual(sumNet, 940000);      // tong (thanh tien - CK) = tien khach tra
  assert.strictEqual(r.rows.reduce((a, x) => a + x[30], 0), 60000);
  assert.ok(Math.abs(r.rows[0][29] - r.rows[0][30] * 100 / r.rows[0][28]) < 1e-9);                       // ty le CK = CK/thanh tien
  assert.strictEqual(r.warnings.length, 0);

  // diem tich luy: total da bi tru 100.000 sau khi chuan hoa -> van khop tong khach tra
  const diem = Object.assign({}, quay, { orderId: 'CRM261204-0002', total: 840000, paid: 0, pointsDiscount: 100000 });
  r = ctx.amisBuildRows_([diem], { nvMap: { 'Sale A': 'NV-07' } }, CAT);
  assert.strictEqual(r.rows.reduce((a, x) => a + x[28] - x[30], 0), 840000); assert.strictEqual(r.rows[0][18], 'COD');

  // don online co ship: them dong CPVC sau mat hang; dia chi ghep; kho online
  const onl = { orderId: 'CRM261204-0003', status: 'Đang giao', createdAt: T(2026, 12, 4), source: 'Facebook', warehouse: '', saleName: '',
    custName: 'Lan', phone: '0900000002', address: '1 Pho A', ward: 'P1', district: 'Q2', province: 'HN', total: 530000, shipFee: 30000, surcharge: 0, tax: 0, paid: 0,
    items: [{ code: codeA, name: 'x', qty: 1, price: 500000, discount: 0 }] };
  r = ctx.amisBuildRows_([onl], {}, CAT);
  assert.strictEqual(r.rows.length, 2); assert.strictEqual(r.rows[1][21], 'CPVC'); assert.strictEqual(r.rows[1][28], 30000);
  assert.strictEqual(r.rows[0][13], '1 Pho A, P1, Q2, HN'); assert.strictEqual(r.rows[0][19], 'ONLINE'); assert.strictEqual(r.rows[0][34], 'KH.TP');
  assert.strictEqual(r.rows.reduce((a, x) => a + x[28] - x[30], 0), 530000);

  // don online vua co ship vua co giam gia don: tong (thanh tien - CK) + ship phai = tong khach tra
  const onl2 = Object.assign({}, onl, { orderId: 'CRM261204-0004', total: 480000, shipFee: 30000 });   // 500.000 - 50.000 giam + 30.000 ship
  r = ctx.amisBuildRows_([onl2], {}, CAT);
  assert.strictEqual(r.rows[0][30], 50000); assert.strictEqual(r.rows.reduce((a, x) => a + x[28] - x[30], 0), 480000);

  // bo qua Huy/Hoan; ma la; ma thieu TK; phu thu khong co ma; thieu SDT
  const huy = Object.assign({}, quay, { orderId: 'H1', status: 'Hủy' });
  const la = { orderId: 'L1', status: 'Mới', createdAt: T(2026, 12, 4), source: 'Zalo', custName: 'B', phone: '', total: 110000, shipFee: 0, surcharge: 10000, tax: 0, paid: 0,
    items: [{ code: 'MA-LA-XYZ', name: 'la', qty: 1, price: 100000, discount: 0 }, { code: 'VTNDMC-DT-LT', name: 'thieu tk', qty: 1, price: 0, discount: 0 }, { code: '', name: 'khong ma', qty: 1, price: 0, discount: 0 }] };
  r = ctx.amisBuildRows_([huy, la], {}, CAT);
  assert.deepStrictEqual(J(r.skipped.map(x => x.orderId)), ['H1']); assert.strictEqual(r.vouchers, 1);
  const codes = r.warnings.map(w => w.code).sort();
  ['NOT_IN_CATALOG', 'NO_TK_DT', 'NO_TK_GV', 'NO_CODE', 'NO_EXTRA_CODE', 'NO_PHONE'].forEach(c => assert.ok(codes.includes(c), 'thieu canh bao ' + c));
  assert.strictEqual(r.rows.length, 3);   // phu thu khong co ma -> khong bia dong

  // so chung tu tu tang
  r = ctx.amisBuildRows_([quay, onl], { voucherMode: 'seq', voucherPrefix: 'M', voucherStart: 49810 }, CAT);
  assert.deepStrictEqual(J([...new Set(r.rows.map(x => x[8]))]), ['M49811', 'M49812']);
  assert.ok(r.rows.every(x => x[8] === x[9]));   // "So phieu xuat" = so chung tu nhu mau
}
suite(load(SRC));
console.log('✓ lõi mặc định đúng');

// ---- mutation: pha tung cho, test PHAI do ----
const MUT = [
  ['serial lech 1 ngay', '/ 86400000)', '/ 86400000) + 1'],
  ['CK cap don khong chia', 'var od = amisOrderDisc_(o)', 'var od = 0'],
  ['bo dong cuoc van chuyen', "extra(cfg.shipCode, 'Cước vận chuyển', Number(o.shipFee) || 0);", ''],
  ['tru thieu tien ship khi tinh CK don', '(Number(o.shipFee) || 0) - (Number(o.surcharge) || 0)', '(Number(o.surcharge) || 0)'],
  ['quay khong ghi dia chi quay', "'Khách mua hàng tại quầy'", "''"],
  ['khong canh bao ma la', "else if (!cat) warn(o, 'NOT_IN_CATALOG'", "else if (false) warn(o, 'NOT_IN_CATALOG'"],
  ['khong bo qua don huy', 'if (skipSet[amisFold_(o.status)])', 'if (false)'],
];
let killed = 0;
MUT.forEach(([name, from, to]) => {
  assert.ok(SRC.includes(from), 'mutation khong tim thay doan: ' + name);
  let died = false; try { suite(load(SRC.replace(from, to))); } catch (e) { died = true; }
  console.log((died ? '✓ bắt được: ' : '✗ SÓT: ') + name); if (died) killed++;
});
assert.strictEqual(killed, MUT.length, 'co mutation khong bi test bat');
console.log('✓ ' + killed + '/' + MUT.length + ' mutation bị bắt');
