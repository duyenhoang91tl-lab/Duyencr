// ════════════════════════════════════════════════════════════════════
//  TAB "CHI TIẾT THƯỞNG (ĐẾM SẢN PHẨM)" — _srState.sub === 'BD' (yêu cầu Duyên 2026-10-10)
//  Liệt kê từng DÒNG sản phẩm của các đơn GỐC (STT, tên sale, ngày lên đơn Base, mã bộ đếm, mã SP, SL, doanh thu).
//  Duyên tích: gom SP 1,2,… / Không tính / Quà, và ô "Vòng chuỗi" / "Charm mix" cho từng mã.
//  LƯU: theo MÃ sản phẩm → BONUS_PRODUCT_MAP (áp cho mọi đơn sau); tinh chỉnh riêng từng đơn → BONUS_ORDER_OVR (slot SP, doanh thu dòng).
//  Cả 2 lưu local (ome_bonus_prodmap / ome_bonus_orderovr) + Settings GAS (bonusProductMap / bonusOrderOvr) qua getSetting/setSetting.
//  Lõi đếm: js/27-fn-bonuscore.js (bản sao trong gas_v13.js — khối "BONUS CORE").
// ════════════════════════════════════════════════════════════════════
var _bdState = { onlyReview:false, limit:120, search:'', sale:'', rows:[], codesOpen:true, codesOnlyUnc:true, codesQ:'', codesLimit:80, sel:{} };

async function _bdSyncFromGAS(){
  if (typeof gsUrl === 'undefined' || !gsUrl) return;
  var pairs = [['bonusProductMap','ome_bonus_prodmap','BONUS_PRODUCT_MAP'], ['bonusOrderOvr','ome_bonus_orderovr','BONUS_ORDER_OVR']];
  for (var i=0;i<pairs.length;i++){
    try {
      var r = await fetch(gsUrl + '?action=getSetting&key=' + pairs[i][0], {redirect:'follow'});
      var d = await r.json();
      if (d && d.value){
        var obj = JSON.parse(d.value);
        if (obj && typeof obj === 'object' && !Array.isArray(obj)){
          if (pairs[i][2] === 'BONUS_PRODUCT_MAP') BONUS_PRODUCT_MAP = obj; else BONUS_ORDER_OVR = obj;
          saveLS(pairs[i][1], obj);
        }
      }
    } catch(e){ /* giữ bản local nếu lỗi mạng/parse */ }
  }
  if (typeof _srState !== 'undefined' && (_srState.sub === 'BD' || _srState.sub === 'E' || _srState.sub === 'G')) renderSalesReportTab();
}
async function _bdPersist_(which){
  var isMap = which === 'map';
  var obj = isMap ? BONUS_PRODUCT_MAP : BONUS_ORDER_OVR;
  saveLS(isMap ? 'ome_bonus_prodmap' : 'ome_bonus_orderovr', obj);
  if (typeof gsUrl !== 'undefined' && gsUrl){
    try {
      var r = await fetch(gsUrl, { method:'POST', redirect:'follow', body: JSON.stringify({ action:'setSetting', key: isMap ? 'bonusProductMap' : 'bonusOrderOvr', value: JSON.stringify(obj) }) });
      var d = await r.json().catch(function(){ return {}; });
      if (d && d.error) toast('Lưu local ✓ — GSheets: ' + d.error);
    } catch(e){ toast('✓ Đã lưu local — chưa đồng bộ GSheets: ' + e.message); }
  }
}
setTimeout(_bdSyncFromGAS, 1500);

// ── Thao tác tích (gọi từ onchange/onclick trong bảng) ──
function _bdEntry_(code){ var k = String(code||'').toLowerCase(); return BONUS_PRODUCT_MAP[k] || (BONUS_PRODUCT_MAP[k] = {}); }
function _bdFlag(code, flag, on){
  var e = _bdEntry_(code);
  e.vong = e.charm = e.skip = e.gift = false;
  if (on) e[flag] = true;
  _bdPersist_('map'); renderSalesReportTab();
}
function _bdConfirm(code, cls){   // "Xác nhận" = lưu loại hiện tại của mã để lần sau tự áp dụng
  var e = _bdEntry_(code);
  e.vong = (cls === 'vong'); e.charm = (cls === 'charm'); e.skip = (cls === 'skip'); e.gift = (cls === 'gift');
  _bdPersist_('map'); renderSalesReportTab();
}
function _bdSlot(counter, code, val){
  var k = counter + '|' + String(code||'').toLowerCase();
  if (val === 'skip' || val === 'gift'){   // Không tính / Quà: lưu THEO MÃ (áp mọi đơn sau)
    var e = _bdEntry_(code); e.vong = e.charm = e.skip = e.gift = false; e[val] = true;
    if (BONUS_ORDER_OVR[k]) delete BONUS_ORDER_OVR[k].slot;
    _bdPersist_('map');
  } else {
    var o = BONUS_ORDER_OVR[k] || (BONUS_ORDER_OVR[k] = {});
    if (val) o.slot = val; else delete o.slot;
    if (val){ var e2 = BONUS_PRODUCT_MAP[String(code||'').toLowerCase()]; if (e2 && (e2.skip || e2.gift)){ e2.skip = e2.gift = false; _bdPersist_('map'); } }
    if (!Object.keys(o).length) delete BONUS_ORDER_OVR[k];
  }
  _bdPersist_('ovr'); renderSalesReportTab();
}
function _bdRev(counter, code, val){
  var k = counter + '|' + String(code||'').toLowerCase(), o = BONUS_ORDER_OVR[k] || (BONUS_ORDER_OVR[k] = {});
  var n = Number(String(val||'').replace(/[^\d.-]/g,''));
  if (val === '' || !isFinite(n)) delete o.rev; else o.rev = n;
  if (!Object.keys(o).length) delete BONUS_ORDER_OVR[k];
  _bdPersist_('ovr'); renderSalesReportTab();
}

// ── Dựng danh sách đơn cho tab ──
function _bdBuild_(d){
  var orders = (d && d.orders) || [];
  var hasGoc = orders.some(function(o){ return !!o.baseNgayTao; });
  var out = [];
  orders.forEach(function(o){
    if (hasGoc && !o.donGoc) return;                 // chỉ đơn gốc có mã bộ đếm sale + có trên Pos
    var info = _bcOrderInfo_(Object.assign({}, o, { giaTriDon: o.giaTriDon != null ? o.giaTriDon : o.giaTriSauGiam }));
    if (!info.counter) return;
    out.push({ o:o, info:info, date:(o.baseNgayTao || _ddmmyyyyToYmd_(o.ngayTaoDon || o.ngayTao)), sale:String(o.saleBanValid != null ? o.saleBanValid : (o.saleBan||'')).split(',').map(function(x){return x.trim();}).filter(function(x){ return x && !isNumTagSale_(x); }).join(', ') });
  });
  out.sort(function(a,b){ return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.info.counter < b.info.counter ? -1 : 1); });
  return out;
}
var _BD_CLS_LABEL = { vong:'Vòng chuỗi', charm:'Charm mix', prod:'Sản phẩm', skip:'Không tính', gift:'Quà' };
function _bdSelectHtml_(counter, code, l){
  var cur = l.cls === 'skip' ? 'skip' : (l.cls === 'gift' ? 'gift' : (l.slot || ''));
  var opts = [['', 'Tự động']].concat([1,2,3,4,5,6].map(function(n){ return [String(n), 'SP '+n]; })).concat([['skip','Không tính'],['gift','Quà']]);
  return '<select onchange="_bdSlot(\''+esc(counter)+'\',\''+esc(code)+'\',this.value)" style="padding:2px 4px;font-size:11.5px">'+
    opts.map(function(x){ return '<option value="'+x[0]+'"'+(String(cur)===x[0] ? ' selected' : '')+'>'+x[1]+'</option>'; }).join('')+'</select>';
}
function _bdExportRows_(list){
  var rows = [['STT','Tên sale','Ngày lên đơn (Base)','Mã bộ đếm','Mã sản phẩm','Tên sản phẩm','Số lượng','Doanh thu đơn','Phân loại','Số sản phẩm của đơn','Doanh thu phần vòng + charm mix','Cần kiểm tra']];
  var stt = 0;
  list.forEach(function(x){
    x.info.lines.forEach(function(l, i){
      stt++;
      rows.push([stt, x.sale, x.date, x.info.counter, l.code, l.name, l.qty, i === 0 ? x.info.total : '', _BD_CLS_LABEL[l.cls] + (l.slot && /^\d+$/.test(l.slot) ? ' (SP '+l.slot+')' : '') + (l.auto ? ' — tự đoán' : ''), i === 0 ? x.info.nProducts : '', i === 0 ? (x.info.vongRev === null ? '' : x.info.vongRev) : '', i === 0 ? x.info.reasons.join(' / ') : '']);
    });
  });
  return rows;
}
function _bdExportXlsx(){
  var list = _bdState.rows || [];
  if (!list.length){ toast('Chưa có dữ liệu — bấm "Lọc" trước.'); return; }
  var wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, _srGSheet_(_bdExportRows_(list)), 'Chi tiết đếm sản phẩm');
  XLSX.writeFile(wb, 'ChiTiet_DemSanPham_' + (_srState.gDateFrom || 'tu-dau') + '_' + (_srState.gDateTo || 'den-nay') + '.xlsx');
  toast('📗 Đã xuất Excel chi tiết đếm sản phẩm');
}

// ── PHÂN LOẠI THEO MÃ SẢN PHẨM (Duyên 02/12/2026: "đừng bắt điền từng đơn 1, mã SP chung mà") ──
// Mỗi MÃ 1 dòng: chọn 1 lần Sản phẩm / Vòng chuỗi / Charm mix / Quà / Không tính → lưu vào BONUS_PRODUCT_MAP (áp mọi đơn, cả thưởng bên CS qua Settings bonusProductMap).
var _BD_CODE_OPTS = [['prod','Sản phẩm'],['vong','Vòng chuỗi'],['charm','Charm mix'],['gift','Quà'],['skip','Không tính']];
function _bdApplyCls_(code, cls){ var e = _bdEntry_(code); e.vong = (cls === 'vong'); e.charm = (cls === 'charm'); e.skip = (cls === 'skip'); e.gift = (cls === 'gift'); }
function _bdCodeStats_(all){
  var m = {};
  (all || []).forEach(function(x){ x.info.lines.forEach(function(l){
    var k = String(l.code || '').toLowerCase(); if (!k) return;
    var s = m[k] || (m[k] = { code: l.code, name: '', lines: 0, orders: {}, cls: '', auto: false });
    if (!s.name && l.name) s.name = l.name;
    s.lines++; s.orders[x.info.counter] = true;
  }); });
  return Object.keys(m).map(function(k){
    var s = m[k], c = _bcLineCls_(s.code, s.name, BONUS_PRODUCT_MAP);
    s.cls = c.cls; s.auto = c.auto; s.nOrders = Object.keys(s.orders).length; delete s.orders; return s;
  }).sort(function(a, b){ return (b.auto - a.auto) || (b.lines - a.lines); });
}
function _bdSetCls_(code, cls){ _bdApplyCls_(code, cls); _bdPersist_('map'); renderSalesReportTab(); }
function _bdTick_(code, on){ var k = String(code || '').toLowerCase(); if (on) _bdState.sel[k] = true; else delete _bdState.sel[k]; renderSalesReportTab(); }
function _bdTickAll_(on){ (_bdState.codesShown || []).forEach(function(c){ var k = String(c).toLowerCase(); if (on) _bdState.sel[k] = true; else delete _bdState.sel[k]; }); renderSalesReportTab(); }
function _bdBulkSet_(cls){
  var keys = Object.keys(_bdState.sel || {}); if (!cls || !keys.length){ toast('Tích ít nhất 1 mã và chọn loại cần áp.'); return; }
  keys.forEach(function(k){ _bdApplyCls_(k, cls); });
  _bdState.sel = {}; _bdPersist_('map'); toast('✓ Đã áp "' + (_BD_CLS_LABEL[cls] || cls) + '" cho ' + keys.length + ' mã'); renderSalesReportTab();
}
function _bdConfirmAll_(){   // giữ nguyên loại đang đoán của MỌI mã chưa xác nhận (đang hiện theo bộ lọc) → lưu 1 lần
  var n = 0;
  (_bdState.codesUnc || []).forEach(function(s){ _bdApplyCls_(s.code, s.cls); n++; });
  if (!n){ toast('Không còn mã nào chưa xác nhận.'); return; }
  _bdPersist_('map'); toast('✓ Đã xác nhận ' + n + ' mã theo loại đang đoán'); renderSalesReportTab();
}
function _bdCodesPanelHtml_(all){
  var stats = _bdCodeStats_(all), unc = stats.filter(function(s){ return s.auto; });
  var q = _bcFold_(_bdState.codesQ);
  var vis = stats.filter(function(s){ return (!_bdState.codesOnlyUnc || s.auto) && (!q || _bcFold_(s.code + ' ' + s.name).indexOf(q) !== -1); });
  _bdState.codesUnc = vis.filter(function(s){ return s.auto; });
  var shown = vis.slice(0, _bdState.codesLimit); _bdState.codesShown = shown.map(function(s){ return s.code; });
  var nSel = Object.keys(_bdState.sel || {}).length;
  var h = '<div style="border:1px solid var(--border);border-radius:10px;padding:10px 12px;margin-bottom:12px;background:var(--surface)">' +
    '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><b>🏷️ Phân loại theo MÃ sản phẩm</b>' +
    '<span style="font-size:12px;color:var(--muted)">' + fmt(stats.length) + ' mã · <b style="color:#9a3412">' + fmt(unc.length) + '</b> chưa xác nhận — chọn 1 lần cho mỗi mã, áp cho mọi đơn</span>' +
    '<button class="btn sm" onclick="_bdState.codesOpen=!_bdState.codesOpen;renderSalesReportTab()">' + (_bdState.codesOpen ? 'Thu gọn ▲' : 'Mở ra ▼') + '</button></div>';
  if (!_bdState.codesOpen) return h + '</div>';
  h += '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:10px 0">' +
    '<input type="text" placeholder="🔍 Tìm mã / tên SP..." value="' + esc(_bdState.codesQ) + '" onchange="_bdState.codesQ=this.value;_bdState.codesLimit=80;renderSalesReportTab()" style="padding:4px 8px;border:1px solid var(--border);border-radius:6px;font-size:12.5px;width:200px">' +
    '<label style="font-size:12px"><input type="checkbox" ' + (_bdState.codesOnlyUnc ? 'checked' : '') + ' onchange="_bdState.codesOnlyUnc=this.checked;_bdState.codesLimit=80;renderSalesReportTab()"> Chỉ mã chưa xác nhận</label>' +
    '<button class="btn sm" onclick="_bdConfirmAll_()" title="Giữ nguyên loại đang đoán cho tất cả mã chưa xác nhận đang hiện">✔ Xác nhận hết ' + fmt(_bdState.codesUnc.length) + ' mã đang đoán</button>' +
    '<span style="font-size:12px;color:var(--muted)">Đã tích <b>' + nSel + '</b> mã:</span>' +
    '<select id="bd-bulk-cls" style="padding:2px 4px;font-size:12px"><option value="">— áp loại —</option>' + _BD_CODE_OPTS.map(function(o){ return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('') + '</select>' +
    '<button class="btn sm" onclick="_bdBulkSet_(document.getElementById(\'bd-bulk-cls\').value)">Áp cho mã đã tích</button></div>';
  h += '<div style="overflow-x:auto;max-height:420px;overflow-y:auto"><table class="dash-table"><thead><tr><th style="width:28px"><input type="checkbox" title="Tích tất cả mã đang hiện" onchange="_bdTickAll_(this.checked)"></th><th>Mã SP</th><th>Tên</th><th style="text-align:right">Số dòng</th><th style="text-align:right">Số đơn</th><th>Loại</th><th></th></tr></thead><tbody>';
  shown.forEach(function(s){
    var k = String(s.code).toLowerCase();
    h += '<tr><td><input type="checkbox" data-code="' + esc(s.code) + '" ' + (_bdState.sel[k] ? 'checked' : '') + ' onchange="_bdTick_(this.dataset.code,this.checked)"></td>' +
      '<td><b>' + esc(s.code) + '</b></td><td style="font-size:11.5px;color:var(--muted);max-width:300px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="' + esc(s.name) + '">' + esc(s.name) + '</td>' +
      '<td style="text-align:right">' + fmt(s.lines) + '</td><td style="text-align:right">' + fmt(s.nOrders) + '</td>' +
      '<td><select data-code="' + esc(s.code) + '" onchange="_bdSetCls_(this.dataset.code,this.value)" style="padding:2px 4px;font-size:12px">' + _BD_CODE_OPTS.map(function(o){ return '<option value="' + o[0] + '"' + (s.cls === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></td>' +
      '<td>' + (s.auto ? '<button class="btn sm" data-code="' + esc(s.code) + '" data-cls="' + s.cls + '" onclick="_bdSetCls_(this.dataset.code,this.dataset.cls)" title="Đang tự đoán — bấm để xác nhận loại này">✔ đoán</button>' : '<span style="color:#16a34a" title="Đã lưu theo mã">✔</span>') + '</td></tr>';
  });
  if (!shown.length) h += '<tr><td colspan="7" style="text-align:center;color:var(--muted);padding:14px">' + (_bdState.codesOnlyUnc ? 'Không còn mã nào chưa xác nhận 🎉' : 'Không có mã phù hợp') + '</td></tr>';
  h += '</tbody></table></div>';
  if (vis.length > shown.length) h += '<div style="margin-top:8px"><button class="btn sm" onclick="_bdState.codesLimit+=80;renderSalesReportTab()">Xem thêm (' + fmt(vis.length - shown.length) + ' mã)</button></div>';
  return h + '</div>';
}

function _bdRenderBody_(d){
  if (!d) return _srNoDataHtml_();
  if (d.error) return '<div style="color:#dc2626;text-align:center;padding:30px">Lỗi: '+esc(d.error)+'</div>';
  var all = _bdBuild_(d);
  var q = _bcFold_(_bdState.search);
  var list = all.filter(function(x){
    if (_bdState.onlyReview && !(x.info.needReview || x.info.unconfirmed)) return false;
    if (_bdState.sale && String(x.sale||'').split(',').map(function(t){ return _bcFold_(t.trim()); }).indexOf(_bcFold_(_bdState.sale)) === -1) return false;
    if (q && _bcFold_(x.info.counter + ' ' + x.sale + ' ' + x.info.lines.map(function(l){ return l.code + ' ' + l.name; }).join(' ')).indexOf(q) === -1) return false;
    return true;
  });
  _bdState.rows = list;
  var nReview = all.filter(function(x){ return x.info.needReview; }).length, nUnc = all.filter(function(x){ return x.info.unconfirmed; }).length;
  var html = _bdState.sale ? '<div style="margin-bottom:10px;font-size:12.5px">Đang xem đơn của sale <b>'+esc(_bdState.sale)+'</b> <button class="btn sm" onclick="_bdState.sale=\'\';_bdState.limit=120;renderSalesReportTab()">Xem tất cả sale</button></div>' : '';
  html += _bdCodesPanelHtml_(all);   // phân loại 1 lần theo MÃ sản phẩm
  html += '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:10px">'+
    '<input type="text" placeholder="🔍 Tìm mã đếm / sale / mã SP..." value="'+esc(_bdState.search)+'" oninput="_bdState.search=this.value;_bdState.limit=120;renderSalesReportTab()" style="padding:4px 8px;border:1px solid var(--border);border-radius:6px;background:var(--surface);font-size:12px;width:230px">'+
    '<label style="font-size:12px"><input type="checkbox" '+(_bdState.onlyReview?'checked':'')+' onchange="_bdState.onlyReview=this.checked;_bdState.limit=120;renderSalesReportTab()"> Chỉ đơn cần kiểm tra / chưa xác nhận</label>'+
    '<span style="font-size:12px;color:var(--muted)">'+fmt(all.length)+' đơn gốc · <b style="color:#9a3412">'+fmt(nReview)+'</b> cần nhập doanh thu/kiểm tra · '+fmt(nUnc)+' có mã chưa xác nhận</span>'+
    '<button class="btn sm" onclick="_bdExportXlsx()">📗 Xuất Excel (có ngày)</button></div>';
  html += '<div style="overflow-x:auto"><table class="dash-table"><thead><tr><th>STT</th><th>Tên sale</th><th>Ngày lên đơn</th><th>Mã bộ đếm</th><th>Mã sản phẩm</th><th style="text-align:right">SL</th><th style="text-align:right">Doanh thu</th>'+
    '<th>Gom / loại</th><th title="Vòng chuỗi" style="text-align:center">Vòng chuỗi</th><th title="Charm mix" style="text-align:center">Charm mix</th><th style="text-align:right" title="Chỉ cần cho dòng sản phẩm của đơn vòng ≥15tr — để tính mốc phần vòng + charm mix">DT dòng</th><th></th></tr></thead><tbody>';
  var stt = 0, shown = 0;
  for (var i = 0; i < list.length && shown < _bdState.limit; i++, shown++){
    var x = list[i], c = x.info.counter;
    html += '<tr style="background:var(--surface2);cursor:pointer" title="Bấm xem thông tin đơn" data-counter="'+esc(c)+'" onclick="_bdOpenOrder(this.dataset.counter)"><td colspan="12"><b>'+esc(c)+'</b> · '+esc(x.date)+' · '+esc(x.sale)+' · DT đơn <b>'+_srMoney(x.info.total)+'</b> · <b>'+x.info.nProducts+' sản phẩm</b>'+
      (x.info.hasVong ? ' · phần vòng + charm mix: <b>'+(x.info.vongRev === null ? '—' : _srMoney(x.info.vongRev))+'</b>' : '')+
      (x.info.reasons.length ? ' <span style="color:#9a3412">⚠ '+esc(x.info.reasons.join(' / '))+'</span>' : '')+'</td></tr>';
    x.info.lines.forEach(function(l){
      stt++;
      var isV = l.cls === 'vong', isC = l.cls === 'charm';
      html += '<tr><td>'+stt+'</td><td>'+esc(x.sale)+'</td><td>'+esc(x.date)+'</td><td>'+_bdCodeCellHtml_(c)+'</td>'+
        '<td title="'+esc(l.name)+'">'+esc(l.code)+(l.name ? '<div style="font-size:10.5px;color:var(--muted);max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(l.name)+'</div>' : '')+(l.auto ? ' <i style="color:#9a3412;font-size:10.5px">(tự đoán: '+esc(_BD_CLS_LABEL[l.cls])+')</i>' : '')+'</td>'+
        '<td style="text-align:right">'+fmt(l.qty)+'</td><td style="text-align:right">'+(l.rev !== null ? _srMoney(l.rev) : '')+'</td>'+
        '<td>'+_bdSelectHtml_(c, l.code, l)+'</td>'+
        '<td style="text-align:center"><input type="checkbox" '+(isV?'checked':'')+' onchange="_bdFlag(\''+esc(l.code)+'\',\'vong\',this.checked)"></td>'+
        '<td style="text-align:center"><input type="checkbox" '+(isC?'checked':'')+' onchange="_bdFlag(\''+esc(l.code)+'\',\'charm\',this.checked)"></td>'+
        '<td style="text-align:right">'+(l.cls === 'prod' ? '<input type="text" value="'+(l.rev !== null ? l.rev : '')+'" placeholder="đ" onchange="_bdRev(\''+esc(c)+'\',\''+esc(l.code)+'\',this.value)" style="width:90px;text-align:right;font-size:11.5px">' : '')+'</td>'+
        '<td>'+(l.auto ? '<button class="btn sm" title="Lưu loại hiện tại của mã này, áp cho mọi đơn sau" onclick="_bdConfirm(\''+esc(l.code)+'\',\''+l.cls+'\')">✔</button>' : '<span style="color:#16a34a" title="Đã lưu theo mã">✔</span>')+'</td></tr>';
    });
  }
  if (!list.length) html += '<tr><td colspan="12" style="text-align:center;color:var(--muted);padding:14px">Không có đơn gốc nào trong khoảng lọc (hoặc backend GAS chưa deploy bản mới)</td></tr>';
  html += '</tbody></table></div>';
  if (list.length > shown) html += '<div style="margin-top:8px"><button class="btn sm" onclick="_bdState.limit+=120;renderSalesReportTab()">Xem thêm ('+fmt(list.length-shown)+' đơn)</button></div>';
  return html;
}
function renderSalesReportTabBD_(wrap, subTabs){
  var bar = _srGFiltersHtml_() +
    '<div style="margin-bottom:10px"><button class="btn sm" onclick="_srSetSub(\'G\')">← Về báo cáo thưởng</button></div>';
  if (typeof uiReportFrame_ !== 'function'){   // dự phòng: js/76 chưa nạp → giao diện cũ
    wrap.innerHTML = _srGFiltersHtml_() +
      '<div style="margin-bottom:10px"><button class="btn sm" onclick="_srSetSub(\'G\')">← Về báo cáo thưởng</button></div>' +
      (_srState.loading ? '<div style="color:var(--muted);text-align:center;padding:40px">Đang tải...</div>' : _bdRenderBody_(_srState.dataG));
    return;
  }
  // nhiều mục có tiêu đề riêng → ô bodyHtml của khuôn: thanh lọc G + nút quay về → nội dung chi tiết thưởng (_bdRenderBody_ KHÔNG sửa)
  wrap.innerHTML = uiReportFrame_({ id: 'BD', barHtml: bar, loading: !!_srState.loading, bodyHtml: _srState.loading ? '' : _bdRenderBody_(_srState.dataG) });
}

// ── Từ Báo cáo G: bấm "Chi tiết" của 1 sale → màn hình chi tiết đơn thưởng (K) lọc theo sale đó ──
function _bdOpenForSale(name){
  _bdState.sale = String(name || ''); _bdState.search = ''; _bdState.onlyReview = false; _bdState.limit = 120;
  _srSetSub('BD');
}

// ── Popup thông tin 1 đơn (bấm tiêu đề đơn ở màn K, hoặc 1 lượt thưởng "theo đơn" ở báo cáo G) ──
function _bdFindOrder_(counter){
  var all = _bdBuild_(_srState.dataG), k = String(counter || '');
  for (var i = 0; i < all.length; i++){ if (all[i].info.counter === k) return all[i]; }
  return null;
}
function _bdOrderModalHtml_(x){
  var o = x.o || {}, info = x.info || {};
  function row(label, val){ return val === '' || val == null ? '' : '<div style="display:flex;gap:8px;padding:5px 0;border-bottom:1px dashed var(--border)"><div style="width:118px;flex-shrink:0;color:var(--muted)">'+label+'</div><div style="flex:1;min-width:0;word-break:break-word">'+val+'</div></div>'; }
  var phone = String(o.soDienThoai || '').trim();
  var lines = (info.lines || []).map(function(l){
    return '<div style="padding:4px 0;border-top:1px dashed var(--border)"><b>'+esc(l.code || '')+'</b>'+(l.name ? ' — '+esc(l.name) : '')+' · SL '+fmt(l.qty)+(l.rev != null ? ' · '+_srMoney(l.rev) : '')+' · <span style="color:var(--muted)">'+esc(_BD_CLS_LABEL[l.cls] || '')+'</span></div>';
  }).join('');
  return '<div style="font-size:13px;line-height:1.5">'+
    row('Mã bộ đếm', '<b>'+esc(info.counter)+'</b> <button class="btn sm" title="Copy mã" data-counter="'+esc(info.counter)+'" onclick="_bdCopyCode(this.dataset.counter)">📋 Copy</button>')+
    row('Ngày lên đơn (Base)', esc(x.date || ''))+
    row('Ngày tạo đơn Pos', esc(o.ngayTaoDon || ''))+
    row('Khách hàng', esc(o.khachHang || '')+(phone ? ' · '+esc(phone) : ''))+
    row('Sale', esc(x.sale || ''))+
    row('Nguồn đơn', esc(o.nguonDon || ''))+
    row('Trạng thái', esc(o.trangThai || ''))+
    row('Doanh thu đơn', '<b>'+_srMoney(info.total)+'</b> · '+info.nProducts+' sản phẩm'+(info.hasVong ? ' · phần vòng + charm mix: '+(info.vongRev === null ? '—' : _srMoney(info.vongRev)) : ''))+
    row('Sản phẩm', lines)+
    row('Ghi chú đơn', esc(o.ghiChu || ''))+
    (info.reasons && info.reasons.length ? row('Cần kiểm tra', '<span style="color:#9a3412">⚠ '+esc(info.reasons.join(' / '))+'</span>') : '')+
    '</div>'+
    (phone && typeof openDp === 'function' ? '<div style="margin-top:12px"><button class="btn sm" data-phone="'+esc(phone)+'" onclick="_bdCloseOrder();_bdOpenCustomer_(this.dataset.phone)">👤 Mở hồ sơ khách</button></div>' : '');
}
// 2026-10-23 (Duyên yêu cầu): mã bộ đếm trong bảng bấm được — bấm mã = mở chi tiết đơn (kèm nút "Mở hồ sơ khách"), nút 📋 = copy mã.
function _bdCodeCellHtml_(c){
  return '<span style="color:var(--green);cursor:pointer;text-decoration:underline dotted" title="Bấm xem chi tiết đơn" data-counter="'+esc(c)+'" onclick="_bdOpenOrder(this.dataset.counter)">'+esc(c)+'</span>'+
    ' <button class="btn sm" style="padding:0 5px;line-height:1.4" title="Copy mã" data-counter="'+esc(c)+'" onclick="event.stopPropagation();_bdCopyCode(this.dataset.counter)">📋</button>';
}
function _bdCopyFallback_(t, done){
  var ta = document.createElement('textarea'); ta.value = t; ta.style.cssText = 'position:fixed;opacity:0;left:-999px';
  document.body.appendChild(ta); ta.select();
  var okc = false; try { okc = document.execCommand('copy'); } catch(e){}
  ta.remove();
  if (okc) done(); else toast('Không copy tự động được — mã đơn: ' + t);
}
function _bdCopyCode(code){
  var t = String(code == null ? '' : code); if (!t) return;
  var done = function(){ toast('📋 Đã copy mã ' + t); };
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(t).then(done, function(){ _bdCopyFallback_(t, done); }); return; }
  } catch(e){}
  _bdCopyFallback_(t, done);
}
// Mở hồ sơ khách từ popup đơn: khách ngoài phạm vi (chưa có trong danh sách đang tải) thì nạp riêng khách đó (js/29 _pullSearchCustomer_) rồi mới mở; tài khoản test không nạp ngoài danh sách.
async function _bdOpenCustomer_(phone){
  var ph = (typeof normPhone === 'function' ? normPhone(phone) : '') || String(phone || '').replace(/\D/g, '');
  if (!ph || typeof customerMap === 'undefined' || typeof openDp !== 'function') return;
  if (!customerMap[ph]) {
    if (document.body.classList.contains('demo-mode')) { toast('Tài khoản test chỉ xem được khách có sẵn trong danh sách'); return; }
    ph = (typeof _pullSearchCustomer_ === 'function') ? await _pullSearchCustomer_(ph) : null;
    if (!ph) return;
  }
  try { openDp(ph); } catch(e){}
}
function _bdOpenOrder(counter){
  var x = _bdFindOrder_(counter);
  if (!x){ toast('Không tìm thấy đơn ' + counter + ' trong dữ liệu đang tải — bấm "Lọc" rồi thử lại.'); return; }
  _bdCloseOrder();
  var m = document.createElement('div');
  m.id = 'bd-order-modal';
  m.style.cssText = 'position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;padding:14px';
  m.onclick = function(e){ if (e.target === m) _bdCloseOrder(); };
  m.innerHTML = '<div style="background:var(--surface,#fff);color:var(--text,#111);border-radius:12px;max-width:520px;width:100%;max-height:calc(var(--vh,1vh)*86);overflow:auto;padding:16px 18px;box-shadow:0 10px 40px rgba(0,0,0,.3)">'+
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px"><b style="font-size:15px">📦 Thông tin đơn '+esc(counter)+'</b><button class="btn sm" onclick="_bdCloseOrder()">✕ Đóng</button></div>'+
    _bdOrderModalHtml_(x)+'</div>';
  document.body.appendChild(m);
}
function _bdCloseOrder(){ var m = document.getElementById('bd-order-modal'); if (m) m.remove(); }
