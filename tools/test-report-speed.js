#!/usr/bin/env node
// Test tốc độ báo cáo (2026-11-30): giữ cho báo cáo KHÔNG đọc lặp cùng một sheet trong 1 request, và báo cáo lớn vẫn lưu tạm được.
// NGUYÊN NHÂN GỐC: getSetting_/readUsers_/readTeams_/cột DT TỔNG đọc lại sheet mỗi lần gọi (KPI Sale: Settings 75 lần, Users 28 lần);
// A/C/G lưu tạm bằng cache.put thường nên kết quả > 100KB không bao giờ lưu được.
// Cách đo: nạp NGUYÊN gas_v13.js với Google Sheet/Cache GIẢ + dữ liệu GIẢ, đếm số lượt đọc (không phải đo giây thật).
// Xem bảng đếm: node tools/test-report-speed.js --in
const fs = require('fs'), vm = require('vm'), path = require('path'), crypto = require('crypto');
const SRC = fs.readFileSync(process.env.GAS_FILE || path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('ok   ' + m); };

function make() {
  const C = { read: 0, write: 0, bySheet: {} };
  let seed = 7; const rnd = n => { seed = (seed * 48271) % 2147483647; return seed % n; };
  const pick = a => a[rnd(a.length)];
  const books = {};
  const sheet = (name, rows) => (books[name] = { name, rows });
  const sales = Array.from({ length: 30 }, (_, i) => 'sale' + i + 'nv199' + (i % 10));
  const phones = Array.from({ length: 3000 }, (_, i) => '09' + String(10000000 + i * 17));
  const day = () => new Date(Date.UTC(2026, rnd(11), 1 + rnd(28), 3));
  const dt = [Array(21).fill('h')];
  for (let i = 0; i < 3000; i++) { const r = Array(21).fill(''); r[0] = day(); r[1] = pick(sales); r[3] = pick(phones); r[7] = pick(['Thành công', 'Thành công', 'Thất bại']); r[12] = pick(['Page A', 'Page B', 'Zalo', 'Cửa hàng']); r[13] = pick(sales) + (rnd(3) ? '' : ',' + pick(sales)); r[14] = 'Nhẫn ' + rnd(50); r[17] = 1000000 + rnd(9000000); r[19] = 'ID' + i; r[20] = i + 'T' + (1 + rnd(11)) + '/2026'; dt.push(r); }
  sheet('DT TỔNG ', dt);
  const don = [Array(20).fill('h')];
  for (let i = 0; i < 6000; i++) { const r = Array(20).fill(''); r[1] = day(); r[2] = pick(sales) + ', Đã nhận'; r[3] = 'Khách ' + i; r[4] = pick(phones); r[7] = pick(['Facebook', 'Zalo', 'Website']); r[8] = 'Nhẫn ' + rnd(50); r[9] = 'SP' + rnd(50); r[10] = '1'; r[11] = 500000 + rnd(9000000); r[13] = 'mkt' + rnd(5); r[14] = rnd(10) ? 'Đã nhận' : 'Đã hoàn'; r[16] = rnd(20) ? '' : (rnd(3000) + 'T' + (1 + rnd(11)) + ', ' + rnd(3000) + 'T' + (1 + rnd(11)) + ' ghép'); don.push(r); }
  sheet('dữ liệu đơn', don);
  sheet('Users', [Array(12).fill('h')].concat(sales.map((s, i) => [s, '', i ? 'cs' : 'admin', s, 'T' + (i % 5), true, JSON.stringify([s]), '', '', '', '', ''])));
  sheet('Teams', [Array(7).fill('h')].concat([0, 1, 2, 3, 4].map(i => [i, 'T' + i, sales[i], JSON.stringify(sales.filter((_, k) => k % 5 === i)), '', '', ''])));
  const settings = [['key', 'value']]; for (let i = 0; i < 40; i++) settings.push(['k' + i, 'v']);
  settings.push(['saleChannels', JSON.stringify(Object.fromEntries(sales.map((s, i) => [s, i % 2 ? 'online' : 'offline'])))]);
  sheet('Settings', settings);
  sheet('SaleDirectory', [Array(6).fill('h')].concat(sales.map((s, i) => ['M' + i, 'FB ' + i, s, (i % 2 ? 'O' : 'S') + (i + 1), '', ''])));
  sheet('PancakeNameMap', [['a', 'b']].concat(sales.map((s, i) => ['PK ' + i, s])));
  sheet('CareData', [Array(25).fill('h')].concat(phones.slice(0, 800).map(p => [p].concat(Array(24).fill('')))));

  // Dữ liệu Pancake giả (3 Page đã khớp Kênh bán, 1 Page chưa khớp)
  const pkS = [Array(15).fill('h')], pkP = [Array(11).fill('h')], pkT = [Array(6).fill('h')];
  for (let m = 6; m <= 11; m++) for (let dd = 1; dd <= 28; dd += 3) for (let g = 0; g < 4; g++) {
    const d_ = '2026-' + String(m).padStart(2, '0') + '-' + String(dd).padStart(2, '0');
    for (let st = 0; st < 5; st++) { pkS.push([d_, 'p' + g, 'Trang ' + g, 'PK ' + (st + g), 1, 2, 30, 4, 5, 6, 1, 1, 2, '', '']); pkP.push([d_, 'p' + g, 'Trang ' + g, 'PK ' + (st + g), 1, 1, 1, 1, 1, 3, 1]); }
    pkT.push([d_, 'p' + g, 'Trang ' + g, 't1', 'L1 moi', 3]);
  }
  sheet('PancakeStats', pkS); sheet('PancakeSdtStats', pkP); sheet('PancakeTagStats', pkT);
  sheet('PancakePageMap', [['pageId', 'pageName', 'kenhBan'], ['p0', 'Trang 0', 'Page A'], ['p1', 'Trang 1', 'Page B'], ['p2', 'Trang 2', 'Zalo']]);

  const loose = o => new Proxy(o, { get: (t, p) => p in t ? t[p] : () => loose(t) });   // hàm định dạng sheet: bỏ qua
  const range = (s, r, c, nr, nc) => {
    const read = () => { C.read++; C.bySheet[s.name] = (C.bySheet[s.name] || 0) + 1;
      return Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = (s.rows[r - 1 + i] || [])[c - 1 + j]; return v === undefined ? '' : v; })); };
    const g = { getValues: read, getDisplayValues: () => read().map(x => x.map(String)), getValue: () => read()[0][0], getDisplayValue: () => String(read()[0][0]),
      setValues: v => { C.write++; v.forEach((row, i) => { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; row.forEach((x, j) => { s.rows[r - 1 + i][c - 1 + j] = x; }); }); return g; },
      setValue: v => g.setValues([[v]]),
      createTextFinder: q => ({ matchEntireCell() { return this; }, findNext: () => { for (let i = 0; i < nr; i++) if (String((s.rows[r - 1 + i] || [])[c - 1]) === q) return { getRow: () => r + i }; return null; } }) };
    return loose(g);
  };
  const wrap = s => { const w = () => s.rows.reduce((m, x) => Math.max(m, x.length), 0);
    return loose({ getName: () => s.name, getLastRow: () => s.rows.length, getLastColumn: w, getMaxColumns: () => Math.max(w(), 30), getMaxRows: () => s.rows.length + 100,
      getRange: (r, c, nr, nc) => range(s, r, c, nr || 1, nc || 1), getDataRange: () => range(s, 1, 1, Math.max(s.rows.length, 1), Math.max(w(), 1)), appendRow: row => { C.write++; s.rows.push(row.slice()); } }); };
  const ss = { getSheetByName: n => books[n] ? wrap(books[n]) : null, insertSheet: n => wrap(sheet(n, [])), getSheets: () => Object.values(books).map(wrap), getId: () => 'x' };
  const store = new Map();
  const cache = { get: k => store.has(k) ? store.get(k) : null, getAll: ks => Object.fromEntries(ks.filter(k => store.has(k)).map(k => [k, store.get(k)])),
    put: (k, v) => { if (String(v).length > 100000) throw new Error('Argument too large'); store.set(k, String(v)); },   // giới hạn thật của CacheService
    putAll: o => Object.entries(o).forEach(([k, v]) => cache.put(k, v)), remove: k => store.delete(k), removeAll: a => a.forEach(k => store.delete(k)) };
  const props = {};
  const ps = { getProperty: k => props[k] ?? null, setProperty: (k, v) => { props[k] = String(v); }, deleteProperty: k => { delete props[k]; }, getProperties: () => ({ ...props }) };
  const any = () => new Proxy(function () {}, { get: (t, p) => p === 'then' ? undefined : any(), apply: () => any() });
  const fmt = (d, tz, f) => { const x = new Date(d.getTime() + 7 * 3600e3), p = n => String(n).padStart(2, '0'); return f.replace('yyyy', x.getUTCFullYear()).replace('MM', p(x.getUTCMonth() + 1)).replace('dd', p(x.getUTCDate())).replace('HH', p(x.getUTCHours())).replace('mm', p(x.getUTCMinutes())).replace('ss', p(x.getUTCSeconds())); };
  const ctx = { console, Logger: { log() {} },
    Utilities: { formatDate: fmt, computeDigest: (a, s) => [...crypto.createHash('md5').update(String(s)).digest()], DigestAlgorithm: { MD5: 'MD5' }, Charset: { UTF_8: 'u' }, getUuid: () => crypto.randomUUID(), sleep() {} },
    CacheService: { getScriptCache: () => cache, getUserCache: () => cache, getDocumentCache: () => cache }, PropertiesService: { getScriptProperties: () => ps },
    SpreadsheetApp: { openById: () => ss, getActiveSpreadsheet: () => ss, flush() {} }, LockService: { getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {}, hasLock: () => true }) },
    ContentService: { createTextOutput: t => ({ setMimeType() { return this; }, getContent: () => t }), MimeType: { JSON: 'j' } },
    UrlFetchApp: any(), Session: any(), DriveApp: any(), DocumentApp: any(), HtmlService: any(), MailApp: any(), ScriptApp: any() };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: 'gas_v13.js' });
  const run = code => vm.runInContext(code, ctx);
  // Mỗi request Apps Script là 1 lần chạy mới -> xoá các biến nhớ toàn cục trước mỗi lần đo.
  const memos = [...SRC.matchAll(/^var (_+\w*(?:[Mm]emo|MEMO)\w*)\s*=\s*([^;\n]+);/gm)].filter(m => !/ACTIONS/.test(m[1]));
  const reset = () => { memos.forEach(m => run(m[1] + ' = ' + m[2] + ';')); C.read = C.write = 0; C.bySheet = {}; };
  const call = p => { reset(); ctx.__p = { parameter: p }; const text = run('doGetCore_(__p).getContent()'); return { text, read: C.read, by: { ...C.bySheet } }; };
  return { ctx, run, call, reset, C, store, books };
}

const clean = t => JSON.stringify(JSON.parse(t), (k, v) => /^(timing|generatedAt|generatedMs|cached|perf|msDocBase)$/.test(k) ? undefined : v);
const M = { dateFrom: '2026-10-01', dateTo: '2026-10-31' }, WIDE = { dateFrom: '2026-02-01', dateTo: '2026-11-29' };
const CUSTOM = { action: 'salesReportC', periodType: 'custom', customCurFrom: '2026-06-01', customCurTo: '2026-10-31', customPrevFrom: '2026-01-01', customPrevTo: '2026-05-31' };
const CASES = [
  ['A', { action: 'salesReportA', ...M }], ['B', { action: 'salesReportB', ...M }], ['KPI Sale', { action: 'saleKpiReport', ...M }], ['G', { action: 'failedOrderReport', ...M }],
  ['C', CUSTOM], ['L', { action: 'storeCaseReport', ...M }], ['K', { action: 'posMonthK', month: '2026-10' }], ['Pancake KPI', { action: 'kpiReport', from: M.dateFrom, to: M.dateTo }],
  ['Tổng quan', { action: 'orgOverview', from: M.dateFrom, to: M.dateTo, refresh: '1' }], ['Đánh giá team', { action: 'teamAnalysis', from: M.dateFrom, to: M.dateTo, ai: '0' }]
];

const fast = make(), plain = make();
plain.run('_RPT_MEMO_ACTIONS_ = {};');   // bản đối chứng: tắt bộ nhớ tạm
const seenBy = {};
for (const [name, p] of CASES) {
  fast.store.clear(); plain.store.clear();
  const a = plain.call(p), b = fast.call(p);
  seenBy[name] = { off: a.by, on: b.by, text: b.text };
  if (process.argv.includes('--in')) console.log(name, 'đọc', a.read, '->', b.read, JSON.stringify(b.by));
  ok(!JSON.parse(b.text).error && clean(a.text) === clean(b.text), name + ': bật/tắt bộ nhớ tạm ra CÙNG kết quả');
  // storeCaseReport còn đọc thêm Users/Teams qua đường riêng nên cho tối đa 2
  ok((b.by.Users || 0) <= 2 && (b.by.Teams || 0) <= 2, name + ': Users/Teams đọc tối đa 2 lần (thực: ' + (b.by.Users || 0) + '/' + (b.by.Teams || 0) + ')');
  ok((b.by.Settings || 0) <= 3, name + ': Settings đọc tối đa 3 lượt trên dữ liệu giả (thực: ' + (b.by.Settings || 0) + ')');
  ok((b.by['DT TỔNG '] || 0) <= 10, name + ': DT TỔNG đọc tối đa 10 lượt (thực: ' + (b.by['DT TỔNG '] || 0) + ')');
  ok(fast.run('_RPT_MEMO_ === null'), name + ': xong request thì bộ nhớ tạm đã tắt');
}

// KPI Pancake / Tổng quan: bảng khớp Page đọc 1 lần, DT TỔNG của KPI Pancake đọc 1 lần
for (const name of ['C', 'KPI Sale', 'Pancake KPI', 'Tổng quan', 'Đánh giá team']) {
  const n = seenBy[name].on.PancakePageMap || 0;
  ok(n <= 1, name + ': PancakePageMap đọc tối đa 1 lần (' + (seenBy[name].off.PancakePageMap || 0) + ' -> ' + n + ')');
}
ok(seenBy['Tổng quan'].off.PancakePageMap > 1 && seenBy['Tổng quan'].on.PancakePageMap === 1, 'dữ liệu thử đủ để bắt lỗi đọc lặp PancakePageMap');
ok(seenBy['Pancake KPI'].on['DT TỔNG '] === 1 && seenBy['Pancake KPI'].off['DT TỔNG '] > 1, 'KPI Pancake: DT TỔNG đọc 1 lần (' + seenBy['Pancake KPI'].off['DT TỔNG '] + ' -> ' + seenBy['Pancake KPI'].on['DT TỔNG '] + ')');
// Đo thời gian từng đoạn KPI Pancake
const kp = JSON.parse(seenBy['Pancake KPI'].text), SEG = ['docDonDtTong', 'vongLapDon', 'ngayCoPancake', 'bcTuongTac', 'bcSdt', 'bcTag', 'ghepPageSale', 'danhDauPhongKD', 'nhomVaMkt', 'soatNguonDuLieu'];
ok(kp.byPage.length === 4 && kp.totalTongTT > 0 && kp.totalDonHang > 0, 'KPI Pancake: dữ liệu thử có tương tác và có đơn');
ok(Object.keys(kp.perf).sort().join() === SEG.concat(['tong', 'soDonDtTong', 'soDonTrongKy']).sort().join(), 'KPI Pancake: perf đủ các đoạn');
const sum = SEG.reduce((t, k) => t + kp.perf[k], 0);
ok(SEG.every(k => kp.perf[k] >= 0) && sum <= kp.perf.tong && kp.perf.soDonTrongKy === kp.ordersDetail.length && kp.perf.soDonDtTong === 3000, 'KPI Pancake: ms từng đoạn cộng lại không quá tổng, số đơn đúng');
// Từng mốc đo đúng đoạn của nó: làm chậm 1 hàm thì ms phải rơi vào đúng đoạn đó
for (const [fn, seg] of [['readAllOrders_', 'docDonDtTong'], ['buildPancakeSdtReport_', 'bcSdt'], ['_srKdMark_', 'danhDauPhongKD'], ['_pkSheetDateSpan_', 'soatNguonDuLieu']]) {
  fast.store.clear();
  fast.run('var __slow = ' + fn + '; ' + fn + ' = function () { var t = Date.now(); while (Date.now() - t < 120) {} return __slow.apply(this, arguments); };');
  const pf = JSON.parse(fast.call({ action: 'kpiReport', from: M.dateFrom, to: M.dateTo }).text).perf;
  fast.run(fn + ' = __slow;');
  ok(pf[seg] >= 110, 'perf: chậm ở ' + fn + ' thì hiện ở đoạn ' + seg + ' (' + pf[seg] + ' ms)');
}
// Hàm chạy tay: đúng 1 dòng log, đo theo đường web (có nhớ tạm), chạy xong tắt bộ nhớ
fast.store.clear(); fast.reset();
const logs = []; const oldLog = fast.ctx.Logger; fast.ctx.Logger = { log: m => logs.push(String(m)) };
fast.run("var __ymd = _vnYmd_; _vnYmd_ = function () { return '2026-10-31'; }; xemThoiGianKpiPancake(); _vnYmd_ = __ymd;");
fast.ctx.Logger = oldLog;
const line = logs.filter(l => l.startsWith('kpiPancake '));
ok(line.length === 1 && line[0].includes('2026-10-01..2026-10-31') && line[0].includes('"docDonDtTong"'), 'xemThoiGianKpiPancake ghi 1 dòng log có ms từng đoạn');
ok(fast.C.bySheet['DT TỔNG '] === 1 && fast.C.bySheet.PancakePageMap === 1 && fast.run('_RPT_MEMO_ === null'), 'xemThoiGianKpiPancake đo đúng đường web (đọc 1 lần) và tắt bộ nhớ tạm');

// Báo cáo lớn (> 100KB) vẫn lưu tạm được: lần 2 trả bản đã lưu, KHÔNG tính lại
for (const [name, builder, p] of [['A', 'buildSalesReportA_', { action: 'salesReportA', ...WIDE }], ['C', 'buildSalesReportC_', CUSTOM], ['G', 'buildFailedOrderReport_', { action: 'failedOrderReport', ...WIDE }]]) {
  fast.store.clear();
  fast.run('var __n = 0, __real = ' + builder + '; ' + builder + ' = function () { __n++; return __real.apply(this, arguments); };');
  const one = fast.call(p), two = fast.call(p);
  if (name !== 'G') ok(one.text.length > 100000, name + ': dữ liệu thử đủ lớn (' + one.text.length + ' ký tự > 100KB)');
  ok(one.text === two.text && fast.run('__n') === 1, name + ': xem lại lấy bản đã lưu, không tính lại (tính ' + fast.run('__n') + ' lần)');
  fast.run(builder + ' = __real;');
}

// Ghép Base rồi tỷ lệ chốt (readDTTong_(true)) trong cùng request: DÙNG CHUNG 1 lần đọc khối DT TỔNG, kết quả không đổi
const dtReads = (memoOn, reverse) => {
  fast.store.clear(); fast.reset();
  const g_ = "var a = _readBaseRowsByCounterCodes_({ '1T1/2026': true }, true); ", t_ = 'var b = readDTTong_(true); ';
  const body = (reverse ? t_ + g_ : g_ + t_) + 'return JSON.stringify([a, b]);';
  fast.run("_detectBaseCounterCol_(getDTSS_().getSheetByName(DT_TONG_SHEET), getDTSS_().getSheetByName(DT_TONG_SHEET).getLastRow())");   // do cột mã 1 lần (được cache 6 giờ)
  fast.reset();
  const out = fast.run(memoOn ? '_rptMemoRun_(function () { ' + body + ' })' : '(function () { ' + body + ' })()');
  return { out, n: fast.C.bySheet['DT TỔNG '] || 0 };
};
const off = dtReads(false), on = dtReads(true), rev = dtReads(true, true);
ok(rev.out === off.out && rev.n === 1, 'thứ tự ngược (tỷ lệ chốt trước, ghép sau): cùng kết quả, vẫn đọc 1 lần (' + rev.n + ')');
fast.ctx.__sh = { getLastColumn: () => 30, getRange: (r, c, nr, nc) => ({ getValues: () => Array.from({ length: nr }, () => Array(nc).fill(1)) }) };
ok(fast.run('_rptMemoRun_(function () { _dtBlock_(__sh, 2, 20); return _dtBlock_(__sh, 2, 25)[0].length; })') === 25, 'cần rộng hơn khối đã nhớ thì đọc lại, không trả khối hẹp');
ok(off.out === on.out && JSON.parse(on.out)[1].some(r => r.maBoDem), 'ghép Base + tỷ lệ chốt: dùng chung khối đọc ra CÙNG kết quả (có mã bộ đếm)');
ok(off.n === 3 && on.n === 1, 'DT TỔNG chỉ đọc 1 lần khi dùng chung (ngoài báo cáo ' + off.n + ', trong báo cáo ' + on.n + ')');

// Ghi Settings giữa chừng -> đọc sau phải thấy giá trị mới
fast.reset();
const seen = fast.run("_rptMemoRun_(function () { var a = getSetting_('k1'); setSetting_('k1', 'moi'); var b = getSetting_('k1'); var c0 = getSetting_('khoaMoi'); setSetting_('khoaMoi', 'x'); return [a, b, c0, getSetting_('khoaMoi')].join('|'); })");
ok(seen === 'v|moi||x', 'setSetting_ xoá bộ nhớ tạm, kể cả khoá mới thêm (' + seen + ')');
// Lỗi giữa chừng vẫn tắt bộ nhớ; ngoài báo cáo thì luôn đọc mới
ok(fast.run("(function () { try { _rptMemoRun_(function () { getSetting_('k2'); throw new Error('x'); }); } catch (e) {} return _RPT_MEMO_ === null; })()"), 'lỗi giữa chừng vẫn tắt bộ nhớ tạm');
fast.reset(); fast.run("getSetting_('k2'); getSetting_('k2')");
ok(fast.C.bySheet.Settings === 4, 'ngoài báo cáo: mỗi lần getSetting_ đều đọc lại sheet như cũ (' + fast.C.bySheet.Settings + ')');
// Đối tượng trả về từ readUsers_ không dùng chung giữa 2 lần gọi
ok(fast.run("_rptMemoRun_(function () { var s = getCrmSS_().getSheetByName(SH_USER), a = readUsers_(s); a[0].role = 'hong'; a[0].names.push('z'); var b = readUsers_(s); return b[0].role === 'admin' && b[0].names.length === 1; })"), 'sửa kết quả readUsers_ không làm hỏng lần đọc sau');
// Action không phải báo cáo / có ghi dữ liệu không được bật bộ nhớ tạm
ok(fast.run("['saveSingle','setSetting','users','lookup','customers','getSetting'].every(function (a) { return !_RPT_MEMO_ACTIONS_[a]; })"), 'chỉ action báo cáo mới bật bộ nhớ tạm');
// Thưởng đội Sale (đi đường riêng, không qua doGetCore_): đọc mỗi sheet cấu hình 1 lần / lượt xem, tiền thưởng không đổi
const TB = "{ month: '2026-10', nocache: '1' }", ACC = "{ ok: true, admin: true, seeAll: true, u: { username: 'a', name: 'a', names: [], role: 'admin' } }";
const tbRun = code => { fast.store.clear(); fast.reset(); const text = fast.run(code); return { text, read: fast.C.read, by: { ...fast.C.bySheet } }; };
fast.run('var __tbAcc = _tbAccess_; _tbAccess_ = function () { return ' + ACC + '; };');
const tbOff = tbRun('jsonOut_(teamBonusReport_(' + TB + ', ' + ACC + ')).getContent()');
const tbOn = tbRun("teamBonusDoGet_('teamBonusReport', " + TB + ").getContent()");
if (process.argv.includes('--in')) console.log('Thưởng đội đọc', tbOff.read, '->', tbOn.read, JSON.stringify(tbOn.by));
const tbJ = JSON.parse(tbOn.text);
ok(tbJ.ok && tbJ.weekly.length >= 4 && tbJ.monthly.rows.length > 0 && tbJ.daily.length === 31 && tbJ.rewards.length > 0, 'Thưởng đội: dữ liệu thử có tỷ lệ chốt tháng, tuần và có người được thưởng');
ok(clean(tbOff.text) === clean(tbOn.text), 'Thưởng đội: bật/tắt bộ nhớ tạm ra CÙNG kết quả');
for (const [sh, max] of [['Settings', 3], ['Users', 2], ['PancakePageMap', 1], ['SaleDirectory', 1], ['PancakeNameMap', 1]]) {
  ok((tbOn.by[sh] || 0) <= max, 'Thưởng đội: ' + sh + ' đọc tối đa ' + max + ' lần (' + (tbOff.by[sh] || 0) + ' -> ' + (tbOn.by[sh] || 0) + ')');
}
ok(tbOff.by.Settings > 3 && tbOff.by.PancakePageMap > 1, 'Thưởng đội: dữ liệu thử đủ để bắt lỗi đọc lặp');
ok(fast.run('_RPT_MEMO_ === null'), 'Thưởng đội: xong request thì bộ nhớ tạm đã tắt');
ok(fast.run("var __seen = 'x'; var __sg = teamPenaltySuggest_; teamPenaltySuggest_ = function () { __seen = _RPT_MEMO_ === null; return { ok: true }; }; teamBonusDoGet_('teamPenaltySuggest', {}); teamPenaltySuggest_ = __sg; __seen") === true, 'Gợi ý phạt giữ như cũ (không bật bộ nhớ tạm)');
fast.run('_tbAccess_ = function () { return { ok: false, code: "AUTH" }; };');
ok(JSON.parse(tbRun("teamBonusDoGet_('teamBonusReport', {}).getContent()").text).code === 'AUTH' && fast.run('_RPT_MEMO_ === null'), 'Thưởng đội: chưa đăng nhập vẫn bị chặn như cũ');
// Mỗi bước chậm hơn 5 giây (như máy thật): trong 1 lượt xem, PancakeStats vẫn chỉ đọc 1 lần
fast.run('_tbAccess_ = function () { return ' + ACC + '; };');
const slowClock = on => fast.run(on ? 'var __dn = Date.now, __off = 0; Date.now = function () { return __dn() + (__off += 6000); };' : 'Date.now = __dn;');
slowClock(true);
const slowOff = tbRun('jsonOut_(teamBonusReport_(' + TB + ', ' + ACC + ')).getContent()');
const slowOn = tbRun("teamBonusDoGet_('teamBonusReport', " + TB + ").getContent()");
const slowKpi = (fast.store.clear(), fast.call({ action: 'saleKpiReport', ...M }));
slowClock(false);
ok(slowOff.by.PancakeStats > 1 && slowOn.by.PancakeStats === 1, 'Thưởng đội (mỗi bước > 5 giây): PancakeStats đọc 1 lần (' + slowOff.by.PancakeStats + ' -> ' + slowOn.by.PancakeStats + ')');
ok((slowKpi.by.PancakeStats || 0) <= 1, 'KPI Sale (mỗi bước > 5 giây): PancakeStats đọc tối đa 1 lần (' + (slowKpi.by.PancakeStats || 0) + ')');
ok(clean(slowOn.text) === clean(tbOn.text), 'Thưởng đội: máy chậm vẫn ra cùng kết quả');
// Request sau phải đọc lại (không giữ số cũ sang lượt khác)
fast.store.clear(); fast.reset();
fast.run("_rptMemoRun_(function () { _pkStatsRowsMemo_(); }); _pkStatsRowsMemoCache_ = null; _rptMemoRun_(function () { _pkStatsRowsMemo_(); _pkStatsRowsMemoCache_ = null; _pkStatsRowsMemo_(); })");
ok(fast.C.bySheet.PancakeStats === 2, 'PancakeStats: mỗi request đọc mới 1 lần (' + fast.C.bySheet.PancakeStats + ' lần cho 2 request)');
fast.run('_tbAccess_ = __tbAcc;');
// Hàm đo chạy tay phải đo giống đường web (có bộ nhớ tạm), nếu không số đo cao hơn màn thật
for (const [fn, tag, max] of [['xemThoiGianTeamBonus', 'teamBonus ', { Settings: 3, Users: 2, PancakePageMap: 1 }], ['xemThoiGianKpiSale', 'saleKpiReport ', { Settings: 3, Users: 2, PancakePageMap: 1 }]]) {
  fast.store.clear(); fast.reset();
  const lg = []; const old_ = fast.ctx.Logger; fast.ctx.Logger = { log: m => lg.push(String(m)) };
  fast.run("var __ymd = _vnYmd_; _vnYmd_ = function (d) { var s = __ymd.apply(this, arguments); return arguments.length && Math.abs(arguments[0] - Date.now()) < 60000 ? '2026-10-31' : s; }; " + fn + '(); _vnYmd_ = __ymd;');
  fast.ctx.Logger = old_;
  ok(lg.filter(l => l.startsWith(tag)).length === 1, fn + ' ghi 1 dòng log');
  ok(Object.keys(max).every(k => (fast.C.bySheet[k] || 0) <= max[k]) && fast.run('_RPT_MEMO_ === null'), fn + ': đo giống đường web ' + JSON.stringify(fast.C.bySheet));
}
console.log('ALL REPORT-SPEED TESTS PASSED');
