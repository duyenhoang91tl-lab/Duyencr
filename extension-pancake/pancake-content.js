// content.js — chạy trong trang pos.pancake.vn / pages.fm / messenger.com
// Hiện panel nổi gợi ý trả lời AI, đọc hội thoại theo selector đã cấu hình trong Options.

(function () {
  const PLATFORM = detectPlatform();
  let settings = null;
  let panelEl = null;
  let lastConversationSignature = "";

  // ── CARE (tra cuu + sua trang thai CS) — cung du lieu/hanh vi voi Zalo AI ──
  const CARE_STATUSES = [
    'Chưa liên hệ','Chưa sử dụng','Hẹn gọi lại sau','Đang sd','Đang tạm ngưng',
    'Knm/Máy bận','Cúp ngang','Thuê bao','Phân vân/Tiềm năng','Chốt',
    'Kcnc/Không hiệu quả','Đặt hộ/Sai số','Bầu'
  ];
  const ZALO_STATUSES = ['','Đã kết bạn','Chưa kết bạn','Chưa đồng ý','Không nhận tn lạ','Chặn','Hủy kết bạn','Không tìm thấy zl','ZL NHD/K có','Zalo ngừng hd'];
  const KH_STATUS_OPTS = [
    '','1. Không thể kết nối',
    '2.1 Không hiệu quả','2.2 Hiệu quả','2.3 Chưa rõ tác dụng',
    '3. Chưa dùng',
    '4.1 Không hiệu quả','4.2 Đã có kết quả','4.3 Đã đổi sang sản phẩm khác',
    '5. Đang tạm dừng','6. Nhận hộ / Sai số','7. Ngang Cúp','8. Từ chối'
  ];

  // ═══ PHONG THUY THU HIEN (chi ap dung khi PLATFORM === 'messenger') — them 2026-09 ═══
  // Cac list/du lieu duoi day KHONG dung cho Pancake (san pham suc khoe) de tranh lam sai
  // ngu canh CS dang dung — moi noi dung dung PLATFORM === 'messenger' de chon nhanh.
  const CARE_STATUSES_MESSENGER = [
    'Chờ gọi tư vấn', 'Đã gọi - đang theo dõi', 'Hẹn gọi lại',
    'Không nghe máy', 'Đã chốt', 'Từ chối', 'Đang khiếu nại', 'Tạm ngừng chăm sóc'
  ];
  // Bảng mệnh dự phòng: sinh từ công thức nạp âm (menhFromYear, khai báo bên dưới, được hoist) cho 1900–2100.
  // Bảng cũ gõ tay sai 44/60 năm. Chỉ còn dùng làm giá trị mặc định; tinhMenh_ gọi thẳng công thức.
  const MENH_TABLE_DEFAULT = (function () {
    const t = { 'Kim': [], 'Thủy': [], 'Hỏa': [], 'Mộc': [], 'Thổ': [] };
    for (let y = 1900; y <= 2100; y++) t[menhFromYear(y)].push(y);
    return t;
  })();
  const CANNED_DEFAULT_MESSENGER = [
    { id:'menhkim', nhom:'Theo mệnh', label:'Mệnh Kim', text:'Dạ với người mệnh Kim thì màu hợp là màu trắng, vàng, bạc (thuộc hành Kim và Thổ vì Thổ sinh Kim ạ), nên tránh dùng nhiều màu đỏ, hồng, tím (hành Hỏa khắc Kim).\nĐá phong thủy hợp mệnh Kim: đá thạch anh trắng, đá mắt hổ vàng, ngọc trai, đá obsidian đen (Thủy tương sinh).\nBên em hiện có $$ rất phù hợp với mệnh Kim ạ, chị/anh xem qua thử nhé.' },
    { id:'menhmoc', nhom:'Theo mệnh', label:'Mệnh Mộc', text:'Dạ với người mệnh Mộc thì màu hợp là màu xanh lá, xanh dương, đen (hành Mộc và Thủy vì Thủy sinh Mộc ạ), nên tránh dùng nhiều màu trắng, bạc (hành Kim khắc Mộc).\nĐá phong thủy hợp mệnh Mộc: đá aventurine xanh, ngọc bích, đá obsidian đen.\nBên em hiện có $$ rất phù hợp với mệnh Mộc ạ, chị/anh xem qua thử nhé.' },
    { id:'menhthuy', nhom:'Theo mệnh', label:'Mệnh Thủy', text:'Dạ với người mệnh Thủy thì màu hợp là màu đen, xanh dương, trắng (hành Thủy và Kim vì Kim sinh Thủy ạ), nên tránh dùng nhiều màu vàng nâu (hành Thổ khắc Thủy).\nĐá phong thủy hợp mệnh Thủy: đá obsidian đen, đá lapis lazuli xanh, đá thạch anh trắng.\nBên em hiện có $$ rất phù hợp với mệnh Thủy ạ, chị/anh xem qua thử nhé.' },
    { id:'menhhoa', nhom:'Theo mệnh', label:'Mệnh Hỏa', text:'Dạ với người mệnh Hỏa thì màu hợp là màu đỏ, hồng, tím, xanh lá (hành Hỏa và Mộc vì Mộc sinh Hỏa ạ), nên tránh dùng nhiều màu đen, xanh dương (hành Thủy khắc Hỏa).\nĐá phong thủy hợp mệnh Hỏa: đá thạch anh hồng, đá garnet đỏ, đá aventurine xanh.\nBên em hiện có $$ rất phù hợp với mệnh Hỏa ạ, chị/anh xem qua thử nhé.' },
    { id:'menhtho', nhom:'Theo mệnh', label:'Mệnh Thổ', text:'Dạ với người mệnh Thổ thì màu hợp là màu vàng, nâu, đỏ, hồng (hành Thổ và Hỏa vì Hỏa sinh Thổ ạ), nên tránh dùng nhiều màu xanh lá (hành Mộc khắc Thổ).\nĐá phong thủy hợp mệnh Thổ: đá mắt hổ vàng, đá citrine vàng, đá thạch anh hồng.\nBên em hiện có $$ rất phù hợp với mệnh Thổ ạ, chị/anh xem qua thử nhé.' },
    { id:'chaohoi', nhom:'Giá & chính sách', label:'Chào hỏi', text:'Dạ em chào chị/anh, em là $$ bên shop phong thủy Thu Hiền ạ. Chị/anh cho em xin năm sinh để em tư vấn sản phẩm hợp mệnh nhất mình nhé ạ 🙏' },
    { id:'giaba', nhom:'Giá & chính sách', label:'Báo giá', text:'Dạ sản phẩm $$ bên em giá là $$ ạ. Giá này đã bao gồm hộp đựng và thẻ bảo hành, chưa gồm phí ship ạ. Chị/anh có muốn em tư vấn thêm mẫu khác cùng tầm giá không ạ?' },
    { id:'csship', nhom:'Giá & chính sách', label:'Chính sách ship', text:'Dạ bên em giao hàng toàn quốc qua đơn vị vận chuyển, thời gian dự kiến 2–4 ngày với nội thành và 3–5 ngày với tỉnh xa ạ. Chị/anh có thể xem hàng trước khi thanh toán (COD) ạ.' },
    { id:'csdoitra', nhom:'Giá & chính sách', label:'Đổi trả', text:'Dạ sản phẩm bên em hỗ trợ đổi trong vòng 7 ngày nếu lỗi do nhà sản xuất hoặc không đúng mẫu đã đặt ạ, còn đổi ý cá nhân thì em xin phép hỗ trợ đổi mẫu khác tương đương giá trị trong 3 ngày ạ (khách chịu phí ship đổi). Chị/anh yên tâm mua ạ 🙏' },
    { id:'xinttin', nhom:'Giá & chính sách', label:'Xin thông tin lên đơn', text:'Dạ để lên đơn cho chị/anh, em xin thông tin: \n- Họ tên: $$\n- Số điện thoại: $$\n- Địa chỉ nhận hàng: $$\nChị/anh gửi giúp em với ạ, em lên đơn ngay ạ.' },
    { id:'follow2ngay', nhom:'Giá & chính sách', label:'Follow-up 2 ngày', text:'Dạ em là $$ bên phong thủy Thu Hiền ạ, hôm trước chị/anh có quan tâm sản phẩm $$, không biết chị/anh đã quyết định chưa ạ? Hiện bên em đang có ưu đãi $$, chị/anh xem thử nhé ạ 🙏' }
  ];
  const IS_PHONGTHUY = PLATFORM === 'messenger';
  const ACTIVE_CARE_STATUSES = IS_PHONGTHUY ? CARE_STATUSES_MESSENGER : CARE_STATUSES;
  const ACTIVE_KHSTATUS_OPTS = KH_STATUS_OPTS; // giu nguyen "Tinh trang KH" cho ca 2 nen tang, khong doi thanh Phan loai khach
  const KHSTATUS_LABEL = 'Tình trạng KH';
  const KNOWLEDGE_TTL_MS = 20 * 60 * 1000; // cache 20 phut, khong goi Sheet moi tin nhan
  let _menhTable = MENH_TABLE_DEFAULT;
  let _cannedResponses = CANNED_DEFAULT_MESSENGER;
  let _bannedWords = []; // [{tuCam, thayThe}] doc tu sheet "Luu y tu cam" (file Report Sale) qua getKnowledge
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
  function menhBoxHtml(y) {
    y = String(y == null ? '' : y).trim();
    if (!y) return '';
    if (!menhYearValid(y)) return y.length === 4 ? '<span style="color:#dc2626">Năm sinh không hợp lệ</span>' : '';
    const m = menhFromYear(y), t = menhMau_()[m], sw = menhSwatch_();
    const chips = (arr) => arr.map((c) => '<span style="display:inline-flex;align-items:center;gap:3px;margin-right:8px;white-space:nowrap"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + sw[c] + ';border:1px solid rgba(0,0,0,.3)"></i>' + c + '</span>').join('');
    return '<div style="font-weight:700;color:#2563eb">Mệnh ' + m + ' <span style="font-weight:400;color:#6b7280">(sinh năm ' + y + ')</span></div>'
      + '<div><b>Tương sinh:</b> ' + chips(t.sinh) + '</div>'
      + '<div><b>Tương hợp:</b> ' + chips(t.hop) + '</div>'
      + '<div><b>Tương khắc (nên tránh):</b> ' + chips(t.khac) + '</div>'
      + '<div style="color:#9ca3af;font-size:10px">Ưu tiên tương sinh trước, sau đó tương hợp; tránh màu tương khắc. Ngọc &amp; Trầm hương không kén mệnh. Tính theo năm dương lịch (sinh trước Tết → lấy năm trước).</div>';
  }
  // Giá trị sinh nhật lưu trong cột birthday: "YYYY-MM-DD" (đủ ngày) HOẶC "YYYY" (chỉ năm sinh).
  function bdayYearOnly_(v) { const s = String(v == null ? '' : v).trim(); return /^\d{4}$/.test(s) ? s : ''; }
  // tinhMenh_: GIỮ tên cũ cho các nơi gọi; dùng công thức nạp âm (bảng _menhTable cũ từ sheet "Menh" sai 44/60 năm, vd 1995 ghi Thủy
  // trong khi đúng là Hỏa) — không còn dùng bảng đó để tra mệnh.
  function tinhMenh_(namSinhStr) { return menhFromYear(namSinhStr); }
  // Hỏi MỆNH theo năm sinh ở ô "Hỏi AI" (không cần mở khách, không gọi AI): "sinh năm 1990", "1985 mệnh gì", "tuổi 1992 hợp màu gì", hoặc chỉ gõ "1990".
  // Chỉ nhận khi câu không có từ nào khác ngoài nhóm từ khoá mệnh → "giá nhẫn bạc 2020" vẫn đi hỏi giá.
  function menhAskYear_(question) {
    const s = String(question || ''), m = s.match(/(?:^|[^\d])((?:19|20)\d{2})(?!\d)/); if (!m) return '';
    const rest = s.replace(m[1], '').replace(/[\s.,!?:;\-–]+/g, ' ').trim().toLowerCase();
    const strip = rest.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
    if (!strip) return m[1];
    const words = strip.split(' ');
    const KW = ['menh', 'sinh', 'tuoi', 'nam', 'mau', 'hop', 'khac', 'ngu', 'hanh', 'kim', 'moc', 'thuy', 'hoa', 'tho', 'gi', 'la', 'cua', 'khach', 'tuong', 'sinh', 'xung', 'nen', 'dung', 'tranh', 'o', 'a', 'ak', 'nhe', 'ha', 'voi'];
    return words.every((w) => KW.indexOf(w) >= 0) ? m[1] : '';
  }
  // Hỏi MỆNH ở ô "Hỏi AI" bằng window.PkMenh (ai-menh-tinh.js = bản sao js/79: âm lịch + nạp âm — CÙNG công thức CRM và Mèo AI). Nhận cả NĂM (1990) lẫn NGÀY SINH ĐẦY ĐỦ (15/03/1990, 1990-03-15).
  // Chỉ nhận khi câu CHỈ gồm năm/ngày sinh + từ khoá mệnh → "giá nhẫn bạc 2020" vẫn đi hỏi giá. Không có PkMenh (chưa nạp) → trả null để dùng đường cũ menhAskYear_.
  const MENH_ASK_KW_ = ['menh', 'sinh', 'ngay', 'thang', 'tuoi', 'nam', 'mau', 'hop', 'khac', 'ngu', 'hanh', 'kim', 'moc', 'thuy', 'hoa', 'tho', 'gi', 'la', 'cua', 'khach', 'tuong', 'xung', 'nen', 'dung', 'tranh', 'o', 'a', 'ak', 'nhe', 'ha', 'voi'];
  function menhAskParsed_(question) {
    const P = (typeof window !== 'undefined') ? window.PkMenh : null;
    if (!P) return null;
    const q = String(question || ''), p = P.parse(q);
    if (!p) return null;
    const rest = _stripVNlocal_(q).replace(/\d{1,2}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{4}|\d{4}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{1,2}|\d{1,2}\s*thang\s*\d{1,2}\s*nam\s*\d{4}|\d{4}/g, ' ').replace(/[\s.,!?:;\-–]+/g, ' ').trim();
    if (rest && !(/^[a-z ]+$/.test(rest) && rest.split(' ').every((w) => MENH_ASK_KW_.indexOf(w) >= 0))) return null;
    return p;
  }
  // Khối kết quả mệnh (HTML) từ kết quả PkMenh.tinh: hành + nạp âm + màu tương sinh/hợp/khắc (BẢNG MÀU CỦA TEAM menhMau_) + ngày âm nếu có ngày sinh.
  function menhPkBoxHtml_(r) {
    if (!r || !r.ok) return '<span style="color:#dc2626">' + escapeHtml((r && r.error) || 'Không tính được mệnh.') + '</span>';
    const t = menhMau_()[r.hanh] || { sinh: [], hop: [], khac: [] }, sw = menhSwatch_();
    const chips = (arr) => arr.map((c) => '<span style="display:inline-flex;align-items:center;gap:3px;margin-right:8px;white-space:nowrap"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:' + (sw[c] || '#999') + ';border:1px solid rgba(0,0,0,.3)"></i>' + escapeHtml(c) + '</span>').join('');
    const sub = r.hasDate ? 'sinh ' + r.src + ' · năm ' + r.canChi + (r.lunarDate ? ' · âm lịch ' + r.lunarDate : '') + (r.beforeTet ? ' · trước Tết nên tính năm âm ' + r.lunarYear : '') : 'sinh năm ' + r.year + ' · ' + r.canChi;
    const foot = r.hasDate ? 'Đã tính theo ngày sinh (đổi sang âm lịch).' : 'Chỉ có năm sinh: nếu sinh tháng 1–2 dương lịch cần ngày sinh để biết trước/sau Tết.';
    return '<div style="font-weight:700;color:#2563eb">Mệnh ' + escapeHtml(r.hanh) + ' – <span style="color:#7c3aed">' + escapeHtml(r.napAm) + '</span> <span style="font-weight:400;color:#6b7280">(' + escapeHtml(r.napAmY || '') + ')</span></div>'
      + '<div style="color:#6b7280">' + escapeHtml(sub) + '</div>'
      + '<div><b>Tương sinh:</b> ' + chips(t.sinh) + '</div><div><b>Tương hợp:</b> ' + chips(t.hop) + '</div><div><b>Tương khắc (nên tránh):</b> ' + chips(t.khac) + '</div>'
      + '<div style="color:#9ca3af;font-size:10px">Ưu tiên tương sinh trước, sau đó tương hợp; tránh màu tương khắc. Ngọc &amp; Trầm hương không kén mệnh. ' + escapeHtml(foot) + '</div>';
  }
  // Câu hỏi TỒN KHO ở ô "Hỏi AI" (giống proStockIntent_ của CRM js/38): có từ khoá còn hàng / hết hàng / tồn kho / check kho…, hoặc "<tên>? còn không", hoặc mã có gạch (LMVM-10) + "còn/tồn". Trả true → gọi ASK_STOCK (GAS tonKhoAsk), KHÔNG hỏi giá.
  function pkStockIntent_(question) {
    const raw = String(question || ''), n = _stripVNlocal_(raw);
    if (/(^|[^a-z])(con hang|het hang|ton kho|ton bao nhieu|check ton|check kho|kiem kho|kiem tra kho)([^a-z]|$)/.test(n)) return true;
    if (/(^|\s)c[òo]n (không|khong|ko)\s*\??$/i.test(raw.normalize().trim())) return true;
    return /[a-z0-9]{2,}-[a-z0-9]{2,}/.test(n) && /(^|[^a-z])(con|ton)([^a-z]|$)/.test(n);
  }
  // Tu dong sua ten san pham dinh tu cam khi Sao chep don hang, theo dung sheet "Luu y tu cam" —
  // khop cum dai truoc (vd "túi tiền" truoc "tiền") de khong cat nham chu con lai trong cum.
  // 2 truong hop rieng nguoi dung yeu cau chinh xac (uu tien hon danh sach doc tu sheet, vi cot
  // "Cách viết lại" trong sheet cho 2 dong nay thuc ra la GHI CHU huong dan cho Sale chu khong phai
  // ten thay the ngan gon can dung khi len don).
  const PRODUCT_NAME_OVERRIDES = [
    { tuCam: 'túi tiền', thayThe: 'túi' },
    { tuCam: 'Lộc phúc tình', thayThe: 'lpt' },
    { tuCam: 'thiên lộc', thayThe: 'TL' } // "lộc" là từ cấm → viết tắt TL khi lên đơn
  ];
  function sanitizeProductName_(name) {
    if (!name) return name;
    let out = name;
    const all = PRODUCT_NAME_OVERRIDES.concat(_bannedWords).sort((a, b) => b.tuCam.length - a.tuCam.length);
    all.forEach((bw) => {
      if (!bw.tuCam) return;
      const esc = bw.tuCam.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      out = out.replace(new RegExp(esc, 'gi'), bw.thayThe || '');
    });
    return out.replace(/\s{2,}/g, ' ').trim();
  }
  async function loadPhongThuyKnowledge_() {
    if (!IS_PHONGTHUY) return;
    chrome.storage.local.get(['pkKnowledge', 'pkKnowledgeTs'], (res) => {
      if (res.pkKnowledge) applyPhongThuyKnowledge_(res.pkKnowledge);
      const fresh = res.pkKnowledge && res.pkKnowledgeTs && (Date.now() - res.pkKnowledgeTs < KNOWLEDGE_TTL_MS);
      if (fresh) return;
      chrome.runtime.sendMessage({ type: 'GET_KNOWLEDGE' }, (resp) => {
        if (chrome.runtime.lastError) return; // background chua san sang / extension vua reload ("Receiving end does not exist"): doc lastError de khong bao "Unchecked runtime.lastError"
        if (!resp?.ok || !resp.data) return; // giu ban mac dinh/cache cu neu GAS loi
        const k = {
          menhTable: resp.data.menhTable || MENH_TABLE_DEFAULT,
          canned: (resp.data.canned && resp.data.canned.length) ? resp.data.canned : CANNED_DEFAULT_MESSENGER,
          bannedWords: resp.data.bannedWords || []
        };
        chrome.storage.local.set({ pkKnowledge: k, pkKnowledgeTs: Date.now() });
        applyPhongThuyKnowledge_(k);
      });
    });
  }
  function applyPhongThuyKnowledge_(k) {
    if (k.menhTable) _menhTable = k.menhTable;
    if (k.canned && k.canned.length) _cannedResponses = k.canned;
    if (k.bannedWords) _bannedWords = k.bannedWords;
    renderCannedList_();
  }
  const CARE_POLL_MS = 6000;
  const REM_POLL_MS = 5 * 60 * 1000; // quet nhac hen moi 5 phut
  // 3 huong mo dau khac nhau khi CHU DONG nhan truoc cho khach — CUNG NOI DUNG voi
  // OPENER_ANGLES ben Zalo AI, de 2 kenh tu van nhat quan.
  const OPENER_ANGLES = [
    { key: 'follow', label: '🩺 Hỏi thăm trải nghiệm', instr: 'Hỏi thăm cảm nhận/trải nghiệm khách sau khi dùng sản phẩm đã mua gần nhất, thể hiện sự quan tâm chân thành.' },
    { key: 'upsell', label: '🛍 Gợi ý sản phẩm liên quan', instr: 'Gợi ý nhẹ nhàng 1 sản phẩm liên quan hoặc dùng kèm với sản phẩm khách đã mua, mở đầu bằng câu hỏi/quan tâm chứ không chào bán trực tiếp.' },
    { key: 'connect', label: '✨ Khơi gợi trò chuyện', instr: 'Mở đầu bằng 1 câu hỏi mở hoặc chia sẻ nhỏ (ưu đãi mới, mẹo dùng sản phẩm, hỏi thăm dịp gần đây) để khơi gợi khách phản hồi, tạo cảm giác gần gũi cá nhân.' }
  ];
  let _activeTone = 'Thân thiện';
  let _useProducts = false;
  let _stonePref = ''; // '' = mac dinh (cot G) | 'SAPHIA' | 'RUBY' — luu sticky, khoi phai go lai moi lan
  let _ctkmLoadedOnce = false; // mo tab "Tra cuu khuyen mai" lan dau la tu nap toan bo danh sach
  let _tplLoadedOnce = false; // mo tab "Mau tin nhan tu van" lan dau la tu nap toan bo thu vien
  let _msgTemplates = []; // cache trong phien lam viec (tai lai khi bam 🔄 hoac mo lai panel)
  let _msgTplGroups = []; // nhom san pham (DANH_MUC) server tra kem danh sach mau — cho o loc nhom
  let _msgTplTs = 0; // luc nap thu vien mau gan nhat (o Tim san pham dung lai neu < 60 giay)
  let CS_NAMES = [];
  let CARE_STATUS_TREE = null; // cay "Tinh trang CS" load dong tu GAS (dong bo voi appweb/Zalo AI)
  let CUSTOM_FIELDS = []; // "truong tu tao" (admin them ben app web chinh) — load dong tu GAS
  // SDT Zalo (2026-09): thay the hoan toan "Nick Zalo" rieng cua Pancake — khach tren Pancake
  // ket ban Zalo bang nhieu SDT/tai khoan khac nhau, khong co dinh 1 Page nen "nick" khong con
  // dung. Sale tu ghi SDT dang dung de ket ban Zalo voi khach (chon SDT chinh cua khach hoac go
  // moi). KHAC HOAN TOAN nickZalos (van giu nguyen rieng cho Zalo AI dinh tuyen gui hang loat).
  let _zaloPhoneFieldLocked = false;
  let _zaloPhoneSaleCanAdd = true; // mac dinh Sale duoc them, dung yeu cau ban dau
  let _pkZaloPhones = []; // danh sach SDT Zalo cua khach DANG MO tren form (sua truc tiep tren mang nay)
  let _goldUnitAmount = 350000; // Don gia 1 don vi "vang" (d) — admin cai o CRM (gear Cai dat >
                                 // Don gia vang) hoac o Options cua Pancake AI, luu chung setting
                                 // GAS 'goldUnitAmount' de dong bo toan team. Mac dinh 350k neu chua cai.
  let _chatKeyPhoneMap = {}; // { chatKey: phone } — "danh ba nguoc" hoc cuc bo tren may nay
                             // (giong _chatNamePhoneMap ben Zalo AI), dung cho nut Lien ket doan chat
  let _currentPhone = '';
  let _currentCare = null;   // du lieu care dang hien thi/sua tren form
  let _currentOrders = [];   // lich su don hang cua khach dang xem (dung de build ho so cho prompt AI)
  let _lastServerCare = {};  // baseline lan tra cuu/poll gan nhat — de biet CS dang sua truong nao
  let _carePollTimer = null;
  let _remPollTimer = null;
  let _reminders = [];

  init();

  async function init() {
    settings = await getSettings();
    if (!settings.enabled || !settings.platform[PLATFORM]) return;

    injectPanel();
    observeConversationChanges();
    loadCsNames_();
    loadZaloPhoneSettings_();
    loadGoldUnitAmount_();
    if (!IS_PHONGTHUY) { loadCareStatusTree_(); loadCustomFields_(); } // cay dung chung cho Pancake/Zalo (san pham suc khoe) — khong ap dung cho phong thuy
    loadChatKeyMap_();
    startCarePoll_();
    loadReminders_();
    loadCartForCurrentPhone_(); // khoi tao khu don hang dang tinh (SDT rong -> gio tam chung)
    loadPhongThuyKnowledge_();
    if (IS_PHONGTHUY) setInterval(loadPhongThuyKnowledge_, KNOWLEDGE_TTL_MS);
    startRemPoll_();
  }

  function detectPlatform() {
    const host = location.hostname;
    if (host.endsWith("pancake.vn") || host.includes("pages.fm")) return "pancake";
    if (host.includes("messenger.com")) return "messenger";
    return "unknown";
  }

  function getSettings() {
    return new Promise((resolve) => {
      try {
        chrome.runtime.sendMessage({ type: "GET_SETTINGS" }, (resp) => {
          if (chrome.runtime.lastError) { resolve({}); return; }
          resolve(resp?.settings || {});
        });
      } catch (e) {
        resolve({});
      }
    });
  }

  // ── Bảo vệ khi extension bị reload/cập nhật trong lúc tab Pancake đang mở ──
  // Khi đó chrome.runtime của content script cũ mất kết nối tới service worker mới:
  // MỌI lệnh chrome.runtime.sendMessage sau đó đều ném lỗi "Extension context invalidated"
  // (hoặc chrome.runtime tự thành undefined) — khiến tra cứu KH, lưu tên/SĐT/ghi chú/trạng
  // thái Zalo, nhắc hẹn... đều im lặng không chạy, chỉ thấy lỗi đỏ trong Console (F12) chứ
  // KHÔNG phải lỗi logic code. safeSendMessage_ bắt lỗi này, dừng các vòng lặp polling đang
  // gây spam lỗi liên tục, và hiện banner rõ ràng yêu cầu tải lại trang (F5) thay vì im lặng.
  let _extInvalidated = false;
  function isExtContextValid_() {
    try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; }
  }
  // MỌI lỗi từ API/backend (GAS, AI, mạng, Pancake...) hiện cho CS DUY NHẤT 1 câu "Lỗi API" (yêu cầu Duyên 22/10/2026) — không còn đoạn lỗi kỹ thuật dài.
  // Chi tiết gốc vẫn có ở resp.errorRaw + Console (F12) để người hỗ trợ tra. Giữ nguyên: đăng nhập (VERIFY_LOGIN: sai mật khẩu...), thiếu cấu hình (CS cần biết
  // phải làm gì) và mã nội bộ GAS_NO_FLAT (code so khớp chuỗi này).
  const PK_API_ERR = 'Lỗi API';
  function normalizeApiResp_(message, resp) {
    try {
      if (resp && typeof resp === 'object' && resp.ok === false) {
        const raw = String(resp.error || '');
        if ((message && message.type === 'VERIFY_LOGIN') || /GAS_NO_FLAT|Chưa cấu hình URL|Thiếu Provider|API Key/i.test(raw)) return resp;
        resp.errorRaw = raw;
        resp.error = PK_API_ERR;
        console.warn('[Pancake AI] ' + PK_API_ERR + ' —', message && message.type, raw);
      }
    } catch (e) {}
    return resp;
  }
  function safeSendMessage_(message, callback) {
    if (_extInvalidated || !isExtContextValid_()) { handleExtInvalidated_(); return; }
    try {
      chrome.runtime.sendMessage(message, (resp) => {
        if (chrome.runtime.lastError) { handleExtInvalidated_(); return; }
        callback && callback(normalizeApiResp_(message, resp));
      });
    } catch (e) {
      handleExtInvalidated_();
    }
  }
  function handleExtInvalidated_() {
    if (_extInvalidated) return;
    _extInvalidated = true;
    if (_carePollTimer) { clearInterval(_carePollTimer); _carePollTimer = null; }
    if (_remPollTimer) { clearInterval(_remPollTimer); _remPollTimer = null; }
    showExtInvalidBanner_();
  }
  function showExtInvalidBanner_() {
    if (!panelEl || panelEl.querySelector('#pk-ext-invalid-banner')) return;
    const banner = document.createElement('div');
    banner.id = 'pk-ext-invalid-banner';
    banner.style.cssText = 'background:#fff3cd;color:#856404;border:1px solid #ffe08a;border-radius:6px;padding:10px 12px;margin:0 0 8px;font-size:13px;font-weight:600;text-align:center;';
    banner.innerHTML = '⚠️ Extension vừa được cập nhật — vui lòng <a href="#" id="pk-reload-link" style="color:#0d6efd;text-decoration:underline;">tải lại trang</a> (F5) để tiếp tục dùng.';
    panelEl.prepend(banner);
    const link = banner.querySelector('#pk-reload-link');
    if (link) link.addEventListener('click', (e) => { e.preventDefault(); location.reload(); });
    setStatus('⚠️ Mất kết nối tới extension — vui lòng tải lại trang (F5).');
  }

  // Icon AI = MẶT BÉ CHÓ SAMOYED — COPY NGUYÊN từ CRM (js/38-pro-dock.js proCatIconSvg_) theo yêu cầu Duyên 18/11/2026
  // ("đổi icon Pancake AI giống icon AI trên CRM"). Trước đó là mèo máy có ăng-ten. Tên hàm/class pk-cat giữ nguyên vì chỗ gọi + test đang dùng.
  // Thẻ tên vàng ở vòng cổ mang class pk-cat-ant (bản CRM dùng pro-cat-ant). Vẽ SVG thuần, không cần file ảnh; reduced-motion: tắt chớp mắt.
  function pkCatSvg_(px, blink){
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
    var collar = '<rect x="19" y="53.2" width="26" height="4.6" rx="2.3" fill="#7fd6c2" stroke="#4fae9a" stroke-width="1"/><circle class="pk-cat-ant" cx="32" cy="59.8" r="3" fill="#ffd54f" stroke="#e0a800" stroke-width="1"/><circle cx="31" cy="58.8" r="0.9" fill="#fff"/>';
    return '<svg class="pk-cat" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="'+px+'" height="'+px+'" aria-hidden="true" focusable="false" style="display:block;margin:auto;pointer-events:none">'
      + ears + circles(OUT, 1.2) + circles(FUR, 0)
      + '<ellipse cx="14.5" cy="40" rx="4" ry="2.6" fill="#ff8fa6" opacity=".3"/><ellipse cx="49.5" cy="40" rx="4" ry="2.6" fill="#ff8fa6" opacity=".3"/>'
      + muzzle + eye(23, -8) + eye(41, 8) + nose + smile + tongue + collar + '</svg>';
  }
  function pkCat_(px) {
    let rm = false; try { rm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) {}
    return pkCatSvg_(px, !rm);
  }

  // Doi icon + title cua nut thu gon/mo rong theo trang thai (— khi dang mo, 🤖 khi da thu
  // nho lai thanh 1 icon tron de CS biet bam vao dau de mo lai).
  function _setCollapseBtnIcon_(collapsed) {
    const btn = panelEl && panelEl.querySelector('#pk-ai-collapse');
    if (!btn) return;
    if (collapsed) btn.innerHTML = pkCat_(26); else btn.textContent = '—';
    btn.title = collapsed ? 'Mở lại Pancake AI' : 'Thu gọn';
  }

  // ── Nhớ vị trí/kích thước/trạng thái thu gọn của panel giữa các lần tải trang
  // (chrome.storage.local — riêng theo máy, không cần đồng bộ nhiều máy) ──
  // FIX (26/09/2026 — bug "kéo đi chỗ khác bị dính lại / như bị resize"): CSS "resize: both"
  // của trình duyệt LUÔN giữ CỐ ĐỊNH góc trên-trái (left/top) của phần tử khi CS kéo góc để
  // đổi kích thước — đây là hành vi chuẩn, không đổi được. Nhưng panel trước đây lại định vị
  // bằng right/bottom, nên mỗi lần resize, trình duyệt âm thầm gán thêm left/top nội tuyến bên
  // cạnh right/bottom cũ đang có, khiến 2 hệ quy chiếu ĐÈ NHAU: có lúc panel bị "kẹt" một chỗ
  // (right/bottom cũ ghi đè lại vị trí mỗi lần render), có lúc bị lệch/phình ra như bị resize
  // ngoài ý muốn khi kéo. Nay CHUYỂN HẲN sang left/top làm hệ quy chiếu DUY NHẤT — khớp đúng
  // hành vi resize mặc định của trình duyệt, kéo-thả và resize không còn giẫm lên nhau nữa.
  function _restorePanelState_() {
    try {
      chrome.storage.local.get(['pkPanelCollapsed', 'pkPanelPos', 'pkPanelSize'], (res) => {
        if (res.pkPanelCollapsed) { panelEl.classList.add('pk-ai-collapsed'); _setCollapseBtnIcon_(true); }
        if (res.pkPanelSize && res.pkPanelSize.width && res.pkPanelSize.height) {
          panelEl.style.width = res.pkPanelSize.width + 'px';
          panelEl.style.height = res.pkPanelSize.height + 'px';
        }
        if (res.pkPanelPos && typeof res.pkPanelPos.left === 'number' && typeof res.pkPanelPos.top === 'number') {
          panelEl.style.left = res.pkPanelPos.left + 'px';
          panelEl.style.top = res.pkPanelPos.top + 'px';
        } else if (res.pkPanelPos && typeof res.pkPanelPos.right === 'number' && typeof res.pkPanelPos.bottom === 'number') {
          // Du lieu vi tri kieu CU (ban truoc luu right/bottom) — quy doi 1 LAN sang left/top
          // theo kich thuoc panel hien tai roi luu lai ngay, tu lan sau khong phai quy doi nua.
          const w = panelEl.offsetWidth, h = panelEl.offsetHeight;
          const left = Math.max(4, window.innerWidth - res.pkPanelPos.right - w);
          const top = Math.max(4, window.innerHeight - res.pkPanelPos.bottom - h);
          panelEl.style.left = left + 'px';
          panelEl.style.top = top + 'px';
          try { chrome.storage.local.set({ pkPanelPos: { left, top } }); } catch (e2) {}
        }
      });
    } catch (e) {}
  }

  // ── Kéo-thả di chuyển panel bằng thanh header (giữ nguyên click nút thu gọn) ──
  function _initPanelDrag_() {
    const header = panelEl.querySelector('#pk-ai-header');
    if (!header) return;
    let dragging = false, startX = 0, startY = 0, startLeft = 0, startTop = 0;

    header.addEventListener('mousedown', (e) => {
      if (e.target.closest('button')) return; // không kéo khi bấm nút thu gọn
      dragging = true;
      startX = e.clientX; startY = e.clientY;
      const rect = panelEl.getBoundingClientRect();
      startLeft = rect.left; startTop = rect.top;
      e.preventDefault();
    });
    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX, dy = e.clientY - startY;
      let newLeft = startLeft + dx, newTop = startTop + dy;
      // Giữ ít nhất 1 phần panel còn hiện trên màn hình (chừa "margin" px) để CS luôn còn chỗ
      // bấm kéo lại — tính theo KÍCH THƯỚC THẬT của panel lúc đó (offsetWidth/Height), không
      // dùng số cố định như bản cũ, vì panel có thể đã được CS tự resize to/nhỏ khác nhau.
      const w = panelEl.offsetWidth, h = panelEl.offsetHeight, margin = 40;
      newLeft = Math.max(margin - w, Math.min(newLeft, window.innerWidth - margin));
      newTop = Math.max(0, Math.min(newTop, window.innerHeight - margin));
      panelEl.style.left = newLeft + 'px';
      panelEl.style.top = newTop + 'px';
    });
    document.addEventListener('mouseup', () => {
      if (!dragging) return;
      dragging = false;
      try {
        chrome.storage.local.set({
          pkPanelPos: { left: parseFloat(panelEl.style.left) || 0, top: parseFloat(panelEl.style.top) || 0 }
        });
      } catch (e) {}
    });

    // Nhớ kích thước khi CS kéo góc để resize (resize:both trong CSS)
    try {
      new ResizeObserver(() => {
        if (panelEl.classList.contains('pk-ai-collapsed')) return;
        chrome.storage.local.set({
          pkPanelSize: { width: panelEl.offsetWidth, height: panelEl.offsetHeight }
        });
      }).observe(panelEl);
    } catch (e) {}
  }

  // Đồng bộ ô tìm kiếm CS (#pk-cs-search) theo giá trị của <select id="pk-cs-sel"> (select ẩn là nguồn dữ liệu
  // duy nhất — các chỗ khác đọc .value / nghe 'change' như cũ). Gọi sau MỌI lần gán csSel.value bằng code
  // (gán bằng code không bắn sự kiện). Đang gõ tìm (ô đang focus) thì không ghi đè chữ người dùng gõ.
  function _csComboSync_() {
    const s = panelEl && panelEl.querySelector('#pk-cs-search');
    const sel = panelEl && panelEl.querySelector('#pk-cs-sel');
    if (s && sel && document.activeElement !== s) s.value = sel.value || '';
  }

  function injectPanel() {
    if (panelEl) return;
    panelEl = document.createElement("div");
    panelEl.id = "pk-ai-panel";
    panelEl.innerHTML = `
      <div id="pk-ai-header">
        <div id="pk-ai-header-title" style="flex:1">
          <div style="font-weight:700;display:flex;align-items:center;gap:6px"><span style="display:inline-flex;width:24px;height:24px;align-items:center">${pkCat_(24)}</span>Pancake AI</div>
          <div style="font-size:10px;font-weight:400;opacity:.85">Tra cứu & gợi ý phản hồi khách${(() => { try { return " · v" + chrome.runtime.getManifest().version; } catch (e) { return ""; } })()}</div>
        </div>
        <button id="pk-ai-settings" title="Cài đặt AI cá nhân (dùng key riêng thay vì AI dùng chung)" style="background:rgba(255,255,255,.2);border:none;border-radius:5px;color:#fff;padding:3px 7px;font-size:11px;cursor:pointer;margin-right:6px;white-space:nowrap">⚙ AI</button>
        <button id="pk-vt-toggle" type="button" class="pk-vt-off" title="Gõ tắt trong ô chat — đang TẮT. Bấm để bật (gõ viết tắt → Tab chèn nội dung)">⌨ Gõ tắt: Tắt</button>
        <button id="pk-vt-kw" type="button" class="pk-vt-on" title="Gợi ý khi gõ đang BẬT. Bấm để tắt">💡 Gợi ý: Bật</button>
        <button id="pk-ai-collapse" title="Thu gọn">—</button>
      </div>
      <div id="pk-ai-body">
        <div id="pk-ai-key-banner" style="display:none;font-size:11px;padding:6px 10px;border-bottom:1px solid var(--pk-border,#e5e7eb)"></div>
        <div id="pk-ask-top">
          <div id="pk-ask-row">
            <span id="pk-ask-ico">${pkCat_(22)}</span>
            <input type="text" id="pk-ask-q" autocomplete="off" spellcheck="false" placeholder="Hỏi AI về giá (vd: nhẫn bạc trơn size 12)…" />
            <button id="pk-price-ai-btn" type="button" title="Hỏi AI về giá — gõ câu hỏi rồi bấm (hoặc Enter); trả lời văn ngắn, giá lấy từ bảng giá">Hỏi AI</button>
          </div>
          <div id="pk-price-ai" style="display:none"></div>
        </div>
        <div id="pk-ai-cs-row">
          <label>CS đang dùng</label>
          <div id="pk-cs-combo">
            <input type="text" id="pk-cs-search" autocomplete="off" spellcheck="false" placeholder="— Chọn CS — (gõ để tìm)" title="Bấm vào rồi gõ tên để tìm nhanh (không cần gõ dấu). Enter hoặc bấm để chọn." />
            <div id="pk-cs-list"></div>
          </div>
          <select id="pk-cs-sel" style="display:none"></select>
        </div>
        <div id="pk-ai-phone-row">
          <input type="text" id="pk-ai-phone-input" placeholder="SĐT khách (nếu không tự nhận ra)" />
          <button id="pk-ai-phone-btn">Tra cứu</button>
          <button id="pk-link-chat-btn" title="Liên kết đoạn chat ĐANG MỞ với khách này — làm 1 lần để lần sau tự nhận diện dù không đọc được SĐT/khung Sản phẩm order">🔗</button>
          <button id="pk-add-new-btn" title="Mở ngay form thêm khách mới — không cần tra cứu trước, dán SĐT vào form rồi điền và lưu">＋ Thêm KH</button>
        </div>
        <div id="pk-lucky-body">
          <div class="pk-lucky-head">🎁 Mã bốc thăm <span class="pk-lucky-hint">(SĐT tự điền từ khách đang mở)</span></div>
          <div class="pk-lucky-line">
            <input type="text" id="pk-lucky-phone" inputmode="tel" placeholder="SĐT khách" autocomplete="off" />
            <input type="number" id="pk-lucky-n" min="1" max="10" step="1" value="1" title="Số mã (1–10)" />
            <button type="button" id="pk-lucky-go">🎁 Tạo mã</button>
            <button type="button" id="pk-lucky-look" title="Xem các mã khách này đã có (mọi trạng thái)">🔎 Tra mã</button>
          </div>
          <div class="pk-lucky-line"><label for="pk-lucky-date">Ngày đặt</label><input type="date" id="pk-lucky-date" /></div>
          <div id="pk-lucky-out"></div>
        </div>
        <div id="pk-menu-wrap">
          <div id="pk-menu-row">
          <select id="pk-menu-sel">
            <option value="">— Chọn mục —</option>
            <option value="rem">⏰ Nhắc hẹn hôm nay (0)</option>
            <option value="price">💰 Tra cứu bảng giá</option>
            <option value="ctkm">🎁 Tra cứu khuyến mãi</option>
            <option value="img">🖼 Tìm ảnh sản phẩm</option>
            <option value="tpl">📚 Tạo mẫu lưu sẵn / Mẫu tư vấn</option>
            <option value="stats">📊 Doanh số & hoa hồng của tôi</option>
            <option value="assign">📋 Data được chia (0)</option>
          </select>
          <button type="button" id="pk-menu-close" title="Tắt mục đang mở" style="display:none">✕ Tắt</button>
          </div>
          <div id="pk-menu-content">
            <div id="pk-rem-body" style="display:none">
              <div id="pk-rem-toolbar"><button id="pk-rem-refresh" title="Tải lại">🔄 Tải lại</button></div>
              <div id="pk-rem-list"></div>
            </div>
            <div id="pk-price-body" style="display:none">
              <div id="pk-price-mode-tabs" style="display:flex;gap:6px;margin-bottom:6px">
                <button type="button" class="pk-price-mode-btn active" data-mode="search">🔎 Gõ tìm</button>
                <button type="button" class="pk-price-mode-btn" data-mode="builder">🧩 Soạn đơn (chọn từng bước)</button>
              </div>
              <div id="pk-price-search-mode">
                <div id="pk-price-row">
                  <input type="text" id="pk-price-q" placeholder="Tên sản phẩm, kiểu/size..." />
                  <button id="pk-price-btn">Tìm</button>
                </div>
                <div id="pk-price-result"></div>
              </div>
              <div id="pk-price-builder-mode" style="display:none">
                <div id="pk-builder-steps"></div>
              </div>
            </div>
            <div id="pk-ctkm-body" style="display:none">
              <div id="pk-ctkm-row">
                <input type="text" id="pk-ctkm-q" placeholder="Từ khoá khuyến mãi (để trống = xem tất cả)..." />
                <button id="pk-ctkm-btn">Tìm</button>
              </div>
              <div id="pk-ctkm-result"></div>
            </div>
            <div id="pk-stats-body" style="display:none"></div>
            <div id="pk-assign-body" style="display:none">
              <div id="pk-assign-toolbar">
                <div id="pk-assign-tabs" style="display:flex;gap:6px;margin-bottom:6px">
                  <button type="button" class="pk-assign-filter-btn active" data-f="active">Chưa gọi</button>
                  <button type="button" class="pk-assign-filter-btn" data-f="done">Đã gọi</button>
                  <button type="button" class="pk-assign-filter-btn" data-f="all">Tất cả</button>
                </div>
                <button id="pk-assign-refresh" title="Tải lại">🔄 Tải lại</button>
              </div>
              <div id="pk-assign-list"></div>
            </div>
            <div id="pk-img-body" style="display:none">
              <input type="text" id="pk-img-q" placeholder="Gõ tên sản phẩm (VD: tỷ hưu, nhẫn, charm) — có thể bỏ trống các mục dưới" autocomplete="off" />
              <div id="pk-img-dyn"></div>
              <div id="pk-img-lib"></div>
            </div>
            <div id="pk-tpl-body" style="display:none">
              <div id="pk-tpl-row">
                <input type="text" id="pk-tpl-q" placeholder="🔎 Gõ tên sản phẩm / nội dung hội thoại để gợi ý tin nhắn..." autocomplete="off" />
                <button id="pk-tpl-refresh" title="Tải lại từ CRM">🔄</button>
                <button id="pk-tpl-add" title="Tạo mẫu lưu sẵn để AI học (CS: chờ admin duyệt)">➕ Tạo mẫu lưu sẵn</button>
              </div>
              <div id="pk-tpl-filter-row"><select id="pk-tpl-group" title="Lọc theo nhóm sản phẩm (hệ thống tự phân loại mẫu chưa chọn nhóm)"><option value="">🗂 Tất cả nhóm</option></select></div>
              <div id="pk-tpl-form"></div>
              <div id="pk-tpl-result"></div>
            </div>
          </div>
        </div>

        <div id="pk-ai-customer"></div>

        <div id="pk-cart-section" style="display:none">
          <div id="pk-cart-header" style="display:flex;justify-content:space-between;align-items:center">
            <span>🧾 Đơn hàng đang tính (<span id="pk-cart-count">0</span>)</span>
            <label style="font-size:10.5px;font-weight:400;color:#831843;display:flex;align-items:center;gap:3px">
              <input type="checkbox" id="pk-cart-price-k" /> Nhập giá theo nghìn (k)
            </label>
          </div>
          <div id="pk-cart-list"></div>
          <div id="pk-cart-addrow">
            <button id="pk-cart-add-manual" title="Thêm 1 dòng sản phẩm tự nhập (khi hệ thống tính sai hoặc không tra được)">＋ Thêm dòng thủ công</button>
          </div>
          <div id="pk-cart-extra">
            <div class="pk-cart-extra-row">
              <label style="display:flex;align-items:center;gap:4px;cursor:pointer">
                <input type="checkbox" id="pk-cart-showcust" /> + Thêm thông tin KH (tên, SĐT, địa chỉ)
              </label>
            </div>
            <div id="pk-cart-custinfo" style="display:none">
              <div class="pk-cart-extra-row">
                <label>Danh xưng</label>
                <select id="pk-cart-honorific" style="width:76px">
                  <option value="">—</option>
                  <option value="Anh">Anh</option>
                  <option value="Chị">Chị</option>
                </select>
                <input type="text" id="pk-cart-custname" placeholder="Tên khách hàng" style="flex:1" />
                <input type="text" id="pk-cart-custphone" placeholder="SĐT" style="width:110px" />
              </div>
              <div class="pk-cart-extra-row">
                <label>📍 Địa chỉ</label>
                <input type="text" id="pk-cart-address" placeholder="Địa chỉ giao hàng..." style="flex:1" />
              </div>
            </div>
            <div class="pk-cart-extra-row">
              <label>🎁 Quà tặng kèm</label>
              <input type="text" id="pk-cart-gift" placeholder="VD: tặng 1 vòng phong thủy nhỏ..." />
            </div>
            <div class="pk-cart-extra-row" id="pk-cart-promo-row">
              <label>🎁 CT tự động</label>
              <input type="text" id="pk-cart-voucher" placeholder="Mã voucher (nếu có)" style="flex:1" />
              <button id="pk-cart-promo-calc" title="Tính khuyến mãi theo cấu hình admin (combo, %, số tiền, quà, voucher)">Tính CT</button>
              <div id="pk-cart-promo-out" style="display:none;width:100%;font-size:11.5px;line-height:1.5"></div>
            </div>
            <div class="pk-cart-extra-row">
              <label>Giảm giá tổng</label>
              <select id="pk-cart-discount-type">
                <option value="none">Không giảm</option>
                <option value="percent">% </option>
                <option value="amount">Số tiền</option>
              </select>
              <input type="number" id="pk-cart-discount-value" placeholder="0" min="0" style="display:none" />
              <span style="font-size:10px;color:#9d174d;opacity:.8;display:block;width:100%">Chỉ áp dụng cho SP có tích "Tính vào Giảm giá tổng" ở từng dòng bên trên</span>
            </div>
            <div class="pk-cart-extra-row">
              <label id="pk-cart-gold-label">Thêm vàng (SL × 350.000đ)</label>
              <input type="number" id="pk-cart-gold" placeholder="0" min="0" title="Nhập số lượng — mỗi đơn vị = 350.000đ (VD: 2 = 700.000đ). Đơn giá do admin cài trên CRM hoặc Options Pancake AI." />
            </div>
            <div class="pk-cart-extra-row">
              <label><input type="checkbox" id="pk-cart-freeship" /> Freeship</label>
              <span style="font-size:10px;color:#9d174d;opacity:.8">không tích → tự cộng 40k ship</span>
            </div>
            <div class="pk-cart-extra-row">
              <label>Trạng thái đơn</label>
              <input type="text" id="pk-cart-status" placeholder="VD: ĐÃ CHUYỂN FULL - khách qua cửa hàng lấy" style="flex:1" />
            </div>
          </div>
          <div id="pk-cart-total"></div>
          <div id="pk-cart-actions">
            <button id="pk-cart-copy">📋 Sao chép đơn hàng</button>
            <button id="pk-cart-clear">🗑 Xoá hết</button>
          </div>
        </div>

        ${IS_PHONGTHUY ? `
        <div id="pk-canned-section">
          <div id="pk-canned-header" style="cursor:pointer;display:flex;justify-content:space-between;align-items:center">
            <span>📋 Mẫu có sẵn (phong thủy)</span><span id="pk-canned-toggle" style="font-size:11px">▼ mở</span>
          </div>
          <div id="pk-canned-body" style="display:none"></div>
        </div>` : ''}

        <div id="pk-ban-row"><button id="pk-ban-btn" type="button" title="Quét tin đang soạn trong ô trả lời — báo nếu có từ cấm (trước khi bấm gửi)">🚫 Quét từ cấm</button></div>
        <div id="pk-ban-result" style="display:none"></div>
        <div id="pk-ai-status">Chưa có hội thoại nào được chọn.</div>

        <div class="pk-tones" id="pk-tones">
          ${['Thân thiện','Chuyên nghiệp','Ngắn gọn','Nhiệt tình'].map((t,i) =>
            `<button class="pk-tone${i===0?' active':''}" data-tone="${t}">${t}</button>`).join('')}
        </div>
        <input type="text" id="pk-ctx-input" class="pk-ctx-input" placeholder="Ngữ cảnh / Sản phẩm (tuỳ chọn) — VD: khách hỏi về giá, muốn mua thêm..." />
        <label class="pk-prod-row">
          <input type="checkbox" id="pk-use-products-chk" />
          <span>🔍 <b>Tra cứu sản phẩm</b> (nạp dữ liệu Google Sheet để tư vấn kỹ thành phần/công dụng)</span>
        </label>
        <div class="pk-stone-row" id="pk-stone-row" title="Không tick gì = báo giá mặc định (cột G). Tick 1 loại nếu khách hỏi đá SAPHIA/RUBY — nhớ luôn cho lần sau, khỏi phải gõ lại.">
          <span class="pk-stone-label">💎 Loại đá:</span>
          <label><input type="radio" name="pk-stone" id="pk-stone-none" value="" checked /> Mặc định</label>
          <label><input type="radio" name="pk-stone" id="pk-stone-saphia" value="SAPHIA" /> SAPHIA</label>
          <label><input type="radio" name="pk-stone" id="pk-stone-ruby" value="RUBY" /> RUBY</label>
        </div>
        <button id="pk-opener-btn" class="pk-opener-btn">💬 Tạo 3 câu mở đầu đa dạng (mua hàng + chat)</button>

        <div id="pk-ai-suggestions"></div>
        <button id="pk-ai-refresh">Lấy gợi ý mới</button>
      </div>
    `;
    document.body.appendChild(panelEl);
    // Chot vi tri ban dau sang left/top NGAY (thay vi de nguyen right/bottom tu CSS mac dinh)
    // — xem giai thich chi tiet trong _restorePanelState_/_initPanelDrag_ o tren: phai dua
    // left/top lam he quy chieu DUY NHAT tu dau de khop voi hanh vi resize:both cua trinh
    // duyet, tranh 2 he quy chieu de nhau gay ra bug "keo bi dinh/nhu bi resize".
    {
      const rect0 = panelEl.getBoundingClientRect();
      panelEl.style.left = rect0.left + 'px';
      panelEl.style.top = rect0.top + 'px';
      panelEl.style.right = 'auto';
      panelEl.style.bottom = 'auto';
    }
    _restorePanelState_();
    _initPanelDrag_();

    const csSel = panelEl.querySelector('#pk-cs-sel');
    // KHOA CS: chon ten lan dau thi tu do (co hop xac nhan); tu lan sau muon doi sang NGUOI KHAC
    // phai dang nhap dung tai khoan nguoi do (hoac tai khoan Admin) — xem _openCsLoginModal_.
    // Luu y: day la khoa o giao dien extension (chong chon nham/gia danh), khong phai bao mat tuyet doi.
    function _applyCs_(name) {
      settings.csName = name;
      chrome.storage.sync.set({ csName: name });
      csSel.value = name;
      _csComboSync_();
      if (panelEl.querySelector('#pk-menu-sel')?.value === 'stats') loadStats_(); // đang xem số liệu → tải lại cho CS mới
      if (panelEl.querySelector('#pk-menu-sel')?.value === 'assign') loadAssignedData_(); // đang xem data được chia → tải lại cho CS mới
      loadReminders_();
    }
    csSel.addEventListener('change', () => {
      const target = csSel.value;
      const prev = settings.csName || '';
      if (target === prev) return;
      if (!prev) {
        if (!target) return;
        if (!confirm('Bạn chọn "' + target + '" làm CS của máy này.\n\nChỉ chọn được 1 lần. Muốn đổi sang người khác sau này phải đăng nhập tài khoản của người đó (Admin đổi được tất cả).\n\nXác nhận chọn?')) { csSel.value = ''; _csComboSync_(); return; }
        _applyCs_(target);
        return;
      }
      csSel.value = prev; // da khoa → hien lai CS cu, chi doi khi dang nhap thanh cong
      _csComboSync_();
      if (target) _openCsLoginModal_(target, prev, _applyCs_);
    });

    // ── Ô chọn CS có TÌM KIẾM (thay cho dropdown cuộn dài): gõ để lọc theo tên, không cần gõ dấu,
    //    ↑/↓ + Enter hoặc bấm để chọn. Chọn xong chỉ gán csSel.value + bắn 'change' → toàn bộ logic khoá CS
    //    /xác nhận/đăng nhập đổi CS ở trên giữ nguyên, không đổi gì.
    const csSearch = panelEl.querySelector('#pk-cs-search');
    const csList = panelEl.querySelector('#pk-cs-list');
    let _csActive = -1;
    const _csFold_ = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'd').toLowerCase().trim();
    function _csRender_(q) {
      const fq = _csFold_(q);
      const cur = csSel.value;
      const items = Array.from(csSel.options).map((o) => o.value).filter((v) => v && (!fq || _csFold_(v).indexOf(fq) !== -1));
      if (fq) items.sort((a, b) => (_csFold_(b).startsWith(fq) ? 1 : 0) - (_csFold_(a).startsWith(fq) ? 1 : 0)); // tên BẮT ĐẦU bằng từ khoá lên trước
      csList.innerHTML = items.length
        ? items.map((n, i) => `<div class="pk-cs-opt${n === cur ? ' pk-cs-cur' : ''}${i === 0 ? ' pk-cs-act' : ''}" data-v="${escapeHtml(n)}">${escapeHtml(n)}</div>`).join('')
        : '<div class="pk-cs-none">Không tìm thấy CS nào</div>';
      _csActive = items.length ? 0 : -1;
      csList.style.display = 'block';
    }
    function _csSetActive_(i) {
      const els = csList.querySelectorAll('.pk-cs-opt');
      if (!els.length) return;
      _csActive = (i + els.length) % els.length;
      els.forEach((e, k) => e.classList.toggle('pk-cs-act', k === _csActive));
      els[_csActive].scrollIntoView({ block: 'nearest' });
    }
    function _csClose_() { csList.style.display = 'none'; csSearch.value = csSel.value || ''; }
    function _csPick_(name) {
      csList.style.display = 'none';
      csSearch.blur();
      if (name && name !== csSel.value) { csSel.value = name; csSel.dispatchEvent(new Event('change')); }
      csSearch.value = csSel.value || '';
    }
    csSearch.addEventListener('focus', () => { csSearch.select(); _csRender_(''); });
    csSearch.addEventListener('click', () => { if (csList.style.display !== 'block') { csSearch.select(); _csRender_(''); } });
    csSearch.addEventListener('input', () => _csRender_(csSearch.value));
    csSearch.addEventListener('blur', _csClose_);
    csSearch.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); if (csList.style.display !== 'block') _csRender_(csSearch.value); else _csSetActive_(_csActive + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); _csSetActive_(_csActive - 1); }
      else if (e.key === 'Enter') { e.preventDefault(); const a = csList.querySelectorAll('.pk-cs-opt')[_csActive]; if (a) _csPick_(a.dataset.v); }
      else if (e.key === 'Escape') { e.preventDefault(); csSearch.blur(); }
    });
    // mousedown (không phải click) + preventDefault: để ô tìm kiếm chưa kịp blur/đóng danh sách trước khi chọn xong
    csList.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const o = e.target.closest('.pk-cs-opt');
      if (o) _csPick_(o.dataset.v);
    });
    _csComboSync_();

    panelEl.querySelector("#pk-ai-refresh").addEventListener("click", () => {
      requestSuggestion(true);
    });
    // Go xong o "Ngu canh / San pham" roi Enter = lay goi y luon (khoi phai cuon xuong bam nut)
    panelEl.querySelector("#pk-ctx-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); requestSuggestion(true); }
    });
    var _AI_PROVIDER_LABEL = { gemini: "Gemini (Google)", groq: "Groq", cerebras: "Cerebras", openrouter: "OpenRouter", openai: "OpenAI (ChatGPT)" };
  function _refreshAiKeyBanner() {
    var box = panelEl && panelEl.querySelector("#pk-ai-key-banner");
    if (!box) return;
    chrome.storage.sync.get(["aiProvider", "aiApiKey"], (s) => {
      if (s.aiProvider && s.aiApiKey) {
        box.style.display = "block";
        box.style.background = "#f0fdf4"; box.style.color = "#166534";
        box.innerHTML = "🔑 Đang dùng AI riêng: <b>" + (_AI_PROVIDER_LABEL[s.aiProvider] || s.aiProvider) + "</b> — bấm ⚙ AI để đổi/xoá.";
      } else if (s.aiProvider && !s.aiApiKey) {
        box.style.display = "block";
        box.style.background = "#fffbeb"; box.style.color = "#92400e";
        box.innerHTML = "⚠️ Đã chọn " + (_AI_PROVIDER_LABEL[s.aiProvider] || s.aiProvider) + " nhưng chưa dán API Key — bấm ⚙ AI để hoàn tất, tạm thời vẫn dùng AI chung.";
      } else {
        box.style.display = "none";
      }
    });
  }

  panelEl.querySelector("#pk-ai-collapse").addEventListener("click", () => {
      panelEl.classList.toggle("pk-ai-collapsed");
      const collapsed = panelEl.classList.contains("pk-ai-collapsed");
      _setCollapseBtnIcon_(collapsed);
      try { chrome.storage.local.set({ pkPanelCollapsed: collapsed }); } catch (e) {}
    });
    // Nút bật/tắt GÕ TẮT (mặc định BẬT từ 2026-12-16) — lưu vtOn ở storage.local, pancake-viettat.js nghe storage.onChanged nên có hiệu lực ngay, không cần tải lại trang
    (function () {
      const b = panelEl.querySelector("#pk-vt-toggle"); if (!b) return;
      const paint = (on) => { b.classList.toggle("pk-vt-on", !!on); b.classList.toggle("pk-vt-off", !on); b.textContent = on ? "⌨ Gõ tắt: Bật" : "⌨ Gõ tắt: Tắt"; b.title = on ? "Gõ tắt đang BẬT. Bấm để tắt" : "Gõ tắt đang TẮT. Bấm để bật (gõ viết tắt → Tab chèn nội dung)"; };
      try { chrome.storage.local.get({ vtOn: true }, (v) => paint(!(v && v.vtOn === false))); } catch (e) {}
      b.addEventListener("click", (e) => { e.stopPropagation(); const on = !b.classList.contains("pk-vt-on"); paint(on); try { chrome.storage.local.set({ vtOn: on }); } catch (er) {} });
      try { chrome.storage.onChanged.addListener((ch, area) => { if (area === "local" && ch.vtOn) paint(ch.vtOn.newValue !== false); }); } catch (e) {}
    })();
    // Nút 💡 GỢI Ý khi gõ (Duyên 2026-12-16): BẬT = gõ từ khoá cũng hiện gợi ý; TẮT = chỉ hiện khi gõ đúng viết tắt. Lưu vtKw ở storage.local (mặc định TẮT từ 2026-12-16), pancake-viettat.js nghe onChanged nên có hiệu lực ngay.
    (function () {
      const b = panelEl.querySelector("#pk-vt-kw"); if (!b) return;
      const paint = (on) => { b.classList.toggle("pk-vt-on", !!on); b.classList.toggle("pk-vt-off", !on); b.textContent = on ? "💡 Gợi ý: Bật" : "💡 Gợi ý: Tắt"; b.title = on ? "Gợi ý khi gõ đang BẬT (gõ từ khoá cũng hiện mẫu). Bấm để tắt" : "Gợi ý khi gõ đang TẮT (phải gõ đúng viết tắt mới hiện mẫu). Bấm để bật"; };
      try { chrome.storage.local.get({ vtKw: false }, (v) => paint(v && v.vtKw === true)); } catch (e) {}
      b.addEventListener("click", (e) => { e.stopPropagation(); const on = !b.classList.contains("pk-vt-on"); paint(on); try { chrome.storage.local.set({ vtKw: on }); } catch (er) {} });
      try { chrome.storage.onChanged.addListener((ch, area) => { if (area === "local" && ch.vtKw) paint(ch.vtKw.newValue === true); }); } catch (e) {}
    })();
    panelEl.querySelector("#pk-ai-settings").addEventListener("click", () => {
      // content script khong co quyen goi thang chrome.runtime.openOptionsPage() — nho background mo ho.
      chrome.runtime.sendMessage({ type: "OPEN_OPTIONS" });
    });
    _refreshAiKeyBanner();
    // CS luu key o trang Options (tab rieng) — panel dang mo can tu cap nhat lai banner khi co
    // thay doi, khong bat CS phai bam F5 lai trang Messenger/Pancake.
    try {
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area === "sync" && (changes.aiProvider || changes.aiApiKey)) _refreshAiKeyBanner();
      });
    } catch (e) {}
    panelEl.querySelector("#pk-ai-phone-btn").addEventListener("click", () => {
      const raw = panelEl.querySelector("#pk-ai-phone-input").value;
      const phone = normPhone(raw);
      if (!phone) { setStatus("Số điện thoại không hợp lệ."); return; }
      lookupByPhone(phone);
    });
    panelEl.querySelector("#pk-ai-phone-input").addEventListener("keydown", (e) => {
      if (e.key === "Enter") panelEl.querySelector("#pk-ai-phone-btn").click();
    });
    panelEl.querySelector("#pk-link-chat-btn").addEventListener("click", () => {
      if (!_currentPhone) { setStatus("Chưa tra cứu khách nào để liên kết."); return; }
      learnChatKeyForPhone_(_currentPhone);
      setStatus(`🔗 Đã liên kết đoạn chat này với ${_currentPhone} — lần sau tự nhận diện.`);
    });
    panelEl.querySelector("#pk-add-new-btn").addEventListener("click", quickAddNewCustomer_);
    initLuckyTab_();   // ô 🎁 Mã bốc thăm luôn hiện ngay trong panel (không cần chọn mục menu)
    panelEl.querySelector("#pk-menu-sel").addEventListener("change", (e) => {
      const v = e.target.value;
      panelEl.querySelector("#pk-rem-body").style.display = v === "rem" ? "block" : "none";
      panelEl.querySelector("#pk-price-body").style.display = v === "price" ? "block" : "none";
      panelEl.querySelector("#pk-ctkm-body").style.display = v === "ctkm" ? "block" : "none";
      panelEl.querySelector("#pk-img-body").style.display = v === "img" ? "block" : "none";
      panelEl.querySelector("#pk-tpl-body").style.display = v === "tpl" ? "block" : "none";
      panelEl.querySelector("#pk-stats-body").style.display = v === "stats" ? "block" : "none";
      panelEl.querySelector("#pk-assign-body").style.display = v === "assign" ? "block" : "none";
      if (v === "rem") loadReminders_();
      if (v === "ctkm" && !_ctkmLoadedOnce) { _ctkmLoadedOnce = true; doCtkmSearch_(); } // mo tab la nap luon toan bo CTKM, khoi phai go gi cung thay ngay
      if (v === "img") initImgSearch_();
      if (v === "stats") initStats_();
      if (v === "tpl" && !_tplLoadedOnce) { _tplLoadedOnce = true; loadMsgTemplates_(); } // mo tab la nap luon toan bo mau, khoi phai go gi cung thay ngay
      if (v === "assign") initAssignTab_();
      panelEl.querySelector("#pk-menu-close").style.display = v ? "" : "none"; // chỉ hiện nút Tắt khi đang mở 1 mục
    });
    // Nút Tắt: về "— Chọn mục —" qua CHÍNH handler change ở trên (1 đường duy nhất → không lệch với chỗ khác tự mở mục)
    panelEl.querySelector("#pk-menu-close").addEventListener("click", () => {
      const sel = panelEl.querySelector("#pk-menu-sel");
      sel.value = "";
      sel.dispatchEvent(new Event("change", { bubbles: true }));
    });
    // ── Giao diện v2 (2026-11-14): lưới nút công cụ thay cho ô chọn "— Chọn mục —" ──
    // <select id="pk-menu-sel"> VẪN là nguồn dữ liệu duy nhất (mọi chỗ khác gán .value / nghe 'change' / đổi chữ option như cũ);
    // lưới nút chỉ vẽ lại từ các <option> (kèm số đếm "(n)") và bấm = gán .value rồi bắn 'change' qua đúng đường cũ.
    (function () {
      const sel = panelEl.querySelector("#pk-menu-sel"), row = panelEl.querySelector("#pk-menu-row");
      if (!sel || !row || panelEl.querySelector("#pk-menu-chips")) return;
      const grid = document.createElement("div"); grid.id = "pk-menu-chips"; row.parentNode.insertBefore(grid, row);
      const paint = () => {
        grid.textContent = "";
        [...sel.options].filter((o) => o.value).forEach((o) => {
          const m = /^(\S+)\s+(.*?)(?:\s*\((\d+)\))?$/.exec(o.textContent.trim()) || [];
          const b = document.createElement("button"); b.type = "button"; b.className = "pk-chip" + (sel.value === o.value ? " active" : ""); b.dataset.v = o.value;
          b.title = o.textContent.trim();
          const ic = document.createElement("span"); ic.className = "pk-chip-ic"; ic.textContent = m[1] || "•";
          const tx = document.createElement("span"); tx.className = "pk-chip-tx"; tx.textContent = m[2] || o.textContent.trim();
          b.appendChild(ic); b.appendChild(tx);
          if (m[3] !== undefined) { const n = document.createElement("span"); n.className = "pk-chip-n" + (m[3] === "0" ? " zero" : ""); n.textContent = m[3]; b.appendChild(n); }
          b.addEventListener("click", () => { sel.value = sel.value === o.value ? "" : o.value; sel.dispatchEvent(new Event("change", { bubbles: true })); });
          grid.appendChild(b);
        });
      };
      paint();
      sel.addEventListener("change", paint);
      try { new MutationObserver(paint).observe(sel, { childList: true, characterData: true, subtree: true }); } catch (e) {}
    })();
    panelEl.querySelector("#pk-rem-refresh").addEventListener("click", () => loadReminders_());
    panelEl.querySelector("#pk-ban-btn").addEventListener("click", scanBannedDraft_);
    panelEl.querySelector("#pk-price-btn").addEventListener("click", doPriceSearch_);
    panelEl.querySelector("#pk-price-ai-btn").addEventListener("click", askPriceAi_);
    panelEl.querySelector("#pk-ask-q").addEventListener("keydown", (e) => {
      if (e.key === "Enter") askPriceAi_();
    });
    panelEl.querySelector("#pk-price-q").addEventListener("keydown", (e) => {
      if (e.key === "Enter") doPriceSearch_();
    });
    panelEl.querySelector("#pk-ctkm-btn").addEventListener("click", doCtkmSearch_);
    panelEl.querySelector("#pk-ctkm-q").addEventListener("keydown", (e) => {
      if (e.key === "Enter") doCtkmSearch_();
    });
    panelEl.querySelector("#pk-tpl-refresh").addEventListener("click", () => loadMsgTemplates_());
    panelEl.querySelector("#pk-tpl-add").addEventListener("click", () => openTplForm_(null));
    panelEl.querySelector("#pk-tpl-q").addEventListener("input", () => renderMsgTemplateRows_());
    panelEl.querySelectorAll('.pk-price-mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        panelEl.querySelectorAll('.pk-price-mode-btn').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const isBuilder = btn.dataset.mode === 'builder';
        panelEl.querySelector('#pk-price-search-mode').style.display = isBuilder ? 'none' : 'block';
        panelEl.querySelector('#pk-price-builder-mode').style.display = isBuilder ? 'block' : 'none';
        if (isBuilder) initBuilder_();
      });
    });
    panelEl.querySelector('#pk-cart-add-manual').addEventListener('click', () => {
      panelEl.querySelector('#pk-cart-section').dataset.everOpened = '1';
      addToCart_({ name: '', note: '', price: 0, qty: 1 });
      // focus ngay vao o ten cua dong vua them cho de go
      setTimeout(() => {
        const rows = panelEl.querySelectorAll('#pk-cart-list .pk-cart-name');
        if (rows.length) rows[rows.length - 1].focus();
      }, 30);
    });
    panelEl.querySelector('#pk-cart-showcust').addEventListener('change', (e) => {
      _cartExtra.showCustInfo = e.target.checked;
      panelEl.querySelector('#pk-cart-custinfo').style.display = e.target.checked ? '' : 'none';
      saveCart_();
    });
    panelEl.querySelector('#pk-cart-honorific').addEventListener('change', (e) => { _cartExtra.honorific = e.target.value; saveCart_(); });
    panelEl.querySelector('#pk-cart-custname').addEventListener('input', (e) => { _cartExtra.custName = e.target.value; });
    panelEl.querySelector('#pk-cart-custname').addEventListener('change', () => { saveCart_(); });
    panelEl.querySelector('#pk-cart-custphone').addEventListener('input', (e) => { _cartExtra.custPhone = e.target.value; });
    panelEl.querySelector('#pk-cart-custphone').addEventListener('change', () => { saveCart_(); });
    panelEl.querySelector('#pk-cart-address').addEventListener('input', (e) => { _cartExtra.address = e.target.value; });
    panelEl.querySelector('#pk-cart-address').addEventListener('change', () => { saveCart_(); });
    panelEl.querySelector('#pk-cart-status').addEventListener('input', (e) => { _cartExtra.status = e.target.value; });
    panelEl.querySelector('#pk-cart-status').addEventListener('change', () => { saveCart_(); });
    panelEl.querySelector('#pk-cart-gift').addEventListener('input', (e) => { _cartExtra.gift = e.target.value; });
    panelEl.querySelector('#pk-cart-gift').addEventListener('change', () => { saveCart_(); });
    panelEl.querySelector('#pk-cart-discount-type').addEventListener('change', (e) => {
      _cartExtra.discountType = e.target.value;
      panelEl.querySelector('#pk-cart-discount-value').style.display = e.target.value === 'none' ? 'none' : '';
      saveCart_(); _renderCartTotal_();
    });
    panelEl.querySelector('#pk-cart-discount-value').addEventListener('input', (e) => {
      _cartExtra.discountValue = Number(e.target.value) || 0; _renderCartTotal_();
    });
    panelEl.querySelector('#pk-cart-discount-value').addEventListener('change', () => { saveCart_(); });
    panelEl.querySelector('#pk-cart-gold').addEventListener('input', (e) => { _cartExtra.gold = Math.max(0, Number(e.target.value) || 0); _renderCartTotal_(); });
    panelEl.querySelector('#pk-cart-gold').addEventListener('change', () => { saveCart_(); });
    panelEl.querySelector('#pk-cart-freeship').addEventListener('change', (e) => {
      _cartExtra.freeship = e.target.checked; saveCart_(); _renderCartTotal_();
    });
    panelEl.querySelector('#pk-cart-price-k').addEventListener('change', (e) => {
      _cartExtra.priceInK = e.target.checked; saveCart_(); renderCart_(); // render lai de doi hien thi cac dong gia da co
    });
    panelEl.querySelector('#pk-cart-promo-calc').addEventListener('click', () => { _calcAutoPromo_(); });
    panelEl.querySelector('#pk-cart-copy').addEventListener('click', () => {
      const text = _buildCartSummaryText_();
      if (!text.trim()) { setStatus('Chưa có sản phẩm nào được tick trong đơn.'); return; }
      const warn = _cartNameWarnings_();   // vd: cẩm thạch chưa chọn type A/B, chưa chọn chất liệu
      navigator.clipboard.writeText(text).then(() => {
        setStatus(warn.length ? '📋 Đã sao chép đơn hàng — ⚠ cần xem lại: ' + warn.join(' · ') : '📋 Đã sao chép đơn hàng — dán vào khung chat để gửi khách.');
      }).catch(() => { setStatus('Không sao chép được, hãy bôi đen và copy thủ công.'); });
    });
    // 🔮 Mệnh · 📦 Kho · 🔢 Chỉ số sau khi tạo đơn (Duyên 2026-12-12): pancake-meo-order.js tự CHÈN 3 nút (data-meo-order) vào hàng nút này — KHÔNG đưa vào markup vì
    // HTML giỏ hàng phải giống hệt Zalo (tools/test-cart-ui.js). Ở đây chỉ nghe click chung và GỬI SỰ KIỆN cho mèo kèm ngày sinh trong panel + các SP đang tick. Không ghi gì.
    panelEl.querySelector('#pk-cart-actions').addEventListener('click', (e) => {
      const b = e.target.closest && e.target.closest('[data-meo-order]'); if (!b) return;
      document.dispatchEvent(new CustomEvent('pk-meo-order', { detail: { kind: b.getAttribute('data-meo-order'), birthday: readBirthdayValue_(), items: _cartItems.filter((i) => i.checked).map((i) => ({ name: String(i.name || ''), size: String(i.size || ''), qty: i.qty })) } }));
    });
    panelEl.querySelector('#pk-cart-clear').addEventListener('click', () => {
      if (!_cartItems.length) return;
      if (!confirm('Xoá toàn bộ đơn hàng đang tính cho khách này?')) return;
      _cartItems = [];
      _cartExtra = { showCustInfo: false, honorific: '', custName: '', custPhone: '', address: '', gift: '', discountType: 'none', discountValue: 0, freeship: false, gold: 0, status: '', priceInK: false };
      saveCart_(); renderCart_();
    });
    if (IS_PHONGTHUY) {
      panelEl.querySelector('#pk-canned-header').addEventListener('click', () => {
        const body = panelEl.querySelector('#pk-canned-body');
        const toggle = panelEl.querySelector('#pk-canned-toggle');
        const hidden = body.style.display === 'none';
        body.style.display = hidden ? 'block' : 'none';
        toggle.textContent = hidden ? '▲ thu gọn' : '▼ mở';
        if (hidden) renderCannedList_();
      });
    }
    panelEl.querySelector("#pk-tones").addEventListener("click", (e) => {
      const btn = e.target.closest(".pk-tone");
      if (!btn) return;
      panelEl.querySelectorAll(".pk-tone").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      _activeTone = btn.dataset.tone;
    });
    const prodChk = panelEl.querySelector("#pk-use-products-chk");
    prodChk.checked = !!settings.useProducts;
    prodChk.addEventListener("change", () => { _useProducts = prodChk.checked; });
    _useProducts = prodChk.checked;
    // Loai da (SAPHIA/RUBY) — sticky theo may qua chrome.storage.sync, khong phai tick lai moi lan
    chrome.storage.sync.get(['stonePref'], (res) => {
      _stonePref = res.stonePref || '';
      const target = panelEl.querySelector(`input[name="pk-stone"][value="${_stonePref}"]`);
      if (target) target.checked = true;
    });
    panelEl.querySelectorAll('input[name="pk-stone"]').forEach((r) => {
      r.addEventListener('change', () => {
        if (!r.checked) return;
        _stonePref = r.value;
        chrome.storage.sync.set({ stonePref: _stonePref });
        if (_lastPriceRows.length) renderPriceRows_(_lastPriceRows, _lastPriceQ); // doi loai da -> ket qua dang hien doi gia theo
        renderBuilderDyn_(); // Soạn đơn: giá tự nhảy theo loại đá (trừ khi Sale đã tự sửa giá)
      });
    });
    panelEl.querySelector("#pk-opener-btn").addEventListener("click", doGenerateOpeners_);
  }

  // Hop thoai bat dang nhap khi doi CS: duoc doi neu dang nhap dung tai khoan cua CS muon doi sang,
  // HOAC tai khoan co vai tro admin (admin doi duoc het). Mat khau chi gui di xac thuc, khong luu.
  function _openCsLoginModal_(target, current, onOk) {
    const old = document.getElementById('pk-cs-login-ov');
    if (old) old.remove();
    const ov = document.createElement('div');
    ov.id = 'pk-cs-login-ov';
    ov.innerHTML = `
      <div class="pk-cs-login-box">
        <div class="pk-cs-login-title">Đổi CS: ${escapeHtml(current)} → ${escapeHtml(target)}</div>
        <div class="pk-cs-login-hint">Đăng nhập tài khoản <b>${escapeHtml(target)}</b> để đổi. Admin có thể dùng tài khoản Admin.</div>
        <input id="pk-cs-login-user" type="text" autocomplete="off" placeholder="Tài khoản">
        <input id="pk-cs-login-pass" type="password" autocomplete="off" placeholder="Mật khẩu">
        <div id="pk-cs-login-err"></div>
        <div class="pk-cs-login-btns">
          <button id="pk-cs-login-cancel" type="button">Huỷ</button>
          <button id="pk-cs-login-ok" type="button">Đăng nhập & đổi</button>
        </div>
      </div>`;
    document.body.appendChild(ov);
    const $ = (id) => ov.querySelector(id);
    $('#pk-cs-login-user').value = target;
    const errEl = $('#pk-cs-login-err');
    const okBtn = $('#pk-cs-login-ok');
    const close = () => ov.remove();
    $('#pk-cs-login-cancel').addEventListener('click', close);
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
    function submit() {
      const u = $('#pk-cs-login-user').value.trim();
      const p = $('#pk-cs-login-pass').value;
      if (!u || !p) { errEl.textContent = 'Nhập đủ tài khoản và mật khẩu.'; return; }
      okBtn.disabled = true; errEl.textContent = 'Đang kiểm tra...';
      safeSendMessage_({ type: 'VERIFY_LOGIN', payload: { username: u, password: p } }, (resp) => {
        okBtn.disabled = false;
        const d = resp && resp.data;
        if (!resp || !resp.ok || !d || !d.ok) {
          errEl.textContent = (resp && resp.error) || (d && d.error) || 'Không xác thực được.';
          return;
        }
        const same = String(d.username || '').trim().toLowerCase() === String(target).trim().toLowerCase();
        if (!same && d.role !== 'admin') {
          errEl.textContent = 'Tài khoản này không được đổi sang "' + target + '". Cần tài khoản của "' + target + '" hoặc Admin.';
          return;
        }
        close();
        onOk(target);
      });
    }
    okBtn.addEventListener('click', submit);
    $('#pk-cs-login-pass').addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
    setTimeout(() => $('#pk-cs-login-pass').focus(), 0);
  }

  // ── CS đang dùng (sticky theo máy, lưu chrome.storage.sync) ──
  async function loadCsNames_() {
    safeSendMessage_({ type: "GET_CS_NAMES" }, (resp) => {
      CS_NAMES = (resp?.ok && resp.data && resp.data.length) ? resp.data : [];
      const csSel = panelEl?.querySelector('#pk-cs-sel');
      if (!csSel) return;
      const names = CS_NAMES.length ? CS_NAMES : [settings.csName].filter(Boolean);
      csSel.innerHTML = '<option value="">— Chọn CS —</option>' +
        names.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join('');
      csSel.value = settings.csName || '';
      _csComboSync_();
    });
  }

  // 2 co Admin dieu khien truong SDT Zalo (khoa han / cho Sale tu them) — xem chu thich tai
  // khai bao _zaloPhoneFieldLocked/_zaloPhoneSaleCanAdd o tren.
  function loadZaloPhoneSettings_() {
    safeSendMessage_({ type: 'GET_ZALOPHONE_SETTINGS' }, (resp) => {
      if (resp?.ok && resp.data) {
        _zaloPhoneFieldLocked = !!resp.data.locked;
        _zaloPhoneSaleCanAdd = resp.data.saleCanAdd !== false;
      }
    });
  }

  // Đơn giá 1 đơn vị "vàng" (đ) — admin cài ở CRM (⚙ Cài đặt > Đơn giá vàng, trong Báo cáo
  // doanh số) hoặc ở Options của Pancake AI; cả 2 nơi đều ghi chung setting GAS 'goldUnitAmount'
  // nên chỉ cần cài 1 chỗ là áp dụng cho toàn team. Mặc định 350.000đ nếu GAS chưa có setting này.
  function loadGoldUnitAmount_() {
    safeSendMessage_({ type: "GET_GOLD_UNIT" }, (resp) => {
      const n = Number(resp?.ok ? resp.data : NaN);
      _goldUnitAmount = (n > 0) ? n : 350000;
      updateGoldUnitLabel_();
    });
  }

  function updateGoldUnitLabel_() {
    const label = panelEl?.querySelector('#pk-cart-gold-label');
    const input = panelEl?.querySelector('#pk-cart-gold');
    const unitTxt = _goldUnitAmount.toLocaleString('vi-VN') + 'đ';
    if (label) label.textContent = `Thêm vàng (SL × ${unitTxt})`;
    if (input) input.title = `Nhập số lượng — mỗi đơn vị = ${unitTxt} (VD: 2 = ${(2 * _goldUnitAmount).toLocaleString('vi-VN')}đ). Đơn giá do admin cài trên CRM hoặc Options Pancake AI.`;
  }

  // ── "Tình trạng CS": nạp cây phân nhóm động từ GAS (đồng bộ với appweb/Zalo AI) ──
  // Trước đây chỉ dùng danh sách CARE_STATUSES tĩnh; giờ ưu tiên cây động (có optgroup)
  // giống hệt Zalo AI, CARE_STATUSES chỉ còn là fallback khi chưa tải được cây.
  function careStatusOptionsHtml_(selected) {
    if (Array.isArray(CARE_STATUS_TREE) && CARE_STATUS_TREE.length) {
      let html = '<option value="">— Chọn —</option>';
      CARE_STATUS_TREE.forEach((node) => {
        if (node.children && node.children.length) {
          html += '<optgroup label="' + escapeHtml(node.label) + '">';
          node.children.forEach((child) => {
            if (!child.value) return;
            html += `<option value="${escapeHtml(child.value)}"${selected === child.value ? ' selected' : ''}>${escapeHtml(node.label + ' - ' + (child.label || child.value))}</option>`;
          });
          html += '</optgroup>';
        } else if (node.value) {
          html += `<option value="${escapeHtml(node.value)}"${selected === node.value ? ' selected' : ''}>${escapeHtml(node.label || node.value)}</option>`;
        }
      });
      return html;
    }
    return [''].concat(ACTIVE_CARE_STATUSES).map((o) =>
      `<option value="${escapeHtml(o)}"${o === (selected || '') ? ' selected' : ''}>${o ? escapeHtml(o) : '— Chọn —'}</option>`
    ).join('');
  }

  function rebuildStatusSel_() {
    const sel = panelEl?.querySelector('#pk-status-sel');
    if (!sel || !Array.isArray(CARE_STATUS_TREE) || !CARE_STATUS_TREE.length) return;
    const cur = sel.value;
    sel.innerHTML = careStatusOptionsHtml_(cur);
    sel.value = cur;
  }

  function loadCareStatusTree_() {
    safeSendMessage_({ type: 'GET_CARE_STATUS_TREE' }, (resp) => {
      if (resp?.ok && Array.isArray(resp.data) && resp.data.length) {
        CARE_STATUS_TREE = resp.data;
        rebuildStatusSel_();
      }
    });
  }

  function loadCustomFields_() {
    safeSendMessage_({ type: 'GET_CUSTOM_FIELDS' }, (resp) => {
      if (resp?.ok && Array.isArray(resp.data)) {
        CUSTOM_FIELDS = resp.data;
        // Vẽ lại panel đang mở (nếu có) để hiện đúng các trường tự tạo mới nhất
        if (_currentPhone) renderCustomFieldSelects_(panelEl?.querySelector('#pk-cf-wrap'), _currentCare?.custom || {});
      }
    });
  }

  // Build <option> cho 1 trường tự tạo — CÙNG cấu trúc {label,value}/{label,children} với
  // careStatusOptionsHtml_ ở trên.
  function customFieldOptionsHtml_(field, selected) {
    let html = '<option value="">— Chọn —</option>';
    (field.tree || []).forEach((node) => {
      if (node.children && node.children.length) {
        html += '<optgroup label="' + escapeHtml(node.label) + '">';
        node.children.forEach((child) => {
          const v = child.value || child.label;
          html += `<option value="${escapeHtml(v)}"${selected === v ? ' selected' : ''}>${escapeHtml(node.label + ' → ' + (child.label || v))}</option>`;
        });
        html += '</optgroup>';
      } else {
        const v2 = node.value || node.label;
        html += `<option value="${escapeHtml(v2)}"${selected === v2 ? ' selected' : ''}>${escapeHtml(node.label || v2)}</option>`;
      }
    });
    return html;
  }

  // Vẽ các <select> của trường tự tạo vào 1 vùng chứa cho sẵn trong form — ghép 2 trường/hàng
  // theo đúng cấu trúc .pk-form-row > .pk-form-col mà các trường có sẵn (Sinh nhật/Ngày hẹn) đang
  // dùng, để không bị vỡ layout (pk-form-row là flex hàng ngang, cần bọc từng ô trong pk-form-col).
  function renderCustomFieldSelects_(wrapEl, values) {
    if (!wrapEl) return;
    values = values || {};
    if (!CUSTOM_FIELDS.length) { wrapEl.innerHTML = ''; return; }
    const cols = CUSTOM_FIELDS.map((f) => `
      <div class="pk-form-col">
        <label>${escapeHtml(f.label)}</label>
        <select id="pk-cf-${escapeHtml(f.id)}" data-cfid="${escapeHtml(f.id)}">${customFieldOptionsHtml_(f, values[f.id] || '')}</select>
      </div>
    `);
    let html = '';
    for (let i = 0; i < cols.length; i += 2) {
      html += `<div class="pk-form-row">${cols[i]}${cols[i + 1] || '<div class="pk-form-col"></div>'}</div>`;
    }
    wrapEl.innerHTML = html;
  }

  // Đọc giá trị các trường tự tạo đang chọn trên form (dùng khi lưu)
  function collectCustomFieldValues_(existing) {
    const out = Object.assign({}, existing || {});
    CUSTOM_FIELDS.forEach((f) => {
      const el = panelEl?.querySelector('#pk-cf-' + f.id);
      if (el) out[f.id] = el.value || '';
    });
    // Cờ "Phản hồi Zalo": lưu chung object custom (key zaloReply) với CRM — bỏ tích = xoá khoá, không lưu false.
    const zr = panelEl?.querySelector('#pk-zalo-reply');
    if (zr) { if (zr.checked) out.zaloReply = true; else delete out.zaloReply; }
    return out;
  }

  // Chip hiển thị giá trị trường tự tạo có dữ liệu — cạnh các chip có sẵn của thẻ khách
  function customFieldChips_(care) {
    if (!CUSTOM_FIELDS.length || !care || !care.custom) return '';
    return CUSTOM_FIELDS.map((f) => {
      const v = care.custom[f.id];
      return v ? `<span class="pk-ai-chip">🏷 ${escapeHtml(f.label)}: ${escapeHtml(v)}</span>` : '';
    }).join('');
  }

  // ── SDT ZALO: thay the "Nick Zalo" — xem chu thich day du tai khai bao _pkZaloPhones o tren.
  // Dung chung quy uoc/CSS voi appweb (CARE_HEADERS.zaloPhones trong gas_v13.js). ──
  function _pkBuildZaloPhoneOptions_(mainPhone, existing) {
    let opts = '<option value="">— SĐT có sẵn —</option>';
    if (mainPhone && !(existing || []).includes(mainPhone)) {
      opts += `<option value="${escapeHtml(mainPhone)}">SĐT chính: ${escapeHtml(mainPhone)}</option>`;
    }
    return opts;
  }
  function _pkRenderZaloPhoneChips_() {
    const canEdit = _zaloPhoneSaleCanAdd;
    if (!_pkZaloPhones.length) return '<span style="font-size:11px;color:#888">Chưa có SĐT nào</span>';
    return _pkZaloPhones.map((sdt, idx) =>
      `<span class="zalophone-chip">📱 ${escapeHtml(sdt)}${canEdit ? ` <button class="zp-x" data-idx="${idx}" title="Bỏ SĐT này">✕</button>` : ''}</span>`
    ).join('');
  }
  // Tra ve HTML day du cho 1 khach — tu an/khoa theo 2 co Admin da nap tu loadZaloPhoneSettings_
  function _pkRenderZaloPhoneField_(mainPhone) {
    if (_zaloPhoneFieldLocked) return '';
    const addRow = _zaloPhoneSaleCanAdd
      ? `<div class="zalophone-select-row">
           <select id="pk-zalophone-sel">${_pkBuildZaloPhoneOptions_(mainPhone, _pkZaloPhones)}</select>
           <input type="text" id="pk-zalophone-input" placeholder="...hoặc gõ SĐT khác" inputmode="tel">
           <button id="pk-zalophone-add" class="zalophone-add-btn" type="button">+ Thêm</button>
         </div>`
      : `<div class="zalophone-locked-note">Chỉ Admin được thêm SĐT ở trường này.</div>`;
    return `<div class="zalophone-field">
        <div class="zalophone-label"><span class="zalophone-label-text">📱 SĐT Zalo</span></div>
        ${addRow}
        <div class="zalophone-chip-row" id="pk-zalophone-chips">${_pkRenderZaloPhoneChips_()}</div>
      </div>`;
  }
  function _pkRefreshZaloPhoneUI_(mainPhone) {
    const sel = panelEl?.querySelector('#pk-zalophone-sel');
    if (sel) sel.innerHTML = _pkBuildZaloPhoneOptions_(mainPhone, _pkZaloPhones);
    const chips = panelEl?.querySelector('#pk-zalophone-chips');
    if (chips) chips.innerHTML = _pkRenderZaloPhoneChips_();
  }
  function addZaloPhoneChip_(mainPhone) {
    if (!_zaloPhoneSaleCanAdd) return;
    const selEl = panelEl.querySelector('#pk-zalophone-sel');
    const inpEl = panelEl.querySelector('#pk-zalophone-input');
    const raw = (inpEl?.value || '').trim() || (selEl?.value || '');
    if (!raw) { setStatus('⚠️ Chọn hoặc gõ 1 SĐT trước đã.'); return; }
    const np = normPhone(raw);
    if (!/^0[3-9]\d{8}$/.test(np)) { setStatus(`⚠️ SĐT "${raw}" không hợp lệ.`); return; }
    if (_pkZaloPhones.includes(np)) { setStatus('⚠️ SĐT này đã có trong danh sách.'); return; }
    _pkZaloPhones.push(np);
    if (inpEl) inpEl.value = '';
    _pkRefreshZaloPhoneUI_(mainPhone);
  }
  function removeZaloPhoneChip_(idx, mainPhone) {
    if (!_zaloPhoneSaleCanAdd) return;
    _pkZaloPhones.splice(idx, 1);
    _pkRefreshZaloPhoneUI_(mainPhone);
  }

  // "Danh bạ ngược" (khoá hội thoại → SĐT) học cục bộ trên máy này — dùng khi CS bấm 🔗
  // Liên kết đoạn chat, để lần sau tự nhận diện dù không đọc được SĐT/khung "Sản phẩm order".
  function loadChatKeyMap_() {
    chrome.storage.local.get(['pk_chat_key_map'], (res) => { _chatKeyPhoneMap = res.pk_chat_key_map || {}; });
  }
  function saveChatKeyMap_() { chrome.storage.local.set({ pk_chat_key_map: _chatKeyPhoneMap }); }

  // Khoá nhận diện hội thoại hiện tại: ưu tiên đường dẫn URL (đa số web app SPA có URL riêng
  // cho từng hội thoại — ổn định hơn text hiển thị vốn có thể đổi theo tên/biệt danh khách).
  function getCurrentChatKey_() {
    return 'url:' + location.pathname + location.search;
  }
  function learnChatKeyForPhone_(phone) {
    if (!phone) return;
    _chatKeyPhoneMap[getCurrentChatKey_()] = phone;
    saveChatKeyMap_();
  }
  function resolvePhoneForChatKey_() {
    return _chatKeyPhoneMap[getCurrentChatKey_()] || null;
  }

  function observeConversationChanges() {
    const sel = settings.selectors?.[PLATFORM];
    if (!sel?.messageList) {
      setStatus(
        "Chưa cấu hình selector cho trang này. Mở Options của extension và điền CSS selector (xem hướng dẫn README)."
      );
      return;
    }

    // FIX: truoc day chi kiem tra selector co PHAI LA CHUOI RONG hay khong (config thieu),
    // ma KHONG kiem tra selector do co THUC SU KHOP phan tu nao tren trang hien tai khong.
    // Neu Pancake doi giao dien (rat hay xay ra) lam selector cu (vd '#message-col-list')
    // khong con khop nua, extractMessages() se luon tra ve mang rong -> KHONG BAO GIO goi
    // requestSuggestion/requestCustomerLookup, nhung cung KHONG co canh bao gi ca -> panel
    // hien ra binh thuong (CS/SDT...) nhung "khong co gi" xay ra tiep theo, rat kho nhan biet
    // ly do. Them canh bao ro rang ngay tai day de CS biet ngay can vao Options cap nhat lai
    // selector, thay vi tuong extension bi "treo" khong ro nguyen nhan.
    // _listMissing theo doi trang thai "container messageList co dang ton tai tren trang hay
    // khong" qua thoi gian (khac voi chi kiem tra 1 LAN duy nhat luc init). Ly do: luc panel
    // moi mo thuong CHUA chon hoi thoai nao (container that su chua ton tai — dung), nhung neu
    // sau do nguoi dung mo 1 hoi thoai va container xuat hien, ma canh bao van hien nguyen do
    // KHONG co cho nao chu dong "xoa" no di (truoc day chi duoc ghi de gian tiep khi
    // extractMessages() tim duoc tin nhan — neu messageItem CUNG dang sai luon thi canh bao ve
    // messageList bi ket lai mai, gay hieu lam sai nguyen nhan goc). Nay: moi lan mutation, danh
    // gia lai container tu dau va CHI bao loi/xoa loi khi trang thai THAY DOI, tranh spam.
    let _listMissing = !document.querySelector(sel.messageList);
    // (Đã bỏ cảnh báo hiển thị cho CS theo yêu cầu Duyen — vẫn giữ theo dõi _listMissing để
    // gate không xử lý/gọi AI khi khung tin nhắn chưa khớp, chỉ là không còn hiện banner nữa.)

    // Debounce: React/Vue thuong ban ra NHIEU mutation record cho 1 lan doi hoi thoai/tin nhan
    // moi (nhieu frame re-render lien tiep). Neu chay extractMessages() + goi API AI ngay tren
    // MOI mutation se: (1) doc .innerText lap lai nhieu lan (moi lan force reflow, ton CPU), (2)
    // co the ban TRUNG LAP nhieu request AI cho cung 1 thay doi hoi thoai (ton quota/tien, UI
    // giat vi ket qua cu bi ghi de lien tuc). Cho DOM "yen" 500ms roi moi thuc su xu ly 1 lan.
    let _mutDebounceTimer = null;
    const handleMutation = () => {
      clearTimeout(_mutDebounceTimer);
      _mutDebounceTimer = setTimeout(() => {
        const nowMissing = !document.querySelector(sel.messageList);
        if (nowMissing) {
          _listMissing = true;
          return; // van chua khop -> bo qua, khong xu ly tiep
        }
        _listMissing = false; // container da xuat hien/con day -> canh bao messageList (neu co) coi nhu qua han, cac buoc duoi se tu cap nhat trang thai moi
        const messages = extractMessages();
        const signature = messages.map((m) => m.text).join("|").slice(0, 500);
        if (signature && signature !== lastConversationSignature) {
          lastConversationSignature = signature;
          requestSuggestion(false);
          requestCustomerLookup();
        }
      }, 500);
    };
    const observer = new MutationObserver(handleMutation);

    // Quan sát toàn bộ body vì Pancake/Messenger render lại DOM khi đổi hội thoại (SPA)
    observer.observe(document.body, { childList: true, subtree: true });

    // Thử ngay lần đầu
    const initial = extractMessages();
    if (initial.length) {
      lastConversationSignature = initial.map((m) => m.text).join("|").slice(0, 500);
      requestSuggestion(false);
      requestCustomerLookup();
    }
  }

  // ── Tra cứu khách hàng theo SĐT (dùng chung action 'lookup' của GAS) ──

  function normPhone(p) {
    if (!p) return "";
    let s = String(p).replace(/\D/g, "");
    if (s.startsWith("84") && s.length === 11) s = "0" + s.slice(2);
    if (s.length === 9 && /^[3-9]/.test(s)) s = "0" + s;
    return s;
  }

  // Pancake/Messenger tự nhận diện SĐT trong tin nhắn rồi bọc bằng <span class="phone-tag ...">
  // (đôi khi span cha còn có id dạng "m_<hash>_<sđt>"). Đọc từ đây đáng tin hơn quét chữ tự do
  // vì nền tảng đã xác nhận đó thực sự là SĐT (khỏi nhầm mã đơn/mã vận đơn).
  // Cấu trúc thật của Pancake (xác nhận bằng payload webhook 2026-10-13): SĐT trong tin khách nằm ở
  //   <Copy id="m_<hash>_<sđt>" text="<sđt>"><span class="phone-tag phone-tag-trusted">sđt</span></Copy>
  // => đọc đủ 3 nguồn: chữ trong .phone-tag, thuộc tính text của <Copy>, đuôi id "_<sđt>".
  // CHỈ lấy SĐT trong tin của KHÁCH (customerMsgSelector) và xếp MỚI NHẤT TRƯỚC — khớp cách CRM/Supabase tách
  // (chỉ nhận SĐT từ tin khách, không nhầm SĐT page/sale tự gõ). Không có tin khách nào có SĐT mới quét cả khung chat.
  function phonesInNode_(root) {
    const out = [];
    const add = (raw) => { const p = normPhone(raw); if (/^0[3-9]\d{8}$/.test(p) && out.indexOf(p) === -1) out.push(p); };
    const nodes = [];
    if (root.matches && (root.matches('.phone-tag') || root.hasAttribute('text') || root.id)) nodes.push(root);
    root.querySelectorAll('.phone-tag, copy[text], [id]').forEach((el) => nodes.push(el));
    nodes.forEach((el) => {
      if (el.classList && el.classList.contains('phone-tag')) add(el.textContent);
      const t = el.getAttribute && el.getAttribute('text'); if (t) add(t);
      const m = (el.id || '').match(/_(\d{9,11})$/); if (m) add(m[1]);
    });
    return out;
  }
  function extractTaggedPhones_(scope) {
    const sel = settings.selectors?.[PLATFORM];
    const found = [];
    const push = (arr) => arr.forEach((p) => { if (found.indexOf(p) === -1) found.push(p); });
    if (sel?.customerMsgSelector) {
      let items = [];
      try { items = Array.from(scope.querySelectorAll(sel.customerMsgSelector)); } catch (e) { items = []; }
      for (let i = items.length - 1; i >= 0; i--) push(phonesInNode_(items[i]));   // tin khách mới nhất trước
      if (found.length) return found;
    }
    push(phonesInNode_(scope));   // fallback: cả khung chat (chưa phân biệt được tin khách)
    return found;
  }

  // Trả về DANH SÁCH sđt tìm được trong đoạn chat hiện tại (có thể là 1, 2, hoặc nhiều).
  function extractPhones() {
    const sel = settings.selectors?.[PLATFORM];
    // 1) Ưu tiên cao nhất: SĐT trong khung "Thông tin" (info-order) — dữ liệu KHÁCH HÀNG THẬT
    // do chính Pancake hiển thị cho đúng khách/đơn đang mở, đáng tin hơn quét chữ tự do.
    // LƯU Ý khi lấy selector qua DevTools: KHÔNG dùng id kiểu "#copy-xxxx-xxxx..." — id đó do
    // Pancake SINH NGẪU NHIÊN RIÊNG cho từng khách/đơn, sẽ đổi khác mỗi khi mở khách khác nên
    // không dùng làm selector cố định được. Nên bám vào các class ổn định như "info-order",
    // "info-text"... y hệt cách cấu hình mặc định bên dưới.
    const infoPhone = extractInfoPanelPhone_();
    if (infoPhone) return [infoPhone];
    // 2) Ưu tiên selector riêng cho ô hiển thị SĐT khách (nếu đã cấu hình)
    if (sel?.phoneSelector) {
      const el = document.querySelector(sel.phoneSelector);
      const m = el?.innerText?.match(/(0[3-9]\d{8})/);
      if (m) return [normPhone(m[1])];
    }
    // 3) SĐT do chính CS gõ tay vào khung "Sản phẩm order" (đáng tin — CS chủ động xác nhận cho
    // đúng đơn đang xử lý, không lẫn số điện thoại của người khác nhắc tới trong đoạn chat)
    const panelPhone = extractOrderPanelPhone_();
    if (panelPhone) return [panelPhone];
    const container = sel?.messageList ? document.querySelector(sel.messageList) : null;
    const scope = container || document.body;
    // 4) SĐT đã được nền tảng tự gắn thẻ (span.phone-tag / id="..._<sđt>") — có thể ra nhiều số
    const tagged = extractTaggedPhones_(scope);
    if (tagged.length) return tagged;
    // 5) Fallback cuối: quét chữ tự do tìm 1 SĐT VN dạng 0xxxxxxxxx (chỉ dùng khi không có thẻ)
    const m2 = scope.innerText?.match(/(0[3-9]\d{8})/);
    return m2 ? [normPhone(m2[1])] : [];
  }

  // SĐT hiển thị trong khung "Thông tin" bên phải (info-order) khi CS mở 1 đơn hàng/hội thoại
  // trên Pancake — ví dụ khung có dòng "📞 0367881545 Viettel". Đây là dữ liệu Pancake tự hiển
  // thị cho đúng khách đang xem, không phải số nhắc tới trong nội dung chat nên đáng tin nhất.
  function extractInfoPanelPhone_() {
    const sel = settings.selectors?.[PLATFORM];
    let container = null;
    if (sel?.infoPanelSelector) container = document.querySelector(sel.infoPanelSelector);
    if (!container) {
      // Dò tự động theo class Pancake đang dùng (xem README nếu Pancake đổi giao diện làm
      // dò sai — cấu hình lại qua ô infoPanelSelector trong Options, KHÔNG dùng id "#copy-...").
      container = document.querySelector('.info-order');
    }
    if (!container) return '';
    // Chỉ lấy dòng ĐẦU TIÊN có dạng SĐT trong khung — tránh vơ nhầm SĐT khác nếu khung liệt kê
    // thêm SĐT người nhận hàng/ghi chú ở dưới.
    const m = (container.innerText || '').match(/(0[3-9]\d{8})/);
    return m ? normPhone(m[1]) : '';
  }

  // Giữ lại tên cũ để tương thích ngược — trả về SĐT đầu tiên tìm được.
  function extractPhone() {
    return extractPhones()[0] || "";
  }

  // ── Lấy tên khách từ khung "Sản phẩm order" (ghi chú đơn hàng CS tự nhập) ──
  // Dòng đầu của khối trên cùng thường dạng "Chị : Tên", "Anh Tên", hoặc "Tên +sđt".
  function _findOrderPanelContainer_() {
    const sel = settings.selectors?.[PLATFORM];
    if (sel?.orderPanelSelector) {
      const c = document.querySelector(sel.orderPanelSelector);
      if (c) return c;
    }
    // Dò tự động: tìm node lá (không còn con) có chữ "Sản phẩm order" làm tiêu đề,
    // rồi lấy phần tử cha làm vùng chứa danh sách các khối khách.
    const nodes = document.querySelectorAll('body *');
    for (const el of nodes) {
      if (el.children.length > 0) continue;
      const t = (el.textContent || '').trim();
      if (t.length > 0 && t.length < 40 && /sản phẩm order/i.test(t)) {
        return el.closest('div')?.parentElement || el.parentElement;
      }
    }
    return null;
  }
  function _firstOrderPanelLine_() {
    const container = _findOrderPanelContainer_();
    if (!container) return '';
    const text = container.innerText || '';
    if (!text.trim()) return '';
    const cleaned = text.replace(/^.*sản phẩm order.*$/im, '').trim();
    const blocks = cleaned.split(/\n\s*\n+/).map((b) => b.trim()).filter(Boolean);
    if (!blocks.length) return '';
    return blocks[0].split('\n')[0].trim();
  }
  function extractOrderPanelName_() {
    return _parseNameFromLine_(_firstOrderPanelLine_());
  }
  // SĐT do CHÍNH CS gõ tay vào khung "Sản phẩm order" (vd "Chị Lan - 0912345678") — đáng tin cậy
  // hơn quét chữ tự do trong toàn bộ đoạn chat, vì đây là dữ liệu CS chủ động xác nhận cho đơn
  // đang xử lý. Trước đây dòng SĐT này chỉ bị XOÁ ĐI để tách tên, chưa từng được tận dụng.
  function extractOrderPanelPhone_() {
    const line = _firstOrderPanelLine_();
    if (!line) return '';
    const m = line.match(/(0[3-9]\d{8})/);
    return m ? normPhone(m[1]) : '';
  }

  function _parseNameFromLine_(line) {
    if (!line) return '';
    let s = line;
    s = s.replace(/(\+?84|0)\d{8,10}/g, '').trim(); // bo sdt dinh kem tren cung dong
    s = s.replace(/^(anh|chị|chi|ông|ong|bà|ba|em)\b\s*[:.]?\s*/i, '').trim(); // bo xung ho
    s = s.replace(/^[:.\-–]\s*/, '').replace(/[:.\-–]\s*$/, '').trim();
    return s;
  }

  function requestCustomerLookup() {
    const phones = extractPhones();
    if (phones.length > 1) {
      _currentPhone = ''; _currentCare = null; _lastServerCare = {}; _currentOrderPanelName = ''; _currentOrders = [];
      renderPhonePicker_(phones);
      return;
    }
    const phone = phones[0] || resolvePhoneForChatKey_();
    if (!phone) {
      _currentPhone = ''; _currentCare = null; _lastServerCare = {}; _currentOrderPanelName = ''; _currentOrders = [];
      // TRƯỚC ĐÂY: để trống trơn im lặng khi không tự nhận ra SĐT — trông như panel bị lỗi/không
      // dùng được, dù thật ra form vẫn hoạt động đầy đủ (tên/trạng thái/ghi chú...), chỉ là nó
      // CHỈ hiện SAU KHI tra cứu được 1 khách. Giờ luôn hiện rõ hướng dẫn thay vì im lặng.
      // Hướng dẫn mặc định ẨN (chỉ còn 1 nút nhỏ 👁); bấm để hiện, bấm lại để ẩn — khỏi chiếm chỗ panel.
      const custBox = panelEl.querySelector("#pk-ai-customer");
      custBox.innerHTML =
        `<div class="pk-ai-hint-wrap">
          <button type="button" class="pk-ai-hint-toggle" aria-expanded="false" title="Hiện / ẩn hướng dẫn">👁 Hướng dẫn tra cứu</button>
          <div class="pk-ai-no-phone-hint" style="display:none">
            📵 Không tự nhận ra SĐT trong đoạn chat này.<br>
            • Khách <b>đã có</b> trong CRM: nhập SĐT ở ô trên rồi bấm <b>"Tra cứu"</b>.<br>
            • Khách <b>mới</b>: bấm thẳng <b>"＋ Thêm KH"</b> — form hiện ngay, dán SĐT vào form
            rồi điền tên/trạng thái/ghi chú và bấm Lưu (không cần tra cứu trước).
          </div>
        </div>`;
      const hintBtn = custBox.querySelector(".pk-ai-hint-toggle");
      const hintEl = custBox.querySelector(".pk-ai-no-phone-hint");
      hintBtn.addEventListener("click", () => {
        const show = hintEl.style.display === "none";
        hintEl.style.display = show ? "block" : "none";
        hintBtn.setAttribute("aria-expanded", show ? "true" : "false");
        hintBtn.textContent = show ? "🙈 Ẩn hướng dẫn" : "👁 Hướng dẫn tra cứu";
      });
      return;
    }
    lookupByPhone(phone);
  }

  // Doan chat co >=2 SDT (vd: khach nhan hang ho nguoi khac) -> de CS tu chon so can tra cuu
  function renderPhonePicker_(phones) {
    const box = panelEl.querySelector("#pk-ai-customer");
    box.innerHTML = `<div class="pk-ai-phone-picker">
      <div class="pk-ai-phone-picker-label">📱 Phát hiện ${phones.length} SĐT trong đoạn chat — chọn số để tra cứu:</div>
      <div class="pk-ai-phone-picker-btns">
        ${phones.map((p) => `<button type="button" class="pk-ai-phone-pick-btn" data-phone="${p}">${p}</button>`).join('')}
      </div>
    </div>`;
    box.querySelectorAll('.pk-ai-phone-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => lookupByPhone(btn.dataset.phone));
    });
  }

  function lookupByPhone(phone) {
    const box = panelEl.querySelector("#pk-ai-customer");
    box.innerHTML = `<div class="pk-ai-cust-loading">Đang tra cứu ${phone}...</div>`;
    safeSendMessage_({ type: "LOOKUP_CUSTOMER", payload: { phone } }, (resp) => {
      if (!resp?.ok) {
        box.innerHTML = `<div class="pk-ai-cust-loading">${resp?.error || PK_API_ERR}</div>`;
        return;
      }
      _currentPhone = phone;
      _currentCare = resp.data.care || null;
      _currentOrders = resp.data.orders || [];
      _lastServerCare = _currentCare ? Object.assign({}, _currentCare) : {};
      renderCustomerCard(phone, resp.data);
    });
  }

  // Ho so khach dua vao prompt AI — CUNG cau truc voi buildCustLines() ben Zalo AI, de 2 ben
  // tu van nhat quan dua tren cung 1 kieu thong tin (ten/sdt/don da mua/tinh trang CS/ghi chu).
  function buildCustLines() {
    if (!_currentPhone) return [];
    const care = _currentCare || {};
    const orders = _currentOrders || [];
    const nameEl = panelEl?.querySelector('#pk-name-input');
    const name = (nameEl && nameEl.value.trim()) || _currentOrderPanelName || (orders[0] && orders[0].name) || care.name || _currentPhone;
    const lines = [`Tên: ${name} | SĐT: ${_currentPhone}`];
    if (orders.length) {
      lines.push(`Số đơn đã mua: ${orders.length}`);
      const prods = [...new Set(orders.map((o) => o.product).filter(Boolean))].slice(0, 5).join(', ');
      if (prods) lines.push(`Sản phẩm đã mua: ${prods}`);
      const last = orders[0];
      if (last) {
        const d = fmtDate_(last.date);
        lines.push(`Đơn gần nhất: ${[d, last.product, last.revenue ? Number(last.revenue).toLocaleString('vi-VN') + 'đ' : ''].filter(Boolean).join(' - ')}`);
      }
    }
    if (care.status) lines.push(`Tình trạng CS: ${care.status}`);
    if (care.note) {
      const arr = _parseNotes(care.note);
      if (arr[0]?.text) lines.push(`Ghi chú: ${arr[0].text}`);
    }
    return lines;
  }

  // ── Ghi chú CS: cung dinh dang JSON [{text,user,time}] voi Zalo AI/Sasum ──
  function _parseNotes(raw) {
    if (!raw) return [];
    try { const arr = JSON.parse(raw); if (Array.isArray(arr)) return arr; } catch (e) {}
    return [{ text: raw, user: '', time: '' }];
  }
  function _notesToStr(arr) { return JSON.stringify(arr); }
  function _fmtNoteTime(d) {
    const h = String(d.getHours()).padStart(2, '0');
    const m = String(d.getMinutes()).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${h}:${m} ${dd}/${mm}/${d.getFullYear()}`;
  }
  function toInputDate_(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function fmtDate_(v) {
    if (!v) return '';
    const d = new Date(v);
    if (isNaN(d.getTime())) return '';
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }

  // "＋ Thêm KH": mở NGAY form nhập khách mới, KHÔNG cần tra cứu trước và KHÔNG bắt buộc phải
  // có sẵn SĐT — giải quyết đúng vấn đề "phải điền SĐT + bấm Tra cứu mới hiện form, mất thời
  // gian". CS bấm nút này là form hiện liền, dán SĐT vào ô SĐT ngay trong form rồi điền tên/
  // trạng thái/ghi chú và bấm Lưu. SĐT chỉ bắt buộc ở thời điểm LƯU (validate trong saveCare_).
  //
  // Để tránh rủi ro ghi đè mất dữ liệu nếu SĐT đó thật ra ĐÃ có trong Sasum, sau khi CS dán
  // SĐT hợp lệ sẽ âm thầm tra cứu ở nền: nếu tìm thấy dữ liệu cũ thì nạp vào các ô CS CHƯA kịp
  // sửa (dùng lại đúng cơ chế applyPolledCare_), không đụng vào ô nào CS đã gõ rồi.
  function quickAddNewCustomer_() {
    const phoneInput = panelEl.querySelector('#pk-ai-phone-input');
    const phone = normPhone(phoneInput ? phoneInput.value : '');
    _currentPhone = phone;           // có thể rỗng — form vẫn mở bình thường
    _currentCare = null;
    _currentOrders = [];
    _lastServerCare = {};
    renderCustomerCard(phone, { care: null, orders: [] }, { blankNew: true });
    setStatus(phone
      ? `Đã mở form thêm mới cho ${phone} — điền thông tin rồi bấm Lưu.`
      : 'Đã mở form thêm khách mới — dán SĐT vào ô "SĐT khách" trong form rồi điền và bấm Lưu.');
    const inCardPhone = panelEl.querySelector('#pk-newphone-input');
    if (inCardPhone) inCardPhone.focus();
    if (phone) probeExistingCustomer_(phone);
  }

  // Tra cứu ngầm khi CS vừa dán SĐT — CHỈ để báo sớm cho CS biết đây là khách đã có, và nạp
  // sẵn dữ liệu cũ lên form cho dễ nhìn. Đây KHÔNG phải cơ chế bảo vệ dữ liệu: việc chống ghi
  // đè được đảm bảo chắc chắn ở bước lưu (saveCareAddOnly_ đọc lại bản mới nhất rồi hợp nhất),
  // nên kể cả khi CS bấm Lưu trước lúc tra cứu này trả về thì dữ liệu cũ vẫn an toàn.
  function probeExistingCustomer_(phone) {
    safeSendMessage_({ type: 'LOOKUP_CUSTOMER', payload: { phone } }, (resp) => {
      if (!resp?.ok || _currentPhone !== phone) return; // CS đã đổi sang số khác -> bỏ qua
      const care = resp.data.care || null;
      const orders = resp.data.orders || [];
      if (!care && !orders.length) return; // đúng là khách mới thật -> không cần làm gì thêm
      _currentOrders = orders;
      applyPolledCare_(phone, care || {});
      const tagEl = panelEl.querySelector('#pk-ai-new-tag');
      if (tagEl) tagEl.style.display = 'none';
      setStatus(`ℹ️ Số ${phone} đã có sẵn trong hệ thống — bạn vẫn điền và lưu bình thường, phần bạn nhập sẽ được THÊM vào hồ sơ này chứ không ghi đè dữ liệu cũ.`);
    });
  }

  // Khối "CSKH-Duyên" (nguồn dữ liệu thứ 3: khách VIP/SPV) trong thẻ khách — hiện các trường CÓ giá trị.
  // GAS không trả CCCD/MST cá nhân. Giữ khớp với khối cùng tên ở CRM (index.html: _renderCskhBlock_) và Zalo AI.
  function _pkCskhHtml_(rows) {
    if (!rows || !rows.length) return '';
    const L = [['staff', 'NV phụ trách'], ['codeOrig', 'Mã KH'], ['codeOther', 'Mã KH khác'], ['internal', 'Nội bộ'], ['birthday', 'Sinh nhật'], ['gender', 'Giới tính'],
      ['address', 'Địa chỉ'], ['email', 'Email'], ['company', 'Công ty'], ['taxCompany', 'MST công ty'], ['debt', 'Công nợ'], ['source', 'Nguồn'], ['note', 'Ghi chú']];
    return `<div style="margin:6px 0;padding:6px 8px;background:#f5f3ff;border:1px solid #ddd6fe;border-radius:6px;font-size:11.5px">` +
      `<div style="font-weight:700;color:#5b21b6;margin-bottom:2px">🗂 CSKH-Duyên${rows.length > 1 ? ` (${rows.length} dòng trùng SĐT)` : ''}</div>` +
      rows.map((r) => (r.name ? `<div style="font-weight:600">${escapeHtml(r.name)}${r.tier ? ` <span style="background:#7c3aed;color:#fff;border-radius:8px;padding:0 6px;font-size:10px">${escapeHtml(r.tier)}</span>` : ''}</div>` : (r.tier ? `<div><span style="background:#7c3aed;color:#fff;border-radius:8px;padding:0 6px;font-size:10px">${escapeHtml(r.tier)}</span></div>` : '')) +
        L.filter((x) => r[x[0]]).map((x) => `<div><span style="color:#6b7280">${x[1]}:</span> ${escapeHtml(r[x[0]])}</div>`).join('')).join('<hr style="border:none;border-top:1px dashed #ddd6fe;margin:4px 0">') +
      `</div>`;
  }

  // Khối "Người lên đơn / Sale tham gia bán" trong thẻ khách: gom từ đơn DT TỔNG (cột "Người tạo" = người lên đơn, cột "Sale bán" =
  // sale tham gia bán) và từ "dữ liệu đơn" (cột "Thẻ" = sale tham gia đơn, GAS lookup trả trong data.don). Tên đếm theo số đơn có mặt.
  function _pkSplitNames_(s) { return String(s || '').split(/[,;\n]/).map((x) => x.trim()).filter(Boolean); }
  function _pkOrdTime_(v) {
    if (!v) return 0;
    const m = String(v).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (m) return new Date(+m[3], +m[2] - 1, +m[1]).getTime();
    const t = Date.parse(v);
    return isNaN(t) ? 0 : t;
  }
  function _pkOrdDay_(v) {
    const t = _pkOrdTime_(v);
    if (!t) return '';
    const d = new Date(t);
    return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
  }
  function _pkTopNames_(rows, pick) {
    const cnt = new Map();
    rows.forEach((r) => {
      const seen = new Set();
      pick(r).forEach((n) => {
        const k = n.toLowerCase();
        if (seen.has(k)) return;
        seen.add(k);
        const e = cnt.get(k) || { name: n, n: 0 };
        e.n++;
        cnt.set(k, e);
      });
    });
    return [...cnt.values()].sort((a, b) => b.n - a.n)
      .map((e) => `<b>${escapeHtml(e.name)}</b>${e.n > 1 ? ` <span style="color:#6b7280">×${e.n}</span>` : ''}`).join(', ');
  }
  // Khối "Đơn gần nhất": ngày/giá trị, NGUỒN (tính theo POS), SALE BÁN (cột "Sale bán" của đơn DT TỔNG gần nhất)
  // và SALE ĐƯỢC CHIA (sale tham gia/chia đơn theo POS — cột "Thẻ" của đơn POS gần nhất). Kèm nút "Lịch sử đơn".
  function _pkLatestOrderHtml_(orders, don) {
    const latest = (arr, pick) => (arr || []).reduce((best, o) => (!best || _pkOrdTime_(pick(o)) > _pkOrdTime_(pick(best)) ? o : best), null);
    const dt = latest(orders, (o) => o.date || o.orderDate);
    const pos = latest(don, (o) => o.date);
    if (!dt && !pos) return '';
    const dtSales = dt ? _pkSplitNames_(dt.cs) : [];
    const posSales = pos && Array.isArray(pos.sales) ? pos.sales.filter(Boolean) : [];
    const src = (pos && pos.source) || (dt && dt.source) || '';       // nguồn ưu tiên POS, không có mới lấy kênh bán DT TỔNG
    const date = _pkOrdDay_((pos && pos.date) || (dt && (dt.date || dt.orderDate)));
    const rev = pos ? (parseFloat(pos.value) || 0) : (dt ? (parseFloat(dt.revenue) || 0) : 0);
    const row = (label, val) => `<div><span style="color:#6b7280">${label}:</span> ${val ? escapeHtml(val) : '<span style="color:#9ca3af">—</span>'}</div>`;
    return `<div class="pk-latest-order">` +
      `<div class="pk-latest-order-head"><b>🧾 Đơn gần nhất${date ? ` · ${date}` : ''}${rev ? ` · ${Math.round(rev / 1000).toLocaleString('vi-VN')}K` : ''}</b>` +
      `<button type="button" class="pk-hist-btn" id="pk-hist-btn">📜 Lịch sử đơn</button></div>` +
      row(pos && pos.source ? 'Nguồn (POS)' : 'Nguồn (chưa có đơn Pos)', src) + row('Sale bán', dtSales.join(', ')) + row('Sale được chia', posSales.join(', ')) +
      `<div id="pk-hist-box" class="pk-hist-box" style="display:none"></div></div>`;
  }
  function _pkFmtMoney_(n) { return (Math.round(Number(n) || 0)).toLocaleString('vi-VN') + 'đ'; }
  function _pkIsoToVn_(iso) { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ''); return m ? `${m[3]}/${m[2]}/${m[1]}` : (iso || '—'); }
  // Mã vận đơn (Duyên 2026-12-19): đơn Pos đã có mã vận đơn thì sale phải lấy/copy được; đơn Base lấy qua đơn Pos tương ứng (GAS nối theo mã bộ đếm / tiền+ngày).
  function _pkShipHtml_(carrier, tracking) {
    const t = String(tracking || '').trim();
    if (!t) return '';
    const c = String(carrier || '').trim();
    return `<span class="pk-copy" data-copy="${escapeHtml(t)}" title="Bấm để copy mã vận đơn">🚚 ${c ? escapeHtml(c) + ': ' : ''}${escapeHtml(t)} 📋</span>`;
  }
  function _pkBasePosHtml_(o) {
    const p = o && o.pos;
    if (!p) return `<span class="pk-ship-none">chưa thấy đơn Pos tương ứng</span>`;
    return `<span title="Đơn Pos tương ứng${p.by === 'tien' ? ' (đoán theo tiền + ngày — kiểm tra lại)' : ' (khớp mã bộ đếm)'}">🧾 Pos ${escapeHtml(p.posId || '')}${p.by === 'tien' ? ' ~' : ''}</span>` +
      (p.tracking ? _pkShipHtml_(p.carrier, p.tracking) : `<span class="pk-ship-none">chưa có mã vận đơn</span>`);
  }
  // Lịch sử đơn giống CRM: khách có đơn Pos → lấy theo Pos (chuẩn); chưa có → lấy đơn Base/DT TỔNG
  function _pkHistHtml_(posRows, baseOrders) {
    const useBase = !(posRows && posRows.length);
    const rows = useBase
      ? (baseOrders || []).slice().sort((a, b) => _pkOrdTime_(b.date || b.orderDate) - _pkOrdTime_(a.date || a.orderDate)).map((o) => ({ date: _pkOrdDay_(o.date || o.orderDate) ? String(o.date || o.orderDate) : '', revenue: o.revenue, product: o.productDetail || o.product, source: o.source, sale: o.cs, status: o.status, note: o.note, base: true }))
      : posRows;
    if (!rows.length) return `<div class="pk-hist-empty">Khách chưa có đơn nào.</div>`;
    const total = rows.reduce((s, o) => s + (Number(o.revenue) || 0), 0);
    return `<div class="pk-hist-title">Lịch sử đặt hàng${useBase ? '' : ' · Pos'} (${rows.length} đơn — ${_pkFmtMoney_(total)})</div>` +
      (useBase ? `<div class="pk-hist-note">Khách chưa có đơn trên Pos nên hiển thị đơn Base.</div>` : '') +
      rows.slice(0, 60).map((o) => `<div class="pk-hist-item${useBase ? '' : ' pos'}">` +
        `<div class="pk-hist-top"><span>${escapeHtml(o.base ? (o.date || '—') : _pkIsoToVn_(o.date))}</span><b>${_pkFmtMoney_(o.revenue)}</b></div>` +
        (o.product ? `<div class="pk-hist-prod">${escapeHtml(String(o.product))}</div>` : '') +
        `<div class="pk-hist-tags">` +
          (o.source ? `<span>${escapeHtml(o.source)}</span>` : '') +
          (o.sale ? `<span>👤 ${escapeHtml(o.sale)}</span>` : '') +
          (o.status ? `<span>${escapeHtml(o.status)}</span>` : '') +
          (o.posId && !o.base ? `<span title="Mã đơn Pos">🧾 ${escapeHtml(o.posId)}</span>` : '') +
          (o.base ? '' : _pkShipHtml_(o.carrier, o.tracking)) +
          (o.note ? `<span>📝 ${escapeHtml(String(o.note).substring(0, 35))}</span>` : '') +
        `</div></div>`).join('') +
      (rows.length > 60 ? `<div class="pk-hist-note">… còn ${rows.length - 60} đơn cũ hơn</div>` : '');
  }
  // Đơn Base GẦN ĐÂY hiện cạnh đơn Pos (Duyên 2026-12-19: sale theo dõi được cả đơn Base và Pos). Cùng kiểu thẻ với đơn Pos; không cộng vào tổng Pos.
  function _pkBaseRecentHtml_(rows) {
    if (!Array.isArray(rows) || !rows.length) return '';
    return `<div class="pk-hist-title" style="margin-top:8px">Đơn Base · theo dõi (${rows.length} đơn gần đây)</div>` +
      `<div class="pk-hist-note">Đơn tạo trên Base 30 ngày qua; đơn đã lên Pos có thể nằm cả ở khối Pos; tiền ở đây không cộng vào tổng Pos.</div>` +
      rows.slice(0, 30).map((o) => `<div class="pk-hist-item base">` +
        `<div class="pk-hist-top"><span>${escapeHtml(_pkIsoToVn_(o.date))}</span><b>${Number(o.revenue) > 0 ? _pkFmtMoney_(o.revenue) : '—'}</b></div>` +
        (o.product ? `<div class="pk-hist-prod">${escapeHtml(String(o.product))}</div>` : '') +
        `<div class="pk-hist-tags"><span class="pk-hist-base-tag">Base</span>` +
          (o.stage ? `<span>📍 ${escapeHtml(o.stage)}</span>` : '') +
          (o.status ? `<span>${escapeHtml(o.status)}</span>` : '') +
          (o.phanLoai ? `<span>${escapeHtml(o.phanLoai)}</span>` : '') +
          (o.source ? `<span>${escapeHtml(o.source)}</span>` : '') +
          (o.sale ? `<span>👤 ${escapeHtml(o.sale)}</span>` : '') +
          _pkBasePosHtml_(o) +
        `</div></div>`).join('');
  }
  function _pkBindHistBtn_(box, phone, baseOrders) {
    const btn = box.querySelector('#pk-hist-btn'), out = box.querySelector('#pk-hist-box');
    if (!btn || !out) return;
    let loaded = false;
    out.addEventListener('click', (ev) => {   // bấm vào mã vận đơn → copy
      const el = ev.target && ev.target.closest ? ev.target.closest('.pk-copy') : null;
      if (!el) return;
      const code = el.getAttribute ? el.getAttribute('data-copy') : (el.dataset && el.dataset.copy);
      if (!code) return;
      const old = el.textContent, flash = (m) => { el.textContent = m; setTimeout(() => { el.textContent = old; }, 1500); };
      try { navigator.clipboard.writeText(code).then(() => flash('✓ Đã copy ' + code)).catch(() => flash('Không copy được')); } catch (e) { flash('Không copy được'); }
    });
    btn.addEventListener('click', () => {
      if (out.style.display !== 'none') { out.style.display = 'none'; btn.textContent = '📜 Lịch sử đơn'; return; }
      out.style.display = 'block'; btn.textContent = '🔼 Ẩn lịch sử đơn';
      if (loaded) return;
      out.innerHTML = '<div class="pk-hist-empty">⏳ Đang tải lịch sử đơn…</div>';
      safeSendMessage_({ type: 'POS_ORDERS', payload: { phone } }, (resp) => {
        if (!resp?.ok) {
          // Không tải được Pos → vẫn cho xem đơn Base đã có sẵn, kèm báo lỗi để CS biết
          out.innerHTML = `<div class="pk-hist-note" style="color:#b91c1c">${escapeHtml(resp?.error || PK_API_ERR)}</div>` + _pkHistHtml_([], baseOrders);
          return;
        }
        loaded = true;
        const posRows = resp.data?.orders || [];
        out.innerHTML = _pkHistHtml_(posRows, baseOrders) + (posRows.length ? _pkBaseRecentHtml_(resp.data?.baseOrders) : '');   // khách chưa có đơn Pos: danh sách trên đã là đơn Base
      });
    });
  }
  function _pkOrderPeopleHtml_(orders, don) {
    const rows = [];
    (orders || []).forEach((o) => {
      const creator = String(o.creator || '').trim();
      const sales = _pkSplitNames_(o.cs);
      if (!creator && !sales.length) return;
      // Doanh thu CHỈ tính khi đơn có trên POS ("dữ liệu đơn") — đơn Base (📦) ở đây dùng để lấy
      // "Người lên đơn"/Sale tham gia, KHÔNG dùng o.revenue của Base làm doanh thu hiển thị (theo
      // đúng quy tắc Doanh thu/Tổng đơn/Phân hạng KH chỉ tính theo POS, xem gas_v13.js 06/10/2026).
      rows.push({ t: _pkOrdTime_(o.date || o.orderDate), date: o.date || o.orderDate, src: '📦', creator, sales, rev: 0 });
    });
    (don || []).forEach((o) => {
      const sales = Array.isArray(o.sales) ? o.sales.filter(Boolean) : [];
      if (!sales.length) return;
      rows.push({ t: _pkOrdTime_(o.date), date: o.date, src: '🧾', creator: '', sales, rev: parseFloat(o.value) || 0 });
    });
    if (!rows.length) return '';
    rows.sort((a, b) => b.t - a.t);
    const creators = _pkTopNames_(rows, (r) => (r.creator ? [r.creator] : []));
    const sales = _pkTopNames_(rows, (r) => r.sales);
    const recent = rows.slice(0, 5).map((r) => {
      const day = _pkOrdDay_(r.date);
      const parts = [];
      if (r.creator) parts.push(`Lên: ${escapeHtml(r.creator)}`);
      if (r.sales.length) parts.push(`Bán: ${escapeHtml(r.sales.join(', '))}`);
      if (r.rev) parts.push(`${Math.round(r.rev / 1000).toLocaleString('vi-VN')}K`);
      return `<div style="color:#374151">${r.src} ${day ? day + ' · ' : ''}${parts.join(' · ')}</div>`;
    }).join('');
    return `<div style="margin:6px 0;padding:6px 8px;background:#ecfeff;border:1px solid #a5f3fc;border-radius:6px;font-size:11.5px">` +
      `<div style="font-weight:700;color:#0e7490;margin-bottom:2px">👥 Người lên đơn &amp; sale bán</div>` +
      (creators ? `<div><span style="color:#6b7280">Người lên đơn:</span> ${creators}</div>` : '') +
      (sales ? `<div><span style="color:#6b7280">Sale tham gia bán:</span> ${sales}</div>` : '') +
      `<div style="margin-top:3px;font-size:11px">${recent}</div>` +
      `<div style="margin-top:2px;font-size:10px;color:#9ca3af">📦 đơn DT TỔNG (chưa tính doanh thu) · 🧾 dữ liệu đơn (doanh thu)</div>` +
      `</div>`;
  }

  function renderCustomerCard(phone, data, opts) {
    const box = panelEl.querySelector("#pk-ai-customer");
    const { care, orders } = data;
    const cskhRows = data.cskh || [];
    loadCartForCurrentPhone_(); // don hang dang tinh gan theo tung SDT — doi khach thi doi don

    const orderPanelName = extractOrderPanelName_();
    _currentOrderPanelName = orderPanelName;
    const name = orderPanelName || (orders && orders[0] && orders[0].name) || (care && care.name) || (cskhRows[0] && cskhRows[0].name) || phone;
    const totalRevenue = (orders || []).reduce((s, o) => s + (parseFloat(o.revenue) || 0), 0);
    const products = [...new Set((orders || []).map((o) => o.product).filter(Boolean))].slice(0, 4).join(", ");
    const isNew = !care && (!orders || !orders.length) && !cskhRows.length; // có ở CSKH-Duyên thì không phải khách lạ
    _pkZaloPhones = Array.isArray(care?.zaloPhones) ? care.zaloPhones.slice() : [];

    const optHtml = (opts, val) => opts.map((o) =>
      `<option value="${escapeHtml(o)}"${o === (val || '') ? ' selected' : ''}>${o ? escapeHtml(o) : '— Chọn —'}</option>`
    ).join('');

    const chips = [];
    if (orders?.length) chips.push(`📦 ${orders.length} đơn`);
    if (totalRevenue) chips.push(`💰 ${Math.round(totalRevenue / 1000)}K`);
    if (care?.schedHen) chips.push(`📅 Hẹn ${fmtDate_(care.schedHen)}`);

    const blankNew = !!(opts && opts.blankNew);

    box.innerHTML = `
      <div class="pk-ai-cust-card">
        ${blankNew
          ? `<div class="pk-ai-cust-name">＋ Thêm khách mới</div>
             <label class="pk-label-top">SĐT khách <span style="color:#dc2626">*</span></label>
             <input type="text" id="pk-newphone-input" class="pk-full-input" placeholder="Dán SĐT khách vào đây..." value="${escapeHtml(phone || '')}" />`
          : `<div class="pk-ai-cust-name">${escapeHtml(name)} <span class="pk-ai-cust-phone">${phone}</span></div>`}
        <div class="pk-ai-new-tag" id="pk-ai-new-tag" style="${isNew ? '' : 'display:none'}">⚠️ Chưa có trong hệ thống CRM — lưu sẽ tạo mới</div>
        ${chips.length ? `<div class="pk-ai-cust-chips">${chips.map((c) => `<span class="pk-ai-chip">${c}</span>`).join('')}${customFieldChips_(care)}</div>` : (customFieldChips_(care) ? `<div class="pk-ai-cust-chips">${customFieldChips_(care)}</div>` : '')}
        ${products ? `<div class="pk-ai-cust-products">🏷 ${escapeHtml(products)}</div>` : ''}
        ${blankNew ? '' : _pkLatestOrderHtml_(orders, data.don)}
        ${blankNew ? '' : _pkOrderPeopleHtml_(orders, data.don)}
        ${blankNew ? '' : _pkCskhHtml_(cskhRows)}

        ${blankNew ? '' : '<div id="pk-nba-box" class="pk-nba-box"><div id="pk-nba-main"></div><div id="pk-nba-msg"></div></div>'}

        <label class="pk-label-top">Tên khách</label>
        <!-- QUY TẮC (README #9): form này phải khớp form nhập thông tin KH trên CRM (index.html, khối cs-*). CRM đổi gì thì sửa ở đây theo. -->
        <input type="text" id="pk-name-input" class="pk-full-input" placeholder="Tên khách hàng" value="${escapeHtml(name === phone ? '' : name)}" />

        <div class="pk-form-row">
          <div class="pk-form-col">
            <label>Trạng thái CS</label>
            <select id="pk-status-sel">${careStatusOptionsHtml_(care?.status || '')}</select>
          </div>
          <div class="pk-form-col">
            <label>Trạng thái Zalo</label>
            <select id="pk-zalo-sel">${optHtml(ZALO_STATUSES, care?.zalo)}</select>
            <label class="pk-zalo-reply-lbl" title="Tích khi khách đã nhắn lại / tương tác trên Zalo (cùng cờ với ô Phản hồi Zalo bên CRM — báo cáo chia data dùng để tính tỷ lệ phản hồi).">
              <input type="checkbox" id="pk-zalo-reply" ${(care?.custom && care.custom.zaloReply) ? 'checked' : ''} /> 💬 Phản hồi Zalo
            </label>
          </div>
        </div>
        ${_pkRenderZaloPhoneField_(phone)}
        <div class="pk-form-row">
          <div class="pk-form-col">
            <label>${KHSTATUS_LABEL}</label>
            <select id="pk-khstatus-sel">${optHtml(ACTIVE_KHSTATUS_OPTS, care?.khStatus)}</select>
          </div>
          <div class="pk-form-col">
            <label>Sinh nhật / năm sinh → Mệnh</label>
            <div style="display:flex;gap:4px;align-items:center">
              <input type="date" id="pk-birthday" value="${bdayYearOnly_(care?.birthday) ? '' : (care?.birthday ? toInputDate_(care.birthday) : '')}" style="flex:1" />
              <input type="text" id="pk-birthyear" inputmode="numeric" maxlength="4" placeholder="Năm sinh" title="Chưa có ngày sinh đầy đủ thì chỉ nhập năm sinh" value="${bdayYearOnly_(care?.birthday) || (care?.birthday && toInputDate_(care.birthday) ? toInputDate_(care.birthday).slice(0, 4) : '')}" ${(care?.birthday && !bdayYearOnly_(care.birthday)) ? 'readonly' : ''} style="width:84px" />
            </div>
            <div id="pk-menh-box" style="font-size:11px;line-height:1.5;margin-top:4px"></div>
            <div id="pk-chiso-box" style="font-size:11px;line-height:1.5;margin-top:4px"></div>
          </div>
        </div>

        <label class="pk-label-top">🏷 Nhãn phân loại (tự đặt)</label>
        <input type="text" id="pk-tag" class="pk-full-input" placeholder="VD: VIP, Khách sỉ, Combo A..." title="Nhãn tự do để lọc khi tạo chiến dịch — cùng nhãn với CRM, không liên quan tag của Zalo" value="${escapeHtml(care?.tag || '')}" />

        <div class="pk-form-row">
          <div class="pk-form-col">
            <label>Ngày hẹn</label>
            <input type="date" id="pk-hen-date" value="${care?.schedHen ? toInputDate_(care.schedHen) : ''}" />
          </div>
          <div class="pk-form-col">
            <button id="pk-hen-done" class="pk-btn-outline" title="Xong lịch hẹn — xoá ngày hẹn">✓ Xong hẹn</button>
          </div>
        </div>
        <input type="text" id="pk-hen-note" class="pk-full-input" placeholder="Ghi chú lịch hẹn" value="${escapeHtml(care?.schedHenNote || '')}" />

        <div class="pk-remind-box">
          <div class="pk-remind-title">📅 Lịch nhắc hẹn nhanh <span>CS tự đặt loại &amp; ngày</span></div>
          <div class="pk-form-row">
            <div class="pk-form-col"><select id="pk-remind-type">${PK_SCHED_TYPES.map((t) => `<option value="${t.key}">${t.label}</option>`).join('')}<option value="__custom__">✏️ Tự nhập...</option></select></div>
            <div class="pk-form-col"><input type="text" id="pk-remind-label" placeholder="Loại nhắc hẹn (vd: Tư vấn, Chốt đơn...)" /></div>
          </div>
          <div class="pk-form-row">
            <div class="pk-form-col"><input type="date" id="pk-remind-date" value="${toInputDate_(new Date())}" /></div>
            <div class="pk-form-col"><label class="pk-remind-auto"><input type="checkbox" id="pk-remind-auto" /> ⚡ Tự động sau 1 tháng</label></div>
          </div>
          <input type="text" id="pk-remind-note" class="pk-full-input" placeholder="Nội dung nhắc..." />
          <button id="pk-remind-add" class="pk-btn-outline" type="button">+ Thêm lịch nhắc hẹn</button>
          <div id="pk-remind-list">${_pkRemindListHtml_(care?.schedules)}</div>
        </div>

        <div id="pk-cf-wrap"></div>

        <label class="pk-label-top">Ghi chú CS</label>
        <div id="pk-note-history"></div>
        <div class="pk-note-add-row">
          <textarea id="pk-note-new" rows="3" placeholder="Thêm ghi chú mới — gợi ý: sản phẩm quan tâm, nhu cầu chính, gu, mua cho ai, điểm đáng nhớ…"></textarea>
          <button id="pk-note-add-btn" class="pk-btn-outline">+</button>
        </div>
        <input type="hidden" id="pk-note-raw" value="${escapeHtml(care?.note || '')}" />

        <button id="pk-save-btn" class="pk-save-btn">💾 Lưu</button>
      </div>
    `;

    renderCustomFieldSelects_(box.querySelector('#pk-cf-wrap'), care?.custom || {});
    renderNoteHistory_(care?.note || '');
    // Gợi ý hành động tiếp theo: cập nhật trực tiếp khi sale đổi trạng thái/ngày hẹn/Zalo (không cần Lưu mới thấy)
    ['#pk-status-sel', '#pk-hen-date', '#pk-zalo-sel', '#pk-zalo-reply'].forEach((id) => {
      const el = box.querySelector(id);
      if (el) el.addEventListener('change', refreshNba_);
    });
    _nbaMsgReq++; refreshNba_();

    box.querySelector('#pk-note-add-btn').addEventListener('click', addNoteEntry_);
    if (!blankNew) _pkBindHistBtn_(box, phone, orders || []);
    box.querySelector('#pk-note-new').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); addNoteEntry_(); }   // Enter = thêm ghi chú, Shift+Enter = xuống dòng (ô nay là textarea)
    });
    box.querySelector('#pk-hen-done').addEventListener('click', () => doneAppointment_(currentFormPhone_() || phone));
    box.querySelector('#pk-remind-add').addEventListener('click', () => addQuickRemind_(currentFormPhone_() || phone));
    box.querySelector('#pk-remind-auto').addEventListener('change', (e) => {
      const d = box.querySelector('#pk-remind-date');
      if (e.target.checked) {
        // +1 tháng nhưng KHÔNG tràn tháng (31/10 → 30/11, không phải 01/12): chốt ngày cuối tháng sau nếu thiếu ngày.
        const n = new Date(), day = n.getDate();
        const t = new Date(n.getFullYear(), n.getMonth() + 1, 1);
        t.setDate(Math.min(day, new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate()));
        d.value = toInputDate_(t);
      }
      else d.value = toInputDate_(new Date());
    });
    box.querySelector('#pk-save-btn').addEventListener('click', () => saveCare_(currentFormPhone_() || phone));

    // SDT Zalo: nut them (chi ton tai khi _zaloPhoneSaleCanAdd=true) + go bo tung chip (uy
    // thac su kien tren khung chip vi cac nut ✕ duoc ve lai moi lan them/xoa)
    const zpAddBtn = box.querySelector('#pk-zalophone-add');
    if (zpAddBtn) zpAddBtn.addEventListener('click', () => addZaloPhoneChip_(currentFormPhone_() || phone));
    const zpInput = box.querySelector('#pk-zalophone-input');
    if (zpInput) zpInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); addZaloPhoneChip_(currentFormPhone_() || phone); }
    });
    const zpChips = box.querySelector('#pk-zalophone-chips');
    if (zpChips) zpChips.addEventListener('click', (e) => {
      const btn = e.target.closest('.zp-x');
      if (btn) removeZaloPhoneChip_(Number(btn.dataset.idx), currentFormPhone_() || phone);
    });

    // Form thêm mới: khi CS dán xong SĐT hợp lệ thì tự tra ngầm 1 lần để cảnh báo nếu số đã tồn tại
    const newPhoneEl = box.querySelector('#pk-newphone-input');
    if (newPhoneEl) {
      let probed = '';
      const onPhoneReady = () => {
        const p = normPhone(newPhoneEl.value);
        if (!/^0[3-9]\d{8}$/.test(p) || p === probed) return;
        probed = p;
        _currentPhone = p;
        probeExistingCustomer_(p);
      };
      newPhoneEl.addEventListener('blur', onPhoneReady);
      newPhoneEl.addEventListener('input', onPhoneReady);
    }
    {
      const bdayEl = box.querySelector('#pk-birthday'), yearEl = box.querySelector('#pk-birthyear');
      bdayEl.addEventListener('input', () => updateMenhBadge_());
      bdayEl.addEventListener('change', () => updateMenhBadge_()); // input type=date: chon qua lich thuong chi ban 'change', khong ban 'input' o 1 so trinh duyet
      if (yearEl) yearEl.addEventListener('input', () => { const y = yearEl.value.replace(/\D/g, '').slice(0, 4); if (yearEl.value !== y) yearEl.value = y; updateMenhBadge_(); });
      updateMenhBadge_();
    }
  }

  // SĐT đang áp dụng cho form: ưu tiên ô SĐT trong form thêm mới (nếu đang mở), sau đó tới
  // SĐT của khách vừa tra cứu.
  // ═══ GỢI Ý HÀNH ĐỘNG TIẾP THEO + ĐỀ XUẤT NGÀY HẸN (2026-10) ═══
  // Luật cố định (không gọi AI để quyết định "làm gì" → nhanh, không tốn quota, dễ giải thích cho CS); AI chỉ dùng để SOẠN TIN
  // (qua FETCH_OPENER có sẵn, truyền angleInstr riêng cho từng tình huống). Mọi ngưỡng ngày nằm ở bảng _NBA_RULES_ ngay dưới —
  // muốn đổi nhịp chăm sóc chỉ sửa số 'days'. Chỉ ĐỀ XUẤT: không tự lưu gì, sale bấm chip mới điền ngày hẹn rồi tự bấm Lưu.
  const PK_NBA_REBUY_DAYS = 30; // đơn gần nhất cách >= ngần này ngày và khách "đang sd" → gợi ý mua lại (ước lượng chung, chỉnh theo thực tế bán hàng)
  const _NBA_RULES_ = [
    { re: /khong nghe may|knm|may ban|cup ngang|thue bao|khong lien lac/, act: 'Gọi lại — lần trước chưa liên lạc được', days: 1,
      angle: 'Lần trước chưa liên lạc được với khách (không nghe máy/máy bận). Viết 1 tin nhắn ngắn, lịch sự cho khách biết mình đã gọi và hỏi khung giờ khách tiện nghe máy, KHÔNG chào bán ngay.' },
    { re: /hen goi lai/, act: 'Gọi lại đúng hẹn khách đã dặn', days: 3,
      angle: 'Khách đã dặn gọi lại sau. Nhắc nhẹ nội dung trao đổi lần trước và hỏi khách giờ có tiện nói chuyện không.' },
    { re: /phan van|tiem nang|dang theo doi/, act: 'Tháo gỡ băn khoăn và gợi mở chốt đơn', days: 2,
      angle: 'Khách đang phân vân. Giải đáp 1 băn khoăn thường gặp (hiệu quả, cách dùng hoặc giá) và gợi mở bước tiếp theo, không gây áp lực.' },
    { re: /chua su dung|chua dung/, act: 'Hỏi khách đã dùng sản phẩm chưa', days: 3,
      angle: 'Khách đã mua nhưng chưa dùng. Hỏi thăm nhẹ nhàng và nhắc cách dùng đúng để khách thấy hiệu quả.' },
    { re: /dang su dung|dang sd/, act: 'Hỏi thăm trải nghiệm sau khi dùng', days: 7, rebuy: true,
      angle: 'Hỏi thăm cảm nhận/trải nghiệm của khách khi đang dùng sản phẩm, thể hiện quan tâm chân thành.' },
    { re: /tam ngung|tam dung/, act: 'Hỏi lý do tạm ngưng, gợi ý dùng lại', days: 7,
      angle: 'Khách đang tạm ngưng dùng. Hỏi thăm lý do một cách tế nhị và gợi ý khách có thể dùng lại khi thuận tiện.' },
    { re: /khieu nai/, act: 'Xử lý khiếu nại trước — không chào bán', days: 1,
      angle: 'Khách đang có khiếu nại. Xin lỗi chân thành về sự bất tiện, xác nhận đã ghi nhận và cam kết phản hồi sớm. TUYỆT ĐỐI không chào bán.' },
    { re: /tu choi|kcnc|khong hieu qua|dat ho|sai so/, act: 'Không cần chăm sóc chủ động', days: null, skip: true, angle: '' },
    { re: /\bbau\b/, act: 'Khách đang bầu — xem ghi chú, tư vấn thận trọng', days: 14,
      angle: 'Khách đang mang thai. Hỏi thăm sức khoẻ nhẹ nhàng, không chào bán sản phẩm khi chưa chắc phù hợp.' },
    { re: /chot/, act: 'Chăm sóc sau bán — hỏi đã nhận hàng chưa', days: 5,
      angle: 'Khách vừa chốt đơn. Hỏi đã nhận hàng chưa, cách dùng có rõ không, và cảm ơn khách đã tin tưởng.' },
    { re: /chua lien he|cho goi tu van|^$/, act: 'Liên hệ lần đầu', days: 1,
      angle: 'Đây là lần liên hệ đầu tiên. Chào hỏi thân thiện, giới thiệu ngắn gọn bản thân và hỏi nhu cầu của khách.' }
  ];
  function _nbaFold_(x) { return _stripVNlocal_(String(x || '').normalize('NFC')).replace(/\s+/g, ' ').trim(); }
  function _nbaDayDiff_(a, b) { const x = new Date(a), y = new Date(b); x.setHours(0, 0, 0, 0); y.setHours(0, 0, 0, 0); return Math.round((x - y) / 86400000); }
  function _nbaAddDays_(base, n) { const d = new Date(base); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + n); return d; }
  // ctx: { status, schedHen, zaloStatus, zaloReply, lastOrderDate, orders } → { act, urgent, reasons[], days, apptDate, angle, skip, hasFutureAppt }
  function _pkComputeNba_(ctx, today) {
    today = today || new Date();
    const st = _nbaFold_(ctx.status);
    const rule = _NBA_RULES_.find((r) => r.re.test(st)) || { act: 'Gọi và cập nhật trạng thái', days: 1, angle: 'Viết tin nhắn hỏi thăm ngắn gọn, thân thiện để mở lại cuộc trò chuyện với khách.' };
    const out = { act: rule.act, urgent: '', reasons: [], days: rule.days, angle: rule.angle, skip: !!rule.skip, apptDate: null, hasFutureAppt: false };
    const lastDays = ctx.lastOrderDate ? _nbaDayDiff_(today, ctx.lastOrderDate) : null;
    if (rule.rebuy && lastDays !== null && lastDays >= PK_NBA_REBUY_DAYS) {
      out.act = 'Gợi ý mua lại — đơn gần nhất đã ' + lastDays + ' ngày';
      out.days = 2;
      out.angle = 'Khách đang dùng sản phẩm và đơn gần nhất đã khá lâu. Hỏi cảm nhận khi dùng, rồi nhẹ nhàng gợi ý bổ sung/mua lại, nêu ưu đãi nếu có.';
    }
    if (ctx.status) out.reasons.push('Trạng thái: ' + ctx.status);
    if (lastDays !== null) out.reasons.push('Đơn gần nhất cách ' + lastDays + ' ngày' + (ctx.orders > 1 ? ' (' + ctx.orders + ' đơn)' : ''));
    else if (!ctx.orders) out.reasons.push('Chưa có đơn nào');
    if (ctx.schedHen) {
      const d = _nbaDayDiff_(today, ctx.schedHen);
      if (!isNaN(d)) {
        if (d > 0) out.urgent = 'Hẹn quá hạn ' + d + ' ngày — gọi ngay';
        else if (d === 0) out.urgent = 'Hẹn hôm nay — gọi ngay';
        else { out.hasFutureAppt = true; out.reasons.push('Đã có hẹn sau ' + (-d) + ' ngày'); }
      }
    }
    const z = _nbaFold_(ctx.zaloStatus);
    if (/chua ket ban/.test(z)) out.reasons.push('Chưa kết bạn Zalo — nên gửi lời mời kết bạn');
    else if (/da ket ban/.test(z) && !ctx.zaloReply) out.reasons.push('Đã kết bạn Zalo nhưng khách chưa phản hồi — nhắn Zalo song song với gọi');
    if (out.days !== null && !out.skip) out.apptDate = _nbaAddDays_(today, out.days);
    return out;
  }
  let _nbaCur = null, _nbaMsgReq = 0;
  function _nbaLiveCtx_() {
    const care = _currentCare || {};
    const val = (id, fallback) => { const el = panelEl.querySelector(id); return el ? el.value : (fallback || ''); };
    const zr = panelEl.querySelector('#pk-zalo-reply');
    let last = null;
    (_currentOrders || []).forEach((o) => { const t = o && o.date ? new Date(o.date).getTime() : NaN; if (!isNaN(t) && (last === null || t > last)) last = t; });
    return {
      status: val('#pk-status-sel', care.status), schedHen: val('#pk-hen-date', care.schedHen),
      zaloStatus: val('#pk-zalo-sel', care.zalo),
      zaloReply: zr ? zr.checked : !!(care.custom && care.custom.zaloReply),
      lastOrderDate: last === null ? null : new Date(last), orders: (_currentOrders || []).length
    };
  }
  function refreshNba_() {
    const main = panelEl?.querySelector('#pk-nba-main');
    if (!main) return;
    const nba = _nbaCur = _pkComputeNba_(_nbaLiveCtx_());
    let h = '<div class="pk-nba-title">💡 Gợi ý tiếp theo</div>';
    if (nba.urgent) h += `<div class="pk-nba-urgent">⏰ ${escapeHtml(nba.urgent)}</div>`;
    h += `<div class="pk-nba-act">${escapeHtml(nba.act)}</div>`;
    if (nba.reasons.length) h += `<div class="pk-nba-why">${nba.reasons.map(escapeHtml).join(' · ')}</div>`;
    h += '<div class="pk-nba-btns">';
    if (nba.apptDate && !nba.hasFutureAppt) {
      h += `<button type="button" class="pk-btn-outline" id="pk-nba-appt" data-date="${toInputDate_(nba.apptDate)}">📅 Đặt hẹn ${escapeHtml(fmtDate_(nba.apptDate))} (+${nba.days} ngày)</button>`;
    }
    if (nba.angle) h += '<button type="button" class="pk-btn-outline" id="pk-nba-msg-btn">✍️ Soạn tin gợi ý</button>';
    h += '</div>';
    main.innerHTML = h;
    const ap = main.querySelector('#pk-nba-appt');
    if (ap) ap.addEventListener('click', () => {
      const d = panelEl.querySelector('#pk-hen-date'), n = panelEl.querySelector('#pk-hen-note');
      if (d) d.value = ap.dataset.date;
      if (n && !n.value.trim()) n.value = nba.act.replace(/ —.*$/, '');
      setStatus('📅 Đã điền ngày hẹn ' + fmtDate_(ap.dataset.date) + ' — kiểm tra rồi bấm "Lưu".');
      refreshNba_();
    });
    const mb = main.querySelector('#pk-nba-msg-btn');
    if (mb) mb.addEventListener('click', genNbaMessage_);
  }
  function genNbaMessage_() {
    const box = panelEl.querySelector('#pk-nba-msg');
    if (!box || !_nbaCur || !_nbaCur.angle) return;
    const phone = _currentPhone, req = ++_nbaMsgReq;
    box.innerHTML = '<div class="pk-ai-cust-loading">AI đang soạn tin...</div>';
    safeSendMessage_({ type: 'FETCH_OPENER', payload: { custLines: buildCustLines(), tone: _activeTone, angleInstr: _nbaCur.angle, withProducts: _useProducts, stonePref: _stonePref } }, (resp) => {
      if (req !== _nbaMsgReq || phone !== _currentPhone) return; // đã đổi khách/bấm lại → bỏ kết quả cũ
      if (!resp?.ok) { box.innerHTML = `<div class="pk-ai-cust-loading">${escapeHtml(resp?.error || PK_API_ERR)}</div>`; return; }
      box.innerHTML = '<textarea id="pk-nba-ta" rows="4"></textarea><div class="pk-nba-btns"><button type="button" class="pk-btn-outline" id="pk-nba-insert">📥 Chèn vào ô trả lời</button><button type="button" class="pk-btn-outline" id="pk-nba-redo">🔄 Soạn lại</button></div>';
      box.querySelector('#pk-nba-ta').value = resp.data.suggestion || '';
      box.querySelector('#pk-nba-insert').addEventListener('click', () => insertReply(box.querySelector('#pk-nba-ta').value));
      box.querySelector('#pk-nba-redo').addEventListener('click', genNbaMessage_);
    });
  }

  function currentFormPhone_() {
    const el = panelEl?.querySelector('#pk-newphone-input');
    if (el) return normPhone(el.value);
    return _currentPhone || '';
  }

  // Hien Mệnh + màu tương sinh/tương hợp theo ô ngày sinh, hoặc chỉ năm sinh khi chưa có ngày đầy đủ.
  function updateMenhBadge_() {
    const inp = panelEl?.querySelector('#pk-birthday');
    const yEl = panelEl?.querySelector('#pk-birthyear');
    const out = panelEl?.querySelector('#pk-menh-box');
    if (!inp || !yEl || !out) return;
    if (inp.value) { yEl.value = inp.value.slice(0, 4); yEl.readOnly = true; } else yEl.readOnly = false;
    out.innerHTML = menhBoxHtml(yEl.value);
    const cs = panelEl.querySelector('#pk-chiso-box');   // 🔢 Chỉ số (thần số học): chỉ khi có đủ ngày/tháng/năm sinh
    if (cs) cs.innerHTML = (typeof chiSoBoxHtml_ === 'function') ? chiSoBoxHtml_(inp.value) : '';
  }
  // Đọc/ghi ngày sinh hiệu lực: ngày đầy đủ ("YYYY-MM-DD") hoặc chỉ năm ("YYYY") — cùng cột birthday.
  function readBirthdayValue_() {
    const d = panelEl.querySelector('#pk-birthday')?.value || '';
    if (d) return d;
    const y = String(panelEl.querySelector('#pk-birthyear')?.value || '').trim();
    return menhYearValid(y) ? y : '';
  }
  function setBirthdayFields_(v) {
    const dEl = panelEl.querySelector('#pk-birthday'), yEl = panelEl.querySelector('#pk-birthyear');
    if (!dEl) return;
    const yo = bdayYearOnly_(v);
    dEl.value = yo ? '' : (v ? toInputDate_(v) : '');
    if (yEl) yEl.value = yo;
    updateMenhBadge_();
  }

  function renderNoteHistory_(raw) {
    const hist = panelEl.querySelector('#pk-note-history');
    if (!hist) return;
    const arr = _parseNotes(raw);
    if (!arr.length) { hist.innerHTML = '<div class="pk-note-empty">Chưa có ghi chú nào</div>'; return; }
    hist.innerHTML = arr.map((n, i) => {
      const meta = [n.user, n.time].filter(Boolean).join(' · ');
      return `<div class="pk-note-entry">
        ${meta ? `<div class="pk-note-meta">${escapeHtml(meta)}${i === 0 ? ' <span class="pk-note-latest">MỚI NHẤT</span>' : ''}</div>` : ''}
        <div class="pk-note-text">${escapeHtml(n.text)}</div>
        <button class="pk-note-del" data-idx="${i}" title="Xóa ghi chú này">✕</button>
      </div>`;
    }).join('');
    hist.querySelectorAll('.pk-note-del').forEach((b) => {
      b.addEventListener('click', () => deleteNoteEntry_(parseInt(b.dataset.idx, 10)));
    });
  }

  function addNoteEntry_() {
    const inp = panelEl.querySelector('#pk-note-new');
    const text = (inp ? inp.value : '').trim();
    if (!text) return;
    const rawEl = panelEl.querySelector('#pk-note-raw');
    const arr = _parseNotes(rawEl ? rawEl.value : '');
    const userName = settings.csName || 'CS';
    arr.unshift({ text, user: userName, time: _fmtNoteTime(new Date()) });
    const newRaw = _notesToStr(arr);
    if (rawEl) rawEl.value = newRaw;
    if (inp) inp.value = '';
    renderNoteHistory_(newRaw);
  }

  function deleteNoteEntry_(idx) {
    if (!confirm('Xóa ghi chú này?')) return;
    const rawEl = panelEl.querySelector('#pk-note-raw');
    const arr = _parseNotes(rawEl ? rawEl.value : '');
    arr.splice(idx, 1);
    const newRaw = _notesToStr(arr);
    if (rawEl) rawEl.value = newRaw;
    renderNoteHistory_(newRaw);
  }

  // Gom toan bo form thanh 1 'row' de gui saveSingle. QUAN TRONG: cac truong Pancake KHONG
  // co UI de sua (schedules, schedGoi*, schedSP*, schedCS*, nickZalos...) phai lay nguyen tu
  // _currentCare hien tai, khong duoc de trong — neu khong GAS se ghi de trong mat du lieu
  // (xem careRow_ trong gas_v13.js: chi 4 truong mo rong duoc tu merge, con lai thi khong).
  let _currentOrderPanelName = ''; // ten khach vua doc duoc tu khung 'San pham order' (neu co)
  function _buildRow(phone, overrides) {
    const c = _currentCare || {};
    const nameEl = panelEl?.querySelector('#pk-name-input');
    const liveName = nameEl ? nameEl.value.trim() : '';
    return Object.assign({
      phone,
      status: c.status || '', zalo: c.zalo || '', cs: settings.csName || c.cs || '',
      note: c.note || '',
      schedules: c.schedules || '',
      schedGoi: c.schedGoi || '', schedGoiNote: c.schedGoiNote || '',
      schedSP: c.schedSP || '', schedSPNote: c.schedSPNote || '',
      schedCS: c.schedCS || '', schedCSNote: c.schedCSNote || '',
      schedHen: c.schedHen || '', schedHenNote: c.schedHenNote || '',
      khStatus: c.khStatus || '', birthday: c.birthday || '',
      nickZalos: c.nickZalos || [], // khong dong vao — rieng cua Zalo AI, Pancake khong sua
      zaloPhones: _zaloPhoneFieldLocked ? (c.zaloPhones || []) : _pkZaloPhones.slice(),
      custom: c.custom || {},
      tag: c.tag, // undefined = khong gui (GAS giu nhan hien co); GAS luu nhan o custom.tag
      name: liveName || _currentOrderPanelName || c.name || ''
    }, overrides || {});
  }

  // ── LUU AN TOAN CHO LUONG "+ Them KH" (nguon Cham soc) ─────────────────────────────────
  // Nguyen tac: sale CHI DUOC THEM thong tin moi, KHONG duoc ghi de/xoa du lieu cu.
  // Truoc khi ghi, luon doc lai ban ghi MOI NHAT tren server roi hop nhat:
  //   - Ghi chu: GIU NGUYEN toan bo lich su cu, chi noi them cac ghi chu moi CS vua go len dau.
  //   - Cac truong khac (trang thai CS/Zalo/tinh trang KH/sinh nhat/lich hen/ten): neu server
  //     DA CO gia tri thi giu nguyen cua server; chi dien vao nhung o server dang de trong.
  // Nho vay du CS bam Luu truoc khi tra ngam kip tra ve, du lieu cu van an toan tuyet doi.
  function _mergeNotesKeepOld_(serverNoteRaw, localNoteRaw) {
    const serverArr = _parseNotes(serverNoteRaw);
    const localArr = _parseNotes(localNoteRaw);
    const keyOf = (n) => [n.text || '', n.user || '', n.time || ''].join('|');
    const seen = new Set(serverArr.map(keyOf));
    // Ghi chu moi = co trong local nhung chua co tren server -> dua len dau, giu het ban cu
    const added = localArr.filter((n) => n.text && !seen.has(keyOf(n)));
    return { merged: _notesToStr([...added, ...serverArr]), addedCount: added.length };
  }

  // Tra ve row da hop nhat + danh sach ten truong bi giu lai (de bao cho CS biet, minh bach)
  function _mergeRowKeepOld_(serverCare, localRow) {
    const kept = [];
    const out = Object.assign({}, localRow);
    const LABELS = {
      name: 'Tên khách', status: 'Trạng thái CS', zalo: 'Trạng thái Zalo',
      khStatus: KHSTATUS_LABEL, birthday: 'Sinh nhật',
      schedHen: 'Ngày hẹn', schedHenNote: 'Ghi chú lịch hẹn'
    };
    Object.keys(LABELS).forEach((k) => {
      const sv = serverCare[k];
      const lv = localRow[k];
      if (sv) {                       // server da co -> giu nguyen, sale khong duoc de len
        out[k] = sv;
        if (lv && String(lv) !== String(sv)) kept.push(LABELS[k]);
      } else {
        out[k] = lv || '';            // server trong -> cho phep dien moi
      }
    });
    // Cac truong lich hen/schedules khac khong co UI ben Pancake: luon lay nguyen cua server
    ['schedules','schedGoi','schedGoiNote','schedSP','schedSPNote','schedCS','schedCSNote'].forEach((k) => {
      out[k] = serverCare[k] || localRow[k] || '';
    });
    // Nick Zalo/kenh: hop nhat, khong bao gio lam mat nick cu
    // Nick Zalo/kenh: Pancake khong con sua truong nay — giu nguyen y server, phong truong
    // hop server co cap nhat moi tu Zalo AI sau khi form Pancake nay da mo.
    out.nickZalos = serverCare.nickZalos || localRow.nickZalos || [];
    // SDT Zalo: hop nhat, khong bao gio lam mat SDT cu (ca nguoi khac vua them luc minh dang mo form)
    const svZaloPhones = serverCare.zaloPhones || [];
    const lcZaloPhones = localRow.zaloPhones || [];
    out.zaloPhones = [...new Set([...svZaloPhones, ...lcZaloPhones])];
    // CS phu trach: neu khach da co CS cu thi giu, khong cuop quyen phu trach
    out.cs = serverCare.cs || localRow.cs || '';
    out.tag = serverCare.tag || localRow.tag || ''; // nhan da co tren server thi giu, sale chi duoc dien khi dang trong
    // Phản hồi Zalo: luồng chỉ-thêm không được làm mất cờ server đã tích
    if (serverCare.custom && serverCare.custom.zaloReply) out.custom = Object.assign({}, out.custom || {}, { zaloReply: true });
    const noteRes = _mergeNotesKeepOld_(serverCare.note, localRow.note);
    out.note = noteRes.merged;
    return { row: out, kept, addedNotes: noteRes.addedCount };
  }

  function saveCareAddOnly_(phone, localRow, btn) {
    // Doc lai ban MOI NHAT ngay truoc khi ghi — chan ca truong hop CS bam Luu qua nhanh
    safeSendMessage_({ type: 'LOOKUP_CUSTOMER', payload: { phone } }, (lookupResp) => {
      if (!lookupResp?.ok) {
        if (btn) { btn.disabled = false; btn.textContent = '💾 Lưu'; }
        setStatus('Chưa kiểm tra được dữ liệu cũ của số này nên tạm dừng để an toàn — bấm Lưu lại lần nữa.');
        return;
      }
      const serverCare = lookupResp.data.care || null;
      const serverOrders = lookupResp.data.orders || [];
      const isTrulyNew = !serverCare && !serverOrders.length;
      const { row, kept, addedNotes } = _mergeRowKeepOld_(serverCare || {}, localRow);
      safeSendMessage_({ type: 'SAVE_CARE', payload: Object.assign({}, row, { isNewCustomer: isTrulyNew }) }, (resp) => {
        if (btn) { btn.disabled = false; btn.textContent = '💾 Lưu'; }
        if (!resp?.ok) { setStatus('Lưu thất bại: ' + (resp?.error || PK_API_ERR)); return; }
        _currentCare = row;
        _currentPhone = phone;
        _currentOrders = serverOrders;
        _lastServerCare = Object.assign({}, row);
        _refreshCardAfterSave_(phone, row);
        renderNoteHistory_(row.note);
        const rawEl = panelEl.querySelector('#pk-note-raw');
        if (rawEl) rawEl.value = row.note;
        if (isTrulyNew) {
          setStatus('✓ Đã tạo khách mới (nguồn Chăm sóc).');
        } else {
          let msg = `✓ Đã thêm vào khách đã có sẵn${addedNotes ? ` — ${addedNotes} ghi chú mới` : ''}.`;
          if (kept.length) msg += ` Giữ nguyên dữ liệu cũ: ${kept.join(', ')} (sale không ghi đè được).`;
          setStatus(msg);
        }
      });
    });
  }

  function _refreshCardAfterSave_(phone, row) {
    const nameSpan = panelEl.querySelector('.pk-ai-cust-name');
    if (nameSpan && row.name) nameSpan.innerHTML = `${escapeHtml(row.name)} <span class="pk-ai-cust-phone">${phone}</span>`;
    const tagEl = panelEl.querySelector('#pk-ai-new-tag');
    if (tagEl) tagEl.style.display = 'none';
    const newPhoneEl = panelEl.querySelector('#pk-newphone-input');
    if (newPhoneEl) { newPhoneEl.value = phone; newPhoneEl.readOnly = true; }
    // Dong bo lai cac o tren form theo gia tri thuc te da ghi (vd truong bi giu lai cua server)
    const setVal = (id, v) => { const el = panelEl.querySelector(id); if (el) el.value = v || ''; };
    setVal('#pk-name-input', row.name);
    setVal('#pk-status-sel', row.status);
    setVal('#pk-zalo-sel', row.zalo);
    setVal('#pk-khstatus-sel', row.khStatus);
    setBirthdayFields_(row.birthday);
    setVal('#pk-hen-date', row.schedHen ? toInputDate_(row.schedHen) : '');
    setVal('#pk-hen-note', row.schedHenNote);
    setVal('#pk-tag', row.tag);
    learnChatKeyForPhone_(phone);
  }

  function saveCare_(phone) {
    const btn = panelEl.querySelector('#pk-save-btn');
    const rawEl = panelEl.querySelector('#pk-note-raw');
    const nameEl = panelEl.querySelector('#pk-name-input');
    const liveName = nameEl ? nameEl.value.trim() : '';
    // Form "＋ Thêm KH" mở được khi chưa có SĐT, nên SĐT chỉ bắt buộc ở đúng thời điểm LƯU.
    phone = normPhone(phone);
    if (!/^0[3-9]\d{8}$/.test(phone)) {
      setStatus('SĐT chưa hợp lệ — nhập/dán SĐT khách (dạng 0xxxxxxxxx) trước khi lưu.');
      const el = panelEl.querySelector('#pk-newphone-input') || panelEl.querySelector('#pk-ai-phone-input');
      if (el) el.focus();
      return;
    }
    // Form "＋ Thêm KH" (nguồn Chăm sóc do sale tự thêm): bắt buộc có tên, và đi qua đường lưu
    // CHỈ-THÊM — đọc lại bản mới nhất rồi hợp nhất, không bao giờ ghi đè dữ liệu cũ.
    const isAddForm = !!panelEl.querySelector('#pk-newphone-input');
    if (isAddForm && !liveName) { setStatus('Vui lòng nhập tên khách hàng trước khi lưu.'); return; }

    const row = _buildRow(phone, {
      name: liveName,
      status: panelEl.querySelector('#pk-status-sel').value,
      zalo: panelEl.querySelector('#pk-zalo-sel').value,
      khStatus: panelEl.querySelector('#pk-khstatus-sel').value,
      birthday: readBirthdayValue_(),
      schedHen: panelEl.querySelector('#pk-hen-date').value,
      schedHenNote: panelEl.querySelector('#pk-hen-note').value.trim(),
      tag: (panelEl.querySelector('#pk-tag')?.value || '').trim(),
      custom: collectCustomFieldValues_(_currentCare?.custom || {}),
      note: rawEl ? rawEl.value : (_currentCare?.note || '')
    });
    if (btn) { btn.disabled = true; btn.textContent = 'Đang lưu...'; }
    if (isAddForm) { saveCareAddOnly_(phone, row, btn); return; }

    // Luồng cũ (đã tra cứu khách sẵn rồi mới sửa): giữ nguyên như trước
    const isNewCustomer = !_currentCare && (!_currentOrders || !_currentOrders.length);
    safeSendMessage_({ type: 'SAVE_CARE', payload: Object.assign({}, row, { isNewCustomer }) }, (resp) => {
      if (btn) { btn.disabled = false; btn.textContent = '💾 Lưu'; }
      if (!resp?.ok) { setStatus('Lưu thất bại: ' + (resp?.error || PK_API_ERR)); return; }
      _currentCare = row;
      _currentPhone = phone;
      _lastServerCare = Object.assign({}, row);
      _pkAssignCacheUpdate_(phone, row); // dòng tương ứng trong "Data được chia" cập nhật theo
      _pkAssignAutoDone_(phone);
      refreshNba_();
      const nameSpan = panelEl.querySelector('.pk-ai-cust-name');
      if (nameSpan && row.name) nameSpan.innerHTML = `${escapeHtml(row.name)} <span class="pk-ai-cust-phone">${phone}</span>`;
      // Lưu xong thì không còn là "khách mới" nữa: ẩn cảnh báo và khoá ô SĐT lại (tránh CS vô
      // tình sửa số rồi bấm Lưu lần nữa làm tạo nhầm bản ghi thứ hai cho cùng 1 khách).
      const tagEl = panelEl.querySelector('#pk-ai-new-tag');
      if (tagEl) tagEl.style.display = 'none';
      const newPhoneEl = panelEl.querySelector('#pk-newphone-input');
      if (newPhoneEl) { newPhoneEl.value = phone; newPhoneEl.readOnly = true; }
      // Ghi nhớ liên kết đoạn chat đang mở với SĐT này -> lần sau vào lại tự nhận diện luôn
      learnChatKeyForPhone_(phone);
      setStatus('✓ Đã lưu.' + (isNewCustomer ? ' (KH mới — nguồn Chăm sóc)' : ''));
    });
  }

  // ── LỊCH NHẮC HẸN NHANH (cùng cấu trúc với addCustomRemind() bên CRM, js/04-fn-synczalophonesettingsfromgas.js) ──
  // Mỗi lịch = 1 object {id,phone,type,customLabel,date,note,done,owner,ownerUser} trong mảng JSON ở cột
  // 'schedules' của CareData. Danh sách loại lấy từ SCHED_TYPES của CRM (js/06), bỏ 'birthday' (CRM tự tạo từ ngày sinh).
  const PK_SCHED_TYPES = [
    { key: 'goi', label: 'Hẹn gọi' }, { key: 'sp', label: 'Nhắc SP' }, { key: 'cs', label: 'Chăm sóc' },
    { key: 'hen', label: 'Hẹn mua lại' }, { key: 'notify', label: 'Thông báo' }, { key: 'custom', label: 'Tùy chỉnh' }
  ];
  function _pkParseScheds_(raw) {
    if (Array.isArray(raw)) return raw;
    try { const a = JSON.parse(raw || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
  }
  function _pkRemindListHtml_(raw) {
    const pending = _pkParseScheds_(raw).filter((x) => x && !x.done && x.type !== 'birthday' && x.date)
      .sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 5);
    if (!pending.length) return '';
    return pending.map((x) => {
      const lbl = x.customLabel || (PK_SCHED_TYPES.find((t) => t.key === x.type) || {}).label || 'Nhắc hẹn';
      return `<div class="pk-remind-item">📌 ${escapeHtml(fmtDate_(x.date))} · <b>${escapeHtml(lbl)}</b>${x.note && x.note !== lbl ? ' — ' + escapeHtml(x.note) : ''}</div>`;
    }).join('');
  }
  function addQuickRemind_(phone) {
    phone = normPhone(phone);
    if (!/^0[3-9]\d{8}$/.test(phone)) { setStatus('SĐT chưa hợp lệ — nhập SĐT khách trước khi thêm lịch nhắc.'); return; }
    const sel = panelEl.querySelector('#pk-remind-type').value;
    const typeText = (panelEl.querySelector('#pk-remind-label').value || '').trim();
    const date = panelEl.querySelector('#pk-remind-date').value;
    const note = (panelEl.querySelector('#pk-remind-note').value || '').trim();
    if (!date) { setStatus('Vui lòng chọn ngày nhắc hẹn.'); return; }
    const typeKey = sel === '__custom__' ? 'custom' : sel;
    const labelFinal = typeText || (PK_SCHED_TYPES.find((t) => t.key === typeKey) || {}).label || 'Nhắc hẹn';
    const btn = panelEl.querySelector('#pk-remind-add');
    if (btn) btn.disabled = true;
    // Đọc lại bản MỚI NHẤT trên server rồi mới nối thêm: tránh ghi đè lịch CRM/Zalo AI vừa thêm trong lúc form đang mở.
    safeSendMessage_({ type: 'LOOKUP_CUSTOMER', payload: { phone } }, (lk) => {
      if (!lk?.ok) { if (btn) btn.disabled = false; setStatus('Chưa đọc được dữ liệu khách để thêm lịch — thử lại.'); return; }
      const serverCare = lk.data.care || null;
      if (!serverCare && !(lk.data.orders || []).length) {
        if (btn) btn.disabled = false;
        setStatus('Khách này chưa có trong CRM — bấm "Lưu" trước rồi mới thêm lịch nhắc.');
        return;
      }
      const arr = _pkParseScheds_(serverCare ? serverCare.schedules : '');
      arr.push({
        id: Date.now() + '_pk' + Math.random().toString(36).slice(2),
        phone, type: typeKey, customLabel: typeText || null,
        date, note: note || labelFinal, done: false,
        owner: settings.csName || '', ownerUser: ''
      });
      _currentCare = Object.assign({}, serverCare || {});
      _currentPhone = phone;
      const row = _buildRow(phone, { schedules: JSON.stringify(arr) });
      safeSendMessage_({ type: 'SAVE_CARE', payload: row }, (resp) => {
        if (btn) btn.disabled = false;
        if (!resp?.ok) { setStatus('Thêm lịch thất bại: ' + (resp?.error || PK_API_ERR)); return; }
        _currentCare = Object.assign({}, _currentCare, { schedules: row.schedules });
        _lastServerCare = Object.assign({}, _currentCare);
        const listEl = panelEl.querySelector('#pk-remind-list');
        if (listEl) listEl.innerHTML = _pkRemindListHtml_(row.schedules);
        const ni = panelEl.querySelector('#pk-remind-note'); if (ni) ni.value = '';
        const li = panelEl.querySelector('#pk-remind-label'); if (li) li.value = '';
        const ac = panelEl.querySelector('#pk-remind-auto'); if (ac) ac.checked = false;
        setStatus('✓ Đã thêm lịch "' + labelFinal + '" · ' + fmtDate_(date) + ' (đã đồng bộ lên CRM).');
      });
    });
  }

  // Danh dau xong lich hen — GUI DAY DU row (khong chi {phone,schedHen,schedHenNote}), tranh
  // ghi de trong cac truong khac (dung loi cu tung gap ben Zalo AI voi doneReminder_).
  function doneAppointment_(phone) {
    const row = _buildRow(phone, { schedHen: '', schedHenNote: '' });
    safeSendMessage_({ type: 'SAVE_CARE', payload: row }, (resp) => {
      if (!resp?.ok) { setStatus('Không xoá được lịch hẹn: ' + (resp?.error || PK_API_ERR)); return; }
      _currentCare = row;
      _lastServerCare = Object.assign({}, row);
      const henDateEl = panelEl.querySelector('#pk-hen-date');
      const henNoteEl = panelEl.querySelector('#pk-hen-note');
      if (henDateEl) henDateEl.value = '';
      if (henNoteEl) henNoteEl.value = '';
      setStatus('✓ Đã đánh dấu xong lịch hẹn.');
    });
  }

  // ── Poll gan-tuc-thoi: phat hien thay doi tu Sasum/Zalo AI (hoac sua tay tren Sheet) ──
  // So sanh truc tiep tung truong (khong chi dua vao cot 'updated' — sua tay tren Sheet
  // khong cap nhat cot do) — cung cach da sua ben Zalo AI.
  function startCarePoll_() {
    if (_carePollTimer) return;
    _carePollTimer = setInterval(pollCareTick_, CARE_POLL_MS);
  }

  function pollCareTick_() {
    if (!_currentPhone) return;
    if (typeof document.visibilityState === 'string' && document.visibilityState !== 'visible') return;
    const phone = _currentPhone;
    safeSendMessage_({ type: 'LOOKUP_CUSTOMER', payload: { phone } }, (resp) => {
      if (!resp?.ok || _currentPhone !== phone) return;
      const newCare = resp.data.care || {};
      const CMP = ['status','zalo','cs','note','schedHen','schedHenNote','khStatus','birthday','name','tag'];
      const base = _lastServerCare || {};
      const changedFields = CMP.filter((k) => (base[k] || '') !== (newCare[k] || ''));
      if (!changedFields.length) return;
      applyPolledCare_(phone, newCare);
    });
  }

  // Chi tu dong cap nhat field nao CS CHUA sua tren form (gia tri hien tai == baseline cu)
  function applyPolledCare_(phone, newCare) {
    const box = panelEl.querySelector('#pk-ai-customer');
    if (!box.querySelector('#pk-save-btn')) return; // form chua duoc render (vd khach moi)
    const baseline = _lastServerCare || {};
    const syncSel = (id, key) => {
      const el = panelEl.querySelector(id); if (!el) return;
      if ((el.value || '') === (baseline[key] || '')) el.value = newCare[key] || '';
    };
    syncSel('#pk-status-sel', 'status');
    syncSel('#pk-zalo-sel', 'zalo');
    syncSel('#pk-khstatus-sel', 'khStatus');
    // Ngày sinh/năm sinh: so baseline theo giá trị hiệu lực, chỉ ghi đè nếu CS chưa sửa
    if (readBirthdayValue_() === String(baseline.birthday || '').trim()) setBirthdayFields_(newCare.birthday || '');
    syncSel('#pk-hen-note', 'schedHenNote');
    syncSel('#pk-name-input', 'name');
    syncSel('#pk-tag', 'tag');
    const zrEl = panelEl.querySelector('#pk-zalo-reply');
    if (zrEl && zrEl.checked === !!(baseline.custom && baseline.custom.zaloReply)) zrEl.checked = !!(newCare.custom && newCare.custom.zaloReply);
    const henEl = panelEl.querySelector('#pk-hen-date');
    if (henEl) {
      const baseHen = baseline.schedHen ? toInputDate_(baseline.schedHen) : '';
      if ((henEl.value || '') === baseHen) henEl.value = newCare.schedHen ? toInputDate_(newCare.schedHen) : '';
    }
    const rawEl = panelEl.querySelector('#pk-note-raw');
    if (rawEl && (rawEl.value || '') === (baseline.note || '')) {
      rawEl.value = newCare.note || '';
      renderNoteHistory_(rawEl.value);
    }
    _currentCare = newCare;
    _lastServerCare = Object.assign({}, newCare);
    refreshNba_();
    setStatus('🔄 Vừa đồng bộ dữ liệu mới từ CRM.');
  }

  // ── NHẮC HẸN HÔM NAY (tất cả khách, không chỉ khách đang xem) ──
  // Dùng chung action:'reminders' với portal (index.html) — chỉ đọc, không ghi gì nên
  // không xung đột với dữ liệu Sasum/Zalo AI đang dùng.
  function startRemPoll_() {
    if (_remPollTimer) return;
    _remPollTimer = setInterval(loadReminders_, REM_POLL_MS);
  }

  // ══════════════════════════ SỐ LIỆU CÁ NHÂN CỦA CS (📊 Doanh số & hoa hồng của tôi) ══════════════════════════
  // Yêu cầu Duyên 2026-10-05: CS xem ngay trong Pancake AI — tổng số đơn, doanh thu, tỷ lệ chốt, hoa hồng (đơn ≥15tr /
  // <15tr), tổng hoa hồng, chương trình thưởng — với bộ lọc nhanh giống CRM (hôm nay, hôm qua, tuần này, tháng này…
  // hoặc khoảng ngày tự chọn). Số liệu do GAS (action 'csStats') tính, cùng quy tắc với Báo cáo E ở CRM. CS = ô
  // "CS đang dùng" ở đầu panel.
  const _STATS_RANGES_ = [
    { v: 'today', l: 'Hôm nay' }, { v: 'yesterday', l: 'Hôm qua' }, { v: 'thisWeek', l: 'Tuần này' }, { v: 'lastWeek', l: 'Tuần trước' },
    { v: 'thisMonth', l: 'Tháng này' }, { v: 'lastMonth', l: 'Tháng trước' }, { v: 'thisQuarter', l: 'Quý này' }, { v: 'lastQuarter', l: 'Quý trước' },
    { v: 'thisYear', l: 'Năm này' }, { v: 'lastYear', l: 'Năm trước' }, { v: 'custom', l: 'Tuỳ chỉnh…' } // đủ bộ lọc nhanh theo quy ước README mục 2
  ];
  let _statsState = { quick: 'thisMonth', from: '', to: '', loading: false, data: null, err: '', req: 0, built: false };
  function _statsYmd_(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function _statsQuickRange_(key) {
    const now = new Date(), y = now.getFullYear(), m = now.getMonth(), d = now.getDate();
    const mk = (yy, mm, dd) => new Date(yy, mm, dd);
    const mondayOf = (dt) => { const dow = dt.getDay(); return mk(dt.getFullYear(), dt.getMonth(), dt.getDate() - (dow === 0 ? 6 : dow - 1)); }; // tuần: thứ 2 → CN (giống CRM)
    const r = (a, b) => ({ from: _statsYmd_(a), to: _statsYmd_(b) });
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
  function _statsMoney_(n) { return Math.round(Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; }
  function _statsDmy_(ymd) { const m = String(ymd || '').match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(ymd || ''); }

  function initStats_() {
    const body = panelEl?.querySelector('#pk-stats-body');
    if (!body) return;
    if (!_statsState.built) {
      _statsState.built = true;
      const r0 = _statsQuickRange_(_statsState.quick);
      _statsState.from = r0.from; _statsState.to = r0.to;
      body.innerHTML = `
        <div class="pk-stats-toolbar">
          <select id="pk-stats-quick">${_STATS_RANGES_.map((o) => `<option value="${o.v}"${o.v === _statsState.quick ? ' selected' : ''}>${o.l}</option>`).join('')}</select>
          <input type="date" id="pk-stats-from" value="${_statsState.from}" title="Từ ngày" />
          <span>→</span>
          <input type="date" id="pk-stats-to" value="${_statsState.to}" title="Đến ngày" />
          <button type="button" id="pk-stats-go">Xem</button>
        </div>
        <div id="pk-stats-result"></div>`;
      const q = body.querySelector('#pk-stats-quick'), f = body.querySelector('#pk-stats-from'), t = body.querySelector('#pk-stats-to');
      q.addEventListener('change', () => {
        _statsState.quick = q.value;
        if (q.value !== 'custom') { const r = _statsQuickRange_(q.value); f.value = _statsState.from = r.from; t.value = _statsState.to = r.to; loadStats_(); }
      });
      f.addEventListener('change', () => { _statsState.from = f.value; _statsState.quick = 'custom'; q.value = 'custom'; });
      t.addEventListener('change', () => { _statsState.to = t.value; _statsState.quick = 'custom'; q.value = 'custom'; });
      body.querySelector('#pk-stats-go').addEventListener('click', loadStats_);
    }
    loadStats_();
  }

  function loadStats_() {
    const cs = (panelEl?.querySelector('#pk-cs-sel')?.value) || settings?.csName || '';
    const resEl = panelEl?.querySelector('#pk-stats-result');
    if (!resEl) return;
    if (!cs) { _statsState.data = null; resEl.innerHTML = '<div class="pk-stats-note">Chọn "CS đang dùng" ở đầu panel để xem số liệu.</div>'; return; }
    if (!_statsState.from || !_statsState.to) { resEl.innerHTML = '<div class="pk-stats-note">Chọn khoảng ngày rồi bấm Xem.</div>'; return; }
    if (_statsState.from > _statsState.to) { resEl.innerHTML = '<div class="pk-stats-note pk-stats-err">Ngày bắt đầu phải trước ngày kết thúc.</div>'; return; }
    const req = ++_statsState.req;
    _statsState.loading = true;
    resEl.innerHTML = '<div class="pk-stats-note">⏳ Đang tính số liệu... (khoảng ngày rộng có thể mất tới ~1 phút)</div>';
    safeSendMessage_({ type: 'GET_CS_STATS', payload: { cs, dateFrom: _statsState.from, dateTo: _statsState.to } }, (resp) => {
      if (req !== _statsState.req) return; // đã bấm lần khác → bỏ kết quả cũ
      _statsState.loading = false;
      if (!resp?.ok) {
        _statsState.data = null;
        resEl.innerHTML = `<div class="pk-stats-note pk-stats-err">⚠️ ${escapeHtml(resp?.error || PK_API_ERR)}</div>`;
        return;
      }
      _statsState.data = resp.data;
      renderStats_();
    });
  }

  function renderStats_() {
    const resEl = panelEl?.querySelector('#pk-stats-result');
    const d = _statsState.data;
    if (!resEl || !d) return;
    const c = d.commission || {}, b = d.bonus || {};
    const card = (label, val, sub) => `<div class="pk-stats-card"><div class="pk-stats-card-l">${label}</div><div class="pk-stats-card-v">${val}</div>${sub ? `<div class="pk-stats-card-s">${sub}</div>` : ''}</div>`;
    let h = `<div class="pk-stats-range">👤 <b>${escapeHtml(d.cs)}</b> · ${_statsDmy_(d.from)} → ${_statsDmy_(d.to)}</div>`;
    h += '<div class="pk-stats-cards">';
    h += card('Tổng số đơn', String(d.totalOrders || 0));
    h += card('Doanh thu', _statsMoney_(d.revenue));
    h += card('Tỷ lệ chốt', d.closeRate ? d.closeRate.rate + '%' : '—', d.closeRate ? `${d.closeRate.closed} đơn / ${d.closeRate.held} khách` : 'chưa có dữ liệu tương tác');
    h += card('Tổng hoa hồng', _statsMoney_(c.total), (b.total ? '+ thưởng ' + _statsMoney_(b.total) : ''));
    h += '</div>';

    // Hoa hồng
    const thrM = Math.round((c.threshold || 15000000) / 1000000);
    h += '<div class="pk-stats-sec">💵 Hoa hồng</div><table class="pk-stats-tbl"><thead><tr><th>Loại đơn</th><th>Đơn</th><th>Doanh thu</th><th>%</th><th>Hoa hồng</th></tr></thead><tbody>';
    h += `<tr><td>Đơn ≥ ${thrM}tr</td><td>${c.ordersAbove15 || 0}</td><td>${_statsMoney_(c.revenueAbove15)}</td><td>${c.rateAbove15 || 0}%</td><td>${_statsMoney_(c.commissionAbove15)}</td></tr>`;
    h += `<tr><td>Đơn &lt; ${thrM}tr</td><td>${c.ordersBelow15 || 0}</td><td>${_statsMoney_(c.revenueBelow15)}</td><td>${c.rateBelow15 || 0}%</td><td>${_statsMoney_(c.commissionBelow15)}</td></tr>`;
    if (c.ordersChannel) {
      const chs = Object.keys(c.channelBreakdown || {}).map((k) => `${escapeHtml(k)} ${c.channelBreakdown[k].rate}%`).join(', ');
      h += `<tr><td>Kênh có % riêng${chs ? ` <span class="pk-stats-mut">(${chs})</span>` : ''}</td><td>${c.ordersChannel}</td><td>${_statsMoney_(c.revenueChannel)}</td><td>—</td><td>${_statsMoney_(c.commissionChannel)}</td></tr>`;
    }
    h += `<tr class="pk-stats-total"><td colspan="4">Tổng hoa hồng</td><td>${_statsMoney_(c.total)}</td></tr></tbody></table>`;
    h += `<div class="pk-stats-mut">Nguồn %: ${escapeHtml(c.sourceAbove15 || '')}${c.sourceBelow15 && c.sourceBelow15 !== c.sourceAbove15 ? ' / ' + escapeHtml(c.sourceBelow15) : ''}. Doanh thu là phần của bạn (đơn nhiều sale được chia theo đơn gốc / đều).</div>`;

    // Thưởng
    h += `<div class="pk-stats-sec">🏆 Chương trình thưởng · <b>${_statsMoney_(b.total)}</b></div>`;
    if ((b.items || []).length) {
      h += '<details class="pk-stats-det"><summary>Chi tiết thưởng đã đạt (' + b.items.length + ')</summary><table class="pk-stats-tbl"><tbody>' +
        b.items.map((it) => `<tr><td>${_statsDmy_(it.date)}</td><td>${escapeHtml(it.program)}<div class="pk-stats-mut">${escapeHtml(it.scope)} — ${escapeHtml(it.detail)}</div></td><td>${_statsMoney_(it.amount)}</td></tr>`).join('') +
        '</tbody></table></details>';
    } else {
      h += '<div class="pk-stats-mut">Chưa đạt mức thưởng nào trong khoảng này.</div>';
    }
    if ((b.activePrograms || []).length) {
      h += '<details class="pk-stats-det"><summary>Chương trình đang áp dụng (' + b.activePrograms.length + ')</summary>' +
        b.activePrograms.map((p) => `<div class="pk-stats-prog"><b>${escapeHtml(p.name)}</b>${p.dateFrom || p.dateTo ? ` <span class="pk-stats-mut">(${p.dateFrom ? _statsDmy_(p.dateFrom) : '…'} → ${p.dateTo ? _statsDmy_(p.dateTo) : '…'})</span>` : ''}<div class="pk-stats-mut">${escapeHtml(p.summary || 'Xem chi tiết ở CRM')}</div></div>`).join('') + '</details>';
    }
    h += '<div class="pk-stats-mut" style="margin-top:6px">Số liệu tạm tính theo Pos (đã ghép Base) — đối chiếu kế toán trước khi chi trả. Thưởng theo SP là ước lượng số lượng.</div>';
    if (d.ghepLoi) h += `<div class="pk-stats-note pk-stats-err">⚠️ Lỗi API (đã chia theo Pos)</div>`;
    resEl.innerHTML = h;
  }

  function loadReminders_() {
    const cs = (panelEl?.querySelector('#pk-cs-sel')?.value) || settings?.csName || '';
    safeSendMessage_({ type: 'GET_REMINDERS', payload: { cs } }, (resp) => {
      if (!resp?.ok) { return; } // lỗi mạng/GAS -> im lặng, không làm phiền, CS bấm 🔄 để thử lại
      _reminders = resp.data.reminders || [];
      renderReminders_();
    });
  }

  function renderReminders_() {
    const listEl = panelEl?.querySelector('#pk-rem-list');
    const menuSel = panelEl?.querySelector('#pk-menu-sel');
    if (!listEl) return;
    if (menuSel) {
      const opt = [...menuSel.options].find(o => o.value === 'rem');
      if (opt) opt.textContent = '⏰ Nhắc hẹn hôm nay (' + _reminders.length + ')';
    }
    if (!_reminders.length) {
      listEl.innerHTML = '<div class="pk-rem-empty">Không có nhắc hẹn hôm nay 🎉</div>';
      return;
    }
    listEl.innerHTML = _reminders.map((r, i) => `
      <div class="pk-rem-item">
        <div class="pk-rem-phone">${escapeHtml(r.phone)}${r.schedHenNote ? ' · ' + escapeHtml(r.schedHenNote) : ''}</div>
        <div class="pk-rem-actions">
          <button class="pk-btn-outline pk-rem-lookup" data-idx="${i}">🔎 Xem</button>
          <button class="pk-btn-outline pk-rem-ai" data-idx="${i}">🤖 Soạn tin</button>
        </div>
      </div>
    `).join('');
    listEl.querySelectorAll('.pk-rem-lookup').forEach((b) => {
      b.addEventListener('click', () => {
        const r = _reminders[parseInt(b.dataset.idx, 10)];
        if (!r) return;
        panelEl.querySelector('#pk-ai-phone-input').value = r.phone;
        lookupByPhone(r.phone);
      });
    });
    listEl.querySelectorAll('.pk-rem-ai').forEach((b) => {
      b.addEventListener('click', () => soanFollowUp_(parseInt(b.dataset.idx, 10)));
    });
  }

  // Soạn tin follow-up chủ động cho 1 khách trong danh sách nhắc hẹn — hiện vào cùng khung
  // gợi ý AI (#pk-ai-suggestions) để bấm chèn/copy y hệt gợi ý trả lời thường.
  function soanFollowUp_(idx) {
    const r = _reminders[idx];
    if (!r) return;
    panelEl.querySelector('#pk-ai-phone-input').value = r.phone;
    setStatus('⏳ Đang soạn tin follow-up cho ' + r.phone + '...');
    safeSendMessage_(
      { type: 'FETCH_FOLLOWUP_SUGGESTION', payload: { phone: r.phone, status: r.status, note: r.schedHenNote } },
      (resp) => {
        if (!resp?.ok) { setStatus(resp?.error || PK_API_ERR); return; }
        renderSuggestions({ suggestions: [resp.data.suggestion], provider: resp.data.provider, bannedHits: resp.data.bannedHits, rewritten: resp.data.rewritten });
        setStatus('Nhớ tự mở đúng đoạn chat của ' + r.phone + ' trên Pancake trước khi bấm gợi ý để chèn.');
      }
    );
  }

  // ── DATA ĐƯỢC CHIA (các đợt "Chia data" trên CRM) ──
  // Mo phong lai dung logic renderMyDataTab()/toggleMyDataDone() ben index.html: gom tat ca cac dot
  // (batch) chia cho CS nay thanh 1 phoneMap (phone -> {batches, batchIds, isDone}), loc theo tab.
  let _assignState = { filter: 'active', loading: false, assignHistory: [], built: false };

  // Thông tin chăm sóc từng SĐT trong danh sách (tên, trạng thái CS, ngày hẹn, phản hồi Zalo) — tra cứu lười,
  // cache theo phiên để list hiện đủ thông tin "ai cần gọi" mà KHÔNG phải sửa GAS (dùng lại action lookup).
  const _assignInfo = {};      // phone -> { name, status, schedHen, zaloReply, orders }
  let _assignEnrichRun = 0;    // đổi số này = huỷ lượt tra cứu cũ (khi tải lại/đổi CS)
  const PK_ASSIGN_ENRICH_MAX = 40, PK_ASSIGN_CONCURRENCY = 3;
  function _pkAssignInfoOf_(care, orders) {
    care = care || {};
    return { name: care.name || (orders && orders[0] && orders[0].name) || '', status: care.status || '',
      schedHen: care.schedHen || '', zaloReply: !!(care.custom && care.custom.zaloReply), tag: care.tag || '', orders: (orders || []).length };
  }
  function _pkAssignInfoHtml_(phone) {
    const i = _assignInfo[phone];
    if (!i) return '<span class="pk-assign-chip pk-assign-chip-mut">…</span>';
    const out = [];
    if (i.name) out.push(`<b>${escapeHtml(i.name)}</b>`);
    if (i.status) out.push(`<span class="pk-assign-chip">${escapeHtml(i.status)}</span>`);
    if (i.schedHen) {
      const d = new Date(i.schedHen); d.setHours(0, 0, 0, 0);
      const t = new Date(); t.setHours(0, 0, 0, 0);
      const cls = d < t ? ' pk-assign-chip-late' : (d.getTime() === t.getTime() ? ' pk-assign-chip-today' : '');
      out.push(`<span class="pk-assign-chip${cls}">📅 ${escapeHtml(fmtDate_(i.schedHen))}${cls === ' pk-assign-chip-late' ? ' quá hạn' : (cls ? ' hôm nay' : '')}</span>`);
    }
    if (i.zaloReply) out.push('<span class="pk-assign-chip">💬 đã phản hồi</span>');
    if (i.tag) out.push(`<span class="pk-assign-chip">🏷 ${escapeHtml(i.tag)}</span>`);
    if (!i.name && !i.status && !i.schedHen && !i.orders) out.push('<span class="pk-assign-chip pk-assign-chip-mut">chưa có hồ sơ</span>');
    return out.join(' ');
  }
  // Cần gọi gấp = có ngày hẹn hôm nay hoặc quá hạn → xếp lên đầu (chỉ ảnh hưởng thứ tự hiển thị)
  function _pkAssignUrgent_(phone) {
    const i = _assignInfo[phone];
    if (!i || !i.schedHen) return 1;
    const d = new Date(i.schedHen); d.setHours(0, 0, 0, 0);
    const t = new Date(); t.setHours(0, 0, 0, 0);
    return d <= t ? 0 : 1;
  }
  // Sale Lưu xong khách trong "Data được chia" = đã tác động/gọi → tự tick "Đã gọi" (bỏ tick tay được nếu cần).
  // Chỉ chạy khi danh sách đã tải (đã mở tab Data được chia) và SĐT thuộc 1 đợt chia của CS này, chưa tick.
  function _pkAssignAutoDone_(phone) {
    const info = _buildAssignPhoneMap_()[phone];
    if (!info || info.isDone) return;
    const cs = (panelEl?.querySelector('#pk-cs-sel')?.value) || settings?.csName || '';
    safeSendMessage_({ type: 'TOGGLE_ASSIGN_DONE', payload: { cs, phone, done: true } }, (resp) => {
      if (!resp?.ok) { setStatus('✓ Đã lưu — nhưng chưa tự tick "Đã gọi" được (' + (resp?.error || PK_API_ERR) + '), tick tay giúp mình.'); return; }
      for (const h of _assignState.assignHistory) {
        if (!(h.phones || []).includes(phone)) continue;
        if (!h.donePhones) h.donePhones = [];
        if (!h.donePhones.includes(phone)) h.donePhones.push(phone);
      }
      renderAssignedList_(true);
      setStatus('✓ Đã lưu · đã tự tick "Đã gọi" trong Data được chia.');
    });
  }
  function _pkAssignCacheUpdate_(phone, care) { // gọi sau khi sale Lưu → dòng trong danh sách cập nhật theo
    if (!phone || !_assignInfo[phone]) return;
    _assignInfo[phone] = _pkAssignInfoOf_(care, _currentOrders);
    const el = panelEl?.querySelector(`.pk-assign-info[data-phone="${phone}"]`);
    if (el) el.innerHTML = _pkAssignInfoHtml_(phone);
  }
  function _enrichAssigned_(phones) {
    const run = ++_assignEnrichRun;
    const queue = phones.filter((p) => !_assignInfo[p]).slice(0, PK_ASSIGN_ENRICH_MAX);
    if (!queue.length) return;
    let active = 0, finished = 0;
    const pump = () => {
      while (active < PK_ASSIGN_CONCURRENCY && queue.length) {
        const phone = queue.shift();
        active++;
        safeSendMessage_({ type: 'LOOKUP_CUSTOMER', payload: { phone } }, (resp) => {
          active--; finished++;
          if (run !== _assignEnrichRun) return;
          if (resp?.ok) {
            _assignInfo[phone] = _pkAssignInfoOf_(resp.data.care, resp.data.orders);
            const el = panelEl?.querySelector(`.pk-assign-info[data-phone="${phone}"]`);
            if (el) el.innerHTML = _pkAssignInfoHtml_(phone);
          }
          if (queue.length) pump();
          else if (active === 0) renderAssignedList_(true); // xong hết → vẽ lại 1 lần theo thứ tự ưu tiên
        });
      }
    };
    pump();
  }

  // ── 🎁 MÃ BỐC THĂM (B5a, 2026-12-15): sale tạo mã cho khách ngay trên Pancake — gọi GAS luckyCreate qua background (LUCKY_CREATE) ──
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
  // Tra mã (B5c): gọn phản hồi LUCKY_BY_PHONE → {ok, n, counts, rows:[{code, label, date, sale, pos}]}; rows giữ thứ tự backend (mới nhất trước)
  function _luckyLookMsg_(resp) {
    if (!resp || !resp.ok) return { ok: false, error: (resp && resp.error) || 'Không tra được mã.' };
    const d = resp.data || {};
    if (d.ok) {
      const LB = { cho: 'Chờ đơn hàng', active: 'Đã kích hoạt', huy: 'Đã hủy', trung: 'Đã trúng thưởng' };
      const rows = (Array.isArray(d.codes) ? d.codes : []).map((c) => ({ code: String(c.code || ''), label: LB[c.status] || String(c.status || ''), date: String(c.date || ''), sale: String(c.saleName || ''), pos: String(c.posOrderId || '') }));
      return { ok: true, n: Number(d.n) || 0, counts: { cho: Number(d.cho) || 0, active: Number(d.active) || 0, huy: Number(d.huy) || 0, trung: Number(d.trung) || 0 }, rows };
    }
    if (d.code === 'AUTH') return { ok: false, error: 'Chưa xác nhận được người tra mã — chọn đúng "CS đang dùng" ở đầu panel (tài khoản CRM đang hoạt động). Vẫn lỗi thì nhờ admin kiểm tra tài khoản, hoặc nhập "Khoá extension" ở trang Cài đặt.' };
    if (d.code === 'PHONE') return { ok: false, error: 'SĐT chưa đúng (10–11 số, bắt đầu bằng 0).' };
    return { ok: false, error: String(d.error || 'Không tra được mã.') };
  }
  // Ô nhanh luôn hiện (Duyên 17/12): SĐT tự điền theo khách đang mở (trừ khi sale đang tự gõ), ngày mặc định hôm nay (giờ VN), Enter = Tạo mã.
  function _luckySyncFields_() {
    const ph = panelEl?.querySelector('#pk-lucky-phone'), dt = panelEl?.querySelector('#pk-lucky-date');
    if (!ph || !dt) return;
    if (!ph.dataset.touched && ph.value !== (_currentPhone || '')) ph.value = _currentPhone || '';
    if (!dt.dataset.touched) { const t = _luckyTodayVN_(); if (dt.value !== t) dt.value = t; }
  }
  function initLuckyTab_() {
    const ph = panelEl?.querySelector('#pk-lucky-phone'), dt = panelEl?.querySelector('#pk-lucky-date'), go = panelEl?.querySelector('#pk-lucky-go');
    if (!ph || !dt || !go) return;
    if (!go.dataset.bound) {
      go.dataset.bound = '1'; go.addEventListener('click', doLuckyCreate_);
      panelEl.querySelector('#pk-lucky-look')?.addEventListener('click', doLuckyLook_);
      ph.addEventListener('input', () => { ph.dataset.touched = ph.value.trim() ? '1' : ''; });
      dt.addEventListener('change', () => { dt.dataset.touched = '1'; });
      ph.addEventListener('keydown', (e) => { if (e.key === 'Enter') doLuckyCreate_(); });
      const tm = setInterval(() => { if (!ph.isConnected) { clearInterval(tm); return; } _luckySyncFields_(); }, 1500);   // khách/ngày đổi → tự cập nhật
    }
    _luckySyncFields_();
  }
  function doLuckyCreate_() {
    const out = panelEl?.querySelector('#pk-lucky-out'), go = panelEl?.querySelector('#pk-lucky-go');
    if (!out || !go) return;
    const phone = _luckyPhone_(panelEl.querySelector('#pk-lucky-phone').value), date = panelEl.querySelector('#pk-lucky-date').value, n = panelEl.querySelector('#pk-lucky-n').value;
    const cs = (panelEl.querySelector('#pk-cs-sel')?.value) || settings?.csName || '';
    const bad = _luckyCheck_(phone, date, n, cs);
    if (bad) { out.textContent = ''; const e = document.createElement('div'); e.className = 'pk-lucky-err'; e.textContent = '⚠ ' + bad; out.appendChild(e); return; }
    go.disabled = true; out.textContent = '⏳ Đang tạo mã...';
    safeSendMessage_({ type: 'LUCKY_CREATE', payload: { phone, date, n: Number(n), saleName: cs } }, (resp) => {
      go.disabled = false;
      const r = _luckyMsg_(resp);
      out.textContent = '';
      if (!r.ok) {
        const e = document.createElement('div'); e.className = 'pk-lucky-err'; e.textContent = '⚠ ' + r.error; out.appendChild(e);
        if (r.dup && r.existing.length) { const x = document.createElement('div'); x.className = 'pk-lucky-codes'; x.textContent = 'Mã đã có: ' + r.existing.join(', '); out.appendChild(x); }
        return;
      }
      const pre = document.createElement('pre'); pre.className = 'pk-lucky-text'; pre.textContent = r.text; out.appendChild(pre);
      const cp = document.createElement('button'); cp.type = 'button'; cp.className = 'pk-lucky-copy'; cp.textContent = '📋 Copy câu gửi khách';
      cp.addEventListener('click', () => { try { navigator.clipboard.writeText(r.text).then(() => { cp.textContent = '✓ Đã copy'; }).catch(() => { cp.textContent = 'Không copy được — bôi đen câu trên'; }); } catch (e) { cp.textContent = 'Không copy được — bôi đen câu trên'; } });
      out.appendChild(cp);
      const note = document.createElement('div'); note.className = 'pk-lucky-note'; note.textContent = 'Mã chỉ được kích hoạt khi có đơn POS đúng khách trong hạn.'; out.appendChild(note);
    });
  }

  function doLuckyLook_() {
    const out = panelEl?.querySelector('#pk-lucky-out'), btn = panelEl?.querySelector('#pk-lucky-look');
    if (!out || !btn) return;
    const phone = _luckyPhone_(panelEl.querySelector('#pk-lucky-phone').value);
    const cs = (panelEl.querySelector('#pk-cs-sel')?.value) || settings?.csName || '';
    const err = (t) => { out.textContent = ''; const e = document.createElement('div'); e.className = 'pk-lucky-err'; e.textContent = '⚠ ' + t; out.appendChild(e); };
    if (!/^0\d{9,10}$/.test(phone)) { err('SĐT chưa đúng (10–11 số, bắt đầu bằng 0).'); return; }
    btn.disabled = true; out.textContent = '⏳ Đang tra mã...';
    safeSendMessage_({ type: 'LUCKY_BY_PHONE', payload: { phone, saleName: cs } }, (resp) => {
      btn.disabled = false;
      const r = _luckyLookMsg_(resp);
      if (!r.ok) { err(r.error); return; }
      out.textContent = '';
      const h = document.createElement('div'); h.className = 'pk-lucky-sum';
      h.textContent = r.n ? ('Khách ' + phone + ' có ' + r.n + ' mã — đã kích hoạt ' + r.counts.active + ', chờ đơn ' + r.counts.cho + ', hủy ' + r.counts.huy + ', trúng ' + r.counts.trung + (r.n > r.rows.length ? ' (hiện ' + r.rows.length + ' mã mới nhất)' : '')) : ('Khách ' + phone + ' chưa có mã nào.');
      out.appendChild(h);
      r.rows.forEach((x) => { const l = document.createElement('div'); l.className = 'pk-lucky-row'; l.textContent = x.code + ' · ' + x.label + (x.date ? ' · đặt ' + x.date : '') + (x.sale ? ' · ' + x.sale : '') + (x.pos ? ' · đơn ' + x.pos : ''); out.appendChild(l); });
    });
  }

  function initAssignTab_() {
    const body = panelEl?.querySelector('#pk-assign-body');
    if (!body) return;
    if (!_assignState.built) {
      _assignState.built = true;
      panelEl.querySelectorAll('.pk-assign-filter-btn').forEach((b) => {
        b.addEventListener('click', () => {
          _assignState.filter = b.dataset.f;
          panelEl.querySelectorAll('.pk-assign-filter-btn').forEach((x) => x.classList.toggle('active', x === b));
          renderAssignedList_();
        });
      });
      panelEl.querySelector('#pk-assign-refresh').addEventListener('click', () => loadAssignedData_());
    }
    loadAssignedData_();
  }

  function loadAssignedData_() {
    const cs = (panelEl?.querySelector('#pk-cs-sel')?.value) || settings?.csName || '';
    const listEl = panelEl?.querySelector('#pk-assign-list');
    if (!cs) {
      if (listEl) listEl.innerHTML = '<div class="pk-rem-empty">Chọn "CS đang dùng" ở đầu panel để xem data được chia.</div>';
      return;
    }
    _assignState.loading = true;
    if (listEl) listEl.innerHTML = '<div class="pk-rem-empty">⏳ Đang tải...</div>';
    safeSendMessage_({ type: 'GET_ASSIGNED_DATA', payload: { cs } }, (resp) => {
      _assignState.loading = false;
      if (!resp?.ok) {
        if (listEl) listEl.innerHTML = '<div class="pk-rem-empty">' + escapeHtml(resp?.error || PK_API_ERR) + '</div>';
        return;
      }
      _assignState.assignHistory = resp.data.assignHistory || [];
      Object.keys(_assignInfo).forEach((k) => delete _assignInfo[k]); // tải lại = lấy hồ sơ mới
      renderAssignedList_();
    });
  }

  // Gom tat ca cac batch (da duoc server loc theo dung csName nay) thanh 1 phoneMap, giong het
  // renderMyDataTab() ben index.html de hanh vi "da goi xong"/"con lai" nhat quan giua CRM va Pancake AI.
  function _buildAssignPhoneMap_() {
    const phoneMap = {};
    for (const h of _assignState.assignHistory) {
      const label = h.label || (h.date || '').slice(0, 10);
      const donePhones = h.donePhones || [];
      for (const p of (h.phones || [])) {
        if (!phoneMap[p]) phoneMap[p] = { batches: [], batchIds: [], isDone: false };
        phoneMap[p].batches.push(label);
        phoneMap[p].batchIds.push(h.id);
        if (donePhones.includes(p)) phoneMap[p].isDone = true;
      }
    }
    return phoneMap;
  }

  function renderAssignedList_(skipEnrich) {
    const listEl = panelEl?.querySelector('#pk-assign-list');
    const menuSel = panelEl?.querySelector('#pk-menu-sel');
    if (!listEl) return;
    const phoneMap = _buildAssignPhoneMap_();
    const phones = Object.keys(phoneMap);
    const doneCount = phones.filter((p) => phoneMap[p].isDone).length;
    if (menuSel) {
      const opt = [...menuSel.options].find((o) => o.value === 'assign');
      if (opt) opt.textContent = '📋 Data được chia (' + (phones.length - doneCount) + ')';
    }
    let displayPhones = _assignState.filter === 'done' ? phones.filter((p) => phoneMap[p].isDone)
      : _assignState.filter === 'active' ? phones.filter((p) => !phoneMap[p].isDone) : phones;
    if (!phones.length) {
      listEl.innerHTML = '<div class="pk-rem-empty">Chưa có data nào được chia cho bạn.</div>';
      return;
    }
    if (!displayPhones.length) {
      listEl.innerHTML = '<div class="pk-rem-empty">Không có SĐT nào trong mục này.</div>';
      return;
    }
    // Khách có hẹn hôm nay/quá hạn lên đầu (sort ổn định: giữ nguyên thứ tự gốc trong cùng nhóm)
    if (_assignState.filter === 'active') {
      displayPhones = displayPhones.map((p, i) => ({ p, i, u: _pkAssignUrgent_(p) }))
        .sort((a, b) => (a.u - b.u) || (a.i - b.i)).map((x) => x.p);
    }
    listEl.innerHTML = displayPhones.map((p) => {
      const info = phoneMap[p];
      const batchLabels = [...new Set(info.batches)].join(', ');
      return `
      <div class="pk-rem-item">
        <label style="display:flex;align-items:center;gap:6px;cursor:pointer">
          <input type="checkbox" class="pk-assign-check" data-phone="${escapeHtml(p)}" ${info.isDone ? 'checked' : ''} />
          <div style="flex:1;min-width:0;${info.isDone ? 'opacity:.6;text-decoration:line-through' : ''}">
            <div class="pk-rem-phone">${escapeHtml(p)}</div>
            <div class="pk-assign-info" data-phone="${escapeHtml(p)}">${_pkAssignInfoHtml_(p)}</div>
            <div style="font-size:10px;color:var(--hint,#888)">${escapeHtml(batchLabels)}</div>
          </div>
        </label>
        <div class="pk-rem-actions">
          <button class="pk-btn-outline pk-assign-lookup" data-phone="${escapeHtml(p)}">🔎 Xem</button>
        </div>
      </div>`;
    }).join('');
    listEl.querySelectorAll('.pk-assign-lookup').forEach((b) => {
      b.addEventListener('click', () => {
        const phone = b.dataset.phone;
        panelEl.querySelector('#pk-ai-phone-input').value = phone;
        lookupByPhone(phone);
        // Form chăm sóc nằm phía trên danh sách → cuộn tới để sale thấy ngay, sửa rồi Lưu lên CRM
        const cardBox = panelEl.querySelector('#pk-ai-customer');
        if (cardBox && cardBox.scrollIntoView) cardBox.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    listEl.querySelectorAll('.pk-assign-check').forEach((chk) => {
      chk.addEventListener('change', () => {
        const phone = chk.dataset.phone;
        const done = chk.checked;
        const cs = (panelEl?.querySelector('#pk-cs-sel')?.value) || settings?.csName || '';
        chk.disabled = true;
        safeSendMessage_({ type: 'TOGGLE_ASSIGN_DONE', payload: { cs, phone, done } }, (resp) => {
          chk.disabled = false;
          if (!resp?.ok) {
            chk.checked = !done; // rollback neu loi
            setStatus(resp?.error || PK_API_ERR);
            return;
          }
          // Cap nhat lac quan ngay trong state cuc bo (khong doi tai lai server) de UI muot.
          for (const h of _assignState.assignHistory) {
            if (!(h.phones || []).includes(phone)) continue;
            if (!h.donePhones) h.donePhones = [];
            if (done && !h.donePhones.includes(phone)) h.donePhones.push(phone);
            else if (!done) h.donePhones = h.donePhones.filter((x) => x !== phone);
          }
          renderAssignedList_(true);
        });
      });
    });
    if (!skipEnrich) _enrichAssigned_(displayPhones);
  }

  // ── TRA CỨU BẢNG GIÁ (Sheet DANH_MUC) ──
  // Khong hardcode ten cot: hien thi dung cac cot ma sheet dang co, uu tien cot co
  // chua chu "gia"/"price" len dau tien cho de nhin, con lai xep sau.
  // Bo dau tieng Viet (ban rut gon, dung o frontend) de nhan dien cot Chat lieu/Mau/Size trong
  // DANH_MUC du ten cot the nao (co dau/khong dau, hoa/thuong) — dong bo tinh than voi _stripVN_
  // ben gas_v13.js nhung khong goi sang duoc (chay o content script rieng).
  function _stripVNlocal_(s) {
    if (!s) return '';
    s = String(s).normalize('NFC').toLowerCase();
    s = s.replace(/[àáạảãâầấậẩẫăằắặẳẵ]/g, 'a').replace(/[èéẹẻẽêềếệểễ]/g, 'e')
      .replace(/[ìíịỉĩ]/g, 'i').replace(/[òóọỏõôồốộổỗơờớợởỡ]/g, 'o')
      .replace(/[ùúụủũưừứựửữ]/g, 'u').replace(/[ỳýỵỷỹ]/g, 'y').replace(/đ/g, 'd');
    return s;
  }

  let _lastPriceRows = []; let _lastPriceQ = '';

  // ── HỎI AI VỀ GIÁ (văn ngắn): GAS action 'priceQa' — giá lấy từ bảng giá DANH_MUC, AI chỉ diễn đạt lại ngắn gọn ──
  let _priceAiSeq = 0;
  // Gộp các dòng "- Chất liệu: X | Kiểu/Size: S | Giá: P" (danh sách giá gốc của backend) thành 1 dòng / chất liệu:
  // "X → size 1: P1 · size 2: P2". NGUYÊN NHÂN: cùng 1 sản phẩm khác size bị lặp lại cả dòng nhiều lần, CS phải đọc 1 loạt dài.
  // Văn tự do của AI (không có dòng đúng dạng này) giữ nguyên.
  function compactPriceText_(text) {
    const lines = String(text || '').split('\n');
    const re = /^\s*-\s*Chất liệu:\s*(.*?)\s*\|\s*Kiểu\/Size:\s*(.*?)\s*\|\s*(.+?)\s*$/;
    const out = []; let grp = null;
    const flush = () => { if (grp) { out.push(...grp.order.map((m) => '• ' + m + ' → ' + grp.map[m].join(' · '))); grp = null; } };
    for (const ln of lines) {
      const m = re.exec(ln);
      if (!m) { flush(); out.push(ln); continue; }
      if (!grp) grp = { order: [], map: {} };
      const mat = m[1] || '(không ghi)', size = m[2];
      const parts = m[3].split(' · ');
      const price = parts.length === 1 ? parts[0].replace(/^[^:]*:\s*/, '') : m[3];
      const sz = /^\(mặc định\)$/i.test(size) ? '' : (/^\d+([.,]\d+)?$/.test(size) ? 'size ' + size : size);
      if (!grp.map[mat]) { grp.map[mat] = []; grp.order.push(mat); }
      grp.map[mat].push(sz ? sz + ': ' + price : price);
    }
    flush();
    return out.join('\n');
  }

  function askPriceAi_() {
    // Ô hỏi + khung trả lời nằm ĐẦU panel (luôn hiện) → không còn phải mở mục "Tra cứu bảng giá". Ô cũ #pk-price-q chỉ là dự phòng.
    const qi = panelEl.querySelector('#pk-ask-q') || panelEl.querySelector('#pk-price-q');
    const q = (qi.value || '').trim();
    const box = panelEl.querySelector('#pk-price-ai');
    box.style.display = '';
    if (!q) { box.innerHTML = '<div class="pk-price-loading">Gõ câu hỏi về giá trước (vd: giá nhẫn bạc trơn size 12).</div>'; try { qi.focus(); } catch (e) {} return; }
    if (typeof chiSoCoTuKhoa_ === 'function' && chiSoCoTuKhoa_(q)) {   // 🔢 "chỉ số 15/03/1992": tính tại chỗ, không gọi AI (đứng TRƯỚC nhánh mệnh vì ngày có chứa năm)
      ++_priceAiSeq;
      const cr = chiSoTim_(q);
      box.innerHTML = !cr.found ? '<div class="pk-price-ai-err">Gõ kèm ngày sinh đầy đủ, vd: chỉ số 15/03/1992.</div>'
        : !cr.ok ? '<div class="pk-price-ai-err">Ngày sinh không hợp lệ (vd 31/02 không có, năm từ 1900). Kiểm tra lại ngày/tháng/năm.</div>'
        : '<div class="pk-price-ai-txt" style="white-space:pre-wrap">' + escapeHtml(chiSoText_(cr)) + '</div>';
      return;
    }
    const menhP = menhAskParsed_(q);
    if (menhP) {   // 🔮 mệnh theo NĂM hoặc NGÀY SINH ĐẦY ĐỦ (âm lịch + nạp âm, cùng công thức CRM/Mèo AI), tính tại chỗ — không gọi AI
      ++_priceAiSeq;
      const mr = window.PkMenh.tinh(menhP.year, menhP.hasDate ? menhP.month : 0, menhP.hasDate ? menhP.day : 0);
      box.innerHTML = '<div class="pk-price-ai-txt" style="white-space:normal">' + menhPkBoxHtml_(mr) + '</div>';
      return;
    }
    if (pkStockIntent_(q)) {   // 📦 hỏi tồn kho: GAS tonKhoAsk (như chế độ Tồn kho của Mèo AI và tab Tồn kho CRM) — KHÔNG đi hỏi giá
      const sseq = ++_priceAiSeq;
      box.innerHTML = '<div class="pk-price-loading">📦 Đang tra tồn kho…</div>';
      safeSendMessage_({ type: 'ASK_STOCK', payload: { q } }, (resp) => {
        if (sseq !== _priceAiSeq) return;   // đã hỏi câu khác trong lúc chờ
        if (!resp?.ok) { box.innerHTML = `<div class="pk-price-ai-err">⚠ Không tra được tồn kho: ${escapeHtml(resp?.error || PK_API_ERR)}</div>`; return; }
        const txt = String((resp.data && resp.data.text) || '').trim() || 'Chưa rõ mặt hàng. Gõ rõ tên sản phẩm (vd: nhẫn bạc trơn còn hàng không).';
        box.innerHTML = `<div class="pk-price-ai-txt" style="white-space:pre-wrap">${escapeHtml(txt)}</div><div class="pk-price-ai-foot">Tồn kho tra từ sheet kho <button type="button" class="pk-price-ai-copy">📋 Copy</button></div>`;
        const cp = box.querySelector('.pk-price-ai-copy');
        cp.addEventListener('click', () => { try { navigator.clipboard.writeText(txt).then(() => { cp.textContent = '✓ Đã copy'; }).catch(() => { cp.textContent = 'Không copy được'; }); } catch (e) { cp.textContent = 'Không copy được'; } });
      });
      return;
    }
    const menhY = menhAskYear_(q);
    if (menhY) {   // (dự phòng khi chưa nạp PkMenh) tra mệnh theo năm bằng công thức nạp âm, không gọi AI
      ++_priceAiSeq;
      box.innerHTML = menhYearValid(menhY) ? '<div class="pk-price-ai-txt" style="white-space:normal">' + menhBoxHtml(menhY) + '</div>' : '<div class="pk-price-ai-err">Năm sinh ' + escapeHtml(menhY) + ' chưa hợp lệ (từ 1900 đến năm nay).</div>';
      return;
    }
    const seq = ++_priceAiSeq;
    box.innerHTML = '<div class="pk-price-loading">🤖 Đang hỏi AI…</div>';
    safeSendMessage_({ type: 'ASK_PRICE', payload: { q } }, (resp) => {
      if (seq !== _priceAiSeq) return;   // đã hỏi câu khác trong lúc chờ
      if (!resp?.ok) { box.innerHTML = `<div class="pk-price-ai-err">⚠ ${escapeHtml(resp?.error || PK_API_ERR)}</div>`; return; }
      const d = resp.data || {};
      if (!d.found) {
        const sg = (d.suggestions || []).slice(0, 8);
        box.innerHTML = '<div class="pk-price-ai-txt">Chưa tìm thấy sản phẩm khớp rõ trong bảng giá. Gõ rõ TÊN sản phẩm (kèm chất liệu / size nếu có).</div>' +
          (sg.length ? '<div class="pk-price-ai-sg">Có thể bạn muốn hỏi: ' + sg.map((x) => `<button type="button" class="pk-price-ai-chip" data-s="${escapeHtml(x)}">${escapeHtml(x)}</button>`).join(' ') + '</div>' : '');
        box.querySelectorAll('.pk-price-ai-chip').forEach((b) => b.addEventListener('click', () => {
          qi.value = b.getAttribute('data-s') || ''; askPriceAi_();
        }));
        return;
      }
      const shown = compactPriceText_(d.text);
      box.innerHTML = `<div class="pk-price-ai-txt">${escapeHtml(shown)}</div>` +
        `<div class="pk-price-ai-foot">Giá lấy từ bảng giá DANH_MUC${d.provider ? ' · AI: ' + escapeHtml(d.provider) : ''}${d.aiError ? ' · ⚠ Lỗi API — hiện danh sách giá gốc' : ''} <button type="button" class="pk-price-ai-copy">📋 Copy</button></div>`;
      const cp = box.querySelector('.pk-price-ai-copy');
      cp.addEventListener('click', () => {
        try { navigator.clipboard.writeText(shown).then(() => { cp.textContent = '✓ Đã copy'; }).catch(() => { cp.textContent = 'Không copy được'; }); } catch (e) { cp.textContent = 'Không copy được'; }
      });
    });
  }

  // TRA CUU GIA: chi hien san pham + gia (DANH_MUC) nhu ban dau. Tin nhan goi y/mau tach rieng o muc "📚 Mau tin nhan tu van" (khong tron vao ket qua gia).
  function doPriceSearch_() {
    const q = (panelEl.querySelector('#pk-price-q').value || '').trim();
    const box = panelEl.querySelector('#pk-price-result');
    box.innerHTML = '<div class="pk-price-loading">Đang tìm...</div>';
    safeSendMessage_({ type: 'GET_PRICE', payload: { q } }, (resp) => {
      if (!resp?.ok) { box.innerHTML = `<div class="pk-price-loading">${escapeHtml(resp?.error || PK_API_ERR)}</div>`; return; }   // KHONG them tien to "Loi:" — thong bao API da la cau hoan chinh (test-pancake-apierr)
      renderPriceRows_(resp.data.rows || [], q);
    });
  }

  function renderPriceRows_(rows, q) {
    const box = panelEl.querySelector('#pk-price-result');
    if (!rows.length) {
      box.innerHTML = `<div class="pk-price-loading">Không tìm thấy${q ? ' cho "' + escapeHtml(q) + '"' : ''}.</div>`;
      return;
    }
    _lastPriceRows = rows; _lastPriceQ = q;
    const isPriceKey = (k) => /gia|price/.test(_stripVNlocal_(k)); // bo dau truoc khi so: header co the la "Giá" co dau
    // Bo hẳn cot STT va cot "Khoa (an dung de tra cuu)" khoi ket qua — khong can Sale nhin thay.
    const isHiddenKey = (k) => { const s = _stripVNlocal_(k).trim(); return s === 'stt' || s.indexOf('khoa') === 0; };
    const line = (row, k) => `<span class="pk-price-field"><b>${escapeHtml(k)}:</b> ${escapeHtml(row[k])}</span>`;
    // Thong tin 1 dong (LOGIC CU cua tung the, giu nguyen): ten, cac truong hien, cot chat lieu/mau/size, gia theo Loai da, nut "+ Them".
    const info = (row, idx) => {
      const keys = Object.keys(row).filter((k) => row[k] !== '' && row[k] !== null && row[k] !== undefined);
      const priceKeys = keys.filter(isPriceKey);
      const otherKeys = keys.filter((k) => !isPriceKey(k) && !isHiddenKey(k));
      // Ten san pham: uu tien cot "ten san pham"/"ten thuong mai", khong co thi lay cot dau tien
      // NGUYEN NHAN GOC (21/11): truoc day so regex voi tieu de CO DAU ("Tên sản phẩm") nen khong bao gio khop -> ten bi lay nham la COT DAU TIEN (vd "Nhóm sản phẩm" = "NHẪN 10K"):
      // nut + Them ghi ten nhom thay vi ten san pham, va "Ten thuong mai" trung "Ten san pham" van hien 2 lan. Nay bo dau khi so; uu tien "ten san pham" roi "ten thuong mai" (giong GAS _priceFieldPick_).
      const nameKeyMatched = otherKeys.find((k) => /ten\s*san\s*pham/.test(_stripVNlocal_(k))) || otherKeys.find((k) => /ten\s*thuong\s*mai/.test(_stripVNlocal_(k))) || '';
      const nameKey = nameKeyMatched || otherKeys[0] || '';
      const name = nameKey ? String(row[nameKey]) : ('Sản phẩm ' + (idx + 1));
      // Neu "Ten thuong mai" trung y het "Ten san pham" thi chi hien 1 dong cho gon
      const shownKeys = otherKeys.filter((k) => !(k !== nameKey && String(row[k]).trim() === name.trim() && /ten/i.test(_stripVNlocal_(k))));
      // Tu nhan dien cot Chat lieu/Mau/Size (neu DANH_MUC co) de dien san vao 3 o moi khi bam "+ Thêm"
      const chatLieuKey = otherKeys.find((k) => _stripVNlocal_(k).indexOf('chat lieu') !== -1);
      const mauKey = otherKeys.find((k) => { const s = _stripVNlocal_(k); return s === 'mau' || s === 'mau sac' || /(^|\s)mau($|\s)/.test(s); });
      const sizeKey = otherKeys.find((k) => { const s = _stripVNlocal_(k); return s.indexOf('size') !== -1 || s.indexOf('kieu') !== -1; });
      const noteKey = otherKeys.filter((k) => k !== nameKey).map((k) => `${k}: ${row[k]}`).join(', ');

      // Chon DUNG 1 cot gia theo Loai da dang tick: RUBY -> gia RUBY, SAPHIA -> gia SAPHIA,
      // khong tick -> gia thuong (cot gia khong chua chu saphia/ruby). San pham khong co gia rieng
      // cho loai da dang tick thi lui ve gia thuong va ghi chu ro de Sale biet.
      const stoneKey = (kw) => priceKeys.find((k) => _stripVNlocal_(k).indexOf(kw) !== -1);
      const defaultKey = priceKeys.find((k) => { const s = _stripVNlocal_(k); return s.indexOf('saphia') === -1 && s.indexOf('ruby') === -1; });
      let chosenKey = defaultKey || priceKeys[0] || '';
      let priceLabel = 'Giá thường';
      let fallbackNote = '';
      if (_stonePref === 'RUBY' || _stonePref === 'SAPHIA') {
        const sk = stoneKey(_stonePref.toLowerCase());
        if (sk) { chosenKey = sk; priceLabel = 'Giá ' + _stonePref; }
        else fallbackNote = ` (không có giá riêng cho ${_stonePref}, đang dùng giá thường)`;
      }
      const priceNum = chosenKey ? _parsePriceNum_(row[chosenKey]) * 1000 : 0; // cot gia ghi theo nghin d (7950 = 7.950.000d)
      const priceText = chosenKey ? (priceNum ? priceNum.toLocaleString('vi-VN') + 'đ' : String(row[chosenKey])) : '';
      const priceHtml = chosenKey
        ? `<div class="pk-price-amount"><span class="pk-price-field"><b>${escapeHtml(priceLabel)}:</b> ${escapeHtml(priceText)}${escapeHtml(fallbackNote)}</span></div>`
        : '';
      const noteFull = noteKey + (chosenKey ? (noteKey ? ' · ' : '') + 'Loại giá: ' + priceLabel : '');
      const addBtn = `<button class="pk-price-addbtn" data-name="${escapeHtml(name)}" data-note="${escapeHtml(noteFull)}" data-price="${priceNum}" data-chatlieu="${escapeHtml(chatLieuKey ? row[chatLieuKey] : '')}" data-mausac="${escapeHtml(mauKey ? row[mauKey] : '')}" data-size="${escapeHtml(sizeKey ? row[sizeKey] : '')}">${chosenKey ? '+ Thêm' : '+ Thêm (chưa có giá)'}</button>`;
      return { row, name, hasName: !!nameKeyMatched, nameKey, shownKeys, chatLieuKey, sizeKey, mauKey, priceHtml, priceText, priceLabel, fallbackNote, hasPrice: !!chosenKey, addBtn };
    };
    const singleHtml = (it) => `<div class="pk-price-item">${it.shownKeys.map((k) => line(it.row, k)).join(' ')}${it.priceHtml}<div class="pk-price-addrow">${it.addBtn}</div></div>`;
    // GOM CUNG SAN PHAM (Duyen 21/11/2026: "gia size 1, size 2 lien tiep, khong hien lai ca khoi noi dung cho tung size"):
    // truoc day MOI DONG sheet = 1 the lap du Nhom/Ten/Chat lieu/... nen cung 1 san pham 3 size ra 3 the giong het nhau. Nay: truong CHUNG hien 1 lan,
    // moi CHAT LIEU 1 dong (o chat lieu TRONG = cung chat lieu dong tren vi sheet hay GOP O; o nhieu dong gop 1 dong), moi SIZE 1 dong "SIZE 1 — 6.350.000đ [+ Thêm]".
    // Moi nut "+ Thêm" van mang data-* cua DUNG dong sheet do (khong doi cach vao gio).
    const groupHtml = (g) => {
      const f0 = g[0];
      const skip = {}; [f0.sizeKey, f0.chatLieuKey].forEach((k) => { if (k) skip[k] = 1; });
      const val = (it, k) => (it.row[k] == null ? '' : String(it.row[k]).trim());
      const common = f0.shownKeys.filter((k) => !skip[k] && g.every((it) => val(it, k) === val(f0, k)));
      const isCommon = {}; common.forEach((k) => { isCommon[k] = 1; });
      const varyKeys = []; g.forEach((it) => it.shownKeys.forEach((k) => { if (!skip[k] && !isCommon[k] && varyKeys.indexOf(k) === -1) varyKeys.push(k); }));
      const matOf = (it) => (it.chatLieuKey ? String(it.row[it.chatLieuKey] == null ? '' : it.row[it.chatLieuKey]).replace(/\s*\n+\s*/g, ' · ').trim() : '');
      const mats = []; let last = null;
      g.forEach((it) => {
        const m = matOf(it);
        let mg = (!m && last) ? last : mats.find((x) => _stripVNlocal_(x.mat) === _stripVNlocal_(m));
        if (!mg) { mg = { mat: m, items: [] }; mats.push(mg); }
        mg.items.push(it); last = mg;
      });
      const varHtml = (it) => {
        let size = it.sizeKey ? val(it, it.sizeKey) : '';
        if (/^\d+([.,]\d+)?$/.test(size)) size = 'Size ' + size;
        const extra = varyKeys.map((k) => (val(it, k) ? k + ': ' + val(it, k) : '')).filter(Boolean).join(', ');
        const price = it.hasPrice ? escapeHtml(it.priceText) + (it.fallbackNote ? `<small>${escapeHtml(it.fallbackNote)}</small>` : '') : '<i>chưa có giá</i>';
        return `<div class="pk-price-var"><span class="pk-price-vlabel">${escapeHtml(size)}${extra ? ` <small>(${escapeHtml(extra)})</small>` : ''}</span><span class="pk-price-vprice">${price}</span>${it.addBtn}</div>`;
      };
      const kind = g.some((it) => it.priceLabel !== 'Giá thường') ? `<div class="pk-price-kind"><b>Loại giá:</b> ${escapeHtml(f0.priceLabel)}</div>` : '';
      return `<div class="pk-price-item pk-price-group">${common.map((k) => line(f0.row, k)).join(' ')}${kind}` +
        mats.map((mg) => (mg.mat ? `<div class="pk-price-mat"><b>${escapeHtml(f0.chatLieuKey || 'Chất liệu')}:</b> ${escapeHtml(mg.mat)}</div>` : '') + mg.items.map(varHtml).join('')).join('') + '</div>';
    };
    const groups = [], byName = {};
    rows.slice(0, 30).map(info).forEach((it) => {
      const key = it.hasName ? _stripVNlocal_(it.name).trim() : '';
      if (key && byName[key]) byName[key].push(it); else { const g = [it]; groups.push(g); if (key) byName[key] = g; }
    });
    box.innerHTML = groups.map((g) => (g.length === 1 ? singleHtml(g[0]) : groupHtml(g))).join('');
    box.querySelectorAll('.pk-price-addbtn').forEach((btn) => {
      btn.addEventListener('click', () => {
        addToCart_({
          name: btn.dataset.name,
          note: btn.dataset.note,
          price: Number(btn.dataset.price) || 0,
          chatLieu: btn.dataset.chatlieu || '',
          mauSac: btn.dataset.mausac || '',
          size: btn.dataset.size || '',
          qty: 1
        });
      });
    });
  }

  // ── TRA CỨU CHƯƠNG TRÌNH KHUYẾN MÃI (Sheet CTKM) — hiển thị nguyên các cột của sheet dạng
  // thẻ, KHÔNG có giá/nút thêm giỏ hàng như bảng giá (CTKM chỉ để đọc, không phải sản phẩm).
  function doCtkmSearch_() {
    const q = (panelEl.querySelector('#pk-ctkm-q').value || '').trim();
    const box = panelEl.querySelector('#pk-ctkm-result');
    box.innerHTML = '<div class="pk-price-loading">Đang tìm...</div>';
    safeSendMessage_({ type: 'GET_CTKM_SEARCH', payload: { q } }, (resp) => {
      if (!resp?.ok) { box.innerHTML = `<div class="pk-price-loading">${escapeHtml(resp?.error || PK_API_ERR)}</div>`; return; }
      renderCtkmRows_(resp.data.rows || [], q);
    });
  }

  function renderCtkmRows_(rows, q) {
    const box = panelEl.querySelector('#pk-ctkm-result');
    if (!rows.length) {
      box.innerHTML = `<div class="pk-price-loading">Không tìm thấy${q ? ' cho "' + escapeHtml(q) + '"' : ''} — kiểm tra lại sheet CTKM (cùng file với bảng giá).</div>`;
      return;
    }
    box.innerHTML = rows.slice(0, 30).map((row) => {
      const exclKey = row.__ctkmExclusionKey || '';
      const keys = Object.keys(row).filter((k) =>
        row[k] !== '' && row[k] !== null && row[k] !== undefined &&
        _stripVNlocal_(k).trim() !== 'stt' &&
        k.indexOf('__ctkm') !== 0 &&      // bo cac field noi bo (trang thai/ngoai le da tach rieng hien ben duoi)
        k !== exclKey                      // bo trung cot dieu kien loai tru (da hien rieng, khong lap lai o day)
      );
      if (!keys.length) return '';
      // Cot dau tien con lai lam tieu de the (thuong la "Ten chuong trinh"/"Noi dung"), cac cot
      // sau hien duoi dang nhan phu — KHONG doan/hardcode ten cot cu the vi sheet CTKM co the
      // dat ten khac nhau tuy tung thoi diem.
      const titleKey = keys[0];
      const restKeys = keys.slice(1);
      const line = (k) => `<span class="pk-price-field"><b>${escapeHtml(k)}:</b> ${escapeHtml(row[k])}</span>`;
      // Han su dung (yeu cau Duyen 27/09/2026): gan nhan trang thai ro rang ngay duoi tieu de —
      // CTKM da het han van hien (de tham khao) nhung to mo, tranh Sale tu van nham cho khach.
      const statusHtml = row.__ctkmStatusLabel
        ? `<div class="pk-ctkm-status${row.__ctkmExpired ? ' pk-ctkm-status-expired' : (row.__ctkmUpcoming ? ' pk-ctkm-status-upcoming' : ' pk-ctkm-status-active')}">${escapeHtml(row.__ctkmStatusLabel)}</div>`
        : '';
      // Dieu kien KHONG ap dung/ngoai le — lam noi bat rieng thay vi lan vao cac field thuong,
      // vi day la thong tin de Sale KIEM TRA TRUOC khi ap dung cho khach, de bo sot neu de chung.
      const exclHtml = row.__ctkmExclusionNote
        ? `<div class="pk-ctkm-excl">⚠️ <b>${exclKey ? escapeHtml(exclKey) : 'Điều kiện không áp dụng'}:</b> ${escapeHtml(row.__ctkmExclusionNote)}</div>`
        : '';
      return `<div class="pk-price-item${row.__ctkmExpired ? ' pk-ctkm-item-expired' : ''}"><div class="pk-ctkm-title">${escapeHtml(String(row[titleKey]))}</div>${statusHtml}${restKeys.map(line).join(' ')}${exclHtml}</div>`;
    }).join('');
  }

  // ── MAU TIN NHAN TU VAN KHACH (them 2026-10, theo yeu cau Duyen "crm + pancake ai") — doc
  // CUNG 1 thu vien voi form them/sua tren CRM (tab Zalo AI) qua action 'messageTemplates'.
  // Bam vao 1 mau se CHEN THANG vao o tra loi dang mo (dung lai insertReply() co san), khong chi
  // copy clipboard — nhanh hon cho CS khi dang chat that.
  function loadMsgTemplates_() {
    const box = panelEl.querySelector('#pk-tpl-result');
    box.innerHTML = '<div class="pk-price-loading">Đang tải thư viện mẫu...</div>';
    safeSendMessage_({ type: 'GET_MESSAGE_TEMPLATES' }, (resp) => {
      if (!resp?.ok) { box.innerHTML = `<div class="pk-price-loading">${escapeHtml(resp?.error || PK_API_ERR)}</div>`; return; }
      _msgTemplates = resp.data.templates || []; _msgTplTs = Date.now();
      _msgTplGroups = resp.data.groups || [];
      fillTplGroupSelect_();
      renderMsgTemplateRows_();
    });
  }
  // O loc nhom san pham cua danh sach mau: nhom DANH_MUC (server tra ve) + nhom cua mau + "Chung" (mau khong thuoc nhom nao). Giu lua chon dang co.
  function fillTplGroupSelect_() {
    const sel = panelEl.querySelector('#pk-tpl-group'); if (!sel) return;
    const groups = _msgTplGroups.slice();
    _msgTemplates.forEach((t) => { if (t.nhom && groups.indexOf(t.nhom) < 0) groups.push(t.nhom); });
    const cur = sel.value;
    sel.innerHTML = '<option value="">🗂 Tất cả nhóm</option>' + groups.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(g)}</option>`).join('') + '<option value="__none__">Chung (chưa phân nhóm)</option>';
    sel.value = cur; if (sel.value !== cur) sel.value = '';
  }

  // Xep hang: san pham 5 (khop nguyen 1 san pham +3), chu de 3, tag 3, tieu de 2, noi dung 1; moi tu khoa phai khop it nhat 1 truong. Y het CRM (tplSearch).
  function rankMsgTemplates_(list, query) {
    const words = _stripVNlocal_((query || '').trim().toLowerCase()).split(/\s+/).filter(Boolean);
    const out = [];
    list.forEach((t, idx) => {
      const f = { nhom: _stripVNlocal_((t.nhom || '').toLowerCase()), product: _stripVNlocal_((t.product || '').toLowerCase()), topic: _stripVNlocal_((t.topic || '').toLowerCase()), tags: _stripVNlocal_((t.tags || '').toLowerCase()),
        title: _stripVNlocal_((t.title || '').toLowerCase()), content: _stripVNlocal_((t.content || '').toLowerCase()) };
      const parts = String(t.product || '').split(/[,;|\n]/).map((x) => _stripVNlocal_(x.toLowerCase()).trim()).filter(Boolean);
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
    return out.map((x) => x.t);
  }

  // Mau cua CHINH MINH chua duoc duyet (server chi tra loai nay cho dung ten CS da khai) -> hien trang thai, duoc sua/xoa.
  function isMyOpenTpl_(t) {
    const me = String(settings.csName || '').trim().toLowerCase();
    return !!me && t.status && t.status !== 'approved' && String(t.createdBy || '').trim().toLowerCase() === me;
  }

  // Tach mau thanh tung DOAN: moi dong (xuong dong) = 1 tin nhan rieng. Bo dong trong, cat khoang trang 2 dau.
  // Mẫu = các KHỐI tin nhắn; MỖI KHỐI LÀ 1 DÒNG của content (như cũ: mỗi dòng 1 tin, dòng trống bỏ qua → mẫu cũ không đổi gì).
  // Khối có NHIỀU DÒNG (như Pancake chính) lưu xuống dòng bên trong khối bằng U+2028 (không trùng \n nên nơi cũ/CRM web vẫn thấy 1 khối = 1 dòng); khi chèn/copy/hiển thị đổi lại thành xuống dòng thật (tplText_).
  function tplLines_(content) {   // TỰ ĐỦ (không gọi hàm khác) để các test/harness chỉ trích riêng hàm này vẫn chạy
    return String(content || '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean).map((x) => x.replace(/\u2028/g, '\n'));
  }
  function tplBlocks_(content) { return tplLines_(content); }
  function blocksToContent_(blocks) {
    return (blocks || []).map((b) => String(b || '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean).join('\u2028')).filter(Boolean).join('\n');
  }
  // Khối chỉ có đính kèm (không chữ) được lưu bằng 1 dòng "\u200b" để content vẫn thẳng hàng với extra.blocks; khi chèn CHỮ thì bỏ các dòng đó (chỉ bỏ dòng \u200b, KHÔNG đụng dòng trống của mẫu cũ).
  function tplText_(content) { return String(content || '').replace(/\u2028/g, '\n').split('\n').filter((l) => !/^\u200b+$/.test(l.trim())).join('\n'); }
  const TPL_ADDR_DEFAULT_ = 'Chị cho em xin địa chỉ nhận hàng (số nhà, đường, phường/xã, quận/huyện, tỉnh/thành) và số điện thoại để em lên đơn ạ 💚';
  // Đính kèm của 1 khối: { k: ''|'address', i: [url ảnh], f: [{n,u,m}] } — luôn trả bản sao đã chuẩn hoá (an toàn với dữ liệu thiếu/hỏng).
  function _tplMeta_(x) {
    x = x || {};
    return { k: x.k === 'address' ? 'address' : '',
      i: (Array.isArray(x.i) ? x.i : []).map((u) => String(u || '')).filter(Boolean).slice(0, 4),
      f: (Array.isArray(x.f) ? x.f : []).map((f) => ({ n: String((f && f.n) || ''), u: String((f && f.u) || ''), m: String((f && f.m) || '') })).filter((f) => f.u).slice(0, 6) };
  }
  // Biến trong mẫu: {tên khách} (thiếu tên → "anh/chị"), {sđt}, {tên CS} (thiếu dữ liệu → GIỮ NGUYÊN biến để CS thấy và sửa trước khi gửi).
  function tplFill_(text, c) {
    c = c || {};
    const name = String(c.name || '').trim(), phone = String(c.phone || '').trim(), cs = String(c.cs || '').trim();
    return String(text || '')
      .replace(/\{\s*(?:tên khách|ten khach|tên|ten)\s*\}/gi, () => name || 'anh/chị')
      .replace(/\{\s*(?:sđt|sdt|số điện thoại|so dien thoai)\s*\}/gi, (m) => phone || m)
      .replace(/\{\s*(?:tên cs|ten cs|cs)\s*\}/gi, (m) => cs || m);
  }
  function tplLeftVars_(text) { return String(text || '').match(/\{\s*(?:sđt|sdt|số điện thoại|so dien thoai|tên cs|ten cs|cs)\s*\}/gi) || []; }
  // Tệp đính kèm của các khối idxs (đúng thứ tự khối): [{u,n,m,img}]
  function tplBlockFiles_(t, idxs) {
    const bl = (t && t.extra && Array.isArray(t.extra.blocks)) ? t.extra.blocks : [], out = [];
    (idxs || []).forEach((i) => { const m = _tplMeta_(bl[i]); m.i.forEach((u, j) => out.push({ u, n: 'anh-' + (i + 1) + '-' + (j + 1), m: 'image/jpeg', img: true })); m.f.forEach((f) => out.push({ u: f.u, n: f.n, m: f.m, img: false })); });
    return out;
  }
  // Huy hiệu đính kèm (ảnh/audio/tệp) của các khối idxs; rỗng nếu không có
  function tplAttBadge_(t, idxs) {
    const fs = tplBlockFiles_(t, idxs); if (!fs.length) return '';
    const ni = fs.filter((x) => x.img).length, na = fs.filter((x) => !x.img && /^audio\//i.test(x.m)).length, nf = fs.length - ni - na;
    return ' <span class="pk-tpl-att">' + [ni ? '🖼 ' + ni : '', na ? '🎙 ' + na : '', nf ? '📎 ' + nf : ''].filter(Boolean).join(' · ') + '</span>';
  }

  function renderMsgTemplateRows_() {
    const box = panelEl.querySelector('#pk-tpl-result');
    if (!box) return;
    const gF = (panelEl.querySelector('#pk-tpl-group') || {}).value || '';
    const pool = gF ? _msgTemplates.filter((t) => (gF === '__none__' ? !t.nhom : t.nhom === gF)) : _msgTemplates;
    const rows = rankMsgTemplates_(pool, panelEl.querySelector('#pk-tpl-q').value || '').slice(0, 40);
    if (!rows.length) {
      box.innerHTML = `<div class="pk-price-loading">${_msgTemplates.length ? 'Không tìm thấy mẫu phù hợp. Thử tên sản phẩm ngắn hơn, hoặc bấm ➕ để đề xuất mẫu mới.' : 'Chưa có mẫu nào được duyệt — admin/quản lý thêm mẫu trên CRM (tab "Zalo AI"), hoặc bấm ➕ để đề xuất.'}</div>`;
      return;
    }
    box.innerHTML = rows.map((t) => {
      const chips = (t.nhom ? `<span class="pk-price-field" title="${t.nhomAuto ? 'Hệ thống tự phân loại theo tên sản phẩm / nội dung' : 'Nhóm sản phẩm do người soạn chọn'}">🗂 ${escapeHtml(t.nhom)}${t.nhomAuto ? ' · tự phân loại' : ''}</span> ` : '') + String(t.product || '').split(/[,;|\n]/).map((x) => x.trim()).filter(Boolean).map((p) => `<span class="pk-price-field">📦 ${escapeHtml(p)}</span>`).join(' ')
        + (t.topic ? ` <span class="pk-price-field">💬 ${escapeHtml(t.topic)}</span>` : '')
        + String(t.tags || '').split(',').map((x) => x.trim()).filter(Boolean).map((tg) => ` <span class="pk-price-field">#${escapeHtml(tg)}</span>`).join('');
      const _tx = tplText_(t.content); const _allIdx = tplLines_(t.content).map((_, i) => i); const _attB = tplAttBadge_(t, _allIdx); const preview = _tx.trim() ? (_tx.length > 160 ? _tx.slice(0, 160) + '…' : _tx) : (_attB ? '(chỉ có đính kèm)' : _tx);
      const mine = isMyOpenTpl_(t);
      const others = !mine && t.status === 'pending';   // 21/10/2026: CS xem duoc ca mau CHUA DUYET cua nguoi khac (tham khao) — AI chi hoc mau DA DUYET
      const badge = others ? `<div style="color:#92400e;font-size:11px">⏳ Chưa duyệt${t.createdBy ? ' — ' + escapeHtml(t.createdBy) + ' đề xuất' : ''} (tham khảo, chờ admin duyệt)</div>` : !mine ? '' : (t.status === 'rejected'
        ? `<div style="color:#991b1b;font-size:11px">❌ Bị từ chối${t.rejectReason ? ': ' + escapeHtml(t.rejectReason) : ''} — sửa lại để gửi duyệt lại</div>`
        : '<div style="color:#92400e;font-size:11px">⏳ Chờ quản lý duyệt — chưa dùng được cho người khác</div>');
      return `<div class="pk-price-item pk-ai-suggestion-item" data-tid="${escapeHtml(t.id)}" title="Bấm để chèn vào ô trả lời">` +
        `<div class="pk-ctkm-title">${escapeHtml(t.title)}</div>` + badge +
        `<div>${escapeHtml(preview)}${_attB}</div>` +
        (chips ? `<div style="margin-top:3px">${chips}</div>` : '') +
        `<div class="pk-tpl-acts"><button type="button" class="pk-btn-outline" data-cid="${escapeHtml(t.id)}" title="Copy nguyên cả mẫu (cả đoạn dài)">📋 Copy cả câu</button>` +
        `<button type="button" class="pk-btn-outline" data-iid="${escapeHtml(t.id)}" title="Chèn nguyên cả mẫu vào ô chat">➡ Chèn cả câu</button>` +
        (tplLines_(t.content).length > 1 ? `<button type="button" class="pk-btn-outline" data-ltog="${escapeHtml(t.id)}" title="Tách mỗi dòng thành 1 tin nhắn riêng">📑 Từng đoạn (${tplLines_(t.content).length})</button>` : '') +
        (mine ? `<button type="button" class="pk-btn-outline" data-eid="${escapeHtml(t.id)}">✏️ Sửa</button><button type="button" class="pk-btn-outline" data-did="${escapeHtml(t.id)}">🗑 Xoá</button>` : '') +
        `</div>` +
        (tplLines_(t.content).length > 1 ? `<div class="pk-tpl-lines" data-lbox="${escapeHtml(t.id)}" style="display:none">` + tplLines_(t.content).map((ln, k) =>
          `<div class="pk-tpl-line"><span class="pk-tpl-line-txt">${/^\u200b+$/.test(ln.trim()) ? '(chỉ có đính kèm)' : escapeHtml(ln)}${tplAttBadge_(t, [k])}</span>` +
          `<button type="button" class="pk-btn-outline" data-lc="${escapeHtml(t.id)}|${k}" title="Copy đoạn này (1 tin nhắn)">📋 Copy đoạn</button>` +
          `<button type="button" class="pk-btn-outline" data-li="${escapeHtml(t.id)}|${k}" title="Đưa đoạn này vào ô chat">➡ Chèn</button></div>`).join('') + `</div>` : '') +
        `</div>`;
    }).join('');
    box.querySelectorAll('[data-tid]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button') || e.target.closest('.pk-tpl-lines')) return; // bam nut / vung tung doan thi khong chen ca mau vao o tra loi
        const t = _msgTemplates.find((x) => x.id === el.dataset.tid);
        if (t) tplInsert_(t); // chu + bien + tep dinh kem; chen chu van qua insertReply (contenteditable lan textarea)
      });
    });
    const flashBtn_ = (b, txt) => { const old = b.textContent; b.textContent = txt; setTimeout(() => { b.textContent = old; }, 1200); };
    const copyBtn_ = (b, text) => navigator.clipboard.writeText(text).then(() => flashBtn_(b, '✅ Đã copy')).catch(() => setStatus('Không copy được — bấm vào thẻ để chèn thẳng vào ô trả lời.'));
    const lineOf_ = (key) => { const [id, k] = String(key).split('|'); const t = _msgTemplates.find((x) => x.id === id); return t ? tplOut_(tplLines_(t.content)[Number(k)] || '') : ''; };
    box.querySelectorAll('[data-cid]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = _msgTemplates.find((x) => x.id === b.dataset.cid);
      if (t) copyBtn_(b, tplOut_(t.content));   // Copy CA CAU (da thay bien): giu nguyen xuong dong, dan duoc ca doan dai
    }));
    box.querySelectorAll('[data-iid]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = _msgTemplates.find((x) => x.id === b.dataset.iid);
      if (t) { tplInsert_(t); flashBtn_(b, '✅ Đã chèn'); }
    }));
    box.querySelectorAll('[data-ltog]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const lb = box.querySelector(`[data-lbox="${CSS.escape(b.dataset.ltog)}"]`);
      if (lb) lb.style.display = lb.style.display === 'none' ? '' : 'none';
    }));
    box.querySelectorAll('[data-lc]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const ln = lineOf_(b.dataset.lc); if (ln) copyBtn_(b, ln); }));   // Copy chỉ gồm CHỮ (đính kèm dùng nút Chèn)
    box.querySelectorAll('[data-li]').forEach((b) => b.addEventListener('click', (e) => { e.stopPropagation(); const [lid, lk] = String(b.dataset.li).split('|'), lt = _msgTemplates.find((x) => x.id === lid); if (lt && (lineOf_(b.dataset.li) || tplBlockFiles_(lt, [Number(lk)]).length)) { tplInsert_(lt, Number(lk)); flashBtn_(b, '✅ Đã chèn'); } }));
    box.querySelectorAll('[data-eid]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      openTplForm_(_msgTemplates.find((x) => x.id === b.dataset.eid) || null);
    }));
    box.querySelectorAll('[data-did]').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = _msgTemplates.find((x) => x.id === b.dataset.did);
      if (!t || !confirm('Xoá mẫu đề xuất "' + t.title + '"?')) return;
      b.disabled = true;
      safeSendMessage_({ type: 'DELETE_MESSAGE_TEMPLATE', payload: { id: t.id, createdBy: settings.csName || '' } }, (resp) => {
        if (resp?.ok) { setStatus('Đã xoá mẫu.'); loadMsgTemplates_(); }
        else { b.disabled = false; setStatus(resp?.error || PK_API_ERR); }   // Pancake: KHONG them tien to 'Loi ...:' truoc loi API (test-pancake-apierr)
      });
    }));
  }

  // Danh muc san pham (cot Nhom SP / Ten SP bang gia DANH_MUC) cho form "Tao mau luu san": dung CHUNG cache voi "Tim anh san pham" (_imgFlatItems).
  // Loi tai KHONG lam hong form (van go tay duoc) va KHONG khoa tab tim anh (de null de tab do tu tai lai).
  function ensureTplCatalog_(cb) {
    if (_imgFlatItems !== null) { cb(); return; }
    if (_imgFlatLoading) { setTimeout(() => ensureTplCatalog_(cb), 400); return; }
    _imgFlatLoading = true;
    safeSendMessage_({ type: 'GET_PRODUCT_IMAGE_FLAT' }, (resp) => {
      _imgFlatLoading = false;
      if (resp?.ok) _imgFlatItems = resp.data.items || [];
      cb();
    });
  }

  // Form "TAO MAU LUU SAN" (Duyen 21/10/2026): CS chon NHOM SP (co san o bang gia) va/hoac go TEN SP (co goi y; AI tu nhan nhom khi ten khop bang gia),
  // roi them mau cau tu van — moi dong = 1 tin nhan. Mau cua CS luon o trang thai "Cho duyet" (admin duyet tren CRM); AI CHI hoc mau DA DUYET.
  // Extension khong co tai khoan dang nhap nen KHONG duyet/sua mau da duyet tai day (server cung chan).
  function openTplForm_(t) {
    const host = panelEl.querySelector('#pk-tpl-form');
    if (!settings.csName) {
      // 13/11/2026 (Duyen bao: bam "Tao mau luu san" khong thay gi): chua chon CS thi thong bao chi ghi vao #pk-ai-status — dong trang thai nam cuoi panel, xa muc Mau tu van nen CS KHONG THAY.
      // Nay hien ngay trong khung mau + tu keo toi o "CS dang dung" va to sang de chon.
      const msg = 'Chọn tên CS của bạn trước (ô "CS đang dùng" ở đầu panel) rồi bấm lại ➕ Tạo mẫu lưu sẵn.';
      setStatus(msg);
      host.innerHTML = '<div class="pk-tpl-form-box" style="border-color:#f59e0b;background:#fffbeb"><div class="pk-tpl-form-title">⚠️ Chưa chọn CS</div>' +
        '<div style="font-size:12px;margin-bottom:6px">' + msg + '</div>' +
        '<button type="button" class="pk-btn-outline" id="pk-tpl-goto-cs">👤 Chọn CS ngay</button></div>';
      const goCs = () => {
        const el = panelEl.querySelector('#pk-cs-search');
        if (!el) return;
        if (el.scrollIntoView) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
        if (el.focus) el.focus();
        const old = el.style.outline; el.style.outline = '2px solid #f59e0b';
        setTimeout(() => { el.style.outline = old; }, 2500);
      };
      host.querySelector('#pk-tpl-goto-cs').addEventListener('click', goCs);
      goCs();
      return;
    }
    // 05/12/2026 (Duyên: "tạo mẫu tin nhắn phải hiện cửa sổ y như Pancake chính, không phải form như hiện tại"): CỬA SỔ NỔI "Tạo/Sửa câu trả lời nhanh" —
    // nhiều khối "Nội dung 1, 2…" nền xám (kéo ⋮⋮ đổi thứ tự, ▾ thu gọn, 🗑 xoá, ＋ Thêm nội dung). Mỗi khối = 1 tin nhắn (có thể nhiều dòng). Lưu vào CÙNG kho mẫu:
    // content = các khối cách nhau 1 DÒNG TRỐNG (nơi cũ coi dòng trống là bỏ qua nên mẫu cũ/CRM web vẫn đọc được; xem tplBlocks_).
    host.innerHTML = '';
    const oldOvl = document.getElementById('pk-tplm-ovl'); if (oldOvl) { if (oldOvl._off) oldOvl._off(); oldOvl.remove(); }
    const ovl = document.createElement('div');
    ovl.id = 'pk-tplm-ovl'; ovl.className = 'pk-tplm-ovl';
    ovl.innerHTML = `
      <div class="pk-tplm" role="dialog" aria-modal="true" aria-label="${t ? 'Sửa câu trả lời nhanh' : 'Tạo câu trả lời nhanh'}">
        <div class="pk-tplm-head"><span class="pk-tplm-title">${t ? 'Sửa câu trả lời nhanh' : 'Tạo câu trả lời nhanh'}${t && t.abbr ? ' <b>' + escapeHtml(t.abbr) + '</b>' : ''}</span><button type="button" class="pk-tplm-x" id="pk-tplm-x" aria-label="Đóng">✕</button></div>
        <div class="pk-tplm-body">
          <div class="pk-tplm-note">Mẫu của bạn ở trạng thái <b>Chờ duyệt</b> (admin đăng nhập ở Cài đặt extension thì dùng được ngay); AI chỉ học sau khi admin duyệt.</div>
          <div class="pk-tplm-grid">
            <label class="pk-tplm-f"><span>Viết tắt (phím tắt, 1 từ)</span><input type="text" id="pk-tplm-abbr" placeholder="vd: vongngocbich" autocomplete="off" /></label>
            <label class="pk-tplm-f"><span>Tiêu đề mẫu</span><input type="text" id="pk-tplm-title" placeholder="Bỏ trống = tự đặt theo sản phẩm + tình huống" autocomplete="off" /></label>
            <label class="pk-tplm-f"><span>Nhóm sản phẩm</span><input type="text" id="pk-tplm-nhom" list="pk-tplm-nhom-dl" placeholder="Chọn từ bảng giá hoặc gõ" autocomplete="off" /></label>
            <label class="pk-tplm-f"><span>Tên sản phẩm (cách nhau dấu phẩy)</span><input type="text" id="pk-tplm-product" list="pk-tplm-prod-dl" placeholder="VD: Nhẫn vàng, Lắc tay" autocomplete="off" /></label>
            <label class="pk-tplm-f"><span>Tình huống</span><input type="text" id="pk-tplm-topic" placeholder="VD: Khách hỏi giá" autocomplete="off" /></label>
            <label class="pk-tplm-f"><span>Tag (cách nhau dấu phẩy)</span><input type="text" id="pk-tplm-tags" placeholder="VD: chào hỏi, bảo hành" autocomplete="off" /></label>
          </div>
          <datalist id="pk-tplm-nhom-dl"></datalist><datalist id="pk-tplm-prod-dl"></datalist>
          <div id="pk-tplm-hint" class="pk-tplm-hint"></div>
          <div id="pk-tplm-blocks"></div>
          <div class="pk-tplm-addrow"><button type="button" class="pk-tplm-dashed" id="pk-tplm-addblk">＋ Thêm nội dung</button><button type="button" class="pk-tplm-dashed" id="pk-tplm-addaddr">📍 Thêm yêu cầu địa chỉ</button></div>
          <div id="pk-tplm-err" class="pk-tplm-err" role="alert"></div>
        </div>
        <div class="pk-tplm-foot"><button type="button" class="pk-tplm-btn" id="pk-tplm-cancel">Huỷ</button><button type="button" class="pk-tplm-btn primary" id="pk-tplm-save">Lưu mẫu (chờ duyệt)</button></div>
        <input type="file" id="pk-tplm-in-img" accept="image/jpeg,image/png,image/webp,image/gif" multiple hidden />
        <input type="file" id="pk-tplm-in-file" accept=".pdf,.zip,.doc,.docx,.xls,.xlsx,application/pdf" multiple hidden />
        <input type="file" id="pk-tplm-in-aud" accept="audio/*,.aac,.m4a,.mp3,.wav,.ogg" multiple hidden />
      </div>`;
    document.body.appendChild(ovl);
    const $ = (id) => ovl.querySelector(id);
    $('#pk-tplm-nhom').value = (t && t.nhom && !t.nhomAuto) ? t.nhom : '';   // nhom tu phan loai (server) KHONG dien san: de trong = tiep tuc tu phan loai
    $('#pk-tplm-product').value = t ? (t.product || '') : '';
    $('#pk-tplm-topic').value = t ? (t.topic || '') : '';
    $('#pk-tplm-title').value = t ? t.title : '';
    $('#pk-tplm-tags').value = t ? (t.tags || '') : '';
    $('#pk-tplm-abbr').value = t ? (t.abbr || '') : '';
    // Mỗi khối = { id (ổn định khi kéo/xoá), text, m: đính kèm }; khối thứ N ↔ dòng thứ N của content ↔ extra.blocks[N].
    let uid = 0;
    const exB = (t && t.extra && Array.isArray(t.extra.blocks)) ? t.extra.blocks : [];
    let B = tplBlocks_(t ? t.content : '').map((x, i) => ({ id: ++uid, text: x.replace(/\u200b/g, ''), m: _tplMeta_(exB[i]) }));
    if (!B.length) B = [{ id: ++uid, text: '', m: _tplMeta_() }];
    const collapsed = {}, pend = {}, prev = {};   // pend[id] = [{n,k}] đang tải lên; prev[url] = xem trước cục bộ
    let dirty = false, dragFrom = -1, upN = 0;
    const errBox = (m) => { $('#pk-tplm-err').textContent = m || ''; if (m) $('#pk-tplm-err').scrollIntoView?.({ block: 'nearest' }); };
    const grow = (ta) => { ta.style.height = 'auto'; ta.style.height = Math.min(Math.max(ta.scrollHeight, 78), 360) + 'px'; };
    const isAud = (m) => /^audio\//i.test(m || '');
    const attHtml = (b, i) => {
      const th = b.m.i.map((u, j) => `<div class="pk-tplm-th"><img alt="" src="${escapeHtml(prev[u] || u)}" /><button type="button" class="pk-tplm-rm" data-rm="${i}:i:${j}" title="Gỡ ảnh">✕</button></div>`).join('');
      const ch = b.m.f.map((f, j) => `<div class="pk-tplm-chip"><span class="pk-tplm-chip-ic">${isAud(f.m) ? '🎙' : '📎'}</span><span class="pk-tplm-chip-t"><b>${escapeHtml(f.n || 'tệp')}</b><small>${isAud(f.m) ? 'Audio' : 'Tệp đính kèm'}</small></span><button type="button" class="pk-tplm-rm" data-rm="${i}:f:${j}" title="Gỡ tệp">✕</button></div>`).join('');
      const pd = (pend[b.id] || []).map((p) => `<div class="pk-tplm-chip is-pend"><span class="pk-tplm-chip-ic">⏳</span><span class="pk-tplm-chip-t"><b>${escapeHtml(p.n)}</b><small>Đang tải lên…</small></span></div>`).join('');
      return (th || ch || pd) ? `<div class="pk-tplm-atts">${th ? `<div class="pk-tplm-ths">${th}</div>` : ''}${ch}${pd}</div>` : '';
    };
    const badge = (n) => (n ? `<i class="pk-tplm-badge">${n}</i>` : '');
    const renderBlocks = () => {
      const box = $('#pk-tplm-blocks');
      box.innerHTML = B.map((b, i) => {
        const isAddr = b.m.k === 'address', col = !!collapsed[b.id];
        const nAud = b.m.f.filter((f) => isAud(f.m)).length, nFile = b.m.f.length - nAud;
        return `
        <div class="pk-tplm-blk${col ? ' is-collapsed' : ''}${isAddr ? ' is-addr' : ''}" data-i="${i}">
          <div class="pk-tplm-blk-h">
            <span class="pk-tplm-grip" draggable="true" data-grip="${i}" title="Kéo để đổi thứ tự">⋮⋮</span>
            <button type="button" class="pk-tplm-chev" data-chev="${i}" title="Thu gọn / mở rộng">${col ? '▸' : '▾'}</button>
            <span class="pk-tplm-blk-t">${isAddr ? '📍 Yêu cầu địa chỉ' : 'Nội dung ' + (i + 1)}${col && b.text.trim() ? ' — ' + escapeHtml(b.text.trim().split('\n')[0].slice(0, 50)) : ''}</span>
            ${B.length > 1 ? `<button type="button" class="pk-tplm-del" data-del="${i}" title="Xoá nội dung này">🗑</button>` : ''}
          </div>
          <div class="pk-tplm-blk-b">
            <textarea data-ta="${i}" rows="3" placeholder="${isAddr ? 'Câu xin địa chỉ gửi cho khách…' : 'Nhập nội dung tin nhắn…'}"></textarea>
            <div class="pk-tplm-tools">
              <button type="button" class="pk-tplm-tool" data-tool="img" data-i="${i}" title="Thêm ảnh (tối đa 4)">🖼${badge(b.m.i.length)}</button>
              <button type="button" class="pk-tplm-tool" data-tool="file" data-i="${i}" title="Đính kèm tệp (PDF, Word, Excel, zip)">📎${badge(nFile)}</button>
              <button type="button" class="pk-tplm-tool" data-tool="aud" data-i="${i}" title="Thêm audio (.aac, .m4a, .mp3…)">🎙${badge(nAud)}</button>
              <button type="button" class="pk-tplm-tool" data-tool="var" data-i="${i}" title="Chèn biến: tên khách, SĐT, tên CS">{ }</button>
              <span class="pk-tplm-cnt" data-cnt="${i}"></span>
            </div>
          </div>
          ${attHtml(b, i)}
        </div>`;
      }).join('');
      box.querySelectorAll('textarea[data-ta]').forEach((ta) => {
        const i = Number(ta.dataset.ta); ta.value = B[i].text; grow(ta);
        const cnt = box.querySelector(`[data-cnt="${i}"]`); if (cnt) cnt.textContent = ta.value.length ? ta.value.length + ' ký tự' : '';
      });
      $('#pk-tplm-addaddr').disabled = B.some((b) => b.m.k === 'address');
    };
    const bx = $('#pk-tplm-blocks');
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
          const data = await new Promise((res, rej) => safeSendMessage_({ type: 'UPLOAD_TEMPLATE_FILE', payload: { base64, name: pr.name, mime: pr.mime || mime } }, (resp) => (resp && resp.ok && resp.data && resp.data.url ? res(resp.data) : rej(new Error((resp && resp.error) || PK_API_ERR)))));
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
    const pickInput = { img: '#pk-tplm-in-img', file: '#pk-tplm-in-file', aud: '#pk-tplm-in-aud' };
    let pickId = 0;
    Object.keys(pickInput).forEach((k) => $(pickInput[k]).addEventListener('change', (e) => { const inp = e.target, id = pickId; const list = Array.from(inp.files || []); inp.value = ''; addFiles(id, k === 'img' ? 'img' : 'file', list); }));
    // ── Biến { }: chèn tại con trỏ; khi CS chèn mẫu vào chat sẽ thay bằng dữ liệu khách đang mở
    const VARS = ['{tên khách}', '{sđt}', '{tên CS}'];
    const closeVarMenu = () => { const m = ovl.querySelector('.pk-tplm-varmenu'); if (m) m.remove(); };
    const openVarMenu = (btn, i) => {
      closeVarMenu();
      const menu = document.createElement('div'); menu.className = 'pk-tplm-varmenu';
      menu.innerHTML = VARS.map((v) => `<button type="button" data-var="${escapeHtml(v)}">${escapeHtml(v)}</button>`).join('');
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
    ovl.addEventListener('click', (e) => { if (!(e.target.closest && (e.target.closest('.pk-tplm-varmenu') || e.target.closest('[data-tool="var"]')))) closeVarMenu(); });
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
    bx.addEventListener('error', (e) => { const im = e.target; if (im && im.tagName === 'IMG') { const sp = document.createElement('span'); sp.className = 'pk-tplm-th-x'; sp.textContent = '🖼'; im.replaceWith(sp); } }, true);
    // Kéo thả đổi thứ tự khối (kéo ⋮⋮)
    bx.addEventListener('dragstart', (e) => { const g = e.target.closest && e.target.closest('[data-grip]'); if (!g) return; dragFrom = Number(g.dataset.grip); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', String(dragFrom)); } catch (_) {} });
    bx.addEventListener('dragover', (e) => { if (dragFrom < 0) return; const b = e.target.closest && e.target.closest('.pk-tplm-blk'); if (!b) return; e.preventDefault(); bx.querySelectorAll('.pk-tplm-blk').forEach((x) => x.classList.toggle('is-over', x === b && Number(b.dataset.i) !== dragFrom)); });
    bx.addEventListener('drop', (e) => {
      if (dragFrom < 0) return; const b = e.target.closest && e.target.closest('.pk-tplm-blk'); if (!b) return; e.preventDefault();
      const to = Number(b.dataset.i), from = dragFrom; dragFrom = -1;
      if (to !== from) { const [m] = B.splice(from, 1); B.splice(to, 0, m); dirty = true; }
      renderBlocks();
    });
    bx.addEventListener('dragend', () => { dragFrom = -1; bx.querySelectorAll('.pk-tplm-blk.is-over').forEach((x) => x.classList.remove('is-over')); });
    $('#pk-tplm-addblk').addEventListener('click', () => { B.push({ id: ++uid, text: '', m: _tplMeta_() }); dirty = true; renderBlocks(); const ta = bx.querySelector(`textarea[data-ta="${B.length - 1}"]`); if (ta) { ta.focus(); ta.scrollIntoView?.({ block: 'nearest' }); } });
    $('#pk-tplm-addaddr').addEventListener('click', () => {
      if (B.some((b) => b.m.k === 'address')) { errBox('Mỗi mẫu chỉ có 1 yêu cầu địa chỉ.'); return; }
      B.push({ id: ++uid, text: TPL_ADDR_DEFAULT_, m: _tplMeta_({ k: 'address' }) }); dirty = true; renderBlocks(); errBox('');
      const ta = bx.querySelector(`textarea[data-ta="${B.length - 1}"]`); if (ta) ta.scrollIntoView?.({ block: 'nearest' });
    });
    renderBlocks();

    const close = (force) => {
      if (!force && (dirty || upN > 0) && !confirm('Bỏ nội dung đang soạn?')) return;
      document.removeEventListener('keydown', onKey, true); ovl.remove();
    };
    const onKey = (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(false); } };
    document.addEventListener('keydown', onKey, true); ovl._off = () => document.removeEventListener('keydown', onKey, true);
    $('#pk-tplm-x').addEventListener('click', () => close(false));
    $('#pk-tplm-cancel').addEventListener('click', () => close(false));
    ['#pk-tplm-abbr', '#pk-tplm-title', '#pk-tplm-nhom', '#pk-tplm-product', '#pk-tplm-topic', '#pk-tplm-tags'].forEach((id) => $(id).addEventListener('input', () => { dirty = true; errBox(''); }));

    // Goi y nhom / ten SP tu bang gia + tu nhan nhom khi ten SP khop
    const fillLists = () => {
      const items = _imgFlatItems || [];
      const nhomVal = $('#pk-tplm-nhom').value.trim();
      const groups = [...new Set(items.map((it) => it.n).filter(Boolean))].sort(_vnSort_);
      $('#pk-tplm-nhom-dl').innerHTML = groups.map((g) => `<option value="${escapeHtml(g)}"></option>`).join('');
      const pool = nhomVal && groups.indexOf(nhomVal) >= 0 ? items.filter((it) => it.n === nhomVal) : items;
      const nm = {}; pool.forEach((it) => _itemNames_(it).forEach((n) => { const f = _fold_(n); if (!nm[f]) nm[f] = n; }));
      $('#pk-tplm-prod-dl').innerHTML = Object.keys(nm).map((f) => nm[f]).sort(_vnSort_).slice(0, 400).map((n) => `<option value="${escapeHtml(n)}"></option>`).join('');
    };
    const detectGroup = () => {
      const items = _imgFlatItems || [];
      if (!items.length) return;
      const toks = $('#pk-tplm-product').value.split(/[,;|\n]/).map((x) => _fold_(x)).filter(Boolean);
      if (!toks.length) { $('#pk-tplm-hint').textContent = ''; return; }
      const found = new Set(); let matched = 0;
      toks.forEach((tk) => { const g = items.filter((it) => _itemNames_(it).some((n) => _fold_(n) === tk)).map((it) => it.n).filter(Boolean); if (g.length) matched++; g.forEach((x) => found.add(x)); });
      const gs = [...found];
      const cur = $('#pk-tplm-nhom').value.trim();
      if (gs.length === 1 && !cur) { $('#pk-tplm-nhom').value = gs[0]; $('#pk-tplm-hint').textContent = '🤖 Đã tự nhận nhóm: ' + gs[0]; }
      else if (gs.length > 1 && !cur) $('#pk-tplm-hint').textContent = '🤖 Sản phẩm thuộc nhiều nhóm (' + gs.slice(0, 3).join(', ') + ') — chọn nhóm ở ô trên nếu muốn.';
      else if (!matched) $('#pk-tplm-hint').textContent = 'Tên này chưa có trong bảng giá — vẫn lưu được, AI sẽ nhận diện theo tên bạn gõ.';
      else $('#pk-tplm-hint').textContent = '';
    };
    ensureTplCatalog_(() => { if (!document.body.contains(ovl)) return; fillLists(); detectGroup(); });
    $('#pk-tplm-nhom').addEventListener('input', fillLists);
    $('#pk-tplm-product').addEventListener('input', detectGroup);
    $('#pk-tplm-product').addEventListener('change', detectGroup);

    $('#pk-tplm-save').addEventListener('click', () => {
      const nhom = $('#pk-tplm-nhom').value.trim(), product = $('#pk-tplm-product').value.trim(), topic = $('#pk-tplm-topic').value.trim();
      const abbr = $('#pk-tplm-abbr').value.trim();
      if (upN > 0) { errBox('Đang tải tệp lên — đợi xong rồi bấm Lưu.'); return; }
      // Khối rỗng (không chữ, không đính kèm) bỏ; khối CHỈ có đính kèm lưu bằng 1 dòng "\u200b" để content thẳng hàng với extra.blocks
      const outB = [], outM = [];
      B.forEach((b) => {
        const txt = String(b.text || '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
        const has = b.m.i.length > 0 || b.m.f.length > 0;
        if (!txt && !has) return;
        outB.push(txt || '\u200b'); outM.push(b.m);
      });
      const content = blocksToContent_(outB);
      if (!content) { errBox('Cần nhập nội dung ở ít nhất 1 khối "Nội dung" (hoặc đính kèm ảnh/tệp).'); return; }
      if (/\s/.test(abbr)) { errBox('Viết tắt phải là 1 từ, không có khoảng trắng.'); $('#pk-tplm-abbr').focus(); return; }
      if (!nhom && !product && !topic) { errBox('Chọn nhóm sản phẩm, gõ tên sản phẩm hoặc nhập tình huống để AI biết mẫu này dùng cho đâu.'); return; }
      const title = $('#pk-tplm-title').value.trim() || ((product || nhom || 'Mẫu tư vấn') + (topic ? ' — ' + topic : ''));
      const extra = { blocks: outM.map((m) => ({ k: m.k, i: m.i.slice(), f: m.f.map((f) => ({ n: f.n, u: f.u, m: f.m })) })) };
      const btn = $('#pk-tplm-save');
      btn.disabled = true; btn.innerText = 'Đang lưu...';
      safeSendMessage_({ type: 'SAVE_MESSAGE_TEMPLATE', payload: {
        id: t ? t.id : '', title, content, tags: $('#pk-tplm-tags').value.trim(),
        product, nhom, topic, abbr, extra, createdBy: settings.csName || ''
      } }, (resp) => {
        // Server tra status: 'approved' khi admin da dang nhap o Cai dat extension (kem token) -> dung duoc ngay; con lai 'pending' (cho admin duyet).
        if (resp?.ok) { close(true); setStatus(resp.data && resp.data.status === 'approved' ? 'Đã lưu mẫu — dùng được ngay (admin không cần duyệt).' : 'Đã lưu mẫu (chờ duyệt) — admin duyệt xong AI mới học và mọi người dùng như mẫu chuẩn.'); loadMsgTemplates_(); }
        else { btn.disabled = false; btn.innerText = 'Lưu mẫu (chờ duyệt)'; errBox(resp?.error || PK_API_ERR); }
      });
    });
    setTimeout(() => { const ta = bx.querySelector('textarea[data-ta="0"]'); if (ta && !t) ta.focus(); else $('#pk-tplm-abbr').focus(); }, 30);
  }

  // ── TÌM ẢNH SẢN PHẨM (cột "Link ảnh sản phẩm" trong DANH_MUC) — dùng LẠI y hệt logic thu hẹp
  // dần của "Soạn đơn" (Nhóm SP -> Tên SP -> Kiểu/Size -> Chất liệu, đều CÓ THỂ BỎ TRỐNG) để tìm
  // đúng dòng/biến thể trước khi lấy ảnh — thay vì chỉ gõ tên rồi đoán dòng khớp nhất như trước
  // (dễ nhầm khi 1 sản phẩm có nhiều Size/Chất liệu, mỗi biến thể có thể có ảnh khác nhau).
  // Theo yêu cầu Duyên 30/09/2026.
  let _imgFlatItems = null;   // null = chưa tải; [] = tải rồi nhưng rỗng
  let _imgFlatLoading = false;
  let _imgLiveTimer = null;
  const _imgBldBlank_ = () => ({ q: '', nhom: '', ten: '', size: '', cl: '', cl2: '', mau: '' });
  let _imgBld = _imgBldBlank_();
  // TÍCH CHỌN + CHÈN ẢNH (2026-12-09, Duyên: "tìm xong có nốt tích và chèn"): mỗi ảnh kết quả có ô tích, nút "Chọn tất cả", "📤 Chèn ảnh đã chọn" dán vào ô chat (cùng cách ảnh combo / viết tắt).
  const _imgSel = new Set();    // link ảnh Drive đang được tích (giữ khi đổi bộ lọc)
  const _imgFiles = new Map();  // link → File đã tải xong (chèn không phải tải lại)
  let _imgShown = [];           // link của các ảnh đang hiện (theo thứ tự trên màn hình)

  function initImgSearch_() {
    const host = panelEl.querySelector('#pk-img-body');
    if (!host.dataset.ready) {
      host.dataset.ready = '1';
      host.querySelector('#pk-img-q').addEventListener('input', (e) => {
        _imgBld = Object.assign(_imgBldBlank_(), { q: e.target.value }); // đổi từ khoá → chọn lại từ đầu
        clearTimeout(_imgLiveTimer);
        _imgLiveTimer = setTimeout(renderImgDyn_, 120);
      });
    }
    if (_imgFlatItems === null && !_imgFlatLoading) loadImgFlat_();
    renderImgDyn_();
  }

  function loadImgFlat_() {
    _imgFlatLoading = true;
    const dyn = panelEl.querySelector('#pk-img-dyn');
    if (dyn) dyn.innerHTML = '<div class="pk-price-loading">Đang tải danh mục sản phẩm...</div>';
    safeSendMessage_({ type: 'GET_PRODUCT_IMAGE_FLAT' }, (resp) => {
      _imgFlatLoading = false;
      if (resp?.ok) {
        _imgFlatItems = resp.data.items || [];
      } else {
        _imgFlatItems = [];
        if (dyn) dyn.innerHTML = `<div class="pk-price-loading">${escapeHtml(resp?.error || PK_API_ERR)}</div>`;
        return;
      }
      renderImgDyn_();
    });
  }

  // Khối "📚 Thư viện sản phẩm" (ai-thuvien.js): vẽ theo tên sản phẩm đang chọn, SAU khi renderImgDyn_ chốt xong lựa chọn.
  const _pkPlibCall_ = (type, payload) => new Promise((resolve, reject) => safeSendMessage_({ type, payload }, (resp) => {
    if (resp?.ok) resolve(resp.data); else reject(new Error(resp?.error || PK_API_ERR));
  }));
  const _pkPlibApi_ = {
    product: (q) => _pkPlibCall_('GET_PLIB_PRODUCT', { q }),
    image: (id, w) => _pkPlibCall_('GET_PLIB_IMAGE', { id, w }),
    insert: (files) => _pkPasteFiles_(files),   // chèn ảnh đã tích vào ô chat (ai-thuvien.js)
  };
  function syncImgLib_() {
    AiPlib.show(panelEl.querySelector('#pk-img-lib'), AiPlib.pairs(_imgFlatItems || [], _imgBld.ten), _pkPlibApi_);
  }

  function renderImgDyn_() {
    if (typeof AiPlib !== 'undefined') Promise.resolve().then(syncImgLib_);
    const dyn = panelEl.querySelector('#pk-img-dyn');
    if (!dyn || _imgFlatLoading) return; // dang co thong bao loading roi, khong ghi de
    const items = _imgFlatItems || [];
    if (!items.length) { dyn.innerHTML = _imgFlatItems === null ? '' : '<div class="pk-price-loading">Không tải được danh mục sản phẩm (kiểm tra lại cột Link ảnh trong DANH_MUC).</div>'; return; }

    const words = _fold_(_imgBld.q).split(' ').filter(Boolean);
    const pool0 = words.length ? items.filter((it) => { const h = _fold_(it.n + ' ' + it.t + ' ' + it.m); return words.every((w) => h.indexOf(w) !== -1); }) : items;
    if (!pool0.length) { dyn.innerHTML = '<div class="pk-price-loading">Không tìm thấy sản phẩm nào khớp.</div>'; return; }

    const opt = (v, label, sel) => `<option value="${escapeHtml(v)}"${sel ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    const row = (label, inner) => `<div class="pk-builder-row"><label>${label}</label>${inner}</div>`;
    const searchInput = (id, values, curVal, placeholder) =>
      `<input type="text" id="${id}" list="${id}-dl" autocomplete="off" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(curVal || '')}" />` +
      `<datalist id="${id}-dl">${values.map((v) => `<option value="${escapeHtml(v)}"></option>`).join('')}</datalist>`;
    let html = '';

    // 1) Nhóm sản phẩm (bỏ trống được)
    const groups = [...new Set(pool0.map((it) => it.n).filter(Boolean))].sort(_vnSort_);
    if (_imgBld.nhom && groups.indexOf(_imgBld.nhom) === -1) _imgBld.nhom = '';
    if (groups.length === 1 && !_imgBld.nhom) _imgBld.nhom = groups[0];
    if (groups.length) html += row(`Nhóm sản phẩm (${groups.length})`, searchInput('pkimg-nhom', groups, _imgBld.nhom, '— Tất cả nhóm — (gõ để tìm hoặc bấm chọn)'));
    const pool1 = _imgBld.nhom ? pool0.filter((it) => it.n === _imgBld.nhom) : pool0;

    // 2) Tên sản phẩm / tên thương mại (bỏ trống được)
    if (!words.length && !_imgBld.nhom) {
      dyn.innerHTML = html + '<div class="pk-price-loading">Gõ tên ở ô trên hoặc chọn Nhóm sản phẩm để hiện danh sách tên.</div>';
      _bindImgBuilder_(dyn); return;
    }
    const nameMap = {};
    pool1.forEach((it) => _itemNames_(it).forEach((nm) => { const f = _fold_(nm); if (!nameMap[f]) nameMap[f] = nm; }));
    const names = Object.keys(nameMap).map((f) => nameMap[f]).sort(_vnSort_);
    if (_imgBld.ten && !nameMap[_fold_(_imgBld.ten)]) _imgBld.ten = '';
    if (!_imgBld.ten && names.length === 1) _imgBld.ten = names[0];
    html += row(`Tên sản phẩm (${names.length})`, searchInput('pkimg-ten', names, _imgBld.ten, '— Tất cả — (gõ để tìm hoặc bấm chọn)'));

    let candidates = pool1;
    if (_imgBld.ten) {
      const tf = _fold_(_imgBld.ten);
      const poolT = pool1.filter((it) => _itemNames_(it).some((nm) => _fold_(nm) === tf));

      // 3) Kiểu / Size (bỏ trống được)
      const sizeVal = (it) => it.s || '__def__';
      const sizes = [...new Set(poolT.map(sizeVal))].sort(_vnSort_);
      if (_imgBld.size && sizes.indexOf(_imgBld.size) === -1) _imgBld.size = '';
      if (!_imgBld.size && sizes.length === 1) _imgBld.size = sizes[0];
      if (sizes.length > 1 || (sizes.length === 1 && sizes[0] !== '__def__')) {
        html += row(`Kiểu / Size (${sizes.length})`, `<select id="pkimg-size"><option value="">— Tất cả — (bỏ trống nếu không chắc)</option>${sizes.map((v) => opt(v, v === '__def__' ? '(mặc định)' : v, v === _imgBld.size)).join('')}</select>`);
      }
      const poolS = _imgBld.size ? poolT.filter((it) => sizeVal(it) === _imgBld.size) : poolT;

      // 4) Chất liệu (bỏ trống được) — 2 CẤP theo xác nhận Duyên 2026-10-05: 1 ô DANH_MUC nhét nhiều chất liệu
      // ("1. Aqua xanh biển 2. Citrin: vàng mỡ gà 3. Thạch anh: dâu xanh, dâu hồng 4. Ngọc: Cẩm thạch Type B, lam thủy,
      // ngọc bích"); chữ đứng TRƯỚC dấu ":" là chất liệu CHA, phần SAU ":" là các mục CON của nó. Dropdown 4 chọn
      // CHA; chọn xong nếu cha có mục con thì hiện thêm dropdown 4b chọn CON (xem _parseMaterialTree_).
      const clTree = (it) => { const t = _parseMaterialTree_(it.c); return t.length ? t : [{ parent: '__none__', children: [] }]; };
      const cls = [...new Set(poolS.reduce((acc, it) => acc.concat(clTree(it).map((n) => n.parent)), []))].sort(_vnSort_);
      if (_imgBld.cl && cls.indexOf(_imgBld.cl) === -1) { _imgBld.cl = ''; _imgBld.cl2 = ''; }
      if (!_imgBld.cl && cls.length === 1) _imgBld.cl = cls[0];
      if (cls.length > 1 || (cls.length === 1 && cls[0] !== '__none__')) {
        html += row(`Chất liệu (${cls.length})`, `<select id="pkimg-cl"><option value="">— Tất cả — (bỏ trống nếu không chắc)</option>${cls.map((v) => opt(v, v === '__none__' ? '(không ghi)' : v, v === _imgBld.cl)).join('')}</select>`);
      }
      const hasParent = (it) => clTree(it).some((n) => n.parent === _imgBld.cl);
      let poolCl = _imgBld.cl ? poolS.filter(hasParent) : poolS;
      // 4b) Mục CON của chất liệu cha đang chọn (chỉ hiện khi có)
      if (_imgBld.cl) {
        const kids = [...new Set(poolCl.reduce((acc, it) => acc.concat(clTree(it).filter((n) => n.parent === _imgBld.cl).reduce((a2, n) => a2.concat(n.children), [])), []))].sort(_vnSort_);
        if (_imgBld.cl2 && kids.indexOf(_imgBld.cl2) === -1) _imgBld.cl2 = '';
        if (!_imgBld.cl2 && kids.length === 1) _imgBld.cl2 = kids[0];
        if (kids.length) {
          html += row(`${escapeHtml(_imgBld.cl === '__none__' ? 'Chi tiết' : _imgBld.cl)} — chi tiết (${kids.length})`, `<select id="pkimg-cl2"><option value="">— Tất cả — (bỏ trống nếu không chắc)</option>${kids.map((v) => opt(v, v, v === _imgBld.cl2)).join('')}</select>`);
        }
        if (_imgBld.cl2) poolCl = poolCl.filter((it) => clTree(it).some((n) => n.parent === _imgBld.cl && n.children.indexOf(_imgBld.cl2) !== -1));
      }

      // 5) Màu sắc (CHỈ hiện nếu DANH_MUC có cột "Màu sắc" — không phải hệ thống tự nhận diện
      // màu từ ảnh, chỉ đọc đúng dữ liệu chữ trong sheet, xem _productImgCols_ bên gas_v13.js)
      const mauVal = (it) => it.mau || '__none__';
      const maus = [...new Set(poolCl.map(mauVal))].filter(Boolean).sort(_vnSort_);
      if (_imgBld.mau && maus.indexOf(_imgBld.mau) === -1) _imgBld.mau = '';
      if (!_imgBld.mau && maus.length === 1) _imgBld.mau = maus[0];
      if (maus.length > 1 || (maus.length === 1 && maus[0] !== '__none__')) {
        html += row(`Màu sắc (${maus.length})`, `<select id="pkimg-mau"><option value="">— Tất cả — (bỏ trống nếu không chắc)</option>${maus.map((v) => opt(v, v === '__none__' ? '(không ghi)' : v, v === _imgBld.mau)).join('')}</select>`);
      }
      candidates = _imgBld.mau ? poolCl.filter((it) => mauVal(it) === _imgBld.mau) : poolCl;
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
      html += `<div id="pkimg-results">` + toShow.map((it, i) => {
        const label = [it.t || it.m, it.s, (_imgBld.cl && _imgBld.cl !== '__none__') ? (_imgBld.cl + (_imgBld.cl2 ? ': ' + _imgBld.cl2 : '')) : _parseMaterialTree_(it.c).map((n) => n.parent).join(' / '), it.mau].filter(Boolean).join(' · ');
        return `<div class="pk-price-item">
          <div class="pk-ctkm-title">${escapeHtml(label)}</div>
          ${it.img ? `<label class="pk-img-tick"><input type="checkbox" class="pkimg-tick" data-i="${i}"${_imgSel.has(it.img) ? ' checked' : ''} /> Chọn ảnh này</label>` : ''}
          <div id="pkimg-slot-${i}">${it.img ? '<div class="pk-price-loading">Đang tải ảnh...</div>' : '<div class="pk-price-loading">Sản phẩm này chưa có link ảnh.</div>'}</div>
        </div>`;
      }).join('') + '</div>';
      _imgShown = toShow.map((it) => it.img || '');
      if (_imgShown.some(Boolean)) html += '<div class="pk-img-bar"><button type="button" class="pk-btn-outline" id="pkimg-all"></button><button type="button" class="pk-price-addbtn" id="pkimg-ins"></button></div>';
      if (uniq.length > toShow.length) html += `<div class="pk-price-loading">Còn ${uniq.length - toShow.length} biến thể khác chưa hiện — chọn thêm Kiểu/Size/Chất liệu/Màu sắc ở trên để thu hẹp xuống dưới 6.</div>`;
      dyn.innerHTML = html;
      _bindImgBuilder_(dyn);
      toShow.forEach((it, i) => { if (it.img) _loadImgSlot_(i, it.img); });
      return;
    }

    _imgShown = [];
    dyn.innerHTML = html;
    _bindImgBuilder_(dyn);
  }

  function _b64ToImgFile_(b64, mime, name) {
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    mime = mime || 'image/jpeg';
    return new File([u], name + '.' + (({ 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' })[mime] || 'jpg'), { type: mime });
  }
  function _pkPasteFiles_(files) {
    const box = _slashGetChatBox_();
    if (!box || !files || !files.length) return false;
    try {
      const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
      box.focus();
      box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
      return true;
    } catch (e) { return false; }
  }
  function _imgTickCount_() { return _imgShown.filter((l) => l && _imgSel.has(l)).length; }
  function _imgUpdateBar_() {
    const n = _imgTickCount_(), tot = _imgShown.filter(Boolean).length;
    const ins = panelEl.querySelector('#pkimg-ins'), all = panelEl.querySelector('#pkimg-all');
    if (ins) { ins.textContent = '📤 Chèn ảnh đã chọn (' + n + ')'; ins.disabled = !n; }
    if (all) all.textContent = (n && n === tot) ? '☐ Bỏ chọn tất cả' : '☑ Chọn tất cả (' + tot + ')';
  }
  function _getPickedImgFile_(link, idx) {
    if (_imgFiles.has(link)) return Promise.resolve(_imgFiles.get(link));
    return new Promise((resolve, reject) => {
      safeSendMessage_({ type: 'GET_DRIVE_IMAGE', payload: { link } }, (resp) => {
        const im = resp?.ok && resp.data && resp.data.image;
        if (!im || !im.base64) { reject(new Error(resp?.error || 'không tải được ảnh (file chưa chia sẻ hoặc quá lớn)')); return; }
        try { const f = _b64ToImgFile_(im.base64, im.mimeType, 'sp-' + (idx + 1)); _imgFiles.set(link, f); resolve(f); } catch (e) { reject(e); }
      });
    });
  }
  async function _insertPickedImgs_() {
    const picks = _imgShown.map((l, i) => ({ l, i })).filter((x) => x.l && _imgSel.has(x.l));
    if (!picks.length) { setStatus('⚠ Chưa tích ảnh nào.'); return; }
    const box = _slashGetChatBox_();
    if (!box) { setStatus('⚠ Chưa thấy ô chat — mở cuộc chat (bấm vào ô soạn tin) rồi thử lại.'); return; }
    setStatus('Đang lấy ' + picks.length + ' ảnh…');
    const got = await Promise.all(picks.map((x) => _getPickedImgFile_(x.l, x.i).then((f) => ({ f }), (e) => ({ err: String((e && e.message) || e) }))));
    const files = got.filter((x) => x.f).map((x) => x.f), errs = got.filter((x) => x.err).map((x) => x.err);
    if (!files.length) { setStatus('⚠ Không lấy được ảnh — ' + errs[0]); return; }
    let done = false;
    try {
      const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
      box.focus();
      box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
      done = true;
    } catch (e) {}
    setStatus((done ? '✅ Đã chèn ' + files.length + ' ảnh vào ô chat' : 'Không dán tự động được') + (errs.length ? ' · lỗi ' + errs.length + ' ảnh (' + errs[0] + ')' : '') + ' — kiểm tra rồi bấm Gửi.');
  }

  function _loadImgSlot_(i, link) {
    safeSendMessage_({ type: 'GET_DRIVE_IMAGE', payload: { link } }, (resp) => {
      const slot = panelEl.querySelector(`#pkimg-slot-${i}`);
      if (!slot) return;
      if (!resp?.ok) { slot.innerHTML = `<div class="pk-price-loading">${escapeHtml(resp?.error || PK_API_ERR)}</div>`; return; }
      const data = resp.data;
      if (data.image && data.image.base64) {
        try { _imgFiles.set(link, _b64ToImgFile_(data.image.base64, data.image.mimeType, 'sp-' + (i + 1))); } catch (e) {}
        slot.innerHTML = `<img src="data:${data.image.mimeType};base64,${data.image.base64}" style="max-width:100%;border-radius:8px;border:1px solid var(--pk-border,#e5e7eb)" />` +
          `<div style="margin-top:4px"><a href="${escapeHtml(data.imageLink)}" target="_blank" class="pk-btn-outline" style="display:inline-block;text-decoration:none;font-size:11px">🔗 Mở trên Drive</a></div>`;
      } else if (data.imageLink) {
        slot.innerHTML = `<div class="pk-price-loading">Không hiển thị được ảnh trực tiếp (file chưa chia sẻ hoặc quá lớn):</div>` +
          `<a href="${escapeHtml(data.imageLink)}" target="_blank" class="pk-btn-outline" style="display:inline-block;text-decoration:none;font-size:11px">🔗 Mở ảnh</a>`;
      } else {
        slot.innerHTML = '<div class="pk-price-loading">Chưa có link ảnh.</div>';
      }
    });
  }

  function _bindImgBuilder_(dyn) {
    const on = (id, fn) => { const el = dyn.querySelector('#' + id); if (el) el.addEventListener('change', fn); };
    on('pkimg-nhom', (e) => { _imgBld.nhom = e.target.value; _imgBld.ten = ''; _imgBld.size = ''; _imgBld.cl = ''; _imgBld.cl2 = ''; _imgBld.mau = ''; renderImgDyn_(); });
    on('pkimg-ten', (e) => { _imgBld.ten = e.target.value; _imgBld.size = ''; _imgBld.cl = ''; _imgBld.cl2 = ''; _imgBld.mau = ''; renderImgDyn_(); });
    on('pkimg-size', (e) => { _imgBld.size = e.target.value; _imgBld.cl = ''; _imgBld.cl2 = ''; _imgBld.mau = ''; renderImgDyn_(); });
    on('pkimg-cl', (e) => { _imgBld.cl = e.target.value; _imgBld.cl2 = ''; _imgBld.mau = ''; renderImgDyn_(); });
    on('pkimg-cl2', (e) => { _imgBld.cl2 = e.target.value; _imgBld.mau = ''; renderImgDyn_(); });
    on('pkimg-mau', (e) => { _imgBld.mau = e.target.value; renderImgDyn_(); });
    dyn.querySelectorAll('.pkimg-tick').forEach((cb) => cb.addEventListener('change', () => {
      const l = _imgShown[Number(cb.dataset.i)]; if (!l) return;
      if (cb.checked) _imgSel.add(l); else _imgSel.delete(l);
      _imgUpdateBar_();
    }));
    const all = dyn.querySelector('#pkimg-all'), ins = dyn.querySelector('#pkimg-ins');
    if (all) all.addEventListener('click', () => {
      const links = _imgShown.filter(Boolean), every = links.length && links.every((l) => _imgSel.has(l));
      links.forEach((l) => { if (every) _imgSel.delete(l); else _imgSel.add(l); });
      dyn.querySelectorAll('.pkimg-tick').forEach((cb) => { cb.checked = _imgSel.has(_imgShown[Number(cb.dataset.i)]); });
      _imgUpdateBar_();
    });
    if (ins) ins.addEventListener('click', () => { _insertPickedImgs_(); });
    _imgUpdateBar_();
  }

  function _parsePriceNum_(v) {
    if (v === '' || v === null || v === undefined) return 0;
    const n = Number(String(v).replace(/[^\d.-]/g, ''));
    return isNaN(n) ? 0 : n;
  }

  // Cot "Chất liệu"/"Kiểu-Size" trong DANH_MUC đôi khi nhét NHIỀU lựa chọn vào chung 1 ô theo
  // dạng "1. Aqua xanh biển 2. Citrin: vàng mỡ gà 3. Thạch anh..." thay vì tách riêng từng dòng.
  // Trước đây "+ Thêm" nhét thẳng cả chuỗi thô này vào ô Chất liệu của giỏ hàng — Sale phải tự
  // tay xoá bớt, dễ gửi nhầm nguyên cụm cho khách. Hàm này nhận diện đúng dạng đánh số 1,2,3...
  // liên tục và tách thành mảng lựa chọn riêng lẻ; trả về null nếu chuỗi KHÔNG phải danh sách
  // đánh số (ví dụ "BẠC 925 CÓ XỈ TRẮNG" — có số nhưng không phải số thứ tự liên tục từ 1).
  function _parseNumberedList_(str) {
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

  // Phân tích 1 ô "Chất liệu" gồm NHIỀU chất liệu thành CÂY 2 cấp: [{ parent, children: [] }, ...] (bỏ trùng, giữ thứ tự).
  // Quy tắc (theo xác nhận của Duyên 2026-10-05):
  //  1) Các nhóm lớn (mỗi nhóm = 1 chất liệu CHA) ngăn bằng: đánh số "1. X 2. Y 3. Z" (xem _parseNumberedList_) — hoặc
  //     mỗi nhóm 1 dòng / ngăn bằng ";" "|" — và trong mỗi dòng ngăn tiếp bằng " - " (có khoảng trắng 2 bên). Kiểu
  //     "2 GRANAT ĐỎ - 1 CITRIN - 1NGỌC BÍCH" → 3 chất liệu cha GRANAT ĐỎ / CITRIN / NGỌC BÍCH (số đứng đầu là SỐ
  //     LƯỢNG, bỏ đi; chỉ bỏ số 1-2 chữ số dính liền chữ cái nên "VÀNG 10K", "BẠC 925" không bị ảnh hưởng).
  //  2) Trong 1 nhóm, chữ đứng TRƯỚC dấu ":" là CHA; phần SAU ":" là các mục CON, ngăn bằng dấu PHẨY (ngoài ngoặc):
  //     "Thạch anh: dâu xanh, dâu hồng" → cha "Thạch anh", con ["dâu xanh","dâu hồng"].
  //     Nhóm KHÔNG có ":" mà có phẩy ngoài ngoặc ("Ngọc bích, lam thủy") → mỗi phần là 1 cha riêng, không có con.
  //     Dấu phẩy TRONG ngoặc "( Xanh lá, vàng, hồng tím )" được giữ nguyên, không tách.
  // Ô trống → [].
  function _splitTopLevel_(str, sepChar) {
    const out = []; let depth = 0, cur = '';
    for (const ch of String(str)) {
      if (ch === '(' || ch === '[') depth++;
      else if ((ch === ')' || ch === ']') && depth > 0) depth--;
      if (ch === sepChar && depth === 0) { out.push(cur); cur = ''; } else cur += ch;
    }
    out.push(cur);
    return out;
  }
  function _parseMaterialTree_(str) {
    str = String(str || '').trim();
    if (!str) return [];
    const clean = (x) => String(x).replace(/\s+/g, ' ').trim();
    // Bước 1: các nhóm lớn (mỗi nhóm = 1 cha)
    let groups = _parseNumberedList_(str);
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
      const colon = _splitTopLevel_(g, ':');
      if (colon.length >= 2 && clean(colon[0]) && clean(colon[0]).indexOf(',') === -1) {
        addNode(colon[0], _splitTopLevel_(colon.slice(1).join(':'), ','));
      } else {
        _splitTopLevel_(g, ',').forEach((part) => addNode(part, []));
      }
    });
    return tree;
  }

  // ══════════════════════════ SOẠN ĐƠN (gõ tên → lọc → dropdown thu hẹp dần) ══════════════════════════
  // Luồng: gõ tên (VD "tỳ hưu") → hiện TẤT CẢ tên thương mại/tên sản phẩm liên quan → chọn Tên →
  // Nhóm SP / Kiểu-Size / Chất liệu (chỉ gồm lựa chọn có thật của sản phẩm đó) → Màu, Đậm/nhạt (ghi chú
  // tự do) → Số lượng, Giá (tự nhảy theo Loại đá đang tick, sửa được), CTKM → "+ Thêm vào đơn".
  // Xong sản phẩm 1 thì form tự về trắng để soạn tiếp sản phẩm 2.
  // Dữ liệu: danh mục PHẲNG từ GAS (action priceCatalogFlat). GAS chưa cập nhật → tự lùi về "tìm trực
  // tiếp" qua priceSearch (tối đa 50 dòng/lần) để vẫn dùng được.
  const PK_COLOR_OPTS = ['Xanh rêu', 'Đen', 'Tím', 'Đỏ', 'Hồng', 'Trắng', 'Vàng', 'Xanh lá', 'Xanh da trời'];
  const PK_SHADE_OPTS = ['Đậm', 'Nhạt'];
  const PK_SHIP_FEE = 40000; // không tích Freeship thì tự cộng 40k vào tổng đơn
  const PK_FLAT_TTL_MS = 15 * 60 * 1000;
  let _flatItems = null;      // null = chưa tải; [] = tải rồi nhưng rỗng
  let _flatMode = 'full';     // 'full' = có cả danh mục | 'live' = tìm trực tiếp (GAS cũ)
  let _flatLoading = false;
  let _liveTimer = null;
  // CTKM (sheet CTKM, cùng file giá, nằm cạnh sheet DANH_MUC) — tải 1 lần, cache y hệt cách
  // làm với bảng giá, để CS xem được các chương trình khuyến mãi đang áp dụng ngay trong lúc
  // soạn đơn thay vì phải mở Sheet riêng ra tra.
  let _ctkmRows = null;       // null = chưa tải; [] = tải rồi nhưng rỗng/GAS cũ chưa hỗ trợ
  let _ctkmLoading = false;
  const PK_CTKM_TTL_MS = 15 * 60 * 1000;
  // COMBO CO SAN (sheet COMBO, GAS comboList): null = chua tai; [] = rong/GAS cu chua co action (an khoi, khong bao loi).
  let _comboRows = null;
  let _comboLoading = false;
  const PK_COMBO_TTL_MS = 5 * 60 * 1000;
  const _bldBlank_ = () => ({ q: '', nhom: '', ten: '', size: '', cl: '', cand: '', mau: '', dam: '', qty: 1,
    priceK: '', priceEdited: false, promoType: 'none', promoVal: '' });
  let _bld = _bldBlank_();
  // Bat/tat rieng khoi "CTKM tham khao" (thong tin cac chuong trinh CTKM lien quan san pham dang
  // chon) trong Soan don — TACH BIET voi muc "CTKM cho sản phẩm này" (select Khong/Giam tien/Giam
  // %/Tang qua) o tren, muc do LUON hien de Sale ap CTKM cho tung don nhu binh thuong. Mac dinh AN
  // cho gon (nhieu san pham khong co CTKM nao, hien san se roi mat); Sale tu tich de xem khi can.
  let _showCtkmInfo = false;

  const _fold_ = (s) => _stripVNlocal_(String(s || '').normalize('NFC')).replace(/\s+/g, ' ').trim();
  const _vnSort_ = (a, b) => String(a).localeCompare(String(b), 'vi', { numeric: true });
  const _itemNames_ = (it) => {
    const out = [];
    if (it.t) out.push(it.t);
    if (it.m && _fold_(it.m) !== _fold_(it.t)) out.push(it.m);
    return out;
  };
  // Giá theo Loại đá đang tick: RUBY → giá RUBY, SAPHIA → giá SAPHIA, không tick → giá thường.
  // Sản phẩm không có giá riêng cho loại đá đó thì lùi về giá thường.
  const _priceOfItem_ = (it) => {
    if (_stonePref === 'RUBY' && it.r) return it.r;
    if (_stonePref === 'SAPHIA' && it.sp) return it.sp;
    return it.p || 0;
  };
  const _stoneLabel_ = (it) => {
    if (_stonePref === 'RUBY') return it.r ? 'giá RUBY' : 'giá thường (SP này không có giá RUBY)';
    if (_stonePref === 'SAPHIA') return it.sp ? 'giá SAPHIA' : 'giá thường (SP này không có giá SAPHIA)';
    return 'giá thường';
  };
  // CTKM theo từng sản phẩm: amount = giảm tiền (nghìn đ) | percent = giảm % | gift = tặng quà (chữ)
  const _applyPromo_ = (base, type, val) => {
    let d = 0;
    if (type === 'amount') d = (Number(val) || 0) * 1000;
    else if (type === 'percent') d = Math.round(base * (Number(val) || 0) / 100);
    return base - Math.min(Math.max(d, 0), base);
  };

  // Chuẩn hoá 1 dòng thô của DANH_MUC (chế độ tìm trực tiếp) về cùng dạng với danh mục phẳng.
  function _normPriceRow_(row) {
    const find = (re) => Object.keys(row).find((k) => re.test(_stripVNlocal_(k)));
    const val = (k) => (k ? String(row[k]).trim() : '');
    const num = (v) => { if (v === '' || v === null || v === undefined) return 0; if (typeof v === 'number') return v; const n = Number(String(v).replace(/[^\d]/g, '')); return isNaN(n) ? 0 : n; };
    const it = { n: val(find(/nhom\s*san\s*pham/)), t: val(find(/^ten\s*san\s*pham/)), m: val(find(/ten\s*thuong\s*mai/)),
      s: val(find(/size|kieu/)), c: val(find(/chat\s*lieu/)), p: 0, sp: 0, r: 0 };
    Object.keys(row).forEach((k) => {
      const s = _stripVNlocal_(k);
      if (!/gia|price/.test(s)) return;
      const v = num(row[k]);
      if (s.indexOf('saphia') !== -1) it.sp = v; else if (s.indexOf('ruby') !== -1) it.r = v; else if (!it.p) it.p = v;
    });
    return it;
  }

  function _setBldMsg_(html) {
    const el = panelEl.querySelector('#pkb-msg');
    if (el) { el.innerHTML = html || ''; el.style.display = html ? 'block' : 'none'; }
  }

  function initBuilder_() {
    const host = panelEl.querySelector('#pk-builder-steps');
    if (!host.dataset.ready) {
      host.dataset.ready = '1';
      host.innerHTML = `
        <div class="pk-builder-row"><label>🔎 Gõ tên sản phẩm (VD: tỳ hưu, nhẫn, charm)</label>
          <input type="text" id="pkb-q" placeholder="Gõ để lọc — bỏ trống thì chọn theo Nhóm sản phẩm" autocomplete="off" /></div>
        <div id="pkb-msg" class="pk-price-loading" style="display:none"></div>
        <div id="pkb-combo"></div>
        <div id="pkb-dyn"></div>`;
      host.querySelector('#pkb-q').addEventListener('input', (e) => {
        _bld = Object.assign(_bldBlank_(), { q: e.target.value });   // đổi từ khoá → chọn lại từ đầu
        renderBuilderCombos_();
        if (_flatMode === 'live') {
          clearTimeout(_liveTimer);
          _liveTimer = setTimeout(() => _liveSearch_(_bld.q), 350);
        } else {
          clearTimeout(_liveTimer);
          _liveTimer = setTimeout(renderBuilderDyn_, 120);
        }
      });
    }
    if (_flatItems === null && !_flatLoading) loadFlat_();
    if (_ctkmRows === null && !_ctkmLoading) loadCtkm_();
    if (_comboRows === null && !_comboLoading) loadCombos_();
    renderBuilderCombos_();
    renderBuilderDyn_();
  }

  // ── COMBO CÓ SẴN: tải combo ĐANG ÁP DỤNG, lọc theo ô gõ tên, bấm "+ Thêm combo" → thêm cả bộ vào giỏ ──
  function loadCombos_() {
    if (_comboLoading || _comboRows !== null) return;
    _comboLoading = true;
    chrome.storage.local.get(['pkCombos'], (res) => {
      const c = res && res.pkCombos;
      if (c && Array.isArray(c.rows) && (Date.now() - c.ts) < PK_COMBO_TTL_MS) {
        _comboRows = c.rows; _comboLoading = false; renderBuilderCombos_(); return;
      }
      safeSendMessage_({ type: 'GET_COMBOS' }, (resp) => {
        _comboLoading = false;
        // GAS cu / chua co sheet / loi mang → coi nhu KHONG co combo (an khoi), khong chan luong len don.
        _comboRows = (resp?.ok && Array.isArray(resp.data?.rows)) ? resp.data.rows.filter((r) => r && r.usable) : [];
        if (_comboRows.length) { try { chrome.storage.local.set({ pkCombos: { ts: Date.now(), rows: _comboRows } }); } catch (e) {} }
        renderBuilderCombos_();
      });
    });
  }
  const _comboVndOf_ = (c) => Number(c.priceVnd) || 0;
  const _fmtVnd_ = (n) => (Number(n) || 0).toLocaleString('vi-VN') + 'đ';
  function _comboMatches_(rows, q) {
    const words = _fold_(q).split(' ').filter(Boolean);
    if (!words.length) return rows;
    return rows.filter((c) => {
      const h = _fold_([c.code, c.name, c.keywords, c.itemsText].join(' '));
      return words.every((w) => h.indexOf(w) !== -1);
    });
  }
  function renderBuilderCombos_() {
    const host = panelEl && panelEl.querySelector('#pkb-combo');
    if (!host) return;
    if (!Array.isArray(_comboRows) || !_comboRows.length) { host.innerHTML = ''; return; }
    const hits = _comboMatches_(_comboRows, _bld.q);
    const MAX = 5;
    let html = `<div class="pk-builder-ctkm-box"><div class="pk-builder-ctkm-title">🎁 Combo có sẵn (${hits.length}/${_comboRows.length} đang áp dụng${_fold_(_bld.q) ? ' — khớp "' + escapeHtml(_bld.q) + '"' : ''}):</div>`;
    if (!hits.length) html += '<div class="pk-builder-ctkm-row">Không có combo nào khớp từ khoá.</div>';
    hits.slice(0, MAX).forEach((c) => {
      const items = (c.items || []).map((it) => (Number(it.qty) > 1 ? it.qty + ' x ' : '') + it.name + [it.chatLieu, it.size].filter(Boolean).map((v) => ' · ' + v).join('')).join('; ');
      html += `<div class="pk-builder-ctkm-row"><b>${escapeHtml(c.name)}</b> — ${escapeHtml(_fmtVnd_(_comboVndOf_(c)))}${c.statusLabel ? ' · ' + escapeHtml(c.statusLabel) : ''}<br>${escapeHtml(items)}${c.note ? '<br><i>' + escapeHtml(c.note) + '</i>' : ''}<br>` +
        `<input type="number" min="1" value="1" class="pkb-combo-qty" data-code="${escapeHtml(c.code)}" style="width:52px" title="Số bộ combo" /> ` +
        `<button class="pk-price-addbtn pkb-combo-add" data-code="${escapeHtml(c.code)}">+ Thêm combo</button>` +
        (_comboImgIds_(c).length ? ` <button class="pk-price-addbtn pkb-combo-send" data-code="${escapeHtml(c.code)}" title="Dán ảnh combo vào ô chat (giống viết tắt kèm ảnh) — CS kiểm tra rồi tự bấm Gửi">📷 Gửi ${_comboImgIds_(c).length} ảnh</button>` +
          `<div class="pkb-combo-imgs">${_comboImgIds_(c).map((id) => `<span class="pkb-combo-img" data-id="${escapeHtml(id)}" title="Bấm để copy ảnh">⏳</span>`).join('')}</div>` : '') + '</div>';
    });
    if (hits.length > MAX) html += `<div class="pk-builder-ctkm-row">…còn ${hits.length - MAX} combo nữa — gõ thêm ở ô tìm để lọc.</div>`;
    html += '</div>';
    host.innerHTML = html;
    host.querySelectorAll('.pkb-combo-add').forEach((btn) => btn.addEventListener('click', () => {
      const code = btn.getAttribute('data-code');
      const combo = _comboRows.find((x) => String(x.code) === code);
      if (!combo) return;
      const qEl = Array.from(host.querySelectorAll('.pkb-combo-qty')).find((el) => el.getAttribute('data-code') === code);
      addComboToCart_(combo, Math.max(1, Math.floor(Number(qEl && qEl.value) || 1)));
    }));
    host.querySelectorAll('.pkb-combo-send').forEach((btn) => btn.addEventListener('click', () => {
      const combo = _comboRows.find((x) => String(x.code) === btn.getAttribute('data-code'));
      if (combo) sendComboImages_(combo);
    }));
    host.querySelectorAll('.pkb-combo-img').forEach((sp) => {
      const id = sp.getAttribute('data-id');
      _getComboImageFile_(id).then((f) => {
        if (!sp.isConnected) return;
        const im = document.createElement('img'); im.src = URL.createObjectURL(f); im.alt = ''; im.draggable = false;
        sp.textContent = ''; sp.appendChild(im);
        sp.addEventListener('click', () => _copyComboImage_(f));
      }, () => { if (sp.isConnected) sp.textContent = '⚠'; });
    });
  }
  // ── ẢNH COMBO (giống viết tắt kèm ảnh): lấy byte qua background (GAS comboImage — chỉ ảnh thuộc combo đang áp dụng) → File → dán vào ô chat ──
  // NGUYÊN NHÂN GỐC: ảnh combo chỉ là link Drive, trang Pancake không tải/dán được trực tiếp; viết tắt đã có cơ chế paste nên dùng lại cách đó.
  const _comboImgCache_ = new Map();
  function _comboImgIds_(c) {
    const out = [];
    (Array.isArray(c && c.images) ? c.images : []).forEach((u) => { const m = /[?&]id=([A-Za-z0-9_-]{15,})/.exec(String(u || '')); if (m && out.indexOf(m[1]) < 0) out.push(m[1]); });
    return out.slice(0, 4);
  }
  function _getComboImageFile_(id) {
    if (_comboImgCache_.has(id)) return Promise.resolve(_comboImgCache_.get(id));
    return new Promise((resolve, reject) => {
      safeSendMessage_({ type: 'GET_COMBO_IMAGE', id }, (resp) => {
        if (!resp?.ok || !resp.data?.base64) { reject(new Error(resp?.error || PK_API_ERR)); return; }
        try {
          const bin = atob(resp.data.base64), u = new Uint8Array(bin.length);
          for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
          const mime = resp.data.mimeType || 'image/jpeg', ext = ({ 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' })[mime] || 'jpg';
          const f = new File([u], 'combo-' + id.slice(0, 6) + '.' + ext, { type: mime });
          if (_comboImgCache_.size >= 30) _comboImgCache_.delete(_comboImgCache_.keys().next().value);
          _comboImgCache_.set(id, f); resolve(f);
        } catch (e) { reject(e); }
      });
    });
  }
  async function sendComboImages_(combo) {
    const ids = _comboImgIds_(combo);
    if (!ids.length) { setStatus('⚠ Combo chưa có ảnh Drive để gửi.'); return; }
    const box = _slashGetChatBox_();
    if (!box) { setStatus('⚠ Chưa thấy ô chat — mở cuộc chat (bấm vào ô soạn tin) rồi thử lại.'); return; }
    setStatus('Đang lấy ' + ids.length + ' ảnh combo…');
    const got = await Promise.all(ids.map((id) => _getComboImageFile_(id).then((f) => ({ f }), (e) => ({ err: String((e && e.message) || e) }))));
    const files = got.filter((x) => x.f).map((x) => x.f), errs = got.filter((x) => x.err).map((x) => x.err);
    if (!files.length) { setStatus('⚠ Không lấy được ảnh combo — ' + errs[0]); return; }
    let done = false;
    try {
      const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
      box.focus();
      box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
      done = true;
    } catch (e) {}
    setStatus((done ? '✅ Đã dán ' + files.length + ' ảnh combo vào ô chat' : 'Không dán tự động được') + (errs.length ? ' · lỗi ' + errs.length + ' ảnh' : '') + ' — nếu ảnh chưa hiện: bấm vào ảnh nhỏ để copy rồi Ctrl+V. Kiểm tra rồi bấm Gửi.');
  }
  function _copyComboImage_(file) {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      try {
        const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
        c.toBlob((b) => { navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]).then(() => setStatus('✅ Đã copy ảnh — Ctrl+V vào ô chat'), () => setStatus('⚠ Không copy được ảnh')); URL.revokeObjectURL(url); }, 'image/png');
      } catch (e) { setStatus('⚠ Không copy được ảnh'); }
    };
    img.onerror = () => setStatus('⚠ Không đọc được ảnh'); img.src = url;
  }
  // Thêm cả combo vào giỏ: 1 dòng TIÊU ĐỀ mang GIÁ COMBO (× số bộ) + mỗi món 1 dòng giá 0đ (SL = SL món × số bộ),
  // nên tổng đơn = đúng giá combo, vẫn đủ món để CS chọn chất liệu/size/màu từng món như bình thường.
  function addComboToCart_(combo, qty) {
    const items = Array.isArray(combo.items) ? combo.items : [];
    if (!items.length || !(_comboVndOf_(combo) > 0)) { setStatus('⚠ Combo "' + (combo.name || '') + '" thiếu món hoặc giá — kiểm tra sheet COMBO.'); return; }
    addToCart_({ name: '🎁 Combo ' + combo.name + (combo.code ? ' (' + combo.code + ')' : ''), note: 'Gồm ' + items.length + ' món ở các dòng dưới (giá đã tính vào dòng này)', price: _comboVndOf_(combo), qty });
    items.forEach((it) => addToCart_({ name: it.name, note: 'Thuộc combo ' + combo.name, price: 0, chatLieu: it.chatLieu || '', size: it.size || '', qty: Math.max(1, Number(it.qty) || 1) * qty }));
    setStatus('✅ Đã thêm combo "' + combo.name + '" (' + items.length + ' món) vào đơn.');
  }

  function loadFlat_() {
    _flatLoading = true;
    _setBldMsg_('Đang tải danh mục sản phẩm...');
    chrome.storage.local.get(['pkPriceFlat'], (res) => {
      const c = res && res.pkPriceFlat;
      if (c && Array.isArray(c.items) && c.items.length && (Date.now() - c.ts) < PK_FLAT_TTL_MS) {
        _flatItems = c.items; _flatMode = 'full'; _flatLoading = false; _setBldMsg_(''); renderBuilderDyn_(); return;
      }
      safeSendMessage_({ type: 'GET_PRICE_FLAT' }, (resp) => {
        _flatLoading = false;
        if (resp?.ok && resp.data?.items?.length) {
          _flatItems = resp.data.items; _flatMode = 'full'; _setBldMsg_('');
          try { chrome.storage.local.set({ pkPriceFlat: { ts: Date.now(), items: _flatItems } }); } catch (e) {}
        } else if (resp?.ok) {
          _flatItems = []; _flatMode = 'full';
          _setBldMsg_('Đọc được sheet giá nhưng không nhận diện được cột "Tên sản phẩm"/"Tên thương mại" — dùng tạm tab "Gõ tìm".');
        } else if (String(resp?.error || PK_API_ERR).indexOf('GAS_NO_FLAT') !== -1) {
          _flatMode = 'live'; _flatItems = [];
          _setBldMsg_('⚠ GAS chưa cập nhật bản mới (thiếu <b>priceCatalogFlat</b>) — đang dùng chế độ tìm trực tiếp, tối đa 50 dòng mỗi lần gõ. Deploy lại <b>gas_v13.js</b> để có đủ danh mục.');
        } else {
          _flatItems = null;   // lỗi mạng/GAS → lần mở tab sau tự thử lại
          _setBldMsg_(escapeHtml(resp?.error || PK_API_ERR) + ' — chuyển tab rồi quay lại để thử lại.');
        }
        renderBuilderDyn_();
      });
    });
  }

  function loadCtkm_() {
    if (_ctkmLoading || _ctkmRows !== null) return;
    _ctkmLoading = true;
    chrome.storage.local.get(['pkCtkm'], (res) => {
      const c = res && res.pkCtkm;
      if (c && Array.isArray(c.rows) && (Date.now() - c.ts) < PK_CTKM_TTL_MS) {
        _ctkmRows = c.rows; _ctkmLoading = false; renderBuilderDyn_(); return;
      }
      safeSendMessage_({ type: 'GET_CTKM' }, (resp) => {
        _ctkmLoading = false;
        // GAS bản cũ chưa có action ctkmCatalog, hoặc lỗi mạng → coi như KHÔNG có CTKM (ẩn
        // panel đi), không chặn/không báo lỗi giữa form đang soạn đơn — tính năng phụ trợ,
        // không được làm gián đoạn luồng chính lên đơn.
        _ctkmRows = (resp?.ok && Array.isArray(resp.data?.rows)) ? resp.data.rows : [];
        if (_ctkmRows.length) { try { chrome.storage.local.set({ pkCtkm: { ts: Date.now(), rows: _ctkmRows } }); } catch (e) {} }
        renderBuilderDyn_();
      });
    });
  }
  // Gộp toàn bộ giá trị 1 dòng CTKM thành 1 khối text để hiển thị + để so khớp từ khoá, giống
  // hệt cách readCTKMPromotions_ bên GAS đang trình bày cho AI — CS xem quen mắt, dễ đối chiếu.
  // Bỏ các field nội bộ (__ctkm*) và cột điều kiện loại trừ (đã tách hiện riêng ở cuối, có nhãn
  // "⚠️ Điều kiện không áp dụng" cho dễ chú ý — không lặp lại trong phần liệt kê thường).
  function _ctkmRowText_(row) {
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
  // Lọc các dòng CTKM có nhắc tới tên sản phẩm đang soạn (so khớp không dấu) — chỉ hiện
  // CTKM LIÊN QUAN, tránh liệt kê hết cả chục chương trình không ăn nhập gây rối mắt.
  // Đang lên đơn NGAY BÂY GIỜ nên chỉ tham khảo CTKM CÒN HIỆU LỰC hôm nay — bỏ hẳn CTKM đã hết
  // hạn/chưa bắt đầu khỏi gợi ý ở đây (khác với tab "Tra cứu khuyến mãi" vẫn hiện cả để xem lại
  // lịch sử), tránh Sale vô tình áp 1 chương trình không còn/chưa áp dụng được vào đơn đang lên.
  function _ctkmForProduct_(ten, tm) {
    if (!Array.isArray(_ctkmRows) || !_ctkmRows.length) return [];
    const validRows = _ctkmRows.filter((row) => !row.__ctkmExpired && !row.__ctkmUpcoming);
    const nameFold = _fold_(ten || tm || '');
    if (!nameFold) return validRows.slice(0, 5).map(_ctkmRowText_);
    const nameToks = nameFold.split(' ').filter((w) => w.length >= 2);
    const hits = [];
    validRows.forEach((row) => {
      const text = _fold_(_ctkmRowText_(row));
      if (nameToks.some((w) => text.indexOf(w) !== -1)) hits.push(_ctkmRowText_(row));
    });
    return hits.slice(0, 5);
  }

  function _liveSearch_(q) {
    if (_fold_(q).length < 2) { _flatItems = []; renderBuilderDyn_(); return; }
    safeSendMessage_({ type: 'GET_PRICE', payload: { q } }, (resp) => {
      if (q !== _bld.q) return; // đã gõ tiếp, bỏ kết quả cũ
      if (!resp?.ok) { _setBldMsg_(escapeHtml(resp?.error || PK_API_ERR)); return; }
      _flatItems = (resp.data.rows || []).map(_normPriceRow_).filter((it) => it.t || it.m);
      renderBuilderDyn_();
    });
  }

  function renderBuilderDyn_() {
    const dyn = panelEl.querySelector('#pkb-dyn');
    if (!dyn) return;
    const items = _flatItems || [];
    if (!items.length) {
      dyn.innerHTML = (_flatMode === 'live' && _fold_(_bld.q).length >= 2) ? '<div class="pk-price-loading">Không tìm thấy sản phẩm nào khớp.</div>'
        : (_flatMode === 'live' ? '<div class="pk-price-loading">Gõ ít nhất 2 chữ để tìm.</div>' : '');
      return;
    }
    const words = _fold_(_bld.q).split(' ').filter(Boolean);
    const pool = (_flatMode === 'live' || !words.length) ? items
      : items.filter((it) => { const h = _fold_(it.n + ' ' + it.t + ' ' + it.m); return words.every((w) => h.indexOf(w) !== -1); });
    if (!pool.length) { dyn.innerHTML = '<div class="pk-price-loading">Không tìm thấy sản phẩm nào khớp.</div>'; return; }

    const opt = (v, label, sel) => `<option value="${escapeHtml(v)}"${sel ? ' selected' : ''}>${escapeHtml(label)}</option>`;
    const row = (label, inner) => `<div class="pk-builder-row"><label>${label}</label>${inner}</div>`;
    // Cac danh sach dai (ten nhom, ten san pham, mau, dam nhat) doi tu <select> sang
    // <input list> + <datalist>: van bam chon binh thuong tu dropdown nhu cu, nhung them
    // duoc go chu de loc/tim nhanh ngay trong o do (khong phai keo chuot lot qua het danh
    // sach dai nhu anh CS gui). Chi ap dung cho cac muc ma value===label (khong co code an
    // nhu '__def__'/'__none__'/index) de khong pha logic cascading phia duoi — Kieu/Size,
    // Chat lieu, Chon muc gia van giu <select> thuong vi it lua chon hon va co gia tri
    // ngam khac voi nhan hien thi.
    const searchInput = (id, values, curVal, placeholder, labels) =>
      `<input type="text" id="${id}" list="${id}-dl" autocomplete="off" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(curVal || '')}" />` +
      `<datalist id="${id}-dl">${values.map((v) => `<option value="${escapeHtml(v)}"${labels && labels[v] ? ` label="${escapeHtml(labels[v])}"` : ''}></option>`).join('')}</datalist>`;
    let html = '';
    let cand = null;

    // 1) Nhóm sản phẩm
    const groups = [...new Set(pool.map((it) => it.n).filter(Boolean))].sort(_vnSort_);
    if (_bld.nhom && groups.indexOf(_bld.nhom) === -1) _bld.nhom = '';
    if (groups.length === 1 && !_bld.nhom) _bld.nhom = groups[0];
    if (groups.length) html += row(`Nhóm sản phẩm (${groups.length})`, searchInput('pkb-nhom', groups, _bld.nhom, '— Tất cả nhóm — (gõ để tìm hoặc bấm chọn)'));
    const pool2 = _bld.nhom ? pool.filter((it) => it.n === _bld.nhom) : pool;

    // 2) Tên sản phẩm / tên thương mại (gộp, bỏ trùng)
    if (!words.length && _flatMode !== 'live' && !_bld.nhom) {
      dyn.innerHTML = html + '<div class="pk-price-loading">Gõ tên ở ô trên hoặc chọn Nhóm sản phẩm để hiện danh sách tên.</div>';
      _bindBuilder_(dyn, null); return;
    }
    const nameMap = {};
    pool2.forEach((it) => _itemNames_(it).forEach((nm) => { const f = _fold_(nm); if (!nameMap[f]) nameMap[f] = nm; }));
    const names = Object.keys(nameMap).map((f) => nameMap[f]).sort(_vnSort_);
    if (_bld.ten && !nameMap[_fold_(_bld.ten)]) _bld.ten = '';
    if (!_bld.ten && names.length === 1) _bld.ten = names[0];
    const nameLabels = {};   // nhãn nhỏ cạnh tên trong danh sách gợi ý (label của <option> — không đổi giá trị chọn, không vào copy đơn)
    names.forEach((nm) => {
      const f = _fold_(nm), gs = [...new Set(pool2.filter((it) => _itemNames_(it).some((x) => _fold_(x) === f)).map((it) => it.n).filter(Boolean))];
      const note = gs.slice(0, 2).map((g) => _grpNote_(g, nm)).join(' · ');
      if (note) nameLabels[nm] = note;
    });
    html += row(`Tên sản phẩm (${names.length})`, searchInput('pkb-ten', names, _bld.ten, '— Chọn — (gõ để tìm hoặc bấm chọn)', nameLabels));

    if (_bld.ten) {
      const tf = _fold_(_bld.ten);
      const poolT = pool2.filter((it) => _itemNames_(it).some((nm) => _fold_(nm) === tf));

      // 3) Kiểu / Size
      const sizeVal = (it) => it.s || '__def__';
      const sizes = [...new Set(poolT.map(sizeVal))].sort(_vnSort_);
      if (_bld.size && sizes.indexOf(_bld.size) === -1) _bld.size = '';
      if (!_bld.size && sizes.length === 1) _bld.size = sizes[0];
      html += row(`Kiểu / Size (${sizes.length})`, `<select id="pkb-size"><option value="">— Chọn —</option>${sizes.map((v) => opt(v, v === '__def__' ? '(mặc định)' : v, v === _bld.size)).join('')}</select>`);

      if (_bld.size) {
        const poolS = poolT.filter((it) => sizeVal(it) === _bld.size);
        // 4) Chất liệu (chỉ hiện khi sheet có ghi chất liệu)
        const clVal = (it) => it.c || '__none__';
        const cls = [...new Set(poolS.map(clVal))].sort(_vnSort_);
        if (_bld.cl && cls.indexOf(_bld.cl) === -1) _bld.cl = '';
        if (!_bld.cl && cls.length === 1) _bld.cl = cls[0];
        if (cls.length > 1 || (cls.length === 1 && cls[0] !== '__none__')) {
          html += row(`Chất liệu (${cls.length})`, `<select id="pkb-cl"><option value="">— Chọn —</option>${cls.map((v) => opt(v, v === '__none__' ? '(không ghi)' : v, v === _bld.cl)).join('')}</select>`);
        }
        if (_bld.cl) {
          const cands = poolS.filter((it) => clVal(it) === _bld.cl);
          // 5) Còn nhiều dòng khác giá → Sale tự tích đúng dòng
          const distinct = new Set(cands.map(_priceOfItem_));
          if (cands.length > 1 && distinct.size > 1) {
            html += row('Chọn đúng mức giá', `<select id="pkb-cand"><option value="">— Chọn —</option>${cands.map((it, i) => opt(String(i), (_priceOfItem_(it) ? _priceOfItem_(it).toLocaleString('vi-VN') + 'k' : 'chưa có giá') + ' — ' + (it.t || it.m), String(i) === String(_bld.cand))).join('')}</select>`);
            cand = cands[Number(_bld.cand)] || null;
          } else {
            cand = cands[0] || null;
          }
        }
      }
    }

    if (cand) {
      const autoK = _priceOfItem_(cand);
      if (!_bld.priceEdited) _bld.priceK = autoK ? String(autoK) : '';
      html += row('Màu (ghi chú, bỏ trống được)', searchInput('pkb-mau', PK_COLOR_OPTS, _bld.mau, '— Bỏ trống — (gõ để tìm hoặc bấm chọn)'));
      html += row('Đậm / nhạt', searchInput('pkb-dam', PK_SHADE_OPTS, _bld.dam, '— Bỏ trống — (gõ để tìm hoặc bấm chọn)'));
      html += `<div class="pk-builder-inline">
        <div><label>Số lượng</label><input type="number" id="pkb-qty" min="1" value="${escapeHtml(_bld.qty)}" /></div>
        <div><label>Giá (nghìn đ) — ${escapeHtml(_stoneLabel_(cand))}</label><input type="number" id="pkb-price" min="0" value="${escapeHtml(_bld.priceK)}" placeholder="tự nhập nếu chưa có giá" /></div>
      </div>`;
      html += `<div class="pk-builder-inline">
        <div><label>CTKM cho sản phẩm này</label><select id="pkb-promotype">
          ${opt('none', 'Không', _bld.promoType === 'none')}${opt('amount', 'Giảm tiền (k)', _bld.promoType === 'amount')}${opt('percent', 'Giảm %', _bld.promoType === 'percent')}${opt('gift', 'Tặng quà', _bld.promoType === 'gift')}
        </select></div>
        <div id="pkb-promoval-wrap" style="${_bld.promoType === 'none' ? 'display:none' : ''}"><label>&nbsp;</label><input type="text" id="pkb-promoval" value="${escapeHtml(_bld.promoVal)}" placeholder="${_bld.promoType === 'gift' ? 'Quà tặng (VD: dây đeo)' : (_bld.promoType === 'percent' ? '% giảm' : 'Số tiền giảm (k)')}" /></div>
      </div>`;
      {
        // Panel tham khảo: các dòng CTKM (sheet CTKM, nằm cạnh sheet giá) có nhắc tới sản phẩm
        // đang soạn — CHỈ để CS xem/đối chiếu, KHÔNG tự điền vào ô Giảm tiền/Giảm % ở trên (cấu
        // trúc sheet CTKM tự do, không đoán chắc được số tiền/% để tự áp — tránh áp nhầm).
        // Rieng KHOI nay co the AN/HIEN qua 1 o tich nho (khac voi muc "CTKM cho sản phẩm này" ở
        // trên, muc do luon hien de Sale ap CTKM binh thuong) — mac dinh AN cho gon, tich moi hien.
        html += `<label class="pk-ctkm-info-toggle"><input type="checkbox" id="pkb-ctkm-info-toggle" ${_showCtkmInfo ? 'checked' : ''} /> 🎁 Hiện thông tin CTKM tham khảo cho sản phẩm này</label>`;
        if (_showCtkmInfo) {
          const ctkmMatches = _ctkmForProduct_(cand.t, cand.m);
          if (ctkmMatches.length) {
            html += `<div class="pk-builder-ctkm-box">
              <div class="pk-builder-ctkm-title">🎉 CTKM đang có, liên quan sản phẩm này (tham khảo — không tự áp vào giá):</div>
              ${ctkmMatches.map((t) => `<div class="pk-builder-ctkm-row">${escapeHtml(t)}</div>`).join('')}
            </div>`;
          } else if (Array.isArray(_ctkmRows) && _ctkmRows.length) {
            html += `<div class="pk-builder-ctkm-box pk-builder-ctkm-empty">🎉 Sheet CTKM hiện không có chương trình nào nhắc tới sản phẩm này.</div>`;
          }
        }
      }
      html += `<div class="pk-builder-summary"><div id="pkb-line-total"></div><button id="pkb-add-btn" class="pk-price-addbtn">+ Thêm vào đơn</button></div>`;
    }
    dyn.innerHTML = html;
    _bindBuilder_(dyn, cand);
    if (cand) _refreshBldTotal_();
  }

  function _refreshBldTotal_() {
    const el = panelEl.querySelector('#pkb-line-total');
    if (!el) return;
    const qty = Math.max(1, Number(_bld.qty) || 1);
    const base = qty * (Number(_bld.priceK) || 0) * 1000;
    const total = _applyPromo_(base, _bld.promoType, _bld.promoVal);
    el.innerHTML = `Thành tiền: <b>${total.toLocaleString('vi-VN')}đ</b>` +
      (total !== base ? ` <span class="pk-builder-was">(trước CTKM ${base.toLocaleString('vi-VN')}đ)</span>` : '') +
      (_bld.promoType === 'gift' && _bld.promoVal ? ` · 🎁 ${escapeHtml(_bld.promoVal)}` : '');
  }

  function _bindBuilder_(dyn, cand) {
    const on = (id, fn) => { const el = dyn.querySelector('#' + id); if (el) el.addEventListener('change', fn); };
    on('pkb-nhom', (e) => { _bld.nhom = e.target.value; _bld.ten = ''; _bld.size = ''; _bld.cl = ''; _bld.cand = ''; _bld.priceEdited = false; renderBuilderDyn_(); });
    on('pkb-ten', (e) => { _bld.ten = e.target.value; _bld.size = ''; _bld.cl = ''; _bld.cand = ''; _bld.priceEdited = false; renderBuilderDyn_(); });
    on('pkb-size', (e) => { _bld.size = e.target.value; _bld.cl = ''; _bld.cand = ''; _bld.priceEdited = false; renderBuilderDyn_(); });
    on('pkb-cl', (e) => { _bld.cl = e.target.value; _bld.cand = ''; _bld.priceEdited = false; renderBuilderDyn_(); });
    on('pkb-cand', (e) => { _bld.cand = e.target.value; _bld.priceEdited = false; renderBuilderDyn_(); });
    on('pkb-mau', (e) => { _bld.mau = e.target.value; });
    on('pkb-dam', (e) => { _bld.dam = e.target.value; });
    on('pkb-promotype', (e) => { _bld.promoType = e.target.value; _bld.promoVal = ''; renderBuilderDyn_(); });
    on('pkb-ctkm-info-toggle', (e) => { _showCtkmInfo = e.target.checked; renderBuilderDyn_(); });
    const typing = (id, fn) => { const el = dyn.querySelector('#' + id); if (el) el.addEventListener('input', (e) => { fn(e.target.value); _refreshBldTotal_(); }); };
    typing('pkb-qty', (v) => { _bld.qty = v; });
    typing('pkb-price', (v) => { _bld.priceK = v; _bld.priceEdited = v !== ''; }); // xoá trống → quay lại giá tự động
    typing('pkb-promoval', (v) => { _bld.promoVal = v; });
    const addBtn = dyn.querySelector('#pkb-add-btn');
    if (addBtn && cand) addBtn.addEventListener('click', () => {
      const qty = Math.max(1, Number(_bld.qty) || 1);
      const type = _bld.promoType;
      addToCart_({
        name: _bld.ten,
        note: '',
        price: (Number(_bld.priceK) || 0) * 1000,
        chatLieu: cand.c || '',
        mauSac: [_bld.mau, _bld.dam].filter(Boolean).join(' '),
        nhom: cand.n || _bld.nhom || '',
        size: cand.s || '',
        qty,
        promoType: type,
        promoValue: type === 'gift' ? String(_bld.promoVal || '').trim() : (type === 'none' ? '' : (Number(_bld.promoVal) || 0))
      });
      setStatus('✅ Đã thêm "' + _bld.ten + '" vào đơn — chọn tiếp sản phẩm tiếp theo.');
      _bld = _bldBlank_();
      const q = panelEl.querySelector('#pkb-q'); if (q) q.value = '';
      if (_flatMode === 'live') _flatItems = [];
      renderBuilderCombos_();
      renderBuilderDyn_();
    });
  }

  // ══════════════════════════════ ĐƠN HÀNG ĐANG TÍNH (giỏ tạm) ══════════════════════════════
  // Muc dich: sale tra cuu nhieu san pham lien tuc, bam "+ Them" tung san pham vao 1 danh sach
  // tam, tick chon/sua so luong/gia, sai thi xoa hoac them dong thu cong — he thong tu cong
  // tong thanh 1 don gom nhung gi bao nhieu tien, kem qua tang/giam gia/freeship.
  // Luu theo TUNG SDT khach (chrome.storage.local, rieng may nay) de doi qua lai giua cac
  // doan chat khac nhau khong bi lan/mat don dang tinh do.
  let _cartItems = [];
  let _cartExtra = { showCustInfo: false, honorific: '', custName: '', custPhone: '', address: '', gift: '', discountType: 'none', discountValue: 0, freeship: false, gold: 0, status: '', priceInK: false };
  let _cartLoadedFor = null;

  function _cartKey_(phone) { return 'pkCart_' + (phone || '_no_phone_'); }

  function loadCartForCurrentPhone_() {
    const key = _cartKey_(_currentPhone);
    if (_cartLoadedFor === key) { renderCart_(); return; }
    chrome.storage.local.get([key], (res) => {
      const saved = res[key] || { items: [], extra: { showCustInfo: false, honorific: '', custName: '', custPhone: '', address: '', gift: '', discountType: 'none', discountValue: 0, freeship: false, gold: 0, status: '', priceInK: false } };
      _cartItems = saved.items || [];
      _cartExtra = Object.assign({ showCustInfo: false, honorific: '', custName: '', custPhone: '', address: '', gift: '', discountType: 'none', discountValue: 0, freeship: false, gold: 0, status: '', priceInK: false }, saved.extra || {});
      _cartLoadedFor = key;
      renderCart_();
    });
  }

  function saveCart_() {
    const key = _cartKey_(_currentPhone);
    chrome.storage.local.set({ [key]: { items: _cartItems, extra: _cartExtra } });
  }

  // Ghi chú NHỎ để người đọc phân biệt (không bao giờ đưa vào nội dung copy đơn): nhóm sản phẩm; nhóm "Trang sức nguồn" thêm chữ nguồn.
  function _grpNote_(nhom, name) {
    const n = String(nhom || '').trim();
    if (!n) return '';
    return (/nguồn/i.test(n) || /^trang sức nguồn/i.test(String(name || ''))) ? 'nguồn (' + n + ')' : 'nhóm ' + n;
  }
  function addToCart_(item) {
    // Neu Chat lieu la 1 o gom nhieu lua chon danh so chung (vd "1. X 2. Y 3. Z") thi tach rieng
    // thanh danh sach de Sale TICK CHON tung cai (co the chon nhieu) thay vi nhet ca cum cho khach.
    // Chua chon gi -> chatLieu de trong (khong con mac dinh nhet nguyen chuoi tho nhu truoc).
    const clOptions = _parseNumberedList_(item.chatLieu);
    _cartItems.push({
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
      vangTuoi: '', // tuoi vang 10K/14K/18K (chi dung khi SP co boc/ma vang)
      // TEN CHUAN gui khach (Duyen 2026-12-19, xem ome-ten-chuan.js): mau so / size MAC DINH AN, Sale tich moi hien;
      // cam thach bat buoc type a|b; "tron/det" chon 1.
      showMauSo: false, showSize: false, camThachType: '', kieu: '',
      mauSac: item.mauSac || '',
      size: item.size || '',
      promoType: item.promoType || 'none',   // CTKM riêng của dòng: none | amount (k) | percent | gift
      promoValue: item.promoValue === undefined ? '' : item.promoValue,
      inTotalDiscount: item.inTotalDiscount !== false, // co tinh vao "Giam gia TONG" (o pk-cart-discount-*,
                                                        // ap dung tren tong cac SP duoc tich) hay khong.
                                                        // Mac dinh CO tinh — bo tick de loai rieng SP nay ra.
      checked: true
    });
    saveCart_();
    renderCart_();
  }

  // Tuoi vang (10K/14K/18K) cho san pham co BOC/MA vang — Duyen yeu cau 2026-11-10. Khi chat lieu / ten SP
  // co chu "boc vang", "ma vang", "co vang"... (hoac "vang 10k/14k/18k") thi dong gio hien 3 o tich chon
  // 1 tuoi vang; ket qua nam o it.vangTuoi va tu them vao don gui khach ("... chat lieu x vang 14k").
  // Muon them 24K: them '24K' vao mang duoi day, khong can sua cho khac.
  const PK_GOLD_KARATS = ['10K', '14K', '18K'];
  function _hasGoldPlating_(it) {
    const txt = _stripVNlocal_([it.name, it.chatLieu, (it.chatLieuOptions || []).join(' ')].join(' ')).toLowerCase();
    return /(boc|ma|gan|dat|co|kem|vien|phu)\s*vang/.test(txt) || /vang\s*(10|14|18|24)\s*k/.test(txt);
  }

  // Dong co chat lieu la cam thach (o chat lieu / lua chon da tich / ten) -> BAT BUOC chon type A hoac B.
  function _needCamThach_(it) {
    return /cẩm\s*thạch/i.test([it.name, it.chatLieu].join(' '));
  }
  // Ten con dang "tron/det" (2 lua chon chu cai) -> cho Sale chon 1.
  function _kieuChoices_(it) {
    const m = /(?<![\p{L}\p{N}\/])([\p{L}]{2,})\/([\p{L}]{2,})(?![\p{L}\p{N}\/])/u.exec(String(it.name || '').replace(/\([^)]*\)/g, ' '));
    return m ? [m[1].toLowerCase(), m[2].toLowerCase()] : [];
  }
  function _cartNameWarnings_() {
    const out = [];
    _cartItems.filter((i) => i.checked).forEach((i, n) => { _stdOf_(i).warnings.forEach((w) => out.push('SP ' + (n + 1) + ': ' + w)); });
    return out;
  }
  function _stdOf_(it) {
    return (globalThis.OmeTenChuan || {}).chuanHoaTen
      ? globalThis.OmeTenChuan.chuanHoaTen({
        name: it.name, chatLieu: it.chatLieu, chatLieuOptions: it.chatLieuOptions,
        vang: (it.vangTuoi && _hasGoldPlating_(it)) ? it.vangTuoi : '',
        camThachType: it.camThachType, kieu: it.kieu, size: it.size, showMauSo: it.showMauSo, showSize: it.showSize
      }, { sanitize: sanitizeProductName_ })
      : { text: sanitizeProductName_(String(it.name || '')), warnings: [] };   // thieu file (khong nen xay ra) -> tu lui ve ten da loc tu cam
  }

  function renderCart_() {
    const section = panelEl.querySelector('#pk-cart-section');
    if (!section) return;
    if (_cartItems.length) section.dataset.everOpened = '1';
    section.style.display = (_cartItems.length || section.dataset.everOpened) ? 'block' : 'none';
    panelEl.querySelector('#pk-cart-count').textContent = _cartItems.filter(i => i.checked).length;

    const list = panelEl.querySelector('#pk-cart-list');
    list.innerHTML = _cartItems.map((it) => {
      // Neu day la dong co Chat lieu duoc tach tu 1 o gom nhieu lua chon (xem _parseNumberedList_
      // trong addToCart_), hien checkbox tick tung lua chon (duoc tick nhieu) thay vi 1 o text
      // nhet nguyen chuoi. Dong nhap thu cong / chat lieu don gian (vd "VÀNG 10K") van la o text
      // nhu cu — khong ep phai co danh sach khi khong can.
      const selectedCl = new Set((it.chatLieu || '').split(',').map((s) => s.trim()).filter(Boolean));
      const chatLieuHtml = (it.chatLieuOptions && it.chatLieuOptions.length)
        ? `<div class="pk-cart-chatlieu-multi">
            <div class="pk-cl-multi-label">Chất liệu (chọn 1):</div>
            ${it.chatLieuOptions.map((opt) => `
              <label class="pk-cl-opt">
                <input type="checkbox" class="pk-cl-opt-chk" data-opt="${escapeHtml(opt)}" ${selectedCl.has(opt) ? 'checked' : ''} />
                <span>${escapeHtml(opt)}</span>
              </label>`).join('')}
          </div>`
        : `<input type="text" class="pk-cart-chatlieu" value="${escapeHtml(it.chatLieu || '')}" placeholder="Chất liệu" />`;
      return `
      <div class="pk-cart-row" data-id="${it.id}">
        <input type="checkbox" class="pk-cart-chk" ${it.checked ? 'checked' : ''} />
        <input type="text" class="pk-cart-name" value="${escapeHtml(it.name)}" placeholder="Tên sản phẩm" />
        <input type="number" class="pk-cart-qty" value="${it.qty}" min="1" title="Số lượng" />
        <input type="number" class="pk-cart-price" value="${_cartExtra.priceInK ? (it.price ? it.price / 1000 : '') : it.price}" min="0" title="${_cartExtra.priceInK ? 'Đơn giá (nghìn đ — gõ 2800 = 2.800.000đ)' : 'Đơn giá (đ)'}" />
        <button class="pk-cart-del" title="Xoá dòng này">✕</button>
        ${_grpNote_(it.nhom, it.name) ? `<div class="pk-cart-grp">${escapeHtml(_grpNote_(it.nhom, it.name))}</div>` : ''}
        <div class="pk-cart-detail-row">
          ${chatLieuHtml}
          <div class="pk-cart-vang-row" style="${_hasGoldPlating_(it) ? '' : 'display:none'}">
            <span class="pk-cl-multi-label">Vàng:</span>
            ${PK_GOLD_KARATS.map((kt) => `
              <label class="pk-cl-opt">
                <input type="checkbox" class="pk-vang-chk" data-kt="${kt}" ${it.vangTuoi === kt ? 'checked' : ''} />
                <span>${kt}</span>
              </label>`).join('')}
          </div>
          <input type="text" class="pk-cart-mausac" value="${escapeHtml(it.mauSac || '')}" placeholder="Màu sắc" />
          <input type="text" class="pk-cart-size" value="${escapeHtml(it.size || '')}" placeholder="Size" />
        </div>
        <div class="pk-cart-std-row">
          <label class="pk-cl-opt" title="Mặc định ẨN khỏi bản gửi khách — tích nếu muốn hiện"><input type="checkbox" class="pk-show-mauso" ${it.showMauSo ? 'checked' : ''} /><span>Hiện mẫu số</span></label>
          <label class="pk-cl-opt" title="Mặc định ẨN khỏi bản gửi khách — tích nếu muốn hiện"><input type="checkbox" class="pk-show-size" ${it.showSize ? 'checked' : ''} /><span>Hiện size</span></label>
          <span class="pk-ct-row" style="${_needCamThach_(it) ? '' : 'display:none'}">
            <span class="pk-cl-multi-label">Cẩm thạch:</span>
            ${['a', 'b'].map((t) => `<label class="pk-cl-opt"><input type="checkbox" class="pk-ct-type" data-t="${t}" ${it.camThachType === t ? 'checked' : ''} /><span>type ${t.toUpperCase()}</span></label>`).join('')}
          </span>
          <span class="pk-kieu-row" style="${_kieuChoices_(it).length ? '' : 'display:none'}">
            <span class="pk-cl-multi-label">Kiểu:</span>
            <select class="pk-kieu"><option value="">— chọn —</option>${_kieuChoices_(it).map((k) => `<option value="${escapeHtml(k)}"${it.kieu === k ? ' selected' : ''}>${escapeHtml(k)}</option>`).join('')}</select>
          </span>
        </div>
        <div class="pk-cart-promo-row">
          <select class="pk-cart-promotype" title="CTKM riêng cho sản phẩm này">
            <option value="none"${(it.promoType || 'none') === 'none' ? ' selected' : ''}>CTKM: không</option>
            <option value="amount"${it.promoType === 'amount' ? ' selected' : ''}>Giảm tiền (k)</option>
            <option value="percent"${it.promoType === 'percent' ? ' selected' : ''}>Giảm %</option>
            <option value="gift"${it.promoType === 'gift' ? ' selected' : ''}>Tặng quà</option>
          </select>
          <input type="text" class="pk-cart-promoval" value="${escapeHtml(it.promoValue === undefined ? '' : it.promoValue)}" placeholder="${it.promoType === 'gift' ? 'Quà tặng' : (it.promoType === 'percent' ? '% giảm' : 'Số tiền (k)')}" style="${(!it.promoType || it.promoType === 'none') ? 'display:none' : ''}" />
          <span class="pk-cart-linetotal"></span>
        </div>
        <div class="pk-cart-noteextra-row">
          <input type="text" class="pk-cart-noteextra" value="${escapeHtml(it.noteExtra || '')}" placeholder="📝 Ghi chú thêm cho sản phẩm này (không bắt buộc)" />
        </div>
        <label class="pk-cart-total-disc-chk" title="Có tính sản phẩm này vào mục 'Giảm giá tổng' bên dưới không">
          <input type="checkbox" class="pk-cart-intotaldisc" ${it.inTotalDiscount !== false ? 'checked' : ''} /> Tính vào Giảm giá tổng
        </label>
        ${it.note ? `<div class="pk-cart-note">${escapeHtml(it.note)}</div>` : ''}
      </div>
    `;
    }).join('') || '<div class="pk-cart-empty">Chưa có sản phẩm nào. Dùng tab "Soạn đơn" hoặc "+ Thêm" ở kết quả tra giá phía trên, hoặc "+ Thêm dòng thủ công".</div>';

    list.querySelectorAll('.pk-cl-opt-chk').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const rowEl = e.target.closest('.pk-cart-row');
        const id = rowEl.dataset.id;
        // Tên chuẩn gửi khách chỉ lấy 1 chất liệu (Duyên 2026-12-19): tích ô nào thì bỏ tích các ô còn lại
        if (e.target.checked) rowEl.querySelectorAll('.pk-cl-opt-chk').forEach((c) => { if (c !== e.target) c.checked = false; });
        const checkedOpts = [...rowEl.querySelectorAll('.pk-cl-opt-chk:checked')].map((c) => c.dataset.opt);
        _updateCartItem_(id, 'chatLieu', checkedOpts.join(', '), true);
        saveCart_();
      });
    });

    // Tich tuoi vang: chi chon 1 (tich o khac thi bo o cu; tich lai o dang chon thi bo chon)
    list.querySelectorAll('.pk-vang-chk').forEach((chk) => {
      chk.addEventListener('change', (e) => {
        const rowEl = e.target.closest('.pk-cart-row');
        const val = e.target.checked ? e.target.dataset.kt : '';
        rowEl.querySelectorAll('.pk-vang-chk').forEach((c) => { c.checked = (c.dataset.kt === val); });
        _updateCartItem_(rowEl.dataset.id, 'vangTuoi', val);
      });
    });
    // Hien/an hang tich vang theo chat lieu / ten dang go (khong render lai de khong mat con tro)
    const _refreshGoldRow_ = (rowEl) => {
      const it2 = _cartItems.find((x) => x.id === rowEl.dataset.id);
      const g = rowEl.querySelector('.pk-cart-vang-row');
      if (it2 && g) g.style.display = _hasGoldPlating_(it2) ? '' : 'none';
    };
    list.querySelectorAll('.pk-cl-opt-chk').forEach((chk) => chk.addEventListener('change', (e) => _refreshGoldRow_(e.target.closest('.pk-cart-row'))));

    list.querySelectorAll('.pk-cart-row').forEach((row) => {
      const id = row.dataset.id;
      row.querySelector('.pk-cart-name').addEventListener('input', () => _refreshGoldRow_(row));
      const clTxt = row.querySelector('.pk-cart-chatlieu');
      if (clTxt) clTxt.addEventListener('input', () => _refreshGoldRow_(row));
      row.querySelector('.pk-cart-chk').addEventListener('change', (e) => { _updateCartItem_(id, 'checked', e.target.checked); saveCart_(); });
      const nameEl = row.querySelector('.pk-cart-name');
      nameEl.addEventListener('input', (e) => { _updateCartItem_(id, 'name', e.target.value, true); });
      nameEl.addEventListener('change', () => { saveCart_(); });
      const chatLieuEl = row.querySelector('.pk-cart-chatlieu');
      if (chatLieuEl) {
        chatLieuEl.addEventListener('input', (e) => { _updateCartItem_(id, 'chatLieu', e.target.value, true); });
        chatLieuEl.addEventListener('change', () => { saveCart_(); });
      }
      const mauSacEl = row.querySelector('.pk-cart-mausac');
      mauSacEl.addEventListener('input', (e) => { _updateCartItem_(id, 'mauSac', e.target.value, true); });
      mauSacEl.addEventListener('change', () => { saveCart_(); });
      const sizeEl = row.querySelector('.pk-cart-size');
      sizeEl.addEventListener('input', (e) => { _updateCartItem_(id, 'size', e.target.value, true); });
      sizeEl.addEventListener('change', () => { saveCart_(); });
      const qtyEl = row.querySelector('.pk-cart-qty');
      qtyEl.addEventListener('input', (e) => { _updateCartItem_(id, 'qty', Math.max(1, Number(e.target.value) || 1), true); });
      qtyEl.addEventListener('change', () => { saveCart_(); });
      const priceEl = row.querySelector('.pk-cart-price');
      priceEl.addEventListener('input', (e) => {
        const raw = Math.max(0, Number(e.target.value) || 0);
        const price = _cartExtra.priceInK ? raw * 1000 : raw; // toggle "nhap gia theo nghin" — luon luu du.lieu goc bang dong day du
        _updateCartItem_(id, 'price', price, true);
      });
      priceEl.addEventListener('change', () => { saveCart_(); });
      row.querySelector('.pk-cart-promotype').addEventListener('change', (e) => {
        _updateCartItem_(id, 'promoType', e.target.value); _updateCartItem_(id, 'promoValue', '');
        saveCart_(); renderCart_();
      });
      const promoValEl = row.querySelector('.pk-cart-promoval');
      promoValEl.addEventListener('input', (e) => {
        const it2 = _cartItems.find((x) => x.id === id);
        _updateCartItem_(id, 'promoValue', it2 && it2.promoType === 'gift' ? e.target.value : (Number(e.target.value) || 0), true);
      });
      promoValEl.addEventListener('change', () => { saveCart_(); });
      const noteExtraEl = row.querySelector('.pk-cart-noteextra');
      noteExtraEl.addEventListener('input', (e) => { _updateCartItem_(id, 'noteExtra', e.target.value, true); });
      noteExtraEl.addEventListener('change', () => { saveCart_(); });
      row.querySelector('.pk-cart-intotaldisc').addEventListener('change', (e) => {
        _updateCartItem_(id, 'inTotalDiscount', e.target.checked); saveCart_();
      });
      row.querySelector('.pk-show-mauso').addEventListener('change', (e) => { _updateCartItem_(id, 'showMauSo', e.target.checked); });
      row.querySelector('.pk-show-size').addEventListener('change', (e) => { _updateCartItem_(id, 'showSize', e.target.checked); });
      row.querySelectorAll('.pk-ct-type').forEach((c) => c.addEventListener('change', (e) => {   // chọn 1: tích A thì bỏ B
        const val = e.target.checked ? e.target.dataset.t : '';
        row.querySelectorAll('.pk-ct-type').forEach((o) => { o.checked = (o.dataset.t === val); });
        _updateCartItem_(id, 'camThachType', val);
      }));
      row.querySelector('.pk-kieu').addEventListener('change', (e) => { _updateCartItem_(id, 'kieu', e.target.value); });
      // Tên / chất liệu đổi -> hiện/ẩn hàng cẩm thạch + kiểu (không render lại để khỏi mất con trỏ)
      const _refreshStd_ = () => {
        const it3 = _cartItems.find((x) => x.id === id); if (!it3) return;
        row.querySelector('.pk-ct-row').style.display = _needCamThach_(it3) ? '' : 'none';
        row.querySelector('.pk-kieu-row').style.display = _kieuChoices_(it3).length ? '' : 'none';
      };
      nameEl.addEventListener('input', _refreshStd_);
      if (chatLieuEl) chatLieuEl.addEventListener('input', _refreshStd_);
      row.querySelectorAll('.pk-cl-opt-chk').forEach((c) => c.addEventListener('change', _refreshStd_));
      row.querySelector('.pk-cart-del').addEventListener('click', () => {
        _cartItems = _cartItems.filter((x) => x.id !== id);
        saveCart_(); renderCart_();
      });
    });

    panelEl.querySelector('#pk-cart-showcust').checked = !!_cartExtra.showCustInfo;
    panelEl.querySelector('#pk-cart-custinfo').style.display = _cartExtra.showCustInfo ? '' : 'none';
    panelEl.querySelector('#pk-cart-honorific').value = _cartExtra.honorific || '';
    panelEl.querySelector('#pk-cart-custname').value = _cartExtra.custName || '';
    // Tu dien SDT tu ngu canh doan chat (_currentPhone) neu Sale CHUA tung go gi vao o nay —
    // go tay roi thi giu nguyen theo Sale, khong ghi de nua (vd SDT nguoi nhan khac SDT chat).
    if (!_cartExtra.custPhone && _currentPhone) _cartExtra.custPhone = _currentPhone;
    panelEl.querySelector('#pk-cart-custphone').value = _cartExtra.custPhone || '';
    panelEl.querySelector('#pk-cart-address').value = _cartExtra.address || '';
    panelEl.querySelector('#pk-cart-status').value = _cartExtra.status || '';
    panelEl.querySelector('#pk-cart-gift').value = _cartExtra.gift || '';
    panelEl.querySelector('#pk-cart-discount-type').value = _cartExtra.discountType || 'none';
    panelEl.querySelector('#pk-cart-discount-value').value = _cartExtra.discountValue || '';
    panelEl.querySelector('#pk-cart-discount-value').style.display = _cartExtra.discountType === 'none' ? 'none' : '';
    panelEl.querySelector('#pk-cart-freeship').checked = !!_cartExtra.freeship;
    panelEl.querySelector('#pk-cart-gold').value = _cartExtra.gold || '';
    panelEl.querySelector('#pk-cart-price-k').checked = !!_cartExtra.priceInK;

    _renderCartTotal_();
  }

  // skipSave = true khi dang go (input) -> khong ghi storage lien tuc, doi blur/change moi luu de do nang
  function _updateCartItem_(id, field, value, deferSave) {
    const it = _cartItems.find((x) => x.id === id);
    if (!it) return;
    it[field] = value;
    if (!deferSave) { saveCart_(); }
    _renderCartTotal_();
    panelEl.querySelector('#pk-cart-count').textContent = _cartItems.filter(i => i.checked).length;
  }

  // Thành tiền 1 dòng = số lượng × đơn giá, rồi trừ CTKM riêng của dòng (giảm tiền k / giảm % / tặng quà không đổi tiền)
  function _lineTotal_(i) {
    const base = (Number(i.qty) || 0) * (Number(i.price) || 0);
    return _applyPromo_(base, i.promoType, i.promoValue);
  }

  // Tính tổng cả đơn: tạm tính (đã trừ CTKM từng dòng) − Giảm giá TỔNG (chỉ tính trên các dòng có
  // tích "Tính vào Giảm giá tổng" — VD 10 SP mà chỉ tích 3 thì % hoặc số tiền giảm chỉ áp trên
  // tổng 3 dòng đó, không áp lên cả đơn) + tiền vàng + ship (40k nếu không Freeship).
  function _cartTotals_() {
    const checked = _cartItems.filter((i) => i.checked);
    const subtotal = checked.reduce((s, i) => s + _lineTotal_(i), 0);
    const discBase = checked.filter((i) => i.inTotalDiscount !== false).reduce((s, i) => s + _lineTotal_(i), 0);
    let discountAmt = 0;
    if (_cartExtra.discountType === 'percent') discountAmt = Math.round(discBase * (Number(_cartExtra.discountValue) || 0) / 100);
    else if (_cartExtra.discountType === 'amount') discountAmt = Number(_cartExtra.discountValue) || 0;
    discountAmt = Math.min(discountAmt, discBase);
    const gold = (Number(_cartExtra.gold) || 0) * _goldUnitAmount;
    const ship = _cartExtra.freeship ? 0 : PK_SHIP_FEE;
    const total = subtotal - discountAmt + gold + ship;
    return { checked, subtotal, discBase, discountAmt, gold, ship, total };
  }

  // ── U3d: CT KHUYẾN MÃI TỰ ĐỘNG (admin cài ở CRM → Settings 'promoConfig'; engine calcPromo_ ở pancake-promo.js) ──
  // Chỉ tính trên các dòng đã tick VÀ chưa có CTKM riêng (promoType = none) để không giảm 2 lần. Kết quả chỉ ĐỀ XUẤT:
  // Sale bấm "Áp vào đơn" mới ghi vào Giảm giá tổng + Quà tặng kèm (không tự đổi gì khi chưa bấm).
  let _promoCfg = null;
  function _loadPromoCfg_(cb) {
    if (_promoCfg) { cb(null); return; }
    safeSendMessage_({ type: 'GET_PROMO_CONFIG' }, (resp) => {
      if (!resp?.ok) { cb(resp?.error || PK_API_ERR); return; }
      _promoCfg = promoNormalize_(resp.data?.promoConfig || '[]');
      cb(null);
    });
  }
  function _calcAutoPromo_() {
    const out = panelEl.querySelector('#pk-cart-promo-out');
    out.style.display = 'block';
    out.textContent = 'Đang tính...';
    _loadPromoCfg_((err) => {
      if (err) { out.innerHTML = `<span style="color:#b91c1c">${escapeHtml(String(err))}</span>`; return; }
      if (!_promoCfg.length) { out.textContent = 'Admin chưa cài chương trình khuyến mãi nào (CRM → Settings → 🎁 Cấu hình khuyến mãi).'; return; }
      const rows = _cartItems.filter((i) => i.checked && (!i.promoType || i.promoType === 'none'));
      if (!rows.length) { out.textContent = 'Chưa có dòng nào để tính (tick sản phẩm và để trống CTKM riêng của dòng).'; return; }
      const voucher = String(panelEl.querySelector('#pk-cart-voucher').value || '').split(',').map((x) => x.trim()).filter(Boolean);
      const r = calcPromo_(rows.map((i) => ({ name: i.name, qty: Number(i.qty) || 0, price: Number(i.price) || 0 })), _promoCfg, { vouchers: voucher });
      const vnd = (n) => Number(n).toLocaleString('vi-VN') + 'đ';
      const giftText = r.gifts.map((g) => g.name + (g.qty > 1 ? ' x' + g.qty : '')).join(', ');
      let h = `<div>Tạm tính: <b>${vnd(r.subtotal)}</b> · Giảm: <b>-${vnd(r.discount)}</b> · Còn: <b>${vnd(r.total)}</b></div>`;
      if (r.applied.length) h += `<div>✅ ${r.applied.map((a) => escapeHtml(a.name)).join('; ')}</div>`;
      if (giftText) h += `<div>🎁 Quà: ${escapeHtml(giftText)}</div>`;
      if (!r.applied.length) h += '<div>Không có chương trình nào áp dụng được cho giỏ này.</div>';
      if (r.applied.length) h += '<button id="pk-cart-promo-apply">Áp vào đơn</button>';
      out.innerHTML = h;
      const btn = out.querySelector('#pk-cart-promo-apply');
      if (btn) btn.addEventListener('click', () => {
        if (_cartExtra.discountType !== 'none' && Number(_cartExtra.discountValue) > 0 &&
            !confirm('Đơn đang có Giảm giá tổng nhập tay. Thay bằng kết quả CT tự động?')) return;
        _cartExtra.discountType = r.discount > 0 ? 'amount' : 'none';
        _cartExtra.discountValue = r.discount;
        // Dòng không dùng CT tự động (có CTKM riêng) không được tính vào giảm giá tổng
        _cartItems.forEach((i) => { if (i.checked && i.promoType && i.promoType !== 'none') i.inTotalDiscount = false; });
        if (giftText) {
          const cur = String(_cartExtra.gift || '').trim();
          if (cur.indexOf(giftText) === -1) _cartExtra.gift = cur ? cur + ', ' + giftText : giftText;
        }
        saveCart_(); renderCart_();
        setStatus('🎁 Đã áp CT tự động vào đơn.');
      });
    });
  }


  function _renderCartTotal_() {
    const t = _cartTotals_();
    const fmt = (n) => n.toLocaleString('vi-VN') + 'đ';
    // cập nhật thành tiền từng dòng
    panelEl.querySelectorAll('#pk-cart-list .pk-cart-row').forEach((rowEl) => {
      const it = _cartItems.find((x) => x.id === rowEl.dataset.id);
      const el = rowEl.querySelector('.pk-cart-linetotal');
      if (it && el) el.textContent = '= ' + fmt(_lineTotal_(it)) + (it.promoType === 'gift' && it.promoValue ? ' 🎁' : '');
    });
    panelEl.querySelector('#pk-cart-total').innerHTML =
      `<div>Tạm tính (${t.checked.length} sản phẩm): <b>${fmt(t.subtotal)}</b></div>` +
      (t.discountAmt > 0 ? `<div>Giảm giá tổng (trên ${_cartItems.filter(i=>i.checked && i.inTotalDiscount!==false).length} SP đã tích): <b>-${fmt(t.discountAmt)}</b></div>` : '') +
      (t.gold > 0 ? `<div>Thêm vàng: <b>+${fmt(t.gold)}</b></div>` : '') +
      `<div>Phí ship: <b>${t.ship ? '+' + fmt(t.ship) : 'Miễn phí'}</b></div>` +
      `<div class="pk-cart-total-final">Tổng đơn: <b>${fmt(t.total)}</b>${_cartExtra.freeship ? ' <span class="pk-cart-freeship-tag">Freeship</span>' : ''}</div>`;
  }

  // Viet hoa chu cai DAU TIEN cua ca cau, phan con lai ha chu thuong — de ten san pham tu
  // DANH_MUC (thuong go VIET HOA HET) in ra don gon nhu Sale tu go tay ("Cuốn 5 ngọc lam thuỷ"),
  // khong VIET HOA HET nhu la dang HET (gay cam giac quat thao/gap).
  function _sentenceCase_(s) {
    s = String(s || '').trim().toLowerCase();
    if (!s) return s;
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  // Đơn để copy gửi khách, theo mẫu Duyên yêu cầu 2026-09:
  //   Chị My Dung Luu 0979766576
  //   Địa chỉ: 244 nguyễn thái học ba đình hà nội
  //   Cuốn 5 ngọc lam thuỷ 4950k giảm 5% còn 4702k
  //   Mix bi vàng 10k 380x2 = 760k
  //   Tổng sau giảm: 10.535k
  //   Freeship
  //   Quà tặng kèm: một bình đá
  //   ĐÃ CHUYỂN FULL - khách qua cửa hàng lấy
  // Mỗi dòng đều qua sanitizeProductName_ (sheet "Lưu ý từ cấm") để không dính từ cấm.
  function _buildCartSummaryText_() {
    const t = _cartTotals_();
    if (!t.checked.length) return ''; // chua tick san pham nao -> tra ve rong, nut Sao chep se bao "chua co san pham" thay vi copy 1 don gan nhu trong
    // kNum: chỉ số đã quy đổi nghìn, CHƯA có chữ 'k' (dùng trong "380x2 = ..." — số nhân KHÔNG
    // kèm 'k', chỉ số cuối mới kèm). k: có kèm 'k' (dùng cho giá gốc/giá sau giảm).
    const kNum = (n) => Math.round(n / 1000).toLocaleString('vi-VN');
    const k = (n) => kNum(n) + 'k';
    const clean = (str) => sanitizeProductName_(str);
    // Bỏ chữ "mặc định" (kể cả "(mặc định)", "Mặc định") khỏi mọi trường khi copy đơn gửi khách (Duyên 2026-12-14) — chữ này chỉ là nhãn nội bộ của danh sách.
    const noDef = (v) => String(v == null ? '' : v).replace(/\(?\s*mặc\s+định\s*\)?/gi, ' ').replace(/\s{2,}/g, ' ').trim();

    const itemLines = t.checked.map((i, idx) => {
      // TÊN CHUẨN (Duyên 2026-12-19): loại + tên ngắn + chất liệu(1) + 10k/14k + số cuốn; mẫu số/size ẩn trừ khi Sale tích — xem ome-ten-chuan.js.
      // Từ cấm đã được lọc TRONG hàm đó (sanitize), nên không gọi clean() lần nữa cho phần tên.
      const std = _stdOf_(i).text;
      const mau = noDef(i.mauSac) ? ' màu ' + noDef(i.mauSac).toLowerCase() : '';
      const desc = `${_sentenceCase_(std)}${mau}`;
      const qty = Math.max(1, Number(i.qty) || 1);
      const unit = Number(i.price) || 0;
      const total = _lineTotal_(i);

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
      return clean(`${idx + 1}. ${desc} ${priceText}${giftSuffix}${noteSuffix}`);   // DÒNG ĐÁNH SỐ như đơn mẫu CRM (viettat.html giaText)
    });

    const lines = [];
    // Chi dua ten/SDT/dia chi vao don khi o "+ Them thong tin KH" dang TICH — tich tat thi
    // KHONG dung du du lieu con luu lai tu don truoc (tranh dinh nham ten/SDT/dia chi cu).
    if (_cartExtra.showCustInfo) {
      const custLine = [_cartExtra.honorific, _cartExtra.custName, _cartExtra.custPhone].filter((x) => x && String(x).trim()).join(' ');
      if (custLine) lines.push(clean(custLine));
      if (_cartExtra.address) lines.push(clean(`Địa chỉ: ${_cartExtra.address}`));
    }
    lines.push(...itemLines);

    // DẠNG ĐƠN MẪU CRM (Duyên 2026-12-19 "giống hệt CRM" — viettat.html giaText): dòng đánh số, "Quà tặng: …", rồi 1 dòng
    // "Tổng đơn: Xk" + " freeship" | " (+ Giá ship Xk)". "Tổng đơn" = tạm tính đã trừ CTKM từng dòng + giảm giá chung, CHƯA gồm vàng/ship.
    const afterDiscount = t.subtotal - t.discountAmt;
    if (t.gold > 0) lines.push(`Thêm vàng: ${k(t.gold)}`);
    if (_cartExtra.gift) lines.push(clean(`Quà tặng: ${_cartExtra.gift}`));
    lines.push(`Tổng đơn: ${k(afterDiscount)}` + (_cartExtra.freeship ? ' freeship' : (t.ship > 0 ? ` (+ Giá ship ${k(t.ship)})` : '')));
    // Có thêm vàng thì ghi thêm tổng cuối (đã gồm vàng + ship) để khách khỏi tự cộng.
    if (t.gold > 0) lines.push(`Tổng cộng: ${k(t.total)}`);
    if (_cartExtra.status) lines.push(clean(_cartExtra.status));

    return lines.join('\n');
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function extractMessages() {
    const sel = settings.selectors?.[PLATFORM];
    if (!sel?.messageList || !sel?.messageItem) return [];

    const container = document.querySelector(sel.messageList);
    if (!container) return [];

    const items = container.querySelectorAll(sel.messageItem);
    const messages = [];
    items.forEach((el) => {
      const text = el.innerText?.trim();
      if (!text) return;
      messages.push({ from: detectSender_(el, sel), text });
    });
    // chỉ lấy tối đa 20 tin gần nhất để tránh payload quá lớn
    return messages.slice(-20);
  }

  // Phân biệt tin khách/nhân viên — CHỈ hoạt động khi đã cấu hình 1 trong 2 selector
  // (customerMsgSelector/agentMsgSelector) trong Options; nếu để trống, giữ nguyên hành vi
  // cũ (gửi "unknown", để AI tự suy luận theo ngữ cảnh) — không phá vỡ cấu hình đã lưu trước đó.
  function detectSender_(el, sel) {
    try {
      if (sel.customerMsgSelector && el.matches(sel.customerMsgSelector)) return "customer";
    } catch (e) { /* selector không hợp lệ — bỏ qua, coi như chưa cấu hình */ }
    try {
      if (sel.agentMsgSelector && el.matches(sel.agentMsgSelector)) return "agent";
    } catch (e) { /* selector không hợp lệ — bỏ qua */ }
    return "unknown";
  }

  // AI khong dung duoc (chua co API key / het luot / loi mang): chi sang muc "Mau tin nhan tu van" (tin nhan co san, khong can key).
  function showAiFallbackHint_() {
    const box = panelEl.querySelector("#pk-ai-suggestions");
    if (!box) return;
    box.innerHTML = '<div style="margin-top:6px;padding:8px;background:#fffbeb;border:1px solid #fde68a;border-radius:6px;font-size:12px;color:#92400e">' +
      '⚠️ AI chưa dùng được lúc này (chưa có API key hoặc hết lượt). Bạn vẫn lấy được tin nhắn: mở mục <b>Mẫu tin nhắn tư vấn</b> để chọn tin nhắn mẫu có sẵn chèn vào ô trả lời.' +
      '<div style="margin-top:6px"><button type="button" class="pk-btn-outline" id="pk-ai-fallback-go">📚 Mở mẫu tin nhắn</button></div></div>';
    box.querySelector('#pk-ai-fallback-go').addEventListener('click', () => {
      const sel = panelEl.querySelector('#pk-menu-sel');
      sel.value = 'tpl'; sel.dispatchEvent(new Event('change', { bubbles: true }));
      const qi = panelEl.querySelector('#pk-tpl-q'), ctx = (panelEl.querySelector('#pk-ctx-input')?.value || '').trim();
      if (qi && !qi.value.trim() && ctx) qi.value = ctx.slice(0, 60);
      if (qi) { qi.focus(); qi.scrollIntoView?.({ block: 'center' }); if (_msgTemplates.length) renderMsgTemplateRows_(); }
    });
  }

  // Thong bao NGAY TRONG khung goi y (canh nut "Lay goi y moi") — truoc day cac truong hop
  // "khong doc duoc tin nhan"/"dang tai"/"backend tra rong" chi ghi vao dong trang thai o DAU
  // panel; panel cuon duoc nen CS dang o duoi cung (cho nut bam) khong thay gi => tuong "viet xong
  // chang hien gi". kind: 'info' | 'warn'.
  function showSugNotice_(text, kind) {
    const box = panelEl && panelEl.querySelector("#pk-ai-suggestions");
    if (!box) return;
    const warn = kind === "warn";
    box.innerHTML = '<div class="pk-ai-cust-loading" style="margin-top:6px;padding:8px;border-radius:6px;font-style:normal;' +
      (warn ? 'background:#fffbeb;border:1px solid #fde68a;color:#92400e' : 'background:#f0f7ff;border:1px solid #dbeafe;color:#1e40af') +
      '">' + escapeHtml(text) + '</div>';
    try { box.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {}
  }

  async function requestSuggestion(manual) {
    const ctxEl = panelEl.querySelector("#pk-ctx-input");
    const ctxText = ctxEl ? ctxEl.value.trim() : "";
    const messages = extractMessages();
    // Khong co tin nhan nhung CS da go san pham/ngu canh vao o "Ngu canh / San pham" => van cho
    // chay (che do tra cuu san pham theo y CS), khong chan.
    if (!messages.length && !ctxText) {
      const msg = "Không đọc được tin nhắn nào trong hội thoại. Hãy mở 1 hội thoại, hoặc gõ tên sản phẩm vào ô \"Ngữ cảnh / Sản phẩm\" rồi bấm lại (nếu hội thoại có tin mà vẫn báo vậy: kiểm tra selector trong Options).";
      setStatus(msg);
      if (manual) showSugNotice_("⚠️ " + msg, "warn");
      return;
    }

    setStatus(manual ? "Đang lấy gợi ý..." : "Hội thoại thay đổi — đang lấy gợi ý mới...");
    const refreshBtn = panelEl.querySelector("#pk-ai-refresh");
    if (manual) {
      showSugNotice_("⏳ Đang lấy gợi ý" + (_useProducts ? " (có tra cứu sản phẩm — có thể mất vài giây)" : "") + "...", "info");
      if (refreshBtn) { refreshBtn.disabled = true; }
    }
    const done_ = () => { if (refreshBtn) refreshBtn.disabled = false; };

    safeSendMessage_(
      {
        type: "FETCH_SUGGESTION",
        payload: {
          platform: PLATFORM,
          messages,
          tone: _activeTone,
          context: ctxText,
          custLines: buildCustLines(),
          withProducts: _useProducts,
          stonePref: _stonePref
        }
      },
      (resp) => {
        done_();
        if (!resp?.ok) {
          setStatus(resp?.error || PK_API_ERR);
          showAiFallbackHint_();
          return;
        }
        renderSuggestions(resp.data);
      }
    );
    // Neu extension bi vo hieu (safeSendMessage_ khong goi callback) thi mo lai nut sau 1 nhip
    setTimeout(() => { if (refreshBtn && refreshBtn.disabled && _extInvalidated) done_(); }, 500);
  }

  // ── 3 câu mở đầu chủ động (dùng khi CS muốn nhắn trước cho khách) ──
  // giống hệt luồng doGenerateOpener() bên Zalo AI: gọi tuần tự 3 hướng (không Promise.all
  // vì Groq giới hạn token/phút, bắn cùng lúc dễ dính 429), mỗi hướng ra 1 ô sửa được +
  // nút "Chèn vào ô trả lời" (KHÔNG có nút tự gửi như bên Zalo — Pancake/Messenger không có
  // API gửi tin công khai, CS luôn tự kiểm tra và bấm Gửi tay, giữ đúng nguyên tắc an toàn
  // đã áp dụng cho phần gửi ảnh).
  async function doGenerateOpeners_() {
    const btn = panelEl.querySelector("#pk-opener-btn");
    const sug = panelEl.querySelector("#pk-ai-suggestions");
    btn.disabled = true; btn.textContent = "AI đang soạn...";
    sug.innerHTML = '<div class="pk-ai-cust-loading">Đang soạn 3 câu mở đầu...</div>';

    const custLines = buildCustLines();
    const results = [];
    for (let i = 0; i < OPENER_ANGLES.length; i++) {
      const angle = OPENER_ANGLES[i];
      sug.innerHTML = `<div class="pk-ai-cust-loading">Đang soạn câu ${i + 1}/${OPENER_ANGLES.length} — ${escapeHtml(angle.label)}...</div>`;
      const data = await new Promise((resolve) => {
        safeSendMessage_(
          { type: "FETCH_OPENER", payload: { custLines, tone: _activeTone, angleInstr: angle.instr, withProducts: _useProducts, stonePref: _stonePref } },
          (resp) => resolve(resp?.ok ? resp.data : { error: resp?.error || PK_API_ERR })
        );
      });
      results.push({ angle, ...data });
    }

    sug.innerHTML = "";
    const label = document.createElement("div");
    label.className = "pk-opener-label";
    label.textContent = "💡 3 câu mở đầu — sửa nếu cần rồi chèn vào ô trả lời";
    sug.appendChild(label);
    results.forEach((r) => {
      const box = document.createElement("div");
      box.className = "pk-opener-box";
      if (r.error) {
        box.innerHTML = `<div class="pk-opener-label">${escapeHtml(r.angle.label)}</div><div style="color:#dc2626;font-size:12px">${escapeHtml(r.error)}</div>`;
        sug.appendChild(box);
        return;
      }
      const ta = document.createElement("textarea");
      ta.rows = 3;
      ta.value = r.suggestion || "";
      const btnRow = document.createElement("div");
      btnRow.className = "pk-opener-btn-row";
      const insertBtn = document.createElement("button");
      insertBtn.className = "pk-btn-outline";
      insertBtn.textContent = "📥 Chèn vào ô trả lời";
      insertBtn.addEventListener("click", () => insertReply(ta.value));
      btnRow.appendChild(insertBtn);
      box.innerHTML = `<div class="pk-opener-label">${escapeHtml(r.angle.label)}</div>`;
      appendBannedNote_(box, r);   // từ cấm còn sót / AI đã tự viết lại
      box.appendChild(ta);
      box.appendChild(btnRow);
      sug.appendChild(box);
    });

    btn.disabled = false; btn.textContent = "💬 Tạo 3 câu mở đầu đa dạng (mua hàng + chat)";
  }

  // Cảnh báo TỪ CẤM (GAS quét lại câu AI viết cho khách): bannedHits = từ cấm CÒN SÓT (không có từ thay thế → CS phải sửa trước khi gửi);
  // rewritten = AI đã tự viết lại 1 lần để tránh từ cấm (chỉ báo cho biết). Không có cờ nào → không hiện gì.
  function bannedNote_(d) {
    if (d && Array.isArray(d.bannedHits) && d.bannedHits.length) return { warn: true, text: "⚠ Còn từ cấm trong câu này: " + d.bannedHits.join(", ") + " — hãy sửa trước khi gửi." };
    if (d && d.rewritten) return { warn: false, text: "✓ AI đã tự viết lại để tránh từ cấm." };
    return null;
  }
  function appendBannedNote_(parent, d) {
    const n = bannedNote_(d); if (!n) return;
    const el = document.createElement("div");
    el.className = "pk-ai-banned-note";
    el.style.cssText = "margin:4px 0;padding:6px 8px;border-radius:6px;font-size:12px;" + (n.warn ? "background:#fef2f2;border:1px solid #fecaca;color:#b91c1c;font-weight:600" : "background:#ecfdf5;border:1px solid #a7f3d0;color:#047857");
    el.textContent = n.text;
    parent.appendChild(el);
  }

  function renderSuggestions(data) {
    const list = data.suggestions?.length ? data.suggestions : data.suggestion ? [data.suggestion] : [];
    const box = panelEl.querySelector("#pk-ai-suggestions");
    box.innerHTML = "";

    if (!list.length) {
      setStatus("Backend không trả về gợi ý nào.");
      showSugNotice_("⚠️ AI không trả về gợi ý nào. Thử bấm \"Lấy gợi ý mới\" lần nữa, hoặc gõ rõ hơn vào ô Ngữ cảnh / Sản phẩm.", "warn");
      return;
    }

    let statusMsg = `${list.length} gợi ý${data.provider ? " (nguồn: " + data.provider + ")" : ""}:`;
    if (data.imageSkipped) statusMsg += ` (⚠️ ảnh "${data.imageSkipped.name}" khớp nhưng >3MB nên bị bỏ qua)`;
    setStatus(statusMsg);
    appendBannedNote_(box, data);   // từ cấm còn sót / AI đã tự viết lại
    list.forEach((text) => {
      const wrap = document.createElement("div");
      wrap.className = "pk-ai-sug-wrap";
      const item = document.createElement("div");
      item.className = "pk-ai-suggestion-item";
      item.innerText = text;
      item.title = "Bấm để chèn vào ô trả lời";
      item.addEventListener("click", () => insertReply(text));
      const bar = document.createElement("div");
      bar.className = "pk-ai-sug-bar";
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "pk-btn-outline pk-ai-sug-edit";
      editBtn.innerText = "✏️ Sửa / huấn luyện AI";
      editBtn.title = "Sửa lại câu trả lời cho đúng ý, rồi lưu để AI học theo";
      editBtn.addEventListener("click", () => openSuggestionEditor_(wrap, item, bar, text));
      bar.appendChild(editBtn);
      wrap.appendChild(item);
      wrap.appendChild(bar);
      box.appendChild(wrap);
    });

    renderImageSuggestion(data.image);
    try { box.scrollIntoView({ block: "nearest", behavior: "smooth" }); } catch (e) {}
  }

  // Cau khach hoi gan nhat — dung lam "ngu canh" khi luu mau AI hoc (cot context cua sheet AIContext).
  function lastCustomerText_() {
    const ms = extractMessages();
    for (let i = ms.length - 1; i >= 0; i--) if (ms[i].from === "customer") return ms[i].text;
    return ms.length ? ms[ms.length - 1].text : "";
  }

  // Sua 1 goi y AI ngay tai cho: chen vao o tra loi, hoac LUU de AI hoc (ghi ve CRM — sheet AIContext,
  // loai combo_template, lan sau backend dua 5 mau moi nhat vao prompt cho moi CS).
  function openSuggestionEditor_(wrap, item, bar, text) {
    item.style.display = "none";
    bar.style.display = "none";
    const ed = document.createElement("div");
    ed.className = "pk-ai-sug-editor";
    const ta = document.createElement("textarea");
    ta.className = "pk-ai-sug-ta";
    ta.value = text;
    ta.rows = Math.min(10, Math.max(4, Math.ceil(text.length / 40)));
    const row = document.createElement("div");
    row.className = "pk-ai-sug-bar";
    const mk = (label, cls) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "pk-btn-outline " + (cls || ""); b.innerText = label;
      row.appendChild(b); return b;
    };
    const insBtn = mk("Chèn vào ô");
    const saveBtn = mk("💾 Lưu để AI học", "pk-ai-sug-save");
    const cancelBtn = mk("Huỷ");
    ed.appendChild(ta); ed.appendChild(row);
    wrap.appendChild(ed);
    ta.focus();
    insBtn.addEventListener("click", () => insertReply(ta.value));
    cancelBtn.addEventListener("click", () => { ed.remove(); item.style.display = ""; bar.style.display = ""; });
    saveBtn.addEventListener("click", () => {
      const content = ta.value.trim();
      if (!content) { setStatus("Câu trả lời trống — không lưu."); return; }
      saveBtn.disabled = true; saveBtn.innerText = "Đang lưu...";
      safeSendMessage_({ type: "SAVE_AI_EXAMPLE", payload: { content, question: lastCustomerText_(), cs: settings.csName || "" } }, (resp) => {
        if (resp?.ok) {
          saveBtn.innerText = "✓ Đã lưu — AI sẽ học";
          setStatus("Đã lưu mẫu về CRM — các lần gợi ý sau AI sẽ học theo mẫu này.");
          item.innerText = content; // hien ban da sua o goi y
          setTimeout(() => { ed.remove(); item.style.display = ""; bar.style.display = ""; }, 1200);
        } else {
          saveBtn.disabled = false; saveBtn.innerText = "💾 Lưu để AI học";
          setStatus(resp?.error || PK_API_ERR);
        }
      });
    });
  }

  // Nút "Copy ảnh sản phẩm" — chỉ hiện khi backend tìm thấy 1 ảnh khớp tên trong thư mục
  // kiến thức Drive. Pancake không có API gửi ảnh công khai (Facebook chặn ở tầng
  // Messenger) nên chỉ copy vào clipboard trình duyệt — CS tự bấm Ctrl+V dán vào khung
  // chat Pancake rồi kiểm tra lại trước khi bấm Gửi. Cố tình KHÔNG tự động dán/gửi.
  function renderImageSuggestion(image) {
    if (!image) return;
    const box = panelEl.querySelector("#pk-ai-suggestions");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "pk-btn-outline";
    btn.innerText = `📷 Copy ảnh: ${image.name}`;
    btn.title = "Copy ảnh vào clipboard — sau đó bấm Ctrl+V vào khung chat Pancake";
    btn.addEventListener("click", () => copyProductImage_(image, btn));
    box.appendChild(btn);
  }

  async function copyProductImage_(image, btn) {
    if (btn) btn.disabled = true;
    setStatus(`Đang chuẩn bị ảnh "${image.name}"...`);
    try {
      const rawBlob = await (await fetch(`data:${image.mimeType};base64,${image.base64}`)).blob();
      const pngBlob = await toPngBlob_(rawBlob);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": pngBlob })]);
      setStatus(`Đã copy ảnh "${image.name}" — bấm Ctrl+V vào khung chat Pancake để dán, kiểm tra rồi mới bấm Gửi.`);
    } catch (e) {
      setStatus(`Copy ảnh thất bại (${e?.message || e}) — thử bấm lại nút Copy ảnh.`);
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // ClipboardItem chỉ hỗ trợ ổn định image/png ở hầu hết trình duyệt — chuyển mọi ảnh
  // (kể cả jpg) qua canvas rồi xuất PNG để dán được chắc chắn vào khung chat Pancake.
  function toPngBlob_(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        canvas.getContext("2d").drawImage(img, 0, 0);
        canvas.toBlob((pngBlob) => {
          URL.revokeObjectURL(url);
          pngBlob ? resolve(pngBlob) : reject(new Error("Không tạo được PNG từ ảnh."));
        }, "image/png");
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("Không đọc được dữ liệu ảnh.")); };
      img.src = url;
    });
  }

  function renderCannedList_() {
    if (!IS_PHONGTHUY || !panelEl) return;
    const box = panelEl.querySelector('#pk-canned-body');
    if (!box) return;
    const groups = {};
    _cannedResponses.forEach(c => { (groups[c.nhom] = groups[c.nhom] || []).push(c); });
    box.innerHTML = '<div id="pk-canned-form"></div><div class="pk-tpl-acts"><button type="button" class="pk-btn-outline" id="pk-canned-add">➕ Thêm mẫu có sẵn</button></div>' + Object.keys(groups).map(nhom =>
      `<div style="font-size:10px;font-weight:700;color:#6b7280;text-transform:uppercase;margin:6px 0 3px">${escapeHtml(nhom)}</div>` +
      groups[nhom].map(c =>
        `<div class="pk-ai-suggestion-item" data-cid="${escapeHtml(c.id)}" title="Bấm để chèn vào ô trả lời — chỗ $$ cần tự điền tay">` +
        `<b>${escapeHtml(c.label)}</b><br>${escapeHtml(c.text.length > 90 ? c.text.slice(0, 90) + '…' : c.text)}` +
        `<div class="pk-tpl-acts"><button type="button" class="pk-btn-outline" data-ceid="${escapeHtml(c.id)}">✏️ Sửa</button>` +
        `<button type="button" class="pk-btn-outline" data-cdid="${escapeHtml(c.id)}">🗑 Xoá</button></div></div>`
      ).join('')
    ).join('');
    box.querySelectorAll('[data-cid]').forEach(el => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button')) return; // bam Sua/Xoa thi khong chen vao o tra loi
        const c = _cannedResponses.find(x => x.id === el.dataset.cid);
        if (c) insertReply(c.text); // dung lai HAM CO SAN — tu dong xu ly ca contenteditable (Messenger) lan textarea
      });
    });
    box.querySelector('#pk-canned-add').addEventListener('click', () => openCannedForm_(null));
    box.querySelectorAll('[data-ceid]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      openCannedForm_(_cannedResponses.find(x => x.id === b.dataset.ceid) || null);
    }));
    box.querySelectorAll('[data-cdid]').forEach(b => b.addEventListener('click', (e) => {
      e.stopPropagation();
      const c = _cannedResponses.find(x => x.id === b.dataset.cdid);
      if (!c || !confirm('Xoá mẫu "' + c.label + '"?\n\nMẫu sẽ bị xoá khỏi CRM và mọi máy.')) return;
      b.disabled = true;
      safeSendMessage_({ type: 'DELETE_CANNED', payload: { id: c.id } }, (resp) => {
        if (resp?.ok) { setStatus('Đã xoá mẫu có sẵn.'); _cannedResponses = _cannedResponses.filter(x => x.id !== c.id); loadPhongThuyKnowledge_(); }
        else { b.disabled = false; setStatus(resp?.error || PK_API_ERR); }
      });
    }));
  }

  // Form them/sua "Mau co san (phong thuy)" — ghi ve sheet CannedResponses (CRM) qua GAS, ai cung sua duoc.
  function openCannedForm_(c) {
    const host = panelEl.querySelector('#pk-canned-form');
    const groups = Array.from(new Set(_cannedResponses.map(x => x.nhom).filter(Boolean)));
    host.innerHTML = `
      <div class="pk-tpl-form-box">
        <div class="pk-tpl-form-title">${c ? '✏️ Sửa mẫu có sẵn' : '➕ Thêm mẫu có sẵn'}</div>
        <input type="text" id="pk-cf-nhom" list="pk-cf-groups" placeholder="Nhóm (VD: A. Chào hỏi)" autocomplete="off" />
        <datalist id="pk-cf-groups">${groups.map(g => `<option value="${escapeHtml(g)}">`).join('')}</datalist>
        <input type="text" id="pk-cf-label" placeholder="Tên mẫu" autocomplete="off" />
        <textarea id="pk-cf-text" rows="6" placeholder="Nội dung (chỗ cần tự điền để $$)"></textarea>
        <div class="pk-ai-sug-bar">
          <button type="button" class="pk-btn-outline pk-ai-sug-save" id="pk-cf-save">💾 Lưu về CRM</button>
          <button type="button" class="pk-btn-outline" id="pk-cf-cancel">Huỷ</button>
        </div>
      </div>`;
    const $ = (id) => host.querySelector(id);
    $('#pk-cf-nhom').value = c ? (c.nhom || '') : '';
    $('#pk-cf-label').value = c ? c.label : '';
    $('#pk-cf-text').value = c ? c.text : '';
    $('#pk-cf-label').focus();
    $('#pk-cf-cancel').addEventListener('click', () => { host.innerHTML = ''; });
    $('#pk-cf-save').addEventListener('click', () => {
      const label = $('#pk-cf-label').value.trim(), text = $('#pk-cf-text').value.trim();
      if (!label || !text) { setStatus('Cần nhập đủ tên và nội dung mẫu.'); return; }
      const btn = $('#pk-cf-save');
      btn.disabled = true; btn.innerText = 'Đang lưu...';
      safeSendMessage_({ type: 'SAVE_CANNED', payload: { id: c ? c.id : '', nhom: $('#pk-cf-nhom').value.trim(), label, text } }, (resp) => {
        if (resp?.ok) { host.innerHTML = ''; setStatus('Đã lưu mẫu có sẵn — CRM và mọi máy sẽ thấy bản mới.'); loadPhongThuyKnowledge_(); }
        else { btn.disabled = false; btn.innerText = '💾 Lưu về CRM'; setStatus(resp?.error || PK_API_ERR); }
      });
    });
  }

  function insertReply(text) {
    const sel = settings.selectors?.[PLATFORM];
    if (!sel?.replyBox) {
      // Không có selector -> copy vào clipboard để người dùng tự dán
      navigator.clipboard.writeText(text).then(() => {
        setStatus("Đã copy gợi ý vào clipboard (chưa cấu hình ô trả lời tự động).");
      });
      return;
    }

    const box = document.querySelector(sel.replyBox);
    if (!box) {
      navigator.clipboard.writeText(text).then(() => {
        setStatus("Không tìm thấy ô trả lời trên trang — đã copy vào clipboard thay thế.");
      });
      return;
    }

    // Hỗ trợ cả <textarea>/<input> và contenteditable div (Messenger/Pancake dùng contenteditable)
    if (box.tagName === "TEXTAREA" || box.tagName === "INPUT") {
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, "value")?.set;
      nativeSetter?.call(box, text);
      box.dispatchEvent(new Event("input", { bubbles: true }));
    } else if (box.isContentEditable) {
      box.focus();
      document.execCommand("insertText", false, text);
    }

    setStatus("Đã chèn gợi ý vào ô trả lời.");
  }

  // ── Chèn MẪU TIN vào ô chat: chữ (đã thay biến) + tệp đính kèm của các khối ──
  const _tplFileCache_ = new Map();
  function tplCtx_() { return { name: (_currentCare && _currentCare.name) || '', phone: _currentPhone || '', cs: (typeof settings !== 'undefined' && settings && settings.csName) || '' }; }
  function tplOut_(content) { return tplFill_(tplText_(content), tplCtx_()); }
  function _getTplFile_(it) {
    const mm = /[?&]id=([A-Za-z0-9_-]{15,})/.exec(String((it && it.u) || ''));
    if (!mm) return Promise.reject(new Error('Link tệp không hợp lệ.'));
    const id = mm[1];
    if (_tplFileCache_.has(id)) return Promise.resolve(_tplFileCache_.get(id));
    return new Promise((resolve, reject) => {
      safeSendMessage_({ type: 'GET_TEMPLATE_FILE', id }, (resp) => {
        if (!resp?.ok || !resp.data?.base64) { reject(new Error(resp?.error || PK_API_ERR)); return; }
        try {
          const bin = atob(resp.data.base64), u8 = new Uint8Array(bin.length);
          for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
          const mime = resp.data.mimeType || it.m || 'application/octet-stream';
          let name = String(resp.data.name || it.n || ('tep-' + id.slice(0, 6)));
          if (!/\.[A-Za-z0-9]{2,5}$/.test(name)) name += '.' + (({ 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/jpeg': 'jpg', 'audio/aac': 'aac', 'application/pdf': 'pdf' })[mime] || 'bin');
          const f = new File([u8], name, { type: mime });
          if (_tplFileCache_.size >= 20) _tplFileCache_.delete(_tplFileCache_.keys().next().value);
          _tplFileCache_.set(id, f); resolve(f);
        } catch (e) { reject(e); }
      });
    });
  }
  // Đính tệp vào ô chat: ẢNH dán bằng sự kiện paste (cùng cách "combo kèm ảnh" đã chạy thật); audio/PDF/tệp khác thả (drop) vào khung soạn — Pancake có thể không nhận, khi đó báo rõ để CS tự kéo thả.
  async function tplAttach_(items) {
    const box = _slashGetChatBox_();
    if (!box) { setStatus('⚠ Chưa thấy ô chat — mở cuộc chat (bấm vào ô soạn tin) rồi chèn lại để đính ' + items.length + ' tệp.'); return { ok: 0, fail: items.length }; }
    setStatus('Đang lấy ' + items.length + ' tệp đính kèm…');
    const got = await Promise.all(items.map((it) => _getTplFile_(it).then((f) => ({ f, img: !!it.img || /^image\//i.test(f.type) }), (e) => ({ err: String((e && e.message) || e) }))));
    const okL = got.filter((x) => x.f), errs = got.filter((x) => x.err).map((x) => x.err);
    if (!okL.length) { setStatus('⚠ Không lấy được tệp đính kèm — ' + errs[0]); return { ok: 0, fail: errs.length }; }
    const imgs = okL.filter((x) => x.img).map((x) => x.f), others = okL.filter((x) => !x.img).map((x) => x.f);
    let pasted = 0, dropped = 0;
    try { if (imgs.length) { const dt = new DataTransfer(); imgs.forEach((f) => dt.items.add(f)); box.focus(); box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt })); pasted = imgs.length; } } catch (e) {}
    try {
      if (others.length) {
        const dt = new DataTransfer(); others.forEach((f) => dt.items.add(f));
        const tg = box.closest('form') || box.parentElement || box;
        ['dragenter', 'dragover', 'drop'].forEach((tp) => tg.dispatchEvent(new DragEvent(tp, { bubbles: true, cancelable: true, dataTransfer: dt })));
        dropped = others.length;
      }
    } catch (e) {}
    setStatus((pasted ? '✅ Đã dán ' + pasted + ' ảnh vào ô chat' : '') + (pasted && dropped ? ' · ' : '') + (dropped ? 'Đã thả ' + dropped + ' tệp/audio vào khung soạn (nếu Pancake chưa nhận: kéo thả hoặc bấm 📎 của Pancake)' : '') + (errs.length ? ' · lỗi ' + errs.length + ' tệp' : '') + ' — kiểm tra rồi bấm Gửi.');
    return { ok: okL.length, fail: errs.length, pasted, dropped };
  }
  // Chèn mẫu t (cả mẫu, hoặc chỉ khối thứ `only`): chữ + biến + tệp đính kèm của các khối đó
  async function tplInsert_(t, only) {
    if (!t) return;
    const blocks = tplLines_(t.content), idxs = (typeof only === 'number') ? [only] : blocks.map((_, i) => i);
    // Cả mẫu: NGUYÊN VĂN như trước (giữ dòng trống/khoảng trắng của mẫu cũ, chỉ bỏ dòng chỉ-đính-kèm); từng đoạn: chữ của đúng khối đó
    const raw = (typeof only === 'number') ? (blocks[only] || '') : tplText_(t.content);
    const text = tplFill_(/^\u200b+$/.test(String(raw).trim()) ? '' : raw, tplCtx_());
    if (text.trim()) insertReply(text);
    const files = tplBlockFiles_(t, idxs);
    if (files.length) await tplAttach_(files);
    const left = tplLeftVars_(text);
    if (left.length) setStatus('⚠ Còn biến chưa có dữ liệu (' + [...new Set(left)].join(', ') + ') trong tin — sửa lại trước khi gửi.');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MODULE: 🚫 QUÉT TỪ CẤM (Duyên yêu cầu 2026-10-21)
  // Sale gõ xong tin trong ô trả lời → bấm nút → quét nội dung đang soạn; có từ cấm thì cảnh báo
  // 'Từ cấm “X” không được phép sử dụng nhé!'. Quét ở GAS (action scanBanned) bằng ĐÚNG danh sách + bộ phát hiện của giám sát chat
  // → nút báo sạch thì giám sát chat cũng không bắt. Không tự sửa/không tự gửi tin, chỉ báo.
  // ══════════════════════════════════════════════════════════════════════════
  let _lastEditableEl_ = null;   // ô soạn tin cuối cùng được focus (bấm nút trong panel làm ô chat mất focus)
  document.addEventListener('focusin', (e) => {
    const t = e.target;
    if (!t || (panelEl && panelEl.contains(t))) return;
    if (t.isContentEditable || t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && (t.type === 'text' || t.type === 'search'))) _lastEditableEl_ = t;
  }, true);
  // Đọc tin đang soạn. Thứ tự: ô theo selector của Pancake → ô gõ được focus gần nhất → ô đang focus → (cuối cùng) ô gõ nào trên trang đang có chữ.
  // Selector trỏ vào KHUNG BỌC NGOÀI (không phải ô gõ) thì lấy chữ của ô gõ bên trong (textarea không có innerText → trước đây ra rỗng).
  // null = không thấy ô nào; '' = thấy ô nhưng trống.
  function _readDraftText_() {
    const inPanel = (el) => !!(el && panelEl && panelEl.contains(el));
    const EDIT = 'textarea, [contenteditable="true"], [contenteditable=""], input[type="text"], input[type="search"]';
    const txt = (el) => (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') ? (el.value || '') : (el.innerText || el.textContent || '');
    const isEdit = (el) => !!(el && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' || el.isContentEditable || (el.getAttribute && /^(true|)$/.test(el.getAttribute('contenteditable') ?? 'x'))));
    const read = (el, wrapperOk) => {
      if (!el || inPanel(el) || !document.body.contains(el)) return null;
      if (isEdit(el)) return txt(el);
      if (!wrapperOk) return null;
      const inner = Array.from(el.querySelectorAll(EDIT)).filter((x) => !inPanel(x));
      if (!inner.length) return txt(el);
      const vals = inner.map(txt); return vals.find((v) => v.trim()) ?? vals[0];
    };
    let box = null; try { box = _slashGetChatBox_(); } catch (e) { box = null; }
    let seen = false;
    for (const [el, wrapperOk] of [[box, true], [_lastEditableEl_, false], [document.activeElement, false]]) {
      const v = read(el, wrapperOk); if (v === null) continue;
      seen = true; if (v.trim()) return v;
    }
    let best = null;
    document.querySelectorAll(EDIT).forEach((el) => {
      if (inPanel(el)) return;
      let hidden = false; try { hidden = el.type === 'hidden' || getComputedStyle(el).display === 'none'; } catch (e) {}
      if (hidden) return;
      const v = txt(el); if (v.trim() && (best === null || v.length > best.length)) best = v;
    });
    if (best !== null) return best;
    return seen ? '' : null;
  }
  function _banWarnHtml_(hits) {
    const words = hits.map((h) => '“' + escapeHtml(h.word) + '”').join(', ');
    const sug = hits.filter((h) => h.thayThe).map((h) => '“' + escapeHtml(h.word) + '” → ' + escapeHtml(h.thayThe));
    return '⚠️ Từ cấm ' + words + ' không được phép sử dụng nhé!' + (sug.length ? '<div class="pk-ban-sug">Gợi ý thay: ' + sug.join('; ') + '</div>' : '');
  }
  function scanBannedDraft_() {
    const out = panelEl?.querySelector('#pk-ban-result'), btn = panelEl?.querySelector('#pk-ban-btn');
    if (!out || !btn) return;
    const show = (cls, html) => { out.className = cls; out.innerHTML = html; out.style.display = ''; };
    if (typeof _extInvalidated !== 'undefined' && _extInvalidated) { show('pk-ban-info', 'Extension vừa được cập nhật/nạp lại — bấm <b>F5</b> tải lại trang Pancake rồi quét lại.'); return; }
    const text = _readDraftText_();
    if (text === null) { show('pk-ban-info', 'Không tìm thấy ô soạn tin — bấm vào ô trả lời, gõ tin rồi bấm lại.'); return; }
    if (!text.trim()) { show('pk-ban-info', 'Ô trả lời đang trống — gõ tin rồi bấm quét.'); return; }
    btn.disabled = true; const old = btn.textContent; btn.textContent = 'Đang quét…';
    let finished = false;
    // Đồng hồ chờ: nếu phản hồi không bao giờ về (extension vừa nạp lại / service worker không trả lời) thì nút KHÔNG được kẹt ở "Đang quét…".
    const timer = setTimeout(() => {
      if (finished) return; finished = true; btn.disabled = false; btn.textContent = old;
      show('pk-ban-info', 'Không nhận được phản hồi sau 20 giây. Bấm <b>F5</b> tải lại trang Pancake rồi quét lại (hay gặp sau khi extension vừa cập nhật).');
    }, 20000);
    safeSendMessage_({ type: 'SCAN_BANNED', payload: { text } }, (resp) => {
      if (finished) return; finished = true; clearTimeout(timer);
      btn.disabled = false; btn.textContent = old;
      if (!resp?.ok) {
        const raw = resp?.errorRaw && resp.errorRaw !== resp.error ? ' <small>(' + escapeHtml(resp.errorRaw) + ')</small>' : '';   // PK_API_ERR che nguyên nhân thật — kèm chi tiết để biết GAS lỗi gì
        show('pk-ban-info', 'Không quét được từ cấm: ' + escapeHtml(resp?.error || PK_API_ERR) + raw); return;
      }
      const hits = resp.data?.hits || [];
      if (hits.length) show('pk-ban-warn', _banWarnHtml_(hits));
      else show('pk-ban-ok', '✅ Không có từ cấm trong tin đang soạn (' + text.trim().length + ' ký tự đã quét).');
    });
  }

  function setStatus(text) {
    const el = panelEl?.querySelector("#pk-ai-status");
    if (el) el.innerText = text;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // MODULE: PHÍM TẮT GÕ NHANH (slash-command "/" trong ô chat)
  // ══════════════════════════════════════════════════════════════════════════
  // CS gõ "/" vào ô chat → popup nổi hiện danh sách mẫu tin nhắn (từ _cannedResponses +
  // _msgTemplates). Tiếp tục gõ để lọc nhanh. Chọn mẫu → text được chèn vào ô chat;
  // nếu mẫu có ảnh đính kèm thì tự copy ảnh vào clipboard đồng thời.
  //
  // Cú pháp phím tắt:
  //   (12/2026: ĐÃ BỎ phím "/" — trùng mẫu trả lời nhanh gốc của Pancake; phím gọi do từng máy tự đặt, mặc định "\")
  //   \          → mở popup, hiện TẤT CẢ mẫu (tối đa 30)
  //   \giá       → lọc mẫu chứa "giá"
  //   \tui tien  → (05/12/2026, Duyên) dấu "\" thay cho "/" (tránh trùng "/" của Pancake): gõ VIẾT TẮT của mẫu (không dấu, có
  //               khoảng trắng cũng được) hoặc tên mẫu/sản phẩm → mẫu viết tắt khớp ĐÚNG lên đầu. Enter/Tab chèn mẫu đang chọn.
  //   Escape     → đóng popup
  //   ↑ ↓ Enter  → điều hướng + chọn trong popup
  // ══════════════════════════════════════════════════════════════════════════

  let _slashPopupEl = null;      // DOM node của popup
  let _slashActiveIdx = -1;      // index mục đang highlight
  let _slashItems = [];          // mảng { label, text, image? } đang hiển thị

  // Lấy ô chat đang active (textarea hoặc contenteditable Pancake)
  function _slashGetChatBox_() {
    const sel = settings?.selectors?.[PLATFORM];
    if (sel?.replyBox) {
      const box = document.querySelector(sel.replyBox);
      if (box) return box;
    }
    // Fallback: tìm contenteditable đang focused
    const focused = document.activeElement;
    if (focused && (focused.isContentEditable || focused.tagName === 'TEXTAREA' || focused.tagName === 'INPUT')) {
      return focused;
    }
    return null;
  }

  // Tập hợp TẤT CẢ mẫu: _cannedResponses (local) + _msgTemplates (từ CRM, status=approved)
  function _slashAllTemplates_() {
    const all = [];
    // 1. Mẫu có sẵn local (_cannedResponses)
    (_cannedResponses || []).forEach((c) => {
      if (c && c.text) all.push({ label: c.label || c.id, text: c.text, image: null, src: 'local' });
    });
    // 2. Mẫu từ CRM (đã duyệt)
    (_msgTemplates || []).forEach((t) => {
      if (t && t.content && t.status === 'approved') {
        all.push({ label: t.title || t.id, text: tplOut_(t.content), image: t.image || null, src: 'crm', abbr: String(t.abbr || '').trim(), product: String(t.product || ''), nhom: String(t.nhom || '') });
      }
    });
    return all;
  }

  // Lọc mẫu theo query (không dấu, không phân biệt hoa/thường, bỏ khoảng trắng khi so viết tắt).
  // Thứ tự: viết tắt đúng hệt → viết tắt bắt đầu bằng → tên mẫu/sản phẩm/nhóm chứa → nội dung chứa.
  function _slashFilter_(q) {
    const norm = (s) => _stripVN_((s || '').toLowerCase()).replace(/\s+/g, ' ').trim();
    const nq = norm(q), nqs = nq.replace(/ /g, '');
    const all = _slashAllTemplates_();
    if (!nq) return all.slice(0, 30);
    const out = [];
    all.forEach((item, i) => {
      const ab = norm(item.abbr).replace(/ /g, '');
      let r = -1;
      if (ab && ab === nqs) r = 0;
      else if (ab && ab.startsWith(nqs)) r = 1;
      else if (norm(item.label).includes(nq) || norm(item.product).includes(nq) || norm(item.nhom).includes(nq)) r = 2;
      else if (norm(item.text).includes(nq)) r = 3;
      if (r >= 0) out.push({ r, i, item });
    });
    return out.sort((x, y) => x.r - y.r || x.i - y.i).slice(0, 30).map((x) => x.item);
  }

  // PHÍM GỌI (2026-12-08, Duyên): mỗi máy tự đặt ở Cài đặt (storage.local `vtKey`, mặc định \), cùng khoá với pancake-viettat.js.
  // ĐÃ BỎ phím "/" (trùng mẫu trả lời nhanh gốc của Pancake). Hợp lệ = 1-2 ký tự không phải chữ/số/khoảng trắng và không phải "/".
  let _slashKey_ = '\\';
  function _slashCleanKey_(k) { k = String(k == null ? '' : k).trim(); return /^[^\p{L}\p{N}\s/]{1,2}$/u.test(k) ? k : '\\'; }
  try {
    chrome.storage.local.get({ vtKey: '\\' }, (v) => { _slashKey_ = _slashCleanKey_(v && v.vtKey); });
    chrome.storage.onChanged.addListener((ch, area) => { if (area === 'local' && ch.vtKey) _slashKey_ = _slashCleanKey_(ch.vtKey.newValue); });
  } catch (e) { /* ngoài extension (test) → giữ mặc định */ }

  // Tìm lệnh đang gõ ngay trước con trỏ: "<phím>nhiều từ" (cho phép khoảng trắng, tối đa 40 ký tự, không vượt qua xuống dòng).
  function _slashFind_(text, pos) {
    const k = _slashKey_ || '\\';
    for (let i = pos - k.length; i >= 0 && pos - i <= 41; i--) {
      if (text[i] === '\n') return null;
      if (text.startsWith(k, i)) return { start: i, query: text.slice(i + k.length, pos) };
    }
    return null;
  }

  // Tạo popup DOM (lần đầu) hoặc trả về cái đã có
  function _slashEnsurePopup_() {
    if (_slashPopupEl && document.body.contains(_slashPopupEl)) return _slashPopupEl;
    const el = document.createElement('div');
    el.id = 'pk-slash-popup';
    el.style.cssText = [
      'position:fixed','z-index:2147483647','background:#fff','border:1px solid #e5e7eb',
      'border-radius:10px','box-shadow:0 8px 32px rgba(0,0,0,.18)','padding:4px 0',
      'min-width:280px','max-width:480px','max-height:320px','overflow-y:auto',
      'font-size:13px','font-family:inherit','display:none'
    ].join(';');
    document.body.appendChild(el);
    _slashPopupEl = el;
    return el;
  }

  // Hiển thị popup với danh sách items, định vị cạnh ô chat
  function _slashShow_(chatBox, items) {
    _slashItems = items;
    _slashActiveIdx = items.length ? 0 : -1;
    const popup = _slashEnsurePopup_();
    popup.innerHTML = items.length
      ? items.map((item, i) =>
          `<div class="pk-slash-item${i === 0 ? ' pk-slash-active' : ''}" data-idx="${i}" style="` +
          `padding:7px 12px;cursor:pointer;border-radius:6px;margin:1px 4px;` +
          `${i === 0 ? 'background:#f0f9ff;' : ''}` +
          `display:flex;flex-direction:column;gap:1px">` +
          `<span style="font-weight:600;color:#1d4ed8">${escapeHtml(item.label)}${item.abbr ? ' <span style="font-weight:400;color:#059669;font-size:11px">\\' + escapeHtml(item.abbr) + '</span>' : ''}</span>` +
          `<span style="color:#6b7280;font-size:11px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:440px">${escapeHtml(item.text.slice(0, 100))}${item.text.length > 100 ? '…' : ''}</span>` +
          `${item.image ? '<span style="font-size:10px;color:#059669">📷 Kèm ảnh</span>' : ''}` +
          `</div>`
        ).join('')
      : '<div style="padding:10px 14px;color:#9ca3af;font-style:italic">Không tìm thấy mẫu nào</div>';

    // Định vị phía trên ô chat
    const rect = chatBox.getBoundingClientRect();
    const popupH = Math.min(320, items.length * 54 + 8);
    let top = rect.top - popupH - 6;
    if (top < 8) top = rect.bottom + 6;
    popup.style.left = Math.max(8, rect.left) + 'px';
    popup.style.top = top + 'px';
    popup.style.display = 'block';

    // Click để chọn
    popup.querySelectorAll('.pk-slash-item').forEach((row) => {
      row.addEventListener('mousedown', (e) => {
        e.preventDefault(); // tránh blur ô chat
        const idx = parseInt(row.dataset.idx, 10);
        _slashApply_(chatBox, idx);
      });
      row.addEventListener('mouseenter', () => {
        _slashSetActive_(parseInt(row.dataset.idx, 10));
      });
    });
  }

  function _slashHide_() {
    if (_slashPopupEl) _slashPopupEl.style.display = 'none';
    _slashItems = [];
    _slashActiveIdx = -1;
  }

  function _slashSetActive_(idx) {
    _slashActiveIdx = idx;
    if (!_slashPopupEl) return;
    _slashPopupEl.querySelectorAll('.pk-slash-item').forEach((row, i) => {
      const active = i === idx;
      row.style.background = active ? '#f0f9ff' : '';
      row.classList.toggle('pk-slash-active', active);
      if (active) row.scrollIntoView({ block: 'nearest' });
    });
  }

  // Áp dụng mẫu: chèn text vào ô chat + copy ảnh nếu có
  function _slashApply_(chatBox, idx) {
    const item = _slashItems[idx];
    if (!item) return;
    _slashHide_();

    // Xoá phần "/..." CS đã gõ trước khi chèn mẫu
    _slashClearSlashText_(chatBox);

    // Chèn text
    if (chatBox.tagName === 'TEXTAREA' || chatBox.tagName === 'INPUT') {
      const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
      nativeSetter?.call(chatBox, item.text);
      chatBox.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (chatBox.isContentEditable) {
      chatBox.focus();
      document.execCommand('insertText', false, item.text);
    }

    // Copy ảnh kèm vào clipboard nếu có
    if (item.image) {
      copyProductImage_(item.image, null);
      setStatus(`Đã chèn mẫu "${item.label}" + copy ảnh vào clipboard — Ctrl+V để dán ảnh vào chat.`);
    } else {
      setStatus(`Đã chèn mẫu "${item.label}".`);
    }
  }

  // Xoá đoạn "/query" hoặc "\query" CS đã gõ trong ô chat
  function _slashClearSlashText_(chatBox) {
    try {
      if (chatBox.isContentEditable) {
        const sel = window.getSelection();
        if (!sel || !sel.rangeCount) return;
        const range = sel.getRangeAt(0);
        const node = range.startContainer;
        if (node.nodeType === Node.TEXT_NODE) {
          const text = node.textContent, pos = range.startOffset, f = _slashFind_(text, pos);
          if (f) {
            node.textContent = text.slice(0, f.start) + text.slice(pos);
            const newRange = document.createRange();
            newRange.setStart(node, f.start);
            newRange.collapse(true);
            sel.removeAllRanges();
            sel.addRange(newRange);
            chatBox.dispatchEvent(new Event('input', { bubbles: true }));
          }
        }
      } else if (chatBox.tagName === 'TEXTAREA') {
        const v = chatBox.value, cur = chatBox.selectionStart, f = _slashFind_(v, cur);
        if (f) {
          const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLTextAreaElement.prototype, 'value')?.set;
          nativeSetter?.call(chatBox, v.slice(0, f.start) + v.slice(cur));
          chatBox.setSelectionRange(f.start, f.start);
          chatBox.dispatchEvent(new Event('input', { bubbles: true }));
        }
      }
    } catch (_) { /* bỏ qua nếu lỗi DOM */ }
  }

  // Lấy phần query sau phím gọi (vtKey) tại vị trí cursor hiện tại (null = không đang gõ lệnh)
  function _slashGetQuery_(chatBox) {
    try {
      if (chatBox.isContentEditable) {
        const sel = window.getSelection();
        if (!sel || !sel.rangeCount) return null;
        const range = sel.getRangeAt(0);
        const node = range.startContainer;
        if (node.nodeType !== Node.TEXT_NODE) return null;
        const f = _slashFind_(node.textContent, range.startOffset);
        return f ? f.query : null;
      } else if (chatBox.tagName === 'TEXTAREA') {
        const f = _slashFind_(chatBox.value, chatBox.selectionStart);
        return f ? f.query : null;
      }
    } catch (_) {}
    return null;
  }

  // Lắng nghe input trên TẤT CẢ ô chat trong trang (dùng event delegation)
  function _slashInitListener_() {
    document.addEventListener('input', (e) => {
      const box = e.target;
      if (!box) return;
      // Chỉ xử lý ô chat (contenteditable hoặc textarea trong vùng chat Pancake)
      if (!box.isContentEditable && box.tagName !== 'TEXTAREA' && box.tagName !== 'INPUT') return;
      if (box.closest('#pk-panel, #pk-slash-popup, .pk-panel-container')) return; // bỏ qua ô input trong panel

      const q = _slashGetQuery_(box);
      if (q === null) { _slashHide_(); return; }

      // Nạp mẫu từ CRM nếu chưa có (không block UI — dùng callback)
      const showNow = () => {
        const items = _slashFilter_(q);
        if (items.length === 0 && q.length === 0) return; // tránh hiện popup rỗng khi gõ "/" lúc chưa có mẫu
        _slashShow_(box, items);
      };
      if (!_msgTemplates.length) {
        safeSendMessage_({ type: 'GET_MESSAGE_TEMPLATES' }, (resp) => {
          if (resp?.ok) { _msgTemplates = resp.data.templates || []; _msgTplTs = Date.now(); }
          showNow();
        });
      } else {
        showNow();
      }
    }, true);

    document.addEventListener('keydown', (e) => {
      if (!_slashPopupEl || _slashPopupEl.style.display === 'none') return;
      if (e.key === 'Escape') { e.preventDefault(); _slashHide_(); return; }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        _slashSetActive_(Math.min(_slashActiveIdx + 1, _slashItems.length - 1));
        return;
      }
      if (e.key === 'ArrowUp') {
        e.preventDefault();
        _slashSetActive_(Math.max(_slashActiveIdx - 1, 0));
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        if (_slashActiveIdx >= 0) {
          e.preventDefault();
          e.stopPropagation();
          const box = _slashGetChatBox_();
          if (box) _slashApply_(box, _slashActiveIdx);
        }
      }
    }, true);

    // Đóng popup khi click ra ngoài
    document.addEventListener('click', (e) => {
      if (_slashPopupEl && !_slashPopupEl.contains(e.target)) _slashHide_();
    }, true);
  }

  // Khởi động module sau khi settings và panel đã sẵn sàng
  (function _slashBoot_() {
    // Đợi settings load xong rồi mới init (settings load async ở initPanel_)
    const tryInit = () => {
      if (settings) { _slashInitListener_(); return; }
      setTimeout(tryInit, 500);
    };
    tryInit();
  })();
  // ── kết thúc MODULE PHÍM TẮT GÕ NHANH ──

})();
