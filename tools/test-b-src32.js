// Báo cáo B mục 3.2 (Duyên 2026-12-14): loại doanh thu của các NGUỒN ĐƠN trong danh sách "nguồn thi đua" khỏi từng Sale.
// Hàm tính thuần trong js/99-n-b-src32.js (dùng _srOrderShares_ thật của js/11). Chạy: node tools/test-b-src32.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const read = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
const s11 = read('js/11-fn-srload.js');
const fnSrc = n => { const i = s11.indexOf('function ' + n + '('); assert(i >= 0, 'thieu ' + n); let d = 0, j = s11.indexOf('{', i); for (let k = j; k < s11.length; k++) { if (s11[k] == '{') d++; else if (s11[k] == '}') { d--; if (!d) return s11.slice(i, k + 1); } } };
const ctx = vm.createContext({ isNumTagSale_: () => false, esc: x => String(x), _srMoney: n => n + 'd', toast() {}, currentUser: { role: 'admin' } });
vm.runInContext("var _SR_UNASSIGNED_='(chưa gán sale)';" + fnSrc('_srOrdNames_') + fnSrc('_srOrderShares_') + read('js/99-n-b-src32.js'), ctx);
const A = vm.runInContext('_bs32Adjust_', ctx), N = vm.runInContext('_bs32Norm_', ctx), L = vm.runInContext('_bs32List_', ctx), P = vm.runInContext('_bs32PanelHtml_', ctx);
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const DEF = ['222991174701465', 'Cửa hàng Hiền Tour', '1298757823330255', '503073659823687', '308016153', '107712617321796'];
ok(JSON.stringify(L()) === JSON.stringify(DEF), 'chưa lưu → dùng danh sách mặc định 6 nguồn Duyên chốt (bỏ trùng 308016153/222991174701465/503073659823687)');
ok(JSON.stringify(N(['A', ' a ', 'Đ', 'đ', '', null, 'B'])) === JSON.stringify(['A', 'Đ', 'B']), 'chuẩn hoá: bỏ rỗng/trùng không phân biệt dấu-hoa thường, giữ chữ lần đầu');
// 4 đơn: A (nguồn bị loại, 1 sale 10tr), B (nguồn thường 20tr), C (nguồn "Cửa hàng Hiền Tour" chia 2 sale 50/50 tổng 8tr), D (nguồn bị loại, sale Bình 6tr)
const orders = [
  { nguonDon: '222991174701465', saleThe: 'An', giaTriSauGiam: 10e6, cod: 1e6 },
  { nguonDon: 'Page Thường', saleThe: 'An', giaTriSauGiam: 20e6, cod: 0 },
  { nguonDon: 'cua hang hien tour', saleThe: 'An, Bình', giaTriSauGiam: 8e6, cod: 2e6 },
  { nguonDon: '308016153', saleThe: 'Bình', giaTriSauGiam: 6e6, cod: 0 }];
const rows = [{ name: 'An', giaTri: 34e6, orders: 3, cod: 2e6, trungBinhDon: 0 }, { name: 'Bình', giaTri: 10e6, orders: 2, cod: 1e6 }, { name: 'Chi', giaTri: 5e6, orders: 1, cod: 0 }];
const close = [{ name: 'An', closed: 3, closedReal: 3, held: 30, rate: 10 }, { name: 'Bình', closed: 2, closedReal: 2, held: 20, rate: 10 }, { name: 'Chi', closed: 1, held: 10, rate: 10 }];
const r = A({ orders, saleCloseRate: close }, rows, DEF);
ok(r.exOrders === 3 && r.exGiaTri === 24e6, '3 đơn bị loại (2 nguồn mã số + "Cửa hàng Hiền Tour" khớp không dấu/hoa thường), giá trị 24tr');
ok(r.d.orders.length === 1 && r.d.orders[0].nguonDon === 'Page Thường', 'd.orders chỉ còn đơn nguồn thường (để Số đơn team/nguồn theo phòng dùng đúng)');
const an = r.rows.find(x => x.name === 'An'), bi = r.rows.find(x => x.name === 'Bình'), chi = r.rows.find(x => x.name === 'Chi');
ok(an.giaTri === 34e6 - 10e6 - 4e6 && an.orders === 1 && an.cod === 2e6 - 1e6 - 1e6, 'An: trừ 10tr + nửa đơn chia 4tr; 1 đơn còn lại; COD trừ 1tr + 1tr: ' + JSON.stringify(an));
ok(bi.giaTri === 10e6 - 4e6 - 6e6 && bi.orders === 0 && bi.cod === 0, 'Bình: trừ 4tr (nửa đơn chia) + 6tr → 0 đồng, 0 đơn, COD không âm: ' + JSON.stringify(bi));
ok(chi === rows[2] || (chi.giaTri === 5e6 && chi.orders === 1), 'Chi không dính nguồn loại → giữ nguyên');
ok(an.trungBinhDon === 20e6 && an.exSrcGiaTri === 14e6, 'trung bình/đơn tính lại, ghi nhận phần đã loại');
const cA = r.d.saleCloseRate.find(x => x.name === 'An'), cB = r.d.saleCloseRate.find(x => x.name === 'Bình'), cC = r.d.saleCloseRate.find(x => x.name === 'Chi');
ok(cA.closed === 1 && cA.closedReal === 1 && cA.rate === 3.3 && cB.closed === 0 && cB.rate === 0 && cC.closed === 1, 'tỷ lệ chốt: trừ số đơn bị loại (An 3→1 = 3,3%, Bình 2→0 = 0%, Chi giữ)');
ok(rows[0].giaTri === 34e6 && close[0].closed === 3 && orders.length === 4, 'KHÔNG sửa dữ liệu gốc (mục 3.1 dùng chung vẫn nguyên)');
ok(JSON.stringify(r.exBySrc) === JSON.stringify({ '222991174701465': 1, 'cua hang hien tour': 1, '308016153': 1 }), 'đếm đơn bị loại theo nguồn');
const r0 = A({ orders, saleCloseRate: close }, rows, []);
ok(r0.exOrders === 0 && r0.rows[0].giaTri === 34e6 && r0.d.orders.length === 4, 'danh sách rỗng → mục 3.2 bằng mục 3.1');
ok(/checkbox/.test(P({ orders })) && /đơn kỳ này/.test(P({ orders })) && (P({ orders }).match(/ checked/g) || []).length === 6, 'admin: ô cài đặt có checkbox, tích sẵn đúng 6 nguồn mặc định');
vm.runInContext("currentUser={role:'staff'}", ctx);
ok(P({ orders }) === '', 'KHÔNG phải admin → không hiện ô cài đặt');
// ── Hiện TÊN Page kèm mã (Duyên 2026-12-14: chỉ có ID thì không biết bấm loại nguồn nào) ──
vm.runInContext("currentUser={role:'admin'}; var _pkState={pageMapLoaded:true,serverPages:[{pageId:'107712617321796',pageName:'Hiền Tour Shop'}]}", ctx);
const PN = vm.runInContext('_bs32PageNameOf_', ctx);
ok(PN('107712617321796') === 'Hiền Tour Shop', 'mã số có trong danh sách Page → ra tên Page');
ok(PN('Facebook / Abc (107712617321796)') === 'Hiền Tour Shop', 'chuỗi dạng "Nền tảng / Tên (ID)" → tra theo ID cuối chuỗi');
ok(PN('999') === '' && PN('Cửa hàng Hiền Tour') === '', 'mã lạ / nguồn đã là chữ → không có tên phụ (giữ nguyên như cũ)');
ok(PN('308016153', { saleCloseByPage: { pages: [{ pageId: '308016153', pageName: 'Page Từ Báo Cáo' }] } }) === 'Page Từ Báo Cáo', 'không có trong serverPages → lấy tên từ d.saleCloseByPage.pages');
const html2 = P({ orders: [{ nguonDon: '107712617321796' }] });
ok(html2.indexOf('<b>Hiền Tour Shop</b>') >= 0 && html2.indexOf('ID: 107712617321796') >= 0, 'ô cài đặt hiện CẢ tên kênh đậm lẫn ID');
ok(html2.indexOf('Cửa hàng Hiền Tour') >= 0, 'nguồn chữ vẫn hiện bình thường');
// ── Lỗi Duyên báo 2026-12-15: nguồn dạng "Facebook / Tên Page (ID)" không khớp danh sách chỉ có ID → page đã loại vẫn bị tính (Nguyễn Thủy 200tr, HT3 chỉ 20-30tr) ──
const ordT = [
  { nguonDon: 'Facebook / Page Loại A (107712617321796)', saleThe: 'Thủy', giaTriSauGiam: 100e6, cod: 0 },
  { nguonDon: 'Facebook / Page Loại B (503073659823687)', saleThe: 'Thủy', giaTriSauGiam: 80e6, cod: 0 },
  { nguonDon: 'Facebook / Hiền Tour HT3 (555000111)', saleThe: 'Thủy', giaTriSauGiam: 25e6, cod: 0 },
  { nguonDon: 'Facebook / Cửa hàng Hiền Tour', saleThe: 'Thủy', giaTriSauGiam: 10e6, cod: 0 }];
const rowT = [{ name: 'Thủy', giaTri: 215e6, orders: 4, cod: 0 }];
const rt = A({ orders: ordT, saleCloseRate: [] }, rowT, DEF);
ok(rt.exOrders === 3 && rt.exGiaTri === 190e6, 'nguồn "Nền tảng / Tên (ID)" khớp theo ID cuối chuỗi + theo tên "Cửa hàng Hiền Tour" → loại 3 đơn 190tr');
ok(rt.rows[0].giaTri === 25e6 && rt.rows[0].orders === 1, 'Thủy chỉ còn 25tr của page HT3 (được tính), không còn 215tr: ' + JSON.stringify(rt.rows[0]));
ok(A({ orders: [{ nguonDon: 'Facebook / HT3 (1077126173217960)', saleThe: 'Thủy', giaTriSauGiam: 5e6 }], saleCloseRate: [] }, rowT, DEF).exOrders === 0, 'ID dài hơn/khác 1 chữ số KHÔNG bị khớp nhầm');
// ── 2026-12-15: ô cài đặt hiện tên kênh + ID để tìm cho dễ; tích/bỏ tích theo khớp ID/tên ──
vm.runInContext("_pkState={pageMapLoaded:true,serverPages:[]}", ctx);   // không có danh sách Page → tên phải lấy từ chính đơn
const PT = vm.runInContext('_bs32Parts_', ctx), LB = vm.runInContext('_bs32Label_', ctx);
ok(JSON.stringify(PT('Facebook / Page Loại A (107712617321796)')) === JSON.stringify({ name: 'Page Loại A', id: '107712617321796' }), 'chuỗi "Nền tảng / Tên (ID)" → tách đủ tên + ID');
const dT = { orders: [{ nguonDon: 'Facebook / Hiền Tour HT3 (555000111)' }] };
ok(JSON.stringify(PT('555000111', dT)) === JSON.stringify({ name: 'Hiền Tour HT3', id: '555000111' }), 'nguồn chỉ là ID → tìm tên từ đơn khác cùng ID');
ok(LB('555000111', dT) === 'Hiền Tour HT3 (555000111)' && LB('Cửa hàng Hiền Tour') === 'Cửa hàng Hiền Tour' && LB('777') === '777', 'nhãn: tên (ID) / chỉ tên / chỉ ID khi chưa biết tên');
const html3 = P({ orders: [{ nguonDon: 'Facebook / Page Loại A (107712617321796)' }, { nguonDon: 'Facebook / Hiền Tour HT3 (555000111)' }] });
ok(html3.indexOf('<b>Page Loại A</b>') >= 0 && html3.indexOf('ID: 107712617321796') >= 0, 'ô cài đặt: "Page Loại A" hiện tên + ID');
ok(/type="checkbox" checked onchange="[^"]*"><span[^>]*><b>Page Loại A<\/b>/.test(html3) && /type="checkbox" onchange="[^"]*"><span[^>]*><b>Hiền Tour HT3<\/b>/.test(html3), 'Page Loại A tự tích (khớp ID trong danh sách loại), HT3 không tích', html3);
ok((html3.match(/<b>Page Loại A<\/b>/g) || []).length === 1 && html3.indexOf('1 đơn kỳ này') >= 0, 'mục ID trong danh sách loại + đơn "Tên (ID)" gộp thành 1 dòng (không trùng), đếm đơn đúng');
vm.runInContext("BSRC32_EXCLUDED=null; _bs32Save_=function(l){ BSRC32_EXCLUDED=l; };", ctx);
vm.runInContext("_bs32Toggle_(encodeURIComponent('Facebook / Page Loại A (107712617321796)'), false)", ctx);
ok(L().indexOf('107712617321796') === -1 && L().length === 5, 'bỏ tích "Tên (ID)" → gỡ luôn mục ID trong danh sách (không bị tích lại)');
const gas = read('gas_v13.js');
ok(/_ADMIN_ONLY_SETTING_KEYS_ = \{[^}]*bSrcExclude32: 1/.test(gas) && /key.*BSRC32_KEY|BSRC32_KEY = 'bSrcExclude32'/.test(read('js/99-n-b-src32.js')), 'GAS: key bSrcExclude32 nằm trong _ADMIN_ONLY_SETTING_KEYS_ (chỉ admin ghi setSetting) và khớp key phía client');
const rd = read('js/11-fn-srload.js'), ix = read('index.html');
ok(/_srSecBanner_\('3\.1'/.test(rd) && /_srSecBanner_\('3\.2'/.test(rd) && /_bs32SectionHtml_\(d, _srKeepSelectedSales_\(bSaleMerged_\.rows/.test(rd), 'Báo cáo B: mục 3 đổi tên 3.1 + có mục 3.2 gọi _bs32SectionHtml_ với đúng hàng Theo Sale của 3.1');
ok(/js\/99-n-b-src32\.js\?v=/.test(ix), 'index.html có nạp js/99-n-b-src32.js');
console.log(bad ? '\n' + bad + ' LỖI' : '\nĐẠT'); process.exit(bad ? 1 : 0);
