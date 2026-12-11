// 🔢 CHỈ SỐ (thần số học) — Duyên yêu cầu 2026-12-10. Thư viện THUẦN (không DOM/mạng), dùng chung 3 nơi: CRM (file này), extension Pancake AI + Zalo AI (bản sao NGUYÊN VĂN: extension-*/than-so-hoc.js — sửa 1 nơi phải sửa cả 3; tools/test-than-so-hoc.js kiểm tra 3 bản giống hệt nhau).
// Quy tắc: ngày sinh tách 3 CỤM — ngày, tháng, năm. Mỗi cụm cộng các chữ số lặp lại tới khi còn 1 chữ số; nếu gặp 11, 22, 33 hoặc 44 (kể cả ngay số ban đầu, vd ngày 22, năm 1993 → 22) thì DỪNG và giữ nguyên.
// Ví dụ: 29/03/1993 → ngày 2+9=11 (giữ) · tháng 3 · năm 1+9+9+3=22 (giữ).  15/12/1999 → ngày 1+5=6 · tháng 1+2=3 · năm 1+9+9+9=28→2+8=10→1+0=1.
var CHISO_GIU_ = [11, 22, 33, 44];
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
// Tính chỉ số từ ngày/tháng/năm (số). Trả {ok:true, ngay:{goc,v,chain,buoc}, thang:{…}, nam:{…}} hoặc {ok:false}.
function chiSoThanSo_(d, m, y) {
  d = +d; m = +m; y = +y;
  if (!chiSoNgayHopLe_(d, m, y)) return { ok: false };
  var mk = function (g) { var r = chiSoRut_(g); return { goc: g, v: r.v, chain: r.chain, buoc: chiSoBuoc_(r.chain) }; };
  return { ok: true, ngay: mk(d), thang: mk(m), nam: mk(y) };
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
  return '<div style="font-weight:700;color:#7c3aed" title="Ngày + tháng + năm sinh, mỗi cụm cộng về 1 số (giữ nguyên 11, 22, 33, 44)">🔢 Chỉ số: ' + cum('Ngày', r.ngay) + ' · ' + cum('Tháng', r.thang) + ' · ' + cum('Năm', r.nam) + '</div>'
    + '<div style="color:#9ca3af;font-size:10px">Ngày ' + r.ngay.buoc + ' · Tháng ' + r.thang.buoc + ' · Năm ' + r.nam.buoc + '. Gặp 11, 22, 33, 44 thì giữ nguyên.</div>';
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
  return '🔢 Chỉ số' + (r.label ? ' — sinh ngày ' + r.label : '') + ':\n• Ngày ' + r.ngay.buoc + (r.ngay.chain.length > 1 && CHISO_GIU_.indexOf(r.ngay.v) >= 0 ? ' (giữ nguyên ' + r.ngay.v + ')' : '') +
    '\n• Tháng ' + r.thang.buoc + (r.thang.chain.length > 1 && CHISO_GIU_.indexOf(r.thang.v) >= 0 ? ' (giữ nguyên ' + r.thang.v + ')' : '') +
    '\n• Năm ' + r.nam.buoc + (r.nam.chain.length > 1 && CHISO_GIU_.indexOf(r.nam.v) >= 0 ? ' (giữ nguyên ' + r.nam.v + ')' : '') +
    '\n👉 Chỉ số: ' + r.ngay.v + ' · ' + r.thang.v + ' · ' + r.nam.v;
}
