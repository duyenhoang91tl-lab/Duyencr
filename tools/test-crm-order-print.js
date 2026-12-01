#!/usr/bin/env node
// Test phím F4 In + nút "Lưu & in" + "In đơn" ở màn Tạo đơn (js/99-d-crm-order.js, dùng _croPrintOrder của js/99-d-crm-orders.js)
// và dòng "Số mẫu mã · Số lượng SP" như clip POS. Chạy: node tools/test-crm-order-print.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const rd = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const els = {}, kd = [], ev = [], toasts = [];
const el = (id, o) => (els[id] = Object.assign({ id, innerHTML: '', style: {}, textContent: '', disabled: false, checked: false, parentNode: { style: {} } }, o || {}));
let popup = 'ok';
const mkWin = () => { const win = { written: '', printed: 0, closed: false, document: { open() { ev.push('win.open'); }, write(h) { win.written += h; ev.push('win.write'); }, close() {} }, focus() {}, print() { win.printed++; }, close() { win.closed = true; ev.push('win.close'); } }; return win; };
let wins = [];
const w = { gsUrl: 'https://gs/exec', currentUser: { name: 'Hoa' }, registerExtraTab: () => {}, toast: m => toasts.push(m), confirm: () => true, fetch: async () => ({ json: async () => ({}) }),
  document: { getElementById: id => els[id] || null, addEventListener: (e, f) => { if (e === 'keydown') kd.push(f); } },
  open: () => { ev.push('window.open'); if (popup !== 'ok') return null; const x = mkWin(); wins.push(x); return x; },
  Math, Date, Number, String, Object, JSON, Array, isFinite, parseFloat, setTimeout, console, encodeURIComponent, Error };
w.window = w; vm.createContext(w);
['js/99-d-crm-order.js', 'js/99-f-crm-order-pick.js', 'js/99-d-crm-orders.js'].forEach(f => vm.runInContext(rd(f), w));
const key = (k, extra) => { const e = Object.assign({ key: k, altKey: false, ctrlKey: false, metaKey: false, prevented: false, preventDefault() { this.prevented = true; } }, extra || {}); kd.forEach(f => f(e)); return e; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ORDER = { orderId: 'CRM261130-0001', status: 'Mới', createdAt: 1, phone: '0912345678', custName: 'Lan', items: [{ name: 'A', qty: 1, price: 1000, discount: 0, amount: 1000 }], total: 1000, due: 1000, paid: 0, gross: 1000, itemCount: 1, qty: 1 };
const reset = () => { Object.keys(els).forEach(k => delete els[k]); ev.length = 0; wins = []; toasts.length = 0; popup = 'ok'; el('tab-taodon', { style: { display: '' } }); el('co-save'); el('co-msg'); el('co-print'); w._co = w._coBlank(); };

(async () => {
  // 1) có handler F4, hàm in dùng chung có mặt
  ok(kd.length >= 1 && typeof w._coPrint === 'function' && typeof w._croPrintOrder === 'function', 'đã đăng ký phím + có _coPrint/_croPrintOrder');

  // 2) đơn ĐÃ lưu: F4 in ngay đúng đơn đó, KHÔNG lưu lại
  reset(); w._co.saved = ORDER; let saves = 0; w._coSave = async () => { saves++; };
  let e = key('F4'); await sleep(350);
  ok(e.prevented && wins.length === 1 && wins[0].written.indexOf('CRM261130-0001') >= 0 && wins[0].printed === 1 && saves === 0, 'đơn đã lưu: F4 mở cửa sổ in đúng đơn, gọi in 1 lần, không lưu lại');

  // 3) đơn CHƯA lưu: mở cửa sổ NGAY (trước khi lưu xong) rồi lưu, rồi ghi đúng cửa sổ đó
  reset(); w._co.saved = null;
  w._coSave = async () => { ev.push('save-start'); await sleep(20); w._co.saved = ORDER; ev.push('save-end'); };
  e = key('F4'); await sleep(400);
  ok(e.prevented && ev.join('>') === 'window.open>save-start>save-end>win.open>win.write' && wins.length === 1 && wins[0].written.indexOf('CRM261130-0001') >= 0 && wins[0].printed === 1, 'chưa lưu: mở cửa sổ trước → lưu → ghi vào CÙNG cửa sổ rồi in: ' + ev.join('>'));

  // 4) lưu lỗi (thiếu SĐT…) → đóng cửa sổ, không in
  reset(); w._co.saved = null; w._coSave = async () => { w._co.msg = 'Thiếu SĐT'; };
  key('F4'); await sleep(100);
  ok(wins.length === 1 && wins[0].closed && wins[0].written === '' && wins[0].printed === 0, 'lưu lỗi: đóng cửa sổ in, không in gì');

  // 5) trình duyệt chặn popup → báo lỗi (khung #co-msg khi đang soạn; toast khi ở màn Đã lưu), không lưu
  reset(); w._co.saved = null; saves = 0; w._coSave = async () => { saves++; }; popup = 'blocked';
  key('F4'); await sleep(50);
  ok(saves === 0 && /chặn cửa sổ in/.test(w._co.msg) && w._co.msgOk === false, 'popup bị chặn khi đang soạn: báo trong #co-msg và CHƯA lưu (không lưu mà không in được)');
  reset(); delete els['co-msg']; delete els['co-save']; w._co.saved = ORDER; popup = 'blocked'; w._coPrint();
  ok(toasts.some(t => /chặn cửa sổ in/.test(t)), 'popup bị chặn ở màn Đã lưu: báo bằng toast');

  // 6) phím: Alt+F4 / Ctrl+F4 không bị chặn; F4 ngoài tab Tạo đơn hoặc khi không có form/đơn lưu thì bỏ qua; F2 vẫn lưu
  reset(); w._co.saved = ORDER; w._coSave = async () => { saves++; }; saves = 0;
  e = key('F4', { altKey: true }); ok(!e.prevented && wins.length === 0, 'Alt+F4 (đóng cửa sổ) không bị chặn');
  e = key('F4', { ctrlKey: true }); ok(!e.prevented && wins.length === 0, 'Ctrl+F4 không bị chặn');
  els['tab-taodon'].style.display = 'none'; e = key('F4'); ok(!e.prevented && wins.length === 0, 'F4 khi đang ở tab khác: bỏ qua');
  els['tab-taodon'].style.display = ''; delete els['co-save']; w._co.saved = null; e = key('F4'); ok(!e.prevented && wins.length === 0, 'F4 khi không có form lẫn đơn đã lưu: bỏ qua');
  reset(); w._coSave = async () => { saves++; }; saves = 0; e = key('F2'); ok(e.prevented && saves === 1, 'F2 vẫn lưu như cũ');

  // 7) giao diện: nút + dòng tóm tắt
  reset(); delete els['co-save']; delete els['co-print']; delete els['co-msg']; el('xt-wrap-taodon'); w._co = w._coBlank(); w._coRender();
  let html = els['xt-wrap-taodon'].innerHTML;
  ok(html.indexOf('id="co-print"') >= 0 && html.indexOf('Lưu & in (F4)') >= 0 && html.indexOf('id="co-itemsum"') >= 0, 'form có nút "Lưu & in (F4)" và dòng #co-itemsum');
  w._co.saved = ORDER; w._coRender(); html = els['xt-wrap-taodon'].innerHTML;
  ok(html.indexOf('In đơn (F4)') >= 0 && html.indexOf('Tạo đơn mới') >= 0, 'màn Đã lưu có nút "In đơn (F4)"');
  w._co = w._coBlank(); const isum = el('co-itemsum'); el('co-sum');
  w._co.items = [{ code: 'A1', name: 'SP A', qty: 2, price: 1000 }, { code: 'a1', name: 'SP A (dòng 2)', qty: 1, price: 1000 }, { code: 'B2', name: 'SP B', qty: 3, price: 500 }];
  w._coSummary(); ok(isum.textContent === 'Số mẫu mã: 2 · Số lượng SP: 6', 'tóm tắt đếm mẫu mã theo MÃ (A1 = a1) và tổng SL: ' + isum.textContent);
  w._co.items = []; w._coSummary(); ok(isum.textContent === '', 'chưa có sản phẩm: không hiện dòng tóm tắt');

  // 8) tab Đơn CRM: in vẫn chạy qua hàm dùng chung; bị chặn → false
  reset(); ok(w._croPrintOrder(ORDER) === true && wins[0].written.indexOf('CRM261130-0001') >= 0, '_croPrintOrder in được');
  popup = 'blocked'; ok(w._croPrintOrder(ORDER) === false, '_croPrintOrder trả false khi bị chặn');
  console.log('ALL CRM ORDER PRINT TESTS PASSED');
})().catch(err => { console.error('FAIL (exception): ' + (err && err.stack || err)); process.exit(1); });
