// ai-menh-tinh.js — 🔮 TÍNH MỆNH cho Pancake AI (Mèo AI). Duyên 2026-12-11.
// BẢN SAO NGUYÊN VĂN của js/79-b-menh-tinh.js (CRM web) — NGUỒN DUY NHẤT là js/79: muốn sửa công thức thì sửa js/79 rồi CHÉP NGUYÊN sang đây;
// tools/test-pk-menh-sync.js đỏ nếu hai bản lệch nhau. KHÔNG viết lại công thức ở file khác.
// Cách dùng trong extension: window.PkMenh = { parse(text), tinh(năm, tháng?, ngày?), reply(kq, {xungHo}), iso(parsed) } (xem khối js/79 bên dưới).
//<<< BEGIN js/79-b-menh-tinh.js
// 🔮 TÍNH MỆNH (ngũ hành) từ NĂM SINH hoặc NGÀY THÁNG NĂM SINH — Duyên 2026-12-10.
// Thư viện thuần (không DOM, không mạng): CRM web dùng cho nút "🔮 Tính mệnh" ở Trợ lý AI (con mèo); bản sao cho extension Pancake/Zalo nằm ở bước sau.
//   menhParse_(text)            → { year, month, day, hasDate } | null   (đọc "1990", "sinh năm 1990", "15/03/1990", "15-3-1990", "1990-03-15", "15 tháng 3 năm 1990")
//   menhTinh_(year, month, day) → { ok, ... } (month/day tuỳ chọn)
//   menhReply_(r, opts)         → câu trả lời khách sẵn gửi (opts.xungHo mặc định "anh/chị")
//   menhIso_(parsed)            → 'YYYY-MM-DD' từ kết quả menhParse_ (rỗng nếu chỉ có năm)
// CÁCH TÍNH (đúng nghề, không "ước chừng"): năm theo ÂM LỊCH. Có ngày tháng năm sinh dương → đổi sang âm lịch bằng thuật toán thiên văn Hồ Ngọc Đức
// (múi giờ +7) nên sinh trước Tết thì tính năm trước (vd 04/02/2000 = Kỷ Mão, 05/02/2000 = Canh Thìn). Chỉ có năm sinh → tính theo năm đó và nhắc
// "sinh tháng 1–2 dương lịch cần ngày sinh để xác định trước/sau Tết". Can Chi → Nạp Âm (60 Giáp Tý chia 30 cặp) → hành (Kim/Mộc/Thủy/Hỏa/Thổ).
// MÀU (bảng của team, cùng js/04): tương hợp = màu CÙNG hành (bản mệnh); tương sinh = màu hành SINH RA mệnh (hỗ trợ); cần tránh/tương khắc = màu hành KHẮC mệnh. Phong thủy dân gian, chỉ để tham khảo.
var MENH_CAN_ = ['Giáp','Ất','Bính','Đinh','Mậu','Kỷ','Canh','Tân','Nhâm','Quý'];
var MENH_CHI_ = ['Tý','Sửu','Dần','Mão','Thìn','Tỵ','Ngọ','Mùi','Thân','Dậu','Tuất','Hợi'];
// 30 nạp âm theo thứ tự 60 Giáp Tý (mỗi nạp âm = 2 năm liên tiếp). [tên, hành, ý nghĩa]
var MENH_NAPAM_ = [
  ['Hải Trung Kim','Kim','vàng trong biển'],['Lô Trung Hỏa','Hỏa','lửa trong lò'],['Đại Lâm Mộc','Mộc','cây rừng lớn'],['Lộ Bàng Thổ','Thổ','đất ven đường'],['Kiếm Phong Kim','Kim','vàng mũi kiếm'],
  ['Sơn Đầu Hỏa','Hỏa','lửa đầu núi'],['Giản Hạ Thủy','Thủy','nước khe suối'],['Thành Đầu Thổ','Thổ','đất đầu thành'],['Bạch Lạp Kim','Kim','vàng chân đèn'],['Dương Liễu Mộc','Mộc','cây dương liễu'],
  ['Tuyền Trung Thủy','Thủy','nước trong suối'],['Ốc Thượng Thổ','Thổ','đất trên mái nhà'],['Tích Lịch Hỏa','Hỏa','lửa sấm sét'],['Tùng Bách Mộc','Mộc','cây tùng bách'],['Trường Lưu Thủy','Thủy','nước sông dài'],
  ['Sa Trung Kim','Kim','vàng trong cát'],['Sơn Hạ Hỏa','Hỏa','lửa chân núi'],['Bình Địa Mộc','Mộc','cây đồng bằng'],['Bích Thượng Thổ','Thổ','đất trên vách'],['Kim Bạch Kim','Kim','vàng pha bạc'],
  ['Phúc Đăng Hỏa','Hỏa','lửa ngọn đèn'],['Thiên Hà Thủy','Thủy','nước sông trời'],['Đại Dịch Thổ','Thổ','đất trạm lớn'],['Thoa Xuyến Kim','Kim','vàng trang sức'],['Tang Đố Mộc','Mộc','gỗ cây dâu'],
  ['Đại Khê Thủy','Thủy','nước khe lớn'],['Sa Trung Thổ','Thổ','đất trong cát'],['Thiên Thượng Hỏa','Hỏa','lửa trên trời'],['Thạch Lựu Mộc','Mộc','cây thạch lựu'],['Đại Hải Thủy','Thủy','nước biển lớn']
];
var MENH_MAU_ = { 'Kim': ['Trắng'], 'Mộc': ['Xanh lá cây'], 'Thủy': ['Đen','Xanh dương'], 'Hỏa': ['Đỏ','Hồng','Tím'], 'Thổ': ['Vàng','Nâu'] };   // MÀU THEO HÀNH — ĐÚNG bảng của team (js/04 menhMau_: tương hợp = màu cùng hành; tương sinh/khắc suy từ quan hệ ngũ hành). tools/test-menh-tinh.js so khớp 2 bảng để không lệch
var MENH_SINH_ = { 'Mộc': 'Hỏa', 'Hỏa': 'Thổ', 'Thổ': 'Kim', 'Kim': 'Thủy', 'Thủy': 'Mộc' };   // X sinh ra Y
var MENH_KHAC_ = { 'Mộc': 'Thổ', 'Thổ': 'Thủy', 'Thủy': 'Hỏa', 'Hỏa': 'Kim', 'Kim': 'Mộc' };   // X khắc Y

// ── Đổi dương → âm lịch (thuật toán Hồ Ngọc Đức, múi giờ +7) ──
function menhInt_(d){ return Math.floor(d); }
function menhJd_(dd, mm, yy){
  var a = menhInt_((14 - mm) / 12), y = yy + 4800 - a, m = mm + 12 * a - 3;
  var jd = dd + menhInt_((153 * m + 2) / 5) + 365 * y + menhInt_(y / 4) - menhInt_(y / 100) + menhInt_(y / 400) - 32045;
  if (jd < 2299161) jd = dd + menhInt_((153 * m + 2) / 5) + 365 * y + menhInt_(y / 4) - 32083;
  return jd;
}
function menhNewMoon_(k){
  var T = k / 1236.85, T2 = T * T, T3 = T2 * T, dr = Math.PI / 180;
  var Jd1 = 2415020.75933 + 29.53058868 * k + 0.0001178 * T2 - 0.000000155 * T3;
  Jd1 = Jd1 + 0.00033 * Math.sin((166.56 + 132.87 * T - 0.009173 * T2) * dr);
  var M = 359.2242 + 29.10535608 * k - 0.0000333 * T2 - 0.00000347 * T3;
  var Mpr = 306.0253 + 385.81691806 * k + 0.0107306 * T2 + 0.00001236 * T3;
  var F = 21.2964 + 390.67050646 * k - 0.0016528 * T2 - 0.00000239 * T3;
  var C1 = (0.1734 - 0.000393 * T) * Math.sin(M * dr) + 0.0021 * Math.sin(2 * dr * M);
  C1 = C1 - 0.4068 * Math.sin(Mpr * dr) + 0.0161 * Math.sin(dr * 2 * Mpr);
  C1 = C1 - 0.0004 * Math.sin(dr * 3 * Mpr);
  C1 = C1 + 0.0104 * Math.sin(dr * 2 * F) - 0.0051 * Math.sin(dr * (M + Mpr));
  C1 = C1 - 0.0074 * Math.sin(dr * (M - Mpr)) + 0.0004 * Math.sin(dr * (2 * F + M));
  C1 = C1 - 0.0004 * Math.sin(dr * (2 * F - M)) - 0.0006 * Math.sin(dr * (2 * F + Mpr));
  C1 = C1 + 0.0010 * Math.sin(dr * (2 * F - Mpr)) + 0.0005 * Math.sin(dr * (2 * Mpr + M));
  var dt = (T < -11) ? (0.001 + 0.000839 * T + 0.0002261 * T2 - 0.00000845 * T3 - 0.000000081 * T * T3) : (-0.000278 + 0.000265 * T + 0.000262 * T2);
  return Jd1 + C1 - dt;
}
function menhSunLong_(jdn){
  var T = (jdn - 2451545.0) / 36525, T2 = T * T, dr = Math.PI / 180;
  var M = 357.52910 + 35999.05030 * T - 0.0001559 * T2 - 0.00000048 * T * T2;
  var L0 = 280.46645 + 36000.76983 * T + 0.0003032 * T2;
  var DL = (1.914600 - 0.004817 * T - 0.000014 * T2) * Math.sin(dr * M);
  DL = DL + (0.019993 - 0.000101 * T) * Math.sin(dr * 2 * M) + 0.000290 * Math.sin(dr * 3 * M);
  var L = (L0 + DL) * dr;
  return L - Math.PI * 2 * menhInt_(L / (Math.PI * 2));
}
function menhSunSector_(dayNumber, tz){ return menhInt_(menhSunLong_(dayNumber - 0.5 - tz / 24.0) / Math.PI * 6); }
function menhNewMoonDay_(k, tz){ return menhInt_(menhNewMoon_(k) + 0.5 + tz / 24.0); }
function menhMonth11_(yy, tz){
  var off = menhJd_(31, 12, yy) - 2415021, k = menhInt_(off / 29.530588853), nm = menhNewMoonDay_(k, tz);
  if (menhSunSector_(nm, tz) >= 9) nm = menhNewMoonDay_(k - 1, tz);
  return nm;
}
function menhLeapOffset_(a11, tz){
  var k = menhInt_((a11 - 2415021.076998695) / 29.530588853 + 0.5), last = 0, i = 1, arc = menhSunSector_(menhNewMoonDay_(k + i, tz), tz);
  do { last = arc; i++; arc = menhSunSector_(menhNewMoonDay_(k + i, tz), tz); } while (arc != last && i < 14);
  return i - 1;
}
// → [ngày âm, tháng âm, năm âm, nhuận(0/1)]
function menhSolar2Lunar_(dd, mm, yy){
  var tz = 7, dayNumber = menhJd_(dd, mm, yy), k = menhInt_((dayNumber - 2415021.076998695) / 29.530588853);
  var monthStart = menhNewMoonDay_(k + 1, tz); if (monthStart > dayNumber) monthStart = menhNewMoonDay_(k, tz);
  var a11 = menhMonth11_(yy, tz), b11 = a11, lunarYear;
  if (a11 >= monthStart) { lunarYear = yy; a11 = menhMonth11_(yy - 1, tz); } else { lunarYear = yy + 1; b11 = menhMonth11_(yy + 1, tz); }
  var lunarDay = dayNumber - monthStart + 1, diff = menhInt_((monthStart - a11) / 29), leap = 0, lunarMonth = diff + 11;
  if (b11 - a11 > 365) { var lo = menhLeapOffset_(a11, tz); if (diff >= lo) { lunarMonth = diff + 10; if (diff == lo) leap = 1; } }
  if (lunarMonth > 12) lunarMonth -= 12;
  if (lunarMonth >= 11 && diff < 4) lunarYear -= 1;
  return [lunarDay, lunarMonth, lunarYear, leap];
}

// ── Đọc năm sinh / ngày sinh từ chữ khách gõ ──
function menhValidDate_(d, m, y){
  if (!(y >= 1900 && y <= 2100 && m >= 1 && m <= 12 && d >= 1)) return false;
  var dim = [31, ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  return d <= dim;
}
function menhParse_(text){
  var t = String(text == null ? '' : text);
  var m = t.match(/(?:^|[^0-9])(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?![0-9])/);   // yyyy-mm-dd
  if (m && menhValidDate_(+m[3], +m[2], +m[1])) return { year: +m[1], month: +m[2], day: +m[3], hasDate: true };
  m = t.match(/(?:^|[^0-9])(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})(?![0-9])/);          // dd/mm/yyyy (kiểu Việt Nam)
  if (m && menhValidDate_(+m[1], +m[2], +m[3])) return { year: +m[3], month: +m[2], day: +m[1], hasDate: true };
  // "15 tháng 3 năm 1990" / "15 thg 3, 1990" / "15 thang 3 nam 1990" (có dấu hoặc không dấu; khách Việt hay gõ kiểu chữ)
  var f = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase();
  m = f.match(/(?:^|[^0-9])(\d{1,2})\s*(?:thang|thg)\s*(\d{1,2})\s*[,\-]?\s*(?:nam\s*)?((?:19|20)\d{2})(?![0-9])/);
  if (m && menhValidDate_(+m[1], +m[2], +m[3])) return { year: +m[3], month: +m[2], day: +m[1], hasDate: true };
  m = t.match(/(?:^|[^0-9])((?:19|20)\d{2})(?![0-9])/);                                    // chỉ năm
  if (m && +m[1] >= 1900 && +m[1] <= 2100) return { year: +m[1], month: 0, day: 0, hasDate: false };
  return null;
}

function menhTinh_(year, month, day){
  year = +year; month = +month || 0; day = +day || 0;
  if (!(year >= 1900 && year <= 2100)) return { ok: false, error: 'Năm sinh cần nằm trong khoảng 1900–2100.' };
  var hasDate = !!(month && day);
  if (hasDate && !menhValidDate_(day, month, year)) return { ok: false, error: 'Ngày sinh ' + day + '/' + month + '/' + year + ' không hợp lệ.' };
  var lunarYear = year, lunar = null;
  if (hasDate) { lunar = menhSolar2Lunar_(day, month, year); lunarYear = lunar[2]; }
  var idx = (((lunarYear - 4) % 60) + 60) % 60, can = MENH_CAN_[idx % 10], chi = MENH_CHI_[idx % 12], na = MENH_NAPAM_[Math.floor(idx / 2)], hanh = na[1];
  var sinhMe = ''; for (var k in MENH_SINH_) if (MENH_SINH_[k] === hanh) sinhMe = k;   // hành sinh ra mệnh
  var khacMe = ''; for (var k2 in MENH_KHAC_) if (MENH_KHAC_[k2] === hanh) khacMe = k2;   // hành khắc mệnh
  var r = { ok: true, year: year, month: month, day: day, src: hasDate ? (day + '/' + month + '/' + year) : '', lunarYear: lunarYear, hasDate: hasDate, canChi: can + ' ' + chi, napAm: na[0], napAmY: na[2], hanh: hanh,
    hanhSinh: sinhMe, hanhKhac: khacMe,
    tuongHop: MENH_MAU_[hanh].slice(), tuongSinh: MENH_MAU_[sinhMe].slice(), canTranh: MENH_MAU_[khacMe].slice() };
  if (hasDate) { r.lunarDate = lunar[0] + '/' + lunar[1] + (lunar[3] ? ' (nhuận)' : '') + '/' + lunar[2]; r.beforeTet = lunarYear < year; }
  else r.needDate = true;   // chỉ có năm: sinh tháng 1–2 dương lịch có thể thuộc năm âm trước
  return r;
}

function menhReply_(r, opts){
  if (!r || !r.ok) return (r && r.error) || '';
  var xh = (opts && opts.xungHo) || 'anh/chị';
  function low(a){ return a.join(', ').toLowerCase(); }
  var who = r.hasDate ? 'sinh ngày ' + r.src : 'sinh năm ' + r.year;
  var s = 'Dạ ' + xh + ' ' + who + ' (năm ' + r.canChi + ') thuộc mệnh ' + r.hanh + ' – ' + r.napAm + ' (' + r.napAmY + ') ạ.\n' +
    '🎨 Màu tương hợp (bản mệnh ' + r.hanh + '): ' + low(r.tuongHop) + '.\n' +
    '🌱 Màu tương sinh (hành ' + r.hanhSinh + ' sinh ' + r.hanh + ', hỗ trợ vận may): ' + low(r.tuongSinh) + '.\n' +
    '⚠️ Màu nên tránh (hành ' + r.hanhKhac + ' khắc ' + r.hanh + '): ' + low(r.canTranh) + '.';
  if (r.needDate) s += '\n(Nếu ' + xh + ' sinh vào tháng 1–2 dương lịch, ' + xh + ' cho em xin ngày sinh để em xem trước hay sau Tết cho chuẩn nhé ạ.)';
  return s;
}
// parsed (từ menhParse_) → 'YYYY-MM-DD' khi có ngày đầy đủ, ngược lại ''
function menhIso_(p){
  if (!p || !p.hasDate) return '';
  function z(n){ return (n < 10 ? '0' : '') + n; }
  return p.year + '-' + z(p.month) + '-' + z(p.day);
}
//>>> END js/79-b-menh-tinh.js

// ── Xuất ra cho các file khác của extension (cùng thế giới content-script) ──
(function (root) { root.PkMenh = { parse: menhParse_, tinh: menhTinh_, reply: menhReply_, iso: menhIso_ }; })(typeof window !== 'undefined' ? window : this);
