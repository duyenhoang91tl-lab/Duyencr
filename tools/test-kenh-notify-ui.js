// Test chuông thông báo "Đơn các kênh" (js/39-fn-notify.js) chạy cùng SERVER THẬT: thông báo hiện đúng chữ, bấm vào mở đúng đơn, gợi ý @tên giữ vào nháp bình luận.
// Chạy: node tools/test-kenh-notify-ui.js -> "ALL KENH NOTIFY UI TESTS PASSED".
const vm = require('vm');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const { makeKenhWorld } = require('./kenh-test-world');
const fnSrc = (src, name) => { const i = src.indexOf('function ' + name + '('); if (i < 0) throw new Error('khong thay ' + name); let d = 0; for (let k = src.indexOf('{', i); k < src.length; k++) { if (src[k] === '{') d++; else if (src[k] === '}' && --d === 0) return src.slice(i, k + 1); } };
(async () => {
  const W = makeKenhWorld(), { w, run, flush, modal, toasts } = W;
  const nt = W.R('js/39-fn-notify.js');
  const tabs = []; w.switchTab = id => tabs.push(id); w.document.querySelector = () => ({});
  vm.runInContext(['_ntIsTaskEvt', '_ntTaskIcon', 'ntOpenItem', '_ntOpenKenh', '_ntPick'].map(n => fnSrc(nt, n)).join('\n') + '\nvar _ntItems = [], _ntSug = {}; function _ntMark(){} function ntClose(){} function _ntHide(){}', w);
  const id = (await W.post('kenhSave', { refKey: 'r1', order: { phone: '0943028399', kenh: 'Page HT3', saleName: 'Hoa', product: 'Vòng', phanLoai: 'Cọc trước', total: 2250000, deposit: 1000000 } }, 'hoa')).order.id;
  await W.post('kenhTaskSave', { id, task: { title: 'Check tiền', assignee: 'mai' } }, 'hoa');
  const rows = W.server.sheets['Notifications'].rows.slice(1);
  const it = { id: rows[0][0], to: rows[0][1], kind: rows[0][3], refType: rows[0][4], refId: String(rows[0][5]), text: rows[0][7], read: false };
  ok(it.to === 'mai' && w._ntIsTaskEvt(it) && w._ntTaskIcon(it) === '📦' && /giao bạn việc "Check tiền"/.test(it.text), 'thông báo giao việc: hiện câu đầy đủ, có biểu tượng');
  ok(['kenh_comment', 'kenh_mention'].every(k => w._ntIsTaskEvt({ kind: k }) && w._ntTaskIcon({ kind: k }) === '💬') && !w._ntIsTaskEvt({ kind: 'comment' }), 'bình luận đơn kênh dùng câu đầy đủ; loại cũ giữ nguyên');
  W.as('mai'); run('_ntItems = [' + JSON.stringify(it) + ']'); w.ntOpenItem(it.id); await flush();
  ok(tabs.join() === 'kenhboard' && /Check tiền/.test(modal().innerHTML) && /0943028399/.test(modal().innerHTML) && !toasts.length, 'bấm thông báo: sang tab Đơn các kênh + mở đúng đơn');
  // chọn @tên từ gợi ý → vào nháp bình luận
  const area = { id: 'knc-text', value: '@Ho', selectionStart: 3, focus() {}, setSelectionRange() {}, oninput() { run('_kncDraft()').text = this.value; } };
  w._area = area; run("_ntSug = { el: _area, list: ['Hoa'], start: 0 }"); w._ntPick(0);
  ok(area.value === '@Hoa ' && run('_knd.cmt.text') === '@Hoa ', 'chọn tên gợi ý được giữ vào nháp');
  await w._kncSend(); await flush();
  const last = W.server.sheets['Notifications'].rows.slice(-1)[0];
  ok(last[1] === 'hoa' && last[3] === 'kenh_mention', '@tên trong bình luận → chuông "nhắc bạn" cho đúng người');
  ok(/'knc-text':1/.test(nt) && /\.nt-sug\{position:fixed;z-index:9100;/.test(W.R('css/05-sidenav.css')), 'ô bình luận có gợi ý @ và hộp gợi ý nổi trên hộp đơn');
  console.log('ALL KENH NOTIFY UI TESTS PASSED');
})().catch(e => { console.error('FAIL (exception): ' + (e && e.stack || e)); process.exit(1); });
