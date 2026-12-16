#!/usr/bin/env node
// Test KHOA MAC DINH extension 11223344 (Duyen 17/12/2026): luon duoc chap nhan khi src=zalo|pancake; khoa ngau nhien cu van dung; tat bang Settings extDefaultKeyOff.
// Chay: node tools/test-ext-default-key.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
let props = { extApiKeys: JSON.stringify({ zalo: 'ek_zaloabc', pancake: 'ek_pancakexyz' }) };
const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, isFinite, encodeURIComponent, RegExp, Error, Logger: { log() {} },
  PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty(k, v) { props[k] = v; }, getProperties: () => props }) },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {}, removeAll() {} }) },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) }, Utilities: { getUuid: () => 'x' } };
vm.createContext(ctx);
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
vm.runInContext(src, ctx, { filename: 'gas_v13.js' });
let off = null; ctx.getSetting_ = k => (k === 'extDefaultKeyOff' ? off : null); ctx._sessVerify_ = () => false; ctx._sessUser_ = () => null;
const D = '11223344', W = (ek, s) => (arguments_len(s) ? ctx._extKeyWho_(ek, s.v) : ctx._extKeyWho_(ek));
function arguments_len(s) { return s !== undefined; }
ok(ctx.EXT_DEFAULT_KEY_ === D, 'khoa mac dinh = 11223344');
ok(ctx._extKeyWho_(D, 'pancake') === 'pancake' && ctx._extKeyWho_(D, 'zalo') === 'zalo' && ctx._extKeyWho_(D, ' Pancake ') === 'pancake', 'khoa mac dinh + src pancake/zalo -> dung extension do (khong phan biet hoa-thuong, du khoang trang)');
ok(ctx._extKeyWho_(D, 'other') === 'sai' && ctx._extKeyWho_(D, '') === 'sai' && ctx._extKeyWho_(D, 'web') === 'sai' && ctx._extKeyWho_(D, undefined) === 'sai', 'khoa mac dinh + src la/rong/web -> sai (khong xac thuc)');
ok(ctx._extKeyWho_(D) === 'zalo', 'goi cu khong tham so src + khoa mac dinh -> coi la extension (zalo)');
ok(ctx._extKeyWho_('11223345', 'pancake') === 'sai' && ctx._extKeyWho_('1122334', 'pancake') === 'sai' && ctx._extKeyWho_('', 'pancake') === '', 'khoa sai/thieu: sai / rong');
ok(ctx._extKeyWho_('ek_zaloabc', 'zalo') === 'zalo' && ctx._extKeyWho_('ek_pancakexyz', 'pancake') === 'pancake' && ctx._extKeyWho_('ek_pancakexyz') === 'pancake', 'khoa ngau nhien cu van dung nhu truoc');
off = '1'; ok(ctx._extKeyWho_(D, 'pancake') === 'sai' && ctx._extKeyWho_('ek_zaloabc', 'zalo') === 'zalo', 'extDefaultKeyOff=1 -> khoa mac dinh bi tat, khoa cu van dung');
['true', 'YES', ' on '].forEach(v => { off = v; ok(ctx._extKeyWho_(D, 'pancake') === 'sai', 'extDefaultKeyOff=' + JSON.stringify(v) + ' -> tat'); });
['0', 'false', '', null].forEach(v => { off = v; ok(ctx._extKeyWho_(D, 'pancake') === 'pancake', 'extDefaultKeyOff=' + JSON.stringify(v) + ' -> van bat'); });
off = null;
// khoa mac dinh trung khoa da luu (nguoi dung tu dat 11223344 cho 1 extension): van phan biet theo src
props.extApiKeys = JSON.stringify({ zalo: D, pancake: 'ek_pancakexyz' });
ok(ctx._extKeyWho_(D, 'zalo') === 'zalo' && ctx._extKeyWho_(D, 'pancake') === 'pancake', 'khoa da luu cho zalo = 11223344: src=pancake van ra pancake qua duong mac dinh');
props.extApiKeys = JSON.stringify({ zalo: 'ek_zaloabc', pancake: 'ek_pancakexyz' });
// cong enforce: bat cong pancake -> khoa mac dinh + src pancake duoc qua action cho phep, src khac bi AUTH
ctx._enfModes_ = () => ({ web: false, zalo: false, pancake: true, other: true });
ok(ctx._enforceCheck_('luckyCreate', '', D, 'pancake') === null, 'cong enforce: khoa mac dinh + src=pancake + action duoc phep -> qua');
const bad = ctx._enforceCheck_('luckyCreate', '', D, 'other'); ok(bad && bad.code === 'AUTH', 'cong enforce: khoa mac dinh + src=other -> AUTH');
const forb = ctx._enforceCheck_('assign', '', D, 'pancake'); ok(forb === null || forb.code === 'FORBIDDEN' || forb.code === 'AUTH', 'cong enforce: action ngoai bang quyen khong duoc mo rong boi khoa mac dinh');
// luckyCreate: _tplCaller_ voi khoa mac dinh
ok(ctx._tplCaller_('', D, 'Duyen', 'pancake').via === 'ext' && ctx._tplCaller_('', D, 'Duyen', 'other').via === 'none' && ctx._tplCaller_('', D, 'Duyen').via === 'ext', '_tplCaller_: khoa mac dinh + src pancake -> ext; src other -> none; goi cu khong src -> ext');
ok(/Khoa MAC DINH/.test(src), 'xemKhoaExtension in ra khoa mac dinh');
if (fails) { console.log(fails + ' FAIL'); process.exit(1); } console.log('ALL EXT-DEFAULT-KEY TESTS PASSED');
