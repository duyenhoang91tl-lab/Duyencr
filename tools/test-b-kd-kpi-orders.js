// Báo cáo B mục 2 (Duyên 2026-12-14): Số đơn Phòng KD phải = đơn thực theo người tạo (Σ closedReal) như mục 3, không phải 514 đếm theo sale.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const ctx=vm.createContext({fmt:n=>String(n),_srMoney:n=>n+'d',_srCloseRateKpiCard_:()=>'',_srOrderShares_:o=>o.sh||[]});
vm.runInContext(['_srRealClosed_','_srKdKpiHtml_'].map(fnSrc).join('\n'),ctx);
const kd=[{name:'A',orders:300,giaTri:1000,cod:1},{name:'B',orders:214,giaTri:1000,cod:1}];
const dKd={saleCloseRate:[{name:'A',held:10,closed:300,closedReal:200},{name:'B',held:10,closed:214,closedReal:110}]};
let h=ctx._srKdKpiHtml_({},dKd,kd);
assert(/>310<\/div><div class="kpi-label"><b>Số đơn/.test(h),h);
assert(/>6<\/div><div class="kpi-label">Trung bình đơn/.test(h)||/>6d<\/div><div class="kpi-label">Trung bình đơn/.test(h),h);
// thiếu closedReal → giữ cách cũ (Σ đơn từng sale)
h=ctx._srKdKpiHtml_({},{saleCloseRate:[{name:'A',held:1,closed:1}]},kd);
assert(/>514<\/div><div class="kpi-label"><b>Số đơn/.test(h),h);
console.log('OK');
