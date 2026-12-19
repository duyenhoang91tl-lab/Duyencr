// zalo-viettat.js — VIẾT TẮT trong ô chat Zalo Web (2026-10-25). *** FILE TỰ SINH — KHÔNG SỬA TAY: sửa extension-pancake/pancake-viettat.js rồi chạy `node tools/derive-zalo-viettat.js` ***
// Dẫn xuất cơ học từ pancake-viettat.js (quy tắc song song Zalo AI ⇄ Pancake AI). Khác: gọi THẲNG GAS như zalo-content.js (không có background), tên CS/URL/khóa đọc từ chrome.storage.local của Zalo AI, id panel Zalo AI.
// Gõ viết tắt (hoặc từ khoá) → hiện gợi ý ngay dưới/trên ô chat → Tab chèn nội dung (↑↓ đổi lựa chọn, Alt+1…8 chọn nhanh, Esc đóng).
// Nguồn dữ liệu: sheet "VietTat" của CRM qua GAS (action 'vietTat' → background GET_VIETTAT); quản lý (thêm/sửa/xoá) ở CRM → tab Zalo AI → "⌨️ Viết tắt".
// Biến trong nội dung: {tên} {tên khách} (tên gọi = chữ cuối) · {tên đầy đủ} · {ngày} {ngày mai} {giờ} {thứ}.
// Kiểu gõ có tên: "ch Thanh Huyền" (viết tắt + tên khách) hoặc để tự lấy tên từ ô "Tên khách" của panel Zalo AI / bấm "✎ chọn tên" 1 lần.
// ẢNH KÈM (2026-10-25): mục có `images` (ID ảnh Drive có sẵn, chọn ở CRM) → chèn chữ XONG thì lấy byte từng ảnh qua background (GET_VIETTAT_IMAGE) rồi dán TẤT CẢ vào ô chat
//   bằng 1 sự kiện paste (DataTransfer nhiều file). Nếu Zalo không nhận paste giả → hiện thanh "Ảnh chưa hiện?" để copy từng ảnh vào clipboard rồi Ctrl+V.
// Nhóm: `nhom` dạng "Túi tiền/Cổ" hiện dưới dạng "Túi tiền › Cổ" ngay trong dòng gợi ý.
// THÊM MỚI TẠI CHỖ (2026-12-15): bảng \ có nút "➕ Thêm viết tắt" → hộp tạo viết tắt RIÊNG (chữ + từ khoá + thư mục), lưu qua VIETTAT_SAVE (id rỗng).
// KHÔNG tự gửi tin: chỉ chèn chữ/ảnh vào ô soạn, CS đọc lại rồi tự bấm Gửi.
(function () {
  'use strict';
  if (window.__zaiVietTatLoaded) return; window.__zaiVietTatLoaded = true;
  const STALE_MS = 60 * 1000;
  const DEFAULT_GAS_URL = 'https://script.google.com/macros/s/AKfycbx3QT6YIzQ7SQEwQPkljVeEdmTSBQQSxtTp2hTFYOeCKB_K4BHcUTSLi54LlmB9q_E6sQ/exec';   // = DEFAULT_GAS_URL của zalo-content.js
  // URL GAS kèm src=zalo + khóa extension `ek` (giống wrapper fetch của zalo-content.js) + by=<CS đang dùng>
  async function gasUrl(q) {
    const l = await sget('local', { ome_gas_url: '', ome_current_cs: '', ome_ext_key: '' });
    const gas = l.ome_gas_url || DEFAULT_GAS_URL;
    return { url: gas + (gas.indexOf('?') >= 0 ? '&' : '?') + q + '&by=' + encodeURIComponent(String(l.ome_current_cs || '')) + '&src=zalo' + '&ek=' + encodeURIComponent(l.ome_ext_key || '11223344'), by: String(l.ome_current_cs || '') };
  }   // 2026-12-09: 5 phút → 1 phút — ảnh/nội dung vừa thêm ở CRM phải hiện nhanh, không đợi 5 phút
  let lastNudge = 0;
  let snippets = [], enabled = true, kwOn = true, picks = {}, state = null, host = null, box = null, tbox = null, fbox = null, fetching = false;
  // PHÍM GỌI BẢNG (2026-12-08, Duyên): mỗi máy tự đặt (storage.local `vtKey`, mặc định \) — 1-2 ký tự KHÔNG phải chữ/số/khoảng trắng, và KHÔNG được là "/" (trùng mẫu trả lời nhanh gốc của Zalo).
  let TRIG = '\\';
  const cleanKey = (k) => { k = String(k == null ? '' : k).trim(); return /^[^\p{L}\p{N}\s/]{1,2}$/u.test(k) ? k : '\\'; };
  let qbox = null, qtip = null;                  // bảng xem trước khi gõ \viết-tắt
  let pbox = null, pstate = null;               // màn chọn LỚN (chọn nhiều chữ + hình)
  let ebox = null, estate = null;               // hộp SỬA mẫu (nút ✏️ ở mỗi dòng bảng \)
  let qflt = { code: '', sale: '', folder: '', q: '' }, qfltQ = null;   // bộ lọc bảng \ (mã viết tắt / sale / thư mục / tìm nội dung)
  const SALE_DEFAULT = { 1: 'Ngà', 2: 'Thủy', 3: 'Phương Anh', 4: 'Thương', 5: 'Nguyệt', 6: 'Ngọc' };
  let saleMap = Object.assign({}, SALE_DEFAULT);   // số đầu ký tự tắt → tên sale; admin gán ở CRM (storage.local vtSaleMap), chưa có thì dùng mặc định
  let mySale = {};   // 2026-12-17: tên sale do CHÍNH người dùng tự thêm trên máy này (storage.local vtMySale): mã SỐ (vd 7) hoặc CHỮ thường không dấu (vd ha) → tên
  const imgUrl = new Map();                      // id ảnh → blob URL hiển thị trong màn chọn
  const COARSE = (() => { try { return matchMedia('(pointer:coarse)').matches; } catch (_) { return false; } })();   // màn cảm ứng (điện thoại) → mở thẳng màn chọn lớn
  const IMG_WORKERS = 4, IMG_CACHE_MAX = 60;   // 4 ảnh cùng lúc; nhớ tối đa 60 ảnh (1 mục có thể có 50)
  const imgCache = new Map();   // id → File (giữ trong phiên trang, tránh gọi GAS lại mỗi lần dùng cùng viết tắt)

  // chrome.* ném lỗi "Extension context invalidated" sau khi reload extension → bọc để trang không bị lỗi
  const safe = (f, d) => { try { return f(); } catch (_) { return d; } };
  const MYSALE_MAX = 10, MYSALE_ID = /^(\d{1,3}|[a-z]{1,6})$/;
  function cleanMySale(o) { const r = {}; if (o && typeof o === 'object') Object.keys(o).slice(0, MYSALE_MAX).forEach((k) => { const n = String(o[k] == null ? '' : o[k]).replace(/\s+/g, ' ').trim().slice(0, 30); if (MYSALE_ID.test(k) && n) r[k] = n; }); return r; }
  const sget = (area, keys) => safe(() => new Promise((res) => chrome.storage[area].get(keys, (v) => res(v || {}))), Promise.resolve({}));

  const fold = (s) => String(s || '').toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const given = (n) => n.trim().split(/\s+/).pop();
  const usesName = (s) => s.options.some((o) => o.includes('{tên'));

  // ---------- nạp dữ liệu ----------
  async function loadLocal() {
    const v = await sget('local', { vtData: [], vtOn: true, vtPicks: {}, vtSaleMap: null, vtMySale: null, vtKey: '\\', vtKw: false });
    TRIG = cleanKey(v.vtKey);   // phím gọi bảng riêng từng máy
    saleMap = (v.vtSaleMap && typeof v.vtSaleMap === 'object' && Object.keys(v.vtSaleMap).length) ? v.vtSaleMap : Object.assign({}, SALE_DEFAULT);
    mySale = cleanMySale(v.vtMySale);
    snippets = Array.isArray(v.vtData) ? v.vtData : []; enabled = v.vtOn !== false; kwOn = v.vtKw === true; picks = v.vtPicks || {};   /* MẶC ĐỊNH BẬT (Duyên đổi 2026-12-16; trước đó tắt từ 2026-11-14): chưa từng chỉnh = bật, người đã tự tắt (vtOn:false trong storage) giữ nguyên */
    if (!enabled) hide();
  }
  async function refresh(force) {
    if (!enabled || fetching) return; fetching = true;   // tắt → không gọi GAS
    try {
      const l = await sget('local', { vtAt: 0, vtBy: null });
      const g = await gasUrl('action=vietTat');
      if (!force && l.vtBy === g.by && Date.now() - (l.vtAt || 0) < STALE_MS) return;
      const d = await (await fetch(g.url, { redirect: 'follow' })).json();
      if (d && Array.isArray(d.snippets)) safe(() => chrome.storage.local.set(Object.assign({ vtData: d.snippets, vtAt: Date.now(), vtBy: g.by }, d.saleMap ? { vtSaleMap: d.saleMap } : {})));
    } catch (_) { /* mất mạng / chưa cấu hình: dùng bản đã lưu */ } finally { fetching = false; }
  }
  loadLocal().then(() => refresh(false));
  safe(() => chrome.storage.onChanged.addListener((ch, area) => {
    if (area === 'local' && (ch.vtData || ch.vtOn || ch.vtPicks || ch.vtSaleMap || ch.vtMySale || ch.vtKey || ch.vtKw)) loadLocal().then(() => { if (ch.vtOn && enabled) refresh(false); });
    if (area === 'local' && ch.ome_current_cs) refresh(true);   // đổi CS → mục riêng của người khác phải nạp lại
  }));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(false); });

  // ---------- biến ----------
  function resolve(t, name) {
    const d = new Date(), p = (n) => String(n).padStart(2, '0'), f = (x) => p(x.getDate()) + '/' + p(x.getMonth() + 1) + '/' + x.getFullYear();
    t = t.split('{ngày mai}').join(f(new Date(Date.now() + 864e5))).split('{ngày}').join(f(d))
      .split('{giờ}').join(p(d.getHours()) + ':' + p(d.getMinutes()))
      .split('{thứ}').join(d.toLocaleDateString('vi-VN', { weekday: 'long' }));
    if (name) t = t.split('{tên đầy đủ}').join(name.trim()).split('{tên khách}').join(given(name)).split('{tên}').join(given(name));
    return t;
  }

  // ---------- khớp viết tắt / từ khoá ----------
  function match(w) {
    const lw = w.toLowerCase(), fw = fold(w);
    return snippets.filter((s) => String(s.abbr).toLowerCase() === lw ||
      (kwOn && w.length >= 2 && String(s.keyword || '').split(',').some((k) => { k = fold(k.trim()); return k && k.startsWith(fw); })));   // 💡 Gợi ý khi gõ (vtKw): BẬT = từ khoá cũng gợi ý; TẮT = chỉ khi gõ ĐÚNG viết tắt (giống app Android)
  }
  // Gõ kiểu \viết-tắt (2026-12-08, Duyên yêu cầu): ký tự \ + viết tắt → bảng xem trước giống danh sách "Mẫu trả lời nhanh" của Zalo.
  // Xếp hạng: trùng hệt viết tắt → bắt đầu bằng → từ khoá bắt đầu bằng → chứa trong viết tắt. Chỉ "\" (chưa gõ gì) = hiện tất cả.
  function bsMatch(q) {
    const fq = fold(q); if (!fq) return snippets.slice();
    const out = [];
    snippets.forEach((s, i) => {
      const fa = fold(s.abbr); let r = -1;
      if (fa === fq) r = 0; else if (fa.startsWith(fq)) r = 1;
      else if (String(s.keyword || '').split(',').some((k) => { k = fold(k.trim()); return k && k.startsWith(fq); })) r = 2;
      else if (fa.includes(fq)) r = 3;
      if (r >= 0) out.push({ s, r, i });
    });
    return out.sort((a, b) => (a.r - b.r) || (String(a.s.abbr).length - String(b.s.abbr).length) || (a.i - b.i)).map((x) => x.s);
  }
  function analyzeBs(before, toks) {
    const n = toks.length;
    for (let k = 0; k <= 2; k++) {
      if (n <= k) break;
      const a = toks[n - 1 - k];
      if (!a[0].startsWith(TRIG)) continue;   // phím gọi bảng do từng máy đặt (mặc định \)
      const abbr = a[0].slice(TRIG.length);
      if (k === 0) return { hits: bsMatch(abbr), span: before.slice(a.index), typed: null, bs: true, q: abbr };
      const h = snippets.filter((s) => String(s.abbr).toLowerCase() === abbr.toLowerCase() && usesName(s));   // \ch Thanh Huyền (viết tắt + tên khách)
      if (h.length) return { hits: h, span: before.slice(a.index), typed: toks.slice(n - k).map((t) => t[0]).join(' '), bs: true, q: abbr };
    }
    return null;
  }
  function analyze(before) {
    if (!before || /\s$/.test(before)) return null;
    const toks = [...before.matchAll(/\S+/g)];
    const b = analyzeBs(before, toks); if (b) return b.hits.length ? b : null;
    for (let k = 1; k <= 2; k++) {            // kiểu "viết tắt + tên": ch Thanh Huyền
      if (toks.length <= k) break;
      const a = toks[toks.length - 1 - k];
      const h = snippets.filter((s) => String(s.abbr).toLowerCase() === a[0].toLowerCase() && usesName(s));
      if (h.length) return { hits: h, span: before.slice(a.index), typed: toks.slice(-k).map((t) => t[0]).join(' ') };
    }
    const w = toks[toks.length - 1][0], h = match(w);
    return h.length ? { hits: h, span: w, typed: null } : null;
  }
  function ctx(el) {
    if (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search)$/.test(el.type))) {
      if (el.selectionStart !== el.selectionEnd) return null;
      return { el, kind: 'input', caret: el.selectionStart, before: el.value.slice(0, el.selectionStart) };
    }
    if (!el.isContentEditable) return null;
    const sel = getSelection();
    if (!sel.rangeCount || !sel.isCollapsed) return null;
    const n = sel.anchorNode;
    if (!n || n.nodeType !== 3 || !el.contains(n)) return null;
    return { el, kind: 'ce', node: n, caret: sel.anchorOffset, before: n.data.slice(0, sel.anchorOffset) };
  }
  const inOwnUi = (el) => !!(el.closest && el.closest('#ome-zai-panel')) || (host && host.contains(el));

  // ---------- tên khách ----------
  const clean = (t) => t.split('\n')[0].replace(/^Tới:\s*/i, '').trim();
  function findName() {
    const pn = document.getElementById('ome-zai-panel') && document.getElementById('zai-name-input');   // ô "Tên khách" của panel Zalo AI (đã tra từ SĐT)
    if (pn && pn.value && pn.value.trim()) return pn.value.trim();
    const q = (s) => { try { const e = document.querySelector(s), t = e && (e.innerText || e.textContent || '').trim(); return t && t.length < 80 ? clean(t) : null; } catch (_) { return null; } };
    if (picks[location.hostname]) { const t = q(picks[location.hostname]); if (t) return t; }
    for (const s of ['[role="main"] header h1', '[role="main"] h2', 'header h1', 'header h2']) { const t = q(s); if (t) return t; }
    return null;
  }
  function cssPath(el) {
    const parts = [];
    while (el && el.nodeType === 1 && el !== document.body && parts.length < 30) {
      if (el.id && !/\d{3,}/.test(el.id)) { parts.unshift('#' + CSS.escape(el.id)); break; }
      let s = el.tagName.toLowerCase(); const p = el.parentElement;
      if (p) { const sib = [...p.children].filter((c) => c.tagName === el.tagName); if (sib.length > 1) s += ':nth-of-type(' + (sib.indexOf(el) + 1) + ')'; }
      parts.unshift(s); el = p;
    }
    return parts.join('>');
  }
  function pick() {
    hide(); toast('Bấm vào tên khách trên trang (Esc để huỷ)');
    const off = () => { removeEventListener('click', h, true); removeEventListener('keydown', k, true); };
    const h = (e) => { e.preventDefault(); e.stopPropagation(); off(); picks[location.hostname] = cssPath(e.target); safe(() => chrome.storage.local.set({ vtPicks: picks })); toast('Đã lưu tên khách: ' + clean(e.target.innerText || '')); };
    const k = (e) => { if (e.key === 'Escape') off(); };
    addEventListener('click', h, true); addEventListener('keydown', k, true);
  }

  // ---------- giao diện (shadow DOM, không đụng CSS của trang) ----------
  function ui() {
    if (host) return;
    host = document.createElement('div');
    host.id = 'zai-viettat-host';
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;left:0;top:0';
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<style>.b{position:fixed;display:none;width:max-content;max-width:min(420px,92vw);background:#fff;color:#111;border:1px solid #ccc;border-radius:12px;box-shadow:0 4px 20px #0004;font:14px system-ui;overflow:hidden}' +
      '.h{padding:6px 12px;font-size:12px;color:#888;display:flex;justify-content:space-between;gap:12px}.h a{color:#1a73e8;cursor:pointer}' +
      '.o{display:flex;align-items:center;gap:10px;padding:8px 12px;cursor:pointer;border-top:1px solid #eee;white-space:pre-wrap;max-height:3.6em;overflow:hidden}' +
      '.o.a,.o:hover{background:#e8f0fe}.o i{font-style:normal;font-size:11px;color:#1a73e8;background:#e8f0fe;border-radius:6px;padding:1px 6px;flex:none}' +
      '.o em{font-style:normal;font-size:11px;color:#888;margin-left:auto;flex:none;padding-left:8px}.o .im{font-size:11px;color:#188038;flex:none}' +
      '.f{position:fixed;display:none;right:16px;bottom:72px;max-width:min(340px,90vw);background:#fff;color:#111;border:1px solid #ccc;border-radius:12px;box-shadow:0 4px 20px #0004;font:13px system-ui;padding:10px 12px}.f button{font:inherit;cursor:pointer;border:1px solid #1a73e8;background:#e8f0fe;color:#1a73e8;border-radius:8px;padding:4px 10px;margin:6px 6px 0 0}.f small{color:#888;display:block}' +
      '.t{position:fixed;display:none;left:50%;bottom:24px;transform:translateX(-50%);background:#333;color:#fff;padding:8px 14px;border-radius:20px;font:14px system-ui}' +
      '@media(prefers-color-scheme:dark){.b,.f{background:#222;color:#eee;border-color:#444}.o{border-color:#333}.o.a,.o:hover{background:#2b3a55}}</style><div class="b"></div><div class="f"></div><div class="t"></div>';
    box = root.querySelector('.b'); fbox = root.querySelector('.f'); tbox = root.querySelector('.t');
    pickerUi(root); tableUi(root); editorUi(root);
    box.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const o = e.target.closest ? e.target.closest('.o') : null;
      if (o) choose(+o.dataset.i); else if (e.target.id === 'pk') pick(); else if (e.target.id === 'pkm' && state) openPicker(state);
    });
    fbox.addEventListener('mousedown', (e) => {
      e.preventDefault();   // giữ con trỏ trong ô chat
      const b = e.target.closest ? e.target.closest('button') : null; if (!b || !fstate) return;
      if (b.dataset.a === 'x') return hideFallback();
      if (b.dataset.a === 'copy') copyNext();
    });
    document.documentElement.appendChild(host);
  }
  function toast(t) { ui(); tbox.textContent = t; tbox.style.display = 'block'; clearTimeout(toast.t); toast.t = setTimeout(() => { tbox.style.display = 'none'; }, 2600); }
  function hide() { qflt = { code: '', sale: '', folder: '', q: '' }; qfltQ = null; state = null; pstate = null; if (box) box.style.display = 'none'; if (pbox) pbox.style.display = 'none'; if (qbox) qbox.style.display = 'none'; if (qtip) qtip.style.display = 'none'; }

  function show(st) {
    ui(); state = st;
    st.items = st.hits.flatMap((s) => s.options.map((o, oi) => ({ text: o, abbr: s.abbr, nhom: s.nhom || '', images: (Array.isArray(s.images) ? s.images : []).filter((im) => !im.opt || im.opt === oi + 1) })))  .slice(0, 8); st.idx = 0;
    const head = '<div class="h"><span>' + (st.uses ? (st.name ? 'Khách: <b>' + esc(given(st.name)) + '</b> ' : 'Chưa thấy tên khách ') + '<a id="pk">✎ chọn tên</a>' : 'Viết tắt') +
      '</span><span><a id="pkm">🗂 Chọn nhiều + ảnh</a> · Tab · ↑↓ · Esc</span></div>';
    box.innerHTML = head + st.items.map((o, i) => '<div class="o' + (i ? '' : ' a') + '" data-i="' + i + '"><i>' + (i < 8 ? 'Alt+' + (i + 1) : '') + '</i><span>' + esc(resolve(o.text, st.name)) + '</span>' + (o.nhom ? '<em>' + esc(o.nhom.split('/').join(' › ')) + '</em>' : '') + (o.images.length ? '<b class="im">🖼 ' + o.images.length + '</b>' : '') + '</div>').join('');
    box.style.display = 'block';
    const r = st.el.getBoundingClientRect();
    box.style.left = Math.max(8, Math.min(r.left, innerWidth - box.offsetWidth - 8)) + 'px';
    if (r.top > 220) { box.style.top = 'auto'; box.style.bottom = (innerHeight - r.top + 8) + 'px'; }
    else { box.style.bottom = 'auto'; box.style.top = (r.bottom + 8) + 'px'; }
  }
  function move(d) {
    const n = state.items.length; state.idx = (state.idx + d + n) % n;
    box.querySelectorAll('.o').forEach((e, i) => e.classList.toggle('a', i === state.idx));
  }

  // ---------- BẢNG XEM TRƯỚC \viết-tắt (Duyên yêu cầu 2026-12-08: giống danh sách "Mẫu trả lời nhanh" của Zalo) ----------
  // Cột: STT · Ký tự tắt · Chủ đề (thư mục cuối, có màu) · Tin nhắn (ảnh nhỏ "+N" + nội dung 1 dòng); rê chuột/↑↓ → khung đen hiện đủ nội dung.
  // Mục có 1 nội dung → Tab/bấm chèn luôn (kèm ảnh); mục nhiều nội dung → mở màn chọn lớn để chọn từng nội dung/hình.
  const ROWS_MAX = 60;
  const thumbUrl = (id) => 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(id) + '&sz=w80';
  const tagOf = (nhom) => String(nhom || '').split('/').filter(Boolean).pop() || '';
  function tagStyle(t) { let h = 0; for (const c of t) h = (h * 31 + c.charCodeAt(0)) % 360; return 'background:hsl(' + h + ' 62% 82%);color:hsl(' + h + ' 55% 22%)'; }
  const oneLine = (t) => String(t || '').replace(/\s+/g, ' ').trim();
  // CHÚ GIẢI MÃ VIẾT TẮT (Duyên yêu cầu 2026-12-09, ảnh mẫu "MÃ VIẾT TẮT"): hiện NGAY DƯỚI dòng "Mẫu trả lời nhanh" để sale tìm đúng mã theo giai đoạn chăm khách.
  // Đổi tên/thêm mã: sửa mảng này (mã = tiền tố trong ký tự tắt, vd 1TCchung5 → TC).
  const LEGEND = [['TC', 'Tiếp cận', '#3b6fb6'], ['TV', 'Tư vấn', '#1f9e8f'], ['BG', 'Báo giá', '#f08a24'], ['XL', 'Xử lý từ chối', '#d94545'],
    ['C', 'Chốt', '#3aa655'], ['G', 'Giục chuyển khoản (có STK)', '#8e5bc2'], ['HD', 'Hướng dẫn đo size', '#3f51b5'], ['CS', 'Chăm sóc sau mua', '#e0707a']];
  // ---------- LỌC BẢNG (Duyên yêu cầu 2026-12-09): bấm mã (XL…) / tên sale / thư mục sản phẩm / gõ tìm nội dung ----------
  // Ký tự tắt = [số sale][MÃ viết hoa][chữ thường…] vd 1TCchung5 = sale 1 + TC; 2CTeam → C (mã dài nhất khớp tiền tố trong dãy chữ HOA). Không theo quy ước (vd "ch") → không có mã/sale.
  const CODES = LEGEND.map((k) => k[0]).sort((a, b) => b.length - a.length);
  // Ký tự tắt = [mã sale][MÃ HOA][chữ thường…]: mã sale là SỐ đứng đầu (1TCchung5) HOẶC mã CHỮ thường do sale tự thêm (haTCchao → sale "ha", mã TC; sau mã chữ phải là chữ HOA để không nhầm với ký tự tắt thường như "hang").
  // 2026-12-19 (Duyên: "ngoài số thì mình gán mã cho nhân viên cũng được, ví dụ NA"): admin gán mã CHỮ HOA (NA, NHA…) ở CRM → khớp ngay đầu ký tự tắt (NATCchung = sale NA + TC), không cần chữ HOA kế tiếp vì mã HOA đã là chủ ý.
  // Mã chữ thường (tự thêm trên máy, vd ha) giữ luật cũ: sau mã phải là chữ HOA để không nhầm "hang…".
  const letterSaleIds = () => Object.keys(Object.assign({}, mySale, saleMap)).filter((k) => /^[A-Za-z]+$/.test(k)).sort((a, b) => b.length - a.length);
  function parseAbbr(abbr) {
    abbr = String(abbr || ''); let sale = '', rest = abbr; const m = /^(\d+)/.exec(abbr);
    if (m) { sale = m[1]; rest = abbr.slice(m[1].length); }
    else { const lid = letterSaleIds().find((id) => abbr.startsWith(id) && (id === id.toUpperCase() || /^[A-Z]/.test(abbr.slice(id.length)))); if (lid) { sale = lid; rest = abbr.slice(lid.length); } }
    const run = /^[A-Z]*/.exec(rest)[0]; return { sale: sale, code: CODES.find((c) => run.startsWith(c)) || '' };
  }
  const topFolder = (nhom) => String(nhom || '').split('/').filter(Boolean)[0] || '';
  const fltActive = () => !!(qflt.code || qflt.sale || qflt.folder || qflt.q.trim());
  const snipText = (s) => fold([s.abbr, s.keyword, s.nhom].concat(s.options || []).join(' '));
  // Đang lọc → tìm trong TOÀN kho (bỏ chữ đã gõ sau \); không lọc → giữ kết quả theo chữ gõ như cũ. Các điều kiện AND với nhau; tìm nội dung bỏ dấu/hoa thường, mỗi từ phải có mặt.
  function filterHits(st) {
    if (!fltActive()) return st.hits;
    const toks = fold(qflt.q).split(/\s+/).filter(Boolean);
    return snippets.filter((s) => {
      const p = parseAbbr(s.abbr);
      if (qflt.code && p.code !== qflt.code) return false;
      if (qflt.sale && p.sale && p.sale !== qflt.sale) return false;   // 2026-12-09: chip Sale = mẫu CỦA sale đó + mẫu CHUNG cả team (ký tự tắt không có số sale đứng đầu); chỉ loại mẫu đánh số của sale KHÁC
      if (qflt.folder) { const n = String(s.nhom || ''); if (n !== qflt.folder && !n.startsWith(qflt.folder + '/')) return false; }
      if (toks.length) { const t = snipText(s); if (!toks.every((w) => t.includes(w))) return false; }
      return true;
    });
  }
  const chip = (f, v, inner, title) => '<span class="lg" data-f="' + f + '" data-v="' + esc(v) + '" title="' + esc(title || '') + '">' + inner + '</span>';
  const legendHtml = () => '<div class="qk">' + LEGEND.map((k) => chip('code', k[0], '<b style="background:' + k[2] + '">' + esc(k[0]) + '</b>' + esc(k[1]), k[0] + ' — ' + k[1] + ' (bấm để lọc)')).join('') + '</div>';
  const opt = (v, l, sel) => '<option value="' + esc(v) + '"' + (sel ? ' selected' : '') + '>' + esc(l) + '</option>';
  const isMine = (id) => id in mySale && !(id in saleMap);
  function saleList() {   // [[mã, tên]]: sale gốc/admin gán trước (số tăng dần), rồi tên sale tự thêm
    const all = Object.assign({}, mySale, saleMap), srt = (a, b) => { const na = /^\d+$/.test(a), nb = /^\d+$/.test(b); return na && nb ? (+a - +b) : na ? -1 : nb ? 1 : a.localeCompare(b); };   // số tăng dần trước, mã chữ A–Z sau
    return Object.keys(saleMap).sort(srt).concat(Object.keys(mySale).filter((k) => !(k in saleMap)).sort(srt)).map((id) => [id, all[id]]);
  }
  const saleOptsHtml = () => { const l = saleList(); return opt('', 'Tất cả sale', !qflt.sale) + l.map((x) => opt(x[0], x[0] + ' · ' + x[1] + (isMine(x[0]) ? ' (của tôi)' : ''), qflt.sale === x[0])).join('') + (qflt.sale && !l.some((x) => x[0] === qflt.sale) ? opt(qflt.sale, qflt.sale, true) : '') + opt('__add', '➕ Thêm tên của mình…', false); };
  // Thư mục TƯƠNG ỨNG với sale + mã đang chọn: chỉ liệt kê thư mục (cấp 1) có mẫu của sale đó + mẫu chung cả team (đúng điều kiện lọc), kèm số mẫu.
  function folderList() {
    const m = new Map();
    snippets.forEach((x) => { const p = parseAbbr(x.abbr); if (qflt.code && p.code !== qflt.code) return; if (qflt.sale && p.sale && p.sale !== qflt.sale) return; const f = topFolder(x.nhom); if (f) m.set(f, (m.get(f) || 0) + 1); });
    return [...m].sort((a, b) => a[0].localeCompare(b[0], 'vi'));
  }
  const folderOptsHtml = () => { const l = folderList(); return opt('', 'Tất cả thư mục', !qflt.folder) + l.map((x) => opt(x[0], x[0] + ' (' + x[1] + ')', qflt.folder === x[0])).join('') + (qflt.folder && !l.some((x) => x[0] === qflt.folder) ? opt(qflt.folder, qflt.folder, true) : ''); };
  function filterBarHtml() {
    const hasFolders = snippets.some((x) => topFolder(x.nhom));
    return '<div class="qf"><span class="lb">Sale</span><select class="qsel" data-f="sale" title="Lọc theo sale (mẫu của sale đó + mẫu chung cả team). Chọn ➕ để thêm tên của mình kèm mã số hoặc chữ">' + saleOptsHtml() + '</select><span class="lg dl" data-f="delsale" data-v="" style="display:' + (isMine(qflt.sale) ? '' : 'none') + '" title="Xoá tên bạn đã thêm (các mẫu không bị xoá)">🗑 Xoá tên này</span></div>' +
      (hasFolders ? '<div class="qf"><span class="lb">Thư mục</span><select class="qsel" data-f="folder" title="Thư mục sản phẩm — chỉ hiện thư mục có mẫu của sale/mã đang chọn">' + folderOptsHtml() + '</select><span class="lg rn" data-f="rename" data-v="" style="display:none" title="Đổi tên thư mục đang chọn — chỉ áp dụng cho BẢN RIÊNG của bạn">✏️ Đổi tên</span></div>' : '') +
      '<div class="qw"><input class="qs" type="search" placeholder="🔍 Tìm trong nội dung mẫu (vd: kim túi)" value="' + esc(qflt.q) + '" autocomplete="off" spellcheck="false"><span class="qn"></span><a data-f="clear" data-v="">✕ Bỏ lọc</a></div>';
  }
  function listHtml(st) {
    const more = st.all.length - st.rows.length;
    return st.rows.length ? st.rows.map((s, i) => rowHtml(s, i, st.name)).join('') + (more > 0 ? '<div class="qm">…còn ' + more + ' mục nữa — gõ thêm hoặc lọc thêm</div>' : '') : '<div class="qe">Không có viết tắt nào khớp · <a data-new="1">➕ Thêm viết tắt mới</a></div>';
  }
  function applyFilter(st) {
    st.all = filterHits(st); st.rows = st.all.slice(0, ROWS_MAX); st.idx = 0;
    qbox.querySelectorAll('[data-f]').forEach((e) => { const f = e.dataset.f; if (e.tagName === 'SELECT') return; if (f === 'delsale') e.style.display = isMine(qflt.sale) ? '' : 'none'; else if (f === 'clear') e.style.display = fltActive() ? '' : 'none'; else if (f === 'rename') e.style.display = qflt.folder ? '' : 'none'; else e.classList.toggle('on', qflt[f] === e.dataset.v); });
    const ss = qbox.querySelector('select[data-f="sale"]'); if (ss) ss.innerHTML = saleOptsHtml();
    const fs = qbox.querySelector('select[data-f="folder"]'); if (fs) fs.innerHTML = folderOptsHtml();   // thư mục tương ứng với sale/mã vừa chọn
    const n = qbox.querySelector('.qn'); if (n) n.textContent = fltActive() ? st.all.length + ' mẫu' : '';
    const l = qbox.querySelector('.ql'); if (l) { l.innerHTML = listHtml(st); l.scrollTop = 0; }
    wireThumbs(); setRow(0, false);
  }
  function setFlt(f, v) {
    const st = state; if (!st || !st.table) return;
    if (f === 'rename') return renameFolder(qflt.folder);
    if (f === 'delsale') return delMySale();
    if (f === 'clear') { qflt = { code: '', sale: '', folder: '', q: '' }; const i = qbox.querySelector('.qs'); if (i) i.value = ''; }
    else qflt[f] = qflt[f] === v ? '' : v;
    fixFolder(); qfltQ = st.q; applyFilter(st);
  }
  function fixFolder() { if (qflt.folder && !folderList().some((x) => x[0] === qflt.folder)) qflt.folder = ''; }   // đổi sale/mã → thư mục đang chọn không còn mẫu thì bỏ chọn
  function setSel(f, v) {   // dropdown Sale / Thư mục
    const st = state; if (!st || !st.table) return;
    if (f === 'sale' && v === '__add') return addMySale();
    if (f !== 'sale' && f !== 'folder') return;
    qflt[f] = v; if (f === 'sale') fixFolder(); qfltQ = st.q; applyFilter(st);
  }
  const saveMySale = () => safe(() => chrome.storage.local.set({ vtMySale: mySale }));
  function addMySale() {   // ➕ Thêm tên của mình: tên + mã SỐ (vd 7) hoặc CHỮ thường không dấu (vd ha); chỉ lưu trên máy này
    const st = state; if (!st || !st.table) return;
    const back = () => { applyFilter(st); };   // hủy → dropdown về lựa chọn cũ
    const name = String(prompt('Tên của bạn (vd: Hạnh):', '') || '').replace(/\s+/g, ' ').trim().slice(0, 30);
    if (!name) return back();
    const used = new Set(Object.keys(Object.assign({}, mySale, saleMap))); let next = 1; while (used.has(String(next))) next++;
    const raw = prompt('Mã của bạn: SỐ (vd ' + next + ') hoặc CHỮ thường không dấu (vd ha).\nKý tự tắt của bạn bắt đầu bằng mã này, vd ' + next + 'TCchao hoặc haTCchao.', String(next));
    if (raw == null) return back();
    const id = fold(raw).replace(/\s+/g, '');
    if (!MYSALE_ID.test(id)) { alert('Mã chỉ gồm SỐ (tối đa 3 chữ số) hoặc CHỮ không dấu (tối đa 6 chữ). Chưa lưu.'); return back(); }
    if (id in saleMap) { alert('Mã "' + id + '" đã là của ' + saleMap[id] + ' (admin gán). Chọn mã khác.'); return back(); }
    if (!(id in mySale) && Object.keys(mySale).length >= MYSALE_MAX) { alert('Tối đa ' + MYSALE_MAX + ' tên. Hãy xoá bớt tên cũ (chọn tên đó rồi bấm 🗑).'); return back(); }
    mySale[id] = name; saveMySale(); qflt.sale = id; fixFolder(); qfltQ = st.q; applyFilter(st); toast('Đã thêm sale "' + name + '" mã ' + id + ' — đặt ký tự tắt bắt đầu bằng ' + id);
  }
  function delMySale() {
    const st = state, id = qflt.sale; if (!st || !st.table || !isMine(id)) return;
    if (!confirm('Xoá tên "' + mySale[id] + '" (mã ' + id + ') khỏi danh sách sale của bạn? Các mẫu viết tắt KHÔNG bị xoá.')) return;
    delete mySale[id]; saveMySale(); qflt.sale = ''; fixFolder(); qfltQ = st.q; applyFilter(st);
  }
  function tableUi(root) {
    const css = document.createElement('style');
    css.textContent = '.q{position:fixed;display:none;flex-direction:column;width:min(760px,96vw);max-height:min(480px,72vh);background:#fff;color:#111;border:1px solid #ccc;border-radius:12px;box-shadow:0 6px 28px #0004;font:14px system-ui;overflow:hidden}' +
      '.q .qh{display:flex;justify-content:space-between;gap:12px;padding:8px 14px;font-size:12px;color:#666;border-bottom:1px solid #eee}.q .qh a{color:#1a73e8;cursor:pointer}.q .qh b{color:#1a50c8;font-size:13px}' +
      '.q .qc,.q .r{display:grid;grid-template-columns:44px 150px 130px 1fr 34px;align-items:center;gap:8px;padding:0 14px}.q .qc{font-weight:700;font-size:12.5px;color:#444;padding-top:6px;padding-bottom:6px;border-bottom:1px solid #eee}' +
      '.q .qk span.lg,.q .qf span.lg{cursor:pointer;border-radius:6px;padding:1px 4px}.q .qk span.lg:hover,.q .qf span.lg:hover{background:#e8f0fe}.q .qk span.lg.on,.q .qf span.lg.on{background:#1a73e8;color:#fff}' +
      '.q .qf{flex:none;display:flex;align-items:center;gap:6px;padding:5px 14px;border-bottom:1px solid #eee;overflow-x:auto;white-space:nowrap;font-size:12px}.q .qf .lb{flex:none;color:#888;font-weight:700}.q .qf span.lg{flex:none;display:inline-flex;align-items:center;gap:5px;border:1px solid #ddd}.q .qf span.lg b{background:#e0e0e0;color:#333;border-radius:5px;padding:0 5px;font-size:11px}.q .qf span.lg.on b{background:#fff3;color:#fff}' +
      '.q .qw{flex:none;display:flex;align-items:center;gap:10px;padding:6px 14px;border-bottom:1px solid #eee}.q .qs{flex:1;min-width:0;font:13px system-ui;padding:6px 10px;border:1px solid #bbb;border-radius:8px;background:#fff;color:#111;outline:none}.q .qs:focus{border-color:#1a73e8}.q .qn{flex:none;font-size:12px;color:#666}.q .qw a{flex:none;display:none;font-size:12px;color:#1a73e8;cursor:pointer}' +
      '.q .qk{flex:none;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px 10px;padding:7px 14px;border-bottom:1px solid #eee;background:#fafbfc}.q .qk span{display:flex;align-items:center;gap:6px;min-width:0;font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.q .qk b{flex:none;min-width:24px;padding:1px 6px;border-radius:5px;color:#fff;font-size:11px;text-align:center}' +
      '@media(max-width:560px){.q .qk{grid-template-columns:repeat(2,minmax(0,1fr))}}' +
      '.q .ql{overflow-y:auto;flex:1}.q .r{min-height:42px;cursor:pointer;border-bottom:1px solid #f0f0f0}.q .r.a,.q .r:hover{background:#e8f0fe}' +
      '.q .n{color:#666}.q .ab{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.q .tp i{font-style:normal;font-size:12px;font-weight:600;border-radius:12px;padding:2px 10px;display:inline-block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;vertical-align:middle}' +
      '.q .ms{display:flex;align-items:center;gap:8px;min-width:0}.q .ms span.tx{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}' +
      '.q .im{position:relative;flex:none;width:30px;height:30px;border-radius:6px;overflow:hidden;background:#d8dbe2;font-size:13px;text-align:center;line-height:30px}.q .im img{width:100%;height:100%;object-fit:cover;display:block}.q .im b{position:absolute;right:0;bottom:0;background:#000b;color:#fff;font-size:10px;line-height:1;padding:2px 3px;border-radius:5px 0 0 0}' +
      '.q .ed button{all:unset;cursor:pointer;width:28px;height:28px;line-height:28px;text-align:center;border-radius:6px;font-size:14px}.q .ed button:hover{background:#d2e3fc}' +
      '.q .qm{padding:7px 14px;font-size:12px;color:#888;text-align:center}.q .qe{padding:14px;color:#888;text-align:center}.q .qe a{color:#1a73e8;cursor:pointer}' +
      '.qt{position:fixed;display:none;width:300px;max-height:60vh;overflow:hidden;background:#1f2430;color:#fff;border-radius:10px;padding:12px 14px;font:14px/1.45 system-ui;white-space:pre-wrap;word-break:break-word;box-shadow:0 6px 24px #0006;pointer-events:none}' +
      '@media(prefers-color-scheme:dark){.q{background:#222;color:#eee;border-color:#444}.q .qh,.q .qc{border-color:#333;color:#aaa}.q .qk{border-color:#333;background:#2a2a2a}.q .qf,.q .qw{border-color:#333}.q .qs{background:#1b1b1b;color:#eee;border-color:#555}.q .qk span.lg:hover,.q .qf span.lg:hover{background:#2b3a55}.q .qf span.lg{border-color:#444}.q .qf span.lg b{background:#444;color:#eee}.q .r{border-color:#2d2d2d}.q .r.a,.q .r:hover{background:#2b3a55}.q .n{color:#999}}';
    css.textContent += '.q .qf select.qsel{flex:0 1 auto;min-width:0;max-width:300px;font:12px system-ui;padding:3px 8px;border:1px solid #bbb;border-radius:6px;background:#fff;color:#111;cursor:pointer}.q .qf select.qsel:focus{border-color:#1a73e8;outline:none}.q .qf span.lg.dl{color:#d93025}' +
      '@media(prefers-color-scheme:dark){.q .qf select.qsel{background:#1b1b1b;color:#eee;border-color:#555}}';
    root.appendChild(css);
    qbox = document.createElement('div'); qbox.className = 'q'; root.appendChild(qbox);
    qtip = document.createElement('div'); qtip.className = 'qt'; root.appendChild(qtip);
    qbox.addEventListener('mousedown', (e) => {
      if (e.target.classList && e.target.classList.contains('qs')) return;   // ô tìm nội dung: cho nhận con trỏ để gõ
      if (e.target.closest && e.target.closest('select.qsel')) return;   // dropdown Sale/Thư mục: để trình duyệt tự mở
      e.preventDefault();   // giữ con trỏ trong ô chat
      const fl = e.target.closest ? e.target.closest('[data-f]') : null;
      if (fl) { setFlt(fl.dataset.f, fl.dataset.v); return; }
      if (e.target.closest && e.target.closest('[data-new]')) { openNew(state && !fltActive() ? state.q : ''); return; }   // ➕ Thêm viết tắt (điền sẵn chữ đang gõ sau \ nếu chưa lọc)
      const ed = e.target.closest ? e.target.closest('[data-ed]') : null;
      if (ed) { const sn = state && state.rows && state.rows[+ed.dataset.ed]; if (sn) openEditor(sn); return; }
      const r = e.target.closest ? e.target.closest('.r') : null;
      if (r) chooseRow(+r.dataset.i); else if (e.target.id === 'pk') pick(); else if (e.target.id === 'pkm' && state && state.rows && state.rows[state.idx]) openPicker({ ...state, hits: [state.rows[state.idx]] });
    });
    qbox.addEventListener('change', (e) => { const t = e.target; if (t.classList && t.classList.contains('qsel') && state && state.table) setSel(t.dataset.f, t.value); });
    qbox.addEventListener('input', (e) => { if (e.target.classList && e.target.classList.contains('qs') && state && state.table) { qflt.q = e.target.value; qfltQ = state.q; applyFilter(state); } });
    ['keydown', 'keyup', 'keypress'].forEach((t) => qbox.addEventListener(t, (e) => { if (e.target.classList && (e.target.classList.contains('qs') || e.target.classList.contains('qsel'))) e.stopPropagation(); }));   // gõ trong ô tìm không lọt ra phím tắt của trang
    qbox.addEventListener('mouseover', (e) => { const r = e.target.closest ? e.target.closest('.r') : null; if (r && state && state.table && +r.dataset.i !== state.idx) setRow(+r.dataset.i, false); });
  }
  function rowHtml(s, i, name) {
    const imgs = Array.isArray(s.images) ? s.images : [], aud = Array.isArray(s.audios) ? s.audios.length : 0, tg = tagOf(s.nhom);
    const th = imgs.length ? '<span class="im"><img src="' + esc(thumbUrl(imgs[0].id)) + '" data-id="' + esc(imgs[0].id) + '" data-nm="' + esc(imgs[0].name || '') + '" alt="" referrerpolicy="no-referrer">' + (imgs.length > 1 ? '<b>+' + imgs.length + '</b>' : '') + '</span>' : '';
    return '<div class="r' + (i ? '' : ' a') + '" data-i="' + i + '"><span class="n">' + (i + 1) + '.</span><span class="ab" title="' + esc(s.abbr) + (s.baseId ? ' — bản riêng của bạn (ghi đè mẫu chung)' : '') + '">' + (s.baseId ? '<span class="mine">★</span>' : '') + esc(s.abbr) + '</span><span class="tp">' + (tg ? '<i style="' + tagStyle(tg) + '">' + esc(tg) + '</i>' : '') + '</span>' +
      '<span class="ms">' + th + (aud ? '<span title="Có ghi âm">🎤</span>' : '') + '<span class="tx">' + esc(oneLine(resolve((s.options && s.options[0]) || '', name))) + (s.options && s.options.length > 1 ? ' (+' + (s.options.length - 1) + ' nội dung)' : '') + '</span></span><span class="ed"><button type="button" data-ed="' + i + '" title="Sửa mẫu này">✏️</button></span></div>';
  }
  // Ảnh nhỏ ở bảng: Drive thumbnail cần đăng nhập Google/ảnh công khai nên trên trang Zalo hay lỗi → lỗi thì tải byte qua extension (cùng đường với màn chọn), tối đa IMG_WORKERS ảnh cùng lúc.
  let fbBusy = 0; const fbWait = [];
  function fbNext() { while (fbBusy < IMG_WORKERS && fbWait.length) { const job = fbWait.shift(); fbBusy++; job().finally(() => { fbBusy--; fbNext(); }); } }
  function wireThumbs() {
    if (!qbox) return;
    qbox.querySelectorAll('.im img[data-id]').forEach((g) => g.addEventListener('error', () => {
      if (g.dataset.fb) return; g.dataset.fb = '1';
      const id = g.dataset.id; if (imgUrl.has(id)) { g.src = imgUrl.get(id); return; }
      fbWait.push(() => getImageFile({ id, name: g.dataset.nm }).then((f) => { const u = imgUrl.get(id) || URL.createObjectURL(f); imgUrl.set(id, u); if (g.isConnected) g.src = u; }, () => { if (g.isConnected) g.remove(); }));
      fbNext();
    }));
  }
  function showTable(st) {
    ui(); state = st; st.table = true; st.idx = 0;
    if (box) box.style.display = 'none'; if (pbox) pbox.style.display = 'none';
    if (qfltQ !== st.q) qflt = { code: '', sale: '', folder: '', q: '' };   // gõ chữ mới sau \ → bỏ lọc cũ, chữ gõ quyết định
    st.all = filterHits(st); st.rows = st.all.slice(0, ROWS_MAX);
    const left = st.uses ? (st.name ? 'Khách: <b>' + esc(given(st.name)) + '</b> ' : 'Chưa thấy tên khách ') + '<a id="pk">✎ chọn tên</a>' : 'Gõ thêm để lọc · Tab chèn · ↑↓ · Esc';
    qbox.innerHTML = '<div class="qh"><span>' + left + '</span><span><a data-new="1" title="Tạo viết tắt riêng ngay tại đây, không cần mở CRM">➕ Thêm viết tắt</a> · <a id="pkm">🗂 Chọn nhiều + ảnh</a> · <b>Mẫu trả lời nhanh</b></span></div>' + legendHtml() + filterBarHtml() +
      '<div class="qc"><span>STT</span><span>Ký tự tắt</span><span>Chủ đề</span><span>Tin nhắn</span><span></span></div><div class="ql"></div>';
    qbox.style.display = 'flex';
    applyFilter(st);
    const r = st.el.getBoundingClientRect();
    qbox.style.left = Math.max(8, Math.min(r.left, innerWidth - qbox.offsetWidth - 8)) + 'px';
    if (r.top > 260) { qbox.style.top = 'auto'; qbox.style.bottom = (innerHeight - r.top + 8) + 'px'; qbox.style.maxHeight = Math.min(480, r.top - 16) + 'px'; }
    else { qbox.style.bottom = 'auto'; qbox.style.top = (r.bottom + 8) + 'px'; qbox.style.maxHeight = Math.min(480, innerHeight - r.bottom - 16) + 'px'; }
    setRow(0, false);
  }
  function setRow(i, scroll) {
    const st = state; if (!st || !st.table || !st.rows.length) { if (qtip) qtip.style.display = 'none'; return; }
    const n = st.rows.length; st.idx = (i + n) % n;
    let act = null;
    qbox.querySelectorAll('.r').forEach((e, k) => { const on = k === st.idx; e.classList.toggle('a', on); if (on) act = e; });
    const l = qbox.querySelector('.ql');
    if (act && scroll && l) { if (act.offsetTop < l.scrollTop) l.scrollTop = act.offsetTop; else if (act.offsetTop + act.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = act.offsetTop + act.offsetHeight - l.clientHeight; }
    const s = st.rows[st.idx], full = (s.options || []).map((o) => resolve(o, st.name)).join('\n\n— — —\n\n');
    qtip.textContent = full || '(chỉ có hình)'; qtip.style.display = 'block';
    const qb = qbox.getBoundingClientRect(), ar = act ? act.getBoundingClientRect() : qb;
    if (qb.left > 320) { qtip.style.left = (qb.left - 308) + 'px'; qtip.style.top = Math.max(8, Math.min(ar.top, innerHeight - qtip.offsetHeight - 8)) + 'px'; }
    else { qtip.style.left = Math.max(8, qb.left) + 'px'; qtip.style.top = Math.max(8, qb.top - qtip.offsetHeight - 8) + 'px'; }
  }
  // ---------- SỬA MẪU TRẢ LỜI NHANH (Duyên yêu cầu 2026-12-09) ----------
  // Nút ✏️ ở mỗi dòng bảng \ → hộp sửa chữ của từng nội dung (ảnh/ghi âm giữ nguyên, đổi ở CRM). Lưu qua background (VIETTAT_SAVE):
  //  · mục RIÊNG của CS → lưu ngay; mục CHUNG / mẫu tin CRM → gửi ĐỀ XUẤT cho admin duyệt (admin đã đăng nhập ở Cài đặt extension thì lưu ngay).
  // DÍNH TỪ CẤM → server từ chối (code BANNED) → hộp sửa giữ nguyên chữ đang gõ và báo từ cấm + gợi ý thay; không lưu được cho tới khi sửa sạch.
  const isTeam = (s) => !!(s && (s.scope === 'team' || s.fromTpl));
  function editorUi(root) {
    const css = document.createElement('style');
    css.textContent = '.e{position:fixed;inset:0;z-index:2147483647;display:none;align-items:center;justify-content:center;background:#0006}.e .ec{width:min(580px,94vw);max-height:88vh;overflow:auto;background:#fff;color:#111;border-radius:14px;box-shadow:0 10px 40px #0007;font:14px system-ui;padding:16px 18px}' +
      '.e h3{margin:0 0 4px;font-size:16px}.e .em{font-size:12.5px;color:#555;margin-bottom:10px;line-height:1.45}.e label{display:block;font-size:12px;font-weight:700;color:#444;margin:10px 0 4px}' +
      '.e textarea{width:100%;box-sizing:border-box;min-height:92px;resize:vertical;font:14px/1.45 system-ui;padding:8px 10px;border:1px solid #bbb;border-radius:8px;background:#fff;color:#111}.e textarea.bad{border-color:#d93025;background:#fff5f4}' +
      '.e .er{display:none;margin-top:10px;padding:8px 10px;border-radius:8px;background:#fce8e6;color:#a50e0e;font-size:13px;line-height:1.45}.e .ba{display:flex;justify-content:flex-end;gap:8px;margin-top:14px;position:sticky;bottom:-16px;background:inherit;padding:10px 0 16px;border-top:1px solid #8883}' +
      '.e button{font:inherit;cursor:pointer;border-radius:8px;padding:7px 16px;border:1px solid #1a73e8;background:#fff;color:#1a73e8}.e button.p{background:#1a73e8;color:#fff}.e button:disabled{opacity:.55;cursor:default}' +
      '.e input.fd{width:100%;box-sizing:border-box;font:14px system-ui;padding:8px 10px;border:1px solid #bbb;border-radius:8px;background:#fff;color:#111}.e .ba{flex-wrap:wrap}.e .rv{margin-right:auto;font-size:12.5px;padding:7px 10px;border-color:#bbb;color:#555}.q .mine{display:inline-block;margin-right:4px;color:#e08a00;font-size:12px}' +
      '@media(prefers-color-scheme:dark){.e .ec{background:#222;color:#eee}.e .em,.e label{color:#bbb}.e textarea,.e input.fd{background:#1b1b1b;color:#eee;border-color:#555}.e textarea.bad{background:#3a1f1f}.e button{background:#222}.e button.p{background:#1a73e8}}';
    css.textContent += '.e .at{display:flex;align-items:center;gap:6px;font-size:12px;margin-top:4px}.e .at span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.e .at button{padding:2px 8px}';
    root.appendChild(css);
    ebox = document.createElement('div'); ebox.className = 'e'; root.appendChild(ebox);
    ['keydown', 'keyup', 'keypress'].forEach((t) => ebox.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') closeEditor(); }));
    ebox.addEventListener('mousedown', (e) => e.stopPropagation());
    ebox.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button') : null; if (!b) return;
      if (b.dataset.a === 'x') closeEditor(); else if (b.dataset.a === 'ok') (estate && estate.isNew ? saveNew() : saveEditor('me')); else if (b.dataset.a === 'more') addOpt(); else if (b.dataset.a === 'team') saveEditor(estate && estate.admin ? 'team' : 'both'); else if (b.dataset.a === 'revert') revertEditor();
      else if (b.dataset.a === 'nf-child') askFolder(true); else if (b.dataset.a === 'nf-root') askFolder(false);
      else if (b.dataset.a === 'pick-img') { const i = ebox.querySelector('input[data-r="imgf"]'); if (i) i.click(); } else if (b.dataset.a === 'pick-aud') { const i = ebox.querySelector('input[data-r="audf"]'); if (i) i.click(); }
      else if (b.dataset.a === 'rm-img' || b.dataset.a === 'rm-aud') { const E = estate; if (E && !E.up) { (b.dataset.a === 'rm-img' ? E.imgs : E.auds).splice(+b.dataset.i, 1); renderAtt(E); } }
    });
    ebox.addEventListener('change', (e) => { const t = e.target; if (!t || !t.dataset || !estate || !estate.isNew) return; if (t.dataset.r === 'imgf' || t.dataset.r === 'audf') { const files = Array.prototype.slice.call(t.files || []); t.value = ''; attachFiles(estate, files, t.dataset.r === 'imgf' ? 'img' : 'aud'); } });
  }
  function closeEditor() { estate = null; if (ebox) { ebox.style.display = 'none'; ebox.innerHTML = ''; } }
  // Quy ước (Duyên 2026-12-09): sale sửa = bản RIÊNG của sale (chỉ mình thấy, mẫu gốc team giữ nguyên với người khác); muốn cả team dùng → gửi admin duyệt (admin đã đăng nhập: áp dụng ngay).
  function editNote(s, admin) {
    if (!isTeam(s)) return 'Mục <b>riêng của bạn</b> — lưu xong dùng ngay.' + (s.baseId ? ' Đây là bản riêng ghi đè mẫu chung của team.' : '');
    const mine = s.baseId ? ' Đây là <b>bản riêng</b> của bạn ghi đè mẫu chung.' : '';
    return admin
      ? 'Mục <b>chung cả team</b>.' + mine + ' <b>Lưu cho riêng tôi</b>: chỉ bạn thấy. <b>Áp dụng cho cả team</b>: bạn đang đăng nhập admin nên áp dụng ngay cho cả team.'
      : 'Mục <b>chung cả team</b>.' + mine + ' <b>Lưu cho riêng tôi</b>: chỉ bạn thấy bản sửa này, người khác vẫn dùng bản gốc. <b>Lưu riêng + gửi admin duyệt</b>: thêm đề xuất cho cả team; admin duyệt xong cả team mới thấy bản mới (bản riêng của bạn tự bỏ).';
  }
  // Danh sách thư mục có sẵn (cả các cấp cha) để gợi ý khi gõ ô "Thư mục / chủ đề".
  function folderPaths() {
    const set = new Set();
    snippets.forEach((x) => { const parts = String(x.nhom || '').split('/').filter(Boolean); for (let i = 1; i <= parts.length; i++) set.add(parts.slice(0, i).join('/')); });
    return [...set].sort((a, b) => a.localeCompare(b, 'vi'));
  }
  // Giống server (_vtNhom_): tách theo / \ >, bỏ khoảng trắng thừa, tối đa 3 cấp, 100 ký tự.
  const normNhom = (t) => String(t == null ? '' : t).split(/[\/\\>]+/).map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean).slice(0, 3).join('/').slice(0, 100);
  // ---------- ZALO AI: lệnh "nền" chạy thẳng tới GAS ----------
  const NO_BY = 'Chưa biết bạn là ai — chọn Tên CS trong panel Zalo AI rồi thử lại.';
  async function zaiCtx() { const l = await sget('local', { ome_gas_url: '', ome_current_cs: '', ome_ext_key: '' }); return { url: l.ome_gas_url || DEFAULT_GAS_URL, by: String(l.ome_current_cs || '').trim(), ek: l.ome_ext_key || '11223344' }; }
  async function zaiPost(c, body) {
    const res = await fetch(c.url, { method: 'POST', body: JSON.stringify(Object.assign({ src: 'zalo', ek: c.ek }, body)), headers: { 'Content-Type': 'text/plain' } });
    const d = await res.json(); if (d && d.error) throw new Error(d.error); return d;
  }
  async function zaiSave(p) {
    p = p || {}; const c = await zaiCtx(), by = c.by;
    const options = (Array.isArray(p.options) ? p.options : []).map((x) => String(x == null ? '' : x));
    if (!options.some((x) => x.trim())) throw new Error('Nội dung không được để trống.');
    const base = { abbr: String(p.abbr || ''), keyword: String(p.keyword || ''), options };
    const imgs = Array.isArray(p.images) ? p.images : [], auds = Array.isArray(p.audios) ? p.audios : [];
    if (!(p.scope === 'team' || !!p.fromTpl)) {   // mục RIÊNG: lưu ngay
      if (!by) throw new Error(NO_BY);
      await zaiPost(c, { action: 'saveVietTat', by, snippet: Object.assign({}, base, { id: String(p.id || ''), nhom: String(p.nhom || ''), scope: 'me', images: imgs, audios: auds }) });
      return { mode: 'saved' };
    }
    const as = p.as === 'me' || p.as === 'both' ? p.as : 'team';   // Zalo không có admin đăng nhập: 'team' = ĐỀ XUẤT
    if (!by) throw new Error(NO_BY);
    if (as === 'me' || as === 'both') {
      await zaiPost(c, { action: 'saveVietTat', by, snippet: Object.assign({}, base, { id: '', baseId: String(p.id || ''), nhom: String(p.nhom || ''), scope: 'me', images: imgs, audios: auds }) });
      if (as === 'me') return { mode: 'saved-me' };
    }
    const proposal = Object.assign({ action: 'vietTatPropose', targetId: String(p.id || '') }, base, p.nhom !== undefined ? { nhom: String(p.nhom || '') } : {}, { baseUpdatedAt: String(p.updatedAt || ''), by });
    try { await zaiPost(c, proposal); }
    catch (e) { if (as === 'both') return { mode: 'saved-me', note: 'chưa gửi được đề xuất: ' + String((e && e.message) || e) }; throw e; }
    return { mode: as === 'both' ? 'saved-me-proposed' : 'proposed' };
  }
  async function zaiUpload(p) {   // tải ảnh / ghi âm lên Drive (VIETTAT_UPLOAD) — như handleUploadVietTat ở pancake-background.js
    p = p || {}; const c = await zaiCtx(); if (!c.by) throw new Error(NO_BY); if (!p.base64) throw new Error('Tệp rỗng.');
    const d = await zaiPost(c, { action: p.kind === 'img' ? 'vietTatUploadImage' : 'vietTatUploadAudio', by: c.by, name: String(p.name || ''), mimeType: String(p.mimeType || ''), base64: String(p.base64) });
    if (!d || !d.id) throw new Error((d && d.error) || 'tải lên thất bại'); return { id: d.id, name: d.name || String(p.name || '') };
  }
  async function zaiDelete(p) {
    const c = await zaiCtx(), id = String((p && p.id) || '');
    if (!c.by) throw new Error(NO_BY);
    if (!/^vt_/.test(id)) throw new Error('Chỉ bỏ được bản riêng của bạn.');
    await zaiPost(c, { action: 'deleteVietTat', by: c.by, id }); return { mode: 'deleted' };
  }
  function zaiBg(msg, cb) {   // thay chrome.runtime.sendMessage của Zalo (cùng dạng trả lời { ok, data | error })
    const t = msg && msg.type;
    const run = t === 'VIETTAT_SAVE' ? zaiSave(msg.payload) : t === 'VIETTAT_UPLOAD' ? zaiUpload(msg.payload) : t === 'VIETTAT_DELETE' ? zaiDelete(msg.payload) : t === 'APPROVER_STATUS' ? Promise.resolve({ loggedIn: false }) : Promise.reject(new Error('Lệnh không hỗ trợ ở Zalo AI'));
    run.then((data) => cb({ ok: true, data }), (e) => cb({ ok: false, error: String((e && e.message) || e) }));
  }

  function openEditor(s) {
    ui(); hide();
    const opts = Array.isArray(s.options) && s.options.length ? s.options : [''], team = isTeam(s);
    estate = { s, busy: false, admin: false };
    ebox.innerHTML = '<div class="ec"><h3>✏️ Sửa mẫu: ' + esc(s.abbr) + '</h3><div class="em" data-r="note">' + editNote(s, false) + '</div>' +
      opts.map((o, i) => '<label>Nội dung ' + (opts.length > 1 ? (i + 1) : '') + '</label><textarea data-i="' + i + '" spellcheck="false">' + esc(o) + '</textarea>').join('') +
      '<label>Thư mục / chủ đề</label><input class="fd" data-r="nhom" list="vt-folders" value="' + esc(s.nhom || '') + '" placeholder="vd: Túi tiền/Cổ — gõ tên mới = tạo thư mục mới" spellcheck="false" autocomplete="off"><datalist id="vt-folders">' + folderPaths().map((f) => '<option value="' + esc(f) + '">').join('') + '</datalist>' +
      '<div class="em" style="margin:8px 0 0">Chủ đề = phần cuối của đường dẫn (Túi tiền/<b>Cổ</b>). Tối đa 3 cấp; để trống = ra thư mục gốc. Giữ nguyên các biến như {tên}, {ngày}. Ảnh / ghi âm đính kèm giữ nguyên (muốn đổi thì vào CRM → Viết tắt). Dính <b>từ cấm</b> thì không lưu được.</div>' +
      '<div class="er" data-r="err"></div><div class="ba">' + (s.baseId ? '<button type="button" class="rv" data-a="revert" title="Xoá bản riêng, dùng lại bản chung của team">↩ Dùng lại bản chung</button>' : '') + '<button type="button" data-a="x">Hủy</button>' +
      (team ? '<button type="button" class="p" data-a="ok">Lưu cho riêng tôi</button><button type="button" data-a="team" data-r="teambtn">Lưu riêng + gửi admin duyệt</button>' : '<button type="button" class="p" data-a="ok">Lưu</button>') + '</div></div>';
    ebox.style.display = 'flex';
    if (team) safe(() => zaiBg({ type: 'APPROVER_STATUS' }, (r) => {
      if (chrome.runtime.lastError || !estate || estate.s !== s) return;
      if (r && r.ok && r.data && r.data.loggedIn) {
        estate.admin = true;
        const n = ebox.querySelector('[data-r="note"]'); if (n) n.innerHTML = editNote(s, true);
        const b = ebox.querySelector('[data-r="teambtn"]'); if (b) b.textContent = 'Áp dụng cho cả team';
      }
    }));
    const t0 = ebox.querySelector('textarea'); if (t0) { t0.focus(); t0.setSelectionRange(t0.value.length, t0.value.length); }
  }
  // ---------- THÊM VIẾT TẮT MỚI NGAY TỪ BẢNG \ (Duyên yêu cầu 2026-12-15) ----------
  // Nút "➕ Thêm viết tắt" ở đầu bảng \ (và ở dòng "Không có viết tắt nào khớp") → hộp tạo mới. LUÔN là mục RIÊNG của CS (scope 'me', id rỗng → server tạo mới qua saveVietTat_;
  // KHÔNG cần sửa GAS). Muốn cả team dùng → admin thêm ở CRM. Ảnh/ghi âm đính kèm thêm ở CRM (hộp này chỉ chữ). Dính từ cấm → server từ chối, giữ nguyên chữ đang gõ.
  const NEW_OPT_MAX = 10;   // = giới hạn server (slice(0,10))
  function openNew(prefill) {
    ui(); hide();
    const pf = String(prefill || '').trim();
    const ab = pf && /^\S{1,30}$/.test(pf) && !snippets.some((s) => String(s.abbr).toLowerCase() === pf.toLowerCase()) ? pf : '';   // chữ đã gõ sau \ mà chưa có mẫu nào trùng hệt → điền sẵn
    estate = { s: { id: '', abbr: ab, keyword: '', nhom: '', scope: 'me', options: [''] }, isNew: true, busy: false, admin: false, imgs: [], auds: [], up: 0 };
    ebox.innerHTML = '<div class="ec"><h3>➕ Thêm viết tắt mới</h3><div class="em">Viết tắt <b>riêng của bạn</b> — lưu xong dùng ngay, chỉ bạn thấy. Muốn cả team dùng thì nhờ admin thêm ở CRM → Viết tắt. Có thể đính kèm <b>ảnh</b> và <b>ghi âm</b> ngay bên dưới.</div>' +
      '<label>Ký tự viết tắt (1 từ, không khoảng trắng, tối đa 30 ký tự)</label><input class="fd" data-r="abbr" value="' + esc(ab) + '" maxlength="30" placeholder="vd: 1TCchung5" spellcheck="false" autocomplete="off">' +
      '<label>Nội dung</label><div data-r="opts"><textarea data-i="0" placeholder="Nội dung sẽ chèn vào ô chat (giữ được biến {tên}, {ngày}…)" spellcheck="false"></textarea></div>' +
      '<button type="button" data-a="more" style="margin-top:8px">+ Thêm nội dung nữa</button>' +
      '<label>Từ khoá (tuỳ chọn, cách nhau dấu phẩy)</label><input class="fd" data-r="kw" placeholder="vd: chào, xin chào" spellcheck="false" autocomplete="off">' +
      '<label>Thư mục / chủ đề (tuỳ chọn)</label><input class="fd" data-r="nhom" list="vt-folders" placeholder="vd: Túi tiền/Cổ — gõ tên mới = tạo thư mục mới" spellcheck="false" autocomplete="off"><datalist id="vt-folders">' + folderPaths().map((f) => '<option value="' + esc(f) + '">').join('') + '</datalist>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px"><button type="button" data-a="nf-child">＋ Thư mục con</button><button type="button" data-a="nf-root">＋ Thư mục mẹ mới</button></div>' +
      '<label>Đính kèm (tuỳ chọn): ảnh, ghi âm</label><div style="display:flex;gap:6px;flex-wrap:wrap"><button type="button" data-a="pick-img">📷 Chọn ảnh</button><button type="button" data-a="pick-aud">🎤 Chọn ghi âm</button></div>' +
      '<input type="file" data-r="imgf" accept="image/*" multiple style="display:none"><input type="file" data-r="audf" accept="audio/*,.m4a,.mp3,.aac,.wav,.ogg,.opus,.amr,.3gp" multiple style="display:none">' +
      '<div data-r="att"></div><div class="em" data-r="attmsg" style="margin:4px 0 0"></div>' +
      '<div class="er" data-r="err"></div><div class="ba"><button type="button" data-a="x">Hủy</button><button type="button" class="p" data-a="ok">Lưu viết tắt</button></div></div>';
    ebox.style.display = 'flex';
    const f0 = ebox.querySelector(ab ? 'textarea' : 'input[data-r="abbr"]'); if (f0) f0.focus();
  }
  // ---- ĐÍNH KÈM ẢNH / GHI ÂM + TẠO THƯ MỤC trong hộp "Thêm viết tắt" (Duyên 2026-12-16). Tải lên qua action CRM sẵn có vietTatUploadImage / vietTatUploadAudio (Drive), lưu id vào mục riêng như ở CRM. ----
  const NEW_IMG_MAX = 20, NEW_AUD_MAX = 10, IMG_SIDE = 1600, IMG_BYTES = 3 * 1024 * 1024, AUD_BYTES = 10 * 1024 * 1024;
  const isImgF = (f) => /^image\//i.test(f.type || '') || /\.(jpe?g|png|gif|webp|bmp|heic|heif)$/i.test(f.name || '');
  const isAudF = (f) => /^audio\//i.test(f.type || '') || /\.(mp3|m4a|aac|wav|ogg|oga|opus|amr|3gp|webm|flac)$/i.test(f.name || '');
  const blobB64 = (b) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => { const t = String(fr.result || ''), k = t.indexOf(','); res(k >= 0 ? t.slice(k + 1) : ''); }; fr.onerror = () => rej(new Error('không đọc được tệp')); fr.readAsDataURL(b); });
  function loadImgEl(file) { return new Promise((res, rej) => { const u = URL.createObjectURL(file), im = new Image(); im.onload = () => { URL.revokeObjectURL(u); res(im); }; im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('không đọc được ảnh')); }; im.src = u; }); }
  async function compressImg(file) {   // cạnh dài ≤1600px, JPEG ~0.82 (như CRM); GIF/HEIC không giải mã được thì gửi nguyên nếu ≤3MB
    const base = String(file.name || 'anh').replace(/\.[A-Za-z0-9]{1,5}$/, '') || 'anh';
    if (/gif/i.test(file.type || '') || /\.gif$/i.test(file.name || '')) { if (file.size > IMG_BYTES) throw new Error('GIF quá lớn (tối đa 3MB)'); return { blob: file, name: file.name || (base + '.gif'), mime: 'image/gif' }; }
    try {
      const im = await loadImgEl(file), w = im.naturalWidth || im.width, h = im.naturalHeight || im.height; if (!w || !h) throw new Error('không đọc được ảnh');
      const k = Math.min(1, IMG_SIDE / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      const blob = await new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('không nén được ảnh'))), 'image/jpeg', 0.82)); c.width = c.height = 0;
      if (blob.size > IMG_BYTES) throw new Error('ảnh vẫn quá lớn sau khi nén');
      return { blob, name: base + '.jpg', mime: 'image/jpeg' };
    } catch (e) { if (/^image\/(jpeg|png|webp)$/i.test(file.type || '') && file.size <= IMG_BYTES) return { blob: file, name: file.name || (base + '.jpg'), mime: String(file.type).toLowerCase() }; throw e; }
  }
  function uploadViet(body) {   // tải lên qua background (Zalo) / thẳng GAS (Zalo) — trả { id, name } hoặc ném lỗi
    return new Promise((res, rej) => { try { zaiBg({ type: 'VIETTAT_UPLOAD', payload: body }, (r) => { if (chrome.runtime.lastError) return rej(new Error('mất kết nối extension — tải lại trang (F5)')); if (r && r.ok && r.data) res(r.data); else rej(new Error((r && r.error) || 'tải lên thất bại')); }); } catch (e) { rej(e); } });
  }
  function renderAtt(E) {
    if (!ebox || estate !== E) return;
    const box = ebox.querySelector('[data-r="att"]'); if (!box) return;
    box.innerHTML = E.imgs.map((x, i) => '<div class="at">📷 <span>' + esc(x.name) + '</span><button type="button" data-a="rm-img" data-i="' + i + '">✕</button></div>').join('') + E.auds.map((x, i) => '<div class="at">🎤 <span>' + esc(x.name) + '</span><button type="button" data-a="rm-aud" data-i="' + i + '">✕</button></div>').join('');
  }
  async function attachFiles(E, files, kind) {
    if (!E || estate !== E || !files.length) return;
    const say = (t) => { const m = ebox && estate === E ? ebox.querySelector('[data-r="attmsg"]') : null; if (m) m.textContent = t; };
    if (E.up > 0) return say('Đang tải, đợi xong rồi chọn thêm nhé.');
    const img = kind === 'img', ok = img ? files.filter(isImgF) : files.filter(isAudF), skipped = files.length - ok.length, list = img ? E.imgs : E.auds, max = img ? NEW_IMG_MAX : NEW_AUD_MAX;
    if (!ok.length) return say(img ? 'Các tệp đã chọn không phải ảnh.' : 'Các tệp đã chọn không phải tệp ghi âm / âm thanh.');
    const room = max - list.length; if (room <= 0) return say('Tối đa ' + max + (img ? ' ảnh' : ' tệp ghi âm') + ' mỗi mục.');
    const pick = ok.slice(0, room), c = {};
    E.up = pick.length; let okN = 0; const errs = [];
    for (let n = 0; n < pick.length; n++) {
      const f = pick[n]; say('Đang tải ' + (n + 1) + '/' + pick.length + '…');
      try {
        let body;
        if (img) { const r = await compressImg(f); body = { kind: 'img', name: r.name, mimeType: r.mime, base64: await blobB64(r.blob) }; }
        else { if (f.size > AUD_BYTES) throw new Error('quá lớn (tối đa 10MB)'); body = { kind: 'aud', name: f.name || ('ghiam_' + Date.now()), mimeType: f.type || '', base64: await blobB64(f) }; }
        const d = await uploadViet(body); if (!d || !d.id) throw new Error((d && d.error) || 'tải lên thất bại');
        if (estate !== E) return; if (!list.some((x) => x.id === d.id)) { list.push({ id: d.id, name: d.name || f.name }); okN++; renderAtt(E); }
      } catch (e) { errs.push((f.name || 'tệp') + ': ' + String((e && e.message) || e)); }
    }
    if (estate !== E) return; E.up = 0;
    say((okN ? 'Đã tải ' + okN + (img ? ' ảnh' : ' ghi âm') + '. ' : 'Không tải được tệp nào. ') + (errs.length ? errs.slice(0, 2).join(' | ') + ' ' : '') + (skipped ? 'Bỏ qua ' + skipped + ' tệp sai loại. ' : '') + (ok.length > room ? 'Bỏ qua ' + (ok.length - room) + ' tệp vượt giới hạn.' : ''));
  }
  function askFolder(child) {   // ＋ Thư mục con / mẹ: điền đường dẫn vào ô Thư mục, thư mục được tạo khi bấm Lưu
    const fd = ebox.querySelector('input[data-r="nhom"]'); if (!fd) return;
    const parent = child ? normNhom(fd.value) : '';
    if (child && !parent) return alert('Chọn/gõ thư mục mẹ trong ô "Thư mục / chủ đề" trước, rồi bấm ＋ Thư mục con.');
    if (parent.split('/').length >= 3) return alert('Tối đa 3 cấp thư mục.');
    const nm = prompt(parent ? 'Tên thư mục con trong "' + parent.split('/').join(' › ') + '":' : 'Tên thư mục mẹ mới:'); if (nm == null) return;
    const t = String(nm).replace(/\s+/g, ' ').trim(); if (!t) return; if (/[\/\\>]/.test(t)) return alert('Tên thư mục không được chứa dấu / \\ hoặc >.');
    fd.value = normNhom(parent ? parent + '/' + t : t); toast('Thư mục "' + fd.value.split('/').join(' › ') + '" sẽ được tạo khi bấm Lưu viết tắt');
  }
  function addOpt() {
    const E = estate; if (!E || !E.isNew || E.busy) return;
    const c = ebox.querySelector('[data-r="opts"]'), n = c.querySelectorAll('textarea').length;
    if (n >= NEW_OPT_MAX) return;
    const t = ebox.ownerDocument.createElement('textarea'); t.dataset.i = String(n); t.placeholder = 'Nội dung ' + (n + 1); t.spellcheck = false; t.style.marginTop = '8px';
    c.appendChild(t); t.focus();
  }
  function saveNew() {
    const E = estate; if (!E || !E.isNew || E.busy) return;
    const tas = [...ebox.querySelectorAll('textarea')], vals = tas.map((t) => t.value.replace(/\s+$/, ''));
    const abbr = (ebox.querySelector('input[data-r="abbr"]').value || '').trim(), kw = (ebox.querySelector('input[data-r="kw"]').value || '').trim().slice(0, 200), nhom = normNhom(ebox.querySelector('input[data-r="nhom"]').value);
    const err = ebox.querySelector('[data-r="err"]'), okb = ebox.querySelector('[data-a="ok"]');
    const fail = (m, bad) => { err.innerHTML = m; err.style.display = 'block'; tas.forEach((t, i) => t.classList.toggle('bad', bad === i)); };
    tas.forEach((t) => t.classList.remove('bad')); err.style.display = 'none';
    if (!abbr) return fail('Nhập ký tự viết tắt.');
    if (/\s/.test(abbr) || abbr.length > 30) return fail('Viết tắt phải là 1 từ (không có khoảng trắng, tối đa 30 ký tự).');
    if (abbr.startsWith(TRIG)) return fail('Viết tắt không được bắt đầu bằng phím gọi bảng (<b>' + esc(TRIG) + '</b>) — bảng sẽ không tìm thấy.');
    const dup = snippets.find((s) => !isTeam(s) && String(s.abbr).toLowerCase() === abbr.toLowerCase());
    if (dup) return fail('Bạn đã có viết tắt <b>' + esc(dup.abbr) + '</b> rồi — bấm ✏️ ở dòng đó trong bảng để sửa, hoặc đặt ký tự khác.');
    if (E.up > 0) return fail('Đang tải ảnh / ghi âm — đợi tải xong rồi bấm Lưu.');
    const first = vals.findIndex((v) => v.trim());
    if (first < 0) return fail('Nội dung không được để trống.', 0);
    const options = vals.filter((v) => v.trim()), nonEmpty = vals.map((v, i) => (v.trim() ? i : -1)).filter((i) => i >= 0);   // server đánh số "nội dung N" theo danh sách đã bỏ ô trống → đổi về đúng ô
    const old = okb.textContent; E.busy = true; okb.disabled = true; okb.textContent = 'Đang lưu…';
    const done = (r) => {
      if (!estate || estate !== E) return;
      E.busy = false; okb.disabled = false; okb.textContent = old;
      if (!r || !r.ok) { const m = String((r && r.error) || 'Không lưu được — thử lại sau.'); const nm = /nội dung (\d+)/i.exec(m), bad = /từ cấm/i.test(m) ? (nm ? (nonEmpty[+nm[1] - 1] != null ? nonEmpty[+nm[1] - 1] : first) : first) : -1; return fail(esc(m), bad); }
      closeEditor(); refresh(true);
      toast('✅ Đã thêm viết tắt "' + abbr + '" — chỉ bạn thấy · gõ ' + TRIG + abbr + ' để dùng');
    };
    try {
      zaiBg({ type: 'VIETTAT_SAVE', payload: { id: '', abbr, keyword: kw, nhom, scope: 'me', fromTpl: false, updatedAt: '', as: 'me', options, images: E.imgs.map((x) => ({ id: x.id, name: x.name, opt: 0 })), audios: E.auds.map((x) => ({ id: x.id, name: x.name, opt: 0 })) } },
        (r) => done(chrome.runtime.lastError ? { ok: false, error: 'Không kết nối được extension — tải lại trang (F5) rồi thử lại.' } : r));
    } catch (_) { done({ ok: false, error: 'Không kết nối được extension — tải lại trang (F5) rồi thử lại.' }); }
  }
  // kind: 'me' = lưu bản riêng (mục riêng: sửa tại chỗ; mục chung: tạo bản riêng ghi đè) · 'both' = bản riêng + gửi đề xuất admin · 'team' = admin áp dụng thẳng cho cả team.
  function saveEditor(kind) {
    const E = estate; if (!E || E.busy) return;
    const tas = [...ebox.querySelectorAll('textarea')], vals = tas.map((t) => t.value.replace(/\s+$/, ''));
    const fd = ebox.querySelector('input[data-r="nhom"]'), nhomNew = normNhom(fd ? fd.value : E.s.nhom);
    const err = ebox.querySelector('[data-r="err"]'), okb = ebox.querySelector('[data-a="ok"]'), tb = ebox.querySelector('[data-a="team"]');
    const fail = (m, bad) => { err.innerHTML = m; err.style.display = 'block'; tas.forEach((t, i) => t.classList.toggle('bad', bad === i)); };
    tas.forEach((t) => t.classList.remove('bad')); err.style.display = 'none';
    if (!vals.some((v) => v.trim())) return fail('Nội dung không được để trống.');
    const s = E.s, changed = vals.some((v, i) => v !== String((s.options || [])[i] == null ? '' : s.options[i]).replace(/\s+$/, '')) || nhomNew !== normNhom(s.nhom);
    if (!changed) return closeEditor();
    const busyBtn = kind === 'me' || !tb ? okb : tb, old = busyBtn.textContent;
    E.busy = true; okb.disabled = true; if (tb) tb.disabled = true; busyBtn.textContent = 'Đang lưu…';
    const done = (r) => {
      if (!estate || estate !== E) return;
      E.busy = false; okb.disabled = false; if (tb) tb.disabled = false; busyBtn.textContent = old;
      if (!r || !r.ok) { const m = String((r && r.error) || 'Không lưu được — thử lại sau.'); const bad = /từ cấm/i.test(m) ? vals.findIndex((v, i) => /nội dung (\d+)/.test(m) ? i === (+/nội dung (\d+)/.exec(m)[1] - 1) : i === 0) : -1; return fail(esc(m), bad); }
      const mode = r.data && r.data.mode, note = r.data && r.data.note;
      closeEditor(); refresh(true);
      toast(mode === 'proposed' ? '📨 Đã gửi đề xuất sửa "' + s.abbr + '" — chờ admin duyệt' + (note ? ' (' + note + ')' : '')
        : mode === 'saved-me-proposed' ? '📨 Đã lưu bản riêng "' + s.abbr + '" + gửi admin duyệt cho cả team'
        : mode === 'saved-me' ? '✅ Đã lưu bản RIÊNG "' + s.abbr + '" — chỉ bạn thấy' + (note ? ' (' + note + ')' : '')
        : '✅ Đã lưu "' + s.abbr + '"');
    };
    try {
      zaiBg({ type: 'VIETTAT_SAVE', payload: { id: s.id, abbr: s.abbr, keyword: s.keyword || '', nhom: nhomNew, scope: s.scope || 'me', fromTpl: !!s.fromTpl, updatedAt: s.updatedAt || '', as: kind || 'me', options: vals, images: Array.isArray(s.images) ? s.images : [], audios: Array.isArray(s.audios) ? s.audios : [] } },
        (r) => done(chrome.runtime.lastError ? { ok: false, error: 'Không kết nối được extension — tải lại trang (F5) rồi thử lại.' } : r));
    } catch (_) { done({ ok: false, error: 'Không kết nối được extension — tải lại trang (F5) rồi thử lại.' }); }
  }
  // "Dùng lại bản chung": xoá bản riêng ghi đè (server ẩn mẫu chung gốc chỉ khi còn bản riêng).
  function revertEditor() {
    const E = estate; if (!E || E.busy || !E.s.baseId) return;
    const s = E.s; E.busy = true;
    const fin = (r) => {
      if (!estate || estate !== E) return; E.busy = false;
      if (!r || !r.ok) { const err = ebox.querySelector('[data-r="err"]'); err.innerHTML = esc(String((r && r.error) || 'Không xoá được bản riêng — thử lại sau.')); err.style.display = 'block'; return; }
      closeEditor(); refresh(true); toast('↩ Đã bỏ bản riêng "' + s.abbr + '" — dùng lại bản chung của team');
    };
    try { zaiBg({ type: 'VIETTAT_DELETE', payload: { id: s.id } }, (r) => fin(chrome.runtime.lastError ? { ok: false, error: 'Không kết nối được extension — tải lại trang (F5) rồi thử lại.' } : r)); }
    catch (_) { fin({ ok: false, error: 'Không kết nối được extension — tải lại trang (F5) rồi thử lại.' }); }
  }

  // ---------- ĐỔI TÊN CẢ THƯ MỤC (bản riêng) ----------
  // Mọi mẫu trong thư mục (và thư mục con) đổi tiền tố đường dẫn: mẫu RIÊNG sửa tại chỗ; mẫu CHUNG / mẫu tin CRM → tạo BẢN RIÊNG ghi đè (as=me) — team không bị đổi.
  // Tuần tự (không dội GAS), tối đa RENAME_MAX mẫu/lần.
  const RENAME_MAX = 60;
  let renaming = false;
  async function renameFolder(oldPath) {
    if (renaming || !oldPath) return;
    const inF = (s) => { const n = String(s.nhom || ''); return n === oldPath || n.startsWith(oldPath + '/'); };
    const list = snippets.filter(inF);
    if (!list.length) return;
    if (list.length > RENAME_MAX) { toast('Thư mục có ' + list.length + ' mẫu — quá nhiều để đổi 1 lần (tối đa ' + RENAME_MAX + '). Hãy đổi theo thư mục con.'); return; }
    const raw = prompt('Đổi tên thư mục "' + oldPath + '" (' + list.length + ' mẫu) thành:\n(chỉ đổi cho BẢN RIÊNG của bạn; mẫu chung của team giữ nguyên với người khác)', oldPath);
    if (raw == null) return;
    const np = normNhom(raw);
    if (np === oldPath) return;
    if (!np) { toast('Tên thư mục mới không được để trống'); return; }
    // Admin đã đăng nhập extension + thư mục có mẫu chung → hỏi: đổi cho CẢ TEAM (áp dụng ngay) hay chỉ bản riêng.
    const nTeam = list.filter(isTeam).length; let asKind = 'me';
    if (nTeam) {
      const st = await new Promise((res) => { try { zaiBg({ type: 'APPROVER_STATUS' }, (r) => res(chrome.runtime.lastError ? null : r)); } catch (_) { res(null); } });
      if (st && st.ok && st.data && st.data.loggedIn && confirm('Bạn đang đăng nhập admin.\n\nOK = đổi tên cho CẢ TEAM (' + nTeam + ' mẫu chung / mẫu tin áp dụng ngay, ai cũng thấy).\nHủy = chỉ đổi BẢN RIÊNG của bạn.')) asKind = 'team';
    }
    renaming = true; let ok = 0, last = '';
    for (let i = 0; i < list.length; i++) {
      const x = list[i], nh = np + String(x.nhom).slice(oldPath.length), nhom = normNhom(nh);
      toast('Đang đổi tên thư mục… ' + (i + 1) + '/' + list.length);
      const personal = !isTeam(x);
      const r = await new Promise((res) => { try { zaiBg({ type: 'VIETTAT_SAVE', payload: { id: x.id, abbr: x.abbr, keyword: x.keyword || '', nhom, scope: x.scope || 'me', fromTpl: !!x.fromTpl, updatedAt: x.updatedAt || '', as: asKind, options: x.options || [], images: Array.isArray(x.images) ? x.images : [], audios: Array.isArray(x.audios) ? x.audios : [] } }, (v) => res(chrome.runtime.lastError ? { ok: false, error: 'mất kết nối extension' } : v)); } catch (_) { res({ ok: false, error: 'mất kết nối extension' }); } });
      if (r && r.ok) ok++; else { last = (r && r.error) || 'lỗi'; if (!personal && /Từ cấm|từ cấm/.test(last)) continue; }
    }
    renaming = false; qflt.folder = ''; await refresh(true);
    toast(ok === list.length ? '✅ Đã đổi tên thư mục thành "' + np + '" (' + ok + ' mẫu, ' + (asKind === 'team' ? 'áp dụng cho CẢ TEAM' : 'bản riêng của bạn') + ')' : '⚠ Đổi được ' + ok + '/' + list.length + ' mẫu' + (last ? ' — lỗi: ' + last : ''));
  }

  function chooseRow(i) {
    const st = state; if (!st || !st.table) return;
    const s = st.rows[i]; if (!s) return;
    const opts = s.options || [];
    if (opts.length > 1) { hide(); openPicker({ ...st, hits: [s] }); return; }   // nhiều nội dung → màn chọn lớn
    const imgs = (Array.isArray(s.images) ? s.images : []).filter((im) => !im.opt || im.opt === 1);
    hide();
    if (!put(st, resolve(opts[0] || '', st.name))) { toast('Vị trí gõ đã thay đổi, hãy thử lại'); return; }
    if (imgs.length) sendImages(st.el, imgs);
  }

  // ---------- MÀN CHỌN LỚN (Duyên yêu cầu 2026-10-25) ----------
  // Bấm viết tắt → danh sách CUỘN mọi chữ + hình của mục; bấm 1 lần = chọn/bỏ chọn (nhiều cái 1 lúc); bấm đúp hình = phóng to xem full, đúp lần nữa = thu nhỏ;
  // hình hiện chính hình (không nhãn chữ). "Chèn (n)": chữ đã chọn nối bằng xuống dòng chèn vào ô chat (thay viết tắt), hình đã chọn dán vào ô chat (cơ chế sendImages cũ).
  function pickerUi(root) {
    const css = document.createElement('style');
    css.textContent = '.p{position:fixed;display:none;left:50%;bottom:0;transform:translateX(-50%);width:min(560px,100vw);height:min(86vh,calc(100vh - 12px));background:#f6f7f9;color:#111;border:1px solid #ccc;border-radius:16px 16px 0 0;box-shadow:0 -4px 24px #0005;font:16px/1.4 system-ui;flex-direction:column;overflow:hidden}' +
      '.p .ph{padding:12px 16px 6px;font-size:13px;color:#444;display:flex;justify-content:space-between;gap:8px}.p .pl{flex:1;overflow-y:auto;padding:4px 10px 10px;-webkit-overflow-scrolling:touch}' +
      '.p .c{position:relative;display:flex;gap:12px;align-items:flex-start;background:#fff;border:1px solid #d0d0d0;border-radius:12px;margin:8px 0;padding:14px 12px;user-select:none;-webkit-user-select:none;white-space:pre-wrap;word-break:break-word;cursor:pointer}' +
      '.p .c.on{border:3px solid #1e66f5;background:#e8f0fe;padding:12px 10px}.p .k{flex:none;width:28px;height:28px;border-radius:14px;border:2px solid #9e9e9e;background:#fff8;color:#fff;font-weight:700;display:flex;align-items:center;justify-content:center}.p .c.on .k{background:#1e66f5;border-color:#1e66f5}' +
      '.p .c.im{display:block;padding:0;overflow:hidden;background:#000}.p .c.im.on{padding:0}.p .c.im .k{position:absolute;top:8px;right:8px;z-index:2}' +
      '.p .c.im img,.p .c.im .w{display:block;width:100%;height:170px;object-fit:cover;background:#222;color:#bbb;font-size:13px;text-align:center;line-height:170px}.p .c.im.z img{height:auto;max-height:70vh;object-fit:contain;background:#000}' +
      '.p .pf{display:flex;gap:8px;padding:8px 10px 12px;background:#fff;border-top:1px solid #ddd}.p .pf button{flex:1;border:0;border-radius:10px;padding:13px 8px;font:inherit;background:#e0e0e0;color:#333;cursor:pointer}.p .pf button.go{background:#1e66f5;color:#fff;flex:1.4}.p .pf button:disabled{opacity:.45}';
    root.appendChild(css);
    pbox = document.createElement('div'); pbox.className = 'p'; root.appendChild(pbox);
    pbox.addEventListener('click', (e) => {
      const b = e.target.closest ? e.target.closest('button') : null;
      if (b) { if (b.dataset.a === 'x') hide(); else if (b.dataset.a === 'ins') insertPicked(); return; }
      const c = e.target.closest ? e.target.closest('.c') : null; if (!c || !pstate) return;
      const i = +c.dataset.i, P = pstate;
      if (P.items[i].type === 'txt') { toggleSel(i); return; }
      const T = P.tap;   // hình: bấm 1 lần = chọn (chờ 300ms để phân biệt bấm đúp), bấm đúp = phóng/thu (không đổi trạng thái chọn)
      if (T.i === i && Date.now() - T.t < 300) { clearTimeout(T.h); T.i = -1; c.classList.toggle('z'); return; }
      clearTimeout(T.h); T.i = i; T.t = Date.now(); T.h = setTimeout(() => { T.i = -1; toggleSel(i); }, 300);
    });
  }
  function toggleSel(i) { const P = pstate; if (!P) return; if (!P.sel.delete(i)) P.sel.add(i); updPicker(); }
  function updPicker() {
    const P = pstate; if (!P) return;
    pbox.querySelectorAll('.c').forEach((c) => { const on = P.sel.has(+c.dataset.i); c.classList.toggle('on', on); c.querySelector('.k').textContent = on ? '✓' : ''; });
    const n = P.sel.size, go = pbox.querySelector('[data-a=ins]');
    pbox.querySelector('.pt').innerHTML = (P.st.name ? 'Khách: <b>' + esc(given(P.st.name)) + '</b> · ' : '') + (n ? 'Đã chọn ' + n : 'Bấm để chọn (chọn được nhiều)');
    go.disabled = !n; go.textContent = n ? 'Chèn (' + n + ')' : 'Chèn';
  }
  function loadThumb(im, c) {
    const done = (url) => { if (!c.isConnected) return; const w = c.querySelector('.w'); if (!w) return; const g = document.createElement('img'); g.src = url; g.draggable = false; g.alt = ''; w.replaceWith(g); };
    if (imgUrl.has(im.id)) return done(imgUrl.get(im.id));
    getImageFile(im).then((f) => { const u = URL.createObjectURL(f); imgUrl.set(im.id, u); done(u); }, () => { const w = c.querySelector('.w'); if (w) w.textContent = '⚠ Không tải được hình'; });
  }
  function openPicker(st) {
    ui(); state = st; if (box) box.style.display = 'none';
    if (qbox) qbox.style.display = 'none'; if (qtip) qtip.style.display = 'none';   // bảng \viết-tắt + khung đen: nếu không ẩn thì đè lên màn chọn (bảng vẽ sau màn chọn, cùng z-index)
    const items = [];
    st.hits.forEach((s) => {
      s.options.forEach((o) => items.push({ type: 'txt', text: o }));
      (Array.isArray(s.images) ? s.images : []).forEach((im) => items.push({ type: 'img', im }));
    });
    pstate = { st, items, sel: new Set(), tap: { i: -1, t: 0, h: 0 } };
    pbox.innerHTML = '<div class="ph"><span class="pt"></span><span>1 lần: chọn · đúp hình: phóng/thu</span></div><div class="pl"></div><div class="pf"><button data-a="x">✕ Đóng</button><button class="go" data-a="ins" disabled>Chèn</button></div>';
    const list = pbox.querySelector('.pl');
    items.forEach((it, i) => {
      const c = document.createElement('div'); c.dataset.i = i;
      if (it.type === 'txt') { c.className = 'c'; c.innerHTML = '<div class="k"></div><div></div>'; c.lastChild.textContent = resolve(it.text, st.name); }
      else { c.className = 'c im'; c.innerHTML = '<div class="k"></div><div class="w">Đang tải hình…</div>'; loadThumb(it.im, c); }
      list.appendChild(c);
    });
    pbox.style.display = 'flex'; updPicker();
  }
  function insertPicked() {
    const P = pstate; if (!P || !P.sel.size) return;
    const st = P.st, its = [...P.sel].sort((a, b) => a - b).map((i) => P.items[i]);
    const texts = its.filter((x) => x.type === 'txt').map((x) => resolve(x.text, st.name)), imgs = its.filter((x) => x.type === 'img').map((x) => x.im);
    hide();
    if (!put(st, texts.join('\n'))) { toast('Vị trí gõ đã thay đổi, hãy thử lại'); return; }
    if (imgs.length) sendImages(st.el, imgs);
  }

  // ---------- chèn nội dung ----------
  const nativeSet = (el, v) => {
    const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    const d = Object.getOwnPropertyDescriptor(proto, 'value');
    if (d && d.set) d.set.call(el, v); else el.value = v;   // setter gốc để React/Vue nhận ra thay đổi
  };
  function put(st, text) {
    const L = st.span.length;
    if (st.kind === 'input') {
      const el = st.el, end = st.caret, v = el.value;
      if (v.slice(end - L, end) !== st.span) return false;
      el.focus(); nativeSet(el, v.slice(0, end - L) + text + v.slice(end));
      const pos = end - L + text.length; el.setSelectionRange(pos, pos);
      el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText', data: text })); return true;
    }
    const n = st.node;
    if (!n.isConnected || n.data.slice(st.caret - L, st.caret) !== st.span) return false;
    st.el.focus();
    const r = document.createRange(); r.setStart(n, st.caret - L); r.setEnd(n, st.caret);
    const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
    if (!text) { document.execCommand('delete'); return true; }
    text.split('\n').forEach((ln, j) => { if (j) document.execCommand('insertLineBreak'); if (ln) document.execCommand('insertText', false, ln); });
    return true;
  }
  function choose(i) {
    const st = state; if (!st) return;
    const o = st.items[i]; hide();
    if (!o || !put(st, resolve(o.text, st.name))) { toast('Vị trí gõ đã thay đổi, hãy thử lại'); return; }
    if (o.images && o.images.length) sendImages(st.el, o.images);
  }

  // ---------- ảnh kèm ----------
  const extOf = (mime) => ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[mime] || 'jpg');
  function b64ToFile(b64, mime, name) {
    const bin = atob(b64), u = new Uint8Array(bin.length);
    for (let k = 0; k < bin.length; k++) u[k] = bin.charCodeAt(k);
    const nm = /\.[a-z0-9]{2,4}$/i.test(name || '') ? name : (name || 'anh') + '.' + extOf(mime);
    return new File([u], nm, { type: mime || 'image/jpeg' });
  }
  async function getImageFile(im) {
    if (imgCache.has(im.id)) return imgCache.get(im.id);
    let r = null;
    try { const g = await gasUrl('action=vietTatImage&id=' + encodeURIComponent(im.id)); r = await (await fetch(g.url, { redirect: 'follow' })).json(); } catch (_) { r = null; }
    if (!r || r.error || r.ok === false || !r.base64) throw new Error((r && r.error) || 'không kết nối được máy chủ');
    const f = b64ToFile(r.base64, r.mimeType || 'image/jpeg', im.name);
    if (imgCache.size >= IMG_CACHE_MAX) imgCache.delete(imgCache.keys().next().value);
    imgCache.set(im.id, f); return f;
  }
  // 1 sự kiện paste chứa TẤT CẢ ảnh (nhiều file trong DataTransfer) → ô chat nhận như khi người dùng dán nhiều ảnh
  function pasteFiles(el, files) {
    try {
      const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
      el.focus();
      el.dispatchEvent(new ClipboardEvent('paste', { bubbles: true, cancelable: true, clipboardData: dt }));
      return true;
    } catch (_) { return false; }
  }
  async function sendImages(el, imgs) {
    // Mục có thể có tới 50 ảnh: lấy tối đa 4 ảnh cùng lúc (không dội 50 request GAS một lượt), giữ đúng thứ tự ảnh khi dán.
    let fin = 0; const upd = () => toast('Đang lấy ảnh ' + fin + '/' + imgs.length + '...'); upd();
    const got = new Array(imgs.length); let nx = 0;
    const worker = async () => {
      while (nx < imgs.length) {
        const k = nx++, im = imgs[k];
        try { got[k] = { f: await getImageFile(im) }; } catch (e) { got[k] = { err: (im.name || im.id) + ': ' + String((e && e.message) || e) }; }
        fin++; upd();
      }
    };
    await Promise.all(Array.from({ length: Math.min(IMG_WORKERS, imgs.length) }, worker));
    const files = got.filter((x) => x.f).map((x) => x.f), errs = got.filter((x) => x.err).map((x) => x.err);
    if (!files.length) { toast('Không lấy được ảnh — ' + errs[0]); return; }
    const done = pasteFiles(el, files);
    toast((done ? 'Đã dán ' + files.length + ' ảnh' : 'Không dán tự động được') + (errs.length ? ' · lỗi ' + errs.length + ' ảnh (' + errs[0] + ')' : '') + ' — kiểm tra rồi bấm Gửi');
    showFallback(files);
  }
  // Dự phòng: Zalo có thể không nhận paste giả → copy từng ảnh vào clipboard, CS tự Ctrl+V
  let fstate = null;
  function showFallback(files) {
    ui(); clearTimeout(showFallback.t); fstate = { files, i: 0 }; renderFallback();
    showFallback.t = setTimeout(hideFallback, 45000);
  }
  function hideFallback() { fstate = null; clearTimeout(showFallback.t); if (fbox) fbox.style.display = 'none'; }
  function renderFallback() {
    const s = fstate; if (!s) return;
    fbox.innerHTML = '<div>🖼 <b>Ảnh chưa hiện trong ô chat?</b><small>Bấm để copy ảnh vào clipboard rồi nhấn Ctrl+V trong ô chat — lần lượt từng ảnh.</small></div>' +
      (s.i < s.files.length ? '<button data-a="copy">📋 Copy ảnh ' + (s.i + 1) + '/' + s.files.length + '</button>' : '<span>✓ Đã copy hết ' + s.files.length + ' ảnh</span> ') + '<button data-a="x">Đóng</button>';
    fbox.style.display = 'block';
  }
  function toPng(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob), img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); c.toBlob((b) => { URL.revokeObjectURL(url); b ? resolve(b) : reject(new Error('không tạo được PNG')); }, 'image/png'); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('không đọc được ảnh')); };
      img.src = url;
    });
  }
  async function copyNext() {
    const s = fstate; if (!s || s.i >= s.files.length) return;
    try {
      const png = await toPng(s.files[s.i]);
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      toast('Đã copy ảnh ' + (s.i + 1) + '/' + s.files.length + ' — bấm Ctrl+V trong ô chat');
      s.i++; renderFallback();
    } catch (e) { toast('Copy ảnh thất bại: ' + String((e && e.message) || e)); }
  }

  // ---------- sự kiện ----------
  addEventListener('input', (e) => {
    const el = e.target;
    // Đang gõ → nếu bản đã lưu quá cũ (> STALE_MS) thì nạp lại NỀN (tối đa 1 lần/20 giây; refresh tự bỏ qua khi còn mới) để ảnh vừa thêm ở CRM hiện ra ở lần gõ kế tiếp.
    if (enabled && Date.now() - lastNudge > 20000) { lastNudge = Date.now(); refresh(false); }
    if (!enabled || !snippets.length || !(el instanceof Element) || inOwnUi(el)) return;
    const c = ctx(el); if (!c) return hide();
    const a = analyze(c.before); if (!a) return hide();
    const uses = a.hits.some(usesName);
    const st = { ...c, ...a, uses, name: a.typed || (uses ? findName() : null) };
    if (a.bs) showTable(st);   // \viết-tắt: bảng xem trước (cả máy tính lẫn cảm ứng)
    else if (COARSE) openPicker(st); else show(st);   // điện thoại/cảm ứng: màn chọn lớn; máy tính: thanh gợi ý Tab/↑↓ (có nút "Chọn nhiều + ảnh")
  }, true);
  addEventListener('keydown', (e) => {
    if (!state) return;
    if (e.key === 'Escape') return hide();
    const t0 = e.composedPath ? e.composedPath()[0] : e.target; if (t0 && t0.classList && t0.classList.contains('qsel')) return;   // đang chọn trong dropdown: ↑↓/Tab là của dropdown
    if (pstate) return;   // màn chọn lớn đang mở: chỉ dùng chuột/cảm ứng
    if (state.table) {    // bảng \viết-tắt: Tab / Alt+1…8 chèn, ↑↓ đổi dòng (KHÔNG bắt Enter: Enter là gửi tin)
      if (e.key === 'Tab' || (e.altKey && /^[1-8]$/.test(e.key))) { e.preventDefault(); e.stopPropagation(); chooseRow(e.key === 'Tab' ? state.idx : +e.key - 1); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); e.stopPropagation(); setRow(state.idx + (e.key === 'ArrowDown' ? 1 : -1), true); }
      return;
    }
    if (e.key === 'Tab' || (e.altKey && /^[1-8]$/.test(e.key))) {
      e.preventDefault(); e.stopPropagation(); choose(e.key === 'Tab' ? state.idx : +e.key - 1);
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation(); move(e.key === 'ArrowDown' ? 1 : -1);
    }
  }, true);
  addEventListener('mousedown', (e) => { if (host && e.composedPath().includes(host)) return; hide(); }, true);
})();
