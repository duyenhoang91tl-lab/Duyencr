#!/usr/bin/env node
// Test bảng mệnh: mệnh theo năm sinh + tương sinh / tương hợp / TƯƠNG KHẮC (CRM js/04 + Pancake AI). Chạy: node tools/test-menh-khac.js
const fs=require('fs'),vm=require('vm'),path=require('path');
const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exit(1);}};
const root=path.join(__dirname,'..');
function fn(src,name){const i=src.indexOf('function '+name+'(');if(i<0)throw new Error('thiếu '+name);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]==='{')d++;else if(src[k]==='}'&&--d===0)return src.slice(i,k+1);}}
const names=['menhMau_','menhSwatch_','menhFromYear','menhYearValid','menhBoxHtml'];
const ALL=['Kim','Mộc','Thủy','Hỏa','Thổ'];
// khắc: hành khắc mệnh → màu của hành đó (Hỏa khắc Kim, Kim khắc Mộc, Thổ khắc Thủy, Thủy khắc Hỏa, Mộc khắc Thổ)
const KHAC={Kim:['Đỏ','Hồng','Tím'],Mộc:['Trắng'],Thủy:['Vàng','Nâu'],Hỏa:['Đen','Xanh dương'],Thổ:['Xanh lá cây']};
const known={1990:'Thổ',1995:'Mộc',1984:'Kim',1985:'Kim',1992:'Kim',2000:'Thủy'};
function run(file){
  const src=fs.readFileSync(path.join(root,file),'utf8');const ctx={};vm.createContext(ctx);
  vm.runInContext(names.concat(['menhNapAm_','menhCanChi_']).filter(n=>src.indexOf('function '+n+'(')>=0).map(n=>fn(src,n)).join('\n'),ctx); // menhNapAm_/menhCanChi_: nạp âm (bước Mèo AI) — Pancake được nâng ở bước sau
  const T=vm.runInContext('menhMau_()',ctx);
  ALL.forEach(m=>{ok(JSON.stringify(T[m].khac)===JSON.stringify(KHAC[m]),file+' khắc '+m+': '+JSON.stringify(T[m].khac));
    ok(!T[m].khac.some(c=>T[m].sinh.concat(T[m].hop).includes(c)),file+' '+m+': màu khắc không trùng màu sinh/hợp');});
  Object.keys(known).forEach(y=>{const g=vm.runInContext('menhFromYear('+y+')',ctx);console.log(file,y,g);});
  const h=vm.runInContext('menhBoxHtml("1995")',ctx);
  ok(/Mệnh Hỏa/.test(h)&&/Tương sinh/.test(h)&&/Tương hợp/.test(h)&&/Tương khắc/.test(h),file+' hộp mệnh có đủ 3 dòng: '+h.slice(0,200));
  ok(/Tương khắc[^<]*<\/b>.*Đen.*Xanh dương/.test(h),file+' Hỏa tránh Đen, Xanh dương');
  return ctx;
}
const a=run('js/04-fn-synczalophonesettingsfromgas.js');
const b=run('extension-pancake/pancake-content.js');
for(let y=1900;y<=2100;y++){const x=vm.runInContext('menhFromYear('+y+')',a),z=vm.runInContext('menhFromYear('+y+')',b);ok(x&&x===z,'CRM và Pancake cùng mệnh năm '+y);}
console.log('ALL MENH-KHAC TESTS PASSED');
// Ô "Hỏi AI" của Pancake: nhận câu hỏi mệnh, KHÔNG nhận câu hỏi giá có số
{
  const src=fs.readFileSync(path.join(root,'extension-pancake/pancake-content.js'),'utf8');
  const ctx={};vm.createContext(ctx);vm.runInContext(fn(src,'menhAskYear_'),ctx);
  const Y=q=>vm.runInContext('menhAskYear_('+JSON.stringify(q)+')',ctx);
  ['sinh năm 1990','1985 mệnh gì','Tuổi 1992 hợp màu gì?','1990','năm sinh 2001','sinh nam 1984 menh gi','mệnh 1978','khách sinh năm 1995 hợp màu gì ạ'].forEach(q=>ok(Y(q)!=='','nhận ra năm sinh: '+q));
  ['giá nhẫn bạc 2020','nhẫn bạc trơn size 12','mã 2020 giá bao nhiêu','vòng tay 1990 giá','giá'].forEach(q=>ok(Y(q)==='','KHÔNG nhận (hỏi giá): '+q));
  ok(/menhAskYear_\(q\)/.test(src)&&/menhBoxHtml\(menhY\)/.test(src)&&src.indexOf('menhAskYear_(q)')<src.indexOf("type: 'ASK_PRICE'"),'askPriceAi_ tra mệnh TRƯỚC khi gọi ASK_PRICE');
  console.log('ALL MENH-ASK TESTS PASSED');
}
