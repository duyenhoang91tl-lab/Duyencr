#!/usr/bin/env node
// Test UI nhap API key POS (js/109-pos-key.js, nap khi can). Chay: node tools/test-pos-key-ui.js -> "ALL POS-KEY-UI TESTS PASSED".
const fs = require('fs'), path = require('path'), vm = require('vm');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
const M = require(path.join(root, 'js/109-pos-key.js'));
const idx = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

// 1) escape: ten shop/key che khong chen duoc HTML
ok(M.posKeyEsc_('<img onerror=x>"\'&') === '&lt;img onerror=x&gt;&quot;&#39;&amp;', 'posKeyEsc_ thoat < > " \' &');
ok(M.posKeyShopsHtml_([{ id: '1', name: '<b>A</b>' }], '').indexOf('<b>') < 0, 'ten shop co the bi chen HTML -> da thoat');
ok(/border:1px solid #047857/.test(M.posKeyShopsHtml_([{ id: '1', name: 'A' }, { id: '2', name: 'B' }], '2').split('</button>')[1]) && !/#047857/.test(M.posKeyShopsHtml_([{ id: '1', name: 'A' }], '2')), 'chi shop dang chon duoc to xanh');

// 2) trang thai hien thi: KHONG co o nao chua key that, chi ban che
const stOn = M.posKeyHtml_({ configured: true, masked: 'abcdef***6789 (32 ky tu)', shopId: '7' });
ok(stOn.indexOf('abcdef***6789') > 0 && /data-poskey="del"/.test(stOn) && /value="7"/.test(stOn), 'da cai key: hien ban che, co nut Xoa, dien san ma shop');
const stOff = M.posKeyHtml_({ configured: false, masked: '', shopId: '' });
ok(/Chưa cài key/.test(stOff) && !/data-poskey="del"/.test(stOff), 'chua cai key: khong co nut Xoa');
ok(/type="password"/.test(stOff), 'o nhap key la password (khong hien tren man hinh)');
ok(M.posKeyHtml_({ configured: true, masked: 'x', shopId: '"><script>' }).indexOf('"><script>') < 0, 'ma shop luu san bi chen HTML -> da thoat');

// 3) cau ket qua Thu ket noi
let t = M.posKeyTestText_({ ok: true, shop: { id: '7', name: 'Shop A' }, variations: 321 });
ok(t.ok && /Shop A/.test(t.text) && /321/.test(t.text), 'thu OK 1 shop: ten shop + so bien the');
t = M.posKeyTestText_({ ok: true, needShop: true, shops: [{}, {}] });
ok(t.ok && /2 shop/.test(t.text), 'nhieu shop: bao phai chon shop');
t = M.posKeyTestText_({ ok: false, error: 'POS API tra ma 401' });
ok(!t.ok && /401/.test(t.text), 'loi: hien nguyen thong bao tu backend');
ok(!M.posKeyTestText_(null).ok, 'khong phan hoi -> bao loi');

// 3b) Xem mau don POS: nut chi hien khi da cai key; chu gon co du ma HTTP/duong dan/mau
ok(/data-poskey="probe"/.test(stOn) && !/data-poskey="probe"/.test(stOff), 'nut Xem mau don chi hien khi da cai key');
const pt = M.posKeyProbeText_({ shop: 'A', shopId: '7', from: '2026-12-01', to: '2026-12-01', tries: [{ variant: 'epoch', http: 200, total: 2, count: 2, paths: { 'items[]': 'object', total_price: 'number' }, sample: { total_price: 1 } }, { variant: 'start_date', http: 400 }] });
ok(/epoch → HTTP 200 · tổng 2/.test(pt) && /items\[\]: object/.test(pt) && /MẪU: \{"total_price":1\}/.test(pt) && /start_date → HTTP 400/.test(pt), 'chu gon: HTTP, tong, duong dan truong, mau');

// 4) posKeyCall_: gui token + action, map ma AUTH/FORBIDDEN/unknown action ra tieng Viet
global.localStorage = { getItem: k => k === 'ome_sess_token' ? 'TOK123' : null };
(async () => {
  let sent = null;
  const mk = d => async (u, o) => { sent = JSON.parse(o.body); return { json: async () => d }; };
  let r = await M.posKeyCall_('http://gas', 'posKeySave', { key: 'K', shopId: '7' }, mk({ ok: true }));
  ok(sent.action === 'posKeySave' && sent.token === 'TOK123' && sent.key === 'K' && sent.shopId === '7', 'gui dung action + token + key + shopId');
  r = await M.posKeyCall_('http://gas', 'posKeyStatus', {}, mk({ error: 'x', code: 'AUTH' }));
  ok(!r.ok && /hết hạn/.test(r.error), 'AUTH -> bao het phien');
  r = await M.posKeyCall_('http://gas', 'posKeyStatus', {}, mk({ error: 'x', code: 'FORBIDDEN' }));
  ok(!r.ok && /admin/.test(r.error), 'FORBIDDEN -> bao chi admin');
  r = await M.posKeyCall_('http://gas', 'posKeyStatus', {}, mk({ error: 'Unknown action: posKeyStatus' }));
  ok(!r.ok && /chờ deploy/.test(r.error), 'backend chua deploy -> huong dan cho Actions');
  r = await M.posKeyCall_('', 'posKeyStatus', {}, mk({}));
  ok(!r.ok && /GAS/.test(r.error), 'chua co link GAS -> bao');
  r = await M.posKeyCall_('http://gas', 'posKeyStatus', {}, async () => { throw new Error('mang'); });
  ok(!r.ok && /mang/.test(r.error), 'loi mang -> bao loi, khong nem ra ngoai');

  // 5) day dien trong index.html: nut an mac dinh, the lazy co, KHONG phai the script thuong (khong tinh vao tran JS)
  const sn = fs.readFileSync(path.join(root, 'js/29-sidenav.js'), 'utf8');
  ok(/poskey:\s*\{[^\n]*f:'posKeyOpen_', admin:true/.test(sn), 'muc menu act:poskey goi posKeyOpen_ va CHI admin');
  ok(/'act:pancakemap','act:poskey'/.test(sn), 'act:poskey nam trong nhom Cai dat team');
  ok(/LazyJs\.stub\('poskey', \['posKeyOpen_'\]\)/.test(sn), 'stub nap-khi-can posKeyOpen_ o js/29');
  ok(/<script type="text\/lazy" data-lazy="poskey" src="js\/109-pos-key\.js\?v=[^"]+"><\/script>/.test(idx), 'the text/lazy poskey tro dung js/109-pos-key.js');
  ok(!/<script src="js\/109-pos-key\.js/.test(idx), 'KHONG nap ngay (tranh vuot tran 900 KB)');
  ok(!/poskeybtn/.test(idx), 'khong con nut mo coi trong modal Tac vu du lieu (modal nay khong ai mo)');
  // stub that su: bam muc -> LazyJs.load('poskey') roi goi ham that
  const ctxS = { window: {}, document: {}, console }; ctxS.window = ctxS; ctxS.LazyJs = { stub: (n, fns) => { ctxS.__stub = [n, fns]; } };
  vm.createContext(ctxS); vm.runInContext("if (window.LazyJs) LazyJs.stub('poskey', ['posKeyOpen_']);", ctxS);
  ok(ctxS.__stub && ctxS.__stub[0] === 'poskey' && ctxS.__stub[1][0] === 'posKeyOpen_', 'dong stub chay dung khi LazyJs co mat');
  // 6) vm: file chay duoc nhu script thuong, dinh nghia hai ham cua vao
  const ctx2 = { console, document: {}, fetch: null }; vm.createContext(ctx2);
  vm.runInContext(fs.readFileSync(path.join(root, 'js/109-pos-key.js'), 'utf8'), ctx2);
  ok(typeof ctx2.posKeyOpen_ === 'function', 'script thuong dinh nghia posKeyOpen_ (LazyJs goi duoc)');
  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-KEY-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
