#!/usr/bin/env node
// Test PHÂN QUYỀN GHI CẤU HÌNH: ticketConfig / kpiCommitConfig / loyaltyConfig / loyaltyBenefits CHỈ admin (đã đăng nhập) được ghi qua setSetting.
// Trước đây các khoá này không nằm trong danh sách chặn nên tài khoản nào cũng sửa được. Chạy: node tools/test-config-keys-gate.js -> "ALL CONFIG KEYS GATE TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const handler = { get: (t, p) => (p in t ? t[p] : (p === 'then' ? undefined : new Proxy(function () {}, handler))), apply: () => new Proxy(function () {}, handler) };
const svc = () => new Proxy(function () {}, handler);
let user = { username: 'boss', name: 'Boss', role: 'admin', active: true }; const settings = {};
const ctx = { SpreadsheetApp: svc(), CacheService: svc(), PropertiesService: svc(), LockService: svc(), UrlFetchApp: svc(), Utilities: svc(), Session: svc(), DriveApp: svc(), DocumentApp: svc(), HtmlService: svc(), MailApp: svc(), ScriptApp: svc(), Logger: { log() {} }, console,
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
ctx._sessUser_ = () => user; ctx.getSetting_ = k => settings[k] || '';
ctx.setSetting_ = (k, v) => { settings[k] = v; return ctx.jsonOut_({ ok: true }); };
const post = (key, tok) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action: 'setSetting', token: tok === undefined ? 't' : tok, key, value: '{"x":1}' }) }, parameter: {} }).getContent());
['ticketConfig', 'kpiCommitConfig', 'loyaltyConfig', 'loyaltyBenefits'].forEach(k => {
  user = { username: 'hoa', name: 'Hoa', role: 'sale', active: true }; let r = post(k);
  ok(r.code === 'FORBIDDEN' && !settings[k], k + ': sale bị chặn: ' + JSON.stringify(r));
  user = { username: 'tn', name: 'TN', role: 'leader', active: true }; r = post(k); ok(r.code === 'FORBIDDEN' && !settings[k], k + ': leader cũng bị chặn (chỉ admin)');
  user = null; r = post(k, ''); ok(r.code === 'FORBIDDEN' && !settings[k], k + ': không token bị chặn');
  user = { username: 'boss', name: 'Boss', role: 'admin', active: true }; r = post(k); ok(r.ok && settings[k] === '{"x":1}', k + ': admin ghi được: ' + JSON.stringify(r));
});
user = { username: 'hoa', name: 'Hoa', role: 'sale', active: true }; const r2 = post('hiddenChannels'); ok(!r2.code && settings.hiddenChannels === '{"x":1}', 'khoá thường vẫn ghi được: ' + JSON.stringify(r2));
console.log('ALL CONFIG KEYS GATE TESTS PASSED');
