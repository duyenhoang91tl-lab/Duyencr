// Báo cáo B chia 6 phần (Duyên 2026-12-04): thứ tự tiêu đề + dải KPI Phòng KD (đếm đơn KHÔNG trùng).
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
// 1) Thứ tự tiêu đề trong _srRenderB: 1<2<3<4<5<6<7, và mỗi phần có mặt đúng 1 lần
const body=fnSrc('_srRenderB');
const pos=['1','2','3\\.1','3\\.2','4','5','6','7'].map(n=>   /* 14/12: mục 3 tách 3.1 (team Duyên, Tâm) + 3.2 (đã loại nguồn thi đua) */{const re=new RegExp("_srSecBanner_\\('"+n+"'","g");const m=body.match(re);assert(m&&m.length===1,'banner '+n+' phai co dung 1 lan');return body.search(re);});
for(let i=1;i<pos.length;i++)assert(pos[i]>pos[i-1],'sai thu tu phan '+(i+1));
// các khối nằm ĐÚNG phần: MKT sau banner 4 & trước banner 5; Page (từng Page) sau 5 & trước 6; Nguồn đơn sau 6 & trước 7
const at=s=>{const i=body.indexOf(s);assert(i>=0,'thieu '+s);return i;};
assert(at("_SR_COLTH_ROWSFN_['bMkt']")>pos[4]&&at("_SR_COLTH_ROWSFN_['bMkt']")<pos[5],'MKT phai o phan 4');
assert(at('saleCloseByPage.pages')>pos[5]&&at('saleCloseByPage.pages')<pos[6],'Page phai o phan 5');
assert(at("_SR_COLTH_ROWSFN_['bNguon']")>pos[6]&&at("_SR_COLTH_ROWSFN_['bNguon']")<pos[7],'Nguon phai o phan 6');
assert(at("_SR_COLTH_ROWSFN_['bTeam']")<pos[1],'Theo Team Sale (cong ty) phai o phan 1');
assert(at('_srTeamViewHtml_')>pos[2]&&at('_srTeamViewHtml_')<pos[3],'team nho phai o phan 3.1');
assert(at('_bs32SectionHtml_(')>pos[3]&&at('_bs32SectionHtml_(')<pos[4],'muc 3.2 (loai nguon thi dua) phai nam giua banner 3.2 va 4');
assert(/_srCloseRateKpiCard_\(dAll_\)/.test(body)&&/_srKdKpiHtml_\(d, dKd_/.test(body),'cty dung dAll_ (toan cong ty, khong bi loc Sale), PKD dung dKd_');
assert(/var dAll_ = allMode_ \? _srState\.dataBAll : d;/.test(body)&&/fmt\(dAll_\.totalOrders\)/.test(body)&&/kpiAll_\.giaTri/.test(body),'the KPI muc 1 lay tu dAll_/kpiAll_');
// 2) _srKdKpiHtml_
const ctx=vm.createContext({fmt:n=>String(n),_srMoney:n=>n+'d',_srCloseRateKpiCard_:()=>'[CLOSE]',
  _srOrderShares_:(o)=>o.sh.map(n=>({name:n}))});
vm.runInContext(fnSrc('_srKdKpiHtml_'),ctx);const f=vm.runInContext('_srKdKpiHtml_',ctx);
const rows=[{name:'A',giaTri:600,cod:100,orders:2},{name:'B',giaTri:400,cod:50,orders:2}];
const orders=[{sh:['A','B']},{sh:['A']},{sh:['B']},{sh:['Z']}];   // đơn 1 bán chung A+B; đơn Z ngoài phòng KD
let h=f({orders},{},rows);
assert(h.includes('>3<'),'3 don khong trung (khong phai 4 = 2+2, khong phai 4 don cty): '+h);
assert(h.includes('1000d')&&h.includes('150d')&&h.includes('333d')&&h.includes('[CLOSE]'));
h=f({},{},rows);assert(h.includes('>4<'),'khong co d.orders -> cong so don tung sale');
assert(f({orders},{},[]).includes('Chưa có ai'),'rong -> huong dan');
console.log('TAT CA QUA');

// Duyên 2026-12-09 (lần 2): mục 2 = Phòng Kinh doanh (Duyên + Tâm); mục 3 = Phòng KD 1 · Phòng KD 2 (không còn "Team KD"); KPI mục 2 ghi "Phòng Kinh doanh".
{
  const b2 = (body.match(/_srSecBanner_\('2','([^']*)'(?:,'([^']*)')?/) || []).slice(1).join(' '), b3 = (body.match(/_srSecBanner_\('3\.1','([^']*)'(?:,'([^']*)')?/) || []).slice(1).join(' ');
  assert(/Phòng Kinh doanh/.test(b2), 'mục 2 phải là Phòng Kinh doanh: ' + b2);
  assert(/Phòng KD 1/.test(b3) && /Phòng KD 2/.test(b3) && !/Team KD/.test(b3), 'mục 3.1 phải là Phòng KD 1 · Phòng KD 2: ' + b3);
  assert(/Phòng KD 1 = Duyên \(Team Thủy/.test(b3) && /Phòng KD 2 = chị Tâm \(Team Huyền/.test(b3), 'mục 3 ghi rõ KD 1 = Duyên (Team Thủy), KD 2 = chị Tâm (Team Huyền): ' + b3);
  const all = require('fs').readFileSync(require('path').join(__dirname, '..', 'js', '11-fn-srload.js'), 'utf8');
  assert(all.indexOf('<b>Số đơn Phòng Kinh doanh</b>') > -1 && all.indexOf('<b>Doanh thu Phòng Kinh doanh</b>') > -1, 'thẻ KPI mục 2 ghi "Phòng Kinh doanh"');
  assert(!/(label|_srSecBanner_\([^)]*)['"]?[:,]\s*['"][^'"]*Team KD/.test(all) && !/label: 'Team KD/.test(all), 'không còn nhãn "Team KD" trên báo cáo B');
  console.log('ok   mục 2 = Phòng Kinh doanh, mục 3 = Phòng KD 1 · Phòng KD 2');
}
