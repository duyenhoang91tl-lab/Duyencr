// Hỏi Trợ lý AI "tư vấn túi tiền" → trả mẫu tin nhắn / viết tắt (tra thẳng, không AI). Chạy: node tools/test-ai-tpl-answer.js
const P = require('../js/38-pro-dock.js');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const fold = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
const search = (list, q) => { const ws = fold(q).split(/\s+/).filter(Boolean); return list.filter(t => ws.every(w => fold([t.abbr, t.product, t.topic, t.tags, t.title, t.content].join(' ')).includes(w))); };
const VT = [
  { abbr: '1TVtui1', nhom: 'Túi', options: ['Dạ em tư vấn Kim Túi giọng 1'] }, { abbr: '2TVtui1', nhom: 'Túi', options: ['Chị ơi Kim Túi giọng 2'] },
  { abbr: '1BGtui1', nhom: 'Túi', options: ['Báo giá túi'] }, { abbr: '1TVlac1', nhom: 'Lắc', options: ['Tư vấn lắc'] }];
const vtSearch = q => { const ws = fold(q).split(/\s+/); return VT.filter(s => ws.every(w => fold(s.abbr + ' ' + s.nhom + ' ' + s.options.join(' ')).includes(w))); };
const TPL = [{ title: 'Tư vấn Kim Túi', content: 'Nội dung mẫu tư vấn túi', product: 'Kim Túi', topic: 'Tư vấn', tags: '', abbr: '', status: 'approved' }];
const deps = { tpls: TPL, search, vtSearch, fold };
const plan = q => P.proTplPlan_(q);
ok(plan('tư vấn túi tiền') && plan('tư vấn túi tiền').words.join() === 'tui' && plan('tư vấn túi tiền').intent.label === 'tư vấn', '"tư vấn túi tiền" → từ khoá "tui", ý tư vấn');
ok(plan('nhẫn kim túi') === null, 'chỉ tên sản phẩm → không chặn (vẫn tra bảng giá)');
ok(plan('doanh số hôm nay') === null, 'câu không liên quan mẫu → null');
ok(plan('kim túi là gì') && plan('kim túi là gì').words.join(' ') === 'kim tui', '"là gì" = hỏi kiến thức → tra mẫu');
ok(plan('tư vấn túi tiền giọng 3').voice === '3', 'đổi giọng bằng "giọng 3"');
const r = P.proTplFind_(plan('tư vấn túi tiền'), deps);
ok(r && r.tpls.length === 1 && r.vts.map(s => s.abbr).join() === '1TVtui1', 'ra mẫu tin nhắn + chỉ viết tắt TV của giọng 1 (không lẫn BG, không lẫn giọng 2)');
const r3 = P.proTplFind_(plan('tư vấn túi tiền giọng 2'), deps);
ok(r3 && r3.vts.map(s => s.abbr).join() === '2TVtui1', 'giọng 2 → 2TVtui1');
ok(P.proTplFind_(plan('tư vấn nhẫn rồng'), deps) === null, 'không có mẫu khớp → null (chạy tiếp luồng cũ)');
const h = P.proTplHtml_(r, x => x);
ok(/Kim Túi giọng 1/.test(h) && /Copy/.test(h) && !/Báo giá/.test(h), 'HTML có nội dung + nút Copy');
const x = P.proTplHtml_({ tpls: [{ title: '<b>x</b>', content: '<img src=x onerror=1>' }], vts: [], note: '', voiceShown: '' }, x => x);
ok(!/<img/.test(x) && !/<b>x/.test(x), 'thoát HTML (không chèn mã)');
console.log(bad ? 'CÓ LỖI ' + bad : 'TẤT CẢ OK'); process.exit(bad ? 1 : 0);
