// Test UI ⚙ Cau hinh: 🔮 Noi dung Meo AI menh (js/37). Chay: node tools/test-cfg-menh-ui.js -> "ALL CFG MENH UI TESTS PASSED"
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'js', '37-fn-configpage.js'), 'utf8');
let fail = 0; const t = (n, v) => { console.log((v ? 'OK   ' : 'FAIL ') + n); if (!v) fail++; };
const a = src.indexOf("// ── 🔮 NỘI DUNG MÈO AI MỆNH");
t('tim thay khoi code that', a > 0); t('noi vao _cfgRender (sau tu cam)', /_cfgBannedHtml_\(\) \+\n    _cfgMenhHtml_\(\) \+/.test(src));
const els = {}, calls = [], gets = [], toasts = []; let renders = 0, confirmAns = true, postResp = {}, getResp = null;
const ctx = { esc: s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'), gsUrl: 'http://gas', currentUser: { name: 'Duyên' }, toast: m => toasts.push(m), uiConfirm: () => Promise.resolve(confirmAns),
  localStorage: { getItem: k => (k === 'ome_sess_token' ? 'TK1' : null) }, JSON, String, Array, Object, Date, encodeURIComponent, Promise,
  _cfgRender() { renders++; }, document: { getElementById: id => els[id] || null },
  fetch: (u, o) => { if (o && o.method === 'POST') { calls.push(JSON.parse(o.body)); return Promise.resolve({ json: () => Promise.resolve(postResp) }); } gets.push(u); return Promise.resolve({ json: () => Promise.resolve(getResp) }); } };
vm.createContext(ctx); vm.runInContext(src.slice(a), ctx);
const ITEMS = [{ kind: 'da', ten: 'Topaz', hanh: 'Kim', macDinh: 'Topaz mặc định', hienTai: 'Topaz mặc định', suaTay: false, biCam: [] },
  { kind: 'ngoc', ten: 'Ngọc lam thủy', hanh: '', macDinh: 'Lam mặc định', hienTai: 'Lam sửa tay', suaTay: true, biCam: [] },
  { kind: 'chung', ten: 'Opal', hanh: '', macDinh: 'Opal mặc định', hienTai: 'Opal mặc định', suaTay: false, biCam: ['mang lại'] }];
// build
const B = (v) => ctx._cfgMenhBuild_(ITEMS, v);
t('build: chi muc khac mac dinh', JSON.stringify(B(['Topaz mặc định', 'Lam sửa tay', 'Opal mặc định'])) === '{"da":{},"ngoc":{"Ngọc lam thủy":"Lam sửa tay"},"chung":{}}');
t('build: o trong / giong mac dinh (ke ca khac xuong dong CRLF, khoang trang) -> bo', JSON.stringify(B(['  Topaz mặc định \r\n', '', 'Opal mặc định'])) === '{"da":{},"ngoc":{},"chung":{}}');
t('build: sua 3 muc dung nhom', JSON.stringify(B(['A', 'B', 'C'])) === '{"da":{"Topaz":"A"},"ngoc":{"Ngọc lam thủy":"B"},"chung":{"Opal":"C"}}');
t('build: xuong dong giu nguyen, CRLF -> LF', B(['a\r\nb', '', ''] ).da.Topaz === 'a\nb');
// html
let h = ctx._cfgMenhHtml_(); t('chua tai: co nut mo danh sach, KHONG co o nhap', /_cfgMenhLoad\(\)/.test(h) && !/<textarea/.test(h));
(async () => {
  getResp = { ok: true, items: ITEMS, raw: JSON.stringify({ ngoc: { 'Ngọc lam thủy': 'Lam sửa tay' }, chung: { Opal: 'Opal có <script>mang lại</script> "x"' } }) };
  await ctx._cfgMenhLoad();
  t('tai: GET dung action + token', /action=menhContentGet&token=TK1$/.test(gets[0])); t('tai: 2 lan ve (loading, ready)', renders === 2);
  h = ctx._cfgMenhHtml_(); t('co 3 o nhap, 1 badge da sua, dem 1', (h.match(/<textarea/g) || []).length === 3 && (h.match(/đã sửa/g) || []).length === 1 && /đang dùng bản sửa: <b>1<\/b>/.test(h));
  t('hien nhan: da + hanh / ngoc / chung', /đá hợp mệnh Kim/.test(h) && /ngọc không kén mệnh/.test(h) && /mệnh nào cũng đeo được/.test(h));
  t('muc bi cam: bao do + liet ke tu cam + o hien BAN DA LUU (de sua lai), da escape HTML', /Bản đã lưu dính từ cấm: <b>mang lại<\/b>/.test(h) && /Opal có &lt;script>mang lại&lt;\/script> &quot;x&quot;/.test(h) && !/<script>/.test(h));
  t('muc khong bi cam: hien ban dang dung', />Lam sửa tay<\/textarea>/.test(h) && />Topaz mặc định<\/textarea>/.test(h));
  els['cfg-mh-0'] = { value: 'x' }; ctx._cfgMenhResetOne(0); t('nut ↺ mac dinh: dat lai o', els['cfg-mh-0'].value === 'Topaz mặc định');
  // luu
  els['cfg-mh-0'] = { value: 'Topaz mới nè' }; els['cfg-mh-1'] = { value: 'Lam mặc định' }; els['cfg-mh-2'] = { value: 'Opal mặc định' }; els['cfg-mh-save'] = {};
  getResp = { ok: true, items: ITEMS.map(i => Object.assign({}, i, { biCam: [] })), raw: '{}' }; await ctx._cfgMenhSave();
  const post = calls[0]; t('luu: setSetting key menhContentCfg, gia tri chi 1 muc sua', post.action === 'setSetting' && post.key === 'menhContentCfg' && post.value === '{"da":{"Topaz":"Topaz mới nè"},"ngoc":{},"chung":{}}');
  t('luu: ghi nhat ky (cu -> moi)', calls[1] && calls[1].action === 'saveAudit' && /Nội dung Mèo AI mệnh/.test(calls[1].rows[0].action) && calls[1].rows[0].newValue === post.value);
  t('luu xong: tai lai + bao thanh cong', gets.length === 2 && /Đã lưu nội dung/.test(toasts.pop()));
  // luu: muc van bi cam sau khi luu -> canh bao
  calls.length = 0; getResp = { ok: true, items: ITEMS, raw: '{}' }; els['cfg-mh-0'] = { value: 'khác' }; await ctx._cfgMenhSave(); t('luu xong con muc dinh tu cam -> canh bao so muc', /1 mục dính từ cấm/.test(toasts.pop()));
  // qua dai
  calls.length = 0; els['cfg-mh-0'] = { value: 'x'.repeat(1501) }; const g0 = gets.length; await ctx._cfgMenhSave(); t('qua 1500 ky tu: bao ten muc, KHONG gui', calls.length === 0 && /Topaz.*1500/.test(toasts.pop()) && gets.length === g0);
  // khong doi
  ctx._cfgMenh.rawStr = '{"da":{},"ngoc":{},"chung":{}}'; els['cfg-mh-0'] = { value: 'Topaz mặc định' }; getResp = { ok: true, items: ITEMS, raw: '{"da":{},"ngoc":{},"chung":{}}' }; calls.length = 0; await ctx._cfgMenhSave();
  t('khong doi gi: van gui nhung KHONG ghi nhat ky, bao "Khong co thay doi"', calls.length === 1 && /Không có thay đổi/.test(toasts.pop()));
  // ve mac dinh
  calls.length = 0; confirmAns = false; await ctx._cfgMenhSave(true); t('ve mac dinh: huy xac nhan -> khong gui', calls.length === 0);
  confirmAns = true; await ctx._cfgMenhSave(true); t('ve mac dinh: xac nhan -> gui cfg rong', calls[0].value === '{"da":{},"ngoc":{},"chung":{}}');
  // loi server
  calls.length = 0; postResp = { error: 'Chi admin (da dang nhap) moi duoc sua' }; const g1 = gets.length; els['cfg-mh-0'] = { value: 'abc' }; await ctx._cfgMenhSave(); t('khong phai admin: bao "Luu loi", KHONG tai lai', /Lưu lỗi/.test(toasts.pop()) && gets.length === g1);
  // loi tai
  postResp = {}; getResp = { ok: false, error: 'Chi admin moi duoc xem/sua noi dung Meo AI.', code: 'FORBIDDEN' }; await ctx._cfgMenhLoad(); t('tai loi: state error + thong bao + nut thu lai', ctx._cfgMenh.state === 'error' && /↻ Thử lại/.test(ctx._cfgMenhHtml_()) && /Chi admin/.test(ctx._cfgMenhHtml_()));
  console.log(fail ? 'FAILED ' + fail : 'ALL CFG MENH UI TESTS PASSED'); process.exit(fail ? 1 : 0);
})();
