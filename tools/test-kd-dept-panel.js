// Panel "Cài đặt Phòng Kinh doanh" (Quản lý Team): chọn team -> tiền tố "Phòng KD n · ", báo cáo B nhận đúng phòng, không nhận chéo.
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const read=f=>fs.readFileSync(__dirname+'/../'+f,'utf8');
const s11=read('js/11-fn-srload.js'), s08=read('js/08-fn-invalidatefiltercache.js');
function fnSrc(src,n){const i=src.indexOf('function '+n+'(');assert(i>=0,'thieu '+n);let d=0,j=src.indexOf('{',i);for(let k=j;k<src.length;k++){if(src[k]=='{')d++;else if(src[k]=='}'){d--;if(!d)return src.slice(i,k+1);}}}
const defs=s11.slice(s11.indexOf('var _SR_TEAMVIEW_DEFS_'),s11.indexOf('function _srTeamFold_'));
let pushed=0,saved=0,rendered=0;const toasts=[];
const ctx=vm.createContext({esc:x=>String(x),toast:m=>toasts.push(m),saveLS:()=>saved++,logAudit(){},pushTeamsToGS:()=>pushed++,renderTeamTab:()=>rendered++,
  currentUser:{role:'admin'},V9_TEAM_COLORS:['#1'],_genTeamId:()=>'new1',_groupNamesByPerson:n=>n.map(x=>({names:[x],primary:x}))});
vm.runInContext(defs+['_srTeamFold_','_srTeamFind_','_srKdRename_'].map(n=>fnSrc(s11,n)).join('\n')+['_kdDeptPanelHtml_','kdAssignTeam','kdCreateTeam'].map(n=>fnSrc(s08,n)).join('\n'),ctx);
const R=(a,b)=>vm.runInContext('_srKdRename_',ctx)(a,b);
assert.strictEqual(R('Team Thủy',1),'Phòng KD 1 · Team Thủy');
assert.strictEqual(R('Phòng KD 1 · Team Thủy',2),'Phòng KD 2 · Team Thủy');   // đổi phòng không dồn tiền tố
assert.strictEqual(R('Phòng KD 1 · Team Thủy',0),'Team Thủy');
assert.strictEqual(R('PHÒNG KD 2',0),'');
assert.strictEqual(R('Phòng KD 2',2),'Phòng KD 2');
vm.runInContext("teams=[{id:'a',name:'Team Thủy',leader:'T',members:['x']},{id:'b',name:'Team Huyền',leader:'H',members:[]},{id:'c',name:'Khác',members:[]}]",ctx);
const names=()=>JSON.parse(vm.runInContext('JSON.stringify(teams.map(function(t){return t.name}))',ctx));
const find=k=>{const t=vm.runInContext('(function(){var d=_SR_TEAMVIEW_DEFS_['+k+'];var t=_srTeamFind_(teams,d);return t&&t.id})()',ctx);return t;};
assert.strictEqual(find(0),'a');assert.strictEqual(find(1),'b');   // chưa cài: nhận theo tên cũ Thủy=KD1, Huyền=KD2
vm.runInContext("kdAssignTeam(1,'c')",ctx);
assert.deepStrictEqual(names(),['Team Thủy','Team Huyền','Phòng KD 1 · Khác']);   // team cũ bị bỏ tiền tố nếu có
assert.strictEqual(find(0),'c');
vm.runInContext("kdAssignTeam(2,'c')",ctx);   // team c chuyển sang KD 2
assert.strictEqual(find(1),'c');assert.notStrictEqual(find(0),'c');
assert.strictEqual(find(0),'a');   // KD 1 quay về nhận Team Thủy theo tên, KHÔNG nhận chéo vào team c (đã ghi KD 2)
// không nhận chéo: team đã ghi rõ KD 2 đứng TRƯỚC trong danh sách vẫn không được KD 1 nhận qua chữ "Thủy"
vm.runInContext("teams=[{id:'z',name:'Phòng KD 2 · Team Thủy'},{id:'a',name:'Team Thủy'}]",ctx);assert.strictEqual(find(0),'a');assert.strictEqual(find(1),'z');
vm.runInContext("teams=[{id:'a',name:'Team Thủy'},{id:'b',name:'Team Huyền'},{id:'c',name:'Phòng KD 2 · Khác'}]",ctx);
vm.runInContext("kdAssignTeam(2,'')",ctx);assert.deepStrictEqual(names(),['Team Thủy','Team Huyền','Khác']);
assert.ok(pushed>=3&&saved>=3&&rendered>=3,'ghi + đẩy GAS + vẽ lại');
vm.runInContext("kdCreateTeam(1)",ctx);assert.strictEqual(vm.runInContext('teams[teams.length-1].name',ctx),'Phòng KD 1');
vm.runInContext("teams=teams.slice(0,3)",ctx);
const html=vm.runInContext('_kdDeptPanelHtml_()',ctx);
assert.ok(/Phòng KD 1/.test(html)&&/Phòng KD 2/.test(html)&&/kdAssignTeam\(1,/.test(html)&&/kdAssignTeam\(2,/.test(html)&&/Sửa thành viên/.test(html));
vm.runInContext("teams=[]",ctx);assert.ok(/Tạo team Phòng KD 1/.test(vm.runInContext('_kdDeptPanelHtml_()',ctx)),'chưa có team -> nút tạo');
ctx.currentUser.role='cs';const t0=toasts.length;vm.runInContext("teams=[{id:'a',name:'Team Thủy'}];kdAssignTeam(1,'a')",ctx);assert.strictEqual(vm.runInContext('teams[0].name',ctx),'Team Thủy');assert.ok(toasts.length>t0,'không phải admin -> chặn');
console.log('TAT CA QUA');
