-- Follow-through for vote directions (migration 20261204090000): the
-- helpful-vote notification fired on EVERY vote insert, so a downvote told
-- the author "someone found your post helpful". Only upvotes (value = 1)
-- notify now; downvotes stay silent. Function body only — the
-- vote_created_notify trigger and the notify_insert dedupe are unchanged.
create or replace function public.on_vote_created()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner uuid;
begin
  if new.target_type = 'post' then
    select user_id into v_owner from public.posts where id = new.target_id;
  elsif new.target_type = 'comment' then
    select user_id into v_owner from public.comments where id = new.target_id;
  elsif new.target_type = 'review' then
    select user_id into v_owner from public.reviews where id = new.target_id;
  end if;
  if new.value = 1 and v_owner is distinct from new.user_id then
    perform public.notify_insert(
      v_owner, 'helpful_vote', new.target_type::text::public.notification_target_type, new.target_id, 60
    );
  end if;
  return null;
end;
$$;
