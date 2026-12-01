// Test o tich "Chia quay" cua Bao cao B: _srStoreForBOk_ chi true khi bChiaQuay bat VA khong loc nguon/marketer/...
const fs=require('fs'),vm=require('vm'),assert=require('assert');
const ctx=vm.createContext({}); vm.runInContext(fs.readFileSync(__dirname+'/../js/63-fn-saleincome.js','utf8'),ctx);
function ok(st){ vm.runInContext('var _srState='+JSON.stringify(st),ctx); return vm.runInContext('_srStoreForBOk_()',ctx); }
assert.strictEqual(ok({}),false,'khong tich => khong cong');
assert.strictEqual(ok({bChiaQuay:false,bNguon:[]}),false);
assert.strictEqual(ok({bChiaQuay:true,bNguon:[],bMarketer:[]}),true,'tich => cong');
assert.strictEqual(ok({bChiaQuay:true,bNguon:['FB']}),false,'dang loc nguon => khong cong');
const j13=fs.readFileSync(__dirname+'/../js/13-fn-bpseedofficialonlinetemplate.js','utf8');
assert(/stateKey:'bChiaQuay'[^}]*apply:true/.test(j13),'menu B co o Chia quay (apply)');
console.log('TAT CA QUA');
