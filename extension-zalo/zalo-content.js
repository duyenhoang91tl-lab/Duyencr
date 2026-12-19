// Duyen AI - content script Ver 14.18.12.7.26 (gio.phut.ngay.thang.nam xuat ban)
// v15.5: Kich ban gui hang loat doi lai thanh 1 KICH BAN GOC (CS go/sua) + 3 KICH BAN AI sinh THEM
//        (prompt bat buoc AI chi doi rat it cau chu, khong duoc doi y/van phong/the loai);
//        Them nut "⛶ Phong to" mo khung lon cho o tin nhan/kich ban/goi y AI dai, doc xong dong lai
// v15.4: Gioi han 200 khach/ngay cho gui hang loat (dem chung moi chien dich tren may nay,
//        dat moc thi tu dong tam ngung + canh bao, CS phai bam "Kich hoat lai" moi gui tiep);
//        Them "4 kich ban AI" moi chien dich (AI viet lai giu noi dung goc, CS xem/sua/duyet
//        truoc khi luu) - khi gui se tu dong luan phien qua cac kich ban da duyet
// v15.3: Tu dong cap nhat tinh trang ket ban Zalo ve Sasum khi chay chien dich
//        (Gui ket ban->Chua ket ban; Da gui/Huy yeu cau->Chua dong y; ten co CTN->Chan;
//         ten co NHD->Zalo ngung hd; khong thay gi->Da ket ban; trung trang thai cu->bo qua)
// v15.2: Dinh tuyen gui theo Nick Zalo (perPhoneNick tu CareData.nickZalos);
//        khong danh dau skipped/failed len server nua -> nick khac van gui duoc
// v15.1: Dong bo gan-tuc-thoi - tu dong poll GAS moi 6s khi panel dang mo de lay
//        thay doi tu Sasum (hoac tu Zalo AI o may khac) ma khong ghi de field CS dang sua
// v15.0: An muc "CS cham soc" & "Nick Zalo dang dung" (tu dong lay tu thanh tren, dong bo Sasum);
//        Ghi chu CS chuyen sang dang JSON [{text,user,time}] + nut "+" giong Sasum (co lich su, xoa tung muc)
// v14.7: Nick Zalo selector, Trang thai KH, reminder polling, extended ZALO_STATUSES
(function () {
  'use strict';

  // Backend GAS dung chung voi Duyen AI - Pancake — dat san de cai moi KHONG can dan
  // lai URL thu cong nua. Neu CS da tung luu URL khac (chrome.storage co gia tri), gia
  // tri da luu luon duoc uu tien; default nay chi ap dung khi cai lan dau/chua tung luu.
  const OLD_SASUM_GAS_URL = 'https://script.google.com/macros/s/AKfycbwPQ4HwD8R1HQFtU0xQslqGgr4HSlgzQlWFZs-8mtVY1CK9kBvwJWsIOzVuj6WM1mg-/exec';
  const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbx3QT6YIzQ7SQEwQPkljVeEdmTSBQQSxtTp2hTFYOeCKB_K4BHcUTSLi54LlmB9q_E6sQ/exec';
  let GAS_URL = '';
  // Buoc 3b/4a bao mat (2026-10-11): moi request toi GAS kem src=zalo + khoa extension `ek` (nhap o trang Cai dat, luu chrome.storage.local
  // 'ome_ext_key') de GAS ghi log biet nguon goi. Hien CHUA chan gi. Khong dung ten `key` vi getSetting&key=... da dung.
  (function () {
    const _origFetch = window.fetch.bind(window);
    const DEFAULT_EXT_KEY = '11223344';   // khoa mac dinh (Duyen 17/12/2026): chua nhap khoa rieng o Cai dat thi dung khoa nay
    let EXT_KEY = DEFAULT_EXT_KEY;
    try {
      chrome.storage.local.get(['ome_ext_key'], (r) => { EXT_KEY = (r && r.ome_ext_key) || DEFAULT_EXT_KEY; });
      chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c.ome_ext_key) EXT_KEY = c.ome_ext_key.newValue || DEFAULT_EXT_KEY; });
    } catch (e) {}
    window.fetch = function (u, o) {
      try {
        if (typeof u === 'string' && GAS_URL && u.indexOf(GAS_URL) === 0) {
          if (o && o.method && String(o.method).toUpperCase() === 'POST') {
            if (typeof o.body === 'string' && o.body.charAt(0) === '{') {
              const rest = o.body.slice(1);
              o = Object.assign({}, o, { body: '{"src":"zalo"' + (EXT_KEY ? ',"ek":' + JSON.stringify(EXT_KEY) : '') + (/^\s*\}/.test(rest) ? '' : ',') + rest });
            }
          } else {
            const add = [];
            if (!/[?&]src=/.test(u)) add.push('src=zalo');
            if (EXT_KEY && !/[?&]ek=/.test(u)) add.push('ek=' + encodeURIComponent(EXT_KEY));
            if (add.length) u += (u.indexOf('?') > -1 ? '&' : '?') + add.join('&');
          }
        }
      } catch (e) {}
      return _origFetch(u, o);
    };
  })();
  let _lookupCache = {};
  let _activeTone = 'Thân thiện';
  let _currentPhone = '';
  let _chatNamePhoneMap = {}; // { 'ten hien thi doan chat (lowercase, trim)': phone } — HOC CUC BO tren may nay
  // qua nut "🔗 Liên kết đoạn chat này". Zalo hien BIET DANH da luu cho khach da ket ban (khong con
  // hien so DT) nen khong the tu tach so bang regex — phai de CS xac nhan 1 lan, sau do tu nhan dien.
  let _currentCustData = null;
  let _cfgVisible = false;
  let _chatHistory = []; // luu tin nhan khach, khong hien thi trong textarea
  let _histVisible = false;
  let _currentCS = ''; // CS dang dung, luu vao chrome.storage
  let _currentZaloNick = ''; // Nick Zalo CS dang dung, sticky
  let _zaloNickList = []; // danh sach nick tu GAS
  let _useProducts = false; // nut 'Tra cuu san pham' — mac dinh TAT (prompt nhe, khong nap kien thuc SP)
  let _lastServerCare = {}; // baseline lan tra cuu/poll gan nhat, dung de biet CS co dang sua field nao khong
  let _pollInFlight = false;
  let _carePollStarted = false;

  // ── BROADCAST (gui tin hang loat) state ──
  let _bcRunning = false;
  let _bcPaused = false;
  let _bcStopFlag = false;
  let _bcQueue = [];
  let _bcLog = [];
  // Delay giua 2 khach (giay) - de ngau nhien cho giong nguoi that, tranh bi Zalo han che
  let _bcDelayMinSec = 45;
  let _bcDelayMaxSec = 90;
  // Cu sau bao nhieu tin thi nghi dai 1 lan
  let _bcBatchPauseEvery = 15;
  let _bcBatchPauseMin = 6;
  // Co kiem tra khop Nick Zalo dang dung voi Nick phu trach cua chien dich truoc khi gui khong
  // (mac dinh TAT vi du lieu Nick Zalo theo khach/chien dich chua duoc dong bo day du)
  let _bcCheckNick = false;
  // Tu dong soan goi y AI ngay khi mo doan chat da nhan dien duoc SDT (khong can bam
  // Lay TN / Tao goi y thu cong) — mac dinh TAT, CS tu bat trong Cai dat neu muon.
  let _autoAiReply = false;
  let _autoAiLastPhone = ''; // tranh soan lap lai nhieu lan cho cung 1 doan chat dang mo
  let _autoAiPerPhone = {}; // {[phone]: true/false} — CS bat/tat rieng cho tung khach, ghi de cai dat chung
  // Bo loc + an/hien danh sach chien dich
  let _bcSearch = '';
  let _bcDateFrom = '';
  let _bcDateTo = '';
  let _bcHidden = {};        // {campId: true} — luu rieng tung may (chrome.storage)
  let _bcActive = {};        // {campId: true} — KICH HOAT rieng tung may: ai bat thi may do moi chay duoc
  let _bcShowHidden = false; // dang xem danh sach da an?
  let _bcRunningCampId = ''; // chien dich dang chay (nut ⏸/⏹ hien theo tung the)

  // ── GIOI HAN 200 KHACH/NGAY (rieng tung may, CS tu kich hoat lai neu muon gui tiep) ──
  const BC_DAILY_LIMIT = 200;
  let _bcDailyDate = '';     // 'YYYY-MM-DD' cua lan dem gan nhat
  let _bcDailyCount = 0;     // so khach da gui THANH CONG hom nay (tinh chung moi chien dich, tren may nay)
  let _bcDailyUnlocked = false; // CS da bam "Kich hoat lai" de vuot moc 200 hom nay chua

  // ── 4 KICH BAN AI (moi campId co the co toi 4 ban tin da CS duyet, gui luan phien) ──
  let _bcVariants = {};      // {campId: [text, ...]} — da CS duyet & luu, luu rieng tung may
  let _bcVariantOpenId = ''; // campId dang mo khung soan kich ban (chi 1 the mo cung luc)
  let _bcVariantDraft = {};  // {campId: [text,...]} — 4 ban AI vua sinh, CHUA luu

  const POLL_INTERVAL_MS = 6000; // dong bo gan-tuc-thoi: kiem tra du lieu moi moi 6 giay khi panel dang mo

  const LOOKUP_TTL = 5 * 60 * 1000;
  const CARE_STATUSES = [
    'Chưa liên hệ','Chưa sử dụng','Hẹn gọi lại sau','Đang sd','Đang tạm ngưng',
    'Knm/Máy bận','Cúp ngang','Thuê bao','Phân vân/Tiềm năng','Chốt',
    'Kcnc/Không hiệu quả','Đặt hộ/Sai số','Bầu'
  ];
  const ZALO_STATUSES = ['','Đã kết bạn','Chưa kết bạn','Chưa đồng ý','Không nhận tn lạ','Chặn','Hủy kết bạn','Không tìm thấy zl','ZL NHD/K có','Zalo ngừng hd'];
  const CUST_STATUS_OPTS = [
  '','1. Không thể kết nối',
  '2.1 Không hiệu quả','2.2 Hiệu quả','2.3 Chưa rõ tác dụng',
  '3. Chưa dùng',
  '4.1 Không hiệu quả','4.2 Đã có kết quả','4.3 Đã đổi sang sản phẩm khác',
  '5. Đang tạm dừng','6. Nhận hộ / Sai số','7. Ngang Cúp','8. Từ chối'
];
  let CS_NAMES = ['','duyenht','thaomt','dieptn','vanntt']; // fallback, se load tu GAS
  let CARE_STATUS_TREE = null; // cay Tinh trang CS load tu GAS (dong bo voi appweb)
  // Truong tu tao (admin them tren app web chinh) — moi truong co cay lua chon rieng, dung chung
  // co che voi Tinh trang CS/Trang thai KH nhung KHONG co san trong extension tu dau, phai tai
  // tu GAS (action=getSetting&key=customFields) — xem loadCustomFields_() ben duoi.
  let CUSTOM_FIELDS = [];

  // ── BUILD PANEL ──
  // Icon AI = MẶT BÉ CHÓ SAMOYED — copy từ CRM (js/38-pro-dock.js proCatIconSvg_) qua Pancake AI (pkCatSvg_), theo yêu cầu Duyên 18/11/2026
  // ("đổi icon AI giống CRM"). Trước đó Zalo AI dùng emoji 🤖. Vẽ SVG thuần, không cần file ảnh; blink=false → không chớp mắt.
  function zaiCatSvg_(px, blink){
    var FUR = '#ffffff', OUT = '#cdbfae', EAR = '#ffd6cf', CX = 32, CY = 35;
    var puffs = [[CX,CY,20.5]];
    for (var i = 0; i < 16; i++){ var ang = i * Math.PI * 2 / 16; puffs.push([+(CX + 18.2*Math.cos(ang)).toFixed(2), +(CY + 16.4*Math.sin(ang)).toFixed(2), 5.6]); }
    function circles(fill, grow){ return puffs.map(function(c){ return '<circle cx="'+c[0]+'" cy="'+c[1]+'" r="'+(c[2]+grow)+'" fill="'+fill+'"/>'; }).join(''); }
    function eye(cx, tilt){
      var b = blink ? '<animate attributeName="ry" values="3.6;3.6;0.5;3.6;3.6" keyTimes="0;0.9;0.93;0.96;1" dur="4.5s" repeatCount="indefinite"/>' : '';
      return '<ellipse cx="'+cx+'" cy="32.5" rx="3.1" ry="3.6" fill="#2b2420" transform="rotate('+tilt+' '+cx+' 32.5)">'+b+'</ellipse>'
        + '<circle cx="'+(cx+1.1)+'" cy="31.2" r="1.2" fill="#fff"/>';
    }
    function ear(pts, inner){ return '<polygon points="'+pts+'" fill="'+OUT+'" stroke="'+OUT+'" stroke-width="6.4" stroke-linejoin="round"/><polygon points="'+pts+'" fill="'+FUR+'" stroke="'+FUR+'" stroke-width="4.4" stroke-linejoin="round"/><polygon points="'+inner+'" fill="'+EAR+'" stroke="'+EAR+'" stroke-width="2.2" stroke-linejoin="round"/>'; }
    var ears = ear('12,27 16,13.5 27,18', '16,22 17,17 21.6,19') + ear('52,27 48,13.5 37,18', '48,22 47,17 42.4,19');
    var muzzle = '<ellipse cx="32" cy="42" rx="9.5" ry="7" fill="#f6efe6"/>';
    var nose = '<path d="M29.2 38.6 Q32 37.2 34.8 38.6 Q34 41.6 32 41.8 Q30 41.6 29.2 38.6Z" fill="#2b2420"/><circle cx="31" cy="38.9" r="0.7" fill="#fff" opacity=".7"/>';
    var smile = '<path d="M32 41.8 L32 43.4 M32 43.4 Q29.6 46.6 26.2 43 M32 43.4 Q34.4 46.6 37.8 43" fill="none" stroke="#5a4a42" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>';
    var tongue = '<path d="M29.8 45.4 Q32 52 34.2 45.4 Q32 46.6 29.8 45.4Z" fill="#ff8fa6" stroke="#e5637f" stroke-width=".8" stroke-linejoin="round"/><path d="M32 46.2 L32 49" stroke="#e5637f" stroke-width=".7" stroke-linecap="round"/>';
    var collar = '<rect x="19" y="53.2" width="26" height="4.6" rx="2.3" fill="#7fd6c2" stroke="#4fae9a" stroke-width="1"/><circle class="zai-cat-ant" cx="32" cy="59.8" r="3" fill="#ffd54f" stroke="#e0a800" stroke-width="1"/><circle cx="31" cy="58.8" r="0.9" fill="#fff"/>';
    return '<svg class="zai-cat" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="'+px+'" height="'+px+'" aria-hidden="true" focusable="false" style="display:block;margin:auto;pointer-events:none">'
      + ears + circles(OUT, 1.2) + circles(FUR, 0)
      + '<ellipse cx="14.5" cy="40" rx="4" ry="2.6" fill="#ff8fa6" opacity=".3"/><ellipse cx="49.5" cy="40" rx="4" ry="2.6" fill="#ff8fa6" opacity=".3"/>'
      + muzzle + eye(23, -8) + eye(41, 8) + nose + smile + tongue + collar + '</svg>';
  }

  function buildPanel() {
    if (document.getElementById('ome-zai-panel')) return;

    const toggle = document.createElement('button');
    toggle.id = 'ome-zai-toggle'; toggle.title = 'Duyên AI'; toggle.innerHTML = zaiCatSvg_(34, false);
    toggle.addEventListener('click', togglePanel);
    document.body.appendChild(toggle);

    const panel = document.createElement('div');
    panel.id = 'ome-zai-panel';

    // Header
    const hdr = document.createElement('div');
    hdr.className = 'zai-hdr';
    hdr.innerHTML = `<div style="flex:1"><div class="zai-hdr-title" style="display:flex;align-items:center;gap:6px"><span style="display:inline-flex;width:24px;height:24px;align-items:center">${zaiCatSvg_(24, false)}</span>Duyên AI <span style="font-size:9px;font-weight:600;opacity:.85">Ver 14.06.12.7.26</span></div><div class="zai-hdr-sub">Tra cứu & gợi ý phản hồi khách</div></div>`;
    const cfgBtn = document.createElement('button');
    cfgBtn.className = 'zai-cfg-btn'; cfgBtn.id = 'zai-cfg-toggle'; cfgBtn.title = 'Cài đặt'; cfgBtn.textContent = '⚙';
    hdr.appendChild(cfgBtn); panel.appendChild(hdr);

    // Config
    const cfg = document.createElement('div');
    cfg.className = 'zai-cfg'; cfg.id = 'zai-cfg'; cfg.style.display = 'none';
    addEl(cfg, 'label', {textContent:'URL Web App GAS (appweb CRM)'});
    const inpGas = addEl(cfg, 'input', {id:'zai-gas-url', type:'text', placeholder:'https://script.google.com/macros/s/...'});
    addEl(cfg, 'label', {textContent:'🔑 Groq API Key (chính — lưu 1 lần dùng chung cả team)'});
    addEl(cfg, 'input', {id:'zai-gemini-key', type:'text', placeholder:'gsk_... (console.groq.com) — để trống nếu giữ key cũ'});
    addEl(cfg, 'label', {textContent:'🔁 Cerebras API Key (dự phòng 1 — cloud.cerebras.ai)'});
    addEl(cfg, 'input', {id:'zai-cerebras-key', type:'text', placeholder:'csk-... — để trống nếu giữ key cũ'});
    addEl(cfg, 'label', {textContent:'🔁 Gemini API Key (dự phòng 2 — aistudio.google.com/apikey)'});
    addEl(cfg, 'input', {id:'zai-gemini-api-key', type:'text', placeholder:'AIza... — để trống nếu giữ key cũ'});
    addEl(cfg, 'label', {textContent:'🔁 OpenRouter API Key (dự phòng 3 — openrouter.ai, model google/gemma-2-9b-it:free)'});
    addEl(cfg, 'input', {id:'zai-openrouter-key', type:'text', placeholder:'sk-or-v1-... — để trống nếu giữ key cũ'});
    addEl(cfg, 'div', {style:'font-size:10px;color:#9ca3af;margin:2px 0 6px', textContent:'AI tự chuyển sang key dự phòng khi Groq hết lượt (lỗi 429). Nên nhập cả 4 để không bao giờ đứng.'});
    addEl(cfg, 'label', {textContent:'📄 Link Google Sheet chi tiết sản phẩm/thành phần (tuỳ chọn, dùng chung cả team)'});
    const inpProdSheet = addEl(cfg, 'input', {id:'zai-product-sheet-url', type:'text', placeholder:'https://docs.google.com/spreadsheets/d/...'});
    addEl(cfg, 'div', {style:'font-size:10px;color:#9ca3af;margin:2px 0 6px', textContent:'Hỗ trợ nhiều tab (mỗi tab 1 hãng), dòng 1 mỗi tab là tiêu đề cột, cột đầu là tên sản phẩm. Sheet phải chia sẻ "Bất kỳ ai có liên kết – Xem" hoặc chia sẻ cho tài khoản chạy GAS. AI sẽ tự tìm đúng vài sản phẩm khớp với câu hỏi/ngữ cảnh (không nhét cả sheet) để tư vấn chính xác.'});
    addEl(cfg, 'label', {textContent:'📁 Link thư mục Drive kiến thức (PDF/Doc/Sheet, tuỳ chọn, dùng chung cả team)'});
    const inpDriveKnow = addEl(cfg, 'input', {id:'zai-drive-knowledge-url', type:'text', placeholder:'https://drive.google.com/drive/folders/...'});
    addEl(cfg, 'div', {style:'font-size:10px;color:#9ca3af;margin:2px 0 6px', textContent:'Đọc Google Sheet/Google Doc trực tiếp; file ảnh trong thư mục sẽ được bỏ qua (chỉ dùng phần văn bản). File PDF: nếu không đọc được, vào Drive bấm chuột phải file PDF → Mở bằng → Google Tài liệu (Drive tự nhận diện chữ), AI sẽ đọc được bản Doc đó bình thường. Thư mục phải chia sẻ giống cách chia sẻ Sheet ở trên. AI chỉ lấy đúng vài đoạn khớp câu hỏi, không nhét cả thư mục.'});
    addEl(cfg, 'label', {textContent:'🖼️ Link thư mục ảnh sản phẩm (riêng, tuỳ chọn — để gửi ảnh thật cho khách)'});
    const inpDriveImg = addEl(cfg, 'input', {id:'zai-drive-images-url', type:'text', placeholder:'https://drive.google.com/drive/folders/...'});
    addEl(cfg, 'div', {style:'font-size:10px;color:#9ca3af;margin:2px 0 6px', textContent:'Có thể để ảnh thẳng trong thư mục này, hoặc chia theo 1 cấp thư mục con — mỗi thư mục con 1 sản phẩm (khuyên dùng, vì ảnh bên trong đặt tên gì cũng được, AI sẽ so theo TÊN THƯ MỤC CON). Nếu bỏ trống, AI dùng tạm thư mục kiến thức ở trên. Thư mục phải chia sẻ giống cách chia sẻ Sheet. Pancake AI/Zalo AI khi trả lời có ảnh khớp sẽ hiện nút "Copy ảnh" — CS tự Ctrl+V dán vào khung chat rồi kiểm tra trước khi Gửi.'});
    const autoAiRow = addEl(cfg, 'label', {style:'display:flex;align-items:center;gap:6px;margin-top:8px;cursor:pointer;font-weight:400;'});
    const autoAiChk = addEl(autoAiRow, 'input', {type:'checkbox', id:'zai-auto-ai-chk'});
    addEl(autoAiRow, 'span', {textContent:'⚡ Tự động soạn 3 câu mở đầu khi mở đoạn chat khách (đỡ phải bấm Lấy TN / Tạo gợi ý)'});
    const saveBtn = addEl(cfg, 'button', {className:'zai-cfg-save', id:'zai-cfg-save', textContent:'💾 Lưu cài đặt'});
    addEl(cfg, 'div', {className:'zai-cfg-hint', textContent:'Key Groq được lưu vào Google Sheets, dùng chung cho cả team.'});
    panel.appendChild(cfg);

    // CS sticky bar
    const csBar = document.createElement('div');
    csBar.id = 'zai-cs-bar';
    csBar.style.cssText = 'background:#f0fdf4;border-bottom:1px solid #bbf7d0;padding:7px 14px;font-size:12px;';
    const csRow = document.createElement('div');
    csRow.style.cssText = 'display:flex;align-items:center;gap:8px;';
    csRow.innerHTML = '<span style="color:#166534;font-weight:700;white-space:nowrap">👤 CS:</span>';
    const csBarSel = document.createElement('select');
    csBarSel.id = 'zai-cs-bar-sel';
    csBarSel.style.cssText = 'flex:1;font-size:12px;padding:3px 6px;border:1px solid #86efac;border-radius:6px;background:#fff;color:#166534;font-weight:600;';
    ['','duyenht','dieptn','thaomt','vanntt'].forEach(s => {
      const o = document.createElement('option'); o.value=s; o.textContent=s||'-- Chọn CS --'; csBarSel.appendChild(o);
    });
    csRow.appendChild(csBarSel);
    const csBarHint = document.createElement('span');
    csBarHint.id = 'zai-cs-bar-hint';
    csBarHint.style.cssText = 'font-size:10px;color:#15803d;';
    csRow.appendChild(csBarHint);
    // Nút "🤖 Hỏi AI" nằm ở hàng CS (Duyên yêu cầu 18/11/2026 — giống Pancake AI: luôn hiện cạnh ô CS). Khối giá của Zalo luôn hiện nên không cần mở mục.
    addEl(csRow, 'button', {className:'zai-btn zai-btn-secondary zai-btn-sm', id:'zai-price-ai-btn', type:'button',
      title:'Hỏi AI về giá — gõ câu hỏi ở ô Tra cứu giá (vd: giá nhẫn bạc trơn size 12) rồi bấm; trả lời văn ngắn, giá lấy từ bảng giá', textContent:'🤖 Hỏi AI', style:'flex:none;white-space:nowrap;'});
    csBar.appendChild(csRow);
    const nzRow = document.createElement('div');
    nzRow.style.cssText = 'display:flex;align-items:center;gap:6px;margin-top:5px;border-top:1px solid #bbf7d0;padding-top:5px;';
    nzRow.innerHTML = '<span style="color:#166534;font-weight:700;white-space:nowrap;font-size:12px">💬 Nick:</span>';
    const nzSel = document.createElement('select');
    nzSel.id = 'zai-nz-sel';
    nzSel.style.cssText = 'flex:1;font-size:12px;padding:3px 6px;border:1px solid #86efac;border-radius:6px;background:#fff;color:#166534;';
    const nzAddBtn = document.createElement('button');
    nzAddBtn.id = 'zai-nz-add';
    nzAddBtn.textContent = '＋';
    nzAddBtn.title = 'Thêm nick mới';
    nzAddBtn.style.cssText = 'background:#15803d;color:#fff;border:none;border-radius:5px;padding:3px 8px;font-size:13px;cursor:pointer;';
    nzRow.appendChild(nzSel);
    nzRow.appendChild(nzAddBtn);
    csBar.appendChild(nzRow);
    panel.appendChild(csBar);

    // ── MENU (gop 3 muc trươc day la 3 thanh tieu de xep chong: Gui hang loat / Quet
    // Zalo / Lich hen — thanh 1 dropdown, chon muc nao hien noi dung muc do) ──
    const menuWrap = document.createElement('div');
    menuWrap.id = 'zai-menu-wrap';
    menuWrap.style.cssText = 'border-bottom:2px solid #e5e7eb;background:#f9fafb;flex-shrink:0;padding:8px 14px;';
    const menuSel = document.createElement('select');
    menuSel.id = 'zai-menu-sel';
    menuSel.style.cssText = 'width:100%;font-size:12px;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;background:#fff;color:#374151;font-weight:700;';
    [
      { v: '', label: '— Chọn mục —' },
      { v: 'bc', label: '📢 Gửi hàng loạt' },
      { v: 'zs', label: '🔍 Quét trạng thái kết bạn Zalo' },
      { v: 'remind', label: '🔔 Lịch hẹn (0)' },
      { v: 'ctkm', label: '🎁 Tra cứu khuyến mãi' },
      { v: 'img', label: '🖼 Tìm ảnh sản phẩm' },
      { v: 'tpl', label: '📚 Tạo mẫu lưu sẵn / Mẫu tư vấn' },
      { v: 'stats', label: '📊 Doanh số & hoa hồng của tôi' },
      { v: 'lucky', label: '🎁 Mã bốc thăm' }
    ].forEach(o => { const op = document.createElement('option'); op.value = o.v; op.textContent = o.label; menuSel.appendChild(op); });
    menuWrap.appendChild(menuSel);
    const menuContent = document.createElement('div');
    menuContent.id = 'zai-menu-content';
    menuContent.style.cssText = 'margin-top:8px;';
    menuWrap.appendChild(menuContent);
    panel.appendChild(menuWrap);

    // 📢 Gửi hàng loạt — noi dung (giu nguyen id zai-bc-body, cac ham renderBroadcastList_/
    // loadBroadcastQueue_ van query dung id nay nhu cu, chi doi noi chua)
    const bcBody = document.createElement('div');
    bcBody.id = 'zai-bc-body';
    bcBody.style.display = 'none';
    menuContent.appendChild(bcBody);

    // 🔍 Quét trạng thái kết bạn Zalo — noi dung
    const zsBody = document.createElement('div');
    zsBody.id = 'zai-zs-body';
    zsBody.style.display = 'none';
    zsBody.innerHTML =
      '<div style="font-size:10px;color:#6b7280;margin-bottom:6px">' +
      'Quét các số điện thoại đang thấy trên màn hình (danh bạ/tin nhắn Zalo) và tự đoán trạng thái ' +
      'kết bạn tương ứng (Đã kết bạn / Chưa kết bạn / Chặn / Zalo ngừng hd...). ' +
      'Bạn xem lại và sửa trạng thái nếu cần trước khi đồng bộ về CRM — nick Zalo đang chọn ở trên (mục 💬 Nick) ' +
      'sẽ được ghi kèm vào danh sách nick của từng khách.</div>' +
      '<button class="zai-btn zai-btn-secondary zai-btn-sm" id="zai-zs-scan-btn">🔍 Quét màn hình hiện tại</button>' +
      '<div id="zai-zs-preview" style="margin-top:8px"></div>';
    menuContent.appendChild(zsBody);
    zsBody.querySelector('#zai-zs-scan-btn').addEventListener('click', () => {
      renderZsPreview_(scanZaloFriendStatus_());
    });

    // 🔔 Lịch hẹn quá hạn/hôm nay — noi dung (renderReminderPanel_ se render vao day)
    const remindBody = document.createElement('div');
    remindBody.id = 'zai-remind-body';
    remindBody.style.display = 'none';
    menuContent.appendChild(remindBody);

    // 🎁 Tra cứu khuyến mãi (Sheet CTKM, cùng file với bảng giá) — giống mục "Tra cứu khuyến mãi" của Pancake AI (quy tắc song song)
    const ctkmBody = document.createElement('div');
    ctkmBody.id = 'zai-ctkm-body';
    ctkmBody.style.display = 'none';
    ctkmBody.innerHTML =
      '<div id="zai-ctkm-row"><input type="text" id="zai-ctkm-q" placeholder="Từ khoá khuyến mãi (để trống = xem tất cả)..." />' +
      '<button class="zai-btn zai-btn-primary zai-btn-sm" id="zai-ctkm-btn" type="button">Tìm</button></div>' +
      '<div id="zai-ctkm-result"></div>';
    menuContent.appendChild(ctkmBody);

    // 🖼 Tìm ảnh sản phẩm — giống Pancake AI
    const imgBody = document.createElement('div');
    imgBody.id = 'zai-img-body';
    imgBody.style.display = 'none';
    imgBody.innerHTML =
      '<input type="text" id="zai-img-q" placeholder="Gõ tên sản phẩm (VD: tỷ hưu, nhẫn, charm) — có thể bỏ trống các mục dưới" autocomplete="off" />' +
      '<div id="zai-img-status"></div><div id="zai-img-dyn"></div><div id="zai-img-lib"></div>';
    menuContent.appendChild(imgBody);

    // 📚 Mẫu tin nhắn tư vấn — giống Pancake AI
    const tplBody = document.createElement('div');
    tplBody.id = 'zai-tpl-body';
    tplBody.style.display = 'none';
    tplBody.innerHTML =
      '<div id="zai-tpl-row"><input type="text" id="zai-tpl-q" placeholder="🔎 Gõ tên sản phẩm / nội dung hội thoại để gợi ý tin nhắn..." autocomplete="off" />' +
      '<button id="zai-tpl-refresh" type="button" title="Tải lại từ CRM">🔄</button><button id="zai-tpl-add" type="button" title="Tạo mẫu lưu sẵn để AI học (CS: chờ admin duyệt)">➕ Tạo mẫu lưu sẵn</button></div>' +
      '<div id="zai-tpl-filter-row"><select id="zai-tpl-group" title="Lọc theo nhóm sản phẩm (hệ thống tự phân loại mẫu chưa chọn nhóm)"><option value="">🗂 Tất cả nhóm</option></select></div>' +
      '<div id="zai-tpl-status"></div><div id="zai-tpl-form"></div><div id="zai-tpl-result"></div>';
    menuContent.appendChild(tplBody);
    tplBody.querySelector('#zai-tpl-refresh').addEventListener('click', () => loadMsgTemplatesZai_());
    tplBody.querySelector('#zai-tpl-add').addEventListener('click', () => openTplFormZai_(null));
    tplBody.querySelector('#zai-tpl-q').addEventListener('input', () => renderMsgTemplateRowsZai_());
    tplBody.querySelector('#zai-tpl-group').addEventListener('change', () => renderMsgTemplateRowsZai_());

    // 📊 Doanh số & hoa hồng của tôi — giống Pancake AI (nội dung dựng ở initStatsZai_ lần đầu mở)
    const statsBody = document.createElement('div');
    statsBody.id = 'zai-stats-body';
    statsBody.style.display = 'none';
    menuContent.appendChild(statsBody);
    // 🎁 Mã bốc thăm (B5b) — giống Pancake AI: SĐT (tự điền) + ngày đặt (hôm nay) + số mã → "Tạo mã" → câu gửi khách + Copy
    const luckyBody = document.createElement('div');
    luckyBody.id = 'zai-lucky-body';
    luckyBody.style.display = 'none';
    luckyBody.innerHTML =
      '<div class="zai-lucky-row"><label for="zai-lucky-phone">SĐT khách</label><input type="text" id="zai-lucky-phone" inputmode="tel" placeholder="0912345678" autocomplete="off" /></div>' +
      '<div class="zai-lucky-row"><label for="zai-lucky-date">Ngày đặt</label><input type="date" id="zai-lucky-date" /></div>' +
      '<div class="zai-lucky-row"><label for="zai-lucky-n">Số mã (1–10)</label><input type="number" id="zai-lucky-n" min="1" max="10" step="1" value="1" /></div>' +
      '<button type="button" class="zai-btn zai-btn-primary zai-btn-sm" id="zai-lucky-go" style="width:100%">🎁 Tạo mã</button>' +
      '<div id="zai-lucky-out"></div>';
    menuContent.appendChild(luckyBody);
    ctkmBody.querySelector('#zai-ctkm-btn').addEventListener('click', doCtkmSearchZai_);
    ctkmBody.querySelector('#zai-ctkm-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') doCtkmSearchZai_(); });

    menuSel.addEventListener('change', () => {
      const v = menuSel.value;
      ctkmBody.style.display = v === 'ctkm' ? 'block' : 'none';
      statsBody.style.display = v === 'stats' ? 'block' : 'none';
      luckyBody.style.display = v === 'lucky' ? 'block' : 'none';
      if (v === 'lucky') initLuckyTabZai_();
      imgBody.style.display = v === 'img' ? 'block' : 'none';
      if (v === 'img') initImgSearchZai_();
      tplBody.style.display = v === 'tpl' ? 'block' : 'none';
      if (v === 'tpl' && !_zaiTplLoadedOnce) { _zaiTplLoadedOnce = true; loadMsgTemplatesZai_(); }   // mo muc la nap luon toan bo mau
      if (v === 'stats') initStatsZai_();
      if (v === 'ctkm' && !_zaiCtkmLoadedOnce) { _zaiCtkmLoadedOnce = true; doCtkmSearchZai_(); }   // mo muc la nap luon toan bo CTKM
      bcBody.style.display = v === 'bc' ? 'block' : 'none';
      zsBody.style.display = v === 'zs' ? 'block' : 'none';
      remindBody.style.display = v === 'remind' ? 'block' : 'none';
      if (v === 'bc') loadBroadcastQueue_();
    });

    // Body
    const body = document.createElement('div');
    body.className = 'zai-body'; body.id = 'zai-body';

    // ── 1. PHONE ──
    addEl(body, 'div', {className:'zai-section-label', textContent:'Số điện thoại khách'});
    const phoneRow = addEl(body, 'div', {className:'zai-phone-row'});
    addEl(phoneRow, 'input', {id:'zai-phone-input', type:'tel', placeholder:'0901234567'});
    addEl(phoneRow, 'button', {className:'zai-btn zai-btn-primary zai-btn-sm', id:'zai-lookup-btn', textContent:'Tra cứu'});
    addEl(body, 'div', {id:'zai-auto-hint', style:'font-size:10px;color:#00b14f;margin-top:3px'});
    addEl(body, 'div', {id:'zai-phone-candidates', style:'display:none;margin-top:5px;'});
    const perAutoRow = addEl(body, 'label', {id:'zai-per-auto-row', style:'display:none;align-items:center;gap:6px;margin-top:5px;font-size:11px;color:#374151;cursor:pointer;'});
    const perAutoChk = addEl(perAutoRow, 'input', {type:'checkbox', id:'zai-per-auto-chk'});
    addEl(perAutoRow, 'span', {textContent:'⚡ Tự động soạn câu mở đầu cho khách này'});

    body.appendChild(Object.assign(document.createElement('hr'), {className:'zai-div'}));

    // ── 1.5. TRA CUU BANG GIA (Sheet DANH_MUC, dung chung PRICE_SS_ID voi Pancake AI) ──
    const priceWrap = addEl(body, 'div', {id:'zai-price-wrap',
      style:'margin:0 0 8px;padding:6px 8px;border:1px solid #dbeafe;background:#f0f7ff;border-radius:8px;'});
    addEl(priceWrap, 'div', {style:'font-weight:700;font-size:12px;color:#1e3a8a;margin-bottom:6px;',
      textContent:'💰 Tra cứu bảng giá'});
    const priceTabs = addEl(priceWrap, 'div', {id:'zai-price-mode-tabs', style:'display:flex;gap:6px;margin-bottom:6px;'});
    addEl(priceTabs, 'button', {type:'button', className:'zai-price-mode-btn active', textContent:'🔎 Gõ tìm'}).dataset.mode = 'search';
    addEl(priceTabs, 'button', {type:'button', className:'zai-price-mode-btn', textContent:'🧩 Soạn đơn (chọn từng bước)'}).dataset.mode = 'builder';
    const stoneRow = addEl(priceWrap, 'div', {id:'zai-stone-row', title:'Không tick gì = báo giá mặc định (cột G). Tick 1 loại nếu khách hỏi đá SAPHIA/RUBY — nhớ luôn cho lần sau, khỏi phải gõ lại.'});
    stoneRow.innerHTML = '<span class="zai-stone-label">💎 Loại đá:</span>' +
      '<label><input type="radio" name="zai-stone" id="zai-stone-none" value="" checked /> Mặc định</label>' +
      '<label><input type="radio" name="zai-stone" id="zai-stone-saphia" value="SAPHIA" /> SAPHIA</label>' +
      '<label><input type="radio" name="zai-stone" id="zai-stone-ruby" value="RUBY" /> RUBY</label>';
    const priceSearchMode = addEl(priceWrap, 'div', {id:'zai-price-search-mode'});
    const priceRow = addEl(priceSearchMode, 'div', {style:'display:flex;gap:6px;margin-bottom:6px;'});
    addEl(priceRow, 'input', {id:'zai-price-q', type:'text', placeholder:'Tên sản phẩm, kiểu/size...',
      style:'flex:1;padding:5px 8px;border:1px solid #bfdbfe;border-radius:6px;font-size:12px;box-sizing:border-box;'});
    addEl(priceRow, 'button', {className:'zai-btn zai-btn-primary zai-btn-sm', id:'zai-price-btn', textContent:'Tìm'});
    addEl(priceSearchMode, 'div', {id:'zai-price-ai', style:'display:none;'});
    addEl(priceSearchMode, 'div', {id:'zai-price-result', style:'max-height:340px;overflow-y:auto;'});
    const priceBuilderMode = addEl(priceWrap, 'div', {id:'zai-price-builder-mode', style:'display:none;'});
    addEl(priceBuilderMode, 'div', {id:'zai-builder-steps'});

    // 🧾 Đơn hàng đang tính (giỏ hàng theo SĐT) — giống Pancake AI: ẩn cho tới khi thêm sản phẩm từ bộ chọn "🧩 Soạn đơn" (hoặc có sẵn giỏ của khách này).
    const cartSection = document.createElement('div');
    cartSection.id = 'zai-cart-section';
    cartSection.style.display = 'none';
    cartSection.innerHTML = `          <div id="zai-cart-header" style="display:flex;justify-content:space-between;align-items:center">
            <span>🧾 Đơn hàng đang tính (<span id="zai-cart-count">0</span>)</span>
            <label style="font-size:10.5px;font-weight:400;color:#831843;display:flex;align-items:center;gap:3px">
              <input type="checkbox" id="zai-cart-price-k" /> Nhập giá theo nghìn (k)
            </label>
          </div>
          <div id="zai-cart-list"></div>
          <div id="zai-cart-addrow">
            <button id="zai-cart-add-manual" title="Thêm 1 dòng sản phẩm tự nhập (khi hệ thống tính sai hoặc không tra được)">＋ Thêm dòng thủ công</button>
          </div>
          <div id="zai-cart-extra">
            <div class="zai-cart-extra-row">
              <label style="display:flex;align-items:center;gap:4px;cursor:pointer">
                <input type="checkbox" id="zai-cart-showcust" /> + Thêm thông tin KH (tên, SĐT, địa chỉ)
              </label>
            </div>
            <div id="zai-cart-custinfo" style="display:none">
              <div class="zai-cart-extra-row">
                <label>Danh xưng</label>
                <select id="zai-cart-honorific" style="width:76px">
                  <option value="">—</option>
                  <option value="Anh">Anh</option>
                  <option value="Chị">Chị</option>
                </select>
                <input type="text" id="zai-cart-custname" placeholder="Tên khách hàng" style="flex:1" />
                <input type="text" id="zai-cart-custphone" placeholder="SĐT" style="width:110px" />
              </div>
              <div class="zai-cart-extra-row">
                <label>📍 Địa chỉ</label>
                <input type="text" id="zai-cart-address" placeholder="Địa chỉ giao hàng..." style="flex:1" />
              </div>
            </div>
            <div class="zai-cart-extra-row">
              <label>🎁 Quà tặng kèm</label>
              <input type="text" id="zai-cart-gift" placeholder="VD: tặng 1 vòng phong thủy nhỏ..." />
            </div>
            <div class="zai-cart-extra-row">
              <label>Giảm giá tổng</label>
              <select id="zai-cart-discount-type">
                <option value="none">Không giảm</option>
                <option value="percent">% </option>
                <option value="amount">Số tiền</option>
              </select>
              <input type="number" id="zai-cart-discount-value" placeholder="0" min="0" style="display:none" />
              <span style="font-size:10px;color:#9d174d;opacity:.8;display:block;width:100%">Chỉ áp dụng cho SP có tích "Tính vào Giảm giá tổng" ở từng dòng bên trên</span>
            </div>
            <div class="zai-cart-extra-row">
              <label id="zai-cart-gold-label">Thêm vàng (SL × 350.000đ)</label>
              <input type="number" id="zai-cart-gold" placeholder="0" min="0" title="Nhập số lượng — mỗi đơn vị = 350.000đ (VD: 2 = 700.000đ). Đơn giá do admin cài trên CRM." />
            </div>
            <div class="zai-cart-extra-row">
              <label><input type="checkbox" id="zai-cart-freeship" /> Freeship</label>
              <span style="font-size:10px;color:#9d174d;opacity:.8">không tích → tự cộng 40k ship</span>
            </div>
            <div class="zai-cart-extra-row">
              <label>Trạng thái đơn</label>
              <input type="text" id="zai-cart-status" placeholder="VD: ĐÃ CHUYỂN FULL - khách qua cửa hàng lấy" style="flex:1" />
            </div>
          </div>
          <div id="zai-cart-total"></div>
          <div id="zai-cart-actions">
            <button id="zai-cart-copy">📋 Sao chép đơn hàng</button>
            <button id="zai-cart-clear">🗑 Xoá hết</button>
          </div>
          <div id="zai-cart-msg"></div>
        `;
    body.appendChild(cartSection);

    body.appendChild(Object.assign(document.createElement('hr'), {className:'zai-div'}));

    // ── 2. AI SECTION (len tren) ──
    const aiWrap = addEl(body, 'div', {});
    const tonesDiv = addEl(aiWrap, 'div', {className:'zai-tones', style:'margin-bottom:8px'});
    ['Thân thiện','Chuyên nghiệp','Ngắn gọn','Nhiệt tình'].forEach((t,i) => {
      addEl(tonesDiv, 'button', {className:'zai-tone'+(i===0?' active':''), dataset:{tone:t}, textContent:t});
    });

    addEl(aiWrap, 'button', {className:'zai-btn zai-btn-secondary', id:'zai-open-btn',
      textContent:'💬 Tạo 3 câu mở đầu đa dạng (mua hàng + chat)', style:'width:100%;margin-bottom:8px'});

    // Grab row
    const msgHdr = addEl(aiWrap, 'div', {style:'display:flex;align-items:center;justify-content:space-between;margin-bottom:4px'});
    addEl(msgHdr, 'div', {className:'zai-section-label', style:'margin:0', textContent:'Tin nhắn khách'});
    const msgHdrBtns = addEl(msgHdr, 'div', {style:'display:flex;gap:4px'});
    addEl(msgHdrBtns, 'button', {className:'zai-btn zai-btn-ghost zai-btn-sm', id:'zai-grab-btn',
      textContent:'📥 Lấy TN', title:'Tự động lấy 100 tin nhắn gần nhất của khách'});
    const msgZoomBtn = addEl(msgHdrBtns, 'button', {className:'zai-btn zai-btn-ghost zai-btn-sm',
      textContent:'⛶', title:'Phóng to để xem/sửa cho dễ'});

    // History status (hien thi sau khi grab, co link xem)
    const histStatus = addEl(aiWrap, 'div', {id:'zai-hist-status', style:'font-size:11px;color:#6b7280;margin-bottom:4px;display:none'});

    // Textarea (an mac dinh, chi hien khi bam "Xem")
    const msgTa = addEl(aiWrap, 'textarea', {className:'zai-msg-area', id:'zai-msg',
      placeholder:'Dán thủ công nếu cần...'});
    msgTa.style.display = 'none';
    msgZoomBtn.addEventListener('click', () => openZoomModal_(msgTa, {title:'Tin nhắn khách'}));

    // Nguyen canh input
    addEl(aiWrap, 'div', {style:'margin-top:5px;font-size:11px;color:#6b7280', textContent:'Ngữ cảnh / Sản phẩm (tuỳ chọn)'});
    addEl(aiWrap, 'input', {className:'zai-ctx-input', id:'zai-ctx', placeholder:'VD: khách hỏi về giá, muốn mua thêm...'});
    // Nut bat/tat TRA CUU SAN PHAM: chi khi bat, AI moi nap kien thuc san pham (Google Sheet) — tra loi ky ve thanh phan/cong dung
    const prodRow = addEl(aiWrap, 'label', {style:'display:flex;align-items:center;gap:6px;margin-top:6px;font-size:11px;color:#374151;cursor:pointer'});
    const prodChk = addEl(prodRow, 'input', {type:'checkbox', id:'zai-use-products'});
    addEl(prodRow, 'span', {innerHTML:'🔍 <b>Tra cứu sản phẩm</b> (nạp dữ liệu Google Sheet để tư vấn kỹ thành phần/công dụng — dùng khi cần)'});
    prodChk.addEventListener('change', () => { _useProducts = prodChk.checked; });
    addEl(aiWrap, 'button', {className:'zai-btn zai-btn-primary', id:'zai-gen-btn',
      textContent:'✨ Tạo gợi ý phản hồi', style:'width:100%;margin-top:8px'});

    addEl(body, 'div', {id:'zai-sug-area'});
    addEl(body, 'div', {className:'zai-error', id:'zai-error', style:'display:none'});

    body.appendChild(Object.assign(document.createElement('hr'), {className:'zai-div'}));

    // ── 3. UPDATE SECTION (tren) ──
    const upd = addEl(body, 'div', {className:'zai-update-section', id:'zai-update-section'});
    upd.style.display = 'block'; // hien san ngay khi mo panel (khong cho tra cuu)
    addEl(upd, 'div', {className:'zai-section-label', style:'margin-bottom:8px', textContent:'📋 Cập nhật thông tin CS'});

    // Khách MỚI (nguồn "Chăm sóc" — chưa có CareData lẫn đơn hàng nào): bắt buộc nhập tên
    // trước khi lưu; lưu xong sẽ ghi thêm 1 dòng vào sheet riêng "KH Chăm sóc mới" (Báo cáo D),
    // KHÔNG gộp báo cáo doanh số A/B/C — giống hệt luồng bên Pancake AI.
    addEl(upd, 'div', {className:'zai-new-tag', id:'zai-new-tag', style:'display:none', textContent:'⚠️ Khách mới — lưu sẽ tạo mới trong "KH Chăm sóc mới"'});
    addEl(upd, 'label', {textContent:'Tên khách hàng'});
    addEl(upd, 'input', {id:'zai-name-input', type:'text', className:'zai-full-input', placeholder:'Tên khách hàng (bắt buộc nếu là khách mới)'});

    const row1 = addEl(upd, 'div', {className:'zai-field-row'});
    const col1 = addEl(row1, 'div', {className:'zai-field-col'});
    addEl(col1, 'label', {textContent:'Tình trạng CS'});
    const statusSel = addEl(col1, 'select', {id:'zai-status-sel'});
    addEl(statusSel, 'option', {value:'', textContent:'— Chọn —'});
    CARE_STATUSES.forEach(s => addEl(statusSel, 'option', {value:s, textContent:s}));

    const col2 = addEl(row1, 'div', {className:'zai-field-col'});
    addEl(col2, 'label', {textContent:'Kết bạn Zalo'});
    const zaloSelRow = addEl(col2, 'div', {style:'display:flex;gap:4px;align-items:center;'});
    const zaloSel = addEl(zaloSelRow, 'select', {id:'zai-zalo-sel', style:'flex:1;'});
    ZALO_STATUSES.forEach(s => addEl(zaloSel, 'option', {value:s, textContent:s||'— Chọn —'}));
    const linkChatBtn = addEl(zaloSelRow, 'button', {className:'zai-btn zai-btn-ghost zai-btn-sm', id:'zai-link-chat-btn', type:'button', textContent:'🔗', title:'Liên kết đoạn chat Zalo ĐANG MỞ với khách này — làm 1 lần để lần sau tự nhận diện dù Zalo hiện biệt danh thay vì SĐT'});

    // CS chăm sóc & Nick Zalo CS đang dùng: KHÔNG hiển thị nữa,
    // tự động = CS / Nick đã chọn ở thanh trên cùng (đồng bộ 2 chiều với Sasum)
    addEl(upd, 'input', {id:'zai-cs-sel', type:'hidden'});
    addEl(upd, 'input', {id:'zai-nz-form-sel', type:'hidden'});

    addEl(upd, 'label', {textContent:'Trạng thái KH'});
    const khStatusSel = addEl(upd, 'select', {id:'zai-kh-status-sel'});
    CUST_STATUS_OPTS.forEach(s => addEl(khStatusSel, 'option', {value:s, textContent:s||'— Chọn —'}));

    // Truong tu tao (admin them ben app web) — dung 1 vung chua rieng, render dong khi
    // CUSTOM_FIELDS tai xong tu GAS (xem loadCustomFields_ + renderCustomFieldSelects_zai)
    addEl(upd, 'div', {id:'zai-custom-fields-wrap'});

    const row2 = addEl(upd, 'div', {className:'zai-field-row'});
    const col3 = addEl(row2, 'div', {className:'zai-field-col'});
    addEl(col3, 'label', {textContent:'Lịch hẹn'});
    addEl(col3, 'input', {id:'zai-hen-date', type:'date'});
    const col4 = addEl(row2, 'div', {className:'zai-field-col'});
    addEl(col4, 'label', {textContent:'Ghi chú hẹn'});
    addEl(col4, 'input', {id:'zai-hen-note', type:'text', placeholder:'Hẹn gì...'});
    const col5 = addEl(row2, 'div', {className:'zai-field-col'});
    addEl(col5, 'label', {textContent:'🎂 Sinh nhật'});
    addEl(col5, 'input', {id:'zai-birthday', type:'date'});
    addEl(col5, 'input', {id:'zai-birthyear', type:'text', inputMode:'numeric', maxLength:4, placeholder:'Hoặc chỉ nhập năm sinh (VD 1995)'});
    addEl(col5, 'div', {id:'zai-menh-box'}).style.cssText = 'font-size:11px;line-height:1.5;margin-top:4px';
    wireBirthdayFields_();

    addEl(upd, 'label', {textContent:'Ghi chú CS'});
    const noteWrap = addEl(upd, 'div', {className:'zai-note-wrap'});
    const noteRow  = addEl(noteWrap, 'div', {className:'zai-note-row'});
    addEl(noteRow, 'textarea', {id:'zai-note-new', placeholder:'Thêm ghi chú mới — gợi ý: sản phẩm quan tâm, nhu cầu chính, gu, mua cho ai, điểm đáng nhớ…', rows:3});
    addEl(noteRow, 'button', {className:'zai-btn zai-btn-primary zai-btn-sm', id:'zai-note-add-btn', type:'button', textContent:'+', title:'Thêm ghi chú (Ctrl+Enter)'});
    addEl(noteWrap, 'div', {id:'zai-note-history', className:'zai-note-history'});
    addEl(upd, 'input', {id:'zai-note-raw', type:'hidden'});

    const saveRow = addEl(upd, 'div', {className:'zai-save-row'});
    addEl(saveRow, 'button', {className:'zai-btn zai-btn-primary zai-btn-sm', id:'zai-save-btn', textContent:'💾 Lưu về GSheet'});
    addEl(saveRow, 'span', {className:'zai-save-status', id:'zai-save-status'});

    // ── 4. CUSTOMER CARD (duoi cung) ──
    addEl(body, 'div', {id:'zai-cust-area'});

    panel.appendChild(body);
    document.body.appendChild(panel);
    _restorePanelState_zai_(panel);
    _initPanelDrag_zai_(panel, hdr);

    // ── EVENTS ──
    cfgBtn.addEventListener('click', () => { _cfgVisible = !_cfgVisible; cfg.style.display = _cfgVisible ? 'block' : 'none'; });
    saveBtn.addEventListener('click', saveConfig);
    document.getElementById('zai-lookup-btn').addEventListener('click', doLookup);
    document.getElementById('zai-price-btn').addEventListener('click', doPriceSearchZai_);
    document.getElementById('zai-price-ai-btn').addEventListener('click', askPriceAiZai_);
    bindCartZai_();   // sau khi panel da nam trong tai lieu (cac listener dung document.getElementById)
    bindPriceModeZai_();
    bindStoneZai_();
    document.getElementById('zai-price-q').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') doPriceSearchZai_();
    });
    document.getElementById('zai-save-btn').addEventListener('click', doSaveStatus);
    linkChatBtn.addEventListener('click', () => {
      const name = getCurrentChatName();
      if (!name) { showError('Không đọc được tên đoạn chat Zalo đang mở.'); return; }
      if (!_currentCustData || !_currentCustData.phone) { showError('Chưa tra cứu khách nào để liên kết.'); return; }
      learnChatNameForPhone_(name, _currentCustData.phone);
      showMsg('zai-save-status', '🔗 Đã liên kết "' + name.trim() + '" với ' + _currentCustData.phone + ' — lần sau tự nhận diện.', 3000);
    });
    document.getElementById('zai-open-btn').addEventListener('click', doGenerateOpener);
    document.getElementById('zai-grab-btn').addEventListener('click', doGrabMessage);
    document.getElementById('zai-gen-btn').addEventListener('click', doGenerate);
    document.getElementById('zai-note-add-btn').addEventListener('click', addNoteEntry_);
    document.getElementById('zai-note-new').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); addNoteEntry_(); }
    });
    tonesDiv.addEventListener('click', (e) => {
      const tb = e.target.closest('.zai-tone'); if (!tb) return;
      tonesDiv.querySelectorAll('.zai-tone').forEach(b => b.classList.remove('active'));
      tb.classList.add('active'); _activeTone = tb.dataset.tone;
    });
    chrome.storage.local.get(['ome_bc_hidden','ome_bc_active','ome_bc_daily','ome_bc_variants'], (res) => {
      _bcHidden = res.ome_bc_hidden || {};
      _bcActive = res.ome_bc_active || {};
      const daily = res.ome_bc_daily || {};
      _bcDailyDate = daily.date || '';
      _bcDailyCount = daily.count || 0;
      _bcDailyUnlocked = !!daily.unlocked;
      _bcVariants = res.ome_bc_variants || {};
      _bcCheckDailyReset_();
    });
    chrome.storage.local.get(['ome_gas_url','ome_current_cs','ome_current_nz','ome_auto_ai_reply','ome_auto_ai_per_phone'], (res) => {
      GAS_URL = res.ome_gas_url || DEFAULT_GAS_URL;
      // Migrate: may nao lo con luu link Sasum cu -> tu dong chuyen sang link Duyencr moi.
      if (GAS_URL === OLD_SASUM_GAS_URL) GAS_URL = DEFAULT_GAS_URL;
      if (!res.ome_gas_url || res.ome_gas_url === OLD_SASUM_GAS_URL) chrome.storage.local.set({ ome_gas_url: GAS_URL }); // cai lan dau hoac dang migrate -> luu luon
      if (GAS_URL) { inpGas.value = GAS_URL; loadCSNames_(); loadNickZaloList_(); loadCareStatusTree_(); loadCustomFields_(); loadProductSheetUrl_(); loadDriveKnowledgeFolderUrl_(); loadDriveImagesFolderUrl_(); }
      loadChatNamePhoneMap_();
      if (!GAS_URL) { _cfgVisible = true; cfg.style.display = 'block'; }
      _currentCS = res.ome_current_cs || '';
      if (_currentCS) {
        csBarSel.value = _currentCS;
        csBarHint.textContent = 'tự động áp dụng';
      }
      _currentZaloNick = res.ome_current_nz || '';
      _autoAiReply = !!res.ome_auto_ai_reply;
      autoAiChk.checked = _autoAiReply;
      _autoAiPerPhone = res.ome_auto_ai_per_phone || {};
      startReminderPoll_();
    });
    autoAiChk.addEventListener('change', () => {
      _autoAiReply = autoAiChk.checked;
      chrome.storage.local.set({ ome_auto_ai_reply: _autoAiReply });
    });
    nzSel.addEventListener('change', () => {
      _currentZaloNick = nzSel.value;
      chrome.storage.local.set({ ome_current_nz: _currentZaloNick });
      const nzF = document.getElementById('zai-nz-form-sel');
      if (nzF) nzF.value = _currentZaloNick;
    });
    nzAddBtn.addEventListener('click', async () => {
      const nick = (prompt('Nhập nick Zalo mới:') || '').trim();
      if (!nick) return;
      if (GAS_URL) {
        try {
          // Uu tien addZaloNick: server tu MERGE vao danh sach chung -> khong ghi de mat nick cu
          const r = await fetch(GAS_URL, {method:'POST', body:JSON.stringify({action:'addZaloNick', nick}), headers:{'Content-Type':'text/plain'}});
          const d = await r.json();
          if (d && d.error) {
            // GAS cu chua co addZaloNick -> fallback: tai list MOI NHAT tu server, merge roi luu
            await loadNickZaloList_();
            if (!_zaloNickList.includes(nick)) _zaloNickList.push(nick);
            await fetch(GAS_URL, {method:'POST', body:JSON.stringify({action:'setSetting',key:'nickZaloList',value:JSON.stringify(_zaloNickList)}), headers:{'Content-Type':'text/plain'}});
          }
        } catch(e) {}
      }
      await loadNickZaloList_();
      if (!_zaloNickList.includes(nick)) _zaloNickList.push(nick);
      const nzSelEl = document.getElementById('zai-nz-sel');
      if (nzSelEl) nzSelEl.value = nick;
      _currentZaloNick = nick;
      chrome.storage.local.set({ ome_current_nz: nick });
      const nzF = document.getElementById('zai-nz-form-sel');
      if (nzF) nzF.value = nick;
    });
    csBarSel.addEventListener('change', () => {
      _currentCS = csBarSel.value;
      chrome.storage.local.set({ ome_current_cs: _currentCS });
      csBarHint.textContent = _currentCS ? 'đã lưu' : '';
      setTimeout(() => { csBarHint.textContent = _currentCS ? 'tự động áp dụng' : ''; }, 1500);
      // Cap nhat dropdown CS trong form neu dang mo
      const csSel = document.getElementById('zai-cs-sel');
      if (csSel) csSel.value = _currentCS;
    });
    perAutoChk.addEventListener('change', () => {
      const phone = _currentCustData && _currentCustData.phone;
      if (!phone) return;
      _autoAiPerPhone[phone] = perAutoChk.checked;
      chrome.storage.local.set({ ome_auto_ai_per_phone: _autoAiPerPhone });
    });
  }

  function addEl(parent, tag, props) {
    const el = document.createElement(tag);
    if (props.dataset) { Object.assign(el.dataset, props.dataset); delete props.dataset; }
    if (props.style && typeof props.style === 'string') { el.style.cssText = props.style; delete props.style; }
    Object.assign(el, props);
    parent.appendChild(el);
    return el;
  }

  function togglePanel() {
    const panel = document.getElementById('ome-zai-panel');
    const btn   = document.getElementById('ome-zai-toggle');
    if (!panel) return;
    const opening = !panel.classList.contains('open');
    panel.classList.toggle('open');
    btn.classList.toggle('shifted');
    // Bù trừ nút tròn theo ĐÚNG bề rộng hiện tại của panel (panel giờ kéo giãn/di chuyển
    // được, không còn cố định 320px như trước) — tránh nút tròn đè lên góc panel.
    btn.style.right = opening ? (panel.offsetWidth + 32) + 'px' : '';
  }

  // ── Nhớ vị trí/kích thước/trạng thái mở của panel giữa các lần tải trang ──
  function _restorePanelState_zai_(panel) {
    try {
      chrome.storage.local.get(['zaiPanelPos', 'zaiPanelSize'], (res) => {
        if (res.zaiPanelPos && typeof res.zaiPanelPos.right === 'number' && typeof res.zaiPanelPos.bottom === 'number') {
          panel.style.right = res.zaiPanelPos.right + 'px';
          panel.style.bottom = res.zaiPanelPos.bottom + 'px';
        }
        if (res.zaiPanelSize && res.zaiPanelSize.width && res.zaiPanelSize.height) {
          panel.style.width = res.zaiPanelSize.width + 'px';
          panel.style.height = res.zaiPanelSize.height + 'px';
        }
      });
    } catch (e) {}
  }

  // ── Kéo-thả di chuyển panel bằng thanh header (giữ nguyên click nút ⚙) ──
  function _initPanelDrag_zai_(panel, header) {
    if (!header) return;
    let dragging = false, startX = 0, startY = 0, startRight = 0, startBottom = 0;

    header.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return; // không kéo khi bấm nút cài đặt
      dragging = true;
      startX = e.clientX; startY = e.clientY;
      const cs = getComputedStyle(panel);
      startRight = parseFloat(cs.right) || 0;
      startBottom = parseFloat(cs.bottom) || 0;
      e.preventDefault();
    });
    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      let newRight = startRight - dx, newBottom = startBottom - dy;
      newRight = Math.max(4, Math.min(newRight, window.innerWidth - 80));
      newBottom = Math.max(4, Math.min(newBottom, window.innerHeight - 40));
      panel.style.right = newRight + 'px';
      panel.style.bottom = newBottom + 'px';
    });
    document.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      try {
        chrome.storage.local.set({
          zaiPanelPos: { right: parseFloat(panel.style.right) || 16, bottom: parseFloat(panel.style.bottom) || 72 }
        });
      } catch (e) {}
    });

    try {
      new ResizeObserver(() => {
        if (!panel.offsetWidth || !panel.offsetHeight) return; // panel dang dong (display:none)
        chrome.storage.local.set({ zaiPanelSize: { width: panel.offsetWidth, height: panel.offsetHeight } });
      }).observe(panel);
    } catch (e) {}
  }

  async function saveConfig() {
    const gasEl = document.getElementById('zai-gas-url');
    GAS_URL = gasEl ? gasEl.value.trim() : '';
    if (!GAS_URL) { showError('Vui lòng nhập URL GAS.'); return; }
    chrome.storage.local.set({ ome_gas_url: GAS_URL });
    // Luu tung API key (CHI ghi khi co nhap -> tranh xoa key da luu cua team)
    const _saveKey = async (settingKey, elId) => {
      const el = document.getElementById(elId);
      const v = el ? el.value.trim() : '';
      if (!v) return true;
      try {
        const r = await fetch(GAS_URL, { method:'POST', body:JSON.stringify({action:'setSetting',key:settingKey,value:v}), headers:{'Content-Type':'text/plain'} });
        const d = await r.json();
        if (d.ok) { if (el) el.value=''; return true; }
        showError('Lỗi lưu ' + settingKey + ': ' + JSON.stringify(d)); return false;
      } catch(e) { showError('Lỗi kết nối GAS: '+e.message); return false; }
    };
    const keyEl = document.getElementById('zai-gemini-key');
    const key = keyEl ? keyEl.value.trim() : '';
    if (!(await _saveKey('apiGroq', 'zai-gemini-key'))) return;
    if (!(await _saveKey('apiCerebras', 'zai-cerebras-key'))) return;
    if (!(await _saveKey('apiGemini', 'zai-gemini-api-key'))) return;
    if (!(await _saveKey('apiOpenRouter', 'zai-openrouter-key'))) return;
    if (key) showMsg('zai-save-status','✓ Đã lưu API key!',3000);
    const prodSheetEl = document.getElementById('zai-product-sheet-url');
    const prodSheetUrl = prodSheetEl ? prodSheetEl.value.trim() : '';
    try {
      await fetch(GAS_URL, { method:'POST', body:JSON.stringify({action:'setSetting',key:'productSheetUrl',value:prodSheetUrl}), headers:{'Content-Type':'text/plain'} });
    } catch(e) { /* khong chan luong luu chinh neu loi rieng phan nay */ }
    const driveKnowEl = document.getElementById('zai-drive-knowledge-url');
    const driveKnowUrl = driveKnowEl ? driveKnowEl.value.trim() : '';
    try {
      await fetch(GAS_URL, { method:'POST', body:JSON.stringify({action:'setSetting',key:'driveKnowledgeFolderUrl',value:driveKnowUrl}), headers:{'Content-Type':'text/plain'} });
    } catch(e) { /* khong chan luong luu chinh neu loi rieng phan nay */ }
    const driveImgEl = document.getElementById('zai-drive-images-url');
    const driveImgUrl = driveImgEl ? driveImgEl.value.trim() : '';
    try {
      await fetch(GAS_URL, { method:'POST', body:JSON.stringify({action:'setSetting',key:'driveProductImagesFolderUrl',value:driveImgUrl}), headers:{'Content-Type':'text/plain'} });
    } catch(e) { /* khong chan luong luu chinh neu loi rieng phan nay */ }
    _cfgVisible = false;
    document.getElementById('zai-cfg').style.display = 'none';
    _lookupCache = {};
    loadCSNames_();
    loadCareStatusTree_();
    loadCustomFields_();
    if (!key) showMsg('zai-save-status','✓ Đã lưu cài đặt',2000);
  }

  async function loadProductSheetUrl_() {
    if (!GAS_URL) return;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=getSetting&key=productSheetUrl', {redirect:'follow'});
      const d = await r.json();
      const el = document.getElementById('zai-product-sheet-url');
      if (el && d && d.value) el.value = d.value;
    } catch(e) {}
  }

  async function loadDriveKnowledgeFolderUrl_() {
    if (!GAS_URL) return;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=getSetting&key=driveKnowledgeFolderUrl', {redirect:'follow'});
      const d = await r.json();
      const el = document.getElementById('zai-drive-knowledge-url');
      if (el && d && d.value) el.value = d.value;
    } catch(e) {}
  }

  async function loadDriveImagesFolderUrl_() {
    if (!GAS_URL) return;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=getSetting&key=driveProductImagesFolderUrl', {redirect:'follow'});
      const d = await r.json();
      const el = document.getElementById('zai-drive-images-url');
      if (el && d && d.value) el.value = d.value;
    } catch(e) {}
  }

  function normPhone(p) {
    if (!p) return '';
    let s = String(p).replace(/\D/g,'');
    if (s.startsWith('84') && s.length===11) s='0'+s.slice(2);
    if (s.length===9 && /^[3-9]/.test(s)) s='0'+s;
    return s;
  }

  function extractPhone(text) {
    if (!text) return null;
    const m = text.match(/(0[3-9]\d{8})/);
    return m ? m[1] : null;
  }

  // Quet cac tin nhan gan day cua khach (_chatHistory, da thu thap san cho tinh nang goi y AI)
  // tim TAT CA sdt VN xuat hien trong noi dung tin nhan — dung khi khach tu go sdt trong chat
  // (vd nho nguoi khac nhan ho) ma ten hien thi doan chat lai khong co sdt.
  function extractPhonesFromChatHistory_() {
    const found = new Set();
    for (const msg of _chatHistory) {
      const re = /(0[3-9]\d{8})/g;
      let m;
      while ((m = re.exec(msg))) {
        const p = normPhone(m[1]);
        if (p) found.add(p);
      }
    }
    return Array.from(found);
  }

  // Hien danh sach sdt "them" tim thay trong tin nhan (khac voi sdt dang tra cuu) de CS bam chuyen qua
  function renderPhoneCandidates_(excludePhone) {
    const box = document.getElementById('zai-phone-candidates');
    if (!box) return;
    const cur = excludePhone != null ? excludePhone : _currentPhone;
    const extra = extractPhonesFromChatHistory_().filter(p => p !== cur);
    if (!extra.length) { box.style.display = 'none'; box.innerHTML = ''; return; }
    box.style.display = 'block';
    box.innerHTML = `<div style="font-size:10px;color:#b45309;margin-bottom:3px;">📱 Tin nhắn có thêm SĐT khác — bấm để tra cứu:</div>`;
    extra.forEach(p => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.textContent = p;
      btn.style.cssText = 'margin:0 4px 4px 0;padding:3px 8px;border:1px solid #d97706;background:#fff;color:#92400e;border-radius:5px;font-size:11px;font-weight:600;cursor:pointer;font-family:inherit;';
      btn.addEventListener('click', () => {
        const inp = document.getElementById('zai-phone-input');
        if (inp) { inp.value = p; doLookup(); }
      });
      box.appendChild(btn);
    });
  }
  function getCurrentChatName() {
    const sels = ['div[contenteditable][placeholder*="tin nhắn tới"]','[placeholder*="tin nhắn tới"]','[data-placeholder*="tin nhắn tới"]'];
    for (const sel of sels) {
      try {
        const el = document.querySelector(sel);
        if (el) {
          const ph = el.getAttribute('placeholder')||el.getAttribute('data-placeholder')||'';
          const name = ph.replace(/^.*tin nhắn tới\s*/i,'').trim();
          if (name) return name;
        }
      } catch(e){}
    }
    for (const sel of ['.chat-header__title','[class*="chat-header"] [class*="title"]','[class*="header"] h3','[class*="header"] h4']) {
      try { const el=document.querySelector(sel); if(el&&el.textContent.trim()) return el.textContent.trim(); } catch(e){}
    }
    return null;
  }
  function watchZaloChat() {
    let _last = '';
    function check() {
      const name = getCurrentChatName();
      if (!name || name === _last) return;
      _last = name;
      const phone = resolvePhoneForChatName_(name);
      if (phone && phone !== _currentPhone) {
        _currentPhone = phone;
        const inp = document.getElementById('zai-phone-input');
        if (inp) {
          inp.value = phone;
          const hint = document.getElementById('zai-auto-hint');
          if (hint) hint.textContent = '✓ Tự động: '+name.trim();
          doLookup();
          _autoSuggestForOpenChat_(phone);
        }
      }
    }
    // Debounce: quan sat toan bo document.body (subtree+characterData) rat rong — Zalo Web doi
    // text/DOM lien tuc (tin nhan moi, trang thai da xem, dong ho thoi gian...). check() doc
    // nhieu selector (document.querySelector x7) moi lan chay, neu goi truc tiep tren MOI
    // mutation se quet DOM hang tram lan/giay khi chat dang hoat dong. Cho DOM "yen" 300ms roi
    // moi thuc su check — van du nhanh de cam giac "tu dong" nhung do han CPU dang ke.
    let _watchDebounceTimer = null;
    const debouncedCheck = () => {
      clearTimeout(_watchDebounceTimer);
      _watchDebounceTimer = setTimeout(check, 300);
    };
    new MutationObserver(debouncedCheck).observe(document.body, {childList:true, subtree:true, characterData:true});
    // Van giu 1 lan poll dinh ky lam luoi an toan (phong truong hop MutationObserver bo lot mot
    // kieu thay doi nao do) — nhung keo dai tu 1.5s len 4s vi debounce o tren da xu ly phan lon
    // truong hop phan ung nhanh roi, khong can poll qua day nua.
    setInterval(check, 4000);
  }

  // Trang thai bat/tat "tu dong soan AI" hieu luc cho 1 SDT: uu tien lua chon rieng CS
  // da bam cho khach nay (checkbox trong panel), neu chua tung chon thi dung cai dat chung.
  function _effectiveAutoAi_(phone) {
    if (!phone) return _autoAiReply;
    if (Object.prototype.hasOwnProperty.call(_autoAiPerPhone, phone)) return !!_autoAiPerPhone[phone];
    return _autoAiReply;
  }

  // Hien/dong bo checkbox "Tu dong soan AI cho khach nay" theo dung SDT dang xem
  function _updatePerPhoneToggleUI_(phone) {
    const row = document.getElementById('zai-per-auto-row');
    const chk = document.getElementById('zai-per-auto-chk');
    if (!row || !chk) return;
    if (!phone) { row.style.display = 'none'; return; }
    row.style.display = 'flex';
    chk.checked = _effectiveAutoAi_(phone);
  }

  // Tu dong soan san 3 câu MỞ ĐẦU đa dạng (khong can CS bam Lay TN / Tao goi y) — muc dich
  // chinh cua AI la giup CS co cau chuyen khoi gợi khi CHU DONG bat chuyen voi khach, con
  // doan chat tiep theo CS tu nghi, chi bam nut "✨ Tạo gợi ý phản hồi" thu cong khi nao bi.
  // Vi vay o day LUON goi doGenerateOpener() (3 huong da dang), khong tu dong tra loi thay CS.
  // Doi 1 chut de: (1) doLookup() render xong _currentCustData, (2) khung chat Zalo kip
  // load tin nhan len DOM de doGrabMessage() doc duoc (chi de AI THAM KHAO, tranh trung chu de).
  function _autoSuggestForOpenChat_(phone) {
    if (_autoAiLastPhone === phone) return; // da soan cho doan chat nay roi, khong lap lai
    setTimeout(() => {
      // CS co the da chuyen sang doan chat khac trong luc cho -> bo qua, tranh soan nham
      if (_currentPhone !== phone) return;
      if (!_currentCustData || _currentCustData.phone !== phone) return;
      _updatePerPhoneToggleUI_(phone); // dam bao checkbox hien dung trang thai cua khach nay
      if (!_effectiveAutoAi_(phone)) return; // CS da tat rieng cho khach nay (hoac tat chung)
      _autoAiLastPhone = phone;
      try { doGrabMessage(); } catch(e) {}
      doGenerateOpener();
    }, 1200);
  }

  // ── GRAB TIN NHẮN KHÁCH ──

  // Lay text thuan, bo qua <img> (Zalo render emoticon thanh img)
  function getTextOnly_(el) {
    let t = '';
    for (const node of el.childNodes) {
      if (node.nodeType === 3) t += node.textContent;
      else if (node.nodeType === 1 && node.tagName !== 'IMG') t += getTextOnly_(node);
    }
    return t;
  }

  function stripText_(text) {
    return text
      // Xoa timestamp noi tuyen vi du "20:23" gan sat chu
      .replace(/\d{1,2}:\d{2}/g, '')
      // Zalo text emoticon dang /-heart/ hoac /-heart (co slash cuoi hoac khong)
      .replace(/\/-[\w-]+\/?/g, '')
      // Emoticon alt text dang -heart -strong (khong co slash dau)
      .replace(/(^|\s)-[a-z][\w-]*/gi, '$1')
      // Text emoticons ASCII
      .replace(/:-?[hH]|:-?[)(DdPpOo><]|:[vV3]|=\)+|\^{2,}|>:<|:\*/g, '')
      // Unicode emoji
      .replace(/[\u{1F000}-\u{1FFFF}]/gu, '')
      .replace(/[\u{2600}-\u{27BF}]/gu, '')
      .replace(/[\u{FE00}-\u{FE0F}]/gu, '')
      .replace(/[\u{1F900}-\u{1F9FF}]/gu, '')
      .replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  const SKIP_MSG = [
    /^\d{1,2}:\d{2}$/,
    /^\d{1,3}$/,
    /^bạn bị nhỡ/i,
    /^cuộc gọi/i,
    /^gọi lại$/i,
    /^missed call/i,
    /^đã thu hồi/i,
    /^tin nhắn đã xóa/i,
  ];

  function doGrabMessage() {
    const chatArea = document.querySelector(
      '[class*="chat-content"],[class*="message-list"],[class*="conversation-content"],[class*="msg-list"],[class*="MessageBox"]'
    );
    if (!chatArea) { showError('Không tìm thấy vùng chat. Thử click vào cuộc trò chuyện trước.'); return; }

    const chatRect = chatArea.getBoundingClientRect();
    const midX = chatRect.left + chatRect.width * 0.55;

    const OWN_MARKERS = ['owner','--me','_me_','sent','outgoing'];
    let allItems = [];
    for (const sel of ['[class*="message-item"]','[class*="msg-item"]','[class*="chat-item"]','[class*="message"]']) {
      const found = [...chatArea.querySelectorAll(sel)];
      if (found.length > 2) { allItems = found; break; }
    }

    let msgs = [];
    for (const item of allItems) {
      try {
        const cls = (item.className||'').toLowerCase();
        if (OWN_MARKERS.some(m => cls.includes(m))) continue;
        const rect = item.getBoundingClientRect();
        if (rect.width > 10 && rect.left > midX) continue;
        if (['system','notify','date-','divider'].some(m => cls.includes(m))) continue;

        const textEl = item.querySelector('[class*="text"],[class*="content"],[class*="body"],[class*="message-text"]') || item;
        const raw = getTextOnly_(textEl).trim();
        if (!raw) continue;
        if (SKIP_MSG.some(p => p.test(raw))) continue;

        const clean = stripText_(raw);
        if (!clean || clean.length < 2) continue;
        msgs.push(clean);
      } catch(e) {}
    }

    const seen = new Set();
    const uniq = msgs.filter(m => { if (seen.has(m)) return false; seen.add(m); return true; });
    const last100 = uniq.slice(-100);

    const histStatus = document.getElementById('zai-hist-status');
    const msgTa = document.getElementById('zai-msg');

    if (last100.length) {
      _chatHistory = last100;
      renderPhoneCandidates_();
      // Dien vao textarea (an) de du phong
      if (msgTa) msgTa.value = last100.join('\n---\n');

      // Hien thi trang thai + nut xem
      if (histStatus) {
        _histVisible = false;
        if (msgTa) msgTa.style.display = 'none';
        histStatus.style.display = 'block';
        histStatus.innerHTML = `✓ Load history done: <b>${last100.length} tin</b> &nbsp;<a href="#" id="zai-hist-toggle" style="color:#00b14f;text-decoration:underline">Xem</a>`;
        document.getElementById('zai-hist-toggle').addEventListener('click', (e) => {
          e.preventDefault();
          _histVisible = !_histVisible;
          if (msgTa) msgTa.style.display = _histVisible ? 'block' : 'none';
          e.target.textContent = _histVisible ? 'Ẩn' : 'Xem';
        });
      }
    } else {
      showError('Không đọc được tin nhắn. Dán thủ công vào ô bên dưới.');
      if (histStatus) histStatus.style.display = 'none';
      if (msgTa) msgTa.style.display = 'block';
    }
  }

  // ── LOOKUP ──
  // Tự phát hiện trạng thái kết bạn Zalo của đoạn chat ĐANG MỞ và cập nhật về Sasum.
  // Chỉ chạy khi đoạn chat đang mở đúng là khách vừa tra cứu (tránh nhận nhầm số nhập tay).
  async function _syncZaloStatusForOpenChat(phone, existsInSystem) {
    if (!GAS_URL || !phone) return;
    const openPhone = resolvePhoneForChatName_(getCurrentChatName() || '');
    if (!openPhone || openPhone !== phone) return; // không phải đoạn chat của khách này
    learnChatNameForPhone_(getCurrentChatName(), phone); // ghi nho co hoi: lan sau nhan dien duoc ca khi doi ten hien thi
    await sleep_(500); // đợi DOM Zalo ổn định để đọc đúng nút "Gửi kết bạn"
    const st = detectZaloFriendStatus_();
    const zaloSel = document.getElementById('zai-zalo-sel');
    if (zaloSel) zaloSel.value = st; // hiển thị ngay trên dropdown
    if (!existsInSystem) return; // khách chưa có trong hệ thống → chỉ điền sẵn, CS tự bấm Lưu
    const care = (_currentCustData && _currentCustData.care) ||
                 (_lookupCache[phone] && _lookupCache[phone].care) || null;
    if (care && (care.zalo || '') === st) return; // đã đúng trạng thái → bỏ qua
    try {
      // FIX: KHONG dung 'saveSingle' o day nua. 'care' o tren co the la ban cache cuc bo
      // (toi da 5 phut, xem _lookupCache) — neu dung saveSingle se ghi DE TOAN BO dong
      // (status/cs/note/schedules...) bang du lieu cu trong cache, xoa mat nhung gi CS
      // vua luu tren Sasum trong luc do. Chi dung action 'syncZaloFriendStatus' — action
      // nay CHI ghi dung cot zalo/updated/nick/zaloSetBy, khong dung vao cac truong khac.
      await fetch(GAS_URL, { method:'POST', body: JSON.stringify({
        action:'syncZaloFriendStatus',
        rows:[{ phone: phone, zalo: st, scannedBy: _currentCS || '', nick: _currentZaloNick || '' }]
      }), headers:{'Content-Type':'text/plain'} });
      if (_currentCustData && _currentCustData.phone === phone) _currentCustData.care = Object.assign({}, care||{}, { zalo: st });
      if (_lookupCache[phone] && _lookupCache[phone].care) _lookupCache[phone].care.zalo = st;
      showMsg('zai-save-status', '🔗 Đã cập nhật kết bạn Zalo: ' + st, 3000);
    } catch (e) {}
  }

  // Nhu _revalidateFromServer_ nhung LUON ve lai the sau khi fetch xong (khong so sanh
  // "co thay doi hay khong"). Dung sau khi XOA don — dam bao UI cap nhat ngay, tranh
  // truong hop so sanh truot khien card van hien du lieu cu du server da xoa xong.
  async function _zaiForceRefresh_(phone) {
    if (!GAS_URL) return;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=lookup&phone=' + encodeURIComponent(phone) + '&_ts=' + Date.now(), {redirect:'follow'});
      const d = await r.json();
      if (d.error) { console.warn('[ZaloAI] Loi lam moi:', d.error); return; }
      const newCare   = d.care || null;
      const newOrders = (d.orders||[]).slice().sort((a,b) => parseDate_(b.date)-parseDate_(a.date));
      _cskhCache[phone] = d.cskh || [];
      if (!_currentCustData || _currentCustData.phone !== phone) {
        _lookupCache[phone] = {care: newCare, orders: newOrders, ts: Date.now()};
        return;
      }
      applyPolledCare_(phone, newCare, newOrders);
    } catch (e) { console.warn('[ZaloAI] Lam moi that bai:', e); }
  }

  // Kiem tra ngam voi server (khong phu thuoc panel dang mo/thu gon nhu pollCareTick_) —
  // dung ngay sau khi hien du lieu tu cache, de bat kip thay doi Sasum vua luu ma cache
  // cuc bo (toi da 5 phut) chua het han.
  async function _revalidateFromServer_(phone) {
    if (!GAS_URL) return;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=lookup&phone=' + encodeURIComponent(phone) + '&_ts=' + Date.now(), {redirect:'follow'});
      const d = await r.json();
      if (d.error) return;
      const newCare   = d.care || null;
      const newOrders = (d.orders||[]).slice().sort((a,b) => parseDate_(b.date)-parseDate_(a.date));
      _cskhCache[phone] = d.cskh || [];
      if (!_currentCustData || _currentCustData.phone !== phone) {
        // CS da chuyen sang khach khac trong luc cho fetch — van cap nhat cache ngam, khong dong bo UI
        _lookupCache[phone] = {care: newCare, orders: newOrders, ts: Date.now()};
        return;
      }
      const oldUpdated = _lastServerCare && _lastServerCare.updated;
      const newUpdated = newCare && newCare.updated;
      const changed = (newUpdated || '') !== (oldUpdated || '') || newOrders.length !== (_currentCustData.orders||[]).length;
      if (!changed) { _lookupCache[phone] = {care: newCare, orders: newOrders, ts: Date.now()}; return; }
      applyPolledCare_(phone, newCare, newOrders);
    } catch (e) { /* im lang, se thu lai o lan tra cuu/poll sau */ }
  }

  // Kiem tra don trung cua 1 khach (cung SDT + ngay mua + san pham — KHONG xet doanh
  // thu, de bat ca truong hop doanh thu bi lech do loi nhap lieu, VD mat 3 so 0:
  // 689 thay vi 689.000) va hoi xac nhan truoc khi xoa. Chi tac dong len khach dang
  // xem tren the (khong dung de dedupe toan bo he thong — viec do lam ben Sasum).
  // Bao mat 4c-3: CHI admin Duyent duoc sua/xoa don (tren web CRM). Extension khong con nut xoa don; server cung da bo action xoa don khoi danh sach cho phep cua extension Zalo.
  const ZAI_CAN_DELETE_ORDERS = false;
  async function zaiCheckDuplicates_(phone) {
    // 4c-3: da go code xoa don khoi extension (chi admin xoa/sua don tren web CRM).
    alert('Chi admin xoa/sua don tren web CRM.');
  }

  // ── TRA CUU BANG GIA (Sheet DANH_MUC, file PRICE_SS_ID — dung chung voi Pancake AI) ──
  // Khong hardcode ten cot: hien dung cac cot ma sheet dang co, cot chua chu "gia"/"price"
  // duoc tach rieng xuong dong cho de nhin.
  async function doPriceSearchZai_() {
    const q = (document.getElementById('zai-price-q').value || '').trim();
    const box = document.getElementById('zai-price-result');
    if (!GAS_URL) { box.innerHTML = '<div style="color:#1e3a8a;font-size:11.5px;font-style:italic;padding:4px 0">Chưa cài đặt URL GAS. Nhấn ⚙.</div>'; return; }
    box.innerHTML = '<div style="color:#1e3a8a;font-size:11.5px;font-style:italic;padding:4px 0">Đang tìm...</div>';
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      // Tra cứu giá CHỈ còn sản phẩm + giá (như ban đầu, song song Pancake AI); tin nhắn gợi ý nằm ở mục riêng "📚 Mẫu tin nhắn tư vấn" (có ô lọc nhóm).
      const r = await fetch(GAS_URL + sep + 'action=priceSearch' + (q ? '&q=' + encodeURIComponent(q) : ''), {redirect:'follow'});
      const d = await r.json();
      if (d.error) { box.innerHTML = '<div style="color:#1e3a8a;font-size:11.5px;font-style:italic;padding:4px 0">Lỗi: ' + escHtml(d.error) + '</div>'; return; }
      renderPriceRowsZai_(d.rows || [], q);
    } catch (e) {
      box.innerHTML = '<div style="color:#1e3a8a;font-size:11.5px;font-style:italic;padding:4px 0">Lỗi kết nối: ' + escHtml(e.message) + '</div>';
    }
  }

  // ── SOAN DON — S1: GIO HANG (giong "Don hang dang tinh" cua Pancake AI, quy tac song song) ──
  // Gio hang luu THEO TUNG SDT khach (chrome.storage.local, rieng may nay): dong san pham (ten/SL/gia/chat lieu tick nhieu/mau/size/CTKM rieng/ghi chu), thong tin KH,
  // qua tang, giam giá tong (chi tren SP duoc tich), them vang (SL x don gia vang tu GAS 'goldUnitAmount'), freeship (khong tich = +40k), tong don va TIN NHAN TONG KET de sao chep.
  // Ma ham ben duoi DAN XUAT CO HOC tu Pancake. Khac biet co chu y: (1) tu cam "Luu y tu cam" (getKnowledge) chi ap dung Messenger/Facebook nen _zaiBannedWords de rong,
  // con 3 quy tac doi ten san pham (PRODUCT_NAME_OVERRIDES) van ap dung nhu Pancake; (2) nut "Tinh CT" tu dong + CTKM theo san pham la S3; (3) bo chon san pham them vao gio la S2.
  let _zaiBannedWords = [];
  let _zaiGoldUnitAmount = 350000;   // don gia 1 don vi "vang" (d); admin cai o CRM (gear Cai dat > Don gia vang) — setting chung GAS 'goldUnitAmount'
  function _zaiCartStatus_(text) { const el = document.getElementById('zai-cart-msg'); if (el) el.textContent = text; }
  // Tuong duong handleGetGoldUnit o pancake-background.js: loi/chua cau hinh -> mac dinh 350.000d
  async function loadGoldUnitAmountZai_() {
    let n = NaN;
    try {
      if (GAS_URL) {
        const res = await fetch(GAS_URL + (GAS_URL.includes('?') ? '&' : '?') + 'action=getSetting&key=goldUnitAmount', { redirect: 'follow' });
        n = Number((await res.json())?.value);
      }
    } catch (e) { /* het cach, dung mac dinh */ }
    _zaiGoldUnitAmount = (n > 0) ? n : 350000;
    updateGoldUnitLabelZai_();
  }
  // Doi SDT (doi hoi thoai) -> nap gio hang cua SDT do (Zalo khong co su kien rieng nen kiem tra moi giay)
  let _zaiCartWatchPhone = null;
  function startCartWatchZai_() {
    setInterval(() => { if (_currentPhone !== _zaiCartWatchPhone) { _zaiCartWatchPhone = _currentPhone; loadCartForCurrentPhoneZai_(); } }, 1000);
  }
  function bindCartZai_() {
  document.getElementById('zai-cart-add-manual').addEventListener('click', () => {
        document.getElementById('zai-cart-section').dataset.everOpened = '1';
        addToCartZai_({ name: '', note: '', price: 0, qty: 1 });
        // focus ngay vao o ten cua dong vua them cho de go
        setTimeout(() => {
          const rows = document.querySelectorAll('#zai-cart-list .zai-cart-name');
          if (rows.length) rows[rows.length - 1].focus();
        }, 30);
      });
      document.getElementById('zai-cart-showcust').addEventListener('change', (e) => {
        _zaiCartExtra.showCustInfo = e.target.checked;
        document.getElementById('zai-cart-custinfo').style.display = e.target.checked ? '' : 'none';
        saveCartZai_();
      });
      document.getElementById('zai-cart-honorific').addEventListener('change', (e) => { _zaiCartExtra.honorific = e.target.value; saveCartZai_(); });
      document.getElementById('zai-cart-custname').addEventListener('input', (e) => { _zaiCartExtra.custName = e.target.value; });
      document.getElementById('zai-cart-custname').addEventListener('change', () => { saveCartZai_(); });
      document.getElementById('zai-cart-custphone').addEventListener('input', (e) => { _zaiCartExtra.custPhone = e.target.value; });
      document.getElementById('zai-cart-custphone').addEventListener('change', () => { saveCartZai_(); });
      document.getElementById('zai-cart-address').addEventListener('input', (e) => { _zaiCartExtra.address = e.target.value; });
      document.getElementById('zai-cart-address').addEventListener('change', () => { saveCartZai_(); });
      document.getElementById('zai-cart-status').addEventListener('input', (e) => { _zaiCartExtra.status = e.target.value; });
      document.getElementById('zai-cart-status').addEventListener('change', () => { saveCartZai_(); });
      document.getElementById('zai-cart-gift').addEventListener('input', (e) => { _zaiCartExtra.gift = e.target.value; });
      document.getElementById('zai-cart-gift').addEventListener('change', () => { saveCartZai_(); });
      document.getElementById('zai-cart-discount-type').addEventListener('change', (e) => {
        _zaiCartExtra.discountType = e.target.value;
        document.getElementById('zai-cart-discount-value').style.display = e.target.value === 'none' ? 'none' : '';
        saveCartZai_(); _zaiRenderCartTotal_();
      });
      document.getElementById('zai-cart-discount-value').addEventListener('input', (e) => {
        _zaiCartExtra.discountValue = Number(e.target.value) || 0; _zaiRenderCartTotal_();
      });
      document.getElementById('zai-cart-discount-value').addEventListener('change', () => { saveCartZai_(); });
      document.getElementById('zai-cart-gold').addEventListener('input', (e) => { _zaiCartExtra.gold = Math.max(0, Number(e.target.value) || 0); _zaiRenderCartTotal_(); });
      document.getElementById('zai-cart-gold').addEventListener('change', () => { saveCartZai_(); });
      document.getElementById('zai-cart-freeship').addEventListener('change', (e) => {
        _zaiCartExtra.freeship = e.target.checked; saveCartZai_(); _zaiRenderCartTotal_();
      });
      document.getElementById('zai-cart-price-k').addEventListener('change', (e) => {
        _zaiCartExtra.priceInK = e.target.checked; saveCartZai_(); renderCartZai_(); // render lai de doi hien thi cac dong gia da co
      });
      document.getElementById('zai-cart-copy').addEventListener('click', () => {
        const text = _zaiBuildCartSummaryText_();
        if (!text.trim()) { _zaiCartStatus_('Chưa có sản phẩm nào được tick trong đơn.'); return; }
        const warn = _zaiCartNameWarnings_();   // vd: cẩm thạch chưa chọn type A/B, chưa chọn chất liệu
        navigator.clipboard.writeText(text).then(() => {
          _zaiCartStatus_(warn.length ? '📋 Đã sao chép đơn hàng — ⚠ cần xem lại: ' + warn.join(' · ') : '📋 Đã sao chép đơn hàng — dán vào khung chat để gửi khách.');
        }).catch(() => { _zaiCartStatus_('Không sao chép được, hãy bôi đen và copy thủ công.'); });
      });
      document.getElementById('zai-cart-clear').addEventListener('click', () => {
        if (!_zaiCartItems.length) return;
        if (!confirm('Xoá toàn bộ đơn hàng đang tính cho khách này?')) return;
        _zaiCartItems = [];
        _zaiCartExtra = { showCustInfo: false, honorific: '', custName: '', custPhone: '', address: '', gift: '', discountType: 'none', discountValue: 0, freeship: false, gold: 0, status: '', priceInK: false };
        saveCartZai_(); renderCartZai_();
      });
  }

  let _zaiCartItems = [];

  let _zaiCartExtra = { showCustInfo: false, honorific: '', custName: '', custPhone: '', address: '', gift: '', discountType: 'none', discountValue: 0, freeship: false, gold: 0, status: '', priceInK: false };

  let _zaiCartLoadedFor = null;

  const ZAI_SHIP_FEE = 40000;

  const ZAI_PRODUCT_NAME_OVERRIDES = [
    { tuCam: 'túi tiền', thayThe: 'túi' },
    { tuCam: 'Lộc phúc tình', thayThe: 'lpt' },
    { tuCam: 'thiên lộc', thayThe: 'TL' } // "lộc" là từ cấm → viết tắt TL khi lên đơn
  ];

  const _zaiApplyPromo_ = (base, type, val) => {
    let d = 0;
    if (type === 'amount') d = (Number(val) || 0) * 1000;
    else if (type === 'percent') d = Math.round(base * (Number(val) || 0) / 100);
    return base - Math.min(Math.max(d, 0), base);
  };

  function _zaiLineTotal_(i) {
    const base = (Number(i.qty) || 0) * (Number(i.price) || 0);
    return _zaiApplyPromo_(base, i.promoType, i.promoValue);
  }

  function _zaiCartKey_(phone) { return 'zaiCart_' + (phone || '_no_phone_'); }

  function loadCartForCurrentPhoneZai_() {
    const key = _zaiCartKey_(_currentPhone);
    if (_zaiCartLoadedFor === key) { renderCartZai_(); return; }
    chrome.storage.local.get([key], (res) => {
      const saved = res[key] || { items: [], extra: { showCustInfo: false, honorific: '', custName: '', custPhone: '', address: '', gift: '', discountType: 'none', discountValue: 0, freeship: false, gold: 0, status: '', priceInK: false } };
      _zaiCartItems = saved.items || [];
      _zaiCartExtra = Object.assign({ showCustInfo: false, honorific: '', custName: '', custPhone: '', address: '', gift: '', discountType: 'none', discountValue: 0, freeship: false, gold: 0, status: '', priceInK: false }, saved.extra || {});
      _zaiCartLoadedFor = key;
      renderCartZai_();
    });
  }

  function saveCartZai_() {
    const key = _zaiCartKey_(_currentPhone);
    chrome.storage.local.set({ [key]: { items: _zaiCartItems, extra: _zaiCartExtra } });
  }

  // Ghi chú NHỎ để người đọc phân biệt (không vào nội dung copy đơn): nhóm sản phẩm; nhóm "Trang sức nguồn" thêm chữ nguồn.
  function _zaiGrpNote_(nhom, name) {
    const n = String(nhom || '').trim();
    if (!n) return '';
    return (/nguồn/i.test(n) || /^trang sức nguồn/i.test(String(name || ''))) ? 'nguồn (' + n + ')' : 'nhóm ' + n;
  }
  function addToCartZai_(item) {
    // Neu Chat lieu la 1 o gom nhieu lua chon danh so chung (vd "1. X 2. Y 3. Z") thi tach rieng
    // thanh danh sach de Sale TICK CHON tung cai (co the chon nhieu) thay vi nhet ca cum cho khach.
    // Chua chon gi -> chatLieu de trong (khong con mac dinh nhet nguyen chuoi tho nhu truoc).
    const clOptions = _zaiParseNumberedList_(item.chatLieu);
    _zaiCartItems.push({
      id: 'ci_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      name: item.name || '(chưa đặt tên)',
      note: item.note || '',
      nhom: item.nhom || '',   // chỉ để HIỂN THỊ ghi chú nhóm trong danh sách đơn, không vào nội dung copy
      noteExtra: item.noteExtra || '', // Ghi chú thêm — CS tự gõ riêng cho sản phẩm này, độc lập với "note"
                                        // nguồn (từ bảng giá) và độc lập với CTKM/giảm giá/tặng quà.
      qty: item.qty || 1,
      price: item.price || 0,
      chatLieu: clOptions ? '' : (item.chatLieu || ''),
      chatLieuOptions: clOptions || null,
      // TEN CHUAN gui khach (Duyen 2026-12-19, xem ome-ten-chuan.js — song song Pancake AI): mau so / size MAC DINH AN, Sale tich moi hien;
      // cam thach bat buoc type a|b; "tron/det" chon 1.
      showMauSo: false, showSize: false, camThachType: '', kieu: '',
      mauSac: item.mauSac || '',
      size: item.size || '',
      promoType: item.promoType || 'none',   // CTKM riêng của dòng: none | amount (k) | percent | gift
      promoValue: item.promoValue === undefined ? '' : item.promoValue,
      inTotalDiscount: item.inTotalDiscount !== false, // co tinh vao "Giam gia TONG" (o zai-cart-discount-*,
                                                        // ap dung tren tong cac SP duoc tich) hay khong.
                                                        // Mac dinh CO tinh — bo tick de loai rieng SP nay ra.
      checked: true
    });
    saveCartZai_();
    renderCartZai_();
  }

  function _zaiUpdateCartItem_(id, field, value, deferSave) {
    const it = _zaiCartItems.find((x) => x.id === id);
    if (!it) return;
    it[field] = value;
    if (!deferSave) { saveCartZai_(); }
    _zaiRenderCartTotal_();
    document.getElementById('zai-cart-count').textContent = _zaiCartItems.filter(i => i.checked).length;
  }

  function _zaiCartTotals_() {
    const checked = _zaiCartItems.filter((i) => i.checked);
    const subtotal = checked.reduce((s, i) => s + _zaiLineTotal_(i), 0);
    const discBase = checked.filter((i) => i.inTotalDiscount !== false).reduce((s, i) => s + _zaiLineTotal_(i), 0);
    let discountAmt = 0;
    if (_zaiCartExtra.discountType === 'percent') discountAmt = Math.round(discBase * (Number(_zaiCartExtra.discountValue) || 0) / 100);
    else if (_zaiCartExtra.discountType === 'amount') discountAmt = Number(_zaiCartExtra.discountValue) || 0;
    discountAmt = Math.min(discountAmt, discBase);
    const gold = (Number(_zaiCartExtra.gold) || 0) * _zaiGoldUnitAmount;
    const ship = _zaiCartExtra.freeship ? 0 : ZAI_SHIP_FEE;
    const total = subtotal - discountAmt + gold + ship;
    return { checked, subtotal, discBase, discountAmt, gold, ship, total };
  }

  function _zaiRenderCartTotal_() {
    const t = _zaiCartTotals_();
    const fmt = (n) => n.toLocaleString('vi-VN') + 'đ';
    // cập nhật thành tiền từng dòng
    document.querySelectorAll('#zai-cart-list .zai-cart-row').forEach((rowEl) => {
      const it = _zaiCartItems.find((x) => x.id === rowEl.dataset.id);
      const el = rowEl.querySelector('.zai-cart-linetotal');
      if (it && el) el.textContent = '= ' + fmt(_zaiLineTotal_(it)) + (it.promoType === 'gift' && it.promoValue ? ' 🎁' : '');
    });
    document.getElementById('zai-cart-total').innerHTML =
      `<div>Tạm tính (${t.checked.length} sản phẩm): <b>${fmt(t.subtotal)}</b></div>` +
      (t.discountAmt > 0 ? `<div>Giảm giá tổng (trên ${_zaiCartItems.filter(i=>i.checked && i.inTotalDiscount!==false).length} SP đã tích): <b>-${fmt(t.discountAmt)}</b></div>` : '') +
      (t.gold > 0 ? `<div>Thêm vàng: <b>+${fmt(t.gold)}</b></div>` : '') +
      `<div>Phí ship: <b>${t.ship ? '+' + fmt(t.ship) : 'Miễn phí'}</b></div>` +
      `<div class="zai-cart-total-final">Tổng đơn: <b>${fmt(t.total)}</b>${_zaiCartExtra.freeship ? ' <span class="zai-cart-freeship-tag">Freeship</span>' : ''}</div>`;
  }

  function sanitizeProductNameZai_(name) {
    if (!name) return name;
    let out = name;
    const all = ZAI_PRODUCT_NAME_OVERRIDES.concat(_zaiBannedWords).sort((a, b) => b.tuCam.length - a.tuCam.length);
    all.forEach((bw) => {
      if (!bw.tuCam) return;
      const esc = bw.tuCam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(esc, 'gi'), bw.thayThe || '');
    });
    return out.replace(/\s{2,}/g, ' ').trim();
  }

  function _zaiSentenceCase_(s) {
    s = String(s || '').trim().toLowerCase();
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // Dong co chat lieu la cam thach -> BAT BUOC chon type A hoac B (song song Pancake _needCamThach_).
  function _zaiNeedCamThach_(it) {
    return /cẩm\s*thạch/i.test([it.name, it.chatLieu].join(' '));
  }
  // Ten con dang "tron/det" (2 lua chon chu cai) -> cho Sale chon 1.
  function _zaiKieuChoices_(it) {
    const m = /(?<![\p{L}\p{N}\/])([\p{L}]{2,})\/([\p{L}]{2,})(?![\p{L}\p{N}\/])/u.exec(String(it.name || '').replace(/\([^)]*\)/g, ' '));
    return m ? [m[1].toLowerCase(), m[2].toLowerCase()] : [];
  }
  function _zaiStdOf_(it) {
    return (globalThis.OmeTenChuan || {}).chuanHoaTen
      ? globalThis.OmeTenChuan.chuanHoaTen({
        name: it.name, chatLieu: it.chatLieu, chatLieuOptions: it.chatLieuOptions, vang: '',
        camThachType: it.camThachType, kieu: it.kieu, size: it.size, showMauSo: it.showMauSo, showSize: it.showSize
      }, { sanitize: sanitizeProductNameZai_ })
      : { text: sanitizeProductNameZai_(String(it.name || '')), warnings: [] };   // thieu file (khong nen xay ra) -> tu lui ve ten da loc tu cam
  }
  function _zaiCartNameWarnings_() {
    const out = [];
    _zaiCartItems.filter((i) => i.checked).forEach((i, n) => { _zaiStdOf_(i).warnings.forEach((w) => out.push('SP ' + (n + 1) + ': ' + w)); });
    return out;
  }

  function _zaiBuildCartSummaryText_() {
    const t = _zaiCartTotals_();
    if (!t.checked.length) return ''; // chua tick san pham nao -> tra ve rong, nut Sao chep se bao "chua co san pham" thay vi copy 1 don gan nhu trong
    // kNum: chỉ số đã quy đổi nghìn, CHƯA có chữ 'k' (dùng trong "380x2 = ..." — số nhân KHÔNG
    // kèm 'k', chỉ số cuối mới kèm). k: có kèm 'k' (dùng cho giá gốc/giá sau giảm).
    const kNum = (n) => Math.round(n / 1000).toLocaleString('vi-VN');
    const k = (n) => kNum(n) + 'k';
    const clean = (str) => sanitizeProductNameZai_(str);
    // Bỏ chữ "mặc định" khỏi mọi trường khi copy đơn gửi khách (Duyên 2026-12-14) — song song Pancake AI.
    const noDef = (v) => String(v == null ? '' : v).replace(/\(?\s*mặc\s+định\s*\)?/gi, ' ').replace(/\s{2,}/g, ' ').trim();

    const itemLines = t.checked.map((i) => {
      // TÊN CHUẨN (Duyên 2026-12-19): loại + tên ngắn + chất liệu(1) + 10k/14k + số cuốn; mẫu số/size ẩn trừ khi Sale tích — xem ome-ten-chuan.js (song song Pancake).
      // Từ cấm đã được lọc TRONG hàm đó (sanitize).
      const std = _zaiStdOf_(i).text;
      const mau = noDef(i.mauSac) ? ' màu ' + noDef(i.mauSac).toLowerCase() : '';
      const desc = `${_zaiSentenceCase_(std)}${mau}`;
      const qty = Math.max(1, Number(i.qty) || 1);
      const unit = Number(i.price) || 0;
      const total = _zaiLineTotal_(i);

      let priceText;
      if (i.promoType === 'percent' && Number(i.promoValue) > 0) {
        priceText = `${k(unit)}${qty > 1 ? 'x' + qty : ''} giảm ${Number(i.promoValue)}% còn ${k(total)}`;
      } else if (i.promoType === 'amount' && Number(i.promoValue) > 0) {
        priceText = `${k(unit)}${qty > 1 ? 'x' + qty : ''} giảm ${Number(i.promoValue).toLocaleString('vi-VN')}k còn ${k(total)}`;
      } else if (qty > 1) {
        priceText = `${kNum(unit)}x${qty} = ${k(total)}`; // vd "380x2 = 760k" — so nhan KHONG kem 'k'
      } else {
        priceText = k(total);
      }
      const giftSuffix = (i.promoType === 'gift' && i.promoValue) ? ` + tặng ${i.promoValue}` : '';
      const noteSuffix = noDef(i.noteExtra) ? ` (${noDef(i.noteExtra)})` : '';
      return clean(`${desc} ${priceText}${giftSuffix}${noteSuffix}`);
    });

    const lines = [];
    // Chi dua ten/SDT/dia chi vao don khi o "+ Them thong tin KH" dang TICH — tich tat thi
    // KHONG dung du du lieu con luu lai tu don truoc (tranh dinh nham ten/SDT/dia chi cu).
    if (_zaiCartExtra.showCustInfo) {
      const custLine = [_zaiCartExtra.honorific, _zaiCartExtra.custName, _zaiCartExtra.custPhone].filter((x) => x && String(x).trim()).join(' ');
      if (custLine) lines.push(clean(custLine));
      if (_zaiCartExtra.address) lines.push(clean(`Địa chỉ: ${_zaiCartExtra.address}`));
    }
    lines.push(...itemLines);

    // "Tổng sau giảm" = tạm tính đã trừ CTKM từng dòng + giảm giá chung — CHƯA gồm vàng/ship.
    const afterDiscount = t.subtotal - t.discountAmt;
    // Chỉ ghi "Tổng sau giảm" khi THẬT SỰ có giảm giá (giảm giá tổng của đơn, hoặc ít nhất 1
    // dòng có giảm % / giảm tiền) — nếu không áp dụng giảm nào cả thì đây chỉ là báo giá bình
    // thường, ghi "Tổng sau giảm" sẽ gây hiểu lầm là có giảm (yêu cầu Duyên).
    const hasAnyDiscount = t.discountAmt > 0 || t.checked.some((i) =>
      (i.promoType === 'percent' || i.promoType === 'amount') && Number(i.promoValue) > 0);
    lines.push(`${hasAnyDiscount ? 'Tổng sau giảm' : 'Báo giá'}: ${k(afterDiscount)}`);
    if (t.gold > 0) lines.push(`Thêm vàng: ${k(t.gold)}`);
    lines.push(t.ship > 0 ? `Phí ship: ${k(t.ship)}` : 'Freeship');
    if (_zaiCartExtra.gift) lines.push(clean(`Quà tặng kèm: ${_zaiCartExtra.gift}`));
    // Chi them dong "Tong cong" khi co vang/ship lam tong cuoi KHAC voi "Tong sau giam" o tren —
    // tranh lap lai 1 con so y het (nhu vi du cua Duyen: Freeship + khong vang -> khong can dong nay).
    if (t.total !== afterDiscount) lines.push(`Tổng cộng: ${k(t.total)}`);
    if (_zaiCartExtra.status) lines.push(clean(_zaiCartExtra.status));

    return lines.join('\n');
  }

  function renderCartZai_() {
    const section = document.getElementById('zai-cart-section');
    if (!section) return;
    if (_zaiCartItems.length) section.dataset.everOpened = '1';
    section.style.display = (_zaiCartItems.length || section.dataset.everOpened) ? 'block' : 'none';
    document.getElementById('zai-cart-count').textContent = _zaiCartItems.filter(i => i.checked).length;

    const list = document.getElementById('zai-cart-list');
    list.innerHTML = _zaiCartItems.map((it) => {
      // Neu day la dong co Chat lieu duoc tach tu 1 o gom nhieu lua chon (xem _zaiParseNumberedList_
      // trong addToCartZai_), hien checkbox tick tung lua chon (duoc tick nhieu) thay vi 1 o text
      // nhet nguyen chuoi. Dong nhap thu cong / chat lieu don gian (vd "VÀNG 10K") van la o text
      // nhu cu — khong ep phai co danh sach khi khong can.
      const selectedCl = new Set((it.chatLieu || '').split(',').map((s) => s.trim()).filter(Boolean));
      const chatLieuHtml = (it.chatLieuOptions && it.chatLieuOptions.length)
        ? `<div class="zai-cart-chatlieu-multi">
            <div class="zai-cl-multi-label">Chất liệu (chọn 1):</div>
            ${it.chatLieuOptions.map((opt) => `
              <label class="zai-cl-opt">
                <input type="checkbox" class="zai-cl-opt-chk" data-opt="${escAttrZai_(opt)}" ${selectedCl.has(opt) ? 'checked' : ''} />
                <span>${escAttrZai_(opt)}</span>
              </label>`).join('')}
          </div>`
        : `<input type="text" class="zai-cart-chatlieu" value="${escAttrZai_(it.chatLieu || '')}" placeholder="Chất liệu" />`;
      return `
      <div class="zai-cart-row" data-id="${it.id}">
        <input type="checkbox" class="zai-cart-chk" ${it.checked ? 'checked' : ''} />
        <input type="text" class="zai-cart-name" value="${escAttrZai_(it.name)}" placeholder="Tên sản phẩm" />
        <input type="number" class="zai-cart-qty" value="${it.qty}" min="1" title="Số lượng" />
        <input type="number" class="zai-cart-price" value="${_zaiCartExtra.priceInK ? (it.price ? it.price / 1000 : '') : it.price}" min="0" title="${_zaiCartExtra.priceInK ? 'Đơn giá (nghìn đ — gõ 2800 = 2.800.000đ)' : 'Đơn giá (đ)'}" />
        <button class="zai-cart-del" title="Xoá dòng này">✕</button>
        ${_zaiGrpNote_(it.nhom, it.name) ? `<div class="zai-cart-grp">${escAttrZai_(_zaiGrpNote_(it.nhom, it.name))}</div>` : ''}
        <div class="zai-cart-detail-row">
          ${chatLieuHtml}
          <input type="text" class="zai-cart-mausac" value="${escAttrZai_(it.mauSac || '')}" placeholder="Màu sắc" />
          <input type="text" class="zai-cart-size" value="${escAttrZai_(it.size || '')}" placeholder="Size" />
        </div>
        <div class="zai-cart-std-row">
          <label class="zai-cl-opt" title="Mặc định ẨN khỏi bản gửi khách — tích nếu muốn hiện"><input type="checkbox" class="zai-show-mauso" ${it.showMauSo ? 'checked' : ''} /><span>Hiện mẫu số</span></label>
          <label class="zai-cl-opt" title="Mặc định ẨN khỏi bản gửi khách — tích nếu muốn hiện"><input type="checkbox" class="zai-show-size" ${it.showSize ? 'checked' : ''} /><span>Hiện size</span></label>
          <span class="zai-ct-row" style="${_zaiNeedCamThach_(it) ? '' : 'display:none'}">
            <span class="zai-cl-multi-label">Cẩm thạch:</span>
            ${['a', 'b'].map((t) => `<label class="zai-cl-opt"><input type="checkbox" class="zai-ct-type" data-t="${t}" ${it.camThachType === t ? 'checked' : ''} /><span>type ${t.toUpperCase()}</span></label>`).join('')}
          </span>
          <span class="zai-kieu-row" style="${_zaiKieuChoices_(it).length ? '' : 'display:none'}">
            <span class="zai-cl-multi-label">Kiểu:</span>
            <select class="zai-kieu"><option value="">— chọn —</option>${_zaiKieuChoices_(it).map((k) => `<option value="${escAttrZai_(k)}"${it.kieu === k ? ' selected' : ''}>${escAttrZai_(k)}</option>`).join('')}</select>
          </span>
        </div>
        <div class="zai-cart-promo-row">
          <select class="zai-cart-promotype" title="CTKM riêng cho sản phẩm này">
            <option value="none"${(it.promoType || 'none') === 'none' ? ' selected' : ''}>CTKM: không</option>
            <option value="amount"${it.promoType === 'amount' ? ' selected' : ''}>Giảm tiền (k)</option>
            <option value="percent"${it.promoType === 'percent' ? ' selected' : ''}>Giảm %</option>
            <option value="gift"${it.promoType === 'gift' ? ' selected' : ''}>Tặng quà</option>
          </select>
          <input type="text" class="zai-cart-promoval" value="${escAttrZai_(it.promoValue === undefined ? '' : it.promoValue)}" placeholder="${it.promoType === 'gift' ? 'Quà tặng' : (it.promoType === 'percent' ? '% giảm' : 'Số tiền (k)')}" style="${(!it.promoType || it.promoType === 'none') ? 'display:none' : ''}" />
          <span class="zai-cart-linetotal"></span>
        </div>
        <div class="zai-cart-noteextra-row">
          <input type="text" class="zai-cart-noteextra" value="${escAttrZai_(it.noteExtra || '')}" placeholder="📝 Ghi chú thêm cho sản phẩm này (không bắt buộc)" />
        </div>
        <label class="zai-cart-total-disc-chk" title="Có tính sản phẩm này vào mục 'Giảm giá tổng' bên dưới không">
          <input type="checkbox" class="zai-cart-intotaldisc" ${it.inTotalDiscount !== false ? 'checked' : ''} /> Tính vào Giảm giá tổng
        </label>
        ${it.note ? `<div class="zai-cart-note">${escAttrZai_(it.note)}</div>` : ''}
      </div>
    `;
    }).join('') || '<div class="zai-cart-empty">Chưa có sản phẩm nào. Dùng tab "Soạn đơn" hoặc "+ Thêm" ở kết quả tra giá phía trên, hoặc "+ Thêm dòng thủ công".</div>';

    list.querySelectorAll('.zai-cl-opt-chk').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const rowEl = e.target.closest('.zai-cart-row');
        const id = rowEl.dataset.id;
        // Tên chuẩn gửi khách chỉ lấy 1 chất liệu (Duyên 2026-12-19): tích ô nào thì bỏ tích các ô còn lại
        if (e.target.checked) rowEl.querySelectorAll('.zai-cl-opt-chk').forEach((c) => { if (c !== e.target) c.checked = false; });
        const checkedOpts = [...rowEl.querySelectorAll('.zai-cl-opt-chk:checked')].map((c) => c.dataset.opt);
        _zaiUpdateCartItem_(id, 'chatLieu', checkedOpts.join(', '), true);
        saveCartZai_();
      });
    });

    list.querySelectorAll('.zai-cart-row').forEach((row) => {
      const id = row.dataset.id;
      row.querySelector('.zai-cart-chk').addEventListener('change', (e) => { _zaiUpdateCartItem_(id, 'checked', e.target.checked); saveCartZai_(); });
      const nameEl = row.querySelector('.zai-cart-name');
      nameEl.addEventListener('input', (e) => { _zaiUpdateCartItem_(id, 'name', e.target.value, true); });
      nameEl.addEventListener('change', () => { saveCartZai_(); });
      const chatLieuEl = row.querySelector('.zai-cart-chatlieu');
      if (chatLieuEl) {
        chatLieuEl.addEventListener('input', (e) => { _zaiUpdateCartItem_(id, 'chatLieu', e.target.value, true); });
        chatLieuEl.addEventListener('change', () => { saveCartZai_(); });
      }
      const mauSacEl = row.querySelector('.zai-cart-mausac');
      mauSacEl.addEventListener('input', (e) => { _zaiUpdateCartItem_(id, 'mauSac', e.target.value, true); });
      mauSacEl.addEventListener('change', () => { saveCartZai_(); });
      const sizeEl = row.querySelector('.zai-cart-size');
      sizeEl.addEventListener('input', (e) => { _zaiUpdateCartItem_(id, 'size', e.target.value, true); });
      sizeEl.addEventListener('change', () => { saveCartZai_(); });
      const qtyEl = row.querySelector('.zai-cart-qty');
      qtyEl.addEventListener('input', (e) => { _zaiUpdateCartItem_(id, 'qty', Math.max(1, Number(e.target.value) || 1), true); });
      qtyEl.addEventListener('change', () => { saveCartZai_(); });
      const priceEl = row.querySelector('.zai-cart-price');
      priceEl.addEventListener('input', (e) => {
        const raw = Math.max(0, Number(e.target.value) || 0);
        const price = _zaiCartExtra.priceInK ? raw * 1000 : raw; // toggle "nhap gia theo nghin" — luon luu du.lieu goc bang dong day du
        _zaiUpdateCartItem_(id, 'price', price, true);
      });
      priceEl.addEventListener('change', () => { saveCartZai_(); });
      row.querySelector('.zai-cart-promotype').addEventListener('change', (e) => {
        _zaiUpdateCartItem_(id, 'promoType', e.target.value); _zaiUpdateCartItem_(id, 'promoValue', '');
        saveCartZai_(); renderCartZai_();
      });
      const promoValEl = row.querySelector('.zai-cart-promoval');
      promoValEl.addEventListener('input', (e) => {
        const it2 = _zaiCartItems.find((x) => x.id === id);
        _zaiUpdateCartItem_(id, 'promoValue', it2 && it2.promoType === 'gift' ? e.target.value : (Number(e.target.value) || 0), true);
      });
      promoValEl.addEventListener('change', () => { saveCartZai_(); });
      const noteExtraEl = row.querySelector('.zai-cart-noteextra');
      noteExtraEl.addEventListener('input', (e) => { _zaiUpdateCartItem_(id, 'noteExtra', e.target.value, true); });
      noteExtraEl.addEventListener('change', () => { saveCartZai_(); });
      row.querySelector('.zai-cart-intotaldisc').addEventListener('change', (e) => {
        _zaiUpdateCartItem_(id, 'inTotalDiscount', e.target.checked); saveCartZai_();
      });
      row.querySelector('.zai-show-mauso').addEventListener('change', (e) => { _zaiUpdateCartItem_(id, 'showMauSo', e.target.checked); });
      row.querySelector('.zai-show-size').addEventListener('change', (e) => { _zaiUpdateCartItem_(id, 'showSize', e.target.checked); });
      row.querySelectorAll('.zai-ct-type').forEach((c) => c.addEventListener('change', (e) => {   // chọn 1: tích A thì bỏ B
        const val = e.target.checked ? e.target.dataset.t : '';
        row.querySelectorAll('.zai-ct-type').forEach((o) => { o.checked = (o.dataset.t === val); });
        _zaiUpdateCartItem_(id, 'camThachType', val);
      }));
      row.querySelector('.zai-kieu').addEventListener('change', (e) => { _zaiUpdateCartItem_(id, 'kieu', e.target.value); });
      // Tên / chất liệu đổi -> hiện/ẩn hàng cẩm thạch + kiểu (không render lại để khỏi mất con trỏ)
      const _refreshStd_ = () => {
        const it3 = _zaiCartItems.find((x) => x.id === id); if (!it3) return;
        row.querySelector('.zai-ct-row').style.display = _zaiNeedCamThach_(it3) ? '' : 'none';
        row.querySelector('.zai-kieu-row').style.display = _zaiKieuChoices_(it3).length ? '' : 'none';
      };
      nameEl.addEventListener('input', _refreshStd_);
      if (chatLieuEl) chatLieuEl.addEventListener('input', _refreshStd_);
      row.querySelectorAll('.zai-cl-opt-chk').forEach((c) => c.addEventListener('change', _refreshStd_));
      row.querySelector('.zai-cart-del').addEventListener('click', () => {
        _zaiCartItems = _zaiCartItems.filter((x) => x.id !== id);
        saveCartZai_(); renderCartZai_();
      });
    });

    document.getElementById('zai-cart-showcust').checked = !!_zaiCartExtra.showCustInfo;
    document.getElementById('zai-cart-custinfo').style.display = _zaiCartExtra.showCustInfo ? '' : 'none';
    document.getElementById('zai-cart-honorific').value = _zaiCartExtra.honorific || '';
    document.getElementById('zai-cart-custname').value = _zaiCartExtra.custName || '';
    // Tu dien SDT tu ngu canh doan chat (_currentPhone) neu Sale CHUA tung go gi vao o nay —
    // go tay roi thi giu nguyen theo Sale, khong ghi de nua (vd SDT nguoi nhan khac SDT chat).
    if (!_zaiCartExtra.custPhone && _currentPhone) _zaiCartExtra.custPhone = _currentPhone;
    document.getElementById('zai-cart-custphone').value = _zaiCartExtra.custPhone || '';
    document.getElementById('zai-cart-address').value = _zaiCartExtra.address || '';
    document.getElementById('zai-cart-status').value = _zaiCartExtra.status || '';
    document.getElementById('zai-cart-gift').value = _zaiCartExtra.gift || '';
    document.getElementById('zai-cart-discount-type').value = _zaiCartExtra.discountType || 'none';
    document.getElementById('zai-cart-discount-value').value = _zaiCartExtra.discountValue || '';
    document.getElementById('zai-cart-discount-value').style.display = _zaiCartExtra.discountType === 'none' ? 'none' : '';
    document.getElementById('zai-cart-freeship').checked = !!_zaiCartExtra.freeship;
    document.getElementById('zai-cart-gold').value = _zaiCartExtra.gold || '';
    document.getElementById('zai-cart-price-k').checked = !!_zaiCartExtra.priceInK;

    _zaiRenderCartTotal_();
  }

  function updateGoldUnitLabelZai_() {
    const label = document.getElementById('zai-cart-gold-label');
    const input = document.getElementById('zai-cart-gold');
    const unitTxt = _zaiGoldUnitAmount.toLocaleString('vi-VN') + 'đ';
    if (label) label.textContent = `Thêm vàng (SL × ${unitTxt})`;
    if (input) input.title = `Nhập số lượng — mỗi đơn vị = ${unitTxt} (VD: 2 = ${(2 * _zaiGoldUnitAmount).toLocaleString('vi-VN')}đ). Đơn giá do admin cài trên CRM.`;
  }

  // ── SOAN DON — S2: BO CHON SAN PHAM (tab "🧩 Soan don (chon tung buoc)" + CTKM theo san pham + 💎 Loai da) — y het Pancake AI (quy tac song song) ──
  // Chon Nhom > Ten > Kieu/Size > Chat lieu (cha/con) > Mau (hoac go tim truc tiep) -> "Them vao don" (gio hang S1). GAS: priceCatalogFlat (danh muc phang), priceSearch (che do go tim truc tiep
  // khi GAS cu chua co danh muc phang), ctkmCatalog (CTKM theo san pham, cache 10 phut). Gia theo "Loai da" (Mac dinh/SAPHIA/RUBY, nho theo may qua chrome.storage.local).
  // Ma ham ben duoi DAN XUAT CO HOC tu Pancake. Khac biet: "Loai da" o Zalo hien trong khoi gia; ket qua tab "Go tim" CHUA doi gia theo loai da (gap — xem KB 08).
  const ZAI_FLAT_TTL_MS = 15 * 60 * 1000;
  // MOI loi API/GAS cua cac ham goi {ok,error} (_zaiBldCall_/_zaiImgCall_/_zaiTplCall_/_zaiFetchCsStats_) hien cho CS DUY NHAT 1 cau "Lỗi API" — y het Pancake AI (normalizeApiResp_,
  // Duyen 22/10/2026, quy tac song song). Chi tiet goc nam o errorRaw + Console (F12). Giu nguyen: ma noi bo GAS_NO_FLAT/GAS_NO_CTKM (code so khop chuoi), thieu URL GAS / chua chon CS / thieu link anh (CS can biet phai lam gi).
  // KHONG ap cho cac cho goi GAS truc tiep co logic dua vao chuoi loi goc (thu lai khi 429, goi y deploy khi 'Unknown action'...).
  const ZAI_API_ERR = 'Lỗi API';
  function _zaiApiErr_(tag, raw) {
    raw = String(raw || '');
    if (/GAS_NO_FLAT|GAS_NO_CTKM|GAS_NO_COMBO|Chưa cài đặt URL|Thiếu dữ liệu tệp|Chưa chọn CS|Thiếu link ảnh|ID ảnh không hợp lệ|ảnh combo|Máy chủ không trả dữ liệu ảnh/i.test(raw)) return { ok: false, error: raw };
    try { console.warn('[Zalo AI] ' + ZAI_API_ERR + ' —', tag, raw); } catch (_) {}
    return { ok: false, error: ZAI_API_ERR, errorRaw: raw };
  }
  // ══════════════════════════ SOẠN ĐƠN (gõ tên → lọc → dropdown thu hẹp dần) ══════════════════════════
  // Luồng: gõ tên (VD "tỳ hưu") → hiện TẤT CẢ tên thương mại/tên sản phẩm liên quan → chọn Tên →
  // Nhóm SP / Kiểu-Size / Chất liệu (chỉ gồm lựa chọn có thật của sản phẩm đó) → Màu, Đậm/nhạt (ghi chú
  // tự do) → Số lượng, Giá (tự nhảy theo Loại đá đang tick, sửa được), CTKM → "+ Thêm vào đơn".
  // Xong sản phẩm 1 thì form tự về trắng để soạn tiếp sản phẩm 2.
  // Dữ liệu: danh mục PHẲNG từ GAS (action priceCatalogFlat). GAS chưa cập nhật → tự lùi về "tìm trực
  // tiếp" qua priceSearch (tối đa 50 dòng/lần) để vẫn dùng được.
  const ZAI_COLOR_OPTS = ['Xanh rêu', 'Đen', 'Tím', 'Đỏ', 'Hồng', 'Trắng', 'Vàng', 'Xanh lá', 'Xanh da trời'];
  const ZAI_SHADE_OPTS = ['Đậm', 'Nhạt'];
  let _zaiStonePref = '';   // '' = mac dinh | 'SAPHIA' | 'RUBY'
  // Tuong duong handleGetPriceFlat / handleGetCtkm / handleGetPrice o pancake-background.js
  async function _zaiBldCall_(type, p) {
    try {
      if (!GAS_URL) throw new Error('Chưa cài đặt URL GAS. Nhấn ⚙.');
      const sep = GAS_URL.includes('?') ? '&' : '?';
      let url;
      if (type === 'GET_PRICE_FLAT') url = GAS_URL + sep + 'action=priceCatalogFlat';
      else if (type === 'GET_CTKM') url = GAS_URL + sep + 'action=ctkmCatalog';
      else if (type === 'GET_COMBOS') url = GAS_URL + sep + 'action=comboList';
      else if (type === 'GET_COMBO_IMAGE') {   // anh combo (Drive): lay byte qua GAS comboImage — server chi tra anh thuoc combo DANG AP DUNG (y het Pancake handleGetComboImage)
        const id = String(p?.id || '');
        if (!/^[A-Za-z0-9_-]{15,}$/.test(id)) throw new Error('ID ảnh không hợp lệ.');
        url = GAS_URL + sep + 'action=comboImage&id=' + encodeURIComponent(id);
      }
      else { const q = p?.q || ''; url = GAS_URL + sep + 'action=priceSearch' + (q ? '&q=' + encodeURIComponent(q) : ''); }
      const res = await fetch(url, { redirect: 'follow' });
      const data = await res.json();
      if (data.error) throw new Error(type === 'GET_COMBO_IMAGE' && /unknown action|comboImage/i.test(String(data.error)) ? String(data.error) + ' (GAS chưa lên bản có ảnh combo — chờ deploy xong rồi thử lại)' : data.error);
      if (type === 'GET_COMBO_IMAGE') { if (data.ok === false || !data.base64) throw new Error('Máy chủ không trả dữ liệu ảnh combo.'); return { ok: true, data: { base64: data.base64, mimeType: data.mimeType || 'image/jpeg' } }; }
      if (type === 'GET_PRICE_FLAT') { if (!Array.isArray(data.items)) throw new Error('GAS_NO_FLAT'); return { ok: true, data: { items: data.items } }; }
      if (type === 'GET_CTKM') { if (!Array.isArray(data.rows)) throw new Error('GAS_NO_CTKM'); return { ok: true, data: { rows: data.rows } }; }
      // GAS ban cu chua co comboList tra {} (khong co rows) -> bao rieng GAS_NO_COMBO de client an khoi combo, khong bao loi om
      if (type === 'GET_COMBOS') { if (!Array.isArray(data.rows)) throw new Error('GAS_NO_COMBO'); return { ok: true, data: { rows: data.rows } }; }
      return { ok: true, data: { rows: data.rows || [], total: data.total || 0 } };
    } catch (e) { return _zaiApiErr_(type, e && e.message || e); }
  }
  // Chuyen che do trong khoi gia: "🔎 Go tim" <-> "🧩 Soan don (chon tung buoc)"
  function bindPriceModeZai_() {
    document.querySelectorAll('.zai-price-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.zai-price-mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const isBuilder = btn.dataset.mode === 'builder';
        document.getElementById('zai-price-search-mode').style.display = isBuilder ? 'none' : 'block';
        document.getElementById('zai-price-builder-mode').style.display = isBuilder ? 'block' : 'none';
        if (isBuilder) initBuilderZai_();
      });
    });
  }
  // 💎 Loai da: nho theo may; doi loai da -> bo chon san pham tinh lai gia
  function bindStoneZai_() {
    chrome.storage.local.get(['ome_stone_pref'], (res) => {
      _zaiStonePref = (res && res.ome_stone_pref) || '';
      const target = document.querySelector(`input[name="zai-stone"][value="${_zaiStonePref}"]`);
      if (target) target.checked = true;
    });
    document.querySelectorAll('input[name="zai-stone"]').forEach((r) => {
      r.addEventListener('change', () => {
        if (!r.checked) return;
        _zaiStonePref = r.value;
        chrome.storage.local.set({ ome_stone_pref: _zaiStonePref });
        renderBuilderDynZai_();
      });
    });
  }
    const ZAI_CTKM_TTL_MS = 15 * 60 * 1000;
  const ZAI_COMBO_TTL_MS = 5 * 60 * 1000;   // combo doi gia/han thuong xuyen hon CTKM -> cache ngan (y het Pancake pkCombos)

  const _zaiBldBlank_ = () => ({ q: '', nhom: '', ten: '', size: '', cl: '', cand: '', mau: '', dam: '', qty: 1,
    priceK: '', priceEdited: false, promoType: 'none', promoVal: '' });

  const _zaiPriceOfItem_ = (it) => {
    if (_zaiStonePref === 'RUBY' && it.r) return it.r;
    if (_zaiStonePref === 'SAPHIA' && it.sp) return it.sp;
    return it.p || 0;
  };

  const _zaiStoneLabel_ = (it) => {
    if (_zaiStonePref === 'RUBY') return it.r ? 'giá RUBY' : 'giá thường (SP này không có giá RUBY)';
    if (_zaiStonePref === 'SAPHIA') return it.sp ? 'giá SAPHIA' : 'giá thường (SP này không có giá SAPHIA)';
    return 'giá thường';
  };

  let _zaiFlatItems = null;

  let _zaiFlatMode = 'full';

  let _zaiFlatLoading = false;

  let _zaiLiveTimer = null;

  let _zaiCtkmRows = null;

  let _zaiCtkmLoading = false;

  let _zaiComboRows = null;      // null = chua tai; [] = khong co / GAS cu (an khoi)

  let _zaiComboLoading = false;

  let _zaiBld = _zaiBldBlank_();

  let _zaiShowCtkmInfo = false;

  function _zaiNormPriceRow_(row) {
    const find = (re) => Object.keys(row).find((k) => re.test(_zaiLocalStripVN_(k)));
    const val = (k) => (k ? String(row[k]).trim() : '');
    const num = (v) => { if (v === '' || v === null || v === undefined) return 0; if (typeof v === 'number') return v; const n = Number(String(v).replace(/[^\d]/g, '')); return isNaN(n) ? 0 : n; };
    const it = { n: val(find(/nhom\s*san\s*pham/)), t: val(find(/^ten\s*san\s*pham/)), m: val(find(/ten\s*thuong\s*mai/)),
      s: val(find(/size|kieu/)), c: val(find(/chat\s*lieu/)), p: 0, sp: 0, r: 0 };
    Object.keys(row).forEach((k) => {
      const s = _zaiLocalStripVN_(k);
      if (!/gia|price/.test(s)) return;
      const v = num(row[k]);
      if (s.indexOf('saphia') !== -1) it.sp = v; else if (s.indexOf('ruby') !== -1) it.r = v; else if (!it.p) it.p = v;
    });
    return it;
  }

  function _zaiSetBldMsg_(html) {
    const el = document.getElementById('zaib-msg');
    if (el) { el.innerHTML = html || ''; el.style.display = html ? 'block' : 'none'; }
  }

  function initBuilderZai_() {
    const host = document.getElementById('zai-builder-steps');
    if (!host.dataset.ready) {
      host.dataset.ready = '1';
      host.innerHTML = `
        <div class="zai-builder-row"><label>🔎 Gõ tên sản phẩm (VD: tỳ hưu, nhẫn, charm)</label>
          <input type="text" id="zaib-q" placeholder="Gõ để lọc — bỏ trống thì chọn theo Nhóm sản phẩm" autocomplete="off" /></div>
        <div id="zaib-msg" class="zai-price-loading" style="display:none"></div>
        <div id="zaib-combo"></div>
        <div id="zaib-dyn"></div>`;
      host.querySelector('#zaib-q').addEventListener('input', (e) => {
        _zaiBld = Object.assign(_zaiBldBlank_(), { q: e.target.value });   // đổi từ khoá → chọn lại từ đầu
        renderBuilderCombosZai_();
        if (_zaiFlatMode === 'live') {
          clearTimeout(_zaiLiveTimer);
          _zaiLiveTimer = setTimeout(() => _zaiLiveSearch_(_zaiBld.q), 350);
        } else {
          clearTimeout(_zaiLiveTimer);
          _zaiLiveTimer = setTimeout(renderBuilderDynZai_, 120);
        }
      });
    }
    if (_zaiFlatItems === null && !_zaiFlatLoading) loadFlatZai_();
    if (_zaiCtkmRows === null && !_zaiCtkmLoading) loadCtkmZai_();
    if (_zaiComboRows === null && !_zaiComboLoading) loadCombosZai_();
    renderBuilderCombosZai_();
    renderBuilderDynZai_();
  }

  // ── COMBO CÓ SẴN (sheet COMBO, GAS comboList) — y hệt Pancake AI (quy tắc song song): tải combo ĐANG ÁP DỤNG, lọc theo ô gõ tên, "+ Thêm combo" → thêm cả bộ vào giỏ ──
  function loadCombosZai_() {
    if (_zaiComboLoading || _zaiComboRows !== null) return;
    _zaiComboLoading = true;
    chrome.storage.local.get(['zaiCombos'], (res) => {
      const c = res && res.zaiCombos;
      if (c && Array.isArray(c.rows) && (Date.now() - c.ts) < ZAI_COMBO_TTL_MS) {
        _zaiComboRows = c.rows; _zaiComboLoading = false; renderBuilderCombosZai_(); return;
      }
      _zaiBldCall_('GET_COMBOS').then((resp) => {
        _zaiComboLoading = false;
        // GAS cũ / chưa có sheet / lỗi mạng → coi như KHÔNG có combo (ẩn khối), không chặn luồng lên đơn.
        _zaiComboRows = (resp?.ok && Array.isArray(resp.data?.rows)) ? resp.data.rows.filter((r) => r && r.usable) : [];
        if (_zaiComboRows.length) { try { chrome.storage.local.set({ zaiCombos: { ts: Date.now(), rows: _zaiComboRows } }); } catch (e) {} }
        renderBuilderCombosZai_();
      });
    });
  }
  const _zaiComboVndOf_ = (c) => Number(c.priceVnd) || 0;
  const _zaiFmtVnd_ = (n) => (Number(n) || 0).toLocaleString('vi-VN') + 'đ';
  function _zaiComboMatches_(rows, q) {
    const words = _zaiItemFold_(q).split(' ').filter(Boolean);
    if (!words.length) return rows;
    return rows.filter((c) => {
      const h = _zaiItemFold_([c.code, c.name, c.keywords, c.itemsText].join(' '));
      return words.every((w) => h.indexOf(w) !== -1);
    });
  }
  // ── ẢNH COMBO (y hệt Pancake AI, giống viết tắt kèm ảnh): lấy byte qua GAS comboImage (chỉ ảnh thuộc combo đang áp dụng) → File → dán vào ô chat bằng sự kiện paste ──
  // NGUYÊN NHÂN GỐC: ảnh combo chỉ là link Drive, trang Zalo không tải/dán được trực tiếp; viết tắt (zalo-viettat.js) đã có cơ chế paste nên dùng lại cách đó. KHÔNG tự bấm Gửi — CS kiểm tra rồi gửi.
  const _zaiComboImgCache_ = new Map();
  function _zaiComboImgIds_(c) {
    const out = [];
    (Array.isArray(c && c.images) ? c.images : []).forEach((u) => { const m = /[?&]id=([A-Za-z0-9_-]{15,})/.exec(String(u || '')); if (m && out.indexOf(m[1]) < 0) out.push(m[1]); });
    return out.slice(0, 4);
  }
  function _zaiGetComboImageFile_(id) {
    if (_zaiComboImgCache_.has(id)) return Promise.resolve(_zaiComboImgCache_.get(id));
    return _zaiBldCall_('GET_COMBO_IMAGE', { id }).then((resp) => {
      if (!resp?.ok || !resp.data?.base64) throw new Error(resp?.error || ZAI_API_ERR);
      const bin = atob(resp.data.base64), u = new Uint8Array(bin.length);
      for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
      const mime = resp.data.mimeType || 'image/jpeg', ext = ({ 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' })[mime] || 'jpg';
      const f = new File([u], 'combo-' + id.slice(0, 6) + '.' + ext, { type: mime });
      if (_zaiComboImgCache_.size >= 30) _zaiComboImgCache_.delete(_zaiComboImgCache_.keys().next().value);
      _zaiComboImgCache_.set(id, f); return f;
    });
  }
  async function sendComboImagesZai_(combo) {
    const ids = _zaiComboImgIds_(combo);
    if (!ids.length) { _zaiCartStatus_('⚠ Combo chưa có ảnh Drive để gửi.'); return; }
    const box = findZaloComposeInput_();
    if (!box) { _zaiCartStatus_('⚠ Chưa thấy ô chat — mở cuộc chat (bấm vào ô soạn tin) rồi thử lại.'); return; }
    _zaiCartStatus_('Đang lấy ' + ids.length + ' ảnh combo…');
    const got = await Promise.all(ids.map((id) => _zaiGetComboImageFile_(id).then((f) => ({ f }), (e) => ({ err: String((e && e.message) || e) }))));
    const files = got.filter((x) => x.f).map((x) => x.f), errs = got.filter((x) => x.err).map((x) => x.err);
    if (!files.length) { _zaiCartStatus_('⚠ Không lấy được ảnh combo — ' + errs[0]); return; }
    let done = false;
    try {
      const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
      box.focus();
      box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
      done = true;
    } catch (e) {}
    _zaiCartStatus_((done ? '✅ Đã dán ' + files.length + ' ảnh combo vào ô chat' : 'Không dán tự động được') + (errs.length ? ' · lỗi ' + errs.length + ' ảnh' : '') + ' — nếu ảnh chưa hiện: bấm vào ảnh nhỏ để copy rồi Ctrl+V. Kiểm tra rồi tự bấm Gửi.');
  }
  function _copyComboImageZai_(file) {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
        c.toBlob((b) => { navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(() => _zaiCartStatus_('✅ Đã copy ảnh — Ctrl+V vào ô chat'), () => _zaiCartStatus_('⚠ Không copy được ảnh')); URL.revokeObjectURL(url); }, 'image/png');
      } catch (e) { _zaiCartStatus_('⚠ Không copy được ảnh'); }
    };
    img.onerror = () => _zaiCartStatus_('⚠ Không đọc được ảnh'); img.src = url;
  }
  function renderBuilderCombosZai_() {
    const host = document.getElementById('zaib-combo');
    if (!host) return;
    if (!Array.isArray(_zaiComboRows) || !_zaiComboRows.length) { host.innerHTML = ''; return; }
    const hits = _zaiComboMatches_(_zaiComboRows, _zaiBld.q);
    const MAX = 5;
    let html = `<div class="zai-builder-ctkm-box"><div class="zai-builder-ctkm-title">🎁 Combo có sẵn (${hits.length}/${_zaiComboRows.length} đang áp dụng${_zaiItemFold_(_zaiBld.q) ? ' — khớp "' + escAttrZai_(_zaiBld.q) + '"' : ''}):</div>`;
    if (!hits.length) html += '<div class="zai-builder-ctkm-row">Không có combo nào khớp từ khoá.</div>';
    hits.slice(0, MAX).forEach((c) => {
      const items = (c.items || []).map((it) => (Number(it.qty) > 1 ? it.qty + ' x ' : '') + it.name + [it.chatLieu, it.size].filter(Boolean).map((v) => ' · ' + v).join('')).join('; ');
      html += `<div class="zai-builder-ctkm-row"><b>${escAttrZai_(c.name)}</b> — ${escAttrZai_(_zaiFmtVnd_(_zaiComboVndOf_(c)))}${c.statusLabel ? ' · ' + escAttrZai_(c.statusLabel) : ''}<br>${escAttrZai_(items)}${c.note ? '<br><i>' + escAttrZai_(c.note) + '</i>' : ''}<br>` +
        `<input type="number" min="1" value="1" class="zaib-combo-qty" data-code="${escAttrZai_(c.code)}" style="width:52px" title="Số bộ combo" /> ` +
        `<button type="button" class="zai-price-addbtn zaib-combo-add" data-code="${escAttrZai_(c.code)}">+ Thêm combo</button>` +
        (_zaiComboImgIds_(c).length ? ` <button type="button" class="zai-price-addbtn zaib-combo-send" data-code="${escAttrZai_(c.code)}" title="Dán ảnh combo vào ô chat (giống viết tắt kèm ảnh) — CS kiểm tra rồi tự bấm Gửi">📷 Gửi ${_zaiComboImgIds_(c).length} ảnh</button>` +
          `<div class="zaib-combo-imgs">${_zaiComboImgIds_(c).map((id) => `<span class="zaib-combo-img" data-id="${escAttrZai_(id)}" title="Bấm để copy ảnh">⏳</span>`).join('')}</div>` : '') + '</div>';
    });
    if (hits.length > MAX) html += `<div class="zai-builder-ctkm-row">…còn ${hits.length - MAX} combo nữa — gõ thêm ở ô tìm để lọc.</div>`;
    html += '</div>';
    host.innerHTML = html;
    host.querySelectorAll('.zaib-combo-add').forEach((btn) => btn.addEventListener('click', () => {
      const code = btn.getAttribute('data-code');
      const combo = _zaiComboRows.find((x) => String(x.code) === code);
      if (!combo) return;
      const qEl = Array.from(host.querySelectorAll('.zaib-combo-qty')).find((el) => el.getAttribute('data-code') === code);
      addComboToCartZai_(combo, Math.max(1, Math.floor(Number(qEl && qEl.value) || 1)));
    }));
    host.querySelectorAll('.zaib-combo-send').forEach((btn) => btn.addEventListener('click', () => {
      const combo = _zaiComboRows.find((x) => String(x.code) === btn.getAttribute('data-code'));
      if (combo) sendComboImagesZai_(combo);
    }));
    host.querySelectorAll('.zaib-combo-img').forEach((sp) => {   // dải ảnh nhỏ: nạp từng ảnh, bấm để copy vào clipboard
      const id = sp.getAttribute('data-id');
      _zaiGetComboImageFile_(id).then((f) => {
        if (!sp.isConnected) return;
        const im = document.createElement('img'); im.src = URL.createObjectURL(f); im.alt = ''; im.draggable = false;
        sp.textContent = ''; sp.appendChild(im);
        sp.addEventListener('click', () => _copyComboImageZai_(f));
      }, () => { if (sp.isConnected) sp.textContent = '⚠'; });
    });
  }
  // Thêm cả combo vào giỏ: 1 dòng TIÊU ĐỀ mang GIÁ COMBO (× số bộ) + mỗi món 1 dòng giá 0đ (SL = SL món × số bộ) → tổng đơn = đúng giá combo,
  // vẫn đủ món để CS chọn chất liệu/size/màu từng món như bình thường.
  function addComboToCartZai_(combo, qty) {
    const items = Array.isArray(combo.items) ? combo.items : [];
    if (!items.length || !(_zaiComboVndOf_(combo) > 0)) { _zaiCartStatus_('⚠ Combo "' + (combo.name || '') + '" thiếu món hoặc giá — kiểm tra sheet COMBO.'); return; }
    addToCartZai_({ name: '🎁 Combo ' + combo.name + (combo.code ? ' (' + combo.code + ')' : ''), note: 'Gồm ' + items.length + ' món ở các dòng dưới (giá đã tính vào dòng này)', price: _zaiComboVndOf_(combo), qty });
    items.forEach((it) => addToCartZai_({ name: it.name, note: 'Thuộc combo ' + combo.name, price: 0, chatLieu: it.chatLieu || '', size: it.size || '', qty: Math.max(1, Number(it.qty) || 1) * qty }));
    _zaiCartStatus_('✅ Đã thêm combo "' + combo.name + '" (' + items.length + ' món) vào đơn.');
  }

  function loadFlatZai_() {
    _zaiFlatLoading = true;
    _zaiSetBldMsg_('Đang tải danh mục sản phẩm...');
    chrome.storage.local.get(['zaiPriceFlat'], (res) => {
      const c = res && res.zaiPriceFlat;
      if (c && Array.isArray(c.items) && c.items.length && (Date.now() - c.ts) < ZAI_FLAT_TTL_MS) {
        _zaiFlatItems = c.items; _zaiFlatMode = 'full'; _zaiFlatLoading = false; _zaiSetBldMsg_(''); renderBuilderDynZai_(); return;
      }
      _zaiBldCall_('GET_PRICE_FLAT').then((resp) => {
        _zaiFlatLoading = false;
        if (resp?.ok && resp.data?.items?.length) {
          _zaiFlatItems = resp.data.items; _zaiFlatMode = 'full'; _zaiSetBldMsg_('');
          try { chrome.storage.local.set({ zaiPriceFlat: { ts: Date.now(), items: _zaiFlatItems } }); } catch (e) {}
        } else if (resp?.ok) {
          _zaiFlatItems = []; _zaiFlatMode = 'full';
          _zaiSetBldMsg_('Đọc được sheet giá nhưng không nhận diện được cột "Tên sản phẩm"/"Tên thương mại" — dùng tạm tab "Gõ tìm".');
        } else if (String(resp?.error || '').indexOf('GAS_NO_FLAT') !== -1) {
          _zaiFlatMode = 'live'; _zaiFlatItems = [];
          _zaiSetBldMsg_('⚠ GAS chưa cập nhật bản mới (thiếu <b>priceCatalogFlat</b>) — đang dùng chế độ tìm trực tiếp, tối đa 50 dòng mỗi lần gõ. Deploy lại <b>gas_v13.js</b> để có đủ danh mục.');
        } else {
          _zaiFlatItems = null;   // lỗi mạng/GAS → lần mở tab sau tự thử lại
          _zaiSetBldMsg_(escAttrZai_(resp?.error || ZAI_API_ERR) + ' — chuyển tab rồi quay lại để thử lại.');
        }
        renderBuilderDynZai_();
      });
    });
  }

  function loadCtkmZai_() {
    if (_zaiCtkmLoading || _zaiCtkmRows !== null) return;
    _zaiCtkmLoading = true;
    chrome.storage.local.get(['zaiCtkm'], (res) => {
      const c = res && res.zaiCtkm;
      if (c && Array.isArray(c.rows) && (Date.now() - c.ts) < ZAI_CTKM_TTL_MS) {
        _zaiCtkmRows = c.rows; _zaiCtkmLoading = false; renderBuilderDynZai_(); return;
      }
      _zaiBldCall_('GET_CTKM').then((resp) => {
        _zaiCtkmLoading = false;
        // GAS bản cũ chưa có action ctkmCatalog, hoặc lỗi mạng → coi như KHÔNG có CTKM (ẩn
        // panel đi), không chặn/không báo lỗi giữa form đang soạn đơn — tính năng phụ trợ,
        // không được làm gián đoạn luồng chính lên đơn.
        _zaiCtkmRows = (resp?.ok && Array.isArray(resp.data?.rows)) ? resp.data.rows : [];
        if (_zaiCtkmRows.length) { try { chrome.storage.local.set({ zaiCtkm: { ts: Date.now(), rows: _zaiCtkmRows } }); } catch (e) {} }
        renderBuilderDynZai_();
      });
    });
  }

  function _zaiCtkmRowText_(row) {
    const exclKey = row.__ctkmExclusionKey || '';
    const parts = [];
    Object.keys(row || {}).forEach((k) => {
      if (k.indexOf('__ctkm') === 0 || k === exclKey) return;
      const v = row[k];
      if (v === '' || v === null || v === undefined) return;
      parts.push(k + ': ' + v);
    });
    let text = parts.join(' | ');
    if (row.__ctkmStatusLabel) text = row.__ctkmStatusLabel + ' — ' + text;
    if (row.__ctkmExclusionNote) text += ' | ⚠️ Không áp dụng: ' + row.__ctkmExclusionNote;
    return text;
  }

  function _zaiCtkmForProduct_(ten, tm) {
    if (!Array.isArray(_zaiCtkmRows) || !_zaiCtkmRows.length) return [];
    const validRows = _zaiCtkmRows.filter((row) => !row.__ctkmExpired && !row.__ctkmUpcoming);
    const nameFold = _zaiItemFold_(ten || tm || '');
    if (!nameFold) return validRows.slice(0, 5).map(_zaiCtkmRowText_);
    const nameToks = nameFold.split(' ').filter((w) => w.length >= 2);
    const hits = [];
    validRows.forEach((row) => {
      const text = _zaiItemFold_(_zaiCtkmRowText_(row));
      if (nameToks.some((w) => text.indexOf(w) !== -1)) hits.push(_zaiCtkmRowText_(row));
    });
    return hits.slice(0, 5);
  }

  function _zaiLiveSearch_(q) {
    if (_zaiItemFold_(q).length < 2) { _zaiFlatItems = []; renderBuilderDynZai_(); return; }
    _zaiBldCall_('GET_PRICE', { q }).then((resp) => {
      if (q !== _zaiBld.q) return; // đã gõ tiếp, bỏ kết quả cũ
      if (!resp?.ok) { _zaiSetBldMsg_(escAttrZai_(resp?.error || ZAI_API_ERR)); return; }
      _zaiFlatItems = (resp.data.rows || []).map(_zaiNormPriceRow_).filter((it) => it.t || it.m);
      renderBuilderDynZai_();
    });
  }

  function renderBuilderDynZai_() {
    const dyn = document.getElementById('zaib-dyn');
    if (!dyn) return;
    const items = _zaiFlatItems || [];
    if (!items.length) {
      dyn.innerHTML = (_zaiFlatMode === 'live' && _zaiItemFold_(_zaiBld.q).length >= 2) ? '<div class="zai-price-loading">Không tìm thấy sản phẩm nào khớp.</div>'
        : (_zaiFlatMode === 'live' ? '<div class="zai-price-loading">Gõ ít nhất 2 chữ để tìm.</div>' : '');
      return;
    }
    const words = _zaiItemFold_(_zaiBld.q).split(' ').filter(Boolean);
    const pool = (_zaiFlatMode === 'live' || !words.length) ? items
      : items.filter((it) => { const h = _zaiItemFold_(it.n + ' ' + it.t + ' ' + it.m); return words.every((w) => h.indexOf(w) !== -1); });
    if (!pool.length) { dyn.innerHTML = '<div class="zai-price-loading">Không tìm thấy sản phẩm nào khớp.</div>'; return; }

    const opt = (v, label, sel) => `<option value="${escAttrZai_(v)}"${sel ? ' selected' : ''}>${escAttrZai_(label)}</option>`;
    const row = (label, inner) => `<div class="zai-builder-row"><label>${label}</label>${inner}</div>`;
    // Cac danh sach dai (ten nhom, ten san pham, mau, dam nhat) doi tu <select> sang
    // <input list> + <datalist>: van bam chon binh thuong tu dropdown nhu cu, nhung them
    // duoc go chu de loc/tim nhanh ngay trong o do (khong phai keo chuot lot qua het danh
    // sach dai nhu anh CS gui). Chi ap dung cho cac muc ma value===label (khong co code an
    // nhu '__def__'/'__none__'/index) de khong pha logic cascading phia duoi — Kieu/Size,
    // Chat lieu, Chon muc gia van giu <select> thuong vi it lua chon hon va co gia tri
    // ngam khac voi nhan hien thi.
    const searchInput = (id, values, curVal, placeholder, labels) =>
      `<input type="text" id="${id}" list="${id}-dl" autocomplete="off" placeholder="${escAttrZai_(placeholder)}" value="${escAttrZai_(curVal || '')}" />` +
      `<datalist id="${id}-dl">${values.map((v) => `<option value="${escAttrZai_(v)}"${labels && labels[v] ? ` label="${escAttrZai_(labels[v])}"` : ''}></option>`).join('')}</datalist>`;
    let html = '';
    let cand = null;

    // 1) Nhóm sản phẩm
    const groups = [...new Set(pool.map((it) => it.n).filter(Boolean))].sort(_zaiVnSort_);
    if (_zaiBld.nhom && groups.indexOf(_zaiBld.nhom) === -1) _zaiBld.nhom = '';
    if (groups.length === 1 && !_zaiBld.nhom) _zaiBld.nhom = groups[0];
    if (groups.length) html += row(`Nhóm sản phẩm (${groups.length})`, searchInput('zaib-nhom', groups, _zaiBld.nhom, '— Tất cả nhóm — (gõ để tìm hoặc bấm chọn)'));
    const pool2 = _zaiBld.nhom ? pool.filter((it) => it.n === _zaiBld.nhom) : pool;

    // 2) Tên sản phẩm / tên thương mại (gộp, bỏ trùng)
    if (!words.length && _zaiFlatMode !== 'live' && !_zaiBld.nhom) {
      dyn.innerHTML = html + '<div class="zai-price-loading">Gõ tên ở ô trên hoặc chọn Nhóm sản phẩm để hiện danh sách tên.</div>';
      _bindBuilderZai_(dyn, null); return;
    }
    const nameMap = {};
    pool2.forEach((it) => _zaiItemNames_(it).forEach((nm) => { const f = _zaiItemFold_(nm); if (!nameMap[f]) nameMap[f] = nm; }));
    const names = Object.keys(nameMap).map((f) => nameMap[f]).sort(_zaiVnSort_);
    if (_zaiBld.ten && !nameMap[_zaiItemFold_(_zaiBld.ten)]) _zaiBld.ten = '';
    if (!_zaiBld.ten && names.length === 1) _zaiBld.ten = names[0];
    const nameLabels = {};   // nhãn nhỏ cạnh tên trong danh sách gợi ý (label của <option>), không đổi giá trị chọn, không vào copy đơn
    names.forEach((nm) => {
      const f = _zaiItemFold_(nm), gs = [...new Set(pool2.filter((it) => _zaiItemNames_(it).some((x) => _zaiItemFold_(x) === f)).map((it) => it.n).filter(Boolean))];
      const note = gs.slice(0, 2).map((g) => _zaiGrpNote_(g, nm)).join(' · ');
      if (note) nameLabels[nm] = note;
    });
    html += row(`Tên sản phẩm (${names.length})`, searchInput('zaib-ten', names, _zaiBld.ten, '— Chọn — (gõ để tìm hoặc bấm chọn)', nameLabels));

    if (_zaiBld.ten) {
      const tf = _zaiItemFold_(_zaiBld.ten);
      const poolT = pool2.filter((it) => _zaiItemNames_(it).some((nm) => _zaiItemFold_(nm) === tf));

      // 3) Kiểu / Size
      const sizeVal = (it) => it.s || '__def__';
      const sizes = [...new Set(poolT.map(sizeVal))].sort(_zaiVnSort_);
      if (_zaiBld.size && sizes.indexOf(_zaiBld.size) === -1) _zaiBld.size = '';
      if (!_zaiBld.size && sizes.length === 1) _zaiBld.size = sizes[0];
      html += row(`Kiểu / Size (${sizes.length})`, `<select id="zaib-size"><option value="">— Chọn —</option>${sizes.map((v) => opt(v, v === '__def__' ? '(mặc định)' : v, v === _zaiBld.size)).join('')}</select>`);

      if (_zaiBld.size) {
        const poolS = poolT.filter((it) => sizeVal(it) === _zaiBld.size);
        // 4) Chất liệu (chỉ hiện khi sheet có ghi chất liệu)
        const clVal = (it) => it.c || '__none__';
        const cls = [...new Set(poolS.map(clVal))].sort(_zaiVnSort_);
        if (_zaiBld.cl && cls.indexOf(_zaiBld.cl) === -1) _zaiBld.cl = '';
        if (!_zaiBld.cl && cls.length === 1) _zaiBld.cl = cls[0];
        if (cls.length > 1 || (cls.length === 1 && cls[0] !== '__none__')) {
          html += row(`Chất liệu (${cls.length})`, `<select id="zaib-cl"><option value="">— Chọn —</option>${cls.map((v) => opt(v, v === '__none__' ? '(không ghi)' : v, v === _zaiBld.cl)).join('')}</select>`);
        }
        if (_zaiBld.cl) {
          const cands = poolS.filter((it) => clVal(it) === _zaiBld.cl);
          // 5) Còn nhiều dòng khác giá → Sale tự tích đúng dòng
          const distinct = new Set(cands.map(_zaiPriceOfItem_));
          if (cands.length > 1 && distinct.size > 1) {
            html += row('Chọn đúng mức giá', `<select id="zaib-cand"><option value="">— Chọn —</option>${cands.map((it, i) => opt(String(i), (_zaiPriceOfItem_(it) ? _zaiPriceOfItem_(it).toLocaleString('vi-VN') + 'k' : 'chưa có giá') + ' — ' + (it.t || it.m), String(i) === String(_zaiBld.cand))).join('')}</select>`);
            cand = cands[Number(_zaiBld.cand)] || null;
          } else {
            cand = cands[0] || null;
          }
        }
      }
    }

    if (cand) {
      const autoK = _zaiPriceOfItem_(cand);
      if (!_zaiBld.priceEdited) _zaiBld.priceK = autoK ? String(autoK) : '';
      html += row('Màu (ghi chú, bỏ trống được)', searchInput('zaib-mau', ZAI_COLOR_OPTS, _zaiBld.mau, '— Bỏ trống — (gõ để tìm hoặc bấm chọn)'));
      html += row('Đậm / nhạt', searchInput('zaib-dam', ZAI_SHADE_OPTS, _zaiBld.dam, '— Bỏ trống — (gõ để tìm hoặc bấm chọn)'));
      html += `<div class="zai-builder-inline">
        <div><label>Số lượng</label><input type="number" id="zaib-qty" min="1" value="${escAttrZai_(_zaiBld.qty)}" /></div>
        <div><label>Giá (nghìn đ) — ${escAttrZai_(_zaiStoneLabel_(cand))}</label><input type="number" id="zaib-price" min="0" value="${escAttrZai_(_zaiBld.priceK)}" placeholder="tự nhập nếu chưa có giá" /></div>
      </div>`;
      html += `<div class="zai-builder-inline">
        <div><label>CTKM cho sản phẩm này</label><select id="zaib-promotype">
          ${opt('none', 'Không', _zaiBld.promoType === 'none')}${opt('amount', 'Giảm tiền (k)', _zaiBld.promoType === 'amount')}${opt('percent', 'Giảm %', _zaiBld.promoType === 'percent')}${opt('gift', 'Tặng quà', _zaiBld.promoType === 'gift')}
        </select></div>
        <div id="zaib-promoval-wrap" style="${_zaiBld.promoType === 'none' ? 'display:none' : ''}"><label>&nbsp;</label><input type="text" id="zaib-promoval" value="${escAttrZai_(_zaiBld.promoVal)}" placeholder="${_zaiBld.promoType === 'gift' ? 'Quà tặng (VD: dây đeo)' : (_zaiBld.promoType === 'percent' ? '% giảm' : 'Số tiền giảm (k)')}" /></div>
      </div>`;
      {
        // Panel tham khảo: các dòng CTKM (sheet CTKM, nằm cạnh sheet giá) có nhắc tới sản phẩm
        // đang soạn — CHỈ để CS xem/đối chiếu, KHÔNG tự điền vào ô Giảm tiền/Giảm % ở trên (cấu
        // trúc sheet CTKM tự do, không đoán chắc được số tiền/% để tự áp — tránh áp nhầm).
        // Rieng KHOI nay co the AN/HIEN qua 1 o tich nho (khac voi muc "CTKM cho sản phẩm này" ở
        // trên, muc do luon hien de Sale ap CTKM binh thuong) — mac dinh AN cho gon, tich moi hien.
        html += `<label class="zai-ctkm-info-toggle"><input type="checkbox" id="zaib-ctkm-info-toggle" ${_zaiShowCtkmInfo ? 'checked' : ''} /> 🎁 Hiện thông tin CTKM tham khảo cho sản phẩm này</label>`;
        if (_zaiShowCtkmInfo) {
          const ctkmMatches = _zaiCtkmForProduct_(cand.t, cand.m);
          if (ctkmMatches.length) {
            html += `<div class="zai-builder-ctkm-box">
              <div class="zai-builder-ctkm-title">🎉 CTKM đang có, liên quan sản phẩm này (tham khảo — không tự áp vào giá):</div>
              ${ctkmMatches.map((t) => `<div class="zai-builder-ctkm-row">${escAttrZai_(t)}</div>`).join('')}
            </div>`;
          } else if (Array.isArray(_zaiCtkmRows) && _zaiCtkmRows.length) {
            html += `<div class="zai-builder-ctkm-box zai-builder-ctkm-empty">🎉 Sheet CTKM hiện không có chương trình nào nhắc tới sản phẩm này.</div>`;
          }
        }
      }
      html += `<div class="zai-builder-summary"><div id="zaib-line-total"></div><button id="zaib-add-btn" class="zai-price-addbtn">+ Thêm vào đơn</button></div>`;
    }
    dyn.innerHTML = html;
    _bindBuilderZai_(dyn, cand);
    if (cand) _zaiRefreshBldTotal_();
  }

  function _zaiRefreshBldTotal_() {
    const el = document.getElementById('zaib-line-total');
    if (!el) return;
    const qty = Math.max(1, Number(_zaiBld.qty) || 1);
    const base = qty * (Number(_zaiBld.priceK) || 0) * 1000;
    const total = _zaiApplyPromo_(base, _zaiBld.promoType, _zaiBld.promoVal);
    el.innerHTML = `Thành tiền: <b>${total.toLocaleString('vi-VN')}đ</b>` +
      (total !== base ? ` <span class="zai-builder-was">(trước CTKM ${base.toLocaleString('vi-VN')}đ)</span>` : '') +
      (_zaiBld.promoType === 'gift' && _zaiBld.promoVal ? ` · 🎁 ${escAttrZai_(_zaiBld.promoVal)}` : '');
  }

  function _bindBuilderZai_(dyn, cand) {
    const on = (id, fn) => { const el = dyn.querySelector('#' + id); if (el) el.addEventListener('change', fn); };
    on('zaib-nhom', (e) => { _zaiBld.nhom = e.target.value; _zaiBld.ten = ''; _zaiBld.size = ''; _zaiBld.cl = ''; _zaiBld.cand = ''; _zaiBld.priceEdited = false; renderBuilderDynZai_(); });
    on('zaib-ten', (e) => { _zaiBld.ten = e.target.value; _zaiBld.size = ''; _zaiBld.cl = ''; _zaiBld.cand = ''; _zaiBld.priceEdited = false; renderBuilderDynZai_(); });
    on('zaib-size', (e) => { _zaiBld.size = e.target.value; _zaiBld.cl = ''; _zaiBld.cand = ''; _zaiBld.priceEdited = false; renderBuilderDynZai_(); });
    on('zaib-cl', (e) => { _zaiBld.cl = e.target.value; _zaiBld.cand = ''; _zaiBld.priceEdited = false; renderBuilderDynZai_(); });
    on('zaib-cand', (e) => { _zaiBld.cand = e.target.value; _zaiBld.priceEdited = false; renderBuilderDynZai_(); });
    on('zaib-mau', (e) => { _zaiBld.mau = e.target.value; });
    on('zaib-dam', (e) => { _zaiBld.dam = e.target.value; });
    on('zaib-promotype', (e) => { _zaiBld.promoType = e.target.value; _zaiBld.promoVal = ''; renderBuilderDynZai_(); });
    on('zaib-ctkm-info-toggle', (e) => { _zaiShowCtkmInfo = e.target.checked; renderBuilderDynZai_(); });
    const typing = (id, fn) => { const el = dyn.querySelector('#' + id); if (el) el.addEventListener('input', (e) => { fn(e.target.value); _zaiRefreshBldTotal_(); }); };
    typing('zaib-qty', (v) => { _zaiBld.qty = v; });
    typing('zaib-price', (v) => { _zaiBld.priceK = v; _zaiBld.priceEdited = v !== ''; }); // xoá trống → quay lại giá tự động
    typing('zaib-promoval', (v) => { _zaiBld.promoVal = v; });
    const addBtn = dyn.querySelector('#zaib-add-btn');
    if (addBtn && cand) addBtn.addEventListener('click', () => {
      const qty = Math.max(1, Number(_zaiBld.qty) || 1);
      const type = _zaiBld.promoType;
      addToCartZai_({
        name: _zaiBld.ten,
        note: '',
        price: (Number(_zaiBld.priceK) || 0) * 1000,
        chatLieu: cand.c || '',
        mauSac: [_zaiBld.mau, _zaiBld.dam].filter(Boolean).join(' '),
        nhom: cand.n || _zaiBld.nhom || '',
        size: cand.s || '',
        qty,
        promoType: type,
        promoValue: type === 'gift' ? String(_zaiBld.promoVal || '').trim() : (type === 'none' ? '' : (Number(_zaiBld.promoVal) || 0))
      });
      _zaiCartStatus_('✅ Đã thêm "' + _zaiBld.ten + '" vào đơn — chọn tiếp sản phẩm tiếp theo.');
      _zaiBld = _zaiBldBlank_();
      const q = document.getElementById('zaib-q'); if (q) q.value = '';
      if (_zaiFlatMode === 'live') _zaiFlatItems = [];
      renderBuilderCombosZai_();   // ô gõ vừa xoá trắng → danh sách combo về đủ
      renderBuilderDynZai_();
    });
  }

  // ── TIM ANH SAN PHAM (anh trong thu muc Drive, link o cot "Link anh" cua DANH_MUC) — y het muc "Tim anh san pham" cua Pancake AI (quy tac song song) ──
  // Chon nhom/ten/size/chat lieu/mau -> hien toi da 6 anh ket qua (kem link mo tren Drive).
  // GAS: productImageFlat (danh muc phang), driveImageFromLink (doc anh theo link; file chua chia se -> chi hien link mo). Ma ham ben duoi DAN XUAT CO HOC tu Pancake
  // (gom ca bo tro giup dung chung voi "Soan don": tach chat lieu 2 cap...). Cac ham bo tro dung tien to _zai...
  function _zaiImgStatus_(text) { const el = document.getElementById('zai-img-status'); if (el) el.textContent = text; }
  // Tuong duong handleGetProductImageFlat / handleGetDriveImage o pancake-background.js: GET GAS, loi -> {ok:false,error}
  async function _zaiImgCall_(type, p) {
    try {
      if (!GAS_URL) throw new Error('Chưa cài đặt URL GAS. Nhấn ⚙.');
      const sep = GAS_URL.includes('?') ? '&' : '?';
      let url;
      if (type === 'GET_DRIVE_IMAGE') { const link = p?.link || ''; if (!link) throw new Error('Thiếu link ảnh.'); url = GAS_URL + sep + 'action=driveImageFromLink&link=' + encodeURIComponent(link); }
      else url = GAS_URL + sep + 'action=productImageFlat';
      const res = await fetch(url, { redirect: 'follow' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || (type === 'GET_DRIVE_IMAGE' ? 'Không đọc được ảnh.' : 'Không tải được danh sách sản phẩm.'));
      return { ok: true, data: type === 'GET_DRIVE_IMAGE' ? data : { items: data.items || [] } };
    } catch (e) { return _zaiApiErr_(type, e && e.message || e); }
  }
    function _zaiLocalStripVN_(s) {
    if (!s) return '';
    s = String(s).normalize('NFC').toLowerCase();
    s = s.replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a').replace(/[èéẹẻẽêềếệểễ]/g, 'e')
      .replace(/[ìíịỉĩ]/g, 'i').replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
      .replace(/[ùúụủũưừứựửữ]/g, 'u').replace(/[ỳýỵỷỹ]/g, 'y').replace(/đ/g, 'd');
    return s;
  }

  const _zaiItemFold_ = (s) => _zaiLocalStripVN_(String(s || '').normalize('NFC')).replace(/\s+/g, ' ').trim();

  const _zaiVnSort_ = (a, b) => String(a).localeCompare(String(b), 'vi', { numeric: true });

  const _zaiItemNames_ = (it) => {
    const out = [];
    if (it.t) out.push(it.t);
    if (it.m && _zaiItemFold_(it.m) !== _zaiItemFold_(it.t)) out.push(it.m);
    return out;
  };

  function _zaiParseNumberedList_(str) {
    str = String(str || '').trim();
    if (!str) return null;
    const re = /(\d+)\.\s*/g;
    const marks = [];
    let m;
    while ((m = re.exec(str))) marks.push({ idx: m.index, num: Number(m[1]), end: re.lastIndex });
    if (marks.length < 2) return null;
    for (let i = 0; i < marks.length; i++) { if (marks[i].num !== i + 1) return null; }
    const out = [];
    for (let i = 0; i < marks.length; i++) {
      const start = marks[i].end;
      const stop = i + 1 < marks.length ? marks[i + 1].idx : str.length;
      const piece = str.slice(start, stop).trim();
      if (piece) out.push(piece);
    }
    return out.length >= 2 ? out : null;
  }

  function _zaiSplitTopLevel_(str, sepChar) {
    const out = []; let depth = 0, cur = '';
    for (const ch of String(str)) {
      if (ch === '(' || ch === '[') depth++;
      else if ((ch === ')' || ch === ']') && depth > 0) depth--;
      if (ch === sepChar && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out;
  }

  function _zaiParseMaterialTree_(str) {
    str = String(str || '').trim();
    if (!str) return [];
    const clean = (x) => String(x).replace(/\s+/g, ' ').trim();
    // Bước 1: các nhóm lớn (mỗi nhóm = 1 cha)
    let groups = _zaiParseNumberedList_(str);
    if (!groups) {
      groups = [];
      str.split(/\r?\n|;|\|/).forEach((line) => {
        const parts = line.split(/\s+[-\u2013\u2014]\s+/);
        if (parts.length >= 2) parts.forEach((x) => groups.push(x.replace(/^\s*\d{1,2}\s*(?=\p{L}{2,})/u, ''))); // bỏ SỐ LƯỢNG đứng đầu
        else groups.push(line);
      });
    }
    // Bước 2: mỗi nhóm → cha (+ con nếu có ":")
    const tree = []; const byKey = {};
    const addNode = (parent, kids) => {
      parent = clean(parent); if (!parent) return;
      const k = parent.toLowerCase();
      let node = byKey[k];
      if (!node) { node = { parent: parent, children: [] }; byKey[k] = node; tree.push(node); }
      (kids || []).forEach((c) => { c = clean(c); if (c && node.children.indexOf(c) === -1) node.children.push(c); });
    };
    groups.forEach((g) => {
      g = clean(g).replace(/^\d{1,2}\.\s+/, ''); // ô chỉ có 1 mục đánh số lẻ loi "1. Citrin: ..." → bỏ số thứ tự
      if (!g) return;
      const colon = _zaiSplitTopLevel_(g, ':');
      if (colon.length >= 2 && clean(colon[0]) && clean(colon[0]).indexOf(',') === -1) {
        addNode(colon[0], _zaiSplitTopLevel_(colon.slice(1).join(':'), ','));
      } else {
        _zaiSplitTopLevel_(g, ',').forEach((part) => addNode(part, []));
      }
    });
    return tree;
  }

  let _zaiImgFlatItems = null;   // null = chưa tải; [] = tải rồi nhưng rỗng
  let _zaiImgFlatLoading = false;
  let _zaiImgLiveTimer = null;
  const _zaiImgBldBlank_ = () => ({ q: '', nhom: '', ten: '', size: '', cl: '', cl2: '', mau: '' });
  let _zaiImgBld = _zaiImgBldBlank_();
  // TÍCH CHỌN + CHÈN ẢNH (2026-12-10, Duyên: "tìm xong có nốt tích và chèn") — y hệt Pancake AI (quy tắc song song): ô tích từng ảnh, Chọn tất cả, "📤 Chèn ảnh đã chọn" dán vào ô chat.
  const _zaiImgSel = new Set();    // link ảnh Drive đang tích (giữ khi đổi bộ lọc)
  const _zaiImgFiles = new Map();  // link → File đã tải (chèn không tải lại)
  let _zaiImgShown = [];           // link các ảnh đang hiện, theo thứ tự trên màn hình

  function initImgSearchZai_() {
    const host = document.getElementById('zai-img-body');
    if (!host.dataset.ready) {
      host.dataset.ready = '1';
      host.querySelector('#zai-img-q').addEventListener('input', (e) => {
        _zaiImgBld = Object.assign(_zaiImgBldBlank_(), { q: e.target.value }); // đổi từ khoá → chọn lại từ đầu
        clearTimeout(_zaiImgLiveTimer);
        _zaiImgLiveTimer = setTimeout(renderImgDynZai_, 120);
      });
    }
    if (_zaiImgFlatItems === null && !_zaiImgFlatLoading) loadImgFlatZai_();
    renderImgDynZai_();
  }

  function loadImgFlatZai_() {
    _zaiImgFlatLoading = true;
    const dyn = document.getElementById('zai-img-dyn');
    if (dyn) dyn.innerHTML = '<div class="zai-ctkm-loading">Đang tải danh mục sản phẩm...</div>';
    _zaiImgCall_('GET_PRODUCT_IMAGE_FLAT').then((resp) => {
      _zaiImgFlatLoading = false;
      if (resp?.ok) {
        _zaiImgFlatItems = resp.data.items || [];
      } else {
        _zaiImgFlatItems = [];
        if (dyn) dyn.innerHTML = `<div class="zai-ctkm-loading">${escAttrZai_(resp?.error || ZAI_API_ERR)}</div>`;
        return;
      }
      renderImgDynZai_();
    });
  }

  function _bindImgBuilderZai_(dyn) {
    const on = (id, fn) => { const el = dyn.querySelector('#' + id); if (el) el.addEventListener('change', fn); };
    on('zaiimg-nhom', (e) => { _zaiImgBld.nhom = e.target.value; _zaiImgBld.ten = ''; _zaiImgBld.size = ''; _zaiImgBld.cl = ''; _zaiImgBld.cl2 = ''; _zaiImgBld.mau = ''; renderImgDynZai_(); });
    on('zaiimg-ten', (e) => { _zaiImgBld.ten = e.target.value; _zaiImgBld.size = ''; _zaiImgBld.cl = ''; _zaiImgBld.cl2 = ''; _zaiImgBld.mau = ''; renderImgDynZai_(); });
    on('zaiimg-size', (e) => { _zaiImgBld.size = e.target.value; _zaiImgBld.cl = ''; _zaiImgBld.cl2 = ''; _zaiImgBld.mau = ''; renderImgDynZai_(); });
    on('zaiimg-cl', (e) => { _zaiImgBld.cl = e.target.value; _zaiImgBld.cl2 = ''; _zaiImgBld.mau = ''; renderImgDynZai_(); });
    on('zaiimg-cl2', (e) => { _zaiImgBld.cl2 = e.target.value; _zaiImgBld.mau = ''; renderImgDynZai_(); });
    on('zaiimg-mau', (e) => { _zaiImgBld.mau = e.target.value; renderImgDynZai_(); });
    dyn.querySelectorAll('.zaiimg-tick').forEach((cb) => cb.addEventListener('change', () => {
      const l = _zaiImgShown[Number(cb.dataset.i)]; if (!l) return;
      if (cb.checked) _zaiImgSel.add(l); else _zaiImgSel.delete(l);
      _zaiImgUpdateBar_();
    }));
    const all = dyn.querySelector('#zaiimg-all'), ins = dyn.querySelector('#zaiimg-ins');
    if (all) all.addEventListener('click', () => {
      const links = _zaiImgShown.filter(Boolean), every = links.length && links.every((l) => _zaiImgSel.has(l));
      links.forEach((l) => { if (every) _zaiImgSel.delete(l); else _zaiImgSel.add(l); });
      dyn.querySelectorAll('.zaiimg-tick').forEach((cb) => { cb.checked = _zaiImgSel.has(_zaiImgShown[Number(cb.dataset.i)]); });
      _zaiImgUpdateBar_();
    });
    if (ins) ins.addEventListener('click', () => { _zaiInsertPickedImgs_(); });
    _zaiImgUpdateBar_();
  }

  function _loadImgSlotZai_(i, link) {
    _zaiImgCall_('GET_DRIVE_IMAGE', { link }).then((resp) => {
      const slot = document.getElementById(`zaiimg-slot-${i}`);
      if (!slot) return;
      if (!resp?.ok) { slot.innerHTML = `<div class="zai-ctkm-loading">${escAttrZai_(resp?.error || ZAI_API_ERR)}</div>`; return; }
      const data = resp.data;
      if (data.image && data.image.base64) {
        try { _zaiImgFiles.set(link, _zaiB64ToImgFile_(data.image.base64, data.image.mimeType, 'sp-' + (i + 1))); } catch (e) {}
        slot.innerHTML = `<img src="data:${data.image.mimeType};base64,${data.image.base64}" style="max-width:100%;border-radius:8px;border:1px solid #e5e7eb" />` +
          `<div style="margin-top:4px"><a href="${escAttrZai_(data.imageLink)}" target="_blank" class="zai-btn zai-btn-secondary zai-btn-sm" style="display:inline-block;text-decoration:none;font-size:11px">🔗 Mở trên Drive</a></div>`;
      } else if (data.imageLink) {
        slot.innerHTML = `<div class="zai-ctkm-loading">Không hiển thị được ảnh trực tiếp (file chưa chia sẻ hoặc quá lớn):</div>` +
          `<a href="${escAttrZai_(data.imageLink)}" target="_blank" class="zai-btn zai-btn-secondary zai-btn-sm" style="display:inline-block;text-decoration:none;font-size:11px">🔗 Mở ảnh</a>`;
      } else {
        slot.innerHTML = '<div class="zai-ctkm-loading">Chưa có link ảnh.</div>';
      }
    });
  }

  // Khối "📚 Thư viện sản phẩm" (ai-thuvien.js) — y hệt Pancake AI; Zalo gọi thẳng GAS. Vẽ SAU khi renderImgDynZai_ chốt xong lựa chọn.
  async function _zaiPlibGet_(query) {
    try {
      if (!GAS_URL) throw new Error('Chưa cài đặt URL GAS. Nhấn ⚙.');
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const res = await fetch(GAS_URL + sep + query, { redirect: 'follow' });
      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Không đọc được Thư viện sản phẩm.');
      return data;
    } catch (e) { throw new Error(_zaiApiErr_('PLIB', e && e.message || e).error); }
  }
  const _zaiPlibApi_ = {
    product: (q) => _zaiPlibGet_('action=plibProduct&q=' + encodeURIComponent(q || '')),
    image: (id, w) => _zaiPlibGet_('action=plibImage&id=' + encodeURIComponent(id || '') + '&w=' + encodeURIComponent(w || '')),
    insert: (files) => _zaiPasteFiles_(files),   // chèn ảnh đã tích vào ô chat (ai-thuvien.js)
  };
  function syncImgLibZai_() {
    AiPlib.show(document.getElementById('zai-img-lib'), AiPlib.pairs(_zaiImgFlatItems || [], _zaiImgBld.ten), _zaiPlibApi_);
  }

  function renderImgDynZai_() {
    if (typeof AiPlib !== 'undefined') Promise.resolve().then(syncImgLibZai_);
    const dyn = document.getElementById('zai-img-dyn');
    if (!dyn || _zaiImgFlatLoading) return; // dang co thong bao loading roi, khong ghi de
    const items = _zaiImgFlatItems || [];
    if (!items.length) { dyn.innerHTML = _zaiImgFlatItems === null ? '' : '<div class="zai-ctkm-loading">Không tải được danh mục sản phẩm (kiểm tra lại cột Link ảnh trong DANH_MUC).</div>'; return; }

    const words = _zaiItemFold_(_zaiImgBld.q).split(' ').filter(Boolean);
    const pool0 = words.length ? items.filter((it) => { const h = _zaiItemFold_(it.n + ' ' + it.t + ' ' + it.m); return words.every((w) => h.indexOf(w) !== -1); }) : items;
    if (!pool0.length) { dyn.innerHTML = '<div class="zai-ctkm-loading">Không tìm thấy sản phẩm nào khớp.</div>'; return; }

    const opt = (v, label, sel) => `<option value="${escAttrZai_(v)}"${sel ? ' selected' : ''}>${escAttrZai_(label)}</option>`;
    const row = (label, inner) => `<div class="zai-builder-row"><label>${label}</label>${inner}</div>`;
    const searchInput = (id, values, curVal, placeholder) =>
      `<input type="text" id="${id}" list="${id}-dl" autocomplete="off" placeholder="${escAttrZai_(placeholder)}" value="${escAttrZai_(curVal || '')}" />` +
      `<datalist id="${id}-dl">${values.map((v) => `<option value="${escAttrZai_(v)}"></option>`).join('')}</datalist>`;
    let html = '';

    // 1) Nhóm sản phẩm (bỏ trống được)
    const groups = [...new Set(pool0.map((it) => it.n).filter(Boolean))].sort(_zaiVnSort_);
    if (_zaiImgBld.nhom && groups.indexOf(_zaiImgBld.nhom) === -1) _zaiImgBld.nhom = '';
    if (groups.length === 1 && !_zaiImgBld.nhom) _zaiImgBld.nhom = groups[0];
    if (groups.length) html += row(`Nhóm sản phẩm (${groups.length})`, searchInput('zaiimg-nhom', groups, _zaiImgBld.nhom, '— Tất cả nhóm — (gõ để tìm hoặc bấm chọn)'));
    const pool1 = _zaiImgBld.nhom ? pool0.filter((it) => it.n === _zaiImgBld.nhom) : pool0;

    // 2) Tên sản phẩm / tên thương mại (bỏ trống được)
    if (!words.length && !_zaiImgBld.nhom) {
      dyn.innerHTML = html + '<div class="zai-ctkm-loading">Gõ tên ở ô trên hoặc chọn Nhóm sản phẩm để hiện danh sách tên.</div>';
      _bindImgBuilderZai_(dyn); return;
    }
    const nameMap = {};
    pool1.forEach((it) => _zaiItemNames_(it).forEach((nm) => { const f = _zaiItemFold_(nm); if (!nameMap[f]) nameMap[f] = nm; }));
    const names = Object.keys(nameMap).map((f) => nameMap[f]).sort(_zaiVnSort_);
    if (_zaiImgBld.ten && !nameMap[_zaiItemFold_(_zaiImgBld.ten)]) _zaiImgBld.ten = '';
    if (!_zaiImgBld.ten && names.length === 1) _zaiImgBld.ten = names[0];
    html += row(`Tên sản phẩm (${names.length})`, searchInput('zaiimg-ten', names, _zaiImgBld.ten, '— Tất cả — (gõ để tìm hoặc bấm chọn)'));

    let candidates = pool1;
    if (_zaiImgBld.ten) {
      const tf = _zaiItemFold_(_zaiImgBld.ten);
      const poolT = pool1.filter((it) => _zaiItemNames_(it).some((nm) => _zaiItemFold_(nm) === tf));

      // 3) Kiểu / Size (bỏ trống được)
      const sizeVal = (it) => it.s || '__def__';
      const sizes = [...new Set(poolT.map(sizeVal))].sort(_zaiVnSort_);
      if (_zaiImgBld.size && sizes.indexOf(_zaiImgBld.size) === -1) _zaiImgBld.size = '';
      if (!_zaiImgBld.size && sizes.length === 1) _zaiImgBld.size = sizes[0];
      if (sizes.length > 1 || (sizes.length === 1 && sizes[0] !== '__def__')) {
        html += row(`Kiểu / Size (${sizes.length})`, `<select id="zaiimg-size"><option value="">— Tất cả — (bỏ trống nếu không chắc)</option>${sizes.map((v) => opt(v, v === '__def__' ? '(mặc định)' : v, v === _zaiImgBld.size)).join('')}</select>`);
      }
      const poolS = _zaiImgBld.size ? poolT.filter((it) => sizeVal(it) === _zaiImgBld.size) : poolT;

      // 4) Chất liệu (bỏ trống được) — 2 CẤP theo xác nhận Duyên 2026-10-05: 1 ô DANH_MUC nhét nhiều chất liệu
      // ("1. Aqua xanh biển 2. Citrin: vàng mỡ gà 3. Thạch anh: dâu xanh, dâu hồng 4. Ngọc: Cẩm thạch Type B, lam thủy,
      // ngọc bích"); chữ đứng TRƯỚC dấu ":" là chất liệu CHA, phần SAU ":" là các mục CON của nó. Dropdown 4 chọn
      // CHA; chọn xong nếu cha có mục con thì hiện thêm dropdown 4b chọn CON (xem _zaiParseMaterialTree_).
      const clTree = (it) => { const t = _zaiParseMaterialTree_(it.c); return t.length ? t : [{ parent: '__none__', children: [] }]; };
      const cls = [...new Set(poolS.reduce((acc, it) => acc.concat(clTree(it).map((n) => n.parent)), []))].sort(_zaiVnSort_);
      if (_zaiImgBld.cl && cls.indexOf(_zaiImgBld.cl) === -1) { _zaiImgBld.cl = ''; _zaiImgBld.cl2 = ''; }
      if (!_zaiImgBld.cl && cls.length === 1) _zaiImgBld.cl = cls[0];
      if (cls.length > 1 || (cls.length === 1 && cls[0] !== '__none__')) {
        html += row(`Chất liệu (${cls.length})`, `<select id="zaiimg-cl"><option value="">— Tất cả — (bỏ trống nếu không chắc)</option>${cls.map((v) => opt(v, v === '__none__' ? '(không ghi)' : v, v === _zaiImgBld.cl)).join('')}</select>`);
      }
      const hasParent = (it) => clTree(it).some((n) => n.parent === _zaiImgBld.cl);
      let poolCl = _zaiImgBld.cl ? poolS.filter(hasParent) : poolS;
      // 4b) Mục CON của chất liệu cha đang chọn (chỉ hiện khi có)
      if (_zaiImgBld.cl) {
        const kids = [...new Set(poolCl.reduce((acc, it) => acc.concat(clTree(it).filter((n) => n.parent === _zaiImgBld.cl).reduce((a2, n) => a2.concat(n.children), [])), []))].sort(_zaiVnSort_);
        if (_zaiImgBld.cl2 && kids.indexOf(_zaiImgBld.cl2) === -1) _zaiImgBld.cl2 = '';
        if (!_zaiImgBld.cl2 && kids.length === 1) _zaiImgBld.cl2 = kids[0];
        if (kids.length) {
          html += row(`${escAttrZai_(_zaiImgBld.cl === '__none__' ? 'Chi tiết' : _zaiImgBld.cl)} — chi tiết (${kids.length})`, `<select id="zaiimg-cl2"><option value="">— Tất cả — (bỏ trống nếu không chắc)</option>${kids.map((v) => opt(v, v, v === _zaiImgBld.cl2)).join('')}</select>`);
        }
        if (_zaiImgBld.cl2) poolCl = poolCl.filter((it) => clTree(it).some((n) => n.parent === _zaiImgBld.cl && n.children.indexOf(_zaiImgBld.cl2) !== -1));
      }

      // 5) Màu sắc (CHỈ hiện nếu DANH_MUC có cột "Màu sắc" — không phải hệ thống tự nhận diện
      // màu từ ảnh, chỉ đọc đúng dữ liệu chữ trong sheet, xem _productImgCols_ bên gas_v13.js)
      const mauVal = (it) => it.mau || '__none__';
      const maus = [...new Set(poolCl.map(mauVal))].filter(Boolean).sort(_zaiVnSort_);
      if (_zaiImgBld.mau && maus.indexOf(_zaiImgBld.mau) === -1) _zaiImgBld.mau = '';
      if (!_zaiImgBld.mau && maus.length === 1) _zaiImgBld.mau = maus[0];
      if (maus.length > 1 || (maus.length === 1 && maus[0] !== '__none__')) {
        html += row(`Màu sắc (${maus.length})`, `<select id="zaiimg-mau"><option value="">— Tất cả — (bỏ trống nếu không chắc)</option>${maus.map((v) => opt(v, v === '__none__' ? '(không ghi)' : v, v === _zaiImgBld.mau)).join('')}</select>`);
      }
      candidates = _zaiImgBld.mau ? poolCl.filter((it) => mauVal(it) === _zaiImgBld.mau) : poolCl;
    } else {
      candidates = null; // chua chon ten -> chua hien anh gi, tranh liet ke qua nhieu
    }

    if (candidates && candidates.length) {
      // Loai trung link anh (nhieu dong co the cung 1 anh) de khong hien trung lap.
      const seen = new Set();
      const uniq = candidates.filter((it) => { const key = it.img || ''; if (key && seen.has(key)) return false; if (key) seen.add(key); return true; });
      const toShow = uniq.slice(0, 6);
      // 6 ảnh này LÀ KẾT QUẢ CUỐI sau khi đã áp hết các bộ lọc đang chọn ở trên (kể cả khi 1 vài
      // mục cố ý để trống) — không phải bước trung gian còn lọc tiếp ngầm phía sau.
      html += `<div id="zaiimg-results">` + toShow.map((it, i) => {
        const label = [it.t || it.m, it.s, (_zaiImgBld.cl && _zaiImgBld.cl !== '__none__') ? (_zaiImgBld.cl + (_zaiImgBld.cl2 ? ': ' + _zaiImgBld.cl2 : '')) : _zaiParseMaterialTree_(it.c).map((n) => n.parent).join(' / '), it.mau].filter(Boolean).join(' · ');
        return `<div class="zai-ctkm-item">
          <div class="zai-ctkm-title">${escAttrZai_(label)}</div>
          ${it.img ? `<label class="zai-img-tick"><input type="checkbox" class="zaiimg-tick" data-i="${i}"${_zaiImgSel.has(it.img) ? ' checked' : ''} /> Chọn ảnh này</label>` : ''}
          <div id="zaiimg-slot-${i}">${it.img ? '<div class="zai-ctkm-loading">Đang tải ảnh...</div>' : '<div class="zai-ctkm-loading">Sản phẩm này chưa có link ảnh.</div>'}</div>
        </div>`;
      }).join('') + '</div>';
      _zaiImgShown = toShow.map((it) => it.img || '');
      if (_zaiImgShown.some(Boolean)) html += '<div class="zai-img-bar"><button type="button" class="zai-btn zai-btn-secondary zai-btn-sm" id="zaiimg-all"></button><button type="button" class="zai-btn zai-btn-sm" id="zaiimg-ins"></button></div>';
      if (uniq.length > toShow.length) html += `<div class="zai-ctkm-loading">Còn ${uniq.length - toShow.length} biến thể khác chưa hiện — chọn thêm Kiểu/Size/Chất liệu/Màu sắc ở trên để thu hẹp xuống dưới 6.</div>`;
      dyn.innerHTML = html;
      _bindImgBuilderZai_(dyn);
      toShow.forEach((it, i) => { if (it.img) _loadImgSlotZai_(i, it.img); });
      return;
    }

    _zaiImgShown = [];
    dyn.innerHTML = html;
    _bindImgBuilderZai_(dyn);
  }

  function _zaiB64ToImgFile_(b64, mime, name) {
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    mime = mime || 'image/jpeg';
    return new File([u], name + '.' + (({ 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' })[mime] || 'jpg'), { type: mime });
  }
  function _zaiPasteFiles_(files) {
    const box = findZaloComposeInput_();
    if (!box || !files || !files.length) return false;
    try {
      const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
      box.focus();
      box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
      return true;
    } catch (e) { return false; }
  }
  function _zaiImgTickCount_() { return _zaiImgShown.filter((l) => l && _zaiImgSel.has(l)).length; }
  function _zaiImgUpdateBar_() {
    const n = _zaiImgTickCount_(), tot = _zaiImgShown.filter(Boolean).length;
    const ins = document.getElementById('zaiimg-ins'), all = document.getElementById('zaiimg-all');
    if (ins) { ins.textContent = '📤 Chèn ảnh đã chọn (' + n + ')'; ins.disabled = !n; }
    if (all) all.textContent = (n && n === tot) ? '☐ Bỏ chọn tất cả' : '☑ Chọn tất cả (' + tot + ')';
  }
  function _zaiGetPickedImgFile_(link, idx) {
    if (_zaiImgFiles.has(link)) return Promise.resolve(_zaiImgFiles.get(link));
    return _zaiImgCall_('GET_DRIVE_IMAGE', { link }).then((resp) => {
      const im = resp?.ok && resp.data && resp.data.image;
      if (!im || !im.base64) throw new Error(resp?.error || 'không tải được ảnh (file chưa chia sẻ hoặc quá lớn)');
      const f = _zaiB64ToImgFile_(im.base64, im.mimeType, 'sp-' + (idx + 1)); _zaiImgFiles.set(link, f); return f;
    });
  }
  async function _zaiInsertPickedImgs_() {
    const picks = _zaiImgShown.map((l, i) => ({ l, i })).filter((x) => x.l && _zaiImgSel.has(x.l));
    if (!picks.length) { _zaiImgStatus_('⚠ Chưa tích ảnh nào.'); return; }
    if (!findZaloComposeInput_()) { _zaiImgStatus_('⚠ Chưa thấy ô chat — mở cuộc chat (bấm vào ô soạn tin) rồi thử lại.'); return; }
    _zaiImgStatus_('Đang lấy ' + picks.length + ' ảnh…');
    const got = await Promise.all(picks.map((x) => _zaiGetPickedImgFile_(x.l, x.i).then((f) => ({ f }), (e) => ({ err: String((e && e.message) || e) }))));
    const files = got.filter((x) => x.f).map((x) => x.f), errs = got.filter((x) => x.err).map((x) => x.err);
    if (!files.length) { _zaiImgStatus_('⚠ Không lấy được ảnh — ' + errs[0]); return; }
    const done = _zaiPasteFiles_(files);
    _zaiImgStatus_((done ? '✅ Đã chèn ' + files.length + ' ảnh vào ô chat' : 'Không dán tự động được') + (errs.length ? ' · lỗi ' + errs.length + ' ảnh (' + errs[0] + ')' : '') + ' — kiểm tra rồi tự bấm Gửi.');
  }

  // ── MAU TIN NHAN TU VAN (thu vien mau do quan ly duyet tren CRM) — y het muc "Mau tin nhan tu van" cua Pancake AI (quy tac song song) ──
  // Xem/tim/Copy/dan vao o chat (khong tu gui) + de xuat / sua / xoa mau CUA MINH (cho quan ly duyet). GAS: messageTemplates (GET, kem by=<CS> de thay mau
  // cua minh dang cho duyet/bi tu choi), saveMessageTemplate / deleteMessageTemplate (POST, server kiem tra quyen). Ma ham ben duoi dan xuat co hoc tu Pancake.
  let _zaiMsgTemplates = [], _zaiMsgTplGroups = [], _zaiTplLoadedOnce = false;
  const escAttrZai_ = (s) => escHtml(s).replace(/"/g, '&quot;').replace(/'/g, '&#39;');   // escHtml cua Zalo KHONG escape dau nhay -> dung rieng cho gia tri thuoc tinh
  function _zaiTplStatus_(text) { const el = document.getElementById('zai-tpl-status'); if (el) el.textContent = text; }
  // fillZaloInput_ phan hoi qua "nut": o day phan hoi di vao dong trang thai thay vi doi chu tren nut
  const _zaiTplFlashProxy_ = { getAttribute: () => null, setAttribute() {}, get textContent() { return ''; }, set textContent(v) { _zaiTplStatus_(v); } };
  // Tuong duong 2 handler SAVE/DELETE_MESSAGE_TEMPLATE o pancake-background.js: POST text/plain len GAS, loi -> {ok:false,error}
  // Token phien ADMIN (neu admin da dang nhap o trang Cai dat extension -> chrome.storage.local 'ome_admin_auth'). Giong pancake-background.js _apprTokenField_:
  // KHONG tin "ten CS = duyenht" de tu duyet (ai cung go duoc ten) — chi token phien that moi cho server biet day la admin => mau luu 'approved' ngay.
  // Chua dang nhap / het han -> {} (mau vao 'Cho duyet' nhu cu, khong loi).
  function _zaiAdminTokenField_() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(['ome_admin_auth'], (r) => {
          const a = r && r.ome_admin_auth;
          if (!a || !a.token) return resolve({});
          if (a.expiresAt && Date.now() > a.expiresAt) { try { chrome.storage.local.remove('ome_admin_auth'); } catch (_) {} return resolve({}); }
          resolve({ token: a.token });
        });
      } catch (_) { resolve({}); }
    });
  }
  // Token cho AI (key AI CA NHAN, buoc 2b): phien dang nhap CRM bat ky vai tro o trang Cai dat ('ome_user_auth') — khong co thi dung token admin neu da dang nhap.
  // Khong dang nhap / het han -> {} (backend dung key chung nhu cu). Giong pancake-background.js _aiTokenField_.
  function _zaiAiTokenField_() {
    return new Promise((resolve) => {
      try {
        chrome.storage.local.get(['ome_user_auth'], (r) => {
          const a = r && r.ome_user_auth;
          if (a && a.token) {
            if (!(a.expiresAt && Date.now() > a.expiresAt)) return resolve({ token: a.token });
            try { chrome.storage.local.remove('ome_user_auth'); } catch (_) {}
          }
          _zaiAdminTokenField_().then(resolve, () => resolve({}));
        });
      } catch (_) { resolve({}); }
    });
  }
  async function _zaiTplCall_(type, p) {
    try {
      if (!GAS_URL) throw new Error('Chưa cài đặt URL GAS. Nhấn ⚙.');
      const tk = await _zaiAdminTokenField_();
      if (type === 'UPLOAD_TEMPLATE_FILE' && !String(p?.base64 || '')) throw new Error('Thiếu dữ liệu tệp.');
      const body = type === 'SAVE_MESSAGE_TEMPLATE'
        ? { action: 'saveMessageTemplate', ...tk, template: { id: p?.id || '', title: p?.title || '', content: p?.content || '', tags: p?.tags || '', product: p?.product || '', nhom: p?.nhom, topic: p?.topic || '', createdBy: p?.createdBy || '',
            ...(typeof p?.abbr === 'string' ? { abbr: p.abbr } : {}),
            // đính kèm THEO TỪNG KHỐI (ảnh/tệp/audio + yêu cầu địa chỉ) — chỉ gửi khi trình soạn khối có extra; không gửi = server giữ nguyên (giống handleSaveMessageTemplate của Pancake)
            ...(p && p.extra && typeof p.extra === 'object' ? { extra: p.extra } : {}) } }
        : type === 'UPLOAD_TEMPLATE_FILE'
          ? { action: 'uploadTemplateImage', ...tk, imageBase64: String(p.base64), filename: String(p?.name || '').slice(0, 100), mimeType: String(p?.mime || '') }
          : { action: 'deleteMessageTemplate', ...tk, id: p?.id || '', createdBy: p?.createdBy || '' };
      const res = await fetch(GAS_URL, { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'text/plain' } });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      return { ok: true, data };
    } catch (e) { return _zaiApiErr_(type, e && e.message || e); }
  }
  async function loadMsgTemplatesZai_() {
    const box = document.getElementById('zai-tpl-result');
    if (!box) return;
    if (!GAS_URL) { box.innerHTML = '<div class="zai-ctkm-loading">Chưa cài đặt URL GAS. Nhấn ⚙.</div>'; return; }
    box.innerHTML = '<div class="zai-ctkm-loading">Đang tải thư viện mẫu...</div>';
    try {
      const res = await fetch(GAS_URL + (GAS_URL.includes('?') ? '&' : '?') + 'action=messageTemplates&by=' + encodeURIComponent(_currentCS || ''), { redirect: 'follow' });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      _zaiMsgTemplates = data.templates || [];
      _zaiMsgTplGroups = data.groups || [];
      fillTplGroupSelectZai_();
      renderMsgTemplateRowsZai_();
    } catch (e) { box.innerHTML = '<div class="zai-ctkm-loading">Lỗi: ' + escHtml(e.message || 'không rõ') + '</div>'; }
  }
  
  // Ô lọc nhóm sản phẩm của danh sách mẫu (song song Pancake AI): nhóm DANH_MUC (server trả về) + nhóm của mẫu + "Chung" (mẫu không thuộc nhóm nào). Giữ lựa chọn đang có.
  function fillTplGroupSelectZai_() {
    const sel = document.getElementById('zai-tpl-group'); if (!sel) return;
    const groups = _zaiMsgTplGroups.slice();
    _zaiMsgTemplates.forEach((t) => { if (t.nhom && groups.indexOf(t.nhom) < 0) groups.push(t.nhom); });
    const cur = sel.value;
    sel.innerHTML = '<option value="">🗂 Tất cả nhóm</option>' + groups.map((g) => `<option value="${escAttrZai_(g)}">${escHtml(g)}</option>`).join('') + '<option value="__none__">Chung (chưa phân nhóm)</option>';
    sel.value = cur; if (sel.value !== cur) sel.value = '';
  }
  function isMyOpenTplZai_(t) {
    const me = String(_currentCS || '').trim().toLowerCase();
    return !!me && t.status && t.status !== 'approved' && String(t.createdBy || '').trim().toLowerCase() === me;
  }

  // Tach mau thanh tung DOAN: moi dong (xuong dong) = 1 tin nhan rieng (giong Pancake AI: tplLines_).
  function zaiTplLines_(content) {   // mỗi khối = 1 dòng content; khối nhiều dòng lưu bằng U+2028 → trả về xuống dòng thật
    return String(content || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/\u2028/g, '\n'));
  }
  // ── Mẫu tin theo KHỐI (song song Pancake AI: tplText_/tplFill_/tplBlockFiles_/tplInsert_ — B5 2026-12-11, Duyên chốt làm) ──
  // Khối CHỈ có tệp lưu 1 dòng U+200B (content thẳng hàng với extra.blocks); tệp của khối i ở t.extra.blocks[i] = { k:''|'address', i:[url ảnh], f:[{n,u,m}] }.
  function zaiTplText_(content) { return String(content || '').replace(/\u2028/g, '\n').split('\n').filter((l) => !/^\u200b+$/.test(l.trim())).join('\n'); }
  function _zaiTplMeta_(x) {
    x = x || {};
    return { k: x.k === 'address' ? 'address' : '',
      i: (Array.isArray(x.i) ? x.i : []).map((u) => String(u || '')).filter(Boolean).slice(0, 4),
      f: (Array.isArray(x.f) ? x.f : []).map((f) => ({ n: String((f && f.n) || ''), u: String((f && f.u) || ''), m: String((f && f.m) || '') })).filter((f) => f.u).slice(0, 6) };
  }
  // Biến: {tên khách} (thiếu tên → "anh/chị"), {sđt}, {tên CS} (thiếu dữ liệu → GIỮ NGUYÊN biến để CS thấy và sửa trước khi gửi).
  function zaiTplFill_(text, c) {
    c = c || {};
    const name = String(c.name || '').trim(), phone = String(c.phone || '').trim(), cs = String(c.cs || '').trim();
    return String(text || '')
      .replace(/\{\s*(?:tên khách|ten khach|tên|ten)\s*\}/gi, () => name || 'anh/chị')
      .replace(/\{\s*(?:sđt|sdt|số điện thoại|so dien thoai)\s*\}/gi, (m) => phone || m)
      .replace(/\{\s*(?:tên cs|ten cs|cs)\s*\}/gi, (m) => cs || m);
  }
  function zaiTplLeftVars_(text) { return String(text || '').match(/\{\s*(?:sđt|sdt|số điện thoại|so dien thoai|tên cs|ten cs|cs)\s*\}/gi) || []; }
  function zaiTplCtx_() { const n = document.getElementById('zai-name-input'); return { name: n ? String(n.value || '').trim() : '', phone: _currentPhone || '', cs: _currentCS || '' }; }
  function zaiTplBlockFiles_(t, idxs) {   // tệp đính kèm của các khối idxs (đúng thứ tự): [{u,n,m,img}]
    const bl = (t && t.extra && Array.isArray(t.extra.blocks)) ? t.extra.blocks : [], out = [];
    (idxs || []).forEach((i) => { const m = _zaiTplMeta_(bl[i]); m.i.forEach((u, j) => out.push({ u, n: 'anh-' + (i + 1) + '-' + (j + 1), m: 'image/jpeg', img: true })); m.f.forEach((f) => out.push({ u: f.u, n: f.n, m: f.m, img: false })); });
    return out;
  }
  function zaiTplAttBadge_(t, idxs) {   // huy hiệu 🖼/🎙/📎; rỗng nếu không có
    const fs = zaiTplBlockFiles_(t, idxs); if (!fs.length) return '';
    const ni = fs.filter((x) => x.img).length, na = fs.filter((x) => !x.img && /^audio\//i.test(x.m)).length, nf = fs.length - ni - na;
    return ' <span class="zai-tpl-att">' + [ni ? '🖼 ' + ni : '', na ? '🎙 ' + na : '', nf ? '📎 ' + nf : ''].filter(Boolean).join(' · ') + '</span>';
  }
  const _zaiTplFileCache_ = new Map();
  async function _zaiGetTplFile_(it) {   // lấy byte tệp đính kèm của mẫu qua GAS (action templateFile) — Zalo không có service worker nên gọi thẳng
    const mm = /[?&]id=([A-Za-z0-9_-]{15,})/.exec(String((it && it.u) || ''));
    if (!mm) throw new Error('Link tệp không hợp lệ.');
    const id = mm[1];
    if (_zaiTplFileCache_.has(id)) return _zaiTplFileCache_.get(id);
    if (!GAS_URL) throw new Error('Chưa cài đặt URL GAS. Nhấn ⚙.');
    const res = await fetch(GAS_URL + (GAS_URL.includes('?') ? '&' : '?') + 'action=templateFile&id=' + encodeURIComponent(id), { redirect: 'follow' });
    const d = await res.json();
    if (d.error || d.ok === false) throw new Error(/unknown action|templateFile/i.test(String(d.error || '')) ? String(d.error) + ' (GAS chưa lên bản có tệp đính kèm của mẫu — chờ deploy xong rồi thử lại)' : (d.error || 'Không lấy được tệp.'));
    if (!d.base64) throw new Error('Máy chủ không trả dữ liệu tệp.');
    const bin = atob(d.base64), u8 = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
    const mime = d.mimeType || it.m || 'application/octet-stream';
    let name = String(d.name || it.n || ('tep-' + id.slice(0, 6)));
    if (!/\.[A-Za-z0-9]{2,5}$/.test(name)) name += '.' + (({ 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/jpeg': 'jpg', 'audio/aac': 'aac', 'application/pdf': 'pdf' })[mime] || 'bin');
    const f = new File([u8], name, { type: mime });
    if (_zaiTplFileCache_.size >= 20) _zaiTplFileCache_.delete(_zaiTplFileCache_.keys().next().value);
    _zaiTplFileCache_.set(id, f); return f;
  }
  // Đính tệp vào ô chat Zalo: ẢNH dán bằng sự kiện paste (cùng cách "combo kèm ảnh"); audio/PDF/tệp khác thả (drop) vào khung soạn — nếu Zalo chưa nhận thì báo rõ để CS tự kéo thả.
  async function zaiTplAttach_(items) {
    const box = findZaloComposeInput_();
    if (!box) { _zaiTplStatus_('⚠ Chưa thấy ô chat — mở cuộc chat (bấm vào ô soạn tin) rồi chèn lại để đính ' + items.length + ' tệp.'); return { ok: 0, fail: items.length }; }
    _zaiTplStatus_('Đang lấy ' + items.length + ' tệp đính kèm…');
    const got = await Promise.all(items.map((it) => _zaiGetTplFile_(it).then((f) => ({ f, img: !!it.img || /^image\//i.test(f.type) }), (e) => ({ err: String((e && e.message) || e) }))));
    const okL = got.filter((x) => x.f), errs = got.filter((x) => x.err).map((x) => x.err);
    if (!okL.length) { _zaiTplStatus_('⚠ Không lấy được tệp đính kèm — ' + errs[0]); return { ok: 0, fail: errs.length }; }
    const imgs = okL.filter((x) => x.img).map((x) => x.f), others = okL.filter((x) => !x.img).map((x) => x.f);
    let pasted = 0, dropped = 0;
    if (imgs.length && _zaiPasteFiles_(imgs)) pasted = imgs.length;
    try {
      if (others.length) {
        const dt = new DataTransfer(); others.forEach((f) => dt.items.add(f));
        const tg = box.closest('form') || box.parentElement || box;
        ['dragenter', 'dragover', 'drop'].forEach((tp) => tg.dispatchEvent(new DragEvent(tp, { bubbles: true, cancelable: true, dataTransfer: dt })));
        dropped = others.length;
      }
    } catch (e) {}
    _zaiTplStatus_((pasted ? '✅ Đã dán ' + pasted + ' ảnh vào ô chat' : '') + (pasted && dropped ? ' · ' : '') + (dropped ? 'Đã thả ' + dropped + ' tệp/audio vào khung soạn (nếu Zalo chưa nhận: kéo thả hoặc bấm 📎 của Zalo)' : '') + (errs.length ? ' · lỗi ' + errs.length + ' tệp' : '') + ' — kiểm tra rồi tự bấm Gửi.');
    return { ok: okL.length, fail: errs.length, pasted, dropped };
  }
  // Chèn mẫu t (cả mẫu, hoặc chỉ khối thứ `only`): chữ + biến + tệp đính kèm của các khối đó. Không tự gửi.
  async function zaiTplInsert_(t, only, btn) {
    if (!t) return;
    const blocks = zaiTplLines_(t.content), idxs = (typeof only === 'number') ? [only] : blocks.map((_, i) => i);
    const raw = (typeof only === 'number') ? (blocks[only] || '') : zaiTplText_(t.content);
    const text = zaiTplFill_(/^\u200b+$/.test(String(raw).trim()) ? '' : raw, zaiTplCtx_());
    if (text.trim()) fillZaloInput_(text, btn);
    const files = zaiTplBlockFiles_(t, idxs);
    if (files.length) await zaiTplAttach_(files);
    const left = zaiTplLeftVars_(text);
    if (left.length) _zaiTplStatus_('⚠ Còn biến chưa có dữ liệu (' + [...new Set(left)].join(', ') + ') trong tin — sửa lại trước khi gửi.');
  }
  function renderMsgTemplateRowsZai_() {
    const box = document.getElementById('zai-tpl-result');
    if (!box) return;
    const gF = (document.getElementById('zai-tpl-group') || {}).value || '';
    const pool = gF ? _zaiMsgTemplates.filter((t) => (gF === '__none__' ? !t.nhom : t.nhom === gF)) : _zaiMsgTemplates;
    const rows = zaiRankTpls_(pool, document.getElementById('zai-tpl-q').value || '').slice(0, 40);
    if (!rows.length) {
      box.innerHTML = `<div class="zai-ctkm-loading">${_zaiMsgTemplates.length ? 'Không tìm thấy mẫu phù hợp. Thử tên sản phẩm ngắn hơn, hoặc bấm ➕ để đề xuất mẫu mới.' : 'Chưa có mẫu nào được duyệt — admin/quản lý thêm mẫu trên CRM (tab "Zalo AI"), hoặc bấm ➕ để đề xuất.'}</div>`;
      return;
    }
    box.innerHTML = rows.map((t) => {
      const chips = (t.nhom ? `<span class="zai-ctkm-field" title="${t.nhomAuto ? 'Hệ thống tự phân loại theo tên sản phẩm / nội dung' : 'Nhóm sản phẩm do người soạn chọn'}">🗂 ${escHtml(t.nhom)}${t.nhomAuto ? ' · tự phân loại' : ''}</span> ` : '') + String(t.product || '').split(/[,;|\n]/).map((x) => x.trim()).filter(Boolean).map((p) => `<span class="zai-ctkm-field">📦 ${escHtml(p)}</span>`).join(' ')
        + (t.topic ? ` <span class="zai-ctkm-field">💬 ${escHtml(t.topic)}</span>` : '')
        + String(t.tags || '').split(',').map((x) => x.trim()).filter(Boolean).map((tg) => ` <span class="zai-ctkm-field">#${escHtml(tg)}</span>`).join('');
      const _tx = zaiTplText_(t.content), _att = zaiTplAttBadge_(t, zaiTplLines_(t.content).map((_, i) => i));
      const preview = _tx.trim() ? (_tx.length > 160 ? _tx.slice(0, 160) + '…' : _tx) : (_att ? '(chỉ có đính kèm)' : '');
      const mine = isMyOpenTplZai_(t);
      const others = !mine && t.status === 'pending';   // 21/10/2026: CS xem duoc ca mau CHUA DUYET cua nguoi khac (tham khao) — AI chi hoc mau DA DUYET
      const badge = others ? `<div style="color:#92400e;font-size:11px">⏳ Chưa duyệt${t.createdBy ? ' — ' + escHtml(t.createdBy) + ' đề xuất' : ''} (tham khảo, chờ admin duyệt)</div>` : !mine ? '' : (t.status === 'rejected'
        ? `<div style="color:#991b1b;font-size:11px">❌ Bị từ chối${t.rejectReason ? ': ' + escHtml(t.rejectReason) : ''} — sửa lại để gửi duyệt lại</div>`
        : '<div style="color:#92400e;font-size:11px">⏳ Chờ quản lý duyệt — chưa dùng được cho người khác</div>');
      return `<div class="zai-ctkm-item zai-tpl-item" data-tid="${escAttrZai_(t.id)}" title="Bấm để dán vào ô chat">` +
        `<div class="zai-ctkm-title">${escHtml(t.title)}</div>` + badge +
        `<div>${escHtml(preview)}${_att}</div>` +
        (chips ? `<div style="margin-top:3px">${chips}</div>` : '') +
        `<div class="zai-tpl-acts"><button type="button" class="zai-btn zai-btn-secondary zai-btn-sm" data-cid="${escAttrZai_(t.id)}" title="Copy nguyên cả mẫu (cả đoạn dài)">📋 Copy cả câu</button>` +
        `<button type="button" class="zai-btn zai-btn-secondary zai-btn-sm" data-iid="${escAttrZai_(t.id)}" title="Chèn nguyên cả mẫu vào ô chat">➡ Chèn cả câu</button>` +
        (zaiTplLines_(t.content).length > 1 ? `<button type="button" class="zai-btn zai-btn-secondary zai-btn-sm" data-ltog="${escAttrZai_(t.id)}" title="Tách mỗi dòng thành 1 tin nhắn riêng">📑 Từng đoạn (${zaiTplLines_(t.content).length})</button>` : '') +
        (mine ? `<button type="button" class="zai-btn zai-btn-secondary zai-btn-sm" data-eid="${escAttrZai_(t.id)}">✏️ Sửa</button><button type="button" class="zai-btn zai-btn-secondary zai-btn-sm" data-did="${escAttrZai_(t.id)}">🗑 Xoá</button>` : '') +
        `</div>` +
        (zaiTplLines_(t.content).length > 1 ? `<div class="zai-tpl-lines" data-lbox="${escAttrZai_(t.id)}" style="display:none">` + zaiTplLines_(t.content).map((ln, k) =>
          `<div class="zai-tpl-line"><span class="zai-tpl-line-txt">${/^\u200b+$/.test(ln.trim()) ? '(chỉ có đính kèm)' : escHtml(ln)}${zaiTplAttBadge_(t, [k])}</span>` +
          `<button type="button" class="zai-btn zai-btn-secondary zai-btn-sm" data-lc="${escAttrZai_(t.id)}|${k}" title="Copy đoạn này (1 tin nhắn)">📋 Copy đoạn</button>` +
          `<button type="button" class="zai-btn zai-btn-secondary zai-btn-sm" data-li="${escAttrZai_(t.id)}|${k}" title="Chèn đoạn này vào ô chat">➡ Chèn</button></div>`).join('') + `</div>` : '') +
        `</div>`;
    }).join('');
    box.querySelectorAll('[data-tid]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('.zai-tpl-lines')) return; // bam nut / vung tung doan thi khong chen ca mau vao o chat
        const t = _zaiMsgTemplates.find((x) => x.id === el.dataset.tid);
        if (t) zaiTplInsert_(t, undefined, _zaiTplFlashProxy_); // dan vao o chat Zalo (khong tu gui); phan hoi hien o dong trang thai cua muc
      });
    });
    box.querySelectorAll('[data-cid]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = _zaiMsgTemplates.find((x) => x.id === b.dataset.cid);
      if (!t) return;
      const done = () => { const old = b.textContent; b.textContent = '✅ Đã copy'; setTimeout(() => { b.textContent = old; }, 1200); };
      navigator.clipboard.writeText(zaiTplFill_(zaiTplText_(t.content), zaiTplCtx_())).then(done).catch(() => _zaiTplStatus_('Không copy được — bấm vào thẻ để dán thẳng vào ô chat.'));
    }));
    const zLineOf_ = (key) => { const [id, k] = String(key).split('|'); const t = _zaiMsgTemplates.find((x) => x.id === id); return t ? (zaiTplLines_(t.content)[Number(k)] || '') : ''; };
    box.querySelectorAll('[data-iid]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = _zaiMsgTemplates.find((x) => x.id === b.dataset.iid);
      if (t) zaiTplInsert_(t, undefined, b);
    }));
    box.querySelectorAll('[data-ltog]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const lb = box.querySelector(`[data-lbox="${CSS.escape(b.dataset.ltog)}"]`);
      if (lb) lb.style.display = lb.style.display === 'none' ? '' : 'none';
    }));
    box.querySelectorAll('[data-lc]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const ln = zaiTplFill_(zLineOf_(b.dataset.lc), zaiTplCtx_()); if (!ln || /^\u200b+$/.test(ln.trim())) { _zaiTplStatus_('Đoạn này chỉ có đính kèm — dùng nút ➡ Chèn để dán ảnh/tệp vào ô chat.'); return; }
      const done = () => { const old = b.textContent; b.textContent = '✅ Đã copy'; setTimeout(() => { b.textContent = old; }, 1200); };
      navigator.clipboard.writeText(ln).then(done).catch(() => _zaiTplStatus_('Không copy được — dùng nút ➡ Chèn để dán thẳng vào ô chat.'));
    }));
    box.querySelectorAll('[data-li]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const [id, k] = String(b.dataset.li).split('|'), t = _zaiMsgTemplates.find((x) => x.id === id); if (t) zaiTplInsert_(t, Number(k), b); }));
    box.querySelectorAll('[data-eid]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      openTplFormZai_(_zaiMsgTemplates.find((x) => x.id === b.dataset.eid) || null);
    }));
    box.querySelectorAll('[data-did]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = _zaiMsgTemplates.find((x) => x.id === b.dataset.did);
      if (!t || !confirm('Xoá mẫu đề xuất "' + t.title + '"?')) return;
      b.disabled = true;
      _zaiTplCall_('DELETE_MESSAGE_TEMPLATE', { id: t.id, createdBy: _currentCS || '' }).then((resp) => {
        if (resp?.ok) { _zaiTplStatus_('Đã xoá mẫu.'); loadMsgTemplatesZai_(); }
        else { b.disabled = false; _zaiTplStatus_(resp?.error || ZAI_API_ERR); }
      });
    }));
  }

  // Danh muc san pham (cot Nhom SP / Ten SP bang gia DANH_MUC, action productImageFlat) cho form "Tao mau luu san" — loi thi form van go tay duoc, lan sau thu lai.
  let _zaiTplCatalog_ = null, _zaiTplCatalogLoading_ = false;
  function zaiEnsureTplCatalog_(cb) {
    if (_zaiTplCatalog_) { cb(); return; }
    if (_zaiTplCatalogLoading_) { setTimeout(() => zaiEnsureTplCatalog_(cb), 400); return; }
    if (!GAS_URL) { cb(); return; }
    _zaiTplCatalogLoading_ = true;
    fetch(GAS_URL + (GAS_URL.includes('?') ? '&' : '?') + 'action=productImageFlat', { redirect: 'follow' })
      .then((r) => r.json()).then((d) => { if (d && d.ok && d.items) _zaiTplCatalog_ = d.items; })
      .catch(() => {}).then(() => { _zaiTplCatalogLoading_ = false; cb(); });
  }

  // Form "TAO MAU LUU SAN" (song song voi Pancake AI): chon NHOM SP (bang gia) va/hoac go TEN SP (co goi y; tu nhan nhom khi ten khop), them mau cau tu van — moi dong = 1 tin.
  // Mau cua CS luon "Cho duyet"; AI CHI hoc mau DA DUYET. Nhom de trong = server tu phan loai (nhom gui '' ), khong dien san nhom tu phan loai khi sua.
  // <<ZAI-TPLFORM-BEGIN>> — SINH TỰ ĐỘNG từ openTplForm_ (pancake-content.js) bằng tools/derive-zalo-tplform.js — ĐỪNG sửa tay
  const ZAI_TPL_ADDR_DEFAULT_ = 'Chị cho em xin địa chỉ nhận hàng (số nhà, đường, phường/xã, quận/huyện, tỉnh/thành) và số điện thoại để em lên đơn ạ 💚';
  function zaiBlocksToContent_(blocks) {
    return (blocks || []).map((b) => String(b || '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean).join('\u2028')).filter(Boolean).join('\n');
  }
  function zaiTplBlockForm_(t, host) {
    host.innerHTML = '';
    const oldOvl = document.getElementById('zai-tplm-ovl'); if (oldOvl) { if (oldOvl._off) oldOvl._off(); oldOvl.remove(); }
    const ovl = document.createElement('div');
    ovl.id = 'zai-tplm-ovl'; ovl.className = 'zai-tplm-ovl';
    ovl.innerHTML = `
      <div class="zai-tplm" role="dialog" aria-modal="true" aria-label="${t ? 'Sửa câu trả lời nhanh' : 'Tạo câu trả lời nhanh'}">
        <div class="zai-tplm-head"><span class="zai-tplm-title">${t ? 'Sửa câu trả lời nhanh' : 'Tạo câu trả lời nhanh'}${t && t.abbr ? ' <b>' + escHtml(t.abbr) + '</b>' : ''}</span><button type="button" class="zai-tplm-x" id="zai-tplm-x" aria-label="Đóng">✕</button></div>
        <div class="zai-tplm-body">
          <div class="zai-tplm-note">Mẫu của bạn ở trạng thái <b>Chờ duyệt</b> (admin đăng nhập ở Cài đặt extension thì dùng được ngay); AI chỉ học sau khi admin duyệt.</div>
          <div class="zai-tplm-grid">
            <label class="zai-tplm-f"><span>Viết tắt (phím tắt, 1 từ)</span><input type="text" id="zai-tplm-abbr" placeholder="vd: vongngocbich" autocomplete="off" /></label>
            <label class="zai-tplm-f"><span>Tiêu đề mẫu</span><input type="text" id="zai-tplm-title" placeholder="Bỏ trống = tự đặt theo sản phẩm + tình huống" autocomplete="off" /></label>
            <label class="zai-tplm-f"><span>Nhóm sản phẩm</span><input type="text" id="zai-tplm-nhom" list="zai-tplm-nhom-dl" placeholder="Chọn từ bảng giá hoặc gõ" autocomplete="off" /></label>
            <label class="zai-tplm-f"><span>Tên sản phẩm (cách nhau dấu phẩy)</span><input type="text" id="zai-tplm-product" list="zai-tplm-prod-dl" placeholder="VD: Nhẫn vàng, Lắc tay" autocomplete="off" /></label>
            <label class="zai-tplm-f"><span>Tình huống</span><input type="text" id="zai-tplm-topic" placeholder="VD: Khách hỏi giá" autocomplete="off" /></label>
            <label class="zai-tplm-f"><span>Tag (cách nhau dấu phẩy)</span><input type="text" id="zai-tplm-tags" placeholder="VD: chào hỏi, bảo hành" autocomplete="off" /></label>
          </div>
          <datalist id="zai-tplm-nhom-dl"></datalist><datalist id="zai-tplm-prod-dl"></datalist>
          <div id="zai-tplm-hint" class="zai-tplm-hint"></div>
          <div id="zai-tplm-blocks"></div>
          <div class="zai-tplm-addrow"><button type="button" class="zai-tplm-dashed" id="zai-tplm-addblk">＋ Thêm nội dung</button><button type="button" class="zai-tplm-dashed" id="zai-tplm-addaddr">📍 Thêm yêu cầu địa chỉ</button></div>
          <div id="zai-tplm-err" class="zai-tplm-err" role="alert"></div>
        </div>
        <div class="zai-tplm-foot"><button type="button" class="zai-tplm-btn" id="zai-tplm-cancel">Huỷ</button><button type="button" class="zai-tplm-btn primary" id="zai-tplm-save">Lưu mẫu (chờ duyệt)</button></div>
        <input type="file" id="zai-tplm-in-img" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden />
        <input type="file" id="zai-tplm-in-file" accept=".pdf,.zip,.doc,.docx,.xls,.xlsx,application/pdf" multiple hidden />
        <input type="file" id="zai-tplm-in-aud" accept="audio/*,.aac,.m4a,.mp3,.wav,.ogg" multiple hidden />
      </div>`;
    document.body.appendChild(ovl);
    const $ = (id) => ovl.querySelector(id);
    $('#zai-tplm-nhom').value = (t && t.nhom && !t.nhomAuto) ? t.nhom : '';   // nhom tu phan loai (server) KHONG dien san: de trong = tiep tuc tu phan loai
    $('#zai-tplm-product').value = t ? (t.product || '') : '';
    $('#zai-tplm-topic').value = t ? (t.topic || '') : '';
    $('#zai-tplm-title').value = t ? t.title : '';
    $('#zai-tplm-tags').value = t ? (t.tags || '') : '';
    $('#zai-tplm-abbr').value = t ? (t.abbr || '') : '';
    // Mỗi khối = { id (ổn định khi kéo/xoá), text, m: đính kèm }; khối thứ N ↔ dòng thứ N của content ↔ extra.blocks[N].
    let uid = 0;
    const exB = (t && t.extra && Array.isArray(t.extra.blocks)) ? t.extra.blocks : [];
    let B = zaiTplLines_(t ? t.content : '').map((x, i) => ({ id: ++uid, text: x.replace(/\u200b/g, ''), m: _zaiTplMeta_(exB[i]) }));
    if (!B.length) B = [{ id: ++uid, text: '', m: _zaiTplMeta_() }];
    const collapsed = {}, pend = {}, prev = {};   // pend[id] = [{n,k}] đang tải lên; prev[url] = xem trước cục bộ
    let dirty = false, dragFrom = -1, upN = 0;
    const errBox = (m) => { $('#zai-tplm-err').textContent = m || ''; if (m) $('#zai-tplm-err').scrollIntoView?.({ block: 'nearest' }); };
    const grow = (ta) => { ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(ta.scrollHeight, 78), 360) + 'px'; };
    const isAud = (m) => /^audio\//i.test(m || '');
    const attHtml = (b, i) => {
      const th = b.m.i.map((u, j) => `<div class="zai-tplm-th"><img alt="" src="${escHtml(prev[u] || u)}" /><button type="button" class="zai-tplm-rm" data-rm="${i}:i:${j}" title="Gỡ ảnh">✕</button></div>`).join('');
      const ch = b.m.f.map((f, j) => `<div class="zai-tplm-chip"><span class="zai-tplm-chip-ic">${isAud(f.m) ? '🎙' : '📎'}</span><span class="zai-tplm-chip-t"><b>${escHtml(f.n || 'tệp')}</b><small>${isAud(f.m) ? 'Audio' : 'Tệp đính kèm'}</small></span><button type="button" class="zai-tplm-rm" data-rm="${i}:f:${j}" title="Gỡ tệp">✕</button></div>`).join('');
      const pd = (pend[b.id] || []).map((p) => `<div class="zai-tplm-chip is-pend"><span class="zai-tplm-chip-ic">⏳</span><span class="zai-tplm-chip-t"><b>${escHtml(p.n)}</b><small>Đang tải lên…</small></span></div>`).join('');
      return (th || ch || pd) ? `<div class="zai-tplm-atts">${th ? `<div class="zai-tplm-ths">${th}</div>` : ''}${ch}${pd}</div>` : '';
    };
    const badge = (n) => (n ? `<i class="zai-tplm-badge">${n}</i>` : '');
    const renderBlocks = () => {
      const box = $('#zai-tplm-blocks');
      box.innerHTML = B.map((b, i) => {
        const isAddr = b.m.k === 'address', col = !!collapsed[b.id];
        const nAud = b.m.f.filter((f) => isAud(f.m)).length, nFile = b.m.f.length - nAud;
        return `
        <div class="zai-tplm-blk${col ? ' is-collapsed' : ''}${isAddr ? ' is-addr' : ''}" data-i="${i}">
          <div class="zai-tplm-blk-h">
            <span class="zai-tplm-grip" draggable="true" data-grip="${i}" title="Kéo để đổi thứ tự">⋮⋮</span>
            <button type="button" class="zai-tplm-chev" data-chev="${i}" title="Thu gọn / mở rộng">${col ? '▸' : '▾'}</button>
            <span class="zai-tplm-blk-t">${isAddr ? '📍 Yêu cầu địa chỉ' : 'Nội dung ' + (i + 1)}${col && b.text.trim() ? ' — ' + escHtml(b.text.trim().split('\n')[0].slice(0, 50)) : ''}</span>
            ${B.length > 1 ? `<button type="button" class="zai-tplm-del" data-del="${i}" title="Xoá nội dung này">🗑</button>` : ''}
          </div>
          <div class="zai-tplm-blk-b">
            <textarea data-ta="${i}" rows="3" placeholder="${isAddr ? 'Câu xin địa chỉ gửi cho khách…' : 'Nhập nội dung tin nhắn…'}"></textarea>
            <div class="zai-tplm-tools">
              <button type="button" class="zai-tplm-tool" data-tool="img" data-i="${i}" title="Thêm ảnh (tối đa 4)">🖼${badge(b.m.i.length)}</button>
              <button type="button" class="zai-tplm-tool" data-tool="file" data-i="${i}" title="Đính kèm tệp (PDF, Word, Excel, zip)">📎${badge(nFile)}</button>
              <button type="button" class="zai-tplm-tool" data-tool="aud" data-i="${i}" title="Thêm audio (.aac, .m4a, .mp3…)">🎙${badge(nAud)}</button>
              <button type="button" class="zai-tplm-tool" data-tool="var" data-i="${i}" title="Chèn biến: tên khách, SĐT, tên CS">{ }</button>
              <span class="zai-tplm-cnt" data-cnt="${i}"></span>
            </div>
          </div>
          ${attHtml(b, i)}
        </div>`;
      }).join('');
      box.querySelectorAll('textarea[data-ta]').forEach((ta) => {
        const i = Number(ta.dataset.ta); ta.value = B[i].text; grow(ta);
        const cnt = box.querySelector(`[data-cnt="${i}"]`); if (cnt) cnt.textContent = ta.value.length ? ta.value.length + ' ký tự' : '';
      });
      $('#zai-tplm-addaddr').disabled = B.some((b) => b.m.k === 'address');
    };
    const bx = $('#zai-tplm-blocks');
    bx.addEventListener('input', (e) => {
      const ta = e.target.closest && e.target.closest('textarea[data-ta]'); if (!ta) return;
      const i = Number(ta.dataset.ta); B[i].text = ta.value; dirty = true; grow(ta); errBox('');
      const cnt = bx.querySelector(`[data-cnt="${i}"]`); if (cnt) cnt.textContent = ta.value.length ? ta.value.length + ' ký tự' : '';
    });
    // ── Tải tệp đính kèm: ảnh (nén ≤1600px) / PDF·Word·Excel·zip / audio → background → GAS (Drive) → url lưu vào khối
    const MIME_BY_EXT = { aac: 'audio/aac', m4a: 'audio/mp4', mp3: 'audio/mpeg', wav: 'audio/wav', ogg: 'audio/ogg', pdf: 'application/pdf', zip: 'application/zip', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
    const OK_IMG = /^image\/(jpeg|png|webp|gif)$/i;
    const OK_FILE = /^(audio\/(aac|x-aac|mpeg|mp3|mp4|x-m4a|m4a|wav|x-wav|ogg|webm)|application\/(pdf|zip|msword|vnd\.openxmlformats-officedocument\.(wordprocessingml\.document|spreadsheetml\.sheet)|vnd\.ms-excel))$/i;
    const mimeOf = (f) => { const t0 = String(f.type || '').toLowerCase(); if (OK_IMG.test(t0) || OK_FILE.test(t0)) return t0; return MIME_BY_EXT[(String(f.name || '').split('.').pop() || '').toLowerCase()] || t0; };
    const MAX_BYTES = 8 * 1024 * 1024;
    const prepImage = async (file) => {
      try {
        if (typeof createImageBitmap !== 'function' || /gif/i.test(file.type) || file.size < 400 * 1024) return { blob: file, name: file.name, mime: file.type };
        const bmp = await createImageBitmap(file), sc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
        const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(bmp.width * sc)); cv.height = Math.max(1, Math.round(bmp.height * sc));
        cv.getContext('2d').drawImage(bmp, 0, 0, cv.width, cv.height);
        const bl = await new Promise((r) => cv.toBlob(r, 'image/jpeg', 0.85));
        if (bl && bl.size < file.size) return { blob: bl, name: String(file.name).replace(/\.[^.]+$/, '') + '.jpg', mime: 'image/jpeg' };
      } catch (_) { /* nén lỗi → gửi ảnh gốc */ }
      return { blob: file, name: file.name, mime: file.type };
    };
    const toB64 = (blob) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result || '').split(',')[1] || ''); r.onerror = () => rej(new Error('Không đọc được tệp.')); r.readAsDataURL(blob); });
    const addFiles = async (id, kind, list) => {
      const files = Array.from(list || []); if (!files.length) return;
      for (const f of files) {
        let b = B.find((x) => x.id === id); if (!b) return;
        const mime = mimeOf(f), img = kind === 'img', pn = (pend[id] || []).filter((p) => p.k === (img ? 'i' : 'f')).length;
        if (img ? !OK_IMG.test(mime) : !OK_FILE.test(mime)) { errBox(img ? 'Ảnh phải là JPG, PNG, WebP hoặc GIF.' : 'Định dạng chưa hỗ trợ: ' + (f.name || mime) + ' (nhận audio, PDF, Word, Excel, zip).'); continue; }
        if ((img ? b.m.i.length : b.m.f.length) + pn >= (img ? 4 : 6)) { errBox(img ? 'Mỗi nội dung tối đa 4 ảnh.' : 'Mỗi nội dung tối đa 6 tệp đính kèm.'); break; }
        if (f.size > MAX_BYTES * 3) { errBox('Tệp quá lớn (tối đa 8 MB): ' + f.name); continue; }
        (pend[id] = pend[id] || []).push({ n: f.name, k: img ? 'i' : 'f' }); upN++; renderBlocks(); errBox('');
        try {
          const pr = img ? await prepImage(f) : { blob: f, name: f.name, mime };
          if (pr.blob.size > MAX_BYTES) throw new Error('Tệp quá lớn (tối đa 8 MB): ' + f.name);
          const base64 = await toB64(pr.blob);
          const data = await _zaiTplCall_('UPLOAD_TEMPLATE_FILE', { base64, name: pr.name, mime: pr.mime || mime }).then((resp) => { if (resp && resp.ok && resp.data && resp.data.url) return resp.data; throw new Error((resp && resp.error) || ZAI_API_ERR); });
          b = B.find((x) => x.id === id);   // khối có thể đã bị xoá/kéo trong lúc tải
          if (b) {
            if (img) { b.m.i.push(data.url); try { prev[data.url] = URL.createObjectURL(pr.blob); } catch (_) {} }
            else b.m.f.push({ n: data.name || pr.name, u: data.url, m: data.mime || pr.mime || mime });
            dirty = true;
          }
        } catch (e) { errBox(String((e && e.message) || e)); }
        finally { const arr = pend[id] || []; const k = arr.findIndex((p) => p.n === f.name); if (k >= 0) arr.splice(k, 1); upN--; renderBlocks(); }
      }
    };
    const pickInput = { img: '#zai-tplm-in-img', file: '#zai-tplm-in-file', aud: '#zai-tplm-in-aud' };
    let pickId = 0;
    Object.keys(pickInput).forEach((k) => $(pickInput[k]).addEventListener('change', (e) => { const inp = e.target, id = pickId; const list = Array.from(inp.files || []); inp.value = ''; addFiles(id, k === 'img' ? 'img' : 'file', list); }));
    // ── Biến { }: chèn tại con trỏ; khi CS chèn mẫu vào chat sẽ thay bằng dữ liệu khách đang mở
    const VARS = ['{tên khách}', '{sđt}', '{tên CS}'];
    const closeVarMenu = () => { const m = ovl.querySelector('.zai-tplm-varmenu'); if (m) m.remove(); };
    const openVarMenu = (btn, i) => {
      closeVarMenu();
      const menu = document.createElement('div'); menu.className = 'zai-tplm-varmenu';
      menu.innerHTML = VARS.map((v) => `<button type="button" data-var="${escHtml(v)}">${escHtml(v)}</button>`).join('');
      const r = btn.getBoundingClientRect(); menu.style.left = Math.round(r.left) + 'px'; menu.style.top = Math.round(r.bottom + 4) + 'px';
      menu.addEventListener('click', (e) => {
        const o = e.target.closest && e.target.closest('[data-var]'); if (!o) return;
        const ta = bx.querySelector(`textarea[data-ta="${i}"]`); if (!ta) return;
        const st = typeof ta.selectionStart === 'number' ? ta.selectionStart : ta.value.length, en = typeof ta.selectionEnd === 'number' ? ta.selectionEnd : st, v = o.dataset.var;
        ta.value = ta.value.slice(0, st) + v + ta.value.slice(en); B[i].text = ta.value; dirty = true; grow(ta); ta.focus(); try { ta.setSelectionRange(st + v.length, st + v.length); } catch (_) {}
        const cnt = bx.querySelector(`[data-cnt="${i}"]`); if (cnt) cnt.textContent = ta.value.length + ' ký tự';
        closeVarMenu(); e.stopPropagation();
      });
      ovl.appendChild(menu);
    };
    ovl.addEventListener('click', (e) => { if (!(e.target.closest && (e.target.closest('.zai-tplm-varmenu') || e.target.closest('[data-tool="var"]')))) closeVarMenu(); });
    bx.addEventListener('click', (e) => {
      const c = e.target.closest && e.target.closest('[data-chev]'), d = e.target.closest && e.target.closest('[data-del]'), tl = e.target.closest && e.target.closest('[data-tool]'), rm = e.target.closest && e.target.closest('[data-rm]');
      if (c) { const i = Number(c.dataset.chev); collapsed[B[i].id] = !collapsed[B[i].id]; renderBlocks(); return; }
      if (d) {
        const i = Number(d.dataset.del), b = B[i];
        if ((b.text.trim() || b.m.i.length || b.m.f.length) && !confirm('Xoá "' + (b.m.k === 'address' ? 'Yêu cầu địa chỉ' : 'Nội dung ' + (i + 1)) + '"?')) return;
        B.splice(i, 1); dirty = true; renderBlocks(); return;
      }
      if (rm) { const [i, kk, j] = rm.dataset.rm.split(':'); const arr = kk === 'i' ? B[Number(i)].m.i : B[Number(i)].m.f; arr.splice(Number(j), 1); dirty = true; renderBlocks(); return; }
      if (tl) {
        const i = Number(tl.dataset.i), kind = tl.dataset.tool;
        if (kind === 'var') { openVarMenu(tl, i); return; }
        pickId = B[i].id; $(pickInput[kind]).click();
      }
    });
    // IMG lỗi tải (Drive/CSP chặn) → thay bằng ô biểu tượng, không để ảnh vỡ
    bx.addEventListener('error', (e) => { const im = e.target; if (im && im.tagName === 'IMG') { const sp = document.createElement('span'); sp.className = 'zai-tplm-th-x'; sp.textContent = '🖼'; im.replaceWith(sp); } }, true);
    // Kéo thả đổi thứ tự khối (kéo ⋮⋮)
    bx.addEventListener('dragstart', (e) => { const g = e.target.closest && e.target.closest('[data-grip]'); if (!g) return; dragFrom = Number(g.dataset.grip); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragFrom)); } catch (_) {} });
    bx.addEventListener('dragover', (e) => { if (dragFrom < 0) return; const b = e.target.closest && e.target.closest('.zai-tplm-blk'); if (!b) return; e.preventDefault(); bx.querySelectorAll('.zai-tplm-blk').forEach((x) => x.classList.toggle('is-over', x === b && Number(b.dataset.i) !== dragFrom)); });
    bx.addEventListener('drop', (e) => {
      if (dragFrom < 0) return; const b = e.target.closest && e.target.closest('.zai-tplm-blk'); if (!b) return; e.preventDefault();
      const to = Number(b.dataset.i), from = dragFrom; dragFrom = -1;
      if (to !== from) { const [m] = B.splice(from, 1); B.splice(to, 0, m); dirty = true; }
      renderBlocks();
    });
    bx.addEventListener('dragend', () => { dragFrom = -1; bx.querySelectorAll('.zai-tplm-blk.is-over').forEach((x) => x.classList.remove('is-over')); });
    $('#zai-tplm-addblk').addEventListener('click', () => { B.push({ id: ++uid, text: '', m: _zaiTplMeta_() }); dirty = true; renderBlocks(); const ta = bx.querySelector(`textarea[data-ta="${B.length - 1}"]`); if (ta) { ta.focus(); ta.scrollIntoView?.({ block: 'nearest' }); } });
    $('#zai-tplm-addaddr').addEventListener('click', () => {
      if (B.some((b) => b.m.k === 'address')) { errBox('Mỗi mẫu chỉ có 1 yêu cầu địa chỉ.'); return; }
      B.push({ id: ++uid, text: ZAI_TPL_ADDR_DEFAULT_, m: _zaiTplMeta_({ k: 'address' }) }); dirty = true; renderBlocks(); errBox('');
      const ta = bx.querySelector(`textarea[data-ta="${B.length - 1}"]`); if (ta) ta.scrollIntoView?.({ block: 'nearest' });
    });
    renderBlocks();

    const close = (force) => {
      if (!force && (dirty || upN > 0) && !confirm('Bỏ nội dung đang soạn?')) return;
      document.removeEventListener('keydown', onKey, true); ovl.remove();
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
    document.addEventListener('keydown', onKey, true); ovl._off = () => document.removeEventListener('keydown', onKey, true);
    $('#zai-tplm-x').addEventListener('click', () => close(false));
    $('#zai-tplm-cancel').addEventListener('click', () => close(false));
    ['#zai-tplm-abbr', '#zai-tplm-title', '#zai-tplm-nhom', '#zai-tplm-product', '#zai-tplm-topic', '#zai-tplm-tags'].forEach((id) => $(id).addEventListener('input', () => { dirty = true; errBox(''); }));

    // Goi y nhom / ten SP tu bang gia + tu nhan nhom khi ten SP khop
    const fillLists = () => {
      const items = _zaiTplCatalog_ || [];
      const nhomVal = $('#zai-tplm-nhom').value.trim();
      const groups = [...new Set(items.map((it) => it.n).filter(Boolean))].sort(_zaiVnSort_);
      $('#zai-tplm-nhom-dl').innerHTML = groups.map((g) => `<option value="${escHtml(g)}"></option>`).join('');
      const pool = nhomVal && groups.indexOf(nhomVal) >= 0 ? items.filter((it) => it.n === nhomVal) : items;
      const nm = {}; pool.forEach((it) => _zaiItemNames_(it).forEach((n) => { const f = zaiFold_(n); if (!nm[f]) nm[f] = n; }));
      $('#zai-tplm-prod-dl').innerHTML = Object.keys(nm).map((f) => nm[f]).sort(_zaiVnSort_).slice(0, 400).map((n) => `<option value="${escHtml(n)}"></option>`).join('');
    };
    const detectGroup = () => {
      const items = _zaiTplCatalog_ || [];
      if (!items.length) return;
      const toks = $('#zai-tplm-product').value.split(/[,;|\n]/).map((x) => zaiFold_(x)).filter(Boolean);
      if (!toks.length) { $('#zai-tplm-hint').textContent = ''; return; }
      const found = new Set(); let matched = 0;
      toks.forEach((tk) => { const g = items.filter((it) => _zaiItemNames_(it).some((n) => zaiFold_(n) === tk)).map((it) => it.n).filter(Boolean); if (g.length) matched++; g.forEach((x) => found.add(x)); });
      const gs = [...found];
      const cur = $('#zai-tplm-nhom').value.trim();
      if (gs.length === 1 && !cur) { $('#zai-tplm-nhom').value = gs[0]; $('#zai-tplm-hint').textContent = '🤖 Đã tự nhận nhóm: ' + gs[0]; }
      else if (gs.length > 1 && !cur) $('#zai-tplm-hint').textContent = '🤖 Sản phẩm thuộc nhiều nhóm (' + gs.slice(0, 3).join(', ') + ') — chọn nhóm ở ô trên nếu muốn.';
      else if (!matched) $('#zai-tplm-hint').textContent = 'Tên này chưa có trong bảng giá — vẫn lưu được, AI sẽ nhận diện theo tên bạn gõ.';
      else $('#zai-tplm-hint').textContent = '';
    };
    zaiEnsureTplCatalog_(() => { if (!document.body.contains(ovl)) return; fillLists(); detectGroup(); });
    $('#zai-tplm-nhom').addEventListener('input', fillLists);
    $('#zai-tplm-product').addEventListener('input', detectGroup);
    $('#zai-tplm-product').addEventListener('change', detectGroup);

    $('#zai-tplm-save').addEventListener('click', () => {
      const nhom = $('#zai-tplm-nhom').value.trim(), product = $('#zai-tplm-product').value.trim(), topic = $('#zai-tplm-topic').value.trim();
      const abbr = $('#zai-tplm-abbr').value.trim();
      if (upN > 0) { errBox('Đang tải tệp lên — đợi xong rồi bấm Lưu.'); return; }
      // Khối rỗng (không chữ, không đính kèm) bỏ; khối CHỈ có đính kèm lưu bằng 1 dòng "\u200b" để content thẳng hàng với extra.blocks
      const outB = [], outM = [];
      B.forEach((b) => {
        const txt = String(b.text || '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
        const has = b.m.i.length > 0 || b.m.f.length > 0;
        if (!txt && !has) return;
        outB.push(txt || '\u200b'); outM.push(b.m);
      });
      const content = zaiBlocksToContent_(outB);
      if (!content) { errBox('Cần nhập nội dung ở ít nhất 1 khối "Nội dung" (hoặc đính kèm ảnh/tệp).'); return; }
      if (/\s/.test(abbr)) { errBox('Viết tắt phải là 1 từ, không có khoảng trắng.'); $('#zai-tplm-abbr').focus(); return; }
      if (!nhom && !product && !topic) { errBox('Chọn nhóm sản phẩm, gõ tên sản phẩm hoặc nhập tình huống để AI biết mẫu này dùng cho đâu.'); return; }
      const title = $('#zai-tplm-title').value.trim() || ((product || nhom || 'Mẫu tư vấn') + (topic ? ' — ' + topic : ''));
      const extra = { blocks: outM.map((m) => ({ k: m.k, i: m.i.slice(), f: m.f.map((f) => ({ n: f.n, u: f.u, m: f.m })) })) };
      const btn = $('#zai-tplm-save');
      btn.disabled = true; btn.innerText = 'Đang lưu...';
      _zaiTplCall_('SAVE_MESSAGE_TEMPLATE', {
        id: t ? t.id : '', title, content, tags: $('#zai-tplm-tags').value.trim(),
        product, nhom, topic, abbr, extra, createdBy: _currentCS || ''
      }).then((resp) => {
        // Server tra status: 'approved' khi admin da dang nhap o Cai dat extension (kem token) -> dung duoc ngay; con lai 'pending' (cho admin duyet).
        if (resp?.ok) { close(true); _zaiTplStatus_(resp.data && resp.data.status === 'approved' ? 'Đã lưu mẫu — dùng được ngay (admin không cần duyệt).' : 'Đã lưu mẫu (chờ duyệt) — admin duyệt xong AI mới học và mọi người dùng như mẫu chuẩn.'); loadMsgTemplatesZai_(); }
        else { btn.disabled = false; btn.innerText = 'Lưu mẫu (chờ duyệt)'; errBox(resp?.error || ZAI_API_ERR); }
      });
    });
    setTimeout(() => { const ta = bx.querySelector('textarea[data-ta="0"]'); if (ta && !t) ta.focus(); else $('#zai-tplm-abbr').focus(); }, 30);
  }
  // <<ZAI-TPLFORM-END>>
  // Tạo/sửa mẫu = CỬA SỔ NỔI nhiều khối "Nội dung" (kéo ⋮⋮, thu gọn, ảnh/tệp/audio, yêu cầu địa chỉ, biến { }) — SINH từ Pancake (zaiTplBlockForm_ ở trên).
  function openTplFormZai_(t) {
    const host = document.getElementById('zai-tpl-form');
    if (!_currentCS) { _zaiTplStatus_('Chọn tên CS của bạn trước (ô tên CS ở trên) để tạo mẫu.'); return; }
    zaiTplBlockForm_(t, host);
  }

  // ── DOANH SO & HOA HONG CUA TOI (GAS action=csStats, GET, chi doc) — y het muc "Doanh so & hoa hong cua toi" cua Pancake AI (quy tac song song) ──
  // Bo loc nhanh giong CRM (hom nay, hom qua, tuan nay/truoc, thang, quy, nam hoac khoang ngay tu chon). So lieu do GAS tinh (cung quy tac Bao cao E o CRM):
  // doanh thu, don >=15tr / <15tr, tong hoa hong, chuong trinh thuong. CS = nick CS dang chon o dau panel (_currentCS).
  async function _zaiFetchCsStats_(cs, dateFrom, dateTo) {
    if (!GAS_URL) return { ok: false, error: 'Chưa cài đặt URL GAS. Nhấn ⚙.' };
    if (!cs) return { ok: false, error: 'Chưa chọn CS.' };
    try {
      const res = await fetch(GAS_URL + (GAS_URL.includes('?') ? '&' : '?') + 'action=csStats&cs=' + encodeURIComponent(cs) +
        '&dateFrom=' + encodeURIComponent(dateFrom || '') + '&dateTo=' + encodeURIComponent(dateTo || ''), { redirect: 'follow' });
      const data = await res.json();
      if (data.error) return _zaiApiErr_('csStats', data.error);
      if (data.ok === false) return _zaiApiErr_('csStats', 'Không tính được số liệu.');
      return { ok: true, data };
    } catch (e) { return _zaiApiErr_("csStats", e && e.message || e); }
  }
  const _ZAI_STATS_RANGES_ = [
    { v: 'today', l: 'Hôm nay' }, { v: 'yesterday', l: 'Hôm qua' }, { v: 'thisWeek', l: 'Tuần này' }, { v: 'lastWeek', l: 'Tuần trước' },
    { v: 'thisMonth', l: 'Tháng này' }, { v: 'lastMonth', l: 'Tháng trước' }, { v: 'thisQuarter', l: 'Quý này' }, { v: 'lastQuarter', l: 'Quý trước' },
    { v: 'thisYear', l: 'Năm này' }, { v: 'lastYear', l: 'Năm trước' }, { v: 'custom', l: 'Tuỳ chỉnh…' } // đủ bộ lọc nhanh theo quy ước README mục 2
  ];
  let _zaiStatsState = { quick: 'thisMonth', from: '', to: '', loading: false, data: null, err: '', req: 0, built: false };
  function _zaiStatsYmd_(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function _zaiStatsQuickRange_(key) {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    const mk = (yy, mm, dd) => new Date(yy, mm, dd);
    const mondayOf = (dt) => { const dow = dt.getDay(); return mk(dt.getFullYear(), dt.getMonth(), dt.getDate() - (dow === 0 ? 6 : dow - 1)); }; // tuần: thứ 2 → CN (giống CRM)
    const r = (a, b) => ({ from: _zaiStatsYmd_(a), to: _zaiStatsYmd_(b) });
    switch (key) {
      case 'today': return r(now, now);
      case 'yesterday': { const y1 = mk(y, m, d - 1); return r(y1, y1); }
      case 'thisWeek': { const mo = mondayOf(now); return r(mo, mk(mo.getFullYear(), mo.getMonth(), mo.getDate() + 6)); }
      case 'lastWeek': { const mo = mondayOf(now), ml = mk(mo.getFullYear(), mo.getMonth(), mo.getDate() - 7); return r(ml, mk(ml.getFullYear(), ml.getMonth(), ml.getDate() + 6)); }
      case 'thisMonth': return r(mk(y, m, 1), mk(y, m + 1, 0));
      case 'lastMonth': return r(mk(y, m - 1, 1), mk(y, m, 0));
      case 'thisQuarter': { const q = Math.floor(m / 3); return r(mk(y, q * 3, 1), mk(y, q * 3 + 3, 0)); }
      case 'lastQuarter': { let q = Math.floor(m / 3) - 1, yy = y; if (q < 0) { q = 3; yy = y - 1; } return r(mk(yy, q * 3, 1), mk(yy, q * 3 + 3, 0)); }
      case 'thisYear': return r(mk(y, 0, 1), mk(y, 11, 31));
      case 'lastYear': return r(mk(y - 1, 0, 1), mk(y - 1, 11, 31));
      default: return null;
    }
  }
  function _zaiStatsMoney_(n) { return Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
  function _zaiStatsDmy_(ymd) { const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(ymd || ''); }

  function initStatsZai_() {
    const body = document.getElementById('zai-stats-body');
    if (!body) return;
    if (!_zaiStatsState.built) {
      _zaiStatsState.built = true;
      const r0 = _zaiStatsQuickRange_(_zaiStatsState.quick);
      _zaiStatsState.from = r0.from; _zaiStatsState.to = r0.to;
      body.innerHTML = `
        <div class="zai-stats-toolbar">
          <select id="zai-stats-quick">${_ZAI_STATS_RANGES_.map((o) => `<option value="${o.v}"${o.v === _zaiStatsState.quick ? ' selected' : ''}>${o.l}</option>`).join('')}</select>
          <input type="date" id="zai-stats-from" value="${_zaiStatsState.from}" title="Từ ngày" />
          <span>→</span>
          <input type="date" id="zai-stats-to" value="${_zaiStatsState.to}" title="Đến ngày" />
          <button type="button" id="zai-stats-go">Xem</button>
        </div>
        <div id="zai-stats-result"></div>`;
      const q = body.querySelector('#zai-stats-quick'), f = body.querySelector('#zai-stats-from'), t = body.querySelector('#zai-stats-to');
      q.addEventListener('change', () => {
        _zaiStatsState.quick = q.value;
        if (q.value !== 'custom') { const r = _zaiStatsQuickRange_(q.value); f.value = _zaiStatsState.from = r.from; t.value = _zaiStatsState.to = r.to; loadStatsZai_(); }
      });
      f.addEventListener('change', () => { _zaiStatsState.from = f.value; _zaiStatsState.quick = 'custom'; q.value = 'custom'; });
      t.addEventListener('change', () => { _zaiStatsState.to = t.value; _zaiStatsState.quick = 'custom'; q.value = 'custom'; });
      body.querySelector('#zai-stats-go').addEventListener('click', loadStatsZai_);
    }
    loadStatsZai_();
  }

  function loadStatsZai_() {
    const cs = _currentCS || '';
    const resEl = document.getElementById('zai-stats-result');
    if (!resEl) return;
    if (!cs) { _zaiStatsState.data = null; resEl.innerHTML = '<div class="zai-stats-note">Chọn "CS đang dùng" ở đầu panel để xem số liệu.</div>'; return; }
    if (!_zaiStatsState.from || !_zaiStatsState.to) { resEl.innerHTML = '<div class="zai-stats-note">Chọn khoảng ngày rồi bấm Xem.</div>'; return; }
    if (_zaiStatsState.from > _zaiStatsState.to) { resEl.innerHTML = '<div class="zai-stats-note zai-stats-err">Ngày bắt đầu phải trước ngày kết thúc.</div>'; return; }
    const req = ++_zaiStatsState.req;
    _zaiStatsState.loading = true;
    resEl.innerHTML = '<div class="zai-stats-note">⏳ Đang tính số liệu... (khoảng ngày rộng có thể mất tới ~1 phút)</div>';
    _zaiFetchCsStats_(cs, _zaiStatsState.from, _zaiStatsState.to).then((resp) => {
      if (req !== _zaiStatsState.req) return; // đã bấm lần khác → bỏ kết quả cũ
      _zaiStatsState.loading = false;
      if (!resp?.ok) {
        _zaiStatsState.data = null;
        resEl.innerHTML = `<div class="zai-stats-note zai-stats-err">⚠️ ${escHtml(resp?.error || ZAI_API_ERR)}</div>`;
        return;
      }
      _zaiStatsState.data = resp.data;
      renderStatsZai_();
    });
  }

  function renderStatsZai_() {
    const resEl = document.getElementById('zai-stats-result');
    const d = _zaiStatsState.data;
    if (!resEl || !d) return;
    const c = d.commission || {}, b = d.bonus || {};
    const card = (label, val, sub) => `<div class="zai-stats-card"><div class="zai-stats-card-l">${label}</div><div class="zai-stats-card-v">${val}</div>${sub ? `<div class="zai-stats-card-s">${sub}</div>` : ''}</div>`;
    let h = `<div class="zai-stats-range">👤 <b>${escHtml(d.cs)}</b> · ${_zaiStatsDmy_(d.from)} → ${_zaiStatsDmy_(d.to)}</div>`;
    h += '<div class="zai-stats-cards">';
    h += card('Tổng số đơn', String(d.totalOrders || 0));
    h += card('Doanh thu', _zaiStatsMoney_(d.revenue));
    h += card('Tỷ lệ chốt', d.closeRate ? d.closeRate.rate + '%' : '—', d.closeRate ? `${d.closeRate.closed} đơn / ${d.closeRate.held} khách` : 'chưa có dữ liệu tương tác');
    h += card('Tổng hoa hồng', _zaiStatsMoney_(c.total), (b.total ? '+ thưởng ' + _zaiStatsMoney_(b.total) : ''));
    h += '</div>';

    // Hoa hồng
    const thrM = Math.round((c.threshold || 15000000) / 1000000);
    h += '<div class="zai-stats-sec">💵 Hoa hồng</div><table class="zai-stats-tbl"><thead><tr><th>Loại đơn</th><th>Đơn</th><th>Doanh thu</th><th>%</th><th>Hoa hồng</th></tr></thead><tbody>';
    h += `<tr><td>Đơn ≥ ${thrM}tr</td><td>${c.ordersAbove15 || 0}</td><td>${_zaiStatsMoney_(c.revenueAbove15)}</td><td>${c.rateAbove15 || 0}%</td><td>${_zaiStatsMoney_(c.commissionAbove15)}</td></tr>`;
    h += `<tr><td>Đơn &lt; ${thrM}tr</td><td>${c.ordersBelow15 || 0}</td><td>${_zaiStatsMoney_(c.revenueBelow15)}</td><td>${c.rateBelow15 || 0}%</td><td>${_zaiStatsMoney_(c.commissionBelow15)}</td></tr>`;
    if (c.ordersChannel) {
      const chs = Object.keys(c.channelBreakdown || {}).map((k) => `${escHtml(k)} ${c.channelBreakdown[k].rate}%`).join(', ');
      h += `<tr><td>Kênh có % riêng${chs ? ` <span class="zai-stats-mut">(${chs})</span>` : ''}</td><td>${c.ordersChannel}</td><td>${_zaiStatsMoney_(c.revenueChannel)}</td><td>—</td><td>${_zaiStatsMoney_(c.commissionChannel)}</td></tr>`;
    }
    h += `<tr class="zai-stats-total"><td colspan="4">Tổng hoa hồng</td><td>${_zaiStatsMoney_(c.total)}</td></tr></tbody></table>`;
    h += `<div class="zai-stats-mut">Nguồn %: ${escHtml(c.sourceAbove15 || '')}${c.sourceBelow15 && c.sourceBelow15 !== c.sourceAbove15 ? ' / ' + escHtml(c.sourceBelow15) : ''}. Doanh thu là phần của bạn (đơn nhiều sale được chia theo đơn gốc / đều).</div>`;

    // Thưởng
    h += `<div class="zai-stats-sec">🏆 Chương trình thưởng · <b>${_zaiStatsMoney_(b.total)}</b></div>`;
    if ((b.items || []).length) {
      h += '<details class="zai-stats-det"><summary>Chi tiết thưởng đã đạt (' + b.items.length + ')</summary><table class="zai-stats-tbl"><tbody>' +
        b.items.map((it) => `<tr><td>${_zaiStatsDmy_(it.date)}</td><td>${escHtml(it.program)}<div class="zai-stats-mut">${escHtml(it.scope)} — ${escHtml(it.detail)}</div></td><td>${_zaiStatsMoney_(it.amount)}</td></tr>`).join('') +
        '</tbody></table></details>';
    } else {
      h += '<div class="zai-stats-mut">Chưa đạt mức thưởng nào trong khoảng này.</div>';
    }
    if ((b.activePrograms || []).length) {
      h += '<details class="zai-stats-det"><summary>Chương trình đang áp dụng (' + b.activePrograms.length + ')</summary>' +
        b.activePrograms.map((p) => `<div class="zai-stats-prog"><b>${escHtml(p.name)}</b>${p.dateFrom || p.dateTo ? ` <span class="zai-stats-mut">(${p.dateFrom ? _zaiStatsDmy_(p.dateFrom) : '…'} → ${p.dateTo ? _zaiStatsDmy_(p.dateTo) : '…'})</span>` : ''}<div class="zai-stats-mut">${escHtml(p.summary || 'Xem chi tiết ở CRM')}</div></div>`).join('') + '</details>';
    }
    h += '<div class="zai-stats-mut" style="margin-top:6px">Số liệu tạm tính theo Pos (đã ghép Base) — đối chiếu kế toán trước khi chi trả. Thưởng theo SP là ước lượng số lượng.</div>';
    if (d.ghepLoi) h += `<div class="zai-stats-note zai-stats-err">⚠️ Lỗi khi đối chiếu Base (đã chia theo Pos): ${escHtml(d.ghepLoi)}</div>`;
    resEl.innerHTML = h;
  }

  // ── TRA CUU KHUYEN MAI (CTKM) — y het muc "Tra cuu khuyen mai" cua Pancake AI (GAS action=ctkmSearch, GET, chi doc, KHONG qua AI) ──
  // Hien nguyen cac cot cua sheet CTKM dang the (khong gia / khong nut them gio hang), kem nhan han su dung va dieu kien KHONG ap dung.
  let _zaiCtkmLoadedOnce = false;
  function _zaiStripVN_(s) {
    return String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  }
  async function doCtkmSearchZai_() {
    const q = (document.getElementById('zai-ctkm-q').value || '').trim();
    const box = document.getElementById('zai-ctkm-result');
    if (!GAS_URL) { box.innerHTML = '<div class="zai-ctkm-loading">Chưa cài đặt URL GAS. Nhấn ⚙.</div>'; return; }
    box.innerHTML = '<div class="zai-ctkm-loading">Đang tìm...</div>';
    try {
      const res = await fetch(GAS_URL + (GAS_URL.includes('?') ? '&' : '?') + 'action=ctkmSearch' + (q ? '&q=' + encodeURIComponent(q) : ''), { redirect: 'follow' });
      const data = await res.json();
      if (data.error) throw new Error(data.error);
      renderCtkmRowsZai_(data.rows || [], q);
    } catch (e) { box.innerHTML = '<div class="zai-ctkm-loading">Lỗi: ' + escHtml(e.message || 'không rõ') + '</div>'; }
  }
  function renderCtkmRowsZai_(rows, q) {
    const box = document.getElementById('zai-ctkm-result');
    if (!rows.length) {
      box.innerHTML = '<div class="zai-ctkm-loading">Không tìm thấy' + (q ? ' cho "' + escHtml(q) + '"' : '') + ' — kiểm tra lại sheet CTKM (cùng file với bảng giá).</div>';
      return;
    }
    box.innerHTML = rows.slice(0, 30).map((row) => {
      const exclKey = row.__ctkmExclusionKey || '';
      const keys = Object.keys(row).filter((k) =>
        row[k] !== '' && row[k] !== null && row[k] !== undefined &&
        _zaiStripVN_(k).trim() !== 'stt' &&
        k.indexOf('__ctkm') !== 0 &&      // bo cac field noi bo (trang thai/ngoai le da tach rieng hien ben duoi)
        k !== exclKey                      // bo trung cot dieu kien loai tru (da hien rieng)
      );
      if (!keys.length) return '';
      // Cot dau tien con lai lam tieu de the, cac cot sau la nhan phu — KHONG doan ten cot (sheet CTKM co the doi ten cot).
      const titleKey = keys[0], restKeys = keys.slice(1);
      const line = (k) => '<span class="zai-ctkm-field"><b>' + escHtml(k) + ':</b> ' + escHtml(row[k]) + '</span>';
      const statusHtml = row.__ctkmStatusLabel
        ? '<div class="zai-ctkm-status' + (row.__ctkmExpired ? ' zai-ctkm-status-expired' : (row.__ctkmUpcoming ? ' zai-ctkm-status-upcoming' : ' zai-ctkm-status-active')) + '">' + escHtml(row.__ctkmStatusLabel) + '</div>'
        : '';
      const exclHtml = row.__ctkmExclusionNote
        ? '<div class="zai-ctkm-excl">⚠️ <b>' + (exclKey ? escHtml(exclKey) : 'Điều kiện không áp dụng') + ':</b> ' + escHtml(row.__ctkmExclusionNote) + '</div>'
        : '';
      return '<div class="zai-ctkm-item' + (row.__ctkmExpired ? ' zai-ctkm-item-expired' : '') + '"><div class="zai-ctkm-title">' + escHtml(String(row[titleKey])) + '</div>' + statusHtml + restKeys.map(line).join(' ') + exclHtml + '</div>';
    }).join('');
  }

  // ── HOI AI VE GIA (van ngan) — y het nut "🤖 Hoi AI" cua Pancake AI (quy tac: tinh nang co o Pancake AI thi Zalo AI cung co) ──
  // GAS action 'priceQa' (POST): gia luon lay tu bang gia DANH_MUC o backend, AI chi dien dat lai ngan gon (toi da ~3 cau). Khong tim thay san pham ->
  // backend KHONG goi AI (tra goi y ten); AI loi -> backend tra danh sach gia chinh xac (aiError). Luon qua GAS (can doc Sheet gia).
  let _zaiPriceAiSeq = 0;
  async function askPriceAiZai_() {
    const q = (document.getElementById('zai-price-q').value || '').trim();
    const box = document.getElementById('zai-price-ai');
    box.style.display = '';
    const note = (t, cls) => '<div class="' + (cls || 'zai-price-ai-txt') + '">' + escHtml(t) + '</div>';
    if (!GAS_URL) { box.innerHTML = note('Chưa cài đặt URL GAS. Nhấn ⚙.'); return; }
    if (!q) {
      box.innerHTML = note('Gõ câu hỏi về giá trước (vd: giá nhẫn bạc trơn size 12).');
      // Nút ở hàng CS (trên cùng) còn ô hỏi nằm thấp hơn trong panel → cuộn tới + đặt con trỏ vào ô hỏi.
      const qi = document.getElementById('zai-price-q'); if (qi) { try { qi.scrollIntoView({block:'center'}); qi.focus(); } catch (e) {} }
      return;
    }
    const seq = ++_zaiPriceAiSeq;
    box.innerHTML = note('🤖 Đang hỏi AI…');
    let d;
    try {
      const res = await fetch(GAS_URL, {method:'POST', body:JSON.stringify({action:'priceQa', q, ...(await _zaiAiTokenField_())}), headers:{'Content-Type':'text/plain'}});
      d = await res.json();
    } catch (e) { if (seq === _zaiPriceAiSeq) box.innerHTML = note('⚠ Không gọi được GAS: ' + e.message, 'zai-price-ai-err'); return; }
    if (seq !== _zaiPriceAiSeq) return;   // da hoi cau khac trong luc cho
    if (!d || d.ok === false || d.error) {
      const err = String((d && (d.error || d.message)) || 'Lỗi GAS không rõ');
      box.innerHTML = note('⚠ ' + (/unknown action|priceQa/i.test(err) ? err + " (GAS chưa lên bản có 'Hỏi AI về giá' — chờ deploy xong rồi thử lại)" : err), 'zai-price-ai-err');
      return;
    }
    if (!d.found) {
      box.innerHTML = note('Chưa tìm thấy sản phẩm khớp rõ trong bảng giá. Gõ rõ TÊN sản phẩm (kèm chất liệu / size nếu có).');
      const sg = (d.suggestions || []).slice(0, 8);
      if (sg.length) {
        const wrap = document.createElement('div'); wrap.className = 'zai-price-ai-foot'; wrap.appendChild(document.createTextNode('Có thể bạn muốn hỏi: '));
        sg.forEach((x) => {   // DOM thay vi innerHTML: escHtml cua Zalo khong escape dau nhay, ten san pham di vao thuoc tinh se hong
          const b = document.createElement('button'); b.type = 'button'; b.className = 'zai-price-ai-chip'; b.textContent = x;
          b.addEventListener('click', () => { document.getElementById('zai-price-q').value = x; askPriceAiZai_(); });
          wrap.appendChild(b); wrap.appendChild(document.createTextNode(' '));
        });
        box.appendChild(wrap);
      }
      return;
    }
    box.innerHTML = note(d.text || '') +
      '<div class="zai-price-ai-foot">Giá lấy từ bảng giá DANH_MUC' + (d.provider ? ' · AI: ' + escHtml(d.provider) : '') + (d.aiError ? ' · ⚠ Lỗi API — hiện danh sách giá gốc' : '') + ' </div>';
    const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'zai-price-ai-chip'; cp.textContent = '📋 Copy';
    cp.addEventListener('click', () => {
      try { navigator.clipboard.writeText(d.text || '').then(() => { cp.textContent = '✓ Đã copy'; }).catch(() => { cp.textContent = 'Không copy được'; }); } catch (e) { cp.textContent = 'Không copy được'; }
    });
    box.lastChild.appendChild(cp);
  }

  // ── GOI Y TIN NHAN THEO SAN PHAM (khong can API key): ghep thu vien mau tin DA DUYET (sheet MessageTemplates — cung nguon voi CRM/Pancake AI)
  // vao danh sach san pham tim duoc. CS xem san pham + tin nhan di kem, bam "Dan vao o chat" (chi DIEN, khong tu gui) hoac Copy.
  let _zaiTplCache = { ts: 0, list: [] };
  let _zaiPickTpls = [];
  function zaiFold_(s) { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim(); }
  async function _zaiLoadTpls_() {
    if (_zaiTplCache.list.length && Date.now() - _zaiTplCache.ts < 60000) return _zaiTplCache.list;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=messageTemplates', {redirect:'follow'});
      const d = await r.json();
      const list = ((d && d.templates) || []).filter(t => t && t.status === 'approved' && String(t.content || '').trim());
      _zaiTplCache = { ts: Date.now(), list };
      return list;
    } catch (e) { return _zaiTplCache.list; }
  }
  // Xep hang mau theo tu khoa (y het CRM tplSearch): san pham 5, chu de 3, tag 3, tieu de 2, noi dung 1; moi tu phai khop >= 1 truong.
  function zaiRankTpls_(list, query) {
    const words = zaiFold_(query).split(' ').filter(Boolean);
    const out = [];
    list.forEach((t, idx) => {
      const f = { nhom: zaiFold_(t.nhom), product: zaiFold_(t.product), topic: zaiFold_(t.topic), tags: zaiFold_(t.tags), title: zaiFold_(t.title), content: zaiFold_(t.content) };
      const parts = String(t.product || '').split(/[,;|\n]/).map(x => zaiFold_(x)).filter(Boolean);
      let score = 0, all = true;
      for (const w of words) {
        let hit = 0;
        if (f.product.indexOf(w) >= 0) hit = Math.max(hit, 5);
        if (f.nhom.indexOf(w) >= 0) hit = Math.max(hit, 4);
        if (f.topic.indexOf(w) >= 0) hit = Math.max(hit, 3);
        if (f.tags.indexOf(w) >= 0) hit = Math.max(hit, 3);
        if (f.title.indexOf(w) >= 0) hit = Math.max(hit, 2);
        if (f.content.indexOf(w) >= 0) hit = Math.max(hit, 1);
        if (!hit) { all = false; break; }
        score += hit;
      }
      if (!all) return;
      if (words.length && parts.indexOf(words.join(' ')) >= 0) score += 3;
      out.push({ t, score, idx });
    });
    out.sort((a, b) => (b.score - a.score) || (a.idx - b.idx));
    return out.map(x => x.t);
  }
  // Mau gan voi 1 dong san pham: 1 trong cac "san pham ap dung" cua mau (>= 3 ky tu) xuat hien trong chu cua dong DANH_MUC.
  function zaiTplsForRow_(row, tpls) {
    const text = zaiFold_(Object.keys(row).map(k => row[k]).join(' '));
    return tpls.filter(t => String(t.product || '').split(/[,;|\n]/).map(x => zaiFold_(x)).filter(x => x.length >= 3).some(p => text.indexOf(p) >= 0));
  }
  function _zaiTplCardHtml_(t) {
    _zaiPickTpls.push(t);
    const i = _zaiPickTpls.length - 1, c = zaiTplText_(t.content);
    return '<div style="margin:4px 0;padding:6px 8px;background:#fff;border:1px solid #bfdbfe;border-radius:6px">' +
      '<div style="font-weight:700;font-size:11.5px;color:#1e3a8a">💬 ' + escHtml(t.title || '') + (t.topic ? ' <span style="font-weight:400;color:#6b7280">· ' + escHtml(t.topic) + '</span>' : '') + '</div>' +
      '<div style="font-size:11.5px;white-space:pre-wrap;margin:3px 0;color:#111827">' + escHtml(c.length > 220 ? c.slice(0, 220) + '…' : c) + '</div>' +
      '<div style="display:flex;gap:6px"><button type="button" class="zai-btn zai-btn-primary zai-btn-sm" data-zai-tpl-fill="' + i + '" title="Điền vào ô chat Zalo (không tự gửi)">↳ Dán vào ô chat</button>' +
      '<button type="button" class="zai-btn zai-btn-secondary zai-btn-sm" data-zai-tpl-copy="' + i + '">📋 Copy</button></div></div>';
  }
  function _zaiFindChatInput_() {
    const SELS = ['[class*="chat-input"] [contenteditable]','[class*="message-input"] [contenteditable]','[class*="input-box"] [contenteditable]','[class*="input-area"] [contenteditable]','[class*="editor"] [contenteditable]','[contenteditable="true"]'];
    for (const sel of SELS) {
      try {
        const el = [...document.querySelectorAll(sel)].find(e => { const r = e.getBoundingClientRect(); return r.height > 20 && r.height < 300 && r.width > 100; });
        if (el) return el;
      } catch (e) {}
    }
    return null;
  }
  // Chi DIEN vao o chat (khong bam Gui) de CS doc lai/sua roi tu gui.
  function fillZaloInput_(text, btn) {
    const flash = (msg) => { if (!btn) return; const old = btn.getAttribute('data-old') || btn.textContent; btn.setAttribute('data-old', old); btn.textContent = msg; setTimeout(() => { btn.textContent = old; }, 1800); };
    const el = _zaiFindChatInput_();
    if (!el) { navigator.clipboard.writeText(text).then(() => flash('✓ Đã copy (không thấy ô chat)')).catch(() => flash('Không dán được')); return; }
    el.focus();
    const sel = window.getSelection(), range = document.createRange();
    range.selectNodeContents(el); sel.removeAllRanges(); sel.addRange(range);
    document.execCommand('delete', false);
    document.execCommand('insertText', false, text);
    el.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
    flash('✓ Đã dán — đọc lại rồi bấm Gửi');
  }
  function _zaiBindTplBtns_(box) {
    box.querySelectorAll('[data-zai-tpl-fill]').forEach(b => b.addEventListener('click', () => { const t = _zaiPickTpls[+b.getAttribute('data-zai-tpl-fill')]; if (t) zaiTplInsert_(t, undefined, b); }));
    box.querySelectorAll('[data-zai-tpl-copy]').forEach(b => b.addEventListener('click', () => {
      const t = _zaiPickTpls[+b.getAttribute('data-zai-tpl-copy')]; if (!t) return;
      const old = b.getAttribute('data-old') || b.textContent; b.setAttribute('data-old', old);
      navigator.clipboard.writeText(zaiTplFill_(zaiTplText_(t.content), zaiTplCtx_())).then(() => { b.textContent = '✅ Đã copy'; setTimeout(() => { b.textContent = old; }, 1200); }).catch(() => { b.textContent = 'Không copy được'; });
    }));
  }

  function renderPriceRowsZai_(rows, q) {
    const box = document.getElementById('zai-price-result');
    if (!rows.length) {
      box.innerHTML = '<div style="color:#1e3a8a;font-size:11.5px;font-style:italic;padding:4px 0">Không tìm thấy sản phẩm' + (q ? ' cho "' + escHtml(q) + '"' : '') + '.</div>';
      return;
    }
    // Y HET Pancake AI (renderPriceRows_, quy tac song song 08-extension-parity): nhan cot gia/ten BO DAU, bo cot STT + "Khoa", gia theo Loai da, gia quy ra DONG,
    // va GOM cac dong CUNG SAN PHAM thanh 1 the (truong chung 1 lan, moi chat lieu 1 dong, moi SIZE 1 dong). Truoc day: nhan cot bang /gia|price/i truc tiep tren tieu de CO DAU
    // ("Giá thường") nen KHONG BAO GIO khop -> gia hien lan trong cac truong khac, la so NGHIN tho ("6350"); MOI DONG SHEET 1 THE lap du Nhom/Ten/Chat lieu (Duyen 21/11/2026).
    const parseK = (v) => parseFloat(String(v).replace(/[^\d.]/g, '')) || 0;
    const isPriceKey = (k) => /gia|price/.test(zaiFold_(k));
    const isHiddenKey = (k) => { const s = zaiFold_(k); return s === 'stt' || s.indexOf('khoa') === 0; };
    const line = (row, k) => '<span class="zai-price-field"><b>' + escHtml(k) + ':</b> ' + escHtml(row[k]) + '</span>';
    const info = (row, idx) => {
      const keys = Object.keys(row).filter((k) => row[k] !== '' && row[k] !== null && row[k] !== undefined);
      const priceKeys = keys.filter(isPriceKey);
      const otherKeys = keys.filter((k) => !isPriceKey(k) && !isHiddenKey(k));
      // Ten san pham: uu tien "ten san pham" roi "ten thuong mai" (giong GAS _priceFieldPick_); khong co -> cot dau (nhung KHONG gom theo cot do)
      const nameKeyMatched = otherKeys.find((k) => /ten\s*san\s*pham/.test(zaiFold_(k))) || otherKeys.find((k) => /ten\s*thuong\s*mai/.test(zaiFold_(k))) || '';
      const nameKey = nameKeyMatched || otherKeys[0] || '';
      const name = nameKey ? String(row[nameKey]) : '';
      const shownKeys = otherKeys.filter((k) => !(k !== nameKey && String(row[k]).trim() === name.trim() && /ten/.test(zaiFold_(k))));
      const chatLieuKey = otherKeys.find((k) => zaiFold_(k).indexOf('chat lieu') !== -1);
      const sizeKey = otherKeys.find((k) => { const s = zaiFold_(k); return s.indexOf('size') !== -1 || s.indexOf('kieu') !== -1; });
      const mauKey = otherKeys.find((k) => { const s = zaiFold_(k); return s === 'mau' || s === 'mau sac' || /(^|\s)mau($|\s)/.test(s); });
      const noteKey = otherKeys.filter((k) => k !== nameKey).map((k) => k + ': ' + row[k]).join(', ');
      const stoneKey = (kw) => priceKeys.find((k) => zaiFold_(k).indexOf(kw) !== -1);
      const defaultKey = priceKeys.find((k) => { const s = zaiFold_(k); return s.indexOf('saphia') === -1 && s.indexOf('ruby') === -1; });
      let chosenKey = defaultKey || priceKeys[0] || '', priceLabel = 'Giá thường', fallbackNote = '';
      if (_zaiStonePref === 'RUBY' || _zaiStonePref === 'SAPHIA') {
        const sk = stoneKey(_zaiStonePref.toLowerCase());
        if (sk) { chosenKey = sk; priceLabel = 'Giá ' + _zaiStonePref; }
        else fallbackNote = ' (không có giá riêng cho ' + _zaiStonePref + ', đang dùng giá thường)';
      }
      const priceNum = chosenKey ? parseK(row[chosenKey]) * 1000 : 0;   // cot gia ghi theo NGHIN d (7950 = 7.950.000d)
      const priceText = chosenKey ? (priceNum ? priceNum.toLocaleString('vi-VN') + 'đ' : String(row[chosenKey])) : '';
      // Nut "+ Them" (y het Pancake renderPriceRows_): moi nut mang data-* cua DUNG dong sheet -> addToCartZai_ (gio hang Zalo o khoi rieng #zai-cart-section, hien o ca 2 che do).
      // DUNG escAttrZai_ (escHtml cua Zalo KHONG escape dau nhay -> ten/ghi chu co dau " se pha thuoc tinh).
      const noteFull = noteKey + (chosenKey ? (noteKey ? ' · ' : '') + 'Loại giá: ' + priceLabel : '');
      const addBtn = '<button type="button" class="zai-price-addbtn" data-name="' + escAttrZai_(name || ('Sản phẩm ' + (idx + 1))) + '" data-note="' + escAttrZai_(noteFull) + '" data-price="' + priceNum +
        '" data-chatlieu="' + escAttrZai_(chatLieuKey ? row[chatLieuKey] : '') + '" data-mausac="' + escAttrZai_(mauKey ? row[mauKey] : '') + '" data-size="' + escAttrZai_(sizeKey ? row[sizeKey] : '') + '">' + (chosenKey ? '+ Thêm' : '+ Thêm (chưa có giá)') + '</button>';
      return { row, name, hasName: !!nameKeyMatched, shownKeys, chatLieuKey, sizeKey, priceText, priceLabel, fallbackNote, hasPrice: !!chosenKey, addBtn };
    };
    const singleHtml = (it) => '<div class="zai-price-item">' + it.shownKeys.map((k) => line(it.row, k)).join(' ') +
      (it.hasPrice ? '<div class="zai-price-amount"><span class="zai-price-field"><b>' + escHtml(it.priceLabel) + ':</b> ' + escHtml(it.priceText) + escHtml(it.fallbackNote) + '</span></div>' : '') +
      '<div class="zai-price-addrow">' + it.addBtn + '</div></div>';
    const groupHtml = (g) => {
      const f0 = g[0], skip = {}; [f0.sizeKey, f0.chatLieuKey].forEach((k) => { if (k) skip[k] = 1; });
      const val = (it, k) => (it.row[k] == null ? '' : String(it.row[k]).trim());
      const common = f0.shownKeys.filter((k) => !skip[k] && g.every((it) => val(it, k) === val(f0, k)));
      const isCommon = {}; common.forEach((k) => { isCommon[k] = 1; });
      const varyKeys = []; g.forEach((it) => it.shownKeys.forEach((k) => { if (!skip[k] && !isCommon[k] && varyKeys.indexOf(k) === -1) varyKeys.push(k); }));
      const matOf = (it) => (it.chatLieuKey ? String(it.row[it.chatLieuKey] == null ? '' : it.row[it.chatLieuKey]).replace(/\s*\n+\s*/g, ' · ').trim() : '');
      const mats = []; let last = null;
      g.forEach((it) => {   // o chat lieu TRONG = cung chat lieu dong tren (sheet hay GOP O)
        const m = matOf(it);
        let mg = (!m && last) ? last : mats.find((x) => zaiFold_(x.mat) === zaiFold_(m));
        if (!mg) { mg = { mat: m, items: [] }; mats.push(mg); }
        mg.items.push(it); last = mg;
      });
      const varHtml = (it) => {
        let size = it.sizeKey ? val(it, it.sizeKey) : '';
        if (/^\d+([.,]\d+)?$/.test(size)) size = 'Size ' + size;
        const extra = varyKeys.map((k) => (val(it, k) ? k + ': ' + val(it, k) : '')).filter(Boolean).join(', ');
        const price = it.hasPrice ? escHtml(it.priceText) + (it.fallbackNote ? '<small>' + escHtml(it.fallbackNote) + '</small>' : '') : '<i>chưa có giá</i>';
        return '<div class="zai-price-var"><span class="zai-price-vlabel">' + escHtml(size) + (extra ? ' <small>(' + escHtml(extra) + ')</small>' : '') + '</span><span class="zai-price-vprice">' + price + '</span>' + it.addBtn + '</div>';
      };
      const kind = g.some((it) => it.priceLabel !== 'Giá thường') ? '<div class="zai-price-kind"><b>Loại giá:</b> ' + escHtml(f0.priceLabel) + '</div>' : '';
      return '<div class="zai-price-item zai-price-group">' + common.map((k) => line(f0.row, k)).join(' ') + kind +
        mats.map((mg) => (mg.mat ? '<div class="zai-price-mat"><b>' + escHtml('Chất liệu') + ':</b> ' + escHtml(mg.mat) + '</div>' : '') + mg.items.map(varHtml).join('')).join('') + '</div>';
    };
    const groups = [], byName = {};
    rows.slice(0, 30).map((r, i) => info(r, i)).forEach((it) => {
      const key = it.hasName ? zaiFold_(it.name) : '';
      if (key && byName[key]) byName[key].push(it); else { const g = [it]; groups.push(g); if (key) byName[key] = g; }
    });
    box.innerHTML = groups.map((g) => (g.length === 1 ? singleHtml(g[0]) : groupHtml(g))).join('');
    box.querySelectorAll('.zai-price-addbtn').forEach((btn) => btn.addEventListener('click', () => {
      addToCartZai_({ name: btn.dataset.name, note: btn.dataset.note, price: Number(btn.dataset.price) || 0, chatLieu: btn.dataset.chatlieu || '', mauSac: btn.dataset.mausac || '', size: btn.dataset.size || '', qty: 1 });
    }));
  }

  // Nguồn dữ liệu thứ 3 "CSKH-Duyên" (khách VIP/SPV): GAS 'lookup' trả thêm d.cskh = các dòng của SĐT này. Lưu riêng theo SĐT
  // (không nhét vào _lookupCache/_currentCustData để khỏi sửa mọi chỗ dựng cache). Hiện ở thẻ khách; GAS không trả CCCD/MST cá nhân.
  const _cskhCache = {};
  function _cskhHtml_(rows) {
    if (!rows || !rows.length) return '';
    const L = [['staff','NV phụ trách'],['codeOrig','Mã KH'],['codeOther','Mã KH khác'],['internal','Nội bộ'],['birthday','Sinh nhật'],['gender','Giới tính'],
      ['address','Địa chỉ'],['email','Email'],['company','Công ty'],['taxCompany','MST công ty'],['debt','Công nợ'],['source','Nguồn'],['note','Ghi chú']];
    const badge = t => `<span style="background:#7c3aed;color:#fff;border-radius:8px;padding:0 6px;font-size:10px">${escHtml(t)}</span>`;
    return `<div style="margin:6px 0;padding:6px 8px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:6px;font-size:11.5px">` +
      `<div style="font-weight:700;color:#5b21b6;margin-bottom:2px">🗂 CSKH-Duyên${rows.length>1?` (${rows.length} dòng trùng SĐT)`:''}</div>` +
      rows.map(r => (r.name ? `<div style="font-weight:600">${escHtml(r.name)}${r.tier?' '+badge(r.tier):''}</div>` : (r.tier ? `<div>${badge(r.tier)}</div>` : '')) +
        L.filter(x => r[x[0]]).map(x => `<div><span style="color:#6b7280">${x[1]}:</span> ${escHtml(r[x[0]])}</div>`).join('')
      ).join('<hr style="border:none;border-top:1px dashed #ddd6fe;margin:4px 0">') + `</div>`;
  }

  async function doLookup() {
    const raw = (document.getElementById('zai-phone-input').value||'').trim();
    if (!raw) { showError('Vui lòng nhập số điện thoại.'); return; }
    hideError();
    const phone = normPhone(raw);
    const area   = document.getElementById('zai-cust-area');
    const updSec = document.getElementById('zai-update-section');
    updSec.style.display = 'block'; // luon hien muc cap nhat
    _currentCustData = null;
    renderPhoneCandidates_(phone);

    if (!GAS_URL) { showError('Chưa cài URL GAS. Nhấn ⚙.'); area.innerHTML=''; return; }

    const hit = _lookupCache[phone];
    if (hit && Date.now() - hit.ts < LOOKUP_TTL) {
      if (!hit.orders.length && !hit.care && !(_cskhCache[phone]||[]).length) { showNotFoundWithForm_(area, updSec, phone, raw); _syncZaloStatusForOpenChat(phone, false); }
      else { renderCard_(area, updSec, phone, raw, hit.care, hit.orders); _syncZaloStatusForOpenChat(phone, true); }
      // Hien ngay du lieu cache cho nhanh, nhung LUON kiem tra lai server ngam —
      // tranh truong hop Sasum vua duoc cap nhat (tu appweb hoac may khac) trong
      // luc cache con "moi" (TTL 5 phut) ma CS lai khong thay gi doi.
      _revalidateFromServer_(phone);
      return;
    }

    area.innerHTML = '<div class="zai-loading"><div class="zai-spinner"></div>Đang tra cứu...</div>';

    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(
        GAS_URL + sep + 'action=lookup&phone=' + encodeURIComponent(phone),
        {redirect:'follow'}
      );
      const d = await r.json();
      if (d.error) throw new Error(d.error);

      const orders = (d.orders||[]).slice().sort((a,b) => parseDate_(b.date)-parseDate_(a.date));
      _lookupCache[phone] = {care: d.care||null, orders, ts: Date.now()};
      _cskhCache[phone] = d.cskh || [];

      if (!orders.length && !d.care && !_cskhCache[phone].length) {
        showNotFoundWithForm_(area, updSec, phone, raw);
        _syncZaloStatusForOpenChat(phone, false);
      } else {
        renderCard_(area, updSec, phone, raw, d.care||null, orders);
        _syncZaloStatusForOpenChat(phone, true);
      }
    } catch(e) {
      area.innerHTML = '';
      showError('Lỗi tra cứu: ' + e.message);
      showNotFoundWithForm_(area, updSec, phone, raw);
    }
  }

  function showNotFoundWithForm_(area, updSec, phone, raw) {
    area.innerHTML = `<div class="zai-not-found">⚠️ <strong>${escHtml(raw)}</strong> chưa có trong hệ thống.<br><small>Nhập Tên khách hàng bên dưới rồi lưu để thêm mới.</small></div>`;
    _currentCustData = {phone, name: raw, care: null, orders: []};
    _lastServerCare  = {};
    updSec.style.display = 'block';
    clearForm_();
    const nameEl = document.getElementById('zai-name-input');
    if (nameEl) nameEl.value = '';
    const tagEl = document.getElementById('zai-new-tag');
    if (tagEl) tagEl.style.display = 'block';
    _updatePerPhoneToggleUI_(phone);
  }

  function clearForm_() {
    ['zai-status-sel','zai-zalo-sel','zai-hen-date','zai-hen-note','zai-note-new']
      .forEach(id => { const el=document.getElementById(id); if(el) el.value=''; });
    const csSel = document.getElementById('zai-cs-sel');
    if (csSel) csSel.value = _currentCS || '';
    const nzF = document.getElementById('zai-nz-form-sel');
    if (nzF) nzF.value = _currentZaloNick || '';
    const rawEl = document.getElementById('zai-note-raw');
    if (rawEl) rawEl.value = '';
    renderNoteHistory_('');
  }

  // Phat hien cac dong "mat 3 so 0" (VD 708 thay vi 708.000) trong danh sach don cua 1
  // khach: gom nhom theo ngay+san pham+chi tiet san pham, neu 2 dong lech nhau DUNG 1000
  // lan thi danh dau dong GIA TRI NHO HON (dong loi) de hien nut × xoa nhanh ben canh so
  // tien. Can sheet+rowIndex (server tra ve tu readOrdersByPhone_) de xoa dung dong.
  function _dupRevenueFlags_(orders) {
    const groups = {};
    orders.forEach(o => {
      if (!o.sheet || !o.rowIndex) return;
      const key = String(o.date) + '|' + String(o.product||'').trim().toLowerCase() + '|' + String(o.productDetail||'').trim().toLowerCase();
      (groups[key] = groups[key] || []).push(o);
    });
    const flags = {};
    Object.values(groups).forEach(g => {
      if (g.length < 2) return;
      g.forEach(a => {
        const ra = Number(a.revenue) || 0;
        g.forEach(b => {
          if (a === b) return;
          const rb = Number(b.revenue) || 0;
          if (ra > 0 && rb > 0 && ra !== rb && rb === ra * 1000) {
            flags[a.sheet + '|' + a.rowIndex] = { correct: rb }; // a la dong loi (nho hon), b la dong dung
          }
        });
      });
    });
    return flags;
  }

  // Ve danh sach don: mac dinh 3 don gan nhat, "Xem thêm" de mo rong toan bo lich su don
  // (dang cuon, scrollable). Don bi nghi mat 3 so 0 co nut × ben canh so tien de xoa nhanh.
  function _renderOrderListHtml_(orders, expanded, dupFlags) {
    if (!orders.length) return '';
    const list = expanded ? orders : orders.slice(0, 3);
    const rowsHtml = list.map(o => {
      const d = fmtDate_(o.date);
      const rev = o.revenue ? Number(o.revenue).toLocaleString('vi-VN')+'đ' : '';
      const sp  = (o.product||'') + (o.productDetail?' — '+o.productDetail:'');
      const key  = (o.sheet && o.rowIndex) ? (o.sheet+'|'+o.rowIndex) : '';
      const flag = key && dupFlags[key];
      const xBtn = flag
        ? `<button type="button" class="zai-order-x" data-sheet="${escHtml(o.sheet)}" data-row="${o.rowIndex}" data-label="${escHtml(d+' | '+rev+' | '+sp)}" title="Nghi trùng, thiếu 3 số 0 (đúng phải là ${flag.correct.toLocaleString('vi-VN')}đ) — bấm để xóa" style="margin-left:6px;color:#dc2626;border:none;background:none;cursor:pointer;font-weight:700;padding:0 4px;font-size:13px">×</button>`
        : '';
      return `<div style="padding:2px 0">• <b>${d}</b> | ${rev}${xBtn}<br>&nbsp;&nbsp;${escHtml(sp)}</div>`;
    }).join('');
    const body = expanded
      ? `<div style="max-height:240px;overflow-y:auto;border:1px solid #e5e7eb;border-radius:6px;padding:4px 6px;margin-top:4px">${rowsHtml}</div>`
      : rowsHtml;
    const toggle = orders.length > 3
      ? `<button type="button" class="zai-btn zai-btn-ghost zai-btn-sm zai-orders-toggle" style="margin-top:4px">${expanded ? 'Thu gọn ▲' : 'Xem thêm '+(orders.length-3)+' đơn ▾'}</button>`
      : '';
    return `<strong>Đơn gần nhất:</strong><br>${body}${toggle}`;
  }

  // Xoa 1 dong don le (dung cho nut × ben canh so tien) — xac nhan truoc, xoa thang tren
  // Sheet (chinh la Sasum) roi lam moi lai the tu server de dam bao da dong bo.
  async function _zaiDeleteOneOrder_(phone, sheet, rowIndex, label) {
    // 4c-3: da go code xoa don khoi extension (chi admin xoa/sua don tren web CRM).
    alert('Chi admin xoa/sua don tren web CRM.');
  }

  // Chi ve lai khung the thong tin (doc, an toan de goi lai khi poll ma khong lam mat du lieu CS dang go)
  // Chip hiển thị giá trị các trường tự tạo (admin thêm) có dữ liệu — hiện cạnh chip có sẵn
  function _customFieldChips_zai(care) {
    if (!CUSTOM_FIELDS.length || !care || !care.custom) return '';
    return CUSTOM_FIELDS.map(f => {
      const v = care.custom[f.id];
      return v ? `<span class="zai-chip">🏷 ${escHtml(f.label)}: ${escHtml(v)}</span>` : '';
    }).join('');
  }
  function renderCustCard_(area, phone, raw, care, orders) {
    const cskhRows = _cskhCache[phone] || [];
    const name   = orders.length ? (orders[0].name||raw) : (care&&care.name || (cskhRows[0] && cskhRows[0].name) || raw);
    const prods  = [...new Set(orders.map(o=>o.product).filter(Boolean))].join(', ');
    const totRev = orders.reduce((s,o)=>s+(parseFloat(o.revenue)||0),0);
    let expanded = false;

    area.innerHTML = `
      <div class="zai-card">
        <div class="zai-card-name">${escHtml(name)} <span style="font-size:11px;font-weight:400;color:#9ca3af">${escHtml(raw)}</span></div>
        <div class="zai-chips">
          ${orders.length ? `<span class="zai-chip">📦 ${orders.length} đơn</span>` : ''}
          ${totRev ? `<span class="zai-chip">💰 ${Math.round(totRev/1000)}K</span>` : ''}
          ${prods ? `<span class="zai-chip">🏷 ${escHtml(prods)}</span>` : ''}
          ${care&&care.status ? `<span class="zai-chip">📋 ${escHtml(care.status)}</span>` : ''}
          ${care&&care.zalo  ? `<span class="zai-chip">💬 ${escHtml(care.zalo)}</span>` : ''}
          ${care&&care.cs    ? `<span class="zai-chip">👤 ${escHtml(care.cs)}</span>` : ''}
          ${care&&care.schedHen ? `<span class="zai-chip">📅 ${fmtDate_(care.schedHen)}</span>` : ''}
          ${_customFieldChips_zai(care)}
        </div>
        ${care&&care.note ? `<div class="zai-card-note">📝 ${escHtml(_latestNoteText_(care.note))}</div>` : ''}
        ${_cskhHtml_(cskhRows)}
        <div class="zai-card-orders" id="zai-orders-box"></div>
        ${(ZAI_CAN_DELETE_ORDERS && orders.length > 1) ? `<button type="button" class="zai-btn zai-btn-ghost zai-btn-sm zai-dup-btn" style="margin-top:6px;color:#dc2626" title="Kiểm tra & xóa đơn hàng bị trùng (cùng tháng + doanh thu) của khách này">🗑️ Kiểm tra đơn trùng</button>` : ''}
      </div>`;

    const dupBtn = area.querySelector('.zai-dup-btn');
    if (dupBtn) dupBtn.onclick = () => zaiCheckDuplicates_(phone);

    const dupFlags  = _dupRevenueFlags_(orders);
    const ordersBox = area.querySelector('#zai-orders-box');
    function paintOrders() {
      if (!ordersBox) return;
      ordersBox.innerHTML = _renderOrderListHtml_(orders, expanded, dupFlags);
      const toggleBtn = ordersBox.querySelector('.zai-orders-toggle');
      if (toggleBtn) toggleBtn.onclick = () => { expanded = !expanded; paintOrders(); };
      ordersBox.querySelectorAll('.zai-order-x').forEach(btn => {
        if (!ZAI_CAN_DELETE_ORDERS) { btn.remove(); return; }
        btn.onclick = () => _zaiDeleteOneOrder_(phone, btn.dataset.sheet, Number(btn.dataset.row), btn.dataset.label);
      });
    }
    paintOrders();
    return name;
  }

  function renderCard_(area, updSec, phone, raw, care, orders) {
    const name = renderCustCard_(area, phone, raw, care, orders);
    _currentCustData = {phone, name, care, orders};
    _lastServerCare  = care || {}; // baseline moi de so sanh khi poll (phat hien CS dang sua field nao)

    updSec.style.display = 'block';
    // Da co CareData hoac don hang -> khong phai khach moi, an nhan canh bao va nap dung
    // ten that da luu (KHONG fallback ve so dien thoai, tranh CS luu nham SDT lam ten).
    const tagEl = document.getElementById('zai-new-tag');
    if (tagEl) tagEl.style.display = 'none';
    const nameEl = document.getElementById('zai-name-input');
    if (nameEl) nameEl.value = (orders.length ? orders[0].name : '') || (care && care.name) || ((_cskhCache[phone]||[])[0] || {}).name || '';
    document.getElementById('zai-status-sel').value = care&&care.status||'';
    document.getElementById('zai-zalo-sel').value   = care&&care.zalo||'';
    // CS chăm sóc: đồng bộ từ server (care.cs), fallback nếu không có từ server thì dùng _currentCS
    document.getElementById('zai-cs-sel').value     = care&&care.cs || _currentCS || '';
    const nzF = document.getElementById('zai-nz-form-sel');
    if (nzF) nzF.value = _currentZaloNick || '';
    document.getElementById('zai-hen-date').value   = care&&care.schedHen ? toInputDate_(care.schedHen) : '';
    document.getElementById('zai-hen-note').value   = care&&care.schedHenNote||'';
    document.getElementById('zai-kh-status-sel').value = care&&care.khStatus||'';
    setBirthdayFields_(care&&care.birthday||'');
    // Truong tu tao: ve lai select giu dung gia tri da luu cua khach nay
    renderCustomFieldSelects_zai((care && care.custom) || {});
    // Ghi chú CS: đọc dữ liệu (đồng bộ 2 chiều với Sasum, cùng định dạng JSON [{text,user,time}])
    const noteNewEl = document.getElementById('zai-note-new');
    if (noteNewEl) noteNewEl.value = '';
    const rawEl = document.getElementById('zai-note-raw');
    const noteRaw = (care && care.note) || '';
    if (rawEl) rawEl.value = noteRaw;
    renderNoteHistory_(noteRaw);
    _updatePerPhoneToggleUI_(phone);
  }

  // ── ĐỒNG BỘ GẦN-TỨC-THỜI (polling) ──
  // Cu moi POLL_INTERVAL_MS, neu panel dang mo va co khach dang xem, kiem tra GAS
  // xem co ai vua luu thay doi (tu Sasum hoac tu Zalo AI o may khac) khong. Neu co,
  // cap nhat lai the thong tin + cac field CHUA duoc CS tu sua (tranh ghi de luc dang go).
  async function pollCareTick_() {
    if (_pollInFlight) return;
    if (!GAS_URL || !_currentCustData || !_currentCustData.phone) return;
    const panel = document.getElementById('ome-zai-panel');
    if (!panel || !panel.classList.contains('open')) return;
    if (typeof document.visibilityState === 'string' && document.visibilityState !== 'visible') return;
    _pollInFlight = true;
    const phone = _currentCustData.phone;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=lookup&phone=' + encodeURIComponent(phone) + '&_ts=' + Date.now(), {redirect:'follow'});
      const d = await r.json();
      if (d.error) return;
      if (!_currentCustData || _currentCustData.phone !== phone) return; // CS da chuyen sang khach khac trong luc cho fetch
      const newCare   = d.care || null;
      const newOrders = (d.orders||[]).slice().sort((a,b) => parseDate_(b.date)-parseDate_(a.date));
      // FIX: truoc day chi so sanh cot 'updated' de phat hien thay doi. Nhung neu ai do
      // sua/xoa truc tiep tren Google Sheet (vd xoa lich hen bang tay), cot 'updated' KHONG
      // duoc dong bo lai (no chi duoc ghi khi luu qua script/app) -> poll khong thay 'thay doi'
      // gi ca -> cache cu (con lich hen) khong duoc lam moi -> lan CS luu tiep theo se ghi de
      // lai gia tri cu tu cache len sheet, "hoi sinh" lai lich hen vua xoa tay.
      // Sua: so sanh truc tiep cac truong quan trong (dac biet schedHen/schedHenNote) thay vi
      // chi dua vao 'updated'.
      const CMP_FIELDS = ['status','zalo','cs','note','schedules','schedGoi','schedGoiNote',
        'schedSP','schedSPNote','schedCS','schedCSNote','schedHen','schedHenNote',
        'khStatus','birthday'];
      const base = _lastServerCare || {};
      const cur  = newCare || {};
      const fieldsChanged = CMP_FIELDS.some(k => (base[k]||'') !== (cur[k]||''));
      const changed = fieldsChanged || newOrders.length !== (_currentCustData.orders||[]).length;
      if (!changed) return;
      applyPolledCare_(phone, newCare, newOrders);
    } catch(e) { /* im lang, thu lai lan poll sau */ }
    finally { _pollInFlight = false; }
  }

  function applyPolledCare_(phone, newCare, newOrders) {
    const area = document.getElementById('zai-cust-area');
    const raw  = (document.getElementById('zai-phone-input') && document.getElementById('zai-phone-input').value) || phone;
    if (area) renderCustCard_(area, phone, raw, newCare, newOrders);

    const baseline = _lastServerCare || {};
    const c = newCare || {};

    // Field don gian: chi tu dong cap nhat neu CS CHUA sua (gia tri hien tai == baseline cu)
    function syncField(id, key) {
      const el = document.getElementById(id); if (!el) return;
      const baseVal = baseline[key] || '';
      if ((el.value||'') === baseVal) el.value = c[key] || '';
    }
    syncField('zai-status-sel','status');
    syncField('zai-zalo-sel','zalo');
    syncField('zai-kh-status-sel','khStatus');
    syncField('zai-hen-note','schedHenNote');
    // Ngày sinh/năm sinh: so với baseline theo giá trị hiệu lực (ngày đầy đủ hoặc chỉ năm), chỉ ghi đè nếu CS chưa sửa
    if (readBirthdayValue_() === String(baseline.birthday || '').trim()) setBirthdayFields_(c.birthday || '');
    const henDateEl = document.getElementById('zai-hen-date');
    if (henDateEl) {
      const baseHen = baseline.schedHen ? toInputDate_(baseline.schedHen) : '';
      if ((henDateEl.value||'') === baseHen) henDateEl.value = c.schedHen ? toInputDate_(c.schedHen) : '';
    }

    // Ghi chú: giữ lại các mục CS vừa bấm "+" nhưng CHƯA lưu (pending), rồi ghép với bản mới nhất từ server
    const rawEl = document.getElementById('zai-note-raw');
    if (rawEl) {
      const localArr  = _parseNotes(rawEl.value);
      const baseArr   = _parseNotes(baseline.note || '');
      const serverArr = _parseNotes(c.note || '');
      const baseKeys  = new Set(baseArr.map(n => JSON.stringify(n)));
      const pendingLocal = localArr.filter(n => !baseKeys.has(JSON.stringify(n)));
      const merged = pendingLocal.concat(serverArr);
      rawEl.value = _notesToStr(merged);
      renderNoteHistory_(rawEl.value);
    }

    _currentCustData.care   = c;
    _currentCustData.orders = newOrders;
    _lastServerCare = c;
    _lookupCache[phone] = {care: c, orders: newOrders, ts: Date.now()};
    showMsg('zai-save-status', '🔄 Vừa đồng bộ dữ liệu mới từ CRM', 2500);
  }

  function startCarePoll_() {
    if (_carePollStarted) return;
    _carePollStarted = true;
    setInterval(pollCareTick_, POLL_INTERVAL_MS);
  }

  // ── SAVE STATUS ──
  async function doSaveStatus() {
    if (!_currentCustData) { showError('Chưa tra cứu khách nào.'); return; }
    if (!GAS_URL) { showError('Chưa cài đặt URL GAS.'); return; }
    const status  = document.getElementById('zai-status-sel').value;
    const zalo    = document.getElementById('zai-zalo-sel').value;
    // CS chăm sóc luôn = CS đang chọn ở thanh trên (mục 1), đồng bộ 2 chiều với Sasum
    const cs      = _currentCS || '';
    const henDate = document.getElementById('zai-hen-date').value;
    const henNote = document.getElementById('zai-hen-note').value.trim();
    const care    = (_currentCustData && _currentCustData.care) || null;
    const orders  = (_currentCustData && _currentCustData.orders) || [];
    // Khách MỚI (nguồn "Chăm sóc"): chưa từng có CareData lẫn đơn hàng nào — bắt buộc nhập tên
    // trước khi lưu, và sau khi lưu sẽ ghi thêm 1 dòng vào sheet riêng "KH Chăm sóc mới"
    // (Báo cáo D, KHÔNG gộp báo cáo doanh số A/B/C) — giống hệt luồng bên Pancake AI.
    const isNewCustomer = !care && !orders.length;
    const nameEl  = document.getElementById('zai-name-input');
    const liveName = nameEl ? nameEl.value.trim() : '';
    if (isNewCustomer && !liveName) { showError('Khách mới — vui lòng nhập tên khách hàng trước khi lưu.'); return; }
    // Ghi chú CS: dang JSON [{text,user,time}] giong Sasum, da duoc build san qua nut "+"
    const rawEl   = document.getElementById('zai-note-raw');
    const note    = (rawEl ? rawEl.value : '') || (care && care.note) || '';
    const btn    = document.getElementById('zai-save-btn');
    btn.disabled = true; btn.textContent = 'Đang lưu...';
    try {
      const c = care||{};
      const birthday = readBirthdayValue_();
      const row = {
        phone:_currentCustData.phone, status:status||c.status||'',
        zalo:zalo||c.zalo||'', cs:cs||c.cs||'', note,
        schedules:c.schedules||'', schedGoi:c.schedGoi||'', schedGoiNote:c.schedGoiNote||'',
        schedSP:c.schedSP||'', schedSPNote:c.schedSPNote||'',
        schedCS:c.schedCS||'', schedCSNote:c.schedCSNote||'',
        schedHen:henDate||c.schedHen||'', schedHenNote:henNote||c.schedHenNote||'',
        khStatus: document.getElementById('zai-kh-status-sel').value || (c.khStatus||''),
        birthday: birthday || c.birthday || '',
        name: liveName || c.name || '',
        // Truong tu tao (admin them ben app web chinh) — thu thap gia tri dang chon tren form
        custom: collectCustomFieldValues_zai(c.custom || {}),
        nickZalos: (() => {
          const existing = c.nickZalos || [];
          if (_currentZaloNick && !existing.includes(_currentZaloNick)) return [...existing, _currentZaloNick];
          return existing;
        })()
      };
      const res = await fetch(GAS_URL, {method:'POST', body:JSON.stringify({action:'saveSingle',row}), headers:{'Content-Type':'text/plain'}});
      const d = await res.json();
      if (d.ok) {
        // Khách MỚI — ghi thêm vào "KH Chăm sóc mới", không chặn kết quả lưu chính nếu lỗi.
        if (isNewCustomer && row.name) {
          try {
            await fetch(GAS_URL, {method:'POST', body:JSON.stringify({action:'addCareLead', phone:row.phone, name:row.name, note:_latestNoteText_(note)||'', cs:row.cs||''}), headers:{'Content-Type':'text/plain'}});
          } catch (eLead) { /* khong chan ket qua luu chinh neu buoc nay loi */ }
        }
        showMsg('zai-save-status','✓ Đã lưu lên GSheet!' + (isNewCustomer ? ' (KH mới — nguồn Chăm sóc)' : ''), 3000);
        delete _lookupCache[_currentCustData.phone];
        // Cap nhat baseline ngay de lan poll ke tiep khong bao "co ban moi" voi chinh du lieu vua luu
        const savedCare = { ...row, updated: new Date().toISOString() };
        _currentCustData.care = savedCare;
        _currentCustData.name = row.name || _currentCustData.name;
        _lastServerCare = savedCare;
        const tagEl = document.getElementById('zai-new-tag');
        if (tagEl) tagEl.style.display = 'none';
        const nameSpan = document.querySelector('.zai-card-name');
        if (nameSpan && row.name) {
          const phoneSub = nameSpan.querySelector('span');
          nameSpan.innerHTML = `${escHtml(row.name)} <span style="font-size:11px;font-weight:400;color:#9ca3af">${escHtml(phoneSub ? phoneSub.textContent : _currentCustData.phone)}</span>`;
        }
      } else { showError('Lỗi: '+JSON.stringify(d)); }
    } catch(e) { showError('Lỗi kết nối: '+e.message); }
    finally { btn.disabled=false; btn.textContent='💾 Lưu về GSheet'; }
  }

  // ── BUILD CUST LINES cho AI ──
  function buildCustLines() {
    if (!_currentCustData) return [];
    const {name, phone, care, orders} = _currentCustData;
    const lines = ['Tên: '+name+' | SĐT: '+phone];
    if (orders&&orders.length) {
      lines.push('Số đơn đã mua: '+orders.length);
      const prods = [...new Set(orders.map(o=>o.product).filter(Boolean))].slice(0,5).join(', ');
      if (prods) lines.push('Sản phẩm đã mua: '+prods);
      const last = orders[0];
      if (last) {
        const d = fmtDate_(last.date);
        lines.push('Đơn gần nhất: '+[d,last.product,last.revenue?Number(last.revenue).toLocaleString('vi-VN')+'đ':''].filter(Boolean).join(' - '));
      }
    }
    if (care&&care.status) lines.push('Tình trạng CS: '+care.status);
    if (care&&care.note) {
      const latest = _latestNoteText_(care.note);
      if (latest) lines.push('Ghi chú: '+latest);
    }
    return lines;
  }

  // 3 huong mo dau khac nhau — CS chon huong hop voi tinh huong tung khach thay vi chi
  // co 1 goi y duy nhat. Moi huong deu duoc AI viet dua tren ho so mua hang + (neu co)
  // lich su chat gan day, de tranh lap lai chuyen da noi va bam sat dung khach that.
  const OPENER_ANGLES = [
    { key:'follow',  label:'🩺 Hỏi thăm trải nghiệm', instr:'Hỏi thăm cảm nhận/trải nghiệm khách sau khi dùng sản phẩm đã mua gần nhất, thể hiện sự quan tâm chân thành.' },
    { key:'upsell',  label:'🛍 Gợi ý sản phẩm liên quan', instr:'Gợi ý nhẹ nhàng 1 sản phẩm liên quan hoặc dùng kèm với sản phẩm khách đã mua, mở đầu bằng câu hỏi/quan tâm chứ không chào bán trực tiếp.' },
    { key:'connect', label:'✨ Khơi gợi trò chuyện',    instr:'Mở đầu bằng 1 câu hỏi mở hoặc chia sẻ nhỏ (ưu đãi mới, mẹo dùng sản phẩm, hỏi thăm dịp gần đây) để khơi gợi khách phản hồi, tạo cảm giác gần gũi cá nhân.' }
  ];

  // Cảnh báo TỪ CẤM (GAS quét lại câu AI viết cho khách): bannedHits = từ cấm CÒN SÓT (CS phải sửa trước khi gửi); rewritten = AI đã tự viết lại để tránh từ cấm. Không có cờ → không hiện gì.
  function bannedNote_(d) {
    if (d && Array.isArray(d.bannedHits) && d.bannedHits.length) return { warn: true, text: '⚠ Còn từ cấm trong câu này: ' + d.bannedHits.join(', ') + ' — hãy sửa trước khi gửi.' };
    if (d && d.rewritten) return { warn: false, text: '✓ AI đã tự viết lại để tránh từ cấm.' };
    return null;
  }
  function appendBannedNote_(parent, d) {
    const n = bannedNote_(d); if (!n) return;
    addEl(parent, 'div', { className: 'zai-banned-note', textContent: n.text, style: 'margin:4px 0;padding:6px 8px;border-radius:6px;font-size:12px;' + (n.warn ? 'background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-weight:600' : 'background:#ecfdf5;border:1px solid #a7f3d0;color:#047857') });
  }

  // Goi AI qua GAS — TUAN TU + tu retry khi Groq bao 429 (rate limit theo token/phut).
  // Groq tra ve "Please try again in X.XXs" -> doi dung X giay roi thu lai (toi da 2 lan).
  async function _aiCall_(prompt) {
    for (let attempt = 0; attempt <= 2; attempt++) {
      let data;
      try {
        const res = await fetch(GAS_URL, {method:'POST', body:JSON.stringify({action:'ai',prompt,withProducts:_useProducts, ...(await _zaiAiTokenField_())}), headers:{'Content-Type':'text/plain'}});
        data = await res.json();
      } catch(e) { return { error: e.message }; }
      if (data && data.ok) return data;
      const err = String((data && data.error) || 'Lỗi GAS');
      if (err.indexOf('429') !== -1 && attempt < 2) {
        const m = err.match(/try again in ([0-9.]+)s/i);
        const waitMs = m ? Math.ceil(parseFloat(m[1]) * 1000) + 1500 : 16000;
        await sleep_(waitMs);
        continue;
      }
      return { error: err };
    }
    return { error: 'Quá số lần thử lại' };
  }

  async function doGenerateOpener() {
    if (!GAS_URL) { showError('Chưa cài đặt URL GAS.'); return; }
    if (!_currentCustData) { showError('Tra cứu khách trước đã.'); return; }
    const btn = document.getElementById('zai-open-btn');
    const sug = document.getElementById('zai-sug-area');
    hideError(); btn.disabled=true; btn.textContent='AI đang soạn...';
    sug.innerHTML='<div class="zai-loading"><div class="zai-spinner"></div>Đang soạn 3 câu mở đầu...</div>';

    const lines = buildCustLines();
    const ctx = (document.getElementById('zai-ctx').value||'').trim();
    if (ctx) lines.push('Ngữ cảnh: '+ctx);
    // Lich su chat gan day (neu co) chi de AI THAM KHAO, tranh lap lai chu de da noi —
    // KHONG phai de tra loi truc tiep tin cuoi (do la viec cua nut "Tạo gợi ý phản hồi").
    let histText = _chatHistory.length ? _chatHistory.slice(-8).join(' | ') : '';
    if (histText.length > 1200) histText = histText.slice(-1200); // giu prompt nhe de khong cham tran token/phut cua Groq
    const custBlock = '[KH] '+lines.join(' | ')+
      (histText ? '\n[Đã từng trò chuyện — chỉ để tham khảo, KHÔNG lặp lại chủ đề này] '+histText : '');

    try {
      // TUAN TU tung huong (khong Promise.all): Groq gioi han token/PHUT,
      // ban 3 request cung luc chac chan dinh 429 — tuan tu + retry thi on dinh.
      const results = [];
      for (let ai = 0; ai < OPENER_ANGLES.length; ai++) {
        const angle = OPENER_ANGLES[ai];
        sug.innerHTML = '<div class="zai-loading"><div class="zai-spinner"></div>Đang soạn câu ' + (ai+1) + '/' + OPENER_ANGLES.length + ' — ' + escHtml(angle.label) + '...</div>';
        const prompt = custBlock+'\n[Giọng văn] '+_activeTone+
          '\nSoạn 1 tin nhắn Zalo CHỦ ĐỘNG bắt chuyện với khách, theo hướng: '+angle.instr+
          ' Ngắn gọn, tự nhiên, tiếng Việt, không giống mẫu quảng cáo.';
        const data = await _aiCall_(prompt);
        if (data.error) results.push({ angle, error: data.error });
        else results.push({ angle, prompt, text: (data.text||'').trim(), bannedHits: data.bannedHits, rewritten: data.rewritten });
      }

      sug.innerHTML='';
      addEl(sug,'div',{className:'zai-section-label',textContent:'💡 3 câu mở đầu — sửa nếu cần rồi gửi'});
      results.forEach((r) => {
        const box = addEl(sug,'div',{style:'border:1px solid #e5e7eb;border-radius:8px;padding:8px;margin-top:6px;background:#fafafa'});
        addEl(box,'div',{style:'font-size:11px;font-weight:600;color:#374151;margin-bottom:4px',textContent:r.angle.label});
        if (r.error) { addEl(box,'div',{className:'zai-error',style:'display:block',textContent:'Lỗi: '+r.error}); return; }
        appendBannedNote_(box, r);   // từ cấm còn sót / AI đã tự viết lại
        const ta = addEl(box,'textarea',{rows:3});
        ta.style.cssText='width:100%;box-sizing:border-box;font-size:12px;padding:7px;border:1px solid #d1d5db;border-radius:6px;resize:vertical;font-family:inherit';
        ta.value = r.text;
        attachExpandBtn_(box, ta, r.angle.label);
        const btnRow = addEl(box,'div',{style:'display:flex;gap:6px;margin-top:6px'});
        const sendZaloBtn = addEl(btnRow,'button',{className:'zai-btn zai-btn-primary zai-btn-sm',textContent:'📤 Gởi Zalo'});
        sendZaloBtn.title='Tự điền vào ô chat Zalo và gởi ngay';
        sendZaloBtn.addEventListener('click',() => sendToZalo_(ta.value, sendZaloBtn));
        const saveBtn2 = addEl(btnRow,'button',{className:'zai-btn zai-btn-secondary zai-btn-sm',textContent:'💾 Lưu mẫu'});
        saveBtn2.title='Lưu câu này (sau khi sửa) làm mẫu để AI học';
        saveBtn2.addEventListener('click',() => saveAIExample_(r.prompt, ta.value, saveBtn2));
      });
    } catch(e) { sug.innerHTML=''; showError('Lỗi: '+e.message); }
    finally { btn.disabled=false; btn.textContent='💬 Tạo 3 câu mở đầu đa dạng (mua hàng + chat)'; }
  }

  async function doGenerate() {
    if (!GAS_URL) { showError('Chưa cài đặt URL GAS.'); return; }
    // Uu tien _chatHistory, fallback textarea
    const histText = _chatHistory.length ? _chatHistory.join('\n---\n') : '';
    const taText   = (document.getElementById('zai-msg').value||'').trim();
    const msg = histText || taText;
    if (!msg) { showError('Chưa có tin nhắn khách. Nhấn 📥 Lấy TN hoặc dán thủ công.'); return; }
    const btn = document.getElementById('zai-gen-btn');
    const sug = document.getElementById('zai-sug-area');
    hideError(); btn.disabled=true; btn.textContent='AI đang soạn...';
    sug.innerHTML='<div class="zai-loading"><div class="zai-spinner"></div>Đang tạo gợi ý...</div>';
    const lines = buildCustLines();
    const ctx = (document.getElementById('zai-ctx').value||'').trim();
    if (ctx) lines.push('Ngữ cảnh: '+ctx);
    const prompt = (lines.length?'[KH] '+lines.join(' | ')+'\n':'')+
      '[TN khách] '+msg+'\n[Giọng văn] '+_activeTone+'\nSoạn 1 tin nhắn trả lời phù hợp, ngắn gọn, tiếng Việt tự nhiên.';
    await callAI_(prompt, btn, '✨ Tạo gợi ý phản hồi', sug);
  }

  async function callAI_(prompt, btn, label, sug) {
    try {
      const data = await _aiCall_(prompt);
      if (data.error) throw new Error(data.error);
      const text = (data.text||'').trim();
      sug.innerHTML='';
      addEl(sug,'div',{className:'zai-section-label',textContent:'💡 Gợi ý — sửa nếu cần rồi copy/lưu'});
      appendBannedNote_(sug, data);   // từ cấm còn sót / AI đã tự viết lại

      const ta = addEl(sug,'textarea',{id:'zai-sug-edit', rows:4});
      ta.style.cssText='width:100%;box-sizing:border-box;font-size:12px;padding:8px;border:1px solid #d1d5db;border-radius:6px;resize:vertical;margin-top:4px;font-family:inherit';
      ta.value = text;
      attachExpandBtn_(sug, ta, 'Gợi ý trả lời');

      const btnRow = addEl(sug,'div',{style:'display:flex;gap:6px;margin-top:6px'});

      const sendZaloBtn = addEl(btnRow,'button',{className:'zai-btn zai-btn-primary zai-btn-sm',textContent:'📤 Gởi Zalo'});
      sendZaloBtn.title='Tự điền vào ô chat Zalo và gởi ngay';
      sendZaloBtn.addEventListener('click',() => sendToZalo_(ta.value, sendZaloBtn));

      const saveBtn2 = addEl(btnRow,'button',{className:'zai-btn zai-btn-secondary zai-btn-sm',textContent:'💾 Lưu mẫu'});
      saveBtn2.title='Lưu câu trả lời này (sau khi sửa) làm mẫu để AI học';
      saveBtn2.addEventListener('click',() => saveAIExample_(prompt, ta.value, saveBtn2));

    } catch(e) { sug.innerHTML=''; showError('Lỗi: '+e.message); _zaiAiFallbackHint_(sug); }
    finally { btn.disabled=false; btn.textContent=label; }
  }

  // AI khong dung duoc (chua co API key / het luot / loi mang): chi sang muc "Mau tin nhan tu van" (tin nhan co san, khong can key).
  // (Truoc day nut nay bam Tim o khung gia — nhung tra gia nay chi con gia, khong con tin nhan nen khong con huu ich.)
  function _zaiAiFallbackHint_(sug) {
    if (!sug) return;
    const ctx = (document.getElementById('zai-ctx') || {}).value || '';
    sug.innerHTML = '<div style="margin-top:6px;padding:8px;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;font-size:12px;color:#92400e">' +
      '⚠️ AI chưa dùng được lúc này (chưa có API key hoặc hết lượt). Bạn vẫn lấy được tin nhắn: mở mục <b>Mẫu tư vấn</b> để chọn tin nhắn mẫu có sẵn dán vào ô chat.' +
      '<div style="margin-top:6px"><button type="button" class="zai-btn zai-btn-primary zai-btn-sm" id="zai-fallback-go">📚 Mở mẫu tin nhắn</button></div></div>';
    const go = document.getElementById('zai-fallback-go');
    if (go) go.addEventListener('click', () => {
      const sel = document.getElementById('zai-menu-sel');
      if (sel) { sel.value = 'tpl'; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      const qi = document.getElementById('zai-tpl-q');
      if (qi) { if (!qi.value.trim() && ctx.trim()) qi.value = ctx.trim().slice(0, 60); qi.focus(); qi.scrollIntoView({block:'center'}); if (_zaiMsgTemplates.length) renderMsgTemplateRowsZai_(); }
    });
  }

  // Gui tin nhan vao o chat Zalo
  function sendToZalo_(text, btn) {
    if (!text.trim()) return;
    const INPUT_SELS = [
      '[class*="chat-input"] [contenteditable]',
      '[class*="message-input"] [contenteditable]',
      '[class*="input-box"] [contenteditable]',
      '[class*="input-area"] [contenteditable]',
      '[class*="editor"] [contenteditable]',
      '[contenteditable="true"]',
    ];
    let inputEl = null;
    for (const sel of INPUT_SELS) {
      try {
        const els = [...document.querySelectorAll(sel)];
        const el = els.find(e => { const r=e.getBoundingClientRect(); return r.height>20&&r.height<300&&r.width>100; });
        if (el) { inputEl=el; break; }
      } catch(e) {}
    }
    if (!inputEl) {
      navigator.clipboard.writeText(text).then(()=>{
        if(btn){btn.textContent='✓ Đã copy (không tìm được ô chat)';setTimeout(()=>{btn.textContent='📤 Gởi Zalo';},2500);}
      });
      return;
    }
    inputEl.focus();
    const sel2 = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(inputEl);
    sel2.removeAllRanges(); sel2.addRange(range);
    document.execCommand('delete', false);
    document.execCommand('insertText', false, text);
    inputEl.dispatchEvent(new InputEvent('input',{bubbles:true,data:text}));
    setTimeout(()=>{
      const SEND_SELS = [
        'button[class*="send"]','[class*="btn-send"]','[class*="sendBtn"]',
        '[class*="send-btn"]','[class*="icon-send"]',
      ];
      let sent=false;
      for (const s of SEND_SELS) {
        try { const b=document.querySelector(s); if(b){b.click();sent=true;break;} } catch(e){}
      }
      if (!sent) {
        inputEl.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',keyCode:13,which:13,bubbles:true}));
        inputEl.dispatchEvent(new KeyboardEvent('keyup',{key:'Enter',keyCode:13,which:13,bubbles:true}));
      }
      if(btn){btn.textContent='✓ Đã gởi!';setTimeout(()=>{btn.textContent='📤 Gởi Zalo';},2000);}
    }, 150);
  }

  async function saveAIExample_(prompt, corrected, btn) {
    if (!GAS_URL) { showError('Chưa cài URL GAS.'); return; }
    if (!corrected.trim()) { showError('Câu trả lời trống.'); return; }
    btn.disabled=true; btn.textContent='Đang lưu...';
    try {
      const r = await fetch(GAS_URL, {
        method:'POST',
        body: JSON.stringify({action:'saveAIContext', type:'combo_template', content: corrected.trim(), context: prompt.slice(0,300)}),
        headers:{'Content-Type':'text/plain'}
      });
      const d = await r.json();
      if (d.ok) { btn.textContent='✓ Đã lưu!'; setTimeout(()=>{btn.textContent='💾 Lưu mẫu';btn.disabled=false;},2000); }
      else { showError('Lỗi lưu mẫu: '+JSON.stringify(d)); btn.disabled=false; btn.textContent='💾 Lưu mẫu'; }
    } catch(e) { showError('Lỗi: '+e.message); btn.disabled=false; btn.textContent='💾 Lưu mẫu'; }
  }

  // ── DATE HELPERS ──
  function parseDate_(d) {
    if (!d) return 0;
    if (typeof d==='number') return (d - 25569) * 86400000;
    const s = String(d).trim();
    // Full ISO with time (e.g. GAS Date object -> "2026-04-17T17:00:00.000Z")
    // Must use new Date() to preserve timezone offset correctly
    if (s.includes('T')) { const dt=new Date(s); return isNaN(dt)?0:dt.getTime(); }
    // DD/MM/YYYY (dinh dang Viet Nam tu GAS Utilities.formatDate)
    const m1 = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
    if (m1) return new Date(+m1[3],+m1[2]-1,+m1[1]).getTime();
    // YYYY-MM-DD (ISO date only, no timezone shift needed)
    const m2 = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})/);
    if (m2) return new Date(+m2[1],+m2[2]-1,+m2[3]).getTime();
    const dt = new Date(s);
    return isNaN(dt) ? 0 : dt.getTime();
  }
  function fmtDate_(d) {
    const ts = parseDate_(d); if (!ts) return '?';
    const dt = new Date(ts);
    return ('0'+dt.getDate()).slice(-2)+'/'+('0'+(dt.getMonth()+1)).slice(-2)+'/'+dt.getFullYear();
  }
  // ── Mệnh theo năm sinh (Ngũ hành nạp âm) + màu tương sinh / tương hợp ──
  // Công thức: Can (Giáp,Ất=1; Bính,Đinh=2; Mậu,Kỷ=3; Canh,Tân=4; Nhâm,Quý=5) + Chi (Tý,Sửu,Ngọ,Mùi=0;
  // Dần,Mão,Thân,Dậu=1; Thìn,Tỵ,Tuất,Hợi=2); tổng >5 thì trừ 5 → 1 Kim, 2 Thủy, 3 Hỏa, 4 Thổ, 5 Mộc.
  // Đã đối chiếu đủ 1900–2100 với chuỗi nạp âm 60 năm. Tính theo năm dương lịch (sinh trước Tết thì lấy năm trước).
  function menhMau_() { return {
    'Kim':  { sinh: ['Vàng','Nâu'],              hop: ['Trắng'] },
    'Mộc':  { sinh: ['Đen','Xanh dương'],        hop: ['Xanh lá cây'] },
    'Thủy': { sinh: ['Trắng'],                   hop: ['Đen','Xanh dương'] },
    'Hỏa':  { sinh: ['Xanh lá cây'],             hop: ['Đỏ','Hồng','Tím'] },
    'Thổ':  { sinh: ['Đỏ','Hồng','Tím'],         hop: ['Vàng','Nâu'] }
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
  function menhBoxHtml(y) {
    y = String(y == null ? '' : y).trim();
    if (!y) return '';
    if (!menhYearValid(y)) return y.length === 4 ? '<span style="color:#dc2626">Năm sinh không hợp lệ</span>' : '';
    const m = menhFromYear(y), t = menhMau_()[m], sw = menhSwatch_();
    const chips = (arr) => arr.map((c) => '<span style="display:inline-flex;align-items:center;gap:3px;margin-right:8px;white-space:nowrap"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + sw[c] + ';border:1px solid rgba(0,0,0,.3)"></i>' + c + '</span>').join('');
    return '<div style="font-weight:700;color:#2563eb">Mệnh ' + m + ' <span style="font-weight:400;color:#6b7280">(sinh năm ' + y + ')</span></div>'
      + '<div><b>Tương sinh:</b> ' + chips(t.sinh) + '</div>'
      + '<div><b>Tương hợp:</b> ' + chips(t.hop) + '</div>'
      + '<div style="color:#9ca3af;font-size:10px">Ưu tiên tương sinh trước, sau đó tương hợp; tránh màu tương khắc. Ngọc &amp; Trầm hương không kén mệnh. Tính theo năm dương lịch (sinh trước Tết → lấy năm trước).</div>';
  }
  // Giá trị sinh nhật lưu trong cột birthday: "YYYY-MM-DD" (đủ ngày) HOẶC "YYYY" (chỉ năm sinh).
  function bdayYearOnly_(v) { const s = String(v == null ? '' : v).trim(); return /^\d{4}$/.test(s) ? s : ''; }

  // Ngày sinh: ô ngày (zai-birthday) HOẶC chỉ năm (zai-birthyear). Lưu vào cùng cột birthday ("YYYY-MM-DD" hoặc "YYYY").
  function readBirthdayValue_() {
    const dEl = document.getElementById('zai-birthday'), yEl = document.getElementById('zai-birthyear');
    const d = dEl ? dEl.value : '';
    if (d) return d;
    const y = yEl ? String(yEl.value || '').trim() : '';
    return menhYearValid(y) ? y : '';
  }
  function refreshMenhBox_() {
    const dEl = document.getElementById('zai-birthday'), yEl = document.getElementById('zai-birthyear'), box = document.getElementById('zai-menh-box');
    if (!yEl) return;
    if (dEl && dEl.value) { yEl.value = dEl.value.slice(0, 4); yEl.readOnly = true; } else yEl.readOnly = false;
    if (box) box.innerHTML = menhBoxHtml(yEl.value);
  }
  function setBirthdayFields_(v) {
    const dEl = document.getElementById('zai-birthday'), yEl = document.getElementById('zai-birthyear');
    if (!dEl) return;
    const yo = bdayYearOnly_(v);
    dEl.value = yo ? '' : String(v == null ? '' : v);
    if (yEl) yEl.value = yo;
    refreshMenhBox_();
  }
  function wireBirthdayFields_() {
    const dEl = document.getElementById('zai-birthday'), yEl = document.getElementById('zai-birthyear');
    if (dEl) { dEl.addEventListener('input', refreshMenhBox_); dEl.addEventListener('change', refreshMenhBox_); }
    if (yEl) yEl.addEventListener('input', () => { const y = yEl.value.replace(/\D/g, '').slice(0, 4); if (yEl.value !== y) yEl.value = y; refreshMenhBox_(); });
  }

  function toInputDate_(d) {
    const ts = parseDate_(d); if (!ts) return '';
    const dt = new Date(ts);
    return dt.getFullYear()+'-'+('0'+(dt.getMonth()+1)).slice(-2)+'-'+('0'+dt.getDate()).slice(-2);
  }

  function showError(msg) { const el=document.getElementById('zai-error'); if(el){el.textContent=msg;el.style.display='block';} }
  function hideError()    { const el=document.getElementById('zai-error'); if(el) el.style.display='none'; }
  function showMsg(id,msg,ms) { const el=document.getElementById(id); if(!el) return; el.textContent=msg; if(ms) setTimeout(()=>{el.textContent='';},ms); }
  function escHtml(str) { return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

  // ── GHI CHÚ CS: luu mang JSON [{text,user,time}], giong het dinh dang Sasum (app web) ──
  function _parseNotes(raw) {
    if (!raw) return [];
    try {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return arr; // dinh dang moi
    } catch(e) {}
    // dinh dang cu (text thuan) → wrap thanh 1 muc khong co user/time
    return [{ text: raw, user: '', time: '' }];
  }
  function _notesToStr(arr) { return JSON.stringify(arr); }
  function _latestNoteText_(raw) {
    const arr = _parseNotes(raw);
    return arr.length ? arr[0].text : '';
  }
  function _fmtNoteTime(d) {
    const h  = String(d.getHours()).padStart(2,'0');
    const m  = String(d.getMinutes()).padStart(2,'0');
    const dd = String(d.getDate()).padStart(2,'0');
    const mm = String(d.getMonth()+1).padStart(2,'0');
    const yy = d.getFullYear();
    return `${h}:${m} ${dd}/${mm}/${yy}`;
  }
  function renderNoteHistory_(raw) {
    const hist = document.getElementById('zai-note-history');
    if (!hist) return;
    const arr = _parseNotes(raw);
    if (!arr.length) { hist.innerHTML = '<div class="zai-note-empty">Chưa có ghi chú nào</div>'; return; }
    hist.innerHTML = arr.map((n,i) => {
      const meta = [n.user, n.time].filter(Boolean).join(' · ');
      return `<div class="zai-note-entry">
        ${meta ? `<div class="zai-note-meta">${n.user?`<b>${escHtml(n.user)}</b>`:''}${n.time?' '+escHtml(n.time):''}${i===0?' <span class="zai-note-latest">MỚI NHẤT</span>':''}</div>` : ''}
        <div class="zai-note-text">${escHtml(n.text).replace(/\n/g,'<br>')}</div>
        <button class="zai-note-del" data-idx="${i}" title="Xóa ghi chú này">✕</button>
      </div>`;
    }).join('');
    hist.querySelectorAll('.zai-note-del').forEach(b => {
      b.addEventListener('click', () => deleteNoteEntry_(parseInt(b.dataset.idx,10)));
    });
  }
  function addNoteEntry_() {
    const inp = document.getElementById('zai-note-new');
    const text = (inp ? inp.value : '').trim();
    if (!text) {
      if (inp) { inp.style.border = '1px solid #ef4444'; setTimeout(() => { inp.style.border = ''; }, 1200); }
      return;
    }
    const rawEl = document.getElementById('zai-note-raw');
    const arr = _parseNotes(rawEl ? rawEl.value : '');
    const userName = _currentCS || 'CS';
    arr.unshift({ text, user: userName, time: _fmtNoteTime(new Date()) });
    const newRaw = _notesToStr(arr);
    if (rawEl) rawEl.value = newRaw;
    if (inp) inp.value = '';
    renderNoteHistory_(newRaw);
  }
  function deleteNoteEntry_(idx) {
    if (!confirm('Xóa ghi chú này?')) return;
    const rawEl = document.getElementById('zai-note-raw');
    const arr = _parseNotes(rawEl ? rawEl.value : '');
    arr.splice(idx, 1);
    const newRaw = _notesToStr(arr);
    if (rawEl) rawEl.value = newRaw;
    renderNoteHistory_(newRaw);
  }

  async function doneReminder_(phone) {
    if (!GAS_URL) return;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      await fetch(GAS_URL + sep + 'action=saveSingle', {
        method: 'POST', redirect: 'follow',
        headers: {'Content-Type':'application/json'},
        body: JSON.stringify({phone, schedHen:'', schedHenNote:''})
      });
    } catch(e) {}
  }

  // ── 🎁 MÃ BỐC THĂM (B5a/B5b, 2026-12-15): sale tạo mã cho khách ngay trên Zalo — gọi GAS luckyCreate trực tiếp (fetch đã tự gắn src=zalo + khoá extension ek) — 4 hàm thuần DƯỚI ĐÂY GIỐNG HỆT pancake-content.js (tools/test-zalo-lucky.js so từng chữ) ──
  // Mã chỉ ĐƯỢC KÍCH HOẠT khi có đơn POS đúng khách + trong hạn (backend lo); ở đây chỉ tạo mã + hiện câu gửi khách.
  function _luckyTodayVN_() {
    try { return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }); }
    catch (e) { const d = new Date(Date.now() + 7 * 3600000); return d.toISOString().slice(0, 10); }
  }
  // Chuẩn hoá SĐT về 0xxxxxxxxx (bỏ ký tự lạ; +84/84 → 0) — khớp normPhone_ + kiểm của backend (^0\d{9,10}$)
  function _luckyPhone_(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.indexOf('84') === 0 && d.length >= 11) d = '0' + d.slice(2);
    return d;
  }
  // '' = hợp lệ; ngược lại là câu báo lỗi tiếng Việt cho sale (backend vẫn kiểm lại, đây chỉ để khỏi gọi mạng vô ích)
  function _luckyCheck_(phone, date, n, cs) {
    if (!cs) return 'Chọn "CS đang dùng" ở đầu panel trước (để ghi tên sale tạo mã).';
    if (!/^0\d{9,10}$/.test(_luckyPhone_(phone))) return 'SĐT chưa đúng (10–11 số, bắt đầu bằng 0).';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(date || '')) || isNaN(Date.parse(date + 'T00:00:00Z'))) return 'Chọn ngày đặt hợp lệ.';
    const k = Number(n);
    if (!(Number.isInteger(k) && k >= 1 && k <= 10)) return 'Số mã phải là số nguyên từ 1 đến 10.';
    return '';
  }
  // Gọn phản hồi của background thành {ok, text, codes, error}: text = câu gửi khách; lỗi DUP kèm mã đã có
  function _luckyMsg_(resp) {
    if (!resp || !resp.ok) return { ok: false, error: (resp && resp.error) || 'Không tạo được mã.' };
    const d = resp.data || {};
    if (d.ok) return { ok: true, text: String(d.text || ''), codes: Array.isArray(d.codes) ? d.codes : [], batchId: d.batchId || '' };
    if (d.code === 'DUP') return { ok: false, dup: true, existing: Array.isArray(d.existing) ? d.existing : [], error: String(d.error || 'Khách này đã có mã cho ngày này.') + ' Cần thêm lô → nhờ admin tạo trên CRM.' };
    if (d.code === 'AUTH') return { ok: false, error: 'Chưa xác nhận được người tạo mã — chọn đúng "CS đang dùng" ở đầu panel (tài khoản CRM đang hoạt động). Vẫn lỗi thì nhờ admin kiểm tra tài khoản, hoặc nhập "Khoá extension" ở trang Cài đặt.' };
    if (d.code === 'BUSY') return { ok: false, error: 'Hệ thống đang bận, thử lại sau vài giây.' };
    return { ok: false, error: String(d.error || 'Không tạo được mã.') };
  }
  function initLuckyTabZai_() {
    const ph = document.getElementById('zai-lucky-phone'), dt = document.getElementById('zai-lucky-date'), go = document.getElementById('zai-lucky-go');
    if (!ph || !dt || !go) return;
    if (!go.dataset.bound) { go.dataset.bound = '1'; go.addEventListener('click', doLuckyCreateZai_); }
    const pin = document.getElementById('zai-phone-input');
    const cur = _currentPhone || (pin && pin.value) || '';    // khách đang mở → tự điền; chưa có thì để sale gõ
    if (cur) ph.value = cur;
    if (!dt.value) dt.value = _luckyTodayVN_();
  }
  async function doLuckyCreateZai_() {
    const out = document.getElementById('zai-lucky-out'), go = document.getElementById('zai-lucky-go');
    if (!out || !go) return;
    const phone = _luckyPhone_(document.getElementById('zai-lucky-phone').value), date = document.getElementById('zai-lucky-date').value, n = document.getElementById('zai-lucky-n').value;
    const cs = _currentCS || '';
    const showErr = (t) => { out.textContent = ''; const e = document.createElement('div'); e.className = 'zai-lucky-err'; e.textContent = '⚠ ' + t; out.appendChild(e); return e; };
    const bad = _luckyCheck_(phone, date, n, cs);
    if (bad) { showErr(bad); return; }
    if (!GAS_URL) { showErr('Chưa cấu hình URL Web App GAS (trang Cài đặt extension).'); return; }
    go.disabled = true; out.textContent = '⏳ Đang tạo mã...';
    let resp;
    try {
      // KHÔNG bao giờ gửi cờ ghi đè lô trùng (chỉ admin làm ở CRM web). userName/saleName = CS đang dùng.
      const r = await fetch(GAS_URL, { method: 'POST', body: JSON.stringify({ action: 'luckyCreate', phone, date, n: Number(n), name: '', saleName: cs, userName: cs }), headers: { 'Content-Type': 'text/plain' } });
      resp = { ok: true, data: await r.json() };
    } catch (e) { resp = { ok: false, error: 'Không gọi được GAS: ' + (e && e.message || e) }; }
    go.disabled = false;
    const m = _luckyMsg_(resp);
    out.textContent = '';
    if (!m.ok) {
      showErr(m.error);
      if (m.dup && m.existing.length) { const x = document.createElement('div'); x.className = 'zai-lucky-codes'; x.textContent = 'Mã đã có: ' + m.existing.join(', '); out.appendChild(x); }
      return;
    }
    const pre = document.createElement('pre'); pre.className = 'zai-lucky-text'; pre.textContent = m.text; out.appendChild(pre);
    const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'zai-btn zai-btn-secondary zai-btn-sm'; cp.textContent = '📋 Copy câu gửi khách';
    cp.addEventListener('click', () => { try { navigator.clipboard.writeText(m.text).then(() => { cp.textContent = '✓ Đã copy'; }).catch(() => { cp.textContent = 'Không copy được — bôi đen câu trên'; }); } catch (e) { cp.textContent = 'Không copy được — bôi đen câu trên'; } });
    out.appendChild(cp);
    const note = document.createElement('div'); note.className = 'zai-lucky-note'; note.textContent = 'Mã chỉ được kích hoạt khi có đơn POS đúng khách trong hạn.'; out.appendChild(note);
  }

  function renderReminderPanel_(reminders) {
    const body = document.getElementById('zai-remind-body');
    const menuSel = document.getElementById('zai-menu-sel');
    const toggleBtn = document.getElementById('ome-zai-toggle');
    if (!body) return;

    // Cap nhat so luong ngay tren nhan cua dropdown + vien do canh bao tren nut noi —
    // 2 dau hieu nay van hoat dong doc lap voi viec CS dang chon xem muc nao trong menu.
    if (menuSel) {
      const opt = [...menuSel.options].find(o => o.value === 'remind');
      if (opt) opt.textContent = '🔔 Lịch hẹn (' + (reminders ? reminders.length : 0) + ')';
    }
    if (toggleBtn) toggleBtn.style.boxShadow = (reminders && reminders.length) ? '0 0 0 3px #ef4444' : '';

    if (!reminders || !reminders.length) {
      body.innerHTML = '<div style="font-size:11px;color:#6b7280;padding:6px 0">Không có lịch hẹn quá hạn/hôm nay.</div>';
      return;
    }

    const today = new Date(); today.setHours(0,0,0,0);
    const list = document.createElement('div');
    list.style.cssText = 'max-height:220px;overflow-y:auto;border:1px solid #fecaca;border-radius:6px;background:#fef2f2;';
    reminders.forEach(rem => {
      const item = document.createElement('div');
      item.style.cssText = 'display:flex;align-items:center;gap:4px;padding:4px 8px;border-bottom:1px solid #fecaca;';
      const henDate = rem.schedHen ? new Date(rem.schedHen) : null;
      if (henDate) henDate.setHours(0,0,0,0);
      const isOverdue = henDate && henDate < today;
      // Phone copy button
      const phoneBtn = document.createElement('button');
      phoneBtn.textContent = '📋 ' + rem.phone;
      phoneBtn.title = 'Bấm để copy số';
      phoneBtn.style.cssText = 'background:#fff;border:1px solid #fca5a5;border-radius:3px;padding:1px 5px;cursor:pointer;font-size:10px;font-family:monospace;white-space:nowrap;flex-shrink:0;';
      phoneBtn.addEventListener('click', () => {
        navigator.clipboard.writeText(rem.phone).catch(()=>{});
        const orig = phoneBtn.textContent;
        phoneBtn.textContent = '✓ đã copy';
        setTimeout(() => { phoneBtn.textContent = orig; }, 1200);
      });
      // Tag + note
      const note = document.createElement('span');
      note.style.cssText = 'flex:1;font-size:10px;color:#7f1d1d;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;';
      note.title = rem.schedHenNote || '';
      const tagColor = isOverdue ? '#ef4444' : '#f97316';
      const tagText = isOverdue ? 'Quá hạn' : 'Hôm nay';
      // So sanh trang thai Zalo MOI NHAT tu server (rem.zalo) voi ban ghi CS dang cache cuc bo
      // (_lookupCache) — neu lech nhau nghia la vua co ai do doi tren Sasum (appweb) nhung
      // Zalo AI extension may nay chua tra cuu lai nen con hien cache cu.
      const cachedCare = _lookupCache[rem.phone] && _lookupCache[rem.phone].care;
      const staleZalo = cachedCare && rem.zalo && cachedCare.zalo && cachedCare.zalo !== rem.zalo;
      const staleTag = staleZalo ? '<span title="CRM vừa đổi Kết bạn Zalo thành \''+escHtml(rem.zalo)+'\' — bấm Mở KH để cập nhật lại cache" style="background:#facc15;color:#7c2d12;border-radius:2px;padding:0 3px;font-size:9px;margin-right:3px;">⚠ lệch Zalo</span>' : '';
      note.innerHTML = '<span style="background:'+tagColor+';color:#fff;border-radius:2px;padding:0 3px;font-size:9px;margin-right:3px;">'+tagText+'</span>' + staleTag + escHtml(rem.schedHenNote || '—');
      // Mở KH → tra cứu ngay trong panel Zalo AI (điền SDT + lookup, đồng bộ về Sasum khi lưu)
      const openBtn = document.createElement('button');
      openBtn.textContent = 'Mở KH';
      openBtn.style.cssText = 'background:#3b82f6;color:#fff;border:none;border-radius:3px;padding:2px 6px;cursor:pointer;font-size:10px;flex-shrink:0;';
      openBtn.addEventListener('click', () => {
        const inp = document.getElementById('zai-phone-input');
        if (inp) inp.value = rem.phone;
        delete _lookupCache[rem.phone]; // buoc tra cuu lai moi, khong dung cache cu (tranh lech nhu tren)
        doLookup();
        const bodyEl = document.getElementById('zai-body');
        if (bodyEl) bodyEl.scrollTop = 0;
      });
      // Done
      const doneBtn = document.createElement('button');
      doneBtn.textContent = '✓ Done';
      doneBtn.style.cssText = 'background:#22c55e;color:#fff;border:none;border-radius:3px;padding:2px 6px;cursor:pointer;font-size:10px;flex-shrink:0;';
      doneBtn.addEventListener('click', async () => {
        doneBtn.disabled = true;
        await doneReminder_(rem.phone);
        item.style.opacity = '0.4';
        setTimeout(() => {
          item.remove();
          if (!list.children.length) {
            body.innerHTML = '<div style="font-size:11px;color:#6b7280;padding:6px 0">Không có lịch hẹn quá hạn/hôm nay.</div>';
            if (toggleBtn) toggleBtn.style.boxShadow = '';
            const opt = menuSel && [...menuSel.options].find(o => o.value === 'remind');
            if (opt) opt.textContent = '🔔 Lịch hẹn (0)';
          }
        }, 700);
      });
      item.appendChild(phoneBtn);
      item.appendChild(note);
      item.appendChild(openBtn);
      item.appendChild(doneBtn);
      list.appendChild(item);
    });
    body.innerHTML = '';
    body.appendChild(list);
  }
async function startReminderPoll_() {
    if (!GAS_URL || !_currentCS) return;
    if (Notification && Notification.permission === 'default') {
      await Notification.requestPermission();
    }
    async function checkReminders() {
      if (!GAS_URL || !_currentCS) return;
      try {
        const sep = GAS_URL.includes('?') ? '&' : '?';
        const r = await fetch(GAS_URL + sep + 'action=reminders&cs=' + encodeURIComponent(_currentCS), {redirect:'follow'});
        const d = await r.json();
        renderReminderPanel_(d.reminders || []);
        if (d.reminders && d.reminders.length && Notification && Notification.permission === 'granted') {
          new Notification('Nhắc lịch hẹn: ' + d.reminders.length + ' lịch hẹn hôm nay', {
            body: d.reminders.slice(0,3).map(r2 => r2.phone + (r2.schedHenNote?' - '+r2.schedHenNote:'')).join('\n'),
            icon: ''
          });
        }
      } catch(e) {}
    }
    checkReminders();
    setInterval(checkReminders, 5 * 60 * 1000);
  }


  // Tai "danh ba nguoc" (ten doan chat -> SDT) da hoc cuc bo tren may nay
  function loadChatNamePhoneMap_() {
    chrome.storage.local.get(['ome_chat_name_map'], (res) => {
      _chatNamePhoneMap = res.ome_chat_name_map || {};
    });
  }
  function saveChatNamePhoneMap_() {
    chrome.storage.local.set({ ome_chat_name_map: _chatNamePhoneMap });
  }
  // Ghi nho: ten doan chat dang mo HIEN LA cua SDT nay (CS xac nhan 1 lan, sau do tu nhan dien)
  function learnChatNameForPhone_(name, phone) {
    if (!name || !phone) return;
    const key = name.trim().toLowerCase();
    if (!key) return;
    _chatNamePhoneMap[key] = phone;
    saveChatNamePhoneMap_();
  }

  // Tim SDT cua doan chat dang mo: uu tien tach so tu ten (khach chua ket ban Zalo thuong
  // hien thi thang so DT), neu khong co so thi tra trong danh ba nguoc da hoc cuc bo.
  function resolvePhoneForChatName_(name) {
    if (!name) return null;
    const byDigits = extractPhone(name);
    if (byDigits) return byDigits;
    const key = name.trim().toLowerCase();
    return _chatNamePhoneMap[key] || null;
  }

  async function loadNickZaloList_() {
    if (!GAS_URL) return;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=getSetting&key=nickZaloList', {redirect:'follow'});
      const d = await r.json();
      let list = [];
      if (d.value) { try { list = JSON.parse(d.value); } catch(e) {} }
      _zaloNickList = Array.isArray(list) ? list : [];
      // Rebuild nzSel dropdown
      const nzSel = document.getElementById('zai-nz-sel');
      if (nzSel) {
        nzSel.innerHTML = '<option value="">-- Chọn nick --</option>';
        _zaloNickList.forEach(n => {
          const o = document.createElement('option'); o.value=n; o.textContent=n; nzSel.appendChild(o);
        });
        if (_currentZaloNick) nzSel.value = _currentZaloNick;
      }
      // zai-nz-form-sel gio la input an, luon dong bo theo nick sticky
      const nzF = document.getElementById('zai-nz-form-sel');
      if (nzF) nzF.value = _currentZaloNick || '';
    } catch(e) {}
  }

  async function loadCSNames_() {
    if (!GAS_URL) return;
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=users', {redirect:'follow'});
      const d = await r.json();
      if (d.users && d.users.length) {
        const active = d.users.filter(u => u.active !== false);
        const names = ['', ...active.map(u => u.username||u.name).filter(Boolean)];
        CS_NAMES = names;
        // zai-cs-sel gio la input an, luon dong bo theo CS sticky (khong can dropdown)
      }
    } catch(e) {}
  }

  // ── TINH TRANG CS: load cay dong tu GAS (dong bo voi appweb) ──
  function careStatusOptionsHtml_(tree, selected) {
    let html = '<option value="">— Chọn —</option>';
    (tree || []).forEach(function(node) {
      if (node.children && node.children.length) {
        html += '<optgroup label="' + escHtml(node.label) + '">';
        node.children.forEach(function(child) {
          if (!child.value) return;
          html += '<option value="' + escHtml(child.value) + '"' + (selected === child.value ? ' selected' : '') + '>' +
                  escHtml(node.label + ' - ' + (child.label || child.value)) + '</option>';
        });
        html += '</optgroup>';
      } else if (node.value) {
        html += '<option value="' + escHtml(node.value) + '"' + (selected === node.value ? ' selected' : '') + '>' +
                escHtml(node.label || node.value) + '</option>';
      }
    });
    return html;
  }

  function rebuildStatusSel_() {
    const sel = document.getElementById('zai-status-sel');
    if (!sel || !Array.isArray(CARE_STATUS_TREE) || !CARE_STATUS_TREE.length) return;
    const cur = sel.value;
    sel.innerHTML = careStatusOptionsHtml_(CARE_STATUS_TREE, cur);
    sel.value = cur;
  }

  async function loadCareStatusTree_() {
    if (!GAS_URL) return;
    const sep = GAS_URL.includes('?') ? '&' : '?';
    let tree = null;
    try {
      const r = await fetch(GAS_URL + sep + 'action=getSetting&key=careStatus', {redirect:'follow'});
      const d = await r.json();
      if (d && d.value) { try { tree = typeof d.value === 'string' ? JSON.parse(d.value) : d.value; } catch(e) {} }
    } catch(e) {}
    if (!Array.isArray(tree) || !tree.length) {
      try {
        const r = await fetch(GAS_URL + sep + 'action=customers', {redirect:'follow'});
        const d = await r.json();
        if (d && Array.isArray(d.careStatus) && d.careStatus.length) tree = d.careStatus;
      } catch(e) {}
    }
    if (Array.isArray(tree) && tree.length) {
      CARE_STATUS_TREE = tree;
      rebuildStatusSel_();
    }
  }

  // Tai dinh nghia cac "truong tu tao" (admin them ben app web chinh, dung chung setting
  // 'customFields' voi khStatusTree/nickZaloList) roi ve lai cac o select tuong ung.
  async function loadCustomFields_() {
    if (!GAS_URL) return;
    const sep = GAS_URL.includes('?') ? '&' : '?';
    try {
      const r = await fetch(GAS_URL + sep + 'action=getSetting&key=customFields', {redirect:'follow'});
      const d = await r.json();
      if (d && d.value) {
        const arr = typeof d.value === 'string' ? JSON.parse(d.value) : d.value;
        if (Array.isArray(arr)) { CUSTOM_FIELDS = arr; renderCustomFieldSelects_zai(); }
      }
    } catch(e) {}
  }

  // Ve lai cac o <select> cua truong tu tao vao #zai-custom-fields-wrap, giu gia tri dang
  // chon (neu co) khi ve lai sau khi tra cuu 1 khach khac.
  function renderCustomFieldSelects_zai(values) {
    const wrap = document.getElementById('zai-custom-fields-wrap');
    if (!wrap) return;
    values = values || {};
    wrap.innerHTML = '';
    CUSTOM_FIELDS.forEach(f => {
      addEl(wrap, 'label', {textContent: f.label});
      const sel = addEl(wrap, 'select', {id: 'zai-cf-' + f.id, dataset: {cfid: f.id}});
      addEl(sel, 'option', {value: '', textContent: '— Chọn —'});
      (f.tree || []).forEach(node => {
        if (node.children && node.children.length) {
          const grp = document.createElement('optgroup');
          grp.label = node.label;
          node.children.forEach(ch => {
            const v = ch.value || ch.label;
            const op = document.createElement('option');
            op.value = v; op.textContent = node.label + ' → ' + ch.label;
            if (values[f.id] === v) op.selected = true;
            grp.appendChild(op);
          });
          sel.appendChild(grp);
        } else {
          const v2 = node.value || node.label;
          const op = addEl(sel, 'option', {value: v2, textContent: node.label});
          if (values[f.id] === v2) op.selected = true;
        }
      });
    });
  }

  // Đọc giá trị các trường tự tạo đang chọn trên form (dùng khi lưu)
  function collectCustomFieldValues_zai(existing) {
    const out = Object.assign({}, existing || {});
    CUSTOM_FIELDS.forEach(f => {
      const el = document.getElementById('zai-cf-' + f.id);
      if (el) out[f.id] = el.value || '';
    });
    return out;
  }

  // ═══════════════════════════════════════════════════════════════
  //  BROADCAST — Gui tin (+anh) hang loat cho danh sach KH, tu dong
  //  mo tung doan chat va gui, KHONG can tay chon tung khach.
  //
  //  ⚠️ LUU Y QUAN TRONG:
  //  - Cac CSS selector de "tim o tim kiem Zalo" va "tim input dinh kem anh"
  //    (SEARCH_SELS / FILE_INPUT_SELS ben duoi) la best-effort, dua tren cau truc
  //    Zalo Web pho bien. Zalo co the doi giao dien theo thoi gian, nen neu
  //    chien dich bao "Không tìm thấy ô tìm kiếm / input đính kèm ảnh", hay
  //    dung DevTools (F12 -> Inspect) tren o do de lay đúng selector va cap nhat
  //    lai trong file nay.
  //  - Nen bat dau voi 1 chien dich NHO (vai khach) de kiem tra chay dung truoc
  //    khi chay danh sach lon.
  //  - Chi nen dung cho khach da la ban Zalo / da co lich su chat, va da dong y
  //    nhan tin CSKH, de tranh bi Zalo danh dau spam.
  // ═══════════════════════════════════════════════════════════════

  function sleep_(ms) { return new Promise(res => setTimeout(res, ms)); }
  function randDelayMs_(minSec, maxSec) { return (minSec + Math.random() * (maxSec - minSec)) * 1000; }

  // ── GIOI HAN 200 KHACH/NGAY ──
  function todayStr_() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function _bcSaveDaily_() {
    chrome.storage.local.set({ ome_bc_daily: { date: _bcDailyDate, count: _bcDailyCount, unlocked: _bcDailyUnlocked } });
  }
  // Sang ngay moi -> tu dong reset ve 0/chua kich hoat lai
  function _bcCheckDailyReset_() {
    const t = todayStr_();
    if (_bcDailyDate !== t) {
      _bcDailyDate = t; _bcDailyCount = 0; _bcDailyUnlocked = false;
      _bcSaveDaily_();
    }
  }
  function _bcDailyLocked_() {
    _bcCheckDailyReset_();
    return _bcDailyCount >= BC_DAILY_LIMIT && !_bcDailyUnlocked;
  }
  function _bcIncrementDaily_() {
    _bcCheckDailyReset_();
    _bcDailyCount++;
    _bcSaveDaily_();
  }
  function _bcUnlockDaily_() {
    _bcCheckDailyReset_();
    _bcDailyUnlocked = true;
    _bcSaveDaily_();
    renderBroadcastList_();
  }

  // ── 4 KICH BAN AI (luu rieng tung may, theo campId) ──
  function _bcSaveVariants_(campId, arr) {
    if (arr && arr.length) _bcVariants[campId] = arr; else delete _bcVariants[campId];
    chrome.storage.local.set({ ome_bc_variants: _bcVariants });
  }
  // Chon kich ban theo vong luan phien dua tren so thu tu da gui (0,1,2,3,0,1,...)
  function _bcPickVariantMsg_(camp, sentSoFar) {
    const arr = _bcVariants[camp.id];
    if (arr && arr.length) return { text: arr[sentSoFar % arr.length], variantNo: (sentSoFar % arr.length) + 1 };
    return { text: camp.message || '', variantNo: 0 };
  }

  function bcLog_(msg) {
    const ts = new Date().toLocaleTimeString('vi-VN');
    _bcLog.unshift('[' + ts + '] ' + msg);
    _bcLog = _bcLog.slice(0, 60);
    const el = document.getElementById('zai-bc-log');
    if (el) el.innerHTML = _bcLog.map(l => escHtml(l)).join('<br>');
    console.log('[Broadcast] ' + msg);
  }

  async function markBroadcastServer_(id, phone, status) {
    if (!GAS_URL) return;
    try {
      await fetch(GAS_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'broadcastMark', id, phone, status }),
        redirect: 'follow'
      });
    } catch (e) {}
  }

  async function loadBroadcastQueue_() {
    if (!GAS_URL) return;
    const box = document.getElementById('zai-bc-body');
    if (box && !_bcRunning) box.innerHTML = '<div style="font-size:11px;color:#6b7280">Đang tải...</div>';
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=broadcastQueue&cs=' + encodeURIComponent(_currentCS || ''), { redirect: 'follow' });
      const d = await r.json();
      _bcQueue = d.broadcasts || [];
      renderBroadcastList_();
    } catch (e) {
      if (box) box.innerHTML = '<div class="zai-error" style="display:block">Lỗi tải danh sách chiến dịch: ' + escHtml(e.message) + '</div>';
    }
  }

  function _bcToggleHide_(id, hide) {
    if (hide) _bcHidden[id] = true; else delete _bcHidden[id];
    chrome.storage.local.set({ ome_bc_hidden: _bcHidden });
    renderBroadcastList_();
  }

  // Kich hoat/tat chien dich CHI TREN MAY NAY (moi CS tu bat cho minh, khong anh huong nguoi khac)
  function _bcToggleActive_(campId, on) {
    if (on) _bcActive[campId] = true; else delete _bcActive[campId];
    chrome.storage.local.set({ ome_bc_active: _bcActive });
    renderBroadcastList_();
  }

  function _bcCampVisible_(camp) {
    if (!!_bcHidden[camp.id] !== _bcShowHidden) return false;
    if (_bcSearch && !(camp.label || camp.id).toLowerCase().includes(_bcSearch.toLowerCase())) return false;
    const cd = camp.createdAt ? String(camp.createdAt).slice(0, 10) : '';
    if (_bcDateFrom && cd && cd < _bcDateFrom) return false;
    if (_bcDateTo && cd && cd > _bcDateTo) return false;
    return true;
  }

  const VARIANT_DELIM = '@@@KB@@@';

  // ── Mo khung LON de xem/sua noi dung mot o textarea cho de doc (dong la ap dung vao o goc) ──
  function openZoomModal_(textareaEl, opts) {
    opts = opts || {};
    const overlay = document.createElement('div');
    overlay.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:999999;display:flex;align-items:center;justify-content:center;padding:20px;';
    const box = document.createElement('div');
    box.style.cssText = 'background:#fff;border-radius:10px;padding:14px;width:min(560px,92vw);max-height:86vh;display:flex;flex-direction:column;box-shadow:0 10px 40px rgba(0,0,0,.3);';
    const hdr = document.createElement('div');
    hdr.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-bottom:8px;';
    const hdrTitle = document.createElement('span');
    hdrTitle.style.cssText = 'font-weight:700;font-size:13px;color:#111827';
    hdrTitle.textContent = opts.title || 'Xem nội dung';
    const closeX = document.createElement('button');
    closeX.textContent = '✕';
    closeX.style.cssText = 'border:none;background:none;font-size:16px;cursor:pointer;color:#6b7280;line-height:1;padding:2px 4px;';
    hdr.appendChild(hdrTitle); hdr.appendChild(closeX);
    box.appendChild(hdr);

    const readOnly = !!textareaEl.readOnly || !!textareaEl.disabled;
    const bigTa = document.createElement('textarea');
    bigTa.value = textareaEl.value;
    bigTa.readOnly = readOnly;
    bigTa.style.cssText = 'flex:1;width:100%;box-sizing:border-box;font-size:15px;line-height:1.55;padding:12px;border:1px solid #d1d5db;border-radius:8px;resize:vertical;min-height:260px;font-family:inherit;';
    box.appendChild(bigTa);

    const footer = document.createElement('div');
    footer.style.cssText = 'display:flex;justify-content:flex-end;gap:8px;margin-top:10px;';
    const doneBtn = document.createElement('button');
    doneBtn.className = 'zai-btn zai-btn-primary zai-btn-sm';
    doneBtn.textContent = readOnly ? 'Đóng' : '✓ Xong, áp dụng & đóng';
    footer.appendChild(doneBtn);
    box.appendChild(footer);
    overlay.appendChild(box);
    document.body.appendChild(overlay);
    bigTa.focus();

    function close_(apply) {
      if (apply && !readOnly) {
        textareaEl.value = bigTa.value;
        textareaEl.dispatchEvent(new Event('input', { bubbles: true }));
      }
      overlay.remove();
      document.removeEventListener('keydown', escHandler);
    }
    function escHandler(e) { if (e.key === 'Escape') close_(false); }
    document.addEventListener('keydown', escHandler);
    closeX.addEventListener('click', () => close_(false));
    doneBtn.addEventListener('click', () => close_(true));
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close_(false); });
  }

  // Them nut "⛶ Phóng to" ngay duoi 1 textarea, mo khung lon cho de doc/sua roi dong lai
  function attachExpandBtn_(parent, textareaEl, title) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'zai-btn zai-btn-ghost zai-btn-sm';
    btn.textContent = '⛶ Phóng to';
    btn.title = 'Mở khung lớn để xem/sửa cho dễ, đọc xong bấm Đóng';
    btn.style.cssText = 'margin-top:3px;display:inline-block;';
    btn.addEventListener('click', (e) => { e.preventDefault(); openZoomModal_(textareaEl, { title: title }); });
    parent.appendChild(btn);
    return btn;
  }

  // Goi AI (Grok, qua GAS) de sinh 3 kich ban THEM (ngoai kich ban goc), chi doi cau chu rat it.
  // CS BAT BUOC phai xem/sua/duyet truoc khi luu — ham nay chi tao BAN NHAP.
  async function doGenerateVariants_(camp, coreText, container) {
    if (!GAS_URL) { alert('Chưa cài đặt URL GAS.'); return; }
    const text = (coreText || '').trim();
    if (!text) { alert('Nhập nội dung kịch bản gốc cần gửi trước đã.'); return; }
    const btn = container.querySelector('.zai-kb-gen-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'AI đang soạn 3 kịch bản...'; }
    try {
      const prompt = '[Kịch bản gốc — đây là tin nhắn Zalo nhắn hỏi thăm khách ĐÃ MUA hàng, KHÔNG phải kịch bản gọi điện, KHÔNG phải lời chào mời/giới thiệu sản phẩm mới]\n' +
        text +
        '\n\nHãy viết lại thành đúng 3 phiên bản KHÁC của CHÍNH tin nhắn trên.\n' +
        'QUY TẮC BẮT BUỘC — chỉ được thay đổi RẤT ÍT:\n' +
        '- Giữ nguyên 100% nội dung, ý, câu hỏi, số liệu (nếu có) và giọng điệu thân mật, xưng hô như bản gốc.\n' +
        '- Chỉ được đổi một vài từ/cách diễn đạt tương đương nghĩa (ví dụ: "được khoảng 10 ngày rồi" ⇄ "mấy hôm rồi"; "Có cần em hỗ trợ thêm gì không chị?" ⇄ "chị cần em hỗ trợ gì nhắn em tư vấn thêm nhé ạ").\n' +
        '- TUYỆT ĐỐI KHÔNG: thêm ý mới, bớt ý, đổi cấu trúc câu hỏi, đổi thành văn phong trang trọng/khác thể loại, tự xưng "nhân viên CSKH", nhắc tới gọi điện, giới thiệu sản phẩm mới, hay chương trình ưu đãi nếu bản gốc không có.\n' +
        '- Độ dài từng phiên bản xấp xỉ bản gốc.\n' +
        'Trả về đúng 3 phiên bản, phân cách bằng dòng riêng chứa duy nhất "' + VARIANT_DELIM + '", không đánh số, không ghi chú gì thêm.';
      const data = await _aiCall_(prompt);
      if (data.error) throw new Error(data.error);
      let parts = (data.text || '').split(VARIANT_DELIM).map(s => s.trim()).filter(Boolean);
      if (parts.length < 2) parts = (data.text || '').split(/\n\s*\n/).map(s => s.trim()).filter(Boolean); // fallback neu AI khong theo dung dinh dang
      parts = parts.slice(0, 3);
      if (!parts.length) throw new Error('AI không trả về kịch bản nào, thử lại.');
      _bcVariantDraft[camp.id] = parts;
      renderVariantEditor_(camp, container);
    } catch (e) {
      alert('Lỗi tạo kịch bản: ' + e.message);
    } finally {
      const b = container.querySelector('.zai-kb-gen-btn');
      if (b) { b.disabled = false; b.textContent = '✨ Tạo 3 kịch bản AI'; }
    }
  }

  // Ve khung soan/duyet kich ban cho 1 chien dich: Kich ban 1 LUON la ban goc (CS go/sua truc tiep),
  // Kich ban 2-4 la AI sinh THEM (chi doi cau chu rat it so voi goc). CS xem/sua/duyet truoc khi luu —
  // chi kich ban da tich moi duoc dua vao vong luan phien khi gui.
  function renderVariantEditor_(camp, container) {
    container.innerHTML = '';
    const saved = _bcVariants[camp.id] || [];
    // saved[0] la kich ban goc da luu lan truoc (neu co), con lai la cac ban AI da duyet
    const savedCore = saved.length ? saved[0] : (camp.message || '');
    const savedAi = saved.length > 1 ? saved.slice(1) : [];
    const aiDraft = _bcVariantDraft[camp.id] || savedAi;

    addEl(container, 'div', { style: 'font-size:10px;color:#6b7280;margin:6px 0 4px', textContent: 'Kịch bản gốc (kịch bản 1 — dùng làm gốc để AI viết lại, chỉ nên sửa rất ít):' });
    const coreRow = addEl(container, 'div', { style: 'display:flex;gap:6px;align-items:flex-start;margin-bottom:6px;' });
    const coreCb = addEl(coreRow, 'input', { type: 'checkbox' });
    coreCb.checked = true; coreCb.style.marginTop = '6px';
    const coreCol = addEl(coreRow, 'div', { style: 'flex:1;min-width:0' });
    const coreTa = addEl(coreCol, 'textarea', { rows: 3 });
    coreTa.style.cssText = 'width:100%;box-sizing:border-box;font-size:11px;padding:6px;border:1px solid #d1d5db;border-radius:5px;resize:vertical;font-family:inherit;';
    coreTa.value = savedCore;
    attachExpandBtn_(coreCol, coreTa, 'Kịch bản 1 (gốc) — ' + (camp.label || camp.id));

    const genBtn = addEl(container, 'button', { className: 'zai-btn zai-btn-secondary zai-btn-sm zai-kb-gen-btn', textContent: '✨ Tạo 3 kịch bản AI' });
    genBtn.title = 'AI viết lại kịch bản gốc ở trên thành 3 bản khác, chỉ đổi câu chữ rất ít';
    genBtn.style.cssText = 'margin-bottom:6px;';
    genBtn.addEventListener('click', () => doGenerateVariants_(camp, coreTa.value, container));

    const listWrap = addEl(container, 'div', {});
    aiDraft.forEach((v, i) => {
      const row = addEl(listWrap, 'div', { style: 'display:flex;gap:6px;align-items:flex-start;margin-bottom:5px;' });
      const cb = addEl(row, 'input', { type: 'checkbox' });
      cb.checked = true; cb.style.marginTop = '6px';
      const col = addEl(row, 'div', { style: 'flex:1;min-width:0' });
      addEl(col, 'div', { style: 'font-size:10px;color:#15803d;font-weight:700;margin-bottom:2px', textContent: 'Kịch bản ' + (i + 2) + ' (AI, chỉ khác câu chữ)' });
      const ta = addEl(col, 'textarea', { rows: 3 });
      ta.style.cssText = 'width:100%;box-sizing:border-box;font-size:11px;padding:6px;border:1px solid #d1d5db;border-radius:5px;resize:vertical;font-family:inherit';
      ta.value = v;
      attachExpandBtn_(col, ta, 'Kịch bản ' + (i + 2) + ' — ' + (camp.label || camp.id));
      row.dataset.idx = i;
    });

    const btnRow2 = addEl(container, 'div', { style: 'display:flex;gap:6px;margin-top:4px;flex-wrap:wrap;' });
    const saveBtn = addEl(btnRow2, 'button', { className: 'zai-btn zai-btn-primary zai-btn-sm', textContent: '💾 Lưu kịch bản đã duyệt' });
    saveBtn.addEventListener('click', () => {
      const approved = [];
      if (coreCb.checked && coreTa.value.trim()) approved.push(coreTa.value.trim());
      [...listWrap.children].forEach(r => {
        if (r.querySelector('input[type="checkbox"]').checked) {
          const v = r.querySelector('textarea').value.trim();
          if (v) approved.push(v);
        }
      });
      if (!approved.length) { alert('Chưa chọn kịch bản nào để lưu.'); return; }
      _bcSaveVariants_(camp.id, approved);
      delete _bcVariantDraft[camp.id];
      _bcVariantOpenId = '';
      renderBroadcastList_();
    });
    const clearBtn = addEl(btnRow2, 'button', { className: 'zai-btn zai-btn-ghost zai-btn-sm', textContent: '🗑 Bỏ kịch bản, dùng 1 tin gốc' });
    clearBtn.addEventListener('click', () => {
      if (!window.confirm('Bỏ hết kịch bản đã lưu cho chiến dịch này? Sẽ quay lại gửi 1 nội dung gốc cho mọi khách.')) return;
      _bcSaveVariants_(camp.id, null);
      delete _bcVariantDraft[camp.id];
      _bcVariantOpenId = '';
      renderBroadcastList_();
    });
    const closeBtn = addEl(btnRow2, 'button', { className: 'zai-btn zai-btn-ghost zai-btn-sm', textContent: 'Đóng' });
    closeBtn.addEventListener('click', () => { delete _bcVariantDraft[camp.id]; _bcVariantOpenId = ''; renderBroadcastList_(); });
  }

  function renderBroadcastList_() {
    const box = document.getElementById('zai-bc-body');
    if (!box) return;
    box.innerHTML = '';

    // ── Bang dem 200 khach/ngay (rieng may nay) ──
    _bcCheckDailyReset_();
    const locked = _bcDailyLocked_();
    const dailyBox = document.createElement('div');
    dailyBox.style.cssText = 'border-radius:6px;padding:6px 8px;margin-bottom:8px;font-size:11px;' +
      (locked ? 'background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;' : 'background:#eff6ff;border:1px solid #bfdbfe;color:#1e40af;');
    dailyBox.innerHTML = '<div>📊 Hôm nay: <b>' + _bcDailyCount + '/' + BC_DAILY_LIMIT + '</b> khách đã gửi (tính chung mọi chiến dịch, trên máy này)</div>' +
      (locked ? '<div style="margin-top:3px">⚠️ Đã đạt ' + BC_DAILY_LIMIT + ' khách hôm nay — chiến dịch tạm ngưng. Bấm nút bên dưới nếu vẫn muốn gửi tiếp.</div>' : '');
    box.appendChild(dailyBox);
    if (locked) {
      const unlockBtn = document.createElement('button');
      unlockBtn.className = 'zai-btn zai-btn-secondary zai-btn-sm';
      unlockBtn.textContent = '🔓 Kích hoạt lại để gửi tiếp hôm nay';
      unlockBtn.style.marginBottom = '8px';
      unlockBtn.addEventListener('click', () => {
        if (window.confirm('Đã gửi ' + _bcDailyCount + ' khách hôm nay (vượt mốc ' + BC_DAILY_LIMIT + '). Vẫn muốn tiếp tục gửi thêm?')) _bcUnlockDaily_();
      });
      box.appendChild(unlockBtn);
    }

    // ── Banner CANH BAO khi co chien dich dang chay/tam dung (giai thich vi sao nut "Bat dau" khac bi mo/disable) ──
    if (_bcRunning) {
      const runningCamp = _bcQueue.find(c => c.id === _bcRunningCampId);
      const runBox = document.createElement('div');
      runBox.style.cssText = 'border-radius:6px;padding:6px 8px;margin-bottom:8px;font-size:11px;background:#fffbeb;border:1px solid #fde68a;color:#92400e;';
      runBox.innerHTML = '<div>⚡ ' + (_bcPaused ? 'ĐANG TẠM DỪNG' : 'ĐANG CHẠY') + ' chiến dịch "' +
        escHtml((runningCamp && (runningCamp.label || runningCamp.id)) || _bcRunningCampId || '?') +
        '" — các chiến dịch khác không bấm "Bắt đầu" được cho tới khi chiến dịch này Dừng hẳn.</div>';
      const forceResetBtn = document.createElement('button');
      forceResetBtn.className = 'zai-btn zai-btn-ghost zai-btn-sm';
      forceResetBtn.style.marginTop = '4px';
      forceResetBtn.textContent = '🔄 Bị kẹt? Buộc dừng & đặt lại';
      forceResetBtn.addEventListener('click', () => {
        if (window.confirm('Buộc dừng chiến dịch đang chạy và đặt lại trạng thái? Chỉ dùng khi nút "Bắt đầu" bị kẹt không bấm được.')) {
          _bcStopFlag = true;
          _bcPaused = false;
          _bcRunning = false;
          _bcRunningCampId = '';
          bcLog_('🔄 Đã buộc đặt lại trạng thái thủ công.');
          renderBroadcastList_();
        }
      });
      runBox.appendChild(forceResetBtn);
      box.appendChild(runBox);
    }

    // Toggle: co kiem tra khop Nick Zalo truoc khi gui khong
    const nickRow = document.createElement('label');
    nickRow.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:11px;color:#166534;margin-bottom:6px;cursor:pointer;';
    nickRow.innerHTML = '<input type="checkbox" id="zai-bc-checknick" style="margin:0"> Kiểm tra khớp Nick Zalo trước khi gửi (bật khi đã đồng bộ Nick theo khách)';
    box.appendChild(nickRow);
    const checknickEl = nickRow.querySelector('#zai-bc-checknick');
    checknickEl.checked = _bcCheckNick;
    checknickEl.addEventListener('change', () => { _bcCheckNick = checknickEl.checked; });

    // Bo loc: tim ten + khoang ngay tao
    const filterRow = document.createElement('div');
    filterRow.style.cssText = 'display:flex;flex-wrap:wrap;gap:4px;margin-bottom:6px;align-items:center;';
    filterRow.innerHTML =
      '<input id="zai-bc-search" type="text" placeholder="🔍 Tìm tên chiến dịch..." value="' + escHtml(_bcSearch) + '" style="flex:1;min-width:120px;padding:4px 8px;border:1px solid #d1d5db;border-radius:5px;font-size:11px;">' +
      '<input id="zai-bc-from" type="date" value="' + _bcDateFrom + '" title="Từ ngày" style="padding:3px 4px;border:1px solid #d1d5db;border-radius:5px;font-size:10px;width:105px;">' +
      '<input id="zai-bc-to" type="date" value="' + _bcDateTo + '" title="Đến ngày" style="padding:3px 4px;border:1px solid #d1d5db;border-radius:5px;font-size:10px;width:105px;">';
    box.appendChild(filterRow);
    filterRow.querySelector('#zai-bc-search').addEventListener('input', (e) => { _bcSearch = e.target.value; renderBroadcastList_(); setTimeout(() => { const el = document.getElementById('zai-bc-search'); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }, 0); });
    filterRow.querySelector('#zai-bc-from').addEventListener('change', (e) => { _bcDateFrom = e.target.value; renderBroadcastList_(); });
    filterRow.querySelector('#zai-bc-to').addEventListener('change', (e) => { _bcDateTo = e.target.value; renderBroadcastList_(); });

    // Danh sach chien dich — khung CUON
    const listWrap = document.createElement('div');
    listWrap.style.cssText = 'max-height:240px;overflow-y:auto;padding-right:2px;';
    const visible = _bcQueue.filter(_bcCampVisible_);
    if (!visible.length) {
      listWrap.innerHTML = '<div style="font-size:11px;color:#6b7280;padding:6px 0">' + (_bcShowHidden ? 'Không có chiến dịch nào đã ẩn.' : 'Không có chiến dịch nào đang chờ gửi (khớp bộ lọc).') + '</div>';
    } else {
      visible.forEach(camp => {
        const serverOff = (camp.status || 'active') === 'paused'; // admin tat tu Sasum -> khoa voi moi nguoi
        const isActive = !serverOff && !!_bcActive[camp.id];      // kich hoat rieng tren may nay
        const isRunningThis = _bcRunning && _bcRunningCampId === camp.id;
        const card = document.createElement('div');
        card.style.cssText = 'background:#fff;border:1px solid ' + (isActive ? '#bbf7d0' : '#e5e7eb') + ';border-radius:7px;padding:8px 10px;margin-bottom:6px;font-size:12px;' + (isActive ? '' : 'opacity:.75;');
        const dateStr = camp.createdAt ? new Date(camp.createdAt).toLocaleDateString('vi-VN') : '';
        const badge = serverOff ? 'ADMIN ĐÃ TẮT' : (isActive ? 'ĐANG KÍCH HOẠT' : 'CHƯA KÍCH HOẠT');
        const badgeCss = serverOff ? 'background:#fef2f2;color:#dc2626' : (isActive ? 'background:#dcfce7;color:#15803d' : 'background:#f3f4f6;color:#6b7280');
        card.innerHTML =
          '<div style="display:flex;align-items:center;gap:6px;margin-bottom:3px">' +
            '<span style="font-weight:700;flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + escHtml(camp.label || camp.id) + '</span>' +
            '<span style="font-size:9px;font-weight:700;border-radius:10px;padding:1px 7px;' + badgeCss + '">' + badge + '</span>' +
          '</div>' +
          '<div style="color:#6b7280;font-size:11px;margin-bottom:6px">Còn ' + camp.pendingPhones.length + '/' + camp.total + ' khách chưa gửi &middot; ' + (camp.images || []).length + ' ảnh' + (dateStr ? ' &middot; tạo ' + dateStr : '') + '</div>';
        const varCount = (_bcVariants[camp.id] || []).length;
        if (varCount) {
          const vb = document.createElement('div');
          vb.style.cssText = 'font-size:10px;color:#15803d;margin:-3px 0 6px;';
          vb.textContent = '🔀 Đang luân phiên ' + varCount + ' kịch bản đã duyệt';
          card.appendChild(vb);
        }
        const btnRow = document.createElement('div');
        btnRow.style.cssText = 'display:flex;gap:5px;flex-wrap:wrap;';

        if (isRunningThis) {
          const pauseBtn = document.createElement('button');
          pauseBtn.className = 'zai-btn zai-btn-ghost zai-btn-sm';
          pauseBtn.textContent = _bcPaused ? '▶ Tiếp tục' : '⏸ Tạm dừng';
          pauseBtn.addEventListener('click', () => {
            _bcPaused = !_bcPaused;
            pauseBtn.textContent = _bcPaused ? '▶ Tiếp tục' : '⏸ Tạm dừng';
            bcLog_(_bcPaused ? 'Đã tạm dừng.' : 'Tiếp tục gửi.');
          });
          const stopBtn = document.createElement('button');
          stopBtn.className = 'zai-btn zai-btn-ghost zai-btn-sm';
          stopBtn.textContent = '⏹ Dừng hẳn';
          stopBtn.addEventListener('click', () => { _bcStopFlag = true; bcLog_('Đã yêu cầu dừng — sẽ dừng sau khách hiện tại.'); });
          btnRow.appendChild(pauseBtn);
          btnRow.appendChild(stopBtn);
        } else {
          const startBtn = document.createElement('button');
          startBtn.className = 'zai-btn zai-btn-primary zai-btn-sm';
          startBtn.textContent = '▶ Bắt đầu';
          startBtn.disabled = _bcRunning || !isActive || locked;
          startBtn.title = serverOff ? 'Admin đã tắt chiến dịch này trên CRM' : (!isActive ? 'Bấm "⏻ Kích hoạt" trước — chỉ áp dụng trên máy của bạn' : (locked ? 'Đã đạt ' + BC_DAILY_LIMIT + ' khách hôm nay — bấm "🔓 Kích hoạt lại" ở trên trước' : (_bcRunning ? 'Đang có chiến dịch khác chạy' : '')));
          startBtn.addEventListener('click', () => startBroadcast_(camp));
          btnRow.appendChild(startBtn);
        }

        const togBtn = document.createElement('button');
        togBtn.className = 'zai-btn zai-btn-secondary zai-btn-sm';
        togBtn.textContent = _bcActive[camp.id] ? '⏻ Tắt' : '⏻ Kích hoạt';
        togBtn.title = 'Chỉ áp dụng trên máy này — CS nào kích hoạt thì máy đó mới chạy được';
        togBtn.disabled = isRunningThis || serverOff;
        togBtn.addEventListener('click', () => _bcToggleActive_(camp.id, !_bcActive[camp.id]));
        btnRow.appendChild(togBtn);

        const hideBtn = document.createElement('button');
        hideBtn.className = 'zai-btn zai-btn-ghost zai-btn-sm';
        hideBtn.textContent = _bcShowHidden ? '👁 Bỏ ẩn' : '🙈 Ẩn';
        hideBtn.disabled = isRunningThis;
        hideBtn.addEventListener('click', () => _bcToggleHide_(camp.id, !_bcShowHidden));
        btnRow.appendChild(hideBtn);

        const kbBtn = document.createElement('button');
        kbBtn.className = 'zai-btn zai-btn-ghost zai-btn-sm';
        kbBtn.textContent = _bcVariantOpenId === camp.id ? '✕ Đóng kịch bản' : '🤖 Kịch bản';
        kbBtn.title = '1 kịch bản gốc + 3 kịch bản AI (chỉ khác câu chữ rất ít) để luân phiên gửi';
        kbBtn.disabled = isRunningThis;
        kbBtn.addEventListener('click', () => {
          _bcVariantOpenId = (_bcVariantOpenId === camp.id) ? '' : camp.id;
          renderBroadcastList_();
        });
        btnRow.appendChild(kbBtn);

        card.appendChild(btnRow);

        if (_bcVariantOpenId === camp.id) {
          const kbContainer = document.createElement('div');
          kbContainer.style.cssText = 'margin-top:8px;padding-top:8px;border-top:1px dashed #d1d5db;';
          card.appendChild(kbContainer);
          renderVariantEditor_(camp, kbContainer);
        }

        listWrap.appendChild(card);
      });
    }
    box.appendChild(listWrap);

    // Link xem/an danh sach da an
    const hiddenCount = _bcQueue.filter(c => _bcHidden[c.id]).length;
    if (hiddenCount || _bcShowHidden) {
      const hl = document.createElement('a');
      hl.href = '#';
      hl.style.cssText = 'display:block;font-size:10px;color:#6b7280;text-decoration:underline;margin-top:2px;';
      hl.textContent = _bcShowHidden ? '← Quay lại danh sách chính' : ('Xem ' + hiddenCount + ' chiến dịch đã ẩn');
      hl.addEventListener('click', (e) => { e.preventDefault(); _bcShowHidden = !_bcShowHidden; renderBroadcastList_(); });
      box.appendChild(hl);
    }

    // Trang thai + log — hien khi dang chay
    const ctrl = document.createElement('div');
    ctrl.id = 'zai-bc-ctrl';
    ctrl.style.cssText = 'margin-top:6px;display:' + (_bcRunning ? 'block' : 'none') + ';';
    ctrl.innerHTML =
      '<div id="zai-bc-status" style="font-size:11px;color:#166534;margin-bottom:4px;"></div>' +
      '<div id="zai-bc-log" style="font-size:10px;color:#6b7280;max-height:120px;overflow-y:auto;background:#f9fafb;border:1px solid #e5e7eb;border-radius:5px;padding:5px;"></div>';
    box.appendChild(ctrl);
  }

  // Tim va mo doan chat cua 1 SDT bang cach go vao o tim kiem cua Zalo
  async function openZaloChatByPhone_(phone) {
    const SEARCH_SELS = [
      'input[placeholder*="Tìm kiếm"]',
      'input[placeholder*="Tìm"]',
      '[class*="search-box"] input',
      '[class*="search"] input[type="text"]',
      'input[class*="search"]',
    ];
    let searchEl = null;
    for (const sel of SEARCH_SELS) {
      try { const el = document.querySelector(sel); if (el) { searchEl = el; break; } } catch (e) {}
    }
    if (!searchEl) { bcLog_('⏭ Không tìm thấy ô tìm kiếm Zalo — bỏ qua: ' + phone); return false; }

    // Tim bang 9 SO CUOI (bo so 0 dau) — Zalo khop ca so luu 84xxx / 0xxx
    const q9 = phone.slice(-9);
    searchEl.focus();
    try {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(searchEl, q9);
    } catch (e) { searchEl.value = q9; }
    searchEl.dispatchEvent(new Event('input', { bubbles: true }));
    await sleep_(1200);

    const RESULT_SELS = [
      '[class*="search-result"] [class*="item"]',
      '[class*="searchResult"] [class*="item"]',
      '[class*="result-list"] [class*="item"]',
      '[class*="contact-item"]',
      '[class*="result"] [class*="item"]',
    ];
    let target = null;
    for (const sel of RESULT_SELS) {
      try {
        const items = [...document.querySelectorAll(sel)];
        // Khop theo CHU SO trong ket qua (bo khoang trang/dinh dang): chua 9 so cuoi la trung
        target = items.find(it => ((it.textContent || '').replace(/\D/g, '')).includes(q9));
        if (target) break;
      } catch (e) {}
    }
    if (!target) { bcLog_('⏭ Không tìm thấy — bỏ qua: ' + phone); return false; }

    target.click();
    await sleep_(1200);

    for (let i = 0; i < 8; i++) {
      const name = getCurrentChatName();
      if (name) {
        const nd = name.replace(/\D/g, '');
        if (extractPhone(name) === phone || nd.includes(q9)) return true;
      }
      await sleep_(400);
    }
    bcLog_('⚠️ Đã mở chat nhưng chưa xác nhận khớp đúng khách: ' + phone + ' (vẫn thử gửi)');
    return true;
  }

  function findZaloComposeInput_() {
    const INPUT_SELS = [
      '[class*="chat-input"] [contenteditable]',
      '[class*="message-input"] [contenteditable]',
      '[class*="input-box"] [contenteditable]',
      '[class*="input-area"] [contenteditable]',
      '[class*="editor"] [contenteditable]',
      '[contenteditable="true"]',
    ];
    for (const sel of INPUT_SELS) {
      try {
        const els = [...document.querySelectorAll(sel)];
        const el = els.find(e => { const r = e.getBoundingClientRect(); return r.height > 20 && r.height < 300 && r.width > 100; });
        if (el) return el;
      } catch (e) {}
    }
    return null;
  }

  function insertZaloText_(inputEl, text) {
    if (!text || !text.trim()) return;
    inputEl.focus();
    const sel = window.getSelection();
    const range = document.createRange();
    range.selectNodeContents(inputEl);
    sel.removeAllRanges(); sel.addRange(range);
    document.execCommand('delete', false);
    document.execCommand('insertText', false, text);
    inputEl.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }));
  }

  async function fetchAsFile_(url, filename) {
    const res = await fetch(url);
    const blob = await res.blob();
    return new File([blob], filename, { type: blob.type || 'image/jpeg' });
  }

  // Gan anh vao input file an cua Zalo bang DataTransfer (khong the set input.files truc tiep)
  async function attachZaloImages_(imageUrls) {
    const FILE_INPUT_SELS = [
      'input[type="file"][accept*="image"]',
      'input[type="file"]',
    ];
    let fileInput = null;
    for (const sel of FILE_INPUT_SELS) {
      try { const el = document.querySelector(sel); if (el) { fileInput = el; break; } } catch (e) {}
    }
    if (!fileInput) { bcLog_('❌ Không tìm thấy input đính kèm ảnh của Zalo'); return false; }

    const files = [];
    for (let i = 0; i < imageUrls.length; i++) {
      try { files.push(await fetchAsFile_(imageUrls[i], 'img_' + i + '.jpg')); }
      catch (e) { bcLog_('⚠️ Lỗi tải ảnh ' + (i + 1) + ': ' + e.message); }
    }
    if (!files.length) return false;

    try {
      const dt = new DataTransfer();
      files.forEach(f => dt.items.add(f));
      fileInput.files = dt.files;
      fileInput.dispatchEvent(new Event('change', { bubbles: true }));
      await sleep_(1200);
      return true;
    } catch (e) {
      bcLog_('❌ Lỗi gắn ảnh: ' + e.message);
      return false;
    }
  }

  function clickZaloSendOrEnter_(inputEl) {
    const SEND_SELS = ['button[class*="send"]', '[class*="btn-send"]', '[class*="sendBtn"]', '[class*="send-btn"]', '[class*="icon-send"]'];
    for (const s of SEND_SELS) {
      try { const b = document.querySelector(s); if (b) { b.click(); return true; } } catch (e) {}
    }
    if (inputEl) {
      inputEl.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', keyCode: 13, which: 13, bubbles: true }));
      inputEl.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', keyCode: 13, which: 13, bubbles: true }));
      return true;
    }
    return false;
  }

  // ── TU DONG CAP NHAT TINH TRANG KET BAN ZALO VE SASUM ──
  // Quy uoc doc tu giao dien chat dang mo:
  //  - Co nut/banner "Gửi kết bạn" / "Gửi yêu cầu kết bạn"  -> Chưa kết bạn
  //  - Co "Đã gửi lời mời/yêu cầu" / "Hủy yêu cầu" / "Thu hồi" -> Chưa đồng ý (da gui, cho chap nhan)
  //  - Ten khach co chu CTN -> Chặn (da ket ban nhung chan tin nhan)
  //  - Ten khach co chu NHD -> Zalo ngừng hd (tai khoan ngung hoat dong)
  //  - Khong thay gi -> Đã kết bạn
  function detectZaloFriendStatus_() {
    const name = getCurrentChatName() || '';
    if (/\bNHD\b/i.test(name)) return 'Zalo ngừng hd';
    if (/\bCTN\b/i.test(name)) return 'Chặn';
    let sawSend = false, sawPending = false;
    try {
      const els = document.querySelectorAll('button, a, span, div');
      for (const el of els) {
        if (el.children && el.children.length > 0) continue;
        const t = (el.textContent || '').trim();
        if (!t || t.length > 70) continue;
        const tl = t.toLowerCase();
        if (/hủy yêu cầu|đã gửi (lời mời|yêu cầu)|thu hồi lời mời/.test(tl)) { sawPending = true; break; }
        if (/^gửi kết bạn$|gửi yêu cầu kết bạn/.test(tl)) sawSend = true;
      }
    } catch (e) {}
    if (sawPending) return 'Chưa đồng ý';
    if (sawSend) return 'Chưa kết bạn';
    return 'Đã kết bạn';
  }

  // Cap nhat len Sasum (chi ghi khi khac gia tri hien tai -> khach da update roi thi tu bo qua)
  async function autoUpdateZaloStatus_(phone) {
    if (!GAS_URL || !phone) return;
    try {
      const st = detectZaloFriendStatus_();
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=lookup&phone=' + encodeURIComponent(phone), { redirect: 'follow' });
      const d = await r.json();
      const care = (d && d.care) || null;
      if (care && (care.zalo || '') === st) return; // da dung trang thai nay roi -> bo qua
      // FIX: dung action ghi hep 'syncZaloFriendStatus' thay vi 'saveSingle' — tranh ghi de
      // status/cs/note/schedules cua khach bang du lieu lookup co the da cu tai thoi diem ghi.
      await fetch(GAS_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'syncZaloFriendStatus', rows: [{ phone: phone, zalo: st, scannedBy: _currentCS || '', nick: _currentZaloNick || '' }] }),
        headers: { 'Content-Type': 'text/plain' }
      });
      bcLog_('🔗 Cập nhật Zalo "' + st + '" → CRM: ' + phone);
    } catch (e) {}
  }

  async function startBroadcast_(camp) {
    if (_bcRunning) { bcLog_('Đang có chiến dịch chạy, vui lòng dừng trước khi bắt đầu chiến dịch khác.'); return; }
    if ((camp.status || 'active') === 'paused') { alert('Chiến dịch "' + (camp.label || camp.id) + '" đã bị Admin tắt trên CRM.'); return; }
    if (!_bcActive[camp.id]) { alert('Chiến dịch "' + (camp.label || camp.id) + '" chưa được kích hoạt trên máy này. Bấm "⏻ Kích hoạt" trước khi gửi.'); return; }
    if (_bcDailyLocked_()) { alert('Đã đạt ' + BC_DAILY_LIMIT + ' khách hôm nay trên máy này. Bấm "🔓 Kích hoạt lại để gửi tiếp hôm nay" ở phía trên trước khi bắt đầu.'); return; }

    // Kiem tra khop Nick Zalo (chi khi nguoi dung bat tuy chon nay)
    if (_bcCheckNick) {
      if (camp.expectedNick) {
        if (_currentZaloNick !== camp.expectedNick) {
          alert('⚠️ Nick Zalo đang dùng ("' + (_currentZaloNick || '(chưa chọn)') +
            '") KHÔNG khớp với Nick phụ trách của chiến dịch "' + (camp.label || camp.id) + '" ("' + camp.expectedNick +
            '"). Vui lòng chuyển đúng Nick Zalo (ở thanh 💬 Nick phía trên) rồi thử lại.');
          return;
        }
      } else {
        if (!window.confirm('Chiến dịch "' + (camp.label || camp.id) + '" chưa có dữ liệu Nick Zalo để so khớp (chưa đồng bộ). Vẫn tiếp tục gửi?')) return;
      }
    }

    const varCount = (_bcVariants[camp.id] || []).length;
    const remainToday = Math.max(0, BC_DAILY_LIMIT - _bcDailyCount);
    const confirmMsg = 'Sẽ TỰ ĐỘNG gửi tin + ' + (camp.images || []).length + ' ảnh cho ' +
      camp.pendingPhones.length + ' khách trong chiến dịch "' + (camp.label || camp.id) +
      '".\n' + (varCount ? ('Sẽ luân phiên ' + varCount + ' kịch bản đã duyệt.\n') : '') +
      'Còn được gửi ' + remainToday + '/' + BC_DAILY_LIMIT + ' khách hôm nay trên máy này (đạt mốc sẽ tự dừng).' +
      '\n\nExtension sẽ tự mở từng đoạn chat và gửi, có nghỉ giữa các khách để tránh bị Zalo hạn chế. ' +
      'Bạn có thể Tạm dừng / Dừng hẳn bất cứ lúc nào.\n\nTiếp tục?';
    if (!window.confirm(confirmMsg)) return;

    if (!_currentCS) { alert('Chưa chọn CS ở thanh 👤 CS phía trên. Chọn đúng tên CS của bạn rồi mới bắn được.'); return; }

    _bcRunning = true; _bcPaused = false; _bcStopFlag = false;
    _bcRunningCampId = camp.id;
    _bcLog = [];
    renderBroadcastList_();
    bcLog_('Bắt đầu chiến dịch "' + (camp.label || camp.id) + '" — ' + camp.pendingPhones.length + ' khách.');

    let sentCount = 0, failCount = 0, skipCount = 0;
    const total = camp.pendingPhones.length;

    let dailyCapHit = false;

    // BOC try/finally QUANH TOAN BO VONG LAP: neu co loi bat ngo (ngoai du kien) xay ra,
    // _bcRunning VAN duoc dua ve false o cuoi cung — tranh ket cung "Bat dau" mai mai
    // khien cac chien dich khac khong the bam nut chay duoc nua.
    try {
      for (let idx = 0; idx < camp.pendingPhones.length; idx++) {
        if (_bcStopFlag) break;
        while (_bcPaused && !_bcStopFlag) { await sleep_(1000); }
        if (_bcStopFlag) break;

        if (_bcDailyLocked_()) {
          dailyCapHit = true;
          bcLog_('🛑 Đã đạt ' + BC_DAILY_LIMIT + ' khách hôm nay trên máy này — tạm ngưng chiến dịch.');
          break;
        }

        const phone = camp.pendingPhones[idx];
        const statusEl = document.getElementById('zai-bc-status');
        if (statusEl) statusEl.textContent = 'Đang gửi ' + (idx + 1) + '/' + total + ' — ' + phone;

        // BAT BUOC: chi gui khach co CS CHAM SOC = CS dang chon tren Zalo AI
        const custCS = ((camp.perPhoneCS && camp.perPhoneCS[phone]) || '').toLowerCase();
        if (custCS !== _currentCS.toLowerCase()) {
          skipCount++;
          bcLog_('⏭ Bỏ qua (CS chăm sóc: ' + (custCS || 'chưa gán') + '): ' + phone);
          continue;
        }

        // Dinh tuyen theo Nick Zalo: neu khach da co du lieu nick ket ban (tu CareData.nickZalos)
        // va nick dang dung KHONG nam trong do -> bo qua NHUNG KHONG danh dau len server,
        // de CS mo dung nick van gui duoc cho khach nay.
        const custNicks = (camp.perPhoneNick && camp.perPhoneNick[phone]) || [];
        if (_currentZaloNick && Array.isArray(custNicks) && custNicks.length && !custNicks.includes(_currentZaloNick)) {
          skipCount++;
          bcLog_('⏭ Bỏ qua (khách kết bạn nick khác: ' + custNicks.join(', ') + '): ' + phone);
          continue;
        }

        try {
          const opened = await openZaloChatByPhone_(phone);
          if (!opened) {
            // KHONG danh dau len server — nick khac van gui duoc cho khach nay
            skipCount++;
          } else {
            await sleep_(600);
            // Tu dong doc tinh trang ket ban tu giao dien chat -> update ve Sasum (khong chan luong gui)
            autoUpdateZaloStatus_(phone).catch(() => {});
            const inputEl = findZaloComposeInput_();
            if (!inputEl) {
              failCount++;
              bcLog_('❌ Không tìm thấy ô soạn tin cho: ' + phone + ' (sẽ thử lại ở lần chạy sau)');
            } else {
              if (camp.images && camp.images.length) await attachZaloImages_(camp.images);
              let personalMsg, variantNo;
              if (camp.perPhoneMsg && camp.perPhoneMsg[phone]) {
                personalMsg = camp.perPhoneMsg[phone]; variantNo = 0;
              } else {
                const picked = _bcPickVariantMsg_(camp, sentCount);
                personalMsg = picked.text; variantNo = picked.variantNo;
              }
              insertZaloText_(inputEl, personalMsg);
              await sleep_(400);
              clickZaloSendOrEnter_(inputEl);
              sentCount++;
              _bcIncrementDaily_();
              await markBroadcastServer_(camp.id, phone, 'sent');
              bcLog_('✅ Đã gửi' + (variantNo ? ' (kịch bản ' + variantNo + ')' : '') + ': ' + phone + ' — hôm nay ' + _bcDailyCount + '/' + BC_DAILY_LIMIT);
            }
          }
        } catch (e) {
          failCount++;
          bcLog_('❌ Lỗi với ' + phone + ': ' + e.message + ' (sẽ thử lại ở lần chạy sau)');
        }

        if (_bcStopFlag) break;

        const doneSoFar = sentCount + failCount + skipCount;
        if (doneSoFar > 0 && doneSoFar % _bcBatchPauseEvery === 0 && idx < camp.pendingPhones.length - 1) {
          bcLog_('⏳ Nghỉ ' + _bcBatchPauseMin + ' phút sau ' + _bcBatchPauseEvery + ' tin để tránh bị Zalo hạn chế...');
          await sleep_(_bcBatchPauseMin * 60 * 1000);
        } else if (idx < camp.pendingPhones.length - 1) {
          await sleep_(randDelayMs_(_bcDelayMinSec, _bcDelayMaxSec));
        }
      }
    } catch (e) {
      bcLog_('❌ Chiến dịch dừng do lỗi ngoài dự kiến: ' + (e && e.message ? e.message : e));
    } finally {
      // LUON LUON chay du co loi hay khong -> khong bao gio ket _bcRunning=true mai mai
      _bcRunning = false;
      _bcRunningCampId = '';
    }

    const statusEl = document.getElementById('zai-bc-status');
    const summary = 'Hoàn tất: ' + sentCount + ' đã gửi, ' + failCount + ' lỗi, ' + skipCount + ' bỏ qua.' +
      (dailyCapHit ? ' Đã dừng vì đạt ' + BC_DAILY_LIMIT + ' khách/ngày — bấm "🔓 Kích hoạt lại" nếu muốn gửi tiếp.' : '');
    if (statusEl) statusEl.textContent = summary;
    bcLog_('🏁 ' + summary);
    renderBroadcastList_();
    await loadBroadcastQueue_();
  }

  // ═══════════════════════════════════════════════════════════════
  //  QUET DANH BA ZALO — du phong khi khach chua co du lieu trong Sasum.
  //  Doc cac dong text co chua SDT dang hien tren man hinh (danh ba/tin nhan Zalo),
  //  suy ra trang thai KET BAN theo quy uoc:
  //    - Ten co chu NHD                          -> "Zalo ngừng hd"
  //    - Ten co chu CTN                          -> "Chặn"
  //    - Thay "Chưa đồng ý"                      -> "Chưa đồng ý"
  //    - Thay "Gửi kết bạn" / "Gửi yêu cầu kết bạn" -> "Chưa kết bạn"
  //    - Con lai (thay ten hoac chi thay SDT, KHONG co dau hieu tren) -> "Đã kết bạn"
  //      (chi thay SDT khong co nghia la chua ket ban — Zalo van co the hien SDT lam
  //      ten hien thi ngay ca khi da ket ban, vi khach chua dat ten hoac CS chua luu ten rieng)
  //  Ket qua luon duoc CS xem lai va co the sua truoc khi dong bo — khong tu dong gui gi ca.
  // ═══════════════════════════════════════════════════════════════
  // Vùng KHÔNG được quét: khung tin nhắn (chat bubble) + ô soạn tin — SĐT khách gõ trong
  // nội dung chat KHÔNG được tính, chỉ lấy SĐT hiển thị trong danh bạ / tên đã lưu trên Zalo
  // (sidebar danh sách hội thoại, kết quả tìm kiếm, tiêu đề đoạn chat, thẻ thông tin liên hệ).
  function _zaloExcludedContainers_() {
    const sels = [
      '[class*="chat-content"]', '[class*="message-list"]', '[class*="conversation-content"]',
      '[class*="msg-list"]', '[class*="MessageBox"]', '[contenteditable]',
      '[class*="chat-input"]', '[class*="message-input"]', '[class*="input-box"]', '[class*="input-area"]'
    ];
    const out = [];
    sels.forEach(sel => { try { out.push(...document.querySelectorAll(sel)); } catch (e) {} });
    return out;
  }
  function _isInsideExcluded_(el, excluded) {
    for (const ex of excluded) { if (ex.contains(el)) return true; }
    return false;
  }
  function scanZaloFriendStatus_() {
    const RE = /^(.*?)\b(0[3-9]\d{8})\b(.*)$/;
    const excluded = _zaloExcludedContainers_();
    // Gom TẤT CẢ lần khớp cho mỗi SĐT, sau đó chọn kết quả TỐT NHẤT (có dấu hiệu rõ ràng nhất)
    // thay vì chỉ lấy lần gặp đầu tiên trong DOM — tránh bị 1 khớp "trơ SĐT" (không có dấu hiệu gì)
    // đè lên kết quả có dấu hiệu chắc chắn (NHD/CTN/Chưa đồng ý/Gửi kết bạn) xuất hiện ở chỗ khác.
    const byPhone = {};
    const all = document.querySelectorAll('body *');
    for (const el of all) {
      if (el.children && el.children.length > 0) continue; // chi lay leaf de tranh trung text lap cua the cha
      if (_isInsideExcluded_(el, excluded)) continue; // bỏ qua khung chat + ô soạn tin
      const text = (el.textContent || '').trim();
      if (!text || text.length > 120) continue;
      const m = text.match(RE);
      if (!m) continue;
      const phone = normPhone(m[2]);
      if (!phone) continue;
      const namePart = (m[1] || '').replace(/[,\-–]\s*$/, '').trim();
      let status, score;
      if (/\bNHD\b/i.test(text)) { status = 'Zalo ngừng hd'; score = 3; }
      else if (/\bCTN\b/i.test(text)) { status = 'Chặn'; score = 3; }
      else if (/chưa\s*đồng\s*ý/i.test(text)) { status = 'Chưa đồng ý'; score = 3; }
      else if (/gửi\s*(yêu\s*cầu\s*)?kết\s*bạn/i.test(text)) { status = 'Chưa kết bạn'; score = 3; }
      else { status = 'Đã kết bạn'; score = namePart ? 2 : 1; }
      const cand = { phone, rawName: text, nameGuess: namePart || phone, zaloStatus: status, _score: score };
      const cur = byPhone[phone];
      if (!cur || cand._score > cur._score) byPhone[phone] = cand;
    }
    return Object.values(byPhone).map(r => ({ phone: r.phone, rawName: r.rawName, nameGuess: r.nameGuess, zaloStatus: r.zaloStatus }));
  }

  function renderZsPreview_(rows) {
    const box = document.getElementById('zai-zs-preview');
    if (!box) return;
    if (!rows.length) { box.innerHTML = '<div style="font-size:11px;color:#6b7280">Không tìm thấy số điện thoại nào trên màn hình hiện tại. Thử cuộn/mở danh bạ rồi quét lại.</div>'; return; }
    box.innerHTML =
      '<div style="font-size:11px;color:#166534;margin-bottom:5px">Tìm thấy ' + rows.length + ' khách — kiểm tra lại trạng thái (có thể sửa) rồi bấm Đồng bộ:</div>' +
      '<div style="max-height:220px;overflow-y:auto;border:1px solid #e5e7eb;border-radius:6px;background:#fff;">' +
      rows.map((r, i) =>
        '<div style="display:flex;gap:6px;align-items:center;padding:5px 8px;font-size:11px;border-bottom:1px solid #f3f4f6;">' +
          '<input type="checkbox" class="zai-zs-chk" data-i="' + i + '" checked>' +
          '<span style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + escHtml(r.nameGuess) + ' — <b>' + escHtml(r.phone) + '</b></span>' +
          '<button type="button" class="zai-zs-copy" data-i="' + i + '" title="Copy số điện thoại" style="flex:0 0 auto;font-size:11px;padding:2px 6px;border:1px solid #d1d5db;border-radius:4px;background:#fff;cursor:pointer;">📋</button>' +
          '<select class="zai-zs-status" data-i="' + i + '" style="font-size:10px;padding:1px 3px;border:1px solid #d1d5db;border-radius:4px;">' +
            ZALO_STATUSES.filter(s => s).map(s => '<option value="' + escHtml(s) + '"' + (s === r.zaloStatus ? ' selected' : '') + '>' + escHtml(s) + '</option>').join('') +
          '</select>' +
        '</div>'
      ).join('') +
      '</div>' +
      '<button class="zai-btn zai-btn-primary zai-btn-sm" id="zai-zs-sync-btn" style="margin-top:6px;width:100%">☁ Đồng bộ trạng thái kết bạn lên CRM</button>' +
      '<div id="zai-zs-sync-status" style="font-size:11px;color:#00b14f;margin-top:4px"></div>';
    document.getElementById('zai-zs-sync-btn').addEventListener('click', () => syncZsRows_(rows));
    box.querySelectorAll('.zai-zs-copy').forEach(btn => {
      btn.addEventListener('click', () => {
        const i = parseInt(btn.dataset.i, 10);
        const phone = rows[i] ? rows[i].phone : '';
        if (!phone) return;
        navigator.clipboard.writeText(phone).then(() => {
          const old = btn.textContent;
          btn.textContent = '✓';
          setTimeout(() => { btn.textContent = old; }, 1200);
        }).catch(() => {});
      });
    });
  }

  // Hoi ban GAS dang chay tren URL hien tai (de doi chieu khi loi Unknown action)
  async function _gasDeployedVer_() {
    try {
      const sep = GAS_URL.includes('?') ? '&' : '?';
      const r = await fetch(GAS_URL + sep + 'action=count', { redirect: 'follow' });
      const d = await r.json();
      return (d && d.ver) ? String(d.ver) : '(không rõ)';
    } catch (e) { return '(không kết nối được)'; }
  }

  async function syncZsRows_(rows) {
    if (!GAS_URL) { showError('Chưa cài đặt URL GAS.'); return; }
    const checks = [...document.querySelectorAll('.zai-zs-chk')].filter(c => c.checked);
    let selected = checks.map(c => {
      const i = parseInt(c.dataset.i, 10);
      const selEl = document.querySelector('.zai-zs-status[data-i="' + i + '"]');
      return { phone: rows[i].phone, zalo: selEl ? selEl.value : rows[i].zaloStatus, scannedBy: _currentCS || '', nick: _currentZaloNick || '' };
    });
    if (!selected.length) { showMsg('zai-zs-sync-status', 'Chưa chọn dòng nào.', 2500); return; }
    const btn = document.getElementById('zai-zs-sync-btn');
    if (btn) { btn.disabled = true; btn.textContent = 'Đang kiểm tra...'; }
    try {
      // Buoc 1: dry-run - kiem tra SDT nao dang doi trang thai da duoc CS khac ghi nhan truoc do
      const chkRes = await fetch(GAS_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'syncZaloFriendStatus', rows: selected, dryRun: true }),
        redirect: 'follow'
      });
      const chkData = await chkRes.json();
      if (!chkData.ok) {
        let em = 'Lỗi: ' + (chkData.error || 'không rõ');
        if (String(chkData.error || '').indexOf('Unknown action') !== -1) {
          const dv = await _gasDeployedVer_();
          em += ' — URL này đang chạy GAS bản ' + dv + '. Vào Apps Script → Deploy → Manage deployments → tìm deployment có URL TRÙNG với URL trong ⚙ của Duyên AI → ✏ → New version → Deploy.';
        }
        showMsg('zai-zs-sync-status', em, 15000); return;
      }

      const conflicts = chkData.conflicts || [];
      if (conflicts.length) {
        const lines = conflicts.map(c =>
          '• ' + c.phone + ': "' + c.oldZalo + '"' + (c.oldCs ? ' (CS ' + c.oldCs + (c.oldNick ? ', nick ' + c.oldNick : '') + ')' : '') +
          ' → sẽ đổi thành "' + c.newZalo + '"'
        ).join('\n');
        const ok = window.confirm(
          '⚠️ ' + conflicts.length + ' SĐT sau đã được CS khác ghi nhận trạng thái Zalo khác:\n\n' + lines +
          '\n\nBạn có muốn GHI ĐÈ trạng thái mới cho các SĐT này không?\n' +
          '(Bấm Hủy sẽ vẫn đồng bộ các SĐT còn lại, bỏ qua riêng các SĐT xung đột này)'
        );
        if (!ok) {
          const conflictPhones = new Set(conflicts.map(c => c.phone));
          selected = selected.filter(r => !conflictPhones.has(r.phone));
          if (!selected.length) { showMsg('zai-zs-sync-status', 'Đã bỏ qua toàn bộ do có xung đột và bạn chọn không ghi đè.', 4000); return; }
        }
      }

      // Buoc 2: ghi that su danh sach da xac nhan
      if (btn) btn.textContent = 'Đang đồng bộ...';
      const res = await fetch(GAS_URL, {
        method: 'POST',
        body: JSON.stringify({ action: 'syncZaloFriendStatus', rows: selected }),
        redirect: 'follow'
      });
      const d = await res.json();
      if (d.ok) {
        const skipped = conflicts.length && selected.length < checks.length ? (checks.length - selected.length) : 0;
        showMsg('zai-zs-sync-status', '✓ Đã đồng bộ ' + ((d.updated||0) + (d.appended||0)) + ' khách lên CRM' + (skipped ? ' (bỏ qua ' + skipped + ' SĐT xung đột)' : ''), 4500);
      }
      else showMsg('zai-zs-sync-status', 'Lỗi: ' + (d.error || 'không rõ'), 4000);
    } catch (e) {
      showMsg('zai-zs-sync-status', 'Lỗi kết nối: ' + e.message, 4000);
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '☁ Đồng bộ trạng thái kết bạn lên CRM'; }
    }
  }


  function init() { buildPanel(); watchZaloChat(); startCarePoll_(); loadGoldUnitAmountZai_(); startCartWatchZai_(); }
  if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',init);
  else init();
})();
