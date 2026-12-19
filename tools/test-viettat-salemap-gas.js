#!/usr/bin/env node
// Test (2026-12-09): ma sale 1-6 cua Mau tra loi nhanh — vietTatSaleMap_ (doc Settings 'vtSaleMap', mac dinh 6 ten, loc rac) + action vietTat tra saleMap + chi admin ghi duoc key.
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(__dirname + '/../gas_v13.js', 'utf8');
function fn(name) { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('thieu ' + name); let d = 0, j = src.indexOf('{', i); for (let k = j; k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } }
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
const defLine = src.split('\n').find((l) => l.startsWith('var VT_SALE_DEFAULT_'));
let setting = null;
const ctx = { JSON, Object, Array, String, parseInt, getSetting_: () => { if (setting === 'THROW') throw new Error('x'); return setting; } };
vm.createContext(ctx); vm.runInContext(defLine + '\n' + src.split('\n').find((l) => l.startsWith('var VT_CODES_')) + '\n' + fn('_vtSaleKeyNorm_') + '\n' + fn('vietTatSaleMap_'), ctx);
const get = (v) => { setting = v; return ctx.vietTatSaleMap_(); };
const DEF = { 1: 'Ngà', 2: 'Thủy', 3: 'Phương Anh', 4: 'Thương', 5: 'Nguyệt', 6: 'Ngọc' };
ok(JSON.stringify(get(null)) === JSON.stringify(DEF), 'chua gan -> mac dinh 1 Nga..6 Ngoc (dung dau tieng Viet)');
ok(JSON.stringify(get('')) === JSON.stringify(DEF), 'rong -> mac dinh');
ok(JSON.stringify(get('{hong json')) === JSON.stringify(DEF), 'JSON hong -> mac dinh, khong nem loi');
ok(JSON.stringify(get('THROW')) === JSON.stringify(DEF), 'doc Settings loi -> mac dinh');
ok(JSON.stringify(get('[1,2]')) === JSON.stringify(DEF) && JSON.stringify(get('{"@":"x","a b":"y"}')) === JSON.stringify(DEF), 'mang / khoa la (khong phai so hay chu cai) -> mac dinh');
// MA CHU (NA...): 1-3 chu cai, luu HOA; ma de doc nham voi MA HOA (TC, TV, BG, XL, C, G, HD, BH, CS) bi bo
ok(JSON.stringify(get('{"1":"Lan","NA":"Nga","nha":"Nha"}')) === JSON.stringify({ 1: 'Lan', NA: 'Nga', NHA: 'Nha' }), 'ma chu NA, nha -> NA, NHA (viet HOA), ma so van giu');
ok(JSON.stringify(get('{"na":"Thap","NA":"Cao"}')) === JSON.stringify({ NA: 'Cao' }), '"na" va "NA" la cung 1 ma, khoa chuan NA thang');
for (const bad2 of ['C', 'T', 'TC', 'TCA', 'G', 'H', 'HD', 'B', 'BHX', 'CS', 'CA', 'XLA', 'x', 'BGX', 'NAAA']) { const r = get(JSON.stringify({ [bad2]: 'Ten', 7: 'Hanh' })); ok(JSON.stringify(r) === JSON.stringify({ 7: 'Hanh' }), 'ma chu "' + bad2 + '" de doc nham voi ma hoa / qua dai -> bo'); }
ok(JSON.stringify(get('{"1":"Lan","2":" Mai ","7":"Hạnh"}')) === JSON.stringify({ 1: 'Lan', 2: 'Mai', 7: 'Hạnh' }), 'admin gan 1 Lan, 2 Mai, them 7 Hanh -> dung nhu da gan (cat khoang trang)');
ok(JSON.stringify(get({ 3: 'Thu' })) === JSON.stringify({ 3: 'Thu' }), 'Settings tra ve object san cung duoc');
ok(JSON.stringify(get('{"01":"Lan","1":"Mai"}')) === JSON.stringify({ 1: 'Mai' }), '"01" va "1" la cung sale 1');
ok(JSON.stringify(get('{"1":"","2":"  ","3":"Thu","123":"qua dai"}')) === JSON.stringify({ 3: 'Thu' }), 'bo ten rong va khoa >2 chu so');
ok(get('{"1":"' + 'x'.repeat(100) + '"}')['1'].length === 40, 'ten sale cat toi da 40 ky tu');
const big = {}; for (let i = 0; i < 60; i++) big[String(i)] = 'S' + i; ok(Object.keys(get(JSON.stringify(big))).length === 30, 'toi da 30 sale');
const a = get(null); a['1'] = 'SUA'; ok(get(null)['1'] === 'Ngà', 'sua ket qua khong lam hong mac dinh');
ok(/action === 'vietTat'\)[\s\S]{0,600}saleMap: vietTatSaleMap_\(\)/.test(src), "action 'vietTat' tra saleMap");
// Điều kiện chặn setSetting nay là 1 chuỗi dài nhiều khoá (bizRules, reportsConfig, … amisCfg, vtSaleMap, _ADMIN_ONLY_SETTING_KEYS_) nên không dò theo vị trí cuối chuỗi nữa:
// dòng chặn phải (1) là nhánh action setSetting, (2) có so khớp key 'vtSaleMap', (3) kết thúc bằng gọi _bizRulesWriteDenied_(token) rồi trả lỗi.
ok(src.split('\n').some((ln) => /d0\.action === 'setSetting' && \(/.test(ln) && /=== 'vtSaleMap'/.test(ln) && /\)\) \{ var _bizDen = _bizRulesWriteDenied_\(d0\.token\); if \(_bizDen\) return jsonOut_\(_bizDen\); \}/.test(ln)), "setSetting key vtSaleMap chi admin (qua _bizRulesWriteDenied_)");
console.log(bad ? '\n' + bad + ' FAIL' : '\nALL VIETTAT-SALEMAP-GAS TESTS PASSED'); process.exit(bad ? 1 : 0);
