#!/usr/bin/env node
// Team / Page dung DON THUC (nguoi tao, khong don chia); ty le ca nhan van tinh don chia. Chay: node tools/test-real-orders-team-page.js
const fs=require('fs'),vm=require('vm'),path=require('path');
const j11=fs.readFileSync(path.join(__dirname,'..','js/11-fn-srload.js'),'utf8');
const fn=n=>{const i=j11.indexOf('function '+n+'(');let d=0;for(let k=j11.indexOf('{',i);k<j11.length;k++){if(j11[k]=='{')d++;else if(j11[k]=='}'&&!--d)return j11.slice(i,k+1);}};
let fail=0;const ok=(c,m)=>{if(!c){fail++;console.log('FAIL:',m);}else console.log('ok  :',m);};
const c={esc:x=>String(x),_srKdScopeRows_:r=>r};vm.createContext(c);
vm.runInContext(['_srRealClosed_','_srCloseRateAvg_','_srPageTotals_'].map(fn).join('\n'),c);
// 2 sale: ca nhan (shared) Hoa 4, Mai 3 = 7 ; don thuc Hoa 3, Mai 1 = 4
const rows=[{name:'Hoa',held:100,closed:4,closedReal:3},{name:'Mai',held:100,closed:3,closedReal:1}];
const a=c._srCloseRateAvg_(rows);
ok(a.closed===4&&a.held===200&&a.avg===2,'TB cac sale = don thuc 4 / 200 = 2% (khong phai 7/200 = 3.5%)');
const old=c._srCloseRateAvg_([{name:'Hoa',held:100,closed:4},{name:'Mai',held:100,closed:3}]);
ok(old.closed===7,'du lieu cu chua co closedReal -> roi ve closed (khong vo)');
ok(c._srRealClosed_([{closed:5,closedReal:2},{closed:1}])===6,'thieu closedReal o 1 dong -> dung closed ca nhom (khong tron 2 kieu)');
const scbp={pages:[{kenhBan:'K1',pageName:'P1'}],pageReal:{K1:{held:200,closed:5,rate:2.5}},rows:[
 {name:'Hoa',perPage:{K1:{held:100,closed:4,closedReal:3}},total:{held:100,closed:4,closedReal:3}},
 {name:'Mai',perPage:{K1:{held:100,closed:3,closedReal:1}},total:{held:100,closed:3,closedReal:1}}]};
const T=c._srPageTotals_(scbp);
ok(T.pages[0].closed===5&&T.pages[0].rate===2.5&&T.all.closed===5,'Page: 5 don thuc / 200 = 2.5% (khong cong don chia = 7)');
const K=c._srPageTotals_(scbp,[scbp.rows[0]]);
ok(K.pages[0].closed===3&&K.all.closed===3,'nhom nguoi (vd PKD): cong don do HO TAO (3), khong phai 4');
const legacy=c._srPageTotals_({pages:scbp.pages,rows:[{name:'Hoa',perPage:{K1:{held:100,closed:4}},total:{held:100,closed:4}}]});
ok(legacy.pages[0].closed===4,'du lieu cu khong co pageReal/closedReal -> nhu cu');
const src=j11; ok(/Số đơn của team = đơn thực theo NGƯỜI TẠO/.test(src)&&/orders = closed;\s+\/\/ đơn thực theo NGƯỜI TẠO/.test(src),'team + phong chung: so don = don thuc theo nguoi tao');
console.log(fail?('\n'+fail+' FAIL'):'\nALL PASS');process.exit(fail?1:0);
