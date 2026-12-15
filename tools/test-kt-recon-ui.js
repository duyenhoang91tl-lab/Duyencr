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
  ctx.LazyJs = { stub: () => {} };   // js/60-kt-recon-stub.js: 2 ham kiem quyen (nap ngay) + khai bao ham gia; 5 file duoi day nap khi bam
  ['js/60-kt-recon-stub.js', 'js/102-kt-recon-core.js', 'js/103-kt-recon-sheets.js', 'js/105-kt-bonus-sheets.js', 'js/61-recon-export.js', 'js/104-kt-recon-ui.js'].forEach(f => vm.runInContext(R(f), ctx));
  // Stub chuc nang cua cac file khac: dan sale + engine thuong Bao cao G
  ctx._srGEligible_ = n => ctx.ktFold_(n) === 'mai ninh' || ctx.ktFold_(n) === 'ninhnga99';
  ctx._cfgAliasesOf = n => ctx.ktFold_(n) === 'mai ninh' || ctx.ktFold_(n) === 'ninhnga99' ? ['Mai Ninh', 'ninhnga99'] : [n];
  ctx.BONUS_PROGRAMS = [{ name: 'x' }]; ctx._srGPosTo_ = t => t + '+30'; let bonusFetch = null;
  ctx._srGFilterByBaseDate_ = (o, f, t) => ({ orders: o, info: {} });
  ctx._srGBuildExport_ = d => ({ orders: [['Ngày tạo'], ['x']], groups: { total: 20000 }, summary: [['Nhóm', 'Sale', 'Loại Sale', 'b', 'n', 't'], ['Chính thức', 'Mai Ninh', 'Online', '', 1, 20000]],
    detail: [['Nhóm', 'Sale', 'Loại Sale', 'a', 'b', 'c', 'd', 'Chương trình', 'e', 'f', 'Tiền thưởng'], ['Chính thức', 'Mai Ninh', 'Online', '', '', '', '', 'Combo', '', '', 20000]] });
  ctx._srFetch = async (a, p, uc, to) => { if (/\+30$/.test(p.dateTo)) { bonusFetch = p; return { orders: [{ ghiChu: '1T10', giaTriSauGiam: 1 }] }; } fetchArgs = { a, p, uc, to }; return { orders: [{ ghiChu: '1T10/2026', giaTriSauGiam: 1000000, saleBanValid: 'Mai Ninh', theSale: 'ninhnga99' }, { ghiChu: '9T10/2026', giaTriSauGiam: 5, theSale: 'ctv' }], bySale: [{ name: 'Mai Ninh', giaTri: 1, kd: true }] }; };
  const H = ['Thẻ', null, null, null, null, null, null, null, 'Ghi chú nội bộ', 'Nguồn đơn', 'Giá trị đơn hàng sau giảm giá'];
  const kt = ctx.ktParseWorkbook_([{ name: 'S', rows: [H, ['ninhnga99', null, null, null, null, null, null, null, '1T10/2026', 'FB', 1000000], ['ninhnga99', null, null, null, null, null, null, null, '2T10/2026', 'FB', 500000]] }]);
  admin = false; ctx.openKtRecon_(); assert.ok(logs.some(l => /admin/.test(l)), 'khong phai admin phai bi chan'); admin = true;
  ctx.openKtRecon_(); assert.ok(els['kt-modal'], 'phai dung hop thoai');
  { const h0 = els['kt-modal'].innerHTML; assert.ok(/_ktDownloadBonus_\(\)/.test(h0) && /id="kt-from"/.test(h0) && !/_ktRun_\(\)/.test(h0) && !/_ktDownload_\(\)/.test(h0), 'chua up file KT: van co nut thuong + o ngay, khong co nut doi soat'); }
  ctx._ktState.kt = kt; ctx._ktState.dateFrom = '2026-10-01'; ctx._ktState.dateTo = '2026-10-31'; ctx._ktState.fileName = 'f.xlsx';
  return ctx.XLSX && (async () => {
    await ctx._ktRun_();
    assert.strictEqual(fetchArgs.a, 'salesReportB'); assert.strictEqual(fetchArgs.p.sale, '', 'phai KHONG loc sale'); assert.strictEqual(fetchArgs.p.dateFrom, '2026-10-01');
    assert.ok(fetchArgs.to >= 120000, 'timeout du dai cho ca thang');
    assert.strictEqual(fetchArgs.p.refresh, '1', 'doi soat phai ep may chu tinh lai (khong nhan ban stale <=6h: don 1179T11 moi len Pos bi bao KT co them)');
    assert.strictEqual(ctx._ktState.res.cnt.khop, 1, 'Mai Ninh (CRM) phai khop ninhnga99 (KT)'); assert.strictEqual(ctx._ktState.res.cnt.chiKT, 1); assert.strictEqual(ctx._ktState.res.tot.outScope.crmCodes, 1, 'don ctv ngoai doi phai bi bo qua');
    assert.ok(/coi là đúng/.test(els['kt-modal'].innerHTML) && !/CRM thiếu/.test(els['kt-modal'].innerHTML) && /Tải Excel/.test(els['kt-modal'].innerHTML));
    await ctx._ktDownloadBonus_(); assert.ok(bonusFetch && bonusFetch.sale === '' && bonusFetch.dateTo === '2026-10-31+30', 'thuong keo Pos dai hon, khong loc sale');
    assert.ok(written && /^Thuong_Sale_2026-10-01_2026-10-31\.xlsx$/.test(written[1]) && written[0].s.indexOf('Thưởng chuẩn') === 0 && written[0].s.indexOf('Tổng theo sale') > 0 && written[0].s.indexOf('Thưởng Online') < 0)   // a0dabfe0 02/12: layout file Thưởng T11 chuẩn; written = null;
    ctx._ktDownload_(); assert.ok(written && /^DoiSoat_KeToan_2026-10-01_2026-10-31\.xlsx$/.test(written[1])); assert.strictEqual(written[0].s.length, 11);   // +sheet 'Dòng CRM nhiều dòng' (02/12); 11 sheet cu - sheet 'CRM thieu' (don KT co them coi la dung)
    assert.ok(/openKtRecon_\(\)/.test(menuSrc) && /_ktAllowed_/.test(menuSrc), 'nut menu phai co trong js/13');
    ['js/102-kt-recon-core.js', 'js/103-kt-recon-sheets.js', 'js/104-kt-recon-ui.js', 'js/105-kt-bonus-sheets.js'].forEach(f => assert.ok(indexSrc.indexOf(f) > 0, 'index.html thieu ' + f));
    assert.ok(indexSrc.indexOf('js/61-recon-export.js') < indexSrc.indexOf('js/104-kt-recon-ui.js'), '104 phai nap sau 61');
    // nap-khi-can: 5 file nang la the type="text/lazy" (khong tai luc mo trang), stub nho nap NGAY truoc chung, va khong con ham trung giua stub va file nang
    ['js/61-recon-export.js', 'js/102-kt-recon-core.js', 'js/103-kt-recon-sheets.js', 'js/105-kt-bonus-sheets.js', 'js/104-kt-recon-ui.js'].forEach(f => assert.ok(new RegExp('<script type="text/lazy" data-lazy="kt-recon" src="' + f.replace(/[.\/]/g, '\\$&') + '\\?v=').test(indexSrc), f + ' phai la the lazy module kt-recon'));
    assert.ok(/<script src="js\/60-kt-recon-stub\.js\?v=/.test(indexSrc) && indexSrc.indexOf('js/60-kt-recon-stub.js') < indexSrc.indexOf('js/61-recon-export.js'), 'stub nap ngay, dung truoc file lazy');
    assert.ok(indexSrc.indexOf('js/00-lazy.js') < indexSrc.indexOf('js/60-kt-recon-stub.js'), 'bo nap 00-lazy truoc stub');
    ['js/61-recon-export.js', 'js/104-kt-recon-ui.js'].forEach(f => assert.ok(!/function _(?:recon|kt)Allowed_\(/.test(R(f)), f + ' khong duoc dinh nghia lai ham kiem quyen (da o stub)'));
    return true;
  })();
}
(async () => {
  const menu = R('js/13-fn-bpseedofficialonlinetemplate.js'), idx = R('index.html');
  await run(menu, idx); console.log('✅ test-kt-recon-ui: đạt');
  let bad = 0;
  for (const [n, m, i] of [['go nut menu', menu.replace("'openKtRecon_()'", "'x()'"), idx], ['quen the script 103', menu, idx.replace('js/103-kt-recon-sheets.js', 'js/xxx.js')], ['quen the script 105', menu, idx.replace('js/105-kt-bonus-sheets.js', 'js/xxx.js')]]){
    let c = false; try { await run(m, i); } catch (e){ c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++;
  }
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
