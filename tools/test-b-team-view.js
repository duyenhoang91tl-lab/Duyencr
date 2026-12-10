// Báo cáo B — ô "Xem theo team" (Duyên 2026-12-04): 2 biểu đồ tròn Team KD 1 / Team KD 2 + tỷ lệ chốt tách 2 team.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
const src=read('js/11-fn-srload.js');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const defs=src.slice(src.indexOf('var _SR_TEAMVIEW_DEFS_'),src.indexOf('function _srTeamFold_'));
const names=['_srTeamFold_','_srDefSub_','_srDefHead_','_srTeamFind_','_srTeamNameSet_','_srTeamPick_','_srTeamViewData_','_srTeamViewHtml_'];
const calls={pie:0,bar:0};
const ctx=vm.createContext({_srState:{},fmt:n=>String(n),esc:s=>String(s),_srMoney:n=>n+'d',
  _srChartSvg:(rows,nk,vk,type)=>{calls.pie++;return '[PIE '+rows.map(r=>r.name).join('|')+']'},
  _srCloseRateBarHtml_:(rows)=>{calls.bar++;return '[BAR '+rows.map(r=>r.name+':'+r.closeRate).join('|')+']'},
  _personAliases:n=>n==='The Thuy P'?['Thủy Phạm']:[]});
vm.runInContext(defs+names.map(fnSrc).join('\n'),ctx);
const teams=[{id:1,name:'Team KD 2',leader:'Thủy Hà',members:['Mai Ninh','The Thuy P']},{id:2,name:'TEAM KD 1 online',leader:'Huyền Nguyễn',members:['Dung Nguyen']},{id:3,name:'Team khác',leader:'X',members:['Zed']}];
const sale=[{name:'Thủy Hà',orders:2,giaTri:30e6},{name:'Mai Ninh',orders:3,giaTri:20e6},{name:'Thủy Phạm',orders:1,giaTri:10e6},{name:'Dung Nguyen',orders:4,giaTri:40e6},{name:'Zed',orders:9,giaTri:99e6}];
const close=[{name:'Mai Ninh',closed:3,held:100,closeRate:3},{name:'Thủy Hà',closed:1,held:300,closeRate:0.3},{name:'Dung Nguyen',closed:4,held:50,closeRate:8},{name:'Zed',closed:9,held:10,closeRate:90},{name:'Huyền Nguyễn',closed:0,held:0,closeRate:0}];
ctx.teams=teams;
const D=vm.runInContext('_srTeamViewData_',ctx)(teams,sale,close);
// Team KD 2 (D[1]): 3 người (Thủy Phạm khớp qua alias), không lẫn Zed
assert.deepStrictEqual(D[1].saleRows.map(r=>r.name).sort(),['Mai Ninh','Thủy Hà','Thủy Phạm']);
assert.strictEqual(D[1].orders,6);assert.strictEqual(D[1].giaTri,60e6);assert.strictEqual(D[1].tb,10e6);
// tỷ lệ chốt CẢ TEAM = Σ đơn ÷ Σ tương tác (4/400 = 1%, TB 2 tỷ lệ cá nhân sẽ ra 1,65%), không phải TB của 2 tỷ lệ cá nhân
assert.strictEqual(D[1].closed,4);assert.strictEqual(D[1].held,400);assert.strictEqual(D[1].rate,1);
// Team KD 1 (D[0], tên "TEAM KD 1 online" vẫn nhận): chỉ Dung Nguyen; Huyền Nguyễn 0/0 bị bỏ khỏi biểu đồ chốt
assert.deepStrictEqual(D[0].saleRows.map(r=>r.name),['Dung Nguyen']);assert.strictEqual(D[0].rate,8);assert.strictEqual(D[0].closeRows.length,1);
assert.strictEqual(D.map(x=>x.def.label).join('|'),'Phòng KD 1|Phòng KD 2');
// Duyên 2026-12-10 CHỐT: KD 1 = Duyên = team cũ "Thủy"; KD 2 = Tâm = team cũ "Huyền" (nhận khi chưa đổi tên)
const find=vm.runInContext('_srTeamFind_',ctx), defs0=vm.runInContext('_SR_TEAMVIEW_DEFS_',ctx);
assert.strictEqual(find([{name:'Team Thủy'}],defs0[0]).name,'Team Thủy','Team Thuy = KD 1');
assert.strictEqual(find([{name:'Team Huyền'}],defs0[1]).name,'Team Huyền','Team Huyen = KD 2');
assert.strictEqual(find([{name:'Team Huyền'}],defs0[0]),null,'Team Huyen KHONG con la KD 1');
assert.strictEqual(find([{name:'Team Thủy'}],defs0[1]),null,'Team Thuy KHONG la KD 2');
assert.strictEqual(find([{name:'Team Thủy'},{name:'Kinh doanh 1'}],defs0[0]).name,'Kinh doanh 1','ten co so KD thang ten cu');
assert.strictEqual(find([{name:'Phòng KD 2 Thủy'}],defs0[0]),null,'team da co so KD 2 khong bi nhan nham la KD 1 qua chu Thuy');
assert.strictEqual(defs0[0].owner+'|'+defs0[1].owner,'Duyên|Tâm');
assert.strictEqual(find([{name:'TEAM KD2'}],defs0[1]).name,'TEAM KD2');
// Team chưa cài -> team=null, báo hướng dẫn, không vẽ
const D2=vm.runInContext('_srTeamViewData_',ctx)([teams[2]],sale,close);
assert.strictEqual(D2[0].team,null);assert.strictEqual(D2[0].saleRows.length,0);
const H=vm.runInContext('_srTeamViewHtml_',ctx)({saleCloseRate:close,saleCloseRateFrom:'01/11'},sale);
assert(H.includes('Phòng KD 1 · Duyên')&&H.includes('Phòng KD 2 · Tâm')&&!/Team KD|Team Thủy|Team Huyền/.test(H)&&H.includes('Trưởng phòng Thủy Hà')&&H.includes('Trưởng phòng Huyền Nguyễn'));assert.strictEqual(calls.pie,2,'2 bieu do tron');assert.strictEqual(calls.bar,2,'2 bieu do ty le chot');
assert(!/Zed/.test(H),'khong lan nguoi ngoai team');assert(H.includes('Cả phòng: <b style="font-size:15px;color:#9333ea">1%'));
ctx.teams=[];calls.pie=0;
const H2=vm.runInContext('_srTeamViewHtml_',ctx)({saleCloseRate:close,saleCloseRateFrom:'01/11'},sale);
assert(H2.includes('Quản lý Team')&&calls.pie===0,'chua cai team -> huong dan, khong ve');
// Chưa nạp Pancake -> báo, không vẽ thanh
calls.bar=0;ctx.teams=teams;
assert(vm.runInContext('_srTeamViewHtml_',ctx)({saleCloseRate:[]},sale).includes('Báo cáo Pancake')&&calls.bar===0);
// Gắn vào B (2026-12-04): phần 3 LUÔN hiện, không còn ô tích sr-b-xemteam
const ui=read('js/13-fn-bpseedofficialonlinetemplate.js');assert(!/id=\\"sr-b-xemteam\\"/.test(ui),'o tich cu da bo');
assert(/html \+= _srTeamViewHtml_\(d, _srKeepSelectedSales_\(bSaleMerged_\.rows/.test(src)&&!/if \(_srState\.bXemTeam\) html/.test(src),'team view luon hien');
// Ô "Xem nhanh": chia đôi, trái tròn, phải cột, mỗi team 1 hàng
assert(/bTeamQuick: false/.test(read('js/16-main-currentuser.js')));
const render=q=>{ctx._srState={bTeamQuick:q};ctx.teams=teams;calls.pie=0;calls.bar=0;return vm.runInContext('_srTeamViewHtml_',ctx)({saleCloseRate:close,saleCloseRateFrom:'01/11'},sale);};
const N=render(false);assert(N.includes('id="sr-b-teamquick"')&&!N.includes('sr-teamquick-row')&&N.lastIndexOf('[PIE')<N.indexOf('[BAR'));
const Q=render(true);assert(/id="sr-b-teamquick" checked/.test(Q));assert.strictEqual(Q.split('class="sr-teamquick-row"').length-1,2);assert.strictEqual(calls.pie,2);assert.strictEqual(calls.bar,2);
Q.split('class="sr-teamquick-row"').slice(1).forEach(r=>assert(r.indexOf('[PIE')>=0&&r.indexOf('[PIE')<r.indexOf('[BAR')));
// nhãn mốc tỷ lệ chốt: mốc lẻ không được ra "1.5–1%"
vm.runInContext(fnSrc('_srCrLegendHtml_'),ctx);
const lg=vm.runInContext('_srCrLegendHtml_',ctx)([0,1,1.5,2,2.5].map(f=>({from:f,color:'#000'})));
assert(lg.includes('1.5–&lt;2%')&&lg.includes('1–&lt;1.5%')&&!lg.includes('1.5–1%'));
assert(vm.runInContext('_srCrLegendHtml_',ctx)([0,3,6].map(f=>({from:f,color:'#000'}))).includes('3–5%'));
console.log('TAT CA QUA');
