#!/usr/bin/env node
// Test DOI CHIEU SQL that (S1b): view care_obj_v + ham sb_care_full() (supabase/schema.sql muc 9) phai tra DUNG nhu careObjFromRow_ cua GAS.
// Can 1 Postgres that: dat SB_PG_TEST="host:port[:user]" (vd "/tmp:5544:postgres" voi socket unix). Khong dat -> bo qua (in SKIP, exit 0) de CI khong co Postgres van xanh.
// Chay: SB_PG_TEST=/tmp:5544:postgres node tools/test-supabase-view.js   -> "ALL VIEW PARITY TESTS PASSED".
const fs = require('fs'), vm = require('vm'), path = require('path'), cp = require('child_process');
const spec = process.env.SB_PG_TEST;
if (!spec) { console.log('SKIP test-supabase-view (chua dat SB_PG_TEST).'); process.exit(0); }
const [host, port, user] = spec.split(':');
const src = fs.readFileSync(path.join(__dirname, '..', 'gas_v13.js'), 'utf8');
const schema = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'schema.sql'), 'utf8');
function fnSrc(name) {
  const i = src.indexOf('function ' + name + '('); let d = 0;
  for (let j = src.indexOf('{', i); j < src.length; j++) { if (src[j] === '{') d++; else if (src[j] === '}' && --d === 0) return src.slice(i, j + 1); }
}
const ctx = {}; vm.createContext(ctx); vm.runInContext(fnSrc('careObjFromRow_'), ctx);
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const psql = (db, sql, args) => cp.execFileSync('psql', ['-h', host, '-p', port, '-U', user || 'postgres', '-d', db, '-v', 'ON_ERROR_STOP=1', '-qAt'].concat(args || []), { input: sql, encoding: 'utf8', maxBuffer: 1 << 28 });
const DB = 'sbview_test';
try { psql('postgres', 'drop database if exists ' + DB + ';'); } catch (e) {}
psql('postgres', 'create database ' + DB + ';');
const t0 = schema.indexOf('create table if not exists care_data'), t1 = schema.indexOf(');', t0) + 2;
const s9 = schema.slice(schema.indexOf('create or replace function sb_safe_jsonb'));
psql(DB, "do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if; if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if; end $$;\n" + schema.slice(t0, t1) + '\n' + s9);

const CARE_COLS = ['phone','status','zalo','cs','note','schedules','sched_goi','sched_goi_note','sched_sp','sched_sp_note','sched_cs','sched_cs_note','sched_hen','sched_hen_note','updated','kh_status','nick_zalos','birthday','zalo_set_by','name','custom','zalo_phones'];
const q = v => v === null ? 'null' : "'" + String(v).replace(/'/g, "''") + "'";
const rows = [];
const mk = (phone, o) => { const r = CARE_COLS.map(() => ''); r[0] = phone; Object.keys(o || {}).forEach(k => { r[CARE_COLS.indexOf(k)] = o[k]; }); return r; };
rows.push(mk('0900000001'));                                                                    // toan rong
rows.push(mk('0900000002', { status: 'Da mua', zalo: 'Da ket ban', cs: 'Lan', note: "co dau ' va \"", name: 'Nguyen Van A', birthday: '01/02/1990', kh_status: 'VIP', updated: '2026-11-29 10:00' }));
rows.push(mk('0900000003', { nick_zalos: '["a","b"]', zalo_set_by: '{"cs":"Lan","nick":"x","at":123}', custom: '{"f1":"v","tag":"VIP"}', zalo_phones: '["0911111111"]' }));
rows.push(mk('0900000004', { nick_zalos: 'khong phai json', zalo_set_by: '{hong', custom: '[1,2]', zalo_phones: '{"a":1}' }));   // hong / sai kieu -> mac dinh
rows.push(mk('0900000005', { custom: '{"tag":""}', zalo_phones: '' , nick_zalos: ''}));
rows.push(mk('0900000006', { custom: '{"tag":0}' }));
rows.push(mk('0900000007', { custom: '{"tag":false,"x":1}' }));
rows.push(mk('0900000008', { custom: '{"tag":"Khach Tiem Nang"}', zalo_set_by: 'null' }));
rows.push(mk('0900000009', { custom: '"chuoi"', nick_zalos: '[]', zalo_phones: '[]' }));
rows.push(mk('0900000010', { sched_goi: '2026-12-01', sched_goi_note: 'goi', sched_sp: 'a', sched_sp_note: 'b', sched_cs: 'c', sched_cs_note: 'd', sched_hen: 'e', sched_hen_note: 'f', schedules: 'g' }));
for (let i = 11; i < 400; i++) rows.push(mk('09' + String(10000000 + i), { cs: 'cs' + (i % 7), status: i % 2 ? 'A' : '', custom: i % 5 ? '' : '{"tag":"T' + i + '"}' }));
psql(DB, 'insert into care_data (' + CARE_COLS.join(',') + ') values\n' + rows.map(r => '(' + r.map(q).join(',') + ')').join(',\n') + ';\n' +
  "insert into care_data (phone, status) values ('', 'khong co sdt');\n");   // dong rong SDT phai bi bo qua (nhu readCare_)

const out = JSON.parse(psql(DB, 'select sb_care_full();'));
ok(Array.isArray(out) && out.length === rows.length, 'so dong: ' + (out && out.length) + ' vs ' + rows.length);
const want = rows.slice().sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0).map(r => ctx.careObjFromRow_(r));
for (let i = 0; i < want.length; i++) {
  const a = JSON.stringify(want[i], Object.keys(want[i]).sort()), b = JSON.stringify(out[i], Object.keys(out[i]).sort());
  ok(a === b, 'dong ' + want[i].phone + ' lech:\n GAS  ' + a + '\n SQL  ' + b);
}
// phai co DUNG cac khoa nhu GAS (khong thua/thieu)
ok(Object.keys(out[0]).sort().join() === Object.keys(want[0]).sort().join(), 'khac tap khoa');
// bang rong -> []
psql(DB, 'delete from care_data;');
ok(psql(DB, 'select sb_care_full();').trim() === '[]', 'bang rong -> []');
// anon / authenticated khong goi duoc
let denied = false; try { psql(DB, 'set role anon; select sb_care_full();'); } catch (e) { denied = true; }
ok(denied, 'anon KHONG duoc goi sb_care_full');
denied = false; try { psql(DB, 'set role authenticated; select * from care_obj_v;'); } catch (e) { denied = true; }
ok(denied, 'authenticated KHONG duoc doc care_obj_v');
psql('postgres', 'drop database ' + DB + ';');
console.log('ALL VIEW PARITY TESTS PASSED (' + want.length + ' dong)');
