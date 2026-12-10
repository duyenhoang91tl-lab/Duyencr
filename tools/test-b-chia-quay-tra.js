const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx=vm.createContext({}); vm.runInContext(fs.readFileSync(__dirname+'/../js/63-fn-saleincome.js','utf8'),ctx);
const T=(...a)=>vm.runInContext('_srChiaQuayTraSdt_',ctx)(...a);
const sd={rows:[
 {row:88,phone:'0396116789',visitDates:['2026-11-18'],saleRaw:'ninhnga99',sales:[{name:'ninhnga99'}],flags:[],koDen:false,orders:[{ngay:'18/11/2026',nguonDon:'Quầy Hào Nam',giaTri:10e6,theSale:'',status:'tinh',credits:[{sale:'ninhnga99',amount:3e6}],note:'Đơn Pos chưa gắn thẻ'}]},
 {row:90,phone:'972269139',visitDates:['2026-11-20'],saleRaw:'ninhnga99',sales:[{name:'ninhnga99'}],flags:[],koDen:false,orders:[]},
 {row:91,phone:'0328296370',koDen:true,orders:[]},
 {row:95,phone:'0986921109',phones:['0986921109','0979698511'],visitDates:['2026-11-18'],saleRaw:'thuydinh1995',sales:[{name:'thuydinh1995'}],flags:[],koDen:false,orders:[{ngay:'18/11/2026',nguonDon:'Quầy Hào Nam',giaTri:5e6,theSale:'',status:'tinh',credits:[{sale:'thuydinh1995',amount:1.5e6}],note:''}]}]};
let r=T(sd,'396116789, 972269139 328296370 111222333','2026-11-01','2026-11-30');
assert.strictEqual(r.length,4);
assert(/\+3\.000\.000/.test(r[0].lines.join()));            // khớp dù có/không số 0 đầu
assert(/CHƯA ghép được đơn Pos/.test(r[1].lines.join()));
assert(/Ko đến/.test(r[2].lines.join()));
assert(/KHÔNG có dòng nào/.test(r[3].lines.join()));
assert.strictEqual(T(sd,'abc').length,0);
// o ghi 2 SDT: do bang SO THU HAI van ra dong, hien du 2 so
const r2=T(sd,'979698511'); assert.strictEqual(r2.length,1); assert(/Dòng 95 · SĐT: 0986921109 \/ 0979698511/.test(r2[0].lines.join('\n'))); assert(/\+1\.500\.000/.test(r2[0].lines.join()));
assert.strictEqual(vm.runInContext('_srStorePhonesText_',ctx)(sd.rows[3]),'0986921109 / 0979698511');
assert.strictEqual(vm.runInContext('_srStorePhonesText_',ctx)(sd.rows[0]),'0396116789');
console.log('TAT CA QUA');
