#!/usr/bin/env node
// Test bộ đo "luồng chính bị đứng" trong báo cáo chẩn đoán (js/59-conn-diag.js: _cdMainThread). Chạy: node tools/test-main-thread-diag.js
// Không cần jsdom: chạy mã trong vm với PerformanceObserver giả (giao các mục longtask/paint rồi đọc chuỗi báo cáo).
const fs = require('fs'), vm = require('vm'), path = require('path'); let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '59-conn-diag.js'), 'utf8');
// chỉ nạp đoạn đo (từ chú thích "ĐO LUỒNG CHÍNH" tới hết hàm _cdMainThread) để không phụ thuộc DOM
const a = src.indexOf('var _cdLong = []'), b = src.indexOf('function _cdMainThread()'), e = src.indexOf('\n}\n', b) + 3;
ok(a > 0 && b > a && e > b, 'tìm thấy khối đo trong js/59');
const block = src.slice(a, e);
function run(types, entries) {
  const obs = []; const ctx = { PerformanceObserver: function (cb) { this.cb = cb; this.observe = (o) => { if (types.indexOf(o.type) < 0) throw new Error('unsupported'); obs.push({ type: o.type, cb }); }; } };
  vm.createContext(ctx); vm.runInContext(block, ctx);
  obs.forEach((o) => { const list = entries[o.type] || []; o.cb({ getEntries: () => list }); });
  return vm.runInContext('_cdMainThread()', ctx);
}
let r = run(['longtask', 'paint'], { longtask: [{ startTime: 5100, duration: 4800 }, { startTime: 1200, duration: 120 }, { startTime: 20000, duration: 600 }, { startTime: 70000, duration: 9000 }], paint: [{ name: 'first-paint', startTime: 900 }, { name: 'first-contentful-paint', startTime: 1500 }] });
ok(/vẽ đầu tiên \+0\.9s/.test(r) && /nội dung đầu tiên \+1\.5s/.test(r), 'in mốc vẽ đầu tiên + nội dung đầu tiên');
ok(/3 lần \(>50ms\)/.test(r), 'đếm 3 tác vụ dài trong 60 s đầu (bỏ cái ở +70s)');
ok(/tổng 5\.5s/.test(r), 'tổng thời gian đứng = 4,8+0,12+0,6 = 5,5 s');
ok(/dài nhất 4\.8s lúc \+5\.1s/.test(r), 'dài nhất 4,8 s lúc +5,1 s');
ok(/2 lần ≥0,5s/.test(r), 'đếm đúng 2 lần ≥ 0,5 s');
ok(/5 lần dài nhất: \+1\.2s \(0\.1s\), \+5\.1s \(4\.8s\), \+20\.0s \(0\.6s\)/.test(r), 'liệt kê theo thứ tự thời gian');
r = run(['paint'], { paint: [{ name: 'first-paint', startTime: 800 }] });
ok(/không báo "tác vụ dài"/.test(r) && /vẽ đầu tiên \+0\.8s/.test(r), 'trình duyệt không hỗ trợ longtask → nói rõ không đo được (vẫn in mốc vẽ)');
r = run(['longtask', 'paint'], { longtask: [], paint: [] });
ok(/không đo được mốc vẽ/.test(r) && /0 lần \(>50ms\), tổng 0\.0s/.test(r), 'không có tác vụ dài/mốc vẽ → không lỗi');
let many = []; for (let i = 0; i < 500; i++) many.push({ startTime: i * 10, duration: 60 });
ok(/300 lần/.test(run(['longtask'], { longtask: many })), 'giới hạn 300 mục (không phình bộ nhớ)');
ok(/_cdMainThread\(\)/.test(src.slice(src.indexOf('function _cdState()'))), 'báo cáo chẩn đoán (_cdState) có gọi _cdMainThread');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL MAIN-THREAD-DIAG TESTS PASSED'); process.exit(fails ? 1 : 0);
