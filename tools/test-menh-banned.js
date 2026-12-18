#!/usr/bin/env node
// Test TU CAM cho cau co dinh cua Meo AI (menh / da ngoc): moi cau Meo AI tu tinh tai cho (khong qua AI) KHONG duoc chua tu cam.
// Danh sach quet = BANNED_WORDS_FALLBACK trong gas_v13.js (ban toi thieu; danh sach that = sheet "Luu y tu cam" + Settings bannedWordsCfg do admin sua, khong doc duoc o day).
// Quet bang chinh bo phat hien cua backend (_cvCompile_ + cvDetect_). Chay: node tools/test-menh-banned.js -> "ALL MENH-BANNED TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
const g = vm.createContext({ console, Date, JSON, Math, Object, Array, String, Number, RegExp, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {} }) }, ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } });
vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), g);
g.__c = vm.runInContext('_cvCompile_(BANNED_WORDS_FALLBACK, "")', g);
const detect = t => JSON.parse(vm.runInContext('JSON.stringify(cvDetect_(' + JSON.stringify(t) + ', __c))', g)).map(x => x.raw || x.tuCam || x.word || JSON.stringify(x));
ok(detect('Hỗ trợ vận may và thịnh vượng, mang lại bình an').length >= 3, 'bo quet tu hoat dong (bat duoc van may / thinh vuong / mang lai / binh an)');
function scanLib(label, file) {
  const w = vm.createContext({ console, Math, String, Number, Date, Object, Array, RegExp, JSON });
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), w);
  const R = c => JSON.parse(vm.runInContext('JSON.stringify(' + c + ')', w)), hits = {};
  const add = (l, t) => detect(String(t)).forEach(h => { (hits[h] = hits[h] || new Set()).add(l); });
  for (let y = 1950; y <= 2010; y += 1) for (const xh of ['chị', 'anh/chị']) { add('menhReply_ ' + y, R('menhReply_(menhTinh_(' + y + '),{xungHo:' + JSON.stringify(xh) + '})')); add('menhDaReply_ ' + y, R('menhDaReply_(menhTinh_(' + y + '),{xungHo:' + JSON.stringify(xh) + '})')); }
  add('menhReply_ co ngay', R('menhReply_(menhTinh_(1990,3,15))'));
  const names = R('Object.keys(MENH_DA_).reduce(function(a,h){return a.concat(MENH_DA_[h].map(function(d){return d[0]}))},[]).concat(MENH_NGOC_.map(function(g){return g[0]})).concat(MENH_DA_CHUNG_.map(function(g){return g[0]}))');
  names.forEach(n => add('y nghia ' + n, R('menhDaYNghia_(menhDaTim_(' + JSON.stringify('y nghia ' + n) + '))')));
  add('nap am', R('MENH_NAPAM_.map(function(x){return x.join(" ")}).join("\\n")'));
  const bad = Object.keys(hits); ok(names.length >= 20, label + ': quet ' + names.length + ' da/ngoc');
  ok(!bad.length, label + ': khong co tu cam' + (bad.length ? ' -> ' + bad.map(k => k + ' @ ' + [...hits[k]].slice(0, 3).join('|')).join('; ') : ''));
}
scanLib('web js/79', 'js/79-b-menh-tinh.js');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL MENH-BANNED TESTS PASSED'); process.exit(fails ? 1 : 0);
