#!/usr/bin/env node
// Test (jsdom) khoi "🔑 Key AI cua toi" o trang Cai dat Pancake AI (qua background: AIUSER_*/AIKEY_*) va Zalo AI (goi thang GAS) + zalo-content kem token vao ai/priceQa.
// Kiem: dang nhap -> danh sach nha (key cua toi truoc, FREE truoc), Luu/Thu/Xoa, o nhap khong giu key sau khi gui, key KHONG hien nguyen ve UI, het phien (AUTH) -> ve o dang nhap.
// Chay: node tools/test-ai-key-options.js -> "ALL AI-KEY-OPTIONS TESTS PASSED" (bo qua neu chua cai jsdom).
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: chua cai jsdom'); process.exit(0); }
const fs = require('fs'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const read = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const providers = () => ([
  { id: 'openai', name: 'OpenAI', free: false, keyUrl: 'https://platform.openai.com/api-keys', personal: false, team: true },
  { id: 'groq', name: 'Groq', free: true, keyUrl: 'https://console.groq.com/keys', personal: false, team: true },
  { id: 'gemini', name: 'Gemini', free: true, keyUrl: 'javascript:alert(1)', personal: true, personalMasked: 'AIzaSy***abcd', team: false },
]);
function page(html, js, chrome) {
  const dom = new JSDOM(html, { runScripts: 'outside-only', url: 'chrome-extension://x/options.html' }), w = dom.window;
  w.chrome = chrome(w); w.fetch = chrome.fetch;
  w.eval(js); w.document.dispatchEvent(new w.Event('DOMContentLoaded'));
  return w;
}
const txt = (w, sel) => [...w.document.querySelectorAll(sel)].map(e => e.textContent);
const btn = (w, label, within) => [...(within || w.document).querySelectorAll('button')].find(b => b.textContent === label);

(async () => {
  // ───────────── ZALO (goi thang GAS) ─────────────
  {
    const local = { ome_gas_url: 'https://script.google.com/macros/s/ABC/exec' }, calls = [];
    const mkChrome = w => ({ storage: { local: {
      get: (k, cb) => { const out = {}; (Array.isArray(k) ? k : Object.keys(k)).forEach(x => { if (x in local) out[x] = local[x]; }); cb && cb(out); },
      set: (o, cb) => { Object.assign(local, o); cb && cb(); }, remove: (k, cb) => { delete local[k]; cb && cb(); } }, sync: { get: (k, cb) => cb && cb({}) } }, runtime: {} });
    const chrome = mkChrome; chrome.fetch = async (u, o) => {
      const b = JSON.parse(o.body); calls.push(b);
      const j = (x) => ({ json: async () => x });
      if (b.action === 'webLogin') return j({ ok: true, token: 'TOK-Z', user: { username: 'thaomt', name: 'Thảo', role: 'cs' }, expiresInMs: 6048e5 });
      if (b.action === 'aiKeyList') return j({ ok: true, providers: providers() });
      if (b.action === 'aiKeyTest') return j({ ok: true, provider: b.provider, personal: true });
      return j({ ok: true, provider: b.provider, masked: 'x***y' });
    };
    const w = page(read('extension-zalo/zalo-options.html'), read('extension-zalo/zalo-options.js'), chrome);
    await sleep(20);
    ok(w.document.getElementById('aikLoggedOut').style.display !== 'none', 'Zalo: chua dang nhap -> hien o dang nhap');
    w.document.getElementById('aikUser').value = 'thaomt'; w.document.getElementById('aikPass').value = 'matkhau';
    w.document.getElementById('aikLogin').click(); await sleep(60);
    ok(local.ome_user_auth && local.ome_user_auth.token === 'TOK-Z' && !JSON.stringify(local).includes('matkhau'), 'Zalo: luu token phien, KHONG luu mat khau');
    ok(w.document.getElementById('aikPass').value === '', 'Zalo: xoa mat khau khoi o nhap');
    const names = txt(w, '#aikList b');
    ok(names.length === 3 && /Gemini/.test(names[0]) && /Groq/.test(names[1]) && /OpenAI/.test(names[2]), 'Zalo: key cua toi truoc, roi FREE, roi tra phi: ' + names.join('|'));
    ok(txt(w, '#aikList').join().includes('AIzaSy***abcd') && !w.document.getElementById('aikList').innerHTML.includes('javascript:'), 'Zalo: hien dang che; link khong https bi bo');
    const groq = [...w.document.querySelectorAll('#aikList > div')].find(d => /Groq/.test(d.textContent));
    ok(btn(w, 'Xoá', groq).style.display === 'none', 'Zalo: nha chua co key ca nhan -> an nut Xoa');
    btn(w, 'Lưu', groq).click(); await sleep(10);
    ok(/Dán key/.test(w.document.getElementById('aikMsg').textContent), 'Zalo: Luu khi o trong -> nhac dan key');
    groq.querySelector('input').value = 'gsk_abcdefghijklmnop'; btn(w, 'Thử', groq).click(); await sleep(60);
    const t = calls.filter(c => c.action === 'aiKeyTest').pop();
    ok(t && t.token === 'TOK-Z' && t.provider === 'groq' && t.key === 'gsk_abcdefghijklmnop', 'Zalo: Thu gui token + key vua go');
    ok(/dùng được/.test(w.document.getElementById('aikMsg').textContent), 'Zalo: bao ket qua Thu');
    const g2 = [...w.document.querySelectorAll('#aikList > div')].find(d => /Groq/.test(d.textContent));
    btn(w, 'Lưu', g2).click(); await sleep(80);
    const sv = calls.filter(c => c.action === 'aiKeySave').pop();
    ok(sv && sv.key === 'gsk_abcdefghijklmnop' && sv.token === 'TOK-Z', 'Zalo: Luu gui token + key');
    ok(![...w.document.querySelectorAll('#aikList input')].some(i => i.value), 'Zalo: o nhap khong giu key sau khi luu');
    ok(!w.document.documentElement.innerHTML.includes('gsk_abcdefghijklmnop'), 'Zalo: key khong nam tren trang');
    // het phien
    chrome.fetch = async () => ({ json: async () => ({ error: 'Can dang nhap.', code: 'AUTH' }) }); w.fetch = chrome.fetch;
    const g3 = [...w.document.querySelectorAll('#aikList > div')].find(d => /OpenAI/.test(d.textContent)); btn(w, 'Thử', g3).click(); await sleep(60);
    ok(!local.ome_user_auth && w.document.getElementById('aikLoggedOut').style.display !== 'none', 'Zalo: AUTH -> xoa phien, ve o dang nhap');
    // dang xuat
    local.ome_user_auth = { token: 'T', username: 'a', name: 'A', expiresAt: Date.now() + 1e6 }; w.fetch = async () => ({ json: async () => ({ ok: true, providers: [] }) });
    w.document.getElementById('aikLogout').click(); await sleep(20);
    ok(!local.ome_user_auth, 'Zalo: dang xuat xoa token');
  }
  // ───────────── PANCAKE (qua background) ─────────────
  {
    const sent = []; let loggedIn = false, authFail = false;
    const mkChrome = w => ({ runtime: { lastError: null, sendMessage: (m, cb) => { sent.push(m); setTimeout(() => cb(
      m.type === 'AIUSER_STATUS' ? { ok: true, data: loggedIn ? { loggedIn: true, name: 'Thảo', username: 'thaomt', expiresAt: Date.now() + 1e6 } : { loggedIn: false } }
      : m.type === 'AIUSER_LOGIN' ? (loggedIn = true, { ok: true, data: { name: 'Thảo' } })
      : m.type === 'AIUSER_LOGOUT' ? (loggedIn = false, { ok: true, data: { loggedIn: false } })
      : authFail ? { ok: true, data: { loggedIn: false } }
      : m.type === 'AIKEY_LIST' ? { ok: true, data: { loggedIn: true, providers: providers() } }
      : { ok: true, data: { loggedIn: true, ok: true } }), 0); } }, storage: { sync: { get: (k, cb) => cb && cb({}), set() {} }, local: { get: (k, cb) => cb && cb({}), set() {} } } });
    const chrome = mkChrome; chrome.fetch = async () => ({ json: async () => ({}) });
    const w = page(read('extension-pancake/pancake-options.html'), read('extension-pancake/pancake-options.js'), chrome);
    await sleep(30);
    ok(w.document.getElementById('aikLoggedOut').style.display !== 'none', 'Pancake: chua dang nhap -> o dang nhap');
    w.document.getElementById('aikUser').value = 'thaomt'; w.document.getElementById('aikPass').value = 'matkhau';
    w.document.getElementById('aikLogin').click(); await sleep(60);
    const lg = sent.find(m => m.type === 'AIUSER_LOGIN'); ok(lg && lg.payload.username === 'thaomt', 'Pancake: gui AIUSER_LOGIN');
    ok(w.document.getElementById('aikPass').value === '', 'Pancake: xoa mat khau khoi o nhap');
    const names = txt(w, '#aikList b'); ok(names.length === 3 && /Gemini/.test(names[0]) && /Groq/.test(names[1]), 'Pancake: sap xep key cua toi / FREE: ' + names.join('|'));
    ok(!w.document.getElementById('aikList').innerHTML.includes('javascript:'), 'Pancake: link khong https bi bo');
    const groq = [...w.document.querySelectorAll('#aikList > div')].find(d => /Groq/.test(d.textContent));
    groq.querySelector('input').value = 'gsk_abcdefghijklmnop'; btn(w, 'Lưu', groq).click(); await sleep(60);
    const sv = sent.filter(m => m.type === 'AIKEY_SAVE').pop();
    ok(sv && sv.payload.provider === 'groq' && sv.payload.key === 'gsk_abcdefghijklmnop' && !('token' in sv.payload), 'Pancake: Luu gui provider+key, KHONG co token (token o background)');
    ok(![...w.document.querySelectorAll('#aikList input')].some(i => i.value), 'Pancake: o nhap khong giu key');
    authFail = true; const g2 = [...w.document.querySelectorAll('#aikList > div')].find(d => /OpenAI/.test(d.textContent)); btn(w, 'Thử', g2).click(); await sleep(60);
    ok(w.document.getElementById('aikLoggedOut').style.display !== 'none' && /hết hạn/.test(w.document.getElementById('aikMsg').textContent), 'Pancake: het phien -> ve o dang nhap + bao');
  }
  // ───────────── zalo-content: kem token (cau truc) ─────────────
  {
    const zc = read('extension-zalo/zalo-content.js');
    ok(/function _zaiAiTokenField_\(\)/.test(zc) && /ome_user_auth/.test(zc), 'zalo-content: co _zaiAiTokenField_ doc ome_user_auth');
    ok(/action:'ai',prompt,withProducts:_useProducts, \.\.\.\(await _zaiAiTokenField_\(\)\)/.test(zc), 'zalo-content: action ai kem token');
    ok(/action:'priceQa', q, \.\.\.\(await _zaiAiTokenField_\(\)\)/.test(zc), 'zalo-content: priceQa kem token');
  }
  console.log('ALL AI-KEY-OPTIONS TESTS PASSED');
})().catch(e => { console.error('FAIL (exception):', e); process.exit(1); });
