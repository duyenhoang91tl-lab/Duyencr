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
const longPaths = {}; for (let i = 0; i < 400; i++) longPaths['truong' + i] = 'string';
const pt2 = M.posKeyProbeText_({ shop: 'A', shopId: '7', from: 'a', to: 'b', tries: [{ variant: 'epoch', http: 200, paths: longPaths, sample: { a: 'x'.repeat(15000) } }], nguon: { http: 200, n: 3, total: 84, byNguon: { Facebook: { n: 2, account: 1 } }, rows: [{ id: 'M1', src: 'Facebook', account: '595079630356410' }] } });
ok(/TÓM TẮT NGUỒN ĐƠN/.test(pt2) && /về 3\/84/.test(pt2) && /Facebook: \{"n":2,"account":1\}/.test(pt2) && /"account":"595079630356410"/.test(pt2), 'probe text: co muc TOM TAT NGUON (dem truong + don mau)');
ok(pt2.indexOf('TÓM TẮT NGUỒN ĐƠN') < 120, 'TOM TAT NGUON nam o DAU van ban (khong bi cat khi sao chep >20.000 ky tu)');


// 3c) DONG BO DON POS: khoang ngay, cau tom tat, luong xem truoc -> ghi (chot an toan)
ok(M.posKeySyncCheck_('2026-12-01', '2026-12-14') === '' && /Chọn đủ/.test(M.posKeySyncCheck_('', '2026-12-14')) && /sau hoặc bằng/.test(M.posKeySyncCheck_('2026-12-14', '2026-12-01')) && /45 ngày/.test(M.posKeySyncCheck_('2026-10-01', '2026-12-14')), 'khoang ngay: hop le / thieu / dao nguoc / qua 45 ngay');
ok(/^\d{4}-\d{2}-\d{2}$/.test(M.posKeyYmdToday_()), 'ngay hom nay dang yyyy-MM-dd');
const dry = { ok: true, dryRun: true, mode: 'tay', shop: 'Shop A', fetched: 123, total: 123, pages: 2, partial: false, beforeFrom: 4, plan: { append: 120, update: 3, unchanged: 0, cancelled: 1, skippedDeleted: 2, noId: 0, dupOrders: 0, dupSheetIds: [] }, sample: [] };
let st1 = M.posKeySyncText_(dry);
ok(/XEM TRƯỚC — CHƯA ghi/.test(st1) && /123\/123 đơn \(2 trang\)/.test(st1) && /thêm mới 120 · cập nhật 3 · không đổi 0 · hủy 1/.test(st1) && /trước ngày bắt đầu POS: 4/.test(st1) && /đơn xoá chưa có: 2/.test(st1) && !/⚠/.test(st1) && /Ghi vào sheet pos/.test(st1), 'tom tat xem truoc: so don + ke hoach + bo qua, khong canh bao khi sach');
st1 = M.posKeySyncText_(Object.assign({}, dry, { partial: true, nextPage: 3, plan: Object.assign({}, dry.plan, { dupOrders: 2, dupSheetIds: ['M1'] }) }));
ok(/CHƯA HẾT.*trang 3/.test(st1) && /trùng đơn trong API: 2/.test(st1) && /trùng mã trong sheet: 1/.test(st1), 'partial: bao con trang tiep; canh bao trung don/trung ma');
st1 = M.posKeySyncText_(Object.assign({}, dry, { dryRun: false, written: { appended: 120, updated: 3, deferred: 5 } }));
ok(/ĐÃ GHI/.test(st1) && /thêm 120 · cập nhật 3 · hoãn 5/.test(st1), 'sau khi ghi: so dong da ghi + so hoan');
ok(M.posKeySyncText_({ ok: false, error: 'Chua cai API key POS.' }) === 'Chua cai API key POS.' && /Không đồng bộ/.test(M.posKeySyncText_(null)), 'loi backend hien nguyen van');
ok(/data-poskey="syncdry"/.test(stOn) && /data-poskey="syncgo"[^>]*disabled/.test(stOn) && /id="poskey-from"[^>]*value="2026-12-01"/.test(stOn) && !/data-poskey="syncdry"/.test(stOff), 'khu dong bo chi hien khi da cai key; nut Ghi tat san; tu ngay mac dinh 01/12');

// 3d) CHI duyenht (15/12/2026): lop giao dien — chot that o may chu (test-pos-key.js)
const setAcct = a => { global._authAccount = a; };
setAcct({ username: 'duyenht', role: 'admin' }); ok(M.posKeyOwnerOk_() === true, 'duyenht -> duoc');
setAcct({ username: '  DuyenHT ', role: 'admin' }); ok(M.posKeyOwnerOk_() === true, 'duyenht viet hoa/thua khoang trang -> duoc');
setAcct({ username: 'ngoc', role: 'admin' }); ok(M.posKeyOwnerOk_() === false, 'admin khac -> KHONG');
setAcct({ username: 'duyenht2', role: 'admin' }); ok(M.posKeyOwnerOk_() === false, 'ten gan giong (duyenht2) -> KHONG (so khop nguyen ven)');
setAcct(null); ok(M.posKeyOwnerOk_() === false, 'chua dang nhap / admin khoi tao khong co username -> KHONG');
delete global._authAccount;
const sn = fs.readFileSync(path.join(root, 'js/29-sidenav.js'), 'utf8');
ok(/poskey:\s*\{[^}]*admin:true, owner:'duyenht'/.test(sn), 'sidenav: muc poskey co owner:duyenht');
ok(/&& isOwnerOk\(ACTS\[k\]\) &&/.test(sn) && /if \(!isOwnerOk\(a\)\) \{/.test(sn), 'sidenav: an muc VA chan runAct khi khong phai chu');
ok(/if \(!posKeyOwnerOk_\(\)\)/.test(fs.readFileSync(path.join(root, 'js/109-pos-key.js'), 'utf8')), 'hop thoai tu chan lan nua');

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


  // 4b) luong xem truoc -> ghi: chot an toan (khong ghi khi chua xem truoc dung khoang ngay)
  const calls = []; let resp = { ok: true, dryRun: true, fetched: 5, total: 5, pages: 1, plan: { append: 5, update: 0, unchanged: 0, cancelled: 0 } };
  const fk = async (u, o) => { calls.push(JSON.parse(o.body)); return { json: async () => resp }; };
  let conf = 0, confirmAns = true; const cf = () => { conf++; return confirmAns; };
  let s0 = await M.posKeySyncStep_(undefined, 'syncgo', { from: '2026-12-01', to: '2026-12-14' }, 'http://gas', fk, cf);
  ok(calls.length === 0 && /Xem trước/.test(s0.say.text) && !s0.say.ok && conf === 0, 'chua xem truoc -> KHONG ghi, khong goi backend, khong hoi xac nhan');
  s0 = await M.posKeySyncStep_(undefined, 'syncdry', { from: '2026-12-01', to: '2026-12-14' }, 'http://gas', fk, cf);
  ok(calls.length === 1 && calls[0].action === 'posOrdersSync' && calls[0].dryRun === true && calls[0].from === '2026-12-01' && calls[0].to === '2026-12-14' && calls[0].token === 'TOK123' && conf === 0, 'xem truoc: goi posOrdersSync dryRun:true + tu/den + token, KHONG hoi xac nhan');
  ok(s0.enableGo === true && s0.state.dry.from === '2026-12-01' && JSON.parse(s0.json).fetched === 5, 'xem truoc xong: mo nut Ghi + tra JSON day du de sao chep');
  let s1 = await M.posKeySyncStep_(s0.state, 'syncgo', { from: '2026-12-01', to: '2026-12-10' }, 'http://gas', fk, cf);
  ok(calls.length === 1 && !s1.say.ok, 'doi khoang ngay sau khi xem truoc -> phai xem truoc lai, khong ghi');
  confirmAns = false;
  s1 = await M.posKeySyncStep_(s0.state, 'syncgo', { from: '2026-12-01', to: '2026-12-14' }, 'http://gas', fk, cf);
  ok(calls.length === 1 && s1.cancelled === true && conf === 1, 'bam Huy o hop xac nhan -> khong goi backend');
  confirmAns = true; resp = { ok: true, dryRun: false, fetched: 5, total: 5, pages: 1, partial: true, nextPage: 2, plan: { append: 5, update: 0, unchanged: 0, cancelled: 0 }, written: { appended: 5, updated: 0, deferred: 0 } };
  s1 = await M.posKeySyncStep_(s0.state, 'syncgo', { from: '2026-12-01', to: '2026-12-14' }, 'http://gas', fk, cf);
  ok(calls.length === 2 && calls[1].dryRun === false && conf === 2 && s1.state.dry === null && s1.enableGo === false && s1.showNext === true && s1.state.nextPage === 2, 'ghi that: dryRun:false sau khi xac nhan; xong phai xem truoc lai; partial -> hien Chay tiep');
  let s2 = await M.posKeySyncStep_(s1.state, 'synctiep', {}, 'http://gas', fk, cf);
  ok(calls.length === 3 && calls[2].dryRun === false && calls[2].page === 2 && calls[2].from === '2026-12-01' && conf === 3, 'chay tiep: giu che do GHI, truyen page:nextPage, xac nhan lai');
  resp = { ok: false, error: 'POS API tra ma 401' };
  let s3 = await M.posKeySyncStep_(s0.state, 'syncdry', { from: '2026-12-01', to: '2026-12-14' }, 'http://gas', fk, cf);
  ok(!s3.say.ok && /401/.test(s3.say.text) && s3.state === s0.state, 'loi backend: hien loi, giu nguyen trang thai cu (khong mo nut Ghi nham)');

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
  // 7) B3c: TU DONG DONG BO — trang thai + bat/tat
  { const base = { ok: true, configured: true, trigger: false, triggerKnown: true, everyMinutes: 10, last: 0, lastVN: '', tick: null, sourceOn: false, from: '2026-12-01', rows: 0 };
    let t = M.posKeyAutoText_(base).join('\n');
    ok(/Chưa bật tự đồng bộ/.test(t) && /Chưa đồng bộ lần nào/.test(t) && /01\/12\/2026/.test(t) && /CHƯA dùng sheet pos/.test(t), 'trang thai ban dau: tat, chua dong bo, bao cao chua dung sheet pos: ' + t);
    const on = Object.assign({}, base, { trigger: true, last: 1, lastVN: '14/12/2026 12:00', rows: 120, sourceOn: true, tick: { t: '2026-12-14T05:00:00.000Z', ok: true, appended: 3, updated: 1 } });
    t = M.posKeyAutoText_(on).join('\n');
    ok(/Đang TỰ đồng bộ mỗi 10 phút/.test(t) && /14\/12\/2026 12:00/.test(t) && /ghi mới 3, cập nhật 1/.test(t) && /120 dòng/.test(t) && /ĐANG đọc đơn từ sheet pos/.test(t), 'dang bat: hien moc, lan chay gan nhat (gio VN 12:00), 120 dong, bao cao dang dung sheet pos: ' + t);
    ok(/Lần chạy gần nhất 14\/12\/2026 12:00/.test(t), 'gio lan chay gan nhat doi UTC → gio VN (05:00Z = 12:00)');
    ok(/LỖI — hong/.test(M.posKeyAutoText_(Object.assign({}, on, { tick: { t: '2026-12-14T05:00:00Z', ok: false, error: 'hong' } })).join('\n')), 'tick loi → hien LOI + noi dung');
    ok(/bận/.test(M.posKeyAutoText_(Object.assign({}, on, { tick: { t: '2026-12-14T05:00:00Z', ok: false, busy: true, error: 'x' } })).join('\n')) && !/LỖI/.test(M.posKeyAutoText_(Object.assign({}, on, { tick: { t: '2026-12-14T05:00:00Z', ok: false, busy: true, error: 'x' } })).join('\n')), 'tick ban → noi "ban", khong bao LOI do');
    ok(/còn dở/.test(M.posKeyAutoText_(Object.assign({}, on, { tick: { t: '2026-12-14T05:00:00Z', ok: true, partial: true } })).join('\n')), 'tick partial → bao con do');
    ok(/Không tải được/.test(M.posKeyAutoText_({ ok: false }).join('')) && M.posKeyAutoText_({ ok: false, error: 'FORBIDDEN-x' })[0] === 'FORBIDDEN-x', 'loi tai trang thai → hien dung loi');
    ok(/\?/.test(M.posKeyAutoText_(Object.assign({}, base, { triggerKnown: false }))[0]), 'khong doc duoc trigger → hien dau ?, khong noi tat/bat');
    // nut: dang tat → Bat; dang bat → Tat; loi → khong nut; chen HTML → thoat
    ok(/data-poskey="autoon"/.test(M.posKeyAutoHtml_(base)) && !/autooff/.test(M.posKeyAutoHtml_(base)), 'dang tat → chi nut Bat');
    ok(/data-poskey="autooff"/.test(M.posKeyAutoHtml_(on)) && !/autoon/.test(M.posKeyAutoHtml_(on)), 'dang bat → chi nut Tat');
    ok(!/data-poskey/.test(M.posKeyAutoHtml_({ ok: false, error: 'x' })), 'loi → khong hien nut bat/tat');
    ok(M.posKeyAutoHtml_(Object.assign({}, on, { tick: { t: '2026-12-14T05:00:00Z', ok: false, error: '<img onerror=x>' } })).indexOf('<img') < 0, 'noi dung loi co the chen HTML → da thoat');
    ok(/data-poskey="autoon"/.test(M.posKeyAutoHtml_(Object.assign({}, base, { triggerKnown: false }))), 'khong doc duoc trigger → van cho thu Bat');
    // bat/tat
    const calls = []; const fk = (resp) => async (u, o) => { calls.push(JSON.parse(o.body)); return { json: async () => resp }; };
    let r = await M.posKeyAutoStep_('autoon', 'http://gs', fk(Object.assign({}, on)), () => false);
    ok(r.cancelled === true && calls.length === 0, 'bat ma khong xac nhan → KHONG goi may chu');
    r = await M.posKeyAutoStep_('autoon', 'http://gs', fk(Object.assign({}, on)), () => true);
    ok(r.say.ok && calls.length === 1 && calls[0].action === 'posSyncTrigger' && calls[0].on === true && r.ss.trigger === true, 'xac nhan → goi posSyncTrigger on:true');
    r = await M.posKeyAutoStep_('autooff', 'http://gs', fk(Object.assign({}, base)), () => false);
    ok(r.say.ok && calls[1].on === false && !r.cancelled, 'tat KHONG can xac nhan (an toan) → goi on:false');
    r = await M.posKeyAutoStep_('autoon', 'http://gs', fk(Object.assign({}, base)), () => true);
    ok(r.say.ok === false && /posSyncCaiTrigger/.test(r.say.text), 'may chu tra trigger:false sau khi bat → bao loi + huong dan, khong noi da bat');
    r = await M.posKeyAutoStep_('autoon', 'http://gs', fk({ ok: false, error: 'Khong bat/tat duoc trigger tu web' }), () => true);
    ok(r.say.ok === false && /Khong bat\/tat duoc/.test(r.say.text) && r.ss === null, 'may chu bao loi → hien loi that');
    r = await M.posKeyAutoStep_('autoon', 'http://gs', fk({ ok: false, code: 'FORBIDDEN', error: 'x' }), () => true);
    ok(r.say.ok === false && /Chỉ admin/.test(r.say.text), 'khong phai admin → bao chi admin');
    const src = fs.readFileSync(path.join(root, 'js/109-pos-key.js'), 'utf8');
    ok(/autoon/.test(src) && /id=\\?"poskey-autobody/.test(src) && /posSyncStatus/.test(src), 'man hinh co khu "Tu dong bo" + goi posSyncStatus');
    ok(/posKeyHtml_\(\{ configured: true/.test('posKeyHtml_({ configured: true') && /poskey-autobody/.test(M.posKeyHtml_({ configured: true, masked: 'x', shopId: '1' })) && !/poskey-autobody/.test(M.posKeyHtml_({ configured: false, masked: '', shopId: '' })), 'khu tu dong bo chi hien khi da cai key');
    ok(/if \(r && r\.ok && r\.configured\) loadAuto\(\);/.test(src) && /if \(act === 'autoon' \|\| act === 'autooff'\)/.test(src) && /posKeyAutoStep_\(act, gs, fetch,/.test(src), 'man hinh tu nap trang thai khi da cai key + nut Bat/Tat noi dung ham posKeyAutoStep_');
    ok(/109-pos-key\.js\?v=\d{8}[a-z]/.test(idx), 'index.html co ?v= cho 109-pos-key.js (gia tri cu the do workflow kiem ?v= theo noi dung lo; khong khoa cung de moi lan sua file khong lam do test)'); }
  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-KEY-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
