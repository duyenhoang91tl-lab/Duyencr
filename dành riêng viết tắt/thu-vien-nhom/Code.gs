/**
 * THƯ VIỆN VIẾT TẮT CHO ĐỘI NHÓM — dùng với app "Viết Tắt" bản CH Play.
 * Dán toàn bộ file này vào Apps Script của MỘT Google Sheet mới (Tiện ích mở rộng → Apps Script), chạy hàm caiDat 1 lần,
 * rồi Triển khai thành Ứng dụng web. Xem HUONG-DAN.md. KHÔNG dán vào dự án Apps Script của CRM.
 */
var TEN_TRANG = 'thu_vien';
var COT = ['viet_tat', 'tu_khoa', 'noi_dung', 'thu_muc', 'anh', 'ghi_am', 'rieng_cho'];

/** Chạy 1 lần: tạo trang tính có tiêu đề cột + dòng ví dụ, sinh mã đội nhóm. Chạy lại không xoá dữ liệu. */
function caiDat() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(TEN_TRANG) || ss.insertSheet(TEN_TRANG);
  if (sh.getLastRow() === 0) {
    sh.appendRow(COT);
    sh.appendRow(['ch', 'chào hỏi', 'Chào {tên}, mình có thể giúp gì cho bạn ạ?', 'Chung', '', '', '']);
    sh.setFrozenRows(1);
  }
  var p = PropertiesService.getScriptProperties();
  if (!p.getProperty('MA')) p.setProperty('MA', taoMa_());
  Logger.log('MÃ ĐỘI NHÓM: ' + p.getProperty('MA') + '  →  link gửi nhân viên = <link Ứng dụng web>?key=' + p.getProperty('MA'));
}

/** Đổi mã khi có người nghỉ: link cũ hết dùng được, gửi link mới cho người còn lại. */
function doiMa() {
  PropertiesService.getScriptProperties().setProperty('MA', taoMa_());
  caiDat();
}

function taoMa_() { return Utilities.getUuid().replace(/-/g, '').slice(0, 20); }

function doGet(e) {
  var q = (e && e.parameter) || {};
  var ma = PropertiesService.getScriptProperties().getProperty('MA');
  if (!ma || q.key !== ma) return json_({ error: 'Sai mã đội nhóm — xin trưởng nhóm link mới' });
  var muc = docMuc_(String(q.by || ''));
  if (q.action === 'vietTat') return json_({ snippets: muc });
  if (q.action === 'vietTatImage' || q.action === 'vietTatAudio') {
    var khoa = q.action === 'vietTatImage' ? 'images' : 'audios';
    // Chỉ trả tệp CÓ GHI trong thư viện (và người này được xem) — không cho lấy tệp Drive bất kỳ.
    var co = muc.some(function (m) { return m[khoa].some(function (f) { return f.id === q.id; }); });
    if (!co) return json_({ ok: false, error: 'Không có tệp này' });
    var file = DriveApp.getFileById(q.id);
    var blob = file.getBlob();
    return json_({ ok: true, name: file.getName(), mimeType: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()) });
  }
  return json_({ error: 'Yêu cầu không hỗ trợ' });
}

/** Các dòng cùng viết tắt + thư mục (+ người riêng) = 1 mục nhiều lựa chọn. */
function docMuc_(ten) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TEN_TRANG);
  if (!sh) return [];
  var rows = sh.getDataRange().getValues();
  var head = rows.shift().map(function (h) { return String(h).trim().toLowerCase(); });
  var theo = {}, ds = [];
  rows.forEach(function (r) {
    function o(c) { var i = head.indexOf(c); return i < 0 ? '' : String(r[i]).trim(); }
    var tat = o('viet_tat'), rieng = o('rieng_cho'), nhom = o('thu_muc');
    if (!tat) return;
    if (rieng && rieng.toLowerCase() !== ten.trim().toLowerCase()) return;
    var k = [nhom, tat.toLowerCase(), rieng.toLowerCase()].join('|');
    var m = theo[k];
    if (!m) {
      m = theo[k] = { id: md5_(k), abbr: tat, keyword: o('tu_khoa'), nhom: nhom, scope: rieng ? 'me' : 'team', options: [], images: [], audios: [], updatedAt: 1 };
      ds.push(m);
    }
    var chu = o('noi_dung');
    if (chu && m.options.indexOf(chu) < 0) m.options.push(chu);
    themTep_(m.images, o('anh'));
    themTep_(m.audios, o('ghi_am'));
  });
  return ds.filter(function (m) { return m.options.length || m.images.length || m.audios.length; });
}

/** Ô có thể chứa nhiều link Drive (cách nhau bằng xuống dòng hoặc dấu cách). */
function themTep_(list, o) {
  o.split(/\s+/).forEach(function (l) {
    var x = l.match(/\/d\/([A-Za-z0-9_-]{10,})/) || l.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
    if (x && !list.some(function (f) { return f.id === x[1]; })) list.push({ id: x[1] });
  });
}

function md5_(s) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, s, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join('');
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
