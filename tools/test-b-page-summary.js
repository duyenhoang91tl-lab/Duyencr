// Báo cáo B phần 5 (Duyên 2026-12-04): bảng tóm tắt Theo Page — TLC cả Page + TLC riêng PKD, khớp _srPageTotals_.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const ctx=vm.createContext({fmt:n=>String(n),esc:s=>String(s),
  _srTotalRowHtml_:c=>'<tr class="tot">'+c.join('|')+'</tr>',
  _srKdScopeRows_:rows=>rows.filter(r=>r.kd)});
vm.runInContext(['_srPageTotals_','_srPageSummaryHtml_','_srPageDeptTotals_','_srTeamFold_','_srTeamFind_','_srTeamNameSet_','_srTeamPick_'].map(fnSrc).join('\n'),ctx);
{ const i=src.indexOf('var _SR_TEAMVIEW_DEFS_ = ['); assert(i>=0,'thieu _SR_TEAMVIEW_DEFS_'); vm.runInContext(src.slice(i,src.indexOf('];',i)+2),ctx); }
const f=vm.runInContext('_srPageSummaryHtml_',ctx);
const pg=(id,name)=>({pageId:id,pageName:name,kenhBan:'k'+id});
const scbp={pages:[pg(1,'Page A'),pg(2,'Page B'),pg(3,'Page Rong')],rows:[
 {name:'kd1',kd:true, perPage:{k1:{held:100,closed:5},k2:{held:50,closed:1}},total:{held:150,closed:6}},
 {name:'ext',kd:false,perPage:{k1:{held:300,closed:3}},total:{held:300,closed:3}}]};
let h=f(scbp,' — tính từ 01/11');
assert(h.includes('<td>Page A</td><td class="r">400</td><td class="r">8</td>'),'Page A: cong 2 nguoi 400 tuong tac / 8 don: '+h);
assert(h.includes('>2%<'),'TLC ca Page A = 8/400 = 2%');
assert(h.includes('>5%<'),'TLC PKD Page A = 5/100 = 5%');
assert(h.includes('Page B')&&!h.includes('Page Rong'),'Page khong tuong tac bi an');
assert(h.indexOf('Page A')<h.indexOf('Page B'),'sap theo tuong tac giam dan');
assert(h.includes('<tr class="tot">Tổng|450|9|<b>2%</b>|150|6|<b>4%</b>'),'dong Tong: '+h);
assert(h.includes('tính từ 01/11'));
// không phân loại ai là PKD → bỏ 3 cột PKD
const none={pages:scbp.pages,rows:scbp.rows.map(r=>Object.assign({},r,{kd:false}))};
assert(!f(none,'').includes('TLC PKD'));
// toàn bộ là PKD → cũng bỏ (PKD = cả Page, không có gì để so)
const all={pages:scbp.pages,rows:scbp.rows.map(r=>Object.assign({},r,{kd:true}))};
assert(!f(all,'').includes('TLC PKD'));
// đã gắn vào phần 5 của _srRenderB
assert(/html \+= _srPageSummaryHtml_\(scbpB_, bSaleCloseNote\)/.test(src));

// ── TLC chia theo PHÒNG KD 1 / KD 2 (Duyên 2026-12-11) ──
const rowsT=[
 {name:'Duyen',kd:true, perPage:{k1:{held:100,closed:5},k2:{held:50,closed:1}},total:{held:150,closed:6}},   // leader Phòng KD 1
 {name:'Tam',  kd:true, perPage:{k1:{held:200,closed:4}},total:{held:200,closed:4}},                         // thành viên Phòng KD 2
 {name:'ext',  kd:false,perPage:{k1:{held:300,closed:3}},total:{held:300,closed:3}}];
const scbpT={pages:scbp.pages,rows:rowsT};
const T1={name:'Phòng KD 1 · Team Thủy',leader:'Duyen',members:[]}, T2={name:'Phòng KD 2 · Team Huyền',leader:'',members:['Tam']};
ctx.teams=[T1,T2]; h=f(scbpT,'');
assert(h.includes('>TLC PKD 1<')&&h.includes('>TLC PKD 2<'),'co 2 cot TLC PKD 1 / TLC PKD 2: '+h);
assert(h.indexOf('TLC PKD 1')<h.indexOf('TLC PKD 2'),'PKD 1 dung truoc PKD 2');
assert(h.includes('<b style="color:#9333ea">5%</b><div style="font-size:10.5px;color:var(--muted)">5/100</div>'),'Page A PKD 1 = 5/100 = 5% (kem 5/100): '+h);
assert(h.includes('<b style="color:#0e7490">2%</b><div style="font-size:10.5px;color:var(--muted)">4/200</div>'),'Page A PKD 2 = 4/200 = 2%');
const rowB=h.slice(h.indexOf('<td>Page B</td>'),h.indexOf('</tr>',h.indexOf('<td>Page B</td>')));
assert(rowB.includes('2%</b><div style="font-size:10.5px;color:var(--muted)">1/50</div>')&&/<td class="r" style="color:var\(--muted\)">—<\/td>$/.test(rowB),'Page B: PKD 1 = 1/50 = 2%, PKD 2 khong co tuong tac -> "—": '+rowB);
assert(h.includes('<tr class="tot">Tổng|650|13|<b>2%</b>|350|10|<b>2.9%</b>|<b>4%</b><div style="font-size:10.5px;color:var(--muted)">6/150</div>|<b>2%</b><div style="font-size:10.5px;color:var(--muted)">4/200</div></tr>'),'dong Tong them 2 o PKD 1 (6/150=4%) va PKD 2 (4/200=2%): '+h);
assert(/PKD 1 \/ PKD 2 = thành viên/.test(h),'ghi chu giai thich cot PKD 1/2');
// nguoi NGOAI 2 phong ("ext") khong lot vao PKD 1/2
assert(!h.includes('>3/300<')&&!h.includes('/300<'),'ext (khong thuoc phong nao) khong tinh vao PKD 1/2');
// chi co Phong KD 1 -> chi 1 cot
ctx.teams=[T1]; h=f(scbpT,''); assert(h.includes('>TLC PKD 1<')&&!h.includes('TLC PKD 2'),'chi co team KD 1 -> chi 1 cot PKD 1');
// khong co team nao / chua khai bao teams -> khong them cot (nhu cu)
ctx.teams=[]; assert(!/TLC PKD [12]/.test(f(scbpT,'')),'teams rong -> khong cot PKD 1/2');
ctx.teams=[{name:'Team Khac',leader:'x',members:['y']}]; assert(!/TLC PKD [12]/.test(f(scbpT,'')),'khong co team ten KD 1/KD 2 -> khong cot');
// van hien cot PKD 1/2 du cot "PKD" chung bi an (khong phan loai Online/Van phong)
ctx.teams=[T1,T2]; const noKd={pages:scbp.pages,rows:rowsT.map(r=>Object.assign({},r,{kd:false}))}; h=f(noKd,'');
assert(h.includes('>TLC PKD 1<')&&!h.includes('Tương tác PKD<'),'cot PKD 1/2 doc lap voi cot PKD chung');
// colspan khi chua co Page nao
const empty={pages:scbp.pages,rows:[]}; assert(f(empty,'').includes('colspan="6"'),'bang rong: colspan = 4 + 2 cot phong');
// phong co thanh vien nhung chua ai co tuong tac -> o "—", Tong "—"
ctx.teams=[{name:'Phòng KD 1',leader:'Nobody',members:[]}]; h=f(scbpT,''); assert(h.includes('|—</tr>'),'phong khong co du lieu: o Tong "—": '+h);
console.log('TAT CA QUA');
