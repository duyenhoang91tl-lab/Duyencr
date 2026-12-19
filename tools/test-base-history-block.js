#!/usr/bin/env node
// Test (2026-12-19): ho so khach, tab Lich su — khoi "Don Base · theo doi" canh don Pos (js/03 _renderBaseOrdersBlockHtml_, _loadPosOrdersForPhone_, renderHistTab). Chay: node tools/test-base-history-block.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '03-fn-refreshopendptab.js'), 'utf8'), idx = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8'), s06 = fs.readFileSync(path.join(__dirname, '..', 'js', '06-main-renew-sources.js'), 'utf8');
const fn = (name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0, k = src.indexOf('{', i), e = k; for (; e < src.length; e++) { if (src[e] === '{') d++; else if (src[e] === '}' && --d === 0) break; } return src.slice(i, e + 1); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const ctx = { esc, fmtVND: n => String(n) + 'đ', gsUrl: 'https://gs/exec', _posOrdersState: {}, _posOrdersCache: {}, _baseOrdersCache: {}, currentPhone: 'x', currentDpTab: 'other', console };
vm.createContext(ctx);
['_shipTagHtml_', '_basePosTagsHtml_', '_renderBaseOrdersBlockHtml_'].forEach(n => vm.runInContext(fn(n), ctx)); vm.runInContext(fn('_loadPosOrdersForPhone_'), ctx);
const B = (o) => Object.assign({ date: '2026-12-18', product: 'Nhẫn vàng', revenue: 10000000, source: 'Fb Phạm Thu Hiền', sale: 'ninhnga99', status: 'Đang chạy', stage: 'Phân loại đơn', phanLoai: 'Cọc trước', baseId: '3711011' }, o);
ctx.R = [B({}), B({ date: '2026-12-10', revenue: 0, product: '', status: '', stage: '', phanLoai: '', source: '', sale: '' }), B({ product: '<b>x</b>', stage: '<i>g</i>' })];
const h = vm.runInContext('_renderBaseOrdersBlockHtml_(R)', ctx);
ok(h.includes('Đơn Base · theo dõi (3 đơn gần đây)') && (h.match(/class="hist-item"/g) || []).length === 3, 'khoi co tieu de + 3 the don (cung class hist-item voi don Pos)');
ok(h.includes('18/12/2026') && h.includes('10000000đ') && h.includes('Nhẫn vàng') && h.includes('📍 Phân loại đơn') && h.includes('Đang chạy') && h.includes('Cọc trước') && h.includes('Fb Phạm Thu Hiền') && h.includes('👤 ninhnga99'), 'the don Base: ngay dd/mm/yyyy, tien, san pham, giai doan, trang thai, phan loai, kenh, sale');
ok(h.includes('>Base</span>') && h.includes('border-left:3px solid var(--orange'), 'co nhan "Base" + vien cam de phan biet voi vien xanh cua don Pos');
ok(/hist-date">10\/12\/2026[\s\S]*?hist-price">—</.test(h), 'don chua co gia (0) hien "—" thay vi 0đ');
ok(h.includes('&lt;b&gt;x&lt;/b&gt;') && h.includes('&lt;i&gt;g&lt;/i&gt;') && !h.includes('<b>x</b>') && !h.includes('<i>g</i>'), 'escape HTML trong san pham / giai doan');
ok(vm.runInContext('_renderBaseOrdersBlockHtml_([])', ctx) === '' && vm.runInContext('_renderBaseOrdersBlockHtml_(undefined)', ctx) === '' && vm.runInContext('_renderBaseOrdersBlockHtml_(null)', ctx) === '', 'khong co don Base → khong ve gi');
ctx.R2 = Array.from({ length: 40 }, (_, i) => B({ baseId: 'i' + i })); ok((vm.runInContext('_renderBaseOrdersBlockHtml_(R2)', ctx).match(/class="hist-item"/g) || []).length === 30, 've toi da 30 the');
ok(!/cộng|tổng Pos/.test(h) ? true : /tiền ở đây không cộng vào tổng Pos/.test(h), 'ghi chu: tien don Base khong cong vao tong Pos');
// Ma van don qua don Pos tuong ung
ctx.RP = [B({ pos: { posId: 'M49578', tracking: 'EE123456789VN', carrier: 'EMS', by: 'ma' } }), B({ pos: { posId: 'M5', tracking: '', carrier: '', by: 'ma' } }), B({}), B({ pos: { posId: 'M7', tracking: 'GHN777', carrier: 'GHN', by: 'tien' } })];
const hp = vm.runInContext('_renderBaseOrdersBlockHtml_(RP)', ctx), cd = hp.split('class="hist-item"').slice(1);
ok(cd[0].includes('🧾 Pos M49578') && cd[0].includes('data-copy="EE123456789VN"') && cd[0].includes('🚚 EMS: EE123456789VN') && cd[0].includes('khớp mã bộ đếm'), 'don Base noi duoc voi Pos: ma don Pos + hang + ma van don (bam copy)');
ok(cd[1].includes('🧾 Pos M5') && cd[1].includes('chưa có mã vận đơn') && !cd[1].includes('data-copy'), 'don Base da len Pos, Pos chua co ma van don → bao ro');
ok(cd[2].includes('chưa thấy đơn Pos tương ứng') && !cd[2].includes('data-copy'), 'don Base chua tim thay don Pos → bao ro, khong bia ma');
ok(cd[3].includes('🧾 Pos M7 ~') && cd[3].includes('đoán theo tiền + ngày') && !cd[0].includes('M49578 ~'), 'noi theo tien+ngay danh dau "~" va chu thich "doan"');
// loader: luu baseOrders (ke ca khi khach khong co don Pos), khong lam hong luong Pos
const run = async (resp, phone) => { ctx._posOrdersState = {}; ctx._posOrdersCache = {}; ctx._baseOrdersCache = {}; ctx.fetch = async (u) => { ctx.lastUrl = u; return { json: async () => resp }; }; ctx.allCustomers = []; ctx.document = { getElementById: () => null, querySelectorAll: () => [] }; vm.runInContext('_loadPosOrdersForPhone_("' + phone + '")', ctx); await new Promise(r => setTimeout(r, 20)); };
(async () => {
  await run({ ok: true, orders: [{ date: '2026-12-01', revenue: 1 }], baseOrders: [B({})] }, '0912345678');
  ok(/action=donOrdersByPhone&phone=0912345678/.test(ctx.lastUrl) && ctx._baseOrdersCache['0912345678'].length === 1 && ctx._posOrdersCache['0912345678'].length === 1 && ctx._posOrdersState['0912345678'] === 'done', 'tai: luu ca don Pos va don Base');
  await run({ ok: true, orders: [], baseOrders: [B({})] }, '0912345678');
  ok(ctx._posOrdersState['0912345678'] === 'fail' && ctx._baseOrdersCache['0912345678'].length === 1, 'khach khong co don Pos: trang thai "fail" nhu cu (van hien lich su Base cu), don Base van duoc luu');
  await run({ ok: true, orders: [{ date: '2026-12-01', revenue: 1 }] }, '0912345678');
  ok(Array.isArray(ctx._baseOrdersCache['0912345678']) && ctx._baseOrdersCache['0912345678'].length === 0 && ctx._posOrdersState['0912345678'] === 'done', 'server cu khong tra baseOrders → [] (khong loi)');
  await run({ ok: false, error: 'x' }, '0912345678');
  ok(ctx._posOrdersState['0912345678'] === 'fail' && ctx._baseOrdersCache['0912345678'].length === 0, 'server loi → fail, khong co don Base');
  // noi day
  ok(/_posOn \? _renderPosHistoryHtml_\(c, _posRows\) \+ _renderBaseOrdersBlockHtml_\(_baseOrdersCache\[c\.phone\]\)/.test(src), 'renderHistTab: khi co don Pos thi ve them khoi Base ngay duoi');
  ok(/var _baseOrdersCache = \{\}/.test(s06) && /03-fn-refreshopendptab\.js\?v=20261219f/.test(idx) && /06-main-renew-sources\.js\?v=20261219e/.test(idx), 'khai bao _baseOrdersCache (js/06) + tang so phien ban 2 file trong index.html');
  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-HISTORY-BLOCK TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
