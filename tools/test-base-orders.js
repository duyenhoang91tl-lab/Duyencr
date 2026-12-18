#!/usr/bin/env node
// Test B3a: ÁNH XẠ JOB BASE → DÒNG "DT TỔNG " + XEM TRƯỚC (gas_v13.js: baseJobToDtRow_, _baseUnixToVn_, _baseHtmlText_, _baseStatusText_, baseOrdersPreview_).
// Hình dạng job theo MẪU THẬT luồng 15444 (BÁN HÀNG TẠI QUẦY) Duyên gửi 18/12/2026 — dữ liệu khách ở đây là GIẢ.
// Chạy: node tools/test-base-orders.js -> "ALL BASE-ORDERS TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
const KEY = 'basekey0123456789abcdef0123456789';
const JOB = (o) => Object.assign({ id: '3709242', status: '0', state: 'active', stage_id: '90', stage_export: { id: '90', name: 'Done', metatype: 'done' }, since: '1797581299', finish_at: '0',
  creator_username: 'kimthuy2k2', username: '', name: '0912345678', title: 'Tổng giá trị đơn hàng (ko ship): 17,730,000 &#8363;', content: '<p>VÒNG CỔ HỔ LY ĐƠN (CK COC/50k)</p>',
  data: { counter_code: 'QUAY357T12/2026' }, counter_code: '',
  form: [{ id: 'tong_gia_tri_don_hang_ko_ship', type: 'int', value: '17730000', display: '17,730,000' }, { id: 'anh_san_pham', type: 'file', value: '' }] }, o || {});
function makeEnv(props, opts) {
  opts = opts || {};
  const env = { props: Object.assign({}, props), calls: [], writes: 0, settings: opts.settings || {} };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, RegExp, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in env.props ? env.props[k] : null), setProperty() { env.writes++; }, deleteProperty() { env.writes++; } }) },
    CacheService: { getScriptCache: () => ({ remove() {} }) },
    UrlFetchApp: { fetch: (url, o) => { env.calls.push({ url, payload: o.payload || {} }); const r = (opts.reply || (() => ({ code: 200, body: { code: 1, total_items: '342', jobs: [JOB()] } })))(url, o);
      return { getResponseCode: () => r.code, getContentText: () => typeof r.body === 'string' ? r.body : JSON.stringify(r.body) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx._sessUser_ = tok => tok === 'TOK-ADMIN' ? { username: 'duyenht', role: 'admin' } : tok === 'TOK-ADMIN2' ? { username: 'ngoc', role: 'admin' } : tok === 'TOK-SALE' ? { username: 'hoa', role: 'sale' } : null;
  const ids = opts.sheetIds || [];
  ctx.getDTSS_ = () => ({ getSheetByName: () => ({ getLastRow: () => ids.length + 1, getRange: (r, c, n) => ({ getValues: () => { if (c !== 20) throw new Error('doc sai cot ' + c); return ids.slice(0, n).map(x => [x]); }, setValues() { env.writes++; } }), appendRow() { env.writes++; }, setValues() { env.writes++; } }) });
  ctx.getSetting_ = k => (k in env.settings ? env.settings[k] : null);
  env.run = c => vm.runInContext(c, ctx);
  env.post = (fn, d) => JSON.parse(env.run(fn + '(' + JSON.stringify(d) + ')').getContent());
  env.map = (j, c) => JSON.parse(env.run('JSON.stringify(baseJobToDtRow_(' + JSON.stringify(j) + ',' + JSON.stringify(c || {}) + '))'));
  env.fn = (code) => env.run(code);
  return env;
}
const CFG = { BASE_API_KEY: KEY, BASE_DOMAIN: 'workflow.congty.com' };
const E0 = makeEnv(CFG);

// ═════ 1) thời gian: unix giây → dd/MM/yyyy HH:mm giờ VN ═════
ok(E0.fn("_baseUnixToVn_('1797581299')") === '18/12/2026 15:08', 'since 1797581299 = 18/12/2026 15:08 (mốc đã xác nhận trong docs/BASE-API.md)');
ok(E0.fn("_baseUnixToVn_(1797578987)") === '18/12/2026 14:29', 'finish_at 1797578987 → 14:29');
ok(E0.fn("_baseUnixToVn_('0')") === '' && E0.fn("_baseUnixToVn_('')") === '' && E0.fn("_baseUnixToVn_(null)") === '' && E0.fn("_baseUnixToVn_('abc')") === '', 'finish_at "0" / rỗng / sai → ô trống');
ok(E0.fn("_baseUnixToVn_(1797541200)") === '18/12/2026 04:00', 'qua nửa đêm UTC vẫn đúng giờ VN (1797541200 = 04:00 VN)');
ok(E0.fn("_baseUnixToVn_(1797523200)") === '17/12/2026 23:00', '23:00 VN thuộc ngày hôm trước (không lệch ngày)');

// ═════ 2) văn bản HTML → thường ═════
ok(E0.fn("_baseHtmlText_('<p>VÒNG CỔ</p><br>ĐƠN (A &amp; B)&nbsp;x')") === 'VÒNG CỔ\nĐƠN (A & B) x', 'bỏ thẻ, giải mã &amp; &nbsp;, giữ xuống dòng');
ok(E0.fn("_baseHtmlText_('<div>a</div><div>b</div>')") === 'a\nb' && E0.fn("_baseHtmlText_(null)") === '' && E0.fn("_baseHtmlText_('x'.repeat(900), 500).length") === 500, 'div xuống dòng; rỗng → rỗng; cắt tối đa 500');
ok(E0.fn("_baseHtmlText_('&lt;b&gt; &quot;q&quot; &#39;s&#39;')") === '<b> "q" \'s\'', 'giải mã &lt; &gt; &quot; &#39;');

// ═════ 3) trạng thái ═════
const st = (o) => E0.fn('_baseStatusText_(' + JSON.stringify(o) + ')');
ok(st({ status: '0', state: 'active', stage_export: { metatype: 'done' } }) === 'Đang chạy', 'status 0 ở giai đoạn cuối "Done" vẫn là Đang chạy (đúng mẫu thật)');
ok(st({ status: '10', state: 'done' }) === 'Hoàn thành' && st({ status: '', state: 'done' }) === 'Hoàn thành', 'status 10 / state done → Hoàn thành');
ok(st({ status: '-10', state: 'failed' }) === 'Thất bại' && st({ status: '0', state: 'active', stage_export: { metatype: 'failed' } }) === 'Thất bại' && st({ status: '0', on_failed: { failed_name: 'Khách huỷ' } }) === 'Thất bại', '-10 / state fa… / giai đoạn fa… / có lý do huỷ → Thất bại');
ok(st({ status: '-10', state: '' }) === 'Thất bại' && st({ status: '-10' }) === 'Thất bại', 'status -10 một mình (không kèm state) vẫn là Thất bại');
ok(st({}) === 'Đang chạy' && st(null) === 'Đang chạy', 'thiếu dữ liệu → Đang chạy (không báo Thất bại oan)');

// ═════ 4) ánh xạ job luồng 15444 ═════
let m = E0.map(JOB(), { workflowId: '15444' });
const R = m.row;
ok(R.length === 21, 'đủ 21 ô A..U');
ok(R[0] === '18/12/2026 15:08' && R[1] === 'kimthuy2k2' && R[2] === '' && R[3] === '0912345678', 'A ngày tạo, B người tạo = creator_username, C giao cho trống, D SĐT = name');
ok(R[6] === 'Done' && R[7] === 'Đang chạy' && R[10] === '', 'G giai đoạn = stage_export.name, H trạng thái, K thời gian HT trống khi chưa xong');
ok(R[14] === 'VÒNG CỔ HỔ LY ĐƠN (CK COC/50k)', 'O sản phẩm = nội dung (bỏ HTML, chưa tách phân loại/cọc)');
ok(R[17] === 17730000 && R[19] === '3709242' && R[20] === 'QUAY357T12/2026', 'R giá trị đơn = trường tong_gia_tri_don_hang_ko_ship (số), T id job, U mã bộ đếm');
ok(R[4] === '' && R[5] === '' && R[8] === '' && R[9] === '' && R[11] === '' && R[15] === '' && R[16] === '' && R[18] === '', 'cột chưa xác nhận (E,F,I,J,L,P,Q,S) để TRỐNG, không đoán');
ok(R[12] === 'Quầy' && !m.warns.some(w => /kenh ban trong/.test(w)), 'luồng 15444: M (nguồn) = "Quầy" mặc định, KHÔNG ghi "(cửa hàng)"');
ok(R[13] === 'kimthuy2k2' && m.warns.some(w => /sale = nguoi tao/.test(w)), 'luồng không có trường sale → N = người tạo + cảnh báo');
m = E0.map(JOB(), { workflowId: '99' }); ok(m.row[12] === '' && m.warns.some(w => /kenh ban trong/.test(w)), 'luồng khác không có trường kênh → M trống + cảnh báo');
m = E0.map(JOB(), { workflowId: '15444', kenhByFlow: { '15444': 'Cửa hàng' } }); ok(m.row[12] === 'Cửa hàng', 'Settings baseKenhByFlow đè mặc định');
ok(E0.fn("baseFlowFromPos_('15444')") === true && E0.fn("baseFlowFromPos_(15444)") === true && E0.fn("baseFlowFromPos_('12747')") === false && E0.fn("baseFlowFromPos_('')") === false && E0.fn("baseFlowFromPos_(null)") === false, 'chỉ luồng 15444 là nguồn POS (bỏ qua khi ghi từ Base); 12747/rỗng không');
// xong
m = E0.map(JOB({ status: '10', state: 'done', finish_at: '1797578987', username: 'hoa.cs' }), { workflowId: '15444' });
ok(m.row[7] === 'Hoàn thành' && m.row[10] === '18/12/2026 14:29' && m.row[2] === 'hoa.cs', 'job xong: Hoàn thành + thời gian HT + người được giao');
// SĐT
ok(E0.map(JOB({ name: '84912345678' })).row[3] === '0912345678', 'SĐT dạng 84… → 0…');
ok(E0.map(JOB({ name: '0912 345 678' })).row[3] === '0912345678', 'SĐT có khoảng trắng → chuẩn hoá');
m = E0.map(JOB({ name: 'Nguyễn Văn A' })); ok(m.row[3] === '' && m.warns.some(w => /khong co SDT/.test(w)), 'name là tên người (không phải SĐT) → không lấy làm SĐT + cảnh báo');
ok(E0.map(JOB({ name: '12345' })).row[3] === '', 'chuỗi số quá ngắn không phải SĐT');
m = E0.map(JOB({ name: 'Khách 0912345678 mua nhẫn' })); ok(m.row[3] === '' && m.warns.some(w => /khong co SDT/.test(w)), 'name lẫn chữ + số: KHÔNG tự trích SĐT (chỉ nhận name là số điện thoại thuần), có cảnh báo để Duyên kiểm tra');
// tiền
m = E0.map(JOB({ form: [] })); ok(m.row[17] === 17730000 && m.warns.some(w => /lay tu title/.test(w)), 'không có trường tiền → lấy từ title (bỏ dấu phẩy ngăn nghìn) + cảnh báo');
m = E0.map(JOB({ form: [], title: '' })); ok(m.row[17] === '' && m.warns.some(w => /khong tim thay gia tri don/.test(w)), 'không có tiền ở đâu → ô trống + cảnh báo (không ghi 0)');
m = E0.map(JOB({ form: [{ id: 'tong_gia_tri_don_hang_ko_ship', type: 'int', value: '95000' }], title: 'Tổng giá trị đơn hàng (ko ship): 1,000 ₫' })); ok(m.row[17] === 95000, 'trường form thắng title');
m = E0.map(JOB({ form: [{ id: 'tong_gia_tri_don_hang_ko_ship', type: 'int', value: '' }], title: 'Tổng giá trị đơn hàng (ko ship): 5,000,000 ₫' })); ok(m.row[17] === 5000000, 'trường form rỗng → lấy từ title');
m = E0.map(JOB({ form: [{ id: 'tong_gia_tri_don_hang_ko_ship', type: 'int', value: '0' }] })); ok(m.row[17] === 0 && !m.warns.some(w => /gia tri don/.test(w)), 'giá trị đơn 0đ (đơn bảo hành/quà) ghi đúng 0, không rơi sang title');
// 12747 — MẪU THẬT (TÓM TẮT JOB 18/12/2026; dữ liệu GIẢ): form có phan_loai, gia_tri_coc_don_hang, tong_so_tien_can_thanh_toan, gia_tri_chenh_cua_don_doi, san_pham_order
const F12 = (o) => [{ id: 'kenh_ban', type: 'select', value: 'Fb Phạm Thu Hiền' }, { id: 'sale', type: 'select-m', value: 'ninhnga99' }, { id: 'hinh_anh_chuyen_khoan', type: 'file', value: '' },
  { id: 'san_pham_order', type: 'textarea', value: 'Nhẫn vàng 9999\nSize 12\nĐ/c: Hà Nội' }, { id: 'phan_loai', type: 'select', value: 'Cọc trước' }, { id: 'gia_tri_coc_don_hang', type: 'int', value: '5000000' },
  { id: 'tong_so_tien_can_thanh_toan', type: 'int', value: '10000000' }, { id: 'gia_tri_chenh_cua_don_doi', type: 'int', value: '' }].map(f => Object.assign(f, o && f.id in o ? { value: o[f.id] } : {}));
const J12 = (o, fo) => JOB(Object.assign({ id: '3711011', name: '0339445573', title: 'Kênh bán: Fb Phạm Thu Hiền • Sale bán: ninhnga99 • Sản phẩm order: 0339445573 Nhẫn', content: '', form: F12(fo), creator_username: 'ninhnga99', username: 'Hapham1987', stage_export: { id: '88757', name: 'Phân loại đơn', metatype: 'active' }, data: { counter_code: '987T12/2026' } }, o || {}));
m = E0.map(J12(), { workflowId: '12747' });
ok(m.row[15] === 'Cọc trước' && m.row[16] === 5000000 && m.row[17] === 10000000 && m.row[18] === '', '12747: P=phân loại, Q=cọc, R=tổng tiền (tong_so_tien_can_thanh_toan), S=chênh rỗng → ""');
ok(!m.warns.some(w => /lay tu title|gia tri don/.test(w)) && m.row[3] === '0339445573', '12747: có trường tiền → KHÔNG dùng title, không còn lấy SĐT làm tiền');
ok(m.row[14] === 'Nhẫn vàng 9999\nSize 12\nĐ/c: Hà Nội', '12747: sản phẩm (O) lấy từ san_pham_order (giữ xuống dòng), không phải content');
m = E0.map(J12({ content: '<p>Ghi chú: khách đổi size</p>' }), { workflowId: '12747' }); ok(/Nhẫn vàng/.test(m.row[14]) && !/Ghi chú/.test(m.row[14]), '12747: content (ghi chú) không đè san_pham_order');
m = E0.map(J12({}, { phan_loai: 'Thanh toán toàn bộ', gia_tri_coc_don_hang: '3340000', tong_so_tien_can_thanh_toan: '3300000' }), { workflowId: '12747' });
ok(m.row[16] === 3340000 && m.row[17] === 3300000 && !m.warns.some(w => /coc lon hon/.test(w)), 'Thanh toán toàn bộ: cọc > tổng là hợp lệ (mẫu job 979) → không cảnh báo');
m = E0.map(J12({}, { gia_tri_coc_don_hang: '6000000', tong_so_tien_can_thanh_toan: '5000000' }), { workflowId: '12747' }); ok(m.warns.some(w => /coc lon hon tong.*Cọc trước/.test(w)), 'Cọc trước mà cọc > tổng → cảnh báo (cùng quy tắc form Tạo đơn kênh), vẫn giữ số');
m = E0.map(J12({}, { phan_loai: 'Thu COD', gia_tri_coc_don_hang: '0', tong_so_tien_can_thanh_toan: '300000' }), { workflowId: '12747' }); ok(m.row[15] === 'Thu COD' && m.row[16] === 0 && m.row[17] === 300000, 'Thu COD: cọc 0 ghi đúng 0 (không để trống), tổng 300.000');
m = E0.map(J12({}, { gia_tri_chenh_cua_don_doi: '-500000' }), { workflowId: '12747' }); ok(m.row[18] === -500000, 'chênh đơn đổi ÂM được giữ (-500.000)');
m = E0.map(J12({}, { gia_tri_chenh_cua_don_doi: '250000' }), { workflowId: '12747' }); ok(m.row[18] === 250000, 'chênh đơn đổi dương 250.000');
m = E0.map(J12({}, { tong_so_tien_can_thanh_toan: '0', gia_tri_coc_don_hang: '0' }), { workflowId: '12747' }); ok(m.row[17] === 0 && m.row[16] === 0 && !m.warns.some(w => /gia tri don/.test(w)), 'tổng 0 / cọc 0 (job mới tiếp nhận) ghi 0, không cảnh báo thiếu tiền');
m = E0.map(J12({ form: F12().concat([{ id: 'tong_gia_tri_don_hang_ko_ship', type: 'int', value: '777000' }]) }), { workflowId: '12747' }); ok(m.row[17] === 777000, 'có cả 2 trường tiền → tong_gia_tri_don_hang_ko_ship thắng');
m = E0.map(J12({}, { tong_so_tien_can_thanh_toan: '' }), { workflowId: '12747' }); ok(m.row[17] === '' && m.warns.some(w => /gia tri don/.test(w)), 'tổng rỗng và title không có số tiền → ô trống + cảnh báo');
m = E0.map(J12({}, { tong_so_tien_can_thanh_toan: '-5' }), { workflowId: '12747' }); ok(m.row[17] === '', 'tổng âm không hợp lệ → không ghi');
m = E0.map(J12(), { workflowId: '12747' }); ok(m.row[12] === 'Fb Phạm Thu Hiền' && m.row[13] === 'ninhnga99' && m.row[20] === '987T12/2026' && m.row[6] === 'Phân loại đơn' && m.row[7] === 'Đang chạy', '12747: kênh/sale/mã bộ đếm/giai đoạn/trạng thái vẫn đúng');
m = E0.map(JOB({ form: [{ id: 'tong_gia_tri_don_hang_ko_ship', type: 'int', value: '95000' }] }), { workflowId: '15444' }); ok(m.row[15] === '' && m.row[16] === '' && m.row[18] === '' && /VÒNG CỔ/.test(m.row[14]), 'luồng 15444 không đổi: P/Q/S trống, sản phẩm từ content');
// 12747 (xem trước 18/12/2026): title có SĐT sau ":" bị lấy nhầm làm tiền (vd 339445573)
m = E0.map(JOB({ form: [], name: '0339445573', title: 'Khách: 0339445573' })); ok(m.row[17] === '' && m.warns.some(w => /giong SDT/.test(w)), 'title chỉ có SĐT (đúng SĐT job) → KHÔNG lấy làm tiền, ô trống + cảnh báo');
m = E0.map(JOB({ form: [], name: '0339445573', title: 'SĐT: 0339.445.573' })); ok(m.row[17] === '', 'SĐT có dấu chấm trong title → bỏ');
m = E0.map(JOB({ form: [], name: '0339445573', title: 'SĐT: 339445573' })); ok(m.row[17] === '', 'SĐT mất số 0 đầu trong title → bỏ');
m = E0.map(JOB({ form: [], name: '0912345678', title: 'Người nhận: 0987654321' })); ok(m.row[17] === '', 'số giống SĐT nhưng KHÁC SĐT job (người nhận) → vẫn bỏ');
m = E0.map(JOB({ form: [], name: '0912345678', title: 'SĐT: 0912345678 | Tổng: 2.250.000 ₫' })); ok(m.row[17] === 2250000 && m.warns.some(w => /lay tu title/.test(w)), 'SĐT đứng trước, tiền đứng sau → lấy đúng tiền 2.250.000');
m = E0.map(JOB({ form: [], name: '0912345678', title: 'Tổng: 500000' })); ok(m.row[17] === 500000, 'tiền 6 chữ số không dấu vẫn nhận');
m = E0.map(JOB({ form: [], name: '0912345678', title: 'Tổng: 1500000000' })); ok(m.row[17] === 1500000000, 'tiền lớn 10 chữ số KHÔNG bắt đầu 0 / 84 vẫn nhận (không nhầm SĐT)');
m = E0.map(JOB({ form: [], name: '0912345678', title: 'Tổng: 100912345678' })); ok(m.row[17] === 100912345678, 'số 12 chữ số dù trùng 9 số cuối SĐT vẫn là tiền (chỉ bỏ số dài 9–11 chữ số)');
m = E0.map(JOB({ form: [], name: 'Nguyễn A', title: 'x: 0912345678' })); ok(m.row[17] === '', 'job không có SĐT hợp lệ: số dạng SĐT 0xxxxxxxxx vẫn bị bỏ');
m = E0.map(JOB({ form: [], title: 'Tổng: 7,550' })); ok(m.row[17] === 7550 && m.warns.some(w => /nho bat thuong/.test(w)), 'tiền < 10.000đ giữ nguyên số nhưng cảnh báo "nhỏ bất thường"');
m = E0.map(JOB({ form: [{ id: 'tong_gia_tri_don_hang_ko_ship', type: 'int', value: '5000' }] })); ok(m.row[17] === 5000 && m.warns.some(w => /nho bat thuong/.test(w)), 'tiền từ form < 10.000đ cũng cảnh báo');
m = E0.map(JOB({})); ok(!m.warns.some(w => /nho bat thuong/.test(w)), 'tiền bình thường (17.730.000) không cảnh báo nhỏ');
m = E0.map(JOB({ form: [{ id: 'tong_gia_tri_don_hang_ko_ship', type: 'int', value: '0' }] })); ok(!m.warns.some(w => /nho bat thuong/.test(w)), '0đ không cảnh báo nhỏ');
// mã bộ đếm
ok(E0.map(JOB({ data: {}, counter_code: 'X1' })).row[20] === 'X1' && E0.map(JOB({ data: { counter_code: 'D1' }, counter_code: 'X1' })).row[20] === 'D1' && E0.map(JOB({ data: null, counter_code: '' })).row[20] === '', 'mã bộ đếm: data.counter_code ưu tiên, rồi counter_code, rồi rỗng');
// luồng 12747
m = E0.map(JOB({ name: '0987654321', title: '', content: '', form: [{ id: 'kenh_ban', type: 'select', value: 'fb_pth', display: 'Fb Phạm Thu Hiền' }, { id: 'sale', type: 'select-m', value: 'a,b', display: 'hoa, lan' }] }), { workflowId: '12747' });
ok(m.row[12] === 'Fb Phạm Thu Hiền' && m.row[13] === 'hoa, lan' && !m.warns.some(w => /sale = nguoi tao|kenh ban trong/.test(w)), 'luồng 12747: M = kenh_ban (hiển thị), N = sale (nhiều người) — không cảnh báo');
ok(m.row[17] === '' && m.warns.some(w => /khong tim thay gia tri don/.test(w)) && m.row[14] === '', 'luồng 12747: chưa có sản phẩm/tiền → để trống + cảnh báo (không đoán)');
m = E0.map(JOB({ form: [{ id: 'kenh_ban', type: 'select', value: 'fb' }] })); ok(m.row[12] === 'fb', 'kenh_ban không có display → lấy value');
// kênh theo luồng từ Settings
m = E0.map(JOB(), { workflowId: '15444', kenhByFlow: { '15444': 'Bán tại quầy' } }); ok(m.row[12] === 'Bán tại quầy' && !m.warns.some(w => /kenh ban trong/.test(w)), 'Settings baseKenhByFlow: luồng không có trường kênh → dùng tên kênh cấu hình');
m = E0.map(JOB({ form: [{ id: 'kenh_ban', type: 'select', display: 'Zalo' }] }), { workflowId: '15444', kenhByFlow: { '15444': 'Bán tại quầy' } }); ok(m.row[12] === 'Zalo', 'trường kênh_ban của job thắng cấu hình');
// thiếu/đổi dữ liệu
m = E0.map({}); ok(m.row.length === 21 && m.row[19] === '' && m.warns.some(w => /khong co id/.test(w)) && m.warns.some(w => /giai doan/.test(w)), 'job rỗng không làm hỏng: đủ 21 ô + cảnh báo thiếu id/giai đoạn');
m = E0.map({ id: 5, name: '0912345678', form: null, data: null, stage_export: null, on_failed: null }); ok(m.row[19] === '5' && m.row[17] === '', 'trường null không ném lỗi, id số → chuỗi');
// thất bại
m = E0.map(JOB({ status: '-10', state: 'failed', on_failed: { failed_name: 'Khách huỷ' } })); ok(m.row[7] === 'Thất bại', 'job thất bại → Thất bại (đúng chuỗi mà báo cáo loại khỏi doanh số)');

// ═════ 5) action xem trước ═════
let e = makeEnv({}); let r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '15444' });
ok(r.ok === false && /Chua gan/.test(r.error) && e.calls.length === 0, 'chưa gán API Base → báo, không gọi mạng');
e = makeEnv(CFG); r = e.post('baseOrdersPreview_', { workflowId: '15444' }); ok(r.code === 'AUTH' && e.calls.length === 0, 'không token → AUTH');
r = e.post('baseOrdersPreview_', { token: 'TOK-SALE', workflowId: '15444' }); ok(r.code === 'FORBIDDEN' && e.calls.length === 0, 'không phải admin → FORBIDDEN');
r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN2', workflowId: '15444' }); ok(r.code === 'FORBIDDEN' && e.calls.length === 0, 'admin khác duyenht → FORBIDDEN, không gọi Base');
r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN' }); ok(r.ok === false && /ma luong/i.test(r.error) && e.calls.length === 0, 'thiếu mã luồng → báo');
r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '15444; drop' }); ok(r.ok === false && e.calls.length === 0, 'mã luồng không phải số → từ chối, không gọi Base');
// gọi đúng
e = makeEnv(CFG, { settings: { baseKenhByFlow: JSON.stringify({ '15444': 'Bán tại quầy' }) }, sheetIds: ['3709241', 'x'] });
r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '15444', days: 3, limit: 10 });
ok(r.ok === true && e.calls.length === 1 && /\/extapi\/v1\/workflow\/jobs$/.test(e.calls[0].url), 'chỉ gọi workflow/jobs (1 lần, chỉ đọc)');
const pl = e.calls[0].payload;
ok(pl.id === '15444' && pl.limit === 10 && /^\d{2}\/\d{2}\/\d{4}$/.test(pl.updated_from) && pl.access_token_v2 === KEY && !('access_token' in pl), 'tham số: id luồng, limit, updated_from dd/mm/yyyy, token v2');
const ymd = pl.updated_from.split('/'), dFrom = Date.UTC(+ymd[2], +ymd[1] - 1, +ymd[0]), nowVn = new Date(Date.now() + 7 * 3600e3), dToday = Date.UTC(nowVn.getUTCFullYear(), nowVn.getUTCMonth(), nowVn.getUTCDate());
ok(Math.round((dToday - dFrom) / 864e5) === 2, 'days=3 → từ 2 ngày trước (gồm hôm nay), giờ VN');
ok(r.fetched === 1 && r.totalItems === '342' && r.rows.length === 1 && r.rows[0].id === '3709242' && r.rows[0].giaTriDon === 17730000 && r.rows[0].kenhBan === 'Bán tại quầy' && r.rows[0].ngayTao === '18/12/2026 15:08', 'trả dòng đã ánh xạ (kênh từ Settings)');
ok(r.rows[0].sdt === '0912***678' && JSON.stringify(r).indexOf('0912345678') < 0, 'SĐT trong kết quả xem trước bị che giữa');
ok(r.fromPos === true && r.rows[0].hanhDong === 'bo qua (lay tu POS)' && r.summary.boQua === 1 && r.summary.moi === 0 && r.summary.daCo === 0, 'luồng 15444: xem trước ghi rõ "bỏ qua (lấy từ POS)", không đếm là thêm mới');
e = makeEnv(CFG, { sheetIds: ['3709241', 'x'], reply: () => ({ code: 200, body: { code: 1, jobs: [J12()] } }) }); r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '12747' });
ok(r.ok === true && r.rows[0].phanLoai === 'Cọc trước' && r.rows[0].coc === 5000000 && r.rows[0].giaTriDon === 10000000 && r.rows[0].chenh === '' && r.summary.khongTien === 0, 'xem trước 12747: trả thêm phân loại / cọc / tổng / chênh');
e = makeEnv(CFG, { sheetIds: ['3709241', 'x'] }); r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '12747' });
ok(r.fromPos === false && r.rows[0].hanhDong === 'them moi' && r.summary.moi === 1 && r.summary.boQua === 0 && r.rows[0].kenhBan === '', 'luồng 12747: id chưa có ở cột T → "them moi"; không có kênh mặc định');
ok(JSON.stringify(r).indexOf(KEY) < 0, 'kết quả không lộ khoá API');
ok(e.writes === 0, 'KHÔNG ghi gì (sheet / Script Properties)');
// đã có / tổng hợp
e = makeEnv(CFG, { sheetIds: ['3709242', '999'], reply: () => ({ code: 200, body: { code: 1, jobs: [JOB(), JOB({ id: '3709241', name: 'khach le', form: [], title: '', status: '-10', state: 'failed' }), JOB({ id: '3709240' })] } }) });
r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '12747' });
ok(r.rows.map(x => x.hanhDong).join() === 'cap nhat,them moi,them moi' && r.summary.daCo === 1 && r.summary.moi === 2, 'id đã có ở cột T → "cap nhat", còn lại "them moi"');
ok(r.summary.thatBai === 1 && r.summary.khongSdt === 1 && r.summary.khongTien === 1, 'tổng hợp: số thất bại / không SĐT / không giá trị');
ok(r.warnings.some(w => w.id === '3709241' && /SDT/.test(w.w)) && r.warnings.length >= 3, 'liệt kê cảnh báo theo id job');
// giới hạn
e = makeEnv(CFG); e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '5', limit: 9999, days: 999 }); ok(e.calls[0].payload.limit === 100, 'limit tối đa 100');
e = makeEnv(CFG); e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '5', limit: 0, days: 0 }); ok(e.calls[0].payload.limit === 30, 'limit 0/sai → mặc định 30');
e = makeEnv(CFG); e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '5', days: 999 }); const y2 = e.calls[0].payload.updated_from.split('/'); ok(Math.round((dToday - Date.UTC(+y2[2], +y2[1] - 1, +y2[0])) / 864e5) === 30, 'days tối đa 31 (lùi 30 ngày)');
e = makeEnv(CFG, { reply: () => ({ code: 200, body: { code: 1, jobs: Array.from({ length: 150 }, (_, i) => JOB({ id: String(1000 + i) })) } }) });
r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '5', limit: 20 }); ok(r.rows.length === 20, 'chỉ trả tối đa `limit` dòng dù Base trả nhiều hơn');
// lỗi
e = makeEnv(CFG, { reply: () => ({ code: 200, body: { code: 0, message: 'access_token_v2_invalid_3' } }) }); r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '5' });
ok(r.ok === false && /Base|token/i.test(r.error) && JSON.stringify(r).indexOf(KEY) < 0, 'Base báo lỗi → trả lỗi tiếng Việt, không lộ khoá');
e = makeEnv(CFG, { reply: () => ({ code: 500, body: '' }) }); r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '5' }); ok(r.ok === false && /500/.test(r.error), 'HTTP 500 → báo lỗi');
e = makeEnv(CFG, { reply: () => ({ code: 200, body: { code: 1, jobs: [] } }) }); r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '5' }); ok(r.ok === true && r.fetched === 0 && r.rows.length === 0, 'không có job → ok, 0 dòng');
e = makeEnv(CFG, { settings: { baseKenhByFlow: '{hỏng' } }); r = e.post('baseOrdersPreview_', { token: 'TOK-ADMIN', workflowId: '5' }); ok(r.ok === true && r.rows[0].kenhBan === '', 'Settings baseKenhByFlow hỏng JSON → bỏ qua, không lỗi');
// đã đăng ký action
const src = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
ok(/if \(action === 'baseOrdersPreview'\)\s+return baseOrdersPreview_\(data\);/.test(src), 'action baseOrdersPreview đã đăng ký trong doPost');

console.log(fails ? '\n' + fails + ' FAILED' : '\nALL BASE-ORDERS TESTS PASSED'); process.exit(fails ? 1 : 0);
