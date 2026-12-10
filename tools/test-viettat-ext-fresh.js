// Pancake AI viết tắt: dữ liệu (ảnh vừa thêm ở CRM) không được cũ quá 1 phút và phải tự nạp lại khi đang gõ. Chạy: node tools/test-viettat-ext-fresh.js
const fs = require('fs'), assert = require('assert');
const s = fs.readFileSync(__dirname + '/../extension-pancake/pancake-viettat.js', 'utf8');
const m = /const STALE_MS = ([\d* ]+);/.exec(s); assert(m, 'thiếu STALE_MS');
assert(eval(m[1]) <= 60000, 'STALE_MS phải ≤ 60 giây (đang ' + m[0] + ')');
const i = s.indexOf("addEventListener('input'"), n = s.indexOf('refresh(false)', i), g = s.indexOf('!snippets.length', i);
assert(i > 0 && n > i && n < g, 'handler gõ phải gọi refresh(false) TRƯỚC khi thoát vì chưa có dữ liệu');
console.log('OK: viettat ext tự nạp lại dữ liệu mới (STALE ≤ 60s + nạp nền khi gõ)');
