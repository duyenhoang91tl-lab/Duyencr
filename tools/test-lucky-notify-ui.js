#!/usr/bin/env node
// Chuông 🔔 xin/duyệt thêm mã bốc thăm (js/39-fn-notify.js, kind luckyreq/luckydec, refType 'lucky'). Chạy: node tools/test-lucky-notify-ui.js -> "ALL LUCKY-NOTIFY-UI TESTS PASSED"
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const nt = fs.readFileSync(path.join(__dirname, '..', 'js', '39-fn-notify.js'), 'utf8');
const gas = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const fnSrc = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}') { d--; if (!d) return src.slice(i, k + 1); } } };
const opened = [], toasts = [], marked = [];
const ctx = { toast: m => toasts.push(m), luckyOpen_: () => opened.push(1), _ntMark: ids => marked.push(ids), ntClose() {}, console };
vm.createContext(ctx);
vm.runInContext(['_ntIsTaskEvt', '_ntTaskIcon', 'ntOpenItem'].map(n => fnSrc(nt, n)).join('\n') + '\nvar _ntItems = [{ id: "n1", kind: "luckyreq", refType: "lucky", refId: "LQ1", read: true }, { id: "n2", kind: "luckydec", refType: "lucky", refId: "LQ1", read: false }];', ctx);
vm.runInContext('ntOpenItem("n1")', ctx); ok(opened.length === 1, 'bấm chuông xin duyệt → mở tab Mã bốc thăm');
vm.runInContext('ntOpenItem("n2")', ctx); ok(opened.length === 2 && marked.length === 1, 'bấm chuông kết quả duyệt → mở tab + đánh dấu đã đọc');
ok(vm.runInContext('_ntIsTaskEvt({kind:"luckyreq"}) && _ntIsTaskEvt({kind:"luckydec"})', ctx) === true, 'dùng câu đầy đủ của máy chủ (không hiện "đã nhắc bạn…")');
ok(vm.runInContext('_ntTaskIcon({kind:"luckyreq"}) + _ntTaskIcon({kind:"luckydec"})', ctx) === '🎁🎁', 'biểu tượng 🎁');
ctx.luckyOpen_ = undefined; vm.runInContext('ntOpenItem("n1")', ctx); ok(/Ctrl\+F5/.test(toasts[0] || ''), 'web cũ chưa có luckyOpen_ → báo tải lại, không lỗi');
ok(/_luckyNotify_\(_luckyUsernames_\(null, true\), who\.name \|\| sale, 'luckyreq', reqId/.test(gas) && /'luckydec', reqId/.test(gas) && /kind, 'lucky', String\(reqId\)/.test(gas), 'khớp backend: kind luckyreq/luckydec, refType lucky, refId = mã yêu cầu');
console.log(fails ? '\nFAILED ' + fails : '\nALL LUCKY-NOTIFY-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
