#!/usr/bin/env node
// Copy don gui khach: KHONG co chu "mac dinh"; ghi chu nhom san pham / "nguon" chi de doc trong danh sach, KHONG vao noi dung copy. Pancake AI + Zalo AI song song.
const fs=require('fs'),path=require('path'),vm=require('vm');
let fail=0; const ok=(c,m)=>{ if(!c){fail++;console.log('FAIL:',m);} else console.log('ok  :',m); };
function fnSrc(src,name){ const i=src.indexOf('function '+name+'('); if(i<0) throw new Error('khong thay '+name); let d=0; for(let k=src.indexOf('{',i);k<src.length;k++){ if(src[k]=='{')d++; else if(src[k]=='}'&&!--d) return src.slice(i,k+1); } }
const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
const sides=[
 {tag:'Pancake',f:'extension-pancake/pancake-content.js',names:['_buildCartSummaryText_','_grpNote_'],ctx:()=>({require,_cartTotals_:()=>T(),_cartExtra:{showCustInfo:false},_hasGoldPlating_:()=>false,_lineTotal_:i=>i.price*i.qty,sanitizeProductName_:x=>x,_sentenceCase_:x=>x,_stdOf_:it=>require('../extension-pancake/ome-ten-chuan.js').chuanHoaTen({name:it.name,chatLieu:it.chatLieu,chatLieuOptions:it.chatLieuOptions,size:it.size,showSize:it.showSize,showMauSo:it.showMauSo},{sanitize:x=>x})}),run:'_buildCartSummaryText_()',note:'_grpNote_'},
 {tag:'Zalo',f:'extension-zalo/zalo-content.js',names:['_zaiBuildCartSummaryText_','_zaiGrpNote_'],ctx:()=>({require,_zaiCartTotals_:()=>T(),_zaiCartExtra:{showCustInfo:false},_zaiLineTotal_:i=>i.price*i.qty,sanitizeProductNameZai_:x=>x,_zaiSentenceCase_:x=>x,_zaiStdOf_:it=>require('../extension-zalo/ome-ten-chuan.js').chuanHoaTen({name:it.name,chatLieu:it.chatLieu,chatLieuOptions:it.chatLieuOptions,size:it.size,showSize:it.showSize,showMauSo:it.showMauSo},{sanitize:x=>x})}),run:'_zaiBuildCartSummaryText_()',note:'_zaiGrpNote_'}];
const items=[{name:'Nhẫn tỳ hưu thiên lộc',size:'(mặc định)',chatLieu:'Mặc định',mauSac:'',qty:1,price:380000,nhom:'Nhẫn 10k',checked:true,promoType:'none'},
 {name:'Trang sức nguồn vòng A',size:'Size 7 (Mặc định)',chatLieu:'',mauSac:'',qty:2,price:100000,nhom:'Trang sức nguồn',checked:true,promoType:'none',noteExtra:'mặc định',showSize:true}];   // showSize: Pancake mặc định ẨN size (tên chuẩn 19/12) — item này tích hiện; Zalo cũng đã đổi (bước 3/3)
function T(){ return {checked:items,subtotal:760000+200000-200000+0,discountAmt:0,gold:0,ship:0}; }
for(const sd of sides){
  const src=rd(sd.f), c=sd.ctx(); c.console=console; vm.createContext(c);
  vm.runInContext(sd.names.map(n=>fnSrc(src,n)).join('\n'),c);
  const txt=vm.runInContext(sd.run,c);
  ok(!/mặc\s*định/i.test(txt),sd.tag+': copy don khong con chu "mac dinh" ('+JSON.stringify(txt.split('\n')[0])+')');
  ok(/Size 7/i.test(txt)&&!/nhóm|nguồn \(/i.test(txt.replace(/Trang sức nguồn/i,'')),sd.tag+': giu size that, khong co ghi chu nhom trong copy');
  const note=vm.runInContext(sd.note,c);
  ok(note('Nhẫn 10k','Nhẫn tỳ hưu thiên lộc')==='nhóm Nhẫn 10k','ghi chu nho: nhom Nhẫn 10k');
  ok(note('Trang sức nguồn','x')==='nguồn (Trang sức nguồn)'&&note('','x')==='','nhom Trang sức nguồn them chu nguon; khong nhom -> khong ghi chu');
}
for(const f of ['extension-pancake/pancake-content.js','extension-zalo/zalo-content.js']) ok(/label=/.test(rd(f))&&/rpNote_\(/i.test(rd(f)),f+': danh sach ten co nhan nho (label cua option, khong doi gia tri)');
console.log(fail?('\n'+fail+' FAIL'):'\nALL PASS'); process.exit(fail?1:0);
