-- pgTAP tests for the submission rate limits (migration 20261202090000).
-- Proves: verifications ≤ 3/24h, reports ≤ 10/24h, placement_reports ≤ 5/24h
-- for every non-staff account; rows older than 24h fall out of the window;
-- moderators are exempt. The raised markers follow the app contract
-- ('rate_limit:<surface>') and are asserted together with the SQLSTATE.

set search_path = public, extensions;

begin;
select plan(10);

create or replace function pg_temp.try_msg(action text, who text)
returns text language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || who || '"}', true);
  execute action;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  return null;
exception when others then
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  -- literal '00000' on the success path is not needed here: every call
  -- intends to capture the error (see the SQLSTATE-leak note in CLAUDE.md)
  return sqlstate || ':' || sqlerrm;
end $$;

create or replace function pg_temp.as_user(action text, who text)
returns void language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || who || '"}', true);
  execute action;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
exception when others then
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  raise;
end $$;

-- ── fixtures (service role) ──────────────────────────────────────────────────
insert into public.colleges (id, slug, name, city, state, type, email_domains) values
  ('ccc00000-0000-4000-8000-00000000cc07', 'taptest-college-seven', 'TapTest College Seven', 'Tapville', 'Teststate', 'government', '{taptest7.example}');

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaa00000-0000-4000-8000-0000000000d1', 'tu31@taptest.example', '{}'), -- member: verifications + reports
  ('aaa00000-0000-4000-8000-0000000000d2', 'tu32@taptest.example', '{}'), -- fresh moderator
  ('aaa00000-0000-4000-8000-0000000000d3', 'tu33@taptest.example', '{}'), -- member: placement reports (verified)
  ('aaa00000-0000-4000-8000-0000000000d4', 'tu34@taptest.example', '{}'); -- fresh moderator: placement reports

update public.users set role = 'moderator'
  where id in ('aaa00000-0000-4000-8000-0000000000d2', 'aaa00000-0000-4000-8000-0000000000d4');

-- approved email verification so the member can insert placement reports (RLS)
insert into public.verifications (id, user_id, college_id, kind, method, email_hash, status, verified_at)
values ('80000000-0000-4000-8000-0000000008d3', 'aaa00000-0000-4000-8000-0000000000d3',
  'ccc00000-0000-4000-8000-00000000cc07', 'student', 'email',
  md5('tap:103') || md5('tap:salt103'), 'approved', now());

-- ── 1) verifications: 3 allowed, 4th within 24h blocked ──────────────────────
select pg_temp.as_user($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008e1', 'aaa00000-0000-4000-8000-0000000000d1',
    'ccc00000-0000-4000-8000-00000000cc07', 'student', 'id', 'verification-ids/tap-d1-a.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000d1');
select pg_temp.as_user($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008e2', 'aaa00000-0000-4000-8000-0000000000d1',
    'ccc00000-0000-4000-8000-00000000cc07', 'student', 'id', 'verification-ids/tap-d1-b.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000d1');
select pg_temp.as_user($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008e3', 'aaa00000-0000-4000-8000-0000000000d1',
    'ccc00000-0000-4000-8000-00000000cc07', 'student', 'id', 'verification-ids/tap-d1-c.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000d1');

select is(
  (select count(*)::int from public.verifications
    where user_id = 'aaa00000-0000-4000-8000-0000000000d1' and status = 'pending'),
  3, 'three verification attempts within 24h are allowed');

select is(pg_temp.try_msg($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008e4', 'aaa00000-0000-4000-8000-0000000000d1',
    'ccc00000-0000-4000-8000-00000000cc07', 'student', 'id', 'verification-ids/tap-d1-d.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000d1'),
  'P0001:rate_limit:verification',
  'the 4th verification attempt in 24h raises the app-contract marker');

-- ── 2) rows older than 24h fall out of the window ────────────────────────────
update public.verifications set created_at = now() - interval '2 days'
  where user_id = 'aaa00000-0000-4000-8000-0000000000d1' and status = 'pending';

select pg_temp.as_user($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008e5', 'aaa00000-0000-4000-8000-0000000000d1',
    'ccc00000-0000-4000-8000-00000000cc07', 'student', 'id', 'verification-ids/tap-d1-e.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000d1');

select is(
  (select count(*)::int from public.verifications
    where user_id = 'aaa00000-0000-4000-8000-0000000000d1' and status = 'pending'),
  4, 'after the window rolls, the next attempt is allowed again');

-- ── 3) moderators are exempt (fresh account, role-based) ─────────────────────
select pg_temp.as_user($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008f1', 'aaa00000-0000-4000-8000-0000000000d2',
    'ccc00000-0000-4000-8000-00000000cc07', 'student', 'id', 'verification-ids/tap-d2-a.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000d2');
select pg_temp.as_user($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008f2', 'aaa00000-0000-4000-8000-0000000000d2',
    'ccc00000-0000-4000-8000-00000000cc07', 'student', 'id', 'verification-ids/tap-d2-b.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000d2');
select pg_temp.as_user($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008f3', 'aaa00000-0000-4000-8000-0000000000d2',
    'ccc00000-0000-4000-8000-00000000cc07', 'student', 'id', 'verification-ids/tap-d2-c.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000d2');
select pg_temp.as_user($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008f4', 'aaa00000-0000-4000-8000-0000000000d2',
    'ccc00000-0000-4000-8000-00000000cc07', 'student', 'id', 'verification-ids/tap-d2-d.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000d2');

select is(
  (select count(*)::int from public.verifications
    where user_id = 'aaa00000-0000-4000-8000-0000000000d2'),
  4, 'fresh moderator account is exempt from the verification limit');

-- ── 4) reports: 10 allowed, 11th within 24h blocked ──────────────────────────
insert into public.reports (reporter_id, target_type, target_id, reason)
select 'aaa00000-0000-4000-8000-0000000000d1', 'post', '60000000-0000-4000-8000-00000000d001', 'spam'
from generate_series(1, 10);

select is(
  (select count(*)::int from public.reports where reporter_id = 'aaa00000-0000-4000-8000-0000000000d1'),
  10, 'ten reports within 24h are allowed');

select is(pg_temp.try_msg($ta$
  insert into public.reports (reporter_id, target_type, target_id, reason)
  values ('aaa00000-0000-4000-8000-0000000000d1', 'post', '60000000-0000-4000-8000-00000000d001', 'spam')
$ta$, 'aaa00000-0000-4000-8000-0000000000d1'),
  'P0001:rate_limit:report',
  'the 11th report in 24h raises the app-contract marker');

-- ── 5) the report window rolls too ───────────────────────────────────────────
update public.reports set created_at = now() - interval '2 days'
  where reporter_id = 'aaa00000-0000-4000-8000-0000000000d1'
  and target_id = '60000000-0000-4000-8000-00000000d001'
  and reason = 'spam'
  and ctid = (select min(ctid) from public.reports
    where reporter_id = 'aaa00000-0000-4000-8000-0000000000d1');

select pg_temp.as_user($ta$
  insert into public.reports (reporter_id, target_type, target_id, reason)
  values ('aaa00000-0000-4000-8000-0000000000d1', 'post', '60000000-0000-4000-8000-00000000d001', 'other')
$ta$, 'aaa00000-0000-4000-8000-0000000000d1');

select is(
  (select count(*)::int from public.reports where reporter_id = 'aaa00000-0000-4000-8000-0000000000d1'),
  11, 'after the report window rolls, the next report is allowed again');

-- ── 6) placement_reports: 5 allowed, 6th within 24h blocked ──────────────────
insert into public.placement_reports (user_id, college_id, branch, year, median_lpa)
select 'aaa00000-0000-4000-8000-0000000000d3', 'ccc00000-0000-4000-8000-00000000cc07', 'CSE', 2025, 12.5
from generate_series(1, 5);

select is(
  (select count(*)::int from public.placement_reports
    where user_id = 'aaa00000-0000-4000-8000-0000000000d3'),
  5, 'five placement reports within 24h are allowed (verified member)');

select is(pg_temp.try_msg($ta$
  insert into public.placement_reports (user_id, college_id, branch, year, median_lpa)
  values ('aaa00000-0000-4000-8000-0000000000d3', 'ccc00000-0000-4000-8000-00000000cc07', 'CSE', 2025, 12.5)
$ta$, 'aaa00000-0000-4000-8000-0000000000d3'),
  'P0001:rate_limit:placement_report',
  'the 6th placement report in 24h raises the app-contract marker');

-- ── 7) moderators are exempt on placement reports too ────────────────────────
insert into public.placement_reports (user_id, college_id, branch, year, median_lpa)
select 'aaa00000-0000-4000-8000-0000000000d4', 'ccc00000-0000-4000-8000-00000000cc07', 'CSE', 2025, 12.5
from generate_series(1, 6);

select is(
  (select count(*)::int from public.placement_reports
    where user_id = 'aaa00000-0000-4000-8000-0000000000d4'),
  6, 'moderator is exempt from the placement-report limit');

rollback;
