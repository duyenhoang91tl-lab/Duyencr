#!/usr/bin/env node
// Test 7c-4: tab "Chot hoa hong" (js/99-i-comm-close-ui.js): khong phai admin -> chan; tai B -> dong hoa hong; xem truoc / chot goi dung action + body.
const fs=require('fs'),vm=require('vm');
const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exit(1);}};
const wrap={innerHTML:''};const calls=[];let tabFn=null,role='admin';
const rates={An:{above15:2,below15:1}};
const ctx={console,Math,Number,String,Object,Array,JSON,Date,RegExp,isNaN,isFinite,encodeURIComponent,
 document:{getElementById:id=>id==='xt-wrap-commclose'?wrap:null},localStorage:{getItem:()=>'TOK'},gsUrl:'http://gas',
 get currentUser(){return {role:role};},toast(){},confirm:()=>true,_srState:{lastFetchError:''},
 registerExtraTab:(id,l,f)=>{tabFn=f;},_srMoney:n=>String(Math.round(n||0)),
 _srFetch:async(a,p)=>{calls.push(['fetch',a,p]);return {orders:[{maBoDem:'A1',ngayTaoDon:'05/10/2026',theSale:'An',saleBanValid:'An',giaTriSauGiam:20000000,nguonDon:'Zalo'},{ngayTaoDon:'06/10/2026',theSale:'An',saleBanValid:'An',giaTriSauGiam:5000000,nguonDon:'Zalo'}]};},
 fetch:async(u,o)=>{calls.push(['http',u,o&&o.body]);if(o&&o.body){const b=JSON.parse(o.body);return {json:async()=>({ok:true,saved:b.action==='commCloseSave',settle:{period:b.period,sales:{An:{commission:400000,clawback:0,carryIn:0,payable:400000,carryOut:0}},totals:{commission:400000,clawback:0,payable:400000,carryOut:0}},rows:1,dup:0,refundNow:0,prevPeriod:''})};}return {json:async()=>({ok:true,closed:[]})};}};
ctx.window=ctx;vm.createContext(ctx);
const js=fs.readFileSync('js/01-fn-splitmulti.js','utf8');
function fn(src,name){const i=src.indexOf('function '+name+'(');let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
Object.assign(ctx,{COMMISSION_THRESHOLD:15000000,CHANNEL_COMMISSION_RATES:{},_resolveCommissionRate_:n=>({above15:2,below15:1,sourceAbove15:'x',sourceBelow15:'x'})});
vm.runInContext(js.match(/var GOLD_RULE_CHANNELS = [^\n]*/)[0]+'\n'+js.match(/var GOLD_RULE_MATERIALS = [^\n]*/)[0]+'\n'+['splitMulti_','isNumTagSale_','_goldFold_','_goldChannelRule_','_channelCommissionRate_','_computeCommissionData_'].map(n=>fn(js,n)).join('\n'),ctx);
vm.runInContext(fs.readFileSync('js/99-h-comm-lines.js','utf8')+'\n'+fs.readFileSync('js/99-i-comm-close-ui.js','utf8'),ctx);
(async()=>{
 ok(typeof tabFn==='function','dang ky tab commclose');
 role='cs';ctx._cclRender();ok(/Chỉ admin/.test(wrap.innerHTML),'khong phai admin -> bi chan');
 role='admin';ctx._ccl.period='2026-10';ctx._cclRender();ok(/Tải đơn của tháng/.test(wrap.innerHTML)&&!/CHỐT KỲ/.test(wrap.innerHTML),'chua tai -> chua co nut chot');
 await ctx._cclLoad();
 const f=calls.find(c=>c[0]==='fetch');ok(f[2].dateFrom==='2026-10-01'&&f[2].dateTo==='2026-10-31'&&f[2].sale==='','tai B ca thang 10, khong loc sale: '+JSON.stringify(f[2]));
 ok(ctx._ccl.lines.length===1&&ctx._ccl.lines[0].orderId==='A1'&&ctx._ccl.lines[0].commission===400000,'1 dong hoa hong (don co ma)');
 ok(ctx._ccl.missing.length===1&&/thiếu mã bộ đếm/.test(wrap.innerHTML),'1 dong thieu ma duoc canh bao');
 await ctx._cclRun(false);
 let post=calls.filter(c=>c[0]==='http'&&c[2]).pop();ok(JSON.parse(post[2]).action==='commClosePreview'&&JSON.parse(post[2]).token==='TOK'&&JSON.parse(post[2]).lines.length===1,'xem truoc gui dung action+token+lines');
 ok(/Xem trước kỳ 2026-10/.test(wrap.innerHTML)&&/CHỐT KỲ/.test(wrap.innerHTML),'hien bang xem truoc + nut chot');
 await ctx._cclRun(true);
 post=calls.filter(c=>c[0]==='http'&&c[2]).pop();ok(JSON.parse(post[2]).action==='commCloseSave','chot gui commCloseSave');
 ok(/ĐÃ CHỐT kỳ 2026-10/.test(wrap.innerHTML),'hien da chot');
 console.log('ALL COMM-CLOSE-UI TESTS PASSED');
})().catch(e=>{console.error(e);process.exit(1);});
