-- Tier 2 — make bans real: a banned member (users.status = 'removed', set
-- only via the service key) must not be able to create or edit content.
--
-- Until now users.status was a convention without enforcement: every
-- authenticated insert/update policy only checked ownership. This migration
-- adds an is_active_member() guard (SECURITY DEFINER, mirrors is_moderator())
-- to every user-facing INSERT policy and to the three content UPDATE
-- policies, keeping the policy names identical. Banned members keep read
-- access (their own content and public pages still render) — the ban stops
-- new abuse, content moderation stays a separate decision.
--
-- unban = status back to 'visible'; both flips are made by moderators from
-- /admin and audited in mod_actions (action 'ban' / 'unban', target 'user').

create or replace function public.is_active_member()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.status = 'visible'
  )
$$;

revoke execute on function public.is_active_member() from anon;
grant execute on function public.is_active_member() to authenticated;

-- ── posts ────────────────────────────────────────────────────────────────────
drop policy posts_insert_own_visible on public.posts;
create policy posts_insert_own_visible on public.posts
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'visible'
    and public.is_active_member()
  );
drop policy posts_update_own_visible on public.posts;
create policy posts_update_own_visible on public.posts
  for update to authenticated
  using (user_id = auth.uid() and status = 'visible' and public.is_active_member())
  with check (user_id = auth.uid() and status = 'visible' and public.is_active_member()); -- cannot self-hide; accepts best answer via accepted_comment_id

-- ── comments ─────────────────────────────────────────────────────────────────
drop policy comments_insert_own_visible on public.comments;
create policy comments_insert_own_visible on public.comments
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'visible'
    and public.is_active_member()
  );
drop policy comments_update_own_visible on public.comments;
create policy comments_update_own_visible on public.comments
  for update to authenticated
  using (user_id = auth.uid() and status = 'visible' and public.is_active_member())
  with check (user_id = auth.uid() and status = 'visible' and public.is_active_member());

-- ── reviews ──────────────────────────────────────────────────────────────────
drop policy reviews_insert_verified_own_visible on public.reviews;
create policy reviews_insert_verified_own_visible on public.reviews
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'visible'
    and public.has_approved_verification(college_id)
    and public.is_active_member()
  );
drop policy reviews_update_own_visible on public.reviews;
create policy reviews_update_own_visible on public.reviews
  for update to authenticated
  using (user_id = auth.uid() and status = 'visible' and public.is_active_member())
  with check (
    user_id = auth.uid()
    and status = 'visible'
    and public.has_approved_verification(college_id)
    and public.is_active_member()
  );

-- ── placement reports ────────────────────────────────────────────────────────
drop policy placement_reports_insert_verified_own_visible on public.placement_reports;
create policy placement_reports_insert_verified_own_visible on public.placement_reports
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'visible'
    and public.has_approved_verification(college_id)
    and public.is_active_member()
  );

-- ── verifications (self-approval insert; see 20261126120000) ─────────────────
drop policy verifications_insert_own on public.verifications;
create policy verifications_insert_own on public.verifications
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and public.is_active_member()
    and (
      status = 'pending'
      or (
        status = 'approved'
        and method = 'email'
        and email_hash = public.own_login_email_hash()
      )
    )
  );

-- ── votes ────────────────────────────────────────────────────────────────────
drop policy votes_insert_own_upvote on public.votes;
create policy votes_insert_own_upvote on public.votes
  for insert to authenticated
  with check (user_id = auth.uid() and value = 1 and public.is_active_member());

-- ── follows ──────────────────────────────────────────────────────────────────
drop policy follows_insert_own on public.follows;
create policy follows_insert_own on public.follows
  for insert to authenticated
  with check (user_id = auth.uid() and public.is_active_member());

-- ── reports ──────────────────────────────────────────────────────────────────
drop policy reports_insert_own_open on public.reports;
create policy reports_insert_own_open on public.reports
  for insert to authenticated
  with check (
    reporter_id = auth.uid()
    and status = 'open'
    and public.is_active_member()
  );
