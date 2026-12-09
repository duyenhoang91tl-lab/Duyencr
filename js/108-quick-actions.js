// PHÍM TẮT NHANH Ở THANH TRÊN CÙNG (Duyên yêu cầu 2026-12-09): 2 nút "B" (Báo cáo B — Pos) và "Up" (Up dữ liệu) để vào thẳng 2 tác vụ từ màn hình chính.
// + Phím tắt trên màn hình điện thoại: nhấn giữ biểu tượng app → "B" / "Up" (manifest.webmanifest → shortcuts, mở ./#act=B hoặc ./#act=up).
// Không đổi logic tab: chỉ BẤM đúng tab menu như người dùng bấm (data-bar-id), nên quyền xem tab (_tabAllowedForUser) và mọi hàm vẽ vẫn chạy như cũ. Test: tools/test-quick-actions.js
// Gỡ = xoá thẻ script js/108 trong index.html + 2 mục "shortcuts" trong manifest.webmanifest.
var QA_ACTS = {
  B:  { id: 'salesreport', label: 'B',  title: 'Báo cáo B — Pos', pre: function () { if (typeof _srApplySub_ === 'function' && typeof _srState !== 'undefined') _srApplySub_('B'); } },   // chọn B TRƯỚC khi mở tab → chỉ tải 1 lần
  up: { id: 'uploaddata',  label: 'Up', title: 'Up dữ liệu' }
};
function qaOpen_(key) {
  var a = QA_ACTS[key]; if (!a) return false;
  if (typeof currentUser === 'undefined' || !currentUser) return false;   // chưa đăng nhập
  if (typeof _tabAllowedForUser === 'function' && !_tabAllowedForUser(a.id)) { alert('Tài khoản của bạn chưa được mở "' + a.title + '". Nhờ admin cấp quyền tab này.'); return false; }
  var el = document.querySelector('#data-view .tabs .tab[data-bar-id="' + a.id + '"]') || document.querySelector('[data-bar-id="' + a.id + '"]');
  if (!el) { alert('Không thấy tab "' + a.title + '" trên menu (có thể đang bị ẩn).'); return false; }
  if (a.pre) { try { a.pre(); } catch (e) {} }
  el.click();
  return true;
}
function qaMount_() {
  var r = document.querySelector('header .hdr-r'); if (!r || document.getElementById('qa-bar')) return;
  var st = document.createElement('style');
  st.textContent = '#qa-bar{display:none;align-items:center;gap:6px;flex:none}#qa-bar.on{display:flex}#qa-bar button{border:1px solid #2b7a4b;background:#fff;color:#14532d;font-weight:700;font-size:13px;line-height:1;font-family:inherit;border-radius:8px;padding:7px 14px;cursor:pointer;white-space:nowrap}#qa-bar button:active{transform:scale(.96)}';
  document.head.appendChild(st);
  var b = document.createElement('span'); b.id = 'qa-bar';
  b.innerHTML = Object.keys(QA_ACTS).map(function (k) { return '<button type="button" data-qa="' + k + '" title="' + QA_ACTS[k].title + '">' + QA_ACTS[k].label + '</button>'; }).join('');
  b.addEventListener('click', function (e) { var t = e.target.closest ? e.target.closest('button[data-qa]') : null; if (t) qaOpen_(t.getAttribute('data-qa')); });
  r.insertBefore(b, r.firstChild);
}
// Chỉ hiện nút sau khi đăng nhập (màn dữ liệu đã hiện) và tài khoản được mở tab đó.
function qaSync_() {
  var b = document.getElementById('qa-bar'); if (!b) return;
  var dv = document.getElementById('data-view'), shown = !!dv && dv.style.display !== 'none' && typeof currentUser !== 'undefined' && !!currentUser, any = false;
  Object.keys(QA_ACTS).forEach(function (k) {
    var btn = b.querySelector('button[data-qa="' + k + '"]'); if (!btn) return;
    var ok = shown && (typeof _tabAllowedForUser !== 'function' || _tabAllowedForUser(QA_ACTS[k].id)); btn.style.display = ok ? '' : 'none'; if (ok) any = true;
  });
  b.classList.toggle('on', any);
}
// Mở từ phím tắt màn hình chính: #act=B / #act=up. Đợi đăng nhập + dữ liệu hiện + khôi phục vị trí cũ (js/40, ~0,7s) xong rồi mới mở, tối đa 60 s, chỉ 1 lần.
var _qaWant = (function () { var m = /(?:^|[#&])act=(B|up)(?:&|$)/.exec(String(location.hash || '')); return m ? m[1] : ''; })();
(function () {
  qaMount_();
  var dataAt = 0, tries = 0, timer = null;
  function tick() {
    tries++; qaMount_(); qaSync_();
    var dv = document.getElementById('data-view'), shown = !!dv && dv.style.display !== 'none' && typeof currentUser !== 'undefined' && !!currentUser;
    if (_qaWant && shown) {
      if (!dataAt) dataAt = Date.now();
      if (Date.now() - dataAt > 1500) { var k = _qaWant; _qaWant = ''; qaOpen_(k); }
    }
    if (tries === 240) { clearInterval(timer); timer = setInterval(tick, 1000); }   // 60 s đầu quét 4 lần/giây (chờ đăng nhập/khôi phục); sau đó 1 lần/giây để nút vẫn hiện khi đăng nhập muộn
  }
  timer = setInterval(tick, 250);
})();
