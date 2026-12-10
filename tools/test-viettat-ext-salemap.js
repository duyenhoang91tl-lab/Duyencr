#!/usr/bin/env node
// Test (2026-12-10): extension Pancake nạp saleMap (mã sale 1-6 admin gán ở CRM) → storage.local vtSaleMap → chip Sale của bảng `\` đổi tên. Cần jsdom.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), path = require('path'), vm = require('vm');
const dir = path.join(__dirname, '..', 'extension-pancake');
const code = fs.readFileSync(path.join(dir, 'pancake-viettat.js'), 'utf8'), bg = fs.readFileSync(path.join(dir, 'pancake-background.js'), 'utf8');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function fn(name) { const i = bg.indexOf('async function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0, j = bg.indexOf('{', i); for (let k = j; k < bg.length; k++) { if (bg[k] === '{') d++; else if (bg[k] === '}' && --d === 0) return bg.slice(i, k + 1); } }
const SN = [{ id: '1', abbr: '1TCchung5', keyword: '', options: ['Dạ em chào chị'], scope: 'team', nhom: '', images: [] }];
async function bgCall(serverJson) {
  const ctx = { chrome: { storage: { sync: { get: async () => ({ gasUrl: 'https://gas/exec', csName: 'Lan' }) } } }, DEFAULT_SETTINGS: {}, fetch: async () => ({ json: async () => serverJson }), Array, Object, Error, encodeURIComponent };
  vm.createContext(ctx); vm.runInContext(fn('handleGetVietTat'), ctx); return ctx.handleGetVietTat();
}
async function boot(resp) {
  const dom = new JSDOM('<!doctype html><body><textarea id="t"></textarea></body>', { runScripts: 'outside-only', url: 'https://pancake.vn/x', pretendToBeVisual: true });
  const w = dom.window, store = { local: { vtData: SN, vtOn: true, vtAt: 0, vtBy: 'x' }, sync: { csName: 'Lan' } };
  w.CSS = w.CSS || { escape: (s) => String(s) };
  const area = (k) => ({ get: (keys, cb) => { const r = {}; if (typeof keys === 'string') keys = [keys]; if (Array.isArray(keys)) keys.forEach((x) => { if (x in store[k]) r[x] = store[k][x]; }); else Object.keys(keys).forEach((x) => { r[x] = x in store[k] ? store[k][x] : keys[x]; }); cb(r); }, set: (o, cb) => { Object.assign(store[k], o); cb && cb(); } });
  w.chrome = { storage: { local: area('local'), sync: area('sync'), onChanged: { addListener(f) { w.__ch = f; } } }, runtime: { sendMessage: (m, cb) => setTimeout(() => cb({ ok: true, data: resp }), 0) } };
  w.eval(code); await sleep(80); return { w, store };
}
(async () => {
  let d = await bgCall({ snippets: SN, saleMap: { 1: 'Lan', 2: 'Mai' } });
  ok(d.saleMap && d.saleMap[2] === 'Mai' && d.snippets.length === 1, 'background GET_VIETTAT chuyển saleMap lên');
  d = await bgCall({ snippets: SN }); ok(!('saleMap' in d), 'server cũ không trả saleMap → không thêm field');
  d = await bgCall({ snippets: SN, saleMap: ['x'] }); ok(!('saleMap' in d), 'saleMap dạng mảng bị bỏ');
  let E = await boot({ snippets: SN, saleMap: { 1: 'Lan', 7: 'Hạnh' } });
  ok(E.store.local.vtSaleMap && E.store.local.vtSaleMap[7] === 'Hạnh', 'nạp xong → storage.local.vtSaleMap lưu tên admin gán');
  E = await boot({ snippets: SN });
  ok(!('vtSaleMap' in E.store.local), 'server không trả saleMap → không ghi đè storage');
  console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-EXT-SALEMAP TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
