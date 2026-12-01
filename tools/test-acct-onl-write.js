#!/usr/bin/env node
// Test ghi don Pos gop nhieu don Base vao tab "onl T<thang>" (ghiDonChiaOnlKeToan_ / _acctOnlPlan_) — chay ham GAS THAT, file Google + Bao cao B gia lap.
// 3 mutation (bo chong trung, bo loc dieuChinh, bo loc >=2 don Base) — test PHAI do khi source bi pha.   Chay: node tools/test-acct-onl-write.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC0 = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
const HDR = ['STT', 'Kênh bán', 'Sale bán', 'Giá trị cọc đơn hàng (số tiền ck)', 'Tổng giá trị đơn hàng (ko ship)', 'SDT', 'Mã bộ đếm', 'Tỷ lệ', '', ''];
function makeSheet(name, data, total) {
  const vals = []; for (let r = 0; r < total; r++) vals.push(new Array(10).fill(''));
  HDR.forEach((h, i) => vals[0][i] = h);
  data.forEach((d, i) => d.forEach((v, c) => vals[1 + i][c] = v));
  const notes = [], fmts = [];
  return { vals, notes, fmts, getName: () => name, getLastRow: () => total, getDataRange: () => ({ getValues: () => vals.map(r => r.slice()) }),
    getRange: (r, c, nr, nc) => ({ setValues: a => { for (let i = 0; i < a.length; i++) for (let j = 0; j < a[i].length; j++) vals[r - 1 + i][c - 1 + j] = a[i][j]; },
      setNumberFormat: f => fmts.push(f), setNote: x => notes.push({ r, c, x }), copyTo() {} }) };
}
const mk = (ma, kenh, sale, gt, tinh = true) => ({ ma, kenh, saleBan: sale, giaTri: gt, tinh });
const ORD = (over) => Object.assign({ ngayTaoDon: '05/11/2026', soDienThoai: '0912345678', dieuChinh: 'base',   // KHONG co ghepCodes: dung nhu du lieu that cua buildSalesReportB_
 
  ghepBase: [mk('453T11', 'Page HT3', 'phuonglinhtran1995, Thuydinh1995', 6383000), mk('579T11/2026', 'Fb Phạm Thu Hiền', 'minhanh99', 95000)] }, over || {});
function scenario(transform, orders) {
  const SRC = transform ? transform(SRC0) : SRC0;
  const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
  const svc = () => new Proxy(function () {}, handler);
  const onl = makeSheet('onl T11', [[1, 'Tiktok', 'thanhtam86', 27380000, '', '', 'NG91T11 + NG134T11/2026', '', '', '']], 100);
  const quay = makeSheet('QUẦY T11', [], 100);
  const ctx = { SpreadsheetApp: { openById: () => ({ getSheets: () => [onl, quay] }), CopyPasteType: { PASTE_FORMAT: 'F' } }, CacheService: { getScriptCache: () => ({ get: () => null, put() {}, removeAll() {} }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) }, Utilities: { formatDate: () => '01/12/2026 12:00' },
    PropertiesService: svc(), UrlFetchApp: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), Logger: { log() {} } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: 'gas_v13.js' });
  ctx.buildSalesReportB_ = (f) => { ctx.lastFilters = f; return { ok: true, orders }; };
  return { ctx, onl };
}
function run(transform, orders, dry) { const s = scenario(transform, orders); return Object.assign(s, { r: s.ctx.ghiDonChiaOnlKeToan_({ dryRun: dry, dateFrom: '2026-11-01', dateTo: '2026-12-01' }) }); }

let s = run(null, [ORD()], true);
ok(s.ctx.lastFilters && s.ctx.lastFilters.withBaseProduct === true, 'goi Bao cao B voi withBaseProduct=true (de co cot Kenh cua don Base)');
ok(s.r.ok && s.r.items.length === 1 && s.r.items[0].rows.length === 2, 'dry-run: 1 don Pos gop 2 Base -> 2 dong');
ok(s.onl.vals[2][1] === '', 'dry-run KHONG ghi gi vao tab');
s = run(null, [ORD()], false);
const v = s.onl.vals;
ok(s.r.written === 1 && v[2][1] === 'Page HT3' && v[2][2] === 'phuonglinhtran1995, Thuydinh1995' && v[2][3] === 6383000 && v[2][6] === '453T11 + 579T11/2026', 'ghi dong 1: kenh | sale | gia tri coc | chuoi ma');
ok(v[3][1] === 'Fb Phạm Thu Hiền' && v[3][2] === 'minhanh99' && v[3][3] === 95000 && v[3][6] === '453T11 + 579T11/2026', 'ghi dong 2 cung chuoi ma');
ok(v[2][0] === 2 && v[3][0] === 3, 'STT noi tiep sau dong cuoi that (1)');
ok(s.onl.notes.length === 1 && /update đơn chia tỷ lệ là được nhé!/.test(s.onl.notes[0].x), 'ghi chu co dinh (tab khong co cot Note -> o Ma bo dem)');
const s2 = run(null, [ORD({ ghepBase: [mk('NG91T11', 'Page HT3', 'a', 5000), mk('NG134T11/2026', 'x', 'b', 90)] })], true);
ok(s2.r.items.length === 0 && /đã có/.test(s2.r.skipped[0].why), 'ma da co trong tab onl -> bo qua (khong ghi trung)');
ok(run(null, [ORD({ dieuChinh: 'acct' })], true).r.items.length === 0, 'don da theo dong ke toan (acct) -> khong ghi');
ok(run(null, [ORD({ ghepBase: [mk('453T11', 'Page HT3', 'a', 5000)] })], true).r.items.length === 0, 'chi 1 don Base -> khong phai ca chia gop');
ok(run(null, [ORD({ ghepBase: [mk('453T11', 'Page HT3', 'a', 5000), mk('579T11/2026', 'x', 'b', 90, false)] })], true).r.items.length === 0, 'don Base thu 2 bi loai (tinh=false) -> con 1 -> khong ghi');
ok(run(null, [ORD({ maBoDem: 'NG91T11' })], true).r.items.length === 0, 'cot R Pos (maBoDem) da co o tab -> bo qua');
const s5 = run(null, [ORD({ ghepBase: [mk('', 'Page HT3', 'a', 5000), mk('', 'x', 'b', 90)], maBoDem: 'M49380' })], true);
ok(s5.r.items.length === 1 && s5.r.items[0].codeText === 'M49380', 'Base khong co ma -> dung ma cot R Pos (M49380), khong con bao thieu ma');
const s3 = run(null, [ORD({ ghepBase: [mk('453T11', 'Page HT3', 'a', 5000), mk('579T11/2026', 'x', '', 90)] })], true);
ok(s3.r.items.length === 0 && /chưa có Sale/.test(s3.r.skipped[0].why), 'thieu Sale -> bo qua ca don, noi ly do');
const s4 = run(null, [ORD({ ngayTaoDon: '05/12/2026' })], true);
ok(s4.r.items.length === 0 && /onl T12/.test(s4.r.skipped[0].why), 'thang 12 chua co tab onl T12 -> bo qua, khong tu tao');
const again = scenario(null, [ORD()]); again.ctx.ghiDonChiaOnlKeToan_({ dryRun: false, dateFrom: '2026-11-01', dateTo: '2026-12-01' });
const r2 = again.ctx.ghiDonChiaOnlKeToan_({ dryRun: false, dateFrom: '2026-11-01', dateTo: '2026-12-01' });
ok(r2.written === 0 && again.onl.vals[4][1] === '', 'chay lai lan 2 khong ghi trung');

ok(run(src => { const o = src.replace('fB.withBaseProduct = true;', ''); if (o === src) throw new Error('mutation khong khop'); return o; }, [ORD()], true).ctx.lastFilters.withBaseProduct !== true, 'MUTATION bo withBaseProduct -> bi bat');
const mut = (name, f, t) => { const rr = run(src => { const o = f(src); if (o === src) throw new Error('mutation khong khop: ' + name); return o; }, t, true); return rr.r; };
ok(mut('bo chong trung', x => x.replace('if (dup.length) return skip(', 'if (false) return skip('), [ORD({ ghepBase: [mk('NG91T11', 'Page HT3', 'a', 5000), mk('NG134T11/2026', 'x', 'b', 90)] })]).items.length === 1, 'MUTATION bo chong trung -> test tren se do');
ok(mut('bo loc dieuChinh', x => x.replace("if (o.dieuChinh !== 'base') return;", ''), [ORD({ dieuChinh: 'acct' })]).items.length === 1, 'MUTATION bo loc dieuChinh -> bi bat');
ok(mut('bo loc >=2', x => x.replace('if (live.length < 2) return;', ''), [ORD({ ghepBase: [mk('453T11', 'Page HT3', 'a', 5000)] })]).items.length === 1, 'MUTATION bo loc >=2 Base -> bi bat');
process.exit(fails ? 1 : 0);
