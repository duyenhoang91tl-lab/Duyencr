// Lớp dịch nổi Android "Viết Tắt" (Duyên 2026-12-08: "nền đậm + tương phản cao để dễ nhìn"): đọc hằng số THẬT từ TranslateColors.kt,
// dựng lại công thức bằng JS (cùng phép chia nguyên của Kotlin) và đòi tương phản WCAG >= 12:1 với MỌI màu nguồn; Service/Overlay phải dùng nó.
const fs=require('fs'),path=require('path'),assert=require('assert');
const dir=path.join(__dirname,'..','android-viettat','app','src','main','java','com','duyen','vietat');
const kt=fs.readFileSync(path.join(dir,'TranslateColors.kt'),'utf8');
const svc=fs.readFileSync(path.join(dir,'ScreenTranslateService.kt'),'utf8');
const ovl=fs.readFileSync(path.join(dir,'ScreenTranslateOverlay.kt'),'utf8');
const m=kt.match(/const val DARK_PERCENT = (\d+)/);assert(m,'thieu DARK_PERCENT');const P=+m[1];
assert(/val FG: Int = 0xFFFFFFFF\.toInt\(\)/.test(kt),'chu phai la trang dac');
assert(/\(0xFF shl 24\) or \(r shl 16\) or \(g shl 8\) or b/.test(kt),'nen phai dac (alpha 255)');
assert(/\* DARK_PERCENT \/ 100/.test(kt),'cong thuc pha den doi roi');
const lin=c=>{const s=c/255;return s<=0.03928?s/12.92:Math.pow((s+0.055)/1.055,2.4);};
const lum=(r,g,b)=>0.2126*lin(r)+0.7152*lin(g)+0.0722*lin(b);
const dark=v=>Math.trunc(v*P/100);
let worst=99,wc='';
for(let r=0;r<=255;r+=15)for(let g=0;g<=255;g+=15)for(let b=0;b<=255;b+=15){
  const c=(1+0.05)/(lum(dark(r),dark(g),dark(b))+0.05);   // chữ trắng: luminance 1
  if(c<worst){worst=c;wc=[r,g,b]+'';}
}
assert(worst>=12,'tuong phan kem nhat '+worst.toFixed(1)+':1 o mau '+wc+' (can >= 12:1)');
// Service dùng nền đậm + chữ trắng, không còn chọn đen/trắng theo ngưỡng sáng 140
assert(/TranslateColors\.darkBg\(sampleBg\(bmp, raw\.rect\)\)/.test(svc)&&/TranslateColors\.FG/.test(svc),'Service phai dung TranslateColors');
assert(!/lum > 140/.test(svc),'khong con nguong sang 140');
// Chế độ bong bóng truyện tranh (phiên khác thêm): giữ nền gốc nhưng chọn chữ đen/trắng theo TỶ LỆ TƯƠNG PHẢN WCAG của TranslateColors, không theo ngưỡng sáng
assert(/TranslateColors\.contrast\(bg, Color\.BLACK\) >= TranslateColors\.contrast\(bg, Color\.WHITE\)/.test(svc),'bong bong: chon chu theo contrast()');
assert(/val pad = 4f \* density/.test(ovl)&&!/val pad = 3f \* density/.test(ovl),'o rong 4dp (ca setItems va addItems)');
assert(/DARK_PERCENT = (\d)\b/.test(kt)&&P<=8,'nen phai gan den (DARK_PERCENT <= 8)');
assert((ovl.match(/Typeface\.DEFAULT_BOLD/g)||[]).length>=2,'chu dam khi ve VA khi do (widenFor)');
console.log('TAT CA QUA (tuong phan kem nhat '+worst.toFixed(1)+':1, DARK_PERCENT='+P+')');
