#!/usr/bin/env node
// Test Node (sheet / Drive gia) cho LAY TON KHO TU LINK DRIVE (gas_v13.js, khoi 24_TonKho): doc .xlsx, o "Cuoi ky" trong = 0, chot an toan, quyen,
// tu cap nhat (chi ghi khi file doi). Chay: node tools/test-tonkho-link.js -> "ALL TONKHO LINK TESTS PASSED". Khong goi mang that.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const code = src.slice(src.indexOf('var SH_KHO ='));
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const J = x => JSON.stringify(x);

const sheets = {};
function mkSheet(headers) {
  const rows = [headers.slice()];
  return { rows, getLastRow: () => rows.length,
    getRange: (r, c, nr, nc) => ({
      getValues: () => { const out = []; for (let i = 0; i < nr; i++) { const row = rows[r - 1 + i] || []; const y = []; for (let j = 0; j < nc; j++) y.push(row[c - 1 + j] === undefined ? '' : row[c - 1 + j]); out.push(y); } return out; },
      setValues: v => { for (let i = 0; i < v.length; i++) { while (rows.length < r + i) rows.push([]); const row = rows[r - 1 + i] || (rows[r - 1 + i] = []); for (let j = 0; j < v[i].length; j++) row[c - 1 + j] = v[i][j]; } } }),
    deleteRow: r => { rows.splice(r - 1, 1); } };
}
const users = { admintok: { username: 'Admin1', role: 'admin', active: true }, l1tok: { username: 'leader1', role: 'cs', active: true }, s1tok: { username: 'staff1', role: 'cs', active: true } };

// ---- .xlsx gia: moi "file" la { 'xl/..': xml } ----
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function xlsx(rows) {
  const shared = [];
  const body = rows.map((r, i) => '<row r="' + (i + 1) + '">' + r.map((v, j) => {
    const ref = String.fromCharCode(65 + j) + (i + 1);
    if (v === '' || v == null) return '<c r="' + ref + '" s="2"/>';
    if (typeof v === 'number') return '<c r="' + ref + '"><v>' + v + '</v></c>';
    shared.push('<si><t xml:space="preserve">' + esc(v) + '</t></si>'); return '<c r="' + ref + '" t="s"><v>' + (shared.length - 1) + '</v></c>';
  }).join('') + '</row>').join('');
  return { 'xl/workbook.xml': '<workbook><sheets><sheet name="TH" sheetId="1" r:id="rId3"/></sheets></workbook>',
    'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId3" Type="x" Target="worksheets/sheet7.xml"/></Relationships>',
    'xl/sharedStrings.xml': '<sst>' + shared.join('') + '</sst>', 'xl/worksheets/sheet7.xml': '<worksheet><sheetData>' + body + '</sheetData></worksheet>' };
}
const report = (kho, data) => xlsx([['TỔNG HỢP TỒN KHO'], ['Kho: ' + kho], [], ['Tên kho', 'Mã hàng', 'Tên hàng', 'Cuối kỳ'], []].concat(data.map(d => [kho, d[0], d[1], d[2]])));

const FILE_ID = '141tAAAAAAAAAAAAAAAAAAAAAAAAAAA_7', OTHER_ID = '999zBBBBBBBBBBBBBBBBBBBBBBBBBBB_1';
const drive = {};   // id -> { files, mime, bytes, hidden }
let fetched = [], triggers = [], triggerFail = false;
const blobOf = d => ({ files: d.files, getBytes: () => d.bytes || [80, 75, 3, 4, 0], setContentType() { return this; } });
const ctx = { jsonOut_: x => x,
  getSheet_: (name, headers) => sheets[name] || (sheets[name] = mkSheet(headers)),
  _sessUser_: tok => users[tok] || null, readUsers_: () => Object.values(users),
  getCrmSS_: () => ({ getSheetByName: () => ({}) }), SH_USER: 'Users',
  LockService: { getScriptLock: () => ({ waitLock: () => {}, releaseLock: () => {} }) },
  Utilities: { getUuid: (() => { let n = 0; return () => String(++n).padStart(8, '0') + 'ab-0000'; })(),
    unzip: b => Object.keys(b.files).map(n => ({ getName: () => n, getDataAsString: () => b.files[n] })) },
  DriveApp: { getFileById: id => { const d = drive[id]; if (!d || d.hidden) throw new Error('no access'); return { getMimeType: () => d.mime || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', getBlob: () => blobOf(d) }; } },
  SpreadsheetApp: { openById: id => ({ getSheets: () => [{ getDataRange: () => ({ getValues: () => drive[id].values }) }] }) },
  UrlFetchApp: { fetch: u => { fetched.push(u); const d = drive[u.split('id=')[1]]; return { getResponseCode: () => d ? 200 : 404, getBlob: () => blobOf(d) }; } },
  ScriptApp: { getProjectTriggers: () => triggers.slice(), deleteTrigger: t => { triggers = triggers.filter(x => x !== t); },
    newTrigger: fn => ({ timeBased: () => ({ everyHours: () => ({ create: () => { if (triggerFail) throw new Error('khong du quyen'); triggers.push({ getHandlerFunction: () => fn }); } }) }) }) } };
vm.createContext(ctx); vm.runInContext(code, ctx);
const run = (fn, ...a) => { ctx.__a = a; return vm.runInContext(fn + '(...__a)', ctx); };
const plain = x => JSON.parse(J(x));

// ===== nhan link =====
const ID = s => run('_tkLinkId_', s);
ok(ID('https://docs.google.com/spreadsheets/d/' + FILE_ID + '/edit?usp=drivesdk&ouid=1&rtpof=true&sd=true') === FILE_ID, 'link sheet');
ok(ID('https://drive.google.com/file/d/' + FILE_ID + '/view') === FILE_ID && ID('https://drive.google.com/open?id=' + FILE_ID) === FILE_ID && ID('  ' + FILE_ID + ' ') === FILE_ID, 'link drive / open?id / id tran');
ok(ID('https://evil.example/d/' + FILE_ID) === '' && ID('abc') === '' && ID('') === '', 'link la bi tu choi');

// ===== doc XML =====
const raw = { 'xl/workbook.xml': '<x:workbook><x:sheets><x:sheet name="A" sheetId="2" r:id="rId9"/></x:sheets></x:workbook>',
  'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Target="/xl/worksheets/data.xml" Id="rId9"/></Relationships>',
  'xl/sharedStrings.xml': '<x:sst><x:si><x:r><x:t>Mã </x:t></x:r><x:r><x:t>hàng</x:t></x:r><x:rPh><x:t>bo</x:t></x:rPh></x:si><x:si><x:t/></x:si><x:si><x:t>A&amp;B &#233;&#x41;</x:t></x:si></x:sst>',
  'xl/worksheets/data.xml': '<x:worksheet><x:sheetData><x:row r="2"><x:c r="B2" t="s"><x:v>0</x:v></x:c><x:c r="C2" t="s"><x:v>2</x:v></x:c><x:c r="D2" s="1"/><x:c r="E2" t="inlineStr"><x:is><x:t>in</x:t></x:is></x:c><x:c r="F2" t="str"><x:f>A1</x:f><x:v>kq</x:v></x:c><x:c r="G2"><x:f>SUM(A1)</x:f></x:c><x:c r="H2"><x:f>1+1</x:f><x:v>2</x:v></x:c><x:c r="AA2"><x:v>1.5E3</x:v></x:c></x:row><x:row r="4"/></x:sheetData><x:rowBreaks/></x:worksheet>' };
const rr = plain(run('_tkXlsxRows_', raw));
ok(J(rr[0]) === '[]' && J(rr[1].slice(0, 8)) === J(['', 'Mã hàng', 'A&B éA', '', 'in', 'kq', '#CHUA_TINH', 2]) && rr[1][26] === 1500 && rr[1].length === 27, 'doc o: ' + J(rr));

// ===== doc bang ton: trong = 0 =====
const parse = f => plain(run('_tkLinkParse_', run('_tkXlsxRows_', f)));
let p = parse(report('KHO SẢN XUẤT', [['A1', 'Hang 1', 5], ['A2', 'Hang 2', ''], ['A3', 'Hang 3', '1.000'], ['Tổng cộng', '', 1005], ['', 'khong ma', 3]]));
ok(J(p.items.map(x => [x.maHang, x.ton])) === J([['A1', 5], ['A2', 0], ['A3', '1.000']]) && p.blank === 1 && J(p.khos) === J(['KHO SẢN XUẤT']), 'parse: ' + J(p));
ok(parse(xlsx([['abc', 'def']])).error, 'khong co tieu de -> loi');
const guard = (pp, name, ex) => run('_tkLinkGuard_', pp, { name: name }, ex || []);
ok(guard(p, 'Kho Sản Xuất') === '' && /khác kho/.test(guard(p, 'KHO QUẦY')), 'ten kho');
ok(/quá nửa/.test(guard(parse(report('K', [['A', 'a', ''], ['B', 'b', ''], ['C', 'c', 1]])), 'K')), 'qua nua trong');
ok(/không có dòng hàng/.test(guard(parse(report('K', [])), 'K')), 'file rong');
const many = Array.from({ length: 20 }, (_, i) => ({ maHang: 'M' + i, ton: 1 }));
ok(/chỉ có 0\/20/.test(guard(p, 'KHO SẢN XUẤT', many)), 'file thieu qua nua mat hang dang co');

// ===== luong day du =====
const K = run('khoSave_', { token: 'admintok', kho: { name: 'KHO SẢN XUẤT', leaders: ['leader1'], staff: ['staff1'] } }).kho.id;
sheets.KhoCauHinh = mkSheet(['key', 'value']); sheets.KhoCauHinh.rows.push(['truDonMode', 'off']);
drive[FILE_ID] = { files: report('KHO SẢN XUẤT', [['A1', 'Hang 1', 5], ['A2', 'Hang 2', ''], ['A3', 'Hang 3', 9]]) };
drive[OTHER_ID] = { files: report('KHO SẢN XUẤT', [['Z1', 'Z', 1]]) };
const LINK = 'https://docs.google.com/spreadsheets/d/' + FILE_ID + '/edit?rtpof=true';
const L = (tok, o) => plain(run('tonKhoLink_', Object.assign({ token: tok, khoId: K }, o)));
const ton = code => { const it = plain(run('readTonKho_', K)).find(x => x.maHang === code); return it ? it.ton : null; };

ok(L('s1tok', { op: 'info' }).code === 'FORBIDDEN' && L('', { op: 'info' }).code === 'AUTH', 'staff / khong token bi chan');
ok(/chưa có link/.test(L('l1tok', { op: 'sync' }).error), 'leader: chua co link');
ok(L('l1tok', { op: 'sync', link: LINK }).code === 'FORBIDDEN' && L('l1tok', { op: 'preview', link: LINK }).code === 'FORBIDDEN', 'leader khong tu gan link');
ok(/không đúng/.test(L('admintok', { op: 'preview', link: 'https://x.y/z' }).error), 'link sai');
let r = L('admintok', { op: 'preview', link: LINK });
ok(r.ok && r.blocked === '' && r.preview.created === 3 && r.preview.blank === 1 && ton('A1') === null, 'xem truoc khong ghi: ' + J(r));
r = L('admintok', { op: 'sync', link: LINK, auto: true });
ok(r.ok && r.result.created === 3 && r.result.blank === 1 && r.info.auto && r.info.link === LINK && r.info.by === 'Admin1' && !r.warning, 'lay lan dau: ' + J(r));
ok(ton('A1') === 5 && ton('A2') === 0 && ton('A3') === 9 && triggers.length === 1 && triggers[0].getHandlerFunction() === 'tonKhoLinkTick', 'so ton + trigger');
ok(typeof ctx.tonKhoLinkTick === 'function' && sheets.KhoCauHinh.rows.some(x => x[0] === 'truDonMode' && x[1] === 'off'), 'giu khoa cau hinh khac');

// CRM tru ton, file khong doi -> tick KHONG ghi de
run('tonKhoAdjust_', { token: 'admintok', khoId: K, maHang: 'A1', delta: -2, lyDo: 'ban' });
const logN = () => sheets.TonKhoLog.rows.length;
let n = logN(); run('tonKhoLinkTick');
ok(ton('A1') === 3 && logN() === n, 'file khong doi: giu so CRM');
// file doi -> tick ghi
drive[FILE_ID].files = report('KHO SẢN XUẤT', [['A1', 'Hang 1', 20], ['A2', 'Hang 2', 4], ['A3', 'Hang 3', '']]);
run('tonKhoLinkTick');
ok(ton('A1') === 20 && ton('A2') === 4 && ton('A3') === 0 && sheets.TonKhoLog.rows.slice(n).every(x => x[5] === 'he-thong' && x[10] === 'Lấy từ link Drive') && logN() === n + 3, 'file doi: cap nhat: ' + J(sheets.TonKhoLog.rows.slice(n)));
r = L('l1tok', { op: 'info' }); ok(r.info.by === 'he-thong' && r.info.result.toZero === 1 && !r.info.error, 'info sau tick: ' + J(r));
// file hong -> khong doi so, ghi loi
drive[FILE_ID].files = report('KHO SẢN XUẤT', [['A1', 'Hang 1', ''], ['A2', 'Hang 2', ''], ['A3', 'Hang 3', '']]);
run('tonKhoLinkTick'); r = L('l1tok', { op: 'info' });
ok(ton('A1') === 20 && /quá nửa/.test(r.info.error) && r.info.by === 'he-thong', 'file trong: khong ghi');
ok(/quá nửa/.test(L('l1tok', { op: 'sync' }).error) && ton('A1') === 20, 'lay tay cung bi chan');
// sua lai dung nhu truoc -> xoa loi, khong ghi
drive[FILE_ID].files = report('KHO SẢN XUẤT', [['A1', 'Hang 1', 20], ['A2', 'Hang 2', 4], ['A3', 'Hang 3', '']]);
n = logN(); run('tonKhoLinkTick'); ok(!L('l1tok', { op: 'info' }).info.error && logN() === n, 'het loi');
// leader lay tay theo link da luu (ghi lai so theo file), khong doi duoc auto / link
run('tonKhoAdjust_', { token: 'admintok', khoId: K, maHang: 'A1', delta: -5, lyDo: 'ban' });
r = L('l1tok', { op: 'sync', auto: false, link: 'https://drive.google.com/open?id=' + FILE_ID });
ok(r.ok && ton('A1') === 20 && r.info.auto === true && r.info.link === LINK && r.info.by === 'leader1' && triggers.length === 1, 'leader lay tay: ' + J(r));
ok(L('l1tok', { op: 'off' }).code === 'FORBIDDEN', 'leader khong tat duoc');
r = L('admintok', { op: 'off' }); ok(r.ok && !r.info.auto && triggers.length === 0, 'tat tu cap nhat -> go trigger');
// khong bat duoc trigger: so van ghi, bao canh bao
triggerFail = true; r = L('admintok', { op: 'sync', auto: true }); ok(r.ok && /khong du quyen/.test(r.warning) && !r.info.auto, 'trigger loi: ' + J(r)); triggerFail = false;

// ===== cach doc file =====
drive[FILE_ID].hidden = true; r = L('admintok', { op: 'preview' }); ok(r.ok && fetched.length === 1, 'DriveApp khong mo duoc -> tai qua link cong khai');
drive[FILE_ID].bytes = [60, 33]; ok(/không trả về file Excel/.test(L('admintok', { op: 'preview' }).error), 'trang dang nhap HTML bi tu choi');
delete drive[FILE_ID]; ok(/Không mở được file/.test(L('admintok', { op: 'preview' }).error), 'mat quyen');
drive[FILE_ID] = { mime: 'application/vnd.google-apps.spreadsheet', values: [['Tên kho', 'Mã hàng', 'Tên hàng', 'Cuối kỳ'], ['KHO SẢN XUẤT', 'A1', 'Hang 1', 7], ['KHO SẢN XUẤT', 'A2', 'Hang 2', 4], ['KHO SẢN XUẤT', 'A3', 'Hang 3', 1]] };
r = L('admintok', { op: 'sync' }); ok(r.ok && ton('A1') === 7, 'Google Sheet goc: ' + J(r));

ok(src.indexOf("if (action === 'tonKhoLink')") > 0, 'action co trong doPost');
console.log('ALL TONKHO LINK TESTS PASSED');
