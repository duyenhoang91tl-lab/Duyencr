// Báo cáo B phần 6 (Duyên 2026-12-04): Nguồn đơn tách 3 lớp — cả công ty / Phòng KD / từng team nhỏ.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
function fnSrc(n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0;for(let k=src.indexOf('{',i);k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const defs=src.slice(src.indexOf('var _SR_TEAMVIEW_DEFS_ ='),src.indexOf('];',src.indexOf('var _SR_TEAMVIEW_DEFS_ ='))+2);
const ctx=vm.createContext({fmt:n=>String(n),esc:s=>String(s),_srMoney:n=>n+'d',_srTotalRowHtml_:c=>'<tr class="tot">'+c.join('|')+'</tr>',
  _srOrderShares_:o=>o.sh});   // rút gọn: mỗi đơn đã có sẵn phần chia {name,giaTri,cod}
vm.runInContext(defs+'\n'+['_srTeamFold_','_srDefSub_','_srDefHead_','_srTeamFind_','_srTeamNameSet_','_srNguonByScope_','_srNguonScopeTableHtml_','_srNguonLayersHtml_'].map(fnSrc).join('\n'),ctx);
const eq=(a,b,m)=>assert.strictEqual(JSON.stringify(a),JSON.stringify(b),m);   // JSON: mảng tạo trong vm khác prototype nên deepStrictEqual báo sai
const by=vm.runInContext('_srNguonByScope_',ctx), layers=vm.runInContext('_srNguonLayersHtml_',ctx);
const sh=(n,g,c)=>({name:n,giaTri:g,cod:c||0});
const orders=[
 {nguonDon:'FB',sh:[sh('A',300,30),sh('Z',100,10)]},          // bán chung A (trong nhóm) + Z (ngoài)
 {nguonDon:'FB',sh:[sh('A',100),sh('B',200)]},                // bán chung 2 người CÙNG nhóm → vẫn là 1 đơn
 {nguonDon:'Web',sh:[sh('Z',999)]},                            // ngoài nhóm → không tính
 {nguonDon:'Web',sh:[sh('B',500)]},
 {sh:[sh('B',50)]}                                             // không có nguồn
];
const kd={a:1,b:1};
let r=by(orders,kd);
eq(r.map(x=>[x.name,x.orders,x.giaTri]),[['FB',2,600],['Web',1,500],['(chưa có nguồn)',1,50]],'KD: dem don 1 lan, chi phan nguoi trong nhom, sap giam dan');
assert.strictEqual(r[0].cod,30,'COD chi phan cua nguoi trong nhom');
assert.strictEqual(r[0].trungBinhDon,300);
r=by(orders,{a:1});eq(r.map(x=>[x.name,x.orders,x.giaTri]),[['FB',2,400]],'team chi A');
eq(by(orders,{}),[],'nhom rong');
eq(by(null,kd),[],'khong co don');
// tên có dấu / hoa thường khác nhau vẫn khớp (fold)
assert.strictEqual(by([{nguonDon:'X',sh:[sh('Nguyễn  Thủy',10)]}],{'nguyen thuy':1}).length,1,'khop ten khong dau');
// 3 lớp HTML
const teams=[{name:'Team KD 2',leader:'A',members:[]}];
let h=layers({orders},[{name:'A'},{name:'B'}],teams);
assert(h.includes('Nguồn đơn — Phòng Kinh doanh')&&h.includes('Nguồn đơn — Phòng KD 1 · Phòng KD 2')&&h.includes('Phòng Kinh doanh chung (Duyên + Tâm)'));
assert(h.includes('<tr class="tot">Tổng (3 nguồn)|4|<b>1150d</b>'),'dong tong KD: '+h);
assert(h.includes('Chưa có team “Phòng KD 1”'),'team thieu → huong dan');
assert(h.includes('Phòng KD 2')&&h.includes('Duyên · văn phòng (offline) · Team KD 2 · Lead A')||h.includes('Lead A')&&h.includes('400d'));
assert(layers({orders:[]},[],teams).includes('Chưa có dữ liệu đơn'));
assert(layers({orders},[],teams).includes('Chưa có ai thuộc Phòng Kinh doanh'));
// đã gắn đúng chỗ trong _srRenderB: sau banner 6, trước banner 7; lớp 1 vẫn là d.byNguon
const body=fnSrc('_srRenderB'),p6=body.indexOf("_srSecBanner_('6'"),p7=body.indexOf("_srSecBanner_('7'"),pl=body.indexOf('_srNguonLayersHtml_(d, kdRows_, teams)');
assert(p6>0&&pl>p6&&pl<p7,'lop 2+3 phai nam trong phan 6');
assert(/Nguồn đơn — cả công ty/.test(body)&&/d\.byNguon/.test(body));
console.log('TAT CA QUA');
