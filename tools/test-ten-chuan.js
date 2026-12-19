#!/usr/bin/env node
// Test CHUẨN HOÁ TÊN SẢN PHẨM khi sao chép báo giá (extension-pancake/ome-ten-chuan.js, bản y hệt ở extension-zalo/).
// 7 dòng đầu = ĐÚNG 7 dòng Duyên đưa ngày 2026-12-19 (ảnh báo giá 29.400k -> tên chuẩn). Chạy: node tools/test-ten-chuan.js
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const pSrc = fs.readFileSync(path.join(root, 'extension-pancake', 'ome-ten-chuan.js'), 'utf8');
let zSrc = null; try { zSrc = fs.readFileSync(path.join(root, 'extension-zalo', 'ome-ten-chuan.js'), 'utf8'); } catch (e) { /* chưa chép sang Zalo */ }
const { chuanHoaTen } = require(path.join(root, 'extension-pancake', 'ome-ten-chuan.js'));

let fail = 0, n = 0;
const eq = (got, want, msg) => { n++; if (got !== want) { fail++; console.error('FAIL: ' + msg + '\n   mong đợi: ' + JSON.stringify(want) + '\n   nhận được: ' + JSON.stringify(got)); } };

// Giả lập sanitizeProductName_ với sheet "Lưu ý từ cấm" (nhân duyên / tứ lộc / ngũ lộc là từ cấm -> bỏ; thiên lộc -> TL; túi tiền -> túi)
const BANNED = [{ tuCam: 'túi tiền', thayThe: 'túi' }, { tuCam: 'thiên lộc', thayThe: 'TL' }, { tuCam: 'nhân duyên', thayThe: '' }, { tuCam: 'tứ lộc', thayThe: '' }, { tuCam: 'ngũ lộc', thayThe: '' }];
const sanitize = (name) => { let o = name; BANNED.slice().sort((a, b) => b.tuCam.length - a.tuCam.length).forEach((b) => { o = o.replace(new RegExp(b.tuCam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), b.thayThe || ''); }); return o.replace(/\s{2,}/g, ' ').trim(); };
const T = (item) => chuanHoaTen(item, { sanitize });

// ===== 7 dòng trong ảnh của Duyên =====
eq(T({ name: 'Charm hồ ly nhân duyên vàng 10k (mặc định)', chatLieuOptions: ['Ngọc bích', 'Đá mặt trời'], chatLieu: 'Ngọc bích' }).text,
  'charm hồ ly ngọc bích 10k', '1. hồ ly: tích ngọc bích (1 trong 2), bỏ "nhân duyên", "(mặc định)", giữ 10k');
eq(T({ name: 'Charm bi mẫu số 10 size 3 vàng 10k (mặc định)' }).text,
  'charm bi 10k', '2. bi: ẩn mẫu số + size, giữ 10k');
eq(T({ name: 'Charm túi tiền ...vòng cuốn nằm ngang (mặc định)', chatLieuOptions: ['Ngọc bích', 'Cẩm thạch'], chatLieu: 'Cẩm thạch', camThachType: 'b', vang: '10K' }).text,
  'charm túi cẩm thạch type b 10k', '3. túi tiền -> túi, bỏ "vòng cuốn nằm ngang", cẩm thạch type b, 10k do sale tích');
eq(T({ name: 'Charm tỳ hưu thiên lộc vàng 10k size 1', chatLieuOptions: ['Ngọc bích', 'Cẩm thạch'], chatLieu: 'Cẩm thạch', camThachType: 'b' }).text,
  'charm tỳ hưu tl cẩm thạch type b 10k', '4. thiên lộc -> tl (thường), ẩn size 1');
eq(T({ name: 'Charm hoa tứ lộc mặt trời (mẫu số 10 -9 chấu) 4 viên đá mặt trời (mặc định)', chatLieuOptions: ['Ngọc bích', 'Đá mặt trời'], chatLieu: 'Đá mặt trời', vang: '10K' }).text,
  'charm hoa đá mặt trời 10k', '5. hoa: bỏ "tứ lộc", bỏ mẫu số/chấu/"4 viên", chất liệu đá mặt trời không bị lặp');
eq(T({ name: 'Charm lu thống ngọc cẩm thạch type b (ngũ lộc) (lu cẩm thạch tuyp b) (mặc định)' }).text,
  'charm lu thống cẩm thạch type b', '6. lu thống: bỏ "ngọc", "(ngũ lộc)", không vàng thì không ghi 10k, tuyp b -> type b');
eq(T({ name: 'Chuỗi lam thuỷ tròn/dẹt (4li-5li) 5 cuốn', chatLieuOptions: ['Lam thuỷ', 'Cẩm thạch'], chatLieu: 'Cẩm thạch', camThachType: 'b', kieu: 'dẹt' }).text,
  'chuỗi cẩm thạch type b dẹt 4-5 ly 5 cuốn', '7. chuỗi: thay lam thuỷ bằng chất liệu đã tích, chọn dẹt, 4li-5li -> 4-5 ly, giữ 5 cuốn');

// ===== cảnh báo / quy tắc khác =====
{ const r = T({ name: 'Charm tỳ hưu vàng 10k', chatLieuOptions: ['Ngọc bích', 'Cẩm thạch'], chatLieu: 'Cẩm thạch' });
  eq(r.text, 'charm tỳ hưu cẩm thạch 10k', 'cẩm thạch chưa chọn type: vẫn ra chữ nhưng...');
  eq(r.warnings.some((w) => /type A hoặc B/.test(w)), true, '...phải CẢNH BÁO bắt buộc chọn type A/B'); }
{ const r = T({ name: 'Charm hồ ly', chatLieuOptions: ['Ngọc bích', 'Đá mặt trời'] });
  eq(r.text, 'charm hồ ly', 'nhiều chất liệu mà chưa tích -> không tự đoán');
  eq(r.warnings.some((w) => /chưa chọn chất liệu/.test(w)), true, '...cảnh báo chưa chọn chất liệu'); }
{ const r = T({ name: 'Charm hồ ly', chatLieuOptions: ['Ngọc bích', 'Đá mặt trời'], chatLieu: 'Ngọc bích, Đá mặt trời' });
  eq(r.text, 'charm hồ ly ngọc bích', 'tích 2 chất liệu -> chỉ lấy 1 (cái đầu)');
  eq(r.warnings.some((w) => /nhiều chất liệu/.test(w)), true, '...và cảnh báo'); }
eq(T({ name: 'Mặt cổ phật bản mệnh', chatLieuOptions: ['Bạc 925'] }).text, 'mặt cổ phật bản mệnh bạc 925', 'chỉ 1 chất liệu -> tự hiện');
eq(T({ name: 'Nhẫn trơn' }).text, 'nhẫn trơn', 'không có chất liệu -> không ghi');
eq(T({ name: 'Charm bi mẫu số 10 size 3 vàng 10k', showMauSo: true, showSize: true }).text, 'charm bi 10k mẫu số 10 size 3', 'sale tích hiện mẫu số + size');
eq(T({ name: 'Charm bi mẫu số 10 size 3 vàng 10k', showSize: true, size: '(mặc định)' }).text, 'charm bi 10k size 3', 'size ô nhập chỉ có "(mặc định)" -> lấy size trong tên');
eq(T({ name: 'Charm bi mẫu số 10 size 3', showSize: true, size: '5' }).text, 'charm bi size 5', 'size sale nhập tay thắng size trong tên');
eq(T({ name: 'Charm bi vàng 10k', vang: '14K' }).text, 'charm bi 14k', 'tuổi vàng sale tích (14k) thắng tên (10k)');
eq(T({ name: 'Chuỗi ngọc lam thuỷ 3 cuốn', chatLieu: 'Vàng 10k' }).text, 'chuỗi ngọc lam thuỷ 3 cuốn 10k', '"Vàng 10k" ở ô chất liệu là tuổi vàng, không phải chất liệu');
{ const r = T({ name: 'Chuỗi lam thuỷ tròn/dẹt 5 cuốn', chatLieu: 'Lam thuỷ' });
  eq(r.warnings.some((w) => /tròn\/dẹt/.test(w)), true, 'còn "tròn/dẹt" mà chưa chọn -> cảnh báo'); }
eq(T({ name: 'Charm túi tiền', loai: 'Charm' }).text, 'charm túi', 'loai trùng đầu tên -> không lặp');
eq(T({ name: 'Túi tiền nhỏ', loai: 'Charm' }).text, 'charm túi nhỏ', 'loai chưa có -> thêm lên đầu');
eq(T({ name: '  Charm   bi  (mặc định)  ' }).text, 'charm bi', 'khoảng trắng thừa');
eq(T({}).text, '', 'item rỗng không lỗi');
// "lộc" là từ cấm: khoá cứng trong module, KHÔNG cần sheet (sanitize rỗng = sheet chưa nạp)
const N = (item) => chuanHoaTen(item, { sanitize: (v) => v }).text;
eq(N({ name: 'Charm hoa tứ lộc mặt trời' }), 'charm hoa mặt trời', 'lộc: "tứ lộc" bị bỏ cả cụm dù sheet chưa nạp');
eq(N({ name: 'Charm lu thống ngũ lộc' }), 'charm lu thống', 'lộc: "ngũ lộc" bị bỏ');
eq(N({ name: 'Charm tỳ hưu thiên lộc' }), 'charm tỳ hưu tl', 'lộc: thiên lộc -> tl dù sheet chưa nạp');
eq(N({ name: 'Mặt cổ phúc lộc thọ' }), 'mặt cổ thọ', 'lộc: "phúc lộc" bị bỏ cả cụm');
eq(N({ name: 'Charm Lộc phúc tình' }), 'charm lpt', 'lộc: Lộc phúc tình -> lpt (không bị cắt thành "phúc tình")');
eq(N({ name: 'Charm túi tiền' }), 'charm túi', 'túi tiền -> túi dù sheet chưa nạp');
eq(N({ name: 'Charm lộc' }), 'charm', 'lộc đứng riêng cũng bỏ');
eq(N({ name: 'Charm Lộc bình' }), 'charm bình', 'lộc viết hoa vẫn bỏ');
eq(N({ name: 'Charm bi cốc' }), 'charm bi cốc', 'không có lộc -> giữ nguyên (không cắt nhầm trong từ khác)');

eq(T({ name: 'Nhẫn tỳ hưu', chatLieu: 'Mặc định' }).text, 'nhẫn tỳ hưu', 'ô chất liệu chỉ có "Mặc định" -> không phải chất liệu');
eq(T({ name: 'Charm hoa', chatLieu: 'vàng 18k: vàng hồng' }).text, 'charm hoa vàng 18k: vàng hồng', 'chất liệu đã có tuổi vàng -> không lặp 18k');
eq(T({ name: 'Charm hoa', chatLieu: 'Bạc 925', vang: '14K' }).text, 'charm hoa bạc 925 14k', 'chất liệu không có tuổi vàng -> thêm 14k sau chất liệu');
eq(T({ name: 'Charm bi mặc định' }).text, 'charm bi', '"mặc định" KHÔNG có ngoặc cũng phải bỏ');
eq(T({ name: 'Charm bi Mặc Định 10k' }).text, 'charm bi 10k', '"Mặc Định" viết hoa, đứng giữa tên');

// ===== 2 bản extension phải giống hệt byte =====
if (zSrc === null) console.log('(bỏ qua so khớp Zalo: chưa có extension-zalo/ome-ten-chuan.js)');
else eq(zSrc === pSrc, true, 'extension-zalo/ome-ten-chuan.js phải GIỐNG HỆT extension-pancake/ome-ten-chuan.js');

if (fail) { console.error('\n' + fail + '/' + n + ' CA ĐỎ'); process.exit(1); }
console.log('ALL TEN-CHUAN TESTS PASSED (' + n + ' ca)');
