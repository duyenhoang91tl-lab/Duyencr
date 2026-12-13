#!/usr/bin/env node
// Khung "⚙ Cài đặt AI cho cả team (Admin)" trong cửa sổ 🔑 (js/38-pro-dock.js): thứ tự/chọn nhà/model -> Settings aiProviderOrder + aiModel_<id>.
// Chạy: NODE_PATH=<nơi có jsdom> node tools/test-ai-admin-settings.js
let JSDOM; try { JSDOM = require('jsdom').JSDOM; } catch (e) { console.log('SKIP: cần jsdom (NODE_PATH)'); process.exit(0); }
const fs = require('fs');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const dom = new JSDOM('<body></body>', { url: 'https://crm.test/', runScripts: 'outside-only' }), w = dom.window;
w.localStorage.setItem('ome_sess_token', 'TOK1');
w.eval(fs.readFileSync('js/33-pro-profile.js', 'utf8') + '\n' + fs.readFileSync('js/38-pro-dock.js', 'utf8') + '\nwindow.X={proAdmRows_,proAdmCollect_,proAdmHtml_,proAdmSave_,proAdmClick_};');
const X = w.X;
const P = [{ id: 'groq', name: 'Groq', free: true, model: 'openai/gpt-oss-120b', defaultModel: 'openai/gpt-oss-120b' },
  { id: 'gemini', name: 'Gemini', free: true, model: 'gemini-flash-latest', defaultModel: 'gemini-flash-latest' },
  { id: 'openai', name: 'OpenAI', free: false, model: 'gpt-4o-mini', defaultModel: 'gpt-4o-mini' },
  { id: 'mistral', name: 'Mistral', free: true, model: 'mistral-large', defaultModel: 'mistral-small-latest' }];
const J = x => JSON.stringify(x);
// 1) hàng: order rỗng = tất cả bật theo thứ tự danh mục; có order = chỉ nhà trong đó, đúng thứ tự, còn lại tắt xếp sau; id lạ bị bỏ
let R = X.proAdmRows_(P, '');
ok(R.map(r => r.id).join() === 'groq,gemini,openai,mistral' && R.every(r => r.on), 'order rỗng: tất cả bật theo danh mục');
R = X.proAdmRows_(P, 'Gemini, groq;khongco');
ok(R.map(r => r.id + (r.on ? '+' : '-')).join() === 'gemini+,groq+,openai-,mistral-', 'có order: đúng thứ tự, nhà ngoài danh sách tắt, id lạ bỏ');
// 2) collect
const row = (id, on, model, p) => ({ id, on, model, defaultModel: P.find(x => x.id === id).defaultModel, loadedModel: P.find(x => x.id === id).model });
let c = X.proAdmCollect_([row('groq', false), row('gemini', false)], '');
ok(c.error && /ít nhất 1/.test(c.error), 'không chọn nhà nào -> báo lỗi (tránh lưu rỗng = bật cả nhà trả phí)');
c = X.proAdmCollect_([row('gemini', true, 'gemini-flash-latest'), row('groq', true, 'openai/gpt-oss-120b'), row('openai', false, 'gpt-4o-mini'), row('mistral', true, 'mistral-large')], 'groq,gemini');
ok(c.order === 'gemini,groq,mistral' && c.orderChanged === true && c.models.length === 0, 'thứ tự mới ghi đúng; model không đổi -> không ghi');
c = X.proAdmCollect_([row('groq', true, 'openai/gpt-oss-120b'), row('gemini', true, 'gemini-flash-latest')], 'groq,gemini');
ok(c.orderChanged === false && c.models.length === 0, 'không đổi gì -> không có việc để lưu');
c = X.proAdmCollect_([row('groq', true, 'llama-x'), row('mistral', true, 'mistral-small-latest')], 'groq');
ok(J(c.models) === J([{ key: 'aiModel_groq', value: 'llama-x' }, { key: 'aiModel_mistral', value: '' }]), 'model đổi -> ghi; model trả về mặc định -> ghi rỗng (quay về mặc định)');
c = X.proAdmCollect_([row('groq', true, '   ')], 'groq');
ok(c.models.length === 0, 'ô model để trống khi đang dùng mặc định -> không có gì để ghi');
c = X.proAdmCollect_([row('mistral', true, '  ')], 'mistral');
ok(J(c.models) === J([{ key: 'aiModel_mistral', value: '' }]), 'xoá trống model đang tuỳ chỉnh -> ghi rỗng (về mặc định)');
// 3) DOM: ▲▼, chỉ dùng nhà FREE, lưu
w.document.body.innerHTML = X.proAdmHtml_(P, 'groq,gemini');
const root = w.document.getElementById('pro-adm');
const ids = () => Array.from(root.querySelectorAll('.pro-adm-row')).map(e => e.getAttribute('data-id') + (e.querySelector('.pro-adm-on').checked ? '+' : '-')).join();
ok(ids() === 'groq+,gemini+,openai-,mistral-', 'HTML dựng đúng thứ tự + trạng thái tích');
const btn = (id, act) => root.querySelector('.pro-adm-row[data-id="' + id + '"] [data-adm="' + act + '"]');
X.proAdmClick_('u', root, btn('gemini', 'up'), null);
ok(ids() === 'gemini+,groq+,openai-,mistral-', '▲ đưa gemini lên đầu');
X.proAdmClick_('u', root, btn('gemini', 'up'), null);
ok(ids() === 'gemini+,groq+,openai-,mistral-', '▲ ở đầu bảng không đổi');
X.proAdmClick_('u', root, btn('mistral', 'down'), null);
ok(ids() === 'gemini+,groq+,openai-,mistral-', '▼ ở cuối bảng không đổi');
root.querySelector('.pro-adm-row[data-id="openai"] .pro-adm-on').checked = true;
X.proAdmClick_('u', root, root.querySelector('[data-adm="free"]'), null);
ok(ids() === 'gemini+,groq+,openai-,mistral+', 'nút "Chỉ dùng nhà FREE": bật nhà free, tắt nhà trả phí');
(async () => {
  const calls = [];
  const f = async (u, o) => { calls.push(JSON.parse(o.body)); return { json: async () => ({ ok: true }) }; };
  root.querySelector('.pro-adm-row[data-id="groq"] .pro-adm-model').value = 'llama-x';
  let r = await X.proAdmSave_('https://gas/x', root, f);
  ok(r === true && calls.length === 2 && calls[0].action === 'setSetting' && calls[0].key === 'aiProviderOrder' && calls[0].value === 'gemini,groq,mistral' && calls[1].key === 'aiModel_groq' && calls[1].value === 'llama-x' && calls[0].token === 'TOK1', 'Lưu: ghi aiProviderOrder + aiModel_groq qua setSetting kèm token');
  ok(/Đã lưu/.test(root.querySelector('#pro-adm-msg').textContent), 'báo đã lưu');
  calls.length = 0; r = await X.proAdmSave_('https://gas/x', root, f);
  ok(r === true && calls.length === 0 && /Không có thay đổi/.test(root.querySelector('#pro-adm-msg').textContent), 'Lưu lần 2 không đổi gì -> không gọi server');
  root.querySelectorAll('.pro-adm-on').forEach(e => e.checked = false);
  r = await X.proAdmSave_('https://gas/x', root, f);
  ok(r === false && calls.length === 0, 'bỏ tích hết -> chặn, không gọi server');
  root.querySelector('.pro-adm-row[data-id="groq"] .pro-adm-on').checked = true;
  const fErr = async () => ({ json: async () => ({ error: 'Khong duoc ghi' }) });
  r = await X.proAdmSave_('https://gas/x', root, fErr);
  ok(r === false && /Không lưu được/.test(root.querySelector('#pro-adm-msg').textContent), 'server báo lỗi -> hiện lỗi, không báo đã lưu');
  // 4) nguồn: khung admin chỉ dựng khi role admin
  const src = fs.readFileSync('js/38-pro-dock.js', 'utf8');
  ok(/currentUser\.role === 'admin'\) \{[^}]*aiProviderOrder/.test(src.replace(/\n/g, ' ')), 'khung cài đặt team chỉ nạp khi currentUser.role === admin');
  console.log(bad ? '\nFAILED ' + bad : '\nALL AI-ADMIN-SETTINGS TESTS PASSED'); process.exit(bad ? 1 : 0);
})();
