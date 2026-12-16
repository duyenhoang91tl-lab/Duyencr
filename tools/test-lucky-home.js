#!/usr/bin/env node
// Test ô nhanh "🎁 Mã bốc thăm" ở TRANG CHỦ CRM (js/111-lucky.js: luckyHomeCreate_/Copy_/Clear_). Chạy: node tools/test-lucky-home.js -> "ALL LUCKY-HOME TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '111-lucky.js'), 'utf8');
const TEXT = 'Em gửi chị 3 mã bốc thăm trúng thưởng sau nhé:\n1. T12-AAAAAA\n2. T12-BBBBBB\n3. T12-CCCCCC\nChúc chị may mắn và mang về giải thưởng cao nhất.';
let finished = false; process.on('exit', c => { if (!finished && !c) { console.log('FAIL test khong chay den cuoi'); process.exitCode = 1; } });
(async () => {
  const calls = [], els = {}, copied = [], vals = { 'lkh-phone': '0966 238 929', 'lkh-n': '3' };
  let reply = { ok: true, batchId: 'LB1', codes: ['T12-AAAAAA', 'T12-BBBBBB', 'T12-CCCCCC'], text: TEXT };
  const mkEl = id => (els[id] = els[id] || { innerHTML: '', disabled: false });
  const ctx = { console, JSON, Math, Object, Array, String, Number, Promise, Date, RegExp, Error, gsUrl: 'https://gas', localStorage: { getItem: () => 'TOK' }, _EXTRA_TABS: {}, _authAccount: { role: 'sale' }, _bootstrapAdmin: false,
    navigator: { clipboard: { writeText: async t => { copied.push(t); } } },
    document: { getElementById: id => { if (id === 'lkh-phone' || id === 'lkh-n') { const o = mkEl(id); Object.defineProperty(o, 'value', { get: () => vals[id], set: v => { vals[id] = v; }, configurable: true }); return o; } return mkEl(id); }, querySelector: () => ({}) },
    fetch: async (u, o) => { calls.push(JSON.parse(o.body)); return { json: async () => reply }; } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  await ctx.luckyHomeCreate_();
  ok(calls.length === 1 && calls[0].action === 'luckyCreate' && calls[0].token === 'TOK' && calls[0].phone === '0966 238 929' && calls[0].n === 3 && calls[0].date === new Date(Date.now() + 7 * 3600 * 1000).toISOString().slice(0, 10) && !('force' in calls[0]) && !('name' in calls[0]), 'goi luckyCreate: token + SDT + 3 ma + ngay hom nay, KHONG force');
  let h = els['lkh-res'].innerHTML;
  ok(/T12-AAAAAA/.test(h) && /T12-CCCCCC/.test(h) && /Em gửi chị 3 mã/.test(h) && /luckyHomeCopy_\(\)/.test(h) && /luckyHomeClear_\(\)/.test(h), 'hien ma + cau gui khach + nut Copy + nut Dong');
  ok(vals['lkh-phone'] === '', 'tao xong → xoa o SDT (tranh bam tao lai trung)');
  ok(els['lkh-go'] && els['lkh-go'].disabled === false, 'nut Tao ma duoc nha sau khi xong');
  await ctx.luckyHomeCopy_(); ok(copied.length === 1 && copied[0] === TEXT && /Đã copy/.test(els['lkh-res'].innerHTML), 'Copy dung nguyen van text cua server, bao da copy');
  ctx.navigator.clipboard.writeText = async () => { throw new Error('denied'); }; let execd = 0; ctx.document.createElement = () => ({ style: {}, select() {}, remove() {} }); ctx.document.body = { appendChild() {} }; ctx.document.execCommand = () => { execd++; return true; };
  ctx._lkh.copied = false; await ctx.luckyHomeCopy_(); ok(execd === 1 && ctx._lkh.copied, 'clipboard bi chan → phuong an du phong');
  ctx.document.execCommand = () => false; ctx._lkh.copied = false; await ctx.luckyHomeCopy_(); ok(!ctx._lkh.copied && /Không copy được/.test(els['lkh-res'].innerHTML), 'khong copy duoc → bao ro');
  ctx.luckyHomeClear_(); ok(els['lkh-res'].innerHTML === '', 'nut Dong xoa ket qua');
  // đầu vào sai: không gọi server
  const n0 = calls.length;
  vals['lkh-phone'] = '123'; await ctx.luckyHomeCreate_(); ok(calls.length === n0 && /SĐT chưa đúng/.test(els['lkh-res'].innerHTML), 'SDT ngan → bao loi, khong goi server');
  vals['lkh-phone'] = 'abcdefghij'; await ctx.luckyHomeCreate_(); ok(calls.length === n0 && /SĐT chưa đúng/.test(els['lkh-res'].innerHTML), 'SDT chu → bao loi');
  vals['lkh-phone'] = '0966238929'; vals['lkh-n'] = '9'; await ctx.luckyHomeCreate_(); ok(calls.length === n0 && /1 đến 5/.test(els['lkh-res'].innerHTML), 'so ma 9 (>5) → khong goi server');
  vals['lkh-n'] = '2';
  // lỗi từ server
  reply = { ok: false, code: 'DUP', error: 'x', existing: ['T12-AAAAAA'] }; await ctx.luckyHomeCreate_(); h = els['lkh-res'].innerHTML;
  ok(/đã có 1 mã/.test(h) && !/luckyHomeCreate_\(true\)/.test(h) && vals['lkh-phone'] === '0966238929', 'trung lo: bao ro, sale thuong KHONG co nut tao them, giu nguyen SDT');
  ctx._authAccount = { role: 'admin' }; await ctx.luckyHomeCreate_(); ok(/luckyHomeCreate_\(true\)/.test(els['lkh-res'].innerHTML), 'admin thay nut "Tao them lo"');
  reply = { ok: true, codes: ['T12-DDDDDD'], text: 't' }; await ctx.luckyHomeCreate_(true); ok(calls[calls.length - 1].force === true, 'Tao them lo → gui force:true');
  vals['lkh-phone'] = '0966238929'; ctx._authAccount = { role: 'sale' };
  for (const [c, re] of [['AUTH', /hết hạn/], ['PHONE', /SĐT chưa đúng/], ['BUSY', /bận/]]) { reply = { ok: false, code: c, error: 'RAW' }; await ctx.luckyHomeCreate_(); ok(re.test(els['lkh-res'].innerHTML) && !/RAW/.test(els['lkh-res'].innerHTML), 'loi ' + c + ' → thong bao de hieu, khong lo loi tho'); }
  ctx.fetch = async () => { throw new Error('net'); }; await ctx.luckyHomeCreate_(); ok(/Không kết nối/.test(els['lkh-res'].innerHTML) && !ctx._lkh.busy, 'mat mang → bao loi, nha busy');
  // bấm 2 lần liên tiếp chỉ gửi 1 yêu cầu
  const waits = []; ctx.fetch = (u, o) => new Promise(res => { calls.push(JSON.parse(o.body)); waits.push(res); }); const n1 = calls.length;
  const p1 = ctx.luckyHomeCreate_(), p2 = ctx.luckyHomeCreate_(); ok(els['lkh-go'].disabled === true && /Đang tạo/.test(els['lkh-res'].innerHTML), 'dang tao: nut bi khoa + hien "Dang tao ma"');
  waits[0]({ json: async () => ({ ok: true, codes: ['T12-EEEEEE'], text: 't' }) }); await p1; await p2; ok(calls.length === n1 + 1, 'bam Tao ma 2 lan lien tiep → chi 1 yeu cau');
  // chống chèn HTML
  ctx._lkh.err = ''; ctx._lkh.res = { codes: ['<img src=x onerror=1>'], text: '<script>alert(1)</script>' }; ctx._lkhRender(); h = els['lkh-res'].innerHTML; ok(h.indexOf('<img') < 0 && h.indexOf('<script') < 0, 'chong chen HTML trong ma / cau gui khach');
  // đăng xuất → xoá sạch
  ctx._lkh.res = { codes: ['T12-FFFFFF'], text: 'secret' }; vals['lkh-phone'] = '0911111111'; ctx._authAccount = null; ctx._lkhCleanup();
  ok(ctx._lkh.res === null && vals['lkh-phone'] === '' && els['lkh-res'].innerHTML === '', 'dang xuat → xoa ma + SDT dang hien o o nhanh');
  // nối dây trang chủ
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), idx = rd('index.html'), nav = rd('js/29-sidenav.js');
  ok(/id="lkh"/.test(idx) && /id="lkh-phone"/.test(idx) && /id="lkh-n"/.test(idx) && /id="lkh-go"/.test(idx) && /id="lkh-res"/.test(idx), 'index.html co o nhanh (lkh, lkh-phone, lkh-n, lkh-go, lkh-res)');
  ok(idx.indexOf('id="lkh"') > idx.indexOf('id="tab-list"') && idx.indexOf('id="lkh"') < idx.indexOf('<div class="toolbar">', idx.indexOf('id="tab-list"')), 'o nam NGAY DAU tab Danh sach KH (trang chu), truoc thanh cong cu');
  ok(/onclick="luckyHomeCreate_\(\)"/.test(idx) && /luckyHomeCreate_\(\)/.test(idx.match(/id="lkh-phone"[^>]*>/)[0]), 'nut Tao ma + phim Enter goi luckyHomeCreate_');
  ok(/LazyJs\.stub\('lucky', \[[^\]]*'luckyHomeCreate_'[^\]]*'luckyHomeCopy_'[^\]]*'luckyHomeClear_'[^\]]*\]\)/.test(nav) && /'luckyOpen_'/.test(nav.match(/LazyJs\.stub\('lucky'[^\n]*/)[0]), 'js/29: stub nap-khi-can co du 3 ham o nhanh + luckyOpen_');
  finished = true;
  console.log(fails ? fails + ' FAIL' : 'ALL LUCKY-HOME TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
