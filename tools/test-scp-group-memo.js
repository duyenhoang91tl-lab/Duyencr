// Chặn lỗi đơ màn "Phân loại đội Sale" / báo cáo thưởng load mãi (Duyên 01/12/2026): `_allCSNames()` quét toàn bộ khách hàng
// chỉ được chạy 1 lần cho mỗi lượt tính/vẽ, và lượt sau phải đọc lại dữ liệu mới — node tools/test-scp-group-memo.js
const fs = require('fs'), vm = require('vm');
const R = p => fs.readFileSync(__dirname + '/../' + p, 'utf8');
const j12 = R('js/12-fn-rendersalesreporttabe.js'), j62 = R('js/62-sale-channel-periods.js');
const grab = (s, n) => s.match(new RegExp('function ' + n + '\\([\\s\\S]*?\\n}\\n'))[0];
let fails = 0; const ok = (c, m) => { if (!c){ fails++; console.log('FAIL', m); } };
const ctx = { loadLS: () => null, saveLS(){}, gsUrl: '', toast(){}, setTimeout(){}, console, accounts: [], scans: 0, names: ['An', 'an', 'Binh'] };
vm.createContext(ctx);
vm.runInContext(`function _allCSNames(){ scans++; return names.slice(); }
function _groupNamesByPerson(ns){ var m = {}, out = []; ns.forEach(function(n){ var k = n.toLowerCase(); if (!m[k]){ m[k] = { names: [], primary: n }; out.push(m[k]); } m[k].names.push(n); }); return out; }
function _cfgAliasesOf(n){ return [n]; }
function _cfgByAlias(m, n){ return m[n]; }
function _saleChannelOf_(){ return ''; }
function _acctNamesOf(a){ return a.names || []; }
` + j62 + grab(j12, '_saleStartDate_') + grab(j12, '_daysSinceStart_') + grab(j12, '_bonusProgramApplies_'), ctx);
const run = c => vm.runInContext(c, ctx);
(async () => {
  run('SALE_CHANNEL_PERIODS = { "an": [{ from: "2026-11-01", channel: "probation", bonusFrom: "2026-11-10" }] }');
  const r = run(`(function(){ var p = { probationDay: { enabled: true, from: 1, to: 3 } }, hit = 0;
    for (var i = 0; i < 2000; i++) if (_bonusProgramApplies_(p, "2026-11-1" + (i % 10), "probation", i % 2 ? "An" : "Binh")) hit++; return hit; })()`);
  ok(run('scans') === 1, 'xét 2.000 lượt chỉ quét khách hàng 1 lần, thực tế ' + run('scans'));
  ok(r === 200, 'kết quả đúng: chỉ An (i lẻ), ngày thứ 2 = 200 lượt, thực tế ' + r);
  ok(JSON.stringify(run('_scpGroupNames_("AN")')) === '["An","an"]' && JSON.stringify(run('_scpGroupNames_("La")')) === '["La"]', 'gom tên hoa/thường + tên lạ');
  run('var x = _scpGroupNames_("An"); x.push("rac")');
  ok(run('_scpGroupNames_("An").length') === 2, 'sửa mảng trả về không làm bẩn bộ nhớ tạm');
  await null; await null;
  run('names = ["An", "an", "Binh", "binh"]');
  ok(run('_scpGroupNames_("Binh").length') === 2, 'lượt sau đọc lại dữ liệu mới');
  ok(run('scans') === 2, 'lượt sau quét thêm đúng 1 lần, thực tế ' + run('scans'));
  console.log(fails ? 'FAILED ' + fails : 'OK test-scp-group-memo'); process.exit(fails ? 1 : 0);
})();
