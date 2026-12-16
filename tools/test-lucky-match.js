#!/usr/bin/env node
// Test MA BOC THAM B3a: luckyMatch_ (khop lo ma voi don POS) + _luckyAddWorkDays_. Chay: node tools/test-lucky-match.js -> "ALL LUCKY-MATCH TESTS PASSED".
// Nap NGUYEN gas_v13.js (hoac GAS_SRC=<file> de phá thử); chi stub getSetting_ → null (bizRules mac dinh).
// Lich: 2026-12-15 = T3; 12-18 = T6; 12-19 = T7; 12-20 = CN; 12-21 = T2; 12-22 = T3.
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(),
  DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', process.env.GAS_SRC || 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
vm.runInContext("getSetting_ = function(k){ return null; }; _BIZ_RULES_MEMO_ = null;", ctx);
const J = o => JSON.parse(JSON.stringify(o));
const match = (b, o, opts) => J(vm.runInContext('luckyMatch_', ctx)(J(b), J(o), opts || {}));
const addWd = (d, n) => vm.runInContext('_luckyAddWorkDays_', ctx)(d, n);
const L = (name, qty) => ({ name, qty: qty == null ? 1 : qty, code: '' });
const C5 = [L('Vòng tay chuỗi 5')];      // 3 ma
const NHAN = [L('Nhẫn bạc')];            // 1 ma
const PH = '0912345678';
const batch = (id, date, n, o) => Object.assign({ batchId: id, phone: PH, orderDate: date, codes: Array.from({ length: n }, (_, i) => ({ code: id + '-' + (i + 1), idx: i + 1, status: 'cho', posOrderId: '' })) }, o || {});
const order = (id, date, lines, o) => Object.assign({ id, phone: PH, date, status: 'Đã giao', lines }, o || {});
const by = ch => { const m = {}; ch.forEach(c => { m[c.code] = c; }); return m; };
// ap dung thay doi len lo (mo phong ghi sheet) de thu idempotent
const apply = (bs, ch) => { const m = by(ch); return J(bs).map(b => { b.codes.forEach(c => { if (m[c.code]) { c.status = m[c.code].status; c.posOrderId = m[c.code].posOrderId; } }); return b; }); };

// ── ngay lam viec
ok(addWd('2026-12-15', 1) === '2026-12-16', 'T3 + 1 = T4');
ok(addWd('2026-12-18', 1) === '2026-12-21', 'T6 + 1 = T2');
ok(addWd('2026-12-19', 1) === '2026-12-21', 'T7 + 1 = T2');
ok(addWd('2026-12-20', 1) === '2026-12-21', 'CN + 1 = T2');
ok(addWd('2026-12-18', 2) === '2026-12-22', 'T6 + 2 = T3');
ok(addWd('2026-12-15', 0) === '2026-12-15' && addWd('xx', 1) === '', 'n=0 giu nguyen; ngay sai → rong');

// ── khop co ban
let r = match([batch('A', '2026-12-15', 2)], [order('P1', '2026-12-15', C5)], { todayYmd: '2026-12-15' });
ok(r.length === 2 && r.every(c => c.status === 'active' && c.posOrderId === 'P1'), 'don cung ngay, quota 3 → ca 2 ma active');
ok(r[0].code === 'A-1' && r[1].code === 'A-2', 'gan theo thu tu idx');
r = match([batch('A', '2026-12-15', 1)], [order('P1', '2026-12-16', NHAN)], { todayYmd: '2026-12-16' });
ok(r.length === 1 && r[0].status === 'active', 'don hom sau (17h+) trong han +1 ngay → active');
r = match([batch('A', '2026-12-15', 1)], [order('P1', '2026-12-17', NHAN)], { todayYmd: '2026-12-17' });
ok(r.length === 1 && r[0].status === 'huy', 'don cach 2 ngay LAM VIEC khong khop (grace 1) → qua han huy');
r = match([batch('A', '2026-12-15', 1)], [order('P1', '2026-12-17', NHAN)], { graceDays: 2, todayYmd: '2026-12-17' });
ok(r.length === 1 && r[0].status === 'active', 'graceDays 2 → khop don sau 2 ngay');
r = match([batch('A', '2026-12-15', 1)], [order('P1', '2026-12-14', NHAN)], { todayYmd: '2026-12-15' });
ok(r.length === 0, 'don TRUOC ngay sale dien khong khop');
// T6 / T7 / CN → T2
r = match([batch('A', '2026-12-18', 1)], [order('P1', '2026-12-21', NHAN)], { todayYmd: '2026-12-21' });
ok(r.length === 1 && r[0].status === 'active', 'sale dien T6, don T2 → khop');
r = match([batch('A', '2026-12-19', 1)], [order('P1', '2026-12-21', NHAN)], { todayYmd: '2026-12-21' });
ok(r.length === 1 && r[0].status === 'active', 'sale dien T7, don T2 → khop');
r = match([batch('A', '2026-12-19', 1)], [order('P1', '2026-12-19', NHAN)], { todayYmd: '2026-12-19' });
ok(r.length === 1 && r[0].status === 'active', 'don toi T7 cung ngay → khop');
r = match([batch('A', '2026-12-18', 1)], [order('P1', '2026-12-22', NHAN)], { todayYmd: '2026-12-22' });
ok(r.length === 1 && r[0].status === 'huy', 'sale dien T6, don T3 (qua 1 ngay lam viec) khong khop');
// ── trang thai huy/hoan, sai SDT
['Hủy đơn', 'Hoàn đơn', 'Đã hoàn', 'Đang hoàn'].forEach(st => {
  r = match([batch('A', '2026-12-15', 1)], [order('P1', '2026-12-15', NHAN, { status: st })], { todayYmd: '2026-12-15' });
  ok(r.length === 0, 'don "' + st + '" khong duoc khop (ma van cho)');
});
r = match([batch('A', '2026-12-15', 1)], [order('P1', '2026-12-15', NHAN, { phone: '0999999999' })], { todayYmd: '2026-12-15' });
ok(r.length === 0, 'sai SDT khong khop');
r = match([batch('A', '2026-12-15', 1, { phone: '0912345678' })], [order('P1', '2026-12-15', NHAN, { phone: '84912345678' })], { todayYmd: '2026-12-15' });
ok(r.length === 1 && r[0].status === 'active', 'SDT 84... va 0... cung 1 khach');
// ── quota
let bs = [batch('A', '2026-12-15', 5)];
r = match(bs, [order('P1', '2026-12-15', C5)], { todayYmd: '2026-12-15' });
ok(r.length === 3 && r.map(c => c.code).join() === 'A-1,A-2,A-3', 'lo 5 ma, don chuoi 5 (quota 3) → chi 3 ma dau active, 2 ma du giu cho (chua het han)');
r = match(bs, [order('P1', '2026-12-15', C5)], { todayYmd: '2026-12-16' });
ok(r.length === 3, 'het ngay cuoi han (todayYmd = han) van chua huy ma du');
r = match(bs, [order('P1', '2026-12-15', C5)], { todayYmd: '2026-12-17' });
const m2 = by(r);
ok(r.length === 5 && m2['A-3'].status === 'active' && m2['A-4'].status === 'huy' && m2['A-5'].status === 'huy' && /qua han/.test(m2['A-4'].note), 'qua han: 3 active + 2 du huy kem ly do');
r = match([batch('A', '2026-12-15', 2)], [order('P1', '2026-12-15', [L('Quà tặng hộp quà'), L('Charm bi vàng')])], { todayYmd: '2026-12-15' });
ok(r.length === 0, 'don chi co qua/bi vang (quota 0) → ma van cho');
r = match([batch('A', '2026-12-15', 4)], [order('P1', '2026-12-15', NHAN), order('P2', '2026-12-15', NHAN), order('P3', '2026-12-16', C5)], { todayYmd: '2026-12-16' });
ok(r.length === 4 && r[0].posOrderId === 'P1' && r[1].posOrderId === 'P2' && r[2].posOrderId === 'P3' && r[3].posOrderId === 'P3', 'nhieu don: lap day don som truoc roi tran sang don sau');
// quota dung chung giua cac lo (nhieu lo, 1 don)
bs = [batch('A', '2026-12-15', 2), batch('B', '2026-12-16', 2)];
r = match(bs, [order('P1', '2026-12-16', C5)], { todayYmd: '2026-12-16' });
ok(r.length === 3 && by(r)['A-1'] && by(r)['A-2'] && by(r)['B-1'] && !by(r)['B-2'], 'quota 3 dung chung: lo A du 2, lo B chi duoc 1');
// ma active tu truoc tinh vao quota
bs = [batch('A', '2026-12-15', 2)]; bs[0].codes[0].status = 'active'; bs[0].codes[0].posOrderId = 'P1'; bs[0].codes[1].status = 'cho';
r = match(bs, [order('P1', '2026-12-15', NHAN)], { todayYmd: '2026-12-15' });
ok(r.length === 0, 'don quota 1 da co 1 ma active → ma cho con lai KHONG gan them');
r = match(bs, [order('P1', '2026-12-15', C5)], { todayYmd: '2026-12-15' });
ok(r.length === 1 && r[0].code === 'A-2' && r[0].status === 'active', 'don quota 3, da 1 active → gan them 1 ma cho');
// ── don bi huy sau khi da active
bs = [batch('A', '2026-12-15', 2)]; bs[0].codes.forEach(c => { c.status = 'active'; c.posOrderId = 'P1'; });
r = match(bs, [order('P1', '2026-12-15', C5, { status: 'Hoàn đơn' })], { todayYmd: '2026-12-16' });
ok(r.length === 2 && r.every(c => c.status === 'huy' && c.posOrderId === 'P1' && /huy\/hoan/.test(c.note)), 'don gan ma bi huy/hoan → ma active quay ve huy');
r = match(bs, [], { todayYmd: '2026-12-16' });
ok(r.length === 0, 'don gan ma khong con trong danh sach doc (chua tai) → KHONG dung vao ma active');
// ── het han
r = match([batch('A', '2026-12-15', 2)], [], { todayYmd: '2026-12-16' });
ok(r.length === 0, 'chua qua han (hom nay = han) → van cho');
r = match([batch('A', '2026-12-15', 2)], [], { todayYmd: '2026-12-17' });
ok(r.length === 2 && r.every(c => c.status === 'huy' && c.posOrderId === ''), 'qua han khong co don → 2 ma huy');
r = match([batch('A', '2026-12-15', 2)], [], {});
ok(r.length === 0, 'khong truyen todayYmd → khong huy theo han');
r = match([batch('A', '2026-12-18', 1)], [], { todayYmd: '2026-12-21' });
ok(r.length === 0, 'sale dien T6: T2 van trong han → chua huy');
r = match([batch('A', '2026-12-18', 1)], [], { todayYmd: '2026-12-22' });
ok(r.length === 1 && r[0].status === 'huy', 'sale dien T6: T3 qua han → huy');
r = match([batch('A', '2026-12-15', 1, { phone: '0912345678' })], [], { todayYmd: '2026-12-30', graceDays: 99 });
ok(r.length === 1 && /qua han 2026-12-16/.test(r[0].note), 'graceDays 99 (ngoai 1–5) → dung mac dinh 1');
r = match([batch('A', '2026-12-15', 1)], [order('P1', '2026-12-17', NHAN)], { graceDays: 0, todayYmd: '2026-12-17' });
ok(r.length === 1 && r[0].status === 'huy', 'graceDays 0 → mac dinh 1 (khong khop don sau 2 ngay)');
// ── ma huy/trung khong bi dung vao
bs = [batch('A', '2026-12-15', 2)]; bs[0].codes[0].status = 'huy'; bs[0].codes[1].status = 'trung';
r = match(bs, [order('P1', '2026-12-15', C5)], { todayYmd: '2026-12-30' });
ok(r.length === 0, 'ma huy / trung khong bi kich hoat hay doi');
// ── idempotent
bs = [batch('A', '2026-12-15', 5), batch('B', '2026-12-16', 2)];
const os = [order('P1', '2026-12-16', C5)], op = { todayYmd: '2026-12-16' };
r = match(bs, os, op); bs = apply(bs, r);
ok(r.length === 3, 'lan 1: 3 thay doi');
ok(match(bs, os, op).length === 0, 'chay lai lan 2 khong doi gi (idempotent)');
op.todayYmd = '2026-12-30'; r = match(bs, os, op); bs = apply(bs, r);
ok(r.length === 4 && r.every(c => c.status === 'huy'), 'sau het han: 4 ma cho con lai huy');
ok(match(bs, os, op).length === 0, 'chay lai sau huy cung khong doi');
// ── don sau do bi huy → ma huy, khong tu active lai
os[0].status = 'Hủy đơn'; r = match(bs, os, op); bs = apply(bs, r);
ok(r.length === 3 && r.every(c => c.status === 'huy'), 'don bi huy sau → 3 ma active quay huy');
ok(match(bs, os, op).length === 0, 'chay lai khong doi');
// ── khong sua dau vao, du lieu rac
const b0 = [batch('A', '2026-12-15', 2)], o0 = [order('P1', '2026-12-15', C5)], snap = JSON.stringify([b0, o0]);
vm.runInContext('luckyMatch_', ctx)(b0, o0, { todayYmd: '2026-12-15' });
ok(JSON.stringify([b0, o0]) === snap, 'khong sua du lieu dau vao');
ok(match(null, null).length === 0 && match([], []).length === 0 && match([null, {}], [null, {}], { todayYmd: '2026-12-30' }).length === 0, 'dau vao rong/rac khong loi');
// ── luat admin: rules + bonusMap truyen duoc
r = match([batch('A', '2026-12-15', 3)], [order('P1', '2026-12-15', C5)], { rules: { chuoi: { '5': 1 } }, todayYmd: '2026-12-15' });
ok(r.length === 1, 'rules admin (chuoi 5 = 1 ma) → quota 1');
r = match([batch('A', '2026-12-15', 1)], [order('P1', '2026-12-15', [{ name: 'Nhẫn đặc biệt', qty: 1, code: 'NH1' }])], { bonusMap: { nh1: { gift: true } }, todayYmd: '2026-12-15' });
ok(r.length === 0, 'bonusMap danh dau qua → quota 0');
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } console.log('ALL LUCKY-MATCH TESTS PASSED');
