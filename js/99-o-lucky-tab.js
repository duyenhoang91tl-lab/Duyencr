// ═══════════════════════════════════════════════════════════════════════════════════════════
//  MÃ BỐC THĂM — B4a: tab "🎁 Mã bốc thăm" trong CRM web: form tạo mã + nút Copy câu gửi khách.
//  Backend: POST luckyCreate {phone, date(yyyy-MM-dd), n(1–10), name?, force?} (gas/36b_PosOrders.gs). Token phiên do bộ bọc fetch (js/06) tự chèn.
//  Server trả {ok, codes, text} hoặc {ok:false, code: AUTH|PHONE|DATE|N|DUP|BUSY|ERR, existing?}. DUP = khách đã có mã chờ/đã kích hoạt cùng ngày:
//  hiện rõ các mã đang có; chỉ ADMIN mới có nút "Vẫn tạo thêm" (force — server cũng chỉ nhận force từ admin).
//  Form: SĐT, ngày (mặc định hôm nay giờ VN), số mã 1–5 (server cho tới 10), tên khách (tuỳ chọn). Danh sách theo dõi + cài đặt = B4b (chưa làm).
//  Nạp khi mở tab (LazyJs module 'lucky'); gọi lại registerExtraTab như combo. Hàm thuần (_lkValidate_, _lkTodayVn_) test được bằng tools/test-lucky-tab-ui.js.
// ═══════════════════════════════════════════════════════════════════════════════════════════
var _lk = { phone: '', date: '', n: 3, name: '', busy: false, res: null, err: null };
function _lkTodayVn_(now){ var t = new Date((now ? now.getTime() : Date.now()) + 7 * 3600 * 1000); return t.toISOString().slice(0, 10); }
function _lkIsAdmin_(){ try { return !!((typeof _authAccount !== 'undefined' && _authAccount && _authAccount.role === 'admin') || (typeof _bootstrapAdmin !== 'undefined' && _bootstrapAdmin)); } catch(e){ return false; } }
// Chuẩn SĐT như server: bỏ ký tự lạ, 84xxxxxxxxx → 0xxxxxxxxx; hợp lệ = 0 + 9–10 số.
function _lkPhone_(s){ var p = String(s || '').replace(/[^\d]/g, ''); if (/^84\d{9,10}$/.test(p)) p = '0' + p.slice(2); return p; }
function _lkValidate_(f){
  var phone = _lkPhone_(f.phone);
  if (!/^0\d{9,10}$/.test(phone)) return { error: 'Số điện thoại chưa đúng (0 + 9–10 số).' };
  var date = String(f.date || '').trim();
  var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date), dt = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  if (!dt || dt.getUTCFullYear() !== +m[1] || dt.getUTCMonth() !== +m[2] - 1 || dt.getUTCDate() !== +m[3]) return { error: 'Ngày lập đơn không hợp lệ.' };
  var n = Number(f.n);
  if (!(n === Math.floor(n) && n >= 1 && n <= 5)) return { error: 'Số mã phải từ 1 đến 5.' };
  return { ok: true, body: { phone: phone, date: date, n: n, name: String(f.name || '').replace(/\s+/g, ' ').trim().slice(0, 80) } };
}
function _lkErrText_(d){
  var c = d && d.code;
  if (c === 'DUP') return 'Khách này đã có ' + ((d.existing || []).length) + ' mã (chờ/đã kích hoạt) cho ngày đó: ' + (d.existing || []).join(', ') + '. Không tạo thêm để tránh trùng lô.';
  if (c === 'AUTH') return 'Cần đăng nhập lại để tạo mã.';
  if (c === 'BUSY') return 'Hệ thống đang bận, bấm Tạo lại sau vài giây.';
  if (c === 'PHONE') return 'Số điện thoại chưa đúng.';
  if (c === 'DATE') return 'Ngày lập đơn không hợp lệ.';
  if (c === 'N') return 'Số mã phải từ 1 đến 10.';
  return (d && d.error) || 'Không tạo được mã, thử lại.';
}
async function _lkCreate(force){
  if (_lk.busy) return;
  var v = _lkValidate_(_lk);
  if (v.error){ _lk.err = { text: v.error }; _lk.res = null; _lkRender(); return; }
  if (typeof gsUrl === 'undefined' || !gsUrl){ _lk.err = { text: 'Chưa kết nối Google Sheets.' }; _lkRender(); return; }
  _lk.busy = true; _lk.err = null; _lkRender();
  var body = Object.assign({ action: 'luckyCreate' }, v.body); if (force === true) body.force = true;
  var d;
  try { var r = await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify(body) }); d = await r.json(); }
  catch(e){ d = { ok: false, error: 'Mất kết nối máy chủ: ' + (e && e.message || e) }; }
  _lk.busy = false;
  if (d && d.ok){ _lk.res = { codes: d.codes || [], text: d.text || '', phone: v.body.phone }; _lk.err = null; }
  else { _lk.res = null; _lk.err = { text: _lkErrText_(d), dup: !!(d && d.code === 'DUP') }; }
  _lkRender();
}
function _lkCopy(){
  var t = _lk.res && _lk.res.text; if (!t) return;
  var done = function(){ if (typeof toast === 'function') toast('Đã copy câu gửi khách'); };
  try { navigator.clipboard.writeText(t).then(done, function(){ _lkCopyFallback(t); done(); }); } catch(e){ _lkCopyFallback(t); done(); }
}
function _lkCopyFallback(t){ var a = document.createElement('textarea'); a.value = t; a.style.cssText = 'position:fixed;opacity:0'; document.body.appendChild(a); a.select(); try { document.execCommand('copy'); } catch(e){} a.remove(); }
function _lkSet(k, v){ _lk[k] = v; }
function _lkNew(){ _lk.res = null; _lk.err = null; _lk.phone = ''; _lk.name = ''; _lkRender(); }
function _lkRender(){
  var w = document.getElementById('xt-wrap-luckytab'); if (!w) return;
  if (!_lk.date) _lk.date = _lkTodayVn_();
  var e = function(s){ return typeof esc === 'function' ? esc(s) : String(s).replace(/[&<>"]/g, function(c){ return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var inp = 'padding:8px 10px;border:1px solid var(--border,#ddd);border-radius:8px;font-size:14px;';
  var h = '<div style="font-size:18px;font-weight:700;margin-bottom:4px">🎁 Mã bốc thăm</div>' +
    '<div style="font-size:12px;color:var(--muted);margin-bottom:12px">Nhập SĐT khách + ngày lập đơn + số mã (theo số sản phẩm của đơn). Mã ở trạng thái “chờ”, tự kích hoạt khi đơn về từ POS.</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-bottom:10px">' +
    '<label style="font-size:12px">SĐT khách<br><input id="lk-phone" type="tel" inputmode="numeric" value="' + e(_lk.phone) + '" oninput="_lkSet(\'phone\',this.value)" placeholder="09xxxxxxxx" style="' + inp + 'width:150px"></label>' +
    '<label style="font-size:12px">Ngày lập đơn<br><input id="lk-date" type="date" value="' + e(_lk.date) + '" oninput="_lkSet(\'date\',this.value)" style="' + inp + '"></label>' +
    '<label style="font-size:12px">Số mã<br><select id="lk-n" onchange="_lkSet(\'n\',+this.value)" style="' + inp + '">' + [1, 2, 3, 4, 5].map(function(i){ return '<option value="' + i + '"' + (_lk.n === i ? ' selected' : '') + '>' + i + '</option>'; }).join('') + '</select></label>' +
    '<label style="font-size:12px">Tên khách (tuỳ chọn)<br><input id="lk-name" type="text" value="' + e(_lk.name) + '" oninput="_lkSet(\'name\',this.value)" style="' + inp + 'width:170px"></label>' +
    '<button class="btn primary" onclick="_lkCreate()"' + (_lk.busy ? ' disabled' : '') + '>' + (_lk.busy ? 'Đang tạo…' : '🎁 Tạo mã') + '</button></div>';
  if (_lk.err) h += '<div style="color:#c0392b;background:#fdecea;border-radius:8px;padding:10px 12px;margin-bottom:10px">' + e(_lk.err.text) +
    (_lk.err.dup && _lkIsAdmin_() ? ' <button class="btn sm" onclick="_lkCreate(true)">Vẫn tạo thêm (admin)</button>' : '') + '</div>';
  if (_lk.res) h += '<div style="background:#eafaf1;border:1px solid #b7e4c7;border-radius:10px;padding:12px;max-width:520px">' +
    '<div style="font-weight:700;margin-bottom:6px">✅ Đã tạo ' + _lk.res.codes.length + ' mã cho ' + e(_lk.res.phone) + '</div>' +
    '<pre style="white-space:pre-wrap;font-family:inherit;margin:0 0 10px;font-size:14px">' + e(_lk.res.text) + '</pre>' +
    '<button class="btn primary sm" onclick="_lkCopy()">📋 Copy câu gửi khách</button> <button class="btn sm" onclick="_lkNew()">➕ Khách khác</button></div>';
  w.innerHTML = h;
}
registerExtraTab('luckytab', '🎁 Mã bốc thăm', function(){ _lkRender(); });
