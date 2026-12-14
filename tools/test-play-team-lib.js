// Test "dành riêng viết tắt/thu-vien-nhom/Code.gs" bằng Google giả lập. Chạy: node tools/test-play-team-lib.js
const fs = require('fs'), vm = require('vm'), crypto = require('crypto'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'dành riêng viết tắt', 'thu-vien-nhom', 'Code.gs'), 'utf8');
const A = 'https://drive.google.com/file/d/AAAAAAAAAAAA/view', B = 'https://drive.google.com/open?id=BBBBBBBBBBBB';
let rows = [], sheet = null, props = {}, n = 0, fails = 0;
const sh = { getLastRow: () => rows.length, appendRow: (r) => rows.push(r), setFrozenRows() {}, getDataRange: () => ({ getValues: () => rows.map((r) => r.slice()) }) };
const ctx = {
  SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: () => sheet, insertSheet: () => (sheet = sh) }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props[k], setProperty: (k, v) => { props[k] = v; } }) },
  Utilities: { getUuid: () => 'ma-' + (++n) + '-abcdefghijklmnopqrstuvwxyz', base64Encode: (b) => Buffer.from(b).toString('base64'),
    computeDigest: (a, s) => [...crypto.createHash('md5').update(s).digest()], DigestAlgorithm: {}, Charset: {} },
  DriveApp: { getFileById: (id) => ({ getName: () => id + '.png', getBlob: () => ({ getContentType: () => 'image/png', getBytes: () => Buffer.from(id) }) }) },
  ContentService: { MimeType: {}, createTextOutput: (t) => ({ setMimeType: () => t }) }, Logger: { log() {} },
};
vm.createContext(ctx); vm.runInContext(src, ctx);
const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
const get = (p) => JSON.parse(ctx.doGet({ parameter: p }));
ctx.caiDat(); const key = props.MA;
ok(rows.length === 2 && key && key.length === 20, 'caiDat tạo tiêu đề + ví dụ + mã');
ctx.caiDat(); ok(rows.length === 2 && props.MA === key, 'chạy lại không thêm dòng, không đổi mã');
rows.push(['gia', '', 'Giá 1', 'SP', A, '', ''], ['gia', '', 'Giá 2', 'SP', A + '\n' + B, '', ''], ['anh', '', '', 'SP', B, '', ''], ['rg', '', 'Của Lan', '', '', '', 'Lan'], ['', '', 'bỏ', '', '', '', '']);
ok(get({ action: 'vietTat' }).error && get({ action: 'vietTat', key: 'sai' }).error, 'thiếu/sai mã → lỗi, không lộ dữ liệu');
const r = get({ action: 'vietTat', key, by: 'Hoa' }).snippets, gia = r.find((m) => m.abbr === 'gia');
ok(r.map((m) => m.abbr).join() === 'ch,gia,anh', 'người khác không thấy mục riêng: ' + r.map((m) => m.abbr));
ok(gia.options.join() === 'Giá 1,Giá 2' && gia.images.map((f) => f.id).join() === 'AAAAAAAAAAAA,BBBBBBBBBBBB', 'gộp dòng cùng viết tắt, ảnh không lặp');
const lan = get({ action: 'vietTat', key, by: ' lan ' }).snippets.find((m) => m.abbr === 'rg');
ok(lan && lan.scope === 'me', 'đúng tên thì thấy mục riêng');
ok(get({ action: 'vietTat', key }).snippets.find((m) => m.abbr === 'gia').id === gia.id, 'id ổn định giữa các lần tải');
ok(get({ action: 'vietTatImage', key, id: 'AAAAAAAAAAAA' }).base64 === Buffer.from('AAAAAAAAAAAA').toString('base64'), 'tải được ảnh có trong thư viện');
ok(get({ action: 'vietTatImage', key, id: 'ZZZZZZZZZZZZ' }).ok === false, 'không cho lấy tệp Drive bất kỳ');
ctx.doiMa(); ok(props.MA !== key && get({ action: 'vietTat', key }).error, 'đổi mã → link cũ hết dùng');
console.log(fails ? 'FAILED ' + fails : 'PASSED'); process.exit(fails ? 1 : 0);
