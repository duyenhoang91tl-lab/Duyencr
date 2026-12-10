#!/usr/bin/env node
// Test trigger tu dong ghi quay (caiTriggerGhiQuayTuDong / goTrigger / kiemTra) — chay ham GAS THAT voi ScriptApp gia. Chay: node tools/test-acct-quay-trigger.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const SRC = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('OK   ' + m); };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
const trig = [], logs = [];
const ctx = { ScriptApp: { getProjectTriggers: () => trig.slice(), deleteTrigger: t => trig.splice(trig.indexOf(t), 1),
    newTrigger: fn => ({ timeBased: () => ({ everyHours: h => ({ create: () => trig.push({ getHandlerFunction: () => fn, h }) }) }) }) },
  Logger: { log: m => logs.push(String(m)) }, SpreadsheetApp: svc(), CacheService: svc(), LockService: { getScriptLock: () => ({ tryLock: () => false, releaseLock() {} }) },
  PropertiesService: svc(), UrlFetchApp: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), ContentService: svc(), HtmlService: svc(), MailApp: svc(), Utilities: svc() };
vm.createContext(ctx); vm.runInContext(SRC, ctx, { filename: 'gas_v13.js' });
ctx.kiemTraGhiQuayTuDong(); ok(/CHƯA bật/.test(logs.pop()), 'chua cai -> bao CHUA bat');
ctx.caiTriggerGhiQuayTuDong(); ctx.caiTriggerGhiQuayTuDong(); ok(trig.length === 1 && trig[0].getHandlerFunction() === 'ghiQuayTuDongTick_' && trig[0].h === 1, 'cai 2 lan chi 1 trigger moi gio');
ctx.kiemTraGhiQuayTuDong(); ok(/ĐANG BẬT/.test(logs.pop()), 'da cai -> DANG BAT');
const r = ctx.ghiQuayTuDongTick_(); ok(r.quay && r.quay.ok === false && /ghi khác/.test(r.quay.error), 'tick: quay khi dang co luot ghi khac -> khong ghi, bao loi');
ok(r.onl && r.onl.ok === false && /ghi khác/.test(r.onl.error), 'tick CHAY CA onl (khong chi quay)');
ctx.goTriggerGhiQuayTuDong(); ok(trig.length === 0, 'go -> het trigger');
ctx.ghiDonChiaQuayKeToan_ = () => { throw new Error('boom'); }; const called = []; ctx.ghiDonChiaOnlKeToan_ = () => { called.push(1); return { ok: true, written: 0 }; };
const r3 = ctx.ghiQuayTuDongTick_(); ok(r3.quay.ok === false && called.length === 1, 'quay loi (nem exception) khong chan onl');
process.exit(fails ? 1 : 0);
