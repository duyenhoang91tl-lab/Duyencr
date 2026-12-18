// ═══════════════════════════════════════════════════════
//  MENU TÁC VỤ DỌC BÊN TRÁI — ẩn mặc định, bấm "☰" mới hiện, chọn mục xong tự ẩn lại.
//  Chỉ đổi cách hiển thị khối .tabs (xem css/05-sidenav.css); mọi logic tab/quyền giữ nguyên.
// ═══════════════════════════════════════════════════════
(function(){
  function tabsEl(){ return document.querySelector('#data-view .tabs'); }
  function bd(){ return document.getElementById('sn-backdrop'); }
  function btn(){ return document.getElementById('sn-toggle'); }
  function isOpen(){ var t = tabsEl(); return !!(t && t.classList.contains('sn-open')); }
  function setOpen(on){
    var t = tabsEl(); if (!t) return;
    t.classList.toggle('sn-open', !!on);
    var b = bd(); if (b) b.classList.toggle('show', !!on);
  }
  function curLabel(){
    var a = document.querySelector('#data-view .tabs .tab.active');
    if (!a) return '';
    var c = a.cloneNode(true);
    Array.prototype.forEach.call(c.querySelectorAll('.tab-badge,#reportsgroup-list'), function(x){ x.remove(); });
    return (c.textContent || '').replace('▾','').trim();
  }
  function refreshLabel(){
    var b = btn(); if (!b) return;
    var l = curLabel();
    b.innerHTML = '☰ Menu' + (l ? ' <span class="sn-cur">· ' + String(l).replace(/[<>&]/g,'') + '</span>' : '');
    navTrack();
  }
  // ── LỊCH SỬ MÀN HÌNH + NÚT "← QUAY LẠI" (Duyên 28/11/2026: bấm vào một mục như Đơn CRM thì phải có nút quay lại) ──
  // Trước đây mở mục từ menu xong chỉ có ô "☰ Menu · Đơn CRM", muốn về màn trước phải mở menu và tìm lại. Nay theo dõi tab đang chọn
  // (cùng bộ quan sát đổi class của nhãn Menu) → nhớ các màn đã xem; nút "← Quay lại" bấm là về đúng màn ngay trước đó (bấm lại tab đó như người dùng bấm).
  var navStack = [], navCur = null, navSkip = null;   // navStack: các màn đã xem [{key,label}]; navCur: màn hiện tại; navSkip: màn đang quay về (không ghi vào lịch sử)
  function activeTab(){ return document.querySelector('#data-view .tabs .tab.active'); }
  function tabKey(a){ return a ? (a.getAttribute('data-bar-id') || a.id || a.getAttribute('onclick') || '') : ''; }
  function findTab(key){
    var all = document.querySelectorAll('#data-view .tabs .tab');
    for (var i = 0; i < all.length; i++) if (tabKey(all[i]) === key) return all[i];
    return null;
  }
  function navShow(){
    var nb = document.getElementById('sn-back'), dv = document.getElementById('data-view'); if (!nb) return;
    var top = navStack[navStack.length - 1];
    var show = !!top && !!dv && dv.style.display !== 'none';
    nb.classList.toggle('sn-on', show);
    if (top){
      var l = String(top.label || '').replace(/[<>&]/g, '');
      nb.innerHTML = '← <span class="sn-bk-t">Quay lại' + (l ? ' · ' + l : '') + '</span>';
      nb.title = 'Quay lại: ' + (l || 'màn trước'); nb.setAttribute('aria-label', 'Quay lại ' + l);
    }
  }
  function navTrack(){
    var a = activeTab(), key = tabKey(a); if (!key) return;
    var label = curLabel();
    if (navCur && navCur.key === key){ if (label) navCur.label = label; navShow(); return; }
    if (navSkip === key) navSkip = null;                       // đang quay về màn này → không ghi thêm
    else if (navCur){ navStack.push(navCur); if (navStack.length > 15) navStack.shift(); }
    navCur = { key: key, label: label };
    navShow();
  }
  function navBack(){
    var prev;
    while ((prev = navStack.pop())){
      var el = findTab(prev.key);
      if (el && (!el.classList.contains('sn-hide') || el.classList.contains('sn-direct')) && el.style.display !== 'none'){
        navSkip = prev.key; setTimeout(function(){ navSkip = null; }, 600);
        el.click(); navShow(); return;
      }
    }
    navShow();
  }
  function syncVisible(){
    var b = btn(), dv = document.getElementById('data-view'); if (!b || !dv) return;
    var show = dv.style.display !== 'none';
    if (!show){ navStack = []; navCur = null; navSkip = null; }   // đăng xuất / rời màn dữ liệu → xoá lịch sử
    b.classList.toggle('sn-on', show);
    navShow();
    var q = document.getElementById('qs-wrap'); if (q) q.classList.toggle('sn-on', show);
    if (!show) setOpen(false);
  }
  // Nhóm menu mẹ -> các mục con (theo data-bar-id). Mục chưa khai báo vẫn hiện, dồn vào nhóm "Khác".
  var GROUPS = [
    { k:'ov',  t:'🏠 Tổng quan',           ids:['act:notif','overview'] },
    // 🛒 Đơn POS: mục MENU CHÍNH (ngang hàng các nhóm), bấm là mở thẳng màn — không xổ nhóm con. direct = id tác vụ cần chạy. Chỉ admin (act admin) nên nhóm tự ẩn với người khác.
    { k:'pos', t:'🛒 Đơn POS',              ids:['act:posorders','posorders'], direct:'posorders' },
    { k:'kh',  t:'👤 Hồ sơ',                ids:['tab-kh','crmbriefs','taodon','crmorders','act:lucky','ticket','kenhboard','care2','stageboard','combo','tab-schedule','tab-overdue','tab-mydata','tab-task','act:profile','act:stafflist'] },   // gộp hồ sơ khách hàng + hồ sơ nhân viên
    { k:'sc',  t:'💬 Social',               ids:['tab-chat','tab-teamchat','tab-media','plib'] },
    { k:'kho', t:'📦 Kho',                 ids:['act:kho'] },
    { k:'tv',  t:'🧰 Tác vụ',               ids:['tab-zaloai','act:bc','act:bct','act:bcstat','act:futpl','act:bday','act:conndiag'] },
    { k:'rp',  t:'📊 Báo cáo',              ids:['dailybrief','dashboard','salesreport','commclose','topsp','pancake','kpipancake','mktchecklist','act:fureport','act:teamai'] },
    { k:'cs',  t:'🔀 Cài đặt chia số',      ids:['act:assign','act:autoassign','act:assignhist','act:leadassign','act:leadreport'] },
    { k:'tm',  t:'👥 Cài đặt team',         ids:['team','act:salematch','act:pancakemap','act:poskey','act:basekey','act:ordersale','act:splitextra','act:acct'] },
    { k:'up',  t:'📤 Up data',              ids:['uploaddata','act:upload','act:sync','act:fullsync','act:dup'] },
    // 🎨 Giao diện & trợ giúp: tuỳ chọn CÁ NHÂN dùng được ở mọi vai trò, tách khỏi ⚙ Settings (chỉ còn cấu hình quản trị) để người mới không phải lục trong 17 mục.
    // PHẢI đứng TRƯỚC 'st': mục chưa khai báo dồn vào nhóm CUỐI ("Khác", xem gOf) nên Settings phải luôn là nhóm cuối.
    { k:'ui',  t:'🎨 Giao diện & trợ giúp',  ids:['act:theme','act:help','act:sakura','act:mascot','act:garden'] },
    { k:'st',  t:'⚙ Settings',              ids:['act:roles','act:dept','act:errlog','config','act:cstatus','act:khstatus','act:cfield','act:tier','act:promo','audit','act:clear','act:taskflow','act:kenhflow','act:orderflow','act:thuongprog','act:thuongsale'] }
  ];
  // Mục "hành động" (mở modal có sẵn, không phải tab). admin:true = chỉ tài khoản admin thấy.
  var ACTS = {
    roles:      { t:'🛡 Phân quyền', f:'openRoleSettings', admin:true },
    dept:       { t:'🏢 Phòng ban', f:'openDeptSettings', admin:true },
    help:       { t:'❓ Hướng dẫn sử dụng', f:'openHelpModal', open:true },
    theme:      { t:function(){ return (typeof _themeIsDark==='function' && _themeIsDark()) ? '☀ Chế độ sáng' : '🌙 Chế độ tối'; }, f:'toggleTheme', open:true },
    sakura:     { t:function(){ return (typeof _sakuraLabel==='function') ? _sakuraLabel() : '🌸 Cánh đào rơi'; }, f:'toggleSakura', open:true },
    mascot:     { t:function(){ return (typeof _mascotLabel==='function') ? _mascotLabel() : '🐶 Linh vật Samoyed'; }, f:'toggleMascot', open:true },
    garden:     { t:function(){ return (typeof _gardenLabel==='function') ? _gardenLabel() : '🌼 Vườn hoa-bướm-ong'; }, f:'toggleGarden', open:true },
    errlog:     { t:'🐞 Nhật ký lỗi (máy này)', f:'openErrLogModal', admin:true },
    notif:      { t:function(){ return (typeof _ntLabel==='function') ? _ntLabel() : '🔔 Thông báo'; }, f:'openNotifModal' },
    kho:        { t:'📦 Tồn kho', f:'openKhoModal' },
    conndiag:   { t:'🩺 Chẩn đoán kết nối', f:'openConnDiag' },
    profile:    { t:'🪪 Hồ sơ nhân viên', f:'openProfileModal' },
    stafflist:  { t:'👥 Danh sách hồ sơ nhân viên', f:'openStaffListModal', admin:true },   // chỉ admin: ra danh sách nhân viên → bấm 1 người mở đúng màn hồ sơ như hồ sơ cá nhân (js/47)
    salematch:  { t:'🔗 Khớp sale', f:'openSaleMatchModal', admin:true },
    pancakemap: { t:'🔗 Khớp tên Pancake', f:'openPancakeNameMapModal', admin:true },
    poskey:     { t:'🔌 Kết nối POS (API key)', f:'posKeyOpen_', admin:true, owner:'duyenht' },   // module nạp-khi-cần js/109-pos-key.js (stub ở dưới)
    basekey:    { t:'🔗 Kết nối Base (API)', f:'baseKeyOpen_', admin:true, owner:'duyenht' },   // module nạp-khi-cần js/112-base-key.js (stub ở dưới); chỉ duyenht
    posorders:  { t:'🛒 Đơn POS', f:'polOpen_', admin:true },
    lucky:      { t:'🎁 Mã bốc thăm', f:'luckyOpen_' },   // module nạp-khi-cần js/111-lucky.js (stub ở dưới); mọi tài khoản đăng nhập
    ordersale:  { t:'📌 Ép sale theo đơn', f:'openOrderSaleOvrModal', admin:true },
    splitextra: { t:'🧮 Chia đơn theo KT (bổ sung)', f:'openAcctExtraModal', admin:true },
    acct:       { t:'🔑 Tài khoản đăng nhập', f:'openAcctModal', admin:true },
    taskflow:   { t:'🧩 Quy trình công việc', f:'openTaskFlowManager', admin:true },
    kenhflow:   { t:'🔀 Luồng lên đơn', f:'openKenhFlowConfig', admin:true },
    orderflow:  { t:'🔁 Luồng trạng thái đơn', f:'openOrderStatusFlow', admin:true },
    thuongprog: { t:'🏆 Chương trình thưởng (mở full màn hình)', f:'openThuongSale', arg:'prog', admin:true },
    thuongsale: { t:'🏆 Thưởng Sale (thử việc / chính thức)', f:'openThuongSale', admin:true },
    assign:     { t:'👥 Chia data', f:'openAssignModal', admin:true },
    autoassign: { t:'⏰ Chia tự động', f:'openAssignModal', tab:'auto', admin:true },
    assignhist: { t:'📋 Lịch sử chia', f:'openAssignModal', tab:'history', admin:true },
    leadassign: { t:'👥 Data của team (chia lại)', f:'openLeadModal', lead:true, open:true },
    leadreport: { t:'📊 Báo cáo nhân viên', f:'openLeadModal', arg:'report', lead:true, open:true },
    upload:     { t:'📂 Tải file Excel', click:'fi' },
    sync:       { t:'↓ Sync GS', f:'syncFromGS', arg:{pullOrders:true,manual:true} },
    fullsync:   { t:'🔁 Đồng bộ 2 chiều (tải + đẩy)', f:'fullSyncOrdersToGS', admin:true },
    dup:        { t:'🗑️ Đơn trùng', f:'openDupOrdersModal', admin:true },
    bc:         { t:'📣 Chiến dịch từ danh sách lọc', f:'openBroadcastFromCurrentFilter' },
    bct:        { t:'🎯 Chiến dịch theo sản phẩm', f:'openBctModal' },
    teamai:     { t:'🤖 AI phân tích team', f:'openTeamAnalysisModal', admin:true },
    bcstat:     { t:'📊 TK chiến dịch', f:'openBcStatModal' },
    futpl:      { t:'📨 Mẫu hỏi thăm tự động', f:'openFuTplModal' },
    fureport:   { t:'📞 Chăm sóc theo mốc', f:'openFuReport' },
    bday:       { t:'🎂 Mẫu sinh nhật', f:'openBdayTplModal' },
    cstatus:    { t:function(){ return '⚙ ' + (typeof FIELD_LABEL_CS!=='undefined'?FIELD_LABEL_CS:'Tình trạng chăm sóc'); }, f:'openCareStatusModal', admin:true },
    khstatus:   { t:function(){ return '⚙ ' + (typeof FIELD_LABEL_KH!=='undefined'?FIELD_LABEL_KH:'Trạng thái KH'); }, f:'openKhStatusModal', admin:true },
    tier:       { t:'🏅 Cấu hình hạng KH', f:'openTierConfig', admin:true },
    promo:      { t:'🎁 Cấu hình khuyến mãi', f:'openPromoConfig', admin:true },
    cfield:     { t:'➕ Trường tự tạo', f:'openCustomFieldsModal', admin:true },
    clear:      { t:'🧹 Xóa data trên máy', f:'clearData', admin:true }
  };
  if (window.LazyJs) LazyJs.stub('posorders', ['polOpen_']);
  if (window.LazyJs) LazyJs.stub('lucky', ['luckyOpen_', 'luckyHomeCreate_', 'luckyHomeCopy_', 'luckyHomeClear_']);   // bấm mục 🎁 hoặc bấm ô nhanh ở trang chủ → nạp js/111-lucky.js rồi chạy
  if (window.LazyJs) LazyJs.stub('poskey', ['posKeyOpen_']);
  if (window.LazyJs) LazyJs.stub('basekey', ['baseKeyOpen_']);   // bấm mục 🔗 → nạp js/112-base-key.js rồi mở hộp thoại   // bấm mục 🔌 → nạp js/109-pos-key.js rồi mở hộp thoại
  window._SN_GROUPS = GROUPS; window._SN_ACTS = ACTS;   // cho trang Phân quyền (js/40-fn-rolesettings.js) liệt kê hạng mục
  function isAdm(){ try { return (typeof _authAccount!=='undefined' && _authAccount && _authAccount.role==='admin') || (typeof _bootstrapAdmin!=='undefined' && _bootstrapAdmin); } catch(e){ return false; } }
  // owner:'x' = CHỈ tài khoản đăng nhập có username x thấy/chạy (Duyên 15/12/2026: API key POS chỉ duyenht). Chốt thật nằm ở máy chủ (_posKeyAdmin_); đây chỉ ẩn giao diện.
  function isOwnerOk(a){ try { if (!a || !a.owner) return true; return typeof _authAccount!=='undefined' && !!_authAccount && String(_authAccount.username||'').trim().toLowerCase() === String(a.owner).toLowerCase(); } catch(e){ return false; } }
  function runAct(k){
    var a = ACTS[k]; if (!a) return;
    if (!isOwnerOk(a)) { try { if (typeof toast === 'function') toast('Mục này chỉ dành cho tài khoản ' + a.owner + '.'); } catch(e){} return; }
    setOpen(false);
    if (a.click) { var inp = document.getElementById(a.click); if (inp) inp.click(); return; }
    try {
      var fn = window[a.f];
      if (typeof fn !== 'function') { if (typeof toast==='function') toast('Chức năng chưa sẵn sàng'); return; }
      fn(a.arg);
      if (a.tab && typeof switchAssignTab === 'function') {
        var tabs = document.querySelectorAll('#assign-modal .assign-tab'), idx = {create:0,history:1,report:2,auto:3}[a.tab];
        switchAssignTab(a.tab, tabs[idx]);
      }
    } catch(e){ console.warn('sidenav act', k, e); if (typeof toast==='function') toast('Lỗi mở: ' + e.message); }
  }
  var closed = {};
  try { closed = JSON.parse(localStorage.getItem('sn_closed') || '{}') || {}; } catch(e){ closed = {}; }
  function gOf(id){ for (var i=0;i<GROUPS.length;i++){ var j=GROUPS[i].ids.indexOf(id); if(j>=0) return {g:i,j:j}; } return {g:GROUPS.length-1,j:50}; }
  function layout(){
    var t = tabsEl(); if (!t) return;
    var activeG = null;
    var _a = t.querySelector('.tab.active[data-bar-id]'); if (_a) activeG = GROUPS[gOf(_a.getAttribute('data-bar-id')).g].k;
    GROUPS.forEach(function(g,gi){
      var h = t.querySelector('.sn-gh[data-k="'+g.k+'"]');
      if (!h){
        h = document.createElement('div'); h.className = 'sn-gh'; h.setAttribute('data-k', g.k);
        h.innerHTML = '<span>'+g.t+'</span>' + (g.direct ? '' : '<span class="sn-car" aria-hidden="true"></span>'); // dấu +/− vẽ bằng CSS (không dùng ký tự mũi tên)
        h.addEventListener('click', function(e){ e.stopPropagation(); if (g.direct) { runAct(g.direct); return; } closed[g.k] = !closed[g.k]; try{localStorage.setItem('sn_closed', JSON.stringify(closed));}catch(x){} layout(); });
        t.appendChild(h);
      }
      h.style.order = String(gi*100);
    });
    var cnt = {};
    var demo = document.body.classList.contains('demo-mode') || (typeof currentUser!=='undefined' && currentUser && currentUser.role==='demo');
    Object.keys(ACTS).forEach(function(k){
      var el = t.querySelector('.sn-act[data-act="'+k+'"]');
      if (!el){
        el = document.createElement('div'); el.className = 'sn-act'; el.setAttribute('data-act', k); el.textContent = (typeof ACTS[k].t==='function' ? ACTS[k].t() : ACTS[k].t);
        el.addEventListener('click', function(e){ e.stopPropagation(); runAct(k); });
        t.appendChild(el);
      }
      if (typeof ACTS[k].t==='function') { var _nl = ACTS[k].t(); if (el.textContent !== _nl) el.textContent = _nl; } // chỉ gán khi đổi, tránh MutationObserver gọi layout lặp
      var r = gOf('act:'+k), g = GROUPS[r.g];
      el.setAttribute('data-sn-g', g.k);
      el.style.order = String(r.g*100 + 1 + r.j);
      var ok = !demo && (!ACTS[k].lead || (typeof currentUser!=='undefined' && currentUser && currentUser.role==='leader' && !isAdm())) && (!ACTS[k].admin || isAdm()) && isOwnerOk(ACTS[k]) && (isAdm() || ACTS[k].admin || ACTS[k].open || typeof _featAllowed !== 'function' || _featAllowed('act:' + k));   // phân quyền theo vai trò/bộ phận (js/40)
      if (ok) cnt[g.k] = (cnt[g.k]||0) + 1;
      el.classList.toggle('sn-hide', !ok || (!!closed[g.k]) || !!g.direct);   // nhóm direct: chính tiêu đề là nút bấm, mục con luôn ẩn
    });
    t.querySelectorAll('.tab[data-bar-id]').forEach(function(el){
      var id = el.getAttribute('data-bar-id');
      if (id === 'reportsgroup') return;
      var r = gOf(id), g = GROUPS[r.g];
      el.setAttribute('data-sn-g', g.k);
      el.style.order = String(r.g*100 + 1 + r.j);
      if (el.classList.contains('active')) activeG = g.k;
      var hid = el.style.display === 'none';
      // "Quá hạn" đã gộp vào màn "Lịch chăm sóc" (công tắc Theo tuần | Quá hạn) -> ẩn mục riêng, TRỪ khi tài khoản chỉ được cấp quyền Quá hạn mà không có Lịch chăm sóc
      var _mergedOver = (id === 'tab-overdue') && (typeof _tabAllowedForUser !== 'function' || _tabAllowedForUser('tab-schedule'));
      if (_mergedOver) hid = true;
      if (!hid && !g.direct) cnt[g.k] = (cnt[g.k]||0) + 1;
      el.classList.toggle('sn-hide', !!closed[g.k] || _mergedOver || !!g.direct);
      el.classList.toggle('sn-direct', !!g.direct);
    });
    GROUPS.forEach(function(g){
      var h = t.querySelector('.sn-gh[data-k="'+g.k+'"]');
      h.style.display = cnt[g.k] ? '' : 'none';          // nhóm rỗng (do phân quyền) -> ẩn luôn tiêu đề
      h.classList.toggle('sn-closed', !!closed[g.k]);
      if (g.direct) h.style.boxShadow = (activeG === g.k) ? 'inset 3px 0 0 currentColor' : '';   // đang ở màn này thì sáng thanh bên trái
    });
  }
  function init(){
    if (btn()) return;
    var hdr = document.querySelector('header'), dv = document.getElementById('data-view');
    if (!hdr || !dv) return;
    var b = document.createElement('button');
    b.id = 'sn-toggle'; b.type = 'button'; b.title = 'Mở/đóng menu tác vụ';
    b.addEventListener('click', function(e){ e.stopPropagation(); setOpen(!isOpen()); });
    hdr.insertBefore(b, hdr.firstChild);
    // Ô tìm nhanh cạnh nút Menu: dùng được ở MỌI màn; gõ xong tự chuyển về "Danh sách KH" và lọc theo từ khoá
    var qw = document.createElement('div'); qw.id = 'qs-wrap';
    qw.innerHTML = '<input id="qs-input" type="search" placeholder="' + ((window.matchMedia && window.matchMedia('(max-width:768px)').matches) ? '🔍 Tìm khách' : '🔍 Tìm nhanh: tên, SĐT, mã đơn...') + '" autocomplete="off">';
    hdr.insertBefore(qw, b.nextSibling);
    var nbk = document.createElement('button');
    nbk.id = 'sn-back'; nbk.type = 'button'; nbk.title = 'Quay lại màn trước';
    nbk.addEventListener('click', function(e){ e.stopPropagation(); navBack(); });
    hdr.insertBefore(nbk, qw);
    var qt;
    qw.firstChild.addEventListener('input', function(){
      var v = this.value; clearTimeout(qt);
      qt = setTimeout(function(){
        var si = document.getElementById('search-input'); if (!si) return;
        var tl = document.querySelector('#data-view .tabs [onclick*="switchTab(\'list\'"]');
        if (v && tl && !tl.classList.contains('active')) tl.click();
        si.value = v; si.dispatchEvent(new Event('input', {bubbles:true}));
      }, 350);
    });
    var back = document.createElement('div');
    back.id = 'sn-backdrop';
    back.addEventListener('click', function(){ setOpen(false); });
    document.body.appendChild(back);
    // Chọn 1 mục (trừ nút mở nhóm "Báo cáo" và nút ⚙ tuỳ chỉnh) -> tự ẩn menu
    document.addEventListener('click', function(e){
      if (!isOpen()) return;
      var tab = e.target.closest && e.target.closest('#data-view .tabs .tab');
      if (!tab) return;
      if (tab.id === 'v9tab-reportsgroup' && !e.target.closest('#reportsgroup-list')) return;
      var gk = tab.getAttribute('data-sn-g'); if (gk && closed[gk]) { closed[gk] = false; try{localStorage.setItem('sn_closed', JSON.stringify(closed));}catch(x){} }
      setTimeout(function(){ setOpen(false); refreshLabel(); layout(); }, 0);
    });
    document.addEventListener('keydown', function(e){ if (e.key === 'Escape' && isOpen()) setOpen(false); });
    new MutationObserver(syncVisible).observe(dv, { attributes:true, attributeFilter:['style'] });
    var t = tabsEl();
    if (t) new MutationObserver(refreshLabel).observe(t, { subtree:true, attributes:true, attributeFilter:['class'] });
    window._snLayout = layout;   // js/40-fn-rolesettings.js gọi lại khi quyền đổi
    layout(); refreshLabel(); syncVisible();
    if (t) new MutationObserver(function(m){ if (m.some(function(x){return !x.target.classList||!x.target.classList.contains('sn-gh');}) ) { clearTimeout(init._lt); init._lt=setTimeout(layout,30); } }).observe(t, { childList:true, subtree:true, attributes:true, attributeFilter:['class','style'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  // _injectV9UI thêm tab muộn -> cập nhật lại nhãn
  setTimeout(function(){ try{ var t=document.querySelector('#data-view .tabs'); if(t) t.dispatchEvent(new Event('x')); }catch(e){} refreshLabel(); }, 1200);
})();

// ═══════════════════════════════════════════════════════
//  TÌM THEO MÃ ĐƠN — ô search chính (#search-input). Gõ >=4 ký tự có chữ/số (không phải SĐT thuần)
//  -> hỏi GAS action=searchOrder (ID đơn DT TỔNG + ghi chú đơn Pos) -> xổ danh sách; bấm 1 dòng thì
//  điền SĐT vào ô search để lọc đúng khách đó. Tên/SĐT vẫn lọc như cũ.
// ═══════════════════════════════════════════════════════
var _ordSearchTimer = null, _ordSearchSeq = 0;
function _ordSearchSoon(){
  clearTimeout(_ordSearchTimer);
  var inp = document.getElementById('search-input'), box = document.getElementById('ord-search-res');
  if (!inp || !box) return;
  var q = String(inp.value || '').trim();
  if (q.length < 4 || /^\d{9,11}$/.test(q) || !/\d/.test(q) || typeof gsUrl === 'undefined' || !gsUrl) { box.style.display = 'none'; return; }
  _ordSearchTimer = setTimeout(function(){ _ordSearchRun(q); }, 500);
}
async function _ordSearchRun(q){
  var box = document.getElementById('ord-search-res'); if (!box) return;
  var seq = ++_ordSearchSeq;
  box.style.display = 'block'; box.innerHTML = '<div class="ors-h">Đang tìm mã đơn "' + esc(q) + '"…</div>';
  try {
    var sep = gsUrl.indexOf('?') > -1 ? '&' : '?';
    var r = await fetch(gsUrl + sep + 'action=searchOrder&q=' + encodeURIComponent(q), { redirect:'follow' });
    var j = await r.json();
    if (seq !== _ordSearchSeq) return;
    if (j && j.error) { box.innerHTML = '<div class="ors-h">' + esc(j.error) + '</div>'; return; }
    var rs = (j && j.results) || [];
    if (!rs.length) { box.innerHTML = '<div class="ors-h">Không có đơn nào khớp mã "' + esc(q) + '" (nếu vừa sửa GAS: nhớ deploy lại)</div>'; return; }
    window.__ordSearchRes = rs;
    box.innerHTML = '<div class="ors-h">' + rs.length + ' đơn khớp mã — bấm để mở khách</div>' + rs.map(function(o,i){
      var nm = (typeof customerMap !== 'undefined' && customerMap[o.phone]) ? customerMap[o.phone].name : '';
      return '<div class="ors-i" onclick="_ordSearchPick(' + i + ')"><b>' + esc(o.code) + '</b> · ' + esc(o.phone || '?') + (nm ? ' · ' + esc(nm) : '') +
        '<div class="ors-s">' + esc(o.src) + (o.date ? ' · ' + esc(o.date) : '') + (o.product ? ' · ' + esc(o.product) : '') + '</div></div>';
    }).join('');
  } catch(e){ if (seq === _ordSearchSeq) box.innerHTML = '<div class="ors-h">Lỗi tìm mã đơn: ' + esc(e.message) + '</div>'; }
}
// ── TRA CUU KHACH NGOAI PHAM VI (Duyen yeu cau 2026-10-21) ──
// Sale go DUNG SDT (9-11 so) hoac chon 1 ma don trong o tim kiem thi xem duoc ho so khach du khach khong thuoc ten minh.
// Nguyen nhan goc khong xem duoc: server (scopeMode=enforce) chi tra danh sach khach/don thuoc pham vi cua sale -> khach khac khong co trong
// customerMap, va lookup/searchOrder bi chan/loc. Nay: lookup kem via=search (server bo qua chan + ghi log 'search-out'), nap 1 khach do
// vao customerMap/careData roi dung lai luong cu (mergeRows + buildCustomers). Danh sach khach van loc theo pham vi nhu cu; chi tra cuu tung khach.
window._oosPhones = window._oosPhones || {};   // phone -> true: khach nap qua tim kiem (js/06 wrapper fetch them via=search cho lookup/donOrdersByPhone/cskhDetail)
var _oosState = {};
async function _pullSearchCustomer_(raw){
  var ph = (typeof normPhone === 'function' ? normPhone(raw) : '') || String(raw || '').replace(/\D/g, '');
  if (!ph || typeof gsUrl === 'undefined' || !gsUrl || typeof customerMap === 'undefined') return null;
  if (customerMap[ph]) return ph;
  if (_oosState[ph] === 'loading' || _oosState[ph] === 'fail') return null;
  _oosState[ph] = 'loading';
  try {
    var sep = gsUrl.indexOf('?') > -1 ? '&' : '?';
    var r = await fetch(gsUrl + sep + 'action=lookup&via=search&phone=' + encodeURIComponent(ph), { redirect:'follow' });
    var j = await r.json();
    if (!j || j.error || j.ok === false) { _oosState[ph] = 'fail'; if (typeof toast === 'function') toast((j && j.error) || 'Không tra cứu được khách này'); return null; }
    var care = j.care || null, ords = j.orders || [], ck = j.cskh || [], don = j.don || [];
    if (!care && !ords.length && !ck.length && !don.length) { _oosState[ph] = 'fail'; if (typeof toast === 'function') toast('Không tìm thấy khách với SĐT ' + ph); return null; }
    window._oosPhones[ph] = true;
    if (ords.length && typeof mergeRows === 'function') {
      mergeRows(ords.map(function(o){ return {
        date: o.date ? parseVNDate_(o.date) : null,
        year: parseNum(o.year), month: parseNum(o.month),
        cs: o.cs||'', name: o.name||'', phone: o.phone||ph,
        source: o.source||'', revenue: _normRev(o.revenue),
        product: o.product||'', productDetail: o.productDetail||'',
        status: o.status||'', zalo: o.zalo||'', note: o.note||''
      }; }));
    }
    if (care) {
      careData[ph] = {
        status: care.status||'', zalo: care.zalo||'', cs: care.cs||'', note: care.note||'',
        schedGoi: care.schedGoi||'', schedGoiNote: care.schedGoiNote||'', schedSP: care.schedSP||'', schedSPNote: care.schedSPNote||'',
        schedCS: care.schedCS||'', schedCSNote: care.schedCSNote||'', schedHen: care.schedHen||'', schedHenNote: care.schedHenNote||'',
        updated: care.updated||'', khStatus: care.khStatus||'', nickZalos: care.nickZalos||[], zaloPhones: care.zaloPhones||[],
        birthday: care.birthday||'', tag: care.tag||'', custom: (care.custom && typeof care.custom === 'object') ? care.custom : {}
      };
    }
    if (ck.length && typeof cskhData !== 'undefined' && cskhData) { cskhData[ph] = ck; if (typeof _cskhDetailCache !== 'undefined') _cskhDetailCache[ph] = ck; }
    if (!customerMap[ph]) {   // khach chi co o CareData/CSKH/du lieu don (khong co don DT TONG) -> tao dong toi thieu de hien trong danh sach
      customerMap[ph] = { phone: ph, name: (care && care.name) || (ck.find(function(x){ return x && x.name; }) || {}).name || ph, orders: [],
        sources: new Set(), brands: new Set(), _keys: new Set(), _rawStatus: (care && care.status) || '', _rawZalo: (care && care.zalo) || '', _rawNote: (care && care.note) || '' };
    }
    buildCustomers();
    _oosState[ph] = 'done';
    return customerMap[ph] ? ph : null;
  } catch (e) { _oosState[ph] = 'fail'; if (typeof toast === 'function') toast('Lỗi tra cứu khách: ' + (e && e.message || e)); return null; }
}
async function _ordSearchPick(i){
  var o = (window.__ordSearchRes || [])[i], inp = document.getElementById('search-input'), box = document.getElementById('ord-search-res');
  if (box) box.style.display = 'none';
  if (!o || !o.phone || !inp) return;
  var ph = (typeof normPhone === 'function' ? normPhone(o.phone) : '') || o.phone;
  if (typeof customerMap !== 'undefined' && !customerMap[ph] && !customerMap[o.phone]) await _pullSearchCustomer_(ph);   // khach ngoai pham vi: nap rieng khach nay
  var key = (typeof customerMap !== 'undefined' && customerMap[o.phone]) ? o.phone : ph;
  inp.value = key;
  if (typeof applyFilters === 'function') applyFilters();
  if (typeof openDp === 'function' && typeof customerMap !== 'undefined' && customerMap[key]) { try { openDp(key); } catch(e){} }
}
document.addEventListener('click', function(e){
  var box = document.getElementById('ord-search-res');
  if (box && box.style.display !== 'none' && !e.target.closest('.search-wrap')) box.style.display = 'none';
});

// ═══════════════════════════════════════════════════════
//  TÌM NHANH → MỞ THẺ KHÁCH BÊN PHẢI, dùng được ở MỌI màn (2026-10-23, Duyên yêu cầu)
//  Dùng chung cho ô header (#qs-input) và ô trên thanh Báo cáo (#rpt-qs-input).
//  LÝ DO GỐC phải mở 2 tab CRM: màn Báo cáo (body.rpt-mode) ẩn cả header nên không còn ô tìm; và khung kết quả mã đơn cũ (#ord-search-res)
//  nằm trong Sidebar đang thu gọn nên không thấy. Nay: khung kết quả riêng (#qs-res) hiện ngay dưới ô đang gõ; chọn 1 dòng hoặc Enter
//  => openDp(SĐT) mở ngăn hồ sơ khách trượt từ phải, KHÔNG chuyển tab / không rời báo cáo đang xem.
//  Tìm: SĐT (>=5 số) · tên (không dấu) · mã đơn / mã bộ đếm (>=4 ký tự có số, hỏi GAS searchOrder). Tài khoản test (demo-mode): chỉ khách đã có sẵn.
// ═══════════════════════════════════════════════════════
var _qs = { seq: 0, items: [], idx: -1, timer: null, q: '' };
function _qsFold_(s){ return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
function _qsIsInp_(t){ return !!t && (t.id === 'qs-input' || t.id === 'rpt-qs-input'); }
function _qsBox_(){
  var b = document.getElementById('qs-res');
  if (!b) { b = document.createElement('div'); b.id = 'qs-res'; b.style.display = 'none'; document.body.appendChild(b); }
  return b;
}
function _qsHide_(){ var b = document.getElementById('qs-res'); if (b) b.style.display = 'none'; }
function _qsPlace_(inp){
  var b = _qsBox_(), r = inp.getBoundingClientRect(), w = Math.min(380, window.innerWidth - 12);
  b.style.width = w + 'px';
  b.style.left = Math.max(6, Math.min(r.left, window.innerWidth - w - 6)) + 'px';
  b.style.top = (r.bottom + 2) + 'px';
}
function _qsCustomers_(q){
  var list = (typeof allCustomers !== 'undefined' && allCustomers) || [], out = [];
  var digits = q.replace(/\D/g, ''), isNum = /^[\d\s.+-]+$/.test(q) && digits.length >= 5;
  var nd = isNum ? ((typeof normPhone === 'function' ? normPhone(q) : '') || digits) : '', f = _qsFold_(q);
  for (var i = 0; i < list.length && out.length < 8; i++) {
    var c = list[i]; if (!c) continue;
    if (isNum) { if (String(c.phone || '').indexOf(nd) !== -1) out.push(c); }
    else if (f.length >= 2) {
      if (c._qsn === undefined) c._qsn = _qsFold_(c.name);   // nhớ tên đã bỏ dấu (136k KH: chỉ chuẩn hoá 1 lần)
      if (c._qsn.indexOf(f) !== -1) out.push(c);
    }
  }
  return out;
}
function _qsRender_(inp, loadingOrd, orderErr){
  var b = _qsBox_(), h = '', it = _qs.items;
  it.forEach(function(x, i){
    var cls = 'qs-i' + (i === _qs.idx ? ' on' : '');
    if (x.t === 'c') h += '<div class="' + cls + '" data-i="' + i + '">👤 <b>' + esc(x.name || x.phone) + '</b> · ' + esc(x.phone) + (x.sub ? '<div class="qs-s">' + esc(x.sub) + '</div>' : '') + '</div>';
    else if (x.t === 'p') h += '<div class="' + cls + '" data-i="' + i + '">🔎 Tra cứu khách theo SĐT <b>' + esc(x.phone) + '</b><div class="qs-s">Khách ngoài danh sách đang tải</div></div>';
    else h += '<div class="' + cls + '" data-i="' + i + '">📦 <b>' + esc(x.code) + '</b> · ' + esc(x.phone || 'không có SĐT') + (x.name ? ' · ' + esc(x.name) : '') +
      '<div class="qs-s">' + esc(x.src) + (x.date ? ' · ' + esc(x.date) : '') + (x.product ? ' · ' + esc(x.product) : '') + '</div></div>';
  });
  if (loadingOrd) h += '<div class="qs-h">Đang tìm mã đơn…</div>';
  else if (orderErr) h += '<div class="qs-h">' + esc(orderErr) + '</div>';
  else if (!it.length) h = '<div class="qs-h">Không có khách / đơn nào khớp "' + esc(_qs.q) + '"</div>';
  b.innerHTML = h; _qsPlace_(inp); b.style.display = 'block';
}
async function _qsRun_(inp){
  var q = String(inp.value || '').trim(), seq = ++_qs.seq;
  _qs.q = q; _qs.idx = -1; _qs.items = [];
  if (q.length < 2) { _qsHide_(); return; }
  var demo = document.body.classList.contains('demo-mode');
  var items = [];
  _qsCustomers_(q).forEach(function(c){ items.push({ t: 'c', phone: c.phone, name: c.name, sub: ((typeof careData !== 'undefined' && careData[c.phone]) || {}).cs || '' }); });
  var digits = q.replace(/\D/g, ''), isPhone = /^[\d\s.+-]+$/.test(q) && digits.length >= 9 && digits.length <= 11;
  if (isPhone && !items.length && !demo) items.push({ t: 'p', phone: (typeof normPhone === 'function' ? normPhone(q) : '') || digits });
  _qs.items = items;
  var needOrd = !demo && q.length >= 4 && /\d/.test(q) && !/^[\d\s.+-]+$/.test(q) && typeof gsUrl !== 'undefined' && !!gsUrl;
  _qsRender_(inp, needOrd);
  if (!needOrd) return;
  try {
    var sep = gsUrl.indexOf('?') > -1 ? '&' : '?';
    var r = await fetch(gsUrl + sep + 'action=searchOrder&q=' + encodeURIComponent(q), { redirect: 'follow' });
    var j = await r.json();
    if (seq !== _qs.seq) return;   // đã gõ tiếp -> bỏ kết quả cũ
    if (j && j.error) { _qsRender_(inp, false, j.error); return; }
    ((j && j.results) || []).forEach(function(o){
      var nm = (typeof customerMap !== 'undefined' && customerMap[o.phone]) ? customerMap[o.phone].name : '';
      _qs.items.push({ t: 'o', phone: o.phone, code: o.code, src: o.src, date: o.date, product: o.product, name: nm });
    });
    _qsRender_(inp, false);
  } catch (e) { if (seq === _qs.seq) _qsRender_(inp, false, 'Lỗi tìm mã đơn: ' + (e && e.message || e)); }
}
async function _qsPick_(i){
  var it = _qs.items[i]; if (!it) return;
  _qsHide_();
  var ph = (typeof normPhone === 'function' ? normPhone(it.phone) : '') || String(it.phone || '').replace(/\D/g, '');
  if (!ph) { if (typeof toast === 'function') toast('Đơn này không có SĐT khách để mở hồ sơ'); return; }
  if (typeof customerMap === 'undefined') return;
  if (!customerMap[ph] && !customerMap[it.phone]) {
    if (document.body.classList.contains('demo-mode')) { if (typeof toast === 'function') toast('Tài khoản test chỉ xem được khách có sẵn trong danh sách'); return; }
    ph = await _pullSearchCustomer_(ph);   // khách ngoài phạm vi: nạp riêng khách này (có toast lỗi bên trong)
    if (!ph) return;
  }
  var key = customerMap[it.phone] ? it.phone : ph;
  if (typeof openDp === 'function' && customerMap[key]) { try { openDp(key); } catch (e) {} }
}
document.addEventListener('input', function(e){
  if (!_qsIsInp_(e.target)) return;
  var inp = e.target; clearTimeout(_qs.timer);
  _qs.timer = setTimeout(function(){ _qsRun_(inp); }, 300);
});
document.addEventListener('keydown', async function(e){
  if (!_qsIsInp_(e.target)) return;
  var inp = e.target, box = document.getElementById('qs-res'), open = !!box && box.style.display !== 'none';
  if (e.key === 'Escape') { _qsHide_(); return; }
  if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && open && _qs.items.length) {
    e.preventDefault();
    _qs.idx = (_qs.idx + (e.key === 'ArrowDown' ? 1 : -1) + _qs.items.length) % _qs.items.length;
    _qsRender_(inp, false); return;
  }
  if (e.key === 'Enter') {
    e.preventDefault(); clearTimeout(_qs.timer);
    if (String(inp.value || '').trim() !== _qs.q || !open) await _qsRun_(inp);   // chưa tìm xong / đổi từ khoá -> tìm ngay rồi mới chọn
    if (_qs.items.length) _qsPick_(_qs.idx >= 0 ? _qs.idx : 0);
  }
});
document.addEventListener('click', function(e){
  var it = e.target.closest && e.target.closest('#qs-res .qs-i');
  if (it) { _qsPick_(+it.getAttribute('data-i')); return; }
  if (!(e.target.closest && e.target.closest('#qs-res')) && !_qsIsInp_(e.target)) _qsHide_();
});

// ═══════════════════════════════════════════════════════
//  MỞ HỒ SƠ KHÁCH TỪ BẤT KỲ BẢNG ĐƠN NÀO (2026-10-23, Duyên yêu cầu: "chỗ nào check đơn có mã đơn/SĐT đều mở được hồ sơ khách")
//  Cách dùng ở chỗ vẽ bảng: _custLinkHtml_(sdt, 'nội dung hiển thị') -> chữ bấm được; click (bắt ở document, 1 chỗ duy nhất) -> _openCustomerByPhone_.
//  Khách ngoài danh sách đang tải => nạp riêng bằng _pullSearchCustomer_ rồi openDp (openDp im lặng không mở nếu khách chưa có trong allCustomers — lý do
//  các nút gọi openDp trực tiếp "bấm không ra gì"). Tài khoản test (demo-mode) chỉ mở khách có sẵn. (js/28 _bdOpenCustomer_ là bản riêng cùng logic cho popup đơn K.)
// ═══════════════════════════════════════════════════════
async function _openCustomerByPhone_(phone){
  var ph = (typeof normPhone === 'function' ? normPhone(phone) : '') || String(phone || '').replace(/\D/g, '');
  if (!ph || typeof customerMap === 'undefined' || typeof openDp !== 'function') return;
  if (!customerMap[ph] && customerMap[phone]) ph = String(phone);
  if (!customerMap[ph]) {
    if (document.body.classList.contains('demo-mode')) { if (typeof toast === 'function') toast('Tài khoản test chỉ xem được khách có sẵn trong danh sách'); return; }
    ph = await _pullSearchCustomer_(ph);
    if (!ph) return;
  }
  try { openDp(ph); } catch (e) {}
}
function _custLinkHtml_(phone, inner, tip){
  var p = String(phone == null ? '' : phone).trim();
  if (p.replace(/\D/g, '').length < 6) return inner;   // không có SĐT hợp lệ -> chữ thường
  return '<span class="cust-link" data-cust-phone="' + esc(p) + '" title="' + esc(tip || 'Bấm để mở hồ sơ khách') + '">' + inner + '</span>';
}
document.addEventListener('click', function(e){
  var t = e.target.closest && e.target.closest('[data-cust-phone]');
  if (!t) return;
  e.stopPropagation(); e.preventDefault();   // capture: không kích hoạt onclick của dòng/ô cha (vd mở popup đơn)
  _openCustomerByPhone_(t.getAttribute('data-cust-phone'));
}, true);

