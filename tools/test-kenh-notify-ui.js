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
  const tid = (await W.post('kenhTaskSave', { id, task: { title: 'Check tiền', assignee: 'mai' } }, 'hoa')).task.id;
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
  // công việc hoàn thành → chuông
  const all = () => W.server.sheets['Notifications'].rows.slice(1), doneRows = () => all().filter(r => r[3] === 'kenh_done');
  await W.post('kenhTaskDone', { taskId: tid, done: true, note: 'đã nhận đủ 1tr' }, 'mai');
  ok(doneRows().length === 1 && doneRows()[0][1] === 'hoa' && /đã xong việc "Check tiền" — đơn 0943028399 \(.+\): đã nhận đủ 1tr$/.test(doneRows()[0][7]), 'việc xong: chuông cho người giao việc / Sale, kèm ghi chú, không tự báo người bấm');
  await W.post('kenhTaskDone', { taskId: tid, done: true }, 'mai'); ok(doneRows().length === 1, 'bấm Xong lần nữa trên việc đã xong: không báo thêm');
  await W.post('kenhTaskDone', { taskId: tid, done: false }, 'hoa'); ok(doneRows().length === 1, 'mở lại: không báo "đã xong"');
  await W.post('kenhTaskDone', { taskId: tid, done: true }, 'hoa'); ok(doneRows().length === 1, 'người giao tự đánh dấu xong: không tự báo mình');
  await W.post('kenhTaskDone', { taskId: tid, done: false }, 'hoa'); await W.post('kenhTaskDone', { taskId: tid, done: true }, 'sep');
  ok(doneRows().length === 2 && doneRows()[1][1] === 'hoa', 'xong lại sau khi mở lại: báo lại');
  const r = doneRows()[0], di = { id: r[0], to: r[1], kind: r[3], refType: r[4], refId: String(r[5]), text: r[7], read: false };
  tabs.length = 0; W.as('hoa'); run('_ntItems = [' + JSON.stringify(di) + ']'); w.ntOpenItem(di.id); await flush();
  ok(w._ntIsTaskEvt(di) && w._ntTaskIcon(di) === '✅' && tabs.join() === 'kenhboard' && /đã nhận đủ|Check tiền/.test(modal().innerHTML), 'thông báo xong việc: có dấu ✅, bấm mở đúng đơn');
  ok(/'knc-text':1/.test(nt) && /\.nt-sug\{position:fixed;z-index:9100;/.test(W.R('css/05-sidenav.css')), 'ô bình luận có gợi ý @ và hộp gợi ý nổi trên hộp đơn');
  console.log('ALL KENH NOTIFY UI TESTS PASSED');
})().catch(e => { console.error('FAIL (exception): ' + (e && e.stack || e)); process.exit(1); });
