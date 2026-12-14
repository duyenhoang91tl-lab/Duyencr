// Báo cáo B — ô "Xem theo team" (Duyên 2026-12-04): 2 biểu đồ tròn Team KD 1 / Team KD 2 + tỷ lệ chốt tách 2 team.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
const src=read('js/11-fn-srload.js');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const defs=src.slice(src.indexOf('var _SR_TEAMVIEW_DEFS_'),src.indexOf('function _srTeamFold_'))+src.slice(src.indexOf('var _SR_TEAMVIEW_COMMON_'),src.indexOf('function _srTeamCommonData_'));
const names=['_srTeamFold_','_srDefSub_','_srDefHead_','_srTeamFind_','_srTeamNameSet_','_srTeamPick_','_srDistinctOrdersOf_','_srRealClosed_','_srTeamViewData_','_srTeamCommonData_','_srTeamViewHtml_'];
const calls={pie:0,bar:0};
const ctx=vm.createContext({_srState:{},fmt:n=>String(n),esc:s=>String(s),_srMoney:n=>n+'d',
  _srChartSvg:(rows,nk,vk,type)=>{calls.pie++;return '[PIE '+rows.map(r=>r.name).join('|')+']'},
  _srTeamLegendHtml_:()=>'[LEGEND]',
  _srCloseRateBarHtml_:(rows)=>{calls.bar++;return '[BAR '+rows.map(r=>r.name+':'+r.closeRate).join('|')+']'},
  _srOrderShares_:o=>o.sh||[],_personAliases:n=>n==='The Thuy P'?['Thủy Phạm']:[]});
vm.runInContext(defs+names.map(fnSrc).join('\n'),ctx);
const teams=[{id:1,name:'Phòng KD 1',leader:'Thủy Hà',members:['Mai Ninh','The Thuy P']},{id:2,name:'PHÒNG KD 2 online',leader:'Huyền Nguyễn',members:['Dung Nguyen']},{id:3,name:'Team khác',leader:'X',members:['Zed']}];
const sale=[{name:'Thủy Hà',orders:2,giaTri:30e6},{name:'Mai Ninh',orders:3,giaTri:20e6},{name:'Thủy Phạm',orders:1,giaTri:10e6},{name:'Dung Nguyen',orders:4,giaTri:40e6},{name:'Zed',orders:9,giaTri:99e6}];
const close=[{name:'Mai Ninh',closed:3,held:100,closeRate:3},{name:'Thủy Hà',closed:1,held:300,closeRate:0.3},{name:'Dung Nguyen',closed:4,held:50,closeRate:8},{name:'Zed',closed:9,held:10,closeRate:90},{name:'Huyền Nguyễn',closed:0,held:0,closeRate:0}];
ctx.teams=teams;
const D=vm.runInContext('_srTeamViewData_',ctx)(teams,sale,close);
// Phòng KD 1 = Team Duyên/văn phòng (D[0]): 3 người (Thủy Phạm khớp qua alias), không lẫn Zed
assert.deepStrictEqual(D[0].saleRows.map(r=>r.name).sort(),['Mai Ninh','Thủy Hà','Thủy Phạm']);
assert.strictEqual(D[0].orders,6);assert.strictEqual(D[0].giaTri,60e6);assert.strictEqual(D[0].tb,10e6);
// tỷ lệ chốt CẢ TEAM = Σ đơn ÷ Σ tương tác (4/400 = 1%, TB 2 tỷ lệ cá nhân sẽ ra 1,65%), không phải TB của 2 tỷ lệ cá nhân
assert.strictEqual(D[0].closed,4);assert.strictEqual(D[0].held,400);assert.strictEqual(D[0].rate,1);
// Phòng KD 2 = chị Tâm/online (D[1], tên "PHÒNG KD 2 online" vẫn nhận): chỉ Dung Nguyen; Huyền Nguyễn 0/0 bị bỏ khỏi biểu đồ chốt
assert.deepStrictEqual(D[1].saleRows.map(r=>r.name),['Dung Nguyen']);assert.strictEqual(D[1].rate,8);assert.strictEqual(D[1].closeRows.length,1);
assert.strictEqual(D.map(x=>x.def.label).join('|'),'Phòng KD 1|Phòng KD 2');
// Duyên 2026-12-10: KD 1 = Team Duyên (văn phòng/offline, có Thủy) · KD 2 = chị Tâm (online, có Huyền lead). Team CŨ chưa đổi tên: "Thủy" → KD 1, "Huyền" → KD 2, KHÔNG nhận chéo.
const find=vm.runInContext('_srTeamFind_',ctx), defs0=vm.runInContext('_SR_TEAMVIEW_DEFS_',ctx);
assert.strictEqual(find([{name:'Team Thủy'}],defs0[0]).name,'Team Thủy','Team Thủy cũ = KD 1');
assert.strictEqual(find([{name:'Team Huyền'}],defs0[1]).name,'Team Huyền','Team Huyền cũ = KD 2');
assert.strictEqual(find([{name:'Team Huyền'}],defs0[0]),null,'Team Huyền KHÔNG thành KD 1');
assert.strictEqual(find([{name:'Team Thủy'}],defs0[1]),null,'Team Thủy KHÔNG thành KD 2');
assert.strictEqual(find([{name:'Team Thủy'},{name:'Kinh doanh 1'}],defs0[0]).name,'Kinh doanh 1','khoa chinh KD 1 thang alt thuy');
assert.strictEqual(find([{name:'TEAM KD2'}],defs0[1]).name,'TEAM KD2');
// Team chưa cài -> team=null, báo hướng dẫn, không vẽ
const D2=vm.runInContext('_srTeamViewData_',ctx)([teams[2]],sale,close);
assert.strictEqual(D2[0].team,null);assert.strictEqual(D2[0].saleRows.length,0);
const H=vm.runInContext('_srTeamViewHtml_',ctx)({saleCloseRate:close,saleCloseRateFrom:'01/11'},sale);
assert(H.includes('Phòng KD 1')&&H.includes('Phòng KD 2')&&!/Team KD|Team Thủy|Team Huyền/.test(H)&&H.includes('Duyên · văn phòng (offline) · Lead Thủy Hà')&&H.includes('chị Tâm · sale online · PHÒNG KD 2 online · Lead Huyền Nguyễn')&&!/Trưởng phòng/.test(H)&&H.indexOf('Phòng KD 1')<H.indexOf('Phòng KD 2'));assert.strictEqual(calls.pie,3,'3 bieu do tron (chung + KD1 + KD2)');assert.strictEqual(calls.bar,3,'3 bieu do ty le chot');
assert(!/Zed/.test(H),'khong lan nguoi ngoai team');assert(H.includes('Tỷ lệ chốt TB: <b style="font-size:15px;color:#9333ea">1%'));
// Đúng tên team thật trong Quản lý Team CS (ảnh Duyên 2026-12-10): Team Thủy → Phòng KD 1 (Duyên), Team Huyền → Phòng KD 2 (Tâm) — KHÔNG cần đổi tên team
{ const real=[{id:1,name:'Team Thủy',leader:'Thuydinh1995',members:['Mai Ninh']},{id:2,name:'Team Huyền',leader:'huyenmaii1990',members:['Dung Nguyen']}];
  const R=vm.runInContext('_srTeamViewData_',ctx)(real,sale,close);
  assert.strictEqual(R[0].team.name,'Team Thủy');assert.strictEqual(R[1].team.name,'Team Huyền');
  assert.deepStrictEqual(R[0].saleRows.map(r=>r.name),['Mai Ninh']);assert.deepStrictEqual(R[1].saleRows.map(r=>r.name),['Dung Nguyen']);
  ctx.teams=real;const HR=vm.runInContext('_srTeamViewHtml_',ctx)({saleCloseRate:close,saleCloseRateFrom:'01/11'},sale);
  assert(HR.includes('Duyên · văn phòng (offline) · Team Thủy · Lead Thuydinh1995')&&HR.includes('chị Tâm · sale online · Team Huyền · Lead huyenmaii1990'),'dong phu hien ten team that + lead');
  assert(HR.indexOf('Team Thủy')<HR.indexOf('Team Huyền'),'KD 1 (Thủy) đứng trước KD 2 (Huyền)'); ctx.teams=teams; }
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
const Q=render(true);assert(/id="sr-b-teamquick" checked/.test(Q));assert.strictEqual(Q.split('class="sr-teamquick-row"').length-1,3);assert.strictEqual(calls.pie,3);assert.strictEqual(calls.bar,3);
Q.split('class="sr-teamquick-row"').slice(1).forEach(r=>assert(r.indexOf('[PIE')>=0&&r.indexOf('[PIE')<r.indexOf('[BAR')));
// nhãn mốc tỷ lệ chốt: mốc lẻ không được ra "1.5–1%"
vm.runInContext(fnSrc('_srCrLegendHtml_'),ctx);
const lg=vm.runInContext('_srCrLegendHtml_',ctx)([0,1,1.5,2,2.5].map(f=>({from:f,color:'#000'})));
assert(lg.includes('1.5–&lt;2%')&&lg.includes('1–&lt;1.5%')&&!lg.includes('1.5–1%'));
assert(vm.runInContext('_srCrLegendHtml_',ctx)([0,3,6].map(f=>({from:f,color:'#000'}))).includes('3–5%'));

// ── Thẻ "Phòng Kinh doanh" (Duyên chốt 2026-12-10: 3 thẻ xếp dọc chung → KD 1 → KD 2) ──
{ const CD=vm.runInContext('_srTeamCommonData_',ctx), VD=vm.runInContext('_srTeamViewData_',ctx);
  const tm=[{name:'Team Thủy',leader:'T',members:['An','Bình']},{name:'Team Huyền',leader:'H',members:['Bình','Cúc']}]; // Bình nằm ở CẢ 2 phòng
  const sl=[{name:'An',orders:2,giaTri:100},{name:'Bình',orders:1,giaTri:50},{name:'Cúc',orders:1,giaTri:70},{name:'Zed',orders:9,giaTri:999}];
  const cl=[{name:'An',closed:3,held:100},{name:'Bình',closed:1,held:100},{name:'Cúc',closed:2,held:50},{name:'Zed',closed:9,held:9}];
  const base=VD(tm,sl,cl), C=CD(base,{});
  assert.strictEqual(JSON.stringify(C.saleRows.map(r=>r.name)),'["An","Cúc","Bình"]','gop 2 phong, Binh o 2 phong chi 1 lan, sap giam theo doanh thu, khong lan Zed');
  assert.strictEqual(C.giaTri,220);assert.strictEqual(C.orders,4,'khong co d.orders -> cong so don tung nguoi (Binh 1 lan)');assert.strictEqual(C.tb,55);
  assert.strictEqual(C.closed,6);assert.strictEqual(C.held,250);assert.strictEqual(C.rate,2.4,'ty le chung = tong don / tong tuong tac (6/250), khong phai TB cac ty le');
  assert.strictEqual(C.def.label,'Phòng Kinh doanh');assert(C.team,'co team khi tim thay phong');
  // đơn bán chung (An + Bình cùng 1 đơn) chỉ đếm 1 khi có d.orders
  const ords=[{sh:[{name:'An'},{name:'Bình'}]},{sh:[{name:'Cúc'}]},{sh:[{name:'Zed'}]},{sh:[{name:'An'}]}];
  assert.strictEqual(CD(base,{orders:ords}).orders,3,'don ban chung dem 1 lan, don cua nguoi ngoai phong khong tinh');
  // chỉ có 1 phòng -> chung = phòng đó; không có phòng nào -> team=null, không số liệu
  const one=CD(VD([tm[0]],sl,cl),{});assert.strictEqual(JSON.stringify(one.saleRows.map(r=>r.name).sort()),'["An","Bình"]');assert.strictEqual(one.giaTri,150);
  const none=CD(VD([{name:'Khác',members:['An']}],sl,cl),{});assert.strictEqual(none.team,null);assert.strictEqual(none.saleRows.length,0);assert.strictEqual(none.rate,0);
  // thứ tự thẻ trong HTML: chung → KD 1 → KD 2
  ctx.teams=tm;const HH=vm.runInContext('_srTeamViewHtml_',ctx)({saleCloseRate:cl,saleCloseRateFrom:'01/11'},sl);
  assert(HH.indexOf('Phòng Kinh doanh')>=0&&HH.indexOf('Phòng Kinh doanh')<HH.indexOf('Phòng KD 1')&&HH.indexOf('Phòng KD 1')<HH.indexOf('Phòng KD 2'),'thu tu: chung -> KD 1 -> KD 2');
  assert(HH.includes('Tỷ lệ chốt TB: <b style="font-size:15px;color:#6d28d9">2.4%'),'o Ca phong cua the chung 2.4%');ctx.teams=teams; }
console.log('TAT CA QUA');
