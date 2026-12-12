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
      setValues: v => { if (v.length !== nr || v.some(x => x.length !== nc)) throw new Error('Số hàng/cột của dữ liệu (' + v.length + 'x' + (v[0] || []).length + ') không khớp vùng (' + nr + 'x' + nc + ')'); for (let i = 0; i < v.length; i++) { while (rows.length < r + i) rows.push([]); const row = rows[r - 1 + i] || (rows[r - 1 + i] = []); for (let j = 0; j < v[i].length; j++) row[c - 1 + j] = v[i][j]; } } }),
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
  SpreadsheetApp: { openById: id => ({ getSheets: () => (drive[id].tabs || [{ name: 'Sheet1', values: drive[id].values }]).map(t => ({ getName: () => t.name, getDataRange: () => ({ getValues: () => t.values }) })) }) },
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
// ===== gan san file (khong dan link) =====
const crypto = require('crypto');
const sha = s => Array.from(crypto.createHash('sha256').update(s).digest()).map(b => b > 127 ? b - 256 : b);   // GAS tra byte co dau
ctx.Utilities.computeDigest = (a, s) => sha(s); ctx.Utilities.DigestAlgorithm = { SHA_256: 1 }; ctx.Utilities.Charset = { UTF_8: 1 };
const cache = {}; ctx.CacheService = { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) };
const REAL = 'REALFILE_cccccccccccccccccccccccc';
ok(/idHash: '[0-9a-f]{64}'/.test(src) && !/docs\.google\.com\/spreadsheets\/d\/[A-Za-z0-9_-]{30}/.test(src.slice(src.indexOf('var TKLINK_AUTO_'), src.indexOf('var TKAI_MAX_'))), 'code chi giu dau van tay');
ctx.__h = crypto.createHash('sha256').update(REAL).digest('hex'); vm.runInContext('TKLINK_AUTO_.idHash = __h', ctx);
let searches = [], visible = [];
ctx.DriveApp.searchFiles = q => { searches.push(q); const l = visible.slice(); return { hasNext: () => l.length > 0, next: () => { const id = l.shift(); return { getId: () => id }; } }; };
const reset = () => { Object.keys(sheets).forEach(k => delete sheets[k]); Object.keys(cache).forEach(k => delete cache[k]); triggers = []; searches = []; };
const auto = tok => plain(run('tonKhoLinkAuto_', { token: tok }));
reset(); drive[REAL] = { files: report('KHO SẢN XUẤT', [['A1', 'Hang 1', 5], ['A2', 'Hang 2', '']]) }; drive[OTHER_ID] = { files: report('KHO SẢN XUẤT', [['Z', 'Z', 1]]) };
ok(auto('').code === 'AUTH', 'chua dang nhap');
visible = [OTHER_ID]; r = auto('s1tok');
ok(r.ok && !r.changed && /chưa thấy file/.test(r.error) && run("readKho_").length === 0 && searches.length === 6, 'khong thay DUNG file -> khong tao kho, khong lay file la: ' + J(r));
searches = []; r = auto('s1tok'); ok(/chưa thấy file/.test(r.error) && searches.length === 0, 'nghi 10 phut moi tim lai');
delete cache.tklink_auto; visible = [OTHER_ID, REAL]; r = auto('s1tok');
let ks = plain(run('readKho_'));
ok(r.ok && r.changed && !/SẢN XUẤT/.test(r.error) && r.result.created === 2 && ks.length === 1 && ks[0].name === 'KHO SẢN XUẤT' && r.khoId === ks[0].id && triggers.length === 1, 'nhan vien mo Ton kho -> tu tao kho + lay ton: ' + J(r));
ok(ks[0].group === 'online' && ks[0].kind === 'sanxuat', 'kho tự tạo thuộc Kho Online / Sản xuất (điều phối đơn Online lấy được hàng): ' + J(ks[0]));
let cf = run('_tkLinkCfgAll_')[ks[0].id]; ok(cf.auto === true && cf.fileId === REAL && cf.link.indexOf(REAL) > 0, 'luu link trong Sheet');
searches = []; r = auto('l1tok'); ok(r.ok && !r.changed && searches.length === 0, 'da gan -> khong lam lai');
run('tonKhoLink_', { token: 'admintok', khoId: ks[0].id, op: 'off' }); r = auto('admintok'); ok(!r.changed && !run('_tkLinkCfgAll_')[ks[0].id].auto && triggers.length === 0, 'admin da tat thi giu nguyen');
// kho co san + file bi chan -> van gan link de trigger thu lai
reset(); const K2 = run('khoSave_', { token: 'admintok', kho: { name: 'Kho sản xuất' } }).kho.id;
drive[REAL].files = report('KHO SẢN XUẤT', [['A1', 'Hang 1', ''], ['A2', 'Hang 2', '']]); visible = [REAL]; r = auto('admintok');
cf = run('_tkLinkCfgAll_')[K2]; ok(r.changed && /quá nửa/.test(r.error) && cf.fileId === REAL && cf.auto && /quá nửa/.test(cf.error) && run('readKho_').length === 1 && run('readTonKho_', K2).length === 0 && triggers.length === 1, 'file chua dien: ' + J(r));
drive[REAL].files = report('KHO SẢN XUẤT', [['A1', 'Hang 1', 3], ['A2', 'Hang 2', 4]]); run('tonKhoLinkTick'); ok(run('readTonKho_', K2).length === 2, 'trigger lay sau khi file dien xong');
// kho CÓ SẴN chưa có nhóm → được gắn Online/Sản xuất; kho đã có nhóm do admin chọn thì giữ nguyên
reset(); const KG1 = run('khoSave_', { token: 'admintok', kho: { name: 'Kho sản xuất' } }).kho.id; visible = [REAL]; auto('admintok');
let kg1 = plain(run('readKho_')).find(k => k.id === KG1); ok(kg1.group === 'online' && kg1.kind === 'sanxuat', 'kho có sẵn chưa nhóm → gắn Online/Sản xuất: ' + J(kg1));
reset(); const KG2 = run('khoSave_', { token: 'admintok', kho: { name: 'Kho sản xuất', group: 'quay' } }).kho.id; visible = [REAL]; auto('admintok');
ok(plain(run('readKho_')).find(k => k.id === KG2).group === 'quay', 'admin đã chọn nhóm Quầy → không bị đổi');
// trigger loi -> thu lai lan sau
reset(); triggerFail = true; r = auto('admintok'); ks = plain(run('readKho_')); ok(r.changed && /khong du quyen/.test(r.warning) && run('_tkLinkCfgAll_')[ks[0].id].needTrigger === true, 'trigger loi');
triggerFail = false; auto('s1tok'); ok(triggers.length === 1 && run('_tkLinkCfgAll_')[ks[0].id].needTrigger === false, 'cai lai trigger');
// kho bi ngung -> khong dung
reset(); const K3 = run('khoSave_', { token: 'admintok', kho: { name: 'KHO SẢN XUẤT', active: false } }).kho.id; r = auto('admintok'); ok(!r.changed && searches.length === 3 && !run('_tkLinkCfgAll_')[K3], 'kho ngung (chi con tim file Quay)');
ok(src.indexOf("if (action === 'tonKhoLinkAuto')") > 0 && src.indexOf("if (action === 'tonKhoAsk')") > 0, 'action co trong doPost / doGet');

// ===== AI tra ton =====
reset(); const K4 = run('khoSave_', { token: 'admintok', kho: { name: 'KHO SẢN XUẤT' } }).kho.id;
const stock = [['CHLBB-CT', 'CHARM HỒ LY BABY (CẨM THẠCH)', 6], ['CHLBB-NB', 'CHARM HỒ LY BABY (NGỌC BÍCH)', 0], ['HD-MO-7li', 'HẠT ĐÁ MOON 7li', 26], ['HD-RB-9li', 'HẠT ĐÁ RUBY 9li', 12], ['CHMD-RU-VC-SIZE 2', 'CHARM HOA MẪU ĐƠN RUBY VÒNG CUỐN SIZE 2', 0],
  ['VTKT-BOP', 'VÒNG TAY KIM TIỀN BÓP', 4], ['CKTT-A', 'CHARM KIM TIỀN MẪU A', 7], ['CC4L-OP-SIZE 1', 'CHARM CỎ 4 LÁ OPAL SIZE 1', 6], ['CC4L-OP-SIZE 2', 'CHARM CỎ 4 LÁ OPAL SIZE 2', 0], ['HN-NB-8li', 'HẠT NG BÍCH 8li', 186], ['CTHTL-TV-SIZE 1', 'CHARM TỲ HƯU THIÊN LỘC TÓC VG SIZE 1', 2], ['CTHTL-TV-SIZE 3', 'CHARM TỲ HƯU THIÊN LỘC TÓC VG SIZE 3', 0]];
run('tonKhoImport_', { token: 'admintok', khoId: K4, items: stock.map(x => ({ maHang: x[0], tenHang: x[1], ton: x[2] })) });
const codes = q => { const x = plain(run('_tkAiLookup_', q)); return x ? x.items.map(i => i.code).sort().join() : null; };
[['charm hồ ly baby cẩm thạch còn không shop', 'CHLBB-CT'], ['charm ho ly baby con hang khong', 'CHLBB-CT,CHLBB-NB'], ['hạt moon 7 li còn ko', 'HD-MO-7li'], ['vòng ruby còn không', 'CHMD-RU-VC-SIZE 2,HD-RB-9li'], ['có vòng tay kim tiền không shop, còn hàng không', 'VTKT-BOP'],
 ['Charm cỏ 4 lá opal còn không', 'CC4L-OP-SIZE 1,CC4L-OP-SIZE 2'], ['cỏ 4 lá opal size 2 còn ko', 'CC4L-OP-SIZE 2'], ['cỏ 4 lá opal size 3 còn ko', ''], ['hạt ngọc bích 8li còn hàng không', 'HN-NB-8li'], ['tỳ hưu thiên lộc tóc vàng size 3 còn không', 'CTHTL-TV-SIZE 3'], ['CHLBB-NB còn bao nhiêu', 'CHLBB-NB'], ['CTHTL-TV còn không', 'CTHTL-TV-SIZE 1,CTHTL-TV-SIZE 3'],
 ['dạ chị ơi còn hàng không ạ', ''], ['chị chuyển tiền cho shop rồi nhé', null], ['em đeo được không chị', null], ['Sản phẩm này giá bao nhiêu', null]].forEach(c => ok(codes(c[0]) === c[1], 'nhan dien "' + c[0] + '": ' + codes(c[0])));
const prompt = msg => '[KH] Tên: A | Sản phẩm đã mua: HẠT ĐÁ MOON 7li\n[Kênh] Pancake\n[TN khách] ' + msg + '\n[Giọng văn] Thân thiện\nSoạn 1 tin nhắn trả lời phù hợp.';
let blk = run('_tkAiBlock_', prompt('CS: dạ charm hồ ly baby ngọc bích ạ\nKhách: còn hàng không em'), false);
ok(/BABY \(NGỌC BÍCH\) \[CHLBB-NB\]: HẾT HÀNG/.test(blk) && !/MOON/.test(blk) && /KHÔNG nêu số lượng/.test(blk), 'goi y tra loi khach: chi con/het, khong lay SP da mua: ' + blk);
blk = run('_tkAiBlock_', prompt('Khách: hạt moon 7li còn không'), false); ok(/CÒN HÀNG/.test(blk) && !/26/.test(blk), 'khong lo so luong cho khach');
ok(run('_tkAiBlock_', prompt('CS: bên em còn hàng không ạ thì em báo'), false) === '', 'cau cua CS khong tinh la hoi ton');
ok(/CHƯA xác định/.test(run('_tkAiBlock_', prompt('Khách: còn hàng không shop'), false)), 'khong ro mat hang -> dan khong khang dinh');
blk = run('_tkAiBlock_', 'NGỮ CẢNH:\nKhách mua HẠT ĐÁ RUBY\n\nCÂU HỎI: hạt moon 7li còn bao nhiêu', true); ok(/\[HD-MO-7li\]: KHO SẢN XUẤT 26/.test(blk) && !/RUBY/.test(blk), 'tro ly CRM: co so luong: ' + blk);
ok(/Tồn kho/.test(run('_tkAiAnswer_', 'CHLBB-NB còn không')) && /hết hàng/.test(run('_tkAiAnswer_', 'CHLBB-NB còn không')) && run('_tkAiAnswer_', 'giá charm hồ ly baby') === '', 'tra loi truc tiep');
// noi vao priceQa_ / callAI_
const gasFn = name => { const i = src.indexOf('\nfunction ' + name + '('), j = src.indexOf('\n}\n', i); return src.slice(i, j + 3); };
let found = false, asked = [];
vm.runInContext(gasFn('priceQa_'), ctx); ctx.priceAsk_ = q => { asked.push(q); return found ? { ok: true, found: true, text: 'GIA', unit: 'n' } : { ok: true, found: false, suggestions: ['x'] }; }; ctx.callAI_ = () => ({ getContent: () => J({ ok: true, text: 'Giá 100k' }) });
let pq = plain(run('priceQa_', 'hạt moon 7li còn hàng không')); ok(pq.found && /KHO SẢN XUẤT 26/.test(pq.text), 'hoi ton o o Hoi AI (khong co gia): ' + J(pq));
found = true; pq = plain(run('priceQa_', 'giá hạt moon 7li còn hàng không')); ok(/^Giá 100k\n\n📦 Tồn kho/.test(pq.text) && !/còn/.test(asked.pop()), 'gia + ton');
pq = plain(run('priceQa_', 'giá hạt moon 7li')); ok(pq.text === 'Giá 100k', 'hoi gia thuong khong doi');
found = false; pq = plain(run('priceQa_', 'giá abc')); ok(pq.found === false && pq.suggestions[0] === 'x', 'khong thay: giu nhu cu');
ok(gasFn('callAI_').indexOf('if (!isPriceQa) { try { sys += _tkAiBlock_(userMsg, isCrmAsk); }') > 0, 'callAI_ noi khoi ton kho');
// tro ly web (js/38)
const dock = fs.readFileSync(path.join(__dirname, '..', 'js', '38-pro-dock.js'), 'utf8');
const w = vm.createContext({}); vm.runInContext(dock.slice(dock.indexOf('function proNorm_('), dock.indexOf('function proIntent_(')) + dock.slice(dock.indexOf('function proStockIntent_('), dock.indexOf('async function proAiSend_(')), w);
['hạt moon 7li còn hàng không', 'tỳ hưu thiên lộc còn không?', 'CHLBB-NB còn bao nhiêu', 'ton kho charm ho ly', 'hết hàng chưa charm cỏ'].forEach(q => ok(w.proStockIntent_(q), 'web nhan cau hoi kho: ' + q));
['còn việc gì chưa làm không', 'khách nào còn chưa mua', 'còn bao nhiêu khách quá hạn', 'giá charm hồ ly', 'tóm tắt khách này'].forEach(q => ok(!w.proStockIntent_(q), 'web khong nuot cau khac: ' + q));
(async () => {
  let url = ''; const res = await w.proStockRequest_('https://x/exec', 'CHLBB-NB còn không', async u => { url = u; return { json: async () => ({ ok: true, text: 'T' }) }; });
  ok(res === 'T' && /\?action=tonKhoAsk&q=CHLBB-NB/.test(url), 'goi tonKhoAsk');
  ok(/Unknown/.test(await w.proStockRequest_('https://x/exec', 'q', async () => ({ json: async () => ({ error: 'Unknown action' }) }))), 'loi may chu');
  
// ===== Hỏi tự nhiên kiểu NHÂN VIÊN: loại + tên + đá / size (Duyên 5/12) — dữ liệu lấy từ file kho sản xuất thật =====
reset(); const K6 = run('khoSave_', { token: 'admintok', kho: { name: 'KHO SẢN XUẤT' } }).kho.id;
const real = [['NTHTL-CT-SIZE 1', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC CẨM THẠCH SIZE 1', 0], ['NTHTL-LT-SIZE 1', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC LAM THỦY SIZE 1', 4], ['NTHTL-MO-SIZE 1', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC MOON SIZE 1', 0], ['NTHTL-MO-SIZE 2', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC MOON SIZE 2', 3],
  ['NTHTL-TOUR-SIZE 1', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 1', 0], ['NTHTL-TOUR-SIZE 3', 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TOUR SIZE 3', 2],
  ['CTHTL-AQ-SIZE 1', 'CHARM TỲ HƯU THIÊN LỘC AQUA SIZE 1', 2], ['CTHTL-AQ-SIZE 0', 'CHARM TỲ HƯU THIÊN LỘC AQUA SIZE 0', 6], ['MCTHTL-MO-SIZE 1', 'TRANG SỨC MẶT CỔ TỲ HƯU THIÊN LỘC MOON SIZE 1', 0], ['CTHTL-TOUR-SIZE 3', 'CHARM TỲ HƯU THIÊN LỘC TOUR SIZE 3', 35]];
run('tonKhoImport_', { token: 'admintok', khoId: K6, items: real.map(x => ({ maHang: x[0], tenHang: x[1], ton: x[2] })) });
const cc = q => { const x = plain(run('_tkAiLookup_', q)); return x ? x.items.map(i => i.code).sort().join() : null; };
const NH = 'NTHTL-CT-SIZE 1,NTHTL-LT-SIZE 1,NTHTL-MO-SIZE 1,NTHTL-MO-SIZE 2,NTHTL-TOUR-SIZE 1,NTHTL-TOUR-SIZE 3';
ok(cc('nhẫn tỳ hưu thiên lộc còn những size nào') === NH, 'hỏi tự nhiên "còn những size nào" ra ĐÚNG các nhẫn tỳ hưu (không lẫn charm/mặt cổ): ' + cc('nhẫn tỳ hưu thiên lộc còn những size nào'));
ok(cc('nhẫn tỳ hưu thiên lộc size nào còn hàng') === NH && cc('nhẫn tỳ hưu thiên lộc có những size nào') === NH && cc('shop còn mấy size nhẫn tỳ hưu thiên lộc') === NH, 'các cách hỏi size khác');
ok(cc('nhẫn tỳ hưu thiên lộc đá moon còn không') === 'NTHTL-MO-SIZE 1,NTHTL-MO-SIZE 2', 'nhẫn + đá moon: chỉ đúng đá moon: ' + cc('nhẫn tỳ hưu thiên lộc đá moon còn không'));
ok(cc('nhẫn tỳ hưu thiên lộc moon size 2 còn không') === 'NTHTL-MO-SIZE 2', 'nhẫn + moon + size 2');
let a = run('_tkAiAnswer_', 'nhẫn tỳ hưu thiên lộc đá aqua còn không');
ok(/KHÔNG có mẫu nào đúng đá aqua/.test(a) && /NHẪN TỲ HƯU THIÊN LỘC CẨM THẠCH/.test(a) && !/CHARM TỲ HƯU THIÊN LỘC AQUA/.test(a), 'nhẫn aqua không có → nói KHÔNG có, không đưa charm aqua: ' + a);
ok(cc('charm tỳ hưu thiên lộc đá aqua còn không') === 'CTHTL-AQ-SIZE 0,CTHTL-AQ-SIZE 1', 'charm aqua vẫn tìm ra');
a = run('_tkAiAnswer_', 'nhẫn tỳ hưu thiên lộc còn những size nào');
ok(/^📦 Nhẫn tỳ hưu thiên lộc\n• Sản xuất: size 1: 4 lam thủy; size 2: 3 moon; size 3: 2 tour$/.test(a), 'gom theo tên sp → kho → size (không còn dòng mã): ' + a);
// Quầy + Sản xuất cùng 1 câu hỏi theo TÊN (Duyên 5/12)
const KQ = run('khoSave_', { token: 'admintok', kho: { name: 'KHO QUẦY', group: 'quay' } }).kho.id;
run('tonKhoImport_', { token: 'admintok', khoId: KQ, items: [{ maHang: 'NTHTL-CT-SIZE 1', tenHang: 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC CẨM THẠCH SIZE 1', ton: 1 }, { maHang: 'NTHTL-LT-SIZE 1', tenHang: 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC LAM THỦY SIZE 1', ton: 1 }, { maHang: 'NTHTL-TV-SIZE 1', tenHang: 'TRANG SỨC NHẪN TỲ HƯU THIÊN LỘC TÓC VG SIZE 1', ton: 1 }] });
a = run('_tkAiAnswer_', 'nhẫn tỳ hưu thiên lộc còn những size nào');
ok(/• Quầy: size 1: 1 cẩm thạch, 1 lam thủy, 1 tóc vàng/.test(a) && a.indexOf('• Quầy') < a.indexOf('• Sản xuất') && /• Sản xuất: size 1: 4 lam thủy; size 2: 3 moon/.test(a), 'Quầy + Sản xuất: ' + a);
ok(/KHÔNG có mẫu nào đúng đá aqua/.test(run('_tkAiBlock_', prompt('Khách: nhẫn tỳ hưu thiên lộc đá aqua còn không'), false)) && !/NTHTL|\[/.test(run('_tkAiBlock_', prompt('Khách: nhẫn tỳ hưu thiên lộc đá aqua còn không'), false)), 'khách: nói thật không có đá đó, không lộ mã');
ok(run('_tkAiAnswer_', 'nhẫn tỳ hưu thiên lộc đẹp quá') === '', 'câu khen không hỏi tồn không bị coi là hỏi');

// ===== KHO QUẦY: Google Sheet nhiều tab ngày, lấy tab mới nhất =====
const QID = 'QUAYFILE_dddddddddddddddddddddddd';
ok(/TKLINK_AUTO_QUAY_ = \{ kho: 'KHO QUẦY', idHash: '[0-9a-f]{64}'/.test(src), 'Quầy: code chỉ giữ dấu vân tay');
ok(src.indexOf('17b4edcb7335217be1249db02cbcb0fdcad044d779787ba313eba4a9e949b90b') > 0, 'Quầy: đúng dấu vân tay file thật');
ctx.__q = crypto.createHash('sha256').update(QID).digest('hex'); vm.runInContext('TKLINK_AUTO_QUAY_.idHash = __q', ctx);
const hdr = ['STT', 'Mã hàng', 'Tên hàng', 'ĐVT', 'Đầu kỳ', 'Nhập kho', 'Xuất kho', 'Cuối kỳ'];
const title = d => [['TỔNG HỢP TỒN KHO'], ['Kho: KHO QUẦY, Ngày ' + d + ' tháng 12 năm 2026'], []];
reset();
drive[QID] = { mime: 'application/vnd.google-apps.spreadsheet', tabs: [
  { name: '1.12', values: title('01').concat([hdr, [1, 'BBSL-CX 1', 'Bông bạc', 'Cái', 3, 0, 0, 3], [2, 'BDA 4', 'Bi đá', 'Cái', 2, 0, 0, 2]]) },
  { name: '3.12', values: title('03').concat([['STT', 'Mã hàng', 'Tên hàng', 'Đầu kỳ', 'Nhập kho', 'Xuất kho', 'Cuối kỳ'], [1, 'BBSL-CX 1', 'Bông bạc', 3, 0, 1, 2], [2, 'BDA 4', 'Bi đá', 2, 1, 0, 3], [3, 'CTHTL-AQ-SIZE 1', 'Charm tỳ hưu thiên lộc aqua size 1', 0, 4, 0, 4]]) },
  { name: '2.12', values: title('02').concat([hdr, [1, 'BBSL-CX 1', 'Bông bạc', 'Cái', 3, 0, 0, 3]]) }] };
visible = [QID]; r = auto('s1tok');
ks = plain(run('readKho_')).filter(k => k.name === 'KHO QUẦY'); ok(r.ok && r.changed && ks.length === 1 && ks[0].group === 'quay', 'Quầy: tự tạo kho Quầy nhóm quay: ' + J(r) + J(ks));
const tq = id => Object.fromEntries(plain(run('readTonKho_', id)).map(x => [x.maHang, x.ton]));
let tqv = tq(ks[0].id); ok(tqv['BBSL-CX 1'] === 2 && tqv['BDA 4'] === 3 && tqv['CTHTL-AQ-SIZE 1'] === 4 && Object.keys(tqv).length === 3, 'Quầy: lấy "Cuối kỳ" của tab ngày MỚI NHẤT (3.12, không có ĐVT): ' + J(tqv));
// qua nam: tab 1.01 sau 31.12
ctx.__tabs = [{ getName: () => '31.12', n: 1 }, { getName: () => '2.01', n: 2 }, { getName: () => '30.12', n: 3 }];
ok(vm.runInContext('_tkPickTab_(__tabs).n', ctx) === 2, 'qua nam: 2.01 sau 31.12');
ctx.__tabs = [{ getName: () => 'Tong', n: 1 }, { getName: () => 'Sheet2', n: 2 }]; ok(vm.runInContext('_tkPickTab_(__tabs).n', ctx) === 1, 'khong tab ngay -> tab dau');
// AI hoi: ai cung ra, ca nhan vien thuong (khong phai admin)
let ansq = plain(run('_tkAiAnswer_', 'CTHTL-AQ-SIZE 1 còn ở quầy không')); ok(/KHO QUẦY 4/.test(ansq), 'hỏi AI ra tồn Quầy: ' + ansq);
ok(/KHO QUẦY 2/.test(run('_tkAiAnswer_', 'BBSL-CX 1 còn không')), 'AI: mã bông ra tồn quầy');
// tab moi (4.12) -> lan tick sau cap nhat
drive[QID].tabs.push({ name: '4.12', values: title('04').concat([hdr, [1, 'BBSL-CX 1', 'Bông bạc', 'Cái', 2, 0, 2, 0], [2, 'BDA 4', 'Bi đá', 'Cái', 3, 0, 0, 3], [3, 'CTHTL-AQ-SIZE 1', 'x', 'Cái', 4, 0, 0, 4]]) });
run('tonKhoLinkTick'); tqv = tq(ks[0].id); ok(tqv['BBSL-CX 1'] === 0 && tqv['BDA 4'] === 3, 'sang ngày mới: tự lấy tab mới: ' + J(tqv));
// chua ai mo tab Ton kho: hoi AI van tu gan file Quay
reset(); visible = [QID]; run('_tkAiAnswer_', 'CTHTL-AQ-SIZE 1 còn ở quầy không'); ok(plain(run('readKho_')).some(k => k.name === 'KHO QUẦY') && /KHO QUẦY 4|Quầy/.test(run('_tkAiAnswer_', 'CTHTL-AQ-SIZE 1 còn không')), 'hỏi AI tự gắn file Quầy');
console.log('ALL TONKHO LINK TESTS PASSED');
})();
