// Báo cáo B (Duyên 2026-12-11): bảng "Tỷ lệ chốt theo Sale — từng Page" — tiêu đề mỗi Page/Tổng có thêm dòng TLC PKD 1, PKD 2 (và vẫn có Tổng).
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const ctx=vm.createContext({esc:s=>String(s),_srKdScopeRows_:rows=>rows.filter(r=>r.kd)});
vm.runInContext(['_srPageTotals_','_srPageThHtml_','_srPageDeptTotals_','_srTeamFold_','_srTeamFind_','_srTeamNameSet_','_srTeamPick_'].map(fnSrc).join('\n'),ctx);
{ const i=src.indexOf('var _SR_TEAMVIEW_DEFS_ = ['); vm.runInContext(src.slice(i,src.indexOf('];',i)+2),ctx); }
const th=vm.runInContext('_srPageThHtml_',ctx);
const pg=(id,name)=>({pageId:id,pageName:name,kenhBan:'k'+id});
const rows=[
 {name:'Duyen',kd:true, perPage:{k1:{held:100,closed:5},k2:{held:50,closed:1}},total:{held:150,closed:6}},   // Phòng KD 1
 {name:'Tam',  kd:true, perPage:{k1:{held:200,closed:4}},total:{held:200,closed:4}},                         // Phòng KD 2
 {name:'ext',  kd:false,perPage:{k1:{held:300,closed:3}},total:{held:300,closed:3}}];
const scbp={pages:[pg(1,'Page A'),pg(2,'Page B')],rows};
ctx.teams=[{name:'Phòng KD 1 · Team Thủy',leader:'Duyen',members:[]},{name:'Phòng KD 2 · Team Huyền',leader:'',members:['Tam']}];
// B (withDept=true): có dòng PKD 1 / PKD 2 / Tổng; Page A: PKD1 5/100=5%, PKD2 4/200=2%, Tổng 12/600=2%
let h=th(scbp,true);
assert(h.includes('PKD 1 </span>5%')&&h.includes('(5/100)'),'Page A: PKD 1 = 5/100 = 5%: '+h);
assert(h.includes('PKD 2 </span>2%')&&h.includes('(4/200)'),'Page A: PKD 2 = 4/200 = 2%: '+h);
assert(h.includes('Tổng </span>2%')&&h.includes('(12/600)'),'Page A: Tổng = 12/600 = 2%: '+h);
assert(h.includes('PKD chung'),'dòng PKD gộp đổi nhãn "PKD chung" để khỏi lẫn với PKD 1/2');
// Page B chỉ PKD 1 có tương tác (1/50=2%), PKD 2 không có → "—"
assert(/Page B[\s\S]*?PKD 2 <\/span>—|Page B[\s\S]*?PKD 2 —/.test(h),'Page B: PKD 2 không có tương tác → —');
// cột Tổng cá nhân: PKD 1 6/150=4%, PKD 2 4/200=2%
const tail=h.slice(h.indexOf('Tổng cá nhân'));
assert(tail.includes('PKD 1 </span>4%')&&tail.includes('(6/150)')&&tail.includes('PKD 2 </span>2%'),'Tổng cá nhân: PKD1 6/150=4%, PKD2 4/200=2%: '+tail);
// Báo cáo A (không truyền withDept) GIỮ NGUYÊN: không có PKD 1/PKD 2
h=th(scbp);
assert(!h.includes('PKD 1')&&!h.includes('PKD 2'),'Báo cáo A không thêm dòng PKD 1/2');
// chưa có team → B không thêm gì (như cũ)
ctx.teams=[]; h=th(scbp,true);
assert(!h.includes('PKD 1')&&!h.includes('PKD 2')&&!h.includes('PKD chung'.replace('chung','x')),'chưa có team KD → không thêm dòng');
// chỉ Báo cáo B truyền withDept=true
assert(/_srPageThHtml_\(scbpB_, true\)/.test(src)&&/_srPageThHtml_\(scbp\)/.test(src),'B truyền withDept, A không');
console.log('ALL PASS');
