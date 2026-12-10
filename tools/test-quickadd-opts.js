// Test form "Thêm KH / Đơn mới": nhóm chọn nhiều (Nhu cầu / Vị trí đeo / Vật phẩm), danh sách lựa chọn, nguồn, wiring. Chạy: node tools/test-quickadd-opts.js
const fs=require('fs'),vm=require('vm');
const s04=fs.readFileSync(__dirname+'/../js/04-fn-synczalophonesettingsfromgas.js','utf8');
const html=fs.readFileSync(__dirname+'/../index.html','utf8'), s01=fs.readFileSync(__dirname+'/../js/01-fn-splitmulti.js','utf8'), s03=fs.readFileSync(__dirname+'/../js/03-fn-refreshopendptab.js','utf8');
const a=s04.indexOf('// ── Các nhóm CHỌN NHIỀU'), b=s04.indexOf('function openQuickAddModal(){');
let ok=true;const t=(c,m)=>{if(!c){ok=false;console.log('FAIL',m);}};
function mk(admin){
  const ls={};const ctx={esc:x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;'),saveLS:(k,v)=>{ls[k]=JSON.stringify(v);},loadLS:k=>k in ls?JSON.parse(ls[k]):null,
    document:{getElementById:()=>null},toast:m=>{ctx.toasts.push(m);},toasts:[],prompt:()=>ctx.promptAns,confirm:()=>true,promptAns:'',ls,
    _authAccount:admin?{role:'admin'}:{role:'cs'},_bootstrapAdmin:false,JSON,Object,Array,String};
  vm.createContext(ctx);vm.runInContext(s04.slice(a,b),ctx);return ctx;
}
let c=mk(true);
const O=c._qaOptsGet_();
t(O.viTriDeo.join()==='Nhẫn,Lắc,Vòng cổ,Chuỗi','Vị trí đeo đúng 4 mục Duyên nêu');
t(O.vatPham.join()==='Tỳ hưu,Hồ ly,Nhẫn kim hút tiền,Nhẫn tour','Vật phẩm đúng 4 mục Duyên nêu');
t(O.nhuCau.length>=1,'Nhu cầu có mục mặc định');
// merge: hỏng / thiếu nhóm / trùng
let m=c._qaMergeOpts_({nhuCau:['A','a',' B ',''],viTriDeo:[],vatPham:'x'});
t(m.nhuCau.join()==='A,B','bỏ trùng không phân biệt hoa thường + bỏ trống'); t(m.viTriDeo.join()===c._QA_DEFAULTS_.viTriDeo.join(),'nhóm rỗng → mặc định'); t(m.vatPham.length===4,'nhóm sai kiểu → mặc định');
t(c._qaMergeOpts_(null).nhuCau.length===6 && c._qaMergeOpts_(undefined).vatPham.length===4,'null/undefined an toàn');
// thêm nhiều mục
let r=c._qaAddToList_(['Tỳ hưu','Hồ ly'],' Rùa vàng, tỳ HƯU ;Thiềm thừ\n');
t(r.added.join()==='Rùa vàng,Thiềm thừ' && r.list.length===4,'thêm nhiều mục, bỏ mục đã có');
t(c._qaAddToList_(['A'],'  ,, ').added.length===0,'chuỗi trống không thêm');
// join/split + dữ liệu có dấu phẩy / dấu |
t(c._qaJoin_(['Nhẫn','Lắc'])==='Nhẫn | Lắc' && c._qaSplit_('Nhẫn | Lắc').join()==='Nhẫn,Lắc','join/split khứ hồi');
t(c._qaJoin_([])==='' && c._qaSplit_('').length===0 && c._qaSplit_(null).length===0,'rỗng an toàn');
// toggle + thêm + xoá (trạng thái chọn)
c._qaToggle_('vatPham',1); t(c._qaSel_.vatPham.join()==='Hồ ly','chọn Hồ ly'); c._qaToggle_('vatPham',1); t(c._qaSel_.vatPham.length===0,'bấm lại bỏ chọn');
c._qaToggle_('nhuCau',0); c._qaToggle_('nhuCau',2); t(c._qaSel_.nhuCau.length===2,'nhu cầu chọn được NHIỀU');
c.promptAns='Dây chuyền, Charm'; c._qaAdd_('viTriDeo');
t(c._qaOpts_.viTriDeo.join()==='Nhẫn,Lắc,Vòng cổ,Chuỗi,Dây chuyền,Charm' && c._qaSel_.viTriDeo.join()==='Dây chuyền,Charm','thêm xong tự chọn');
t(JSON.parse(c.ls.ome_qa_opts).viTriDeo.includes('Charm'),'lưu localStorage');
c._qaRemove_('viTriDeo',5); t(!c._qaOpts_.viTriDeo.includes('Charm') && !c._qaSel_.viTriDeo.includes('Charm'),'admin xoá → bỏ khỏi danh sách và khỏi lựa chọn đang chọn');
let c2=mk(false); c2._qaRemove_('vatPham',0); t(c2._qaOptsGet_().vatPham.length===4,'không phải admin → KHÔNG xoá được');
c2.promptAns='Mới'; c2._qaAdd_('vatPham'); t(c2._qaOpts_.vatPham.includes('Mới'),'không phải admin vẫn thêm được');
c.promptAns='tỳ hưu'; c._qaAdd_('vatPham'); t(c.toasts.pop()==='Lựa chọn này đã có rồi','thêm trùng báo đã có');
// dòng thông tin chi tiết khách
t(c._qaInfoLineHtml_(undefined)==='' && c._qaInfoLineHtml_({page:'x'})==='','không có dữ liệu → không hiện');
let h=c._qaInfoLineHtml_({source:'KH Renew',nhuCau:'Tài lộc | Bình an',viTriDeo:'',vatPham:'Tỳ hưu <b>'});
t(h.includes('Nguồn:')&&h.includes('Tài lộc, Bình an')&&!h.includes('Vị trí đeo')&&h.includes('Tỳ hưu &lt;b>'),'info: chỉ mục có giá trị, nhu cầu nối bằng dấu phẩy, thoát HTML');
// wiring tĩnh
t(/id="qa-source"[^>]*list="qa-source-list"/.test(html)&&html.includes('id="qa-source-list"')&&html.includes('id="qa-groups"'),'HTML có ô Nguồn (datalist) + vùng nhóm chọn nhiều');
t(s04.includes("source: careLeads[phone].source || ''")&&s04.includes('viTriDeo: careLeads[phone].viTriDeo')&&s04.includes('vatPham: careLeads[phone].vatPham')&&s04.includes('nhuCau: careLeads[phone].nhuCau'),'gửi đủ 4 trường lên addCareLead');
t(/source: r\.source\|\|''.*nhuCau: r\.nhuCau.*viTriDeo: r\.viTriDeo.*vatPham: r\.vatPham/.test(s01),'kéo careLeads về có đủ 4 trường');
t(s03.includes('_qaInfoLineHtml_(careLeads[c.phone])'),'trang chi tiết gọi dòng info');
t(s04.includes("['qa-name','qa-phone','qa-page','qa-source','qa-note']"),'mở form xoá cả ô Nguồn');
console.log(ok?'OK':'FAILED');process.exit(ok?0:1);
