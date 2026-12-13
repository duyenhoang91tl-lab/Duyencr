// Test màn 🔮 Mệnh & chỉ số của viettat.html (?menh=1 — app Android mở trong bảng chọn viết tắt). Chạy: node tools/test-viettat-menh.js (cần jsdom)
const http = require('http'), fs = require('fs'), path = require('path');
const { JSDOM, ResourceLoader } = require('jsdom');
const root = path.join(__dirname, '..');
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(b); } }); });
srv.listen(0, async () => {
  const port = srv.address().port, base = 'http://127.0.0.1:' + port + '/';
  const dom = await JSDOM.fromURL(base + 'viettat.html?menh=1', { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true,
    beforeParse(w) { w.fetch = () => Promise.reject(new Error('no net')); w.scrollTo = () => {}; w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} })); } });
  await new Promise(r => setTimeout(r, 1500));
  const w = dom.window, d = w.document, $ = id => d.getElementById(id);
  const type = v => { $('mh-q').value = v; $('mh-q').dispatchEvent(new w.Event('input', { bubbles: true })); };
  ok(!$('mh-wrap').hidden, '?menh=1 mở thẳng màn Mệnh & chỉ số');
  ok(d.body.classList.contains('giaonly'), '?menh=1 ẩn phần viết tắt (giaonly)');
  ok($('mh-copy-m').disabled && $('mh-copy-c').disabled, 'chưa gõ gì → 2 nút chép bị khoá');
  type('1990');
  let t = $('mh-out').textContent;
  ok(/Mệnh Thổ/.test(t) && /Lộ Bàng Thổ/.test(t), 'năm 1990 → Mệnh Thổ – Lộ Bàng Thổ');
  ok(/Tương hợp/.test(t) && /Nên tránh/.test(t), 'có tương hợp / tương sinh / nên tránh');
  ok(/gõ đủ ngày/.test(t), 'chỉ có năm → nhắc gõ đủ ngày để xem chỉ số');
  ok(!$('mh-copy-m').disabled && $('mh-copy-c').disabled, 'chỉ năm → chép mệnh bật, chép chỉ số khoá');
  type('29/03/1993');
  t = $('mh-out').textContent;
  ok(/Đường đời: 9/.test(t), '29/03/1993 → đường đời 9 (đúng ví dụ Duyên trong js/79-c)');
  ok(/Chỉ số năm 2027: 11/.test(t), '29/03/1993 → chỉ số năm 2027 = 11 (9 + 2)');
  ok(/âm lịch/.test(t), 'có ngày đầy đủ → hiện ngày âm lịch');
  ok(!$('mh-copy-m').disabled && !$('mh-copy-c').disabled, 'đủ ngày → cả 2 nút chép bật');
  type('04/02/2000'); ok(/Canh Thìn|Kỷ Mão/.test($('mh-out').textContent) && /Kỷ Mão/.test($('mh-out').textContent), '04/02/2000 (trước Tết) → năm Kỷ Mão');
  type('31/02/1990'); ok(/không hợp lệ|Chưa hiểu/.test($('mh-out').textContent) && $('mh-copy-m').disabled, 'ngày không tồn tại → báo lỗi, khoá nút chép');
  type('abc'); ok(/Chưa hiểu/.test($('mh-out').textContent), 'gõ linh tinh → báo chưa hiểu');
  let copied = ''; w.navigator.clipboard = { writeText: x => { copied = x; return Promise.resolve(); } };
  type('15/03/1990'); $('mh-copy-m').click(); await new Promise(r => setTimeout(r, 50));
  ok(/mệnh/.test(copied) && /Dạ/.test(copied), 'bấm Chép mệnh → câu trả lời khách sẵn gửi');
  $('mh-copy-c').click(); await new Promise(r => setTimeout(r, 50));
  ok(/Chỉ số/.test(copied) && /đường đời/i.test(copied), 'bấm Chép chỉ số → văn bản chỉ số');
  $('mh-close').click(); ok($('mh-wrap').hidden, 'Đóng → ẩn màn');
  console.log(bad ? '\n' + bad + ' LỖI' : '\nĐẠT'); srv.close(); process.exit(bad ? 1 : 0);
});
