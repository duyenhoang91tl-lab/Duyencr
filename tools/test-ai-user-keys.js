#!/usr/bin/env node
// Test KEY AI RIENG TUNG NGUOI (gas_v13.js: _aiUserKeyName_/_aiProviders_({username})/callAI_/aiKeyList_/aiKeySave_/aiKeyDelete_/aiKeyTest_).
// Chay: node tools/test-ai-user-keys.js -> "ALL AI-USER-KEY TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
function makeEnv(props) {
  const env = { props: Object.assign({}, props), calls: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
    UrlFetchApp: { fetch: (url, o) => { env.calls.push({ url, o }); const body = JSON.stringify(o || {}); const bad = /BADKEY/.test(body);
      return { getResponseCode: () => bad ? 401 : 200, getContentText: () => JSON.stringify(bad ? { error: 'x' } : { choices: [{ message: { content: 'ok' } }] }) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx.getSetting_ = k => env.props[k] || null;
  ctx.setSetting_ = (k, v) => { env.props[k] = v; return ctx.jsonOut_({ ok: true }); };
  ctx._sessUser_ = tok => tok === 'TOK-LAN' ? { username: 'Lan.Sale', name: 'Lan' } : (tok === 'TOK-MAI' ? { username: 'mai', name: 'Mai' } : null);
  ctx.readAIContext_ = () => ({ systemPrompt: 'SYS', products: [], faqs: [], combos: [] });
  ['_bannedWordsPromptBlock_', '_tkAiBlock_', '_tplPromptBlock_', '_plibAiBlock_', 'readFaqSheet_', 'readCTKMPromotions_', '_priceVariantsForPrompt_'].forEach(f => { ctx[f] = () => ''; });
  env.run = c => vm.runInContext(c, ctx); env.ctx = ctx; env.out = o => JSON.parse(o.getContent());
  env.post = (fn, d) => env.out(env.run(fn + '(' + JSON.stringify(d) + ')'));
  return env;
}
const TEAM = { apiGroq: 'TEAMGROQ-1234567890', apiGemini: 'TEAMGEMINI-1234567890' };

// 1) ten khoa an toan + bi chan ghi qua setSetting chung
let e = makeEnv(TEAM);
ok(e.run("_aiUserKeyName_('Lan.Sale','groq')") === 'apiUser_lan.sale_groq', 'ten khoa: chuan hoa chu thuong, bo ky tu la');
ok(e.run("_aiUserKeyName_('a/b c','x')") === 'apiUser_abc_x', 'ky tu / va khoang trang bi bo (khong dung duoc de chen khoa khac)');
ok(e.run("_isSensitiveSettingKey_('apiUser_lan_groq')") && e.run("_isSensitiveWriteKey_('apiUser_lan_groq')"), 'apiUser_* bi an khoi getSetting/audit VA bi chan ghi qua setSetting chung');

// 2) _aiProviders_: key ca nhan uu tien, nha khac van key chung; khong username = nhu cu
e = makeEnv(Object.assign({}, TEAM, { 'apiUser_lan.sale_groq': 'PERSONAL-GROQ-1234567' }));
let pv = e.run("_aiProviders_({ username: 'lan.sale' }).filter(function(p){return p.id==='groq'||p.id==='gemini'}).map(function(p){return [p.id,p.key,!!p.personal]})");
ok(JSON.stringify(pv.find(x => x[0] === 'groq')) === JSON.stringify(['groq', 'PERSONAL-GROQ-1234567', true]), 'co key ca nhan Groq -> dung key ca nhan (personal=true)');
ok(JSON.stringify(pv.find(x => x[0] === 'gemini')) === JSON.stringify(['gemini', 'TEAMGEMINI-1234567890', false]), 'nha khong co key ca nhan -> key chung cua team');
pv = e.run("_aiProviders_().filter(function(p){return p.id==='groq'}).map(function(p){return [p.key,!!p.personal]})");
ok(JSON.stringify(pv[0]) === JSON.stringify(['TEAMGROQ-1234567890', false]), 'khong truyen username -> key chung (hanh vi cu khong doi)');
pv = e.run("_aiProviders_({ username: 'mai' }).filter(function(p){return p.id==='groq'}).map(function(p){return p.key})");
ok(pv[0] === 'TEAMGROQ-1234567890', 'nguoi khac KHONG dung duoc key ca nhan cua Lan');

// 3) callAI_: co token -> goi bang key ca nhan; khong token / token la -> key chung
e = makeEnv(Object.assign({}, TEAM, { 'apiUser_lan.sale_groq': 'PERSONAL-GROQ-1234567', aiProviderOrder: 'groq' }));
let r = e.out(e.run("callAI_({ prompt: 'xin chao', token: 'TOK-LAN' })"));
ok(r.ok && e.calls.length === 1 && JSON.stringify(e.calls[0].o).indexOf('PERSONAL-GROQ-1234567') >= 0 && JSON.stringify(e.calls[0].o).indexOf('TEAMGROQ') < 0, 'callAI_ co token Lan -> goi Groq bang key ca nhan, khong dung key chung');
e.calls.length = 0; r = e.out(e.run("callAI_({ prompt: 'xin chao' })"));
ok(r.ok && JSON.stringify(e.calls[0].o).indexOf('TEAMGROQ-1234567890') >= 0, 'callAI_ khong token -> key chung (nhu cu)');
e.calls.length = 0; r = e.out(e.run("callAI_({ prompt: 'xin chao', token: 'TOK-HET-HAN' })"));
ok(r.ok && JSON.stringify(e.calls[0].o).indexOf('TEAMGROQ-1234567890') >= 0, 'token khong hop le -> van chay bang key chung (khong bi chan)');
e = makeEnv({ 'apiUser_lan.sale_groq': 'BADKEY-PERSONAL-12345', aiProviderOrder: 'groq' });
r = e.out(e.run("callAI_({ prompt: 'hi', token: 'TOK-LAN' })"));
ok(r.error && /Groq \(key ca nhan\) 401/.test(r.error) && r.error.indexOf('BADKEY') < 0, 'loi ghi ro "key ca nhan" + ma 401, khong lo key');

// 4) Luu / liet ke / xoa / thu
e = makeEnv(TEAM);
ok(e.post('aiKeySave_', { provider: 'groq', key: 'abcdefghij1234' }).code === 'AUTH', 'luu khong token -> AUTH');
ok(/Nha cung cap/.test(e.post('aiKeySave_', { token: 'TOK-LAN', provider: 'khongco', key: 'abcdefghij1234' }).error), 'nha khong co trong danh muc -> tu choi');
ok(!!e.post('aiKeySave_', { token: 'TOK-LAN', provider: 'groq', key: 'abc' }).error && !!e.post('aiKeySave_', { token: 'TOK-LAN', provider: 'groq', key: 'abc def ghi jkl mno' }).error, 'key qua ngan / co khoang trang -> tu choi');
let s = e.post('aiKeySave_', { token: 'TOK-LAN', provider: 'groq', key: '  gsk_PERSONALSECRET9999  ' });
ok(s.ok && e.props['apiUser_lan.sale_groq'] === 'gsk_PERSONALSECRET9999', 'luu OK (cat khoang trang 2 dau), dung khoa theo nguoi');
ok(JSON.stringify(s).indexOf('PERSONALSECRET') < 0, 'phan hoi luu khong chua nguyen key');
let L = e.post('aiKeyList_', { token: 'TOK-LAN' });
const g = L.providers.find(p => p.id === 'groq');
ok(L.ok && g.personal && g.team && g.personalMasked && JSON.stringify(L).indexOf('PERSONALSECRET9999') < 0 && JSON.stringify(L).indexOf('TEAMGROQ-1234567890') < 0, 'liet ke: bao co key ca nhan/team, chi hien da che, khong lo key nao');
ok(L.providers.every(p => typeof p.free === 'boolean' && p.keyUrl), 'liet ke co nhan free + link lay key');
ok(L.providers.every(p => p.defaultModel && p.model), 'liet ke co model hien tai + model mac dinh (UI admin biet khi nao model dang tuy chinh)');
L = e.post('aiKeyList_', { token: 'TOK-MAI' });
ok(!L.providers.find(p => p.id === 'groq').personal, 'nguoi khac khong thay key ca nhan cua Lan');
let t = e.post('aiKeyTest_', { token: 'TOK-LAN', provider: 'groq' });
ok(t.ok && t.personal && JSON.stringify(t).indexOf('gsk_') < 0, 'thu key ca nhan -> OK, khong tra key');
t = e.post('aiKeyTest_', { token: 'TOK-LAN', provider: 'groq', key: 'BADKEY-typed-123456' });
ok(t.ok === false && /ma 401/.test(t.error) && e.props['apiUser_lan.sale_groq'] === 'gsk_PERSONALSECRET9999', 'thu key vua go (sai) -> bao 401 va KHONG ghi de key da luu');
t = e.post('aiKeyTest_', { token: 'TOK-MAI', provider: 'cerebras' });
ok(/Chua co key/.test(t.error || ''), 'chua co key nao de thu -> bao ro');
let d = e.post('aiKeyDelete_', { token: 'TOK-LAN', provider: 'groq' });
ok(d.ok && !e.props['apiUser_lan.sale_groq'] && !e.post('aiKeyList_', { token: 'TOK-LAN' }).providers.find(p => p.id === 'groq').personal, 'xoa key ca nhan -> list bao khong con');
ok(e.run("_aiProviders_({ username: 'lan.sale' }).filter(function(p){return p.id==='groq'})[0].key") === 'TEAMGROQ-1234567890', 'sau khi xoa -> quay lai dung key chung');
// 4b) priceQa_ truyen token xuong callAI_ (Pancake AI "Hoi AI ve gia" dung key ca nhan)
e = makeEnv(TEAM);
let capTok = 'chua-goi';
e.ctx.priceAsk_ = () => ({ ok: true, found: true, text: 'x', unit: '' }); e.ctx._tkAiAnswer_ = () => ''; e.ctx._tkAiStripIntent_ = q => q;
e.ctx.callAI_ = d => { capTok = d.token; return e.ctx.jsonOut_({ ok: true, text: 'tra loi' }); };
e.run("priceQa_('gia nhan bac', 'TOK-LAN')");
ok(capTok === 'TOK-LAN', 'priceQa_(q, token) truyen token xuong callAI_');
capTok = 'chua-goi'; e.run("priceQa_('gia nhan bac')");
ok(capTok === '', 'priceQa_ khong token -> token rong (key chung nhu cu)');
ok(/priceQa_\(data\.q \|\| data\.prompt, data\.token\)/.test(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8')), 'doPost action priceQa truyen data.token');
// 4c) Cai dat AI chung cua team (aiProviderOrder / aiModel_*): CHI admin dang nhap duoc ghi qua doPost
e = makeEnv(TEAM);
e.ctx._sessUser_ = tok => tok === 'TOK-ADMIN' ? { username: 'duyen', role: 'admin' } : (tok === 'TOK-LAN' ? { username: 'lan', role: 'sale' } : null);
e.ctx._demoSessionUser_ = () => null; e.ctx._ntlNote_ = () => {}; e.ctx._enforceCheck_ = () => null;
const post = d => { try { return e.out(e.ctx.doPost({ postData: { contents: JSON.stringify(d) } })); } catch (x) { return { threw: String(x && x.message) }; } };
ok(e.run("_isAiAdminWriteKey_('aiProviderOrder') && _isAiAdminWriteKey_('aiModel_groq') && !_isAiAdminWriteKey_('aiProviderOrderX') && !_isAiAdminWriteKey_('closeRateThresholds')"), '_isAiAdminWriteKey_: chi aiProviderOrder + aiModel_*');
let w = post({ action: 'setSetting', key: 'aiProviderOrder', value: 'openai' });
ok(w.code === 'FORBIDDEN' && e.props.aiProviderOrder === undefined, 'khong token -> bi chan, khong ghi aiProviderOrder');
w = post({ action: 'setSetting', key: 'aiModel_groq', value: 'x', token: 'TOK-LAN' });
ok(w.code === 'FORBIDDEN' && e.props.aiModel_groq === undefined, 'sale (khong phai admin) -> bi chan, khong ghi aiModel_groq');
w = post({ action: 'setSetting', key: 'aiProviderOrder', value: 'groq,gemini', token: 'TOK-HET-HAN' });
ok(w.code === 'FORBIDDEN' && e.props.aiProviderOrder === undefined, 'token het han/la -> bi chan');
w = post({ action: 'setSetting', key: 'aiProviderOrder', value: 'groq,gemini', token: 'TOK-ADMIN' });
ok(!w.error && w.threw === undefined && e.props.aiProviderOrder === 'groq,gemini', 'admin dang nhap -> ghi duoc aiProviderOrder (' + JSON.stringify(w).slice(0, 80) + ')');
w = post({ action: 'setSetting', key: 'aiModel_groq', value: 'llama-x', token: 'TOK-ADMIN' });
ok(e.props.aiModel_groq === 'llama-x', 'admin ghi duoc aiModel_<nha>');
w = post({ action: 'setSetting', key: 'someOtherKey', value: '1', token: 'TOK-LAN' });
ok(w.code !== 'FORBIDDEN' && e.props.someOtherKey === '1', 'khoa khac khong bi anh huong (sale van ghi duoc nhu cu)');
// 5) dispatch co du 4 action
const src = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
['aiKeyList', 'aiKeySave', 'aiKeyDelete', 'aiKeyTest'].forEach(a => ok(new RegExp("action === '" + a + "'\\)\\s+return " + a + "_\\(data\\)").test(src), 'doPost co action ' + a));
console.log(fails ? '\nFAILED ' + fails : '\nALL AI-USER-KEY TESTS PASSED'); process.exit(fails ? 1 : 0);
