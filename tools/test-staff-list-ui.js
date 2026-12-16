#!/usr/bin/env node
// Danh sach ho so nhan vien (admin) — js/47 openStaffListModal: menu chi admin thay; bam 1 nguoi -> mo dung man ho so nhu ca nhan; Quay lai ve danh sach. Thieu jsdom thi bo qua.
let JSDOM; try { ({ JSDOM } = require('jsdom')); } catch (e) { console.log('SKIP: can jsdom'); process.exit(0); }
const path = require('path');
let fail = 0; const ok = (c, m) => { if (!c) { fail++; console.log('FAIL:', m); } else console.log('ok  :', m); };
const calls = [];
function fakeFetch(url, o) {
  calls.push(String(url)); let out = { ok: false, error: 'x' };
  if (/action=profileGet/.test(url)) { const u = (String(url).match(/username=([^&]+)/) || [])[1] || 'admin1'; out = { ok: true, username: u, accountName: u, role: 'cs', team: 'T1', names: {}, canEdit: true, canEditNames: true, profile: { fullName: 'Hồ Sơ ' + u, phone: '', email: '', facebook: '' } }; }
  return Promise.resolve({ json: () => Promise.resolve(out), ok: true });
}
JSDOM.fromFile(path.join(__dirname, '..', 'index.html'), { runScripts: 'dangerously', resources: 'usable', pretendToBeVisual: true, beforeParse(w) { w.fetch = fakeFetch; w.addEventListener('error', e => console.log('PAGE ERR', e.message)); } }).then(dom => {
  const w = dom.window, D = w.document, wait = ms => new Promise(r => setTimeout(r, ms));
  setTimeout(async () => {
    const setUser = (role) => w.eval(`gsUrl='https://script.google.com/macros/s/TEST/exec'; _authAccount={username:'admin1',role:'${role}',name:'Admin'}; currentUser={name:'admin1',names:['admin1'],role:'${role}',team:''};
      accounts=[{username:'admin1',name:'Admin',role:'admin'},{username:'saleB',name:'Bình',role:'cs',team:'T1'},{username:'leadC',name:'Chi',role:'leader',team:'T1'},{username:'off1',name:'Nghỉ',role:'cs',active:false},{username:'demo1',role:'demo'}];`);
    ok(typeof w.openStaffListModal === 'function', 'co openStaffListModal');
    setUser('admin');
    w.openStaffListModal(); await wait(50);
    const ov = D.getElementById('sl-overlay'); ok(ov && ov.classList.contains('open'), 'admin mo duoc danh sach');
    const rows = () => Array.from(D.querySelectorAll('#sl-overlay .sl-row'));
    ok(rows().length === 3 && !D.querySelector('#sl-overlay [data-u="off1"]') && !D.querySelector('#sl-overlay [data-u="demo1"]'), 'liet ke tai khoan dang hoat dong, bo demo + da khoa (3 nguoi)');
    ok(rows().map(r => r.getAttribute('data-u')).join() === 'admin1,leadC,saleB', 'xep theo vai tro: admin, leader, sale');
    const q = D.getElementById('sl-q'); q.value = 'binh'; q.dispatchEvent(new w.Event('input', { bubbles: true }));
    ok(rows().length === 1 && rows()[0].getAttribute('data-u') === 'saleB', 'tim khong dau theo ten');
    rows()[0].click(); await wait(600);
    const sp = D.getElementById('sp-overlay');
    ok(sp && sp.classList.contains('open') && !ov.classList.contains('open'), 'bam 1 nguoi -> mo man ho so, dong danh sach');
    ok(calls.some(u => /action=profileGet/.test(u) && /username=saleB/.test(u)), 'goi ho so DUNG nguoi duoc bam (saleB)');
    ok(D.getElementById('sp-fullName') && D.getElementById('sp-save'), 'cung man cai dat ho so nhu ca nhan (o ho ten + nut luu)');
    D.getElementById('sp-close').click(); await wait(30);
    ok(!sp.classList.contains('open') && ov.classList.contains('open'), '← Quay lai tu ho so -> ve lai danh sach');
    D.getElementById('sl-close').click(); await wait(30);
    ok(!ov.classList.contains('open') && !D.documentElement.classList.contains('sp-lock'), 'dong danh sach -> mo khoa cuon');
    w.openProfileModal(); await wait(150); D.getElementById('sp-close').click(); await wait(30);
    ok(!ov.classList.contains('open'), 'mo ho so ca nhan roi dong khong bat danh sach len');
    // quyen: khong phai admin
    setUser('manager'); w.openStaffListModal(); await wait(30);
    ok(!ov.classList.contains('open'), 'khong phai admin -> khong mo');
    ok(/stafflist:[^\n]*openStaffListModal[^\n]*admin:true/.test(require('fs').readFileSync(path.join(__dirname, '..', 'js/29-sidenav.js'), 'utf8')), 'muc menu chi danh cho admin');
    console.log(fail ? ('\n' + fail + ' FAIL') : '\nALL PASS'); process.exit(fail ? 1 : 0);
  }, 4000);
});
