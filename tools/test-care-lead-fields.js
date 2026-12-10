// Test GAS addCareLead_/readCareLeads_ với 4 cột mới (source, nhuCau, viTriDeo, vatPham). Chạy: node tools/test-care-lead-fields.js
const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(__dirname+'/../gas_v13.js','utf8');
const grab=n=>{const a=src.indexOf('function '+n+'(');let d=0,i=src.indexOf('{',a);for(let k=i;k<src.length;k++){if(src[k]=='{')d++;if(src[k]=='}'&&--d==0)return src.slice(a,k+1);}};
const hdr=/var CARE_LEAD_HEADERS = (\[[^\]]*\])/.exec(src)[1];
let ok=true;const t=(c,m)=>{if(!c){ok=false;console.log('FAIL',m);}};
function mk(rows){ // rows[0]=header
  const sheet={rows,getLastRow:()=>rows.length,
    getRange:(r,c,nr,nc)=>({getValues:()=>{const out=[];for(let i=0;i<(nr||1);i++){const row=rows[r-1+i]||[];const o=[];for(let j=0;j<(nc||1);j++)o.push(row[c-1+j]===undefined?'':row[c-1+j]);out.push(o);}return out;},
      getValue:()=>{const row=rows[r-1]||[];return row[c-1]===undefined?'':row[c-1];},
      setValues:v=>{rows[r-1]=v[0].slice();}}),
    appendRow:v=>rows.push(v.slice())};
  const ctx={SH_CARE_LEAD:'x',getSheet_:()=>sheet,getCrmSS_:()=>({getSheetByName:()=>sheet}),normPhone_:p=>String(p).replace(/\D/g,''),jsonOut_:o=>o,
    CacheService:{getScriptCache:()=>({remove(){}})},Date,String,Number,Array};
  vm.createContext(ctx);
  vm.runInContext('var CARE_LEAD_HEADERS = '+hdr+';\n'+grab('readCareLeads_')+'\n'+grab('addCareLead_'),ctx);
  return ctx;
}
const H=['phone','name','note','cs','createdAt','page'];   // sheet CŨ chỉ 6 cột
let rows=[H.slice()];let c=mk(rows);
t(JSON.parse(JSON.stringify(c.CARE_LEAD_HEADERS))+''==='phone,name,note,cs,createdAt,page,source,nhuCau,viTriDeo,vatPham','header có 4 cột mới');
let r=c.addCareLead_({phone:'0912345678',name:'A',note:'n',cs:'cs1',page:'P1',source:'Data mới',nhuCau:'Tài lộc | Bình an',viTriDeo:'Nhẫn | Lắc',vatPham:'Tỳ hưu'});
t(r.ok&&rows.length===2&&rows[1].length===10,'tạo mới ghi đủ 10 cột');
let L=c.readCareLeads_()[0];
t(L.source==='Data mới'&&L.nhuCau==='Tài lộc | Bình an'&&L.viTriDeo==='Nhẫn | Lắc'&&L.vatPham==='Tỳ hưu'&&L.page==='P1','đọc lại đủ 4 trường + page');
// Client CŨ (Zalo AI) lưu lại KHÔNG gửi trường mới → giữ nguyên
c.addCareLead_({phone:'0912345678',name:'A2',note:'n2',cs:'cs1'});
L=c.readCareLeads_()[0];
t(L.name==='A2'&&L.page==='P1'&&L.source==='Data mới'&&L.nhuCau==='Tài lộc | Bình an'&&L.viTriDeo==='Nhẫn | Lắc'&&L.vatPham==='Tỳ hưu','client cũ không xoá nhu cầu/vị trí đeo/vật phẩm');
// Gửi chuỗi rỗng = chủ động xoá
c.addCareLead_({phone:'0912345678',name:'A2',note:'n2',cs:'cs1',nhuCau:'',vatPham:'Hồ ly'});
L=c.readCareLeads_()[0];
t(L.nhuCau===''&&L.vatPham==='Hồ ly'&&L.viTriDeo==='Nhẫn | Lắc'&&L.source==='Data mới','gửi rỗng thì xoá đúng trường đó, trường khác giữ');
// Sheet cũ 6 cột có dòng sẵn → đọc không lỗi, trường mới rỗng
let rows2=[H.slice(),['0987654321','B','nb','cs2','2026-01-01','P2']];let c2=mk(rows2);
L=c2.readCareLeads_()[0]; t(L.name==='B'&&L.source===''&&L.nhuCau===''&&L.page==='P2','dòng cũ 6 cột đọc được');
c2.addCareLead_({phone:'0987654321',name:'B',note:'nb',cs:'cs2',source:'KH Renew'});
t(rows2[1].length===10&&rows2[1][6]==='KH Renew'&&rows2[1][5]==='P2','cập nhật dòng cũ → nâng lên 10 cột, giữ page');
t(c.addCareLead_({name:'x'}).ok===false,'thiếu SĐT báo lỗi');

// ---- Xuất sheet Báo cáo D: careLeadSheetRow_ cùng thứ tự cột với web ----
{
  const ctx2={};vm.createContext(ctx2);vm.runInContext(grab('careLeadSheetRow_'),ctx2);
  const R=ctx2.careLeadSheetRow_;
  const row=R({phone:'0912',name:'A',note:JSON.stringify([{text:'ghi chú mới'},{text:'cũ'}]),cs:'cs1',createdAt:'2026-12-06T01:00',source:'KH Renew',nhuCau:'Tài lộc | Bình an',viTriDeo:'Nhẫn | Lắc',vatPham:'Tỳ hưu'});
  t(JSON.stringify(row)===JSON.stringify(['0912','A','ghi chú mới','KH Renew','Tài lộc, Bình an','Nhẫn, Lắc','Tỳ hưu','cs1','2026-12-06T01:00']),'sheet D: đúng 9 cột, thứ tự như web: '+JSON.stringify(row));
  const old=R({phone:'09',name:'B',note:'ghi chú thường',cs:'c',createdAt:'x'});
  t(old.length===9&&old[2]==='ghi chú thường'&&old[3]===''&&old[4]===''&&old[5]===''&&old[6]==='','dòng cũ chưa có 4 trường → ô trống');
  t(/rows\.push\(\['SĐT', 'Tên khách', 'Ghi chú mới nhất', 'Nguồn', 'Nhu cầu', 'Vị trí đeo', 'Vật phẩm quan tâm', 'CS thêm', 'Ngày thêm'\]\)/.test(src)&&/rows\.push\(careLeadSheetRow_\(r\)\)/.test(src),'export D gọi careLeadSheetRow_ + tiêu đề 9 cột');
}
console.log(ok?'OK':'FAILED');process.exit(ok?0:1);
