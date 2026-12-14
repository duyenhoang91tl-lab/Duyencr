#!/usr/bin/env node
// Test GAS: AI tự trả lời MỆNH khi khách nhắn năm/ngày sinh (gas_v13.js: bản sao thư viện mệnh + _menhExtract_ + _menhAiBlock_ + nối vào prompt).
// Chạy: node tools/test-menh-gas.js → "ALL MENH-GAS TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..'), gas = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), lib = fs.readFileSync(path.join(root, 'js', '79-b-menh-tinh.js'), 'utf8');

// 1) bản sao trong GAS == thư viện web, từng ký tự
const b = gas.indexOf('// ===== BEGIN menh-lib'), e = gas.indexOf('// ===== END menh-lib =====');
ok(b > 0 && e > b, 'GAS có khối BEGIN/END menh-lib');
const gasCopy = gas.slice(gas.indexOf('\n', b) + 1, e).replace(/\n+$/, ''), webCopy = lib.slice(lib.indexOf('var MENH_CAN_')).replace(/\n+$/, '');
ok(gasCopy === webCopy, 'bản sao thư viện trong GAS GIỐNG HỆT js/79-b-menh-tinh.js (sửa một nơi phải dán lại nơi kia)');

function makeEnv(replies) {
  const env = { calls: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, RegExp, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
    UrlFetchApp: { fetch: (url, p) => { env.calls.push(JSON.parse(p.payload)); return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ choices: [{ message: { content: (replies || ['Dạ chào chị ạ']).shift() || 'ok' } }] }) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx); vm.runInContext(gas, ctx, { filename: 'gas_v13.js' });
  const props = { apiGroq: 'k', aiProviderOrder: 'groq' };
  ctx.getSetting_ = k => props[k] || null;
  ctx.readAIContext_ = () => ({ systemPrompt: 'BASE', products: [], faqs: [], combos: [] });
  ['_bannedWordsPromptBlock_', '_tkAiBlock_', '_plibAiBlock_', 'readFaqSheet_', 'readCTKMPromotions_', '_vtAiBlock_', '_tplPromptBlock_'].forEach(f => { ctx[f] = () => ''; });
  ctx.readMessageTemplates_ = () => []; ctx._cvBannedCompiled_ = () => ctx._cvCompile_([], '');
  env.run = c => vm.runInContext(c, ctx); env.out = x => JSON.parse(x.getContent()); env.ctx = ctx;
  return env;
}
const E = makeEnv(), X = t => JSON.parse(E.run('JSON.stringify(_menhExtract_(' + JSON.stringify(t) + '))'));

// 2) hành theo công thức cũ của GAS (menhFromYear_) == thư viện, MỌI năm 1900–2100
let same = true; for (let y = 1900; y <= 2100; y++) if (E.run(`menhFromYear_(${y})`) !== E.run(`menhTinh_(${y},7,1).hanh`)) { same = false; console.error('lệch ' + y); }
ok(same, 'menhFromYear_ (công thức cũ ở GAS) cùng hành với thư viện cho mọi năm 1900–2100');

// 3) nhận diện năm/ngày sinh trong tin khách
let p = X('Em sinh 15/03/1990 ạ'); ok(p && p.year === 1990 && p.month === 3 && p.day === 15 && p.hasDate, 'ngày đầy đủ dd/mm/yyyy');
p = X('1990-03-15'); ok(p && p.day === 15 && p.hasDate, 'yyyy-mm-dd');
ok(X('sinh năm 1985').year === 1985 && X('Em tuổi 1992 ạ').year === 1992 && X('mệnh 1978 gì vậy shop').year === 1978 && X('sn 1988').year === 1988, 'năm đi kèm từ khoá: sinh/tuổi/mệnh/sn');
ok(X('1985 mệnh gì').year === 1985 && X('1990 tuổi gì').year === 1990, 'năm đứng trước từ khoá');
ok(X('1992').year === 1992 && X(' 1995 ạ ').year === 1995 && X('1995.').year === 1995, 'cả tin nhắn chỉ là 1 năm (trả lời "cho em xin năm sinh")');
['giá vòng 2020', 'đơn 2021 cái', 'em ở 2000 Nguyễn Trãi', 'SĐT 0901231990', 'còn 1990 chiếc không', 'chuyển khoản 2000000', 'mã 1234', 'xin chào shop', ''].forEach(t => ok(X(t) === null, 'KHÔNG nhầm: "' + t + '"'));
ok(X('sinh năm 2099') === null && X('31/02/1990') === null, 'năm tương lai / ngày không tồn tại → bỏ');
p = X('em sinh 1980\n---\nchị cho em hỏi giá\n---\nem nhầm, sinh 1992'); ok(p && p.year === 1992, 'nhiều tin: lấy lần nhắc GẦN NHẤT');
p = X('sinh 1980\n---\n15/03/1990'); ok(p && p.year === 1990 && p.hasDate, 'nhiều tin: ngày sinh mới hơn thắng năm cũ');


// 3b) ngày bằng chữ + chốt "ngày gần đây cần từ khoá"
const NOW = new Date().getFullYear();
p = X('em sinh 15 tháng 3 năm 1990 ạ'); ok(p && p.year === 1990 && p.month === 3 && p.day === 15 && p.hasDate, 'ngày bằng chữ "15 tháng 3 năm 1990"');
ok(X('15 thang 3 nam 1992').day === 15 && X('sinh 5 thg 3 1992').month === 3, 'ngày chữ không dấu / viết tắt');
ok(X(`chuyển khoản ngày 12/12/${NOW}`) === null && X(`hẹn giao 5/1/${NOW - 1}`) === null && X(`giao ngày 3 tháng 2 năm ${NOW}`) === null, 'ngày giao dịch năm nay/năm ngoái KHÔNG bị hiểu là ngày sinh');
ok(X(`bé sinh ngày 12/12/${NOW - 1}`) && X(`bé sinh ngày 12/12/${NOW - 1}`).year === NOW - 1 && X(`con em sinh 3 tháng 2 năm ${NOW}`) && X(`con em sinh 3 tháng 2 năm ${NOW}`).year === NOW, 'bé sinh gần đây vẫn nhận khi khách nói "sinh"');
ok(X(`12/12/${NOW - 5}`) && X(`12/12/${NOW - 5}`).year === NOW - 5 && X('15/03/1990').year === 1990, 'ngày cũ hơn 2 năm nhận luôn không cần từ khoá');
ok(X(`còn hàng không ạ 12/12/${NOW}`) === null, '"còn" không bị coi là từ khoá bé/con');
// 4) quét đúng phần tin khách (không quét tin của shop)
const P1 = 'BOT: Dạ chị cho em xin năm sinh 1970 ạ\n[TN khách]\nem sinh 1990 nhé\n[Giọng văn] thân thiện';
const P2 = 'Shop: chào chị năm sinh 1970\nKhách: em sinh 15/03/1990\nShop: dạ ok\nKhách: cho em hỏi giá';
ok(E.run(`_customerTextAll_(${JSON.stringify(P1)})`).trim() === 'em sinh 1990 nhé', 'định dạng [TN khách]: chỉ lấy phần tin khách');
ok(E.run(`_customerTextAll_(${JSON.stringify(P2)})`) === 'em sinh 15/03/1990\ncho em hỏi giá', 'định dạng "Khách:": chỉ lấy dòng của khách');

// 5) khối prompt
let blk = E.run(`_menhAiBlock_(${JSON.stringify(P2)})`);
ok(/MỆNH CỦA KHÁCH/.test(blk) && /sinh ngày 15\/3\/1990/.test(blk) && /Canh Ngọ/.test(blk) && /mệnh Thổ – Lộ Bàng Thổ \(đất ven đường\)/.test(blk) && /tương hợp \(bản mệnh\): vàng, nâu/.test(blk) && /tương sinh \(hỗ trợ\): đỏ, hồng, tím/.test(blk) && /tương khắc\): xanh lá cây/.test(blk) && /KHÔNG tự tính lại/.test(blk) && !/trước\/sau Tết/.test(blk), 'khối mệnh đủ: mệnh + nạp âm + 3 nhóm màu + dặn không tự tính; có ngày sinh → không hỏi thêm');
blk = E.run(`_menhAiBlock_(${JSON.stringify('Khách: sinh năm 1990')})`);
ok(/sinh năm 1990/.test(blk) && /hỏi thêm ngày sinh/.test(blk), 'chỉ có năm → dặn AI nhẹ nhàng hỏi thêm ngày sinh');
ok(E.run(`_menhAiBlock_(${JSON.stringify('Khách: cho em hỏi giá vòng 2020')})`) === '', 'không có năm sinh → không có khối');
ok(E.run(`_menhAiBlock_(${JSON.stringify('Khách: sinh 1980\nKhách: em nhầm 04/02/2000')})`).includes('Thành Đầu Thổ'), 'ngày 04/02/2000 → tính âm lịch trước Tết (Thành Đầu Thổ)');

// 6) end-to-end: callAI_ gửi cho nhà cung cấp prompt có khối mệnh
let env = makeEnv(['Dạ chị mệnh Thổ ạ']);
let o = env.out(env.run(`callAI_({prompt:${JSON.stringify('Khách: em sinh 15/03/1990 mệnh gì shop')}})`));
const sysSent = env.calls[0].messages.filter(m => m.role === 'system').map(m => m.content).join(''), userSent = env.calls[0].messages.filter(m => m.role === 'user').map(m => m.content).join('');
ok(o.ok && env.calls.length === 1 && /MỆNH CỦA KHÁCH/.test(sysSent) && /Lộ Bàng Thổ/.test(sysSent) && !/Lộ Bàng Thổ/.test(userSent), 'callAI_: mệnh được nạp vào prompt HỆ THỐNG gửi nhà cung cấp AI (không lẫn vào tin khách)');
env = makeEnv(['ok']); env.out(env.run(`callAI_({prompt:${JSON.stringify('Khách: cho em hỏi giá')}})`));
ok(!/MỆNH CỦA KHÁCH/.test(JSON.stringify(env.calls[0])), 'callAI_: câu thường không có khối mệnh (không làm nặng prompt)');
env = makeEnv(['ok']); env.run("_crmAskSystemPrompt_ = function(){ return 'CRM'; }"); env.out(env.run(`callAI_({prompt:${JSON.stringify('Khách: sinh 1990')}, crmAsk:true})`));
ok(!/MỆNH CỦA KHÁCH/.test(JSON.stringify(env.calls[0])), 'crmAsk (hỏi nội bộ CRM) không nạp khối mệnh');
console.log('\nALL MENH-GAS TESTS PASSED');
