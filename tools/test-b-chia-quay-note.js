const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const ctx=vm.createContext({fmt:n=>String(n),_srMoney:n=>n+'d'});
vm.runInContext(fnSrc('_srBKpiForSaleFilter_')+fnSrc('_srChiaQuayNoteHtml_'),ctx);
const N=(st,gate,store,m)=>{vm.runInContext('var _srState='+JSON.stringify(st)+';function _srStoreForBOk_(){return '+gate+'}',ctx);ctx._st=store;vm.runInContext('_srState.dataBStore=_st',ctx);ctx._m=m;return vm.runInContext('_srChiaQuayNoteHtml_(_m)',ctx);};
assert.strictEqual(N({bChiaQuay:false},true,null,{}),'');
assert(/CHƯA cộng/.test(N({bChiaQuay:true},false,null,{})));
assert(/KHÔNG tải được/.test(N({bChiaQuay:true},true,null,{})));
assert(/không có khoản chia quầy/.test(N({bChiaQuay:true},true,{totals:{}},{storeTotal:0,storeOrders:0})));
assert(/đã cộng <b>\+4000000d/.test(N({bChiaQuay:true,bSale:[]},true,{totals:{},sharePct:30},{storeTotal:4e6,storeOrders:2})));
// KPI: khong loc Sale -> tong Pos + quay
const K=vm.runInContext('_srBKpiForSaleFilter_',ctx);
assert.strictEqual(K({totalOrders:1,totalGiaTri:100,totalCod:0},[],[],false,40).giaTri,140);
assert.strictEqual(K({totalOrders:1,totalGiaTri:100,totalCod:0},[],[],false).giaTri,100);
console.log('TAT CA QUA');
