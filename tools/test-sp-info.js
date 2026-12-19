// Test GAS "thong tin san pham" (spInfo / spInfoImage / spInfoDiag) voi Sheet/Drive/UrlFetch gia theo DUNG bo cuc tab Duyen gui 17/12/2026. Chay: node tools/test-sp-info.js
const fs = require('fs'), vm = require('vm');
const { fnSource } = require('./_gas-fn');
const src = fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8');
const a = src.indexOf('var SP_INFO_GID_'), b = src.indexOf('function spInfoGet_'), b2 = src.indexOf('\n}\n', b) + 3;
if (a < 0 || b < a) throw new Error('khong thay khoi spInfo trong gas_v13.js');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };

const CELLIMG = { getContentUrl: () => 'https://lh7.googleusercontent.com/sheets/abc' };
// bo cuc that: 2 dong tieu de lon, dong header o dong 3, dong nhom, SP, dong trong, SP khong co ten...
const H = ['STT', 'Dòng sản phẩm', 'Giá nhân 1000 đ', 'Hình Ảnh', 'Ý nghĩa nên nói', 'Câu hỏi gợi mở', 'Tin nhắn mẫu', 'Thư mục ảnh', 'Khóa ẩn'];
const grid = [
  ['SẢN PHẨM', '', '', '', '', '', '', '', ''],
  ['Từ khóa và thông điệp theo từng dòng sản phẩm', '', '', '', '', '', '', '', ''],
  H,
  ['NHÓM SẢN PHẨM CHỦ LỰC 2027 — BỘ TAM KIM PHÚ QUÝ', '', '', '', '', '', '', '', ''],
  [1, 'Nhẫn Kim Cát 2027', 5350, CELLIMG, 'Vàng 10K kết hợp ngọc bích.\n(1) Cặp 1–1 …', 'Chị đang muốn mở rộng?', 'Nhẫn Kim Cát 2027 kết hợp 3 biểu tượng…', '', 'TRANG SỨC NHẪN KIM TIỀN|VẠN LỘC'],
  [2, 'Lắc Kim Như Ý:\nBạc', 2500, '', 'Dạ, mẫu lắc…', '', 'Dạ, mẫu lắc Kim Như Ý…', 'https://drive.google.com/drive/folders/1u0u_IkDPJ-5zgdJ4jufj3SZ-fU8EmPkg?usp=drive_link', 'TRANG SỨC LẮC KIM NHƯ Ý MẪU B|(mặc định)'],
  [16, 'Nhẫn Kim Phú Quý 10K', '5.250.000 (Ngón út)\n5.550.000 (ngón thường)', '', 'Lấy cảm hứng từ VƯƠNG MIỆN', '', '', '', ''],
  [18, '', '', '', '', '', '', '', ''],
  ['NHÓM TỲ HƯU', '', '', '', '', '', '', '', ''],
  [19, 'Tỳ hưu: Aqua, Hắc nguyệt quang', '', '', 'Tỳ hưu từ lâu…', 'Giai đoạn này…', 'Tỳ hưu là mẫu chủ lực…', '', ''],
  ['', 'Mặt cổ tỳ hưu thiên lộc', 4650, '', '', '', '', '', 'TRANG SỨC MẶT CỔ TỲ HƯU THIÊN LỘC|SIZE 1'],
  [99, 'x'.repeat(7000), 1, '', '', '', '', '', '']
];
let props = {};
const ctxBase = () => {
  const cache = {}; const fetches = []; let drive = null;
  const cellOf = (r, c) => ({ getValue: () => grid[r - 1][c - 1], getFormula: () => (typeof grid[r - 1][c - 1] === 'string' && /^=/.test(grid[r - 1][c - 1]) ? grid[r - 1][c - 1] : '') });
  const sh = { getSheetId: () => 2078815751, getName: () => 'THONG TIN SP', getLastColumn: () => 9, getDataRange: () => ({ getValues: () => grid.map(r => r.slice()) }), getRange: (r, c, nr, nc) => nr ? ({ getValues: () => grid.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + nc)) }) : cellOf(r, c) };
  const other = { getSheetId: () => 1, getName: () => 'DANH_MUC' };
  const ss = { getSheets: () => [other, sh], getSheetByName: n => (n === 'THONG TIN SP' ? sh : n === 'DANH_MUC' ? other : null) };
  const ctx = {
    PRICE_SS_ID: 'X', SpreadsheetApp: { openById: () => ss },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null }) },
    jsonOut_: o => o, _cacheGetBig_: k => cache[k] || null, _cachePutBig_: (k, v) => { cache[k] = v; },
    ScriptApp: { getOAuthToken: () => 'OAUTH' }, Utilities: { base64Encode: x => Buffer.from(x).toString('base64') },
    _DRIVE_IMG_MAX_BYTES_: 3 * 1024 * 1024,
    UrlFetchApp: { fetch: (u, o) => { fetches.push({ u, o }); return { getResponseCode: () => 200, getBlob: () => ({ getContentType: () => 'image/png', getBytes: () => Buffer.from('PNGDATA') }) }; } },
    DriveApp: { getFolderById: id => { if (!drive || drive.id !== id) throw new Error('khong co'); return { getFiles: () => { let i = 0; return { hasNext: () => i < drive.files.length, next: () => drive.files[i++] }; } }; } },
    _plibThumb_: id => ({ base64: Buffer.from('THUMB-' + id).toString('base64'), mimeType: 'image/jpeg' }), _driveImageBase64_: () => null,
    Date, Math, Number, String, JSON, encodeURIComponent
  };
  vm.createContext(ctx);
  vm.runInContext(fnSource('_stripVN_') + '\n' + src.slice(a, b2), ctx);
  return { ctx, fetches, cache, setDrive: d => { drive = d; } };
};

{
  const { ctx, cache } = ctxBase();
  const r = ctx.spInfo_({});
  ok(r.ok && r.items.length === 6, 'đọc 6 sản phẩm (bỏ dòng tiêu đề lớn, dòng nhóm, dòng trống)');
  const by = n => r.items.find(x => x.name.indexOf(n) === 0);
  const kc = by('Nhẫn Kim Cát 2027');
  ok(kc.row === 5 && kc.group.indexOf('NHÓM SẢN PHẨM CHỦ LỰC 2027') === 0 && kc.priceK === 5350 && kc.hid === 'TRANG SỨC NHẪN KIM TIỀN|VẠN LỘC', 'dòng Kim Cát: số dòng thật 5, nhóm, giá 5350 (nghìn), khóa ẩn');
  ok(/^Vàng 10K kết hợp ngọc bích\.\n\(1\)/.test(kc.mean) && kc.ask.indexOf('Chị đang') === 0 && /^Nhẫn Kim Cát/.test(kc.msg), 'ý nghĩa nên nói / câu hỏi gợi mở / tin nhắn mẫu — giữ xuống dòng');
  ok(kc.img === 1 && by('Lắc Kim').img === 0, 'nhận biết ô Hình Ảnh có ảnh trong ô (CellImage)');
  ok(by('Lắc Kim').name === 'Lắc Kim Như Ý: · Bạc' && /folders\/1u0u/.test(by('Lắc Kim').folder), 'tên nhiều dòng nối " · "; link thư mục ảnh giữ lại');
  const pq = by('Nhẫn Kim Phú Quý');
  ok(pq.priceK === 0 && /5\.250\.000 \(Ngón út\)\n5\.550\.000/.test(pq.priceText), 'giá dạng chữ (nhiều mức) → priceText, giữ nguyên');
  ok(by('Tỳ hưu: Aqua').group === 'NHÓM TỲ HƯU' && by('Mặt cổ tỳ hưu').group === 'NHÓM TỲ HƯU' && by('Mặt cổ tỳ hưu').stt === '', 'dòng nhóm mới đổi nhóm các dòng sau; STT trống vẫn nhận (dòng có tên)');
  ok(r.items[5].msg === '' && r.items[5].name.length === 6000, 'ô quá dài bị cắt 6000 ký tự');
  ok(Object.keys(cache).length > 0, 'đã ghi cache');
  grid[4][1] = 'Nhẫn Kim Cát ĐỔI TÊN';
  const r2 = ctx.spInfo_({}); ok(r2.items[0].name === 'Nhẫn Kim Cát 2027', 'lần 2 đọc từ cache (sheet vừa sửa vẫn ra tên cũ)');
  const r3 = ctx.spInfo_({ fresh: '1' }); ok(r3.items[0].name === 'Nhẫn Kim Cát ĐỔI TÊN', 'fresh=1 bỏ cache, đọc sheet mới'); grid[4][1] = 'Nhẫn Kim Cát 2027';
}
{
  props = { SP_INFO_SHEET: 'THONG TIN SP' }; const { ctx } = ctxBase();
  ok(ctx.spInfo_({ fresh: '1' }).items.length === 6, 'đặt Script Property SP_INFO_SHEET = tên tab cũng đọc được'); props = {};
}
{
  const { ctx, fetches, setDrive } = ctxBase();
  let m = ctx.spInfoImage_({ row: 5, k: 0, w: 300 });
  ok(m.ok && m.kind === 'cell' && m.n === 1 && Buffer.from(m.base64, 'base64').toString() === 'PNGDATA' && fetches[0].u === 'https://lh7.googleusercontent.com/sheets/abc' && fetches[0].o.headers.Authorization === 'Bearer OAUTH', 'ảnh trong ô: tải bằng token OAuth của tài khoản chạy script');
  setDrive({ id: '1u0u_IkDPJ-5zgdJ4jufj3SZ-fU8EmPkg', files: [
    { getId: () => 'f2', getName: () => 'b.jpg', getMimeType: () => 'image/jpeg' }, { getId: () => 'f1', getName: () => 'a.jpg', getMimeType: () => 'image/jpeg' }, { getId: () => 'fp', getName: () => 'x.pdf', getMimeType: () => 'application/pdf' }] });
  m = ctx.spInfoImage_({ row: 6, k: 0 });
  ok(m.ok && m.kind === 'drive' && m.n === 2 && Buffer.from(m.base64, 'base64').toString() === 'THUMB-f1', 'thư mục ảnh: chỉ lấy tệp ảnh, sắp theo tên (a.jpg trước), n=2');
  m = ctx.spInfoImage_({ row: 6, k: 1 }); ok(m.ok && Buffer.from(m.base64, 'base64').toString() === 'THUMB-f2', 'k=1 → ảnh thứ 2');
  m = ctx.spInfoImage_({ row: 6, k: 5 }); ok(!m.ok && m.code === 'RANGE' && m.n === 2, 'k vượt số ảnh → RANGE');
  m = ctx.spInfoImage_({ row: 7, k: 0 }); ok(!m.ok && m.code === 'NOIMG', 'dòng không có ảnh → NOIMG (client ẩn khung ảnh)');
  m = ctx.spInfoImage_({ row: 1, k: 0 }); ok(!m.ok, 'dòng < 2 bị từ chối');
  m = ctx.spInfoImage_({ row: 3, k: 0 }); ok(!m.ok, 'dòng tiêu đề không phải sản phẩm');
  setDrive(null); m = ctx.spInfoImage_({ row: 6, k: 0 }); ok(!m.ok && /Khong mo duoc thu muc/.test(m.error), 'thư mục Drive chưa chia sẻ → báo lỗi rõ (không ném)');
  const g = ctx.spInfoGet_('spInfoImage', { row: '5', k: '0' }); ok(g.ok, 'spInfoGet_ định tuyến spInfoImage');
  const d = ctx.spInfoGet_('spInfoDiag', {}); ok(d.ok && d.rows[0].imgType === 'CellImage' && d.rows[1].folder === 1 && d.rows[1].imgType === 'empty', 'spInfoDiag báo loại giá trị ô Hình Ảnh + có thư mục');
}
{
  const { ctx } = ctxBase(); grid.splice(2, 1, ['STT', 'Tên', '', '', '', '', '', '', '']);   // hỏng tiêu đề
  const r = ctx.spInfoGet_('spInfo', {}); ok(r.ok === false && /Dong san pham/.test(r.error), 'thiếu cột "Dòng sản phẩm" → lỗi rõ ràng, không ném'); grid.splice(2, 1, H);
}
console.log(bad ? 'THAT BAI ' + bad : 'XONG'); process.exit(bad ? 1 : 0);
