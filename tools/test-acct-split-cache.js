#!/usr/bin/env node
// Test: _loadAcctSplit_ luu cache THEO CUM (>100KB van cache duoc) giu 300 s — khong mo lai file ke toan ngoai moi lan.
// NGUYEN NHAN GOC (xemThoiGianBaoCaoB 30/11: doan acct/ghep co lan 1,3 s co lan 15 s): cache.put 1 key TTL 60 s + gia tri >100KB bi NEM LOI roi nuot im => khong bao gio cache; 60 s qua ngan.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const store = {}, ttls = {}; let opens = 0;
const cacheObj = { get: k => (k in store ? store[k] : null), putAll: (o, t) => { Object.keys(o).forEach(k => { if (o[k].length > 100000) throw new Error('Argument too large'); store[k] = o[k]; ttls[k] = t; }); },
  put: (k, v, t) => { if (v.length > 100000) throw new Error('Argument too large'); store[k] = v; ttls[k] = t; }, getAll: ks => { const r = {}; ks.forEach(k => { if (k in store) r[k] = store[k]; }); return r; }, remove: k => { delete store[k]; } };
const big = []; for (let i = 0; i < 1500; i++) big.push({ line: i + 2, kenh: 'FB', sales: ['An'], coc: 0, tong: 1000000 + i, chenh: 0, code: 'A' + i + 'T11/2026', confirmed: true, tyle: [1], sheet: 'onl T11' });
ok(JSON.stringify({ rows: big }).length > 100000, 'du lieu test > 100KB (dung tinh huong that)');
const sheetObj = { getName: () => 'onl T11' };
const ctx = { CacheService: { getScriptCache: () => cacheObj }, SpreadsheetApp: { openById: () => { opens++; return { getSheets: () => [sheetObj] }; } }, Logger: { log() {} }, console };
vm.createContext(ctx); vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
vm.runInContext(`_acctParseSheet_ = function() { return JSON.parse(__big); }; _loadAcctExtra_ = function() { return []; };`, Object.assign(ctx, { __big: JSON.stringify(big) }));
const a1 = vm.runInContext('_loadAcctSplit_()', ctx);
ok(a1.err === '' && a1.rows.length === 1500, 'lan 1 doc du lieu: ' + a1.err);
ok(a1.cacheHit === false && opens === 1, 'lan 1 mo file ke toan (cache nguoi)');
const a2 = vm.runInContext('_loadAcctSplit_()', ctx);
ok(a2.cacheHit === true && opens === 1, 'lan 2 dung cache (>100KB van cache duoc), KHONG mo lai file ngoai');
ok(a2.rows.length === 1500 && JSON.stringify(a2.rows[7]) === JSON.stringify(a1.rows[7]), 'du lieu tu cache GIONG HET lan doc dau');
ok(ttls['acct_split_v3_n'] === 300, 'giu cache 300 s');
console.log('ALL ACCT-SPLIT-CACHE TESTS PASSED');
