// Báo cáo B phần 6 bước 3: Nguồn đơn tách theo phạm vi (Phòng KD / team) — node tools/test-b-nguon-scope.js
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(__dirname + '/../js/11-fn-srload.js', 'utf8');
const grab = n => { const i = src.indexOf('function ' + n + '('); if (i < 0) throw new Error(n); let d = 0; for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); } };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL', m); } };
const ctx = { esc: s => String(s), fmt: n => String(n), _srMoney: n => String(Math.round(n)), _srTotalRowHtml_: c => '<TOTAL ' + c.join('|') + '>', _srChartSvg: () => '<SVG>',
  _srState: { bNguonView: 'table' }, _SR_UNASSIGNED_: '(chưa gán sale)', _srOrdNames_: c => String(c || '').split(',').map(x => x.trim()).filter(Boolean),
  teams: [{ name: 'Team Thủy', leader: 'Thuỷ A', members: ['Lan'] }, { name: 'Team Huyền', leader: 'Huyền B', members: ['Mai'] }] };
vm.createContext(ctx);
vm.runInContext(['_srTeamFold_', '_srTeamFind_', '_srTeamNameSet_', '_srOrderShares_', '_srNguonByScope_', '_srNguonScopeBlockHtml_', '_srNguonScopesHtml_'].map(grab).join('\n') +
  '\nvar _SR_TEAMVIEW_DEFS_ = [{key:"thuy",label:"Team Thủy",sub:"VP",color:"#0"},{key:"huyen",label:"Team Huyền",sub:"Online",color:"#1"}];', ctx);
const O = [
  { nguonDon: 'Facebook', giaTriSauGiam: 1000, cod: 100, saleThe: 'Lan' },
  { nguonDon: 'Facebook', giaTriSauGiam: 600, cod: 0, saleThe: 'Lan, Mai' },          // bán chung 2 team: mỗi bên 300, mỗi bên đếm 1 đơn
  { nguonDon: 'Zalo', giaTriSauGiam: 500, cod: 50, saleThe: 'Mai' },
  { nguonDon: '', giaTriSauGiam: 200, cod: 0, saleThe: 'Người lạ' }];
const run = (set) => JSON.stringify(vm.runInContext('_srNguonByScope_(' + JSON.stringify(O) + ',' + JSON.stringify(set) + ')', ctx).map(r => [r.name, r.orders, Math.round(r.giaTri), Math.round(r.cod)]));
ok(run({ lan: 1 }) === '[["Facebook",2,1300,100]]', 'Team Thủy (Lan): Facebook 2 đơn, 1000 + 300: ' + run({ lan: 1 }));
ok(run({ mai: 1 }) === '[["Zalo",1,500,50],["Facebook",1,300,0]]', 'Team Huyền (Mai) xếp theo giá trị giảm dần: ' + run({ mai: 1 }));
ok(run({ lan: 1, mai: 1 }) === '[["Facebook",2,1600,100],["Zalo",1,500,50]]', 'cả 2 người: đơn bán chung chỉ đếm 1 lần/nguồn, tiền cộng đủ: ' + run({ lan: 1, mai: 1 }));
ok(run({}) === '[]', 'tập rỗng không có dòng');
const html = vm.runInContext('_srNguonScopesHtml_({orders:' + JSON.stringify(O) + '}, [{name:"Người Lạ"}])', ctx);
ok(html.includes('Riêng Phòng Kinh doanh') && html.includes('Team Thủy') && html.includes('Team Huyền') && html.includes('(chưa có nguồn)'), 'đủ 3 khối, nguồn trống ghi "(chưa có nguồn)", tên khớp không phân biệt hoa/dấu');
ok(vm.runInContext('_srNguonScopesHtml_({orders:[]}, [])', ctx).includes('Chưa có dữ liệu đơn'), 'không có đơn → báo thiếu dữ liệu');
ctx._srState.bNguonView = 'pie'; ok(vm.runInContext('_srNguonScopesHtml_({orders:' + JSON.stringify(O) + '}, [])', ctx).includes('<SVG>'), 'chế độ biểu đồ dùng _srChartSvg');
console.log(fails ? 'FAILED ' + fails : 'OK test-b-nguon-scope'); process.exit(fails ? 1 : 0);
