// Ô "Chia quầy" gọn trên thanh Báo cáo (Duyên 2026-12-04): số doanh thu quầy; chưa cộng được thì "—" (không hiện 0₫ gây hiểu nhầm).
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const ctx=vm.createContext({_srMoney:n=>n+'d',_srMergeStoreIntoBySale_:(r,s)=>({storeTotal:s.tot||0})});
vm.runInContext(fnSrc('_srBKpiForSaleFilter_')+fnSrc('_srChiaQuayInfo_'),ctx);
const N=(st,gate)=>{ctx._st=Object.assign({sub:'B',bChiaQuay:true,dataB:{}},st);ctx._g=gate!==false;return vm.runInContext('var _srState=_st;function _srStoreForBOk_(){return _g};_srChiaQuayInfo_()',ctx);};
assert.strictEqual(N({bChiaQuay:false}),null);
assert.strictEqual(N({sub:'A'}),null);
assert.strictEqual(N({bView:'pure'}),null);
assert.strictEqual(N({loading:true}).text,'…');
assert.strictEqual(N({},false).text,'—');
assert.strictEqual(N({dataBStore:null}).text,'—');
assert.strictEqual(N({dataBStore:{}}).text,'0d');
assert.strictEqual(N({dataBStore:{tot:100000000}}).text,'100000000d');
assert(!/_srChiaQuayNoteHtml_/.test(src),'khung ghi chu cu phai bo');
// KPI: khong loc Sale -> tong Pos + quay
const K=vm.runInContext('_srBKpiForSaleFilter_',ctx);
assert.strictEqual(K({totalOrders:1,totalGiaTri:100,totalCod:0},[],[],false,40).giaTri,140);
assert.strictEqual(K({totalOrders:1,totalGiaTri:100,totalCod:0},[],[],false).giaTri,100);
console.log('TAT CA QUA');
