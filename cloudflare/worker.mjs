// Duyen AI CRM — Cloudflare Worker CACHE phia truoc Google Apps Script (GAS). Chay duoc tren goi FREE.
// Muc dich: giam so lan goi vao Apps Script voi cac action DOC ma NHIEU may cung doc 1 du lieu (FULL khach, don hang, bao cao, bang gia...).
// KHONG doi gi o GAS/index.html/extension: chi doi dia chi backend (gsUrl / ome_gas_url / gasUrl) sang URL cua Worker. Lui = doi lai dia chi GAS.
// Cau hinh: bien moi truong GAS_URL = URL /exec cua Web App (Worker -> Settings -> Variables). DISABLED=1 -> chi chuyen tiep, khong cache.
//
// QUY TAC AN TOAN (co test trong tools/test-cloudflare-worker.js):
//  - CHI cache GET cua cac action trong bang TTL_SEC ben duoi. Moi thu khac (POST, action ghi, lookup, reminders, users, getSetting, assign, ...) chuyen thang.
//  - Request co tham so `demo` hoac `adminKey` -> chuyen thang, KHONG cache (khong tron du lieu giua nguoi dung / khong luu khoa).
//  - customers co `since` (delta, moi may moi gia tri khac, ~3 giay/lan) -> chuyen thang. Chi cache customers FULL (khong since).
//  - Khong bao gio cache phan hoi loi ({"error":...}) hoac khong phai JSON, hoac > MAX_CACHE_BYTES.
//  - Origin loi / sap: neu con ban cu (<= STALE_MAX_SEC) thi tra ban cu (x-crm-cache: STALE) thay vi bao loi.
//  - Khoa cache = URL goc + tham so da SAP XEP (moi tham so deu nam trong khoa: khac tham so = khac muc cache).
// SWR (2026-10-10): ban het han thi tra ngay + lam moi nen; request cung luc cung khoa duoc gop thanh 1 lan goi GAS (trong 1 isolate Worker). Goi free: 100.000 request/ngay (tinh ca request trung cache).
const TTL_SEC = {
  // doc chung, doi thuong xuyen — cache ngan
  customers: 15, orders: 15, careLeads: 15,
  // 2026-12-19: cskhDuyenLite (~134k SDT lite {name,tier}, GAS tinh 16-22 s) TTL 15 s -> cua so SWR chi 60 s trong khi may khach chi keo lai moi 10 phut => LAN NAO CUNG "MISS" 16-22 s
  // (ban chan doan 4G cua Duyen). Nguon nay doi cham va may khach da hien tu IndexedDB truoc nen 150 s la du tuoi; x SWR_FACTOR(4)=600 s = STALE_MAX_SEC: nguoi thu 2 tro di trong 10 phut nhan ngay.
  cskhDuyenLite: 150,
  // 2026-10-26 (app Android bao 502/404 o cac action NANG): donPhones doc ca sheet "du lieu don" (5 map theo SDT, GIONG HET cho moi nguoi — GAS khong loc theo user)
  // va staffOverview (ho so nhan vien, nang) truoc day khong qua cache nen MOI may moi nhip dong bo deu bat Apps Script tinh lai -> qua tai -> 502/404. Nay co cache + SWR + STALE.
  donPhones: 30, staffOverview: 60,
  // bao cao / danh muc nhom — GAS tinh lau, nhieu nguoi cung xem
  salesReportA: 60, salesReportB: 60, salesReportC: 60, saleKpiReport: 60, failedOrderReport: 60, careLeadReport: 60, kpiReport: 60,
  mktChecklist: 60, salesReportOptions: 60, pancakeReport: 60, pancakeSdtReport: 60, dashboard: 60,
  teams: 60, mktTeams: 60, saleDirectory: 60, saleGroups: 60, pancakeNameMap: 60, pancakePageMap: 60,
  followUpTemplates: 60, messageTemplates: 60, aiExamples: 60,
  // danh muc gia / khuyen mai — it doi
  priceCatalogFlat: 120, priceCatalogTree: 120, ctkmCatalog: 120
};
// Action GAS chan theo phan quyen (vai tro/bo phan) -> KHONG duoc dung chung cache giua cac nguoi (neu khong nguoi bi chan van doc duoc ban cache cua nguoi khac).
// Khoa cache them user trong token; khong co SESS_SECRET (khong xac thuc duoc token) thi khong cache.
export const GATED_ACTIONS = ['salesReportA', 'salesReportB', 'salesReportC', 'saleKpiReport', 'failedOrderReport', 'careLeadReport', 'kpiReport', 'mktChecklist', 'pancakeReport', 'pancakeSdtReport', 'customers', 'orders', 'careLeads', 'cskhDuyenLite', 'staffOverview'];   // staffOverview: GAS kiem quyen xem so lieu theo nguoi xem (_profScope_) -> khoa cache theo user
export function tokenUser(tok) {
  try {
    tok = String(tok || ''); const i = tok.indexOf('.'); if (i < 1) return '';
    const raw = atob(tok.slice(0, i).replace(/-/g, '+').replace(/_/g, '/'));
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    return p && p.u ? String(p.u) : '';
  } catch (e) { return ''; }
}
const STALE_MAX_SEC = 600;
// STALE-WHILE-REVALIDATE (2026-10-10, giam lag): ban cache vua het han thi tra NGAY ban cu (x-crm-cache: SWR) va lam moi o nen,
// thay vi bat nguoi dung cho GAS (vai giay -> hang chuc giay voi bao cao/orders/cskhDuyenLite lon). Cua so SWR = ttl x SWR_FACTOR
// (toi da STALE_MAX_SEC): orders/customers 15s -> toi da 60s cu; bao cao 60s -> 240s; bang gia 120s -> 480s. Qua cua so thi cho ban moi nhu cu.
const SWR_FACTOR = 4;
const _inflight = new Map();   // khoa cache -> { p, at }: Promise lam moi dang chay (gop nhieu request cung luc thanh 1 lan goi GAS, trong cung isolate)
// 2026-11-29 SUA LOI 502 LAN SANG NGUOI KHAC. Do that: customers qua Worker tra 502 {"error":"Khong ket noi duoc GAS: This promise was created by a request that has since ended, so it can never settle..."}
// → CRM tu lui ve Apps Script TRUC TIEP ca phien (customers 5,3 s, orders 9 s, cskhDuyenLite 13 s thay vi HIT vai ms).
// NGUYEN NHAN GOC: Promise trong _inflight duoc tao boi request A nhung request B (cung khoa, cung isolate) await chung. Neu A bi huy (khach dong app / tai lai trang giua luc keo GAS) thi runtime Workers huy luon
// cong viec cua A → Promise khong bao gio xong → B nhan loi tren, VA muc _inflight khong bao gio bi xoa (p.then(done) khong chay) nen MOI request sau cung khoa deu bi nhiem cho toi khi isolate bi thu hoi.
// Cach sua 3 lop: (1) giu request song cho toi khi lam moi xong (ctx.waitUntil) de A bi huy van chay tiep; (2) muc _inflight qua INFLIGHT_MAX_MS thi bo, tu lam moi; (3) nguoi ghep (B) gap loi "request da ket thuc" thi tu goi GAS RIENG, khong tra 502.
export const INFLIGHT_MAX_MS = 25000;
export const isCrossRequestErr = (e) => /promise was created by a request that has since ended|can never settle|cross_request/i.test(String((e && e.message) || e || ''));
const MAX_CACHE_BYTES = 8 * 1024 * 1024;
const NO_CACHE_PARAMS = ['demo', 'adminKey'];
// Tham so KHONG dua vao khoa cache (van chuyen tiep cho GAS): web client gan token phien + src cho moi request (buoc 3b bao mat) -> neu dua vao khoa thi moi nguoi 1 cache rieng, mat tac dung cache dung chung.
const KEY_IGNORE_PARAMS = ['token', 'src', 'ek'];

function cors(res) {
  const h = new Headers(res.headers);
  h.set('access-control-allow-origin', '*');
  h.set('access-control-allow-methods', 'GET, POST, OPTIONS');
  h.set('access-control-allow-headers', '*');
  h.set('access-control-expose-headers', 'x-crm-cache');
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
function mark(res, note) {
  const h = new Headers(res.headers); h.set('x-crm-cache', note);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
}
const jsonRes = (obj, status) => new Response(JSON.stringify(obj), { status: status || 200, headers: { 'content-type': 'application/json; charset=utf-8' } });

// Tra { ttl } neu request nay duoc phep cache, nguoc lai { why } (ly do chuyen thang).
export function cachePolicy(method, params) {
  if (method !== 'GET') return { why: 'method' };
  for (const k of NO_CACHE_PARAMS) if (params.has(k)) return { why: 'private-param' };
  const action = params.get('action') || '';
  const ttl = Object.prototype.hasOwnProperty.call(TTL_SEC, action) ? TTL_SEC[action] : 0;
  if (!ttl) return { why: 'action' };
  if (action === 'customers' && params.has('since')) return { why: 'delta' };
  return { ttl: ttl };
}
export function cacheKeyUrl(requestUrl) {
  const u = new URL(requestUrl);
  const pairs = []; u.searchParams.forEach((v, k) => { if (KEY_IGNORE_PARAMS.indexOf(k) === -1) pairs.push([k, v]); });
  pairs.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : (a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : 0));
  const k = new URL(u.origin + u.pathname); pairs.forEach(p => k.searchParams.append(p[0], p[1]));
  return k.toString();
}
export function isGoodJson(text) {
  if (!text || text.length > MAX_CACHE_BYTES) return false;
  let o; try { o = JSON.parse(text); } catch (e) { return false; }
  if (o === null || typeof o !== 'object') return false;
  if (!Array.isArray(o) && Object.prototype.hasOwnProperty.call(o, 'error')) return false;
  return true;
}

async function passThrough(request, originUrl, note) {
  const init = { method: request.method, redirect: 'follow' };
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    init.body = await request.arrayBuffer();
    const ct = request.headers.get('content-type'); if (ct) init.headers = { 'content-type': ct };
  }
  try {
    const r = await fetch(originUrl, init);
    return cors(mark(new Response(r.body, { status: r.status, statusText: r.statusText, headers: r.headers }), note));
  } catch (e) {
    return cors(jsonRes({ error: 'Khong ket noi duoc GAS: ' + String(e && e.message || e) }, 502));
  }
}

// ═══ WEBHOOK PANCAKE -> SUPABASE (them 2026-10-12, docs/PANCAKE-INBOX.md buoc 1) ═══
// Pancake goi POST {worker}/pancake-webhook?key=<PANCAKE_WEBHOOK_KEY> moi khi co su kien (tin nhan moi...). Worker ghi NGUYEN payload
// vao bang Supabase pk_webhook_raw (chua tach tin nhan). NGUYEN NHAN ghi tho truoc: tai lieu Pancake khong mo ta dinh dang webhook,
// nen phai xem mau that roi moi thiet ke bang hoi thoai/tin nhan (buoc 2) — khong doan cau truc roi lam mat du lieu.
// Bien moi truong (dat tren Cloudflare Dashboard, loai Secret): PANCAKE_WEBHOOK_KEY, SUPABASE_URL, SUPABASE_SERVICE_KEY.
// Route nay KHONG dung GAS_URL, KHONG cache, KHONG co CORS (chi may chu Pancake goi). Tinh vao han muc 100.000 request/ngay cua Worker.
const PK_WEBHOOK_PATH = '/pancake-webhook';
const PK_MAX_BODY = 1024 * 1024;
const pkJson = (obj, status) => new Response(JSON.stringify(obj), { status: status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
// So sanh chuoi khong ro ri do dai/vi tri khac nhau (tranh do khoa tung ky tu qua thoi gian phan hoi).
export function pkSafeEqual(a, b) {
  a = String(a == null ? '' : a); b = String(b == null ? '' : b);
  let diff = a.length ^ b.length;
  const n = Math.max(a.length, b.length);
  for (let i = 0; i < n; i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}
// Lay page_id / event_type CHI de loc nhanh (vai cho thuong gap, co the rong). Sai/thieu khong sao vi payload tho van duoc luu day du.
export function pkExtract(p) {
  const o = (p && typeof p === 'object' && !Array.isArray(p)) ? p : {};
  const d = (o.data && typeof o.data === 'object') ? o.data : {};
  const c = (d.conversation && typeof d.conversation === 'object') ? d.conversation : {};
  const pick = (...vals) => { for (const v of vals) if (v != null && typeof v !== 'object' && String(v) !== '') return String(v).slice(0, 100); return ''; };
  return { page_id: pick(o.page_id, d.page_id, c.page_id), event_type: pick(o.event_type, o.type, d.event_type) };
}
// BUOC 4b bao mat: xac thuc token phien (cung dinh dang GAS _sessIssue_: base64url(JSON{u,e}) + '.' + base64url(HMAC-SHA256)) bang bi mat chung SESS_SECRET.
// Dung de Worker KHONG phuc vu cache cho nguoi khong co token hop le (neu khong, bat chan o GAS van bi vong qua cache cua Worker).
export async function verifySessToken(tok, secret) {
  try {
    tok = String(tok || ''); const i = tok.indexOf('.');
    if (i < 1 || !secret) return false;
    const b64 = tok.slice(0, i), sig = tok.slice(i + 1);
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(String(secret)), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
    const mac = new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(b64)));
    let bin = ''; for (const b of mac) bin += String.fromCharCode(b);
    const want = btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    if (!pkSafeEqual(sig.replace(/=+$/, ''), want)) return false;
    const raw = atob(b64.replace(/-/g, '+').replace(/_/g, '/'));
    const p = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    return !!(p && p.u && p.e && p.e > Date.now());
  } catch (e) { return false; }
}
async function pancakeWebhook(request, env) {
  if (!env.PANCAKE_WEBHOOK_KEY) return pkJson({ error: 'Chua cau hinh PANCAKE_WEBHOOK_KEY.' }, 503);
  const url = new URL(request.url);
  if (!pkSafeEqual(url.searchParams.get('key'), env.PANCAKE_WEBHOOK_KEY)) return pkJson({ error: 'Sai khoa.' }, 401);
  const missing = ['SUPABASE_URL', 'SUPABASE_SERVICE_KEY'].filter(k => !env[k]);
  if (missing.length) return pkJson({ error: 'Chua cau hinh: ' + missing.join(', ') }, 503);
  // Chan doan (them 2026-10-12): GET ...&diag=1 thu GHI 1 dong that vao pk_webhook_raw va tra nguyen nhan Supabase (da qua khoa ?key=).
  // NGUYEN NHAN GOC: Pancake giau noi dung loi khi luu URL webhook, con POST that chi tra 502 chung chung -> khong biet sai URL Supabase,
  // sai khoa service_role hay thieu cot. Chan doan tra ma tinh trang + thong bao loi cua PostgREST (khong gom khoa).
  if (request.method === 'GET' && url.searchParams.get('diag') === '1') {
    try {
      const r = await fetch(String(env.SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/pk_webhook_raw', {
        method: 'POST',
        headers: { 'content-type': 'application/json', apikey: env.SUPABASE_SERVICE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, prefer: 'return=minimal' },
        body: JSON.stringify({ page_id: '', event_type: 'diag', payload: { _diag: true } })
      });
      const t = r.ok ? '' : String(await r.text()).slice(0, 300);
      return pkJson({ ok: r.ok, supabase_status: r.status, detail: t }, r.ok ? 200 : 502);
    } catch (e) { return pkJson({ ok: false, error: 'Khong ket noi duoc Supabase (kiem tra SUPABASE_URL).' }, 502); }
  }
  if (request.method === 'GET') return pkJson({ ok: true, service: 'pancake-webhook', ready: true }, 200);   // mo bang trinh duyet de thu
  if (request.method !== 'POST') return pkJson({ error: 'Chi nhan POST.' }, 405);
  const text = await request.text();
  if (text.length > PK_MAX_BODY) return pkJson({ error: 'Payload qua lon.' }, 413);
  let payload; try { payload = JSON.parse(text); } catch (e) { payload = { _non_json: text.slice(0, 20000) }; }
  if (payload === null || typeof payload !== 'object') payload = { _value: payload };
  const ex = pkExtract(payload);
  // Ghi 1 dong vao pk_webhook_raw; tra {ok,status,detail}. NGUYEN NHAN GOC them ham: Pancake chi hien 'Endpoint phan hoi: 502' khi luu URL,
  // nen phai (1) luu lai ly do that vao DB (dong _fallback) va (2) thu lai bang dang an toan hon truoc khi tra 502.
  const sbInsert = async (row) => {
    try {
      const r = await fetch(String(env.SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/pk_webhook_raw', {
        method: 'POST',
        headers: { 'content-type': 'application/json', apikey: env.SUPABASE_SERVICE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, prefer: 'return=minimal' },
        body: JSON.stringify(row)
      });
      return { ok: r.ok, status: r.status, detail: r.ok ? '' : String(await r.text()).split(String(env.SUPABASE_SERVICE_KEY)).join('***').split(String(env.PANCAKE_WEBHOOK_KEY)).join('***').slice(0, 300) };
    } catch (e) { return { ok: false, status: 0, detail: 'Khong ket noi duoc Supabase' }; }
  };
  const r1 = await sbInsert({ page_id: ex.page_id, event_type: ex.event_type, payload: payload });
  if (r1.ok) return pkJson({ ok: true }, 200);
  // Lan 1 loi (vd ky tu NUL \u0000 trong JSON bi jsonb tu choi, hoac dang payload la): luu NGUYEN van ban tho, bo NUL, kem ly do loi -> khong mat tin va biet nguyen nhan.
  const r2 = await sbInsert({ page_id: '', event_type: '_fallback', payload: { _raw_text: text.replace(/\u0000/g, '').slice(0, 20000), _first_status: r1.status, _first_error: r1.detail, _page_id: ex.page_id, _event_type: ex.event_type } });
  if (r2.ok) return pkJson({ ok: true, stored: 'fallback' }, 200);
  // Loi ghi DB -> tra 502 (khong 200) de neu Pancake co co che gui lai thi khong mat tin. Kem ma + thong bao loi PostgREST (khong chua khoa).
  return pkJson({ error: 'Supabase tu choi ghi.', status: r1.status, detail: r1.detail }, 502);
}

// ===== HOP THU PANCAKE: DOC TRUC TIEP TU WORKER (chi doc; mac dinh TAT, bat bang bien PK_NATIVE=1) =====
// NGUYEN NHAN GOC them (2026-10-14): moi lan poll hop thu di qua Apps Script -> >=2 luot UrlFetch/lan; nhieu tab x ca ngay vuot han muc
// UrlFetch/ngay cua GAS (20.000 tai khoan thuong) nen hop thu bao loi "urlfetch qua nhieu lan". Worker doc thang Supabase (khong tinh vao han muc GAS).
// AN TOAN: chi phuc vu khi (1) PK_NATIVE=1, (2) token phien HOP LE (cung SESS_SECRET voi GAS), (3) user khong nam trong PK_DENY_USERS
// (tai khoan test/demo: GAS vong kiem vai tro 'demo' con Worker khong biet vai tro -> liet ke ten dang nhap vao PK_DENY_USERS).
// Thieu dieu kien nao, hoac Supabase loi -> tra null: handle() chuyen cho GAS nhu cu (khong doi hanh vi). Dinh dang tra ve GIONG HET GAS pkChat*.
const PK_NATIVE_ACTIONS = ['pkChatInbox', 'pkChat', 'pkChatConv', 'pkChatFind'];
const PK_CONV_COLS = 'id,page_id,customer_name,customer_phone,last_message_at,last_text,snippet,seen,is_replied,conv_type,tags,assignee_ids';
const _pkMemo = new Map();   // khoa -> {at, v}; bo nho tam trong 1 isolate (rut ngan so lan doc Supabase)
function pkMemoGet(k, ttlMs) { const h = _pkMemo.get(k); return h && Date.now() - h.at < ttlMs ? h.v : null; }
function pkMemoPut(k, v) { if (_pkMemo.size > 300) _pkMemo.clear(); _pkMemo.set(k, { at: Date.now(), v }); }
export function pkMemoClear() { _pkMemo.clear(); }
async function pkSbGet(env, path) {
  const r = await fetch(String(env.SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/' + path, { headers: { apikey: env.SUPABASE_SERVICE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY } });
  if (!r.ok) throw new Error('supabase ' + r.status);
  return r.json();
}
async function pkNames(env) {   // uuid nhan vien -> ten (bang pk_staff do GAS pkNhanVienDongBo ghi)
  let m = pkMemoGet('staff', 300000); if (m) return m;
  m = {};
  try { (await pkSbGet(env, 'pk_staff?select=id,name&limit=1000')).forEach(r => { if (r && r.id) m[String(r.id)] = String(r.name || ''); }); } catch (e) { m = {}; }
  pkMemoPut('staff', m); return m;
}
async function pkTagMap(env) {  // 'page_id:ma_so_the' -> {t, c} (bang pk_tags do GAS pkDanhMucDongBo ghi)
  let m = pkMemoGet('tags', 300000); if (m) return m;
  m = {};
  try { (await pkSbGet(env, 'pk_tags?select=page_id,tag_id,text,color&limit=3000')).forEach(r => { if (r && r.tag_id !== undefined && r.tag_id !== null) m[String(r.page_id || '') + ':' + String(r.tag_id)] = { t: String(r.text || ''), c: /^#[0-9a-fA-F]{3,8}$/.test(String(r.color || '')) ? String(r.color) : '' }; }); } catch (e) { m = {}; }
  pkMemoPut('tags', m); return m;
}
export function pkNormPhone(p) {
  if (!p) return ''; let s = String(p).replace(/[^0-9]/g, '');
  if (s.length === 11 && s.indexOf('84') === 0) s = '0' + s.substring(2);
  if (s.length === 9 && /^[3-9]/.test(s)) s = '0' + s;
  return s;
}
export function pkConvOut(c, names, tmap) {
  const pg = c.page_id || '', ids = Array.isArray(c.assignee_ids) ? c.assignee_ids.map(String) : [], nm = names || {}, tm = tmap || {};
  const ass = ids.map(i => nm[i] || '').filter(Boolean), tags = [];
  (Array.isArray(c.tags) ? c.tags : []).forEach(t => {
    if (t && typeof t === 'object') { const n = String(t.text || t.name || ''); if (n) tags.push({ id: String(t.id === undefined ? n : t.id), t: n, c: /^#[0-9a-fA-F]{3,8}$/.test(String(t.color || '')) ? String(t.color) : '' }); return; }
    const m = tm[pg + ':' + String(t)]; if (m && m.t) tags.push({ id: String(t), t: m.t, c: m.c });   // ma so khong co trong danh muc the -> bo (giong GAS)
  });
  return { id: c.id, pageId: pg, name: c.customer_name || '', phone: c.customer_phone || '', lastAt: c.last_message_at || '',
           lastText: String(c.last_text || c.snippet || '').slice(0, 140), seen: c.seen !== false, replied: !!c.is_replied, type: c.conv_type || '',
           assigneeIds: ids, assignees: ass, tags, tagN: Array.isArray(c.tags) ? c.tags.length : 0 };
}
function pkAtts(arr) {
  const out = [];
  (Array.isArray(arr) ? arr : []).forEach(a => {
    if (!a || typeof a !== 'object') return;
    const u = String(a.url || a.preview_url || a.src || (a.payload && a.payload.url) || '');
    if (!/^https?:\/\//i.test(u)) return;
    out.push({ type: String(a.type || a.mime_type || ''), url: u, name: String(a.name || '') });
  });
  return out;
}
export function pkMsgOut(m) {
  const f = (m.fromraw && typeof m.fromraw === 'object') ? m.fromraw : {};
  const dir = m.direction === 'out' ? 'out' : 'in', crm = dir === 'out' ? String(m.crm_user || '') : '';
  const staff = crm || (dir === 'out' ? String(m.staff_name || f.admin_name || f.adminName || f.staff_name || f.user_name || '') : '');
  return { id: m.id, c: m.conversation_id, dir, text: String(m.text || ''), at: m.sent_at || '', from: m.sender_name || '', staff, crm: !!crm, att: pkAtts(m.attachments) };
}
async function pkMsgs(env, tail) {
  const base = 'pk_messages?select=id,conversation_id,direction,text,sent_at,sender_name,fromraw:raw-%3Efrom,attachments:raw-%3Eattachments';
  try { return await pkSbGet(env, base.replace('sender_name,', 'sender_name,crm_user,staff_name,') + tail); }   // cot crm_user co the chua tao -> thu lai khong cot do (giong GAS)
  catch (e) { return await pkSbGet(env, base + tail); }
}
const pkInList = ids => 'in.(' + ids.map(x => '"' + String(x).replace(/["\\]/g, '') + '"').join(',') + ')';
const pkIso = v => /^\d{4}-\d{2}-\d{2}T[\d:.+\-Z]+$/.test(String(v || '')) ? String(v) : '';
const PK_GV = 'worker-native';   // client (js/41 _pkcVerText) coi co gv = ban moi; khong co = GAS cu chua deploy lai
export async function pkChatRun(act, sp, env) {
  const enc = encodeURIComponent, q = String(sp.get('q') || '').replace(/[*,()"\\]/g, ' ').trim();
  const filterOf = () => { const d = q.replace(/\D/g, ''); return (d.length >= 6 && d.length >= q.length - 2) ? 'customer_phone=like.' + enc('*' + d + '*') : 'customer_name=ilike.' + enc('*' + q + '*'); };
  const list = async (filter, limit) => {
    const [names, tmap] = await Promise.all([pkNames(env), pkTagMap(env)]);
    const cv = await pkSbGet(env, 'pk_conversations?select=' + PK_CONV_COLS + (filter ? '&' + filter : '') + '&order=last_message_at.desc.nullslast&limit=' + limit);
    return cv.map(c => pkConvOut(c, names, tmap));
  };
  if (act === 'pkChatInbox') {
    const key = 'inbox:' + q, hit = pkMemoGet(key, 10000); if (hit) return hit;   // 10s dung chung giua cac tab/nguoi dung cung isolate
    const out = { ok: true, gv: PK_GV, conversations: await list(q.length >= 2 ? filterOf() : '', 60), serverTime: new Date().toISOString() };
    pkMemoPut(key, out); return out;
  }
  if (act === 'pkChatFind') {
    if (q.length < 2) return { error: 'Nhap it nhat 2 ky tu de tim.' };
    return { ok: true, conversations: await list(filterOf(), 15) };
  }
  if (act === 'pkChatConv') {
    const conv = String(sp.get('conv') || ''); if (!conv) return { error: 'Thieu conv.' };
    const after = pkIso(sp.get('after'));
    const tail = '&conversation_id=eq.' + enc(conv) + (after ? '&sent_at=gt.' + enc(after) : '') + '&order=sent_at.desc.nullslast&limit=' + (after ? 100 : 150);
    return { ok: true, gv: PK_GV, messages: (await pkMsgs(env, tail)).reverse().map(pkMsgOut), serverTime: new Date().toISOString() };
  }
  if (act === 'pkChat') {
    const phone = pkNormPhone(sp.get('phone')); if (phone.length < 9) return { error: 'SDT khong hop le.' };
    const convs = await list('customer_phone=eq.' + enc(phone), 8);
    const out = { ok: true, gv: PK_GV, phone, conversations: convs, messages: [], serverTime: new Date().toISOString() };
    if (!convs.length) return out;
    const after = pkIso(sp.get('after'));
    const tail = '&conversation_id=' + enc(pkInList(convs.map(c => c.id))) + (after ? '&sent_at=gt.' + enc(after) : '') + '&order=sent_at.desc.nullslast&limit=' + (after ? 100 : 150);
    out.messages = (await pkMsgs(env, tail)).reverse().map(pkMsgOut);
    return out;
  }
  return null;
}
export async function pkChatNativeTry(request, env) {
  env = env || {};
  if (request.method !== 'GET' || String(env.PK_NATIVE || '') !== '1' || !env.SESS_SECRET || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return null;
  const sp = new URL(request.url).searchParams, act = sp.get('action') || '';
  if (PK_NATIVE_ACTIONS.indexOf(act) === -1) return null;
  const tok = sp.get('token');
  if (!(await verifySessToken(tok, env.SESS_SECRET))) return null;   // khong co/het han token -> de GAS tra loi 'Can dang nhap'
  const who = tokenUser(tok).toLowerCase();
  const deny = String(env.PK_DENY_USERS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!who || deny.indexOf(who) !== -1) return null;                 // tai khoan test/demo -> GAS tu choi dung vai tro
  try {
    const out = await pkChatRun(act, sp, env);
    if (!out) return null;
    return cors(new Response(JSON.stringify(out), { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'x-crm-cache': 'NATIVE' } }));
  } catch (e) { return null; }                                       // Supabase loi -> thu GAS (khong de nguoi dung thay trang loi)
}

// ===== QUYEN XEM BAN DOC TU SUPABASE (2026-11-30) =====
// NGUYEN NHAN GOC: Worker chi biet token dung/sai, KHONG biet vai tro/pham vi (nam trong sheet Users) nen duong doc Supabase tra ban DAY DU cho moi token:
// tai khoan test lay duoc donPhones (GAS tu choi), sale/truong nhom bi gioi han pham vi lay duoc ca danh sach khach (GAS loc). PK_DENY_USERS phai go tay nen de sot.
// Nay GAS ghi sb_blob key 'acl' = {staff:[...], full:[...]} (sbPublishAcl_, nhip tim 5 phut + khi luu tai khoan / doi pham vi):
//   staff = tai khoan dang hoat dong, khong phai 'demo' (duoc donPhones); full = trong staff VA GAS khong loc danh sach khach cua nguoi do (duoc customers FULL).
// Khong doc duoc / qua cu / sai dang -> null -> duong Supabase DONG (ve GAS nhu cu).
const SB_ACL_MEMO_MS = 60000;
let _sbAclMemo = null;   // {key, at, v}
export function sbAclClear() { _sbAclMemo = null; }
export async function sbAcl(env) {
  const base = String(env.SUPABASE_URL || '').replace(/\/+$/, '') + '/rest/v1/';
  const maxAgeSec = parseInt(env.SB_ACL_MAX_AGE_SEC, 10) || 900, memoKey = base + '|' + maxAgeSec, m = _sbAclMemo;
  if (m && m.key === memoKey && Date.now() - m.at < SB_ACL_MEMO_MS) return m.v;
  try {
    const r = await fetch(base + 'rpc/sb_blob_get', { method: 'POST', headers: { apikey: env.SUPABASE_SERVICE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, 'content-type': 'application/json' }, body: JSON.stringify({ k: 'acl', max_age_sec: maxAgeSec }) });
    if (!r.ok) return null;
    const v = await r.json();
    if (!v || !Array.isArray(v.staff) || !Array.isArray(v.full)) return null;
    _sbAclMemo = { key: memoKey, at: Date.now(), v: v };
    return v;
  } catch (e) { return null; }
}

// ===== CUSTOMERS FULL: DOC THANG SUPABASE (S1b-2; mac dinh TAT, bat bang bien SB_NATIVE=1) =====
// NGUYEN NHAN GOC them: moi lan keo FULL khach (~9.500 dong) di qua Apps Script mat ~3-4 giay (ca khi GAS co cache). Postgres co san ham sb_care_full()
// (supabase/schema.sql muc 9) dung SAN dung dinh dang careObjFromRow_ cua GAS -> Worker chi DAN CHUOI, KHONG JSON.parse mang khach (Worker free ~10ms CPU).
// AN TOAN (thieu bat ky dieu kien nao -> tra null -> handle() chuyen cho GAS nhu cu): (1) SB_NATIVE=1 + du bien SESS_SECRET/SUPABASE_URL/SUPABASE_SERVICE_KEY;
// (2) chi action=customers KHONG co since (delta van qua GAS), khong demo/adminKey; (3) token phien hop le, user khong thuoc PK_DENY_USERS;
// (4) hang "cong" sb_state (do GAS ghi): care_full_ok=true VA updated_at moi hon SB_STATE_MAX_AGE_SEC (mac dinh 900s; nhip tim GAS 5 phut) — GAS chet/Supabase lech thi dong;
// (5) moi loi mang/HTTP/dinh dang -> GAS. Ket qua duoc cache SB_NATIVE_TTL_SEC (mac dinh 15s, giong TTL customers) trong Cache API.
const SB_NATIVE_PARAM_BLOCK = ['demo', 'adminKey', 'since'];
export async function sbNativeCustomersTry(request, env, ctx) {
  env = env || {};
  if (request.method !== 'GET' || String(env.SB_NATIVE || '') !== '1' || !env.SESS_SECRET || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return null;
  const sp = new URL(request.url).searchParams;
  if ((sp.get('action') || '') !== 'customers') return null;
  for (const k of SB_NATIVE_PARAM_BLOCK) if (sp.has(k)) return null;
  const tok = sp.get('token');
  if (!(await verifySessToken(tok, env.SESS_SECRET))) return null;
  const who = tokenUser(tok).trim().toLowerCase();
  const deny = String(env.PK_DENY_USERS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!who || deny.indexOf(who) !== -1) return null;
  const acl = await sbAcl(env);
  if (!acl || acl.full.indexOf(who) === -1) return null;   // kiem TRUOC cache: ban cache dung chung khong duoc den nguoi bi gioi han
  const ttl = (parseInt(env.SB_NATIVE_TTL_SEC, 10) || 15) * 1000, maxAge = (parseInt(env.SB_STATE_MAX_AGE_SEC, 10) || 900) * 1000;
  const out = (text, note, at) => cors(new Response(text, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'x-crm-cache': note, 'x-crm-at': String(at) } }));
  const cache = caches.default, ck = new Request(cacheKeyUrl(request.url) + '&_sbnative=1', { method: 'GET' });
  try {
    const hit = await cache.match(ck);
    if (hit) { const at = parseInt(hit.headers.get('x-crm-at') || '0', 10); if (at && Date.now() - at < ttl) return out(await hit.text(), 'NATIVE-HIT', at); }
    const base = String(env.SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/';
    const hdr = { apikey: env.SUPABASE_SERVICE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY };
    const [rs, rr] = await Promise.all([
      fetch(base + 'sb_state?id=eq.1&select=care_full_ok,updated_at,care_status&limit=1', { headers: hdr }),
      fetch(base + 'rpc/sb_care_full', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, hdr), body: '{}' })
    ]);
    if (!rs.ok || !rr.ok) return null;
    const st = (await rs.json())[0];
    // Cong phai MO va MOI. Doc gate SAU/CUNG LUC voi du lieu: gate dong luc nay -> bo, GAS lo.
    if (!st || st.care_full_ok !== true) return null;
    const upd = Date.parse(st.updated_at || '');
    if (!upd || Date.now() - upd > maxAge) return null;
    const rows = (await rr.text()).trim();
    if (rows.charAt(0) !== '[' || rows.charAt(rows.length - 1) !== ']') return null;   // khong phai mang JSON
    const text = '{"rows":' + rows + ',"careStatus":' + JSON.stringify(st.care_status == null ? null : st.care_status) + '}';
    if (text.length > MAX_CACHE_BYTES) return null;
    const now = Date.now();
    const put = cache.put(ck, new Response(text, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=' + Math.ceil(ttl / 1000), 'x-crm-at': String(now) } }));
    if (ctx && ctx.waitUntil) ctx.waitUntil(put.catch(() => {})); else await put.catch(() => {});
    return out(text, 'NATIVE', now);
  } catch (e) { return null; }
}

// ===== donPhones: TRA SAN TU SUPABASE (S2c). MAC DINH DUNG DUONG NAY; tat khan cap bang bien SB_BLOB=0 =====
// Cong tac that nam o GAS (SB_BLOB_DON, nut ⚡ trong CRM): chua bat thi khong co ban sao -> sb_blob_get tra null -> ve GAS nhu cu (chi ton them 1 lenh Supabase moi lan MISS).
// NGUYEN NHAN GOC them: action donPhones MISS tren Apps Script mat ~7,3 giay (doc ca sheet \"du lieu don\" + 5 ham tong hop) va lai bi goi 2 lan luc mo app. GAS KHONG thay doi
// cach tinh: nhip tim GAS (sbBlobTick_) tinh bang CHINH _donPhonesBuild_ roi ghi nguyen JSON vao bang sb_blob; Worker chi dan chuoi (KHONG JSON.parse, Worker free ~10ms CPU).
// Khong viet lai bang SQL vi donPhones phu thuoc cau hinh nam trong Sheet (danh sach sale, trang thai loai tru) -> se lech ngam.
// AN TOAN (thieu bat ky dieu kien nao -> tra null -> handle() chuyen GAS nhu cu): (1) SB_BLOB khac '0' + du SESS_SECRET/SUPABASE_URL/SUPABASE_SERVICE_KEY; (2) chi GET action=donPhones va CHI
// co cac tham so action/token/src/ek (co demo/adminKey/tham so la -> GAS); (3) token phien hop le, user khong thuoc PK_DENY_USERS; (4) ham SQL sb_blob_get() tu loc: chi tra khi ok=true
// (GAS huy ngay khi don doi) VA updated_at moi hon SB_BLOB_MAX_AGE_SEC (mac dinh 1200s — GAS chet/ngung nhip tim thi dong); (5) ket qua phai la 1 doi tuong JSON co khoa \"phones\"; moi loi -> GAS.
const SB_BLOB_ALLOWED_PARAMS = ['action', 'token', 'src', 'ek'];
export async function sbNativeBlobTry(request, env, ctx) {
  env = env || {};
  if (request.method !== 'GET' || String(env.SB_BLOB || '') === '0' || !env.SESS_SECRET || !env.SUPABASE_URL || !env.SUPABASE_SERVICE_KEY) return null;
  const sp = new URL(request.url).searchParams;
  if ((sp.get('action') || '') !== 'donPhones') return null;
  for (const k of sp.keys()) if (SB_BLOB_ALLOWED_PARAMS.indexOf(k) === -1) return null;
  const tok = sp.get('token');
  if (!(await verifySessToken(tok, env.SESS_SECRET))) return null;
  const who = tokenUser(tok).trim().toLowerCase();
  const deny = String(env.PK_DENY_USERS || '').split(',').map(x => x.trim().toLowerCase()).filter(Boolean);
  if (!who || deny.indexOf(who) !== -1) return null;
  const acl = await sbAcl(env);
  if (!acl || acl.staff.indexOf(who) === -1) return null;
  const ttl = (parseInt(env.SB_BLOB_TTL_SEC, 10) || 30) * 1000, maxAgeSec = parseInt(env.SB_BLOB_MAX_AGE_SEC, 10) || 1200;
  const out = (text, note, at) => cors(new Response(text, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'x-crm-cache': note, 'x-crm-at': String(at) } }));
  const cache = caches.default, ck = new Request(cacheKeyUrl(request.url) + '&_sbblob=1', { method: 'GET' });
  try {
    const hit = await cache.match(ck);
    if (hit) { const at = parseInt(hit.headers.get('x-crm-at') || '0', 10); if (at && Date.now() - at < ttl) return out(await hit.text(), 'NATIVE-BLOB-HIT', at); }
    const base = String(env.SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/';
    const hdr = { apikey: env.SUPABASE_SERVICE_KEY, authorization: 'Bearer ' + env.SUPABASE_SERVICE_KEY, 'content-type': 'application/json' };
    const r = await fetch(base + 'rpc/sb_blob_get', { method: 'POST', headers: hdr, body: JSON.stringify({ k: 'donPhones', max_age_sec: maxAgeSec }) });
    if (!r.ok) return null;
    const text = (await r.text()).trim();
    if (text.charAt(0) !== '{' || text.charAt(text.length - 1) !== '}' || text.indexOf('"phones"') === -1) return null;   // null (khong co/cu/da huy) hoac sai dang -> GAS
    if (text.length > MAX_CACHE_BYTES) return null;
    const now = Date.now();
    const put = cache.put(ck, new Response(text, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=' + Math.ceil(ttl / 1000), 'x-crm-at': String(now) } }));
    if (ctx && ctx.waitUntil) ctx.waitUntil(put.catch(() => {})); else await put.catch(() => {});
    return out(text, 'NATIVE-BLOB', now);
  } catch (e) { return null; }
}

export async function handle(request, env, ctx) {
  if (request.method === 'OPTIONS') return cors(new Response(null, { status: 204 }));
  if (new URL(request.url).pathname === PK_WEBHOOK_PATH) return pancakeWebhook(request, env || {});
  const sbn = await sbNativeCustomersTry(request, env, ctx); if (sbn) return sbn;
  const sbb = await sbNativeBlobTry(request, env, ctx); if (sbb) return sbb;   // donPhones tra san tu Supabase (neu SB_BLOB=1 va ban sao con moi)   // customers FULL doc thang Supabase (neu SB_NATIVE=1 va cong mo)
  const nat = await pkChatNativeTry(request, env); if (nat) return nat;   // hop thu Pancake doc thang Supabase (neu PK_NATIVE=1), khong tinh han muc UrlFetch cua GAS
  const gas = env && env.GAS_URL;
  if (!gas) return cors(jsonRes({ error: 'Worker chua cau hinh bien GAS_URL.' }, 500));
  const url = new URL(request.url);
  const originUrl = new URL(gas); url.searchParams.forEach((v, k) => originUrl.searchParams.append(k, v));
  // Nguoi goi chua gan src (GET) -> danh dau 'worker' de log khong-token o GAS biet request di qua Worker (buoc 3b).
  if (request.method === 'GET' && !originUrl.searchParams.has('src')) originUrl.searchParams.set('src', 'worker');
  const policy = (env.DISABLED === '1' || env.DISABLED === 1) ? { why: 'disabled' } : cachePolicy(request.method, url.searchParams);
  if (!policy.ttl) return passThrough(request, originUrl.toString(), 'BYPASS:' + policy.why);

  // Da cau hinh SESS_SECRET: chi phuc vu/ghi cache cho request co token phien HOP LE. Con lai chuyen thang GAS (GAS quyet dinh co cho qua khong) va KHONG cache.
  if (env.SESS_SECRET && !(await verifySessToken(url.searchParams.get('token'), env.SESS_SECRET))) return passThrough(request, originUrl.toString(), 'BYPASS:no-valid-token');

  // donPhones dung cache CHUNG cho moi nguoi: nguoi KHONG co trong danh sach nhan vien (tai khoan test, tai khoan khoa) phai hoi thang GAS, khong duoc nhan ban cache cua nguoi khac.
  // Chua co danh sach (Supabase chua cau hinh / loi) -> giu hanh vi cu.
  if (url.searchParams.get('action') === 'donPhones' && env.SESS_SECRET && env.SUPABASE_URL && env.SUPABASE_SERVICE_KEY) {
    const acl = await sbAcl(env);
    if (acl && acl.staff.indexOf(tokenUser(url.searchParams.get('token')).trim().toLowerCase()) === -1) return passThrough(request, originUrl.toString(), 'BYPASS:acl');
  }

  let keyUrl = cacheKeyUrl(request.url);
  if (GATED_ACTIONS.indexOf(url.searchParams.get('action') || '') !== -1) {
    const who = env.SESS_SECRET ? tokenUser(url.searchParams.get('token')) : '';
    if (!who) return passThrough(request, originUrl.toString(), 'BYPASS:gated-no-user');
    keyUrl += (keyUrl.indexOf('?') === -1 ? '?' : '&') + '_u=' + encodeURIComponent(who);
  }
  const cache = caches.default, key = new Request(keyUrl, { method: 'GET' });
  const now = Date.now(); let stale = null;
  const swrMs = Math.min(STALE_MAX_SEC, policy.ttl * SWR_FACTOR) * 1000;
  const hit = await cache.match(key);
  if (hit) {
    const at = parseInt(hit.headers.get('x-crm-at') || '0', 10);
    if (at && now - at < policy.ttl * 1000) return cors(mark(hit, 'HIT'));
    if (at && now - at < swrMs) {
      // het han nhung con trong cua so SWR: tra ngay ban cu, lam moi o nen (gop request trung khoa)
      const bg = refresh(cache, key, keyUrl, originUrl.toString(), policy.ttl, now);
      if (ctx && ctx.waitUntil) ctx.waitUntil(bg.catch(() => {}));
      return cors(mark(hit, 'SWR'));
    }
    if (at && now - at < STALE_MAX_SEC * 1000) stale = hit;
  }
  try {
    const out = await refresh(cache, key, keyUrl, originUrl.toString(), policy.ttl, now, ctx, !stale);
    if (out.good) return cors(mark(new Response(out.text, { status: 200, headers: out.headers }), 'MISS'));   // Response moi cho MOI nguoi goi (body chi doc 1 lan)
    if (stale) return cors(mark(stale, 'STALE'));
    return cors(mark(new Response(out.text, { status: out.status, headers: { 'content-type': out.ct || 'application/json; charset=utf-8' } }), 'BYPASS:not-cacheable'));
  } catch (e) {
    if (stale) return cors(mark(stale, 'STALE'));
    return cors(jsonRes({ error: 'Khong ket noi duoc GAS: ' + String(e && e.message || e) }, 502));
  }
}

// Goi GAS 1 lan va luu cache neu phan hoi tot. Trung khoa dang chay thi dung lai cung Promise (khong goi GAS them).
// Tra { good, text, headers } (da luu cache) hoac { text, status, ct } (khong cache duoc). Nem loi neu khong ket noi duoc.
// THU LAI 1 LAN (2026-10-26): GAS/Google hay tra 502/404 hoac dut ket noi THOANG QUA o cac action nang (nhieu may cung dong bo). Chi thu lai khi KHONG con ban cu de
// tra thay (retry=true) — con ban cu thi tra STALE ngay, khong bat nguoi dung cho them. Chi ap cho action doc co cache (refresh chi duoc goi cho nhom nay), khong bao gio cho action ghi.
export const RETRY_DELAY_MS = 600;
const _isTransient = (r) => !!r && !r.ok && (r.status === 404 || r.status >= 500);
function refresh(cache, key, keyUrl, originUrl, ttl, now, ctx, retry) {
  const ex = _inflight.get(keyUrl);
  if (ex && Date.now() - ex.at < INFLIGHT_MAX_MS) {
    // ghep vao lan lam moi dang chay; neu lan do bi huy (loi "request da ket thuc") thi tu lam moi RIENG (khong chia se nua)
    return ex.p.catch((e) => { if (isCrossRequestErr(e)) return runRefresh(cache, key, keyUrl, originUrl, ttl, now, ctx, retry, false); throw e; });
  }
  return runRefresh(cache, key, keyUrl, originUrl, ttl, now, ctx, retry, true);
}
function runRefresh(cache, key, keyUrl, originUrl, ttl, now, ctx, retry, share) {
  const p = (async () => {
    const pull = async () => { const rr = await fetch(originUrl, { redirect: 'follow' }); return { r: rr, text: await rr.text() }; };
    let got = null, firstErr = null;
    try { got = await pull(); } catch (e) { firstErr = e; }
    if (retry && (firstErr || _isTransient(got.r))) {
      await new Promise(res => setTimeout(res, RETRY_DELAY_MS));
      try { got = await pull(); firstErr = null; } catch (e2) { if (!got) firstErr = e2; }
    }
    if (firstErr || !got) throw firstErr || new Error('khong co phan hoi');
    const r = got.r, text = got.text;
    if (r.ok && isGoodJson(text)) {
      const res = new Response(text, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=' + (ttl + STALE_MAX_SEC), 'x-crm-at': String(now) } });
      const put = cache.put(key, res.clone());
      if (ctx && ctx.waitUntil) ctx.waitUntil(put); else await put;
      return { good: true, text, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'public, max-age=' + (ttl + STALE_MAX_SEC), 'x-crm-at': String(now) } };
    }
    return { text, status: r.status, ct: r.headers.get('content-type') };
  })();
  if (share) {
    const ent = { p, at: Date.now() };
    _inflight.set(keyUrl, ent);
    const done = () => { if (_inflight.get(keyUrl) === ent) _inflight.delete(keyUrl); };
    p.then(done, done);
    if (ctx && ctx.waitUntil) ctx.waitUntil(p.catch(() => {}));   // giu request song toi khi xong: khach huy giua chung thi nguoi ghep sau VAN nhan ket qua that
  }
  return p;
}

export default { fetch: (request, env, ctx) => handle(request, env, ctx) };
