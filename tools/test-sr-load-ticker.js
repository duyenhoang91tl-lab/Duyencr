// Test: đồng hồ "Đang tải… N giây" của báo cáo (js/11 _srLoadTicker_): hiện số giây, nhắc chờ lâu từ 20 giây, không chạy trùng, tự dừng.
const fs = require('fs'), vm = require('vm');
const js11 = fs.readFileSync('js/11-fn-srload.js', 'utf8'), html = fs.readFileSync('index.html', 'utf8');
const a = js11.indexOf('var _srTk_ = 0, _srTk0_ = 0;'), b = js11.indexOf('async function _srLoadInner_');
if (a < 0 || b < 0){ console.log('FAIL không thấy _srLoadTicker_'); process.exit(1); }
let timers = [], now = 0, cleared = 0, el = { textContent: 'Đang tải…' };
const ctx = { _srState: { loading: true }, Date: { now: () => now }, setInterval: f => { timers.push(f); return timers.length; }, clearInterval: () => { cleared++; },
  document: { querySelectorAll: () => [el] }, Array };
vm.createContext(ctx); vm.runInContext(js11.slice(a, b), ctx);
let fail = 0; function ok(c, m){ if (!c){ fail++; console.log('FAIL', m); } else console.log('ok  ', m); }
ctx._srLoadTicker_(); ok(timers.length === 1, 'bắt đầu tải → chạy 1 đồng hồ');
ctx._srLoadTicker_(); ok(timers.length === 1, 'gọi lại khi đang chạy → KHÔNG tạo đồng hồ thứ 2');
now = 5000; timers[0](); ok(el.textContent === 'Đang tải… 5 giây', '5 giây → "Đang tải… 5 giây" (chưa nhắc chờ lâu)');
now = 26000; timers[0](); ok(/^Đang tải… 26 giây — báo cáo lớn, lần đầu có thể mất 1–2 phút/.test(el.textContent), 'từ 20 giây → nhắc "báo cáo lớn, lần đầu có thể mất 1–2 phút"');
now = 30000; ctx._srLoadTicker_(); now = 33000; timers[0](); ok(el.textContent.startsWith('Đang tải… 3 giây'), 'lượt tải mới → đếm lại từ 0 (không cộng dồn lượt trước)');
ctx._srState.loading = false; timers[0](); ok(cleared === 1, 'loading=false → tự dừng (không chạy mãi)');
ctx._srState.loading = true; ctx._srLoadTicker_(); ok(timers.length === 2, 'sau khi dừng, lượt tải sau chạy được đồng hồ mới');
ok(/_srState\.loading = true; _srLoadTicker_\(\);/.test(js11), '_srLoadInner_ bật đồng hồ ngay khi đặt loading=true');
console.log(fail ? fail + ' lỗi' : 'TẤT CẢ OK'); process.exit(fail ? 1 : 0);
