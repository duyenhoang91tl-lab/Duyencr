// Test dòng chẩn đoán lệch thẻ ↔ bảng Team (Báo cáo B). Chạy: node tools/test-b-team-diag.js
const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
const grab=n=>{const a=src.indexOf('function '+n+'(');let d=0,i=src.indexOf('{',a);for(let k=i;k<src.length;k++){if(src[k]=='{')d++;if(src[k]=='}'&&--d==0)return src.slice(a,k+1);}};
const ctx={esc:x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;'),_srMoney:n=>Math.round(n).toLocaleString('en')+'đ'};vm.createContext(ctx);let ls={};ctx.localStorage={getItem:k=>(k in ls?ls[k]:null),setItem:(k,v)=>{ls[k]=String(v);},removeItem:k=>{delete ls[k];}};ctx.toast=m=>{ctx.lastToast=m;};vm.runInContext(['_srDiagOn_','srDiagToggle','_srBTeamDiagHtml_'].map(grab).join('\n'),ctx);
ctx.localStorage.setItem('srDiag','1');   // các ca cũ kiểm tra NỘI DUNG khi đã bật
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

// ── Duyên 2026-12-11: MẶC ĐỊNH ẨN + công tắc + dòng đối chiếu Quầy 70% ──
const real={kpiGiaTri:10294973714,teamSum:10121481514,pos:10237072514,sumBySale:6326545814,sumByTeam:10063580314,storeSale:57901200,storeTeam:57901200,chiaQuay:true,storeOk:true,hasStore:true,selCount:0,byCreator:false,kpiOrders:2024,teamOrders:2189};
ctx.localStorage.removeItem('srDiag');
t(D(real)==='','MẶC ĐỊNH (chưa bật công tắc) → ẨN, kể cả khi đang lệch -173.492.200đ');
t(D({})==='' ,'ẩn + dữ liệu rỗng không lỗi');
t(ctx.srDiagToggle()===true&&ctx.localStorage.getItem('srDiag')==='1'&&/BẬT/.test(ctx.lastToast),'srDiagToggle() bật: lưu srDiag=1 + báo');
let h2=D(real);
t(h2.includes('-173,492,200đ')&&h2.includes('10,294,973,714đ'),'bật → hiện lại số của Duyên (Thẻ 10,29 tỷ, chênh -173.492.200đ)');
t(!h2.includes('Phần Quầy 70%'),'chưa có quayRest (GAS cũ) → không hiện dòng đối chiếu, không lỗi');
const withQ=Object.assign({},real,{quayRest:173492200,quayCount:41});
let h3=D(withQ);
t(h3.includes('Phần Quầy 70% không thuộc sale (số đơn): <b>173,492,200đ (41)</b>')&&h3.includes('Chênh còn lại chưa giải thích được: <b>0đ</b>'),'quầy 70% = đúng bằng chênh → còn lại 0đ: '+h3.slice(-400));
const h4=D(Object.assign({},real,{quayRest:100000000,quayCount:3}));
t(h4.includes('Chênh còn lại chưa giải thích được: <b>73,492,200đ</b>'),'quầy chỉ giải thích 100tr → còn lại 73.492.200đ');
t(ctx.srDiagToggle()===false&&ctx.localStorage.getItem('srDiag')===null&&D(real)==='','srDiagToggle() lần 2 tắt: xoá khoá, lại ẩn');
t(/quayRest: dAll_\.quayRest \? dAll_\.quayRest\.total : null/.test(src)&&/function _srDiagOn_/.test(src),'client truyền quayRest từ backend vào chẩn đoán');
const gasSrc=fs.readFileSync(__dirname+'/../gas_v13.js','utf8');
t(/quayRest: \{ total: Math\.round\(quayRest\.total\), count: quayRest\.count \}/.test(gasSrc)&&/quayRest\.total \+= \(Number\(m\.giaTriSauGiam\) \|\| 0\) \* \(1 - m\.saleRatio\)/.test(gasSrc),'GAS B trả quayRest = Σ giá trị × (1 − saleRatio) của đơn Quầy 30/70');
console.log(ok?'OK':'FAILED');process.exit(ok?0:1);
