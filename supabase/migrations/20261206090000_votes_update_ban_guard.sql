-- Security pass: the ban guard (is_active_member) was on the votes INSERT
-- policy but missing from votes_update_own, so a banned member could still
-- switch existing vote directions. Parity now: banned members can only
-- remove their votes (delete unchanged), not flip them.
drop policy votes_update_own on public.votes;
create policy votes_update_own on public.votes
  for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and value in (1, -1)
    and public.is_active_member()
  );
