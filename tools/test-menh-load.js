#!/usr/bin/env node
// Buoc 3 "admin sua noi dung Meo AI menh": cac noi NHAN getKnowledge.menhContent. Chay: node tools/test-menh-load.js
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const R = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const EDIT = { da: { Topaz: 'Topaz do admin sửa.' }, ngoc: {}, chung: {} };
async function ext(name, file) {
  const store = {};
  const ctx = { console, chrome: { storage: { local: { get: (ks, cb) => cb(Object.assign({}, store)), set: o => Object.assign(store, o) } } } };
  ctx.window = ctx; vm.createContext(ctx); vm.runInContext(R(file), ctx);
  const P = ctx.PkMenh, say = () => P.daYNghia(P.daHoi('y nghia topaz')), base = say();
  let calls = 0, resp = { menhContent: EDIT }; const f = async () => { calls++; if (resp === 'ERR') throw new Error('net'); return resp; };
  ok(await P.loadContent(f) === true && /admin sửa/.test(say()) && store.pkMenhContent, name + ': ap noi dung + luu cache');
  await P.loadContent(f); ok(calls === 1, name + ': trong 30 phut khong hoi lai');
  for (const bad of ['ERR', null, {}, { menhContent: [1] }]) { store.pkMenhContent.ts = 0; resp = bad; ok(await P.loadContent(f) === false && /admin sửa/.test(say()), name + ': phan hoi hong ' + JSON.stringify(bad) + ' -> giu cache'); }
  store.pkMenhContent.ts = 0; resp = { menhContent: { da: {}, ngoc: {}, chung: {} } };
  ok(await P.loadContent(f) === true && say() === base, name + ': admin ve mac dinh -> ve ban goc');
}
(async () => {
  await ext('pancake', 'extension-pancake/ai-menh-tinh.js'); await ext('zalo', 'extension-zalo/ai-menh-tinh.js');
  ok(/menhContent: data\.menhContent \|\| null/.test(R('extension-pancake/pancake-background.js')), 'pancake background chuyen tiep menhContent');
  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL MENH-LOAD TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
