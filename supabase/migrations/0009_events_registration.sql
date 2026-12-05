-- Phase 5: upcoming events with sign-up. An organizer creates an event (date, time, place);
-- linked players sign up themselves (cash or card, +1), organizers can add anyone, tick who
-- has paid, and create the tournament draw from the list. Payment details are private to
-- organizers and the player; the public sees who is in.

create table public.events (
  id                uuid primary key default gen_random_uuid(),
  name              text not null check (length(trim(name)) > 0),
  starts_at         timestamptz not null,
  ends_at           timestamptz,
  place             text,
  notes             text,
  registration_open boolean not null default true,
  tournament_id     uuid unique references public.tournaments (id) on delete set null,
  created_at        timestamptz not null default now(),
  check (ends_at is null or ends_at > starts_at)
);
create index events_starts_at_idx on public.events (starts_at);

alter table public.events enable row level security;
create policy "public read" on public.events for select using (true);
create policy "organizers write" on public.events for all to authenticated
  using ((select public.is_organizer())) with check ((select public.is_organizer()));

create table public.registrations (
  event_id   uuid not null references public.events (id) on delete cascade,
  player_id  uuid not null references public.players (id) on delete cascade,
  payment    text not null check (payment in ('cash', 'card')),
  plus_one   boolean not null default false,
  paid       boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (event_id, player_id)
);
create index registrations_player_idx on public.registrations (player_id);

alter table public.registrations enable row level security;
create policy "organizers or own" on public.registrations for select to authenticated
  using (
    (select public.is_organizer())
    or exists (select 1 from public.players p where p.id = registrations.player_id and p.user_id = (select auth.uid()))
  );
create policy "organizers write" on public.registrations for all to authenticated
  using ((select public.is_organizer())) with check ((select public.is_organizer()));

/** Who is in (public): players and +1s, without payment details. */
create or replace function public.event_entrants(p_event uuid)
returns table (player_id uuid, plus_one boolean, created_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select r.player_id, r.plus_one, r.created_at
  from registrations r
  where r.event_id = p_event
  order by r.created_at;
$$;

/** The linked player signs up (or changes cash/card and +1) while sign-up is open. */
create or replace function public.register_me(p_event uuid, p_payment text, p_plus_one boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid;
begin
  select id into pid from players where user_id = auth.uid() and active;
  if pid is null then
    raise exception 'not linked' using errcode = '42501';
  end if;
  if p_payment not in ('cash', 'card') then
    raise exception 'bad payment' using errcode = '22023';
  end if;
  if not exists (select 1 from events where id = p_event and registration_open and tournament_id is null) then
    raise exception 'closed' using errcode = 'P0001';
  end if;
  insert into registrations (event_id, player_id, payment, plus_one)
  values (p_event, pid, p_payment, coalesce(p_plus_one, false))
  on conflict (event_id, player_id) do update
    set payment = excluded.payment, plus_one = excluded.plus_one;
end;
$$;

/** The linked player withdraws while sign-up is open (not once marked as paid). */
create or replace function public.unregister_me(p_event uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid;
begin
  select id into pid from players where user_id = auth.uid();
  if pid is null then
    raise exception 'not linked' using errcode = '42501';
  end if;
  if not exists (select 1 from events where id = p_event and registration_open and tournament_id is null) then
    raise exception 'closed' using errcode = 'P0001';
  end if;
  if exists (select 1 from registrations where event_id = p_event and player_id = pid and paid) then
    raise exception 'paid' using errcode = 'P0002';
  end if;
  delete from registrations where event_id = p_event and player_id = pid;
end;
$$;

revoke execute on function public.register_me(uuid, text, boolean), public.unregister_me(uuid) from public, anon;
grant execute on function public.register_me(uuid, text, boolean), public.unregister_me(uuid) to authenticated;
grant execute on function public.event_entrants(uuid) to anon, authenticated;
