-- pgTAP tests for the review edit log (20261201090000):
-- every content edit snapshots the pre-edit review; moderation status flips
-- and no-op updates are not logged; the audit trail is readable by the
-- reviewer and moderators only, and end users can never write or erase it.

set search_path = public, extensions;

begin;
select plan(11);

-- fixture inserts and checks take the sanctioned service path (is_verified
-- explicit), like the seed and the other test files
select set_config('request.jwt.claims', '{"role":"service_role"}', true);

create or replace function pg_temp.try_action(action text, who text)
returns text language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || who || '"}', true);
  execute action;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  -- NB: return '00000' literally — the SQLSTATE variable leaks the previous
  -- error's code into later successful calls, so it must not be trusted here.
  return '00000';
exception when others then
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  return sqlstate;
end $$;

-- Runs a SELECT as a specific (authenticated) member and returns its first
-- value under RLS (-1 on error).
create or replace function pg_temp.count_as(action text, who text)
returns int language plpgsql as $$
declare r int;
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || who || '"}', true);
  execute action into r;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  return r;
exception when others then
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  return -1;
end $$;

-- fixtures (service path; is_verified set explicitly)
insert into public.colleges (id, slug, name, city, state, type, email_domains) values
  ('ccc00000-0000-4000-8000-00000000cc07', 'taptest-college-seven', 'TapTest Seventh Institute', 'New Delhi', 'Delhi', 'government', '{taptest7.example}');

-- the author must hold an approved verification for the edit policy to pass
insert into public.verifications (id, user_id, college_id, kind, method, branch,
    batch_year, email_hash, status, verified_at) values
  ('88888888-0000-4000-8000-000000000607', 'aaa00000-0000-4000-8000-000000000110',
   'ccc00000-0000-4000-8000-00000000cc07', 'student', 'email', 'Economics', 2025,
   md5('tap:607') || md5('salt:607'), 'approved', now());

insert into public.reviews (id, user_id, college_id, branch, batch_year,
    academics, faculty, placements, campus_hostel, campus_life, value_for_money,
    title, pros, cons, would_choose_again, is_verified) values
  ('55555555-0000-4000-8000-000000000606', 'aaa00000-0000-4000-8000-000000000110',
   'ccc00000-0000-4000-8000-00000000cc07', 'Economics', 2025, 4, 4, 4, 3, 4, 4,
   'TapTest edit-log review',
   'Pros text for the tap fixture, long enough to satisfy the combined written length constraint comfortably.',
   'Cons text for the tap fixture, also long enough to satisfy the combined written length constraint.',
   true, true);

-- 1: end users cannot write the audit log directly (no policies)
select is(pg_temp.try_action($ta$
  insert into public.review_edits (review_id, editor_id, snapshot)
  values ('55555555-0000-4000-8000-000000000606', 'aaa00000-0000-4000-8000-000000000110', '{}')
$ta$, 'aaa00000-0000-4000-8000-000000000110'), '42501',
  'members cannot insert audit rows (trigger is the only write path)');

-- 2+3: the author edits the review → exactly one snapshot of the pre-edit row
select is(pg_temp.try_action($ta$
  update public.reviews set title = 'TapTest edit-log review (revised)'
  where id = '55555555-0000-4000-8000-000000000606'
$ta$, 'aaa00000-0000-4000-8000-000000000110'), '00000',
  'the author can edit their own verified review');

select is(
  (select count(*)::int from public.review_edits
   where review_id = '55555555-0000-4000-8000-000000000606'),
  1, 'a content edit logs exactly one pre-edit snapshot');

-- 4: the snapshot holds the PRE-edit content
select is(
  (select snapshot->>'title' from public.review_edits
   where review_id = '55555555-0000-4000-8000-000000000606' limit 1),
  'TapTest edit-log review',
  'the snapshot preserves the pre-edit title');

-- 5: moderation status flips are NOT edits
update public.reviews set status = 'hidden'
  where id = '55555555-0000-4000-8000-000000000606';
select is(
  (select count(*)::int from public.review_edits
   where review_id = '55555555-0000-4000-8000-000000000606'),
  1, 'a moderation status change is not logged as an edit');

-- 6: no-op updates are NOT edits
update public.reviews set title = 'TapTest edit-log review (revised)'
  where id = '55555555-0000-4000-8000-000000000606';
select is(
  (select count(*)::int from public.review_edits
   where review_id = '55555555-0000-4000-8000-000000000606'),
  1, 'a no-op update logs nothing');

-- 7: the reviewer reads their own history under RLS
select is(
  pg_temp.count_as(
    'select count(*)::int from public.review_edits where review_id = ''55555555-0000-4000-8000-000000000606''',
    'aaa00000-0000-4000-8000-000000000110'),
  1, 'the reviewer can read their own edit history under RLS');

-- 8: another member sees nothing (RLS)
select is(
  pg_temp.count_as(
    'select count(*)::int from public.review_edits where review_id = ''55555555-0000-4000-8000-000000000606''',
    'aaa00000-0000-4000-8000-000000000106'),
  0, 'RLS hides the audit trail from members who are not the editor');

-- 9: the seed moderator sees the audit trail (is_moderator read path)
select is(
  pg_temp.count_as(
    'select count(*)::int from public.review_edits where review_id = ''55555555-0000-4000-8000-000000000606''',
    'aaa00000-0000-4000-8000-000000000109'),
  1, 'moderators can read the edit history under RLS');

-- 10: a member cannot target the audit row for deletion — under RLS the
-- statement matches nothing and simply does not touch the row
select is(pg_temp.try_action($ta$
  delete from public.review_edits where review_id = '55555555-0000-4000-8000-000000000606'
$ta$, 'aaa00000-0000-4000-8000-000000000110'), '00000',
  'a member delete attempt cannot even target hidden audit rows');

-- 11: ...and the audit row survives untouched (nothing is ever erased)
select is(
  (select count(*)::int from public.review_edits
   where review_id = '55555555-0000-4000-8000-000000000606'),
  1, 'the audit row survives a member delete attempt');

-- cleanup (CI rolls back; the local harness commits, so remove fixtures)
delete from public.colleges where id = 'ccc00000-0000-4000-8000-00000000cc07';

rollback;
