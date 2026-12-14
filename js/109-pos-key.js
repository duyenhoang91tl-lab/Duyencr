/* 🔌 NHẬP API KEY POS (Pancake POS) — chỉ ADMIN. File NẠP KHI CẦN (module "poskey", xem docs/crm-kb/15): chỉ tải khi bấm nút "🔌 Kết nối POS" trong ⚙️ Tác vụ dữ liệu.
 * Backend: gas_v13.js posKeyStatus_/posKeySave_/posKeyDelete_/posKeyTest_ (POST, cần token + role admin). Key KHÔNG bao giờ trả về web — chỉ bản che.
 * Gỡ = xoá file này + thẻ text/lazy + nút #poskeybtn trong index.html + 1 dòng trong openSettingsModal (js/01). Test: tools/test-pos-key-ui.js */
function posKeyEsc_(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
function posKeyTok_() { try { return localStorage.getItem('ome_sess_token') || ''; } catch (e) { return ''; } }
async function posKeyCall_(gs, action, body, fetchFn) {
  if (!gs) return { ok: false, error: 'Chưa kết nối Google Sheets (chưa có link GAS).' };
  try {
    var r = await fetchFn(gs, { method: 'POST', redirect: 'follow', body: JSON.stringify(Object.assign({ action: action, token: posKeyTok_() }, body || {})) });
    var d = await r.json();
    if (d && d.code === 'AUTH') return { ok: false, error: 'Phiên đăng nhập hết hạn — đăng nhập lại rồi thử lại.' };
    if (d && d.code === 'FORBIDDEN') return { ok: false, error: 'Chỉ admin mới được cài API key POS.' };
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
  (r.tries || []).forEach(function (t) {
    out.push('', '## ' + t.variant + ' → HTTP ' + (t.http || '?') + (t.error ? ' · LỖI ' + t.error : '') + (t.total != null ? ' · tổng ' + t.total : '') + (t.count != null ? ' · về ' + t.count : ''));
    if (t.paths) out.push(Object.keys(t.paths).map(function (k) { return k + ': ' + t.paths[k]; }).join('\n'));
    if (t.sample) out.push('MẪU: ' + JSON.stringify(t.sample));
  });
  return out.join('\n');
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
    + '<div id="poskey-msg" style="font-size:12px;margin-top:10px;min-height:18px"></div><pre id="poskey-out" style="display:none;font-size:11px;max-height:240px;overflow:auto;background:var(--bg,#f6f6f6);padding:8px;border-radius:8px;white-space:pre-wrap;word-break:break-all;user-select:all"></pre>';
}
async function posKeyOpen_() {
  var old = document.getElementById('poskey-ov'); if (old) old.remove();
  var isAdmin = typeof currentUser !== 'undefined' && currentUser && currentUser.role === 'admin';
  if (!isAdmin) { if (typeof toast === 'function') toast('Chỉ admin mới được cài API key POS.'); return; }
  var ov = document.createElement('div'); ov.id = 'poskey-ov';
  ov.style.cssText = 'position:fixed;inset:0;z-index:100000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:12px';
  ov.innerHTML = '<div style="background:var(--surface);color:var(--text);border-radius:12px;max-width:460px;width:100%;max-height:calc(var(--vh,1vh)*88);overflow:auto;padding:14px 16px;box-shadow:0 10px 40px rgba(0,0,0,.3)"><div style="display:flex;align-items:center;margin-bottom:8px"><b style="font-size:15px">🔌 Kết nối POS (Pancake)</b><span style="flex:1"></span><button type="button" data-poskey="close" style="border:0;background:none;font-size:22px;cursor:pointer;color:var(--muted)" aria-label="Đóng">×</button></div><div id="poskey-body">Đang tải…</div></div>';
  document.body.appendChild(ov);
  var gs = typeof gsUrl !== 'undefined' ? gsUrl : '', body = ov.querySelector('#poskey-body');
  async function load(keepMsg) {
    var r = await posKeyCall_(gs, 'posKeyStatus', {}, fetch);
    body.innerHTML = (r && r.ok) ? posKeyHtml_(r) : '<div style="color:#b91c1c">' + posKeyEsc_((r && r.error) || 'Không tải được trạng thái.') + '</div>';
  }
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
if (typeof module !== 'undefined') module.exports = { posKeyProbeText_, posKeyEsc_, posKeyCall_, posKeyTestText_, posKeyShopsHtml_, posKeyHtml_ };
