/* 🔌 NHẬP API KEY POS (Pancake POS) — chỉ ADMIN. File NẠP KHI CẦN (module "poskey", xem docs/crm-kb/15): chỉ tải khi bấm mục "🔌 Kết nối POS (API key)" ở menu trái → Cài đặt team.
 * Backend: gas_v13.js posKeyStatus_/posKeySave_/posKeyDelete_/posKeyTest_ (POST, cần token + role admin). Key KHÔNG bao giờ trả về web — chỉ bản che.
 * Gỡ = xoá file này + thẻ text/lazy trong index.html + act:poskey + stub ở js/29-sidenav.js. Test: tools/test-pos-key-ui.js */
function posKeyEsc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
var POS_KEY_OWNER_WEB_ = 'duyenht';
function posKeyOwnerOk_() { try { return typeof _authAccount !== 'undefined' && !!_authAccount && String(_authAccount.username || '').trim().toLowerCase() === POS_KEY_OWNER_WEB_; } catch (e) { return false; } }
function posKeyTok_() { try { return localStorage.getItem('ome_sess_token') || ''; } catch (e) { return ''; } }
async function posKeyCall_(gs, action, body, fetchFn) {
  if (!gs) return { ok: false, error: 'Chưa kết nối Google Sheets (chưa có link GAS).' };
  try {
    var r = await fetchFn(gs, { method: 'POST', redirect: 'follow', body: JSON.stringify(Object.assign({ action: action, token: posKeyTok_() }, body || {})) });
    var d = await r.json();
    if (d && d.code === 'AUTH') return { ok: false, error: 'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.' };
    if (d && d.code === 'FORBIDDEN') return { ok: false, error: (d.error && /duyenht/.test(String(d.error))) ? 'Mục Kết nối POS chỉ dành cho tài khoản duyenht.' : 'Chỉ admin mới được cài API key POS.' };
    if (d && /unknown action/i.test(String(d.error || ''))) return { ok: false, error: 'Backend GAS chưa lên bản có mục POS — chờ deploy xong (tab Actions) rồi thử lại.' };
    return d || { ok: false, error: 'Không có phản hồi.' };
  } catch (e) { return { ok: false, error: String(e && e.message || e) }; }
}
// Câu mô tả kết quả "Thử kết nối" (thuần, test được).
function posKeyTestText_(r) {
  if (!r || !r.ok) return { ok: false, text: (r && r.error) || 'Không kết nối được.' };
  if (r.needShop) return { ok: true, text: '✓ Key dùng được. Key này thấy ' + r.shops.length + ' shop — bấm chọn shop muốn nối bên dưới rồi Lưu.' };
  var t = '✓ Kết nối được shop "' + r.shop.name + '" (mã ' + r.shop.id + ')';
  if (typeof r.variations === 'number') t += ' — ' + r.variations + ' biến thể sản phẩm';
  return { ok: true, text: t + '. Bấm Lưu để dùng.' };
}
// Gọn kết quả "Xem mẫu đơn POS" thành chữ để sao chép: mỗi kiểu tham số 1 khối (mã HTTP, số đơn, trường), CHỈ kiểu nào có dữ liệu mới kèm mẫu.
function posKeyProbeText_(r) {
  var out = ['Shop: ' + r.shop + ' (' + r.shopId + ') · ' + r.from + ' → ' + r.to];
  var g = r.nguon;
  if (g) {
    out.push('', '## TÓM TẮT NGUỒN ĐƠN (tối đa 100 đơn) ' + (g.error ? '· LỖI ' + g.error : '→ HTTP ' + (g.http || '?') + ' · về ' + (g.n != null ? g.n : '?') + (g.total != null ? '/' + g.total : '')));
    if (g.byNguon) out.push('Số đơn CÓ giá trị từng trường, theo nguồn:', Object.keys(g.byNguon).map(function (k) { return '  ' + k + ': ' + JSON.stringify(g.byNguon[k]); }).join('\n'));
    if (g.rows && g.rows.length) out.push('Đơn mẫu (ưu tiên nguồn không phải Tiktok):', g.rows.map(function (x) { return '  ' + JSON.stringify(x); }).join('\n'));
  }
  (r.tries || []).forEach(function (t) {
    out.push('', '## ' + t.variant + ' → HTTP ' + (t.http || '?') + (t.error ? ' · LỖI ' + t.error : '') + (t.total != null ? ' · tổng ' + t.total : '') + (t.count != null ? ' · về ' + t.count : ''));
    if (t.paths) out.push(Object.keys(t.paths).map(function (k) { return k + ': ' + t.paths[k]; }).join('\n'));
    if (t.sample) out.push('MẪU: ' + JSON.stringify(t.sample));
  });
  return out.join('\n');
}
// ── ĐỒNG BỘ ĐƠN POS → sheet "pos" (B3c, Duyên 14/12/2026): xem trước (dryRun, KHÔNG ghi) rồi mới ghi ──
function posKeyYmdToday_() { var d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); }
// Kiểm tra khoảng ngày trước khi gọi backend (thuần): '' = hợp lệ, ngược lại là câu báo lỗi.
function posKeySyncCheck_(from, to) {
  var re = /^\d{4}-\d{2}-\d{2}$/;
  if (!re.test(String(from || '')) || !re.test(String(to || ''))) return 'Chọn đủ "Từ ngày" và "Đến ngày".';
  var a = Date.parse(from + 'T00:00:00Z'), b = Date.parse(to + 'T00:00:00Z');
  if (!isFinite(a) || !isFinite(b)) return 'Ngày không hợp lệ.';
  if (b < a) return '"Đến ngày" phải sau hoặc bằng "Từ ngày".';
  if ((b - a) / 86400000 > 45) return 'Chọn tối đa 45 ngày mỗi lần (chia nhỏ ra cho nhẹ).';
  return '';
}
// Gọn kết quả posOrdersSync thành vài dòng dễ đọc (thuần, test được). Số liệu lấy NGUYÊN từ backend, không tự tính.
function posKeySyncText_(r) {
  if (!r || !r.ok) return (r && r.error) || 'Không đồng bộ được.';
  var n = function (x) { return Array.isArray(x) ? x.length : (Number(x) || 0); }, pl = r.plan || {}, w = r.written;
  var out = [(r.dryRun ? '🧪 XEM TRƯỚC — CHƯA ghi gì vào sheet' : '✅ ĐÃ GHI vào sheet "pos"') + (r.shop ? ' · shop ' + r.shop : '') + (r.mode ? ' · chế độ ' + r.mode : '')];
  out.push('Đọc từ POS: ' + (r.fetched || 0) + (r.total != null ? '/' + r.total : '') + ' đơn' + (r.pages != null ? ' (' + r.pages + ' trang)' : ''));
  out.push('Kế hoạch: thêm mới ' + n(pl.append) + ' · cập nhật ' + n(pl.update) + ' · không đổi ' + n(pl.unchanged) + ' · hủy ' + n(pl.cancelled));
  var skip = []; if (r.beforeFrom) skip.push('trước ngày bắt đầu POS: ' + r.beforeFrom); if (n(pl.skippedDeleted)) skip.push('đơn xoá chưa có: ' + n(pl.skippedDeleted)); if (n(pl.noId)) skip.push('thiếu mã đơn: ' + n(pl.noId));
  if (skip.length) out.push('Bỏ qua: ' + skip.join(' · '));
  var warn = []; if (n(pl.dupOrders)) warn.push('trùng đơn trong API: ' + n(pl.dupOrders)); if (n(pl.dupSheetIds)) warn.push('trùng mã trong sheet: ' + n(pl.dupSheetIds));
  if (warn.length) out.push('⚠ ' + warn.join(' · '));
  if (w) out.push('Đã ghi: thêm ' + (w.appended || 0) + ' · cập nhật ' + (w.updated || 0) + (w.deferred ? ' · hoãn ' + w.deferred + ' (bấm Ghi lần nữa để làm nốt)' : ''));
  if (r.partial) out.push('⚠ CHƯA HẾT: POS còn trang tiếp (trang ' + r.nextPage + ') — bấm "⏭ Chạy tiếp".');
  else if (r.dryRun) out.push('Số liệu hợp lý? Bấm "✅ Ghi vào sheet pos" (chưa ảnh hưởng báo cáo cho tới khi bật POS_SOURCE=1).');
  return out.join('\n');
}
// Một bước của luồng đồng bộ (thuần + gọi backend qua fetchFn, test được). state = ov._sync trước đó. CHỐT AN TOÀN: chỉ GHI khi đã XEM TRƯỚC đúng khoảng ngày; ghi xong phải xem trước lại.
async function posKeySyncStep_(state, act, inputs, gs, fetchFn, confirmFn, busyFn) {
  var sy = state || {}, cont = act === 'synctiep', wr = act === 'syncgo';
  var from = cont ? sy.from : String((inputs && inputs.from) || '').trim(), to = cont ? sy.to : String((inputs && inputs.to) || '').trim();
  var bad = posKeySyncCheck_(from, to); if (bad) return { state: sy, say: { text: bad, ok: false } };
  if (wr && !(sy.dry && sy.dry.from === from && sy.dry.to === to)) return { state: sy, say: { text: 'Bấm "Xem trước" đúng khoảng ngày này trước khi ghi.', ok: false } };
  var dryRun = cont ? !!sy.lastDry : !wr;
  if (!dryRun && confirmFn && !confirmFn(from, to)) return { state: sy, cancelled: true };
  if (busyFn) busyFn(dryRun);
  var sr = await posKeyCall_(gs, 'posOrdersSync', { dryRun: dryRun, from: from, to: to, page: cont ? sy.nextPage : undefined }, fetchFn);
  if (!sr || !sr.ok) return { state: sy, say: { text: (sr && sr.error) || 'Không đồng bộ được.', ok: false } };
  var ns = { from: from, to: to, lastDry: dryRun, nextPage: sr.partial ? sr.nextPage : null, dry: dryRun ? { from: from, to: to } : null };
  return { state: ns, say: { text: posKeySyncText_(sr), ok: true }, json: JSON.stringify(sr, null, 2), enableGo: !!ns.dry, showNext: !!sr.partial };
}
// ===== B3c: TỰ ĐỒNG BỘ (trigger 10 phút) — trạng thái + bật/tắt. Backend: posSyncStatus / posSyncTrigger (admin). =====
function posKeyVn_(iso) { var ms = Date.parse(iso); if (!isFinite(ms)) return ''; var d = new Date(ms + 7 * 3600000).toISOString(); return d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) + ' ' + d.slice(11, 16); }
// Trạng thái tự đồng bộ → các dòng chữ (thuần, test được). ss = kết quả action posSyncStatus.
function posKeyAutoText_(ss) {
  if (!ss || !ss.ok) return [(ss && ss.error) || 'Không tải được trạng thái tự đồng bộ.'];
  var out = [];
  out.push(!ss.triggerKnown ? '? Không đọc được trạng thái tự đồng bộ từ máy chủ.' : ss.trigger ? '● Đang TỰ đồng bộ mỗi ' + (ss.everyMinutes || 10) + ' phút.' : '○ Chưa bật tự đồng bộ (mặc định tắt).');
  out.push(ss.last ? 'Đã đồng bộ tới ' + ss.lastVN + ' (giờ VN).' : 'Chưa đồng bộ lần nào — lần chạy đầu sẽ đọc từ ' + String(ss.from || '').split('-').reverse().join('/') + '.');
  var t = ss.tick;
  if (t) out.push('Lần chạy gần nhất ' + posKeyVn_(t.t) + ': ' + (t.ok ? 'xong — ghi mới ' + (t.appended || 0) + ', cập nhật ' + (t.updated || 0) + (t.partial ? ' (còn dở, lần sau chạy tiếp)' : '') + '.' : t.busy ? 'bận (đang có thao tác ghi khác), lần sau thử lại.' : 'LỖI — ' + (t.error || 'không rõ') + '.'));
  out.push('Sheet "pos": ' + (ss.rows || 0) + ' dòng. ' + (ss.sourceOn ? 'Báo cáo ĐANG đọc đơn từ sheet pos (POS_SOURCE=1).' : 'Báo cáo CHƯA dùng sheet pos (POS_SOURCE chưa bật).'));
  return out;
}
function posKeyAutoHtml_(ss) {
  var txt = posKeyAutoText_(ss).map(function (l) { return posKeyEsc_(l); }).join('<br>');
  var btn = '';
  if (ss && ss.ok) btn = ss.triggerKnown && ss.trigger ? '<button type="button" class="btn" data-poskey="autooff">⏹ Tắt tự đồng bộ</button>' : '<button type="button" class="btn btn-primary" data-poskey="autoon">⏱ Bật tự đồng bộ (mỗi ' + (ss.everyMinutes || 10) + ' phút)</button>';
  var src = '';
  if (ss && ss.ok) src = ss.sourceOn ? '<button type=\"button\" class=\"btn\" data-poskey=\"srcoff\">⏪ Báo cáo về nguồn cũ (tắt đọc sheet pos)</button>' : (ss.rows > 0 ? '<button type=\"button\" class=\"btn btn-primary\" data-poskey=\"srcon\">📊 Cho Báo cáo B đọc đơn từ sheet pos</button>' : '');
  return '<div style=\"font-size:12px;line-height:1.5;color:var(--muted)\">' + txt + '</div>' + (btn ? '<div style=\"margin-top:6px\">' + btn + '</div>' : '') + (src ? '<div style=\"margin-top:6px\">' + src + '</div>' : '');
}
// Bật/tắt nguồn đơn của báo cáo (sheet pos ↔ "dữ liệu đơn"). Bật phải được xác nhận; máy chủ từ chối khi sheet pos rỗng.
async function posKeySourceStep_(act, gs, fetchFn, confirmFn) {
  var on = act === 'srcon';
  if (on && confirmFn && !confirmFn()) return { cancelled: true };
  var r = await posKeyCall_(gs, 'posSourceSet', { on: on }, fetchFn);
  if (!r || !r.ok) return { ss: null, say: { text: (r && r.error) || 'Không đổi được nguồn đơn của báo cáo.', ok: false } };
  return { ss: r, say: { text: on ? '✓ Báo cáo đang đọc đơn từ sheet pos (từ ' + String(r.from || '').split('-').reverse().join('/') + '). Tải lại Báo cáo B để xem.' : '✓ Báo cáo đã về nguồn cũ ("dữ liệu đơn").', ok: true } };
}
// Bật/tắt trigger. Bật phải được xác nhận; thiếu quyền trên máy chủ → báo lỗi (có hướng dẫn chạy posSyncCaiTrigger trong Editor).
async function posKeyAutoStep_(act, gs, fetchFn, confirmFn) {
  var on = act === 'autoon';
  if (on && confirmFn && !confirmFn()) return { cancelled: true };
  var r = await posKeyCall_(gs, 'posSyncTrigger', { on: on }, fetchFn);
  if (!r || !r.ok) return { ss: null, say: { text: (r && r.error) || 'Không bật/tắt được tự đồng bộ.', ok: false } };
  if (on && !r.trigger) return { ss: r, say: { text: 'Chưa bật được tự đồng bộ — thử lại hoặc chạy hàm posSyncCaiTrigger trong Apps Script Editor.', ok: false } };
  return { ss: r, say: { text: on ? '✓ Đã bật tự đồng bộ mỗi ' + (r.everyMinutes || 10) + ' phút.' : '✓ Đã tắt tự đồng bộ.', ok: true } };
}
function posKeyShopsHtml_(shops, chosen) {
  return (shops || []).map(function (s) {
    var on = String(s.id) === String(chosen);
    return '<button type="button" data-poskey="shop" data-id="' + posKeyEsc_(s.id) + '" style="margin:2px 4px 2px 0;padding:4px 10px;border-radius:14px;border:1px solid ' + (on ? '#047857' : 'var(--border)') + ';background:' + (on ? '#ecfdf5' : 'var(--surface)') + ';color:var(--text);cursor:pointer;font-size:12px">' + posKeyEsc_(s.name || s.id) + ' · ' + posKeyEsc_(s.id) + '</button>';
  }).join('');
}
function posKeyHtml_(st) {
  var sub = st && st.configured ? '<span style="color:#047857">● Đã cài key: <code>' + posKeyEsc_(st.masked) + '</code>' + (st.shopId ? ' · shop ' + posKeyEsc_(st.shopId) : '') + '</span>' : '<span style="color:var(--muted)">○ Chưa cài key</span>';
  var inp = 'width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--text);font-size:13px';
  return '<div style="font-size:12px;margin-bottom:8px">' + sub + '</div>'
    + '<div style="font-size:12px;color:var(--muted);margin-bottom:10px;line-height:1.5">Lấy key trên POS: <b>Cấu hình → Nâng cao → Kết nối bên thứ 3 → Webhook/API → API KEY</b>. Key chỉ lưu trên máy chủ (Apps Script), không hiện lại sau khi lưu.</div>'
    + '<label style="font-size:12px;font-weight:600">API key POS</label><input id="poskey-in" type="password" autocomplete="off" spellcheck="false" placeholder="' + (st && st.configured ? 'Để trống = giữ key đang lưu (chỉ Thử)' : 'Dán API key vào đây') + '" style="' + inp + ';margin:4px 0 10px">'
    + '<label style="font-size:12px;font-weight:600">Mã shop <span style="font-weight:400;color:var(--muted)">(chỉ cần khi key thấy nhiều shop)</span></label><input id="poskey-shop" type="text" autocomplete="off" value="' + posKeyEsc_((st && st.shopId) || '') + '" placeholder="vd: 12345" style="' + inp + ';margin:4px 0 8px">'
    + '<div id="poskey-shops" style="margin-bottom:8px"></div>'
    + '<div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" class="btn" data-poskey="test">🔎 Thử kết nối</button><button type="button" class="btn btn-primary" data-poskey="save">💾 Lưu</button>' + (st && st.configured ? '<button type="button" class="btn" data-poskey="del" style="color:#b91c1c">🗑 Xoá key</button>' : '') + '</div>'
    + (st && st.configured ? '<div style="margin-top:10px"><button type="button" class="btn" data-poskey="probe" title="Chỉ đọc: lấy vài đơn POS từ đầu tháng 12 để xem cấu trúc dữ liệu (SĐT/tên khách đã che)">🧪 Xem mẫu đơn POS</button></div>' : '')
    + (st && st.configured ? '<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--border)"><div style="font-size:12px;font-weight:600;margin-bottom:6px">🔄 Đồng bộ đơn POS → sheet "pos"</div>'
      + '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap"><input id="poskey-from" type="date" value="2026-12-01" style="' + inp + ';width:auto"><span>→</span><input id="poskey-to" type="date" value="' + posKeyYmdToday_() + '" style="' + inp + ';width:auto"></div>'
      + '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px"><button type="button" class="btn" data-poskey="syncdry" title="Chỉ đọc từ POS và so với sheet, KHÔNG ghi gì">🧪 Xem trước (không ghi)</button><button type="button" class="btn btn-primary" data-poskey="syncgo" disabled title="Mở sau khi Xem trước đúng khoảng ngày này">✅ Ghi vào sheet pos</button><button type="button" class="btn" data-poskey="synctiep" style="display:none">⏭ Chạy tiếp</button></div>'
      + '<div style="font-size:11px;color:var(--muted);margin-top:6px;line-height:1.4">Xem trước KHÔNG ghi gì. Ghi chỉ chạy sau khi đã Xem trước đúng khoảng ngày. Sheet "pos" chưa ảnh hưởng báo cáo cho tới khi bật POS_SOURCE=1.</div>'
      + '<div style="margin-top:10px;padding-top:8px;border-top:1px dashed var(--border)"><div style="font-size:12px;font-weight:600;margin-bottom:4px">⏱ Tự đồng bộ</div><div id="poskey-autobody" style="font-size:12px;color:var(--muted)">Đang tải trạng thái…</div></div></div>' : '')
    + '<div id="poskey-msg" style="font-size:12px;margin-top:10px;min-height:18px;white-space:pre-line;line-height:1.5"></div><pre id="poskey-out" style="display:none;font-size:11px;max-height:240px;overflow:auto;background:var(--bg,#f6f6f6);padding:8px;border-radius:8px;white-space:pre-wrap;word-break:break-all;user-select:all"></pre>';
}
async function posKeyOpen_() {
  var old = document.getElementById('poskey-ov'); if (old) old.remove();
  var isAdmin = typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin';
  if (!isAdmin) { if (typeof toast === 'function') toast('Chỉ admin mới được cài API key POS.'); return; }
  // CHỈ tài khoản duyenht (Duyên 15/12/2026). Chốt thật ở máy chủ (_posKeyAdmin_); đây là lớp thứ hai để hộp thoại không mở nhầm.
  if (!posKeyOwnerOk_()) { if (typeof toast === 'function') toast('Mục Kết nối POS chỉ dành cho tài khoản duyenht.'); return; }
  var ov = document.createElement('div'); ov.id = 'poskey-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px';
  ov.innerHTML = '<div style="background:var(--surface);color:var(--text);border-radius:12px;max-width:460px;width:100%;max-height:calc(var(--vh,1vh)*88);overflow:auto;padding:14px 16px;box-shadow:0 10px 40px rgba(0,0,0,.3)"><div style="display:flex;align-items:center;margin-bottom:8px"><b style="font-size:15px">🔌 Kết nối POS (Pancake)</b><span style="flex:1"></span><button type="button" data-poskey="close" style="border:0;background:none;font-size:22px;cursor:pointer;color:var(--muted)" aria-label="Đóng">×</button></div><div id="poskey-body">Đang tải…</div></div>';
  document.body.appendChild(ov);
  var gs = typeof gsUrl !== 'undefined' ? gsUrl : '', body = ov.querySelector('#poskey-body');
  async function load(keepMsg) {
    var r = await posKeyCall_(gs, 'posKeyStatus', {}, fetch);
    body.innerHTML = (r && r.ok) ? posKeyHtml_(r) : '<div style="color:#b91c1c">' + posKeyEsc_((r && r.error) || 'Không tải được trạng thái.') + '</div>';
    if (r && r.ok && r.configured) loadAuto();
  }
  async function loadAuto() { var box = ov.querySelector('#poskey-autobody'); if (!box) return; var ar = await posKeyCall_(gs, 'posSyncStatus', {}, fetch); var b2 = ov.querySelector('#poskey-autobody'); if (b2) b2.innerHTML = posKeyAutoHtml_(ar); }
  ov.addEventListener('click', async function (e) {
    if (e.target === ov) { ov.remove(); return; }
    var b = e.target.closest && e.target.closest('[data-poskey]'); if (!b) return;
    var act = b.getAttribute('data-poskey'), msg = ov.querySelector('#poskey-msg');
    var say = function (t, ok) { var m = ov.querySelector('#poskey-msg'); if (m) { m.style.color = ok ? '#047857' : '#b91c1c'; m.textContent = t; } };
    if (act === 'close') { ov.remove(); return; }
    var shopIn = ov.querySelector('#poskey-shop'), keyIn = ov.querySelector('#poskey-in');
    if (act === 'shop') { shopIn.value = b.getAttribute('data-id'); ov.querySelector('#poskey-shops').innerHTML = posKeyShopsHtml_(ov._shops, shopIn.value); return; }
    if (act === 'probe') {
      b.disabled = true; say('Đang lấy mẫu đơn từ POS…', true);
      var pr = await posKeyCall_(gs, 'posOrdersProbe', {}, fetch); b.disabled = false;
      var out = ov.querySelector('#poskey-out');
      if (pr && pr.ok) { say('✓ Đã lấy mẫu (SĐT/tên khách đã che). Bấm vào khung rồi Ctrl+C để sao chép gửi Claude.', true); out.style.display = ''; out.textContent = posKeyProbeText_(pr); }
      else say((pr && pr.error) || 'Không lấy được mẫu đơn.', false);
      return;
    }
    if (act === 'syncdry' || act === 'syncgo' || act === 'synctiep') {
      var sres = await posKeySyncStep_(ov._sync, act, { from: (ov.querySelector('#poskey-from') || {}).value, to: (ov.querySelector('#poskey-to') || {}).value }, gs, fetch,
        function (f, t) { return confirm('Ghi đơn POS từ ' + f + ' đến ' + t + ' vào sheet "pos"?\n(Chưa ảnh hưởng báo cáo cho tới khi bật POS_SOURCE=1.)'); },
        function (dry) { b.disabled = true; say(dry ? 'Đang đọc đơn từ POS (xem trước, chưa ghi)… có thể mất vài chục giây.' : 'Đang ghi đơn vào sheet pos…', true); });
      b.disabled = false; ov._sync = sres.state;
      if (sres.cancelled) { say('', true); return; }
      say(sres.say.text, sres.say.ok);
      if (sres.json) { var so = ov.querySelector('#poskey-out'); so.style.display = ''; so.textContent = sres.json; var goB = ov.querySelector('[data-poskey="syncgo"]'), nxB = ov.querySelector('[data-poskey="synctiep"]'); if (goB) goB.disabled = !sres.enableGo; if (nxB) nxB.style.display = sres.showNext ? '' : 'none'; }
      return;
    }
    if (act === 'srcon' || act === 'srcoff') {
      b.disabled = true; say('Đang xử lý…', true);
      var sr = await posKeySourceStep_(act, gs, fetch, function () { return confirm('Cho Báo cáo B (và các báo cáo đọc đơn) lấy đơn từ ngày 01/12 trở đi trực tiếp từ sheet "pos" do POS API ghi?\n\nĐơn trước 01/12 vẫn lấy từ "dữ liệu đơn". Tra khách theo SĐT/Supabase chưa theo sheet pos (việc kế tiếp). Tắt lại bất cứ lúc nào bằng nút ⏪.'); });
      b.disabled = false;
      if (sr.cancelled) { say('', true); return; }
      say(sr.say.text, sr.say.ok);
      var sb = ov.querySelector('#poskey-autobody'); if (sb && sr.ss) sb.innerHTML = posKeyAutoHtml_(sr.ss);
      return;
    }
    if (act === 'autoon' || act === 'autooff') {
      b.disabled = true; say('Đang xử lý…', true);
      var ar = await posKeyAutoStep_(act, gs, fetch, function () { return confirm('Bật tự đồng bộ đơn POS mỗi 10 phút?\n\nLần chạy đầu sẽ đọc đơn POS từ ngày bắt đầu (01/12) tới hiện tại và ghi vào sheet "pos" — nên bấm "Xem trước" ở trên trước.\n(Sheet pos chưa ảnh hưởng báo cáo cho tới khi bật POS_SOURCE=1.)'); });
      b.disabled = false;
      if (ar.cancelled) { say('', true); return; }
      say(ar.say.text, ar.say.ok);
      var ab = ov.querySelector('#poskey-autobody'); if (ab && ar.ss) ab.innerHTML = posKeyAutoHtml_(ar.ss);
      return;
    }
    var key = (keyIn.value || '').trim(), shop = (shopIn.value || '').trim();
    if (act === 'save' && !key) { say('Dán API key trước khi bấm Lưu.', false); return; }
    if (act === 'del' && !confirm('Xoá API key POS? Các màn đang dùng danh mục POS sẽ quay về dữ liệu cũ.')) return;
    b.disabled = true; say('Đang xử lý…', true);
    var r = await posKeyCall_(gs, act === 'test' ? 'posKeyTest' : act === 'save' ? 'posKeySave' : 'posKeyDelete', { key: key, shopId: shop }, fetch);
    b.disabled = false;
    if (act === 'test') {
      var t = posKeyTestText_(r); say(t.text, t.ok);
      if (r && r.shops) { ov._shops = r.shops; ov.querySelector('#poskey-shops').innerHTML = r.needShop ? posKeyShopsHtml_(r.shops, shop) : ''; }
      return;
    }
    if (r && r.ok) { await load(); say(act === 'save' ? '✓ Đã lưu. Bấm "Thử kết nối" để kiểm tra lại.' : '✓ Đã xoá key.', true); }
    else say((r && r.error) || 'Không thực hiện được.', false);
  });
  load();
}
if (typeof module !== 'undefined') module.exports = { posKeyOwnerOk_, posKeySourceStep_, posKeyAutoText_, posKeyAutoHtml_, posKeyAutoStep_, posKeyVn_, posKeySyncStep_, posKeySyncText_, posKeySyncCheck_, posKeyYmdToday_, posKeyProbeText_, posKeyEsc_, posKeyCall_, posKeyTestText_, posKeyShopsHtml_, posKeyHtml_ };
