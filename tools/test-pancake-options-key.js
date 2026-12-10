// Pancake AI / Zalo AI (thêm tham số `zalo`) › Cài đặt: ô "Phím gọi viết tắt" (vtKey, riêng từng máy, lưu ngay, từ chối "/" chữ số) — cần jsdom: NODE_PATH=<nơi cài jsdom> node tools/test-pancake-options-key.js
const fs = require('fs'), { JSDOM } = require('jsdom');
const WHICH = process.argv[2] === 'zalo' ? ['extension-zalo/', 'zalo-options'] : ['extension-pancake/', 'pancake-options'];
const dir = __dirname + '/../' + WHICH[0];
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } else console.log('ok  ', m); };
(async () => {
  const run = async (stored) => {
    const store = { local: Object.assign({}, stored), sync: {} };
    const dom = new JSDOM(fs.readFileSync(dir + WHICH[1] + '.html', 'utf8').replace(/<script[^>]*>[\s\S]*?<\/script>/g, ''), { runScripts: 'outside-only', url: 'chrome-extension://x/pancake-options.html' });
    const area = (n) => ({ get: (d, cb) => { const o = Object.assign({}, typeof d === 'object' && d ? d : {}); Object.keys(o).forEach((k) => { if (k in store[n]) o[k] = store[n][k]; }); cb && cb(o); }, set: (o, cb) => { Object.assign(store[n], o); cb && cb(); } });
    dom.window.chrome = { storage: { local: area('local'), sync: area('sync'), onChanged: { addListener() {} } }, runtime: { sendMessage() {}, lastError: null } };
    try { dom.window.eval(fs.readFileSync(dir + WHICH[1] + '.js', 'utf8')); } catch (e) { /* phần khác của trang có thể cần thêm stub; ô phím nằm trong IIFE riêng nên vẫn đã chạy nếu tới được */ }
    const d = dom.window.document, i = d.getElementById('vtKey');
    const type = (v) => { i.value = v; i.dispatchEvent(new dom.window.Event('input', { bubbles: true })); };
    return { store, d, i, type, st: () => d.getElementById('vtKeyStatus').textContent };
  };
  let R = await run({});
  ok(R.i && R.i.value === '\\', 'chưa đặt → hiện mặc định \\');
  R.type(';'); ok(R.store.local.vtKey === ';' && /Đã lưu/.test(R.st()), 'gõ ; → lưu ngay vtKey=;');
  R.type(';;'); ok(R.store.local.vtKey === ';;', 'gõ ;; (2 ký tự) → lưu');
  for (const bad of ['/', 'a', '7', ';/']) { R.type(';'); R.type(bad); ok(R.store.local.vtKey === ';' && /Không|Chỉ|Nhập/.test(R.st()), 'từ chối ' + JSON.stringify(bad) + ' (giữ ; cũ, báo lỗi): ' + R.st()); }
  R.type('~ '); ok(R.store.local.vtKey === '~', 'khoảng trắng thừa được cắt: "~ " → ~');
  R.type(';'); R.type(''); ok(R.store.local.vtKey === ';', 'để trống → không ghi đè');
  R.d.getElementById('vtKeyDefault').click(); ok(R.store.local.vtKey === '\\' && R.i.value === '\\', 'nút Về mặc định → \\');
  R = await run({ vtKey: '~' }); ok(R.i.value === '~', 'mở lại → hiện phím đã lưu ~');
  R = await run({ vtKey: '/' }); ok(R.i.value === '\\', 'dữ liệu cũ/hỏng là "/" → hiện \\ (không hiện /)');
  console.log(fails ? 'FAILED ' + fails : 'OK test-pancake-options-key'); process.exit(fails ? 1 : 0);
})();
