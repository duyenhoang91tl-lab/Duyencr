// Test ô "Chia quầy" Báo cáo B: mặc định BẬT + nhớ lựa chọn. Chạy: node tools/test-chiaquay-default.js
const fs=require('fs'),vm=require('vm');
const s16=fs.readFileSync(__dirname+'/../js/16-main-currentuser.js','utf8');
const s13=fs.readFileSync(__dirname+'/../js/13-fn-bpseedofficialonlinetemplate.js','utf8');
const s11=fs.readFileSync(__dirname+'/../js/11-fn-srload.js','utf8');
const a=s16.indexOf("var _SR_CQ_KEY_"), b=s16.indexOf("var _srState = {");
let ok=true;const t=(c,m)=>{if(!c){ok=false;console.log('FAIL',m);}};
function mk(store,throwing){
  const ls={getItem:k=>{if(throwing)throw new Error('blocked');return k in store?store[k]:null;},setItem:(k,v)=>{if(throwing)throw new Error('blocked');store[k]=String(v);}};
  const ctx={localStorage:ls,applied:0,_srApply(){ctx.applied++;}};
  vm.createContext(ctx);
  vm.runInContext(s16.slice(a,b)+"\nvar _srState={bChiaQuay:_srChiaQuayLoadPref_()};",ctx);
  return ctx;
}
let st={}, c=mk(st);
t(c._srState.bChiaQuay===true,'lần đầu (chưa có khoá) -> BẬT');
t(c._srChiaQuayPrefIsExplicit_()===false,'chưa tự bấm -> không explicit');
c._srChiaQuaySet_(false);
t(c._srState.bChiaQuay===false && st.ome_sr_b_chiaquay==='0' && c.applied===1,'tắt -> state false, lưu 0, chạy lại báo cáo 1 lần');
t(mk(st)._srState.bChiaQuay===false,'vào lại sau khi tắt -> mặc định TẮT');
t(mk(st)._srChiaQuayPrefIsExplicit_()===true,'đã tự bấm -> explicit');
mk(st)._srChiaQuaySet_(true);
t(st.ome_sr_b_chiaquay==='1' && mk(st)._srState.bChiaQuay===true,'bật lại -> lần sau mặc định BẬT');
const c2=mk({},true);
t(c2._srState.bChiaQuay===true,'localStorage bị chặn -> vẫn bật, không văng lỗi');
c2._srChiaQuaySet_(false); t(c2._srState.bChiaQuay===false && c2.applied===1,'localStorage chặn: vẫn đổi được trong phiên');
t(s13.includes('onchange="_srChiaQuaySet_(this.checked)"') && !s13.includes('_srState.bChiaQuay=this.checked'),'checkbox gọi _srChiaQuaySet_');
t(/_srChiaQuayPrefIsExplicit_\(\)\) toast\(/.test(s11),'toast lỗi chỉ khi người dùng đã tự bấm');
t(!/bChiaQuay: false/.test(s16),'không còn mặc định cứng false');
console.log(ok?'OK':'FAILED');process.exit(ok?0:1);
