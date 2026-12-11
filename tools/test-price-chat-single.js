#!/usr/bin/env node
// Test: AI tra loi khach tu tra gia khi TIN CUOI cua khach ngan + co y hoi gia ma chi co 1 tu co nghia (vd "giá điếu"),
// va priceQa truyen token dang nhap sang callAI_ (key AI ca nhan).
// NGUYEN NHAN GOC: _buildAISystemPrompt_ goi _priceVariantsForPrompt_(userMsg) KHONG allowSingle (de tin 1 tu nhu "vàng"/"ok" khong keo bang gia vao prompt) nen
// "giá điếu" chi con 1 tu co nghia -> khong du nguong 2 tu -> AI khong co bang gia. Nay chi cho phep 1 tu tren TIN CUOI cua khach khi co y hoi gia.
// Chay: node tools/test-price-chat-single.js -> "ALL PRICE-CHAT-SINGLE TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const R = (ten, cl, size, gia) => ({ 'Tên sản phẩm': ten, 'Chất liệu': cl, 'Kiểu/Size': size, 'Giá thường': gia });
const rows = [
  R('HẠT ĐỒNG ĐIẾU LAM THỦY', 'BẠC 925', '', 990), R('HẠT ĐỒNG ĐIẾU HỒNG', 'BẠC 925', '', 890),
  R('VÒNG CUỐN 3', 'NGỌC BÍCH', 'SIZE 1', 4550), R('LẮC TỲ HƯU THIÊN LỘC', 'BẠC', '', 9250),
  R('LẮC NGỌC TAM HỶ', 'BẠC', '', 9150), R('LẮC HỒ LY', 'BẠC', '', 7000), R('LẮC CỎ 4 LÁ', 'BẠC', '', 1200),
];
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, RegExp, parseInt, isNaN, isFinite, encodeURIComponent,
  Logger: { log() {} }, PropertiesService: { getScriptProperties: () => ({ getProperty: () => null, setProperty() {}, getProperties: () => ({}) }) },
  CacheService: { getScriptCache: () => ({ get: k => (k === 'price_catalog_v4' ? JSON.stringify(rows) : null), put() {}, putAll() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) },
  Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
// _buildAISystemPrompt_ doc sheet AIContext/FAQ... -> stub cac ham doc du lieu khac, chi giu logic gia
['readAIContext_', '_bannedWordsPromptBlock_', 'readFaqSheet_', '_tplPromptBlock_', '_plibAiBlock_', 'readCTKMPromotions_'].forEach(n => {
  ctx[n] = n === 'readAIContext_' ? () => ({ systemPrompt: 'sys', products: [], faqs: [], combos: [] }) : () => '';
});

// 1) _priceIntentText_
ok(ctx._priceIntentText_('giá điếu'), 'gia dieu -> co y hoi gia');
ok(ctx._priceIntentText_('Điếu bao nhiêu vậy shop'), 'bao nhieu -> co y hoi gia');
ok(!ctx._priceIntentText_('vàng'), '"vàng" khong hoi gia');
ok(!ctx._priceIntentText_('ok cảm ơn shop'), '"ok cam on" khong hoi gia');

// 2) _lastCustomerText_ — Zalo + Pancake
ok(ctx._lastCustomerText_('[KH] Tên: A\n[TN khách] chào shop\n---\ngiá điếu\n[Giọng văn] Lịch sự\nSoạn 1 tin') === 'giá điếu', 'Zalo: tin cuoi cua khach');
ok(ctx._lastCustomerText_('[KH] x\nKhách: chào\nCS: dạ\nKhách: điếu bao nhiêu\n[Yêu cầu] soạn') === 'điếu bao nhiêu', 'Pancake: dong Khach cuoi');
ok(ctx._lastCustomerText_('khong co nhan gi') === '', 'khong nhan -> rong');

// 3) prompt AI: tin cuoi "giá điếu" -> co bang gia dieu (Zalo + Pancake)
const zalo = ctx._buildAISystemPrompt_('[KH] Tên: A | SĐT: 0900\n[TN khách] giá điếu\n[Giọng văn] Lịch sự\nSoạn 1 tin nhắn', false);
ok(/BANG GIA CHINH THUC/.test(zalo) && /ĐIẾU LAM THỦY/.test(zalo) && /990/.test(zalo), 'Zalo "giá điếu" -> nap bang gia dieu');
const pk = ctx._buildAISystemPrompt_('[KH] x\nKhách: Điếu bao nhiêu vậy shop\n[Giọng văn] Lịch sự', false);
ok(/ĐIẾU HỒNG/.test(pk) && /890/.test(pk), 'Pancake "điếu bao nhiêu" -> nap bang gia dieu');

// 4) CA LOI: tin 1 tu KHONG hoi gia / tu chung nhieu SP -> KHONG nap bang gia
const noAsk = ctx._buildAISystemPrompt_('[TN khách] điếu\n[Giọng văn] Lịch sự', false);
ok(!/BANG GIA CHINH THUC/.test(noAsk), 'tin "điếu" khong hoi gia -> khong nap bang gia (hanh vi cu)');
const generic = ctx._buildAISystemPrompt_('[TN khách] giá lắc\n[Giọng văn] Lịch sự', false);
ok(!/BANG GIA CHINH THUC/.test(generic), '"giá lắc" khop > 3 SP -> khong bao gia vo doan');
const longMsg = ctx._buildAISystemPrompt_('[TN khách] ' + 'em muốn hỏi giá điếu ' + 'abc '.repeat(30) + '\n[Giọng văn] x', false);
ok(!/BANG GIA CHINH THUC/.test(longMsg), 'tin cuoi dai > 80 ky tu -> khong bat 1 tu');
// hanh vi cu van chay: cau nhieu tu
const multi = ctx._buildAISystemPrompt_('[TN khách] giá hạt đồng điếu\n[Giọng văn] x', false);
ok(/ĐIẾU LAM THỦY/.test(multi), 'cau nhieu tu van ra gia nhu cu');

// 5) priceQa_ truyen token sang callAI_
let seen = null;
ctx.callAI_ = d => { seen = d; return ctx.jsonOut_({ ok: true, text: 'tra loi ngan', provider: 'x' }); };
const r = ctx.priceQa_('hạt đồng điếu', 'TOK123');
ok(seen && seen.priceQa === true && seen.token === 'TOK123', 'priceQa_ truyen token: ' + JSON.stringify(seen));
ok(r.ok && r.found, 'priceQa_ van tra found');
seen = null; ctx.priceQa_('hạt đồng điếu');
ok(seen && (seen.token === undefined || seen.token === ''), 'khong token -> khong ep token (key chung nhu cu)');
console.log('ALL PRICE-CHAT-SINGLE TESTS PASSED');
