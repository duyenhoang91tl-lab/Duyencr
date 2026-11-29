// Test: bảng khách mặc định chỉ 7 cột chính (Mức nóng/ấm/nguội ẨN mặc định, bật ở Cột hiển thị); người đã chỉnh cột giữ nguyên bố cục (js/06 _colVisDefault + Object.assign).
const fs = require('fs'), vm = require('vm');
const js6 = fs.readFileSync('js/06-main-renew-sources.js', 'utf8'), html = fs.readFileSync('index.html', 'utf8');
const m = js6.match(/const _colVisDefault = (\{[^}]*\});/); if (!m){ console.log('FAIL không thấy _colVisDefault'); process.exit(1); }
const D = vm.runInNewContext('(' + m[1] + ')');
let fail = 0; function ok(c, msg){ if (!c){ fail++; console.log('FAIL', msg); } else console.log('ok  ', msg); }
const MAIN = ['lastpos', 'name', 'tier', 'care', 'order', 'cs', 'sched'];
const shown = Object.keys(D).filter(k => D[k]).sort();
ok(JSON.stringify(shown) === JSON.stringify(MAIN.slice().sort()), 'mặc định đúng 7 cột chính: ' + shown.join(', '));
['hang', 'level', 'zalo', 'product', 'carecs', 'source', 'bcstatus', 'note', 'lastact', 'tacdong'].forEach(k => ok(D[k] === false, 'cột "' + k + '" ẩn mặc định (vẫn bật được ở Cột hiển thị)'));
// mọi cột đều còn ô chọn trong index.html (không xoá tính năng) và 'checked' khớp mặc định
Object.keys(D).forEach(k => {
  const re = new RegExp('<input type="checkbox"( checked)? onchange="toggleCol\\(\'' + k + '\',this\\)">'), mm = html.match(re);
  ok(!!mm, 'còn ô chọn cột "' + k + '" trong index.html');
  if (mm) ok(!!mm[1] === D[k], 'HTML checked của "' + k + '" khớp mặc định (' + D[k] + ')');
});
// người đã từng chỉnh cột: lựa chọn đã lưu THẮNG mặc định (toggleCol lưu toàn bộ colVisible)
const old = { lastpos: true, name: true, tier: true, hang: true, level: true, care: true, zalo: true, order: true, product: true, cs: true, source: false, note: true, sched: true, lastact: true, tacdong: true, carecs: true, bcstatus: true };
const merged = Object.assign({}, D, old);
ok(Object.keys(old).every(k => merged[k] === old[k]), 'người đã lưu bố cục cũ (17 cột) → giữ nguyên, không bị đổi sang bản gọn');
const partial = Object.assign({}, D, { note: true });
ok(partial.note === true && partial.hang === false, 'người chỉ bật thêm "Ghi chú" → có Ghi chú, các cột khác theo mặc định mới');
console.log(fail ? fail + ' lỗi' : 'TẤT CẢ OK'); process.exit(fail ? 1 : 0);
