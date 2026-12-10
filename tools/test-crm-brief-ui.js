#!/usr/bin/env node
// Test màn 📝 Đơn mẫu (js/99-j-crm-brief.js) NỐI VỚI BACKEND THẬT trong gas_v13.js (sheet giả): lưu nháp, chuyển tiếp, mất phản hồi, quyền hiện nút, hủy, chống chèn mã.
// Chạy: node tools/test-crm-brief-ui.js -> "ALL CRM BRIEF UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// ── Máy chủ giả: GAS thật + sheet giả ──
const sheets = {};
function mkSheet() { return { rows: [], getLastRow() { return this.rows.length; }, getMaxColumns() { return 40; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, appendRow(r) { this.rows.push(r.slice()); },
  getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; },
    setValues: v => { for (let i = 0; i < v.length; i++) { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; for (let j = 0; j < v[i].length; j++) s.rows[r - 1 + i][c - 1 + j] = v[i][j]; } }, setNumberFormat() { return this; }, setFontWeight() { return this; }, setBackground() { return this; }, setFontColor() { return this; } }; },
  setFrozenRows() {}, getName() { return 'x'; } }; }
const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
let tokenUser = null;
const gas = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp,
  Logger: { log() {} }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
  PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x', formatDate: () => '261117120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(gas); vm.runInContext(rd('gas_v13.js'), gas, { filename: 'gas_v13.js' });
gas.SpreadsheetApp = { openById: () => ss };
const USERS = [{ username: 'hoa', name: 'Hoa', role: 'sale', active: true }, { username: 'lan', name: 'Lan', role: 'sale', active: true },
  { username: 'duyen', name: 'Duyên', role: 'admin', active: true }, { username: 'minh', name: 'Minh', role: 'cs', active: true }];
const settings = { crmOrderEntryUsers: 'minh' };
gas._sessUser_ = () => tokenUser; gas.readUsers_ = () => USERS; gas.getSetting_ = k => settings[k] || '';

// ── Trình duyệt giả ──
const els = { 'xt-wrap-crmbriefs': { innerHTML: '' }, 'dm-msg': { innerHTML: '' }, 'dm-warn': { innerHTML: '' }, 'dm-list': { innerHTML: '' } };
const posts = [], toasts = []; let lose = 0, confirmAnswer = true, asked = 0, tab = null;
const web = { console, Date, JSON, Math, Object, Array, String, Number, RegExp, encodeURIComponent, isFinite,
  gsUrl: 'https://gas/exec', currentUser: { role: 'cs' }, _authAccount: { username: 'hoa' },
  localStorage: { getItem: () => 't', setItem() {} },
  document: { getElementById: id => els[id] || null },
  toast: t => toasts.push(t), uiConfirm: async () => { asked++; return confirmAnswer; },
  registerExtraTab: (id, label, render) => { tab = { id, label, render }; },
  fetch: async (url, opt) => {
    let out;
    if (opt && opt.method === 'POST') { const b = JSON.parse(opt.body); posts.push(b); out = gas.crmOrderDoPost_(b.action, b); if (lose > 0) { lose--; throw new Error('rớt mạng'); } }
    else { const q = Object.fromEntries(new URL(url).searchParams); out = gas.crmOrderDoGet_(q.action, q); }
    const text = out.getContent(); return { json: async () => JSON.parse(text) };
  } };
web.window = web; vm.createContext(web); vm.runInContext(rd('js/99-j-crm-brief.js'), web);
const run = code => vm.runInContext(code, web);
const html = () => els['xt-wrap-crmbriefs'].innerHTML;
const tick = () => new Promise(r => setTimeout(r, 0));
const as = (u, role) => { tokenUser = USERS.find(x => x.username === u); web._authAccount = { username: u }; web.currentUser = { role }; run('_dm = Object.assign(_dm, { data: null, form: null, status: "", q: "", open: "", cancel: "", msg: "", err: "", busy: false })'); };
const rows = () => (sheets['Đơn mẫu'] ? sheets['Đơn mẫu'].rows.slice(1) : []);
const briefs = () => rows().map(r => gas._crmBriefRowToObj_(r));
const notifs = () => (sheets['Notifications'] ? sheets['Notifications'].rows.slice(1) : []);
const fill = o => Object.keys(o).forEach(k => run(`_dmSet(${JSON.stringify(k)}, ${JSON.stringify(o[k])})`));

(async () => {
  ok(tab && tab.id === 'crmbriefs' && /Đơn mẫu/.test(tab.label), 'đăng ký tab crmbriefs');
  // 1) Danh sách trống
  as('hoa', 'cs'); tab.render(); await tick(); await tick();
  ok(/Chưa có đơn mẫu nào/.test(html()) && /\+ Đơn mẫu mới/.test(html()), 'danh sách trống có nút tạo: ' + html().slice(0, 200));
  as('hoa', 'viewer'); tab.render(); await tick(); await tick();
  ok(!/Đơn mẫu mới/.test(html()), 'vai trò chỉ xem không có nút tạo'); run('_dmNew()'); ok(run('_dm.form') === null, 'chỉ xem không mở được form');

  // 2) Lưu nháp chỉ cần SĐT
  as('hoa', 'cs'); run('_dmNew()');
  ok(/Đơn mẫu mới/.test(html()) && /Phân loại thanh toán/.test(html()) && /Lưu và chuyển tiếp/.test(html()), 'mở form');
  await run('_dmSave(false)'); ok(posts.length === 0 && /số điện thoại/.test(els['dm-msg'].innerHTML), 'thiếu SĐT: chặn ngay, không gọi máy chủ');
  fill({ phone: '0943 028 399' }); await run('_dmSave(false)'); await tick(); await tick();
  ok(briefs().length === 1 && briefs()[0].status === 'Nháp' && briefs()[0].phone === '0943028399' && posts[0].refKey && !posts[0].briefId, 'lưu nháp tạo 1 dòng Nháp: ' + JSON.stringify(posts[0]));
  const ID = briefs()[0].briefId;
  ok(run('_dm.form') === null && html().includes(ID) && /Đã lưu nháp/.test(html()) && /Chuyển tiếp/.test(html()) && /Sửa/.test(html()), 'về danh sách, mở sẵn đơn vừa lưu, chủ đơn có nút Chuyển/Sửa');

  // 3) Chuyển tiếp từ danh sách khi thiếu trường → không gửi
  const n0 = posts.length; await run(`_dmForward("${ID}")`); ok(posts.length === n0 && asked === 0 && /Thiếu tên khách/.test(html()), 'thiếu trường: không chuyển, báo rõ thiếu gì');

  // 4) Sửa nháp, điền đủ, chuyển tiếp
  run(`_dmEdit("${ID}")`); ok(run('_dm.form.phone') === '0943028399', 'form sửa nạp dữ liệu cũ');
  fill({ custName: 'Lê Thu', address: '12 Lê Lợi, Hải Phòng', productInfo: 'Vòng vàng 10k size 15', classification: 'Cọc trước' });
  const el = { value: '14500000đ' }; web.__el = el; run('_dmMoney(__el, "totalNoShip")'); ok(el.value === '14.500.000' && run('_dm.form.totalNoShip') === '14500000', 'ô tiền tự chấm hàng nghìn: ' + el.value);
  const n1 = posts.length; await run('_dmSave(true)'); ok(posts.length === n1 && /Cọc trước thì phải nhập/.test(els['dm-msg'].innerHTML), 'cọc trước chưa nhập tiền cọc → chặn');
  ok(run('_dmWarnHtml()') === '', 'chưa thừa tiền thì không cảnh báo');
  fill({ deposit: '15000000', shipFee: '40000' }); ok(/Thừa 460\.000đ/.test(els['dm-warn'].innerHTML), 'chuyển nhiều hơn tổng + ship → cảnh báo số thừa ngay khi gõ: ' + els['dm-warn'].innerHTML);
  fill({ classification: 'Thanh toán toàn bộ', deposit: '5000000' }); ok(/mới ghi đã chuyển 5\.000\.000đ/.test(els['dm-warn'].innerHTML), 'toàn bộ mà chuyển thiếu → nhắc');
  fill({ classification: 'Cọc trước', shipFee: '' }); ok(els['dm-warn'].innerHTML === '', 'hết sai thì mất cảnh báo');
  fill({ deposit: '5000000' }); run('_dmSetAtt("handsize", "https://x/a.jpg\\n\\n  https://x/b.jpg ")'); run('_dmSetAtt("product", "javascript:alert(1)")');
  await run('_dmSave(true)'); await tick(); await tick();
  let b = briefs()[0];
  ok(briefs().length === 1 && b.status === 'Chờ lên đơn' && b.totalNoShip === 14500000 && b.deposit === 5000000 && b.attachments.length === 3 && b.attachments[1].url === 'https://x/b.jpg', 'chuyển tiếp: đúng dòng, đúng tiền, tách link theo dòng: ' + JSON.stringify(b));
  ok(notifs().length === 1 && notifs()[0][1] === 'minh' && /1 người nhận chuông/.test(toasts[toasts.length - 1]), 'bộ phận lên đơn nhận chuông, web báo số người');
  ok(!/_dmForward\(this/.test(html()) && !/_dmEdit\(this/.test(html()) && /Hủy đơn mẫu/.test(html()), 'đã chuyển: chủ đơn không còn Sửa/Chuyển, còn Hủy');
  ok(html().includes('href="https://x/a.jpg"') && !/href="javascript/i.test(html()), 'chỉ link http(s) mới bấm được');

  // 5) Mất phản hồi lần lưu đầu → sửa tiếp rồi chuyển: không tạo trùng, không mất nội dung mới
  run('_dmNew()'); fill({ phone: '0912345678', custName: '<img src=x onerror=alert(1)>', address: 'HN', productInfo: 'Nhẫn', classification: 'Thu COD', totalNoShip: '2000000' });
  lose = 1; await run('_dmSave(false)'); ok(briefs().length === 2 && run('_dm.form') !== null && /Mất kết nối/.test(els['dm-msg'].innerHTML), 'rớt mạng: giữ form, báo lỗi');
  fill({ note: 'khách dặn gói quà' }); await run('_dmSave(true)'); await tick(); await tick();
  b = briefs()[1];
  ok(briefs().length === 2 && b.status === 'Chờ lên đơn' && b.note === 'khách dặn gói quà', 'bấm lại: cập nhật đúng đơn đó và chuyển tiếp: ' + JSON.stringify(b));
  ok(!html().includes('<img src=x') && html().includes('&lt;img src=x'), 'tên khách chứa mã HTML bị vô hiệu');
  // 5b) Mất phản hồi khi CHUYỂN rồi bấm lại → báo đã chuyển, không tạo thêm
  run('_dmNew()'); fill({ phone: '0987000111', custName: 'Mai', address: 'ĐN', productInfo: 'Lắc', classification: 'Thu COD', totalNoShip: '900000' });
  lose = 1; await run('_dmSave(true)'); const nb = notifs().length; await run('_dmSave(true)');
  ok(briefs().length === 3 && notifs().length === nb && /đã được chuyển đi từ lần bấm trước/.test(els['dm-msg'].innerHTML), 'không tạo trùng, không báo chuông lần 2');

  // 6) Đang gõ form thì tải xong không vẽ đè
  run('_dmNew()'); const before = html(); els['xt-wrap-crmbriefs'].innerHTML = before + '<!--dang-go-->'; await run('_dmLoad()');
  ok(html().endsWith('<!--dang-go-->'), 'tải danh sách không vẽ lại form');
  fill({ phone: '09' }); confirmAnswer = false; await run('_dmClose()'); ok(run('_dm.form') !== null, 'đóng form đã sửa: hỏi trước, trả lời không → giữ');
  confirmAnswer = true; await run('_dmClose()'); ok(run('_dm.form') === null && briefs().length === 3, 'đồng ý → đóng, không lưu');

  // 7) Quyền hiện nút theo người xem
  as('lan', 'cs'); tab.render(); await tick(); await tick(); ok(/Chưa có đơn mẫu nào/.test(html()), 'sale khác không thấy đơn của Hoa');
  as('minh', 'cs'); tab.render(); await tick(); await tick(); run(`_dmToggle("${ID}")`);
  ok(html().includes(ID) && /Hủy đơn mẫu/.test(html()) && !/_dmEdit\(this/.test(html()), 'người lên đơn: thấy hết, được hủy, không được sửa');

  // 8) Lọc + tìm
  run('_dmFilter("Nháp")'); ok(/Không có đơn mẫu khớp/.test(html()), 'lọc trạng thái');
  run('_dmFilter("")'); run('_dmQ("le thu")'); ok(els['dm-list'].innerHTML.includes(ID) && (els['dm-list'].innerHTML.match(/_dmToggle/g) || []).length === 1, 'tìm không dấu');
  run('_dmQ("")');

  // 9) Hủy bắt buộc lý do
  run(`_dmCancelAsk("${ID}")`); const n2 = posts.length; await run('_dmCancelDo()'); ok(posts.length === n2 && /Ghi lý do hủy/.test(html()), 'không lý do thì không gửi');
  run('_dm.reason = "khách đổi ý"'); await run('_dmCancelDo()'); await tick(); await tick();
  ok(briefs()[0].status === 'Hủy' && briefs()[0].statusNote === 'khách đổi ý' && /Đã hủy/.test(html()) && !/Hủy đơn mẫu<\/button>/.test(html().split(ID)[1].split('_dmToggle')[0]), 'hủy xong: trạng thái + lý do, hết nút');

  // 10) Chuyển tiếp từ danh sách: hỏi xác nhận
  as('hoa', 'cs'); run('_dmNew()'); fill({ phone: '0900111222', custName: 'Hà', address: 'HP', productInfo: 'Dây', classification: 'Thu COD', totalNoShip: '500000' }); await run('_dmSave(false)'); await tick(); await tick();
  const ID4 = briefs()[3].briefId, n3 = posts.length;
  confirmAnswer = false; await run(`_dmForward("${ID4}")`); ok(posts.length === n3 && briefs()[3].status === 'Nháp', 'không xác nhận thì không chuyển');
  confirmAnswer = true; await run(`_dmForward("${ID4}")`); await tick(); await tick(); ok(briefs()[3].status === 'Chờ lên đơn', 'xác nhận thì chuyển');

  // 10b) Admin chọn người nhận chuông (Duyên 6/12)
  gas.setSetting_ = (k, v) => { settings[k] = v; };
  as('hoa', 'cs'); tab.render(); await tick(); await tick(); ok(!/Người nhận chuông/.test(html()), 'người thường không thấy phần chọn người nhận');
  as('duyen', 'admin'); tab.render(); await tick(); await tick();
  ok(/Người nhận chuông đơn mẫu: <b>Minh<\/b>/.test(html()) && /Đổi người nhận/.test(html()), 'admin thấy người nhận hiện tại: ' + html().slice(0, 300));
  run('_dmCfgOpen()'); run('_dmCfgAdd("lan")'); run('_dmCfgDel("minh")'); ok(/Lan ✕/.test(html()) && !/Minh ✕/.test(html()), 'thêm / bỏ người trong form');
  await run('_dmCfgSave()'); await tick(); ok(settings.crmOrderEntryUsers === 'lan' && /Người nhận chuông đơn mẫu: <b>Lan<\/b>/.test(html()) && /Đã lưu người nhận/.test(html()), 'lưu: setting đổi + màn cập nhật: ' + settings.crmOrderEntryUsers);
  settings.crmOrderEntryUsers = 'minh';

  // 11) Máy chủ báo lỗi (hết phiên) → hiện lỗi, không trắng màn
  tokenUser = null; run('_dm.data = null; _dm.form = null'); await run('_dmLoad()'); ok(/color:#dc2626/.test(html()), 'lỗi máy chủ hiện trên màn: ' + html().slice(-300));
  console.log('ALL CRM BRIEF UI TESTS PASSED');
})().catch(e => { console.error('FAIL: ' + (e && e.stack || e)); process.exit(1); });
