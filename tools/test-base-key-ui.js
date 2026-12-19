#!/usr/bin/env node
// Test UI gán API Base (js/112-base-key.js, nạp khi cần). Chạy: NODE_PATH=<nơi cài jsdom> node tools/test-base-key-ui.js -> "ALL BASE-KEY-UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
const M = require(path.join(root, 'js/112-base-key.js'));
const SRC = fs.readFileSync(path.join(root, 'js/112-base-key.js'), 'utf8'), IDX = fs.readFileSync(path.join(root, 'index.html'), 'utf8'), SN = fs.readFileSync(path.join(root, 'js/29-sidenav.js'), 'utf8');

// 1) thuần
ok(M.baseKeyEsc_('<a href="x">\'&') === '&lt;a href=&quot;x&quot;&gt;&#39;&amp;', 'baseKeyEsc_ thoát HTML');
let st = M.baseKeyHtml_({ ok: true, configured: true, masked: 'abc***789', host: 'workflow.congty.com' }), st0 = M.baseKeyHtml_({ ok: true, configured: false, masked: '', host: '' });
ok(/abc\*\*\*789/.test(st) && /workflow\.congty\.com/.test(st) && /data-basekey="del"/.test(st) && /data-basekey="probe"/.test(st) && /id="basekey-wf"/.test(st), 'đã cài: hiện bản che + host + nút Xoá + khu Xem mẫu');
ok(/Chưa cài key/.test(st0) && !/data-basekey="del"/.test(st0) && !/data-basekey="probe"/.test(st0) && !/id="basekey-wf"/.test(st0), 'chưa cài: không có nút Xoá / Xem mẫu');
ok(/type="password"/.test(st) && !/value="[^"]*abc123/.test(st), 'ô key là password, không điền sẵn key');
ok(M.baseKeyHtml_({ ok: true, configured: true, masked: '<img onerror=x>', host: '"><script>' }).indexOf('<img') < 0 && M.baseKeyHtml_({ ok: true, configured: true, masked: 'x', host: '"><script>' }).indexOf('"><script>') < 0, 'bản che/host chứa HTML → đã thoát');
let t = M.baseKeyTestText_({ ok: true, host: 'workflow.a.com', workflows: 2, names: [{ id: '5', name: 'ĐƠN CÁC KÊNH' }, { id: '6', name: 'Khác' }] });
ok(t.ok && /workflow\.a\.com/.test(t.text) && /2 luồng/.test(t.text) && /ĐƠN CÁC KÊNH \(mã 5\)/.test(t.text), 'Thử OK: ghi host, số luồng, tên + mã');
t = M.baseKeyTestText_({ ok: true, host: 'h', fields: ['code', 'data'] });
ok(t.ok && /code, data/.test(t.text), 'Thử OK nhưng không có danh sách luồng: liệt kê tên trường');
t = M.baseKeyTestText_({ ok: true, host: 'h', workflows: 12, names: Array.from({ length: 12 }, (_, i) => ({ id: String(i), name: 'L' + i })) });
ok(/L7 \(mã 7\)…/.test(t.text) && !/L8/.test(t.text), 'quá 8 luồng → cắt + dấu …');
ok(!M.baseKeyTestText_({ ok: false, error: 'Base trả mã 401' }).ok && /401/.test(M.baseKeyTestText_({ ok: false, error: 'Base trả mã 401' }).text) && !M.baseKeyTestText_(null).ok, 'Thử lỗi → báo đúng lỗi');
const probe = { ok: true, host: 'workflow.a.com', workflowId: '5', workflows: [{ id: '5', name: 'ĐƠN CÁC KÊNH' }], jobsFound: 2, calls: { stages: { paths: { stages: 'array[2]', 'stages[].id': 'number' }, sample: { stages: [{ id: 31 }] } }, jobs: { error: 'Base trả mã 403' }, jobGet: { paths: { job: 'object' }, pathsCut: 300, sample: { job: { id: 777 } } } } };
let pt = M.baseKeyProbeText_(probe);
ok(/luồng 5/.test(pt) && /Số job tìm thấy.*2/.test(pt) && /## workflow\/stages/.test(pt) && /stages\[\]\.id: number/.test(pt) && /MẪU: \{"stages":\[\{"id":31\}\]\}/.test(pt), 'Xem mẫu: có khối từng lệnh gọi + đường dẫn + mẫu');
ok(/## workflow\/jobs · LỖI Base trả mã 403/.test(pt) && /## job\/get/.test(pt) && /cắt, tổng 300/.test(pt) && !/## job\/custom\.table/.test(pt), 'Xem mẫu: lệnh lỗi ghi LỖI; cắt ghi rõ; lệnh không có thì bỏ qua');
pt = M.baseKeyProbeText_({ ok: true, host: 'h', need: 'workflowId', workflows: [{ id: '5', name: 'A' }, { id: '6', name: 'B' }], shape: { workflows: { paths: { workflows: 'array[2]' }, sample: {} } } });
ok(/A \(mã 5\) \| B \(mã 6\)/.test(pt) && /## workflows\/get/.test(pt) && !/Số job/.test(pt), 'Chưa chọn luồng: liệt kê luồng + khối workflows/get, không có dòng số job');
// B3a: tóm tắt job
pt = M.baseKeyProbeText_({ ok: true, host: 'h', workflowId: '5', jobsFound: 1, briefs: { all: [{ id: '7', counter: '984T12/2026', content: ['Mã đơn: AA99999'] }], done: [], failed: { error: 'Token v2 thieu pham vi' } } });
ok(/## TÓM TẮT JOB/.test(pt) && /Job mới nhất \(1 job\)/.test(pt) && /\{"id":"7","counter":"984T12\/2026","content":\["Mã đơn: AA99999"\]\}/.test(pt) && /Job đã xong \(status=done\) \(0 job\)/.test(pt) && /Job thất bại \(status=failed\): LỖI Token v2 thieu pham vi/.test(pt), 'Xem mẫu: có mục TÓM TẮT JOB (từng nhóm, lỗi ghi LỖI, rỗng ghi 0 job)');
ok(!/TÓM TẮT JOB/.test(M.baseKeyProbeText_({ ok: true, host: 'h', workflowId: '5' })), 'Không có briefs → không có mục tóm tắt');
// baseKeyJobText_
let jt = M.baseKeyJobText_({ ok: true, id: '7', workflowId: '12747', workflowName: 'ĐƠN', mapped: { giaTriDon: 3000000, coc: '', chenh: '', coSdt: false }, moneySources: { formField: { type: 'int', value: '3000000' }, titleMoney: 3000000, titleLen: 20, moneyLines: [] }, inList: { found: false }, warns: ['w1', 'w2'], titleShape: ['A: 9'], formFields: [{ id: 'k' }] });
ok(/Đơn Base #7 · luồng 12747 \(ĐƠN\)/.test(jt) && /giá trị đơn=3000000/.test(jt) && /có SĐT=KHÔNG/.test(jt) && /tong_gia_tri_don_hang_ko_ship = 3000000 \(int\)/.test(jt) && /KHÔNG CÓ DÒNG NÀO/.test(jt) && /không tìm thấy trong 20 job/.test(jt) && /Cảnh báo: w1 \| w2/.test(jt) && /Hình dạng title/.test(jt), 'baseKeyJobText_: đủ các mục');
const base0 = { ok: true, id: '7', workflowId: '1', mapped: {}, moneySources: {}, inList: {} };
const cmt = { activities: { type: 'array', count: 4, shape: { paths: { 'activities[].content': 'string' }, sample: { activities: [{ content: 'aaa 999' }] } } }, postLoad: { paths: { 'posts[].id': 'string', 'posts[].content': 'string' }, sample: { posts: [{ id: '9999' }] } },
  commentLoad: { hid: '7001', hidFrom: 'baiDangDauTien', result: { error: 'missing param method' } } };
let ct = M.baseKeyJobText_(Object.assign({}, base0, { comments: cmt }));
ok(/## BÌNH LUẬN/.test(ct) && /activities trong job\/get: array, 4 mục/.test(ct) && /activities\[\]\.content: string/.test(ct) && /job\/post\/load \(id = mã job\)/.test(ct) && /posts\[\]\.content: string/.test(ct) && /MẪU: /.test(ct), 'baseKeyJobText_: hiện phần BÌNH LUẬN (activities + post/load) kèm hình dạng + mẫu đã che');
ok(/job\/comment\/load \(hid = 7001, lấy từ bài đăng đầu tiên\)/.test(ct) && /LỖI missing param method/.test(ct), 'baseKeyJobText_: comment/load ghi rõ hid lấy từ đâu + LỖI Base (cho biết cần tham số gì)');
ct = M.baseKeyJobText_(Object.assign({}, base0, { comments: { activities: null, postLoad: { error: 'x' }, commentLoad: { hid: '7', hidFrom: 'maJob', result: { paths: { 'a': 'string' } } } } }));
ok(/activities trong job\/get: KHÔNG CÓ/.test(ct) && /post\/load[^\n]*\n LỖI x|post\/load \(id = mã job\):\nLỖI x/.test(ct) && /hid = 7, = mã job/.test(ct), 'baseKeyJobText_: không có activities / post/load lỗi / hid = mã job');
const ptx = M.baseKeyPostsText_({ ok: true, jobId: '9', got: 0, total: '', pages: 1, posts: [] });
ok(/đọc 0 bài · 1 trang/.test(ptx) && !/tổng theo Base/.test(ptx) && /chưa có bình luận/.test(ptx), 'baseKeyPostsText_: job chưa có bình luận / không biết tổng');
ok(/⚠ trang sau bị lỗi: mang/.test(M.baseKeyPostsText_({ ok: true, jobId: '9', got: 1, total: 3, pages: 1, partial: true, error: 'mang', posts: [{ at: 'x', username: 'u', text: 't', files: [] }] })), 'baseKeyPostsText_: một phần (trang sau lỗi) → cảnh báo');
ok(/LỖI x/.test(M.baseKeyPostsText_({ ok: false, error: 'x' })) && /Không có kết quả/.test(M.baseKeyPostsText_(null)), 'baseKeyPostsText_: lỗi / rỗng');
ct = M.baseKeyJobText_(Object.assign({}, base0, { comments: { activities: null, postLoad: { paths: { 'posts[].id': 'string' } }, postsInfo: { got: 2, total: 6 }, commentLoad: { hid: 'NzAw', hidFrom: 'baiDangCoBinhLuan', result: { error: 'Invalid data' } }, olderPage: { lastId: '7002', count: 2, moi: 1, ids: ['7002', '6500'] } } }));
ok(/bài đăng đọc được ở trang đầu: 2 \/ tổng theo Base 6/.test(ct) && /hid = NzAw, lấy từ bài đăng có bình luận con/.test(ct) && /trang cũ hơn \(job\/post\/load với last_id = 7002\): 2 bài, trong đó MỚI 1 \(id 7002, 6500\)/.test(ct), 'baseKeyJobText_: số bài đọc/tổng + hid từ bài đăng có bình luận con + trang cũ hơn (số bài mới)');
ok(/trang cũ hơn[^\n]*LỖI quyen/.test(M.baseKeyJobText_(Object.assign({}, base0, { comments: { activities: null, postLoad: { error: 'x' }, olderPage: { lastId: '1', error: 'quyen' } } }))), 'baseKeyJobText_: trang cũ hơn lỗi → hiện LỖI');
ok(!/BÌNH LUẬN/.test(M.baseKeyJobText_(base0)), 'baseKeyJobText_: bản cũ không có comments → không in mục bình luận (không đổi hành vi)');
ok(/LỖI Base khong tra/.test(M.baseKeyJobText_({ ok: false, error: 'Base khong tra ve job' })) && /Không có kết quả/.test(M.baseKeyJobText_(null)), 'baseKeyJobText_: lỗi / rỗng');
ok(/KHÔNG CÓ/.test(M.baseKeyJobText_({ ok: true, id: '1', mapped: {}, moneySources: {}, inList: { error: 'x' } })) && /LỖI x/.test(M.baseKeyJobText_({ ok: true, id: '1', mapped: {}, moneySources: {}, inList: { error: 'x' } })), 'baseKeyJobText_: thiếu dữ liệu vẫn không lỗi, lỗi so danh sách được ghi');
const wf = M.baseKeyWfHtml_([{ id: '5', name: '<b>x</b>' }, { id: '6', name: '' }]);
ok(/data-basekey="wf" data-id="5"/.test(wf) && wf.indexOf('<b>x') < 0 && /Luồng 6/.test(wf) && M.baseKeyWfHtml_([]) === '' && M.baseKeyWfHtml_(null) === '', 'nút chọn luồng: thoát HTML, tên rỗng có nhãn, rỗng thì không vẽ');

// 2) baseKeyCall_
// B3b: xem trước đơn Base
{
  const PV = { ok: true, workflowId: '12747', days: 3, updatedFrom: '16/12/2026', fetched: 3, totalItems: '40', summary: { moi: 1, daCo: 1, boQua: 0, thatBai: 1, khongSdt: 1, khongTien: 1 },
    rows: [{ id: '901', maBoDem: '984T12/2026', ngayTao: '18/12/2026 09:00', sdt: '090***78', giaiDoan: 'Done', trangThai: 'Hoàn thành', kenhBan: 'Facebook', saleBan: 'ngoc', giaTriDon: 1500000, hanhDong: 'them moi' },
      { id: '902', ngayTao: '18/12/2026 10:00', sdt: '', trangThai: 'Thất bại', kenhBan: '', saleBan: '', giaTriDon: '', hanhDong: 'cap nhat' }], warnings: [{ id: '902', w: 'Khong co SDT' }] };
  let pv = M.baseKeyPreviewText_(PV);
  ok(pv.ok && /Luồng 12747 · 3 ngày/.test(pv.text) && /lấy 3 job \/ tổng 40/.test(pv.text), 'Xem trước: dòng đầu ghi luồng, số ngày, số job');
  ok(/1 thêm mới/.test(pv.text) && /1 đã có \(cập nhật\)/.test(pv.text) && /1 thất bại/.test(pv.text) && /1 thiếu SĐT/.test(pv.text) && /1 thiếu tiền/.test(pv.text) && !/bỏ qua/.test(pv.text), 'Xem trước: tổng hợp chỉ nêu mục > 0');
  ok(/1\. \[them moi\] id 901 \(984T12\/2026\).*090\*\*\*78.*Facebook.*sale ngoc.*1500000/.test(pv.text) && /2\. \[cap nhat\] id 902.*không SĐT.*kênh —.*chưa có tiền/.test(pv.text), 'Xem trước: từng dòng đủ hành động/id/SĐT che/kênh/sale/tiền; thiếu → "không SĐT"/"—"/"chưa có tiền"');
  ok(/Cảnh báo \(1\)/.test(pv.text) && /- 902: Khong co SDT/.test(pv.text) && /CHƯA ghi gì/.test(pv.text), 'Xem trước: có cảnh báo + câu nhắc chưa ghi');
  pv = M.baseKeyPreviewText_({ ok: true, workflowId: '12747', summary: { moi: 1 }, rows: [{ id: '1', hanhDong: 'them moi', phanLoai: 'Cọc trước', coc: 5000000, giaTriDon: 10000000, chenh: -500000 }, { id: '2', hanhDong: 'them moi', phanLoai: 'Thu COD', coc: 0, giaTriDon: 300000, chenh: '' }, { id: '3', hanhDong: 'them moi', phanLoai: '', coc: '', giaTriDon: '', chenh: '' }] });
  ok(/1\. .*Cọc trước · cọc 5000000 · tổng 10000000 · chênh -500000/.test(pv.text), 'Xem trước: hiện phân loại, cọc, tổng, chênh (âm giữ nguyên)');
  ok(/2\. .*Thu COD · cọc 0 · tổng 300000$/m.test(pv.text), 'Xem trước: cọc 0 vẫn hiện; chênh rỗng thì ẩn');
  ok(/3\. .*· chưa có tiền$/m.test(pv.text) && !/3\. .*cọc/.test(pv.text), 'Xem trước: không phân loại/cọc/chênh → chỉ ghi "chưa có tiền"');
  pv = M.baseKeyPreviewText_({ ok: true, workflowId: '15444', days: 3, fromPos: true, fetched: 0, summary: {}, rows: [] });
  ok(/đơn QUẦY lấy từ POS/.test(pv.text) && /không có job nào/.test(pv.text), 'Xem trước: luồng POS có cảnh báo bỏ qua; rỗng → "không có job nào"');
  pv = M.baseKeyPreviewText_({ ok: true, workflowId: '1', summary: {}, fetched: 40, rows: Array.from({ length: 35 }, (_, i) => ({ id: String(i), hanhDong: 'them moi', giaTriDon: 1 })), warnings: Array.from({ length: 15 }, (_, i) => ({ id: String(i), w: 'w' })) });
  ok(/30\. \[/.test(pv.text) && !/31\. \[/.test(pv.text) && /còn 5 dòng/.test(pv.text) && /còn 3 cảnh báo/.test(pv.text), 'Xem trước: cắt 30 dòng + 12 cảnh báo, ghi rõ phần còn lại');
  ok(!M.baseKeyPreviewText_({ ok: false, error: 'Can ma luong' }).ok && /Can ma luong/.test(M.baseKeyPreviewText_({ ok: false, error: 'Can ma luong' }).text) && !M.baseKeyPreviewText_(null).ok, 'Xem trước lỗi/null → báo đúng lỗi');
  ok(/data-basekey="preview"/.test(st) && /id="basekey-days"/.test(st) && !/data-basekey="preview"/.test(st0), 'nút Xem trước chỉ hiện khi đã cài key');
}
(async () => {

  // B3c-2: ghi đơn Base → DT TỔNG
  { const dry = { ok: true, dryRun: true, workflowId: '12747', days: 3, updatedFrom: '17/12/2026', fetched: 30, totalItems: '30', wouldWrite: 5, wouldUpdateRows: 2, wouldUpdateCells: 7, skippedExisting: 23, khongTien: 1, khongSdt: 2, thatBai: 1, skippedNoId: 0 };
    let it = M.baseKeyImportText_(dry).text;
    ok(/XEM TRƯỚC GHI — CHƯA ghi/.test(it) && /thêm mới 5 · cập nhật 2 đơn \(7 ô\) · bỏ qua đã có 23/.test(it) && /1 job thiếu giá trị đơn/.test(it) && /2 job thiếu SĐT/.test(it) && /1 job thất bại/.test(it) && /Bấm "✅ Ghi vào DT TỔNG"/.test(it) && !/job không có id/.test(it), 'Xem trước ghi: nêu thêm/cập nhật/bỏ qua + cảnh báo thiếu tiền/SĐT/thất bại');
    it = M.baseKeyImportText_(Object.assign({}, dry, { dryRun: false, written: 5, updatedRows: 2, updatedCells: 7, batchId: 'B123', truncated: true, totalItems: '80', fetched: 30, updateOverLimit: true, skippedNoId: 3 })).text;
    ok(/ĐÃ GHI vào sheet/.test(it) && /thêm 5 · cập nhật 2 đơn \(7 ô\)/.test(it) && /lần nhập B123 \(hoàn tác ở Nhật ký nhập\)/.test(it) && /còn nhiều job hơn số đã đọc \(30\/80\)/.test(it) && /3 job không có id/.test(it) && /vượt giới hạn/.test(it) && !/Bấm "✅ Ghi/.test(it), 'Đã ghi: số liệu thật + mã lần nhập + cảnh báo cắt bớt/không id/vượt giới hạn, không còn gợi ý bấm Ghi');
    ok(!M.baseKeyImportText_({ ok: false, error: 'Luong 15444 lay don tu POS' }).ok && /POS/.test(M.baseKeyImportText_({ ok: false, error: 'Luong 15444 lay don tu POS' }).text) && !M.baseKeyImportText_(null).ok, 'lỗi máy chủ → hiện đúng lỗi');
    ok(!/NaN|undefined/.test(M.baseKeyImportText_({ ok: true, dryRun: true }).text), 'thiếu số liệu → không in NaN/undefined');
    const calls = []; const fk = resp => async (u, o) => { calls.push(JSON.parse(o.body)); return { json: async () => resp }; };
    let conf = 0; const cf = ans => () => { conf++; return ans; };
    let r = await M.baseKeyImportStep_(null, 'impdry', { wf: '', days: '3' }, 'http://gs', fk(Object.assign({}, dry, { allFlows: true })), cf(true));
    ok(r.say.ok && calls.length === 1 && calls[0].action === 'baseOrdersImportAll' && calls[0].dryRun === true && !('workflowId' in calls[0]) && calls[0].limit === 500 && r.state.dry && r.state.dry.wf === '', 'mã luồng TRỐNG → gọi baseOrdersImportAll (không gửi workflowId), dryRun:true, nhớ phạm vi "tất cả"');
    const sAll = r.state;
    r = await M.baseKeyImportStep_(sAll, 'impgo', { wf: '12747', days: '3' }, 'http://gs', fk(dry), cf(true));
    ok(!r.say.ok && calls.length === 1, 'xem trước TẤT CẢ rồi đổi sang 1 luồng → bị chặn (phải xem trước lại)');
    r = await M.baseKeyImportStep_(null, 'impdry', { wf: '12747', days: '3' }, 'http://gs', fk(dry), cf(true));
    const sOne = r.state; calls.length = 0;
    r = await M.baseKeyImportStep_(sOne, 'impgo', { wf: '', days: '3' }, 'http://gs', fk(dry), cf(true));
    ok(!r.say.ok && calls.length === 0, 'xem trước 1 luồng rồi đổi sang TẤT CẢ → bị chặn');
    conf = 0; r = await M.baseKeyImportStep_(sAll, 'impgo', { wf: '', days: '3' }, 'http://gs', fk(Object.assign({}, dry, { allFlows: true, dryRun: false, written: 9 })), cf(true));
    ok(r.say.ok && conf === 1 && calls.length === 1 && calls[0].action === 'baseOrdersImportAll' && calls[0].dryRun === false && !('workflowId' in calls[0]) && r.state.dry === null, 'ghi TẤT CẢ sau xem trước: baseOrdersImportAll dryRun:false, có xác nhận, xong khoá lại');
    calls.length = 0; conf = 0;
    const allTxt = M.baseKeyImportText_({ ok: true, dryRun: true, allFlows: true, days: 3, updatedFrom: '17/12/2026', fetched: 90, wouldWrite: 80, wouldUpdateRows: 2, wouldUpdateCells: 3, skippedExisting: 8, khongTien: 4, khongSdt: 1, khongKenh: 6, thatBai: 2, dupAcrossFlows: 2, skippedPosFlows: ['15444'], truncated: true, totalItems: '', failedFlows: ['11963'],
      flows: [{ workflowId: '12747', rows: 60, fetched: 60, totalItems: '274', khongTien: 1, khongSdt: 0, khongKenh: 0, thatBai: 2, truncated: true }, { workflowId: '10641', rows: 20, fetched: 20, totalItems: '20', khongTien: 3, khongSdt: 1, khongKenh: 6, thatBai: 0, truncated: false }, { workflowId: '11963', error: 'Base trả mã 500' }] }).text;
    ok(/TẤT CẢ luồng đơn \(12747, 10641, 11963\)/.test(allTxt) && /12747: 60 dòng · đọc 60\/274 · 1 thiếu tiền · 2 thất bại · BỊ CẮT BỚT/.test(allTxt) && /10641: 20 dòng · đọc 20\/20 · 3 thiếu tiền · 1 thiếu SĐT · 6 thiếu kênh/.test(allTxt) && /11963: ⚠ LỖI Base trả mã 500/.test(allTxt), 'nhiều luồng: liệt kê từng luồng (số dòng, thiếu tiền/SĐT/kênh, thất bại, cắt bớt, lỗi)');
    ok(/bỏ qua luồng lấy từ POS: 15444/.test(allTxt) && /2 job trùng id giữa các luồng/.test(allTxt) && /Không đọc được luồng 11963.*KHÔNG ghi gì/.test(allTxt) && /6 job thiếu kênh bán/.test(allTxt), 'nhiều luồng: báo luồng POS bị bỏ, id trùng, luồng lỗi (không ghi), thiếu kênh');
    ok(!/luồng undefined|luồng \?/.test(allTxt) && !/NaN|undefined/.test(allTxt), 'nhiều luồng: không in undefined/NaN');
    r = await M.baseKeyImportStep_(null, 'impdry', { wf: '12x', days: '3' }, 'http://gs', fk(dry), cf(true));
    ok(!r.say.ok && calls.length === 0, 'mã luồng không phải số → không gọi');
    r = await M.baseKeyImportStep_(null, 'impgo', { wf: '12747', days: '3' }, 'http://gs', fk(dry), cf(true));
    ok(!r.say.ok && /Xem trước ghi/.test(r.say.text) && calls.length === 0 && conf === 0, 'GHI khi chưa xem trước → bị chặn, không gọi máy chủ, không hỏi xác nhận');
    r = await M.baseKeyImportStep_(null, 'impdry', { wf: '12747', days: '99' }, 'http://gs', fk(dry), cf(true));
    ok(r.say.ok && r.enableGo === true && calls.length === 1 && calls[0].action === 'baseOrdersImport' && calls[0].dryRun === true && calls[0].workflowId === '12747' && calls[0].days === 3 && calls[0].limit === 500 && 'token' in calls[0], 'xem trước: dryRun:true, số ngày ngoài 1–31 → 3, mở nút Ghi');
    const s1 = r.state; ok(s1.dry && s1.dry.wf === '12747' && s1.dry.days === 3, 'nhớ đã xem trước đúng luồng + số ngày');
    r = await M.baseKeyImportStep_(s1, 'impgo', { wf: '12748', days: '3' }, 'http://gs', fk(dry), cf(true));
    ok(!r.say.ok && calls.length === 1, 'đổi luồng sau khi xem trước → vẫn bị chặn');
    r = await M.baseKeyImportStep_(s1, 'impgo', { wf: '12747', days: '5' }, 'http://gs', fk(dry), cf(true));
    ok(!r.say.ok && calls.length === 1, 'đổi số ngày sau khi xem trước → vẫn bị chặn');
    conf = 0; r = await M.baseKeyImportStep_(s1, 'impgo', { wf: '12747', days: '3' }, 'http://gs', fk(dry), cf(false));
    ok(r.cancelled === true && calls.length === 1 && conf === 1 && r.state === s1, 'ghi mà không xác nhận → KHÔNG gọi máy chủ, giữ nguyên trạng thái');
    r = await M.baseKeyImportStep_(s1, 'impgo', { wf: '12747', days: '3' }, 'http://gs', fk(Object.assign({}, dry, { dryRun: false, written: 5 })), cf(true));
    ok(r.say.ok && calls.length === 2 && calls[1].dryRun === false && r.state.dry === null && r.enableGo === false, 'ghi thật: dryRun:false sau xác nhận; xong phải xem trước lại (khoá nút Ghi)');
    r = await M.baseKeyImportStep_(s1, 'impdry', { wf: '15444', days: '3' }, 'http://gs', fk({ ok: false, fromPos: true, error: 'Luong 15444 lay don tu POS — khong ghi tu Base' }), cf(true));
    ok(!r.say.ok && /POS/.test(r.say.text) && r.state === s1, 'luồng POS bị từ chối → báo lỗi, giữ trạng thái cũ (không mở nút Ghi nhầm)');
    r = await M.baseKeyImportStep_(null, 'impdry', { wf: '12747', days: '3' }, 'http://gs', fk({ ok: false, error: 'x', code: 'FORBIDDEN' }), cf(true));
    ok(!r.say.ok && r.enableGo === undefined, 'không có quyền → báo lỗi, không mở nút Ghi');
    const busy = []; await M.baseKeyImportStep_(null, 'impdry', { wf: '12747', days: '3' }, 'http://gs', fk(dry), cf(true), d => busy.push(d));
    ok(busy.length === 1 && busy[0] === true, 'báo bận: xem trước → dry=true');
  }
  const mk = (obj) => async () => ({ json: async () => obj });
  let r = await M.baseKeyCall_('', 'baseKeyStatus', {}, mk({}));
  ok(!r.ok && /Chưa kết nối/.test(r.error), 'không có link GAS → báo');
  r = await M.baseKeyCall_('http://gas', 'baseKeyStatus', {}, mk({ error: 'x', code: 'AUTH' })); ok(/hết hạn/.test(r.error), 'AUTH → báo hết phiên');
  r = await M.baseKeyCall_('http://gas', 'baseKeyStatus', {}, mk({ error: 'Muc Ket noi Base (API) chi tai khoan duyenht duoc xem', code: 'FORBIDDEN' })); ok(/duyenht/.test(r.error), 'FORBIDDEN (duyenht) → nói rõ chỉ duyenht');
  r = await M.baseKeyCall_('http://gas', 'baseKeyStatus', {}, mk({ error: 'Chi admin', code: 'FORBIDDEN' })); ok(/Chỉ admin/.test(r.error), 'FORBIDDEN (admin) → chỉ admin');
  r = await M.baseKeyCall_('http://gas', 'baseKeyStatus', {}, mk({ error: 'Unknown action: baseKeyStatus' })); ok(/chưa lên bản/.test(r.error), 'chưa deploy → nhắc chờ deploy');
  r = await M.baseKeyCall_('http://gas', 'baseKeyStatus', {}, async () => { throw new Error('mạng'); }); ok(!r.ok && /mạng/.test(r.error), 'mất mạng → báo lỗi');
  let sent = null; await M.baseKeyCall_('http://gas', 'baseKeySave', { key: 'K', domain: 'd.com' }, async (u, o) => { sent = JSON.parse(o.body); return { json: async () => ({ ok: true }) }; });
  ok(sent && sent.action === 'baseKeySave' && sent.key === 'K' && sent.domain === 'd.com' && 'token' in sent, 'gửi action + body + token');

  // 3) đấu nối tĩnh
  ok(/basekey:\s*\{[^\n]*f:'baseKeyOpen_', admin:true, owner:'duyenht'/.test(SN), 'menu act:basekey: gọi baseKeyOpen_, admin + owner duyenht');
  ok(/'act:poskey','act:basekey'/.test(SN), 'act:basekey nằm trong nhóm Cài đặt team');
  ok(/LazyJs\.stub\('basekey', \['baseKeyOpen_'\]\)/.test(SN), 'stub nạp-khi-cần baseKeyOpen_ ở js/29');
  ok(/<script type="text\/lazy" data-lazy="basekey" src="js\/112-base-key\.js\?v=\d{8}[a-z]"><\/script>/.test(IDX) && !/<script src="js\/112-base-key\.js/.test(IDX), 'thẻ text/lazy basekey đúng, KHÔNG nạp ngay');
  ok(/if \(!baseKeyOwnerOk_\(\)\)/.test(SRC) && /BASE_KEY_OWNER_WEB_ = 'duyenht'/.test(SRC), 'hộp thoại tự chặn lần nữa (chỉ duyenht)');
  ok(/deploy-web\.yml/.test('deploy-web.yml') && /test-base-key-ui\.js/.test(fs.readFileSync(path.join(root, '.github/workflows/deploy-web.yml'), 'utf8')), 'workflow deploy-web chạy test này');
  const c2 = { console, document: {}, fetch: null }; vm.createContext(c2); vm.runInContext(SRC, c2);
  ok(typeof c2.baseKeyOpen_ === 'function', 'script thường định nghĩa baseKeyOpen_ (LazyJs gọi được)');

  // 4) luồng bấm nút với jsdom (nếu có)
  let JSDOM = null; try { JSDOM = require('jsdom').JSDOM; } catch (e) {}
  if (!JSDOM) console.log('skip luồng bấm nút (không có jsdom; CI có)');
  else {
    const mkWin = (user, handler) => {
      const dom = new JSDOM('<!doctype html><body></body>', { url: 'http://x.test/', runScripts: 'outside-only' }), w = dom.window, calls = [], toasts = [];
      w.toast = m => toasts.push(m); w.gsUrl = 'http://gas'; w.currentUser = { role: 'admin' }; w._authAccount = user; w.localStorage.setItem('ome_sess_token', 'TOK');
      w.confirm = () => true; w.confirmAns = true;
      w.fetch = async (u, o) => { const b = JSON.parse(o.body); calls.push(b); return { json: async () => handler(b) }; };
      w.eval(SRC); return { w, calls, toasts };
    };
    const tick = () => new Promise(r => setTimeout(r, 15));
    const H = b => b.action === 'baseKeyStatus' ? { ok: true, configured: true, masked: 'abc***789', host: 'workflow.a.com' }
      : b.action === 'baseAutoStatus' ? { ok: true, configured: true, trigger: !!globalThis.__autoOn, triggerKnown: true, everyMinutes: 10, days: 2, flows: ['12747', '10641'], tick: globalThis.__autoTick || null }
      : b.action === 'baseAutoTrigger' ? (globalThis.__autoFail ? { ok: false, error: 'thieu quyen' } : (globalThis.__autoOn = b.on === true, { ok: true }))
      : b.action === 'baseKeyTest' ? { ok: true, host: 'workflow.a.com', workflows: 1, names: [{ id: '5', name: 'ĐƠN CÁC KÊNH' }] }
      : b.action === 'baseKeySave' ? { ok: true, masked: 'x***y', host: 'workflow.a.com' }
      : b.action === 'baseKeyDelete' ? { ok: true }
      : b.action === 'baseOrdersPreview' ? (globalThis.__pvFail ? { ok: false, error: 'Chua gan API Base (key + ten mien).' } : { ok: true, workflowId: b.workflowId, days: b.days, updatedFrom: '16/12/2026', fetched: 1, summary: { moi: 1 }, rows: [{ id: '9', hanhDong: 'them moi', giaTriDon: 5 }], warnings: [] })
      : b.action === 'baseOrdersImportAll' ? { ok: true, allFlows: true, dryRun: b.dryRun !== false, days: b.days, updatedFrom: '17/12/2026', fetched: 9, wouldWrite: 9, written: b.dryRun === false ? 9 : undefined, flows: [{ workflowId: '12747', rows: 5, fetched: 5 }, { workflowId: '10641', rows: 4, fetched: 4 }] }
      : b.action === 'baseOrdersImport' ? { ok: true, dryRun: b.dryRun !== false, workflowId: b.workflowId, days: b.days, updatedFrom: '17/12/2026', fetched: 3, wouldWrite: 3, written: b.dryRun === false ? 3 : undefined }
      : b.action === 'baseJobsProbe' && b.jobId ? { ok: true, id: b.jobId, workflowId: '12747', workflowName: 'ĐƠN CÁC KÊNH', mapped: { giaTriDon: '', coc: '', chenh: '', kenhBan: 'Page HT3', saleBan: 'a', trangThai: 'Đang chạy', giaiDoan: 'GD2', coSdt: true, maBoDem: '1001T12/2026' }, moneySources: { formField: null, titleMoney: '', titleLen: 40, moneyLines: [{ label: 'Tổng số tiền cần thanh toán', value: '3,500,000' }] }, inList: { found: true, titleLen: 10, titleMoney: '', formField: false, mappedGiaTriDon: '' }, warns: ['khong tim thay gia tri don'], titleShape: ['Tổng số tiền cần thanh toán: 9,999,999'], formFields: [] }
      : b.action === 'baseJobPosts' ? (b.jobId === '404' ? { ok: false, error: 'Base bao loi: Invalid data' } : { ok: true, host: 'h', jobId: b.jobId, got: 2, total: 6, pages: 2, posts: [{ id: '7002', username: 'thuy1995', at: '19/12/2026 10:05', text: 'Chuyển khoản rồi nhé', likes: 1, comments: 2, files: [{ name: 'ck.jpg', image: true, url: 'https://cdn/x.jpg' }, { name: 'a.pdf', image: false, url: '' }] }, { id: '7001', username: 'menbui', at: '17/12/2026 08:00', text: '', likes: 0, comments: 0, files: [] }] })
      : b.action === 'baseJobsProbe' ? (b.workflowId ? { ok: true, host: 'h', workflowId: b.workflowId, workflows: [], jobsFound: 0, calls: {} } : { ok: true, host: 'h', need: 'workflowId', workflows: [{ id: '5', name: 'ĐƠN CÁC KÊNH' }], shape: {} })
      : { ok: false };
    // admin khác → không mở, không gọi máy chủ
    let E = mkWin({ username: 'ngoc' }, H); await E.w.baseKeyOpen_(); await tick();
    ok(!E.w.document.getElementById('basekey-ov') && E.calls.length === 0 && E.toasts.length === 1 && /duyenht/.test(E.toasts[0]), 'admin khác (ngoc): không mở hộp thoại, không gọi máy chủ');
    E = mkWin({ username: ' DuyenHT ' }, H); E.w.currentUser = { role: 'cs' }; await E.w.baseKeyOpen_(); await tick();
    ok(!E.w.document.getElementById('basekey-ov') && E.calls.length === 0, 'không phải admin: không mở');
    E = mkWin({ username: ' DuyenHT ' }, H); await E.w.baseKeyOpen_(); await tick();
    const ov = () => E.w.document.getElementById('basekey-ov'), q = s => ov().querySelector(s), click = s => { q(s).click(); return tick(); };
    ok(ov() && E.calls[0].action === 'baseKeyStatus' && E.calls[0].token === 'TOK' && /abc\*\*\*789/.test(q('#basekey-body').textContent), 'duyenht (viết hoa/thừa khoảng trắng): mở + tải trạng thái');
    // B4-2: khối tự động ghi
    ok(/Đang tắt/.test(q('#basekey-auto').textContent) && /10 phút/.test(q('#basekey-auto').textContent) && /Chưa có lần chạy/.test(q('#basekey-auto').textContent) && q('[data-basekey="autoon"]') && !q('[data-basekey="autooff"]'), 'tự động: đang tắt, 10 phút, chưa chạy lần nào, có nút Bật');
    globalThis.__autoFail = true; await click('[data-basekey="autoon"]'); await tick();
    ok(/thieu quyen/.test(q('#basekey-msg').textContent) && q('[data-basekey="autoon"]'), 'tự động: bật lỗi → báo lỗi, giữ nút Bật');
    globalThis.__autoFail = false; globalThis.__autoTick = { t: '2026-12-19T03:00:00.000Z', ok: true, unchanged: true, fetched: 4, ms: 900 };
    await click('[data-basekey="autoon"]'); await tick();
    const ao = E.calls.filter(c => c.action === 'baseAutoTrigger'); ok(ao.length === 2 && ao[1].on === true && ao[1].token === 'TOK', 'tự động: Bật → baseAutoTrigger on:true kèm token');
    ok(/ĐANG BẬT/.test(q('#basekey-auto').textContent) && q('[data-basekey="autooff"]') && /bỏ qua ghi/.test(q('#basekey-auto').textContent), 'tự động: tải lại → ĐANG BẬT, nút Tắt, hiện "bỏ qua ghi"');
    await click('[data-basekey="autooff"]'); await tick(); ok(/Đang tắt/.test(q('#basekey-auto').textContent) && E.calls.filter(c => c.action === 'baseAutoTrigger').pop().on === false, 'tự động: Tắt → on:false, hiện Đang tắt');
    const N0 = E.calls.length;
    // Lưu: thiếu key / thiếu host → không gọi
    q('#basekey-host').value = ''; q('#basekey-in').value = ''; await click('[data-basekey="save"]');
    ok(/Dán access token/.test(q('#basekey-msg').textContent) && E.calls.length === N0, 'Lưu thiếu key → báo, không gọi máy chủ');
    q('#basekey-in').value = 'KEYKEYKEYKEY1'; q('#basekey-host').value = ''; await click('[data-basekey="save"]');
    ok(/tên miền/i.test(q('#basekey-msg').textContent) && E.calls.length === N0, 'Lưu thiếu tên miền → báo, không gọi máy chủ');
    q('#basekey-host').value = 'a.com'; await click('[data-basekey="save"]'); await tick();
    const sv = E.calls.find(c => c.action === 'baseKeySave');
    ok(sv && sv.key === 'KEYKEYKEYKEY1' && sv.domain === 'a.com' && /Đã lưu/.test(q('#basekey-msg').textContent), 'Lưu đủ → gọi baseKeySave kèm key + domain, báo đã lưu');
    ok(q('#basekey-in').value === '', 'sau khi Lưu, ô key được vẽ lại (không còn giữ key trên màn hình)');
    // Thử
    q('#basekey-in').value = 'KEYKEYKEYKEY2'; await click('[data-basekey="test"]');
    ok(/Kết nối được/.test(q('#basekey-msg').textContent) && /ĐƠN CÁC KÊNH/.test(q('#basekey-msg').textContent), 'Thử → hiện luồng tìm thấy');
    // Xem mẫu: để trống → liệt kê luồng; bấm luồng → gọi với workflowId
    q('#basekey-wf').value = ''; await click('[data-basekey="probe"]');
    const p1 = E.calls.filter(c => c.action === 'baseJobsProbe');
    ok(p1.length === 1 && !('workflowId' in p1[0]) && q('[data-basekey="wf"]') && q('#basekey-out').style.display !== 'none', 'Xem mẫu trống → không gửi workflowId, hiện nút chọn luồng + khung kết quả');
    await click('[data-basekey="wf"]');
    const p2 = E.calls.filter(c => c.action === 'baseJobsProbe');
    ok(p2.length === 2 && p2[1].workflowId === '5' && q('#basekey-wf').value === '5' && /Đã lấy mẫu/.test(q('#basekey-msg').textContent), 'bấm luồng → gọi lại kèm workflowId=5, điền ô mã luồng');
    // Kiểm tra 1 đơn theo mã job
    q('#basekey-job').value = '37x'; const nj = E.calls.length; await click('[data-basekey="jobchk"]');
    ok(E.calls.length === nj && /mã job/i.test(q('#basekey-msg').textContent), 'Kiểm tra đơn: mã job không phải số → báo, không gọi máy chủ');
    q('#basekey-job').value = ' 3711502 '; await click('[data-basekey="jobchk"]');
    const jc = E.calls.filter(c => c.action === 'baseJobsProbe' && c.jobId);
    ok(jc.length === 1 && jc[0].jobId === '3711502' && jc[0].token === 'TOK' && !('workflowId' in jc[0]), 'Kiểm tra đơn: gọi baseJobsProbe kèm jobId (đã cắt khoảng trắng) + token');
    ok(/Đơn Base #3711502/.test(q('#basekey-out').textContent) && /giá trị đơn=TRỐNG/.test(q('#basekey-out').textContent) && /Tổng số tiền cần thanh toán = 3,500,000/.test(q('#basekey-out').textContent) && q('#basekey-out').style.display !== 'none' && /Đã đọc đơn/.test(q('#basekey-msg').textContent), 'Kiểm tra đơn: hiện kết quả vào khung (giá trị đơn trống + các dòng tiền trong title)');
    // 💬 Xem bình luận (bài đăng) của job
    q('#basekey-job').value = '37x'; let np = E.calls.length; await click('[data-basekey="jobposts"]');
    ok(E.calls.length === np && /mã job/i.test(q('#basekey-msg').textContent), 'Xem bình luận: mã job không phải số → báo, không gọi máy chủ');
    q('#basekey-job').value = ' 3711502 '; await click('[data-basekey="jobposts"]');
    const jpc = E.calls.filter(c => c.action === 'baseJobPosts');
    ok(jpc.length === 1 && jpc[0].jobId === '3711502' && jpc[0].token === 'TOK', 'Xem bình luận: gọi baseJobPosts kèm jobId (đã cắt khoảng trắng) + token');
    const po = q('#basekey-out').textContent;
    ok(/Bình luận \(bài đăng\) của job #3711502 — đọc 2 \/ tổng theo Base 6 bài · 2 trang/.test(po) && /\[19\/12\/2026 10:05\] thuy1995 · 💬 2 bình luận con \(chưa đọc được\) · 👍 1/.test(po) && /Chuyển khoản rồi nhé/.test(po) && /📎 ck\.jpg \(ảnh\) https:\/\/cdn\/x\.jpg/.test(po) && /📎 a\.pdf\n/.test(po + '\n') && /\(không có chữ\)/.test(po) && /chưa che/.test(po) && /Đã đọc 2 bình luận/.test(q('#basekey-msg').textContent), 'Xem bình luận: hiện người đăng/giờ/nội dung thật/file/số bình luận con + nhắc chưa che');
    q('#basekey-job').value = '404'; await click('[data-basekey="jobposts"]');
    ok(/LỖI Base bao loi: Invalid data/.test(q('#basekey-out').textContent) && /Invalid data/.test(q('#basekey-msg').textContent), 'Xem bình luận: Base báo lỗi → hiện lỗi, không treo');
    // Xem trước đơn Base (B3b)
    q('#basekey-wf').value = ''; let n1 = E.calls.length; await click('[data-basekey="preview"]');
    ok(E.calls.length === n1 && /mã luồng/i.test(q('#basekey-msg').textContent), 'Xem trước thiếu mã luồng → báo, không gọi máy chủ');
    q('#basekey-wf').value = '12x'; n1 = E.calls.length; await click('[data-basekey="preview"]');
    ok(E.calls.length === n1, 'Xem trước mã luồng không phải số → không gọi máy chủ');
    q('#basekey-wf').value = '12747'; q('#basekey-days').value = '99'; await click('[data-basekey="preview"]');
    let pc = E.calls.filter(c => c.action === 'baseOrdersPreview');
    ok(pc.length === 1 && pc[0].workflowId === '12747' && pc[0].days === 3 && pc[0].limit === 30 && pc[0].token === 'TOK', 'Xem trước: gọi baseOrdersPreview kèm luồng + token; số ngày ngoài 1–31 → về 3');
    ok(/Xem trước xong/.test(q('#basekey-msg').textContent) && /Luồng 12747/.test(q('#basekey-out').textContent) && q('#basekey-out').style.display !== 'none', 'Xem trước: hiện kết quả vào khung');
    q('#basekey-days').value = '7'; await click('[data-basekey="preview"]');
    pc = E.calls.filter(c => c.action === 'baseOrdersPreview'); ok(pc.length === 2 && pc[1].days === 7, 'Xem trước: số ngày 7 được giữ');
    globalThis.__pvFail = true; await click('[data-basekey="preview"]');
    ok(/Chua gan API/.test(q('#basekey-msg').textContent), 'Xem trước lỗi máy chủ → hiện đúng lỗi');
    globalThis.__pvFail = false;
    // Ghi đơn Base (B3c-2)
    ok(q('[data-basekey="impdry"]') && q('[data-basekey="impgo"]').disabled === true, 'nút Ghi khoá sẵn cho tới khi Xem trước ghi');
    q('#basekey-wf').value = '12747'; q('#basekey-days').value = '3'; let ni = E.calls.length;
    await click('[data-basekey="impgo"]');
    ok(E.calls.length === ni, 'bấm Ghi (đang khoá) → không gọi máy chủ');
    await click('[data-basekey="impdry"]');
    let ic = E.calls.filter(c => c.action === 'baseOrdersImport');
    ok(ic.length === 1 && ic[0].dryRun === true && ic[0].workflowId === '12747' && q('[data-basekey="impgo"]').disabled === false && /XEM TRƯỚC GHI/.test(q('#basekey-out').textContent), 'Xem trước ghi → dryRun:true, mở nút Ghi, hiện kết quả');
    q('#basekey-days').value = '9'; q('[data-basekey="impgo"]').disabled = false; await click('[data-basekey="impgo"]');
    ok(q('[data-basekey="impgo"]').disabled === false, 'bị chặn → nút Ghi giữ nguyên (không tự khoá làm kẹt luồng)');
    ic = E.calls.filter(c => c.action === 'baseOrdersImport'); ok(ic.length === 1 && /Xem trước ghi/.test(q('#basekey-msg').textContent), 'đổi số ngày rồi bấm Ghi → bị chặn (phải xem trước lại)');
    q('#basekey-days').value = '3'; E.w.confirm = () => false; await click('[data-basekey="impgo"]');
    ic = E.calls.filter(c => c.action === 'baseOrdersImport'); ok(ic.length === 1, 'Ghi không xác nhận → không gọi máy chủ');
    E.w.confirm = () => true; await click('[data-basekey="impgo"]');
    ic = E.calls.filter(c => c.action === 'baseOrdersImport'); ok(ic.length === 2 && ic[1].dryRun === false && /ĐÃ GHI/.test(q('#basekey-out').textContent) && q('[data-basekey="impgo"]').disabled === true, 'Ghi xác nhận → dryRun:false, hiện ĐÃ GHI, khoá nút Ghi lại');
    // Ghi TẤT CẢ luồng (ô mã luồng trống)
    q('#basekey-wf').value = ''; q('#basekey-days').value = '3'; let cMsg = ''; E.w.confirm = m => { cMsg = String(m); return true; }; let nA = E.calls.filter(c => c.action === 'baseOrdersImportAll').length;
    await click('[data-basekey="impdry"]');
    let ac = E.calls.filter(c => c.action === 'baseOrdersImportAll');
    ok(ac.length === nA + 1 && ac[ac.length - 1].dryRun === true && !('workflowId' in ac[ac.length - 1]) && q('[data-basekey="impgo"]').disabled === false && /TẤT CẢ luồng đơn \(12747, 10641\)/.test(q('#basekey-out').textContent), 'ô mã luồng trống → Xem trước ghi TẤT CẢ (baseOrdersImportAll), mở nút Ghi, hiện từng luồng');
    q('#basekey-wf').value = '12747'; q('[data-basekey="impgo"]').disabled = false; await click('[data-basekey="impgo"]');
    ok(E.calls.filter(c => c.action === 'baseOrdersImportAll').length === nA + 1 && /Xem trước ghi/.test(q('#basekey-msg').textContent), 'đổi sang 1 luồng sau khi xem trước TẤT CẢ → bị chặn');
    q('#basekey-wf').value = ''; await click('[data-basekey="impgo"]');
    ac = E.calls.filter(c => c.action === 'baseOrdersImportAll');
    ok(ac.length === nA + 2 && ac[ac.length - 1].dryRun === false && /ĐÃ GHI/.test(q('#basekey-out').textContent) && q('[data-basekey="impgo"]').disabled === true, 'Ghi TẤT CẢ sau xem trước → dryRun:false, hiện ĐÃ GHI, khoá nút Ghi lại');
    ok(/TẤT CẢ luồng đơn/.test(cMsg) && /3 ngày/.test(cMsg), 'hộp xác nhận nói rõ ghi TẤT CẢ luồng đơn + số ngày');
    // Xoá: có xác nhận
    E.w.confirm = () => false; const n0 = E.calls.length; await click('[data-basekey="del"]');
    ok(E.calls.length === n0, 'Xoá mà không xác nhận → không gọi máy chủ');
    E.w.confirm = () => true; await click('[data-basekey="del"]'); await tick();
    ok(E.calls.some(c => c.action === 'baseKeyDelete'), 'Xoá có xác nhận → gọi baseKeyDelete');
    await click('[data-basekey="close"]'); ok(!ov(), 'nút × đóng hộp thoại');
  }
  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-KEY-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
