// Test o tich "Chia quay" cua Bao cao B: _srStoreForBOk_ chi true khi bChiaQuay bat VA khong loc nguon/marketer/...
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx=vm.createContext({}); vm.runInContext(fs.readFileSync(__dirname+'/../js/63-fn-saleincome.js','utf8'),ctx);
function ok(st){ vm.runInContext('var _srState='+JSON.stringify(st),ctx); return vm.runInContext('_srStoreForBOk_()',ctx); }
assert.strictEqual(ok({}),false,'khong tich => khong cong');
assert.strictEqual(ok({bChiaQuay:false,bNguon:[]}),false);
assert.strictEqual(ok({bChiaQuay:true,bNguon:[],bMarketer:[]}),true,'tich => cong');
assert.strictEqual(ok({bChiaQuay:true,bNguon:['FB']}),false,'dang loc nguon => khong cong');
const j13=fs.readFileSync(__dirname+'/../js/13-fn-bpseedofficialonlinetemplate.js','utf8');
assert(/id="sr-b-chiaquay"[^;]*onchange="_srState.bChiaQuay=this.checked;_srApply\(\)"/.test(j13),'thanh B co o tich Chia quay (apply)');
assert(!/stateKey:'bChiaQuay'/.test(j13),'khong con trong menu Bo loc');
console.log('TAT CA QUA');
