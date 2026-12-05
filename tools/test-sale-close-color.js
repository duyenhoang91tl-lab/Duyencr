// Test tô màu tỷ lệ chốt theo Sale so với trung bình. Chạy: node tools/test-sale-close-color.js
const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
const grab=n=>{const a=src.indexOf('function '+n+'(');let d=0,i=src.indexOf('{',a);for(let k=i;k<src.length;k++){if(src[k]=='{')d++;if(src[k]=='}'&&--d==0)return src.slice(a,k+1);}};
const ctx={esc:x=>x};vm.createContext(ctx);
vm.runInContext(['_srRateColor_','_srRateLegendHtml_','_srSaleCloseRowHtml_'].map(grab).join('\n'),ctx);
let ok=true;const t=(c,m)=>{if(!c){ok=false;console.log('FAIL',m);}};
const RED='#dc2626',ORG='#ea580c',YEL='#ca8a04',GRN='#15803d',C=ctx._srRateColor_;
// TB = 2%
t(C(1.1,2)===RED,'1.1 (55%) đỏ'); t(C(1.19,2)===RED,'dưới 60% sát mốc đỏ');
t(C(1.2,2)===ORG,'đúng 60% -> cam'); t(C(1.6,2)===ORG,'80% cam'); t(C(1.69,2)===ORG,'84.5% cam');
t(C(1.7,2)===YEL,'đúng 85% -> vàng'); t(C(2,2)===YEL,'đúng 100% -> vàng (chưa "trên 100%")');
t(C(2.01,2)===GRN,'trên 100% xanh'); t(C(4.5,2)===GRN,'225% xanh'); t(C(0,2)===RED,'0% đỏ');
t(C(5,0)==='' && C(5,NaN)==='' && C('x',2)==='','avg 0/NaN/rate rác -> không tô');
// Ví dụ thật từ ảnh: Page "HIỀN PHẠM TOURMALINE" TB 0.8%, ngocNM 4.5% -> xanh; anhtrinh1995 0.5% (62.5%) -> cam; Thuydinh1995 0.4% (50%) -> đỏ
t(C(4.5,0.8)===GRN,'ngocNM xanh'); t(C(0.5,0.8)===ORG,'anhtrinh1995 cam'); t(C(0.4,0.8)===RED,'Thuydinh1995 đỏ'); t(C(0.7,0.8)===YEL,'0.7/0.8 = 87.5% vàng');
// Dòng HTML
const scbp={pages:[{kenhBan:'P1'},{kenhBan:'P2'}]};
const T={pages:[{rate:0.8},{rate:1.6}],all:{rate:1.1}};
const row={name:'ngocNM',perPage:{P1:{rate:4.5,closed:4,held:89}},total:{rate:2.1,closed:8,held:377}};
const h=ctx._srSaleCloseRowHtml_(row,scbp,T);
t(h.includes('<span style="color:'+GRN+'">4.5%</span>'),'ô P1 xanh: '+h);
t(h.includes('<td style="text-align:right;color:var(--muted)">—</td>'),'ô trống giữ —');
t(h.includes('<span style="color:'+GRN+'"><b>2.1%</b></span>'),'Tổng cá nhân 2.1 vs 1.1 -> xanh đậm');
t(h.includes('(4/89)')&&h.includes('(8/377)'),'giữ số chốt/tương tác');
// Không còn 2 bản code lặp trong 2 báo cáo
const n=(src.match(/html \+= _srSaleCloseRowHtml_\(r, /g)||[]).length; t(n===2,'cả A và B đều gọi hàm chung, thấy '+n);
t((src.match(/html \+= _srRateLegendHtml_\(\)/g)||[]).length===2,'chú thích màu ở cả 2 bảng');
console.log(ok?'OK':'FAILED');process.exit(ok?0:1);
