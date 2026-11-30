// Môi trường dùng chung cho test giao diện "Đơn các kênh": SERVER THẬT (gas_v13.js trên sheet giả trong RAM) + web (js/100-*) với DOM giả.
// Không phải file test (tên không bắt đầu bằng test-). Dùng: const W = require('./kenh-test-world').makeKenhWorld();
const fs = require('fs'), vm = require('vm'), path = require('path');
const root = path.join(__dirname, '..'), R = p => fs.readFileSync(path.join(root, p), 'utf8');
const fnSrc = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };

function makeServer(users) {
  const sheets = {};
  const mkSheet = () => ({ rows: [], getLastRow() { return this.rows.length; }, getMaxColumns() { return 30; }, getLastColumn() { return this.rows.reduce((m, r) => Math.max(m, r.length), 0); }, appendRow(r) { this.rows.push(r.slice()); }, deleteRow(r) { this.rows.splice(r - 1, 1); }, setFrozenRows() {},
    getRange(r, c, nr, nc) { const s = this; return { getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const x = s.rows[r - 1 + i] || [], row = []; for (let j = 0; j < nc; j++) row.push(x[c - 1 + j] === undefined ? '' : x[c - 1 + j]); o.push(row); } return o; },
      setValues(v) { for (let i = 0; i < v.length; i++) { s.rows[r - 1 + i] = s.rows[r - 1 + i] || []; for (let j = 0; j < v[i].length; j++) s.rows[r - 1 + i][c - 1 + j] = v[i][j]; } return this; }, setNumberFormat() { return this; }, setFontWeight() { return this; } }; } });
  const ss = { getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = mkSheet()) };
  const S = { user: users[0] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp,
    Logger: { log() {} }, LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {}, tryLock: () => true }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
    Utilities: { getUuid: () => 'x', formatDate: () => '261129120000' } };
  vm.createContext(ctx);
  vm.runInContext(R('gas_v13.js'), ctx, { filename: 'gas_v13.js' });
  ctx.SpreadsheetApp = { openById: () => ss };
  ctx._sessUser_ = () => S.user;
  ctx.readUsers_ = () => users;
  const call = (fn, action, d) => JSON.parse(ctx[fn](action, Object.assign({}, d, { token: 't' })).getContent());
  // Drive giả (chỉ khi test cần tải tệp)
  const useDrive = folder => { const f = Object.assign({ getId: () => 'FOLDER' }, folder);
    ctx.DriveApp = { Access: { ANYONE_WITH_LINK: 'L' }, Permission: { VIEW: 'V' }, getFolderById: () => f, getFoldersByName: () => ({ hasNext: () => false }), createFolder: () => f };
    ctx.Utilities.base64Decode = s => Array.from(Buffer.from(s, 'base64')); ctx.Utilities.newBlob = (bytes, mime, name) => ({ bytes, mime, name }); };
  return { S, sheets, ctx, users, useDrive, get: (a, p) => call('kenhDoGet_', a, p), post: (a, d) => call('kenhDoPost_', a, d) };
}

function makeKenhWorld() {
  const users = [{ username: 'hoa', name: 'Hoa', role: 'sale' }, { username: 'sep', name: 'Sếp', role: 'admin' }, { username: 'mai', name: 'Mai', role: 'cs' }, { username: 'nam', name: 'Nam', role: 'sale' }];
  const server = makeServer(users);
  const byName = u => users.find(x => x.username === u);
  const els = {}; const el = id => (els[id] = els[id] || { id, innerHTML: '', style: {}, value: '', textContent: '', focus() {}, setSelectionRange() {} });
  let modal = null; const posts = [], toasts = [], gets = [];
  const has = id => !!modal && modal.innerHTML.includes('id="' + id + '"');
  const doc = { getElementById: id => id === 'kn-modal' ? modal : (/^(knf|knd|knt|knc)-/.test(id) ? (has(id) ? el(id) : null) : null),
    createElement: () => ({ style: {}, innerHTML: '' }), body: { appendChild(o) { modal = o; o.parentNode = { removeChild() { modal = null; } }; } } };
  const w = { gsUrl: 'https://gs/exec', toast: m => toasts.push(m), registerExtraTab: () => {}, localStorage: { getItem: () => 'TOK' }, document: doc,
    currentUser: { name: 'Hoa', username: 'hoa' }, accounts: users.map(u => Object.assign({}, u)),
    Math, Date, Number, String, Object, JSON, isFinite, isNaN, setTimeout, console, encodeURIComponent, Promise, Array, parseInt, RegExp };
  w.fetch = async (u, o) => {
    if (o && o.method === 'POST') { const b = JSON.parse(o.body); posts.push(b); return { json: async () => server.post(b.action, b) }; }
    const q = Object.fromEntries(new URL(u).searchParams); gets.push(q); const r = server.get(q.action, q); return { json: async () => r };
  };
  w.window = w; vm.createContext(w);
  vm.runInContext(fnSrc(R('js/05-fn-saveeditphone.js'), 'normPhone'), w);
  fs.readdirSync(path.join(root, 'js')).filter(f => /^100-[a-z]-kenh-.*\.js$/.test(f)).sort().forEach(f => vm.runInContext(R('js/' + f), w, { filename: f }));
  const as = u => { server.S.user = byName(u); w.currentUser = { name: byName(u).name, username: u }; };
  const post = async (action, d, user) => { const keep = server.S.user; if (user) server.S.user = byName(user); const r = server.post(action, d); server.S.user = keep; return r; };
  return { w, server, run: c => vm.runInContext(c, w), flush: () => new Promise(r => setTimeout(r, 5)), modal: () => modal, posts, toasts, gets, as, post, el, R };
}
module.exports = { makeKenhWorld, makeServer };
