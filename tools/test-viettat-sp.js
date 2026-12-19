// Test màn 🛍️ Thông tin sản phẩm của viettat.html (?sp=1 — app Android mở tab "Thông tin SP"). Chạy: node tools/test-viettat-sp.js (cần jsdom)
const http = require('http'), fs = require('fs'), path = require('path');
const { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); } else { r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' }); r.end(b); } }); });
const ITEMS = [
  { row: 5, stt: 1, group: 'NHÓM CHỦ LỰC 2027', name: 'Nhẫn Kim Cát 2027', priceK: 5350, priceText: '', mean: 'Vàng 10K kết hợp ngọc bích.', ask: 'Chị đang muốn mở rộng?', msg: 'Nhẫn Kim Cát 2027 kết hợp 3 biểu tượng…', folder: '', hid: 'TRANG SỨC NHẪN KIM TIỀN|VẠN LỘC', img: 1 },
  { row: 6, stt: 2, group: 'NHÓM CHỦ LỰC 2027', name: 'Lắc Kim Như Ý: · Bạc', priceK: 2500, priceText: '', mean: 'Dạ, mẫu lắc…', ask: '', msg: 'Dạ, mẫu lắc Kim Như Ý…', folder: 'https://drive.google.com/drive/folders/x', hid: '', img: 0 },
  { row: 7, stt: 16, group: 'NHÓM TỲ HƯU', name: 'Nhẫn Kim Phú Quý 10K', priceK: 0, priceText: '5.250.000 (Ngón út)\n5.550.000 (ngón thường)', mean: '', ask: '', msg: '', folder: '', hid: '' },
  { row: 8, stt: 19, group: 'NHÓM TỲ HƯU', name: 'Tỳ hưu: Aqua, <b>Hắc</b> nguyệt quang', priceK: 6150, priceText: '', mean: 'Tỳ hưu từ lâu…', ask: '', msg: 'Tỳ hưu là mẫu chủ lực…', folder: '', hid: '' }
];
const calls = [];
srv.listen(0, async () => {
  const base = 'http://127.0.0.1:' + srv.address().port + '/';
  const dom = await JSDOM.fromURL(base + 'viettat.html?sp=1', { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true,
    beforeParse(w) {
      w.scrollTo = () => {}; w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, removeListener() {} }));
      w.fetch = (u) => { calls.push(String(u)); u = String(u);
        if (/action=spInfoImage/.test(u)) { const row = +/row=(\d+)/.exec(u)[1], k = +/k=(\d+)/.exec(u)[1];
          if (row === 7) return Promise.resolve({ json: () => ({ ok: false, code: 'NOIMG', n: 0, error: 'chua co anh' }) });
          return Promise.resolve({ json: () => ({ ok: true, row, k, n: row === 6 ? 2 : 1, base64: Buffer.from('IMG' + row + '-' + k).toString('base64'), mimeType: 'image/png' }) }); }
        if (/action=spInfo/.test(u)) return Promise.resolve({ json: () => ({ ok: true, items: JSON.parse(JSON.stringify(ITEMS)) }) });
        return Promise.reject(new Error('no net')); };
    } });
  await new Promise(r => setTimeout(r, 1500));
  const w = dom.window, d = w.document, $ = id => d.getElementById(id), tick = ms => new Promise(r => setTimeout(r, ms || 60));
  const type = v => { $('sp-q').value = v; $('sp-q').dispatchEvent(new w.Event('input', { bubbles: true })); };
  ok(!$('sp-wrap').hidden && d.body.classList.contains('giaonly'), '?sp=1 mở thẳng màn Thông tin sản phẩm, ẩn phần viết tắt');
  ok(calls.filter(u => /action=spInfo$|action=spInfo&|action=spInfo$/.test(u) || /action=spInfo(?!Image)/.test(u)).length === 1, 'tải spInfo đúng 1 lần');
  w.spClose(); w.spOpen(); await tick(200);
  ok(calls.filter(u => /action=spInfo(?!Image)/.test(u)).length === 1, 'đóng rồi mở lại màn → KHÔNG tải lại spInfo (dùng bản đã nhớ)');
  const rows = () => [...d.querySelectorAll('#sp-res [data-sprow]')];
  ok(rows().length === 4 && /NHÓM CHỦ LỰC 2027/.test($('sp-res').textContent) && /NHÓM TỲ HƯU/.test($('sp-res').textContent), 'chưa gõ → liệt kê tất cả, có tiêu đề nhóm');
  ok(/5\.350\.000đ/.test(rows()[0].textContent) && /5\.250\.000 \(Ngón út\)/.test(rows()[2].textContent), 'giá nghìn đồng → 5.350.000đ; giá chữ hiện nguyên (dòng đầu)');
  type('kim cat'); ok(rows().length === 1 && /Kim Cát/.test(rows()[0].textContent), 'gõ không dấu "kim cat" → 1 kết quả');
  type('kim'); ok(rows().length === 3, '"kim" → 3 dòng (Kim Cát, Kim Như Ý, Kim Phú Quý)');
  type('ty huu aqua'); ok(rows().length === 1, 'mọi từ gõ phải có trong tên');
  ok(!d.querySelector('#sp-res b') && /&lt;b&gt;|<b>Hắc/.test($('sp-res').textContent + $('sp-res').innerHTML), 'tên sản phẩm được escape (không chèn HTML)');
  type('xyz'); ok(/Không có sản phẩm khớp/.test($('sp-res').textContent), 'không khớp → báo');
  type('kim cat'); rows()[0].querySelector('.rh').click(); await tick(300);
  ok(/Ý nghĩa nên nói/.test($('sp-res').textContent) && /Câu hỏi gợi mở/.test($('sp-res').textContent) && /Tin nhắn mẫu/.test($('sp-res').textContent), 'bấm dòng → mở chi tiết: Ý nghĩa / Câu hỏi gợi mở / Tin nhắn mẫu');
  ok(d.querySelector('[data-spimg="5"] img') && Buffer.from(d.querySelector('[data-spimg="5"] img').src.split(',')[1], 'base64').toString() === 'IMG5-0', 'hiện ảnh sản phẩm (spInfoImage row=5 k=0)');
  ok(!d.querySelector('[data-spnav]'), 'chỉ 1 ảnh → không có nút ‹ ›');
  let copied = []; w.navigator.clipboard = { writeText: x => { copied.push(x); return Promise.resolve(true); } };
  d.querySelector('[data-spcopy="msg"]').click(); await tick(); ok(copied[0] === 'Nhẫn Kim Cát 2027 kết hợp 3 biểu tượng…', 'Chép tin nhắn mẫu → đúng nội dung tin nhắn mẫu');
  d.querySelector('[data-spcopy="mean"]').click(); await tick(); ok(copied[1] === 'Vàng 10K kết hợp ngọc bích.', 'Chép ý nghĩa → đúng nội dung ý nghĩa');
  type('lac kim'); rows()[0].querySelector('.rh').click(); await tick(300);
  ok(d.querySelector('[data-spnav]') && /1\/2/.test($('sp-res').textContent), 'dòng có 2 ảnh → hiện ‹ 1/2 ›');
  d.querySelector('[data-spnav="1"]').click(); await tick(300);
  ok(Buffer.from(d.querySelector('[data-spimg="6"] img').src.split(',')[1], 'base64').toString() === 'IMG6-1' && /2\/2/.test($('sp-res').textContent), 'bấm › → ảnh thứ 2, hiện 2/2');
  ok(!d.querySelector('[data-spcopy="ask"]'), 'ô trống thì không có khối (dòng Lắc không có câu hỏi gợi mở)');
  type('phu quy'); rows()[0].querySelector('.rh').click(); await tick(300);
  ok(/chưa có nội dung tư vấn/.test($('sp-res').textContent) && d.querySelector('[data-spimg="7"]').style.display === 'none', 'dòng không có nội dung: báo; không có ảnh (NOIMG) → ẩn khung ảnh');
  rows()[0].querySelector('.rh').click(); ok(!d.querySelector('.sd'), 'bấm lại dòng → thu gọn');
  // ── Từ màn Tra giá (app Android chỉ có màn này, không có menu ⋮): nút 🛍️ mở màn Thông tin SP, có nút Đóng để quay lại ──
  w.spClose(); d.body.classList.add('giaonly'); w.giaOpen();
  ok(!$('gia-wrap').hidden && $('sp-wrap').hidden, 'đang ở màn Tra giá (giaonly)');
  $('gi-sp').click(); await tick(200);
  ok(!$('sp-wrap').hidden && $('sp-wrap').classList.contains('back') && w.getComputedStyle($('sp-close')).display !== 'none', 'bấm 🛍️ Thông tin SP trong Tra giá → mở màn SP, nút ✕ Đóng HIỆN (giaonly vẫn quay lại được)');
  $('sp-close').click(); ok($('sp-wrap').hidden && !$('gia-wrap').hidden && d.body.classList.contains('lock'), 'Đóng → về lại màn Tra giá (vẫn khoá cuộn nền)');
  w.giaClose(); w.spOpen(false); ok(!$('sp-wrap').classList.contains('back') && w.getComputedStyle($('sp-close')).display === 'none', '?sp=1 (không có Tra giá phía sau): nút Đóng vẫn ẩn như màn Mệnh/Tra giá của app');
  console.log(bad ? 'THAT BAI ' + bad : 'XONG'); srv.close(); dom.window.close(); process.exit(bad ? 1 : 0);
});
