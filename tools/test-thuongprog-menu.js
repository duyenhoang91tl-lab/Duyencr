// Menu "Chương trình thưởng" phải có trong Settings và mở thẳng tab prog (full màn hình). Chạy: node tools/test-thuongprog-menu.js
const fs=require('fs'),assert=require('assert');
const nav=fs.readFileSync(__dirname+'/../js/29-sidenav.js','utf8'),j13=fs.readFileSync(__dirname+'/../js/13-fn-bpseedofficialonlinetemplate.js','utf8');
assert(/thuongprog:\s*\{[^}]*f:'openThuongSale'[^}]*arg:'prog'[^}]*admin:true/.test(nav),'ACTS thuongprog');
assert(nav.includes("'act:thuongprog'"),'nhom Settings co act:thuongprog');
const i=j13.indexOf('function openThuongSale('),body=j13.slice(i,j13.indexOf('function closeThuongSale'));
const ctx={_tb:{},currentUser:{role:'admin'},document:{getElementById:()=>null,createElement:()=>({classList:{add(){},remove(){},contains:()=>true}}),body:{appendChild(){},classList:{add(){}}}},_tbHtml_:()=>'x',toast(){}};
const run=a=>{ctx._tb.tab='';new Function('c','with(c){'+body+';openThuongSale('+a+')}')(ctx);return ctx._tb.tab};
assert.strictEqual(run("'prog'"),'prog');assert.strictEqual(run(''),'sale');assert.strictEqual(run("{}"),'sale');
console.log('OK');
