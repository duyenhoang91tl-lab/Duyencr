#!/usr/bin/env node
// Test Node: TAI KHOAN TEST (role 'demo') PHIA WEB — dat danh tinh khong ep tab bao cao, va khong cho nao coi demo la admin.
// Bo sung cho tools/test-demo-scope-ui.js (loc khach + chan POST) va tools/test-demo-scope.js (may chu).
// NGUYEN NHAN GOC can test: js/14 tung ep demo chi con 5 tab bao cao; js/09, 11, 12, 67 tung coi demo ngang admin nen hien nut sua.
// Chay: node tools/test-demo-scope-web.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', 'js', f), 'utf8').replace(/\r\n/g, '\n');
const fn = (src, name) => { const i = src.indexOf('\nfunction ' + name + '('); if (i < 0) throw new Error('khong thay ham ' + name); const j = src.indexOf('\n}\n', i); return src.slice(i + 1, j + 3); };
let fails = 0;
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('  ok  ' + m); };

// ── 1) Dat danh tinh: khong ep tab, giu demo-mode ──
const cls = new Set(); const store = { ome_demo_token: 'T' };
const idn = {
  currentUser: null, _bootstrapAdmin: true, cskhData: {}, cskhMeta: {}, switched: 0,
  _roleBaseOf: (r) => r, _demoPurgeAndReload_: () => false, saveLS: () => {}, setTimeout: (f) => f(), switchTab: () => { idn.switched++; },
  localStorage: { getItem: (k) => store[k] || null, setItem: (k, v) => { store[k] = v; }, removeItem: (k) => { delete store[k]; } },
  document: { body: { classList: { add: (c) => cls.add(c), remove: (c) => cls.delete(c), contains: (c) => cls.has(c) } }, getElementById: () => null, querySelector: () => null }
};
vm.createContext(idn);
const full = fn(read('14-fn-aasplit.js'), '_applyAuthIdentity');
const cut = full.indexOf('if (typeof _applyUserTabPermissions');
vm.runInContext(full.slice(0, cut) + '}\n', idn);
idn._applyAuthIdentity({ username: 'tester', role: 'demo', names: ['salea'] });
// Tai khoan test v2: xem du cac man du lieu + bao cao + chat thu; khong co Team / Nhat ky / Up du lieu / chat khach that.
const P = idn.currentUser.perms || [];
ok(['overview', 'tab-kh', 'tab-schedule', 'tab-mydata', 'tab-teamchat', 'dashboard', 'salesreport', 'pancake'].every((id) => P.includes(id)), 'demo khong bi ep con 5 tab bao cao (co du man du lieu + chat thu)');
ok(['team', 'audit', 'uploaddata', 'tab-zaloai', 'tab-chat', 'tab-media', 'tab-task'].every((id) => !P.includes(id)), 'demo khong co Team/Nhat ky/Up du lieu/chat khach that');
ok(idn.switched === 0, 'demo khong bi tu chuyen sang Bao cao');
ok(cls.has('demo-mode'), 'van bat demo-mode (an nut quan tri)');
ok(idn.currentUser.role === 'demo' && idn.currentUser.names.join() === 'salea', 'giu role demo + sale duoc chon');
idn._applyAuthIdentity({ username: 'tester', role: 'demo', names: ['salea'], perms: ['tab-kh'] });
ok(String(idn.currentUser.perms) === 'tab-kh', 'perms admin dat rieng cho tai khoan test van duoc ton trong');
idn._applyAuthIdentity({ username: 'tester', role: 'demo', names: ['salea'], perms: ['tab-kh', 'team', 'audit'] });
ok(String(idn.currentUser.perms) === 'tab-kh', 'perms rieng khong mo them Team / Nhat ky cho tai khoan test');
idn._applyAuthIdentity({ username: 'tester', role: 'demo', names: ['salea'], perms: ['team'] });
ok(String(idn.currentUser.perms) === 'tab-kh', 'perms rieng khong giao: con Danh sach KH (khong thanh "khong gioi han")');

// ── 2) Khong cho nao coi demo la admin de hien nut sua ──
['09-fn-deleteteam.js', '11-fn-srload.js', '12-fn-rendersalesreporttabe.js', '67-pancake-namemap-modal.js'].forEach((f) => {
  ok(!/role\s*===?\s*'admin'\s*\|\|\s*[\w.]*role\s*===?\s*'demo'/.test(read(f)), f + ': demo khong duoc tinh la admin');
});

// ── 3) An cac man may chu khong phuc vu (Duyen chot 2026-11-28) ──
const s05 = read('05-fn-saveeditphone.js');
const els = {};
const mkEl = () => ({ style: { display: '' }, attrs: {}, classList: { contains: () => false }, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, removeAttribute(k) { delete this.attrs[k]; } });
const tab = { currentUser: null, _PERM_TAB_DEFS: ['tab-kh', 'tab-zaloai', 'tab-chat', 'tab-media', 'tab-teamchat', 'tab-task', 'uploaddata', 'salesreport'].map((id) => ({ id })),
  document: { querySelector: (q) => { const m = q.match(/data-bar-id="([^"]+)"/); return m ? (els[m[1]] || null) : null; } }, switchTab: () => {} };
['tab-kh', 'tab-zaloai', 'tab-chat', 'tab-media', 'tab-teamchat', 'tab-task', 'uploaddata', 'salesreport', 'stageboard', 'plib', 'kenhboard', 'ticket', 'crmorders', 'taodon', 'combo', 'crmbriefs'].forEach((id) => { els[id] = mkEl(); });
vm.createContext(tab);
const decl = s05.match(/\nvar _DEMO_HIDDEN_TABS_ = \[[^\]]*\];/);
const one = s05.match(/\nfunction _demoTabHidden_\(id\)\{[^\n]*\}/);
ok(!!decl && !!one, 'js/05 co danh sach man an cua tai khoan test');
vm.runInContext(decl[0] + one[0] + '\n' + fn(s05, '_tabAllowedForUser') + fn(s05, '_applyUserTabPermissions'), tab);
const HID = ['tab-zaloai', 'tab-chat', 'uploaddata', 'crmbriefs'];   // 29/11: Thu vien/Cong viec/Giai doan/Kho SP/Kenh/Ticket da MO LAI (chi xem, SDT che); con an: Zalo AI, Chat khach, Up du lieu
const OPENED_VIEW = ['tab-media', 'tab-task', 'stageboard', 'plib', 'kenhboard', 'ticket'];
tab.currentUser = { role: 'demo', perms: null };
tab._applyUserTabPermissions();
ok(HID.every((id) => els[id].style.display === 'none'), 'demo: 3 man khong dung duoc (Zalo AI, Chat khach, Up du lieu) van bi an');
ok(OPENED_VIEW.every((id) => els[id].style.display !== 'none'), 'demo: Thu vien, Cong viec, Giai doan, Kho SP, Don cac kenh, Ticket HIEN LAI (chi xem)');
ok(['tab-kh', 'salesreport', 'combo', 'tab-teamchat', 'crmorders', 'taodon'].every((id) => els[id].style.display !== 'none'), 'demo: Danh sach KH / Bao cao / Combo / Chat noi bo / Don CRM / Tao don van hien');
tab.currentUser = { role: 'demo', perms: ['tab-kh', 'tab-chat'] };
ok(tab._tabAllowedForUser('tab-chat') === false && tab._tabAllowedForUser('tab-kh') === true, 'demo: cap quyen rieng cung khong mo duoc man may chu khong phuc vu');
tab.currentUser = { role: 'cs', perms: null };
tab._applyUserTabPermissions();
ok(HID.every((id) => els[id].style.display !== 'none'), 'doi sang tai khoan thuong: cac man hien lai');
tab.currentUser = { role: 'cs', perms: ['tab-kh'] }; els.stageboard.style.display = '';
tab._applyUserTabPermissions();
ok(els.stageboard.style.display === '' && els['tab-chat'].style.display === 'none', 'tai khoan thuong co phan quyen rieng: hanh vi nhu cu');
// Man dang hien thi may chu phai phuc vu
const served = (fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8').match(/var DEMO_SESSION_EXTRA_GET_ = \[[\s\S]*?\];/) || [''])[0];
ok(['chatChannels', 'chatPoll', 'chatHistory', 'crmOrders'].every((a) => served.includes("'" + a + "'")), 'may chu phuc vu Chat thu + Don CRM cho tai khoan test');
// Neu may chu mo action doc cho 1 man dang an thi phai nghi lai danh sach
const gas = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const lists = (gas.match(/var DEMO_ALLOWED_GET_ = \{[\s\S]*?\};/) || [''])[0] + (gas.match(/var DEMO_SESSION_EXTRA_GET_ = \[[\s\S]*?\];/) || [''])[0];
const viewList = (gas.match(/var DEMO_VIEW_GET_ = \{[\s\S]*?\};/) || [''])[0];
const stillHiddenOpened = ['pkChatInbox', 'pkChat', 'pkChatConv', 'pkChatFind'].filter((a) => new RegExp('\\b' + a + '\\b').test(lists + viewList));
ok(lists.length > 100 && stillHiddenOpened.length === 0, 'Chat khach Pancake (tin nhan tho cua moi khach) van KHONG mo cho tai khoan test: ' + stillHiddenOpened.join(','));
const needView = ['mlibList', 'tasks', 'stageBoard', 'plibList', 'kenhBoard', 'kenhOrder', 'ticketList'].filter((a) => !new RegExp('\\b' + a + '\\b').test(viewList));
ok(needView.length === 0, 'may chu mo (DEMO_VIEW_GET_) action doc cua cac man da hien lai: thieu ' + needView.join(','));
// May chu tu choi quyen khong duoc hien khung "Apps Script ban cu"
const s07 = read('07-openassignmodal.js');
let banner = 0;
const asg = { gsUrl: 'u', assignHistory: [], _assignBackendOK: true, console: { warn() {} }, toast: () => {}, showAssignBackendWarning: () => { banner++; }, fetch: async () => ({ json: async () => ({ error: 'x', code: 'FORBIDDEN' }) }) };
vm.createContext(asg);
const pull = s07.slice(s07.indexOf('\nasync function pullAssignHistory('), s07.indexOf('\n}\n', s07.indexOf('\nasync function pullAssignHistory(')) + 3);
vm.runInContext(pull + fn(s07, '_checkAssignResp'), asg);
(async () => {
  await asg.pullAssignHistory(); asg._checkAssignResp('{"error":"x","code":"FORBIDDEN"}');
  ok(banner === 0, 'may chu tu choi quyen: khong hien khung Copy Apps Script');
  asg._checkAssignResp('{"error":"Unknown action"}');
  ok(banner === 1, 'backend cu that su: van canh bao nhu truoc');
  if (fails) { console.error(fails + ' FAIL'); process.exit(1); }
  console.log('ALL DEMO WEB SCOPE TESTS PASSED');
})();
