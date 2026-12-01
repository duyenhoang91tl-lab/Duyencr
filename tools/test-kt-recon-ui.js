// Test giao dien doi soat CRM<->ke toan (js/104-kt-recon-ui.js) bang DOM gia + du lieu gia lap. Chay: node tools/test-kt-recon-ui.js
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const R = f => fs.readFileSync(__dirname + '/../' + f, 'utf8');
function run(menuSrc, indexSrc){
  const els = {}, mk = () => ({ style: {}, classList: { add(){}, remove(){} }, innerHTML: '', appendChild(){} }), logs = [];
  let written = null, fetchArgs = null, admin = true;
  const ctx = { console, alert: m => logs.push('ALERT ' + m), toast: m => logs.push('TOAST ' + m),
    document: { getElementById: id => els[id] || null, createElement: () => mk(), body: { appendChild: e => { els[e.id] = e; } } },
    _srIsAdmin: () => admin, esc: s => String(s), fmt: n => String(n || 0), currentUser: { name: 'Ad' }, _srState: {},
    XLSX: { utils: { book_new: () => ({ s: [] }), aoa_to_sheet: rows => ({ rows }), book_append_sheet: (wb, ws, n) => wb.s.push(n) }, writeFile: (wb, name) => { written = [wb, name]; } } };
  vm.createContext(ctx);
  ['js/102-kt-recon-core.js', 'js/103-kt-recon-sheets.js', 'js/61-recon-export.js', 'js/104-kt-recon-ui.js'].forEach(f => vm.runInContext(R(f), ctx));
  ctx._srFetch = async (a, p, uc, to) => { fetchArgs = { a, p, uc, to }; return { orders: [{ ghiChu: '1T10/2026', giaTriSauGiam: 1000000, theSale: 'a1' }], bySale: [] }; };
  const H = ['Thẻ', null, null, null, null, null, null, null, 'Ghi chú nội bộ', 'Nguồn đơn', 'Giá trị đơn hàng sau giảm giá'];
  const kt = ctx.ktParseWorkbook_([{ name: 'S', rows: [H, ['a1', null, null, null, null, null, null, null, '1T10/2026', 'FB', 1000000], ['a1', null, null, null, null, null, null, null, '2T10/2026', 'FB', 500000]] }]);
  admin = false; ctx.openKtRecon_(); assert.ok(logs.some(l => /admin/.test(l)), 'khong phai admin phai bi chan'); admin = true;
  ctx.openKtRecon_(); assert.ok(els['kt-modal'], 'phai dung hop thoai');
  ctx._ktState.kt = kt; ctx._ktState.dateFrom = '2026-10-01'; ctx._ktState.dateTo = '2026-10-31'; ctx._ktState.fileName = 'f.xlsx';
  return ctx.XLSX && (async () => {
    await ctx._ktRun_();
    assert.strictEqual(fetchArgs.a, 'salesReportB'); assert.strictEqual(fetchArgs.p.sale, '', 'phai KHONG loc sale'); assert.strictEqual(fetchArgs.p.dateFrom, '2026-10-01');
    assert.ok(fetchArgs.to >= 120000, 'timeout du dai cho ca thang');
    assert.strictEqual(ctx._ktState.res.cnt.khop, 1); assert.strictEqual(ctx._ktState.res.cnt.chiKT, 1);
    assert.ok(/CRM thiếu/.test(els['kt-modal'].innerHTML) && /Tải Excel/.test(els['kt-modal'].innerHTML));
    ctx._ktDownload_(); assert.ok(written && /^DoiSoat_KeToan_2026-10-01_2026-10-31\.xlsx$/.test(written[1])); assert.strictEqual(written[0].s.length, 11);
    assert.ok(/openKtRecon_\(\)/.test(menuSrc) && /_ktAllowed_/.test(menuSrc), 'nut menu phai co trong js/13');
    ['js/102-kt-recon-core.js', 'js/103-kt-recon-sheets.js', 'js/104-kt-recon-ui.js'].forEach(f => assert.ok(indexSrc.indexOf(f) > 0, 'index.html thieu ' + f));
    assert.ok(indexSrc.indexOf('js/61-recon-export.js') < indexSrc.indexOf('js/104-kt-recon-ui.js'), '104 phai nap sau 61');
    return true;
  })();
}
(async () => {
  const menu = R('js/13-fn-bpseedofficialonlinetemplate.js'), idx = R('index.html');
  await run(menu, idx); console.log('✅ test-kt-recon-ui: đạt');
  let bad = 0;
  for (const [n, m, i] of [['go nut menu', menu.replace("'openKtRecon_()'", "'x()'"), idx], ['quen the script 103', menu, idx.replace('js/103-kt-recon-sheets.js', 'js/xxx.js')]]){
    let c = false; try { await run(m, i); } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++;
  }
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
