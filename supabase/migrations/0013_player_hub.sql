-- Player hub: join requests from brand-new people, private phone numbers, per-match stats.
-- Phones are readable only by organizers and the linked player (own row); writes go through
-- security definer functions that check the caller.

-- ---------------------------------------------------------------
-- Join requests (one open request per user; replaces a link request and vice versa)
-- ---------------------------------------------------------------
create table public.join_requests (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  full_name  text not null,
  nickname   text,
  phone      text,
  photo_path text,
  email      text,
  created_at timestamptz not null default now()
);
alter table public.join_requests enable row level security;
create policy "read own or organizer" on public.join_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_organizer()));

-- ---------------------------------------------------------------
-- Private contact details
-- ---------------------------------------------------------------
create table public.player_contacts (
  player_id  uuid primary key references public.players (id) on delete cascade,
  phone      text not null,
  updated_at timestamptz not null default now()
);
alter table public.player_contacts enable row level security;
create policy "organizer or own player" on public.player_contacts for select to authenticated
  using (
    (select public.is_organizer())
    or exists (select 1 from public.players p where p.id = player_id and p.user_id = (select auth.uid()))
  );

-- Shared checks -------------------------------------------------
create or replace function private.clean_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v text := nullif(btrim(coalesce(p_phone, '')), '');
begin
  if v is not null and v !~ '^[0-9 +\-]{6,20}$' then
    raise exception 'bad phone' using errcode = '22023';
  end if;
  return v;
end;
$$;

create or replace function private.save_phone(p_player uuid, p_phone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v text := private.clean_phone(p_phone);
begin
  if v is null then
    delete from public.player_contacts where player_id = p_player;
  else
    insert into public.player_contacts (player_id, phone) values (p_player, v)
    on conflict (player_id) do update set phone = excluded.phone, updated_at = now();
  end if;
end;
$$;
revoke all on function private.clean_phone(text) from public;
revoke all on function private.save_phone(uuid, text) from public;

-- ---------------------------------------------------------------
-- Functions for the person asking
-- ---------------------------------------------------------------
create or replace function public.request_to_join(p_name text, p_nickname text, p_phone text, p_photo text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  v_name text := btrim(coalesce(p_name, ''));
  v_nick text := nullif(btrim(coalesce(p_nickname, '')), '');
  v_photo text := nullif(btrim(coalesce(p_photo, '')), '');
begin
  if uid is null then
    raise exception 'not logged in' using errcode = '42501';
  end if;
  if exists (select 1 from public.players where user_id = uid) then
    raise exception 'already linked' using errcode = 'P0001';
  end if;
  if length(v_name) < 2 or length(v_name) > 60 or (v_nick is not null and length(v_nick) > 30) then
    raise exception 'bad name' using errcode = '22023';
  end if;
  if v_photo is not null and split_part(v_photo, '/', 1) <> uid::text then
    raise exception 'bad photo' using errcode = '22023';
  end if;
  delete from public.player_claims where user_id = uid;
  insert into public.join_requests (user_id, full_name, nickname, phone, photo_path, email)
  values (uid, v_name, v_nick, private.clean_phone(p_phone), v_photo, auth.jwt() ->> 'email')
  on conflict (user_id) do update
    set full_name = excluded.full_name, nickname = excluded.nickname, phone = excluded.phone,
        photo_path = excluded.photo_path, email = excluded.email, created_at = now();
end;
$$;

create or replace function public.cancel_join_request()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.join_requests where user_id = auth.uid();
$$;

/** A link request now also replaces an open join request (same body as 0008 otherwise). */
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
  delete from join_requests where user_id = uid;
  insert into player_claims (user_id, player_id, email)
  values (uid, p_player, auth.jwt() ->> 'email')
  on conflict (user_id) do update
    set player_id = excluded.player_id, email = excluded.email, created_at = now();
end;
$$;

create or replace function public.set_my_phone(p_phone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  pid uuid;
begin
  select id into pid from public.players where user_id = auth.uid();
  if pid is null then
    raise exception 'not linked' using errcode = '42501';
  end if;
  perform private.save_phone(pid, p_phone);
end;
$$;

-- ---------------------------------------------------------------
-- Organizer functions
-- ---------------------------------------------------------------
create or replace function public.set_player_phone(p_player uuid, p_phone text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  if not exists (select 1 from public.players where id = p_player) then
    raise exception 'no player' using errcode = 'P0002';
  end if;
  perform private.save_phone(p_player, p_phone);
end;
$$;

/** Creates the player from the request, links the user, saves the phone. Returns the new player id. */
create or replace function public.approve_join_request(p_user uuid, p_name text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.join_requests;
  v_name text := btrim(coalesce(p_name, ''));
  pid uuid;
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  select * into r from public.join_requests where user_id = p_user;
  if not found then
    raise exception 'no request' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.players where user_id = p_user) then
    raise exception 'already linked' using errcode = 'P0001';
  end if;
  if v_name = '' then
    v_name := r.full_name;
  end if;
  if length(v_name) < 2 or length(v_name) > 60 then
    raise exception 'bad name' using errcode = '22023';
  end if;
  insert into public.players (name, nickname, active, user_id)
  values (v_name, r.nickname, true, p_user)
  returning id into pid;
  if r.phone is not null then
    perform private.save_phone(pid, r.phone);
  end if;
  delete from public.join_requests where user_id = p_user;
  delete from public.player_claims where user_id = p_user;
  return pid;
end;
$$;

/** The person is already in the list: link them; the phone fills in only if the player has none. */
create or replace function public.link_join_request(p_user uuid, p_player uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r public.join_requests;
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  select * into r from public.join_requests where user_id = p_user;
  if not found then
    raise exception 'no request' using errcode = 'P0002';
  end if;
  if exists (select 1 from public.players where user_id = p_user)
     or exists (select 1 from public.players where id = p_player and user_id is not null) then
    raise exception 'already linked' using errcode = 'P0001';
  end if;
  update public.players set user_id = p_user where id = p_player;
  if not found then
    raise exception 'no player' using errcode = 'P0002';
  end if;
  if r.phone is not null and not exists (select 1 from public.player_contacts where player_id = p_player) then
    perform private.save_phone(p_player, r.phone);
  end if;
  delete from public.join_requests where user_id = p_user;
  delete from public.player_claims where user_id = p_user or player_id = p_player;
end;
$$;

create or replace function public.reject_join_request(p_user uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  delete from public.join_requests where user_id = p_user;
end;
$$;

revoke all on function public.request_to_join(text, text, text, text) from public, anon;
revoke all on function public.cancel_join_request() from public, anon;
revoke all on function public.set_my_phone(text) from public, anon;
revoke all on function public.set_player_phone(uuid, text) from public, anon;
revoke all on function public.approve_join_request(uuid, text) from public, anon;
revoke all on function public.link_join_request(uuid, uuid) from public, anon;
revoke all on function public.reject_join_request(uuid) from public, anon;
grant execute on function public.request_to_join(text, text, text, text) to authenticated;
grant execute on function public.cancel_join_request() to authenticated;
grant execute on function public.set_my_phone(text) to authenticated;
grant execute on function public.set_player_phone(uuid, text) to authenticated;
grant execute on function public.approve_join_request(uuid, text) to authenticated;
grant execute on function public.link_join_request(uuid, uuid) to authenticated;
grant execute on function public.reject_join_request(uuid) to authenticated;

-- ---------------------------------------------------------------
-- Request photos: private bucket, files under "<user id>/"
-- ---------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('join-photos', 'join-photos', false, 1048576, array['image/webp', 'image/jpeg'])
on conflict (id) do nothing;

create policy "join photos: own folder" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'join-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "join photos: read own or organizer" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'join-photos'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_organizer()))
  );
create policy "join photos: delete own or organizer" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'join-photos'
    and ((storage.foldername(name))[1] = (select auth.uid())::text or (select public.is_organizer()))
  );

-- ---------------------------------------------------------------
-- Points and darts per player and finished match (for the Matches tab)
-- ---------------------------------------------------------------
create or replace view public.player_match_stats
with (security_invoker = true) as
select
  vi.match_id,
  m.tournament_id,
  case when vi.player = 0 then m.p1 else m.p2 end as player_id,
  sum(case when vi.bust then 0 else vi.score end) as points,
  sum(vi.darts) as darts
from public.visits vi
join public.matches m on m.id = vi.match_id
where m.status = 'done'
group by vi.match_id, m.tournament_id, case when vi.player = 0 then m.p1 else m.p2 end;
