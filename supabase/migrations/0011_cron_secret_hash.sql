-- The scheduled reminder's secret is stored only as a SHA-256 hash (hex) in private.secrets,
-- so the database never holds the secret itself.

create or replace function public.claim_event_reminders(p_token text, p_from timestamptz, p_to timestamptz)
returns table (event_id uuid, player_id uuid, endpoint text, p256dh text, auth text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_token is null or not exists (
    select 1 from private.secrets
    where name = 'cron_sha256' and value = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
  ) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  return query
  with fresh as (
    insert into push_log (kind, ref_id, player_id)
    select 'reminder', r.event_id, r.player_id
    from registrations r
    join events e on e.id = r.event_id
    join players p on p.id = r.player_id
    where e.starts_at >= p_from and e.starts_at < p_to
      and p.user_id is not null
      and exists (select 1 from push_subscriptions s where s.user_id = p.user_id)
    on conflict do nothing
    returning push_log.ref_id, push_log.player_id
  )
  select f.ref_id, f.player_id, s.endpoint, s.p256dh, s.auth
  from fresh f
  join players p on p.id = f.player_id
  join push_subscriptions s on s.user_id = p.user_id;
end;
$$;
