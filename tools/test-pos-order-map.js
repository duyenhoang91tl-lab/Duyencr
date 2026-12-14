#!/usr/bin/env node
// Test B2: ánh xạ đơn POS API → dòng A:T sheet 'pos' (posOrderToRow_), dựng từ MẪU ĐƠN THẬT Duyên gửi 14/12/2026 (giá trị bị che *** thay bằng giá trị giả; SỐ TIỀN/TRƯỜNG giữ nguyên).
// Kèm VÒNG TRÒN: dòng sinh ra → _donConvertRows_ (đúng hàm báo cáo B dùng) phải ra đúng đối tượng. Chạy: node tools/test-pos-order-map.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, Logger: { log() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null }) }, CacheService: { getScriptCache: () => ({ get: () => null, put() {}, putAll() {}, getAll: () => ({}), removeAll() {} }) } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const J = (x) => JSON.parse(JSON.stringify(x)), run = (e) => J(vm.runInContext(e, ctx));
const map = (o, opts) => { ctx.__o = o; ctx.__p = opts || {}; return J(vm.runInContext('posOrderToRow_(__o, __p)', ctx)); };
// ── 3 đơn mẫu (rút gọn: chỉ trường mapper đọc) ──
const O1 = { id: 'M49578', system_id: 49578, inserted_at: '2026-12-01T09:51:56.998423', updated_at: '2026-12-13T15:10:28.533105', status: 3, order_currency: 'VND',
  bill_full_name: 'Đỗ Thị A', bill_phone_number: '0901234525', tags: [{ id: 93, name: 'lanhuong88' }, { id: 4, name: 'Chưa đối soát' }], note: 'NG8T12/2026\r\nthu cod',
  order_sources: '-9', order_sources_name: 'Tiktok', account_name: 'shop', page_id: null, marketer: null, received_at_shop: false,
  total_price: 2500000, total_discount: 0, shipping_fee: 40000, total_price_after_sub_discount: 2290000, cod: 1290000, prepaid: 1000000,
  items: [{ quantity: 1, is_bonus_product: false, total_discount: 250000, variation_info: { name: 'TRANG SỨC LẮC KIM NHƯ Ý ĐÁ GRANAT MẪU B', retail_price: 2500000, display_id: 'LBKNY-GRANAT', product_display_id: 'LBKNY-GRANAT' } }] };
const O2 = { id: 'M49577', system_id: 49577, inserted_at: '2026-12-01T09:51:10.245079', status: 0, order_currency: 'VND', bill_full_name: 'Ch B', bill_phone_number: '091***81'.replace('***', '234'),
  tags: [{ id: 93, name: 'lanhuong88' }], note: 'NG***', order_sources_name: 'Tiktok', total_price: 2500000, total_discount: 0, shipping_fee: 0, total_price_after_sub_discount: 2250000, cod: 1750000,
  items: [{ quantity: 1, total_discount: 250000, variation_info: { name: 'TRANG SỨC', retail_price: 2500000, display_id: '1', product_display_id: 'LBKNY-CI' } }] };
const O3 = { id: 'M50905', system_id: 50905, inserted_at: '2026-12-14T04:38:53.802614', status: 0, order_currency: 'VND', bill_full_name: 'c Mai', bill_phone_number: '033***02'.replace('***', '123'), tags: [],
  note: 'tt ck cọc đủ', order_sources: '1843005732', order_sources_name: 'Quầy Hào Nam', account_name: 'hn', received_at_shop: true, marketer: null,
  total_price: 6150000, total_discount: 0, shipping_fee: 0, total_price_after_sub_discount: 6150000, cod: 0,
  items: [{ quantity: 1, is_bonus_product: false, variation_info: { name: 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1', retail_price: 6150000, display_id: '1', product_display_id: 'NTHTL-TOUR-SIZE 1' } },
    { quantity: 1, is_bonus_product: false, is_composite: true, variation_info: { name: 'COMBO TÂM LINH', retail_price: 0, display_id: '1', product_display_id: 'CB-TL' } }] };
// 1) Đơn 49578: từng cột
let r = map(O1), w = r.row;
ok(w.length === 20, 'dòng đủ 20 cột A:T');
ok(w[1] === '01/12/2026', 'B ngày: 09:51 UTC = 16:51 VN → 01/12/2026');
ok(w[2] === 'lanhuong88, Chưa đối soát', 'C Thẻ = tags nối ", " (tag sale + tag trạng thái)');
ok(w[3] === 'Đỗ Thị A' && w[4] === '0901234525', 'D khách / E SĐT (chuỗi số, giữ số 0 đầu)');
ok(w[7] === 'Tiktok', 'H nguồn đơn = order_sources_name (không có page_id)');
ok(w[8] === 'TRANG SỨC LẮC KIM NHƯ Ý ĐÁ GRANAT MẪU B' && w[9] === 'LBKNY-GRANAT' && w[10] === '1', 'I tên SP / J mã SP (product_display_id) / K số lượng');
ok(w[11] === 2290000 && w[12] === 1290000, 'L giá trị sau giảm = 2.290.000 (=2.500.000 − 250.000 giảm SP + 40.000 ship); M COD = 1.290.000');
ok(w[13] === '' && w[14] === 'Đã nhận', 'N marketer rỗng; O trạng thái 3 → "Đã nhận"');
ok(w[16] === 'NG8T12/2026\r\nthu cod' || w[16].indexOf('NG8T12/2026') === 0, 'Q ghi chú = note (mã bộ đếm NG8T12/2026)');
ok(w[17] === 'M49578' && r.id === 'M49578' && r.systemId === 49578, 'R = id đơn POS "M49578"');
ok(w[18] === '2500000', 'S đơn giá niêm yết = 2.500.000 (giá TRƯỚC giảm)');
ok([0, 5, 6, 15, 19].every((i) => w[i] === ''), 'A F G P T để trống (A = STT do B3 điền)');
ok(r.warnings.length === 0 && r.hm === '16:51' && r.updatedAt.indexOf('2026-12-13') === 0, 'không cảnh báo; hm 16:51; updatedAt giữ nguyên');
// 2) Đơn tại quầy 50905: 2 SP (1 combo giá 0), không tag
r = map(O3); w = r.row;
ok(w[1] === '14/12/2026' && w[2] === '' && w[7] === 'Quầy Hào Nam', 'đơn quầy: Thẻ rỗng (chưa gán sale), nguồn = "Quầy Hào Nam"');
ok(w[8] === 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1, COMBO TÂM LINH' && w[9] === 'NTHTL-TOUR-SIZE 1; CB-TL' && w[10] === '1, 1' && w[18] === '6150000; 0', 'nhiều SP: tên ", " · mã "; " · SL ", " · đơn giá "; " (combo = 0)');
ok(w[11] === 6150000 && w[12] === 0 && w[14] === 'Mới', 'L 6.150.000; COD 0; trạng thái 0 → "Mới"');
// 3) Giờ UTC → VN qua nửa đêm
ok(map({ id: 'X', inserted_at: '2026-12-01T18:30:00' }).row[1] === '02/12/2026', '18:30 UTC ngày 01/12 = 01:30 ngày 02/12 VN (không lệch ngày doanh thu)');
ok(map({ id: 'X', inserted_at: '2026-12-31T17:00:00' }).row[1] === '01/01/2027', '17:00 UTC 31/12 → 01/01/2027 (qua năm)');
ok(map({ id: 'X', inserted_at: '2026-12-01T18:30:00Z' }).row[1] === '02/12/2026' && map({ id: 'X', inserted_at: '2026-12-01T20:00:00+07:00' }).row[1] === '01/12/2026', 'có hậu tố Z / +07:00 thì theo hậu tố');
// 4) VND100
r = map({ id: 'V', inserted_at: '2026-12-01T01:00:00', order_currency: 'VND100', total_price: 250000000, shipping_fee: 4000, total_price_after_sub_discount: 229000000, cod: 129000000, items: [{ quantity: 2, variation_info: { name: 'A', retail_price: 250000000, product_display_id: 'A1' } }] });
ok(r.row[11] === 2290000 && r.row[12] === 1290000 && r.row[18] === '2500000' && r.row[10] === '2', 'VND100: tiền CHIA 100 (số lượng không chia)');
// 5) Quà tặng, dấu phẩy trong tên, mã thiếu
r = map({ id: 'G', inserted_at: '2026-12-01T01:00:00', items: [{ quantity: 1, variation_info: { name: 'Nhẫn, size 7', retail_price: 500000, product_display_id: 'N7' } }, { quantity: 1, is_bonus_product: true, variation_info: { name: 'Lá bồ đề', retail_price: 30000, display_id: 'LBD' } }] });
ok(r.row[8] === 'Nhẫn size 7, Lá bồ đề' && r.row[9] === 'N7; LBD' && r.row[18] === '500000; 0', 'dấu phẩy trong tên SP bỏ (khỏi vỡ tách); quà tặng giá 0; mã lùi về display_id');
// 6) Trạng thái → loại khỏi doanh số ĐÚNG như báo cáo
const excl = (st) => { ctx.__s = map({ id: 'S', inserted_at: '2026-12-01T01:00:00', status: st }).row[14]; return vm.runInContext('(function(t){ var s=_stripVN_(t).trim().replace(/\\s+/g," "); return POS_EXCLUDED_ORDER_STATUSES_.indexOf(s)!==-1; })(__s)', ctx); };
[[6, 'Hủy đơn', true], [7, 'Hủy đơn', true], [5, 'Đã hoàn', true], [4, 'Đang hoàn', true], [3, 'Đã nhận', false], [16, 'Đã thu tiền', false], [2, 'Đã gửi hàng', false], [0, 'Mới', false], [15, 'Hoàn một phần', false]].forEach(([st, t, ex]) => {
  ok(map({ id: 'S', inserted_at: '2026-12-01T01:00:00', status: st }).row[14] === t && excl(st) === ex, 'status ' + st + ' → "' + t + '" ' + (ex ? 'BỊ loại khỏi doanh số' : 'tính doanh số')); });
ok(map({ id: 'S', inserted_at: '2026-12-01T01:00:00', status: 99 }).row[14] === 'Trạng thái 99', 'status lạ → ghi "Trạng thái 99" (không rỗng, không đoán)');
// 7) Công tắc POS_VALUE_MODE (goods = bỏ phí ship) + dự phòng khi thiếu total_price_after_sub_discount
ok(map(O1, { valueMode: 'goods' }).row[11] === 2250000, 'valueMode=goods: L = 2.250.000 (trừ phí ship 40.000)');
const O1x = J(O1); delete O1x.total_price_after_sub_discount; ok(map(O1x).row[11] === 2290000, 'thiếu total_price_after_sub_discount → công thức dự phòng cũng ra 2.290.000');
// 8) Nguồn đơn có page_id
ok(map({ id: 'P', inserted_at: '2026-12-01T01:00:00', order_sources_name: 'Facebook', account_name: 'Hiền Phạm Tourmaline', page_id: '862972056891669' }).row[7] === 'Facebook / Hiền Phạm Tourmaline (862972056891669)', 'có page_id → "Facebook / <page> (<id>)" (khớp _extractPageIdFromNguonDon_)');
// 9) Cảnh báo
const bw = map({}); ok(bw.warnings.length >= 3 && bw.row[1] === '' && bw.id === '', 'đơn trống → cảnh báo (thiếu ngày/SP/id/SĐT), không ném lỗi');
ok(map({ id: 'C', inserted_at: '2026-12-01T01:00:00', order_currency: 'USD' }).warnings.some((x) => /USD/.test(x)), 'tiền tệ lạ → cảnh báo');
ok(map({ id: 'T', inserted_at: '2026-12-01T01:00:00', bill_phone_number: '+84 912 345 678' }).row[4] === '0912345678', 'SĐT +84 → 0xxxxxxxxx');
// 10) Nhiều đơn: bỏ trùng id, giữ updated_at mới
ctx.__l = [Object.assign(J(O1), { updated_at: '2026-12-02T00:00:00' }), O1, O2];
const many = J(vm.runInContext('posOrdersToRows_(__l)', ctx));
ok(many.rows.length === 2 && many.dup === 1 && many.rows[0].updatedAt === '2026-12-13T15:10:28.533105', 'trùng id M49578 → giữ bản updated_at MỚI (13/12), dup=1');
// 11) VÒNG TRÒN qua _donConvertRows_ (đúng hàm báo cáo B)
ctx.__v = [map(O1).row, map(O3).row]; const rt = J(vm.runInContext('_donConvertRows_(__v, 2, "").items', ctx)).map((x) => x.obj);
ok(rt.length === 2, 'vòng tròn: cả 2 dòng được _donConvertRows_ nhận (không bị bỏ)');
ok(rt[0].ngayTaoDon === '01/12/2026' && rt[0].khachHang === 'Đỗ Thị A' && rt[0].soDienThoai === '0901234525' && rt[0].nguonDon === 'Tiktok' && rt[0].theSale === 'lanhuong88, Chưa đối soát', 'vòng tròn: ngày/khách/SĐT/nguồn/Thẻ đúng');
ok(rt[0].giaTriSauGiam === 2290000 && rt[0].cod === 1290000 && rt[0].trangThai === 'Đã nhận' && rt[0].sanPham === 'TRANG SỨC LẮC KIM NHƯ Ý ĐÁ GRANAT MẪU B' && rt[0].maSanPham === 'LBKNY-GRANAT', 'vòng tròn: giá trị / COD / trạng thái / SP / mã SP đúng');
ok(rt[0].maBoDem === 'M49578' && rt[0].ghiChu.indexOf('NG8T12/2026') === 0 && rt[0].giaNiemYet === 2500000, 'vòng tròn: mã đơn (R), ghi chú (Q), giá niêm yết (S) = 2.500.000');
ok(rt[1].giaNiemYet === 6150000 && rt[1].theSale === '' && rt[1].nguonDon === 'Quầy Hào Nam' && rt[1].soLuong === '1, 1', 'vòng tròn: đơn quầy 2 SP — giá niêm yết 6.150.000 (combo 0), không sale');
// sale tách từ Thẻ như báo cáo (tag trạng thái "Chưa đối soát" có khoảng trắng → không thành sale)
ok(JSON.stringify(J(vm.runInContext('_donSaleNamesFromThe_(__t)', Object.assign(ctx, { __t: rt[0].theSale })))) === '["lanhuong88"]', 'vòng tròn: _donSaleNamesFromThe_ → ["lanhuong88"] (tag "Chưa đối soát" bị loại)');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-ORDER-MAP TESTS PASSED'); process.exit(fails ? 1 : 0);
