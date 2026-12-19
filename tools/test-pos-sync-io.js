#!/usr/bin/env node
// Test B3b: doc don API POS (posFetchOrders_, thu lai 429/5xx, phan trang, gioi han thoi gian) + ghi sheet 'pos' (_posSyncCore_/posSyncOrders_/posDongBoDon) voi API/Spreadsheet/Lock gia lap.
// Chay: node tools/test-pos-sync-io.js -> "ALL POS-SYNC-IO TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const eq = (a, b, m) => ok(JSON.stringify(a) === JSON.stringify(b), m + (JSON.stringify(a) === JSON.stringify(b) ? '' : '  → ' + JSON.stringify(a) + ' ≠ ' + JSON.stringify(b)));
const SRC = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const KEY = 'KEYSECRET1234567';

function makeSheet(init) {   // sheet gia lap: rows[0] = dong 1 (tieu de)
  const sh = { rows: init ? init.map(r => r.slice()) : [], ops: [], fmt: {}, maxRows: (init ? init.length : 0) + 5, maxCols: 20 };
  sh.getLastRow = () => sh.rows.length; sh.getMaxColumns = () => sh.maxCols; sh.getMaxRows = () => sh.maxRows;
  sh.insertColumnsAfter = (c, n) => { sh.maxCols += n; sh.ops.push({ op: 'insCols', n }); }; sh.insertRowsAfter = (r, n) => { sh.maxRows += n; sh.ops.push({ op: 'insRows', n }); };
  sh.getRange = (r, c, nr, nc) => { nr = nr || 1; nc = nc || 1; return {
    getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (sh.rows[r - 1 + i] || [])[c - 1 + j]; row.push(v == null ? '' : v); } o.push(row); } return o; },
    getValue: () => { const v = (sh.rows[r - 1] || [])[c - 1]; return v == null ? '' : v; },
    setValue: (v) => { while (sh.rows.length < r) sh.rows.push([]); sh.rows[r - 1][c - 1] = v; sh.ops.push({ op: 'setValue', r, c }); },
    setValues: (vv) => { sh.ops.push({ op: 'set', row: r, n: nr, fmtBefore: Object.keys(sh.fmt).filter(k => k.split(':')[0] >= r && k.split(':')[0] < r + nr).length });
      vv.forEach((row, i) => { while (sh.rows.length < r + i) sh.rows.push([]); const t = sh.rows[r - 1 + i]; row.forEach((v, j) => { t[c - 1 + j] = v; }); }); },
    setNumberFormat: (f) => { sh.ops.push({ op: 'fmt', row: r, col: c, n: nr, ncol: nc, f }); for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) sh.fmt[(r + i) + ':' + (c + j)] = f; } }; };
  return sh;
}
function makeEnv(cfg) {
  cfg = cfg || {};
  const env = { urls: [], sleeps: [], props: Object.assign({ POS_API_KEY: KEY, POS_SHOP_ID: '7' }, cfg.props || {}), cacheRemoved: [], blobDrops: 0, lockOk: cfg.lockOk !== false, sheets: {} };
  if (cfg.posSheet) env.sheets['pos'] = cfg.posSheet;
  env.pages = cfg.pages || [];   // moi phan tu: { code, body } cho page_number = index+1
  env.fetch = (url) => {
    env.urls.push(url);
    if (/\/shops\?/.test(url)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ success: true, shops: [{ id: 7, name: 'Shop A' }] }) };
    const pn = Number((url.match(/page_number=(\d+)/) || [0, 1])[1]);
    let pg = env.pages[Math.min(pn - 1, env.pages.length - 1)] || { code: 200, body: { success: true, data: [], total_pages: 1 } };
    if (typeof pg === 'function') pg = pg(pn, env);
    if (Array.isArray(pg)) { const k = env.pageCalls = (env.pageCalls || {}); k[pn] = (k[pn] || 0); pg = pg[Math.min(k[pn]++, pg.length - 1)]; }
    return { getResponseCode: () => pg.code, getContentText: () => JSON.stringify(pg.body || {}) };
  };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (env.props[k] == null ? null : env.props[k]), setProperty: (k, v) => { env.props[k] = String(v); }, deleteProperty: k => { delete env.props[k]; } }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll: ks => env.cacheRemoved.push(ks) }) },
    LockService: { getScriptLock: () => ({ tryLock: () => env.lockOk, releaseLock() { env.released = true; } }) },
    UrlFetchApp: { fetch: u => env.fetch(u) }, Utilities: { sleep: ms => env.sleeps.push(ms), getUuid: () => 'x' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: 'gas_v13.js' });
  ctx.getDTSS_ = () => ({ getSheetByName: n => env.sheets[n] || null, insertSheet: n => (env.sheets[n] = makeSheet([])) });
  ctx.sbBlobDrop_ = () => { env.blobDrops++; };
  ctx._posKeyAdmin_ = d => d && d.token === 'ADMIN' ? { user: { username: 'duyen' } } : { err: ctx.jsonOut_({ error: 'Chi admin moi duoc cai API key POS.', code: 'FORBIDDEN' }) };
  env.ctx = ctx; env.run = c => vm.runInContext(c, ctx);
  env.call = (fn, ...a) => { ctx.__a = a; return vm.runInContext(fn + '.apply(null, __a)', ctx); };
  env.json = out => JSON.parse(out.getContent());
  return env;
}
const mkOrder = (id, over) => Object.assign({ id, system_id: Number(id.slice(1)), inserted_at: '2026-12-05T03:00:00', updated_at: '2026-12-05T03:00:00', status: 0, order_currency: 'VND', order_sources_name: 'Tiktok', note: 'NG1', bill_full_name: 'Nguyen Van A', bill_phone_number: '0901234567', tags: [{ name: 'Linh' }], marketer: null, total_price: 1000000, total_discount: 0, total_price_after_sub_discount: 1040000, shipping_fee: 40000, cod: 500000, items: [{ quantity: 1, variation_info: { name: 'SP', retail_price: 1000000, product_display_id: 'SP1' } }] }, over || {});
const page = (orders, n, total) => ({ code: 200, body: { success: true, data: orders, total_entries: total == null ? orders.length : total, total_pages: n } });
const NOW = Date.UTC(2026, 11, 14, 5, 0, 0);   // 14/12/2026 12:00 VN

// ── 1. Thu lai ──
{ const e = makeEnv({ pages: [[{ code: 429, body: {} }, { code: 429, body: {} }, page([mkOrder('M1')], 1)]] });
  const d = e.call('_posGetJsonRetry_', 'http://x/orders?page_number=1', null); eq(d.data.length, 1, '429,429,200 → lay duoc du lieu'); eq(e.sleeps, [1000, 2000], 'cho 1s roi 2s');
  const e2 = makeEnv({ pages: [{ code: 500, body: {} }] }); let err = ''; try { e2.call('_posGetJsonRetry_', 'u', null); } catch (x) { err = String(x.message); }
  ok(/500 sau 5 lan thu/.test(err), '5xx lien tuc → bao loi sau 5 lan'); eq(e2.sleeps, [1000, 2000, 4000, 8000], 'lui 1-2-4-8 giay');
  const e3 = makeEnv({ pages: [{ code: 401, body: {} }] }); err = ''; try { e3.call('_posGetJsonRetry_', 'u', null); } catch (x) { err = String(x.message); }
  ok(/401/.test(err) && /POS_API_KEY/.test(err) && e3.sleeps.length === 0, '401 → bao sai key, KHONG thu lai'); }
// ── 2. Phan trang ──
{ const e = makeEnv({ pages: [page([mkOrder('M1'), mkOrder('M2')], 3, 5), page([mkOrder('M3'), mkOrder('M4')], 3, 5), page([mkOrder('M5')], 3, 5)] });
  const r = e.call('posFetchOrders_', KEY, 7, 1000, 2000, { pageSize: 2 });
  eq([r.orders.map(o => o.id), r.pages, r.partial, r.total], [['M1', 'M2', 'M3', 'M4', 'M5'], 3, false, 5], 'doc het 3 trang');
  const u = e.urls.filter(x => /orders\?/.test(x)); ok(u.length === 3 && /updateStatus=updated_at/.test(u[0]) && /startDateTime=1000&endDateTime=2000/.test(u[0]) && /page_size=2/.test(u[0]) && /include_removed=1/.test(u[0]) && /page_number=3/.test(u[2]) && u[0].indexOf('api_key=' + KEY) > 0, 'URL dung tai lieu: updated_at + epoch + page_size + include_removed');
  const e2 = makeEnv({ pages: [page([mkOrder('M1')], 1)] }); e2.call('posFetchOrders_', KEY, 7, 1, 2, { includeRemoved: false }); ok(!/include_removed/.test(e2.urls.filter(x => /orders\?/.test(x))[0]), 'includeRemoved=false → khong gui tham so');
  const e3 = makeEnv({ pages: [{ code: 200, body: { success: true, data: [mkOrder('M1'), mkOrder('M2')] } }, { code: 200, body: { success: true, data: [mkOrder('M3')] } }] });
  eq(e3.call('posFetchOrders_', KEY, 7, 1, 2, { pageSize: 2 }).orders.length, 3, 'khong co total_pages: dung khi trang ngan hon page_size'); }
// ── 3. Gioi han thoi gian → partial + resume ──
{ let t = 0; const clock = () => (t += 200000);
  const e = makeEnv({ pages: [page([mkOrder('M1')], 3, 3), page([mkOrder('M2')], 3, 3), page([mkOrder('M3')], 3, 3)] });
  const r = e.call('posFetchOrders_', KEY, 7, 1, 2, { clock, maxMs: 300000, pageSize: 1 });
  ok(r.partial === true && r.nextPage === 3 && r.orders.length === 2, 'qua gioi han → partial, nextPage=3'); const r2 = e.call('posFetchOrders_', KEY, 7, 1, 2, { page: r.nextPage, pageSize: 1 });
  eq([r2.orders.map(o => o.id), r2.partial], [['M3'], false], 'chay tiep tu trang 3'); }
// ── 4. DRY-RUN: khong tao sheet, khong ghi, khong tien moc, du lieu mau da che ──
{ const e = makeEnv({ pages: [page([mkOrder('M1'), mkOrder('M2', { inserted_at: '2026-11-30T20:00:00' }), mkOrder('M3', { inserted_at: '2026-11-30T10:00:00' }), mkOrder('M4', { status: 7 })], 1)] });
  const r = e.call('_posSyncCore_', { clock: () => NOW });
  ok(r.ok && r.dryRun === true && r.mode === 'lan dau', 'mac dinh dry-run, lan dau'); eq(Object.keys(e.sheets), [], 'dry-run KHONG tao sheet'); ok(e.props.POS_SYNC_LAST === undefined, 'dry-run khong tien moc POS_SYNC_LAST');
  eq([r.fetched, r.beforeFrom, r.plan.append, r.plan.skippedDeleted], [4, 1, 2, 1], 'bo don tao truoc 01/12 gio VN (M3); M2 20:00 UTC = 03:00 01/12 VN → GIU; don xoa bo qua');
  ok(/\*\*\*/.test(r.sample[0][4]) && !JSON.stringify(r).includes('0901234567') && !JSON.stringify(r).includes(KEY), 'mau da che SDT, khong lo key');
  eq(r.window.from, '2026-11-30T17:00:00.000Z', 'lan dau: tu POS_FROM 01/12 00:00 gio VN'); }
// ── 5. GHI THAT: tao sheet + tieu de, dinh dang van ban TRUOC khi ghi, STT, cache, moc ──
{ const e = makeEnv({ pages: [page([mkOrder('M1'), mkOrder('M2', { inserted_at: '2026-12-06T03:00:00' })], 1)] });
  const r = e.call('_posSyncCore_', { dryRun: false, clock: () => NOW }); const sh = e.sheets.pos;
  ok(r.ok && r.written.appended === 2 && r.written.updated === 0, 'ghi 2 don moi'); eq(sh.rows[0].length, 22, 'tieu de 22 cot'); eq([sh.rows[0][20], sh.rows[0][21]], ['Mã vận đơn', 'Đơn vị vận chuyển'], 'U1/V1 = Ma van don / Don vi VC'); eq(sh.rows[0][19], 'Mã đơn POS', 'T1 = Ma don POS');
  eq([sh.rows[1][0], sh.rows[1][19], sh.rows[2][0], sh.rows[2][19]], [1, 'M1', 2, 'M2'], 'STT 1,2 + cot T = ma don');
  eq([sh.rows[1][4], sh.rows[1][11], sh.rows[1][1]], ['0901234567', 1000000, '05/12/2026 10:00'], 'SDT giu so 0, gia sau giam = 1.040.000 − ship 40.000, gio VN');
  const fmtIdx = sh.ops.findIndex(o => o.op === 'fmt'), setIdx = sh.ops.findIndex(o => o.op === 'set' && o.row === 2);
  ok(fmtIdx >= 0 && fmtIdx < setIdx && sh.fmt['2:5'] === '@' && sh.fmt['2:2'] === '@' && sh.fmt['2:20'] === '@' && sh.fmt['2:12'] === undefined && sh.fmt['2:1'] === undefined, 'cot van ban (B..K, N..T) dat @ TRUOC khi ghi; A, L, M giu so');
  ok(e.cacheRemoved.length === 1 && e.cacheRemoved[0].indexOf('donChiTiet_v4_n') >= 0 && e.blobDrops === 1, 'xoa cache don sau khi ghi'); eq(e.props.POS_SYNC_LAST, String(Math.floor(NOW / 1000)), 'xong het cua so → tien moc POS_SYNC_LAST');
  ok(e.released === true, 'nha khoa sau khi ghi');
  // ── 6. Chay lai (dinh ky): idempotent; don doi trang thai → CAP NHAT, giu STT + ma bo dem ──
  sh.rows[1][17] = 'M50485'; sh.rows[1][0] = 7; sh.ops.length = 0; e.pages = [page([mkOrder('M1'), mkOrder('M2', { inserted_at: '2026-12-06T03:00:00' })], 1)]; e.urls.length = 0;
  const r2 = e.call('_posSyncCore_', { dryRun: false, clock: () => NOW + 3600e3 });
  eq([r2.mode, r2.written.appended, r2.written.updated, sh.ops.filter(o => o.op === 'set').length], ['dinh ky', 0, 0, 0], 'chay lai y het: 0 them, 0 sua, KHONG goi setValues (IDEMPOTENT)');
  ok(/startDateTime=1\d+/.test(e.urls.filter(x => /orders\?/.test(x))[0]) && e.urls.filter(x => /orders\?/.test(x))[0].indexOf('startDateTime=' + (Math.floor(NOW / 1000) - 600)) > 0, 'dinh ky: cua so bat dau = moc truoc − 10 phut');
  e.pages = [page([mkOrder('M1', { status: 3, note: 'NG1 thu cod' })], 1)];
  const r3 = e.call('_posSyncCore_', { dryRun: false, clock: () => NOW + 7200e3 });
  eq([r3.written.updated, r3.written.appended, sh.rows.length], [1, 0, 3], 'don M1 doi trang thai → cap nhat 1 dong, khong them dong');
  eq([sh.rows[1][0], sh.rows[1][17], sh.rows[1][14], sh.rows[1][16], sh.rows[1][19]], [7, 'M50485', 'Đã nhận', 'NG1 thu cod', 'M1'], 'GIU STT 7 + ma bo dem M50485; doi trang thai + ghi chu');
  e.pages = [page([mkOrder('M2', { status: 7, inserted_at: '2026-12-06T03:00:00' })], 1)];
  e.call('_posSyncCore_', { dryRun: false, clock: () => NOW + 9000e3 }); eq(sh.rows[2][14], 'Hủy đơn', 'don bi xoa tren POS → "Hủy đơn" (bao cao loai), dong van con'); }
// ── 6b. Sheet 'pos' CO SAN (do nguoi tao tay): thieu cot T + chua co tieu de T1; ghi nhieu dong vuot cho trong ──
{ const hdr = Array.from({ length: 19 }, (_, i) => 'H' + (i + 1)); const old = makeSheet([hdr]); old.maxCols = 19;
  const e = makeEnv({ posSheet: old, pages: [page(Array.from({ length: 10 }, (_, i) => mkOrder('M' + (i + 1), { inserted_at: '2026-12-05T0' + i + ':00:00' })), 1)] });
  const r = e.call('_posSyncCore_', { dryRun: false, clock: () => NOW });
  ok(r.ok && old.ops.some(o => o.op === 'insCols' && o.n === 3) && old.maxCols === 22, 'sheet co san thieu cot T..V → them 3 cot');
  eq([old.rows[0][19], old.rows[0][20], old.rows[0][0]], ['Mã đơn POS', 'Mã vận đơn', 'H1'], 'T1,U1 duoc them tieu de, tieu de cu giu nguyen');
  ok(old.ops.some(o => o.op === 'insRows') && old.rows.length === 11 && old.rows[10][19] === 'M10' && old.rows[10][0] === 10, '10 don vuot cho trong → them dong, du 10 dong STT 1..10');
  const dr = makeEnv({ posSheet: makeSheet([hdr.concat(['Mã đơn POS'])]), pages: [page([mkOrder('M1')], 1)] }); dr.call('_posSyncCore_', { clock: () => NOW });
  eq(dr.sheets.pos.ops.length, 0, 'dry-run voi sheet co san: khong ghi/khong doi dinh dang gi'); }
// ── 7. Che do tay (from/to): cua so +07:00, khong tien moc ──
{ const e = makeEnv({ pages: [page([mkOrder('M1')], 1)] }); const r = e.call('_posSyncCore_', { dryRun: false, from: '2026-12-01', to: '2026-12-03', clock: () => NOW });
  eq([r.mode, r.window.from, r.window.to, e.props.POS_SYNC_LAST], ['tay', '2026-11-30T17:00:00.000Z', '2026-12-03T16:59:59.000Z', undefined], 'tay: 01/12 00:00 → 03/12 23:59:59 gio VN, KHONG tien moc');
  eq(e.call('_posSyncCore_', { from: '01-12-2026' }).error, 'Ngay phai dang yyyy-MM-dd.', 'ngay sai dinh dang → bao loi'); }
// ── 8. Partial / bi hoan → KHONG tien moc ──
{ let t = 0; const e = makeEnv({ pages: [page([mkOrder('M1')], 3, 3), page([mkOrder('M2')], 3, 3), page([mkOrder('M3')], 3, 3)] });
  const r = e.call('_posSyncCore_', { dryRun: false, clock: () => NOW + (t += 400000), maxMs: 300000, pageSize: 1 }); ok(r.partial === true && e.props.POS_SYNC_LAST === undefined, 'doc chua het (partial) → khong tien moc, lan sau lam tiep');
  const sh0 = makeSheet([[]].concat(Array.from({ length: 3 }, (_, i) => { const r = Array(20).fill(''); r[0] = i + 1; r[19] = 'M' + (i + 1); r[14] = 'Mới'; return r; })));
  const e2 = makeEnv({ posSheet: sh0, pages: [page([1, 2, 3].map(i => mkOrder('M' + i, { status: 3 })), 1)] }); e2.run('POS_SYNC_MAX_UPDATES_ = 2');
  const r2 = e2.call('_posSyncCore_', { dryRun: false, clock: () => NOW }); eq([r2.written.updated, r2.written.deferred, e2.props.POS_SYNC_LAST], [2, 1, undefined], 'tran 2 cap nhat/lan: ghi 2, hoan 1, KHONG tien moc'); }
// ── 9. Khoa ban / loi ──
{ const e = makeEnv({ lockOk: false, pages: [page([mkOrder('M1')], 1)] }); const r = e.call('_posSyncCore_', { dryRun: false, clock: () => NOW }); ok(!r.ok && /Dang co thao tac ghi khac/.test(r.error) && e.sheets.pos && e.sheets.pos.rows.length === 1, 'khoa ban → bao, khong ghi don nao');
  const e2 = makeEnv({ props: { POS_API_KEY: '' } }); eq(e2.call('_posSyncCore_', {}).error, 'Chua cai API key POS.', 'thieu key → bao'); }
// ── 10. Action admin ──
{ const e = makeEnv({ pages: [page([mkOrder('M1')], 1)] });
  let o = e.json(e.call('posSyncOrders_', { token: 'CS' })); ok(o.code === 'FORBIDDEN' && e.urls.length === 0, 'khong phai admin → tu choi, khong goi API');
  o = e.json(e.call('posSyncOrders_', { token: 'ADMIN' })); ok(o.ok && o.dryRun === true && Object.keys(e.sheets).length === 0, 'admin khong noi gi → DRY-RUN, khong ghi');
  o = e.json(e.call('posSyncOrders_', { token: 'ADMIN', dryRun: false })); ok(o.ok && o.dryRun === false && e.sheets.pos.rows.length === 2, 'dryRun:false → ghi that');
  const e2 = makeEnv({ pages: [{ code: 401, body: {} }] }); o = e2.json(e2.call('posSyncOrders_', { token: 'ADMIN' })); ok(o.ok === false && /401/.test(o.error) && !JSON.stringify(o).includes(KEY), 'API loi → bao loi, KHONG lo key'); }
{ const e = makeEnv({ pages: [page([mkOrder('M1')], 1)] }); const r = e.call('posDongBoDon'); ok(r.ok && r.written && r.written.appended === 1, 'posDongBoDon (chay tay/trigger) ghi that');
  ok(/action === 'posOrdersSync'\)\s+return posSyncOrders_\(data\)/.test(SRC), 'doPost co action posOrdersSync'); }
// ── 12. "ID Page nam o dau": nguonId trong ket qua dong bo (khong lo ten/SDT khach) + nguonDoi (so don se doi cot H) ──
{ const fb = (id, over) => mkOrder(id, Object.assign({ order_sources_name: 'Facebook' }, over));
  const orders = [fb('M1', { account: '595079630356410', account_name: 'Pham Thu Hien - Hien Tour' }), fb('M2', { page_id: 1536024054, account_name: 'Page Hai' }), fb('M3', { account_name: 'Page Ba' }),
    mkOrder('M4'), fb('M5', { page: { id: 777, name: 'P4' } }), fb('M6', { account: { id: 888, name: 'P5' } }), fb('M7', { account: 'ten-khong-phai-so', page_id: 999, account_name: 'Tên chữ' })];
  const e = makeEnv({ pages: [page(orders, 1)] });
  const r = e.call('_posSyncCore_', { clock: () => NOW });
  const F = r.nguonId.theoNguon.Facebook, T = r.nguonId.theoNguon.Tiktok;
  eq([F.don, F.coID, F.khongID], [6, 4, 2], 'Facebook: 6 don, 4 co ID Page, 2 khong ID (M3 chi co ten; M7 truong dau la chu → khong lay ID, giu hanh vi cu)');
  eq(F.tuTruong, { account: 1, page_id: 1, 'page.id': 1, 'account.id': 1 }, 'ID lay tu truong API nao: account / page_id / page.id / account.id (moi loai 1 don)');
  eq([T.don, T.coID, T.khongID], [1, 0, 1], 'Tiktok: 1 don, khong ID');
  ok(r.nguonId.vdCoID.length === 4 && r.nguonId.vdCoID[0].cotH === 'Facebook / Pham Thu Hien - Hien Tour (595079630356410)' && r.nguonId.vdCoID[0].idTu === 'account', 'vi du co ID: cot H dung dang "Facebook / Ten (ID)" + truong nguon');
  ok(r.nguonId.vdKhongID.some(x => x.nguon === 'Facebook' && x.coTen === true) && r.nguonId.vdKhongID.some(x => x.nguon === 'Tiktok' && x.coTen === false), 'vi du khong ID: ghi ro don co ten page nhung thieu ID / don Tiktok khong co gi');
  const js = JSON.stringify(r.nguonId); ok(!js.includes('0901234567') && !js.includes('Nguyen Van A') && !js.includes(KEY), 'nguonId KHONG chua SDT / ten khach / key');
  // doi cot H: ghi that voi don CHUA co ID, roi dry-run lai khi API da tra ID → nguonDoi = 1
  const e2 = makeEnv({ pages: [page([fb('M1', {})], 1)] });
  e2.call('_posSyncCore_', { dryRun: false, clock: () => NOW });
  e2.pages = [page([fb('M1', { account: '555000111', account_name: 'Page Moi' })], 1)];
  const r2 = e2.call('_posSyncCore_', { clock: () => NOW });
  eq([r2.plan.update, r2.plan.nguonDoi, r2.plan.append], [1, 1, 0], 'don da ghi (Nguon = "Facebook") nay API tra them ID → 1 cap nhat va dung 1 don doi cot Nguon don');
  const e3 = makeEnv({ pages: [page([fb('M1', {})], 1)] });
  e3.call('_posSyncCore_', { dryRun: false, clock: () => NOW });
  const r3 = e3.call('_posSyncCore_', { clock: () => NOW });
  eq([r3.plan.update, r3.plan.nguonDoi, r3.plan.unchanged], [0, 0, 1], 'khong doi gi → nguonDoi 0');
  // chon ID: hanh vi _posNguonDon_ khong doi sau khi tach _posNguonIdPick_
  eq(e.call('_posNguonDon_', fb('X', { account: '123', account_name: 'A' })), 'Facebook / A (123)', '_posNguonDon_ van ra "Facebook / A (123)"');
  eq(e.call('_posNguonIdPick_', { account: { id: '', name: 'x' }, page_id: '42' }), { id: '42', from: 'page_id' }, 'account.id rong → roi xuong page_id');
}
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-SYNC-IO TESTS PASSED'); process.exit(fails ? 1 : 0);
