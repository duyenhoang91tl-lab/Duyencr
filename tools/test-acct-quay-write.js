#!/usr/bin/env node
// Test ghi don chia quay vao tab "QUAY T<thang>" cua file ke toan (ghiDonChiaQuayKeToan_ / _acctQuayPlan_) — chay ham GAS THAT, gia lap file Google + Bao cao L.
// Co 3 mutation (bo chong trung, ghi theo getLastRow, bo loc status) — test PHAI do khi source bi pha.   Chay: node tools/test-acct-quay-write.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC0 = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };

function makeSheet(name, header, data, total) {   // header o dong 2 (dong 1 co o tong nhu file that); data = cac dong du lieu; dong trong toi dong `total` co o "Ke toan chot" = ky tu rong (zero-width)
  const vals = []; for (let r = 0; r < total; r++) vals.push(new Array(11).fill(''));
  header.forEach((h, i) => vals[1][i] = h);
  vals[0][4] = '174.201.000';
  data.forEach((d, i) => d.forEach((v, c) => vals[2 + i][c] = v));
  for (let r = 2 + data.length; r < total; r++) vals[r][9] = '\u200b';
  const fmts = [], copies = [];
  const sh = { vals, fmts, copies, getName: () => name, getLastRow: () => total,
    getDataRange: () => ({ getValues: () => vals.map(r => r.slice()) }),
    getRange: (r, c, nr, nc) => ({ setValues: a => { for (let i = 0; i < a.length; i++) for (let j = 0; j < a[i].length; j++) vals[r - 1 + i][c - 1 + j] = a[i][j]; },
      setNumberFormat: f => fmts.push({ r, c, nr, f }), getValues: () => vals.slice(r - 1, r - 1 + nr).map(x => x.slice(c - 1, c - 1 + nc)),
      copyTo: (dest, type) => copies.push({ from: r, type }) }) };
  return sh;
}
const HDR = ['STT', 'Kênh bán', 'Sale bán', 'Giá trị cọc đơn hàng (số tiền ck)', 'Tổng giá trị đơn hàng (ko ship)', 'SDT', 'Mã bộ đếm', 'TP Kinh Doanh', 'Cửa hàng phản hồi', 'Kế toán chốt', 'Note'];

function scenario(transform, layout) {
  const SRC = transform ? transform(SRC0) : SRC0;
  const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
  const svc = () => new Proxy(function () {}, handler);
  const HDR2 = ['STT', 'Kênh bán', 'Sale bán', 'Total đơn', 'Giá trị cọc đơn hàng', 'Tổng giá trị đơn hàng (ko ship)', 'SDT', 'Mã bộ đếm', 'TP Kinh Doanh', 'Cửa hàng phản hồi', ''];
  const t11 = layout === 'T11real' ? makeSheet('QUẦY T11', HDR2, [
    ['', 'Quầy Hào Nam', 'Kim Thuy', '', 1163400, '', '974534503', 'M47871', '', '', ''],
    ['', 'HT3', 'thuydinh95', '', 498600, '', '974534503', 'M47871', '', '', '']], 100) : makeSheet('QUẦY T11', HDR, [
    [1, 'Quầy Hào Nam', 'Lê Trà My', '', 3760000, '966321991', 'M44707', '', '', '', ''],
    [2, 'Hiền Phạm Tourmaline', 'ninhnga99', '', 690000, '966321991', '', '', '', '', '']], 100);
  const onl = makeSheet('onl T11', HDR, [[1, 'x', 'y', '', 1, '1', '1T11', '', '', '', '']], 20);
  const sheets = [onl, t11], removed = [], notes = [];
  t11.notes = notes; const gr = t11.getRange; t11.getRange = (r, c, nr, nc) => Object.assign(gr(r, c, nr, nc), { setNote: x => notes.push({ r, c, x }) });
  const ctx = { SpreadsheetApp: { openById: () => ({ getSheets: () => sheets }), CopyPasteType: { PASTE_FORMAT: 'F' } }, CacheService: { getScriptCache: () => ({ removeAll: k => removed.push(...k), get: () => null, put() {}, putAll() {} }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Utilities: { formatDate: () => '01/12/2026 12:00' },
    PropertiesService: svc(), UrlFetchApp: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: 'gas_v13.js' });
  const mk = (o) => Object.assign({ status: 'chua-ghi', loaiXuLy: 'tinh', posRow: 100, phone: '0912345678', ymd: '2026-11-20', giaTri: 10000000, chiaSale: 3000000, codes: ['M50001'], sales: ['ninhnga99'], storeRows: [5] }, o);
  ctx.__report = { ok: true, rows: [{ row: 5, nvCh: 'Kim Thuy', kenh: 'Page HT3' }, { row: 6, nvCh: '', kenh: '' }], acctCheck: { ok: true, missing: [
    mk({}),                                                                         // A: ghi duoc
    mk({ codes: ['M44707'], phone: '0966321991' }),                                 // B: ma da co trong tab
    mk({ codes: ['M50002'], status: 'thieu-ma' }),                                  // C: chua chac ma
    mk({ codes: ['M50003'], ymd: '2026-12-03' }),                                   // D: chua co tab QUAY T12
    mk({ codes: ['M50004'], posRow: null, loaiXuLy: 'chua-ghep-don' }),             // E: chua ghep don Pos
    mk({ codes: ['M50005'], sales: ['trangbeCSKH1995', 'linhNM1995'], giaTri: 2700000, chiaSale: 810000, storeRows: [6], phone: '332728258' }),   // F: 2 sale, thieu NV/kenh
    mk({ codes: ['M50006', 'M50007'] }) ] } };                                      // G: nhieu ma thieu
  vm.runInContext('buildStoreCaseReport_ = function() { return __report; };', ctx);
  return { ctx, t11, removed, run: (o) => JSON.parse(JSON.stringify(vm.runInContext('ghiDonChiaQuayKeToan_(' + JSON.stringify(o) + ')', ctx))) };
}

// ── 1) Chay thu (dryRun mac dinh): khong ghi gi ──
let S = scenario(); const before = JSON.stringify(S.t11.vals);
let r = S.run({ dateFrom: '2026-11-01', dateTo: '2026-12-01' });
ok(r.ok && r.dryRun === true, 'dryRun mac dinh = true');
ok(JSON.stringify(S.t11.vals) === before && r.written === 0, 'dryRun KHONG ghi gi vao tab');
ok(r.items.length === 2 && r.items.map(i => i.code).join() === 'M50001,M50005', 'ke hoach: dung 2 don (A, F): ' + r.items.map(i => i.code));
const why = c => (r.skipped.find(s => s.code === c) || {}).why || '';
ok(/đã có trong tab/.test(why('M44707')), 'bo don ma da co trong tab');
ok(/thieu-ma/.test(why('M50002')), 'bo don thieu-ma (khong tu doan)');
ok(/QUẦY T12/.test(why('M50003')), 'bo don thang 12 khi chua co tab QUAY T12 (khong tu tao tab)');
ok(/chưa ghép được đơn Pos/.test(why('M50004')), 'bo don chua ghep don Pos');
ok(/nhiều mã/.test(why('M50006, M50007')), 'bo don nhieu ma thieu');
ok(r.tabs.length === 2 || r.tabs.length === 1, 'chi coi tab QUAY (bo qua onl T11): ' + r.tabs.map(t => t.name));
ok(r.tabs.length === 1 && r.tabs[0].name === 'QUẦY T11' && r.tabs[0].lastRow === 4, 'dong du lieu cuoi = 4 (khong tinh dong trang dinh dang toi dong 100): ' + JSON.stringify(r.tabs));

// ── 2) Ghi that ──
S = scenario(); r = S.run({ dryRun: false, dateFrom: '2026-11-01', dateTo: '2026-12-01' });
const V = S.t11.vals;
ok(r.written === 2, 'ghi 2 don');
const row = i => V[i - 1];
ok(row(5)[0] === 3 && row(6)[0] === 4 && row(7)[0] === 5 && row(8)[0] === 6, 'STT noi tiep (3,4,5,6) tu STT lon nhat cu');
ok(row(5)[1] === 'Quầy Hào Nam' && row(5)[2] === 'Kim Thuy' && row(5)[4] === 7000000, 'dong 1 don A: Quay Hao Nam | NV CH | 70% = 7.000.000');
ok(row(6)[1] === 'Page HT3' && row(6)[2] === 'ninhnga99' && row(6)[4] === 3000000, 'dong 2 don A: kenh Sale | Sale | 30% = 3.000.000');
ok(row(5)[5] === '0912345678' && row(6)[5] === '0912345678' && row(5)[6] === 'M50001' && row(6)[6] === 'M50001', 'SDT dang chuoi co so 0 dau + ma bo dem o CA 2 dong');
ok(/^CRM tự ghi /.test(row(5)[10]) && row(6)[10] === row(5)[10] && row(5)[9] === '\u200b' && row(6)[9] === '\u200b', 'cot Note ghi CRM tự ghi (2 dong); cot Ke toan chot khong bi dong');
ok(row(7)[2] === '' && row(8)[2] === 'trangbeCSKH1995, linhNM1995' && row(7)[4] + row(8)[4] === 2700000 && row(8)[4] === 810000, 'don F: nhieu Sale 1 dong phay-phan-cach; quay + sale = tong 2.700.000; thieu NV de trong');
ok(row(3)[2] === 'Lê Trà My' && row(3)[6] === 'M44707' && row(3)[4] === 3760000 && row(4)[2] === 'ninhnga99' && row(4)[4] === 690000, 'dong cu cua ke toan KHONG bi dong');
ok(S.t11.copies.length === 1 && S.t11.copies[0].from === 4, 'sao dinh dang tu dong du lieu cuoi (dong 4)');
ok(S.removed.indexOf('acct_codes_v5_n') !== -1, 'xoa cache ma ke toan sau khi ghi');
// chay lai lan 2: khong ghi trung
const snap = JSON.stringify(V); r = S.run({ dryRun: false, dateFrom: '2026-11-01', dateTo: '2026-12-01' });
ok(r.written === 0 && JSON.stringify(S.t11.vals) === snap, 'chay lai lan 2: KHONG ghi trung (da co ma trong tab)');
// admin key: action POST
ok(/action === 'ghiQuayKeToan'/.test(SRC0) && /_adminKeyOk_\(data\.adminKey\)[^\n]*ghi vao file ke toan/.test(SRC0) && /dryRun: data\.dryRun !== false/.test(SRC0), 'action ghiQuayKeToan can adminKey, dryRun mac dinh true');


// ── 2b) Tab QUAY T11 THAT (anh Duyen 2026-12-01): tien o cot \"Gia tri coc\" (E), cot Tong (F) trong, STT trong, khong co cot Note ──
S = scenario(null, 'T11real'); r = S.run({ dryRun: false, dateFrom: '2026-11-01', dateTo: '2026-12-01' });
const W = S.t11.vals;
ok(r.written === 3 && r.items.some(i => i.code === 'M50001'), 'T11 that: ghi 3 don (A, B va F — tab nay chua co M44707)');
ok(W[4][4] === 7000000 && W[5][4] === 3000000 && W[4][5] === '' && W[5][5] === '', 'T11 that: TIEN ghi vao cot E (cot co tien cua ke toan), cot F de trong');
ok(W[4][0] === '' && W[5][0] === '', 'T11 that: tab khong dung STT -> khong dien STT');
ok(W[4][1] === 'Quầy Hào Nam' && W[5][1] === 'Page HT3' && W[4][6] === '0912345678' && W[4][7] === 'M50001' && W[5][7] === 'M50001', 'T11 that: kenh/sale/SDT(cot G)/ma(cot H) dung cot');
ok(S.t11.notes.length === 3 && /CRM tự ghi/.test(S.t11.notes[0].x) && S.t11.notes[0].c === 8, 'T11 that: khong co cot Note -> ghi chu o o Ma bo dem (1 ghi chu / don)');

// ── 3) Mutation: pha source -> test PHAI do ──
function mutantCaught(name, transform) {
  const cnt = fails; let caught = false;
  const origLog = console.log; console.log = () => {};
  try { const M = scenario(transform), a = M.run({ dryRun: false, dateFrom: '2026-11-01', dateTo: '2026-12-01' }), rows = M.t11.vals;
    const b = M.run({ dryRun: false, dateFrom: '2026-11-01', dateTo: '2026-12-01' });
    caught = a.items.length !== 2 || rows[4][0] !== 3 || b.written !== 0 || a.skipped.some(s => /đã có trong tab/.test(s.why)) === false; } catch (e) { caught = true; }
  console.log = origLog; fails = cnt;
  ok(caught, 'mutation bi bat: ' + name);
}
mutantCaught('bo chong trung (ma da co van ghi)', s => s.replace("if (_counterCodeHasYear_(code) ? tab.codes[code] : tab.noYear[code]) return skip(", "if (false) return skip("));
mutantCaught('ghi sau getLastRow (dong trang dinh dang) thay vi dong du lieu that', s => s.replace("lastRow = r + 1;\n    if (col.stt", "lastRow = vals.length;\n    if (col.stt"));
mutantCaught('bo loc status (thieu-ma van ghi)', s => s.replace("if (e.status !== 'chua-ghi') return skip(", "if (false) return skip("));
console.log(fails ? '\n' + fails + ' LOI' : '\nTAT CA OK'); process.exit(fails ? 1 : 0);
