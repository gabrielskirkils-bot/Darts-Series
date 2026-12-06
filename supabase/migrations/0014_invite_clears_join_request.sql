-- Redeeming an invite code also ends the user's open join request: its phone fills in the
-- player's phone when they have none, and the request row is removed (body otherwise as 0012).

create or replace function public.redeem_player_invite(p_code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
  c text := upper(trim(p_code));
  pid uuid;
  jphone text;
begin
  if uid is null then
    raise exception 'not logged in' using errcode = '42501';
  end if;
  if exists (select 1 from players where user_id = uid) then
    raise exception 'already linked' using errcode = 'P0001';
  end if;
  select i.player_id into pid
  from player_invites i
  where i.code = c and i.used_at is null and i.expires_at > now()
  for update;
  if pid is null then
    raise exception 'bad code' using errcode = 'P0002';
  end if;
  update players set user_id = uid where id = pid and user_id is null and active;
  if not found then
    raise exception 'bad code' using errcode = 'P0002';
  end if;
  update player_invites set used_at = now(), used_by = uid where code = c;
  delete from player_claims where user_id = uid or player_id = pid;
  select phone into jphone from join_requests where user_id = uid;
  if jphone is not null and not exists (select 1 from player_contacts where player_id = pid) then
    perform private.save_phone(pid, jphone);
  end if;
  delete from join_requests where user_id = uid;
  return pid;
end;
$$;
