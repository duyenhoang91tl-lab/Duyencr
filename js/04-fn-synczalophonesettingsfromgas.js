async function _syncZaloPhoneSettingsFromGAS() {
  if (!gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=zaloPhoneFieldLocked', {redirect:'follow'});
    var d = await r.json();
    _zaloPhoneFieldLocked = d && d.value === 'true';
    var r2 = await fetch(gsUrl + '?action=getSetting&key=zaloPhoneSaleCanAdd', {redirect:'follow'});
    var d2 = await r2.json();
    _zaloPhoneSaleCanAdd = !(d2 && d2.value === 'false'); // chi tat khi luu ro rang la 'false'
  } catch(e) { /* giu mac dinh neu loi mang */ }
}
// Co Sale nay duoc them SDT Zalo khong: Admin luon duoc (khong bi khoa boi 2 setting tren)
function _zaloPhoneCanAdd() {
  if (typeof _srIsAdmin === 'function' && _srIsAdmin()) return true;
  return _zaloPhoneSaleCanAdd;
}
// Truong co dang bi khoa hoan toan khong (an voi ca Sale lan Admin xem tren form khach —
// Admin van bat/tat duoc o modal Cai dat): Admin xem duoc khi ho tu mo modal quan ly, nhung
// tren FORM KHACH thi khoa la an voi tat ca de dung 1 quy tac de hieu.
function _zaloPhoneFieldVisible() { return !_zaloPhoneFieldLocked; }

function _buildZaloPhoneOptions(mainPhone, existing) {
  var opts = '<option value="">— SĐT có sẵn —</option>';
  if (mainPhone && (existing||[]).indexOf(mainPhone) === -1) {
    opts += '<option value="' + esc(mainPhone) + '">SĐT chính: ' + esc(mainPhone) + '</option>';
  }
  return opts;
}
function _renderZaloPhoneChips(arr, phone) {
  var canEdit = _zaloPhoneCanAdd();
  if (!arr || !arr.length) return '<span style="font-size:11px;color:var(--muted)">Chưa có SĐT nào</span>';
  return arr.map(function(sdt, idx) {
    return '<span class="zalophone-chip">📱 ' + esc(sdt) +
      (canEdit ? '<button class="zp-x" data-phone="' + esc(phone) + '" title="Bỏ SĐT này" onclick="removeZaloPhoneChip(this.dataset.phone,' + idx + ')">✕</button>' : '') +
      '</span>';
  }).join('');
}
// Khoi HTML day du cho 1 khach (goi tu form cham soc) — tu quyet dinh an/hien theo 2 setting
function _renderZaloPhoneField(care, c) {
  var isAdm = (typeof _srIsAdmin === 'function' && _srIsAdmin());
  if (!_zaloPhoneFieldVisible()) {
    // Khoa: an het voi Sale; Admin van thay 1 dong gon kem nut Cai dat de tu mo khoa lai duoc
    if (!isAdm) return '';
    return '<div class="zalophone-field" style="opacity:.7">' +
        '<div class="zalophone-label"><span class="zalophone-label-text">📱 SĐT Zalo (đang khoá)</span>' +
        '<button class="nickzalo-manage-btn" onclick="openZaloPhoneSettingsModal()">⚙ Cài đặt</button></div>' +
      '</div>';
  }
  var arr = care.zaloPhones || [];
  var canAdd = _zaloPhoneCanAdd();
  var addRow = canAdd
    ? ('<div class="zalophone-select-row">' +
        '<select class="zalophone-select" id="cs-zalophone-sel" data-phone="' + esc(c.phone) + '">' +
          _buildZaloPhoneOptions(c.phone, arr) +
        '</select>' +
        '<input type="text" class="zalophone-input" id="cs-zalophone-input" placeholder="...hoặc gõ SĐT khác" inputmode="tel">' +
        '<button class="zalophone-add-btn" data-phone="' + esc(c.phone) + '" onclick="addZaloPhoneChip(this.dataset.phone)">+ Thêm</button>' +
      '</div>')
    : '<div class="zalophone-locked-note">Chỉ Admin được thêm SĐT ở trường này.</div>';
  return '<div class="zalophone-field">' +
      '<div class="zalophone-label"><span class="zalophone-label-text">📱 SĐT Zalo</span>' +
      (isAdm ? '<button class="nickzalo-manage-btn" onclick="openZaloPhoneSettingsModal()">⚙ Cài đặt</button>' : '') +
      '</div>' +
      addRow +
      '<div class="zalophone-chip-row" id="cs-zalophone-chips">' + _renderZaloPhoneChips(arr, c.phone) + '</div>' +
      '<input type="hidden" id="cs-zalophone-val" value="' + esc(JSON.stringify(arr)) + '">' +
    '</div>';
}
function addZaloPhoneChip(phone) {
  if (!_zaloPhoneCanAdd()) { toast('Bạn không có quyền thêm SĐT Zalo.'); return; }
  var selEl = document.getElementById('cs-zalophone-sel');
  var inpEl = document.getElementById('cs-zalophone-input');
  var raw = (inpEl && inpEl.value.trim()) ? inpEl.value.trim() : (selEl ? selEl.value : '');
  if (!raw) { toast('Chọn hoặc gõ 1 SĐT trước đã.'); return; }
  var np = normPhone(raw);
  if (!np) { toast('SĐT "' + raw + '" không hợp lệ.'); return; }
  var hidEl = document.getElementById('cs-zalophone-val');
  var arr = []; try { arr = JSON.parse((hidEl && hidEl.value) || '[]'); } catch(e){ arr = []; }
  if (arr.indexOf(np) >= 0) { toast('SĐT này đã có trong danh sách.'); return; }
  arr.push(np);
  if (hidEl) hidEl.value = JSON.stringify(arr);
  if (inpEl) inpEl.value = '';
  if (selEl) selEl.innerHTML = _buildZaloPhoneOptions(phone, arr);
  var chipsEl = document.getElementById('cs-zalophone-chips');
  if (chipsEl) chipsEl.innerHTML = _renderZaloPhoneChips(arr, phone);
  if (typeof _dpAutoSaveSoon_ === 'function') _dpAutoSaveSoon_('care', 400);
}
function removeZaloPhoneChip(phone, idx) {
  if (!_zaloPhoneCanAdd()) { toast('Bạn không có quyền sửa SĐT Zalo.'); return; }
  var hidEl = document.getElementById('cs-zalophone-val');
  var arr = []; try { arr = JSON.parse((hidEl && hidEl.value) || '[]'); } catch(e){ arr = []; }
  arr.splice(idx, 1);
  if (hidEl) hidEl.value = JSON.stringify(arr);
  var selEl = document.getElementById('cs-zalophone-sel');
  if (selEl) selEl.innerHTML = _buildZaloPhoneOptions(phone, arr);
  var chipsEl = document.getElementById('cs-zalophone-chips');
  if (chipsEl) chipsEl.innerHTML = _renderZaloPhoneChips(arr, phone);
  if (typeof _dpAutoSaveSoon_ === 'function') _dpAutoSaveSoon_('care', 400);
}

// ── Modal Admin: khoa/mo truong SDT Zalo + cho phep Sale them hay khong ──
function openZaloPhoneSettingsModal() {
  if (typeof _srIsAdmin === 'function' && !_srIsAdmin()) { toast('Chỉ admin mới cấu hình được mục này.'); return; }
  var div = document.createElement('div');
  div.className = 'nz-modal-overlay open';
  div.innerHTML =
    '<div class="nz-modal" style="width:380px">' +
      '<div class="nz-modal-header"><div class="nz-modal-title">📱 Cài đặt SĐT Zalo</div>' +
      '<button class="close-btn" onclick="this.closest(\'.nz-modal-overlay\').remove()">✕</button></div>' +
      '<div style="padding:14px 16px;display:flex;flex-direction:column;gap:12px">' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">' +
          '<input type="checkbox" id="zp-set-locked" ' + (_zaloPhoneFieldLocked?'checked':'') + '> Khoá hẳn trường SĐT Zalo (ẩn với mọi người trên form khách)</label>' +
        '<label style="display:flex;align-items:center;gap:8px;font-size:13px;cursor:pointer">' +
          '<input type="checkbox" id="zp-set-saleadd" ' + (_zaloPhoneSaleCanAdd?'checked':'') + '> Cho phép Sale tự thêm SĐT mới (tắt = chỉ Admin thêm được)</label>' +
        '<button class="btn primary" style="width:100%;justify-content:center" onclick="_saveZaloPhoneSettings(this)">Lưu</button>' +
      '</div>' +
    '</div>';
  document.body.appendChild(div);
  div.addEventListener('click', function(e){ if (e.target === div) div.remove(); });
}
async function _saveZaloPhoneSettings(btn) {
  var locked = document.getElementById('zp-set-locked').checked;
  var saleAdd = document.getElementById('zp-set-saleadd').checked;
  try {
    await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({action:'setSetting', key:'zaloPhoneFieldLocked', value: locked?'true':'false'}) });
    await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({action:'setSetting', key:'zaloPhoneSaleCanAdd', value: saleAdd?'true':'false'}) });
    _zaloPhoneFieldLocked = locked; _zaloPhoneSaleCanAdd = saleAdd;
    toast('✓ Đã lưu cài đặt SĐT Zalo');
    btn.closest('.nz-modal-overlay').remove();
    if (typeof currentPhone !== 'undefined' && currentPhone && typeof renderDpTab === 'function'
        && typeof currentDpTab !== 'undefined' && currentDpTab === 'care') { try { renderDpTab('care'); } catch(e){} }
  } catch(e) { toast('❌ Lưu lỗi: ' + e.message); }
}

// ═══════════════════════════════════════════════════════
//  BIRTHDAY + CUSTOM REMINDER HELPERS
// ═══════════════════════════════════════════════════════

// ── Mệnh theo năm sinh (Ngũ hành nạp âm) + màu tương sinh / tương hợp ──
// Công thức: Can (Giáp,Ất=1; Bính,Đinh=2; Mậu,Kỷ=3; Canh,Tân=4; Nhâm,Quý=5) + Chi (Tý,Sửu,Ngọ,Mùi=0;
// Dần,Mão,Thân,Dậu=1; Thìn,Tỵ,Tuất,Hợi=2); tổng >5 thì trừ 5 → 1 Kim, 2 Thủy, 3 Hỏa, 4 Thổ, 5 Mộc.
// Đã đối chiếu đủ 1900–2100 với chuỗi nạp âm 60 năm. Tính theo năm dương lịch (sinh trước Tết thì lấy năm trước).
function menhMau_() { return {
  'Kim':  { sinh: ['Vàng','Nâu'],              hop: ['Trắng'],                    khac: ['Đỏ','Hồng','Tím'] },
  'Mộc':  { sinh: ['Đen','Xanh dương'],        hop: ['Xanh lá cây'],              khac: ['Trắng'] },
  'Thủy': { sinh: ['Trắng'],                   hop: ['Đen','Xanh dương'],         khac: ['Vàng','Nâu'] },
  'Hỏa':  { sinh: ['Xanh lá cây'],             hop: ['Đỏ','Hồng','Tím'],          khac: ['Đen','Xanh dương'] },
  'Thổ':  { sinh: ['Đỏ','Hồng','Tím'],         hop: ['Vàng','Nâu'],               khac: ['Xanh lá cây'] }
}; }
function menhSwatch_() { return { 'Vàng':'#f2c200','Nâu':'#8b5a2b','Trắng':'#ffffff','Đen':'#222222','Xanh dương':'#2563eb','Xanh lá cây':'#16a34a','Đỏ':'#dc2626','Hồng':'#ec4899','Tím':'#7c3aed' }; }
function menhFromYear(y) {
  y = parseInt(y, 10);
  if (!y || y < 1900 || y > 2100) return null;
  const can = Math.floor(((y - 4) % 10) / 2) + 1;
  const chi = [0,0,1,1,2,2,0,0,1,1,2,2][(y - 4) % 12];
  let s = can + chi; if (s > 5) s -= 5;
  return ['', 'Kim', 'Thủy', 'Hỏa', 'Thổ', 'Mộc'][s];
}
function menhYearValid(y) { y = String(y == null ? '' : y).trim(); return /^\d{4}$/.test(y) && +y >= 1900 && +y <= new Date().getFullYear(); }
// Tên NẠP ÂM (vd 1990 = Lộ Bàng Thổ): 30 tên, mỗi tên dùng cho 2 năm liền (Giáp Tý + Ất Sửu...). Chữ CUỐI của tên = hành mệnh (khớp menhFromYear, có test 1900–2100).
function menhNapAm_(y) {
  y = parseInt(y, 10); if (!y || y < 1900 || y > 2100) return '';
  return ['Hải Trung Kim','Lư Trung Hỏa','Đại Lâm Mộc','Lộ Bàng Thổ','Kiếm Phong Kim','Sơn Đầu Hỏa','Giản Hạ Thủy','Thành Đầu Thổ','Bạch Lạp Kim','Dương Liễu Mộc','Tuyền Trung Thủy','Ốc Thượng Thổ','Tích Lịch Hỏa','Tùng Bách Mộc','Trường Lưu Thủy','Sa Trung Kim','Sơn Hạ Hỏa','Bình Địa Mộc','Bích Thượng Thổ','Kim Bạc Kim','Phú Đăng Hỏa','Thiên Hà Thủy','Đại Trạch Thổ','Thoa Xuyến Kim','Tang Đố Mộc','Đại Khê Thủy','Sa Trung Thổ','Thiên Thượng Hỏa','Thạch Lựu Mộc','Đại Hải Thủy'][Math.floor(((y - 4) % 60) / 2)];
}
function menhCanChi_(y) {
  y = parseInt(y, 10); if (!y || y < 1900 || y > 2100) return '';
  return 'Giáp Ất Bính Đinh Mậu Kỷ Canh Tân Nhâm Quý'.split(' ')[(y - 4) % 10] + ' ' + 'Tý Sửu Dần Mão Thìn Tỵ Ngọ Mùi Thân Dậu Tuất Hợi'.split(' ')[(y - 4) % 12];
}
// Đọc NĂM SINH hoặc NGÀY SINH từ chữ gõ vào: "1990", "15/03/1990", "15-3-1990", "1990-03-15", "ngày 5 tháng 3 năm 1990". Trả {y,m,d} (m,d = 0 nếu chỉ có năm) hoặc null (không nhận ra / ngày không có thật / sau năm nay).
function menhParseBirth_(text) {
  const s = String(text == null ? '' : text); let r, y, mo = 0, d = 0;
  if ((r = s.match(/(?:^|\D)((?:19|20)\d{2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*(\d{1,2})(?!\d)/))) { y = +r[1]; mo = +r[2]; d = +r[3]; }
  else if ((r = s.match(/(?:^|\D)(\d{1,2})\s*[\/.\-]\s*(\d{1,2})\s*[\/.\-]\s*((?:19|20)\d{2})(?!\d)/))) { d = +r[1]; mo = +r[2]; y = +r[3]; }
  else if ((r = s.match(/(\d{1,2})\s*th[aá]ng\s*(\d{1,2})\s*n[aă]m\s*((?:19|20)\d{2})/i))) { d = +r[1]; mo = +r[2]; y = +r[3]; }
  else if ((r = s.match(/(?:^|\D)((?:19|20)\d{2})(?!\d)/))) { y = +r[1]; }
  else return null;
  if (!menhYearValid(String(y))) return null;
  if (mo || d) { const t = new Date(y, mo - 1, d); if (t.getFullYear() !== y || t.getMonth() !== mo - 1 || t.getDate() !== d || t > new Date()) return null; }
  return { y: y, m: mo, d: d };
}
// md (TUỲ CHỌN) = {m,d} khi biết cả ngày sinh: hiện ngày + nhắc Tết nếu sinh tháng 1–2 dương lịch (năm trước có nạp âm KHÁC thì mới nhắc).
function menhBoxHtml(y, md) {
  y = String(y == null ? '' : y).trim();
  if (!y) return '';
  if (!menhYearValid(y)) return y.length === 4 ? '<span style="color:#dc2626">Năm sinh không hợp lệ</span>' : '';
  const m = menhFromYear(y), t = menhMau_()[m], sw = menhSwatch_();
  const chips = (arr) => arr.map((c) => '<span style="display:inline-flex;align-items:center;gap:3px;margin-right:8px;white-space:nowrap"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + sw[c] + ';border:1px solid rgba(0,0,0,.3)"></i>' + c + '</span>').join('');
  const born = md && md.d ? 'sinh ngày ' + md.d + '/' + md.m + '/' + y : 'sinh năm ' + y, p = +y - 1;
  const tet = md && md.m && md.m <= 2 && p >= 1900 && menhNapAm_(p) !== menhNapAm_(y)
    ? '<div style="color:#b45309;font-size:11px">⚠ Sinh tháng 1–2 dương lịch: nếu trước Tết Nguyên Đán thì tính theo năm ' + p + ' (' + menhCanChi_(p) + ') → Mệnh ' + menhFromYear(p) + ' – ' + menhNapAm_(p) + '.</div>' : '';
  return '<div style="font-weight:700;color:#2563eb">Mệnh ' + m + ' – ' + menhNapAm_(y) + ' <span style="font-weight:400;color:#6b7280">(' + born + ' · ' + menhCanChi_(y) + ')</span></div>'
    + tet
    + '<div><b>Tương sinh:</b> ' + chips(t.sinh) + '</div>'
    + '<div><b>Tương hợp:</b> ' + chips(t.hop) + '</div>'
    + '<div><b>Tương khắc (màu cần tránh):</b> ' + chips(t.khac) + '</div>'
    + '<div style="color:#9ca3af;font-size:10px">Ưu tiên tương sinh trước, sau đó tương hợp; tránh màu tương khắc. Ngọc &amp; Trầm hương không kén mệnh. Tính theo năm dương lịch (sinh trước Tết → lấy năm trước).</div>';
}
// Câu TƯ VẤN gửi khách (chữ thường, không HTML) — nút "Copy câu gửi khách" ở Trợ lý AI dùng.
function menhReplyText_(y) {
  y = String(y == null ? '' : y).trim(); if (!menhYearValid(y)) return '';
  const m = menhFromYear(y), t = menhMau_()[m], j = (a) => a.join(', ').toLowerCase();
  return 'Dạ chị/anh sinh năm ' + y + ' (' + menhCanChi_(y) + ') thuộc mệnh ' + m + ' – ' + menhNapAm_(y) + ' ạ. Màu tương sinh: ' + j(t.sinh) + '. Màu tương hợp: ' + j(t.hop) + '. Màu nên tránh: ' + j(t.khac) + ' ạ.';
}
// Giá trị sinh nhật lưu trong cột birthday: "YYYY-MM-DD" (đủ ngày) HOẶC "YYYY" (chỉ năm sinh).
function bdayYearOnly_(v) { const s = String(v == null ? '' : v).trim(); return /^\d{4}$/.test(s) ? s : ''; }

function _bdayDaysLeft(bdayStr) {
  if (!bdayStr) return null;
  bdayStr = String(bdayStr);   // Sheets có thể trả chỉ-năm dạng SỐ (1995) — không có .split
  const today = new Date(); today.setHours(0,0,0,0);
  const parts = bdayStr.split('-');
  if (parts.length < 3) return null;
  const m = parseInt(parts[1],10)-1, d = parseInt(parts[2],10);
  let next = new Date(today.getFullYear(), m, d);
  if (next < today) next = new Date(today.getFullYear()+1, m, d);
  return Math.round((next - today)/86400000);
}

function _bdayUpcomingBadge(bdayStr) {
  const days = _bdayDaysLeft(bdayStr);
  if (days === null) return '';
  if (days === 0) return '<span class="bday-upcoming">🎂 Hôm nay!</span>';
  if (days <= 30) return '<span class="bday-upcoming">🎂 ' + days + ' ngày nữa</span>';
  return '';
}

function onTagChange(val, phone) {
  if (!phone) return;
  if (!careData[phone]) careData[phone] = {};
  careData[phone].tag = (val||'').trim();
  saveLS('ome_care', careData);
  if (typeof saveCare === 'function') saveCare(phone);
}

function onBdayChange(val, phone) {
  if (!val || !phone) return;
  if (!careData[phone]) careData[phone] = {};
  careData[phone].birthday = val;
  saveLS('ome_care', careData);
  _upsertBirthdaySchedule(phone, val);
  const hint = document.querySelector('#cs-birthday + div');
  if (!hint) {
    const bdayInput = document.getElementById('cs-birthday');
    if (bdayInput) {
      const h = document.createElement('div');
      h.style.cssText = 'font-size:10px;color:#be185d;margin-top:2px';
      h.textContent = '🔔 Sẽ nhắc mỗi năm vào ngày này';
      bdayInput.parentNode.insertBefore(h, bdayInput.nextSibling);
    }
  }
  toast('🎂 Đã lưu sinh nhật · nhắc hẹn hàng năm đã tạo');
}

// Ô năm sinh (chỉ năm, khi chưa có ngày tháng năm sinh đầy đủ): tự hiện mệnh + màu tương sinh/tương hợp.
// Chỉ lưu năm khi ô ngày sinh đang trống (có ngày đầy đủ thì ưu tiên ngày). Không tạo lịch nhắc sinh nhật (thiếu ngày/tháng).
function onBirthYearInput(val, phone) {
  const y = String(val || '').replace(/\D/g, '').slice(0, 4);
  const inp = document.getElementById('cs-birthyear'); if (inp && inp.value !== y) inp.value = y;
  const box = document.getElementById('cs-menh-box'); if (box) box.innerHTML = menhBoxHtml(y);
  const dateEl = document.getElementById('cs-birthday');
  if (!phone || !menhYearValid(y) || (dateEl && dateEl.value)) return;
  if (!careData[phone]) careData[phone] = {};
  careData[phone].birthday = y;
  saveLS('ome_care', careData);
}
// Đồng bộ ô năm theo ô ngày: có ngày đầy đủ → năm lấy từ ngày (khoá); xoá ngày → mở lại để nhập chỉ năm.
function _bdayUiSync_() {
  const d = document.getElementById('cs-birthday'), yEl = document.getElementById('cs-birthyear');
  if (!yEl) return;
  if (d && d.value) { yEl.value = d.value.slice(0, 4); yEl.readOnly = true; }
  else yEl.readOnly = false;
  const box = document.getElementById('cs-menh-box'); if (box) box.innerHTML = menhBoxHtml(yEl.value);
}

function _upsertBirthdaySchedule(phone, bdayStr) {
  if (!bdayStr || !phone) return;
  bdayStr = String(bdayStr);   // chỉ-năm (VD 1995, có thể là số) → không đủ ngày/tháng, bỏ qua dưới
  const parts = bdayStr.split('-');
  if (parts.length < 3) return;
  const m = parseInt(parts[1],10)-1, d = parseInt(parts[2],10);
  const today = new Date(); today.setHours(0,0,0,0);
  let next = new Date(today.getFullYear(), m, d);
  if (next < today) next = new Date(today.getFullYear()+1, m, d);
  const nextStr = _ymd(next);
  schedules = schedules.filter(function(x){ return !(x.phone===phone && x.type==='birthday' && !x.done); });
  schedules.push(Object.assign({
    id: Date.now()+'_bday_'+phone,
    phone: phone, type: 'birthday',
    date: nextStr, note: '🎂 Sinh nhật KH',
    done: false, recurring: true
  }, _remOwnerStamp()));
  saveLS('ome_sched', schedules);
  saveLS('ome_schedules', schedules);
  updateSchedBadges();
}

function _checkAndRenewBdaySchedules() {
  const today = _ymd(new Date());
  Object.keys(careData).forEach(function(phone) {
    const care = careData[phone] || {};
    if (!care.birthday) return;
    const existing = schedules.find(function(x){ return x.phone===phone && x.type==='birthday' && !x.done && x.date>=today; });
    if (!existing) _upsertBirthdaySchedule(phone, care.birthday);
  });
  saveLS('ome_sched', schedules);
}

function _daoSchedExcluded(phone) {
  var ex = loadLS('ome_dao_exclude') || {};
  return !!ex[phone];
}
function _toggleDaoSchedExclude(phone, exclude) {
  var ex = loadLS('ome_dao_exclude') || {};
  if (exclude) {
    ex[phone] = true;
    // Xóa lịch auto đã tạo cho khách này
    schedules = schedules.filter(function(x){ return !(x.phone===phone && x.autoDao); });
    saveLS('ome_sched', schedules);
    if (typeof updateSchedBadges==='function') updateSchedBadges();
    if (typeof renderScheduleTab==='function') renderScheduleTab();
    if (typeof renderOverdueTab==='function') renderOverdueTab();
    if (typeof renderReminderPanel==='function') renderReminderPanel();
  } else {
    delete ex[phone];
    // Tạo lại lịch auto
    if (typeof checkDataDaoRenewSchedules==='function') checkDataDaoRenewSchedules();
  }
  saveLS('ome_dao_exclude', ex);
}

function _isDataDaoRenew(src) {
  return DATA_DAO_SOURCES.some(function(k){ return (src||'').toLowerCase().includes(k); });
}

function _isNewLeadSource(src) {
  var t = (src||'').toLowerCase();
  return NEW_LEAD_SOURCES.some(function(k){ return t.indexOf(k) !== -1; });
}

// Ngày YYYY-MM-DD theo GIỜ ĐỊA PHƯƠNG (tránh lệch ngày do toISOString trả UTC)
function _ymd(d){
  if (!(d instanceof Date) || isNaN(d)) return '';
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
}
// Parse ngay tu backend GAS: co the la chuoi ISO (khi o goc la kieu Date that trong Sheet,
// bi JSON.stringify tu dong chuyen thanh chuoi UTC) HOAC chuoi DD/MM/YYYY (khi o goc la text).
// KHONG dung thang new Date(chuoi) cho truong hop DD/MM/YYYY: JS hieu nham thanh MM/DD/YYYY,
// sai am tham voi cac ngay <=12 (vd '05/08/2026' bi doc thanh 8 thang 5 thay vi 5 thang 8).
function _parseFlexDate(val){
  if (!val && val !== 0) return null;
  if (val instanceof Date) return isNaN(val) ? null : val;
  var s = String(val).trim();
  if (!s) return null;
  var datePart = s.split(/[T ]/)[0];
  var m = datePart.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
  if (m){
    var dd = Number(m[1]), mo = Number(m[2]), yy = Number(m[3]);
    if (yy < 100) yy += 2000;
    var dt1 = new Date(yy, mo-1, dd);
    return isNaN(dt1) ? null : dt1;
  }
  // Khong khop DD/MM/YYYY → thu parse nhu ISO/chuan JS (cho chuoi tu Date that, vd '2026-08-20T17:00:00.000Z')
  var dt2 = new Date(s);
  return isNaN(dt2) ? null : dt2;
}
function _addDateMonths(dateStr, months) {
  var d = new Date(dateStr + 'T00:00:00');
  d.setMonth(d.getMonth() + months);
  return _ymd(d);
}
function _addDateDays(dateStr, days) {
  var d = new Date(dateStr + 'T00:00:00');
  d.setDate(d.getDate() + days);
  return _ymd(d);
}

// Gọi sau khi data load xong; tạo lịch CS theo nguồn (xem chú thích quy tắc ở trên)
//
// FIX (dọn lịch hẹn/nhắc hẹn auto dùng data cũ): trước đây hàm này CHỈ THÊM mốc auto mới,
// không bao giờ xóa mốc auto cũ đã tạo từ trước — nên khi quy tắc ngày bị siết lại (vd Data Đảo
// chỉ còn áp dụng cho đơn tháng 6/2026, thay vì "tháng hiện tại" như bản cũ), các mốc auto sinh
// ra dưới quy tắc CŨ (đơn của các tháng khác/nguồn dữ liệu cũ) vẫn tồn tại mãi trong localStorage
// (khóa 'ome_sched') rồi được syncAutoHenToCareData() đẩy lên CareData dùng chung — hiển thị như
// lịch hẹn/nhắc hẹn "ma" không liên quan gì tới dữ liệu CRM mới. Giờ mỗi lần chạy, hàm sẽ tính
// lại tập ID hợp lệ THEO QUY TẮC HIỆN TẠI rồi dọn sạch mọi mốc auto (autoDao=true, chưa done)
// không còn nằm trong tập đó — không đụng tới lịch CS tự đặt tay hay các mốc đã done.
// ── P2b: mốc lịch CS tự động theo CẤU HÌNH (cùng nguồn với quét hỏi thăm của GAS) ──
// Lấy: ngày mốc từ bảng mẫu tin (followUpTemplates.checkpoints), trừ mốc admin tắt (fuOffDays),
// ngày bắt đầu fuStart, nguồn đơn fuSources. Chưa tải được / chưa cấu hình -> null = giữ hành vi cũ.
var _fuCfgState = { loaded:false, loading:false, cfg:null };
function _fuClientCfgGet(){
  if (!_fuCfgState.loaded && !_fuCfgState.loading) _fuClientCfgLoad();
  return _fuCfgState.cfg;
}
function _fuIso_(raw){
  raw = String(raw || '').trim(); var m = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (m) return m[1]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[3]).slice(-2);
  m = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  return m ? m[3]+'-'+('0'+m[2]).slice(-2)+'-'+('0'+m[1]).slice(-2) : '';
}
function _fuSrcMatch(src, list){
  var t = String(src || '').toLowerCase();
  return !!t && list.some(function(k){ return t.indexOf(k) !== -1; });
}
// days -> mốc: 30 và 60 giữ dạng tháng (id cũ 'm1'/'m2') để không tạo trùng với mốc đã làm xong
function _fuMilestonesFromCfg(cfg){
  var days = (cfg.days && cfg.days.length ? cfg.days : [7,14,30,60]).filter(function(d){ return !cfg.off[d]; });
  return days.map(function(d){
    if (d === 30) return { months:1, label:'CS +1 tháng' };
    if (d === 60) return { months:2, label:'CS +2 tháng' };
    return { days:d, label: d === 0 ? 'CS ngày mua' : 'CS +' + d + ' ngày' };
  });
}
async function _fuClientCfgLoad(){
  if (typeof gsUrl === 'undefined' || !gsUrl) return;
  _fuCfgState.loading = true;
  try {
    var sep = gsUrl.indexOf('?') > -1 ? '&' : '?';
    var rs = await Promise.all([
      fetch(gsUrl + sep + 'action=followUpTemplates', { redirect:'follow' }).then(function(r){ return r.json(); }),
      fetch(gsUrl + sep + 'action=getSettings&keys=fuStart,fuSources,fuOffDays', { redirect:'follow' }).then(function(r){ return r.json(); })
    ]);
    var v = (rs[1] && rs[1].values) || {};
    var off = {};
    String(v.fuOffDays || '').split(',').forEach(function(x){ var n = parseInt(x,10); if (n >= 0) off[n] = true; });
    var hasTpl = rs[0] && Array.isArray(rs[0].list) && rs[0].list.length;
    var cfg = {
      days: hasTpl ? (rs[0].checkpoints || []).map(Number) : [],
      off: off,
      start: _fuIso_(v.fuStart) >= '2020-01-01' ? _fuIso_(v.fuStart) : '',
      sources: String(v.fuSources || '').split(',').map(function(x){ return x.trim().toLowerCase(); }).filter(Boolean)
    };
    var changed = JSON.stringify(cfg) !== JSON.stringify(_fuCfgState.cfg);
    _fuCfgState.cfg = (cfg.days.length || Object.keys(off).length || cfg.start || cfg.sources.length) ? cfg : null;
    _fuCfgState.loaded = true;
    if (changed && _fuCfgState.cfg) { try { checkDataDaoRenewSchedules(); } catch(e){} }
  } catch(e) { console.warn('_fuClientCfgLoad', e); _fuCfgState.loaded = true; }
  _fuCfgState.loading = false;
}

function checkDataDaoRenewSchedules() {
  var now = new Date();
  var curYear = now.getFullYear();
  var curMonth = now.getMonth() + 1;

  // Các mốc nhắc: [{days | months, label}] — mặc định 7/14 ngày + 1/2 tháng như cũ; nếu admin đã cấu hình
  // (bảng mẫu tin hỏi thăm + công tắc từng mốc fuOffDays + fuStart/fuSources) thì theo cấu hình đó (P2b).
  var cfg = _fuClientCfgGet();
  var MILESTONES = [
    { days: 7,  label: 'CS +7 ngày' },
    { days: 14, label: 'CS +14 ngày' },
    { months: 1, label: 'CS +1 tháng' },
    { months: 2, label: 'CS +2 tháng' },
  ];
  var START_ISO = '2026-05-01', EXTRA_SRC = null;
  if (cfg) {
    MILESTONES = _fuMilestonesFromCfg(cfg);
    if (cfg.start) START_ISO = cfg.start;
    if (cfg.sources && cfg.sources.length) EXTRA_SRC = cfg.sources;
  }

  if (typeof allCustomers === 'undefined') return;

  var _daoDeleted = loadLS('ome_dao_deleted') || {};
  var daoExclude = loadLS('ome_dao_exclude') || {};
  var validAutoIds = {}; // tập ID hợp lệ theo quy tắc HIỆN TẠI — dùng để dọn rác bên dưới

  allCustomers.forEach(function(c) {
    if (daoExclude[c.phone]) return; // Khách đã bị bỏ lịch auto
    // P2b: khách Zalo đã chặn / ngừng hoạt động -> không sinh việc mốc (khớp lộ trình, quy tắc hỏi thăm)
    var _zs = String(c.zaloStatus || (careData && careData[c.phone] && careData[c.phone].zalo) || '');
    if (_zs === 'Chặn' || _zs === 'Zalo ngừng hd') return;
    c.orders.forEach(function(o) {
      // P2b: đơn hoàn / hủy không phải khách thật sự mua -> không hỏi thăm (trùng danh sách loại của Pos: da hoan, dang hoan, huy)
      var _st = (typeof _foldVi === 'function' ? _foldVi(String(o.status || '')) : String(o.status || '')).toLowerCase().trim();
      if (_st === 'da hoan' || _st === 'dang hoan' || _st === 'huy' || _st === 'da huy') return;
      var isDao  = _isDataDaoRenew(o.source);
      var isLead = EXTRA_SRC ? _fuSrcMatch(o.source, EXTRA_SRC) : _isNewLeadSource(o.source);
      if (!isDao && !isLead) return;

      // Chuẩn hoá năm/tháng của đơn
      var oYear  = o.year  || (o.date instanceof Date ? o.date.getFullYear()  : 0);
      var oMonth = o.month || (o.date instanceof Date ? o.date.getMonth() + 1 : 0);
      // Normalize năm 2 chữ số (26 → 2026)
      if (oYear > 0 && oYear < 100) oYear = 2000 + +oYear;
      oYear = +oYear; oMonth = +oMonth;

      // Xác định ngày gốc của đơn — LUON uu tien orderDate (Ngay tao, on dinh, khong doi khi
      // don chuyen trang thai hoan thanh). Fallback ve o.date/oYear+oMonth chi de tuong thich
      // nguoc voi ban backend cu (truoc khi co field orderDate) — nen cap nhat GAS som de tranh
      // dung nhanh du lieu cu qua fallback nay.
      var baseDate = '';
      var _oDateObj = _parseFlexDate(o.orderDate) || _parseFlexDate(o.date);
      if (_oDateObj) {
        baseDate = _ymd(_oDateObj);
      } else if (oYear && oMonth) {
        // Không có ngày cụ thể → dùng ngày 1 của tháng làm fallback
        baseDate = oYear + '-' + String(oMonth).padStart(2,'0') + '-01';
      }
      if (!baseDate) return;

      // ── Điều kiện áp dụng theo nguồn ──
      if (isDao) {
        // Data Đảo Renew: chỉ giữ auto cho đơn tháng 6/2026 (đã bỏ quy tắc theo tháng hiện tại)
        if (!(oYear === 2026 && oMonth === 6)) return;
      } else {
        // landipage/messenger/capture/web: áp dụng từ tháng 5/2026 trở đi
        if (baseDate < START_ISO) return;
      }

      var srcTag = isDao ? ' (Data Đảo)' : '';

      MILESTONES.forEach(function(m) {
        var targetDate = m.months
          ? _addDateMonths(baseDate, m.months)
          : (m.days ? _addDateDays(baseDate, m.days) : baseDate);

        // ID duy nhất theo phone + ngày đơn + mốc → tránh tạo trùng
        var autoId = 'dao_' + c.phone + '_' + baseDate + '_' + (m.days != null ? m.days : ('m'+m.months));
        validAutoIds[autoId] = true; // hợp lệ theo quy tắc hiện tại — giữ lại khi dọn rác

        // Đã bị CS xóa tay → không tạo lại
        if (_daoDeleted[autoId]) return;
        var exists = schedules.find(function(x){ return x.id === autoId; });
        if (exists) return;
        // P2b: 1 việc/khách/ngày — nhiều đơn rơi cùng 1 ngày mốc thì chỉ tạo 1 việc (tránh nhắc trùng 1 khách)
        if (schedules.some(function(x){ return x.autoDao && !x.done && x.phone === c.phone && x.date === targetDate; })) return;

        schedules.push(Object.assign({
          id:       autoId,
          phone:    c.phone,
          type:     'cs',
          date:     targetDate,
          note:     m.label + srcTag + ' · Đơn ' + baseDate,
          done:     false,
          autoDao:  true
        }, _remOwnerStamp()));
      });
    });
  });

  // ── Dọn rác: mốc auto (autoDao=true, chưa done) không còn hợp lệ theo quy tắc hiện tại ──
  // (vd sinh ra từ trước khi quy tắc bị siết lại, hoặc đơn hàng gốc không còn nằm trong cửa sổ
  // ngày áp dụng) → xóa khỏi 'ome_sched'. Lịch CS tự đặt tay và các mốc đã done được giữ nguyên.
  var beforeCount = schedules.length;
  schedules = schedules.filter(function(x) {
    if (!x || !x.autoDao || x.done) return true;
    return !!validAutoIds[x.id];
  });
  var removedCount = beforeCount - schedules.length;

  saveLS('ome_sched', schedules);
  if (typeof updateSchedBadges === 'function') updateSchedBadges();
  if (removedCount > 0) {
    if (typeof renderScheduleTab === 'function') renderScheduleTab();
    if (typeof renderOverdueTab === 'function') renderOverdueTab();
  }
  try { syncAutoHenToCareData(); } catch(e){ console.warn('syncAutoHen', e); }
}

function syncAutoHenToCareData() {
  if (typeof careData === 'undefined' || !careData) return 0;
  var todayStr = _ymd(new Date());

  // Gom mốc auto sắp tới (chưa done, ngày >= hôm nay) theo phone → lấy sớm nhất
  var byPhone = {};
  (typeof schedules !== 'undefined' ? schedules : []).forEach(function(x){
    if (!x || !x.autoDao || x.done) return;
    if (!x.date || x.date < todayStr) return;
    var cur = byPhone[x.phone];
    if (!cur || x.date < cur.date) byPhone[x.phone] = x;
  });

  // Xét union: các phone có mốc auto + các phone đang mang ô Hẹn do auto ghi
  var phones = {};
  Object.keys(byPhone).forEach(function(p){ phones[p] = 1; });
  Object.keys(careData).forEach(function(p){
    var n = (careData[p] && careData[p].schedHenNote) || '';
    if (n.indexOf(AUTO_HEN_TAG) === 0) phones[p] = 1;
  });

  var changed = [];
  Object.keys(phones).forEach(function(phone){
    var care = careData[phone] || {};
    var curNote = care.schedHenNote || '';
    var isAuto  = curNote.indexOf(AUTO_HEN_TAG) === 0;
    // Tôn trọng Hẹn mua đặt tay: có ngày + không phải auto → bỏ qua
    if (care.schedHen && !isAuto) return;

    var next = byPhone[phone];
    if (next) {
      var newNote = AUTO_HEN_TAG + ' · ' + (next.note || 'Lịch CS');
      if (care.schedHen !== next.date || curNote !== newNote) {
        care.schedHen = next.date;
        care.schedHenNote = newNote;
        careData[phone] = care;
        changed.push(phone);
      }
    } else if (isAuto) {
      // Không còn mốc auto sắp tới → dọn ô Hẹn auto cũ
      care.schedHen = '';
      care.schedHenNote = '';
      careData[phone] = care;
      changed.push(phone);
    }
  });

  // Đẩy các thay đổi lên GAS (gom batch) → CareData → extension đọc được
  if (changed.length && typeof queueCareSync === 'function') {
    changed.forEach(function(p){ queueCareSync(p); });
  }
  return changed.length;
}

function syncRemindType(val) {
  const inp = document.getElementById('remind-type-text');
  if (!inp) return;
  if (val === '__custom__') { inp.value = ''; inp.focus(); }
  else { const t = SCHED_TYPES.find(function(x){ return x.key===val; }); if (t) inp.value = t.label; }
}

function toggleRemindAuto() {
  const chk = document.getElementById('remind-auto-chk');
  const chip = document.getElementById('remind-auto-chip');
  const datePick = document.getElementById('remind-date-pick');
  if (!chk || !datePick) return;
  if (chk.checked) {
    chip && chip.classList.add('active');
    const d = new Date(); d.setMonth(d.getMonth()+1);
    datePick.value = _ymd(d);
    datePick.style.opacity = '.5';
    datePick.readOnly = true;
  } else {
    chip && chip.classList.remove('active');
    datePick.value = _ymd(new Date());
    datePick.style.opacity = '';
    datePick.readOnly = false;
  }
}

function addCustomRemind(phone) {
  const typeText = (document.getElementById('remind-type-text')?.value||'').trim();
  const typeSel  = document.getElementById('remind-type-sel')?.value || 'custom';
  const date     = document.getElementById('remind-date-pick')?.value || '';
  const note     = (document.getElementById('remind-note')?.value||'').trim();
  if (!date) { toast('Vui lòng chọn ngày nhắc hẹn'); return; }
  let typeKey = (typeSel === '__custom__') ? 'custom' : typeSel;
  const labelFinal = typeText || (SCHED_TYPES.find(function(x){ return x.key===typeKey; })?.label) || 'Nhắc hẹn';
  schedules.push(Object.assign({
    id: Date.now()+'_cr'+Math.random().toString(36).slice(2),
    phone: phone, type: typeKey,
    customLabel: typeText || null,
    date: date, note: note || labelFinal,
    done: false
  }, _remOwnerStamp()));
  saveLS('ome_sched', schedules);
  saveLS('ome_schedules', schedules);
  _touchCare(phone); saveLS('ome_care', careData);
  logAudit('sched', phone, '', 'Thêm lịch nhắc "' + labelFinal + '" · ' + date);
  if (typeof gsUrl !== 'undefined' && gsUrl) queueCareSync(phone);
  updateSchedBadges();
  const ni = document.getElementById('remind-note'); if(ni) ni.value='';
  const chk = document.getElementById('remind-auto-chk');
  if (chk && chk.checked) { chk.checked=false; toggleRemindAuto(); }
  toast('✓ Đã thêm lịch "' + labelFinal + '" · ' + date);
}

function saveCareSchedules(phone, opts) {
  const _quiet = !!(opts && opts.quiet);   // tự lưu: không toast; không đổi gì thì bỏ qua (khỏi ghi nhật ký/gửi máy chủ thừa)
  const existing = careData[phone] || {};
  const _schedSig = function (o) { return JSON.stringify([o.schedGoi, o.schedGoiNote, o.schedSP, o.schedSPNote, o.schedCS, o.schedCSNote, o.schedHen, o.schedHenNote].map(function (x) { return x || ''; })); };
  const _before = _schedSig(existing);
  careData[phone] = {
    ...existing,
    schedGoi: document.getElementById('sched-goi-date')?.value || '',
    schedGoiNote: document.getElementById('sched-goi-note')?.value || '',
    schedSP: document.getElementById('sched-sp-date')?.value || '',
    schedSPNote: document.getElementById('sched-sp-note')?.value || '',
    schedCS: document.getElementById('sched-cs-date')?.value || '',
    schedCSNote: document.getElementById('sched-cs-note')?.value || '',
    schedHen: document.getElementById('sched-hen-date')?.value || '',
    schedHenNote: document.getElementById('sched-hen-note')?.value || '',
  };
  // Also auto-add to schedules list
  const schedFields = [
    {dateKey:'schedGoi', noteKey:'schedGoiNote', type:'goi'},
    {dateKey:'schedSP', noteKey:'schedSPNote', type:'sp'},
    {dateKey:'schedCS', noteKey:'schedCSNote', type:'cs'},
    {dateKey:'schedHen', noteKey:'schedHenNote', type:'hen'},
  ];
  for (const f of schedFields) {
    const d = careData[phone][f.dateKey];
    if (d) {
      // Remove existing sched of same type for this phone (avoid duplicates)
      const idx = schedules.findIndex(x=>x.phone===phone&&x.type===f.type&&!x.done);
      if (idx >= 0) schedules.splice(idx, 1);
      schedules.push(Object.assign({id:Date.now()+'_'+f.type, phone, type:f.type, date:d, note:careData[phone][f.noteKey]||'', done:false}, _remOwnerStamp()));
    }
  }
  if (_quiet && _schedSig(careData[phone]) === _before) { if (typeof _dpAutoMark_ === 'function') _dpAutoMark_('✓ Đã lưu ' + _dpHm_()); return; }
  saveLS('ome_care', careData);
  saveLS('ome_schedules', schedules);
  saveLS('ome_sched', schedules);
  _touchCare(phone);
  logAudit('sched', phone, '', 'Cập nhật lịch hẹn nhanh');
  updateSchedBadges();
  // Cập nhật ngay panel "Nhắc hẹn" (không chờ chu kỳ làm mới 60s)
  if (typeof renderReminderPanel === 'function') renderReminderPanel();
  if (gsUrl) { queueCareSync(phone); if (!_quiet) toast('✓ Đã lưu lịch hẹn'); }
  else if (!_quiet) toast('✓ Đã lưu lịch hẹn (local)');
  if (typeof _dpAutoMark_ === 'function') _dpAutoMark_('✓ Đã lưu ' + _dpHm_());
}



function quickSched(phone) {
  const type = document.getElementById('qs-type').value;
  const date = document.getElementById('qs-date').value;
  const note = document.getElementById('qs-note').value.trim();
  if (!date) { toast('Vui lòng chọn ngày'); return; }
  schedules.push(Object.assign({id: Date.now()+'_'+Math.random().toString(36).slice(2), phone, type, date, note, done:false}, _remOwnerStamp()));
  saveLS('ome_sched', schedules);
  _touchCare(phone); saveLS('ome_care', careData);
  logAudit('sched', phone, '', `Thêm lịch "${schedTypeLabel(type)}" · ${date}`);
  if (gsUrl) queueCareSync(phone);
  updateSchedBadges();
  toast('✓ Đã thêm lịch hẹn');
}

function _toggleAddOrderForm() {
  const el = document.getElementById('add-order-form');
  if (!el) return;
  const opening = el.style.display === 'none';
  el.style.display = opening ? 'block' : 'none';
  // Khi MO form: neu KH nay den tu nguon "Chăm sóc" (da luu tai khoan qua Pancake AI/Zalo AI/
  // nut "+ Thêm KH mới") thi dien san Nguon = "Chăm sóc" cho CS khoi phai go tay.
  // CS van co the sua lai o nay neu don thuc te den tu nguon khac.
  if (opening) {
    try {
      const srcEl = document.getElementById('mo-source');
      const lead = (typeof currentPhone !== 'undefined' && currentPhone && typeof careLeads !== 'undefined' && careLeads)
        ? careLeads[currentPhone] : null;
      if (srcEl && !srcEl.value && lead && lead.cs) srcEl.value = 'Chăm sóc';
    } catch(e){}
  }
}

// ═══════════════════════════════════════════════════════
//  THÊM KH / ĐƠN MỚI NHANH (CS) — chỉ bắt buộc Tên, SĐT, Ghi chú.
//  Nếu SĐT chưa có trong hệ thống -> tự tạo khách hàng mới (giống cơ chế
//  CareData.name đã có sẵn cho "khách mới chưa có đơn hàng nào").
//  Sản phẩm/doanh thu (đơn hàng thật) điền sau trong trang chi tiết khách.
// ═══════════════════════════════════════════════════════
// ── Các nhóm CHỌN NHIỀU của form "Thêm KH / Đơn mới" (Duyên 2026-12-05): Nhu cầu · Vị trí đeo · Vật phẩm quan tâm ──
// Danh sách lựa chọn lưu CHUNG cả team ở Settings (khoá quickAddOpts, JSON {nhuCau:[],viTriDeo:[],vatPham:[]}) + cache localStorage 'ome_qa_opts'; Duyên tự thêm lựa chọn
// ngay trong form (nút ＋ Thêm; gõ nhiều mục cách nhau dấu phẩy). Chỉ admin được XOÁ lựa chọn (✎). Giá trị đã chọn lưu cho khách dạng chuỗi ngăn cách ' | '.
// Các hàm _qa*_ thuần (không đụng DOM) để test bằng Node: tools/test-quickadd-opts.js.
var _QA_SEP_ = ' | ';
var _QA_GROUPS_ = [
  { key: 'nhuCau',   label: 'Nhu cầu của khách', hint: 'chọn nhiều' },
  { key: 'viTriDeo', label: 'Vị trí đeo',        hint: 'chọn nhiều' },
  { key: 'vatPham',  label: 'Vật phẩm quan tâm', hint: 'chọn nhiều' }
];
// nhuCau CHƯA được Duyên liệt kê → 6 mục dưới là gợi ý tạm, Duyên sửa/xoá/thêm ngay trong form.
var _QA_DEFAULTS_ = {
  nhuCau:   ['Tài lộc', 'Bình an', 'Sức khỏe', 'Tình duyên', 'Công danh', 'Làm quà tặng'],
  viTriDeo: ['Nhẫn', 'Lắc', 'Vòng cổ', 'Chuỗi'],
  vatPham:  ['Tỳ hưu', 'Hồ ly', 'Nhẫn kim hút tiền', 'Nhẫn tour']
};
var _qaOpts_ = null, _qaSel_ = { nhuCau: [], viTriDeo: [], vatPham: [] }, _qaEdit_ = false, _qaSrcCache_ = { n: -1, list: [] };
function _qaMergeOpts_(stored){   // stored hỏng/thiếu nhóm/nhóm rỗng → dùng mặc định của nhóm đó; bỏ trùng (không phân biệt hoa thường) và ô trống
  var out = {};
  _QA_GROUPS_.forEach(function(g){
    var src = (stored && Array.isArray(stored[g.key]) && stored[g.key].length) ? stored[g.key] : _QA_DEFAULTS_[g.key], seen = {}, arr = [];
    src.forEach(function(x){ x = String(x == null ? '' : x).trim(); var k = x.toLowerCase(); if (x && !seen[k]) { seen[k] = 1; arr.push(x); } });
    out[g.key] = arr.length ? arr : _QA_DEFAULTS_[g.key].slice();
  });
  return out;
}
function _qaAddToList_(list, text){   // "Tỳ hưu, Hồ ly" → thêm từng mục chưa có; trả {list, added[]}
  var arr = (list || []).slice(), have = {}, added = [];
  arr.forEach(function(x){ have[String(x).toLowerCase()] = 1; });
  String(text || '').split(/[,;\n]/).forEach(function(x){ x = x.trim(); var k = x.toLowerCase(); if (x && !have[k]) { have[k] = 1; arr.push(x); added.push(x); } });
  return { list: arr, added: added };
}
function _qaJoin_(arr){ return (arr || []).map(function(x){ return String(x).trim(); }).filter(Boolean).join(_QA_SEP_); }
function _qaSplit_(str){ return String(str || '').split(_QA_SEP_.trim()).map(function(x){ return x.trim(); }).filter(Boolean); }
function _qaOptsGet_(){ if (!_qaOpts_) _qaOpts_ = _qaMergeOpts_(typeof loadLS === 'function' ? loadLS('ome_qa_opts') : null); return _qaOpts_; }
async function _qaOptsPull_(){   // lấy bản chung của team từ Settings (không chặn mở form); có thay đổi thì vẽ lại
  if (typeof gsUrl === 'undefined' || !gsUrl) return;
  try {
    var r = await fetch(gsUrl + '?action=getSetting&key=quickAddOpts', { redirect: 'follow' });
    var d = await r.json();
    if (d && d.value) {
      var merged = _qaMergeOpts_(JSON.parse(d.value));
      if (JSON.stringify(merged) !== JSON.stringify(_qaOptsGet_())) { _qaOpts_ = merged; saveLS('ome_qa_opts', merged); _qaRender_(); }
    }
  } catch (e) {}
}
async function _qaOptsSave_(){
  saveLS('ome_qa_opts', _qaOpts_);
  if (typeof gsUrl === 'undefined' || !gsUrl) return;
  try { await fetch(gsUrl, { method: 'POST', redirect: 'follow', body: JSON.stringify({ action: 'setSetting', key: 'quickAddOpts', value: JSON.stringify(_qaOpts_) }) }); }
  catch (e) { if (typeof toast === 'function') toast('⚠ Đã lưu trên máy này nhưng chưa đồng bộ được danh sách lựa chọn lên hệ thống'); }
}
function _qaIsAdmin_(){ try { return (typeof _authAccount !== 'undefined' && _authAccount && _authAccount.role === 'admin') || (typeof _bootstrapAdmin !== 'undefined' && !!_bootstrapAdmin); } catch (e) { return false; } }
function _qaRender_(){
  var box = document.getElementById('qa-groups'); if (!box) return;
  var o = _qaOptsGet_(), adm = _qaIsAdmin_();
  box.innerHTML = _QA_GROUPS_.map(function(g){
    var chips = o[g.key].map(function(name, i){
      var on = _qaSel_[g.key].indexOf(name) >= 0;
      var st = 'display:inline-flex;align-items:center;gap:4px;padding:4px 10px;border-radius:14px;font-size:12.5px;cursor:pointer;user-select:none;border:1px solid ' + (on ? 'var(--accent,#7c3aed)' : 'var(--border)') + ';background:' + (on ? 'var(--accent-bg,#ede9fe)' : 'var(--surface)') + ';color:' + (on ? 'var(--accent,#6d28d9)' : 'inherit') + ';font-weight:' + (on ? '600' : '400');
      return '<span style="' + st + '" onclick="_qaToggle_(\'' + g.key + '\',' + i + ')">' + (on ? '✓ ' : '') + esc(name) +
        (_qaEdit_ && adm ? '<b title="Xoá lựa chọn này" style="color:#dc2626;margin-left:2px" onclick="event.stopPropagation();_qaRemove_(\'' + g.key + '\',' + i + ')">×</b>' : '') + '</span>';
    }).join('');
    return '<div style="margin-bottom:10px"><div class="form-label" style="display:flex;justify-content:space-between;align-items:center"><span>' + esc(g.label) + ' <span style="font-weight:400;color:var(--muted)">(' + g.hint + ')</span></span>' +
      '<span style="font-weight:400;font-size:12px"><a href="#" onclick="_qaAdd_(\'' + g.key + '\');return false" style="color:var(--accent,#6d28d9);text-decoration:none">＋ Thêm</a>' +
      (adm ? ' · <a href="#" onclick="_qaEdit_=!_qaEdit_;_qaRender_();return false" style="color:var(--muted);text-decoration:none">' + (_qaEdit_ ? 'Xong' : '✎ Sửa') + '</a>' : '') + '</span></div>' +
      '<div style="display:flex;flex-wrap:wrap;gap:6px">' + chips + '</div></div>';
  }).join('');
}
function _qaToggle_(g, i){
  var name = _qaOptsGet_()[g][i]; if (name === undefined) return;
  var k = _qaSel_[g].indexOf(name);
  if (k >= 0) _qaSel_[g].splice(k, 1); else _qaSel_[g].push(name);
  _qaRender_();
}
function _qaAdd_(g){
  var txt = prompt('Thêm lựa chọn mới (nhiều mục cách nhau dấu phẩy):', ''); if (txt === null) return;
  var r = _qaAddToList_(_qaOptsGet_()[g], txt);
  if (!r.added.length) { if (typeof toast === 'function') toast(String(txt).trim() ? 'Lựa chọn này đã có rồi' : 'Chưa nhập gì'); return; }
  _qaOpts_[g] = r.list;
  r.added.forEach(function(x){ _qaSel_[g].push(x); });   // thêm xong tự chọn luôn cho khách đang nhập
  _qaRender_(); _qaOptsSave_();
}
function _qaRemove_(g, i){
  if (!_qaIsAdmin_()) return;
  var name = _qaOptsGet_()[g][i]; if (name === undefined) return;
  if (!confirm('Xoá lựa chọn "' + name + '"? (khách đã lưu trước đó vẫn giữ nguyên chữ này)')) return;
  _qaOpts_[g].splice(i, 1);
  if (!_qaOpts_[g].length) _qaOpts_[g] = _QA_DEFAULTS_[g].slice();
  var k = _qaSel_[g].indexOf(name); if (k >= 0) _qaSel_[g].splice(k, 1);
  _qaRender_(); _qaOptsSave_();
}
function _qaFillSources_(){   // CÙNG danh sách nguồn với form "Thêm đơn hàng" (nguồn các đơn đã có); chỉ dựng lại khi số khách đổi
  var dl = document.getElementById('qa-source-list'); if (!dl) return;
  if (typeof allCustomers !== 'undefined' && _qaSrcCache_.n !== allCustomers.length) {
    var set = {}; allCustomers.forEach(function(cx){ (cx.orders || []).forEach(function(o){ if (o && o.source) set[o.source] = 1; }); });
    _qaSrcCache_ = { n: allCustomers.length, list: Object.keys(set).sort() };
  }
  dl.innerHTML = _qaSrcCache_.list.map(function(x){ return '<option value="' + esc(x) + '">'; }).join('');
}
function _qaInfoLineHtml_(lead){   // dòng chỉ-đọc ở trang chi tiết khách: Nguồn / Nhu cầu / Vị trí đeo / Vật phẩm (chỉ hiện mục có giá trị)
  if (!lead) return '';
  var parts = [['Nguồn', lead.source], ['Nhu cầu', lead.nhuCau], ['Vị trí đeo', lead.viTriDeo], ['Vật phẩm quan tâm', lead.vatPham]].filter(function(x){ return x[1]; });
  if (!parts.length) return '';
  return '<div class="form-row" style="font-size:12px;line-height:1.7">' + parts.map(function(x){
    return '<div><span style="color:var(--muted)">' + x[0] + ':</span> <b>' + esc(x[0] === 'Nguồn' ? x[1] : _qaSplit_(x[1]).join(', ')) + '</b></div>';
  }).join('') + '</div>';
}
function openQuickAddModal(){
  const m = document.getElementById('quick-add-modal');
  if (m) m.style.display = 'flex';
  ['qa-name','qa-phone','qa-page','qa-source','qa-note'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  _qaSel_ = { nhuCau: [], viTriDeo: [], vatPham: [] }; _qaEdit_ = false;
  _qaFillSources_(); _qaRender_(); _qaOptsPull_();
  setTimeout(() => { const el = document.getElementById('qa-name'); if (el) el.focus(); }, 50);
}
function closeQuickAddModal(){
  const m = document.getElementById('quick-add-modal');
  if (m) m.style.display = 'none';
}
async function submitQuickAddCustomer(){
  const name  = (document.getElementById('qa-name').value || '').trim();
  const phoneRaw = (document.getElementById('qa-phone').value || '').trim();
  const note  = (document.getElementById('qa-note').value || '').trim();
  const pageEl = document.getElementById('qa-page');
  const pageVal = pageEl ? (pageEl.value || '').trim() : '';   // page/fanpage khách đến từ (không bắt buộc)
  const srcEl = document.getElementById('qa-source');
  const sourceVal = srcEl ? (srcEl.value || '').trim() : '';
  const nhuCauVal = _qaJoin_(_qaSel_.nhuCau), viTriVal = _qaJoin_(_qaSel_.viTriDeo), vatPhamVal = _qaJoin_(_qaSel_.vatPham);   // không chọn gì → '' → GIỮ giá trị đã lưu của khách (như Page)
  if (!name)  { toast('Vui lòng nhập tên khách hàng'); return; }
  if (!phoneRaw) { toast('Vui lòng nhập số điện thoại'); return; }
  if (!note)  { toast('Vui lòng nhập ghi chú'); return; }
  const phone = normPhone(phoneRaw);
  if (!phone) { toast('Số điện thoại không hợp lệ'); return; }

  const isNewCustomer = !allCustomers.find(x => x.phone === phone);
  const existingLead = careLeads[phone] || {};
  const existingCare = careData[phone] || {};
  const userName = (typeof currentUser !== 'undefined' && currentUser && currentUser.name) ? currentUser.name : 'CS';

  // Ghi chú lưu dạng lịch sử [{text,user,time}] — dùng CHUNG 1 lịch sử với ô "Ghi chú CS" ở
  // trang chi tiết (đọc từ careData), để không mất ghi chú cũ dù KH đã có sẵn đơn ở DT tổng.
  const noteArr = _parseNotes(existingCare.note || existingLead.note || '');
  noteArr.unshift({ text: note, user: userName, time: _fmtNoteTime(new Date()) });
  const mergedNoteStr = _notesToStr(noteArr);

  // 1) Ghi vào CareData (nguồn hiển thị chính: Ghi chú CS ở trang chi tiết, danh sách khách,
  //    đồng bộ lịch sử tin nhắn Pancake/Zalo AI...) — để KH này (dù mới hay đã có đơn ở DT
  //    tổng) đều thấy ngay ghi chú khi mở danh sách/trang chi tiết.
  careData[phone] = Object.assign({}, existingCare, {
    name: existingCare.name || name,
    note: mergedNoteStr,
    cs: existingCare.cs || userName
  });
  _touchCare(phone);
  saveLS('ome_care', careData);

  // 2) Đồng thời vẫn ghi vào sheet RIÊNG "KH Chăm sóc mới" để phục vụ Báo cáo D (tách riêng,
  //    không gộp vào báo cáo doanh số A/B/C) — không đổi so với trước.
  //    Trường `cs` ở đây CHÍNH LÀ "sale phụ trách" của số mới này: số nào sale tự thêm thì sale
  //    đó phụ trách (xem _buildCsSet_ — nó đọc careLeads[phone].cs), nên với SỐ MỚI luôn gán
  //    tài khoản đang thêm; chỉ giữ lại giá trị cũ khi số này đã từng được ai đó thêm trước đó.
  careLeads[phone] = {
    name: existingLead.name || name,
    note: mergedNoteStr,
    cs: existingLead.cs || userName,
    createdAt: existingLead.createdAt || new Date().toISOString(),
    page: pageVal || existingLead.page || '',   // để trống thì giữ page đã lưu trước đó
    source: sourceVal || existingLead.source || '',
    nhuCau: nhuCauVal || existingLead.nhuCau || '',
    viTriDeo: viTriVal || existingLead.viTriDeo || '',
    vatPham: vatPhamVal || existingLead.vatPham || ''
  };
  saveLS('ome_care_leads', careLeads);

  buildCustomers();
  const _c = allCustomers.find(x => x.phone === phone);
  if (_c) _c._lastActionDate = Date.now();
  if (typeof applyFilters === 'function') applyFilters();
  logAudit('order_manual', phone, '', 'Thêm KH/Đơn nhanh (nguồn Chăm sóc): ' + name + (note ? (' · ' + note) : '') + (sourceVal ? (' · Nguồn: ' + sourceVal) : '') + (nhuCauVal ? (' · Nhu cầu: ' + nhuCauVal) : '') + (viTriVal ? (' · Vị trí đeo: ' + viTriVal) : '') + (vatPhamVal ? (' · Vật phẩm: ' + vatPhamVal) : ''));
  closeQuickAddModal();
  toast(isNewCustomer ? '✓ Đã thêm khách hàng mới (nguồn: Chăm sóc)' : '✓ Đã ghi chú thêm cho khách có sẵn');
  openDp(phone);

  // Đồng bộ CareData qua hàng đợi CHUNG (gộp cùng các thay đổi khác của KH này, tránh ghi đè
  // chéo với các thao tác khác đang chờ đồng bộ) + ghi thêm vào sheet riêng cho Báo cáo D.
  if (gsUrl) {
    queueCareSync(phone);
    try {
      await fetch(gsUrl, { method:'POST', redirect:'follow',
        body: JSON.stringify({ action:'addCareLead', phone, name: careLeads[phone].name, note: careLeads[phone].note, cs: careLeads[phone].cs, page: careLeads[phone].page || '',
          source: careLeads[phone].source || '', nhuCau: careLeads[phone].nhuCau || '', viTriDeo: careLeads[phone].viTriDeo || '', vatPham: careLeads[phone].vatPham || '' }) });
    } catch(e) { console.warn('addCareLead sync error:', e.message); }
  }
}

async function addManualOrder(phone) {
  const product = (document.getElementById('mo-product').value||'').trim();
  const revenue = parseFloat(document.getElementById('mo-revenue').value||0)||0;
  const date    = document.getElementById('mo-date').value;
  const rawSource = (document.getElementById('mo-source').value||'').trim();
  const detail  = (document.getElementById('mo-detail').value||'').trim();
  if (!date) { toast('Vui lòng chọn ngày đặt'); return; }
  if (!revenue) { toast('Vui lòng nhập doanh thu'); return; }

  const c = allCustomers.find(x=>x.phone===phone);
  if (!c) { toast('Không tìm thấy khách hàng'); return; }

  const d = new Date(date);
  const yr = d.getFullYear();
  const mo = d.getMonth()+1;

  // ── KH da duoc luu qua Pancake AI / Zalo AI / nut "+ Them KH mua moi" (co trong careLeads) ──
  // Theo yeu cau: sau nay CS them don cho nhung KH nay thi don PHAI hien:
  //   - Nguon  = "Chăm sóc"
  //   - Nguoi cham soc / CS phu trach = dung ten tai khoan da luu luc them KH (careLeads[phone].cs),
  //     KHONG lay theo nguoi dang bam them don (co the la admin/CS khac dang len don ho).
  const lead = (typeof careLeads !== 'undefined' && careLeads) ? careLeads[phone] : null;
  const leadCS = lead && lead.cs ? String(lead.cs).trim() : '';

  const enteredBy = (typeof currentUser !== 'undefined' && currentUser && currentUser.name) ? currentUser.name : '';
  // Nguon: KH nguon "Chăm sóc" -> luon ghi "Chăm sóc" (tru khi CS co chu dong go nguon khac vao o).
  const source = leadCS ? (rawSource || 'Chăm sóc') : rawSource;
  // CS phu trach: uu tien nguoi da luu tai khoan tren Pancake/Zalo AI; neu khong co moi lui ve
  // quy uoc cu "CS phu trach = nguoi len don".
  const cs = leadCS || enteredBy || (careData[phone]&&careData[phone].cs) || _latestOrderCS(c.orders) || '';
  // CS cham soc: giu nguyen nguoi dang cham neu da co, chua co thi gan luon cho nguoi len don.
  const careCS = leadCS || (careData[phone]&&careData[phone].cs) || enteredBy || cs;

  const newOrder = {
    date: d, year: yr, month: mo,
    cs, source, revenue, product: guessProduct(detail||product),
    productDetail: detail||product, status: c._rawStatus||'', zalo: c._rawZalo||'', note: ''
  };

  c.orders.push(newOrder);
  c._keys = c._keys||new Set();
  c._keys.add(`${phone}_${yr}_${mo}_${revenue}`);

  // Recompute totals
  c.totalRevenue = _custRev_(c);
  c.hangKey = _hangKeyOf_(c.totalRevenue); c.hang = HANG_LABEL[c.hangKey];
  c.totalOrders  = _custOrderCount_(c);
  c.brands = new Set(c.orders.map(o=>o.product).filter(Boolean));
  c.renewOrders = c.orders.filter(o=>RENEW_SOURCES.includes(s(o.source).toLowerCase())).length;

  // KH nguon "Chăm sóc": chot luon CS cham soc = tai khoan da luu tren Pancake/Zalo AI, de
  // cot "CS chăm sóc" o danh sach + bo loc hien dung ngay, khong phai doi dong bo vong sau.
  if (leadCS) {
    careData[phone] = Object.assign({}, careData[phone]||{}, { cs: leadCS });
    try { _touchCare(phone); } catch(e){}
    saveLS('ome_care', careData);
    c.careCS = leadCS;
    c.careCSSet = new Set(splitMulti_(leadCS, ','));
  }

  logAudit('order_manual', phone, '', `Thêm đơn thủ công: ${product||detail} · ${revenue} · ${date}`);

  // Tự động thêm lịch chăm sóc nếu CS tích checkbox
  const autoSched = document.getElementById('mo-auto-sched');
  if (autoSched && autoSched.checked) {
    const MILESTONES = [
      { days: 7,  label: 'CS +7 ngày' },
      { days: 14, label: 'CS +14 ngày' },
      { months: 1, label: 'CS +1 tháng' },
      { months: 2, label: 'CS +2 tháng' },
    ];
    MILESTONES.forEach(function(m) {
      const targetDate = m.months ? _addDateMonths(date, m.months) : _addDateDays(date, m.days);
      const autoId = 'manual_' + phone + '_' + date + '_' + (m.days||('m'+m.months));
      if (!schedules.find(x => x.id === autoId)) {
        schedules.push(Object.assign({
          id: autoId, phone, type: 'cs',
          date: targetDate,
          note: m.label + ' · Đơn ' + date + (product||detail ? ' · '+(product||detail) : ''),
          done: false, autoManual: true
        }, _remOwnerStamp()));
      }
    });
    saveLS('ome_sched', schedules);
    updateSchedBadges();
  }

  if (gsUrl) {
    show('loverlay');
    try {
      const payload = [{
        phone, name: c.name,
        date: d.toISOString(), year: yr, month: mo,
        cs, source, revenue, product: newOrder.product,
        productDetail: newOrder.productDetail,
        status: newOrder.status, zalo: newOrder.zalo, note: '',
        careCS: careCS
      }];
      const r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({action:'saveOrders', orders: payload}) });
      const txt = await r.text();
      let d2; try { d2=JSON.parse(txt); } catch(e){ d2={}; }
      hide('loverlay');
      if (d2.error) toast('Lỗi GSheets: '+d2.error);
      else toast('✓ Đã thêm đơn hàng');
    } catch(e) { hide('loverlay'); toast('Lỗi kết nối GSheets'); }
  } else {
    toast('✓ Đã thêm đơn hàng (chưa cấu hình GSheets)');
  }

  // Refresh panel
  document.getElementById('mo-product').value='';
  document.getElementById('mo-revenue').value='';
  document.getElementById('mo-detail').value='';
  try { checkDataDaoRenewSchedules(); } catch(e){}
  renderTable();
  openDetail(phone, 'hist');
}

function addSched(phone) {
  const type = document.getElementById('new-stype').value;
  const date = document.getElementById('new-sdate').value;
  const note = document.getElementById('new-snote').value.trim();
  if (!date) { toast('Vui lòng chọn ngày'); return; }
  schedules.push(Object.assign({id: Date.now()+'_'+Math.random().toString(36).slice(2), phone, type, date, note, done:false}, _remOwnerStamp()));
  saveLS('ome_sched', schedules);
  _touchCare(phone); saveLS('ome_care', careData);
  logAudit('sched', phone, '', `Thêm lịch "${schedTypeLabel(type)}" · ${date}`);
  if (gsUrl) queueCareSync(phone);
  if (typeof ntNoteMention === 'function') ntNoteMention(phone, note);   // @tag trong ghi chú lịch hẹn -> thông báo (js/39-fn-notify.js)
  updateSchedBadges();
  if (typeof renderReminderPanel === 'function') renderReminderPanel();
  const c = allCustomers.find(x=>x.phone===phone);
  document.getElementById('dp-body').innerHTML = renderSchedTabHtml(c);
  toast('✓ Đã thêm lịch hẹn');
}

function _schedEditToggle(eid) {
  const el = document.getElementById(eid);
  if (el) el.style.display = el.style.display === 'none' ? 'block' : 'none';
}

function _schedEditSave(id, eid, phone, opts) {
  const quiet = !!(opts && opts.quiet), vals = opts && opts.vals;   // quiet = tự lưu: không toast, không vẽ lại tab (giữ ô đang gõ)
  const it = schedules.find(x => x.id === id);
  if (!it) { if (!quiet) toast('Không tìm thấy lịch'); return; }
  const newType = vals ? vals.type : (document.getElementById(eid + '_type')?.value || it.type);
  const newDate = vals ? vals.date : (document.getElementById(eid + '_date')?.value || it.date);
  const newNote = vals ? vals.note : (document.getElementById(eid + '_note')?.value || '').trim();
  if (!newDate) { if (!quiet) toast('Vui lòng chọn ngày'); return; }
  if (quiet && it.type === newType && it.date === newDate && (it.note || '') === newNote) return;   // không đổi gì → khỏi ghi nhật ký/đồng bộ
  it.type = newType;
  it.date = newDate;
  it.note = newNote;
  saveLS('ome_sched', schedules);
  logAudit('sched', phone, '', `Sửa lịch "${schedTypeLabel(newType)}" · ${newDate}`);
  if (gsUrl) queueCareSync(phone);
  updateSchedBadges();
  if (typeof renderReminderPanel === 'function') renderReminderPanel();
  if (quiet) {   // chỉ cập nhật dòng tóm tắt, tab vẽ lại khi bấm "Xong"
    const row = document.getElementById('sm_' + eid), st = SCHED_TYPES.find(x => x.key === newType) || SCHED_TYPES[0];
    if (row) {
      const t = row.querySelector('.sm-type'), d = row.querySelector('.sm-date'), n = row.querySelector('.sm-note'), dot = row.querySelector('.sm-dot');
      if (t) t.textContent = it.customLabel || st.label; if (d) d.textContent = fmtDate(newDate); if (n) n.textContent = newNote || '—'; if (dot) dot.style.background = st.color;
    }
    return;
  }
  const c = allCustomers.find(x => x.phone === phone);
  if (c) document.getElementById('dp-body').innerHTML = renderSchedTabHtml(c);
  toast('✓ Đã cập nhật lịch hẹn');
}
// Tự lưu khi sửa lịch cũ: đổi loại/ngày = lưu ngay; gõ nội dung = lưu sau ~0,7 giây (đọc giá trị NGAY lúc gõ để đóng panel giữa chừng vẫn không mất)
var _schedEditTimers_ = {};
function _schedEditAuto_(id, eid, phone, immediate) {
  const vals = { type: document.getElementById(eid + '_type')?.value, date: document.getElementById(eid + '_date')?.value, note: (document.getElementById(eid + '_note')?.value || '').trim() };
  if (_schedEditTimers_[eid]) clearTimeout(_schedEditTimers_[eid].t);
  const run = function () { delete _schedEditTimers_[eid]; _schedEditSave(id, eid, phone, { quiet: true, vals: vals }); };
  if (immediate) { run(); return; }
  _schedEditTimers_[eid] = { t: setTimeout(run, 700), run: run };
}
function _schedEditDone_(id, eid, phone) {
  const p = _schedEditTimers_[eid]; if (p) { clearTimeout(p.t); p.run(); }
  const c = allCustomers.find(x => x.phone === phone);
  if (c) document.getElementById('dp-body').innerHTML = renderSchedTabHtml(c);
}

function delSched(id) {
  const it = schedules.find(x=>x.id===id);
  // Lịch auto Data Đảo: ghi nhớ id đã xóa để checkDataDaoRenewSchedules KHÔNG tạo lại
  if (it && it.autoDao) {
    var delSet = loadLS('ome_dao_deleted') || {};
    delSet[id] = true;
    saveLS('ome_dao_deleted', delSet);
  }
  schedules = schedules.filter(x=>x.id!==id);
  saveLS('ome_sched', schedules);
  if (it) logAudit('del', it.phone, `${schedTypeLabel(it.type)} · ${it.date}`, 'Đã xóa lịch');
  if (it && gsUrl) queueCareSync(it.phone);
  updateSchedBadges();
  if (typeof renderReminderPanel === 'function') renderReminderPanel();
  const c = allCustomers.find(x=>x.phone===currentPhone);
  if (c) document.getElementById('dp-body').innerHTML = renderSchedTabHtml(c);
  toast('Đã xóa lịch');
}

function closeDp(e) {
  if (window._scDocked && !e && typeof _scUndock === 'function') {   // nút ✕ khi hồ sơ đang gắn cạnh chat: lưu nốt rồi gỡ ngăn, chat chiếm lại toàn bộ chiều rộng
    if (typeof _dpAutoFlush_ === 'function') _dpAutoFlush_(true);
    _scUndock(); return;
  }
  if (!e || e.target===document.getElementById('dp-overlay')) {
    if (typeof _dpAutoFlush_ === 'function') _dpAutoFlush_(true);   // lưu nốt thay đổi chờ lưu rồi vẽ lại danh sách 1 lần
    document.getElementById('dp-overlay').classList.remove('open', 'dp-full');   // lần mở sau luôn thu nhỏ (mặc định)
    _dpFullSync_();
  }
}
// Hồ sơ khách: ⛶ phóng to / 🗗 thu nhỏ; đóng là về thu nhỏ.
function _dpFullSync_() {
  var b = document.getElementById('dp-full-btn'), f = document.getElementById('dp-overlay').classList.contains('dp-full');
  if (b) { b.textContent = f ? '🗗' : '⛶'; b.title = b.ariaLabel = f ? 'Thu nhỏ' : 'Phóng to toàn màn hình'; }
}
function toggleDpFull() { document.getElementById('dp-overlay').classList.toggle('dp-full'); _dpFullSync_(); }

// ═══════════════════════════════════════════════════════
//  STATS + SIDEBAR
// ═══════════════════════════════════════════════════════
function rebuildCareOnCustomers() {
  for (const c of allCustomers) {
    const care = careData[c.phone] || {};
    c.careStatus = care.status || c._rawStatus || '';
    c.zaloStatus = care.zalo  || c._rawZalo  || '';
    c.khStatus   = care.khStatus || '';
    c.nickZalos  = Array.isArray(care.nickZalos) ? care.nickZalos : [];
    c.zaloPhones = Array.isArray(care.zaloPhones) ? care.zaloPhones : [];
    c.careNote   = care.note  || c._rawNote  || '';
    c.custom     = (care.custom && typeof care.custom === 'object') ? care.custom : {};
    c.careCS     = care.cs    || _latestOrderCS(c.orders);
    if (!c.csSet) c.csSet = _buildCsSet_(c.orders, c.phone);
  }
}

function updateStats() {
  const base = scopedCustomers();
  // 1 lượt duyệt thay vì 4 lượt .filter (tier)
  let vip=0, tt=0, tn=0, other=0;
  for (let i=0;i<base.length;i++){
    const t = base[i].tier;
    if (t==='VIP') vip++; else if (t==='Thân thiết') tt++; else if (t==='Tiềm năng') tn++; else if (t==='Chưa bán lại được') other++;
  }
  txt('s-total',fmt(base.length)); txt('s-vip',fmt(vip)); txt('s-tt',fmt(tt)); txt('s-tn',fmt(tn));
  txt('b-all',fmt(base.length)); txt('b-vip',fmt(vip)); txt('b-tt',fmt(tt)); txt('b-tn',fmt(tn));
  txt('b-other',fmt(other));
}
function updateSidebarBadges() {
  const base = scopedCustomers();
  // 1 lượt duyệt đếm tất cả (trước đây ~12 + 4 lượt .filter trên 136k khách)
  const careCnt = Object.create(null);
  let kb=0, ckb=0, cdy=0, blk=0;
  for (let i=0;i<base.length;i++){
    const c = base[i];
    careCnt[c.careStatus] = (careCnt[c.careStatus]||0) + 1;
    const z = c.zaloStatus;
    if (z==='Đã kết bạn') kb++; else if (z==='Chưa kết bạn') ckb++; else if (z==='Chưa đồng ý') cdy++; else if (z==='Chặn' || z==='Hủy kết bạn') blk++;
  }
  // Badge "Tất cả"
  txt('bc-all', fmt(base.length));
  // Dynamic badges cho từng tình trạng trong CARE_STATUS
  CARE_STATUS.forEach(function(st, i) {
    txt('bc-cs-' + i, fmt(careCnt[st] || 0));
  });
  // Zalo badges (cố định)
  txt('bz-kb',fmt(kb));
  txt('bz-ckb',fmt(ckb));
  txt('bz-cdy',fmt(cdy));
  txt('bz-block',fmt(blk));
}
function setCFFilter(fieldId, val, el) {
  if (!val || val === 'all') delete currentCF[fieldId];
  else currentCF[fieldId] = val;
  // Bỏ active các nút cùng nhóm trường này rồi active nút vừa bấm
  var wrap = el && el.closest ? el.closest('.cf-filter-group') : null;
  if (wrap) wrap.querySelectorAll('.section-btn').forEach(function(b){ b.classList.remove('active'); });
  if (el) el.classList.add('active');
  if (typeof _invalidateFilterCache === 'function') _invalidateFilterCache();
  applyFilters();
}
function updateBrandList() {
  var host = document.getElementById('cf-filter-sections');
  if (!host) return;
  if (typeof CUSTOM_FIELDS === 'undefined' || !CUSTOM_FIELDS.length) { host.innerHTML = ''; return; }
  var base = scopedCustomers();
  host.innerHTML = CUSTOM_FIELDS.map(function(f){
    // Đếm số KH theo từng giá trị của trường này
    var counts = {};
    base.forEach(function(c){
      var v = (c.custom && c.custom[f.id]) || '';
      if (v) counts[v] = (counts[v] || 0) + 1;
    });
    // Liệt kê theo đúng thứ tự admin sắp trong cây (chỉ các mục chọn được), kèm nhãn mẹ → con
    var opts = [];
    (f.tree || []).forEach(function(node){
      if (node.children && node.children.length) {
        node.children.forEach(function(ch){
          var v = ch.value || ch.label;
          opts.push({ v: v, label: node.label + ' → ' + ch.label });
        });
      } else {
        var v2 = node.value || node.label;
        opts.push({ v: v2, label: node.label });
      }
    });
    var cur = currentCF[f.id] || 'all';
    var rows = '<button class="section-btn ' + (cur === 'all' ? 'active' : '') + '" data-cf="' + esc(f.id) + '" data-v="all"'
      + ' onclick="setCFFilter(this.dataset.cf,\'all\',this)"><span>Tất cả</span><span class="fbadge">' + fmt(base.length) + '</span></button>';
    rows += opts.map(function(o){
      var n = counts[o.v] || 0;
      return '<button class="section-btn ' + (cur === o.v ? 'active' : '') + '" data-cf="' + esc(f.id) + '" data-v="' + esc(o.v) + '"'
        + ' onclick="setCFFilter(this.dataset.cf,this.dataset.v,this)"><span>' + esc(o.label) + '</span><span class="fbadge">' + fmt(n) + '</span></button>';
    }).join('');
    return '<div class="sb-label">' + esc(f.label) + '</div><div class="fgroup cf-filter-group">' + rows + '</div>'
      + '<div class="divider" style="margin:7px 0"></div>';
  }).join('');
}

// ── Đổi chế độ lọc CS: phụ trách / chăm sóc / cả hai ──
function setCSFilterMode(mode, el){
  _csFilterMode = mode;
  document.querySelectorAll('#cs-mode-toggle .cs-mode-btn').forEach(b=>b.classList.toggle('active', b===el));
  if (typeof _invalidateFilterCache==='function') _invalidateFilterCache();
  updateStats();
  updateSidebarBadges();
  if (typeof updateBrandList==='function') updateBrandList();
  applyFilters();
}

// ── Khi đổi CS ở "Lọc theo CS": toàn bộ sidebar + stats + danh sách + lọc nâng cao theo CS đó ──
function onCSFilterChange(){
  // Xem trọn bộ KH của CS được chọn → reset các bộ lọc con
  currentTier='all'; currentCare='all'; currentZalo='all'; currentBrand='all'; currentCF={}; if (typeof resetBuyFilter === 'function') resetBuyFilter();
  document.querySelectorAll('.fi').forEach((b,i)=>{ b.classList.remove('active'); if(i===0)b.classList.add('active'); });
  if (typeof resetSubFilters==='function') resetSubFilters();
  if (typeof _invalidateFilterCache==='function') _invalidateFilterCache();
  updateStats();
  updateSidebarBadges();
  updateBrandList();
  if (typeof updateCampaignFilter === 'function') updateCampaignFilter();
  applyFilters();
  // Re-render lịch hẹn theo CS mới (trước đây bị bỏ sót)
  if (typeof renderScheduleTab === 'function') renderScheduleTab();
  if (typeof renderOverdueTab === 'function') renderOverdueTab();
}

function csComboRender(filter){
  const list = document.getElementById('cs-combo-list');
  if (!list) return;
  const q = _foldVi(filter||'');
  const selected = new Set(_csFilterList());
  const items = q ? csComboData.filter(it => it.value!=='all' && _foldVi(it.label).includes(q)) : csComboData;
  if (!items.length){ list.innerHTML = '<div class="cs-combo-empty">Không tìm thấy CS</div>'; _csComboIdx=-1; return; }
  list.innerHTML = items.map(it => {
    if (it.value === 'all') {
      // Dòng "Tất cả" = bỏ chọn hết, không phải 1 lựa chọn thật trong tập multi
      const noneSel = selected.size === 0;
      return `<div class="cs-combo-opt ${noneSel?'is-sel':''}" data-v="all" onmousedown="csComboPickAll(event)">`+
             `<span>${noneSel?'☑':'☐'} ${esc(it.label)}</span></div>`;
    }
    const checked = selected.has(it.value);
    return `<div class="cs-combo-opt ${checked?'is-sel':''}" data-v="${esc(it.value)}" onmousedown="csComboToggleItem(event, this.getAttribute('data-v'))">`+
           `<span>${checked?'☑':'☐'} ${esc(it.label)}</span><span class="ccnt">${fmt(it.count)}</span></div>`;
  }).join('');
  _csComboIdx = -1;
}
function csComboOpen(){
  const sel = document.getElementById('cs-staff-filter');
  if (sel && sel.disabled) return;
  const ci = document.getElementById('cs-combo-input');
  if (ci) ci.value = ''; // luôn mở với ô trống để gõ tìm mới, không dùng text tóm tắt (vd "3 CS đã chọn") để lọc
  csComboRender('');
  const l = document.getElementById('cs-combo-list'); if (l) l.classList.add('open');
}
function csComboClose(){
  const l=document.getElementById('cs-combo-list'); if(l) l.classList.remove('open');
  syncCSCombo(); // khôi phục hiển thị tóm tắt lựa chọn hiện tại sau khi đóng
}
function csComboToggle(e){
  if (e) e.stopPropagation();
  const l=document.getElementById('cs-combo-list'); if(!l) return;
  if (l.classList.contains('open')) csComboClose();
  else { const ci=document.getElementById('cs-combo-input'); if(ci) ci.focus(); csComboOpen(); }
}
function csComboFilter(v){
  csComboRender(v);
  const l=document.getElementById('cs-combo-list'); if (l) l.classList.add('open');
}
// Click 1 tên CS: TICK/BỎ TICK tên đó, KHÔNG đóng dropdown (để chọn tiếp tên khác)
function csComboToggleItem(e, value){
  if (e && e.preventDefault) e.preventDefault();   // mousedown → tránh blur sớm
  const list = _csFilterList();
  const idx = list.indexOf(value);
  if (idx !== -1) list.splice(idx, 1); else list.push(value);
  _csSetFilterSelection(list);
  const ci = document.getElementById('cs-combo-input');
  csComboRender(ci ? ci.value : '');
  onCSFilterChange();
}
// Chọn "— Tất cả CS —" = bỏ chọn hết, đóng dropdown lại
function csComboPickAll(e){
  if (e && e.preventDefault) e.preventDefault();
  _csSetFilterSelection([]);
  csComboClose();
  onCSFilterChange();
}
function csComboClear(e){ if(e) e.stopPropagation(); _csSetFilterSelection([]); csComboClose(); onCSFilterChange(); }
function csComboKey(e){
  const list = document.getElementById('cs-combo-list');
  if (!list || !list.classList.contains('open')){ if (e.key==='ArrowDown') csComboOpen(); return; }
  const opts = [...list.querySelectorAll('.cs-combo-opt')];
  if (!opts.length) return;
  if (e.key==='ArrowDown'){ e.preventDefault(); _csComboIdx = Math.min(_csComboIdx+1, opts.length-1); }
  else if (e.key==='ArrowUp'){ e.preventDefault(); _csComboIdx = Math.max(_csComboIdx-1, 0); }
  else if (e.key==='Enter'){
    e.preventDefault();
    const pick = (_csComboIdx>=0 && opts[_csComboIdx]) ? opts[_csComboIdx] : (opts.length===1 ? opts[0] : null);
    if (pick){
      const v = pick.getAttribute('data-v');
      if (v === 'all') csComboPickAll(e); else csComboToggleItem(e, v);
    }
    return;
  }
  else if (e.key==='Escape'){ csComboClose(); return; }
  else { return; }
  opts.forEach((o,i)=>o.classList.toggle('active', i===_csComboIdx));
  if (_csComboIdx>=0 && opts[_csComboIdx]) opts[_csComboIdx].scrollIntoView({block:'nearest'});
}
function syncCSCombo(){
  const sel = document.getElementById('cs-staff-filter');
  const input = document.getElementById('cs-combo-input');
  if (!sel || !input) return;
  const names = _csFilterList();
  input.value = names.length===0 ? '' : (names.length===1 ? names[0] : names.length+' CS đã chọn');
  input.title = names.length>1 ? names.join(', ') : ''; // hover xem đủ tên khi chọn nhiều
  input.disabled = !!sel.disabled;
  const clr = document.getElementById('cs-combo-clear');
  if (clr) clr.style.display = (names.length===0 || sel.disabled) ? 'none' : '';
  const combo = document.getElementById('cs-combo');
  if (combo) combo.classList.toggle('disabled', !!sel.disabled);
}
function updateCSStaffList() {
  const csSet = [...new Set(allCustomers.flatMap(c=>[
    ..._buildCsSet_(c.orders, c.phone),
    ...(c.careCSSet||[])
  ]).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'vi'));
  // ── GỘP CS CHUẨN (17/11): cùng 1 tên khác hoa/thường (biichnguyen1993 / Biichnguyen1993) = 1 CS. Dựng bảng tên chuẩn từ MỌI kiểu viết
  // đang có trong dữ liệu rồi chuẩn hoá tập CS của từng khách; <select> ẩn vẫn giữ cả các kiểu viết cũ (csSet) để _csFilterListMatch
  // khớp được cả KH chỉ được chia/ghi bằng kiểu viết cũ, còn ô tìm + chip lọc nâng cao chỉ hiện 1 mục chuẩn.
  let csShown = csSet;
  if (typeof _csCanonBuild_ === 'function'){
    const spell = {};
    for (const c of allCustomers){
      [c.csSet, c.careCSSet].forEach(st => { if (st) st.forEach(n => { const k = String(n).toLowerCase(), m = spell[k] || (spell[k] = {}); m[n] = (m[n]||0) + 1; }); });
    }
    _csCanonBuild_(spell);
    for (const c of allCustomers){ if (typeof _csCanonSet_ === 'function'){ _csCanonSet_(c.csSet); _csCanonSet_(c.careCSSet); } }
    csShown = [...new Set(csSet.map(_csCanonName_))].sort((a,b)=>a.localeCompare(b,'vi'));
    if (typeof _invalidateFilterCache === 'function') { try { _invalidateFilterCache(); } catch(e){} }
  }
  // Đếm số KH mỗi CS (theo phạm vi vai trò) để hiển thị cạnh tên trong ô tìm
  const counts = {};
  for (const c of allCustomers){
    if (typeof _inUserScope==='function' && !_inUserScope(c)) continue;
    if (c.csSet) c.csSet.forEach(n=>{ counts[n]=(counts[n]||0)+1; });
    if (c.careCSSet) c.careCSSet.forEach(n=>{ if (!(c.csSet && c.csSet.has(n))) counts[n]=(counts[n]||0)+1; });
  }
  const sel = document.getElementById('cs-staff-filter');
  const prevSelected = _csFilterList(); // giữ lại lựa chọn multi trước khi build lại <option>
  if (sel){
    sel.innerHTML = '<option value="all">— Tất cả CS —</option>' +
      csSet.map(cs=>`<option value="${esc(cs)}">${esc(cs)}</option>`).join('');
    // Chỉ giữ lại các tên vẫn còn tồn tại trong danh sách CS mới (bỏ tên đã đổi/xóa)
    _csSetFilterSelection([...new Set(prevSelected.map(n => (typeof _csCanonName_==='function' ? _csCanonName_(n) : n)))].filter(n => csSet.includes(n)));
  }
  // Dữ liệu cho ô "Lọc theo CS" có tìm kiếm (gõ tên)
  csComboData = [{value:'all', label:'— Tất cả CS —', count:0}]
    .concat(csShown.map(cs=>({value:cs, label:cs, count: counts[cs]||0})));
  const ci = document.getElementById('cs-combo-input');
  csComboRender(ci ? ci.value : '');
  syncCSCombo();
  // Also update advanced filter CS chips
  if (document.getElementById('adv-cs-chips')) buildAdvChips('cs', csShown, advFilters.cs, 'adv-cs-chips');
  // Populate year filter
  updateYearFilter();
}
function updateYearFilter() {
  const years = [...new Set(allCustomers.flatMap(c=>c.orders.map(o=>{
    if (o.year) return o.year < 100 ? 2000 + o.year : o.year;
    if (o.date instanceof Date) return o.date.getFullYear();
    return null;
  })).filter(Boolean))].sort((a,b)=>b-a);
  const sel = document.getElementById('ymf-year');
  if (!sel) return;
  sel.innerHTML = '<option value="">Tất cả năm</option>' + years.map(y=>`<option value="${y}">${y}</option>`).join('');
  // Also adv modal selects
  ['adv-year-from','adv-year-to'].forEach(id=>{
    const el = document.getElementById(id);
    if (el) el.innerHTML = '<option value="">—</option>' + years.map(y=>`<option value="${y}">${y}</option>`).join('');
  });
}
function updateFilesBar() {
  document.getElementById('files-bar').innerHTML = loadedFiles.map(f=>
    `<div class="fchip"><svg width="10" height="10" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg> ${esc(f.name)} <span class="fchip-r">${fmt(f.rows)} dòng</span></div>`).join('');
}

// ═══════════════════════════════════════════════════════
//  COPY & EDIT PHONE
// ═══════════════════════════════════════════════════════
function copyPhone(phone) {
  navigator.clipboard.writeText(phone).then(() => toast('✓ Đã copy SĐT: ' + phone));
}

function openEditPhone(oldPhone) {
  const existing = document.getElementById('edit-phone-modal');
  if (existing) existing.remove();
  const curName = (careData[oldPhone] && careData[oldPhone].name) || '';
  const autoName = (customerMap[oldPhone] && customerMap[oldPhone].name) || '';
  const overlay = document.createElement('div');
  overlay.id = 'edit-phone-modal';
  overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,0.35);z-index:700;display:flex;align-items:center;justify-content:center';
  overlay.innerHTML = `
    <div style="background:var(--surface);border-radius:var(--rlg);box-shadow:0 8px 32px rgba(0,0,0,0.2);width:360px;max-width:92vw;padding:0;overflow:hidden">
      <div style="padding:14px 18px 10px;border-bottom:1px solid var(--border);display:flex;align-items:center;justify-content:space-between">
        <div style="font-size:14px;font-weight:700">✏️ Sửa SĐT / Tên KH</div>
        <button onclick="document.getElementById('edit-phone-modal').remove()" style="background:var(--surface2);border:none;width:26px;height:26px;border-radius:50%;cursor:pointer;font-size:13px;color:var(--muted)">✕</button>
      </div>
      <div style="padding:16px 18px">
        <div style="font-size:11px;color:var(--hint);margin-bottom:4px;font-weight:600;text-transform:uppercase;letter-spacing:.06em">Tên khách hàng</div>
        <input id="edit-name-input" class="form-input" type="text" placeholder="${esc(autoName && autoName !== oldPhone ? 'Tên tự nhận diện: ' + autoName : 'Nhập tên khách hàng...')}" value="${esc(curName)}" data-old-phone="${esc(oldPhone)}" onkeydown="if(event.key==='Enter') saveEditPhone(this.dataset.oldPhone)"
          style="width:100%;margin-bottom:14px;font-size:14px">
        <div style="font-size:11px;color:var(--hint);margin-bottom:4px;font-weight:600;text-transform:uppercase;letter-spacing:.06em">SĐT hiện tại</div>
        <div style="font-size:14px;font-weight:600;font-family:monospace;color:var(--text);margin-bottom:14px;padding:6px 10px;background:var(--surface2);border-radius:var(--rsm)">${esc(oldPhone)}</div>
        <div style="font-size:11px;color:var(--hint);margin-bottom:4px;font-weight:600;text-transform:uppercase;letter-spacing:.06em">SĐT mới</div>
        <input id="edit-phone-input" class="form-input" type="tel" placeholder="Nhập số điện thoại mới..." value="${esc(oldPhone)}" data-old-phone="${esc(oldPhone)}"
          style="width:100%;margin-bottom:8px;font-size:14px;font-family:monospace"
          onkeydown="if(event.key==='Enter') saveEditPhone(this.dataset.oldPhone)">
        <div id="edit-phone-err" style="font-size:11px;color:var(--red);margin-bottom:8px;display:none"></div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:4px">
          <button class="btn" onclick="document.getElementById('edit-phone-modal').remove()">Huỷ</button>
          <button class="btn primary" data-old-phone="${esc(oldPhone)}" onclick="saveEditPhone(this.dataset.oldPhone)">✓ Xác nhận</button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  setTimeout(() => {
    const inp = document.getElementById('edit-phone-input');
    if (inp) { inp.focus(); inp.select(); }
  }, 80);
}

