#!/usr/bin/env node
// Test B4: TU DONG GHI DON BASE DINH KY (gas_v13.js: _baseAutoTickRun_, baseAutoStatus_, baseAutoTrigger_, installBaseAutoTrigger_...).
// Chay: node tools/test-base-auto.js -> "ALL BASE-AUTO TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..'), GAS = fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), KEY = 'basekey0123456789abcdef0123456789', CFG = { BASE_API_KEY: KEY, BASE_DOMAIN: 'workflow.congty.com' };
const JOB = (o) => Object.assign({ id: '5001', status: '0', state: 'active', stage_export: { id: '9', name: 'Chốt đơn', metatype: 'done' }, since: '1797581299', finish_at: '0', creator_username: 'hoa', username: 'lan', name: '0912345678', title: 'x',
  content: '<p>NHẪN</p>', data: { counter_code: 'B1T12/2026' }, form: [{ id: 'tong_gia_tri_don_hang_ko_ship', value: '3500000' }, { id: 'kenh_ban', value: 'Facebook', display: 'Facebook' }, { id: 'sale', value: 'hoa' }] }, o || {});
function makeEnv(cfg, byFlow, settings, importReply, trig) {
  const props = Object.assign({}, cfg), env = { calls: [], imports: [], props, triggers: trig || [], created: [], deleted: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, RegExp, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => (k in props ? props[k] : null), setProperty(k, v) { props[k] = v; }, deleteProperty(k) { delete props[k]; } }) },
    CacheService: { getScriptCache: () => ({ remove() {} }) },
    ScriptApp: { getProjectTriggers: () => env.triggers.slice(), deleteTrigger: t => { env.deleted.push(t.fn); env.triggers = env.triggers.filter(x => x !== t); },
      newTrigger: fn => ({ timeBased: () => ({ everyMinutes: n => ({ create: () => { if (env.createThrows) throw new Error('Authorization required'); const t = { fn, getHandlerFunction: () => fn, every: n }; env.triggers.push(t); env.created.push({ fn, n }); return t; } }) }) }) },
    UrlFetchApp: { fetch: (url, o) => { const p = o.payload || {}; env.calls.push({ url, payload: p }); const r = (byFlow || {})[p.id] || { code: 200, body: { code: 1, total_items: '1', jobs: [JOB({ id: 'X' + p.id })] } };
      if (r.throw) throw new Error(r.throw); return { getResponseCode: () => r.code, getContentText: () => JSON.stringify(r.body) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx); vm.runInContext(GAS, ctx, { filename: 'gas_v13.js' });
  ctx._sessUser_ = t => t === 'TOK-ADMIN' ? { username: 'duyenht', role: 'admin' } : t === 'TOK-ADMIN2' ? { username: 'ngoc', role: 'admin' } : null;
  ctx.getSetting_ = k => (settings && k in settings) ? settings[k] : null;
  ctx.doImportSheetRows_ = (sheet, rows, dry, upd, who) => { env.imports.push({ sheet, rows, dry, upd, who }); const rep = importReply ? importReply(dry, rows) : { ok: true, written: rows.length, skippedExisting: 0, updatedRows: 0, batchId: 'B7' }; return ctx.jsonOut_(rep); };
  env.tick = o => vm.runInContext('_baseAutoTickRun_(' + JSON.stringify(o || {}) + ')', ctx);
  env.act = (fn, d) => JSON.parse(vm.runInContext(fn + '(' + JSON.stringify(d) + ')', ctx).getContent());
  env.route = (a, d) => JSON.parse(vm.runInContext('doPostCore_(' + JSON.stringify({ postData: { contents: JSON.stringify(Object.assign({ action: a }, d)) } }) + ')', ctx).getContent());
  env.run = c => vm.runInContext(c, ctx); env.last = () => JSON.parse(props.BASE_AUTO_TICK || 'null');
  return env;
}
const vnDay = (back) => { const d = new Date(Date.now() + 7 * 3600e3 - back * 86400e3), p = x => (x < 10 ? '0' : '') + x; return p(d.getUTCDate()) + '/' + p(d.getUTCMonth() + 1) + '/' + d.getUTCFullYear(); };

// ── tick: ghi that, tat ca luong, 2 ngay, limit 500, gom 1 lan nhap ──
let e = makeEnv(CFG); let l = JSON.parse(JSON.stringify(e.run('_baseAutoTickRun_({ clock: function () { return 1797000000000; } })')));
ok(l.ok === true && l.written === 3 && l.fetched === 3 && l.days === 2 && l.batchId === 'B7' && typeof l.ms === 'number', 'tick: ghi 3 dong (3 luong), 2 ngay, co batchId');
ok(e.calls.map(c => c.payload.id).join() === '12747,10641,11963' && e.calls.every(c => c.payload.limit === 500 && c.payload.updated_from === vnDay(1) && c.payload.access_token_v2 === KEY && c.url.indexOf(KEY) < 0), 'tick: moi luong limit 500, updated_from = hom qua (2 ngay), khoa trong body');
ok(e.imports.length === 1 && e.imports[0].dry === false && e.imports[0].sheet === 'base' && e.imports[0].upd === true && e.imports[0].who === 'Tự động (Base)' && e.imports[0].rows.length === 3, 'tick: 1 lan nhap THAT (dryRun=false), sheet base, cap nhat dong cu, nguoi ghi "Tự động (Base)"');
ok(e.last() && e.last().ok === true && e.last().written === 3 && e.last().t === new Date(1797000000000).toISOString(), 'tick: luu BASE_AUTO_TICK de man hinh hien lan chay gan nhat');
ok(e.run('baseAutoTick_()').ok === true && e.imports.length === 1 && e.last().unchanged === true && e.last().written === 0, 'tick lan 2 cung du lieu Base → BO QUA ghi (khong khoa/doc sheet/danh dau Supabase), log.unchanged');
e.props.BASE_SYNC_FP = 'x'; ok(e.run('baseAutoTick_()').ok === true && e.imports.length === 2 && !e.last().unchanged, 'du lieu doi (dau van tay khac) → ghi lai; ham trigger chay khong tham so');
ok(e.run('baseAutoTick_()').unchanged === true && e.imports.length === 2, 'sau khi ghi thanh cong van tay duoc luu → tick ke tiep bo qua');
{ const b = makeEnv(CFG, null, null, () => ({ error: 'Dang xu ly 1 lan nhap khac' })); b.tick(); b.tick(); ok(b.imports.length === 2 && !b.props.BASE_SYNC_FP, 'khoa ban/loi ghi → KHONG luu van tay, lan sau thu lai'); }
{ const d = makeEnv(CFG); d.run('_baseOrdersImportAllCore_({ days: 2, limit: 500, dryRun: true, skipUnchanged: true })'); d.run('_baseOrdersImportAllCore_({ days: 2, limit: 500, dryRun: true, skipUnchanged: true })'); ok(!d.props.BASE_SYNC_FP && d.imports.length === 2, 'xem truoc (dryRun) khong bao gio bo qua / luu van tay'); }
// so ngay tu Settings
for (const [v, want] of [[5, 5], ['7', 7], [1, 1], [0, 2], [8, 2], ['abc', 2], ['', 2], [null, 2], [-3, 2], [2.9, 2]]) { const x = makeEnv(CFG, null, v === null ? {} : { baseAutoDays: v }); x.tick(); ok(x.calls[0].payload.updated_from === vnDay(want - 1) && x.last().days === want, 'baseAutoDays=' + JSON.stringify(v) + ' -> ' + want + ' ngay'); }
// luong POS bi loai, Settings luong
e = makeEnv(CFG, null, { baseImportFlows: '12747,15444' }); e.tick(); ok(e.calls.map(c => c.payload.id).join() === '12747' && e.imports[0].rows.length === 1, 'luong POS 15444 bi loai khoi tick');
// chua gan API: khong ghi, khong nem
e = makeEnv({}); l = e.tick(); ok(l.ok === false && /Chua gan/.test(l.error) && !e.imports.length && !e.calls.length && e.last().ok === false, 'chua gan API Base: log loi, khong goi mang, khong ghi, khong nem');
// 1 luong loi => khong ghi gi
e = makeEnv(CFG, { '10641': { code: 500, body: {} } }); l = e.tick(); ok(l.ok === false && l.failedFlows.join() === '10641' && /KHONG ghi/.test(l.error) && !e.imports.length, 'tick: 1 luong loi -> KHONG ghi gi (tranh ghi thieu), log failedFlows');
// loi mang chua khoa => khong lo khoa, khong nem
e = makeEnv(CFG, { '12747': { throw: 'Request failed access_token_v2=' + KEY } }); let threw = false; try { l = e.tick(); } catch (x) { threw = true; }
ok(!threw && l.ok === false && JSON.stringify(e.last()).indexOf(KEY) < 0 && !e.imports.length, 'loi mang chua khoa: khong nem ra ngoai, log khong lo khoa, khong ghi');
// loi bat ngo trong ghi => bat, ghi log
e = makeEnv(CFG); e.run('doImportSheetRows_ = function(){ throw new Error("sheet hong " + "' + KEY + '"); }'); threw = false; try { l = e.tick(); } catch (x) { threw = true; }
ok(!threw && l.ok === false && /sheet hong/.test(l.error) && JSON.stringify(e.last()).indexOf(KEY) < 0, 'ghi sheet nem loi bat ngo: bat lai, log co loi, khong lo khoa');
// loi NGOAI Y MUON ben trong loi (anh xa job hong) → vao catch cua tick: khong nem, log co loi, khong lo khoa
e = makeEnv(CFG); e.run('baseJobToDtRow_ = function(){ throw new Error("anh xa hong " + "' + KEY + '"); }'); threw = false; try { l = e.tick(); } catch (x) { threw = true; }
ok(!threw && l.ok === false && /anh xa hong/.test(l.error) && JSON.stringify(e.last()).indexOf(KEY) < 0 && !e.imports.length && e.last().error === l.error, 'loi bat ngo trong loi (anh xa job): tick KHONG nem, log co loi da loc khoa, khong ghi');
// khoa nhap dang ban => busy (khong phai loi that)
e = makeEnv(CFG, null, null, () => ({ error: 'Hệ thống đang xử lý 1 lần nhập khác — đợi vài giây rồi bấm lại (KHÔNG bấm liên tục).' })); l = e.tick();
ok(l.ok === false && l.busy === true, 'khoa nhap ban -> log.busy = true');
e = makeEnv(CFG, null, null, () => ({ error: 'Khong tim thay sheet' })); l = e.tick(); ok(l.ok === false && l.busy === false && /Khong tim thay/.test(l.error), 'loi khac -> busy = false, giu thong bao');
// cat bot + thieu tien duoc bao
e = makeEnv(CFG, { '12747': { code: 200, body: { code: 1, total_items: '900', jobs: [JOB({ id: 'A1', form: [] })] } } }); l = e.tick(); ok(l.ok === true && l.truncated === true && l.khongTien >= 1, 'bi cat bot (tong 900 > doc duoc) + thieu tien duoc bao trong log');
e = makeEnv(CFG); l = e.tick(); ok(!('truncated' in l) && !('khongTien' in l), 'khong cat bot/khong thieu tien: log gon (khong co truong thua)');
// idempotent: lan 2 khong them (mock bao skippedExisting)
e = makeEnv(CFG, null, null, (dry, rows) => ({ ok: true, written: 0, skippedExisting: rows.length, updatedRows: 0 })); l = e.tick(); ok(l.ok && l.written === 0 && l.skippedExisting === 3, 'lan chay lap: written 0, skippedExisting 3 (log dung)');

// ── trigger ──
e = makeEnv(CFG); ok(e.run('installBaseAutoTrigger_()').indexOf('Da tao') === 0 && e.created.length === 1 && e.created[0].fn === 'baseAutoTick_' && e.created[0].n === 10, 'cai trigger: baseAutoTick_ moi 10 phut (nhu POS)');
ok(/da ton tai/.test(e.run('installBaseAutoTrigger_()')) && e.created.length === 1, 'cai lan 2: khong tao them (khong chay doi)');
e = makeEnv(CFG, null, null, null, [{ fn: 'baseAutoTick_', getHandlerFunction: () => 'baseAutoTick_' }, { fn: 'posDongBoTick_', getHandlerFunction: () => 'posDongBoTick_' }, { fn: 'baseAutoTick_', getHandlerFunction: () => 'baseAutoTick_' }]);
ok(/Da go 2/.test(e.run('removeBaseAutoTrigger_()')) && e.deleted.join() === 'baseAutoTick_,baseAutoTick_' && e.triggers.length === 1 && e.triggers[0].fn === 'posDongBoTick_', 'go trigger: chi go baseAutoTick_ (2), KHONG dung trigger POS');
e = makeEnv(CFG); e.run('baseAutoCaiTrigger()'); ok(e.created.length === 1, 'ham chay tay baseAutoCaiTrigger cai duoc'); e.run('baseAutoGoTrigger()'); ok(e.triggers.length === 0, 'baseAutoGoTrigger go duoc');
e = makeEnv(CFG); const mr = e.run('baseAutoChayNgay()'); ok(mr.ok === true && e.imports.length === 1, 'ham chay tay baseAutoChayNgay ghi 1 lan');

// ── action: quyen + noi dung ──
for (const [fn, d] of [['baseAutoStatus_', {}], ['baseAutoTrigger_', { on: true }]]) {
  e = makeEnv(CFG); let r = e.act(fn, d); ok(r.code === 'AUTH' && !e.created.length, fn + ': khong token -> AUTH');
  r = e.act(fn, Object.assign({ token: 'TOK-ADMIN2' }, d)); ok(r.code === 'FORBIDDEN' && !e.created.length, fn + ': admin khac duyenht -> FORBIDDEN, khong dong trigger');
}
e = makeEnv(CFG, null, null, null, []); e.props.BASE_AUTO_TICK = JSON.stringify({ ok: true, written: 4 });
let st = e.act('baseAutoStatus_', { token: 'TOK-ADMIN' }); ok(st.ok && st.configured === true && st.trigger === false && st.triggerKnown === true && st.everyMinutes === 10 && st.days === 2 && st.flows.join() === '12747,10641,11963' && st.tick.written === 4, 'status: chua bat trigger, cau hinh du, 15 phut, 2 ngay, 3 luong, lan chay gan nhat');
ok(JSON.stringify(st).indexOf(KEY) < 0 && JSON.stringify(st).indexOf('workflow.congty') < 0, 'status: KHONG tra khoa/ten mien');
e = makeEnv(CFG, null, { baseImportFlows: '12747,15444', baseAutoDays: 4 }); st = e.act('baseAutoStatus_', { token: 'TOK-ADMIN' }); ok(st.flows.join() === '12747' && st.days === 4, 'status: luong bo POS + so ngay theo Settings');
st = makeEnv({}).act('baseAutoStatus_', { token: 'TOK-ADMIN' }); ok(st.ok && st.configured === false, 'status: chua gan API -> configured false');
// bat/tat
e = makeEnv(CFG); let r = e.act('baseAutoTrigger_', { token: 'TOK-ADMIN', on: true }); ok(r.ok && r.trigger === true && e.created.length === 1 && /Da tao/.test(r.message), 'bat: tao trigger, status trigger=true');
r = e.act('baseAutoTrigger_', { token: 'TOK-ADMIN', on: false }); ok(r.ok && r.trigger === false && e.triggers.length === 0 && /Da go 1/.test(r.message), 'tat: go trigger, status trigger=false');
for (const bad of [undefined, 'true', 1, 0, null]) { e = makeEnv(CFG); r = e.act('baseAutoTrigger_', Object.assign({ token: 'TOK-ADMIN' }, bad === undefined ? {} : { on: bad })); ok(r.ok === false && /on/.test(r.error) && !e.created.length && !e.deleted.length, 'on=' + JSON.stringify(bad) + ' -> tu choi, khong dong trigger (chi nhan true/false that)'); }
e = makeEnv({}); r = e.act('baseAutoTrigger_', { token: 'TOK-ADMIN', on: true }); ok(r.ok === false && /Chua gan/.test(r.error) && !e.created.length, 'chua gan API Base thi KHONG cho bat tu dong');
e = makeEnv({}); r = e.act('baseAutoTrigger_', { token: 'TOK-ADMIN', on: false }); ok(r.ok === true, 'chua gan API van TAT duoc');
e = makeEnv(CFG); e.createThrows = true; r = e.act('baseAutoTrigger_', { token: 'TOK-ADMIN', on: true }); ok(r.ok === false && /baseAutoCaiTrigger/.test(r.error), 'thieu quyen tao trigger: huong dan chay tay baseAutoCaiTrigger');
// dinh tuyen doPostCore_
e = makeEnv(CFG); ok(e.route('baseAutoStatus', { token: 'TOK-ADMIN' }).ok === true && e.route('baseAutoTrigger', { token: 'TOK-ADMIN', on: true }).trigger === true, 'doPost dinh tuyen baseAutoStatus + baseAutoTrigger');
ok(e.route('baseAutoStatus', {}).code === 'AUTH' && e.route('baseAutoTrigger', { on: true }).code === 'AUTH', 'qua doPost: khong token -> AUTH');
// action tay van dung loi: mac dinh 3 ngay, limit 100, chi xem truoc
e = makeEnv(CFG); const man = JSON.parse(e.run('baseOrdersImportAll_({token:"TOK-ADMIN"})').getContent()); ok(man.dryRun === true && man.days === 3 && man.limit === 100 && e.imports[0].dry === true && e.imports[0].who === 'duyenht', 'baseOrdersImportAll_ (nut tay) khong doi: xem truoc, 3 ngay, limit 100, nguoi ghi = username');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL BASE-AUTO TESTS PASSED'); process.exit(fails ? 1 : 0);
