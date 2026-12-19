// ═══════════════════════════════════════════════════════
//  CHẨN ĐOÁN KẾT NỐI (2026-10-26) — Duyên: app Android "Duyên CRM" báo lỗi + màn "Tải file Excel để bắt đầu" dù đã đăng nhập.
//  NGUYÊN NHÂN GỐC khó thấy lỗi: lỗi đồng bộ (showSyncErrorBanner) chỉ chèn vào #data-view, mà #data-view bị ẨN khi chưa có khách → người dùng chỉ thấy
//  màn trống, không thấy lý do. Nay (1) lỗi đồng bộ được phản chiếu NGAY TRÊN màn trống (#ev-neterr) kèm nút Thử lại / Chẩn đoán;
//  (2) mục menu "🩺 Chẩn đoán kết nối" (hoặc ?diag=1) đo trực tiếp từ máy đó: Worker so với Apps Script gọi thẳng, customers đầy đủ (thời gian, dung lượng,
//  JSON hợp lệ?, có báo lỗi?), trạng thái đăng nhập, số khách trong bộ nhớ, 12 request gần nhất → bấm Sao chép gửi cho mình.
// ═══════════════════════════════════════════════════════
var _gsNetLog = [];
var _gsEarly = [];   // 45 request ĐẦU TIÊN sau khi tải trang (không bị đẩy ra như _gsNetLog 40 dòng) — để vẽ dòng thời gian lúc mở app (29/11/2026): log cũ chỉ cho biết mỗi lệnh mất bao lâu, KHÔNG cho biết lệnh nào chặn màn đầu.
// ĐO LUỒNG CHÍNH BỊ ĐỨNG (19/12/2026): bản chẩn đoán của Duyên (4G 1,45 Mbps) cho thấy cả chục lệnh cùng "xong" đúng +10,8 s — có thể do Apps Script xếp hàng
// HOẶC do điện thoại đang bận dựng ~138k khách (luồng chính đứng nên phản hồi chưa được xử lý). Hai nguyên nhân cần cách sửa khác nhau → ghi nhận các "tác vụ dài" (>50 ms)
// và mốc vẽ đầu tiên trong 60 s đầu, in vào báo cáo chẩn đoán. Chỉ ĐO, không đổi hành vi. Trình duyệt không hỗ trợ longtask (Safari/Firefox) → báo "không đo được".
var _cdLong = [], _cdPaint = {}, _cdLongOk = false;
try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { if (e.startTime < 60000 && _cdLong.length < 300) _cdLong.push([Math.round(e.startTime), Math.round(e.duration)]); }); }).observe({ type: 'longtask', buffered: true }); _cdLongOk = true; } catch (e) {}
try { new PerformanceObserver(function (l) { l.getEntries().forEach(function (e) { _cdPaint[e.name] = Math.round(e.startTime); }); }).observe({ type: 'paint', buffered: true }); } catch (e) {}
function _cdMainThread() {
  var f = function (ms) { return (ms / 1000).toFixed(1) + 's'; }, L = [];
  var p = []; if (_cdPaint['first-paint'] != null) p.push('vẽ đầu tiên +' + f(_cdPaint['first-paint'])); if (_cdPaint['first-contentful-paint'] != null) p.push('nội dung đầu tiên +' + f(_cdPaint['first-contentful-paint']));
  L.push('  ' + (p.join(' · ') || 'không đo được mốc vẽ'));
  if (!_cdLongOk) { L.push('  Trình duyệt này không báo "tác vụ dài" → không đo được luồng chính bị đứng (thử Chrome/Android).'); return L.join('\n'); }
  var tot = 0, mx = [0, 0], big = 0; _cdLong.forEach(function (x) { tot += x[1]; if (x[1] > mx[1]) mx = x; if (x[1] >= 500) big++; });
  L.push('  Luồng chính bị đứng trong 60 s đầu: ' + _cdLong.length + ' lần (>50ms), tổng ' + f(tot) + ' · dài nhất ' + f(mx[1]) + ' lúc +' + f(mx[0]) + ' · ' + big + ' lần ≥0,5s');
  var top = _cdLong.slice().sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5).sort(function (a, b) { return a[0] - b[0]; });
  if (top.length) L.push('  5 lần dài nhất: ' + top.map(function (x) { return '+' + f(x[0]) + ' (' + f(x[1]) + ')'; }).join(', '));
  return L.join('\n');
}
// GOP LỜI GỌI TRÙNG (single-flight, 29/11/2026): 2 GET đọc dữ liệu GIỐNG HỆT nhau đang bay cùng lúc → chỉ gửi 1 lần, cả hai nhận bản sao phản hồi.
// NGUYÊN NHÂN GỐC: log Duyên gửi 29/11 cho thấy lúc mở app `donPhones` bị gọi 2 lần cùng giây (mỗi lần 7,3 s trên Apps Script), `priceCatalogFlat` 2 lần, `getSetting` lặp — mỗi lần Apps Script ~2,5–7 s và các lần chạy song song tranh nhau nên kéo chậm cả cụm.
// KHÔNG gộp khi: không phải GET, có body, có AbortSignal (một bên hủy sẽ làm hỏng bên kia), cache no-store, action ghi (save/add/delete/set/update…), hoặc _noFb (phép đo chẩn đoán).
var _gsInflight = {};
function _gsDedupable_(url, o) {
  try {
    if (o && (o.signal || o._noFb || o.cache || o.body || (o.method && String(o.method).toUpperCase() !== 'GET'))) return false;
    var act = (url.match(/[?&]action=([A-Za-z0-9_]+)/) || [])[1] || '';
    if (!act || /^(save|add|delete|set|update|replace|broadcastMark|sync|import|merge|upload|remove|create|clear|chatSend|chatMark|login|auth)/i.test(act)) return false;
    return true;
  } catch (e) { return false; }
}
function _gsShare_(r) { try { return (r && typeof r.clone === 'function') ? r.clone() : r; } catch (e) { return r; } }
// GỘP getSetting (29/11/2026): nhiều `getSetting&key=…` phát ra CÙNG LÚC (khoảng 40 ms) → gửi 1 lần `getSettings&keys=a,b,c` rồi chia kết quả lại từng nơi gọi (mỗi nơi nhận đúng `{value}` như cũ).
// NGUYÊN NHÂN GỐC: lúc mở app ~10 hàm _sync…FromGAS (khStatusTree, closeRateThresholds, goldUnitAmount, customFields, individualRates, saleChannels, bonusPrograms, nickZaloList…) mỗi hàm tự gọi 1 `getSetting`;
// mỗi lời gọi Apps Script ~2,5–3 s (ping≈count, đo 29/11) và chạy song song tranh nhau → 10 lần chờ thay vì 1. GAS đã có sẵn `getSettings` (tối đa 30 khóa, bỏ khóa nhạy cảm → trả null như getSetting).
// AN TOÀN: chỉ gộp GET thuần `action=getSetting&key=<tên chữ-số>` (+tham số khác giống hệt nhau); không gộp khi có AbortSignal/_noBatch/_noFb/body; chỉ 1 khóa thì gọi thường; lỗi/không phải JSON/thiếu `values`/không có Response → mỗi nơi gọi lại RIÊNG như cũ (giữ nguyên cả đường lùi Worker).
var _gsSetQ = {};
function _gsSetParse_(url, o) {
  try {
    if (o && (o.signal || o._noBatch || o._noPrefetch || o._noFb || o.body || o.cache || (o.method && String(o.method).toUpperCase() !== 'GET'))) return null;
    var m = url.match(/^([^?#]*)\?([^#]*)$/); if (!m) return null;
    var key = null, keysRaw = null, act = null, other = [], ps = m[2].split('&');
    for (var i = 0; i < ps.length; i++) {
      var kv = ps[i].split('='), k = kv[0], v = kv.slice(1).join('=');
      if (k === 'action') act = v; else if (k === 'key') key = decodeURIComponent(v || ''); else if (k === 'keys') keysRaw = v; else if (ps[i]) other.push(ps[i]);
    }
    if (act === 'getSettings' && keysRaw !== null) {
      var ks = keysRaw.split(',').map(function (x) { return decodeURIComponent(x || ''); });
      if (!ks.length || ks.length > 30 || ks.some(function (x) { return !/^[A-Za-z0-9_.\-]{1,80}$/.test(x); })) return null;
      return { base: m[1], other: other.join('&'), key: ks[0], keys: ks, multi: true };
    }
    if (act !== 'getSetting' || !key || !/^[A-Za-z0-9_.\-]{1,80}$/.test(key)) return null;
    return { base: m[1], other: other.join('&'), key: key, keys: [key], multi: false };
  } catch (e) { return null; }
}

// NẠP TRƯỚC CÀI ĐẶT TĨNH (1/12/2026): lần đầu có ai đọc cài đặt → lấy LUÔN ~30 khóa cấu hình tĩnh trong 1 lệnh getSettings, các lần đọc sau (getSetting/getSettings) trả từ bộ nhớ 60 s, không gọi Apps Script nữa.
// NGUYÊN NHÂN GỐC: số đo 1/12 cho thấy lúc mở app vẫn ~12 lệnh getSetting/getSettings LẺ trải ra trong 20 s (các hàm khởi tạo gọi nối đuôi nên gộp 40 ms không bắt được), mỗi lệnh Apps Script 3–5 s;
// chúng tranh chỗ nên kéo users 9,5 s, todayTasks 8,7 s, roleConfig 8,6 s, orders 7,7 s. CHỈ khóa cấu hình ít đổi (danh sách dưới) — KHÔNG có khóa trạng thái đổi liên tục (chotOrders_, csLeaveH_, csLeave, autoAssignState,
// assignReportManual_, csKhMap, orderSaleOverride, pancakeTagOverride, filter preset của người dùng…). Ghi cài đặt (POST setSetting…) xóa sạch bộ nhớ; nạp trước lỗi → đường cũ (gộp 40 ms/gọi riêng).
var _GS_PF_KEYS = ['khStatusTree', 'closeRateThresholds', 'goldUnitAmount', 'customFields', 'individualRates', 'saleChannels', 'channelCommissionRates', 'bonusPrograms', 'nickZaloList', 'hiddenChannels',
  'hiddenSales', 'fieldLabelCS', 'fieldLabelKH', 'fieldLabelZalo', 'zaloStatusOpts', 'zaloPhoneFieldLocked', 'zaloPhoneSaleCanAdd', 'fuStart', 'fuSources', 'fuOffDays', 'hmCycle', 'hmIdle', 'tierConfig',
  'promoConfig', 'bizRules', 'reportsConfig', 'deptList', 'saleDepts', 'saleChannelPeriods', 'salePersonTags'];
var _GS_PF_SET = {}; _GS_PF_KEYS.forEach(function (k) { _GS_PF_SET[k] = 1; });
var _GS_PF_TTL = 60000, _gsSetCache = {}, _gsSetPf = null;
function _gsSetFresh_(k) { var c = _gsSetCache[k]; return !!c && Date.now() - c.t < _GS_PF_TTL; }
function _gsSetBust_() { _gsSetCache = {}; _gsSetPf = null; }
function _gsSetBuild_(sk) {
  if (!sk.multi) { var v = _gsSetCache[sk.key].v; return new Response(JSON.stringify({ value: v }), { status: 200, headers: { 'Content-Type': 'application/json' } }); }
  var vals = {}; sk.keys.forEach(function (k) { vals[k] = _gsSetCache[k].v; });
  return new Response(JSON.stringify({ values: vals }), { status: 200, headers: { 'Content-Type': 'application/json' } });
}
function _gsSetPrefetch_(sk) {
  if (_gsSetPf && Date.now() - _gsSetPf.t < _GS_PF_TTL) return _gsSetPf.p;
  var url = sk.base + '?action=getSettings&keys=' + _GS_PF_KEYS.map(encodeURIComponent).join(',') + (sk.other ? '&' + sk.other : '');
  var pf = { t: Date.now(), p: null };
  pf.p = window.fetch(url, { redirect: 'follow', _noBatch: true, _noPrefetch: true }).then(function (r) {
    if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status));
    return r.json();
  }).then(function (d) {
    if (!d || typeof d.values !== 'object' || d.values === null || d.error) throw new Error('khong co values');
    var now = Date.now(); _GS_PF_KEYS.forEach(function (k) { _gsSetCache[k] = { v: d.values[k] === undefined ? null : d.values[k], t: now }; });
    return true;
  }).catch(function () { if (_gsSetPf === pf) _gsSetPf = null; return false; });
  _gsSetPf = pf; return pf.p;
}
function _gsSetViaPrefetch_(sk, u, o) {
  var serve = function () { return sk.keys.every(_gsSetFresh_) ? Promise.resolve(_gsSetBuild_(sk)) : null; };
  var hit = serve(); if (hit) return hit;
  return _gsSetPrefetch_(sk).then(function (okp) {
    var r2 = okp ? serve() : null; if (r2) return r2;
    var o2 = {}; try { for (var k in (o || {})) o2[k] = o[k]; } catch (e) {} o2._noBatch = true; o2._noPrefetch = true;   // nạp trước lỗi → gọi như cũ
    return window.fetch(u, o2);
  });
}
function _gsSetEnqueue_(sk, u, o) {
  var gk = sk.base + '?' + sk.other, q = _gsSetQ[gk];
  if (!q) { q = _gsSetQ[gk] = { sk: sk, items: [], timer: setTimeout(function () { _gsSetFlush_(gk); }, 40) }; }
  return new Promise(function (res, rej) { q.items.push({ key: sk.key, u: u, o: o, res: res, rej: rej }); });
}
function _gsSetSolo_(it) {
  var o2 = {}; try { for (var k in (it.o || {})) o2[k] = it.o[k]; } catch (e) {} o2._noBatch = true;
  window.fetch(it.u, o2).then(it.res, it.rej);
}
function _gsSetFlush_(gk) {
  var q = _gsSetQ[gk]; delete _gsSetQ[gk]; if (!q) return;
  var uniq = [], seen = {}; q.items.forEach(function (it) { if (!seen[it.key]) { seen[it.key] = 1; uniq.push(it.key); } });
  if (uniq.length < 2 || typeof Response !== 'function') { q.items.forEach(_gsSetSolo_); return; }
  var chunks = []; for (var i = 0; i < uniq.length; i += 30) chunks.push(uniq.slice(i, i + 30));
  chunks.forEach(function (keys) {
    var items = q.items.filter(function (it) { return keys.indexOf(it.key) >= 0; });
    var burl = q.sk.base + '?action=getSettings&keys=' + keys.map(encodeURIComponent).join(',') + (q.sk.other ? '&' + q.sk.other : '');
    window.fetch(burl, { redirect: 'follow', _noBatch: true }).then(function (r) {
      if (!r || !r.ok) throw new Error('HTTP ' + (r && r.status));
      return r.json();
    }).then(function (d) {
      if (!d || typeof d.values !== 'object' || d.values === null || d.error) throw new Error('khong co values');
      items.forEach(function (it) {
        var v = d.values[it.key]; it.res(new Response(JSON.stringify({ value: v === undefined ? null : v }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
      });
    }).catch(function () { items.forEach(_gsSetSolo_); });
  });
}
// HOÃN LỆNH PHỤ LÚC MỞ APP (20/12/2026). NGUYÊN NHÂN GỐC: bản chẩn đoán 4G 10 Mbps của Duyên (điện thoại chỉ đứng 3,3 s trong 60 s đầu → KHÔNG phải do máy dựng dữ liệu) cho thấy ~27 lệnh Apps Script
// bắn dồn trong 30 s đầu (mỗi lệnh 3–7 s, đơn lẻ ping cũng 2,2–3,2 s) — các lệnh phụ (kiến thức, thông báo, kênh chat, việc hôm nay, đơn theo ngày, bản đồ page, chiến dịch, chatPoll) tranh chỗ với
// lệnh đồng bộ khách nên khách tới sau cùng (customers bắt đầu +31 s). Nay: các GET phụ này CHỜ tới khi lần đồng bộ đầu tiên xong (html.ev-boot gỡ) hoặc tối đa 12 s, rồi mới gửi. Không đổi kết quả,
// chỉ đổi thứ tự. Lệnh có _noFb/signal (phép đo chẩn đoán, có hủy) và mọi POST không bị hoãn. Tắt: localStorage ome_boot_defer=0.
var _GS_DEFER_ACTS = { getKnowledge: 1, notifications: 1, chatChannels: 1, todayTasks: 1, donDaily: 1, pancakePageMap: 1, broadcastList: 1, chatPoll: 1 };
var _gsBootOpen = false, _gsBootWait = [], _gsBootT0 = Date.now(), _gsBootMaxMs = 12000;
function _gsBootIsOpen_() {
  if (_gsBootOpen) return true;
  var open = false;
  try { open = !document.documentElement.classList.contains('ev-boot') || (Date.now() - _gsBootT0) >= _gsBootMaxMs || localStorage.getItem('ome_boot_defer') === '0'; } catch (e) { open = true; }
  if (open) { _gsBootOpen = true; var w = _gsBootWait; _gsBootWait = []; w.forEach(function (fn) { try { fn(); } catch (e2) {} }); }
  return _gsBootOpen;
}
var _gsBootTimer = setInterval(function () { if (_gsBootIsOpen_()) clearInterval(_gsBootTimer); }, 250);
function _gsBootShouldDefer_(url, o) {
  if (_gsBootIsOpen_()) return false;
  if (o && (o._noFb || o.signal || (o.method && String(o.method).toUpperCase() !== 'GET') || o.body)) return false;
  var act = (url.match(/[?&]action=([A-Za-z0-9_]+)/) || [])[1] || '';
  return !!_GS_DEFER_ACTS[act];
}
(function () {
  var f = window.fetch; if (!f) return;
  var _gs59Fetch = window.fetch = function (u, o) {
    var url = typeof u === 'string' ? u : ((u && u.url) || '');
    _wkMaybeRecover_();
    if (typeof gsUrl !== 'undefined' && gsUrl && url.indexOf(gsUrl) === 0 && _gsBootShouldDefer_(url, o)) { var _selfD = this, _argD = arguments; return new Promise(function (res) { _gsBootWait.push(res); }).then(function () { return _gs59Fetch.apply(_selfD, _argD); }); }
    if (typeof gsUrl === 'undefined' || !gsUrl || url.indexOf(gsUrl) !== 0) return f.apply(this, arguments);
    if (o && o.body && /"action"\s*:\s*"(set|save|update|delete|add)[A-Za-z]*Setting/i.test(String(o.body))) _gsSetBust_();   // ghi cài đặt → bỏ bộ nhớ nạp trước
    var sk = _gsSetParse_(url, o);
    if (sk && typeof Response === 'function' && sk.keys.every(function (k) { return _GS_PF_SET[k]; })) return _gsSetViaPrefetch_(sk, u, o);   // toàn khóa cấu hình tĩnh → bộ nhớ nạp trước
    if (sk && !sk.multi) return _gsSetEnqueue_(sk, u, o);   // gộp getSetting đồng thời thành 1 getSettings
    var t0 = Date.now(), act = (url.match(/[?&]action=([A-Za-z0-9_]+)/) || [])[1] || (((o && o.method) || 'GET') + ''), rec = { t: t0, a: act };
    _gsNetLog.push(rec); if (_gsNetLog.length > 40) _gsNetLog.shift();
    if (_gsEarly.length < 45) _gsEarly.push(rec);
    var self = this, args = arguments, dkey = _gsDedupable_(url, o) ? url : '';
    if (dkey && _gsInflight[dkey]) {   // đã có lời gọi y hệt đang bay → dùng chung kết quả
      rec.dd = 1;
      return _gsInflight[dkey].then(function (r) { rec.ms = Date.now() - t0; rec.st = r && r.status; return _gsShare_(r); }, function (e) { rec.ms = Date.now() - t0; rec.err = String((e && e.message) || e); throw e; });
    }
    var chain = f.apply(self, args).then(function (r) {
      rec.ms = Date.now() - t0; rec.st = r.status; try { rec.cache = r.headers.get('x-crm-cache') || ''; } catch (e) {}
      if (_wkShouldFallback_(url, o, r.status)) return _wkRetryDirect_(f, self, url, o, rec, 'HTTP ' + r.status, r);
      return r;
    }, function (e) {
      rec.ms = Date.now() - t0; rec.err = String((e && e.message) || e);
      if (_wkShouldFallback_(url, o, 0)) return _wkRetryDirect_(f, self, url, o, rec, 'lỗi mạng', null, e);
      throw e;
    });
    if (dkey) {
      _gsInflight[dkey] = chain;
      var done = function () { if (_gsInflight[dkey] === chain) delete _gsInflight[dkey]; };
      chain.then(done, done);
      return chain.then(_gsShare_);
    }
    return chain;
  };
})();

// TỰ LÙI VỀ APPS SCRIPT TRỰC TIẾP khi Worker cache lỗi (2026-10-27, bản quét app Duyên CRM trên Xiaomi/Android 16: Worker trả 502 cho orders/donPhones/cskhDuyenLite
// và 404 cho staffOverview/donPhones → danh sách khách rỗng, màn "chưa có dữ liệu"). NGUYÊN NHÂN GỐC: chỉ ĐĂNG NHẬP có đường dự phòng (js/14), còn mọi request dữ liệu
// đều đi Worker và không thử lại khi Worker lỗi. Nay: GET đọc-dữ-liệu qua Worker mà gặp 5xx/404/lỗi mạng → gọi lại đúng request đó THẲNG Apps Script; thành công thì
// các request sau trong phiên này đi thẳng luôn (KHÔNG ghi nhớ: Worker sống lại thì lần mở sau tự dùng lại). Không thử lại POST và các action ghi (tránh ghi 2 lần).
var _wkFellBack = false;
var _wkFbAt = 0, _wkToasted = false;
// THỬ LẠI WORKER SAU 90 s (29/11/2026): trước đây 1 lần Worker lỗi thoáng qua (vd 502 do lỗi Worker, hoặc "Failed to fetch" khi mạng di động rớt) đẩy CẢ PHIÊN sang Apps Script trực tiếp cho tới khi tải lại trang
// → customers 5,3 s / orders 9 s / cskhDuyenLite 13 s thay vì HIT vài ms (đo 29/11 22:06). Nay sau 90 s lùi, request kế tiếp tự quay về Worker; còn lỗi thì lùi lại như cũ (chỉ báo toast 1 lần mỗi lần mở trang).
function _wkMaybeRecover_() {
  try {
    if (_wkFellBack && typeof WORKER_URL !== 'undefined' && typeof GAS_URL_DIRECT !== 'undefined' && gsUrl === GAS_URL_DIRECT && Date.now() - _wkFbAt > 90000) { gsUrl = WORKER_URL; _wkFellBack = false; }
  } catch (e) {}
}
var _wkLastFb = null;   // {t, act, why, hdr, body}: LÝ DO Worker bị bỏ (28/11/2026). NGUYÊN NHÂN GỐC cần ghi: log chỉ giữ 12 request gần nhất nên khi phiên đã lùi về Apps Script, request Worker lỗi đã trôi mất → không biết Worker hỏng vì gì (520/1102/404?).
function _wkShouldFallback_(url, o, st) {
  try {
    if (typeof WORKER_URL === 'undefined' || typeof GAS_URL_DIRECT === 'undefined' || !GAS_URL_DIRECT || gsUrl !== WORKER_URL || url.indexOf(WORKER_URL) !== 0) return false;
    if (o && (o._noFb || (o.method && String(o.method).toUpperCase() !== 'GET'))) return false;
    var act = (url.match(/[?&]action=([A-Za-z0-9_]+)/) || [])[1] || '';
    if (/^(save|add|delete|set|update|replace|broadcastMark|sync|import|merge|upload|remove|create|clear)/i.test(act)) return false;
    return st === 0 || st === 404 || st >= 500;
  } catch (e) { return false; }
}
function _wkRetryDirect_(f, self, url, o, rec, why, origRes, origErr) {
  try {
    _wkLastFb = { t: Date.now(), act: (url.match(/[?&]action=([A-Za-z0-9_]+)/) || [])[1] || '?', why: why, hdr: '', body: '' };
    if (origRes) { try { _wkLastFb.hdr = origRes.headers.get('x-crm-cache') || ''; } catch (eh) {} try { var cl = origRes.clone(); cl.text().then(function (t) { if (_wkLastFb) _wkLastFb.body = String(t || '').slice(0, 140).replace(/\s+/g, ' '); }, function () {}); } catch (ec) {} }
    if (origErr) _wkLastFb.body = String((origErr && origErr.message) || origErr).slice(0, 140);
    try { sessionStorage.setItem('ome_wk_fb', JSON.stringify(_wkLastFb)); } catch (es) {}
  } catch (e0) {}
  var direct = GAS_URL_DIRECT + url.slice(WORKER_URL.length);
  if (!_wkFellBack) gsUrl = GAS_URL_DIRECT;   // đổi cả phiên để request sau khỏi qua Worker lỗi; chỉ khi thử lại thành công mới giữ (xem dưới)
  var prevUrl = WORKER_URL;
  return f.call(self, direct, o).then(function (r2) {
    if (r2.status >= 500 || r2.status === 404) { gsUrl = prevUrl; if (origRes) return origRes; throw origErr || new Error('HTTP ' + r2.status); }
    rec.fb = 1;
    _wkFbAt = Date.now();
    if (!_wkFellBack) { _wkFellBack = true; if (!_wkToasted) { _wkToasted = true; try { if (typeof toast === 'function') toast('⚠ Worker cache đang lỗi (' + why + ') — tạm gọi thẳng Apps Script.'); } catch (e) {} } }
    return r2;
  }, function (e2) { gsUrl = prevUrl; if (origRes) return origRes; throw origErr || e2; });
}

function _cdFmtLog() {
  return _gsNetLog.slice(-12).map(function (r) {
    var when = new Date(r.t).toTimeString().slice(0, 8);
    return '  ' + when + ' ' + r.a + ' → ' + (r.err ? 'LỖI MẠNG: ' + r.err : ('HTTP ' + r.st + (r.cache ? ' (' + r.cache + ')' : ''))) + (r.fb ? ' [đã thử lại thẳng Apps Script]' : '') + (r.ms != null ? ' · ' + r.ms + 'ms' : ' · đang chờ…');
  }).join('\n') || '  (chưa có request)';
}
function _cdTimeline() {
  try {
    var t0 = (window.performance && (performance.timeOrigin || (performance.timing && performance.timing.navigationStart))) || (_gsEarly[0] && _gsEarly[0].t) || 0;
    if (!_gsEarly.length) return '  (chưa có request)';
    var f = function (ms) { return (ms / 1000).toFixed(1) + 's'; };
    return _gsEarly.map(function (r) {
      var st = Math.max(0, r.t - t0), en = r.ms != null ? st + r.ms : null;   // Date.now() làm tròn có thể nhỏ hơn timeOrigin vài phần ms → kẹp ≥0 (tránh "+-0.0s")
      return '  +' + f(st) + (en != null ? ' → +' + f(en) : ' → (chưa xong)') + '  ' + r.a + ' · ' + (r.err ? 'LỖI' : (r.st != null ? r.st : '…')) + (r.cache ? ' ' + r.cache : '') + (r.dd ? ' [gộp với lời gọi trùng]' : '') + (r.fb ? ' [lùi Apps Script]' : '');
    }).join('\n');
  } catch (e) { return '  (không dựng được: ' + e.message + ')'; }
}
function _cdState() {
  var L = [], tok = '', exp = 0;
  try { tok = localStorage.getItem('ome_sess_token') || ''; exp = Number(localStorage.getItem('ome_sess_exp') || 0); } catch (e) {}
  var acc = (typeof _authAccount !== 'undefined' && _authAccount) ? _authAccount : null;
  L.push('Giờ: ' + new Date().toString().slice(0, 33) + ' · online=' + navigator.onLine);
  try { var c = navigator.connection; if (c) L.push('Mạng: ' + (c.effectiveType || '?') + ' · ' + (c.downlink || '?') + 'Mbps · rtt ' + (c.rtt || '?') + 'ms' + (c.saveData ? ' · tiết kiệm dữ liệu BẬT' : '')); } catch (e) {}
  L.push('Trang: ' + location.origin + ' · ' + innerWidth + 'x' + innerHeight);
  L.push('Máy chủ dữ liệu: ' + (typeof gsUrl !== 'undefined' ? gsUrl : '(chưa có)') + (typeof WORKER_URL !== 'undefined' && gsUrl === WORKER_URL ? '  [qua Worker cache]' : '  [Apps Script trực tiếp]'));
  L.push('Đăng nhập: ' + (tok ? 'có token phiên' + (exp ? ' (hết hạn ' + new Date(exp).toLocaleString('vi-VN') + (exp < Date.now() ? ' — ĐÃ HẾT HẠN' : '') + ')' : '') : 'KHÔNG có token') + ' · tài khoản=' + (acc ? ((acc.username || '?') + '/' + (acc.role || '?')) : 'chưa'));
  try { L.push('Dữ liệu trong bộ nhớ: allCustomers=' + (allCustomers || []).length + ' · customerMap=' + Object.keys(customerMap || {}).length + ' · cskhData=' + (Array.isArray(cskhData) ? cskhData.length : Object.keys(cskhData || {}).length)); } catch (e) { L.push('Dữ liệu trong bộ nhớ: (không đọc được: ' + e.message + ')'); }
  try { L.push('Đồng bộ: số lần lỗi liên tiếp=' + _autoSyncFailCount + ' · careSince=' + (_careSince || '(chưa có → sẽ kéo FULL)') + ' · cskhFail=' + _cskhFailCount); } catch (e) {}
  try {
    var fbr = _wkLastFb || JSON.parse(sessionStorage.getItem('ome_wk_fb') || 'null');
    if (fbr) L.push('Worker từng bị bỏ lúc ' + new Date(fbr.t).toTimeString().slice(0, 8) + ': action=' + fbr.act + ' · ' + fbr.why + (fbr.hdr ? ' · x-crm-cache=' + fbr.hdr : '') + (fbr.body ? ' · nội dung: ' + fbr.body : ''));
  } catch (e) {}
  var b = document.getElementById('sync-err-banner'); if (b) L.push('Thanh báo lỗi đồng bộ: ' + b.innerText.replace(/\s+/g, ' ').slice(0, 220));
  L.push('Request gần nhất:\n' + _cdFmtLog());
  L.push('Luồng chính (điện thoại bận hay không) — dùng để phân biệt "Apps Script chậm" với "máy đang dựng dữ liệu":\n' + _cdMainThread());
  L.push('Dòng thời gian mở app (45 request đầu, giây tính từ lúc tải trang):\n' + _cdTimeline());
  return L.join('\n');
}
async function _cdTest(label, url, opts) {
  opts = opts || {}; var ctl = new AbortController(), t0 = Date.now(), tm = setTimeout(function () { ctl.abort(); }, opts.timeout || 45000);
  try {
    var r = await fetch(url, { redirect: 'follow', signal: ctl.signal, _noFb: true, cache: opts.noStore ? 'no-store' : 'default' }), ms1 = Date.now() - t0, text = await r.text(), ms = Date.now() - t0, j = null, jerr = '';
    try { j = JSON.parse(text); } catch (e) { jerr = 'KHÔNG phải JSON (' + text.slice(0, 80).replace(/\s+/g, ' ') + '…)'; }
    var extra = j ? (j.error ? ' · BÁO LỖI: ' + j.error : (j.rows ? ' · rows=' + j.rows.length : '') + (j.ver ? ' · ver=' + j.ver : '') + (j.orders ? ' · orders=' + j.orders.length : '')) : ' · ' + jerr;
    var out = { ok: r.ok && !!j && !j.error, line: label + ': HTTP ' + r.status + ' · ' + ms + 'ms (có phản hồi sau ' + ms1 + 'ms) · ' + (text.length > 1048576 ? (text.length / 1048576).toFixed(1) + 'MB' : Math.round(text.length / 1024) + 'KB') + (r.headers.get('x-crm-cache') ? ' · cache=' + r.headers.get('x-crm-cache') : '') + extra };
    out.json = j; return out;
  } catch (e) { return { ok: false, line: label + ': LỖI MẠNG sau ' + (Date.now() - t0) + 'ms — ' + ((e && e.name === 'AbortError') ? 'QUÁ HẠN ' + ((opts.timeout || 45000) / 1000) + 's (không có phản hồi)' : (e && e.message || e)) }; }
  finally { clearTimeout(tm); }
}
async function _cdRun(deep, pre) {
  var out = [_cdState(), '', '══ ĐO TRỰC TIẾP TỪ MÁY NÀY ══'], sep = gsUrl.indexOf('?') > -1 ? '&' : '?';
  function flush() { pre.textContent = out.join('\n'); }
  flush();
  var direct = (typeof GAS_URL_DIRECT !== 'undefined') ? GAS_URL_DIRECT : '', viaWorker = (typeof WORKER_URL !== 'undefined' && gsUrl === WORKER_URL);
  // 0) ping: Apps Script trả lời ngay, KHÔNG mở Sheet → đo độ trễ thuần. Đọc kết quả: ping≈count ⇒ chậm do nền tảng Apps Script (cần Worker đọc thẳng Supabase); ping << count ⇒ chậm do mở/đọc Sheet (có thể tối ưu trong GAS).
  var t0p = await _cdTest('0) ping (Apps Script, không mở Sheet) qua ' + (viaWorker ? 'Worker' : 'máy chủ hiện tại'), gsUrl + sep + 'action=ping&_=' + Date.now(), { timeout: 20000 }); out.push(t0p.line); flush();
  // W) Worker sống không + có cache không (kể cả khi phiên này đang gọi thẳng Apps Script): ping qua Worker, rồi priceCatalogFlat 2 lần (lần 2 phải là HIT, vài chục ms).
  var tw0 = null, tw1 = null, tw2 = null;
  if (typeof WORKER_URL !== 'undefined' && WORKER_URL) {
    tw0 = await _cdTest('W0) ping qua WORKER', WORKER_URL + '?action=ping&_=' + Date.now(), { timeout: 20000 }); out.push(tw0.line); flush();
    var _tkq = ''; try { var _tk = localStorage.getItem('ome_sess_token') || ''; if (_tk) _tkq = '&token=' + encodeURIComponent(_tk); } catch (etk) {}   // Worker chỉ cache khi có token hợp lệ (BYPASS:no-valid-token) — phiên lùi Apps Script thì wrapper không tự gắn token cho URL Worker
    tw1 = await _cdTest('W1) priceCatalogFlat qua WORKER lần 1', WORKER_URL + '?action=priceCatalogFlat' + _tkq, { timeout: 45000, noStore: true }); out.push(tw1.line); flush();
    tw2 = await _cdTest('W2) priceCatalogFlat qua WORKER lần 2 (phải HIT)', WORKER_URL + '?action=priceCatalogFlat' + _tkq, { timeout: 45000, noStore: true }); out.push(tw2.line); flush();
  }
  var t1 = await _cdTest('1) count qua ' + (viaWorker ? 'Worker' : 'máy chủ hiện tại'), gsUrl + sep + 'action=count&_=' + Date.now(), { timeout: 20000 }); out.push(t1.line); flush();
  var t2 = null;
  if (direct && gsUrl !== direct) { t2 = await _cdTest('2) count gọi THẲNG Apps Script', direct + '?action=count&src=web&_=' + Date.now(), { timeout: 30000 }); out.push(t2.line); flush(); }
  var t3 = await _cdTest('3) customers (đầy đủ) qua ' + (viaWorker ? 'Worker' : 'máy chủ hiện tại'), gsUrl + sep + 'action=customers', { timeout: 60000 }); out.push(t3.line); flush();
  var t4, t5;
  if (deep) {
    t4 = await _cdTest('4) cskhDuyenLite (nguồn ~134k SĐT)', gsUrl + sep + 'action=cskhDuyenLite', { timeout: 90000 }); out.push(t4.line); flush();
    t5 = await _cdTest('5) orders (đơn hàng)', gsUrl + sep + 'action=orders', { timeout: 90000 }); out.push(t5.line); flush();
  }
  out.push('', '══ GỢI Ý ══');
  var tips = [];
  if (!t1.ok && t2 && t2.ok) tips.push('Worker KHÔNG gọi được nhưng Apps Script gọi thẳng được → mạng/máy này đang chặn hoặc làm đứt kết nối tới Worker. Tạm thời: mở CRM với ?worker=0 (gọi thẳng Apps Script) rồi báo mình.');
  if (!t1.ok && (!t2 || !t2.ok)) tips.push('Cả Worker lẫn Apps Script đều không phản hồi → điện thoại đang không ra Internet được (Wi-Fi/4G yếu, bật chế độ tiết kiệm dữ liệu, VPN/DNS chặn) hoặc Google bị chặn.');
  if (t1.ok && !t3.ok) tips.push('count được nhưng customers thì không: ' + (t3.json && t3.json.error ? 'máy chủ báo lỗi "' + t3.json.error + '" (kiểm tra đăng nhập/quyền).' : 'phản hồi quá chậm/quá lớn hoặc bị cắt giữa chừng (xem thời gian & dung lượng ở trên).'));
  if (/KHÔNG có token/.test(out[0])) tips.push('Chưa có token đăng nhập trên máy này → đăng nhập lại.');
  if (/ĐÃ HẾT HẠN/.test(out[0])) tips.push('Phiên đăng nhập đã hết hạn → đăng nhập lại.');
  // NGUYÊN NHÂN GỐC báo động giả: ảnh chụp trạng thái (out[0]) lấy ở ĐẦU, còn các phép đo mất ~15-20 s trên 4G yếu → trang vừa mở thì lúc chụp allCustomers=0 và request còn "đang chờ", nhưng gợi ý cuối vẫn kết luận "lỗi xử lý phía trang". Nay đọc LẠI số khách hiện tại + số request còn chờ.
  var liveN = -1; try { liveN = (allCustomers || []).length; } catch (eN) {}
  var pend = 0; try { pend = _gsNetLog.filter(function (r) { return r && r.st === undefined && !r.err && r.ms == null; }).length; } catch (eP) {}
  if (t1.ok && t3.ok && /allCustomers=0/.test(out[0])) {
    if (liveN > 0) tips.push('Lúc bắt đầu đo trang chưa tải xong (0 khách), nhưng bây giờ đã có ' + liveN + ' khách → bình thường, không có lỗi xử lý phía trang.');
    else if (liveN === 0 && pend > 0) tips.push('Trang vẫn đang tải (' + pend + ' yêu cầu còn chờ phản hồi, mạng chậm) → CHƯA kết luận được. Đợi khoảng 30 giây rồi bấm “Kiểm tra đầy đủ” lại; nếu lúc đó vẫn 0 khách mới là lỗi.');
    else if (liveN === 0) tips.push('Máy chủ trả dữ liệu bình thường nhưng bộ nhớ trang vẫn 0 khách → lỗi xử lý phía trang (gửi nguyên báo cáo này cho mình).');
  }
  if (tw0 && !tw0.ok) tips.push('Worker KHÔNG trả lời ping → Worker đang hỏng/hết hạn mức; CRM sẽ lùi về Apps Script (chậm). Xem dòng "Worker từng bị bỏ" ở trên để biết lỗi gì.');
  if (tw0 && tw0.ok && tw2 && /no-valid-token/i.test(tw2.line)) tips.push('W1/W2 báo BYPASS:no-valid-token: phiên đăng nhập hết hạn/không có token nên Worker không cache — đăng nhập lại rồi chạy lại.');
  else if (tw0 && tw0.ok && tw2 && !/cache=(HIT|SWR)/i.test(tw2.line)) tips.push('Worker sống nhưng priceCatalogFlat lần 2 KHÔNG phải HIT → Worker không giữ được cache; gửi mình dòng W1/W2.');
  if (!tips.length) tips.push('Các phép đo đều OK.');
  tips.forEach(function (t) { out.push('• ' + t); }); flush();
  return out.join('\n');
}
// ── ⚡ TĂNG TỐC DANH SÁCH ĐƠN (S2c): bật/tắt/xem bản sao `donPhones` trên Supabase NGAY TRONG CRM (không cần Apps Script Editor / Cloudflare).
// NGUYÊN NHÂN GỐC thêm: bật S2c trước đây phải chạy hàm trong Editor + thêm biến Cloudflare — cần máy tính. Nay gọi action GAS sbBlobStatus (GET) / sbBlobSet (POST) bằng khoá quản trị (adminKey).
function _cdFmtBytes_(n) { n = Number(n) || 0; return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.round(n / 1024) + ' KB'; }
function _cdFmtAge_(sec) { sec = Number(sec); if (!isFinite(sec) || sec < 0) return '?'; return sec < 90 ? Math.round(sec) + ' giây' : sec < 5400 ? Math.round(sec / 60) + ' phút' : (sec / 3600).toFixed(1) + ' giờ'; }
function _cdBoostFmt_(d) {
  if (!d) return 'Không đọc được trạng thái.';
  if (d.error) return '⚠ Máy chủ báo lỗi: ' + d.error;
  var st = d.status || d, L = [];
  if (d.status && d.on === true) L.push(d.publish && d.publish.ok ? '✅ Đã bật và ghi bản sao (' + _cdFmtBytes_(d.publish.bytes) + (d.ms ? ', mất ' + Math.round(d.ms / 1000) + ' giây' : '') + ').' : '⚠ Đã bật công tắc nhưng CHƯA ghi được bản sao: ' + ((d.publish && (d.publish.reason || d.publish.skipped)) || 'không rõ lý do'));
  if (d.status && d.on === true && d.trigger) L.push(/^LOI/i.test(d.trigger) ? '⚠ ' + d.trigger : '⏱ ' + d.trigger);
  if (d.status && d.on === false) L.push('⏹ Đã tắt và huỷ bản sao — mọi lời gọi đi Apps Script như cũ.');
  L.push('Công tắc: ' + (st.on ? 'BẬT' : 'TẮT') + ' · Supabase: ' + (st.configured ? 'đã cấu hình' : '⚠ CHƯA cấu hình'));
  L.push('Bản sao danh sách đơn: ' + (st.row ? (st.row.ok ? 'dùng được' : 'đã huỷ (đợi làm mới ≤5 phút)') + ' · ' + _cdFmtBytes_(st.row.n_bytes) + ' · cách đây ' + _cdFmtAge_(st.ageSec) : 'chưa có' + (st.rowErr ? ' (' + st.rowErr + ')' : '')));
  if (typeof st.heartbeat === 'number') L.push('Nhịp tim 5 phút (tự làm mới bản sao): ' + (st.heartbeat > 0 ? 'đã cài' : '⚠ CHƯA cài — bấm “Bật” để cài tự động'));
  else if (st.heartbeatErr) L.push('Nhịp tim: không kiểm tra được (' + st.heartbeatErr + ')');
  L.push('Bản quyền (acl): ' + (st.acl ? (st.acl.ok ? 'ok' : 'đã huỷ') + ' · cách đây ' + _cdFmtAge_(st.aclAgeSec) : 'chưa có — Worker sẽ chưa dùng bản sao'));
  if (st.err) L.push('Lỗi gần nhất: ' + st.err);
  if (st.on && st.row && st.row.ok && st.acl && st.acl.ok) L.push('→ Sẵn sàng: bấm “Đo thử” — dòng cache phải là NATIVE-BLOB.');
  return L.join('\n');
}
async function _cdBoostCall_(kind) {
  var k = (typeof _adminKeyGet === 'function') ? _adminKeyGet() : '';
  if (!k) return 'Cần khoá quản trị (adminKey trong sheet Settings) — chưa nhập.';
  var ctl = new AbortController(), tm = setTimeout(function () { ctl.abort(); }, kind === 'on' ? 120000 : 40000), sep = gsUrl.indexOf('?') > -1 ? '&' : '?';
  try {
    var r = (kind === 'status')
      ? await fetch(gsUrl + sep + 'action=sbBlobStatus&adminKey=' + encodeURIComponent(k) + '&_=' + Date.now(), { redirect: 'follow', signal: ctl.signal, _noFb: true })
      : await fetch(gsUrl, { method: 'POST', redirect: 'follow', signal: ctl.signal, _noFb: true, body: JSON.stringify({ action: 'sbBlobSet', adminKey: k, on: kind === 'on' }) });
    var text = await r.text(), d = null;
    try { d = JSON.parse(text); } catch (e) { return 'Phản hồi không phải JSON (HTTP ' + r.status + '): ' + text.slice(0, 120).replace(/\s+/g, ' '); }
    if (d && d.error && /adminKey|khoa quan tri/i.test(d.error)) { try { localStorage.removeItem('ome_admin_key'); } catch (e2) {} return _cdBoostFmt_(d) + '\n(Đã xoá khoá đã lưu — bấm lại để nhập khoá đúng.)'; }
    return _cdBoostFmt_(d);
  } catch (e) { return 'Lỗi mạng: ' + ((e && e.name === 'AbortError') ? 'quá hạn, không có phản hồi' : (e && e.message || e)); }
  finally { clearTimeout(tm); }
}
async function _cdBoostMeasure_() {
  var base = (typeof WORKER_URL !== 'undefined' && WORKER_URL) ? WORKER_URL : gsUrl, tkq = '';
  try { var tk = localStorage.getItem('ome_sess_token') || ''; if (tk) tkq = '&token=' + encodeURIComponent(tk); } catch (e) {}
  var u = base + (base.indexOf('?') > -1 ? '&' : '?') + 'action=donPhones' + tkq, a = await _cdTest('donPhones lần 1', u, { timeout: 90000, noStore: true }), b = await _cdTest('donPhones lần 2', u, { timeout: 90000, noStore: true });
  return a.line + '\n' + b.line + '\n' + (/cache=NATIVE-BLOB/i.test(a.line + b.line) ? '→ ĐANG CHẠY QUA SUPABASE (nhanh).' : '→ Chưa qua Supabase (đang đi Apps Script như cũ) — kiểm tra “Xem”: cần bản sao + bản quyền đều ok.');
}
function openConnDiag() {
  var ov = document.getElementById('cd-overlay'); if (ov) ov.remove();
  ov = document.createElement('div'); ov.id = 'cd-overlay';
  ov.style.cssText = 'position:fixed;inset:0;z-index:5000;background:rgba(0,0,0,.45);display:flex;align-items:flex-start;justify-content:center;padding-top:3vh';
  ov.innerHTML = '<div style="width:min(760px,96vw);max-height:calc(var(--vh,1vh)*92);display:flex;flex-direction:column;background:var(--surface,#fff);color:var(--text,#111);border-radius:12px;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.3)">' +
    '<div style="display:flex;gap:8px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--border,#ddd)"><b>🩺 Chẩn đoán kết nối</b><span style="flex:1"></span>' +
    '<button type="button" class="btn secondary sm" id="cd-deep">Kiểm tra đầy đủ</button><button type="button" class="btn secondary sm" id="cd-copy">📋 Sao chép</button><button type="button" class="btn secondary sm" id="cd-x">✕</button></div>' +
    '<div style="padding:8px 14px;border-bottom:1px solid var(--border,#ddd);display:flex;gap:6px;flex-wrap:wrap;align-items:center"><b style="font-size:12px">⚡ Tăng tốc danh sách đơn</b><span style="flex:1"></span>' +
    '<button type="button" class="btn secondary sm" id="cd-b-st">Xem</button><button type="button" class="btn sm" id="cd-b-on">Bật</button><button type="button" class="btn secondary sm" id="cd-b-off">Tắt</button><button type="button" class="btn secondary sm" id="cd-b-ms">Đo thử</button>' +
    '<div id="cd-b-msg" style="flex-basis:100%;font-size:11.5px;line-height:1.45;white-space:pre-wrap;word-break:break-word;color:var(--muted,#555)"></div></div>' +
    '<pre id="cd-pre" style="margin:0;padding:12px 14px;overflow:auto;font-size:11.5px;line-height:1.45;white-space:pre-wrap;word-break:break-word">Đang đo…</pre></div>';
  document.body.appendChild(ov);
  var pre = ov.querySelector('#cd-pre'), busy = false;
  function go(deep) { if (busy) return; busy = true; _cdRun(deep, pre).then(function () { busy = false; }, function (e) { busy = false; pre.textContent += '\n\nLỖI CHẨN ĐOÁN: ' + (e && e.message || e); }); }
  var bmsg = ov.querySelector('#cd-b-msg'), bbusy = false;
  function boost(kind) {
    if (bbusy) return; bbusy = true; bmsg.textContent = kind === 'on' ? 'Đang bật và ghi bản sao (khoảng 10–30 giây)…' : 'Đang xử lý…';
    var job = kind === 'measure' ? _cdBoostMeasure_() : _cdBoostCall_(kind);
    job.then(function (t) { bmsg.textContent = t; bbusy = false; }, function (e) { bmsg.textContent = 'Lỗi: ' + (e && e.message || e); bbusy = false; });
  }
  ov.querySelector('#cd-b-st').onclick = function () { boost('status'); };
  ov.querySelector('#cd-b-on').onclick = function () { boost('on'); };
  ov.querySelector('#cd-b-off').onclick = function () { if (confirm('Tắt tăng tốc? Danh sách đơn sẽ chậm lại như trước.')) boost('off'); };
  ov.querySelector('#cd-b-ms').onclick = function () { boost('measure'); };
  ov.querySelector('#cd-x').onclick = function () { ov.remove(); };
  ov.addEventListener('click', function (e) { if (e.target === ov) ov.remove(); });
  ov.querySelector('#cd-deep').onclick = function () { go(true); };
  ov.querySelector('#cd-copy').onclick = function () {
    var t = pre.textContent, ok = false;
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t); ok = true; } } catch (e) {}
    if (!ok) { var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.select(); try { document.execCommand('copy'); ok = true; } catch (e) {} ta.remove(); }
    if (typeof toast === 'function') toast(ok ? 'Đã sao chép báo cáo' : 'Không sao chép được — bôi đen & copy tay');
  };
  go(false);
}
// Lỗi đồng bộ phải THẤY ĐƯỢC ngay cả khi chưa có khách (màn "Tải file Excel…"): phản chiếu showSyncErrorBanner lên #empty-view.
function _evNetErr(msg) {
  var ev = document.getElementById('empty-view'); if (!ev) return;
  var vis = ev.offsetParent !== null || getComputedStyle(ev).display !== 'none'; if (!vis) return;
  var box = document.getElementById('ev-neterr');
  if (!box) { box = document.createElement('div'); box.id = 'ev-neterr'; box.style.cssText = 'margin:0 0 14px;padding:10px 12px;border:1px solid #fca5a5;background:#fef2f2;color:#991b1b;border-radius:8px;font-size:13px;max-width:520px;text-align:left'; ev.insertBefore(box, ev.firstChild); }
  box.innerHTML = '⚠ <b>Chưa tải được dữ liệu từ máy chủ</b> — đây KHÔNG phải “chưa có file”.<br>' + (msg ? esc(String(msg)) : 'Auto-sync thất bại.') +
    '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn sm" onclick="syncFromGS({pullOrders:true,manual:true})">↻ Thử lại</button><button type="button" class="btn secondary sm" onclick="openConnDiag()">🩺 Chẩn đoán kết nối</button></div>';
}
(function () {
  var orig = window.showSyncErrorBanner;
  if (typeof orig === 'function') window.showSyncErrorBanner = function (msg) { try { orig.apply(this, arguments); } finally { try { _evNetErr(msg); } catch (e) {} } };
  window.addEventListener('load', function () { try { if (/[?&]diag=1/.test(location.search)) setTimeout(openConnDiag, 800); } catch (e) {} });
})();
