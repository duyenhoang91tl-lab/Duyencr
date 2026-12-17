// ai-menh-tinh.js — 🔮 TÍNH MỆNH cho Pancake AI (Mèo AI). Duyên 2026-12-11.
// BẢN SAO NGUYÊN VĂN của js/79-b-menh-tinh.js (CRM web) — NGUỒN DUY NHẤT là js/79: muốn sửa công thức thì sửa js/79 rồi CHÉP NGUYÊN sang đây;
// tools/test-pk-menh-sync.js đỏ nếu hai bản lệch nhau. KHÔNG viết lại công thức ở file khác.
// Cách dùng trong extension: window.PkMenh = { parse(text), tinh(năm, tháng?, ngày?), reply(kq, {xungHo}), iso(parsed) } (xem khối js/79 bên dưới).
//<<< BEGIN js/79-b-menh-tinh.js
// 🔮 TÍNH MỆNH (ngũ hành) từ NĂM SINH hoặc NGÀY THÁNG NĂM SINH — Duyên 2026-12-10.
// Thư viện thuần (không DOM, không mạng): CRM web dùng cho nút "🔮 Tính mệnh" ở Trợ lý AI (con mèo); bản sao cho extension Pancake/Zalo nằm ở bước sau.
//   menhParse_(text)            → { year, month, day, hasDate } | null   (đọc "1990", "sinh năm 1990", "15/03/1990", "15-3-1990", "1990-03-15", "15 tháng 3 năm 1990")
//   menhTinh_(year, month, day) → { ok, ... } (month/day tuỳ chọn)
//   menhReply_(r, opts)         → câu trả lời khách sẵn gửi (opts.xungHo mặc định "chị")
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
  var xh = (opts && opts.xungHo) || 'chị';
  function low(a){ return a.join(', ').toLowerCase(); }
  var who = r.hasDate ? 'sinh ngày ' + r.src : 'sinh năm ' + r.year;
  var s = 'Dạ ' + xh + ' ' + who + ' (năm ' + r.canChi + ') thuộc mệnh ' + r.hanh + ' – ' + r.napAm + ' (' + r.napAmY + ') ạ.\n' +
    '🎨 Màu tương hợp (bản mệnh ' + r.hanh + '): ' + low(r.tuongHop) + '.\n' +
    '🌱 Màu tương sinh (hành ' + r.hanhSinh + ' sinh ' + r.hanh + ', hỗ trợ thuận lợi): ' + low(r.tuongSinh) + '.';
  return s;   // 2026-12-17 (Duyên): câu gửi khách KHÔNG còn dòng "Màu nên tránh" và dòng xin ngày sinh / trước-sau Tết
}
// parsed (từ menhParse_) → 'YYYY-MM-DD' khi có ngày đầy đủ, ngược lại ''
function menhIso_(p){
  if (!p || !p.hasDate) return '';
  function z(n){ return (n < 10 ? '0' : '') + n; }
  return p.year + '-' + z(p.month) + '-' + z(p.day);
}

// ── 💎 GỢI Ý ĐÁ NGỌC THEO MỆNH + Ý NGHĨA ĐÁ NGỌC (Duyên 2026-12-17) ──
// Nội dung do Duyên chốt. Đá theo hành bản mệnh; NGỌC (lam thủy, cẩm thạch, bích) không kén mệnh; 3 đá mệnh nào cũng đeo được: Hắc nguyệt quang, Opal, Tourmaline
// (riêng Tourmaline KHÔNG áp dụng với linh vật tỳ hưu, hồ ly — chỉ nhắc cho SALE, không đưa vào câu gửi khách). Tương hợp = đá cùng hành; tương sinh = đá của hành SINH RA mệnh.
// [tên hiển thị, ý nghĩa (câu gửi khách), [tên gõ không dấu để nhận câu hỏi ý nghĩa]]
var MENH_DA_ = {
  'Kim': [['Thạch anh trắng', 'Sắc trắng tinh khôi của thạch anh trắng gắn liền với sự sáng suốt, tinh thần thư thái và nguồn năng lượng hài hòa. Nhiều người tin dùng dòng đá này để hỗ trợ sự tập trung và cân bằng cảm xúc trong công việc lẫn cuộc sống.', ['thach anh trang']],
          ['Moonstone', 'Ánh xanh dịu nhẹ đặc trưng của Moonstone (đá mặt trăng) tượng trưng cho sự mềm mại, trực giác nhạy bén và cảm giác bình yên. Dòng đá này thường được ưa chuộng để hỗ trợ sự cân bằng cảm xúc và giữ tâm thế nhẹ nhàng.', ['moonstone', 'moon stone', 'da mat trang', 'moon']]],
  'Mộc': [['Thạch anh dâu xanh', 'Sắc xanh dịu của thạch anh dâu xanh gợi sự tươi mới và thư thái, hỗ trợ tinh thần nhẹ nhàng, thuận lợi trong giao tiếp và các mối quan hệ hằng ngày.', ['thach anh dau xanh']],
          ['Peridot', 'Sắc xanh ánh vàng rực rỡ của Peridot tượng trưng cho sức sống, sự khởi đầu thuận lợi và năng lượng tích cực, được nhiều người lựa chọn với mong cầu sự thuận lợi và phát triển.', ['peridot']],
          ['Tourmaline xanh', 'Tourmaline xanh mang ý nghĩa cân bằng, vững tâm và mang năng lượng mạnh mẽ, giúp người đeo đưa ra quyết định sáng suốt trong cuộc sống.', ['tourmaline xanh', 'tour xanh']]],
  'Thủy': [['Aquamarine', 'Sắc xanh biển trong trẻo của Aquamarine gắn liền với sự thanh mát, bình tâm và khả năng giao tiếp hài hòa, hỗ trợ người đeo giữ được sự điềm tĩnh.', ['aquamarine', 'aqua']],
           ['Thạch anh tóc đen', 'Thạch anh tóc đen mang sắc thái trầm ổn, tượng trưng cho sự vững vàng và hỗ trợ bảo vệ nguồn năng lượng tích cực, giúp tinh thần tập trung và kiên định hơn.', ['thach anh toc den']],
           ['Topaz', 'Topaz được nhiều người yêu thích với ý nghĩa đem đến sự sáng suốt, thuận lợi trong công việc và hỗ trợ thu hút những điều tốt đẹp.', ['topaz']],
           ['Sapphire', 'Thuộc nhóm đá quý cao cấp, Sapphire tượng trưng cho sự điềm tĩnh, trí tuệ và sự gắn kết bền lâu, thường được chọn cho các mong cầu về sự nghiệp và sự vững vàng.', ['sapphire', 'saphire', 'sapphia', 'saphia']]],
  'Hỏa': [['Thạch anh dâu hồng', 'Sắc hồng nhẹ nhàng của thạch anh dâu hồng gắn liền với sự ấm áp, dịu dàng, hỗ trợ các mối quan hệ gần gũi, gia đạo hòa thuận và sự cởi mở trong giao tiếp.', ['thach anh dau hong']],
          ['Ruby', 'Là dòng đá quý nổi bật với sắc đỏ rực rỡ, Ruby tượng trưng cho nhiệt huyết, tình yêu, sự tự tin và ý chí mạnh mẽ, hỗ trợ tinh thần quyết đoán trong công việc.', ['ruby']],
          ['Đá đào hoa', 'Dòng đá đào hoa được nhiều người lựa chọn với ý nghĩa hỗ trợ đường tình cảm, sự gắn kết và hài hòa trong các mối quan hệ đôi lứa.', ['da dao hoa', 'dao hoa']],
          ['Garnet', 'Sắc hồng, đỏ ấm áp của Garnet gắn liền với sự bền bỉ, năng lượng tích cực và tinh thần kiên trì theo đuổi mục tiêu.', ['garnet']]],
  'Thổ': [['Citrine', 'Sắc vàng ấm áp của Citrine tượng trưng cho sự tươi sáng, lạc quan và hỗ trợ thu hút sự thuận lợi trong công việc cũng như tài chính.', ['citrine', 'citrin']],
          ['Tourmaline vàng', 'Thuộc dòng đá cao cấp, Tourmaline vàng mang sắc thái ấm áp, hỗ trợ sự tự tin, cân bằng và giữ tinh thần vững vàng trong công việc.', ['tourmaline vang', 'tour vang']],
          ['Thạch anh khói', 'Sắc nâu khói trầm lắng của thạch anh khói tượng trưng cho sự ổn định, điềm tĩnh và hỗ trợ người đeo giữ sự tập trung, vững tâm trước áp lực.', ['thach anh khoi']],
          ['Thạch anh tóc vàng', 'Được ví như dòng đá "anh cả" trong họ thạch anh với sắc vàng nổi bật, thạch anh tóc vàng mang năng lượng tích cực, hỗ trợ sự tự tin, quyết đoán và thăng tiến trong công việc.', ['thach anh toc vang']]]
};
// Ngọc: không kén mệnh. [tên, [ý nghĩa 1, ý nghĩa 2], [tên gõ không dấu]]
var MENH_NGOC_ = [
  ['Ngọc lam thủy', ['Gắn liền với sắc xanh trời và mặt nước, ngọc lam thủy tượng trưng cho sự bình yên, chân thành, kết nối và bảo hộ. Nhiều nền văn hóa cổ đại xem đây là viên đá hộ mệnh giúp xua bớt năng lượng tiêu cực và giữ tinh thần thư thái.', 'Dòng năng lượng của ngọc lam thiên về sự êm dịu, cân bằng cảm xúc và hỗ trợ giao tiếp hài hòa, giúp người đeo điềm tĩnh trước áp lực.'], ['ngoc lam thuy', 'lam thuy', 'ngoc lam']],
  ['Ngọc cẩm thạch', ['Tượng trưng cho phú quý, sang trọng, vượng khí và sự thuận lợi trong công danh sự nghiệp. Đây là dòng ngọc thường gắn với hình ảnh sung túc và bản lĩnh.', 'Ngọc mang trường khí sắc nét, mạnh mẽ và thúc đẩy sự tự tin, giúp người đeo giữ sự minh mẫn khi đưa ra quyết định hoặc làm ăn, giao thương.'], ['ngoc cam thach', 'cam thach']],
  ['Ngọc bích', ['Ngọc bích nổi tiếng với sắc xanh trầm ấm hoặc xanh rêu mộc mạc, đại diện cho sự trường thọ, sự bền bỉ và đức hạnh. Trong văn hóa Á Đông, ngọc bích gắn liền với lối sống dưỡng sinh, bồi dưỡng nền tảng lâu dài.', 'Năng lượng của ngọc bích tạo cảm giác ấm áp, ổn định, hợp với người muốn giữ sự an yên, chăm sóc cơ thể.'], ['ngoc bich']]
];
// 3 đá mệnh nào cũng đeo được: [tên, [tên gõ không dấu], ý nghĩa (Duyên gửi 2026-12-17; Tourmaline là lời kể của em Hiền, giữ nguyên)]. Chỉ nêu ý nghĩa khi khách HỎI (không nằm trong câu gợi ý theo mệnh).
var MENH_DA_CHUNG_ = [['Hắc nguyệt quang', ['hac nguyet quang'], '• Sự trầm ổn và vững vàng: Sắc sẫm đặc trưng đem đến cảm giác sâu lắng, hỗ trợ tinh thần giữ được sự bình tĩnh và kiên định.\n• Trực giác và sự cân bằng nội tâm: Nhiều người lựa chọn dòng đá này để hỗ trợ lắng nghe trực giác và giữ nhịp cảm xúc hài hòa.\n• Sự bảo vệ năng lượng tích cực: Được ưa chuộng với ý nghĩa hỗ trợ duy trì nguồn năng lượng ổn định khi làm việc hoặc di chuyển.'], ['Opal', ['opal'], '• Sự tươi mới và sáng tạo: Ánh màu biến ảo đặc trưng gắn liền với sự linh hoạt, nguồn cảm hứng và tinh thần cởi mở.\n• Niềm vui và sự lạc quan: Thường được yêu thích vì sắc thái rực rỡ, hỗ trợ đem đến cảm giác nhẹ nhàng, phấn chấn trong cuộc sống.\n• Sự hài hòa trong các mối quan hệ: Nhiều người chọn Opal với mong cầu sự kết nối nhẹ nhàng và gắn bó thêm các mối quan hệ xung quanh.'], ['Tourmaline', ['tourmaline'], 'Tourmaline là dòng đá em Hiền đặc biệt yêu thích và gắn bó suốt hơn một thập kỷ. Em thích không chỉ vì màu sắc hay đường vân riêng biệt mà còn bởi cảm giác nó đem đến khi đeo.\nTourmaline thường được nhắc đến với năng lượng tích cực, sự cân bằng và thuận lợi. Mỗi viên em chọn đều được xem kỹ từ màu, vân đến tổng thể, gần như không viên nào giống hệt nhau nên khi hợp sẽ giống như một món đồ rất riêng.\nĐiều đặc biệt là cảm giác vững tâm khi đeo Tourmaline—như một điểm nhắc bình tĩnh mỗi khi đứng trước quyết định khó. Em hay đeo ở ngón trỏ hoặc ngón giữa; những lúc chuyện không như ý, em nhẹ nhàng xoay trên mặt nhẫn 9 vòng để chậm lại, hít thở, bình tĩnh nhìn nhận. Cuộc sống có lúc lên xuống, đôi khi chỉ cần một điểm tựa nhắc mình đừng vội, đừng loạn rồi sẽ tìm được cách.\nSau hơn một thập kỷ, Tourmaline vẫn luôn là dòng đá em Hiền giữ bên mình: mỗi viên một vẻ, một nét riêng, như người bạn đồng hành qua cả ngày vui lẫn ngày khó trong cuộc sống.']];
var MENH_DA_LUU_Y_ = 'Lưu ý cho sale: Tourmaline KHÔNG áp dụng với linh vật tỳ hưu, hồ ly.';
function menhDaNames_(arr){ var o = []; for (var i = 0; i < arr.length; i++) o.push(arr[i][0]); return o; }
// Gợi ý đá ngọc theo mệnh r (từ menhTinh_) → đoạn gửi khách: câu gợi ý (tương sinh / tương hợp / ngọc) + ý nghĩa từng đá được gợi ý + 3 đá mệnh nào cũng đeo được. opts.xungHo mặc định "chị".
function menhDaReply_(r, opts){
  if (!r || !r.ok || !MENH_DA_[r.hanh] || !MENH_DA_[r.hanhSinh]) return '';
  var xh = (opts && opts.xungHo) || 'chị';
  var sinh = MENH_DA_[r.hanhSinh], hop = MENH_DA_[r.hanh];
  var ngocNames = menhDaNames_(MENH_NGOC_).map(function(n, i){ return i ? n.charAt(0).toLowerCase() + n.slice(1) : n; });
  var s = 'Với mệnh của ' + xh + ' thì em khuyên mình nên lựa chọn màu đá tương sinh cho mình là: ' + menhDaNames_(sinh).join(', ') + ' hoặc ' + xh + ' đeo màu đá tương hợp: ' + menhDaNames_(hop).join(', ') +
    '. Hoặc ' + xh + ' đeo ngọc sẽ không kén mệnh ' + xh + ' nhé!\nNgọc bên em có: ' + ngocNames.join(', ') + ' ạ.\n\n💎 Ý nghĩa:';
  sinh.concat(hop).forEach(function(d){ s += '\n• ' + d[0] + ': ' + d[1]; });
  MENH_NGOC_.forEach(function(g){ s += '\n• ' + g[0] + ' (không kén mệnh): ' + g[1].join(' '); });
  s += '\n\nNgoài ra ' + menhDaNames_(MENH_DA_CHUNG_).join(', ') + ' thì mệnh nào cũng đeo được ạ.';
  return s;
}
// ── Hỏi Ý NGHĨA đá ngọc: "ý nghĩa thạch anh tóc vàng", "ngọc bích có tác dụng gì" ──
function menhDaFold_(t){ return String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase(); }
// Tìm các đá/ngọc được nhắc trong câu (theo thứ tự xuất hiện, alias DÀI nhận trước nên "tourmaline xanh" không bị tính thêm "tourmaline"). Trả [{ten, hanh ('' = ngọc/đá chung), kind:'da'|'ngoc'|'chung', y}].
function menhDaTim_(text){
  var f = ' ' + menhDaFold_(text).replace(/[^a-z0-9]+/g, ' ').trim() + ' ', all = [];
  Object.keys(MENH_DA_).forEach(function(h){ MENH_DA_[h].forEach(function(d){ all.push({ ten: d[0], hanh: h, kind: 'da', y: d[1], al: d[2] }); }); });
  MENH_NGOC_.forEach(function(g){ all.push({ ten: g[0], hanh: '', kind: 'ngoc', y: g[1].join(' '), al: g[2] }); });
  MENH_DA_CHUNG_.forEach(function(g){ all.push({ ten: g[0], hanh: '', kind: 'chung', y: g[2], al: g[1] }); });
  var pairs = []; all.forEach(function(e){ e.al.forEach(function(a){ pairs.push([a, e]); }); });
  pairs.sort(function(x, y){ return y[0].length - x[0].length; });
  var found = [];
  pairs.forEach(function(p){
    var needle = ' ' + p[0] + ' ', i = f.indexOf(needle);
    if (i < 0) return;
    f = f.slice(0, i) + ' ' + new Array(p[0].length + 1).join('#') + ' ' + f.slice(i + needle.length);   // che phần đã nhận để alias ngắn hơn không nhận lại
    if (found.every(function(x){ return x.e !== p[1]; })) found.push({ e: p[1], at: i });
  });
  found.sort(function(a, b){ return a.at - b.at; });
  return found.map(function(x){ return { ten: x.e.ten, hanh: x.e.hanh, kind: x.e.kind, y: x.e.y }; });
}
// Câu hỏi có phải đang hỏi Ý NGHĨA đá ngọc? (có tên đá/ngọc + từ hỏi ý nghĩa/tác dụng/hợp mệnh…) — tránh nhầm "giá nhẫn ruby", "tour Đà Lạt"
function menhDaHoi_(text){
  var f = menhDaFold_(text);
  if (!/\b(y nghia|nghia la gi|tac dung|cong dung|loi ich|mang lai|hop menh|hop voi menh|la gi|co gi|nghia)\b/.test(f)) return [];
  return menhDaTim_(text);
}
// Trả lời ý nghĩa cho danh sách đá/ngọc tìm được (menhDaTim_/menhDaHoi_). opts.xungHo mặc định "chị".
function menhDaYNghia_(list, opts){
  if (!list || !list.length) return '';
  var xh = (opts && opts.xungHo) || 'chị', out = ['Dạ ' + xh + ' ơi, em gửi ' + xh + ' ý nghĩa ạ:'];
  list.forEach(function(d){
    if (d.kind === 'ngoc') out.push('💎 ' + d.ten + ' (ngọc không kén mệnh): ' + d.y);
    else if (d.kind === 'chung') out.push('💎 ' + d.ten + ' (mệnh nào cũng đeo được):\n' + d.y);
    else out.push('💎 ' + d.ten + ' (đá hợp mệnh ' + d.hanh + '): ' + d.y);
  });
  return out.join('\n');
}
// Dùng cho sale (KHÔNG đưa vào câu gửi khách): có nhắc Tourmaline thì nhắc lưu ý tỳ hưu/hồ ly
function menhDaLuuY_(list){
  for (var i = 0; list && i < list.length; i++) if (/^Tourmaline/.test(list[i].ten)) return MENH_DA_LUU_Y_;
  return '';
}

// ── Admin sửa Ý NGHĨA đá/ngọc (Settings 'menhContentCfg') ──
// cfg = { da:{'Tên đá':'ý nghĩa'}, ngoc:{...}, chung:{...} } (server đã lọc từ cấm + tên lạ rồi mới đưa xuống). Áp lên BẢN MẶC ĐỊNH (chụp lần đầu) nên gọi lại nhiều lần/đổi cfg đều đúng; cfg rỗng = về mặc định. Tên so khớp không phân biệt hoa thường/dấu. Trả số mục đã áp.
var MENH_SNAP_ = null;
function menhSnap_(){ if (!MENH_SNAP_) MENH_SNAP_ = JSON.stringify({ da: MENH_DA_, ngoc: MENH_NGOC_, chung: MENH_DA_CHUNG_ }); return JSON.parse(MENH_SNAP_); }
// Danh mục BẢN MẶC ĐỊNH: [{kind:'da'|'ngoc'|'chung', ten, hanh ('' nếu ngọc/chung), y}] — để màn admin liệt kê + đối chiếu.
function menhCatalog_(){
  var s = menhSnap_(), out = [];
  Object.keys(s.da).forEach(function(h){ s.da[h].forEach(function(d){ out.push({ kind: 'da', ten: d[0], hanh: h, y: d[1] }); }); });
  s.ngoc.forEach(function(g){ out.push({ kind: 'ngoc', ten: g[0], hanh: '', y: g[1].join(' ') }); });
  s.chung.forEach(function(g){ out.push({ kind: 'chung', ten: g[0], hanh: '', y: g[2] }); });
  return out;
}
function menhApplyContent_(cfg){
  var s = menhSnap_(), n = 0; cfg = cfg || {};
  function pick(sec, ten){
    var m = cfg[sec]; if (!m || typeof m !== 'object') return '';
    var f = menhDaFold_(ten);
    for (var k in m) if (Object.prototype.hasOwnProperty.call(m, k) && menhDaFold_(k) === f) return String(m[k] == null ? '' : m[k]).trim().slice(0, 1500);
    return '';
  }
  Object.keys(s.da).forEach(function(h){ s.da[h].forEach(function(d){ var t = pick('da', d[0]); if (t) { d[1] = t; n++; } }); });
  s.ngoc.forEach(function(g){ var t = pick('ngoc', g[0]); if (t) { g[1] = [t]; n++; } });
  s.chung.forEach(function(g){ var t = pick('chung', g[0]); if (t) { g[2] = t; n++; } });
  MENH_DA_ = s.da; MENH_NGOC_ = s.ngoc; MENH_DA_CHUNG_ = s.chung;
  return n;
}
//>>> END js/79-b-menh-tinh.js

// ── Nội dung ý nghĩa đá/ngọc do admin sửa (CRM › Cấu hình › 🔮): getKnowledge.menhContent → menhApplyContent_. fetchFn() trả Promise<object getKnowledge | null>.
// Dùng ngay bản cache (chrome.storage.local 'pkMenhContent'), quá 30 phút mới hỏi lại; lỗi mạng/GAS cũ chưa có trường này = giữ bản đang có.
async function pkMenhLoadContent_(fetchFn) {
  var KEY = 'pkMenhContent', TTL = 30 * 60 * 1000, st = null;
  try { st = await new Promise(function (res) { chrome.storage.local.get([KEY], function (x) { res((x && x[KEY]) || null); }); }); } catch (e) { st = null; }
  if (st && st.v && typeof st.v === 'object') { try { menhApplyContent_(st.v); } catch (e1) {} if (typeof st.ts === 'number' && Date.now() - st.ts < TTL) return true; }
  var d = null; try { d = await fetchFn(); } catch (e2) { d = null; }
  if (d && d.menhContent && typeof d.menhContent === 'object' && !Array.isArray(d.menhContent)) {
    try { menhApplyContent_(d.menhContent); } catch (e3) { return false; }
    try { var o = {}; o[KEY] = { ts: Date.now(), v: d.menhContent }; chrome.storage.local.set(o); } catch (e4) {}
    return true;
  }
  return false;
}

// ── Xuất ra cho các file khác của extension (cùng thế giới content-script) ──
(function (root) { root.PkMenh = { parse: menhParse_, tinh: menhTinh_, reply: menhReply_, iso: menhIso_, daReply: menhDaReply_, daHoi: menhDaHoi_, daTim: menhDaTim_, daYNghia: menhDaYNghia_, daLuuY: menhDaLuuY_, apply: menhApplyContent_, loadContent: pkMenhLoadContent_ }; })(typeof window !== 'undefined' ? window : this);
