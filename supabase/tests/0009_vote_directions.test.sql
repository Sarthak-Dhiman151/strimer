-- pgTAP tests for Reddit-style vote directions (migration 20261204090000).
-- Proves: value ∈ {1,-1} with 0 and 2 rejected; score/helpful_count are the
-- SUM of directions (can go negative); the trigger fires on UPDATE so a
-- direction switch recomputes; karma subtracts downvotes; the ban guard
-- (is_active_member) still gates vote inserts.

set search_path = public, extensions;

begin;
select plan(10);

create or replace function pg_temp.try_action(action text, who text)
returns text language plpgsql as $$
begin
  if who = 'service' then
    perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
    execute action; -- postgres superuser: RLS bypassed, constraint still fires
    perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
    return null;
  end if;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || who || '"}', true);
  execute action;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  return null;
exception when others then
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  return sqlstate;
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
  ('ccc00000-0000-4000-8000-00000000cc09', 'taptest-college-nine', 'TapTest College Nine', 'Tapville', 'Teststate', 'government', '{taptest9.example}');

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaa00000-0000-4000-8000-0000000000f1', 'tu51@taptest.example', '{}'), -- reviewer (verified)
  ('aaa00000-0000-4000-8000-0000000000f2', 'tu52@taptest.example', '{}'), -- voter A
  ('aaa00000-0000-4000-8000-0000000000f3', 'tu53@taptest.example', '{}'), -- voter B
  ('aaa00000-0000-4000-8000-0000000000f4', 'tu54@taptest.example', '{}'); -- banned voter

-- approved verification so f1 can write the review under RLS
insert into public.verifications (id, user_id, college_id, kind, method, email_hash, status, verified_at)
values ('80000000-0000-4000-8000-0000000008f1', 'aaa00000-0000-4000-8000-0000000000f1',
  'ccc00000-0000-4000-8000-00000000cc09', 'student', 'email',
  md5('tap:151') || md5('tap:salt151'), 'approved', now());

select pg_temp.as_user($ta$
  insert into public.reviews (id, user_id, college_id, branch, batch_year,
      academics, faculty, placements, campus_hostel, campus_life, value_for_money,
      title, pros, cons, would_choose_again, status)
  values ('50000000-0000-4000-8000-00000000f101', 'aaa00000-0000-4000-8000-0000000000f1',
    'ccc00000-0000-4000-8000-00000000cc09', 'CSE', 2025,
    4, 4, 4, 4, 4, 4, 'Vote direction review', 'In-depth teaching with labs that are genuinely well run every single semester on campus.', 'Placement support stays thin beyond the core companies, and admin paperwork crawls along slowly.', true, 'visible')
$ta$, 'aaa00000-0000-4000-8000-0000000000f1');

-- ── 1) one up + one down → helpful_count is the sum ─────────────────────────
select pg_temp.as_user($ta$
  insert into public.votes (user_id, target_type, target_id, value)
  values ('aaa00000-0000-4000-8000-0000000000f2', 'review', '50000000-0000-4000-8000-00000000f101', 1)
$ta$, 'aaa00000-0000-4000-8000-0000000000f2');
select pg_temp.as_user($ta$
  insert into public.votes (user_id, target_type, target_id, value)
  values ('aaa00000-0000-4000-8000-0000000000f3', 'review', '50000000-0000-4000-8000-00000000f101', -1)
$ta$, 'aaa00000-0000-4000-8000-0000000000f3');

select is(
  (select helpful_count from public.reviews where id = '50000000-0000-4000-8000-00000000f101'),
  0, 'mixed votes sum to a zero helpful_count');

-- ── 2) values outside {1,-1} are rejected ────────────────────────────────────
-- Members hit the RLS policy first (42501, evaluated before check constraints
-- — same ordering 0001 relies on); the check constraint itself is proven via
-- the service-role path (RLS bypassed → 23514).
select is(pg_temp.try_action($ta$
  insert into public.votes (user_id, target_type, target_id, value)
  values ('aaa00000-0000-4000-8000-0000000000f2', 'review', '50000000-0000-4000-8000-00000000f101', 0)
$ta$, 'aaa00000-0000-4000-8000-0000000000f2'), '42501',
  'value 0 fails the insert policy for members');

select is(pg_temp.try_action($ta$
  insert into public.votes (user_id, target_type, target_id, value)
  values ('aaa00000-0000-4000-8000-0000000000f2', 'review', '50000000-0000-4000-8000-00000000f101', 2)
$ta$, 'aaa00000-0000-4000-8000-0000000000f2'), '42501',
  'value 2 fails the insert policy for members');

select is(pg_temp.try_action($ta$
  insert into public.votes (id, user_id, target_type, target_id, value)
  values ('90000000-0000-4000-8000-00000000f901', 'aaa00000-0000-4000-8000-0000000000f2', 'review', '50000000-0000-4000-8000-00000000f101', 0)
$ta$, 'service'), '23514',
  'the direction check constraint rejects 0 (service path, RLS bypassed)');

-- ── 3) switch direction (delete + insert) recomputes ─────────────────────────
select pg_temp.as_user($ta$
  delete from public.votes
  where user_id = 'aaa00000-0000-4000-8000-0000000000f2'
    and target_type = 'review' and target_id = '50000000-0000-4000-8000-00000000f101'
$ta$, 'aaa00000-0000-4000-8000-0000000000f2');
select pg_temp.as_user($ta$
  insert into public.votes (user_id, target_type, target_id, value)
  values ('aaa00000-0000-4000-8000-0000000000f2', 'review', '50000000-0000-4000-8000-00000000f101', -1)
$ta$, 'aaa00000-0000-4000-8000-0000000000f2');

select is(
  (select helpful_count from public.reviews where id = '50000000-0000-4000-8000-00000000f101'),
  -2, 'two downvotes make helpful_count negative');

-- ── 4) a direct UPDATE to the vote value also recomputes ─────────────────────
select pg_temp.as_user($ta$
  update public.votes set value = 1
  where user_id = 'aaa00000-0000-4000-8000-0000000000f3'
    and target_type = 'review' and target_id = '50000000-0000-4000-8000-00000000f101'
$ta$, 'aaa00000-0000-4000-8000-0000000000f3');

select is(
  (select helpful_count from public.reviews where id = '50000000-0000-4000-8000-00000000f101'),
  0, 'the trigger fires on vote UPDATE (switch recomputes)');

-- ── 5) karma subtracts downvotes ─────────────────────────────────────────────
select is(
  (select karma from public.users where id = 'aaa00000-0000-4000-8000-0000000000f1'),
  0, 'reviewer karma reflects the mixed vote sum');

-- ── 6) the ban guard still gates vote inserts ────────────────────────────────
update public.users set status = 'removed'
  where id = 'aaa00000-0000-4000-8000-0000000000f4';

select is(pg_temp.try_action($ta$
  insert into public.votes (user_id, target_type, target_id, value)
  values ('aaa00000-0000-4000-8000-0000000000f4', 'review', '50000000-0000-4000-8000-00000000f101', 1)
$ta$, 'aaa00000-0000-4000-8000-0000000000f4'), '42501',
  'a banned member cannot vote (up or down)');

-- ── 7) one vote per user per target still holds ──────────────────────────────
select is(pg_temp.try_action($ta$
  insert into public.votes (user_id, target_type, target_id, value)
  values ('aaa00000-0000-4000-8000-0000000000f2', 'review', '50000000-0000-4000-8000-00000000f101', 1)
$ta$, 'aaa00000-0000-4000-8000-0000000000f2'), '23505',
  'a second vote on the same target is rejected (unique constraint)');

-- ── 8) banned members cannot SWITCH an existing vote either ─────────────────
-- Insert f2's vote while f2 is active, then ban them via the service path and
-- try the direction switch: the update policy must refuse (42501). Insert
-- first / ban second, otherwise the insert policy would refuse the fixture.
select pg_temp.as_user($ta$
  insert into public.votes (user_id, target_type, target_id, value)
  values ('aaa00000-0000-4000-8000-0000000000f2', 'post', '50000000-0000-4000-8000-00000000f102', -1)
$ta$, 'aaa00000-0000-4000-8000-0000000000f2');

select pg_temp.try_action($ta$
  update public.users set status = 'removed'
  where id = 'aaa00000-0000-4000-8000-0000000000f2'
$ta$, 'service');

select is(pg_temp.try_action($ta$
  update public.votes set value = 1
  where user_id = 'aaa00000-0000-4000-8000-0000000000f2'
    and target_type = 'post' and target_id = '50000000-0000-4000-8000-00000000f102'
$ta$, 'aaa00000-0000-4000-8000-0000000000f2'), '42501',
  'a banned member cannot switch an existing vote');

rollback;
