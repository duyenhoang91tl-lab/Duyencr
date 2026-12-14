// Báo cáo B mục 1/2/3 (Duyên 2026-12-14): TB đơn thống nhất = doanh thu ÷ đơn do chính sale/team lên (closedReal), KHÔNG chia theo đơn chia.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const ctx=vm.createContext({});
vm.runInContext(['_srTeamFold_','_srTeamNameSet_','_srCreatorOrdersMap_','_srCreatorOrdersOf_','_srApplyCreatorOrders_','_srWithCreatorOrders_','_srWithCreatorOrdersTeam_','_srRealClosed_','_srCompanyTb_'].map(fnSrc).join('\n'),ctx);
const close=[{name:'An',closedReal:100},{name:'Bình',closedReal:50},{name:'Chi',closedReal:20}];
const map=ctx._srCreatorOrdersMap_(close);
// Theo Sale: đơn chia (orders 150) KHÔNG phải mẫu số; mẫu số = đơn tự lên (100)
let r=ctx._srWithCreatorOrders_([{name:'An',orders:150,giaTri:1000000,cod:5},{name:'Zed',orders:7,giaTri:70,cod:0}],map);
assert.strictEqual(r[0].orders,100);assert.strictEqual(r[0].trungBinhDon,10000);assert.strictEqual(r[0].ordersShared,150);
assert.strictEqual(r[1].orders,7,'không có dữ liệu closedReal → giữ nguyên');
// Theo Team: Σ đơn tự lên của thành viên (An+Bình=150), không dùng 214 đơn chia
const teams=[{name:'Team 1',leader:'An',members:['Bình']}];
let t=ctx._srWithCreatorOrdersTeam_([{name:'Team 1',orders:214,giaTri:1500000},{name:'Không có',orders:9,giaTri:90}],map,teams);
assert.strictEqual(t[0].orders,150);assert.strictEqual(t[0].trungBinhDon,10000);assert.strictEqual(t[1].orders,9);
// 3 cách (sale, team, tổng) cùng ra 10.000 khi cùng doanh thu/đơn tự lên → thống nhất
assert.strictEqual(r[0].trungBinhDon,t[0].trungBinhDon);
// dữ liệu cũ (không closedReal) → map rỗng → không đổi
assert.deepStrictEqual(ctx._srWithCreatorOrders_([{name:'An',orders:3,giaTri:9}],ctx._srCreatorOrdersMap_([{name:'An',closed:3}])),[{name:'An',orders:3,giaTri:9}]);
// Cả công ty (mục 1 B + thẻ A): giá trị ÷ Σ đơn người tạo (170), không phải totalOrders (214)
assert.strictEqual(ctx._srCompanyTb_(1700000,close,214),10000);
assert.strictEqual(ctx._srCompanyTb_(1700000,[{name:'An',held:1,closed:5}],214),Math.round(1700000/214),'thiếu closedReal → mẫu số cũ');
assert(/var bTb = _srCompanyTb_\(kpiAll_\.giaTri/.test(src),'mục 1 B chưa dùng');
assert(/_srCompanyTb_\(d\.totalGiaTri, d\.saleCloseRate/.test(src),'thẻ A chưa dùng');
assert(/teamRows = _srWithCreatorOrdersTeam_\(teamRows/.test(src),'A Theo Team chưa dùng');
assert(/saleRows = _srWithCreatorOrders_\(saleRows, _srCreatorOrdersMap_\(d\.saleCloseRate\)\);   \/\/ Số đơn \+ TB đơn = đơn sale tự lên \(đơn chia chỉ để tính doanh thu\/tỷ lệ chốt\)\n/.test(src),'A Theo Sale chưa dùng');
// code thật phải gọi các hàm này ở mục 1 và mục 2
assert(/bTeamRows = _srWithCreatorOrdersTeam_\(bTeamRows/.test(src),'mục 1 chưa dùng');
assert(/saleRows = _srWithCreatorOrders_\(saleRows/.test(src),'mục 2 chưa dùng');
console.log('OK');
