// Báo cáo B phần 5 (Duyên 2026-12-04): bảng tóm tắt Theo Page — TLC cả Page + TLC riêng PKD, khớp _srPageTotals_.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const ctx=vm.createContext({fmt:n=>String(n),esc:s=>String(s),
  _srTotalRowHtml_:c=>'<tr class="tot">'+c.join('|')+'</tr>',
  _srKdScopeRows_:rows=>rows.filter(r=>r.kd)});
vm.runInContext(['_srPageTotals_','_srPageSummaryHtml_'].map(fnSrc).join('\n'),ctx);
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
console.log('TAT CA QUA');
