-- Step 4 — trust layer: rate limits for brand-new accounts.
-- Accounts younger than 7 days may create at most 3 posts + comments combined
-- per rolling 24-hour window (the spec's "never cut trust" rule, applied at
-- the only layer that cannot be raced: a BEFORE INSERT trigger). Moderators
-- and admins are exempt. The app maps the raised message to a friendly error.

create or replace function public.enforce_new_account_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_created_at timestamptz;
  v_role public.user_role;
  v_recent integer;
begin
  select u.created_at, u.role
    into v_created_at, v_role
  from public.users u
  where u.id = new.user_id;

  -- unknown author (should not happen) and staff are exempt
  if v_created_at is null or v_role in ('moderator', 'admin') then
    return new;
  end if;

  if v_created_at > now() - interval '7 days' then
    select
      (select count(*) from public.posts
        where user_id = new.user_id and created_at > now() - interval '24 hours')
      + (select count(*) from public.comments
        where user_id = new.user_id and created_at > now() - interval '24 hours')
    into v_recent;

    if v_recent >= 3 then
      raise exception using
        errcode = 'P0001',
        message = 'rate_limit:new_account';
    end if;
  end if;

  return new;
end;
$$;

create trigger posts_new_account_rate_limit
  before insert on public.posts
  for each row execute function public.enforce_new_account_rate_limit();

create trigger comments_new_account_rate_limit
  before insert on public.comments
  for each row execute function public.enforce_new_account_rate_limit();
