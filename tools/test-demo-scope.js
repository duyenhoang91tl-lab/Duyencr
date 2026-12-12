#!/usr/bin/env node
// Test Node: TAI KHOAN TEST (role 'demo') bi gioi han theo sale da chon, chi XEM, khong lay duoc ma GAS. Khong goi mang that.
// NGUYEN NHAN GOC can test: demo di nhanh rieng bang demoToken dung chung -> khong loc theo sale; POST chi bi chan khi kem truong demo.
// Chay: node tools/test-demo-scope.js -> "ALL DEMO SCOPE TESTS PASSED" neu dat.
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const fn = name => { const i = src.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('khong thay ham ' + name); const j = src.indexOf('\n}\n', i); return src.slice(i + 1, j + 3); };
const varLine = name => { const i = src.indexOf('\nvar ' + name + ' ='); if (i < 0) throw new Error('khong thay bien ' + name); const j = src.indexOf(';\n', i); return src.slice(i + 1, j + 2); };
let fails = 0;
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('  ok  ' + m); };

// ── du lieu gia ──
const OWN = { '0911000001': 'salea', '0911000002': 'saleb', '0911000003': 'salea', '0911000004': 'QUAY' };
for (let i = 10; i < 22; i++) OWN['09110000' + i] = 'salea';   // 12 khach nua cua salea => tong salea = 14 (> 5 dong cat cu)
const users = {
  tester: { username: 'tester', name: 'Test', names: ['salea'], role: 'demo', active: true },
  nosale: { username: 'nosale', name: '', names: [], role: 'demo', active: true },
  csuser: { username: 'csuser', name: 'CS', names: ['salea'], role: 'cs', active: true }
};
const tokOf = u => 'TOK:' + u;
let settings = {}, cacheStore = {}, coreCalls = [], coreFixture = {};
const jsonOut_ = o => ({ getContent: () => JSON.stringify(o), _o: o });
const ctx = {
  Logger: { log() {} },
  CacheService: { getScriptCache: () => ({ get: k => cacheStore[k] ?? null, put: (k, v) => { cacheStore[k] = v; }, remove: k => { delete cacheStore[k]; } }) },
  jsonOut_,
  getSetting_: k => settings[k] ?? '',
  normPhone_: p => String(p || '').replace(/\D/g, ''),
  _normTxt_: t => String(t || '').toLowerCase().replace(/\s+/g, ''),
  _scopeNameKey_: t => String(t || '').toLowerCase().replace(/[^a-z0-9]/g, ''),
  _sessVerify_: t => (String(t).indexOf('TOK:') === 0 ? { u: String(t).slice(4) } : null),
  _sessUser_: t => (String(t).indexOf('TOK:') === 0 ? (users[String(t).slice(4)] || null) : null),
  _leadMonths_: () => [], _scopeAssignIndex_: () => ({}), _userAliasGroups_: () => ({}),
  _viewExtraNames_: () => ({ sale: true, names: ['QUAY'] }),   // neu demo bi cong them ten nay thi se thay khach 0911000004 => test phai bat duoc
  _scopeNamesForPhone_: ph => { const o = {}; const n = OWN[String(ph).replace(/\D/g, '')]; if (n) o[n] = 1; return o; },
  _scopePhoneSet_: (user, allowed) => { const s = {}; Object.keys(OWN).forEach(ph => { if (allowed[OWN[ph]]) s[ph] = 1; }); return s; },
  doGetCore_: e => { coreCalls.push(e.parameter.action); return jsonOut_(coreFixture[e.parameter.action] || {}); }
};
vm.createContext(ctx);
const code = [
  varLine('SCOPE_ACTIONS_'), varLine('SCOPE_LIST_ACTIONS_'), varLine('SCOPE_LIST_KEY_'),
  varLine('DEMO_MAX_ROWS_'),
  src.slice(src.indexOf('var DEMO_ALLOWED_GET_ ='), src.indexOf('function _secEq_(')),
  src.slice(src.indexOf('var DEMO_CLIP_KEYS_'), src.indexOf('function _secEq_(')),
  fn('_demoSrcOf_'), fn('_demoClipPerSource_'),
  src.slice(src.indexOf('var DEMO_PHONE_KEY_RE_'), src.indexOf('function _demoMaskPhone_(')),
  fn('_demoMaskPhone_'), fn('_demoMaskText_'), varLine('DEMO_PHONE_STR_RE_'), fn('_demoMaskDeep_'), fn('_demoClip_'),
  src.slice(src.indexOf('var DEMO_SESSION_EXTRA_GET_'), src.indexOf('// Dang nhap tai khoan test: kiem tra user role "demo"')),
  fn('_scopeSameNameKeys_'), fn('_scopeVerdict_'), fn('_scopeAllowedNames_'), fn('_scopeHit_'), fn('_scopeFilterObj_'),
  fn('doGet'), fn('doPost'), fn('_chatAccess_'), fn('_chatListFor_'), fn('_crmReadOnlyErr_'), fn('crmOrderDoPost_'),
  varLine('DEMO_POST_OK_'), varLine('CHAT_GET_ACTIONS_'), varLine('CRM_ORDER_GET_ACTIONS_')
].join('\n');
vm.runInContext(code, ctx);

const get = (action, token, extra) => { coreCalls = []; const p = Object.assign({ action, token }, extra || {}); const r = ctx.doGet({ parameter: p }); return JSON.parse(r.getContent()); };

// doGet/doPost can cac ham cong khac: gia lap "khong lam gi" de di den nhanh cua minh
Object.assign(ctx, {
  _adminKeyOk_: () => false, _isSensitiveSettingKey_: () => false, _demoTokenOk_: () => false, _ntlReport_: () => ({}),
  _ntlNote_() {}, _enforceCheck_: () => null, _featureGate_: () => null, _ownerGate_: () => null, _scopeGate_: () => null, _scopeListServe_: () => null,
  _cfgGate_: () => null, _usersWriteAuth_: () => ({ ok: true }), _isSensitiveWriteKey_: () => false, _AUDIT_TOKEN_: '',
  demoLogin_: () => jsonOut_({}), webLogin_: () => jsonOut_({}), _secEq_: (a, b) => a === b,
  doPostCore_: () => { postCore = true; return jsonOut_({ ok: true, wrote: true }); }
});
// Moi bang action GET theo tinh nang (X_GET_ACTIONS_) ma doGet tham chieu deu gia lap rong: them tinh nang moi khong lam do khung test nay.
(fn('doGet').match(/\b[A-Z0-9_]+_GET_ACTIONS_\b/g) || []).forEach(n => { if (ctx[n] === undefined) ctx[n] = {}; });
// Tuong tu cho bang action GHI ma doPost / crmOrderDoPost_ tham chieu (30/11: CRM_BRIEF_POST_ACTIONS_ cua Don mau lam do ca khung test).
((fn('doPost') + fn('crmOrderDoPost_')).match(/\b[A-Z0-9_]+_POST_ACTIONS_\b/g) || []).forEach(n => { if (ctx[n] === undefined) ctx[n] = {}; });
let postCore = false, earnCalls = 0, savedRows = [], lastNorm = null;
Object.assign(ctx, {
  chatDoGet_: (a) => jsonOut_({ ok: true, chat: a }), crmOrderDoGet_: (a) => jsonOut_({ ok: true, crmOrders: true }),
  _chatCustomChannels_: () => [], _chatActiveUsers_: () => [], CRM_STOCK_PREFIX_: 'CRM|',
  _khoAuth_: d => { const u = users[String(d.token).slice(4)]; return u ? { user: u } : { err: jsonOut_({ error: 'AUTH' }) }; },
  _crmOrderNormalize_: o => { lastNorm = { order: Object.assign({ total: 100, paid: 0, items: [], phone: '0911000001' }, o) }; return lastNorm; },
  _khoWithLock_: f => f(), _roleBase_: r => r, _crmReadAll_: () => [], _crmStr_: v => String(v || ''), _crmNum_: v => Number(v) || 0,
  _vnYmd_: () => '20261127', _crmNextOrderId_: () => 'CRM1', loyaltySync_: () => ({}), loyaltyState_: () => ({}), _loyaltyRedeem_: () => ({ points: 0 }),
  _loyaltyAppend_() {}, _crmRedeemKey_: () => 'k', SH_LOYALTY_: 'x', LOYALTY_HEADERS_: [], SH_CRM_ORDER_: 'o',
  CRM_ORDER_HEADERS_: ['orderId', 'note', 'createdBy', 'pointsUsed'],
  getSheet_: () => ({ getLastRow: () => 1, getRange: () => ({ setNumberFormat() {}, setValues: r => { savedRows.push(r[0]); } }) }),
  _loyaltyCrmEarn_: () => { earnCalls++; return { points: 5 }; }, _loyaltyUndoApply_() {}, crmOrderSaleShares_: () => ({ bySale: [], total: 0, lines: [] }), _crmOverpaidErr_: () => '', _crmDispatchOnCreate_: () => null   // B6: crmOrderSave trả saleShares; 1/12: chặn chuyển khoản thừa (không liên quan phạm vi demo)
});
const post = body => { postCore = false; const r = ctx.doPost({ postData: { contents: JSON.stringify(body) } }); return JSON.parse(r.getContent()); };

// 1) Loc theo sale da chon: customers chi tra khach cua salea, KHONG cat 5 dong, KHONG thay khach ten Quay (ten cong them)
coreFixture.customers = { rows: Object.keys(OWN).map(ph => ({ phone: ph, cs: OWN[ph] })), careStatus: { x: 1 } };
let r = get('customers', tokOf('tester'));
ok(Array.isArray(r.rows) && r.rows.length === 14, 'customers: tra du 14 khach cua salea (khong bi cat 5 dong): ' + (r.rows && r.rows.length));
ok(r.rows.every(x => OWN[x.phone] === 'salea'), 'customers: chi co khach cua sale da chon (khong co saleb / QUAY)');
ok(r.careStatus && r.careStatus.x === 1 && r._demoScoped === true, 'customers: giu truong khac + danh dau _demoScoped');
ok(r.rows[0].phone === '0911000001', 'customers: SDT KHONG bi che mac dinh (de tra cuu/mo ho so duoc)');
// 2) Chua chon sale nao => khong thay khach nao
r = get('customers', tokOf('nosale'));
ok(Array.isArray(r.rows) && r.rows.length === 0, 'tai khoan test chua chon sale: danh sach rong');
// 3) orders/careLeads/reminders loc theo SDT cung quy tac
coreFixture.orders = { orders: [{ phone: '0911000001' }, { phone: '0911000002' }, { phone: '0911000003' }] };
r = get('orders', tokOf('tester'));
ok(r.orders.length === 2 && r.orders.every(o => o.phone !== '0911000002'), 'orders: loc theo SDT cua sale da chon');
coreFixture.reminders = { reminders: [{ phone: '0911000002' }, { phone: '0911000001' }] };
r = get('reminders', tokOf('tester'));
ok(r.reminders.length === 1 && r.reminders[0].phone === '0911000001', 'reminders: loc theo sale');
// 4) Tra cuu 1 SDT
coreFixture.lookup = { ok: true, care: { phone: 'x' } };
r = get('lookup', tokOf('tester'), { phone: '0911000001' });
ok(r.ok === true, 'lookup SDT trong pham vi: duoc');
r = get('lookup', tokOf('tester'), { phone: '0911000002' });
ok(r.code === 'FORBIDDEN', 'lookup SDT cua sale khac: bi tu choi');
r = get('lookup', tokOf('tester'), { phone: '0911000002', via: 'search' });
ok(r.code === 'FORBIDDEN', 'lookup SDT ngoai pham vi + via=search: VAN bi tu choi (tai khoan test khong co ngoai le tra cuu)');
r = get('lookup', tokOf('tester'), { phone: '0911000004' });
ok(r.code === 'FORBIDDEN', 'lookup khach ten Quay (chi thuoc nhom cong them): bi tu choi => demo khong duoc cong ten Quay/CSKH');
r = get('donOrdersByPhone', tokOf('tester'), { phone: '0911000002' });
ok(r.code === 'FORBIDDEN', 'donOrdersByPhone ngoai pham vi: bi tu choi');
r = get('cskhDetail', tokOf('tester'), {});
ok(r.code === 'FORBIDDEN', 'cskhDetail khong co phone: bi tu choi');
// 5) cskhDuyenLite: so tong/ten khach khong SDT cua ca cong ty khong lo
coreFixture.cskhDuyenLite = { ok: true, rows: [{ phone: '0911000001' }, { phone: '0911000002' }], total: 134000, noPhone: 99, noPhoneSample: ['Nguyen Van A'] };
r = get('cskhDuyenLite', tokOf('tester'));
ok(r.rows.length === 1 && r.total === 1 && r.noPhone === 0 && r.noPhoneSample.length === 0, 'cskhDuyenLite: total=so dong da loc, khong lo noPhoneSample');
// 6) Action khong cho phep: ma GAS, tac vu, hop thu, thao luan...
['getGasSource', 'ntlReport', 'saveTask', 'saveSingle', 'dedupeCare', 'runFollowUpScan', 'audit', 'pkChatInbox', 'donDaily', 'donPhones', 'staffOverview', 'profileGet', 'notifications', 'kpiCommitList'].forEach(a => {
  coreCalls = [];
  const x = get(a, tokOf('tester'));
  ok(!!x.error && coreCalls.length === 0, 'GET ' + a + ': bi chan (' + (x.code || 'can adminKey') + ') va KHONG chay xu ly');
});
// 6b) 29/11: cac man chi XEM (Cong viec, Giai doan, Kenh, Ticket, Kho SP, Thu vien) duoc mo, SDT LUON bi che (khong can demoMaskPhone), man nhay cam van chan
settings.demoMaskPhone = '';
coreFixture.tasks = { tasks: [{ id: 't1', title: 'Goi khach 0912345678', note: 'khach 0912345678 hen', customerPhone: '0912345678' }] };
r = get('tasks', tokOf('tester'));
ok(!r.error && r._demo === true && r.tasks.length === 1 && r.tasks[0].customerPhone === '0912340000' && r.tasks[0].note === 'khach 0912340000 hen', 'tasks: xem duoc, SDT trong truong va trong cau chu bi che du demoMaskPhone tat: ' + JSON.stringify(r.tasks && r.tasks[0]));
['ticketList', 'kenhBoard', 'kenhOrder', 'taskComments', 'plibList', 'plibFolderImages', 'mlibList', 'taskFlows', 'taskRequests'].forEach(a => {
  coreFixture[a] = { ok: true, items: [{ phone: '0987654321', name: 'A' }] };
  const x = get(a, tokOf('tester'));
  ok(!x.error && x.items && x.items[0].phone === '0987650000' && x.items[0].name === 'A', 'GET ' + a + ': mo cho tai khoan test, SDT bi che, ten giu nguyen');
});
// Giai doan / nhac viec: ep theo sale duoc chon, KHONG tin tham so names cua trinh duyet
coreFixture.stageBoard = { ok: true, stages: [] };
let capturedNames = null; const prevCore = ctx.doGetCore_;
ctx.doGetCore_ = e => { capturedNames = e.parameter.names; return prevCore(e); };
get('stageBoard', tokOf('tester'), { names: 'AI_DO_KHAC|NGUOI_LA' });
ok(capturedNames !== 'AI_DO_KHAC|NGUOI_LA' && !/NGUOI_LA/.test(capturedNames) && capturedNames.length > 0, 'stageBoard: names bi GHI DE bang cac sale duoc chon (nhan duoc: ' + capturedNames + ')');
get('todayTasks', tokOf('tester'), { names: 'AI_DO_KHAC' });
ok(!/AI_DO_KHAC/.test(capturedNames), 'todayTasks: cung ep theo sale duoc chon');
ctx.doGetCore_ = prevCore;
['pkChat', 'pkChatConv', 'saveTask', 'taskAdvance', 'plibUpload', 'kenhSave', 'ticketSave', 'uploadData'].forEach(a => { coreCalls = []; const x = get(a, tokOf('tester')); ok(!!x.error && coreCalls.length === 0, 'GET ' + a + ': van chan (chat khach / thao tac ghi)'); });
// 6c) Thu vien: tai khoan test chi XEM — quet Drive va moi thao tac ghi deu bi chan (_mlibUser_ da cho role demo qua, nen CHOT nay la lop bao ve duy nhat)
coreCalls = []; const scan = get('plibDriveScan', tokOf('tester'));
ok(!!scan.error && coreCalls.length === 0, 'GET plibDriveScan: bi chan');
['mlibUpload', 'mlibAddDrive', 'mlibSaveTpl', 'mlibDelete', 'plibUpload', 'plibDelete', 'plibInfoSave', 'plibLinkSave'].forEach(a => {
  const x = post({ action: a, token: tokOf('tester') });
  ok(x.code === 'FORBIDDEN' && postCore === false, 'POST ' + a + ' voi token test: bi chan, khong ghi');
});
// 7) Bao cao tong hop van xem duoc nhung chi tiet bi cat 5 dong + che SDT
coreFixture.salesReportA = { total: 123, ordersDetail: Array.from({ length: 8 }, (_, i) => ({ phone: '09123456' + String(10 + i), source: 'fb' })) };
r = get('salesReportA', tokOf('tester'));
ok(r.total === 123 && r.ordersDetail.length === 5 && r._demo === true, 'bao cao A: so tong day du, chi tiet cat con 5 dong');
ok(r.ordersDetail.every(x => /0000$/.test(x.phone)), 'bao cao A: SDT trong chi tiet bi che (du lieu khong loc duoc theo sale)');
// 8) Che SDT bat bang Settings demoMaskPhone=1
settings.demoMaskPhone = '1';
r = get('customers', tokOf('tester'));
ok(r.rows.every(x => /0000$/.test(x.phone)), 'demoMaskPhone=1: SDT danh sach bi che');
settings.demoMaskPhone = '';
// 9) Tai khoan thuong khong bi anh huong
r = get('customers', tokOf('csuser'));
ok(coreCalls.indexOf('customers') !== -1 && !r._demoScoped, 'tai khoan CS thuong: KHONG di nhanh test');
// 10) POST: tai khoan test khong ghi duoc, KE CA khi bo truong demo, chi gui token phien
r = post({ action: 'saveSingle', token: tokOf('tester'), phone: '0911000001' });
ok(r.code === 'FORBIDDEN' && postCore === false, 'POST saveSingle voi token test (khong co truong demo): bi chan, khong chay doPostCore_');
r = post({ action: 'setSetting', token: tokOf('tester'), key: 'x', value: 'y' });
ok(r.code === 'FORBIDDEN' && postCore === false, 'POST setSetting voi token test: bi chan');
r = post({ action: 'setGasSource', token: tokOf('tester') });
ok(postCore === false, 'POST setGasSource voi token test: khong chay (ngoai ra con can adminKey)');
r = post({ action: 'saveSingle', token: tokOf('csuser'), phone: '0911000001' });
ok(postCore === true && r.wrote === true, 'POST cua tai khoan CS thuong van ghi binh thuong');
// 11) Lay ma GAS: khong adminKey thi tai khoan test khong lay duoc (nhanh demo chan truoc; thuong chan boi adminKey)
r = get('getGasSource', tokOf('tester'), { adminKey: 'doan' });
ok(!!r.error && coreCalls.length === 0, 'getGasSource kem adminKey doan mo: bi chan, khong tra ma nguon');

// 12) CHAT THU: tai khoan test CHI vao kenh demo-test, khong thay nhan vien, khong tao DM
let ch = ctx._chatAccess_({ username: 'tester', role: 'demo' }, 'demo-test', []);
ok(ch && ch.id === 'demo-test', 'chat: tai khoan test vao duoc kenh demo-test');
ok(ctx._chatAccess_({ username: 'tester', role: 'demo' }, 'general', []) === null && ctx._chatAccess_({ username: 'tester', role: 'demo' }, 'team:abc', []) === null, 'chat: tai khoan test KHONG vao kenh chung/team');
ok(ctx._chatAccess_({ username: 'csuser', role: 'cs', team: '' }, 'demo-test', []) === null, 'chat: nhan vien thuong KHONG thay kenh demo-test');
ok(JSON.stringify(ctx._chatListFor_({ username: 'tester', role: 'demo' }).map(x => x.id)) === '["demo-test"]', 'chat: danh sach kenh cua tai khoan test chi co demo-test');
r = post({ action: 'chatSend', token: tokOf('tester'), channel: 'demo-test', text: 'hi' });
ok(postCore === true, 'POST chatSend cua tai khoan test duoc di qua');
['chatDelete', 'chatCreateChannel', 'chatUpdateChannel', 'saveOrders', 'crmOrderStatus', 'crmOrderStockRetry', 'saveSingle'].forEach(a => {
  r = post({ action: a, token: tokOf('tester'), demo: 'x' });
  ok(r.error && postCore === false, 'POST ' + a + ' cua tai khoan test van bi chan');
});
r = get('chatHistory', tokOf('tester'), { channel: 'demo-test' });
ok(r.chat === 'chatHistory', 'GET chatHistory di qua nhanh chat');
r = get('crmOrders', tokOf('tester'));
ok(r.crmOrders === true, 'GET crmOrders di qua (pham vi do crmOrderDoGet_ quyet)');
const _crmStub = ctx.crmOrderDoGet_;
ctx.crmOrderDoGet_ = () => jsonOut_({ ok: true, orders: [{ orderId: 'CRM1', phone: '0911222333', note: 'goi 0911222333' }] });
r = get('crmOrders', tokOf('tester'));
ok(r.orders[0].phone === '0911222333', 'crmOrders: mac dinh khong che SDT o may chu (nhu cac danh sach khac)');
settings.demoMaskPhone = '1';
r = get('crmOrders', tokOf('tester'));
ok(r.orders[0].phone === '0911220000' && r.orders[0].note === 'goi 0911220000', 'demoMaskPhone=1: SDT trong Don CRM cung bi che');
settings.demoMaskPhone = ''; ctx.crmOrderDoGet_ = _crmStub;
r = get('getSettings', tokOf('tester'), { keys: 'promoConfig' });
ok(coreCalls.indexOf('getSettings') !== -1, 'GET getSettings cho phep (khoa nhay cam da loc san)');
// 13) DON THU
let res = JSON.parse(ctx.crmOrderDoPost_('crmOrderSave', { token: tokOf('tester'), order: { note: 'abc' }, pointsUse: 50 }).getContent());
ok(res.ok === true && /^\[TEST/.test(savedRows[0][1]) && savedRows[0][3] === 0, 'don thu: ghi chu bat dau [TEST], khong dung diem');
ok(earnCalls === 0 && res.pointsEarned === 0, 'don thu: KHONG tich diem cho khach');
earnCalls = 0; savedRows = [];
res = JSON.parse(ctx.crmOrderDoPost_('crmOrderSave', { token: tokOf('csuser'), order: { note: 'abc' } }).getContent());
ok(res.ok === true && savedRows[0][1] === 'abc' && earnCalls === 1, 'don cua tai khoan thuong: khong doi (khong [TEST], van tich diem)');

console.log(fails ? '\n' + fails + ' TEST FAIL' : '\nALL DEMO SCOPE TESTS PASSED');
process.exit(fails ? 1 : 0);
