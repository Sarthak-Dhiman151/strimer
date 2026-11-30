-- Step: real up/down voting on posts, comments and reviews.
-- Until now votes were upvote-only (check value = 1, score = vote count).
-- This migration makes Reddit-style directions real:
--   value ∈ {1, -1};  score / helpful_count = SUM(value) (can go negative);
--   the aggregate trigger also fires on UPDATE so a direction switch
--   (delete + insert or a direct update) always recomputes;
--   karma = sum of the author's target scores, so downvotes now subtract.
-- The insert policy keeps the ban guard (is_active_member) added in
-- migration 20261203090000.

alter table public.votes drop constraint votes_upvote_only;
alter table public.votes add constraint votes_value_direction
  check (value in (1, -1));

create or replace function public.refresh_vote_targets()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  t public.votes%rowtype;
  owner uuid;
begin
  if tg_op = 'DELETE' then
    t := old;
  else
    t := new; -- INSERT and UPDATE both recompute from the table state
  end if;

  if t.target_type = 'post' then
    update public.posts
      set score = (
        select coalesce(sum(v.value), 0) from public.votes v
        where v.target_type = 'post' and v.target_id = t.target_id
      )
      where id = t.target_id
      returning user_id into owner;
  elsif t.target_type = 'comment' then
    update public.comments
      set score = (
        select coalesce(sum(v.value), 0) from public.votes v
        where v.target_type = 'comment' and v.target_id = t.target_id
      )
      where id = t.target_id
      returning user_id into owner;
  elsif t.target_type = 'review' then
    update public.reviews
      set helpful_count = (
        select coalesce(sum(v.value), 0) from public.votes v
        where v.target_type = 'review' and v.target_id = t.target_id
      )
      where id = t.target_id
      returning user_id into owner;
  end if;

  if owner is not null then
    update public.users
      set karma = (select coalesce(sum(score), 0) from public.posts where user_id = owner)
               + (select coalesce(sum(score), 0) from public.comments where user_id = owner)
               + (select coalesce(sum(helpful_count), 0) from public.reviews where user_id = owner)
      where id = owner;
  end if;
  return null; -- AFTER trigger; return value is ignored
end;
$$;

drop trigger votes_refresh_targets on public.votes;
create trigger votes_refresh_targets
  after insert or update or delete on public.votes
  for each row execute function public.refresh_vote_targets();

drop policy votes_insert_own_upvote on public.votes;
create policy votes_insert_own on public.votes
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and value in (1, -1)
    and public.is_active_member()
  );

-- Switching a vote direction is a first-class operation: an owned row may be
-- updated to the opposite direction (still within {1,-1}); the aggregate
-- trigger now fires on UPDATE as well.
create policy votes_update_own on public.votes
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and value in (1, -1));
