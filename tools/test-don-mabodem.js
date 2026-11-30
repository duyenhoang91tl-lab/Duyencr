#!/usr/bin/env node
// Test 7c-1: _donConvertRows_ doc cot R "mã bộ đếm" (index 17) thanh obj.maBoDem. Thieu cot R (Supabase 17 cot) -> ''.
const fs=require('fs'),vm=require('vm'),path=require('path');
const ok=(c,m)=>{if(!c){console.error('FAIL: '+m);process.exit(1);}};
const ctx={console,Date,JSON,Math,Object,Array,String,Number,parseInt,isNaN,isFinite,Logger:{log(){}},
 PropertiesService:{getScriptProperties:()=>({getProperty:()=>null,setProperty(){},getProperties:()=>({})})},
 CacheService:{getScriptCache:()=>({get:()=>null,put(){},putAll(){},remove(){},removeAll(){}})},
 ContentService:{MimeType:{JSON:'json'},createTextOutput:s=>({setMimeType(){return this;},getContent:()=>s})},Utilities:{getUuid:()=>'x'}};
vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','gas_v13.js'),'utf8'),ctx);
const row=(r)=>{const a=new Array(20).fill('');a[1]='01/11/2026';a[3]='Khach';a[4]='0900000001';a[2]='anhNP1999';Object.assign(a,r);return a;};
let o=ctx._donConvertRows_([row({17:'  BD123 '})],2,'').items[0].obj;
ok(o.maBoDem==='BD123','trim ma bo dem: '+o.maBoDem);
o=ctx._donConvertRows_([row({})],2,'').items[0].obj;
ok(o.maBoDem==='','thieu cot R -> rong');
const short=row({}).slice(0,17);
o=ctx._donConvertRows_([short],2,'').items[0].obj;
ok(o.maBoDem==='','hang 17 cot (Supabase) -> rong');
console.log('ALL DON-MABODEM TESTS PASSED');
