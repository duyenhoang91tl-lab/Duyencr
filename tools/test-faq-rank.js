#!/usr/bin/env node
// Test xep hang kich ban mau cho AI (gas_v13.js: _faqRank_): chay NGUYEN ham that. node tools/test-faq-rank.js
const fs = require('fs'), vm = require('vm'); let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const src = fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8');
function grab(startMark, endMark) { const a = src.indexOf(startMark), b = src.indexOf(endMark, a); if (a < 0 || b < 0) throw new Error('khong thay ' + startMark); return src.slice(a, b); }
const code = grab('var _PSHEET_STOPWORDS_', 'function _psheetNoAccent_') + grab('function _psheetNoAccent_', '// Map SDT (da normPhone_)') + grab('function _faqTokens_', 'function _faqBlock_');
const ctx = vm.createContext({}); vm.runInContext(code, ctx);
const rank = (rows, q, n) => vm.runInContext('(function(r,q,n){return _faqRank_(r,q,n);})', ctx)(rows, q, n);
const MAU_PHAI = 'Vàng 10K, 14K hay 18K đều thuộc dòng vàng tây nên trong quá trình sử dụng, dưới tác động của môi trường, mồ hôi và cơ địa mỗi người, trang sức có thể thay đổi màu sắc hoặc giảm độ sáng theo thời gian. Bên chị có chế độ bảo hành làm sáng mới trang sức miễn phí.';
const rows = [
  { sp: 'Vàng', q: 'Khách bảo vàng bị phai màu, xỉn, đổi màu sau thời gian đeo', a: MAU_PHAI },
  { sp: 'Vàng', q: 'Khách hỏi vàng 10K 14K 18K khác nhau thế nào', a: 'Vàng 10K, 14K, 18K khác nhau về hàm lượng vàng nguyên chất và độ cứng.' },
  { sp: 'Chung', q: 'Khách hỏi bảo hành bao lâu và bảo hành những gì', a: 'Bên chị bảo hành làm sáng mới miễn phí trọn đời.' },
  { sp: 'Chung', q: 'Khách hỏi phí ship và thời gian giao hàng', a: 'Đơn trên 500k miễn phí ship, giao 2-3 ngày.' },
  { sp: 'Tourmaline', q: 'Khách hỏi đá Tourmaline có ý nghĩa gì', a: 'Tourmaline mang năng lượng cân bằng, bảo vệ.' },
  { sp: 'Chung', q: 'Khách chê giá đắt, muốn bớt', a: 'Dạ giá bên chị đã là giá tốt nhất cho chất lượng này.' },
  { sp: 'Vàng', q: 'Khách hỏi vàng có bị dị ứng da không', a: 'Vàng tây an toàn với da đa số mọi người.' },
  { sp: 'Chung', q: 'Khách hỏi cách bảo quản trang sức', a: 'Tránh hoá chất, nước hoa, tắm biển.' }
];
// bo sung nhieu dong chua "vang" de tu nay thanh pho bien (nhu thuc te 3000 dong)
for (let i = 0; i < 30; i++) rows.push({ sp: 'Vàng', q: 'Khách hỏi vàng mẫu số ' + i + ' còn hàng không', a: 'Dạ mẫu này còn hàng ạ.' });
const r1 = rank(rows, 'em ơi vàng chị mua bị phai màu rồi sao vậy em', 3);
ok(r1.top.length > 0 && r1.top[0].a === MAU_PHAI, 'vang bi phai mau -> dung kich ban "phai mau" dung dau (khong bi cac dong "vang" pho bien lan at)');
ok(r1.strong === true, 'khop manh -> strong (AI bam sat van phong)');
const r2 = rank(rows, 'cho chị hỏi bảo hành bao lâu vậy', 3);
ok(r2.top[0].q.indexOf('bảo hành bao lâu') >= 0, 'hoi bao hanh -> kich ban bao hanh');
const r3 = rank(rows, 'hôm nay trời đẹp quá', 3);
ok(r3.top.length === 0 && r3.strong === false, 'cau khong lien quan -> khong chon kich ban nao');
const r4 = rank(rows, 'vàng 14K có khác 18K không', 3);
ok(r4.top[0].q.indexOf('10K 14K 18K') >= 0, 'hoi 14K/18K -> kich ban phan biet loai vang');
const r5 = rank(rows, 'vàng', 3);
ok(r5.strong === false, 'chi 1 tu pho bien "vang" -> khong strong');
ok(rank(rows, 'vàng bị phai màu', 3).top.length <= 3, 'toi da 3 kich ban');
ok(rank([], 'vàng phai', 3).top.length === 0, 'thu vien rong -> khong loi');
const t0 = Date.now(), big = []; for (let i = 0; i < 3000; i++) big.push({ sp: 'x', q: 'Khách hỏi mẫu số ' + i + ' vàng ' + (i % 50) + ' màu ' + (i % 7), a: 'Dạ ' + 'nội dung trả lời '.repeat(40) });
big.push(rows[0]); const rb = rank(big, 'vàng bị phai màu rồi', 3);
ok(rb.top[0].a === MAU_PHAI, '3000 kich ban: van tim dung kich ban phai mau');
ok(Date.now() - t0 < 2000, 'xep hang 3000 kich ban < 2s (' + (Date.now() - t0) + 'ms)');
// IDF: tu HIEM quyet dinh, tu pho bien khong duoc cong don de at tu hiem
const XIN = 'Dạ trang sức bị xỉn thì bên chị làm sáng lại miễn phí ạ.';
const rows2 = rows.concat([{ sp: 'Chung', q: 'Khách bảo trang sức xỉn mẫu', a: XIN }]);
for (let i = 0; i < 30; i++) rows2.push({ sp: 'Vàng', q: 'Khách hỏi vàng mẫu giá số ' + i, a: 'Dạ mẫu này giá tốt ạ.' });
ok(rank(rows2, 'giá xỉn mẫu vàng', 3).top[0].a === XIN, 'IDF: 1 tu hiem (xin) thang 3 tu pho bien (vang, mau, gia)');
// Prompt: khop manh -> co huong dan van phong, KHONG con gioi han 150 tu; khong manh -> giu hanh vi cu; aiStyleGuide o Settings ghi de duoc
function promptEnv(strong, props, vtItems) {
  const c = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} } };
  vm.createContext(c); vm.runInContext(src, c, { filename: 'gas_v13.js' });
  c.getSetting_ = k => (props || {})[k] || null; c.readAIContext_ = () => ({ systemPrompt: 'SYS', products: [], faqs: [], combos: [] });
  ['_bannedWordsPromptBlock_', '_tkAiBlock_', '_tplPromptBlock_', '_plibAiBlock_', 'readCTKMPromotions_', '_priceVariantsForPrompt_'].forEach(f => { c[f] = () => ''; });
  c._vtAiItems_ = () => vtItems || [];
  c.readFaqSheet_ = () => { c._faqLastStrong_ = strong; return 'HOI: x\nTRA LOI MAU: y'; };
  return c;
}
let pr = vm.runInContext('_buildAISystemPrompt_("khach hoi", false)', promptEnv(true));
ok(/PHONG CACH TU VAN CHUAN/.test(pr) && !/toi da 150 tu/.test(pr), 'khop manh -> prompt co huong dan van phong + bo gioi han 150 tu');
pr = vm.runInContext('_buildAISystemPrompt_("khach hoi", false)', promptEnv(false));
ok(/toi da 150 tu/.test(pr) && !/PHONG CACH TU VAN CHUAN/.test(pr), 'khong khop manh -> giu hanh vi cu (150 tu)');
pr = vm.runInContext('_buildAISystemPrompt_("khach hoi", false)', promptEnv(true, { aiStyleGuide: 'GIONG RIENG CUA SHOP' }));
ok(/GIONG RIENG CUA SHOP/.test(pr) && !/PHONG CACH TU VAN CHUAN/.test(pr), 'Settings aiStyleGuide ghi de huong dan mac dinh');
// ── Mau VIET TAT (VietTat + mau tin da duyet): AI hoc tu day ──
const VT_PHAI = 'Dạ vàng tây thay đổi màu theo cơ địa là bình thường em nhé. Bên chị bảo hành làm sáng mới miễn phí.';
const vt = [
  { scope: 'team', nhom: 'Vàng', abbr: '2VangPhai', keyword: 'vang phai,xin mau,bao hanh lam sang', options: [VT_PHAI, 'Bản dự phòng nội dung khác.'] },
  { scope: 'team', nhom: 'Chung', abbr: '1ChaoKhach', keyword: 'chao khach moi', options: ['Dạ em chào chị ạ, chị cần em tư vấn gì ạ?'] },
  { scope: 'team', nhom: 'Chung', abbr: 'Ship', keyword: 'phi ship,giao hang', options: ['Đơn trên 500k miễn phí ship ạ.'] },
  { scope: 'me', owner: 'sale1', nhom: 'Vàng', abbr: 'RiengPhai', keyword: 'vang phai', options: ['MẪU RIÊNG CỦA SALE KHÁC — KHÔNG ĐƯỢC LỘ'] },
  { scope: 'team', nhom: 'Rỗng', abbr: 'TrongRong', keyword: 'vang phai', options: [] }
];
const rowsVt = vm.runInContext('(function(i){return _vtAiRows_(i);})', promptEnv(false))(vt);
ok(rowsVt.length === 3 && !rowsVt.some(r => /RIÊNG/.test(r.a)), 'VietTat -> rows: bo muc rieng cua nguoi khac + muc khong co noi dung');
ok(/Bản dự phòng/.test(rowsVt[0].a), 'nhieu lua chon noi dung duoc noi lai');
const envVt = promptEnv(false, {}, vt);
const blk = vm.runInContext('_vtAiBlock_("khach bao vang em mua bi phai mau", "")', envVt);
ok(blk.indexOf(VT_PHAI) >= 0 && !/RIÊNG/.test(blk), '_vtAiBlock_: chon dung mau viet tat "vang phai", khong lo mau rieng');
ok(vm.runInContext('_vtAiBlock_("khach bao vang em mua bi phai mau", ' + JSON.stringify(VT_PHAI) + ')', envVt) === '', 'noi dung da co o khoi mau da duyet -> khong lap lai');
ok(vm.runInContext('_vtAiBlock_("hôm nay trời đẹp quá", "")', envVt) === '', 'cau khong lien quan -> khong chon mau viet tat');
const envVt2 = promptEnv(false, {}, vt);
vm.runInContext('readFaqSheet_ = () => { _faqLastStrong_ = false; return ""; }', envVt2);
pr = vm.runInContext('_buildAISystemPrompt_("khach bao vang em mua bi phai mau", false)', envVt2);
ok(/MAU TRA LOI NHANH \(VIET TAT\)/.test(pr) && pr.indexOf(VT_PHAI) >= 0, 'prompt co khoi MAU VIET TAT khi khop');
ok(/PHONG CACH TU VAN CHUAN/.test(pr), 'khop manh o mau viet tat -> cung dung huong dan van phong');
const envVt3 = promptEnv(false, {}, []);
vm.runInContext('readFaqSheet_ = () => { _faqLastStrong_ = false; return ""; }', envVt3);
pr = vm.runInContext('_buildAISystemPrompt_("khach bao vang em mua bi phai mau", false)', envVt3);
ok(!/VIET TAT/.test(pr) && /toi da 150 tu/.test(pr), 'khong co mau viet tat -> hanh vi cu');
envVt3._vtAiItems_ = () => { throw new Error('sheet loi'); };
ok(/toi da 150 tu/.test(vm.runInContext('_buildAISystemPrompt_("khach hoi vang", false)', envVt3)), 'loi doc VietTat khong lam hong AI');
// Da co mau khop (FAQ / viet tat) -> KHONG them \"vi du giong van\" chung (do ton prompt); khong co mau nao -> van them
const envEx = promptEnv(false, {}, vt); envEx._aiStyleExamples_ = () => 'EXAMPLE_MARK';
vm.runInContext('readFaqSheet_ = () => { _faqLastStrong_ = false; return ""; }', envEx);
ok(!/EXAMPLE_MARK/.test(vm.runInContext('_buildAISystemPrompt_("khach bao vang em mua bi phai mau", false)', envEx)), 'co mau viet tat khop -> khong them vi du giong van chung');
const envEx2 = promptEnv(false, {}, []); envEx2._aiStyleExamples_ = () => 'EXAMPLE_MARK';
vm.runInContext('readFaqSheet_ = () => { _faqLastStrong_ = false; return ""; }', envEx2);
ok(/EXAMPLE_MARK/.test(vm.runInContext('_buildAISystemPrompt_("khach bao vang em mua bi phai mau", false)', envEx2)), 'khong co mau nao khop -> van them vi du giong van');
const envEx3 = promptEnv(true, {}, []); envEx3._aiStyleExamples_ = () => 'EXAMPLE_MARK';
ok(!/EXAMPLE_MARK/.test(vm.runInContext('_buildAISystemPrompt_("khach hoi", false)', envEx3)), 'co kich ban FAQ khop -> khong them vi du giong van chung');
// Do thoi gian: buoc cham >=800ms thi ghi log
const envLog = promptEnv(false, {}, vt); const logs = []; envLog.Logger = { log: m => logs.push(m) };
envLog.readFaqSheet_ = () => { const t0 = Date.now(); while (Date.now() - t0 < 820); return ''; };
vm.runInContext('_buildAISystemPrompt_("khach hoi vang", false)', envLog);
ok(logs.some(m => /aiPromptTiming faqMs=\d+/.test(m)), 'buoc cham >=800ms -> Logger ghi aiPromptTiming');
// ── Toi uu doc sheet: MessageTemplates chi doc 1 lan/lan dung prompt; VietTat chi doc cot A-G, muc rieng bo ngay tu dau ──
function realEnv(tplRows, vtRows) {
  const c = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} } };
  vm.createContext(c); vm.runInContext(src, c, { filename: 'gas_v13.js' });
  c.calls = { tpl: 0, rangeCols: [] };
  c.getSetting_ = () => null; c.readAIContext_ = () => ({ systemPrompt: 'SYS', products: [], faqs: [], combos: [] });
  ['_bannedWordsPromptBlock_', '_tkAiBlock_', '_plibAiBlock_', 'readCTKMPromotions_', '_priceVariantsForPrompt_'].forEach(f => { c[f] = () => ''; });
  c.readFaqSheet_ = () => ''; c.readMessageTemplates_ = () => { c.calls.tpl++; return tplRows; };
  c.getSheet_ = () => ({ getLastRow: () => vtRows.length + 1, getRange: (r, cc, n, cols) => { c.calls.rangeCols.push(cols); return { getValues: () => vtRows.map(x => x.slice(0, cols)) }; } });
  return c;
}
const tplRows = [
  { id: 't1', status: 'approved', title: 'Vàng bị phai', product: 'Vàng', topic: 'Phai màu', tags: 'xin,doi mau', nhom: 'Vàng', content: 'Dạ vàng tây đổi màu theo cơ địa là bình thường em nhé, bên chị bảo hành làm sáng miễn phí ạ.' },
  { id: 't2', status: 'pending', title: 'Mẫu chờ duyệt', product: '', topic: '', tags: '', nhom: '', content: 'CHƯA DUYỆT KHÔNG ĐƯỢC DÙNG' }
];
const vtRowsSheet = [
  ['v1', 'Chung', '1ChaoKhach', 'chao khach moi', JSON.stringify(['Dạ em chào chị ạ']), '', 'admin', 'x', 'IMG', 'AUD', ''],
  ['v2', 'Vàng', 'RiengCuaSale', 'vang phai', JSON.stringify(['MẪU RIÊNG']), 'sale1', 'sale1', 'x', '', '', ''],
  ['', 'Chung', 'RongId', 'k', JSON.stringify(['x']), '', '', '', '', '', '']
];
const eR = realEnv(tplRows, vtRowsSheet);
const itemsR = vm.runInContext('_vtAiItems_()', eR);
ok(itemsR.some(i => i.abbr === '1ChaoKhach') && !itemsR.some(i => /RIÊNG/.test((i.options || []).join(''))), '_vtAiItems_: lay muc VietTat chung, bo muc rieng + dong khong id');
ok(itemsR.some(i => (i.options || [])[0] && /bảo hành làm sáng/.test(i.options[0])) && !itemsR.some(i => /CHƯA DUYỆT/.test((i.options || []).join(''))), '_vtAiItems_: co mau tin DA DUYET, bo mau chua duyet');
ok(eR.calls.rangeCols.every(n => n === 7), 'VietTat chi doc 7 cot A-G (khong doc cot anh/ghi am) (' + eR.calls.rangeCols + ')');
const eM = realEnv(tplRows, vtRowsSheet);
const prM = vm.runInContext('_buildAISystemPrompt_("khach bao vang em mua bi phai mau", false)', eM);
ok(eM.calls.tpl === 1, 'dung prompt: MessageTemplates chi doc 1 lan (' + eM.calls.tpl + ' lan)');
ok(/bảo hành làm sáng/.test(prM), 'van chon dung mau "vang phai" tu mau tin da duyet');
vm.runInContext('_aiTplList_()', eM); vm.runInContext('_aiTplList_()', eM);
ok(eM.calls.tpl === 3, 'ngoai _buildAISystemPrompt_ khong memo (khong tra du lieu cu cho cho khac)');
process.exit(bad ? 1 : 0);
