// Báo cáo B "Theo Sale" (Duyên 17/12): Sale CÓ đơn + doanh thu trên Pos nhưng "Số đơn" hiện 0 (Hoàng Ngọc Anh 0 đơn 2.250.000đ, Mai 0 đơn 15.174.500đ…).
// NGUYÊN NHÂN GỐC: Số đơn bị THAY bằng closedReal (đơn do CHÍNH người đó TẠO trong Base, kênh có dữ liệu Pancake); người có dòng ở d.saleCloseRate nhưng chưa tạo đơn nào → closedReal = 0 → ghi đè cả số đơn Pos thật.
// Sửa: n = 0 mà dòng còn số đơn > 0 → giữ số đơn có tên sale (không hiện 0). Chạy: node tools/test-b-creator-orders-zero.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const src = fs.readFileSync(__dirname + '/../js/11-fn-srload.js', 'utf8');
function fnSrc(n) { const i = src.indexOf('function ' + n + '('); assert(i >= 0, 'thieu ' + n); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] == '{') d++; else if (src[k] == '}') { d--; if (!d) return src.slice(i, k + 1); } } }
const ctx = vm.createContext({});
vm.runInContext(['_srTeamFold_', '_srCreatorOrdersMap_', '_srCreatorOrdersOf_', '_srApplyCreatorOrders_', '_srWithCreatorOrders_'].map(fnSrc).join('\n'), ctx);
let fails = 0; const T = (n, f) => { try { f(); console.log('ok   ' + n); } catch (e) { fails++; console.log('FAIL ' + n + ' — ' + e.message); } };
const J = x => JSON.parse(JSON.stringify(x));
const close = [{ name: 'Ngà', closedReal: 5 }, { name: 'Mai', closedReal: 0 }, { name: 'Hoàng Ngọc Anh', closedReal: 0 }, { name: 'Quầy X', closedReal: 0 }];
const map = ctx._srCreatorOrdersMap_(close);
const rows = [
  { name: 'Ngà', orders: 8, giaTri: 208894381, cod: 1, trungBinhDon: 26111797 },
  { name: 'Mai', orders: 2, giaTri: 15174500, cod: 0 },
  { name: 'Hoàng Ngoc Anh', orders: 1, giaTri: 2250000, cod: 0 },     // tên Pos thiếu dấu so với tên Base → vẫn là cùng người (gập dấu)
  { name: 'Quầy X', orders: 0, giaTri: 500000, cod: 0 },               // chỉ có phần chia quầy, không đơn nào
  { name: 'Khác', orders: 4, giaTri: 90, cod: 0 }                      // không có dòng ở saleCloseRate
];
const r = J(ctx._srWithCreatorOrders_(rows, map));
const by = n => r.find(x => x.name === n);
T('người đã tạo đơn (closedReal 5): vẫn hiện 5 đơn tự lên, TB = giá trị ÷ 5', () => { assert.strictEqual(by('Ngà').orders, 5); assert.strictEqual(by('Ngà').trungBinhDon, Math.round(208894381 / 5)); assert.strictEqual(by('Ngà').ordersShared, 8); });
T('Mai: closedReal 0 nhưng có 2 đơn Pos + tiền → KHÔNG hiện 0, giữ 2 đơn', () => assert.strictEqual(by('Mai').orders, 2));
T('Hoàng Ngoc Anh (thiếu dấu) khớp closedReal 0 → giữ 1 đơn, không hiện 0', () => { assert.strictEqual(by('Hoàng Ngoc Anh').orders, 1); assert.strictEqual(by('Hoàng Ngoc Anh').giaTri, 2250000); });
T('dòng không đơn nào (orders 0) giữ 0', () => assert.strictEqual(by('Quầy X').orders, 0));
T('người không có dòng ở saleCloseRate: giữ nguyên', () => assert.strictEqual(by('Khác').orders, 4));
T('doanh thu / COD không bị đổi', () => assert.deepStrictEqual(r.map(x => x.giaTri), rows.map(x => x.giaTri)));
T('không sửa dữ liệu gốc', () => { assert.strictEqual(rows[0].orders, 8); assert.strictEqual(rows[1].orders, 2); });
T('tổng số đơn cột Số đơn = 5 + 2 + 1 + 0 + 4 = 12', () => assert.strictEqual(r.reduce((a, x) => a + x.orders, 0), 12));
T('chú thích tiêu đề "Theo Sale" của B nói rõ quy tắc dự phòng', () => { const k = src.indexOf('<span class="sr-sub">(Giá trị = phần của sale, đơn chia tính vào doanh thu · Số đơn & TB đơn = đơn sale tự lên'); assert(k > 0, 'khong thay chu thich'); assert(/sale chưa có đơn tự tạo thì hiện số đơn có tên trên Pos/.test(src.slice(k, k + 320))); });
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL B-CREATOR-ORDERS-ZERO TESTS PASSED'); process.exit(fails ? 1 : 0);
