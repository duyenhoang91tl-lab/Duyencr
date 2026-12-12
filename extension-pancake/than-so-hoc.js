// 🔢 CHỈ SỐ (thần số học) — Duyên yêu cầu 2026-12-10. Thư viện THUẦN (không DOM/mạng), dùng chung 3 nơi: CRM (file này), extension Pancake AI + Zalo AI (bản sao NGUYÊN VĂN: extension-*/than-so-hoc.js — sửa 1 nơi phải sửa cả 3; tools/test-than-so-hoc.js kiểm tra 3 bản giống hệt nhau).
// Quy tắc (Duyên chỉnh 2026-12-12: "ngày cộng cụm vào một số duy nhất, tháng cũng vậy và năm cũng vậy; chỉ khi cộng vào số cuối cùng ra 11/22/33/44 mới giữ lại"):
//  • 3 CỤM ngày, tháng, năm: MỖI cụm cộng các chữ số lặp lại tới khi còn ĐÚNG 1 chữ số — KHÔNG giữ 11/22/33/44 ở từng cụm (kể cả ngày 22 → 4, năm 1993 → 22 → 4).
//  • CHỈ SỐ ĐƯỜNG ĐỜI = cộng 3 số đã rút; chỉ kết quả CUỐI này mới được giữ nguyên nếu ra 11, 22, 33 hoặc 44.
// Ví dụ: 29/03/1993 → ngày 2+9=11→1+1=2 · tháng 3 · năm 1+9+9+3=22→2+2=4 → đường đời 2+3+4 = 9.  29/09/1991 → ngày 2 · tháng 9 · năm 1+9+9+1=20→2 → 2+9+2 = 13 → 1+3 = 4.  15/12/1999 → ngày 6 · tháng 3 · năm 28→10→1 → 6+3+1 = 10 → 1.
var CHISO_GIU_ = [11, 22, 33, 44];
// NĂM XEM chỉ số năm (Duyên 2026-12-10: "chỉ số năm 2027"). Sang năm đổi số này ở CẢ 3 bản (hoặc truyền năm khác vào chiSoThanSo_).
var CHISO_NAM_XEM_ = 2027;
// Rút gọn 1 số nguyên dương: trả {v: kết quả cuối, chain: [số ban đầu, ..., kết quả]}.
function chiSoRut_(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  var chain = [n];
  while (n > 9 && CHISO_GIU_.indexOf(n) < 0) {
    var s = 0, t = String(n);
    for (var i = 0; i < t.length; i++) s += +t.charAt(i);
    n = s; chain.push(n);
  }
  return { v: n, chain: chain };
}
// Rút gọn HẾT về 1 chữ số (KHÔNG giữ 11/22/33/44) — dùng cho NĂM THẾ GIỚI: 2027 → 2+0+2+7 = 11 → 1+1 = 2.
function chiSoRutHet_(n) {
  n = Math.floor(Math.abs(Number(n) || 0));
  var chain = [n];
  while (n > 9) {
    var s = 0, t = String(n);
    for (var i = 0; i < t.length; i++) s += +t.charAt(i);
    n = s; chain.push(n);
  }
  return { v: n, chain: chain };
}
// Diễn giải các bước: [1993,22] → "1+9+9+3 = 22"; [28→10→1] → "1+9+9+9 = 28 → 2+8 = 10 → 1+0 = 1"; 1 chữ số → "3".
function chiSoBuoc_(chain) {
  if (chain.length < 2) return String(chain[0]);
  var out = [];
  for (var k = 0; k < chain.length - 1; k++) out.push(String(chain[k]).split('').join('+') + ' = ' + chain[k + 1]);
  return out.join(' → ');
}
function chiSoNgayHopLe_(d, m, y) {
  if (!(y >= 1900 && y <= 2999 && m >= 1 && m <= 12 && d >= 1)) return false;
  var dim = [31, ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  return d <= dim;
}
// Tính chỉ số từ ngày/tháng/năm (số). Trả {ok:true, ngay:{goc,v,chain,buoc}, thang:{…}, nam:{…}, duongDoi:{v,buoc}, namTheGioi:{goc,v,buoc}, namCaNhan:{nam,v,buoc}} hoặc {ok:false}.
//  • ngay/thang/nam: 3 cụm, mỗi cụm rút HẾT về 1 chữ số (không giữ 11/22/33/44).
//  • duongDoi (CHỈ SỐ ĐƯỜNG ĐỜI) = ngày + tháng + năm (3 số đã rút) rồi rút tiếp; KẾT QUẢ CUỐI ra 11/22/33/44 thì giữ. vd 2+3+4 = 9; 2+9+... = 11 (giữ).
//  • namTheGioi = năm xem (mặc định 2027) rút gọn HẾT về 1 chữ số (Duyên: "năm thế giới thì rút gọn lại") → 2027 = 2+0+2+7 = 11 → 1+1 = 2.
//  • namCaNhan (CHỈ SỐ NĂM 2027) = đường đời + năm thế giới rồi rút, giữ 11/22/33/44 như mọi kết quả khác. vd 9 + 2 = 11 (giữ 11); 6 + 2 = 8.
function chiSoThanSo_(d, m, y, namXem) {
  d = +d; m = +m; y = +y;
  if (!chiSoNgayHopLe_(d, m, y)) return { ok: false };
  var mk = function (g) { var r = chiSoRutHet_(g);   /* 3 cụm rút HẾT về 1 chữ số; chỉ đường đời bên dưới mới giữ 11/22/33/44 */ return { goc: g, v: r.v, chain: r.chain, buoc: chiSoBuoc_(r.chain) }; };
  var ng = mk(d), th = mk(m), na = mk(y);
  var tong = ng.v + th.v + na.v, dd = chiSoRut_(tong);
  var duongDoi = { v: dd.v, chain: dd.chain, buoc: ng.v + ' + ' + th.v + ' + ' + na.v + ' = ' + tong + (dd.chain.length > 1 ? ' → ' + chiSoBuoc_(dd.chain) : '') };
  var nx = +namXem || CHISO_NAM_XEM_, ntgR = chiSoRutHet_(nx), ntg = { goc: nx, v: ntgR.v, chain: ntgR.chain, buoc: chiSoBuoc_(ntgR.chain) };
  var tong2 = duongDoi.v + ntg.v, cn = chiSoRut_(tong2);
  var namCaNhan = { nam: nx, v: cn.v, chain: cn.chain, buoc: duongDoi.v + ' + ' + ntg.v + ' = ' + tong2 + (cn.chain.length > 1 ? ' → ' + chiSoBuoc_(cn.chain) : '') };
  return { ok: true, ngay: ng, thang: th, nam: na, duongDoi: duongDoi, namTheGioi: { goc: nx, v: ntg.v, chain: ntg.chain, buoc: ntg.buoc }, namCaNhan: namCaNhan };
}
// Từ chuỗi sinh nhật 'YYYY-MM-DD' (cột birthday; ô <input type=date>) hoặc 'DD/MM/YYYY' → kết quả như trên. Chỉ có năm ('1995') / rỗng / sai → {ok:false}.
function chiSoTuChuoi_(s) {
  s = String(s == null ? '' : s).trim();
  var a = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s);
  if (a) return chiSoThanSo_(+a[3], +a[2], +a[1]);
  var b = /^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})$/.exec(s);
  if (b) return chiSoThanSo_(+b[1], +b[2], +b[3]);
  return { ok: false };
}
// Khối HTML hiện dưới ô sinh nhật. Chưa đủ ngày/tháng/năm hoặc không hợp lệ → '' (không hiện gì).
function chiSoBoxHtml_(s) {
  var r = chiSoTuChuoi_(s);
  if (!r.ok) return '';
  var cum = function (ten, x) { return ten + ' <b>' + x.v + '</b>'; };
  return '<div style="font-weight:700;color:#7c3aed" title="Ngày + tháng + năm sinh, mỗi cụm cộng về đúng 1 chữ số">🔢 Chỉ số: ' + cum('Ngày', r.ngay) + ' · ' + cum('Tháng', r.thang) + ' · ' + cum('Năm', r.nam) + '</div>'
    + '<div style="color:#9ca3af;font-size:10px">Ngày ' + r.ngay.buoc + ' · Tháng ' + r.thang.buoc + ' · Năm ' + r.nam.buoc + '. Mỗi cụm cộng về 1 chữ số; chỉ kết quả cuối (đường đời) ra 11, 22, 33, 44 mới giữ.</div>'
    + '<div style="font-weight:700;color:#0f766e;margin-top:3px" title="Đường đời = ngày + tháng + năm sinh (đã rút) cộng lại rồi rút; ra 11/22/33/44 thì giữ">🛤 Chỉ số đường đời: <b>' + r.duongDoi.v + '</b></div>'
    + '<div style="color:#9ca3af;font-size:10px">' + r.duongDoi.buoc + '</div>'
    + '<div style="font-weight:700;color:#c2410c;margin-top:3px" title="Chỉ số năm = chỉ số đường đời + năm thế giới">📅 Chỉ số năm ' + r.namCaNhan.nam + ': <b>' + r.namCaNhan.v + '</b></div>'
    + '<div style="color:#9ca3af;font-size:10px">Đường đời ' + r.duongDoi.v + ' + năm thế giới ' + r.namTheGioi.goc + ' → ' + r.namTheGioi.v + ' (' + r.namTheGioi.buoc + '): ' + r.namCaNhan.buoc + '</div>';
}
// Tìm 1 ngày sinh đầy đủ ngay trong câu hỏi tự do ("chỉ số 15/03/1992", "sinh 1992-03-15 thì sao"): DD/MM/YYYY (/ . -) hoặc YYYY-MM-DD. Trả kết quả chiSoThanSo_ + {found:true,label:'DD/MM/YYYY'}; không thấy ngày → {ok:false, found:false}; thấy nhưng sai ngày (31/02…) → {ok:false, found:true}.
function chiSoTim_(text) {
  var s = String(text == null ? '' : text), d, m, y, a = /(?:^|[^\d])(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})(?!\d)/.exec(s);
  if (a) { d = +a[1]; m = +a[2]; y = +a[3]; }
  else { var b = /(?:^|[^\d])(\d{4})-(\d{1,2})-(\d{1,2})(?!\d)/.exec(s); if (!b) return { ok: false, found: false }; y = +b[1]; m = +b[2]; d = +b[3]; }
  var r = chiSoThanSo_(d, m, y); r.found = true;
  r.label = (d < 10 ? '0' : '') + d + '/' + (m < 10 ? '0' : '') + m + '/' + y;
  return r;
}
// Câu hỏi có nhắc "chỉ số" / "thần số (học)" (không phân biệt dấu/hoa thường)? Dùng ở nơi cần đoán ý (ô hỏi chung của Pancake AI).
function chiSoCoTuKhoa_(text) {
  var t = String(text == null ? '' : text).toLowerCase().replace(/đ/g, 'd');
  try { t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, ''); } catch (e) {}
  return /(^|[^a-z])(chi so|than so)([^a-z]|$)/.test(t);
}
// Văn bản thuần (CRM Trợ lý AI + Copy gửi khách): kết quả của chiSoTim_/chiSoThanSo_.
function chiSoText_(r) {
  if (!r || !r.ok) return '';
  return '🔢 Chỉ số' + (r.label ? ' — sinh ngày ' + r.label : '') + ':\n• Ngày ' + r.ngay.buoc +
    '\n• Tháng ' + r.thang.buoc +
    '\n• Năm ' + r.nam.buoc +
    '\n👉 Chỉ số: ' + r.ngay.v + ' · ' + r.thang.v + ' · ' + r.nam.v +
    '\n🛤 Chỉ số đường đời: ' + r.duongDoi.v + '  (' + r.duongDoi.buoc + ')' + (CHISO_GIU_.indexOf(r.duongDoi.v) >= 0 ? ' — kết quả cuối ra ' + r.duongDoi.v + ' nên giữ nguyên' : '') +
    '\n📅 Chỉ số năm ' + r.namCaNhan.nam + ': ' + r.namCaNhan.v + '  (đường đời ' + r.duongDoi.v + ' + năm thế giới ' + r.namTheGioi.goc + ' → ' + r.namTheGioi.v + ' [' + r.namTheGioi.buoc + ']: ' + r.namCaNhan.buoc + ')';
}
