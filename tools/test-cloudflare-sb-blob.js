#!/usr/bin/env node
// Test Node cho S2c: Worker tra donPhones tu ban sao Supabase (sbNativeBlobTry). Chay: node tools/test-cloudflare-sb-blob.js -> "ALL SB BLOB WORKER TESTS PASSED".
// fetch + caches.default + dong ho deu la gia; khong goi mang that.
const path = require('path'), crypto = require('crypto'), { pathToFileURL } = require('url');
let fails = 0; const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); fails++; } else console.log('OK   ' + m); };
const GAS = 'https://script.google.com/macros/s/AKFAKE/exec', W = 'https://crm.example.workers.dev/', SB = 'https://sb.example.supabase.co', SEC = 'bi-mat';
(async () => {
  const mod = await import(pathToFileURL(path.join(__dirname, '..', 'cloudflare', 'worker.mjs')).href), worker = mod.default;
  let now = 1_800_000_000_000; Date.now = () => now;
  const store = new Map();
  globalThis.caches = { default: { async match(r) { const e = store.get(r.url); return e ? new Response(e.text, { status: 200, headers: e.headers }) : undefined; },
    async put(r, res) { store.set(r.url, { text: await res.text(), headers: [...res.headers.entries()] }); } } };
  const calls = []; let body, sbFail, rpcHttp;
  const reset = () => { store.clear(); calls.length = 0; sbFail = false; rpcHttp = 200; body = '{"phones":["0900000001"],"saleByPhone":{"0900000001":["lan"]},"orderCountByPhone":{"0900000001":2},"lastDateByPhone":{},"statsByPhone":{"0900000001":{"n":2,"rev":3300000}}}'; };
  globalThis.fetch = async (url, init) => {
    url = String(url); calls.push({ url, init: init || {} });
    if (url.indexOf(SB) === 0) { if (sbFail) throw new Error('mang chet'); if (url.indexOf('/rest/v1/rpc/sb_blob_get') !== -1) return new Response(body, { status: rpcHttp }); }
    return new Response(JSON.stringify({ phones: [], via: 'gas' }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const pending = []; const ctx = { waitUntil: p => pending.push(p) };
  const b64w = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  const mkTok = (u, e) => { const b = b64w(JSON.stringify({ u, e })); return b + '.' + b64w(crypto.createHmac('sha256', SEC).update(b).digest()); };
  const T = mkTok('lan', now + 1e6), TD = mkTok('Demo1', now + 1e6), TX = mkTok('lan', now - 1);
  const env = { GAS_URL: GAS, SESS_SECRET: SEC, SUPABASE_URL: SB + '/', SUPABASE_SERVICE_KEY: 'svc', SB_BLOB: '1', PK_DENY_USERS: 'demo1' };
  const go = async (qs, e) => { const r = await worker.fetch(new Request(W + '?' + qs), e || env, ctx); await Promise.all(pending.splice(0)); return r; };
  const gas = () => calls.filter(c => c.url.indexOf(GAS) === 0), sb = () => calls.filter(c => c.url.indexOf(SB) === 0);
  const viaGas = (r, m) => ok(r.headers.get('x-crm-cache') !== 'NATIVE-BLOB' && r.headers.get('x-crm-cache') !== 'NATIVE-BLOB-HIT' && gas().length >= 1, m + ' -> chuyen GAS');

  // 1) duong chinh
  reset(); let r = await go('action=donPhones&token=' + T), txt = await r.text();
  ok(r.headers.get('x-crm-cache') === 'NATIVE-BLOB' && gas().length === 0 && sb().length === 1, 'MISS: doc Supabase 1 lan, KHONG goi GAS');
  ok(txt === body, 'dan NGUYEN VAN chuoi tu Supabase (khong parse/sua)');
  ok(sb()[0].init.method === 'POST' && sb()[0].init.headers.apikey === 'svc' && sb()[0].init.headers.authorization === 'Bearer svc', 'goi RPC bang service key');
  const sent = JSON.parse(sb()[0].init.body); ok(sent.k === 'donPhones' && sent.max_age_sec === 1200, 'RPC sb_blob_get(k=donPhones, max_age_sec=1200)');
  ok(r.headers.get('access-control-allow-origin') === '*', 'co CORS');
  // 2) cache 30s
  const n0 = calls.length; now += 10000; r = await go('action=donPhones&token=' + T);
  ok(r.headers.get('x-crm-cache') === 'NATIVE-BLOB-HIT' && calls.length === n0, 'trong 30s: HIT, khong goi mang');
  now += 40000; r = await go('action=donPhones&token=' + T); ok(r.headers.get('x-crm-cache') === 'NATIVE-BLOB' && calls.length === n0 + 1, 'het TTL: doc lai Supabase');
  // 3) bien tuy chinh
  reset(); await go('action=donPhones&token=' + T, Object.assign({}, env, { SB_BLOB_MAX_AGE_SEC: '600' }));
  ok(JSON.parse(sb()[0].init.body).max_age_sec === 600, 'SB_BLOB_MAX_AGE_SEC tuy chinh duoc');

  // 4) PHAI VE GAS
  reset(); body = 'null'; r = await go('action=donPhones&token=' + T); viaGas(r, 'RPC tra null (khong co/cu/da huy)');
  reset(); body = '[1,2]'; r = await go('action=donPhones&token=' + T); viaGas(r, 'khong phai doi tuong JSON');
  reset(); body = '{"x":1}'; r = await go('action=donPhones&token=' + T); viaGas(r, 'doi tuong thieu khoa phones');
  reset(); rpcHttp = 500; r = await go('action=donPhones&token=' + T); viaGas(r, 'Supabase HTTP 500');
  reset(); rpcHttp = 404; r = await go('action=donPhones&token=' + T); viaGas(r, 'chua ap schema muc 10 (404)');
  reset(); sbFail = true; r = await go('action=donPhones&token=' + T); viaGas(r, 'loi mang toi Supabase');
  reset(); r = await go('action=donPhones&token=' + T, Object.assign({}, env, { SB_BLOB: '0' })); viaGas(r, 'SB_BLOB=0'); ok(sb().length === 0, 'SB_BLOB=0: khong cham Supabase');
  reset(); const e2 = Object.assign({}, env); delete e2.SB_BLOB; r = await go('action=donPhones&token=' + T, e2); viaGas(r, 'khong dat SB_BLOB (mac dinh TAT)');
  for (const miss of ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY', 'SESS_SECRET']) { reset(); const e3 = Object.assign({}, env); delete e3[miss]; r = await go('action=donPhones&token=' + T, e3); viaGas(r, 'thieu ' + miss); ok(sb().length === 0, 'thieu ' + miss + ': khong cham Supabase'); }
  reset(); r = await go('action=donPhones'); viaGas(r, 'khong co token');
  reset(); r = await go('action=donPhones&token=' + TX); viaGas(r, 'token het han');
  reset(); r = await go('action=donPhones&token=abc.def'); viaGas(r, 'token gia');
  reset(); r = await go('action=donPhones&token=' + TD); viaGas(r, 'tai khoan trong PK_DENY_USERS (demo)');
  reset(); r = await go('action=donPhones&demo=1&token=' + T); viaGas(r, 'co tham so demo');
  reset(); r = await go('action=donPhones&adminKey=x&token=' + T); viaGas(r, 'co adminKey');
  reset(); r = await go('action=donPhones&since=1&token=' + T); viaGas(r, 'co tham so la (since)');
  reset(); r = await go('action=donPhones&token=' + T + '&src=web&ek=1'); ok(r.headers.get('x-crm-cache') === 'NATIVE-BLOB', 'src/ek (tham so he thong) van duoc phep');
  reset(); r = await go('action=customers&token=' + T, Object.assign({}, env, { SB_NATIVE: '0' })); ok(r.headers.get('x-crm-cache') !== 'NATIVE-BLOB' && !sb().some(c => c.url.indexOf('sb_blob_get') !== -1), 'action khac (customers) KHONG dung duong blob');
  reset(); r = await worker.fetch(new Request(W + '?action=donPhones&token=' + T, { method: 'POST', body: '{}' }), env, ctx); ok(!sb().some(c => c.url.indexOf('sb_blob_get') !== -1), 'POST khong dung duong blob');
  // 5) khong lam hong duong customers native
  reset(); const envBoth = Object.assign({}, env, { SB_NATIVE: '1' }); r = await go('action=donPhones&token=' + T, envBoth); ok(r.headers.get('x-crm-cache') === 'NATIVE-BLOB', 'bat ca SB_NATIVE lan SB_BLOB: donPhones van di duong blob');
  if (fails) { console.error(fails + ' test FAIL'); process.exit(1); }
  console.log('ALL SB BLOB WORKER TESTS PASSED');
})();
