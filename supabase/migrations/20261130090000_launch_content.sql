-- Step 6 — Delhi launch content: curated, sourced college facts + search.
-- Facts are display-only content with mandatory source-and-date labelling
-- (lawyer-checklist requirement in docs/deploy.md). End users get SELECT
-- only; curation writes go through the server-only service key, consistent
-- with the "college edits via service key" decision from the schema step.
--
-- Search uses a Postgres FTS generated column on colleges (name/city/state)
-- with a GIN index; the app queries it via PostgREST fts (websearch).

create type public.fact_category as enum ('about', 'fees', 'admission', 'placements', 'hostel');

create table public.college_facts (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references public.colleges (id) on delete cascade,
  category public.fact_category not null default 'about',
  label text not null,
  value text not null,
  source_label text not null, -- human-readable source, e.g. "NIRF 2026 (Engineering)"
  source_url text,
  retrieved_at date not null default current_date,
  display_order integer not null default 0,
  created_at timestamptz not null default now()
);

create index college_facts_college_idx on public.college_facts (college_id, display_order);

alter table public.college_facts enable row level security;

create policy college_facts_public_select on public.college_facts
  for select using (true);
-- no insert/update/delete policies: curated content — service key only

-- Postgres full-text search over the directory
alter table public.colleges add column search_vector tsvector generated always as (
  to_tsvector('english', coalesce(name, '') || ' ' || coalesce(city, '') || ' ' || coalesce(state, ''))
) stored;

create index colleges_search_idx on public.colleges using gin (search_vector);
