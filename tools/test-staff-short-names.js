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
// Ap cho moi man bao cao (MutationObserver) — chay tren DOM that (jsdom)
let JSDOM=null; try{ JSDOM=require('jsdom').JSDOM; }catch(e){ console.log('bo qua phan DOM (chua cai jsdom)'); }
const done=()=>{ console.log(fail?('\n'+fail+' FAIL'):'\nALL PASS'); process.exit(fail?1:0); };
if(!JSDOM) done(); else {
  const w=new JSDOM('<body><div id="tab-salesreport" style="display:flex"></div><div id="other"></div></body>',{runScripts:'outside-only'}).window;
  w._personAliases=n=>n==='anhnp99'?['anhnp99','anhNP1999']:[n];
  w.eval(s97.slice(s97.indexOf('// ═══ TÊN NGẮN NHÂN VIÊN')));
  const d=w.document, box=d.getElementById('tab-salesreport'), other=d.getElementById('other');
  box.innerHTML='<table><tr><td id="a" title="huyenmaii1990" data-drill-key="huyenmaii1990">huyenmaii1990</td><td id="b">ninhnga99, thuongBT (3)</td><td id="c">anhnp99</td><td id="d">ngocNB2003saleoff</td><td id="e">ngocNM@gmail.com</td></tr></table><select><option>huyenmaii1990</option></select><input value="huyenmaii1990">';
  other.innerHTML='<span id="o">huyenmaii1990</span>';
  const m=d.createElement('div'); m.id='srd-modal'; m.innerHTML='<b id="m">Đơn của Thuydinh1995.</b>'; d.body.appendChild(m);
  setTimeout(()=>{
    const t=id=>d.getElementById(id).textContent;
    ok(t('a')==='Huyền','o bang bao cao doi thanh ten ngan');
    ok(d.getElementById('a').getAttribute('data-drill-key')==='huyenmaii1990'&&d.getElementById('a').title==='huyenmaii1990','khoa bam xem don + title giu ten tai khoan');
    ok(t('b')==='Ngà, Thương (3)','nhieu ten trong 1 dong');
    ok(t('c')==='Phương Anh NG','ten phu cung nguoi');
    ok(t('d')==='ngocNB2003saleoff'&&t('e')==='ngocNM@gmail.com','khong doi nham ten khac / email');
    ok(box.querySelector('option').value==='huyenmaii1990'&&box.querySelector('input').value==='huyenmaii1990','o chon / o nhap giu nguyen gia tri');
    ok(t('o')==='huyenmaii1990','ngoai khung bao cao khong doi');
    ok(t('m')==='Đơn của Thủy.','cua so xem don chi tiet cung doi');
    d.getElementById('a').textContent='mainguyen97';
    setTimeout(()=>{ ok(t('a')==='Mai','ve lai noi dung -> van doi'); done(); },20);
  },20);
}
