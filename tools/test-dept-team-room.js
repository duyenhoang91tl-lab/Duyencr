// Test: trang 🏢 Phòng ban hiện TEAM THEO PHÒNG (Duyên 17/12: gán team vào phòng "đã lưu" mà không thấy team đâu). js/35-fn-deptsettings.js. Chạy: node tools/test-dept-team-room.js
const { JSDOM } = require('jsdom'); const fs = require('fs'), path = require('path');
const code = fs.readFileSync(path.join(__dirname, '..', 'js', '35-fn-deptsettings.js'), 'utf8');
let ok = 0, bad = 0; const t = (n, v) => { console.log((v ? 'OK  ' : 'FAIL') + ' ' + n); v ? ok++ : bad++; };
const mk = over => {
  over = over || {};
  const dom = new JSDOM('<body></body>', { runScripts: 'dangerously', pretendToBeVisual: true }), w = dom.window;
  const S = { store: { deptList: JSON.stringify(over.rooms || [{ key: 'sale', label: 'Sale' }, { key: 'hr', label: 'HR' }]), saleDepts: JSON.stringify(over.map || { Zed: 'hr' }) }, posts: [], toasts: [] };
  w.fetch = async (u, o) => { const res = b => ({ status: 200, text: async () => JSON.stringify(b) }); if (!(o && o.method === 'POST')) { const key = decodeURIComponent((/key=([^&]+)/.exec(u) || [])[1] || ''); return res({ value: S.store[key] ?? null }); } const b = JSON.parse(o.body); S.posts.push(b); S.store[b.key] = b.value; return res({ ok: true }); };
  Object.assign(w, { gsUrl: 'https://gs/exec', currentUser: { role: 'admin' }, esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'), toast: m => S.toasts.push(m), confirm: () => true, get uiConfirm() { return async (...a) => this.confirm(...a); }, _ov: { data: null },
    teams: over.teams || [{ name: 'Team A', members: ['An', 'Binh'] }, { name: 'Team B', leader: 'Chi', members: [] }], accounts: over.accounts || [], _ovAfterRoomChange() {} });
  w._groupNamesByPerson = names => { const used = {}, out = []; names.forEach(n => { if (used[n]) return; const grp = /^dung\d$/i.test(n) ? names.filter(x => /^dung\d$/i.test(x)) : [n]; grp.forEach(x => used[x] = 1); out.push({ names: grp, primary: grp[0] }); }); return out; };
  w.eval(code); return { w, S, $: id => w.document.getElementById(id), qa: s => Array.from(w.document.querySelectorAll(s)) };
};
const map = c => c.w._dp.map, rooms = c => c.qa('.dpg-room'), where = c => c.qa('.dpg-where').map(e => e.textContent);
(async () => {
  let c = mk(); await c.w.openDeptSettings();
  t('chưa gán: phòng không có dòng "Team:"', c.qa('.dpg-tsum').length === 0);
  c.w._dpSetSec('teams');
  t('bảng Team: dưới tên team hiện "Đang ở phòng: chưa gán"', where(c).length === 2 && where(c).every(x => /chưa gán/.test(x)));
  // KỊCH BẢN LỖI: gán team → phải thấy ngay
  c.w._dpAssignTeam(0, 'sale');
  t('gán Team A → vẽ lại NGAY: "Đang ở phòng: Sale 2/2"', /Sale 2\/2/.test(where(c)[0]) && /chưa gán/.test(where(c)[1]));
  t('ô chọn phòng của Team A chọn sẵn Sale', c.qa('#dp-page tbody tr')[0].querySelector('select').value === 'sale');
  t('Team B (chỉ có leader Chi) tính đủ 1 người → gán được', (c.w._dpAssignTeam(1, 'sale'), /Sale 1\/1/.test(where(c)[1]) && map(c).Chi === 'sale'));
  c.w._dpSetSec('rooms');
  t('phòng Sale hiện dòng "👥 Team A 2/2 · Team B 1/1" (không cần mở Thành viên)', (rooms(c)[0].querySelector('.dpg-tsum') || {}).textContent === '👥 Team A 2/2 · Team B 1/1');
  t('phòng HR chưa có team → không có dòng Team', !rooms(c)[1].querySelector('.dpg-tsum'));
  t('chip số người phòng Sale = 3', /3 người/.test(rooms(c)[0].querySelector('.dpg-row').textContent));
  // lưu xong vẫn thấy; mở lại trang từ máy chủ vẫn thấy
  await c.w._dpSave();
  t('LƯU xong: ghi 2 key + vẫn thấy team trong phòng', c.S.posts.length >= 2 && /Team A 2\/2/.test(rooms(c)[0].querySelector('.dpg-tsum').textContent));
  await c.w.openDeptSettings();
  t('MỞ LẠI trang (đọc từ máy chủ): phòng Sale vẫn có Team A, Team B', /Team A 2\/2 · Team B 1\/1/.test(rooms(c)[0].querySelector('.dpg-tsum').textContent));
  // đa số / hòa / chia 2 phòng
  c = mk({ teams: [{ name: 'T3', members: ['A1', 'A2', 'A3'] }, { name: 'T4', members: ['B1', 'B2'] }], map: { A1: 'hr', A2: 'hr', A3: 'sale', B1: 'sale', B2: 'hr' } });
  await c.w.openDeptSettings();
  t('T3 (2 HR / 1 Sale) thuộc HR; T4 (hòa 1-1) thuộc phòng đứng TRƯỚC = Sale', (rooms(c)[1].querySelector('.dpg-tsum') || {}).textContent === '👥 T3 2/3' && (rooms(c)[0].querySelector('.dpg-tsum') || {}).textContent === '👥 T4 1/2');
  c.w._dpSetSec('teams');
  t('T3: hiện "HR 2/3 · Sale 1/3" và KHÔNG chọn sẵn phòng (chưa cùng 1 phòng)', /HR 2\/3 · Sale 1\/3/.test(where(c)[0]) && c.qa('#dp-page tbody tr')[0].querySelector('select').value === '');
  // người nhiều tên = 1 người
  c = mk({ teams: [{ name: 'T5', members: ['dung1', 'dung2'] }], accounts: [{ name: 'Dung' }], map: { dung1: 'hr' } });
  await c.w.openDeptSettings(); c.w._dpSetSec('teams');
  t('dung1 + dung2 là 1 người: "HR 1/1" (không đếm đôi)', /HR 1\/1/.test(where(c)[0]));
  // chống chèn HTML
  c = mk({ teams: [{ name: '<img src=x onerror=alert(1)>', members: ['M'] }], map: { M: 'hr' } }); await c.w.openDeptSettings();
  t('tên team có HTML → chỉ là chữ ở dòng Team của phòng', c.qa('img').length === 0 && /<img src=x onerror=alert\(1\)> 1\/1/.test(rooms(c)[1].querySelector('.dpg-tsum').textContent));
  c = mk({ teams: [] }); await c.w.openDeptSettings(); t('không có team nào: không lỗi, không dòng Team', c.qa('.dpg-tsum').length === 0);
  c.w._dpAssignTeam(3, 'sale'); c.w._dpAssignTeam(0, ''); t('chỉ số team lạ / phòng rỗng → bỏ qua', true);
  // sự kiện change thật
  c = mk(); await c.w.openDeptSettings(); c.w._dpSetSec('teams');
  const sel = c.qa('#dp-page tbody tr')[0].querySelector('select'); sel.value = 'hr'; sel.dispatchEvent(new c.w.Event('change'));
  t('đổi ô chọn phòng (sự kiện change thật) → team vào HR và hiện ngay', map(c).An === 'hr' && /HR 2\/2/.test(where(c)[0]));
  console.log('\n' + ok + ' OK, ' + bad + ' FAIL'); process.exit(bad ? 1 : 0);
})().catch(e => { console.log('FAIL ngoại lệ: ' + (e && e.stack || e)); process.exit(1); });
