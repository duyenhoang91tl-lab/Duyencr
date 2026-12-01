#!/usr/bin/env node
// Test "🧾 Lên đơn chuẩn" từ đơn mẫu: js/99-j (nút) → js/99-g (mở màn) → js/99-d (Tạo đơn, gửi fromBrief) NỐI VỚI BACKEND THẬT trong gas_v13.js (sheet giả).
// Chạy: node tools/test-crm-brief-order.js -> "ALL CRM BRIEF ORDER TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

// ── Máy chủ giả: GAS thật + sheet giả ──
const sheets = {};
function mkSheet() { return { rows: [], getLastRow() { return this.rows.length; }, getMaxColumns() { return 60; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, appendRow(r) { this.rows.push(r.slice()); },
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
  Utilities: { getUuid: () => 'x', formatDate: () => '261201120000' }, SpreadsheetApp: { openById: () => ss } };
vm.createContext(gas); vm.runInContext(rd('gas_v13.js'), gas, { filename: 'gas_v13.js' });
gas.SpreadsheetApp = { openById: () => ss };
const USERS = [{ username: 'hoa', name: 'Hoa', role: 'sale', active: true }, { username: 'minh', name: 'Minh', role: 'cs', active: true }, { username: 'duyen', name: 'Duyên', role: 'admin', active: true }];
gas._sessUser_ = () => tokenUser; gas.readUsers_ = () => USERS; gas.getSetting_ = k => (k === 'crmOrderEntryUsers' ? 'minh' : '');

// ── Trình duyệt giả ──
const els = {}; const el = id => els[id] || (els[id] = { innerHTML: '', textContent: '', value: '', style: {} });
const WRAPS = ['xt-wrap-crmbriefs', 'xt-wrap-taodon', 'co-brief-diff'];
const posts = [], tabs = {}; let confirmAnswer = true, asked = [], clicked = 0, allowOrder = true, lose = 0;
const web = { console, Date, JSON, Math, Object, Array, String, Number, RegExp, encodeURIComponent, isFinite, setTimeout, Promise,
  gsUrl: 'https://gas/exec', currentUser: { role: 'cs', name: 'Minh' }, _authAccount: { username: 'minh' },
  localStorage: { getItem: () => 't', setItem() {} },
  document: { getElementById: id => (WRAPS.indexOf(id) > -1 ? el(id) : null), addEventListener() {}, querySelector: sel => (/taodon/.test(sel) ? { click: () => { clicked++; tabs.taodon(); } } : null) },
  toast() {}, uiConfirm: async q => { asked.push(q); return confirmAnswer; }, confirm: () => true,
  switchTab() {}, _tabAllowedForUser: id => id !== 'taodon' || allowOrder,
  registerExtraTab: (id, label, render) => { tabs[id] = render; },
  fetch: async (url, opt) => {
    let out;
    if (opt && opt.method === 'POST') { const b = Object.assign({ token: 't' }, JSON.parse(opt.body)); posts.push(b); out = gas.crmOrderDoPost_(b.action, b); if (lose > 0) { lose--; throw new Error('rớt mạng'); } }
    else { const q = Object.fromEntries(new URL(url).searchParams); if (q.action !== 'crmBriefs') return { json: async () => ({ ok: false, error: 'n/a' }) }; q.token = q.token || 't'; out = gas.crmOrderDoGet_(q.action, q); }
    const text = out.getContent(); return { json: async () => JSON.parse(text) };
  } };
web.window = web; vm.createContext(web);
['js/99-d-crm-order.js', 'js/99-g-order-from-profile.js', 'js/99-j-crm-brief.js'].forEach(f => vm.runInContext(rd(f), web, { filename: f }));
const run = code => vm.runInContext(code, web);
const tick = () => new Promise(r => setTimeout(r, 0));
const wait = async () => { for (let i = 0; i < 6; i++) await tick(); };
const J = o => JSON.parse(o.getContent());
const server = (u, action, d) => { tokenUser = USERS.find(x => x.username === u); return J(gas.crmOrderDoPost_(action, Object.assign({ token: 't' }, d))); };
const as = (u, role) => { tokenUser = USERS.find(x => x.username === u); web._authAccount = { username: u }; web.currentUser = { role, name: tokenUser.name }; run('_dm = Object.assign(_dm, { data: null, form: null, status: "", q: "", open: "", cancel: "", msg: "", err: "", busy: false })'); };
const openList = async id => { run('_dmRender()'); await run('_dmLoad()'); await wait(); if (id) run(`_dm.open=${JSON.stringify(id)};_dmRender()`); };
const briefs = () => (sheets['Đơn mẫu'] ? sheets['Đơn mẫu'].rows.slice(1) : []).map(r => gas._crmBriefRowToObj_(r));
const orders = () => { tokenUser = USERS[2]; return gas._crmReadAll_(); };
const mk = (extra, forward) => server('hoa', 'crmBriefSave', { forward: forward !== false, brief: Object.assign({ custName: 'Lê Thu', phone: '0943028399', address: '12 Lê Lợi, Hải Phòng', productInfo: 'Vòng vàng 10k size 15 <b>x</b>', classification: 'Cọc trước', deposit: 5000000, totalNoShip: 14500000, shipFee: 40000, note: 'gói quà' }, extra || {}) }).brief.briefId;
const box = () => els['xt-wrap-taodon'].innerHTML;

(async () => {
  const A = mk(), B = mk({ phone: '0912345678', custName: 'Trần Mai' }), DRAFT = mk({}, false);
  ok(briefs().length === 3 && briefs()[0].status === 'Chờ lên đơn' && briefs()[2].status === 'Nháp', 'chuẩn bị 3 đơn mẫu');

  // 1) Nút chỉ hiện cho bộ phận lên đơn, khi đang chờ
  as('hoa', 'cs'); await openList(A); ok(!/Lên đơn chuẩn/.test(els['xt-wrap-crmbriefs'].innerHTML), 'sale không thuộc bộ phận lên đơn: không có nút');
  await run(`_dmOpenOrder("${A}")`); ok(clicked === 0, 'gọi tay cũng không mở');
  as('minh', 'cs'); await openList(A); ok(/_dmOpenOrder\(this\.dataset\.id\)/.test(els['xt-wrap-crmbriefs'].innerHTML) && /Lên đơn chuẩn/.test(els['xt-wrap-crmbriefs'].innerHTML), 'bộ phận lên đơn thấy nút');
  run(`_dm.open="${DRAFT}";_dmRender()`); ok(!/Lên đơn chuẩn/.test(els['xt-wrap-crmbriefs'].innerHTML), 'đơn Nháp: không có nút');
  as('minh', 'viewer'); await openList(A); ok(!/Lên đơn chuẩn/.test(els['xt-wrap-crmbriefs'].innerHTML), 'vai trò chỉ xem: không có nút');

  // 2) Chưa được cấp màn Tạo đơn → báo, không mở
  as('minh', 'cs'); await openList(A); allowOrder = false; await run(`_dmOpenOrder("${A}")`); allowOrder = true;
  ok(clicked === 0 && /chưa được cấp màn/.test(els['xt-wrap-crmbriefs'].innerHTML), 'không có quyền Tạo đơn → báo rõ');

  // 3) Mở: điền sẵn đúng, khung đối chiếu, không chèn mã
  run('_co.saleName="Minh"; _co.packerName="Kho A"');
  await run(`_dmOpenOrder("${A}")`); await wait();
  const co = run('_co');
  ok(clicked === 1 && asked.length === 0 && co.phone === '0943028399' && co.recvPhone === '0943028399' && co.custName === 'Lê Thu' && co.recvName === 'Lê Thu' && co.address === '12 Lê Lợi, Hải Phòng', 'điền khách: ' + JSON.stringify(co));
  ok(co.paid === 5000000 && co.shipFee === 40000 && co.saleName === 'Hoa' && co.note === 'Đơn mẫu ' + A + ' — gói quà' && co.packerName === 'Kho A', 'tiền cọc, ship, doanh số cho Sale tạo đơn mẫu, ghi chú, giữ NV đóng hàng');
  ok(box().includes('Theo đơn mẫu ' + A) && box().includes('Vòng vàng 10k size 15 &lt;b&gt;x&lt;/b&gt;') && !box().includes('<b>x</b>') && /14\.500\.000đ/.test(box()), 'khung đối chiếu hiện nội dung, đã khử mã');

  // 4) So tổng tiền + SĐT
  run('_co.items=[{ name:"Vòng", qty:1, price:14000000, discType:"amt", discValue:0 }]; _coSummary()');
  ok(/14\.000\.000đ khác đơn mẫu 14\.500\.000đ/.test(els['co-brief-diff'].innerHTML), 'lệch tổng → nhắc: ' + els['co-brief-diff'].innerHTML);
  run('_co.items[0].price=14500000; _coSummary()'); ok(/khớp đơn mẫu/.test(els['co-brief-diff'].innerHTML) && !/⚠/.test(els['co-brief-diff'].innerHTML), 'khớp (ship không tính vào so sánh)');
  run('_co.phone="0912000000"; _coSummary()'); ok(/Số điện thoại khác đơn mẫu/.test(els['co-brief-diff'].innerHTML), 'đổi SĐT → nhắc'); run('_co.phone="0943028399"');

  // 5) Bấm lại cùng đơn mẫu → giữ đơn đang soạn; đơn mẫu khác → hỏi
  await openList(A); await run(`_dmOpenOrder("${A}")`); ok(clicked === 2 && asked.length === 0 && run('_co.items.length') === 1, 'cùng đơn mẫu: mở lại, giữ nguyên');
  confirmAnswer = false; await run(`_dmOpenOrder("${B}")`); ok(asked.length === 1 && clicked === 2 && run('_co.brief.briefId') === A && run('_co.items.length') === 1, 'đơn khác đang soạn dở: hỏi, không đồng ý thì giữ');
  confirmAnswer = true;
  run('_co.busy=true'); await run(`_dmOpenOrder("${B}")`); ok(run('_co.brief.briefId') === A && /đang lưu một đơn/.test(els['xt-wrap-crmbriefs'].innerHTML), 'đang lưu → không thay'); run('_co.busy=false');

  // 6) Lưu: gửi fromBrief, đơn mẫu đổi trạng thái, doanh số đúng Sale
  await run('_coSave()'); await wait();
  const p = posts.filter(x => x.action === 'crmOrderSave').pop();
  ok(p && p.fromBrief === A && orders().length === 1 && orders()[0].saleName === 'Hoa' && orders()[0].createdBy === 'minh', 'lưu đơn có fromBrief: ' + run('_co.msg'));
  ok(briefs()[0].status === 'Đã lên đơn' && briefs()[0].orderId === orders()[0].orderId, 'đơn mẫu → Đã lên đơn + mã đơn');
  ok(box().includes('Đơn mẫu ' + A + ' → Đã lên đơn'), 'màn đã lưu báo đơn mẫu đã đổi');
  run('_coNew()'); ok(run('_co.brief') === null && run('_co.saleName') === 'Minh' && !/Theo đơn mẫu/.test(box()), 'đơn mới: bỏ liên kết, không giữ tên Sale của đơn mẫu: ' + run('_co.saleName'));
  await run('_co.phone="0943028399";_co.items=[{ name:"V", qty:1, price:1000, discType:"amt", discValue:0 }];_coSave()'); ok(!('fromBrief' in posts.filter(x => x.action === 'crmOrderSave').pop()), 'đơn thường không gửi fromBrief');

  // 7) Hai người cùng lên 1 đơn mẫu: máy chủ chặn đơn thứ 2
  run('_coNew()'); await openList(B); await run(`_dmOpenOrder("${B}")`); await wait();
  const first = server('duyen', 'crmOrderSave', { refKey: 'khac', fromBrief: B, order: { phone: '0912345678', items: [{ name: 'V', qty: 1, price: 1000 }] } }); ok(first.ok && first.briefConverted, 'người khác lên trước');
  const n = orders().length; as('minh', 'cs'); run('_co.items=[{ name:"V", qty:1, price:14500000, discType:"amt", discValue:0 }]'); await run('_coSave()'); await wait();
  ok(orders().length === n && run('_co.saved') === null && /da duoc len don/.test(run('_co.msg')) && run('_co.items.length') === 1, 'đơn thứ 2 bị từ chối, giữ nội dung: ' + run('_co.msg'));
  const C = mk(); server('hoa', 'crmBriefStatus', { briefId: C, status: 'Hủy', note: 'khách bỏ' });
  ok(/da huy/.test(server('minh', 'crmOrderSave', { refKey: 'c1', fromBrief: C, order: { phone: '0943028399', items: [{ name: 'V', qty: 1, price: 1000 }] } }).error || '') && orders().length === n, 'đơn mẫu đã hủy: không lên đơn');

  // 8) Rớt mạng sau khi máy chủ đã ghi → bấm lại: không tạo trùng, không báo nhầm
  const D = mk(); as('minh', 'cs'); run('_coNew()'); await openList(D); await run(`_dmOpenOrder("${D}")`); await wait();
  run('_co.items=[{ name:"V", qty:1, price:14500000, discType:"amt", discValue:0 }]'); lose = 1; await run('_coSave()'); await run('_coSave()'); await wait();
  ok(orders().length === n + 1 && run('_co.saved') && run('_co.briefMiss') === false && /→ Đã lên đơn/.test(box()), 'bấm lại cùng đơn: trả đơn cũ: ' + run('_co.msg'));
  console.log('ALL CRM BRIEF ORDER TESTS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
