#!/usr/bin/env node
// Test (Duyên 02/12/2026): CT thưởng có ô "Sale Thử việc" (audience.probation). Bảng thưởng Sale thử việc của KT có Tỳ Hưu Moon/Tourmaline/Aquamarine + Tourmaline cao cấp,
// nhưng CT tích Online+Offline ("Cả 2") từng loại sạch Sale thử việc. Chạy: node tools/test-bonus-audience-probation.js
const fs = require('fs'), vm = require('vm'), path = require('path'), assert = require('assert');
const R = p => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const fn = (src, n) => { const i = src.indexOf('function ' + n + '('); if (i < 0) throw new Error('khong thay ' + n); return src.slice(i, src.indexOf('\n}\n', i) + 3); };
const WEB = fn(R('js/12-fn-rendersalesreporttabe.js'), '_bonusProgramApplies_'), GAS = fn(R('gas_v13.js'), '_csBonusApplies_');
function mk(src, name){ const c = {}; vm.createContext(c); vm.runInContext(src, c); return (p, ch) => c[name](p, '2026-11-10', ch, 'x'); }
function suite(web, gas){
  [[web, 'web'], [gas, 'gas']].forEach(([ap, tag]) => {
    const P = a => ({ dateFrom: '', dateTo: '', audience: a });
    const both = P({ online: true, offline: true }), bothTV = P({ online: true, offline: true, probation: true }), tvOnly = P({ probation: true }), all = P({ online: false, offline: false });
    assert.strictEqual(ap(both, 'online'), true, tag + ' Cả 2 → online'); assert.strictEqual(ap(both, 'offline'), true, tag + ' Cả 2 → offline');
    assert.strictEqual(ap(both, 'probation'), false, tag + ' Cả 2 KHÔNG tích TV → thử việc vẫn bị loại (giữ hành vi cũ)');
    assert.strictEqual(ap(bothTV, 'probation'), true, tag + ' Cả 2 + Thử việc → thử việc nhận'); assert.strictEqual(ap(bothTV, 'online'), true, tag + ' vẫn nhận online');
    assert.strictEqual(ap(tvOnly, 'probation'), true, tag + ' chỉ TV → TV nhận'); assert.strictEqual(ap(tvOnly, 'online'), false, tag + ' chỉ TV → online KHÔNG nhận');
    assert.strictEqual(ap(tvOnly, ''), false, tag + ' chưa phân loại + giới hạn đối tượng → không nhận');
    assert.strictEqual(ap(all, 'probation'), true, tag + ' Tất cả → TV nhận (như cũ)'); assert.strictEqual(ap(all, ''), true, tag + ' Tất cả → chưa phân loại nhận (như cũ)');
  });
}
suite(mk(WEB, '_bonusProgramApplies_'), mk(GAS, '_csBonusApplies_')); console.log('✅ test-bonus-audience-probation: đạt');
const muts = [
  ['web: TV luôn bị loại', s => s.replace("if (channel === 'probation'){ if (!aud.probation) return false; }", "if (channel === 'probation') return false;"), 0],
  ['web: CT chỉ-TV vẫn nhận online', s => s.replace("if (channel === 'online' && !aud.online) return false;", ''), 0],
  ['gas: TV luôn bị loại', s => s.replace("if (channel === 'probation') { if (!aud.probation) return false; }", "if (channel === 'probation') return false;"), 1],
  ['web: bỏ cờ probation khỏi điều kiện vào', s => s.replace('if (aud.online || aud.offline || aud.probation){', 'if (aud.online || aud.offline){'), 0],
];
let bad = 0;
muts.forEach(([n, f, w]) => { const a = w ? GAS : WEB, m = f(a); if (m === a){ console.log('❌ mutation không áp dụng:', n); bad++; return; } let c = false; try { w ? suite(mk(WEB, '_bonusProgramApplies_'), mk(m, '_csBonusApplies_')) : suite(mk(m, '_bonusProgramApplies_'), mk(GAS, '_csBonusApplies_')); } catch (e) { c = true; } console.log(c ? '✅ bắt được' : '❌ KHÔNG bắt được', '—', n); if (!c) bad++; });
process.exit(bad ? 1 : 0);
