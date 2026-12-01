const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx=vm.createContext({}); vm.runInContext(fs.readFileSync(__dirname+'/../js/63-fn-saleincome.js','utf8'),ctx);
const F=(...a)=>vm.runInContext('_srBChiaQuaySheets_',ctx)(...a);
const dB={bySale:[{name:'an',orders:2,giaTri:10e6,cod:0}]};
const sd={ok:true,rows:[
 {koDen:false,phone:'0986908365',tenKh:'Lan',row:5,orders:[{excluded:false,ngay:'01/11/2026',nguonDon:'Quầy Hào Nam',codes:['M1'],posRow:9,giaTri:10e6,credits:[{sale:'an',amount:3e6},{sale:'binh',amount:1e6},{sale:'cu',amount:2e6,dup:true}]}]},
 {koDen:true,orders:[{credits:[{sale:'an',amount:9e6}]}]},
 {koDen:false,orders:[{excluded:true,credits:[{sale:'an',amount:9e6}]}]}]};
const r=F(dB,sd,'B ');
assert.strictEqual(r.length,2); assert.strictEqual(r[0].name,'B Theo Sale + quầy');
const an=r[0].rows.find(x=>x[0]==='an'); assert.strictEqual(JSON.stringify(an.slice(1)),JSON.stringify([10e6,3e6,13e6,1]));
const tot=r[0].rows.find(x=>x[0]==='TỔNG'); assert.strictEqual(tot[2],4e6);
assert.strictEqual(r[1].rows.length,1+2+1,'header + 2 khoan (an, binh) + tong'); assert.strictEqual(r[1].rows.slice(-1)[0][8],4e6);
assert(r[1].rows[1].includes('0986908365')&&r[1].rows[1].includes('M1'));
const e=F(dB,null,''); assert.strictEqual(e.length,1); assert(/Chia quầy \(lỗi\)/.test(e[0].name));
assert(F(dB,{ok:false,error:'x'},'').length===1);
// goi export B: khong truyen storeData => khong them sheet (hanh vi cu)
const j13=fs.readFileSync(__dirname+'/../js/13-fn-bpseedofficialonlinetemplate.js','utf8');
assert(/storeData !== undefined && typeof _srBChiaQuaySheets_/.test(j13));
console.log('TAT CA QUA');
