// Tạo đơn — ô CHỌN CÓ TÌM KIẾM cho khối "🏷 Thông tin đơn": Nguồn đơn, Sale, NV chăm sóc, Marketer, Thẻ.
// Bấm vào ô → xổ danh sách có sẵn (dropdown); gõ để lọc (không cần dấu); gõ "@" để gọi tên (ô Thẻ nhiều tên cách nhau dấu phẩy).
// Vẫn cho gõ tự do (danh sách có thể thiếu). Nguồn dữ liệu: tài khoản CRM (accounts) + GAS `salesReportOptions` (nguồn đơn / sale / marketer thật trong dữ liệu).
// Hàm lọc/ghép là hàm thuần (_copList, _copApply) để test bằng Node; phần DOM chỉ là lớp mỏng bên dưới. Dữ liệu lưu vẫn là chữ thường (tên, không kèm "@").
var _COP_CFG = { carrier: { multi: false }, source: { multi: false }, saleName: { multi: false }, packerName: { multi: false }, careName: { multi: false }, marketer: { multi: false }, tags: { multi: true } };
// Đơn vị vận chuyển: CRM chưa có danh sách riêng → gợi ý các đơn vị phổ biến (vẫn gõ tự do được). Muốn thêm/bớt chỉ sửa mảng này.
var _COP_CARRIERS = ['Viettel Post', 'GHN', 'GHTK', 'J&T Express', 'EMS', 'VNPost', 'Ninja Van', 'Grab / Ahamove (nội thành)', 'Tự giao', 'Khách tự lấy'];
var _copCache = { loaded: false, loading: false, sale: [], nguon: [], marketer: [] };
function _copNorm(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase(); }
function _copUniq(arr){ var seen = {}, out = []; (arr || []).forEach(function(n){ n = String(n == null ? '' : n).trim(); var k = _copNorm(n); if (n && !seen[k]){ seen[k] = 1; out.push(n); } }); return out; }
function _copAcc(csFirst){
  var a = (typeof accounts !== 'undefined' && accounts) ? accounts : [], act = a.filter(function(x){ return x && x.active !== false && String(x.name || x.username || '').trim(); });
  if (csFirst) act = act.filter(function(x){ return x.role === 'cs'; }).concat(act.filter(function(x){ return x.role !== 'cs'; }));   // NV chăm sóc: tài khoản CS lên đầu
  return act.map(function(x){ return String(x.name || x.username).trim(); });
}
function _copState(){ try { return (typeof _srState !== 'undefined' && _srState) ? _srState : {}; } catch (e) { return {}; } }
function _copOptions(key){
  var st = _copState(), c = _copCache;
  if (key === 'carrier') return _copUniq(_COP_CARRIERS);
  if (key === 'source') return _copUniq([].concat(c.nguon, st.nguonOptions || []));
  if (key === 'marketer') return _copUniq([].concat(c.marketer, st.marketerOptions || []));
  if (key === 'careName') return _copUniq(_copAcc(true).concat(c.sale, st.saleOptions || []));
  return _copUniq(_copAcc(false).concat(c.sale, st.saleOptions || []));   // saleName + tags (thẻ của đơn là tên sale/nhân viên)
}
// Đoạn đang gõ: ô 1 giá trị = cả ô; ô Thẻ = phần sau dấu phẩy cuối. Bỏ "@" đầu đoạn.
function _copQuery(key, text){
  text = String(text == null ? '' : text);
  var seg = (_COP_CFG[key] && _COP_CFG[key].multi) ? text.slice(text.lastIndexOf(',') + 1) : text;
  return seg.replace(/^\s+/, '').replace(/^@/, '').replace(/\s+$/, '');
}
function _copPicked(key, text){ return (_COP_CFG[key] && _COP_CFG[key].multi) ? String(text || '').split(',').slice(0, -1).map(function(t){ return _copNorm(t.replace(/^\s*@?/, '').trim()); }).filter(Boolean) : []; }
function _copList(key, text, limit){
  var q = _copNorm(_copQuery(key, text)), opts = _copOptions(key), picked = _copPicked(key, text);
  if (!(_COP_CFG[key] && _COP_CFG[key].multi) && q && opts.indexOf(String(text).trim()) >= 0) q = '';   // ô đã chọn ĐÚNG 1 mục (khớp từng chữ, kể cả dấu): mở lại thì cho thấy đủ danh sách để đổi; gõ "hoa" không dấu vẫn là đang tìm
  return opts.filter(function(n){ var k = _copNorm(n); return picked.indexOf(k) < 0 && (!q || k.indexOf(q) >= 0); }).slice(0, limit || 60);
}
// Giá trị mới của ô sau khi chọn `name`. Ô Thẻ: giữ các thẻ đã có, thay đoạn đang gõ, thêm ", " để gõ/chọn tiếp.
function _copApply(key, text, name){
  if (!(_COP_CFG[key] && _COP_CFG[key].multi)) return String(name);
  var before = String(text == null ? '' : text); before = before.slice(0, before.lastIndexOf(',') + 1);
  var keep = before.split(',').map(function(t){ return t.replace(/^\s*@?/, '').trim(); }).filter(Boolean);
  return keep.concat([String(name)]).join(', ') + ', ';
}
async function _copLoad(){
  if (_copCache.loaded || _copCache.loading || typeof _srFetch !== 'function' || typeof gsUrl === 'undefined' || !gsUrl) return;
  _copCache.loading = true;
  try {
    var o = await _srFetch('salesReportOptions', {}, true);
    if (o){ _copCache.sale = o.sale || []; _copCache.nguon = o.nguon || []; _copCache.marketer = o.marketer || []; _copCache.loaded = true; }
  } catch (e) {}
  _copCache.loading = false;
  if (_cop.el) _copShow(_cop.el);   // danh sách đang mở → làm mới với dữ liệu vừa tải
}
function _coPickField(label, key){
  var multi = _COP_CFG[key] && _COP_CFG[key].multi, E = (typeof _coEsc === 'function') ? _coEsc : String;
  return '<label style="display:block;font-size:12px;color:var(--muted)">' + label + '<span style="position:relative;display:block">' +
    '<input id="co-f-' + key + '" data-cop="' + key + '" type="text" autocomplete="off" value="' + E(_co[key]) + '" placeholder="' + (multi ? 'Chọn hoặc gõ @tên…' : 'Chọn hoặc gõ để tìm…') + '" oninput="_coSet(\'' + key + '\',this.value)" style="' + _coInp + ';padding-right:24px">' +
    '<span style="position:absolute;right:9px;top:50%;transform:translateY(-50%);pointer-events:none;color:var(--muted);font-size:11px">▾</span></span></label>';
}
// ── Lớp DOM: một hộp gợi ý dùng chung (kiểu #nt-sug của @tag ghi chú) ──
var _cop = { el: null, list: [], idx: 0 };
function _copBox(){
  var b = document.getElementById('cop-box');
  if (!b){
    b = document.createElement('div'); b.id = 'cop-box'; b.className = 'nt-sug'; b.style.maxHeight = '260px'; b.style.overflowY = 'auto'; b.style.zIndex = '2000'; document.body.appendChild(b);
    b.addEventListener('mousedown', function(e){ var it = e.target.closest && e.target.closest('.nt-sg'); if (it){ e.preventDefault(); _copPick(parseInt(it.getAttribute('data-i'), 10)); } });
  }
  return b;
}
function _copHide(){ var b = document.getElementById('cop-box'); if (b) b.style.display = 'none'; _cop.el = null; }
function _copShow(el){
  var key = el.getAttribute('data-cop'), list = _copList(key, el.value);
  if (!list.length){ _copHide(); return; }
  _cop = { el: el, list: list, idx: 0 };
  var b = _copBox(), r = el.getBoundingClientRect(), E = (typeof _coEsc === 'function') ? _coEsc : String;
  b.innerHTML = list.map(function(n, i){ return '<div class="nt-sg' + (i ? '' : ' on') + '" data-i="' + i + '">' + E(n) + '</div>'; }).join('');
  b.style.left = Math.max(4, r.left) + 'px'; b.style.top = (r.bottom + 2) + 'px'; b.style.minWidth = Math.max(160, r.width) + 'px'; b.style.display = 'block';
  if (r.bottom + b.offsetHeight + 8 > window.innerHeight) b.style.top = Math.max(4, r.top - b.offsetHeight - 2) + 'px';   // sát đáy màn hình → mở lên phía trên
}
function _copPick(i){
  var el = _cop.el, n = _cop.list[i]; if (!el || n == null) return;
  var key = el.getAttribute('data-cop'), multi = _COP_CFG[key] && _COP_CFG[key].multi;
  el.value = _copApply(key, el.value, n);
  if (typeof _coSet === 'function') _coSet(key, el.value.replace(/[,\s]+$/, ''));   // dữ liệu không giữ dấu phẩy treo
  el.focus(); try { el.setSelectionRange(el.value.length, el.value.length); } catch (e) {}
  if (multi) _copShow(el); else _copHide();   // ô Thẻ: mở tiếp để chọn thẻ kế
}
if (typeof document !== 'undefined' && document.addEventListener){
  var _copOn = function(e){ var t = e.target; if (t && t.getAttribute && t.getAttribute('data-cop')){ _copLoad(); _copShow(t); } };
  document.addEventListener('focusin', _copOn); document.addEventListener('click', _copOn); document.addEventListener('input', _copOn);
  document.addEventListener('keydown', function(e){
    var b = document.getElementById('cop-box');
    if (!b || b.style.display === 'none' || !_cop.el || e.target !== _cop.el) return;
    var k = e.key;
    if (k === 'ArrowDown' || k === 'ArrowUp'){ e.preventDefault(); _cop.idx = (_cop.idx + (k === 'ArrowDown' ? 1 : _cop.list.length - 1)) % _cop.list.length;
      Array.prototype.forEach.call(b.children, function(c, i){ c.classList.toggle('on', i === _cop.idx); }); if (b.children[_cop.idx] && b.children[_cop.idx].scrollIntoView) b.children[_cop.idx].scrollIntoView({ block: 'nearest' }); }
    else if (k === 'Enter' || k === 'Tab'){ e.preventDefault(); _copPick(_cop.idx); }
    else if (k === 'Escape'){ _copHide(); }
  }, true);
  document.addEventListener('mousedown', function(e){ if (_cop.el && e.target !== _cop.el && !(e.target.closest && e.target.closest('#cop-box'))) _copHide(); });
}
