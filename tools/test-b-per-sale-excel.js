// Test Excel B "theo tung Sale" (js/63 _srBPerSaleSheets_). Chay: node tools/test-b-per-sale-excel.js
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx=vm.createContext({}); vm.runInContext(fs.readFileSync(__dirname+'/../js/63-fn-saleincome.js','utf8'),ctx);
const F=(...a)=>vm.runInContext('_srBPerSaleSheets_',ctx)(...a);
const dB={orders:[
 {posRow:10,ngayTaoDon:'01/11/2026',maBoDem:'1011T11/2026',ghiChu:'ghep 1011T11/2026',trangThai:'Đã nhận',nguonDon:'Facebook',khachHang:'Lan',soDienThoai:'0986908365',theSale:'an, binh',giaTriSauGiam:10e6,giaTriPos:9e6,
  bsx:[['an',6e6],['binh',4e6]],ghepBase:[{dong:7,ma:'1011T11/2026',ngay:'31/10/2026',saleBan:'an,binh',trangThai:'Thành công',giaTri:10e6,tinh:true},{dong:8,ma:'X',trangThai:'Thất bại',giaTri:5e6,tinh:false}],dieuChinh:'base'},
 {posRow:20,ngayTaoDon:'25/11/2026',maBoDem:'',theSale:'',giaTriSauGiam:32e6,trangThai:'Đã nhận',nguonDon:'Quầy Hào Nam',soDienThoai:'0392200158',bsx:[]}]};
const sd={ok:true,sharePct:30,rows:[{koDen:false,phone:'0392200158',tenKh:'K',row:98,orders:[{excluded:false,ngay:'25/11/2026',nguonDon:'Quầy Hào Nam',codes:['Q1'],posRow:20,giaTri:32e6,status:'Đã nhận',credits:[{sale:'an',amount:9.6e6},{sale:'cu',amount:1e6,dup:true}]}]},{koDen:true,orders:[{credits:[{sale:'an',amount:5e6}]}]}]};
let r=F(dB,sd); const det=r.sheets[1].rows, H=det[0];
for(const c of ['Mã bộ đếm Pos (cột R)','Mã đơn Base (cột U DT TỔNG)','Trạng thái Base','Trạng thái Pos','Danh sách sale chia (% )','Đơn quầy tương ứng (dòng Pos)','Doanh thu quầy của Sale này']) assert(H.includes(c),c);
const ix=c=>H.indexOf(c);
const an=det.filter(x=>x[0]==='an'); assert.strictEqual(an.length,2,'an: 1 dong Pos + 1 dong chia quay');
const p=an.find(x=>x[1]==='Pos'); assert.strictEqual(p[ix('Mã bộ đếm Pos (cột R)')],'1011T11/2026'); assert.strictEqual(p[ix('Doanh thu Pos của Sale này')],6e6);
assert(p[ix('Mã đơn Base (cột U DT TỔNG)')].includes('1011T11/2026')&&p[ix('Trạng thái Base')].includes('Thất bại (không tính)')); assert(p[ix('Danh sách sale chia (% )')].includes('an 60%')&&p[ix('Danh sách sale chia (% )')].includes('binh 40%'));
assert.strictEqual(p[ix('Giá trị Pos gốc')],9e6); assert.strictEqual(p[ix('Giá trị đơn gốc Base')],10e6);
const q=an.find(x=>x[1]==='Chia quầy'); assert.strictEqual(q[ix('Doanh thu quầy của Sale này')],9.6e6); assert.strictEqual(q[ix('Dòng trong sheet Pos')],20);
const un=det.find(x=>x[0]==='(chưa gán sale)'); assert(un[ix('Đơn quầy tương ứng (dòng Pos)')].includes('an +9600000'),'dong Pos chua gan sale phai chi ra don quay tuong ung');
const tot=r.sheets[0].rows.slice(-1)[0]; assert.strictEqual(tot[2],9.6e6,'quay: bo dup + ko den'); assert.strictEqual(tot[1],10e6);
assert.strictEqual(r.totalStore,9.6e6);
// khong tich chia quay
r=F(dB,null); assert.strictEqual(r.totalStore,0); assert(!r.sheets[1].rows.some(x=>x[1]==='Chia quầy'));
// loc sale + sheet rieng
r=F(dB,sd,{sales:['an']}); assert(r.sheets[1].rows.slice(1).every(x=>x[0]==='an')); assert(r.sheets.some(s=>s.name==='an'));
r=F(dB,sd,{perSaleSheets:false}); assert.strictEqual(r.sheets.length,2);
// ten sheet trung / ky tu cam
r=F({orders:[{posRow:1,bsx:[['a/b',1],['a:b',1]],giaTriSauGiam:2}]},null); const names=r.sheets.map(s=>s.name.toLowerCase()); assert.strictEqual(new Set(names).size,names.length); assert(names.every(n=>!/[\[\]:*?\/\\]/.test(n)&&n.length<=31));
console.log('TAT CA QUA');
