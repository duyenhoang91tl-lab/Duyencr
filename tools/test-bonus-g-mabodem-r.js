// Test: lượt thưởng + file xuất Báo cáo G mang MÃ BỘ ĐẾM POS CỘT R (maBoDem) để đối soát (Duyên 02/12/2026). Bước 2: js/12.
// Chạy: node tools/test-bonus-g-mabodem-r.js     Thử phá: node tools/test-bonus-g-mabodem-r.js --mutate
const fs = require('fs'), vm = require('vm');
const j12 = fs.readFileSync('js/12-fn-rendersalesreporttabe.js', 'utf8');
const fnSrc = (src, n) => { const i = src.indexOf('\nfunction ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i + 1, src.indexOf('\n}\n', i) + 3); };
function suite(mut){
  let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
  const src = fs.readFileSync('tools/test-bonus-programs.js', 'utf8');
  const head = src.slice(0, src.indexOf('const calc =')).replace(/^#!.*\n/, '');
  let { ctx } = new Function('require', 'process', '__dirname', head + '\nreturn {ctx};')(require, process, require('path').join(__dirname));
  const j = mut ? mut(j12) : j12;
  // nạp lại đúng hàm THẬT của js/12 (bản có thể đã bị phá) đè lên ctx
  vm.runInContext(['_computeBonusData_'].map(n => fnSrc(j, n)).join('\n'), ctx);
  vm.runInContext(['_srGEligible_', '_srGSaleTypeLabel_', '_srGDecode_', '_srGBuildGroupsRaw_', '_srGBuildExport_'].map(n => fnSrc(j, n)).join('\n') + '\nvar _srGBuildGroups_ = _srGBuildGroupsRaw_; var _saleStartDate_ = function(){ return ""; }; var _daysSinceStart_ = function(){ return ""; };', ctx);
  const base = { dateFrom: '', dateTo: '', audience: { online: false, offline: false }, product: '', requireProduct: '', tier: { enabled: false, rows: [] }, revenue: { enabled: false, scope: 'order', min: '', max: '' }, firstOrder: { enabled: false, amount: '' }, probationDay: { enabled: false, from: '', to: '' }, sources: [], prodRules: { enabled: false, items: [] }, bonusAmount: '' };
  const rev = (id, min, amt, nsp) => Object.assign({}, base, { id, name: 'Đơn từ ' + min / 1e6 + 'tr', revenue: { enabled: true, scope: 'order', min, max: '' }, bonusAmount: amt, minProducts: nsp });
  ctx.P = [rev('a', 10e6, 20000, 2)];
  const D = '2026-11-05';
  const mk = (id, ghiChu, ma, giaTri, extra) => Object.assign({ id, saleBan: 'An', soDienThoai: '0912345678', giaTriDon: giaTri, baseNgayTao: D, ngayTao: '05/11/2026 10:00', donGoc: true, ghiChu, maBoDem: ma, sanPham: 'Nhẫn A, Vòng B', maSanPham: 'NH-A;VT-B', soLuong: '1, 1', cod: 0, nguonDon: 'Facebook', trangThai: 'Mới' }, extra || {});
  // 1) đơn lẻ: ghi chú ghi đúng 1179T11/2026 nhưng cột R là mã KHÁC (M49380) → file phải hiện CẢ HAI, không lẫn
  //    (lưu ý: engine bỏ đơn có mã Tn lệch tháng với ngày lên đơn Base → dữ liệu giả lập dùng T11 cho ngày 05/11)
  ctx.O = [mk(1, '1179T11/2026', 'M49380', 12e6)];
  vm.runInContext('BONUS_PROGRAMS = P', ctx);
  let x = JSON.parse(vm.runInContext('JSON.stringify(_srGBuildExport_({ orders: O }))', ctx));
  const hd = x.detail[0], c = n => hd.indexOf(n);
  ok(x.detail.length === 2, 'có đúng 1 lượt thưởng (' + (x.detail.length - 1) + ')');
  ok(hd[14] === 'Mã bộ đếm Pos (cột R)', 'cột R ngay sau 14 cột cũ (không xê dịch cột cũ)');
  ok(c('Mã bộ đếm') === 11 && c('Tiền thưởng') === 10 && c('Số sản phẩm') === 12, 'vị trí cột cũ giữ nguyên (js/105 dựa vào chỉ số)');
  ok(x.detail[1][c('Mã bộ đếm Pos (cột R)')] === 'M49380', 'lượt thưởng mang cột R = M49380, thực tế ' + x.detail[1][14]);
  ok(x.detail[1][c('Mã bộ đếm')] === '1179T11/2026', 'cột "Mã bộ đếm" cũ (từ ghi chú) vẫn là 1179T11/2026, thực tế ' + x.detail[1][c('Mã bộ đếm')]);
  const oh = x.orders[0]; ok(oh[oh.length - 1] === 'Mã bộ đếm Pos (cột R)' && x.orders[1][oh.length - 1] === 'M49380', 'sheet đơn Pos dùng tính thưởng cũng có cột R');
  // 2) bill GHÉP 2 đơn → hiện cả 2 mã cột R
  ctx.O = [mk(663, '663T11/2026', 'M111', 10260000), mk(704, '704T11/2026\nGHÉP ĐƠN CÙNG 663T11/2026', 'M222', 7742000, { sanPham: 'Mặt cổ C', maSanPham: 'MC-C', soLuong: '1' })];
  x = JSON.parse(vm.runInContext('JSON.stringify(_srGBuildExport_({ orders: O }))', ctx));
  ok(x.detail.length === 2 && x.detail[1][14] === 'M111 + M222', 'bill ghép → "M111 + M222", thực tế "' + (x.detail[1] || [])[14] + '"');
  // 3) đơn thiếu cột R → ô rỗng, không bịa
  ctx.O = [mk(5, '5T11/2026', '', 12e6)];
  x = JSON.parse(vm.runInContext('JSON.stringify(_srGBuildExport_({ orders: O }))', ctx));
  ok(x.detail.length === 2 && x.detail[1][14] === '', 'thiếu cột R → rỗng');
  // 4) chia 2 sale: cả 2 lượt thưởng cùng mang mã cột R của đơn
  ctx.O = [mk(7, '7T11/2026', 'M777', 12e6, { saleBan: 'An, Binh' })];
  x = JSON.parse(vm.runInContext('JSON.stringify(_srGBuildExport_({ orders: O }))', ctx));
  ok(x.detail.length === 3 && x.detail.slice(1).every(r => r[14] === 'M777'), 'đơn chia 2 sale: cả 2 dòng đều có M777');
  // 5) CỘT ĐỐI SOÁT (Duyên 02/12 18:19): SP trong đơn ×SL · SP của CT thưởng · doanh thu đơn · tiền cả đơn · sale được chia
  const col = n => hd.indexOf(n);
  ok(col('Sản phẩm trong đơn (kèm SL)') === 15 && col('Số sale chia') === 20, 'cột mới nằm SAU cột R, đúng thứ tự: ' + hd.slice(14).join(' | '));
  ctx.O = [mk(7, '7T11/2026', 'M777', 12e6, { saleBan: 'An, Binh' })];
  x = JSON.parse(vm.runInContext('JSON.stringify(_srGBuildExport_({ orders: O }))', ctx));
  let r5 = x.detail[1];
  ok(r5[col('Sản phẩm trong đơn (kèm SL)')] === 'Nhẫn A ×1; Vòng B ×1', 'SP trong đơn kèm SL, thực tế "' + r5[15] + '"');
  ok(r5[col('Sản phẩm của chương trình thưởng')] === 'Nhẫn A ×1; Vòng B ×1', 'combo (không đòi từ khoá) → mọi SP được đếm, thực tế "' + r5[16] + '"');
  ok(r5[col('Doanh thu đơn')] === 12e6, 'doanh thu đơn');
  ok(r5[col('Tiền thưởng cả đơn (trước chia)')] === 20000 && r5[col('Tiền thưởng')] === 10000, 'tiền cả đơn 20.000, mỗi sale 10.000');
  ok(r5[col('Sale được chia')] === 'An, Binh' && r5[col('Số sale chia')] === 2, 'sale được chia + số sale');
  // chương trình THEO SẢN PHẨM: chỉ dòng khớp từ khoá, kèm SL
  ctx.P = [Object.assign({}, base, { id: 'p9', name: 'Tỳ hưu', product: 'tỳ hưu', bonusAmount: 10000 })];
  ctx.O = [mk(8, '8T11/2026', 'M888', 15e6, { sanPham: 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1, Vòng B', maSanPham: 'TH-1;VB', soLuong: '2, 1' })];
  vm.runInContext('BONUS_PROGRAMS = P', ctx);
  x = JSON.parse(vm.runInContext('JSON.stringify(_srGBuildExport_({ orders: O }))', ctx)); r5 = x.detail[1];
  ok(r5 && r5[col('Sản phẩm của chương trình thưởng')] === 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1 ×2', 'theo SP: chỉ dòng tỳ hưu ×2, thực tế "' + (r5 || [])[16] + '"');
  ok(r5 && r5[col('Sản phẩm trong đơn (kèm SL)')] === 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1 ×2; Vòng B ×1' && r5[col('Tiền thưởng')] === 20000, 'SP trong đơn đủ cả vòng; thưởng 2×10.000');
  // CT đòi từ khoá (kiểu Tourmaline cao cấp): chỉ dòng khớp từ khoá
  ctx.P = [Object.assign({}, base, { id: 'p10', name: 'Đơn Tour', requireProduct: 'tour', revenue: { enabled: true, scope: 'order', min: 10e6, max: '' }, bonusAmount: 100000 })];
  vm.runInContext('BONUS_PROGRAMS = P', ctx);
  x = JSON.parse(vm.runInContext('JSON.stringify(_srGBuildExport_({ orders: O }))', ctx)); r5 = x.detail[1];
  ok(r5 && r5[col('Sản phẩm của chương trình thưởng')] === 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1 ×2', 'CT đòi từ khoá "tour": chỉ dòng chứa tour, thực tế "' + (r5 || [])[16] + '"');
  return bad;
}
if (process.argv[2] === '--mutate'){
  const muts = [['lượt thưởng "Theo đơn" không mang cột R', s => s.replace("counter:binfo.counter, maBoDemR:_bcPosCodeR_(o), nSP:binfo.nProducts, vongRev", "counter:binfo.counter, nSP:binfo.nProducts, vongRev")],
    ['xuất không đưa cột R vào detail', s => s.replace("it.maBoDemR || '', it.spDon", "'', it.spDon")],
    ['cột R chèn GIỮA làm lệch cột cũ', s => s.replace("'Số sản phẩm','DT phần vòng + charm mix','Mã bộ đếm Pos (cột R)',", "'Mã bộ đếm Pos (cột R)','Số sản phẩm','DT phần vòng + charm mix',")],
    ['SP của CT = mọi SP dù CT đòi từ khoá', s => s.replace("prodsTxt = kwS ? _bcProdTextMatch_(o, kwS, '') :", "prodsTxt = false ? '' :")],
    ['không xuất SP trong đơn', s => s.replace("it.maBoDemR || '', it.spDon || '',", "it.maBoDemR || '', '',")],
    ['tiền cả đơn = tiền chia', s => s.replace("it.fullAmount != null ? it.fullAmount : it.amount", "it.amount")],
    ['sheet đơn Pos thiếu cột R', s => s.replace("o.trangThai, String(o.maBoDem == null ? '' : o.maBoDem).trim()]); });", "o.trangThai]); });")]];
  let miss = 0; muts.forEach(([n, f]) => { if (f(j12) === j12){ console.log('❌ không áp dụng:', n); miss++; return; } let c = false; try { c = suite(f) > 0; } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) miss++; });
  process.exit(miss ? 1 : 0);
}
const bad = suite(); console.log(bad ? '❌ ' + bad + ' lỗi' : '✅ test-bonus-g-mabodem-r: đạt'); process.exit(bad ? 1 : 0);
