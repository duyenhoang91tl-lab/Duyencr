#!/usr/bin/env node
// Test B2: posOrderToRow_ (gas_v13.js) — doi 1 don POS (JSON API) thanh 1 dong sheet 'pos' A:S. Chay: node tools/test-pos-order-row.js -> "ALL POS-ORDER-ROW TESTS PASSED".
// Du lieu mo phong DUNG CAU TRUC 3 don mau that Duyen gui 14/12/2026 (M49578 co giam gia + ship, M49577 free ship, M50905 co combo) nhung ten/tag la gia lap.
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  → ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));
const root = path.join(__dirname, '..');
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, Logger: { log() {} } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const call = (fn, ...a) => { ctx.__args = a; return vm.runInContext(fn + '.apply(null, __args)', ctx); };
const R = (o, opts) => JSON.parse(JSON.stringify(call('posOrderToRow_', o, opts)));

const M49578 = { id: 'M49578', system_id: 49578, inserted_at: '2026-12-01T09:51:56.998423', status: 3, order_currency: 'VND', order_sources_name: 'Tiktok', note: 'NG8T12/2026',
  bill_full_name: 'Do Thi A', bill_phone_number: '0901234525', tags: [{ id: 93, name: 'Linh' }, { id: 4, name: 'Chi Ha' }], assigning_seller: { name: 'Thu' }, marketer: null,
  total_price: 2500000, total_discount: 0, total_price_after_sub_discount: 2290000, shipping_fee: 40000, cod: 1290000,
  items: [{ quantity: 1, discount_each_product: 250000, variation_info: { name: 'TRANG SUC LAC KIM NHU Y DA GRANAT MAU B', retail_price: 2500000, display_id: 'LBKNY-GRANAT', product_display_id: 'LBKNY-GRANAT' } }] };
const M50905 = { id: 'M50905', system_id: 50905, inserted_at: '2026-12-14T04:38:53.802614', status: 0, order_currency: 'VND', order_sources_name: 'Quang cao', note: 'tt ck coc du',
  bill_full_name: 'c Mai', bill_phone_number: '0331234502', tags: [], assigning_seller: { name: 'Nga' }, marketer: null,
  total_price: 6150000, total_discount: 0, total_price_after_sub_discount: 6150000, shipping_fee: 0, cod: 0,
  items: [{ quantity: 1, variation_info: { name: 'TRANG SUC NHAN TY HUU THIEN LOC TOUR SIZE 1', retail_price: 6150000, display_id: '1', product_display_id: 'NTHTL-TOUR-SIZE 1' } },
          { quantity: 1, components: [{ quantity: 1 }], variation_info: { name: 'COMBO TL', retail_price: 0, display_id: '1', product_display_id: 'CB-TL' } }] };

// 1. Don co giam gia + ship
let a = R(M49578); const r = a.row;
ok(r.length === 22, 'dong dai 22 cot (A:V; T de trong, U/V = van don)');
eq(r[1], '01/12/2026 16:51', 'ngay: UTC 09:51 → gio VN 16:51');
eq(r[2], 'Linh, Chi Ha', 'The = ten cac tag');
eq([r[3], r[4], r[7]], ['Do Thi A', '0901234525', 'Tiktok'], 'khach / SDT / nguon don');
eq([r[8], r[9], r[10], r[18]], ['TRANG SUC LAC KIM NHU Y DA GRANAT MAU B', 'LBKNY-GRANAT', '1', '2500000'], 'san pham / ma / so luong / don gia niem yet');
eq(r[11], 2250000, 'gia tri sau giam = 2.290.000 tru ship 40.000 (giu 2.250.000 = 2.500.000 - 250.000)');
eq(R(M49578, { shipInRevenue: true }).row[11], 2290000, 'shipInRevenue=true giu ca ship');
eq(r[12], 1290000, 'COD'); eq(r[14], 'Đã nhận', 'status 3 → Đã nhận'); eq(r[16], 'NG8T12/2026', 'ghi chu → cot Q');
eq([r[0], r[5], r[6], r[15], r[17]], ['', '', '', '', ''], 'cot chua ro/ma bo dem de trong');
eq(R(M49578, { saleFrom: 'seller' }).row[2], 'Thu', "saleFrom='seller' lay assigning_seller");
// 2. Don nhieu dong hang + combo + khong tag
const c = R(M50905).row;
eq(c[8], 'TRANG SUC NHAN TY HUU THIEN LOC TOUR SIZE 1, COMBO TL', 'nhieu SP noi bang ", "');
eq(c[9], 'NTHTL-TOUR-SIZE 1; CB-TL', 'ma SP noi bang "; "'); eq(c[10], '1, 1', 'so luong noi bang ", "'); eq(c[18], '6150000 ;0', 'don gia noi " ;" (combo = 0)');
eq(c[2], '', 'khong tag → The rong'); eq(c[14], 'Mới', 'status 0 → Mới');
eq(c[1], '14/12/2026 11:38', 'gio 04:38 UTC → 11:38 VN');
// 3. Mui gio: 17:30 UTC → sang ngay hom sau gio VN
eq(R({ inserted_at: '2026-12-01T17:30:00' }).row[1], '02/12/2026 00:30', '17:30 UTC → 00:30 ngay sau');
eq(R({ inserted_at: '2026-12-01T10:00:00+07:00' }).row[1], '01/12/2026 10:00', 'chuoi co +07:00 theo mui gio do');
eq(R({ inserted_at: null }).row[1], '', 'thieu ngay → rong');
// 4. Trang thai ↔ bo loc bao cao (chuoi bi loai phai KHOP _donHasExcludedStatus_)
const excl = st => call('_stripVN_', R({ status: st }).row[14]).trim();
const isEx = st => Array.from(vm.runInContext('POS_EXCLUDED_ORDER_STATUSES_', ctx)).indexOf(excl(st)) >= 0;
ok(isEx(6) && isEx(5) && isEx(4), 'Huy(6)/Da hoan(5)/Dang hoan(4) → bi bao cao loai');
ok(!isEx(3) && !isEx(0) && !isEx(15) && !isEx(16), 'Da nhan/Moi/Hoan mot phan/Da thu tien → KHONG bi loai');
eq(R({ status: 99, status_name: 'abc' }).row[14], 'abc', 'status la → dung status_name');
// 5. Don xoa → skip; posOrdersToRows_ bo don xoa
ok(R({ status: 7 }).skip === true && R(M49578).skip === false, 'status 7 (Moi xoa) → skip');
eq(call('posOrdersToRows_', [M49578, { status: 7 }, M50905]).length, 2, 'posOrdersToRows_ bo don xoa');
// 6. VND100
eq(R({ order_currency: 'VND100', total_price_after_sub_discount: 100000000, shipping_fee: 0, cod: 50000000, items: [{ quantity: 1, variation_info: { name: 'X', retail_price: 100000000 } }] }).row.filter((v, i) => [11, 12, 18].includes(i)), [1000000, 500000, '1000000'], 'VND100 chia 100');
// 7. Dau phay/cham phay trong ten khong lam lech so luong
const w = R({ items: [{ quantity: 2, variation_info: { name: 'Vong A, size 14; do', product_display_id: 'A;1', retail_price: 1000 } }, { quantity: 1, variation_info: { name: 'Vong B', retail_price: 2000 } }] }).row;
eq([w[8].split(',').length, w[10].split(',').length, w[9].split(';').length, w[18].split(';').length], [2, 2, 2, 2], 'ten co , ; khong lam lech so cot');
// 8. Fallback khong co total_price_after_sub_discount
eq(R({ total_price: 1000, total_discount: 100, shipping_fee: 50 }).row[11], 900, 'thieu after_sub → total_price - total_discount, khong tru ship');
// 9. Khach/SDT du phong
const f = R({ shipping_address: { full_name: 'B', phone_number: '09' }, customer: { name: 'C', phone_numbers: ['08'] } }).row;
eq([f[3], f[4]], ['B', '09'], 'khach/SDT du phong tu shipping_address'); eq(R({ customer: { name: 'C', phone_numbers: ['08'] } }).row.slice(3, 5), ['C', '08'], 'rồi tới customer');
eq(R({ marketer: { name: 'Mkt1' } }).row[13], 'Mkt1', 'marketer dang object lay name');
eq(R({}).row.length, 22, 'don rong khong loi');
eq([R({}).row[20], R({}).row[21]], ['', ''], 'don khong co partner → U,V rong');
const RT = R({ id: 'M1', partner: { extend_code: ' EE123456789VN ', partner_name: 'EMS' } }).row;
eq([RT[19], RT[20], RT[21]], ['', 'EE123456789VN', 'EMS'], 'partner.extend_code → U (cat khoang trang), partner_name → V');
// 10. VONG KHEP KIN: dong B2 sinh ra → _donConvertRows_ (cach bao cao doc sheet) doc lai DUNG
const back = JSON.parse(JSON.stringify(call('_donConvertRows_', [r], 2, '')));
const o = back.items[0].obj;
eq([o.ngayTaoDon, o.khachHang, o.soDienThoai, o.nguonDon, o.theSale, o.trangThai], ['01/12/2026 16:51', 'Do Thi A', '0901234525', 'Tiktok', 'Linh, Chi Ha', 'Đã nhận'], 'doc lai: ngay/khach/SDT/nguon/the/trang thai');
eq([o.sanPham, o.maSanPham, o.soLuong, o.giaTriSauGiam, o.cod, o.ghiChu, o.giaNiemYet], ['TRANG SUC LAC KIM NHU Y DA GRANAT MAU B', 'LBKNY-GRANAT', '1', 2250000, 1290000, 'NG8T12/2026', 2500000], 'doc lai: SP/ma/SL/gia sau giam/COD/ghi chu/gia niem yet');
const back2 = JSON.parse(JSON.stringify(call('_donConvertRows_', [c], 2, ''))).items[0].obj;
eq([back2.giaNiemYet, back2.soLuong], [6150000, '1, 1'], 'don combo: tong gia niem yet = 6.150.000');
const dt = call('parseVNDate_', r[1]); ok(dt && call('_vnYmd_', dt) === '2026-12-01', 'parseVNDate_ doc duoc "dd/MM/yyyy HH:mm" → 2026-12-01');
// 3. Nguon don day du "Nen tang / Ten Page (ID)" (Duyen 2026-12-15: Pos chi ghi "Facebook" → muc 3.2 khong loai duoc page)
const NG = (extra) => R(Object.assign({}, M50905, { order_sources_name: 'Facebook' }, extra)).row[7];
eq(NG({ account: '595079630356410', account_name: 'Phạm Thu Hiền - Hiền Tour' }), 'Facebook / Phạm Thu Hiền - Hiền Tour (595079630356410)', 'account + account_name → "Facebook / Ten Page (ID)"');
eq(NG({ account: 1536024054, account_name: 'ZALO CSKH UP CŨ', order_sources_name: 'Zalo' }), 'Zalo / ZALO CSKH UP CŨ (1536024054)', 'ID dang so (number) + nguon Zalo');
eq(NG({ page_id: '222991174701465', account_name: 'Hiền Phạm- Hiền Tour' }), 'Facebook / Hiền Phạm- Hiền Tour (222991174701465)', 'khong co account → dung page_id');
eq(NG({ account: { id: '123456', name: 'Page X' } }), 'Facebook / Page X (123456)', 'account dang object {id,name}');
eq(NG({}), 'Facebook', 'khong co thong tin Page → giu nguyen "Facebook" nhu cu');
eq(NG({ account_name: 'Quầy Hào Nam', order_sources_name: 'Quầy Hào Nam' }), 'Quầy Hào Nam', 'ten Page trung nguon, khong co ID → khong lap');
eq(NG({ account: 'abc', account_name: '' }), 'Facebook', 'account khong phai ID so va khong co ten → bo qua');
eq(NG({ account: '595079630356410' }), 'Facebook / (595079630356410)', 'chi co ID, khong co ten → "Facebook / (ID)" (van khop theo ID)');
eq(call('_extractPageIdFromNguonDon_', NG({ account: '595079630356410', account_name: 'A - B' })), '595079630356410', 'ham tach ID Page cua GAS doc duoc ID tu chuoi moi');
eq(call('_extractPageNameFromNguonDon_', NG({ account: '595079630356410', account_name: 'A - B' })), 'A - B', 'ham tach ten Page cua GAS doc duoc ten tu chuoi moi');

console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-ORDER-ROW TESTS PASSED'); process.exit(fails ? 1 : 0);
