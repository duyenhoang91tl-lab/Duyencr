#!/usr/bin/env node
// Test DANH MUC NHA CUNG CAP AI (gas_v13.js: _aiProviderCatalog_/_aiProviders_/_aiAnthropic_/callAI_/_taCallAI_).
// Chay: node tools/test-ai-providers.js -> "ALL AI-PROVIDER TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
function makeEnv(props, fetchImpl) {
  const env = { props: props || {}, calls: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent,
    Logger: { log() {} },
    UrlFetchApp: { fetch: (url, o) => { env.calls.push({ url, o }); return fetchImpl(url, o); } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx.getSetting_ = k => env.props[k] || null;
  ctx.readAIContext_ = () => ({ systemPrompt: 'SYS', products: [], faqs: [], combos: [] });
  ['_bannedWordsPromptBlock_', '_tkAiBlock_', '_tplPromptBlock_', '_plibAiBlock_', 'readFaqSheet_', 'readCTKMPromotions_', '_priceVariantsForPrompt_'].forEach(f => { ctx[f] = () => ''; });
  env.run = c => vm.runInContext(c, ctx); env.ctx = ctx;
  env.out = o => JSON.parse(o.getContent());
  return env;
}
const resp = (code, body) => ({ getResponseCode: () => code, getContentText: () => JSON.stringify(body) });
const oai = t => resp(200, { choices: [{ message: { content: t } }] });

// 1) danh muc co du nha cung cap Duyen can + de xuat them
let e = makeEnv({});
const ids = e.run("_aiProviderCatalog_().map(function(c){return c.id})");
['openai', 'grok', 'gemini', 'anthropic', 'groq', 'cerebras', 'openrouter', 'deepseek', 'mistral', 'nvidia', 'sambanova'].forEach(i => ok(ids.includes(i), 'danh muc co ' + i));
ok(e.run("_aiProviderCatalog_().every(function(c){return /^api/.test(c.setting)})"), 'moi key nam o khoa Settings bat dau bang "api" (tu dong bi an khoi getSetting/audit)');
ok(e.run("_aiProviderCatalog_().every(function(c){return _isSensitiveSettingKey_(c.setting)})"), 'moi khoa key deu bi coi la nhay cam');

// 1b) goi FREE: day du, co link lay key, freeOnly loai nha tra phi, nha free luon dung truoc nha tra phi o thu tu mac dinh
const free = e.run("_aiProviderCatalog_().filter(function(c){return c.free}).map(function(c){return c.id})");
ok(['groq', 'cerebras', 'gemini', 'openrouter', 'mistral', 'nvidia', 'sambanova'].every(i => free.includes(i)) && !free.includes('openai') && !free.includes('anthropic') && !free.includes('grok') && !free.includes('deepseek'), 'danh dau free dung: ' + free);
ok(e.run("_aiProviderCatalog_().every(function(c){return /^https:\\/\\//.test(c.keyUrl)})"), 'moi nha co link lay key');
ok(e.run("_aiProviders_({freeOnly:true}).every(function(p){return p.free})") && e.run("_aiProviders_({freeOnly:true}).length") === free.length, 'freeOnly chi giu nha free');
ok(e.run("(function(){var l=_aiProviders_().map(function(p){return p.free});var i=l.indexOf(false);return l.slice(i).every(function(x){return !x})})()"), 'thu tu mac dinh: nha free truoc, nha tra phi sau');
// 2) mac dinh: dung tat ca nha co key, thu tu Groq truoc; nha khong key van co trong danh sach (de bao thieu)
e = makeEnv({ apiOpenAI: 'k1' });
let pv = e.run("_aiProviders_().map(function(p){return p.id+':'+(p.key?1:0)})");
ok(pv[0] === 'groq:0' && pv.includes('openai:1'), 'khong cau hinh thu tu -> thu tu mac dinh, openai co key');
// 3) aiProviderOrder: chi dung cac nha duoc chon, dung thu tu, bo id la
e = makeEnv({ aiProviderOrder: 'Grok, openai ,khongco,grok', apiGrok: 'g', apiOpenAI: 'o' });
pv = e.run("_aiProviders_().map(function(p){return p.id})");
ok(JSON.stringify(pv) === '["grok","openai"]', 'aiProviderOrder: chon + sap thu tu, bo id la/trung: ' + JSON.stringify(pv));
// 4) exclude + model override
e = makeEnv({ aiModel_openai: 'gpt-4.1-mini' });
ok(e.run("_aiProviders_().filter(function(p){return p.id==='openai'})[0].model") === 'gpt-4.1-mini', 'aiModel_<id> ghi de model');
ok(!e.run("_aiProviders_({exclude:['openrouter']}).some(function(p){return p.id==='openrouter'})"), 'exclude bo nha chi dinh');
// 5) legacy: geminiKey cu van la key cua Groq
e = makeEnv({ geminiKey: 'old' });
ok(e.run("_aiProviders_()[0].key") === 'old', 'geminiKey cu van duoc dung cho Groq (khong doi hanh vi cu)');

// 6) callAI_: chi goi nha duoc chon, dung URL + model + header; nha dau loi -> nha sau
e = makeEnv({ aiProviderOrder: 'openai,grok', apiOpenAI: 'sk-o', apiGrok: 'xai-g' }, (url) => /openai\.com/.test(url) ? resp(429, { e: 1 }) : oai('Chao chi'));
let o = e.out(e.run("callAI_({prompt:'khach hoi gia'})"));
ok(o.ok && o.text === 'Chao chi' && o.provider === 'Grok (xai)'.replace('xai', 'xAI'), 'OpenAI loi 429 -> tu chuyen sang Grok: ' + JSON.stringify(o));
ok(e.calls.length === 2 && /api\.openai\.com/.test(e.calls[0].url) && e.calls[0].o.headers.Authorization === 'Bearer sk-o' && JSON.parse(e.calls[0].o.payload).model === 'gpt-4o-mini', 'goi dung URL/key/model OpenAI truoc');
ok(/api\.x\.ai/.test(e.calls[1].url), 'goi Grok dung URL xAI');
// 7) khong co key o nha duoc chon -> bao thieu dung ten
e = makeEnv({ aiProviderOrder: 'openai' }, () => oai('x'));
o = e.out(e.run("callAI_({prompt:'a'})"));
ok(/apiOpenAI/.test(o.error) && e.calls.length === 0, 'thieu key: bao Settings apiOpenAI, khong goi mang: ' + o.error);

// 8) Claude: header + body + doc text
e = makeEnv({ aiProviderOrder: 'anthropic', apiAnthropic: 'sk-ant' }, () => resp(200, { content: [{ type: 'text', text: 'Xin ' }, { type: 'tool_use' }, { type: 'text', text: 'chao' }] }));
o = e.out(e.run("callAI_({prompt:'hi'})"));
ok(o.ok && o.text === 'Xin chao' && o.provider === 'Claude', 'Claude: ghep cac khoi text, bo khoi khac');
const c0 = e.calls[0], b0 = JSON.parse(c0.o.payload);
ok(c0.o.headers['x-api-key'] === 'sk-ant' && c0.o.headers['anthropic-version'] && b0.system.indexOf('SYS') === 0 && b0.messages[0].content === 'hi' && b0.max_tokens === 400, 'Claude: header x-api-key + system tach rieng + max_tokens');
// 9) Gemini van dung URL cu
e = makeEnv({ aiProviderOrder: 'gemini', apiGemini: 'gk' }, () => resp(200, { candidates: [{ content: { parts: [{ text: 'GG' }] } }] }));
o = e.out(e.run("callAI_({prompt:'a'})"));
ok(o.ok && o.text === 'GG' && /generativelanguage\.googleapis\.com.*key=gk/.test(e.calls[0].url), 'Gemini van chay dung nhu cu');
// 10) _taCallAI_ bo OpenRouter, dung token 6000
e = makeEnv({ apiOpenRouter: 'or' }, () => oai('x'));
let r = e.run("_taCallAI_('s','u')");
ok(!r.ok && e.calls.length === 0, '_taCallAI_ khong dung OpenRouter (model free nho)');
e = makeEnv({ aiProviderOrder: 'deepseek', apiDeepSeek: 'dk' }, () => oai('{"a":1}'));
r = e.run("_taCallAI_('s','u')");
ok(r.ok && JSON.parse(e.calls[0].o.payload).max_tokens === 6000, '_taCallAI_ dung nha duoc chon voi 6000 token');
console.log('\nALL AI-PROVIDER TESTS PASSED');
