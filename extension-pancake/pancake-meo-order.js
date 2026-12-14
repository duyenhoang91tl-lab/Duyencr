// pancake-meo-order.js — SAU KHI TẠO ĐƠN (giỏ hàng "Soạn đơn"): 3 nút 🔮 Mệnh · 📦 Kho · 🔢 Chỉ số cạnh nút 📋 Sao chép đơn hàng — Duyên 2026-12-12.
// Nút do FILE NÀY chèn vào #pk-cart-actions (không nằm trong markup của pancake-content.js vì HTML giỏ hàng phải giống Zalo — tools/test-cart-ui.js).
// pancake-content.js nghe click chung và bắn sự kiện 'pk-meo-order' {kind: menh|kho|chiso, birthday: 'YYYY-MM-DD' | 'YYYY' | '', items:[{name,size,qty}] (chỉ SP đang tick)};
// file này mở Mèo AI (window.PkMeo từ pancake-meo-ai.js) ở ĐÚNG chế độ và hỏi sẵn: không ghi gì lên server, chỉ tra cứu.
//   🔮 Mệnh  → chế độ Tính mệnh + ngày/năm sinh trong panel (chưa có → mở chế độ, nhắc nhập ngày sinh)
//   📦 Kho   → chế độ Tồn kho, hỏi LẦN LƯỢT từng SP đang tick (tối đa MAX_ITEMS, trùng tên chỉ hỏi 1 lần)
//   🔢 Chỉ số → chế độ Chỉ số + ngày sinh đầy đủ (chỉ có năm sinh → mở chế độ, nhắc cần ngày sinh đầy đủ)
(function () {
  'use strict';
  if (window.top !== window) return;
  if (window.__pkMeoOrderLoaded) return; window.__pkMeoOrderLoaded = true;
  const MAX_ITEMS = 6;
  // 'YYYY-MM-DD' → 'DD/MM/YYYY' (dễ đọc trong nhật ký mèo); 'YYYY' giữ nguyên
  const show = (v) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v || '')); return m ? m[3] + '/' + m[2] + '/' + m[1] : String(v || ''); };
  const hasMode = (id) => !!(window.PkMeo && window.PkMeo.MODES && window.PkMeo.MODES.some((m) => m.id === id));
  async function onOrder(d) {
    const M = window.PkMeo; if (!M) return;
    const kind = d && d.kind, bd = String((d && d.birthday) || '').trim();
    const id = kind === 'menh' ? 'menh' : kind === 'kho' ? 'stock' : kind === 'chiso' ? 'chiso' : '';
    if (!id) return;
    if (!hasMode(id)) { M.open(); return; }   // thiếu thư viện (vd chỉ số) → chỉ mở mèo, không hỏi
    M.setMode(id); M.open();
    if (id === 'menh') { if (bd) await M.ask(show(bd)); return; }
    if (id === 'chiso') { if (/^\d{2,4}-\d{2}-\d{2}$/.test(bd)) await M.ask(show(bd)); return; }   // chỉ có năm sinh / chưa nhập → mở chế độ, hướng dẫn đã nằm trong khung
    const seen = {}, qs = [];
    (d.items || []).forEach((it) => { const q = [it.name, it.size && it.size !== '(mặc định)' ? it.size : ''].join(' ').replace(/\s+/g, ' ').trim(), k = q.toLowerCase(); if (q && !seen[k]) { seen[k] = 1; qs.push(q); } });
    for (const q of qs.slice(0, MAX_ITEMS)) await M.ask(q);
  }
  document.addEventListener('pk-meo-order', (e) => { try { onOrder(e.detail); } catch (_) {} });
  // Chèn 3 nút vào hàng nút của giỏ hàng (sau nút Sao chép, trước Xoá hết). Panel dựng sau khi trang tải xong nên quét định kỳ (rẻ: 1 getElementById / 1,5 s).
  const BTNS = [['menh', '🔮 Mệnh', 'Mèo AI: mệnh của khách theo ngày sinh trong panel'], ['kho', '📦 Kho', 'Mèo AI: kiểm tồn kho các sản phẩm đang tick trong đơn'], ['chiso', '🔢 Chỉ số', 'Mèo AI: chỉ số thần số học theo ngày sinh trong panel']];
  function inject() {
    const box = document.getElementById('pk-cart-actions'); if (!box || box.querySelector('[data-meo-order]')) return false;
    const before = document.getElementById('pk-cart-clear');
    BTNS.forEach((b) => { const el = document.createElement('button'); el.type = 'button'; el.id = 'pk-cart-meo-' + b[0]; el.setAttribute('data-meo-order', b[0]); el.title = b[2]; el.textContent = b[1]; box.insertBefore(el, before && before.parentNode === box ? before : null); });
    return true;
  }
  inject(); setInterval(inject, 1500);
  window.PkMeoOrder = { onOrder: onOrder, inject: inject, MAX_ITEMS: MAX_ITEMS };
})();
