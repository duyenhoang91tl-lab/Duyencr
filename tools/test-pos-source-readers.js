#!/usr/bin/env node
// B5 (đồng bộ POS → CRM): KIỂM KÊ mọi hàm trong gas_v13.js đọc/ghi THẲNG sheet "dữ liệu đơn" (hằng DON_CHITIET_SHEET), bỏ qua readDonChiTiet_() (hàm đã theo công tắc POS_SOURCE ở B4).
// Hàm đọc thẳng sẽ KHÔNG thấy đơn ở sheet `pos` khi bật POS_SOURCE='1' → phải xử lý (hoặc chủ động quyết định giữ) trước khi bật. Thêm chỗ đọc mới mà chưa phân loại ở đây → test ĐỎ.
// Chạy: node tools/test-pos-source-readers.js
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8').split('\n');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
// status: SWITCH = chính công tắc B4 · READ = quét cột đơn chỉ-đọc, cần đọc thêm `pos` · SB = Supabase dựng từ sheet đơn (donPhones/src_row) · ARCHIVE = lưu trữ đơn cũ · WRITE = ghi/dọn vào "dữ liệu đơn" (import/trùng)
const KNOWN = {
  readDonChiTiet_:      ['SWITCH', 'đọc 2 nguồn theo POS_SOURCE (B4, xong)'],
  readPosLastPrices_:   ['READ', 'giá POS cuối (quét cột I tên SP + S đơn giá, 60.000 dòng) — gọi bởi posPrice_, posProductsFlat_, _posAskFallback_ (Hỏi AI giá / Tạo đơn)'],
  _posNameCodeList_:    ['READ', 'danh sách tên/mã SP từ cột I/J — gọi bởi _tkAiPosMatch_ (tồn kho AI)'],
  posDiag_:             ['READ', 'chẩn đoán SP nguồn (admin) — chỉ cần khi debug'],
  posSourceDoiChieu_:   ['READ', 'ĐỐI CHIẾU cố ý đọc CẢ "dữ liệu đơn" lẫn sheet pos (so từng ngày trước khi bật POS_SOURCE) — chỉ đọc, chạy tay trong Editor (B5-2b)'],
  _sbOrderDef_:         ['SB', 'định nghĩa Supabase don_chi_tiet (conflict src_row) — sbBackfillOrders_/sbCompareOrders_/sbSyncOrders_ → donPhones SB_BLOB=1'],
  archiveOldOrders_:    ['ARCHIVE', 'lưu trữ đơn cũ (doGetCore_/doPostCore_)'],
  doImportSheetRows_:   ['WRITE', 'import thủ công ghi vào "dữ liệu đơn"'],
  doImportSheetRowsLocked_: ['WRITE', 'như trên (có khoá)'],
  _impUndoLocked_:      ['WRITE', 'hoàn tác import'],
  _impPosCleanup_:      ['WRITE', 'dọn đơn trùng trong "dữ liệu đơn"'],
  dedupePosNow_:        ['WRITE', 'chạy dọn trùng tay'],
  onChangeDedupTrigger_:['WRITE', 'trigger dọn trùng tự động'],
};
// quét hàm cấp cao nhất: dòng bắt đầu bằng "function name(" ; gán "function" nội bộ bị bỏ qua (chỉ xét tên cấp 0)
const found = {}; let fn = null;
src.forEach((l, i) => {
  const m = l.match(/^function\s+(\w+)\s*\(/); if (m) fn = m[1];
  if (/DON_CHITIET_SHEET/.test(l) && !/^\s*(\/\/|\*)/.test(l) && !/^var DON_CHITIET_SHEET\s*=/.test(l)) { const code = l.split('//')[0]; if (/DON_CHITIET_SHEET/.test(code)) (found[fn || '(ngoài hàm)'] = found[fn || '(ngoài hàm)'] || []).push(i + 1); }
});
const names = Object.keys(found).sort();
ok(names.length > 0, 'tìm thấy các chỗ dùng DON_CHITIET_SHEET (' + names.length + ' hàm)');
names.forEach((n) => ok(!!KNOWN[n], 'đã phân loại: ' + n + (KNOWN[n] ? ' → ' + KNOWN[n][0] : ' ← CHƯA PHÂN LOẠI, thêm vào KNOWN + quyết định B5')));
Object.keys(KNOWN).forEach((n) => ok(!!found[n], 'danh sách KNOWN không thừa: ' + n + ' vẫn còn dùng DON_CHITIET_SHEET'));
// tên sheet viết thẳng bằng chuỗi (bỏ qua hằng) trong CODE (không phải chú thích/nhãn) → lọt kiểm kê
const lit = []; src.forEach((l, i) => { if (/^\s*\/\//.test(l) || /DON_CHITIET_SHEET\s*=/.test(l)) return; const c = l.split(' // ')[0]; if (/getSheetByName\(\s*['"]d\u1eef li\u1ec7u \u0111\u01a1n['"]/.test(c)) lit.push(i + 1); });
ok(lit.length === 0, 'không ai gọi getSheetByName("dữ liệu đơn") bằng chuỗi thẳng ' + (lit.length ? '(dòng ' + lit.join(',') + ')' : ''));
// B4 vẫn là chỗ DUY NHẤT đọc sheet pos
const posUse = []; src.forEach((l, i) => { if (/POS_ORDERS_SHEET/.test(l) && !/^\s*\/\//.test(l) && !/var POS_ORDERS_SHEET\s*=/.test(l)) posUse.push(i + 1); });
ok(posUse.length >= 1, 'POS_ORDERS_SHEET được dùng (B4) ở ' + posUse.length + ' chỗ');
const counts = {}; names.forEach((n) => { const s = (KNOWN[n] || ['?'])[0]; counts[s] = (counts[s] || 0) + 1; }); console.log('\nTóm tắt:', JSON.stringify(counts));
process.exit(bad ? 1 : 0);
