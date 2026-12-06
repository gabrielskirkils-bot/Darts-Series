-- Phase 6: web push. A logged-in user saves one subscription per device; the server sends
-- notifications to linked players (match about to start, up next, results, day-before
-- reminder). push_log makes each notification go out once per player.

create table public.push_subscriptions (
  endpoint   text primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  p256dh     text not null,
  auth       text not null,
  created_at timestamptz not null default now()
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

alter table public.push_subscriptions enable row level security;
create policy "read own" on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));
create policy "delete own" on public.push_subscriptions for delete to authenticated
  using (user_id = (select auth.uid()));
-- Saved only through save_push_subscription() (a device may move to another account).

/** Saves this device's subscription for the caller (replaces it if the device was someone else's). */
create or replace function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'not logged in' using errcode = '42501';
  end if;
  if p_endpoint !~ '^https://' or length(p_endpoint) > 1000 or length(p_p256dh) > 200 or length(p_auth) > 100 then
    raise exception 'bad subscription' using errcode = '22023';
  end if;
  insert into push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
end;
$$;

/** Forgets a subscription the push service reported as gone (the endpoint itself is the proof). */
create or replace function public.forget_push_subscription(p_endpoint text)
returns void
language sql
security definer
set search_path = public
as $$
  delete from push_subscriptions where endpoint = p_endpoint;
$$;

-- ---------------------------------------------------------------
-- Once per player and notification
-- ---------------------------------------------------------------
create table public.push_log (
  kind       text not null check (kind in ('starting', 'up_next', 'results', 'reminder')),
  ref_id     uuid not null,
  player_id  uuid not null references public.players (id) on delete cascade,
  sent_at    timestamptz not null default now(),
  primary key (kind, ref_id, player_id)
);
alter table public.push_log enable row level security;
-- No policies: only the security definer functions below touch it.

-- Server-side secret for the scheduled reminder (not exposed through the API).
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists private.secrets (
  name  text primary key,
  value text not null
);

/**
 * Claims a notification for these players (organizers only) and returns the devices to send
 * it to. A player already notified for (kind, ref) is skipped, so repeats send nothing.
 */
create or replace function public.claim_push(p_kind text, p_ref uuid, p_players uuid[])
returns table (player_id uuid, endpoint text, p256dh text, auth text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  return query
  with fresh as (
    insert into push_log (kind, ref_id, player_id)
    select p_kind, p_ref, p.id
    from players p
    where p.id = any (p_players) and p.user_id is not null
      and exists (select 1 from push_subscriptions s where s.user_id = p.user_id)
    on conflict do nothing
    returning push_log.player_id
  )
  select f.player_id, s.endpoint, s.p256dh, s.auth
  from fresh f
  join players p on p.id = f.player_id
  join push_subscriptions s on s.user_id = p.user_id;
end;
$$;

/**
 * Day-before reminders for the scheduled job: events starting between p_from and p_to,
 * their signed-up players not reminded yet, and those players' devices. Needs the secret.
 */
create or replace function public.claim_event_reminders(p_token text, p_from timestamptz, p_to timestamptz)
returns table (event_id uuid, player_id uuid, endpoint text, p256dh text, auth text)
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_token is null or not exists (select 1 from private.secrets where name = 'cron' and value = p_token) then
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

revoke execute on function public.save_push_subscription(text, text, text), public.claim_push(text, uuid, uuid[])
  from public, anon;
grant execute on function public.save_push_subscription(text, text, text), public.claim_push(text, uuid, uuid[])
  to authenticated;
grant execute on function public.forget_push_subscription(text), public.claim_event_reminders(text, timestamptz, timestamptz)
  to anon, authenticated;
