// Test bố cục "⚡ Xem nhanh" của ô "👥 Xem theo team" (Báo cáo B): mỗi team 1 thẻ, tiêu đề chung, 2 cột bằng nhau. Chạy: node tools/test-b-team-quick-layout.js
const fs=require('fs'),vm=require('vm');
const src=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
const grab=n=>{const a=src.indexOf('function '+n+'(');let d=0,i=src.indexOf('{',a);for(let k=i;k<src.length;k++){if(src[k]=='{')d++;if(src[k]=='}'&&--d==0)return src.slice(a,k+1);}};
const defs=src.slice(src.indexOf('var _SR_TEAMVIEW_DEFS_ ='),src.indexOf('function _srTeamFold_('))+src.slice(src.indexOf('var _SR_TEAMVIEW_COMMON_ ='),src.indexOf('function _srTeamCommonData_('));
let ok=true;const t=(c,m)=>{if(!c){ok=false;console.log('FAIL',m);}};
function mk(quick, teams){
  const ctx={esc:x=>String(x).replace(/&/g,'&amp;').replace(/</g,'&lt;'),fmt:n=>String(n),_srMoney:n=>n+'đ',teams,_srState:{bTeamQuick:quick},
    _srChartSvg:(rows,a,b,c,d,e,o)=>'<PIE compact='+!!(o&&o.compact)+' strip='+(e||'none')+'>',_srTeamLegendHtml_:()=>'[LEGEND]',_srCloseRateBarHtml_:()=>'<BARS>'};
  vm.createContext(ctx);
  vm.runInContext(defs+['_srTeamFold_','_srDefSub_','_srDefHead_','_srTeamFind_','_srTeamNameSet_','_srTeamPick_','_srDistinctOrdersOf_','_srRealClosed_','_srTeamViewData_','_srTeamCommonData_','_srTeamViewHtml_'].map(grab).join('\n'),ctx);
  return ctx;
}
const teams=[{name:'Team KD 2',leader:'a',members:['An','Bình']},{name:'Team KD 1',leader:'c',members:['Cúc']}];
const sale=[{name:'An',giaTri:100,orders:2},{name:'Bình',giaTri:50,orders:1},{name:'Cúc',giaTri:70,orders:1}];
const close=[{name:'An',closed:3,held:100},{name:'Bình',closed:1,held:100},{name:'Cúc',closed:2,held:50}];
const d={saleCloseRate:close,saleCloseRateFrom:'2026-12-01'};
let h=mk(true,teams)._srTeamViewHtml_(d,sale);
t((h.match(/class="sr-teamquick-row"/g)||[]).length===3,'3 thẻ xếp dọc: chung + KD 1 + KD 2');
t(h.indexOf('Phòng Kinh doanh')<h.indexOf('Phòng KD 1')&&h.indexOf('Phòng KD 1')<h.indexOf('Phòng KD 2'),'thứ tự thẻ: Phòng Kinh doanh → KD 1 → KD 2 (Duyên chốt 2026-12-10)');
t((h.match(/class="sr-teamquick-cols"/g)||[]).length===3,'mỗi thẻ có 1 lưới 2 cột');
t((h.match(/Phòng KD 2/g)||[]).length===1 && (h.match(/Phòng KD 1/g)||[]).length===1,'tên team CHỈ hiện 1 lần (thanh tiêu đề chung), không lặp ở 2 cột');
t((h.match(/<PIE compact=true strip=none>/g)||[]).length===3 && (h.match(/<BARS>/g)||[]).length===3,'mỗi team 1 biểu đồ tròn compact + 1 biểu đồ cột');
t(h.includes('Doanh thu theo người')&&h.includes('Tỷ lệ chốt theo người'),'có nhãn 2 cột');
t(/Tỷ lệ chốt TB: <b[^>]*>3\.?3?%?/.test(h)||h.includes('Tỷ lệ chốt TB:'),'ô Cả team nằm ở thanh tiêu đề');
t(h.indexOf('Tỷ lệ chốt TB:')<h.indexOf('sr-teamquick-cols'),'thanh tiêu đề (chỉ số + Cả team) nằm TRÊN 2 cột');
t(h.includes('Doanh thu: ')&&h.includes('Số đơn: ')&&h.includes('TB đơn: '),'chỉ số doanh thu/số đơn/TB đơn có mặt');
t(h.includes('minmax(min(440px,100%),1fr)')&&h.includes('align-items:stretch'),'lưới co giãn theo màn hình (không tràn ngang ở điện thoại), 2 cột cùng chiều cao');
t(/flex:1;display:flex;align-items:center;justify-content:center/.test(h),'biểu đồ tròn căn giữa theo cột');
// chưa nạp Pancake: không có ô Cả team, cột phải báo thiếu
const noRate=mk(true,teams)._srTeamViewHtml_({},sale);
t(!noRate.includes('Tỷ lệ chốt TB:')&&noRate.includes('Chưa nạp báo cáo tương tác Pancake'),'chưa nạp Pancake → báo ở cột phải, không ô Cả team');
// team chưa tạo: thẻ báo thiếu, không lỗi
const miss=mk(true,[teams[0]])._srTeamViewHtml_(d,sale);
t(miss.includes('Chưa có team nào tên “Phòng KD 1”')&&(miss.match(/sr-teamquick-row/g)||[]).length===3,'thiếu team → thẻ báo tạo team, vẫn đủ 3 thẻ');
// chế độ thường (bỏ tích) giữ nguyên: 2 lưới riêng, biểu đồ tròn KHÔNG compact (có dải đơn)
const normal=mk(false,teams)._srTeamViewHtml_(d,sale);
t((h.match(/\[LEGEND\]/g)||[]).length===1&&(normal.match(/\[LEGEND\]/g)||[]).length===1,'chỉ 1 ô mốc tỷ lệ chốt cho cả khối (cả 2 chế độ)');
t(!normal.includes('sr-teamquick-row')&&normal.includes('Tỷ lệ chốt theo phòng KD')&&(normal.match(/<PIE compact=false strip=orders>/g)||[]).length===3,'bỏ tích Xem nhanh → bố cục cũ (pie đầy đủ + mục Tỷ lệ chốt theo team)');
// không có phòng nào: thẻ chung báo hướng dẫn riêng, không vẽ biểu đồ chung
const none=mk(true,[{name:'Team khác',leader:'x',members:['An']}])._srTeamViewHtml_(d,sale);
t(none.includes('nên chưa có số liệu chung')&&(none.match(/sr-teamquick-row/g)||[]).length===3&&!none.includes('<PIE'),'không có phòng nào → thẻ chung báo thiếu, không vẽ');
console.log(ok?'OK':'FAILED');process.exit(ok?0:1);
