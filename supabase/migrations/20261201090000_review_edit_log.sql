-- Review edit log (closes the spec deviation: "edits are logged").
-- Every content change to a review snapshots the pre-edit row into
-- review_edits (audit trail). Owner and moderators can read the history;
-- nobody but the trigger writes it; nothing is ever hard-deleted.

-- ── review_edits ────────────────────────────────────────────────────────────
create table public.review_edits (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews (id) on delete cascade,
  editor_id uuid not null references public.users (id) on delete cascade,
  snapshot jsonb not null, -- the complete pre-edit review row (to_jsonb(old))
  edited_at timestamptz not null default now()
);

create index review_edits_review_idx on public.review_edits (review_id, edited_at desc);

alter table public.review_edits enable row level security;

-- owner (the reviewer who made the edit) and moderators can read the history;
-- no insert/update/delete policies: the SECURITY DEFINER trigger is the only
-- write path, so end users cannot forge or erase audit rows.
create policy review_edits_select_own_or_mod on public.review_edits
  for select using (editor_id = auth.uid() or public.is_moderator());

-- ── trigger: snapshot content changes (moderation status flips excluded) ────
create or replace function public.log_review_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  -- Only real content edits are logged. Status changes (hide/remove), the
  -- rating cache and helpful counters are moderation/aggregates, not edits.
  if (old.branch, old.batch_year, old.academics, old.faculty, old.placements,
      old.campus_hostel, old.campus_life, old.value_for_money,
      old.title, old.pros, old.cons, old.would_choose_again, old.best_for,
      old.not_for)
     is distinct from
     (new.branch, new.batch_year, new.academics, new.faculty, new.placements,
      new.campus_hostel, new.campus_life, new.value_for_money,
      new.title, new.pros, new.cons, new.would_choose_again, new.best_for,
      new.not_for)
  then
    insert into public.review_edits (review_id, editor_id, snapshot)
    values (old.id, old.user_id, to_jsonb(old));
  end if;
  return coalesce(new, old);
end;
$$;

-- Re-create (not create or replace) is unnecessary: the function body above is
-- idempotent, but the trigger must tolerate re-application.
drop trigger if exists reviews_edit_log on public.reviews;
create trigger reviews_edit_log
  before update on public.reviews
  for each row execute function public.log_review_edit();
