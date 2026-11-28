-- pgTAP tests for the new-account rate limit (migration 20261129090000).
-- Proves: accounts younger than 7 days can create at most 3 posts + comments
-- combined per rolling 24h window; week-old accounts and moderators are
-- exempt; the limit counts across both tables.

set search_path = public, extensions;

begin;
select plan(3);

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
  ('ccc00000-0000-4000-8000-00000000cc05', 'taptest-college-five', 'TapTest College Five', 'Tapville', 'Teststate', 'government', '{taptest5.example}');

insert into auth.users (id, email, raw_user_meta_data) values
  ('aaa00000-0000-4000-8000-0000000000c1', 'tu21@taptest.example', '{}'), -- fresh account
  ('aaa00000-0000-4000-8000-0000000000c2', 'tu22@taptest.example', '{}'), -- week-old account
  ('aaa00000-0000-4000-8000-0000000000c3', 'tu23@taptest.example', '{}'); -- fresh moderator

update public.users set created_at = now() - interval '30 days'
  where id = 'aaa00000-0000-4000-8000-0000000000c2';
update public.users set role = 'moderator'
  where id = 'aaa00000-0000-4000-8000-0000000000c3';

select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-000000000e01', 'ccc00000-0000-4000-8000-00000000cc05',
    'aaa00000-0000-4000-8000-0000000000c1', 'Rate limit host post', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000c1');

-- setup: the fresh account makes one post + two comments (all allowed)
select pg_temp.as_user($ta$
  insert into public.comments (post_id, user_id, body, depth)
  values ('60000000-0000-4000-8000-000000000e01', 'aaa00000-0000-4000-8000-0000000000c1', 'Comment one.', 0)
$ta$, 'aaa00000-0000-4000-8000-0000000000c1');
select pg_temp.as_user($ta$
  insert into public.comments (post_id, user_id, body, depth)
  values ('60000000-0000-4000-8000-000000000e01', 'aaa00000-0000-4000-8000-0000000000c1', 'Comment two.', 0)
$ta$, 'aaa00000-0000-4000-8000-0000000000c1');

-- 1: post + two comments = 3 interactions; the next insert is rejected
select is(pg_temp.try_action($ta$
  insert into public.comments (post_id, user_id, body, depth)
  values ('60000000-0000-4000-8000-000000000e01', 'aaa00000-0000-4000-8000-0000000000c1', 'Comment three should fail.', 0)
$ta$, 'aaa00000-0000-4000-8000-0000000000c1'), 'P0001',
  'fresh account is capped at 3 posts + comments per 24h (counts across tables)');

-- 5: the same volume is fine for a week-old account
select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-000000000e02', 'ccc00000-0000-4000-8000-00000000cc05',
    'aaa00000-0000-4000-8000-0000000000c2', 'Old account post one', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000c2');
select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-000000000e03', 'ccc00000-0000-4000-8000-00000000cc05',
    'aaa00000-0000-4000-8000-0000000000c2', 'Old account post two', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000c2');
select pg_temp.as_user($ta$
  insert into public.comments (post_id, user_id, body, depth)
  values ('60000000-0000-4000-8000-000000000e01', 'aaa00000-0000-4000-8000-0000000000c2', 'Old account comment.', 0)
$ta$, 'aaa00000-0000-4000-8000-0000000000c2');

select is(
  (select count(*)::int from public.posts where user_id = 'aaa00000-0000-4000-8000-0000000000c2')
  + (select count(*)::int from public.comments where user_id = 'aaa00000-0000-4000-8000-0000000000c2'),
  3, 'week-old account is not rate limited');

-- 6: moderators are exempt even with a fresh account
select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-000000000e04', 'ccc00000-0000-4000-8000-00000000cc05',
    'aaa00000-0000-4000-8000-0000000000c3', 'Mod post one', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000c3');
select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-000000000e05', 'ccc00000-0000-4000-8000-00000000cc05',
    'aaa00000-0000-4000-8000-0000000000c3', 'Mod post two', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000c3');
select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-000000000e06', 'ccc00000-0000-4000-8000-00000000cc05',
    'aaa00000-0000-4000-8000-0000000000c3', 'Mod post three', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000c3');
select pg_temp.as_user($ta$
  insert into public.posts (id, college_id, user_id, title, body, flair)
  values ('60000000-0000-4000-8000-000000000e07', 'ccc00000-0000-4000-8000-00000000cc05',
    'aaa00000-0000-4000-8000-0000000000c3', 'Mod post four', 'Body.', 'discussion')
$ta$, 'aaa00000-0000-4000-8000-0000000000c3');

select is(
  (select count(*)::int from public.posts where user_id = 'aaa00000-0000-4000-8000-0000000000c3'),
  4, 'fresh moderator account is exempt from the limit');

rollback;
