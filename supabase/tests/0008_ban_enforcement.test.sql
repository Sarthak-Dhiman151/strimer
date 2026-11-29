-- pgTAP tests for ban enforcement (migration 20261203090000).
-- Proves: a banned member (users.status = 'removed') is blocked by RLS on
-- every user-facing INSERT surface and on edits to their own content, while
-- other members are unaffected; unbanning restores full access. The control
-- inserts BEFORE the ban prove the fixtures satisfy every other precondition,
-- so the only variable is the ban state.

set search_path = public, extensions;

begin;
select plan(14);

create or replace function pg_temp.try_action(action text, who text)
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
  ('ccc00000-0000-4000-8000-00000000cc08', 'taptest-college-eight', 'TapTest College Eight', 'Tapville', 'Teststate', 'government', '{taptest8.example}');

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaa00000-0000-4000-8000-0000000000e1', 'tu41@taptest.example', '{}'), -- ban target (verified)
  ('aaa00000-0000-4000-8000-0000000000e2', 'tu42@taptest.example', '{}'), -- active control member
  ('aaa00000-0000-4000-8000-0000000000e3', 'tu43@taptest.example', '{}'); -- moderator

-- approved email verification so the target satisfies the review / placement
-- verification gates; the ban condition must be the thing that blocks them
insert into public.verifications (id, user_id, college_id, kind, method, email_hash, status, verified_at)
values ('80000000-0000-4000-8000-0000000008e1', 'aaa00000-0000-4000-8000-0000000000e1',
  'ccc00000-0000-4000-8000-00000000cc08', 'student', 'email',
  md5('tap:141') || md5('tap:salt141'), 'approved', now());

-- control member posts first (target for votes / comments)
select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-00000000e201', 'ccc00000-0000-4000-8000-00000000cc08',
    'aaa00000-0000-4000-8000-0000000000e2', 'Control member post', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000e2');

-- ── 1) pre-ban: the target can write everywhere ──────────────────────────────
select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-00000000e101', 'ccc00000-0000-4000-8000-00000000cc08',
    'aaa00000-0000-4000-8000-0000000000e1', 'Target member post', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1');
select pg_temp.as_user($ta$
  insert into public.placement_reports (user_id, college_id, branch, year, median_lpa)
  values ('aaa00000-0000-4000-8000-0000000000e1', 'ccc00000-0000-4000-8000-00000000cc08', 'CSE', 2025, 12.5)
$ta$, 'aaa00000-0000-4000-8000-0000000000e1');
select pg_temp.as_user($ta$
  insert into public.votes (user_id, target_type, target_id)
  values ('aaa00000-0000-4000-8000-0000000000e1', 'post', '60000000-0000-4000-8000-00000000e201')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1');
select pg_temp.as_user($ta$
  insert into public.follows (user_id, college_id)
  values ('aaa00000-0000-4000-8000-0000000000e1', 'ccc00000-0000-4000-8000-00000000cc08')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1');
select pg_temp.as_user($ta$
  insert into public.reports (reporter_id, target_type, target_id, reason)
  values ('aaa00000-0000-4000-8000-0000000000e1', 'post', '60000000-0000-4000-8000-00000000e201', 'spam')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1');

select is(
  (select count(*)::int from public.posts where user_id = 'aaa00000-0000-4000-8000-0000000000e1')
  + (select count(*)::int from public.placement_reports where user_id = 'aaa00000-0000-4000-8000-0000000000e1')
  + (select count(*)::int from public.votes where user_id = 'aaa00000-0000-4000-8000-0000000000e1')
  + (select count(*)::int from public.follows where user_id = 'aaa00000-0000-4000-8000-0000000000e1')
  + (select count(*)::int from public.reports where reporter_id = 'aaa00000-0000-4000-8000-0000000000e1'),
  5, 'before the ban, the verified target can write on every surface');

-- ── 2) ban the target (service key path: users has no UPDATE policy) ─────────
update public.users set status = 'removed'
  where id = 'aaa00000-0000-4000-8000-0000000000e1';

select is(pg_temp.try_action($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-00000000e102', 'ccc00000-0000-4000-8000-00000000cc08',
    'aaa00000-0000-4000-8000-0000000000e1', 'Banned post attempt', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1'), '42501',
  'banned member cannot create a post');

select is(pg_temp.try_action($ta$
  insert into public.comments (post_id, user_id, body, depth)
  values ('60000000-0000-4000-8000-00000000e201', 'aaa00000-0000-4000-8000-0000000000e1', 'Banned reply attempt.', 0)
$ta$, 'aaa00000-0000-4000-8000-0000000000e1'), '42501',
  'banned member cannot create a comment');

select is(pg_temp.try_action($ta$
  insert into public.reviews (user_id, college_id, branch, batch_year,
      academics, faculty, placements, campus_hostel, campus_life, value_for_money,
      title, pros, cons, would_choose_again, status)
  values ('aaa00000-0000-4000-8000-0000000000e1', 'ccc00000-0000-4000-8000-00000000cc08', 'CSE', 2025,
      4, 4, 4, 4, 4, 4, 'Banned review attempt', 'Pros.', 'Cons.', true, 'visible')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1'), '42501',
  'banned member cannot create a review (even with an approved verification)');

select is(pg_temp.try_action($ta$
  insert into public.placement_reports (user_id, college_id, branch, year, median_lpa)
  values ('aaa00000-0000-4000-8000-0000000000e1', 'ccc00000-0000-4000-8000-00000000cc08', 'CSE', 2025, 13.0)
$ta$, 'aaa00000-0000-4000-8000-0000000000e1'), '42501',
  'banned member cannot create a placement report');

select is(pg_temp.try_action($ta$
  insert into public.votes (user_id, target_type, target_id)
  values ('aaa00000-0000-4000-8000-0000000000e1', 'post', '60000000-0000-4000-8000-00000000e201')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1'), '42501',
  'banned member cannot vote');

select is(pg_temp.try_action($ta$
  insert into public.follows (user_id, college_id)
  values ('aaa00000-0000-4000-8000-0000000000e1', 'ccc00000-0000-4000-8000-00000000cc08')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1'), '42501',
  'banned member cannot follow');

select is(pg_temp.try_action($ta$
  insert into public.reports (reporter_id, target_type, target_id, reason)
  values ('aaa00000-0000-4000-8000-0000000000e1', 'post', '60000000-0000-4000-8000-00000000e201', 'spam')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1'), '42501',
  'banned member cannot file a report');

select is(pg_temp.try_action($ta$
  insert into public.verifications (id, user_id, college_id, kind, method, id_document_path, status)
  values ('80000000-0000-4000-8000-0000000008e2', 'aaa00000-0000-4000-8000-0000000000e1',
    'ccc00000-0000-4000-8000-00000000cc08', 'student', 'id', 'verification-ids/tap-e1.png', 'pending')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1'), '42501',
  'banned member cannot submit a verification');

-- NOTE: UPDATE policies deny by hiding the row, so a banned edit is a VACUOUS
-- success (00000, zero rows) — assert the content survived, not the denial
-- (same gotcha as the vacuous DELETE in 0006).
select is(pg_temp.try_action($ta$
  update public.posts set title = 'Edited while banned'
    where id = '60000000-0000-4000-8000-00000000e101'
$ta$, 'aaa00000-0000-4000-8000-0000000000e1'), null,
  'a banned edit is a vacuous no-op (RLS hides the row, no error raised)');

select is(
  (select title from public.posts where id = '60000000-0000-4000-8000-00000000e101'),
  'Target member post', 'the banned edit changed nothing');

-- ── 3) other members are unaffected while the ban is in place ────────────────
select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-00000000e202', 'ccc00000-0000-4000-8000-00000000cc08',
    'aaa00000-0000-4000-8000-0000000000e2', 'Second control post', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000e2');

select is(
  (select count(*)::int from public.posts where user_id = 'aaa00000-0000-4000-8000-0000000000e2'),
  2, 'an active member keeps full access while another member is banned');

-- ── 4) unbanning restores access ─────────────────────────────────────────────
update public.users set status = 'visible'
  where id = 'aaa00000-0000-4000-8000-0000000000e1';

select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-00000000e103', 'ccc00000-0000-4000-8000-00000000cc08',
    'aaa00000-0000-4000-8000-0000000000e1', 'Post after unban', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000e1');

select is(
  (select count(*)::int from public.posts where user_id = 'aaa00000-0000-4000-8000-0000000000e1'),
  2, 'after the unban the member can post again');

select pg_temp.as_user($ta$
  update public.posts set title = 'Edited after unban'
    where id = '60000000-0000-4000-8000-00000000e101'
$ta$, 'aaa00000-0000-4000-8000-0000000000e1');

select is(
  (select title from public.posts where id = '60000000-0000-4000-8000-00000000e101'),
  'Edited after unban', 'after the unban the member can edit their own post again');

rollback;
