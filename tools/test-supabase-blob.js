#!/usr/bin/env node
// Test SQL THAT (S2c): bang sb_blob + ham sb_blob_get(k, max_age_sec) (supabase/schema.sql muc 10).
// Hop dong: CHI tra body khi ok=true VA updated_at con moi VA body khong null; con lai tra NULL (Worker -> chuyen GAS). Body tra ve DUNG NGUYEN VAN (khong boc them lop).
// Can 1 Postgres that: dat SB_PG_TEST="host:port[:user]" (vd "/tmp:5544:postgres"). Khong dat -> SKIP (exit 0).
// Chay: SB_PG_TEST=/tmp:5544:postgres node tools/test-supabase-blob.js   -> "ALL BLOB SQL TESTS PASSED".
const fs = require('fs'), path = require('path'), cp = require('child_process');
const spec = process.env.SB_PG_TEST;
if (!spec) { console.log('SKIP test-supabase-blob (chua dat SB_PG_TEST).'); process.exit(0); }
const [host, port, user] = spec.split(':');
const schema = fs.readFileSync(path.join(__dirname, '..', 'supabase', 'schema.sql'), 'utf8');
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } console.log('OK   ' + m); };
const psql = (db, sql) => cp.execFileSync(process.env.SB_PSQL || 'psql', ['-h', host, '-p', port, '-U', user || 'postgres', '-d', db, '-v', 'ON_ERROR_STOP=1', '-qAt'], { input: sql, encoding: 'utf8' }).trim();
const DB = 'sbblob_test';
try { psql('postgres', 'drop database if exists ' + DB + ';'); } catch (e) {}
psql('postgres', 'create database ' + DB + ';');
const s10 = schema.slice(schema.indexOf('create table if not exists sb_blob'));
psql(DB, "do $$ begin if not exists (select 1 from pg_roles where rolname='anon') then create role anon; end if; if not exists (select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if; end $$;");
psql(DB, s10); psql(DB, s10);   // chay 2 lan: idempotent nhu workflow deploy-supabase
const BODY = { phones: ['0900000001'], saleByPhone: { '0900000001': ['lan', 'Ninh \u00d4ng'] }, orderCountByPhone: { '0900000001': 3 }, lastDateByPhone: { '0900000001': '2026-11-28' }, statsByPhone: { '0900000001': { n: 2, rev: 3300000 } } };
const text = JSON.stringify(BODY).replace(/'/g, "''");
psql(DB, "insert into sb_blob (key, body, ok, n_bytes) values ('donPhones', '" + text + "'::jsonb, true, 10);");
const get = (k, age) => psql(DB, "select sb_blob_get('" + k + "'" + (age === undefined ? '' : ', ' + age) + ");");
const canon = v => Array.isArray(v) ? v.map(canon) : v && typeof v === 'object' ? Object.keys(v).sort().reduce((o, k) => (o[k] = canon(v[k]), o), {}) : v;   // jsonb sap lai thu tu khoa -> so khong phu thuoc thu tu
const same = (a, b) => JSON.stringify(canon(JSON.parse(a))) === JSON.stringify(canon(b));
ok(same(get('donPhones'), BODY), 'ok=true + moi -> tra DUNG body (khong boc lop, giu nguyen tieng Viet/ky tu dac biet)');
ok(get('khongco') === '', 'khong co key -> NULL');
psql(DB, "update sb_blob set ok = false where key = 'donPhones';");
ok(get('donPhones') === '', 'ok=false (GAS vua huy vi don doi) -> NULL');
psql(DB, "update sb_blob set ok = true, updated_at = now() - interval '30 minutes' where key = 'donPhones';");
ok(get('donPhones') === '', 'cu hon 1200s mac dinh -> NULL');
ok(same(get('donPhones', 3600), BODY), 'max_age_sec=3600 -> van tra (bo loc tuoi theo tham so)');
psql(DB, "update sb_blob set updated_at = now() - interval '5 seconds' where key = 'donPhones';");
ok(get('donPhones', 10) !== '' && get('donPhones', 2) === '', 'moc tuoi tinh dung theo giay (5s: qua 10s, truot 2s)');
ok(get('donPhones', 0) === '' && get('donPhones', -5) === '', 'max_age_sec <=0 khong lam mo cong (ep ve >=1s)');
psql(DB, "update sb_blob set body = null, updated_at = now() where key = 'donPhones';");
ok(get('donPhones') === '', 'body null -> NULL');
psql(DB, "update sb_blob set body = '[]'::jsonb where key = 'donPhones';");
ok(get('donPhones') === '[]', 'body la mang rong hop le van tra (khong nham voi null)');
const rls = psql(DB, "select relrowsecurity from pg_class where relname = 'sb_blob';");
ok(rls === 't', 'sb_blob bat RLS (anon key khong doc duoc)');
const priv = psql(DB, "select has_table_privilege('anon','sb_blob','select') or has_table_privilege('authenticated','sb_blob','select') or has_function_privilege('anon','sb_blob_get(text,integer)','execute');");
ok(priv === 'f', 'anon/authenticated bi revoke bang va ham');
psql('postgres', 'drop database if exists ' + DB + ';');
console.log('ALL BLOB SQL TESTS PASSED');
