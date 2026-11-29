-- Step 4b — trust layer: close the remaining rate-limit gaps.
-- Migration 20261129090000 caps posts + comments for brand-new accounts.
-- Three submission surfaces were still unbounded and are classic spam /
-- vote-manipulation vectors, so they now get per-user rolling 24-hour caps at
-- the only layer that cannot be raced: a BEFORE INSERT trigger.
--
-- Unlike the new-account rule (which deliberately expires so trust can grow),
-- these apply to EVERY non-staff account for as long as the account exists —
-- they cap abuse-prone submissions, not creative contribution:
--   verifications      ≤ 3 / 24h  (attempt-loop and OTP-hammer backstop)
--   reports            ≤ 10 / 24h (mass-reporting / queue-flooding backstop)
--   placement_reports  ≤ 5 / 24h  (median-skew via self-report spam)
--
-- Moderators and admins are exempt (same as the posts/comments limiter), the
-- raised message follows the established 'rate_limit:<surface>' contract that
-- server actions map to friendly copy, and seeds are unaffected (per-user
-- counts in seed.sql are far below every cap).

create or replace function public.enforce_submission_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor uuid;
  v_role public.user_role;
  v_recent integer := 0;
begin
  -- trigger args: surface name, cap, error marker
  if tg_argv[0] = 'verifications' then
    v_actor := new.user_id;
  elsif tg_argv[0] = 'reports' then
    v_actor := new.reporter_id;
  elsif tg_argv[0] = 'placement_reports' then
    v_actor := new.user_id;
  else
    return new; -- unknown surface: fail open rather than block writes
  end if;

  select u.role into v_role from public.users u where u.id = v_actor;

  -- unknown author (should not happen) and staff are exempt
  if v_role is null or v_role in ('moderator', 'admin') then
    return new;
  end if;

  if tg_argv[0] = 'verifications' then
    select count(*) into v_recent from public.verifications
      where user_id = v_actor and created_at > now() - interval '24 hours';
  elsif tg_argv[0] = 'reports' then
    select count(*) into v_recent from public.reports
      where reporter_id = v_actor and created_at > now() - interval '24 hours';
  elsif tg_argv[0] = 'placement_reports' then
    select count(*) into v_recent from public.placement_reports
      where user_id = v_actor and created_at > now() - interval '24 hours';
  end if;

  if v_recent >= tg_argv[1]::int then
    raise exception using
      errcode = 'P0001',
      message = tg_argv[2];
  end if;

  return new;
end;
$$;

create trigger verifications_insert_rate_limit
  before insert on public.verifications
  for each row execute function public.enforce_submission_rate_limit(
    'verifications', 3, 'rate_limit:verification'
  );

create trigger reports_insert_rate_limit
  before insert on public.reports
  for each row execute function public.enforce_submission_rate_limit(
    'reports', 10, 'rate_limit:report'
  );

create trigger placement_reports_insert_rate_limit
  before insert on public.placement_reports
  for each row execute function public.enforce_submission_rate_limit(
    'placement_reports', 5, 'rate_limit:placement_report'
  );
