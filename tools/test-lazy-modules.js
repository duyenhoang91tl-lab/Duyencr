// Test TÍCH HỢP mọi module nạp-khi-cần trong index.html (js/00-lazy.js): với từng thẻ <script type="text/lazy" data-lazy="TÊN">,
//  - các file stub (js/*-stub.js, nạp NGAY) đăng ký hàm cửa vào qua LazyJs.stub;
//  - nạp ĐÚNG file thật (đúng thứ tự thẻ) bằng bộ nạp thật → không file nào ném lỗi ở cấp file, và MỌI hàm cửa vào đã được hàm THẬT ghi đè (không còn là hàm giả);
//  - không hàm cấp file nào của file lazy trùng với file nạp ngay (check-health cũng bắt, test này chỉ rõ hơn).
// Chạy: NODE_PATH=<nơi cài jsdom> node tools/test-lazy-modules.js -> "ALL LAZY-MODULES TESTS PASSED"
const fs = require('fs'), path = require('path'), { JSDOM } = require('jsdom');
const root = path.join(__dirname, '..');
let bad = 0; const ok = (c, m) => { if (!c) { bad++; console.log('FAIL', m); } else console.log('ok  ', m); };
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const tags = [...idx.matchAll(/<script\b[^>]*>/g)].map(m => m[0]).filter(t => /\bsrc="js\//.test(t));
  const src = t => /\bsrc="(js\/[^"?#]+)/.exec(t)[1];
  const lazyTags = tags.filter(t => /type="text\/lazy"/.test(t)), eagerTags = tags.filter(t => !/type="text\/lazy"/.test(t));
  const mods = {}; lazyTags.forEach(t => { const n = /data-lazy="([^"]+)"/.exec(t)[1]; (mods[n] = mods[n] || []).push(src(t)); });
  ok(Object.keys(mods).length > 0, 'index.html có ít nhất 1 module nạp-khi-cần: ' + Object.keys(mods).join(', '));
  const stubs = eagerTags.map(src).filter(f => /-stub\.js$/.test(f));
  const dom = new JSDOM('<!doctype html><html><head></head><body>' + lazyTags.map(t => t + '</script>').join('') + '</body></html>', { url: 'http://x.test/', runScripts: 'outside-only' });
  const w = dom.window; ok(w.document.querySelectorAll('script[type="text/lazy"]').length === lazyTags.length, 'DOM thử có đủ ' + lazyTags.length + ' thẻ lazy (đóng </script> đúng, không bị lồng nhau)'); const toasts = []; w.toast = m => toasts.push(m);
  const errs = []; w.addEventListener('error', e => errs.push(e.message));
  const realAppend = w.HTMLHeadElement.prototype.appendChild;   // thay mạng bằng đọc file thật từ đĩa (cùng thứ tự/ngữ nghĩa onload-onerror)
  const loaded = [];
  w.HTMLHeadElement.prototype.appendChild = function (n) { if (n && n.tagName === 'SCRIPT' && n.src) { const f = new URL(n.src).pathname.slice(1); loaded.push(f); setTimeout(() => { try { w.eval(fs.readFileSync(path.join(root, f), 'utf8')); n.onload && n.onload(); } catch (e) { errs.push(f + ': ' + e.message); n.onerror && n.onerror(e); } }, 1); return n; } return realAppend.call(this, n); };
  w.eval(fs.readFileSync(path.join(root, 'js/00-lazy.js'), 'utf8'));
  // Đăng ký stub đọc TĨNH từ mọi file nạp ngay (stub có thể nằm trong file stub riêng *-stub.js hoặc 1 dòng trong file khác, vd js/29-sidenav.js): LazyJs.stub('tên', ['hàm1', 'hàm2'])
  const reg = {}, staticReg = {};
  for (const t of eagerTags) { const f = src(t); if (!fs.existsSync(path.join(root, f))) continue; const code = fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
    for (const m of code.matchAll(/LazyJs\.stub\(\s*'([^']+)'\s*,\s*\[([^\]]*)\]/g)) (staticReg[m[1]] = staticReg[m[1]] || []).push(...[...m[2].matchAll(/'([^']+)'/g)].map(x => x[1])); }
  const staticTabs = {};   // LazyJs.tab('module', 'idTab', 'nhãn'): tab đăng ký ngay, module phải đăng ký lại bằng hàm vẽ thật
  for (const t of eagerTags) { const f = src(t); if (!fs.existsSync(path.join(root, f))) continue; for (const m of fs.readFileSync(path.join(root, f), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1').matchAll(/LazyJs\.tab\(\s*'([^']+)'\s*,\s*'([^']+)'\s*,\s*'([^']*)'/g)) (staticTabs[m[1]] = staticTabs[m[1]] || []).push(m[2]); }
  w.eval("var _EXTRA_TABS = {}; function registerExtraTab(id, label, fn) { _EXTRA_TABS[id] = { label: label, render: fn }; }");   // thay js/40 (chỉ cần đăng ký tab)
  const origStub = w.LazyJs.stub; w.LazyJs.stub = (m, fns) => { (reg[m] = reg[m] || []).push(...fns); origStub(m, fns); };
  stubs.forEach(f => w.eval(fs.readFileSync(path.join(root, f), 'utf8')));
  Object.keys(mods).forEach(n => ok((staticReg[n] || []).length + (staticTabs[n] || []).length > 0, '[' + n + '] có lệnh LazyJs.stub/LazyJs.tab trong file nạp ngay: ' + (staticReg[n] || []).concat((staticTabs[n] || []).map(i => 'tab:' + i)).join(', ')));
  for (const [name, files] of Object.entries(mods)) {
    (reg[name] || []).forEach(fn => ok(typeof w[fn] === 'function' && w[fn].__lazyStub === name, '[' + name + '] ' + fn + ' lúc đầu là hàm giả'));   // chỉ kiểm động với stub nằm trong file *-stub.js (chạy được riêng)
    // file lazy phải nằm SAU stub trong index (stub có trước khi người dùng bấm) — thẻ lazy không chạy lúc mở trang nên thứ tự chỉ cần cùng trang; kiểm đủ file tồn tại
    files.forEach(f => ok(fs.existsSync(path.join(root, f)), '[' + name + '] file tồn tại: ' + f));
    (staticTabs[name] || []).forEach(id => { if (!w._EXTRA_TABS[id]) w.LazyJs.tab(name, id, 'x'); ok(w._EXTRA_TABS[id] && w._EXTRA_TABS[id].render.__lazyStub === name, '[' + name + '] tab ' + id + ' lúc đầu là hàm vẽ giả'); });
    await w.LazyJs.load(name).catch(e => errs.push('load ' + name + ': ' + e.message)); await sleep(5);
    ok(loaded.length === files.length && JSON.stringify(loaded) === JSON.stringify(files), '[' + name + '] đã tải ĐÚNG ' + files.length + ' file theo đúng thứ tự thẻ: ' + loaded.join(', ')); loaded.length = 0;
    ok(w.LazyJs.isLoaded(name), '[' + name + '] nạp đủ ' + files.length + ' file thật không lỗi' + (errs.length ? ' — LỖI: ' + errs.join(' | ') : ''));
    (staticTabs[name] || []).forEach(id => ok(w._EXTRA_TABS[id] && typeof w._EXTRA_TABS[id].render === 'function' && !w._EXTRA_TABS[id].render.__lazyStub, '[' + name + '] tab ' + id + ' đã được module ĐĂNG KÝ LẠI bằng hàm vẽ thật'));
    (staticReg[name] || []).forEach(fn => ok(typeof w[fn] === 'function' && !w[fn].__lazyStub, '[' + name + '] ' + fn + ' có HÀM THẬT (do file lazy định nghĩa) sau khi nạp'));
  }
  // CHỐNG QUÊN CỬA VÀO: tên toàn cục do file lazy định nghĩa mà file khác (nạp ngay HOẶC module lazy khác HOẶC index.html) còn gọi → bắt buộc là hàm cửa vào đã stub.
  // (Nếu quên: người dùng bấm → ReferenceError vì module chưa nạp.) Chỉ xét tên ≥4 ký tự; bỏ comment để câu chữ giải thích không gây báo nhầm.
  const strip = t => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"\\])\/\/.*$/gm, '$1');
  const defsOf = t => { const d = new Set(); for (const m of t.matchAll(/^(?:async\s+)?function\s+([A-Za-z_$][\w$]*)/gm)) d.add(m[1]); for (const m of t.matchAll(/^(?:var|let|const)\s+([A-Za-z_$][\w$]*)/gm)) d.add(m[1]); for (const m of t.matchAll(/\bwindow\.([A-Za-z_$][\w$]*)\s*=(?!=)/g)) d.add(m[1]); return d; };
  const read = f => strip(fs.readFileSync(path.join(root, f), 'utf8'));
  const eagerSrc = eagerTags.map(src).filter(f => fs.existsSync(path.join(root, f))).map(f => [f, read(f)]);
  const inline = strip(idx.replace(/<script\b[^>]*\bsrc=[^>]*><\/script>/g, ''));
  for (const [name, files] of Object.entries(mods)) {
    const D = new Set(); files.forEach(f => defsOf(read(f)).forEach(n => D.add(n)));
    const others = eagerSrc.concat(Object.entries(mods).filter(([n]) => n !== name).flatMap(([n, fl]) => fl.map(f => [f, read(f)]))).concat([['index.html', inline]]);
    const missing = [];
    for (const n of D) { if (n.length < 4 || (staticReg[name] || []).includes(n)) continue; const re = new RegExp('(?<![\\w$.])' + n.replace(/\$/g, '\\$') + '(?![\\w$])'); const users = others.filter(([, t]) => re.test(t)).map(([f]) => f); if (users.length) missing.push(n + ' ← ' + users.slice(0, 3).join(', ')); }
    ok(missing.length === 0, '[' + name + '] mọi tên được file ngoài module gọi đều là cửa vào đã stub' + (missing.length ? ' — THIẾU STUB: ' + missing.join(' ; ') : ''));
  }
  ok(toasts.length === 0, 'không có toast lỗi nào trong quá trình nạp: ' + toasts.join(' | '));
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL LAZY-MODULES TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
