#!/usr/bin/env node
// Test (2026-12-10): CHỈ SỐ thần số học — MỖI cụm ngày/tháng/năm cộng HẾT về 1 chữ số; chỉ KẾT QUẢ CUỐI (đường đời, chỉ số năm) ra 11/22/33/44 mới giữ (Duyên 2026-12-11). Chạy NGUYÊN các bản thư viện (CRM + extension Pancake + extension Zalo nếu đã có) và kiểm tra 3 bản GIỐNG HỆT nhau.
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
  ok(r.ok && r.ngay.v === 2 && r.thang.v === 3 && r.nam.v === 4 && r.ngay.buoc === '2+9 = 11 → 1+1 = 2' && r.nam.buoc === '1+9+9+3 = 22 → 2+2 = 4', '29/03/1993 → ngày 2 (29→11→2) · tháng 3 · năm 4 (1993→22→4), từng cụm KHÔNG dừng ở 11/22');
  r = L.chiSoThanSo_(15, 12, 1999);
  ok(r.ok && r.ngay.v === 6 && r.thang.v === 3 && r.nam.v === 1, '15/12/1999 → 6 · 3 · 1');
  r = L.chiSoThanSo_(22, 11, 2002);
  ok(r.ok && r.ngay.v === 4 && r.thang.v === 2 && r.nam.v === 4, '22/11/2002 → ngày 4 · tháng 2 · năm 4 (22 và 11 rút hết)');
  ok(r.nam.buoc === '2+0+0+2 = 4' && L.chiSoThanSo_(15, 12, 1999).nam.buoc === '1+9+9+9 = 28 → 2+8 = 10 → 1+0 = 1', 'diễn giải các bước đúng');
  ok(L.chiSoThanSo_(31, 4, 1990).ok === false && L.chiSoThanSo_(29, 2, 1900).ok === false && L.chiSoThanSo_(29, 2, 2000).ok === true && L.chiSoThanSo_(29, 2, 2023).ok === false, 'ngày không tồn tại / năm nhuận kiểm đúng');
  ok(L.chiSoThanSo_(1, 13, 1990).ok === false && L.chiSoThanSo_(0, 1, 1990).ok === false && L.chiSoThanSo_(1, 1, 1800).ok === false, 'tháng 13 / ngày 0 / năm <1900 không hợp lệ');
  ok(L.chiSoTuChuoi_('1993-03-29').nam.v === 4 && L.chiSoTuChuoi_('1993-3-9').ngay.v === 9, 'đọc YYYY-MM-DD (kể cả không đệm 0)');
  ok(L.chiSoTuChuoi_('29/03/1993').ngay.v === 2 && L.chiSoTuChuoi_('29.03.1993').thang.v === 3, 'đọc DD/MM/YYYY');
  ok(!L.chiSoTuChuoi_('1995').ok && !L.chiSoTuChuoi_('').ok && !L.chiSoTuChuoi_(null).ok && !L.chiSoTuChuoi_('abc').ok, 'chỉ có năm / rỗng / null / sai → không tính');
  ok(L.chiSoBoxHtml_('1995') === '' && L.chiSoBoxHtml_('') === '' && L.chiSoBoxHtml_('1995-02-31') === '', 'chưa đủ/ sai ngày → không hiện khối');
  const h = L.chiSoBoxHtml_('1993-03-29');
  ok(/Chỉ số: Ngày <b>2<\/b> · Tháng <b>3<\/b> · Năm <b>4<\/b>/.test(h) && /2\+9 = 11 → 1\+1 = 2/.test(h) && /1\+9\+9\+3 = 22 → 2\+2 = 4/.test(h), 'khối HTML đủ 3 số + cách tính');
  // tìm ngày trong câu hỏi tự do
  ok(L.chiSoTim_('chỉ số 29/03/1993 là gì').nam.v === 4 && L.chiSoTim_('chỉ số 29/03/1993').label === '29/03/1993', 'tìm DD/MM/YYYY trong câu hỏi');
  ok(L.chiSoTim_('sinh 1993-3-9 nhé').ngay.v === 9 && L.chiSoTim_('sinh 1993-3-9 nhé').label === '09/03/1993', 'tìm YYYY-MM-DD, nhãn đệm 0');
  ok(L.chiSoTim_('chỉ số 31/02/1990').found === true && L.chiSoTim_('chỉ số 31/02/1990').ok === false, 'ngày sai (31/02) → found nhưng không ok');
  ok(L.chiSoTim_('sinh năm 1990').found === false && L.chiSoTim_('giá nhẫn 12/2025').found === false && L.chiSoTim_('mã 123456789').found === false, 'không có ngày đầy đủ → không tìm thấy (năm / tháng-năm / số dài)');
  ok(L.chiSoCoTuKhoa_('Chỉ số 15/03/1992') && L.chiSoCoTuKhoa_('xem CHI SO than so hoc') && L.chiSoCoTuKhoa_('thần số học') && !L.chiSoCoTuKhoa_('giá nhẫn bạc') && !L.chiSoCoTuKhoa_('chỉ sốt'), 'nhận từ khoá "chỉ số/thần số" (bỏ dấu, không nhầm chữ khác)');
  const tx = L.chiSoText_(L.chiSoTim_('chỉ số 29/03/1993'));
  ok(/sinh ngày 29\/03\/1993/.test(tx) && /Ngày 2\+9 = 11 → 1\+1 = 2\n/.test(tx) && /Tháng 3\n/.test(tx) && /Năm 1\+9\+9\+3 = 22 → 2\+2 = 4\n/.test(tx) && /Chỉ số: 2 · 3 · 4/.test(tx) && !/giữ nguyên/.test(tx), 'văn bản trả lời đủ cách tính + dòng kết quả');
  ok(!/giữ nguyên/.test(L.chiSoText_(L.chiSoTim_('15/12/1999'))) && L.chiSoText_({ ok: false }) === '', 'không số giữ → không ghi "giữ nguyên"; kết quả sai → rỗng');
  // chỉ số đường đời + chỉ số năm 2027 (năm thế giới RÚT GỌN HẾT: 2027 → 11 → 2)
  r = L.chiSoThanSo_(29, 3, 1993);
  ok(r.duongDoi.v === 9 && r.duongDoi.buoc === '2 + 3 + 4 = 9', '29/03/1993: đường đời = 2+3+4 = 9');
  ok(r.namTheGioi.goc === 2027 && r.namTheGioi.v === 2 && r.namTheGioi.buoc === '2+0+2+7 = 11 → 1+1 = 2', 'năm thế giới 2027 rút gọn HẾT: 2+0+2+7 = 11 → 2 (không giữ 11)');
  ok(r.namCaNhan.nam === 2027 && r.namCaNhan.v === 11 && r.namCaNhan.buoc === '9 + 2 = 11' && r.namCaNhan.chain.length === 1, '29/03/1993: chỉ số năm 2027 = 9 + 2 = 11 (kết quả 11 giữ nguyên)');
  r = L.chiSoThanSo_(15, 12, 1999); ok(r.duongDoi.v === 1 && r.namCaNhan.v === 3 && r.namCaNhan.buoc === '1 + 2 = 3', '15/12/1999: đường đời 1 → năm 2027 = 1+2 = 3');
  r = L.chiSoThanSo_(22, 11, 2002); ok(r.duongDoi.v === 1 && r.duongDoi.buoc === '4 + 2 + 4 = 10 → 1+0 = 1' && r.namCaNhan.v === 3, '22/11/2002: 4+2+4 = 10 → 1; năm 2027 = 3');
  r = L.chiSoThanSo_(1, 1, 2000); ok(r.duongDoi.v === 4 && r.duongDoi.chain.length === 1 && r.duongDoi.buoc === '1 + 1 + 2 = 4' && r.namCaNhan.v === 6, '01/01/2000: tổng 4 là 1 chữ số → không có bước thừa; năm 2027 = 4+2 = 6');
  r = L.chiSoThanSo_(2, 2, 2000); ok(r.duongDoi.v === 6 && r.namCaNhan.v === 8, '02/02/2000: 2+2+2 = 6; năm 2027 = 6+2 = 8');
  r = L.chiSoThanSo_(9, 9, 2000); ok(r.duongDoi.v === 2 && r.duongDoi.buoc === '9 + 9 + 2 = 20 → 2+0 = 2' && r.namCaNhan.v === 4, '09/09/2000: 9+9+2 = 20 → 2; năm 2027 = 4');
  r = L.chiSoThanSo_(29, 9, 1991); ok(r.ngay.v === 2 && r.nam.v === 2 && r.duongDoi.v === 4 && r.duongDoi.buoc === '2 + 9 + 2 = 13 → 1+3 = 4' && r.namCaNhan.v === 6, '29/09/1991: 2+9+2 = 13 → 4 (cụm 11 KHÔNG được giữ); năm 2027 = 4+2 = 6');
  r = L.chiSoThanSo_(2, 3, 1995); ok(r.duongDoi.v === 11 && r.duongDoi.chain.length === 1 && r.duongDoi.buoc === '2 + 3 + 6 = 11' && r.namCaNhan.v === 4 && r.namCaNhan.buoc === '11 + 2 = 13 → 1+3 = 4', '02/03/1995: 2+3+6 = 11 → KẾT QUẢ CUỐI ra 11 nên GIỮ; năm 2027 = 11+2 = 13 → 4');
  r = L.chiSoThanSo_(9, 9, 2002); ok(r.duongDoi.v === 22 && r.duongDoi.buoc === '9 + 9 + 4 = 22' && r.namCaNhan.v === 6 && r.namCaNhan.buoc === '22 + 2 = 24 → 2+4 = 6', '09/09/2002: 9+9+4 = 22 → kết quả cuối ra 22 nên GIỮ; năm 2027 = 22+2 = 24 → 6');
  ok(/kết quả cuối ra 11 nên giữ nguyên/.test(L.chiSoText_(L.chiSoTim_('02/03/1995'))) && !/kết quả cuối/.test(L.chiSoText_(L.chiSoTim_('29/03/1993'))), 'văn bản: đường đời ra 11 → ghi "giữ nguyên" ở kết quả cuối; đường đời 9 → không ghi');
  { let badC = 0, badD = 0, n = 0, masters = {}; for (let y = 1900; y <= 2100; y++) for (let m = 1; m <= 12; m++) for (let d = 1; d <= 31; d++) { const q = L.chiSoThanSo_(d, m, y); if (!q.ok) continue; n++; if (![q.ngay.v, q.thang.v, q.nam.v].every((x) => x >= 1 && x <= 9)) badC++; if (!((q.duongDoi.v >= 1 && q.duongDoi.v <= 9) || q.duongDoi.v === 11 || q.duongDoi.v === 22)) badD++; if (q.duongDoi.v > 9) masters[q.duongDoi.v] = 1; }
    ok(n > 70000 && badC === 0, 'MỌI ngày 1900–2100 (' + n + ' ngày): cả 3 cụm ngày/tháng/năm đều là đúng 1 chữ số 1–9, không bao giờ ra 11/22/33/44'); ok(badD === 0 && Object.keys(masters).sort().join() === '11,22', 'đường đời chỉ là 1–9 hoặc 11/22 (33, 44 không thể ra vì tổng 3 số ≤ 27)'); }
  r = L.chiSoThanSo_(15, 3, 1992, 2028); ok(r.namTheGioi.v === 3 && r.namTheGioi.buoc === '2+0+2+8 = 12 → 1+2 = 3' && r.namCaNhan.nam === 2028, 'truyền năm xem khác (2028 → năm thế giới 12 → 3)');
  ok(L.chiSoRutHet_(11).v === 2 && L.chiSoRutHet_(22).v === 4 && L.chiSoRutHet_(33).v === 6 && L.chiSoRutHet_(44).v === 8 && L.chiSoRutHet_(7).v === 7, 'chiSoRutHet_ rút HẾT: 11→2, 22→4, 33→6, 44→8');
  // KẾT QUẢ CUỐI mới được giữ 11/22: 04/09/1989 → 4+9+9 = 22; 29/11/1996 → 2+2+7 = 11
  r = L.chiSoThanSo_(4, 9, 1989); ok(r.ngay.v === 4 && r.thang.v === 9 && r.nam.v === 9 && r.duongDoi.v === 22 && r.duongDoi.chain.length === 1 && r.duongDoi.buoc === '4 + 9 + 9 = 22' && r.namCaNhan.v === 6 && r.namCaNhan.buoc === '22 + 2 = 24 → 2+4 = 6', '04/09/1989: 4+9+9 = 22 là kết quả cuối → GIỮ 22; năm 2027 = 22+2 = 24 → 6');
  r = L.chiSoThanSo_(29, 11, 1996); ok(r.ngay.v === 2 && r.thang.v === 2 && r.nam.v === 7 && r.duongDoi.v === 11 && r.duongDoi.buoc === '2 + 2 + 7 = 11', '29/11/1996: 2+2+7 = 11 → GIỮ 11');
  ok(/kết quả cuối ra 22 nên giữ nguyên/.test(L.chiSoText_(L.chiSoThanSo_(4, 9, 1989))), 'văn bản ghi rõ đường đời 22 được giữ ở kết quả cuối');
  { let bad = 0, n = 0; for (let yy = 1900; yy <= 2100; yy++) for (let mm = 1; mm <= 12; mm++) for (let dd = 1; dd <= 31; dd++) { const x = L.chiSoThanSo_(dd, mm, yy); if (!x.ok) continue; n++; if (x.ngay.v > 9 || x.thang.v > 9 || x.nam.v > 9 || !(x.duongDoi.v <= 9 || x.duongDoi.v === 11 || x.duongDoi.v === 22) || x.namTheGioi.v !== 2) bad++; }
    ok(n > 70000 && bad === 0, 'mọi ngày 1900–2100 (' + n + ' ngày): ngày/tháng/năm luôn 1 chữ số; đường đời chỉ 1–9 hoặc 11/22; năm thế giới 2027 vẫn = 2'); }
  const hh = L.chiSoBoxHtml_('1993-03-29');
  ok(/Chỉ số đường đời: <b>9<\/b>/.test(hh) && /Chỉ số năm 2027: <b>11<\/b>/.test(hh) && /2 \+ 3 \+ 4 = 9/.test(hh) && /2\+0\+2\+7 = 11 → 1\+1 = 2/.test(hh), 'khối HTML có đường đời 9 + chỉ số năm 2027 = 11 + cách tính năm thế giới');
  const tx2 = L.chiSoText_(L.chiSoTim_('29/03/1993'));
  ok(/Chỉ số đường đời: 9 {2}\(2 \+ 3 \+ 4 = 9\)/.test(tx2) && /Chỉ số năm 2027: 11 /.test(tx2) && /năm thế giới 2027 → 2 \[2\+0\+2\+7 = 11 → 1\+1 = 2\]: 9 \+ 2 = 11/.test(tx2), 'văn bản trả lời có đường đời + chỉ số năm 2027 + năm thế giới rút gọn');
  if (f !== FILES[0][0]) ok(fs.readFileSync(path.join(root, f), 'utf8').replace(/^\/\/ 🔢 CHỈ SỐ.*\n/, '') === src0, 'giống hệt bản CRM (trừ dòng đầu chú thích)');
}
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL THAN-SO-HOC TESTS PASSED'); process.exit(bad ? 1 : 0);
