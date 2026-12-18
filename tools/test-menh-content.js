#!/usr/bin/env node
// Test ADMIN SUA Y NGHIA DA/NGOC cua Meo AI (buoc 1/3): lib menhApplyContent_ + GAS menhContentCfg_/menhContentGet_/getKnowledge/AI block.
// Chay: node tools/test-menh-content.js -> "ALL MENH-CONTENT TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..'), GAS = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8');
// ---------- 1) thu vien web ----------
function webLib() { const w = vm.createContext({ console, Math, String, Number, Date, Object, Array, RegExp, JSON }); vm.runInContext(fs.readFileSync(path.join(root, 'js/79-b-menh-tinh.js'), 'utf8'), w); return { w, R: c => JSON.parse(vm.runInContext('JSON.stringify(' + c + ')', w)) }; }
{ const { w, R } = webLib(); const base = R("menhDaYNghia_(menhDaTim_('y nghia opal'))");
  ok(R('menhCatalog_().length') === 23 && R("menhCatalog_().filter(function(c){return c.kind==='chung'}).length") === 3, 'catalog: 23 muc (3 chung)');
  const n = R("menhApplyContent_({da:{'topaz':'Ý nghĩa Topaz do admin sửa.'},ngoc:{'Ngọc lam thủy':'Lam thủy sửa.'},chung:{'OPAL':'Opal sửa tay.'}})"); ok(n === 3, 'ap 3 muc (ten khong phan biet hoa/thuong/dau): ' + n);
  ok(/Opal sửa tay/.test(R("menhDaYNghia_(menhDaTim_('y nghia opal'))")), 'chung (opal) doi'); ok(/Ý nghĩa Topaz do admin sửa/.test(R("menhDaYNghia_(menhDaTim_('topaz co y nghia gi'))")), 'da (topaz) doi');
  ok(/ngọc không kén mệnh\): Lam thủy sửa\.$/m.test(R("menhDaYNghia_(menhDaTim_('ngoc lam thuy'))")), 'ngoc (lam thuy) doi, thay ca 2 doan'); ok(!/Gắn liền với sắc xanh trời/.test(R("menhDaYNghia_(menhDaTim_('ngoc lam thuy'))")), 'ngoc: doan mac dinh khong con');
  ok(R('menhDaReply_(menhTinh_(1990))').indexOf('Ngọc bên em có') > 0 && /Opal sửa tay/.test(R("menhDaYNghia_(menhDaTim_('opal'))")), 'menhDaReply_ van chay binh thuong sau khi ap noi dung');
  ok(R("menhApplyContent_({da:{'Topaz':'  '},ngoc:{'Khong co':'x'}})") === 0, 'ten la / noi dung rong -> bo qua');
  ok(R("menhDaYNghia_(menhDaTim_('y nghia opal'))") === base, 'sau cfg rong ve DUNG ban mac dinh (idempotent, khong tich luy)');
  R("menhApplyContent_({da:{'Topaz':'A'}})"); R("menhApplyContent_({da:{'Topaz':'B'}})"); ok(/B$/m.test(R("menhDaYNghia_(menhDaTim_('topaz'))")) && !/: A$/m.test(R("menhDaYNghia_(menhDaTim_('topaz'))")), 'goi lien tiep: lay cfg moi nhat');
  ok(R("menhApplyContent_({da:{'Topaz':'x'.repeat(5000)}}) && menhDaTim_('topaz')[0].y.length") === 1500, 'cat 1500 ky tu');
  ok(R("menhApplyContent_(null)") === 0 && R("menhApplyContent_(undefined)") === 0 && R("menhApplyContent_({da:'x',ngoc:5})") === 0, 'cfg sai kieu khong nem loi'); }
// ---------- 2) GAS ----------
const settings = {}, props = {};
const g = vm.createContext({ console, Date, JSON, Math, Object, Array, String, Number, RegExp, parseInt, isNaN, isFinite, encodeURIComponent, Logger: { log() {} },
  CacheService: { getScriptCache: () => ({ get: () => null, put() {}, remove() {} }) }, PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty() {} }) },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) }, ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } });
vm.runInContext(GAS, g, { filename: 'gas_v13.js' });
const USERS = { s1: { role: 'sale' }, ad: { role: 'admin' } };
g._sessUser_ = t => USERS[t] || null; g.getSetting_ = k => (settings[k] == null ? null : String(settings[k]));
const J = o => JSON.parse(o.getContent()), setCfg = o => { settings.menhContentCfg = typeof o === 'string' ? o : JSON.stringify(o); };
const call = c => JSON.parse(vm.runInContext('JSON.stringify(' + c + ')', g));
ok(JSON.stringify(call('menhContentCfg_()')) === '{"da":{},"ngoc":{},"chung":{},"rejected":[]}', 'chua co setting: rong');
setCfg({ da: { topaz: 'Topaz giúp người đeo thấy nhẹ nhàng, tập trung hơn.' }, ngoc: { 'Ngọc lam thủy': 'Ngọc lam thủy có sắc xanh dịu.' }, chung: { Opal: 'Opal sáng nhẹ.' }, da2: { x: 'y' } });
let c = call('menhContentCfg_()'); ok(c.da.Topaz && c.ngoc['Ngọc lam thủy'] && c.chung.Opal && c.rejected.length === 0, 'sach: ten chuan hoa ve ten goc, khong co rejected');
setCfg({ da: { Topaz: 'Topaz mang lại bình an và may mắn.', 'Thạch anh trắng': 'Hỗ trợ vận may.' }, chung: { 'Hắc nguyệt quang': 'Sự trầm ổn, thịnh vượng.' } });
c = call('menhContentCfg_()'); ok(Object.keys(c.da).length === 0 && Object.keys(c.chung).length === 0 && c.rejected.length === 3, 'dinh tu cam -> bi loai het (3 muc rejected)');
ok(c.rejected.some(r => r.ten === 'Topaz' && /mang lại/i.test(r.tu.join(','))) && c.rejected.some(r => r.ten === 'Thạch anh trắng' && r.tu.some(x => /vận may/i.test(x))), 'rejected ghi dung tu cam');
setCfg({ da: { Topaz: 'x'.repeat(2000), 'Aquamarine': '   ' } }); c = call('menhContentCfg_()'); ok(c.da.Topaz.length === 1500 && !c.da.Aquamarine, 'cat 1500 + bo noi dung trong');
setCfg({ da: { 'Đá không có thật': 'abc' }, ngoc: { 'Topaz': 'sai nhóm' } }); c = call('menhContentCfg_()'); ok(Object.keys(c.da).length === 0 && Object.keys(c.ngoc).length === 0 && c.rejected.length === 0, 'ten la / dung ten nhung sai nhom (Topaz khong phai ngoc) -> bo qua');
setCfg('{hong json'); ok(call('menhContentCfg_()').rejected.length === 0, 'JSON hong -> rong, khong nem loi'); setCfg('[1,2]'); ok(Object.keys(call('menhContentCfg_()').da).length === 0, 'JSON sai kieu -> rong');
// AI block + getKnowledge dung noi dung da sua
setCfg({ da: { Topaz: 'Topaz admin sửa rất riêng.' } }); g._menhContentApplied_ = false;
const blk = call("_daNgocAiBlock_('[TN khách]\\nkhách: topaz có ý nghĩa gì')"); ok(/Topaz admin sửa rất riêng/.test(blk), 'AI block (khach hoi y nghia) dung ban admin sua');
ok(/Topaz admin sửa rất riêng/.test(call("_daNgocAiBlock_('[TN khách]\\nkhách: topaz có ý nghĩa gì')")), 'goi lan 2 van dung (da ap 1 lan/request)');
const fc = call('_menhContentForClient_()'); ok(fc.da.Topaz && !fc.rejected, 'forClient: chi da/ngoc/chung, khong ro rejected');
ok(/bannedWords: readBannedWords_\(\), menhContent: _menhContentForClient_\(\)/.test(GAS), 'getKnowledge tra them menhContent');
// menhContentGet_: quyen + noi dung
ok(J(g.menhContentGet_({})).code === 'AUTH' && J(g.menhContentGet_({ token: 's1' })).code === 'FORBIDDEN', 'menhContentGet: anon->AUTH, sale->FORBIDDEN');
setCfg({ da: { Topaz: 'Topaz admin sửa rất riêng.', 'Thạch anh trắng': 'Hỗ trợ vận may.' } });
const get = J(g.menhContentGet_({ token: 'ad' })); const tp = get.items.find(i => i.ten === 'Topaz'), qa = get.items.find(i => i.ten === 'Thạch anh trắng'), op = get.items.find(i => i.ten === 'Opal');
ok(get.ok && get.items.length === 23, 'admin: 23 muc'); ok(tp.suaTay && tp.hienTai === 'Topaz admin sửa rất riêng.' && /đem đến|mang lại|sáng suốt/.test(tp.macDinh) && tp.macDinh !== tp.hienTai, 'Topaz: suaTay, hienTai = ban sua, macDinh = ban goc');
ok(!qa.suaTay && qa.biCam.length > 0 && qa.hienTai === qa.macDinh, 'Thach anh trang: bi cam -> dung mac dinh + liet ke tu cam'); ok(!op.suaTay && op.hienTai === op.macDinh && op.biCam.length === 0, 'muc khong sua: mac dinh');
ok(typeof get.raw === 'string' && /Topaz/.test(get.raw), 'tra raw de UI nap lai');
// dang ky
ok(/menhContentCfg: 1/.test(GAS.match(/var _ADMIN_ONLY_SETTING_KEYS_ = \{[^}]*\}/)[0]), 'menhContentCfg: chi admin ghi setSetting');
ok(/menhContentGet:1/.test(GAS.match(/var NTL_ACTIONS_ = \{[\s\S]*?\n\};/)[0]) && !/menhContentGet/.test(GAS.match(/var EXT_ALLOWED_ = \{[\s\S]*?\n\};/)[0]), 'NTL co menhContentGet; extension key KHONG goi duoc');
ok(/action === 'menhContentGet'\) return menhContentGet_\(p\)/.test(GAS), 'doGet dinh tuyen menhContentGet');
// ban sao extension co ham moi (dong bo)
['extension-pancake', 'extension-zalo'].forEach(d => ok(/function menhApplyContent_/.test(fs.readFileSync(path.join(root, d, 'ai-menh-tinh.js'), 'utf8')), d + ': co menhApplyContent_ (dong bo)'));
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL MENH-CONTENT TESTS PASSED'); process.exit(fails ? 1 : 0);
