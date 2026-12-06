// Test Báo cáo D: 4 cột Nguồn / Nhu cầu / Vị trí đeo / Vật phẩm. Chạy: node tools/test-report-d-cols.js
const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
const grab=n=>{const a=src.indexOf('function '+n+'(');let d=0,i=src.indexOf('{',a);for(let k=i;k<src.length;k++){if(src[k]=='{')d++;if(src[k]=='}'&&--d==0)return src.slice(a,k+1);}};
const ctx={esc:x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;')};vm.createContext(ctx);vm.runInContext(grab('_srDLeadCellsHtml_'),ctx);
let ok=true;const t=(c,m)=>{if(!c){ok=false;console.log('FAIL',m);}};
const H=ctx._srDLeadCellsHtml_;
const h=H({source:'KH Renew',nhuCau:'Tài lộc | Bình an',viTriDeo:'Nhẫn | Lắc',vatPham:'Tỳ hưu'});
t(h==='<td>KH Renew</td><td>Tài lộc, Bình an</td><td>Nhẫn, Lắc</td><td>Tỳ hưu</td>','4 ô đúng thứ tự, nhiều lựa chọn nối dấu phẩy: '+h);
t(H({})==='<td></td><td></td><td></td><td></td>' && H(undefined)==='<td></td><td></td><td></td><td></td>','khách cũ/thiếu dữ liệu → 4 ô trống, không lỗi');
t(H({source:'<b>x'}).includes('&lt;b>x'),'thoát HTML');
// bảng: số cột tiêu đề = số ô mỗi dòng = colspan
const rd=src.slice(src.indexOf('function _srRenderD_('),src.indexOf('function _srRenderD_(')+2800);
const th=(rd.match(/<th>/g)||[]).length; // gồm cả bảng "Theo CS thêm" (2 th) + bảng chi tiết
t(/<th>Nguồn<\/th><th>Nhu cầu<\/th><th>Vị trí đeo<\/th><th>Vật phẩm quan tâm<\/th>/.test(rd),'tiêu đề có 4 cột mới');
t((rd.match(/<th>/g)||[]).length-2===9,'bảng chi tiết có 9 cột, đếm được '+((rd.match(/<th>/g)||[]).length-2));
t(rd.includes('colspan="9"')&&/dAll_\.length, 9,/.test(rd),'colspan và nút xem thêm theo 9 cột');
t(rd.includes("_srDLeadCellsHtml_(r)"),'dòng dữ liệu gọi hàm 4 ô');
console.log(ok?'OK':'FAILED');process.exit(ok?0:1);
