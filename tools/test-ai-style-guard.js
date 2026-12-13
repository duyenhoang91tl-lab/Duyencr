#!/usr/bin/env node
// Test Buoc 3 AI: khoi GIONG VAN luon nap + vi du mau da duyet (khi khong khop mau nao) + CHAN TU CAM O DAU RA (_aiGuardBanned_ trong callAI_).
// Chay: node tools/test-ai-style-guard.js -> "ALL AI-STYLE-GUARD TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok   ' + m); };
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
function makeEnv(o) {
  o = o || {};
  const env = { calls: [], cachePuts: 0 };
  const store = {};
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, RegExp, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
    CacheService: { getScriptCache: () => ({ get: k => (k in store ? store[k] : null), put: (k, v) => { env.cachePuts++; store[k] = v; } }) },
    UrlFetchApp: { fetch: (url, p) => { env.calls.push(JSON.parse(p.payload)); const r = o.replies.shift(); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ choices: [{ message: { content: r } }] }) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
  const props = { apiGroq: 'k', aiProviderOrder: 'groq' };
  ctx.getSetting_ = k => props[k] || null;
  ctx.readAIContext_ = () => ({ systemPrompt: 'BASE', products: [], faqs: [], combos: [] });
  ['_bannedWordsPromptBlock_', '_tkAiBlock_', '_plibAiBlock_', 'readFaqSheet_', 'readCTKMPromotions_', '_vtAiBlock_'].forEach(f => { ctx[f] = () => ''; });
  ctx.readExternalProductSheet_ = () => ''; ctx.readDriveKnowledgeFolder_ = () => '';
  ctx.readMessageTemplates_ = () => o.templates || [];
  ctx._tplPromptBlock_ = () => o.tplBlock || '';
  ctx._cvBannedCompiled_ = () => ctx._cvCompile_(o.banned || [], '');
  env.run = c => vm.runInContext(c, ctx); env.out = x => JSON.parse(x.getContent());
  return env;
}
const T = (id, topic, content, status) => ({ id, topic, product: '', nhom: '', status: status || 'approved', content });
const long = s => s + ' — em tư vấn chi tiết cho chị nhé, chị cần em hỗ trợ thêm gì không ạ?';

// ── A. KHOI GIONG VAN ──
let e = makeEnv({ templates: [T('6', 'nháp', long('mẫu chờ duyệt'), 'pending'), T('7', 'ngắn', 'Dạ ạ'), T('1', 'chào hỏi', long('Dạ em chào chị ạ')), T('2', 'chào hỏi', long('Dạ chào chị, em là CS shop')), T('3', 'báo giá', long('Dạ giá bên em như bảng giá chị ạ')), T('4', 'chốt đơn', long('Dạ chị chốt đơn giúp em nhé')), T('5', 'bảo hành', long('Dạ bên em bảo hành 12 tháng'))] });
let sys = e.run("_buildAISystemPrompt_('khach hoi chung chung', false)");
ok(sys.includes('GIỌNG VĂN BẮT BUỘC') && sys.includes('MỘT bước dẫn dắt'), 'luôn có khối giọng văn + dẫn dắt khách, không cần bật Tra cứu SP');
ok(sys.includes('VÍ DỤ GIỌNG VĂN CỦA TEAM') && sys.includes('Dạ em chào chị ạ'), 'không khớp mẫu nào → kèm ví dụ mẫu đã duyệt');
ok((sys.match(/Vi du \d/g) || []).length === 3, 'tối đa 3 ví dụ');
ok(!sys.includes('Dạ chào chị, em là CS shop'), 'mỗi chủ đề chỉ 1 mẫu (đa dạng): mẫu thứ 2 cùng chủ đề "chào hỏi" bị bỏ');
ok(!sys.includes('mẫu chờ duyệt') && !sys.includes('Dạ ạ'), 'không lấy mẫu chưa duyệt / mẫu quá ngắn');
const puts = e.cachePuts; e.run("_buildAISystemPrompt_('hoi tiep', false)"); ok(e.cachePuts === puts, 'ví dụ được cache (lần 2 không đọc lại sheet)');
e = makeEnv({ templates: [T('1', 'chào hỏi', long('Dạ em chào chị ạ'))], tplBlock: 'Mau 1 (Tra xanh):\nnoi dung khop' });
sys = e.run("_buildAISystemPrompt_('tra xanh', false)");
ok(sys.includes('GIỌNG VĂN BẮT BUỘC') && !sys.includes('VÍ DỤ GIỌNG VĂN CỦA TEAM'), 'đã khớp mẫu sản phẩm → chỉ giữ hướng dẫn giọng văn, không thêm ví dụ lặp');
e = makeEnv({ templates: [] });
sys = e.run("_buildAISystemPrompt_('x', false)");
ok(sys.includes('GIỌNG VĂN BẮT BUỘC') && !sys.includes('VÍ DỤ'), 'chưa có mẫu nào → vẫn chạy, chỉ có hướng dẫn');
e = makeEnv({}); e.run("readMessageTemplates_ = function(){ throw new Error('sheet loi'); }");
ok(e.run("_buildAISystemPrompt_('x', false)").includes('GIỌNG VĂN BẮT BUỘC'), 'đọc mẫu lỗi không làm hỏng prompt');

// ── B. CHAN TU CAM DAU RA ──
const banned = [{ tuCam: 'cam kết', thayThe: 'hỗ trợ' }, { tuCam: 'chữa khỏi', thayThe: '' }];
// B1: sạch -> không gọi lại
e = makeEnv({ banned, replies: ['Dạ sản phẩm này rất được ưa chuộng ạ.'] });
let o = e.out(e.run("callAI_({prompt:'khach hoi'})"));
ok(o.ok && !o.rewritten && !o.bannedHits && e.calls.length === 1, 'câu sạch: 1 lần gọi, không cờ');
// B2: dính -> viết lại 1 lần và sạch
e = makeEnv({ banned, replies: ['Em cam kết hiệu quả ạ.', 'Em hỗ trợ chị tận tình ạ.'] });
o = e.out(e.run("callAI_({prompt:'khach hoi'})"));
ok(o.ok && o.text === 'Em hỗ trợ chị tận tình ạ.' && o.rewritten === true && !o.bannedHits && e.calls.length === 2, 'dính từ cấm → tự viết lại 1 lần, trả bản sạch');
ok(JSON.stringify(e.calls[1]).includes('TỪ CẤM') && JSON.stringify(e.calls[1]).includes('cam kết') && JSON.stringify(e.calls[1]).includes('VIẾT LẠI TOÀN BỘ'), 'lần viết lại nêu đúng từ cấm đã dính');
// B3: viết lại vẫn dính -> thay bằng từ thay thế
e = makeEnv({ banned, replies: ['Em cam kết nhé.', 'Em CAM KẾT chắc chắn ạ.'] });
o = e.out(e.run("callAI_({prompt:'khach hoi'})"));
ok(o.ok && o.text === 'Em hỗ trợ chắc chắn ạ.' && !o.bannedHits && e.calls.length === 2 && o.rewritten === true, 'viết lại vẫn dính → thay bằng "thay thế" (không phân biệt hoa/thường), không gọi lần 3');
// B4: không có từ thay thế -> giữ nguyên + báo cờ
e = makeEnv({ banned, replies: ['Thuốc này chữa khỏi bệnh ạ.', 'Vẫn chữa khỏi ạ.'] });
o = e.out(e.run("callAI_({prompt:'khach hoi'})"));
ok(o.ok && JSON.stringify(o.bannedHits) === '["chữa khỏi"]', 'không có từ thay thế → trả bannedHits để client cảnh báo, không chặn câu trả lời');
// B5: viết lại bị lỗi mạng -> dùng thay thế trên bản gốc
e = makeEnv({ banned, replies: ['Em cam kết ạ.', ''] });
e.run("UrlFetchApp.fetch = (function(orig){ var n=0; return function(u,p){ n++; if(n===2) return {getResponseCode:function(){return 500},getContentText:function(){return 'x'}}; return orig(u,p); }; })(UrlFetchApp.fetch)");
o = e.out(e.run("callAI_({prompt:'khach hoi'})"));
ok(o.ok && o.text === 'Em hỗ trợ ạ.' && !o.rewritten, 'lần viết lại lỗi 500 → vẫn thay thế được trên bản gốc, không văng lỗi');
// B6: tra loi noi bo CRM / tra gia KHONG bi quet
e = makeEnv({ banned, replies: ['Em cam kết nhé.'] });
e.run("_crmAskSystemPrompt_ = function(){ return 'CRM'; }");
o = e.out(e.run("callAI_({prompt:'doanh thu?', crmAsk:true})"));
ok(o.ok && o.text === 'Em cam kết nhé.' && e.calls.length === 1 && !o.bannedHits, 'crmAsk không quét từ cấm (không phải tin gửi khách)');
// B7: bộ từ cấm rỗng / lỗi -> không ảnh hưởng
e = makeEnv({ banned: [], replies: ['Em cam kết nhé.'] });
o = e.out(e.run("callAI_({prompt:'a'})")); ok(o.ok && o.text === 'Em cam kết nhé.' && e.calls.length === 1, 'chưa có từ cấm → không quét');
e = makeEnv({ banned, replies: ['Em cam kết nhé.'] }); e.run("_cvBannedCompiled_ = function(){ throw new Error('x'); }");
o = e.out(e.run("callAI_({prompt:'a'})")); ok(o.ok && o.text === 'Em cam kết nhé.', 'đọc từ cấm lỗi → vẫn trả lời bình thường');
console.log('\nALL AI-STYLE-GUARD TESTS PASSED');
