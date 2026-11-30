// Trích NGUYÊN VĂN các hàm GAS thật (khớp ngoặc nhọn) từ gas_v13.js để test nạp từng phần dùng hàm thật thay vì bản giả.
// Dùng: require('./_gas-fn').load(ctx, ['normPhone_','isValidVnPhone_'])
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
function fnSource(name) {
  const i = SRC.indexOf('function ' + name + '(');
  if (i < 0) throw new Error('khong thay ham ' + name);
  let d = 0, j = SRC.indexOf('{', i);
  for (let k = j; k < SRC.length; k++) { const c = SRC[k]; if (c === '{') d++; else if (c === '}') { d--; if (d === 0) return SRC.slice(i, k + 1); } }
  throw new Error('khong khop ngoac ham ' + name);
}
exports.load = (ctx, names) => names.forEach(n => vm.runInContext(fnSource(n), ctx));
exports.fnSource = fnSource;
