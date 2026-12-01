#!/usr/bin/env node
// Test _srBxPlan_ che do rich (js/98) + _srBPerSaleSheets_ (js/63): moi sale co sheet "Doi soat don" day cot, khong rich = hanh vi cu.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const j13=fs.readFileSync(__dirname+'/../js/13-fn-bpseedofficialonlinetemplate.js','utf8');
const grab=(src,name)=>{const i=src.search(new RegExp('function '+name+'\\('));let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'){d--;if(d===0)return src.slice(i,k+1);}}};
const ctx={console,Object,Math,Number,String,Array,_foldVi:s=>String(s).toLowerCase()}; vm.createContext(ctx);
['_srBuildExportB_','_srExportBLabel_'].forEach(n=>vm.runInContext(grab(j13,n),ctx));
['98-b-export-sale','63-fn-saleincome'].forEach(f=>vm.runInContext(fs.readFileSync(__dirname+'/../js/'+f+'.js','utf8'),ctx));
const O=(row,ma,bsx,gb)=>({posRow:row,ngayTaoDon:'01/11/2026',maBoDem:ma,ghiChu:'gc',trangThai:'Đã nhận',khachHang:'K',soDienThoai:'09',nguonDon:'FB',theSale:bsx.map(p=>p[0]).join(','),giaTriSauGiam:bsx.reduce((s,p)=>s+p[1],0),cod:0,bsx,bcx:bsx.map(p=>[p[0],0]),ghepBase:gb});
const dB={totalOrders:2,bySale:[{name:'an',orders:2,giaTri:15e6,cod:0},{name:'binh',orders:1,giaTri:4e6,cod:0}],
 orders:[O(5,'M1',[['an',6e6],['binh',4e6]],[{dong:3,ma:'U1',ngay:'30/10',saleBan:'an',trangThai:'Thành công',giaTri:10e6,tinh:true}]),O(6,'M2',[['an',9e6]],null)]};
const sd={sharePct:30,rows:[{koDen:false,phone:'09',tenKh:'K',row:1,orders:[{ngay:'01/11/2026',nguonDon:'Quầy',codes:['Q'],posRow:77,giaTri:1e7,status:'x',credits:[{sale:'an',amount:3e6}]}]}]};
const info={dateFrom:'a',dateTo:'b'};
// khong rich = cu
let p=ctx._srBxPlan_(dB,{mode:'sheets',names:['an'],info}); assert(p.files[0].sheets.some(s=>s.name==='an')&&!p.files[0].sheets.some(s=>/Đối soát/.test(s.name)));
// rich, mode files
p=ctx._srBxPlan_(dB,{mode:'files',names:['an','binh'],info,rich:true,storeData:sd}); assert.strictEqual(p.files.length,2);
let sh=p.files[0].sheets, ds=sh.find(s=>s.name==='Đối soát đơn'); assert(ds&&ds.filter); assert(sh.some(s=>s.name==='Pos + quầy'));
assert(ds.rows[0].includes('Trạng thái Base')&&ds.rows[0].includes('Mã bộ đếm Pos (cột R)'));
assert(ds.rows.slice(1).every(r=>r[0]==='an')); assert.strictEqual(ds.rows.slice(1).length,3,'an: 2 dong Pos + 1 dong quay');
assert(JSON.stringify(ds.rows).includes('U1')&&JSON.stringify(ds.rows).includes('M1'));
const bf=p.files[1].sheets.find(s=>s.name==='Đối soát đơn'); assert(bf.rows.slice(1).every(r=>r[0]==='binh'));
// rich, mode sheets / team
p=ctx._srBxPlan_(dB,{mode:'sheets',names:['an','binh'],info,rich:true,storeData:null}); assert(p.files[0].sheets.filter(s=>s.filter).length===2);
p=ctx._srBxPlan_(dB,{mode:'team',names:[],info,rich:true,storeData:sd}); const t=p.files[0].sheets; assert(t.some(s=>s.name==='Pos + quầy theo Sale')&&t.some(s=>s.name==='Đối soát đơn'));
// Sale thuong: chi xuat don cua minh; khong lo khoan quay cua sale khac
vm.runInContext(fs.readFileSync(__dirname+'/../js/99-b-export-sale-ui.js','utf8'),ctx);
assert.deepStrictEqual(Array.from(ctx._srBxOwnPick_(['An','binh','cu'],['an'],[],null)),['An']);
assert.deepStrictEqual(Array.from(ctx._srBxOwnPick_(['An','binh'],[],[],null)),[],'khong co ten => khong xuat gi');
const sd2={sharePct:30,rows:[{koDen:false,phone:'09',tenKh:'K',row:1,orders:[{ngay:'x',posRow:5,giaTri:1e7,codes:[],credits:[{sale:'an',amount:3e6},{sale:'binh',amount:2e6}]}]}]};
let pv=ctx._srBxPlan_(dB,{mode:'files',names:['an'],info,rich:true,private:true,storeData:sd2}), pr=ctx._srBxPlan_(dB,{mode:'files',names:['an'],info,rich:true,private:false,storeData:sd2});
const txt=x=>JSON.stringify(x.files[0].sheets.find(s=>s.name==='Đối soát đơn').rows);
assert(!/binh \+2000000/.test(txt(pv)),'private: khong lo khoan quay cua binh'); assert(/binh \+2000000/.test(txt(pr)),'khong private: co');
assert(/_srBxPrivileged_\(\)\)\{\s*\/\/ Sale thuong|!_srBxPrivileged_\(\)\)\{   \/\/ Sale thường/.test(fs.readFileSync(__dirname+'/../js/99-b-export-sale-ui.js','utf8')));
console.log('TAT CA QUA');
