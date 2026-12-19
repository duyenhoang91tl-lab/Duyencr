#!/usr/bin/env node
// Test (2026-12-19): ho so khach, tab Lich su (Pos) hien ma van don (EMS...) tren moi don. Ham _renderPosHistoryHtml_ (js/03).
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '03-fn-refreshopendptab.js'), 'utf8');
const i = src.indexOf('function _renderPosHistoryHtml_('); let d = 0, k = src.indexOf('{', i), e = k;
for (; e < src.length; e++) { if (src[e] === '{') d++; else if (src[e] === '}' && --d === 0) break; }
const ctx = { esc: s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), fmtVND: n => String(n) + 'đ' };
const fnSrc = (head) => { const a = src.indexOf(head); let dd = 0, kk = src.indexOf('{', a), ee = kk; for (; ee < src.length; ee++) { if (src[ee] === '{') dd++; else if (src[ee] === '}' && --dd === 0) break; } return src.slice(a, ee + 1); };
vm.createContext(ctx); vm.runInContext(fnSrc('function _shipTagHtml_('), ctx); vm.runInContext(src.slice(i, e + 1), ctx);
const row = (o) => Object.assign({ date: '2026-12-05', revenue: 500000, product: 'Nhan bac', source: 'Facebook', sale: 'anh', status: 'Đang giao hàng', note: '' }, o);
ctx.rows = [row({ tracking: 'EE123VN', carrier: 'EMS' }), row({}), row({ tracking: '<b>z</b>' })];
const h = vm.runInContext('_renderPosHistoryHtml_({}, rows)', ctx);
ok(h.includes('🚚 EMS: EE123VN'), 'don co van don: hien "🚚 EMS: ma"');
ok((h.match(/🚚/g) || []).length === 2, 'don khong co van don → khong hien (2/3 don co)');
ok(h.includes('🚚 &lt;b&gt;z&lt;/b&gt;') && !h.includes('<b>z</b>'), 'khong co don vi VC → chi ma, co escape');
ok(h.includes('data-copy="EE123VN"') && h.includes('navigator.clipboard.writeText(this.getAttribute') && h.includes('📋'), 'ma van don bam = copy (data-copy + onclick + bieu tuong)');
ok(h.includes('data-copy="&lt;b&gt;z&lt;/b&gt;"'), 'data-copy duoc escape');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL OK'); process.exit(fails ? 1 : 0);
