// Ô hỏi AI (js/38): chip "📦 Tồn kho" — bấm vào là mọi câu hỏi đều tra tồn kho (không cần gõ "còn hàng"/"tồn kho").
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/38-pro-dock.js','utf8');
function fnSrc(n){const i=Math.max(src.indexOf('async function '+n+'('),-1);const j0=i>=0?i:src.indexOf('function '+n+'(');assert(j0>=0,'thieu '+n);let d=0;for(let k=src.indexOf('{',j0);k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(j0,k+1);}}}
// 1) giao diện: có nút, có placeholder + hint riêng
assert(/data-mode="stock">📦 Tồn kho<\/button>/.test(src),'thieu nut 📦 Ton kho');
assert(/stock: \[\]/.test(src)&&/m==='stock' \? 'Gõ mã hàng/.test(src)&&/_proDock\.mode==='stock' \? 'Gõ mã hàng/.test(src),'thieu goi y/placeholder/hint');
// 2) hành vi proAiSend_
function run(mode,question){
  const log=[],calls=[];
  const ctx=vm.createContext({_proDock:{mode,log,busy:false},document:{getElementById:id=>id==='pro-ai-q'?{value:question}:null},
    proAiLogRender_(){},proScrub_:x=>x,fetch:()=>{},gsUrl:'http://x',
    menhBoxHtml:()=>'<menh>',menhYearValid:()=>true,
    proStockRequest_:async(u,q)=>{calls.push(q);return 'TON:'+q;}});
  vm.runInContext(['proNorm_','proMenhYear_','proStockIntent_','proAiSend_'].map(n=>{try{return fnSrc(n);}catch(e){return '';}}).join('\n'),ctx);
  return vm.runInContext('proAiSend_()',ctx).catch(()=>{}).then(()=>({calls,log}));
}
(async()=>{
  let r=await run('stock','nhẫn thạch anh');assert.deepStrictEqual(r.calls,['nhẫn thạch anh'],'che do 📦: ten tran phai tra ton');
  assert(r.log.some(m=>m.provider==='Tồn kho'&&/TON:/.test(m.text)),'ket qua hien trong khung chat');
  r=await run('stock','1990');assert.deepStrictEqual(r.calls,['1990'],'che do 📦: ma toan so khong bi hieu thanh nam sinh/menh');
  r=await run('sales','1990');assert.strictEqual(r.calls.length,0,'che do khac: 1990 van la nam sinh (khong doi hanh vi cu)');
  r=await run('sales','nhẫn thạch anh');assert.strictEqual(r.calls.length,0,'che do khac: ten tran khong tu tra ton');
  r=await run('sales','NHAN-01 còn không');assert.strictEqual(r.calls.length,1,'che do khac: tu khoa con hang van tra ton nhu cu');
  console.log('TAT CA QUA');
})().catch(e=>{console.error(e);process.exit(1);});
