#!/usr/bin/env node
// Test XEM MAU DON POS (gas_v13.js: posOrdersProbe_/_posShapeOf_/_posMaskStr_). Chay: node tools/test-pos-probe.js -> "ALL POS-PROBE TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path');
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log('FAIL ' + m); } else console.log('ok   ' + m); };
const root = path.join(__dirname, '..');
const ORDER = { id: 99, system_id: 123, status: 1, bill_full_name: 'Nguyen Van A', bill_phone_number: '0912345678', note: 'giao gio hanh chinh',
  tags: [{ name: 'S Lan' }], items: [{ quantity: 2, variation_info: { name: 'Vong', display_id: 'V01', retail_price: 500000 } }], total_price: 1000000, assigning_seller: { name: 'Lan Sale' } };
function makeEnv(mode, orders) {
  const env = { calls: [] };
  const ctx = { console, Date, JSON, Math, Object, Array, String, Number, parseInt, isNaN, encodeURIComponent, Logger: { log() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => ({ POS_API_KEY: 'KEYSECRET1234567' })[k] || null }) },
    UrlFetchApp: { fetch: (url) => { env.calls.push(url);
      if (/\/shops\?/.test(url)) return { getResponseCode: () => 200, getContentText: () => JSON.stringify({ success: true, shops: [{ id: 7, name: 'Shop A' }] }) };
      const filtered = /startDateTime/.test(url), boom = mode === 'boom' && /updateStatus=updated_at/.test(url);
      if (boom) throw new Error('loi mang ' + url);
      const code = /updateStatus=updated_at/.test(url) ? 400 : 200;   // gia lap 1 bien the bi POS tu choi
      return { getResponseCode: () => code, getContentText: () => JSON.stringify({ success: true, total_entries: filtered ? 2 : 50, total_pages: 1, data: orders || [ORDER, ORDER] }) }; } },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ setMimeType() { return this; }, getContent: () => s }) } };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8'), ctx, { filename: 'gas_v13.js' });
  ctx._sessUser_ = tok => tok === 'TOK-ADMIN' ? { username: 'duyenht', role: 'admin' } : tok === 'TOK-ADMIN2' ? { username: 'ngoc', role: 'admin' } : tok === 'TOK-CS' ? { username: 'lan', role: 'cs' } : null;
  env.post = d => JSON.parse(vm.runInContext('posOrdersProbe_(' + JSON.stringify(d) + ')', ctx).getContent());
  env.run = c => vm.runInContext(c, ctx);
  return env;
}
let e = makeEnv();
ok(e.post({}).code === 'AUTH' && e.post({ token: 'TOK-CS' }).code === 'FORBIDDEN' && e.calls.length === 0, 'chi admin; bi chan thi khong goi POS');
ok(e.post({ token: 'TOK-ADMIN2' }).code === 'FORBIDDEN' && e.calls.length === 0, 'admin khac duyenht cung bi chan, khong goi POS');
let r = e.post({ token: 'TOK-ADMIN', from: '2026-12-01', to: '2026-12-14' });
ok(r.ok && r.shop === 'Shop A' && r.tries.length === 3, 'goi thu 3 kieu tham so ngay');
ok(r.tries[0].http === 200 && r.tries[0].total === 2 && r.tries[0].count === 2, 'kieu epoch: tra so don + so dong');
ok(r.tries[1].http === 400 && !r.tries[1].paths, 'kieu updated_at bi 400 -> ghi nhan ma, khong vo');
ok(/updateStatus=inserted_at/.test(r.tries[0].variant) && /updateStatus=updated_at/.test(r.tries[1].variant) && r.tries[2].variant === 'khong loc ngay', 'ten 3 bien the: inserted_at / updated_at / khong loc');
ok(e.calls.filter(u => /orders\?/.test(u)).slice(0, 3).every((u, i) => i === 2 ? !/startDateTime/.test(u) : /updateStatus=(inserted_at|updated_at)&startDateTime=\d+&endDateTime=\d+/.test(u)) && !e.calls.some(u => /start_date/.test(u)), 'URL theo tai lieu: updateStatus + startDateTime/endDateTime; KHONG con start_date');
const T = r.tries[0];
ok(T.paths['items[]'] === 'object' && T.paths['items[].variation_info.display_id'] === 'string' && T.paths['tags'] === 'array[1]' && T.paths['total_price'] === 'number', 'cau truc: duong dan truong + kieu (ke ca mang long)');
const dump = JSON.stringify(r);
ok(dump.indexOf('0912345678') < 0 && dump.indexOf('Nguyen Van A') < 0 && dump.indexOf('giao gio') < 0, 'SDT, ten khach, ghi chu bi che trong mau');
ok(T.sample.bill_phone_number === '091***78' && T.sample.bill_full_name === 'Ng***', 'dang che: SDT 091***78, ten Ng***');
ok(dump.indexOf('KEYSECRET1234567') < 0, 'phan hoi khong chua API key');
e = makeEnv('boom'); r = e.post({ token: 'TOK-ADMIN', from: '2026-12-01' });
ok(r.ok && /api_key=\*\*\*/.test(r.tries[1].error) && JSON.stringify(r).indexOf('KEYSECRET1234567') < 0, 'loi mang: key trong URL bi che ***');
ok(e.post({ token: 'TOK-ADMIN', from: '01/12/2026' }).ok === false, 'ngay sai dinh dang bi tu choi');
ok(/&startDateTime=1764522000&endDateTime=1764608399/.test(makeEnv().run('0') === 0 ? (() => { const x = makeEnv(); x.post({ token: 'TOK-ADMIN', from: '2025-12-01', to: '2025-12-01' }); return x.calls.join(' '); })() : ''), 'epoch tinh theo gio Viet Nam (+7)');
ok(/action === 'posOrdersProbe'\)\s+return posOrdersProbe_\(data\)/.test(fs.readFileSync(path.join(root, 'gas_v13.js'), 'utf8')), 'doPost noi action posOrdersProbe');
// ── Tom tat nguon don (Duyen 2026-12-15: don Tiktok co account=null/page_id=null → can xem don FACEBOOK co ID Page o truong nao) ──
const FB = { id: 'M1', order_sources_name: 'Facebook', order_sources: '-1', account: '595079630356410', account_name: 'Hien Tour', page_id: null, conversation_id: '595079630356410_123', bill_full_name: 'Nguyen Van A', bill_phone_number: '0912345678' };
const FB2 = { id: 'M3', order_sources_name: 'Facebook', account: null, account_name: '', page_id: null };
const TT = { id: 'M2', order_sources_name: 'Tiktok', account: null, account_name: 'x', page_id: null };
e = makeEnv('ok', [TT, FB, FB2]);
r = e.post({ token: 'TOK-ADMIN', from: '2026-12-01' });
ok(r.ok && r.nguon && r.nguon.n === 3 && r.tries.length === 3, 'probe tra them muc nguon, 3 kieu cu van nguyen');
ok(r.nguon.byNguon.Facebook.n === 2 && r.nguon.byNguon.Facebook.account === 1 && r.nguon.byNguon.Facebook.conversation_id === 1 && r.nguon.byNguon.Facebook.page_id === undefined, 'dem so don CO gia tri tung truong theo nguon (Facebook: 1/2 co account, 0 co page_id)');
ok(r.nguon.byNguon.Tiktok.account_name === 1 && r.nguon.byNguon.Tiktok.account === undefined, 'Tiktok: account_name co, account khong');
ok(r.nguon.rows[0].src === 'Facebook' && r.nguon.rows[r.nguon.rows.length - 1].src === 'Tiktok' && r.nguon.rows[0].account === '595079630356410', 'don mau uu tien nguon khong phai Tiktok, hien dung account');
ok(!/Nguyen Van A|0912345678/.test(JSON.stringify(r.nguon)), 'tom tat nguon KHONG chua ten/SDT khach');
console.log(fails ? '\n' + fails + ' FAIL' : '\nALL POS-PROBE TESTS PASSED'); process.exit(fails ? 1 : 0);
