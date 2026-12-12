// Đơn mẫu: 3 mục ảnh đính kèm là NÚT "Thêm ảnh" (chọn ảnh từ máy → tải Drive), không còn ô dán link (Duyên 2026-12-04).
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const src=fs.readFileSync(__dirname+'/../js/99-j-crm-brief.js','utf8');
const boxes={};const el=id=>boxes[id]||(boxes[id]={innerHTML:'',value:''});
let posts=[],failName=null,seq=0;
const ctx=vm.createContext({console,registerExtraTab(){},localStorage:{getItem:()=>'tok'},
  document:{getElementById:id=>/^dm-a-/.test(id)?el(id):null},currentUser:{role:'sale'},toast(){}, setTimeout});
vm.runInContext(src,ctx);
// giả máy chủ + đọc ảnh (không cần canvas)
vm.runInContext(`_dmReadImage=async function(f){return {b64:'QUJD',mime:f.type,name:f.name}};
_dmPost=async function(b){__posts.push(b);if(b.filename===__fail)return {ok:false,error:'Drive đầy'};return {ok:true,url:'https://drive.google.com/uc?export=view&id=F'+(++__seq)};};`,Object.assign(ctx,{__posts:posts,__fail:null,__seq:0}));
const run=c=>vm.runInContext(c,ctx);
const img=n=>({name:n,type:'image/jpeg'});
(async()=>{
  run('_dm.form=_dmBlank();_dm.attBusy={};_dm.attErr={}');
  // 1. form: không còn textarea link, có nút thêm ảnh + input file nhận ảnh
  const form=run('_dmFormHtml()');
  assert(!/placeholder="https:\/\/…"/.test(form)&&!/Link ảnh đính kèm/.test(form),'con o dan link');
  assert((form.match(/📷 Thêm ảnh/g)||[]).length===3&&(form.match(/accept="image\/\*"/g)||[]).length===3,'3 nut them anh');
  // 2. chọn 2 ảnh → 2 URL, payload đúng loại
  await run('_dmAttPick("handsize",{files:[{name:"a.jpg",type:"image/jpeg"},{name:"b.jpg",type:"image/jpeg"}],value:"x"})');
  assert.strictEqual(posts.length,2);assert.strictEqual(posts[0].action,'uploadBroadcastImg');assert.strictEqual(posts[0].base64,'QUJD');
  assert.strictEqual(run('_dmAttList("handsize")').length,2);
  assert.strictEqual(run('_dmPayload(_dm.form).attachments.map(function(a){return a.kind}).join()'),'handsize,handsize');
  assert((el('dm-a-handsize').innerHTML.match(/<img /g)||[]).length===2,'2 thumbnail');
  // 3. 1 ảnh lỗi: ảnh tốt vẫn giữ, báo lỗi rõ
  ctx.__fail='bad.jpg';
  await run('_dmAttPick("product",{files:[{name:"ok.jpg",type:"image/jpeg"},{name:"bad.jpg",type:"image/jpeg"}]})');
  assert.strictEqual(run('_dmAttList("product")').length,1);assert(/Drive đầy/.test(el('dm-a-product').innerHTML),'bao loi');
  assert.strictEqual(run('_dmAttBusy()'),0);
  // 4. file không phải ảnh bị từ chối, không gọi server
  const n0=posts.length;await run('_dmAttPick("product",{files:[{name:"x.pdf",type:"application/pdf"}]})');assert.strictEqual(posts.length,n0);
  // 5. tối đa 12 ảnh cả 3 mục: đã có 3 → chỉ nhận thêm 9
  const many=[];for(let i=0;i<15;i++)many.push({name:'m'+i+'.jpg',type:'image/jpeg'});
  await run('_dmAttPick("persuasion",{files:'+JSON.stringify(many)+'})');
  assert.strictEqual(run('_dmAttCount()'),12);assert(/Tối đa 12/.test(el('dm-a-persuasion').innerHTML));
  assert.strictEqual(run('_dmCheck(_dmPayload(_dm.form),false)').indexOf('Tối đa 12'),-1,'payload 12 van hop le');
  // 6. xoá ảnh
  run('_dmAttRemove("handsize",0)');assert.strictEqual(run('_dmAttList("handsize")').length,1);
  // 7. đang tải thì không cho lưu
  run('_dm.attBusy.product=1');await run('_dmSave(false)');assert(/Ảnh đang tải/.test(run('_dm.msg')));run('_dm.attBusy.product=0');
  // 8. dữ liệu cũ: dòng link/ghi chú cũ vẫn hiện (ảnh + chip chữ) và giữ nguyên khi lưu lại
  run('_dm.form=_dmBlank({briefId:"DM1",attachments:[{kind:"product",url:"https://x/y.jpg"},{kind:"product",url:"gửi qua zalo"}]})');
  const old=run('_dmAttBoxHtml("product")');assert(old.includes('<img ')&&old.includes('gửi qua zalo'));
  assert.strictEqual(run('_dmPayload(_dm.form).attachments.length'),2);
  // 9. chống chèn mã trong URL/tên
  run('_dm.form.att.product=\'https://x/"onerror="alert(1)\'');assert(!/"onerror=/.test(run('_dmAttBoxHtml("product")')),'XSS');
  console.log('TAT CA QUA');
})().catch(e=>{console.error(e);process.exit(1)});
