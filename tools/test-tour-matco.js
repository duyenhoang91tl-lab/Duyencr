// Mặt cổ tour cao cấp (904T11) phải nằm trong từ khoá Tourmaline cao cấp ở web (js/27) và GAS (gas_v13.js). Chạy: node tools/test-tour-matco.js
const fs=require('fs'),assert=require('assert');
['js/27-fn-bonuscore.js','gas_v13.js'].forEach(f=>{const s=fs.readFileSync(__dirname+'/../'+f,'utf8');
 const m=s.match(/var BC_TOUR_CAO_CAP_KW_ = '([^']+)'/);assert(m,f+' thiếu BC_TOUR_CAO_CAP_KW_');
 const kws=m[1].split(',').map(x=>x.trim());
 assert(kws.includes('mặt cổ tour cao cấp'),f+' thiếu mặt cổ tour cao cấp');
 assert(kws.includes('nhẫn tour trơn cao cấp'),f+' mất nhẫn tour trơn cao cấp');
 const hit=t=>kws.some(k=>t.toLowerCase().includes(k));
 assert(hit('TRANG SỨC MẶT CỔ TOUR CAO CẤP MẪU SỐ 10 (SIZE 8)'));
 assert(!hit('TRANG SỨC MẶT CỔ TOUR GIÁC MẪU SỐ 10 (SIZE 2)'),'mặt cổ tour giác không được tính');
 assert(!hit('TRANG SỨC NHẪN TOUR GIÁC'));});
console.log('OK');
