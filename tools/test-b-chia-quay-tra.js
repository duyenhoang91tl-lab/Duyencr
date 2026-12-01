const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx=vm.createContext({}); vm.runInContext(fs.readFileSync(__dirname+'/../js/63-fn-saleincome.js','utf8'),ctx);
const T=(...a)=>vm.runInContext('_srChiaQuayTraSdt_',ctx)(...a);
const sd={rows:[
 {row:88,phone:'0396116789',visitDates:['2026-11-18'],saleRaw:'ninhnga99',sales:[{name:'ninhnga99'}],flags:[],koDen:false,orders:[{ngay:'18/11/2026',nguonDon:'Quầy Hào Nam',giaTri:10e6,theSale:'',status:'tinh',credits:[{sale:'ninhnga99',amount:3e6}],note:'Đơn Pos chưa gắn thẻ'}]},
 {row:90,phone:'972269139',visitDates:['2026-11-20'],saleRaw:'ninhnga99',sales:[{name:'ninhnga99'}],flags:[],koDen:false,orders:[]},
 {row:91,phone:'0328296370',koDen:true,orders:[]}]};
let r=T(sd,'396116789, 972269139 328296370 111222333','2026-11-01','2026-11-30');
assert.strictEqual(r.length,4);
assert(/\+3\.000\.000/.test(r[0].lines.join()));            // khớp dù có/không số 0 đầu
assert(/CHƯA ghép được đơn Pos/.test(r[1].lines.join()));
assert(/Ko đến/.test(r[2].lines.join()));
assert(/KHÔNG có dòng nào/.test(r[3].lines.join()));
assert.strictEqual(T(sd,'abc').length,0);
console.log('TAT CA QUA');
