#!/usr/bin/env node
// Test Node cho S1b-2: Worker doc customers FULL thang Supabase (sbNativeCustomersTry). Chay: node tools/test-cloudflare-sb-native.js -> "ALL SB NATIVE CUSTOMERS TESTS PASSED".
// fetch + caches.default + dong ho deu la gia; khong goi mang that.
const path = require('path'), crypto = require('crypto'), { pathToFileURL } = require('url');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const GAS = 'https://script.google.com/macros/s/AKFAKE/exec', W = 'https://crm.example.workers.dev/', SB = 'https://sb.example.supabase.co', SEC = 'bi-mat';
(async () => {
  const mod = await import(pathToFileURL(path.join(__dirname, '..', 'cloudflare', 'worker.mjs')).href), worker = mod.default;
  let now = 1_800_000_000_000; Date.now = () => now;
  const store = new Map();
  globalThis.caches = { default: { async match(r) { const e = store.get(r.url); return e ? new Response(e.text, { status: 200, headers: e.headers }) : undefined; },
    async put(r, res) { store.set(r.url, { text: await res.text(), headers: [...res.headers.entries()] }); } } };
  const calls = []; let acl, st, rows, sbFail = null, stateHttp = 200, rpcHttp = 200;
  const reset = () => { mod.sbAclClear && mod.sbAclClear(); acl = { staff: ['lan', 'hoa'], full: ['lan'] }; store.clear(); calls.length = 0; sbFail = null; stateHttp = 200; rpcHttp = 200;
    st = { care_full_ok: true, updated_at: new Date(now - 60000).toISOString(), care_status: { tree: [1] } }; rows = '[{"phone":"0900000001","cs":"Lan"},{"phone":"0900000002","cs":""}]'; };
  globalThis.fetch = async (url, init) => {
    url = String(url); calls.push({ url, init: init || {} });
    if (url.indexOf(SB) === 0) {
      if (sbFail) throw new Error('mang chet');
      if (url.indexOf('/rest/v1/rpc/sb_blob_get') !== -1) return new Response(JSON.stringify(acl), { status: 200 });
      if (url.indexOf('/rest/v1/sb_state') !== -1) return new Response(JSON.stringify(st ? [st] : []), { status: stateHttp });
      if (url.indexOf('/rest/v1/rpc/sb_care_full') !== -1) return new Response(rows, { status: rpcHttp });
    }
    return new Response(JSON.stringify({ rows: [], via: 'gas' }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  const pending = []; const ctx = { waitUntil: p => pending.push(p) };
  const b64w = b => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_');
  const mkTok = (u, e) => { const b = b64w(JSON.stringify({ u, e })); return b + '.' + b64w(crypto.createHmac('sha256', SEC).update(b).digest()); };
  const T = mkTok('lan', now + 1e6), TD = mkTok('Demo1', now + 1e6), TX = mkTok('lan', now - 1);
  const env = { GAS_URL: GAS, SESS_SECRET: SEC, SUPABASE_URL: SB + '/', SUPABASE_SERVICE_KEY: 'svc', SB_NATIVE: '1', PK_DENY_USERS: 'demo1' };
  const go = async (qs, e) => { const r = await worker.fetch(new Request(W + '?' + qs), e || env, ctx); await Promise.all(pending.splice(0)); return r; };
  const gas = () => calls.filter(c => c.url.indexOf(GAS) === 0), sb = () => calls.filter(c => c.url.indexOf(SB) === 0 && c.url.indexOf('sb_blob_get') === -1);

  // 1) duong chinh: MISS -> doc Supabase, KHONG goi GAS, dinh dang {rows, careStatus}, dung key service
  reset(); let r = await go('action=customers&token=' + T), j = JSON.parse(await r.text());
  ok(r.headers.get('x-crm-cache') === 'NATIVE' && gas().length === 0 && sb().length === 2, 'native: khong goi GAS, 2 lan goi Supabase');
  ok(j.rows.length === 2 && j.rows[0].cs === 'Lan' && JSON.stringify(j.careStatus) === '{"tree":[1]}', 'dinh dang {rows, careStatus}');
  ok(sb().every(c => c.init.headers.apikey === 'svc' && c.init.headers.authorization === 'Bearer svc'), 'dung service key');
  ok(sb().some(c => c.url === SB + '/rest/v1/rpc/sb_care_full' && c.init.method === 'POST'), 'goi RPC sb_care_full');
  ok(r.headers.get('access-control-allow-origin') === '*', 'co CORS');
  // 2) cache: trong TTL -> HIT khong goi gi; het TTL -> doc lai
  const n0 = sb().length; now += 5000; r = await go('action=customers&token=' + T);
  ok(r.headers.get('x-crm-cache') === 'NATIVE-HIT' && sb().length === n0, 'trong 15s: HIT, khong goi mang');
  now += 20000; st.updated_at = new Date(now - 1000).toISOString(); r = await go('action=customers&token=' + T);
  ok(r.headers.get('x-crm-cache') === 'NATIVE' && sb().length === n0 + 2, 'het TTL: doc lai Supabase');
  // 3) careStatus null -> null
  reset(); st.care_status = null; j = JSON.parse(await (await go('action=customers&token=' + T)).text()); ok(j.careStatus === null, 'careStatus null');
  // 4) cac truong hop PHAI ve GAS (khong cache native, khong loi)
  const toGas = async (label, qs, e) => { const n = gas().length; const x = await go(qs, e); const g = gas().length; ok(g === n + 1, label + ': phai ve GAS (' + g + ' vs ' + n + ')'); return x; };
  reset(); st.care_full_ok = false; await toGas('cong dong', 'action=customers&token=' + T);
  reset(); st.updated_at = new Date(now - 16 * 60000).toISOString(); await toGas('cong cu > 15 phut', 'action=customers&token=' + T);
  reset(); st = null; await toGas('khong co dong sb_state', 'action=customers&token=' + T);
  reset(); st.updated_at = 'rac'; await toGas('updated_at rac', 'action=customers&token=' + T);
  reset(); rows = '{"error":"x"}'; await toGas('RPC tra khong phai mang', 'action=customers&token=' + T);
  reset(); rpcHttp = 500; await toGas('RPC 500', 'action=customers&token=' + T);
  reset(); stateHttp = 401; await toGas('sb_state 401', 'action=customers&token=' + T);
  reset(); sbFail = true; await toGas('Supabase chet', 'action=customers&token=' + T);
  reset(); await toGas('delta (since)', 'action=customers&since=2026-01-01T00:00:00.000Z&token=' + T);
  reset(); await toGas('co demo', 'action=customers&demo=x&token=' + T);
  reset(); await toGas('token het han', 'action=customers&token=' + TX);
  reset(); await toGas('khong token', 'action=customers');
  reset(); await toGas('user demo bi chan', 'action=customers&token=' + TD);
  reset(); await toGas('SB_NATIVE tat', 'action=customers&token=' + T, Object.assign({}, env, { SB_NATIVE: '' }));
  reset(); await toGas('thieu SUPABASE_URL', 'action=customers&token=' + T, Object.assign({}, env, { SUPABASE_URL: '' }));
  reset(); { const n = sb().length; await go('action=orders&token=' + T); ok(sb().length === n, 'action khac customers khong dung Supabase'); }
  // 5) POST khong bao gio native
  reset(); { const rr = await worker.fetch(new Request(W + '?action=customers&token=' + T, { method: 'POST', body: '{}' }), env, ctx); ok(sb().length === 0 && rr.status === 200, 'POST chuyen thang'); }
  // 6) rollback: cong mo lai thi native chay lai (khong ket o trang thai loi)
  reset(); st.care_full_ok = false; await go('action=customers&token=' + T); st.care_full_ok = true; now += 20000; st.updated_at = new Date(now - 1000).toISOString();
  r = await go('action=customers&token=' + T); ok(r.headers.get('x-crm-cache') === 'NATIVE', 'cong mo lai -> native lai');
  // 7) QUYEN (2026-11-30): nguoi bi GAS loc pham vi (co trong staff, khong co trong full) phai ve GAS, ke ca khi ban cache dung chung dang nong
  const TH = mkTok('hoa', now + 3e6), TL = mkTok('lan', now + 3e6), TT = mkTok('khachtest', now + 3e6);
  reset(); await toGas('bi gioi han pham vi', 'action=customers&token=' + TH);
  reset(); await toGas('khong co trong danh sach', 'action=customers&token=' + TT, Object.assign({}, env, { PK_DENY_USERS: '' }));
  reset(); st.updated_at = new Date(now - 1000).toISOString(); r = await go('action=customers&token=' + TL); ok(r.headers.get('x-crm-cache') === 'NATIVE', 'nguoi xem tat ca: native');
  r = await go('action=customers&token=' + TH); ok(r.headers.get('x-crm-cache') !== 'NATIVE-HIT' && (await r.text()).indexOf('0900000001') === -1, 'cache native nong khong den nguoi bi gioi han');
  reset(); acl = null; await toGas('chua co danh sach quyen', 'action=customers&token=' + TL);
  console.log('ALL SB NATIVE CUSTOMERS TESTS PASSED');
})().catch(e => { console.error(e); process.exit(1); });
