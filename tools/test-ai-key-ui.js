// Khối "🔑 Key AI của tôi" ở Trợ lý AI (js/38-pro-dock.js): sắp xếp/nhãn, HTML không lộ key, gọi backend kèm token, Trợ lý AI gửi token.
const fs=require('fs'),vm=require('vm');let bad=0;const ok=(c,t)=>{if(!c){bad++;console.log('FAIL',t)}else console.log('ok  ',t)};
const store={ome_sess_token:'TOK123'};
const ctx={console,AbortController,setTimeout,clearTimeout,localStorage:{getItem:k=>store[k]||null}};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync('js/33-pro-profile.js','utf8')+'\n'+fs.readFileSync('js/38-pro-dock.js','utf8')+'\nthis.X={proKeyRows_,proKeysHtml_,proKeyCall_,proAskRequest_,proTok_};',ctx);
const X=ctx.X;
const P=[{id:'openai',name:'OpenAI',free:false,keyUrl:'https://platform.openai.com/api-keys',personal:false,team:true},
 {id:'groq',name:'Groq',free:true,keyUrl:'https://console.groq.com/keys',personal:false,team:false},
 {id:'gemini',name:'Gemini',free:true,keyUrl:'https://aistudio.google.com/apikey',personal:true,personalMasked:'AIz***9999 (39 ky tu)',team:true},
 {id:'mistral',name:'Mistral',free:true,keyUrl:'https://console.mistral.ai',personal:false,team:true}];
const R=X.proKeyRows_(P);
ok(R.map(r=>r.id).join()==='gemini,mistral,groq,openai','free trước; có key của tôi → key team → chưa có; trả phí cuối');
ok(R[0].tone==='mine'&&/key của bạn/.test(R[0].status)&&R[1].tone==='team'&&R[2].tone==='none'&&/Chưa có key/.test(R[2].status),'nhãn trạng thái đúng');
const H=X.proKeysHtml_(P);
ok((H.match(/>FREE</g)||[]).length===3&&(H.match(/TRẢ PHÍ/g)||[]).length===1,'nhãn FREE / TRẢ PHÍ');
ok((H.match(/data-keyact="del"/g)||[]).length===1,'nút Xoá chỉ ở nhà đã có key cá nhân');
ok(/type="password"/.test(H)&&/https:\/\/console\.groq\.com\/keys/.test(H)&&/Lấy key/.test(H),'ô dán key ẩn + link lấy key');
ok(!/value=/.test(H),'không đổ giá trị key vào ô nhập');
const calls=[];const f=(resp)=>async(u,o)=>{calls.push(JSON.parse(o.body));return{json:async()=>resp}};
(async()=>{
 let r=await X.proKeyCall_('https://gas/x','aiKeySave',{provider:'groq',key:'gsk_abcdefghij'},f({ok:true}));
 ok(r.ok&&calls[0].action==='aiKeySave'&&calls[0].token==='TOK123'&&calls[0].provider==='groq'&&calls[0].key==='gsk_abcdefghij','gửi action + token đăng nhập + provider/key');
 r=await X.proKeyCall_('https://gas/x','aiKeyList',{},f({error:'Can dang nhap.',code:'AUTH'}));ok(!r.ok&&/Phiên đăng nhập/.test(r.error),'hết phiên → báo đăng nhập lại');
 r=await X.proKeyCall_('https://gas/x','aiKeyList',{},f({error:'Unknown action aiKeyList'}));ok(!r.ok&&/chưa lên bản/.test(r.error),'backend cũ → báo chờ deploy');
 r=await X.proKeyCall_('','aiKeyList',{},f({}));ok(!r.ok&&/GAS/.test(r.error),'chưa có link GAS → báo rõ');
 r=await X.proKeyCall_('https://gas/x','aiKeyList',{},async()=>{throw new Error('mạng lỗi')});ok(!r.ok&&/mạng lỗi/.test(r.error),'lỗi mạng không ném ra ngoài');
 calls.length=0;await X.proAskRequest_('https://gas/x','P',f({ok:true,text:'a'}));
 ok(calls[0].action==='ai'&&calls[0].token==='TOK123','Trợ lý AI gửi kèm token → backend dùng key cá nhân');
 delete store.ome_sess_token;calls.length=0;await X.proAskRequest_('https://gas/x','P',f({ok:true,text:'a'}));ok(calls[0].token==='','chưa đăng nhập → token rỗng (dùng key chung)');
 const src=fs.readFileSync('js/38-pro-dock.js','utf8');
 ok(/data-ai="keys"/.test(src)&&/closest\('\[data-ai="keys"\]'\)\)\s*\{\s*proKeysOpen_\(\)/.test(src),'nút 🔑 ở đầu Trợ lý AI mở khối key');
 console.log(bad?('FAILED '+bad):'TAT CA QUA');process.exit(bad?1:0);
})();
