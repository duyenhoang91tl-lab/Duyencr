// Duyên 2026-12-11: "Tổng số đơn = số đơn thực"; chỉ tỷ lệ chốt từng người mới tính theo đơn tham gia.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const s11=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8'),s10=fs.readFileSync(__dirname+'/../js/10-fn-pkkpipct.js','utf8');
function fnSrc(src,n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const ctx=vm.createContext({});
// 1) _srDistinctOrdersOf_ : 3 đơn, đơn 1 chung Mai+Lan, đơn 2 Mai, đơn 3 Lan+Hoa(ngoài phạm vi)
vm.runInContext(fnSrc(s11,'_srTeamFold_')+fnSrc(s11,'_srDistinctOrdersOf_'),ctx);
ctx._srOrderShares_=o=>o.s.map(n=>({name:n}));
const d={orders:[{s:['Mai','Lan']},{s:['Mai']},{s:['Lan','Hoa']}]};
const D=ctx._srDistinctOrdersOf_;
assert.strictEqual(D(d,[{name:'Mai'},{name:'Lan'}]),3,'Mai+Lan: 3 đơn thực (không phải 4 lượt)');
assert.strictEqual(D(d,[{name:'Mai'}]),2);
assert.strictEqual(D({},[{name:'Mai'}]),null,'không có d.orders → null');
// 2) _srChartSvg: opts.ordersTotal thay cho tổng lượt
const m=s10.match(/var totalOrders = ordersKey[^\n]*\n[^\n]*\n[^\n]*\n/);
assert(m,'khong thay doan totalOrders'); 
const code='function f(ordersKey,data,opts){'+ 'var total=data.reduce(function(s,d){return s+d.value;},0);'+m[0]+'return {totalOrders:totalOrders};}';
const f=vm.runInContext('('+code+')',ctx);
const data=[{value:100,orders:2},{value:200,orders:2}];
assert.strictEqual(f('orders',data,null).totalOrders,4,'không truyền → như cũ');
assert.strictEqual(f('orders',data,{ordersTotal:3}).totalOrders,3,'truyền → số đơn thực');
assert.strictEqual(f('orders',data,{ordersTotal:null}).totalOrders,4,'null → như cũ');
// 3) callers
assert(!/Tổng lượt đơn theo sale/.test(s11),'còn nhãn lượt đơn');
assert((s11.match(/ordersTotal: _srDistinctOrdersOf_\(d, /g)||[]).length===3,'A, B, noFb phải truyền số đơn thực');
console.log('ALL PASS');
