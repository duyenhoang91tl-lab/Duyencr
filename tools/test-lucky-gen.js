#!/usr/bin/env node
// Test MA BOC THAM B2a: luckyGenCodes_. Chay: node tools/test-lucky-gen.js -> "ALL LUCKY-GEN TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, Error, Logger: { log() {} } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', process.env.GAS_SRC || 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
const gen = (e, n, m, r) => JSON.parse(JSON.stringify(vm.runInContext('luckyGenCodes_', ctx)(e, n, m, r)));
const thr = (f) => { try { f(); return false; } catch (x) { return true; } };
const RE = /^T(1[0-2]|[1-9])-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
let c = gen([], 3, 12); ok(c.length === 3 && c.every(x => RE.test(x)) && c.every(x => x.startsWith('T12-')), 'dung dinh dang T12-xxxxxx: ' + c);
ok(new Set(c).size === 3, 'khong trung nhau trong lo');
ok(gen([], 1, 3)[0].startsWith('T3-'), 'thang 3 → "T3-" (khong dem 0)');
ok(!/[IO01]/.test(gen([], 10, 12).map(x => x.slice(4)).join('')), 'khong co ky tu I, O, 0, 1');
// tranh tap co san: rng co dinh ra cung 1 ma → phai doi
let seq = 0; const rngFix = () => 0;   // luon ra 'A' → ma AAAAAA
ok(thr(() => gen([], 2, 12, rngFix)), 'rng co dinh khong the ra 2 ma khac nhau → bao loi (khong lap vo han)');
let i = 0; const rng2 = () => { i++; return i <= 6 ? 0 : 0.5; };   // ma dau AAAAAA (co san) → ma sau khac
c = gen(['T12-AAAAAA'], 1, 12, rng2); ok(c[0] !== 'T12-AAAAAA' && RE.test(c[0]), 'ma da co trong sheet → doi ma khac: ' + c);
c = gen(['t12-aaaaaa'], 1, 12, (j => () => { j.i++; return j.i <= 6 ? 0 : 0.5; })({ i: 0 })); ok(c[0] !== 'T12-AAAAAA', 'so sanh khong phan biet hoa/thuong');
c = gen({ 'T12-AAAAAA': 1 }, 1, 12, (j => () => { j.i++; return j.i <= 6 ? 0 : 0.5; })({ i: 0 })); ok(c[0] !== 'T12-AAAAAA', 'existing la object (khoa = ma) cung duoc');
// bien
ok(thr(() => gen([], 0, 12)) && thr(() => gen([], 11, 12)) && thr(() => gen([], 'x', 12)), 'n ngoai 1..10 → loi');
ok(thr(() => gen([], 3, 0)) && thr(() => gen([], 3, 13)), 'thang ngoai 1..12 → loi');
ok(gen([], 10, 5).length === 10, 'n = 10 ok');
// rng bat thuong (NaN / >=1) khong lam hong
ok(gen([], 1, 5, () => 1)[0].length === 9, 'rng tra 1 khong vo (khong ra ngoai bang ky tu)');
ok(RE.test(gen([], 1, 5, () => NaN)[0]), 'rng tra NaN van ra ma hop le');
// phan phoi: 2000 ma ngau nhien that khong trung
const many = gen([], 10, 12); let all = new Set(); for (let k = 0; k < 200; k++) gen([...all], 10, 12).forEach(x => all.add(x)); ok(all.size === 2000, '200 lo x 10 ma, truyen ma cu vao → 2000 ma khac nhau');
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } console.log('ALL LUCKY-GEN TESTS PASSED');
