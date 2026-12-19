#!/usr/bin/env node
// Test B3a: posSyncPlan_ (gas_v13.js) — ke hoach ghi sheet 'pos' tu don API: upsert theo cot T (ma don POS), STT, giu cot A/R, idempotent. Chay: node tools/test-pos-sync-plan.js -> "ALL POS-SYNC-PLAN TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  → ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, Logger: { log() {} } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const plan = (rows, orders, opts) => { ctx.__r = JSON.parse(JSON.stringify(rows)); ctx.__o = JSON.parse(JSON.stringify(orders)); ctx.__p = opts || {}; return JSON.parse(JSON.stringify(vm.runInContext('posSyncPlan_(__r, __o, __p)', ctx))); };
const mk = (id, over) => Object.assign({ id, system_id: Number(id.slice(1)), inserted_at: '2026-12-01T09:00:00', updated_at: '2026-12-01T09:00:00', status: 0, order_currency: 'VND', order_sources_name: 'Tiktok', note: 'NG1', bill_full_name: 'A', bill_phone_number: '0901234567', tags: [{ name: 'Linh' }], marketer: null, total_price: 1000000, total_discount: 0, total_price_after_sub_discount: 1000000, shipping_fee: 0, cod: 500000, items: [{ quantity: 1, variation_info: { name: 'SP', retail_price: 1000000, product_display_id: 'SP1' } }] }, over || {});
const toSheet = (appendRow) => appendRow.slice();   // dong da ghi vao sheet (20 cot)

// 1. Sheet rong → tat ca la don moi, STT tu 1, sap theo gio tao tang dan, cot T = ma don
let p = plan([], [mk('M3', { inserted_at: '2026-12-03T01:00:00' }), mk('M1', { inserted_at: '2026-12-01T01:00:00' }), mk('M2', { inserted_at: '2026-12-02T01:00:00' })]);
eq(p.appends.map(r => [r[0], r[19]]), [[1, 'M1'], [2, 'M2'], [3, 'M3']], 'sheet rong: STT 1..3, sap theo gio tao, cot T = ma don');
ok(p.appends.every(r => r.length === 22) && p.updates.length === 0, 'dong 22 cot, khong co update');
// 2. Idempotent: chay lai voi sheet da co cac dong do → khong doi gi
const sheet1 = p.appends.map(toSheet);
let p2 = plan(sheet1, [mk('M1', { inserted_at: '2026-12-01T01:00:00' }), mk('M2', { inserted_at: '2026-12-02T01:00:00' }), mk('M3', { inserted_at: '2026-12-03T01:00:00' })]);
eq([p2.appends.length, p2.updates.length, p2.unchanged], [0, 0, 3], 'chay lai: 0 them, 0 sua, 3 giu nguyen (IDEMPOTENT)');
// 2b. So khop khong nhay cam kieu so/chuoi, khoang trang thua (gia tri doc tu sheet)
const sheetStr = sheet1.map(r => r.map(v => typeof v === 'number' ? v : v)); sheetStr[0][11] = String(sheetStr[0][11]) + ' ';
eq(plan(sheetStr, [mk('M1', { inserted_at: '2026-12-01T01:00:00' })]).updates.length, 0, 'o sheet la chuoi "1000000 " vs so 1000000 → coi la nhu nhau');
// 3. Don da co doi trang thai + ghi chu → chi cap nhat dong do, GIU STT (cot A) va ma bo dem (cot R)
const sheet2 = sheet1.map(r => r.slice()); sheet2[1][17] = 'M50485'; sheet2[1][0] = 7;
let p3 = plan(sheet2, [mk('M2', { inserted_at: '2026-12-02T01:00:00', status: 3, note: 'NG1 thu cod' })]);
eq(p3.updates.length, 1, 'doi trang thai/ghi chu → 1 update'); const u = p3.updates[0];
eq([u.rowNo, u.row[0], u.row[17], u.row[14], u.row[16], u.row[19]], [3, 7, 'M50485', 'Đã nhận', 'NG1 thu cod', 'M2'], 'update dong 3 (header=1): GIU STT 7 + ma bo dem M50485, doi O/Q, giu cot T');
// 3b. CHI doi ghi chu (cot Q) hoac CHI doi don gia niem yet (cot S) cung phai cap nhat
let q1 = plan(sheet1, [mk('M1', { inserted_at: '2026-12-01T01:00:00', note: 'chi doi ghi chu' })]);
eq([q1.updates.length, q1.updates[0] && q1.updates[0].row[16]], [1, 'chi doi ghi chu'], 'chi doi ghi chu (cot Q) → update');
let s1 = plan(sheet1, [mk('M1', { inserted_at: '2026-12-01T01:00:00', items: [{ quantity: 1, variation_info: { name: 'SP', retail_price: 1200000, product_display_id: 'SP1' } }] })]);
eq([s1.updates.length, s1.updates[0] && s1.updates[0].row[18]], [1, '1200000'], 'chi doi don gia niem yet (cot S) → update');
// 3c. MA VAN DON (Duyen 19/12): dong cu chua co U/V, API vua co partner → UPDATE 1 lan (backfill); chay lai → khong doi; doi ma van don → update
const withTrack = mk('M1', { inserted_at: '2026-12-01T01:00:00', partner: { extend_code: 'EE111VN', partner_name: 'EMS' } });
let tk = plan(sheet1, [withTrack]);
eq([tk.updates.length, tk.updates[0] && tk.updates[0].row[20], tk.updates[0] && tk.updates[0].row[21], tk.updates[0] && tk.updates[0].row[0]], [1, 'EE111VN', 'EMS', 1], 'don cu chua co U/V + API co van don → update, giu STT');
let tk2 = plan(tk.updates.length ? [sheet1[0].map((v, k) => k === 20 ? 'EE111VN' : k === 21 ? 'EMS' : v)] : sheet1, [withTrack]);
eq([tk2.updates.length, tk2.unchanged], [0, 1], 'da co van don giong nhau → khong update (idempotent)');
let tk3 = plan([sheet1[0].map((v, k) => k === 20 ? 'EE111VN' : k === 21 ? 'EMS' : v)], [mk('M1', { inserted_at: '2026-12-01T01:00:00', partner: { extend_code: 'EE222VN', partner_name: 'EMS' } })]);
eq(tk3.updates.length && tk3.updates[0].row[20], 'EE222VN', 'doi ma van don → update');
// 4. Don moi sau khi sheet co STT lon → STT = max + 1 (khong dung so dong)
const sheet3 = [Array(20).fill('')]; sheet3[0][0] = 120; sheet3[0][19] = 'M9';
eq(plan(sheet3, [mk('M10')]).appends[0][0], 121, 'STT moi = STT lon nhat + 1');
// 5. Don "Moi xoa" (status 7)
eq(plan([], [mk('M5', { status: 7 })]).skippedDeleted, 1, 'don xoa chua co trong sheet → bo qua, khong them');
let p5 = plan(sheet1, [mk('M1', { status: 7, inserted_at: '2026-12-01T01:00:00' })]);
eq([p5.updates.length, p5.cancelled, p5.updates[0].row[14], p5.appends.length], [1, [2], 'Hủy đơn', 0], 'don da co bi xoa tren POS → dat "Hủy đơn" (bao cao se loai), KHONG xoa dong');
eq(plan(p5.updates.map(x => x.row), [mk('M1', { status: 7, inserted_at: '2026-12-01T01:00:00' })]).updates.length, 0, 'da la "Hủy đơn" → khong ghi lai');
// 6. Trung don trong ket qua API → giu ban updated_at moi hon
let p6 = plan([], [mk('M1', { updated_at: '2026-12-02T00:00:00', note: 'moi' }), mk('M1', { updated_at: '2026-12-01T00:00:00', note: 'cu' })]);
eq([p6.appends.length, p6.dupOrders, p6.appends[0][16]], [1, 1, 'moi'], 'trung don trong API (ban moi dung truoc): giu ban moi hon');
p6 = plan([], [mk('M1', { updated_at: '2026-12-01T00:00:00', note: 'cu' }), mk('M1', { updated_at: '2026-12-02T00:00:00', note: 'moi' })]);
eq([p6.appends.length, p6.appends[0][16]], [1, 'moi'], 'trung don trong API (ban cu dung truoc): van giu ban moi hon');
// 7. Don khong co id → dem, khong ghi
eq(plan([], [{ status: 0 }, mk('M1')]).noId, 1, 'don khong co id bi bo, dem rieng');
// 8. Trung ma don trong sheet → dung dong DAU, dem
const dupSheet = [sheet1[0].slice(), sheet1[0].slice()]; dupSheet[1][0] = 2;
let p8 = plan(dupSheet, [mk('M1', { inserted_at: '2026-12-01T01:00:00', note: 'doi' })]);
eq([p8.dupSheetIds, p8.updates.length, p8.updates[0].rowNo], [1, 1, 2], 'trung ma don trong sheet: cap nhat dong DAU, bao so trung');
// 9. Dong sheet thieu cot (doc ngan hon 20) van xu ly duoc; dong khong co ma don o cot T khong bi dung toi
const short = [['5', '01/12/2026 16:00', '', 'X']]; let p9 = plan(short, [mk('M1')]);
eq([p9.appends.length, p9.appends[0][0]], [1, 6], 'dong cu khong co cot T → khong khop don nao; STT tiep tuc tu 5 → 6');
// 10. Ap dung ke hoach len sheet gia lap roi chay lai = khong doi (vong khep kin)
let sheet = [];
const apply = (pl) => { pl.updates.forEach(x => { sheet[x.rowNo - 2] = x.row; }); pl.appends.forEach(r => sheet.push(r)); };
const batch = [mk('M1'), mk('M2', { status: 3 }), mk('M3', { status: 6 })];
apply(plan(sheet, batch)); const snap = JSON.stringify(sheet); const again = plan(sheet, batch); apply(again);
ok(again.appends.length === 0 && again.updates.length === 0 && JSON.stringify(sheet) === snap, 'ap dung 2 lan lien tiep → sheet khong doi');
eq(sheet.map(r => r[14]), ['Mới', 'Đã nhận', 'Hủy đơn'], 'trang thai Hủy (6) duoc ghi dung chu de bao cao loai');
// 11. Mot don co ship 0 va mot don co ship (Duyen xac nhan 14/12): gia tri sau giam tru ship; ship 0 thi giu nguyen
let p11 = plan([], [mk('M1', { total_price_after_sub_discount: 2290000, shipping_fee: 40000 }), mk('M2', { total_price_after_sub_discount: 2250000, shipping_fee: 0 })]);
eq(p11.appends.map(r => r[11]), [2250000, 2250000], 'co ship 40k → 2.250.000; ship 0 → 2.250.000 (cung gia tri sau giam)');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-SYNC-PLAN TESTS PASSED'); process.exit(fails ? 1 : 0);
