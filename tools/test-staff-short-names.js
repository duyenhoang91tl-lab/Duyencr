#!/usr/bin/env node
// Ten ngan nhan vien trong bao cao (js/97). Chay: node tools/test-staff-short-names.js
const fs=require('fs'),path=require('path'),vm=require('vm');
const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8');
let fail=0; const ok=(c,m)=>{ if(!c){console.log('FAIL:',m);fail++;} else console.log('ok  :',m); };
const dir={moi1:'Trần Thị Lan',moi2:'Nguyễn Thị Mai',moi3:'Lê Thu Lan'};
const c={ _personAliases:n=>n==='anhnp99'?['anhnp99','anhNP1999']:[n], _staffDisplayOf:n=>Object.prototype.hasOwnProperty.call(dir,n)?dir[n]:'', _staffExtraNames:()=>['moi1','moi2'] };
vm.createContext(c); const s97=rd('js/97-staff-directory.js'); vm.runInContext(s97.slice(s97.indexOf('// ═══ TÊN NGẮN NHÂN VIÊN')),c);
const f=c._staffShort_;
const want={huyenmaii1990:'Huyền',anhNP1999:'Phương Anh NG',ninhLTK1984:'Ninh',phuongthao2000:'Thảo',thuyha88:'Hà',biichnguyen1993:'Bích',dungnguyen1995:'Dung',tuoipham1993:'Tươi',mainguyen97:'Mai',minhquach1995:'Minh Quách',
  Thuydinh1995:'Thủy',ninhnga99:'Ngà',anhtrinh1995:'Phương Anh TR',thuongBT:'Thương',ngocNM:'Ngọc',nguyetTTA1995:'Nguyệt'};
ok(Object.keys(want).every(k=>f(k)===want[k]),'16 nhan vien dung ten Duyen dua');
ok(f('anhnp99')==='Phương Anh NG','ten phu cung nguoi -> cung ten ngan');
ok(f('moi1')==='Lan','nguoi moi co ho so: chi lay ten');
ok(f('moi2')==='Nguyễn Mai','trung ten voi Mai -> them ho');
c._staffExtraNames=()=>['moi1','moi3']; ok(f('moi1')==='Trần Lan'&&f('moi3')==='Lê Lan','hai nguoi moi trung ten -> deu them ho');
ok(f('ngocNB2003saleoff')==='ngocNB2003saleoff'&&f('(chưa gán sale)')==='(chưa gán sale)'&&f('constructor')==='constructor','khong co trong danh sach/ho so -> giu nguyen');
ok(/js\/97-staff-directory\.js/.test(rd('index.html')),'index.html co nap js/97');
console.log(fail?('\n'+fail+' FAIL'):'\nALL PASS'); process.exit(fail?1:0);
