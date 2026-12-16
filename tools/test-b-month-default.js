#!/usr/bin/env node
// Duyên 2026-12-15: Báo cáo B vào là mặc định lọc THÁNG NÀY (mỗi lần vào B). Chạy: node tools/test-b-month-default.js
// Tách ĐÚNG hàm thật từ js/11 (_srBSetMonth_, _srBEnterFromA_, _srBLeaveToA_), js/06 (_srApplySub_) và đoạn nhánh tab 'salesreport' của switchTab (js/16).
const fs = require('fs'), path = require('path'), vm = require('vm');
const R = (p) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
const S11 = R('js/11-fn-srload.js'), S06 = R('js/06-main-renew-sources.js'), S16 = R('js/16-main-currentuser.js');
let bad = 0; const ok = (c, t) => { if (!c) { bad++; console.log('FAIL', t); } else console.log('ok  ', t); };
function grab(src, name) {
  const m = new RegExp('function ' + name + '\\b').exec(src); if (!m) throw new Error('không thấy ' + name);
  let i = src.indexOf('{', m.index), d = 0; for (let j = i; j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}') { d--; if (d === 0) return src.slice(m.index, j + 1); } }
}
const MONTH = { from: '2026-12-01', to: '2026-12-31' };
function world(st) {
  const c = { _srState: Object.assign({ sub: 'A', dateFrom: '', dateTo: '', dateQuick: 'custom', bView: '' }, st || {}), loads: 0, renders: 0, _pkQuickRange: (q) => (q === 'thisMonth' ? MONTH : null) };
  c._srLoad = () => { c.loads++; }; c.renderSalesReportTab = () => { c.renders++; };
  vm.createContext(c);
  vm.runInContext(['_srBSetMonth_', '_srBEnterFromA_', '_srBLeaveToA_'].map((n) => grab(S11, n)).join('\n') + '\n' + grab(S06, '_srApplySub_') + '\nthis.apply=_srApplySub_;this.setMonth=_srBSetMonth_;', c);
  // nhánh tab 'salesreport' trong switchTab (js/16): lấy đúng khối lệnh thật
  const m = /else if \(tab === 'salesreport'\) \{[\s\S]*?\n  \}\n/.exec(S16); if (!m) throw new Error('không thấy nhánh salesreport trong js/16');
  c.enterTab = vm.runInContext('(function(tab,_prevTabV9){ if(false){}\n' + m[0].replace(/^else /, '') + '})', c);
  return c;
}
const rng = (c) => c._srState.dateFrom + '→' + c._srState.dateTo + ' ' + c._srState.dateQuick;
// 1) A (khoảng ngày riêng) → B: B = tháng này; về A trả lại khoảng ngày cũ
let w = world({ sub: 'A', dateFrom: '2026-11-03', dateTo: '2026-11-09', dateQuick: 'custom' });
w.apply('B'); ok(w._srState.sub === 'B' && rng(w) === '2026-12-01→2026-12-31 thisMonth', 'A → B: mặc định THÁNG NÀY: ' + rng(w));
w.apply('A'); ok(w._srState.sub === 'A' && rng(w) === '2026-11-03→2026-11-09 custom', 'B → A: A lấy lại khoảng ngày của mình (không bị B làm đổi): ' + rng(w));
// 2) báo cáo khác (C/D/E…) → B: tháng này, không cất gì
w = world({ sub: 'C', dateFrom: '2026-01-01', dateTo: '2026-01-31', dateQuick: 'custom' }); w.apply('B');
ok(rng(w) === '2026-12-01→2026-12-31 thisMonth' && !w._srState.aRangeSaved_, 'C → B: tháng này, không cất khoảng ngày (C không dùng chung ngày)');
// 3) đang ở B tự đổi ngày rồi sang chế độ N / bấm B lại: KHÔNG ép về tháng này
w = world({ sub: 'B', dateFrom: '2026-10-01', dateTo: '2026-10-15', dateQuick: 'custom' }); w.apply('N');
ok(w._srState.sub === 'B' && w._srState.bView === 'pure' && rng(w) === '2026-10-01→2026-10-15 custom', 'B → N: giữ khoảng ngày người dùng đã chọn, bView=pure');
w.apply('B'); ok(rng(w) === '2026-10-01→2026-10-15 custom' && w._srState.bView === '', 'N → B: không ép lại tháng này, bView trống');
// 4) vào B lần đầu khi ngày rỗng
w = world({ sub: 'A' }); w.apply('B'); ok(rng(w) === '2026-12-01→2026-12-31 thisMonth' && w._srState.bAutoMonthDone_ === true, 'vào B khi ngày rỗng → tháng này (+ cờ bAutoMonthDone_)');
// 5) setMonth báo đúng "có đổi ngày hay không"
w = world({ sub: 'B' }); ok(w.setMonth() === true && w.setMonth() === false, '_srBSetMonth_ trả true khi đổi ngày, false khi đã là tháng này');
// 6) mở tab Báo cáo từ tab khác khi đang ở B
w = world({ sub: 'B', dateFrom: '2026-09-01', dateTo: '2026-09-30', dateQuick: 'custom' }); w.enterTab('salesreport', 'dashboard');
ok(rng(w) === '2026-12-01→2026-12-31 thisMonth' && w.loads === 1 && w.renders === 0, 'mở tab Báo cáo từ tab khác (đang ở B) → tháng này + TẢI LẠI số: ' + rng(w) + ' loads=' + w.loads);
w = world({ sub: 'B', dateFrom: MONTH.from, dateTo: MONTH.to, dateQuick: 'thisMonth' }); w.enterTab('salesreport', 'dashboard');
ok(w.loads === 0 && w.renders === 1, 'đã là tháng này → chỉ vẽ lại, không tải lại thừa');
w = world({ sub: 'B', dateFrom: '2026-09-01', dateTo: '2026-09-30', dateQuick: 'custom' }); w.enterTab('salesreport', 'salesreport');
ok(rng(w) === '2026-09-01→2026-09-30 custom' && w.renders === 1, 'bấm lại tab Báo cáo khi đang ở nó → KHÔNG ép đổi ngày');
w = world({ sub: 'A', dateFrom: '2026-09-01', dateTo: '2026-09-30', dateQuick: 'custom' }); w.enterTab('salesreport', 'dashboard');
ok(rng(w) === '2026-09-01→2026-09-30 custom' && w.renders === 1, 'đang ở báo cáo A → không đụng tới ngày');
// 7) nối dây thật: _srSetSub vẫn gọi _srApplySub_ rồi _srLoad; js/16 có chụp tab trước
ok(/function _srSetSub\(sub\)\{ _srApplySub_\(sub\); _srLoad\(true\); \}/.test(S11), '_srSetSub: đổi báo cáo con → _srApplySub_ rồi tải (ngày đã đặt trước khi tải)');
ok(/var _prevTabV9 = _activeV9Tab;\n  _v9PrevSwitchTab\(tab, el\);/.test(S16), 'switchTab chụp tab trước khi đổi _activeV9Tab');
process.exit(bad ? 1 : 0);
