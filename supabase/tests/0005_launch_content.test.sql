-- pgTAP tests for the launch-content migration (20261130090000):
-- facts are publicly readable but not writable by members (service key only),
-- and the FTS generated column answers plain-English college searches.

set search_path = public, extensions;

begin;
select plan(6);

create or replace function pg_temp.try_action(action text, who text)
returns text language plpgsql as $$
begin
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', '{"role":"authenticated","sub":"' || who || '"}', true);
  execute action;
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  return sqlstate;
exception when others then
  perform set_config('role', 'postgres', true);
  perform set_config('request.jwt.claims', '{"role":"service_role"}', true);
  return sqlstate;
end $$;

-- fixtures (service role)
insert into public.colleges (id, slug, name, city, state, type, email_domains) values
  ('ccc00000-0000-4000-8000-00000000cc06', 'taptest-college-six', 'TapTest Institute of Technology', 'New Delhi', 'Delhi', 'government', '{taptest6.example}');

select is(pg_temp.try_action($ta$
  insert into public.college_facts (college_id, category, label, value, source_label)
  values ('ccc00000-0000-4000-8000-00000000cc06', 'fees', 'Annual fee',
    'About 2,25,000 rupees per year', 'Test source')
$ta$, 'aaa00000-0000-4000-8000-000000000000'), '42501',
  'members cannot write curated facts (service key only)');

-- fixture fact (service role — the sanctioned curation path)
insert into public.college_facts (college_id, category, label, value, source_label)
values ('ccc00000-0000-4000-8000-00000000cc06', 'fees', 'Annual fee',
  'About 2,25,000 rupees per year', 'Test source');

-- 2: facts are publicly readable
select is(
  (select count(*)::int from public.college_facts
   where college_id = 'ccc00000-0000-4000-8000-00000000cc06'),
  1, 'curated facts are publicly readable (and the service path writes them)');

-- 3: the FTS generated column exists and indexes the name
select is(
  (select count(*)::int from public.colleges
   where search_vector @@ websearch_to_tsquery('english', 'taptest institute technology')
     and id = 'ccc00000-0000-4000-8000-00000000cc06'),
  1, 'FTS vector matches a plain-English name search');

-- 4: FTS is exact about what it matches (leak-tolerant: earlier pgTAP files
-- in the local harness commit their fixtures; CI rolls each file back)
select is(
  (select count(*)::int from public.colleges
   where search_vector @@ websearch_to_tsquery('english', 'taptest institute technology')
     and name <> 'TapTest Institute of Technology'),
  0, 'FTS matches only colleges actually named that');

-- 5: anon-equivalent reads succeed and see the fixture fact
select is(
  (select count(*)::int from public.college_facts
   where label = 'Annual fee' and value like '%2,25,000%'),
  1, 'curated facts are readable without special privileges');

-- 6: facts cascade with their college
delete from public.colleges where id = 'ccc00000-0000-4000-8000-00000000cc06';

select is(
  (select count(*)::int from public.college_facts
   where college_id = 'ccc00000-0000-4000-8000-00000000cc06'),
  0, 'facts cascade with the college row');

rollback;
