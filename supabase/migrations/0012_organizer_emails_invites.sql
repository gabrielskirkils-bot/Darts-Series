-- Organizers by email, and invite codes for players.
--
-- 1. An organizer adds an email in Settings; whoever logs in with that address is an organizer
--    (the email comes from the verified login token, so it can't be claimed without the inbox).
-- 2. An organizer creates a one-time invite code for a player; the player logs in, enters the
--    code (or opens the link) and is linked to that profile at once, without approval.

-- ---------------------------------------------------------------
-- Organizers by email
-- ---------------------------------------------------------------
create table public.organizer_emails (
  email      text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  created_at timestamptz not null default now()
);
alter table public.organizer_emails enable row level security;
-- No policies: managed through the functions below.

/** Organizer: by account (organizers) or by the verified email of the login (organizer_emails). */
create or replace function public.is_organizer()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.organizers where user_id = auth.uid())
      or exists (
        select 1 from public.organizer_emails
        where email = lower(coalesce(auth.jwt() ->> 'email', ''))
          and auth.uid() is not null
      );
$$;

/** Everyone who is or will be an organizer, for Settings. */
create or replace function public.list_organizers()
returns table (email text, logged_in boolean, is_me boolean)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  return query
  with all_emails as (
    select lower(u.email) as email from organizers o join auth.users u on u.id = o.user_id where u.email is not null
    union
    select oe.email from organizer_emails oe
  )
  select a.email,
         exists (select 1 from auth.users u where lower(u.email) = a.email and u.last_sign_in_at is not null),
         a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  from all_emails a
  order by a.email;
end;
$$;

create or replace function public.add_organizer(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  e text := lower(trim(p_email));
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  if e !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or length(e) > 254 then
    raise exception 'bad email' using errcode = '22023';
  end if;
  insert into organizer_emails (email) values (e) on conflict do nothing;
end;
$$;

/** Removes an organizer by email (both ways of being one). Never yourself. */
create or replace function public.remove_organizer(p_email text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  e text := lower(trim(p_email));
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  if e = lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'not yourself' using errcode = 'P0001';
  end if;
  delete from organizer_emails where email = e;
  delete from organizers where user_id in (select id from auth.users where lower(email) = e);
end;
$$;

revoke execute on function public.list_organizers(), public.add_organizer(text), public.remove_organizer(text)
  from public, anon;
grant execute on function public.list_organizers(), public.add_organizer(text), public.remove_organizer(text)
  to authenticated;

-- ---------------------------------------------------------------
-- Player invite codes
-- ---------------------------------------------------------------
create table public.player_invites (
  code       text primary key,
  player_id  uuid not null references public.players (id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  used_at    timestamptz,
  used_by    uuid references auth.users (id) on delete set null
);
create index player_invites_player_idx on public.player_invites (player_id);

alter table public.player_invites enable row level security;
create policy "organizers read" on public.player_invites for select to authenticated
  using ((select public.is_organizer()));
create policy "organizers revoke" on public.player_invites for delete to authenticated
  using ((select public.is_organizer()));

/** A fresh code for a player without an account; earlier unused codes for them stop working. */
create or replace function public.create_player_invite(p_player uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  bytes bytea;
  c text;
  i int;
begin
  if not public.is_organizer() then
    raise exception 'organizers only' using errcode = '42501';
  end if;
  if not exists (select 1 from players where id = p_player and user_id is null and active) then
    raise exception 'player not available' using errcode = 'P0002';
  end if;
  delete from player_invites where player_id = p_player and used_at is null;
  loop
    bytes := uuid_send(gen_random_uuid()) || uuid_send(gen_random_uuid());
    c := 'SAL-';
    for i in 0..5 loop
      c := c || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
    end loop;
    exit when not exists (select 1 from player_invites where code = c);
  end loop;
  insert into player_invites (code, player_id) values (c, p_player);
  return c;
end;
$$;

/** Whose code this is, if it can still be used (for the join page). Reveals only the name. */
create or replace function public.player_invite(p_code text)
returns table (player_id uuid, name text)
language sql
stable
security definer
set search_path = public
as $$
  select p.id, p.name
  from player_invites i
  join players p on p.id = i.player_id
  where i.code = upper(trim(p_code))
    and i.used_at is null and i.expires_at > now()
    and p.user_id is null and p.active;
$$;

/** The logged-in user takes the player profile of a valid code. Returns the player id. */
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
  return pid;
end;
$$;

revoke execute on function public.create_player_invite(uuid), public.redeem_player_invite(text) from public, anon;
grant execute on function public.create_player_invite(uuid), public.redeem_player_invite(text) to authenticated;
grant execute on function public.player_invite(text) to anon, authenticated;
