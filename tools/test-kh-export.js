#!/usr/bin/env node
// Test js/114-kh-export.js (+ _khxOwnerOk_ ở js/113): gộp 3-4 nguồn CHỐNG TRÙNG theo SĐT + luồng xuất Excel CHỈ duyenht.
// Chạy: node tools/test-kh-export.js -> "ALL KH-EXPORT TESTS PASSED" (không cần jsdom).
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
function env(o) {
  o = o || {}; const E = { toasts: [], fetches: [], written: [], confirms: [] };
  const ctx = { console: { log() {}, warn() {}, error() {} }, Date, JSON, Math, Object, Array, String, Number, Set, isNaN, parseInt, Promise, setTimeout,
    toast: m => E.toasts.push(m), _ymd: d => '20261218', LazyJs: { stub() {} },
    localStorage: { getItem: k => k === 'ome_sess_token' ? 'TOK123' : null },
    gsUrl: 'gsUrl' in o ? o.gsUrl : 'https://script.example/exec',
    fetch: async (u, init) => { E.fetches.push({ u, body: JSON.parse(init.body) }); if (o.fetchThrow) throw new Error('mat mang'); return { json: async () => o.server || { ok: true } }; },
    uiConfirm: async m => { E.confirms.push(m); return 'confirm' in o ? o.confirm : true; },
    allCustomers: 'list' in o ? o.list : [], _authAccount: 'acct' in o ? o.acct : { username: 'duyenht', role: 'admin' },
    FIELD_LABEL_CS: 'Tình trạng CS', CUSTOM_FIELDS: [{ id: 'cf1', label: 'Nghề nghiệp' }], _latestNoteText: s => String(s || '').split('\n').pop() };
  ctx.XLSX = o.noXlsx ? undefined : { utils: { book_new: () => ({ sheets: [] }), aoa_to_sheet: aoa => ({ aoa }), book_append_sheet: (wb, ws, name) => wb.sheets.push({ name, aoa: ws.aoa }) }, writeFile: (wb, name) => E.written.push({ name, wb }) };
  vm.createContext(ctx); vm.runInContext(R('js/113-kh-export-stub.js'), ctx); vm.runInContext(R('js/114-kh-export.js'), ctx);
  E.ctx = ctx; E.run = c => vm.runInContext(c, ctx); return E;
}
const C = (phone, name, extra) => Object.assign({ phone, name, totalOrders: 0, totalRevenue: 0, brands: [], sources: [], careNote: '', careStatus: '', khStatus: '', zaloStatus: '', tier: 'Chưa bán lại được', hang: 'Khách thường', hangKey: 'thuong', dataSrc: { dt: false, cs: false, don: false, cskh: false }, csSet: new Set(), custom: {}, nickZalos: [], lastPosDate: null }, extra || {});
(async () => {
  const E0 = env(); const x = E0.ctx;
  // ---- 1) khoá gộp
  const key = p => E0.run('khxKey_(' + JSON.stringify(p) + ')');
  ok(['0912345678', '912345678', '84912345678', '+84 912 345 678', '0912.345.678'].every(p => key(p) === '0912345678'), 'khoá gộp: 0912…, 912…, 84912…, +84 912 345 678, 0912.345.678 → cùng 1 khoá');
  ok(key('abc') === 'raw:abc' && key('') === 'raw:' && key('abc') !== key('abd'), 'SĐT hỏng/ngắn: khoá riêng theo chữ gốc (không gộp nhầm mọi dòng hỏng vào nhau)');
  // ---- 2) gộp trùng
  const a = C('0912345678', '0912345678', { totalOrders: 1, totalRevenue: 500000, dataSrc: { dt: true, cs: false, don: false, cskh: false }, brands: ['Nhẫn'], sources: ['Base'], csSet: new Set(['an']), careNote: 'gọi lần 1', lastPosDate: 1000 });
  const b = C('912345678', 'Chị Lan', { totalOrders: 3, totalRevenue: 2000000, dataSrc: { dt: false, cs: true, don: true, cskh: false }, brands: ['Nhẫn', 'Lắc'], sources: ['Pos'], csSet: new Set(['an', 'binh']), careNote: 'khách VIP', zaloStatus: 'Đã kết bạn', lastPosDate: 5000, custom: { cf1: 'Giáo viên' }, nickZalos: ['z1'] });
  const c = C('84912345678', 'Lan', { totalOrders: 2, totalRevenue: 900000, dataSrc: { cskh: true }, careNote: 'gọi lần 1', khStatus: 'Quan tâm' });
  const d = C('0987654321', 'Khách riêng', { totalOrders: 1, dataSrc: { dt: true } });
  const e = C('abc', 'Số hỏng 1'), f = C('abd', 'Số hỏng 2');
  const list = [a, d, b, c, e, f]; const snap = JSON.stringify(list.map(o => Object.assign({}, o, { csSet: [...o.csSet] })));
  const res = E0.run('khxMerge_')(list);
  ok(res.total === 4 && res.merged === 1 && res.extra === 2, 'gộp 6 bản ghi → 4 khách (3 bản ghi cùng SĐT thành 1), 1 nhóm trùng, 2 dòng thừa: ' + JSON.stringify([res.total, res.merged, res.extra]));
  const m = res.rows.find(r => r._key === '0912345678');
  ok(m._n === 3 && m.name === 'Chị Lan', 'nhóm 3 bản ghi; tên thật thắng "tên = SĐT" và tên nền (nhiều đơn nhất) giữ: ' + m.name);
  ok(m.totalOrders === 3 && m.totalRevenue === 2000000, 'số đơn/doanh thu = bản LỚN NHẤT, KHÔNG cộng dồn (3 chứ không phải 6): ' + m.totalOrders + ' / ' + m.totalRevenue);
  ok(JSON.stringify(m.dataSrc) === JSON.stringify({ dt: true, cs: true, don: true, cskh: true }), 'nguồn dữ liệu = HỢP của cả nhóm (DT tổng + Chăm sóc + Dữ liệu đơn + CSKH-Duyên)');
  ok(JSON.stringify(m.brands) === '["Nhẫn","Lắc"]' && m.sources.length === 2 && m.sources.includes('Pos') && m.sources.includes('Base'), 'sản phẩm / nguồn đơn: hợp, không lặp');
  ok(m.csArr.join() === 'an,binh', 'CS phụ trách: hợp, không lặp: ' + m.csArr.join());
  ok(m.careNote === 'khách VIP\ngọi lần 1', 'ghi chú: giữ đủ, câu trùng không lặp: ' + JSON.stringify(m.careNote));
  ok(m.zaloStatus === 'Đã kết bạn' && m.khStatus === 'Quan tâm' && m.custom.cf1 === 'Giáo viên' && m.nickZalos[0] === 'z1' && m.lastPosDate === 5000, 'trường trống ở bản nền được điền từ bản khác (Zalo, trạng thái KH, trường tự tạo, nick Zalo, ngày mua gần nhất)');
  ok(JSON.stringify(res.groups) === JSON.stringify([{ key: '0912345678', count: 3, phones: ['0912345678', '912345678', '84912345678'], names: ['0912345678', 'Chị Lan', 'Lan'] }]), 'danh sách nhóm trùng ghi đủ SĐT gốc + tên: ' + JSON.stringify(res.groups));
  ok(res.rows.map(r => r.name).join('|') === 'Chị Lan|Khách riêng|Số hỏng 1|Số hỏng 2', 'thứ tự = thứ tự xuất hiện đầu tiên; 2 số hỏng KHÔNG bị gộp');
  ok(JSON.stringify(list.map(o => Object.assign({}, o, { csSet: [...o.csSet] }))) === snap, 'KHÔNG sửa dữ liệu gốc (allCustomers giữ nguyên)');
  ok(E0.run('khxMerge_')([]).total === 0 && E0.run('khxMerge_')(null).total === 0, 'danh sách rỗng/null → 0 khách, không lỗi');
  // ---- 3) dựng sheet
  const sh = E0.run('khxBuildSheets_')(res, { csLabel: 'Tình trạng CS', custom: [{ id: 'cf1', label: 'Nghề nghiệp' }], noteFn: s => String(s || '').split('\n').pop(), by: 'duyenht', now: 'T' });
  ok(sh.data[0].slice(-1)[0] === 'Nghề nghiệp' && sh.data[0][5] === 'Tình trạng CS' && sh.data.length === 5, 'sheet 1: tiêu đề có tên cột CS + trường tự tạo; 4 khách + 1 dòng tiêu đề');
  const r1 = sh.data[1]; ok(r1[2] === '0912345678' && typeof r1[2] === 'string', 'SĐT xuất dạng CHUẨN HOÁ 0912… và là CHỮ (giữ số 0 đầu) dù bản nền gõ 912…: ' + JSON.stringify(r1[2]));
  ok(r1[13] === 'DT tổng, Chăm sóc, Dữ liệu đơn, CSKH-Duyên' && r1[10] === '01/01/1970', 'cột "Nguồn dữ liệu" liệt kê đủ nguồn; ngày mua gần nhất dd/mm/yyyy: ' + r1[13] + ' | ' + r1[10]);
  ok(sh.data[3][13] === 'Khác' && sh.data[2][13] === 'DT tổng', 'khách không thuộc nguồn nào → "Khác"; khách chỉ DT tổng → "DT tổng"');
  const sm = Object.fromEntries(sh.summary.map(r => [r[0], r[1]]));
  ok(sm['Tổng khách (đã chống trùng SĐT)'] === 4 && sm['SĐT bị trùng đã gộp (nhóm)'] === 1 && sm['Dòng thừa đã bỏ do trùng'] === 2 && sm['DT tổng'] === 2 && sm['Chăm sóc'] === 1 && sm['Dữ liệu đơn'] === 1 && sm['CSKH-Duyên'] === 1 && sm['Khách có ở cả 4 nguồn'] === 1 && sm['Khách chỉ có ở 1 nguồn'] === 1 && sm['Khác (không thuộc nguồn nào ở trên)'] === 2, 'sheet Tổng hợp: số khách, trùng, từng nguồn, số nguồn/khách đúng: ' + JSON.stringify(sm));
  ok(sh.dup.length === 2 && sh.dup[1][0] === '0912345678' && sh.dup[1][1] === 3 && /912345678/.test(sh.dup[1][2]), 'sheet SĐT trùng đã gộp: 1 nhóm, 3 bản ghi, liệt kê SĐT gốc');
  // ---- 4) luồng xuất: quyền
  let E = env({ list: [a, b], acct: { username: 'ngoc', role: 'admin' } }); await E.run('exportKhExcel_')();
  ok(E.fetches.length === 0 && E.written.length === 0 && /duyenht/.test(E.toasts[0] || ''), 'admin KHÁC duyenht: bị chặn ngay ở web, không gọi máy chủ, không ra file');
  E = env({ list: [a, b], acct: { username: 'duyenht', role: 'sale' } }); await E.run('exportKhExcel_')(); ok(E.written.length === 0 && E.fetches.length === 0, 'tên duyenht nhưng KHÔNG phải admin: bị chặn');
  E = env({ list: [a, b], acct: null }); await E.run('exportKhExcel_')(); ok(E.written.length === 0, 'chưa đăng nhập: bị chặn');
  E = env({ list: [a, b], server: { error: 'x', code: 'FORBIDDEN' } }); await E.run('exportKhExcel_')();
  ok(E.fetches.length === 1 && E.written.length === 0 && /Chỉ tài khoản duyenht/.test(E.toasts[0]) && E.confirms.length === 0, 'máy chủ từ chối (FORBIDDEN) dù web tưởng là duyenht (ome_auth bị sửa tay): KHÔNG ra file, KHÔNG hỏi xác nhận');
  E = env({ list: [a, b], server: { code: 'AUTH', error: 'x' } }); await E.run('exportKhExcel_')(); ok(E.written.length === 0 && /hết hạn/.test(E.toasts[0]), 'phiên hết hạn → báo đăng nhập lại, không ra file');
  E = env({ list: [a, b], server: { error: 'Unknown action: khExportCheck' } }); await E.run('exportKhExcel_')(); ok(E.written.length === 0 && /deploy-gas/.test(E.toasts[0]), 'máy chủ chưa deploy action mới → báo rõ, KHÔNG ra file (đóng cửa khi không xác nhận được)');
  E = env({ list: [a, b], fetchThrow: true }); await E.run('exportKhExcel_')(); ok(E.written.length === 0 && /Lỗi mạng/.test(E.toasts[0]), 'lỗi mạng → không ra file');
  E = env({ list: [a, b], gsUrl: '' }); await E.run('exportKhExcel_')(); ok(E.written.length === 0 && /Chưa kết nối/.test(E.toasts[0]), 'chưa có link Google Sheets → không xác nhận được quyền → không ra file');
  E = env({ list: [] }); await E.run('exportKhExcel_')(); ok(E.fetches.length === 0 && /Chưa có dữ liệu/.test(E.toasts[0]), 'chưa có dữ liệu khách → báo, không gọi máy chủ');
  E = env({ list: [a, b], noXlsx: true }); await E.run('exportKhExcel_')(); ok(E.fetches.length === 0 && /Thư viện Excel/.test(E.toasts[0]), 'thiếu thư viện Excel → báo, không gọi máy chủ');
  // ---- 5) luồng xuất: thành công / huỷ
  E = env({ list: [a, d, b, c], confirm: false }); await E.run('exportKhExcel_')();
  ok(E.written.length === 0 && E.confirms.length === 1 && /Xuất 2 khách \(đã gộp 1 SĐT trùng, bỏ 2 dòng thừa\)/.test(E.confirms[0]) && /TOÀN BỘ khách/.test(E.confirms[0]), 'hộp xác nhận nêu số khách sau gộp + số trùng; bấm Huỷ → không ra file: ' + (E.confirms[0] || '').split('\n')[0]);
  E = env({ list: [a, d, b, c] }); await E.run('exportKhExcel_')();
  ok(E.fetches.length === 1 && E.fetches[0].body.action === 'khExportCheck' && E.fetches[0].body.token === 'TOK123', 'gọi máy chủ khExportCheck kèm token phiên');
  ok(E.written.length === 1 && E.written[0].name === 'DanhSachKH_20261218.xlsx' && E.written[0].wb.sheets.map(s => s.name).join('|') === 'Danh sách KH|Tổng hợp nguồn|SĐT trùng đã gộp', 'duyenht + máy chủ ok + xác nhận → ra 1 file DanhSachKH_<ngày>.xlsx đủ 3 sheet');
  ok(E.written[0].wb.sheets[0].aoa.length === 3 && /Đã xuất 2 khách/.test(E.toasts[E.toasts.length - 1]), 'file có 2 khách (4 bản ghi gộp trùng) + thông báo thành công');
  E = env({ list: [a, b] }); await Promise.all([E.run('exportKhExcel_')(), E.run('exportKhExcel_')()]); ok(E.written.length === 1, 'bấm 2 lần liền: chỉ ra 1 file (có cờ đang chạy)');
  await E.run('exportKhExcel_')(); ok(E.written.length === 2, 'xong rồi bấm lại được (cờ bận được thả)');
  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL KH-EXPORT TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
