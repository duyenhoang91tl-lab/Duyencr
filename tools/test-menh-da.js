#!/usr/bin/env node
// Test 💎 gợi ý đá ngọc theo mệnh + ý nghĩa đá ngọc (js/79-b-menh-tinh.js, Duyên 2026-12-17). Chạy: node tools/test-menh-da.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const sb = {}; vm.createContext(sb); vm.runInContext(read('js/79-b-menh-tinh.js'), sb);
const BAN = { Kim: ['Thạch anh trắng', 'Moonstone'], Mộc: ['Thạch anh dâu xanh', 'Peridot', 'Tourmaline xanh'], Thủy: ['Aquamarine', 'Thạch anh tóc đen', 'Topaz', 'Sapphire'],
  Hỏa: ['Thạch anh dâu hồng', 'Ruby', 'Đá đào hoa', 'Garnet'], Thổ: ['Citrine', 'Tourmaline vàng', 'Thạch anh khói', 'Thạch anh tóc vàng'] };
const SINH = { Kim: 'Thổ', Mộc: 'Thủy', Thủy: 'Kim', Hỏa: 'Mộc', Thổ: 'Hỏa' };   // hành SINH RA mệnh
// năm đại diện mỗi hành (nạp âm): 1990 Thổ, 1984 Kim(Hải Trung Kim), 1985 Kim, 1986 Hỏa, 1988 Mộc, 1996 Thủy (Giản Hạ Thủy là 1996)
const YEAR = { Thổ: 1990, Kim: 1984, Hỏa: 1986, Mộc: 1988, Thủy: 1996 };
for (const h of Object.keys(YEAR)) {
  const r = sb.menhTinh_(YEAR[h]); ok(r.ok && r.hanh === h, 'năm ' + YEAR[h] + ' = mệnh ' + h);
  const t = sb.menhDaReply_(r, { xungHo: 'chị' });
  const sinhLine = 'đá tương sinh cho mình là: ' + BAN[SINH[h]].join(', ') + ' hoặc chị đeo màu đá tương hợp: ' + BAN[h].join(', ') + '. Hoặc chị đeo ngọc sẽ không kén mệnh chị nhé!';
  ok(t.startsWith('Với mệnh của chị thì em khuyên mình nên lựa chọn màu ' + sinhLine), h + ': câu gợi ý đúng mẫu Duyên (tương sinh = đá hành ' + SINH[h] + ', tương hợp = đá hành ' + h + ')');
  ok(t.includes('Ngọc bên em có: Ngọc lam thủy, ngọc cẩm thạch, ngọc bích ạ'), h + ': có dòng "Ngọc bên em có"');
  ok(BAN[h].concat(BAN[SINH[h]]).every((n) => t.includes('• ' + n + ':')), h + ': có ý nghĩa của MỌI đá được gợi ý');
  ok(['Ngọc lam thủy', 'Ngọc cẩm thạch', 'Ngọc bích'].every((n) => t.includes('• ' + n + ' (không kén mệnh)')), h + ': có ý nghĩa 3 ngọc');
  ok(t.includes('Hắc nguyệt quang, Opal, Tourmaline thì mệnh nào cũng đeo được'), h + ': nhắc 3 đá mệnh nào cũng đeo');
  ok(!/tỳ hưu|hồ ly/.test(t), h + ': câu gửi khách KHÔNG có lưu ý tỳ hưu/hồ ly (chỉ cho sale)');
  const other = Object.keys(BAN).filter((k) => k !== h && k !== SINH[h]).flatMap((k) => BAN[k]);
  ok(other.every((n) => !t.includes('• ' + n + ':')), h + ': KHÔNG liệt kê ý nghĩa đá của hành khác');
}
ok(sb.menhDaReply_(sb.menhTinh_(1990)).startsWith('Với mệnh của chị thì'), 'mặc định xưng hô chị (không còn anh/chị)');
ok(sb.menhDaReply_(null) === '' && sb.menhDaReply_({ ok: false }) === '', 'mệnh lỗi → rỗng');
// hỏi ý nghĩa
const H = (q) => sb.menhDaHoi_(q).map((x) => x.ten);
ok(JSON.stringify(H('ý nghĩa thạch anh tóc vàng là gì')) === '["Thạch anh tóc vàng"]', 'hỏi ý nghĩa thạch anh tóc vàng');
ok(JSON.stringify(H('Ngọc bích có tác dụng gì vậy')) === '["Ngọc bích"]', 'ngọc bích có tác dụng gì');
ok(JSON.stringify(H('ý nghĩa của tourmaline xanh')) === '["Tourmaline xanh"]', 'tourmaline xanh KHÔNG bị tính thêm Tourmaline chung');
ok(JSON.stringify(H('ý nghĩa tourmaline')) === '["Tourmaline"]', 'tourmaline chung');
ok(JSON.stringify(H('so sánh ý nghĩa ruby với garnet')) === '["Ruby","Garnet"]', 'nhiều đá: giữ thứ tự xuất hiện');
ok(JSON.stringify(H('y nghia saphire')) === '["Sapphire"]' && JSON.stringify(H('ý nghĩa citrin')) === '["Citrine"]' && JSON.stringify(H('y nghia da mat trang')) === '["Moonstone"]', 'gõ không dấu / chính tả khác: saphire, citrin, đá mặt trăng');
ok(JSON.stringify(H('ý nghĩa ngọc lam thuỷ')) === '["Ngọc lam thủy"]', 'ngọc lam thuỷ (dấu hỏi kiểu khác)');
ok(H('giá nhẫn ruby bao nhiêu').length === 0, 'hỏi GIÁ ruby không bị coi là hỏi ý nghĩa');
ok(H('tour Đà Lạt là gì').length === 0, '"tour" du lịch không nhầm tourmaline');
ok(H('ý nghĩa của thạch anh').length === 0, '"thạch anh" chung chung (không rõ loại) → không đoán');
ok(H('chào em').length === 0, 'câu thường không khớp');
const ls = sb.menhDaHoi_('ý nghĩa hắc nguyệt quang');
ok(ls.length === 1 && /Hắc nguyệt quang \(mệnh nào cũng đeo được\)/.test(sb.menhDaYNghia_(ls)) && /Sự trầm ổn và vững vàng/.test(sb.menhDaYNghia_(ls)) && !/đá hợp mệnh/.test(sb.menhDaYNghia_(ls)), 'hắc nguyệt quang: có ý nghĩa Duyên gửi, ghi mệnh nào cũng đeo được');
ok(/Sự tươi mới và sáng tạo/.test(sb.menhDaYNghia_(sb.menhDaHoi_('ý nghĩa opal'))) && /xoay trên mặt nhẫn 9 vòng/.test(sb.menhDaYNghia_(sb.menhDaHoi_('ý nghĩa tourmaline'))), 'opal + tourmaline (chung): đúng nội dung Duyên gửi');
ok(!/Sự trầm ổn|Sự tươi mới|9 vòng/.test(sb.menhDaReply_(sb.menhTinh_(1990))), 'câu gợi ý theo mệnh KHÔNG nhồi ý nghĩa 3 đá chung (chỉ khi khách hỏi)');
const yn = sb.menhDaYNghia_(sb.menhDaHoi_('ý nghĩa ngọc cẩm thạch và topaz'), { xungHo: 'chị' });
ok(/^Dạ chị ơi/.test(yn) && /Ngọc cẩm thạch \(ngọc không kén mệnh\): Tượng trưng cho phú quý/.test(yn) && /Topaz \(đá hợp mệnh Thủy\)/.test(yn), 'câu trả lời ý nghĩa: ngọc không kén mệnh, đá ghi rõ hợp mệnh nào');
ok(sb.menhDaYNghia_([]) === '', 'danh sách rỗng → rỗng');
// Duyên 2026-12-17: Mèo AI Pancake + CRM chỉ gọi khách là "chị", xưng "em" — KHÔNG anh/chị (câu mệnh, gợi ý đá, ý nghĩa đá/ngọc)
{
  const ym = sb.menhDaYNghia_(sb.menhDaHoi_('ý nghĩa thạch anh tóc vàng và ngọc bích'));
  ok(ym.startsWith('Dạ chị ơi, em gửi chị ý nghĩa ạ:') && !/\banh\b/.test(ym.replace(/thạch anh|"anh cả"/gi, '')), 'hỏi ý nghĩa đá/ngọc: mặc định "Dạ chị ơi, em gửi chị…", không có anh/chị');
  let bad = 0;
  for (let y = 1950; y <= 2010; y++) { const r = sb.menhTinh_(y); const t = sb.menhReply_(r) + '\n' + sb.menhDaReply_(r); if (/anh\/chị|\bDạ anh\b|của anh\b|\banh đeo/.test(t) || !/^Dạ chị /.test(t)) bad++; }
  ok(bad === 0, 'câu mệnh + gợi ý đá của 61 năm sinh đều xưng chị/em, không anh/chị');
  ok(/^Dạ anh sinh/.test(sb.menhReply_(sb.menhTinh_(1990), { xungHo: 'anh' })), 'vẫn cho sale CHỌN xưng "anh" thủ công khi khách là nam');
}
ok(/tỳ hưu/.test(sb.menhDaLuuY_(sb.menhDaHoi_('ý nghĩa tourmaline vàng'))) && sb.menhDaLuuY_(sb.menhDaHoi_('ý nghĩa ruby')) === '', 'lưu ý tỳ hưu/hồ ly CHỈ hiện khi nhắc tourmaline (cho sale)');
// bản sao trong 2 extension export đủ
for (const d of ['extension-pancake', 'extension-zalo']) {
  const s2 = { window: {} }; vm.createContext(s2); vm.runInContext(read(d + '/ai-menh-tinh.js'), s2); const P = s2.window.PkMenh;
  ok(['daReply', 'daHoi', 'daTim', 'daYNghia', 'daLuuY'].every((k) => typeof P[k] === 'function'), d + ': PkMenh có daReply/daHoi/daTim/daYNghia/daLuuY');
  ok(P.daReply(P.tinh(1990)) === sb.menhDaReply_(sb.menhTinh_(1990)), d + ': daReply cho kết quả y hệt CRM');
}
process.exit(bad ? 1 : 0);
