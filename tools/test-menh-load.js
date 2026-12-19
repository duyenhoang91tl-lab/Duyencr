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
  {
    const src = R('js/38-pro-dock.js'), a = src.indexOf('// 💎 Ý nghĩa đá/ngọc admin sửa'), b = src.indexOf('function proDockEnsure_(){');
    const ls = {}; let n = 0, resp = { menhContent: EDIT };
    const ctx = { gsUrl: 'http://gas', localStorage: { getItem: k => ls[k] || null, setItem: (k, v) => { ls[k] = v; } }, fetch: async () => { n++; if (resp === 'ERR') throw new Error('net'); return { json: async () => resp }; } };
    vm.createContext(ctx); vm.runInContext(R('js/79-b-menh-tinh.js') + '\n' + src.slice(a, b), ctx);
    const say = () => vm.runInContext("menhDaYNghia_(menhDaHoi_('y nghia topaz'))", ctx);
    ok(await ctx.proMenhContentLoad_() === true && /admin sửa/.test(say()), 'web: ap noi dung');
    await ctx.proMenhContentLoad_(); ok(n === 1, 'web: trong 30 phut khong hoi lai');
    ls.ome_menh_content = JSON.stringify({ ts: 1, v: EDIT }); resp = 'ERR';
    ok(await ctx.proMenhContentLoad_() === false && /admin sửa/.test(say()), 'web: mang loi -> giu cache');
    ok(/function proDockEnsure_\(\)\{[\s\S]{0,200}proMenhContentLoad_\(\)/.test(src), 'web: mo Tro ly AI thi nap');
  }
  ok(/localStorage\.removeItem\('ome_menh_content'\)/.test(R('js/37-fn-configpage.js')), 'cau hinh: luu xong bo cache');
  {
    const h = R('viettat.html'), a = h.indexOf('async function mhLoadContent()'), b = h.indexOf('async function giaPosLoad()');
    const ls = {}; let n = 0, resp = { menhContent: EDIT };
    const ctx = { GAS: 'http://gas', ls: (k, v) => (v === undefined ? ls[k] || '' : (ls[k] = v)), getJson: async () => { n++; if (resp === 'ERR') throw new Error('net'); return resp; }, window: { addEventListener() {} } };
    vm.createContext(ctx); vm.runInContext(R('js/79-b-menh-tinh.js') + '\n' + h.slice(a, b), ctx);
    const say = () => vm.runInContext("menhDaYNghia_(menhDaHoi_('y nghia topaz'))", ctx);
    await ctx.mhLoadContent(); ok(/admin sửa/.test(say()), 'viettat: ap noi dung'); await ctx.mhLoadContent(); ok(n === 1, 'viettat: trong 30 phut khong hoi lai');
    ls.vt_menh_content = JSON.stringify({ ts: 1, v: EDIT }); resp = 'ERR'; await ctx.mhLoadContent(); ok(/admin sửa/.test(say()), 'viettat: mang loi -> giu cache');
    const c2 = Object.assign({}, ctx); vm.createContext(c2); vm.runInContext(R('js/79-b-menh-tinh.js') + '\n' + h.slice(a, b), c2);
    await c2.mhLoadContent(); ok(/admin sửa/.test(vm.runInContext("menhDaYNghia_(menhDaHoi_('y nghia topaz'))", c2)), 'viettat: mo lai app khi mat mang -> van ap ban cache');
    ok(/addEventListener\('load', function \(\) \{ mhLoadContent\(\)/.test(h), 'viettat: goi khi tai trang');
  }
  console.log(fails ? '\n' + fails + ' FAIL' : '\nALL MENH-LOAD TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
