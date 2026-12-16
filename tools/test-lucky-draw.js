#!/usr/bin/env node
// Test MA BOC THAM B7a: luckyDrawPick_ / luckyDraw_ / luckyDrawHistory_ + 'trung' chiem han muc don (luckyMatch_). Chay: node tools/test-lucky-draw.js -> "ALL LUCKY-DRAW TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const SRC = fs.readFileSync(path.join(__dirname, '..', process.env.GAS_SRC || 'gas_v13.js'), 'utf8');
function makeSheet(header) {
  const sh = { rows: [header], fmts: [] };
  sh.getLastRow = () => sh.rows.length;
  sh.getRange = (r, c, nr, nc) => { nr = nr || 1; nc = nc || 1; return {
    getValues: () => { const o = []; for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) { const v = (sh.rows[r - 1 + i] || [])[c - 1 + j]; row.push(v == null ? '' : v); } o.push(row); } return o; },
    setValue: v => { while (sh.rows.length < r) sh.rows.push([]); sh.rows[r - 1][c - 1] = v; },
    setValues: vv => vv.forEach((row, i) => { while (sh.rows.length < r + i) sh.rows.push([]); row.forEach((v, j) => { sh.rows[r - 1 + i][c - 1 + j] = v; }); }),
    setNumberFormat: f => sh.fmts.push(f) }; };
  return sh;
}
function mk(opt) {
  opt = opt || {};
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, Error, Logger: { log() {} } };
  vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: 'gas_v13.js' });
  const env = { ctx, ma: makeSheet(JSON.parse(JSON.stringify(vm.runInContext('LUCKY_HEADERS_', ctx)))), ls: makeSheet(JSON.parse(JSON.stringify(vm.runInContext('LUCKY_DRAW_HEADERS_', ctx)))), lockOk: opt.lockOk !== false };
  ctx.CacheService = { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) }; ctx.PropertiesService = { getScriptProperties: () => ({ getProperty: () => null, setProperty() {} }) };
  ctx.ContentService = { MimeType: { JSON: 'json' }, createTextOutput: t => ({ t, setMimeType() { return this; }, getContent() { return t; } }) };
  ctx.Utilities = { formatDate: (d, tz, f) => f === 'yyMMddHHmmss' ? '261231235959' : '2026-12-31 23:59:59' };
  ctx.getSheet_ = n => n === 'Mã bốc thăm' ? env.ma : env.ls;
  ctx.LockService = { getScriptLock: () => ({ waitLock() { if (!env.lockOk) throw new Error('busy'); }, releaseLock() {} }) };
  ctx._sessUser_ = t => t === 'AD' ? { role: 'admin', name: 'Admin A', username: 'ad' } : t === 'SALE' ? { role: 'cs', name: 'Sale A', username: 's1' } : null;
  env.J = o => JSON.parse(o.getContent());
  env.draw = d => env.J(ctx.luckyDraw_(d)); env.hist = p => env.J(ctx.luckyDrawHistory_(p));
  return env;
}
// dong ma: [code,phone,name,saleName,orderDate,batchId,idx,createdAt,createdBy,status,posOrderId,activatedAt,month,note]
const row = (code, phone, st, month, extra) => [code, phone, 'Khach ' + code, 'Sale A', (month || '2026-12') + '-10', 'B1', 1, '', 'x', st, st === 'active' || st === 'trung' ? 'POS' + code : '', '', month || '2026-12', extra || ''];
function fill(env, list) { list.forEach(r => env.ma.rows.push(r)); }
const pick = (env, vals, m, c, rng, o) => JSON.parse(JSON.stringify(env.ctx.luckyDrawPick_(vals, m, c, rng, o)));
const rowsOf = env => env.ma.rows.slice(1);
// 1. Ham thuan
{ const e = mk(); const vals = [row('T12-A', '0911111111', 'active'), row('T12-B', '0922222222', 'cho'), row('T12-C', '0933333333', 'huy'), row('T12-D', '0944444444', 'trung'), row('T11-E', '0955555555', 'active', '2026-11'), row('T12-F', '0966666666', 'active'), row('', '0977777777', 'active')];
  const r = pick(e, vals, '2026-12', 5, () => 0.3); ok(r.ok === false && r.code === 'NOTENOUGH' && r.pool === 2 && r.available === 2, 'chi 2 ma active thang 12 (bo cho/huy/trung/thang khac/khong ma) → NOTENOUGH khi xin 5');
  const r2 = pick(e, vals, '2026-12', 2, () => 0.3); ok(r2.ok && r2.winners.map(w => w.code).sort().join() === 'T12-A,T12-F' && r2.pool === 2, 'xin 2 → dung 2 ma active thang 12');
  ok(pick(e, vals, '2026-12', 1, () => 0).ok && pick(e, vals, '2026-12', 1, () => 0.99).ok, 'rng bien 0 / 0.99 van chay');
  ok(pick(e, vals, '2026-13', 1).code === 'EMPTY' || pick(e, vals, '2026-13', 1).ok === false, 'thang khong co ma → loi'); ok(pick(e, vals, '12/2026', 1).code === 'MONTH', 'thang sai dinh dang → MONTH');
  ok(pick(e, vals, '2026-12', 0).code === 'COUNT' && pick(e, vals, '2026-12', 101).code === 'COUNT' && pick(e, vals, '2026-12', 1.5).code === 'COUNT', 'so giai 0 / 101 / le → COUNT');
  const big = []; for (let i = 0; i < 50; i++) big.push(row('T12-' + i, '09' + String(10000000 + i), 'active'));
  const r3 = pick(e, big, '2026-12', 10, null); ok(r3.ok && new Set(r3.winners.map(w => w.code)).size === 10, 'bot 10/50 khong trung ma (rng that)');
  const seen = new Set(); for (let t = 0; t < 40; t++) pick(e, big, '2026-12', 1, null).winners.forEach(w => seen.add(w.code)); ok(seen.size > 15, 'bot nhieu lan → trai deu nhieu ma khac nhau (' + seen.size + '/50)');
  const dupPh = [row('T12-A', '0911111111', 'active'), row('T12-B', '0911111111', 'active'), row('T12-C', '0922222222', 'active')];
  const u = pick(e, dupPh, '2026-12', 2, () => 0.2, { uniquePhone: true }); ok(u.ok && new Set(u.winners.map(w => w.phone)).size === 2, 'uniquePhone: moi SDT toi da 1 ma');
  ok(pick(e, dupPh, '2026-12', 3, () => 0.2, { uniquePhone: true }).code === 'NOTENOUGH' && pick(e, dupPh, '2026-12', 3, () => 0.2).ok, 'uniquePhone khong du khach → NOTENOUGH; khong bat → bot 3 ma duoc');
  const dateOnly = [row('T12-A', '0911111111', 'active')]; dateOnly[0][12] = ''; ok(pick(e, dateOnly, '2026-12', 1).ok, 'cot thang trong → suy ra tu ngay don'); }
// 2. Action luckyDraw
{ const e = mk(); fill(e, [row('T12-A', '0911111111', 'active'), row('T12-B', '0922222222', 'active'), row('T12-C', '0933333333', 'cho'), row('T12-D', '0944444444', 'active', null, 'ghi chu cu')]);
  ok(e.draw({ month: '2026-12', count: 1 }).code === 'AUTH' && e.draw({ token: 'SALE', month: '2026-12', count: 1 }).code === 'FORBIDDEN' && rowsOf(e).every(r => r[9] !== 'trung') && e.ls.rows.length === 1, 'chua dang nhap → AUTH, sale → FORBIDDEN, khong ghi gi');
  const r = e.draw({ token: 'AD', month: '2026-12', count: 2, prize: 'Giai nhat ' });
  ok(r.ok && r.winners.length === 2 && r.poolSize === 3 && r.drawId === 'D261231235959' && r.drawnBy === 'Admin A' && r.prize === 'Giai nhat', 'bot 2/3 ma active: tra winners, poolSize, drawId, nguoi bot');
  const tr = rowsOf(e).filter(x => x[9] === 'trung'); ok(tr.length === 2 && tr.every(x => r.winners.some(w => w.code === x[0])), 'dung 2 ma doi sang trung trong sheet, khop danh sach tra ve');
  ok(rowsOf(e).find(x => x[0] === 'T12-C')[9] === 'cho', 'ma `cho` khong dong vao');
  ok(tr.every(x => /trung D261231235959 giai \d \(Giai nhat\) 2026-12-31 23:59:59 boi Admin A/.test(x[13])) && (e.ma.rows.find(x => x[0] === 'T12-D')[9] !== 'trung' || /ghi chu cu \| trung/.test(e.ma.rows.find(x => x[0] === 'T12-D')[13])), 'ghi chu: noi them, khong ghi de ghi chu cu');
  { const e3 = mk(); fill(e3, [row('T12-D', '0944444444', 'active', null, 'ghi chu cu')]); e3.draw({ token: 'AD', month: '2026-12', count: 1 }); ok(/^ghi chu cu \| trung D/.test(e3.ma.rows[1][13]), 'ghi chu cu duoc giu, noi them sau dau |'); }
  ok(e.ls.rows.length === 3 && e.ls.rows[1][0] === 'D261231235959' && e.ls.rows[1][5] === 1 && e.ls.rows[2][5] === 2 && e.ls.rows[1][4] === 3 && e.ls.rows[1][3] === '2026-12' && e.ls.rows[1][2] === 'Admin A' && e.ls.rows[1][11] === 'Giai nhat', 'lich su: 1 dong/ma, rank 1..2, poolSize 3, thang, nguoi bot, giai');
  const r2 = e.draw({ token: 'AD', month: '2026-12', count: 2 }); ok(r2.ok === false && r2.code === 'NOTENOUGH' && r2.available === 1, 'bot tiep: ma da trung khong bot lai, chi con 1 ma → NOTENOUGH, khong ghi them');
  ok(e.ls.rows.length === 3 && rowsOf(e).filter(x => x[9] === 'trung').length === 2, 'bot loi → khong doi trang thai, khong ghi lich su');
  const r3 = e.draw({ token: 'AD', month: '2026-12', count: 1 }); ok(r3.ok && !tr.some(x => x[0] === r3.winners[0].code), 'bot tiep 1 ma → ma moi, khong trung nguoi da trung');
  ok(e.draw({ token: 'AD', month: '2026-11', count: 1 }).code === 'EMPTY', 'thang khong co ma active → EMPTY');
  const e2 = mk({ lockOk: false }); fill(e2, [row('T12-A', '0911111111', 'active')]); ok(e2.draw({ token: 'AD', month: '2026-12', count: 1 }).code === 'BUSY' && rowsOf(e2)[0][9] === 'active', 'khoa ban → BUSY, khong doi'); }
// 3. Lich su
{ const e = mk(); fill(e, [row('T12-A', '0911111111', 'active'), row('T12-B', '0922222222', 'active')]); e.draw({ token: 'AD', month: '2026-12', count: 1, prize: 'G1' });
  const h = e.hist({ token: 'AD' }); ok(h.ok && h.draws.length === 1 && h.draws[0].winners.length === 1 && h.draws[0].poolSize === 2 && h.draws[0].prize === 'G1', 'luckyDrawHistory tra luot bot');
  ok(e.hist({}).code === 'AUTH' && e.hist({ token: 'SALE' }).code === 'FORBIDDEN', 'history: AUTH / chi admin');
  ok(e.hist({ token: 'AD', month: '2026-11' }).draws.length === 0 && e.hist({ token: 'AD', month: '2026-12' }).draws.length === 1, 'loc theo thang'); }
// 4. `trung` chiem han muc don (luckyMatch_) va khong bao gio bi doi
{ const e = mk(); const M = (b, o, op) => JSON.parse(JSON.stringify(e.ctx.luckyMatch_(b, o, op)));
  const order = { id: 'P1', phone: '0911111111', date: '2026-12-10', status: 'Moi', lines: [{ name: 'Nhẫn bạc', qty: 1 }] };   // han muc 1 ma
  const batches = [{ batchId: 'B1', phone: '0911111111', orderDate: '2026-12-10', codes: [{ code: 'W', idx: 1, status: 'trung', posOrderId: 'P1' }, { code: 'X', idx: 2, status: 'cho', posOrderId: '' }] }];
  const ch = M(batches, [order], { todayYmd: '2026-12-10' }); ok(!ch.some(c => c.code === 'X' && c.status === 'active'), 'ma trung chiem het han muc don 1 ma → ma cho khac KHONG duoc gan them');
  const ch2 = M([{ batchId: 'B1', phone: '0911111111', orderDate: '2026-12-10', codes: [{ code: 'W', idx: 1, status: 'trung', posOrderId: 'P1' }] }], [Object.assign({}, order, { status: 'Hủy đơn' })], { todayYmd: '2026-12-10' }); ok(!ch2.some(c => c.code === 'W'), 'don bi huy → ma trung GIU NGUYEN (khong huy)');
  const ch3 = M([{ batchId: 'B1', phone: '0911111111', orderDate: '2026-12-10', codes: [{ code: 'W', idx: 1, status: 'active', posOrderId: 'P1' }] }], [Object.assign({}, order, { status: 'Hủy đơn' })], { todayYmd: '2026-12-10' }); ok(ch3.some(c => c.code === 'W' && c.status === 'huy'), 'doi chung: ma active + don huy → huy (hanh vi cu van dung)');
  const B = JSON.parse(JSON.stringify(e.ctx._luckyBatchesFromRows_([row('T12-W', '0911111111', 'trung'), row('T12-X', '0911111111', 'cho'), row('T12-Y', '0911111111', 'huy')]).batches)); ok(B.length === 1 && B[0].codes.map(c => c.status).sort().join() === 'cho,trung', '_luckyBatchesFromRows_ doc ca trung (cho + trung, bo huy)'); }
// 5. Dang ky
{ const e = mk(); ok(e.ctx.LUCKY_POST_ACTIONS_.luckyDraw === 1 && e.ctx.NTL_ACTIONS_.luckyDraw === 1 && e.ctx.NTL_ACTIONS_.luckyDrawHistory === 1, 'dang ky doPost + NTL_ACTIONS_');
  ok(!e.ctx.EXT_ALLOWED_.zalo.luckyDraw && !e.ctx.EXT_ALLOWED_.pancake.luckyDraw && !e.ctx.EXT_ALLOWED_.zalo.luckyDrawHistory, 'extension KHONG duoc bot tham / xem lich su');
  const via = e.J(e.ctx.doPost({ postData: { contents: JSON.stringify({ action: 'luckyDraw', token: 'AD', month: '2026-12', count: 1 }) } })); ok(via.code === 'EMPTY', 'doPost dinh tuyen luckyDraw (chua co ma → EMPTY)');
  let g = null; try { g = e.J(e.ctx.doGet({ parameter: { action: 'luckyDrawHistory', token: 'AD' } })); } catch (x) { g = { err: String(x) }; } ok(g && g.ok === true, 'doGet dinh tuyen luckyDrawHistory' + (g && g.err ? ' ' + g.err : '')); }
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } console.log('ALL LUCKY-DRAW TESTS PASSED');
