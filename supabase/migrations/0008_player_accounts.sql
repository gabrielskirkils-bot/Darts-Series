-- Phase 4: player accounts. A logged-in user asks to be linked to a player profile; an
-- organizer approves. A linked player edits their own nickname, photo and beer opt-in and
-- may count their own beers. Organizers keep full control.

alter table public.players
  add column user_id uuid unique references auth.users (id) on delete set null,
  add column photo_path text;

-- ---------------------------------------------------------------
-- Link requests (one open request per user)
-- ---------------------------------------------------------------
create table public.player_claims (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  player_id  uuid not null references public.players (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);
create index player_claims_player_idx on public.player_claims (player_id);

alter table public.player_claims enable row level security;
create policy "read own or organizer" on public.player_claims for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_organizer()));
create policy "cancel own or organizer rejects" on public.player_claims for delete to authenticated
  using (user_id = (select auth.uid()) or (select public.is_organizer()));
-- Requests are created only through request_player_link().

/** The caller asks to be linked to p_player. Replaces their earlier open request. */
create or replace function public.request_player_link(p_player uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then
    raise exception 'not logged in' using errcode = '42501';
  end if;
  if exists (select 1 from players where user_id = uid) then
    raise exception 'already linked' using errcode = 'P0001';
  end if;
  if not exists (select 1 from players where id = p_player and user_id is null and active) then
    raise exception 'player not available' using errcode = 'P0002';
  end if;
  insert into player_claims (user_id, player_id, email)
  values (uid, p_player, auth.jwt() ->> 'email')
  on conflict (user_id) do update
    set player_id = excluded.player_id, email = excluded.email, created_at = now();
end;
$$;

/** Organizer approves a user's request: links the player, clears requests for that player. */
create or replace function public.approve_player_link(p_user uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  pid uuid;
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  select player_id into pid from player_claims where user_id = p_user;
  if pid is null then
    raise exception 'no request' using errcode = 'P0002';
  end if;
  if exists (select 1 from players where user_id = p_user) then
    raise exception 'already linked' using errcode = 'P0001';
  end if;
  update players set user_id = p_user where id = pid and user_id is null;
  if not found then
    raise exception 'player already linked' using errcode = 'P0001';
  end if;
  delete from player_claims where user_id = p_user or player_id = pid;
end;
$$;

/** Removes the account link: an organizer for anyone, a player for themself. */
create or replace function public.unlink_player(p_player uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_organizer()
          or exists (select 1 from players where id = p_player and user_id = auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  update players set user_id = null where id = p_player;
end;
$$;

/** A linked player edits their own nickname and beer opt-in. */
create or replace function public.update_my_player(p_nickname text, p_beer_public boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  nick text := nullif(trim(p_nickname), '');
begin
  if nick is not null and length(nick) > 30 then
    raise exception 'nickname too long' using errcode = '22001';
  end if;
  update players set nickname = nick, beer_public = p_beer_public where user_id = auth.uid();
  if not found then
    raise exception 'not linked' using errcode = '42501';
  end if;
end;
$$;

/** Sets (or clears, with null) a player's photo: organizers, or the linked player. */
create or replace function public.set_player_photo(p_player uuid, p_path text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not (public.is_organizer()
          or exists (select 1 from players where id = p_player and user_id = auth.uid())) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if p_path is not null and p_path not like p_player::text || '/%' then
    raise exception 'bad path' using errcode = '22023';
  end if;
  update players set photo_path = p_path where id = p_player;
end;
$$;

revoke execute on function public.request_player_link(uuid), public.approve_player_link(uuid),
  public.unlink_player(uuid), public.update_my_player(text, boolean), public.set_player_photo(uuid, text)
  from public, anon;
grant execute on function public.request_player_link(uuid), public.approve_player_link(uuid),
  public.unlink_player(uuid), public.update_my_player(text, boolean), public.set_player_photo(uuid, text)
  to authenticated;

-- ---------------------------------------------------------------
-- Beers: linked players count their own (still opt-in only)
-- ---------------------------------------------------------------
-- Permissive policies add up (OR) with the organizer policies from 0007.
create policy "players add their own beers when opted in" on public.beers
  for insert to authenticated
  with check (
    exists (
      select 1 from public.players p
      where p.id = beers.player_id and p.beer_public and p.user_id = (select auth.uid())
    )
  );

create policy "players remove their own beers" on public.beers
  for delete to authenticated
  using (
    exists (select 1 from public.players p where p.id = beers.player_id and p.user_id = (select auth.uid()))
  );

-- ---------------------------------------------------------------
-- Photos: public bucket, files under "<player id>/"
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('player-photos', 'player-photos', true, 1048576, array['image/webp', 'image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "player photos: organizers or the player" on storage.objects
  for all to authenticated
  using (
    bucket_id = 'player-photos'
    and (
      (select public.is_organizer())
      or exists (
        select 1 from public.players p
        where p.id::text = (storage.foldername(name))[1] and p.user_id = (select auth.uid())
      )
    )
  )
  with check (
    bucket_id = 'player-photos'
    and (
      (select public.is_organizer())
      or exists (
        select 1 from public.players p
        where p.id::text = (storage.foldername(name))[1] and p.user_id = (select auth.uid())
      )
    )
  );

-- ---------------------------------------------------------------
-- player_summary gains the photo and whether an account is linked (new columns at the end)
-- ---------------------------------------------------------------
create or replace view public.player_summary
with (security_invoker = true) as
select
  p.id,
  p.name,
  p.nickname,
  p.active,
  p.created_at,
  coalesce(
    e.rating_after,
    (select (s.data ->> 'eloStart')::numeric from public.settings s where s.id = 1),
    1500
  )::numeric(7,2)                                   as elo,
  coalesce(r.points, 0)::int                        as points,
  coalesce(r.tournaments, 0)::int                   as tournaments,
  exists (
    select 1 from public.tournament_players tp where tp.player_id = p.id
  )                                                 as has_entries,
  p.photo_path,
  p.user_id is not null                             as has_account
from public.players p
left join lateral (
  select h.rating_after
  from public.elo_history h
  join public.tournaments t on t.id = h.tournament_id
  where h.player_id = p.id
  order by t.date desc, h.played_at desc, h.match_id desc
  limit 1
) e on true
left join (
  select player_id, sum(points) as points, count(*) as tournaments
  from public.tournament_results
  group by player_id
) r on r.player_id = p.id;
