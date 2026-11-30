#!/usr/bin/env node
// Test 7c-3: _commCloseCompute_ (gas/34c_CommClose.gs) — chot ky tu dong hoa hong tung don (maBoDem), tru lai don hoan, chong tra trung, carry.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exit(1);}};
const ctx={console,Math,Number,isFinite,JSON,String,Object,Array};vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname,'..','gas','34c_CommClose.gs'),'utf8'),ctx);
const C=a=>ctx._commCloseCompute_(a);
const L=(id,sale,date,c)=>({orderId:id,sale:sale,date:date,commission:c});
const base={period:'2026-10',todayYmd:'2026-11-03',ledger:[],closed:[],excluded:{}};
// 1) ky chua ket thuc
let r=C(Object.assign({},base,{todayYmd:'2026-10-20',lines:[L('A','An','2026-10-05',100)]}));ok(!r.ok&&r.code==='OPEN','ky dang mo -> chua chot');
// 2) chot binh thuong + dedupe + thieu ma
r=C(Object.assign({},base,{lines:[L('A','An','2026-10-05',100000),L('A','An','2026-10-05',100000),L('B','An','2026-10-09',50000),L('','An','2026-10-09',70000),L('C','Binh','2026-09-30',90000)]}));
ok(r.ok&&r.dup===1&&r.noCode===1,'dup/noCode');
ok(r.settle.sales.An.commission===150000&&r.settle.sales.An.payable===150000,'An tra 150k (A,B)');
ok(!r.settle.sales.Binh,'don thang 9 khong vao ky 10');
ok(r.rows.length===2&&r.rows.every(x=>x.type==='pay'&&x.period==='2026-10'),'2 dong pay');
// 3) da chot roi
r=C(Object.assign({},base,{lines:[L('A','An','2026-10-05',1)],closed:[{period:'2026-10',carryOut:{}}]}));ok(!r.ok&&r.code==='CLOSED','khong chot lai ky da chot');
// 4) don da pay o ky khac -> khong tra 2 lan
r=C(Object.assign({},base,{period:'2026-11',todayYmd:'2026-12-02',lines:[L('A','An','2026-11-02',100000)],ledger:[{orderId:'A',sale:'An',period:'2026-10',type:'pay',amount:100000}]}));
ok(r.ok&&!(r.settle.sales.An&&r.settle.sales.An.commission),'4) don da pay o ky truoc thi khong tra lai o ky sau');
// 5) hoan sau khi da tra: don A (ky 10, da pay 100k) nay Hoan, khong con trong lines ky 11 -> tru lai 100k, carry am
r=C({period:'2026-11',todayYmd:'2026-12-02',lines:[L('N','An','2026-11-05',30000)],ledger:[{orderId:'A',sale:'An',period:'2026-10',type:'pay',amount:100000}],closed:[{period:'2026-10',carryOut:{}}],excluded:{A:true}});
ok(r.ok&&r.settle.sales.An.clawback===-100000&&r.settle.sales.An.commission===30000,'tru lai 100k, tra 30k');
ok(r.settle.sales.An.net===-70000&&r.settle.sales.An.payable===0&&r.settle.sales.An.carryOut===-70000,'net am -> payable 0, carryOut -70k');
ok(r.rows.some(x=>x.type==='claw'&&x.orderId==='A'&&x.amount===-100000),'ghi dong claw');
// 6) ky sau nhan carryIn tu ky truoc
r=C({period:'2026-12',todayYmd:'2027-01-02',lines:[L('M','An','2026-12-05',200000)],ledger:[],closed:[{period:'2026-10',carryOut:{}},{period:'2026-11',carryOut:{An:-70000}}],excluded:{}});
ok(r.ok&&r.prevPeriod==='2026-11'&&r.settle.sales.An.net===130000,'carryIn -70k -> net 130k');
// 7) don trong lines nhung nay da Hoan (B cache cu) -> khong tra
r=C(Object.assign({},base,{lines:[L('A','An','2026-10-05',100000)],excluded:{A:true}}));ok(r.ok&&!(r.settle.sales.An&&r.settle.sales.An.commission),'don nay da hoan -> khong tra');
// 8) clawback chi 1 lan
r=C({period:'2026-12',todayYmd:'2027-01-02',lines:[],ledger:[{orderId:'A',sale:'An',period:'2026-10',type:'pay',amount:100000},{orderId:'A',sale:'An',period:'2026-11',type:'claw',amount:-100000}],closed:[],excluded:{A:true}});
ok(r.ok&&!(r.settle.sales.An&&r.settle.sales.An.clawback),'da tru roi khong tru lan 2');
// 9) don da tra, KHONG hoan -> khong tru
r=C({period:'2026-11',todayYmd:'2026-12-02',lines:[],ledger:[{orderId:'A',sale:'An',period:'2026-10',type:'pay',amount:100000}],closed:[],excluded:{}});
ok(r.ok&&!(r.settle.sales.An&&r.settle.sales.An.clawback)&&r.rows.length===0,'don khong hoan -> khong tru');
ok(!C(Object.assign({},base,{period:'x',lines:[]})).ok,'ky sai dinh dang');
console.log('ALL COMM-CLOSE-API TESTS PASSED');
