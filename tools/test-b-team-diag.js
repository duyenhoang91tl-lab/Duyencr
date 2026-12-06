// Test dòng chẩn đoán lệch thẻ ↔ bảng Team (Báo cáo B). Chạy: node tools/test-b-team-diag.js
const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
const grab=n=>{const a=src.indexOf('function '+n+'(');let d=0,i=src.indexOf('{',a);for(let k=i;k<src.length;k++){if(src[k]=='{')d++;if(src[k]=='}'&&--d==0)return src.slice(a,k+1);}};
const ctx={esc:x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;'),_srMoney:n=>Math.round(n).toLocaleString('en')+'đ'};vm.createContext(ctx);vm.runInContext(grab('_srBTeamDiagHtml_'),ctx);
let ok=true;const t=(c,m)=>{if(!c){ok=false;console.log('FAIL',m);}};
const D=ctx._srBTeamDiagHtml_;
t(D({kpiGiaTri:1000000,teamSum:1000000})==='','bằng nhau → không hiện');
t(D({kpiGiaTri:100000000,teamSum:100900000})==='','lệch 0.9% → không hiện');
t(D({kpiGiaTri:500,teamSum:1200})==='','lệch ≤ 1.000đ → không hiện');
t(D({})==='' && D({kpiGiaTri:'x',teamSum:null})==='','dữ liệu thiếu/rác → không hiện, không lỗi');
const h=D({kpiGiaTri:4638106267,teamSum:10201855014,pos:4638106267,sumBySale:4600000000,sumByTeam:4500000000,storeSale:0,storeTeam:5560000000,chiaQuay:true,storeOk:true,hasStore:true,selCount:0,byCreator:false,kpiOrders:2046,teamOrders:2192});
t(h.includes('4,638,106,267đ')&&h.includes('10,201,855,014đ')&&h.includes('5,563,748,747đ'),'ví dụ thật của Duyên: hiện thẻ, tổng Team, chênh 5.563.748.747đ');
t(h.includes('2046 / 2192')&&h.includes('bật · được · có')&&h.includes('0 · không'),'hiện số đơn + cờ chia quầy + bộ lọc');
t(D({kpiGiaTri:10201855014,teamSum:4638106267}).includes('-5,563,748,747đ'),'chiều ngược lại cũng báo');
t(/_srBTeamDiagHtml_\(\{/.test(src)&&/catch \(eDg\) \{\}/.test(src),'đã gắn vào render B, bọc try/catch');
console.log(ok?'OK':'FAILED');process.exit(ok?0:1);
