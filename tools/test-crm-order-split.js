#!/usr/bin/env node
// Test B6 (27/11): CHIA ĐƠN THEO SẢN PHẨM — chuẩn hoá tỷ lệ (_crmShareNorm_), tính doanh thu theo sale (crmOrderSaleShares_), lưu qua crmOrderSave. SERVER THẬT trên sheet giả.
// Chạy: node tools/test-crm-order-split.js -> "ALL CRM ORDER SPLIT TESTS PASSED"
const { makeServer } = require('./kenh-test-world');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const users = [{ username: 'sep', name: 'Sếp', role: 'admin' }];
const sv = makeServer(users); sv.S.user = users[0];
const C = sv.ctx;
const save = (ref, order) => JSON.parse(C.crmOrderDoPost_('crmOrderSave', { token: 't', refKey: ref, order: Object.assign({ phone: '0943028399', custName: 'Lan', saleName: 'Hoa, Nam' }, order) }).getContent());
const it = (price, sales, extra) => Object.assign({ code: 'X' + price, name: 'SP ' + price, qty: 1, price, sales }, extra || {});
const sumRev = r => r.bySale.reduce((a, x) => a + x.revenue, 0);
const by = (r, n) => (r.bySale.filter(x => x.name === n)[0] || {}).revenue;
// 1) mặc định: không có sales → lưu không kèm sales; chia ĐỀU theo saleName của đơn
let r = save('s1', { items: [it(2250000)] });
ok(r.ok && r.order.items[0].sales === undefined, 'không nhập chia đơn: dòng KHÔNG lưu sales (mặc định)');
ok(by(r.saleShares, 'Hoa') === 1125000 && by(r.saleShares, 'Nam') === 1125000, 'mặc định chia đều 2 sale (Hoa, Nam): 50/50');
r = save('s2', { saleName: 'An, Bình, Cường', items: [it(1000000)] });
const e3 = r.saleShares.lines[0].shares;
ok(e3.map(x => x.pct).join() === '33.33,33.33,33.34' && sumRev(r.saleShares) === 1000000 && r.saleShares.total === 1000000, '3 sale: 33,33/33,33/33,34 và doanh thu cộng lại KHÍT 1.000.000 (phần dư dồn cho người cuối)');
// 2) nhập tỷ lệ 30/70
r = save('s3', { items: [it(2250000, [{ name: 'Hoa', pct: 30 }, { name: 'Nam', pct: 70 }])] });
ok(r.ok && JSON.stringify(r.order.items[0].sales) === '[{"name":"Hoa","pct":30},{"name":"Nam","pct":70}]' && by(r.saleShares, 'Hoa') === 675000 && by(r.saleShares, 'Nam') === 1575000, 'Hoa 30% / Nam 70%: lưu đúng, doanh thu 675.000 / 1.575.000');
// 3) mỗi sản phẩm một kiểu chia (SP1 2 sale, SP2 chỉ 1 sale) — đúng ví dụ Duyên
r = save('s4', { items: [it(2000000, [{ name: 'Hoa' }, { name: 'Nam' }]), it(500000, [{ name: 'Hoa' }])] });
ok(r.ok && JSON.stringify(r.order.items[0].sales) === '[{"name":"Hoa","pct":50},{"name":"Nam","pct":50}]' && JSON.stringify(r.order.items[1].sales) === '[{"name":"Hoa","pct":100}]', 'SP1 để trống % → 50/50; SP2 chỉ 1 sale → 100%');
ok(by(r.saleShares, 'Hoa') === 1500000 && by(r.saleShares, 'Nam') === 1000000 && sumRev(r.saleShares) === 2500000, 'doanh thu: Hoa 1.500.000 (1.000.000 + 500.000), Nam 1.000.000');
// 4) giảm giá dòng + giảm giá đơn: doanh thu chia là sau giảm, trước thuế/ship
r = save('s5', { discType: 'amt', discValue: 100000, shipFee: 30000, items: [it(1000000, [{ name: 'Hoa', pct: 100 }], { discType: 'amt', discValue: 200000, taxPct: 8 }), it(1000000, [{ name: 'Nam', pct: 100 }])] });
// afterItems = 800000 + 1000000 = 1.800.000; giảm đơn 100.000 chia theo tỷ lệ → Hoa 800000-44444=755556, Nam 1000000-55556=944444
ok(r.ok && by(r.saleShares, 'Hoa') === 755556 && by(r.saleShares, 'Nam') === 944444 && sumRev(r.saleShares) === 1700000, 'giảm giá dòng + giảm giá đơn chia theo tỷ lệ dòng, KHÔNG tính thuế/ship (tổng 1.700.000)');
// 5) kiểm tra đầu vào
const bad = (n, sales, re) => { const x = save('b' + n, { items: [it(1000000, sales)] }); ok(x.ok === false && re.test(x.error), 'từ chối: ' + n + ' → ' + x.error); };
bad('tổng ≠ 100', [{ name: 'A', pct: 30 }, { name: 'B', pct: 60 }], /cong lai la 90%, phai bang 100%/);
bad('chỉ điền một phần', [{ name: 'A', pct: 30 }, { name: 'B' }], /TAT CA sale hoac de trong het/);
bad('trùng tên (không phân biệt hoa/thường, khoảng trắng)', [{ name: 'Bình An' }, { name: ' BÌNH  an ' }], /bi trung/);
bad('thiếu tên', [{ name: '', pct: 50 }, { name: 'B', pct: 50 }], /thieu ten sale/);
bad('tỷ lệ âm', [{ name: 'A', pct: -10 }, { name: 'B', pct: 110 }], /khong hop le/);
bad('tỷ lệ chữ', [{ name: 'A', pct: 'abc' }, { name: 'B', pct: 50 }], /khong hop le/);
bad('quá 100', [{ name: 'A', pct: 101 }], /khong hop le/);
bad('quá nhiều sale', Array.from({ length: 11 }, (_, i) => ({ name: 'S' + i })), /toi da 10 sale/);
// 6) sai số nhỏ (99,97) được chấp nhận và chỉnh về đúng 100
r = save('s6', { items: [it(1000000, [{ name: 'A', pct: 33.33 }, { name: 'B', pct: 33.33 }, { name: 'C', pct: 33.31 }])] });
ok(r.ok && r.order.items[0].sales.reduce((a, x) => a + x.pct, 0).toFixed(2) === '100.00', 'tổng 99,97 (sai số làm tròn) được chấp nhận, dòng cuối chỉnh để đủ 100');
// 7) đơn cũ (items chuỗi JSON, không có sales) vẫn tính; JSON hỏng không vỡ
ok(by(C.crmOrderSaleShares_({ saleName: 'Hoa', items: JSON.stringify([{ amount: 500000 }]) }), 'Hoa') === 500000, 'đơn cũ không có sales: tính theo saleName');
ok(C.crmOrderSaleShares_({ saleName: 'Hoa', items: '{hỏng' }).total === 0, 'items JSON hỏng: không vỡ');
ok(by(C.crmOrderSaleShares_({ saleName: '', createdBy: 'ld1', items: [{ amount: 100 }] }), 'ld1') === 100, 'đơn không có sale: gán cho người tạo');
// 8) phần dư làm tròn luôn khớp tổng (nhiều dòng lẻ)
const odd = C.crmOrderSaleShares_({ saleName: 'A, B, C', orderDiscount: 1, items: [{ amount: 100001 }, { amount: 7 }, { amount: 333 }] });
ok(sumRev(odd) === odd.total && odd.total === 100001 + 7 + 333 - 1, 'dòng lẻ + giảm giá đơn lẻ: tổng doanh thu chia KHÍT tổng thật (' + odd.total + ')');
console.log('\nALL CRM ORDER SPLIT TESTS PASSED');
