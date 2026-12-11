#!/usr/bin/env node
// Test (jsdom, 2026-12-09): Thư viện sản phẩm — ô tích + "Chèn ảnh đã chọn". Hai bản ai-thuvien.js (pancake/zalo) phải giống hệt. Chạy: node tools/test-ai-thuvien-pick.js
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { try { ({ JSDOM } = require('/tmp/jsd/node_modules/jsdom')); } catch (e2) { console.log('SKIP: thiếu jsdom'); process.exit(0); } }
const fs = require('fs'), path = require('path'), assert = require('assert');
const read = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8'), lib = read('extension-pancake/ai-thuvien.js');
assert.strictEqual(lib, read('extension-zalo/ai-thuvien.js'), 'hai bản ai-thuvien.js phải giống hệt');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)), b64 = (s) => Buffer.from(s).toString('base64');
const mkApi = (withInsert, inserted) => { const a = {
  product: async () => ({ products: [{ name: 'Nhan', info: '', images: Array.from({ length: 8 }, (_, i) => ({ id: 'img' + i, name: i + '.jpg' })) }] }),
  image: async (id) => ({ base64: b64('IMG-' + id), mimeType: 'image/jpeg' }) };
  if (withInsert) a.insert = (files) => { inserted.push(files); return true; }; return a; };
async function run(withInsert) {
  const dom = new JSDOM('<!doctype html><body><div id="h"></div></body>', { runScripts: 'outside-only' }), w = dom.window, inserted = [];
  w.eval(lib); const host = w.document.getElementById('h');
  w.AiPlib.show(host, [['Nhan', 'Nhan']], mkApi(withInsert, inserted)); await sleep(60);
  return { w, host, inserted, $: (s) => host.querySelectorAll(s) };
}
(async () => {
  let t = await run(false);
  assert.strictEqual(t.$('.aiplib-tick').length, 0); assert.strictEqual(t.$('.aiplib-bar').length, 0); console.log('ok   không có api.insert → giữ nguyên giao diện cũ (không ô tích)');
  t = await run(true);
  assert.strictEqual(t.$('.aiplib-tick input').length, 6, 'trang đầu 6 ảnh có ô tích'); const ins = () => [...t.$('.aiplib-bar button')].pop(), all = () => t.$('.aiplib-bar button')[0];
  assert(ins().disabled && /\(0\)/.test(ins().textContent), 'chưa tích → Chèn tắt (0)'); console.log('ok   6 ô tích + nút Chèn (0) đang tắt');
  all().click(); assert(/\(6\)/.test(ins().textContent) && /Bỏ chọn/.test(all().textContent) && t.$('.aiplib-tick input:checked').length === 6, 'Chọn tất cả → 6'); console.log('ok   Chọn tất cả → 6, nhãn đổi thành Bỏ chọn');
  t.$('.aiplib-tick input')[0].click(); assert(/\(5\)/.test(ins().textContent), 'bỏ 1 → 5'); console.log('ok   bỏ tích 1 ảnh → 5');
  ins().click(); await sleep(80);
  assert.strictEqual(t.inserted.length, 1, 'gọi api.insert 1 lần'); const files = t.inserted[0];
  assert.strictEqual(files.length, 5); assert.strictEqual(JSON.stringify(Array.from(files, (f) => f.name)), JSON.stringify(['sp-1.jpg', 'sp-2.jpg', 'sp-3.jpg', 'sp-4.jpg', 'sp-5.jpg'])); assert(files.every((f) => f.type === 'image/jpeg'));
  assert(/Đã chèn 5 ảnh/.test(ins().textContent), 'báo Đã chèn 5 ảnh'); console.log('ok   Chèn → api.insert nhận đúng 5 file, báo "Đã chèn 5 ảnh"');
  const more = [...t.$('button')].find((b) => /Xem thêm/.test(b.textContent)); more.click(); assert.strictEqual(t.$('.aiplib-tick input').length, 8, 'xem thêm → 8 ô tích'); console.log('ok   Xem thêm ảnh → ô tích cho cả ảnh mới');
  console.log('ALL AI-THUVIEN PICK TESTS PASSED'); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
