// Test form THÊM viết tắt trên viettat.html (điện thoại): toàn màn hình, gom trùng -> tuitien1 + thư mục, chuyển mục cũ vào thư mục.
let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) { console.log('SKIP: can `npm i jsdom` (NODE_PATH)'); process.exit(0); }
const fs = require('fs'), assert = require('assert');
const html = fs.readFileSync(__dirname + '/../viettat.html', 'utf8');
const calls = [];
const dom = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/viettat.html', pretendToBeVisual: true, beforeParse(w) {
  w.localStorage.setItem('vt_name', 'Lan'); w.localStorage.setItem('vt_cs', 'Lan');
  w.fetch = (u, o) => { const b = o && o.body ? JSON.parse(o.body) : null; if (b) calls.push(b);
    const j = b ? { ok: true, id: 'vt_new' } : { snippets: [{ id: 'a1', abbr: 'tuitien', nhom: '', keyword: '', options: ['x'], scope: 'me' }] };
    return Promise.resolve({ json: () => Promise.resolve(j) }); };
  w.matchMedia = w.matchMedia || (() => ({ matches: false, addListener() {}, addEventListener() {} }));
} });
const w = dom.window, $ = (i) => w.document.getElementById(i);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  await sleep(300);
  if (!w.S.name) { w.S.name = 'Lan'; }
  w.S.snaps = [{ id: 'a1', abbr: 'tuitien', nhom: '', keyword: '', options: ['x'], scope: 'me' }];
  w.avOpen('');
  assert(!$('addv-wrap').hidden, 'form phai mo toan man hinh');
  $('av-abbr').value = 'tuitien'; w.avCheck(); assert(/tuitien1/.test($('av-chk').textContent), 'bao se thanh tuitien1');
  w.avAddOpt('hai'); w.avOpts()[0].value = 'noi dung 1';
  await w.avSave();
  const first = calls[0].snippet;
  assert.strictEqual(first.abbr, 'tuitien1'); assert.strictEqual(first.nhom, 'tuitien'); assert(/tuitien/.test(first.keyword)); assert.strictEqual(first.scope, 'me'); assert.strictEqual(calls[0].action, 'saveVietTat');
  const mv = calls.find((c) => c.snippet && c.snippet.id === 'a1'); assert(mv && mv.snippet.nhom === 'tuitien', 'muc cu tuitien phai chuyen vao thu muc tuitien');
  assert(!$('addv-wrap').hidden === false, 'luu xong dong form');
  w.avOpen(''); $('av-abbr').value = 'moi'; w.avOpts()[0].value = 'abc'; calls.length = 0; await w.avSave(true); await sleep(50);
  assert.strictEqual(calls[0].snippet.abbr, 'moi'); assert.strictEqual(calls[0].snippet.nhom, ''); assert(!$('addv-wrap').hidden, 'Luu & them tiep -> mo lai form trong');
  console.log('OK: viettat mobile add (gom trung, thu muc, luu & them tiep)'); process.exit(0);
})().catch((e) => { console.error('FAIL', e.message); process.exit(1); });
