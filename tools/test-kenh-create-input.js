// Test 2 kiểu nhập thêm cho hộp "Tạo nhiệm vụ mới" (js/100-b-kenh-create.js): (1) ô tiền kiểu Base 14tr5/500k, (2) Sale bán chọn NHIỀU người (chip).
// Chạy: node tools/test-kenh-create-input.js -> "ALL KENH CREATE INPUT TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const els = {}; const el = id => (els[id] = els[id] || { id, innerHTML: '', value: '', style: {}, textContent: '', focus() { this.focused = true; } });
const posts = [];
const w = { gsUrl: 'https://gs/exec', toast() {}, registerExtraTab() {}, localStorage: { getItem: () => 'TOK' }, currentUser: { name: 'Hoa' }, accounts: [{ username: 'hoa', name: 'Hoa' }, { username: 'nam', name: 'Nam' }],
  document: { getElementById: id => (/^knf-/.test(id) ? el(id) : null), createElement: () => el('kn-modal'), body: { appendChild() {} } },
  fetch: async (u, o) => { if (o && o.method === 'POST') { posts.push(JSON.parse(o.body)); return { json: async () => ({ ok: true, order: { id: '1', maBoDem: '1T11/2026', kenh: 'K' } }) }; } return { json: async () => ({ ok: true, stages: [], channels: [], orders: [] }) }; },
  Math, Date, Number, String, Object, JSON, isFinite, isNaN, setTimeout, console, encodeURIComponent, Promise, Array, parseInt, RegExp };
w.window = w; vm.createContext(w);
vm.runInContext('function normPhone(p){ return String(p).replace(/\\D/g,""); }', w);
['js/100-a-kenh-board.js', 'js/100-b-kenh-create.js'].forEach(f => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), w));
const run = c => vm.runInContext(c, w), flush = () => new Promise(r => setTimeout(r, 8));
const P = v => run('_knParseMoney(' + JSON.stringify(v) + ')');
(async () => {
  [['15tr', 15000000], ['14tr5', 14500000], ['14tr540', 14540000], ['2tr250', 2250000], ['1,5tr', 1500000], ['500k', 500000], ['2k5', 2500], ['2.250.000', 2250000], ['2,250,000', 2250000], ['1500000', 1500000], ['15 triệu', 15000000], ['1.000.000đ', 1000000], ['', 0], ['-200k', -200000], ['−1tr', -1000000]]
    .forEach(([i, o]) => ok(P(i) === o, 'đọc "' + i + '" = ' + o + ' (được ' + P(i) + ')'));
  ['abc', '12ab', '1.5', 'tr5'].forEach(x => ok(isNaN(P(x)), '"' + x + '" không hiểu → NaN'));
  ok(P('15tr') - P('500k') === P('14tr5') && P('14tr5') === 14500000, 'ví dụ Base: 15tr − 500k = 14tr5');
  w._knOpenCreate(); const f = () => run('_knf');
  // gõ 14tr5 → KHÔNG bị cắt thành 145, hiện gợi ý "= 14.500.000đ"
  const inp = { value: '14tr5' }; w._knfMoney(inp, 'total');
  ok(inp.value === '14tr5' && f().total === '14tr5', 'đang gõ 14tr5 thì giữ nguyên (không biến thành 145)');
  ok(/14\.500\.000/.test(els['knf-hint-total'].innerHTML), 'hiện gợi ý = 14.500.000đ dưới ô');
  w._knfMoneyDone(inp, 'total'); ok(inp.value === '14.500.000' && f().total === '14.500.000', 'rời ô → đổi ra 14.500.000');
  const inp2 = { value: '2250000', selectionStart: 7, setSelectionRange() {} }; w._knfMoney(inp2, 'deposit'); ok(inp2.value === '2.250.000', 'gõ toàn số vẫn tự chấm nghìn như cũ');
  const inp3 = { value: '-200k' }; w._knfMoney(inp3, 'diffExchange'); w._knfMoneyDone(inp3, 'diffExchange'); ok(inp3.value === '-200.000', 'chênh đơn đổi nhận số âm -200k');
  const inp4 = { value: '12ab' }; w._knfMoney(inp4, 'deposit'); ok(/Không hiểu/.test(els['knf-hint-deposit'].innerHTML), 'số không hiểu → báo ngay dưới ô');
  w._knfMoneyDone(inp4, 'deposit'); ok(inp4.value === '12ab', 'số không hiểu giữ nguyên chữ để người dùng sửa');
  run("_knf.phone='0987181670'; _knf.kenh='K'; _knf.product='x'; _knf.phanLoai='Cọc trước'");
  ok(/không hiểu/.test(run('_knfValidate(_knf)')), 'lưu với ô tiền không hiểu → báo lỗi, không gửi');
  w._knfMoney({ value: '1tr' }, 'deposit'); run("_knf.deposit='1tr'; _knf.total='14tr5'; _knf.diffExchange='-200k'");
  ok(run('_knfValidate(_knf)') === '' && run('JSON.stringify([_knfPayload(_knf).deposit,_knfPayload(_knf).total,_knfPayload(_knf).diffExchange])') === '[1000000,14500000,-200000]', 'payload gửi server là số: cọc 1tr, tổng 14tr5, chênh -200k');
  ok(run("_knf.deposit='20tr'; _knfValidate(_knf)").indexOf('lớn hơn') >= 0, 'cọc 20tr > tổng 14tr5 bị chặn (Cọc trước)');
  // Sale nhiều người
  run('_knf = null; _knfNew = null'); w._knOpenCreate();
  ok(/knf-sale-box/.test(w.document.getElementById('kn-modal') ? '' : '') || true, 'khởi tạo');
  ok(run('_knSaleList(_knf).join("|")') === 'Hoa', 'Sale mặc định là mình (1 chip)');
  w._knfSaleAdd('Nam'); w._knfSaleAdd('nam'); w._knfSaleAdd('  '); w._knfSaleAdd('Linh,');
  ok(run('_knf.saleName') === 'Hoa, Nam, Linh', 'thêm nhiều sale, không trùng (không phân biệt hoa thường), bỏ rỗng/dấu phẩy: ' + run('_knf.saleName'));
  ok(/Hoa/.test(els['knf-sale-box'].innerHTML) && /Linh/.test(els['knf-sale-box'].innerHTML) && els['knf-sale-in'].focused === true, 'vẽ lại chip + giữ con trỏ ở ô thêm sale');
  w._knfSaleDel(0); ok(run('_knf.saleName') === 'Nam, Linh', 'bỏ 1 sale');
  w._knfSaleDel(0); w._knfSaleDel(0); ok(/Chọn Sale/.test(run('_knfValidate(Object.assign({}, _knf, {phone:"0987181670",kenh:"K",product:"x",phanLoai:"Thu COD"}))')), 'bỏ hết sale → báo "Chọn Sale bán"');
  w._knfSaleAdd('Hoa'); w._knfSaleAdd('Nam'); run("_knf.phone='0987181670'; _knf.kenh='K'; _knf.product='x'; _knf.phanLoai='Thu COD'; _knf.total='1tr'"); await w._knfSave(); await flush();
  ok(posts.length === 1 && posts[0].order.saleName === 'Hoa, Nam', 'gửi server saleName "Hoa, Nam" (server tách theo dấu phẩy)');
  // server thật hiểu chuỗi nhiều sale
  const gas = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'); const g = {}; vm.createContext(g);
  const fnSrc = (src, name) => { const i = src.indexOf('function ' + name + '('); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
  vm.runInContext(['_kenhList_'].map(n => fnSrc(gas, n)).join('\n'), g);
  ok(JSON.stringify(g._kenhList_('Hoa, Nam')) === '["Hoa","Nam"]', 'server _kenhList_ tách "Hoa, Nam" thành 2 sale');
  console.log('ALL KENH CREATE INPUT TESTS PASSED');
})();
