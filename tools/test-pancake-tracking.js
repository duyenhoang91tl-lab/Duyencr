#!/usr/bin/env node
// Test (2026-12-19): Pancake AI "Lich su don" — MA VAN DON cua Pos (bam = copy) tren the don Pos va don Base (qua don Pos tuong ung). Chay: node tools/test-pancake-tracking.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const R = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ct = R('extension-pancake/pancake-content.js'), css = R('extension-pancake/pancake-content.css'), mf = JSON.parse(R('extension-pancake/manifest.json'));
const fn = (head) => { const i = ct.indexOf(head); if (i < 0) throw new Error('thieu ' + head); let d = 0, k = ct.indexOf('{', i), e = k; for (; e < ct.length; e++) { if (ct[e] === '{') d++; else if (ct[e] === '}' && --d === 0) break; } return ct.slice(i, e + 1); };
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const cx = { escapeHtml: esc, _pkFmtMoney_: n => (Math.round(Number(n) || 0)).toLocaleString('vi-VN') + 'đ', _pkIsoToVn_: iso => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || '—'); },
  _pkOrdTime_: () => 0, _pkOrdDay_: () => '', setTimeout: (f) => f(), console };
vm.createContext(cx);
['function _pkShipHtml_(', 'function _pkBasePosHtml_(', 'function _pkHistHtml_(', 'function _pkBaseRecentHtml_('].forEach(h => vm.runInContext(fn(h), cx));
const run = (code) => vm.runInContext(code, cx);
// ── the don Pos ──
cx.POS = [{ date: '2026-12-10', revenue: 3300000, product: 'Nhẫn', source: 'Page HT3', sale: 'a', status: 'Đang giao hàng', note: 'x', posId: 'M49578', carrier: 'EMS', tracking: 'EE123456789VN' }, { date: '2026-12-01', revenue: 1, product: 'Vòng', status: 'Hoàn thành', note: '', posId: 'M1', carrier: '', tracking: '' }];
let h = run('_pkHistHtml_(POS, [])');
ok(h.includes('class="pk-copy" data-copy="EE123456789VN"') && h.includes('🚚 EMS: EE123456789VN 📋') && h.includes('🧾 M49578'), 'don Pos co ma van don: hien hang + ma (bam copy) + ma don Pos');
ok((h.match(/class="pk-copy"/g) || []).length === 1 && !h.includes('chưa có mã vận đơn'), 'don Pos chua co ma van don: khong chen nhan thua (chi hien khi co)');
cx.POS2 = [{ date: '2026-12-10', revenue: 1, tracking: 'EE9"><b>x</b>', carrier: '<i>' }]; h = run('_pkHistHtml_(POS2, [])');
ok(!h.includes('<b>x</b>') && !h.includes('<i>') && h.includes('data-copy="EE9&quot;&gt;&lt;b&gt;x&lt;/b&gt;"'), 'escape HTML (ke ca trong thuoc tinh data-copy) — khong chen duoc ma doc');
cx.BASEONLY = [{ date: '18/12/2026', orderDate: '18/12/2026', revenue: 5, product: 'x', cs: 's', status: 'st', note: 'n' }]; run('_pkOrdTime_ = () => 1; _pkOrdDay_ = () => "18/12/2026"'); h = run('_pkHistHtml_([], BASEONLY)');
ok(!h.includes('pk-copy') && !h.includes('🧾'), 'chua co don Pos (hien danh sach Base cu): khong chen ma van don / ma Pos');
// ── the don Base ──
const B = (o) => Object.assign({ date: '2026-12-18', revenue: 10000000, product: 'Nhẫn vàng', source: 'Page HT3', sale: 'ninhnga99', status: 'Đang chạy', stage: 'Tạo đơn POS' }, o);
cx.RB = [B({ pos: { posId: 'M49578', tracking: 'EE123456789VN', carrier: 'EMS', status: 'Đang giao hàng', by: 'ma' } }), B({ pos: { posId: 'M5', tracking: '', carrier: '', by: 'ma' } }), B({}), B({ pos: { posId: 'M7', tracking: 'GHN777', carrier: 'GHN', by: 'tien' } })];
h = run('_pkBaseRecentHtml_(RB)');
const cards = h.split('class="pk-hist-item base"').slice(1);
ok(cards.length === 4 && cards[0].includes('🧾 Pos M49578') && cards[0].includes('data-copy="EE123456789VN"') && cards[0].includes('🚚 EMS: EE123456789VN'), 'don Base noi duoc voi Pos: hien ma don Pos + hang + ma van don (copy)');
ok(cards[1].includes('🧾 Pos M5') && cards[1].includes('chưa có mã vận đơn') && !cards[1].includes('pk-copy'), 'don Base da len Pos nhung Pos chua co ma van don: bao "chua co ma van don"');
ok(cards[2].includes('chưa thấy đơn Pos tương ứng') && !cards[2].includes('pk-copy'), 'don Base chua tim thay don Pos: bao ro (khong bia ma)');
ok(cards[3].includes('🧾 Pos M7 ~') && cards[3].includes('đoán theo tiền + ngày') && cards[0].includes('khớp mã bộ đếm') && !cards[0].includes('M49578 ~'), 'noi theo tien+ngay danh dau "~" + chu thich "doan"; noi theo ma khong co dau "~"');
// ── bam copy ──
(async () => {
  const handlers = {}; let copied = null, label = 'ORIG';
  const el = { getAttribute: (k) => (k === 'data-copy' ? 'EE123456789VN' : null), get textContent() { return label; }, set textContent(v) { label = v; } };
  const out = { style: { display: 'none' }, innerHTML: '', addEventListener: (t, f) => { handlers[t] = f; } }, btn = { textContent: '', addEventListener: (t, f) => { handlers['btn-' + t] = f; } };
  const box = { querySelector: (q) => (q === '#pk-hist-btn' ? btn : q === '#pk-hist-box' ? out : null) };
  cx.navigator = { clipboard: { writeText: (t) => { copied = t; return Promise.resolve(); } } }; cx.safeSendMessage_ = () => {}; cx.PK_API_ERR = 'err';
  vm.runInContext(fn('function _pkBindHistBtn_('), cx); cx.box = box; run('_pkBindHistBtn_(box, "0912345678", [])');
  ok(typeof handlers.click === 'function' && typeof handlers['btn-click'] === 'function', 'gan su kien: bam khung ket qua (uy quyen) + nut Lich su don');
  await handlers.click({ target: { closest: (q) => (q === '.pk-copy' ? el : null) } }); await new Promise(r => setTimeout(r, 5));
  ok(copied === 'EE123456789VN', 'bam vao ma van don → copy dung ma vao clipboard');
  copied = null; await handlers.click({ target: { closest: () => null } }); ok(copied === null, 'bam cho khac trong khung → khong copy');
  const el2 = { getAttribute: () => '', textContent: 'x' }; await handlers.click({ target: { closest: () => el2 } }); ok(copied === null, 'the khong co ma → khong copy');
  // ── css + manifest + noi day ──
  ok(/\.pk-hist-tags \.pk-copy \{[^}]*cursor: pointer/.test(css) && /\.pk-hist-tags \.pk-ship-none/.test(css), 'CSS: ma van don bam duoc (con tro tay) + nhan muted');
  ok(/^2026\.12\.19\.([3-9]|\d{2,})$/.test(mf.version), 'manifest tang phien ban (' + mf.version + ')');
  ok(/_pkBasePosHtml_\(o\) \+\n\s*`<\/div><\/div>`\)\.join\(''\);\n  \}\n  function _pkBindHistBtn_/.test(ct), 'khoi Base goi _pkBasePosHtml_ cuoi moi the');
  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL PANCAKE-TRACKING TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
