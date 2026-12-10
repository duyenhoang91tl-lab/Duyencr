// Test GIAO DIEN xuat HD AMIS (js/107-amis-ui.js) bang jsdom. Chay: NODE_PATH=<noi cai jsdom> node tools/test-amis-ui.js (khong co jsdom -> bo qua)
const fs = require('fs'), assert = require('assert');
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('(bo qua: chua cai jsdom — npm i jsdom)'); process.exit(0); }
const CORE = fs.readFileSync(__dirname + '/../js/106-amis-core.js', 'utf8'), UI = fs.readFileSync(__dirname + '/../js/107-amis-ui.js', 'utf8');
const CAT = fs.readFileSync(__dirname + '/../data/amis-catalog.json', 'utf8'), ORD = fs.readFileSync(__dirname + '/../js/99-d-crm-orders.js', 'utf8');
const T = (y, m, d) => new Date(y, m - 1, d, 10).getTime();
(async () => {
  const dom = new JSDOM('<body></body>', { runScripts: 'outside-only', url: 'http://localhost/' }), w = dom.window;
  w.alert = m => { w.__alert = m; };
  w.__calls = []; w.__shared = null;
  w.fetch = async (u, o) => { w.__calls.push({ u: String(u), o }); if (/getSetting/.test(u)) return { ok: true, json: async () => ({ value: w.__shared }) }; if (o && o.method === 'POST') return { ok: true, json: async () => ({ ok: true }) }; return { ok: true, json: async () => JSON.parse(CAT) }; };
  const writes = []; w.XLSX = { utils: { book_new: () => ({ s: [] }), book_append_sheet: (wb, ws, n) => wb.s.push([ws, n]) }, writeFile: (wb, name, o) => writes.push({ name, o, wb }) };
  w.eval(CORE + '\n' + UI); w.eval('var gsUrl = "https://gas.test/exec";');
  w.eval('var currentUser = { role: "admin" };');
  const code = JSON.parse(CAT).items[1].code;
  w.eval('var _cro = { mode: "crm", q: "", from: "2026-12-04", to: "2026-12-04", data: { orders: ' + JSON.stringify([
    { orderId: 'A1', status: 'Mới', createdAt: T(2026, 12, 4), source: 'Zalo', custName: 'An', phone: '0900000001', total: 100000, shipFee: 0, surcharge: 0, tax: 0, paid: 100000, items: [{ code, name: 'x', qty: 1, price: 100000, discount: 0 }] },
    { orderId: 'A2', status: 'Hủy', createdAt: T(2026, 12, 4), source: 'Zalo', custName: 'Bo', phone: '0900000002', total: 1, items: [{ code, name: 'x', qty: 1, price: 1, discount: 0 }] } ]) + ' } };');
  w.eval('function _croFiltered(o, q){ return o; }');
  assert.strictEqual(w.eval('amisCan_()'), true);
  await w.amisExportOpen();
  const m = w.document.getElementById('amis-modal'); assert.ok(m, 'modal phai mo'); assert.ok(/1<\/b> chứng từ/.test(m.innerHTML)); assert.ok(/Bỏ qua 1 đơn/.test(m.innerHTML));   // 1 don xuat, 1 don Huy bi bo
  // doi cau hinh -> so chung tu tang dan
  w.document.getElementById('amis-vm').value = 'seq'; w.document.getElementById('amis-vs').value = '49810'; w._amisCfgChange();
  assert.strictEqual(w.eval('_amis.res.rows[0][8]'), 'M49811'); assert.ok(w.document.getElementById('amis-modal'), 'modal van con sau khi doi cau hinh');
  assert.strictEqual(JSON.parse(w.localStorage.getItem('ome_amis_cfg')).voucherStart, 49810);
  // tai file
  w.eval('_amis.fmt = "xls"'); w.amisExportDownload();
  assert.strictEqual(writes.length, 1); assert.ok(/^HD_AMIS_2026-12-04_2026-12-04\.xls$/.test(writes[0].name)); assert.strictEqual(writes[0].o.bookType, 'biff8'); assert.strictEqual(writes[0].wb.s[0][1], 'Ban hang');
  w.eval('_amis.fmt = "xlsx"'); w.amisExportDownload(); assert.ok(/\.xlsx$/.test(writes[1].name)); assert.strictEqual(writes[1].o.bookType, 'xlsx');
  // phan quyen: sale khong xuat duoc, nut khong hien
  w.eval('currentUser.role = "sale"'); assert.strictEqual(w.eval('amisCan_()'), false); w.document.getElementById('amis-modal').remove(); await w.amisExportOpen(); assert.ok(!w.document.getElementById('amis-modal')); assert.ok(/admin/.test(w.__alert));
  w.eval('currentUser.role = "ketoan"'); assert.strictEqual(w.eval('amisCan_()'), true);
  // nut o tab Don hang chi cho admin/ke toan, chi mode crm
  assert.ok(/amisCan_\(\) \? '<button class="btn sm" onclick="amisExportOpen\(\)"/.test(ORD) && /!pos && typeof amisExportOpen/.test(ORD), 'nut o js/99 phai dieu kien theo quyen va chi mode CRM');
  // nhan doi chieu ma khi len don
  const okc = JSON.parse(CAT).items.find(x => x.tkDoanhThu && x.tkGiaVon), nogv = JSON.parse(CAT).items.find(x => !x.tkGiaVon && x.code);
  assert.ok(/✓ Kế toán: /.test(w.amisCodeBadge_(okc.code.toLowerCase())));                 // khong phan biet hoa/thuong
  assert.ok(/chưa có trong danh mục/.test(w.amisCodeBadge_('MA-KHONG-CO-123')));
  assert.ok(/thiếu TK/.test(w.amisCodeBadge_(nogv.code))); assert.strictEqual(w.amisCodeBadge_(''), '');
  const ORDF = fs.readFileSync(__dirname + '/../js/99-d-crm-order.js', 'utf8');
  assert.ok(/typeof amisCodeBadge_ === 'function' \? amisCodeBadge_\(it\.code\)/.test(ORDF), 'form don phai goi nhan doi chieu');
  // cau hinh DUNG CHUNG tren server: co ban chung -> dung ban do; admin doi -> ghi setSetting amisCfg; nguoi khac -> khong ghi
  const tick = () => new Promise(r => setTimeout(r, 20)), posts = () => w.__calls.filter(c => c.o && c.o.method === 'POST').map(c => JSON.parse(c.o.body));
  w.eval('currentUser.role = "admin"'); w.localStorage.clear(); w.__shared = JSON.stringify({ nvDefault: 'NV-99', nvMap: { 'Sale A': 'NV-07' } });
  const old2 = w.document.getElementById('amis-modal'); if (old2) old2.remove(); await w.amisExportOpen();
  assert.strictEqual(w.eval('_amis.cfg.nvDefault'), 'NV-99'); assert.strictEqual(w.eval('_amis.shared'), true);
  const n0 = posts().length; w.document.getElementById('amis-nv').value = 'NV-55'; w._amisCfgChange(); await tick();
  const last = posts().slice(n0).find(p => p.action === 'setSetting' && p.key === 'amisCfg'); assert.ok(last, 'admin doi cau hinh phai ghi setSetting amisCfg');
  assert.strictEqual(JSON.parse(last.value).nvDefault, 'NV-55');
  w.eval('currentUser.role = "ketoan"'); w.localStorage.clear(); w.__shared = JSON.stringify({ nvDefault: 'NV-55', nvMap: {} });
  w.document.getElementById('amis-modal').remove(); await w.amisExportOpen(); const n1 = posts().length;
  w.document.getElementById('amis-nv').value = 'NV-11'; w._amisCfgChange(); await tick();
  assert.strictEqual(posts().length, n1, 'nguoi khong phai admin khong duoc ghi cau hinh chung'); assert.strictEqual(w.localStorage.getItem('ome_amis_cfg'), null, 'co ban chung thi khong luu rieng may');
  assert.strictEqual(w.eval('_amis.cfg.nvDefault'), 'NV-11');   // van ap cho lan xuat nay
  w.__shared = null; w.document.getElementById('amis-modal').remove(); await w.amisExportOpen(); w.document.getElementById('amis-nv').value = 'NV-22'; w._amisCfgChange();
  assert.strictEqual(JSON.parse(w.localStorage.getItem('ome_amis_cfg')).nvDefault, 'NV-22');   // chua co ban chung -> luu rieng may nhu cu
  console.log('✓ UI xuất HĐ AMIS đúng');
})().catch(e => { console.error(e); process.exit(1); });
