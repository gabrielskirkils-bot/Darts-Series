-- Phase 3: beer tracker. One row per beer, per player and tournament. Fun only: never part
-- of points, Elo or stats. Opt-in: beers can only be recorded for players with
-- beer_public = true, and only their rows are readable without an organizer login.

alter table public.players add column beer_public boolean not null default false;

create table public.beers (
  id            uuid primary key default gen_random_uuid(),
  tournament_id uuid not null references public.tournaments (id) on delete cascade,
  player_id     uuid not null references public.players (id) on delete cascade,
  created_at    timestamptz not null default now()
);
create index beers_tournament_player_idx on public.beers (tournament_id, player_id, created_at desc);
create index beers_player_idx on public.beers (player_id);

alter table public.beers enable row level security;

create policy "read opted-in beers" on public.beers for select
  using (
    (select public.is_organizer())
    or exists (select 1 from public.players p where p.id = beers.player_id and p.beer_public)
  );

create policy "organizers add beers for opted-in players" on public.beers for insert to authenticated
  with check (
    (select public.is_organizer())
    and exists (select 1 from public.players p where p.id = beers.player_id and p.beer_public)
  );

create policy "organizers remove beers" on public.beers for delete to authenticated
  using ((select public.is_organizer()));

-- Counts per player and tournament (RLS of beers applies).
create view public.player_tournament_beers
with (security_invoker = true) as
select tournament_id, player_id, count(*)::int as beers, max(created_at) as last_at
from public.beers
group by tournament_id, player_id;

-- Undo: removes the player's newest beer in the tournament (RLS: organizers only).
create or replace function public.remove_beer(p_tournament uuid, p_player uuid)
returns void
language sql
security invoker
set search_path = public
as $$
  delete from public.beers
  where id = (
    select id from public.beers
    where tournament_id = p_tournament and player_id = p_player
    order by created_at desc
    limit 1
  );
$$;

alter publication supabase_realtime add table public.beers;
alter table public.beers replica identity full;  -- DELETE events include tournament_id
