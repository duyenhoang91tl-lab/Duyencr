#!/usr/bin/env node
// Test: trang gốc phải chặn kéo-để-làm-mới / vuốt-quay-lại (css/01-base.css). Chạy: node tools/test-overscroll.js
const fs = require('fs'), path = require('path'); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..'), css = fs.readFileSync(path.join(root, 'css/01-base.css'), 'utf8'), html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const noCmt = css.replace(/\/\*[\s\S]*?\*\//g, '');
const m = noCmt.match(/(^|\})\s*html\s*,\s*body\s*\{([^}]*)\}/m);
ok(!!m, 'có quy tắc "html,body{...}" ở css/01-base.css');
const body = m ? m[2] : '';
ok(/overscroll-behavior-y\s*:\s*none/.test(body), 'html,body: overscroll-behavior-y:none (chặn kéo xuống để tải lại)');
ok(/overscroll-behavior-x\s*:\s*none/.test(body), 'html,body: overscroll-behavior-x:none (chặn vuốt ngang = quay lại trang trước)');
ok(!/overscroll-behavior(-[xy])?\s*:\s*(auto|contain)/.test(body), 'không bị ghi đè auto/contain trong cùng quy tắc');
// quy tắc không nằm trong @media (phải áp mọi thiết bị)
const idx = m ? noCmt.indexOf(m[0]) + m[1].length : -1; const before = noCmt.slice(0, idx); const opens = (before.match(/\{/g) || []).length, closes = (before.match(/\}/g) || []).length;
ok(m && opens === closes, 'quy tắc ở cấp ngoài cùng, không bọc trong @media');
ok(/css\/01-base\.css\?v=20261219e/.test(html), 'index.html đã tăng ?v= của 01-base.css (để máy khách tải bản mới)');
// không phá cuộn khung bên trong: không đặt overflow:hidden cho html/body trong quy tắc này
ok(!/overflow\s*:/.test(body), 'không đụng overflow (khung cuộn bên trong vẫn cuộn)');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL OVERSCROLL TESTS PASSED'); process.exit(fails ? 1 : 0);
