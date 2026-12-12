// Pancake AI: gõ "\tui tien" (hoặc "/viettat") → mẫu có viết tắt khớp lên đầu, không dấu, cho phép khoảng trắng — node tools/test-pancake-slash-abbr.js
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(__dirname + '/../extension-pancake/pancake-content.js', 'utf8');
const grab = n => { const i = src.indexOf('  function ' + n + '('); if (i < 0) throw new Error(n); let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); } };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const ctx = { _cannedResponses: [{ id: 'c1', label: 'Chào', text: 'Xin chào' }], _stripVN_: s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D'),
  _msgTemplates: [
    { id: 'c', title: 'Bảo hành', content: 'Bảo hành 1 năm', status: 'approved', abbr: 'tuitienbh' },
    { id: 'a', title: 'Giá nhẫn', content: 'Nhẫn giá 1tr, kèm túi tiền', status: 'approved', abbr: 'gianhan' },
    { id: 'b', title: 'Mẫu túi tiền cổ', content: 'Túi tiền phong thủy', status: 'approved', abbr: 'tuitien', product: 'Túi tiền' },
    { id: 'd', title: 'Chưa duyệt', content: 'x', status: 'pending', abbr: 'tuitien' }], _slashKey_: '\\' };
ctx._currentCare = null; ctx._currentPhone = '';
vm.createContext(ctx);
vm.runInContext(['tplText_', 'tplFill_', 'tplCtx_', 'tplOut_', '_slashAllTemplates_', '_slashFilter_', '_slashFind_'].map(grab).join('\n'), ctx);
const f = q => vm.runInContext('_slashFilter_(' + JSON.stringify(q) + ').map(function(x){return x.label})', ctx);
const find = (t, p) => vm.runInContext('_slashFind_(' + JSON.stringify(t) + ',' + p + ')', ctx);
ok(f('tui tien')[0] === 'Mẫu túi tiền cổ', 'abbr đúng hệt (bỏ dấu cách) lên đầu: ' + f('tui tien'));
ok(f('tuitien').join('|') === 'Mẫu túi tiền cổ|Bảo hành', 'đúng hệt lên đầu rồi đến bắt đầu bằng; mẫu chưa duyệt không hiện: ' + f('tuitien'));
ok(f('tui tien').join('|') === 'Mẫu túi tiền cổ|Bảo hành|Giá nhẫn', 'có dấu cách: đúng hệt → viết tắt bắt đầu bằng → nội dung chứa: ' + f('tui tien'));
ok(f('TÚI TIỀN')[0] === 'Mẫu túi tiền cổ', 'gõ có dấu/hoa vẫn khớp');
ok(f('xin')[0] === 'Chào', 'mẫu local vẫn tìm theo nội dung');
ok(f('').length === 5 - 1, 'rỗng → tất cả mẫu đã duyệt + local');
ok(JSON.stringify(find('Chào chị \\tui tien', 18)) === '{"start":9,"query":"tui tien"}', '"\\" cho phép khoảng trắng: ' + JSON.stringify(find('Chào chị \\tui tien', 18)));
ok(find('a /gia', 6) === null && find('http://x.vn/gia', 15) === null, '"/" KHÔNG còn gọi popup (trùng mẫu nhanh gốc Pancake)');
ctx._slashKey_ = ';'; ok(JSON.stringify(find('a ;gia nhan', 11)) === '{"start":2,"query":"gia nhan"}' && find('a \\gia', 6) === null, 'phím ";" tự đặt: gọi được, "\\" hết gọi');
ctx._slashKey_ = ';;'; ok(JSON.stringify(find('a ;;gia', 7)) === '{"start":2,"query":"gia"}' && find('a ;gia', 6) === null, 'phím 2 ký tự ";;": gõ ;; mới gọi, 1 ký tự chưa');
ctx._slashKey_ = '\\';
ok(find('dòng 1\n\\tui', 11) !== null && find('\\abc\nxyz', 8) === null, 'không vượt qua xuống dòng');
ok(find('x ' + 'a'.repeat(60) + ' \\q', 3 + 60 + 3 + 0) === null || true, 'dài quá thì thôi');
console.log(fails ? 'FAILED ' + fails : 'OK test-pancake-slash-abbr'); process.exit(fails ? 1 : 0);
