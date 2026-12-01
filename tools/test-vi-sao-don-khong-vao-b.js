// Test traViSaoDonKhongVaoB_ (do vi sao don khong vao doanh thu sale o Bao cao B theo SDT). Chay: node tools/test-vi-sao-don-khong-vao-b.js
// Dung HAM THAT trich tu gas_v13.js, cac phu thuoc duoc gia. Co che do --mutation (bien the: bo 1 kiem tra -> test PHAI do).
const vm = require('vm'), G = require('./_gas-fn');
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').trim();
let fail = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fail++; };
function run(posRows, opt, mutate) {
  opt = opt || {};
  const ctx = vm.createContext({ Logger: { log() {} } });
  ctx.normPhone_ = s => { s = String(s || '').replace(/\D/g, ''); if (s.length === 9) s = '0' + s; return s; };
  ctx.readDonChiTiet_ = () => posRows;
  ctx._donHiddenChecker_ = () => opt.hidden || null;
  ctx._splitBhCodes_ = a => ({ normal: a.filter(c => !/^BH/.test(c)), bh: a.filter(c => /^BH/.test(c)) });
  ctx._extractCounterCodes_ = t => (String(t || '').match(/[A-Z]{0,3}\d+T\d+\/\d{4}/gi) || []).map(x => x.toUpperCase());
  ctx.parseVNDate_ = s => ({ getTime: () => Date.parse(s) }); ctx.dateInRange_ = (d, f, t) => d.getTime() >= Date.parse(f) && d.getTime() <= Date.parse(t);
  ctx._donHasExcludedStatus_ = s => /^(huy don|hoan don|da hoan|dang hoan)$/.test(fold(s));
  ctx._donSaleNamesFromThe_ = t => String(t || '').split(',').map(x => x.trim()).filter(Boolean);
  ctx._quaySaleRatio_ = (n, g, has) => (has && /quay/.test(fold(n))) ? 0.3 : 1;
  ctx._rptMemoRun_ = f => f(); ctx.buildSalesReportB_ = () => ({ orders: opt.inB || [] });
  ctx.readDTTong_ = () => opt.dt || [];
  ctx._isExcludedOrderStatus_ = s => /that bai/.test(fold(s));
  ctx._readBaseRowsByCounterCodes_ = () => ({ exact: opt.baseByCode || {}, fuzzy: {} });
  ctx._pickBaseRowsForCode_ = (c, idx) => idx.exact[c] || null;
  ctx._loadAcctSplit_ = () => opt.acct || { rows: [], exCount: 0 };
  ctx._acctMatchExtra_ = (a, cds) => a.extraMatch || null; ctx._acctRowCodes_ = t => [t]; ctx._acctMatchCodes_ = (a, cds) => a.match || null;
  ctx._acctSharesOf_ = rows => ({ total: rows.reduce((s, r) => s + r.tong, 0), shares: rows.map(r => ({ name: r.sale, frac: 1 / rows.length })) });
  G.load(ctx, ['traViSaoDonKhongVaoB_']);
  if (mutate) { const src = ctx.traViSaoDonKhongVaoB_.toString(); vm.runInContext(mutate(src), ctx); }
  return ctx.traViSaoDonKhongVaoB_(['393797463'], '2026-10-01', '2026-12-01');   // thieu so 0 dau -> normPhone_ tu xu ly
}
const base = { soDienThoai: '0393797463', ngayTaoDon: '2026-11-20', posRow: 55, trangThai: 'Đang giao', nguonDon: 'Pancake', theSale: 'anhNP1999', giaTriSauGiam: 2250000, ghiChu: '17T11/2026' };
const txt = r => r.byPhone['0393797463'].ketLuan.join('\n');
// 1) don Pos "Da hoan" -> bi loai o buoc trang thai Pos
ok(/trang thai Pos "Đã hoàn".*LOAI/.test(txt(run([Object.assign({}, base, { trangThai: 'Đã hoàn' })]))), 'Pos Đã hoàn → nêu bị loại theo trạng thái Pos');
// 2) the sale trong
ok(/the sale TRONG/.test(txt(run([Object.assign({}, base, { theSale: '' })]))), 'Thẻ sale trống → nêu chưa gán sale');
// 3) tien Pos = 0
ok(/TIEN doc tu cot .* = 0/.test(txt(run([Object.assign({}, base, { giaTriSauGiam: 0 })]))), 'Tiền Pos = 0 → nêu rõ');
// 4) ngoai ky
ok(/NGOAI khoang/.test(txt(run([Object.assign({}, base, { ngayTaoDon: '2026-09-01' })]))), 'Ngày ngoài kỳ → nêu');
// 5) don goc Base That bai (theo ma ghi chu)
let r5 = run([base], { baseByCode: { '17T11/2026': [{ rowIndex: 9, code: '17T11/2026', ngayTao: '2026-11-19', trangThai: 'Thất bại', saleBan: 'anhNP1999', giaTriDon: 2250000 }] } });
ok(/BASE theo ma 17T11\/2026: .*Thất bại \(LOAI\)/.test(txt(r5)), 'Base theo mã = Thất bại → gắn (LOAI)');
// 6) Base theo SDT: khong that bai
let r6 = run([base], { dt: [{ soDienThoai: '0393797463', ngayTao: '2026-11-19', trangThai: 'Đã nhận', saleBan: 'anhNP1999', giaTriDon: 2250000, kenhBan: 'FB', maBoDem: '17T11/2026' }, { soDienThoai: '0999999999', ngayTao: 'x', trangThai: 'y', giaTriDon: 1 }] });
ok(r6.byPhone['0393797463'].baseByPhone.length === 1 && !r6.byPhone['0393797463'].baseByPhone[0].biLoai, 'Base theo SDT: lấy đúng 1 dòng, không bị loại, bỏ SĐT khác');
// 7) file ke toan ghi 0
let r7 = run([base], { acct: { rows: [1], exCount: 1, extraMatch: { code: '17T11/2026', extra: true, rows: [{ tong: 0, sale: 'A', confirmed: true }] } } });
ok(/BANG CHIA CRM.*GHI 0/.test(txt(r7)), 'Bảng chia CRM ghi 0 → nêu "GHI 0 -> don bi bo"');
// 8) kenh/sale bi an
ok(/AN theo cai dat admin/.test(txt(run([base], { hidden: { saleHidden: () => true, channelHidden: () => false } }))), 'Sale bị ẩn theo cài đặt admin → nêu');
// 9) don quay 30%
ok(/nguon cua hang -> sale chi nhan 30%/.test(txt(run([Object.assign({}, base, { nguonDon: 'Quầy Hảo Nam' })]))), 'Nguồn quầy → nêu 30%');
// 10) co trong B -> in dong TRONG B, khong bao "KHONG co don nao"
let r10 = run([base], { inB: [{ soDienThoai: '0393797463', ngayTaoDon: '2026-11-20', giaTriSauGiam: 2250000, theSale: 'anhNP1999' }] });
ok(/TRONG B: /.test(txt(r10)) && !/KHONG co don nao cua SDT/.test(txt(r10)), 'Đơn có trong B → hiện "TRONG B", không báo thiếu');
ok(/KHONG co don nao cua SDT/.test(txt(run([base]))), 'Đơn không có trong B → kết luận "KHÔNG có đơn nào"');
ok(/KHONG co dong nao trong sheet/.test(txt(run([]))), 'Không có dòng Pos → báo rõ');
// TOM TAT dau tien: danh so buoc dung
const tom = r => r.byPhone['0393797463'].tomTat.join(' | ');
ok(/^BUOC 1: trang thai Pos "Đã hoàn" bi loai/.test(tom(run([Object.assign({}, base, { trangThai: 'Đã hoàn' })]))), 'Tóm tắt: Đã hoàn → BUOC 1');
ok(/BUOC 2: MOI don Base khop ma ghi chu deu "That bai"/.test(tom(r5)), 'Tóm tắt: Base mã Thất bại → BUOC 2');
ok(/BUOC 3: .*0d/.test(tom(run([base], { baseByCode: { '17T11/2026': [{ rowIndex: 9, code: '17T11/2026', ngayTao: 'x', trangThai: 'Đã nhận', saleBan: 'a', giaTriDon: 0 }] } }))), 'Tóm tắt: Base 0đ → BUOC 3');
ok(/BUOC 4: BANG CHIA CRM GHI TONG 0/.test(tom(r7)), 'Tóm tắt: CRM ghi 0 → BUOC 4');
ok(/DON CO TRONG B/.test(tom(r10)), 'Tóm tắt: đơn có trong B');
// BUOC 0: khong co Pos -> nêu ngay moi nhat sheet Pos + tim theo ma Base
const dtB = [{ soDienThoai: '0393797463', ngayTao: '30/11/2026', trangThai: 'Đang xử lý', saleBan: 'thuongBT', giaTriDon: 2250000, kenhBan: 'Page HT3', maBoDem: '1163T11/2026' }];
const other = { soDienThoai: '0911111111', ngayTaoDon: '2026-11-25', posRow: 7, trangThai: 'Đang giao', theSale: 'x', giaTriSauGiam: 1, ghiChu: 'abc', khachHang: 'K' };
let r13 = run([other], { dt: dtB });
ok(/BUOC 0: KHONG co dong Pos nao.*moi nhat toi 2026-11-25.*CHUA co tren Pos/.test(tom(r13)), 'Không có Pos → tóm tắt nêu ngày mới nhất + đơn chưa lên Pos');
let r14 = run([Object.assign({}, other, { soDienThoai: '0922222222', ghiChu: '1163T11/2026', tien: 0, giaTriSauGiam: 2250000 })], { dt: dtB });
ok(/BUOC 0b: Pos CO don mang ma Base nhung ghi SDT KHAC \(0922222222 dong 7/.test(tom(r14)), 'Pos có mã Base nhưng SĐT khác → BUOC 0b');
ok(r14.byPhone['0393797463'].posByCode.length === 1, 'posByCode có 1 dòng');
// MUTATION: bo kiem tra trang thai Pos / bo kiem tra Base biLoai / bo ghi 0 -> test phai bat
const mut = (name, from, to, re, rows, opt) => { let r; try { r = run(rows, opt, s => s.replace(from, to)); } catch (e) { ok(true, 'mutation ' + name + ' → test bắt được (lỗi chạy)'); return; } ok(!re.test(txt(r)), 'mutation ' + name + ' → test bắt được'); };
mut('bo trang thai Pos', 'biLoaiTrangThaiPos: _donHasExcludedStatus_(r.trangThai)', 'biLoaiTrangThaiPos: false', /trang thai Pos "Đã hoàn".*LOAI/, [Object.assign({}, base, { trangThai: 'Đã hoàn' })]);
mut('bo co Base biLoai', "biLoai: _isExcludedOrderStatus_(br.trangThai)", 'biLoai: false', /Thất bại \(LOAI\)/, [base], { baseByCode: { '17T11/2026': [{ rowIndex: 9, code: '17T11/2026', ngayTao: 'x', trangThai: 'Thất bại', saleBan: 'a', giaTriDon: 1 }] } });
mut('bo ghi0', 'ghi0: calc.total === 0', 'ghi0: false', /GHI 0/, [base], { acct: { rows: [1], exCount: 1, extraMatch: { code: 'X', extra: true, rows: [{ tong: 0, sale: 'A', confirmed: true }] } } });
if (fail) { console.error(fail + ' FAIL'); process.exit(1); }
console.log('ALL VI-SAO-DON-KHONG-VAO-B TESTS PASSED');
