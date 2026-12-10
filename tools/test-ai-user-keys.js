#!/usr/bin/env node
// Test KEY AI RIENG TUNG NGUOI (gas_v13.js: _aiUserKeyName_/_aiProviders_({user})/aiKeyList_/aiKeySave_/callAI_).
// Chay: node tools/test-ai-user-keys.js -> "ALL AI-USER-KEY TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
function makeEnv(props, sessions) {
  const env = { props: props || {}, calls: [], sets: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
    UrlFetchApp: { fetch: (url, o) => { env.calls.push({ url, o }); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ choices: [{ message: { content: 'xin chao' } }] }) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx.getSetting_ = k => env.props[k] || null;
  ctx.setSetting_ = (k, v) => { env.sets.push([k, v]); env.props[k] = v; return ctx.jsonOut_({ ok: true }); };
  ctx._sessUser_ = t => (sessions || {})[t] || null;
  ctx.readAIContext_ = () => ({ systemPrompt: 'SYS', products: [], faqs: [], combos: [] });
  ['_bannedWordsPromptBlock_', '_tkAiBlock_', '_tplPromptBlock_', '_plibAiBlock_', 'readFaqSheet_', 'readCTKMPromotions_', '_priceVariantsForPrompt_'].forEach(f => { ctx[f] = () => ''; });
  env.run = c => vm.runInContext(c, ctx); env.ctx = ctx; env.out = o => JSON.parse(o.getContent());
  return env;
}
const S = { tokA: { username: 'Thuy', role: 'cs' }, tokB: { username: 'Huyen', role: 'cs' } };

// 1) ten khoa: chuan hoa chu thuong, bat dau 'api' => nhay cam
let e = makeEnv({}, S);
ok(e.run("_aiUserKeyName_(' Thuy ','groq')") === 'apiUser|thuy|groq', 'ten khoa ca nhan chuan hoa');
ok(e.run("_isSensitiveSettingKey_(_aiUserKeyName_('thuy','groq'))"), 'khoa ca nhan bi coi la nhay cam (an khoi getSetting/audit)');

// 2) uu tien key ca nhan > key chung; nguoi khac khong thay key cua minh
e = makeEnv({ apiGroq: 'SHARED-KEY-0001', 'apiUser|thuy|groq': 'PERSONAL-KEY-9999' }, S);
let g = u => e.run("(function(){var p=_aiProviders_(" + (u ? "{user:'" + u + "'}" : '') + ").filter(function(x){return x.id==='groq'})[0];return p.key+'/'+p.keySource})()");
ok(g('thuy') === 'PERSONAL-KEY-9999/personal', 'co key ca nhan -> dung key ca nhan');
ok(g('huyen') === 'SHARED-KEY-0001/shared', 'nguoi khac -> roi ve key chung');
ok(g('') === 'SHARED-KEY-0001/shared', 'khong biet nguoi goi -> key chung (hanh vi cu)');
e = makeEnv({}, S);
ok(g('thuy') === 'null/', 'khong co key nao -> rong');

// 3) aiKeySave: can dang nhap, chi luu cho chinh minh, validate, xoa bang key rong
e = makeEnv({}, S);
let o = e.out(e.run("aiKeySave_({provider:'groq',key:'gsk_abcdefghij1234'})"));
ok(o.code === 'AUTH' && e.sets.length === 0, 'chua dang nhap -> bi chan, khong ghi');
o = e.out(e.run("aiKeySave_({token:'tokA',provider:'groq',key:'gsk_abcdefghij1234'})"));
ok(o.ok && o.personalTail === '…1234' && !JSON.stringify(o).includes('gsk_abcdefghij'), 'luu OK, chi tra 4 ky tu cuoi');
ok(e.sets.length === 1 && e.sets[0][0] === 'apiUser|thuy|groq', 'ghi dung khoa cua chinh nguoi dang nhap');
o = e.out(e.run("aiKeySave_({token:'tokA',provider:'groq',key:'gsk_abcdefghij1234',user:'huyen',username:'huyen'})"));
ok(e.sets.every(s => s[0] === 'apiUser|thuy|groq'), 'bo qua truong user/username gui len: khong ghi ho nguoi khac');
ok(e.out(e.run("aiKeySave_({token:'tokA',provider:'khongco',key:'gsk_abcdefghij1234'})")).error, 'nha khong co trong danh muc -> loi');
ok(e.out(e.run("aiKeySave_({token:'tokA',provider:'groq',key:'ngan'})")).error, 'key qua ngan -> loi');
ok(e.out(e.run("aiKeySave_({token:'tokA',provider:'groq',key:'co khoang trang ben trong'})")).error, 'key co khoang trang -> loi');
o = e.out(e.run("aiKeySave_({token:'tokA',provider:'groq',key:''})"));
ok(o.ok && o.hasPersonal === false && e.props['apiUser|thuy|groq'] === '', 'key rong = xoa key ca nhan');

// 4) aiKeyList: khong lo key, bao dung nguon dang dung
e = makeEnv({ apiGroq: 'SHARED-KEY-0001', 'apiUser|thuy|gemini': 'PERSONAL-KEY-9999' }, S);
ok(e.out(e.run("aiKeyList_({})")).code === 'AUTH', 'aiKeyList can dang nhap');
o = e.out(e.run("aiKeyList_({token:'tokA'})"));
const by = id => o.providers.find(p => p.id === id);
ok(o.ok && o.providers.length === 11, 'liet ke du 11 nha');
ok(by('gemini').active === 'personal' && by('gemini').personalTail === '…9999', 'gemini: dang dung key ca nhan');
ok(by('groq').active === 'shared' && by('groq').hasShared && !by('groq').hasPersonal, 'groq: dang dung key chung');
ok(by('mistral').active === '' && by('groq').free === true && /^https:/.test(by('groq').keyUrl), 'nha chua co key; co nhan free + link lay key');
ok(!JSON.stringify(o).includes('PERSONAL-KEY') && !JSON.stringify(o).includes('SHARED-KEY'), 'KHONG lo nguyen key (ca nhan lan chung)');
o = e.out(e.run("aiKeyList_({token:'tokB'})"));
ok(o.providers.find(p => p.id === 'gemini').active === '', 'nguoi khac khong thay key ca nhan cua Thuy');

// 5) callAI_ that su dung key ca nhan cua nguoi goi (theo token)
e = makeEnv({ apiGroq: 'SHARED-KEY-0001', 'apiUser|thuy|groq': 'PERSONAL-KEY-9999' }, S);
o = e.out(e.run("callAI_({prompt:'chao shop', token:'tokA'})"));
ok(o.ok && e.calls[0].o.headers.Authorization === 'Bearer PERSONAL-KEY-9999', 'callAI_ voi token Thuy -> goi bang key ca nhan');
e.calls.length = 0;
o = e.out(e.run("callAI_({prompt:'chao shop', token:'tokB'})"));
ok(o.ok && e.calls[0].o.headers.Authorization === 'Bearer SHARED-KEY-0001', 'callAI_ voi token Huyen -> key chung');
e.calls.length = 0;
o = e.out(e.run("callAI_({prompt:'chao shop'})"));
ok(o.ok && e.calls[0].o.headers.Authorization === 'Bearer SHARED-KEY-0001', 'callAI_ khong token -> key chung (khong doi hanh vi cu)');

// 6) dinh tuyen doPost
ok(/action === 'aiKeyList'\s+\) ?return aiKeyList_|action === 'aiKeyList'\s*\)\s*return aiKeyList_\(data\)/.test(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8')), 'da noi action aiKeyList');
ok(/action === 'aiKeySave'\s*\)\s*return aiKeySave_\(data\)/.test(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8')), 'da noi action aiKeySave');
console.log('ALL AI-USER-KEY TESTS PASSED');
