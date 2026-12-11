#!/usr/bin/env node
// Test (2026-12-10): CHỈ SỐ thần số học — mỗi cụm ngày/tháng/năm cộng về 1 số, giữ nguyên 11/22/33/44. Chạy NGUYÊN các bản thư viện (CRM + extension Pancake + extension Zalo nếu đã có) và kiểm tra 3 bản GIỐNG HỆT nhau.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
const FILES = [['js/79-c-than-so-hoc.js', true], ['extension-pancake/than-so-hoc.js', false], ['extension-zalo/than-so-hoc.js', false]].filter((f) => f[1] || fs.existsSync(path.join(root, f[0])));
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const load = (f) => { const ctx = {}; vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8') + '\nthis.__x={chiSoRutHet_,chiSoRut_,chiSoThanSo_,chiSoTuChuoi_,chiSoBoxHtml_,chiSoBuoc_,chiSoTim_,chiSoCoTuKhoa_,chiSoText_};', ctx); return ctx.__x; };
const src0 = fs.readFileSync(path.join(root, FILES[0][0]), 'utf8').replace(/^\/\/ 🔢 CHỈ SỐ.*\n/, '');
for (const [f] of FILES) {
  const L = load(f); console.log('--', f);
  const v = (n) => L.chiSoRut_(n).v;
  ok(v(5) === 5 && v(9) === 9, 'số 1 chữ số giữ nguyên');
  ok(v(10) === 1 && v(18) === 9 && v(19) === 1, '10→1, 18→9, 19→10→1');
  ok(v(11) === 11 && v(22) === 22 && v(33) === 33 && v(44) === 44, '11 22 33 44 giữ nguyên (số ban đầu)');
  ok(v(29) === 11 && v(38) === 11 && v(2009) === 11, '29→2+9=11, 38→3+8=11, 2009→11 dừng ở 11');
  ok(v(1993) === 22 && v(1984) === 22, '1993→22, 1984→22 (dừng ở 22)');
  ok(v(1999) === 1 && L.chiSoRut_(1999).chain.join('>') === '1999>28>10>1', '1999→28→10→1 (28 không phải số giữ)');
  ok(v(55) === 1 && v(66) === 3 && v(30) === 3 && v(31) === 4, '55→10→1, 66→12→3, 30→3, 31→4');
  ok(v(2024) === 8 && v(2000) === 2, '2024→8, 2000→2');
  ok(L.chiSoRut_(33).chain.length === 1, 'số giữ nguyên → chain chỉ 1 phần tử');
  let r = L.chiSoThanSo_(29, 3, 1993);
  ok(r.ok && r.ngay.v === 11 && r.thang.v === 3 && r.nam.v === 22, '29/03/1993 → ngày 11 · tháng 3 · năm 22');
  r = L.chiSoThanSo_(15, 12, 1999);
  ok(r.ok && r.ngay.v === 6 && r.thang.v === 3 && r.nam.v === 1, '15/12/1999 → 6 · 3 · 1');
  r = L.chiSoThanSo_(22, 11, 2002);
  ok(r.ok && r.ngay.v === 22 && r.thang.v === 11 && r.nam.v === 4, '22/11/2002 → ngày 22 (giữ) · tháng 11 (giữ) · năm 4');
  ok(r.nam.buoc === '2+0+0+2 = 4' && L.chiSoThanSo_(15, 12, 1999).nam.buoc === '1+9+9+9 = 28 → 2+8 = 10 → 1+0 = 1', 'diễn giải các bước đúng');
  ok(L.chiSoThanSo_(31, 4, 1990).ok === false && L.chiSoThanSo_(29, 2, 1900).ok === false && L.chiSoThanSo_(29, 2, 2000).ok === true && L.chiSoThanSo_(29, 2, 2023).ok === false, 'ngày không tồn tại / năm nhuận kiểm đúng');
  ok(L.chiSoThanSo_(1, 13, 1990).ok === false && L.chiSoThanSo_(0, 1, 1990).ok === false && L.chiSoThanSo_(1, 1, 1800).ok === false, 'tháng 13 / ngày 0 / năm <1900 không hợp lệ');
  ok(L.chiSoTuChuoi_('1993-03-29').nam.v === 22 && L.chiSoTuChuoi_('1993-3-9').ngay.v === 9, 'đọc YYYY-MM-DD (kể cả không đệm 0)');
  ok(L.chiSoTuChuoi_('29/03/1993').ngay.v === 11 && L.chiSoTuChuoi_('29.03.1993').thang.v === 3, 'đọc DD/MM/YYYY');
  ok(!L.chiSoTuChuoi_('1995').ok && !L.chiSoTuChuoi_('').ok && !L.chiSoTuChuoi_(null).ok && !L.chiSoTuChuoi_('abc').ok, 'chỉ có năm / rỗng / null / sai → không tính');
  ok(L.chiSoBoxHtml_('1995') === '' && L.chiSoBoxHtml_('') === '' && L.chiSoBoxHtml_('1995-02-31') === '', 'chưa đủ/ sai ngày → không hiện khối');
  const h = L.chiSoBoxHtml_('1993-03-29');
  ok(/Chỉ số: Ngày <b>11<\/b> · Tháng <b>3<\/b> · Năm <b>22<\/b>/.test(h) && /2\+9 = 11/.test(h) && /1\+9\+9\+3 = 22/.test(h), 'khối HTML đủ 3 số + cách tính');
  // tìm ngày trong câu hỏi tự do
  ok(L.chiSoTim_('chỉ số 29/03/1993 là gì').nam.v === 22 && L.chiSoTim_('chỉ số 29/03/1993').label === '29/03/1993', 'tìm DD/MM/YYYY trong câu hỏi');
  ok(L.chiSoTim_('sinh 1993-3-9 nhé').ngay.v === 9 && L.chiSoTim_('sinh 1993-3-9 nhé').label === '09/03/1993', 'tìm YYYY-MM-DD, nhãn đệm 0');
  ok(L.chiSoTim_('chỉ số 31/02/1990').found === true && L.chiSoTim_('chỉ số 31/02/1990').ok === false, 'ngày sai (31/02) → found nhưng không ok');
  ok(L.chiSoTim_('sinh năm 1990').found === false && L.chiSoTim_('giá nhẫn 12/2025').found === false && L.chiSoTim_('mã 123456789').found === false, 'không có ngày đầy đủ → không tìm thấy (năm / tháng-năm / số dài)');
  ok(L.chiSoCoTuKhoa_('Chỉ số 15/03/1992') && L.chiSoCoTuKhoa_('xem CHI SO than so hoc') && L.chiSoCoTuKhoa_('thần số học') && !L.chiSoCoTuKhoa_('giá nhẫn bạc') && !L.chiSoCoTuKhoa_('chỉ sốt'), 'nhận từ khoá "chỉ số/thần số" (bỏ dấu, không nhầm chữ khác)');
  const tx = L.chiSoText_(L.chiSoTim_('chỉ số 29/03/1993'));
  ok(/sinh ngày 29\/03\/1993/.test(tx) && /Ngày 2\+9 = 11 \(giữ nguyên 11\)/.test(tx) && /Tháng 3\n/.test(tx) && /Năm 1\+9\+9\+3 = 22 \(giữ nguyên 22\)/.test(tx) && /Chỉ số: 11 · 3 · 22/.test(tx), 'văn bản trả lời đủ cách tính + dòng kết quả');
  ok(!/giữ nguyên/.test(L.chiSoText_(L.chiSoTim_('15/12/1999'))) && L.chiSoText_({ ok: false }) === '', 'không số giữ → không ghi "giữ nguyên"; kết quả sai → rỗng');
  // chỉ số đường đời + chỉ số năm 2027 (năm thế giới RÚT GỌN HẾT: 2027 → 11 → 2)
  r = L.chiSoThanSo_(29, 3, 1993);
  ok(r.duongDoi.v === 9 && r.duongDoi.buoc === '11 + 3 + 22 = 36 → 3+6 = 9', '29/03/1993: đường đời = 11+3+22 = 36 → 9');
  ok(r.namTheGioi.goc === 2027 && r.namTheGioi.v === 2 && r.namTheGioi.buoc === '2+0+2+7 = 11 → 1+1 = 2', 'năm thế giới 2027 rút gọn HẾT: 2+0+2+7 = 11 → 2 (không giữ 11)');
  ok(r.namCaNhan.nam === 2027 && r.namCaNhan.v === 11 && r.namCaNhan.buoc === '9 + 2 = 11' && r.namCaNhan.chain.length === 1, '29/03/1993: chỉ số năm 2027 = 9 + 2 = 11 (kết quả 11 giữ nguyên)');
  r = L.chiSoThanSo_(15, 12, 1999); ok(r.duongDoi.v === 1 && r.namCaNhan.v === 3 && r.namCaNhan.buoc === '1 + 2 = 3', '15/12/1999: đường đời 1 → năm 2027 = 1+2 = 3');
  r = L.chiSoThanSo_(22, 11, 2002); ok(r.duongDoi.v === 1 && r.duongDoi.buoc === '22 + 11 + 4 = 37 → 3+7 = 10 → 1+0 = 1' && r.namCaNhan.v === 3, '22/11/2002: 22+11+4 = 37 → 10 → 1; năm 2027 = 3');
  r = L.chiSoThanSo_(1, 1, 2000); ok(r.duongDoi.v === 4 && r.duongDoi.chain.length === 1 && r.duongDoi.buoc === '1 + 1 + 2 = 4' && r.namCaNhan.v === 6, '01/01/2000: tổng 4 là 1 chữ số → không có bước thừa; năm 2027 = 4+2 = 6');
  r = L.chiSoThanSo_(2, 2, 2000); ok(r.duongDoi.v === 6 && r.namCaNhan.v === 8, '02/02/2000: 2+2+2 = 6; năm 2027 = 6+2 = 8');
  r = L.chiSoThanSo_(9, 9, 2000); ok(r.duongDoi.v === 2 && r.duongDoi.buoc === '9 + 9 + 2 = 20 → 2+0 = 2' && r.namCaNhan.v === 4, '09/09/2000: 9+9+2 = 20 → 2; năm 2027 = 4');
  r = L.chiSoThanSo_(29, 9, 1991); ok(r.duongDoi.v === 22 && r.duongDoi.chain.length === 1 && r.duongDoi.buoc === '11 + 9 + 2 = 22' && r.namCaNhan.v === 6 && r.namCaNhan.buoc === '22 + 2 = 24 → 2+4 = 6', '29/09/1991: tổng 11+9+2 = 22 giữ nguyên; năm 2027 = 22+2 = 24 → 6');
  r = L.chiSoThanSo_(15, 3, 1992, 2028); ok(r.namTheGioi.v === 3 && r.namTheGioi.buoc === '2+0+2+8 = 12 → 1+2 = 3' && r.namCaNhan.nam === 2028, 'truyền năm xem khác (2028 → năm thế giới 12 → 3)');
  ok(L.chiSoRutHet_(11).v === 2 && L.chiSoRutHet_(22).v === 4 && L.chiSoRutHet_(33).v === 6 && L.chiSoRutHet_(44).v === 8 && L.chiSoRutHet_(7).v === 7, 'chiSoRutHet_ rút HẾT: 11→2, 22→4, 33→6, 44→8');
  const hh = L.chiSoBoxHtml_('1993-03-29');
  ok(/Chỉ số đường đời: <b>9<\/b>/.test(hh) && /Chỉ số năm 2027: <b>11<\/b>/.test(hh) && /11 \+ 3 \+ 22 = 36/.test(hh) && /2\+0\+2\+7 = 11 → 1\+1 = 2/.test(hh), 'khối HTML có đường đời 9 + chỉ số năm 2027 = 11 + cách tính năm thế giới');
  const tx2 = L.chiSoText_(L.chiSoTim_('29/03/1993'));
  ok(/Chỉ số đường đời: 9 {2}\(11 \+ 3 \+ 22 = 36 → 3\+6 = 9\)/.test(tx2) && /Chỉ số năm 2027: 11 /.test(tx2) && /năm thế giới 2027 → 2 \[2\+0\+2\+7 = 11 → 1\+1 = 2\]: 9 \+ 2 = 11/.test(tx2), 'văn bản trả lời có đường đời + chỉ số năm 2027 + năm thế giới rút gọn');
  if (f !== FILES[0][0]) ok(fs.readFileSync(path.join(root, f), 'utf8').replace(/^\/\/ 🔢 CHỈ SỐ.*\n/, '') === src0, 'giống hệt bản CRM (trừ dòng đầu chú thích)');
}
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL THAN-SO-HOC TESTS PASSED'); process.exit(bad ? 1 : 0);
