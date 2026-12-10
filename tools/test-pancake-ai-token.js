#!/usr/bin/env node
// Test buoc 2b (Pancake): dang nhap CRM bang MOI vai tro -> token kem vao action 'ai' va 'priceQa' (key AI ca nhan); khong dang nhap -> khong kem token;
// aiKey* (list/save/delete/test) di qua background, token het han (code AUTH) -> xoa phien. Nap pancake-background.js THAT voi chrome/fetch gia.
// NGUYEN NHAN GOC: extension khong gui token nen backend luon dung key chung (key ca nhan khong bao gio duoc dung) va admin phai sua Settings cho tung nguoi.
// Chay: node tools/test-pancake-ai-token.js -> "ALL PANCAKE AI-TOKEN TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const root = path.join(__dirname, '..', 'extension-pancake');
const bg = fs.readFileSync(path.join(root, 'pancake-background.js'), 'utf8');
function load() {
  const env = { listeners: [], fetches: [], fetchImpl: null, local: {}, settings: { gasUrl: 'https://script.google.com/macros/s/ABC/exec' } };
  const noop = () => {};
  const area = store => ({
    get: (k, cb) => { const out = {}; const keys = k == null ? Object.keys(store()) : (typeof k === 'string' ? [k] : Object.keys(k)); keys.forEach(x => { if (x in store()) out[x] = store()[x]; }); if (typeof cb === 'function') cb(out); return Promise.resolve(out); },
    set: (o, cb) => { Object.assign(store(), o); if (typeof cb === 'function') cb(); return Promise.resolve(); },
    remove: (k, cb) => { delete store()[k]; if (typeof cb === 'function') cb(); return Promise.resolve(); } });
  const chrome = { runtime: { onInstalled: { addListener: noop }, onMessage: { addListener: fn => env.listeners.push(fn) }, openOptionsPage: noop, getURL: x => x },
    storage: { sync: area(() => env.settings), local: area(() => env.local) },
    alarms: { create: noop, onAlarm: { addListener: noop } }, action: { onClicked: { addListener: noop } }, tabs: {}, webRequest: {} };
  const ctx = { chrome, console, JSON, Promise, setTimeout, clearTimeout, URL, Date, Math, String, Number, Array, Object, RegExp, encodeURIComponent, importScripts: noop,
    fetch: async (u, o) => { env.fetches.push({ u, body: JSON.parse(o.body || '{}') }); return env.fetchImpl(JSON.parse(o.body || '{}')); } };
  ctx.self = ctx; vm.createContext(ctx); vm.runInContext(bg, ctx, { filename: 'pancake-background.js' });
  env.send = msg => new Promise(res => { const ret = env.listeners[0](msg, {}, res); if (ret !== true) res({ ok: false, error: 'khong xu ly' }); });
  return env;
}
(async () => {
  const e = load();
  const login = { ok: true, token: 'TOK-CS', user: { username: 'thaomt', name: 'Thảo', role: 'cs' }, expiresInMs: 6048e5 };
  e.fetchImpl = async b => ({ json: async () => (b.action === 'webLogin' ? login : b.action === 'priceQa' ? { ok: true, found: true, text: 'x' } : { ok: true, text: 'tra loi', provider: 'Groq' }) });

  // 1) chua dang nhap -> KHONG kem token (key chung nhu cu)
  let r = await e.send({ type: 'ASK_PRICE', payload: { q: 'giá nhẫn' } });
  ok(r.ok && e.fetches.at(-1).body.action === 'priceQa' && !('token' in e.fetches.at(-1).body), 'chua dang nhap: priceQa khong kem token: ' + JSON.stringify(e.fetches.at(-1)));
  r = await e.send({ type: 'AIUSER_STATUS' }); ok(r.ok && r.data.loggedIn === false, 'status: chua dang nhap');

  // 2) dang nhap vai tro cs (KHONG phai admin) van duoc
  r = await e.send({ type: 'AIUSER_LOGIN', payload: { username: 'thaomt', password: 'pw' } });
  ok(r.ok && r.data.name === 'Thảo', 'cs dang nhap duoc: ' + JSON.stringify(r));
  ok(!JSON.stringify(e.local).includes('"pw"') && !JSON.stringify(e.fetches.at(-1).body).includes('TOK'), 'khong luu mat khau');
  r = await e.send({ type: 'AIUSER_STATUS' }); ok(r.ok && r.data.loggedIn && r.data.username === 'thaomt' && !('token' in r.data), 'status khong tra token ra UI');
  r = await e.send({ type: 'AIUSER_LOGIN', payload: { username: '', password: '' } }); ok(!r.ok, 'thieu tai khoan -> loi');

  // 3) da dang nhap -> priceQa va ai deu kem token
  e.fetches.length = 0;
  await e.send({ type: 'ASK_PRICE', payload: { q: 'giá nhẫn' } });
  ok(e.fetches[0].body.token === 'TOK-CS', 'priceQa kem token');
  r = await e.send({ type: 'FETCH_SUGGESTION', payload: { platform: 'pancake', messages: [{ text: 'giá điếu', from: 'customer' }], tone: 'Thân thiện', custLines: [] } });
  const aiCall = e.fetches.find(f => f.body.action === 'ai');
  ok(aiCall && aiCall.body.token === 'TOK-CS', 'action ai kem token: ' + JSON.stringify(e.fetches.map(f => f.body.action)));

  // 4) aiKey*: token tu background, khong tu UI; thu 'key' chi gui khi Luu/Thu
  e.fetchImpl = async b => ({ json: async () => (b.action === 'aiKeyList' ? { ok: true, providers: [{ id: 'groq', name: 'Groq', free: true, personal: false, team: true }] } : { ok: true, provider: b.provider, masked: 'gsk_***' }) });
  e.fetches.length = 0;
  r = await e.send({ type: 'AIKEY_LIST' }); ok(r.ok && r.data.providers.length === 1 && e.fetches[0].body.token === 'TOK-CS' && !('key' in e.fetches[0].body), 'list kem token, khong key');
  r = await e.send({ type: 'AIKEY_SAVE', payload: { provider: 'groq', key: 'gsk_abcdefghijk', token: 'GIA' } });
  ok(e.fetches.at(-1).body.action === 'aiKeySave' && e.fetches.at(-1).body.key === 'gsk_abcdefghijk' && e.fetches.at(-1).body.token === 'TOK-CS', 'save: token that cua phien, khong nhan token tu UI');
  r = await e.send({ type: 'AIKEY_DELETE', payload: { provider: 'groq', key: 'khong-duoc-gui' } });
  ok(e.fetches.at(-1).body.action === 'aiKeyDelete' && !('key' in e.fetches.at(-1).body), 'delete khong gui key');

  // 5) token het han (AUTH) -> xoa phien, UI hien lai o dang nhap
  e.fetchImpl = async () => ({ json: async () => ({ error: 'Can dang nhap.', code: 'AUTH' }) });
  r = await e.send({ type: 'AIKEY_LIST' }); ok(r.ok && r.data.loggedIn === false, 'AUTH -> loggedIn:false');
  r = await e.send({ type: 'AIUSER_STATUS' }); ok(r.data.loggedIn === false, 'AUTH -> da xoa phien');
  r = await e.send({ type: 'AIKEY_LIST' }); ok(r.ok && r.data.loggedIn === false, 'khong dang nhap -> khong goi GAS');

  // 6) dang xuat; admin da dang nhap o muc Duyet mau van duoc dung token (fallback)
  await e.send({ type: 'AIUSER_LOGIN', payload: { username: 'thaomt', password: 'pw' } }).catch(() => {});
  e.fetchImpl = async b => ({ json: async () => (b.action === 'webLogin' ? login : { ok: true, found: true, text: 'x' }) });
  await e.send({ type: 'AIUSER_LOGIN', payload: { username: 'thaomt', password: 'pw' } });
  r = await e.send({ type: 'AIUSER_LOGOUT' }); ok(r.ok && r.data.loggedIn === false, 'dang xuat');
  e.fetches.length = 0; await e.send({ type: 'ASK_PRICE', payload: { q: 'giá nhẫn' } });
  ok(!('token' in e.fetches[0].body), 'dang xuat -> khong kem token');
  e.local.pkApprover = { token: 'TOK-ADMIN', username: 'duyenht', name: 'D', role: 'admin', expiresAt: Date.now() + 1e6 };
  e.fetches.length = 0; await e.send({ type: 'ASK_PRICE', payload: { q: 'giá nhẫn' } });
  ok(e.fetches[0].body.token === 'TOK-ADMIN', 'admin da dang nhap (Duyet mau) -> dung token admin');
  console.log('ALL PANCAKE AI-TOKEN TESTS PASSED');
})().catch(err => { console.error('FAIL (exception):', err); process.exit(1); });
