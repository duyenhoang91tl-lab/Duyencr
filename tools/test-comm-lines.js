#!/usr/bin/env node
// Test 7c-2: tong dong hoa hong tung don (js/99-h) theo sale == _computeCommissionData_ (Bao cao E) tren nhieu don.
const fs=require('fs'),vm=require('vm');
const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exit(1);}};
function fn(src,name){const i=src.indexOf('function '+name+'(');if(i<0)throw new Error('thieu '+name);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const js=fs.readFileSync('js/01-fn-splitmulti.js','utf8'),cm=fs.readFileSync('js/99-h-comm-lines.js','utf8');
const rates={An:{above15:2,below15:1,sourceAbove15:'x',sourceBelow15:'x'},Binh:{above15:1.5,below15:0.8,sourceAbove15:'x',sourceBelow15:'x'}};
const ctx={String,RegExp,Array,Object,Number,Math,isNaN,COMMISSION_THRESHOLD:15000000,CHANNEL_COMMISSION_RATES:{facebook:1},
 _resolveCommissionRate_:n=>rates[n]||{above15:0,below15:0,sourceAbove15:'x',sourceBelow15:'x'}};
vm.createContext(ctx);
vm.runInContext(js.match(/var GOLD_RULE_CHANNELS = [^\n]*/)[0]+'\n'+js.match(/var GOLD_RULE_MATERIALS = [^\n]*/)[0]+'\n'+['splitMulti_','isNumTagSale_','_goldFold_','_goldChannelRule_','_channelCommissionRate_','_computeCommissionData_'].map(n=>fn(js,n)).join('\n')+'\n'+cm,ctx);
const O=(code,ngay,sale,gia,extra)=>Object.assign({maBoDem:code,ngayTaoDon:ngay,saleBan:sale,giaTriDon:gia,nguonDon:'Zalo',sanPham:'Nhan bac'},extra||{});
const orders=[O('A1','05/11/2026','An',20000000),O('A2','06/11/2026','An, Binh',9000000),O('A3','07/11/2026','Binh',30000000,{nguonDon:'Facebook'}),
 O('A4','08/11/2026','An',16000000,{saleRatio:0.3}),O('A5','09/11/2026','An',5000000,{saleShares:[{name:'An',frac:0.25},{name:'Binh',frac:0.75}]}),
 O('','10/11/2026','An',7000000),O('A7','11/11/2026','Binh',12000000,{nguonDon:'Nguon',sanPham:'Nhan vang 10k'}),O('A8','12/11/2026','',8000000)];
const r=ctx._cmlLinesFromOrders_(orders), tot=ctx._computeCommissionData_(orders);
const sum={};r.lines.forEach(l=>sum[l.sale]=(sum[l.sale]||0)+l.commission);
const miss={};r.missing.forEach(l=>miss[l.sale]=(miss[l.sale]||0)+l.commission);
tot.bySale.forEach(s=>{const got=(sum[s.name]||0)+(miss[s.name]||0);ok(Math.abs(got-s.commission)<=orders.length,'tong '+s.name+': '+got+' vs '+s.commission);});
ok(r.missing.length>=1&&r.missing.every(m=>m.sale==='An'),'don thieu ma bo dem -> missing, khong vao lines');
ok(r.lines.every(l=>l.orderId&&/^\d{4}-\d{2}-\d{2}$/.test(l.date)&&l.refunded===false),'lines co ma + ngay YYYY-MM-DD');
ok(r.lines.find(l=>l.orderId==='A1'&&l.sale==='An').commission===400000,'A1: 20tr x 2% = 400k');
ok(!r.lines.some(l=>l.sale==='(chưa gán sale)'),'khong co dong cho (chua gan sale)');
ok(ctx._cmlYmd_('05/11/2026')==='2026-11-05'&&ctx._cmlYmd_('2026-11-05')==='2026-11-05'&&ctx._cmlYmd_('x')==='','chuan hoa ngay');
console.log('ALL COMM-LINES TESTS PASSED');
