// Test phim tat B / Up (js/108-quick-actions.js) bang jsdom. Chay: NODE_PATH=<noi cai jsdom> node tools/test-quick-actions.js (khong co jsdom -> bo qua)
const fs = require('fs'), assert = require('assert');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('(bo qua: chua cai jsdom)'); process.exit(0); }
const SRC = fs.readFileSync(__dirname + '/../js/108-quick-actions.js', 'utf8'), MAN = JSON.parse(fs.readFileSync(__dirname + '/../manifest.webmanifest', 'utf8'));
const sleep = ms => new Promise(r => setTimeout(r, ms));
function boot(hash) {
  const dom = new JSDOM('<body><header><div class="hdr-r"><span id="fstatus"></span></div></header><div id="data-view" style="display:none"><div class="tabs">' +
    '<div class="tab" data-bar-id="salesreport">Báo cáo</div><div class="tab" data-bar-id="uploaddata">Up</div></div></div></body>', { runScripts: 'outside-only', url: 'http://localhost/' + (hash || '') });
  const w = dom.window; w.__log = []; w.__alerts = []; w.alert = m => w.__alerts.push(m);
  w.eval('var _srState = { sub: "A" }; function _srApplySub_(c){ _srState.sub = c; window.__log.push("sub=" + c); } var _perm = { salesreport: true, uploaddata: true }; function _tabAllowedForUser(id){ return !!_perm[id]; }');
  w.document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => w.__log.push('tab=' + t.getAttribute('data-bar-id') + ' (sub=' + w._srState.sub + ')')));
  w.eval(SRC);
  return w;
}
const login = w => { w.eval('var currentUser = { role: "sale" };'); w.document.getElementById('data-view').style.display = ''; };
(async () => {
  // 1) chua dang nhap: nut an
  let w = boot(''); await sleep(400);
  assert.ok(w.document.getElementById('qa-bar'), 'phai gan thanh nut vao header'); assert.ok(!w.document.getElementById('qa-bar').classList.contains('on'), 'chua dang nhap thi an');
  // 2) dang nhap: hien 2 nut B, Up (B truoc Up); bam B -> chon sub B TRUOC roi moi bam tab
  login(w); await sleep(400);
  const bar = w.document.getElementById('qa-bar'), btns = [...bar.querySelectorAll('button')];
  assert.ok(bar.classList.contains('on')); assert.deepStrictEqual(btns.map(b => b.textContent), ['B', 'Up']);
  btns[0].click(); assert.deepStrictEqual(w.__log.slice(), ['sub=B', 'tab=salesreport (sub=B)']);
  btns[1].click(); assert.strictEqual(w.__log[2], 'tab=uploaddata (sub=B)');
  // 3) khong co quyen tab Up: nut Up an + bam ham thi bao, khong mo
  w.eval('_perm.uploaddata = false'); await sleep(1100);
  assert.strictEqual(btns[1].style.display, 'none'); assert.strictEqual(btns[0].style.display, '');
  const n = w.__log.length; assert.strictEqual(w.qaOpen_('up'), false); assert.strictEqual(w.__log.length, n); assert.ok(/chưa được mở/.test(w.__alerts[0]));
  // 4) phim tat man hinh chinh: #act=up -> doi dang nhap + 1,5s roi mo dung 1 lan
  w = boot('#act=up'); await sleep(300); assert.deepStrictEqual(w.__log, []);
  login(w); await sleep(1000); assert.deepStrictEqual(w.__log, [], 'chua du 1,5s thi chua mo (de js/40 khoi phuc vi tri cu truoc)');
  await sleep(1200); assert.deepStrictEqual(w.__log, ['tab=uploaddata (sub=A)']); await sleep(600); assert.strictEqual(w.__log.length, 1, 'chi mo 1 lan');
  w = boot('#act=B'); login(w); await sleep(3000); assert.deepStrictEqual(w.__log, ['sub=B', 'tab=salesreport (sub=B)']);
  w = boot('#v=dashboard'); login(w); await sleep(2200); assert.deepStrictEqual(w.__log, [], 'hash khac khong tu mo gi');
  // 5) manifest co 2 phim tat dung duong dan
  assert.deepStrictEqual(MAN.shortcuts.map(s => [s.short_name, s.url]), [['B', './#act=B'], ['Up', './#act=up']]);
  console.log('✓ phím tắt B / Up đúng');
  process.exit(0);
})().catch(e => { console.error(e); process.exit(1); });
