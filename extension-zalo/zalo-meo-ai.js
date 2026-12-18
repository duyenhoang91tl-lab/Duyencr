// zalo-meo-ai.js — 🐱 MÈO AI (khung "Trợ lý AI") cho ZALO AI — Duyên 2026-12-12: "cho Zalo AI cũng có Mèo AI" (quy tắc song song: Pancake có thì Zalo có).
// Giao diện + 5 chế độ (👤 Khách đang mở · ⏰ Nhắc hẹn hôm nay · 💰 Giá · 📦 Tồn kho · 🔮 Tính mệnh) nằm ở khối SHARED, GIỐNG HỆT extension-pancake/pancake-meo-ai.js
// (nguồn: file Pancake; sửa khối SHARED ở đó rồi CHÉP NGUYÊN sang đây — tools/test-meo-sync.js đỏ nếu lệch). File này chỉ khác khối ENV.
// KHÁC PANCAKE: Zalo AI KHÔNG có service worker → ENV.send gọi GAS TRỰC TIẾP bằng fetch (cùng action như pancake-background.js: priceQa POST, tonKhoAsk, lookup, reminders).
// window.fetch đã bị zalo-content.js vá (thêm src=zalo, ek=…) và file này cùng thế giới content-script nên được vá tự động — KHÔNG tự thêm tham số.
// GAS_URL / CS nằm kín trong zalo-content.js nên đọc từ chrome.storage.local (ome_gas_url, ome_current_cs — zalo-content.js đã tự lưu). Chỉ TRA CỨU + nút Copy, không tự gửi tin.
(function () {
  'use strict';
  if (window.top !== window) return;
  if (window.__pkMeoLoaded) return; window.__pkMeoLoaded = true;
  // ── ENV: phần KHÁC NHAU giữa Pancake AI và Zalo AI ──
  //<<< ENV
  const store_ = (keys) => new Promise((res) => { try { chrome.storage.local.get(keys, (r) => res(r || {})); } catch (e) { res({}); } });
  const gasUrl_ = async () => String((await store_(['ome_gas_url'])).ome_gas_url || '');
  // Token như _zaiAiTokenField_ của zalo-content.js: phiên CRM bất kỳ (ome_user_auth) → không có thì token admin (ome_admin_auth) → không có thì {} (backend dùng key chung). Hết hạn → bỏ qua.
  async function tokenField_() {
    const r = await store_(['ome_user_auth', 'ome_admin_auth']);
    for (const a of [r.ome_user_auth, r.ome_admin_auth]) if (a && a.token && !(a.expiresAt && Date.now() > a.expiresAt)) return { token: a.token };
    return {};
  }
  const dt_ = (s) => { const t = String(s || ''); let m = t.match(/(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{4})/); if (m) return new Date(+m[3], +m[2] - 1, +m[1]).getTime(); m = t.match(/(\d{4})-(\d{1,2})-(\d{1,2})/); return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0; };
  async function gasGet_(params) {
    const u = await gasUrl_(); if (!u) throw new Error('Chưa cài đặt URL GAS. Nhấn ⚙.');
    let d;
    try { d = await (await fetch(u + (u.includes('?') ? '&' : '?') + params, { redirect: 'follow' })).json(); } catch (e) { throw new Error('Không gọi được GAS: ' + e.message); }
    return d;
  }
  async function zaloSend_(msg) {
    const p = (msg && msg.payload) || {};
    try {
      if (msg.type === 'ASK_PRICE') {
        const u = await gasUrl_(); if (!u) throw new Error('Chưa cài đặt URL GAS. Nhấn ⚙.');
        const q = String(p.q || '').trim().slice(0, 200); if (!q) throw new Error('Thiếu câu hỏi.');
        let d; try { d = await (await fetch(u, { method: 'POST', body: JSON.stringify(Object.assign({ action: 'priceQa', q: q }, await tokenField_())), headers: { 'Content-Type': 'text/plain' } })).json(); } catch (e) { throw new Error('Không gọi được GAS: ' + e.message); }
        if (!d || d.ok === false || d.error) { const err = String((d && (d.error || d.message)) || 'Lỗi GAS không rõ'); throw new Error(/unknown action|priceQa/i.test(err) ? err + " (GAS chưa lên bản có 'Hỏi AI về giá' — chờ deploy xong rồi thử lại)" : err); }
        return { ok: true, data: { found: !!d.found, text: d.text || '', provider: d.provider || '', aiError: d.aiError || '', suggestions: Array.isArray(d.suggestions) ? d.suggestions : [] } };
      }
      if (msg.type === 'SP_INFO' || msg.type === 'SP_INFO_IMAGE') {   // thông tin sản phẩm từ sheet (GAS spInfo / spInfoImage, không cần đăng nhập)
        const pl = msg.payload || {};
        const d = msg.type === 'SP_INFO_IMAGE' ? await gasGet_('action=spInfoImage&row=' + encodeURIComponent(pl.row || '') + '&k=' + encodeURIComponent(pl.k || 0) + '&w=' + encodeURIComponent(pl.w || 400)) : await gasGet_('action=spInfo');
        if (msg.type === 'SP_INFO_IMAGE') return { ok: true, data: d || { ok: false } };
        if (!d || d.ok === false || d.error || !Array.isArray(d.items)) throw new Error(String((d && (d.error || d.message)) || 'Chưa tải được thông tin sản phẩm.'));
        return { ok: true, data: { items: d.items } };
      }
      if (msg.type === 'PRICE_CATALOG') {   // bảng giá phẳng như ô chọn sản phẩm khi Tạo đơn CRM (GAS priceCatalogFlat, GAS tự cache 10 phút)
        const d = await gasGet_('action=priceCatalogFlat');
        if (!d || d.ok === false || d.error || !Array.isArray(d.items)) throw new Error(String((d && (d.error || d.message)) || 'Chưa tải được bảng giá.'));
        return { ok: true, data: { items: d.items } };
      }
      if (msg.type === 'ASK_STOCK') {
        const q = String(p.q || '').trim().slice(0, 200); if (!q) throw new Error('Thiếu câu hỏi.');
        const d = await gasGet_('action=tonKhoAsk&force=1&q=' + encodeURIComponent(q));
        if (!d || d.ok === false || d.error) throw new Error(String((d && (d.error || d.message)) || 'Lỗi GAS không rõ'));
        return { ok: true, data: { text: String(d.text || 'Chưa rõ mặt hàng.') } };
      }
      if (msg.type === 'LOOKUP_CUSTOMER') {
        if (!p.phone) throw new Error('Không có số điện thoại để tra cứu.');
        const d = await gasGet_('action=lookup&phone=' + encodeURIComponent(p.phone) + '&_ts=' + Date.now());
        if (d && d.error) throw new Error(d.error);
        const orders = ((d && d.orders) || []).slice().sort((x, y) => dt_(y.date) - dt_(x.date));
        return { ok: true, data: { care: (d && d.care) || null, orders: orders, cskh: (d && d.cskh) || [], don: (d && d.don) || [] } };
      }
      if (msg.type === 'GET_REMINDERS') {
        const cs = String(p.cs || '');
        const d = await gasGet_('action=reminders' + (cs ? '&cs=' + encodeURIComponent(cs) : ''));
        if (d && d.error) throw new Error(d.error);
        return { ok: true, data: { reminders: (d && d.reminders) || [] } };
      }
      return { ok: false, error: 'Không hỗ trợ: ' + msg.type };
    } catch (e) { return { ok: false, error: String((e && e.message) || e) }; }
  }
  const ENV = {
    page: 'Zalo', posKey: 'zaiMeoPos',
    send: zaloSend_,
    phone: () => { const el = document.getElementById('zai-phone-input'); return el ? el.value : ''; },   // ô SĐT của panel Zalo AI
    cs: async () => String((await store_(['ome_current_cs'])).ome_current_cs || ''),                       // CS đang chọn (zalo-content.js lưu ở đây)
    menhKnowledge: () => gasGet_('action=getKnowledge')
  };
  //>>> ENV
  //<<< SHARED (GIỐNG HỆT extension-zalo/zalo-meo-ai.js — sửa ở đây thì chép nguyên sang đó; tools/test-meo-sync.js đỏ nếu lệch)
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fold = (s) => String(s || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const safe = (f, d) => { try { return f(); } catch (_) { return d; } };
  // Gọi dữ liệu qua ENV.send (Pancake: message cho background; Zalo: fetch GAS trực tiếp) — KHÔNG BAO GIỜ ném lỗi, hỏng → null.
  const send = (msg) => Promise.resolve().then(() => ENV.send(msg)).catch(() => null);

  // ── Bảng màu theo mệnh CỦA TEAM (COPY từ js/04 menhMau_/menhSwatch_ — tools/test-pk-meo-ai.js kiểm 2 bản giống nhau) ──
  const MAU = {
    'Kim':  { sinh: ['Vàng', 'Nâu'],        hop: ['Trắng'],        khac: ['Đỏ', 'Hồng', 'Tím'] },
    'Mộc':  { sinh: ['Đen', 'Xanh dương'],  hop: ['Xanh lá cây'],  khac: ['Trắng'] },
    'Thủy': { sinh: ['Trắng'],              hop: ['Đen', 'Xanh dương'], khac: ['Vàng', 'Nâu'] },
    'Hỏa':  { sinh: ['Xanh lá cây'],        hop: ['Đỏ', 'Hồng', 'Tím'], khac: ['Đen', 'Xanh dương'] },
    'Thổ':  { sinh: ['Đỏ', 'Hồng', 'Tím'],  hop: ['Vàng', 'Nâu'],  khac: ['Xanh lá cây'] }
  };
  const SW = { 'Vàng': '#f2c200', 'Nâu': '#8b5a2b', 'Trắng': '#ffffff', 'Đen': '#222222', 'Xanh dương': '#2563eb', 'Xanh lá cây': '#16a34a', 'Đỏ': '#dc2626', 'Hồng': '#ec4899', 'Tím': '#7c3aed' };

  // ── Icon (COPY từ pancake-content.js pkCatSvg_, đổi class thành pk-meo-cat để không đụng CSS/test của panel) ──
  function catSvg(px, blink) {
    const FUR = '#ffffff', OUT = '#cdbfae', EAR = '#ffd6cf', CX = 32, CY = 35;
    const puffs = [[CX, CY, 20.5]];
    for (let i = 0; i < 16; i++) { const ang = i * Math.PI * 2 / 16; puffs.push([+(CX + 18.2 * Math.cos(ang)).toFixed(2), +(CY + 16.4 * Math.sin(ang)).toFixed(2), 5.6]); }
    const circles = (fill, grow) => puffs.map((c) => '<circle cx="' + c[0] + '" cy="' + c[1] + '" r="' + (c[2] + grow) + '" fill="' + fill + '"/>').join('');
    const eye = (cx, tilt) => '<ellipse cx="' + cx + '" cy="32.5" rx="3.1" ry="3.6" fill="#2b2420" transform="rotate(' + tilt + ' ' + cx + ' 32.5)">'
      + (blink ? '<animate attributeName="ry" values="3.6;3.6;0.5;3.6;3.6" keyTimes="0;0.9;0.93;0.96;1" dur="4.5s" repeatCount="indefinite"/>' : '') + '</ellipse><circle cx="' + (cx + 1.1) + '" cy="31.2" r="1.2" fill="#fff"/>';
    const ear = (pts, inner) => '<polygon points="' + pts + '" fill="' + OUT + '" stroke="' + OUT + '" stroke-width="6.4" stroke-linejoin="round"/><polygon points="' + pts + '" fill="' + FUR + '" stroke="' + FUR + '" stroke-width="4.4" stroke-linejoin="round"/><polygon points="' + inner + '" fill="' + EAR + '"/>';
    return '<svg class="pk-meo-cat" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="' + px + '" height="' + px + '" aria-hidden="true" focusable="false" style="display:block;margin:auto;pointer-events:none">'
      + ear('12,27 16,13.5 27,18', '16,22 17,17 21.6,19') + ear('52,27 48,13.5 37,18', '48,22 47,17 42.4,19') + circles(OUT, 1.2) + circles(FUR, 0)
      + '<ellipse cx="14.5" cy="40" rx="4" ry="2.6" fill="#ff8fa6" opacity=".3"/><ellipse cx="49.5" cy="40" rx="4" ry="2.6" fill="#ff8fa6" opacity=".3"/>'
      + '<ellipse cx="32" cy="42" rx="9.5" ry="7" fill="#f6efe6"/>' + eye(23, -8) + eye(41, 8)
      + '<path d="M29.2 38.6 Q32 37.2 34.8 38.6 Q34 41.6 32 41.8 Q30 41.6 29.2 38.6Z" fill="#2b2420"/>'
      + '<path d="M32 41.8 L32 43.4 M32 43.4 Q29.6 46.6 26.2 43 M32 43.4 Q34.4 46.6 37.8 43" fill="none" stroke="#5a4a42" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>'
      + '<path d="M29.8 45.4 Q32 52 34.2 45.4 Q32 46.6 29.8 45.4Z" fill="#ff8fa6" stroke="#e5637f" stroke-width=".8" stroke-linejoin="round"/>'
      + '<rect x="19" y="53.2" width="26" height="4.6" rx="2.3" fill="#7fd6c2" stroke="#4fae9a" stroke-width="1"/><circle cx="32" cy="59.8" r="3" fill="#ffd54f" stroke="#e0a800" stroke-width="1"/></svg>';
  }
  const catIcon = (px) => catSvg(px, !safe(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches, false));

  // ═══════════ CHẾ ĐỘ 🔮 TÍNH MỆNH ═══════════
  const MENH_KW = ['menh', 'sinh', 'ngay', 'thang', 'tuoi', 'nam', 'mau', 'hop', 'khac', 'ngu', 'hanh', 'kim', 'moc', 'thuy', 'hoa', 'tho', 'gi', 'la', 'cua', 'khach', 'tuong', 'xung', 'nen', 'dung', 'tranh', 'o', 'a', 'ak', 'nhe', 'ha', 'voi'];
  // Câu CHỈ gồm năm/ngày sinh + từ khoá mệnh mới coi là hỏi mệnh (để "giá nhẫn bạc 2020" vẫn đi hỏi giá). Dùng ở chế độ khác ngoài 🔮.
  function looksLikeMenh_(q) {
    const P = window.PkMenh; if (!P || !P.parse(q)) return false;
    const rest = fold(q).replace(/\d{1,2}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{4}|\d{4}\s*[\/.\-]\s*\d{1,2}\s*[\/.\-]\s*\d{1,2}|\d{1,2}\s*thang\s*\d{1,2}\s*nam\s*\d{4}|\d{4}/g, ' ').replace(/[\s.,!?:;\-–]+/g, ' ').trim();
    if (!rest) return true;
    return /^[a-z ]+$/.test(rest) && rest.split(' ').every((w) => MENH_KW.indexOf(w) >= 0);
  }
  const chips = (arr) => arr.map((c) => '<span class="pk-meo-sw"><i style="background:' + (SW[c] || '#999') + '"></i>' + esc(c) + '</span>').join('');
  // Câu gửi khách = PkMenh.reply (js/79 đã dùng đúng bảng màu team; tools/test-pk-meo-ai.js ép 5 hành khớp MAU)
  const menhReply_ = (r) => window.PkMenh.reply(r);
  async function runMenh_(q) {
    const P = window.PkMenh; if (!P) return { text: '⚠ Chưa nạp bảng tính mệnh — tải lại trang ' + ENV.page + ' (Ctrl+F5) sau khi reload extension.' };
    const p = P.parse(q);
    if (!p) return { text: 'Chưa nhận ra năm sinh. Gõ năm sinh (vd 1990) hoặc ngày sinh đầy đủ (vd 15/03/1990).' };
    const r = P.tinh(p.year, p.hasDate ? p.month : 0, p.hasDate ? p.day : 0);
    if (!r || !r.ok) return { text: '⚠ ' + ((r && r.error) || 'Không tính được mệnh.') };
    const t = MAU[r.hanh];
    const sub = r.hasDate ? 'sinh ' + r.src + ' · năm ' + r.canChi + (r.lunarDate ? ' · âm lịch ' + r.lunarDate : '') + (r.beforeTet ? ' · trước Tết nên tính năm âm ' + r.lunarYear : '') : 'sinh năm ' + r.year + ' · ' + r.canChi;
    const foot = r.hasDate ? 'Đã tính theo ngày sinh (đổi sang âm lịch).' : 'Chỉ có năm sinh: nếu sinh tháng 1–2 dương lịch cần ngày sinh để biết trước/sau Tết.';
    const daFull = safe(() => (P.daReply ? P.daReply(r) : ''), ''), daSen = String(daFull).split('\n\n💎')[0];   // 💎 gợi ý đá ngọc theo mệnh (Duyên 2026-12-17): hiện trong thẻ + nút Copy RIÊNG
    const html = '<div class="pk-meo-menh"><div class="pk-meo-mh">Mệnh ' + esc(r.hanh) + ' – <span class="pk-meo-na">' + esc(r.napAm) + '</span> <small>(' + esc(r.napAmY) + ')</small></div>'
      + '<div class="pk-meo-ms">' + esc(sub) + '</div>'
      + '<div><b>Tương sinh:</b> ' + chips(t.sinh) + '</div><div><b>Tương hợp:</b> ' + chips(t.hop) + '</div><div><b>Tương khắc (nên tránh):</b> ' + chips(t.khac) + '</div>'
      + (daSen ? '<div class="pk-meo-mf"><b>💎 Gợi ý đá ngọc</b> (nút Copy riêng bên dưới): ' + esc(daSen) + '</div>' : '') + '<div class="pk-meo-mf">Ưu tiên tương sinh trước, sau đó tương hợp; tránh màu tương khắc. Ngọc &amp; Trầm hương không kén mệnh. ' + esc(foot) + '</div></div>';
    return { html: html, copy2: daFull, copy: menhReply_(r), provider: 'Bảng mệnh (âm lịch + nạp âm, tra trực tiếp, không dùng AI)' };
  }

  // 💎 Hỏi Ý NGHĨA đá/ngọc ("ý nghĩa thạch anh tóc vàng", "ngọc bích có tác dụng gì") — tra bảng team chốt (js/79), KHÔNG dùng AI. Tourmaline có thêm lưu ý tỳ hưu/hồ ly CHỈ hiện cho sale (không nằm trong nội dung copy gửi khách).
  function runDaNgoc_(list) {
    const P = window.PkMenh, txt = P.daYNghia(list), luu = safe(() => P.daLuuY(list), '');
    return { text: txt + (luu ? '\n⚠ ' + luu : ''), copy: txt, provider: 'Bảng đá ngọc của team (tra trực tiếp, không dùng AI)' };
  }

  // 💎 CHẾ ĐỘ ĐÁ / MỆNH (Duyên 2026-12-17: "cho một mục ý nghĩa đá/mệnh riêng"): 1 ô hỏi được CẢ HAI —
  //   · gõ năm/ngày sinh → mệnh + câu gợi ý đá ngọc, và BÊN DƯỚI là ý nghĩa của TỪNG đá/ngọc vừa gợi ý (PkMenh.daReply đã gồm khối "💎 Ý nghĩa");
  //   · gõ tên đá/ngọc ("thạch anh tóc vàng", "ý nghĩa ruby") → ý nghĩa đá đó (không cần từ "ý nghĩa").
  // Tra bảng team chốt (js/79), KHÔNG dùng AI, không gọi mạng. Nút Copy = đúng nội dung hiển thị (gửi khách).
  async function runDa_(q) {
    const P = window.PkMenh; if (!P || !P.daReply || !P.daTim) return { text: '⚠ Chưa nạp bảng đá ngọc — tải lại trang ' + ENV.page + ' (Ctrl+F5) sau khi reload extension.' };
    const list = safe(() => P.daTim(q), []);
    if (list.length) return runDaNgoc_(list);
    const p = P.parse(q);
    if (p) {
      const r = P.tinh(p.year, p.hasDate ? p.month : 0, p.hasDate ? p.day : 0);
      if (!r || !r.ok) return { text: '⚠ ' + ((r && r.error) || 'Không tính được mệnh.') };
      const da = safe(() => P.daReply(r), '');
      if (!da) return { text: '⚠ Không có gợi ý đá cho mệnh ' + r.hanh + '.' };
      const sub = r.hasDate ? 'sinh ' + r.src + ' · năm ' + r.canChi + (r.beforeTet ? ' · trước Tết nên tính năm âm ' + r.lunarYear : '') : 'sinh năm ' + r.year + ' · ' + r.canChi + ' (cần ngày sinh nếu sinh tháng 1–2 dương lịch)';
      const html = '<div class="pk-meo-menh"><div class="pk-meo-mh">Mệnh ' + esc(r.hanh) + ' – <span class="pk-meo-na">' + esc(r.napAm) + '</span></div><div class="pk-meo-ms">' + esc(sub) + '</div><div class="pk-meo-t">' + esc(da) + '</div></div>';
      return { html: html, copy: da, provider: 'Bảng đá ngọc + mệnh của team (tra trực tiếp, không dùng AI)' };
    }
    return { text: 'Gõ NĂM/NGÀY SINH (vd 1990, 15/03/1990) để xem đá hợp mệnh kèm ý nghĩa từng đá, hoặc gõ TÊN đá/ngọc (vd thạch anh tóc vàng, ruby, ngọc bích, opal) để xem ý nghĩa.' };
  }

  // ═══════════ CHẾ ĐỘ 💰 GIÁ SẢN PHẨM ═══════════
  // Duyên 2026-12-17: "mục check giá y như phần tạo đơn trên CRM". Tra Y HỆT ô chọn sản phẩm ở Tạo đơn CRM (js/99-d-crm-order.js):
  // tải bảng giá (GAS priceCatalogFlat, giá NGHÌN đồng → ×1000 nếu <100000), tìm KHÔNG DẤU, mọi từ gõ phải có trong tên/chất liệu/size/nhóm/màu,
  // tối đa 12 dòng, mỗi dòng: tên · (n chất liệu để chọn | chất liệu) · size · màu + giá + nút giá đá Saphia/Ruby. Không tải được bảng giá → quay về hỏi AI (priceQa) như cũ.
  const cfold = (s) => { try { return String(s == null ? '' : s).normalize('NFD').replace(/[\u0300-\u036f\u200b-\u200d\ufeff]/g, '').replace(/[đĐðÐ]/g, 'd').toLowerCase(); } catch (_) { return String(s == null ? '' : s).toLowerCase(); } };
  const words = (s) => ' ' + cfold(s).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  const kToVnd = (n) => { n = Math.round(Number(n) || 0); return n > 0 && n < 100000 ? n * 1000 : n; };
  const vnd = (n) => { n = Math.round(Number(n) || 0); return (n < 0 ? '-' : '') + String(Math.abs(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; };
  const matSplit = (str, ch) => { const out = []; let d = 0, cur = ''; String(str).split('').forEach((c) => { if (c === '(' || c === '[') d++; else if ((c === ')' || c === ']') && d > 0) d--; if (c === ch && d === 0) { out.push(cur); cur = ''; } else cur += c; }); out.push(cur); return out; };
  function matOptions(str) {   // COPY _coMatOptions của js/99-d-crm-order.js: ô "Chất liệu" nhét nhiều lựa chọn ("1. Aqua 2. Citrin: vàng, cam …")
    str = String(str || '').trim(); if (!str) return null;
    const re = /(\d+)\.\s*/g, marks = []; let m, groups = null;
    while ((m = re.exec(str))) marks.push({ idx: m.index, num: Number(m[1]), end: re.lastIndex });
    if (marks.length >= 2 && marks.every((k, i) => k.num === i + 1)) groups = marks.map((k, i) => str.slice(k.end, i + 1 < marks.length ? marks[i + 1].idx : str.length).trim()).filter(Boolean);
    else if (/\r?\n|;|\|/.test(str)) groups = str.split(/\r?\n|;|\|/);
    if (!groups) return null;
    const out = [], seen = {}, clean = (x) => String(x).replace(/\s+/g, ' ').trim();
    const add = (t) => { t = clean(t); const k = t.toLowerCase(); if (t && !seen[k]) { seen[k] = 1; out.push(t); } };
    groups.forEach((g) => {
      g = clean(g).replace(/^\d{1,2}\.\s+/, ''); if (!g) return;
      const colon = matSplit(g, ':');
      if (colon.length >= 2 && clean(colon[0]) && clean(colon[0]).indexOf(',') === -1) {
        const kids = matSplit(colon.slice(1).join(':'), ',').map(clean).filter(Boolean);
        if (kids.length) kids.forEach((c) => add(clean(colon[0]) + ': ' + c)); else add(colon[0]);
      } else matSplit(g, ',').forEach(add);
    });
    return out.length >= 2 ? out : null;
  }
  const CAT = { at: 0, items: null };
  async function loadCat_() {   // tải 1 lần, nhớ 10 phút (GAS cũng cache 10 phút); lỗi → null (không ném)
    if (CAT.items && Date.now() - CAT.at < 600000) return CAT.items;
    const resp = await send({ type: 'PRICE_CATALOG' });
    const items = resp && resp.ok && resp.data && Array.isArray(resp.data.items) ? resp.data.items : null;
    if (!items) return null;
    CAT.items = items.map((x) => { x._w = words([x.t, x.m, x.n, x.c, x.s, x.mau].join(' ')); return x; }); CAT.at = Date.now();
    return CAT.items;
  }
  function searchCat_(items, q) {   // y hệt _coSearch (phần bảng giá): mọi từ gõ phải có trong dòng, tối đa 12
    const toks = words(q).trim().split(' ').filter(Boolean), out = [];
    if (!toks.length) return out;
    for (let i = 0; i < items.length && out.length < 12; i++) { const x = items[i]; if (toks.every((t) => x._w.indexOf(t) >= 0)) out.push(x); }
    return out;
  }
  const STONES = [['sp', 'Saphia'], ['r', 'Ruby']];
  function priceRow_(x) {
    const mats = matOptions(x.c), sub = [mats ? mats.length + ' chất liệu để chọn' : x.c, x.s, x.mau].filter((v) => v && String(v).trim()).join(' · '), pr = kToVnd(x.p);
    const stones = STONES.filter((s) => Number(x[s[0]]) > 0).map((s) => ({ name: s[1], vnd: kToVnd(x[s[0]]) }));
    return { name: String(x.t || x.m || ''), sub: sub, price: pr, stones: stones, mats: mats };
  }
  async function runPrice_(q) {
    const items = await loadCat_();
    if (!items) return runPriceAi_(q);   // chưa tải được bảng giá → hỏi AI như bản cũ
    const rows = searchCat_(items, q).map(priceRow_);
    if (!rows.length) return { text: 'Không có sản phẩm khớp trong bảng giá. Gõ rõ TÊN sản phẩm (kèm chất liệu / size nếu có), mỗi từ cách nhau dấu cách.' };
    const html = '<div class="pk-meo-pl">' + rows.map((r) => '<div class="pk-meo-pr"><span class="pk-meo-pn"><b>' + esc(r.name) + '</b>' + (r.sub ? ' <span class="pk-meo-ps">· ' + esc(r.sub) + '</span>' : '')
      + r.stones.map((s) => '<span class="pk-meo-pst">' + esc(s.name) + ' <b>' + esc(vnd(s.vnd)) + '</b></span>').join('') + '</span><span class="pk-meo-pp">' + (r.price ? esc(vnd(r.price)) : 'chưa có giá') + '</span></div>').join('') + '</div>';
    const copy = rows.map((r) => r.name + (r.mats ? ' (' + r.mats.join(', ') + ')' : r.sub ? ' · ' + r.sub : '') + ': ' + (r.price ? vnd(r.price) : 'chưa có giá') + r.stones.map((s) => ' · ' + s.name + ' ' + vnd(s.vnd)).join('')).join('\n');
    return { html: html, copy: copy, provider: 'Giá lấy trực tiếp từ bảng giá DANH_MUC (như ô chọn sản phẩm khi Tạo đơn CRM)' + (rows.length >= 12 ? ' · hiện 12 dòng đầu — gõ thêm chữ để lọc' : '') };
  }
  async function runPriceAi_(q) {
    const resp = await send({ type: 'ASK_PRICE', payload: { q: q } });
    if (!resp) return { text: '⚠ Không gọi được extension — tải lại trang ' + ENV.page + ' (Ctrl+F5) rồi thử lại.' };
    if (!resp.ok) return { text: '⚠ ' + (resp.error || 'Lỗi không rõ') };
    const d = resp.data || {};
    if (!d.found) {
      const sg = (Array.isArray(d.suggestions) ? d.suggestions : []).slice(0, 8);
      return { text: 'Chưa tìm thấy sản phẩm khớp rõ trong bảng giá. Gõ rõ TÊN sản phẩm (kèm chất liệu / size nếu có).', chips: sg.map((x) => ({ label: String(x), q: String(x) })) };
    }
    return { text: String(d.text || ''), copy: String(d.text || ''), provider: 'Giá lấy từ bảng giá DANH_MUC' + (d.provider ? ' · AI: ' + d.provider : ''), note: d.aiError ? '⚠ Lỗi API — hiện danh sách giá gốc' : '' };
  }

  // ═══════════ CHẾ ĐỘ 📦 TỒN KHO ═══════════
  async function runStock_(q) {
    const resp = await send({ type: 'ASK_STOCK', payload: { q: q } });
    if (!resp) return { text: '⚠ Không gọi được extension — tải lại trang ' + ENV.page + ' (Ctrl+F5) rồi thử lại.' };
    if (!resp.ok) return { text: '⚠ Không tra được: ' + (resp.error || 'Lỗi không rõ') };
    const t = String((resp.data && resp.data.text) || '');
    return { text: t || 'Chưa rõ mặt hàng.', copy: t || '', provider: 'Tồn kho tra từ sheet kho' };
  }

  // ═══════════ CHẾ ĐỘ 👤 KHÁCH ĐANG MỞ ═══════════
  const phoneIn_ = (q) => { const m = String(q || '').replace(/[\s.\-]/g, '').match(/(?:\+?84|0)\d{8,10}/); return m ? m[0].replace(/^\+?84/, '0') : ''; };
  const money_ = (v) => { const n = Number(String(v == null ? '' : v).replace(/[^\d.-]/g, '')); return String(v == null ? '' : v).trim() === '' ? '' : (isFinite(n) ? n.toLocaleString('vi-VN') + 'đ' : String(v)); };
  async function runCustomer_(q) {
    let phone = phoneIn_(q);
    if (!phone) phone = phoneIn_(ENV.phone());
    if (!phone) return { text: 'Chưa có khách đang mở. Mở chat khách (hoặc nhập SĐT ở ô SĐT của panel) rồi hỏi lại, hoặc gõ thẳng SĐT vào đây.' };
    const resp = await send({ type: 'LOOKUP_CUSTOMER', payload: { phone: phone } });
    if (!resp) return { text: '⚠ Không gọi được extension — tải lại trang ' + ENV.page + ' (Ctrl+F5) rồi thử lại.' };
    if (!resp.ok) return { text: '⚠ Không tra được: ' + (resp.error || 'Lỗi không rõ') };
    const d = resp.data || {}, c = d.care || null, od = Array.isArray(d.orders) ? d.orders : [];
    if (!c && !od.length) return { text: 'Chưa có khách ' + phone + ' trong CRM (chưa có dòng chăm sóc, chưa có đơn).' };
    const name = (c && c.name) || (od[0] && od[0].name) || '', L = [];
    L.push('👤 ' + (name ? name + ' · ' : '') + phone);
    if (c) {
      const st = [c.status, c.khStatus].filter(Boolean).join(' · '); if (st) L.push('Trạng thái: ' + st);
      if (c.cs) L.push('CS phụ trách: ' + c.cs);
      if (c.schedHen || c.schedHenNote) L.push('Lịch hẹn: ' + [c.schedHen, c.schedHenNote].filter(Boolean).join(' — '));
      if (c.note) L.push('Ghi chú: ' + String(c.note).slice(0, 300));
      const P = window.PkMenh, bp = P && c.birthday ? P.parse(c.birthday) : null, br = bp ? P.tinh(bp.year, bp.hasDate ? bp.month : 0, bp.hasDate ? bp.day : 0) : null;
      if (br && br.ok) L.push('Mệnh: ' + br.hanh + ' – ' + br.napAm + ' (' + br.canChi + ') — màu hợp: ' + MAU[br.hanh].hop.join(', ') + ' · sinh: ' + MAU[br.hanh].sinh.join(', ') + ' · tránh: ' + MAU[br.hanh].khac.join(', '));
    }
    if (od.length) {
      const tot = od.reduce((a, o) => a + (Number(String(o.revenue == null ? '' : o.revenue).replace(/[^\d.-]/g, '')) || 0), 0);
      L.push('Đơn hàng: ' + od.length + ' đơn' + (tot ? ' · tổng ' + money_(tot) : ''));
      od.slice(0, 3).forEach((o) => L.push(' • ' + [o.date || o.orderDate, o.product || o.productDetail, money_(o.revenue), o.status].filter(Boolean).join(' · ')));
    } else L.push('Chưa có đơn hàng.');
    const text = L.join('\n');
    return { text: text, copy: text, provider: 'Dữ liệu CRM (tra cứu trực tiếp, không dùng AI)' };
  }

  // ═══════════ CHẾ ĐỘ ⏰ NHẮC HẸN HÔM NAY ═══════════
  async function runReminders_() {
    const cs = (await ENV.cs()) || '';
    const resp = await send({ type: 'GET_REMINDERS', payload: { cs: cs } });
    if (!resp) return { text: '⚠ Không gọi được extension — tải lại trang ' + ENV.page + ' (Ctrl+F5) rồi thử lại.' };
    if (!resp.ok) return { text: '⚠ Không lấy được nhắc hẹn: ' + (resp.error || 'Lỗi không rõ') };
    const list = (resp.data && resp.data.reminders) || [];
    if (!list.length) return { text: 'Không có nhắc hẹn hôm nay 🎉' };
    const shown = list.slice(0, 12);
    return { text: '⏰ ' + list.length + ' khách cần nhắc hẹn hôm nay' + (list.length > shown.length ? ' (hiện ' + shown.length + ' đầu)' : '') + (cs ? ' — CS ' + cs : '') + '. Bấm số để mở hồ sơ:',
      chips: shown.map((r) => ({ label: String(r.phone) + (r.schedHenNote ? ' · ' + String(r.schedHenNote).slice(0, 24) : ''), q: String(r.phone), mode: 'customer' })), provider: 'Cột Hẹn trong CareData (GAS reminders)' };
  }

  // ═══════════ CHẾ ĐỘ 🔢 CHỈ SỐ (Duyên 2026-12-12) ═══════════
  // Dùng thư viện than-so-hoc.js (bản chép NGUYÊN VĂN js/79-c): chiSoTim_ tìm ngày sinh trong câu, chiSoText_ ra văn bản. Tính tại chỗ, không gọi AI/mạng.
  // Chế độ này CHỈ HIỆN khi bản extension có thư viện đó (cờ needs) → khối SHARED vẫn giống hệt giữa Pancake và Zalo.
  async function runChiSo_(q) {
    if (typeof chiSoTim_ !== 'function' || typeof chiSoText_ !== 'function') return { text: '⚠ Chưa nạp bảng chỉ số — tải lại trang (Ctrl+F5) sau khi reload extension.' };
    const r = chiSoTim_(q);
    if (!r || !r.found) return { text: 'Chưa thấy ngày sinh đầy đủ. Gõ ngày/tháng/năm sinh, vd 15/03/1992.' };
    if (!r.ok) return { text: '⚠ Ngày sinh ' + (r.label || '') + ' không hợp lệ (vd 31/02 không có). Kiểm tra lại ngày/tháng/năm.' };
    const tx = chiSoText_(r);
    return { text: tx, copy: tx, provider: 'Chỉ số thần số học (tính tại chỗ, không dùng AI)' };
  }

  // ═══════════ DANH SÁCH CHẾ ĐỘ (thêm chế độ = thêm 1 mục) ═══════════
  // ═══════════ CHẾ ĐỘ 🛍️ THÔNG TIN SP (Duyên 2026-12-17) ═══════════
  // Tab "thông tin sản phẩm" trong file bảng giá (GAS spInfo / spInfoImage, KHÔNG cần đăng nhập): TÊN, GIÁ, ẢNH, 💬 Ý nghĩa nên nói, ❓ Câu hỏi gợi mở, ✉️ Tin nhắn mẫu — mỗi khối có nút Copy.
  // Tìm y như màn 🛍️ của viettat.html / khối trong Thư viện SP của CRM: không dấu, MỌI từ gõ phải có trong tên/nhóm/khóa ẩn, tối đa 3 dòng (gõ thêm chữ để lọc).
  const SPC = { at: 0, items: null }, SPIMG = {};
  const spVnd = (k) => { let n = Math.round(Number(k) || 0); if (n > 0 && n < 100000) n *= 1000; return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + 'đ'; };
  const spWords = (s) => ' ' + fold(s).replace(/[^a-z0-9]+/g, ' ').trim() + ' ';
  async function loadSp_() {
    if (SPC.items && Date.now() - SPC.at < 600000) return SPC.items;
    const resp = await send({ type: 'SP_INFO' });
    const items = resp && resp.ok && resp.data && Array.isArray(resp.data.items) ? resp.data.items : null;
    if (!items) return resp && resp.error ? { error: String(resp.error) } : null;
    SPC.items = items.map((x) => { x._w = spWords([x.name, x.group, String(x.hid || '').split('|')[0]].join(' ')); return x; }); SPC.at = Date.now();
    return SPC.items;
  }
  function searchSp_(items, q) {
    const toks = spWords(q).trim().split(' ').filter(Boolean), first = ' ' + toks.join(' '), out = [];
    if (!toks.length) return out;
    items.forEach((x) => { if (toks.every((t) => x._w.indexOf(t) >= 0)) out.push(x); });
    out.sort((a, b) => (spWords(b.name).indexOf(first) === 0 ? 1 : 0) - (spWords(a.name).indexOf(first) === 0 ? 1 : 0));
    return out;
  }
  async function loadSpImg_(row, k) {
    const st = SPIMG[row];
    if (st && st.k === k && st.state !== 'err') return;
    SPIMG[row] = { state: 'loading', k: k, n: (st && st.n) || 0 };
    const resp = await send({ type: 'SP_INFO_IMAGE', payload: { row: row, k: k, w: 400 } });
    const d = resp && resp.ok ? resp.data : null;
    if (d && d.base64) SPIMG[row] = { state: 'ok', k: k, n: d.n || 1, src: 'data:' + d.mimeType + ';base64,' + d.base64 };
    else SPIMG[row] = { state: d && d.code === 'NOIMG' ? 'none' : 'err', k: k, n: (d && d.n) || 0 };
    safe(() => renderLog_());
  }
  const SPSEC = [['mean', '💬', 'Ý nghĩa nên nói'], ['ask', '❓', 'Câu hỏi gợi mở'], ['msg', '✉️', 'Tin nhắn mẫu']];
  function spCards_(m, mi) {   // m.sp = [{row,name,group,price,mean,ask,msg}] (chỉ dữ liệu, HTML dựng ở đây để escape một chỗ)
    return '<div class="pk-meo-pl">' + (m.spMsg ? '<div class="pk-meo-note">' + esc(m.spMsg) + '</div>' : '') + m.sp.map((x, ci) => {
      const im = SPIMG[x.row] || {};
      const img = im.state === 'ok' ? '<div class="pk-meo-spi"><img alt="" src="' + im.src + '">' + (im.n > 1 ? '<div><button type="button" data-spnav="' + mi + ':' + ci + ':-1">‹</button> ' + (im.k + 1) + '/' + im.n + ' <button type="button" data-spnav="' + mi + ':' + ci + ':1">›</button></div>' : '') + '</div>'
        : im.state === 'loading' ? '<div class="pk-meo-ps">⏳ Đang tải ảnh…</div>' : '';
      const body = SPSEC.map((sc) => x[sc[0]] ? '<div class="pk-meo-sph"><b>' + sc[1] + ' ' + sc[2] + '</b><button type="button" data-spcopy="' + mi + ':' + ci + ':' + sc[0] + '">📋 Copy</button></div><div class="pk-meo-spx">' + esc(x[sc[0]]) + '</div>' : '').join('');
      return '<div class="pk-meo-pr" style="display:block"><div style="display:flex;justify-content:space-between;gap:8px"><span class="pk-meo-pn"><b>' + esc(x.name) + '</b></span><span class="pk-meo-pp">' + esc(x.price) + '</span></div>'
        + (x.group ? '<div class="pk-meo-ps">' + esc(x.group) + '</div>' : '') + img + (body || '<div class="pk-meo-ps">Dòng này chưa có nội dung tư vấn trong sheet.</div>') + '</div>';
    }).join('') + '</div>';
  }
  async function runSp_(q) {
    const items = await loadSp_();
    if (!items || items.error) return { text: '⚠ ' + ((items && items.error) || 'Chưa tải được thông tin sản phẩm — kiểm tra mạng / link GAS rồi thử lại.') };
    const hit = searchSp_(items, q);
    if (!hit.length) return { text: 'Không có sản phẩm khớp trong bảng thông tin. Gõ rõ TÊN (vd: kim cát, tỳ hưu, hồ ly), mỗi từ cách nhau dấu cách.', chips: ['kim cát', 'tỳ hưu', 'hồ ly'].map((x) => ({ label: x, q: x })) };
    const shown = hit.slice(0, 3);
    shown.forEach((x) => { loadSpImg_(x.row, 0); });
    return { sp: shown.map((x) => ({ row: x.row, name: x.name, group: x.group, price: x.priceK > 0 ? spVnd(x.priceK) : String(x.priceText || '').split('\n')[0], mean: x.mean, ask: x.ask, msg: x.msg })),
      provider: 'Lấy từ tab thông tin sản phẩm (sheet bảng giá)' + (hit.length > 3 ? ' · hiện 3/' + hit.length + ' dòng — gõ thêm chữ để lọc' : '') };
  }

  const MODES = [
    { id: 'customer', label: '👤 Khách đang mở', ph: 'Để trống = khách đang mở, hoặc gõ SĐT…', run: runCustomer_, noMenh: true, emptyOk: true, sug: [],
      hint: 'Xem nhanh hồ sơ KHÁCH ĐANG MỞ: trạng thái, lịch hẹn, ghi chú, mệnh (nếu có ngày sinh) và đơn hàng gần đây. Bấm Gửi để tra khách đang mở, hoặc gõ SĐT khác.' },
    { id: 'rem', label: '⏰ Nhắc hẹn hôm nay', ph: 'Bấm Gửi để xem danh sách…', run: runReminders_, noMenh: true, emptyOk: true, sug: ['Xem nhắc hẹn hôm nay'],
      hint: 'Danh sách khách có lịch hẹn HÔM NAY / quá hạn của CS đang chọn trong panel. Bấm vào số điện thoại để mở hồ sơ.' },
    { id: 'price', label: '💰 Giá sản phẩm', ph: 'Hỏi giá sản phẩm… (vd: nhẫn bạc trơn size 12)', run: runPrice_, sug: ['nhẫn bạc trơn size 12', 'vòng tay thạch anh'],
      hint: 'Gõ tên sản phẩm (kèm chất liệu / size nếu có) để xem GIÁ — tra y như ô chọn sản phẩm khi Tạo đơn trên CRM (không dấu cũng được, mỗi từ cách nhau dấu cách). Giá lấy trực tiếp từ bảng giá, không do AI tự nghĩ.' },
    { id: 'sp', label: '🛍️ Thông tin SP', ph: 'Gõ tên sản phẩm… (vd: kim cát, tỳ hưu, hồ ly)', run: runSp_, noMenh: true, sug: ['kim cát', 'tỳ hưu', 'hồ ly', 'lắc kim như ý'],
      hint: 'Gõ tên sản phẩm để xem TÊN · GIÁ · ẢNH · 💬 ý nghĩa nên nói · ❓ câu hỏi gợi mở · ✉️ tin nhắn mẫu (lấy từ sheet thông tin sản phẩm), mỗi khối có nút Copy để dán cho khách. Gõ không dấu cũng được; mỗi từ cách nhau dấu cách.' },
    { id: 'stock', label: '📦 Tồn kho', ph: 'Hỏi tồn kho… (vd: nhẫn bạc trơn)', run: runStock_, noMenh: true, sug: ['nhẫn bạc trơn', 'vòng tay thạch anh'],
      hint: 'Gõ tên sản phẩm để xem CÒN HÀNG hay không và còn bao nhiêu (tra từ sheet kho).' },
    { id: 'menh', label: '🔮 Tính mệnh', ph: 'Gõ năm sinh (1990) hoặc ngày sinh (15/03/1990)…', run: runMenh_, sug: ['1990', '15/03/1985', 'sinh năm 1995'],
      hint: 'Điền NĂM SINH hoặc NGÀY THÁNG NĂM SINH của khách → ra mệnh kèm tên nạp âm (vd Lộ Bàng Thổ), màu tương sinh, tương hợp và màu cần tránh. Có ngày sinh thì tính theo âm lịch (sinh trước Tết lấy năm trước).' },
    { id: 'da', label: '💎 Đá / Mệnh', ph: 'Gõ năm sinh (1990) hoặc tên đá (thạch anh tóc vàng)…', run: runDa_, sug: ['1990', '15/03/1985', 'ý nghĩa thạch anh tóc vàng', 'ngọc bích có tác dụng gì', 'opal'],
      hint: 'Hỏi ĐÁ / NGỌC / MỆNH trong 1 ô: gõ NĂM hoặc NGÀY SINH → ra mệnh + đá ngọc nên đeo, BÊN DƯỚI có ý nghĩa của từng đá được gợi ý. Hoặc gõ TÊN đá (thạch anh tóc vàng, ruby, ngọc bích, tourmaline…) → xem ý nghĩa. Nội dung do team chốt, không dùng AI; bấm Copy để gửi khách.' },
    { id: 'chiso', label: '🔢 Chỉ số', ph: 'Gõ ngày sinh đầy đủ (vd 15/03/1992)…', run: runChiSo_, noMenh: true, needs: 'chiSoTim_', sug: ['15/03/1992', '29/03/1993'],
      hint: 'Gõ NGÀY SINH đầy đủ để xem CHỈ SỐ: ngày, tháng, năm mỗi cụm cộng về 1 số (chỉ kết quả cuối đường đời / chỉ số năm ra 11, 22, 33, 44 mới giữ), kèm chỉ số đường đời và chỉ số năm.' }
  ].filter((m) => !m.needs || typeof window[m.needs] === 'function');   // mode có cờ needs chỉ hiện khi thư viện tương ứng đã nạp (Zalo chưa có than-so-hoc.js)

  // ═══════════ KHUNG GIAO DIỆN ═══════════
  const S = { open: false, mode: 'price', log: [], busy: false, seq: 0, pos: null };
  let fab = null, dock = null;
  const mode = () => MODES.filter((m) => m.id === S.mode)[0] || MODES[0];

  function css() {
    if (document.getElementById('pk-meo-style')) return;
    const st = document.createElement('style'); st.id = 'pk-meo-style';
    st.textContent = '#pk-meo-fab{position:fixed;z-index:2147483647;width:52px;height:52px;border-radius:50%;border:2px solid #e5d6c3;background:#fff;box-shadow:0 4px 14px rgba(0,0,0,.25);cursor:grab;padding:0}'
      + '#pk-meo-fab:active{cursor:grabbing}#pk-meo{position:fixed;z-index:2147483647;width:340px;max-width:calc(100vw - 16px);height:460px;max-height:calc(100vh - 16px);display:none;flex-direction:column;background:#fff;color:#1f2937;border:1px solid #d1d5db;border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.3);font:13px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}'
      + '#pk-meo.on{display:flex}#pk-meo *{box-sizing:border-box}.pk-meo-h{display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid #e5e7eb;font-weight:700}.pk-meo-h span{flex:1}'
      + '.pk-meo-x{border:0;background:none;font-size:20px;line-height:1;cursor:pointer;color:#6b7280}.pk-meo-modes{display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px;border-bottom:1px solid #f1f5f9}'
      + '.pk-meo-modes button{border:1px solid #d1d5db;background:#f9fafb;border-radius:14px;padding:3px 9px;font-size:12px;cursor:pointer;color:#374151}.pk-meo-modes button.on{background:#2563eb;border-color:#2563eb;color:#fff}'
      + '.pk-meo-log{flex:1;overflow:auto;padding:8px 10px;display:flex;flex-direction:column;gap:6px}.pk-meo-hint{color:#6b7280;font-size:12px}'
      + '.pk-meo-m{max-width:94%;padding:6px 9px;border-radius:10px;white-space:normal;word-break:break-word}.pk-meo-m.u{align-self:flex-end;background:#dbeafe}.pk-meo-m.b{align-self:flex-start;background:#f3f4f6}.pk-meo-t{white-space:pre-wrap}'
      + '.pk-meo-by{color:#9ca3af;font-size:10px;margin-top:3px}.pk-meo-note{color:#b45309;font-size:11px;margin-top:3px}.pk-meo-act{display:flex;flex-wrap:wrap;gap:4px;margin-top:5px}'
      + '.pk-meo-act button,.pk-meo-sug button{border:1px solid #d1d5db;background:#fff;border-radius:12px;padding:2px 8px;font-size:12px;cursor:pointer}.pk-meo-sug{display:flex;flex-wrap:wrap;gap:4px;padding:4px 8px 0}'
      + '.pk-meo-in{display:flex;gap:6px;padding:8px}.pk-meo-in input{flex:1;min-width:0;border:1px solid #d1d5db;border-radius:8px;padding:6px 8px;font-size:13px;color:#111827;background:#fff}.pk-meo-in button{border:0;background:#2563eb;color:#fff;border-radius:8px;padding:0 12px;cursor:pointer}'
      + '.pk-meo-menh{font-size:12px;line-height:1.6}.pk-meo-mh{font-weight:700;color:#2563eb}.pk-meo-mh small{font-weight:400;color:#6b7280}.pk-meo-na{color:#7c3aed}.pk-meo-ms{color:#6b7280;margin-bottom:2px}.pk-meo-mf{color:#9ca3af;font-size:10px}'
      + '.pk-meo-spi{text-align:center;margin:6px 0}.pk-meo-spi img{max-width:100%;max-height:200px;border-radius:8px}.pk-meo-sph{display:flex;justify-content:space-between;align-items:center;margin-top:8px;font-size:12px}.pk-meo-spx{white-space:pre-wrap;font-size:12px;line-height:1.45;padding:5px 7px;border-radius:8px;background:#f3f4f6;max-height:110px;overflow:auto}.pk-meo-sph button,.pk-meo-spi button{border:1px solid #d1d5db;background:#fff;border-radius:999px;padding:1px 8px;font-size:11px;cursor:pointer}'
      + '.pk-meo-pl{display:flex;flex-direction:column;gap:4px;min-width:250px}.pk-meo-pr{display:flex;gap:8px;justify-content:space-between;align-items:center;padding:6px 8px;border:1px solid #e5e7eb;border-radius:8px;background:#fff}.pk-meo-pn{font-size:12px}.pk-meo-ps{color:#6b7280}.pk-meo-pst{display:block;margin-top:3px;font-size:11px;color:#374151}.pk-meo-pst b{color:#c03960}.pk-meo-pp{font-size:12px;font-weight:700;color:#c03960;white-space:nowrap}'
      + '.pk-meo-sw{display:inline-flex;align-items:center;gap:3px;margin-right:8px;white-space:nowrap}.pk-meo-sw i{display:inline-block;width:10px;height:10px;border-radius:50%;border:1px solid rgba(0,0,0,.3)}';
    document.head.appendChild(st);
  }

  function renderModes_() { dock.querySelector('.pk-meo-modes').innerHTML = MODES.map((m) => '<button type="button" data-mode="' + m.id + '"' + (m.id === S.mode ? ' class="on"' : '') + '>' + esc(m.label) + '</button>').join(''); }
  function renderSug_() { dock.querySelector('.pk-meo-sug').innerHTML = (mode().sug || []).map((x) => '<button type="button" data-sug="' + esc(x) + '">' + esc(x) + '</button>').join(''); }
  function renderLog_() {
    const el = dock.querySelector('.pk-meo-log');
    el.innerHTML = (S.log.length ? '' : '<div class="pk-meo-hint">' + esc(mode().hint || '') + '</div>') + S.log.map((m, mi) => {
      if (m.role === 'user') return '<div class="pk-meo-m u">' + esc(m.text) + '</div>';
      const acts = (m.copy ? '<button type="button" data-copy="' + mi + '">📋 ' + (m.copied || 'Copy câu gửi khách') + '</button>' : '') + (m.copy2 ? '<button type="button" data-copy2="' + mi + '">💎 ' + (m.copied2 || 'Copy gợi ý đá ngọc') + '</button>' : '') + (m.chips || []).map((c, ci) => '<button type="button" data-chip="' + mi + ':' + ci + '">' + esc(c.label) + '</button>').join('');
      return '<div class="pk-meo-m b">' + (m.sp ? spCards_(m, mi) : m.html ? m.html : '<div class="pk-meo-t">' + esc(m.text) + '</div>') + (m.note ? '<div class="pk-meo-note">' + esc(m.note) + '</div>' : '')
        + (acts ? '<div class="pk-meo-act">' + acts + '</div>' : '') + (m.provider ? '<div class="pk-meo-by">' + esc(m.provider) + '</div>' : '') + '</div>';
    }).join('');
    el.scrollTop = el.scrollHeight;
  }
  function setMode(id) {
    if (!MODES.some((m) => m.id === id)) return;
    if (id !== S.mode) { S.mode = id; S.log = []; S.seq++; S.busy = false; }
    if (!dock) return;
    renderModes_(); renderSug_(); dock.querySelector('input').placeholder = mode().ph || ''; renderLog_();
  }

  async function ask(question, modeId) {
    let m = (modeId && MODES.filter((x) => x.id === modeId)[0]) || mode();
    const q = String(question == null ? '' : question).trim(); if ((!q && !m.emptyOk) || S.busy) return;
    const seq = ++S.seq;
    if (m.id !== 'menh' && m.id !== 'da' && !m.noMenh && looksLikeMenh_(q)) m = MODES.filter((x) => x.id === 'menh')[0] || m;   // như CRM: câu chỉ có năm sinh + từ khoá mệnh → tra mệnh, không đi hỏi giá
    S.log.push({ role: 'user', text: q || m.label }); S.log.push({ role: 'bot', text: '⏳' }); S.busy = true; renderLog_();
    let out;
    const daL = (m.id !== 'da' && !looksLikeMenh_(q) && window.PkMenh && window.PkMenh.daHoi) ? safe(() => window.PkMenh.daHoi(q), []) : [];   // hỏi ý nghĩa đá/ngọc ở MỌI chế độ → tra bảng, không đi hỏi giá/AI
    try { out = daL.length ? runDaNgoc_(daL) : await m.run(q); } catch (e) { out = { text: '⚠ ' + ((e && e.message) || e) }; }
    if (seq !== S.seq) return;   // đã đổi chế độ / hỏi câu khác trong lúc chờ
    S.log[S.log.length - 1] = Object.assign({ role: 'bot' }, out || { text: '' }); S.busy = false; renderLog_();
  }

  function copyText_(text, mi, key) {
    const done = (msg) => { if (S.log[mi]) { S.log[mi][key || 'copied'] = msg; renderLog_(); } };
    try { navigator.clipboard.writeText(text).then(() => done('✓ Đã copy'), () => done('Không copy được')); } catch (e) { done('Không copy được'); }
  }

  function placeDock_() {
    if (!fab || !dock) return;
    const r = fab.getBoundingClientRect(), W = dock.offsetWidth || 340, H = dock.offsetHeight || 460, vw = window.innerWidth, vh = window.innerHeight;
    const left = Math.max(8, Math.min(r.left, vw - W - 8));
    if (r.top >= H + 16) { dock.style.top = 'auto'; dock.style.bottom = (vh - r.top + 8) + 'px'; }
    else { dock.style.bottom = 'auto'; dock.style.top = Math.min(vh - H - 8, r.bottom + 8) + 'px'; }
    dock.style.left = left + 'px';
  }
  function setOpen(v) {
    S.open = !!v; if (!dock) return;
    dock.classList.toggle('on', S.open);
    if (S.open) { placeDock_(); setMode(S.mode); safe(() => dock.querySelector('input').focus()); } else { S.seq++; S.busy = false; }
  }
  function placeFab_() {
    const p = S.pos || { l: 16, t: Math.max(8, window.innerHeight - 160) };
    fab.style.left = Math.max(0, Math.min(p.l, window.innerWidth - 52)) + 'px'; fab.style.top = Math.max(0, Math.min(p.t, window.innerHeight - 52)) + 'px';
  }
  function dragFab_() {
    let st = null, moved = false;
    fab.addEventListener('pointerdown', (e) => { st = { x: e.clientX, y: e.clientY, l: fab.offsetLeft, t: fab.offsetTop }; moved = false; safe(() => fab.setPointerCapture(e.pointerId)); });
    fab.addEventListener('pointermove', (e) => {
      if (!st) return; const dx = e.clientX - st.x, dy = e.clientY - st.y;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return; moved = true;
      S.pos = { l: st.l + dx, t: st.t + dy }; placeFab_(); if (S.open) placeDock_();
    });
    const end = () => { if (st && moved) safe(() => { const o = {}; o[ENV.posKey] = S.pos; chrome.storage.local.set(o); }); st = null; };
    fab.addEventListener('pointerup', end); fab.addEventListener('pointercancel', end);
    fab.addEventListener('click', () => { if (moved) { moved = false; return; } setOpen(!S.open); });
  }

  function build_() {
    css();
    fab = document.createElement('button'); fab.id = 'pk-meo-fab'; fab.type = 'button'; fab.title = 'Mèo AI — Trợ lý AI (giá, tính mệnh…)'; fab.setAttribute('aria-label', 'Mở Mèo AI'); fab.innerHTML = catIcon(40); fab.style.touchAction = 'none';   // (không viết trong CSS: check-ext-parity bắt nhầm chữ "action:")
    dock = document.createElement('div'); dock.id = 'pk-meo'; dock.setAttribute('role', 'dialog'); dock.setAttribute('aria-label', 'Trợ lý AI');
    dock.innerHTML = '<div class="pk-meo-h">' + catIcon(24) + '<span>Trợ lý AI</span><button type="button" class="pk-meo-x" data-x="1" aria-label="Đóng">×</button></div><div class="pk-meo-modes"></div><div class="pk-meo-log"></div><div class="pk-meo-sug"></div>'
      + '<div class="pk-meo-in"><input type="text" autocomplete="off" spellcheck="false" /><button type="button" data-send="1">Gửi</button></div>';
    document.body.appendChild(fab); document.body.appendChild(dock);
    dock.addEventListener('click', (e) => {
      const t = e.target.closest('[data-x],[data-mode],[data-sug],[data-chip],[data-copy],[data-copy2],[data-spcopy],[data-spnav],[data-send]'); if (!t) return;
      if (t.hasAttribute('data-x')) return setOpen(false);
      if (t.hasAttribute('data-mode')) return setMode(t.getAttribute('data-mode'));
      if (t.hasAttribute('data-sug')) return ask(t.getAttribute('data-sug'));
      if (t.hasAttribute('data-send')) { const i = dock.querySelector('input'); const v = i.value; i.value = ''; return ask(v); }
      if (t.hasAttribute('data-chip')) { const [mi, ci] = t.getAttribute('data-chip').split(':').map(Number); const c = S.log[mi] && S.log[mi].chips && S.log[mi].chips[ci]; return c && ask(c.q, c.mode); }
      if (t.hasAttribute('data-copy')) { const mi = +t.getAttribute('data-copy'); return copyText_(S.log[mi].copy, mi); }
      if (t.hasAttribute('data-spcopy')) { const [mi, ci, key] = t.getAttribute('data-spcopy').split(':'); const x = S.log[+mi] && S.log[+mi].sp && S.log[+mi].sp[+ci]; const sc = SPSEC.filter((z) => z[0] === key)[0]; if (!x || !sc || !x[key]) return;
        const done = (msg) => { if (S.log[+mi]) { S.log[+mi].spMsg = msg; renderLog_(); } };
        try { navigator.clipboard.writeText(x[key]).then(() => done('✓ Đã copy ' + sc[2].toLowerCase() + ' — dán vào ô chat'), () => done('Không copy được')); } catch (e) { done('Không copy được'); } return; }
      if (t.hasAttribute('data-spnav')) { const [mi, ci, dir] = t.getAttribute('data-spnav').split(':').map(Number); const x = S.log[mi] && S.log[mi].sp && S.log[mi].sp[ci]; const im = x && SPIMG[x.row]; if (im && im.n > 1) loadSpImg_(x.row, (im.k + dir + im.n) % im.n); return; }
      if (t.hasAttribute('data-copy2')) { const mi = +t.getAttribute('data-copy2'); return copyText_(S.log[mi].copy2, mi, 'copied2'); }   // 💎 gợi ý đá ngọc: copy RIÊNG khỏi câu mệnh
    });
    const inp = dock.querySelector('input');
    ['keydown', 'keyup', 'keypress'].forEach((k) => inp.addEventListener(k, (e) => e.stopPropagation()));   // không cho phím tắt của Pancake/Messenger ăn mất chữ gõ
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); const v = inp.value; inp.value = ''; ask(v); } else if (e.key === 'Escape') setOpen(false); });
    dragFab_(); setMode(S.mode); placeFab_();
    window.addEventListener('resize', () => { placeFab_(); if (S.open) placeDock_(); });
  }

  function init_() {
    if (!document.body) return false;
    safe(() => { const g = {}; g[ENV.posKey] = null; chrome.storage.local.get(g, (v) => { const q = v && v[ENV.posKey]; if (q && typeof q.l === 'number') { S.pos = q; if (fab) placeFab_(); } }); });
    safe(() => { const P = window.PkMenh; if (P && P.loadContent && ENV.menhKnowledge) P.loadContent(ENV.menhKnowledge); });   // ý nghĩa đá/ngọc admin sửa — nạp nền, lỗi = giữ bản đang có
    build_(); return true;
  }
  if (!init_()) document.addEventListener('DOMContentLoaded', init_, { once: true });
  window.PkMeo = { MODES: MODES, MAU: MAU, SW: SW, open: () => setOpen(true), close: () => setOpen(false), setMode: setMode, ask: ask, state: S, looksLikeMenh: looksLikeMenh_ };
  //>>> SHARED
})();
