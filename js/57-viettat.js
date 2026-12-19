// ═══════════════════════════════════════════════════════
//  VIẾT TẮT trên CRM (2026-10-25, Duyên yêu cầu tích hợp app "Viết Tắt" vào Pancake AI + CRM)
//  (1) QUẢN LÝ: tab ZALO AI → "⌨️ Viết tắt" — thêm/sửa/xoá. Dữ liệu = sheet "VietTat" (gas_v13.js khối VIET TAT), CÙNG nguồn với extension Pancake AI
//      (extension-pancake/pancake-viettat.js). Mục CHUNG (cả team) chỉ admin sửa; mục RIÊNG mỗi người tự quản (server quyết định, không tin trình duyệt).
//  (2) GÕ TẮT trong CRM: ô nhiều dòng (<textarea>: ghi chú, tin nhắn...) — gõ viết tắt/từ khoá → Tab chèn nội dung (↑↓ đổi, Alt+1…8, Esc đóng).
//      Chỉ textarea (không đụng ô tên/SĐT/ô tìm); ô muốn tắt: thêm thuộc tính data-vt="off". Logic khớp/biến PHẢI giống pancake-viettat.js.
//  (3) THƯ MỤC CON + ẢNH (2026-10-25): nhóm = đường dẫn "Túi tiền/Cổ" (tối đa 3 cấp, hiện dạng cây); mỗi mục gắn được ẢNH CÓ SẴN trên Drive (dán link file/thư mục →
//      server action vietTatResolveImages trả danh sách; CHỈ lưu ID tham chiếu, không tải lên lại). Ảnh phải chia sẻ cho tài khoản chạy GAS.
//  (4) THÊM ẢNH (2026-10-25, Duyên): 2 cách — (a) dán link Google Drive (ảnh/thư mục có sẵn, không tải lại); (b) "📷 Chọn ảnh từ máy / điện thoại": CHỌN NHIỀU ảnh 1 lúc
//      (Chrome máy tính, Safari iOS, Chrome Android), tự NÉN (cạnh dài ≤1600px, JPEG) rồi tải từng ảnh qua action vietTatUploadImage (2 luồng). Tối đa 50 ảnh/mục.
//  (5) SAFARI iPHONE/iPAD + điện thoại (2026-10-25): iPhone KHÔNG có phím Tab/Alt → gợi ý gõ tắt CHẠM để chọn (touchend), hàng gợi ý cao ≥44px, đặt theo visualViewport (không bị bàn phím che),
//      ô nhập cỡ chữ 16px (Safari không tự phóng to khi chạm), giải phóng canvas sau khi nén ảnh (Safari giới hạn bộ nhớ canvas). Dùng: Safari → Chia sẻ → Thêm vào MH chính (chạy như app).
//  Biến: {tên} {tên khách} (chữ cuối) · {tên đầy đủ} · {ngày} {ngày mai} {giờ} {thứ}. Tên khách = khách đang mở ở ngăn hồ sơ (nếu có) hoặc gõ kèm sau viết tắt (ch Huyền).
// ═══════════════════════════════════════════════════════
var _vtSt = { list: [], canTeam: false, me: '', at: 0, loading: null, err: '' };
var _VT_STALE_MS = 5 * 60 * 1000;
var _vtTouch = (function () { try { return !!(window.matchMedia && matchMedia('(pointer:coarse)').matches); } catch (e) { return false; } })();   // iPhone/iPad/Android: không có phím Tab/Alt/mũi tên
(function () {   // ô nhập trong khu Viết tắt: cỡ chữ 16px trên màn cảm ứng (iOS Safari tự phóng to trang khi chạm vào ô <16px); nút ≥40px dễ chạm
  try { var st = document.createElement('style'); st.textContent = '@media (pointer:coarse){#vt-section input,#vt-section textarea,#vt-section select{font-size:16px!important}#vt-section .btn{min-height:40px}}'; document.head.appendChild(st); } catch (e) {}
})();
var _vtDraftImgs = [];   // ảnh của mục đang mở trong form: [{id,name}]
var _VT_MAX_IMGS = 50, _VT_MAX_SIDE = 1600, _VT_MAX_BYTES = 3 * 1024 * 1024, _VT_UPLOAD_WORKERS = 2;   // 50 ảnh/mục; ảnh tải lên ≤3MB (extension chỉ đọc được ≤3MB)
var _vtUploadSeq = 0, _vtUploading = 0;   // seq đổi mỗi lần mở/đóng form → tải dở của mục cũ không chui sang mục mới
// TỆP GHI ÂM (2026-11-14, Duyên: "thêm được tệp ghi âm, không cần bấm ghi âm tay"): cùng cách với ảnh — lưu ID Drive, mỗi mục ≤10 tệp, mỗi tệp ≤10MB (khớp GAS VIETTAT_MAX_AUDIOS / VIETTAT_AUDIO_MAX_BYTES).
var _vtTargetCard = '', _vtCidSeq = 0;   // thẻ Nội dung đang được thêm ảnh/ghi âm ('' = kèm MỌI nội dung); mỗi thẻ có _cid riêng để kéo ▲▼ vẫn giữ ảnh
var _vtDraftAuds = [];   // [{id,name,url?}] — url = blob cục bộ để nghe thử tệp vừa chọn (tệp đã lưu trên server nghe qua action vietTatAudio)
var _VT_MAX_AUDS = 10, _VT_AUD_MAX_BYTES = 10 * 1024 * 1024, _vtAudSeq = 0, _vtAudUploading = 0, _vtAudPlayer = null;
function _vtThumb(id) { return 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w120'; }

function _vtFold(s) { return String(s || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[̀-ͯ]/g, ''); }
// 2026-12-11: TÌM THÔNG MINH — gõ NHIỀU TỪ (cách nhau dấu cách/chấm/phẩy) thì mẫu phải khớp ĐỦ các từ (vd "gia nhan" ra 1BGnhankim…); mẫu khớp VIẾT TẮT xếp lên đầu.
function _vtTokens(q) { return String(q || '').split(/[\s.,;]+/).filter(Boolean); }
function _vtScore(s, toks) {
  var a = _vtFold(s.abbr), a2 = a.replace(/^\d+/, ''), k = _vtFold(s.keyword), n = _vtFold(s.nhom), sc = 0;
  toks.forEach(function (t) {
    if (a === t || a2 === t) sc += 100; else if (a2.indexOf(t) === 0) sc += 60; else if (a.indexOf(t) >= 0) sc += 40;
    if (k.indexOf(t) >= 0) sc += 20; if (n.indexOf(t) >= 0) sc += 5;
  });
  return sc;
}
function _vtEsc(s) { return (typeof esc === 'function') ? esc(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
function _vtGiven(n) { return String(n).trim().split(/\s+/).pop(); }
function _vtUsesName(s) { return s.options.some(function (o) { return o.indexOf('{tên') >= 0; }); }
function _vtResolve(t, name) {
  var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); }, f = function (x) { return p(x.getDate()) + '/' + p(x.getMonth() + 1) + '/' + x.getFullYear(); };
  t = t.split('{ngày mai}').join(f(new Date(Date.now() + 864e5))).split('{ngày}').join(f(d))
    .split('{giờ}').join(p(d.getHours()) + ':' + p(d.getMinutes())).split('{thứ}').join(d.toLocaleDateString('vi-VN', { weekday: 'long' }));
  if (name) t = t.split('{tên đầy đủ}').join(name.trim()).split('{tên khách}').join(_vtGiven(name)).split('{tên}').join(_vtGiven(name));
  return t;
}
function _vtMatch(w) {
  var lw = w.toLowerCase(), fw = _vtFold(w), kwOn = vtCrmKwOn();
  return _vtSt.list.filter(function (s) {
    return String(s.abbr).toLowerCase() === lw ||
      (kwOn && w.length >= 2 && String(s.keyword || '').split(',').some(function (k) { k = _vtFold(k.trim()); return k && k.indexOf(fw) === 0; }));
  });
}
// 💡 Gợi ý khi gõ trên CRM (Duyên 2026-12-16): BẬT (mặc định) = gõ từ khoá cũng hiện gợi ý; TẮT = chỉ hiện khi gõ ĐÚNG viết tắt. Lưu riêng từng máy (localStorage ome_vt_crm_kw = '0' là tắt).
function vtCrmKwOn() { try { return localStorage.getItem('ome_vt_crm_kw') !== '0'; } catch (e) { return true; } }
function vtCrmKwSet(on) {
  try { localStorage.setItem('ome_vt_crm_kw', on ? '1' : '0'); } catch (e) {}
  var cb = document.getElementById('vt-crm-kw'); if (cb) cb.checked = !!on;
  if (typeof toast === 'function') toast(on ? '💡 Đã BẬT gợi ý khi gõ: gõ từ khoá cũng hiện mẫu' : '💡 Đã TẮT gợi ý khi gõ: phải gõ đúng viết tắt mới hiện mẫu');
}
(function () { function sync() { var cb = document.getElementById('vt-crm-kw'); if (cb) cb.checked = vtCrmKwOn(); } if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync(); })();
function _vtAnalyze(before) {
  if (!before || /\s$/.test(before)) return null;
  var toks = []; before.replace(/\S+/g, function (m, i) { toks.push([m, i]); return m; });
  for (var k = 1; k <= 2; k++) {            // kiểu "viết tắt + tên": ch Thanh Huyền
    if (toks.length <= k) break;
    var a = toks[toks.length - 1 - k];
    var h = _vtSt.list.filter(function (s) { return String(s.abbr).toLowerCase() === a[0].toLowerCase() && _vtUsesName(s); });
    if (h.length) return { hits: h, span: before.slice(a[1]), typed: toks.slice(-k).map(function (t) { return t[0]; }).join(' ') };
  }
  var w = toks[toks.length - 1][0], hh = _vtMatch(w);
  return hh.length ? { hits: hh, span: w, typed: null } : null;
}
function _vtCustomerName() {
  try { if (typeof currentPhone !== 'undefined' && currentPhone && typeof allCustomers !== 'undefined') { var c = allCustomers.find(function (x) { return x.phone === currentPhone; }); if (c && c.name && c.name !== c.phone) return c.name; } } catch (e) {}
  return null;
}


// ---------- DÙNG NHANH trên điện thoại (2026-11-14, Duyên: "tối ưu app thiết kế thông minh dễ sử dụng") ----------
// Điện thoại không có phím Tab → chạm vào nội dung 1 mục = sao chép (tự thay {tên} bằng khách đang mở); 6 mục dùng gần nhất hiện thành chip ở đầu danh sách (nhớ trong localStorage, riêng từng máy).
var _VT_RECENT_KEY = 'vt_recent', _VT_RECENT_MAX = 6;
function _vtRecent() { try { var a = JSON.parse(localStorage.getItem(_VT_RECENT_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } }
function _vtPushRecent(id) { try { var a = _vtRecent().filter(function (x) { return x !== id; }); a.unshift(id); localStorage.setItem(_VT_RECENT_KEY, JSON.stringify(a.slice(0, _VT_RECENT_MAX))); } catch (e) {} }
// ĐẾM LƯỢT DÙNG (2026-11-14): chạm để chép HOẶC gõ tắt rồi Tab/chạm gợi ý trong ô chat đều tính 1 lượt. Lưu localStorage riêng từng máy (key vt_usage {id: số lượt}) — phục vụ sắp xếp "Dùng nhiều nhất".
var _VT_USAGE_KEY = 'vt_usage', _VT_SORT_KEY = 'vt_sort';
function _vtUsage() { try { var o = JSON.parse(localStorage.getItem(_VT_USAGE_KEY) || '{}'); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (e) { return {}; } }
var _VT_PENDING_KEY = 'vt_usage_pending', _vtUsageBusy = false, _vtUsageTimer = null, _vtUsagePulled = false;
// ĐỒNG BỘ giữa các máy (2026-11-14): lượt mới gom vào vt_usage_pending (delta chưa gửi) → gửi action vietTatUsage (server CỘNG DỒN theo tên người dùng, trả về TỔNG) sau 4s kể từ lượt cuối,
// khi tải xong danh sách (1 lần/phiên để KÉO tổng về), và khi đóng/ẩn tab. Gửi lỗi → giữ nguyên delta, thử lại lần sau (không mất lượt, không lặp vô hạn). vt_usage luôn = tổng server + delta chưa gửi.
function _vtPending() { try { var o = JSON.parse(localStorage.getItem(_VT_PENDING_KEY) || '{}'); return (o && typeof o === 'object' && !Array.isArray(o)) ? o : {}; } catch (e) { return {}; } }
function _vtSavePending(o) { try { localStorage.setItem(_VT_PENDING_KEY, JSON.stringify(o)); } catch (e) {} }
function _vtNoteUse(id) {
  if (!id) return; _vtPushRecent(id);
  try {
    if (localStorage.getItem(_VT_PENDING_KEY) === null) _vtSavePending(_vtUsage());   // lần đầu có đồng bộ: gửi nốt số lượt cũ đã đếm riêng trên máy này
    var u = _vtUsage(); u[id] = (+u[id] || 0) + 1; localStorage.setItem(_VT_USAGE_KEY, JSON.stringify(u));
    var pd = _vtPending(); pd[id] = (+pd[id] || 0) + 1; _vtSavePending(pd);
  } catch (e) {}
  clearTimeout(_vtUsageTimer); _vtUsageTimer = setTimeout(vtSyncUsage, 4000);
}
function vtSyncUsage() {
  clearTimeout(_vtUsageTimer);
  if (_vtUsageBusy || typeof gsUrl === 'undefined' || !gsUrl) return Promise.resolve(false);
  try { if (localStorage.getItem(_VT_PENDING_KEY) === null) _vtSavePending(_vtUsage()); } catch (e) {}
  var sent = _vtPending(); _vtUsageBusy = true;
  return fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'vietTatUsage', delta: sent }) })
    .then(function (r) { return r.json(); })
    .then(function (d) {
      if (!d || !d.ok || !d.counts || typeof d.counts !== 'object') return false;   // chưa đăng nhập / bận / lỗi → giữ delta
      var cur = _vtPending(), rest = {}; Object.keys(cur).forEach(function (k) { var n = (+cur[k] || 0) - (+sent[k] || 0); if (n > 0) rest[k] = n; });
      _vtSavePending(rest);
      var tot = {}; Object.keys(d.counts).forEach(function (k) { tot[k] = +d.counts[k] || 0; }); Object.keys(rest).forEach(function (k) { tot[k] = (tot[k] || 0) + rest[k]; });
      try { localStorage.setItem(_VT_USAGE_KEY, JSON.stringify(tot)); } catch (e) {}
      _vtUsagePulled = true; if (_vtSortMode() === 'used') vtRender();
      return true;
    })
    .catch(function () { return false; })
    .then(function (v) { _vtUsageBusy = false; return v; });
}
document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden' && Object.keys(_vtPending()).length) vtSyncUsage(); });
window.addEventListener('pagehide', function () { if (Object.keys(_vtPending()).length) vtSyncUsage(); });
function _vtSortMode() { try { return localStorage.getItem(_VT_SORT_KEY) === 'used' ? 'used' : 'folder'; } catch (e) { return 'folder'; } }
function vtSetSort(v) { try { localStorage.setItem(_VT_SORT_KEY, v === 'used' ? 'used' : 'folder'); } catch (e) {} vtRender(); }
function _vtCopyText(t) {
  return (navigator.clipboard && navigator.clipboard.writeText ? navigator.clipboard.writeText(t).then(function () { return true; }, function () { return false; }) : Promise.resolve(false)).then(function (ok) {
    if (ok) return true;
    try { var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(ta); ta.focus(); ta.select(); var r = document.execCommand('copy'); document.body.removeChild(ta); return !!r; } catch (e) { return false; }
  });
}
function vtCopyOption(id, i) {
  var s = _vtSt.list.find(function (x) { return x.id === id; }); if (!s || !s.options[i || 0]) return Promise.resolve(false);
  var name = _vtCustomerName(), raw = s.options[i || 0], txt = _vtResolve(raw, name);
  return _vtCopyText(txt).then(function (ok) {
    if (ok) _vtNoteUse(s.id);
    if (typeof toast === 'function') toast(ok ? '📋 Đã chép "' + s.abbr + '"' + (/\{tên/.test(txt) ? ' — chưa chọn khách nên {tên} giữ nguyên' : '') + ' — dán vào ô chat' : 'Không chép được — chọn chữ rồi chép tay');
    vtRender(); return ok;
  });
}

// ---------- FORM THÔNG MINH (2026-11-14): báo trùng viết tắt ngay lúc gõ + gợi ý viết tắt từ chữ cái đầu nội dung + gom ảnh/ghi âm vào mục thu gọn ----------
// Server KHÔNG chặn trùng viết tắt (gõ "ch" ra cả các mục cùng tên) → đây chỉ là CẢNH BÁO MỀM, vẫn lưu được. So khớp theo chữ thường giống lúc gõ tắt (_vtMatch).
function _vtSameAbbr(v, id) { var lv = String(v || '').toLowerCase(); return _vtSt.list.filter(function (x) { return x.id !== id && String(x.abbr).toLowerCase() === lv; }); }
// GOM TRÙNG VIẾT TẮT (2026-12-02): đặt viết tắt MỚI trùng viết tắt đã có → tự đánh số (tuitien → tuitien1, tuitien2...) và gom hết vào MỘT thư mục tên là từ gốc (tuitien).
function _vtBase(a) { a = String(a || '').trim(); return a.replace(/\d+$/, '') || a; }
function _vtNextAbbr(abbr) { var base = _vtBase(abbr), n = 1; while (_vtSameAbbr(base + n, '').length && n < 200) n++; return (base + n).slice(0, 30); }
function _vtScopeLabel(x) { return (x.fromTpl ? '📝 Mẫu tin' : x.scope === 'team' ? '👥 Chung' : '🙋 Của tôi') + (x.nhom ? ' · ' + String(x.nhom).split('/').join(' › ') : ''); }
function _vtSuggestAbbr(text, id) {
  var words = _vtFold(String(text || '').split(/\n/)[0]).replace(/\{[^}]*\}/g, ' ').split(/[^a-z0-9]+/).filter(Boolean);
  if (!words.length) return '';
  var ab = words.length === 1 ? words[0].slice(0, 3) : words.slice(0, 4).map(function (w) { return w.charAt(0); }).join('');
  if (ab.length < 2) return '';
  var cand = ab, n = 2; while (_vtSameAbbr(cand, id).length && n < 20) { cand = ab + n; n++; }
  return cand.slice(0, 30);
}
function vtAbbrCheck() {
  var inp = document.getElementById('vt-f-abbr'), msg = document.getElementById('vt-f-abbrmsg'); if (!inp || !msg) return;
  var v = inp.value.trim(), id = document.getElementById('vt-f-id').value, html = '';
  if (!v) {
    var t0 = document.querySelector('#vt-f-opts textarea'), sg = t0 ? _vtSuggestAbbr(t0.value, id) : '';
    if (sg) html = '<span style="color:var(--muted)">💡 Gợi ý viết tắt:</span> <button type="button" class="btn sm" data-vta="' + _vtEsc(sg) + '" style="min-height:32px">' + _vtEsc(sg) + '</button> <span style="color:var(--muted)">(chạm để dùng)</span>';
  } else if (/\s/.test(v)) html = '<span style="color:#dc2626">⚠ Viết tắt phải là 1 từ, không có khoảng trắng.</span>';
  else {
    var same = _vtSameAbbr(v, id);
    html = (same.length && !id) ? '<span style="color:#b45309">📁 "' + _vtEsc(v) + '" đã dùng ở: ' + same.slice(0, 3).map(function (x) { return _vtEsc(_vtScopeLabel(x)); }).join('; ') + (same.length > 3 ? ' (+' + (same.length - 3) + ' mục nữa)' : '') + ' → khi lưu sẽ tự đặt tên <b>' + _vtEsc(_vtNextAbbr(v)) + '</b> và gom cùng thư mục <b>' + _vtEsc(_vtBase(v)) + '</b>. Gõ "' + _vtEsc(_vtBase(v)) + '" ở ô chat sẽ hiện cả nhóm.</span>' : same.length ? '<span style="color:#b45309">⚠ "' + _vtEsc(v) + '" đã dùng ở: ' + same.slice(0, 3).map(function (x) { return _vtEsc(_vtScopeLabel(x)); }).join('; ') + (same.length > 3 ? ' (+' + (same.length - 3) + ' mục nữa)' : '') + ' — gõ "' + _vtEsc(v) + '" sẽ hiện cả các mục đó. Vẫn lưu được; muốn tách riêng thì đổi tên viết tắt.</span>' : '<span style="color:#16a34a">✓ Chưa trùng viết tắt nào.</span>';
  }
  msg.innerHTML = html;
  vtKwSuggest();
}

// GỢI Ý TỪ KHOÁ (2026-11-14): từ khoá giúp gõ ĐẦU từ khoá cũng ra gợi ý (khớp tiền tố, bỏ dấu). Lấy từ NỘI DUNG đang soạn: bỏ biến {tên}..., bỏ từ đệm (dạ, em, chị, ạ...),
// số thuần, từ <3 ký tự, từ trùng viết tắt/đã có trong ô từ khoá; xếp theo số lần lặp rồi thứ tự xuất hiện; tối đa 6. Chạm chip = thêm vào ô từ khoá (tối đa 200 ký tự như server).
var _VT_STOP = {}; ('da em chi anh a la va cua cho co duoc nhe nha oi the nay kia voi de khi thi ma se rat cung nhieu it minh ban shop ben toi mot nhung cac ve tai o tu den khong bi nen neu vi do sau truoc ma ay y d nhi vang uh um ok roi con da dang vua moi het luon cung nua thoi lai di len xuong ra vao nao gi sao dau day kia the nao hay hoac cung nhu cua nen can phai').split(' ').forEach(function (w) { _VT_STOP[w] = 1; });
function _vtSuggestKeywords(texts, abbr, current) {
  var have = {}; String(current || '').split(',').forEach(function (k) { k = _vtFold(k.trim()); if (k) have[k] = 1; });
  if (abbr) have[_vtFold(abbr)] = 1;
  var cnt = {}, order = [], disp = {};
  (texts || []).forEach(function (t) {
    String(t || '').replace(/\{[^}]*\}/g, ' ').toLowerCase().replace(/[\p{L}\p{N}]+/gu, function (w) {
      var f = _vtFold(w);
      if (w.length < 3 || /^\d+$/.test(f) || _VT_STOP[f] || have[f]) return w;
      if (!cnt[f]) { cnt[f] = 0; order.push(f); disp[f] = w; } cnt[f]++; return w;
    });
  });
  return order.map(function (f, i) { return { f: f, n: cnt[f], i: i }; }).sort(function (a, b) { return (b.n - a.n) || (a.i - b.i); }).slice(0, 6).map(function (x) { return disp[x.f]; });
}
function vtKwSuggest() {
  var box = document.getElementById('vt-f-kwmsg'), kw = document.getElementById('vt-f-keyword'); if (!box || !kw) return;
  var texts = Array.prototype.map.call(document.querySelectorAll('#vt-f-opts textarea'), function (t) { return t.value; });
  var list = _vtSuggestKeywords(texts, (document.getElementById('vt-f-abbr') || {}).value, kw.value);
  box.innerHTML = list.length ? '<span style="color:var(--muted)">💡 Gợi ý từ khoá:</span> ' + list.map(function (w) { return '<button type="button" class="btn sm" data-vtk="' + _vtEsc(w) + '" style="min-height:32px">+ ' + _vtEsc(w) + '</button>'; }).join(' ') : '';
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-vtk]'); if (!b) return;
  var kw = document.getElementById('vt-f-keyword'), w = b.getAttribute('data-vtk'), cur = String(kw.value || '').trim().replace(/,\s*$/, '');
  var nv = cur ? cur + ', ' + w : w;
  if (nv.length > 200) { if (typeof toast === 'function') toast('Từ khoá tối đa 200 ký tự — bỏ bớt từ cũ rồi thêm'); return; }
  kw.value = nv; vtKwSuggest();
});
function _vtUpdateMedia(open) {
  try { _vtOptRenumber(); } catch (e0) {}
  var sum = document.getElementById('vt-f-mediasum'), det = document.getElementById('vt-f-media'), ni = _vtDraftImgs.length, na = (typeof _vtDraftAuds !== 'undefined' ? _vtDraftAuds : []).length;
  if (sum) sum.textContent = (ni || na) ? '(' + (ni ? ni + ' ảnh' : '') + (ni && na ? ', ' : '') + (na ? na + ' ghi âm' : '') + ')' : '(không bắt buộc)';
  if (det && open !== undefined) det.open = !!open;
}
document.addEventListener('input', function (e) { var t = e.target; if (t && (t.id === 'vt-f-abbr' || t.id === 'vt-f-keyword' || (t.closest && t.closest('#vt-f-opts')))) vtAbbrCheck(); });
document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-vta]'); if (b) { document.getElementById('vt-f-abbr').value = b.getAttribute('data-vta'); vtAbbrCheck(); } });

// ---------- CÂY THƯ MỤC mẹ/con (2026-11-14, Duyên: chọn thư mục kiểu dropdown, mẹ xổ con theo hàng dọc; tạo mẫu cũng tạo được thư mục mẹ/con) ----------
// nhom = đường dẫn "Mẹ/Con/Cháu" (server _vtNhom_ cắt tối đa 3 cấp). 2 panel dùng chung 1 bộ vẽ cây: 'f' = LỌC danh sách, 'p' = CHỌN thư mục trong form (thêm ＋ con / mẹ mới).
// Chọn thư mục mẹ = gồm mọi con cháu (khớp theo tiền tố path + '/', nên "Túi" KHÔNG khớp nhầm "Túi tiền").
var _VT_CHUNG = '*chung', _VT_MAXDEPTH = 3;
_vtSt.nf = ''; _vtSt.fold = {}; _vtSt.open = { f: {}, p: {} };
function _vtNP(n) { return String(n || '').split(/[\/\\>]+/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean).join('/'); }
function _vtInNhom(sn, sel) { if (!sel) return true; var p = _vtNP(sn); if (sel === _VT_CHUNG) return p === ''; return p === sel || p.indexOf(sel + '/') === 0; }
function _vtTreeBuild() {
  var root = { kids: {} }, chung = 0;
  _vtSt.list.forEach(function (s) {
    var parts = _vtNP(s.nhom).split('/').filter(Boolean); if (!parts.length) { chung++; return; }
    var cur = root; parts.forEach(function (nm, i) { if (!cur.kids[nm]) cur.kids[nm] = { name: nm, path: parts.slice(0, i + 1).join('/'), kids: {}, count: 0 }; cur = cur.kids[nm]; cur.count++; });
  });
  return { root: root, chung: chung };
}
function _vtKids(n) { return Object.keys(n.kids).sort(function (a, b) { return a.localeCompare(b, 'vi'); }).map(function (k) { return n.kids[k]; }); }
function _vtPaths(n, out) { _vtKids(n).forEach(function (c) { out.push(c.path); _vtPaths(c, out); }); return out; }
function _vtTreeRows(n, kind, sel) {
  return _vtKids(n).map(function (c) {
    var has = _vtKids(c).length > 0, open = !!_vtSt.open[kind][c.path], depth = c.path.split('/').length;
    return '<div class="vtn' + (sel === c.path ? ' on' : '') + '"><span class="vtg" data-vtn="tg" data-p="' + _vtEsc(c.path) + '">' + (has ? (open ? '▾' : '▸') : '·') + '</span>' +
      '<span class="vtl" data-vtn="pick" data-p="' + _vtEsc(c.path) + '">📁 ' + _vtEsc(c.name) + '</span><span class="vtc">' + c.count + '</span>' +
      (kind === 'p' && depth < _VT_MAXDEPTH ? '<span class="vta" data-vtn="add" data-p="' + _vtEsc(c.path) + '" title="Tạo thư mục con trong ' + _vtEsc(c.name) + '">＋</span>' : '') + '</div>' +
      (has && open ? '<div class="vtk">' + _vtTreeRows(c, kind, sel) + '</div>' : '');
  }).join('');
}
function _vtPanelHtml(kind) {
  var t = _vtTreeBuild(), sel = kind === 'f' ? _vtSt.nf : _vtNP((document.getElementById('vt-f-nhom') || {}).value);
  var h = '<div class="vtt"><a href="#" data-vtn="all" data-v="1">Mở hết</a><a href="#" data-vtn="all" data-v="0">Thu hết</a>' + (kind === 'p' ? '<a href="#" data-vtn="newroot">＋ Thư mục mẹ mới</a>' : '') + '</div>';
  if (kind === 'f') {
    h += '<div class="vtn' + (!sel ? ' on' : '') + '"><span class="vtg"></span><span class="vtl" data-vtn="pick" data-p="">🗂 Tất cả thư mục</span><span class="vtc">' + _vtSt.list.length + '</span></div>';
    if (t.chung) h += '<div class="vtn' + (sel === _VT_CHUNG ? ' on' : '') + '"><span class="vtg"></span><span class="vtl" data-vtn="pick" data-p="' + _VT_CHUNG + '">Chưa phân nhóm</span><span class="vtc">' + t.chung + '</span></div>';
  } else h += '<div class="vtn' + (!sel ? ' on' : '') + '"><span class="vtg"></span><span class="vtl" data-vtn="pick" data-p="">Không thư mục (chưa phân nhóm)</span></div>';
  var rows = _vtTreeRows(t.root, kind, sel);
  return h + (rows || (kind === 'p' ? '<div style="font-size:11px;color:var(--muted);padding:6px">Chưa có thư mục nào — bấm "＋ Thư mục mẹ mới" hoặc gõ thẳng vào ô (VD: Túi tiền/Cổ).</div>' : ''));
}
function _vtExpandTo(kind, p) { var a = String(p || '').split('/'); for (var i = 1; i <= a.length; i++) _vtSt.open[kind][a.slice(0, i).join('/')] = true; }
function _vtRenderPanel(kind) { var el = document.getElementById(kind === 'f' ? 'vt-nf-panel' : 'vt-np-panel'); if (el) el.innerHTML = _vtPanelHtml(kind); }
function _vtNfLabel() { var v = _vtSt.nf; return v === '' ? '🗂 Tất cả thư mục ▾' : v === _VT_CHUNG ? 'Chưa phân nhóm ▾' : '📁 ' + v.split('/').join(' › ') + ' ▾'; }
function vtToggleTree(kind) {
  var el = document.getElementById(kind === 'f' ? 'vt-nf-panel' : 'vt-np-panel'); if (!el) return;
  var other = document.getElementById(kind === 'f' ? 'vt-np-panel' : 'vt-nf-panel'); if (other) other.hidden = true;
  if (el.hidden) { var cur = kind === 'f' ? _vtSt.nf : _vtNP(document.getElementById('vt-f-nhom').value); if (cur && cur !== _VT_CHUNG) _vtExpandTo(kind, cur); _vtRenderPanel(kind); }
  el.hidden = !el.hidden;
}
function _vtAskName(parent) {
  var nm = prompt(parent ? 'Tên thư mục con trong "' + parent.split('/').join(' › ') + '":' : 'Tên thư mục mẹ mới:'); if (nm == null) return '';
  nm = _vtNP(nm); if (!nm || nm.indexOf('/') >= 0) { if (nm) alert('Tên thư mục không được chứa dấu / hoặc >.'); return ''; } return nm;
}
(function () {
  try { var st = document.createElement('style'); st.id = 'vt-tree-css'; st.textContent =
    '.vt-tree-wrap{position:relative;display:inline-block}.vt-tree-panel{position:absolute;left:0;top:calc(100% + 4px);z-index:60;min-width:280px;max-width:min(92vw,380px);max-height:calc(var(--vh,1vh)*60);overflow:auto;background:var(--surface,#fff);border:1px solid var(--border,#d0d0d0);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.2);padding:6px;font-size:13px}' +
    '.vt-tree-panel[hidden]{display:none}.vtt{display:flex;gap:12px;padding:2px 6px 6px;font-size:12px}.vtt a{color:var(--accent,#1e66f5);text-decoration:none}' +
    '.vtn{display:flex;align-items:center;gap:4px;border-radius:7px;padding:1px 2px}.vtn:hover{background:var(--surface2,#f3f4f6)}.vtn.on{background:rgba(30,102,245,.12);font-weight:700}' +
    '.vtg{flex:0 0 26px;text-align:center;cursor:pointer;color:var(--muted);padding:6px 0}.vtl{flex:1;min-width:0;cursor:pointer;padding:6px 4px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.vtc{font-size:11px;color:var(--muted)}' +
    '.vta{cursor:pointer;color:var(--accent,#1e66f5);font-weight:700;padding:4px 8px;border-radius:6px}.vta:hover{background:rgba(30,102,245,.15)}.vtk{margin-left:16px;border-left:2px solid var(--border,#e3e6ea)}' +
    '.vt-act{min-width:36px;min-height:36px}@media (pointer:coarse){.vt-act{min-width:44px;min-height:44px}}' +
    '.vt-fold{cursor:pointer;user-select:none}.vt-copy:active{background:rgba(30,102,245,.12)}@media (pointer:coarse){.vt-copy{font-size:14px!important}}' +
    '@media (max-width:700px),(pointer:coarse){.vt-tree-wrap{position:static}.vt-tree-panel{position:fixed;left:8px;right:8px;top:auto;bottom:calc(8px + env(safe-area-inset-bottom));min-width:0;max-width:none;max-height:calc(var(--vh,1vh)*70);z-index:2147483000;font-size:15px;box-shadow:0 -6px 28px rgba(0,0,0,.3)}.vtn{min-height:44px}.vtg{flex-basis:40px}.vta{padding:10px 14px}.vtt{font-size:14px;padding:6px 8px 10px}}';
    document.head.appendChild(st); } catch (e) {}
  document.addEventListener('click', function (e) {
    var cp = e.target.closest && e.target.closest('[data-vtc],[data-vtr]');
    if (cp) { if (cp.hasAttribute('data-vtc')) { var kk = cp.getAttribute('data-vtc'), at = kk.lastIndexOf('#'); vtCopyOption(kk.slice(0, at), +kk.slice(at + 1)); } else vtCopyOption(cp.getAttribute('data-vtr'), 0); return; }
    var t = e.target.closest && e.target.closest('[data-vtn]');
    if (!t) { if (!(e.target.closest && e.target.closest('.vt-tree-wrap'))) ['vt-nf-panel', 'vt-np-panel'].forEach(function (id) { var el = document.getElementById(id); if (el) el.hidden = true; }); return; }
    var act = t.getAttribute('data-vtn'), p = t.getAttribute('data-p') || '', pan = t.closest('.vt-tree-panel'), kind = pan ? (pan.id === 'vt-nf-panel' ? 'f' : 'p') : '';
    if (act === 'fold') { _vtSt.fold[p] = !_vtSt.fold[p]; vtRender(); return; }
    if (!pan) return;
    if (act === 'all') { e.preventDefault(); _vtSt.open[kind] = {}; if (t.getAttribute('data-v') === '1') _vtPaths(_vtTreeBuild().root, []).forEach(function (x) { _vtSt.open[kind][x] = true; }); _vtRenderPanel(kind); return; }
    if (act === 'tg') { _vtSt.open[kind][p] = !_vtSt.open[kind][p]; _vtRenderPanel(kind); return; }
    if (act === 'pick') {
      pan.hidden = true;
      if (kind === 'f') { _vtSt.nf = p; vtRender(); } else { document.getElementById('vt-f-nhom').value = p; vtMoreSum(); }
      return;
    }
    if (act === 'add' || act === 'newroot') {
      e.preventDefault(); var nm = _vtAskName(act === 'add' ? p : ''); if (!nm) return;
      var np = act === 'add' ? p + '/' + nm : nm; if (np.split('/').length > _VT_MAXDEPTH) { alert('Tối đa ' + _VT_MAXDEPTH + ' cấp thư mục.'); return; }
      document.getElementById('vt-f-nhom').value = np; vtMoreSum(); pan.hidden = true;
      if (typeof toast === 'function') toast('Thư mục "' + np.split('/').join(' › ') + '" sẽ được tạo khi bấm Lưu viết tắt');
    }
  });
})();

// ---------- nạp dữ liệu ----------
function loadVietTat(force) {
  if (typeof gsUrl === 'undefined' || !gsUrl) return Promise.resolve();
  if (_vtSt.loading) return _vtSt.loading;
  if (!force && _vtSt.at && Date.now() - _vtSt.at < _VT_STALE_MS) return Promise.resolve();
  var sep = gsUrl.indexOf('?') >= 0 ? '&' : '?';
  _vtSt.loading = fetch(gsUrl + sep + 'action=vietTat', { redirect: 'follow' }).then(function (r) { return r.json(); }).then(function (d) {
    if (d && d.error) throw new Error(d.error);
    _vtSt.list = (d && Array.isArray(d.snippets)) ? d.snippets : []; _vtSt.canTeam = !!(d && d.canTeam); _vtSt.me = (d && d.me) || ''; _vtSt.saleMap = (d && d.saleMap && typeof d.saleMap === 'object' && !Array.isArray(d.saleMap)) ? d.saleMap : null; _vtSt.at = Date.now(); _vtSt.err = '';
  }).catch(function (e) { _vtSt.err = String((e && e.message) || e); }).then(function () { _vtSt.loading = null; vtRender(); vtPropLoad(); if (!_vtSt.err && (!_vtUsagePulled || Object.keys(_vtPending()).length)) vtSyncUsage(); });
  return _vtSt.loading;
}

// ---------- quản lý (tab Zalo AI) ----------
// Muc fromTpl = mau tin da duyet cua admin do SERVER them vao danh sach (khong nam trong sheet VietTat): sua/xoa o "Quan ly mau", khong o day (gui saveVietTat/deleteVietTat se bao 'khong tim thay').
function _vtCanEdit(s) { return s.fromTpl ? false : (s.scope === 'team' ? _vtSt.canTeam : true); }
// Muc fromTpl: KHONG sua noi dung o day, nhung duoc sua RIENG viet tat (action setTemplateAbbr) neu la admin/quan ly hoac NGUOI TAO mau (server van kiem lai quyen).
function _vtCanEditAbbr(s) { var a = _vtFold(s.createdBy), b = _vtFold(_vtSt.me); return !!(s.fromTpl && s.tplId && (_vtSt.canTeam || (a && a === b))); }
async function vtEditTplAbbr(id) {
  var s = _vtSt.list.find(function (x) { return x.id === id; });
  if (!s || !s.tplId) return;
  var v = prompt('Viết tắt cho mẫu "' + (s.keyword || '').split(',')[0] + '" (1 từ, không khoảng trắng, tối đa 30 ký tự).\nĐể TRỐNG = tự lấy theo tiêu đề mẫu:', s.abbr || '');
  if (v === null) return;
  v = String(v).trim();
  if (/\s/.test(v) || v.length > 30) { alert('Viết tắt phải là 1 từ, không có khoảng trắng, tối đa 30 ký tự.'); return; }
  var d = null;
  try {
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'setTemplateAbbr', id: s.tplId, abbr: v }) });
    d = await r.json();
  } catch (e) { alert('Lỗi kết nối, thử lại.'); return; }
  if (d && d.error) { alert((d.code === 'ABBR' ? '⚠ ' : 'Lỗi: ') + d.error); return; }
  if (typeof toast === 'function') toast(v ? '✓ Đã đổi viết tắt thành "' + v + '"' : '✓ Đã xoá viết tắt tự đặt (dùng theo tiêu đề)');
  loadVietTat(true);
  if (typeof loadMsgTemplates === 'function') { try { loadMsgTemplates(true); } catch (e) {} }   // danh sach mau (chip ⌨️) cung doi theo
}
// Kiểu BẢNG giống "Mẫu trả lời nhanh" của Pancake (2026-12-08); mặc định vẫn Thẻ. Test: tools/test-viettat-table.js
var _VT_STEP = 200;
function _vtViewMode() { try { return localStorage.getItem('vtView') === 'table' ? 'table' : 'card'; } catch (e) { return 'card'; } }
function vtSetView(v) { try { localStorage.setItem('vtView', v === 'table' ? 'table' : 'card'); } catch (e) {} _vtSt.tmax = _VT_STEP; vtRender(); }
function vtTableMore() { _vtSt.tmax = (_vtSt.tmax || _VT_STEP) + _VT_STEP; vtRender(); }
// PHÂN NHÓM NHANH (Duyên 2026-12-10): tin "Chưa phân nhóm" có nút 🗂 Chọn thư mục ▾ → menu thư mục có sẵn + "＋ Thư mục mới…" → lưu ngay (saveVietTat như _vtMoveSiblings).
function _vtAsBtn(s) {
  if (s.fromTpl || _vtNP(s.nhom) || !_vtCanEdit(s)) return '';
  return '<button type="button" class="btn sm" data-vtas="open" data-id="' + _vtEsc(s.id) + '" title="Chọn thư mục cho tin này" style="margin-top:3px;font-size:11px;padding:1px 7px">🗂 Chọn thư mục ▾</button>';
}
function _vtAsClose() { var m = document.getElementById('vt-as-menu'); if (m) m.remove(); }
async function vtAssignNhom(id, nhom) {
  var s = _vtSt.list.find(function (x) { return x.id === id; });
  if (!s || !_vtCanEdit(s)) { if (typeof toast === 'function') toast('Bạn không sửa được mục này'); return; }
  try {
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'saveVietTat', snippet: { id: s.id, abbr: s.abbr, keyword: s.keyword || '', nhom: nhom, options: s.options, scope: s.scope,
      images: (s.images || []).map(function (y) { return { id: y.id, name: y.name, opt: y.opt || 0 }; }), audios: (s.audios || []).map(function (y) { return { id: y.id, name: y.name, opt: y.opt || 0 }; }) } }) });
    var d = await r.json(); if (d && d.error) { alert('Lỗi: ' + d.error); return; }
  } catch (e) { alert('Lỗi kết nối, thử lại.'); return; }
  s.nhom = nhom; vtRender(); if (typeof toast === 'function') toast('✓ "' + s.abbr + '" → ' + nhom.split('/').join(' › '));
  loadVietTat(true);
}
document.addEventListener('click', function (e) {
  var b = e.target.closest && e.target.closest('[data-vtas]'); if (!b) { if (!(e.target.closest && e.target.closest('#vt-as-menu'))) _vtAsClose(); return; }
  var act = b.getAttribute('data-vtas'), id = b.getAttribute('data-id');
  if (act === 'open') {
    var had = document.getElementById('vt-as-menu'), same = had && had.getAttribute('data-id') === id; _vtAsClose(); if (same) return;
    var seen = {}; _vtSt.list.forEach(function (x) { var p = _vtNP(x.nhom).split('/'); if (!p[0]) return; for (var k = 1; k <= p.length; k++) seen[p.slice(0, k).join('/')] = 1; });
    var m = document.createElement('div'), r = b.getBoundingClientRect(); m.id = 'vt-as-menu'; m.setAttribute('data-id', id);
    m.style.cssText = 'position:fixed;z-index:10000;left:' + Math.max(8, Math.min(r.left, innerWidth - 268)) + 'px;top:' + Math.min(r.bottom + 4, innerHeight - 240) + 'px;width:260px;max-height:min(320px,60vh);overflow:auto;background:var(--surface);color:var(--text);border:1px solid var(--border);border-radius:10px;box-shadow:0 8px 24px rgba(0,0,0,.18);padding:4px';
    var it = 'display:block;width:100%;text-align:left;border:0;background:none;color:inherit;font:inherit;font-size:12.5px;padding:7px 10px;border-radius:7px;cursor:pointer';
    m.innerHTML = Object.keys(seen).sort(function (a, c) { return a.localeCompare(c, 'vi'); }).map(function (p) { return '<button type="button" data-vtas="pick" data-id="' + _vtEsc(id) + '" data-p="' + _vtEsc(p) + '" style="' + it + ';padding-left:' + (10 + (p.split('/').length - 1) * 14) + 'px">🗂 ' + _vtEsc(p.split('/').pop()) + '</button>'; }).join('') +
      '<button type="button" data-vtas="new" data-id="' + _vtEsc(id) + '" style="' + it + ';font-weight:700;border-top:1px solid var(--border);border-radius:0">＋ Thư mục mới…</button>';
    document.body.appendChild(m); e.stopPropagation(); return;
  }
  var p = act === 'new' ? _vtAskName('') : b.getAttribute('data-p'); _vtAsClose(); if (p) vtAssignNhom(id, p);
});
function _vtTableHtml(rows, used, usage) {   // usage = lượt dùng (chỉ để sắp xếp)
  var L = rows.slice().sort(function (a, b) { return (_vtSt.rank ? (_vtSt.rank[b.id] || 0) - (_vtSt.rank[a.id] || 0) : 0) || (used ? (+usage[b.id] || 0) - (+usage[a.id] || 0) : _vtNP(a.nhom).localeCompare(_vtNP(b.nhom), 'vi')) || String(a.abbr).localeCompare(String(b.abbr), 'vi'); }), N = _vtSt.tmax || _VT_STEP;
  var h = L.slice(0, N).map(function (s, i) {
    var can = _vtCanEdit(s), p = _vtNP(s.nhom).split('/'), tg = p[p.length - 1], im = s.images || [], o = s.options || [], au = (s.audios || []).length, hue = 0;
    for (var k = 0; k < tg.length; k++) hue = (hue * 31 + tg.charCodeAt(k)) % 360;
    var bt = function (fn, t, l) { return '<button class="btn sm vt-act" data-vt-id="' + _vtEsc(s.id) + '" onclick="' + fn + '(this.dataset.vtId)" title="' + t + '">' + l + '</button>'; };
    return '<div><span class="n">' + (i + 1) + '.</span><span class="a"><code>' + _vtEsc(s.abbr) + '</code><small>' + (s.fromTpl ? '📝 Từ Mẫu tin' : s.scope === 'team' ? '👥 Chung' : '🙋 Của tôi')+ '</small></span>' +
      '<span class="c">' + (tg ? '<i style="background:hsl(' + hue + ' 62% 82%);color:hsl(' + hue + ' 55% 22%)" title="' + _vtEsc(p.join(' › ')) + '">' + _vtEsc(tg) + '</i>' : _vtAsBtn(s)) + '</span>' +
      '<span class="m vt-copy" data-vtc="' + _vtEsc(s.id) + '#0" title="Chạm để sao chép nội dung đầu tiên">' + (im.length ? '<span class="g"><img src="' + _vtEsc(_vtThumb(im[0].id)) + '" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">' + (im.length > 1 ? '<b>+' + im.length + '</b>' : '') + '</span>' : '') + (au ? '<span title="Có ghi âm">🎤 ' + au + '</span>' : '') +
      '<span class="x">' + _vtEsc(String(o[0] || '').replace(/\s+/g, ' ').trim()) + (o.length > 1 ? ' <em>(+' + (o.length - 1) + ' nội dung)</em>' : '') + '</span><span class="p">' + (_vtEsc(o.join('\n\n— — —\n\n')) || '(chỉ có hình)') + '</span></span>' +
      '<span class="z">' + bt('vtClone', 'Nhân bản', '📄') + (!can && _vtCanEditAbbr(s) ? bt('vtEditTplAbbr', 'Sửa viết tắt của mẫu này', '⌨️ Sửa viết tắt') : '') + (can ? bt('vtOpenForm', 'Sửa', '✏️') + bt('vtDelete', 'Xoá', '🗑') : '') + '</span></div>';
  }).join('');
  return '<div class="vt-tbl"><div class="vt-h"><span>STT</span><span>Ký tự tắt</span><span>Chủ đề</span><span>Tin nhắn</span><span></span></div>' + h + '</div>' + (L.length > N ? '<div style="text-align:center;margin:8px;font-size:12px">Đang hiện ' + N + '/' + L.length + ' mục — <button type="button" class="btn sm" onclick="vtTableMore()">Hiện thêm ' + Math.min(L.length - N, _VT_STEP) + '</button></div>' : '');
}
(function () {
  try { var st = document.createElement('style'); st.id = 'vt-table-css'; st.textContent =
    '.vt-tbl{border:1px solid var(--border);border-radius:10px;background:var(--surface)}.vt-tbl>div{display:grid;grid-template-columns:44px 150px 130px minmax(0,1fr) auto;gap:8px;align-items:center;padding:6px 12px;min-height:44px;border-bottom:1px solid var(--border)}.vt-tbl>div:hover{background:rgba(30,102,245,.07)}.vt-tbl>.vt-h{font-weight:700;color:var(--muted)}' +
    '.vt-tbl .n,.vt-tbl small{color:var(--muted);font-size:11px}.vt-tbl code{font-weight:700;word-break:break-all}.vt-tbl small{display:block}.vt-tbl i{font-style:normal;font-size:12px;font-weight:600;border-radius:12px;padding:2px 10px;display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}' +
    '.vt-tbl .m{display:flex;align-items:center;gap:8px;min-width:0;cursor:pointer;position:relative}.vt-tbl .x{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}.vt-tbl em{font-style:normal;color:var(--muted)}' +
    '.vt-tbl .g{position:relative;flex:none;width:32px;height:32px;border-radius:6px;overflow:hidden;background:#d8dbe2}.vt-tbl .g img{width:100%;height:100%;object-fit:cover}.vt-tbl .g b{position:absolute;right:0;bottom:0;background:rgba(0,0,0,.72);color:#fff;font-size:10px;padding:2px 3px}' +
    '.vt-tbl .p{display:none;position:absolute;left:0;bottom:calc(100% + 6px);z-index:50;width:min(340px,80vw);max-height:calc(var(--vh,1vh)*50);overflow:hidden;background:#1f2430;color:#fff;border-radius:10px;padding:12px;white-space:pre-wrap;pointer-events:none}.vt-tbl .m:hover .p{display:block}.vt-tbl .z{display:flex;gap:6px}' +
    '@media (max-width:700px){.vt-tbl>div{grid-template-columns:96px minmax(0,1fr) auto}.vt-tbl .n,.vt-tbl .c,.vt-tbl .p,.vt-tbl .vt-h{display:none}}';
    document.head.appendChild(st); } catch (e) {}
})();
function vtRender() {
  var el = document.getElementById('vt-list'); if (!el) return;
  var q = _vtFold((document.getElementById('vt-search') || {}).value || '');
  var sf = (document.getElementById('vt-scope-filter') || {}).value || '';
  var hint = document.getElementById('vt-hint');
  var nfb = document.getElementById('vt-nf-btn'); if (nfb) nfb.textContent = _vtNfLabel();
  if (hint) hint.textContent = _vtSt.canTeam ? 'Bạn là admin: mục "👥 Chung" cả team dùng được; mục "🙋 Của tôi" chỉ mình bạn thấy.' : 'Mục "👥 Chung" do admin quản lý (cả team dùng). Bạn tạo được mục "🙋 Của tôi" — chỉ mình bạn thấy và dùng.';
  if (hint) hint.textContent += ' 👆 Chạm vào nội dung để sao chép rồi dán vào ô chat.';
  try { vtSaleRender(); } catch (eSl) {}
  try { vtChipsRender(); } catch (eCh) {}
  if (_vtSt.err && !_vtSt.list.length) { el.innerHTML = '<div style="font-size:12px;color:#dc2626">Lỗi tải viết tắt: ' + _vtEsc(_vtSt.err) + ' <button class="btn sm" onclick="loadVietTat(true)">Thử lại</button></div>'; return; }
  var toks = _vtTokens(q);
  var rows = _vtSt.list.filter(function (s) {
    if (sf && s.scope !== sf) return false;
    if (_vtSt.nf && !_vtInNhom(s.nhom, _vtSt.nf)) return false;
    if (_vtSt.fcode || _vtSt.fsale) { var pa = _vtParseAbbr(s.abbr); if (_vtSt.fcode && pa.code !== _vtSt.fcode) return false; if (_vtSt.fsale && !_vtSaleMatch(s, pa)) return false; }
    if (!q) return true;
    var by = (document.getElementById('vt-search-by') || {}).value || '';   // '' = tất cả; content=nội dung, topic=chủ đề (từ khoá), folder=thư mục, code=mã
    var hay = _vtFold(by === 'content' ? s.options.join(' ') : by === 'topic' ? s.keyword : by === 'folder' ? s.nhom : by === 'code' ? s.abbr :
      [s.abbr, s.keyword, s.nhom, s.options.join(' '), (s.images || []).map(function (x) { return x.name; }).join(' '), (s.audios || []).map(function (x) { return x.name; }).join(' ')].join(' '));
    return toks.every(function (t) { return hay.indexOf(t) >= 0; });   // nhiều từ: mọi từ phải có; "tất cả" gồm cả TÊN FILE ảnh/ghi âm đính kèm
  });
  _vtSt.rank = null; if (toks.length) { _vtSt.rank = {}; rows.forEach(function (r) { _vtSt.rank[r.id] = _vtScore(r, toks); }); }
  try { var cEl = document.getElementById('vt-count'); if (cEl) cEl.textContent = rows.length + '/' + _vtSt.list.length + ' mẫu'; var xEl = document.getElementById('vt-search-x'); if (xEl) xEl.style.display = q ? '' : 'none'; } catch (eCnt) {}   // 2026-12-11: đếm số mẫu đang hiện + nút ✕ xoá ô tìm (thanh công cụ gọn lại)
  if (!rows.length) { el.innerHTML = '<div style="font-size:12px;color:var(--muted)">' + (_vtSt.list.length ? 'Không có mục nào khớp bộ lọc.' : 'Chưa có viết tắt nào — bấm "+ Thêm viết tắt". Ví dụ: viết tắt <b>ch</b> → "Dạ em chào chị {tên} ạ".') + '</div>'; return; }
  var usedMode = _vtSortMode() === 'used', usage = _vtUsage();
  var sortSel = document.getElementById('vt-sort'); if (sortSel) sortSel.value = usedMode ? 'used' : 'folder';
  var viewSel = document.getElementById('vt-view'); if (viewSel) viewSel.value = _vtViewMode();
  if (_vtViewMode() === 'table') { el.innerHTML = _vtTableHtml(rows, usedMode, usage); return; }   // 2026-12-08: bảng giống Pancake (chế độ thẻ cũ ở dưới giữ nguyên)
  var recentHtml = '';
  if (!usedMode && !q && !sf && !_vtSt.nf && !_vtSt.fcode && !_vtSt.fsale) {
    var rc = _vtRecent().map(function (id) { return _vtSt.list.find(function (x) { return x.id === id; }); }).filter(Boolean);
    if (rc.length) recentHtml = '<div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:4px"><span style="font-size:11.5px;font-weight:700;color:var(--muted)">🕘 Dùng gần đây</span>' + rc.map(function (x) { return '<button type="button" class="btn sm" data-vtr="' + _vtEsc(x.id) + '" title="Chạm để sao chép nội dung đầu tiên" style="min-height:34px">' + _vtEsc(x.abbr) + '</button>'; }).join('') + '</div>';
  }
  var groups = {}; rows.forEach(function (s) { (groups[usedMode ? '' : (s.nhom || '')] = groups[usedMode ? '' : (s.nhom || '')] || []).push(s); });
  var names = Object.keys(groups).sort(function (a, b) { return a === '' ? 1 : b === '' ? -1 : a.localeCompare(b, 'vi'); });
  var shown = {}, html = '';
  names.forEach(function (g) {
    var parts = g ? g.split('/') : [], depth = Math.max(parts.length - 1, 0);
    if (!g && !usedMode) html += '<div style="font-size:11.5px;font-weight:700;color:var(--muted);margin:6px 0 2px">🗂 Chưa phân nhóm</div>';
    var qOn = !!q, hid = function (path, self) { var ps = path ? path.split('/') : [], lim = self ? ps.length : ps.length - 1; for (var j = 1; j <= lim; j++) if (_vtSt.fold[ps.slice(0, j).join('/')]) return true; return false; };
    for (var k = 1; k <= parts.length; k++) {   // thư mục cha chưa có mục riêng vẫn hiện tiêu đề để thấy cây; bấm tiêu đề = thu/xổ thư mục con
      var pre = parts.slice(0, k).join('/'); if (shown[pre]) continue; shown[pre] = 1;
      if (!qOn && hid(pre, false)) continue;
      var cnt = rows.filter(function (r) { return _vtInNhom(r.nhom, pre); }).length;
      html += '<div class="vt-fold" data-vtn="fold" data-p="' + _vtEsc(pre) + '" title="Bấm để ' + (_vtSt.fold[pre] ? 'xổ' : 'thu') + ' thư mục — ' + _vtEsc(pre) + '" style="font-size:11.5px;font-weight:700;color:var(--muted);margin:6px 0 2px;padding-left:' + ((k - 1) * 16) + 'px">' + (_vtSt.fold[pre] && !qOn ? '▸' : '▾') + ' 🗂 ' + _vtEsc(parts[k - 1]) + ' <span style="font-weight:400">(' + cnt + ')</span></div>';
    }
    if (!qOn && hid(g, true)) return;
    html += (groups[g] || []).sort(function (a, b) { var d = usedMode ? (+usage[b.id] || 0) - (+usage[a.id] || 0) : (_vtSt.rank ? (_vtSt.rank[b.id] || 0) - (_vtSt.rank[a.id] || 0) : 0); return d || String(a.abbr).localeCompare(String(b.abbr), 'vi'); }).map(function (s) {
      var can = _vtCanEdit(s);
      var kw = String(s.keyword || '').split(',').map(function (k) { return k.trim(); }).filter(Boolean).map(function (k) { return '<span class="zi-chip">' + _vtEsc(k) + '</span>'; }).join(' ');
      var imgs = (s.images || []).length ? '<div class="vt-imgs" style="display:flex;gap:4px;flex-wrap:wrap;margin-top:4px;align-items:center"><span style="font-size:11px;color:var(--muted)">🖼 ' + s.images.length + ' ảnh</span>' +
        s.images.slice(0, 12).map(function (im) { return '<img src="' + _vtEsc(_vtThumb(im.id)) + '" alt="' + _vtEsc(im.name) + '" title="' + _vtEsc(im.name) + '" loading="lazy" referrerpolicy="no-referrer" style="width:38px;height:38px;object-fit:cover;border-radius:5px;border:1px solid var(--border)" onerror="this.style.display=\'none\'">'; }).join('') + (s.images.length > 12 ? '<span style="font-size:11px;color:var(--muted)">+' + (s.images.length - 12) + ' ảnh nữa</span>' : '') + '</div>' : '';
      var auds = (s.audios || []).length ? '<div class="vt-auds" style="margin-top:4px;font-size:11px;color:var(--muted)" title="' + _vtEsc(s.audios.map(function (a) { return a.name; }).join('\n')) + '">🎤 ' + s.audios.length + ' tệp ghi âm: ' + s.audios.slice(0, 3).map(function (a) { return _vtEsc(a.name || 'ghi âm'); }).join(', ') + (s.audios.length > 3 ? ' …' : '') + '</div>' : '';
      return '<div style="margin-left:' + (depth * 16) + 'px;border:1px solid var(--border);border-radius:9px;padding:8px 10px;background:var(--surface);display:flex;flex-wrap:wrap;gap:6px 10px;align-items:flex-start;margin-bottom:4px">' +
        '<div style="min-width:70px;max-width:100%"><code style="font-size:13px;font-weight:700;overflow-wrap:anywhere;word-break:break-all">' + _vtEsc(s.abbr) + '</code><div style="font-size:10.5px;color:var(--muted)"' + (s.fromTpl ? ' title="Lấy từ Mẫu tin đã duyệt — sửa nội dung/xoá ở 📚 Quản lý mẫu; viết tắt đổi bằng nút ⌨️"' : '') + '>' + (s.fromTpl ? '📝 Từ Mẫu tin' : s.scope === 'team' ? '👥 Chung' : '🙋 Của tôi') + '</div>' + (usedMode ? '<div style="font-size:10.5px;color:#b45309">' + ((+usage[s.id] || 0) ? '🔥 ×' + usage[s.id] : '—') + (s.nhom ? ' · ' + _vtEsc(String(s.nhom).split('/').join(' › ')) : '') + '</div>' : '') + _vtAsBtn(s) + '</div>' +
        '<div style="flex:1 1 200px;min-width:0"><div style="margin-bottom:3px">' + kw + '</div>' +
        s.options.map(function (o, i) { return '<div class="vt-copy" data-vtc="' + _vtEsc(s.id) + '#' + i + '" title="Chạm để sao chép" style="cursor:pointer;display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden;font-size:12px;white-space:pre-wrap;word-break:break-word;' + (i ? 'border-top:1px dashed var(--border);margin-top:3px;padding-top:3px' : '') + '">' + _vtEsc(o) + '</div>'; }).join('') + imgs + auds + '</div>' +
        // MỘT khung nút duy nhất (2026-11-16): trước đây 3 khung riêng (📄 / ⌨️ Sửa viết tắt / ✏️🗑) tự xuống dòng riêng lẻ nên trên điện thoại hẹp 📄 ở góc trên còn ✏️🗑 tụt xuống dòng dưới căn trái (ảnh chụp Chromium 360px).
        '<div class="vt-acts" style="display:flex;gap:6px;flex:0 0 auto;margin-left:auto"><button class="btn sm vt-act" data-vt-id="' + _vtEsc(s.id) + '" onclick="vtClone(this.dataset.vtId)" title="Nhân bản: tạo mục mới từ nội dung này (sửa rồi bấm Lưu)">📄</button>' +
        (!can && _vtCanEditAbbr(s) ? '<button class="btn sm vt-act" data-vt-id="' + _vtEsc(s.id) + '" onclick="vtEditTplAbbr(this.dataset.vtId)" title="Sửa viết tắt của mẫu này (nội dung sửa ở 📚 Quản lý mẫu)">⌨️ Sửa viết tắt</button>' : '') +
        (!can && !s.fromTpl && s.scope === 'team' ? '<button class="btn sm vt-act" data-vt-id="' + _vtEsc(s.id) + '" onclick="vtOpenForm(this.dataset.vtId)" title="Mục chung: gửi đề xuất sửa để admin duyệt">📝 Đề xuất sửa</button>' : '') +
        (can ? '<button class="btn sm vt-act" data-vt-id="' + _vtEsc(s.id) + '" onclick="vtOpenForm(this.dataset.vtId)" title="Sửa">✏️</button><button class="btn sm vt-act" data-vt-id="' + _vtEsc(s.id) + '" onclick="vtDelete(this.dataset.vtId)" title="Xoá">🗑</button>' : '') + '</div>' +
        '</div>';
    }).join('');
  });
  el.innerHTML = recentHtml + html;
  var dl = document.getElementById('vt-nhom-list');
  if (dl) { var seen = {}; _vtSt.list.forEach(function (s) { var p = s.nhom ? s.nhom.split('/') : []; for (var k = 1; k <= p.length; k++) seen[p.slice(0, k).join('/')] = 1; }); dl.innerHTML = Object.keys(seen).map(function (n) { return '<option value="' + _vtEsc(n) + '">'; }).join(''); }
}
// KHUNG NỘI DUNG kiểu Pancake "Sửa câu trả lời nhanh" (Duyên 5/12): mỗi nội dung là 1 THẺ "Nội dung n" — ⋮⋮ đưa lên/xuống, ▾ gập/mở, ✕ xoá, ô soạn, thanh công cụ { } (chèn biến).
// Thẻ CUỐI có thêm 🖼 / 📎 (mở chọn ảnh / ghi âm; ảnh & ghi âm lưu theo CẢ BỘ nội dung, gửi sau các tin chữ — đúng thứ tự gửi). Dữ liệu lưu vẫn là options[] như cũ (extension/web điện thoại không đổi).
var _VT_VARS = ['{tên}', '{tên khách}', '{tên đầy đủ}', '{ngày}', '{ngày mai}', '{giờ}', '{thứ}'];
var _VT_ADDR_TEXT = 'Chị cho em xin thông tin nhận hàng để em lên đơn nhé:\n- Họ và tên:\n- Số điện thoại:\n- Địa chỉ (số nhà, đường, phường/xã, quận/huyện, tỉnh/thành):';
var _VT_MAX_OPTS = 10;
function _vtOptRow(v) {
  var d = document.createElement('div'); d.className = 'vt-opt'; d._cid = 'c' + (++_vtCidSeq); d.style.cssText = 'background:var(--surface2);border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:10px';
  d.innerHTML = '<div class="vt-opt-head" style="display:flex;align-items:center;gap:6px;color:var(--muted);font-size:13px;margin-bottom:6px">' +
    '<button type="button" class="btn sm vt-o-up" title="Đưa lên trước" style="padding:0 6px">▲</button><button type="button" class="btn sm vt-o-dn" title="Đưa xuống sau" style="padding:0 6px">▼</button>' +
    '<button type="button" class="btn sm vt-o-fold" title="Gập / mở" style="padding:0 6px">▾</button><span class="vt-o-title" style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"></span>' +
    '<button type="button" class="btn sm vt-o-del" title="Bỏ nội dung này">✕</button></div>' +
    '<div class="vt-opt-body"><textarea class="zai-textarea" rows="4" data-vt="off" style="width:100%;box-sizing:border-box" placeholder="Nội dung chèn vào chat (có thể nhiều dòng; dùng {tên}, {ngày}...)"></textarea>' +
    '<div class="vt-opt-tools" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:6px"><button type="button" class="btn sm vt-o-var" title="Chèn biến: tên khách, ngày, giờ...">{ }</button>' +
    '<span class="vt-o-media" style="display:none;gap:8px"><button type="button" class="btn sm vt-o-img" title="Thêm ảnh kèm theo (gửi sau các tin chữ)">🖼 <span class="vt-badge-i"></span></button>' +
    '<button type="button" class="btn sm vt-o-aud" title="Thêm ghi âm kèm theo (gửi sau các tin chữ)">📎 <span class="vt-badge-a"></span></button></span></div>' +
    '<div class="vt-o-thumbs" style="display:none;gap:10px;flex-wrap:wrap;margin-top:8px"></div>' +
    '<div class="vt-o-vars" style="display:none;gap:6px;flex-wrap:wrap;margin-top:6px">' + _VT_VARS.map(function (x) { return '<span class="vt-chip" data-v="' + _vtEsc(x) + '">' + _vtEsc(x) + '</span>'; }).join('') + '</div></div>';
  var t = d.querySelector('textarea'); t.value = v || '';
  var q = function (c) { return d.querySelector(c); };
  q('.vt-o-del').onclick = function () { var wrap = document.getElementById('vt-f-opts'); if (wrap.children.length > 1) { _vtDraftImgs.concat(_vtDraftAuds).forEach(function (x) { if (x.card === d._cid) x.card = ''; }); d.remove(); _vtOptRenumber(); } else t.value = ''; };
  q('.vt-o-up').onclick = function () { var pr = d.previousElementSibling; if (pr) { d.parentNode.insertBefore(d, pr); _vtOptRenumber(); } };
  q('.vt-o-dn').onclick = function () { var nx = d.nextElementSibling; if (nx) { d.parentNode.insertBefore(nx, d); _vtOptRenumber(); } };
  q('.vt-o-fold').onclick = function () { d.classList.toggle('vt-folded'); _vtOptRenumber(); };
  q('.vt-o-var').onclick = function () { var r = q('.vt-o-vars'); r.style.display = r.style.display === 'none' ? 'flex' : 'none'; };
  q('.vt-o-vars').onclick = function (e) { var c = e.target.closest && e.target.closest('[data-v]'); if (!c) return; var x = c.getAttribute('data-v'), a = t.selectionStart == null ? t.value.length : t.selectionStart, z = t.selectionEnd == null ? a : t.selectionEnd; t.value = t.value.slice(0, a) + x + t.value.slice(z); t.focus(); try { t.setSelectionRange(a + x.length, a + x.length); } catch (er) {} vtAbbrCheck(); };
  q('.vt-o-img').onclick = function () { _vtTargetCard = d._cid; vtPickImages(); };
  q('.vt-o-aud').onclick = function () { _vtTargetCard = d._cid; var f = document.getElementById('vt-f-audfiles'); if (f) f.click(); };
  t.addEventListener('input', function () { if (d.classList.contains('vt-folded')) _vtOptRenumber(); });
  return d;
}
// Ảnh / ghi âm đã lưu có opt (số thứ tự Nội dung, 0 = kèm mọi nội dung) → gắn vào đúng thẻ vừa dựng (card = _cid của thẻ).
function _vtMediaBind() {
  var w = document.getElementById('vt-f-opts'); if (!w) return; var rows = w.children;
  _vtDraftImgs.concat(_vtDraftAuds).forEach(function (x) { var n = Number(x.opt) || 0; x.card = n > 0 && rows[n - 1] ? rows[n - 1]._cid : ''; });
}
// Lưu: card → số thứ tự trong danh sách nội dung KHÔNG rỗng (khớp options gửi lên server). Thẻ rỗng / ảnh không gắn thẻ → 0 = kèm mọi nội dung.
function _vtMediaOptMap() {
  var idx = {}, k = 0; Array.prototype.forEach.call(document.querySelectorAll('#vt-f-opts .vt-opt'), function (r) { if (r.querySelector('textarea').value.trim()) { k++; idx[r._cid] = k; } });
  return function (x) { return (x.card && idx[x.card]) || 0; };
}
// Đánh số lại "Nội dung n", ẩn nút ▲▼ ở đầu/cuối, hiện 🖼📎 + số ảnh/ghi âm ở thẻ cuối, tiêu đề gập = vài chữ đầu.
function _vtOptRenumber() {
  var w = document.getElementById('vt-f-opts'); if (!w) return;
  var rows = w.children, n = rows.length, ni = _vtDraftImgs.length, na = (typeof _vtDraftAuds !== 'undefined' ? _vtDraftAuds : []).length;
  for (var i = 0; i < n; i++) {
    var d = rows[i], folded = d.classList.contains('vt-folded'), txt = d.querySelector('textarea').value.replace(/\s+/g, ' ').trim();
    d.querySelector('.vt-o-title').textContent = 'Nội dung ' + (i + 1) + (folded && txt ? ' — ' + txt.slice(0, 60) : '');
    d.querySelector('.vt-opt-body').style.display = folded ? 'none' : '';
    d.querySelector('.vt-o-fold').textContent = folded ? '▸' : '▾';
    d.querySelector('.vt-o-up').style.visibility = i === 0 ? 'hidden' : 'visible'; d.querySelector('.vt-o-dn').style.visibility = i === n - 1 ? 'hidden' : 'visible';
    var last = i === n - 1, mine = function (x) { return x.card === d._cid || (last && !x.card); };   // ảnh chưa gắn thẻ (kèm mọi nội dung) hiện ở thẻ cuối như trước
    var ci = [], ca = []; _vtDraftImgs.forEach(function (x, k) { if (mine(x)) ci.push({ x: x, k: k }); }); _vtDraftAuds.forEach(function (x, k) { if (mine(x)) ca.push({ x: x, k: k }); });
    d.querySelector('.vt-o-media').style.display = 'inline-flex';
    var th = d.querySelector('.vt-o-thumbs'), show = ci.length + ca.length > 0; th.style.display = show ? 'flex' : 'none';
    th.innerHTML = show ? ci.map(function (e) { var im = e.x; return '<div style="position:relative" title="' + _vtEsc(im.name) + (im.card ? '' : ' (kèm mọi nội dung)') + '"><img src="' + _vtEsc(_vtThumb(im.id)) + '" alt="" referrerpolicy="no-referrer" style="display:block;width:88px;height:88px;object-fit:cover;border-radius:8px;border:1px solid var(--border)' + (im.card ? '' : ';opacity:.75') + '">' +
      '<button type="button" class="btn sm" onclick="vtRemoveImg(' + e.k + ')" title="Bỏ ảnh này" style="position:absolute;top:-6px;right:-6px;padding:0 6px;line-height:18px">✕</button></div>'; }).join('') +
      ca.map(function (e) { return '<span class="vt-aud-chip" style="display:inline-flex;align-items:center;gap:4px;font-size:12px;border:1px solid var(--border);border-radius:8px;padding:2px 6px" title="' + _vtEsc(e.x.name) + '">📎 ' + _vtEsc(String(e.x.name || '').slice(0, 24)) + '<button type="button" class="btn sm" onclick="vtRemoveAud(' + e.k + ')" title="Bỏ tệp này" style="padding:0 5px;line-height:16px">✕</button></span>'; }).join('') : '';
    d.querySelector('.vt-badge-i').textContent = ci.length ? '(' + ci.length + ')' : ''; d.querySelector('.vt-badge-a').textContent = ca.length ? '(' + ca.length + ')' : '';
  }
  var add = document.getElementById('vt-f-addopt'), addr = document.getElementById('vt-f-addaddr'); if (add) add.disabled = n >= _VT_MAX_OPTS; if (addr) addr.disabled = n >= _VT_MAX_OPTS;
}
function vtAddOpt(v) { var w = document.getElementById('vt-f-opts'); if (w && w.children.length < _VT_MAX_OPTS) { var r = _vtOptRow(v); w.appendChild(r); _vtOptRenumber(); r.querySelector('textarea').focus(); try { r.scrollIntoView({ block: 'nearest' }); } catch (e) {} } }
// "Thêm yêu cầu địa chỉ" (như Pancake): thêm 1 nội dung có sẵn câu xin họ tên – SĐT – địa chỉ nhận hàng; nếu thẻ cuối đang trống thì điền luôn vào đó.
function vtAddAddressReq() {
  var w = document.getElementById('vt-f-opts'); if (!w) return;
  var last = w.lastElementChild, lt = last && last.querySelector('textarea');
  if (lt && !lt.value.trim()) { lt.value = _VT_ADDR_TEXT; _vtOptRenumber(); lt.focus(); vtAbbrCheck(); return; }
  vtAddOpt(_VT_ADDR_TEXT); vtAbbrCheck();
}
function vtScopeNote() {   // báo "sẽ gửi đề xuất" khi nhân viên (không phải admin) chọn phạm vi Chung
  var sc = document.getElementById('vt-f-scope'), pn = document.getElementById('vt-f-propnote'); if (!sc || !pn) return;
  pn.style.display = (!_vtSt.canTeam && sc.value === 'team') ? 'block' : 'none';
  var b = document.getElementById('vt-f-save-btn'); if (b) b.textContent = (!_vtSt.canTeam && sc.value === 'team') ? '📨 Gửi đề xuất' : 'Lưu';
}
function vtOpenForm(id) {
  var s = id ? _vtSt.list.find(function (x) { return x.id === id; }) : null;
  if (s && s.fromTpl) { if (_vtCanEditAbbr(s)) { vtEditTplAbbr(id); return; } alert('Mục này lấy từ Mẫu tin đã duyệt — sửa ở 📚 Quản lý mẫu (tab Zalo AI). Chỉ admin hoặc người tạo mẫu mới đổi được viết tắt.'); return; }
  var pp0 = document.getElementById('vt-np-panel'); if (pp0) pp0.hidden = true;
  _vtTargetCard = ''; var mw0 = document.getElementById('vt-f-media');   // ảnh thêm từ khung chung (không phải nút 🖼📎 của thẻ) → kèm mọi nội dung; click do người dùng (isTrusted) mới đặt lại, click giả từ nút thẻ thì không
  if (mw0 && !mw0._vtTc) { mw0._vtTc = 1; mw0.addEventListener('click', function (e) { if (e.isTrusted) _vtTargetCard = ''; }, true); }
  document.getElementById('vt-f-id').value = s ? s.id : '';
  document.getElementById('vt-f-abbr').value = s ? s.abbr : '';
  document.getElementById('vt-f-keyword').value = s ? (s.keyword || '') : '';
  document.getElementById('vt-f-nhom').value = s ? (s.nhom || '') : '';
  var sc = document.getElementById('vt-f-scope');
  var to = sc.querySelector('option[value="team"]'); to.disabled = false; to.textContent = _vtSt.canTeam ? '👥 Chung (cả team)' : '👥 Chung — gửi admin duyệt';   // nhân viên: Chung = GỬI ĐỀ XUẤT (2026-12-10)
  sc.value = s ? s.scope : 'me'; sc.disabled = !!s;   // không đổi chung <-> riêng khi sửa (server cũng chặn)
  vtScopeNote();
  _vtDraftImgs = s && s.images ? s.images.map(function (x) { return { id: x.id, name: x.name, opt: x.opt || 0 }; }) : [];
  var il = document.getElementById('vt-f-imglinks'); if (il) il.value = '';
  var im = document.getElementById('vt-f-imgmsg'); if (im) im.textContent = '';
  _vtUploadSeq++; _vtUploading = 0; _vtSetUploadBusy(false);   // mở form mục khác: bỏ tải dở của mục trước
  vtRenderDraftImgs();
  _vtResetAudDraft(s && s.audios ? s.audios : []);
  var w = document.getElementById('vt-f-opts'); w.innerHTML = '';
  (s && s.options.length ? s.options : ['']).forEach(function (o) { w.appendChild(_vtOptRow(o)); });
  _vtMediaBind(); _vtOptRenumber();
  var fw0 = document.getElementById('vt-form-wrap'); fw0.style.display = 'block'; fw0.classList.add('vt-full'); fw0.scrollTop = 0;   // toàn màn hình (2026-12-02)
  var tt = document.getElementById('vt-f-title'); if (tt) tt.textContent = s ? '✏️ Sửa viết tắt' : '➕ Thêm viết tắt';
  var sn = document.getElementById('vt-f-saven-btn'); if (sn) sn.style.display = s ? 'none' : '';
  _vtUpdateMedia(_vtDraftImgs.length || (typeof _vtDraftAuds !== 'undefined' && _vtDraftAuds.length)); vtAbbrCheck(); vtRenderChips(); vtMoreSum();
  document.getElementById('vt-f-abbr').focus();
}
// 2026-12-11 (B3): Từ khoá + Thư mục gom vào mục gập "🏷 Từ khoá & 📂 thư mục" — dòng tóm tắt bên cạnh luôn cho thấy đang đặt gì (khỏi phải mở ra để kiểm).
function vtMoreSum() {
  var el = document.getElementById('vt-f-moresum'); if (!el) return;
  var kw = (document.getElementById('vt-f-keyword').value || '').split(',').filter(function (k) { return k.trim(); }).length;
  var nh = _vtNP(document.getElementById('vt-f-nhom').value), p = [];
  if (nh) p.push('📂 ' + nh.split('/').join(' › ')); if (kw) p.push('🏷 ' + kw + ' từ khoá');
  el.textContent = p.length ? '— ' + p.join(' · ') : '(không bắt buộc)';
}
// Chip thư mục có sẵn: chạm 1 lần để chọn thay vì gõ đường dẫn.
function vtRenderChips() {
  var w = document.getElementById('vt-f-chips'); if (!w) return;
  var cur = (document.getElementById('vt-f-nhom').value || '').trim(), seen = {}, cnt = {};
  _vtSt.list.forEach(function (x) { var n = _vtNP(x.nhom); if (n) { seen[n] = 1; cnt[n] = (cnt[n] || 0) + 1; } });
  var names = Object.keys(seen).sort(function (a, b) { return (cnt[b] - cnt[a]) || a.localeCompare(b, 'vi'); }).slice(0, 14);
  w.innerHTML = names.length ? '<div style="font-size:11px;color:var(--muted);margin-bottom:4px">📂 Chạm để chọn thư mục có sẵn:</div>' + names.map(function (n) { return '<span class="vt-chip' + (n === cur ? ' on' : '') + '" data-p="' + _vtEsc(n) + '" onclick="vtPickNhom(this.dataset.p)">' + _vtEsc(n.split('/').join(' › ')) + ' (' + cnt[n] + ')</span>'; }).join('') : '';
}
function vtPickNhom(p) { var i = document.getElementById('vt-f-nhom'); if (i) { i.value = p; vtRenderChips(); vtMoreSum(); } }

// NHÂN BẢN (2026-11-14): tạo mục MỚI từ nội dung mục có sẵn (biến thể: cùng thư mục/từ khoá/ảnh/ghi âm, viết tắt tự thêm số cho khỏi trùng) — mở form, chưa lưu gì cho tới khi bấm Lưu.
// Cho cả mục lấy từ Mẫu tin (bản nhân bản là mục viết tắt thường). Mục CHUNG chỉ nhân bản thành CHUNG nếu là admin, ngược lại thành "Của tôi" (server cũng kiểm lại).
function vtClone(id) {
  var s = _vtSt.list.find(function (x) { return x.id === id; }); if (!s) return;
  vtOpenForm();   // form trống: reset ảnh/ghi âm/tải dở/panel thư mục
  var base = String(s.abbr), cand = base, n = 2; while (_vtSameAbbr(cand, '').length && n < 50) { cand = base + n; n++; }
  document.getElementById('vt-f-abbr').value = cand.slice(0, 30);
  document.getElementById('vt-f-keyword').value = s.keyword || '';
  document.getElementById('vt-f-nhom').value = s.nhom || '';
  var sc = document.getElementById('vt-f-scope'); sc.value = (s.scope === 'team' && _vtSt.canTeam) ? 'team' : 'me';
  _vtDraftImgs = (s.images || []).map(function (x) { return { id: x.id, name: x.name, opt: x.opt || 0 }; }); vtRenderDraftImgs();
  _vtResetAudDraft(s.audios || []);
  var w = document.getElementById('vt-f-opts'); w.innerHTML = '';
  (s.options && s.options.length ? s.options : ['']).forEach(function (o) { w.appendChild(_vtOptRow(o)); });
  _vtMediaBind(); _vtOptRenumber();
  _vtUpdateMedia(_vtDraftImgs.length || _vtDraftAuds.length); vtAbbrCheck(); vtMoreSum();
  var fw = document.getElementById('vt-form-wrap'); try { if (fw.scrollIntoView) fw.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) {}
  var ia = document.getElementById('vt-f-abbr'); ia.focus(); try { ia.select(); } catch (e) {}
  if (typeof toast === 'function') toast('📄 Đã nhân bản "' + s.abbr + '" — đổi viết tắt/nội dung rồi bấm Lưu');
}
function vtRenderDraftImgs() {
  var el = document.getElementById('vt-f-imgs'); if (!el) return;
  el.innerHTML = _vtDraftImgs.map(function (im, i) {
    return '<div style="position:relative;width:64px" title="' + _vtEsc(im.name) + '"><img src="' + _vtEsc(_vtThumb(im.id)) + '" alt="" referrerpolicy="no-referrer" style="width:64px;height:64px;object-fit:cover;border-radius:6px;border:1px solid var(--border);background:var(--surface2)" onerror="this.style.opacity=.3">' +
      '<button type="button" class="btn sm" data-i="' + i + '" onclick="vtRemoveImg(+this.dataset.i)" style="position:absolute;top:-6px;right:-6px;padding:0 5px;line-height:16px" title="Bỏ ảnh này">✕</button>' +
      '<div style="font-size:10px;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + _vtEsc(im.name || '') + '</div></div>';
  }).join('');
  _vtUpdateMedia();
  _vtOptRenumber();
  var c = document.getElementById('vt-f-imgcount'); if (c) c.textContent = _vtDraftImgs.length ? ('(' + _vtDraftImgs.length + '/' + _VT_MAX_IMGS + ' ảnh)') : '';
}
// 🖼 ở thẻ nội dung: mở màn chọn ảnh TOÀN MÀN HÌNH (IMGPICK, js/48); chưa nạp được file đó thì mở chọn ảnh từ máy như cũ.
function vtPickImages() {
  var local = function () { var f = document.getElementById('vt-f-files'); if (f) f.click(); };
  if (typeof IMGPICK === 'undefined') { local(); return; }
  var room = _VT_MAX_IMGS - _vtDraftImgs.length, have = {}, seq = _vtUploadSeq, tcard = _vtTargetCard;
  if (room <= 0) { alert('Mỗi mục tối đa ' + _VT_MAX_IMGS + ' ảnh — bỏ bớt ảnh cũ rồi thêm.'); return; }
  _vtDraftImgs.forEach(function (x) { have[x.id] = 1; });
  IMGPICK.open({ room: room, have: have, onLocal: local, onDone: function (list) {
    if (seq !== _vtUploadSeq) return;
    list.forEach(function (im) { if (_vtDraftImgs.length < _VT_MAX_IMGS && !_vtDraftImgs.some(function (x) { return x.id === im.id; })) _vtDraftImgs.push({ id: im.id, name: im.name, card: tcard }); });
    vtRenderDraftImgs(); _vtUpdateMedia(true);
  } });
}
function vtRemoveImg(i) { _vtDraftImgs.splice(i, 1); vtRenderDraftImgs(); }
// Dán link FILE ảnh hoặc THƯ MỤC Drive (mỗi dòng 1 link) → server trả danh sách ảnh; chỉ lưu ID tham chiếu, không tải lên lại.
async function vtFetchImgs() {
  var ta = document.getElementById('vt-f-imglinks'), msg = document.getElementById('vt-f-imgmsg'), btn = document.getElementById('vt-f-imgbtn');
  var links = String((ta && ta.value) || '').split(/[\n,]+/).map(function (x) { return x.trim(); }).filter(Boolean);
  if (!links.length) { if (msg) msg.textContent = 'Dán link ảnh hoặc thư mục Google Drive vào ô trên.'; return; }
  if (_vtDraftImgs.length >= _VT_MAX_IMGS) { if (msg) msg.textContent = 'Mỗi mục tối đa ' + _VT_MAX_IMGS + ' ảnh — bỏ bớt ảnh cũ hoặc tạo mục / thư mục con khác.'; return; }
  if (btn) { btn.disabled = true; btn.textContent = 'Đang lấy...'; } if (msg) msg.textContent = '';
  try {
    var sep = gsUrl.indexOf('?') >= 0 ? '&' : '?';
    var r = await fetch(gsUrl + sep + 'action=vietTatResolveImages&links=' + encodeURIComponent(links.join('\n')), { redirect: 'follow' });
    var d = await r.json();
    if (d && d.error) { if (msg) msg.textContent = 'Lỗi: ' + d.error; return; }
    var have = {}, added = 0, skippedFull = 0; _vtDraftImgs.forEach(function (x) { have[x.id] = 1; });
    (d.images || []).forEach(function (im) { if (have[im.id]) return; if (_vtDraftImgs.length < _VT_MAX_IMGS) { have[im.id] = 1; _vtDraftImgs.push({ id: im.id, name: im.name, card: _vtTargetCard }); added++; } else skippedFull++; });
    vtRenderDraftImgs();
    var errs = (d.errors || []).length ? ' · ' + d.errors.length + ' link lỗi (hãy chia sẻ thư mục/ảnh cho tài khoản chạy GAS hoặc "ai có link"): ' + d.errors.slice(0, 2).join(' | ') : '';
    var capNote = (skippedFull ? ' · Mục đã đủ ' + _VT_MAX_IMGS + ' ảnh, bỏ qua ' + skippedFull + ' ảnh còn lại.' : '') + (d.truncated ? ' · Thư mục có nhiều hơn ' + _VT_MAX_IMGS + ' ảnh — chỉ lấy ' + _VT_MAX_IMGS + ' ảnh đầu theo tên.' : '');
    if (msg) msg.textContent = (added ? 'Đã thêm ' + added + ' ảnh.' : 'Không thêm được ảnh nào.') + capNote + errs;
    if (added && ta) ta.value = '';
  } catch (e) { if (msg) msg.textContent = 'Lỗi kết nối, thử lại.'; }
  finally { if (btn) { btn.disabled = false; btn.textContent = '➕ Lấy ảnh từ link'; } }
}
// ---------- tải ảnh từ máy / điện thoại (chọn nhiều ảnh 1 lúc) ----------
function _vtIsImageFile(f) { return /^image\//i.test(f.type || '') || /\.(jpe?g|png|gif|webp|heic|heif|bmp)$/i.test(f.name || ''); }
function _vtLoadImg(file) {
  return new Promise(function (resolve, reject) {
    var url = '';
    try {
      url = URL.createObjectURL(file); var im = new Image();
      im.onload = function () { URL.revokeObjectURL(url); resolve(im); };
      im.onerror = function () { URL.revokeObjectURL(url); reject(new Error('không đọc được ảnh')); };
      im.src = url;   // thẻ <img> tự xoay đúng chiều theo EXIF (ảnh chụp điện thoại)
    } catch (e) { reject(new Error('không đọc được ảnh')); }   // trình duyệt không hỗ trợ → coi như không giải mã được (rơi xuống nhánh gửi nguyên bản nếu nhỏ)
  });
}
// Nén: cạnh dài ≤1600px, JPEG 0.85 (nền trắng cho PNG trong suốt) → ảnh điện thoại 4–8MB còn vài trăm KB, lọt giới hạn 3MB của server/extension. GIF giữ nguyên (nếu ≤3MB).
function _vtCompress(file) {
  var isGif = /gif/i.test(file.type || '') || /\.gif$/i.test(file.name || '');
  var base = String(file.name || 'anh').replace(/\.[A-Za-z0-9]{1,5}$/, '') || 'anh';
  if (isGif) return file.size <= _VT_MAX_BYTES ? Promise.resolve({ blob: file, name: file.name || (base + '.gif'), mime: 'image/gif' }) : Promise.reject(new Error('GIF quá lớn (tối đa 3MB)'));
  return _vtLoadImg(file).then(function (im) {
    var w = im.naturalWidth || im.width, h = im.naturalHeight || im.height;
    if (!w || !h) throw new Error('không đọc được ảnh');
    var k = Math.min(1, _VT_MAX_SIDE / Math.max(w, h)), cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch); g.drawImage(im, 0, 0, cw, ch);
    return new Promise(function (res, rej) { c.toBlob(function (b) { c.width = c.height = 0; /* trả bộ nhớ canvas ngay: Safari iOS giới hạn tổng bộ nhớ canvas, chọn nhiều ảnh lớn sẽ lỗi nếu không giải phóng */ b ? res({ blob: b, name: base + '.jpg', mime: 'image/jpeg' }) : rej(new Error('không nén được ảnh')); }, 'image/jpeg', 0.85); });
  }).then(function (r) {
    if (r.blob.size > _VT_MAX_BYTES) throw new Error('ảnh vẫn quá lớn sau khi nén');
    return r;
  }, function (err) {   // không giải mã được (VD HEIC trên Chrome máy tính): gửi nguyên bản nếu nhỏ và là định dạng web
    if (/^image\/(jpeg|png|webp)$/i.test(file.type || '') && file.size <= _VT_MAX_BYTES) return { blob: file, name: file.name || (base + '.jpg'), mime: String(file.type).toLowerCase() };
    throw err;
  });
}
function _vtBlobToB64(blob) {
  return new Promise(function (res, rej) {
    var fr = new FileReader();
    fr.onload = function () { var s = String(fr.result || ''), i = s.indexOf(','); res(i >= 0 ? s.slice(i + 1) : ''); };
    fr.onerror = function () { rej(new Error('không đọc được tệp')); };
    fr.readAsDataURL(blob);
  });
}
function _vtSetUploadBusy(on) {
  var b = document.getElementById('vt-f-filebtn'); if (b) { b.disabled = !!on; b.textContent = on ? 'Đang tải ảnh...' : '📷 Chọn ảnh từ máy / điện thoại'; }
}
// PHẢI sao danh sách tệp ra mảng ngay: ô chọn tệp bị xoá giá trị (để chọn lại cùng ảnh được) ngay sau khi gọi hàm này.
function vtUploadFiles(list) { return _vtUploadFiles(Array.prototype.slice.call(list || [])); }
async function _vtUploadFiles(files) {
  var msg = document.getElementById('vt-f-imgmsg'), say = function (t) { if (msg) msg.textContent = t; };
  if (_vtUploading > 0) { say('Đang tải ảnh, đợi xong rồi chọn thêm nhé.'); return; }
  var imgs = files.filter(_vtIsImageFile), notImg = files.length - imgs.length;
  if (!imgs.length) { say(files.length ? 'Các tệp đã chọn không phải ảnh.' : ''); return; }
  var room = _VT_MAX_IMGS - _vtDraftImgs.length;
  if (room <= 0) { say('Mỗi mục tối đa ' + _VT_MAX_IMGS + ' ảnh — bỏ bớt ảnh cũ hoặc tạo mục / thư mục con khác.'); return; }
  var over = Math.max(0, imgs.length - room); imgs = imgs.slice(0, room);
  var seq = _vtUploadSeq, total = imgs.length, done = 0, okN = 0, errs = [], next = 0, tcard = _vtTargetCard;
  _vtUploading = total; _vtSetUploadBusy(true); say('Đang tải ảnh 0/' + total + '...');
  async function worker() {
    while (next < imgs.length && seq === _vtUploadSeq) {
      var f = imgs[next++];
      try {
        var c = await _vtCompress(f), b64 = await _vtBlobToB64(c.blob);
        var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'vietTatUploadImage', name: c.name, mimeType: c.mime, base64: b64 }) });
        var d = await r.json();
        if (!d || !d.ok || !d.id) throw new Error((d && d.error) || 'tải lên thất bại');
        if (seq === _vtUploadSeq && _vtDraftImgs.length < _VT_MAX_IMGS && !_vtDraftImgs.some(function (x) { return x.id === d.id; })) { _vtDraftImgs.push({ id: d.id, name: d.name || c.name, card: tcard }); okN++; vtRenderDraftImgs(); }
      } catch (e) { errs.push((f.name || 'ảnh') + ': ' + String((e && e.message) || e)); }
      done++; if (seq === _vtUploadSeq) { _vtUploading = Math.max(0, total - done); say('Đang tải ảnh ' + done + '/' + total + '...'); }
    }
  }
  var ws = []; for (var i = 0; i < _VT_UPLOAD_WORKERS; i++) ws.push(worker());
  await Promise.all(ws);
  if (seq !== _vtUploadSeq) return;   // form đã đóng / mở mục khác: không ghi kết quả sang mục mới
  _vtUploading = 0; _vtSetUploadBusy(false);
  say((okN ? 'Đã tải lên ' + okN + ' ảnh.' : 'Không tải được ảnh nào.') +
    (errs.length ? ' · ' + errs.length + ' ảnh lỗi: ' + errs.slice(0, 2).join(' | ') + (errs.length > 2 ? ' ...' : '') : '') +
    (over ? ' · Bỏ qua ' + over + ' ảnh vì mỗi mục tối đa ' + _VT_MAX_IMGS + ' ảnh.' : '') + (notImg ? ' · Bỏ qua ' + notImg + ' tệp không phải ảnh.' : '') +
    (okN ? ' Nhớ bấm Lưu.' : ''));
}
// ---------- TỆP GHI ÂM có sẵn (chọn từ máy / điện thoại — không cần bấm ghi âm) ----------
function _vtIsAudioFile(f) { return /^audio\//i.test(f.type || '') || /\.(mp3|m4a|aac|wav|ogg|oga|opus|amr|3gp|webm|flac)$/i.test(f.name || ''); }
function _vtAudStop() { try { if (_vtAudPlayer) { _vtAudPlayer.pause(); _vtAudPlayer = null; } } catch (e) {} }
function _vtResetAudDraft(list) {
  _vtAudStop(); _vtDraftAuds.forEach(function (a) { if (a.url) { try { URL.revokeObjectURL(a.url); } catch (e) {} } });
  _vtDraftAuds = (list || []).map(function (x) { return { id: x.id, name: x.name, opt: x.opt || 0 }; });
  _vtAudSeq++; _vtAudUploading = 0; _vtSetAudBusy(false);
  var m = document.getElementById('vt-f-audmsg'); if (m) m.textContent = '';
  vtRenderDraftAuds();
}
function _vtSetAudBusy(on) {
  var b = document.getElementById('vt-f-audbtn'); if (b) { b.disabled = !!on; b.textContent = on ? 'Đang tải tệp ghi âm...' : '🎵 Chọn tệp ghi âm từ máy / điện thoại'; }
}
function _vtFmtSize(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB'; }
function vtRenderDraftAuds() {
  var el = document.getElementById('vt-f-auds'); if (!el) return;
  el.innerHTML = _vtDraftAuds.map(function (a, i) {
    return '<div style="display:flex;gap:6px;align-items:center;border:1px solid var(--border);border-radius:8px;padding:4px 8px;background:var(--surface)">' +
      '<span>🎤</span><span style="flex:1;min-width:0;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + _vtEsc(a.name || '') + '">' + _vtEsc(a.name || 'ghi âm') + '</span>' +
      '<button type="button" class="btn sm" data-i="' + i + '" onclick="vtPlayAud(+this.dataset.i)" title="Nghe thử">▶</button>' +
      '<button type="button" class="btn sm" data-i="' + i + '" onclick="vtRemoveAud(+this.dataset.i)" title="Bỏ tệp này">✕</button></div>';
  }).join('');
  _vtUpdateMedia();
  var c = document.getElementById('vt-f-audcount'); if (c) c.textContent = _vtDraftAuds.length ? ('(' + _vtDraftAuds.length + '/' + _VT_MAX_AUDS + ' tệp)') : '';
}
function vtRemoveAud(i) { var a = _vtDraftAuds[i]; if (a && a.url) { try { URL.revokeObjectURL(a.url); } catch (e) {} } _vtAudStop(); _vtDraftAuds.splice(i, 1); vtRenderDraftAuds(); }
// Nghe thử: tệp vừa chọn → phát từ bản cục bộ; tệp đã lưu trên mục → tải byte qua action vietTatAudio (server chỉ trả tệp thuộc mục mình được thấy).
async function vtPlayAud(i) {
  var a = _vtDraftAuds[i], msg = document.getElementById('vt-f-audmsg'); if (!a) return;
  _vtAudStop();
  try {
    var url = a.url;
    if (!url) {
      if (msg) msg.textContent = 'Đang tải để nghe...';
      var sep = gsUrl.indexOf('?') >= 0 ? '&' : '?';
      var r = await fetch(gsUrl + sep + 'action=vietTatAudio&id=' + encodeURIComponent(a.id), { redirect: 'follow' }), d = await r.json();
      if (!d || !d.ok || !d.base64) throw new Error((d && d.error) || 'không tải được');
      var bin = atob(d.base64), u8 = new Uint8Array(bin.length); for (var k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
      url = a.url = URL.createObjectURL(new Blob([u8], { type: d.mimeType || 'audio/mp4' }));
      if (msg) msg.textContent = '';
    }
    _vtAudPlayer = new Audio(url); var p = _vtAudPlayer.play(); if (p && p.catch) p.catch(function () { if (msg) msg.textContent = 'Trình duyệt không phát được định dạng này (vẫn gửi/dùng được trên app).'; });
  } catch (e) { if (msg) msg.textContent = 'Không nghe thử được: ' + String((e && e.message) || e); }
}
// PHẢI sao danh sách tệp ra mảng ngay (ô chọn tệp bị xoá giá trị sau khi gọi). Tải TUẦN TỰ từng tệp (mỗi tệp tới 10MB → mỗi request vẫn nhỏ).
function vtUploadAudios(list) { return _vtUploadAudios(Array.prototype.slice.call(list || [])); }
async function _vtUploadAudios(files) {
  var msg = document.getElementById('vt-f-audmsg'), say = function (t) { if (msg) msg.textContent = t; };
  if (_vtAudUploading > 0) { say('Đang tải tệp ghi âm, đợi xong rồi chọn thêm nhé.'); return; }
  var auds = files.filter(_vtIsAudioFile), notAud = files.length - auds.length;
  if (!auds.length) { say(files.length ? 'Các tệp đã chọn không phải tệp ghi âm / âm thanh.' : ''); return; }
  var room = _VT_MAX_AUDS - _vtDraftAuds.length;
  if (room <= 0) { say('Mỗi mục tối đa ' + _VT_MAX_AUDS + ' tệp ghi âm — bỏ bớt tệp cũ hoặc tạo mục khác.'); return; }
  var big = auds.filter(function (f) { return f.size > _VT_AUD_MAX_BYTES; }), small = auds.filter(function (f) { return !(f.size > _VT_AUD_MAX_BYTES); });
  var over = Math.max(0, small.length - room); small = small.slice(0, room);
  if (!small.length) { say('Tệp quá lớn (tối đa ' + _vtFmtSize(_VT_AUD_MAX_BYTES) + '/tệp): ' + big.slice(0, 2).map(function (f) { return f.name + ' ' + _vtFmtSize(f.size); }).join(', ')); return; }
  var seq = _vtAudSeq, total = small.length, okN = 0, errs = [], tcard = _vtTargetCard;
  _vtAudUploading = total; _vtSetAudBusy(true); say('Đang tải tệp ghi âm 0/' + total + '...');
  for (var n = 0; n < small.length && seq === _vtAudSeq; n++) {
    var f = small[n];
    try {
      var b64 = await _vtBlobToB64(f);
      var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'vietTatUploadAudio', name: f.name || ('ghiam_' + Date.now()), mimeType: f.type || '', base64: b64 }) });
      var d = await r.json();
      if (!d || !d.ok || !d.id) throw new Error((d && d.error) || 'tải lên thất bại');
      if (seq === _vtAudSeq && _vtDraftAuds.length < _VT_MAX_AUDS && !_vtDraftAuds.some(function (x) { return x.id === d.id; })) {
        var u = ''; try { u = URL.createObjectURL(f); } catch (e0) {}
        _vtDraftAuds.push({ id: d.id, name: d.name || f.name, url: u, card: tcard }); okN++; vtRenderDraftAuds();
      }
    } catch (e) { errs.push((f.name || 'tệp') + ': ' + String((e && e.message) || e)); }
    if (seq === _vtAudSeq) { _vtAudUploading = Math.max(0, total - n - 1); say('Đang tải tệp ghi âm ' + (n + 1) + '/' + total + '...'); }
  }
  if (seq !== _vtAudSeq) return;   // form đã đóng / mở mục khác: không ghi kết quả sang mục mới
  _vtAudUploading = 0; _vtSetAudBusy(false);
  say((okN ? 'Đã tải lên ' + okN + ' tệp ghi âm.' : 'Không tải được tệp nào.') +
    (errs.length ? ' · ' + errs.length + ' tệp lỗi: ' + errs.slice(0, 2).join(' | ') + (errs.length > 2 ? ' ...' : '') : '') +
    (big.length ? ' · Bỏ qua ' + big.length + ' tệp quá ' + _vtFmtSize(_VT_AUD_MAX_BYTES) + '.' : '') + (over ? ' · Bỏ qua ' + over + ' tệp vì mỗi mục tối đa ' + _VT_MAX_AUDS + ' tệp.' : '') +
    (notAud ? ' · Bỏ qua ' + notAud + ' tệp không phải âm thanh.' : '') + (okN ? ' Nhớ bấm Lưu.' : ''));
}
function vtCloseForm() { var pp = document.getElementById('vt-np-panel'); if (pp) pp.hidden = true; _vtUploadSeq++; _vtUploading = 0; _vtSetUploadBusy(false); _vtResetAudDraft([]); var fw = document.getElementById('vt-form-wrap'); fw.style.display = 'none'; fw.classList.remove('vt-full'); }
async function vtSave(again) {
  var abbr = (document.getElementById('vt-f-abbr').value || '').trim();
  var opts = Array.prototype.map.call(document.querySelectorAll('#vt-f-opts textarea'), function (t) { return t.value.trim(); }).filter(Boolean);
  if (!abbr || /\s/.test(abbr)) { alert('Viết tắt phải là 1 từ, không có khoảng trắng (VD: ch, gb, ship).'); return; }
  if (!opts.length) { alert('Nhập ít nhất 1 nội dung để chèn.'); return; }
  if (_vtUploading > 0) { alert('Đang tải ảnh lên — đợi tải xong rồi bấm Lưu nhé (nếu bấm Lưu bây giờ sẽ mất các ảnh chưa tải xong).'); return; }
  if (_vtDraftImgs.length > _VT_MAX_IMGS) { alert('Mỗi mục tối đa ' + _VT_MAX_IMGS + ' ảnh.'); return; }
  if (_vtAudUploading > 0) { alert('Đang tải tệp ghi âm lên — đợi tải xong rồi bấm Lưu nhé (nếu bấm Lưu bây giờ sẽ mất các tệp chưa tải xong).'); return; }
  if (_vtDraftAuds.length > _VT_MAX_AUDS) { alert('Mỗi mục tối đa ' + _VT_MAX_AUDS + ' tệp ghi âm.'); return; }
  // GOM TRÙNG (2026-12-02): mục MỚI trùng viết tắt có sẵn → tự thành tuitien1, tuitien2... + gom vào thư mục tên từ gốc; từ gốc thêm vào từ khoá để gõ "tuitien" vẫn hiện cả nhóm.
  var isNew = !document.getElementById('vt-f-id').value, grouped = false, base = _vtBase(abbr);
  if (isNew && _vtSameAbbr(abbr, '').length) {
    abbr = _vtNextAbbr(abbr); grouped = true;
    if (!(document.getElementById('vt-f-nhom').value || '').trim()) document.getElementById('vt-f-nhom').value = base;
    var kwEl = document.getElementById('vt-f-keyword'), kws = (kwEl.value || '').split(',').map(function (k) { return k.trim(); }).filter(Boolean);
    if (!kws.some(function (k) { return _vtFold(k) === _vtFold(base); }) && base.length >= 2) { kws.push(base); kwEl.value = kws.join(', ').slice(0, 200); }
  }
  if (document.getElementById('vt-f-scope').value === 'team' && !_vtSt.canTeam) { await _vtPropose(abbr, opts, again); return; }
  var btn = document.getElementById('vt-f-save-btn'); btn.disabled = true; btn.textContent = 'Đang lưu...';
  try {
    var optOf = _vtMediaOptMap(), snippet = { id: document.getElementById('vt-f-id').value || undefined, abbr: abbr, keyword: (document.getElementById('vt-f-keyword').value || '').trim(),
      nhom: (document.getElementById('vt-f-nhom').value || '').trim(), options: opts, scope: document.getElementById('vt-f-scope').value, images: _vtDraftImgs.map(function (x) { return { id: x.id, name: x.name, opt: optOf(x) }; }),
      audios: _vtDraftAuds.map(function (x) { return { id: x.id, name: x.name, opt: optOf(x) }; }) };   // luôn gửi (kể cả []) để gỡ tệp cũng được lưu
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'saveVietTat', snippet: snippet }) });
    var d = await r.json();
    if (d && d.error) { alert('Lỗi: ' + d.error); return; }
    if (grouped) await _vtMoveSiblings(base, snippet.nhom, d && d.id);
  } catch (e) { alert('Lỗi kết nối, thử lại.'); return; }
  finally { btn.disabled = false; btn.textContent = 'Lưu'; }
  var keepNhom = (document.getElementById('vt-f-nhom').value || '').trim(), keepScope = document.getElementById('vt-f-scope').value;
  vtCloseForm(); if (typeof toast === 'function') toast('✓ Đã lưu viết tắt "' + abbr + '"' + (grouped ? ' (gom vào thư mục ' + keepNhom.split('/').join(' › ') + ')' : ''));
  var ld = loadVietTat(true);
  if (again === true) { await ld; vtOpenForm(); document.getElementById('vt-f-nhom').value = keepNhom; vtMoreSum(); var sc = document.getElementById('vt-f-scope'); if (!sc.querySelector('option[value="' + keepScope + '"]').disabled) sc.value = keepScope; vtRenderChips(); }
}
// NHÂN VIÊN: Lưu mục "Chung" = GỬI ĐỀ XUẤT (vietTatPropose, chỉ chữ) → admin duyệt hàng loạt ở khối "Đề xuất mục chung chờ duyệt". Sửa mục chung đang mở thì kèm targetId.
async function _vtPropose(abbr, opts, again) {
  var btn = document.getElementById('vt-f-save-btn'), tid = document.getElementById('vt-f-id').value || '', d;
  btn.disabled = true; btn.textContent = 'Đang gửi...';
  try {
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'vietTatPropose', by: _vtSt.me || '', abbr: abbr, keyword: (document.getElementById('vt-f-keyword').value || '').trim(), nhom: (document.getElementById('vt-f-nhom').value || '').trim(), options: opts, targetId: tid }) });
    d = await r.json();
    if (d && d.error) { alert('Lỗi: ' + d.error); return; }
  } catch (e) { alert('Lỗi kết nối, thử lại.'); return; }
  finally { btn.disabled = false; vtScopeNote(); }
  var keepNhom = (document.getElementById('vt-f-nhom').value || '').trim();
  vtCloseForm(); if (typeof toast === 'function') toast('📨 Đã gửi đề xuất "' + abbr + '" cho admin duyệt' + (d && d.updatedExisting ? ' (cập nhật đề xuất cũ)' : '') + (d && d.strippedMedia ? ' · hình/ghi âm không gửi được, giữ nguyên' : ''));
  vtPropLoad(true);
  if (again === true) { vtOpenForm(); document.getElementById('vt-f-nhom').value = keepNhom; document.getElementById('vt-f-scope').value = 'team'; vtScopeNote(); vtRenderChips(); }
}
// Chuyển các mục cùng từ gốc (tuitien, tuitien1...) CHƯA có thư mục vào thư mục chung của nhóm; chỉ mục mình sửa được, lỗi từng mục thì bỏ qua.
async function _vtMoveSiblings(base, nhom, newId) {
  var lb = base.toLowerCase();
  var sib = _vtSt.list.filter(function (x) { return x.id !== newId && !x.fromTpl && !_vtNP(x.nhom) && _vtBase(x.abbr).toLowerCase() === lb && _vtCanEdit(x); });
  for (var i = 0; i < sib.length; i++) {
    var x = sib[i];
    try {
      await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'saveVietTat', snippet: { id: x.id, abbr: x.abbr, keyword: x.keyword || '', nhom: nhom, options: x.options, scope: x.scope,
        images: (x.images || []).map(function (y) { return { id: y.id, name: y.name, opt: y.opt || 0 }; }), audios: (x.audios || []).map(function (y) { return { id: y.id, name: y.name, opt: y.opt || 0 }; }) } }) });
    } catch (e) {}
  }
}
async function vtDelete(id) {
  var s = _vtSt.list.find(function (x) { return x.id === id; });
  if (s && s.fromTpl) { alert('Mục này lấy từ Mẫu tin đã duyệt — xoá ở 📚 Quản lý mẫu (tab Zalo AI).'); return; }
  if (!(await uiConfirm('Xoá viết tắt "' + (s ? s.abbr : '') + '"?' + (s && s.scope === 'team' ? '\n(Mục CHUNG — cả team sẽ không dùng được nữa.)' : '')))) return;
  try {
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'deleteVietTat', id: id }) });
    var d = await r.json();
    if (d && d.error) { alert('Lỗi: ' + d.error); return; }
  } catch (e) { alert('Lỗi kết nối, thử lại.'); return; }
  loadVietTat(true);
}
(function () {
  if (typeof switchTab === 'function') {
    var _prev = switchTab;
    switchTab = function (tab, el) { _prev(tab, el); if (tab === 'zaloai') loadVietTat(true); };
  }
})();

// ---------- gõ tắt trong ô nhiều dòng của CRM ----------
// Công tắc gõ tắt trên CRM: MẶC ĐỊNH TẮT (ô chat/ghi chú không tự bật gợi ý). Lưu riêng từng máy (localStorage ome_vt_crm_on). Tìm viết tắt vẫn dùng được ở mục Viết tắt + ô "💡 Gợi ý tin nhắn" + hỏi Trợ lý AI.
function vtCrmOn() { try { return localStorage.getItem('ome_vt_crm_on') === '1'; } catch (e) { return false; } }
function vtCrmSet(on) {
  try { localStorage.setItem('ome_vt_crm_on', on ? '1' : '0'); } catch (e) {}
  var cb = document.getElementById('vt-crm-on'); if (cb) cb.checked = !!on;
  if (on && typeof loadVietTat === 'function') loadVietTat(false);
  if (typeof toast === 'function') toast(on ? '⌨️ Đã BẬT gõ tắt trên CRM' : '⌨️ Đã TẮT gõ tắt trên CRM');
}
(function () { function sync() { var cb = document.getElementById('vt-crm-on'); if (cb) cb.checked = vtCrmOn(); } if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', sync); else sync(); })();
(function () {
  var st = null, host = null, box = null;
  function ui() {
    if (host) return;
    host = document.createElement('div'); host.id = 'vt-host'; host.style.cssText = 'all:initial;position:fixed;z-index:2147483000;left:0;top:0';
    var root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>.b{position:fixed;display:none;width:max-content;max-width:min(420px,92vw);background:#fff;color:#111;border:1px solid #ccc;border-radius:12px;box-shadow:0 4px 20px #0004;font:14px system-ui;overflow:hidden}' +
      '.h{padding:6px 12px;font-size:12px;color:#888;display:flex;justify-content:space-between;gap:12px}' +
      '.o{display:flex;align-items:center;gap:10px;padding:8px 12px;cursor:pointer;border-top:1px solid #eee;white-space:pre-wrap;max-height:3.6em;overflow:hidden}' +
      '.o.a,.o:hover{background:#e8f0fe}.o i{font-style:normal;font-size:11px;color:#1a73e8;background:#e8f0fe;border-radius:6px;padding:1px 6px;flex:none}' +
      '@media(pointer:coarse){.o{min-height:44px;padding:11px 14px;max-height:4.8em;font-size:15px}.o i{display:none}.h{padding:8px 14px}.b{max-width:min(460px,94vw);-webkit-overflow-scrolling:touch}}' +
      '@media(prefers-color-scheme:dark){.b{background:#222;color:#eee;border-color:#444}.o{border-color:#333}.o.a,.o:hover{background:#2b3a55}}</style><div class="b"></div>';
    box = root.querySelector('.b');
    box.addEventListener('mousedown', function (e) { e.preventDefault(); var o = e.target.closest ? e.target.closest('.o') : null; if (o) choose(+o.dataset.i); });
    // Cảm ứng (iPhone/iPad): chạm = chọn. touchend + preventDefault để (1) ô đang gõ KHÔNG mất focus/đóng bàn phím, (2) không bị bắn thêm mousedown (chọn 2 lần). Kéo ngón tay (cuộn danh sách) thì không chọn.
    var ty = 0, moved = false;
    box.addEventListener('touchstart', function (e) { moved = false; ty = (e.touches && e.touches[0]) ? e.touches[0].clientY : 0; }, { passive: true });
    box.addEventListener('touchmove', function (e) { var y = (e.touches && e.touches[0]) ? e.touches[0].clientY : ty; if (Math.abs(y - ty) > 8) moved = true; }, { passive: true });
    box.addEventListener('touchend', function (e) {
      e.preventDefault(); if (moved) return;
      var o = e.target.closest ? e.target.closest('.o') : null; if (o) choose(+o.dataset.i);
    });
    document.documentElement.appendChild(host);
  }
  function hide() { st = null; if (box) box.style.display = 'none'; }
  function eligible(el) { return el && el.tagName === 'TEXTAREA' && !el.readOnly && !el.disabled && !(el.closest && el.closest('[data-vt="off"]')) && el.getAttribute('data-vt') !== 'off'; }
  function show(s) {
    ui(); st = s;
    s.items = s.hits.reduce(function (a, x) { return a.concat(x.options); }, []).slice(0, 8); s.idx = 0;
    box.innerHTML = '<div class="h"><span>' + (s.uses ? (s.name ? 'Khách: <b>' + _vtEsc(_vtGiven(s.name)) + '</b>' : 'Chưa có tên khách — gõ kèm tên: ch Huyền') : 'Viết tắt') + '</span><span>' + (_vtTouch ? 'Chạm để chọn' : 'Tab · ↑↓ · Esc') + '</span></div>' +
      s.items.map(function (o, i) { return '<div class="o' + (i ? '' : ' a') + '" data-i="' + i + '"><i>Alt+' + (i + 1) + '</i><span>' + _vtEsc(_vtResolve(o, s.name)) + '</span></div>'; }).join('');
    box.style.display = 'block';
    var r = s.el.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - box.offsetWidth - 8)) + 'px';
    // visualViewport: trên iOS bàn phím KHÔNG làm innerHeight nhỏ lại → đặt theo vùng nhìn thấy thật để gợi ý không nằm sau bàn phím.
    var vv = window.visualViewport, vvTop = vv ? vv.offsetTop : 0, vvBottom = vv ? vv.offsetTop + vv.height : innerHeight;
    if (r.top - vvTop > 220) { box.style.top = 'auto'; box.style.bottom = (innerHeight - r.top + 8) + 'px'; }
    else { box.style.bottom = 'auto'; box.style.top = Math.max(vvTop + 8, Math.min(r.bottom + 8, vvBottom - box.offsetHeight - 8)) + 'px'; }
  }
  function choose(i) {
    var s = st; if (!s) return; var o = s.items[i]; hide(); if (!o) return;
    var el = s.el, end = s.caret, L = s.span.length, v = el.value, text = _vtResolve(o, s.name);
    if (v.slice(end - L, end) !== s.span) { if (typeof toast === 'function') toast('Vị trí gõ đã thay đổi, hãy thử lại'); return; }
    var d = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value');
    el.focus(); if (d && d.set) d.set.call(el, v.slice(0, end - L) + text + v.slice(end)); else el.value = v.slice(0, end - L) + text + v.slice(end);
    var pos = end - L + text.length; el.setSelectionRange(pos, pos);
    var hit = (s.hits || []).filter(function (h) { return h.options && h.options.indexOf(o) >= 0; })[0]; if (hit) _vtNoteUse(hit.id);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }
  document.addEventListener('focusin', function (e) { if (vtCrmOn() && eligible(e.target)) loadVietTat(false); }, true);
  document.addEventListener('input', function (e) {
    var el = e.target;
    if (!vtCrmOn()) { if (st) hide(); return; }   // 2026-12-10: gõ tắt trong ô nhiều dòng của CRM MẶC ĐỊNH TẮT — chỉ chạy khi Duyên bật công tắc ở mục Viết tắt
    if (!eligible(el) || !_vtSt.list.length || el.selectionStart !== el.selectionEnd) { if (st) hide(); return; }
    var before = el.value.slice(0, el.selectionStart), a = _vtAnalyze(before);
    if (!a) { hide(); return; }
    var uses = a.hits.some(_vtUsesName);
    show({ el: el, caret: el.selectionStart, hits: a.hits, span: a.span, uses: uses, name: a.typed || (uses ? _vtCustomerName() : null) });
  }, true);
  document.addEventListener('keydown', function (e) {
    if (!st) return;
    if (e.key === 'Escape') { hide(); return; }
    if (e.key === 'Tab' || (e.altKey && /^[1-8]$/.test(e.key))) { e.preventDefault(); e.stopPropagation(); choose(e.key === 'Tab' ? st.idx : +e.key - 1); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation();
      var n = st.items.length; st.idx = (st.idx + (e.key === 'ArrowDown' ? 1 : -1) + n) % n;
      box.querySelectorAll('.o').forEach(function (x, i) { x.classList.toggle('a', i === st.idx); });
    }
  }, true);
  document.addEventListener('mousedown', function (e) { if (host && e.composedPath().indexOf(host) >= 0) return; hide(); }, true);
})();

// ===== NHẬP TỪ APP "VIẾT TẮT" CŨ (Chrome/Android): file data.json hoặc .zip (data.json + media/) =====
// Mỗi thư mục của app cũ → 1 nhóm (nhom); mỗi mục → 1 viết tắt. Hình [[img:tên]] → tải lên Drive (nén như chọn ảnh từ máy) rồi gắn vào mục.
// Ghi âm [[aud:...]] CHƯA hỗ trợ → bỏ qua và báo số lượng. Mục trùng (cùng viết tắt + cùng Chung/Của tôi) bị bỏ qua, không ghi đè.
var _vtImporting = false;
function _vtMimeOf(n) { var e = String(n || '').toLowerCase().replace(/^.*\./, ''); return { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', gif: 'image/gif', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif', bmp: 'image/bmp' }[e] || 'image/jpeg'; }
async function _vtInflateRaw(u8) {
  if (typeof DecompressionStream !== 'function') throw new Error('Trình duyệt quá cũ để đọc file zip — dùng Chrome/Safari mới, hoặc giải nén rồi chọn data.json');
  var ds = new DecompressionStream('deflate-raw'), w = ds.writable.getWriter();
  w.write(u8); w.close();
  return new Uint8Array(await new Response(ds.readable).arrayBuffer());
}
// Đọc zip tối thiểu: trả { 'đường/dẫn': Uint8Array } cho data.json + media/*. Hỗ trợ lưu thẳng (0) và deflate (8).
async function _vtUnzip(buf) {
  var u8 = new Uint8Array(buf), dv = new DataView(buf), eocd = -1, i;
  for (i = u8.length - 22; i >= Math.max(0, u8.length - 65557); i--) { if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; } }
  if (eocd < 0) throw new Error('File zip không hợp lệ');
  var n = dv.getUint16(eocd + 10, true), p = dv.getUint32(eocd + 16, true), out = {}, dec = new TextDecoder();
  for (i = 0; i < n; i++) {
    if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('File zip hỏng');
    var method = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    var name = dec.decode(u8.subarray(p + 46, p + 46 + nl)); p += 46 + nl + el + cl;
    if (/\/$/.test(name) || !(name === 'data.json' || /^media\//.test(name))) continue;
    var ds0 = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true), raw = u8.subarray(ds0, ds0 + csz);
    out[name] = method === 0 ? raw : method === 8 ? await _vtInflateRaw(raw) : null;
    if (!out[name]) throw new Error('Kiểu nén zip không hỗ trợ (' + method + ')');
  }
  return out;
}
// Tách file thành kế hoạch nhập (thuần dữ liệu, test được): items[{abbr,keyword,nhom,texts,imgs[],aud}], bỏ qua mục rỗng.
function _vtPlanImport(json, files) {
  var o = typeof json === 'string' ? JSON.parse(json) : json;
  if (!o || !Array.isArray(o.snippets)) throw new Error('Không phải file của app Viết Tắt (thiếu "snippets")');
  var fname = {}; (o.folders || []).forEach(function (f) { fname[f.id] = String(f.name || '').trim(); });
  var items = [], audio = 0, missing = 0;
  o.snippets.forEach(function (s) {
    var abbr = String(s.abbr || '').trim().replace(/\s+/g, '_').slice(0, 30); if (!abbr) return;
    var texts = [], imgs = [];
    (s.options || []).forEach(function (op) {
      op = String(op == null ? '' : op);
      var m = /^\[\[(img|aud):(.+)\]\]$/.exec(op);
      if (!m) { if (op.trim()) texts.push(op); return; }
      if (m[1] === 'aud') { audio++; return; }
      if (files && !files['media/' + m[2]]) { missing++; return; }
      imgs.push(m[2]);
    });
    var nhom = fname[s.folderId] || ''; if (/^(chung|default)$/i.test(nhom)) nhom = '';
    if (!texts.length && !imgs.length) return;
    items.push({ abbr: abbr, keyword: String(s.keyword || '').trim(), nhom: nhom.replace(/[\/\\>]+/g, '-'), texts: texts, imgs: imgs.slice(0, _VT_MAX_IMGS) });
  });
  return { items: items, audio: audio, missing: missing };
}
async function vtImportFile(file) {
  var msg = document.getElementById('vt-imp-msg'), say = function (t) { if (msg) msg.textContent = t; };
  if (!file) return;
  if (_vtImporting) { say('Đang nhập, đợi xong đã.'); return; }
  var plan, files = null;
  try {
    var buf = await file.arrayBuffer(), b = new Uint8Array(buf), json;
    if (b.length > 1 && b[0] === 0x50 && b[1] === 0x4B) { files = await _vtUnzip(buf); if (!files['data.json']) throw new Error('Trong zip không có data.json'); json = new TextDecoder().decode(files['data.json']); }
    else json = new TextDecoder().decode(b);
    plan = _vtPlanImport(json, files);
  } catch (e) { say('❌ ' + String((e && e.message) || e)); return; }
  if (!files && plan.items.some(function (x) { return x.imgs.length; })) { plan.items.forEach(function (x) { x.imgs = []; }); plan.noMedia = true; }   // file .json trần không có hình
  if (!plan.items.length) { say('Không có mục nào để nhập.'); return; }
  var scope = 'me';
  if (_vtSt.canTeam && (await uiConfirm('Nhập ' + plan.items.length + ' mục làm mục CHUNG cho cả team?\n\nOK = Chung (cả team)\nHủy = Của tôi (chỉ mình bạn)'))) scope = 'team';
  var have = {}; (_vtSt.list || []).forEach(function (s) { if (s.scope === scope) have[_vtFold(s.abbr)] = 1; });
  var todo = plan.items.filter(function (x) { var k = _vtFold(x.abbr); if (have[k]) return false; have[k] = 1; return true; });
  var dup = plan.items.length - todo.length;
  if (!todo.length) { say('Tất cả ' + plan.items.length + ' mục đã có sẵn (trùng viết tắt) — không nhập gì.'); return; }
  if (!(await uiConfirm('Nhập ' + todo.length + ' mục (' + (scope === 'team' ? 'CHUNG' : 'của tôi') + ')' + (dup ? ', bỏ ' + dup + ' mục trùng' : '') + (plan.audio ? ', bỏ ' + plan.audio + ' ghi âm (chưa hỗ trợ)' : '') + '?'))) return;
  _vtImporting = true;
  var done = 0, okN = 0, imgN = 0, errs = [], next = 0, cache = {};
  async function upImg(name) {
    if (cache[name]) return cache[name];
    cache[name] = (async function () {
      var f = new File([files['media/' + name]], name, { type: _vtMimeOf(name) });
      var c = await _vtCompress(f), b64 = await _vtBlobToB64(c.blob);
      var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'vietTatUploadImage', name: c.name, mimeType: c.mime, base64: b64 }) });
      var d = await r.json(); if (!d || !d.ok || !d.id) throw new Error((d && d.error) || 'tải ảnh thất bại');
      return { id: d.id, name: d.name || c.name };
    })();
    return cache[name];
  }
  async function worker() {
    while (next < todo.length) {
      var it = todo[next++], imgs = [], ierr = 0;
      for (var j = 0; j < it.imgs.length; j++) { try { var im = await upImg(it.imgs[j]); if (!imgs.some(function (x) { return x.id === im.id; })) imgs.push(im); } catch (e) { ierr++; cache[it.imgs[j]] = null; } }
      try {
        var snip = { abbr: it.abbr, keyword: it.keyword, nhom: it.nhom, scope: scope, options: it.texts.length ? it.texts : ['[Ảnh] ' + it.abbr], images: imgs };
        var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'saveVietTat', snippet: snip }) });
        var d = await r.json(); if (d && d.error) throw new Error(d.error);
        okN++; imgN += imgs.length; if (ierr) errs.push(it.abbr + ': ' + ierr + ' ảnh lỗi');
      } catch (e) { errs.push(it.abbr + ': ' + String((e && e.message) || e)); }
      done++; say('Đang nhập ' + done + '/' + todo.length + '...');
    }
  }
  say('Đang nhập 0/' + todo.length + '...');
  await Promise.all([worker(), worker()]);
  _vtImporting = false;
  say('✓ Đã nhập ' + okN + '/' + todo.length + ' mục, ' + imgN + ' ảnh' + (dup ? ' · bỏ ' + dup + ' mục trùng' : '') + (plan.audio ? ' · bỏ ' + plan.audio + ' ghi âm' : '') + (plan.missing ? ' · ' + plan.missing + ' ảnh thiếu trong zip' : '') + (plan.noMedia ? ' · file .json không có hình (muốn nhập hình hãy chọn file .zip)' : '') + (errs.length ? ' · LỖI ' + errs.length + ': ' + errs.slice(0, 3).join(' | ') + (errs.length > 3 ? ' ...' : '') : ''));
  loadVietTat(true);
}

// ---------- GÁN MÃ SALE 1-6 (admin; 2026-12-10) ----------
// Ký tự tắt = [số sale][MÃ HOA][chữ thường] vd 1TCchung5. Bảng số → tên lưu ở Settings key 'vtSaleMap' (GAS: chỉ admin ghi); app Viết Tắt + extension Pancake đọc qua action 'vietTat' (field saleMap) để hiện/lọc theo sale.
var _VT_SALE_DEFAULT = { '1': 'Ngà', '2': 'Thủy', '3': 'Phương Anh', '4': 'Thương', '5': 'Nguyệt', '6': 'Ngọc' };
// 2026-12-17 (Duyên: "ngoài số thì mình gán mã cho nhân viên cũng được, ví dụ NA"): MÃ SALE = số 1–2 chữ số HOẶC 1–3 chữ cái HOA. Phải khớp backend `_vtSaleKeyNorm_` (gas_v13.js): mã chữ không được trùng/bắt đầu bằng/là tiền tố của MÃ HOA.
function _vtSaleKeyNorm(k) {
  var key = String(k == null ? '' : k).trim();
  if (/^[0-9]{1,2}$/.test(key)) return String(parseInt(key, 10));
  if (!/^[A-Za-z]{1,3}$/.test(key)) return '';
  var up = key.toUpperCase();
  for (var i = 0; i < _VT_CODES.length; i++) { var c = _VT_CODES[i][0]; if (up.indexOf(c) === 0 || c.indexOf(up) === 0) return ''; }
  return up;
}
// Số tăng dần trước, chữ theo A–Z sau.
function _vtSaleIds(map) {
  return Object.keys(map || {}).sort(function (a, b) {
    var na = /^[0-9]+$/.test(a), nb = /^[0-9]+$/.test(b);
    if (na && nb) return (+a - +b); if (na) return -1; if (nb) return 1; return a < b ? -1 : a > b ? 1 : 0;
  });
}
function _vtSaleRow(num, name) {
  return '<div class="vt-sale-row" style="display:flex;gap:6px;align-items:center;margin-bottom:5px"><input class="zai-input vt-sale-num" maxlength="3" placeholder="Mã (1, NA)" value="' + _vtEsc(num) + '" style="width:74px;text-align:center;text-transform:uppercase">' +
    '<input class="zai-input vt-sale-name" maxlength="40" placeholder="Tên sale" value="' + _vtEsc(name) + '" style="flex:1;min-width:120px"><button type="button" class="btn sm" title="Xoá dòng" onclick="this.parentNode.parentNode.removeChild(this.parentNode)">✕</button></div>';
}
function _vtSaleFill(map) {
  var box = document.getElementById('vt-sale-rows'); if (!box) return;
  var ids = _vtSaleIds(map);
  box.innerHTML = ids.map(function (id) { return _vtSaleRow(id, map[id]); }).join('');
}
function vtSaleRender() {
  var det = document.getElementById('vt-sale-box'); if (!det) return;
  det.style.display = _vtSt.canTeam ? '' : 'none';
  if (!_vtSt.canTeam) return;
  var map = _vtSt.saleMap || _VT_SALE_DEFAULT, sig = JSON.stringify(map), box = document.getElementById('vt-sale-rows');
  if (box && box.getAttribute('data-sig') !== sig) { _vtSaleFill(map); box.setAttribute('data-sig', sig); }   // chỉ vẽ lại khi dữ liệu server đổi → gõ dở không bị xoá khi tìm/lọc danh sách
  _vtSaleStaffBtn();
}
// Nhân viên đang hoạt động CHƯA có dòng nào trong form (so theo tên, bỏ dấu) — nguồn: tài khoản CRM. Dòng đang gõ dở cũng tính là đã có.
function _vtSaleFormNames() { return Array.prototype.map.call(document.querySelectorAll('#vt-sale-rows .vt-sale-name'), function (e) { return e.value; }); }
function _vtSaleStaffTodo() {
  var m = {}; _vtSaleFormNames().forEach(function (n, i) { if (String(n).trim()) m[i] = n; });
  return _vtExtraSales(typeof accounts !== 'undefined' ? accounts : [], m);
}
function _vtSaleStaffBtn() {
  var b = document.getElementById('vt-sale-staff'); if (!b) return;
  var n = _vtSaleStaffTodo().length; b.style.display = n ? '' : 'none'; b.textContent = '👥 Thêm nhân viên chưa có mã (' + n + ')';
}
// Thêm dòng cho từng nhân viên chưa có mã với SỐ TRỐNG nhỏ nhất (1–99); chưa lưu gì — admin kiểm lại rồi bấm Lưu.
function vtSaleAddStaff() {
  var box = document.getElementById('vt-sale-rows'), msg = document.getElementById('vt-sale-msg'); if (!box) return;
  var todo = _vtSaleStaffTodo(), used = {}, added = 0, full = false;
  Array.prototype.forEach.call(box.querySelectorAll('.vt-sale-num'), function (e) { var n = parseInt(e.value, 10); if (n > 0) used[n] = 1; });
  todo.forEach(function (x) {
    var n = 1; while (used[n] && n < 100) n++;
    if (n > 99) { full = true; return; }
    used[n] = 1; box.insertAdjacentHTML('beforeend', _vtSaleRow(String(n), x.name)); added++;
  });
  _vtSaleStaffBtn();
  if (msg) { msg.style.color = full ? '#dc2626' : 'var(--muted)'; msg.textContent = full ? 'Hết số trống (1–99).' : '✓ Đã thêm ' + added + ' nhân viên — kiểm số rồi bấm Lưu để áp dụng.'; }
  return added;
}
function vtSaleAdd() { var box = document.getElementById('vt-sale-rows'); if (!box) return; box.insertAdjacentHTML('beforeend', _vtSaleRow('', '')); var r = box.querySelectorAll('.vt-sale-num'); if (r.length && r[r.length - 1].focus) r[r.length - 1].focus(); }
function vtSaleReset() { _vtSaleFill(_VT_SALE_DEFAULT); var m = document.getElementById('vt-sale-msg'); if (m) { m.style.color = 'var(--muted)'; m.textContent = 'Đã điền lại bảng mặc định — bấm Lưu để áp dụng.'; } }
async function vtSaleSave() {
  var msg = document.getElementById('vt-sale-msg'), btn = document.getElementById('vt-sale-save'), map = {}, bad = '';
  var say = function (t, err) { if (msg) { msg.style.color = err ? '#dc2626' : 'var(--muted)'; msg.textContent = t; } };
  Array.prototype.forEach.call(document.querySelectorAll('#vt-sale-rows .vt-sale-row'), function (r) {
    var n = (r.querySelector('.vt-sale-num').value || '').trim(), nm = (r.querySelector('.vt-sale-name').value || '').trim();
    if (!n && !nm) return;
    var k = _vtSaleKeyNorm(n);
    if (!k) { bad = bad || (/^[A-Za-z]{1,3}$/.test(n) ? 'Mã chữ "' + n.toUpperCase() + '" dễ đọc nhầm với mã hoá TC, TV, BG, XL, C, G, HD, BH, CS — chọn mã khác (vd NA).' : 'Mã sale là số 1–99 hoặc 1–3 chữ cái (vd 1, 10, NA).'); return; }
    if (!nm) { bad = bad || 'Mã ' + k + ' chưa có tên sale.'; return; }
    if (map[k] !== undefined) { bad = bad || 'Mã ' + k + ' bị trùng.'; return; }
    map[k] = nm.slice(0, 40);
  });
  if (!bad && !Object.keys(map).length) bad = 'Chưa có mã nào — bấm "Về mặc định" nếu muốn dùng bảng gốc.';
  if (bad) { say(bad, true); return; }
  if (btn) btn.disabled = true; say('Đang lưu...');
  try {
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'setSetting', key: 'vtSaleMap', value: JSON.stringify(map) }) });
    var d = await r.json();
    if (d && d.error) { say(d.error, true); return; }
    _vtSt.saleMap = map; _vtSaleFill(map); var box = document.getElementById('vt-sale-rows'); if (box) box.setAttribute('data-sig', JSON.stringify(map));   // nạp lại form theo bảng đã chuẩn hoá (chữ HOA, số rồi chữ)
    say('✓ Đã lưu ' + Object.keys(map).length + ' mã sale. Extension/app cập nhật ở lần nạp danh sách kế tiếp.');
  } catch (e) { say('Lỗi lưu: ' + String((e && e.message) || e), true); }
  finally { if (btn) btn.disabled = false; }
}

// ---------- ĐỀ XUẤT MỤC CHUNG: ADMIN DUYỆT HÀNG LOẠT (2026-12-10) ----------
// Nhân viên gửi đề xuất (GAS vietTatPropose) → admin thấy khối "📝 Đề xuất mục chung chờ duyệt": ô tích, chọn tất cả, ✅ Duyệt / ❌ Từ chối đã chọn (1 lần gọi vietTatDecideMany).
var _vtProp = { items: [], admin: false, sel: {}, open: {}, at: 0 };
function vtPropLoad(force) {
  if (typeof gsUrl === 'undefined' || !gsUrl) return Promise.resolve();
  if (!force && _vtProp.at && Date.now() - _vtProp.at < 20000) return Promise.resolve();
  _vtProp.at = Date.now();
  var sep = gsUrl.indexOf('?') >= 0 ? '&' : '?';
  return fetch(gsUrl + sep + 'action=vietTatProposals', { redirect: 'follow' }).then(function (r) { return r.json(); }).then(function (d) {
    if (d && d.error) { _vtProp.items = []; _vtProp.admin = false; }
    else { _vtProp.items = (d && Array.isArray(d.items)) ? d.items : []; _vtProp.admin = !!(d && d.admin); }
  }).catch(function () { _vtProp.items = []; _vtProp.admin = false; }).then(function () { vtPropRender(); });
}
function _vtPropPend() { return _vtProp.items.filter(function (p) { return p.status === 'pending'; }); }
function _vtPropBrief(o) { var t = (o && o[0]) ? String(o[0]) : ''; t = t.replace(/\s+/g, ' ').trim(); return (t.length > 140 ? t.slice(0, 140) + '…' : t) + ((o || []).length > 1 ? '  (+' + ((o || []).length - 1) + ' nội dung nữa)' : ''); }
// Bấm "Xem đầy đủ" (hoặc bấm vào dòng rút gọn) → hiện TRỌN mọi nội dung, giữ xuống dòng; trạng thái mở giữ nguyên khi vẽ lại (vd lúc tích ô chọn).
function _vtPropFull(o) {
  var a = o || [];
  return a.map(function (t, i) {
    return (a.length > 1 ? '<div style="font-size:11px;color:var(--muted);margin-top:4px">Nội dung ' + (i + 1) + '/' + a.length + '</div>' : '') +
      '<div style="white-space:pre-wrap;overflow-wrap:anywhere">' + _vtEsc(t) + '</div>';
  }).join('');
}
function vtPropToggle(id) { if (_vtProp.open[id]) delete _vtProp.open[id]; else _vtProp.open[id] = 1; vtPropRender(); }
function _vtMyPropRender() {
  var mb = document.getElementById('vt-myprop-box'), ml = document.getElementById('vt-myprop-list'); if (!mb || !ml) return;
  var mine = _vtProp.admin ? [] : _vtProp.items.slice(0, 20);
  mb.style.display = mine.length ? 'block' : 'none';
  ml.innerHTML = mine.map(function (p) {
    var st = p.status === 'approved' ? '<span style="color:#16a34a">✅ đã duyệt</span>' : p.status === 'rejected' ? '<span style="color:#dc2626">❌ bị từ chối' + (p.note ? ': ' + _vtEsc(p.note) : '') + '</span>' : '<span style="color:#b45309">⏳ chờ duyệt</span>';
    return '<div style="overflow-wrap:anywhere"><b>' + _vtEsc(p.abbr) + '</b> · ' + (p.kind === 'new' ? 'mục mới' : 'sửa mục chung') + ' · ' + st + '</div>';
  }).join('');
}
function vtPropRender() {
  _vtMyPropRender();
  var box = document.getElementById('vt-prop-box'); if (!box) return;
  var pend = _vtPropPend(), hist = !!(document.getElementById('vt-prop-hist') || {}).checked;
  Object.keys(_vtProp.sel).forEach(function (id) { if (!pend.some(function (p) { return p.id === id; })) delete _vtProp.sel[id]; });
  var show = _vtProp.admin && (pend.length || (hist && _vtProp.items.length));
  box.style.display = show ? 'block' : 'none';
  if (!show) return;
  var list = hist ? _vtProp.items : pend;
  var ti = document.getElementById('vt-prop-title'); if (ti) ti.textContent = '📝 Đề xuất mục chung chờ duyệt (' + pend.length + ')';
  var bar = document.getElementById('vt-prop-bar'); if (bar) bar.style.display = pend.length ? 'flex' : 'none';
  var n = Object.keys(_vtProp.sel).length;
  var all = document.getElementById('vt-prop-all'); if (all) all.checked = pend.length > 0 && pend.every(function (p) { return _vtProp.sel[p.id]; });
  var allt = document.getElementById('vt-prop-allt'); if (allt) allt.textContent = 'Chọn tất cả ' + pend.length + ' đề xuất chờ duyệt';
  var nt = document.getElementById('vt-prop-n'); if (nt) nt.textContent = n ? 'Đã chọn ' + n : 'Chưa chọn đề xuất nào';
  ['vt-prop-ok', 'vt-prop-no'].forEach(function (id) { var b = document.getElementById(id); if (b) b.disabled = !n; });
  var host = document.getElementById('vt-prop-list'); if (!host) return;
  host.innerHTML = list.map(function (p) {
    var open = !!_vtProp.open[p.id], pending = p.status === 'pending', kind = p.kind === 'new' ? '➕ Mục chung MỚI' : '✏️ Sửa mục chung';
    var warn = p.targetMissing ? ' <span style="color:#dc2626">· mục gốc không còn (chỉ từ chối được)</span>' : (p.conflict ? ' <span style="color:#b45309">· ⚠ mục gốc đã đổi sau khi đề xuất</span>' : '');
    var st = pending ? '' : ' <span style="color:' + (p.status === 'approved' ? '#16a34a' : '#dc2626') + '">· ' + (p.status === 'approved' ? 'đã duyệt' : 'đã từ chối' + (p.note ? ': ' + _vtEsc(p.note) : '')) + (p.decidedBy ? ' (' + _vtEsc(p.decidedBy) + ')' : '') + '</span>';
    return '<div style="display:flex;gap:8px;align-items:flex-start;padding:8px 10px;background:var(--surface);border:1px solid var(--border);border-radius:8px">' +
      (pending ? '<input type="checkbox" class="vt-prop-cb" style="margin-top:3px;width:16px;height:16px" data-id="' + _vtEsc(p.id) + '"' + (_vtProp.sel[p.id] ? ' checked' : '') + ' onchange="vtPropSel(this.dataset.id,this.checked)">' : '<span style="width:16px"></span>') +
      '<div style="min-width:0;flex:1"><div style="font-size:11.5px;color:var(--muted)">' + kind + ' · <b>' + _vtEsc(p.proposer || '?') + '</b>' + (p.createdAt ? ' · ' + _vtEsc(String(p.createdAt).slice(0, 10)) : '') + warn + st + '</div>' +
      '<div style="font-weight:700;margin:2px 0;overflow-wrap:anywhere">' + _vtEsc(p.abbr) + (p.nhom ? ' <span style="font-weight:400;color:var(--muted)">📁 ' + _vtEsc(String(p.nhom).split('/').join(' › ')) + '</span>' : '') + '</div>' +
      (open
        ? (p.keyword ? '<div style="font-size:11px;color:var(--muted)">Từ khoá: ' + _vtEsc(p.keyword) + '</div>' : '') + _vtPropFull(p.options)
        : '<div class="vt-prop-brief" data-id="' + _vtEsc(p.id) + '" onclick="vtPropToggle(this.dataset.id)" title="Bấm để xem đầy đủ" style="cursor:pointer;overflow-wrap:anywhere">' + _vtEsc(_vtPropBrief(p.options)) + '</div>') +
      (p.kind !== 'new' && p.target ? '<div style="font-size:11px;color:var(--muted);margin-top:' + (open ? '8px;border-top:1px dashed var(--border);padding-top:6px' : '2px') + ';overflow-wrap:anywhere">Hiện tại (' + _vtEsc(p.target.abbr || '') + '):' + (open ? _vtPropFull(p.target.options) : ' ' + _vtEsc(_vtPropBrief(p.target.options))) + '</div>' : '') +
      '<button type="button" class="btn sm vt-prop-more" data-id="' + _vtEsc(p.id) + '" aria-expanded="' + (open ? 'true' : 'false') + '" onclick="vtPropToggle(this.dataset.id)" style="margin-top:6px">' + (open ? '▲ Thu gọn' : '👁 Xem đầy đủ') + '</button>' +
      '</div></div>';
  }).join('');
}
function vtPropSel(id, on) { if (on) _vtProp.sel[id] = 1; else delete _vtProp.sel[id]; vtPropRender(); }
function vtPropAll(on) { _vtPropPend().forEach(function (p) { if (on) _vtProp.sel[p.id] = 1; else delete _vtProp.sel[p.id]; }); vtPropRender(); }
async function vtPropDo(decision) {
  var ids = Object.keys(_vtProp.sel); if (!ids.length) return;
  var note = '', msg = document.getElementById('vt-prop-msg');
  if (decision === 'reject') { note = prompt('Lý do từ chối ' + ids.length + ' đề xuất (người đề xuất sẽ thấy):', ''); if (note === null) return; }
  else if (typeof uiConfirm === 'function' && !(await uiConfirm('Duyệt ' + ids.length + ' đề xuất đã chọn? Cả team dùng được ngay.'))) return;
  var d;
  try {
    var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'vietTatDecideMany', ids: ids, decision: decision, note: note }) });
    d = await r.json();
    if (d && d.error) { if (msg) { msg.style.color = '#dc2626'; msg.textContent = d.error; } return; }
  } catch (e) { if (msg) { msg.style.color = '#dc2626'; msg.textContent = 'Lỗi kết nối, thử lại.'; } return; }
  (d.ids || []).forEach(function (id) { delete _vtProp.sel[id]; });
  var fl = d.failed || [];
  if (msg) { msg.style.color = fl.length ? '#b45309' : '#16a34a'; msg.textContent = '✓ ' + (decision === 'approve' ? 'Đã duyệt ' : 'Đã từ chối ') + (d.done || 0) + ' đề xuất' + (fl.length ? ' · ' + fl.length + ' lỗi: ' + fl.slice(0, 3).map(function (x) { return x.error; }).join(' | ') : ''); }
  if (typeof toast === 'function') toast((decision === 'approve' ? '✓ Đã duyệt ' : '✓ Đã từ chối ') + (d.done || 0) + ' đề xuất');
  await vtPropLoad(true); loadVietTat(true);
}

// ---------- LỌC THEO MÃ VIẾT TẮT + SALE (2026-12-10; giống bảng \ của Pancake AI và app Viết Tắt) ----------
// Ký tự tắt = [số sale][MÃ HOA][chữ thường] vd 1TCchung5; mã dài nhất khớp trước (CS ≠ C). Ký tự tắt không theo quy ước (vd "ch") không có mã/sale.
var _VT_CODES = [['TC', 'Tiếp cận'], ['TV', 'Tư vấn'], ['BG', 'Báo giá'], ['XL', 'Xử lý từ chối'], ['C', 'Chốt'], ['G', 'Giục chuyển khoản'], ['HD', 'Hướng dẫn đo size'], ['BH', 'Bảo hành'], ['CS', 'Chăm sóc sau mua']];
// Mã sale CHỮ (NA…) đứng đầu: thử mã chữ dài nhất khớp trước (bảng admin gán), phần còn lại đọc như cũ. sm tuỳ chọn (mặc định bảng đang dùng).
function _vtParseAbbr(a, sm) {
  var s = String(a || ''), m = /^(\d+)?([A-Z]*)/.exec(s), sale = m[1] ? String(parseInt(m[1], 10)) : '', run = m[2] || '', best = '';
  if (!m[1]) {
    var lk = Object.keys(sm || _vtSt.saleMap || _VT_SALE_DEFAULT).filter(function (k) { return /^[A-Z]{1,3}$/.test(k) && s.indexOf(k) === 0; }).sort(function (x, y) { return y.length - x.length; })[0];
    if (lk) { sale = lk; run = /^[A-Z]*/.exec(s.slice(lk.length))[0]; }
  }
  _VT_CODES.forEach(function (c) { if (run.indexOf(c[0]) === 0 && c[0].length > best.length) best = c[0]; });
  return { sale: sale, code: best };
}
// 2026-12-17 (Duyên: "mục sale để dropdown, sale mới tạo có thư mục tương ứng ngoài 6 sale gốc, có cả test 123 và nhân viên mới"):
// ô Sale = dropdown gồm (1) sale có MÃ SỐ trong bảng admin gán (6 sale gốc: lọc theo số đầu ký tự tắt) + (2) tài khoản nhân viên đang hoạt động CHƯA có mã (gồm tài khoản test, nhân viên mới):
// khoá 'u:<tên>' lọc theo mục do người đó tạo/làm chủ (owner/createdBy) vì họ chưa có số đầu ký tự tắt.
var _VT_NOT_SALE_ROLES = { admin: 1, ceo: 1, tp: 1, manager: 1, viewer: 1 };
function _vtKeyName(v) { return _vtFold(v).replace(/[^a-z0-9]/g, ''); }
// THUẦN. Trả [{key:'u:<tên>', name}] — tài khoản đang hoạt động, không phải quản lý/admin, chưa có tên trong bảng mã sale (so tên/tên đăng nhập/tên phụ, bỏ dấu).
function _vtExtraSales(accs, saleMap) {
  var have = {}; Object.keys(saleMap || {}).forEach(function (k) { have[_vtKeyName(saleMap[k])] = 1; });
  var out = [], seen = {};
  (accs || []).forEach(function (a) {
    if (!a || a.active === false || _VT_NOT_SALE_ROLES[String(a.role || '').toLowerCase()]) return;
    var name = String(a.name || a.username || '').trim(); if (!name) return;
    var keys = [a.name, a.username].concat(Array.isArray(a.names) ? a.names : []).map(_vtKeyName).filter(Boolean);
    if (!keys.length || keys.some(function (k) { return have[k]; })) return;
    var kk = keys[0]; if (seen[kk]) return; seen[kk] = 1;
    out.push({ key: 'u:' + name, name: name, keys: keys });
  });
  return out.sort(function (x, y) { return x.name.localeCompare(y.name, 'vi'); });
}
function _vtSaleMatch(s, pa) {
  var f = _vtSt.fsale; if (!f) return true;
  if (f.indexOf('u:') !== 0) return pa.sale === f;
  var want = _vtKeyName(f.slice(2)); return !!want && (_vtKeyName(s.owner) === want || _vtKeyName(s.createdBy) === want);
}
function vtSaleSel(v) { _vtSt.fsale = String(v || ''); _vtSt.tmax = _VT_STEP; vtRender(); }
function vtChip(kind, v) { if (kind === 'code') _vtSt.fcode = _vtSt.fcode === v ? '' : v; else _vtSt.fsale = _vtSt.fsale === v ? '' : v; _vtSt.tmax = _VT_STEP; vtRender(); }
function vtChipsClear() { _vtSt.fcode = ''; _vtSt.fsale = ''; _vtSt.tmax = _VT_STEP; vtRender(); }
function vtChipsRender() {
  var box = document.getElementById('vt-fchips'); if (!box) return;
  var sm = _vtSt.saleMap || _VT_SALE_DEFAULT, ids = _vtSaleIds(sm);
  var extra = _vtExtraSales(typeof accounts !== 'undefined' ? accounts : [], sm);
  var chip = function (kind, v, label, on, title) { return '<button type="button" class="btn sm" data-chip="' + kind + '" data-v="' + _vtEsc(v) + '" title="' + _vtEsc(title || '') + '" onclick="vtChip(\'' + kind + '\',this.getAttribute(\'data-v\'))" style="padding:2px 9px;font-size:12px;' + (on ? 'background:var(--accent,#1e66f5);color:#fff;border-color:transparent' : '') + '">' + label + '</button>'; };
  box.innerHTML = '<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center;margin-bottom:4px"><b style="font-size:11.5px;color:var(--muted)">Mã</b>' +
    _VT_CODES.map(function (c) { return chip('code', c[0], _vtEsc(c[0]) + ' ' + _vtEsc(c[1]), _vtSt.fcode === c[0], 'Lọc mẫu ' + c[1]); }).join('') + '</div>' +
    '<div style="display:flex;gap:5px;flex-wrap:wrap;align-items:center"><b style="font-size:11.5px;color:var(--muted)">Sale</b>' +
    '<select id="vt-fsale" class="assign-input" onchange="vtSaleSel(this.value)" title="Lọc theo sale" style="font-size:12px;padding:3px 8px;max-width:100%"><option value="">Tất cả sale</option>' +
    ids.map(function (id) { return '<option value="' + _vtEsc(id) + '"' + (_vtSt.fsale === id ? ' selected' : '') + '>' + _vtEsc(id) + ' ' + _vtEsc(sm[id]) + '</option>'; }).join('') +
    (extra.length ? '<optgroup label="Nhân viên chưa có mã">' + extra.map(function (x) { return '<option value="' + _vtEsc(x.key) + '"' + (_vtSt.fsale === x.key ? ' selected' : '') + '>' + _vtEsc(x.name) + '</option>'; }).join('') + '</optgroup>' : '') + '</select>' +
    ((_vtSt.fcode || _vtSt.fsale) ? ' <button type="button" class="btn sm" data-chip="clear" onclick="vtChipsClear()" style="padding:2px 9px;font-size:12px">✕ Bỏ lọc mã/sale</button>' : '') + '</div>';
}
