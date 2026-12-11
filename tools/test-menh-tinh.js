#!/usr/bin/env node
// Test thư viện TÍNH MỆNH (js/79-b-menh-tinh.js): đổi dương→âm, Can Chi, Nạp Âm, màu tương hợp/sinh/tránh, đọc năm/ngày sinh, câu gửi khách.
// Chạy: node tools/test-menh-tinh.js → "ALL MENH TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok   ' + m); };
const ctx = vm.createContext({ Math, String, Number, console });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', '79-b-menh-tinh.js'), 'utf8'), ctx, { filename: '79-b-menh-tinh.js' });
const J = c => JSON.parse(vm.runInContext('JSON.stringify(' + c + ')', ctx));

// 1) Mùng 1 Tết (dương lịch, LỊCH VIỆT NAM múi giờ +7) — ngày liền trước phải thuộc năm âm TRƯỚC.
//    LƯU Ý 1985: Tết Việt Nam = 21/1/1985 (Trung Quốc = 20/2/1985 vì múi giờ +8 làm tháng 11 lệch). Đã đối chiếu độc lập với thư viện âm lịch Việt Nam dùng bảng dữ liệu
//    (@dqcai/vn-lunar) trên từng ngày 1900–2100: năm âm chỉ lệch 4 ngày, TẤT CẢ trước 1970; từ 1970 trở đi khớp 100%.
const tet = { 1975: [2, 11], 1984: [2, 2], 1985: [1, 21], 1988: [2, 17], 1990: [1, 27], 1992: [2, 4], 1995: [1, 31], 1996: [2, 19], 1997: [2, 7], 1998: [1, 28], 1999: [2, 16], 2000: [2, 5], 2005: [2, 9], 2008: [2, 7], 2010: [2, 14], 2011: [2, 3], 2015: [2, 19], 2020: [1, 25], 2023: [1, 22], 2024: [2, 10], 2025: [1, 29] };
Object.keys(tet).forEach(y => {
  const [m, d] = tet[y], l = J(`menhSolar2Lunar_(${d},${m},${y})`);
  ok(l[0] === 1 && l[1] === 1 && l[2] === +y, `Tết ${y} = ${d}/${m}/${y} dương → 1/1/${y} âm (được ${l.slice(0, 3).join('/')})`);
  const prev = new Date(Date.UTC(+y, m - 1, d - 1)), b = J(`menhSolar2Lunar_(${prev.getUTCDate()},${prev.getUTCMonth() + 1},${y})`);
  ok(b[2] === y - 1, `ngày trước Tết ${y} thuộc năm âm ${y - 1}`);
});
ok(J('menhSolar2Lunar_(20,2,1985)').join() === '1,2,1985,0' && J('menhSolar2Lunar_(20,1,1985)').join() === '30,12,1984,0', 'Tết 1985 Việt Nam: 20/1/1985 vẫn là 30/12 Giáp Tý, 21/1 là mùng 1 Ất Sửu (khác Trung Quốc)');
ok(J('menhSolar2Lunar_(1,1,2000)').join() === '25,11,1999,0', '01/01/2000 = 25/11 âm năm 1999');
ok(J('menhSolar2Lunar_(22,3,2023)').join() === '1,2,2023,1' && J('menhSolar2Lunar_(21,3,2023)').join() === '30,2,2023,0' && J('menhSolar2Lunar_(16,8,2023)').join() === '1,7,2023,0', 'tháng nhuận 2023: 22/3/2023 = mùng 1 tháng 2 NHUẬN; 16/8/2023 = mùng 1 tháng 7');

// 2) Can Chi + Nạp Âm của các năm quen thuộc
const known = { 1972: ['Nhâm Tý', 'Tang Đố Mộc', 'Mộc'], 1975: ['Ất Mão', 'Đại Khê Thủy', 'Thủy'], 1976: ['Bính Thìn', 'Sa Trung Thổ', 'Thổ'], 1977: ['Đinh Tỵ', 'Sa Trung Thổ', 'Thổ'], 1978: ['Mậu Ngọ', 'Thiên Thượng Hỏa', 'Hỏa'],
  1980: ['Canh Thân', 'Thạch Lựu Mộc', 'Mộc'], 1982: ['Nhâm Tuất', 'Đại Hải Thủy', 'Thủy'], 1984: ['Giáp Tý', 'Hải Trung Kim', 'Kim'], 1985: ['Ất Sửu', 'Hải Trung Kim', 'Kim'], 1988: ['Mậu Thìn', 'Đại Lâm Mộc', 'Mộc'],
  1990: ['Canh Ngọ', 'Lộ Bàng Thổ', 'Thổ'], 1991: ['Tân Mùi', 'Lộ Bàng Thổ', 'Thổ'], 1995: ['Ất Hợi', 'Sơn Đầu Hỏa', 'Hỏa'], 1996: ['Bính Tý', 'Giản Hạ Thủy', 'Thủy'], 1999: ['Kỷ Mão', 'Thành Đầu Thổ', 'Thổ'],
  2000: ['Canh Thìn', 'Bạch Lạp Kim', 'Kim'], 2001: ['Tân Tỵ', 'Bạch Lạp Kim', 'Kim'], 2023: ['Quý Mão', 'Kim Bạch Kim', 'Kim'], 2024: ['Giáp Thìn', 'Phúc Đăng Hỏa', 'Hỏa'] };
Object.keys(known).forEach(y => { const r = J(`menhTinh_(${y},7,1)`); ok(r.ok && r.canChi === known[y][0] && r.napAm === known[y][1] && r.hanh === known[y][2], `${y} (sinh 1/7): ${known[y].join(' · ')}`); });
// 3) Cấu trúc bảng nạp âm: 30 mục, mỗi hành đúng 6, năm kề cặp cùng nạp âm, chu kỳ 60 năm
const na = J('MENH_NAPAM_'); ok(na.length === 30, '30 nạp âm');
['Kim', 'Mộc', 'Thủy', 'Hỏa', 'Thổ'].forEach(h => ok(na.filter(x => x[1] === h).length === 6, `hành ${h} có đúng 6 nạp âm`));
ok(new Set(na.map(x => x[0])).size === 30, 'tên nạp âm không trùng');
let cycle = true, pair = true;
for (let y = 1904; y <= 2040; y++) { const a = J(`menhTinh_(${y},7,1)`), b = J(`menhTinh_(${y + 60},7,1)`); if (a.canChi !== b.canChi || a.napAm !== b.napAm) cycle = false; if ((y - 4) % 2 === 0) { const c = J(`menhTinh_(${y + 1},7,1)`); if (a.napAm !== c.napAm) pair = false; } }
ok(cycle, 'chu kỳ 60 năm lặp lại đúng'); ok(pair, 'mỗi cặp năm (Giáp Tý–Ất Sửu…) chung một nạp âm');
// 4) Quan hệ ngũ hành đúng với MỌI mệnh
const sinh = { 'Mộc': 'Hỏa', 'Hỏa': 'Thổ', 'Thổ': 'Kim', 'Kim': 'Thủy', 'Thủy': 'Mộc' }, khac = { 'Mộc': 'Thổ', 'Thổ': 'Thủy', 'Thủy': 'Hỏa', 'Hỏa': 'Kim', 'Kim': 'Mộc' };
const seen = {};
for (let y = 1950; y <= 2009; y++) { const r = J(`menhTinh_(${y},7,1)`); seen[r.hanh] = 1;
  if (sinh[r.hanhSinh] !== r.hanh || khac[r.hanhKhac] !== r.hanh || r.hanhSinh === r.hanhKhac) ok(false, 'quan hệ sai ở ' + y); }
ok(Object.keys(seen).length === 5, 'đủ 5 hành trong 60 năm; hành sinh/khắc đúng cho mọi mệnh');
// 5) Màu — ví dụ Duyên: Lộ Bàng Thổ
const r90 = J('menhTinh_(1990,3,15)');
ok(r90.hanh === 'Thổ' && r90.napAm === 'Lộ Bàng Thổ' && !r90.beforeTet && r90.lunarDate === '19/2/1990', '15/03/1990 → Canh Ngọ · Lộ Bàng Thổ, âm 19/2/1990');
ok(r90.tuongHop.join() === 'vàng,nâu,nâu đất' && r90.tuongSinh.join() === 'đỏ,hồng,cam,tím' && r90.canTranh.join() === 'xanh lá,xanh non,xanh rêu', 'Thổ: hợp vàng/nâu · sinh (Hỏa) đỏ/hồng/cam/tím · tránh (Mộc) xanh lá');
ok(J('menhTinh_(1996,7,1)').tuongHop.join() === 'đen,xanh dương,xanh nước biển' && J('menhTinh_(1996,7,1)').canTranh.join() === 'vàng,nâu,nâu đất', 'Thủy: hợp đen/xanh dương · tránh (Thổ) vàng/nâu');
ok(J('menhTinh_(1984,7,1)').tuongSinh.join() === 'vàng,nâu,nâu đất' && J('menhTinh_(1984,7,1)').canTranh.join() === 'đỏ,hồng,cam,tím', 'Kim: sinh (Thổ) vàng/nâu · tránh (Hỏa) đỏ/hồng');
ok(J('menhTinh_(1988,7,1)').tuongSinh.join() === 'đen,xanh dương,xanh nước biển' && J('menhTinh_(1988,7,1)').canTranh.join() === 'trắng,xám,ghi,bạc', 'Mộc: sinh (Thủy) đen/xanh dương · tránh (Kim) trắng/xám');
ok(J('menhTinh_(1995,7,1)').tuongSinh.join() === 'xanh lá,xanh non,xanh rêu' && J('menhTinh_(1995,7,1)').canTranh.join() === 'đen,xanh dương,xanh nước biển', 'Hỏa: sinh (Mộc) xanh lá · tránh (Thủy) đen/xanh dương');
// 6) Ngày sinh quyết định trước/sau Tết
const a = J('menhTinh_(2000,2,4)'), b = J('menhTinh_(2000,2,5)');
ok(a.lunarYear === 1999 && a.napAm === 'Thành Đầu Thổ' && a.beforeTet === true && b.lunarYear === 2000 && b.napAm === 'Bạch Lạp Kim' && b.beforeTet === false, '04/02/2000 = Kỷ Mão Thổ; 05/02/2000 = Canh Thìn Kim (trước/sau Tết)');
ok(J('menhTinh_(1990,1,20)').napAm === 'Đại Lâm Mộc' && J('menhTinh_(1990,1,20)').canChi === 'Kỷ Tỵ', '20/01/1990 (trước Tết) = Kỷ Tỵ · Đại Lâm Mộc');
ok(J('menhTinh_(1990)').needDate === true && J('menhTinh_(1990,3,15)').needDate === undefined, 'chỉ có năm → needDate (nhắc xin ngày sinh); có ngày → không');
// 7) Kiểm tra đầu vào
ok(J('menhTinh_(1899)').ok === false && J('menhTinh_(2101)').ok === false, 'năm ngoài 1900–2100 bị từ chối');
ok(J('menhTinh_(2001,2,29)').ok === false && J('menhTinh_(2000,2,29)').ok === true && J('menhTinh_(2023,4,31)').ok === false, 'ngày không tồn tại bị từ chối (29/2 năm nhuận hợp lệ)');
// 8) Đọc từ chữ khách gõ
const P = s => J(`menhParse_(${JSON.stringify(s)})`);
ok(P('1990').year === 1990 && P('1990').hasDate === false, '"1990"');
ok(P('em sinh năm 1995 ạ').year === 1995, '"em sinh năm 1995 ạ"');
let p = P('chị sinh 15/03/1990 nhé'); ok(p.day === 15 && p.month === 3 && p.year === 1990 && p.hasDate, 'dd/mm/yyyy');
p = P('5-3-1992'); ok(p.day === 5 && p.month === 3 && p.year === 1992, 'd-m-yyyy');
p = P('1992-03-05'); ok(p.day === 5 && p.month === 3 && p.year === 1992, 'yyyy-mm-dd');
p = P('15.03.1990'); ok(p.day === 15 && p.month === 3, 'dd.mm.yyyy');
ok(P('31/02/1990') && P('31/02/1990').hasDate === false && P('31/02/1990').year === 1990, 'ngày sai → rơi về chỉ lấy năm');
ok(P('SĐT 0912345678') === null && P('số lượng 3 hộp') === null && P('') === null && P(null) === null, 'số điện thoại / chữ không có năm → null');
ok(P('mã 123456') === null && P('năm 20245') === null, 'số dài không bị nhận nhầm là năm');
// 9) Câu gửi khách
const rep = J('menhReply_(menhTinh_(1990,3,15))');
ok(/sinh ngày 15\/3\/1990/.test(rep) && rep.includes('Canh Ngọ') && rep.includes('mệnh Thổ – Lộ Bàng Thổ') && rep.includes('Màu tương hợp') && rep.includes('vàng, nâu') && rep.includes('Màu tương sinh') && rep.includes('đỏ, hồng, cam, tím') && rep.includes('Màu nên tránh') && rep.includes('xanh lá') && !rep.includes('Tết'), 'câu gửi khách đủ mệnh + 3 nhóm màu (có ngày sinh → không nhắc Tết)');
const rep2 = J('menhReply_(menhTinh_(1990), {xungHo:"chị"})');
ok(rep2.startsWith('Dạ chị sinh năm 1990') && rep2.includes('xin ngày sinh'), 'chỉ có năm: nhắc xin ngày sinh, đổi xưng hô');
ok(J('menhReply_(menhTinh_(1800))').includes('1900') && J('menhReply_(null)') === '', 'lỗi → trả thông báo / rỗng');
console.log('\nALL MENH TESTS PASSED');
