#!/usr/bin/env node
// Test js/111-lucky.js (tab "Mã bốc thăm" B4a: form tạo mã + Copy). Chạy: node tools/test-lucky-ui.js -> "ALL LUCKY-UI TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log((c ? 'ok   ' : 'FAIL ') + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', 'js', '111-lucky.js'), 'utf8');
const TEXT = 'Em gửi chị 2 mã bốc thăm trúng thưởng sau nhé:\n1. T12-AAAAAA\n2. T12-BBBBBB\nChúc chị may mắn và mang về giải thưởng cao nhất.';
let finished = false; process.on('exit', c => { if (!finished && !c) { console.log('FAIL test khong chay den cuoi (treo/loi bat dong bo)'); process.exitCode = 1; } });   // bat truong hop treo → thoat 0 im lang
(async () => {
  const calls = [], els = {}, copied = [];
  let reply = { ok: true, batchId: 'LB1', codes: ['T12-AAAAAA', 'T12-BBBBBB'], text: TEXT };
  const vals = { 'lk-phone': '0966 238 929', 'lk-name': 'Chị Lan', 'lk-date': '2026-12-16', 'lk-n': '2' };
  const ctx = { console, JSON, Math, Object, Array, String, Number, Promise, Date, RegExp, Error, gsUrl: 'https://gas', localStorage: { getItem: () => 'TOK' }, _EXTRA_TABS: {}, _authAccount: null, _bootstrapAdmin: false,
    navigator: { clipboard: { writeText: async t => { copied.push(t); } } },
    document: { getElementById: id => (id in vals ? { value: vals[id] } : els[id] || null), querySelector: () => ({}) }, fetch: async (u, o) => { calls.push(JSON.parse(o.body)); return { json: async () => reply }; } };
  ctx.registerExtraTab = (id, label) => { ctx._EXTRA_TABS[id] = { label }; };
  vm.createContext(ctx); vm.runInContext(SRC, ctx);
  let went = ''; ctx.switchTab = t => { went = t; };
  ctx.luckyOpen_(); ok(!ctx._EXTRA_TABS.lucky && !went, 'chua dang nhap -> khong mo');
  ctx._authAccount = { role: 'sale' }; ctx.luckyOpen_(); ok(!!ctx._EXTRA_TABS.lucky && went === 'lucky', 'sale (khong can admin) -> tao tab va chuyen toi');
  const wrap = { innerHTML: '', addEventListener() {} }; els['xt-wrap-lucky'] = wrap; ctx._lkRender();
  ok(/id="lk-phone"/.test(wrap.innerHTML) && /id="lk-date"/.test(wrap.innerHTML) && /value="\d{4}-\d{2}-\d{2}"/.test(wrap.innerHTML) && /<option value="5">/.test(wrap.innerHTML) && !/<option value="6">/.test(wrap.innerHTML), 'form co SDT, ngay (mac dinh hom nay), so ma 1-5');
  els['lk-res'] = { innerHTML: '' };
  await ctx._lkCreate(false);
  ok(calls.length === 1 && calls[0].action === 'luckyCreate' && calls[0].token === 'TOK' && calls[0].phone === '0966 238 929' && calls[0].date === '2026-12-16' && calls[0].n === 2 && calls[0].name === 'Chị Lan' && !('force' in calls[0]), 'goi dung action + token + SDT/ngay/so ma/ten, khong gui force');
  let h = els['lk-res'].innerHTML;
  ok(/T12-AAAAAA/.test(h) && /T12-BBBBBB/.test(h) && /Em gửi chị 2 mã/.test(h) && /data-lk="copy"/.test(h), 'hien ma + cau gui khach + nut Copy');
  await ctx._lkCopy(); ok(copied.length === 1 && copied[0] === TEXT && /Đã copy/.test(els['lk-res'].innerHTML), 'Copy dung nguyen van `text` cua server va bao da copy');
  // clipboard hong -> dung execCommand; that bai -> bao loi
  ctx.navigator.clipboard.writeText = async () => { throw new Error('denied'); };
  let execd = 0; ctx.document.createElement = () => ({ style: {}, select() {}, remove() {} }); ctx.document.body = { appendChild() {} }; ctx.document.execCommand = () => { execd++; return true; };
  ctx._lk.copied = false; await ctx._lkCopy(); ok(execd === 1 && ctx._lk.copied, 'clipboard bi chan -> dung phuong an du phong');
  ctx.document.execCommand = () => false; ctx._lk.copied = false; await ctx._lkCopy(); ok(!ctx._lk.copied && /Không copy được/.test(els['lk-res'].innerHTML), 'khong copy duoc -> bao ro');
  // loi
  reply = { ok: false, code: 'DUP', error: 'x', existing: ['T12-AAAAAA', 'T12-BBBBBB'] }; await ctx._lkCreate(false); h = els['lk-res'].innerHTML;
  ok(/đã có 2 mã/.test(h) && /T12-AAAAAA/.test(h) && /16\/12\/2026/.test(h) && !/data-lk="force"/.test(h), 'trung lo: bao ro so ma da co + ngay, sale thuong KHONG co nut tao them');
  ctx._authAccount = { role: 'admin' }; await ctx._lkCreate(false); ok(/data-lk="force"/.test(els['lk-res'].innerHTML), 'admin thay nut "Tao them lo"');
  reply = { ok: true, codes: ['T12-CCCCCC'], text: 't' }; await ctx._lkCreate(true); ok(calls[calls.length - 1].force === true && /T12-CCCCCC/.test(els['lk-res'].innerHTML), 'bam Tao them lo → gui force:true');
  for (const [c, re] of [['AUTH', /hết hạn/], ['PHONE', /SĐT chưa đúng/], ['BUSY', /bận/], ['N', /1 đến 5/], ['DATE', /Ngày/]]) { reply = { ok: false, code: c, error: 'RAW' }; await ctx._lkCreate(false); ok(re.test(els['lk-res'].innerHTML) && !/RAW/.test(els['lk-res'].innerHTML), 'loi ' + c + ' → thong bao de hieu'); }
  reply = { ok: false, error: 'Loi la' }; await ctx._lkCreate(false); ok(/Không tạo được mã/.test(els['lk-res'].innerHTML), 'loi khong ro → bao chung');
  ctx.fetch = async () => { throw new Error('net'); }; await ctx._lkCreate(false); ok(/Không kết nối/.test(els['lk-res'].innerHTML) && !ctx._lk.busy, 'mat mang → bao loi, nha trang thai busy');
  // kiem tra dau vao phia client: khong goi server
  const n0 = calls.length; ctx.fetch = async (u, o) => { calls.push(JSON.parse(o.body)); return { json: async () => reply }; };
  vals['lk-phone'] = '123'; await ctx._lkCreate(false); ok(calls.length === n0 && /SĐT chưa đúng/.test(els['lk-res'].innerHTML), 'SDT ngan → bao loi, khong goi server');
  vals['lk-phone'] = '0966238929'; vals['lk-n'] = '7'; await ctx._lkCreate(false); ok(calls.length === n0 && /1 đến 5/.test(els['lk-res'].innerHTML), 'so ma 7 (>5) → khong goi server');
  vals['lk-n'] = '2';
  // bam 2 lan lien tiep chi gui 1 yeu cau
  const waits = []; ctx.fetch = (u, o) => new Promise(res => { calls.push(JSON.parse(o.body)); waits.push(res); }); const n1 = calls.length;
  const p1 = ctx._lkCreate(false), p2 = ctx._lkCreate(false); waits[0]({ json: async () => ({ ok: true, codes: ['T12-DDDDDD'], text: 't' }) }); await p1; await p2;
  ok(calls.length === n1 + 1, 'bam Tao ma 2 lan lien tiep → chi 1 yeu cau (khong tao trung)');
  // chong chen HTML
  ctx._lk.err = ''; ctx._lk.res = { codes: ['<img src=x onerror=1>'], text: '<script>alert(1)</script>' }; ctx._lkRenderRes(); h = els['lk-res'].innerHTML; ok(h.indexOf('<img') < 0 && h.indexOf('<script') < 0, 'chong chen HTML o ma va cau gui khach');
  vals['lk-name'] = '"><script>'; ctx._lk.name = '"><script>'; ctx._lkRender(); ok(wrap.innerHTML.indexOf('"><script>') < 0, 'chong chen HTML o o nhap');
  // doi tai khoan
  ctx._lk.res = { codes: ['T12-EEEEEE'], text: 't' }; ctx._authAccount = null; ctx._lkCleanup(); ok(!ctx._EXTRA_TABS.lucky && ctx._lk.res === null && ctx._lk.phone === '', 'dang xuat → go tab, xoa ma dang hien');
  const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), nav = rd('js/29-sidenav.js');
  ok(/type="text\/lazy" data-lazy="lucky" src="js\/111-lucky\.js\?v=\d+[a-z]*"/.test(rd('index.html')), 'index.html nap khi can');
  ok(/LazyJs\.stub\('lucky', \['luckyOpen_'(, 'luckyHome\w+_')*\]\)/.test(nav) && nav.includes("'act:lucky'") && /lucky:\s+\{[^}]*f:'luckyOpen_' \}/.test(nav) && !/lucky:[^\n]*admin:true/.test(nav), 'menu + stub trong js/29, KHONG gioi han admin');
  finished = true;
  console.log(fails ? fails + ' FAIL' : 'ALL LUCKY-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
