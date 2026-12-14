#!/usr/bin/env node
// Ty le chot: DON THUC (moi don 1 lan, tinh cho NGUOI TAO) cho Team / Page; ty le CA NHAN cua sale van tinh ca don chia. Chay HAM THAT _srCloseRateSections_.
const fs=require('fs'),path=require('path'),vm=require('vm');
const src=fs.readFileSync(path.join(__dirname,'..','gas_v13.js'),'utf8');
let fail=0; const ok=(c,m)=>{ if(!c){console.log('FAIL:',m);fail++;} else console.log('ok  :',m); };
const ctx={console,Date,JSON,Math,parseInt,parseFloat,isNaN,String,Object,Array,RegExp,Number,Logger:{log(){}}};
vm.createContext(ctx); vm.runInContext(src,ctx);
const D='2026-10-15';
// Hoa 100 tuong tac, Mai 100 — 1 Page 'P1' khop kenh 'K1'
ctx.__rows=[[D,'P1','Page 1','Hoa',0,0,100,0,0,0,0,0,0],[D,'P1','Page 1','Mai',0,0,100,0,0,0,0,0,0]];
vm.runInContext(`_pkStatsRowsMemo_=function(){return __rows;};readPancakePageMap_=function(){return {P1:'K1'};};readPancakeMap_=function(){return {};};
 _hiddenPageSaleSets_=function(){return {channels:[],sales:[]};};_userAliasGroups_=function(){return {};};readSaleDirectory_=function(){return {list:[],byName:{}};};_pkReportMemoCache_=null;_pkStatsRowsMemoCache_=null;`,ctx);
// 4 don that: 2 don do Hoa tao va ban chung voi Mai, 1 don Hoa tao ban rieng, 1 don Mai tao ban rieng
ctx.__norm=[
 {kenhBan:'K1',dateStr:'15/10/2026',saleBanRaw:'Hoa, Mai',creatorRaw:'Hoa'},
 {kenhBan:'K1',dateStr:'15/10/2026',saleBanRaw:'Hoa, Mai',creatorRaw:'Hoa'},
 {kenhBan:'K1',dateStr:'15/10/2026',saleBanRaw:'Hoa',creatorRaw:'Hoa'},
 {kenhBan:'K1',dateStr:'15/10/2026',saleBanRaw:'Mai',creatorRaw:'Mai'},
 {kenhBan:'K1',dateStr:'15/10/2026',saleBanRaw:'Hoa',creatorRaw:'AdminKhongPhaiSale'}];
ctx.__f={dateFrom:'2026-10-15',dateTo:'2026-10-15'};
const r=vm.runInContext('_srCloseRateSections_(__norm,__f)',ctx);
const by={}; r.saleCloseRate.forEach(x=>by[x.name]=x);
ok(by.Hoa.closed===4&&by.Mai.closed===3,'ca nhan: tinh ca don chia (Hoa 4 = 2 chung + 2 rieng, Mai 3)');
ok(by.Hoa.closedReal===3&&by.Mai.closedReal===1,'don thuc theo NGUOI TAO: Hoa tao 3, Mai tao 1');
ok(r.saleCloseRate.length===2,'nguoi tao khong phai sale khong sinh dong moi');
ok(by.Hoa.closeRate===4&&by.Mai.closeRate===3,'ty le ca nhan khong doi: Hoa 4/100 = 4%, Mai 3/100 = 3%');
const pg=r.saleCloseByPage; const hoa=pg.rows.find(x=>x.name==='Hoa');
ok(hoa.perPage.K1.closedReal===3&&hoa.total.closedReal===3&&hoa.perPage.K1.closed===4,'sale x page: o co closed (chia) + closedReal (thuc)');
ok(pg.pageReal.K1&&pg.pageReal.K1.closed===5&&pg.pageReal.K1.held===200&&pg.pageReal.K1.rate===2.5,'Page: 5 don THUC / 200 tuong tac = 2.5% (khong cong don chia: ca nhan cong lai la 7)');
console.log(fail?('\n'+fail+' FAIL'):'\nALL PASS'); process.exit(fail?1:0);
