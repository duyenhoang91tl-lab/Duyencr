// Báo cáo A chia 6 phần như Báo cáo B (Duyên 2026-12-11: "chỉnh báo cáo A cũng xem được như báo cáo B"):
// 1 Cả công ty (KPI + Theo Team Sale) · 2 Phòng KD (Theo Sale + Tỷ lệ chốt) · 3 KD 1 / KD 2 · 4 MKT · 5 Page của MKT · 6 Kênh bán.
// Chạy: node tools/test-a-six-sections.js
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
let bad=0;const ok=(c,m)=>{if(!c){bad++;console.log('FAIL',m);}else console.log('ok  ',m);};
// ── 1) Thứ tự & vị trí khối trong _srRenderA ──
const body=fnSrc('_srRenderA');
const pos=[1,2,3,4,5,6].map(n=>{const m=body.match(new RegExp("_srSecBanner_\\('"+n+"'","g"));ok(m&&m.length===1,'banner '+n+' có đúng 1 lần');return body.search(new RegExp("_srSecBanner_\\('"+n+"'"));});
ok(pos.every((p,i)=>i===0||p>pos[i-1]),'banner 1<2<3<4<5<6 đúng thứ tự');
ok(!/_srSecBanner_\('7'/.test(body),'A không có phần 7 (báo cáo sản phẩm chỉ ở B)');
const at=s=>{const i=body.indexOf(s);assert(i>=0,'thieu '+s);return i;};
ok(at("_SR_COLTH_ROWSFN_['aTeam']")>pos[0]&&at("_SR_COLTH_ROWSFN_['aTeam']")<pos[1],'Theo Team Sale nằm phần 1');
ok(at("_SR_COLTH_ROWSFN_['aSale']")>pos[1]&&at("_SR_COLTH_ROWSFN_['aSale']")<pos[2],'Theo Sale bán + Tỷ lệ chốt nằm phần 2');
ok(at('_srTeamViewHtml_(')>pos[2]&&at('_srTeamViewHtml_(')<pos[3],'xem theo phòng KD 1 / KD 2 nằm phần 3');
ok(at("_SR_COLTH_ROWSFN_['aMkt']")>pos[3]&&at("_SR_COLTH_ROWSFN_['aMkt']")<pos[4],'Theo MKT nằm phần 4');
ok(at('d.saleCloseByPage.pages')>pos[4]&&at('var scbp = d.saleCloseByPage')<pos[5],'Tỷ lệ chốt từng Page nằm phần 5');
ok(at("_SR_COLTH_ROWSFN_['aKenh']")>pos[5],'Theo Kênh bán nằm phần 6');
// Quyền: Team/MKT/Kênh vẫn chỉ admin; banner 4 và 6 nằm TRONG nhánh admin (không hiện banner trống cho sale thường)
const isAdm=[...body.matchAll(/if \(_srIsAdmin\(\)\)\{/g)].map(m=>m.index);
const inAdmin=p=>isAdm.some(a=>a<p&&body.indexOf('\n  }\n',a)>p);
ok(inAdmin(at("_SR_COLTH_ROWSFN_['aTeam']")),'Team Sale vẫn chỉ admin');
ok(inAdmin(pos[3])&&inAdmin(pos[5]),'banner MKT (4) và Kênh (6) chỉ hiện cho admin');
ok(!inAdmin(pos[1])&&!inAdmin(pos[2])&&!inAdmin(pos[4]),'phần 2, 3, 5 hiện cho mọi người như trước');
// Số liệu mục 2 giữ nguyên phạm vi cũ của A (không đổi con số): vẫn _srKdScopeRows_/dKd_ theo phân loại Sale
ok(/_srKdScopeRows_\(_srKeepSelectedSales_\(d\.bySale/.test(body)&&/var dKd_ = _srKdScopeData_\(d\);/.test(body),'mục 2 của A giữ phạm vi cũ (không đổi số liệu A)');
// ── 2) Phần 3 chạy với dữ liệu DẠNG A: d.orders của A không có saleShares → phải bỏ orders, số đơn = cộng từng người ──
ok(/_srTeamViewHtml_\(Object\.assign\(\{\}, d, \{ orders: null \}\)/.test(body),'phần 3 truyền d bỏ orders');
const defs=src.slice(src.indexOf('var _SR_TEAMVIEW_DEFS_'),src.indexOf('function _srTeamFold_'))+src.slice(src.indexOf('var _SR_TEAMVIEW_COMMON_'),src.indexOf('function _srTeamCommonData_'));
const names=['_srTeamFold_','_srDefSub_','_srDefHead_','_srTeamFind_','_srTeamNameSet_','_srTeamPick_','_srRealClosed_','_srTeamViewData_','_srTeamCommonData_','_srTeamViewHtml_','_srDistinctOrdersOf_'];   // _srDistinctOrdersOf_: _srTeamViewData_ gọi để đếm số đơn thực (commit b69777d1)
const ctx=vm.createContext({_srState:{},fmt:n=>String(n),esc:s=>String(s),_srMoney:n=>n+'d',_srChartSvg:()=>'[PIE]',_srTeamLegendHtml_:()=>'',_srCloseRateBarHtml_:()=>'[BAR]',
  _srOrderShares_:o=>o.sh||[],_personAliases:()=>[]});   // _srOrderShares_ giả lập đúng thực tế: đơn dạng A (saleBan/bs) không có sh → []
vm.runInContext(defs+names.map(fnSrc).join('\n'),ctx);
ctx.teams=[{id:1,name:'Phòng KD 1',leader:'Thủy Hà',members:['Mai Ninh']},{id:2,name:'Phòng KD 2',leader:'Huyền',members:['Dung Nguyen']}];
const dA={saleCloseRateFrom:'2026-12-01',saleCloseRate:[{name:'Mai Ninh',closed:3,held:100,closeRate:3}],
  orders:[{saleBan:'Mai Ninh',giaTriDon:10e6,bs:[]},{saleBan:'Dung Nguyen',giaTriDon:5e6,bs:[]}]};
const sale=[{name:'Mai Ninh',orders:3,giaTri:20e6},{name:'Thủy Hà',orders:2,giaTri:30e6},{name:'Dung Nguyen',orders:4,giaTri:40e6},{name:'Zed',orders:9,giaTri:99e6}];
const f=vm.runInContext('_srTeamViewHtml_',ctx);
const hWith=f(dA,sale), hNull=f(Object.assign({},dA,{orders:null}),sale);
const cnt=(hNull.match(/Số đơn: <b[^>]*>(\d+)/g)||[]).map(x=>x.replace(/\D+/g,''));
ok(cnt.join(',')==='9,5,4','bỏ orders: Phòng KD chung = 9 đơn (KD 1: 5 + KD 2: 4), kết quả: '+cnt.join(','));
ok(!/Zed/.test(hNull)&&!/99000000d/.test(hNull),'người ngoài 2 team (Zed) không lọt vào phần 3');
ok(/Số đơn: <b[^>]*>0<\/b>/.test(hWith),'(chứng minh) nếu truyền nguyên d có orders dạng A thì số đơn chung rơi về 0 → vì thế phải bỏ orders');
console.log(bad?'\nFAILED '+bad:'\nALL A-SIX-SECTIONS TESTS PASSED');process.exit(bad?1:0);
