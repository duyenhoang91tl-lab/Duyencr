// Test nút "Chốt tháng" (js/11 _srPosMonthClose_) với phần TRỪ ĐIỂM đơn CRM Hủy/Hoàn (Duyên 28/11).  Chạy: node tools/test-pos-month-close-loyalty-ui.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const js = fs.readFileSync(path.join(__dirname, '..', 'js', '11-fn-srload.js'), 'utf8');
let fails = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) fails++; };
function fnSrc(name) { const i = js.indexOf('async function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let j = js.indexOf('{', i), d = 0, k = j; for (; k < js.length; k++) { if (js[k] === '{') d++; else if (js[k] === '}') { d--; if (d === 0) break; } } return js.slice(i, k + 1); }
const toasts = [], confirms = [], bodies = []; let reply = null, reply2 = null, loads = 0, answer = true;
const ctx = { document: { getElementById: () => ({ value: '2026-11' }) }, gsUrl: 'https://gs/exec', toast: m => toasts.push(m), uiConfirm: async m => { confirms.push(m); return /Chạy lại riêng phần trừ điểm/.test(m) ? answer : true; },
  fetch: async (u, o) => { const b = JSON.parse(o.body); bodies.push(b); return { json: async () => (b.action === 'loyaltyCloseMonth' ? reply2 : reply) }; }, _srMoney: n => Math.round(n).toLocaleString('en-US') + 'đ', _srLoad: () => { loads++; }, JSON, Number, Math };
vm.createContext(ctx); vm.runInContext(fnSrc('_srLoyaltyCloseRetry_') + '\n' + fnSrc('_srPosMonthClose_'), ctx);
const run = async (d, r2, ans) => { toasts.length = 0; confirms.length = 0; bodies.length = 0; reply = d; reply2 = r2 || null; answer = ans !== false; await ctx._srPosMonthClose_(false); };
(async () => {
  await run({ ok: true, month: '2026-11', total: 5000000, saleCount: 3, loyalty: { ok: true, orders: 2, points: 15, capped: 1, skipped: 0 } });
  ok(/TRỪ điểm đã tích của các đơn CRM bị Hủy\/Hoàn/.test(confirms[0]), 'hộp xác nhận nói rõ: chốt tháng đồng thời TRỪ điểm đơn CRM Hủy/Hoàn');
  ok(toasts.length === 1 && /Đã chốt tháng 2026-11/.test(toasts[0]) && /đã trừ 15 điểm của 2 đơn CRM Hủy\/Hoàn/.test(toasts[0]) && loads === 1, 'chốt xong: báo "đã trừ 15 điểm của 2 đơn CRM Hủy/Hoàn" + tải lại báo cáo');
  await run({ ok: true, month: '2026-11', total: 5000000, saleCount: 3, loyalty: { ok: true, orders: 0, points: 0, capped: 0, skipped: 0 } });
  ok(toasts.length === 1 && !/điểm/.test(toasts[0]), 'không có đơn Hủy/Hoàn chờ trừ: không nhắc đến điểm');
  await run({ ok: true, month: '2026-11', total: 5000000, saleCount: 3 });
  ok(toasts.length === 1 && /Đã chốt tháng 2026-11/.test(toasts[0]) && !/điểm/.test(toasts[0]), 'GAS cũ (chưa có loyalty): thông báo như cũ');
  const errD = { ok: true, month: '2026-11', total: 5000000, saleCount: 3, loyalty: { ok: false, error: 'so diem hong' } };
  await run(errD, { ok: true, orders: 2, points: 12 });
  ok(/Đã chốt tháng 2026-11/.test(toasts[0]) && /lỗi \(so diem hong\)/.test(toasts[1]) && /tự chạy lại/.test(toasts[1]), 'phần điểm lỗi: vẫn báo đã chốt + báo lỗi + "hệ thống đang tự chạy lại"');
  ok(confirms.length === 1 && !/Chạy lại/.test(confirms[0]), 'KHÔNG hỏi người dùng chạy lại (chỉ có hộp xác nhận chốt ban đầu)');
  ok(bodies.length === 2 && bodies[1].action === 'loyaltyCloseMonth' && bodies[1].month === '2026-11' && /Đã trừ 12 điểm của 2 đơn CRM Hủy\/Hoàn/.test(toasts[toasts.length - 1]), 'tự gọi loyaltyCloseMonth đúng tháng, báo "Đã trừ 12 điểm của 2 đơn"');
  await run(errD, { ok: true, orders: 0, points: 0 }); ok(/Không còn đơn Hủy\/Hoàn nào chờ trừ điểm/.test(toasts[toasts.length - 1]), 'chạy lại mà không còn đơn chờ: báo "không còn đơn nào chờ trừ điểm"');
  await run(errD, { ok: false, error: 'Chi admin moi chot diem thang.' }); ok(/Chưa trừ được điểm đơn CRM Hủy\/Hoàn: Chi admin moi chot diem thang/.test(toasts[toasts.length - 1]) && /Bấm Chốt tháng lại/.test(toasts[toasts.length - 1]), 'chạy lại vẫn lỗi: báo rõ lý do + cách xử lý (bấm Chốt tháng lại sẽ trừ nốt)');
  await run({ ok: true, month: '2026-11', total: 5000000, saleCount: 3, loyalty: { ok: true, orders: 1, points: 5 } }); ok(bodies.length === 1, 'chốt điểm thành công ngay lần đầu: KHÔNG gọi chạy lại');
  await run({ ok: false, error: 'chua ket thuc' }); ok(toasts.length === 1 && /❌/.test(toasts[0]), 'chốt thất bại: báo lỗi như cũ');
  console.log(fails ? '\n' + fails + ' LỖI' : '\nALL POS-MONTH-CLOSE-LOYALTY-UI TESTS PASSED'); process.exit(fails ? 1 : 0);
})();
